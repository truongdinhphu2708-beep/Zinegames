import * as THREE from 'three';
import { PackageModelKind } from '../../types';
import { AssetManager } from '../AssetManager';

/**
 * Builds 8 distinct realistic composite 3D package models with ground pivot at y = 0.
 */
export function buildPackageModel(
  kind: PackageModelKind,
  assets: AssetManager,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  group.name = `package_${kind}`;

  const cardboardMat = assets.getOrCreateMaterial('pkg_cardboard', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.cardboardAlbedo,
      roughness: 0.84,
      metalness: 0.02,
    });
    m.userData.shared = true;
    return m;
  });

  const woodCrateMat = assets.getOrCreateMaterial('pkg_wood_crate', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.woodCrateAlbedo,
      roughness: 0.88,
      metalness: 0.02,
    });
    m.userData.shared = true;
    return m;
  });

  const thermalRedMat = assets.getOrCreateMaterial('pkg_thermal_red', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.56,
      metalness: 0.05,
    });
    m.userData.shared = true;
    return m;
  });

  const darkTrimMat = assets.getOrCreateMaterial('pkg_dark_trim', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.12,
    });
    m.userData.shared = true;
    return m;
  });

  const tapeMat = assets.getOrCreateMaterial('pkg_tape', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.35,
      metalness: 0.05,
    });
    m.userData.shared = true;
    return m;
  });

  switch (kind) {
    case 'food_box': {
      // Layered bento/pizza delivery stack with insulated strap
      const bottomBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.42), cardboardMat);
      bottomBox.position.y = 0.05;
      const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.4), cardboardMat);
      topBox.position.set(0, 0.145, 0);
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.24), thermalRedMat);
      label.position.set(0, 0.195, 0);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.19, 0.045), darkTrimMat);
      strap.position.y = 0.098;
      group.add(bottomBox, topBox, label, strap);
      break;
    }

    case 'delivery_bag': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.3), thermalRedMat);
      body.position.y = 0.18;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.32), darkTrimMat);
      lid.position.y = 0.365;
      const reflector = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.03, 0.31),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xca8a04,
          emissiveIntensity: 0.25,
          roughness: 0.3,
        })
      );
      reflector.position.y = 0.26;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 16, Math.PI), darkTrimMat);
      handle.position.set(0, 0.39, 0);
      group.add(body, lid, reflector, handle);
      break;
    }

    case 'crate': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.44), woodCrateMat);
      box.position.y = 0.19;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.46), woodCrateMat);
      cap.position.y = 0.39;
      const fragTag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.015), thermalRedMat);
      fragTag.position.set(0, 0.2, 0.226);
      group.add(box, cap, fragTag);
      break;
    }

    case 'gift_box': {
      const giftMat = new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        roughness: 0.42,
        metalness: 0.15,
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.28,
        metalness: 0.65,
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.36), giftMat);
      box.position.y = 0.14;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.06, 0.39), giftMat);
      lid.position.y = 0.29;
      const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.055), ribbonMat);
      ribA.position.y = 0.165;
      const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.4), ribbonMat);
      ribB.position.y = 0.165;
      const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.055, 0.015, 24, 6), ribbonMat);
      bow.position.y = 0.35;
      group.add(box, lid, ribA, ribB, bow);
      break;
    }

    case 'drinks': {
      const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.22), cardboardMat);
      carrier.position.y = 0.06;
      const cupMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
      });
      const lidMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.3,
      });
      const strawMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 });
      const offsets: [number, number][] = [
        [-0.08, -0.04],
        [0.08, -0.04],
        [-0.08, 0.05],
        [0.08, 0.05],
      ];
      group.add(carrier);
      for (const [cx, cz] of offsets) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.16, 12), cupMat);
        cup.position.set(cx, 0.16, cz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), lidMat);
        cap.position.set(cx, 0.245, cz);
        const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 6), strawMat);
        straw.position.set(cx + 0.012, 0.29, cz);
        straw.rotation.z = -0.2;
        group.add(cup, cap, straw);
      }
      break;
    }

    case 'carton': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.34), cardboardMat);
      box.position.y = 0.17;
      const topTape = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.015, 0.06), tapeMat);
      topTape.position.y = 0.345;
      const shippingLabel = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.11, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
      );
      shippingLabel.position.set(0.08, 0.22, 0.173);
      group.add(box, topTape, shippingLabel);
      break;
    }

    case 'parcel': {
      const wrapMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.45,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.24), wrapMat);
      body.position.y = 0.065;
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.12), tapeMat);
      pouch.position.set(0, 0.135, 0);
      group.add(body, pouch);
      break;
    }

    case 'grocery_bag': {
      const bagMat = new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        roughness: 0.65,
      });
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.22), bagMat);
      bag.position.y = 0.16;
      const baguette = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.032, 0.18, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 })
      );
      baguette.position.set(-0.07, 0.34, 0);
      baguette.rotation.z = 0.35;
      const greens = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7 })
      );
      greens.position.set(0.06, 0.33, 0.02);
      const handles = new THREE.Mesh(
        new THREE.TorusGeometry(0.07, 0.01, 6, 12, Math.PI),
        darkTrimMat
      );
      handles.position.set(0, 0.32, 0);
      group.add(bag, baguette, greens, handles);
      break;
    }
  }

  group.scale.setScalar(scale);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}
