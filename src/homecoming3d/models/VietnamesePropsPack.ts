import * as THREE from 'three';
import { AssetManager, ensureUv2 } from '../../game3d/assets/AssetManager';
import { makeBeveledGeo } from '../models/DetailedFurnitureAndProps';
import { getRealisticPBRMaterials } from './RealisticPBRMaterials';

function makeLathe(pts: [number, number][], segs = 14): THREE.LatheGeometry {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segs
  );
  return ensureUv2(g);
}

function makeTube(pts: THREE.Vector3[], radius: number, tubular = 12, radial = 7): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(pts);
  return ensureUv2(new THREE.TubeGeometry(curve, tubular, radius, radial, false));
}

function createCanvasTex(
  w: number,
  h: number,
  anisotropy: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Exact 3:2 Vietnam National Flag texture (#DA251D crimson field, upright centered 5-pointed #FFFF00 star).
 */
export function createVietnamFlagTexture(anisotropy: number): THREE.CanvasTexture {
  return createCanvasTex(600, 400, anisotropy, (ctx) => {
    ctx.fillStyle = '#da251d';
    ctx.fillRect(0, 0, 600, 400);

    // Subtle woven fabric grain so cloth catches light naturally
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 400; y += 4) {
      ctx.fillRect(0, y, 600, 1);
    }

    const cx = 300;
    const cy = 200;
    const outerR = 118;
    const innerR = outerR * (Math.sin(Math.PI / 10) / Math.sin((3 * Math.PI) / 10));

    ctx.fillStyle = '#ffff00';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  });
}

/**
 * Shared wavy 3D cloth Vietnam Flag with brushed brass flagpole & finial (no primitive Plane/Cylinder).
 */
export function buildVietnamFlag(
  assets: AssetManager,
  maxAnisotropy: number,
  opts?: { height?: number; wallMounted?: boolean; tiltRad?: number }
): THREE.Group {
  const height = opts?.height ?? 3.35;
  const wallMounted = opts?.wallMounted ?? false;
  const g = new THREE.Group();
  g.name = 'vietnam_flag_assembly';

  const brassMat = assets.getOrCreateMaterial('vn_flag_brass', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xc9a84c,
      metalness: 0.78,
      roughness: 0.28,
    });
    m.userData.shared = true;
    return m;
  });

  const poleGroup = new THREE.Group();
  if (wallMounted && opts?.tiltRad) {
    poleGroup.rotation.z = opts.tiltRad;
  }

  // Tapered lathed flagpole with collar rings & ball finial
  const poleLen = wallMounted ? 1.75 : height;
  const poleMesh = new THREE.Mesh(
    makeLathe(
      [
        [0.08, 0.0],
        [0.075, 0.04],
        [0.034, 0.08],
        [0.028, poleLen * 0.5],
        [0.022, poleLen - 0.06],
        [0.036, poleLen - 0.03],
        [0.044, poleLen + 0.015],
        [0.022, poleLen + 0.055],
        [0.0, poleLen + 0.065],
      ],
      14
    ),
    brassMat
  );
  poleMesh.castShadow = true;
  poleGroup.add(poleMesh);

  // 3:2 Wavy 3D Flag Cloth BufferGeometry (subdivided ripples along X)
  const fw = wallMounted ? 1.05 : 1.38;
  const fh = fw * (2 / 3);
  const segX = 18;
  const segY = 10;
  const clothGeo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const px = u * fw;
      const py = (v - 0.5) * fh - Math.pow(u, 1.35) * 0.06;
      const pz =
        Math.sin(u * Math.PI * 2.4 + v * 0.9) * 0.065 * Math.pow(u, 0.75) +
        Math.cos(u * Math.PI * 1.3) * 0.02 * u;
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  clothGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  clothGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  clothGeo.setIndex(indices);
  clothGeo.computeVertexNormals();
  ensureUv2(clothGeo);
  clothGeo.userData.flagAnim = {
    basePos: Float32Array.from(positions),
    segX,
    segY,
  };

  const flagMat = assets.getOrCreateMaterial('vn_flag_cloth_mat', () => {
    const flagTex = assets.registerTexture(createVietnamFlagTexture(maxAnisotropy));
    const m = new THREE.MeshStandardMaterial({
      map: flagTex,
      normalMap: assets.textures.fabricWeaveNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    m.userData.shared = true;
    return m;
  });
  const clothMesh = new THREE.Mesh(clothGeo, flagMat);
  clothMesh.name = 'vn_flag_cloth';
  clothMesh.position.set(0.025, poleLen - fh * 0.5 - 0.08, 0);
  clothMesh.castShadow = true;
  poleGroup.add(clothMesh);

  g.add(poleGroup);
  return g;
}

/**
 * Gently animates all Vietnam flag cloth meshes inside a scene root with zero per-frame traversal.
 */
export function updateVietnamFlags(root: THREE.Object3D, elapsedSec: number): void {
  let flagMeshes = root.userData._vnFlagMeshes as THREE.Mesh[] | undefined;
  if (!flagMeshes) {
    flagMeshes = [];
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry?.userData?.flagAnim) {
        flagMeshes!.push(obj);
      }
    });
    root.userData._vnFlagMeshes = flagMeshes;
  }

  for (let mIdx = 0; mIdx < flagMeshes.length; mIdx++) {
    const mesh = flagMeshes[mIdx];
    const geo = mesh.geometry;
    const anim = geo.userData.flagAnim as
      | { basePos: Float32Array; segX: number; segY: number }
      | undefined;
    if (!anim) continue;

    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const { basePos, segX, segY } = anim;
    const phase = mIdx * 1.37;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const idx3 = (iy * (segX + 1) + ix) * 3;
        if (u < 0.01) {
          arr[idx3] = basePos[idx3];
          arr[idx3 + 1] = basePos[idx3 + 1];
          arr[idx3 + 2] = basePos[idx3 + 2];
          continue;
        }
        const waveZ =
          Math.sin(elapsedSec * 2.6 + phase - u * 4.2 + v * 1.1) * 0.045 * Math.pow(u, 0.8) +
          Math.cos(elapsedSec * 1.65 + phase - u * 2.4) * 0.016 * u;
        const waveY = Math.sin(elapsedSec * 2.1 + phase - u * 3.1) * 0.012 * u;
        arr[idx3] = basePos[idx3];
        arr[idx3 + 1] = basePos[idx3 + 1] + waveY;
        arr[idx3 + 2] = basePos[idx3 + 2] + waveZ;
      }
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }
}

/**
 * Image 3 Top-Left: Paired Yellow 2-Story Shophouse + Weathered Cream TẠP HÓA Storefront.
 */
