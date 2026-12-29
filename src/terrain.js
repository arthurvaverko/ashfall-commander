import * as THREE from 'three';
import { fbm, ridged, smoothstep, hash2, mulberry32, clamp, lerp } from './noise.js';
import { PLATEAU } from './world.js';

export const WORLD = 3600;           // metres across
export const N = 600;                // grid cells per side
export const CELL = WORLD / N;
export const HALF = WORLD / 2;
const CHUNK = 50;                    // cells per render chunk (frustum + shadow culling)

const grid = new Float32Array((N + 1) * (N + 1));

function crater(x, z, cell, seed, depthK, prob) {
  let h = 0;
  const cx0 = Math.floor(x / cell), cz0 = Math.floor(z / cell);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const ix = cx0 + i, iz = cz0 + j;
    if (hash2(ix, iz, seed) > prob) continue;
    const px = (ix + 0.15 + 0.7 * hash2(ix, iz, seed + 1)) * cell;
    const pz = (iz + 0.15 + 0.7 * hash2(ix, iz, seed + 2)) * cell;
    const R = cell * (0.16 + 0.22 * hash2(ix, iz, seed + 3));
    const dx = x - px, dz = z - pz;
    const d = Math.sqrt(dx * dx + dz * dz) / R;
    if (d > 2.6) continue;
    const depth = R * depthK;
    if (d < 1) h -= depth * Math.min(1, (1 - d * d) * 1.5);
    h += depth * 0.42 * Math.exp(-(((d - 1.02) / 0.2) ** 2));   // raised rim
    if (d > 1) h += depth * 0.12 * Math.exp(-(d - 1) * 2.2);    // ejecta blanket
  }
  return h;
}

function rawHeight(x, z) {
  const base = fbm(x * 0.0007, z * 0.0007, 5, 1) * 48;
  const mtn = smoothstep(-0.05, 0.4, fbm(x * 0.0006 + 10, z * 0.0006 - 5, 3, 2));
  const ridge = ridged(x * 0.0017, z * 0.0017, 5, 3);
  let h = base + mtn * ridge * ridge * 190;

  // canyons: carve along the zero-crossings of a noise field, flat floors, steep walls
  const cn = Math.abs(fbm(x * 0.0011 + 100, z * 0.0011 + 50, 3, 4));
  const cm = 1 - smoothstep(0.018, 0.085, cn);
  const floor = -28 + fbm(x * 0.01, z * 0.01, 2, 6) * 2.5;
  h = lerp(h, Math.min(h, floor), cm);

  h += crater(x, z, 520, 21, 0.28, 0.55);
  h += crater(x, z, 190, 22, 0.24, 0.5);
  h += crater(x, z, 70, 23, 0.2, 0.45);
  h += fbm(x * 0.05, z * 0.05, 3, 7) * 0.9;     // fine regolith undulation

  // flat landing zone & proving ground around the origin
  const d = Math.hypot(x, z);
  h = lerp(0.6 + fbm(x * 0.02, z * 0.02, 2, 8) * 0.25, h, smoothstep(180, 420, d));

  // sculpted jump-jet training mesa plateau
  const pd = Math.hypot(x - PLATEAU.x, z - PLATEAU.z);
  const pm = 1 - smoothstep(PLATEAU.r, PLATEAU.r + 16, pd);
  h = lerp(h, PLATEAU.h + fbm(x * 0.04, z * 0.04, 2, 19) * 0.2, pm);

  // impassable mountain wall at the edge of the world
  const r = Math.max(Math.abs(x), Math.abs(z)) / HALF;
  h += smoothstep(0.86, 1.0, r) * 320;
  return h;
}

let baked = false;
export function bakeTerrain() {
  if (baked) return;
  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      grid[iz * (N + 1) + ix] = rawHeight(-HALF + ix * CELL, -HALF + iz * CELL);
    }
  }
  baked = true;
}

