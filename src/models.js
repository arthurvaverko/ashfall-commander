import * as THREE from 'three';
import { mulberry32, clamp } from './noise.js';
import { heightAt, normalAt, HALF } from './terrain.js';

/* ------------------------------------------------------------------ textures */

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function toTex(c, repeat = 1, srgb = true) {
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

function makePanelTexture(base = [106, 112, 120], stripe = '#d9741a') {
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

function extrudePoly(pts, depth, bevel = 0.1) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);   // shape-y -> -z, extrusion -> +y
  return g;
}

function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}

const glowColor = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);

/* ------------------------------------------------------------------ the Warden hover tank */

export function buildTank() {
  const root = new THREE.Group();
  const tex = makePanelTexture();
  const hullMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.8, metalness: 0.55, roughness: 0.52 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.85, roughness: 0.38 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, metalness: 0.1, roughness: 0.9 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xc9661a, metalness: 0.35, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x05090d, metalness: 1, roughness: 0.08, emissive: glowColor(0.0, 0.22, 0.3), emissiveIntensity: 1 });
  const glowMat = new THREE.MeshBasicMaterial({ color: glowColor(0.35, 1.5, 2.2) });
  const lampMat = new THREE.MeshBasicMaterial({ color: glowColor(2.4, 2.3, 2.0) });

  // hull
  const lower = mesh(extrudePoly([[-2.3, -3.6], [2.3, -3.6], [2.9, -1.2], [1.9, 3.9], [-1.9, 3.9], [-2.9, -1.2]], 0.7, 0.12), hullMat, 0, 0.55, 0);
  const upper = mesh(extrudePoly([[-1.9, -3.2], [1.9, -3.2], [2.35, -1.0], [1.5, 3.2], [-1.5, 3.2], [-2.35, -1.0]], 0.4, 0.1), hullMat, 0, 1.38, 0);
  root.add(lower, upper);
  for (const s of [-1, 1]) {
    const skirt = mesh(new THREE.BoxGeometry(0.22, 0.8, 5.6), hullMat, s * 2.62, 0.85, -0.3);
    skirt.rotation.z = s * 0.12; root.add(skirt);
    const stripe = mesh(new THREE.BoxGeometry(0.05, 0.12, 4.8), accent, s * 2.74, 1.05, -0.3, false); stripe.rotation.z = s * 0.12; root.add(stripe);
  }
  // glacis detail + lamps
  const glacis = mesh(new THREE.BoxGeometry(2.4, 0.1, 1.6), darkMat, 0, 1.78, 2.35, false); glacis.rotation.x = 0.35; root.add(glacis);
  for (const s of [-1, 1]) root.add(mesh(new THREE.BoxGeometry(0.35, 0.16, 0.12), lampMat, s * 1.15, 1.1, 3.98, false));
  // rear deck engine grilles
  for (let i = 0; i < 3; i++) root.add(mesh(new THREE.BoxGeometry(2.2, 0.12, 0.5), darkMat, 0, 1.84, -2.2 + i * 0.7 - 0.1, false));
  root.add(mesh(new THREE.BoxGeometry(1.6, 0.55, 0.9), hullMat, 0, 1.95, -2.9));

  // hover pads (4 corners)
  const glows = [];
  const pads = [[-2.5, 2.4], [2.5, 2.4], [-2.5, -2.4], [2.5, -2.4]];
  for (const [x, z] of pads) {
    root.add(mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.32, 24), darkMat, x, 0.42, z));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 8, 32), glowMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.22, z); root.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ color: glowColor(0.2, 0.9, 1.4), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = Math.PI / 2; disc.position.set(x, 0.16, z); root.add(disc); glows.push(disc);
    const strut = mesh(new THREE.BoxGeometry(0.4, 0.3, 0.5), darkMat, x * 0.84, 0.7, z); root.add(strut);
  }

  // jump jets (belly, rear) with flames
  const flames = [];
  for (const s of [-1, 1]) {
    const nozzle = mesh(new THREE.CylinderGeometry(0.4, 0.55, 0.5, 16), darkMat, s * 0.95, 0.38, -2.7);
    root.add(nozzle);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.5, 4, 14, 1, true), new THREE.MeshBasicMaterial({ color: glowColor(1.2, 1.6, 2.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    fl.geometry.rotateX(Math.PI); fl.geometry.translate(0, -2, 0);   // base at the nozzle, apex 4 m below
    fl.position.set(s * 0.95, 0.1, -2.7); fl.visible = false; root.add(fl); flames.push(fl);
  }

  // turret
  const turret = new THREE.Group(); turret.position.set(0, 1.75, -0.2); root.add(turret);
  turret.add(mesh(extrudePoly([[-1.5, -1.6], [1.5, -1.6], [1.9, 0.2], [1.1, 1.7], [-1.1, 1.7], [-1.9, 0.2]], 0.62, 0.12), hullMat, 0, 0, 0));
  turret.add(mesh(new THREE.BoxGeometry(1.9, 0.55, 0.8), hullMat, 0, 0.35, -1.9));                 // bustle
  turret.add(mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.16, 20), darkMat, 0, 0.84, -0.5, false)); // hatch
  const dome = mesh(new THREE.SphereGeometry(0.24, 16, 12), glassMat, 0.85, 0.86, 0.3, false); turret.add(dome);
  turret.add(mesh(new THREE.BoxGeometry(0.5, 0.22, 0.4), darkMat, -0.85, 0.86, 0.45, false));
  turret.add(mesh(new THREE.CylinderGeometry(0.025, 0.04, 3.4, 6), darkMat, -1.35, 1.4, -1.4, false));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: glowColor(3, 0.2, 0.2) })); tip.position.set(-1.35, 3.1, -1.4); turret.add(tip);
  for (const s of [-1, 1]) turret.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 1.1), accent, s * 1.0, 0.7, 0.9, false));

  const barrel = new THREE.Group(); barrel.position.set(0, 0.38, 1.85); turret.add(barrel);
  const gun = new THREE.Group(); barrel.add(gun);
  gun.add(mesh(new THREE.BoxGeometry(1.5, 0.95, 0.9), hullMat, 0, 0, 0.1));                        // mantlet
  const bore = mesh(new THREE.CylinderGeometry(0.15, 0.17, 5.4, 20), darkMat, 0, 0, 2.9); bore.rotation.x = Math.PI / 2; gun.add(bore);
  const sleeve = mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.9, 20), hullMat, 0, 0, 1.6); sleeve.rotation.x = Math.PI / 2; gun.add(sleeve);
  const brake = mesh(new THREE.BoxGeometry(0.5, 0.42, 0.7), darkMat, 0, 0, 5.4); gun.add(brake);
  const ring2 = mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 16), accent, 0, 0, 4.2, false); gun.add(ring2);
  const coax = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), darkMat, 0.55, -0.2, 0.9, false); coax.rotation.x = Math.PI / 2; gun.add(coax);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 5.9); gun.add(muzzle);

  const underLight = new THREE.PointLight(0x66ccff, 55, 22, 1.6); underLight.position.set(0, -0.4, 0); root.add(underLight);
  return { root, turret, barrel, gun, muzzle, flames, glows, underLight, camOffset: new THREE.Vector3(0, 3.0, -0.35) };
}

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
  glowTex ||= makeRadialTexture([[0, 'rgba(120,230,255,0.9)'], [0.25, 'rgba(60,190,255,0.35)'], [1, 'rgba(0,0,0,0)']]);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  sp.scale.set(26, 26, 1); sp.position.y = 2.5; g.add(sp);
  const light = new THREE.PointLight(0x55ddff, 60, 40, 1.8); light.position.y = 3; g.add(light);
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