export function buildTapHoaAndShophousePair(
  assets: AssetManager,
  maxAnisotropy: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_shophouse_taphoa_pair';

  const pbr = getRealisticPBRMaterials(assets, maxAnisotropy);
  const yellowPlaster = pbr.plasterOchreMat;
  const creamWall = pbr.plasterCreamMat;
  const roofMat = pbr.roofTileMat;
  const woodMat = pbr.woodDarkMat;
  const shutterMat = pbr.shutterGreenMat;
  const ironMat = pbr.wroughtIronMat;

  // Left house sub-group shifted -0.95m so roof never clips into adjacent TẠP HÓA shop
  const leftGrp = new THREE.Group();
  leftGrp.position.x = -0.95;
  const rightGrp = new THREE.Group();
  rightGrp.position.x = 0.75;
  g.add(leftGrp, rightGrp);

  // Left: Yellow 2-Story House
  const leftBody = new THREE.Mesh(makeBeveledGeo(5.2, 6.2, 5.4, 0.06, 0.03), yellowPlaster);
  leftBody.position.set(-2.75, 3.1, 0);
  leftBody.castShadow = true;
  leftBody.receiveShadow = true;
  leftGrp.add(leftBody);

  // Tiled hipped roof (beveled layered roof slab + pitched crown)
  const leftRoofPts = [
    new THREE.Vector2(-3.0, 0),
    new THREE.Vector2(3.0, 0),
    new THREE.Vector2(1.9, 1.35),
    new THREE.Vector2(-1.9, 1.35),
  ];
  const roofShape = new THREE.Shape(leftRoofPts);
  const leftRoofGeo = ensureUv2(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 5.8,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      bevelSegments: 2,
    })
  );
  leftRoofGeo.center();
  const leftRoof = new THREE.Mesh(leftRoofGeo, roofMat);
  leftRoof.position.set(-2.75, 6.82, 0);
  leftRoof.castShadow = true;
  leftGrp.add(leftRoof);

  // Balcony & balustrade on Yellow House
  const leftBalcony = new THREE.Mesh(makeBeveledGeo(5.3, 0.2, 0.9, 0.04, 0.02), creamWall);
  leftBalcony.position.set(-2.75, 3.18, 2.95);
  const leftRailTop = new THREE.Mesh(makeBeveledGeo(5.3, 0.1, 0.12, 0.02, 0.01), creamWall);
  leftRailTop.position.set(-2.75, 4.02, 3.32);
  leftGrp.add(leftBalcony, leftRailTop);
  const balGeo = makeLathe([[0.04, 0], [0.026, 0.25], [0.042, 0.45], [0.032, 0.78]], 8);
  for (let bx = -5.1; bx <= -0.4; bx += 0.38) {
    const bal = new THREE.Mesh(balGeo, creamWall);
    bal.position.set(bx, 3.25, 3.32);
    leftGrp.add(bal);
  }

  // Green/white striped awning on Left House
  const greenAwningTex = createCanvasTex(256, 128, maxAnisotropy, (ctx) => {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1e4d46' : '#e5e7eb';
      ctx.fillRect((i * 256) / 12, 0, 256 / 12 + 1, 128);
    }
  });
  assets.registerTexture(greenAwningTex);
  const leftAwning = new THREE.Mesh(
    makeBeveledGeo(4.8, 0.09, 1.35, 0.02, 0.015),
    new THREE.MeshStandardMaterial({ map: greenAwningTex, roughness: 0.72 })
  );
  leftAwning.position.set(-2.75, 2.72, 3.2);
  leftAwning.rotation.x = 0.26;
  leftGrp.add(leftAwning);

  // Ground folding metal gate & upper louvered shutters
  const gateFrame = new THREE.Mesh(makeBeveledGeo(4.0, 2.5, 0.12, 0.02, 0.015), shutterMat);
  gateFrame.position.set(-2.75, 1.25, 2.71);
  leftGrp.add(gateFrame);
  const barGeo = makeBeveledGeo(0.035, 2.35, 0.05, 0.008, 0.004);
  for (let gx = -4.45; gx <= -1.05; gx += 0.26) {
    const bar = new THREE.Mesh(barGeo, ironMat);
    bar.position.set(gx, 1.25, 2.78);
    leftGrp.add(bar);
  }
  const shutterWinGeo = makeBeveledGeo(0.86, 1.48, 0.1, 0.02, 0.012);
  for (const wx of [-3.95, -2.75, -1.55]) {
    const win = new THREE.Mesh(shutterWinGeo, shutterMat);
    win.position.set(wx, 4.75, 2.72);
    leftGrp.add(win);
  }

  // Right: Weathered Cream "TẠP HÓA" Shop
  const rightBody = new THREE.Mesh(makeBeveledGeo(4.2, 6.7, 5.1, 0.06, 0.03), creamWall);
  rightBody.position.set(2.1, 3.35, 0);
  rightBody.castShadow = true;
  rightBody.receiveShadow = true;
  const cornice = new THREE.Mesh(makeBeveledGeo(4.45, 0.28, 5.35, 0.04, 0.02), creamWall);
  cornice.position.set(2.1, 6.82, 0);
  rightGrp.add(rightBody, cornice);

  // "TẠP HÓA" Shop Signboard
  const signTex = createCanvasTex(512, 192, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#efe6d5';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TẠP HÓA', 256, 98);
  });
  assets.registerTexture(signTex);
  const signBoard = new THREE.Mesh(
    makeBeveledGeo(3.6, 1.02, 0.14, 0.03, 0.015),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.58 })
  );
  signBoard.position.set(2.1, 3.35, 2.62);
  rightGrp.add(signBoard);

  // Blue-and-white striped awning
  const blueAwningTex = createCanvasTex(256, 128, maxAnisotropy, (ctx) => {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#f1f5f9';
      ctx.fillRect((i * 256) / 12, 0, 256 / 12 + 1, 128);
    }
  });
  assets.registerTexture(blueAwningTex);
  const rightAwning = new THREE.Mesh(
    makeBeveledGeo(3.9, 0.09, 1.45, 0.02, 0.015),
    new THREE.MeshStandardMaterial({ map: blueAwningTex, roughness: 0.7 })
  );
  rightAwning.position.set(2.1, 2.55, 3.12);
  rightAwning.rotation.x = 0.3;
  rightGrp.add(rightAwning);

  // Recessed interior dark shelf stocked with colorful packs & jars
  const recessBack = new THREE.Mesh(
    makeBeveledGeo(3.4, 2.3, 0.14, 0.02, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.85 })
  );
  recessBack.position.set(2.1, 1.18, 2.54);
  rightGrp.add(recessBack);

  const packPalette = [0xdc2626, 0xfacc15, 0x2563eb, 0x16a34a, 0xf97316];
  const packMats = packPalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.52 })
  );
  const packGeo = makeBeveledGeo(0.2, 0.26, 0.18, 0.02, 0.008);
  const shelfGeo = makeBeveledGeo(3.2, 0.05, 0.34, 0.01, 0.005);
  for (let sy = 0.55; sy <= 1.85; sy += 0.42) {
    const shelf = new THREE.Mesh(shelfGeo, woodMat);
    shelf.position.set(2.1, sy, 2.64);
    rightGrp.add(shelf);
    for (let sx = 0.7; sx <= 3.5; sx += 0.28) {
      const idx = Math.abs(Math.round((sx + sy) * 10)) % packMats.length;
      const item = new THREE.Mesh(packGeo, packMats[idx]);
      item.position.set(sx, sy + 0.15, 2.66);
      rightGrp.add(item);
    }
  }

  // Balcony & wall-mounted Vietnam flag on TẠP HÓA upper floor
  const rBalcony = new THREE.Mesh(makeBeveledGeo(4.2, 0.18, 0.8, 0.03, 0.015), creamWall);
  rBalcony.position.set(2.1, 4.15, 2.9);
  const rRail = new THREE.Mesh(makeBeveledGeo(4.2, 0.08, 0.1, 0.02, 0.01), creamWall);
  rRail.position.set(2.1, 4.92, 3.22);
  rightGrp.add(rBalcony, rRail);

  const balconyFlag = buildVietnamFlag(assets, maxAnisotropy, {
    wallMounted: true,
    tiltRad: -0.45,
  });
  balconyFlag.position.set(3.85, 4.4, 3.22);
  rightGrp.add(balconyFlag);

  // Concrete front porch steps + motorbike ramp & decorative lanterns/planters (1796813948785_12274840.jpg)
  const porchStep = new THREE.Mesh(makeBeveledGeo(5.1, 0.16, 1.15, 0.02, 0.01), creamWall);
  porchStep.position.set(-2.75, 0.08, 3.18);
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(0.85, 0);
  rampShape.lineTo(0.85, 0.16);
  rampShape.closePath();
  const rampGeo = ensureUv2(new THREE.ExtrudeGeometry(rampShape, { depth: 0.9, bevelEnabled: false }));
  rampGeo.center();
  rampGeo.rotateY(Math.PI * 0.5);
  const scooterRamp = new THREE.Mesh(rampGeo, creamWall);
  scooterRamp.position.set(-1.35, 0.08, 4.1);
  leftGrp.add(porchStep, scooterRamp);

  const lanternPalette = [0xdc2626, 0xfacc15, 0xea580c, 0x16a34a];
  [-4.4, -3.3, -2.2, -1.1].forEach((lx, idx) => {
    const lantMat = new THREE.MeshStandardMaterial({
      color: lanternPalette[idx % lanternPalette.length],
      emissive: lanternPalette[idx % lanternPalette.length],
      emissiveIntensity: 0.72,
      roughness: 0.45,
    });
    const lant = new THREE.Mesh(
      makeLathe([[0.03, -0.13], [0.13, -0.05], [0.14, 0.04], [0.03, 0.13]], 10),
      lantMat
    );
    lant.position.set(lx, 2.38, 3.35);
    leftGrp.add(lant);
  });

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f6b28, roughness: 0.85 });
  for (const px of [-3.95, -1.55]) {
    const planter = new THREE.Mesh(makeBeveledGeo(0.88, 0.2, 0.28, 0.02, 0.01), woodMat);
    planter.position.set(px, 3.95, 2.86);
    const foliage = new THREE.Mesh(
      makeBeveledGeo(0.8, 0.22, 0.24, 0.06, 0.03),
      foliageMat
    );
    foliage.position.set(px, 4.12, 2.86);
    leftGrp.add(planter, foliage);
  }

  return g;
}

