import * as THREE from 'three';
import { BuildingKind, DistrictId, WorldLocationMarker } from '../types';
import { AssetManager } from '../assets/AssetManager';
import {
  buildCityBuilding,
  BuildingCollider,
} from '../assets/buildings/CityBuildingBuilders';
import {
  buildBushAndPlanter,
  buildFenceSegment,
  buildStreetBench,
  buildTetBlossomPot,
  buildTetMarketStall,
  buildTetWelcomeArch,
  buildTrafficSign,
  buildTrafficSignalPole,
  buildTrashBin,
  buildTreeModel,
  buildUtilityPole,
  TrafficSignalVisual,
} from '../assets/environment/EnvironmentPropBuilders';

export const ROAD_COORDS = [-156, -78, 0, 78, 156] as const;
export const ROAD_WIDTH = 14;
export const SIDEWALK_WIDTH = 3.5;
export const CITY_BOUND = 198;

export interface IntersectionNode {
  id: string;
  x: number;
  z: number;
  hasSignal: boolean;
  nsVisual?: TrafficSignalVisual;
  ewVisual?: TrafficSignalVisual;
  phaseOffsetSec: number;
}

export interface CityWorldData {
  root: THREE.Group;
  colliders: BuildingCollider[];
  markers: WorldLocationMarker[];
  intersections: IntersectionNode[];
  streetLampGlowMats: THREE.MeshStandardMaterial[];
  lanternGlowMats: THREE.MeshStandardMaterial[];
  roadSurfaceMats: THREE.MeshStandardMaterial[];
  nightWindowMats: THREE.MeshStandardMaterial[];
  getDistrictAt: (x: number, z: number) => DistrictId;
  getSurfaceHeightAt: (x: number, z: number, currentY: number) => number;
}

export function getDistrictForBlock(x: number, z: number): DistrictId {
  if (x < -40 && z < -40) return 'industrial';
  if (x > 40 && z < -40) return 'suburbs';
  if (x < -40 && z > 40) return 'night_street';
  if (x > 40 && z > 40) return 'commercial';
  if (Math.abs(x) <= 55 && Math.abs(z) <= 55) return 'downtown';
  return 'residential';
}

export function computeCitySurfaceHeight(
  x: number,
  z: number,
  currentY: number
): number {
  const onOverpassAxis = Math.abs(z - 78) <= 4.7;
  if (onOverpassAxis) {
    const ax = Math.abs(x);
    if (ax <= 50) {
      return currentY > 2.2 ? 4.4 : 0;
    }
    if (ax <= 118) {
      const t = 1 - (ax - 50) / 68;
      const rampY = Math.max(0, 4.4 * t);
      // Only latch onto / stay on ramp if already near ramp elevation (prevents crossroad y=0 teleport)
      if (Math.abs(rampY - currentY) <= 0.95) {
        return rampY;
      }
      return 0;
    }
  }
  return 0;
}

