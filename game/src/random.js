// KILNMOOR — seeded randomness. One job: deterministic numbers, so a seed
// always grows the same moor and the same screenshot staging.

// mulberry32: small, fast, seedable PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic 2D value noise: smooth, tileable-ish, seeded by hashing coords.
function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) % 100000) / 100000;
}
function smooth(f) { return f * f * (3 - 2 * f); }

export function makeNoise2D(seed) {
  return function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    const u = smooth(fx), v = smooth(fz);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
}

// Fractal brownian motion: layered noise for terrain height + biome patches.
export function makeFbm(seed, octaves = 4) {
  const base = makeNoise2D(seed);
  return function fbm(x, z) {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o += 1) {
      sum += base(x * freq, z * freq) * amp;
      norm += amp;
      amp *= 0.5; freq *= 2.1;
    }
    return sum / norm;
  };
}
