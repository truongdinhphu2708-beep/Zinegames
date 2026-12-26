import * as THREE from 'three';
import { makeFlatBlock, makeFlatMat, makeFlatPolyBall, makeFlatPrism } from './lowPolyGeo';

export type LowPolyPose = 'idle' | 'walk' | 'run' | 'jump' | 'wave' | 'talking';

export interface LowPolyCharacterStyle {
  skin: number;
  hair: number;
  top: number;
  bottom: number;
  shoe: number;
  accent?: number;
  hairStyle?: 'short' | 'ponytail' | 'cap' | 'bun';
  scale?: number;
}

export interface LowPolyCharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  topMat: THREE.MeshStandardMaterial;
  bottomMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  phaseOffset: number;
}

// Shared low-poly reusable limb/head geometries (created lazily once)
let sharedGeos: {
  torso: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  armUpper: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  shoe: THREE.BufferGeometry;
  hairCap: THREE.BufferGeometry;
  hairBun: THREE.BufferGeometry;
  capBrim: THREE.BufferGeometry;
} | null = null;

function getSharedGeos() {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    torso: makeFlatBlock(0.44, 0.6, 0.25, 0.045),
    pelvis: makeFlatBlock(0.4, 0.2, 0.23, 0.04),
    head: makeFlatPolyBall(0.175, 1, 0.025, 2),
    eye: makeFlatPolyBall(0.024, 0, 0, 1),
    armUpper: makeFlatPrism(0.062, 0.076, 0.54, 7),
    hand: makeFlatPolyBall(0.06, 0, 0, 3),
    leg: makeFlatPrism(0.078, 0.095, 0.62, 7),
    shoe: makeFlatBlock(0.16, 0.11, 0.28, 0.03),
    hairCap: makeFlatPolyBall(0.19, 1, 0.035, 7),
    hairBun: makeFlatPolyBall(0.088, 0, 0.04, 9),
    capBrim: makeFlatBlock(0.24, 0.04, 0.17, 0.012),
  };
  return sharedGeos;
}

export const LOWPOLY_NPC_STYLES: LowPolyCharacterStyle[] = [
  { skin: 0xdcb291, hair: 0x1c1c21, top: 0x2c3e50, bottom: 0x1f2937, shoe: 0xe5e7eb, accent: 0xd97706, hairStyle: 'short' },
  { skin: 0xd5a480, hair: 0x3b281c, top: 0x4b5d67, bottom: 0x2b3440, shoe: 0xf1f5f9, accent: 0x94a3b8, hairStyle: 'ponytail' },
  { skin: 0xe0ba98, hair: 0x171b24, top: 0x354f52, bottom: 0x1e293b, shoe: 0x2f2623, accent: 0xb45309, hairStyle: 'cap' },
  { skin: 0xc99672, hair: 0x2c1e14, top: 0x7c3f3f, bottom: 0x334155, shoe: 0xe5e7eb, accent: 0xd4a373, hairStyle: 'bun' },
  { skin: 0xdfba9b, hair: 0x4a2f1d, top: 0x3e4c59, bottom: 0x1f242c, shoe: 0xdcdcdc, accent: 0x60a5fa, hairStyle: 'short' },
  { skin: 0xc8926d, hair: 0x14171c, top: 0x8f6b4a, bottom: 0x262c36, shoe: 0xe5e7eb, accent: 0x52796f, hairStyle: 'cap' },
];

/**
 * Builds a joyful cartoon-style low-poly human character facing -Z
 * with chunky proportions, flat shading, crisp silhouette & smooth limb rigs.
 */
