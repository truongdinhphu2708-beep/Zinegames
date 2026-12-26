import * as THREE from 'three';
import {
  ROAD_COORDS,
  ROAD_HALF,
  ROAD_WIDTH,
  SIDEWALK_HEIGHT,
  SIDEWALK_OUTER,
  WORLD_HALF_SIZE,
} from '../data/cityConfig';
import { WorldBoxCollider } from '../types';
import {
  createBillboardTexture,
  createBuildingWindowTexture,
  createRoadAsphaltTexture,
  createSidewalkTexture,
  makeFlatBlock,
  makeFlatGableRoof,
  makeFlatGroundSheet,
  makeFlatMat,
  makeFlatPolyBall,
  makeFlatPrism,
  makeFlatRing,
  makeFlatSignTexture,
  makeSemiRealMat,
} from './lowPolyGeo';
import { buildLowPolyCityDetails } from './buildLowPolyDetails';

export type TrafficPhase = 'red' | 'amber' | 'green';

export interface LowPolyTrafficLight {
  root: THREE.Group;
  axis: 'x' | 'z';
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface CitySector {
  x: number;
  z: number;
  radius: number;
  group: THREE.Group;
}

export interface LowPolyCityResult {
  root: THREE.Group;
  colliders: WorldBoxCollider[];
  roadMat: THREE.MeshStandardMaterial;
  sectors: CitySector[];
  detailsGroup: THREE.Group;
  updateDynamicWorld: (params: {
    elapsedSec: number;
    nightFactor: number;
    sunsetFactor: number;
    wetness: number;
    lightCycleSec: number;
    sunDir: THREE.Vector3;
    skyTop: THREE.Color;
    skyHorizon: THREE.Color;
  }) => { xPhase: TrafficPhase; zPhase: TrafficPhase };
}

function addCollider(
  list: WorldBoxCollider[],
  id: string,
  cx: number,
  cz: number,
  w: number,
  d: number,
  height: number
): void {
  list.push({
    id,
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
    height,
  });
}

function makeSignMesh(
  w: number,
  h: number,
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string
): THREE.Mesh {
  const tex = makeFlatSignTexture(title, subtitle, bgHex, fgHex, accentHex);
  const mat = makeSemiRealMat(0xffffff, {
    map: tex,
    roughness: 0.45,
    emissive: new THREE.Color(bgHex).getHex(),
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });
  return new THREE.Mesh(makeFlatBlock(w, h, 0.24, 0.04), mat);
}

/**
 * Tall graceful boulevard palm tree (curved segmented trunk + radiating drooping frond blades)
 * matching the iconic GTA Los Santos boulevard skyline in the reference image.
 */
function buildPalmTree(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = makeFlatMat(0x6e5540, { roughness: 0.94 });
  const frondMat = makeFlatMat(0x3f5e34, { roughness: 0.86, side: THREE.DoubleSide });
  const frondLightMat = makeFlatMat(0x4f7140, { roughness: 0.84, side: THREE.DoubleSide });

  const lean = (Math.sin(seed * 3.1) * 0.6);
  const segs = 6;
  const segH = 1.65;
  let curX = 0;
  let curY = 0;
  for (let i = 0; i < segs; i++) {
    const rBot = 0.28 - i * 0.025;
    const rTop = 0.255 - i * 0.025;
    const seg = new THREE.Mesh(makeFlatPrism(rBot, rTop, segH + 0.08, 7), trunkMat);
    const tilt = lean * (i / segs) * 0.14;
    seg.position.set(curX + Math.sin(tilt) * segH * 0.5, curY + segH * 0.5, 0);
    seg.rotation.z = -tilt;
    seg.castShadow = true;
    g.add(seg);
    curX += Math.sin(tilt) * segH;
    curY += segH;
  }

  const crown = new THREE.Group();
  crown.position.set(curX, curY - 0.15, 0);
  const frondCount = 8;
  const frondGeo = makeFlatBlock(0.55, 0.07, 3.1, 0.02);
  frondGeo.translate(0, 0, -1.55);

  for (let i = 0; i < frondCount; i++) {
    const ang = (i / frondCount) * Math.PI * 2 + seed * 0.4;
    const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? frondMat : frondLightMat);
    frond.rotation.y = ang;
    frond.rotation.x = -0.35 - (i % 3) * 0.14;
    frond.castShadow = true;
    crown.add(frond);
  }
  const topTuft = new THREE.Mesh(makeFlatPolyBall(0.45, 0, 0.12, seed), frondMat);
  crown.add(topTuft);

  g.rotation.y = seed * 1.4;
  g.add(crown);
  return g;
}

/**
 * Iconic corner highway billboard displaying "DSPHU" (matching the reference image!)
 */
function buildDsphuBillboard(theme: 'sunset' | 'blue' = 'sunset'): THREE.Group {
  const g = new THREE.Group();
  const steelMat = makeSemiRealMat(0x282f38, { roughness: 0.45, metalness: 0.55 });
  const pole = new THREE.Mesh(makeFlatPrism(0.32, 0.26, 7.6, 8), steelMat);
  pole.position.y = 3.8;
  pole.castShadow = true;

  const frame = new THREE.Mesh(makeFlatBlock(9.2, 4.2, 0.42, 0.08), steelMat);
  frame.position.y = 9.0;
  frame.castShadow = true;

  const faceTex = createBillboardTexture('DSPHU', theme);
  const faceMat = makeSemiRealMat(0xffffff, {
    map: faceTex,
    roughness: 0.4,
    emissive: 0xffffff,
    emissiveMap: faceTex,
    emissiveIntensity: 0.22,
  });
  const faceF = new THREE.Mesh(makeFlatBlock(8.7, 3.7, 0.1, 0.02), faceMat);
  faceF.position.set(0, 9.0, 0.24);
  const faceB = faceF.clone();
  faceB.position.z = -0.24;

  // Catwalk light bar below billboard
  const bar = new THREE.Mesh(makeFlatBlock(8.8, 0.16, 0.9, 0.02), steelMat);
  bar.position.set(0, 6.9, 0.55);

  g.add(pole, frame, faceF, faceB, bar);
  return g;
}

/**
 * Ambient low-cost GTA skyline helicopter (sleek fuselage + tail boom + spinning rotors)
 */
