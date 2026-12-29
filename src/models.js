import * as THREE from 'three';
import { mulberry32, clamp } from './noise.js';
import { heightAt, normalAt, HALF } from './terrain.js';

/* ------------------------------------------------------------------ textures */

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function toTex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeRadialTexture(stops, size = 128) {
  const c = canvas(size, size), g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Tileable regolith detail: speckle, pebbles and micro-craters (grey, multiplies vertex colours). */
export function makeDetailTexture() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), rnd = mulberry32(99);
  g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, S, S);
  const wrap = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy); };
  for (let i = 0; i < 700; i++) {
    const x = rnd() * S, y = rnd() * S, r = 6 + rnd() * 26, v = 150 + rnd() * 90 | 0;
    wrap((ox, oy) => {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.35)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S, y = rnd() * S, r = 0.6 + rnd() * 2.2, v = 90 + rnd() * 160 | 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.35 + rnd() * 0.4})`;
    wrap((ox, oy) => { g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); });
  }
  for (let i = 0; i < 160; i++) {   // micro craters: dark bowl, bright rim
    const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 11;
    wrap((ox, oy) => {
      g.strokeStyle = 'rgba(235,235,235,0.5)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.stroke();
      g.fillStyle = 'rgba(40,40,40,0.28)';
      g.beginPath(); g.arc(x + ox + r * 0.12, y + oy + r * 0.12, r * 0.85, 0, 7); g.fill();
    });
  }
  return toTex(c, 1);
}

export function makePanelTexture(base = [106, 112, 120], stripe = '#d9741a') {
  const S = 1024, c = canvas(S, S), g = c.getContext('2d'), rnd = mulberry32(5);
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 128) for (let x = 0; x < S; x += 128) {
    const v = rnd();
    g.fillStyle = `rgb(${base[0] + (v * 26 - 13) | 0},${base[1] + (v * 26 - 13) | 0},${base[2] + (v * 26 - 10) | 0})`;
    g.fillRect(x + 3, y + 3, 122, 122);
    g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, 125, 125);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    for (const [rx, ry] of [[12, 12], [116, 12], [12, 116], [116, 116]]) { g.beginPath(); g.arc(x + rx, y + ry, 2.6, 0, 7); g.fill(); }
    if (rnd() < 0.25) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 30, y + 54, 68, 20); }
  }
  g.fillStyle = stripe; g.fillRect(0, 440, S, 22); g.fillRect(0, 470, S, 6);
  for (let i = 0; i < 42000; i++) {   // grime + wear
    const v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.07})`;
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  g.strokeStyle = 'rgba(230,230,230,0.22)'; g.lineWidth = 1;
  for (let i = 0; i < 160; i++) { const x = rnd() * S, y = rnd() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 60); g.stroke(); }
  return toTex(c, 0.25);
}

/* ------------------------------------------------------------------ helpers */

export function extrudePoly(pts, depth, bevel = 0.1) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);   // shape-y -> -z, extrusion -> +y
  return g;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}

export const glowColor = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);

/* ------------------------------------------------------------------ deposits (Lumenite) */

const crystalGeo = new THREE.ConeGeometry(0.5, 1, 6); crystalGeo.translate(0, 0.5, 0);
export const lumeniteMat = new THREE.MeshStandardMaterial({ color: 0x0b2d36, emissive: glowColor(0.08, 0.85, 1.0), emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.18 });
const baseRockMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.95 });
let glowTex;

export function buildDeposit(seed = 1) {
  const rnd = mulberry32(seed * 977 + 3), g = new THREE.Group();
  const n = 9 + (rnd() * 6 | 0);
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(crystalGeo, lumeniteMat);
    const h = 1.2 + rnd() * 4.2 * (i < 3 ? 1.5 : 1), w = 0.5 + rnd() * 0.9;
    c.scale.set(w, h, w);
    const a = rnd() * Math.PI * 2, r = rnd() * 2.4;
    c.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r);
    c.rotation.set((rnd() - 0.5) * 0.7 + Math.sin(a) * 0.2 * r * 0.3, rnd() * 6, (rnd() - 0.5) * 0.7);
    c.castShadow = true; g.add(c);
  }
  for (let i = 0; i < 6; i++) {
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + rnd() * 1.2, 0), baseRockMat);
    const a = rnd() * 6.28; rk.position.set(Math.cos(a) * (2 + rnd() * 1.8), 0.2, Math.sin(a) * (2 + rnd() * 1.8));
    rk.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); rk.scale.y = 0.6; rk.castShadow = rk.receiveShadow = true; g.add(rk);
  }
  glowTex ||= makeRadialTexture([[0, 'rgba(120,230,255,0.65)'], [0.25, 'rgba(60,190,255,0.22)'], [1, 'rgba(0,0,0,0)']]);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.42 }));
  sp.scale.set(15, 15, 1); sp.position.y = 2.5; g.add(sp);
  const light = new THREE.PointLight(0x55ddff, 26, 32, 1.8); light.position.y = 3; g.add(light);
  return g;
}

