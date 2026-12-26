import * as THREE from 'three';
import { AssetManager, ensureUv2 } from '../../game3d/assets/AssetManager';
import { createSignCanvasTexture } from '../../game3d/assets/textures/ProceduralTextures';
import {
  buildInstancedDetailedTreeParts,
  makeBeveledGeo,
  makeProceduralSurfaceGeo,
  makeRingTubeGeo,
} from '../../homecoming3d/models/DetailedFurnitureAndProps';
import {
  buildAlleyNeighborhoodCluster,
  buildBanhMiStall,
  buildFruitMarketStall,
  buildRedPlasticStool,
  buildTapHoaAndShophousePair,
  buildTraDaCart,
  buildTrashBin,
  buildVietnamFlag,
  updateVietnamFlags,
} from '../../homecoming3d/models/VietnamesePropsPack';
import {
  buildTrafficLightCountdownPole,
  TrafficLightRig,
  TrafficPhase,
} from '../../homecoming3d/models/VietnameseRoadProps';
import { buildSevenElevenStore } from '../../homecoming3d/scenes/VietnameseCityBuilder';
import {
  LANE_OFFSET,
  ROAD_COORDS,
  ROAD_HALF,
  ROAD_WIDTH,
  SIDEWALK_HEIGHT,
  SIDEWALK_OUTER,
  WORLD_HALF_SIZE,
} from '../data/cityConfig';
import { WorldBoxCollider } from '../types';

export interface OpenWorldCityResult {
  root: THREE.Group;
  colliders: WorldBoxCollider[];
  trafficLights: { rig: TrafficLightRig; axis: 'x' | 'z' }[];
  roadMat: THREE.MeshStandardMaterial;
  nightGlowMats: THREE.MeshStandardMaterial[];
  windowGlowMats: THREE.MeshStandardMaterial[];
  policeBeaconMatRed: THREE.MeshStandardMaterial;
  policeBeaconMatBlue: THREE.MeshStandardMaterial;
  updateDynamicWorld: (params: {
    elapsedSec: number;
    nightFactor: number; // 0 = bright day, 1 = night
    wetness: number; // 0 = dry, 1 = rain
    lightCycleSec: number;
  }) => { xPhase: TrafficPhase; zPhase: TrafficPhase };
}

function makeLathe(pts: [number, number][], segs = 14): THREE.LatheGeometry {
  return ensureUv2(
    new THREE.LatheGeometry(
      pts.map(([r, y]) => new THREE.Vector2(r, y)),
      segs
    )
  );
}

function makeSignMat(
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
    roughness: 0.36,
    metalness: 0.08,
    emissive: new THREE.Color(bg),
    emissiveMap: tex,
    emissiveIntensity: 0.25,
  });
}

function createWindowFacadeTexture(
  baseHex: string,
  litHex: string,
  rows: number,
  cols: number,
  maxAnisotropy: number,
  assets: AssetManager
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    const padX = 14;
    const padY = 16;
    const cellW = 512 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const hash = Math.abs(Math.sin((r * 13.7 + col * 31.3) * 4.2));
        ctx.fillStyle = hash > 0.36 ? litHex : 'rgba(15,23,42,0.72)';
        ctx.fillRect(col * cellW + padX * 0.5, r * cellH + padY * 0.5, cellW - padX, cellH - padY);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  assets.registerTexture(tex);
  return tex;
}

function createAsphaltTexture(maxAnisotropy: number, assets: AssetManager): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#363b42';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const shade = 40 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  assets.registerTexture(tex);
  return tex;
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

function buildSkyscraper(
  w: number,
  h: number,
  d: number,
  glassTint: number,
  trimColor: number,
  facadeTex: THREE.CanvasTexture,
  windowGlowMats: THREE.MeshStandardMaterial[],
  crownLabel?: string,
  assets?: AssetManager,
  maxAnisotropy = 4
): THREE.Group {
  const g = new THREE.Group();
  const winMat = new THREE.MeshStandardMaterial({
    color: glassTint,
    map: facadeTex,
    emissive: new THREE.Color(0xffdfa8),
    emissiveMap: facadeTex,
    emissiveIntensity: 0.12,
    roughness: 0.22,
    metalness: 0.62,
  });
  windowGlowMats.push(winMat);
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.45,
    metalness: 0.45,
  });

  // Podium base
  const podium = new THREE.Mesh(makeBeveledGeo(w + 2.4, 4.2, d + 2.4, 0.25, 0.08), trimMat);
  podium.position.y = 2.1;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Main tower shaft
  const shaft = new THREE.Mesh(makeBeveledGeo(w, h, d, 0.3, 0.1), winMat);
  shaft.position.y = 4.2 + h * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Structural corner mullions
  const colGeo = makeBeveledGeo(0.75, h + 0.6, 0.75, 0.08, 0.03);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, trimMat);
      col.position.set(sx * (w * 0.5 - 0.1), 4.2 + h * 0.5, sz * (d * 0.5 - 0.1));
      g.add(col);
    }
  }

  // Crown & mechanical penthouse
  const crown = new THREE.Mesh(makeBeveledGeo(w * 0.82, 2.2, d * 0.82, 0.22, 0.08), trimMat);
  crown.position.y = 4.2 + h + 1.1;
  g.add(crown);

  const spire = new THREE.Mesh(
    makeLathe(
      [
        [0.42, 0],
        [0.24, 3.2],
        [0.08, 7.0],
        [0.02, 7.8],
      ],
      10
    ),
    trimMat
  );
  spire.position.y = 4.2 + h + 2.2;
  g.add(spire);

  if (crownLabel && assets) {
    const signMat = makeSignMat(crownLabel, 'TÀI CHÍNH', '#0f172a', '#38bdf8', '#0ea5e9', assets, maxAnisotropy);
    const sign = new THREE.Mesh(makeBeveledGeo(w * 0.68, 1.5, 0.24, 0.06, 0.02), signMat);
    sign.position.set(0, 4.2 + h - 0.8, d * 0.5 + 0.14);
    g.add(sign);
  }

  return g;
}

