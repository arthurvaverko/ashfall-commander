import * as THREE from 'three';
import { makePanelTexture, mesh, glowColor } from './models.js';

function beveledBox(w, h, d, bevel = 0.015) {
  const s = new THREE.Shape();
  const hw = w / 2 - bevel, hh = h / 2 - bevel;
  s.moveTo(-hw, -hh); s.lineTo(hw, -hh); s.lineTo(hw, hh); s.lineTo(-hw, hh); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.005, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

/**
 * Halo / Spartan-inspired EVA Mk-IV Battle Space Suit (high-poly 3rd-person character mesh)
 * plus an upgraded AAA 1st-person Pulse Laser Carbine viewmodel with Red Dot Reflex Sight.
 */
export function buildSuit() {
  const root = new THREE.Group();
  const tex = makePanelTexture([74, 90, 82], '#d98a1a');
  const armorMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.45, metalness: 0.58, roughness: 0.36 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x38424a, metalness: 0.72, roughness: 0.34 });
  const undersuitMat = new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.3, roughness: 0.72 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x20252e, metalness: 0.88, roughness: 0.28 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xe8a428, metalness: 0.98, roughness: 0.08,
    emissive: glowColor(0.65, 0.38, 0.05), emissiveIntensity: 0.9,
  });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.35, 2.1, 3.0) });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe87a1e, metalness: 0.35, roughness: 0.42 });

  // --- Pelvis / Tactical Belt
  const hips = new THREE.Group();
  hips.position.y = 0.98;
  root.add(hips);
  hips.add(mesh(beveledBox(0.42, 0.18, 0.27, 0.025), undersuitMat, 0, 0, 0));
  hips.add(mesh(beveledBox(0.47, 0.13, 0.31, 0.02), armorMat, 0, 0.04, 0));
  // Tactical belt pouches
  for (const s of [-1, 1]) {
    hips.add(mesh(beveledBox(0.11, 0.12, 0.09, 0.015), plateMat, s * 0.18, 0.03, 0.17, false));
    hips.add(mesh(beveledBox(0.08, 0.13, 0.13, 0.015), plateMat, s * 0.25, 0.02, 0.0, false));
  }

  // --- Sculpted Spartan Torso & Chest Cuirass
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);
  torso.add(mesh(new THREE.CapsuleGeometry(0.19, 0.26, 8, 20), undersuitMat, 0, 0.25, 0));
  // Segmented abdominal armor plates
  for (let i = 0; i < 2; i++) {
    torso.add(mesh(beveledBox(0.36 - i * 0.03, 0.09, 0.28, 0.018), plateMat, 0, 0.1 + i * 0.095, 0.02));
  }
  // Angled heavy pectoral armor cuirass
  torso.add(mesh(beveledBox(0.54, 0.32, 0.35, 0.035), armorMat, 0, 0.34, 0.02));
  for (const s of [-1, 1]) {
    const pec = mesh(beveledBox(0.22, 0.22, 0.1, 0.02), armorMat, s * 0.14, 0.36, 0.16);
    pec.rotation.y = -s * 0.22; pec.rotation.x = -0.14;
    torso.add(pec);
  }
  // Sternum core & glowing telemetry bar
  torso.add(mesh(beveledBox(0.18, 0.18, 0.08, 0.015), darkMetal, 0, 0.36, 0.19, false));
  torso.add(mesh(new THREE.BoxGeometry(0.12, 0.04, 0.03), cyanGlow, 0, 0.37, 0.23, false));
  // Armored collar gorget
  torso.add(mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.13, 20), plateMat, 0, 0.52, 0));

  // --- High-Detail Dual-Nozzle EVA Jump-Pack & O2 Canisters
  const pack = new THREE.Group();
  pack.position.set(0, 0.32, -0.22);
  torso.add(pack);
  pack.add(mesh(beveledBox(0.4, 0.46, 0.22, 0.03), armorMat, 0, 0, 0));
  pack.add(mesh(beveledBox(0.18, 0.28, 0.08, 0.015), darkMetal, 0, 0.04, -0.1, false));
  pack.add(mesh(new THREE.BoxGeometry(0.055, 0.24, 0.03), cyanGlow, 0, 0.04, -0.14, false));
  const flames = [];
  for (const s of [-1, 1]) {
    // O2 pressure tank cylinders flanking the pack
    pack.add(mesh(new THREE.CapsuleGeometry(0.055, 0.26, 8, 16), plateMat, s * 0.21, 0.04, -0.02));
    // Angled thruster bells
    const noz = mesh(new THREE.CylinderGeometry(0.07, 0.105, 0.24, 20), darkMetal, s * 0.13, -0.22, -0.02);
    noz.rotation.z = s * 0.1; pack.add(noz);
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 1.05, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: glowColor(0.8, 1.85, 3.1), transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    fl.geometry.rotateX(Math.PI); fl.geometry.translate(0, -0.52, 0);
    fl.position.set(s * 0.13, -0.34, -0.02); fl.visible = false;
    pack.add(fl); flames.push(fl);
  }

  // --- Sculpted Spartan / MJOLNIR Helmet
  const head = new THREE.Group();
  head.position.set(0, 0.65, 0.01);
  torso.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.168, 28, 20), armorMat, 0, 0.04, 0));
  // Helmet crest + brow sun-visor brim
  head.add(mesh(beveledBox(0.11, 0.07, 0.31, 0.018), armorMat, 0, 0.175, -0.01));
  head.add(mesh(beveledBox(0.27, 0.045, 0.15, 0.012), armorMat, 0, 0.145, 0.125, false));
  // Angled cheek guards & recessed respirator chin
  head.add(mesh(beveledBox(0.24, 0.11, 0.22, 0.02), darkMetal, 0, -0.065, 0.055));
  for (const s of [-1, 1]) {
    const chk = mesh(beveledBox(0.07, 0.12, 0.18, 0.015), armorMat, s * 0.13, -0.03, 0.06);
    chk.rotation.y = s * 0.25; head.add(chk);
  }
  // Curved reflective gold visor
  const visor = mesh(new THREE.SphereGeometry(0.156, 24, 16, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.28, Math.PI * 0.42), visorMat, 0, 0.05, 0.046, false);
  visor.rotation.y = Math.PI / 2;
  head.add(visor);
  // Tactical comm module + micro headlamp
  head.add(mesh(beveledBox(0.055, 0.065, 0.12, 0.01), darkMetal, 0.175, 0.05, 0.02, false));
  head.add(mesh(new THREE.SphereGeometry(0.018, 10, 10), cyanGlow, 0.175, 0.05, 0.085, false));

  // --- Sculpted Arms (curved pauldrons, armored forearms, gauntlets)
  const armL = new THREE.Group(); armL.position.set(0.33, 0.44, 0); torso.add(armL);
  const armR = new THREE.Group(); armR.position.set(-0.33, 0.44, 0); torso.add(armR);
  for (const [arm, s] of [[armL, 1], [armR, -1]]) {
    // Sculpted pauldron
    const pauld = mesh(beveledBox(0.19, 0.22, 0.26, 0.03), armorMat, s * 0.04, 0.02, 0);
    pauld.rotation.z = -s * 0.18; arm.add(pauld);
    arm.add(mesh(new THREE.BoxGeometry(0.2, 0.045, 0.24), accentMat, s * 0.05, 0.05, 0, false));
    // Upper arm + elbow + forearm gauntlet
    arm.add(mesh(new THREE.CapsuleGeometry(0.062, 0.22, 8, 14), undersuitMat, s * 0.03, -0.18, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.072, 14, 12), plateMat, s * 0.03, -0.3, 0));
    arm.add(mesh(beveledBox(0.135, 0.28, 0.15, 0.022), armorMat, s * 0.03, -0.44, 0.06));
  }

  // Right hand holds Pulse Laser Carbine
  const gunPivot = new THREE.Group();
  gunPivot.position.set(-0.24, 0.3, 0.22);
  torso.add(gunPivot);
  const carbine3p = buildLaserCarbineMesh(darkMetal, armorMat, plateMat, cyanGlow);
  carbine3p.scale.setScalar(0.88);
  gunPivot.add(carbine3p);
  const muzzle3p = new THREE.Object3D();
  muzzle3p.position.set(0, 0.04, 0.68);
  gunPivot.add(muzzle3p);

  // --- Articulated Armored Legs (thigh plates, knee guards, shin greaves, mag-boots)
  const legL = new THREE.Group(); legL.position.set(0.135, 0, 0); hips.add(legL);
  const legR = new THREE.Group(); legR.position.set(-0.135, 0, 0); hips.add(legR);
  for (const leg of [legL, legR]) {
    leg.add(mesh(beveledBox(0.185, 0.4, 0.21, 0.028), armorMat, 0, -0.22, 0));
    leg.add(mesh(beveledBox(0.155, 0.145, 0.13, 0.022), plateMat, 0, -0.44, 0.075)); // knee guard
    leg.add(mesh(beveledBox(0.175, 0.42, 0.2, 0.025), armorMat, 0, -0.68, -0.01));
    leg.add(mesh(beveledBox(0.19, 0.14, 0.32, 0.024), darkMetal, 0, -0.91, 0.06)); // armored boot
  }

  return { root, hips, torso, head, armL, armR, legL, legR, gunPivot, muzzle3p, flames };
}

