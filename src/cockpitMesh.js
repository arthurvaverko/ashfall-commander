import * as THREE from 'three';
import { canvas, glowColor, mesh } from './models.js';

function beveledBox(w, h, d, bevel = 0.012, segs = 3) {
  const s = new THREE.Shape();
  const hw = w / 2 - bevel, hh = h / 2 - bevel;
  s.moveTo(-hw, -hh); s.lineTo(hw, -hh); s.lineTo(hw, hh); s.lineTo(-hw, hh); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.004, d - bevel * 2),
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

/** Generates a crisp emissive cockpit instrument panel texture (illuminated keypads, gauges, hazard stripes). */
function makeDashTexture() {
  const W = 1024, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#14181e'; g.fillRect(0, 0, W, H);

  // Subtle metallic panel seams
  g.strokeStyle = '#090b0e'; g.lineWidth = 4;
  for (const x of [240, 440, 584, 784]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }

  // Left cyan keypad cluster
  g.fillStyle = '#071822'; g.fillRect(46, 36, 160, 145);
  for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) {
    g.fillStyle = (r === 0 && col === 3) ? '#ffb347' : '#4ce6ff';
    g.fillRect(62 + col * 34, 52 + r * 38, 22, 24);
  }

  // Center-left amber/red status indicators
  g.fillStyle = '#0b1015'; g.fillRect(264, 42, 152, 136);
  for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
    g.fillStyle = (r + col) % 3 === 0 ? '#ff5544' : (r === 1 ? '#ffb347' : '#55e8ff');
    g.fillRect(284 + col * 42, 58 + r * 36, 24, 20);
  }

  // Center armored vent grille
  g.fillStyle = '#0a0d11'; g.fillRect(462, 46, 100, 140);
  g.fillStyle = '#1f2630';
  for (let i = 0; i < 9; i++) g.fillRect(470, 54 + i * 14, 84, 6);

  // Center-right tactile switch bank
  for (let r = 0; r < 2; r++) for (let col = 0; col < 5; col++) {
    g.fillStyle = '#262e38'; g.fillRect(606 + col * 31, 56 + r * 54, 22, 38);
    g.fillStyle = r === 0 && col === 2 ? '#4ce6ff' : '#3d4754';
    g.fillRect(610 + col * 31, 62 + r * 54, 14, 10);
  }

  // Right green/cyan Battlezone-style tactical matrix keypad
  g.fillStyle = '#061a12'; g.fillRect(816, 36, 160, 145);
  for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) {
    g.fillStyle = '#3eff88';
    g.fillRect(832 + col * 34, 52 + r * 38, 22, 24);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHazardTexture() {
  const c = canvas(256, 64), g = c.getContext('2d');
  g.fillStyle = '#1b1e23'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#d99e1e';
  for (let x = -64; x < 320; x += 40) {
    g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 20, 64); g.lineTo(x + 44, 0); g.lineTo(x + 24, 0); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeOverheadPadTexture() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#0a1014'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
    g.fillStyle = (r === 0 && col === 0) ? '#ffb347' : '#3eff88';
    g.fillRect(28 + col * 52, 28 + r * 52, 34, 34);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * 3D Battlezone 98 Redux-inspired Armored Cockpit Interior attached to the 1st-person camera.
 * Features a bottom instrument dashboard with glowing keypads & hazard-striped glacis cheeks,
 * plus an angled overhead armored canopy beam & glowing upper-right/upper-left switch panels.
 * Driven by inertial G-force parallax so acceleration, strafing, turning, and jumping shift
 * the cockpit organically around the pilot's view!
 */
export function buildCockpit() {
  const root = new THREE.Group();
  const rig = new THREE.Group(); // shifted & rotated by inertial G-force parallax
  root.add(rig);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x20252e, metalness: 0.82, roughness: 0.36 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x323945, metalness: 0.72, roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111419, metalness: 0.85, roughness: 0.45 });
  const dashTex = makeDashTexture();
  const dashMat = new THREE.MeshStandardMaterial({
    map: dashTex, emissiveMap: dashTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.52,
    metalness: 0.4, roughness: 0.55,
  });
  const hazMat = new THREE.MeshStandardMaterial({ map: makeHazardTexture(), metalness: 0.35, roughness: 0.55 });
  const padTex = makeOverheadPadTexture();
  const padMat = new THREE.MeshStandardMaterial({
    map: padTex, emissiveMap: padTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.52,
    metalness: 0.3, roughness: 0.5,
  });
  const cyanLed = new THREE.MeshBasicMaterial({ color: glowColor(0.18, 0.78, 1.1) });

  // --- 1. BOTTOM INSTRUMENT DASHBOARD (sits cleanly along bottom ~10% of screen, rises on accel!)
  const dash = new THREE.Group();
  dash.position.set(0, -0.44, -0.68);
  dash.rotation.x = 0.42; // tilted up toward pilot's eyes
  rig.add(dash);

  // Main beveled dashboard console chassis
  dash.add(mesh(beveledBox(0.96, 0.14, 0.24, 0.015), metalMat, 0, 0, 0, false));
  // Illuminated instrument face plate
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.18), dashMat);
  face.rotation.x = -Math.PI / 2;
  face.position.set(0, 0.073, 0.01);
  dash.add(face);
  // Twin armored hazard-striped cheek bolsters flanking the dashboard (classic BZ98 look!)
  for (const s of [-1, 1]) {
    const cheek = mesh(beveledBox(0.16, 0.17, 0.28, 0.015), armorMat, s * 0.29, 0.04, -0.06, false);
    cheek.rotation.z = -s * 0.14;
    dash.add(cheek);
    const haz = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.055), hazMat);
    haz.rotation.x = -Math.PI / 2;
    haz.position.set(s * 0.29, 0.128, -0.09);
    dash.add(haz);
    // Outer side sill
    const wing = mesh(beveledBox(0.28, 0.11, 0.22, 0.012), darkMat, s * 0.54, -0.02, 0.04, false);
    wing.rotation.y = -s * 0.28;
    dash.add(wing);
  }

  // --- 2. OVERHEAD ARMORED CANOPY FRAME & UPPER-RIGHT SWITCH CONSOLE (BZ98 top-right silhouette!)
  const topRig = new THREE.Group();
  topRig.position.set(0, 0.44, -0.64);
  rig.add(topRig);

  // Sleek upper brow rail
  topRig.add(mesh(beveledBox(1.3, 0.05, 0.14, 0.008), darkMat, 0, 0.07, 0.02, false));

  // Heavy angled upper-right overhead turret/canopy rib & glowing switch panel (like the reference!)
  const rightBeam = new THREE.Group();
  rightBeam.position.set(0.36, -0.01, -0.02);
  rightBeam.rotation.z = -0.34;
  topRig.add(rightBeam);
  rightBeam.add(mesh(beveledBox(0.46, 0.085, 0.26, 0.012), metalMat, 0.12, 0, 0, false));
  // Glowing green overhead switch matrix facing pilot
  const rPad = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.085), padMat);
  rPad.position.set(0.18, -0.046, 0.04);
  rPad.rotation.x = Math.PI / 2 - 0.35;
  rightBeam.add(rPad);
  // Secondary diagonal strut toward center-top
  const diag = mesh(beveledBox(0.085, 0.075, 0.36, 0.01), armorMat, -0.14, 0.02, -0.14, false);
  diag.rotation.y = 0.55;
  rightBeam.add(diag);

  // Symmetrical subtle left overhead rib & cyan telemetry strip
  const leftBeam = new THREE.Group();
  leftBeam.position.set(-0.42, 0.02, -0.02);
  leftBeam.rotation.z = 0.32;
  topRig.add(leftBeam);
  leftBeam.add(mesh(beveledBox(0.36, 0.065, 0.2, 0.01), metalMat, -0.08, 0, 0, false));
  leftBeam.add(mesh(new THREE.BoxGeometry(0.14, 0.012, 0.02), cyanLed, -0.08, -0.036, 0.06, false));

  // Soft interior cockpit fill light so the 3D dashboard & overhead frame catch realistic speculars
  const cabLight = new THREE.PointLight(0x88ccff, 0.45, 2.2);
  cabLight.position.set(0, 0.12, -0.25);
  rig.add(cabLight);

  return { root, rig };
}
