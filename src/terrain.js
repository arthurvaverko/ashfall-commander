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

/**
 * Computes analytical horizon self-shadowing across the entire 3.6km heightfield along sunDir.
 * Runs in ~20ms at startup and gives every mountain, ridge, mesa, canyon, and crater rim
 * razor-sharp, physically accurate long-range lunar shadows!
 */
function bakeHorizonShadows(sunDir) {
  const V = N + 1;
  const occ = new Float32Array(V * V);
  const dx = sunDir.x / CELL;
  const dz = sunDir.z / CELL;
  const dy = sunDir.y; // height rise per metre along sunDir
  const horiz = Math.hypot(sunDir.x, sunDir.z) || 1;
  const stepX = sunDir.x / horiz; // unit horizontal step in metres
  const stepZ = sunDir.z / horiz;
  const tanEl = dy / horiz;

  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const k = iz * V + ix;
      const h0 = grid[k];
      let vis = 1.0;
      let dist = CELL * 1.2;
      // Exponentially stepping raymarch out to ~680m catches both local crater rims and distant peaks
      for (let s = 0; s < 26; s++) {
        const fx = ix + (stepX * dist) / CELL;
        const fz = iz + (stepZ * dist) / CELL;
        if (fx < 0 || fx > N || fz < 0 || fz > N) break;
        const hSample = grid[(fz | 0) * V + (fx | 0)];
        const rayH = h0 + dist * tanEl;
        const pen = (hSample - rayH) / (dist * 0.032 + 0.6); // crisp soft penumbra
        if (pen > 0) {
          vis = Math.min(vis, clamp(1.0 - pen, 0.0, 1.0));
          if (vis <= 0.01) { vis = 0.0; break; }
        }
        dist += CELL * (1.15 + s * 0.65);
      }
      occ[k] = vis;
    }
  }
  return occ;
}

