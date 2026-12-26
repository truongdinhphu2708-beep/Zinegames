import * as THREE from 'three';
import { AssetManager, detectSoftwareWebGL } from '../../game3d/assets/AssetManager';

export interface RealisticPBRSet {
  woodDarkMat: THREE.MeshStandardMaterial;
  woodCarvedMat: THREE.MeshStandardMaterial;
  woodTrimMat: THREE.MeshStandardMaterial;
  woodTeakMat: THREE.MeshStandardMaterial;
  plasterCreamMat: THREE.MeshStandardMaterial;
  plasterOchreMat: THREE.MeshStandardMaterial;
  plasterSillMat: THREE.MeshStandardMaterial;
  concreteAgedMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  corrugatedTinBlueMat: THREE.MeshStandardMaterial;
  wroughtIronMat: THREE.MeshStandardMaterial;
  agedBrassMat: THREE.MeshStandardMaterial;
  fabricCrimsonMat: THREE.MeshStandardMaterial;
  fabricIndigoMat: THREE.MeshStandardMaterial;
  fabricLinenMat: THREE.MeshStandardMaterial;
  brickAgedMat: THREE.MeshStandardMaterial;
  yardTerracottaMat: THREE.MeshStandardMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  barkMat: THREE.MeshStandardMaterial;
  leafClusterMat: THREE.MeshStandardMaterial;
  leafClusterDarkMat: THREE.MeshStandardMaterial;
  shutterGreenMat: THREE.MeshStandardMaterial;
}

