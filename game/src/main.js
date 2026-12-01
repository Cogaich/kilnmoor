// KILNMOOR — bootstrap, fixed-timestep loop and screenshot staging.
// One job: wire the modules together and run the game. main.js stays lean:
// it orchestrates, it does not own game logic.
//
// ?seed=N fixes the world. ?shot=night|day|dusk|cook (with &seed=N) stages
// that scene instead of running the loop, paints it and sets
// window.__shotReady for a screenshot.

import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { createLighting } from './lighting.js';
import { createWeather } from './weather.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { createInventory } from './inventory.js';
import { createPlayer } from './player.js';
import { createBuilding } from './building.js';
import { createCreatures } from './creatures.js';
import { createCamera } from './camera.js';
import { createHUD } from './hud.js';
import { stageShot } from './shots.js';

const FIXED_DT = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

// --- renderer ---
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const state = {
  seed, scene,
  time: 0,
  dayTime: 0.12,
  day: 1,
  night: 1,
  screen: 'title',
  hitStop: 0,
  shake: 0,
  structures: [],
  stats: { gathered: {}, built: 0, kills: 0, cooked: 0 },
};

state.world = createWorld(scene, seed);
state.lighting = createLighting(scene);
state.weather = createWeather(scene);
state.effects = createEffects(scene, () => state.camera.camera);
state.audio = createAudio();
state.inventory = createInventory();
state.player = createPlayer(scene, state);
state.building = createBuilding(scene, state);
state.creatures = createCreatures(scene, state);
state.camera = createCamera();
state.hud = createHUD(state, {
  start: () => startGame(),
  restart: () => resetGame(true),
});
state.world.setStructures(state.structures);
// v2: the game opens on a half-built camp (hearth + 2 stakes, one still
// mid-construction) so the camp is the visual anchor from the first frame.
state.building.placeStarterCamp();

// --- input ---
const input = {
  keys: {},
  pressed: new Set(),
  mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  mouseClicked: false,
  consume(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  },
};
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  input.keys[e.code] = true;
  input.pressed.add(e.code);
  state.audio.resume();
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
canvas.addEventListener('mousemove', (e) => { input.mouse.x = e.clientX; input.mouse.y = e.clientY; });
canvas.addEventListener('mousedown', (e) => {
  input.mouse.x = e.clientX; input.mouse.y = e.clientY;
  input.mouseClicked = true;
  state.audio.resume();
});
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  state.camera.camera.aspect = window.innerWidth / window.innerHeight;
  state.camera.camera.updateProjectionMatrix();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'play') state.screen = 'paused';
});

// --- game flow ---
function startGame() {
  if (state.screen !== 'title') return;
  state.screen = 'play';
  state.audio.resume();
  state.hud.toast('Survive the night. Gather by day, build by dusk.');
}
function resetGame(playNow) {
  // Fresh world, same seed: deterministic restart.
  for (const c of [...state.creatures.list]) {
    scene.remove(c.mesh);
    if (c.bar) c.bar.remove();
  }
  state.creatures.list.length = 0;
  for (const s of state.structures) scene.remove(s.mesh);
  state.structures.length = 0;
  state.world.setStructures(state.structures);
  state.building.placeStarterCamp(); // the camp is the world's starting state
  for (const p of state.world.pickups) scene.remove(p.mesh);
  state.world.pickups.length = 0;
  for (const n of state.world.nodes) {
    n.alive = true; n.hp = n.maxHp; n.respawn = 0; n.mesh.visible = true; n.mesh.scale.setScalar(1);
  }
  const pl = state.player;
  pl.pos.set(0, 0, 4);
  pl.hp = 100; pl.hunger = 92; pl.warmth = 1;
  pl.equip('hands');
  for (const s of state.inventory.slots) { s.id = null; s.count = 0; }
  state.inventory.select(0);
  state.stats = { gathered: {}, built: 0, kills: 0, cooked: 0 };
  state.dayTime = 0.12; state.day = 1; state.night = 1;
  state.time = 0; state.hitStop = 0; state.shake = 0;
  state.weather.setKind('clear');
  state.building.setBuildMode(false);
  state.camera.snapToPlayer(state);
  state.screen = playNow ? 'play' : 'title';
}

