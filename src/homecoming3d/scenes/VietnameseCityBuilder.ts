import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { AssetManager, ensureUv2 } from '../../game3d/assets/AssetManager';
import { createSignCanvasTexture } from '../../game3d/assets/textures/ProceduralTextures';
import { buildNpcVehicle, NpcVehicleRig } from '../../game3d/assets/vehicles/traffic/NpcVehicleBuilders';
import { buildDetailedTree, makeBeveledGeo } from '../models/DetailedFurnitureAndProps';
import { buildStreetLampHaloGeometry } from '../rendering/AtmosphericNightSky';
import {
  buildBanhMiStall,
  buildCucMamXoiPot,
  buildHondaWave,
  buildRedPlasticStool,
  buildTraDaCart,
  buildTrashBin,
  buildVietnamFlag,
} from '../models/VietnamesePropsPack';

export interface VietnameseCityResult {
  root: THREE.Group;
  traffic: { rig: NpcVehicleRig; x: number; dir: number; speed: number }[];
  update: (dt: number) => void;
}

function buildCitySignMat(
  title: string,
  subtitle: string,
  bg: string,
  fg: string,
  border: string,
  assets: AssetManager,
  maxAnisotropy: number
): THREE.MeshStandardMaterial {
  const tex = createSignCanvasTexture(title, subtitle, bg, fg, border, maxAnisotropy);
  assets.registerTexture(tex);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.08,
  });
}

export interface RedCityBusRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  setTurnSignal: (dir: -1 | 0 | 1, elapsedSec: number) => void;
  setBraking: (braking: boolean) => void;
}

/**
 * Builds a realistic Red Vietnamese City Bus ("Xe Buýt Đô Thị Đỏ") with articulated steer pivots,
 * rolling wheels, brake lights, and left/right turn signals (zero basic primitives).
 */
export function buildRedCityBusRig(assets: AssetManager, maxAnisotropy: number): RedCityBusRig {
  const bus = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.25,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.72,
    roughness: 0.12,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const turnLeftMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
  });
  const turnRightMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
  });

  // Sculpted bus shell (10.4m long along X; front is +X = 5.2, rear is -X = -5.2)
  const hull = new THREE.Mesh(makeBeveledGeo(10.4, 2.35, 2.52, 0.14, 0.04), redMat);
  hull.position.set(0, 1.62, 0);
  hull.castShadow = true;
  const roof = new THREE.Mesh(makeBeveledGeo(9.8, 0.16, 2.25, 0.08, 0.03), whiteMat);
  roof.position.set(0, 2.84, 0);
  const sideStripe = new THREE.Mesh(makeBeveledGeo(10.46, 0.22, 2.55, 0.02, 0.01), whiteMat);
  sideStripe.position.set(0, 1.32, 0);

  // Continuous tinted passenger glass band + windshield
  const sideGlass = new THREE.Mesh(makeBeveledGeo(8.9, 0.92, 2.56, 0.04, 0.015), glassMat);
  sideGlass.position.set(-0.2, 2.08, 0);
  const frontGlass = new THREE.Mesh(makeBeveledGeo(0.08, 1.15, 2.28, 0.04, 0.015), glassMat);
  frontGlass.position.set(5.2, 2.02, 0);
  const routeSign = new THREE.Mesh(
    makeBeveledGeo(0.1, 0.28, 1.35, 0.02, 0.008),
    buildCitySignMat('TUYẾN 08', 'BẾN XE · TRUNG TÂM', '#090d16', '#facc15', '#dc2626', assets, maxAnisotropy)
  );
  routeSign.position.set(5.21, 2.62, 0);
  bus.add(hull, roof, sideStripe, sideGlass, frontGlass, routeSign);

  // Brake lamps & Left/Right turn signals (front +X, left -Z, right +Z)
  for (const sz of [-1.05, 1.05]) {
    const tMat = sz < 0 ? turnLeftMat : turnRightMat;
    const brakeLamp = new THREE.Mesh(makeBeveledGeo(0.08, 0.34, 0.22, 0.02, 0.006), brakeMat);
    brakeLamp.position.set(-5.2, 1.05, sz);
    const rearTurn = new THREE.Mesh(makeBeveledGeo(0.08, 0.16, 0.2, 0.015, 0.005), tMat);
    rearTurn.position.set(-5.2, 0.72, sz);
    const frontTurn = new THREE.Mesh(makeBeveledGeo(0.08, 0.14, 0.22, 0.015, 0.005), tMat);
    frontTurn.position.set(5.2, 0.72, sz);
    bus.add(brakeLamp, rearTurn, frontTurn);
  }

  // Lathe wheels (local axle along Z; roll rotation around Z!)
  const wheelGeo = ensureUv2(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, -0.14),
        new THREE.Vector2(0.46, -0.14),
        new THREE.Vector2(0.49, -0.09),
        new THREE.Vector2(0.49, 0.09),
        new THREE.Vector2(0.46, 0.14),
        new THREE.Vector2(0.02, 0.14),
      ],
      16
    )
  );
  wheelGeo.rotateX(Math.PI * 0.5);
  const hubGeo = ensureUv2(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, -0.15),
        new THREE.Vector2(0.25, -0.15),
        new THREE.Vector2(0.25, 0.15),
        new THREE.Vector2(0.02, 0.15),
      ],
      12
    )
  );
  hubGeo.rotateX(Math.PI * 0.5);
  for (const wx of [-3.1, 3.1]) {
    for (const wz of [-1.22, 1.22]) {
      const wheelGrp = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      wheelGrp.add(tire, hub);
      wheels.push(wheelGrp);
      if (wx > 0) {
        const pivot = new THREE.Group();
        pivot.position.set(wx, 0.49, wz);
        pivot.add(wheelGrp);
        frontSteerPivots.push(pivot);
        bus.add(pivot);
      } else {
        wheelGrp.position.set(wx, 0.49, wz);
        bus.add(wheelGrp);
      }
    }
  }

  return {
    root: bus,
    wheels,
    frontSteerPivots,
    setTurnSignal: (dir, elapsedSec) => {
      const blinkOn = Math.sin(elapsedSec * 12.5) > 0;
      turnLeftMat.emissiveIntensity = dir < 0 && blinkOn ? 3.0 : 0.08;
      turnRightMat.emissiveIntensity = dir > 0 && blinkOn ? 3.0 : 0.08;
    },
    setBraking: (braking) => {
      brakeMat.emissiveIntensity = braking ? 2.8 : 0.55;
    },
  };
}

