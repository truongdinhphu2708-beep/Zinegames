import * as THREE from 'three';
import { DrivableVehicleKind } from '../types';
import {
  createLicensePlateTexture,
  makeFlatBlock,
  makeFlatMat,
  makeFlatPrism,
  makeFlatSignTexture,
  makeSemiRealMat,
} from './lowPolyGeo';

export interface LowPolyVehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  halfWidth: number;
  halfLength: number;
  kind: DrivableVehicleKind;
  setTurnSignal: (dir: -1 | 0 | 1, elapsedSec: number) => void;
  setBraking: (braking: boolean) => void;
  setSirenActive?: (active: boolean, elapsedSec: number) => void;
}

// Grounded semi-realistic GTA urban car palette (white GT hero first!)
const SEDAN_COLORS = [0xecebe6, 0x262b33, 0x45566b, 0x7c2d2d, 0x2d4c41, 0x5f636a];
const SCOOTER_COLORS = [0x1f2937, 0xb91c1c, 0x1d4ed8, 0xe5e7eb, 0x374151, 0x0f766e];

let cachedPlateTex: THREE.CanvasTexture | null = null;
function getPlateTex(): THREE.CanvasTexture {
  if (!cachedPlateTex) cachedPlateTex = createLicensePlateTexture('DSPHU');
  return cachedPlateTex;
}

function makeWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  darkInnerMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  // Tire barrel with slightly beveled tread facets
  const tire = new THREE.Mesh(makeFlatPrism(radius, radius, width, 16), tireMat);
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;

  // Inner brake disc / dark rim drum
  const innerDrum = new THREE.Mesh(
    makeFlatPrism(radius * 0.64, radius * 0.64, width + 0.015, 12),
    darkInnerMat
  );
  innerDrum.rotation.z = Math.PI * 0.5;

  // Outer metallic rim ring + 5 sleek spokes
  const hub = new THREE.Mesh(
    makeFlatPrism(radius * 0.2, radius * 0.2, width + 0.035, 10),
    rimMat
  );
  hub.rotation.z = Math.PI * 0.5;

  const spokeGeo = makeFlatBlock(width + 0.025, radius * 0.92, radius * 0.12, 0.01);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 2.5;
    grp.add(spoke);
  }

  grp.add(tire, innerDrum, hub);
  return grp;
}

/**
 * Extruded sculpted GT coupe/sedan lower+cabin profile facing -Z.
 * Created in YZ side plane (X=Z, Y=Y) then rotated into world space cleanly.
 */
function makeGtBodyShell(width: number, isCoupe: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Side profile: front (-Z -> +x before rotation) to rear (+Z -> -x)
  s.moveTo(2.14, 0.28);
  s.lineTo(2.18, 0.56);
  s.lineTo(2.02, 0.72);
  s.lineTo(1.22, 0.8); // long sculpted hood
  if (isCoupe) {
    s.lineTo(0.42, 1.28); // raked windshield
    s.lineTo(-0.48, 1.27); // sleek roof arc
    s.lineTo(-1.42, 0.88); // fastback rear glass
  } else {
    s.lineTo(0.54, 1.32);
    s.lineTo(-0.74, 1.32);
    s.lineTo(-1.38, 0.86);
  }
  s.lineTo(-2.06, 0.82); // short trunk deck / lip spoiler
  s.lineTo(-2.16, 0.62);
  s.lineTo(-2.1, 0.28);
  s.lineTo(2.14, 0.28);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 4,
  });
  // Center width along Z then rotate Y so front faces -Z
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sleek modern semi-realistic low-poly vehicles (ALL facing -Z!)
 * with sculpted coupe/sedan geometry, DSPHU license plates, detailed 5-spoke wheels,
 * glowing LED headlights & rear taillight bar, dual exhaust tips, and suspension bodyGroup.
 */
