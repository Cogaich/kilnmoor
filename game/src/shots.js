// KILNMOOR — staged screenshot scenes behind ?shot=night|day|dusk|cook.
// Each one builds a real game state (real rules, real HUD, real light) from
// a fresh reset, so the frame is what the game truly looks like, and the
// same seed always gives the same frame. The cover is the night combat shot.

import { CONFIG } from './config.js';

function resetDynamic(game) {
  // Clear creatures (mesh + HP bar + list entry).
  for (const c of [...game.creatures.list]) {
    game.scene.remove(c.mesh);
    if (c.bar) c.bar.remove();
  }
  game.creatures.list.length = 0;
  // Clear structures.
  for (const s of game.structures) game.scene.remove(s.mesh);
  game.structures.length = 0;
  game.world.setStructures(game.structures);
  // Clear pickups.
  for (const p of game.world.pickups) game.scene.remove(p.mesh);
  game.world.pickups.length = 0;
  // Restore nodes.
  for (const n of game.world.nodes) {
    n.alive = true; n.hp = n.maxHp; n.respawn = 0; n.mesh.visible = true; n.mesh.scale.setScalar(1);
  }
  // Reset player + inventory + stats.
  const pl = game.player;
  pl.pos.set(0, 0, 4);
  pl.hp = 100; pl.hunger = 90; pl.warmth = 1;
  pl.equip('hands');
  pl.attackCd = 0; pl.iframes = 0; pl.swingT = 0;
  for (const s of game.inventory.slots) { s.id = null; s.count = 0; }
  game.inventory.select(0);
  game.stats.gathered = {}; game.stats.built = 0; game.stats.kills = 0; game.stats.cooked = 0;
  game.weather.setKind('clear');
  game.building.setBuildMode(false);
  game.screen = 'play';
  game.hitStop = 0; game.shake = 0;
}

/** Set the inventory to exactly these items (clears the pre-stock first). */
function setInv(game, items) {
  for (const s of game.inventory.slots) { s.id = null; s.count = 0; }
  for (const [id, n] of Object.entries(items)) game.inventory.add(id, n);
  game.inventory.select(0);
}