/**
 * Image 3 Top-Center: Traditional Curved Terracotta Roof Village Gate (Cổng Đình).
 */
export function buildCongDinhGate(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_cong_dinh_gate';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    normalMap: assets.textures.plasticPebbleNormal,
    roughness: 0.9,
  });
  const redWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c1d18,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.55,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0x9c3721,
    normalMap: assets.textures.brickNormal,
    roughness: 0.76,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a738,
    metalness: 0.45,
    roughness: 0.42,
  });

  // Stepped stone plinth
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      makeBeveledGeo(5.8 - s * 0.25, 0.16, 2.2 - s * 0.18, 0.02, 0.012),
      stoneMat
    );
    step.position.set(0, 0.08 + s * 0.16, 0);
    g.add(step);
  }

  // Main pillars & side wing walls
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(makeBeveledGeo(0.56, 3.2, 0.56, 0.04, 0.025), stoneMat);
    pillar.position.set(sx * 1.45, 2.0, 0);
    const outerPillar = new THREE.Mesh(makeBeveledGeo(0.46, 2.6, 0.46, 0.04, 0.02), stoneMat);
    outerPillar.position.set(sx * 2.6, 1.7, 0.25);
    const lionBase = new THREE.Mesh(makeBeveledGeo(0.54, 0.62, 0.64, 0.03, 0.015), stoneMat);
    lionBase.position.set(sx * 2.05, 0.75, 0.85);
    const lionSculpt = new THREE.Mesh(
      makeLathe([[0.18, 0], [0.2, 0.18], [0.14, 0.36], [0.16, 0.5], [0.06, 0.58]], 10),
      stoneMat
    );
    lionSculpt.position.set(sx * 2.05, 1.04, 0.85);
    g.add(pillar, outerPillar, lionBase, lionSculpt);
  }

  // Carved double red lacquered wooden gate leaves + plaque
  for (const sx of [-1, 1]) {
    const door = new THREE.Mesh(makeBeveledGeo(1.12, 2.45, 0.1, 0.02, 0.014), redWoodMat);
    door.position.set(sx * 0.58, 1.7, 0);
    g.add(door);
  }
  const plaqueTex = createCanvasTex(384, 128, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#5c1410';
    ctx.fillRect(0, 0, 384, 128);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 368, 112);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 46px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ĐÌNH LÀNG', 192, 66);
  });
  assets.registerTexture(plaqueTex);
  const plaque = new THREE.Mesh(
    makeBeveledGeo(1.8, 0.54, 0.14, 0.02, 0.012),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45 })
  );
  plaque.position.set(0, 3.22, 0.28);
  g.add(plaque);

  // Two-tier upturned curved pagoda roofs
  [
    { y: 3.72, w: 5.2, d: 2.35, h: 0.58 },
    { y: 4.82, w: 3.4, d: 1.75, h: 0.55 },
  ].forEach((tier) => {
    const roof = new THREE.Mesh(makeBeveledGeo(tier.w, tier.h, tier.d, 0.08, 0.04), tileMat);
    roof.position.set(0, tier.y, 0);
    roof.castShadow = true;
    const ridge = new THREE.Mesh(makeBeveledGeo(tier.w * 0.88, 0.12, 0.24, 0.03, 0.015), goldMat);
    ridge.position.set(0, tier.y + tier.h * 0.55, 0);
    g.add(roof, ridge);

    // Upturned dragon-fin eaves
    for (const sx of [-1, 1]) {
      const eave = new THREE.Mesh(
        makeTube(
          [
            new THREE.Vector3(sx * (tier.w * 0.36), tier.y - 0.1, 0),
            new THREE.Vector3(sx * (tier.w * 0.52), tier.y + 0.08, 0),
            new THREE.Vector3(sx * (tier.w * 0.58), tier.y + 0.32, 0),
          ],
          0.075,
          10,
          7
        ),
        goldMat
      );
      g.add(eave);
    }
  });

  return g;
}

/**
 * Image 3 Row 2 Left: TRÀ ĐÁ 10K Street Cart with Glass Jars, Wheels & Striped Umbrella.
 */
export function buildTraDaCart(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_tra_da_cart';

  const cartTex = createCanvasTex(384, 384, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#c8c5bc';
    ctx.fillRect(0, 0, 384, 384);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 364, 364);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TRÀ ĐÁ', 192, 165);
    ctx.font = 'bold 74px sans-serif';
    ctx.fillText('10K', 192, 260);
  });
  assets.registerTexture(cartTex);

  const metalMat = new THREE.MeshStandardMaterial({
    map: cartTex,
    roughness: 0.72,
    metalness: 0.25,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.6,
    roughness: 0.45,
  });
  const woodTopMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a24,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.6,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    transmission: 0.68,
    thickness: 0.08,
    transparent: true,
    opacity: 0.85,
  });

  const body = new THREE.Mesh(makeBeveledGeo(1.06, 0.86, 0.66, 0.025, 0.015), metalMat);
  body.position.y = 0.64;
  body.castShadow = true;
  const counter = new THREE.Mesh(makeBeveledGeo(1.14, 0.06, 0.74, 0.02, 0.01), woodTopMat);
  counter.position.y = 1.09;
  g.add(body, counter);

  // Push handle
  const pushBar = new THREE.Mesh(
    makeTube(
      [
        new THREE.Vector3(0.53, 0.96, -0.24),
        new THREE.Vector3(0.76, 1.04, -0.24),
        new THREE.Vector3(0.76, 1.04, 0.24),
        new THREE.Vector3(0.53, 0.96, 0.24),
      ],
      0.02,
      16,
      8
    ),
    frameMat
  );
  g.add(pushBar);

  // Spoked wheels
  for (const wx of [-0.36, 0.36]) {
    for (const wz of [-0.34, 0.34]) {
      const wheel = new THREE.Mesh(
        makeLathe([[0.15, -0.025], [0.16, 0], [0.15, 0.025]], 16),
        frameMat
      );
      wheel.rotation.x = Math.PI * 0.5;
      wheel.position.set(wx, 0.16, wz);
      g.add(wheel);
    }
  }

  // Glass jars of iced tea & snacks on counter
  const liquidColors = [0xd97706, 0xb45309, 0xf59e0b, 0x92400e];
  [-0.36, -0.12, 0.12, 0.36].forEach((jx, idx) => {
    const jar = new THREE.Mesh(
      makeLathe([[0.068, 0], [0.075, 0.04], [0.075, 0.24], [0.055, 0.28]], 12),
      glassMat
    );
    jar.position.set(jx, 1.12, (idx % 2) * 0.14 - 0.07);
    const fill = new THREE.Mesh(
      makeLathe([[0.058, 0.02], [0.06, 0.19], [0.052, 0.2]], 10),
      new THREE.MeshStandardMaterial({ color: liquidColors[idx], roughness: 0.45 })
    );
    fill.position.copy(jar.position);
    const lid = new THREE.Mesh(makeLathe([[0.056, 0], [0.056, 0.025]], 12), frameMat);
    lid.position.set(jar.position.x, jar.position.y + 0.275, jar.position.z);
    g.add(jar, fill, lid);
  });

  // Blue-and-white striped umbrella
  const umbPole = new THREE.Mesh(makeLathe([[0.018, 0], [0.016, 1.35]], 10), frameMat);
  umbPole.position.set(0, 1.09, 0);
  const umbTex = createCanvasTex(256, 256, maxAnisotropy, (ctx) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.arc(128, 128, 140, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }
  });
  assets.registerTexture(umbTex);
  const canopy = new THREE.Mesh(
    makeLathe([[0.02, 0.34], [0.42, 0.24], [0.82, 0.08], [0.95, 0.0]], 8),
    new THREE.MeshStandardMaterial({ map: umbTex, roughness: 0.72, side: THREE.DoubleSide })
  );
  canopy.position.set(0, 2.12, 0);
  canopy.castShadow = true;
  g.add(umbPole, canopy);

  return g;
}

