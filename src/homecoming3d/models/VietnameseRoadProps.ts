import * as THREE from 'three';
import { AssetManager, ensureUv2 } from '../../game3d/assets/AssetManager';
import { makeBeveledGeo, makeProceduralSurfaceGeo } from './DetailedFurnitureAndProps';

export type TrafficPhase = 'red' | 'amber' | 'green';

export interface TrafficLightRig {
  root: THREE.Group;
  setPhase: (phase: TrafficPhase, secondsLeft: number) => void;
}

function makeLathe(
  pts: [number, number][],
  segs = 14,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.LatheGeometry {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segs,
    phiStart,
    phiLength
  );
  return ensureUv2(g);
}

function makeSphereProfile(radius: number, segs = 14): THREE.LatheGeometry {
  const pts: [number, number][] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = -Math.PI * 0.5 + (i / steps) * Math.PI;
    pts.push([Math.max(0.0008, Math.cos(t) * radius), Math.sin(t) * radius]);
  }
  return makeLathe(pts, segs);
}

/**
 * Custom BufferGeometry circular disc in XY plane with exact planar [0..1] UVs (zero primitive Cylinder/CircleGeometry).
 */
function makeProceduralCircleGeo(radius: number, segs = 28): THREE.BufferGeometry {
  const positions: number[] = [0, 0, 0];
  const normals: number[] = [0, 0, 1];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const cx = Math.cos(a);
    const sy = Math.sin(a);
    positions.push(cx * radius, sy * radius, 0);
    normals.push(0, 0, 1);
    uvs.push(0.5 + cx * 0.5, 0.5 + sy * 0.5);
  }
  for (let i = 1; i <= segs; i++) {
    indices.push(0, i, i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return ensureUv2(geo);
}

function makeCanvasTex(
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

function drawGoldStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color = '#fde047'
): void {
  const innerR = outerR * (Math.sin(Math.PI / 10) / Math.sin((3 * Math.PI) / 10));
  ctx.fillStyle = color;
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
}

function drawHammerAndSickle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  color = '#facc15'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  // Crescent sickle blade curving up-left with tapered sharp tip & wooden handle bottom-left
  ctx.beginPath();
  ctx.moveTo(-44, 24);
  ctx.bezierCurveTo(-10, 52, 42, 46, 54, 4);
  ctx.bezierCurveTo(64, -36, 26, -68, -28, -58);
  ctx.bezierCurveTo(10, -52, 34, -26, 28, 6);
  ctx.bezierCurveTo(22, 30, -8, 36, -34, 14);
  ctx.closePath();
  ctx.fill();

  // Sickle grip handle (bottom-left)
  ctx.save();
  ctx.translate(-44, 30);
  ctx.rotate(-0.78);
  ctx.beginPath();
  ctx.roundRect(-24, -7, 26, 14, 5);
  ctx.fill();
  ctx.restore();

  // Hammer handle & chamfered head diagonal (bottom-right -> top-left)
  ctx.save();
  ctx.translate(-2, 0);
  ctx.rotate(-0.78);
  // Shaft
  ctx.beginPath();
  ctx.roundRect(-6, -36, 13, 98, 4);
  ctx.fill();
  // Head
  ctx.beginPath();
  ctx.moveTo(-26, -50);
  ctx.lineTo(14, -50);
  ctx.lineTo(28, -32);
  ctx.lineTo(-26, -32);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawLotusMotif(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 1.6;

  // Outer splayed lower petals
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * 0.92);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 8, -14, 0, -24);
    ctx.quadraticCurveTo(-dir * 8, -14, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Mid petals
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * 0.48);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 10, -18, 0, -30);
    ctx.quadraticCurveTo(-dir * 10, -18, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Inner petals
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * 0.22);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 9, -20, 0, -32);
    ctx.quadraticCurveTo(-dir * 9, -20, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Center tall lotus bud petal
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(10, -21, 0, -35);
  ctx.quadraticCurveTo(-10, -21, 0, 0);
  ctx.fill();
  ctx.stroke();

  // Horizontal base calyx ribbon
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCondensedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  font: string,
  fill: string,
  scaleX = 0.78,
  shadow = true
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleX, 1);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillText(text, 2, 3);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function getSharedPedestalMaterials(assets: AssetManager, maxAnisotropy: number) {
  const concreteTex = assets.getOrCreateTexture('vn_road_concrete_pedestal_v2', () => {
    const t = makeCanvasTex(256, 256, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#bdb8ae';
      ctx.fillRect(0, 0, 256, 256);
      let seed = 7713;
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 1100; i++) {
        const v = 132 + Math.floor(rnd() * 64);
        ctx.fillStyle = `rgba(${v},${v - 5},${v - 12},0.32)`;
        ctx.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 9, 3 + rnd() * 8);
      }
      // Subtle vertical rainwater streaks & moss patina near ground
      for (let i = 0; i < 36; i++) {
        const sx = rnd() * 256;
        ctx.fillStyle = 'rgba(74, 70, 56, 0.24)';
        ctx.fillRect(sx, 20 + rnd() * 110, 3 + rnd() * 5, 90 + rnd() * 140);
      }
      ctx.fillStyle = 'rgba(72, 86, 48, 0.30)';
      ctx.fillRect(0, 212, 256, 44);
    });
    t.userData.shared = true;
    return t;
  });

  const galvTex = assets.getOrCreateTexture('vn_road_galv_steel_v2', () => {
    const t = makeCanvasTex(256, 256, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#9aa4b2';
      ctx.fillRect(0, 0, 256, 256);
      let seed = 3191;
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      // Spangled galvanized zinc crystal pattern matching reference steel poles
      for (let i = 0; i < 540; i++) {
        const shade = 122 + Math.floor(rnd() * 76);
        ctx.fillStyle = `rgba(${shade},${shade + 4},${shade + 10},0.38)`;
        const x = rnd() * 256;
        const y = rnd() * 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 26);
        ctx.lineTo(x + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 26);
        ctx.closePath();
        ctx.fill();
      }
      // Faint rust flecks near joints
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = 'rgba(138, 92, 56, 0.22)';
        ctx.fillRect(rnd() * 256, rnd() * 256, 4 + rnd() * 6, 3 + rnd() * 5);
      }
    });
    t.userData.shared = true;
    return t;
  });

  const concreteMat = assets.getOrCreateMaterial('vn_road_concrete_mat_v2', () => {
    const m = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    });
    m.userData.shared = true;
    return m;
  });

  const steelMat = assets.getOrCreateMaterial('vn_road_steel_mat_v2', () => {
    const m = new THREE.MeshStandardMaterial({ map: galvTex, roughness: 0.42, metalness: 0.72 });
    m.userData.shared = true;
    return m;
  });

  const rustBoltMat = assets.getOrCreateMaterial('vn_road_rust_bolt_mat', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x6b4b38, roughness: 0.68, metalness: 0.55 });
    m.userData.shared = true;
    return m;
  });

  const darkHousingMat = assets.getOrCreateMaterial('vn_traffic_housing_mat_v2', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.44, metalness: 0.32 });
    m.userData.shared = true;
    return m;
  });

  return { concreteMat, steelMat, rustBoltMat, darkHousingMat };
}

