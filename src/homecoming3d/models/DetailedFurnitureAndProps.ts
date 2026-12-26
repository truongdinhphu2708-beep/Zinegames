import * as THREE from 'three';
import { AssetManager, ensureUv2 } from '../../game3d/assets/AssetManager';
import { getRealisticPBRMaterials } from './RealisticPBRMaterials';

/**
 * Helper to create a beveled rounded prism via ExtrudeGeometry (zero primitive geometry).
 */
export function makeBeveledGeo(
  w: number,
  h: number,
  d: number,
  radius = 0.03,
  bevel = 0.014
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const hw = Math.max(0.01, w * 0.5 - bevel);
  const hh = Math.max(0.01, h * 0.5 - bevel);
  const r = Math.min(radius, hw * 0.85, hh * 0.85);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  g.center();
  return ensureUv2(g);
}

/**
 * Procedural subdivided BufferGeometry surface sheet with exact [0,1] UVs in XY plane.
 */
export function makeProceduralSurfaceGeo(
  w: number,
  h: number,
  segX = 4,
  segY = 4
): THREE.BufferGeometry {
  const cols = Math.max(1, segX);
  const rows = Math.max(1, segY);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const py = (v - 0.5) * h;
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const px = (u - 0.5) * w;
      positions.push(px, py, 0);
      normals.push(0, 0, 1);
      uvs.push(u, v);
    }
  }
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const a = iy * (cols + 1) + ix;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return ensureUv2(geo);
}

/**
 * Closed TubeGeometry ring in XY plane (zero primitive TorusGeometry).
 */
export function makeRingTubeGeo(
  majorRadius: number,
  tubeRadius: number,
  tubularSegments = 20,
  radialSegments = 8
): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * majorRadius, Math.sin(a) * majorRadius, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return ensureUv2(new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, true));
}

function makeLathe(pts: [number, number][], segs = 14): THREE.LatheGeometry {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segs
  );
  return ensureUv2(g);
}

function createStitchedLeatherTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6f2222';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle pebble grain
    for (let i = 0; i < 3600; i++) {
      const x = ((i * 73) % 512);
      const y = ((i * 139) % 512);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(30,6,6,0.22)' : 'rgba(156,64,64,0.16)';
      ctx.fillRect(x, y, 2, 2);
    }
    // Cream saddle stitching border
    ctx.strokeStyle = '#ead8b8';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(20, 20, 472, 472);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vintage Stitched Leather Suitcase (faithful to reference 1796897456701_37851786.jpg):
 * - Grained burgundy leather shell with beveled rounded edges & cream seam stitching
 * - Hinged top lid pivot, curved stitched leather grip handle on brass D-rings
 * - Twin dark leather straps with brass lock plates & keyholes
 * - Resting vintage leather travel notebook & brass pocket watch beside suitcase
 */