/**
 * Image 3 Row 2 Middle: BÁNH MÌ Stall + Glass Case + Red Plastic Table & Stools.
 */
export function buildBanhMiStall(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_banh_mi_stall';

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.68,
  });
  const redPlasticMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.38,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    transparent: true,
    opacity: 0.45,
  });
  const breadMat = new THREE.MeshStandardMaterial({
    color: 0xd99b43,
    roughness: 0.78,
  });

  // Base counter + 4 corner posts + red roof awning
  const counter = new THREE.Mesh(makeBeveledGeo(1.56, 0.88, 0.78, 0.03, 0.015), woodMat);
  counter.position.y = 0.44;
  counter.castShadow = true;
  g.add(counter);

  for (const px of [-0.72, 0.72]) {
    for (const pz of [-0.34, 0.34]) {
      const post = new THREE.Mesh(makeBeveledGeo(0.06, 1.38, 0.06, 0.01, 0.005), woodMat);
      post.position.set(px, 1.56, pz);
      g.add(post);
    }
  }

  const roof = new THREE.Mesh(
    makeBeveledGeo(1.76, 0.08, 1.15, 0.02, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 })
  );
  roof.position.set(0, 2.24, 0.06);
  roof.rotation.x = 0.16;
  roof.castShadow = true;
  g.add(roof);

  // "BÁNH MÌ" Red Banner
  const bannerTex = createCanvasTex(384, 144, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 384, 144);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BÁNH MÌ', 192, 74);
  });
  assets.registerTexture(bannerTex);
  const banner = new THREE.Mesh(
    makeBeveledGeo(1.48, 0.38, 0.04, 0.01, 0.005),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.58 })
  );
  banner.position.set(0, 1.92, 0.39);
  g.add(banner);

  // Glass display case with 2 tiers of sculpted baguettes
  const cabinet = new THREE.Mesh(makeBeveledGeo(1.32, 0.62, 0.56, 0.015, 0.008), glassMat);
  cabinet.position.set(0, 1.2, 0.04);
  g.add(cabinet);
  for (let i = 0; i < 6; i++) {
    const loaf = new THREE.Mesh(
      makeLathe([[0.015, -0.14], [0.055, -0.07], [0.055, 0.07], [0.015, 0.14]], 10),
      breadMat
    );
    loaf.rotation.z = Math.PI * 0.45;
    loaf.position.set(-0.46 + i * 0.18, 1.05 + (i % 2) * 0.24, 0.04);
    g.add(loaf);
  }

  // Companion red plastic low table + 2 red plastic stools in front
  const tableTop = new THREE.Mesh(makeBeveledGeo(0.76, 0.06, 0.52, 0.03, 0.012), redPlasticMat);
  tableTop.position.set(0, 0.46, 0.92);
  g.add(tableTop);
  for (const lx of [-0.32, 0.32]) {
    for (const lz of [0.7, 1.14]) {
      const leg = new THREE.Mesh(makeBeveledGeo(0.055, 0.46, 0.055, 0.012, 0.006), redPlasticMat);
      leg.position.set(lx, 0.23, lz);
      g.add(leg);
    }
  }
  for (const sx of [-0.62, 0.62]) {
    const stool = buildRedPlasticStool(assets);
    stool.position.set(sx, 0, 0.92);
    g.add(stool);
  }

  return g;
}

export function buildRedPlasticStool(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const mat = assets.getOrCreateMaterial('vn_red_plastic_stool', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36 });
    m.userData.shared = true;
    return m;
  });
  const top = new THREE.Mesh(makeBeveledGeo(0.32, 0.045, 0.32, 0.04, 0.012), mat);
  top.position.y = 0.36;
  g.add(top);
  for (const lx of [-0.11, 0.11]) {
    for (const lz of [-0.11, 0.11]) {
      const leg = new THREE.Mesh(makeBeveledGeo(0.048, 0.36, 0.048, 0.012, 0.006), mat);
      leg.position.set(lx * 1.08, 0.18, lz * 1.08);
      leg.rotation.z = -Math.sign(lx) * 0.08;
      leg.rotation.x = Math.sign(lz) * 0.08;
      g.add(leg);
    }
  }
  return g;
}

/**
 * Image 3 Row 2 Right: Striped-Awning Fruit Market Stall with Woven Baskets & Hanging Bananas.
 */
export function buildFruitMarketStall(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_fruit_stall';

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.72,
  });
  const basketMat = new THREE.MeshStandardMaterial({
    color: 0xb68b52,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.84,
  });
  const awningTex = createCanvasTex(256, 128, maxAnisotropy, (ctx) => {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#f1f5f9';
      ctx.fillRect((i * 256) / 12, 0, 256 / 12 + 1, 128);
    }
  });
  assets.registerTexture(awningTex);

  for (const px of [-0.92, 0.92]) {
    for (const pz of [-0.46, 0.46]) {
      const post = new THREE.Mesh(makeBeveledGeo(0.07, 2.25, 0.07, 0.012, 0.006), woodMat);
      post.position.set(px, 1.12, pz);
      g.add(post);
    }
  }

  const awning = new THREE.Mesh(
    makeBeveledGeo(2.15, 0.07, 1.38, 0.02, 0.01),
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 })
  );
  awning.position.set(0, 2.22, 0.08);
  awning.rotation.x = 0.24;
  awning.castShadow = true;
  g.add(awning);

  const fruitPalette = [0x15803d, 0xfacc15, 0xf97316, 0xdc2626];
  const shelfHeights = [0.42, 0.92];
  shelfHeights.forEach((sy, si) => {
    const plank = new THREE.Mesh(makeBeveledGeo(1.88, 0.06, 0.88, 0.02, 0.01), woodMat);
    plank.position.set(0, sy, 0);
    g.add(plank);
    for (let b = -1; b <= 1; b++) {
      const basket = new THREE.Mesh(
        makeLathe([[0.15, 0], [0.22, 0.14], [0.2, 0.16]], 12),
        basketMat
      );
      basket.position.set(b * 0.56, sy + 0.03, 0.05);
      g.add(basket);
      const col = fruitPalette[(b + 1 + si) % fruitPalette.length];
      const fMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.52 });
      for (let f = 0; f < 4; f++) {
        const fruit = new THREE.Mesh(
          makeLathe([[0.01, -0.055], [0.058, 0], [0.01, 0.055]], 10),
          fMat
        );
        const ang = (f / 4) * Math.PI * 2;
        fruit.position.set(
          b * 0.56 + Math.cos(ang) * 0.07,
          sy + 0.15,
          0.05 + Math.sin(ang) * 0.07
        );
        g.add(fruit);
      }
    }
  });

  // Hanging curved yellow banana clusters along top beam
  const bananaMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.62 });
  for (const bx of [-0.62, 0.0, 0.62]) {
    const bunch = new THREE.Mesh(
      makeTube(
        [
          new THREE.Vector3(bx - 0.05, 1.98, 0.42),
          new THREE.Vector3(bx, 1.82, 0.46),
          new THREE.Vector3(bx + 0.05, 1.72, 0.4),
        ],
        0.04,
        8,
        7
      ),
      bananaMat
    );
    g.add(bunch);
  }

  return g;
}