/* ------------------------------------------------------------------ rocks */

export function buildRocks(count = 5000) {
  const rnd = mulberry32(2024);
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.28 * Math.sin(v.x * 3.1 + v.y * 2.3) * Math.cos(v.z * 2.7 + 1.3) + 0.12 * Math.sin(v.y * 7.1 + v.z * 5.3);
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * 0.7, v.z);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.02, flatShading: true });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pos = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = (rnd() * 2 - 1) * (HALF - 40), z = (rnd() * 2 - 1) * (HALF - 40);
    const big = rnd() < 0.04, sc = big ? 3 + rnd() * 6 : 0.25 + Math.pow(rnd(), 2.5) * 2.6;
    pos.set(x, heightAt(x, z) - sc * 0.15, z);
    e.set(rnd() * 0.6, rnd() * 6.28, rnd() * 0.6); q.setFromEuler(e);
    s.set(sc * (0.8 + rnd() * 0.5), sc * (0.7 + rnd() * 0.5), sc * (0.8 + rnd() * 0.5));
    m.compose(pos, q, s); inst.setMatrixAt(i, m);
    const t = 0.35 + rnd() * 0.35; col.setRGB(t * 0.85, t * 0.92, t); inst.setColorAt(i, col);
  }
  inst.castShadow = true; inst.receiveShadow = true; inst.frustumCulled = false;
  return inst;
}

/* ------------------------------------------------------------------ sky */

export function buildSky(sunDir, planetDir) {
  const g = new THREE.Group();
  const rnd = mulberry32(777);
  const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  const mw = new THREE.Vector3(0.3, 1, 0.2).normalize();
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const inBand = i < n * 0.55;
    do {
      v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
      if (inBand) v.addScaledVector(mw, -v.dot(mw) * (0.85 + rnd() * 0.12));
    } while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
    v.normalize().multiplyScalar(22000);
    pos.set([v.x, v.y, v.z], i * 3);
    const b = Math.pow(rnd(), 3.2), tint = rnd();
    const k = (inBand ? 0.25 : 0.5) + b * 1.6;
    col.set([k * (0.8 + tint * 0.35), k * 0.92, k * (1.15 - tint * 0.3)], i * 3);
    size[i] = 1.2 + b * 2.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uPx: { value: 1 } },
    vertexShader: 'attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC; void main(){ vC=aColor; gl_PointSize=aSize*uPx; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(vC*a,1.); }',
  }));
  stars.frustumCulled = false; stars.renderOrder = -10; g.add(stars);

  // sun (crisp solar disc, controlled soft corona without excessive flare)
  const sunTex = makeRadialTexture([[0, 'rgba(255,255,255,1)'], [0.06, 'rgba(255,248,230,0.95)'], [0.16, 'rgba(255,220,165,0.22)'], [0.42, 'rgba(255,185,120,0.03)'], [1, 'rgba(0,0,0,0)']], 256);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, color: new THREE.Color(1.3, 1.22, 1.1) }));
  sun.scale.set(3200, 3200, 1); sun.position.copy(sunDir).multiplyScalar(19000); sun.renderOrder = -5; g.add(sun);

  // the dead Earth
  const pc = canvas(1024, 512), pg = pc.getContext('2d'), ec = canvas(1024, 512), eg = ec.getContext('2d');
  pg.fillStyle = '#4a4540'; pg.fillRect(0, 0, 1024, 512); eg.fillStyle = '#000'; eg.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 1024, y = rnd() * 512, r = 10 + rnd() * 70, t = rnd();
    const gr = pg.createRadialGradient(x, y, 0, x, y, r);
    const c = t < 0.35 ? '60,66,76' : t < 0.7 ? '92,84,74' : '34,30,28';
    gr.addColorStop(0, `rgba(${c},0.35)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    pg.fillStyle = gr; pg.fillRect(x - r, y - r, r * 2, r * 2);
  }
  eg.strokeStyle = 'rgba(255,110,30,0.9)'; eg.lineWidth = 1.6;
  for (let i = 0; i < 160; i++) {
    let x = rnd() * 1024, y = 80 + rnd() * 350; eg.beginPath(); eg.moveTo(x, y);
    for (let k = 0; k < 14; k++) { x += (rnd() - 0.4) * 22; y += (rnd() - 0.5) * 16; eg.lineTo(x, y); } eg.stroke();
  }
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const etex = new THREE.CanvasTexture(ec); etex.colorSpace = THREE.SRGBColorSpace;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ map: ptex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 1, fog: false }));
  planet.scale.setScalar(1500); planet.position.copy(planetDir).multiplyScalar(15000); planet.rotation.y = 1.1; g.add(planet);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialTexture([[0.55, 'rgba(120,150,200,0.18)'], [0.62, 'rgba(120,150,200,0.07)'], [1, 'rgba(0,0,0,0)']], 256), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  halo.scale.setScalar(4200); halo.position.copy(planet.position); halo.renderOrder = -4; g.add(halo);
  return { group: g, stars, planet };
}
