import * as THREE from 'three';
import { makePanelTexture, extrudePoly, mesh, glowColor } from './models.js';

/**
 * Warden Mk-II Hover Tank — sleek, spaceship-inspired armored hovercraft.
 * Multi-layered composite hull, twin side thruster nacelles, 4 turbine repulsor pods,
 * rear fusion core, panoramic armored canopy, and rail-assisted 120mm cannon.
 */
export function buildTank() {
  const root = new THREE.Group();
  const body = new THREE.Group(); // inner group for visual banking/pitching
  root.add(body);

  const hullTex = makePanelTexture([94, 104, 118], '#e87a1e');
  const trimTex = makePanelTexture([56, 63, 74], '#38bdf8');
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTex, bumpMap: hullTex, bumpScale: 0.7, metalness: 0.62, roughness: 0.42 });
  const plateMat = new THREE.MeshStandardMaterial({ map: trimTex, bumpMap: trimTex, bumpScale: 0.5, metalness: 0.72, roughness: 0.36 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15181e, metalness: 0.88, roughness: 0.32 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.9, roughness: 0.28 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe87a1e, metalness: 0.35, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x061018, metalness: 0.95, roughness: 0.06,
    emissive: glowColor(0.04, 0.35, 0.52), emissiveIntensity: 1.0,
  });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.4, 1.9, 2.8) });
  const amberGlow = new THREE.MeshBasicMaterial({ color: glowColor(2.8, 1.4, 0.3) });
  const lampMat = new THREE.MeshBasicMaterial({ color: glowColor(2.6, 2.5, 2.2) });

  // --- Primary sculpted lower & upper hull
  const lowerHull = mesh(extrudePoly([
    [-2.0, -3.9], [2.0, -3.9], [2.85, -1.6], [2.6, 1.4], [1.65, 4.1],
    [0.7, 4.55], [-0.7, 4.55], [-1.65, 4.1], [-2.6, 1.4], [-2.85, -1.6],
  ], 0.58, 0.14), plateMat, 0, 0.52, 0);
  body.add(lowerHull);

  const upperDeck = mesh(extrudePoly([
    [-1.65, -3.4], [1.65, -3.4], [2.25, -1.2], [2.0, 1.3], [1.2, 3.6],
    [-1.2, 3.6], [-2.0, 1.3], [-2.25, -1.2],
  ], 0.46, 0.12), hullMat, 0, 1.18, 0);
  body.add(upperDeck);

  // Sloped front prow + recessed bumper + twin LED headlights
  const prow = mesh(new THREE.BoxGeometry(2.1, 0.22, 1.8), hullMat, 0, 1.42, 3.15);
  prow.rotation.x = 0.26;
  body.add(prow);
  body.add(mesh(new THREE.BoxGeometry(1.7, 0.14, 0.45), darkMat, 0, 0.95, 4.55));
  for (const s of [-1, 1]) {
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.14, 0.1), lampMat, s * 1.15, 1.02, 4.32, false));
    body.add(mesh(new THREE.BoxGeometry(0.18, 0.08, 2.2), cyanGlow, s * 1.62, 1.24, 2.5, false));
  }

  // --- Twin armored side thruster nacelles (spaceship wing-pods)
  for (const s of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(s * 2.95, 0.95, -0.35);
    pod.rotation.z = s * 0.12;
    body.add(pod);

    const fairing = mesh(extrudePoly([
      [-0.55, -2.8], [0.55, -2.8], [0.72, -0.5], [0.48, 2.5], [0.0, 3.0], [-0.48, 2.5], [-0.72, -0.5],
    ], 0.72, 0.1), hullMat, 0, -0.32, 0);
    pod.add(fairing);

    // Side armor rib + orange stripe
    pod.add(mesh(new THREE.BoxGeometry(0.12, 0.16, 4.2), accentMat, s * 0.62, 0.1, -0.2, false));
    pod.add(mesh(new THREE.BoxGeometry(0.08, 0.07, 3.2), cyanGlow, s * 0.65, -0.1, -0.1, false));
    // Front intake vent
    pod.add(mesh(new THREE.BoxGeometry(0.55, 0.36, 0.3), darkMat, 0, 0.04, 2.65, false));
    // Rear thruster bell on each nacelle
    const bell = mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.65, 16), darkMat, 0, 0.02, -3.05);
    bell.rotation.x = Math.PI / 2;
    pod.add(bell);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), cyanGlow);
    core.position.set(0, 0.02, -3.39);
    core.rotation.y = Math.PI;
    pod.add(core);
  }

  // --- Armored panoramic cockpit canopy (forward-center)
  const canopy = mesh(extrudePoly([
    [-0.95, -0.9], [0.95, -0.9], [1.15, 0.4], [0.72, 1.55], [-0.72, 1.55], [-1.15, 0.4],
  ], 0.42, 0.12), glassMat, 0, 1.66, 1.15, false);
  body.add(canopy);
  for (const s of [-1, 1]) {
    const strut = mesh(new THREE.BoxGeometry(0.12, 0.56, 1.5), plateMat, s * 0.68, 1.88, 1.65, false);
    strut.rotation.x = 0.25; strut.rotation.z = -s * 0.22;
    body.add(strut);
  }

  // --- Rear fusion reactor & heat-sink deck
  for (let i = 0; i < 4; i++) {
    body.add(mesh(new THREE.BoxGeometry(2.3, 0.1, 0.28), darkMat, 0, 1.78, -1.6 - i * 0.55, false));
  }
  const reactor = mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.45, 20), darkMat, 0, 1.85, -3.25);
  body.add(reactor);
  const reactorCore = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 24), cyanGlow);
  reactorCore.rotation.x = Math.PI / 2;
  reactorCore.position.set(0, 2.08, -3.25);
  body.add(reactorCore);

  // --- 4 Articulated Hover Repulsor Pods with spinning turbine vanes
  const glows = [];
  const turbines = [];
  const pads = [[-2.55, 2.35], [2.55, 2.35], [-2.55, -2.55], [2.55, -2.55]];
  for (const [x, z] of pads) {
    body.add(mesh(new THREE.CylinderGeometry(0.92, 1.08, 0.34, 24), darkMat, x, 0.36, z));
    body.add(mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.45, 12), plateMat, x * 0.85, 0.65, z));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.065, 8, 32), cyanGlow);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.17, z);
    body.add(ring);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.76, 24),
      new THREE.MeshBasicMaterial({ color: glowColor(0.25, 1.1, 1.8), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    disc.rotation.x = Math.PI / 2; disc.position.set(x, 0.12, z);
    body.add(disc); glows.push(disc);

    const vaneGroup = new THREE.Group();
    vaneGroup.position.set(x, 0.24, z);
    for (let v = 0; v < 4; v++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.14), gunMetal);
      b.rotation.y = (v * Math.PI) / 4;
      vaneGroup.add(b);
    }
    body.add(vaneGroup); turbines.push(vaneGroup);
  }

  // --- Main rear boost & belly jump-jet nozzles with animated plasma plumes
  const flames = [];
  const boostFlames = [];
  for (const s of [-1, 1]) {
    // Belly jump jets
    body.add(mesh(new THREE.CylinderGeometry(0.38, 0.56, 0.48, 16), darkMat, s * 1.05, 0.32, -2.75));
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 4.4, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: glowColor(0.9, 1.7, 2.9), transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    fl.geometry.rotateX(Math.PI); fl.geometry.translate(0, -2.2, 0);
    fl.position.set(s * 1.05, 0.08, -2.75); fl.visible = false;
    body.add(fl); flames.push(fl);

    // Rear main thrust plumes (visible when accelerating forward)
    const rfl = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 2.8, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: glowColor(0.4, 1.6, 2.8), transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    rfl.geometry.rotateX(-Math.PI / 2); rfl.geometry.translate(0, 0, -1.4);
    rfl.position.set(s * 2.95, 0.97, -3.72); rfl.visible = false;
    body.add(rfl); boostFlames.push(rfl);
  }

  // --- Low-profile integrated weapons turret (aligns with hull yaw, pitches smoothly)
  const turret = new THREE.Group();
  turret.position.set(0, 1.78, -0.55);
  body.add(turret);

  turret.add(mesh(extrudePoly([
    [-1.35, -1.65], [1.35, -1.65], [1.75, 0.15], [1.05, 1.55], [-1.05, 1.55], [-1.75, 0.15],
  ], 0.56, 0.14), hullMat, 0, 0, 0));
  // Turret bustle & reactive armor cheeks
  turret.add(mesh(new THREE.BoxGeometry(1.7, 0.48, 0.85), plateMat, 0, 0.34, -1.92));
  for (const s of [-1, 1]) {
    const cheek = mesh(new THREE.BoxGeometry(0.22, 0.38, 1.45), plateMat, s * 1.5, 0.32, 0.45);
    cheek.rotation.y = -s * 0.28; turret.add(cheek);
    turret.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 1.15), accentMat, s * 1.12, 0.64, 0.55, false));
  }
  // Commander optics pod + comms whip antenna
  turret.add(mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.16, 18), darkMat, -0.35, 0.72, -0.45, false));
  turret.add(mesh(new THREE.BoxGeometry(0.46, 0.24, 0.48), plateMat, 0.78, 0.76, 0.25, false));
  turret.add(mesh(new THREE.SphereGeometry(0.14, 14, 10), amberGlow, 0.78, 0.78, 0.5, false));
  turret.add(mesh(new THREE.CylinderGeometry(0.02, 0.035, 2.8, 6), darkMat, -1.18, 1.5, -1.45, false));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: glowColor(3.2, 0.25, 0.2) }));
  tip.position.set(-1.18, 2.9, -1.45); turret.add(tip);

  // --- Rail-assisted 120mm Cannon Assembly
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.38, 1.55);
  turret.add(barrel);

  const gun = new THREE.Group();
  barrel.add(gun);

  // Heavy mantlet + recoil cylinders
  gun.add(mesh(new THREE.BoxGeometry(1.35, 0.74, 0.9), plateMat, 0, 0, 0.15));
  for (const s of [-1, 1]) {
    const cyl = mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.9, 12), gunMetal, s * 0.44, -0.14, 1.05);
    cyl.rotation.x = Math.PI / 2; gun.add(cyl);
  }
  // Main barrel bore + thermal shroud + twin rail-coil strips + muzzle brake
  const bore = mesh(new THREE.CylinderGeometry(0.14, 0.17, 5.4, 20), gunMetal, 0, 0, 2.85);
  bore.rotation.x = Math.PI / 2; gun.add(bore);
  const shroud = mesh(new THREE.BoxGeometry(0.52, 0.46, 2.6), hullMat, 0, 0.02, 1.7);
  gun.add(shroud);
  for (const s of [-1, 1]) {
    gun.add(mesh(new THREE.BoxGeometry(0.06, 0.07, 3.6), cyanGlow, s * 0.24, 0.14, 2.6, false));
  }
  gun.add(mesh(new THREE.BoxGeometry(0.48, 0.38, 0.72), darkMat, 0, 0, 5.35));
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, 5.85);
  gun.add(muzzle);

  const underLight = new THREE.PointLight(0x55ccff, 55, 24, 1.6);
  underLight.position.set(0, -0.45, 0);
  body.add(underLight);

  return {
    root, body, turret, barrel, gun, muzzle, flames, boostFlames, glows, turbines, underLight,
    camOffset: new THREE.Vector3(0, 3.48, 0.9),
  };
}