export function buildVintageLeatherSuitcase(
  assets: AssetManager,
  maxAnisotropy: number
): { root: THREE.Group; lidPivot: THREE.Group } {
  const root = new THREE.Group();
  root.name = 'vintage_leather_suitcase';

  const leatherTex = createStitchedLeatherTexture(maxAnisotropy);
  assets.registerTexture(leatherTex);

  const leatherMat = new THREE.MeshStandardMaterial({
    map: leatherTex,
    normalMap: assets.textures.leatherGrainNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.62,
  });
  const trimLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b1815,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.56,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a34e,
    metalness: 0.82,
    roughness: 0.28,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.4,
  });

  // Lower suitcase shell
  const lowerShell = new THREE.Mesh(makeBeveledGeo(0.76, 0.26, 0.48, 0.045, 0.02), leatherMat);
  lowerShell.position.y = 0.14;
  lowerShell.castShadow = true;
  lowerShell.receiveShadow = true;
  root.add(lowerShell);

  // Brass corner studs
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.22, 0.22]) {
      const cap = new THREE.Mesh(makeBeveledGeo(0.055, 0.055, 0.055, 0.012, 0.008), trimLeatherMat);
      cap.position.set(sx, 0.03, sz);
      root.add(cap);
    }
  }

  // Curved stitched front leather handle + brass brackets
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 0.14, 0.245),
    new THREE.Vector3(-0.07, 0.12, 0.305),
    new THREE.Vector3(0.07, 0.12, 0.305),
    new THREE.Vector3(0.12, 0.14, 0.245),
  ]);
  const handleMesh = new THREE.Mesh(
    ensureUv2(new THREE.TubeGeometry(handleCurve, 14, 0.018, 8, false)),
    trimLeatherMat
  );
  root.add(handleMesh);

  for (const hx of [-0.12, 0.12]) {
    const bracket = new THREE.Mesh(makeBeveledGeo(0.05, 0.038, 0.02, 0.008, 0.004), ironMat);
    bracket.position.set(hx, 0.145, 0.244);
    const rivet = new THREE.Mesh(makeBeveledGeo(0.014, 0.014, 0.024, 0.005, 0.003), brassMat);
    rivet.position.set(hx, 0.145, 0.248);
    root.add(bracket, rivet);
  }

  // Twin brass latch escutcheons with keyhole plates
  for (const lx of [-0.21, 0.21]) {
    const ovalPlate = new THREE.Mesh(makeBeveledGeo(0.082, 0.048, 0.016, 0.02, 0.004), ironMat);
    ovalPlate.position.set(lx, 0.16, 0.244);
    const lockSlot = new THREE.Mesh(makeBeveledGeo(0.028, 0.036, 0.022, 0.004, 0.003), brassMat);
    lockSlot.position.set(lx, 0.16, 0.248);
    root.add(ovalPlate, lockSlot);
  }

  // Hinged top lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.26, -0.22);
  const lidShell = new THREE.Mesh(makeBeveledGeo(0.77, 0.11, 0.49, 0.045, 0.02), leatherMat);
  lidShell.position.set(0, 0.045, 0.22);
  lidShell.castShadow = true;
  lidPivot.add(lidShell);

  for (const lx of [-0.21, 0.21]) {
    const strapTongue = new THREE.Mesh(makeBeveledGeo(0.042, 0.11, 0.02, 0.008, 0.004), trimLeatherMat);
    strapTongue.position.set(lx, 0.01, 0.466);
    lidPivot.add(strapTongue);
  }
  root.add(lidPivot);

  // Small vintage leather journal, folded map, pocket watch, Rolleiflex camera & binoculars (1796897456701_37851786.jpg)
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 256;
  mapCanvas.height = 192;
  const mctx = mapCanvas.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#e6d7b9';
    mctx.fillRect(0, 0, 256, 192);
    mctx.strokeStyle = '#9a7b56';
    mctx.lineWidth = 2;
    mctx.strokeRect(8, 8, 240, 176);
    mctx.strokeStyle = '#b91c1c';
    mctx.lineWidth = 2.5;
    mctx.beginPath();
    mctx.moveTo(28, 150);
    mctx.quadraticCurveTo(118, 80, 224, 42);
    mctx.stroke();
    mctx.strokeStyle = '#475569';
    mctx.lineWidth = 1;
    for (let g = 32; g < 230; g += 36) {
      mctx.beginPath();
      mctx.moveTo(g, 12);
      mctx.lineTo(g, 180);
      mctx.stroke();
    }
  }
  const mapTex = new THREE.CanvasTexture(mapCanvas);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = Math.max(1, maxAnisotropy);
  assets.registerTexture(mapTex);

  const foldedMap = new THREE.Mesh(
    makeBeveledGeo(0.32, 0.012, 0.24, 0.006, 0.004),
    new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.85 })
  );
  foldedMap.position.set(0.47, 0.008, 0.14);
  foldedMap.rotation.y = 0.22;

  const journal = new THREE.Mesh(
    makeBeveledGeo(0.24, 0.036, 0.17, 0.008, 0.005),
    new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.72 })
  );
  journal.position.set(0.54, 0.026, -0.02);
  journal.rotation.y = -0.3;

  const watchBody = new THREE.Mesh(
    makeLathe(
      [
        [0.036, -0.008],
        [0.04, 0.0],
        [0.036, 0.008],
      ],
      16
    ),
    brassMat
  );
  watchBody.position.set(0.41, 0.02, 0.23);

  // Twin-lens Rolleiflex camera standing beside left edge of suitcase
  const camGroup = new THREE.Group();
  camGroup.position.set(-0.5, 0, 0.12);
  camGroup.rotation.y = 0.42;
  const camBody = new THREE.Mesh(makeBeveledGeo(0.095, 0.145, 0.095, 0.012, 0.006), ironMat);
  camBody.position.y = 0.075;
  const camHood = new THREE.Mesh(makeBeveledGeo(0.088, 0.032, 0.088, 0.008, 0.004), brassMat);
  camHood.position.y = 0.158;
  const lensGeo = makeLathe(
    [
      [0.022, 0],
      [0.024, 0.018],
      [0.018, 0.022],
      [0, 0.022],
    ],
    14
  );
  lensGeo.rotateX(Math.PI * 0.5);
  const lensTop = new THREE.Mesh(lensGeo, brassMat);
  lensTop.position.set(0, 0.105, 0.048);
  const lensBot = new THREE.Mesh(lensGeo, brassMat);
  lensBot.position.set(0, 0.052, 0.048);
  camGroup.add(camBody, camHood, lensTop, lensBot);

  // Vintage field binoculars resting beside suitcase
  const binocGroup = new THREE.Group();
  binocGroup.position.set(-0.46, 0.028, -0.14);
  binocGroup.rotation.y = -0.55;
  const binocBarrelGeo = makeLathe(
    [
      [0.024, -0.065],
      [0.022, -0.01],
      [0.018, 0.045],
      [0.016, 0.065],
    ],
    12
  );
  binocBarrelGeo.rotateX(Math.PI * 0.5);
  const barrelL = new THREE.Mesh(binocBarrelGeo, ironMat);
  barrelL.position.x = -0.028;
  const barrelR = new THREE.Mesh(binocBarrelGeo, ironMat);
  barrelR.position.x = 0.028;
  const binocBridge = new THREE.Mesh(makeBeveledGeo(0.068, 0.018, 0.028, 0.005, 0.003), brassMat);
  binocGroup.add(barrelL, barrelR, binocBridge);

  root.add(foldedMap, journal, watchBody, camGroup, binocGroup);

  return { root, lidPivot };
}

/**
 * Traditional Vietnamese Fluted Silk Lantern with golden brass caps & hanging tassel.
 */
export function buildDetailedTetLantern(assets: AssetManager, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const silkMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.75,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.42,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.65,
    roughness: 0.25,
  });

  const body = new THREE.Mesh(
    assets.getOrCreateGeometry('detailed_lantern_body', () => {
      const geo = makeLathe(
        [
          [0.08, -0.22],
          [0.19, -0.14],
          [0.24, -0.04],
          [0.24, 0.04],
          [0.19, 0.14],
          [0.08, 0.22],
        ],
        16
      );
      geo.userData.shared = true;
      return geo;
    }),
    silkMat
  );
  const topCap = new THREE.Mesh(makeLathe([[0.09, -0.025], [0.1, 0], [0.04, 0.035]], 12), goldMat);
  topCap.position.y = 0.22;
  const botCap = topCap.clone();
  botCap.rotation.x = Math.PI;
  botCap.position.y = -0.22;
  const tassel = new THREE.Mesh(
    makeLathe([[0.04, -0.18], [0.02, -0.06], [0.012, 0]], 10),
    silkMat
  );
  tassel.position.y = -0.24;
  g.add(body, topCap, botCap, tassel);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Carved Porcelain Vase Pot + Curved Gnarled Bonsai Trunk + 5-Petal Blossoms (Hoa Mai / Hoa Đào).
 */