function buildSkyHelicopter(): { group: THREE.Group; mainRotor: THREE.Group; tailRotor: THREE.Mesh } {
  const group = new THREE.Group();
  const hullMat = makeSemiRealMat(0x1f252e, { roughness: 0.36, metalness: 0.48 });
  const glassMat = makeSemiRealMat(0x1a3045, { roughness: 0.16, metalness: 0.65 });
  const bladeMat = makeSemiRealMat(0x11151b, { roughness: 0.5 });

  const body = new THREE.Mesh(makeFlatBlock(1.4, 1.1, 3.4, 0.18), hullMat);
  const cockpit = new THREE.Mesh(makeFlatBlock(1.22, 0.72, 1.25, 0.12), glassMat);
  cockpit.position.set(0, 0.08, -1.38);
  const boom = new THREE.Mesh(makeFlatBlock(0.32, 0.32, 3.6, 0.06), hullMat);
  boom.position.set(0, 0.22, 3.1);
  const fin = new THREE.Mesh(makeFlatBlock(0.14, 1.05, 0.55, 0.03), hullMat);
  fin.position.set(0, 0.56, 4.75);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.76, -0.1);
  const m1 = new THREE.Mesh(makeFlatBlock(7.8, 0.05, 0.26, 0.01), bladeMat);
  const m2 = new THREE.Mesh(makeFlatBlock(0.26, 0.05, 7.8, 0.01), bladeMat);
  mainRotor.add(m1, m2);

  const tailRotor = new THREE.Mesh(makeFlatBlock(0.06, 1.35, 0.18, 0.01), bladeMat);
  tailRotor.position.set(0.18, 0.56, 4.82);

  for (const sx of [-0.66, 0.66]) {
    const skid = new THREE.Mesh(makeFlatBlock(0.1, 0.1, 2.8, 0.02), hullMat);
    skid.position.set(sx, -0.78, -0.1);
    group.add(skid);
  }

  group.add(body, cockpit, boom, fin, mainRotor, tailRotor);
  return { group, mainRotor, tailRotor };
}

/**
 * Semi-realistic urban building / skyscraper with crisp window grid texture,
 * parapet roof, AC units, antennas, and optional storefront awning.
 */
function buildUrbanBuilding(opts: {
  w: number;
  h: number;
  d: number;
  wallHex: string;
  glassHex?: string;
  roofColor: number;
  trimColor?: number;
  awningColor?: number;
  gabled?: boolean;
  textured?: boolean;
  seed?: number;
  windowGlowMats: THREE.MeshStandardMaterial[];
}): THREE.Group {
  const g = new THREE.Group();
  const trimMat = makeFlatMat(opts.trimColor ?? 0xb8b2a8, { roughness: 0.8 });
  const roofMat = makeFlatMat(opts.roofColor, { roughness: 0.82 });
  const metalDetailMat = makeSemiRealMat(0x5a6370, { roughness: 0.45, metalness: 0.5 });

  let bodyMat: THREE.MeshStandardMaterial;
  if (opts.textured !== false) {
    const winTex = createBuildingWindowTexture(
      opts.wallHex,
      opts.glassHex ?? '#2c4861',
      '#ffd580',
      opts.seed ?? 1
    );
    const rx = Math.max(1, Math.round(opts.w / 9));
    const ry = Math.max(1, Math.round(opts.h / 11));
    winTex.map.repeat.set(rx, ry);
    winTex.emissiveMap.repeat.set(rx, ry);
    bodyMat = makeSemiRealMat(0xffffff, {
      map: winTex.map,
      emissive: 0xffd580,
      emissiveMap: winTex.emissiveMap,
      emissiveIntensity: 0.1,
      roughness: 0.52,
      metalness: 0.24,
    });
    opts.windowGlowMats.push(bodyMat);
  } else {
    bodyMat = makeFlatMat(new THREE.Color(opts.wallHex).getHex(), { roughness: 0.84 });
  }

  const body = new THREE.Mesh(makeFlatBlock(opts.w, opts.h, opts.d, 0.08), bodyMat);
  body.position.y = opts.h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Architectural base plinth & rooftop cornice
  const baseTrim = new THREE.Mesh(makeFlatBlock(opts.w + 0.42, 0.7, opts.d + 0.42, 0.04), trimMat);
  baseTrim.position.y = 0.35;
  const topTrim = new THREE.Mesh(makeFlatBlock(opts.w + 0.55, 0.44, opts.d + 0.55, 0.05), trimMat);
  topTrim.position.y = opts.h;
  g.add(baseTrim, topTrim);

  if (opts.gabled) {
    const roof = new THREE.Mesh(makeFlatGableRoof(opts.w + 0.85, 2.1, opts.d + 0.8), roofMat);
    roof.position.y = opts.h + 1.05;
    roof.castShadow = true;
    g.add(roof);
  } else {
    const roofCap = new THREE.Mesh(makeFlatBlock(opts.w - 0.6, 0.78, opts.d - 0.6, 0.06), roofMat);
    roofCap.position.y = opts.h + 0.4;
    roofCap.castShadow = true;
    g.add(roofCap);

    // Rooftop HVAC unit + water tank + mast
    const ac = new THREE.Mesh(makeFlatBlock(1.6, 0.85, 1.1, 0.05), metalDetailMat);
    ac.position.set(-opts.w * 0.22, opts.h + 1.18, -opts.d * 0.14);
    const mast = new THREE.Mesh(makeFlatPrism(0.05, 0.03, 3.6, 5), metalDetailMat);
    mast.position.set(opts.w * 0.2, opts.h + 2.55, -opts.d * 0.22);
    g.add(ac, mast);
  }

  if (opts.awningColor) {
    const awning = new THREE.Mesh(
      makeFlatBlock(opts.w * 0.82, 0.24, 1.75, 0.04),
      makeFlatMat(opts.awningColor, { roughness: 0.72 })
    );
    awning.position.set(0, 2.95, opts.d * 0.5 + 0.78);
    awning.rotation.x = 0.24;
    awning.castShadow = true;
    g.add(awning);
  }

  return g;
}