/**
 * Image 3 Row 2 Right: Blooming Yellow Cúc Mâm Xôi Chrysanthemum in Terracotta Pot.
 */
export function buildCucMamXoiPot(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_cuc_mam_xoi';

  const potMat = new THREE.MeshStandardMaterial({ color: 0x9b4628, roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.78 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.15,
    roughness: 0.55,
  });

  const pot = new THREE.Mesh(
    makeLathe([[0.18, 0], [0.24, 0.24], [0.26, 0.34], [0.22, 0.36]], 14),
    potMat
  );
  pot.castShadow = true;
  g.add(pot);

  const mound = new THREE.Mesh(
    makeLathe([[0.04, 0.28], [0.32, 0.4], [0.34, 0.56], [0.24, 0.68], [0.02, 0.74]], 14),
    leafMat
  );
  g.add(mound);

  const headGeo = assets.getOrCreateGeometry('vn_cuc_head_geo', () => {
    const geo = makeLathe([[0.02, -0.02], [0.055, 0.015], [0.042, 0.04], [0.01, 0.05]], 10);
    geo.userData.shared = true;
    return geo;
  });

  for (let i = 0; i < 18; i++) {
    const ring = i < 10 ? 0.24 : i < 16 ? 0.14 : 0.05;
    const ang = (i * 2.399) % (Math.PI * 2);
    const fl = new THREE.Mesh(headGeo, petalMat);
    fl.position.set(
      Math.cos(ang) * ring,
      i < 10 ? 0.52 + (i % 2) * 0.08 : i < 16 ? 0.66 : 0.74,
      Math.sin(ang) * ring
    );
    fl.rotation.set(Math.sin(ang) * 0.4, ang, Math.cos(ang) * 0.4);
    g.add(fl);
  }

  return g;
}

/**
 * Image 3 Bottom Center: "Chúc Mừng Năm Mới" & "Vạn Sự Như Ý" Crimson Silk Câu Đối Scrolls.
 */
export function buildCauDoiPair(
  assets: AssetManager,
  maxAnisotropy: number
): { leftScroll: THREE.Group; rightScroll: THREE.Group } {
  const buildOne = (lines: string[]) => {
    const g = new THREE.Group();
    const tex = createCanvasTex(256, 768, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, 256, 768);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 12;
      ctx.strokeRect(14, 14, 228, 740);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, 208, 720);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'italic bold 62px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const step = 640 / Math.max(1, lines.length);
      lines.forEach((word, i) => {
        ctx.fillText(word, 128, 105 + i * step);
      });
    });
    assets.registerTexture(tex);

    const silk = new THREE.Mesh(
      makeBeveledGeo(0.36, 1.18, 0.018, 0.01, 0.004),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })
    );
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 });
    for (const ry of [-0.6, 0.6]) {
      const rod = new THREE.Mesh(makeLathe([[0.016, -0.22], [0.016, 0.22]], 10), woodMat);
      rod.rotation.z = Math.PI * 0.5;
      rod.position.y = ry;
      g.add(rod);
    }
    g.add(silk);
    return g;
  };

  return {
    leftScroll: buildOne(['Chúc', 'Mừng', 'Năm', 'Mới']),
    rightScroll: buildOne(['Vạn', 'Sự', 'Như', 'Ý']),
  };
}

/**
 * Image 3 Top-Right: Cast-Iron Lantern Pole with 4 Hanging Silk Lanterns.
 */
export function buildLanternPole(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_lantern_pole';

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.68,
    roughness: 0.38,
  });
  const silkMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.72,
    roughness: 0.26,
  });

  const post = new THREE.Mesh(
    makeLathe([[0.14, 0], [0.1, 0.28], [0.048, 0.4], [0.036, 3.65], [0.055, 3.78], [0.01, 3.92]], 12),
    ironMat
  );
  post.castShadow = true;
  g.add(post);

  const armY = [2.65, 3.25];
  armY.forEach((y, idx) => {
    const dir = idx % 2 === 0 ? -1 : 1;
    const arm = new THREE.Mesh(
      makeTube(
        [
          new THREE.Vector3(0, y, 0),
          new THREE.Vector3(dir * 0.48, y + 0.08, 0),
          new THREE.Vector3(dir * 0.82, y, 0),
        ],
        0.022,
        10,
        7
      ),
      ironMat
    );
    g.add(arm);

    const lantern = new THREE.Mesh(
      makeLathe([[0.06, -0.18], [0.18, -0.09], [0.2, 0], [0.18, 0.09], [0.06, 0.18]], 14),
      silkMat
    );
    lantern.position.set(dir * 0.78, y - 0.24, 0);
    const tassel = new THREE.Mesh(makeLathe([[0.03, -0.16], [0.01, 0]], 8), goldMat);
    tassel.position.set(dir * 0.78, y - 0.42, 0);
    g.add(lantern, tassel);
  });

  return g;
}

/**
 * Image 3 Row 3: Vietnamese Concrete Utility Pole (Cột Điện) with Meter Boxes & Coiled Cables.
 */
export function buildVietnamUtilityPole(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_utility_pole';

  const pbr = getRealisticPBRMaterials(assets, maxAnisotropy);
  const concreteMat = pbr.concreteAgedMat;
  const meterTex = createCanvasTex(192, 256, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 192, 256);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 176, 240);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(42, 52, 108, 62);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(62, 160, 68, 36);
  });
  assets.registerTexture(meterTex);
  const meterMat = new THREE.MeshStandardMaterial({ map: meterTex, roughness: 0.62 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.76 });

  const pole = new THREE.Mesh(
    makeLathe([[0.22, 0], [0.18, 0.25], [0.15, 2.8], [0.11, 5.8]], 12),
    concreteMat
  );
  pole.castShadow = true;
  g.add(pole);

  // Two electric meter boxes
  [1.75, 2.55].forEach((my, i) => {
    const box = new THREE.Mesh(makeBeveledGeo(0.32, 0.44, 0.22, 0.02, 0.01), meterMat);
    box.position.set(i === 0 ? 0.16 : -0.16, my, 0.14);
    g.add(box);
  });

  // Coiled black telecom cable loops
  for (let c = 0; c < 3; c++) {
    const loop = new THREE.Mesh(
      makeTube(
        [
          new THREE.Vector3(0.08, 4.45 + c * 0.06, 0.12),
          new THREE.Vector3(0.35, 4.32 + c * 0.06, 0.14),
          new THREE.Vector3(0.28, 3.95 + c * 0.06, 0.08),
          new THREE.Vector3(-0.08, 4.18 + c * 0.06, -0.05),
        ],
        0.016,
        14,
        6
      ),
      wireMat
    );
    g.add(loop);
  }

  // Steel crossarms + ceramic insulators at top
  const arm = new THREE.Mesh(makeBeveledGeo(1.15, 0.08, 0.08, 0.01, 0.005), pbr.wroughtIronMat);
  arm.position.set(0, 5.45, 0);
  g.add(arm);
  for (const ix of [-0.45, 0, 0.45]) {
    const ins = new THREE.Mesh(
      makeLathe([[0.032, 0], [0.022, 0.05], [0.036, 0.08], [0.018, 0.12]], 8),
      pbr.plasterSillMat
    );
    ins.position.set(ix, 5.49, 0);
    g.add(ins);
  }

  return g;
}