function buildOctagonalPedestalWithFlange(
  assets: AssetManager,
  concreteMat: THREE.Material,
  steelMat: THREE.Material,
  rustBoltMat: THREE.Material,
  prefix: string,
  baseRadius = 0.45,
  topRadius = 0.28,
  height = 0.54
): THREE.Group {
  const grp = new THREE.Group();

  const baseGeo = assets.getOrCreateGeometry(`${prefix}_oct_pedestal`, () => {
    const g = makeLathe(
      [
        [baseRadius, 0.0],
        [baseRadius - 0.025, 0.055],
        [topRadius, height],
        [0.005, height],
      ],
      8
    );
    g.rotateY(Math.PI / 8);
    g.userData.shared = true;
    return g;
  });
  const basePedestal = new THREE.Mesh(baseGeo, concreteMat);
  basePedestal.castShadow = true;
  basePedestal.receiveShadow = true;
  grp.add(basePedestal);

  const flangeGeo = assets.getOrCreateGeometry(`${prefix}_flange_oct`, () => {
    const g = makeLathe(
      [
        [0.01, 0],
        [0.24, 0],
        [0.24, 0.036],
        [0.01, 0.036],
      ],
      8
    );
    g.rotateY(Math.PI / 8);
    g.userData.shared = true;
    return g;
  });
  const flange = new THREE.Mesh(flangeGeo, steelMat);
  flange.position.y = height;
  grp.add(flange);

  const boltGeo = assets.getOrCreateGeometry(`${prefix}_hex_bolt`, () => {
    const g = makeLathe(
      [
        [0.022, 0],
        [0.022, 0.028],
        [0.014, 0.044],
        [0.0, 0.044],
      ],
      6
    );
    g.userData.shared = true;
    return g;
  });
  for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    const bolt = new THREE.Mesh(boltGeo, rustBoltMat);
    bolt.position.set(Math.cos(ang) * 0.175, height + 0.036, Math.sin(ang) * 0.175);
    grp.add(bolt);
  }

  // 4 triangular gusset ribs welding the steel mast to the flange plate
  const gussetGeo = assets.getOrCreateGeometry(`${prefix}_gusset`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.085, 0);
    s.lineTo(0, 0.16);
    s.closePath();
    const g = ensureUv2(new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false }));
    g.translate(0, 0, -0.009);
    g.userData.shared = true;
    return g;
  });
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(gussetGeo, steelMat);
    rib.position.y = height + 0.036;
    rib.rotation.y = (i * Math.PI) / 2;
    rib.translateX(0.095);
    grp.add(rib);
  }

  return grp;
}

/**
 * Draw crisp LED dot-matrix 7-segment digit on canvas matching real countdown displays (e.g. "28").
 */