export function buildDetailedTetBlossomPot(
  kind: 'mai' | 'dao',
  assets: AssetManager
): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.36,
    metalness: 0.15,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x4b2e1b,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.88,
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: kind === 'mai' ? 0xfacc15 : 0xf472b6,
    emissive: kind === 'mai' ? 0xca8a04 : 0xdb2777,
    emissiveIntensity: 0.24,
    roughness: 0.45,
  });

  // Sculpted scalloped porcelain pot with rim collar
  const pot = new THREE.Mesh(
    assets.getOrCreateGeometry('detailed_tet_pot', () => {
      const geo = makeLathe(
        [
          [0.24, 0.0],
          [0.29, 0.06],
          [0.42, 0.26],
          [0.4, 0.46],
          [0.46, 0.52],
          [0.42, 0.56],
          [0.34, 0.52],
        ],
        14
      );
      geo.userData.shared = true;
      return geo;
    }),
    potMat
  );
  pot.castShadow = true;
  g.add(pot);

  // Curved bonsai branches using TubeGeometry
  const branches: THREE.Vector3[][] = [
    [
      new THREE.Vector3(0, 0.46, 0),
      new THREE.Vector3(-0.12, 0.92, 0.08),
      new THREE.Vector3(0.06, 1.48, -0.05),
      new THREE.Vector3(0.18, 1.92, 0.08),
    ],
    [
      new THREE.Vector3(-0.08, 0.98, 0.05),
      new THREE.Vector3(-0.34, 1.28, 0.18),
      new THREE.Vector3(-0.48, 1.56, 0.26),
    ],
    [
      new THREE.Vector3(0.02, 1.28, -0.02),
      new THREE.Vector3(0.34, 1.48, -0.18),
      new THREE.Vector3(0.5, 1.72, -0.22),
    ],
  ];

  // 5-petal blossom shape geometry
  const petalGeo = assets.getOrCreateGeometry('detailed_tet_blossom', () => {
    const s = new THREE.Shape();
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / 10;
      const ox = Math.cos(a0) * 0.095;
      const oy = Math.sin(a0) * 0.095;
      const ix = Math.cos(a1) * 0.038;
      const iy = Math.sin(a1) * 0.038;
      if (i === 0) s.moveTo(ox, oy);
      else s.lineTo(ox, oy);
      s.lineTo(ix, iy);
    }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.02,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 1,
    });
    geo.userData.shared = true;
    return geo;
  });

  branches.forEach((pts, bi) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      ensureUv2(new THREE.TubeGeometry(curve, 12, bi === 0 ? 0.055 : 0.034, 7, false)),
      barkMat
    );
    g.add(tube);

    // Place blossom sprigs along upper branch segments
    for (let k = 0.45; k <= 1.0; k += 0.18) {
      const p = curve.getPoint(Math.min(1, k));
      for (let j = 0; j < 2; j++) {
        const fl = new THREE.Mesh(petalGeo, flowerMat);
        fl.position.set(
          p.x + (j === 0 ? 0.08 : -0.07),
          p.y + (j === 0 ? 0.05 : -0.03),
          p.z + (bi % 2 === 0 ? 0.06 : -0.06)
        );
        fl.rotation.set((j + bi) * 0.6, k * 2.4, 0.5);
        g.add(fl);
      }
    }
  });

  return g;
}

/**
 * Helper to create a gently curved botanical leaf-cluster sheet (BufferGeometry, zero primitives).
 */
function makeCurvedLeafSheetGeo(width: number, height: number): THREE.BufferGeometry {
  const segX = 4;
  const segY = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const x = (u - 0.5) * width;
      const y = (v - 0.5) * height;
      const z =
        Math.sin(u * Math.PI) * 0.12 -
        Math.pow(Math.abs(u - 0.5) * 2, 2) * 0.08 +
        Math.sin(v * Math.PI) * 0.08;
      positions.push(x, y, z);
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
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureUv2(geo);
}

/**
 * Detailed Organic Courtyard / Roadside Tree (flared root buttresses, furrowed bark trunk,
 * forked primary/secondary limbs, and multi-plane crossed alpha leaf-cluster canopy).
 */
export function buildDetailedTree(assets: AssetManager, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pbr = getRealisticPBRMaterials(assets, 4);
  const trunkMat = pbr.barkMat;
  const leafLightMat = pbr.leafClusterMat;
  const leafDarkMat = pbr.leafClusterDarkMat;

  // Tapered trunk with root flare
  const trunk = new THREE.Mesh(
    assets.getOrCreateGeometry('dtree_trunk_real_geo', () => {
      const geo = makeLathe(
        [
          [0.34, 0.0],
          [0.24, 0.28],
          [0.19, 0.95],
          [0.165, 1.85],
          [0.13, 2.55],
          [0.075, 3.05],
        ],
        12
      );
      geo.userData.shared = true;
      return geo;
    }),
    trunkMat
  );
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Exposed surface root buttresses gripping ground naturally
  const rootGeo = assets.getOrCreateGeometry('dtree_root_geo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.34, 0),
      new THREE.Vector3(0.24, 0.12, 0.02),
      new THREE.Vector3(0.46, 0.02, -0.02),
    ]);
    const geo = ensureUv2(new THREE.TubeGeometry(curve, 6, 0.065, 6, false));
    geo.userData.shared = true;
    return geo;
  });
  for (let r = 0; r < 4; r++) {
    const rootMesh = new THREE.Mesh(rootGeo, trunkMat);
    rootMesh.rotation.y = (r / 4) * Math.PI * 2 + 0.4;
    g.add(rootMesh);
  }

  // Primary & secondary forked limbs
  const limbGeo = assets.getOrCreateGeometry('dtree_limb_real_geo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.05, 0),
      new THREE.Vector3(0.45, 2.55, 0.14),
      new THREE.Vector3(0.95, 3.02, 0.24),
      new THREE.Vector3(1.38, 3.35, 0.16),
    ]);
    const geo = ensureUv2(new THREE.TubeGeometry(curve, 10, 0.068, 7, false));
    geo.userData.shared = true;
    return geo;
  });

  const twigGeo = assets.getOrCreateGeometry('dtree_twig_real_geo', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.7, 2.8, 0.18),
      new THREE.Vector3(1.05, 3.15, -0.22),
      new THREE.Vector3(1.25, 3.45, -0.45),
    ]);
    const geo = ensureUv2(new THREE.TubeGeometry(curve, 6, 0.032, 5, false));
    geo.userData.shared = true;
    return geo;
  });

  const leafSheetGeo = assets.getOrCreateGeometry('dtree_leaf_sheet_geo', () => {
    const geo = makeCurvedLeafSheetGeo(1.42, 1.18);
    geo.userData.shared = true;
    return geo;
  });

  const addCanopyCluster = (cx: number, cy: number, cz: number, clScale: number, seedIdx: number) => {
    const mat = seedIdx % 2 === 0 ? leafLightMat : leafDarkMat;
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(leafSheetGeo, mat);
      card.position.set(cx, cy, cz);
      card.rotation.set(
        k === 2 ? Math.PI * 0.42 : 0.22 + k * 0.18,
        seedIdx * 0.8 + k * (Math.PI / 3),
        (k - 1) * 0.24
      );
      card.scale.setScalar(clScale);
      card.castShadow = true;
      g.add(card);
    }
  };

  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2 + 0.22;
    const limb = new THREE.Mesh(limbGeo, trunkMat);
    limb.rotation.y = ang;
    limb.castShadow = true;
    const twig = new THREE.Mesh(twigGeo, trunkMat);
    twig.rotation.y = ang + 0.15;
    g.add(limb, twig);

    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    addCanopyCluster(cosA * 1.12, 3.35 + (b % 2) * 0.28, sinA * 1.12, 0.92, b);
    addCanopyCluster(cosA * 0.65, 3.85 + (b % 2) * 0.2, sinA * 0.65, 0.82, b + 5);
  }
  addCanopyCluster(0, 4.35, 0, 1.05, 11);

  g.scale.setScalar(scale);
  return g;
}

