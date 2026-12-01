// KILNMOOR — day/night clock, sun/moon rig, fog and flickering firelight.
// One job: the sky. It turns dayTime into light, shadow and fog, and keeps
// the hearths, braziers and the player's torch burning warm against the dark.

import { daylightAt, darknessAt } from './palette.js';

export function createLighting(scene) {
  const sun = new THREE.DirectionalLight(0xfff2cc, 1.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xcfe0ea, 0x7a8a5a, 0.7);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambient);

  scene.fog = new THREE.FogExp2(0xaec6ce, 0.006);
  scene.background = new THREE.Color(0xd4e4ee);

  // A small pool of warm point lights, handed out to the nearest burning
  // hearths / braziers / torch each frame (Three.js forward rendering caps
  // how many point lights stay cheap, so we reuse, never allocate).
  const fireLights = [];
  for (let i = 0; i < 5; i += 1) {
    const pl = new THREE.PointLight(0xff8a2f, 0, 18, 1.5);
    pl.castShadow = false;
    scene.add(pl);
    fireLights.push({ light: pl, seed: i * 1.7 + 0.4 });
  }

  // v2: the player's own lantern — a dedicated warm light that follows the
  // explorer at dusk/night so the avatar (and its torch) reads in the dark
  // hero shot, plus a visible pool of light on the ground underfoot.
  const lantern = new THREE.PointLight(0xffb942, 0, 15, 1.6);
  lantern.castShadow = false;
  scene.add(lantern);
  const lanternPool = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 24),
    new THREE.MeshBasicMaterial({ color: 0xffb942, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  lanternPool.rotation.x = -Math.PI / 2;
  scene.add(lanternPool);

  let flickerT = 0;

  function update(dayTime, weather, state) {
    const dl = daylightAt(dayTime);
    const dark = darknessAt(dayTime);
    flickerT += 0.016;

    // Sun arcs east->west; at night it drops and the rig turns moon-blue.
    const ang = dayTime * Math.PI * 2 - Math.PI / 2;
    const elev = Math.sin(dayTime * Math.PI * 2);
    const sunX = Math.cos(ang) * 55;
    const sunY = Math.max(8, 18 + elev * 42);
    const sunZ = Math.sin(ang) * 55;
    sun.position.set(sunX, sunY, sunZ);
    sun.color.setHex(dl.sunColor);
    sun.intensity = dl.sunIntensity * (weather.kind === 'squall' ? 0.55 : 1);
    sun.target.position.set(0, 0, 0);

    hemi.color.setHex(dl.hemiSky);
    hemi.groundColor.setHex(dl.hemiGround);
    hemi.intensity = 0.55 + dl.ambient * 0.4;
    ambient.intensity = dl.ambient * 0.35;

    const fogDensity = dl.fogDensity * (weather.kind === 'squall' ? 1.7 : weather.kind === 'drizzle' ? 1.25 : 1);
    scene.fog.color.setHex(dl.fogColor);
    scene.fog.density = fogDensity;
    scene.background.setHex(dl.skyColor);

    // Hand the fire lights to the nearest burning sources.
    const sources = [];
    for (const s of state.structures) {
      if ((s.kind === 'hearth' || s.kind === 'brazier' || s.kind === 'cairn') && s.lit) {
        sources.push({ x: s.x, z: s.z, y: state.world.heightAt(s.x, s.z) + 1.2, intensity: s.kind === 'hearth' ? 3.2 : 2.2 });
      }
    }
    if (state.player.torchLit) {
      sources.push({ x: state.player.pos.x, z: state.player.pos.z, y: state.world.heightAt(state.player.pos.x, state.player.pos.z) + 1.6, intensity: 2.4 });
    }
    // Nearest first, so the lights that matter most get a slot.
    const px = state.player.pos.x, pz = state.player.pos.z;
    sources.sort((a, b) => (Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)));
    for (let i = 0; i < fireLights.length; i += 1) {
      const fl = fireLights[i];
      const src = sources[i];
      if (!src) { fl.light.intensity = 0; continue; }
      const flick = 0.85 + 0.15 * Math.sin(flickerT * 9 + fl.seed * 7) * Math.sin(flickerT * 5.3 + fl.seed * 3);
      fl.light.position.set(src.x, src.y, src.z);
      fl.light.intensity = src.intensity * flick * (0.35 + dark * 0.65 + 0.35);
    }

    // The lantern: off by day, warming up at dusk, full at night.
    const lanternFlick = 0.92 + 0.08 * Math.sin(flickerT * 7.3) * Math.sin(flickerT * 4.1);
    const px2 = state.player.pos.x, pz2 = state.player.pos.z;
    const py2 = state.world.heightAt(px2, pz2);
    lantern.position.set(px2, py2 + 1.8, pz2);
    lantern.intensity = dark * 2.4 * lanternFlick;
    lanternPool.position.set(px2, py2 + 0.08, pz2);
    lanternPool.material.opacity = dark * 0.17 * lanternFlick;
  }

  return { sun, hemi, ambient, update };
}