function buildLowPolyTrafficLight(axis: 'x' | 'z'): LowPolyTrafficLight {
  const root = new THREE.Group();
  const poleMat = makeSemiRealMat(0x282f38, { roughness: 0.48, metalness: 0.5 });
  const housingMat = makeSemiRealMat(0x1f242c, { roughness: 0.52 });
  const redMat = makeFlatMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.2, roughness: 0.25 });
  const amberMat = makeFlatMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.2, roughness: 0.25 });
  const greenMat = makeFlatMat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: 0.2, roughness: 0.25 });

  const base = new THREE.Mesh(makeFlatPrism(0.28, 0.2, 0.36, 6), makeFlatMat(0x8a8f96, { roughness: 0.82 }));
  base.position.y = 0.18;
  const pole = new THREE.Mesh(makeFlatPrism(0.1, 0.075, 5.1, 6), poleMat);
  pole.position.y = 2.7;
  pole.castShadow = true;
  const arm = new THREE.Mesh(makeFlatBlock(1.45, 0.12, 0.12, 0.03), poleMat);
  arm.position.set(-0.66, 5.0, 0);
  const head = new THREE.Mesh(makeFlatBlock(0.44, 1.3, 0.36, 0.05), housingMat);
  head.position.set(-1.2, 4.36, 0);

  const lensGeo = makeFlatPolyBall(0.12, 0, 0, 1);
  const rLens = new THREE.Mesh(lensGeo, redMat);
  rLens.position.set(-1.2, 4.74, -0.17);
  const aLens = new THREE.Mesh(lensGeo, amberMat);
  aLens.position.set(-1.2, 4.36, -0.17);
  const gLens = new THREE.Mesh(lensGeo, greenMat);
  gLens.position.set(-1.2, 3.98, -0.17);

  const rLensB = rLens.clone(); rLensB.position.z = 0.17;
  const aLensB = aLens.clone(); aLensB.position.z = 0.17;
  const gLensB = gLens.clone(); gLensB.position.z = 0.17;

  root.add(base, pole, arm, head, rLens, aLens, gLens, rLensB, aLensB, gLensB);
  return { root, axis, redMat, amberMat, greenMat };
}