/**
 * Image 3 Row 3: Green "HÃY BỎ RÁC VÀO THÙNG" Wheelie Trash Bin.
 */
export function buildTrashBin(assets: AssetManager, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_trash_bin';

  const binTex = createCanvasTex(256, 320, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(128, 128, 42, 0, Math.PI * 2);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HÃY BỎ RÁC', 128, 210);
    ctx.fillText('VÀO THÙNG', 128, 236);
  });
  assets.registerTexture(binTex);

  const greenMat = new THREE.MeshStandardMaterial({ map: binTex, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  const body = new THREE.Mesh(makeBeveledGeo(0.56, 0.86, 0.56, 0.04, 0.02), greenMat);
  body.position.y = 0.46;
  body.castShadow = true;
  const lid = new THREE.Mesh(makeBeveledGeo(0.62, 0.1, 0.62, 0.04, 0.018), greenMat);
  lid.position.y = 0.92;
  g.add(body, lid);

  for (const wx of [-0.26, 0.26]) {
    const wheel = new THREE.Mesh(makeLathe([[0.09, -0.02], [0.09, 0.02]], 12), darkMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(wx, 0.09, -0.26);
    g.add(wheel);
  }
  return g;
}

/**
 * Image 3 Row 2 Right: Wooden Slatted Park Bench + Low Tea Table.
 */
export function buildWoodenBenchAndTable(
  assets: AssetManager,
  maxAnisotropy = 4
): {
  bench: THREE.Group;
  teaTable: THREE.Group;
} {
  const woodMat = getRealisticPBRMaterials(assets, maxAnisotropy).woodCarvedMat;

  const bench = new THREE.Group();
  const seat = new THREE.Mesh(makeBeveledGeo(1.48, 0.06, 0.46, 0.02, 0.008), woodMat);
  seat.position.y = 0.44;
  const back = new THREE.Mesh(makeBeveledGeo(1.48, 0.42, 0.06, 0.02, 0.008), woodMat);
  back.position.set(0, 0.74, -0.22);
  back.rotation.x = -0.14;
  bench.add(seat, back);
  for (const lx of [-0.62, 0.62]) {
    for (const lz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(makeBeveledGeo(0.06, 0.44, 0.06, 0.01, 0.005), woodMat);
      leg.position.set(lx, 0.22, lz);
      bench.add(leg);
    }
  }

  const teaTable = new THREE.Group();
  const top = new THREE.Mesh(makeBeveledGeo(0.86, 0.06, 0.58, 0.025, 0.01), woodMat);
  top.position.y = 0.42;
  teaTable.add(top);
  for (const lx of [-0.36, 0.36]) {
    for (const lz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(makeBeveledGeo(0.055, 0.42, 0.055, 0.01, 0.005), woodMat);
      leg.position.set(lx, 0.21, lz);
      teaTable.add(leg);
    }
  }

  return { bench, teaTable };
}

/**
 * Image 3 Row 3: Honda Wave Sculpted Underbone Motorbike (Red or Pearl White).
 */
export function buildHondaWave(assets: AssetManager, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_honda_wave';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.28,
    roughness: 0.28,
    clearcoat: 0.85,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.88,
    roughness: 0.22,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

  // Front & rear tires + alloy wheel centers
  [-0.64, 0.64].forEach((wz) => {
    const tire = new THREE.Mesh(
      makeLathe([[0.22, -0.04], [0.27, -0.03], [0.27, 0.03], [0.22, 0.04]], 18),
      tireMat
    );
    tire.rotation.z = Math.PI * 0.5;
    tire.position.set(0, 0.27, wz);
    const rim = new THREE.Mesh(makeLathe([[0.17, -0.025], [0.17, 0.025]], 12), chromeMat);
    rim.rotation.z = Math.PI * 0.5;
    rim.position.copy(tire.position);
    g.add(tire, rim);
  });

  // Sculpted leg-shield cowl & rear tail fairing
  const frontFairing = new THREE.Mesh(makeBeveledGeo(0.38, 0.56, 0.34, 0.08, 0.03), paintMat);
  frontFairing.position.set(0, 0.68, -0.44);
  frontFairing.rotation.x = 0.25;
  const fender = new THREE.Mesh(makeBeveledGeo(0.16, 0.18, 0.36, 0.05, 0.02), paintMat);
  fender.position.set(0, 0.48, -0.62);
  const rearBody = new THREE.Mesh(makeBeveledGeo(0.32, 0.28, 0.82, 0.07, 0.03), paintMat);
  rearBody.position.set(0, 0.64, 0.38);
  rearBody.rotation.x = -0.14;
  const seat = new THREE.Mesh(makeBeveledGeo(0.28, 0.12, 0.72, 0.05, 0.025), blackMat);
  seat.position.set(0, 0.78, 0.26);
  const handle = new THREE.Mesh(
    makeTube(
      [
        new THREE.Vector3(-0.34, 1.0, -0.34),
        new THREE.Vector3(0, 1.02, -0.42),
        new THREE.Vector3(0.34, 1.0, -0.34),
      ],
      0.024,
      10,
      7
    ),
    paintMat
  );
  const headlamp = new THREE.Mesh(
    makeBeveledGeo(0.16, 0.1, 0.08, 0.03, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.45 })
  );
  headlamp.position.set(0, 1.0, -0.48);
  const exhaust = new THREE.Mesh(
    makeTube(
      [
        new THREE.Vector3(0.14, 0.32, 0.0),
        new THREE.Vector3(0.16, 0.28, 0.45),
        new THREE.Vector3(0.16, 0.34, 0.75),
      ],
      0.034,
      10,
      8
    ),
    chromeMat
  );

  g.add(frontFairing, fender, rearBody, seat, handle, headlamp, exhaust);
  return g;
}

/**
 * Image 3 Row 3: Vintage Basket Bicycle.
 */
export function buildBasketBicycle(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_basket_bicycle';

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b444b, metalness: 0.55, roughness: 0.42 });
  const basketMat = new THREE.MeshStandardMaterial({
    color: 0x9c7a4c,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x6b3b22, roughness: 0.58 });

  [-0.56, 0.56].forEach((wz) => {
    const tire = new THREE.Mesh(
      makeLathe([[0.29, -0.02], [0.32, 0], [0.29, 0.02]], 20),
      tireMat
    );
    tire.rotation.z = Math.PI * 0.5;
    tire.position.set(0, 0.32, wz);
    g.add(tire);
  });

  const frame = new THREE.Mesh(
    makeTube(
      [
        new THREE.Vector3(0, 0.34, 0.56),
        new THREE.Vector3(0, 0.68, 0.22),
        new THREE.Vector3(0, 0.34, 0.05),
        new THREE.Vector3(0, 0.74, -0.36),
        new THREE.Vector3(0, 0.32, -0.56),
      ],
      0.018,
      20,
      7
    ),
    frameMat
  );
  const handlebar = new THREE.Mesh(
    makeTube(
      [
        new THREE.Vector3(-0.24, 0.96, -0.32),
        new THREE.Vector3(0, 0.95, -0.4),
        new THREE.Vector3(0.24, 0.96, -0.32),
      ],
      0.014,
      12,
      6
    ),
    frameMat
  );
  const basket = new THREE.Mesh(
    makeLathe([[0.12, 0], [0.16, 0.16], [0.15, 0.18]], 12),
    basketMat
  );
  basket.position.set(0, 0.72, -0.52);
  const saddle = new THREE.Mesh(makeBeveledGeo(0.14, 0.06, 0.24, 0.04, 0.015), saddleMat);
  saddle.position.set(0, 0.84, 0.22);

  g.add(frame, handlebar, basket, saddle);
  return g;
}

/**
 * Image 3 Bottom-Right: Conical Nón Lá & Braided Bamboo Mẹt Tray.
 */
