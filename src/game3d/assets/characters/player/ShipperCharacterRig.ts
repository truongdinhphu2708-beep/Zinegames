import * as THREE from 'three';
import { ShipperAnimState } from '../../../types';
import { AssetManager, ensureUv2 } from '../../AssetManager';

export interface ShipperRigController {
  root: THREE.Group;
  handPackageSlot: THREE.Group;
  mixer: THREE.AnimationMixer;
  setState: (next: ShipperAnimState, fadeSec?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function makeEulerTrack(
  nodeName: string,
  times: number[],
  eulers: [number, number, number][]
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function makePosTrack(
  nodeName: string,
  times: number[],
  positions: [number, number, number][]
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

function makeLatheProfile(pts: [number, number][], segs = 12): THREE.LatheGeometry {
  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segs
  );
  return ensureUv2(geo);
}

/**
 * Anatomically sculpted 3D Shipper Rig (zero sphere heads or box limbs):
 * - Sculpted Lathe jawline/cranium head with face texture, nose bridge & ears
 * - Shoei-style full-face helmet with chin vent, side visor pivot plates, strap & clear visor
 * - Polo shirt with collar, front button placket, cloth weave normal & AO
 * - Contoured thermal backpack with shoulder straps & chest buckle
 * - Sculpted trousers with knee pleats & multi-part rubber-sole sneakers
 * - Full 10-clip hierarchical skeletal animation system aligned cleanly to motorcycle seat & grips
 */
export function buildShipperCharacterRig(assets: AssetManager): ShipperRigController {
  const root = new THREE.Group();
  root.name = 'shipper_character_root';

  const skinMat = assets.getOrCreateMaterial('char_skin', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xe7b692,
      roughness: 0.62,
      metalness: 0.02,
    });
    m.userData.shared = true;
    return m;
  });

