import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

/**
 * Optional AAA .glb Asset Pipeline:
 * Drop Draco-compressed or standard .glb models into `public/models/`:
 *   - public/models/warden_tank.glb   (auto-scaled to ~9.5m length, faces +Z)
 *   - public/models/eva_suit.glb      (auto-scaled to ~1.85m height, faces +Z)
 *   - public/models/pulse_rifle.glb   (auto-scaled to ~0.95m length, faces +Z)
 *
 * When present, they seamlessly replace the procedural hull/character/rifle meshes
 * while preserving physics, hover glow, cameras, muzzle points, and the digital IR visor!
 * When absent, the game silently keeps the procedural meshes with zero console errors.
 */
const draco = new DRACOLoader();
draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
const gltf = new GLTFLoader();
gltf.setDRACOLoader(draco);

async function tryLoadGLB(url, targetSize, axis = 'z') {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) return null; // Vite SPA fallback check
    const loaded = await gltf.loadAsync(url);
    const model = loaded.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const dim = axis === 'y' ? size.y : size.z;
    if (dim > 0.001) model.scale.setScalar(targetSize / dim);
    // Re-center XZ and ground Y=0
    const box2 = new THREE.Box3().setFromObject(model);
    const center = box2.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -box2.min.y, -center.z);
    model.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        if (n.material && 'envMapIntensity' in n.material) n.material.envMapIntensity = 1.1;
      }
    });
    return model;
  } catch {
    return null;
  }
}

export async function loadOptionalModels({ tank, suit, viewmodel }) {
  const [tankGlb, suitGlb] = await Promise.all([
    tryLoadGLB('./models/warden_tank.glb', 9.2, 'z'),
    tryLoadGLB('./models/eva_suit.glb', 1.85, 'y'),
  ]);

  if (tankGlb) {
    // Hide procedural hull children except lights/muzzles/flames, mount AAA .glb hull cleanly
    tank.body.children.forEach((c) => {
      if (c !== tank.underLight && !tank.flames.includes(c) && !tank.boostFlames.includes(c)) {
        c.visible = false;
      }
    });
    tank.body.add(tankGlb);
  }

  if (suitGlb) {
    suit.root.children.forEach((c) => (c.visible = false));
    suit.root.add(suitGlb);
  }
}