function drawLedSevenSegDigit(
  ctx: CanvasRenderingContext2D,
  digit: number,
  ox: number,
  oy: number,
  dw: number,
  dh: number,
  colorHex: string
): void {
  // Segments: a(top), b(tr), c(br), d(bot), e(bl), f(tl), g(mid)
  const MAP: Record<number, [boolean, boolean, boolean, boolean, boolean, boolean, boolean]> = {
    0: [true, true, true, true, true, true, false],
    1: [false, true, true, false, false, false, false],
    2: [true, true, false, true, true, false, true],
    3: [true, true, true, true, false, false, true],
    4: [false, true, true, false, false, true, true],
    5: [true, false, true, true, false, true, true],
    6: [true, false, true, true, true, true, true],
    7: [true, true, true, false, false, false, false],
    8: [true, true, true, true, true, true, true],
    9: [true, true, true, true, false, true, true],
  };
  const segs = MAP[digit] ?? MAP[8];
  const pad = 10;
  const x0 = ox + pad;
  const x1 = ox + dw - pad;
  const y0 = oy + pad;
  const ym = oy + dh * 0.5;
  const y1 = oy + dh - pad;

  const drawDotSegment = (ax: number, ay: number, bx: number, by: number, active: boolean) => {
    const dots = 6;
    for (let i = 0; i < dots; i++) {
      const t = (i + 0.5) / dots;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      if (active) {
        ctx.fillStyle = colorHex;
        ctx.shadowColor = colorHex;
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(px, py, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(55, 24, 24, 0.25)';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // Horizontal segments a, g, d (two offset dot rows for thick LED digits like "28")
  const drawHoriz = (y: number, active: boolean) => {
    drawDotSegment(x0 + 8, y - 3.5, x1 - 8, y - 3.5, active);
    drawDotSegment(x0 + 8, y + 3.5, x1 - 8, y + 3.5, active);
  };
  const drawVert = (x: number, ya: number, yb: number, active: boolean) => {
    drawDotSegment(x - 3.5, ya + 8, x - 3.5, yb - 8, active);
    drawDotSegment(x + 3.5, ya + 8, x + 3.5, yb - 8, active);
  };

  drawHoriz(y0, segs[0]); // a
  drawVert(x1, y0, ym, segs[1]); // b
  drawVert(x1, ym, y1, segs[2]); // c
  drawHoriz(y1, segs[3]); // d
  drawVert(x0, ym, y1, segs[4]); // e
  drawVert(x0, y0, ym, segs[5]); // f
  drawHoriz(ym, segs[6]); // g
}

function drawFourPersonSolidarityScene(ctx: CanvasRenderingContext2D): void {
  // Position inside the middle band of the 512x920 poster: y = 195..530
  ctx.save();

  // Rear left figure (Worker/Citizen in tan cap & shirt)
  ctx.fillStyle = '#a16207';
  ctx.beginPath();
  ctx.roundRect(145, 315, 76, 130, 18);
  ctx.fill();
  ctx.fillStyle = '#e6b89c';
  ctx.beginPath();
  ctx.arc(185, 282, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.arc(185, 272, 26, Math.PI, 0);
  ctx.fill();

  // Rear right figure (Woman in golden-yellow blouse, dark hair)
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.roundRect(262, 302, 78, 138, 18);
  ctx.fill();
  ctx.fillStyle = '#1e1b18';
  ctx.beginPath();
  ctx.arc(298, 268, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f3cbb4';
  ctx.beginPath();
  ctx.arc(298, 274, 21, 0, Math.PI * 2);
  ctx.fill();

  // Center figure (Woman in warm gold áo dài, dark hair)
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.roundRect(212, 362, 86, 128, 20);
  ctx.fill();
  ctx.fillStyle = '#1e1b18';
  ctx.beginPath();
  ctx.arc(256, 330, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5d0bc';
  ctx.beginPath();
  ctx.arc(256, 336, 20, 0, Math.PI * 2);
  ctx.fill();

  // Left foreground: Soldier in olive-green uniform & green pith helmet with gold/red star
  ctx.fillStyle = '#4d7c0f';
  ctx.beginPath();
  ctx.roundRect(82, 376, 114, 145, 24);
  ctx.fill();
  // Collar & red lapel tabs
  ctx.fillStyle = '#3f6212';
  ctx.beginPath();
  ctx.moveTo(122, 378);
  ctx.lineTo(139, 412);
  ctx.lineTo(156, 378);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(114, 384, 12, 7);
  ctx.fillRect(152, 384, 12, 7);
  // Face
  ctx.fillStyle = '#e9b99c';
  ctx.beginPath();
  ctx.arc(138, 344, 25, 0, Math.PI * 2);
  ctx.fill();
  // Eyes & smile
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(132, 342, 2.2, 0, Math.PI * 2);
  ctx.arc(146, 342, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Green pith helmet (mũ cối)
  ctx.fillStyle = '#4d7c0f';
  ctx.beginPath();
  ctx.ellipse(138, 326, 38, 12, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(138, 324, 27, Math.PI, 0);
  ctx.fill();
  drawGoldStar(ctx, 140, 314, 7.5, '#fde047');

  // Right foreground: Engineer / Worker in white hard hat & light grey-blue shirt
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(322, 382, 110, 142, 24);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(358, 384);
  ctx.lineTo(377, 418);
  ctx.lineTo(396, 384);
  ctx.closePath();
  ctx.fill();
  // Face
  ctx.fillStyle = '#edc1a6';
  ctx.beginPath();
  ctx.arc(376, 350, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(368, 348, 2.2, 0, Math.PI * 2);
  ctx.arc(382, 348, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // White hard hat
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(376, 333, 35, 10, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(376, 332, 26, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pink lotus blooms & green lotus leaves along waist base
  const drawPinkLotus = (lx: number, ly: number, s: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(s, s);
    // Green pad leaves
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(-26, 12, 24, 9, -0.35, 0, Math.PI * 2);
    ctx.ellipse(26, 12, 24, 9, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Pink petals
    const angles = [-0.62, -0.3, 0, 0.3, 0.62];
    angles.forEach((ang, idx) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = idx === 2 ? '#f472b6' : '#f9a8d4';
      ctx.strokeStyle = '#be185d';
      ctx.lineWidth = 1.4;
      const h = idx === 2 ? 34 : Math.abs(idx - 2) === 1 ? 30 : 25;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(13, -h * 0.5, 0, -h);
      ctx.quadraticCurveTo(-13, -h * 0.5, 0, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  };

  drawPinkLotus(120, 488, 0.95);
  drawPinkLotus(256, 482, 1.08);
  drawPinkLotus(392, 488, 0.95);

  ctx.restore();
}

/**
 * Reference Model 2 (file_0000000073a0821198a740ca568b821f_3af01c86.png):
 * Exact 100% layout, icons, numbers, Vietnamese text & colors:
 * - Octagonal concrete pedestal + flange + 4 bolts + 4 gusset fins
 * - Left vertical galvanized steel mast
 * - 3-lamp black traffic head (Red / Amber / Green LED dot matrices + top-arched visors) on front-left of mast
 * - Horizontal cantilever arm extending RIGHT (+X) carrying:
 *     - Square LED countdown display ("28" in glowing red 7-segment LED dots)
 *     - Suspended red banner: Gold star + "VÌ TỔ QUỐC / XÃ HỘI CHỦ NGHĨA"
 * - 4 stacked vertical signs along front of mast (No Smoking -> CẤM MA TÚY -> CHẤP HÀNH LUẬT GIAO THÔNG LÀ BẢO VỆ CHÍNH BẠN -> ĐOÀN KẾT XÂY DỰNG ĐẤT NƯỚC)
 * STRICT ZERO BASIC PRIMITIVES.
 */
export function buildTrafficLightCountdownPole(
  assets: AssetManager,
  maxAnisotropy: number,
  options?: { armSide?: 'right' | 'left' }
): TrafficLightRig {
  const armDir = options?.armSide === 'left' ? -1 : 1;
  const root = new THREE.Group();
  root.name = 'vn_traffic_light_countdown_073a';

  const { concreteMat, steelMat, rustBoltMat, darkHousingMat } = getSharedPedestalMaterials(
    assets,
    maxAnisotropy
  );

  // 1. Octagonal Concrete Pedestal Base + Steel Flange + Bolts + Gussets
  root.add(
    buildOctagonalPedestalWithFlange(
      assets,
      concreteMat,
      steelMat,
      rustBoltMat,
      'vn_tl_v2',
      0.45,
      0.27,
      0.55
    )
  );

  // 2. Galvanized Mast (rising cleanly past arm bracket to capped top at y=5.72)
  const mastGeo = assets.getOrCreateGeometry('vn_tl_mast_v2', () => {
    const g = makeLathe(
      [
        [0.102, 0.58],
        [0.095, 0.72],
        [0.09, 5.65],
        [0.104, 5.67],
        [0.098, 5.73],
        [0.0, 5.74],
      ],
      14
    );
    g.userData.shared = true;
    return g;
  });
  const mast = new THREE.Mesh(mastGeo, steelMat);
  mast.castShadow = true;
  root.add(mast);

  // Mast mounting clamp collars
  const clampGeo = assets.getOrCreateGeometry('vn_tl_clamp_v2', () => {
    const g = makeLathe(
      [
        [0.114, -0.055],
        [0.114, 0.055],
        [0.092, 0.065],
      ],
      12
    );
    g.userData.shared = true;
    return g;
  });
  for (const cy of [3.98, 5.05, 5.34]) {
    const clamp = new THREE.Mesh(clampGeo, steelMat);
    clamp.position.y = cy;
    root.add(clamp);
  }

  // Cantilever horizontal arm extending RIGHT (+X direction when facing +Z) matching Image 2
  const armStubGeo = assets.getOrCreateGeometry('vn_tl_arm_stub_v2', () => {
    const g = makeLathe(
      [
        [0.072, 0.0],
        [0.068, 0.16],
        [0.058, 0.6],
      ],
      12
    );
    g.rotateZ(-Math.PI * 0.5);
    g.userData.shared = true;
    return g;
  });
  const armStub = new THREE.Mesh(armStubGeo, steelMat);
  armStub.position.set(armDir * 0.06, 5.34, 0);
  if (armDir < 0) armStub.rotation.y = Math.PI;
  root.add(armStub);

  const armLongGeo = assets.getOrCreateGeometry('vn_tl_arm_long_v2', () => {
    const g = makeLathe(
      [
        [0.056, 0.0],
        [0.05, 2.02],
        [0.062, 2.05],
        [0.048, 2.09],
        [0.0, 2.1],
      ],
      12
    );
    g.rotateZ(-Math.PI * 0.5);
    g.userData.shared = true;
    return g;
  });
  const armLong = new THREE.Mesh(armLongGeo, steelMat);
  armLong.position.set(armDir * 1.12, 5.34, 0);
  if (armDir < 0) armLong.rotation.y = Math.PI;
  root.add(armLong);

  // 3. 3-Aspect Vertical Signal Head mounted opposite cantilever arm on mast (always facing +Z)
  const signalHead = new THREE.Group();
  signalHead.position.set(armDir * -0.14, 4.66, 0.22);

  // Mounting brackets connecting signal housing back to mast
  for (const by of [-0.52, 0.52]) {
    const brk = new THREE.Mesh(makeBeveledGeo(0.16, 0.07, 0.24, 0.01, 0.004), steelMat);
    brk.position.set(armDir * 0.14, by, -0.14);
    signalHead.add(brk);
  }

  const housingGeo = assets.getOrCreateGeometry('vn_tl_head_box_v2', () => {
    const g = makeBeveledGeo(0.46, 1.4, 0.34, 0.045, 0.015);
    g.userData.shared = true;
    return g;
  });
  const housing = new THREE.Mesh(housingGeo, darkHousingMat);
  housing.castShadow = true;
  signalHead.add(housing);

  // Subtle module seam bezels around each of the 3 lamps
  const moduleBezelGeo = assets.getOrCreateGeometry('vn_tl_mod_bezel_v2', () => {
    const g = makeBeveledGeo(0.42, 0.43, 0.04, 0.035, 0.008);
    g.userData.shared = true;
    return g;
  });

  const makeLedLensTex = (key: string, baseHex: string, brightHex: string, dotHex: string) =>
    assets.getOrCreateTexture(key, () => {
      const t = makeCanvasTex(192, 192, maxAnisotropy, (ctx) => {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, 192, 192);
        const grad = ctx.createRadialGradient(96, 96, 8, 96, 96, 92);
        grad.addColorStop(0, brightHex);
        grad.addColorStop(0.75, baseHex);
        grad.addColorStop(1, '#111827');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(96, 96, 90, 0, Math.PI * 2);
        ctx.fill();

        // Concentric LED emitter pixel grid
        const rings = [0, 18, 36, 54, 72];
        rings.forEach((r, ri) => {
          const count = ri === 0 ? 1 : ri * 7;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2;
            const px = 96 + Math.cos(ang) * r;
            const py = 96 + Math.sin(ang) * r;
            ctx.fillStyle = dotHex;
            ctx.beginPath();
            ctx.arc(px, py, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      });
      t.userData.shared = true;
      return t;
    });

  const redLedTex = makeLedLensTex('vn_tl_led_red', '#b91c1c', '#ef4444', '#fecaca');
  const amberLedTex = makeLedLensTex('vn_tl_led_amber', '#b45309', '#f59e0b', '#fef08a');
  const greenLedTex = makeLedLensTex('vn_tl_led_green', '#15803d', '#22c55e', '#bbf7d0');

  const lensGeo = assets.getOrCreateGeometry('vn_tl_lens_v2', () => {
    const g = makeLathe(
      [
        [0.001, 0.048],
        [0.11, 0.042],
        [0.162, 0.016],
        [0.172, 0.0],
      ],
      18
    );
    g.rotateX(Math.PI * 0.5);
    g.userData.shared = true;
    return g;
  });

  // Top-arched hood visor strictly over the upper arch (+Y) projecting forward (+Z)
  const visorGeo = assets.getOrCreateGeometry('vn_tl_visor_top_v2', () => {
    const g = makeLathe(
      [
        [0.184, 0.0],
        [0.182, 0.16],
        [0.164, 0.25],
      ],
      16,
      Math.PI * 0.36,
      Math.PI * 1.28
    );
    g.rotateX(Math.PI * 0.5);
    g.userData.shared = true;
    return g;
  });

  const redLensMat = new THREE.MeshStandardMaterial({
    map: redLedTex,
    emissiveMap: redLedTex,
    color: 0xffffff,
    emissive: 0xff3b3b,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });
  const amberLensMat = new THREE.MeshStandardMaterial({
    map: amberLedTex,
    emissiveMap: amberLedTex,
    color: 0xffffff,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  const greenLensMat = new THREE.MeshStandardMaterial({
    map: greenLedTex,
    emissiveMap: greenLedTex,
    color: 0xffffff,
    emissive: 0x22c55e,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });

  [
    { y: 0.44, mat: redLensMat },
    { y: 0.0, mat: amberLensMat },
    { y: -0.44, mat: greenLensMat },
  ].forEach((slot) => {
    const bezel = new THREE.Mesh(moduleBezelGeo, darkHousingMat);
    bezel.position.set(0, slot.y, 0.165);
    const lens = new THREE.Mesh(lensGeo, slot.mat);
    lens.position.set(0, slot.y, 0.175);
    const visor = new THREE.Mesh(visorGeo, darkHousingMat);
    visor.position.set(0, slot.y, 0.165);
    signalHead.add(bezel, lens, visor);
  });
  root.add(signalHead);

  // 4. Square Digital 2-Digit LED Countdown Display Box on Cantilever Arm (x = 0.85, y = 5.34)
  const countdownBox = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_countdown_box_v2', () => {
      const g = makeBeveledGeo(0.6, 0.56, 0.22, 0.04, 0.012);
      g.userData.shared = true;
      return g;
    }),
    darkHousingMat
  );
  countdownBox.position.set(armDir * 0.85, 5.34, 0.06);
  countdownBox.castShadow = true;
  root.add(countdownBox);

  const cdCanvas = document.createElement('canvas');
  cdCanvas.width = 256;
  cdCanvas.height = 240;
  const cdCtx = cdCanvas.getContext('2d');
  const cdTex = new THREE.CanvasTexture(cdCanvas);
  cdTex.colorSpace = THREE.SRGBColorSpace;
  cdTex.anisotropy = Math.max(1, maxAnisotropy);
  assets.registerTexture(cdTex);

  const cdFaceMat = new THREE.MeshStandardMaterial({
    map: cdTex,
    emissiveMap: cdTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  const cdFaceGeo = assets.getOrCreateGeometry('vn_tl_cd_face_surf_v2', () => {
    const g = makeProceduralSurfaceGeo(0.52, 0.48, 2, 2);
    g.userData.shared = true;
    return g;
  });
  const cdFaceFront = new THREE.Mesh(cdFaceGeo, cdFaceMat);
  cdFaceFront.position.set(armDir * 0.85, 5.34, 0.172);
  const cdFaceBack = new THREE.Mesh(cdFaceGeo, cdFaceMat);
  cdFaceBack.position.set(armDir * 0.85, 5.34, -0.052);
  cdFaceBack.rotation.y = Math.PI;
  root.add(cdFaceFront, cdFaceBack);

  let lastPhaseKey = '';
  const drawCountdown = (phase: TrafficPhase, sec: number) => {
    const clamped = Math.max(0, Math.min(99, Math.ceil(sec)));
    const key = `${phase}:${clamped}`;
    if (key === lastPhaseKey || !cdCtx) return;
    lastPhaseKey = key;

    cdCtx.fillStyle = '#07090e';
    cdCtx.fillRect(0, 0, 256, 240);
    cdCtx.strokeStyle = '#1f2937';
    cdCtx.lineWidth = 6;
    cdCtx.strokeRect(5, 5, 246, 230);

    const col = phase === 'red' ? '#ff2424' : phase === 'amber' ? '#fbbf24' : '#22ff66';
    const numStr = String(clamped).padStart(2, '0');
    const d0 = Number(numStr[0]);
    const d1 = Number(numStr[1]);
    drawLedSevenSegDigit(cdCtx, d0, 18, 24, 104, 192, col);
    drawLedSevenSegDigit(cdCtx, d1, 134, 24, 104, 192, col);
    cdTex.needsUpdate = true;
  };
  drawCountdown('red', 28);

  // 5. Suspended Red Sign "VÌ TỔ QUỐC / XÃ HỘI CHỦ NGHĨA" under Cantilever Arm (x = 2.22, y = 4.78)
  const armBannerTex = assets.getOrCreateTexture('vn_tl_arm_banner_tex_v2', () => {
    const t = makeCanvasTex(1024, 320, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#c81e1e';
      ctx.fillRect(0, 0, 1024, 320);

      // Subtle weathered metal patina at corners
      ctx.fillStyle = 'rgba(20, 10, 10, 0.14)';
      ctx.fillRect(0, 296, 1024, 24);
      ctx.fillRect(0, 0, 1024, 16);

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 7;
      drawRoundedRectPath(ctx, 14, 14, 996, 292, 10);
      ctx.stroke();

      drawGoldStar(ctx, 138, 160, 74, '#fde047');
      drawCondensedCenteredText(
        ctx,
        'VÌ TỔ QUỐC',
        618,
        112,
        'bold 92px "Arial Narrow", Arial, sans-serif',
        '#fde047',
        0.74
      );
      drawCondensedCenteredText(
        ctx,
        'XÃ HỘI CHỦ NGHĨA',
        618,
        220,
        'bold 92px "Arial Narrow", Arial, sans-serif',
        '#fde047',
        0.74
      );
    });
    t.userData.shared = true;
    return t;
  });
  const armBannerBodyMat = assets.getOrCreateMaterial('vn_tl_arm_banner_body_v2', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.2 });
    m.userData.shared = true;
    return m;
  });
  const armBannerFaceMat = assets.getOrCreateMaterial('vn_tl_arm_banner_face_v2', () => {
    const m = new THREE.MeshStandardMaterial({
      map: armBannerTex,
      roughness: 0.42,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    m.userData.shared = true;
    return m;
  });
  const armBannerPlate = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_arm_banner_geo_v2', () => {
      const g = makeBeveledGeo(1.92, 0.6, 0.032, 0.025, 0.008);
      g.userData.shared = true;
      return g;
    }),
    armBannerBodyMat
  );
  armBannerPlate.position.set(armDir * 2.22, 4.78, 0.01);
  armBannerPlate.castShadow = true;

  const armBannerFaceGeo = assets.getOrCreateGeometry('vn_tl_arm_banner_face_geo_v2', () => {
    const g = makeProceduralSurfaceGeo(1.88, 0.56, 2, 2);
    g.userData.shared = true;
    return g;
  });
  const armBannerFront = new THREE.Mesh(armBannerFaceGeo, armBannerFaceMat);
  armBannerFront.position.set(armDir * 2.22, 4.78, 0.028);
  const armBannerBack = new THREE.Mesh(armBannerFaceGeo, armBannerFaceMat);
  armBannerBack.position.set(armDir * 2.22, 4.78, -0.008);
  armBannerBack.rotation.y = Math.PI;
  root.add(armBannerPlate, armBannerFront, armBannerBack);

  // Hanger strap clamps & bolts suspending red banner from cantilever arm
  const hangerStrapGeo = assets.getOrCreateGeometry('vn_tl_hanger_strap_v2', () => {
    const g = makeBeveledGeo(0.065, 0.3, 0.085, 0.01, 0.004);
    g.userData.shared = true;
    return g;
  });
  const hangerCollarGeo = assets.getOrCreateGeometry('vn_tl_hanger_collar_v2', () => {
    const g = makeLathe(
      [
        [0.068, -0.04],
        [0.068, 0.04],
        [0.052, 0.045],
      ],
      10
    );
    g.rotateZ(Math.PI * 0.5);
    g.userData.shared = true;
    return g;
  });
  for (const hx of [armDir * 1.46, armDir * 2.98]) {
    const strap = new THREE.Mesh(hangerStrapGeo, steelMat);
    strap.position.set(hx, 5.2, 0.01);
    const collar = new THREE.Mesh(hangerCollarGeo, steelMat);
    collar.position.set(hx, 5.34, 0.0);
    root.add(strap, collar);
  }

  // 6. Stacked Lower Signs on Front of Mast (exact Image 2 sequence & typography)
  const signMetalRimMat = assets.getOrCreateMaterial('vn_tl_sign_rim_mat_v2', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.4 });
    m.userData.shared = true;
    return m;
  });

  // 6a. Circular No-Smoking Sign (y = 3.56)
  const noSmokeTex = assets.getOrCreateTexture('vn_tl_nosmoke_tex_v2', () => {
    const t = makeCanvasTex(512, 512, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(256, 256, 246, 0, Math.PI * 2);
      ctx.fill();

      // Cigarette body (left) + ash tip (right)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(102, 272, 248, 34);
      ctx.fillRect(362, 272, 26, 34);

      // Two curling smoke wisps rising upward from tip
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(372, 256);
      ctx.bezierCurveTo(385, 224, 305, 212, 316, 174);
      ctx.bezierCurveTo(324, 146, 370, 148, 362, 122);
      ctx.stroke();

      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(396, 256);
      ctx.bezierCurveTo(420, 218, 355, 198, 366, 162);
      ctx.bezierCurveTo(374, 138, 412, 136, 404, 108);
      ctx.stroke();

      // Thick red prohibition ring
      ctx.strokeStyle = '#c81e1e';
      ctx.lineWidth = 44;
      ctx.beginPath();
      ctx.arc(256, 256, 212, 0, Math.PI * 2);
      ctx.stroke();

      // Diagonal red slash (top-left -> bottom-right)
      ctx.lineWidth = 40;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(106, 106);
      ctx.lineTo(406, 406);
      ctx.stroke();
    });
    t.userData.shared = true;
    return t;
  });
  const noSmokeBackGeo = assets.getOrCreateGeometry('vn_tl_nosmoke_back_v2', () => {
    const g = makeLathe(
      [
        [0.0, -0.014],
        [0.345, -0.014],
        [0.345, 0.014],
        [0.0, 0.014],
      ],
      28
    );
    g.rotateX(Math.PI * 0.5);
    g.userData.shared = true;
    return g;
  });
  const noSmokeBack = new THREE.Mesh(noSmokeBackGeo, signMetalRimMat);
  noSmokeBack.position.set(0, 3.56, 0.125);
  const noSmokeFrontGeo = assets.getOrCreateGeometry('vn_tl_nosmoke_front_v2', () => {
    const g = makeProceduralCircleGeo(0.335, 32);
    g.userData.shared = true;
    return g;
  });
  const noSmokeFront = new THREE.Mesh(
    noSmokeFrontGeo,
    assets.getOrCreateMaterial('vn_tl_nosmoke_mat_v2', () => {
      const m = new THREE.MeshStandardMaterial({
        map: noSmokeTex,
        roughness: 0.36,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      m.userData.shared = true;
      return m;
    })
  );
  noSmokeFront.position.set(0, 3.56, 0.141);
  root.add(noSmokeBack, noSmokeFront);

  // 6b. Red Rectangular "CẤM MA TÚY" Sign (y = 2.94)
  const camMaTuyTex = assets.getOrCreateTexture('vn_tl_cammatuy_tex_v2', () => {
    const t = makeCanvasTex(640, 300, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#c81e1e';
      ctx.fillRect(0, 0, 640, 300);

      // Subtle weathered rim & crisp white rounded inset frame
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 8;
      drawRoundedRectPath(ctx, 12, 12, 616, 276, 16);
      ctx.stroke();

      // Left white circle with syringe prohibition icon
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(136, 150, 88, 0, Math.PI * 2);
      ctx.fill();

      // Detailed black syringe tilted ~45deg (plunger bottom-left, needle top-right)
      ctx.save();
      ctx.translate(136, 150);
      ctx.rotate(-Math.PI * 0.25);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#0f172a';
      // Syringe barrel
      ctx.fillRect(-34, -14, 62, 28);
      // Needle hub & needle
      ctx.fillRect(28, -6, 12, 12);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(68, 0);
      ctx.stroke();
      // Plunger rod & thumb rest
      ctx.fillRect(-56, -5, 22, 10);
      ctx.fillRect(-62, -16, 8, 32);
      // Finger flanges
      ctx.fillRect(-34, -22, 8, 44);
      // Measurement ticks in white
      ctx.fillStyle = '#ffffff';
      for (let gx = -18; gx <= 14; gx += 10) {
        ctx.fillRect(gx, -10, 3, 10);
      }
      ctx.restore();

      // Red prohibition ring & diagonal slash (top-left -> bottom-right)
      ctx.strokeStyle = '#c81e1e';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(136, 150, 82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(78, 92);
      ctx.lineTo(194, 208);
      ctx.stroke();

      drawCondensedCenteredText(
        ctx,
        'CẤM',
        420,
        104,
        'bold 94px "Arial Narrow", Arial, sans-serif',
        '#ffffff',
        0.78
      );
      drawCondensedCenteredText(
        ctx,
        'MA TÚY',
        420,
        214,
        'bold 94px "Arial Narrow", Arial, sans-serif',
        '#ffffff',
        0.78
      );
    });
    t.userData.shared = true;
    return t;
  });
  const signCamBack = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_cammatuy_geo_v2', () => {
      const g = makeBeveledGeo(0.72, 0.34, 0.026, 0.025, 0.008);
      g.userData.shared = true;
      return g;
    }),
    signMetalRimMat
  );
  signCamBack.position.set(0, 2.94, 0.125);
  const signCamFront = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_cammatuy_face_v2', () => {
      const g = makeProceduralSurfaceGeo(0.695, 0.315, 2, 2);
      g.userData.shared = true;
      return g;
    }),
    assets.getOrCreateMaterial('vn_tl_cammatuy_mat_v2', () => {
      const m = new THREE.MeshStandardMaterial({
        map: camMaTuyTex,
        roughness: 0.42,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      m.userData.shared = true;
      return m;
    })
  );
  signCamFront.position.set(0, 2.94, 0.14);
  root.add(signCamBack, signCamFront);

  // 6c. Blue Sign "CHẤP HÀNH LUẬT GIAO THÔNG LÀ BẢO VỆ CHÍNH BẠN" (y = 2.34)
  const blueLawTex = assets.getOrCreateTexture('vn_tl_bluelaw_tex_v2', () => {
    const t = makeCanvasTex(640, 500, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#0c4da2';
      ctx.fillRect(0, 0, 640, 500);

      // Subtle authentic edge patina
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 480, 640, 20);

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 8;
      drawRoundedRectPath(ctx, 14, 14, 612, 472, 16);
      ctx.stroke();

      const lines = ['CHẤP HÀNH', 'LUẬT GIAO THÔNG', 'LÀ BẢO VỆ', 'CHÍNH BẠN'];
      lines.forEach((line, idx) => {
        drawCondensedCenteredText(
          ctx,
          line,
          320,
          96 + idx * 102,
          'bold 74px "Arial Narrow", Arial, sans-serif',
          '#ffffff',
          0.74
        );
      });
    });
    t.userData.shared = true;
    return t;
  });
  const signBlueBack = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_bluelaw_geo_v2', () => {
      const g = makeBeveledGeo(0.7, 0.55, 0.026, 0.025, 0.008);
      g.userData.shared = true;
      return g;
    }),
    signMetalRimMat
  );
  signBlueBack.position.set(0, 2.34, 0.125);
  const signBlueFront = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_bluelaw_face_v2', () => {
      const g = makeProceduralSurfaceGeo(0.675, 0.525, 2, 2);
      g.userData.shared = true;
      return g;
    }),
    assets.getOrCreateMaterial('vn_tl_bluelaw_mat_v2', () => {
      const m = new THREE.MeshStandardMaterial({
        map: blueLawTex,
        roughness: 0.42,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      m.userData.shared = true;
      return m;
    })
  );
  signBlueFront.position.set(0, 2.34, 0.14);
  root.add(signBlueBack, signBlueFront);

  // 6d. Vertical Crimson Poster "ĐOÀN KẾT XÂY DỰNG ĐẤT NƯỚC" (y = 1.48) + 2 small top hangers
  const doanKetTex = assets.getOrCreateTexture('vn_tl_doanket_tex_v2', () => {
    const t = makeCanvasTex(512, 920, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#c81e1e';
      ctx.fillRect(0, 0, 512, 920);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      drawRoundedRectPath(ctx, 14, 14, 484, 892, 10);
      ctx.stroke();

      drawGoldStar(ctx, 256, 134, 68, '#fde047');
      drawFourPersonSolidarityScene(ctx);

      const lines = ['ĐOÀN KẾT', 'XÂY DỰNG', 'ĐẤT NƯỚC'];
      lines.forEach((ln, i) => {
        drawCondensedCenteredText(
          ctx,
          ln,
          256,
          622 + i * 94,
          'bold 82px "Arial Narrow", Arial, sans-serif',
          '#fde047',
          0.74
        );
      });
    });
    t.userData.shared = true;
    return t;
  });
  const signDoanBack = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_doanket_geo_v2', () => {
      const g = makeBeveledGeo(0.52, 0.94, 0.026, 0.018, 0.008);
      g.userData.shared = true;
      return g;
    }),
    signMetalRimMat
  );
  signDoanBack.position.set(0, 1.48, 0.125);
  const signDoanFront = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_tl_doanket_face_v2', () => {
      const g = makeProceduralSurfaceGeo(0.495, 0.915, 2, 2);
      g.userData.shared = true;
      return g;
    }),
    assets.getOrCreateMaterial('vn_tl_doanket_mat_v2', () => {
      const m = new THREE.MeshStandardMaterial({
        map: doanKetTex,
        roughness: 0.42,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      m.userData.shared = true;
      return m;
    })
  );
  signDoanFront.position.set(0, 1.48, 0.14);
  for (const tx of [-0.18, 0.18]) {
    const tab = new THREE.Mesh(makeBeveledGeo(0.045, 0.08, 0.02, 0.008, 0.003), steelMat);
    tab.position.set(tx, 1.98, 0.125);
    root.add(tab);
  }
  root.add(signDoanBack, signDoanFront);

  const setPhase = (phase: TrafficPhase, secondsLeft: number) => {
    redLensMat.emissiveIntensity = phase === 'red' ? 2.6 : 0.24;
    amberLensMat.emissiveIntensity = phase === 'amber' ? 2.4 : 0.24;
    greenLensMat.emissiveIntensity = phase === 'green' ? 2.5 : 0.24;
    drawCountdown(phase, secondsLeft);
  };
  setPhase('red', 28);

  return { root, setPhase };
}