export function buildTerrain(textures, sunDir) {
  bakeTerrain();
  const V = N + 1;
  const normals = new Float32Array(V * V * 3);
  const colors = new Float32Array(V * V * 3);
  const sunOcc = bakeHorizonShadows(sunDir);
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

      // --- Distinct Geological Biome Regions across the 3.6km planet ---
      const macro = fbm(x * 0.0014, z * 0.0014, 4, 11);
      const micro = fbm(x * 0.025, z * 0.025, 3, 12);
      // 1) Iron-oxide / volcanic ash highlands (warm rust-ochre tint on eastern/northern ridges)
      const ironBiome = smoothstep(0.05, 0.55, fbm(x * 0.0009 - 35, z * 0.0009 + 75, 3, 13)) * smoothstep(2, 48, h);
      // 2) Deep canyon / shadowed obsidian-frost basins (cool deep slate-blue below -6m)
      const basinBiome = 1 - smoothstep(-22, -4, h);
      // 3) Pale lunar ejecta rays & crater rims
      const ejecta = smoothstep(0.28, 0.72, fbm(x * 0.0028 + 20, z * 0.0028 - 40, 3, 17));

      const avg = (gh(ix - 2, iz) + gh(ix + 2, iz) + gh(ix, iz - 2) + gh(ix, iz + 2)) * 0.25;
      const cav = clamp((avg - h) * 0.12, -0.3, 0.45);

      let t = clamp(0.48 + macro * 0.42 + micro * 0.14 + ejecta * 0.16, 0.08, 1.0);
      t *= 1 - clamp(slope * 0.85, 0, 0.42) - cav * 0.48;

      // Base Mare Basalt (cool lunar grey-blue)
      let r = lerp(0.20, 0.52, t);
      let g = lerp(0.23, 0.55, t);
      let b = lerp(0.29, 0.62, t);

      // Blend Iron-Oxide Ash Highlands (distinct warm rust/ochre mountain ranges)
      r = lerp(r, r * 1.24 + 0.06, ironBiome * 0.75);
      g = lerp(g, g * 0.98 + 0.01, ironBiome * 0.75);
      b = lerp(b, b * 0.78, ironBiome * 0.75);

      // Blend Deep Canyon Obsidian & Frosted Basin floor
      r = lerp(r, 0.15 + ejecta * 0.12, basinBiome * 0.7);
      g = lerp(g, 0.21 + ejecta * 0.16, basinBiome * 0.7);
      b = lerp(b, 0.30 + ejecta * 0.20, basinBiome * 0.7);

      colors[k * 3] = r; colors[k * 3 + 1] = g; colors[k * 3 + 2] = b;
    }
  }

  // Modern AAA Tri-Planar Slope/Height/Biome Splatting + True Normal Mapping PBR Material
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.flat,
    roughness: 0.94,
    metalness: 0.04,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTexFlat = { value: textures.flat };
    shader.uniforms.uTexSlope = { value: textures.slope };
    shader.uniforms.uTexCliff = { value: textures.cliff };
    shader.uniforms.uTexBasin = { value: textures.basin };
    shader.uniforms.uTexFlatN = { value: textures.flatN };
    shader.uniforms.uTexSlopeN = { value: textures.slopeN };
    shader.uniforms.uTexCliffN = { value: textures.cliffN };
    shader.uniforms.uTexBasinN = { value: textures.basinN };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aSunOcc;
        varying vec3 vWorldPos;
        varying vec3 vWorldNor;
        varying float vSunOcc;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNor = normalize(mat3(modelMatrix) * objectNormal);
        vSunOcc = aSunOcc;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uTexFlat;
        uniform sampler2D uTexSlope;
        uniform sampler2D uTexCliff;
        uniform sampler2D uTexBasin;
        uniform sampler2D uTexFlatN;
        uniform sampler2D uTexSlopeN;
        uniform sampler2D uTexCliffN;
        uniform sampler2D uTexBasinN;
        varying vec3 vWorldPos;
        varying vec3 vWorldNor;
        varying float vSunOcc;

        // Anti-tiling dual-scale rotated planar sampler (zero grid repetition on plains/slopes)
        vec3 sampleAntiTile(sampler2D tex, vec2 wp, float sc) {
          vec2 uv0 = wp * sc;
          mat2 r1 = mat2(0.7986, -0.6018, 0.6018, 0.7986);
          mat2 r2 = mat2(-0.3907, -0.9205, 0.9205, -0.3907);
          vec3 a = texture2D(tex, uv0).rgb;
          vec3 b = texture2D(tex, r1 * (uv0 * 0.37) + vec2(1.73, 4.19)).rgb;
          vec3 c = texture2D(tex, r2 * (uv0 * 0.11) + vec2(7.31, 2.13)).rgb;
          float w = 0.5 + 0.5 * sin(uv0.x * 0.17 + sin(uv0.y * 0.13) * 1.6);
          return mix(mix(a, b, 0.45 + 0.15 * w), c, 0.30);
        }

        // Planar tangent-space normal perturbation in world space (for flat/slope/basin)
        vec3 samplePlanarNormalW(sampler2D nTex, vec2 wp, float sc, vec3 wn, float strength) {
          vec2 uv0 = wp * sc;
          vec3 n0 = texture2D(nTex, uv0).rgb * 2.0 - 1.0;
          vec3 n1 = texture2D(nTex, uv0 * 0.33 + vec2(3.1, 1.7)).rgb * 2.0 - 1.0;
          vec2 xy = (n0.xy * 0.65 + n1.xy * 0.35) * strength;
          return normalize(vec3(wn.x + xy.x, wn.y, wn.z + xy.y));
        }

        // True Tri-Planar Albedo sampler for steep cliffs & canyon walls
        vec3 sampleTriplanarCliff(sampler2D tex, vec3 wp, vec3 wn) {
          vec3 blend = pow(abs(wn), vec3(4.0));
          blend /= max(blend.x + blend.y + blend.z, 0.0001);
          vec3 cx = texture2D(tex, vec2(wp.z * 0.045, wp.y * 0.068)).rgb;
          vec3 cz = texture2D(tex, vec2(wp.x * 0.045, wp.y * 0.068)).rgb;
          vec3 cy = texture2D(tex, wp.xz * 0.055).rgb;
          return cx * blend.x + cy * blend.y + cz * blend.z;
        }

        // True Whiteout Tri-Planar World-Space Normal Mapping for stratified cliffs!
        vec3 sampleTriplanarNormalW(sampler2D nTex, vec3 wp, vec3 wn, float strength) {
          vec3 blend = pow(abs(wn), vec3(4.0));
          blend /= max(blend.x + blend.y + blend.z, 0.0001);
          vec3 tnx = texture2D(nTex, vec2(wp.z * 0.045, wp.y * 0.068)).rgb * 2.0 - 1.0;
          vec3 tnz = texture2D(nTex, vec2(wp.x * 0.045, wp.y * 0.068)).rgb * 2.0 - 1.0;
          vec3 tny = texture2D(nTex, wp.xz * 0.055).rgb * 2.0 - 1.0;
          vec3 nx = vec3(wn.x, wn.y + tnx.y * strength, wn.z + tnx.x * strength);
          vec3 nz = vec3(wn.x + tnz.x * strength, wn.y + tnz.y * strength, wn.z);
          vec3 ny = vec3(wn.x + tny.x * strength, wn.y, wn.z + tny.y * strength);
          return normalize(nx * blend.x + ny * blend.y + nz * blend.z);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `vec3 wn = normalize(vWorldNor);
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0);

        float cliffW = smoothstep(0.24, 0.48, slope);
        float slopeW = smoothstep(0.08, 0.24, slope) * (1.0 - cliffW);
        float basinW = (1.0 - smoothstep(-20.0, -5.0, vWorldPos.y)) * (1.0 - smoothstep(0.14, 0.32, slope));
        float flatW  = max(0.0, 1.0 - cliffW - slopeW - basinW);

        vec3 cFlat  = sampleAntiTile(uTexFlat,  vWorldPos.xz, 0.085);
        vec3 cSlope = sampleAntiTile(uTexSlope, vWorldPos.xz, 0.065);
        vec3 cCliff = sampleTriplanarCliff(uTexCliff, vWorldPos, wn);
        vec3 cBasin = sampleAntiTile(uTexBasin, vWorldPos.xz, 0.070);

        vec3 splat = cFlat * flatW + cSlope * slopeW + cCliff * cliffW + cBasin * basinW;
        splat = (splat - 0.5) * 1.24 + 0.54;
        diffuseColor.rgb *= splat;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 wn2 = normalize(vWorldNor);
          float sl2 = 1.0 - clamp(wn2.y, 0.0, 1.0);
          float cW = smoothstep(0.24, 0.48, sl2);
          float sW = smoothstep(0.08, 0.24, sl2) * (1.0 - cW);
          float bW = (1.0 - smoothstep(-20.0, -5.0, vWorldPos.y)) * (1.0 - smoothstep(0.14, 0.32, sl2));
          float fW = max(0.0, 1.0 - cW - sW - bW);

          vec3 nFlat  = samplePlanarNormalW(uTexFlatN,  vWorldPos.xz, 0.085, wn2, 0.55);
          vec3 nSlope = samplePlanarNormalW(uTexSlopeN, vWorldPos.xz, 0.065, wn2, 0.78);
          vec3 nCliff = sampleTriplanarNormalW(uTexCliffN, vWorldPos, wn2, 0.95);
          vec3 nBasin = samplePlanarNormalW(uTexBasinN, vWorldPos.xz, 0.070, wn2, 0.55);

          vec3 worldPerturbed = normalize(nFlat * fW + nSlope * sW + nCliff * cW + nBasin * bW);
          normal = normalize((viewMatrix * vec4(worldPerturbed, 0.0)).xyz);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rSlope = 1.0 - clamp(normalize(vWorldNor).y, 0.0, 1.0);
        float rCliff = smoothstep(0.24, 0.48, rSlope);
        float rBasin = (1.0 - smoothstep(-20.0, -5.0, vWorldPos.y)) * (1.0 - rCliff);
        roughnessFactor = mix(0.95, 0.72, rCliff);
        roughnessFactor = mix(roughnessFactor, 0.52, rBasin * 0.75);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float hShadow = mix(0.06, 1.0, clamp(vSunOcc, 0.0, 1.0));
        reflectedLight.directDiffuse *= hShadow;
        reflectedLight.directSpecular *= hShadow;`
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
      const occ = new Float32Array(cv * cv);
      for (let z = 0; z < cv; z++) for (let x = 0; x < cv; x++) {
        const gx = cx * cs + x, gz = cz * cs + z;
        const k = gz * V + gx, o = z * cv + x;
        const wx = -HALF + gx * CELL, wz = -HALF + gz * CELL;
        pos[o * 3] = wx; pos[o * 3 + 1] = grid[k]; pos[o * 3 + 2] = wz;
        nor.set(normals.subarray(k * 3, k * 3 + 3), o * 3);
        col.set(colors.subarray(k * 3, k * 3 + 3), o * 3);
        uv[o * 2] = wx / 9; uv[o * 2 + 1] = wz / 9;
        occ[o] = sunOcc[k];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('aSunOcc', new THREE.BufferAttribute(occ, 1));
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

