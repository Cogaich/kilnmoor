// KILNMOOR — game juice: burst particles, hit-stop, hit-flash, telegraph
// rings and floating world-space popups. One job: make every hit and pickup
// read instantly, in the world and on the screen.

export function createEffects(scene, getCamera) {
  // Particle pool: small coloured boxes, reused, never allocated mid-fight.
  const POOL = 140;
  const parts = [];
  const partGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  for (let i = 0; i < POOL; i += 1) {
    const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.visible = false;
    scene.add(m);
    parts.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, max: 1, grav: 1, spin: 0 });
  }
  function spawnParticle(x, y, z, color, speed, life, grav) {
    const p = parts.find((q) => q.life <= 0);
    if (!p) return;
    p.mesh.visible = true;
    p.mesh.material.color.setHex(color);
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(0.7 + Math.random() * 0.8);
    const a = Math.random() * Math.PI * 2, up = Math.random() * 0.9 + 0.3;
    p.vx = Math.cos(a) * speed * (0.4 + Math.random() * 0.6);
    p.vz = Math.sin(a) * speed * (0.4 + Math.random() * 0.6);
    p.vy = up * speed;
    p.life = life * (0.7 + Math.random() * 0.6);
    p.max = p.life;
    p.grav = grav;
    p.spin = (Math.random() - 0.5) * 12;
  }
  function burst(x, y, z, color, n = 10, speed = 4) {
    for (let i = 0; i < n; i += 1) spawnParticle(x, y, z, color, speed, 0.55, 1);
  }
  function embers(x, y, z, n = 8) {
    for (let i = 0; i < n; i += 1) spawnParticle(x, y, z, 0xff8a2f, 2.2, 0.8, -0.4);
  }

  // Telegraph rings: expanding ground rings (Hulk slam warning) with a
  // pulsing translucent fill under the crisp outer ring.
  const rings = [];
  for (let i = 0; i < 6; i += 1) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1, 28),
      new THREE.MeshBasicMaterial({ color: 0xff5a2f, transparent: true, opacity: 0, side: THREE.DoubleSide }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(1, 28),
      new THREE.MeshBasicMaterial({ color: 0xff5a2f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    fill.rotation.x = -Math.PI / 2;
    fill.visible = false;
    scene.add(fill);
    rings.push({ mesh: m, fill, t: 1, maxR: 3, dur: 1 });
  }
  function ring(x, z, y, color, maxR, dur) {
    const r = rings.find((q) => q.t >= 1);
    if (!r) return null;
    r.t = 0; r.maxR = maxR; r.dur = dur;
    r.mesh.visible = true; r.fill.visible = true;
    r.mesh.material.color.setHex(color);
    r.fill.material.color.setHex(color);
    r.mesh.position.set(x, y + 0.1, z);
    r.fill.position.set(x, y + 0.08, z);
    return r;
  }

  // Hit-flash: white emissive on a group's materials, restored after 90ms.
  const flashing = [];
  function flash(group) {
    const mats = group.userData.mats || [];
    const saved = [];
    for (const m of mats) {
      if (!m.emissive) continue;
      saved.push([m, m.emissive.getHex(), m.emissiveIntensity]);
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 1.6;
    }
    if (saved.length) flashing.push({ saved, t: 0.09 });
  }

  // Floating popups: DOM chips projected from world space each frame.
  const layer = document.getElementById('popups');
  const popups = [];
  function popup(text, x, y, z, color = '#e8d9a8') {
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'popup';
    el.textContent = text;
    el.style.color = color;
    layer.appendChild(el);
    popups.push({ el, x, y, z, t: 0, life: 1.1 });
  }

  function update(dt, game) {
    // Particles.
    for (const p of parts) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vy -= 9 * p.grav * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const f = p.life / p.max;
      p.mesh.scale.setScalar(Math.max(0.05, f * (0.7 + 0.3 * f)));
      if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy *= -0.3; }
    }
    // Rings.
    for (const r of rings) {
      if (r.t >= 1) { r.mesh.visible = false; r.fill.visible = false; continue; }
      r.t += dt / r.dur;
      const f = Math.min(1, r.t);
      r.mesh.scale.setScalar(0.4 + f * r.maxR);
      r.mesh.material.opacity = 0.85 * (1 - f) + 0.1;
      r.fill.scale.setScalar(0.4 + f * r.maxR);
      r.fill.material.opacity = (0.3 + 0.12 * Math.sin(game.time * 9)) * (1 - f * 0.6);
    }
    // Flash restore.
    for (let i = flashing.length - 1; i >= 0; i -= 1) {
      flashing[i].t -= dt;
      if (flashing[i].t <= 0) {
        for (const [m, hex, inten] of flashing[i].saved) {
          m.emissive.setHex(hex);
          m.emissiveIntensity = inten;
        }
        flashing.splice(i, 1);
      }
    }
    // Popups: project to screen, rise and fade.
    const cam = getCamera();
    if (cam && layer) {
      const w = window.innerWidth, h = window.innerHeight;
      const v = new THREE.Vector3();
      for (let i = popups.length - 1; i >= 0; i -= 1) {
        const p = popups[i];
        p.t += dt;
        if (p.t >= p.life) { p.el.remove(); popups.splice(i, 1); continue; }
        v.set(p.x, p.y + p.t * 1.4, p.z).project(cam);
        const sx = (v.x * 0.5 + 0.5) * w;
        const sy = (-v.y * 0.5 + 0.5) * h;
        p.el.style.transform = `translate(-50%,-50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
        p.el.style.opacity = String(Math.max(0, 1 - p.t / p.life));
      }
    }
  }

  return { burst, embers, ring, flash, popup, update };
}
