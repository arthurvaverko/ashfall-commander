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

/**
 * Dedicated 1st-person weapon viewmodel inspired by Battlezone 1 (BZ1):
 * Held on the right side with a larger, armored digital infrared/thermal visor display
 * showing live magnified terrain in IR false-color + bright enemy heat signatures.
 */
export function buildViewmodel() {
  const root = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1f27, metalness: 0.88, roughness: 0.28 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x3b4542, metalness: 0.62, roughness: 0.38 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, metalness: 0.78, roughness: 0.32 });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.35, 1.9, 2.7) });
  const redLed = new THREE.MeshBasicMaterial({ color: glowColor(3.2, 0.25, 0.2) });

  // Build carbine body (without the tiny old reflex box, we mount the large BZ1 digital visor instead)
  const gun = new THREE.Group();
  gun.rotation.y = Math.PI; // camera looks along -Z, carbine points along +Z
  root.add(gun);

  // Heavy sculpted receiver & barrel assembly
  gun.add(mesh(beveledBox(0.1, 0.145, 0.62, 0.014), darkMetal, 0, 0, 0.1, false));
  gun.add(mesh(beveledBox(0.11, 0.088, 0.44, 0.014), armorMat, 0, 0.045, 0.2, false));
  gun.add(mesh(beveledBox(0.082, 0.14, 0.28, 0.014), plateMat, 0, -0.02, -0.26, false));
  // BZ1-inspired horizontal left stabilizer / charging handle bar
  const handleBar = mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 12), darkMetal, 0.14, 0.01, 0.02, false);
  handleBar.rotation.z = Math.PI / 2; gun.add(handleBar);
  gun.add(mesh(new THREE.SphereGeometry(0.022, 12, 10), plateMat, 0.25, 0.01, 0.02, false));
  // Fluted laser barrel with vented thermal shroud (glowing crimson/cyan core vents)
  const barrel = mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.44, 24), darkMetal, 0, 0.032, 0.56, false);
  barrel.rotation.x = Math.PI / 2; gun.add(barrel);
  for (let r = 0; r < 4; r++) {
    gun.add(mesh(new THREE.TorusGeometry(0.038, 0.007, 10, 20), plateMat, 0, 0.032, 0.44 + r * 0.085, false));
  }
  for (const s of [-1, 1]) {
    gun.add(mesh(new THREE.BoxGeometry(0.018, 0.024, 0.38), cyanGlow, s * 0.06, 0.035, 0.28, false));
  }

  // --- Large BZ1-Inspired Armored Digital Infrared Visor Mount
  const visorMount = new THREE.Group();
  visorMount.position.set(-0.02, 0.155, -0.02); // sits prominently above/slightly right on receiver
  visorMount.rotation.y = 0.08;                // angled subtly toward pilot's eye
  gun.add(visorMount);

  // Pedestal riser
  visorMount.add(mesh(beveledBox(0.042, 0.055, 0.065, 0.006), darkMetal, 0, -0.075, 0, false));
  // Outer armored rectangular housing bezel (large & readable!)
  const sw = 0.175, sh = 0.148, sd = 0.055;
  visorMount.add(mesh(beveledBox(sw + 0.032, sh + 0.032, sd, 0.008), darkMetal, 0, 0.02, 0.015, false));
  // Top visor sun-hood & status LEDs
  visorMount.add(mesh(beveledBox(sw + 0.034, 0.016, 0.07, 0.004), plateMat, 0, sh / 2 + 0.032, -0.005, false));
  visorMount.add(mesh(new THREE.BoxGeometry(0.016, 0.006, 0.008), redLed, -sw / 2 + 0.01, -sh / 2 + 0.005, -0.016, false));
  visorMount.add(mesh(new THREE.BoxGeometry(0.016, 0.006, 0.008), cyanGlow, -sw / 2 + 0.032, -sh / 2 + 0.005, -0.016, false));

  // Digital Infrared / Thermal Screen Shader
  const heatArr = Array.from({ length: 8 }, () => new THREE.Vector4(-10, -10, 0, 0));
  const visorMat = new THREE.ShaderMaterial({
    uniforms: {
      tScope: { value: null },
      uTime: { value: 0 },
      uHeat: { value: heatArr },     // xy = UV on scope, z = radius, w = intensity (1=hostile, 0.5=crate)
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

      // FLIR / Infrared thermal palette: cold deep blue/violet -> IR crimson -> hot amber -> white-hot
      vec3 thermalPalette(float t) {
        t = clamp(t, 0.0, 1.0);
        vec3 c0 = vec3(0.03, 0.05, 0.18);   // cold shadow / sky
        vec3 c1 = vec3(0.18, 0.06, 0.38);   // cool terrain
        vec3 c2 = vec3(0.68, 0.14, 0.22);   // warm slopes
        vec3 c3 = vec3(0.98, 0.58, 0.10);   // sunlit ridge / heat
        vec3 c4 = vec3(1.00, 0.98, 0.85);   // white-hot signature
        if (t < 0.25) return mix(c0, c1, t / 0.25);
        if (t < 0.52) return mix(c1, c2, (t - 0.25) / 0.27);
        if (t < 0.80) return mix(c2, c3, (t - 0.52) / 0.28);
        return mix(c3, c4, (t - 0.80) / 0.20);
      }

      void main() {
        vec2 uv = vUv;
        vec3 src = texture2D(tScope, uv).rgb;
        float lum = dot(src, vec3(0.299, 0.587, 0.114));
        // Boost contrast so lunar terrain topography pops cleanly in IR
        float heat = clamp(pow(lum * 1.45, 0.78), 0.0, 1.0);

        // Edge-enhance terrain silhouettes for crisp digital visor look
        vec2 px = vec2(1.0 / 256.0);
        float lR = dot(texture2D(tScope, uv + vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
        float lU = dot(texture2D(tScope, uv + vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
        float edge = clamp((abs(lum - lR) + abs(lum - lU)) * 3.8, 0.0, 0.35);

        vec3 col = thermalPalette(heat * 0.72 + edge * 0.45);

        // Inject blazing thermal heat signatures for hostile enemies / drones / targets!
        for (int i = 0; i < 8; i++) {
          if (i >= uHeatCount) break;
          vec4 h = uHeat[i];
          float d = length(uv - h.xy) / max(0.015, h.z);
          if (d < 2.2) {
            float core = exp(-d * d * 2.2) * h.w;
            float halo = exp(-d * 1.8) * 0.55 * h.w;
            col = mix(col, thermalPalette(0.65 + core * 0.55), clamp(halo + core, 0.0, 1.0));
            col += vec3(1.0, 0.92, 0.7) * core * 0.85;
            // Subtle thermal lock box around hot enemy signatures
            vec2 ad = abs(uv - h.xy);
            float boxR = h.z * 1.35;
            if (max(ad.x, ad.y) < boxR && max(ad.x, ad.y) > boxR - 0.008 && min(ad.x, ad.y) > boxR * 0.45) {
              col = vec3(1.0, 0.25, 0.15);
            }
          }
        }

        // Digital scanlines & subtle rolling refresh bar
        float scan = 0.91 + 0.09 * sin(uv.y * 240.0 + uTime * 4.0);
        float sweep = 1.0 + 0.08 * exp(-pow(fract(uv.y - uTime * 0.22) - 0.5, 2.0) * 90.0);
        col *= scan * sweep;

        // Digital crosshair + glowing red dot center
        vec2 c = uv - 0.5;
        float r = length(c);
        if ((abs(c.x) < 0.003 && abs(c.y) > 0.03 && abs(c.y) < 0.14) ||
            (abs(c.y) < 0.003 && abs(c.x) > 0.03 && abs(c.x) < 0.14)) {
          col = mix(col, vec3(0.4, 1.0, 0.75), 0.75);
        }
        if (r < 0.016) col = mix(col, vec3(1.0, 0.2, 0.12), smoothstep(0.016, 0.004, r));

        // Inner digital border vignette
        float vig = smoothstep(0.54, 0.34, max(abs(c.x), abs(c.y)));
        col *= 0.45 + 0.55 * vig;

        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  // Note: gun is rotated Y by PI, so facing the camera (-Z in viewmodel space) is -Z in gun local space!
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), visorMat);
  screen.position.set(0, 0.02, -sd / 2 + 0.013);
  screen.rotation.y = Math.PI;
  visorMount.add(screen);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.032, -0.78);
  root.add(muzzle);

  return { root, gun, muzzle, visorMat, heatArr };
}
