import * as THREE from 'three';
import { PaintFinishSpec, PlayerBikeId, TrimStyleId } from '../../../types';
import { AssetManager, ensureUv2 } from '../../AssetManager';

export interface PlayerMotorcycleRig {
  root: THREE.Group;
  leanPivot: THREE.Group;
  frontForkPivot: THREE.Group;
  frontWheelGroup: THREE.Group;
  rearWheelGroup: THREE.Group;
  kickstandGroup: THREE.Group;
  cargoBoxLid: THREE.Group;
  cargoPackageSlot: THREE.Group;
  riderSeatAnchor: THREE.Object3D;
  headlightSpot: THREE.SpotLight;
  headlightCone: THREE.Mesh;
  headlightLensMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  trimGroup: THREE.Group;
  setPaint: (paint: PaintFinishSpec) => void;
  setTrim: (trimId: TrimStyleId) => void;
  setHeadlight: (on: boolean) => void;
  setBraking: (braking: boolean) => void;
  setKickstandDown: (down: boolean, blend01: number) => void;
  setCargoLidOpen: (open01: number) => void;
  setWheelSpin: (deltaRadians: number) => void;
  setSteerAndLean: (steerRad: number, leanRad: number) => void;
}

function makeRoundedBody(
  points: [number, number][],
  depth: number,
  bevel = 0.035
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  return ensureUv2(geo);
}

function makeLathePart(
  pts: [number, number][],
  segments = 14
): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  return ensureUv2(geo);
}

function buildSculptedWheel(
  radius: number,
  width: number,
  hasWhiteWall: boolean,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  discMat: THREE.Material,
  caliperMat: THREE.Material,
  whiteWallMat: THREE.Material,
  assets: AssetManager,
  keySuffix: string
): THREE.Group {
  const wheel = new THREE.Group();
  wheel.name = `wheel_${keySuffix}`;

  const tireGeo = assets.getOrCreateGeometry(`bike_tire_${keySuffix}`, () => {
    const g = ensureUv2(new THREE.TorusGeometry(radius * 0.77, radius * 0.24, 12, 22));
    g.rotateY(Math.PI / 2);
    g.userData.shared = true;
    return g;
  });
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;

  const rimGeo = assets.getOrCreateGeometry(`bike_rim_${keySuffix}`, () => {
    const g = ensureUv2(
      new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width * 0.78, 16)
    );
    g.rotateZ(Math.PI / 2);
    g.userData.shared = true;
    return g;
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);

  if (hasWhiteWall) {
    const wwGeo = assets.getOrCreateGeometry(`bike_ww_${keySuffix}`, () => {
      const g = new THREE.TorusGeometry(radius * 0.62, 0.018, 6, 18);
      g.rotateY(Math.PI / 2);
      g.userData.shared = true;
      return g;
    });
    for (const sx of [-width * 0.44, width * 0.44]) {
      const ww = new THREE.Mesh(wwGeo, whiteWallMat);
      ww.position.x = sx;
      wheel.add(ww);
    }
  }

  // Sculpted 6-spoke split-V hub
  const spokeGeo = assets.getOrCreateGeometry(`bike_spoke_${keySuffix}`, () => {
    const g = ensureUv2(new THREE.CylinderGeometry(0.013, 0.018, radius * 0.52, 6));
    g.userData.shared = true;
    return g;
  });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.set(
      0,
      Math.cos(angle) * radius * 0.28,
      Math.sin(angle) * radius * 0.28
    );
    spoke.rotation.x = angle;
    wheel.add(spoke);
  }

  // Axle hub cap
  const hubGeo = assets.getOrCreateGeometry(`bike_hub_${keySuffix}`, () => {
    const g = new THREE.CylinderGeometry(0.052, 0.052, width * 1.12, 10);
    g.rotateZ(Math.PI / 2);
    g.userData.shared = true;
    return g;
  });
  const hub = new THREE.Mesh(hubGeo, rimMat);

  // Drilled ventilated brake rotor disc + caliper bracket
  const discGeo = assets.getOrCreateGeometry(`bike_disc_${keySuffix}`, () => {
    const g = new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.014, 16);
    g.rotateZ(Math.PI / 2);
    g.userData.shared = true;
    return g;
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.x = -width * 0.52;

  const caliper = new THREE.Mesh(
    assets.getOrCreateGeometry(`bike_caliper_${keySuffix}`, () => {
      const g = new THREE.CapsuleGeometry(0.025, 0.045, 4, 6);
      g.userData.shared = true;
      return g;
    }),
    caliperMat
  );
  caliper.position.set(-width * 0.52, radius * 0.3, -radius * 0.22);
  caliper.rotation.x = 0.5;

  wheel.add(tireMesh, rimMesh, hub, disc, caliper);
  return wheel;
}

