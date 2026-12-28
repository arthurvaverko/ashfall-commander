import * as THREE from 'three';
import { makePanelTexture, mesh, glowColor } from './models.js';

/**
 * Halo / Spartan-inspired EVA Mk-IV Battle Space Suit (3rd-person character mesh)
 * plus a dedicated 1st-person Pulse Laser Carbine viewmodel with Red Dot Reflex Sight.
 */
export function buildSuit() {
  const root = new THREE.Group();
  const tex = makePanelTexture([78, 92, 84], '#d98a1a');
  const armorMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.4, metalness: 0.52, roughness: 0.42 });
  const undersuitMat = new THREE.MeshStandardMaterial({ color: 0x16191f, metalness: 0.25, roughness: 0.78 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222730, metalness: 0.85, roughness: 0.32 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xd69624, metalness: 0.96, roughness: 0.1,
    emissive: glowColor(0.55, 0.32, 0.04), emissiveIntensity: 0.85,
  });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.35, 2.0, 2.8) });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe87a1e, metalness: 0.35, roughness: 0.45 });

  // --- Torso / Pelvis
  const hips = new THREE.Group();
  hips.position.y = 0.98;
  root.add(hips);
  hips.add(mesh(new THREE.BoxGeometry(0.42, 0.18, 0.26), undersuitMat, 0, 0, 0));
  hips.add(mesh(new THREE.BoxGeometry(0.46, 0.12, 0.3), armorMat, 0, 0.04, 0));

  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);
  // Under-torso + sculpted Spartan chest cuirass
  torso.add(mesh(new THREE.BoxGeometry(0.42, 0.46, 0.25), undersuitMat, 0, 0.24, 0));
  torso.add(mesh(new THREE.BoxGeometry(0.52, 0.34, 0.33), armorMat, 0, 0.32, 0.02));
  const sternum = mesh(new THREE.BoxGeometry(0.28, 0.22, 0.08), darkMetal, 0, 0.35, 0.18, false);
  torso.add(sternum);
  torso.add(mesh(new THREE.BoxGeometry(0.14, 0.05, 0.04), cyanGlow, 0, 0.36, 0.22, false));
  // Collar & shoulder guard ridge
  torso.add(mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.12, 12), armorMat, 0, 0.51, 0));

  // --- Life-support & Jump-Jet Backpack
  const pack = new THREE.Group();
  pack.position.set(0, 0.31, -0.22);
  torso.add(pack);
  pack.add(mesh(new THREE.BoxGeometry(0.38, 0.44, 0.2), armorMat, 0, 0, 0));
  pack.add(mesh(new THREE.BoxGeometry(0.16, 0.24, 0.06), darkMetal, 0, 0.04, -0.1, false));
  pack.add(mesh(new THREE.BoxGeometry(0.06, 0.22, 0.03), cyanGlow, 0, 0.04, -0.13, false));
  const flames = [];
  for (const s of [-1, 1]) {
    pack.add(mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.22, 12), darkMetal, s * 0.13, -0.2, -0.02));
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.95, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: glowColor(0.8, 1.8, 3.0), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    fl.geometry.rotateX(Math.PI); fl.geometry.translate(0, -0.47, 0);
    fl.position.set(s * 0.13, -0.32, -0.02); fl.visible = false;
    pack.add(fl); flames.push(fl);
  }

  // --- Helmet (Halo-style brow + metallic gold visor)
  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.01);
  torso.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.165, 18, 14), armorMat, 0, 0.04, 0));
  // Helmet crest & chin guard
  head.add(mesh(new THREE.BoxGeometry(0.12, 0.08, 0.3), armorMat, 0, 0.17, -0.02));
  head.add(mesh(new THREE.BoxGeometry(0.24, 0.11, 0.22), darkMetal, 0, -0.06, 0.05));
  // Gold reflective visor
  const visor = mesh(new THREE.SphereGeometry(0.152, 16, 12, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.28, Math.PI * 0.42), visorMat, 0, 0.05, 0.045, false);
  visor.rotation.y = Math.PI / 2;
  head.add(visor);
  // Brow brim
  head.add(mesh(new THREE.BoxGeometry(0.28, 0.05, 0.14), armorMat, 0, 0.14, 0.13, false));
  // Side tactical lamp
  head.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.1), darkMetal, 0.17, 0.06, 0.04, false));

  // --- Arms & Pulse Laser Carbine
  const armL = new THREE.Group(); armL.position.set(0.32, 0.44, 0); torso.add(armL);
  const armR = new THREE.Group(); armR.position.set(-0.32, 0.44, 0); torso.add(armR);
  for (const [arm, s] of [[armL, 1], [armR, -1]]) {
    // Pauldron
    arm.add(mesh(new THREE.BoxGeometry(0.18, 0.2, 0.24), armorMat, s * 0.04, 0.02, 0));
    arm.add(mesh(new THREE.BoxGeometry(0.19, 0.05, 0.25), accentMat, s * 0.04, 0.05, 0, false));
    // Upper arm + armored gauntlet
    arm.add(mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.3, 10), undersuitMat, s * 0.03, -0.18, 0));
    arm.add(mesh(new THREE.BoxGeometry(0.13, 0.28, 0.14), armorMat, s * 0.03, -0.42, 0.06));
  }

  // Right arm holds the Pulse Laser Carbine (aimed forward)
  const gunPivot = new THREE.Group();
  gunPivot.position.set(-0.24, 0.3, 0.22);
  torso.add(gunPivot);
  const carbine3p = buildLaserCarbineMesh(darkMetal, armorMat, cyanGlow);
  carbine3p.scale.setScalar(0.88);
  gunPivot.add(carbine3p);
  const muzzle3p = new THREE.Object3D();
  muzzle3p.position.set(0, 0.04, 0.65);
  gunPivot.add(muzzle3p);

  // --- Articulated Legs (thigh armor, knee guards, shin greaves, mag-boots)
  const legL = new THREE.Group(); legL.position.set(0.13, 0, 0); hips.add(legL);
  const legR = new THREE.Group(); legR.position.set(-0.13, 0, 0); hips.add(legR);
  for (const leg of [legL, legR]) {
    leg.add(mesh(new THREE.BoxGeometry(0.18, 0.4, 0.2), armorMat, 0, -0.22, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.15, 0.14, 0.12), darkMetal, 0, -0.44, 0.07)); // knee guard
    leg.add(mesh(new THREE.BoxGeometry(0.17, 0.42, 0.19), armorMat, 0, -0.68, -0.01));
    leg.add(mesh(new THREE.BoxGeometry(0.18, 0.13, 0.3), darkMetal, 0, -0.91, 0.06)); // boot
  }

  return { root, hips, torso, head, armL, armR, legL, legR, gunPivot, muzzle3p, flames };
}