function seededNoise(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTex(
  assets: AssetManager,
  key: string,
  size: number,
  srgb: boolean,
  aniso: number,
  repX: number,
  repY: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const existingKey = `real_tex_${key}`;
  const cached = assets.textures[existingKey as keyof typeof assets.textures] as
    | THREE.Texture
    | undefined;
  if (cached && cached instanceof THREE.CanvasTexture) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = Math.max(1, aniso);
  tex.needsUpdate = true;
  assets.registerTexture(tex);
  return tex;
}

export function getRealisticPBRMaterials(
  assets: AssetManager,
  maxAnisotropy = 4
): RealisticPBRSet {
  const cacheMap = ((assets as unknown as { _realPbrCache?: RealisticPBRSet })
    ._realPbrCache);
  if (cacheMap) return cacheMap;

  const isSoft = detectSoftwareWebGL().isSoftwareGl;
  const aniso = Math.max(1, maxAnisotropy);

  // 1. Anisotropic Timber Albedo + Normal + Roughness
  const woodAlbedo = makeTex(assets, 'wood_albedo', 512, true, aniso, 1, 1, (ctx, w, h) => {
    ctx.fillStyle = '#5a361e';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(1024);
    for (let x = 0; x < w; x += 2) {
      const wave = Math.sin(x * 0.045) * 18 + Math.cos(x * 0.018) * 10;
      const v = rng();
      ctx.fillStyle =
        v > 0.62
          ? 'rgba(116, 72, 41, 0.28)'
          : v < 0.25
          ? 'rgba(34, 17, 7, 0.34)'
          : 'rgba(72, 42, 22, 0.22)';
      ctx.fillRect(x, 0, 2, h);

      if (x % 14 === 0) {
        ctx.strokeStyle = 'rgba(28, 13, 5, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + wave * 0.4, h * 0.33, x - wave * 0.4, h * 0.66, x, h);
        ctx.stroke();
      }
    }
    // Subtle dark heartwood knots & weathered plank seams
    for (let k = 0; k < 4; k++) {
      const kx = 70 + k * 115;
      const ky = 95 + ((k * 137) % 320);
      const grad = ctx.createRadialGradient(kx, ky, 2, kx, ky, 26);
      grad.addColorStop(0, 'rgba(24, 11, 4, 0.55)');
      grad.addColorStop(0.5, 'rgba(48, 25, 11, 0.25)');
      grad.addColorStop(1, 'rgba(90, 54, 30, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 14, 32, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const woodNormal = makeTex(assets, 'wood_normal', 256, false, aniso, 1, 1, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(2048);
    for (let x = 0; x < w; x += 2) {
      const n = Math.round(112 + rng() * 32);
      ctx.fillStyle = `rgb(${n},128,248)`;
      ctx.fillRect(x, 0, 2, h);
    }
  });

  const woodRoughness = makeTex(assets, 'wood_rough', 256, false, aniso, 1, 1, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(150,150,150)';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(3072);
    for (let x = 0; x < w; x += 4) {
      const v = Math.round(128 + rng() * 52);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 4, h);
    }
  });

  // 2. Weathered Vietnamese Lime Plaster Albedo + Stucco Normal
  const plasterCreamTex = makeTex(assets, 'plaster_cream', 512, true, aniso, 2, 1, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#cfc7b4');
    grad.addColorStop(0.72, '#c8bfa9');
    grad.addColorStop(1, '#9d9582');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(4096);
    for (let i = 0; i < 1200; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 2 + rng() * 14;
      ctx.fillStyle =
        rng() > 0.5 ? 'rgba(92, 85, 72, 0.06)' : 'rgba(232, 226, 210, 0.06)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine weathered plaster hairline fractures
    ctx.strokeStyle = 'rgba(72, 66, 56, 0.14)';
    ctx.lineWidth = 1;
    for (let c = 0; c < 12; c++) {
      let cx = rng() * w;
      let cy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rng() - 0.5) * 26;
        cy += (rng() - 0.5) * 26;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });

  const plasterNormal = makeTex(assets, 'plaster_norm', 256, false, aniso, 2, 2, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(5120);
    for (let i = 0; i < 2400; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const nx = Math.round(115 + rng() * 26);
      const ny = Math.round(115 + rng() * 26);
      ctx.fillStyle = `rgb(${nx},${ny},248)`;
      ctx.fillRect(x, y, 2, 2);
    }
  });

  // 3. Vietnamese Terracotta Clay Roof Tiles ("Ngói mũi hài / âm dương")
  const roofTileTex = makeTex(assets, 'roof_tile_albedo', 512, true, aniso, 6, 4, (ctx, w, h) => {
    ctx.fillStyle = '#6f291c';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(6144);
    const cols = 8;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        const t = rng();
        const red = Math.round(118 + t * 28);
        const grn = Math.round(46 + t * 14);
        const blu = Math.round(32 + t * 10);
        const g = ctx.createLinearGradient(x, y, x, y + rh);
        g.addColorStop(0, `rgb(${red - 18},${grn - 10},${blu - 8})`);
        g.addColorStop(0.5, `rgb(${red},${grn},${blu})`);
        g.addColorStop(1, `rgb(${red - 26},${grn - 14},${blu - 10})`);
        ctx.fillStyle = g;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);

        // Curved tile lip shadow at bottom of each course
        ctx.fillStyle = 'rgba(28, 12, 8, 0.45)';
        ctx.fillRect(x, y + rh - 5, cw, 5);
        // Subtle moss / weathering speck
        if (rng() > 0.72) {
          ctx.fillStyle = 'rgba(54, 68, 38, 0.24)';
          ctx.beginPath();
          ctx.arc(x + rng() * cw, y + rng() * rh, 6 + rng() * 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });

  const roofTileNormal = makeTex(assets, 'roof_tile_norm', 256, false, aniso, 6, 4, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        const g = ctx.createLinearGradient(x, 0, x + cw, 0);
        g.addColorStop(0, 'rgb(95,128,235)');
        g.addColorStop(0.5, 'rgb(128,128,255)');
        g.addColorStop(1, 'rgb(162,128,235)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, cw, rh - 3);
        ctx.fillStyle = 'rgb(128,82,215)';
        ctx.fillRect(x, y + rh - 3, cw, 3);
      }
    }
  });

  // 4. Corrugated Iron Roof Sheet Normal & Albedo
  const tinAlbedo = makeTex(assets, 'tin_albedo', 256, true, aniso, 3, 2, (ctx, w, h) => {
    ctx.fillStyle = '#254a78';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(7168);
    for (let x = 0; x < w; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, '#1c3a5e');
      g.addColorStop(0.5, '#335d92');
      g.addColorStop(1, '#183354');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 16, h);
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(90, 62, 42, 0.12)' : 'rgba(180, 195, 210, 0.08)';
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 14, 2 + rng() * 6);
    }
  });

  const tinNormal = makeTex(assets, 'tin_norm', 256, false, aniso, 3, 2, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, 'rgb(88,128,230)');
      g.addColorStop(0.5, 'rgb(128,128,255)');
      g.addColorStop(1, 'rgb(168,128,230)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 16, h);
    }
  });

  // 5. Woven Upholstery Textile Albedo
  const fabricCrimsonTex = makeTex(assets, 'fab_crimson', 256, true, aniso, 3, 3, (ctx, w, h) => {
    ctx.fillStyle = '#6b2020';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(32,8,8,0.16)' : 'rgba(145,58,58,0.14)';
      ctx.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = 'rgba(40,12,12,0.12)';
      ctx.fillRect(x, 0, 2, h);
    }
  });

  const fabricIndigoTex = makeTex(assets, 'fab_indigo', 256, true, aniso, 3, 3, (ctx, w, h) => {
    ctx.fillStyle = '#26426e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(12,24,46,0.16)' : 'rgba(72,112,168,0.14)';
      ctx.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = 'rgba(18,32,56,0.12)';
      ctx.fillRect(x, 0, 2, h);
    }
  });

  // 6. Organic Fissured Tree Bark
  const barkTex = makeTex(assets, 'tree_bark_albedo', 256, true, aniso, 2, 3, (ctx, w, h) => {
    ctx.fillStyle = '#473628';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(8192);
    for (let x = 0; x < w; x += 4) {
      const shade = rng();
      ctx.fillStyle =
        shade > 0.6
          ? 'rgba(92, 74, 56, 0.45)'
          : shade < 0.3
          ? 'rgba(28, 20, 14, 0.55)'
          : 'rgba(64, 50, 38, 0.3)';
      ctx.fillRect(x, 0, 3, h);
    }
    // Lichen & moss patches near trunk
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(76, 94, 52, 0.18)';
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 4 + rng() * 10, 6 + rng() * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const barkNormal = makeTex(assets, 'tree_bark_norm', 256, false, aniso, 2, 3, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(9216);
    for (let x = 0; x < w; x += 4) {
      const nx = Math.round(92 + rng() * 72);
      ctx.fillStyle = `rgb(${nx},128,244)`;
      ctx.fillRect(x, 0, 3, h);
    }
  });

  // 7. Botanical Alpha-Cutout Leaf Cluster Texture (realistic branches/foliage without plastic blobs!)
  const makeLeafClusterTex = (key: string, baseRgb: [number, number, number], seed: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 512);
      const rng = seededNoise(seed);
      // Draw subtle twigs radiating from center-bottom
      ctx.strokeStyle = '#3f2e1f';
      ctx.lineWidth = 5;
      for (let t = 0; t < 7; t++) {
        const ang = -Math.PI * 0.5 + (t - 3) * 0.38;
        ctx.beginPath();
        ctx.moveTo(256, 360);
        ctx.quadraticCurveTo(
          256 + Math.cos(ang) * 90,
          290 + Math.sin(ang) * 60,
          256 + Math.cos(ang) * 185,
          256 + Math.sin(ang) * 185
        );
        ctx.stroke();
      }
      // Draw ~110 overlapping individual tapered leaves with midribs & tonal variation
      for (let i = 0; i < 115; i++) {
        const angle = rng() * Math.PI * 2;
        const dist = 25 + Math.pow(rng(), 0.65) * 198;
        const lx = 256 + Math.cos(angle) * dist;
        const ly = 250 + Math.sin(angle) * dist * 0.92;
        const rot = angle + (rng() - 0.5) * 1.1;
        const len = 26 + rng() * 24;
        const wid = 11 + rng() * 9;
        const tone = 0.72 + rng() * 0.45;
        const r = Math.min(255, Math.round(baseRgb[0] * tone));
        const g = Math.min(255, Math.round(baseRgb[1] * tone));
        const b = Math.min(255, Math.round(baseRgb[2] * tone));

        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.quadraticCurveTo(0, -wid, len * 0.55, 0);
        ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
        ctx.closePath();
        ctx.fill();

        // Leaf midrib highlight
        ctx.strokeStyle = `rgba(${Math.min(255, r + 26)},${Math.min(255, g + 30)},${Math.min(255, b + 16)},0.55)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-len * 0.42, 0);
        ctx.lineTo(len * 0.44, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    assets.registerTexture(tex);
    return tex;
  };
  const leafClusterTex = makeLeafClusterTex('leaf_cluster', [64, 96, 44], 10240);
  const leafClusterDarkTex = makeLeafClusterTex('leaf_cluster_dark', [46, 74, 34], 11264);

  // 8. Weathered Brick & Courtyard Terracotta Tile
  const brickAgedTex = makeTex(assets, 'brick_aged', 512, true, aniso, 3, 2, (ctx, w, h) => {
    ctx.fillStyle = '#6f6559';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(12288);
    const rows = 16;
    const cols = 8;
    const bh = h / rows;
    const bw = w / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const v = rng();
        const red = Math.round(118 + v * 34);
        const grn = Math.round(58 + v * 20);
        const blu = Math.round(42 + v * 14);
        ctx.fillStyle = `rgb(${red},${grn},${blu})`;
        ctx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    // Damp moss/soot near base
    const grad = ctx.createLinearGradient(0, h * 0.65, 0, h);
    grad.addColorStop(0, 'rgba(38,42,32,0)');
    grad.addColorStop(1, 'rgba(38,42,32,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);
  });

  const yardTileTex = makeTex(assets, 'yard_tile', 512, true, aniso, 8, 4, (ctx, w, h) => {
    ctx.fillStyle = '#5c3c31';
    ctx.fillRect(0, 0, w, h);
    const rng = seededNoise(13312);
    const grid = 4;
    const tile = w / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const t = rng();
        const red = Math.round(132 + t * 22);
        const grn = Math.round(62 + t * 14);
        const blu = Math.round(44 + t * 10);
        ctx.fillStyle = `rgb(${red},${grn},${blu})`;
        ctx.fillRect(c * tile + 3, r * tile + 3, tile - 6, tile - 6);
      }
    }
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(30,18,12,0.12)' : 'rgba(220,180,150,0.06)';
      ctx.fillRect(rng() * w, rng() * h, 3, 3);
    }
  });

  const registerMat = (key: string, mat: THREE.MeshStandardMaterial) => {
    mat.userData.shared = true;
    return assets.getOrCreateMaterial(`real_pbr_${key}`, () => mat);
  };

  const result: RealisticPBRSet = {
    woodDarkMat: registerMat(
      'wood_dark',
      new THREE.MeshStandardMaterial({
        color: 0x9b7a5e,
        map: woodAlbedo,
        normalMap: woodNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: woodRoughness,
        roughness: 0.62,
      })
    ),
    woodCarvedMat: registerMat(
      'wood_carved',
      new THREE.MeshStandardMaterial({
        color: 0xc29e7e,
        map: woodAlbedo,
        normalMap: woodNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: woodRoughness,
        roughness: 0.56,
      })
    ),
    woodTrimMat: registerMat(
      'wood_trim',
      new THREE.MeshStandardMaterial({
        color: 0x70513b,
        map: woodAlbedo,
        normalMap: woodNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.64,
      })
    ),
    woodTeakMat: registerMat(
      'wood_teak',
      new THREE.MeshStandardMaterial({
        color: 0xd8b48c,
        map: woodAlbedo,
        normalMap: woodNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.54,
      })
    ),
    plasterCreamMat: registerMat(
      'plaster_cream',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: plasterCreamTex,
        normalMap: plasterNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        aoMap: assets.textures.surfaceAoSoft,
        roughness: 0.9,
      })
    ),
    plasterOchreMat: registerMat(
      'plaster_ochre',
      new THREE.MeshStandardMaterial({
        color: 0xe3cb88,
        map: plasterCreamTex,
        normalMap: plasterNormal,
        normalScale: new THREE.Vector2(0.6, 0.6),
        aoMap: assets.textures.surfaceAoSoft,
        roughness: 0.91,
      })
    ),
    plasterSillMat: registerMat(
      'plaster_sill',
      new THREE.MeshStandardMaterial({
        color: 0xb2aba0,
        normalMap: plasterNormal,
        roughness: 0.88,
      })
    ),
    concreteAgedMat: registerMat(
      'concrete_aged',
      new THREE.MeshStandardMaterial({
        color: 0xb8b4ab,
        map: assets.textures.sidewalkAlbedo,
        normalMap: plasterNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.88,
      })
    ),
    roofTileMat: registerMat(
      'roof_tile',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roofTileTex,
        normalMap: roofTileNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.84,
      })
    ),
    corrugatedTinBlueMat: registerMat(
      'tin_blue',
      new THREE.MeshStandardMaterial({
        color: 0xd6e2f0,
        map: tinAlbedo,
        normalMap: tinNormal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        metalness: 0.45,
        roughness: 0.54,
      })
    ),
    wroughtIronMat: registerMat(
      'wrought_iron',
      new THREE.MeshStandardMaterial({
        color: 0x26303d,
        normalMap: assets.textures.metalBrushedNormal,
        roughnessMap: assets.textures.metalBrushedRoughness,
        metalness: 0.66,
        roughness: 0.48,
      })
    ),
    agedBrassMat: registerMat(
      'aged_brass',
      new THREE.MeshStandardMaterial({
        color: 0xc59f47,
        normalMap: assets.textures.metalBrushedNormal,
        metalness: 0.78,
        roughness: 0.34,
      })
    ),
    fabricCrimsonMat: registerMat(
      'fabric_crimson',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: fabricCrimsonTex,
        normalMap: assets.textures.fabricWeaveNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.88,
      })
    ),
    fabricIndigoMat: registerMat(
      'fabric_indigo',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: fabricIndigoTex,
        normalMap: assets.textures.fabricWeaveNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.88,
      })
    ),
    fabricLinenMat: registerMat(
      'fabric_linen',
      new THREE.MeshStandardMaterial({
        color: 0xe6e0d4,
        normalMap: assets.textures.fabricWeaveNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.9,
      })
    ),
    brickAgedMat: registerMat(
      'brick_aged',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: brickAgedTex,
        normalMap: assets.textures.brickNormal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.91,
      })
    ),
    yardTerracottaMat: registerMat(
      'yard_terracotta',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: yardTileTex,
        normalMap: assets.textures.brickNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.86,
      })
    ),
    windowGlassMat: registerMat(
      'window_glass',
      isSoft
        ? new THREE.MeshStandardMaterial({
            color: 0x9ec0d6,
            metalness: 0.2,
            roughness: 0.14,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x9ec0d6,
            metalness: 0.08,
            roughness: 0.08,
            reflectivity: 0.88,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
          })
    ),
    barkMat: registerMat(
      'tree_bark',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: barkTex,
        normalMap: barkNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.92,
      })
    ),
    leafClusterMat: registerMat(
      'leaf_cluster',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: leafClusterTex,
        alphaTest: 0.42,
        roughness: 0.8,
        side: THREE.DoubleSide,
      })
    ),
    leafClusterDarkMat: registerMat(
      'leaf_cluster_dark',
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: leafClusterDarkTex,
        alphaTest: 0.42,
        roughness: 0.82,
        side: THREE.DoubleSide,
      })
    ),
    shutterGreenMat: registerMat(
      'shutter_green',
      new THREE.MeshStandardMaterial({
        color: 0x264c44,
        normalMap: woodNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.68,
      })
    ),
  };

  (assets as unknown as { _realPbrCache?: RealisticPBRSet })._realPbrCache = result;
  return result;
}