function mergeSimpleBufferGeometries(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const posArr: number[] = [];
  const normArr: number[] = [];
  const uvArr: number[] = [];
  for (const part of geoms) {
    const nonIdx = part.index ? part.toNonIndexed() : part;
    const p = nonIdx.attributes.position;
    const n = nonIdx.attributes.normal;
    const u = nonIdx.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      posArr.push(p.getX(i), p.getY(i), p.getZ(i));
      normArr.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      uvArr.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    if (nonIdx !== part) nonIdx.dispose();
    part.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  return ensureUv2(merged);
}

/**
 * Returns shared merged geometries & exact PBR materials matching `buildDetailedTree`
 * (flared trunk + root buttresses + forked limbs + crossed curved alpha leaf-cluster canopy)
 * so large roads & forests can render identical player-house trees via 3 InstancedMeshes.
 */
export function buildInstancedDetailedTreeParts(
  assets: AssetManager,
  maxAnisotropy = 4
): {
  woodGeo: THREE.BufferGeometry;
  leafLightGeo: THREE.BufferGeometry;
  leafDarkGeo: THREE.BufferGeometry;
  woodMat: THREE.Material;
  leafLightMat: THREE.Material;
  leafDarkMat: THREE.Material;
} {
  const pbr = getRealisticPBRMaterials(assets, maxAnisotropy);
  const woodGeo = assets.getOrCreateGeometry('dtree_inst_wood_merged_v1', () => {
    const temp = buildDetailedTree(assets, 1);
    temp.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    temp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.material === pbr.barkMat) {
          const clone = m.geometry.clone();
          clone.applyMatrix4(m.matrixWorld);
          parts.push(clone);
        }
      }
    });
    const merged = mergeSimpleBufferGeometries(parts);
    merged.userData.shared = true;
    return merged;
  });

  const leafLightGeo = assets.getOrCreateGeometry('dtree_inst_leaf_light_merged_v1', () => {
    const temp = buildDetailedTree(assets, 1);
    temp.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    temp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.material === pbr.leafClusterMat) {
          const clone = m.geometry.clone();
          clone.applyMatrix4(m.matrixWorld);
          parts.push(clone);
        }
      }
    });
    const merged = mergeSimpleBufferGeometries(parts);
    merged.userData.shared = true;
    return merged;
  });

  const leafDarkGeo = assets.getOrCreateGeometry('dtree_inst_leaf_dark_merged_v1', () => {
    const temp = buildDetailedTree(assets, 1);
    temp.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    temp.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.material === pbr.leafClusterDarkMat) {
          const clone = m.geometry.clone();
          clone.applyMatrix4(m.matrixWorld);
          parts.push(clone);
        }
      }
    });
    const merged = mergeSimpleBufferGeometries(parts);
    merged.userData.shared = true;
    return merged;
  });

  return {
    woodGeo,
    leafLightGeo,
    leafDarkGeo,
    woodMat: pbr.barkMat,
    leafLightMat: pbr.leafClusterMat,
    leafDarkMat: pbr.leafClusterDarkMat,
  };
}

/**
 * Carved Wooden Bed with distinct corner posts, slatted headboard/footboard, recessed mattress & woven quilts.
 */
export function buildDetailedBed(assets: AssetManager): {
  root: THREE.Group;
  messyBlanket: THREE.Group;
  neatBlanket: THREE.Group;
} {
  const root = new THREE.Group();
  const pbr = getRealisticPBRMaterials(assets, 4);
  const woodMat = pbr.woodCarvedMat;
  const trimMat = pbr.woodTrimMat;
  const sheetMat = pbr.fabricLinenMat;
  const blanketMat = pbr.fabricIndigoMat;
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xe6decb,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.88,
  });

  // Raised side rails leaving authentic open space underneath bed (y = 0..0.24)
  for (const sz of [-0.73, 0.73]) {
    const sideRail = new THREE.Mesh(makeBeveledGeo(2.02, 0.14, 0.06, 0.015, 0.008), woodMat);
    sideRail.position.set(0, 0.31, sz);
    sideRail.castShadow = true;
    root.add(sideRail);
  }
  const slatBedBase = new THREE.Mesh(makeBeveledGeo(1.94, 0.04, 1.44, 0.015, 0.006), trimMat);
  slatBedBase.position.y = 0.35;
  root.add(slatBedBase);

  // Turned wooden bed posts at 4 corners
  const postGeo = makeLathe(
    [
      [0.045, 0],
      [0.048, 0.18],
      [0.036, 0.32],
      [0.044, 0.45],
      [0.04, 0.98],
      [0.052, 1.04],
      [0.018, 1.1],
    ],
    10
  );
  for (const px of [-1.01, 1.01]) {
    for (const pz of [-0.74, 0.74]) {
      const post = new THREE.Mesh(postGeo, trimMat);
      post.position.set(px, 0, pz);
      if (px > 0) post.scale.y = 0.56;
      post.castShadow = true;
      root.add(post);
    }
  }

  // Headboard & footboard panels + rails
  const headCap = new THREE.Mesh(makeBeveledGeo(0.08, 0.09, 1.54, 0.025, 0.01), trimMat);
  headCap.position.set(-1.01, 0.99, 0);
  const headPanel = new THREE.Mesh(makeBeveledGeo(0.05, 0.52, 1.42, 0.018, 0.008), woodMat);
  headPanel.position.set(-1.01, 0.68, 0);
  const footPanel = new THREE.Mesh(makeBeveledGeo(0.05, 0.28, 1.42, 0.015, 0.008), woodMat);
  footPanel.position.set(1.01, 0.42, 0);

  const mattress = new THREE.Mesh(makeBeveledGeo(1.92, 0.18, 1.4, 0.05, 0.02), sheetMat);
  mattress.position.y = 0.46;
  mattress.receiveShadow = true;

  for (const pz of [-0.34, 0.34]) {
    const pillow = new THREE.Mesh(makeBeveledGeo(0.4, 0.11, 0.58, 0.055, 0.024), pillowMat);
    pillow.position.set(-0.7, 0.6, pz);
    pillow.rotation.z = -0.1;
    root.add(pillow);
  }
  root.add(headCap, headPanel, footPanel, mattress);

  const messyBlanket = new THREE.Group();
  const mb1 = new THREE.Mesh(makeBeveledGeo(1.12, 0.09, 1.02, 0.055, 0.022), blanketMat);
  mb1.position.set(0.24, 0.58, 0.08);
  mb1.rotation.y = 0.22;
  messyBlanket.add(mb1);

  const neatBlanket = new THREE.Group();
  const nb1 = new THREE.Mesh(makeBeveledGeo(1.3, 0.065, 1.38, 0.035, 0.016), blanketMat);
  nb1.position.set(0.26, 0.575, 0);
  neatBlanket.add(nb1);
  neatBlanket.visible = false;

  root.add(messyBlanket, neatBlanket);
  return { root, messyBlanket, neatBlanket };
}