function buildLaserCarbineMesh(darkMetal, armorMat, cyanGlow) {
  const g = new THREE.Group();
  const redDotMat = new THREE.MeshBasicMaterial({ color: glowColor(3.6, 0.25, 0.2) });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x0a2230, transparent: true, opacity: 0.28, side: THREE.DoubleSide });

  // Receiver & buttstock
  g.add(mesh(new THREE.BoxGeometry(0.085, 0.14, 0.56), darkMetal, 0, 0, 0.12, false));
  g.add(mesh(new THREE.BoxGeometry(0.095, 0.085, 0.38), armorMat, 0, 0.04, 0.2, false));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.13, 0.22), darkMetal, 0, -0.02, -0.22, false));
  // Grip & power cell
  const grip = mesh(new THREE.BoxGeometry(0.055, 0.14, 0.07), darkMetal, 0, -0.11, -0.04, false);
  grip.rotation.x = -0.25; g.add(grip);
  g.add(mesh(new THREE.BoxGeometry(0.065, 0.12, 0.09), armorMat, 0, -0.1, 0.18, false));
  // Emitter barrel + cooling coils
  const barrel = mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.32, 12), darkMetal, 0, 0.03, 0.52, false);
  barrel.rotation.x = Math.PI / 2; g.add(barrel);
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.016, 0.022, 0.34), cyanGlow, s * 0.052, 0.035, 0.28, false));
  }
  // Red Dot Reflex Sight housing on top rail
  g.add(mesh(new THREE.BoxGeometry(0.065, 0.025, 0.14), darkMetal, 0, 0.095, 0.06, false));
  g.add(mesh(new THREE.BoxGeometry(0.012, 0.065, 0.09), darkMetal, -0.032, 0.135, 0.06, false));
  g.add(mesh(new THREE.BoxGeometry(0.012, 0.065, 0.09), darkMetal, 0.032, 0.135, 0.06, false));
  g.add(mesh(new THREE.BoxGeometry(0.076, 0.012, 0.09), darkMetal, 0, 0.168, 0.06, false));
  // Sight glass & holographic red dot
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.052), lensMat);
  lens.position.set(0, 0.135, 0.06); g.add(lens);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 8), redDotMat);
  dot.position.set(0, 0.135, 0.06); g.add(dot);

  return g;
}

/** Dedicated 1st-person weapon viewmodel attached to the camera. */
export function buildViewmodel() {
  const root = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e242d, metalness: 0.88, roughness: 0.3 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x526158, metalness: 0.5, roughness: 0.45 });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.35, 2.2, 3.0) });

  const gun = buildLaserCarbineMesh(darkMetal, armorMat, cyanGlow);
  // Camera looks along -Z, while carbine mesh points along +Z: flip it 180 deg around Y
  gun.rotation.y = Math.PI;
  root.add(gun);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.03, -0.68);
  root.add(muzzle);

  return { root, gun, muzzle };
}
