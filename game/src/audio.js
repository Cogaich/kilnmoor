// KILNMOOR — procedural Web Audio: every sound is synthesised, no audio
// files. One job: footsteps, chops, clinks, growls, fire crackle, rain and
// wind, all from oscillators and filtered noise. Starts on first gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let windGain = null, rainGain = null, fireGain = null;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 1.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      // Ambient beds: wind (lowpassed noise), rain (highpassed noise), fire.
      windGain = ctx.createGain(); windGain.gain.value = 0.05;
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf; windSrc.loop = true;
      const windF = ctx.createBiquadFilter();
      windF.type = 'lowpass'; windF.frequency.value = 320;
      windSrc.connect(windF); windF.connect(windGain); windGain.connect(master);
      windSrc.start();
      rainGain = ctx.createGain(); rainGain.gain.value = 0;
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf; rainSrc.loop = true; rainSrc.playbackRate.value = 1.7;
      const rainF = ctx.createBiquadFilter();
      rainF.type = 'highpass'; rainF.frequency.value = 1200;
      rainSrc.connect(rainF); rainF.connect(rainGain); rainGain.connect(master);
      rainSrc.start();
      fireGain = ctx.createGain(); fireGain.gain.value = 0;
      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = noiseBuf; fireSrc.loop = true; fireSrc.playbackRate.value = 0.6;
      const fireF = ctx.createBiquadFilter();
      fireF.type = 'bandpass'; fireF.frequency.value = 900; fireF.Q.value = 0.6;
      fireSrc.connect(fireF); fireF.connect(fireGain); fireGain.connect(master);
      fireSrc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function resume() { if (ensure() && ctx.state === 'suspended') ctx.resume(); }
  function tone(freq, dur, type = 'sine', gain = 0.2, slide = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, filterFreq, gain = 0.2, type = 'bandpass', q = 1) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.5;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = filterFreq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  return {
    resume,
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
    isMuted() { return muted; },
    chop() { noise(0.09, 900, 0.3, 'bandpass', 2); tone(140, 0.07, 'triangle', 0.16, -60); },
    clink() { tone(1900, 0.12, 'sine', 0.14, -900); tone(2600, 0.08, 'sine', 0.08, -1200); },
    chime() { tone(880, 0.25, 'sine', 0.12); tone(1318, 0.3, 'sine', 0.08); },
    craft() { tone(520, 0.1, 'triangle', 0.16); setTimeout(() => tone(780, 0.14, 'triangle', 0.16), 90); setTimeout(() => tone(1040, 0.2, 'sine', 0.12), 180); },
    thud() { tone(90, 0.16, 'sine', 0.32, -40); noise(0.1, 300, 0.2, 'lowpass'); },
    growl() { tone(70, 0.5, 'sawtooth', 0.14, 30); noise(0.4, 220, 0.1, 'lowpass'); },
    step() { noise(0.05, 500, 0.05, 'lowpass'); },
    hurt() { tone(180, 0.2, 'sawtooth', 0.2, -90); },
    eat() { tone(300, 0.08, 'sine', 0.12, 80); setTimeout(() => tone(340, 0.08, 'sine', 0.1, 80), 110); },
    build() { noise(0.15, 700, 0.22, 'bandpass', 1.5); tone(220, 0.12, 'triangle', 0.14, 40); },
    roar() { tone(55, 0.7, 'sawtooth', 0.22, 25); noise(0.6, 180, 0.16, 'lowpass'); },
    /** Continuous ambience: wind by weather, rain when wet, fire near a hearth. */
    update(dt, game) {
      if (!ctx || muted) return;
      const w = game.weather.state;
      const targetWind = w.kind === 'squall' ? 0.14 : w.kind === 'drizzle' ? 0.09 : 0.05;
      const targetRain = w.kind === 'drizzle' ? 0.06 : w.kind === 'squall' ? 0.1 : 0;
      let nearFire = 0;
      for (const s of game.structures) {
        if ((s.kind === 'hearth' || s.kind === 'brazier') && s.lit) {
          const d = Math.hypot(s.x - game.player.pos.x, s.z - game.player.pos.z);
          if (d < 12) nearFire = Math.max(nearFire, 1 - d / 12);
        }
      }
      if (windGain) windGain.gain.value += (targetWind - windGain.gain.value) * dt * 0.5;
      if (rainGain) rainGain.gain.value += (targetRain - rainGain.gain.value) * dt * 0.5;
      if (fireGain) fireGain.gain.value += (nearFire * 0.12 - fireGain.gain.value) * dt * 0.5;
      // Occasional fire pops when close to a hearth.
      if (nearFire > 0.4 && Math.random() < dt * 2.2 * nearFire) noise(0.05, 1400 + Math.random() * 1200, 0.05, 'bandpass', 3);
    },
  };
}