export function buildRedCityBusMesh(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  return buildRedCityBusRig(assets, maxAnisotropy).root;
}

function createSevenElevenSignTexture(
  variant: 'fascia' | 'square' | 'shelves',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = variant === 'fascia' ? 512 : 256;
  c.height = variant === 'fascia' ? 128 : 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    if (variant === 'fascia') {
      ctx.fillStyle = '#123838';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#0c2727';
      ctx.fillRect(6, 6, c.width - 12, c.height - 12);
      ctx.font = '900 78px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ef4444';
      ctx.fillText('7', 42, 66);
      ctx.fillStyle = '#34d399';
      ctx.font = '900 62px sans-serif';
      ctx.fillText('-ELEVEN', 98, 66);
    } else if (variant === 'square') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#047857';
      ctx.fillRect(0, 0, 256, 36);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 36, 256, 26);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 224, 256, 32);
      ctx.fillStyle = '#dc2626';
      ctx.font = '900 135px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('7', 128, 128);
      ctx.fillStyle = '#065f46';
      ctx.font = '900 32px sans-serif';
      ctx.fillText('ELEVEN', 128, 138);
    } else {
      // Bright convenience store interior shelves & snacks
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, 256, 256);
      const rowColors = ['#ef4444', '#facc15', '#38bdf8', '#a855f7', '#22c55e'];
      for (let row = 0; row < 5; row++) {
        const y = 18 + row * 48;
        ctx.fillStyle = '#334155';
        ctx.fillRect(8, y + 32, 240, 6);
        for (let col = 0; col < 10; col++) {
          ctx.fillStyle = rowColors[(row + col) % rowColors.length];
          ctx.fillRect(14 + col * 23, y + 4, 17, 26);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a realistic 7-Eleven 24H convenience store matching 1796813931881.jpg:
 * - Slanted grey brick/concrete building + signature orange/green/red 3-stripe canopy fascia
 * - Centered dark-teal "7-ELEVEN" illuminated fascia sign + 2 rooftop corner floodlights
 * - Glass mullions showing bright stocked shelves, yellow steel bollards, right roller shutter & ramp, left fenced dumpster
 * (Strictly zero basic primitive geometries).
 */
export function buildSevenElevenStore(
  assets: AssetManager,
  maxAnisotropy: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'seven_eleven_store';

  const greyBrickMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    normalMap: assets.textures.brickNormal,
    roughness: 0.85,
  });
  const darkBrickMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    normalMap: assets.textures.brickNormal,
    roughness: 0.88,
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.25,
    roughness: 0.38,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    emissive: 0x047857,
    emissiveIntensity: 0.25,
    roughness: 0.38,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.25,
    roughness: 0.38,
  });
  const yellowBollardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfef9c3,
    emissiveIntensity: 2.2,
  });
  const fasciaTex = createSevenElevenSignTexture('fascia', maxAnisotropy);
  const squareTex = createSevenElevenSignTexture('square', maxAnisotropy);
  const shelvesTex = createSevenElevenSignTexture('shelves', maxAnisotropy);
  assets.registerTexture(fasciaTex);
  assets.registerTexture(squareTex);
  assets.registerTexture(shelvesTex);

  const fasciaMat = new THREE.MeshStandardMaterial({
    map: fasciaTex,
    emissive: 0x115e59,
    emissiveIntensity: 0.65,
    roughness: 0.32,
  });
  const squareLogoMat = new THREE.MeshStandardMaterial({
    map: squareTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });
  const interiorShelvesMat = new THREE.MeshStandardMaterial({
    map: shelvesTex,
    emissive: 0xfef9c3,
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });

  // Main building shell (front faces -Z toward boulevard when placed on far sidewalk!)
  const mainBody = new THREE.Mesh(makeBeveledGeo(11.6, 4.1, 6.4, 0.06, 0.025), greyBrickMat);
  mainBody.position.set(0, 2.05, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Sloped dark roof cap & protruding front canopy
  const roofCap = new THREE.Mesh(makeBeveledGeo(12.3, 0.28, 7.6, 0.04, 0.015), roofDarkMat);
  roofCap.position.set(0, 4.35, -0.35);
  roofCap.rotation.x = 0.045;
  g.add(roofCap);

  // Classic 3-stripe fascia (Orange / Green / Red) across front canopy
  const stripeW = 12.2;
  const orgStripe = new THREE.Mesh(makeBeveledGeo(stripeW, 0.22, 0.16, 0.02, 0.008), orangeMat);
  orgStripe.position.set(0, 4.02, -4.08);
  const grnStripe = new THREE.Mesh(makeBeveledGeo(stripeW, 0.28, 0.16, 0.02, 0.008), greenMat);
  grnStripe.position.set(0, 3.77, -4.08);
  const redStripe = new THREE.Mesh(makeBeveledGeo(stripeW, 0.22, 0.16, 0.02, 0.008), redMat);
  redStripe.position.set(0, 3.52, -4.08);
  g.add(orgStripe, grnStripe, redStripe);

  // Centered 7-ELEVEN dark-teal illuminated fascia sign
  const mainSign = new THREE.Mesh(makeBeveledGeo(5.2, 0.84, 0.22, 0.03, 0.01), fasciaMat);
  mainSign.position.set(0.35, 3.78, -4.16);
  g.add(mainSign);

  // Bright under-canopy LED strips + diagonal brackets
  for (let lx = -4.5; lx <= 4.5; lx += 3.0) {
    const led = new THREE.Mesh(makeBeveledGeo(2.4, 0.06, 0.18, 0.01, 0.004), ledStripMat);
    led.position.set(lx, 3.36, -3.65);
    const bracket = new THREE.Mesh(makeBeveledGeo(0.08, 0.08, 0.82, 0.01, 0.004), roofDarkMat);
    bracket.position.set(lx - 1.1, 3.12, -3.52);
    bracket.rotation.x = 0.62;
    g.add(led, bracket);
  }

  // Two rooftop corner floodlights
  for (const fx of [-4.9, 5.2]) {
    const stalk = new THREE.Mesh(makeBeveledGeo(0.08, 0.42, 0.08, 0.01, 0.004), steelMat);
    stalk.position.set(fx, 4.62, -3.7);
    const lamp = new THREE.Mesh(makeBeveledGeo(0.34, 0.22, 0.14, 0.02, 0.008), ledStripMat);
    lamp.position.set(fx, 4.82, -3.76);
    lamp.rotation.x = 0.28;
    g.add(stalk, lamp);
  }

  // Lit stocked interior window panels & vertical dark mullions + entry door
  const glassBack = new THREE.Mesh(makeBeveledGeo(8.2, 2.75, 0.1, 0.02, 0.006), interiorShelvesMat);
  glassBack.position.set(-1.3, 1.55, -3.22);
  g.add(glassBack);

  for (let mx = -5.4; mx <= 2.8; mx += 1.64) {
    const mullion = new THREE.Mesh(makeBeveledGeo(0.08, 2.95, 0.14, 0.01, 0.004), roofDarkMat);
    mullion.position.set(mx, 1.55, -3.25);
    g.add(mullion);
  }
  // Low brick knee panels below windows + 4 yellow steel bollards
  for (const kx of [-4.5, -0.6, 1.1, 2.5]) {
    const knee = new THREE.Mesh(makeBeveledGeo(1.45, 0.92, 0.22, 0.02, 0.008), darkBrickMat);
    knee.position.set(kx, 0.46, -3.28);
    g.add(knee);
  }
  const squareBlade = new THREE.Mesh(makeBeveledGeo(0.66, 0.66, 0.12, 0.02, 0.008), squareLogoMat);
  squareBlade.position.set(1.85, 1.95, -3.42);
  g.add(squareBlade);

  const bollardGeo = ensureUv2(
    new THREE.LatheGeometry(
      [new THREE.Vector2(0.09, 0), new THREE.Vector2(0.085, 0.85), new THREE.Vector2(0.0, 0.89)],
      10
    )
  );
  for (const bx of [-4.6, -1.6, 0.5, 2.35]) {
    const bollard = new THREE.Mesh(bollardGeo, yellowBollardMat);
    bollard.position.set(bx, 0, -3.75);
    g.add(bollard);
  }

  // Right-side roller shutter door + sloped concrete ramp + steel pipe handrails
  const shutter = new THREE.Mesh(makeBeveledGeo(2.35, 2.65, 0.12, 0.02, 0.006), steelMat);
  shutter.position.set(4.15, 1.48, -3.22);
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(1.85, 0);
  rampShape.lineTo(0, 0.42);
  rampShape.closePath();
  const rampGeo = ensureUv2(
    new THREE.ExtrudeGeometry(rampShape, {
      depth: 2.1,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 1,
    })
  );
  rampGeo.rotateY(Math.PI * 0.5);
  const rampMesh = new THREE.Mesh(rampGeo, greyBrickMat);
  rampMesh.position.set(3.1, 0, -3.25);
  g.add(shutter, rampMesh);

  for (const rx of [3.15, 5.15]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, 0.92, -3.28),
      new THREE.Vector3(rx, 0.55, -5.05),
    ]);
    const rail = new THREE.Mesh(ensureUv2(new THREE.TubeGeometry(railCurve, 6, 0.032, 6, false)), steelMat);
    g.add(rail);
    for (const [py, pz] of [
      [0.46, -3.35],
      [0.28, -4.95],
    ]) {
      const postCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx, 0, pz),
        new THREE.Vector3(rx, py + 0.45, pz),
      ]);
      const post = new THREE.Mesh(ensureUv2(new THREE.TubeGeometry(postCurve, 4, 0.028, 6, false)), steelMat);
      g.add(post);
    }
  }

  // Left-side fenced green dumpster enclosure
  const dumpster = new THREE.Mesh(makeBeveledGeo(1.35, 0.95, 1.35, 0.05, 0.02), greenMat);
  dumpster.position.set(-6.7, 0.48, -1.6);
  const fencePostL = new THREE.Mesh(makeBeveledGeo(0.08, 1.9, 0.08, 0.01, 0.004), steelMat);
  fencePostL.position.set(-7.5, 0.95, -2.6);
  const fenceBeam = new THREE.Mesh(makeBeveledGeo(1.8, 0.08, 0.08, 0.01, 0.004), steelMat);
  fenceBeam.position.set(-6.6, 1.85, -2.6);
  g.add(dumpster, fencePostL, fenceBeam);

  return g;
}