export function buildOpenWorldCity(
  assets: AssetManager,
  maxAnisotropy: number
): OpenWorldCityResult {
  const root = new THREE.Group();
  root.name = 'openworld_vietnam_city';
  const colliders: WorldBoxCollider[] = [];
  const trafficLights: { rig: TrafficLightRig; axis: 'x' | 'z' }[] = [];
  const nightGlowMats: THREE.MeshStandardMaterial[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];

  const asphaltTex = createAsphaltTexture(maxAnisotropy, assets);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex,
    roughness: 0.88,
    metalness: 0.05,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xb7b9bd,
    normalMap: assets.textures.asphaltNormal,
    roughness: 0.86,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a44,
    roughness: 0.92,
  });
  const markingWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.65,
  });
  const markingYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.6,
  });
  const concreteTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.72,
  });

  // Base terrain lawn/urban slab (zero PlaneGeometry — custom procedural surface!)
  const totalSpan = WORLD_HALF_SIZE * 2 + 120;
  const groundGeo = makeProceduralSurfaceGeo(totalSpan, totalSpan, 1, 1);
  const groundMesh = new THREE.Mesh(groundGeo, grassMat);
  groundMesh.position.y = -0.05;
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Asphalt road network (long beveled ribbons raised cleanly above ground)
  const roadLen = WORLD_HALF_SIZE * 2 + 24;
  for (const rc of ROAD_COORDS) {
    // North-South avenue (along Z at x = rc)
    const nsRoad = new THREE.Mesh(makeBeveledGeo(ROAD_WIDTH, 0.08, roadLen, 0.02, 0.01), roadMat);
    nsRoad.position.set(rc, 0.0, 0);
    nsRoad.receiveShadow = true;
    root.add(nsRoad);

    // East-West avenue (along X at z = rc)
    const ewRoad = new THREE.Mesh(makeBeveledGeo(roadLen, 0.08, ROAD_WIDTH, 0.02, 0.01), roadMat);
    ewRoad.position.set(0, 0.005, rc);
    ewRoad.receiveShadow = true;
    root.add(ewRoad);
  }

  // Road centerlines, dashed dividers & intersection zebra crosswalks
  const dashMatGeoNS = makeBeveledGeo(0.24, 0.03, 3.6, 0.01, 0.005);
  const dashMatGeoEW = makeBeveledGeo(3.6, 0.03, 0.24, 0.01, 0.005);
  const zebraGeoNS = makeBeveledGeo(0.68, 0.03, 3.0, 0.01, 0.004);
  const zebraGeoEW = makeBeveledGeo(3.0, 0.03, 0.68, 0.01, 0.004);

  const dashMatricesNS: THREE.Matrix4[] = [];
  const dashMatricesEW: THREE.Matrix4[] = [];
  const zebraMatrices: THREE.Matrix4[] = [];
  const tmpMat = new THREE.Matrix4();

  for (const rc of ROAD_COORDS) {
    for (let s = -124; s <= 124; s += 8.5) {
      const nearCross = ROAD_COORDS.some((c) => Math.abs(s - c) < ROAD_HALF + 4.5);
      if (nearCross) continue;
      tmpMat.makeTranslation(rc, 0.052, s);
      dashMatricesNS.push(tmpMat.clone());
      tmpMat.makeTranslation(s, 0.054, rc);
      dashMatricesEW.push(tmpMat.clone());
    }
  }
  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      for (let off = -5.2; off <= 5.2; off += 1.72) {
        tmpMat.makeTranslation(rx + off, 0.055, rz - ROAD_HALF - 1.9);
        zebraMatrices.push(tmpMat.clone());
        tmpMat.makeTranslation(rx + off, 0.055, rz + ROAD_HALF + 1.9);
        zebraMatrices.push(tmpMat.clone());
      }
    }
  }

  const yellowDashNS = new THREE.InstancedMesh(dashMatGeoNS, markingYellowMat, dashMatricesNS.length);
  dashMatricesNS.forEach((m, i) => yellowDashNS.setMatrixAt(i, m));
  const yellowDashEW = new THREE.InstancedMesh(dashMatGeoEW, markingYellowMat, dashMatricesEW.length);
  dashMatricesEW.forEach((m, i) => yellowDashEW.setMatrixAt(i, m));
  const zebraNS = new THREE.InstancedMesh(zebraGeoNS, markingWhiteMat, zebraMatrices.length);
  zebraMatrices.forEach((m, i) => zebraNS.setMatrixAt(i, m));
  root.add(yellowDashNS, yellowDashEW, zebraNS);

  // Sidewalk pads & EW crosswalks
  const ewZebraMatrices: THREE.Matrix4[] = [];
  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      for (let off = -5.2; off <= 5.2; off += 1.72) {
        tmpMat.makeTranslation(rx - ROAD_HALF - 1.9, 0.055, rz + off);
        ewZebraMatrices.push(tmpMat.clone());
        tmpMat.makeTranslation(rx + ROAD_HALF + 1.9, 0.055, rz + off);
        ewZebraMatrices.push(tmpMat.clone());
      }
    }
  }
  const zebraEW = new THREE.InstancedMesh(zebraGeoEW, markingWhiteMat, ewZebraMatrices.length);
  ewZebraMatrices.forEach((m, i) => zebraEW.setMatrixAt(i, m));
  root.add(zebraEW);

  // Concrete sidewalks framing the 9 central blocks + outer blocks
  const blockCenters = [-60, 0, 60];
  const blockSlabSize = 60 - ROAD_WIDTH; // 46m outer sidewalk edge to outer sidewalk edge
  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      const isPark = bx === 0 && bz === 0;
      const slab = new THREE.Mesh(
        makeBeveledGeo(blockSlabSize, SIDEWALK_HEIGHT, blockSlabSize, 0.35, 0.06),
        isPark ? sidewalkMat : sidewalkMat
      );
      slab.position.set(bx, SIDEWALK_HEIGHT * 0.5, bz);
      slab.receiveShadow = true;
      root.add(slab);

      // Subtle inner grass/plaza apron
      const innerSize = blockSlabSize - 8.4; // ~37.6m interior
      if (isPark) {
        const parkLawn = new THREE.Mesh(
          makeBeveledGeo(innerSize, 0.06, innerSize, 0.4, 0.02),
          grassMat
        );
        parkLawn.position.set(bx, SIDEWALK_HEIGHT + 0.03, bz);
        parkLawn.receiveShadow = true;
        root.add(parkLawn);
      }
    }
  }

  // Traffic lights placed strictly on sidewalks (armSide: 'left') at central intersections
  const activeIntersections = [-30, 30];
  for (const rx of activeIntersections) {
    for (const rz of activeIntersections) {
      // Corner facing southbound traffic (+Z) on right sidewalk
      const pole1 = buildTrafficLightCountdownPole(assets, maxAnisotropy, { armSide: 'left' });
      pole1.root.position.set(rx - ROAD_HALF - 1.5, SIDEWALK_HEIGHT, rz + ROAD_HALF + 1.5);
      pole1.root.rotation.y = 0;
      root.add(pole1.root);
      trafficLights.push({ rig: pole1, axis: 'z' });

      // Corner facing westbound traffic (-X) on right sidewalk
      const pole2 = buildTrafficLightCountdownPole(assets, maxAnisotropy, { armSide: 'left' });
      pole2.root.position.set(rx + ROAD_HALF + 1.5, SIDEWALK_HEIGHT, rz - ROAD_HALF - 1.5);
      pole2.root.rotation.y = Math.PI * 0.5;
      root.add(pole2.root);
      trafficLights.push({ rig: pole2, axis: 'x' });
    }
  }

  // Shared modern skyscraper window textures
  const winTexBlue = createWindowFacadeTexture('#1e3a5f', '#e0f2fe', 10, 6, maxAnisotropy, assets);
  const winTexSlate = createWindowFacadeTexture('#2b3342', '#fef3c7', 12, 6, maxAnisotropy, assets);

  // =========================================================================
  // BLOCK (0, 0): CÔNG VIÊN TRUNG TÂM (Central Park)
  // =========================================================================
  const parkGroup = new THREE.Group();
  const parkPlaza = new THREE.Mesh(
    makeLathe(
      [
        [0, 0],
        [10.2, 0],
        [10.2, 0.08],
        [0, 0.08],
      ],
      32
    ),
    concreteTrimMat
  );
  parkPlaza.position.y = SIDEWALK_HEIGHT + 0.05;
  parkPlaza.receiveShadow = true;
  parkGroup.add(parkPlaza);

  // Central sculpted tiered fountain (zero primitives)
  const fountainStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.58 });
  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.18,
    roughness: 0.12,
    metalness: 0.35,
  });
  const basin = new THREE.Mesh(
    makeLathe(
      [
        [0, 0],
        [3.6, 0],
        [3.9, 0.72],
        [3.55, 0.85],
        [3.15, 0.72],
        [3.0, 0.18],
        [0, 0.18],
      ],
      28
    ),
    fountainStoneMat
  );
  basin.position.y = SIDEWALK_HEIGHT + 0.1;
  basin.castShadow = true;
  parkGroup.add(basin);

  const waterSurface = new THREE.Mesh(
    makeLathe(
      [
        [0, 0],
        [3.15, 0],
        [3.15, 0.04],
        [0, 0.04],
      ],
      24
    ),
    fountainWaterMat
  );
  waterSurface.position.y = SIDEWALK_HEIGHT + 0.68;
  parkGroup.add(waterSurface);

  const fountainSpire = new THREE.Mesh(
    makeLathe(
      [
        [0.65, 0],
        [0.45, 0.6],
        [1.45, 1.35],
        [1.35, 1.52],
        [0.32, 1.4],
        [0.24, 2.2],
        [0.75, 2.65],
        [0.18, 2.8],
        [0.05, 3.2],
      ],
      20
    ),
    fountainStoneMat
  );
  fountainSpire.position.y = SIDEWALK_HEIGHT + 0.25;
  fountainSpire.castShadow = true;
  parkGroup.add(fountainSpire);
  addCollider(colliders, 'park_fountain', 0, 0, 7.6, 7.6, 3.4);

  // Park benches & Vietnam flag
  const parkBenchWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
  const parkBenchIronMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(makeBeveledGeo(2.2, 0.1, 0.56, 0.02, 0.008), parkBenchWoodMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(makeBeveledGeo(2.2, 0.48, 0.09, 0.02, 0.008), parkBenchWoodMat);
    back.position.set(0, 0.78, -0.24);
    back.rotation.x = -0.18;
    const legL = new THREE.Mesh(makeBeveledGeo(0.1, 0.48, 0.48, 0.015, 0.006), parkBenchIronMat);
    legL.position.set(-0.88, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.88;
    bench.add(seat, back, legL, legR);
    bench.position.set(Math.cos(ang) * 8.1, SIDEWALK_HEIGHT + 0.1, Math.sin(ang) * 8.1);
    bench.rotation.y = -ang + Math.PI / 2;
    parkGroup.add(bench);
  }
  const parkFlag = buildVietnamFlag(assets, maxAnisotropy, { height: 5.5 });
  parkFlag.position.set(0, SIDEWALK_HEIGHT + 0.08, -11.8);
  parkGroup.add(parkFlag);

  const parkSign = new THREE.Mesh(
    makeBeveledGeo(5.6, 1.35, 0.26, 0.06, 0.02),
    makeSignMat('CÔNG VIÊN TRUNG TÂM', 'QUẢNG TRƯỜNG XANH', '#064e3b', '#ecfdf5', '#22c55e', assets, maxAnisotropy)
  );
  parkSign.position.set(0, SIDEWALK_HEIGHT + 1.8, 16.5);
  parkGroup.add(parkSign);
  root.add(parkGroup);

  // =========================================================================
  // BLOCK (0, -60): KHU TÀI CHÍNH – CAO ỐC (Downtown Skyscrapers)
  // =========================================================================
  const towerMain = buildSkyscraper(14, 34, 12, 0x93c5fd, 0x1e293b, winTexBlue, windowGlowMats, 'SKYLINE PLAZA', assets, maxAnisotropy);
  towerMain.position.set(-7.5, SIDEWALK_HEIGHT, -62);
  root.add(towerMain);
  addCollider(colliders, 'skyline_main', -7.5, -62, 16.4, 14.4, 42);

  const towerEast = buildSkyscraper(11, 24, 11, 0xe2e8f0, 0x334155, winTexSlate, windowGlowMats);
  towerEast.position.set(10.5, SIDEWALK_HEIGHT, -59);
  root.add(towerEast);
  addCollider(colliders, 'skyline_east', 10.5, -59, 13.4, 13.4, 32);

  // =========================================================================
  // BLOCK (60, 0): TRUNG TÂM THƯƠNG MẠI (Saigon Plaza Shopping Mall)
  // =========================================================================
  const mall = new THREE.Group();
  const mallWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const mallAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.35,
  });
  const mallGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0xfde68a,
    emissiveIntensity: 0.16,
    roughness: 0.14,
    metalness: 0.65,
  });
  windowGlowMats.push(mallGlassMat);

  const mallBody = new THREE.Mesh(makeBeveledGeo(25, 11.5, 22, 0.35, 0.1), mallWallMat);
  mallBody.position.y = 5.75;
  mallBody.castShadow = true;
  mallBody.receiveShadow = true;
  mall.add(mallBody);

  const mallUpper = new THREE.Mesh(makeBeveledGeo(21, 5.2, 17, 0.3, 0.08), mallWallMat);
  mallUpper.position.y = 14.1;
  mallUpper.castShadow = true;
  mall.add(mallUpper);

  // Golden ribbon fascia & glass entrance atrium facing West (-X) toward Central Park
  const mallBand = new THREE.Mesh(makeBeveledGeo(25.6, 1.35, 22.6, 0.12, 0.04), mallAccentMat);
  mallBand.position.y = 10.6;
  mall.add(mallBand);

  const mallAtrium = new THREE.Mesh(makeBeveledGeo(0.8, 7.2, 11.4, 0.1, 0.03), mallGlassMat);
  mallAtrium.position.set(-12.5, 3.8, 0);
  mall.add(mallAtrium);

  const mallCanopy = new THREE.Mesh(makeBeveledGeo(4.8, 0.45, 13.4, 0.12, 0.04), mallAccentMat);
  mallCanopy.position.set(-14.2, 4.9, 0);
  mall.add(mallCanopy);

  const mallSign = new THREE.Mesh(
    makeBeveledGeo(0.32, 2.5, 12.6, 0.08, 0.03),
    makeSignMat('TRUNG TÂM THƯƠNG MẠI', 'SHOPPING • THỜI TRANG • GIẢI TRÍ', '#1e293b', '#fbbf24', '#f59e0b', assets, maxAnisotropy)
  );
  mallSign.position.set(-12.9, 10.6, 0);
  mallSign.rotation.y = -Math.PI * 0.5;
  mall.add(mallSign);

  mall.position.set(62, SIDEWALK_HEIGHT, 0);
  root.add(mall);
  addCollider(colliders, 'saigon_plaza', 62, 0, 25.4, 22.4, 17);

  // =========================================================================
  // BLOCK (-60, -60): BỆNH VIỆN THÀNH PHỐ (Hospital)
  // =========================================================================
  const hosp = new THREE.Group();
  const hospWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52 });
  const hospBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
  const hospRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  nightGlowMats.push(hospRedMat);

  const hospBody = new THREE.Mesh(makeBeveledGeo(22, 13.5, 18, 0.3, 0.1), hospWallMat);
  hospBody.position.y = 6.75;
  hospBody.castShadow = true;
  hospBody.receiveShadow = true;
  hosp.add(hospBody);

  const hospStripe = new THREE.Mesh(makeBeveledGeo(22.5, 0.9, 18.5, 0.06, 0.02), hospBlueMat);
  hospStripe.position.y = 12.6;
  hosp.add(hospStripe);

  // Glowing red cross emblem on South & East faces
  const crossV = new THREE.Mesh(makeBeveledGeo(0.95, 3.0, 0.25, 0.04, 0.015), hospRedMat);
  const crossH = new THREE.Mesh(makeBeveledGeo(3.0, 0.95, 0.25, 0.04, 0.015), hospRedMat);
  crossV.position.set(0, 9.6, 9.12);
  crossH.position.set(0, 9.6, 9.12);
  hosp.add(crossV, crossH);

  const hospCanopy = new THREE.Mesh(makeBeveledGeo(9.6, 0.45, 5.2, 0.1, 0.03), hospBlueMat);
  hospCanopy.position.set(0, 4.2, 11.4);
  hosp.add(hospCanopy);

  const hospSign = new THREE.Mesh(
    makeBeveledGeo(10.6, 2.0, 0.26, 0.06, 0.02),
    makeSignMat('BỆNH VIỆN THÀNH PHỐ', 'CẤP CỨU 24/7', '#ffffff', '#dc2626', '#ef4444', assets, maxAnisotropy)
  );
  hospSign.position.set(0, 5.6, 11.5);
  hosp.add(hospSign);

  hosp.position.set(-60, SIDEWALK_HEIGHT, -62);
  root.add(hosp);
  addCollider(colliders, 'city_hospital', -60, -62, 22.4, 18.4, 14);

  // =========================================================================
  // BLOCK (60, -60): ĐỒN CẢNH SÁT (Police Station HQ)
  // =========================================================================
  const policeHq = new THREE.Group();
  const policeWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
  const policeNavyMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42 });
  const policeBeaconMatRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });
  const policeBeaconMatBlue = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });

  const pBody = new THREE.Mesh(makeBeveledGeo(22, 10.5, 18, 0.28, 0.1), policeWallMat);
  pBody.position.y = 5.25;
  pBody.castShadow = true;
  pBody.receiveShadow = true;
  policeHq.add(pBody);

  const pTrim = new THREE.Mesh(makeBeveledGeo(22.6, 1.35, 18.6, 0.08, 0.03), policeNavyMat);
  pTrim.position.y = 9.9;
  policeHq.add(pTrim);

  const pSign = new THREE.Mesh(
    makeBeveledGeo(11.4, 2.0, 0.28, 0.06, 0.02),
    makeSignMat('ĐỒN CẢNH SÁT', 'TRỤ SỞ AN NINH ĐÔ THỊ', '#1e3a8a', '#facc15', '#3b82f6', assets, maxAnisotropy)
  );
  pSign.position.set(0, 6.2, 9.2);
  policeHq.add(pSign);

  const pBeaconRed = new THREE.Mesh(makeBeveledGeo(1.1, 0.55, 0.8, 0.08, 0.03), policeBeaconMatRed);
  pBeaconRed.position.set(-1.1, 10.85, 7.6);
  const pBeaconBlue = new THREE.Mesh(makeBeveledGeo(1.1, 0.55, 0.8, 0.08, 0.03), policeBeaconMatBlue);
  pBeaconBlue.position.set(1.1, 10.85, 7.6);
  policeHq.add(pBeaconRed, pBeaconBlue);

  const pFlag = buildVietnamFlag(assets, maxAnisotropy, { height: 4.8 });
  pFlag.position.set(-9.5, 0, 11.4);
  policeHq.add(pFlag);

  policeHq.position.set(60, SIDEWALK_HEIGHT, -62);
  root.add(policeHq);
  addCollider(colliders, 'police_hq', 60, -62, 22.4, 18.4, 11.5);

  // =========================================================================
  // BLOCK (-60, 60): CÂY XĂNG TRUNG TÂM (Gas Station)
  // =========================================================================
  const gasGroup = new THREE.Group();
  const gasOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.36,
    metalness: 0.25,
  });
  const gasWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const gasLightStripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });
  nightGlowMats.push(gasLightStripMat);

  // Canopy roof
  const canopy = new THREE.Mesh(makeBeveledGeo(16.5, 1.05, 12.5, 0.14, 0.04), gasOrangeMat);
  canopy.position.set(0, 5.4, -2.5);
  canopy.castShadow = true;
  gasGroup.add(canopy);

  const canopySign = new THREE.Mesh(
    makeBeveledGeo(11.0, 1.25, 0.24, 0.05, 0.02),
    makeSignMat('CÂY XĂNG PETRO', 'XĂNG E5 • RON 95 • RỬA XE', '#ea580c', '#ffffff', '#facc15', assets, maxAnisotropy)
  );
  canopySign.position.set(0, 5.5, 3.88);
  gasGroup.add(canopySign);

  const underLight = new THREE.Mesh(makeBeveledGeo(13.8, 0.12, 9.6, 0.05, 0.02), gasLightStripMat);
  underLight.position.set(0, 4.86, -2.5);
  gasGroup.add(underLight);

  // Canopy support columns (beveled)
  for (const cx of [-5.8, 5.8]) {
    const col = new THREE.Mesh(makeBeveledGeo(0.55, 5.1, 0.55, 0.08, 0.02), gasWhiteMat);
    col.position.set(cx, 2.55, -2.5);
    col.castShadow = true;
    gasGroup.add(col);
    addCollider(colliders, `gas_col_${cx}`, -60 + cx, 57.5, 0.7, 0.7, 5.2);
  }

  // Fuel pump islands
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  for (const px of [-2.4, 2.4]) {
    const island = new THREE.Mesh(makeBeveledGeo(1.1, 0.22, 4.2, 0.12, 0.03), concreteTrimMat);
    island.position.set(px, 0.11, -2.5);
    const pump = new THREE.Mesh(makeBeveledGeo(0.68, 1.65, 0.9, 0.08, 0.03), pumpMat);
    pump.position.set(px, 1.0, -2.5);
    const screen = new THREE.Mesh(makeBeveledGeo(0.5, 0.36, 0.94, 0.02, 0.01), new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
    }));
    screen.position.set(px, 1.38, -2.5);
    gasGroup.add(island, pump, screen);
  }

  // Service office behind canopy
  const gasOffice = new THREE.Mesh(makeBeveledGeo(11, 4.4, 6.2, 0.15, 0.04), gasWhiteMat);
  gasOffice.position.set(0, 2.2, 8.8);
  gasOffice.castShadow = true;
  gasGroup.add(gasOffice);
  addCollider(colliders, 'gas_office', -60, 68.8, 11.4, 6.6, 4.8);

  gasGroup.position.set(-60, SIDEWALK_HEIGHT, 60);
  root.add(gasGroup);

  // =========================================================================
  // BLOCK (-60, 0): PHỐ THƯƠNG MẠI (7-Eleven + Street Stalls)
  // =========================================================================
  const store711 = buildSevenElevenStore(assets, maxAnisotropy);
  store711.position.set(-60, SIDEWALK_HEIGHT, -4.5);
  store711.rotation.y = Math.PI * 0.5;
  root.add(store711);
  addCollider(colliders, 'seven_eleven', -60, -4.5, 11.6, 13.5, 5.2);

  const fruitStall = buildFruitMarketStall(assets, maxAnisotropy);
  fruitStall.position.set(-63, SIDEWALK_HEIGHT, 10.5);
  fruitStall.rotation.y = Math.PI * 0.5;
  root.add(fruitStall);
  addCollider(colliders, 'fruit_stall', -63, 10.5, 3.0, 4.2, 2.8);

  const traDa1 = buildTraDaCart(assets, maxAnisotropy);
  traDa1.position.set(-51, SIDEWALK_HEIGHT, 11.2);
  root.add(traDa1);

  const stool1 = buildRedPlasticStool(assets);
  stool1.position.set(-49.2, SIDEWALK_HEIGHT, 11.8);
  const stool2 = buildRedPlasticStool(assets);
  stool2.position.set(-49.6, SIDEWALK_HEIGHT, 10.4);
  root.add(stool1, stool2);

  // =========================================================================
  // BLOCK (0, 60): KHU DÂN CƯ BÌNH YÊN (Residential Shophouses & Alley)
  // =========================================================================
  const alleyCluster = buildAlleyNeighborhoodCluster(assets, maxAnisotropy, 0);
  alleyCluster.position.set(-4, SIDEWALK_HEIGHT, 64);
  root.add(alleyCluster);
  addCollider(colliders, 'residential_alley', -4, 64, 15.5, 12.0, 8.0);

  const homePair = buildTapHoaAndShophousePair(assets, maxAnisotropy);
  homePair.position.set(11.5, SIDEWALK_HEIGHT, 55);
  homePair.rotation.y = Math.PI;
  root.add(homePair);
  addCollider(colliders, 'residential_shophouse', 11.5, 55, 10.5, 6.2, 7.2);

  const homeSign = new THREE.Mesh(
    makeBeveledGeo(4.8, 1.15, 0.2, 0.05, 0.02),
    makeSignMat('KHU DÂN CƯ & TỦ ĐỒ', 'NHẤN E ĐỂ ĐỔI TRANG PHỤC', '#713f12', '#fef08a', '#eab308', assets, maxAnisotropy)
  );
  homeSign.position.set(-12, SIDEWALK_HEIGHT + 2.2, 46.8);
  root.add(homeSign);

  // =========================================================================
  // BLOCK (60, 60): PHỐ ẨM THỰC & BÁNH MÌ (Food Street)
  // =========================================================================
  const foodShophouse = buildTapHoaAndShophousePair(assets, maxAnisotropy);
  foodShophouse.position.set(62, SIDEWALK_HEIGHT, 66);
  foodShophouse.rotation.y = Math.PI;
  root.add(foodShophouse);
  addCollider(colliders, 'food_shophouse', 62, 66, 11.2, 6.5, 7.2);

  const banhMi = buildBanhMiStall(assets, maxAnisotropy);
  banhMi.position.set(52, SIDEWALK_HEIGHT, 52);
  banhMi.rotation.y = Math.PI * 0.25;
  root.add(banhMi);
  addCollider(colliders, 'banh_mi_stall', 52, 52, 2.6, 2.6, 2.4);

  const traDa2 = buildTraDaCart(assets, maxAnisotropy);
  traDa2.position.set(61, SIDEWALK_HEIGHT, 50);
  root.add(traDa2);

  const foodFruit = buildFruitMarketStall(assets, maxAnisotropy);
  foodFruit.position.set(70, SIDEWALK_HEIGHT, 52);
  foodFruit.rotation.y = -Math.PI * 0.5;
  root.add(foodFruit);

  const trashBin = buildTrashBin(assets, maxAnisotropy);
  trashBin.position.set(46, SIDEWALK_HEIGHT, 58);
  root.add(trashBin);

  // =========================================================================
  // OUTER SKYLINE BACKDROP (No empty horizon void, well outside outer roads)
  // =========================================================================
  const outerRings: [number, number, number, number, number, number][] = [
    [-116, -60, 14, 18, 16, 0x94a3b8],
    [-116, 0, 14, 24, 18, 0x64748b],
    [-116, 60, 14, 16, 14, 0x7c8ea6],
    [116, -60, 14, 22, 16, 0x64748b],
    [116, 0, 14, 28, 18, 0x475569],
    [116, 60, 14, 19, 15, 0x94a3b8],
    [-60, -116, 16, 25, 14, 0x64748b],
    [0, -116, 18, 36, 15, 0x3b82f6],
    [60, -116, 16, 24, 14, 0x475569],
    [-60, 116, 16, 15, 13, 0x7c8ea6],
    [0, 116, 18, 18, 14, 0x64748b],
    [60, 116, 16, 16, 13, 0x94a3b8],
  ];
  outerRings.forEach(([ox, oz, w, h, d, tint], idx) => {
    const tex = idx % 2 === 0 ? winTexBlue : winTexSlate;
    const b = buildSkyscraper(w, h, d, tint, 0x1e293b, tex, windowGlowMats);
    b.position.set(ox, 0, oz);
    root.add(b);
    addCollider(colliders, `outer_tower_${idx}`, ox, oz, w + 2.4, d + 2.4, h + 5);
  });

  // =========================================================================
  // INSTANCED STREET LAMPS (Zero primitives, emissive night glow!)
  // =========================================================================
  const lampPos: { x: number; z: number; rotY: number }[] = [];
  for (const rc of [-30, 30]) {
    for (const s of [-74, -46, -14, 14, 46, 74]) {
      lampPos.push({ x: rc - SIDEWALK_OUTER + 2.8, z: s, rotY: 0 });
      lampPos.push({ x: rc + SIDEWALK_OUTER - 2.8, z: s, rotY: Math.PI });
    }
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xffd27d,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  nightGlowMats.push(bulbMat);

  const lampPoleGeo = makeLathe(
    [
      [0.14, 0],
      [0.11, 0.5],
      [0.065, 6.2],
      [0.055, 6.5],
    ],
    8
  );
  const lampArmGeo = makeBeveledGeo(1.4, 0.1, 0.1, 0.02, 0.01);
  const lampBulbGeo = makeBeveledGeo(0.55, 0.14, 0.26, 0.04, 0.02);

  const instPoles = new THREE.InstancedMesh(lampPoleGeo, poleMat, lampPos.length);
  const instArms = new THREE.InstancedMesh(lampArmGeo, poleMat, lampPos.length);
  const instBulbs = new THREE.InstancedMesh(lampBulbGeo, bulbMat, lampPos.length);

  const dummy = new THREE.Object3D();
  lampPos.forEach((lp, i) => {
    dummy.position.set(lp.x, SIDEWALK_HEIGHT, lp.z);
    dummy.rotation.set(0, lp.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    instPoles.setMatrixAt(i, dummy.matrix);

    const armOffX = Math.cos(lp.rotY) * 0.65;
    dummy.position.set(lp.x + armOffX, SIDEWALK_HEIGHT + 6.35, lp.z);
    dummy.updateMatrix();
    instArms.setMatrixAt(i, dummy.matrix);

    const bulbOffX = Math.cos(lp.rotY) * 1.2;
    dummy.position.set(lp.x + bulbOffX, SIDEWALK_HEIGHT + 6.24, lp.z);
    dummy.updateMatrix();
    instBulbs.setMatrixAt(i, dummy.matrix);
  });
  root.add(instPoles, instArms, instBulbs);

  // =========================================================================
  // INSTANCED REALISTIC TREES (Reusing player's house detailed tree parts!)
  // =========================================================================
  const treeCoords: [number, number, number][] = [
    // Central Park perimeter ring
    [-14, -14, 1.08], [14, -14, 1.02], [-14, 14, 1.1], [14, 14, 1.05],
    [-16, 0, 0.96], [16, 0, 0.94], [-6, -15, 0.9], [6, -15, 0.92],
    [-6, 15, 0.88], [6, 15, 0.92], [-11, -8, 0.84], [11, 8, 0.86],
    // Boulevard sidewalk street trees (well outside road lanes)
    [-19, -42, 0.95], [19, -42, 0.92],
    [-42, -19, 0.94], [42, -19, 0.9],
    [-42, 19, 0.95], [42, 19, 0.92],
    [-19, 42, 0.9], [19, 42, 0.92],
    [-76, -42, 1.0], [76, -42, 0.96],
    [-76, 42, 0.98], [76, 42, 0.95],
    [-104, -18, 1.08], [-104, 18, 1.05], [104, -18, 1.06], [104, 18, 1.04],
    [-20, -104, 1.08], [20, -104, 1.05], [-20, 104, 1.02], [20, 104, 1.0],
    // Gas station / mall / hospital corner greenery
    [-78, 76, 0.95], [-43, 76, 0.92], [77, -16, 0.9], [77, 16, 0.92],
    [-77, -76, 0.95], [77, -76, 0.95], [77, 76, 0.94],
  ];
  const treeParts = buildInstancedDetailedTreeParts(assets, maxAnisotropy);
  const woodInst = new THREE.InstancedMesh(treeParts.woodGeo, treeParts.woodMat, treeCoords.length);
  const leafLightInst = new THREE.InstancedMesh(treeParts.leafLightGeo, treeParts.leafLightMat, treeCoords.length);
  const leafDarkInst = new THREE.InstancedMesh(treeParts.leafDarkGeo, treeParts.leafDarkMat, treeCoords.length);
  woodInst.castShadow = true;
  leafLightInst.castShadow = true;
  leafDarkInst.castShadow = true;

  treeCoords.forEach(([tx, tz, sc], i) => {
    const onSidewalk = Math.abs(tx) < 84 && Math.abs(tz) < 84;
    dummy.position.set(tx, onSidewalk ? SIDEWALK_HEIGHT : 0, tz);
    dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    woodInst.setMatrixAt(i, dummy.matrix);
    leafLightInst.setMatrixAt(i, dummy.matrix);
    leafDarkInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(woodInst, leafLightInst, leafDarkInst);

  // Subtle decorative world boundary curb rings so player recognizes city edge cleanly
  const borderRimMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 });
  const rimLen = WORLD_HALF_SIZE * 2 + 4;
  for (const [bx, bz, w, d] of [
    [0, -WORLD_HALF_SIZE, rimLen, 1.4],
    [0, WORLD_HALF_SIZE, rimLen, 1.4],
    [-WORLD_HALF_SIZE, 0, 1.4, rimLen],
    [WORLD_HALF_SIZE, 0, 1.4, rimLen],
  ] as [number, number, number, number][]) {
    const curb = new THREE.Mesh(makeBeveledGeo(w, 0.75, d, 0.12, 0.04), borderRimMat);
    curb.position.set(bx, 0.375, bz);
    root.add(curb);
  }

  // Park water splash decorative ring (zero TorusGeometry)
  const splashRing = new THREE.Mesh(
    makeRingTubeGeo(1.1, 0.055, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.6, roughness: 0.1 })
  );
  splashRing.position.set(0, SIDEWALK_HEIGHT + 0.76, 0);
  splashRing.rotation.x = Math.PI * 0.5;
  root.add(splashRing);

  return {
    root,
    colliders,
    trafficLights,
    roadMat,
    nightGlowMats,
    windowGlowMats,
    policeBeaconMatRed,
    policeBeaconMatBlue,
    updateDynamicWorld: ({ elapsedSec, nightFactor, wetness, lightCycleSec }) => {
      updateVietnamFlags(root, elapsedSec);

      // Animate park fountain ripple ring
      const pulse = 0.7 + ((elapsedSec * 0.65) % 1) * 1.45;
      splashRing.scale.set(pulse, pulse, 1);

      // Night window & streetlamp emissive scaling
      for (const m of nightGlowMats) {
        m.emissiveIntensity = 0.22 + nightFactor * 2.1;
      }
      for (const m of windowGlowMats) {
        m.emissiveIntensity = 0.06 + nightFactor * 0.68;
      }

      // Wet road sheen during rain
      roadMat.roughness = THREE.MathUtils.lerp(0.88, 0.34, wetness);
      roadMat.metalness = THREE.MathUtils.lerp(0.05, 0.28, wetness);

      // Police HQ roof beacon
      const pPhase = Math.floor(elapsedSec * 4) % 2;
      policeBeaconMatRed.emissiveIntensity = pPhase === 0 ? 2.4 : 0.25;
      policeBeaconMatBlue.emissiveIntensity = pPhase === 1 ? 2.4 : 0.25;

      // Traffic signal cycle (18s green, 3s amber, 21s red alternating X vs Z)
      const totalCycle = 42;
      const tMod = ((lightCycleSec % totalCycle) + totalCycle) % totalCycle;
      let zPhase: TrafficPhase = 'green';
      let zLeft = 18;
      let xPhase: TrafficPhase = 'red';
      let xLeft = 21;

      if (tMod < 18) {
        zPhase = 'green';
        zLeft = Math.ceil(18 - tMod);
        xPhase = 'red';
        xLeft = Math.ceil(21 - tMod);
      } else if (tMod < 21) {
        zPhase = 'amber';
        zLeft = Math.ceil(21 - tMod);
        xPhase = 'red';
        xLeft = Math.ceil(21 - tMod);
      } else if (tMod < 39) {
        zPhase = 'red';
        zLeft = Math.ceil(42 - tMod);
        xPhase = 'green';
        xLeft = Math.ceil(39 - tMod);
      } else {
        zPhase = 'red';
        zLeft = Math.ceil(42 - tMod);
        xPhase = 'amber';
        xLeft = Math.ceil(42 - tMod);
      }

      for (const tl of trafficLights) {
        if (tl.axis === 'z') tl.rig.setPhase(zPhase, zLeft);
        else tl.rig.setPhase(xPhase, xLeft);
      }

      return { xPhase, zPhase };
    },
  };
}

// Re-export road lane constant helper
export { LANE_OFFSET, ROAD_COORDS, ROAD_HALF, ROAD_WIDTH };
