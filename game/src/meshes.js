// KILNMOOR — procedural 3D model builders. One job: turn primitives into the
// game's stylised low-poly cast. Every mesh is built here from THREE geometry
// with flat facets and the palette's colours; nothing is loaded from a file.
// Each builder returns a THREE.Group and stashes its animatable parts +
// flashable materials in group.userData.

function lam(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}
function glow(color, intensity = 1.4) {
  return new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: intensity, flatShading: true });
}
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color));
  m.position.set(x, y, z); m.castShadow = true; return m;
}
function cone(r, h, seg, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), lam(color));
  m.position.set(x, y, z); m.castShadow = true; return m;
}
function cyl(rt, rb, h, seg, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(color));
  m.position.set(x, y, z); m.castShadow = true; return m;
}
function sph(r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), lam(color));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}
function octa(r, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(r), glow(color, 1.6));
  m.position.set(x, y, z); m.castShadow = true; return m;
}

/** The explorer: layered cape, brass-trimmed hood, tool held in the right hand. */
export function buildPlayer() {
  const g = new THREE.Group();
  const body = cyl(0.34, 0.46, 0.95, 8, 0x3a5a66, 0, 0.75, 0);       // slate-teal cloak
  const chest = box(0.5, 0.34, 0.3, 0x4a6a76, 0, 0.95, 0.06);          // tunic
  const hood = cone(0.34, 0.55, 8, 0x3a5a66, 0, 1.45, 0);              // hood
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 6, 10), lam(0xc88a4b));
  trim.rotation.x = Math.PI / 2; trim.position.set(0, 1.22, 0); trim.castShadow = true;
  const face = sph(0.16, 0x1a1a22, 0, 1.32, 0.14, 1, 1, 0.7);          // shadowed face
  const cape = box(0.56, 0.9, 0.08, 0x24383f, 0, 0.72, -0.3);          // cape panel
  cape.rotation.x = 0.12;
  const armL = cyl(0.09, 0.08, 0.5, 6, 0x2e4a56, -0.32, 0.95, 0.1);
  armL.rotation.z = 0.5;
  const armR = new THREE.Group();                                       // right arm + tool mount
  armR.position.set(0.32, 1.05, 0.12);
  const armMesh = cyl(0.09, 0.08, 0.5, 6, 0x2e4a56, 0, -0.12, 0);
  armMesh.rotation.z = -0.7;
  armR.add(armMesh);
  const toolMount = new THREE.Group();
  toolMount.position.set(0.12, -0.32, 0.12);
  armR.add(toolMount);
  const legL = cyl(0.11, 0.1, 0.42, 6, 0x1e2a30, -0.16, 0.21, 0);
  const legR = cyl(0.11, 0.1, 0.42, 6, 0x1e2a30, 0.16, 0.21, 0);
  g.add(body, chest, hood, trim, face, cape, armL, armR, legL, legR);
  g.userData = { body, hood, cape, armR, toolMount, legL, legR, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Attach a tool mesh to the player's hand mount (hatchet / torch / spear / hands). */
export function buildTool(kind) {
  const g = new THREE.Group();
  if (kind === 'hatchet') {
    const handle = cyl(0.035, 0.035, 0.55, 6, 0x6a4a2a, 0, 0, 0);
    const head = box(0.22, 0.14, 0.05, 0x9aa8b4, 0.1, 0.24, 0);
    g.add(handle, head);
  } else if (kind === 'torch') {
    const handle = cyl(0.04, 0.05, 0.4, 6, 0x5a3a22, 0, -0.05, 0);
    const wrap = cyl(0.07, 0.05, 0.16, 6, 0x3a2a1a, 0, 0.2, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 7), glow(0xffb942, 2.2));
    flame.position.set(0, 0.42, 0); flame.castShadow = true;
    g.add(handle, wrap, flame);
    g.userData.flame = flame;
  } else if (kind === 'spear') {
    const shaft = cyl(0.03, 0.03, 1.15, 6, 0x7a5a34, 0, 0.1, 0);
    const tip = cone(0.06, 0.3, 6, 0x9aa8b4, 0, 0.78, 0);
    g.add(shaft, tip);
  }
  return g;
}