/**
 * Builds a modular Vietnamese Urban City District matching Reference Image 1:
 * - 4-way asphalt intersection with zebra crosswalks on all 4 arms & red/white curbed green median
 * - Iconic Vietnamese landmarks: vinaphone shop, Circle K corner with red patio umbrellas, FPT glass tower, 7-Eleven 24H
 * - Dual bus stop shelters ("TRẠM XE BUÝT"), red city bus, and lattice telecom tower
 */
export function buildVietnameseCityDistrict(
  assets: AssetManager,
  maxAnisotropy: number,
  options?: {
    length?: number;
    roadZ?: number;
    includeFarSide?: boolean;
    includeOverpass?: boolean;
    includeTraffic?: boolean;
  }
): VietnameseCityResult {
  const root = new THREE.Group();
  root.name = 'vietnamese_city_district';

  const len = options?.length ?? 84;
  const roadZ = options?.roadZ ?? 14.5;
  const includeFarSide = options?.includeFarSide ?? true;
  const includeOverpass = options?.includeOverpass ?? true;
  const includeTraffic = options?.includeTraffic ?? true;
  const crossX = -3.0;
  const crossW = 10.6;

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: assets.textures.asphaltAlbedo,
    roughness: 0.86,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: assets.textures.sidewalkAlbedo,
    roughness: 0.82,
  });
  const wallWarmMat = new THREE.MeshStandardMaterial({
    map: assets.textures.facadeWarmAlbedo,
    roughness: 0.78,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.78,
  });
  const glassBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    metalness: 0.58,
    roughness: 0.14,
  });
  const glassDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.14,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const redPaintMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  const bluePaintMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.7,
    roughness: 0.35,
  });

  // 1. Multi-Lane Urban Boulevard + Perpendicular Cross-Street Intersection (Procedural Beveled Surfaces)
  const roadWidth = 16.5;
  const road = new THREE.Mesh(makeBeveledGeo(len + 20, 0.04, roadWidth, 0.01, 0.005), asphaltMat);
  road.position.set(0, -0.095, roadZ);
  road.receiveShadow = true;
  root.add(road);

  const crossRoad = new THREE.Mesh(makeBeveledGeo(crossW, 0.042, 42, 0.01, 0.005), asphaltMat);
  crossRoad.position.set(crossX, -0.092, roadZ + 12.5);
  crossRoad.receiveShadow = true;
  root.add(crossRoad);

  // Dashed lane lines along boulevard (skipped inside 4-way intersection box)
  for (const laneOff of [-4.1, 4.1]) {
    for (let x = -len * 0.46; x <= len * 0.46; x += 6.2) {
      if (x > crossX - crossW * 0.68 && x < crossX + crossW * 0.68) continue;
      const dash = new THREE.Mesh(makeBeveledGeo(2.8, 0.014, 0.14, 0.004, 0.002), whiteLineMat);
      dash.position.set(x, -0.072, roadZ + laneOff);
      root.add(dash);
    }
  }
  // Center dashed line along cross street
  for (let cz = roadZ + 11.2; cz <= roadZ + 32; cz += 5.4) {
    const cDash = new THREE.Mesh(makeBeveledGeo(0.14, 0.014, 2.4, 0.004, 0.002), whiteLineMat);
    cDash.position.set(crossX, -0.068, cz);
    root.add(cDash);
  }

  // Zebra Crosswalks on both main boulevard sides & cross street
  for (const cx of [crossX - crossW * 0.66, crossX + crossW * 0.66]) {
    for (let pz = roadZ - 6.8; pz <= roadZ + 6.8; pz += 1.05) {
      const stripe = new THREE.Mesh(makeBeveledGeo(2.4, 0.014, 0.5, 0.004, 0.002), whiteLineMat);
      stripe.position.set(cx, -0.069, pz);
      root.add(stripe);
    }
  }
  for (let px = crossX - 4.0; px <= crossX + 4.0; px += 1.05) {
    const cStripe = new THREE.Mesh(makeBeveledGeo(0.5, 0.014, 2.4, 0.004, 0.002), whiteLineMat);
    cStripe.position.set(px, -0.067, roadZ + 9.6);
    root.add(cStripe);
  }

  // Center Median Island with alternating red/white curb blocks & green hedges (split cleanly at intersection)
  const medianHedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f6b28, roughness: 0.85 });
  const medianHedgeGeo = makeBeveledGeo(2.8, 0.42, 0.58, 0.14, 0.05);
  const medianCurbGeo = makeBeveledGeo(1.7, 0.22, 0.94, 0.02, 0.008);
  for (const [segStart, segEnd] of [
    [-len * 0.46, crossX - crossW * 0.85],
    [crossX + crossW * 0.85, len * 0.46],
  ]) {
    const segLen = Math.max(2, segEnd - segStart);
    const segCenter = (segStart + segEnd) * 0.5;
    const medianBase = new THREE.Mesh(makeBeveledGeo(segLen, 0.2, 0.9, 0.03, 0.01), concreteMat);
    medianBase.position.set(segCenter, 0.0, roadZ);
    root.add(medianBase);
    for (let mx = segStart + 1.8; mx <= segEnd - 1.8; mx += 3.6) {
      const hedge = new THREE.Mesh(medianHedgeGeo, medianHedgeMat);
      hedge.position.set(mx, 0.3, roadZ);
      const curbBlock = new THREE.Mesh(
        medianCurbGeo,
        Math.round(mx) % 2 === 0 ? redPaintMat : whiteLineMat
      );
      curbBlock.position.set(mx, 0.01, roadZ);
      root.add(hedge, curbBlock);
    }
  }

  // Near Sidewalk + Split Far Sidewalk Blocks flanking the Cross Street
  const nearSw = new THREE.Mesh(makeBeveledGeo(len + 10, 0.16, 4.4, 0.02, 0.01), sidewalkMat);
  nearSw.position.set(0, -0.04, roadZ - 10.4);
  nearSw.receiveShadow = true;
  root.add(nearSw);

  const farLeftW = len * 0.5 + 5 + (crossX - crossW * 0.5);
  const farLeftSw = new THREE.Mesh(makeBeveledGeo(farLeftW, 0.16, 5.4, 0.03, 0.012), sidewalkMat);
  farLeftSw.position.set(-(len * 0.5 + 5) + farLeftW * 0.5, -0.04, roadZ + 10.8);
  farLeftSw.receiveShadow = true;
  const farRightStart = crossX + crossW * 0.5;
  const farRightEnd = len * 0.5 + 5;
  const farRightW = farRightEnd - farRightStart;
  const farRightSw = new THREE.Mesh(makeBeveledGeo(farRightW, 0.16, 5.4, 0.03, 0.012), sidewalkMat);
  farRightSw.position.set(farRightStart + farRightW * 0.5, -0.04, roadZ + 10.8);
  farRightSw.receiveShadow = true;
  root.add(farLeftSw, farRightSw);

  // Dual Bus Stop Shelters ("TRẠM XE BUÝT") matching Reference Image 1
  const buildShelter = (sx: number, sz: number, rotY = 0) => {
    const sh = new THREE.Group();
    sh.position.set(sx, 0.04, sz);
    sh.rotation.y = rotY;
    const shRoof = new THREE.Mesh(makeBeveledGeo(4.4, 0.14, 1.8, 0.04, 0.015), steelMat);
    shRoof.position.y = 2.55;
    const shBack = new THREE.Mesh(makeBeveledGeo(4.2, 2.3, 0.08, 0.02, 0.008), glassBlueMat);
    shBack.position.set(0, 1.35, -0.75);
    const shBench = new THREE.Mesh(makeBeveledGeo(2.8, 0.08, 0.45, 0.02, 0.008), steelMat);
    shBench.position.set(0, 0.52, -0.35);
    const shSign = new THREE.Mesh(
      makeBeveledGeo(2.6, 0.42, 0.1, 0.02, 0.008),
      buildCitySignMat('TRẠM XE BUÝT', 'TUYẾN SÀI GÒN - QUÊ NHÀ', '#1e3a8a', '#facc15', '#38bdf8', assets, maxAnisotropy)
    );
    shSign.position.set(0, 2.75, 0.85);
    for (const px of [-1.9, 1.9]) {
      const post = new THREE.Mesh(makeBeveledGeo(0.09, 2.55, 0.09, 0.015, 0.006), steelMat);
      post.position.set(px, 1.28, -0.7);
      sh.add(post);
    }
    sh.add(shRoof, shBack, shBench, shSign);
    root.add(sh);
  };
  buildShelter(-13.5, roadZ - 8.8, 0);
  buildShelter(14.5, roadZ + 9.2, Math.PI);

  // Featured Red Urban Bus in boulevard lane (matching Reference Image 1)
  const parkedRedBus = buildRedCityBusMesh(assets, maxAnisotropy);
  parkedRedBus.position.set(1.5, -0.05, roadZ + 3.4);
  parkedRedBus.rotation.y = Math.PI;
  root.add(parkedRedBus);

  // Sidewalk Vietnamese street atmosphere
  const sidewalkFlag = buildVietnamFlag(assets, maxAnisotropy, { height: 3.3 });
  sidewalkFlag.position.set(-17.0, 0.04, roadZ - 8.6);
  const cityTraDa = buildTraDaCart(assets, maxAnisotropy);
  cityTraDa.position.set(-5.0, 0.04, roadZ - 9.4);
  const cityBanhMi = buildBanhMiStall(assets, maxAnisotropy);
  cityBanhMi.position.set(3.5, 0.04, roadZ - 9.4);
  const cityWave = buildHondaWave(assets, 0x991b1b);
  cityWave.position.set(1.4, 0.04, roadZ - 9.2);
  cityWave.rotation.y = Math.PI * 0.3;
  const cityBin = buildTrashBin(assets, maxAnisotropy);
  cityBin.position.set(-7.6, 0.04, roadZ - 8.8);
  const cityStool = buildRedPlasticStool(assets);
  cityStool.position.set(-4.2, 0.04, roadZ - 9.9);
  const cityCuc = buildCucMamXoiPot(assets);
  cityCuc.position.set(-15.8, 0.04, roadZ - 8.7);
  root.add(sidewalkFlag, cityTraDa, cityBanhMi, cityWave, cityBin, cityStool, cityCuc);

  // Blue Directional Highway Sign ("Bến Xe / Trung Tâm ↑")
  const dirPost = new THREE.Mesh(makeBeveledGeo(0.14, 4.6, 0.14, 0.02, 0.008), steelMat);
  dirPost.position.set(22, 2.3, roadZ - 8.6);
  const dirBoard = new THREE.Mesh(
    makeBeveledGeo(2.5, 1.15, 0.1, 0.03, 0.01),
    buildCitySignMat('Bến Xe ↑', 'Trung Tâm Thành Phố', '#1d4ed8', '#ffffff', '#e2e8f0', assets, maxAnisotropy)
  );
  dirBoard.position.set(22, 4.2, roadZ - 8.5);
  root.add(dirPost, dirBoard);

  // 2. Iconic Vietnamese City Landmarks along Boulevard (Matching Reference Image 1 + 7-Eleven)
  if (includeFarSide) {
    const shopZ = roadZ + 19.5;

    // A0. VinMart+ Corner Convenience Store & 3-Story Residential Block ([-46.0 .. -37.0])
    const vinMart = new THREE.Group();
    vinMart.position.set(-41.5, 0, shopZ - 0.5);
    const vmUpper = new THREE.Mesh(makeBeveledGeo(8.8, 8.8, 6.6, 0.08, 0.03), concreteMat);
    vmUpper.position.y = 4.4;
    const vmBand = new THREE.Mesh(makeBeveledGeo(9.0, 1.35, 0.45, 0.03, 0.012), redPaintMat);
    vmBand.position.set(0, 3.25, -3.45);
    const vmSign = new THREE.Mesh(
      makeBeveledGeo(8.2, 1.05, 0.16, 0.02, 0.008),
      buildCitySignMat('VinMart+', 'CỬA HÀNG TIỆN LỢI 24H', '#dc2626', '#ffffff', '#fef08a', assets, maxAnisotropy)
    );
    vmSign.position.set(0, 3.25, -3.68);
    const vmGlass = new THREE.Mesh(makeBeveledGeo(8.0, 2.55, 0.16, 0.02, 0.008), glassDarkMat);
    vmGlass.position.set(0, 1.32, -3.32);
    const vmWindowGrid = new THREE.Mesh(makeBeveledGeo(7.8, 3.8, 0.12, 0.02, 0.008), glassBlueMat);
    vmWindowGrid.position.set(0, 6.2, -3.3);
    vinMart.add(vmUpper, vmBand, vmSign, vmGlass, vmWindowGrid);
    root.add(vinMart);

    // A. vinaphone Shop Building ([-34.8 .. -26.4], 2.2m gap from VinMart+)
    const vinaphone = new THREE.Group();
    vinaphone.position.set(-30.6, 0, shopZ);
    const vpBody = new THREE.Mesh(makeBeveledGeo(8.2, 9.0, 6.8, 0.08, 0.03), concreteMat);
    vpBody.position.y = 4.5;
    const vpSign = new THREE.Mesh(
      makeBeveledGeo(7.8, 2.1, 0.32, 0.04, 0.015),
      buildCitySignMat('vinaphone', 'TRUNG TÂM GIAO DỊCH · SIM SỐ 5G', '#0284c7', '#ffffff', '#7dd3fc', assets, maxAnisotropy)
    );
    vpSign.position.set(0, 5.8, -3.55);
    const vpGlass = new THREE.Mesh(makeBeveledGeo(7.2, 2.7, 0.16, 0.02, 0.008), glassBlueMat);
    vpGlass.position.set(0, 1.45, -3.42);
    const vpTrim = new THREE.Mesh(makeBeveledGeo(8.4, 0.38, 0.42, 0.03, 0.01), bluePaintMat);
    vpTrim.position.set(0, 3.15, -3.45);
    vinaphone.add(vpBody, vpSign, vpGlass, vpTrim);
    root.add(vinaphone);

    // White Modern Residential High-Rise Tower rising clearly behind shophouses
    const whiteTower = new THREE.Group();
    whiteTower.position.set(-16.5, 0, shopZ + 15.5);
    const wtBody = new THREE.Mesh(makeBeveledGeo(10.5, 29.0, 9.0, 0.12, 0.04), whiteLineMat);
    wtBody.position.y = 14.5;
    const wtCrown = new THREE.Mesh(makeBeveledGeo(11.1, 0.9, 9.6, 0.06, 0.02), concreteMat);
    wtCrown.position.y = 29.1;
    whiteTower.add(wtBody, wtCrown);
    const winBandGeo = makeBeveledGeo(9.2, 1.35, 9.18, 0.02, 0.008);
    for (let fy = 4.5; fy <= 26.5; fy += 3.1) {
      const winBand = new THREE.Mesh(winBandGeo, glassDarkMat);
      winBand.position.y = fy;
      whiteTower.add(winBand);
    }
    root.add(whiteTower);

    // Adjacent 2-story Vietnamese shophouse between vinaphone and Circle K ([-24.2 .. -18.8], 2.2m gap both sides!)
    const midHouse = new THREE.Mesh(makeBeveledGeo(5.2, 6.8, 6.4, 0.06, 0.02), wallWarmMat);
    midHouse.position.set(-21.5, 3.4, shopZ + 0.2);
    const midBalcony = new THREE.Mesh(makeBeveledGeo(5.4, 0.24, 1.1, 0.03, 0.01), concreteMat);
    midBalcony.position.set(-21.5, 3.6, shopZ - 3.3);
    root.add(midHouse, midBalcony);

    // B. Corner Circle K Red Convenience Store ([-16.6 .. -9.0], clear of cross-street & midHouse)
    const circleK = new THREE.Group();
    circleK.position.set(crossX - crossW * 0.5 - 4.5, 0, shopZ - 1.2);
    const ckBody = new THREE.Mesh(makeBeveledGeo(7.0, 4.4, 6.2, 0.08, 0.025), whiteLineMat);
    ckBody.position.y = 2.2;
    const ckRoof = new THREE.Mesh(makeBeveledGeo(7.6, 1.15, 6.8, 0.06, 0.02), redPaintMat);
    ckRoof.position.y = 4.6;
    const ckSignFront = new THREE.Mesh(
      makeBeveledGeo(7.0, 1.05, 0.28, 0.03, 0.01),
      buildCitySignMat('Circle K', 'MỞ CỬA 24/7 · TIỆN LỢI', '#dc2626', '#ffffff', '#f97316', assets, maxAnisotropy)
    );
    ckSignFront.position.set(0, 4.6, -3.5);
    const ckSignSide = new THREE.Mesh(
      makeBeveledGeo(0.28, 1.05, 6.0, 0.03, 0.01),
      buildCitySignMat('Circle K', '24H', '#dc2626', '#ffffff', '#f97316', assets, maxAnisotropy)
    );
    ckSignSide.position.set(3.85, 4.6, 0);
    const ckGlass = new THREE.Mesh(makeBeveledGeo(6.2, 2.7, 0.14, 0.02, 0.008), glassDarkMat);
    ckGlass.position.set(0, 1.45, -3.12);
    circleK.add(ckBody, ckRoof, ckSignFront, ckSignSide, ckGlass);

    // 2 Red Patio Umbrellas + Cafe Tables on Circle K sidewalk corner
    const umbrellaCanopyGeo = ensureUv2(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.02, 0.34),
          new THREE.Vector2(0.65, 0.16),
          new THREE.Vector2(1.08, -0.02),
          new THREE.Vector2(1.05, -0.05),
        ],
        10
      )
    );
    const umbPoleGeo = ensureUv2(
      new THREE.LatheGeometry([new THREE.Vector2(0.03, 0), new THREE.Vector2(0.026, 2.25)], 8)
    );
    for (const ux of [-1.8, 1.6]) {
      const pole = new THREE.Mesh(umbPoleGeo, steelMat);
      pole.position.set(ux, 0.04, -4.35);
      const canopy = new THREE.Mesh(umbrellaCanopyGeo, redPaintMat);
      canopy.position.set(ux, 2.22, -4.35);
      const tblTop = new THREE.Mesh(makeBeveledGeo(0.68, 0.06, 0.68, 0.14, 0.02), whiteLineMat);
      tblTop.position.set(ux, 0.72, -4.35);
      const stool = buildRedPlasticStool(assets);
      stool.position.set(ux + 0.55, 0.04, -4.45);
      circleK.add(pole, canopy, tblTop, stool);
    }
    root.add(circleK);

    // C. FPT Blue Glass Curtain-Wall Tower ([3.9 .. 13.1], clear of cross-street 2.3)
    const fptTower = new THREE.Group();
    fptTower.position.set(crossX + crossW * 0.5 + 6.2, 0, shopZ + 0.6);
    const towerCore = new THREE.Mesh(makeBeveledGeo(9.2, 21.0, 8.2, 0.12, 0.04), concreteMat);
    towerCore.position.y = 10.5;
    const towerGlass = new THREE.Mesh(makeBeveledGeo(8.3, 18.2, 8.45, 0.06, 0.02), glassBlueMat);
    towerGlass.position.y = 10.2;
    const fptHeader = new THREE.Mesh(
      makeBeveledGeo(7.6, 1.9, 0.36, 0.04, 0.015),
      buildCitySignMat('FPT', 'TẬP ĐOÀN CÔNG NGHỆ · VIỆT NAM', '#0f172a', '#f97316', '#22c55e', assets, maxAnisotropy)
    );
    fptHeader.position.set(0, 19.6, -4.25);
    const fptRetailBand = new THREE.Mesh(
      makeBeveledGeo(8.4, 1.2, 0.3, 0.03, 0.01),
      buildCitySignMat('FPT Shop', 'VIỄN THÔNG · DI ĐỘNG', '#dc2626', '#fef08a', '#f97316', assets, maxAnisotropy)
    );
    fptRetailBand.position.set(0, 3.6, -4.25);
    fptTower.add(towerCore, towerGlass, fptHeader, fptRetailBand);
    root.add(fptTower);

    // C2. 7-Eleven 24H Convenience Store ([15.45 .. 29.15], 2.35m gap from FPT!)
    const sevenEleven = buildSevenElevenStore(assets, maxAnisotropy);
    sevenEleven.position.set(23.0, 0, shopZ - 0.6);
    root.add(sevenEleven);

    // D. Thế Giới Di Động ([31.5 .. 39.3], 2.35m gap from 7-Eleven!)
    const techPlaza = new THREE.Group();
    techPlaza.position.set(35.4, 0, shopZ);
    const tgddBox = new THREE.Mesh(makeBeveledGeo(7.8, 7.2, 6.4, 0.06, 0.02), glassDarkMat);
    tgddBox.position.y = 3.6;
    const tgddSign = new THREE.Mesh(
      makeBeveledGeo(7.4, 1.45, 0.28, 0.03, 0.01),
      buildCitySignMat('THẾ GIỚI DI ĐỘNG', 'ĐIỆN THOẠI · LAPTOP', '#eab308', '#0f172a', '#0f172a', assets, maxAnisotropy)
    );
    tgddSign.position.set(0, 4.6, -3.3);
    techPlaza.add(tgddBox, tgddSign);
    root.add(techPlaza);

    // E. Bệnh Viện ([41.7 .. 51.9], 2.4m gap from techPlaza!)
    const hospital = new THREE.Group();
    hospital.position.set(46.8, 0, shopZ + 0.8);
    const hospBody = new THREE.Mesh(makeBeveledGeo(10.2, 13.5, 7.2, 0.1, 0.03), concreteMat);
    hospBody.position.y = 6.75;
    const hospSign = new THREE.Mesh(
      makeBeveledGeo(7.6, 1.5, 0.25, 0.04, 0.015),
      buildCitySignMat('BỆNH VIỆN', '+ CẤP CỨU 24/24', '#f8fafc', '#dc2626', '#dc2626', assets, maxAnisotropy)
    );
    hospSign.position.set(0, 12.2, -3.75);
    hospital.add(hospBody, hospSign);
    root.add(hospital);

    // E2. NHÀ THUỐC (Blue Signboard Pharmacy matching Reference Image 3)
    const pharmacy = new THREE.Group();
    pharmacy.position.set(-28.0, 0, shopZ - 0.8);
    const phBody = new THREE.Mesh(makeBeveledGeo(6.4, 7.6, 5.8, 0.08, 0.025), whiteLineMat);
    phBody.position.y = 3.8;
    const phAwning = new THREE.Mesh(makeBeveledGeo(6.6, 0.35, 1.35, 0.04, 0.015), glassBlueMat);
    phAwning.position.set(0, 3.05, -3.3);
    const phSign = new THREE.Mesh(
      makeBeveledGeo(6.2, 1.15, 0.28, 0.03, 0.01),
      buildCitySignMat('NHÀ THUỐC', 'GPP · DƯỢC PHẨM 24H', '#1d4ed8', '#ffffff', '#60a5fa', assets, maxAnisotropy)
    );
    phSign.position.set(0, 3.72, -3.0);
    const phGlass = new THREE.Mesh(makeBeveledGeo(5.4, 2.55, 0.14, 0.02, 0.008), glassDarkMat);
    phGlass.position.set(0, 1.38, -2.92);
    pharmacy.add(phBody, phAwning, phSign, phGlass);
    root.add(pharmacy);

    // E3. BÁNH MÌ (Red/Gold Vietnamese Shophouse matching Reference Image 3)
    const banhMi = new THREE.Group();
    banhMi.position.set(-36.2, 0, shopZ - 0.8);
    const bmBody = new THREE.Mesh(makeBeveledGeo(6.2, 6.8, 5.8, 0.08, 0.025), concreteMat);
    bmBody.position.y = 3.4;
    const bmAwning = new THREE.Mesh(makeBeveledGeo(6.4, 0.35, 1.25, 0.04, 0.015), redPaintMat);
    bmAwning.position.set(0, 3.0, -3.25);
    const bmSign = new THREE.Mesh(
      makeBeveledGeo(6.0, 1.12, 0.28, 0.03, 0.01),
      buildCitySignMat('BÁNH MÌ', 'ĐẶC BIỆT · NÓNG GIÒN', '#b91c1c', '#fef08a', '#f59e0b', assets, maxAnisotropy)
    );
    bmSign.position.set(0, 3.68, -3.0);
    const bmGlass = new THREE.Mesh(makeBeveledGeo(5.2, 2.45, 0.14, 0.02, 0.008), glassDarkMat);
    bmGlass.position.set(0, 1.32, -2.92);
    banhMi.add(bmBody, bmAwning, bmSign, bmGlass);
    root.add(banhMi);

    // F. Tall Red-and-White Lattice Telecom Tower (well clear of all skyline blocks)
    const towerGroup = new THREE.Group();
    towerGroup.position.set(16.5, 0, shopZ + 16.5);
    for (let seg = 0; seg < 6; seg++) {
      const w = 2.6 - seg * 0.34;
      const segMesh = new THREE.Mesh(
        ensureUv2(
          new THREE.LatheGeometry(
            [new THREE.Vector2(w * 0.5, -2.1), new THREE.Vector2(w * 0.42, 2.1)],
            4
          )
        ),
        seg % 2 === 0 ? redPaintMat : whiteLineMat
      );
      segMesh.position.y = 2.1 + seg * 4.2;
      towerGroup.add(segMesh);
    }
    const beacon = new THREE.Mesh(
      makeBeveledGeo(0.28, 0.45, 0.28, 0.05, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 })
    );
    beacon.position.y = 25.5;
    towerGroup.add(beacon);
    root.add(towerGroup);

    // Skyline high-rise towers behind boulevard (>= 5m spacing from whiteTower & telecomTower)
    for (const [bx, bh, bw] of [
      [-36, 22, 9],
      [-2, 26, 8],
      [29, 24, 9],
      [44, 20, 8],
    ]) {
      const hr = new THREE.Mesh(makeBeveledGeo(bw, bh, 7.5, 0.1, 0.03), concreteMat);
      hr.position.set(bx, bh * 0.5, shopZ + 18.0);
      root.add(hr);
    }
  }

  // 3. Elevated Highway Overpass Bridge in the distance
  if (includeOverpass) {
    const overpassX = len * 0.44;
    const deck = new THREE.Mesh(makeBeveledGeo(7.5, 1.35, 46, 0.08, 0.03), concreteMat);
    deck.position.set(overpassX, 7.6, roadZ);
    const guardL = new THREE.Mesh(makeBeveledGeo(0.35, 0.9, 46, 0.02, 0.008), concreteMat);
    guardL.position.set(overpassX - 3.55, 8.65, roadZ);
    const guardR = guardL.clone();
    guardR.position.x = overpassX + 3.55;
    root.add(deck, guardL, guardR);
    for (const pz of [roadZ - 14, roadZ - 0.1, roadZ + 14]) {
      const pier = new THREE.Mesh(makeBeveledGeo(1.8, 7.5, 1.8, 0.1, 0.03), concreteMat);
      pier.position.set(overpassX, 3.75, pz);
      root.add(pier);
    }
  }

  // 4. Street Trees + Concrete Tree Pits + Warm Night Streetlamps along both sides
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.95 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xffb347,
    emissiveIntensity: 2.2,
  });
  const lampHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffc66d,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const lampHaloGeo = buildStreetLampHaloGeometry(0.18, 2.3, 4.4);
  const treePitGeo = makeBeveledGeo(1.5, 0.14, 1.4, 0.03, 0.01);
  const treeSoilGeo = makeBeveledGeo(1.2, 0.02, 1.1, 0.008, 0.004);
  const streetPoleGeo = ensureUv2(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.12, 0),
        new THREE.Vector2(0.095, 2.0),
        new THREE.Vector2(0.08, 6.2),
      ],
      10
    )
  );
  const streetArmGeo = makeBeveledGeo(0.1, 0.1, 1.6, 0.02, 0.008);
  const streetLampGeo = makeBeveledGeo(0.32, 0.14, 0.46, 0.03, 0.01);
  let poleIdx = 0;
  let cityLightCount = 0;
  for (let x = -len * 0.44; x <= len * 0.44; x += 11) {
    for (const tz of [roadZ - 8.6, roadZ + 8.6]) {
      if (tz > roadZ && x > crossX - crossW * 0.65 && x < crossX + crossW * 0.65) continue;
      const pit = new THREE.Mesh(treePitGeo, concreteMat);
      pit.position.set(x, 0.05, tz);
      const soil = new THREE.Mesh(treeSoilGeo, soilMat);
      soil.position.set(x, 0.12, tz);
      const tree = buildDetailedTree(assets, 1.08);
      tree.position.set(x, 0.06, tz);
      tree.rotation.y = x * 0.6;
      root.add(pit, soil, tree);
    }
    const pole = new THREE.Mesh(streetPoleGeo, steelMat);
    pole.position.set(x + 4.5, 0, roadZ - 8.4);
    const arm = new THREE.Mesh(streetArmGeo, steelMat);
    arm.position.set(x + 4.5, 6.1, roadZ - 7.7);
    const lamp = new THREE.Mesh(streetLampGeo, lampBulbMat);
    lamp.position.set(x + 4.5, 6.02, roadZ - 7.0);
    const halo = new THREE.Mesh(lampHaloGeo, lampHaloMat);
    halo.position.set(x + 4.5, 5.95, roadZ - 7.0);
    root.add(pole, arm, lamp, halo);

    if (poleIdx % 3 === 1 && cityLightCount < 2) {
      const streetPt = new THREE.PointLight(0xffb85c, 4.4, 28, 1.4);
      streetPt.position.set(x + 4.5, 5.7, roadZ - 6.6);
      root.add(streetPt);
      cityLightCount++;
    }
    poleIdx++;
  }

  // 5. Urban Traffic (Cars & Motorbikes moving smoothly along boulevard)
  const traffic: { rig: NpcVehicleRig; x: number; dir: number; speed: number }[] = [];
  if (includeTraffic) {
    (['motorbike', 'sedan', 'taxi', 'motorbike', 'truck'] as const).forEach((k, i) => {
      const r = buildNpcVehicle(k, i + 1, assets);
      const dir = i % 2 === 0 ? 1 : -1;
      const startX = -len * 0.4 + i * 15;
      r.root.position.set(startX, -0.06, dir > 0 ? roadZ + 3.2 : roadZ - 3.2);
      r.root.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(r.root);
      traffic.push({ rig: r, x: startX, dir, speed: 5.8 + (i % 3) * 1.8 });
    });
  }

  return {
    root,
    traffic,
    update: (dt: number) => {
      const halfSpan = len * 0.48;
      for (const c of traffic) {
        c.x += c.dir * c.speed * dt;
        if (c.x > halfSpan) c.x = -halfSpan;
        if (c.x < -halfSpan) c.x = halfSpan;
        c.rig.root.position.x = c.x;
        for (const w of c.rig.wheels) w.rotation.x -= dt * c.speed * 2;
      }
    },
  };
}

/**
 * Exports the standalone Vietnamese City District to binary GLB for 360° viewing/download.
 */
export async function exportVietnameseCityToGLB(maxAnisotropy = 4): Promise<ArrayBuffer> {
  const assets = new AssetManager(maxAnisotropy);
  const city = buildVietnameseCityDistrict(assets, maxAnisotropy, {
    length: 76,
    roadZ: 0,
    includeFarSide: true,
    includeOverpass: true,
    includeTraffic: true,
  });
  city.root.updateMatrixWorld(true);
  const exporter = new GLTFExporter();
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      city.root,
      (res) => {
        if (res instanceof ArrayBuffer) resolve(res);
        else reject(new Error('Expected binary GLB ArrayBuffer'));
      },
      (err) => reject(err),
      { binary: true }
    );
  });
  assets.disposeAll();
  return buffer;
}
