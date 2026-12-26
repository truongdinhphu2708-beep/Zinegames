import * as THREE from 'three';
import { AssetManager } from '../../game3d/assets/AssetManager';
import { buildNpcVehicle, NpcVehicleRig } from '../../game3d/assets/vehicles/traffic/NpcVehicleBuilders';
import { makeBeveledGeo } from '../../homecoming3d/models/DetailedFurnitureAndProps';

export interface PoliceVehicleRig extends NpcVehicleRig {
  setSirenActive: (active: boolean, elapsedSec: number) => void;
}

/**
 * Builds a realistic Vietnamese-inspired Police Patrol Cruiser from the existing sculpted sedan rig
 * with custom beveled roof lightbar, side striping, and flashing red/blue beacon emitters.
 * Strictly zero basic primitive geometries.
 */
export function buildPoliceVehicle(assets: AssetManager): PoliceVehicleRig {
  const base = buildNpcVehicle('sedan', 2, assets); // Pearl-white base sedan chassis
  base.root.name = 'openworld_police_cruiser';

  // Retint roof/side stripes with crisp patrol green-navy accents
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x0f5132,
    roughness: 0.34,
    metalness: 0.28,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.32,
    metalness: 0.45,
  });
  const lightBarBaseMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.45,
    metalness: 0.55,
  });
  const redBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.18,
  });
  const blueBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.25,
    roughness: 0.18,
  });

  // Side patrol accent stripes along body flanks (beveled extrusions, zero BoxGeometry)
  const stripeGeo = makeBeveledGeo(0.05, 0.14, 3.6, 0.02, 0.008);
  const leftStripe = new THREE.Mesh(stripeGeo, stripeMat);
  leftStripe.position.set(-0.94, 0.78, 0);
  const rightStripe = new THREE.Mesh(stripeGeo, stripeMat);
  rightStripe.position.set(0.94, 0.78, 0);
  base.root.add(leftStripe, rightStripe);

  // Subtle gold trim badge near front doors
  const badgeGeo = makeBeveledGeo(0.06, 0.11, 0.24, 0.025, 0.008);
  const leftBadge = new THREE.Mesh(badgeGeo, goldMat);
  leftBadge.position.set(-0.95, 0.86, 0.35);
  const rightBadge = new THREE.Mesh(badgeGeo, goldMat);
  rightBadge.position.set(0.95, 0.86, 0.35);
  base.root.add(leftBadge, rightBadge);

  // Roof lightbar assembly (strictly beveled extrusions)
  const lightBarGroup = new THREE.Group();
  lightBarGroup.position.set(0, 1.54, -0.05);

  const barBase = new THREE.Mesh(makeBeveledGeo(1.18, 0.06, 0.24, 0.025, 0.01), lightBarBaseMat);
  lightBarGroup.add(barBase);

  const mountL = new THREE.Mesh(makeBeveledGeo(0.08, 0.09, 0.12, 0.015, 0.006), lightBarBaseMat);
  mountL.position.set(-0.42, -0.055, 0);
  const mountR = mountL.clone();
  mountR.position.x = 0.42;
  lightBarGroup.add(mountL, mountR);

  const redPod = new THREE.Mesh(makeBeveledGeo(0.42, 0.11, 0.2, 0.035, 0.012), redBeaconMat);
  redPod.position.set(-0.34, 0.065, 0);
  const centerBridge = new THREE.Mesh(makeBeveledGeo(0.24, 0.095, 0.18, 0.02, 0.008), lightBarBaseMat);
  centerBridge.position.set(0, 0.06, 0);
  const bluePod = new THREE.Mesh(makeBeveledGeo(0.42, 0.11, 0.2, 0.035, 0.012), blueBeaconMat);
  bluePod.position.set(0.34, 0.065, 0);
  lightBarGroup.add(redPod, centerBridge, bluePod);

  base.root.add(lightBarGroup);

  return {
    ...base,
    setSirenActive: (active: boolean, elapsedSec: number) => {
      if (!active) {
        redBeaconMat.emissiveIntensity = 0.22;
        blueBeaconMat.emissiveIntensity = 0.22;
        return;
      }
      const phase = Math.floor(elapsedSec * 7.5) % 2;
      const strobe = Math.sin(elapsedSec * 24) > 0 ? 1 : 0.35;
      redBeaconMat.emissiveIntensity = phase === 0 ? 3.2 * strobe : 0.15;
      blueBeaconMat.emissiveIntensity = phase === 1 ? 3.2 * strobe : 0.15;
    },
  };
}