export function buildNonLaAndMet(assets: AssetManager): {
  nonLa: THREE.Mesh;
  metTray: THREE.Mesh;
} {
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xd9c293,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0x9f7443,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  const nonLa = new THREE.Mesh(
    makeLathe([[0.22, 0.0], [0.11, 0.12], [0.006, 0.23]], 18),
    leafMat
  );
  const metTray = new THREE.Mesh(
    makeLathe([[0.0, 0.0], [0.24, 0.01], [0.28, 0.07], [0.26, 0.075]], 18),
    bambooMat
  );
  return { nonLa, metTray };
}

/**
 * Image 3 Bottom-Left: Weathered Brick & Plaster Courtyard Wall + Wrought-Iron Pickets.
 */
export function buildBrickCourtyardWall(
  assets: AssetManager,
  maxAnisotropy: number,
  width = 4.0,
  opts?: { omitEndPillars?: boolean }
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_courtyard_brick_wall';

  const pbr = getRealisticPBRMaterials(assets, maxAnisotropy);
  const brickMat = pbr.brickAgedMat;
  const plasterMat = pbr.concreteAgedMat;
  const ironMat = pbr.wroughtIronMat;

  const lowerWall = new THREE.Mesh(makeBeveledGeo(width, 0.95, 0.24, 0.02, 0.015), brickMat);
  lowerWall.position.y = 0.475;
  lowerWall.castShadow = true;
  lowerWall.receiveShadow = true;
  const coping = new THREE.Mesh(makeBeveledGeo(width + 0.04, 0.1, 0.28, 0.02, 0.01), plasterMat);
  coping.position.y = 0.98;
  g.add(lowerWall, coping);

  if (!opts?.omitEndPillars) {
    for (const sx of [-width * 0.5, width * 0.5]) {
      const pillar = new THREE.Mesh(makeBeveledGeo(0.36, 1.72, 0.36, 0.02, 0.015), plasterMat);
      pillar.position.set(sx, 0.86, 0);
      const cap = new THREE.Mesh(makeBeveledGeo(0.42, 0.1, 0.42, 0.02, 0.012), plasterMat);
      cap.position.set(sx, 1.74, 0);
      g.add(pillar, cap);
    }
  }

  // Wrought iron fence top rail, mid rail + vertical spear bars above lower brick wall
  const topRail = new THREE.Mesh(makeBeveledGeo(width, 0.035, 0.04, 0.008, 0.004), ironMat);
  topRail.position.y = 1.62;
  const midRail = new THREE.Mesh(makeBeveledGeo(width, 0.028, 0.034, 0.006, 0.003), ironMat);
  midRail.position.y = 1.16;
  g.add(topRail, midRail);
  const count = Math.max(4, Math.floor(width / 0.24));
  for (let i = 1; i < count; i++) {
    const x = -width * 0.5 + (i / count) * width;
    const bar = new THREE.Mesh(makeBeveledGeo(0.024, 0.72, 0.024, 0.006, 0.003), ironMat);
    bar.position.set(x, 1.38, 0);
    g.add(bar);
  }

  return g;
}

/**
 * Dense Vietnamese Alley Houses (Nhà Trong Ngõ) matching reference alley photos:
 * weathered ochre & pale cream plaster, damp moss wainscot, green louvered shutters,
 * corrugated tin awnings, recessed teal/iron alley doors, outdoor AC units & overhead cables.
 */