function buildLaserCarbineMesh(darkMetal, armorMat, plateMat, cyanGlow) {
  const g = new THREE.Group();
  const redDotMat = new THREE.MeshBasicMaterial({ color: glowColor(3.6, 0.25, 0.2) });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x0a2230, transparent: true, opacity: 0.24, side: THREE.DoubleSide });

  // Sculpted upper & lower receiver + stock
  g.add(mesh(beveledBox(0.088, 0.14, 0.58, 0.012), darkMetal, 0, 0, 0.12, false));
  g.add(mesh(beveledBox(0.098, 0.085, 0.4, 0.012), armorMat, 0, 0.042, 0.21, false));
  g.add(mesh(beveledBox(0.072, 0.135, 0.24, 0.012), plateMat, 0, -0.02, -0.23, false));
  // Ergonomic grip + plasma battery cell
  const grip = mesh(beveledBox(0.056, 0.145, 0.072, 0.01), darkMetal, 0, -0.11, -0.04, false);
  grip.rotation.x = -0.25; g.add(grip);
  g.add(mesh(beveledBox(0.068, 0.125, 0.095, 0.01), plateMat, 0, -0.1, 0.18, false));
  // Fluted emitter barrel + muzzle shroud + twin plasma rails
  const barrel = mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.36, 20), darkMetal, 0, 0.03, 0.54, false);
  barrel.rotation.x = Math.PI / 2; g.add(barrel);
  for (let r = 0; r < 3; r++) {
    g.add(mesh(new THREE.TorusGeometry(0.032, 0.006, 8, 16), plateMat, 0, 0.03, 0.45 + r * 0.08, false));
  }
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.016, 0.022, 0.36), cyanGlow, s * 0.054, 0.035, 0.28, false));
  }
  // Sculpted Red Dot Reflex Sight housing on top picatinny rail
  g.add(mesh(beveledBox(0.068, 0.024, 0.16, 0.004), darkMetal, 0, 0.095, 0.06, false));
  g.add(mesh(beveledBox(0.012, 0.068, 0.092, 0.003), darkMetal, -0.033, 0.135, 0.06, false));
  g.add(mesh(beveledBox(0.012, 0.068, 0.092, 0.003), darkMetal, 0.033, 0.135, 0.06, false));
  g.add(mesh(beveledBox(0.078, 0.012, 0.092, 0.003), darkMetal, 0, 0.169, 0.06, false));
  // Sight glass & fine holographic red dot
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.054), lensMat);
  lens.position.set(0, 0.135, 0.06); g.add(lens);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 10, 10), redDotMat);
  dot.position.set(0, 0.135, 0.06); g.add(dot);

  return g;
}