// --- fixed-timestep step ---
let prevDayTime = state.dayTime;
function step(dt) {
  state.time += dt;
  // Day/night clock + crossings.
  prevDayTime = state.dayTime;
  state.dayTime += dt / CONFIG.dayLength;
  if (state.dayTime >= 1) {
    state.dayTime -= 1;
    state.day += 1;
    state.night += 1;
    state.hud.toast(`Dawn of day ${state.day} — you survived night ${state.night - 1}`);
  } else if (prevDayTime < 0.45 && state.dayTime >= 0.45) {
    state.hud.toast('Dusk falls — night is coming. Light a torch or return to camp.');
  } else if (prevDayTime < 0.58 && state.dayTime >= 0.58) {
    state.creatures.spawnWave(state.night);
    state.audio.growl();
  }

  state.weather.update(dt, state);
  state.lighting.update(state.dayTime, state.weather, state);
  state.player.update(dt, input, state);
  state.creatures.update(dt, state);
  state.building.update(dt, input, state);
  state.world.update(dt, state);
  state.effects.update(dt, state);
  state.audio.update(dt, state);
  state.hud.update(dt);
  state.hud.updateChevrons(state.camera.camera);
  state.creatures.projectBars(state.camera.camera);
  state.camera.update(dt, state, input);
}

// --- frame loop ---
let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;

  // Global keys.
  if (input.consume('Escape') && state.screen === 'play') state.screen = 'paused';
  else if (input.consume('Escape') && state.screen === 'paused') state.screen = 'play';
  if (input.consume('KeyM')) {
    const m = !state.audio.isMuted();
    state.audio.setMuted(m);
    document.getElementById('mute-btn').textContent = m ? 'SOUND OFF' : 'SOUND ON';
  }
  if (input.consume('KeyC')) {
    document.getElementById('craft-strip').classList.toggle('collapsed');
  }
  if ((input.consume('Space') || input.consume('Enter')) && (state.screen === 'title' || state.screen === 'over')) {
    if (state.screen === 'title') startGame();
    else resetGame(true);
  }
  for (let i = 0; i < 6; i += 1) {
    if (input.consume(`Digit${i + 1}`)) {
      state.inventory.select(i);
      const s = state.inventory.selectedSlot();
      if (s && s.id && (s.id === 'hatchet' || s.id === 'torch' || s.id === 'spear')) state.player.equip(s.id);
      else if (s && s.id) state.player.equip('hands');
    }
  }
  // Eat with Q when a consumable is selected (Q also cycles build selection;
  // eating wins when the selected slot holds food).
  if (input.consume('KeyQ')) {
    const s = state.inventory.selectedSlot();
    if (s && (s.id === 'berry' || s.id === 'roasted')) state.inventory.eat(state.inventory.selected, state);
  }

  if (state.screen === 'play') {
    if (state.hitStop > 0) {
      state.hitStop -= realDt;
      renderer.render(scene, state.camera.camera);
    } else {
      accumulator += realDt;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < 5) {
        step(FIXED_DT);
        accumulator -= FIXED_DT;
        steps += 1;
        if (state.screen !== 'play') break;
      }
      if (steps === 5) accumulator = 0;
      renderer.render(scene, state.camera.camera);
    }
  } else {
    // Title / paused / game over: keep the world visible behind the overlay,
    // and keep the HUD in sync so a screen change (e.g. game over) is shown
    // even when it happened outside a step.
    state.hud.update(realDt);
    state.effects.update(realDt, state);
    state.lighting.update(state.dayTime, state.weather, state);
    state.camera.update(realDt, state, input);
    renderer.render(scene, state.camera.camera);
  }

  input.pressed.clear();
  input.mouseClicked = false;
}

// --- shot staging (no loop, paint and signal readiness) ---
if (shot) {
  state.screen = 'play';
  stageShot(shot, state);
  let painted = 0;
  function paint() {
    // Project popups / advance particles + rings so the staged frame is the
    // frame the game itself would show (the loop normally does this).
    state.effects.update(0.016, state);
    state.hud.updateChevrons(state.camera.camera);
    state.creatures.projectBars(state.camera.camera);
    renderer.render(scene, state.camera.camera);
    painted += 1;
    if (painted < 4) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  state.camera.snapToPlayer(state);
  requestAnimationFrame(frame);
}