/**
 * Detailed Vietnamese Coffee Table + Porcelain Tea Set (Teapot with spout/handle + 4 cups + clutter).
 */
export function buildDetailedCoffeeTable(assets: AssetManager): {
  root: THREE.Group;
  clutterGroup: THREE.Group;
} {
  const root = new THREE.Group();
  const pbr = getRealisticPBRMaterials(assets, 4);
  const woodMat = pbr.woodCarvedMat;
  const trimMat = pbr.woodTrimMat;
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.26 });
  const redCeramicMat = new THREE.MeshStandardMaterial({ color: 0x7c231c, roughness: 0.34 });

  // Framed bevel top with recessed glass inlay + apron rails + turned legs
  const top = new THREE.Mesh(makeBeveledGeo(1.42, 0.065, 0.92, 0.035, 0.014), woodMat);
  top.position.y = 0.465;
  top.castShadow = true;
  top.receiveShadow = true;
  const apronF = new THREE.Mesh(makeBeveledGeo(1.24, 0.075, 0.04, 0.01, 0.005), trimMat);
  apronF.position.set(0, 0.4, 0.37);
  const apronB = apronF.clone();
  apronB.position.z = -0.37;
  const shelf = new THREE.Mesh(makeBeveledGeo(1.2, 0.035, 0.72, 0.025, 0.008), trimMat);
  shelf.position.y = 0.16;

  for (const lx of [-0.6, 0.6]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(
        makeLathe([[0.026, 0], [0.034, 0.18], [0.046, 0.43]], 12),
        trimMat
      );
      leg.position.set(lx, 0, lz);
      leg.castShadow = true;
      root.add(leg);
    }
  }
  root.add(top, apronF, apronB, shelf);

  const clutterGroup = new THREE.Group();
  clutterGroup.position.y = 0.498;
  const potBody = new THREE.Mesh(
    makeLathe([[0.05, 0], [0.085, 0.05], [0.075, 0.11], [0.038, 0.14], [0.046, 0.16]], 12),
    redCeramicMat
  );
  potBody.position.set(0.15, 0, 0.05);
  const spout = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.21, 0.06, 0.05),
        new THREE.Vector3(0.28, 0.1, 0.05),
      ]),
      8,
      0.012,
      6,
      false
    ),
    redCeramicMat
  );
  clutterGroup.add(potBody, spout);

  for (let c = 0; c < 4; c++) {
    const cup = new THREE.Mesh(
      makeLathe([[0.025, 0], [0.038, 0.055], [0.035, 0.065]], 10),
      porcelainMat
    );
    cup.position.set(-0.34 + c * 0.16, 0, (c % 2) * 0.15 - 0.08);
    clutterGroup.add(cup);
  }
  root.add(clutterGroup);
  return { root, clutterGroup };
}

/**
 * Carved Wooden Sofa with turned feet, carved backrest slats, and matte woven cushions.
 */