/**
 * Reference Model 1 (file_00000000574882078f19b42bd74b9c0d_ac7e688b.png):
 * Exact 100% layout, icons, Vietnamese text, lotus + ribbon wave & hardware:
 * - Octagonal concrete plinth + octagonal steel flange + 4 hex bolts + 4 gussets
 * - Central galvanized pole with 3 bolted split collar clamps
 * - Top circular Vietnam emblem inside sculpted galvanized bezel ring + spherical finial on top
 * - Top & bottom horizontal crossbars with ball end caps & strap hanger brackets
 * - Dual red crimson banners with exact [0..1] UV plates on BOTH front & back:
 *     - Left: Hammer & Sickle + "ĐẢNG / CỘNG SẢN / VIỆT NAM / QUANG VINH / MUÔN NĂM !" + Golden Lotus & Wave
 *     - Right: Gold Star + "VÌ / TỔ QUỐC / XÃ HỘI / CHỦ NGHĨA !" + Golden Lotus & Wave
 * STRICT ZERO BASIC PRIMITIVES.
 */
export function buildPropagandaBannerColumn(
  assets: AssetManager,
  maxAnisotropy: number
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'vn_propaganda_banner_057488';

  const { concreteMat, steelMat, rustBoltMat } = getSharedPedestalMaterials(assets, maxAnisotropy);

  // 1. Octagonal pedestal + flange + bolts + gusset fins
  root.add(
    buildOctagonalPedestalWithFlange(
      assets,
      concreteMat,
      steelMat,
      rustBoltMat,
      'vn_pb_v2',
      0.44,
      0.26,
      0.52
    )
  );

  // 2. Central Galvanized Pole
  const mast = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_pb_mast_v2', () => {
      const g = makeLathe(
        [
          [0.098, 0.52],
          [0.09, 0.68],
          [0.085, 4.92],
          [0.0, 4.94],
        ],
        14
      );
      g.userData.shared = true;
      return g;
    }),
    steelMat
  );
  mast.castShadow = true;
  root.add(mast);

  // 3 bolted collar sleeves (bottom bar, middle sleeve, top bar)
  const collarGeo = assets.getOrCreateGeometry('vn_pb_collar_v2', () => {
    const g = makeLathe(
      [
        [0.106, -0.058],
        [0.106, 0.058],
        [0.088, 0.068],
      ],
      14
    );
    g.userData.shared = true;
    return g;
  });
  for (const cy of [2.36, 3.12, 4.78]) {
    const c = new THREE.Mesh(collarGeo, steelMat);
    c.position.y = cy;
    root.add(c);
  }

  // 3. Top & Bottom Horizontal Crossbars + End Caps + Strap Hangers
  const makeCrossBar = (width: number, radius: number, key: string) =>
    assets.getOrCreateGeometry(key, () => {
      const geo = makeLathe(
        [
          [0.0, -width * 0.5],
          [radius, -width * 0.5],
          [radius, width * 0.5],
          [0.0, width * 0.5],
        ],
        12
      );
      geo.rotateZ(Math.PI * 0.5);
      geo.userData.shared = true;
      return geo;
    });

  const topBar = new THREE.Mesh(makeCrossBar(2.36, 0.044, 'vn_pb_topbar_v2'), steelMat);
  topBar.position.y = 4.78;
  const botBar = new THREE.Mesh(makeCrossBar(2.26, 0.028, 'vn_pb_botbar_v2'), steelMat);
  botBar.position.y = 2.36;
  root.add(topBar, botBar);

  const topCapGeo = assets.getOrCreateGeometry('vn_pb_topcap_v2', () => {
    const g = makeSphereProfile(0.086, 12);
    g.userData.shared = true;
    return g;
  });
  const botCapGeo = assets.getOrCreateGeometry('vn_pb_botcap_v2', () => {
    const g = makeSphereProfile(0.046, 10);
    g.userData.shared = true;
    return g;
  });
  for (const sx of [-1.18, 1.18]) {
    const sp = new THREE.Mesh(topCapGeo, steelMat);
    sp.position.set(sx, 4.78, 0);
    root.add(sp);
  }
  for (const sx of [-1.13, 1.13]) {
    const bsp = new THREE.Mesh(botCapGeo, steelMat);
    bsp.position.set(sx, 2.36, 0);
    root.add(bsp);
  }

  // Metal strap hanger brackets holding top and bottom of both banners
  const strapGeo = assets.getOrCreateGeometry('vn_pb_strap_v2', () => {
    const g = makeBeveledGeo(0.052, 0.16, 0.068, 0.01, 0.004);
    g.userData.shared = true;
    return g;
  });
  const botStrapGeo = assets.getOrCreateGeometry('vn_pb_bot_strap_v2', () => {
    const g = makeBeveledGeo(0.046, 0.1, 0.052, 0.008, 0.003);
    g.userData.shared = true;
    return g;
  });
  for (const hx of [-0.96, -0.22, 0.22, 0.96]) {
    const topH = new THREE.Mesh(strapGeo, steelMat);
    topH.position.set(hx, 4.71, 0);
    const botH = new THREE.Mesh(botStrapGeo, steelMat);
    botH.position.set(hx, 2.4, 0);
    root.add(topH, botH);
  }

  // 4. Top Circular Vietnam Emblem inside Sculpted Metal Bezel + Spherical Finial
  const emblemTex = assets.getOrCreateTexture('vn_pb_emblem_tex_v2', () => {
    const t = makeCanvasTex(256, 256, maxAnisotropy, (ctx) => {
      ctx.fillStyle = '#da251d';
      ctx.fillRect(0, 0, 256, 256);
      drawGoldStar(ctx, 128, 128, 86, '#fde047');
    });
    t.userData.shared = true;
    return t;
  });
  const emblemRim = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_pb_emblem_rim_v2', () => {
      const g = makeLathe(
        [
          [0.0, -0.044],
          [0.32, -0.044],
          [0.345, -0.02],
          [0.345, 0.02],
          [0.32, 0.044],
          [0.0, 0.044],
        ],
        24
      );
      g.rotateX(Math.PI * 0.5);
      g.userData.shared = true;
      return g;
    }),
    steelMat
  );
  emblemRim.position.set(0, 5.14, 0);

  const emblemFaceGeo = assets.getOrCreateGeometry('vn_pb_emblem_face_v2', () => {
    const g = makeProceduralCircleGeo(0.285, 28);
    g.userData.shared = true;
    return g;
  });
  const emblemFaceMat = assets.getOrCreateMaterial('vn_pb_emblem_mat_v2', () => {
    const m = new THREE.MeshStandardMaterial({
      map: emblemTex,
      roughness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    m.userData.shared = true;
    return m;
  });
  const emblemFront = new THREE.Mesh(emblemFaceGeo, emblemFaceMat);
  emblemFront.position.set(0, 5.14, 0.046);
  const emblemBack = new THREE.Mesh(emblemFaceGeo, emblemFaceMat);
  emblemBack.position.set(0, 5.14, -0.046);
  emblemBack.rotation.y = Math.PI;

  const finialNeck = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_pb_finial_neck_v2', () => {
      const g = makeLathe(
        [
          [0.05, 0],
          [0.042, 0.06],
          [0.055, 0.08],
        ],
        12
      );
      g.userData.shared = true;
      return g;
    }),
    steelMat
  );
  finialNeck.position.set(0, 5.47, 0);

  const finial = new THREE.Mesh(
    assets.getOrCreateGeometry('vn_pb_finial_v2', () => {
      const g = makeSphereProfile(0.125, 16);
      g.userData.shared = true;
      return g;
    }),
    steelMat
  );
  finial.position.set(0, 5.65, 0);
  root.add(emblemRim, emblemFront, emblemBack, finialNeck, finial);

  // 5. Dual Crimson Hanging Banners (Exact [0..1] UVs on both Front & Back faces!)
  const drawBanner = (isLeft: boolean) =>
    makeCanvasTex(512, 1240, maxAnisotropy, (ctx) => {
      // Rich woven fabric crimson gradient + gentle cloth fold highlights
      const bgGrad = ctx.createLinearGradient(0, 0, 512, 1240);
      bgGrad.addColorStop(0, '#c81414');
      bgGrad.addColorStop(0.5, '#d91c1c');
      bgGrad.addColorStop(1, '#b91515');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 512, 1240);

      // Subtle vertical fabric drape highlights matching Image 1 creases
      const folds = [85, 195, 330, 425];
      folds.forEach((fx, i) => {
        const fg = ctx.createLinearGradient(fx - 35, 0, fx + 35, 0);
        fg.addColorStop(0, 'rgba(0,0,0,0)');
        fg.addColorStop(0.5, i % 2 === 0 ? 'rgba(255,220,220,0.06)' : 'rgba(60,0,0,0.09)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(fx - 35, 0, 70, 1240);
      });

      // Thin crisp gold border frame
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, 472, 1200);

      // Corner metal grommets
      ctx.fillStyle = '#94a3b8';
      for (const [gx, gy] of [
        [34, 34],
        [478, 34],
        [34, 1206],
        [478, 1206],
      ]) {
        ctx.beginPath();
        ctx.arc(gx, gy, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isLeft) {
        drawHammerAndSickle(ctx, 256, 175, 1.48, '#facc15');
      } else {
        drawGoldStar(ctx, 256, 185, 92, '#fde047');
      }

      const lines = isLeft
        ? ['ĐẢNG', 'CỘNG SẢN', 'VIỆT NAM', 'QUANG VINH', 'MUÔN NĂM !']
        : ['VÌ', 'TỔ QUỐC', 'XÃ HỘI', 'CHỦ NGHĨA !'];
      const fontSize = isLeft ? 84 : 92;
      const startY = isLeft ? 405 : 445;
      const gap = isLeft ? 124 : 138;
      lines.forEach((ln, i) => {
        drawCondensedCenteredText(
          ctx,
          ln,
          256,
          startY + i * gap,
          `bold ${fontSize}px "Arial Narrow", Arial, sans-serif`,
          '#fde047',
          0.74
        );
      });

      // Smooth golden wave ribbon across bottom & detailed 7-petal lotus blossom above it
      const waveGrad = ctx.createLinearGradient(20, 1140, 492, 1100);
      waveGrad.addColorStop(0, '#eab308');
      waveGrad.addColorStop(0.5, '#fde047');
      waveGrad.addColorStop(1, '#ca8a04');
      ctx.fillStyle = waveGrad;
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(20, 1165);
        ctx.quadraticCurveTo(185, 1175, 492, 1085);
        ctx.lineTo(492, 1122);
        ctx.quadraticCurveTo(185, 1205, 20, 1192);
      } else {
        ctx.moveTo(20, 1098);
        ctx.quadraticCurveTo(280, 1178, 492, 1108);
        ctx.lineTo(492, 1146);
        ctx.quadraticCurveTo(280, 1210, 20, 1132);
      }
      ctx.closePath();
      ctx.fill();

      drawLotusMotif(ctx, 256, 1108, 2.35);
    });

  const leftBannerTex = assets.getOrCreateTexture('vn_pb_banner_left_tex_v2', () => {
    const t = drawBanner(true);
    t.userData.shared = true;
    return t;
  });
  const rightBannerTex = assets.getOrCreateTexture('vn_pb_banner_right_tex_v2', () => {
    const t = drawBanner(false);
    t.userData.shared = true;
    return t;
  });

  const bannerRimMat = assets.getOrCreateMaterial('vn_pb_banner_rim_v2', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.68 });
    m.userData.shared = true;
    return m;
  });
  const bannerBackingGeo = assets.getOrCreateGeometry('vn_pb_banner_backing_v2', () => {
    const g = makeBeveledGeo(0.92, 2.22, 0.024, 0.01, 0.004);
    g.userData.shared = true;
    return g;
  });
  const bannerFaceGeo = assets.getOrCreateGeometry('vn_pb_banner_face_v2', () => {
    const g = makeProceduralSurfaceGeo(0.9, 2.2, 4, 8);
    g.userData.shared = true;
    return g;
  });

  const buildDoubleSidedBanner = (x: number, tex: THREE.Texture, matKey: string) => {
    const bGrp = new THREE.Group();
    const backing = new THREE.Mesh(bannerBackingGeo, bannerRimMat);
    backing.castShadow = true;
    const faceMat = assets.getOrCreateMaterial(matKey, () => {
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      m.userData.shared = true;
      return m;
    });
    const front = new THREE.Mesh(bannerFaceGeo, faceMat);
    front.position.z = 0.013;
    const back = new THREE.Mesh(bannerFaceGeo, faceMat);
    back.position.z = -0.013;
    back.rotation.y = Math.PI;
    bGrp.add(backing, front, back);
    bGrp.position.set(x, 3.55, 0);
    return bGrp;
  };

  root.add(buildDoubleSidedBanner(-0.59, leftBannerTex, 'vn_pb_banner_left_mat_v2'));
  root.add(buildDoubleSidedBanner(0.59, rightBannerTex, 'vn_pb_banner_right_mat_v2'));

  return root;
}