/** Custom lightweight sky gradient dome (no SphereGeometry primitive!) */
function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
} {
  const skyGeo = makeFlatPolyBall(460, 3, 0, 1);
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x3a70a8) },
    uHorizonColor: { value: new THREE.Color(0xf2b57e) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.28, -0.78).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1c4) },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
        float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, 22.0) * 0.48;
        col += uSunColor * smoothstep(0.996, 0.9992, sunDot) * 1.15;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function buildLowPolyCity(): LowPolyCityResult {
  const root = new THREE.Group();
  root.name = 'gta_mobile_urban_city';

  const colliders: WorldBoxCollider[] = [];
  const trafficLights: LowPolyTrafficLight[] = [];
  const lampGlowMats: THREE.MeshStandardMaterial[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];
  const sectors: CitySector[] = [];

  const registerSector = (x: number, z: number, radius = 48): THREE.Group => {
    const group = new THREE.Group();
    root.add(group);
    sectors.push({ x, z, radius, group });
    return group;
  };

  // Sky gradient dome + sun glow
  const skyDome = createSkyDome();
  root.add(skyDome.mesh);

  // Realistic grounded urban materials & procedural canvas textures
  const asphaltTex = createRoadAsphaltTexture();
  const sidewalkTex = createSidewalkTexture();
  const grassMat = makeFlatMat(0x4b633c, { roughness: 0.95 });
  const hillMatA = makeFlatMat(0x526444, { roughness: 0.95 });
  const hillMatB = makeFlatMat(0x636b4e, { roughness: 0.96 });
  const roadMat = makeSemiRealMat(0xffffff, {
    map: asphaltTex,
    roughness: 0.84,
    metalness: 0.06,
  });
  const sidewalkMat = makeSemiRealMat(0xffffff, {
    map: sidewalkTex,
    roughness: 0.9,
    metalness: 0.02,
  });
  const whitePaintMat = makeFlatMat(0xdcdad2, { roughness: 0.78 });
  const yellowPaintMat = makeFlatMat(0xd4a432, { roughness: 0.72 });
  const stoneMat = makeFlatMat(0xb2ada3, { roughness: 0.88 });

  // Ground terrain stretching well past 500m x 500m playable borders
  const ground = new THREE.Mesh(makeFlatGroundSheet(920, 920), grassMat);
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  root.add(ground);

  // Natural California/Vinewood-style coastal hills ringing the 500m horizon
  const hillSpots: [number, number, number, number][] = [
    [-310, -295, 92, 48], [-110, -335, 108, 56], [120, -330, 98, 50], [315, -285, 86, 44],
    [-335, -20, 96, 42], [335, 25, 102, 46],
    [-305, 300, 88, 40], [-75, 330, 102, 46], [140, 320, 92, 42], [310, 290, 84, 38],
  ];
  hillSpots.forEach(([hx, hz, r, h], i) => {
    const hill = new THREE.Mesh(
      makeFlatPolyBall(r, 1, 0.16, 20 + i),
      i % 2 === 0 ? hillMatA : hillMatB
    );
    hill.position.set(hx, -r * 0.45 + h * 0.5, hz);
    hill.scale.set(1.25, h / r + 0.34, 1.0);
    root.add(hill);
  });

  // Textured charcoal asphalt street avenues across the compact 500m city
  asphaltTex.repeat.set(1, 26);
  const roadLen = WORLD_HALF_SIZE * 2 + 24;
  for (const rc of ROAD_COORDS) {
    const ns = new THREE.Mesh(makeFlatBlock(ROAD_WIDTH, 0.08, roadLen, 0.02), roadMat);
    ns.position.set(rc, 0, 0);
    ns.receiveShadow = true;
    const ew = new THREE.Mesh(makeFlatBlock(roadLen, 0.08, ROAD_WIDTH, 0.02), roadMat);
    ew.position.set(0, 0.006, rc);
    ew.receiveShadow = true;
    root.add(ns, ew);
  }

  // Road dashes & zebra crosswalks (InstancedMesh)
  const dashNSGeo = makeFlatBlock(0.24, 0.03, 3.8, 0.004);
  const dashEWGeo = makeFlatBlock(3.8, 0.03, 0.24, 0.004);
  const zebraNSGeo = makeFlatBlock(0.72, 0.03, 3.0, 0.004);
  const zebraEWGeo = makeFlatBlock(3.0, 0.03, 0.72, 0.004);

  const dNS: THREE.Matrix4[] = [];
  const dEW: THREE.Matrix4[] = [];
  const zNS: THREE.Matrix4[] = [];
  const zEW: THREE.Matrix4[] = [];
  const tmpM = new THREE.Matrix4();

  for (const rc of ROAD_COORDS) {
    for (let s = -242; s <= 242; s += 9.5) {
      if (ROAD_COORDS.some((c) => Math.abs(s - c) < ROAD_HALF + 4.8)) continue;
      tmpM.makeTranslation(rc, 0.052, s);
      dNS.push(tmpM.clone());
      tmpM.makeTranslation(s, 0.054, rc);
      dEW.push(tmpM.clone());
    }
  }
  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      for (let off = -5.1; off <= 5.1; off += 1.7) {
        tmpM.makeTranslation(rx + off, 0.055, rz - ROAD_HALF - 1.9);
        zNS.push(tmpM.clone());
        tmpM.makeTranslation(rx + off, 0.055, rz + ROAD_HALF + 1.9);
        zNS.push(tmpM.clone());
        tmpM.makeTranslation(rx - ROAD_HALF - 1.9, 0.055, rz + off);
        zEW.push(tmpM.clone());
        tmpM.makeTranslation(rx + ROAD_HALF + 1.9, 0.055, rz + off);
        zEW.push(tmpM.clone());
      }
    }
  }
  const instDNS = new THREE.InstancedMesh(dashNSGeo, yellowPaintMat, dNS.length);
  dNS.forEach((m, i) => instDNS.setMatrixAt(i, m));
  const instDEW = new THREE.InstancedMesh(dashEWGeo, yellowPaintMat, dEW.length);
  dEW.forEach((m, i) => instDEW.setMatrixAt(i, m));
  const instZNS = new THREE.InstancedMesh(zebraNSGeo, whitePaintMat, zNS.length);
  zNS.forEach((m, i) => instZNS.setMatrixAt(i, m));
  const instZEW = new THREE.InstancedMesh(zebraEWGeo, whitePaintMat, zEW.length);
  zEW.forEach((m, i) => instZEW.setMatrixAt(i, m));
  root.add(instDNS, instDEW, instZNS, instZEW);

  // Modular concrete sidewalk slabs for all 9 central blocks
  const blockSlabSize = 60 - ROAD_WIDTH;
  for (const bx of [-60, 0, 60]) {
    for (const bz of [-60, 0, 60]) {
      const slab = new THREE.Mesh(
        makeFlatBlock(blockSlabSize, SIDEWALK_HEIGHT, blockSlabSize, 0.14),
        sidewalkMat
      );
      slab.position.set(bx, SIDEWALK_HEIGHT * 0.5, bz);
      slab.receiveShadow = true;
      root.add(slab);

      if (bx === 0 && bz === 0) {
        const lawn = new THREE.Mesh(
          makeFlatBlock(blockSlabSize - 8.2, 0.06, blockSlabSize - 8.2, 0.08),
          grassMat
        );
        lawn.position.set(0, SIDEWALK_HEIGHT + 0.03, 0);
        lawn.receiveShadow = true;
        root.add(lawn);
      }
    }
  }

  // Traffic lights on sidewalks at central intersections
  for (const rx of [-30, 30]) {
    for (const rz of [-30, 30]) {
      const tlZ = buildLowPolyTrafficLight('z');
      tlZ.root.position.set(rx - ROAD_HALF - 1.5, SIDEWALK_HEIGHT, rz + ROAD_HALF + 1.5);
      root.add(tlZ.root);
      trafficLights.push(tlZ);

      const tlX = buildLowPolyTrafficLight('x');
      tlX.root.position.set(rx + ROAD_HALF + 1.5, SIDEWALK_HEIGHT, rz - ROAD_HALF - 1.5);
      tlX.root.rotation.y = Math.PI * 0.5;
      root.add(tlX.root);
      trafficLights.push(tlX);
    }
  }

  // =========================================================================
  // BLOCK (0, 0): CENTRAL PARK
  // =========================================================================
  const secPark = registerSector(0, 0, 44);
  const parkPlaza = new THREE.Mesh(makeFlatPrism(10.8, 10.6, 0.12, 10), stoneMat);
  parkPlaza.position.set(0, SIDEWALK_HEIGHT + 0.08, 0);
  parkPlaza.receiveShadow = true;
  secPark.add(parkPlaza);

  const waterMat = makeSemiRealMat(0x2d7da3, {
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.18,
    roughness: 0.15,
    metalness: 0.3,
  });
  const basin = new THREE.Mesh(makeFlatPrism(3.8, 4.1, 0.9, 10), whitePaintMat);
  basin.position.set(0, SIDEWALK_HEIGHT + 0.5, 0);
  basin.castShadow = true;
  const waterPool = new THREE.Mesh(makeFlatPrism(3.4, 3.4, 0.25, 10), waterMat);
  waterPool.position.set(0, SIDEWALK_HEIGHT + 0.88, 0);
  const spireBase = new THREE.Mesh(makeFlatPrism(1.15, 0.45, 2.2, 8), whitePaintMat);
  spireBase.position.set(0, SIDEWALK_HEIGHT + 1.5, 0);
  const upperDish = new THREE.Mesh(makeFlatPrism(0.7, 1.5, 0.38, 10), whitePaintMat);
  upperDish.position.set(0, SIDEWALK_HEIGHT + 2.4, 0);
  const waterTop = new THREE.Mesh(makeFlatPolyBall(0.55, 0, 0.08, 5), waterMat);
  waterTop.position.set(0, SIDEWALK_HEIGHT + 2.95, 0);
  secPark.add(basin, waterPool, spireBase, upperDish, waterTop);
  addCollider(colliders, 'park_fountain', 0, 0, 7.6, 7.6, 3.2);

  const benchWood = makeFlatMat(0x7c5338, { roughness: 0.86 });
  const benchIron = makeSemiRealMat(0x2b313a, { roughness: 0.5, metalness: 0.45 });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const b = new THREE.Group();
    const seat = new THREE.Mesh(makeFlatBlock(2.4, 0.14, 0.62, 0.03), benchWood);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(makeFlatBlock(2.4, 0.52, 0.12, 0.03), benchWood);
    back.position.set(0, 0.82, -0.26);
    back.rotation.x = -0.18;
    const legL = new THREE.Mesh(makeFlatBlock(0.14, 0.48, 0.56, 0.02), benchIron);
    legL.position.set(-0.95, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.95;
    b.add(seat, back, legL, legR);
    b.position.set(Math.cos(ang) * 8.4, SIDEWALK_HEIGHT + 0.12, Math.sin(ang) * 8.4);
    b.rotation.y = -ang + Math.PI * 0.5;
    secPark.add(b);
  }

  const splashRing = new THREE.Mesh(
    makeFlatRing(1.2, 0.07, 12),
    makeFlatMat(0xdbeafe, { transparent: true, opacity: 0.6 })
  );
  splashRing.position.set(0, SIDEWALK_HEIGHT + 1.04, 0);
  secPark.add(splashRing);

  const parkSign = makeSignMesh(5.8, 1.4, 'CÔNG VIÊN XANH', 'QUẢNG TRƯỜNG TRUNG TÂM', '#1f4e3d', '#f8fafc', '#d4a432');
  parkSign.position.set(0, SIDEWALK_HEIGHT + 2.1, 17.5);
  secPark.add(parkSign);

  // =========================================================================
  // BLOCK (0, -60): DOWNTOWN FINANCIAL SKYSCRAPERS
  // =========================================================================
  const skyMain = buildUrbanBuilding({
    w: 14, h: 36, d: 12, wallHex: '#4b5c6e', glassHex: '#1f364d', roofColor: 0x2e3945,
    seed: 11, windowGlowMats,
  });
  skyMain.position.set(-8, SIDEWALK_HEIGHT, -62);
  const spire = new THREE.Mesh(makeFlatPrism(0.45, 0.08, 8.2, 6), whitePaintMat);
  spire.position.set(-8, SIDEWALK_HEIGHT + 40, -62);
  root.add(skyMain, spire);
  addCollider(colliders, 'sky_main', -8, -62, 14.5, 12.5, 40);

  const skyEast = buildUrbanBuilding({
    w: 12, h: 27, d: 11, wallHex: '#8d8b84', glassHex: '#2f4354', roofColor: 0x454a52,
    seed: 22, windowGlowMats,
  });
  skyEast.position.set(10, SIDEWALK_HEIGHT, -59);
  root.add(skyEast);
  addCollider(colliders, 'sky_east', 10, -59, 12.5, 11.5, 29);

  const skySign = makeSignMesh(7.6, 1.5, 'THÁP TÀI CHÍNH', 'ĐẠI LỘ TRUNG TÂM', '#1e293b', '#f8fafc', '#38bdf8');
  skySign.position.set(-8, SIDEWALK_HEIGHT + 30, -55.7);
  root.add(skySign);

  // =========================================================================
  // BLOCK (60, 0): SHOPPING MALL
  // =========================================================================
  const secMall = registerSector(60, 0, 50);
  const mall = buildUrbanBuilding({
    w: 22, h: 12, d: 24, wallHex: '#cbc4b7', glassHex: '#2c465e', roofColor: 0x5c4742,
    awningColor: 0x8f3a32, seed: 33, windowGlowMats,
  });
  mall.rotation.y = -Math.PI * 0.5;
  mall.position.set(62, SIDEWALK_HEIGHT, 0);
  const mallTop = new THREE.Mesh(makeFlatBlock(13, 3.8, 15, 0.14), makeSemiRealMat(0x3a4958, { roughness: 0.6 }));
  mallTop.position.set(62, SIDEWALK_HEIGHT + 14, 0);
  mallTop.castShadow = true;
  const mallSign = makeSignMesh(10.8, 1.9, 'SHOPPING MALL', 'THỜI TRANG • GIẢI TRÍ', '#1e2631', '#f8fafc', '#d97706');
  mallSign.position.set(49.6, SIDEWALK_HEIGHT + 10.6, 0);
  mallSign.rotation.y = -Math.PI * 0.5;
  secMall.add(mall, mallTop, mallSign);
  addCollider(colliders, 'mall', 62, 0, 24.4, 22.4, 15);

  // =========================================================================
  // BLOCK (-60, -60): CITY HOSPITAL
  // =========================================================================
  const secHosp = registerSector(-60, -60, 52);
  const hosp = buildUrbanBuilding({
    w: 22, h: 14, d: 18, wallHex: '#d9dde2', glassHex: '#335269', roofColor: 0x4b5b6b,
    seed: 44, windowGlowMats,
  });
  hosp.position.set(-60, SIDEWALK_HEIGHT, -62);
  const redCrossMat = makeFlatMat(0xc81e1e, { emissive: 0xef4444, emissiveIntensity: 0.35, roughness: 0.3 });
  const cV = new THREE.Mesh(makeFlatBlock(1.1, 3.2, 0.35, 0.04), redCrossMat);
  const cH = new THREE.Mesh(makeFlatBlock(3.2, 1.1, 0.35, 0.04), redCrossMat);
  cV.position.set(-60, SIDEWALK_HEIGHT + 10.5, -52.8);
  cH.position.set(-60, SIDEWALK_HEIGHT + 10.5, -52.8);
  const hospSign = makeSignMesh(9.2, 1.6, 'BỆNH VIỆN', 'CẤP CỨU 24/7', '#0f3f5c', '#f8fafc', '#dc2626');
  hospSign.position.set(-60, SIDEWALK_HEIGHT + 6.4, -52.6);
  secHosp.add(hosp, cV, cH, hospSign);
  addCollider(colliders, 'hospital', -60, -62, 22.4, 18.4, 14);

  // =========================================================================
  // BLOCK (60, -60): POLICE STATION HQ
  // =========================================================================
  const secPolice = registerSector(60, -60, 52);
  const policeHq = buildUrbanBuilding({
    w: 22, h: 11.8, d: 18, wallHex: '#cbd5e1', glassHex: '#243c5a', roofColor: 0x243b61,
    seed: 55, windowGlowMats,
  });
  policeHq.position.set(60, SIDEWALK_HEIGHT, -62);
  const pSign = makeSignMesh(9.6, 1.7, 'ĐỒN CẢNH SÁT', 'TUẦN TRA AN NINH', '#172554', '#facc15', '#38bdf8');
  pSign.position.set(60, SIDEWALK_HEIGHT + 6.6, -52.6);
  const pBeaconR = new THREE.Mesh(makeFlatBlock(1.2, 0.7, 0.9, 0.08), makeFlatMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.5 }));
  pBeaconR.position.set(58.8, SIDEWALK_HEIGHT + 12.6, -55.5);
  const pBeaconB = new THREE.Mesh(makeFlatBlock(1.2, 0.7, 0.9, 0.08), makeFlatMat(0x3b82f6, { emissive: 0x2563eb, emissiveIntensity: 1.5 }));
  pBeaconB.position.set(61.2, SIDEWALK_HEIGHT + 12.6, -55.5);
  secPolice.add(policeHq, pSign, pBeaconR, pBeaconB);
  addCollider(colliders, 'police_hq', 60, -62, 22.4, 18.4, 12);

  // =========================================================================
  // BLOCK (-60, 60): GAS STATION
  // =========================================================================
  const secGas = registerSector(-60, 60, 52);
  const gasOrange = makeSemiRealMat(0xb84a22, { roughness: 0.45 });
  const canopy = new THREE.Mesh(makeFlatBlock(16.5, 1.15, 12.5, 0.12), gasOrange);
  canopy.position.set(-60, SIDEWALK_HEIGHT + 5.4, 57.5);
  canopy.castShadow = true;
  const gasSign = makeSignMesh(10.2, 1.2, 'TRẠM XĂNG', 'ĐỔ XĂNG & SỬA XE', '#9a3412', '#f8fafc', '#facc15');
  gasSign.position.set(-60, SIDEWALK_HEIGHT + 5.4, 63.9);
  secGas.add(canopy, gasSign);

  for (const cx of [-65.8, -54.2]) {
    const col = new THREE.Mesh(makeFlatBlock(0.65, 5.2, 0.65, 0.06), whitePaintMat);
    col.position.set(cx, SIDEWALK_HEIGHT + 2.6, 57.5);
    col.castShadow = true;
    secGas.add(col);
    addCollider(colliders, `gas_col_${cx}`, cx, 57.5, 0.8, 0.8, 5.2);
  }
  for (const px of [-62.2, -57.8]) {
    const pump = new THREE.Mesh(makeFlatBlock(0.85, 1.85, 1.15, 0.08), makeSemiRealMat(0xcfa029, { roughness: 0.4 }));
    pump.position.set(px, SIDEWALK_HEIGHT + 0.95, 57.5);
    secGas.add(pump);
  }
  const gasShop = buildUrbanBuilding({
    w: 11, h: 4.5, d: 6.2, wallHex: '#d5d2cb', roofColor: 0x8f3a22, seed: 61, windowGlowMats,
  });
  gasShop.position.set(-60, SIDEWALK_HEIGHT, 69);
  secGas.add(gasShop);
  addCollider(colliders, 'gas_shop', -60, 69, 11.4, 6.6, 5);

  // =========================================================================
  // BLOCK (-60, 0): COMMERCIAL STREET
  // =========================================================================
  const secComm = registerSector(-60, 0, 50);
  const shop1 = buildUrbanBuilding({
    w: 11, h: 6.8, d: 10, wallHex: '#929c8e', roofColor: 0x3b4d46, awningColor: 0x8f3a32,
    seed: 71, windowGlowMats,
  });
  shop1.rotation.y = Math.PI * 0.5;
  shop1.position.set(-60, SIDEWALK_HEIGHT, -6.5);
  const shop1Sign = makeSignMesh(7.5, 1.35, 'CỬA HÀNG 24H', 'ĂN UỐNG & HỒI MÁU', '#1f4e3d', '#f8fafc', '#ea580c');
  shop1Sign.position.set(-54.6, SIDEWALK_HEIGHT + 5.6, -6.5);
  shop1Sign.rotation.y = Math.PI * 0.5;
  secComm.add(shop1, shop1Sign);
  addCollider(colliders, 'shop_1', -60, -6.5, 10.4, 11.4, 7.2);

  const shop2 = buildUrbanBuilding({
    w: 10.5, h: 9.2, d: 9.5, wallHex: '#b89f7d', roofColor: 0x6b4739, awningColor: 0x354f52,
    gabled: true, seed: 72, windowGlowMats,
  });
  shop2.rotation.y = Math.PI * 0.5;
  shop2.position.set(-60, SIDEWALK_HEIGHT, 8.5);
  secComm.add(shop2);
  addCollider(colliders, 'shop_2', -60, 8.5, 10.0, 10.8, 10.5);

  // =========================================================================
  // BLOCK (0, 60): RESIDENTIAL NEIGHBORHOOD
  // =========================================================================
  const secRes = registerSector(0, 60, 50);
  const res1 = buildUrbanBuilding({
    w: 11, h: 8.6, d: 10, wallHex: '#a36b5b', roofColor: 0x5c362e, awningColor: 0xd6d3cd,
    gabled: true, seed: 81, windowGlowMats,
  });
  res1.rotation.y = Math.PI;
  res1.position.set(-10, SIDEWALK_HEIGHT, 63);
  secRes.add(res1);
  addCollider(colliders, 'res_1', -10, 63, 11.4, 10.4, 10);

  const res2 = buildUrbanBuilding({
    w: 10.5, h: 10.2, d: 10, wallHex: '#8d9299', roofColor: 0x3e444d,
    seed: 82, windowGlowMats,
  });
  res2.rotation.y = Math.PI;
  res2.position.set(2.5, SIDEWALK_HEIGHT, 63);
  secRes.add(res2);
  addCollider(colliders, 'res_2', 2.5, 63, 11, 10.4, 11);

  const res3 = buildUrbanBuilding({
    w: 9.8, h: 7.4, d: 9.5, wallHex: '#b3aba0', roofColor: 0x4f4941, awningColor: 0x3a5a40,
    gabled: true, seed: 83, windowGlowMats,
  });
  res3.rotation.y = Math.PI;
  res3.position.set(13.5, SIDEWALK_HEIGHT, 63);
  secRes.add(res3);
  addCollider(colliders, 'res_3', 13.5, 63, 10.2, 10, 8.8);

  const homeSign = makeSignMesh(5.6, 1.25, 'TỦ ĐỒ & NHÀ RIÊNG', 'NHẤN E ĐỂ ĐỔI ĐỒ', '#2b323d', '#f8fafc', '#d97706');
  homeSign.position.set(-11.5, SIDEWALK_HEIGHT + 2.2, 46.8);
  secRes.add(homeSign);

  // =========================================================================
  // BLOCK (60, 60): FOOD STREET
  // =========================================================================
  const secFood = registerSector(60, 60, 52);
  const food1 = buildUrbanBuilding({
    w: 12, h: 8.8, d: 10, wallHex: '#b08660', roofColor: 0x6b4228, awningColor: 0xd6d3cd,
    gabled: true, seed: 91, windowGlowMats,
  });
  food1.rotation.y = Math.PI;
  food1.position.set(54, SIDEWALK_HEIGHT, 63);
  secFood.add(food1);
  addCollider(colliders, 'food_1', 54, 63, 12.4, 10.4, 10);

  const food2 = buildUrbanBuilding({
    w: 11, h: 10.4, d: 10, wallHex: '#637a8c', roofColor: 0x2f3e4d, awningColor: 0x8f3a32,
    seed: 92, windowGlowMats,
  });
  food2.rotation.y = Math.PI;
  food2.position.set(67.5, SIDEWALK_HEIGHT, 63);
  secFood.add(food2);
  addCollider(colliders, 'food_2', 67.5, 63, 11.4, 10.4, 11);

  const foodSign = makeSignMesh(7.6, 1.35, 'PHỐ ẨM THỰC', 'BÁNH MÌ • TRÀ SỮA', '#7c2d12', '#f8fafc', '#facc15');
  foodSign.position.set(54, SIDEWALK_HEIGHT + 2.2, 46.8);
  secFood.add(foodSign);

  // =========================================================================
  // ICONIC "DSPHU" CORNER BILLBOARDS (Matching Reference Image!)
  // =========================================================================
  const bb1 = buildDsphuBillboard('sunset');
  bb1.position.set(39.5, SIDEWALK_HEIGHT, -39.5);
  bb1.rotation.y = -Math.PI * 0.18;
  root.add(bb1);

  const bb2 = buildDsphuBillboard('blue');
  bb2.position.set(-40.5, SIDEWALK_HEIGHT, -39.5);
  bb2.rotation.y = Math.PI * 0.22;
  root.add(bb2);

  // =========================================================================
  // OUTER SKYLINE & 500m RING (Distance-culled urban blocks framing horizon)
  // =========================================================================
  const skylineColors = ['#4d5f70', '#697582', '#7e766d', '#3e5266', '#8a8278', '#525b66'];
  const outerSpots: [number, number, number, number][] = [
    [-114, -58, 12, 22], [-114, 2, 13, 30], [-114, 58, 12, 18],
    [114, -58, 13, 28], [114, 2, 14, 34], [114, 58, 12, 20],
    [-58, -114, 14, 30], [0, -114, 16, 42], [58, -114, 14, 28],
    [-58, 114, 13, 18], [0, 114, 14, 22], [58, 114, 13, 16],
  ];
  outerSpots.forEach(([ox, oz, w, h], i) => {
    const sec = registerSector(ox, oz, 125);
    const b = buildUrbanBuilding({
      w, h, d: 12, wallHex: skylineColors[i % skylineColors.length],
      roofColor: 0x323942, seed: 120 + i, windowGlowMats,
    });
    b.position.set(ox, 0, oz);
    sec.add(b);
    addCollider(colliders, `outer_${i}`, ox, oz, w + 0.5, 12.5, h);
  });

  // Compact 500m outer belt clusters (culled beyond 135m for smooth mobile FPS)
  const ringSpots: [number, number, number, number, number][] = [
    [-148, -148, 16, 18, 14], [0, -148, 18, 26, 14], [148, -148, 16, 20, 14],
    [-148, 0, 14, 24, 18], [148, 0, 14, 22, 18],
    [-148, 148, 16, 16, 14], [0, 148, 18, 20, 14], [148, 148, 16, 18, 14],
    [-214, -135, 14, 14, 14], [-214, -45, 15, 20, 14], [-214, 45, 15, 18, 14], [-214, 135, 14, 14, 14],
    [214, -135, 14, 16, 14], [214, -45, 15, 22, 14], [214, 45, 15, 19, 14], [214, 135, 14, 15, 14],
    [-135, -214, 14, 20, 14], [-45, -214, 15, 28, 14], [45, -214, 15, 25, 14], [135, -214, 14, 18, 14],
    [-135, 214, 14, 14, 14], [-45, 214, 15, 16, 14], [45, 214, 15, 15, 14], [135, 214, 14, 14, 14],
  ];
  ringSpots.forEach(([rx, rz, w, h, d], i) => {
    const sec = registerSector(rx, rz, 140);
    const b = buildUrbanBuilding({
      w, h, d, wallHex: skylineColors[(i + 2) % skylineColors.length],
      roofColor: 0x30363f, seed: 220 + i, windowGlowMats,
    });
    b.position.set(rx, 0, rz);
    sec.add(b);
    addCollider(colliders, `ring_${i}`, rx, rz, w + 0.5, d + 0.5, h);
  });

  // =========================================================================
  // BOULEVARD PALM TREES (Signature GTA Los Santos silhouettes!)
  // =========================================================================
  const palmSpots: [number, number][] = [
    [-20.5, -52], [20.5, -52], [-20.5, -42], [20.5, -42],
    [-20.5, 42], [20.5, 42], [-20.5, 54], [20.5, 54],
    [-40.5, -20], [40.5, -20], [-40.5, 20], [40.5, 20],
    [-54, -20.5], [54, -20.5], [-54, 20.5], [54, 20.5],
    [-76, -42], [76, -42], [-76, 42], [76, 42],
    [-19.5, -8], [19.5, -8], [-19.5, 8], [19.5, 8],
    // Outer ring boulevard palms lining ±180 avenues
    [-168, -90], [168, -90], [-168, 90], [168, 90],
    [-90, -168], [90, -168], [-90, 168], [90, 168],
    [-168, -168], [168, -168], [-168, 168], [168, 168],
  ];
  palmSpots.forEach(([px, pz], i) => {
    const palm = buildPalmTree(i + 1);
    const yBase = Math.abs(px) < 84 && Math.abs(pz) < 84 ? SIDEWALK_HEIGHT : 0;
    palm.position.set(px, yBase, pz);
    const sc = 0.88 + (i % 4) * 0.1;
    palm.scale.setScalar(sc);
    if (Math.hypot(px, pz) > 120) {
      const sec = registerSector(px, pz, 145);
      sec.add(palm);
    } else {
      root.add(palm);
    }
  });

  // Natural olive/forest broadleaf trees in Central Park & outer borders (InstancedMesh)
  const treeCoords: [number, number, number][] = [
    [-14, -14, 1.15], [14, -14, 1.1], [-14, 14, 1.12], [14, 14, 1.08],
    [-15, 0, 1.0], [15, 0, 0.98], [-6, -15, 0.94], [6, -15, 0.96],
    [-6, 15, 0.9], [6, 15, 0.92], [-10.5, -8, 0.88], [10.5, 8, 0.86],
    [-104, -22, 1.2], [-104, 22, 1.18], [104, -22, 1.2], [104, 22, 1.15],
    [-22, -104, 1.18], [22, -104, 1.14], [-22, 104, 1.12], [22, 104, 1.1],
    [-77, 76, 0.98], [-43, 76, 0.96], [77, -17, 0.95], [77, 17, 0.95],
  ];
  const trunkGeo = makeFlatPrism(0.32, 0.2, 2.7, 6);
  const crownGeoA = makeFlatPolyBall(1.8, 1, 0.18, 11);
  const crownGeoB = makeFlatPolyBall(1.2, 1, 0.18, 29);

  const trunkMat = makeFlatMat(0x5d4432, { roughness: 0.94 });
  const leafMatA = makeFlatMat(0x3e5932, { roughness: 0.9 });
  const leafMatB = makeFlatMat(0x4f6e3e, { roughness: 0.88 });

  const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const instLeafA = new THREE.InstancedMesh(crownGeoA, leafMatA, treeCoords.length);
  const instLeafB = new THREE.InstancedMesh(crownGeoB, leafMatB, treeCoords.length);
  instTrunks.castShadow = true;
  instLeafA.castShadow = true;
  instLeafB.castShadow = true;

  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz, sc], i) => {
    const baseY = Math.abs(tx) < 84 && Math.abs(tz) < 84 ? SIDEWALK_HEIGHT : 0;
    dummy.position.set(tx, baseY + 1.35 * sc, tz);
    dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    instTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, baseY + 3.5 * sc, tz);
    dummy.scale.set(sc, sc * 0.9, sc);
    dummy.updateMatrix();
    instLeafA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx + 0.7 * sc, baseY + 4.3 * sc, tz + 0.35 * sc);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    instLeafB.setMatrixAt(i, dummy.matrix);
  });
  root.add(instTrunks, instLeafA, instLeafB);

  // Streetlamps along central avenues
  const lampPos: { x: number; z: number; rotY: number }[] = [];
  for (const rc of [-30, 30]) {
    for (const s of [-74, -46, -14, 14, 46, 74]) {
      lampPos.push({ x: rc - SIDEWALK_OUTER + 2.8, z: s, rotY: 0 });
      lampPos.push({ x: rc + SIDEWALK_OUTER - 2.8, z: s, rotY: Math.PI });
    }
  }
  const lampPoleMat = makeSemiRealMat(0x2d333c, { roughness: 0.48, metalness: 0.55 });
  const lampBulbMat = makeFlatMat(0xfffbeb, { emissive: 0xfed7aa, emissiveIntensity: 0.25, roughness: 0.2 });
  lampGlowMats.push(lampBulbMat);

  const lPoleGeo = makeFlatPrism(0.13, 0.075, 6.4, 6);
  const lArmGeo = makeFlatBlock(1.5, 0.12, 0.12, 0.02);
  const lBulbGeo = makeFlatBlock(0.56, 0.18, 0.28, 0.04);
  const iPoles = new THREE.InstancedMesh(lPoleGeo, lampPoleMat, lampPos.length);
  const iArms = new THREE.InstancedMesh(lArmGeo, lampPoleMat, lampPos.length);
  const iBulbs = new THREE.InstancedMesh(lBulbGeo, lampBulbMat, lampPos.length);

  lampPos.forEach((lp, i) => {
    dummy.position.set(lp.x, SIDEWALK_HEIGHT + 3.2, lp.z);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    iPoles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lp.x + Math.cos(lp.rotY) * 0.65, SIDEWALK_HEIGHT + 6.3, lp.z);
    dummy.updateMatrix();
    iArms.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lp.x + Math.cos(lp.rotY) * 1.25, SIDEWALK_HEIGHT + 6.15, lp.z);
    dummy.updateMatrix();
    iBulbs.setMatrixAt(i, dummy.matrix);
  });
  root.add(iPoles, iArms, iBulbs);

  // Perimeter low hedge curb framing city bounds
  const rimLen = WORLD_HALF_SIZE * 2 + 4;
  const hedgeMat = makeFlatMat(0x3a4f31, { roughness: 0.92 });
  for (const [bx, bz, w, d] of [
    [0, -WORLD_HALF_SIZE, rimLen, 1.8],
    [0, WORLD_HALF_SIZE, rimLen, 1.8],
    [-WORLD_HALF_SIZE, 0, 1.8, rimLen],
    [WORLD_HALF_SIZE, 0, 1.8, rimLen],
  ] as [number, number, number, number][]) {
    const curb = new THREE.Mesh(makeFlatBlock(w, 1.1, d, 0.14), hedgeMat);
    curb.position.set(bx, 0.55, bz);
    root.add(curb);
  }

  // Ambient circling helicopter over Downtown skyline
  const heli = buildSkyHelicopter();
  heli.group.position.set(0, 56, -45);
  root.add(heli.group);

  // Rich instanced street furniture/props (toggled in LOW quality for max FPS)
  const detailsGroup = buildLowPolyCityDetails();
  root.add(detailsGroup);

  return {
    root,
    colliders,
    roadMat,
    sectors,
    detailsGroup,
    updateDynamicWorld: ({ elapsedSec, nightFactor, sunsetFactor, wetness, lightCycleSec, sunDir, skyTop, skyHorizon }) => {
      // Sky dome gradient synced with sun arc
      skyDome.uniforms.uSunDir.value.copy(sunDir).normalize();
      skyDome.uniforms.uTopColor.value.copy(skyTop);
      skyDome.uniforms.uHorizonColor.value.copy(skyHorizon);
      skyDome.uniforms.uSunColor.value.setHex(
        sunsetFactor > 0.35 ? 0xffcf87 : nightFactor > 0.6 ? 0x6b8fb8 : 0xfff5d6
      );

      // Ambient circling helicopter above downtown skyline
      const ha = elapsedSec * 0.14;
      heli.group.position.set(Math.cos(ha) * 68, 54 + Math.sin(elapsedSec * 0.6) * 2.2, -32 + Math.sin(ha) * 44);
      heli.group.rotation.y = -ha;
      heli.mainRotor.rotation.y = elapsedSec * 18;
      heli.tailRotor.rotation.x = elapsedSec * 22;

      // Fountain ripple pulse
      const pulse = 0.72 + ((elapsedSec * 0.75) % 1) * 1.45;
      splashRing.scale.set(pulse, 1, pulse);

      // Night window & streetlamp warm glow
      for (const m of lampGlowMats) m.emissiveIntensity = 0.2 + nightFactor * 2.4;
      for (const m of windowGlowMats) m.emissiveIntensity = 0.06 + sunsetFactor * 0.22 + nightFactor * 0.85;

      // Police HQ beacons
      const pPhase = Math.floor(elapsedSec * 4) % 2;
      (pBeaconR.material as THREE.MeshStandardMaterial).emissiveIntensity = pPhase === 0 ? 2.6 : 0.2;
      (pBeaconB.material as THREE.MeshStandardMaterial).emissiveIntensity = pPhase === 1 ? 2.6 : 0.2;

      // Wet asphalt sheen when raining
      roadMat.roughness = THREE.MathUtils.lerp(0.84, 0.32, wetness);

      // Traffic signal cycle
      const tMod = ((lightCycleSec % 42) + 42) % 42;
      const zPhase: TrafficPhase = tMod < 18 ? 'green' : tMod < 21 ? 'amber' : 'red';
      const xPhase: TrafficPhase = tMod < 21 ? 'red' : tMod < 39 ? 'green' : 'amber';

      for (const tl of trafficLights) {
        const ph = tl.axis === 'z' ? zPhase : xPhase;
        tl.redMat.emissiveIntensity = ph === 'red' ? 2.8 : 0.12;
        tl.amberMat.emissiveIntensity = ph === 'amber' ? 2.8 : 0.12;
        tl.greenMat.emissiveIntensity = ph === 'green' ? 2.8 : 0.12;
      }
      return { xPhase, zPhase };
    },
  };
}