export function buildLowPolyVehicle(
  kind: DrivableVehicleKind,
  variant = 0
): LowPolyVehicleRig {
  const root = new THREE.Group();
  root.name = `gta_${kind}`;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  const tireMat = makeSemiRealMat(0x1f2328, { roughness: 0.88, metalness: 0.05 });
  const darkTrimMat = makeSemiRealMat(0x181b20, { roughness: 0.62, metalness: 0.2 });
  const rimMat = makeSemiRealMat(0xd4d8de, { roughness: 0.26, metalness: 0.78 });
  const glassMat = makeSemiRealMat(0x162230, { roughness: 0.14, metalness: 0.58 });
  const headlightMat = makeSemiRealMat(0xfffbeb, {
    emissive: 0xfef9c3,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const taillightMat = makeSemiRealMat(0xc81e1e, {
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
    roughness: 0.18,
  });
  const turnLMat = makeSemiRealMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.06 });
  const turnRMat = makeSemiRealMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.06 });
  const chromeMat = makeSemiRealMat(0xdbe2ea, { roughness: 0.22, metalness: 0.82 });
  const plateMat = makeSemiRealMat(0xffffff, {
    map: getPlateTex(),
    roughness: 0.4,
    metalness: 0.15,
  });

  let halfWidth = 0.98;
  let halfLength = 2.2;
  let setSirenActive: ((active: boolean, elapsedSec: number) => void) | undefined;

  if (kind === 'motorbike') {
    halfWidth = 0.44;
    halfLength = 1.05;
    const bodyColor = SCOOTER_COLORS[variant % SCOOTER_COLORS.length];
    const bodyMat = makeSemiRealMat(bodyColor, { roughness: 0.32, metalness: 0.25 });
    const seatMat = makeSemiRealMat(0x2a2422, { roughness: 0.82 });

    const deck = new THREE.Mesh(makeFlatBlock(0.46, 0.26, 1.48, 0.05), bodyMat);
    deck.position.set(0, 0.46, 0.06);
    deck.castShadow = true;
    const frontApron = new THREE.Mesh(makeFlatBlock(0.48, 0.78, 0.38, 0.06), bodyMat);
    frontApron.position.set(0, 0.72, -0.56);
    frontApron.rotation.x = 0.24;
    frontApron.castShadow = true;
    const seat = new THREE.Mesh(makeFlatBlock(0.42, 0.15, 0.84, 0.05), seatMat);
    seat.position.set(0, 0.74, 0.24);
    seat.castShadow = true;
    const headPod = new THREE.Mesh(makeFlatBlock(0.42, 0.22, 0.26, 0.04), bodyMat);
    headPod.position.set(0, 1.11, -0.48);
    const bar = new THREE.Mesh(makeFlatBlock(0.76, 0.06, 0.06, 0.02), chromeMat);
    bar.position.set(0, 1.12, -0.44);
    const hl = new THREE.Mesh(makeFlatBlock(0.24, 0.12, 0.08, 0.02), headlightMat);
    hl.position.set(0, 1.11, -0.62);
    const tl = new THREE.Mesh(makeFlatBlock(0.26, 0.1, 0.08, 0.02), taillightMat);
    tl.position.set(0, 0.66, 0.82);

    bodyGroup.add(deck, frontApron, seat, headPod, bar, hl, tl);

    const wFPivot = new THREE.Group();
    wFPivot.position.set(0, 0.28, -0.72);
    const wF = makeWheel(0.28, 0.14, tireMat, rimMat, darkTrimMat);
    wFPivot.add(wF);
    root.add(wFPivot);
    frontSteerPivots.push(wFPivot);
    wheels.push(wF);

    const wR = makeWheel(0.28, 0.16, tireMat, rimMat, darkTrimMat);
    wR.position.set(0, 0.28, 0.68);
    root.add(wR);
    wheels.push(wR);
  } else if (kind === 'bus') {
    halfWidth = 1.25;
    halfLength = 4.5;
    const busMat = makeSemiRealMat(0x285680, { roughness: 0.36, metalness: 0.22 });
    const stripeMat = makeSemiRealMat(0xdce2e8, { roughness: 0.42, metalness: 0.12 });

    const body = new THREE.Mesh(makeFlatBlock(2.42, 2.2, 8.8, 0.12), busMat);
    body.position.set(0, 1.62, 0);
    body.castShadow = true;
    const roof = new THREE.Mesh(makeFlatBlock(2.22, 0.22, 8.2, 0.08), stripeMat);
    roof.position.set(0, 2.8, 0);
    const stripe = new THREE.Mesh(makeFlatBlock(2.48, 0.28, 8.86, 0.02), stripeMat);
    stripe.position.set(0, 1.1, 0);
    const sideWin = new THREE.Mesh(makeFlatBlock(2.49, 0.84, 7.6, 0.04), glassMat);
    sideWin.position.set(0, 2.02, 0.1);
    const frontWin = new THREE.Mesh(makeFlatBlock(2.14, 1.0, 0.12, 0.03), glassMat);
    frontWin.position.set(0, 1.98, -4.42);
    const bumper = new THREE.Mesh(makeFlatBlock(2.46, 0.28, 0.22, 0.04), darkTrimMat);
    bumper.position.set(0, 0.58, -4.46);
    bodyGroup.add(body, roof, stripe, sideWin, frontWin, bumper);

    for (const sx of [-0.88, 0.88]) {
      const hl = new THREE.Mesh(makeFlatBlock(0.36, 0.16, 0.1, 0.02), headlightMat);
      hl.position.set(sx, 0.82, -4.42);
      const tl = new THREE.Mesh(makeFlatBlock(0.36, 0.2, 0.1, 0.02), taillightMat);
      tl.position.set(sx, 0.88, 4.42);
      bodyGroup.add(hl, tl);
    }

    const wCoords: [number, number, boolean][] = [
      [-1.18, -2.65, true], [1.18, -2.65, true],
      [-1.18, 2.55, false], [1.18, 2.55, false],
    ];
    for (const [wx, wz, steer] of wCoords) {
      const w = makeWheel(0.46, 0.3, tireMat, rimMat, darkTrimMat);
      if (steer) {
        const pv = new THREE.Group();
        pv.position.set(wx, 0.46, wz);
        pv.add(w);
        root.add(pv);
        frontSteerPivots.push(pv);
      } else {
        w.position.set(wx, 0.46, wz);
        root.add(w);
      }
      wheels.push(w);
    }
  } else if (kind === 'truck') {
    halfWidth = 1.05;
    halfLength = 2.8;
    const cabMat = makeSemiRealMat(0x4a5568, { roughness: 0.38, metalness: 0.28 });
    const boxMat = makeSemiRealMat(0xdcdad3, { roughness: 0.58, metalness: 0.08 });

    const cab = new THREE.Mesh(makeFlatBlock(1.94, 1.48, 1.75, 0.1), cabMat);
    cab.position.set(0, 1.18, -1.75);
    cab.castShadow = true;
    const cargo = new THREE.Mesh(makeFlatBlock(2.1, 1.85, 3.55, 0.09), boxMat);
    cargo.position.set(0, 1.54, 0.95);
    cargo.castShadow = true;
    const chassis = new THREE.Mesh(makeFlatBlock(1.88, 0.32, 5.1, 0.04), darkTrimMat);
    chassis.position.set(0, 0.48, -0.05);
    const wind = new THREE.Mesh(makeFlatBlock(1.74, 0.64, 0.12, 0.02), glassMat);
    wind.position.set(0, 1.48, -2.62);
    const stripe = new THREE.Mesh(makeFlatBlock(2.16, 0.2, 3.6, 0.02), cabMat);
    stripe.position.set(0, 1.2, 0.95);
    bodyGroup.add(cab, cargo, chassis, wind, stripe);

    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(makeFlatBlock(0.32, 0.16, 0.1, 0.02), headlightMat);
      hl.position.set(sx, 0.78, -2.62);
      const tl = new THREE.Mesh(makeFlatBlock(0.32, 0.16, 0.1, 0.02), taillightMat);
      tl.position.set(sx, 0.65, 2.74);
      bodyGroup.add(hl, tl);
    }

    const wCoords: [number, number, boolean][] = [
      [-1.0, -1.7, true], [1.0, -1.7, true],
      [-1.0, 1.55, false], [1.0, 1.55, false],
    ];
    for (const [wx, wz, steer] of wCoords) {
      const w = makeWheel(0.4, 0.26, tireMat, rimMat, darkTrimMat);
      if (steer) {
        const pv = new THREE.Group();
        pv.position.set(wx, 0.4, wz);
        pv.add(w);
        root.add(pv);
        frontSteerPivots.push(pv);
      } else {
        w.position.set(wx, 0.4, wz);
        root.add(w);
      }
      wheels.push(w);
    }
  } else {
    // SEDAN / GT COUPE / TAXI / POLICE — sculpted semi-realistic GTA hero car!
    const isTaxi = kind === 'taxi';
    const isPolice = kind === 'police';
    const isCoupe = kind === 'sedan' && variant % 2 === 0;
    const paint = isTaxi ? 0xeab308 : isPolice ? 0xf1f5f9 : SEDAN_COLORS[variant % SEDAN_COLORS.length];
    const bodyMat = makeSemiRealMat(paint, { roughness: 0.28, metalness: 0.34 });

    const shell = new THREE.Mesh(makeGtBodyShell(1.76, isCoupe), bodyMat);
    shell.castShadow = true;
    shell.receiveShadow = true;
    bodyGroup.add(shell);

    // Wide lower rocker skirts & flared wheel arch lips
    const skirt = new THREE.Mesh(makeFlatBlock(1.92, 0.2, 3.85, 0.04), darkTrimMat);
    skirt.position.set(0, 0.32, 0);
    bodyGroup.add(skirt);

    // Dark tinted cabin glass wrap
    const cabinGlass = new THREE.Mesh(
      makeFlatBlock(1.62, 0.38, isCoupe ? 1.85 : 2.05, 0.06),
      glassMat
    );
    cabinGlass.position.set(0, 1.07, 0.12);
    bodyGroup.add(cabinGlass);

    // Sleek angled windshield & fastback rear glass panels
    const frontGlass = new THREE.Mesh(makeFlatBlock(1.52, 0.56, 0.08, 0.02), glassMat);
    frontGlass.position.set(0, 1.08, -0.78);
    frontGlass.rotation.x = -0.92;
    const rearGlass = new THREE.Mesh(makeFlatBlock(1.5, 0.62, 0.08, 0.02), glassMat);
    rearGlass.position.set(0, 1.08, isCoupe ? 0.96 : 1.04);
    rearGlass.rotation.x = isCoupe ? 0.98 : 0.78;
    bodyGroup.add(frontGlass, rearGlass);

    // Side mirrors
    for (const sx of [-0.98, 0.98]) {
      const mirror = new THREE.Mesh(makeFlatBlock(0.18, 0.11, 0.2, 0.03), bodyMat);
      mirror.position.set(sx, 0.92, -0.58);
      bodyGroup.add(mirror);
    }

    // Subtle integrated rear trunk lip spoiler
    const spoiler = new THREE.Mesh(makeFlatBlock(1.64, 0.07, 0.22, 0.02), darkTrimMat);
    spoiler.position.set(0, 0.89, 2.0);
    bodyGroup.add(spoiler);

    // Sculpted rear diffuser + quad chrome exhaust tips (matches reference white GT coupe!)
    const diffuser = new THREE.Mesh(makeFlatBlock(1.68, 0.24, 0.18, 0.03), darkTrimMat);
    diffuser.position.set(0, 0.36, 2.08);
    bodyGroup.add(diffuser);
    for (const ex of [-0.62, -0.46, 0.46, 0.62]) {
      const tip = new THREE.Mesh(makeFlatPrism(0.055, 0.055, 0.18, 8), chromeMat);
      tip.rotation.x = Math.PI * 0.5;
      tip.position.set(ex, 0.35, 2.15);
      bodyGroup.add(tip);
    }

    // Rear & Front "DSPHU" License Plates
    const rearPlate = new THREE.Mesh(makeFlatBlock(0.58, 0.18, 0.04, 0.01), plateMat);
    rearPlate.position.set(0, 0.56, 2.15);
    const frontPlate = rearPlate.clone();
    frontPlate.position.set(0, 0.48, -2.18);
    bodyGroup.add(rearPlate, frontPlate);

    // Subtle emblem badge on rear trunk center
    const badge = new THREE.Mesh(makeFlatPrism(0.06, 0.06, 0.03, 10), chromeMat);
    badge.rotation.x = Math.PI * 0.5;
    badge.position.set(0, 0.77, 2.13);
    bodyGroup.add(badge);

    // Front grille intake
    const grille = new THREE.Mesh(makeFlatBlock(1.06, 0.22, 0.12, 0.02), darkTrimMat);
    grille.position.set(0, 0.48, -2.14);
    bodyGroup.add(grille);

    // Sculpted LED Headlights + Full-Width GT Taillight Bar
    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(makeFlatBlock(0.46, 0.12, 0.12, 0.02), headlightMat);
      hl.position.set(sx, 0.68, -2.12);
      const tl = new THREE.Mesh(makeFlatBlock(0.52, 0.11, 0.1, 0.02), taillightMat);
      tl.position.set(sx, 0.74, 2.11);
      const sig = new THREE.Mesh(makeFlatBlock(0.14, 0.1, 0.1, 0.02), sx < 0 ? turnLMat : turnRMat);
      sig.position.set(sx * 1.32, 0.68, -2.1);
      bodyGroup.add(hl, tl, sig);
    }
    const tailBar = new THREE.Mesh(makeFlatBlock(1.56, 0.045, 0.08, 0.01), taillightMat);
    tailBar.position.set(0, 0.74, 2.11);
    bodyGroup.add(tailBar);

    if (isTaxi) {
      const taxiTex = makeFlatSignTexture('TAXI', '', '#facc15', '#111827', '#111827');
      const signMat = makeSemiRealMat(0xffffff, {
        map: taxiTex,
        emissive: 0xfacc15,
        emissiveIntensity: 0.45,
        roughness: 0.28,
      });
      const sign = new THREE.Mesh(makeFlatBlock(0.68, 0.22, 0.24, 0.03), signMat);
      sign.position.set(0, 1.44, 0.04);
      bodyGroup.add(sign);
    }

    if (isPolice) {
      const redMat = makeFlatMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.35, roughness: 0.18 });
      const blueMat = makeFlatMat(0x3b82f6, { emissive: 0x2563eb, emissiveIntensity: 0.35, roughness: 0.18 });
      const barBase = new THREE.Mesh(makeFlatBlock(1.12, 0.08, 0.24, 0.02), darkTrimMat);
      barBase.position.set(0, 1.38, 0.02);
      const podL = new THREE.Mesh(makeFlatBlock(0.44, 0.13, 0.2, 0.03), redMat);
      podL.position.set(-0.32, 1.46, 0.02);
      const podR = new THREE.Mesh(makeFlatBlock(0.44, 0.13, 0.2, 0.03), blueMat);
      podR.position.set(0.32, 1.46, 0.02);
      const stripe = new THREE.Mesh(makeFlatBlock(1.92, 0.22, 3.6, 0.02), makeSemiRealMat(0x1e3a8a, { roughness: 0.36 }));
      stripe.position.set(0, 0.56, 0);
      bodyGroup.add(barBase, podL, podR, stripe);

      setSirenActive = (active, elapsedSec) => {
        if (!active) {
          redMat.emissiveIntensity = 0.22;
          blueMat.emissiveIntensity = 0.22;
          return;
        }
        const phase = Math.floor(elapsedSec * 7.5) % 2;
        redMat.emissiveIntensity = phase === 0 ? 3.2 : 0.18;
        blueMat.emissiveIntensity = phase === 1 ? 3.2 : 0.18;
      };
    }

    const wCoords: [number, number, boolean][] = [
      [-0.92, -1.28, true], [0.92, -1.28, true],
      [-0.92, 1.28, false], [0.92, 1.28, false],
    ];
    for (const [wx, wz, steer] of wCoords) {
      const w = makeWheel(0.35, 0.25, tireMat, rimMat, darkTrimMat);
      if (steer) {
        const pv = new THREE.Group();
        pv.position.set(wx, 0.35, wz);
        pv.add(w);
        root.add(pv);
        frontSteerPivots.push(pv);
      } else {
        w.position.set(wx, 0.35, wz);
        root.add(w);
      }
      wheels.push(w);
    }
  }

  return {
    root,
    bodyGroup,
    wheels,
    frontSteerPivots,
    halfWidth,
    halfLength,
    kind,
    setTurnSignal: (dir, elapsedSec) => {
      const blink = Math.floor(elapsedSec * 4) % 2 === 0;
      turnLMat.emissiveIntensity = dir === -1 && blink ? 2.4 : 0.06;
      turnRMat.emissiveIntensity = dir === 1 && blink ? 2.4 : 0.06;
    },
    setBraking: (braking) => {
      taillightMat.emissiveIntensity = braking ? 2.8 : 0.65;
    },
    setSirenActive,
  };
}