export function buildCityWorld(
  assets: AssetManager,
  maxAnisotropy: number
): CityWorldData {
  const root = new THREE.Group();
  root.name = 'delivery_city_world';

  const colliders: BuildingCollider[] = [];
  const markers: WorldLocationMarker[] = [];
  const intersections: IntersectionNode[] = [];
  const streetLampGlowMats: THREE.MeshStandardMaterial[] = [];
  const lanternGlowMats: THREE.MeshStandardMaterial[] = [];
  const roadSurfaceMats: THREE.MeshStandardMaterial[] = [];
  const nightWindowMats: THREE.MeshStandardMaterial[] = [];

  const baseGroundMat = new THREE.MeshStandardMaterial({
    map: assets.textures.grassAlbedo,
    roughness: 0.94,
    metalness: 0.0,
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(660, 660), baseGroundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.02;
  groundPlane.receiveShadow = true;
  root.add(groundPlane);

  const riverMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e7490,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.9,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(54, 620), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(238, 0.01, 0);
  root.add(river);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x2f6b36, roughness: 0.92 });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const dist = 285 + (i % 3) * 18;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(28 + (i % 4) * 8, 18 + (i % 3) * 7, 8),
      hillMat
    );
    hill.position.set(Math.cos(ang) * dist, 7, Math.sin(ang) * dist);
    root.add(hill);
  }

  const asphaltTex = assets.textures.asphaltAlbedo.clone();
  asphaltTex.repeat.set(3, 40);
  asphaltTex.needsUpdate = true;
  assets.registerTexture(asphaltTex);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    normalMap: assets.textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: assets.textures.roadRoughnessDry,
    roughness: 0.85,
    metalness: 0.08,
  });
  roadSurfaceMats.push(roadMat);

  const roadLength = CITY_BOUND * 2;
  for (const rz of ROAD_COORDS) {
    const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(roadLength, ROAD_WIDTH), roadMat);
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.position.set(0, 0.005, rz);
    ewRoad.receiveShadow = true;
    root.add(ewRoad);
  }
  for (const rx of ROAD_COORDS) {
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLength), roadMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(rx, 0.01, 0);
    nsRoad.receiveShadow = true;
    root.add(nsRoad);
  }

  // Instanced Yellow Center Lane Dashes
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const dashGeo = new THREE.PlaneGeometry(2.8, 0.22);
  const dashMatrices: THREE.Matrix4[] = [];
  const mTmp = new THREE.Matrix4();
  const qRotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const qRotXZ = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
  const vOne = new THREE.Vector3(1, 1, 1);

  for (const rz of ROAD_COORDS) {
    for (let x = -CITY_BOUND + 6; x <= CITY_BOUND - 6; x += 8) {
      if (ROAD_COORDS.some((rx) => Math.abs(x - rx) < 10)) continue;
      mTmp.compose(new THREE.Vector3(x, 0.025, rz), qRotX, vOne);
      dashMatrices.push(mTmp.clone());
    }
  }
  for (const rx of ROAD_COORDS) {
    for (let z = -CITY_BOUND + 6; z <= CITY_BOUND - 6; z += 8) {
      if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < 10)) continue;
      mTmp.compose(new THREE.Vector3(rx, 0.025, z), qRotXZ, vOne);
      dashMatrices.push(mTmp.clone());
    }
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashMatrices.length);
  dashMatrices.forEach((mat, idx) => dashInst.setMatrixAt(idx, mat));
  dashInst.instanceMatrix.needsUpdate = true;
  root.add(dashInst);

  // Crosswalks + Intersections + Traffic Lights
  const cwMat = new THREE.MeshStandardMaterial({
    map: assets.textures.crosswalkAlbedo,
    transparent: true,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const cwGeo = new THREE.PlaneGeometry(ROAD_WIDTH - 2, 3.0);

  ROAD_COORDS.forEach((rx, ix) => {
    ROAD_COORDS.forEach((rz, iz) => {
      const hasSignal =
        Math.abs(rx) <= 78 && Math.abs(rz) <= 78 && !(rx === 0 && rz === 78);
      const node: IntersectionNode = {
        id: `int_${ix}_${iz}`,
        x: rx,
        z: rz,
        hasSignal,
        phaseOffsetSec: ((ix + iz) % 2) * 10,
      };

      const cwN = new THREE.Mesh(cwGeo, cwMat);
      cwN.rotation.x = -Math.PI / 2;
      cwN.position.set(rx, 0.03, rz - 8.8);
      const cwS = cwN.clone();
      cwS.position.z = rz + 8.8;
      const cwW = new THREE.Mesh(cwGeo, cwMat);
      cwW.rotation.x = -Math.PI / 2;
      cwW.rotation.z = Math.PI / 2;
      cwW.position.set(rx - 8.8, 0.03, rz);
      const cwE = cwW.clone();
      cwE.position.x = rx + 8.8;
      root.add(cwN, cwS, cwW, cwE);

      if (hasSignal) {
        const nsSig = buildTrafficSignalPole(assets);
        nsSig.group.position.set(rx - 8.2, 0.14, rz + 8.2);
        const ewSig = buildTrafficSignalPole(assets);
        ewSig.group.position.set(rx + 8.2, 0.14, rz - 8.2);
        ewSig.group.rotation.y = Math.PI / 2;
        root.add(nsSig.group, ewSig.group);
        node.nsVisual = nsSig;
        node.ewVisual = ewSig;
      }

      intersections.push(node);
    });
  });

  // Vietnamese Tết Welcome Arch Gate spanning the main avenue right near starting camera view (x = 0, z = -12)
  const tetGate = buildTetWelcomeArch(assets);
  tetGate.position.set(0, 0, -12);
  root.add(tetGate);
  for (const px of [-7.6, 7.6]) {
    colliders.push({
      minX: px - 0.72,
      maxX: px + 0.72,
      minZ: -12 - 0.72,
      maxZ: -12 + 0.72,
      height: 6.5,
      minY: 0,
    });
  }

  // Overpass Bridge along z = 78
  const bridgeGroup = new THREE.Group();
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
  const rampLen = 68;
  const rampAngle = Math.atan2(4.4, rampLen);
  const rampHyp = Math.hypot(rampLen, 4.4);
  const rampL = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.45, 9.2), bridgeDeckMat);
  rampL.position.set(-84, 2.02, 78);
  rampL.rotation.z = rampAngle;
  const deckC = new THREE.Mesh(new THREE.BoxGeometry(100.4, 0.55, 9.2), bridgeDeckMat);
  deckC.position.set(0, 4.12, 78);
  deckC.receiveShadow = true;
  const rampR = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.45, 9.2), bridgeDeckMat);
  rampR.position.set(84, 2.02, 78);
  rampR.rotation.z = -rampAngle;
  for (const gz of [73.6, 82.4]) {
    const railC = new THREE.Mesh(new THREE.BoxGeometry(100, 0.9, 0.25), bridgeDeckMat);
    railC.position.set(0, 4.75, gz);
    bridgeGroup.add(railC);
  }
  for (const px of [-46, -16, 16, 46]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 4.2, 8), bridgeDeckMat);
    pier.position.set(px, 2.0, 78);
    bridgeGroup.add(pier);
    colliders.push({
      minX: px - 0.8,
      maxX: px + 0.8,
      minZ: 78 - 0.8,
      maxZ: 78 + 0.8,
      height: 3.6,
      minY: 0,
    });
  }
  bridgeGroup.add(rampL, deckC, rampR);
  root.add(bridgeGroup);

  // Concrete Road Tunnel on Industrial Avenue (z = -78)
  const tunnelGroup = new THREE.Group();
  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 });
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(74, 5.2, 1.0), tunnelMat);
  wallL.position.set(-80, 2.6, -85.2);
  const wallR = wallL.clone();
  wallR.position.z = -70.8;
  const tunnelRoof = new THREE.Mesh(new THREE.BoxGeometry(74, 0.9, 15.6), tunnelMat);
  tunnelRoof.position.set(-80, 5.4, -78);
  const tunnelLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde047,
    emissiveIntensity: 1.5,
  });
  for (let tx = -110; tx <= -50; tx += 15) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.4), tunnelLightMat);
    strip.position.set(tx, 4.88, -78);
    tunnelGroup.add(strip);
  }
  tunnelGroup.add(wallL, wallR, tunnelRoof);
  root.add(tunnelGroup);
  colliders.push(
    {
      minX: -117,
      maxX: -43,
      minZ: -85.75,
      maxZ: -84.65,
      height: 5.2,
      minY: 0,
    },
    {
      minX: -117,
      maxX: -43,
      minZ: -71.35,
      maxZ: -70.25,
      height: 5.2,
      minY: 0,
    }
  );

  // City Blocks & Vietnamese Tết Street Scenery
  const sidewalkTex = assets.textures.sidewalkAlbedo.clone();
  sidewalkTex.repeat.set(16, 16);
  sidewalkTex.needsUpdate = true;
  assets.registerTexture(sidewalkTex);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.88,
  });

  const blockHalf = 32;
  const blockCenters = [-117, -39, 39, 117];

  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  streetLampGlowMats.push(lampBulbMat);

  const lampPoleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.6,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.5,
    roughness: 0.35,
  });
  const goldLanternMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  lanternGlowMats.push(lanternMat, goldLanternMat);

  const lampPositions: [number, number, number][] = [];
  const redLanternMatrices: THREE.Matrix4[] = [];
  const goldLanternMatrices: THREE.Matrix4[] = [];
  const flagMatrices: THREE.Matrix4[] = [];

  const districtRecipes: Record<
    DistrictId,
    { kinds: BuildingKind[]; labels: string[] }
  > = {
    downtown: {
      kinds: ['office', 'mall', 'cafe', 'restaurant'],
      labels: ['VN Tech Tower', 'Saigon Plaza', 'Highlands Coffee', 'Nhà Hàng Phố Cổ'],
    },
    commercial: {
      kinds: ['supermarket', 'convenience', 'cafe', 'mall'],
      labels: ['Siêu Thị Xanh', '24H Mini Mart', 'Trà Sữa Phố', 'Chợ Bến Thành Mart'],
    },
    residential: {
      kinds: ['townhouse', 'apartment', 'house', 'convenience'],
      labels: ['Chung Cư An Bình', 'Nhà Anh Minh', 'Tạp Hóa Cô Ba', 'Cơm Tấm Sườn Bì'],
    },
    industrial: {
      kinds: ['warehouse', 'garage', 'gas_station', 'warehouse'],
      labels: ['Kho Logistics A1', 'Gara Tuấn Phát', 'Petro Tết 24/7', 'Xưởng Cơ Khí'],
    },
    suburbs: {
      kinds: ['house', 'gas_station', 'cafe', 'townhouse'],
      labels: ['Biệt Thự Ven Sông', 'Trạm Xăng Ngoại Ô', 'Cà Phê Vườn Xuân', 'Nhà Chị Lan'],
    },
    night_street: {
      kinds: ['townhouse', 'restaurant', 'cafe', 'convenience'],
      labels: ['Phố Đèn Lồng Hội An', 'Lẩu Nướng Phố Đêm', 'Bún Đậu Mắm Tôm', 'Tiệm Bánh Mì Tết'],
    },
  };

  let markerSeq = 1;

  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      const distId = getDistrictForBlock(bx, bz);
      const isCentralTetPark = bx === -39 && bz === 39;

      const blockPad = new THREE.Mesh(
        new THREE.BoxGeometry(blockHalf * 2, 0.28, blockHalf * 2),
        sidewalkMat
      );
      blockPad.position.set(bx, 0, bz);
      blockPad.receiveShadow = true;
      root.add(blockPad);

      for (const sx of [-28, 28]) {
        for (const sz of [-28, 28]) {
          const rot = sx < 0 ? 0 : Math.PI;
          lampPositions.push([bx + sx, bz + sz, rot]);
          // Vietnamese Red Flag on avenue streetlights
          const qF = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            rot
          );
          mTmp.compose(new THREE.Vector3(bx + sx, 4.4, bz + sz), qF, vOne);
          flagMatrices.push(mTmp.clone());
        }
      }

      // Trees, benches, potted Hoa Mai / Hoa Đào around block perimeter
      for (const offset of [-18, 0, 18]) {
        const tree1 = buildTreeModel(assets, 0.88 + ((Math.abs(bx + offset) % 3) * 0.1));
        tree1.position.set(bx + offset, 0.14, bz + 29.5);
        root.add(tree1);

        if (offset === 0) {
          const bench = buildStreetBench(assets);
          bench.position.set(bx + 6, 0.14, bz + 29.2);
          const bin = buildTrashBin(assets);
          bin.position.set(bx + 8, 0.14, bz + 29.2);
          const planter = buildBushAndPlanter(assets);
          planter.position.set(bx - 6, 0.14, bz + 29.2);
          const tetTree = buildTetBlossomPot(
            (bx + bz) % 2 === 0 ? 'mai' : 'dao',
            assets
          );
          tetTree.position.set(bx - 11, 0.14, bz + 29.2);
          root.add(bench, bin, planter, tetTree);
        }
      }

      const sign = buildTrafficSign(
        distId === 'downtown' ? 'oneway' : distId === 'industrial' ? 'speed50' : 'stop',
        assets
      );
      sign.position.set(bx - 29.5, 0.14, bz - 29.5);
      const util = buildUtilityPole(assets);
      util.position.set(bx + 29.5, 0.14, bz - 29.5);
      const fence = buildFenceSegment(assets, 6);
      fence.position.set(bx, 0.14, bz - 29.8);
      root.add(sign, util, fence);

      if (isCentralTetPark) {
        // Central Tet Spring Flower Park & Bánh Chưng Market Stalls
        const lawn = new THREE.Mesh(
          new THREE.PlaneGeometry(52, 52),
          new THREE.MeshStandardMaterial({ map: assets.textures.grassAlbedo, roughness: 0.92 })
        );
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(bx, 0.16, bz);
        const fountainBase = new THREE.Mesh(
          new THREE.CylinderGeometry(4.2, 4.6, 0.7, 14),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 })
        );
        fountainBase.position.set(bx, 0.5, bz);
        const water = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.74, 14), riverMat);
        water.position.set(bx, 0.51, bz);
        root.add(lawn, fountainBase, water);

        for (let t = 0; t < 8; t++) {
          const ang = (t / 8) * Math.PI * 2;
          const pt =
            t % 2 === 0
              ? buildTetBlossomPot(t % 4 === 0 ? 'mai' : 'dao', assets)
              : buildTreeModel(assets, 1.1);
          pt.position.set(bx + Math.cos(ang) * 14, 0.14, bz + Math.sin(ang) * 14);
          root.add(pt);
        }

        // Traditional Tết Stalls selling Bánh Chưng & Dưa Hấu Đỏ!
        const stallA = buildTetMarketStall(assets);
        stallA.position.set(bx - 11, 0.14, bz + 20);
        const stallB = buildTetMarketStall(assets);
        stallB.position.set(bx + 11, 0.14, bz + 20);
        root.add(stallA, stallB);

        colliders.push(
          {
            minX: bx - 4.4,
            maxX: bx + 4.4,
            minZ: bz - 4.4,
            maxZ: bz + 4.4,
            height: 1.6,
            minY: 0,
          },
          {
            minX: bx - 13.4,
            maxX: bx - 8.6,
            minZ: bz + 18.2,
            maxZ: bz + 21.8,
            height: 3.2,
            minY: 0,
          },
          {
            minX: bx + 8.6,
            maxX: bx + 13.4,
            minZ: bz + 18.2,
            maxZ: bz + 21.8,
            height: 3.2,
            minY: 0,
          }
        );

        markers.push({
          id: `loc_${markerSeq++}`,
          kind: 'shop',
          label: 'Chợ Hoa Tết Trung Tâm',
          districtId: distId,
          x: bx,
          z: bz + 34.0,
          buildingKind: 'convenience',
        });
        continue;
      }

      const recipe = districtRecipes[distId];
      const quadOffsets: [number, number, number][] = [
        [-13, 14, 0],
        [13, 14, 0],
        [-13, -14, Math.PI],
        [13, -14, Math.PI],
      ];

      quadOffsets.forEach(([qx, qz, rotY], qi) => {
        const kind = recipe.kinds[(qi + Math.abs(bx + bz)) % recipe.kinds.length];
        const label = `${recipe.labels[(qi + Math.abs(bx)) % recipe.labels.length]}`;
        const built = buildCityBuilding(
          {
            kind,
            x: bx + qx,
            z: bz + qz,
            rotY,
            label,
            variant: qi + Math.abs(bx),
          },
          assets,
          maxAnisotropy
        );
        root.add(built.group);
        colliders.push(built.collider);

        const curbZ = rotY === 0 ? bz + 34.2 : bz - 34.2;
        const curbX = bx + qx;
        const markerKind =
          kind === 'gas_station'
            ? 'gas'
            : kind === 'garage'
            ? 'garage'
            : kind === 'restaurant' ||
              kind === 'cafe' ||
              kind === 'supermarket' ||
              kind === 'convenience' ||
              kind === 'mall' ||
              kind === 'warehouse'
            ? 'shop'
            : 'customer';

        markers.push({
          id: `loc_${markerSeq++}`,
          kind: markerKind,
          label,
          districtId: distId,
          x: curbX,
          z: curbZ,
          buildingKind: kind,
        });
      });

      // Overhead Tết Lantern Strings (Instanced!) in Night Street & Residential blocks
      if (distId === 'night_street' || distId === 'residential') {
        for (let lx = -20; lx <= 20; lx += 8) {
          mTmp.compose(new THREE.Vector3(bx + lx, 5.7, bz + 32.5), new THREE.Quaternion(), vOne);
          if (Math.abs(lx) % 16 === 0) redLanternMatrices.push(mTmp.clone());
          else goldLanternMatrices.push(mTmp.clone());
        }
      }

      if (distId === 'commercial' || distId === 'downtown') {
        const bay = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.8), dashMat);
        bay.rotation.x = -Math.PI / 2;
        bay.position.set(bx, 0.03, bz + 34.5);
        root.add(bay);
      }
    }
  }

  // Instanced Streetlamps across entire city
  const poleInstGeo = new THREE.CylinderGeometry(0.08, 0.12, 5.8, 6);
  const bulbInstGeo = new THREE.BoxGeometry(0.55, 0.16, 0.35);
  const poleInst = new THREE.InstancedMesh(poleInstGeo, lampPoleMat, lampPositions.length);
  const bulbInst = new THREE.InstancedMesh(bulbInstGeo, lampBulbMat, lampPositions.length);
  const qIdentity = new THREE.Quaternion();
  lampPositions.forEach(([lx, lz, rot], i) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    mTmp.compose(new THREE.Vector3(lx, 3.04, lz), q, vOne);
    poleInst.setMatrixAt(i, mTmp);
    const armOffset = rot === 0 ? -0.55 : 0.55;
    mTmp.compose(new THREE.Vector3(lx + armOffset, 5.9, lz), qIdentity, vOne);
    bulbInst.setMatrixAt(i, mTmp);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  root.add(poleInst, bulbInst);

  // Instanced Vietnamese Flags on Streetlamps
  if (flagMatrices.length > 0) {
    const flagMat = new THREE.MeshStandardMaterial({
      map: assets.textures.vnFlagAlbedo,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const flagInst = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.95, 0.62),
      flagMat,
      flagMatrices.length
    );
    flagMatrices.forEach((mat, i) => flagInst.setMatrixAt(i, mat));
    flagInst.instanceMatrix.needsUpdate = true;
    root.add(flagInst);
  }

  // Instanced Red & Gold Tết Lanterns across streets
  const lantGeo = new THREE.SphereGeometry(0.38, 7, 6);
  lantGeo.scale(1, 1.25, 1);
  if (redLanternMatrices.length > 0) {
    const redInst = new THREE.InstancedMesh(lantGeo, lanternMat, redLanternMatrices.length);
    redLanternMatrices.forEach((mat, i) => redInst.setMatrixAt(i, mat));
    redInst.instanceMatrix.needsUpdate = true;
    root.add(redInst);
  }
  if (goldLanternMatrices.length > 0) {
    const goldInst = new THREE.InstancedMesh(lantGeo, goldLanternMat, goldLanternMatrices.length);
    goldLanternMatrices.forEach((mat, i) => goldInst.setMatrixAt(i, mat));
    goldInst.instanceMatrix.needsUpdate = true;
    root.add(goldInst);
  }

  const warmMat = assets.getOrCreateMaterial('bld_warm_facade', () => new THREE.MeshStandardMaterial());
  const glassMat = assets.getOrCreateMaterial('bld_glass_facade', () => new THREE.MeshPhysicalMaterial());
  nightWindowMats.push(warmMat, glassMat);

  return {
    root,
    colliders,
    markers,
    intersections,
    streetLampGlowMats,
    lanternGlowMats,
    roadSurfaceMats,
    nightWindowMats,
    getDistrictAt: getDistrictForBlock,
    getSurfaceHeightAt: computeCitySurfaceHeight,
  };
}