function brazierAt(game, x, z) {
  game.building.place('brazier', x, z);
  const s = game.structures[game.structures.length - 1];
  if (s) { s.fuel = 20; s.lit = true; }
  return s;
}
export function stageShot(name, game) {
  game.staging = true;
  resetDynamic(game);
  // v2: every shot opens on the half-built starter camp (hearth + 2 stakes,
  // one mid-construction) so the camp anchors all four frames.
  game.building.placeStarterCamp();
  // v3: the camp hearth runs at 70% fuel so its diegetic fuel arc reads as
  // a level (not a full ring) in every shot.
  const campHearth = game.structures.find((s) => s.kind === 'hearth');
  if (campHearth) {
    campHearth.fuel = 21;
    const ud = campHearth.mesh.userData;
    if (ud.fuelRing) {
      ud.fuelRing.geometry.dispose();
      ud.fuelRing.geometry = new THREE.TorusGeometry(ud.fuelRadius, ud.fuelTube, 6, 32, Math.PI * 2 * 0.7);
    }
  }
  const pl = game.player;
  // Pre-stock so every staged build is affordable, then setInv fixes the
  // exact final inventory per shot.
  game.inventory.add('timber', 60);
  game.inventory.add('flint', 50);
  game.inventory.add('resin', 40);
  game.inventory.add('berry', 20);

  if (name === 'night') {
    // HERO: deep indigo stormy night, hearth light pool, creatures engaging.
    // v3: panels CLOSED so the whole battlefield shines; rain + ripples at
    // full strength; Hulk damaged so its world-space HP bar shows.
    game.dayTime = 0.74;
    game.night = 2;
    game.weather.setKind('drizzle');
    document.getElementById('craft-strip').classList.add('collapsed');
    pl.pos.set(0, 0, 3);
    pl.hp = 72; pl.hunger = 58;
    pl.equip('hatchet');
    brazierAt(game, -4, -2);
    brazierAt(game, 5, -3.5);
    const stalker = game.creatures.spawn('stalker', 6.5, 7.5);
    stalker.attackCd = 0.4;
    const hulk = game.creatures.spawn('hulk', -7, 5.5);
    hulk.state = 'telegraph'; hulk.t = 0.55;
    hulk.hp = 78; hulk.lastHit = 0; // damaged: HP bar shows (update never runs in staging)
    if (hulk.bar) {
      hulk.bar.style.display = 'block';
      hulk.bar.querySelector('.hpfill').style.width = '71%';
      hulk.bar.dataset.x = hulk.pos.x;
      hulk.bar.dataset.y = hulk.pos.y + 3.1;
      hulk.bar.dataset.z = hulk.pos.z;
    }
    game.effects.ring(-5.2, 6.8, game.world.heightAt(-5.2, 6.8), 0xff5a2f, 3.2, 1.0);
    game.creatures.spawn('wisp', 3, -6);
    game.world.spawnPickup('timber', 1.5, 5, 1);
    game.world.spawnPickup('resin', -2.5, 4, 1);
    game.effects.popup('-18', 6.5, 2.0, 7.5, '#ff6a5a');
    game.effects.burst(6.5, 1.2, 7.5, 0x22d3ee, 8, 3.5);
    game.effects.embers(CONFIG.campX, game.world.heightAt(CONFIG.campX, CONFIG.campZ) + 1, CONFIG.campZ, 8);
    // Partly spent: the camp already ate timber + flint.
    setInv(game, { timber: 6, flint: 3, resin: 4, berry: 6, hatchet: 1 });
    game.inventory.select(4);
  } else if (name === 'day') {
    // Bright misty daylight: chopping a birch, +Timber popup, HUD full.
    // v3: panels CLOSED to showcase the textured moorland, tall birches and
    // the clear explorer silhouette (HUD shows DAY 1).
    game.dayTime = 0.3;
    game.night = 1;
    game.weather.setKind('clear');
    document.getElementById('craft-strip').classList.add('collapsed');
    pl.pos.set(0, 0, 3);
    pl.hp = 100; pl.hunger = 85;
    pl.equip('hatchet');
    pl.swingT = 0.7;
    // Chop the birch nearest the camp so the camp stays in frame.
    const birch = game.world.nodes
      .filter((n) => n.kind === 'birch' && n.alive)
      .sort((a, b) => Math.hypot(a.x - CONFIG.campX, a.z - CONFIG.campZ) - Math.hypot(b.x - CONFIG.campX, b.z - CONFIG.campZ))[0];
    if (birch) {
      pl.pos.set(birch.x - 2.2, 0, birch.z + 1.2);
      pl.facing = Math.atan2(birch.x - pl.pos.x, birch.z - pl.pos.z);
      game.effects.burst(birch.x, 1.4, birch.z, 0xc98a4b, 10, 4);
      game.effects.popup('+2 Timber', birch.x, 2.2, birch.z, '#e8d9a8');
    }
    game.world.spawnPickup('timber', 1.2, 5.2, 1);
    game.world.spawnPickup('flint', -1.8, 5.8, 1);
    setInv(game, { timber: 4, flint: 2, berry: 3, hatchet: 1 });
    game.inventory.select(3);
  } else if (name === 'dusk') {
    // Golden dusk: built camp, ghost preview, craft in hand, wisp inbound.
    // v3: panels OPEN; the build ghost sits next to the glowing Kiln Hearth
    // by the upgraded spiked Bramble Stakes under warm sunset light.
    game.dayTime = 0.52;
    game.night = 1;
    game.weather.setKind('clear');
    pl.pos.set(0, 0, 3);
    pl.hp = 94; pl.hunger = 71;
    pl.equip('hands');
    brazierAt(game, -4, -2);
    game.building.setBuildMode(true, 'brazier');
    game.building.stageGhost(CONFIG.campX + 3.5, CONFIG.campZ + 2);
    game.creatures.spawn('wisp', 8, -5);
    game.world.spawnPickup('resin', 1.5, 5, 1);
    game.effects.embers(CONFIG.campX, game.world.heightAt(CONFIG.campX, CONFIG.campZ) + 1, CONFIG.campZ, 6);
    setInv(game, { timber: 7, flint: 4, resin: 3, berry: 5 });
  } else if (name === 'cook') {
    // Night at the hearth: cooking berries, torch lit, threat at the edge.
    // v3: panels CLOSED so the torch, the Cooked! popup and the edge threat
    // chevrons read cleanly inside the playable area.
    game.dayTime = 0.7;
    game.night = 2;
    game.weather.setKind('clear');
    document.getElementById('craft-strip').classList.add('collapsed');
    pl.pos.set(0, 0, 3);
    pl.hp = 88; pl.hunger = 40;
    pl.equip('torch');
    brazierAt(game, -4.5, -1.5);
    game.creatures.spawn('stalker', 11, -7);
    game.creatures.spawn('stalker', -10, 8);
    // "Cooked!" over the camp hearth (CONFIG.campX/Z).
    game.effects.popup('Cooked!', CONFIG.campX, 2.0, CONFIG.campZ, '#f5b942');
    game.effects.burst(CONFIG.campX, 1.2, CONFIG.campZ, 0xff8a2f, 8, 3);
    setInv(game, { timber: 2, resin: 2, berry: 2, roasted: 2, torch: 1 });
    game.inventory.select(4);
  } else {
    return stageShot('day', game);
  }

  // v3: prime the weather so a still frame shows it at full strength
  // (the loop never runs in staging, so intensity would sit at 0 and the
  // rain/ripples would never appear).
  if (game.weather.state.kind === 'drizzle') game.weather.state.intensity = 0.75;
  for (let i = 0; i < 24; i += 1) game.weather.update(0.016, game);

  // Let the light, fog and HUD settle on the staged state, then frame it.
  game.lighting.update(game.dayTime, game.weather, game);
  game.camera.snapToPlayer(game);
  game.hud.update(0.016);
  game.hud.updateChevrons(game.camera.camera);
  game.creatures.projectBars(game.camera.camera);
  game.staging = false;
  return { screen: 'play' };
}