export function buildAlleyNeighborhoodCluster(
  assets: AssetManager,
  maxAnisotropy: number,
  variant = 0
): THREE.Group {
  const g = new THREE.Group();
  g.name = `vn_alley_neighborhood_${variant}`;

  const ochreColors = [0xd4a95a, 0xc79d52, 0xd8b674];
  const creamColors = [0xc9c6bc, 0xbec4bc, 0xd4cfc4];
  const awningColors = [0x1f6b78, 0x3f6e5c, 0x264b73];

  const ochreWallTex = createCanvasTex(256, 256, maxAnisotropy, (ctx) => {
    const base = `#${ochreColors[variant % ochreColors.length].toString(16).padStart(6, '0')}`;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    // Damp moss & weathered stucco gradient along lower wall
    const grad = ctx.createLinearGradient(0, 175, 0, 256);
    grad.addColorStop(0, 'rgba(62, 66, 54, 0)');
    grad.addColorStop(1, 'rgba(54, 58, 45, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 175, 256, 81);
    ctx.fillStyle = 'rgba(72, 68, 56, 0.16)';
    for (let i = 0; i < 14; i++) {
      ctx.fillRect((i * 41) % 230, (i * 29) % 210, 18, 28);
    }
  });
  assets.registerTexture(ochreWallTex);

  const creamWallTex = createCanvasTex(256, 256, maxAnisotropy, (ctx) => {
    const base = `#${creamColors[variant % creamColors.length].toString(16).padStart(6, '0')}`;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    const grad = ctx.createLinearGradient(0, 182, 0, 256);
    grad.addColorStop(0, 'rgba(56, 62, 52, 0)');
    grad.addColorStop(1, 'rgba(52, 56, 48, 0.68)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 182, 256, 74);
  });
  assets.registerTexture(creamWallTex);

  const pbr = getRealisticPBRMaterials(assets, maxAnisotropy);
  const ochreMat = new THREE.MeshStandardMaterial({
    map: ochreWallTex,
    normalMap: pbr.plasterOchreMat.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.91,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    map: creamWallTex,
    normalMap: pbr.plasterCreamMat.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.9,
  });
  const trimMat = pbr.plasterSillMat;
  const shutterMat = pbr.shutterGreenMat;
  const tealDoorMat = new THREE.MeshStandardMaterial({
    color: 0x165e6d,
    normalMap: assets.textures.metalBrushedNormal,
    metalness: 0.35,
    roughness: 0.58,
  });
  const darkMetalMat = pbr.wroughtIronMat;
  const tinAwningMat = new THREE.MeshStandardMaterial({
    color: awningColors[variant % awningColors.length],
    normalMap: pbr.corrugatedTinBlueMat.normalMap,
    metalness: 0.4,
    roughness: 0.56,
  });
  const tileRoofMat = pbr.roofTileMat;
  const acMat = new THREE.MeshStandardMaterial({
    color: 0xd9dad5,
    roughness: 0.55,
    metalness: 0.18,
  });
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x14171c,
    roughness: 0.72,
  });

  // Wavy corrugated tin canopy profile using ExtrudeGeometry (zero primitive Plane/Box)
  const buildCorrugatedAwning = (width: number, slopeLen: number) => {
    const shape = new THREE.Shape();
    const waves = Math.max(6, Math.round(width * 3.5));
    const step = width / waves;
    shape.moveTo(-width * 0.5, 0);
    for (let i = 0; i <= waves; i++) {
      const wx = -width * 0.5 + i * step;
      const wy = Math.sin(i * Math.PI) * 0.022;
      shape.lineTo(wx, wy);
    }
    for (let i = waves; i >= 0; i--) {
      const wx = -width * 0.5 + i * step;
      const wy = Math.sin(i * Math.PI) * 0.022 - 0.026;
      shape.lineTo(wx, wy);
    }
    shape.closePath();
    const geo = ensureUv2(
      new THREE.ExtrudeGeometry(shape, {
        depth: slopeLen,
        bevelEnabled: false,
      })
    );
    geo.center();
    return new THREE.Mesh(geo, tinAwningMat);
  };

  // Sub-groups separate left/right alley houses by a clean ~1.35m walkway gap (zero clipping)
  const alleyLeftGrp = new THREE.Group();
  alleyLeftGrp.position.x = -0.6;
  const alleyRightGrp = new THREE.Group();
  alleyRightGrp.position.x = 0.6;
  g.add(alleyLeftGrp, alleyRightGrp);

  // Left House (2.5-story ochre concrete alley facade)
  const h1 = 6.2 + (variant % 2) * 0.9;
  const leftHouse = new THREE.Mesh(makeBeveledGeo(4.3, h1, 4.1, 0.05, 0.025), ochreMat);
  leftHouse.position.set(-2.2, h1 * 0.5, 0);
  leftHouse.castShadow = false;
  leftHouse.receiveShadow = true;
  const leftDampBase = new THREE.Mesh(makeBeveledGeo(4.36, 0.72, 4.16, 0.03, 0.015), trimMat);
  leftDampBase.position.set(-2.2, 0.36, 0);
  const leftParapet = new THREE.Mesh(makeBeveledGeo(4.48, 0.24, 4.28, 0.03, 0.015), trimMat);
  leftParapet.position.set(-2.2, h1 + 0.1, 0);
  alleyLeftGrp.add(leftHouse, leftDampBase, leftParapet);

  // Louvered green shutters + security bars on Left House
  const frameGeo = makeBeveledGeo(0.92, 1.38, 0.1, 0.02, 0.01);
  const shutterLeafGeo = makeBeveledGeo(0.4, 1.24, 0.06, 0.015, 0.008);
  for (const wy of [1.85, 4.35]) {
    for (const wx of [-3.1, -1.3]) {
      const frame = new THREE.Mesh(frameGeo, trimMat);
      frame.position.set(wx, wy, 2.04);
      const shutterL = new THREE.Mesh(shutterLeafGeo, shutterMat);
      shutterL.position.set(wx - 0.24, wy, 2.09);
      shutterL.rotation.y = -0.22;
      const shutterR = new THREE.Mesh(shutterLeafGeo, shutterMat);
      shutterR.position.set(wx + 0.24, wy, 2.09);
      shutterR.rotation.y = 0.22;
      alleyLeftGrp.add(frame, shutterL, shutterR);
    }
  }

  // Balcony & planter box on Left House second floor
  const balconySlab = new THREE.Mesh(makeBeveledGeo(2.8, 0.16, 0.75, 0.03, 0.015), trimMat);
  balconySlab.position.set(-2.2, 3.22, 2.38);
  const balconyRail = new THREE.Mesh(makeBeveledGeo(2.8, 0.07, 0.07, 0.015, 0.008), darkMetalMat);
  balconyRail.position.set(-2.2, 4.04, 2.7);
  alleyLeftGrp.add(balconySlab, balconyRail);
  const picketGeo = makeBeveledGeo(0.03, 0.78, 0.03, 0.006, 0.003);
  for (let bx = -3.45; bx <= -0.95; bx += 0.25) {
    const picket = new THREE.Mesh(picketGeo, darkMetalMat);
    picket.position.set(bx, 3.64, 2.7);
    alleyLeftGrp.add(picket);
  }

  // Outdoor AC condenser unit + wall brackets + copper/insulated piping
  const acBox = new THREE.Mesh(makeBeveledGeo(0.76, 0.54, 0.3, 0.02, 0.01), acMat);
  acBox.position.set(-0.55, 3.72, 2.2);
  const acFan = new THREE.Mesh(makeLathe([[0.18, -0.02], [0.18, 0.02]], 14), darkMetalMat);
  acFan.rotation.x = Math.PI * 0.5;
  acFan.position.set(-0.68, 3.72, 2.35);
  const acPipe = new THREE.Mesh(
    makeTube(
      [
        new THREE.Vector3(-0.22, 3.6, 2.22),
        new THREE.Vector3(-0.1, 3.35, 2.15),
        new THREE.Vector3(-0.1, 2.7, 2.1),
      ],
      0.024,
      10,
      7
    ),
    wireMat
  );
  alleyLeftGrp.add(acBox, acFan, acPipe);

  // Right House (Lower weathered cream alley house with corrugated tin awning & teal steel door)
  const h2 = 4.9 + ((variant + 1) % 2) * 0.65;
  const rightHouse = new THREE.Mesh(makeBeveledGeo(4.1, h2, 3.9, 0.05, 0.025), creamMat);
  rightHouse.position.set(2.15, h2 * 0.5, -0.1);
  rightHouse.castShadow = false;
  rightHouse.receiveShadow = true;
  const rightDampBase = new THREE.Mesh(makeBeveledGeo(4.16, 0.68, 3.96, 0.03, 0.015), trimMat);
  rightDampBase.position.set(2.15, 0.34, -0.1);

  const pitchedRoofShape = new THREE.Shape();
  pitchedRoofShape.moveTo(-2.15, 0);
  pitchedRoofShape.lineTo(0, 1.05);
  pitchedRoofShape.lineTo(2.15, 0);
  pitchedRoofShape.closePath();
  const rRoofGeo = ensureUv2(
    new THREE.ExtrudeGeometry(pitchedRoofShape, {
      depth: 4.3,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 2,
    })
  );
  rRoofGeo.center();
  rRoofGeo.rotateY(Math.PI * 0.5);
  const rightRoof = new THREE.Mesh(rRoofGeo, tileRoofMat);
  rightRoof.position.set(2.15, h2 + 0.48, -0.1);
  alleyRightGrp.add(rightHouse, rightDampBase, rightRoof);

  // Recessed teal steel alley door + corrugated tin overhang awning
  const doorFrame = new THREE.Mesh(makeBeveledGeo(1.42, 2.28, 0.14, 0.02, 0.01), trimMat);
  doorFrame.position.set(1.85, 1.14, 1.84);
  const doorLeafL = new THREE.Mesh(makeBeveledGeo(0.64, 2.16, 0.06, 0.015, 0.008), tealDoorMat);
  doorLeafL.position.set(1.52, 1.08, 1.88);
  const doorLeafR = new THREE.Mesh(makeBeveledGeo(0.64, 2.16, 0.06, 0.015, 0.008), tealDoorMat);
  doorLeafR.position.set(2.18, 1.08, 1.88);
  alleyRightGrp.add(doorFrame, doorLeafL, doorLeafR);

  const alleyAwning = buildCorrugatedAwning(3.85, 1.28);
  alleyAwning.position.set(2.15, 2.68, 2.42);
  alleyAwning.rotation.x = 0.28;
  alleyRightGrp.add(alleyAwning);

  // Upper louvered window on Right House
  const upperWin = new THREE.Mesh(makeBeveledGeo(0.95, 1.15, 0.1, 0.02, 0.01), shutterMat);
  upperWin.position.set(2.35, 3.78, 1.84);
  alleyRightGrp.add(upperWin);

  // Tangled overhead alley wires draped cleanly between the two houses across the narrow gap
  for (let w = 0; w < 3; w++) {
    const wire = new THREE.Mesh(
      makeTube(
        [
          new THREE.Vector3(-4.5, 4.75 + w * 0.14, 2.22),
          new THREE.Vector3(-1.4, 4.25 + w * 0.12, 2.38),
          new THREE.Vector3(1.5, 4.35 + w * 0.1, 2.26),
          new THREE.Vector3(4.5, 4.6 + w * 0.12, 2.12),
        ],
        0.014,
        14,
        5
      ),
      wireMat
    );
    g.add(wire);
  }

  // Potted alley greenery sitting against each house's damp stucco plinth (zero basic primitives)
  const potMat = new THREE.MeshStandardMaterial({ color: 0x8f4e32, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a36, roughness: 0.8 });
  const potGeo = makeLathe([[0.15, 0], [0.21, 0.24], [0.23, 0.3], [0.19, 0.32]], 10);
  const bushGeo = makeLathe([[0.05, 0.26], [0.28, 0.42], [0.24, 0.68], [0.1, 0.82], [0.01, 0.88]], 10);
  for (const [parent, px] of [
    [alleyLeftGrp, -3.4],
    [alleyLeftGrp, -1.1],
    [alleyRightGrp, 3.55],
  ] as [THREE.Group, number][]) {
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.position.set(px, 0, 2.38);
    const bush = new THREE.Mesh(bushGeo, leafMat);
    bush.position.set(px, 0, 2.38);
    parent.add(pot, bush);
  }

  return g;
}
