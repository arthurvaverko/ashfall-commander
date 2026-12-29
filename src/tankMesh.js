import * as THREE from 'three';
import { makePanelTexture, extrudePoly, mesh, glowColor } from './models.js';

/**
 * High-detail extrude helper with smooth multi-segment bevels for AAA hard-surface look.
 */
function sculptedPoly(pts, depth, bevel = 0.14, segs = 4) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segs,
    curveSegments: 16,
  });
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/**
 * Warden Mk-III Twin-Rail Hover Tank — AAA procedural hard-surface mesh.
 * Features twin heavy side-mounted rail cannons flanking a sculpted central armored prow
 * (positioned so ~1/10 of the bottom 1st-person viewport shows the nose & cockpit brow,
 * with both heavy rail cannons framing the left and right edges).
 */
export function buildTank() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // High-contrast PBR materials
  const hullTex = makePanelTexture([92, 102, 116], '#e87a1e');
  const darkTex = makePanelTexture([48, 55, 66], '#38bdf8');
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTex, bumpMap: hullTex, bumpScale: 0.75, metalness: 0.6, roughness: 0.46 });
  const plateMat = new THREE.MeshStandardMaterial({ map: darkTex, bumpMap: darkTex, bumpScale: 0.6, metalness: 0.68, roughness: 0.48 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x151920, metalness: 0.85, roughness: 0.36 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x2a313d, metalness: 0.88, roughness: 0.32 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x8a96a6, metalness: 0.92, roughness: 0.22 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe87a1e, metalness: 0.35, roughness: 0.44 });
  const canopyGlass = new THREE.MeshStandardMaterial({
    color: 0x050c12, metalness: 0.96, roughness: 0.08,
    emissive: glowColor(0.02, 0.14, 0.22), emissiveIntensity: 0.6,
  });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.18, 0.78, 1.15) });
  const amberGlow = new THREE.MeshBasicMaterial({ color: glowColor(1.05, 0.56, 0.14) });
  const redGlow = new THREE.MeshBasicMaterial({ color: glowColor(1.35, 0.16, 0.12) });
  const lampMat = new THREE.MeshBasicMaterial({ color: glowColor(1.25, 1.2, 1.08) });

  // ================================================================
  // 1. MULTI-TIER SCULPTED CENTRAL HULL
  // ================================================================
  const lowerHull = mesh(sculptedPoly([
    [-2.05, -4.1], [2.05, -4.1], [2.95, -1.8], [2.85, 1.3], [1.9, 4.15],
    [0.85, 4.85], [-0.85, 4.85], [-1.9, 4.15], [-2.85, 1.3], [-2.95, -1.8],
  ], 0.56, 0.16, 4), plateMat, 0, 0.48, 0);
  body.add(lowerHull);

  const midHull = mesh(sculptedPoly([
    [-1.7, -3.65], [1.7, -3.65], [2.35, -1.3], [2.15, 1.4], [1.35, 3.85],
    [0.65, 4.35], [-0.65, 4.35], [-1.35, 3.85], [-2.15, 1.4], [-2.35, -1.3],
  ], 0.48, 0.14, 4), hullMat, 0, 1.12, 0);
  body.add(midHull);

  // Sculpted Forward Armored Prow & Cockpit Brow (visible in bottom ~1/10 of 1st-person view!)
  const prowDeck = mesh(sculptedPoly([
    [-1.25, 0.6], [1.25, 0.6], [1.15, 3.3], [0.55, 4.15], [-0.55, 4.15], [-1.15, 3.3],
  ], 0.34, 0.1, 4), plateMat, 0, 1.66, 0);
  body.add(prowDeck);

  // Central spine ridge & micro cockpit telemetry strip along the brow
  body.add(mesh(new THREE.BoxGeometry(0.42, 0.14, 2.7), darkMat, 0, 2.04, 2.45));
  body.add(mesh(new THREE.BoxGeometry(0.24, 0.04, 2.2), gunMetal, 0, 2.12, 2.45, false));
  // Subtle recessed cockpit brow vents & status pips visible in 1st-person
  for (const s of [-1, 1]) {
    const flankPlate = mesh(new THREE.BoxGeometry(0.62, 0.1, 2.1), hullMat, s * 0.72, 2.02, 2.4);
    flankPlate.rotation.z = -s * 0.16;
    body.add(flankPlate);
    body.add(mesh(new THREE.BoxGeometry(0.32, 0.04, 0.08), cyanGlow, s * 0.56, 2.09, 1.48, false));
    body.add(mesh(new THREE.BoxGeometry(0.14, 0.04, 0.08), amberGlow, s * 0.85, 2.06, 1.48, false));
    // Nose headlights & laser rangefinder pods
    body.add(mesh(new THREE.BoxGeometry(0.45, 0.16, 0.12), lampMat, s * 1.18, 1.02, 4.55, false));
    body.add(mesh(new THREE.BoxGeometry(0.12, 0.06, 2.4), cyanGlow, s * 1.56, 1.32, 2.65, false));
  }
  // Armored nose bumper + tow shackles
  body.add(mesh(new THREE.BoxGeometry(1.75, 0.18, 0.42), darkMat, 0, 0.92, 4.86));
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.TorusGeometry(0.16, 0.045, 10, 18), gunMetal, s * 0.62, 0.9, 5.02));
  }

  // Dark recessed armored cockpit canopy behind the prow
  const canopyGroup = new THREE.Group();
  const canopy = mesh(sculptedPoly([
    [-0.92, -1.05], [0.92, -1.05], [1.05, 0.15], [0.68, 1.05], [-0.68, 1.05], [-1.05, 0.15],
  ], 0.46, 0.12, 4), canopyGlass, 0, 1.72, 0.1, false);
  canopyGroup.add(canopy);
  for (const s of [-1, 1]) {
    const strut = mesh(new THREE.BoxGeometry(0.12, 0.54, 1.55), plateMat, s * 0.78, 1.98, 0.25, false);
    strut.rotation.z = -s * 0.24;
    canopyGroup.add(strut);
  }
  body.add(canopyGroup);

  // ================================================================
  // 2. REAR FUSION REACTOR, HEAT SINKS & TELEMETRY MAST
  // ================================================================
  const spineBlock = mesh(sculptedPoly([
    [-1.28, -3.5], [1.28, -3.5], [1.55, -1.2], [1.15, -0.55], [-1.15, -0.55], [-1.55, -1.2],
  ], 0.62, 0.12, 4), hullMat, 0, 1.66, 0);
  body.add(spineBlock);

  // Layered heat-sink radiator louvers
  for (let i = 0; i < 6; i++) {
    const fin = mesh(new THREE.BoxGeometry(2.15, 0.09, 0.22), darkMat, 0, 2.34, -1.15 - i * 0.36, false);
    fin.rotation.x = 0.22;
    body.add(fin);
  }
  // Exposed fusion reactor ring at rear deck
  const reactorHousing = mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.46, 32), darkMat, 0, 2.32, -3.28);
  body.add(reactorHousing);
  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 12, 32), cyanGlow);
  reactorRing.rotation.x = Math.PI / 2; reactorRing.position.set(0, 2.55, -3.28);
  body.add(reactorRing);
  // Comms mast + blinking navigation beacon
  body.add(mesh(new THREE.CylinderGeometry(0.025, 0.05, 2.5, 10), gunMetal, -1.18, 3.1, -2.95, false));
  body.add(mesh(new THREE.SphereGeometry(0.07, 12, 10), redGlow, -1.18, 4.38, -2.95, false));

  // ================================================================
  // 3. TWIN ARMORED SIDE ION NACELLES (SPACESHIP WING-PODS)
  // ================================================================
  const boostFlames = [];
  for (const s of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(s * 3.15, 0.96, -0.45);
    pod.rotation.z = s * 0.1;
    body.add(pod);

    const fairing = mesh(sculptedPoly([
      [-0.62, -3.15], [0.62, -3.15], [0.82, -0.55], [0.58, 2.65], [0.0, 3.35], [-0.58, 2.65], [-0.82, -0.55],
    ], 0.76, 0.13, 4), hullMat, 0, -0.34, 0);
    pod.add(fairing);

    // Upper reactive armor ribs along nacelle
    for (let r = 0; r < 3; r++) {
      pod.add(mesh(new THREE.BoxGeometry(0.95, 0.14, 0.85), plateMat, 0, 0.5, -1.6 + r * 1.45));
    }
    // Side hazard stripe + glowing plasma strip
    pod.add(mesh(new THREE.BoxGeometry(0.1, 0.16, 4.5), accentMat, s * 0.72, 0.12, -0.25, false));
    pod.add(mesh(new THREE.BoxGeometry(0.08, 0.07, 3.4), cyanGlow, s * 0.75, -0.1, -0.15, false));
    // Front intake cowl with internal slats
    pod.add(mesh(new THREE.BoxGeometry(0.68, 0.42, 0.35), darkMat, 0, 0.04, 2.95, false));
    for (let k = -1; k <= 1; k++) {
      pod.add(mesh(new THREE.BoxGeometry(0.64, 0.04, 0.36), chromeMat, 0, 0.04 + k * 0.12, 2.98, false));
    }

    // High-poly multi-ring rear ion thruster nozzle
    const bellOuter = mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.78, 32), darkMat, 0, 0.02, -3.38);
    bellOuter.rotation.x = Math.PI / 2; pod.add(bellOuter);
    const bellRim = mesh(new THREE.TorusGeometry(0.46, 0.055, 12, 32), chromeMat, 0, 0.02, -3.76, false);
    pod.add(bellRim);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.36, 28), cyanGlow);
    core.position.set(0, 0.02, -3.77); core.rotation.y = Math.PI;
    pod.add(core);

    const rfl = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 3.2, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: glowColor(0.35, 1.7, 3.0), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    rfl.geometry.rotateX(-Math.PI / 2); rfl.geometry.translate(0, 0, -1.6);
    rfl.position.set(s * 3.15, 0.98, -4.18); rfl.visible = false;
    body.add(rfl); boostFlames.push(rfl);
  }

  // ================================================================
  // 4. FOUR ARTICULATED HIGH-POLY HOVER REPULSOR PODS
  // ================================================================
  const glows = [];
  const turbines = [];
  const pads = [[-2.65, 2.45], [2.65, 2.45], [-2.65, -2.65], [2.65, -2.65]];
  for (const [x, z] of pads) {
    body.add(mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.38, 32), darkMat, x, 0.34, z));
    body.add(mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.52, 16), plateMat, x * 0.84, 0.64, z));
    // Hydraulic suspension strut
    const strut = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 12), chromeMat, x * 0.76, 0.68, z);
    strut.rotation.z = Math.sign(x) * 0.45;
    body.add(strut);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.075, 12, 36), cyanGlow);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.15, z);
    body.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.8, 32),
      new THREE.MeshBasicMaterial({ color: glowColor(0.25, 1.15, 1.9), transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    disc.rotation.x = Math.PI / 2; disc.position.set(x, 0.1, z);
    body.add(disc); glows.push(disc);

    const vaneGroup = new THREE.Group();
    vaneGroup.position.set(x, 0.22, z);
    for (let v = 0; v < 6; v++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.13), gunMetal);
      b.rotation.y = (v * Math.PI) / 6;
      vaneGroup.add(b);
    }
    body.add(vaneGroup); turbines.push(vaneGroup);
  }

  // Belly jump-jet nozzles + plasma plumes
  const flames = [];
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.52, 24), darkMat, s * 1.1, 0.3, -2.85));
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 4.8, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: glowColor(0.85, 1.75, 3.0), transparent: true, opacity: 0.84, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    fl.geometry.rotateX(Math.PI); fl.geometry.translate(0, -2.4, 0);
    fl.position.set(s * 1.1, 0.05, -2.85); fl.visible = false;
    body.add(fl); flames.push(fl);
  }

  // ================================================================
  // 5. TWIN SIDE-MOUNTED HEAVY RAIL CANNONS (LEFT & RIGHT SPONSONS)
  // ================================================================
  function buildCannonPod(side) {
    const pivot = new THREE.Group();
    // Mounted flanking the cockpit so both barrels frame the left & right edges in 1st-person!
    pivot.position.set(side * 2.15, 2.02, 0.65);
    body.add(pivot);

    // Armored gimbal mount & yoke
    const mount = mesh(sculptedPoly([
      [-0.48, -1.15], [0.48, -1.15], [0.56, 0.3], [0.36, 1.15], [-0.36, 1.15], [-0.56, 0.3],
    ], 0.54, 0.1, 4), plateMat, 0, -0.26, 0);
    pivot.add(mount);
    const yoke = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 20), darkMat, -side * 0.36, 0, 0);
    yoke.rotation.z = Math.PI / 2; pivot.add(yoke);
    pivot.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.55, 20), gunMetal, 0, 0, 0));

    // Recoiling gun assembly
    const gun = new THREE.Group();
    pivot.add(gun);

    // Breech armor block & side hazard chevron
    gun.add(mesh(new THREE.BoxGeometry(0.68, 0.56, 1.45), hullMat, 0, 0.02, 0.55));
    gun.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 1.1), accentMat, side * 0.36, 0.14, 0.6, false));

    // Twin hydraulic recoil pistons (chrome + dark housing)
    for (const yOff of [-0.22, 0.22]) {
      const cyl = mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.6, 14), chromeMat, -side * 0.26, yOff, 1.45);
      cyl.rotation.x = Math.PI / 2; gun.add(cyl);
    }

    // Heavy fluted main rail barrel (32-segment cylinder + layered thermal shroud)
    const bore = mesh(new THREE.CylinderGeometry(0.115, 0.145, 4.45, 28), gunMetal, 0, 0, 2.95);
    bore.rotation.x = Math.PI / 2; gun.add(bore);

    // Sculpted perforated barrel jacket
    const jacket = mesh(new THREE.BoxGeometry(0.42, 0.38, 2.25), plateMat, 0, 0, 1.95);
    gun.add(jacket);
    // Cooling fin rings along the barrel
    for (let f = 0; f < 5; f++) {
      const ring = mesh(new THREE.TorusGeometry(0.175, 0.032, 10, 24), darkMat, 0, 0, 3.2 + f * 0.32);
      gun.add(ring);
    }

    // Glowing electromagnetic rail accelerator strips (top & bottom + inner side)
    gun.add(mesh(new THREE.BoxGeometry(0.06, 0.05, 3.35), cyanGlow, 0, 0.19, 2.95, false));
    gun.add(mesh(new THREE.BoxGeometry(0.06, 0.05, 3.35), cyanGlow, 0, -0.19, 2.95, false));
    gun.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 2.6), amberGlow, -side * 0.22, 0.06, 2.2, false));

    // Heavy slotted compensator muzzle brake
    const brake = mesh(new THREE.BoxGeometry(0.38, 0.32, 0.64), darkMat, 0, 0, 5.18);
    gun.add(brake);
    gun.add(mesh(new THREE.BoxGeometry(0.42, 0.12, 0.14), chromeMat, 0, 0, 5.05, false));
    gun.add(mesh(new THREE.BoxGeometry(0.42, 0.12, 0.14), chromeMat, 0, 0, 5.3, false));

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, 5.6);
    gun.add(muzzle);

    return { pivot, gun, muzzle };
  }

  const cannonL = buildCannonPod(1);   // +X is left in our vehicle basis (_l = up x fwd)
  const cannonR = buildCannonPod(-1);  // -X is right

  const underLight = new THREE.PointLight(0x55ccff, 60, 26, 1.6);
  underLight.position.set(0, -0.45, 0);
  body.add(underLight);

  return {
    root, body, canopyGroup,
    cannonL, cannonR,
    flames, boostFlames, glows, turbines, underLight,
    // Positioned so the sculpted tank nose takes ~8-9% of the bottom viewport (< half of before)
    // with the twin rail cannons framing the bottom-left and bottom-right edges cleanly.
    camOffset: new THREE.Vector3(0, 3.38, 1.90),
  };
}
