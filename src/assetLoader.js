import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * AAA .glb Asset Loader:
 * Automatically loads `public/models/warden_tank.glb` (and optionally `eva_suit.glb`)
 * while preserving physics, hover glow, jump-jet flames, cameras, and cannon muzzle points.
 */
const gltf = new GLTFLoader();

async function loadGLB(url, targetSize, axis = 'z', rotY = 0) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) return null;
    const buf = await res.arrayBuffer();
    const loaded = await gltf.parseAsync(buf, '');
    const model = loaded.scene;
    if (rotY) model.rotation.y = rotY;
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const dim = axis === 'y' ? size.y : size.z;
    if (dim > 0.001) model.scale.setScalar(targetSize / dim);
    model.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(model);
    const center = box2.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -box2.min.y, -center.z);

    model.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        if (n.material) {
          if ('envMapIntensity' in n.material) n.material.envMapIntensity = 1.15;
          if ('roughness' in n.material) n.material.roughness = Math.max(0.32, n.material.roughness);
        }
      }
    });
    return model;
  } catch (err) {
    console.warn('[assetLoader] Failed to load', url, err);
    return null;
  }
}

export async function loadOptionalModels({ tank, suit }) {
  const tankGlb = await loadGLB('./models/warden_tank.glb', 10.6, 'z', 0);
  if (tankGlb) {
    // Hide all procedural hull meshes while keeping lights, flames, and cannon muzzle trackers intact
    tank.body.children.forEach((c) => {
      if (c !== tank.underLight && !tank.flames.includes(c) && !tank.boostFlames.includes(c)) {
        c.visible = false;
      }
    });
    tank.hasGlb = true;
    tank.glbModel = tankGlb;
    // Align 1st-person camera so the real .glb twin cannons frame left/right outside the 3D cockpit
    tank.camOffset.set(0, 2.85, 0.35);
    // Align muzzle trackers directly with the .glb twin side-mounted rail cannon barrels
    tank.cannonL.pivot.position.set(3.35, 2.05, 0.2);
    tank.cannonR.pivot.position.set(-3.35, 2.05, 0.2);
    tank.body.add(tankGlb);
  }

  const suitGlb = await loadGLB('./models/eva_suit.glb', 1.85, 'y', 0);
  if (suitGlb) {
    suit.root.children.forEach((c) => (c.visible = false));
    suit.hasGlb = true;
    suit.glbModel = suitGlb;
    suit.root.add(suitGlb);
  }
}
