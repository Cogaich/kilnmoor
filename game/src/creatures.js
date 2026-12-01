// KILNMOOR — the three night creatures: distinct AI, telegraphed attacks,
// firelight avoidance and night wave scaling. One job: the threat.
// Mirestalker circles the light and darts in; Basalt Hulk telegraphs a slam;
// Gloomwisp drifts to lit hearths and drains their fire.

import { CREATURES, CONFIG, waveForNight } from './config.js';
import { buildMirestalker, buildHulk, buildWisp } from './meshes.js';

const BUILDERS = { stalker: buildMirestalker, hulk: buildHulk, wisp: buildWisp };
// HP-bar height above the creature's feet (scaled models are taller).
const BAR_HEIGHT = { stalker: 1.6, hulk: 3.1, wisp: 2.5 };

export function createCreatures(scene, state) {
  const list = [];
  const hpLayer = document.getElementById('hpbars');

  function spawn(kind, x, z) {
    const mesh = BUILDERS[kind]();
    mesh.scale.setScalar(CONFIG.actorScale[kind]); // v2: bigger threat, reads in frame
    mesh.position.set(x, state.world.heightAt(x, z), z);
    scene.add(mesh);
    const bar = document.createElement('div');
    bar.className = 'hpbar';
    bar.innerHTML = '<div class="hpfill"></div>';
    if (hpLayer) hpLayer.appendChild(bar);
    const c = {
      kind, mesh, bar,
      pos: mesh.position,
      hp: CREATURES[kind].hp, maxHp: CREATURES[kind].hp,
      speed: CREATURES[kind].speed,
      state: 'approach', t: 0,
      attackCd: 1 + Math.random(),
      fleeT: 0, lastHit: -10, damageT: 0,
      target: null, // structure a Hulk is smashing
    };
    list.push(c);
    return c;
  }

  function spawnWave(night) {
    const w = waveForNight(night);
    const R = 38;
    const kinds = [];
    for (let i = 0; i < w.stalker; i += 1) kinds.push('stalker');
    for (let i = 0; i < w.hulk; i += 1) kinds.push('hulk');
    for (let i = 0; i < w.wisp; i += 1) kinds.push('wisp');
    for (const kind of kinds) {
      const a = Math.random() * Math.PI * 2;
      spawn(kind, Math.cos(a) * R, Math.sin(a) * R);
    }
    if (kinds.length) state.hud.toast(`Night ${night} — ${kinds.length} creatures stir in the dark`);
  }

  function damage(c, amount, fromPos) {
    if (c.hp <= 0) return;
    c.hp -= amount;
    c.lastHit = state.time;
    c.damageT = 0;
    state.effects.flash(c.mesh);
    state.effects.popup(`-${amount}`, c.pos.x, 2.0, c.pos.z, '#ffd76b');
    state.effects.burst(c.pos.x, 1.2, c.pos.z, CREATURES[c.kind].color, 7, 3.5);
    if (fromPos) {
      const dx = c.pos.x - fromPos.x, dz = c.pos.z - fromPos.z;
      const d = Math.hypot(dx, dz) || 1;
      const kb = c.kind === 'hulk' ? 0.5 : c.kind === 'wisp' ? 1.4 : 1.1;
      c.pos.x += (dx / d) * kb; c.pos.z += (dz / d) * kb;
    }
    if (c.kind === 'stalker') c.fleeT = 0.7;
    if (c.hp <= 0) {
      state.stats.kills += 1;
      const drops = CREATURES[c.kind].drops;
      for (const [id, n] of Object.entries(drops)) {
        for (let i = 0; i < n; i += 1) state.world.spawnPickup(id, c.pos.x + (Math.random() - 0.5), c.pos.z + (Math.random() - 0.5), 1);
      }
      state.effects.burst(c.pos.x, 1, c.pos.z, CREATURES[c.kind].color, 16, 5);
      state.effects.popup(`${CREATURES[c.kind].name} down`, c.pos.x, 2.4, c.pos.z, '#e8d9a8');
      state.audio.thud();
      scene.remove(c.mesh);
      if (c.bar) c.bar.remove();
      const i = list.indexOf(c);
      if (i >= 0) list.splice(i, 1);
    }
  }

  /** Nearest lit fire and its distance from a point (for light avoidance). */
  function nearestLight(x, z) {
    let best = null, bestD = Infinity;
    for (const s of state.structures) {
      if (!s.lit) continue;
      const r = s.kind === 'hearth' ? 10 : 7;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < bestD) { bestD = d; best = { s, r, d }; }
    }
    return best;
  }

  function update(dt, game) {
    const p = game.player;
    for (const c of [...list]) {
      if (c.hp <= 0) continue;
      c.attackCd -= dt;
      c.fleeT = Math.max(0, c.fleeT - dt);
      const dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z;
      const distP = Math.hypot(dx, dz);
      const light = nearestLight(c.pos.x, c.pos.z);
      let mx = 0, mz = 0, speed = c.speed;

      if (c.kind === 'stalker') {
        // A lit torch drives it back.
        if (p.torchLit && distP < 4.5) c.fleeT = Math.max(c.fleeT, 0.8);
        if (c.fleeT > 0) {
          mx = -dx / (distP || 1); mz = -dz / (distP || 1);
          speed *= 1.25;
        } else if (light && light.d < light.r + 0.5) {
          // Circle the firelight's edge, never stepping into it.
          const lx = light.s.x - c.pos.x, lz = light.s.z - c.pos.z;
          const ld = Math.hypot(lx, lz) || 1;
          const tx = -lz / ld, tz = lx / ld; // tangent
          const radial = (light.r + 0.5 - ld) / 2;
          mx = tx * 0.8 + (lx / ld) * radial;
          mz = tz * 0.8 + (lz / ld) * radial;
        } else if (distP > CREATURES.stalker.attackRange) {
          mx = dx / distP; mz = dz / distP;
        } else if (c.attackCd <= 0) {
          c.attackCd = CREATURES.stalker.attackCd;
          p.takeDamage(CREATURES.stalker.damage, c.pos);
          state.audio.growl();
        }
        // Darting trot.
        c.pos.x += mx * speed * dt; c.pos.z += mz * speed * dt;
        c.mesh.rotation.y = Math.atan2(mx, mz);
        const ph = state.time * 14;
        if (c.mesh.userData.legs) {
          c.mesh.userData.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(ph + (i % 2) * Math.PI) * 0.5; });
        }
      } else if (c.kind === 'hulk') {
        // Prefer the nearest structure; otherwise the player.
        let target = null, targetD = distP, targetIsPlayer = true;
        for (const s of game.structures) {
          const d = Math.hypot(s.x - c.pos.x, s.z - c.pos.z);
          if (d < targetD) { targetD = d; target = s; targetIsPlayer = false; }
        }
        const tx = targetIsPlayer ? p.pos.x : target.x;
        const tz = targetIsPlayer ? p.pos.z : target.z;
        const tdx = tx - c.pos.x, tdz = tz - c.pos.z;
        const td = Math.hypot(tdx, tdz) || 1;
        if (c.state === 'telegraph') {
          c.t += dt;
          c.mesh.userData.armL.rotation.x = -2.2 * Math.min(1, c.t);
          c.mesh.userData.armR.rotation.x = -2.2 * Math.min(1, c.t);
          if (c.t >= 1.0) {
            c.state = 'approach';
            c.attackCd = CREATURES.hulk.attackCd;
            state.shake = Math.min(0.6, state.shake + 0.4);
            state.audio.roar();
            state.effects.burst(c.pos.x + (tdx / td) * 1.4, 0.4, c.pos.z + (tdz / td) * 1.4, 0x8a5a3a, 14, 5);
            const slamX = c.pos.x + (tdx / td) * 1.6, slamZ = c.pos.z + (tdz / td) * 1.6;
            if (Math.hypot(p.pos.x - slamX, p.pos.z - slamZ) < 3.2) p.takeDamage(CREATURES.hulk.damage, c.pos);
            for (const s of [...game.structures]) {
              if (Math.hypot(s.x - slamX, s.z - slamZ) < 3.2) game.building.damageStructure(s, 30);
            }
          }
        } else if (targetD < CREATURES.hulk.attackRange && c.attackCd <= 0) {
          c.state = 'telegraph'; c.t = 0;
          const sx = c.pos.x + (tdx / td) * 1.6, sz = c.pos.z + (tdz / td) * 1.6;
          state.effects.ring(sx, sz, game.world.heightAt(sx, sz), 0xff5a2f, 3.2, 1.0);
          state.audio.growl();
        } else {
          c.pos.x += (tdx / td) * speed * dt;
          c.pos.z += (tdz / td) * speed * dt;
          c.mesh.rotation.y = Math.atan2(tdx, tdz);
          c.mesh.userData.armL.rotation.x = Math.sin(state.time * 3) * 0.25;
          c.mesh.userData.armR.rotation.x = -Math.sin(state.time * 3) * 0.25;
        }
        if (c.mesh.userData.core) {
          const pulse = 1.6 + Math.sin(state.time * 4 + c.pos.x) * 0.7;
          c.mesh.userData.core.material.emissiveIntensity = pulse;
          if (c.mesh.userData.fissures) {
            for (const m of c.mesh.userData.fissures) m.emissiveIntensity = pulse * 0.9;
          }
        }
      } else if (c.kind === 'wisp') {
        // Drift to the nearest lit hearth/brazier and drain it.
        let target = null, bestD = Infinity;
        for (const s of game.structures) {
          if (!s.lit || !s.maxFuel) continue;
          const d = Math.hypot(s.x - c.pos.x, s.z - c.pos.z);
          if (d < bestD) { bestD = d; target = s; }
        }
        if (target) {
          const tdx = target.x - c.pos.x, tdz = target.z - c.pos.z;
          const td = Math.hypot(tdx, tdz) || 1;
          if (td > 1.6) {
            c.pos.x += (tdx / td) * speed * dt;
            c.pos.z += (tdz / td) * speed * dt;
          } else {
            target.fuel = Math.max(0, target.fuel - dt * 0.9);
            if (target.fuel <= 0) target.lit = false;
          }
          c.mesh.rotation.y = Math.atan2(tdx, tdz);
        } else {
          // No fire to drain: wander toward the player.
          if (distP > 2.5) { c.pos.x += (dx / distP) * speed * 0.6 * dt; c.pos.z += (dz / distP) * speed * 0.6 * dt; }
          else if (c.attackCd <= 0) { c.attackCd = CREATURES.wisp.attackCd; p.takeDamage(CREATURES.wisp.damage, c.pos); }
        }
        c.mesh.position.y = game.world.heightAt(c.pos.x, c.pos.z) + 1.5 + Math.sin(state.time * 2.4 + c.pos.x) * 0.35;
        if (c.mesh.userData.wingL) {
          const flap = Math.sin(state.time * 16) * 0.5;
          c.mesh.userData.wingL.rotation.z = 0.3 + flap;
          c.mesh.userData.wingR.rotation.z = -0.3 - flap;
        }
      }
      c.pos.y = game.world.heightAt(c.pos.x, c.pos.z);
      if (c.kind !== 'wisp') c.mesh.position.y = c.pos.y;
      // HP bar: shown for a few seconds after taking damage.
      if (c.bar) {
        const show = state.time - c.lastHit < 3 && c.hp < c.maxHp;
        c.bar.style.display = show ? 'block' : 'none';
        if (show) {
          c.bar.querySelector('.hpfill').style.width = `${Math.max(0, (c.hp / c.maxHp) * 100)}%`;
          c.bar.dataset.x = c.pos.x; c.bar.dataset.y = c.pos.y + BAR_HEIGHT[c.kind]; c.bar.dataset.z = c.pos.z;
        }
      }
    }
  }

  /** Project HP bars to screen space (called by main after the camera moves). */
  function projectBars(camera) {
    const w = window.innerWidth, h = window.innerHeight;
    const v = new THREE.Vector3();
    for (const c of list) {
      if (!c.bar || c.bar.style.display === 'none') continue;
      v.set(Number(c.bar.dataset.x), Number(c.bar.dataset.y), Number(c.bar.dataset.z)).project(camera);
      if (v.z > 1) { c.bar.style.display = 'none'; continue; }
      c.bar.style.transform = `translate(-50%,-100%) translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
    }
  }

  return { list, spawn, spawnWave, damage, update, projectBars };
}
