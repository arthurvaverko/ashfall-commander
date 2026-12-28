import * as THREE from 'three';
import { makePanelTexture, mesh, glowColor, canvas } from './models.js';
import { heightAt, normalAt } from './terrain.js';

function placeOnTerrain(obj, x, z, lift = 0, yaw = 0) {
  const n = normalAt(x, z, new THREE.Vector3(), 4);
  obj.position.set(x, heightAt(x, z) + lift, z);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  obj.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
}

export function buildProps() {
  const g = new THREE.Group();
  const tex = makePanelTexture([112, 102, 88], '#e0b020');
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.8, metalness: 0.52, roughness: 0.58 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.82, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x08131a, metalness: 0.95, roughness: 0.1 });

  // --- Derelict Crawler (heavy mining rig)
  const crawler = new THREE.Group();
  crawler.add(mesh(new THREE.BoxGeometry(7.2, 2.5, 11.4), mat, 0, 2.2, 0));
  crawler.add(mesh(new THREE.BoxGeometry(4.2, 2.3, 3.8), mat, 0, 4.5, 3.2));
  crawler.add(mesh(new THREE.BoxGeometry(3.6, 1.15, 0.14), glass, 0, 4.9, 5.15, false));
  for (const x of [-4.0, 4.0]) for (const z of [-3.7, 0, 3.7]) {
    const w = mesh(new THREE.CylinderGeometry(1.55, 1.55, 1.25, 20), dark, x, 1.55, z); w.rotation.z = Math.PI / 2; crawler.add(w);
  }
  const drum = mesh(new THREE.CylinderGeometry(1.65, 1.65, 5.6, 16), dark, 0, 1.7, 7.6); drum.rotation.z = Math.PI / 2; crawler.add(drum);
  for (let i = 0; i < 12; i++) {
    const t = mesh(new THREE.ConeGeometry(0.24, 0.85, 5), mat, -2.5 + (i % 6) * 1.0, 1.7 + (i < 6 ? 1.75 : -1.75), 7.6, false);
    if (i >= 6) t.rotation.x = Math.PI; crawler.add(t);
  }
  crawler.add(mesh(new THREE.CylinderGeometry(1.4, 1.4, 4.2, 16), mat, -2, 4.7, -3.2));
  placeOnTerrain(crawler, 95, 78, -0.4, 2.4); crawler.rotateZ(0.05); g.add(crawler);

  // --- Derelict Hopper wreck (light scout)
  const hop = new THREE.Group();
  hop.add(mesh(new THREE.SphereGeometry(1.55, 16, 12), mat, 0, 1.6, 1));
  const body = mesh(new THREE.CylinderGeometry(1.2, 1.75, 3.8, 14), mat, 0, 1.8, -1); body.rotation.x = Math.PI / 2; hop.add(body);
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.BoxGeometry(0.22, 2.7, 0.32), dark, s * 1.85, 1, -1.4); leg.rotation.z = s * 0.5; hop.add(leg);
  }
  hop.add(mesh(new THREE.CylinderGeometry(0.5, 0.72, 0.65, 12), dark, 0, 1.8, -3.1));
  placeOnTerrain(hop, -82, 102, 0.2, 0.8); hop.rotateX(-0.28); hop.rotateZ(0.18); g.add(hop);

  // --- Salvage supply containers near the landing site
  for (let i = 0; i < 10; i++) {
    const c = mesh(new THREE.BoxGeometry(1.9, 1.45, 2.1), mat, 0, 0.72, 0);
    placeOnTerrain(c, -46 + (i % 5) * 4.4 + ((i / 5) | 0) * 1.2, -62 - ((i / 5) | 0) * 4.2, 0.5, i * 0.6);
    g.add(c);
  }
  return g;
}

export function buildArk() {
  const g = new THREE.Group();
  const tex = makePanelTexture([88, 92, 98], '#c45c1e');
  tex.repeat.set(0.14, 0.14);
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.4, metalness: 0.62, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16191e, metalness: 0.85, roughness: 0.42 });
  const stripGlow = new THREE.MeshBasicMaterial({ color: glowColor(2.4, 0.8, 0.2) });

  const body = mesh(new THREE.CylinderGeometry(20, 21, 146, 40, 1), mat); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = mesh(new THREE.ConeGeometry(20, 46, 40), mat, 96, 0, 0); nose.rotation.z = -Math.PI / 2; g.add(nose);
  for (let x = -66; x <= 66; x += 11) {
    const r = mesh(new THREE.TorusGeometry(20.6, 1.35, 8, 48), dark, x, 0, 0, false); r.rotation.y = Math.PI / 2; g.add(r);
  }
  for (const [y, z] of [[0, 0], [9.5, 7.5], [9.5, -7.5], [-9.5, 7.5], [-9.5, -7.5]]) {
    const n = mesh(new THREE.CylinderGeometry(5.6, 8.2, 15, 24), dark, -80, y, z); n.rotation.z = Math.PI / 2; g.add(n);
  }
  // Bridge superstructure + comms array
  g.add(mesh(new THREE.BoxGeometry(28, 9.5, 14.5), mat, 22, 22, 0));
  g.add(mesh(new THREE.BoxGeometry(11, 6.5, 10.5), mat, 10, 29.5, 0));
  g.add(mesh(new THREE.BoxGeometry(18, 1.2, 15), stripGlow, 22, 23, 0, false));
  const mast = mesh(new THREE.CylinderGeometry(0.4, 0.7, 14, 10), dark, 10, 39, 0, false); g.add(mast);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 10), new THREE.MeshBasicMaterial({ color: glowColor(4, 0.18, 0.1) }));
  beacon.position.set(10, 46.5, 0); g.add(beacon);
  const bl = new THREE.PointLight(0xff3322, 0, 140, 1.5); bl.position.copy(beacon.position); g.add(bl);

  const c = canvas(1024, 128), cg = c.getContext('2d');
  cg.fillStyle = '#e8edf2'; cg.font = 'bold 96px sans-serif'; cg.textAlign = 'center'; cg.fillText('A R K   A S H F A L L', 512, 98);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(56, 7), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.82, depthWrite: false }));
  label.position.set(24, 5, 20.6); label.rotation.x = -0.25; g.add(label);

  const x = -40, z = -175;
  g.position.set(x, heightAt(x, z) + 11, z);
  g.rotation.y = 0.18; g.rotation.z = 0.05; g.rotation.x = 0.03;
  return { group: g, beacon, beaconLight: bl };
}