  const faceMat = assets.getOrCreateMaterial('char_face', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.shipperFaceAlbedo,
      roughness: 0.58,
      metalness: 0.02,
    });
    m.userData.shared = true;
    return m;
  });

  const jacketMat = assets.getOrCreateMaterial('shipper_jacket', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xd93829,
      normalMap: assets.textures.fabricWeaveNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.45,
      roughness: 0.72,
    });
    m.userData.shared = true;
    return m;
  });

  const collarMat = assets.getOrCreateMaterial('shipper_accent', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      normalMap: assets.textures.fabricWeaveNormal,
      roughness: 0.62,
    });
    m.userData.shared = true;
    return m;
  });

  const pantsMat = assets.getOrCreateMaterial('shipper_pants', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x3b5278,
      normalMap: assets.textures.fabricWeaveNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.5,
      roughness: 0.78,
    });
    m.userData.shared = true;
    return m;
  });

  const shoeUpperMat = assets.getOrCreateMaterial('shipper_shoes', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      normalMap: assets.textures.leatherGrainNormal,
      roughness: 0.52,
    });
    m.userData.shared = true;
    return m;
  });

  const soleRubberMat = assets.getOrCreateMaterial('shipper_sole_rubber', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
    });
    m.userData.shared = true;
    return m;
  });

  const strapNylonMat = assets.getOrCreateMaterial('shipper_strap_nylon', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x111827,
      normalMap: assets.textures.fabricWeaveNormal,
      roughness: 0.75,
    });
    m.userData.shared = true;
    return m;
  });

  const gloveMat = assets.getOrCreateMaterial('shipper_gloves', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x171717,
      normalMap: assets.textures.leatherGrainNormal,
      roughness: 0.6,
    });
    m.userData.shared = true;
    return m;
  });

  const helmetMat = assets.getOrCreateMaterial('shipper_helmet', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0x18181b,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 0.96,
      clearcoatRoughness: 0.08,
    });
    m.userData.shared = true;
    return m;
  });

  const visorMat = assets.getOrCreateMaterial('shipper_helmet_visor', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.45,
    });
    m.userData.shared = true;
    return m;
  });

  // Bone hierarchy (ground pivot y = 0)
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.set(0, 0.92, 0);
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(
    assets.getOrCreateGeometry('shipper_pelvis_v2', () => {
      const g = makeLatheProfile(
        [
          [0.01, -0.09],
          [0.145, -0.05],
          [0.155, 0.02],
          [0.14, 0.09],
          [0.01, 0.09],
        ],
        12
      );
      g.scale(1.06, 1, 0.74);
      g.userData.shared = true;
      return g;
    }),
    pantsMat
  );
  hips.add(pelvisMesh);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  // Sculpted athletic polo torso with waist-to-chest contour + fabric drape
  const torsoMesh = new THREE.Mesh(
    assets.getOrCreateGeometry('shipper_torso_v2', () => {
      const g = makeLatheProfile(
        [
          [0.135, 0.0],
          [0.145, 0.09],
          [0.165, 0.2],
          [0.185, 0.32],
          [0.155, 0.39],
          [0.07, 0.41],
        ],
        12
      );
      g.scale(1.08, 1, 0.68);
      g.userData.shared = true;
      return g;
    }),
    jacketMat
  );
  torsoMesh.castShadow = true;
  spine.add(torsoMesh);

  // Polo front placket & yellow safety chest stripe
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.14, 0.016),
    collarMat
  );
  placket.position.set(0, 0.31, -0.118);
  spine.add(placket);

  const vestStripe = new THREE.Mesh(
    assets.getOrCreateGeometry('shipper_stripe_v2', () => {
      const g = ensureUv2(new THREE.CylinderGeometry(0.168, 0.162, 0.038, 12));
      g.scale(1.1, 1, 0.71);
      g.userData.shared = true;
      return g;
    }),
    collarMat
  );
  vestStripe.position.set(0, 0.18, 0);
  spine.add(vestStripe);

  // Molded Beveled Thermal Delivery Backpack + Shoulder & Chest Harness Straps (image #2 & #7)
  const packShape = new THREE.Shape();
  packShape.moveTo(-0.14, -0.18);
  packShape.lineTo(0.14, -0.18);
  packShape.lineTo(0.125, 0.17);
  packShape.lineTo(-0.125, 0.17);
  packShape.closePath();
  const packGeo = assets.getOrCreateGeometry('shipper_pack_v2', () => {
    const g = ensureUv2(
      new THREE.ExtrudeGeometry(packShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 2,
      })
    );
    g.center();
    g.userData.shared = true;
    return g;
  });
  const backpack = new THREE.Mesh(packGeo, jacketMat);
  backpack.position.set(0, 0.22, 0.2);
  backpack.castShadow = true;
  spine.add(backpack);

  // Shoulder straps & chest buckle
  for (const sx of [-0.11, 0.11]) {
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.016, 5, 10, Math.PI * 1.15),
      strapNylonMat
    );
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = 0.25;
    strap.position.set(sx, 0.26, 0.02);
    spine.add(strap);
  }
  const chestStrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.024, 0.02),
    strapNylonMat
  );
  chestStrap.position.set(0, 0.26, -0.115);
  spine.add(chestStrap);

  const chest = new THREE.Group();
  chest.name = 'chest';
  chest.position.set(0, 0.39, 0);
  spine.add(chest);

  // Polo collar ring around neck
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.018, 6, 12),
    collarMat
  );
  collarRing.rotation.x = Math.PI / 2 + 0.15;
  collarRing.position.set(0, 0.015, 0);
  chest.add(collarRing);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.03, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.058, 0.09, 10),
    skinMat
  );
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.09, 0);
  neck.add(head);

  // Sculpted Anatomical Head (jawline -> cheekbone -> cranium Lathe profile + nose bridge + ears!)
  const headGeo = assets.getOrCreateGeometry('shipper_head_sculpt', () => {
    const g = makeLatheProfile(
      [
        [0.01, -0.02],
        [0.058, 0.0], // chin
        [0.088, 0.035], // jaw
        [0.098, 0.08], // cheekbones
        [0.102, 0.125], // brow
        [0.086, 0.17], // crown
        [0.02, 0.19],
      ],
      14
    );
    g.scale(0.88, 1.0, 1.04);
    g.rotateY(Math.PI); // align U=0.5 face center toward -Z
    g.userData.shared = true;
    return g;
  });
  const headFace = new THREE.Mesh(headGeo, faceMat);
  head.add(headFace);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.016, 0.04, 5),
    skinMat
  );
  nose.rotation.x = -Math.PI * 0.42;
  nose.position.set(0, 0.082, -0.102);
  head.add(nose);

  for (const ex of [-0.092, 0.092]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.026, 3, 6), skinMat);
    ear.position.set(ex, 0.088, 0.005);
    head.add(ear);
  }

  // Shoei-style full-face aero helmet shell + chin guard + intake vent + visor pivot plates + clear visor (image #6!)
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
    helmetMat
  );
  helmetShell.scale.set(0.95, 1.04, 1.14);
  helmetShell.position.set(0, 0.096, 0.012);
  helmetShell.castShadow = true;

  const chinBar = new THREE.Mesh(
    new THREE.TorusGeometry(0.114, 0.026, 6, 12, Math.PI),
    helmetMat
  );
  chinBar.rotation.x = Math.PI / 2;
  chinBar.rotation.z = Math.PI;
  chinBar.position.set(0, 0.015, -0.022);

  const chinVent = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.028, 0.03),
    strapNylonMat
  );
  chinVent.position.set(0, 0.018, -0.135);

  const chinStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.008, 4, 10, Math.PI),
    strapNylonMat
  );
  chinStrap.rotation.z = Math.PI;
  chinStrap.rotation.y = Math.PI / 2;
  chinStrap.position.set(0, 0.03, -0.01);

  for (const px of [-0.135, 0.135]) {
    const pivotPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.014, 8),
      strapNylonMat
    );
    pivotPlate.rotation.z = Math.PI / 2;
    pivotPlate.position.set(px, 0.088, -0.02);
    head.add(pivotPlate);
  }

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.145,
      0.143,
      0.088,
      14,
      1,
      true,
      Math.PI * 0.68,
      Math.PI * 0.64
    ),
    visorMat
  );
  visor.position.set(0, 0.086, -0.018);
  head.add(helmetShell, chinBar, chinVent, chinStrap, visor);

  // Sculpted Lathe Arms + Elbow Joint + Multi-Part Gloved Hand
  const buildArm = (side: -1 | 1, prefix: string) => {
    const shoulder = new THREE.Group();
    shoulder.name = `${prefix}Shoulder`;
    shoulder.position.set(side * 0.215, -0.01, 0);
    chest.add(shoulder);

    const sleeveGeo = assets.getOrCreateGeometry('shipper_sleeve_v2', () => {
      const g = makeLatheProfile(
        [
          [0.056, 0.0],
          [0.062, -0.08],
          [0.055, -0.17],
          [0.044, -0.21],
        ],
        8
      );
      g.userData.shared = true;
      return g;
    });
    const sleeve = new THREE.Mesh(sleeveGeo, jacketMat);
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const elbow = new THREE.Group();
    elbow.name = `${prefix}Elbow`;
    elbow.position.set(0, -0.22, 0);
    shoulder.add(elbow);

    const forearmGeo = assets.getOrCreateGeometry('shipper_forearm_v2', () => {
      const g = makeLatheProfile(
        [
          [0.042, 0.0],
          [0.04, -0.1],
          [0.032, -0.2],
        ],
        8
      );
      g.userData.shared = true;
      return g;
    });
    const forearm = new THREE.Mesh(forearmGeo, skinMat);

    // Sculpted palm + thumb glove
    const palm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.028, 0.045, 4, 8),
      gloveMat
    );
    palm.scale.set(0.85, 1.0, 1.25);
    palm.position.set(0, -0.225, -0.01);
    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.024, 3, 6),
      gloveMat
    );
    thumb.position.set(-side * 0.022, -0.22, -0.025);
    thumb.rotation.z = side * 0.5;
    elbow.add(forearm, palm, thumb);

    return { shoulder, elbow };
  };

  buildArm(-1, 'left');
  const rightArm = buildArm(1, 'right');

  const handPackageSlot = new THREE.Group();
  handPackageSlot.position.set(-0.2, -0.28, -0.24);
  rightArm.elbow.add(handPackageSlot);

  // Sculpted Trousers with Knee Creases + Multi-Part Sneakers
  const buildLeg = (side: -1 | 1, prefix: string) => {
    const hip = new THREE.Group();
    hip.name = `${prefix}Hip`;
    hip.position.set(side * 0.098, -0.04, 0);
    hips.add(hip);

    const thighGeo = assets.getOrCreateGeometry('shipper_thigh_v2', () => {
      const g = makeLatheProfile(
        [
          [0.074, 0.0],
          [0.078, -0.14],
          [0.068, -0.28],
          [0.058, -0.39],
        ],
        8
      );
      g.userData.shared = true;
      return g;
    });
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.name = `${prefix}Knee`;
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    const shinGeo = assets.getOrCreateGeometry('shipper_shin_v2', () => {
      const g = makeLatheProfile(
        [
          [0.056, 0.0],
          [0.06, -0.12],
          [0.054, -0.26],
          [0.058, -0.36],
        ],
        8
      );
      g.userData.shared = true;
      return g;
    });
    const shin = new THREE.Mesh(shinGeo, pantsMat);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.4, -0.04);
    const shoeUpper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.044, 0.11, 4, 8),
      shoeUpperMat
    );
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(0.95, 1.0, 0.75);
    const shoeSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.022, 0.19),
      soleRubberMat
    );
    shoeSole.position.y = -0.025;
    shoeGroup.add(shoeUpper, shoeSole);
    shoeUpper.castShadow = true;

    knee.add(shin, shoeGroup);
    return { hip, knee };
  };

  buildLeg(-1, 'left');
  buildLeg(1, 'right');

  // AnimationMixer + 10 Clips (pose aligned so hands grip handlebars cleanly & feet rest on footpegs/floorboard)
  const mixer = new THREE.AnimationMixer(root);

  const ridingPose = (
    leanAngle: number,
    armExtend: number,
    torsoForward: number,
    name: string
  ) =>
    new THREE.AnimationClip(name, 1.0, [
      makePosTrack(
        'hips',
        [0, 0.5, 1.0],
        [
          [0, 0.78, 0.08],
          [0, 0.79, 0.08],
          [0, 0.78, 0.08],
        ]
      ),
      makeEulerTrack(
        'hips',
        [0, 1.0],
        [
          [0, 0, leanAngle],
          [0, 0, leanAngle],
        ]
      ),
      makeEulerTrack(
        'spine',
        [0, 1.0],
        [
          [-torsoForward, 0, leanAngle * 0.4],
          [-torsoForward, 0, leanAngle * 0.4],
        ]
      ),
      makeEulerTrack(
        'leftShoulder',
        [0, 1.0],
        [
          [0.98 + armExtend, 0.08, 0.1],
          [0.98 + armExtend, 0.08, 0.1],
        ]
      ),
      makeEulerTrack(
        'rightShoulder',
        [0, 1.0],
        [
          [0.98 + armExtend, -0.08, -0.1],
          [0.98 + armExtend, -0.08, -0.1],
        ]
      ),
      makeEulerTrack(
        'leftElbow',
        [0, 1.0],
        [
          [0.44, 0, 0],
          [0.44, 0, 0],
        ]
      ),
      makeEulerTrack(
        'rightElbow',
        [0, 1.0],
        [
          [0.44, 0, 0],
          [0.44, 0, 0],
        ]
      ),
      makeEulerTrack(
        'leftHip',
        [0, 1.0],
        [
          [1.12, 0.14, -0.22],
          [1.12, 0.14, -0.22],
        ]
      ),
      makeEulerTrack(
        'rightHip',
        [0, 1.0],
        [
          [1.12, -0.14, 0.22],
          [1.12, -0.14, 0.22],
        ]
      ),
      makeEulerTrack(
        'leftKnee',
        [0, 1.0],
        [
          [-1.32, 0, 0],
          [-1.32, 0, 0],
        ]
      ),
      makeEulerTrack(
        'rightKnee',
        [0, 1.0],
        [
          [-1.32, 0, 0],
          [-1.32, 0, 0],
        ]
      ),
    ]);

  const clips: Record<ShipperAnimState, THREE.AnimationClip> = {
    Idle: new THREE.AnimationClip('Idle', 1.6, [
      makePosTrack(
        'hips',
        [0, 0.8, 1.6],
        [
          [0, 0.92, 0],
          [0, 0.935, 0],
          [0, 0.92, 0],
        ]
      ),
      makeEulerTrack(
        'spine',
        [0, 0.8, 1.6],
        [
          [-0.03, 0, 0],
          [0.01, 0, 0],
          [-0.03, 0, 0],
        ]
      ),
      makeEulerTrack(
        'leftShoulder',
        [0, 0.8, 1.6],
        [
          [0.08, 0, 0.08],
          [0.04, 0, 0.1],
          [0.08, 0, 0.08],
        ]
      ),
      makeEulerTrack(
        'rightShoulder',
        [0, 0.8, 1.6],
        [
          [0.08, 0, -0.08],
          [0.04, 0, -0.1],
          [0.08, 0, -0.08],
        ]
      ),
      makeEulerTrack('leftElbow', [0, 1.6], [[0.2, 0, 0], [0.2, 0, 0]]),
      makeEulerTrack('rightElbow', [0, 1.6], [[0.2, 0, 0], [0.2, 0, 0]]),
      makeEulerTrack('leftHip', [0, 1.6], [[0, 0, 0], [0, 0, 0]]),
      makeEulerTrack('rightHip', [0, 1.6], [[0, 0, 0], [0, 0, 0]]),
      makeEulerTrack('leftKnee', [0, 1.6], [[0, 0, 0], [0, 0, 0]]),
      makeEulerTrack('rightKnee', [0, 1.6], [[0, 0, 0], [0, 0, 0]]),
    ]),
    Riding: ridingPose(0, 0, 0.2, 'Riding'),
    Accelerating: ridingPose(0, 0.12, 0.36, 'Accelerating'),
    Braking: ridingPose(0, -0.12, 0.08, 'Braking'),
    TurningLeft: ridingPose(0.18, 0.04, 0.22, 'TurningLeft'),
    TurningRight: ridingPose(-0.18, 0.04, 0.22, 'TurningRight'),
    GettingOff: new THREE.AnimationClip('GettingOff', 0.8, [
      makePosTrack(
        'hips',
        [0, 0.4, 0.8],
        [
          [0, 0.82, 0.05],
          [-0.25, 0.96, 0],
          [-0.45, 0.92, 0],
        ]
      ),
      makeEulerTrack(
        'leftHip',
        [0, 0.4, 0.8],
        [
          [1.1, 0, -0.18],
          [0.35, 0, -0.45],
          [0, 0, 0],
        ]
      ),
      makeEulerTrack(
        'rightHip',
        [0, 0.4, 0.8],
        [
          [1.1, 0, 0.18],
          [0.7, 0, 0.35],
          [0, 0, 0],
        ]
      ),
    ]),
    Walking: new THREE.AnimationClip('Walking', 0.8, [
      makePosTrack(
        'hips',
        [0, 0.2, 0.4, 0.6, 0.8],
        [
          [0, 0.9, 0],
          [0, 0.94, 0],
          [0, 0.9, 0],
          [0, 0.94, 0],
          [0, 0.9, 0],
        ]
      ),
      makeEulerTrack(
        'leftHip',
        [0, 0.2, 0.4, 0.6, 0.8],
        [
          [0.52, 0, 0],
          [0, 0, 0],
          [-0.45, 0, 0],
          [0, 0, 0],
          [0.52, 0, 0],
        ]
      ),
      makeEulerTrack(
        'rightHip',
        [0, 0.2, 0.4, 0.6, 0.8],
        [
          [-0.45, 0, 0],
          [0, 0, 0],
          [0.52, 0, 0],
          [0, 0, 0],
          [-0.45, 0, 0],
        ]
      ),
      makeEulerTrack(
        'leftKnee',
        [0, 0.2, 0.4, 0.6, 0.8],
        [
          [-0.12, 0, 0],
          [-0.55, 0, 0],
          [-0.2, 0, 0],
          [-0.08, 0, 0],
          [-0.12, 0, 0],
        ]
      ),
      makeEulerTrack(
        'rightKnee',
        [0, 0.2, 0.4, 0.6, 0.8],
        [
          [-0.2, 0, 0],
          [-0.08, 0, 0],
          [-0.12, 0, 0],
          [-0.55, 0, 0],
          [-0.2, 0, 0],
        ]
      ),
      makeEulerTrack(
        'leftShoulder',
        [0, 0.4, 0.8],
        [
          [-0.35, 0, 0.08],
          [0.35, 0, 0.08],
          [-0.35, 0, 0.08],
        ]
      ),
      makeEulerTrack(
        'rightShoulder',
        [0, 0.4, 0.8],
        [
          [0.35, 0, -0.08],
          [-0.35, 0, -0.08],
          [0.35, 0, -0.08],
        ]
      ),
    ]),
    PickingUpPackage: new THREE.AnimationClip('PickingUpPackage', 0.9, [
      makePosTrack(
        'hips',
        [0, 0.45, 0.9],
        [
          [0, 0.92, 0],
          [0, 0.68, 0],
          [0, 0.92, 0],
        ]
      ),
      makeEulerTrack(
        'spine',
        [0, 0.45, 0.9],
        [
          [-0.05, 0, 0],
          [-0.65, 0, 0],
          [-0.08, 0, 0],
        ]
      ),
      makeEulerTrack(
        'leftShoulder',
        [0, 0.45, 0.9],
        [
          [0.2, 0, 0.1],
          [1.1, 0.25, 0],
          [0.85, 0.25, 0],
        ]
      ),
      makeEulerTrack(
        'rightShoulder',
        [0, 0.45, 0.9],
        [
          [0.2, 0, -0.1],
          [1.1, -0.25, 0],
          [0.85, -0.25, 0],
        ]
      ),
      makeEulerTrack(
        'leftKnee',
        [0, 0.45, 0.9],
        [
          [0, 0, 0],
          [-0.75, 0, 0],
          [0, 0, 0],
        ]
      ),
      makeEulerTrack(
        'rightKnee',
        [0, 0.45, 0.9],
        [
          [0, 0, 0],
          [-0.75, 0, 0],
          [0, 0, 0],
        ]
      ),
    ]),
    DeliveringPackage: new THREE.AnimationClip('DeliveringPackage', 0.9, [
      makePosTrack(
        'hips',
        [0, 0.45, 0.9],
        [
          [0, 0.92, 0],
          [0, 0.9, -0.05],
          [0, 0.92, 0],
        ]
      ),
      makeEulerTrack(
        'spine',
        [0, 0.45, 0.9],
        [
          [0, 0, 0],
          [-0.22, 0, 0],
          [0, 0, 0],
        ]
      ),
      makeEulerTrack(
        'leftShoulder',
        [0, 0.45, 0.9],
        [
          [0.75, 0.2, 0],
          [1.25, 0.15, 0],
          [0.15, 0, 0.08],
        ]
      ),
      makeEulerTrack(
        'rightShoulder',
        [0, 0.45, 0.9],
        [
          [0.75, -0.2, 0],
          [1.25, -0.15, 0],
          [0.15, 0, -0.08],
        ]
      ),
    ]),
  };

  const actions = {} as Record<ShipperAnimState, THREE.AnimationAction>;
  (Object.keys(clips) as ShipperAnimState[]).forEach((stateName) => {
    const action = mixer.clipAction(clips[stateName]);
    if (
      stateName === 'GettingOff' ||
      stateName === 'PickingUpPackage' ||
      stateName === 'DeliveringPackage'
    ) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    actions[stateName] = action;
  });

  let currentState: ShipperAnimState = 'Riding';
  actions.Riding.play();

  return {
    root,
    handPackageSlot,
    mixer,
    setState: (next, fadeSec = 0.18) => {
      if (next === currentState) return;
      const prevAction = actions[currentState];
      const nextAction = actions[next];
      nextAction.reset();
      nextAction.play();
      prevAction.crossFadeTo(nextAction, fadeSec, false);
      currentState = next;
    },
    update: (dt) => {
      mixer.update(dt);
    },
    dispose: () => {
      mixer.stopAllAction();
    },
  };
}