function extrudeSideProfile(pts, thickness, bevel = 0.01, segs = 4) {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 16,
  });
  // Extrude along X (thickness centered at 0), profile in Z-Y plane
  g.translate(0, 0, -thickness / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function chamferedOctagonGeo(w, h, depth, cut = 0.028, bevel = 0.008) {
  const hw = w / 2, hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + cut, -hh);
  s.lineTo(hw - cut, -hh);
  s.lineTo(hw, -hh + cut);
  s.lineTo(hw, hh - cut);
  s.lineTo(hw - cut, hh);
  s.lineTo(-hw + cut, hh);
  s.lineTo(-hw, hh - cut);
  s.lineTo(-hw, -hh + cut);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

/**
 * Dedicated 1st-person Halo-inspired Pulse Battle Rifle viewmodel:
 * High-polygon sculpted sci-fi silhouette (no side stick) + swept octagonal Halo-style
 * armored digital infrared/thermal visor showing live magnified IR terrain & enemy heat signatures.
 */
export function buildViewmodel() {
  const root = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x181d25, metalness: 0.9, roughness: 0.25 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262e39, metalness: 0.88, roughness: 0.28 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x3b4844, metalness: 0.62, roughness: 0.36 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x62707e, metalness: 0.85, roughness: 0.24 });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.18, 0.82, 1.18) });
  const amberLed = new THREE.MeshBasicMaterial({ color: glowColor(1.15, 0.62, 0.15) });
  const redLed = new THREE.MeshBasicMaterial({ color: glowColor(1.35, 0.18, 0.14) });

  const gun = new THREE.Group();
  gun.rotation.y = Math.PI; // camera looks along -Z, rifle points along +Z
  root.add(gun);

  // --- 1. High-Poly Sculpted Halo BR55/MA5-Style Receiver & Stock (extruded side profile)
  const mainBody = mesh(extrudeSideProfile([
    [-0.36, -0.07], [-0.14, -0.055], [-0.08, -0.105], [0.18, -0.095],
    [0.36, -0.04], [0.46, 0.015], [0.44, 0.078], [0.22, 0.098],
    [-0.10, 0.092], [-0.24, 0.062], [-0.36, 0.048],
  ], 0.076, 0.014, 4), darkMetal, 0, 0, 0, false);
  gun.add(mainBody);

  // Sculpted upper composite armor shroud (swept Halo silhouette)
  const upperShroud = mesh(extrudeSideProfile([
    [-0.22, 0.045], [0.42, 0.045], [0.49, 0.018], [0.45, 0.078],
    [0.24, 0.105], [-0.06, 0.102], [-0.20, 0.074],
  ], 0.086, 0.012, 4), armorMat, 0, 0.005, 0, false);
  gun.add(upperShroud);

  // Sculpted side armor cheek plates + recessed plasma heat vents
  for (const s of [-1, 1]) {
    const cheek = mesh(beveledBox(0.022, 0.068, 0.36, 0.006), gunMetal, s * 0.05, 0.02, 0.16, false);
    gun.add(cheek);
    // Glowing recessed plasma rail strips (sleek, subtle)
    gun.add(mesh(new THREE.BoxGeometry(0.008, 0.012, 0.28), cyanGlow, s * 0.062, 0.036, 0.22, false));
    // Side heat-sink louvers
    for (let k = 0; k < 5; k++) {
      gun.add(mesh(new THREE.BoxGeometry(0.01, 0.026, 0.012), trimMat, s * 0.058, -0.006, 0.18 + k * 0.042, false));
    }
  }

  // Sculpted fluted twin-tier laser barrel + cooling shroud + Halo-style muzzle compensator
  const barrel = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.36, 32), gunMetal, 0, 0.038, 0.56, false);
  barrel.rotation.x = Math.PI / 2; gun.add(barrel);
  const underTube = mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.3, 24), darkMetal, 0, -0.005, 0.5, false);
  underTube.rotation.x = Math.PI / 2; gun.add(underTube);
  for (let r = 0; r < 5; r++) {
    gun.add(mesh(new THREE.TorusGeometry(0.029, 0.0045, 10, 24), trimMat, 0, 0.038, 0.44 + r * 0.055, false));
  }
  const muzzleBrake = mesh(chamferedOctagonGeo(0.056, 0.056, 0.08, 0.014, 0.004), darkMetal, 0, 0.038, 0.72, false);
  gun.add(muzzleBrake);

  // --- 2. Halo-Style Sculpted Octagonal Digital Infrared Visor (chamfered, swept armor wings!)
  const visorMount = new THREE.Group();
  visorMount.position.set(-0.015, 0.168, -0.01);
  visorMount.rotation.y = 0.07;
  gun.add(visorMount);

  // Sleek twin angled mount struts (replaces blocky pedestal)
  for (const s of [-1, 1]) {
    const st = mesh(beveledBox(0.016, 0.065, 0.095, 0.004), gunMetal, s * 0.032, -0.068, 0.01, false);
    st.rotation.z = -s * 0.18;
    visorMount.add(st);
  }

  // Sculpted Chamfered Octagonal Outer Bezel Housing (Halo optic silhouette!)
  const sw = 0.186, sh = 0.146, sd = 0.052;
  const housing = mesh(chamferedOctagonGeo(sw + 0.034, sh + 0.032, sd, 0.034, 0.008), darkMetal, 0, 0.02, 0.014, false);
  visorMount.add(housing);

  // Swept armored side-wings & curved brow hood flanking the octagonal visor
  for (const s of [-1, 1]) {
    const wing = mesh(beveledBox(0.022, 0.082, 0.072, 0.005), armorMat, s * (sw / 2 + 0.024), 0.02, 0.008, false);
    wing.rotation.z = -s * 0.12;
    visorMount.add(wing);
    visorMount.add(mesh(new THREE.BoxGeometry(0.006, 0.032, 0.008), cyanGlow, s * (sw / 2 + 0.026), 0.02, -0.029, false));
  }
  const hood = mesh(chamferedOctagonGeo(sw + 0.02, 0.02, 0.072, 0.008, 0.004), gunMetal, 0, sh / 2 + 0.034, -0.004, false);
  visorMount.add(hood);
  // Subtle micro telemetry LEDs on lower bezel
  visorMount.add(mesh(new THREE.BoxGeometry(0.016, 0.005, 0.006), redLed, -0.042, -sh / 2 + 0.004, -0.021, false));
  visorMount.add(mesh(new THREE.BoxGeometry(0.024, 0.005, 0.006), amberLed, -0.015, -sh / 2 + 0.004, -0.021, false));
  visorMount.add(mesh(new THREE.BoxGeometry(0.016, 0.005, 0.006), cyanGlow, 0.015, -sh / 2 + 0.004, -0.021, false));

  // Chamfered Halo-Style Digital Infrared / Thermal Screen Shader
  const heatArr = Array.from({ length: 8 }, () => new THREE.Vector4(-10, -10, 0, 0));
  const visorMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      tScope: { value: null },
      uTime: { value: 0 },
      uHeat: { value: heatArr },
      uHeatCount: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D tScope;
      uniform float uTime;
      uniform vec4 uHeat[8];
      uniform int uHeatCount;
      varying vec2 vUv;

      vec3 thermalPalette(float t) {
        t = clamp(t, 0.0, 1.0);
        vec3 c0 = vec3(0.02, 0.05, 0.18);
        vec3 c1 = vec3(0.16, 0.06, 0.36);
        vec3 c2 = vec3(0.68, 0.14, 0.22);
        vec3 c3 = vec3(0.98, 0.58, 0.10);
        vec3 c4 = vec3(1.00, 0.98, 0.85);
        if (t < 0.25) return mix(c0, c1, t / 0.25);
        if (t < 0.52) return mix(c1, c2, (t - 0.25) / 0.27);
        if (t < 0.80) return mix(c2, c3, (t - 0.52) / 0.28);
        return mix(c3, c4, (t - 0.80) / 0.20);
      }

      void main() {
        vec2 uv = vUv;
        vec2 c = uv - 0.5;

        // Chamfered Halo octagonal glass mask (clips corners cleanly!)
        float oct = abs(c.x) + abs(c.y);
        float box = max(abs(c.x), abs(c.y));
        if (oct > 0.80 || box > 0.495) discard;

        vec3 src = texture2D(tScope, uv).rgb;
        float lum = dot(src, vec3(0.299, 0.587, 0.114));
        float heat = clamp(pow(lum * 1.45, 0.78), 0.0, 1.0);

        vec2 px = vec2(1.0 / 256.0);
        float lR = dot(texture2D(tScope, uv + vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
        float lU = dot(texture2D(tScope, uv + vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
        float edge = clamp((abs(lum - lR) + abs(lum - lU)) * 3.8, 0.0, 0.35);

        vec3 col = thermalPalette(heat * 0.72 + edge * 0.45);

        // Enemy & target thermal heat signatures
        for (int i = 0; i < 8; i++) {
          if (i >= uHeatCount) break;
          vec4 h = uHeat[i];
          float d = length(uv - h.xy) / max(0.015, h.z);
          if (d < 2.2) {
            float core = exp(-d * d * 2.2) * h.w;
            float halo = exp(-d * 1.8) * 0.55 * h.w;
            col = mix(col, thermalPalette(0.65 + core * 0.55), clamp(halo + core, 0.0, 1.0));
            col += vec3(1.0, 0.92, 0.7) * core * 0.85;
            vec2 ad = abs(uv - h.xy);
            float boxR = h.z * 1.35;
            if (max(ad.x, ad.y) < boxR && max(ad.x, ad.y) > boxR - 0.008 && min(ad.x, ad.y) > boxR * 0.45) {
              col = vec3(1.0, 0.25, 0.15);
            }
          }
        }

        // Digital scanlines & subtle refresh sweep
        float scan = 0.92 + 0.08 * sin(uv.y * 240.0 + uTime * 4.0);
        float sweep = 1.0 + 0.08 * exp(-pow(fract(uv.y - uTime * 0.22) - 0.5, 2.0) * 90.0);
        col *= scan * sweep;

        // Halo-style holographic circular range ring + crosshairs + red dot
        float r = length(c);
        if (abs(r - 0.18) < 0.004 && (abs(c.x) > 0.05 && abs(c.y) > 0.05)) {
          col = mix(col, vec3(0.35, 0.95, 1.0), 0.75);
        }
        if ((abs(c.x) < 0.003 && abs(c.y) > 0.03 && abs(c.y) < 0.13) ||
            (abs(c.y) < 0.003 && abs(c.x) > 0.03 && abs(c.x) < 0.13)) {
          col = mix(col, vec3(0.4, 1.0, 0.8), 0.8);
        }
        if (r < 0.015) col = mix(col, vec3(1.0, 0.2, 0.12), smoothstep(0.015, 0.004, r));

        // Glowing cyan octagonal inner bezel outline
        if (oct > 0.785 || box > 0.482) {
          col = mix(col, vec3(0.35, 0.92, 1.0), 0.85);
        }

        // Subtle curved glass highlight reflection across upper-left corner
        float gloss = smoothstep(0.38, 0.0, length(c - vec2(-0.24, 0.24))) * 0.12;
        col += vec3(0.55, 0.85, 1.0) * gloss;

        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), visorMat);
  screen.position.set(0, 0.02, -0.022);
  screen.rotation.y = Math.PI;
  visorMount.add(screen);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.038, -0.78);
  root.add(muzzle);

  return { root, gun, muzzle, visorMat, heatArr };
}