/** Copper-bark birch: pale trunk, copper canopy, faceted. */
export function buildBirch() {
  const g = new THREE.Group();
  const trunk = cyl(0.14, 0.2, 1.9, 7, 0xd9a86c, 0, 0.95, 0);
  const band1 = cyl(0.155, 0.155, 0.08, 7, 0x8a6a42, 0, 0.7, 0);
  const band2 = cyl(0.145, 0.145, 0.08, 7, 0x8a6a42, 0, 1.25, 0);
  const c1 = sph(0.85, 0xc98a4b, 0, 2.35, 0, 1, 0.62, 1);
  const c2 = sph(0.6, 0xd9a05a, 0.55, 2.0, 0.2, 1, 0.6, 1);
  const c3 = sph(0.55, 0xb87a3e, -0.5, 2.05, -0.15, 1, 0.6, 1);
  g.add(trunk, band1, band2, c1, c2, c3);
  g.userData = { canopy: c1, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Hexagonal basalt outcrop: clustered dark prisms. */
export function buildBasalt() {
  const g = new THREE.Group();
  const cols = [[0, 0, 0.55, 1.5], [0.5, 0.2, 0.42, 1.0], [-0.45, 0.25, 0.38, 0.85], [0.15, -0.45, 0.34, 0.7], [-0.2, -0.4, 0.3, 0.6]];
  for (const [x, z, r, h] of cols) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 6), lam(0x4a5560));
    c.position.set(x, h / 2, z); c.castShadow = true;
    c.rotation.z = (Math.random() - 0.5) * 0.12; c.rotation.x = (Math.random() - 0.5) * 0.12;
    g.add(c);
  }
  const cap = sph(0.3, 0x5a6470, 0.1, 1.5, 0, 1, 0.5, 1);
  g.add(cap);
  g.userData = { mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Amber peat vent: dark mound, glowing amber core and crystals. */
export function buildVent() {
  const g = new THREE.Group();
  const mound = sph(0.85, 0x2e2620, 0, 0.18, 0, 1, 0.42, 1);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 6, 10), lam(0x1e1a16));
  rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.3, 0); rim.castShadow = true;
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.42, 10), glow(0xd97706, 2.0));
  core.rotation.x = -Math.PI / 2; core.position.set(0, 0.36, 0);
  g.add(mound, rim, core, octa(0.16, 0xf5b942, 0.3, 0.55, 0.15), octa(0.12, 0xff8a2f, -0.35, 0.5, -0.1));
  g.userData = { core, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Bog shrub: mossy bush with redcap berries. */
export function buildShrub() {
  const g = new THREE.Group();
  g.add(sph(0.55, 0x5a7d4a, 0, 0.35, 0, 1, 0.6, 1));
  g.add(sph(0.4, 0x6a8d52, 0.4, 0.3, 0.15, 1, 0.55, 1));
  g.add(sph(0.38, 0x4a6d3e, -0.38, 0.28, -0.1, 1, 0.55, 1));
  for (const [x, y, z] of [[0.25, 0.55, 0.3], [-0.3, 0.5, 0.2], [0.05, 0.62, -0.25], [0.45, 0.45, -0.2]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), glow(0xb83a2d, 1.2));
    b.position.set(x, y, z); b.castShadow = true; g.add(b);
  }
  g.userData = { mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Kiln Hearth: stone ring, fire cone, spit and pot. */
export function buildHearth() {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    g.add(box(0.34, 0.3, 0.24, 0x5a6470, Math.cos(a) * 0.85, 0.15, Math.sin(a) * 0.85));
  }
  const bed = cyl(0.7, 0.75, 0.14, 8, 0x2e2a24, 0, 0.07, 0);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 7), glow(0xff8a2f, 2.4));
  fire.position.set(0, 0.55, 0); fire.castShadow = true;
  const fireIn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 7), glow(0xffd76b, 2.6));
  fireIn.position.set(0, 0.5, 0);
  const spit = cyl(0.04, 0.04, 1.5, 6, 0x3a2a1a, 0, 0.85, 0);
  spit.rotation.z = Math.PI / 2;
  const pot = cyl(0.22, 0.16, 0.3, 8, 0x1e1e24, 0.3, 0.62, 0.2);
  g.add(bed, fire, fireIn, spit, pot);
  g.userData = { fire, fireIn, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Bramble Stake: three sharpened spikes bound with rope. */
export function buildStake() {
  const g = new THREE.Group();
  for (const [x, z, tilt] of [[0, 0, 0], [0.35, 0.2, 0.35], [-0.3, 0.25, -0.3]]) {
    const s = cone(0.09, 1.15, 6, 0x6a4a2a, x, 0.55, z);
    s.rotation.z = tilt; s.rotation.x = tilt * 0.6;
    g.add(s);
  }
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 10), lam(0x8a6a42));
  rope.rotation.x = Math.PI / 2; rope.position.set(0, 0.5, 0); rope.castShadow = true;
  const thorn = cone(0.05, 0.3, 5, 0x2e2a1a, 0.2, 0.9, 0.1);
  g.add(rope, thorn);
  g.userData = { mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Resin Brazier: stone pedestal, brass bowl, ember glow. */
export function buildBrazier() {
  const g = new THREE.Group();
  g.add(cyl(0.3, 0.42, 0.9, 8, 0x4a5560, 0, 0.45, 0));
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.28, 0.3, 8, 1, true), lam(0xc88a4b));
  bowl.position.set(0, 1.0, 0); bowl.castShadow = true;
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), glow(0xff8a2f, 2.2));
  ember.position.set(0, 1.08, 0); ember.scale.y = 0.5;
  g.add(bowl, ember);
  g.userData = { ember, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Stone Cairn: stacked flat stones with a small lantern. */
export function buildCairn() {
  const g = new THREE.Group();
  g.add(box(0.9, 0.28, 0.8, 0x5a6470, 0, 0.14, 0));
  g.add(box(0.7, 0.26, 0.6, 0x4a5560, 0.05, 0.4, 0));
  g.add(box(0.5, 0.24, 0.44, 0x5a6470, -0.03, 0.64, 0));
  const lamp = box(0.22, 0.3, 0.22, 0x2e2a1a, 0, 0.9, 0);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), glow(0xffd76b, 2.0));
  core.position.set(0, 0.9, 0);
  g.add(lamp, core);
  g.userData = { core, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Mirestalker: lean obsidian hound, bone spine ridge, glowing cyan eyes. */
export function buildMirestalker() {
  const g = new THREE.Group();
  const body = box(0.9, 0.42, 0.42, 0x14141e, 0, 0.55, 0);
  body.rotation.y = 0;
  const head = box(0.42, 0.3, 0.3, 0x14141e, 0.55, 0.62, 0);
  const snout = box(0.24, 0.14, 0.18, 0x1e1e28, 0.82, 0.56, 0);
  const earL = cone(0.07, 0.22, 4, 0x14141e, 0.45, 0.85, 0.12);
  const earR = cone(0.07, 0.22, 4, 0x14141e, 0.45, 0.85, -0.12);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), glow(0x22d3ee, 2.6));
  eyeL.position.set(0.68, 0.66, 0.1);
  const eyeR = eyeL.clone(); eyeR.position.z = -0.1;
  const tail = box(0.5, 0.08, 0.08, 0x14141e, -0.6, 0.6, 0);
  tail.rotation.z = 0.5;
  g.add(body, head, snout, earL, earR, eyeL, eyeR, tail);
  for (let i = 0; i < 5; i += 1) {
    const ridge = box(0.07, 0.14, 0.05, 0xd9d2c2, -0.3 + i * 0.18, 0.82, 0);
    g.add(ridge);
  }
  const legs = [];
  for (const [x, z] of [[0.32, 0.16], [0.32, -0.16], [-0.32, 0.16], [-0.32, -0.16]]) {
    const leg = cyl(0.06, 0.05, 0.5, 5, 0x14141e, x, 0.25, z);
    g.add(leg); legs.push(leg);
  }
  g.userData = { legs, eyeL, eyeR, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Basalt Hulk: broad mossy-stone brute, pulsing violet core crystal. */
export function buildHulk() {
  const g = new THREE.Group();
  const torso = box(1.15, 1.1, 0.9, 0x4a5560, 0, 1.0, 0);
  const shoulderL = box(0.55, 0.5, 0.6, 0x3a444e, -0.05, 1.5, 0.62);
  const shoulderR = box(0.55, 0.5, 0.6, 0x3a444e, -0.05, 1.5, -0.62);
  const head = box(0.5, 0.4, 0.45, 0x3a444e, 0.1, 1.75, 0);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), glow(0xa855f7, 2.2));
  core.position.set(0.48, 1.05, 0);
  const armL = cyl(0.2, 0.16, 1.0, 6, 0x3a444e, 0.1, 0.9, 0.85);
  const armR = cyl(0.2, 0.16, 1.0, 6, 0x3a444e, 0.1, 0.9, -0.85);
  const legL = cyl(0.24, 0.28, 0.6, 6, 0x333c46, -0.05, 0.3, 0.3);
  const legR = cyl(0.24, 0.28, 0.6, 6, 0x333c46, -0.05, 0.3, -0.3);
  const moss1 = sph(0.3, 0x5a7d4a, 0.3, 1.45, 0.45, 1, 0.4, 1);
  const moss2 = sph(0.25, 0x5a7d4a, -0.3, 0.7, -0.4, 1, 0.4, 1);
  g.add(torso, shoulderL, shoulderR, head, core, armL, armR, legL, legR, moss1, moss2);
  g.userData = { core, armL, armR, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Gloomwisp: floating translucent lantern-winged moth, lime-teal glow. */
export function buildWisp() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x9fd8a8, transparent: true, opacity: 0.75, emissive: 0xa3e635, emissiveIntensity: 0.7, flatShading: true });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), bodyMat);
  body.position.set(0, 0, 0); body.scale.set(1, 1.3, 1); body.castShadow = true;
  const wingMat = new THREE.MeshLambertMaterial({ color: 0xc8f5a8, transparent: true, opacity: 0.55, emissive: 0xa3e635, emissiveIntensity: 1.1, flatShading: true, side: THREE.DoubleSide });
  const wingL = new THREE.Mesh(new THREE.CircleGeometry(0.42, 8), wingMat);
  wingL.position.set(-0.1, 0.1, 0.42); wingL.rotation.y = 0.5; wingL.scale.set(1, 1.4, 1);
  const wingR = wingL.clone(); wingR.position.z = -0.42; wingR.rotation.y = -0.5;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), glow(0xd9f99d, 2.4));
  eye.position.set(0.2, 0.08, 0);
  g.add(body, wingL, wingR, eye);
  g.userData = { wingL, wingR, body, mats: [bodyMat, wingMat] };
  return g;
}

