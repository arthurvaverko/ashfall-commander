// Small deterministic noise toolkit (no dependencies).

export function hash2(ix, iy, seed = 0) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Value noise in [-1, 1]. */
export function vnoise(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  const u = fade(fx), v = fade(fy);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

/** Fractal noise in roughly [-1, 1]; each octave is rotated to hide the lattice. */
export function fbm(x, y, oct = 5, seed = 0, gain = 0.5) {
  let a = 1, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    const rx = (x * 0.8 - y * 0.6) * f, ry = (x * 0.6 + y * 0.8) * f;
    sum += vnoise(rx + i * 17.3, ry - i * 9.1, seed + i * 31) * a;
    norm += a; a *= gain; f *= 2.03;
  }
  return sum / norm;
}

/** Ridged multifractal in [0, 1] - sharp mountain crests. */
export function ridged(x, y, oct = 5, seed = 0) {
  let a = 1, f = 1, sum = 0, norm = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    const rx = (x * 0.8 - y * 0.6) * f, ry = (x * 0.6 + y * 0.8) * f;
    let n = 1 - Math.abs(vnoise(rx + i * 5.7, ry + i * 3.1, seed + i * 13));
    n *= n; n *= w; w = Math.min(1, n * 2);
    sum += n * a; norm += a; a *= 0.5; f *= 2.1;
  }
  return sum / norm;
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
