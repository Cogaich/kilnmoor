// KILNMOOR — the explorer: movement, sprint/hunger trade-off, harvesting,
// melee combat, dodge-step and tool switching. One job: the player.

import { CONFIG, TOOLS, NODES } from './config.js';
import { buildPlayer, buildTool } from './meshes.js';

export function createPlayer(scene, state) {
  const mesh = buildPlayer();
  mesh.scale.setScalar(CONFIG.actorScale.player); // v2: 1.3x, reads at a glance
  scene.add(mesh);
  const pos = mesh.position;
  pos.set(0, 0, 4);

  const p = {
    mesh, pos,
    vel: { x: 0, z: 0 },
    facing: 0,
    hp: 100, hunger: 92, warmth: 1,
    tool: 'hands',
    toolMesh: null,
    torchLit: false,
    attackCd: 0, dodgeCd: 0, iframes: 0,
    swingT: 0, walkPhase: 0, moving: false,
    stepT: 0,
  };

  function equip(tool) {
    if (p.toolMesh) p.mesh.userData.toolMount.remove(p.toolMesh);
    p.tool = tool;
    p.toolMesh = tool === 'hands' ? null : buildTool(tool);
    if (p.toolMesh) p.mesh.userData.toolMount.add(p.toolMesh);
    p.torchLit = tool === 'torch';
  }
  equip('hands');

  function swing() {
    p.swingT = 1;
    p.mesh.userData.armR.rotation.x = -1.4;
  }

  /** Melee swing: hits the nearest node or creature inside range + arc. */
  function attack(game) {
    if (p.attackCd > 0 || state.screen !== 'play') return;
    const tool = TOOLS[p.tool];
    p.attackCd = tool.cooldown;
    swing();
    const px = pos.x, pz = pos.z;
    const fx = Math.sin(p.facing), fz = Math.cos(p.facing);
    let best = null, bestD = Infinity, bestKind = null;
    // Nearest node in the swing arc.
    for (const n of game.world.nodes) {
      if (!n.alive) continue;
      const dx = n.x - px, dz = n.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > tool.range + 1.1) continue;
      const dot = (dx * fx + dz * fz) / Math.max(0.001, d);
      if (dot < Math.cos(CONFIG.attackArc / 2)) continue;
      if (d < bestD) { bestD = d; best = n; bestKind = 'node'; }
    }
    // Nearest creature in the swing arc.
    for (const c of game.creatures.list) {
      if (c.hp <= 0) continue;
      const dx = c.pos.x - px, dz = c.pos.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > tool.range + 0.9) continue;
      const dot = (dx * fx + dz * fz) / Math.max(0.001, d);
      if (dot < Math.cos(CONFIG.attackArc / 2)) continue;
      if (d < bestD) { bestD = d; best = c; bestKind = 'creature'; }
    }
    if (bestKind === 'node') {
      const drops = game.world.damageNode(best, 1, game.effects);
      game.audio.chop();
      game.effects.burst(best.x, game.world.heightAt(best.x, best.z) + 1.1, best.z, NODES[best.kind].color, 8, 3.5);
      if (drops.length) game.stats.gathered[best.kind] = (game.stats.gathered[best.kind] || 0) + drops.length;
      state.hitStop = 0.04;
    } else if (bestKind === 'creature') {
      game.creatures.damage(best, tool.damage, { x: px, z: pz });
      game.audio.thud();
      state.hitStop = 0.045;
    } else {
      game.audio.step();
    }
  }

  function takeDamage(amount, fromPos) {
    if (p.iframes > 0 || state.screen !== 'play') return;
    p.hp -= amount;
    p.iframes = 0.5;
    state.audio.hurt();
    state.effects.popup(`-${amount}`, pos.x, 1.9, pos.z, '#ff6a5a');
    state.shake = Math.min(0.5, state.shake + 0.25);
    state.hitStop = Math.max(state.hitStop, 0.05);
    if (fromPos) {
      const dx = pos.x - fromPos.x, dz = pos.z - fromPos.z;
      const d = Math.hypot(dx, dz) || 1;
      pos.x += (dx / d) * 0.7; pos.z += (dz / d) * 0.7;
    }
    if (p.hp <= 0) { p.hp = 0; state.screen = 'over'; }
  }

  function update(dt, input, game) {
    if (state.screen !== 'play') return;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.dodgeCd = Math.max(0, p.dodgeCd - dt);
    p.iframes = Math.max(0, p.iframes - dt);
    if (p.swingT > 0) {
      p.swingT = Math.max(0, p.swingT - dt * 3.2);
      p.mesh.userData.armR.rotation.x = -1.4 * p.swingT;
    }

    // Movement: WASD/arrows, sprint trades hunger for speed, dodge-step.
    let mx = 0, mz = 0;
    if (input.keys['KeyW'] || input.keys['ArrowUp']) mz -= 1;
    if (input.keys['KeyS'] || input.keys['ArrowDown']) mz += 1;
    if (input.keys['KeyA'] || input.keys['ArrowLeft']) mx -= 1;
    if (input.keys['KeyD'] || input.keys['ArrowRight']) mx += 1;
    const sprint = (input.keys['ShiftLeft'] || input.keys['ShiftRight']) && p.hunger > 0;
    const speed = CONFIG.playerSpeed * (sprint ? CONFIG.playerSprintMult : 1);
    const len = Math.hypot(mx, mz) || 1;
    mx /= len; mz /= len;
    p.moving = (mx !== 0 || mz !== 0);
    // Dodge-step: a quick dash in the move direction (or facing).
    if (input.consume('Space') && p.dodgeCd <= 0) {
      const dx = p.moving ? mx : Math.sin(p.facing);
      const dz = p.moving ? mz : Math.cos(p.facing);
      pos.x += dx * CONFIG.dodgeDistance;
      pos.z += dz * CONFIG.dodgeDistance;
      p.dodgeCd = CONFIG.dodgeCooldown;
      p.iframes = Math.max(p.iframes, CONFIG.dodgeIframes);
      game.effects.burst(pos.x, 0.4, pos.z, 0x9db8c0, 6, 2.5);
    }
    p.vel.x = mx * speed; p.vel.z = mz * speed;
    pos.x += p.vel.x * dt;
    pos.z += p.vel.z * dt;
    game.world.resolveCollision(pos, CONFIG.playerRadius);
    pos.y = game.world.heightAt(pos.x, pos.z);

    // Face the mouse cursor's world point (mouse-aim).
    const aim = game.camera.worldFromScreen(input.mouse.x, input.mouse.y);
    if (aim) p.facing = Math.atan2(aim.x - pos.x, aim.z - pos.z);
    mesh.rotation.y = p.facing;

    // Walk bob + leg swing.
    if (p.moving) {
      p.walkPhase += dt * 11;
      p.stepT -= dt;
      if (p.stepT <= 0) { p.stepT = 0.34; game.audio.step(); }
    }
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 0.08 : 0;
    mesh.position.y = pos.y + bob;
    mesh.userData.legL.rotation.x = p.moving ? Math.sin(p.walkPhase) * 0.55 : 0;
    mesh.userData.legR.rotation.x = p.moving ? -Math.sin(p.walkPhase) * 0.55 : 0;
    mesh.userData.cape.rotation.x = 0.12 + (p.moving ? 0.18 + Math.sin(p.walkPhase) * 0.06 : 0);
    if (p.toolMesh && p.toolMesh.userData.flame) {
      p.toolMesh.userData.flame.scale.y = 1 + Math.sin(state.time * 11) * 0.15;
    }

    // Hunger drains (faster sprinting); starving hurts; fed + warm regens.
    p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrain * (sprint && p.moving ? CONFIG.hungerSprintMult : 1) * dt);
    if (p.hunger <= 0) p.hp = Math.max(0, p.hp - CONFIG.hungerStarveDps * dt);
    // Warmth: nearest lit fire's glow. Cold nights far from light hurt.
    let warm = 0;
    for (const s of game.structures) {
      if (!s.lit) continue;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      const r = s.kind === 'hearth' ? CONFIG.warmthRadius : 7;
      if (d < r) warm = Math.max(warm, 1 - d / r);
    }
    if (p.torchLit) warm = Math.max(warm, 0.55);
    p.warmth = warm;
    const night = game.dayTime >= 0.58 && game.dayTime < 0.92;
    if (night && warm < 0.25) p.hp = Math.max(0, p.hp - CONFIG.coldDps * (1 - warm * 2) * dt);
    else if (p.hunger > 25 && warm > 0.3) p.hp = Math.min(100, p.hp + CONFIG.healthRegen * dt);
    if (p.hp <= 0) { p.hp = 0; state.screen = 'over'; }

    // Attack input: E or left click.
    if (input.consume('KeyE') || input.mouseClicked) attack(game);
  }

  // Return p itself (not a spread copy) so assignments to player.hp /
  // player.hunger from inventory, resetGame and shot staging update the
  // live values the update loop reads.
  Object.assign(p, { equip, attack, takeDamage, update });
  return p;
}