export function buildDetailedSofa(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const pbr = getRealisticPBRMaterials(assets, 4);
  const woodMat = pbr.woodCarvedMat;
  const trimMat = pbr.woodTrimMat;
  const cushionMat = pbr.fabricCrimsonMat;

  // Elevated seat frame on 4 turned wooden legs
  const seatFrame = new THREE.Mesh(makeBeveledGeo(0.9, 0.14, 2.22, 0.035, 0.014), woodMat);
  seatFrame.position.y = 0.24;
  seatFrame.castShadow = true;
  for (const lx of [-0.36, 0.36]) {
    for (const lz of [-0.98, 0.98]) {
      const leg = new THREE.Mesh(
        makeLathe([[0.035, 0], [0.045, 0.12], [0.052, 0.18]], 10),
        trimMat
      );
      leg.position.set(lx, 0, lz);
      g.add(leg);
    }
  }

  // Carved backrest frame + top crest rail
  const backCrest = new THREE.Mesh(makeBeveledGeo(0.11, 0.11, 2.26, 0.03, 0.014), trimMat);
  backCrest.position.set(0.39, 0.87, 0);
  for (let i = -2; i <= 2; i++) {
    const post = new THREE.Mesh(makeBeveledGeo(0.08, 0.62, 0.09, 0.02, 0.008), woodMat);
    post.position.set(0.39, 0.56, i * 0.52);
    g.add(post);
  }
  const backPanel = new THREE.Mesh(makeBeveledGeo(0.06, 0.52, 2.1, 0.02, 0.01), woodMat);
  backPanel.position.set(0.39, 0.56, 0);

  for (const az of [-1.05, 1.05]) {
    const armRail = new THREE.Mesh(makeBeveledGeo(0.88, 0.09, 0.13, 0.035, 0.014), trimMat);
    armRail.position.set(0, 0.56, az);
    const armFrontPost = new THREE.Mesh(makeBeveledGeo(0.09, 0.34, 0.11, 0.02, 0.008), woodMat);
    armFrontPost.position.set(-0.36, 0.39, az);
    const armPanel = new THREE.Mesh(makeBeveledGeo(0.76, 0.24, 0.06, 0.02, 0.008), woodMat);
    armPanel.position.set(0, 0.4, az);
    g.add(armRail, armFrontPost, armPanel);
  }
  for (let i = -1; i <= 1; i++) {
    const seatCush = new THREE.Mesh(makeBeveledGeo(0.76, 0.13, 0.64, 0.05, 0.022), cushionMat);
    seatCush.position.set(-0.04, 0.375, i * 0.66);
    seatCush.receiveShadow = true;
    const backCush = new THREE.Mesh(makeBeveledGeo(0.15, 0.42, 0.62, 0.05, 0.022), cushionMat);
    backCush.position.set(0.24, 0.61, i * 0.66);
    backCush.rotation.z = 0.14;
    g.add(seatCush, backCush);
  }
  g.add(seatFrame, backCrest, backPanel);
  return g;
}

/**
 * Carved Wooden Wardrobe with raised stiles, recessed paneled doors, plinth base, crown cornice & aged brass pulls.
 */
export function buildDetailedWardrobe(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const pbr = getRealisticPBRMaterials(assets, 4);
  const woodMat = pbr.woodCarvedMat;
  const trimMat = pbr.woodTrimMat;
  const brassMat = pbr.agedBrassMat;

  // Plinth base
  const plinth = new THREE.Mesh(makeBeveledGeo(0.74, 0.1, 1.44, 0.02, 0.01), trimMat);
  plinth.position.y = 0.05;
  const body = new THREE.Mesh(makeBeveledGeo(0.7, 1.98, 1.38, 0.025, 0.014), woodMat);
  body.position.y = 1.09;
  body.castShadow = true;
  body.receiveShadow = true;
  const crown = new THREE.Mesh(makeBeveledGeo(0.78, 0.1, 1.48, 0.02, 0.012), trimMat);
  crown.position.y = 2.13;

  for (const dz of [-0.34, 0.34]) {
    const doorFrame = new THREE.Mesh(makeBeveledGeo(0.036, 1.84, 0.64, 0.015, 0.008), trimMat);
    doorFrame.position.set(0.355, 1.08, dz);
    const doorInset = new THREE.Mesh(makeBeveledGeo(0.044, 1.66, 0.5, 0.016, 0.008), woodMat);
    doorInset.position.set(0.362, 1.08, dz);
    const handlePlate = new THREE.Mesh(makeBeveledGeo(0.016, 0.14, 0.032, 0.006, 0.003), brassMat);
    handlePlate.position.set(0.388, 1.08, dz > 0 ? 0.075 : -0.075);
    const handleKnob = new THREE.Mesh(makeLathe([[0.012, -0.035], [0.018, 0], [0.012, 0.035]], 10), brassMat);
    handleKnob.position.set(0.402, 1.08, dz > 0 ? 0.075 : -0.075);
    g.add(doorFrame, doorInset, handlePlate, handleKnob);
  }
  g.add(plinth, body, crown);
  return g;
}

/**
 * Traditional Vietnamese Ancestor Altar ("Án Gian Thờ") with carved apron, turned legs & aged brass censers.
 */