/** Moor grass tuft: small ochre/moss spikes. Decor only, no collision. */
export function buildTuft() {
  const g = new THREE.Group();
  const cols = [0xb08d3e, 0x8a7a3a, 0x6a8d52];
  for (let i = 0; i < 5; i += 1) {
    const h = 0.35 + Math.random() * 0.3;
    const spike = cone(0.05, h, 4, cols[i % 3], (Math.random() - 0.5) * 0.3, h / 2, (Math.random() - 0.5) * 0.3);
    spike.rotation.z = (Math.random() - 0.5) * 0.5;
    g.add(spike);
  }
  g.userData = { mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Bog mushroom: pale stem, amber cap. Decor only, no collision. */
export function buildMushroom() {
  const g = new THREE.Group();
  const stem = cyl(0.06, 0.09, 0.3, 6, 0xd9c9a8, 0, 0.15, 0);
  const cap = sph(0.2, 0xd97706, 0, 0.34, 0, 1, 0.55, 1);
  const dot = sph(0.05, 0xf5f1e8, 0.08, 0.42, 0.1, 1, 0.5, 1);
  g.add(stem, cap, dot);
  g.userData = { mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}

/** Small magnetic pickup: a 3D item that bobs and arcs toward the player. */
export function buildPickup(kind) {
  const g = new THREE.Group();
  if (kind === 'timber') {
    const log = cyl(0.09, 0.09, 0.5, 6, 0xc98a4b, 0, 0, 0);
    log.rotation.z = Math.PI / 2;
    g.add(log);
  } else if (kind === 'flint') {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), lam(0x8b98a8));
    shard.castShadow = true; g.add(shard);
  } else if (kind === 'resin') {
    g.add(octa(0.17, 0xf5b942, 0, 0, 0));
  } else if (kind === 'berry') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), glow(0xb83a2d, 1.4));
    b.castShadow = true; g.add(b);
  } else {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), glow(0xe8a34c, 1.6));
    b.castShadow = true; g.add(b);
  }
  g.userData = { kind, mats: [] };
  g.traverse((o) => { if (o.isMesh) g.userData.mats.push(o.material); });
  return g;
}
