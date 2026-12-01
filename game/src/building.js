// KILNMOOR — building: ghost placement preview, validation, construction,
// hearth fuel and safe-light aura. One job: turning gathered resources into
// a camp that survives the night.

import { BUILDINGS, CONFIG } from './config.js';
import { buildHearth, buildStake, buildBrazier, buildCairn } from './meshes.js';

const BUILDERS = { hearth: buildHearth, stake: buildStake, brazier: buildBrazier, cairn: buildCairn };
const RADIUS = { hearth: 1.4, stake: 0.9, brazier: 0.8, cairn: 1.0 };
const ORDER = ['hearth', 'stake', 'brazier', 'cairn'];

export function createBuilding(scene, state) {
  const structures = state.structures;
  let buildMode = false;
  let selected = 'hearth';
  let ghost = null;
  let ghostMat = null;
  let ghostValid = false;
  let ghostPos = { x: 0, z: 0 };

  function makeGhost(kind) {
    if (ghost) { scene.remove(ghost); ghost = null; }
    ghost = BUILDERS[kind]();
    ghostMat = new THREE.MeshLambertMaterial({ color: 0x3ddc5a, transparent: true, opacity: 0.55, depthWrite: false });
    ghost.traverse((o) => { if (o.isMesh) o.material = ghostMat; });
    ghost.visible = false;
    scene.add(ghost);
  }
  makeGhost(selected);

  function setBuildMode(on, kind) {
    buildMode = on;
    if (kind) { selected = kind; makeGhost(kind); }
    if (ghost) ghost.visible = on;
    state.hud.setBuildMode(on, selected);
  }
  /** Position the build ghost for a staged screenshot (no mouse in staging). */
  function stageGhost(x, z) {
    ghostPos.x = x; ghostPos.z = z;
    ghost.position.set(x, state.world.heightAt(x, z), z);
    ghost.visible = true;
    ghostMat.color.setHex(0x3ddc5a);
  }
  function cycleSelection(dir) {
    const i = ORDER.indexOf(selected);
    selected = ORDER[(i + dir + ORDER.length) % ORDER.length];
    makeGhost(selected);
    state.hud.setBuildMode(true, selected);
  }

  function placementValid(x, z) {
    if (Math.hypot(x, z) > CONFIG.worldRadius - 2) return false;
    if (Math.hypot(x - state.player.pos.x, z - state.player.pos.z) < 2.2) return false;
    for (const n of state.world.nodes) {
      if (n.alive && Math.hypot(n.x - x, n.z - z) < 2.4) return false;
    }
    for (const s of structures) {
      if (Math.hypot(s.x - x, s.z - z) < 2.6) return false;
    }
    return true;
  }

  function placeAt(kind, x, z, opts = {}) {
    const def = BUILDINGS[kind];
    if (!opts.free && !state.inventory.spend(def.cost)) { state.hud.toast('Not enough materials'); return false; }
    let mesh = BUILDERS[kind]();
    if (opts.underConstruction) {
      // Half-built: the stake itself squashed to ~half height, with the
      // timber logs + plank stack waiting beside it.
      const inner = mesh;
      inner.scale.y = 0.55;
      const wrap = new THREE.Group();
      wrap.add(inner);
      const logMat = new THREE.MeshLambertMaterial({ color: 0xc98a4b, flatShading: true });
      for (const [lx, lz, rz] of [[0.55, 0.35, 1.25], [-0.5, -0.3, 1.45]]) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6), logMat);
        log.position.set(lx, 0.09, lz); log.rotation.z = rz; log.rotation.y = 0.6;
        log.castShadow = true; wrap.add(log);
      }
      const plankMat = new THREE.MeshLambertMaterial({ color: 0x8a6a42, flatShading: true });
      for (let i = 0; i < 3; i += 1) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.12), plankMat);
        plank.position.set(0.35, 0.04 + i * 0.07, -0.45);
        plank.rotation.y = (i - 1) * 0.25; plank.castShadow = true; wrap.add(plank);
      }
      mesh = wrap;
    }
    mesh.position.set(x, state.world.heightAt(x, z), z);
    scene.add(mesh);
    const s = {
      kind, x, z, mesh,
      hp: opts.underConstruction ? Math.round(def.hp / 2) : def.hp,
      maxHp: def.hp,
      radius: RADIUS[kind],
      lit: kind === 'hearth' || kind === 'brazier' || kind === 'cairn',
      fuel: kind === 'hearth' ? 30 : kind === 'brazier' ? 20 : 0,
      maxFuel: kind === 'hearth' ? 30 : kind === 'brazier' ? 20 : 0,
      underConstruction: !!opts.underConstruction,
    };
    structures.push(s);
    state.world.setStructures(structures);
    if (!opts.silent) {
      state.stats.built += 1;
      state.audio.build();
      state.effects.burst(x, 0.8, z, 0xc88a4b, 12, 4);
      if (!state.staging) state.effects.popup(`${def.name} built`, x, 2.2, z, '#e8a34c');
    }
    return true;
  }

  function place(kind, x, z) {
    return placeAt(kind, x, z);
  }

  /** The half-built camp the game opens on: a lit hearth + 2 stakes, one
   *  still mid-construction. Free + silent: it is the world's starting
   *  state, not a player craft. Positions are the canonical camp. */
  function placeStarterCamp() {
    const cx = CONFIG.campX, cz = CONFIG.campZ;
    placeAt('hearth', cx, cz, { free: true, silent: true });
    placeAt('stake', cx - 4, cz + 5, { free: true, silent: true });
    placeAt('stake', cx + 2, cz + 4, { free: true, silent: true, underConstruction: true });
  }

  /** Feed a hearth/brazier 1 Resin from the inventory (F near it). */
  function refuel() {
    let best = null, bestD = 4;
    for (const s of structures) {
      if ((s.kind !== 'hearth' && s.kind !== 'brazier') || !s.maxFuel) continue;
      const d = Math.hypot(s.x - state.player.pos.x, s.z - state.player.pos.z);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (!best) return false;
    if (!state.inventory.remove('resin', 1)) { state.hud.toast('No Resin to burn'); return false; }
    best.fuel = Math.min(best.maxFuel, best.fuel + 12);
    best.lit = true;
    state.audio.chime();
    state.effects.embers(best.x, state.world.heightAt(best.x, best.z) + 1, best.z, 10);
    return true;
  }

  function damageStructure(s, amount) {
    s.hp -= amount;
    state.effects.flash(s.mesh);
    if (s.hp <= 0) {
      scene.remove(s.mesh);
      const i = structures.indexOf(s);
      if (i >= 0) structures.splice(i, 1);
      state.world.setStructures(structures);
      state.effects.burst(s.x, 1, s.z, 0x5a6470, 14, 5);
      state.effects.popup(`${BUILDINGS[s.kind].name} destroyed`, s.x, 2, s.z, '#ff6a5a');
      state.audio.thud();
    }
  }

  function update(dt, input, game) {
    // Burn fuel; a hearth with no fuel goes dark.
    for (const s of structures) {
      if (!s.maxFuel) continue;
      if (s.lit) {
        s.fuel -= (BUILDINGS[s.kind].fuelPerSec || 0.1) * dt;
        if (s.fuel <= 0) { s.fuel = 0; s.lit = false; game.hud.toast(`${BUILDINGS[s.kind].name} burned out — press F with Resin to refuel`); }
      }
      // Fire flicker on the mesh.
      if (s.mesh.userData.fire) {
        s.mesh.userData.fire.scale.y = 1 + Math.sin(game.time * 9 + s.x) * 0.12;
        s.mesh.userData.fireIn.scale.y = 1 + Math.sin(game.time * 12 + s.z) * 0.18;
      }
      // Firelight halo, fuel arc, ember sparks (lit hearths/braziers).
      const ud = s.mesh.userData;
      const near = Math.hypot(s.x - game.player.pos.x, s.z - game.player.pos.z) < 9;
      if (ud.halo) {
        const flick = 0.55 + 0.18 * Math.sin(game.time * 7 + s.x * 2) * Math.sin(game.time * 4.3 + s.z);
        ud.halo.material.opacity = s.lit ? flick : 0;
        ud.halo.visible = s.lit;
      }
      if (ud.fuelRing) {
        const show = s.lit && near;
        ud.fuelRing.visible = show;
        ud.fuelBg.visible = show;
        if (show) {
          const frac = Math.max(0, Math.min(1, s.fuel / s.maxFuel));
          if (Math.abs(frac - (s._ringFrac ?? -1)) > 0.05) {
            s._ringFrac = frac;
            ud.fuelRing.geometry.dispose();
            ud.fuelRing.geometry = new THREE.TorusGeometry(ud.fuelRadius, ud.fuelTube, 6, 32, Math.max(0.001, frac * Math.PI * 2));
          }
        }
      }
      if (s.lit) {
        s.emberT = (s.emberT || 0) + dt;
        if (s.emberT > 0.6) {
          s.emberT = 0;
          state.effects.embers(s.x, state.world.heightAt(s.x, s.z) + 1, s.z, 3);
        }
      }
    }
    // Build-mode keys.
    if (input.consume('KeyB')) setBuildMode(!buildMode);
    if (buildMode && input.consume('KeyQ')) cycleSelection(-1);
    if (buildMode && input.consume('KeyR')) cycleSelection(1);
    if (input.consume('KeyF')) refuel();

    if (!buildMode) { if (ghost) ghost.visible = false; return; }
    // Ghost follows the mouse, snapped to a half-unit grid.
    const aim = game.camera.worldFromScreen(input.mouse.x, input.mouse.y);
    if (!aim) return;
    ghostPos.x = Math.round(aim.x * 2) / 2;
    ghostPos.z = Math.round(aim.z * 2) / 2;
    ghost.position.set(ghostPos.x, game.world.heightAt(ghostPos.x, ghostPos.z), ghostPos.z);
    ghost.visible = true;
    ghostValid = placementValid(ghostPos.x, ghostPos.z) && state.inventory.has(BUILDINGS[selected].cost);
    ghostMat.color.setHex(ghostValid ? 0x3ddc5a : 0xdc3d3d);
    if (input.mouseClicked) {
      if (ghostValid) place(selected, ghostPos.x, ghostPos.z);
      else state.hud.toast('Cannot build here');
    }
  }

  return { structures, setBuildMode, stageGhost, cycleSelection, place, placeAt, placeStarterCamp, refuel, damageStructure, update, get buildMode() { return buildMode; }, get selected() { return selected; } };
}