export function heightAt(x, z) {
  let fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
  fx = clamp(fx, 0, N - 0.001); fz = clamp(fz, 0, N - 0.001);
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
  const i = iz * (N + 1) + ix;
  const a = grid[i], b = grid[i + 1], c = grid[i + N + 1], d = grid[i + N + 2];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

export function normalAt(x, z, out = new THREE.Vector3(), e = 2.5) {
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  return out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
}

export function buildTerrain(detailTex) {
  bakeTerrain();
  const V = N + 1;
  const normals = new Float32Array(V * V * 3);
  const colors = new Float32Array(V * V * 3);
  const gh = (ix, iz) => grid[clamp(iz, 0, N) * V + clamp(ix, 0, N)];

  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const k = iz * V + ix;
      const x = -HALF + ix * CELL, z = -HALF + iz * CELL;
      const h = grid[k];
      const nx = gh(ix - 1, iz) - gh(ix + 1, iz), nz = gh(ix, iz - 1) - gh(ix, iz + 1);
      const inv = 1 / Math.hypot(nx, 2 * CELL, nz);
      normals[k * 3] = nx * inv; normals[k * 3 + 1] = 2 * CELL * inv; normals[k * 3 + 2] = nz * inv;
      const slope = 1 - normals[k * 3 + 1];

      // grey-blue regolith with iron-poor warm patches, darker on slopes and in cavities
      const macro = fbm(x * 0.0022, z * 0.0022, 4, 11);
      const micro = fbm(x * 0.03, z * 0.03, 3, 12);
      const warm = clamp(fbm(x * 0.0015 - 40, z * 0.0015 + 90, 3, 13) * 1.6, 0, 1);
      let t = clamp(0.5 + macro * 0.6 + micro * 0.18, 0, 1);
      const avg = (gh(ix - 2, iz) + gh(ix + 2, iz) + gh(ix, iz - 2) + gh(ix, iz + 2)) * 0.25;
      const cav = clamp((avg - h) * 0.12, -0.3, 0.45);
      t *= 1 - clamp(slope * 1.5, 0, 0.55) - cav * 0.6;
      const r = lerp(0.16, 0.46, t) + warm * 0.03;
      const g = lerp(0.19, 0.5, t) + warm * 0.012;
      const b = lerp(0.25, 0.57, t) - warm * 0.015;
      colors[k * 3] = r; colors[k * 3 + 1] = g; colors[k * 3 + 2] = b;
    }
  }

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: detailTex, bumpMap: detailTex, bumpScale: 2.8,
    roughness: 0.92, metalness: 0.04,
  });
  // Multi-scale rotated anti-tiling shader: eliminates visible texture repetition at all distances
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec2 uv0 = vMapUv;
        mat2 rot1 = mat2(0.7986, -0.6018, 0.6018, 0.7986); // 37 deg
        mat2 rot2 = mat2(-0.3907, -0.9205, 0.9205, -0.3907); // 113 deg
        vec2 uv1 = rot1 * (uv0 * 0.31) + vec2(1.73, 4.19);
        vec2 uv2 = rot2 * (uv0 * 0.085) + vec2(8.41, 2.37);
        vec4 t0 = texture2D(map, uv0);
        vec4 t1 = texture2D(map, uv1);
        vec4 t2 = texture2D(map, uv2);
        // Smooth spatial blend weight breaks any periodic pattern
        float w = 0.5 + 0.5 * sin(uv0.x * 0.19 + sin(uv0.y * 0.13) * 1.7);
        vec4 sampledDiffuseColor = mix(mix(t0, t1, 0.48 + 0.18 * w), t2, 0.36);
        // Subtle contrast lift for crisp rocky regolith grain
        sampledDiffuseColor.rgb = (sampledDiffuseColor.rgb - 0.5) * 1.18 + 0.52;
        diffuseColor *= sampledDiffuseColor;
      #endif`
    );
  };

  const group = new THREE.Group();
  const cs = CHUNK, cv = cs + 1;
  const idx = [];
  for (let z = 0; z < cs; z++) for (let x = 0; x < cs; x++) {
    const a = z * cv + x, b = a + 1, c = a + cv, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  for (let cz = 0; cz < N / cs; cz++) {
    for (let cx = 0; cx < N / cs; cx++) {
      const pos = new Float32Array(cv * cv * 3), nor = new Float32Array(cv * cv * 3);
      const col = new Float32Array(cv * cv * 3), uv = new Float32Array(cv * cv * 2);
      for (let z = 0; z < cv; z++) for (let x = 0; x < cv; x++) {
        const gx = cx * cs + x, gz = cz * cs + z;
        const k = gz * V + gx, o = z * cv + x;
        const wx = -HALF + gx * CELL, wz = -HALF + gz * CELL;
        pos[o * 3] = wx; pos[o * 3 + 1] = grid[k]; pos[o * 3 + 2] = wz;
        nor.set(normals.subarray(k * 3, k * 3 + 3), o * 3);
        col.set(colors.subarray(k * 3, k * 3 + 3), o * 3);
        uv[o * 2] = wx / 9; uv[o * 2 + 1] = wz / 9;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    }
  }
  return group;
}

/** Lumenite deposit sites: one reachable on foot near the landing zone, the rest scattered. */
export function findDeposits(count = 14) {
  bakeTerrain();
  const rnd = mulberry32(42);
  const out = [];
  const n = new THREE.Vector3();
  const ok = (x, z, sep) => {
    if (Math.abs(x) > HALF - 260 || Math.abs(z) > HALF - 260) return false;
    if (normalAt(x, z, n, 3).y < 0.94) return false;
    return out.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > sep * sep);
  };
  for (let t = 0; t < 400 && out.length < 3; t++) {
    const a = rnd() * Math.PI * 2, r = 130 + rnd() * 90;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (ok(x, z, 120)) out.push({ x, z });
  }
  for (let t = 0; t < 6000 && out.length < count; t++) {
    const x = (rnd() * 2 - 1) * (HALF - 300), z = (rnd() * 2 - 1) * (HALF - 300);
    if (ok(x, z, 300)) out.push({ x, z });
  }
  return out.map((o) => ({ ...o, y: heightAt(o.x, o.z), amount: 140, max: 140 }));
}

