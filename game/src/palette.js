// KILNMOOR — centralised colour tokens, time-of-day lighting keyframes and
// weather mood palettes. One job: every colour the game ever shows comes from
// here, so the ember-gold / slate-teal / indigo-violet harmony stays coherent.

// Basalt-and-copper HUD + world tokens.
export const PALETTE = {
  ink: 0x1e1e1e,
  basalt: 0x171b21,
  basaltPanel: '#171b21',
  copper: 0xc88a4b,
  copperBright: '#e8a34c',
  cream: 0xf5f1e8,
  ember: 0xf5b942,
  emberHot: 0xff7a2f,
  slateTeal: 0x4d7d8a,
  tealDeep: 0x2e5a66,
  indigoNight: 0x1a1a3e,
  violetNight: 0x2a1e4e,
  fogDay: 0x9db8c0,
  fogDusk: 0xc98a5a,
  fogNight: 0x1c1c38,
  grassOchre: 0xb08d3e,
  grassMoss: 0x5a7d4a,
  basaltRock: 0x4a5560,
  basaltDark: 0x333c46,
  birchBark: 0xd9a86c,
  birchLeaf: 0xc98a4b,
  resinAmber: 0xd97706,
  berryRed: 0xb83a2d,
  stalkerCyan: 0x22d3ee,
  hulkViolet: 0xa855f7,
  wispLime: 0xa3e635,
};

// Time-of-day keyframes. dayTime 0..1: 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight.
// Each keyframe holds the sun/moon rig and the sky/fog mood at that moment.
const KEYS = [
  { t: 0.00, sun: 0xffb36b, sunI: 0.55, hemiSky: 0x8fa8b8, hemiGround: 0x5a4a3a, fog: 0x9db8c0, fogD: 0.012, amb: 0.45, sky: 0xa8c4d4 },
  { t: 0.12, sun: 0xffe0a8, sunI: 1.05, hemiSky: 0xbcd4e0, hemiGround: 0x6a7d5a, fog: 0xa8c0c8, fogD: 0.008, amb: 0.62, sky: 0xc4d8e8 },
  { t: 0.25, sun: 0xfff2cc, sunI: 1.35, hemiSky: 0xcfe0ea, hemiGround: 0x7a8a5a, fog: 0xaec6ce, fogD: 0.006, amb: 0.75, sky: 0xd4e4ee },
  { t: 0.38, sun: 0xffd9a0, sunI: 1.1,  hemiSky: 0xc0c8d0, hemiGround: 0x6a6a4a, fog: 0xb0b8b8, fogD: 0.008, amb: 0.6,  sky: 0xc8c8b8 },
  { t: 0.50, sun: 0xff8a3d, sunI: 0.85, hemiSky: 0xd88a5a, hemiGround: 0x4a3a2a, fog: 0xc98a5a, fogD: 0.012, amb: 0.5,  sky: 0xe08a4a },
  { t: 0.58, sun: 0x8a5a9e, sunI: 0.5,  hemiSky: 0x7a6a9a, hemiGround: 0x2e2e3e, fog: 0x6a5a7a, fogD: 0.016, amb: 0.4,  sky: 0x7a5a8a },
  { t: 0.70, sun: 0x7a86d8, sunI: 0.34, hemiSky: 0x4a4a7a, hemiGround: 0x20202e, fog: 0x28284a, fogD: 0.022, amb: 0.32, sky: 0x36366a },
  { t: 0.85, sun: 0x8a92e8, sunI: 0.36, hemiSky: 0x4a4a7e, hemiGround: 0x202032, fog: 0x2a2a4e, fogD: 0.024, amb: 0.34, sky: 0x3a3a6e },
  { t: 1.00, sun: 0xffb36b, sunI: 0.55, hemiSky: 0x8fa8b8, hemiGround: 0x5a4a3a, fog: 0x9db8c0, fogD: 0.012, amb: 0.45, sky: 0xa8c4d4 },
];

function lerp(a, b, f) { return a + (b - a) * f; }
function lerpColor(c1, c2, f) {
  const r1 = (c1 >> 16) & 255, g1 = (c1 >> 8) & 255, b1 = c1 & 255;
  const r2 = (c2 >> 16) & 255, g2 = (c2 >> 8) & 255, b2 = c2 & 255;
  return ((Math.round(lerp(r1, r2, f)) << 16) | (Math.round(lerp(g1, g2, f)) << 8) | Math.round(lerp(b1, b2, f))) >>> 0;
}

/** Interpolated lighting rig for a time of day (0..1). */
export function daylightAt(dayTime) {
  const t = ((dayTime % 1) + 1) % 1;
  let a = KEYS[KEYS.length - 1];
  let b = KEYS[0];
  for (let i = 0; i < KEYS.length - 1; i += 1) {
    if (t >= KEYS[i].t && t <= KEYS[i + 1].t) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  }
  const span = Math.max(0.0001, b.t - a.t);
  const f = Math.min(1, Math.max(0, (t - a.t) / span));
  return {
    sunColor: lerpColor(a.sun, b.sun, f),
    sunIntensity: lerp(a.sunI, b.sunI, f),
    hemiSky: lerpColor(a.hemiSky, b.hemiSky, f),
    hemiGround: lerpColor(a.hemiGround, b.hemiGround, f),
    fogColor: lerpColor(a.fog, b.fog, f),
    fogDensity: lerp(a.fogD, b.fogD, f),
    ambient: lerp(a.amb, b.amb, f),
    skyColor: lerpColor(a.sky, b.sky, f),
  };
}

/** 0..1 darkness factor: 0 at noon, 1 at midnight. Drives zoom-out + HUD dial. */
export function darknessAt(dayTime) {
  const t = ((dayTime % 1) + 1) % 1;
  if (t < 0.45) return 0;
  if (t < 0.58) return (t - 0.45) / 0.13 * 0.6;
  if (t < 0.92) return 0.6 + ((t - 0.58) / 0.34) * 0.4;
  return 1 - ((t - 0.92) / 0.08) * 0.6;
}

/** Phase name for the HUD dial and the weather badge. */
export function phaseName(dayTime) {
  const t = ((dayTime % 1) + 1) % 1;
  if (t < 0.2) return 'Dawn';
  if (t < 0.45) return 'Day';
  if (t < 0.58) return 'Dusk';
  if (t < 0.92) return 'Night';
  return 'Pre-dawn';
}

export function isNight(dayTime) {
  const t = ((dayTime % 1) + 1) % 1;
  return t >= 0.58 && t < 0.92;
}
export function isDusk(dayTime) {
  const t = ((dayTime % 1) + 1) % 1;
  return t >= 0.45 && t < 0.58;
}