export function buildLowPolyCharacter(
  style: LowPolyCharacterStyle,
  phaseOffset = 0
): LowPolyCharacterRig {
  const g = getSharedGeos();
  const root = new THREE.Group();
  root.scale.setScalar(style.scale ?? 1.0);

  const skinMat = makeFlatMat(style.skin, { roughness: 0.78 });
  const hairMat = makeFlatMat(style.hair, { roughness: 0.85 });
  const topMat = makeFlatMat(style.top, { roughness: 0.76 });
  const bottomMat = makeFlatMat(style.bottom, { roughness: 0.82 });
  const shoeMat = makeFlatMat(style.shoe, { roughness: 0.55 });
  const accentMat = makeFlatMat(style.accent ?? 0xf7c948, { roughness: 0.5 });
  const eyeMat = makeFlatMat(0x1f2430, { roughness: 0.25 });

  // Body pivot (sits above legs)
  const body = new THREE.Group();
  body.position.y = 0.72;
  root.add(body);

  const pelvis = new THREE.Mesh(g.pelvis, bottomMat);
  pelvis.position.y = 0.04;
  pelvis.castShadow = true;
  body.add(pelvis);

  const torso = new THREE.Mesh(g.torso, topMat);
  torso.position.y = 0.4;
  torso.castShadow = true;
  body.add(torso);

  // Cute accent badge/stripe on shirt front (-Z)
  const badge = new THREE.Mesh(makeFlatBlock(0.14, 0.09, 0.04, 0.01), accentMat);
  badge.position.set(0.11, 0.49, -0.14);
  body.add(badge);

  // Cartoon-proportioned head
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  body.add(head);

  const skull = new THREE.Mesh(g.head, skinMat);
  skull.position.y = 0.2;
  skull.castShadow = true;
  head.add(skull);

  // Expressive dark dot eyes facing -Z
  const eyeL = new THREE.Mesh(g.eye, eyeMat);
  eyeL.position.set(-0.062, 0.21, -0.156);
  const eyeR = new THREE.Mesh(g.eye, eyeMat);
  eyeR.position.set(0.062, 0.21, -0.156);
  head.add(eyeL, eyeR);

  // Stylized Hair / Cap silhouette
  const hairMesh = new THREE.Mesh(g.hairCap, style.hairStyle === 'cap' ? accentMat : hairMat);
  hairMesh.position.set(0, 0.255, 0.015);
  hairMesh.scale.set(1.02, 0.78, 1.04);
  hairMesh.castShadow = true;
  head.add(hairMesh);

  if (style.hairStyle === 'cap') {
    const brim = new THREE.Mesh(g.capBrim, accentMat);
    brim.position.set(0, 0.255, -0.175);
    brim.rotation.x = 0.12;
    head.add(brim);
  } else if (style.hairStyle === 'ponytail' || style.hairStyle === 'bun') {
    const bun = new THREE.Mesh(g.hairBun, hairMat);
    bun.position.set(0, style.hairStyle === 'bun' ? 0.36 : 0.2, 0.18);
    head.add(bun);
  }

  // Arms
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.31, 0.62, 0);
    const armMesh = new THREE.Mesh(g.armUpper, topMat);
    armMesh.position.y = -0.24;
    armMesh.castShadow = true;
    const handMesh = new THREE.Mesh(g.hand, skinMat);
    handMesh.position.y = -0.5;
    pivot.add(armMesh, handMesh);
    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13, 0.68, 0);
    const legMesh = new THREE.Mesh(g.leg, bottomMat);
    legMesh.position.y = -0.3;
    legMesh.castShadow = true;
    const shoeMesh = new THREE.Mesh(g.shoe, shoeMat);
    shoeMesh.position.set(0, -0.62, -0.05);
    shoeMesh.castShadow = true;
    pivot.add(legMesh, shoeMesh);
    root.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    topMat,
    bottomMat,
    shoeMat,
    accentMat,
    phaseOffset,
  };
}

export function animateLowPolyCharacter(
  rig: LowPolyCharacterRig,
  pose: LowPolyPose,
  elapsedSec: number
): void {
  const t = elapsedSec + rig.phaseOffset;
  rig.body.position.set(0, 0.72, 0);
  rig.body.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0.06);
  rig.rightArm.rotation.set(0, 0, -0.06);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);

  if (pose === 'idle') {
    const breathe = Math.sin(t * 2.2) * 0.018;
    rig.body.position.y = 0.72 + breathe;
    rig.head.rotation.y = Math.sin(t * 0.9) * 0.08;
    rig.leftArm.rotation.z = 0.1 + breathe * 1.4;
    rig.rightArm.rotation.z = -0.1 - breathe * 1.4;
  } else if (pose === 'walk') {
    const swing = Math.sin(t * 7.2);
    const bounce = Math.abs(Math.cos(t * 7.2)) * 0.055;
    rig.body.position.y = 0.72 + bounce;
    rig.body.rotation.z = swing * 0.04;
    rig.leftLeg.rotation.x = swing * 0.62;
    rig.rightLeg.rotation.x = -swing * 0.62;
    rig.leftArm.rotation.x = -swing * 0.56;
    rig.rightArm.rotation.x = swing * 0.56;
  } else if (pose === 'run') {
    const swing = Math.sin(t * 12.2);
    const bounce = Math.abs(Math.cos(t * 12.2)) * 0.11;
    rig.body.position.y = 0.73 + bounce;
    rig.body.rotation.x = 0.18;
    rig.leftLeg.rotation.x = swing * 0.95;
    rig.rightLeg.rotation.x = -swing * 0.95;
    rig.leftArm.rotation.x = -swing * 0.92;
    rig.rightArm.rotation.x = swing * 0.92;
  } else if (pose === 'jump') {
    rig.body.position.y = 0.78;
    rig.body.rotation.x = 0.1;
    rig.leftLeg.rotation.x = 0.52;
    rig.rightLeg.rotation.x = -0.32;
    rig.leftArm.rotation.x = -1.65;
    rig.rightArm.rotation.x = -1.45;
  } else if (pose === 'wave') {
    rig.body.position.y = 0.72 + Math.sin(t * 3) * 0.02;
    rig.rightArm.rotation.x = -2.5;
    rig.rightArm.rotation.z = -0.35 + Math.sin(t * 7.5) * 0.35;
    rig.head.rotation.y = Math.sin(t * 1.6) * 0.1;
  } else if (pose === 'talking') {
    rig.head.rotation.y = Math.sin(t * 3.1) * 0.12;
    rig.rightArm.rotation.x = -0.8 + Math.sin(t * 5.2) * 0.25;
    rig.leftArm.rotation.x = -0.45 + Math.cos(t * 4.2) * 0.18;
  }
}
