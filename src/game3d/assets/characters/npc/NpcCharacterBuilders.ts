import * as THREE from 'three';
import { NpcRoleKind } from '../../../types';
import { AssetManager, ensureUv2 } from '../../AssetManager';

export interface NpcCharacterRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  role: NpcRoleKind;
  phaseOffset: number;
}

const OUTFIT_COLORS = [
  0xdc2626, // Tết Red Áo Dài
  0xfacc15, // Tết Gold Áo Dài
  0x2563eb, // Blue Casual / Dress
  0xf8fafc, // Crisp White Office Shirt
  0x10b981, // Jade Emerald
  0x3f2e21, // Tailored Blazer Brown
];
const PANTS_COLORS = [0x1e293b, 0x334155, 0x475569, 0x3f2e21];

function makeLathe(pts: [number, number][], segs = 10): THREE.LatheGeometry {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segs
  );
  return ensureUv2(g);
}

/**
 * Anatomically sculpted 3D NPCs (Lathe torso/skirt contours, sculpted jawline head + face map,
 * fabric weave normal maps, varied hair silhouettes, shoes/boots, and Vietnamese Áo Dài & Nón Lá).
 */
export function buildNpcCharacter(
  role: NpcRoleKind,
  variantIndex: number,
  assets: AssetManager
): NpcCharacterRig {
  const root = new THREE.Group();
  root.name = `npc_char_${role}`;

  const skinMat = assets.getOrCreateMaterial('char_skin', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xe7b692, roughness: 0.64 });
    m.userData.shared = true;
    return m;
  });

  const faceMat = assets.getOrCreateMaterial('char_face', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.shipperFaceAlbedo,
      roughness: 0.6,
    });
    m.userData.shared = true;
    return m;
  });

  const isTetAoDai = role === 'pedestrian' && variantIndex % 3 === 0;
  const isSkirtOutfit =
    role === 'pedestrian' && !isTetAoDai && variantIndex % 2 === 1;
  const hasNonLa =
    (role === 'pedestrian' || role === 'customer') && variantIndex % 4 === 0;

  const shirtHex =
    role === 'traffic_police'
      ? 0xeab308
      : role === 'store_staff'
      ? 0x059669
      : OUTFIT_COLORS[variantIndex % OUTFIT_COLORS.length];
  const pantsHex = isTetAoDai
    ? 0xf8fafc
    : role === 'traffic_police'
    ? 0x713f12
    : PANTS_COLORS[variantIndex % PANTS_COLORS.length];

  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtHex,
    normalMap: assets.textures.fabricWeaveNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    aoMap: assets.textures.surfaceAoSoft,
    aoMapIntensity: 0.4,
    roughness: 0.7,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsHex,
    normalMap: assets.textures.fabricWeaveNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.74,
  });
  const shoeMat = assets.getOrCreateMaterial('npc_shoe_leather', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x171717,
      normalMap: assets.textures.leatherGrainNormal,
      roughness: 0.55,
    });
    m.userData.shared = true;
    return m;
  });
  const hairMat = assets.getOrCreateMaterial(
    `npc_hair_${variantIndex % 4}`,
    () => {
      const palette = [0x111827, 0xb45309, 0x3b2514, 0xc2410c];
      const m = new THREE.MeshStandardMaterial({
        color: palette[variantIndex % palette.length],
        roughness: 0.72,
      });
      m.userData.shared = true;
      return m;
    }
  );

  // Shared sculpted Lathe geometries (zero plain sphere heads or straight cubes)
  const torsoGeo = assets.getOrCreateGeometry('npc_torso_v2', () => {
    const g = makeLathe(
      [
        [0.125, -0.22],
        [0.115, -0.05],
        [0.145, 0.1],
        [0.165, 0.2],
        [0.065, 0.24],
      ],
      10
    );
    g.scale(1.06, 1, 0.68);
    g.userData.shared = true;
    return g;
  });

  const headGeo = assets.getOrCreateGeometry('npc_head_v2', () => {
    const g = makeLathe(
      [
        [0.01, -0.095],
        [0.056, -0.075],
        [0.088, -0.02],
        [0.096, 0.035],
        [0.084, 0.085],
        [0.015, 0.105],
      ],
      10
    );
    g.scale(0.88, 1.0, 1.02);
    g.rotateY(Math.PI);
    g.userData.shared = true;
    return g;
  });

  const armGeo = assets.getOrCreateGeometry('npc_arm_v2', () => {
    const g = makeLathe(
      [
        [0.045, 0.0],
        [0.042, -0.16],
        [0.032, -0.34],
        [0.028, -0.4],
      ],
      8
    );
    g.userData.shared = true;
    return g;
  });

  const legGeo = assets.getOrCreateGeometry('npc_leg_v2', () => {
    const g = makeLathe(
      [
        [0.064, 0.0],
        [0.058, -0.36],
        [0.048, -0.68],
        [0.046, -0.78],
      ],
      8
    );
    g.userData.shared = true;
    return g;
  });

  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  root.add(torso);

  if (isTetAoDai) {
    const aoDaiFlap = new THREE.Mesh(
      assets.getOrCreateGeometry('npc_aodai_flap_v2', () => {
        const g = makeLathe(
          [
            [0.21, -0.28],
            [0.17, 0.0],
            [0.125, 0.28],
          ],
          10
        );
        g.scale(1.0, 1, 0.74);
        g.userData.shared = true;
        return g;
      }),
      shirtMat
    );
    aoDaiFlap.position.set(0, 0.64, 0);
    root.add(aoDaiFlap);
  } else if (isSkirtOutfit) {
    const skirt = new THREE.Mesh(
      assets.getOrCreateGeometry('npc_skirt_v2', () => {
        const g = makeLathe(
          [
            [0.175, -0.22],
            [0.15, 0.0],
            [0.125, 0.18],
          ],
          10
        );
        g.scale(1.05, 1, 0.76);
        g.userData.shared = true;
        return g;
      }),
      pantsMat
    );
    skirt.position.set(0, 0.76, 0);
    root.add(skirt);
  }

  if (role === 'store_staff') {
    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 0.46, 8, 1, true, -0.8, 1.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
    );
    apron.position.set(0, 1.0, 0.01);
    apron.rotation.y = Math.PI;
    root.add(apron);
  }

  const head = new THREE.Mesh(headGeo, faceMat);
  head.position.set(0, 1.48, 0);
  head.castShadow = true;
  root.add(head);

  if (role === 'traffic_police') {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.125, 0.085, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    cap.position.set(0, 1.58, 0);
    const visorPeak = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.015, 0.08),
      shoeMat
    );
    visorPeak.position.set(0, 1.545, -0.11);
    root.add(cap, visorPeak);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hair.scale.set(0.92, 1.0, 1.06);
    hair.position.set(0, 1.505, 0.01);
    root.add(hair);

    if (variantIndex % 3 === 1) {
      // Sculpted ponytail / bob hair back
      const pony = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.036, 0.14, 3, 6),
        hairMat
      );
      pony.position.set(0, 1.45, 0.11);
      pony.rotation.x = 0.25;
      root.add(pony);
    }

    if (hasNonLa) {
      const nonLa = new THREE.Mesh(
        assets.getOrCreateGeometry('npc_non_la', () => {
          const g = new THREE.ConeGeometry(0.24, 0.14, 12, 1, true);
          g.userData.shared = true;
          return g;
        }),
        assets.getOrCreateMaterial('npc_nonla_mat', () => {
          const m = new THREE.MeshStandardMaterial({
            color: 0xe6cfa3,
            roughness: 0.85,
            side: THREE.DoubleSide,
          });
          m.userData.shared = true;
          return m;
        })
      );
      nonLa.position.set(0, 1.63, 0);
      root.add(nonLa);
    }
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.205, 1.32, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  const leftHand = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.026, 0.035, 3, 6),
    skinMat
  );
  leftHand.position.y = -0.43;
  leftArm.add(leftArmMesh, leftHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.205, 1.32, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  const rightHand = leftHand.clone();
  rightArm.add(rightArmMesh, rightHand);

  const legUseMat = isSkirtOutfit ? skinMat : pantsMat;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.09, 0.86, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, legUseMat);
  const leftShoe = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.036, 0.09, 3, 6),
    shoeMat
  );
  leftShoe.rotation.x = Math.PI / 2;
  leftShoe.position.set(0, -0.82, -0.03);
  leftLeg.add(leftLegMesh, leftShoe);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.09, 0.86, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, legUseMat);
  const rightShoe = leftShoe.clone();
  rightLeg.add(rightLegMesh, rightShoe);

  root.add(leftArm, rightArm, leftLeg, rightLeg);

  return {
    root,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    role,
    phaseOffset: (variantIndex * 1.37) % (Math.PI * 2),
  };
}