/**
 * Sculpted raised yellow/black dome-profile speed bump strip ("Gờ giảm tốc nhô lên") across road lanes.
 * Rises 0.135m cleanly above road surface. STRICT ZERO BASIC PRIMITIVES.
 */
export function buildRoadSpeedBump(
  assets: AssetManager,
  width = 19.6
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'vn_road_speed_bump';

  const yellowMat = assets.getOrCreateMaterial('vn_bump_ochre_v2', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      emissive: 0x451a03,
      emissiveIntensity: 0.04,
      roughness: 0.78,
    });
    m.userData.shared = true;
    return m;
  });
  const blackMat = assets.getOrCreateMaterial('vn_bump_black_v2', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.82 });
    m.userData.shared = true;
    return m;
  });

  const segCount = 24;
  const segW = width / segCount;
  const segGeo = assets.getOrCreateGeometry('vn_bump_arch_seg_geo_v3', () => {
    const bumpLen = 0.62;
    const bumpH = 0.075;
    const shape = new THREE.Shape();
    shape.moveTo(-bumpLen * 0.5, 0);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const z = -bumpLen * 0.5 + t * bumpLen;
      const y = Math.sin(t * Math.PI) * bumpH;
      shape.lineTo(z, y);
    }
    shape.lineTo(bumpLen * 0.5, -0.02);
    shape.lineTo(-bumpLen * 0.5, -0.02);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: segW * 0.96,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 6,
    });
    geo.translate(0, 0, -(segW * 0.96) * 0.5);
    // Rotate so arch runs along Z and width spans X
    geo.rotateY(Math.PI * 0.5);
    geo.userData.shared = true;
    return ensureUv2(geo);
  });

  for (let i = 0; i < segCount; i++) {
    const mesh = new THREE.Mesh(segGeo, i % 2 === 0 ? yellowMat : blackMat);
    mesh.position.set(-width * 0.5 + segW * (i + 0.5), 0.0, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}