/* ------------------------------------------------------------------ derelict props & the landed Ark */

function placeOnTerrain(obj, x, z, lift = 0, yaw = 0) {
  const n = normalAt(x, z, new THREE.Vector3(), 4);
  obj.position.set(x, heightAt(x, z) + lift, z);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  obj.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
}

export function buildProps() {
  const g = new THREE.Group();
  const tex = makePanelTexture([116, 104, 88], '#e0b020');
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.8, metalness: 0.5, roughness: 0.62 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.8, roughness: 0.5 });

  // Crawler - heavy mining rig
  const crawler = new THREE.Group();
  crawler.add(mesh(new THREE.BoxGeometry(7, 2.4, 11), mat, 0, 2.2, 0));
  crawler.add(mesh(new THREE.BoxGeometry(4, 2.2, 3.6), mat, 0, 4.4, 3.2));
  crawler.add(mesh(new THREE.BoxGeometry(3.4, 1.1, 0.12), new THREE.MeshStandardMaterial({ color: 0x0a1218, metalness: 1, roughness: 0.1 }), 0, 4.8, 5.05, false));
  for (const x of [-3.9, 3.9]) for (const z of [-3.6, 0, 3.6]) {
    const w = mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.2, 20), dark, x, 1.5, z); w.rotation.z = Math.PI / 2; crawler.add(w);
  }
  const drum = mesh(new THREE.CylinderGeometry(1.6, 1.6, 5.4, 16), dark, 0, 1.7, 7.4); drum.rotation.z = Math.PI / 2; crawler.add(drum);
  for (let i = 0; i < 12; i++) { const t = mesh(new THREE.ConeGeometry(0.22, 0.8, 5), mat, -2.4 + (i % 6) * 0.96, 1.7 + (i < 6 ? 1.7 : -1.7), 7.4, false); if (i >= 6) t.rotation.x = Math.PI; crawler.add(t); }
  crawler.add(mesh(new THREE.CylinderGeometry(1.4, 1.4, 4, 16), mat, -2, 4.6, -3.2));
  placeOnTerrain(crawler, 85, 70, -0.4, 2.4); crawler.rotateZ(0.05); g.add(crawler);

  // Hopper wreck - light scout, nose in the dirt
  const hop = new THREE.Group();
  hop.add(mesh(new THREE.SphereGeometry(1.5, 16, 12), mat, 0, 1.6, 1));
  const body = mesh(new THREE.CylinderGeometry(1.2, 1.7, 3.6, 12), mat, 0, 1.8, -1); body.rotation.x = Math.PI / 2; hop.add(body);
  for (const s of [-1, 1]) { const leg = mesh(new THREE.BoxGeometry(0.2, 2.6, 0.3), dark, s * 1.8, 1, -1.4); leg.rotation.z = s * 0.5; hop.add(leg); }
  hop.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.6, 12), dark, 0, 1.8, -3.0));
  placeOnTerrain(hop, -70, 95, 0.2, 0.8); hop.rotateX(-0.28); hop.rotateZ(0.18); g.add(hop);

  // fuel / supply crates around the landing zone
  for (let i = 0; i < 14; i++) {
    const c = mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), mat, 0, 0.7, 0);
    placeOnTerrain(c, -40 + (i % 5) * 4.2 + ((i / 5) | 0) * 1.1, -60 - ((i / 5) | 0) * 4, 0.5, i * 0.7); g.add(c);
  }
  return g;
}