export function buildDetailedAltar(
  assets: AssetManager,
  _bannerTitle: string,
  _bannerSub: string,
  _maxAnisotropy: number
): THREE.Group {
  const g = new THREE.Group();
  const pbr = getRealisticPBRMaterials(assets, 4);
  const woodMat = pbr.woodDarkMat;
  const trimMat = pbr.woodTrimMat;
  const brassMat = pbr.agedBrassMat;

  const tableTop = new THREE.Mesh(makeBeveledGeo(1.88, 0.1, 0.72, 0.025, 0.012), trimMat);
  tableTop.position.y = 1.24;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  const topLip = new THREE.Mesh(makeBeveledGeo(1.94, 0.045, 0.76, 0.02, 0.008), woodMat);
  topLip.position.y = 1.3;
  const bodyPanel = new THREE.Mesh(makeBeveledGeo(1.72, 0.34, 0.62, 0.02, 0.01), woodMat);
  bodyPanel.position.y = 1.03;

  for (const lx of [-0.82, 0.82]) {
    for (const lz of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(makeBeveledGeo(0.11, 1.22, 0.11, 0.02, 0.01), trimMat);
      leg.position.set(lx, 0.61, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  // Brass Lư Hương (Incense Urn) & Candlesticks
  const urn = new THREE.Mesh(
    makeLathe([[0.08, 0], [0.13, 0.09], [0.11, 0.18], [0.13, 0.22], [0.09, 0.24]], 14),
    brassMat
  );
  urn.position.set(0, 1.32, 0.04);
  for (const cx of [-0.56, 0.56]) {
    const candle = new THREE.Mesh(
      makeLathe([[0.06, 0], [0.03, 0.12], [0.045, 0.22], [0.018, 0.32]], 10),
      brassMat
    );
    candle.position.set(cx, 1.32, 0.05);
    g.add(candle);
  }

  g.add(tableTop, topLip, bodyPanel, urn);
  return g;
}

/**
 * Carved Wooden Paneled Door with fixed molded jamb/lintel frame, multi-tiered bevel relief panels,
 * sculpted lotus/diamond carvings, brass barrel hinges, escutcheon keyhole lockset & curved lever handles.
 */
export function buildDetailedDoor(
  width: number,
  height: number,
  assets: AssetManager,
  latchSide: 'back' | 'front' | 'bedroom' = 'front'
): { root: THREE.Group; pivot: THREE.Group; latchBar: THREE.Mesh } {
  const root = new THREE.Group();
  root.name = `carved_door_${latchSide}`;
  const pbr = getRealisticPBRMaterials(assets, 4);
  const woodMat = pbr.woodCarvedMat;
  const carvedTrimMat = pbr.woodTrimMat;
  const inlayMat = pbr.woodTeakMat;
  const brassMat = pbr.agedBrassMat;
  const thresholdMat = pbr.concreteAgedMat;

  // 1. Fixed Carved Outer Frame (Side Jambs + Molded Cornice Lintel + Threshold Sill)
  const jambW = 0.085;
  const jambD = 0.28;
  for (const jx of [-jambW * 0.45, width + jambW * 0.45]) {
    const jamb = new THREE.Mesh(
      makeBeveledGeo(jambW, height + 0.06, jambD, 0.015, 0.008),
      carvedTrimMat
    );
    jamb.position.set(jx, height * 0.5 + 0.02, 0);
    jamb.castShadow = true;
    jamb.receiveShadow = true;

    // Inner molded door-stop casing overlapping inward so zero light gap appears around closed door
    const stopX = jx < width * 0.5 ? -0.024 : width + 0.024;
    const stopBead = new THREE.Mesh(
      makeBeveledGeo(0.056, height + 0.04, 0.31, 0.008, 0.004),
      woodMat
    );
    stopBead.position.set(stopX, height * 0.5 + 0.015, 0);
    root.add(jamb, stopBead);
  }

  const headLintel = new THREE.Mesh(
    makeBeveledGeo(width + jambW * 2.2, 0.11, jambD + 0.04, 0.02, 0.01),
    carvedTrimMat
  );
  headLintel.position.set(width * 0.5, height + 0.045, 0);
  headLintel.castShadow = true;
  const crownCornice = new THREE.Mesh(
    makeBeveledGeo(width + jambW * 2.7, 0.075, jambD + 0.1, 0.018, 0.01),
    inlayMat
  );
  crownCornice.position.set(width * 0.5, height + 0.115, 0);
  const sillPlate = new THREE.Mesh(
    makeBeveledGeo(width + jambW, 0.024, jambD - 0.04, 0.008, 0.004),
    thresholdMat
  );
  sillPlate.position.set(width * 0.5, 0.012, 0);
  root.add(headLintel, crownCornice, sillPlate);

  // 2. Articulated Swinging Door Leaf Pivot (hinged at x = 0)
  const pivot = new THREE.Group();
  root.add(pivot);

  const leafW = Math.max(0.45, width + 0.03);
  const leafH = Math.max(1.5, height + 0.03);

  // Main beveled hardwood slab (oversized slightly to seat tight inside stop beads with zero perimeter gap)
  const doorBody = new THREE.Mesh(
    makeBeveledGeo(leafW, leafH, 0.082, 0.018, 0.01),
    woodMat
  );
  doorBody.position.set(width * 0.5, height * 0.5 + 0.005, 0);
  doorBody.castShadow = true;
  doorBody.receiveShadow = true;
  pivot.add(doorBody);

  // Carved horizontal rail moldings separating upper & lower carved panels
  for (const ry of [0.1, leafH * 0.48, leafH - 0.08]) {
    const rail = new THREE.Mesh(
      makeBeveledGeo(leafW * 0.88, 0.095, 0.092, 0.012, 0.006),
      carvedTrimMat
    );
    rail.position.set(width * 0.5, ry, 0);
    pivot.add(rail);
  }

  // Carved diamond-medallion relief panels (both faces)
  const carveDiamondShape = new THREE.Shape();
  carveDiamondShape.moveTo(0, 0.11);
  carveDiamondShape.quadraticCurveTo(0.055, 0.045, 0.1, 0);
  carveDiamondShape.quadraticCurveTo(0.055, -0.045, 0, -0.11);
  carveDiamondShape.quadraticCurveTo(-0.055, -0.045, -0.1, 0);
  carveDiamondShape.quadraticCurveTo(-0.055, 0.045, 0, 0.11);
  carveDiamondShape.closePath();
  const medallionGeo = ensureUv2(
    new THREE.ExtrudeGeometry(carveDiamondShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    })
  );
  medallionGeo.center();

  const panelCenters = [leafH * 0.27, leafH * 0.73];
  panelCenters.forEach((py, idx) => {
    const pH = idx === 0 ? leafH * 0.31 : leafH * 0.35;
    const pW = leafW * 0.68;

    // Outer recessed carved bezel
    const outerFrame = new THREE.Mesh(
      makeBeveledGeo(pW + 0.06, pH + 0.06, 0.09, 0.015, 0.008),
      carvedTrimMat
    );
    outerFrame.position.set(width * 0.5, py, 0);

    // Inner raised wood panel
    const innerPanel = new THREE.Mesh(
      makeBeveledGeo(pW - 0.04, pH - 0.04, 0.104, 0.016, 0.01),
      inlayMat
    );
    innerPanel.position.set(width * 0.5, py, 0);

    // Sculpted lotus/diamond wood relief medallion on front & back
    const relief = new THREE.Mesh(medallionGeo, carvedTrimMat);
    relief.scale.set(pW * 1.4, pH * 1.45, 4.6);
    relief.position.set(width * 0.5, py, 0);

    // Carved center boss bead
    const boss = new THREE.Mesh(
      makeLathe(
        [
          [0.038, -0.064],
          [0.048, -0.052],
          [0.048, 0.052],
          [0.038, 0.064],
        ],
        12
      ),
      inlayMat
    );
    boss.rotation.x = Math.PI * 0.5;
    boss.position.set(width * 0.5, py, 0);

    pivot.add(outerFrame, innerPanel, relief, boss);
  });

  // 3 Brass Barrel Hinges along left stile
  for (const hy of [0.35, leafH * 0.5, leafH - 0.32]) {
    const hinge = new THREE.Mesh(
      makeLathe(
        [
          [0.015, -0.045],
          [0.018, 0],
          [0.015, 0.045],
        ],
        10
      ),
      brassMat
    );
    hinge.position.set(0.015, hy, 0.042);
    pivot.add(hinge);
  }

  // Brass Escutcheon Locksets, Keyholes & Curved Lever Handles on both faces
  for (const sz of [-0.046, 0.046]) {
    const dir = sz > 0 ? 1 : -1;
    const plate = new THREE.Mesh(
      makeBeveledGeo(0.054, 0.21, 0.014, 0.018, 0.004),
      brassMat
    );
    plate.position.set(width * 0.87, 1.04, sz);

    const keyhole = new THREE.Mesh(
      makeBeveledGeo(0.014, 0.032, 0.018, 0.004, 0.002),
      carvedTrimMat
    );
    keyhole.position.set(width * 0.87, 0.98, sz);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(width * 0.87, 1.07, sz),
      new THREE.Vector3(width * 0.87, 1.07, sz + dir * 0.046),
      new THREE.Vector3(width * 0.77, 1.065, sz + dir * 0.042),
    ]);
    const lever = new THREE.Mesh(
      ensureUv2(new THREE.TubeGeometry(handleCurve, 10, 0.011, 8, false)),
      brassMat
    );
    pivot.add(plate, keyhole, lever);
  }

  const latchBar = new THREE.Mesh(
    makeBeveledGeo(width * 0.88, 0.085, 0.065, 0.015, 0.01),
    brassMat
  );
  latchBar.position.set(width * 0.5, 1.15, latchSide === 'front' ? -0.072 : 0.072);
  latchBar.visible = false;
  pivot.add(latchBar);

  return { root, pivot, latchBar };
}

