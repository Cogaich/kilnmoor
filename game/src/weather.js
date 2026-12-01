// KILNMOOR — dynamic weather state machine. One job: the sky's mood.
// Clear Mist -> Moor Drizzle (rain streaks + ground ripples) -> Ash Squall /
// Night Fog (drifting embers + thick fog). Transitions are slow and visible.

function makeMistTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createWeather(scene) {
  const state = { kind: 'clear', t: 0, nextIn: 45 + Math.random() * 30, intensity: 0 };
  const ORDER = ['clear', 'drizzle', 'clear', 'squall'];

  // Rain: a cylinder of falling streaks around the player.
  const RAIN_N = 500;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_N * 3);
  const rainVel = new Float32Array(RAIN_N);
  for (let i = 0; i < RAIN_N; i += 1) {
    rainPos[i * 3] = (Math.random() - 0.5) * 46;
    rainPos[i * 3 + 1] = Math.random() * 22;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
    rainVel[i] = 14 + Math.random() * 8;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({ color: 0xa8c4d4, size: 0.14, transparent: true, opacity: 0 });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.visible = false;
  scene.add(rain);

  // Ground ripples when it rains.
  const ripples = [];
  for (let i = 0; i < 10; i += 1) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 12),
      new THREE.MeshBasicMaterial({ color: 0x9db8c0, transparent: true, opacity: 0, side: THREE.DoubleSide }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    ripples.push({ mesh: m, t: 1, x: 0, z: 0 });
  }

  // Drifting mist banks.
  const mistTex = makeMistTexture();
  const mists = [];
  for (let i = 0; i < 9; i += 1) {
    const sm = new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.16, depthWrite: false });
    const sp = new THREE.Sprite(sm);
    sp.scale.set(14 + Math.random() * 10, 5 + Math.random() * 3, 1);
    sp.position.set((Math.random() - 0.5) * 80, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 80);
    scene.add(sp);
    mists.push({ sp, vx: 0.3 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.3 });
  }

  // Drifting embers for the squall / night fog.
  const EMB_N = 90;
  const embGeo = new THREE.BufferGeometry();
  const embPos = new Float32Array(EMB_N * 3);
  for (let i = 0; i < EMB_N; i += 1) {
    embPos[i * 3] = (Math.random() - 0.5) * 40;
    embPos[i * 3 + 1] = Math.random() * 8;
    embPos[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embMat = new THREE.PointsMaterial({ color: 0xff8a2f, size: 0.22, transparent: true, opacity: 0 });
  const embers = new THREE.Points(embGeo, embMat);
  embers.visible = false;
  scene.add(embers);

  function setKind(kind) {
    state.kind = kind;
    state.t = 0;
    state.nextIn = kind === 'clear' ? 40 + Math.random() * 35 : 25 + Math.random() * 20;
  }

  function update(dt, game) {
    state.t += dt;
    if (state.t > state.nextIn) {
      const idx = ORDER.indexOf(state.kind);
      setKind(ORDER[(idx + 1) % ORDER.length]);
    }
    const target = state.kind === 'clear' ? 0 : state.kind === 'drizzle' ? 0.75 : 1;
    state.intensity += (target - state.intensity) * Math.min(1, dt * 0.4);
    const inten = state.intensity;
    const p = game.player.pos;

    // Rain follows the player, falls, resets to the top.
    const raining = state.kind !== 'clear' && inten > 0.05;
    rain.visible = raining;
    if (raining) {
      rainMat.opacity = 0.55 * inten;
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_N; i += 1) {
        arr[i * 3 + 1] -= rainVel[i] * dt;
        arr[i * 3] -= dt * 2.2; // slanted by wind
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3] = p.x + (Math.random() - 0.5) * 46;
          arr[i * 3 + 1] = 16 + Math.random() * 6;
          arr[i * 3 + 2] = p.z + (Math.random() - 0.5) * 46;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(0, 0, 0);
      // Ripples spawn under the rain.
      if (Math.random() < dt * 6 * inten) {
        const r = ripples.find((x) => x.t >= 1);
        if (r) {
          r.t = 0;
          r.x = p.x + (Math.random() - 0.5) * 24;
          r.z = p.z + (Math.random() - 0.5) * 24;
          r.mesh.position.set(r.x, game.world.heightAt(r.x, r.z) + 0.08, r.z);
          r.mesh.visible = true;
        }
      }
    }
    for (const r of ripples) {
      if (r.t >= 1) { r.mesh.visible = false; continue; }
      r.t += dt * 1.4;
      const s = 0.4 + r.t * 2.2;
      r.mesh.scale.setScalar(s);
      r.mesh.material.opacity = 0.5 * (1 - r.t) * inten;
    }

    // Mist always drifts; thicker at night and in squall.
    const mistOp = 0.1 + 0.14 * inten + (game.dayTime > 0.58 ? 0.08 : 0);
    for (const m of mists) {
      m.sp.position.x += m.vx * dt;
      m.sp.position.z += m.vz * dt;
      if (m.sp.position.x > 50) m.sp.position.x = -50;
      if (m.sp.position.x < -50) m.sp.position.x = 50;
      m.sp.material.opacity = mistOp * (0.7 + 0.3 * Math.sin(game.time * 0.4 + m.vx * 9));
    }

    // Embers rise in the squall and at night.
    const emberOn = state.kind === 'squall' || game.dayTime > 0.6;
    embers.visible = emberOn;
    if (emberOn) {
      embMat.opacity = 0.75 * (state.kind === 'squall' ? inten : 0.5);
      const arr = embGeo.attributes.position.array;
      for (let i = 0; i < EMB_N; i += 1) {
        arr[i * 3 + 1] += dt * (0.6 + (i % 5) * 0.2);
        arr[i * 3] += Math.sin(game.time * 0.8 + i) * dt * 0.4;
        if (arr[i * 3 + 1] > 9) {
          arr[i * 3] = p.x + (Math.random() - 0.5) * 40;
          arr[i * 3 + 1] = 0.2;
          arr[i * 3 + 2] = p.z + (Math.random() - 0.5) * 40;
        }
      }
      embGeo.attributes.position.needsUpdate = true;
    }
  }

  return { state, setKind, update };
}
