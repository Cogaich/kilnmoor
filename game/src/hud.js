// KILNMOOR — the HUD, in the same basalt-and-copper art as the world.
// One job: every number and button the player reads. DOM over the canvas:
// health/hunger/warmth bars, brass day-night dial, 6-slot hotbar, craft and
// build strips, edge threat chevrons, title and game-over screens, toasts.

import { ITEMS, RECIPES, BUILDINGS } from './config.js';
import { isNight } from './palette.js';

function drawIcon(canvas, id) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  g.lineJoin = 'round';
  if (id === 'timber') {
    g.fillStyle = '#8a5a30'; g.fillRect(6, 12, 20, 8);
    g.fillStyle = '#c98a4b'; g.fillRect(6, 12, 20, 3);
    g.fillStyle = '#e8c890'; g.beginPath(); g.arc(26, 16, 4, 0, 7); g.fill();
  } else if (id === 'flint') {
    g.fillStyle = '#8b98a8';
    g.beginPath(); g.moveTo(16, 4); g.lineTo(26, 14); g.lineTo(22, 28); g.lineTo(10, 26); g.lineTo(6, 12); g.closePath(); g.fill();
    g.fillStyle = '#c9d4de'; g.beginPath(); g.moveTo(16, 4); g.lineTo(22, 12); g.lineTo(12, 12); g.closePath(); g.fill();
  } else if (id === 'resin') {
    g.fillStyle = '#d97706';
    g.beginPath(); g.moveTo(16, 4); g.lineTo(26, 14); g.lineTo(16, 28); g.lineTo(6, 14); g.closePath(); g.fill();
    g.fillStyle = '#f5b942'; g.beginPath(); g.moveTo(16, 8); g.lineTo(21, 14); g.lineTo(16, 22); g.lineTo(11, 14); g.closePath(); g.fill();
  } else if (id === 'berry') {
    g.fillStyle = '#b83a2d'; g.beginPath(); g.arc(13, 18, 7, 0, 7); g.fill();
    g.beginPath(); g.arc(21, 20, 6, 0, 7); g.fill();
    g.fillStyle = '#e86a5a'; g.beginPath(); g.arc(11, 15, 2.5, 0, 7); g.fill();
    g.fillStyle = '#5a7d4a'; g.fillRect(15, 7, 5, 4);
  } else if (id === 'roasted') {
    g.fillStyle = '#e8a34c'; g.beginPath(); g.arc(16, 17, 9, 0, 7); g.fill();
    g.fillStyle = '#8a5a30'; g.beginPath(); g.arc(16, 17, 5, 0, 7); g.fill();
    g.fillStyle = '#f5c86b'; g.beginPath(); g.arc(13, 13, 3, 0, 7); g.fill();
  } else if (id === 'hatchet') {
    g.fillStyle = '#6a4a2a'; g.fillRect(13, 8, 5, 18);
    g.fillStyle = '#9aa8b4'; g.beginPath(); g.moveTo(18, 6); g.lineTo(28, 8); g.lineTo(28, 16); g.lineTo(18, 14); g.closePath(); g.fill();
  } else if (id === 'torch') {
    g.fillStyle = '#5a3a22'; g.fillRect(14, 14, 5, 14);
    g.fillStyle = '#f5b942'; g.beginPath(); g.moveTo(16, 3); g.quadraticCurveTo(24, 10, 16, 16); g.quadraticCurveTo(8, 10, 16, 3); g.fill();
    g.fillStyle = '#ff8a2f'; g.beginPath(); g.arc(16, 12, 3.5, 0, 7); g.fill();
  } else if (id === 'spear') {
    g.fillStyle = '#7a5a34'; g.fillRect(14, 12, 4, 17);
    g.fillStyle = '#a8b8c8'; g.beginPath(); g.moveTo(16, 2); g.lineTo(21, 13); g.lineTo(11, 13); g.closePath(); g.fill();
  }
}