/**
 * Hexagonal Lacquer Tết Jam Box, Fanned Lì Xì Envelopes, Coat Rack, Landline Phone (113) & Flashlight.
 */
export function buildDetailedSmallProps(assets: AssetManager): {
  jamBoxGroup: THREE.Group;
  lixiGroup: THREE.Group;
  coatGroup: THREE.Group;
  phoneGroup: THREE.Group;
  flashlightGroup: THREE.Group;
  banhChungGroup: THREE.Group;
} {
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3419,
    normalMap: assets.textures.leatherGrainNormal,
    roughness: 0.55,
  });

  // Hexagonal Tết Jam Box
  const jamBoxGroup = new THREE.Group();
  const hexShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 0) hexShape.moveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.2);
    else hexShape.lineTo(Math.cos(a) * 0.2, Math.sin(a) * 0.2);
  }
  hexShape.closePath();
  const hexGeo = ensureUv2(
    new THREE.ExtrudeGeometry(hexShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.012,
      bevelSegments: 2,
    })
  );
  hexGeo.rotateX(-Math.PI / 2);
  const jamBody = new THREE.Mesh(hexGeo, redMat);
  const jamSeal = new THREE.Mesh(makeBeveledGeo(0.14, 0.02, 0.14, 0.03, 0.005), goldMat);
  jamSeal.position.y = 0.125;
  jamBoxGroup.add(jamBody, jamSeal);

  // Fanned Red Lì Xì Envelopes
  const lixiGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const env = new THREE.Mesh(makeBeveledGeo(0.14, 0.014, 0.22, 0.01, 0.003), redMat);
    env.position.set((i - 1) * 0.035, i * 0.012, 0);
    env.rotation.y = (i - 1) * 0.22;
    const emblem = new THREE.Mesh(makeBeveledGeo(0.05, 0.016, 0.05, 0.02, 0.002), goldMat);
    emblem.position.copy(env.position);
    emblem.rotation.copy(env.rotation);
    lixiGroup.add(env, emblem);
  }

  // Coat on Wooden Hook Stand
  const coatGroup = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    normalMap: assets.textures.fabricWeaveNormal,
    roughness: 0.78,
  });
  const coatBody = new THREE.Mesh(
    makeLathe([[0.22, -0.34], [0.18, -0.1], [0.16, 0.15], [0.08, 0.28]], 12),
    coatMat
  );
  coatBody.scale.set(1.08, 1, 0.72);
  const hanger = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2, 0.18, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.2, 0.18, 0),
      ]),
      10,
      0.014,
      6,
      false
    ),
    woodMat
  );
  coatGroup.add(coatBody, hanger);

  // Vintage Landline Phone (113) with Handset & Coiled Cord
  const phoneGroup = new THREE.Group();
  const phoneMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.38 });
  const base = new THREE.Mesh(makeBeveledGeo(0.24, 0.1, 0.26, 0.025, 0.012), phoneMat);
  base.position.y = 0.05;
  const handsetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.11, 0.06),
    new THREE.Vector3(-0.08, 0.15, 0),
    new THREE.Vector3(0.08, 0.15, 0),
    new THREE.Vector3(0.1, 0.11, -0.06),
  ]);
  const handset = new THREE.Mesh(
    new THREE.TubeGeometry(handsetCurve, 12, 0.026, 8, false),
    phoneMat
  );
  const dialPad = new THREE.Mesh(
    makeBeveledGeo(0.12, 0.02, 0.11, 0.01, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  dialPad.position.set(0, 0.105, 0.04);
  phoneGroup.add(base, handset, dialPad);

  // Machined Brass & Black Flashlight
  const flashlightGroup = new THREE.Group();
  const bodyFlash = new THREE.Mesh(
    makeLathe([[0.024, -0.14], [0.026, 0.04], [0.048, 0.1], [0.05, 0.14]], 14),
    goldMat
  );
  bodyFlash.rotation.z = Math.PI / 2;
  const lens = new THREE.Mesh(
    makeLathe([[0, -0.004], [0.042, -0.004], [0.042, 0.004], [0, 0.004]], 14),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.6 })
  );
  lens.rotation.z = Math.PI / 2;
  lens.position.x = -0.142;
  flashlightGroup.add(bodyFlash, lens);

  // Wrapped Bánh Chưng (with beveled leaf folds & golden bamboo lạt ties)
  const banhChungGroup = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
  const bcBody = new THREE.Mesh(makeBeveledGeo(0.3, 0.11, 0.3, 0.02, 0.014), leafMat);
  const tieA = new THREE.Mesh(makeBeveledGeo(0.31, 0.12, 0.018, 0.004, 0.002), goldMat);
  const tieB = new THREE.Mesh(makeBeveledGeo(0.018, 0.12, 0.31, 0.004, 0.002), goldMat);
  banhChungGroup.add(bcBody, tieA, tieB);

  return {
    jamBoxGroup,
    lixiGroup,
    coatGroup,
    phoneGroup,
    flashlightGroup,
    banhChungGroup,
  };
}