/** Pre-renders a shaded topographical contour map of the entire 3.6km x 3.6km planet for the M Area Map. */
export function buildAreaMapCanvas(size = 512) {
  bakeTerrain();
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const d = img.data;
  const n = new THREE.Vector3();
  const sunX = 0.65, sunY = 0.55, sunZ = -0.52;

  for (let py = 0; py < size; py++) {
    // Map North (-Z) at top (py=0), South (+Z) at bottom (py=size-1)
    const wz = -HALF + (py / (size - 1)) * WORLD;
    for (let px = 0; px < size; px++) {
      const wx = -HALF + (px / (size - 1)) * WORLD;
      const h = heightAt(wx, wz);
      normalAt(wx, wz, n, 7);
      const shade = clamp(n.x * sunX + n.y * sunY + n.z * sunZ, 0.12, 1.0);
      const hn = clamp((h + 40) / 210, 0, 1);
      // Topographical contour lines every 16m
      const contour = Math.abs(((h % 16) + 16) % 16 - 8) < 0.55 ? 0.16 : 0;
      const k = (py * size + px) * 4;
      d[k] = clamp((14 + hn * 38) * shade + contour * 45, 0, 255) | 0;
      d[k + 1] = clamp((36 + hn * 96) * shade + contour * 120, 0, 255) | 0;
      d[k + 2] = clamp((48 + hn * 105) * shade + contour * 135, 0, 255) | 0;
      d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // Subtle tactical grid overlay
  g.strokeStyle = 'rgba(110, 230, 255, 0.11)';
  g.lineWidth = 1;
  const step = size / 8;
  for (let i = 1; i < 8; i++) {
    g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * step); g.lineTo(size, i * step); g.stroke();
  }
  return c;
}