export function buildArk() {
  const g = new THREE.Group();
  const tex = makePanelTexture([92, 88, 84], '#9aa3ad');
  tex.repeat.set(0.12, 0.12);
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.5, metalness: 0.6, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17191c, metalness: 0.8, roughness: 0.45 });
  const body = mesh(new THREE.CylinderGeometry(20, 20, 140, 40, 1), mat); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = mesh(new THREE.ConeGeometry(20, 44, 40), mat, 92, 0, 0); nose.rotation.z = -Math.PI / 2; g.add(nose);
  for (let x = -64; x <= 64; x += 11) {
    const r = mesh(new THREE.TorusGeometry(20.5, 1.3, 8, 48), dark, x, 0, 0, false); r.rotation.y = Math.PI / 2; g.add(r);
  }
  for (const [y, z] of [[0, 0], [9, 7], [9, -7], [-9, 7], [-9, -7]]) {
    const n = mesh(new THREE.CylinderGeometry(5.5, 8, 14, 24), dark, -77, y, z); n.rotation.z = Math.PI / 2; g.add(n);
  }
  g.add(mesh(new THREE.BoxGeometry(26, 9, 14), mat, 20, 22, 0));
  g.add(mesh(new THREE.BoxGeometry(10, 6, 10), mat, 8, 29, 0));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10), new THREE.MeshBasicMaterial({ color: glowColor(4, 0.15, 0.1) }));
  beacon.position.set(8, 34, 0); g.add(beacon);
  const bl = new THREE.PointLight(0xff3322, 0, 120, 1.5); bl.position.copy(beacon.position); g.add(bl);
  // hull lettering
  const c = canvas(1024, 128), cg = c.getContext('2d');
  cg.fillStyle = '#e8e8e8'; cg.font = 'bold 96px sans-serif'; cg.textAlign = 'center'; cg.fillText('A R K   A S H F A L L', 512, 98);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(56, 7), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.75, depthWrite: false }));
  label.position.set(24, 5, 20.25); label.rotation.x = -0.25; g.add(label);

  const x = -40, z = -170;
  g.position.set(x, heightAt(x, z) + 11, z);
  g.rotation.y = 0.18; g.rotation.z = 0.05; g.rotation.x = 0.03;
  return { group: g, beacon, beaconLight: bl };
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
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 } },
    vertexShader: 'attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC; void main(){ vC=aColor; gl_PointSize=aSize*uPx; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(vC*a,1.); }',
  }));
  stars.frustumCulled = false; stars.renderOrder = -10; g.add(stars);

  // sun
  const sunTex = makeRadialTexture([[0, 'rgba(255,255,255,1)'], [0.06, 'rgba(255,250,235,1)'], [0.18, 'rgba(255,225,170,0.35)'], [0.5, 'rgba(255,190,120,0.06)'], [1, 'rgba(0,0,0,0)']], 256);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(2.2, 2.1, 1.9) }));
  sun.scale.set(5200, 5200, 1); sun.position.copy(sunDir).multiplyScalar(19000); sun.renderOrder = -5; g.add(sun);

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
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ map: ptex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 1 }));
  planet.scale.setScalar(1500); planet.position.copy(planetDir).multiplyScalar(15000); planet.rotation.y = 1.1; g.add(planet);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialTexture([[0.55, 'rgba(120,150,200,0.18)'], [0.62, 'rgba(120,150,200,0.07)'], [1, 'rgba(0,0,0,0)']], 256), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(4200); halo.position.copy(planet.position); halo.renderOrder = -4; g.add(halo);
  return { group: g, stars, planet };
}