export function buildPlayerMotorcycle(
  bikeId: PlayerBikeId,
  paint: PaintFinishSpec,
  trimId: TrimStyleId,
  assets: AssetManager,
  isSoftwareGl: boolean
): PlayerMotorcycleRig {
  const root = new THREE.Group();
  root.name = `player_bike_${bikeId}`;

  const leanPivot = new THREE.Group();
  leanPivot.name = 'bike_lean_pivot';
  root.add(leanPivot);

  const isScooter = bikeId === 'city_scooter' || bikeId === 'electric_cargo';
  const isRetroCargo = bikeId === 'electric_cargo';
  const isSport = bikeId === 'sport_naked';
  const isTourer = bikeId === 'heavy_tourer';
  const wheelR = isScooter ? 0.265 : isSport ? 0.31 : 0.295;
  const wheelW = isSport || isTourer ? 0.145 : 0.12;
  const wheelbase = isTourer ? 1.48 : isSport ? 1.4 : 1.32;

  // Distinct PBR Materials (Paint, Chrome, Brushed Steel, Matte Pebble Plastic, Rubber, Leather, Glass)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paint.hex,
    metalness: paint.metalness,
    roughness: paint.roughness,
    clearcoat: paint.clearcoat,
    clearcoatRoughness: 0.1,
    aoMap: assets.textures.surfaceAoSoft,
    aoMapIntensity: 0.35,
  });
  const paintMaterials = [paintMat];

  const tireMat = assets.getOrCreateMaterial('bike_tire_rubber', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.tireTreadAlbedo,
      normalMap: assets.textures.tireTreadNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0x1a1d24,
      roughness: 0.88,
      metalness: 0.03,
    });
    m.userData.shared = true;
    return m;
  });

  const rimMat = assets.getOrCreateMaterial('bike_alloy_rim', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xd8dee9,
      normalMap: assets.textures.metalBrushedNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughnessMap: assets.textures.metalBrushedRoughness,
      roughness: 0.24,
      metalness: 0.92,
    });
    m.userData.shared = true;
    return m;
  });

  const chromeMat = assets.getOrCreateMaterial('bike_chrome', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.08,
      metalness: 0.98,
      clearcoat: 0.6,
    });
    m.userData.shared = true;
    return m;
  });

  const mattePlasticMat = assets.getOrCreateMaterial('bike_matte_plastic', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x222730,
      normalMap: assets.textures.plasticPebbleNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.45,
      roughness: 0.72,
      metalness: 0.08,
    });
    m.userData.shared = true;
    return m;
  });

  const chassisSteelMat = assets.getOrCreateMaterial('bike_chassis_steel', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      normalMap: assets.textures.metalBrushedNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.48,
      metalness: 0.78,
    });
    m.userData.shared = true;
    return m;
  });

  const seatLeatherMat = new THREE.MeshStandardMaterial({
    color: isScooter && !isRetroCargo ? 0x991b1b : 0x18181b,
    normalMap: assets.textures.leatherGrainNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    aoMap: assets.textures.surfaceAoSoft,
    aoMapIntensity: 0.4,
    roughness: 0.66,
    metalness: 0.04,
  });

  const discMat = assets.getOrCreateMaterial('bike_brake_disc', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      normalMap: assets.textures.metalBrushedNormal,
      roughness: 0.32,
      metalness: 0.88,
    });
    m.userData.shared = true;
    return m;
  });

  const caliperMat = assets.getOrCreateMaterial('bike_brake_caliper', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.3,
      metalness: 0.75,
    });
    m.userData.shared = true;
    return m;
  });

  const whiteWallMat = assets.getOrCreateMaterial('bike_whitewall', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    m.userData.shared = true;
    return m;
  });

  const cargoShellMat = new THREE.MeshStandardMaterial({
    color: isRetroCargo ? 0xf97316 : 0x374151,
    normalMap: assets.textures.plasticPebbleNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    aoMap: assets.textures.surfaceAoSoft,
    aoMapIntensity: 0.45,
    roughness: 0.52,
    metalness: 0.12,
  });

  const cargoTrimMat = new THREE.MeshStandardMaterial({
    color: isRetroCargo ? 0xf8fafc : 0x1f2937,
    roughness: 0.42,
    metalness: 0.15,
  });

  const mirrorGlassMat = assets.getOrCreateMaterial('bike_mirror_glass', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.98,
      roughness: 0.04,
      clearcoat: 1.0,
    });
    m.userData.shared = true;
    return m;
  });

  const clearGlassMat = assets.getOrCreateMaterial('bike_clear_glass', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.42,
    });
    m.userData.shared = true;
    return m;
  });

  const speedoMat = assets.getOrCreateMaterial('bike_speedo_dial', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.speedometerDial,
      emissive: 0x0ea5e9,
      emissiveMap: assets.textures.speedometerDial,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    m.userData.shared = true;
    return m;
  });

  const headlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.6,
    roughness: 0.08,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  const frontZ = -wheelbase * 0.52;
  const rearZ = wheelbase * 0.48;

  // 1. Sculpted Rear Wheel + Dual Swingarm + Helical Coil Springs
  const wheelKey = `${bikeId}`;
  const rearWheelGroup = buildSculptedWheel(
    wheelR,
    wheelW,
    isRetroCargo,
    tireMat,
    rimMat,
    discMat,
    caliperMat,
    whiteWallMat,
    assets,
    wheelKey
  );
  rearWheelGroup.position.set(0, wheelR, rearZ);
  leanPivot.add(rearWheelGroup);

  for (const sx of [-0.115, 0.115]) {
    const swing = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.026, wheelbase * 0.42, 4, 8),
      isScooter ? paintMat : chassisSteelMat
    );
    swing.rotation.x = Math.PI / 2;
    swing.position.set(sx, wheelR + 0.02, rearZ * 0.56);

    const shockRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.34, 8),
      chromeMat
    );
    shockRod.position.set(sx * 1.14, wheelR + 0.22, rearZ - 0.11);
    shockRod.rotation.x = 0.32;

    // Helical coil spring rings around damper
    for (let c = 0; c < 4; c++) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.027, 0.006, 5, 10),
        chassisSteelMat
      );
      coil.position.set(
        sx * 1.14,
        wheelR + 0.14 + c * 0.048,
        rearZ - 0.14 + c * 0.015
      );
      coil.rotation.x = Math.PI / 2 + 0.32;
      leanPivot.add(coil);
    }
    leanPivot.add(swing, shockRod);
  }

  // 2. Tubular Steel Perimeter Frame + Engine / CVT Housing + Chrome Crash Bars
  const frameCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, 0.72, frontZ + 0.2),
    new THREE.Vector3(-0.08, 0.34, -0.15),
    new THREE.Vector3(-0.09, 0.38, rearZ * 0.55),
    new THREE.Vector3(-0.08, 0.68, rearZ - 0.05),
  ]);
  const frameTubeL = new THREE.Mesh(
    new THREE.TubeGeometry(frameCurveL, 12, 0.019, 6, false),
    chassisSteelMat
  );
  const frameTubeR = frameTubeL.clone();
  frameTubeR.scale.x = -1;
  leanPivot.add(frameTubeL, frameTubeR);

  // Engine / CVT crankcase housing
  const cvtCase = new THREE.Mesh(
    makeRoundedBody(
      [
        [-0.22, -0.07],
        [0.18, -0.06],
        [0.16, 0.07],
        [-0.18, 0.08],
      ],
      0.24,
      0.025
    ),
    rimMat
  );
  cvtCase.rotation.y = Math.PI / 2;
  cvtCase.position.set(0, wheelR + 0.06, isScooter ? rearZ * 0.45 : 0.04);
  leanPivot.add(cvtCase);

  // Chrome crash-guard bars (image #4)
  const crashCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.66, -0.32),
    new THREE.Vector3(-0.24, 0.56, -0.28),
    new THREE.Vector3(-0.22, 0.36, -0.18),
    new THREE.Vector3(-0.08, 0.34, -0.12),
  ]);
  const crashL = new THREE.Mesh(
    new THREE.TubeGeometry(crashCurveL, 10, 0.015, 6, false),
    chromeMat
  );
  const crashR = crashL.clone();
  crashR.scale.x = -1;
  leanPivot.add(crashL, crashR);

  // 3. Swept Exhaust Pipe + Tapered Lathe Muffler + Heat Shield
  const exCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.26, -0.04),
    new THREE.Vector3(0.16, 0.21, 0.22),
    new THREE.Vector3(0.18, 0.34, rearZ + 0.08),
  ]);
  const exhaustTube = new THREE.Mesh(
    new THREE.TubeGeometry(exCurve, 12, 0.026, 8, false),
    chromeMat
  );
  const mufflerGeo = makeLathePart(
    [
      [0.024, -0.2],
      [0.056, -0.15],
      [0.058, 0.14],
      [0.044, 0.2],
      [0.022, 0.2],
    ],
    10
  );
  mufflerGeo.rotateX(Math.PI / 2 - 0.22);
  const muffler = new THREE.Mesh(mufflerGeo, chassisSteelMat);
  muffler.position.set(0.18, 0.34, rearZ - 0.02);
  const heatShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.24, 8, 1, true, -0.9, 1.8),
    chromeMat
  );
  heatShield.rotation.x = Math.PI / 2 - 0.22;
  heatShield.rotation.z = -0.5;
  heatShield.position.copy(muffler.position);
  leanPivot.add(exhaustTube, muffler, heatShield);

  // 4. Sculpted Organic Bodywork / Fairings matching reference scooters & bikes
  if (isScooter) {
    // Flowing rear quarter panel silhouette (image #1, #11, #14)
    const bodyGeo = makeRoundedBody(
      [
        [-0.3, -0.22],
        [0.42, -0.19],
        [0.52, 0.13],
        [0.14, 0.19],
        [-0.25, -0.02],
      ],
      0.34,
      0.06
    );
    bodyGeo.rotateY(Math.PI / 2);
    const rearFairing = new THREE.Mesh(bodyGeo, paintMat);
    rearFairing.position.set(0, 0.56, 0.22);
    rearFairing.castShadow = true;

    // White contrast side pods on retro orange-white scooter (image #11)
    if (isRetroCargo) {
      const sidePodGeo = makeRoundedBody(
        [
          [-0.18, -0.1],
          [0.2, -0.09],
          [0.24, 0.09],
          [-0.16, 0.09],
        ],
        0.4,
        0.045
      );
      sidePodGeo.rotateY(Math.PI / 2);
      const pod = new THREE.Mesh(sidePodGeo, whiteWallMat);
      pod.position.set(0, 0.55, 0.26);
      leanPivot.add(pod);
    }

    // Sculpted Front Leg-Shield Apron + Inner Matte Black Knee Shield (image #1!)
    const apronGeo = makeRoundedBody(
      [
        [-0.15, -0.34],
        [0.15, -0.34],
        [0.19, 0.28],
        [-0.19, 0.28],
      ],
      0.14,
      0.05
    );
    const frontApron = new THREE.Mesh(apronGeo, paintMat);
    frontApron.position.set(0, 0.62, frontZ + 0.22);
    frontApron.rotation.x = -0.24;
    frontApron.castShadow = true;

    const innerShield = new THREE.Mesh(
      makeRoundedBody(
        [
          [-0.14, -0.3],
          [0.14, -0.3],
          [0.16, 0.26],
          [-0.16, 0.26],
        ],
        0.09,
        0.03
      ),
      mattePlasticMat
    );
    innerShield.position.set(0, 0.62, frontZ + 0.29);
    innerShield.rotation.x = -0.24;

    // Ribbed step-through floorboard deck
    const floorDeck = new THREE.Mesh(
      makeRoundedBody(
        [
          [-0.17, -0.22],
          [0.17, -0.22],
          [0.18, 0.22],
          [-0.18, 0.22],
        ],
        0.05,
        0.02
      ),
      mattePlasticMat
    );
    floorDeck.rotation.x = Math.PI / 2;
    floorDeck.position.set(0, 0.27, -0.12);

    // Chrome necktie strip or Alpha Volantis DRL bar
    const necktie = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.016, 0.28, 4, 6),
      chromeMat
    );
    necktie.position.set(0, 0.72, frontZ + 0.13);
    necktie.rotation.x = -0.24;

    leanPivot.add(rearFairing, frontApron, innerShield, floorDeck, necktie);
  } else {
    // Sculpted Lathe Fuel Tank + Flush Chrome Cap (image #4!)
    const tankGeo = makeLathePart(
      [
        [0.06, -0.24],
        [0.165, -0.06],
        [0.15, 0.14],
        [0.09, 0.24],
        [0.02, 0.26],
      ],
      14
    );
    tankGeo.rotateX(Math.PI / 2 - 0.16);
    const tank = new THREE.Mesh(tankGeo, paintMat);
    tank.scale.set(1.12, 0.88, 1.0);
    tank.position.set(0, 0.8, -0.16);
    tank.castShadow = true;

    const fuelCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.048, 0.02, 12),
      chromeMat
    );
    fuelCap.position.set(0, 0.91, -0.15);
    fuelCap.rotation.x = 0.16;

    const sideFairingGeo = makeRoundedBody(
      [
        [-0.36, -0.14],
        [0.36, -0.08],
        [0.44, 0.12],
        [-0.3, 0.14],
      ],
      0.24,
      0.045
    );
    sideFairingGeo.rotateY(Math.PI / 2);
    const rearCowl = new THREE.Mesh(sideFairingGeo, paintMat);
    rearCowl.position.set(0, 0.66, 0.28);
    rearCowl.castShadow = true;

    if (!isSport) {
      const shieldGeo = makeRoundedBody(
        [
          [-0.17, -0.24],
          [0.17, -0.24],
          [0.14, 0.26],
          [-0.14, 0.26],
        ],
        0.1,
        0.04
      );
      const legShield = new THREE.Mesh(shieldGeo, paintMat);
      legShield.position.set(0, 0.56, frontZ + 0.26);
      legShield.rotation.x = -0.28;
      leanPivot.add(legShield);
    }

    leanPivot.add(tank, fuelCap, rearCowl);
  }

  // 5. Two-Tone Contoured Leather Saddle Seat
  const seatGeo = makeRoundedBody(
    [
      [-0.25, -0.05],
      [0.24, -0.05],
      [0.28, 0.08],
      [-0.21, 0.05],
    ],
    0.23,
    0.045
  );
  seatGeo.rotateY(Math.PI / 2);
  const seat = new THREE.Mesh(seatGeo, seatLeatherMat);
  seat.position.set(0, isScooter ? 0.75 : 0.77, 0.12);
  seat.castShadow = true;
  leanPivot.add(seat);

  const riderSeatAnchor = new THREE.Object3D();
  riderSeatAnchor.position.set(0, seat.position.y + 0.04, 0.04);
  leanPivot.add(riderSeatAnchor);

  // 6. Sculpted Rear Mudguard, Triangular License Bracket + Reflector, Turn Signals & Taillight (image #1!)
  const rearFender = new THREE.Mesh(
    new THREE.CylinderGeometry(
      wheelR + 0.04,
      wheelR + 0.04,
      0.16,
      12,
      1,
      true,
      Math.PI * 0.62,
      Math.PI * 0.72
    ),
    mattePlasticMat
  );
  rearFender.rotation.z = Math.PI / 2;
  rearFender.position.set(0, wheelR, rearZ);

  const plateBracket = new THREE.Mesh(
    makeRoundedBody(
      [
        [-0.08, 0.12],
        [0.08, 0.12],
        [0.025, -0.22],
        [-0.025, -0.22],
      ],
      0.015,
      0.008
    ),
    chassisSteelMat
  );
  plateBracket.position.set(0, 0.44, rearZ + 0.24);
  plateBracket.rotation.x = 0.35;

  const rearReflector = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.055, 0.018),
    taillightMat
  );
  rearReflector.position.set(0, 0.25, rearZ + 0.32);

  const taillight = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.032, 0.13, 4, 8),
    taillightMat
  );
  taillight.rotation.z = Math.PI / 2;
  taillight.position.set(0, 0.69, rearZ + 0.18);

  const amberTurnMat = assets.getOrCreateMaterial('bike_amber_turn', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    m.userData.shared = true;
    return m;
  });
  for (const sx of [-0.15, 0.15]) {
    const sig = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.085, 6), amberTurnMat);
    sig.rotation.z = -sx * 8;
    sig.position.set(sx, 0.65, rearZ + 0.2);
    leanPivot.add(sig);
  }
  leanPivot.add(rearFender, plateBracket, rearReflector, taillight);

  // 7. Sculpted Chamfered Molded Top Delivery Box (image #1 & #11 — zero plain thin-wall boxes!)
  const boxScale =
    bikeId === 'heavy_tourer' ? 1.15 : bikeId === 'electric_cargo' ? 1.08 : 1.0;
  const cargoBaseGroup = new THREE.Group();
  cargoBaseGroup.name = 'delivery_cargo_box';
  cargoBaseGroup.position.set(0, 0.8, rearZ - 0.02);
  cargoBaseGroup.scale.setScalar(boxScale);
  leanPivot.add(cargoBaseGroup);

  // Tubular steel rear mounting rack + grab rail
  const rack = new THREE.Mesh(
    makeRoundedBody(
      [
        [-0.18, -0.2],
        [0.18, -0.2],
        [0.18, 0.2],
        [-0.18, 0.2],
      ],
      0.032,
      0.012
    ),
    chassisSteelMat
  );
  rack.rotation.x = Math.PI / 2;
  rack.position.y = -0.015;
  cargoBaseGroup.add(rack);

  // Molded chamfered delivery box shell (with recessed inner bay via Extrude hole!)
  const outerShellShape = new THREE.Shape();
  outerShellShape.moveTo(-0.21, -0.2);
  outerShellShape.lineTo(0.21, -0.2);
  outerShellShape.lineTo(0.21, 0.2);
  outerShellShape.lineTo(-0.21, 0.2);
  outerShellShape.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(-0.18, -0.17);
  innerHole.lineTo(0.18, -0.17);
  innerHole.lineTo(0.18, 0.17);
  innerHole.lineTo(-0.18, 0.17);
  innerHole.closePath();
  outerShellShape.holes.push(innerHole);

  const shellGeo = ensureUv2(
    new THREE.ExtrudeGeometry(outerShellShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    })
  );
  shellGeo.rotateX(-Math.PI / 2);
  const cargoShell = new THREE.Mesh(shellGeo, cargoShellMat);
  cargoShell.position.y = 0.025;
  cargoShell.castShadow = true;

  const boxFloor = new THREE.Mesh(
    makeRoundedBody(
      [
        [-0.2, -0.19],
        [0.2, -0.19],
        [0.2, 0.19],
        [-0.2, 0.19],
      ],
      0.025,
      0.01
    ),
    cargoTrimMat
  );
  boxFloor.rotation.x = Math.PI / 2;
  boxFloor.position.y = 0.02;

  const boxLatch = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.018, 0.07, 4, 6),
    chromeMat
  );
  boxLatch.rotation.z = Math.PI / 2;
  boxLatch.position.set(0, 0.27, 0.225);

  const reflectorBar = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.014, 0.28, 4, 6),
    amberTurnMat
  );
  reflectorBar.rotation.z = Math.PI / 2;
  reflectorBar.position.set(0, 0.11, 0.225);

  cargoBaseGroup.add(cargoShell, boxFloor, boxLatch, reflectorBar);

  const cargoPackageSlot = new THREE.Group();
  cargoPackageSlot.position.set(0, 0.04, 0);
  cargoBaseGroup.add(cargoPackageSlot);

  const cargoBoxLid = new THREE.Group();
  cargoBoxLid.position.set(0, 0.315, -0.19);
  const lidGeo = makeRoundedBody(
    [
      [-0.21, -0.02],
      [0.21, -0.02],
      [0.185, 0.038],
      [-0.185, 0.038],
    ],
    0.4,
    0.028
  );
  lidGeo.rotateY(Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidGeo, cargoTrimMat);
  lidMesh.position.set(0, 0.022, 0.19);
  lidMesh.castShadow = true;
  cargoBoxLid.add(lidMesh);
  cargoBaseGroup.add(cargoBoxLid);

  // 8. Dual-Leg Articulated Center/Side Kickstand with Foot Pads (image #1!)
  const kickstandGroup = new THREE.Group();
  kickstandGroup.position.set(-0.14, 0.26, 0.12);
  const standLegL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.011, 0.3, 6),
    chassisSteelMat
  );
  standLegL.position.set(-0.04, -0.14, 0.04);
  standLegL.rotation.z = 0.26;
  const footPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.014, 0.07),
    chassisSteelMat
  );
  footPad.position.set(-0.08, -0.28, 0.04);
  kickstandGroup.add(standLegL, footPad);
  leanPivot.add(kickstandGroup);

  // 9. Steerable Front Fork + Curved Fender + Swept Chrome Handlebar + Dual Gauge + Mirrors + Halo Headlamp
  const frontForkPivot = new THREE.Group();
  frontForkPivot.name = 'front_fork_pivot';
  frontForkPivot.position.set(0, 0.72, frontZ + 0.16);
  leanPivot.add(frontForkPivot);

  const forkTilt = new THREE.Group();
  forkTilt.rotation.x = 0.26;
  frontForkPivot.add(forkTilt);

  const frontWheelGroup = buildSculptedWheel(
    wheelR,
    wheelW * 0.92,
    isRetroCargo,
    tireMat,
    rimMat,
    discMat,
    caliperMat,
    whiteWallMat,
    assets,
    `${wheelKey}_f`
  );
  frontWheelGroup.position.set(0, wheelR - 0.72, -0.14);
  frontWheelGroup.rotation.x = -0.26;
  forkTilt.add(frontWheelGroup);

  for (const fx of [-0.095, 0.095]) {
    const upperFork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8),
      chassisSteelMat
    );
    upperFork.position.set(fx, -0.16, -0.06);
    const lowerFork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.021, 0.34, 8),
      chromeMat
    );
    lowerFork.position.set(fx, -0.34, -0.06);
    forkTilt.add(upperFork, lowerFork);
  }

  // Curved Front Fender hugging tire
  const fenderGeo = new THREE.CylinderGeometry(
    wheelR + 0.045,
    wheelR + 0.045,
    0.155,
    14,
    1,
    true,
    -Math.PI * 0.38,
    Math.PI * 0.76
  );
  fenderGeo.rotateZ(Math.PI / 2);
  const frontFender = new THREE.Mesh(fenderGeo, paintMat);
  frontFender.position.set(0, wheelR - 0.72, -0.14);
  frontFender.rotation.x = -0.26;
  forkTilt.add(frontFender);

  // Swept Curved Chrome Handlebar + Grips + Brake Levers + Teardrop Mirrors (image #4!)
  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 0.25, 0.055),
    new THREE.Vector3(-0.14, 0.24, -0.01),
    new THREE.Vector3(0, 0.22, -0.02),
    new THREE.Vector3(0.14, 0.24, -0.01),
    new THREE.Vector3(0.35, 0.25, 0.055),
  ]);
  const handlebar = new THREE.Mesh(
    new THREE.TubeGeometry(barCurve, 14, 0.015, 8, false),
    chromeMat
  );
  forkTilt.add(handlebar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.11, 4, 8),
      mattePlasticMat
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.31, 0.25, 0.05);

    const switchPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.055, 0.06),
      mattePlasticMat
    );
    switchPod.position.set(side * 0.23, 0.245, 0.025);

    const brakeLever = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.007, 0.115, 3, 6),
      rimMat
    );
    brakeLever.rotation.z = Math.PI / 2;
    brakeLever.position.set(side * 0.26, 0.24, -0.015);

    const mirrorStemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.2, 0.27, 0.02),
      new THREE.Vector3(side * 0.24, 0.36, 0.025),
      new THREE.Vector3(side * 0.28, 0.42, 0.03),
    ]);
    const mirrorStem = new THREE.Mesh(
      new THREE.TubeGeometry(mirrorStemCurve, 6, 0.006, 6, false),
      chassisSteelMat
    );

    const mirrorHousing = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 12, 8),
      isRetroCargo ? paintMat : mattePlasticMat
    );
    mirrorHousing.scale.set(1.22, 0.78, 0.35);
    mirrorHousing.position.set(side * 0.285, 0.425, 0.03);
    mirrorHousing.rotation.y = side * 0.22;

    const mirrorFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 10),
      mirrorGlassMat
    );
    mirrorFace.scale.set(1.18, 0.74, 1);
    mirrorFace.position.set(side * 0.285, 0.425, 0.05);
    mirrorFace.rotation.y = side * 0.22;

    forkTilt.add(grip, switchPod, brakeLever, mirrorStem, mirrorHousing, mirrorFace);
  }

  // Dual Circular Speedometer + Fuel Pod under Glass Lens (image #4!)
  for (const gx of [-0.044, 0.044]) {
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.034, 14),
      mattePlasticMat
    );
    pod.position.set(gx, 0.285, -0.055);
    pod.rotation.x = 0.72;
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.038, 14), speedoMat);
    dial.position.set(gx, 0.298, -0.041);
    dial.rotation.x = -0.85;
    const glassCover = new THREE.Mesh(
      new THREE.CircleGeometry(0.04, 12),
      clearGlassMat
    );
    glassCover.position.set(gx, 0.301, -0.039);
    glassCover.rotation.x = -0.85;
    forkTilt.add(pod, dial, glassCover);
  }

  // Round Chrome Bezel Headlamp + Halo DRL + Optical Glass Dome + SpotLight
  const headlampBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.092, 0.015, 8, 16),
    chromeMat
  );
  headlampBezel.position.set(0, 0.17, -0.195);
  const headlightPod = new THREE.Mesh(
    new THREE.SphereGeometry(0.094, 12, 10),
    isScooter ? paintMat : chassisSteelMat
  );
  headlightPod.position.set(0, 0.17, -0.13);
  const headlightLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.082, 14),
    headlightLensMat
  );
  headlightLens.position.set(0, 0.17, -0.2);
  headlightLens.rotation.y = Math.PI;
  const headlightGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
    clearGlassMat
  );
  headlightGlass.rotation.x = -Math.PI / 2;
  headlightGlass.position.set(0, 0.17, -0.19);
  forkTilt.add(headlampBezel, headlightPod, headlightLens, headlightGlass);

  const headlightSpot = new THREE.SpotLight(
    0xfff3c4,
    isSoftwareGl ? 18 : 28,
    38,
    Math.PI * 0.22,
    0.55,
    1.2
  );
  headlightSpot.position.set(0, 0.17, -0.22);
  headlightSpot.castShadow = false;
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -0.45, -14);
  forkTilt.add(headlightSpot, spotTarget);
  headlightSpot.target = spotTarget;

  const coneGeo = new THREE.ConeGeometry(2.2, 10.5, 12, 1, true);
  coneGeo.translate(0, -5.25, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headlightCone = new THREE.Mesh(coneGeo, coneMat);
  headlightCone.position.set(0, 0.17, -0.22);
  forkTilt.add(headlightCone);

  // 10. Trim Attachment Group
  const trimGroup = new THREE.Group();
  leanPivot.add(trimGroup);

  const applyTrim = (nextTrim: TrimStyleId) => {
    while (trimGroup.children.length > 0) {
      trimGroup.remove(trimGroup.children[0]);
    }
    if (nextTrim === 'led_neon') {
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      for (const sx of [-0.18, 0.18]) {
        const strip = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.012, 0.85, 3, 6),
          neonMat
        );
        strip.rotation.x = Math.PI / 2;
        strip.position.set(sx, 0.34, 0.02);
        trimGroup.add(strip);
      }
    } else if (nextTrim === 'tet_apricot') {
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.85,
      });
      const blossomMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const branch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.016, 0.62, 6),
        woodMat
      );
      branch.position.set(0.24, 1.14, rearZ + 0.08);
      branch.rotation.z = -0.35;
      trimGroup.add(branch);
      for (let i = 0; i < 6; i++) {
        const fl = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.03, 0),
          blossomMat
        );
        fl.position.set(
          0.26 + (i % 2) * 0.05,
          1.02 + i * 0.075,
          rearZ + 0.08 + ((i % 3) - 1) * 0.03
        );
        trimGroup.add(fl);
      }
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        lanternMat
      );
      lantern.scale.set(1, 1.22, 1);
      lantern.position.set(-0.26, 0.94, rearZ + 0.14);
      trimGroup.add(lantern);
    } else if (nextTrim === 'racing_stripe') {
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.22,
        metalness: 0.55,
      });
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.018, 0.44),
        stripeMat
      );
      stripe.position.set(0, 0.92, -0.18);
      trimGroup.add(stripe);
    }
  };

  applyTrim(trimId);

  return {
    root,
    leanPivot,
    frontForkPivot,
    frontWheelGroup,
    rearWheelGroup,
    kickstandGroup,
    cargoBoxLid,
    cargoPackageSlot,
    riderSeatAnchor,
    headlightSpot,
    headlightCone,
    headlightLensMat,
    taillightMat,
    paintMaterials,
    trimGroup,
    setPaint: (nextPaint) => {
      paintMat.color.setHex(nextPaint.hex);
      paintMat.metalness = nextPaint.metalness;
      paintMat.roughness = nextPaint.roughness;
      paintMat.clearcoat = nextPaint.clearcoat;
    },
    setTrim: applyTrim,
    setHeadlight: (on) => {
      headlightSpot.visible = on;
      headlightCone.visible = on;
      headlightLensMat.emissiveIntensity = on ? 1.85 : 0.1;
    },
    setBraking: (braking) => {
      taillightMat.emissiveIntensity = braking ? 2.4 : 0.65;
    },
    setKickstandDown: (down, blend01) => {
      const target = down ? 0.12 : -1.18;
      kickstandGroup.rotation.x +=
        (target - kickstandGroup.rotation.x) * Math.min(1, blend01);
    },
    setCargoLidOpen: (open01) => {
      cargoBoxLid.rotation.x = -Math.max(0, Math.min(1, open01)) * 1.35;
    },
    setWheelSpin: (deltaRadians) => {
      frontWheelGroup.rotation.x -= deltaRadians;
      rearWheelGroup.rotation.x -= deltaRadians;
    },
    setSteerAndLean: (steerRad, leanRad) => {
      frontForkPivot.rotation.y = steerRad;
      leanPivot.rotation.z = leanRad;
    },
  };
}