export function createHUD(state, callbacks) {
  const $ = (id) => document.getElementById(id);
  const hud = {
    hpFill: $('hp-fill'), hpText: $('hp-text'),
    hungerFill: $('hunger-fill'), hungerText: $('hunger-text'),
    warmthFill: $('warmth-fill'), warmthText: $('warmth-text'),
    phaseText: $('phase-text'), nightText: $('night-text'), weatherBadge: $('weather-badge'),
    dial: $('dial-canvas'), hotbar: $('hotbar'),
    craftStrip: $('craft-strip'), buildStrip: $('build-strip'),
    chevrons: $('chevrons'), toastEl: $('toast'),
    titleScreen: $('title-screen'), gameOver: $('game-over'), goStats: $('go-stats'),
  };
  let toastT = 0;
  let lastScreen = '';

  // --- hotbar: 6 slots with canvas icons, counts, keybinds ---
  const slotEls = [];
  for (let i = 0; i < 6; i += 1) {
    const d = document.createElement('div');
    d.className = 'slot';
    d.innerHTML = `<canvas width="32" height="32"></canvas><span class="count"></span><span class="key">${i + 1}</span>`;
    d.addEventListener('click', () => {
      state.inventory.select(i);
      const s = state.inventory.selectedSlot();
      if (s && s.id && (s.id === 'hatchet' || s.id === 'torch' || s.id === 'spear')) state.player.equip(s.id);
    });
    hud.hotbar.appendChild(d);
    slotEls.push(d);
  }

  // --- craft strip ---
  const craftBtns = {};
  for (const [id, r] of Object.entries(RECIPES)) {
    const b = document.createElement('button');
    b.className = 'craft-btn';
    b.innerHTML = `<canvas width="28" height="28"></canvas><span class="nm">${r.name}</span><span class="cost">${Object.entries(r.cost).map(([k, n]) => `${n} ${ITEMS[k].name}`).join(' + ')}</span><span class="note">${r.note}</span>`;
    drawIcon(b.querySelector('canvas'), r.makes);
    b.addEventListener('click', () => state.inventory.craft(id, state));
    hud.craftStrip.appendChild(b);
    craftBtns[id] = b;
  }

  // --- build strip ---
  const buildBtns = {};
  for (const [id, bdef] of Object.entries(BUILDINGS)) {
    const b = document.createElement('button');
    b.className = 'build-btn';
    b.innerHTML = `<span class="nm">${bdef.name}</span><span class="cost">${Object.entries(bdef.cost).map(([k, n]) => `${n} ${ITEMS[k].name}`).join(' + ')}</span><span class="note">${bdef.note}</span>`;
    b.addEventListener('click', () => {
      state.building.setBuildMode(true, id);
    });
    hud.buildStrip.appendChild(b);
    buildBtns[id] = b;
  }

  $('play-btn').addEventListener('click', () => callbacks.start());

  // --- hotkey pills: shown when the side panels are closed ---
  const craftPill = $('pill-craft'), buildPill = $('pill-build');
  if (craftPill) craftPill.addEventListener('click', () => {
    hud.craftStrip.classList.toggle('collapsed');
  });
  if (buildPill) buildPill.addEventListener('click', () => {
    state.building.setBuildMode(!state.building.buildMode);
  });
  $('restart-btn').addEventListener('click', () => callbacks.restart());
  $('mute-btn').addEventListener('click', (e) => {
    const m = !state.audio.isMuted();
    state.audio.setMuted(m);
    e.currentTarget.textContent = m ? 'SOUND OFF' : 'SOUND ON';
  });

  function toast(msg) {
    hud.toastEl.textContent = msg;
    hud.toastEl.style.opacity = '1';
    toastT = 3.2;
  }

  function setBuildMode(on, kind) {
    hud.buildStrip.classList.toggle('open', on);
    for (const [id, b] of Object.entries(buildBtns)) b.classList.toggle('active', on && id === kind);
  }

  function drawDial() {
    const g = hud.dial.getContext('2d');
    const W = hud.dial.width, C = W / 2;
    g.clearRect(0, 0, W, W);
    g.strokeStyle = '#c88a4b'; g.lineWidth = 3;
    g.beginPath(); g.arc(C, C, C - 3, 0, 7); g.stroke();
    g.fillStyle = '#171b21';
    g.beginPath(); g.arc(C, C, C - 6, 0, 7); g.fill();
    // Ticks: dawn / noon / dusk / midnight.
    g.strokeStyle = '#8a7a5a'; g.lineWidth = 1.5;
    for (const a of [0, 0.25, 0.5, 0.75]) {
      const ang = a * Math.PI * 2 - Math.PI / 2;
      g.beginPath();
      g.moveTo(C + Math.cos(ang) * (C - 8), C + Math.sin(ang) * (C - 8));
      g.lineTo(C + Math.cos(ang) * (C - 3), C + Math.sin(ang) * (C - 3));
      g.stroke();
    }
    const ang = state.dayTime * Math.PI * 2 - Math.PI / 2;
    // Sun dot.
    g.fillStyle = '#f5b942';
    g.beginPath(); g.arc(C + Math.cos(ang) * (C - 13), C + Math.sin(ang) * (C - 13), 5, 0, 7); g.fill();
    // Moon dot opposite.
    g.fillStyle = '#c8d4f0';
    g.beginPath(); g.arc(C - Math.cos(ang) * (C - 13), C - Math.sin(ang) * (C - 13), 4, 0, 7); g.fill();
  }

  // Threat chevrons: one per creature, reused.
  const chevEls = [];
  function updateChevrons(camera) {
    const w = window.innerWidth, h = window.innerHeight;
    const v = new THREE.Vector3();
    let idx = 0;
    for (const c of state.creatures.list) {
      if (c.hp <= 0) continue;
      v.set(c.pos.x, c.pos.y + 1.5, c.pos.z).project(camera);
      const behind = v.z > 1;
      const nx = behind ? -v.x : v.x, ny = behind ? -v.y : v.y;
      const onScreen = !behind && Math.abs(nx) < 0.82 && Math.abs(ny) < 0.78;
      if (onScreen) continue;
      if (idx >= chevEls.length) {
        const el = document.createElement('div');
        el.className = 'chevron';
        hud.chevrons.appendChild(el);
        chevEls.push(el);
      }
      const el = chevEls[idx];
      idx += 1;
      const dx = nx, dy = -ny;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const m = 46;
      const cx = w / 2 + ux * (Math.min(w, h) / 2 - m);
      const cy = h / 2 + uy * (Math.min(w, h) / 2 - m);
      const ang = Math.atan2(uy, ux) * 180 / Math.PI + 90;
      el.style.display = 'block';
      el.style.transform = `translate(-50%,-50%) translate(${cx.toFixed(0)}px, ${cy.toFixed(0)}px) rotate(${ang.toFixed(0)}deg)`;
      el.style.borderBottomColor = `#${CREATURES_COL[c.kind]}`;
      el.dataset.kind = c.kind;
    }
    for (let i = idx; i < chevEls.length; i += 1) chevEls[i].style.display = 'none';
  }
  const CREATURES_COL = { stalker: '22d3ee', hulk: 'a855f7', wisp: 'a3e635' };

  function update(dt) {
    const p = state.player;
    hud.hpFill.style.width = `${Math.max(0, p.hp)}%`;
    hud.hpText.textContent = `HEALTH ${Math.ceil(p.hp)}`;
    hud.hungerFill.style.width = `${Math.max(0, p.hunger)}%`;
    hud.hungerText.textContent = `HUNGER ${Math.ceil(p.hunger)}`;
    hud.warmthFill.style.width = `${Math.round(p.warmth * 100)}%`;
    hud.warmthText.textContent = p.warmth > 0.6 ? 'WARM' : p.warmth > 0.25 ? 'CHILLY' : 'FREEZING';
    // Day/night counter: one label — DAY 1 at Day/Dusk, NIGHT 1/2 at Night.
    hud.phaseText.textContent = isNight(state.dayTime) ? `NIGHT ${state.night}` : `DAY ${state.day}`;
    hud.nightText.style.display = 'none';
    hud.weatherBadge.textContent = state.weather.state.kind === 'clear' ? 'CLEAR MIST' : state.weather.state.kind === 'drizzle' ? 'MOOR DRIZZLE' : 'ASH SQUALL';
    drawDial();

    // Hotbar.
    for (let i = 0; i < 6; i += 1) {
      const s = state.inventory.slots[i];
      const el = slotEls[i];
      const cv = el.querySelector('canvas');
      el.classList.toggle('selected', i === state.inventory.selected);
      el.querySelector('.count').textContent = s.id ? String(s.count) : '';
      if (s.id) drawIcon(cv, s.id);
      else { const g = cv.getContext('2d'); g.clearRect(0, 0, 32, 32); }
    }
    // Craft buttons: affordable?
    for (const [id, b] of Object.entries(craftBtns)) {
      b.classList.toggle('disabled', !state.inventory.has(RECIPES[id].cost));
    }
    for (const [id, b] of Object.entries(buildBtns)) {
      b.classList.toggle('disabled', !state.inventory.has(BUILDINGS[id].cost));
    }
    // Hotkey pills: [C] when the craft strip is collapsed, [B] when the
    // build strip is closed — so the player knows the panels exist.
    if (craftPill) craftPill.style.display = hud.craftStrip.classList.contains('collapsed') ? 'block' : 'none';
    if (buildPill) buildPill.style.display = state.building.buildMode ? 'none' : 'block';
    // Screens.
    if (state.screen !== lastScreen) {
      hud.titleScreen.style.display = state.screen === 'title' ? 'flex' : 'none';
      hud.gameOver.style.display = state.screen === 'over' ? 'flex' : 'none';
      if (state.screen === 'over') {
        hud.goStats.innerHTML =
          `<div>Nights survived <b>${Math.max(0, state.night - 1)}</b></div>` +
          `<div>Resources gathered <b>${Object.values(state.stats.gathered).reduce((a, b) => a + b, 0)}</b></div>` +
          `<div>Structures built <b>${state.stats.built}</b></div>` +
          `<div>Creatures defeated <b>${state.stats.kills}</b></div>` +
          `<div>Berries roasted <b>${state.stats.cooked}</b></div>`;
      }
      lastScreen = state.screen;
    }
    // Toast fade.
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) hud.toastEl.style.opacity = '0';
    }
    // Night is dark: keep the HUD readable (CSS handles it; nothing to do).
    if (isNight(state.dayTime)) hud.weatherBadge.classList.add('night');
    else hud.weatherBadge.classList.remove('night');
  }

  return { update, toast, setBuildMode, updateChevrons, drawIcon };
}
