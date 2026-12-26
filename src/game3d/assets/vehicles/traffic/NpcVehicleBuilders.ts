import * as THREE from 'three';
import { NpcVehicleKind } from '../../../types';
import { AssetManager, ensureUv2 } from '../../AssetManager';

export interface NpcVehicleRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  taillightMat: THREE.MeshStandardMaterial;
  halfWidth: number;
  halfLength: number;
  kind: NpcVehicleKind;
  setTurnSignal: (dir: -1 | 0 | 1, elapsedSec: number) => void;
  setBraking: (braking: boolean) => void;
}

const VEHICLE_PALETTES = [
  0x1d70b8, // Metallic Cadillac-style blue sedan (reference #9)
  0xdc2626, // Red
  0xf8fafc, // Pearl white
  0x64748b, // Silver grey
  0x0f766e, // Teal
  0xd97706, // Amber
];

function makeExtrudedProfile(
  pts: [number, number][],
  depth: number,
  bevel = 0.04
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    s.lineTo(pts[i][0], pts[i][1]);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  g.center();
  return ensureUv2(g);
}

function makeBeveledBlock(
  w: number,
  h: number,
  d: number,
  radius = 0.018,
  bevel = 0.008
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, w * 0.2, h * 0.2, d * 0.2);
  const s = new THREE.Shape();
  const hw = Math.max(0.008, w * 0.5 - b);
  const hh = Math.max(0.008, h * 0.5 - b);
  const r = Math.min(radius, hw * 0.8, hh * 0.8);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.006, d - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 5,
  });
  g.center();
  return ensureUv2(g);
}

function makeLatheCylinder(
  rBot: number,
  rTop: number,
  height: number,
  segs = 12
): THREE.LatheGeometry {
  const hh = height * 0.5;
  return ensureUv2(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, -hh),
        new THREE.Vector2(rBot, -hh),
        new THREE.Vector2(rTop, hh),
        new THREE.Vector2(0, hh),
      ],
      segs
    )
  );
}

function makeLatheCapsule(
  radius: number,
  length: number,
  segs = 10
): THREE.LatheGeometry {
  const half = length * 0.5;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 4; i++) {
    const a = -Math.PI * 0.5 + (i / 4) * Math.PI * 0.5;
    pts.push(new THREE.Vector2(Math.max(0, Math.cos(a) * radius), -half + Math.sin(a) * radius));
  }
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * Math.PI * 0.5;
    pts.push(new THREE.Vector2(Math.max(0, Math.cos(a) * radius), half + Math.sin(a) * radius));
  }
  return ensureUv2(new THREE.LatheGeometry(pts, segs));
}

function makeLatheSphere(radius: number, segs = 12): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI * 0.5 + (i / 8) * Math.PI;
    pts.push(new THREE.Vector2(Math.max(0, Math.cos(a) * radius), Math.sin(a) * radius));
  }
  return ensureUv2(new THREE.LatheGeometry(pts, segs));
}

function createSculptedWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  assets: AssetManager
): THREE.Group {
  const g = new THREE.Group();
  const key = `${radius.toFixed(2)}_${width.toFixed(2)}`;
  const tireGeo = assets.getOrCreateGeometry(`npc_tire_v3_${key}`, () => {
    const hw = width * 0.5;
    const geo = ensureUv2(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(radius * 0.54, -hw),
          new THREE.Vector2(radius * 0.94, -hw * 1.04),
          new THREE.Vector2(radius, -hw * 0.65),
          new THREE.Vector2(radius, hw * 0.65),
          new THREE.Vector2(radius * 0.94, hw * 1.04),
          new THREE.Vector2(radius * 0.54, hw),
        ],
        18
      )
    );
    geo.rotateZ(Math.PI / 2);
    geo.userData.shared = true;
    return geo;
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  const rimGeo = assets.getOrCreateGeometry(`npc_rim_v3_${key}`, () => {
    const geo = makeLatheCylinder(radius * 0.56, radius * 0.56, width * 0.92, 12);
    geo.rotateZ(Math.PI / 2);
    geo.userData.shared = true;
    return geo;
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(tire, rim);
  return g;
}

/**
 * Builds 7 sculpted composite NPC vehicle categories matching the reference photos
 * (curved fastback sedan, curved-front city bus, sloped-hood box truck,
 * retro scooter, and anatomical motorbike rider — zero plain primitives).
 * Faces -Z with ground pivot y = 0.
 */
export function buildNpcVehicle(
  kind: NpcVehicleKind,
  variantIndex: number,
  assets: AssetManager
): NpcVehicleRig {
  const root = new THREE.Group();
  root.name = `npc_${kind}`;
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  const tireMat = assets.getOrCreateMaterial('npc_tire_v2', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.tireTreadAlbedo,
      normalMap: assets.textures.tireTreadNormal,
      color: 0x16181d,
      roughness: 0.9,
    });
    m.userData.shared = true;
    return m;
  });

  const rimMat = assets.getOrCreateMaterial('npc_rim_v2', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      normalMap: assets.textures.metalBrushedNormal,
      roughness: 0.26,
      metalness: 0.86,
    });
    m.userData.shared = true;
    return m;
  });

  const chromeMat = assets.getOrCreateMaterial('npc_chrome', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.12,
      metalness: 0.95,
    });
    m.userData.shared = true;
    return m;
  });

  const glassMat = assets.getOrCreateMaterial('npc_glass', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.84,
    });
    m.userData.shared = true;
    return m;
  });

  const darkMetalMat = assets.getOrCreateMaterial('npc_dark_metal', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      normalMap: assets.textures.plasticPebbleNormal,
      roughness: 0.62,
      metalness: 0.35,
    });
    m.userData.shared = true;
    return m;
  });

  const headlightMat = assets.getOrCreateMaterial('npc_headlight', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.25,
      roughness: 0.16,
    });
    m.userData.shared = true;
    return m;
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.7,
    roughness: 0.22,
  });

  const turnLeftMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
    roughness: 0.24,
  });

  const turnRightMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
    roughness: 0.24,
  });

  const bodyHex =
    kind === 'taxi'
      ? 0xfacc15
      : kind === 'bus'
      ? 0xf1f5f9
      : kind === 'truck'
      ? 0xc81e1e
      : kind === 'delivery_van'
      ? 0xf97316
      : VEHICLE_PALETTES[variantIndex % VEHICLE_PALETTES.length];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyHex,
    roughness: 0.26,
    metalness: kind === 'bus' || kind === 'truck' ? 0.22 : 0.56,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  let halfWidth = 0.95;
  let halfLength = 2.15;

  if (kind === 'motorbike' || kind === 'scooter') {
    halfWidth = 0.42;
    halfLength = 0.95;
    const r = kind === 'scooter' ? 0.24 : 0.27;
    const wF = createSculptedWheel(r, 0.1, tireMat, rimMat, assets);
    const wFPivot = new THREE.Group();
    wFPivot.position.set(0, r, -0.62);
    wFPivot.add(wF);
    frontSteerPivots.push(wFPivot);
    const wR = createSculptedWheel(r, 0.11, tireMat, rimMat, assets);
    wR.position.set(0, r, 0.6);
    wheels.push(wF, wR);
    for (const sx of [-0.14, 0.14]) {
      const blinker = new THREE.Mesh(
        makeLatheCapsule(0.018, 0.035, 6),
        sx < 0 ? turnLeftMat : turnRightMat
      );
      blinker.position.set(sx, 0.86, -0.5);
      const rearBlinker = new THREE.Mesh(
        makeLatheCapsule(0.018, 0.035, 6),
        sx < 0 ? turnLeftMat : turnRightMat
      );
      rearBlinker.position.set(sx, 0.66, 0.66);
      root.add(blinker, rearBlinker);
    }

    const rearGeo = assets.getOrCreateGeometry(`npc_bike_body_${kind}`, () => {
      const g = makeExtrudedProfile(
        [
          [-0.26, -0.16],
          [0.36, -0.15],
          [0.44, 0.12],
          [-0.22, 0.14],
        ],
        0.26,
        0.04
      );
      g.rotateY(Math.PI / 2);
      g.userData.shared = true;
      return g;
    });
    const rearBody = new THREE.Mesh(rearGeo, bodyMat);
    rearBody.position.set(0, 0.54, 0.16);

    const apronGeo = assets.getOrCreateGeometry(`npc_bike_apron_${kind}`, () => {
      const g = makeExtrudedProfile(
        [
          [-0.14, -0.25],
          [0.14, -0.25],
          [0.17, 0.24],
          [-0.17, 0.24],
        ],
        0.12,
        0.04
      );
      g.userData.shared = true;
      return g;
    });
    const shield = new THREE.Mesh(apronGeo, bodyMat);
    shield.position.set(0, 0.65, -0.42);
    shield.rotation.x = -0.24;

    const seat = new THREE.Mesh(makeLatheCapsule(0.11, 0.32, 8), darkMetalMat);
    seat.rotation.x = Math.PI / 2;
    seat.scale.set(1.2, 1.0, 0.58);
    seat.position.set(0, 0.72, 0.16);

    const bar = new THREE.Mesh(makeLatheCylinder(0.015, 0.015, 0.62, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.96, -0.44);

    const hl = new THREE.Mesh(makeLatheCylinder(0.065, 0.065, 0.04, 10), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.86, -0.52);

    const tl = new THREE.Mesh(makeLatheCapsule(0.025, 0.09, 6), taillightMat);
    tl.rotation.z = Math.PI / 2;
    tl.position.set(0, 0.66, 0.66);

    // Sculpted anatomical NPC Rider + helmet with visor
    const riderMat = new THREE.MeshStandardMaterial({
      color: VEHICLE_PALETTES[(variantIndex + 2) % VEHICLE_PALETTES.length],
      normalMap: assets.textures.fabricWeaveNormal,
      roughness: 0.68,
    });
    const riderTorso = new THREE.Mesh(
      assets.getOrCreateGeometry('npc_rider_torso_v2', () => {
        const g = makeLatheCylinder(0.12, 0.15, 0.42, 8);
        g.scale(1.05, 1, 0.68);
        g.userData.shared = true;
        return g;
      }),
      riderMat
    );
    riderTorso.position.set(0, 1.08, 0.08);
    riderTorso.rotation.x = -0.22;

    const riderHelmet = new THREE.Mesh(
      assets.getOrCreateGeometry('npc_rider_helmet_v2', () => {
        const g = makeLatheSphere(0.132, 10);
        g.scale(0.95, 1.04, 1.12);
        g.userData.shared = true;
        return g;
      }),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.22, clearcoat: 0.8 })
    );
    riderHelmet.position.set(0, 1.4, 0.01);

    const riderVisor = new THREE.Mesh(
      ensureUv2(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.135, -0.037),
            new THREE.Vector2(0.138, 0),
            new THREE.Vector2(0.135, 0.037),
          ],
          10,
          Math.PI * 0.72,
          Math.PI * 0.56
        )
      ),
      glassMat
    );
    riderVisor.position.set(0, 1.39, 0.005);

    root.add(
      wFPivot,
      wR,
      rearBody,
      shield,
      seat,
      bar,
      hl,
      tl,
      riderTorso,
      riderHelmet,
      riderVisor
    );
  } else if (kind === 'sedan' || kind === 'taxi') {
    halfWidth = 0.96;
    halfLength = 2.25;
    const wR = 0.33;
    const positions: [number, number][] = [
      [-0.86, -1.36],
      [0.86, -1.36],
      [-0.86, 1.34],
      [0.86, 1.34],
    ];
    for (const [wx, wz] of positions) {
      const w = createSculptedWheel(wR, 0.22, tireMat, rimMat, assets);
      wheels.push(w);
      if (wz < 0) {
        const pivot = new THREE.Group();
        pivot.position.set(wx, wR, wz);
        pivot.add(w);
        frontSteerPivots.push(pivot);
        root.add(pivot);
      } else {
        w.position.set(wx, wR, wz);
        root.add(w);
      }
    }

    const sedanGeo = assets.getOrCreateGeometry('npc_sedan_silhouette', () => {
      const g = makeExtrudedProfile(
        [
          [-2.15, -0.34],
          [-2.18, -0.05],
          [-1.85, 0.16],
          [-0.95, 0.24],
          [-0.4, 0.62],
          [0.75, 0.61],
          [1.65, 0.28],
          [2.12, 0.22],
          [2.16, -0.22],
          [1.92, -0.34],
        ],
        1.76,
        0.07
      );
      g.rotateY(-Math.PI / 2);
      g.userData.shared = true;
      return g;
    });
    const chassisMesh = new THREE.Mesh(sedanGeo, bodyMat);
    chassisMesh.position.set(0, 0.72, 0);
    chassisMesh.castShadow = true;

    const windshield = new THREE.Mesh(
      makeBeveledBlock(1.52, 0.44, 0.05, 0.02, 0.008),
      glassMat
    );
    windshield.position.set(0, 1.12, -0.68);
    windshield.rotation.x = 0.88;
    const rearGlass = new THREE.Mesh(
      makeBeveledBlock(1.48, 0.46, 0.05, 0.02, 0.008),
      glassMat
    );
    rearGlass.position.set(0, 1.1, 1.18);
    rearGlass.rotation.x = -0.96;
    const sideGlass = new THREE.Mesh(
      makeBeveledBlock(1.82, 0.3, 1.56, 0.03, 0.01),
      glassMat
    );
    sideGlass.position.set(0, 1.12, 0.22);

    for (const sx of [-0.91, 0.91]) {
      const mirror = new THREE.Mesh(makeLatheCapsule(0.05, 0.1, 6), bodyMat);
      mirror.rotation.z = Math.PI / 2;
      mirror.position.set(sx * 1.06, 0.94, -0.68);
      root.add(mirror);
    }

    const grille = new THREE.Mesh(
      makeBeveledBlock(1.06, 0.26, 0.08, 0.02, 0.008),
      darkMetalMat
    );
    grille.position.set(0, 0.56, -2.18);

    const splitter = new THREE.Mesh(
      makeBeveledBlock(1.88, 0.08, 0.22, 0.015, 0.006),
      darkMetalMat
    );
    splitter.position.set(0, 0.34, -2.14);

    for (const lx of [-0.68, 0.68]) {
      const tMat = lx < 0 ? turnLeftMat : turnRightMat;
      const hl = new THREE.Mesh(
        makeBeveledBlock(0.36, 0.11, 0.1, 0.02, 0.008),
        headlightMat
      );
      hl.position.set(lx, 0.72, -2.12);
      hl.rotation.y = lx < 0 ? 0.22 : -0.22;
      const frontTurn = new THREE.Mesh(
        makeBeveledBlock(0.11, 0.07, 0.09, 0.015, 0.005),
        tMat
      );
      frontTurn.position.set(lx * 1.24, 0.72, -2.06);
      const tl = new THREE.Mesh(
        makeBeveledBlock(0.4, 0.12, 0.08, 0.02, 0.008),
        taillightMat
      );
      tl.position.set(lx, 0.78, 2.15);
      const rearTurn = new THREE.Mesh(
        makeBeveledBlock(0.12, 0.08, 0.08, 0.015, 0.005),
        tMat
      );
      rearTurn.position.set(lx * 1.24, 0.78, 2.14);
      root.add(hl, frontTurn, tl, rearTurn);
    }

    if (kind === 'taxi') {
      const taxiSign = new THREE.Mesh(
        makeBeveledBlock(0.56, 0.16, 0.24, 0.02, 0.008),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xeab308,
          emissiveIntensity: 0.9,
        })
      );
      taxiSign.position.set(0, 1.44, 0.1);
      const taxiStripe = new THREE.Mesh(
        makeBeveledBlock(1.91, 0.08, 2.8, 0.01, 0.005),
        new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
      );
      taxiStripe.position.set(0, 0.62, 0);
      root.add(taxiSign, taxiStripe);
    }

    root.add(chassisMesh, windshield, rearGlass, sideGlass, grille, splitter);
  } else if (kind === 'bus') {
    halfWidth = 1.25;
    halfLength = 4.25;
    const wR = 0.46;
    const positions: [number, number][] = [
      [-1.12, -2.6],
      [1.12, -2.6],
      [-1.12, 2.4],
      [1.12, 2.4],
    ];
    for (const [wx, wz] of positions) {
      const w = createSculptedWheel(wR, 0.28, tireMat, rimMat, assets);
      wheels.push(w);
      if (wz < 0) {
        const pivot = new THREE.Group();
        pivot.position.set(wx, wR, wz);
        pivot.add(w);
        frontSteerPivots.push(pivot);
        root.add(pivot);
      } else {
        w.position.set(wx, wR, wz);
        root.add(w);
      }
    }

    const busHullGeo = assets.getOrCreateGeometry('npc_bus_hull_v2', () => {
      const g = makeExtrudedProfile(
        [
          [-4.12, -1.05],
          [-4.2, -0.45],
          [-4.12, 0.95],
          [-3.85, 1.15],
          [4.0, 1.15],
          [4.18, 0.95],
          [4.18, -1.05],
        ],
        2.32,
        0.09
      );
      g.rotateY(-Math.PI / 2);
      g.userData.shared = true;
      return g;
    });
    const hull = new THREE.Mesh(busHullGeo, bodyMat);
    hull.position.set(0, 1.52, 0);
    hull.castShadow = true;

    const greenStripe = new THREE.Mesh(
      makeBeveledBlock(2.52, 0.32, 8.2, 0.03, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
    );
    greenStripe.position.set(0, 0.72, 0);

    const sideWindows = new THREE.Mesh(
      makeBeveledBlock(2.52, 1.05, 7.6, 0.04, 0.015),
      glassMat
    );
    sideWindows.position.set(0, 1.88, 0.12);

    const frontWindow = new THREE.Mesh(
      makeBeveledBlock(2.26, 1.48, 0.1, 0.03, 0.01),
      glassMat
    );
    frontWindow.position.set(0, 1.92, -4.18);

    for (const sx of [-1.36, 1.36]) {
      const arm = new THREE.Mesh(
        makeBeveledBlock(0.32, 0.04, 0.04, 0.008, 0.004),
        darkMetalMat
      );
      arm.position.set(sx * 0.94, 2.38, -4.15);
      const pod = new THREE.Mesh(makeLatheCapsule(0.08, 0.24, 6), darkMetalMat);
      pod.position.set(sx * 1.06, 2.26, -4.22);
      root.add(arm, pod);
    }

    const routeBoard = new THREE.Mesh(
      makeBeveledBlock(1.42, 0.24, 0.08, 0.02, 0.008),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 1.0,
      })
    );
    routeBoard.position.set(0, 2.52, -4.22);

    const roofAc = new THREE.Mesh(
      makeBeveledBlock(1.4, 0.22, 2.4, 0.06, 0.02),
      darkMetalMat
    );
    roofAc.position.set(0, 2.82, 0.3);

    for (const lx of [-0.88, 0.88]) {
      const tMat = lx < 0 ? turnLeftMat : turnRightMat;
      const hl = new THREE.Mesh(makeLatheCylinder(0.11, 0.11, 0.06, 10), headlightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(lx, 0.65, -4.22);
      const frontTurn = new THREE.Mesh(makeBeveledBlock(0.12, 0.1, 0.08, 0.015, 0.005), tMat);
      frontTurn.position.set(lx * 1.22, 0.65, -4.2);
      const tl = new THREE.Mesh(
        makeBeveledBlock(0.28, 0.34, 0.06, 0.02, 0.008),
        taillightMat
      );
      tl.position.set(lx, 0.88, 4.22);
      const rearTurn = new THREE.Mesh(makeBeveledBlock(0.18, 0.14, 0.06, 0.015, 0.005), tMat);
      rearTurn.position.set(lx * 1.15, 0.65, 4.22);
      root.add(hl, frontTurn, tl, rearTurn);
    }

    root.add(hull, greenStripe, sideWindows, frontWindow, routeBoard, roofAc);
  } else {
    const isVan = kind === 'delivery_van';
    halfWidth = isVan ? 1.04 : 1.18;
    halfLength = isVan ? 2.55 : 3.2;
    const wR = isVan ? 0.36 : 0.42;
    const wheelZ = isVan ? 1.55 : 2.0;
    const positions: [number, number][] = [
      [-halfWidth * 0.9, -wheelZ],
      [halfWidth * 0.9, -wheelZ],
      [-halfWidth * 0.9, wheelZ],
      [halfWidth * 0.9, wheelZ],
    ];
    for (const [wx, wz] of positions) {
      const w = createSculptedWheel(wR, 0.26, tireMat, rimMat, assets);
      wheels.push(w);
      if (wz < 0) {
        const pivot = new THREE.Group();
        pivot.position.set(wx, wR, wz);
        pivot.add(w);
        frontSteerPivots.push(pivot);
        root.add(pivot);
      } else {
        w.position.set(wx, wR, wz);
        root.add(w);
      }
    }

    const chassis = new THREE.Mesh(
      makeBeveledBlock(halfWidth * 1.7, 0.26, halfLength * 1.88, 0.03, 0.012),
      darkMetalMat
    );
    chassis.position.set(0, wR + 0.1, 0);

    const cabGeo = assets.getOrCreateGeometry(
      `npc_truck_cab_${isVan ? 'van' : 'freight'}`,
      () => {
        const g = makeExtrudedProfile(
          [
            [-1.08, -0.58],
            [-1.05, -0.15],
            [-0.48, 0.06],
            [-0.2, 0.65],
            [0.62, 0.68],
            [0.68, -0.58],
          ],
          halfWidth * 1.72,
          0.06
        );
        g.rotateY(-Math.PI / 2);
        g.userData.shared = true;
        return g;
      }
    );
    const cab = new THREE.Mesh(
      cabGeo,
      isVan
        ? bodyMat
        : new THREE.MeshPhysicalMaterial({
            color: 0xc81e1e,
            roughness: 0.28,
            clearcoat: 0.85,
          })
    );
    cab.position.set(0, 1.15, -halfLength + 1.05);
    cab.castShadow = true;

    const cabGlass = new THREE.Mesh(
      makeBeveledBlock(halfWidth * 1.54, 0.56, 0.08, 0.025, 0.01),
      glassMat
    );
    cabGlass.position.set(0, 1.5, -halfLength + 0.72);
    cabGlass.rotation.x = 0.4;

    const truckGrille = new THREE.Mesh(
      makeBeveledBlock(halfWidth * 0.96, 0.44, 0.08, 0.02, 0.008),
      chromeMat
    );
    truckGrille.position.set(0, 0.86, -halfLength - 0.04);

    const silverBumper = new THREE.Mesh(
      makeBeveledBlock(halfWidth * 1.88, 0.24, 0.16, 0.03, 0.012),
      rimMat
    );
    silverBumper.position.set(0, 0.46, -halfLength - 0.02);

    const fuelTankL = new THREE.Mesh(makeLatheCylinder(0.24, 0.24, 1.05, 10), chromeMat);
    fuelTankL.rotation.x = Math.PI / 2;
    fuelTankL.position.set(-halfWidth * 0.88, 0.52, -0.15);

    const cargoContainer = new THREE.Mesh(
      makeExtrudedProfile(
        [
          [-halfLength * 0.66, -isVan ? 0.76 : 1.0],
          [halfLength * 0.66, -isVan ? 0.76 : 1.0],
          [halfLength * 0.66, isVan ? 0.76 : 1.0],
          [-halfLength * 0.66, isVan ? 0.76 : 1.0],
        ],
        halfWidth * 1.88,
        0.045
      ),
      bodyMat
    );
    cargoContainer.rotation.y = -Math.PI / 2;
    cargoContainer.position.set(0, isVan ? 1.35 : 1.62, 0.88);
    cargoContainer.castShadow = true;

    const trimFrame = new THREE.Mesh(
      makeBeveledBlock(halfWidth * 1.96, 0.12, halfLength * 1.34, 0.02, 0.008),
      rimMat
    );
    trimFrame.position.set(0, isVan ? 2.12 : 2.62, 0.88);

    for (const lx of [-halfWidth * 0.68, halfWidth * 0.68]) {
      const tMat = lx < 0 ? turnLeftMat : turnRightMat;
      const hl = new THREE.Mesh(
        makeBeveledBlock(0.28, 0.14, 0.06, 0.015, 0.006),
        headlightMat
      );
      hl.position.set(lx, 0.78, -halfLength - 0.03);
      const frontTurn = new THREE.Mesh(
        makeBeveledBlock(0.12, 0.1, 0.06, 0.015, 0.005),
        tMat
      );
      frontTurn.position.set(lx * 1.18, 0.78, -halfLength - 0.02);
      const tl = new THREE.Mesh(
        makeBeveledBlock(0.28, 0.16, 0.06, 0.015, 0.006),
        taillightMat
      );
      tl.position.set(lx, 0.62, halfLength + 0.02);
      const rearTurn = new THREE.Mesh(
        makeBeveledBlock(0.12, 0.1, 0.06, 0.015, 0.005),
        tMat
      );
      rearTurn.position.set(lx * 1.18, 0.62, halfLength + 0.03);
      root.add(hl, frontTurn, tl, rearTurn);
    }

    root.add(
      chassis,
      cab,
      cabGlass,
      truckGrille,
      silverBumper,
      fuelTankL,
      cargoContainer,
      trimFrame
    );
  }

  return {
    root,
    wheels,
    frontSteerPivots,
    taillightMat,
    halfWidth,
    halfLength,
    kind,
    setTurnSignal: (dir, elapsedSec) => {
      const blinkOn = Math.sin(elapsedSec * 12.5) > 0;
      turnLeftMat.emissiveIntensity = dir < 0 && blinkOn ? 3.0 : 0.08;
      turnRightMat.emissiveIntensity = dir > 0 && blinkOn ? 3.0 : 0.08;
    },
    setBraking: (braking) => {
      taillightMat.emissiveIntensity = braking ? 2.8 : 0.7;
    },
  };
}
