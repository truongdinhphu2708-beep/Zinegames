import * as THREE from 'three';

/**
 * Faceted flat-shaded geometry & material utilities for the stylized low-poly city.
 * Produces crisp Synty / Polygon-style faceted silhouettes using ExtrudeGeometry,
 * low-segment LatheGeometry, TubeGeometry, and custom geodesic BufferGeometry
 * (zero basic primitive geometry calls).
 */

function toFlat(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo;
  out.computeVertexNormals();
  return out;
}

export function makeFlatBlock(
  w: number,
  h: number,
  d: number,
  chamfer = 0.04
): THREE.BufferGeometry {
  const c = Math.min(chamfer, w * 0.22, h * 0.22, d * 0.22);
  const hw = Math.max(0.005, w * 0.5 - c);
  const hh = Math.max(0.005, h * 0.5 - c);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.005, d - c * 2),
    bevelEnabled: c > 0.002,
    bevelThickness: c,
    bevelSize: c,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  return toFlat(geo);
}

export function makeFlatPrism(
  rBot: number,
  rTop: number,
  h: number,
  sides = 6
): THREE.BufferGeometry {
  const hh = h * 0.5;
  const pts = [
    new THREE.Vector2(0, -hh),
    new THREE.Vector2(Math.max(0.002, rBot), -hh),
    new THREE.Vector2(Math.max(0.002, rTop), hh),
    new THREE.Vector2(0, hh),
  ];
  return toFlat(new THREE.LatheGeometry(pts, Math.max(3, sides)));
}

/**
 * Custom faceted low-poly geodesic sphere built from a subdivided octahedron
 * with subtle organic jitter for chunky cartoon foliage & puffy clouds.
 */
export function makeFlatPolyBall(
  radius: number,
  subdivisions = 1,
  jitter = 0.08,
  seed = 1
): THREE.BufferGeometry {
  // Base octahedron vertices
  const t0: [number, number, number][][] = [];
  const px: [number, number, number] = [1, 0, 0];
  const nx: [number, number, number] = [-1, 0, 0];
  const py: [number, number, number] = [0, 1, 0];
  const ny: [number, number, number] = [0, -1, 0];
  const pz: [number, number, number] = [0, 0, 1];
  const nz: [number, number, number] = [0, 0, -1];

  t0.push([py, pz, px], [py, px, nz], [py, nz, nx], [py, nx, pz]);
  t0.push([ny, px, pz], [ny, nz, px], [ny, nx, nz], [ny, pz, nx]);

  const norm = (v: [number, number, number]): [number, number, number] => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const mid = (a: [number, number, number], b: [number, number, number]): [number, number, number] =>
    norm([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5]);

  let tris = t0;
  for (let s = 0; s < subdivisions; s++) {
    const next: [number, number, number][][] = [];
    for (const [a, b, c] of tris) {
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    tris = next;
  }

  // Deterministic radial displacement per unique direction key so facets stay watertight
  const dispMap = new Map<string, number>();
  const getRadius = (v: [number, number, number]) => {
    const key = `${Math.round(v[0] * 100)},${Math.round(v[1] * 100)},${Math.round(v[2] * 100)}`;
    const cached = dispMap.get(key);
    if (cached !== undefined) return cached;
    const h = Math.sin(v[0] * 12.7 + v[1] * 23.1 + v[2] * 17.3 + seed * 5.9);
    const r = radius * (1 + h * jitter);
    dispMap.set(key, r);
    return r;
  };

  const positions: number[] = [];
  for (const [a, b, c] of tris) {
    for (const v of [a, b, c]) {
      const r = getRadius(v);
      positions.push(v[0] * r, v[1] * r, v[2] * r);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function makeFlatGableRoof(w: number, h: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(0, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: false,
  });
  geo.translate(0, -h * 0.5, -d * 0.5);
  return toFlat(geo);
}

export function makeFlatGroundSheet(w: number, d: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const positions = new Float32Array([
    -hw, 0, -hd,
    -hw, 0, hd,
    hw, 0, hd,
    -hw, 0, -hd,
    hw, 0, hd,
    hw, 0, -hd,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function makeFlatRing(radius: number, tube: number, sides = 12): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return toFlat(new THREE.TubeGeometry(curve, sides * 2, tube, 5, true));
}

export function makeFlatMat(
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.82,
    metalness: opts?.metalness ?? 0.04,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
    flatShading: true,
  });
}

export function makeFlatSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 146, 512, 14);
    ctx.fillStyle = fgHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, 256, subtitle ? 64 : 82);
    if (subtitle) {
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.globalAlpha = 0.92;
      ctx.fillText(subtitle, 256, 114);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function makeSemiRealMat(
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    map?: THREE.Texture;
    emissiveMap?: THREE.Texture;
    flatShading?: boolean;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.55,
    metalness: opts?.metalness ?? 0.12,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
    map: opts?.map,
    emissiveMap: opts?.emissiveMap,
    flatShading: opts?.flatShading ?? false,
  });
}

function makeHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Realistic low-memory charcoal asphalt texture with subtle aggregate grain & tire sheen */
export function createRoadAsphaltTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#363b42';
    ctx.fillRect(0, 0, size, size);

    // Subtle aggregate speckles
    for (let i = 0; i < 4200; i++) {
      const x = Math.floor(makeHash(i * 1.13) * size);
      const y = Math.floor(makeHash(i * 2.41) * size);
      const v = 42 + Math.floor(makeHash(i * 3.77) * 28);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle dark tire wear streaks
    ctx.fillStyle = 'rgba(20, 23, 28, 0.22)';
    ctx.fillRect(36, 0, 24, size);
    ctx.fillRect(92, 0, 24, size);
    ctx.fillRect(148, 0, 24, size);
    ctx.fillRect(204, 0, 24, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.needsUpdate = true;
  return tex;
}

/** Modular warm concrete sidewalk slab texture */
export function createSidewalkTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c5bfb4';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(makeHash(i * 4.1) * size);
      const y = Math.floor(makeHash(i * 1.7) * size);
      const d = Math.floor(makeHash(i * 5.9) * 18) - 9;
      ctx.fillStyle = `rgb(${196 + d},${190 + d},${178 + d})`;
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.strokeStyle = 'rgba(85, 80, 74, 0.35)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= size; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

/** Sleek modern skyscraper / urban facade window grid (albedo + emissive pair) */
export function createBuildingWindowTexture(
  wallHex: string,
  glassHex = '#334e68',
  litColor = '#ffd580',
  seed = 1
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 256;

  const cMap = document.createElement('canvas');
  cMap.width = w;
  cMap.height = h;
  const ctx = cMap.getContext('2d');

  const cEm = document.createElement('canvas');
  cEm.width = w;
  cEm.height = h;
  const eCtx = cEm.getContext('2d');

  if (ctx && eCtx) {
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, w, h);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    const cols = 6;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;

    for (let r = 0; r < rows; r++) {
      // Subtle floor ledge shadow
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, r * rh, w, 3);
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 6;
        const py = r * rh + 6;
        const pw = cw - 12;
        const ph = rh - 10;

        const rand = makeHash((r * 13 + c * 7 + seed * 31) * 1.37);
        const grad = ctx.createLinearGradient(px, py, px, py + ph);
        grad.addColorStop(0, glassHex);
        grad.addColorStop(0.55, '#1e2f42');
        grad.addColorStop(1, '#4c6f8e');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, pw, ph);

        // Window mullion
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(px + pw * 0.5 - 1, py, 2, ph);

        // Warm lit interior window pockets at night
        if (rand > 0.58) {
          eCtx.fillStyle = litColor;
          eCtx.globalAlpha = 0.55 + (rand - 0.58) * 0.9;
          eCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
          eCtx.globalAlpha = 1;
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(cEm);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;

  return { map, emissiveMap };
}

/** Crisp "DSPHU" urban highway/corner billboard matching the reference image */
export function createBillboardTexture(
  title = 'DSPHU',
  theme: 'sunset' | 'blue' = 'sunset'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 220;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 220);
    if (theme === 'sunset') {
      grad.addColorStop(0, '#161b26');
      grad.addColorStop(1, '#262b38');
    } else {
      grad.addColorStop(0, '#0f2438');
      grad.addColorStop(1, '#1a3854');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 220);

    // Subtle diagonal accent stripe
    ctx.fillStyle = theme === 'sunset' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(56, 189, 248, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, 220);
    ctx.lineTo(180, 0);
    ctx.lineTo(240, 0);
    ctx.lineTo(60, 220);
    ctx.closePath();
    ctx.fill();

    // Frame border
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 200);

    // Bold DSPHU lettering
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 112px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(title, 256, 112);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp vehicle license plate texture ("DSPHU") matching the white GT coupe in reference */
export function createLicensePlateTexture(text = 'DSPHU'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 256, 80);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 74);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(6, 6, 244, 14);
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(text, 128, 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
