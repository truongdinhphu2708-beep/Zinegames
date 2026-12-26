import * as THREE from 'three';
import { ROAD_COORDS, ROAD_HALF, SIDEWALK_HEIGHT, SIDEWALK_OUTER } from '../data/cityConfig';
import {
  makeFlatBlock,
  makeFlatMat,
  makeFlatPolyBall,
  makeFlatPrism,
  makeFlatSignTexture,
} from './lowPolyGeo';

/**
 * Adds rich stylized low-poly street life, furniture, flora & urban storytelling props
 * using InstancedMesh batches so the city feels alive and detailed while staying super fast on mobile.
 * Strictly zero basic primitive geometry calls.
 */
export function buildLowPolyCityDetails(): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'lowpoly_city_details';
  const dummy = new THREE.Object3D();

  // Grounded semi-realistic urban materials
  const stoneMat = makeFlatMat(0xbdb8af, { roughness: 0.9 });
  const woodMat = makeFlatMat(0x8a6142, { roughness: 0.86 });
  const darkMetalMat = makeFlatMat(0x282e38, { roughness: 0.48, metalness: 0.48 });
  const whiteMat = makeFlatMat(0xe5e3dd, { roughness: 0.72 });
  const redMat = makeFlatMat(0xa83232, { roughness: 0.56 });
  const yellowMat = makeFlatMat(0xd4a42a, { roughness: 0.52 });
  const blueMat = makeFlatMat(0x2c527a, { roughness: 0.52 });
  const greenBinMat = makeFlatMat(0x3a6347, { roughness: 0.68 });
  const bushMat = makeFlatMat(0x415e36, { roughness: 0.92 });
  const flowerPinkMat = makeFlatMat(0xb86b7d, { roughness: 0.78 });
  const flowerGoldMat = makeFlatMat(0xc4a145, { roughness: 0.76 });
  const terracottaMat = makeFlatMat(0x9a5d46, { roughness: 0.88 });
  const skyGlassMat = makeFlatMat(0x6488a8, {
    roughness: 0.22,
    metalness: 0.35,
    transparent: true,
    opacity: 0.58,
  });

  // 1. SIDEWALK BOLLARDS at central intersection corners (InstancedMesh)
  const bollardCoords: [number, number][] = [];
  for (const rx of [-30, 30]) {
    for (const rz of [-30, 30]) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cx = rx + sx * (ROAD_HALF + 0.95);
          const cz = rz + sz * (ROAD_HALF + 0.95);
          bollardCoords.push([cx, cz]);
          bollardCoords.push([cx + sx * 1.9, cz]);
          bollardCoords.push([cx, cz + sz * 1.9]);
        }
      }
    }
  }
  const bollardBodyGeo = makeFlatPrism(0.11, 0.1, 0.78, 6);
  const bollardCapGeo = makeFlatPrism(0.125, 0.11, 0.14, 6);
  const iBollard = new THREE.InstancedMesh(bollardBodyGeo, darkMetalMat, bollardCoords.length);
  const iBollardCap = new THREE.InstancedMesh(bollardCapGeo, yellowMat, bollardCoords.length);
  bollardCoords.forEach(([x, z], i) => {
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.39, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    iBollard.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.72, z);
    dummy.updateMatrix();
    iBollardCap.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iBollard, iBollardCap);

  // 2. RED FIRE HYDRANTS along key sidewalks
  const hydrantSpots: [number, number][] = [
    [-20, -14], [20, 14], [-40, -12], [40, 12],
    [-20, 44], [20, -44], [40, 44], [-40, -44],
  ];
  const hydBodyGeo = makeFlatPrism(0.16, 0.14, 0.68, 6);
  const hydTopGeo = makeFlatPolyBall(0.15, 0, 0, 2);
  const hydArmGeo = makeFlatBlock(0.46, 0.12, 0.12, 0.02);
  const iHyd = new THREE.InstancedMesh(hydBodyGeo, redMat, hydrantSpots.length);
  const iHydTop = new THREE.InstancedMesh(hydTopGeo, redMat, hydrantSpots.length);
  const iHydArm = new THREE.InstancedMesh(hydArmGeo, yellowMat, hydrantSpots.length);
  hydrantSpots.forEach(([x, z], i) => {
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.34, z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.updateMatrix();
    iHyd.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.7, z);
    dummy.updateMatrix();
    iHydTop.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.5, z);
    dummy.updateMatrix();
    iHydArm.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iHyd, iHydTop, iHydArm);

  // 3. RECYCLING TRASH BINS & BLUE MAILBOXES
  const binSpots: [number, number, number][] = [
    [-19, 12, 0], [19, -12, Math.PI], [-44, 2, 0], [44, -8, Math.PI],
    [48, 44, 0], [-48, 44, 0], [-14, 44, 0], [14, -44, Math.PI],
    [-20, -18, 0], [20, 18, 0],
  ];
  const binGeo = makeFlatBlock(0.56, 0.88, 0.52, 0.06);
  const lidGeo = makeFlatBlock(0.62, 0.14, 0.58, 0.04);
  const iBins = new THREE.InstancedMesh(binGeo, greenBinMat, binSpots.length);
  const iBinLids = new THREE.InstancedMesh(lidGeo, darkMetalMat, binSpots.length);
  binSpots.forEach(([x, z, rot], i) => {
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.44, z);
    dummy.rotation.set(0, rot, 0);
    dummy.updateMatrix();
    iBins.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.92, z);
    dummy.updateMatrix();
    iBinLids.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iBins, iBinLids);

  const mailSpots: [number, number, number][] = [
    [-19, 43, 0], [43, 18, Math.PI * 0.5], [-43, -43, 0], [43, -43, -Math.PI * 0.5],
  ];
  mailSpots.forEach(([mx, mz, ry]) => {
    const mb = new THREE.Group();
    const leg = new THREE.Mesh(makeFlatBlock(0.24, 0.55, 0.24, 0.03), darkMetalMat);
    leg.position.y = 0.27;
    const box = new THREE.Mesh(makeFlatBlock(0.46, 0.72, 0.44, 0.08), blueMat);
    box.position.y = 0.88;
    box.castShadow = true;
    const slot = new THREE.Mesh(makeFlatBlock(0.32, 0.08, 0.06, 0.01), whiteMat);
    slot.position.set(0, 1.02, -0.23);
    mb.add(leg, box, slot);
    mb.position.set(mx, SIDEWALK_HEIGHT, mz);
    mb.rotation.y = ry;
    grp.add(mb);
  });

  // 4. TERRACOTTA FLOWER PLANTERS & BLOOMING SHRUBS (InstancedMesh)
  const planterSpots: [number, number][] = [
    // Park corners & walkway borders
    [-9.5, 16.5], [9.5, 16.5], [-9.5, -16.5], [9.5, -16.5],
    [-16.5, -9.5], [-16.5, 9.5], [16.5, -9.5], [16.5, 9.5],
    // Mall entrance plaza
    [47.5, -8], [47.5, 8], [47.5, -14], [47.5, 14],
    // Downtown tower plaza
    [-15, -46], [-1, -46], [5, -46], [16, -46],
    // Hospital & Police Station entrances
    [-68, -45], [-52, -45], [52, -45], [68, -45],
    // Commercial & Food street
    [-46, -13], [-46, 13], [46, 48], [62, 48],
    [-15, 48], [4, 48],
  ];
  const potGeo = makeFlatBlock(1.45, 0.65, 1.45, 0.06);
  const shrubGeo = makeFlatPolyBall(0.68, 1, 0.14, 7);
  const bloomGeo = makeFlatPolyBall(0.18, 0, 0.05, 3);
  const iPots = new THREE.InstancedMesh(potGeo, terracottaMat, planterSpots.length);
  const iShrubs = new THREE.InstancedMesh(shrubGeo, bushMat, planterSpots.length);
  const iBloomsA = new THREE.InstancedMesh(bloomGeo, flowerPinkMat, planterSpots.length);
  const iBloomsB = new THREE.InstancedMesh(bloomGeo, flowerGoldMat, planterSpots.length);
  iPots.castShadow = true;
  iShrubs.castShadow = true;

  planterSpots.forEach(([px, pz], i) => {
    dummy.position.set(px, SIDEWALK_HEIGHT + 0.32, pz);
    dummy.rotation.set(0, (i % 4) * (Math.PI * 0.25), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    iPots.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, SIDEWALK_HEIGHT + 0.96, pz);
    dummy.scale.set(1.1, 0.78, 1.1);
    dummy.updateMatrix();
    iShrubs.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px + 0.28, SIDEWALK_HEIGHT + 1.24, pz - 0.18);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    iBloomsA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px - 0.26, SIDEWALK_HEIGHT + 1.18, pz + 0.22);
    dummy.updateMatrix();
    iBloomsB.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iPots, iShrubs, iBloomsA, iBloomsB);

  // 5. MUTED URBAN CAFÉ UMBRELLA TABLES (Food Street, 24H Shop, Mall Plaza)
  const umbrellaSets: [number, number, number][] = [
    [49, 49, 0x8f3a32],
    [54, 49, 0x2e4d63],
    [59, 49, 0xb58938],
    [65, 49, 0x3b5c49],
    [-46.5, -2, 0x7c3a32],
    [-46.5, 6, 0x34495e],
    [44, -4, 0xa8823c],
    [44, 4, 0x4d4c63],
  ];
  const poleGeo = makeFlatPrism(0.055, 0.045, 2.5, 5);
  const canopyGeo = makeFlatPrism(1.65, 0.18, 0.65, 8);
  const tableGeo = makeFlatPrism(0.75, 0.75, 0.1, 8);
  const tableLegGeo = makeFlatPrism(0.08, 0.08, 0.75, 6);
  const stoolGeo = makeFlatPrism(0.28, 0.26, 0.44, 6);

  umbrellaSets.forEach(([ux, uz, color]) => {
    const u = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, darkMetalMat);
    pole.position.y = 1.25;
    const canopy = new THREE.Mesh(canopyGeo, makeFlatMat(color, { roughness: 0.72 }));
    canopy.position.y = 2.48;
    canopy.castShadow = true;
    const topTable = new THREE.Mesh(tableGeo, whiteMat);
    topTable.position.y = 0.76;
    const tLeg = new THREE.Mesh(tableLegGeo, darkMetalMat);
    tLeg.position.y = 0.38;
    u.add(pole, canopy, topTable, tLeg);
    for (const [sx, sz] of [[-0.85, 0], [0.85, 0]]) {
      const stool = new THREE.Mesh(stoolGeo, woodMat);
      stool.position.set(sx, 0.22, sz);
      stool.castShadow = true;
      u.add(stool);
    }
    u.position.set(ux, SIDEWALK_HEIGHT, uz);
    grp.add(u);
  });

  // 6. BUS STOP SHELTERS on major avenues
  const busStops: [number, number, number][] = [
    [-19.5, -2, -Math.PI * 0.5],
    [19.5, 2, Math.PI * 0.5],
    [-2, -40.5, 0],
    [2, 40.5, Math.PI],
  ];
  busStops.forEach(([bx, bz, ry]) => {
    const bs = new THREE.Group();
    const roof = new THREE.Mesh(makeFlatBlock(4.4, 0.22, 1.9, 0.05), blueMat);
    roof.position.y = 2.65;
    roof.castShadow = true;
    const backGlass = new THREE.Mesh(makeFlatBlock(4.0, 2.2, 0.12, 0.02), skyGlassMat);
    backGlass.position.set(0, 1.35, -0.78);
    const bench = new THREE.Mesh(makeFlatBlock(3.2, 0.16, 0.52, 0.03), woodMat);
    bench.position.set(0, 0.56, -0.42);
    for (const px of [-1.95, 1.95]) {
      const post = new THREE.Mesh(makeFlatBlock(0.14, 2.6, 0.14, 0.02), darkMetalMat);
      post.position.set(px, 1.3, -0.78);
      const postF = new THREE.Mesh(makeFlatBlock(0.14, 2.6, 0.14, 0.02), darkMetalMat);
      postF.position.set(px, 1.3, 0.72);
      bs.add(post, postF);
    }
    const stopSign = new THREE.Mesh(
      makeFlatBlock(0.65, 0.75, 0.08, 0.02),
      new THREE.MeshStandardMaterial({
        map: makeFlatSignTexture('BUS', '01', '#facc15', '#111827', '#1d4ed8'),
        flatShading: true,
      })
    );
    stopSign.position.set(2.45, 2.4, 0.7);
    const signPole = new THREE.Mesh(makeFlatPrism(0.06, 0.06, 2.4, 6), darkMetalMat);
    signPole.position.set(2.45, 1.2, 0.7);
    bs.add(roof, backGlass, bench, stopSign, signPole);
    bs.position.set(bx, SIDEWALK_HEIGHT, bz);
    bs.rotation.y = ry;
    grp.add(bs);
  });

  // 7. PARK RADIAL STONE PAVERS & WOODEN ENTRANCE PERGOLA
  const paverGeo = makeFlatBlock(1.4, 0.08, 1.2, 0.03);
  const paverCoords: [number, number][] = [];
  for (let d = 11.2; d <= 16.5; d += 1.65) {
    paverCoords.push([0, d], [0, -d], [d, 0], [-d, 0]);
  }
  const iPavers = new THREE.InstancedMesh(paverGeo, stoneMat, paverCoords.length);
  paverCoords.forEach(([x, z], i) => {
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.08, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    iPavers.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iPavers);

  // Decorative wooden garden pergola arch at South entrance of Central Park
  const pergola = new THREE.Group();
  for (const sx of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(makeFlatBlock(0.38, 3.6, 0.38, 0.04), woodMat);
    pillar.position.set(sx, 1.8, 0);
    pillar.castShadow = true;
    const basePlinth = new THREE.Mesh(makeFlatBlock(0.62, 0.45, 0.62, 0.04), stoneMat);
    basePlinth.position.set(sx, 0.22, 0);
    pergola.add(pillar, basePlinth);
  }
  for (let rx = -2.8; rx <= 2.8; rx += 0.93) {
    const slat = new THREE.Mesh(makeFlatBlock(0.2, 0.24, 1.8, 0.03), woodMat);
    slat.position.set(rx, 3.7, 0);
    slat.castShadow = true;
    pergola.add(slat);
  }
  pergola.position.set(0, SIDEWALK_HEIGHT, 12.6);
  grp.add(pergola);

  // 8. GAS STATION PRICE TOTEM SIGN
  const totem = new THREE.Group();
  const totemBody = new THREE.Mesh(makeFlatBlock(2.2, 6.2, 0.55, 0.08), whiteMat);
  totemBody.position.y = 3.1;
  totemBody.castShadow = true;
  const totemTop = new THREE.Mesh(
    makeFlatBlock(2.35, 1.35, 0.62, 0.06),
    new THREE.MeshStandardMaterial({
      map: makeFlatSignTexture('PETRO', '95: 22K', '#ea580c', '#ffffff', '#facc15'),
      flatShading: true,
    })
  );
  totemTop.position.y = 5.6;
  totem.add(totemBody, totemTop);
  totem.position.set(-44.5, SIDEWALK_HEIGHT, 44.5);
  totem.rotation.y = Math.PI * 0.25;
  grp.add(totem);

  // 9. PAINTED PARKING BAY STRIPES at Mall & Residential aprons
  const stripeGeo = makeFlatBlock(0.22, 0.03, 4.4, 0.005);
  const parkStripes: [number, number, number][] = [];
  for (let z = -12; z <= 12; z += 3.2) {
    parkStripes.push([41.8, z, Math.PI * 0.5]);
  }
  for (let x = -72; x <= -48; x += 3.8) {
    parkStripes.push([x, 45.2, 0]);
  }
  const iStripes = new THREE.InstancedMesh(stripeGeo, yellowMat, parkStripes.length);
  parkStripes.forEach(([x, z, rot], i) => {
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.02, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    iStripes.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iStripes);

  // 10. STREET ROAD DIRECTION ARROWS on lanes near intersections
  const arrowGeo = makeFlatPrism(0.95, 0.05, 1.9, 3);
  arrowGeo.rotateX(Math.PI * 0.5);
  const arrowCoords: [number, number, number][] = [];
  for (const rc of ROAD_COORDS) {
    if (Math.abs(rc) > 40) continue;
    arrowCoords.push([rc - 3.25, -48, Math.PI]);
    arrowCoords.push([rc + 3.25, 48, 0]);
    arrowCoords.push([-48, rc + 3.25, -Math.PI * 0.5]);
    arrowCoords.push([48, rc - 3.25, Math.PI * 0.5]);
  }
  const iArrows = new THREE.InstancedMesh(arrowGeo, whiteMat, arrowCoords.length);
  arrowCoords.forEach(([x, z, rot], i) => {
    dummy.position.set(x, 0.055, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 0.05, 1);
    dummy.updateMatrix();
    iArrows.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iArrows);

  // 11. SMALL DECORATIVE CORNER SHRUBS along boulevard sidewalks
  const curbShrubs: [number, number][] = [];
  for (const rc of [-30, 30]) {
    for (const s of [-56, -42, -16, 16, 42, 56]) {
      curbShrubs.push([rc - SIDEWALK_OUTER + 1.8, s]);
      curbShrubs.push([rc + SIDEWALK_OUTER - 1.8, s]);
    }
  }
  const smallBushGeo = makeFlatPolyBall(0.55, 0, 0.14, 15);
  const iCurbShrubs = new THREE.InstancedMesh(smallBushGeo, bushMat, curbShrubs.length);
  curbShrubs.forEach(([x, z], i) => {
    const sc = 0.8 + (i % 3) * 0.16;
    dummy.position.set(x, SIDEWALK_HEIGHT + 0.34 * sc, z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(sc * 1.15, sc * 0.72, sc);
    dummy.updateMatrix();
    iCurbShrubs.setMatrixAt(i, dummy.matrix);
  });
  grp.add(iCurbShrubs);

  return grp;
}
