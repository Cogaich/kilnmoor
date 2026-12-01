// KILNMOOR — procedural terrain, biome patches, bog pools, harvestable nodes
// and magnetic pickups. One job: the moor itself. Seeded, so one seed always
// grows the same world (and the same staged screenshot).

import { CONFIG, NODES } from './config.js';
import { mulberry32, makeFbm } from './random.js';
import { buildBirch, buildBasalt, buildVent, buildShrub, buildPickup, buildTuft, buildMushroom } from './meshes.js';

const BUILDERS = { birch: buildBirch, basalt: buildBasalt, vent: buildVent, shrub: buildShrub };
const NODE_RADIUS = { birch: 0.9, basalt: 1.1, vent: 1.0, shrub: 0.7 };

function biomeColor(h, n, out) {
  // h: terrain height -1..1, n: biome noise -1..1. Returns [r,g,b] 0..1.
  if (h < -0.35) { out[0] = 0.16; out[1] = 0.22; out[2] = 0.2; return out; }       // wet bog floor
  if (n > 0.45) { out[0] = 0.32; out[1] = 0.36; out[2] = 0.38; return out; }      // basalt slabs
  if (n > 0.15) { out[0] = 0.42; out[1] = 0.5; out[2] = 0.3; return out; }        // mossy turf
  if (n < -0.4) { out[0] = 0.55; out[1] = 0.42; out[2] = 0.2; return out; }       // dry ochre moor
  out[0] = 0.5; out[1] = 0.52; out[2] = 0.3; return out;                          // mixed grass
}

export function createWorld(scene, seed) {
  const rng = mulberry32(seed);
  const fbm = makeFbm(seed, 4);
  const fbmBio = makeFbm(seed + 777, 3);
  const R = CONFIG.worldRadius;

  function heightAt(x, z) {
    const d = Math.sqrt(x * x + z * z) / R;
    const edge = Math.max(0, d - 0.86) * 6;               // rim rises at the border
    return fbm(x * 0.045, z * 0.045) * 1.7 - edge + 0.4;
  }

  // --- terrain: displaced plane, vertex-coloured biomes, flat-shaded ---
  const SEG = 96;
  const SIZE = R * 2 + 16;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = [0, 0, 0];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    biomeColor(h, fbmBio(x * 0.03, z * 0.03), c);
    const shade = 0.92 + 0.08 * fbm(x * 0.2, z * 0.2);
    colors[i * 3] = c[0] * shade; colors[i * 3 + 1] = c[1] * shade; colors[i * 3 + 2] = c[2] * shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  // --- bog pools: shallow glowing discs sunk into the low ground ---
  const pools = [];
  for (let i = 0; i < 7; i += 1) {
    const a = rng() * Math.PI * 2, d = 8 + rng() * (R - 16);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const r = 2.2 + rng() * 2.4;
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(r, 14),
      new THREE.MeshLambertMaterial({ color: 0x2e6a66, emissive: 0xd97706, emissiveIntensity: 0.25, transparent: true, opacity: 0.85 }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, heightAt(x, z) + 0.06, z);
    pool.receiveShadow = true;
    scene.add(pool);
    pools.push(pool);
  }

  // --- harvestable nodes ---
  const nodes = [];
  const colliders = [];
  function placeNode(kind, x, z) {
    const mesh = BUILDERS[kind]();
    mesh.position.set(x, heightAt(x, z), z);
    mesh.rotation.y = rng() * Math.PI * 2;
    scene.add(mesh);
    const node = { kind, x, z, mesh, hp: NODES[kind].hits, maxHp: NODES[kind].hits, alive: true, respawn: 0, shake: 0, baseScale: 1 };
    nodes.push(node);
    colliders.push({ x, z, r: NODE_RADIUS[kind], node });
    return node;
  }
  function scatter(kind, count, minR, maxR) {
    let placed = 0, guard = 0;
    while (placed < count && guard < count * 30) {
      guard += 1;
      const a = rng() * Math.PI * 2, d = minR + rng() * (maxR - minR);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x, z) < 5) continue;                    // keep the spawn clearing open
      let ok = true;
      for (const n of nodes) if (Math.hypot(n.x - x, n.z - z) < 3.2) { ok = false; break; }
      if (!ok) continue;
      placeNode(kind, x, z);
      placed += 1;
    }
  }
  scatter('birch', 16, 6, R - 4);
  scatter('basalt', 12, 6, R - 4);
  scatter('vent', 9, 8, R - 6);
  scatter('shrub', 14, 5, R - 4);
  // v2: denser world around the starter camp (anchor at CONFIG.campX/Z) so
  // every shot reads as a lived-in moor, not an empty field.
  scatter('birch', 7, 5.5, 16);
  scatter('basalt', 5, 5.5, 16);
  scatter('vent', 3, 6, 15);
  scatter('shrub', 7, 5, 15);

  // --- decor: grass tufts + mushrooms near camp, no collision, no gameplay ---
  const decor = [];
  function scatterDecor(builder, count, minR, maxR) {
    let placed = 0, guard = 0;
    while (placed < count && guard < count * 30) {
      guard += 1;
      const a = rng() * Math.PI * 2, d = minR + rng() * (maxR - minR);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x - CONFIG.campX, z - CONFIG.campZ) < 2.2) continue; // keep the camp floor clear
      if (Math.hypot(x, z) < 4.5) continue;                               // keep spawn feet clear
      let ok = true;
      for (const n of nodes) if (Math.hypot(n.x - x, n.z - z) < 1.4) { ok = false; break; }
      if (!ok) continue;
      const m = builder();
      m.position.set(x, heightAt(x, z), z);
      m.rotation.y = rng() * Math.PI * 2;
      const s = 0.8 + rng() * 0.5;
      m.scale.setScalar(s);
      scene.add(m);
      decor.push(m);
      placed += 1;
    }
  }
  scatterDecor(buildTuft, 26, 4.5, 18);
  scatterDecor(buildMushroom, 10, 5, 17);

  // --- pickups ---
  const pickups = [];
  function spawnPickup(kind, x, z, amount) {
    const mesh = buildPickup(kind);
    const y = heightAt(x, z) + 0.55;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    pickups.push({ kind, x, z, mesh, amount, t: rng() * 6, vx: (rng() - 0.5) * 2, vz: (rng() - 0.5) * 2, life: 40 });
  }

  /** Hit a node: shake it, shed particles, drop pickups when depleted. Returns drops. */
  function damageNode(node, amount, effects) {
    if (!node.alive) return [];
    node.hp -= amount;
    node.shake = 1;
    if (effects) effects.burst(node.x, heightAt(node.x, node.z) + 1, node.z, NODES[node.kind].color, 6);
    if (node.hp > 0) return [];
    node.alive = false;
    node.respawn = NODES[node.kind].respawn;
    node.mesh.visible = false;
    const drops = [];
    for (let i = 0; i < NODES[node.kind].yield; i += 1) {
      spawnPickup(NODES[node.kind].gives, node.x + (rng() - 0.5) * 1.6, node.z + (rng() - 0.5) * 1.6, 1);
      drops.push(NODES[node.kind].gives);
    }
    return drops;
  }

  function update(dt, state) {
    // Node regrowth.
    for (const node of nodes) {
      if (!node.alive) {
        node.respawn -= dt;
        if (node.respawn <= 0) {
          node.alive = true; node.hp = node.maxHp; node.mesh.visible = true;
          node.mesh.scale.setScalar(0.4);
        }
      } else if (node.mesh.scale.x < 1) {
        const s = Math.min(1, node.mesh.scale.x + dt * 0.5);
        node.mesh.scale.setScalar(s);
      }
      if (node.shake > 0) {
        node.shake = Math.max(0, node.shake - dt * 3);
        node.mesh.rotation.z = Math.sin(state.time * 40) * 0.06 * node.shake;
      }
    }
    // Pickups: bob, drift, magnet toward the player, collect on touch.
    const p = state.player;
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const pk = pickups[i];
      pk.t += dt; pk.life -= dt;
      const dx = p.pos.x - pk.x, dz = p.pos.z - pk.z;
      const dist = Math.hypot(dx, dz);
      if (dist < CONFIG.pickupMagnetRadius && state.screen === 'play') {
        const pull = (1 - dist / CONFIG.pickupMagnetRadius) * 9;
        pk.x += (dx / dist) * pull * dt; pk.z += (dz / dist) * pull * dt;
      } else {
        pk.x += pk.vx * dt; pk.z += pk.vz * dt;
        pk.vx *= 0.96; pk.vz *= 0.96;
      }
      if (dist < CONFIG.pickupCollectRadius && state.screen === 'play') {
        state.inventory.add(pk.kind, pk.amount);
        state.effects.popup(`+${pk.amount} ${pk.kind}`, pk.x, heightAt(pk.x, pk.z) + 1.2, pk.z, '#e8d9a8');
        state.audio.chime();
        scene.remove(pk.mesh);
        pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) { scene.remove(pk.mesh); pickups.splice(i, 1); continue; }
      pk.mesh.position.set(pk.x, heightAt(pk.x, pk.z) + 0.55 + Math.sin(pk.t * 3) * 0.12, pk.z);
      pk.mesh.rotation.y += dt * 2;
    }
  }

  /** Push a circle (pos, radius) out of solid colliders + the world rim. */
  function resolveCollision(pos, radius) {
    for (const c of colliders) {
      if (c.node && !c.node.alive) continue;
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const d = Math.hypot(dx, dz), min = radius + c.r;
      if (d < min && d > 0.001) {
        pos.x = c.x + (dx / d) * min;
        pos.z = c.z + (dz / d) * min;
      }
    }
    for (const s of stateStructures()) {
      const dx = pos.x - s.x, dz = pos.z - s.z;
      const d = Math.hypot(dx, dz), min = radius + s.radius;
      if (d < min && d > 0.001) {
        pos.x = s.x + (dx / d) * min;
        pos.z = s.z + (dz / d) * min;
      }
    }
    const dc = Math.hypot(pos.x, pos.z);
    if (dc > R - 1) { pos.x *= (R - 1) / dc; pos.z *= (R - 1) / dc; }
  }
  // Structures register here so collision sees them (set by building.js).
  let _structures = [];
  function stateStructures() { return _structures; }
  function setStructures(list) { _structures = list; }

  return { ground, pools, nodes, pickups, colliders, heightAt, spawnPickup, damageNode, update, resolveCollision, setStructures };
}
