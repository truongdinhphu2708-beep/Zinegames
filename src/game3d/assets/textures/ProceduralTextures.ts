import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  roadRoughnessDry: THREE.CanvasTexture;
  roadRoughnessWet: THREE.CanvasTexture;
  sidewalkAlbedo: THREE.CanvasTexture;
  crosswalkAlbedo: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  facadeWarmAlbedo: THREE.CanvasTexture;
  facadeWarmEmissive: THREE.CanvasTexture;
  facadeGlassAlbedo: THREE.CanvasTexture;
  facadeGlassEmissive: THREE.CanvasTexture;
  brickAlbedo: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  woodCrateAlbedo: THREE.CanvasTexture;
  cardboardAlbedo: THREE.CanvasTexture;
  tireTreadAlbedo: THREE.CanvasTexture;
  tireTreadNormal: THREE.CanvasTexture;
  speedometerDial: THREE.CanvasTexture;
  shutterAlbedo: THREE.CanvasTexture;
  convenienceBandAlbedo: THREE.CanvasTexture;
  storeShelvesAlbedo: THREE.CanvasTexture;
  vnFlagAlbedo: THREE.CanvasTexture;
  tetBannerAlbedo: THREE.CanvasTexture;
  metalBrushedNormal: THREE.CanvasTexture;
  metalBrushedRoughness: THREE.CanvasTexture;
  leatherGrainNormal: THREE.CanvasTexture;
  plasticPebbleNormal: THREE.CanvasTexture;
  fabricWeaveNormal: THREE.CanvasTexture;
  surfaceAoSoft: THREE.CanvasTexture;
  shipperFaceAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

export function createSignCanvasTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  textHex: string,
  accentHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = accentHex;
  ctx.fillRect(18, 22, 16, 116);

  ctx.fillStyle = textHex;
  ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 268, 64, 430);

  ctx.fillStyle = accentHex;
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 268, 114, 430);

  const tex = configureTex(c, true, anisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function buildProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Asphalt Albedo (512px lightweight)
  const [aspC, aspCtx] = makeCanvas(512, 512);
  aspCtx.fillStyle = '#2a2e36';
  aspCtx.fillRect(0, 0, 512, 512);
  const r1 = seededRand(101);
  for (let i = 0; i < 4200; i++) {
    const x = r1() * 512;
    const y = r1() * 512;
    const v = r1();
    aspCtx.fillStyle =
      v > 0.65 ? 'rgba(255,255,255,0.06)' : v < 0.35 ? 'rgba(0,0,0,0.22)' : 'rgba(130,140,155,0.08)';
    aspCtx.fillRect(x, y, 2, 2);
  }
  const asphaltAlbedo = track(configureTex(aspC, true, aniso, 1, 1));

  // 2. Asphalt Normal Map
  const [normC, normCtx] = makeCanvas(256, 256);
  normCtx.fillStyle = 'rgb(128,128,255)';
  normCtx.fillRect(0, 0, 256, 256);
  const r2 = seededRand(202);
  for (let i = 0; i < 2600; i++) {
    const nx = Math.round(112 + r2() * 32);
    const ny = Math.round(112 + r2() * 32);
    normCtx.fillStyle = `rgb(${nx},${ny},244)`;
    normCtx.fillRect(r2() * 256, r2() * 256, 2, 2);
  }
  const asphaltNormal = track(configureTex(normC, false, aniso, 4, 4));

  // 3. Dry & Wet Road Roughness
  const [dryC, dryCtx] = makeCanvas(128, 128);
  dryCtx.fillStyle = 'rgb(218,218,218)';
  dryCtx.fillRect(0, 0, 128, 128);
  const roadRoughnessDry = track(configureTex(dryC, false, aniso, 4, 4));

  const [wetC, wetCtx] = makeCanvas(256, 256);
  wetCtx.fillStyle = 'rgb(90,90,90)';
  wetCtx.fillRect(0, 0, 256, 256);
  const r4 = seededRand(404);
  for (let p = 0; p < 16; p++) {
    const px = r4() * 256;
    const py = r4() * 256;
    const pr = 16 + r4() * 36;
    const grad = wetCtx.createRadialGradient(px, py, 2, px, py, pr);
    grad.addColorStop(0, 'rgb(18,18,18)');
    grad.addColorStop(0.7, 'rgb(44,44,44)');
    grad.addColorStop(1, 'rgba(90,90,90,0)');
    wetCtx.fillStyle = grad;
    wetCtx.beginPath();
    wetCtx.arc(px, py, pr, 0, Math.PI * 2);
    wetCtx.fill();
  }
  const roadRoughnessWet = track(configureTex(wetC, false, aniso, 2, 2));

  // 4. Sidewalk paver tiles (warm terracotta + concrete street tiles)
  const [swC, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#9aa1a8';
  swCtx.fillRect(0, 0, 256, 256);
  const r5 = seededRand(505);
  const tileSize = 32;
  for (let y = 0; y < 256; y += tileSize) {
    for (let x = 0; x < 256; x += tileSize) {
      const shade = Math.round(166 + (r5() - 0.5) * 18);
      const isWarm = (x / tileSize + y / tileSize) % 2 === 0;
      swCtx.fillStyle = isWarm
        ? `rgb(${shade + 12},${shade + 4},${shade - 6})`
        : `rgb(${shade},${shade},${shade + 2})`;
      swCtx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
    }
  }
  const sidewalkAlbedo = track(configureTex(swC, true, aniso, 1, 1));

  // 5. Crosswalk stripes
  const [cwC, cwCtx] = makeCanvas(256, 256);
  cwCtx.clearRect(0, 0, 256, 256);
  cwCtx.fillStyle = '#f8fafc';
  for (let i = 0; i < 6; i++) {
    cwCtx.fillRect(i * 42 + 8, 8, 24, 240);
  }
  const crosswalkAlbedo = track(configureTex(cwC, true, aniso, 1, 1));

  // 6. Grass albedo
  const [grC, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#3c7a38';
  grCtx.fillRect(0, 0, 256, 256);
  const r6 = seededRand(606);
  for (let i = 0; i < 2400; i++) {
    grCtx.fillStyle = r6() > 0.5 ? '#4c9442' : '#2d622c';
    grCtx.fillRect(r6() * 256, r6() * 256, 2, 4);
  }
  const grassAlbedo = track(configureTex(grC, true, aniso, 6, 6));

  // 7. Vietnamese Townhouse / Apartment Plaster Facade with Recessed Mullioned Windows & AC vents
  const [fwC, fwCtx] = makeCanvas(512, 512);
  const [fweC, fweCtx] = makeCanvas(512, 512);
  fwCtx.fillStyle = '#e2cfa6'; // warm Vietnamese ochre plaster
  fwCtx.fillRect(0, 0, 512, 512);
  fweCtx.fillStyle = '#000000';
  fweCtx.fillRect(0, 0, 512, 512);
  const r7 = seededRand(707);
  for (let floor = 0; floor < 4; floor++) {
    const fy = floor * 128;
    fwCtx.fillStyle = 'rgba(92,70,40,0.16)';
    fwCtx.fillRect(0, fy, 512, 8);
    for (let col = 0; col < 4; col++) {
      const wx = col * 128 + 20;
      const wy = fy + 22;
      const ww = 88;
      const wh = 80;
      fwCtx.fillStyle = '#475569';
      fwCtx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const lit = r7() > 0.34;
      fwCtx.fillStyle = lit ? '#7da0c4' : '#1e293b';
      fwCtx.fillRect(wx, wy, ww, wh);
      // Vietnamese wooden/aluminum window mullions
      fwCtx.fillStyle = '#334155';
      fwCtx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      fwCtx.fillRect(wx, wy + wh * 0.45, ww, 4);
      if (lit) {
        fweCtx.fillStyle = r7() > 0.35 ? '#ffe19e' : '#bae6fd';
        fweCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }
  const facadeWarmAlbedo = track(configureTex(fwC, true, aniso, 1, 1));
  const facadeWarmEmissive = track(configureTex(fweC, true, aniso, 1, 1));

  // 8. Modern Glass Office / Apartment Tower Facade
  const [fgC, fgCtx] = makeCanvas(512, 512);
  const [fgeC, fgeCtx] = makeCanvas(512, 512);
  fgCtx.fillStyle = '#203042';
  fgCtx.fillRect(0, 0, 512, 512);
  fgeCtx.fillStyle = '#000000';
  fgeCtx.fillRect(0, 0, 512, 512);
  const r8 = seededRand(808);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const x = col * 85 + 6;
      const y = row * 64 + 6;
      const lit = r8() > 0.42;
      fgCtx.fillStyle = lit ? '#5483ad' : '#263c52';
      fgCtx.fillRect(x, y, 73, 52);
      fgCtx.fillStyle = 'rgba(220,242,255,0.22)';
      fgCtx.fillRect(x + 3, y + 3, 28, 46);
      if (lit) {
        fgeCtx.fillStyle = r8() > 0.5 ? '#c6ecff' : '#ffd89a';
        fgeCtx.fillRect(x + 2, y + 2, 69, 48);
      }
    }
  }
  const facadeGlassAlbedo = track(configureTex(fgC, true, aniso, 1, 1));
  const facadeGlassEmissive = track(configureTex(fgeC, true, aniso, 1, 1));

  // 9. Brick wall texture (matching multi-story brick corner building reference)
  const [brC, brCtx] = makeCanvas(256, 256);
  brCtx.fillStyle = '#8b4232';
  brCtx.fillRect(0, 0, 256, 256);
  const r9 = seededRand(909);
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      const bx = col * 32 + offset;
      const by = row * 16;
      const red = Math.round(146 + (r9() - 0.5) * 30);
      const grn = Math.round(64 + (r9() - 0.5) * 16);
      brCtx.fillStyle = `rgb(${red},${grn},48)`;
      brCtx.fillRect(bx + 1, by + 1, 30, 14);
    }
  }
  const brickAlbedo = track(configureTex(brC, true, aniso, 2, 2));

  // 10. Wood crate
  const [wdC, wdCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#c18e52';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    wdCtx.fillStyle = i % 2 === 0 ? '#b78145' : '#ca975c';
    wdCtx.fillRect(0, i * 42, 256, 40);
    wdCtx.strokeStyle = '#734b20';
    wdCtx.lineWidth = 2;
    wdCtx.strokeRect(0, i * 42, 256, 40);
  }
  wdCtx.strokeStyle = '#734b20';
  wdCtx.lineWidth = 16;
  wdCtx.strokeRect(8, 8, 240, 240);
  const woodCrateAlbedo = track(configureTex(wdC, true, aniso, 1, 1));

  // 11. Cardboard carton
  const [cbC, cbCtx] = makeCanvas(256, 256);
  cbCtx.fillStyle = '#cfa775';
  cbCtx.fillRect(0, 0, 256, 256);
  cbCtx.fillStyle = '#e5cf9d';
  cbCtx.fillRect(114, 0, 28, 256);
  cbCtx.fillStyle = '#dc2626';
  cbCtx.fillRect(22, 180, 74, 42);
  cbCtx.fillStyle = '#fef3c7';
  cbCtx.fillRect(26, 184, 66, 34);
  const cardboardAlbedo = track(configureTex(cbC, true, aniso, 1, 1));

  // 12. Tire Tread
  const [trC, trCtx] = makeCanvas(256, 256);
  trCtx.fillStyle = '#1b1e23';
  trCtx.fillRect(0, 0, 256, 256);
  trCtx.fillStyle = '#101216';
  for (let y = 0; y < 256; y += 24) {
    trCtx.beginPath();
    trCtx.moveTo(0, y + 6);
    trCtx.lineTo(128, y + 18);
    trCtx.lineTo(256, y + 6);
    trCtx.lineTo(256, y + 13);
    trCtx.lineTo(128, y + 25);
    trCtx.lineTo(0, y + 13);
    trCtx.closePath();
    trCtx.fill();
  }
  const tireTreadAlbedo = track(configureTex(trC, true, aniso, 6, 1));

  // 13. Dual Analog/Digital Speedometer Gauge Dial (inspired by reference handlebar photo)
  const [spC, spCtx] = makeCanvas(256, 256);
  spCtx.fillStyle = '#090d16';
  spCtx.fillRect(0, 0, 256, 256);
  spCtx.strokeStyle = '#0ea5e9';
  spCtx.lineWidth = 10;
  spCtx.beginPath();
  spCtx.arc(128, 128, 114, 0, Math.PI * 2);
  spCtx.stroke();
  spCtx.strokeStyle = '#f8fafc';
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
    spCtx.lineWidth = i % 2 === 0 ? 4 : 2;
    spCtx.beginPath();
    spCtx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    spCtx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    spCtx.stroke();
  }
  spCtx.fillStyle = '#22c55e';
  spCtx.fillRect(114, 188, 28, 16);
  spCtx.fillStyle = '#ef4444';
  spCtx.beginPath();
  spCtx.moveTo(128, 128);
  spCtx.lineTo(74, 154);
  spCtx.lineTo(132, 134);
  spCtx.closePath();
  spCtx.fill();
  const speedometerDial = track(configureTex(spC, true, aniso, 1, 1));

  // 14. Rolling Metal Shutter Door (Vietnamese shopfronts)
  const [shC, shCtx] = makeCanvas(128, 128);
  shCtx.fillStyle = '#94a3b8';
  shCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    shCtx.fillStyle = y % 16 === 0 ? '#cbd5e1' : '#64748b';
    shCtx.fillRect(0, y, 128, 5);
  }
  const shutterAlbedo = track(configureTex(shC, true, aniso, 1, 1));

  // 15. 7-Eleven Style Striped Fascia Canopy Band
  const [cbndC, cbndCtx] = makeCanvas(512, 128);
  cbndCtx.fillStyle = '#f8fafc';
  cbndCtx.fillRect(0, 0, 512, 128);
  cbndCtx.fillStyle = '#f97316';
  cbndCtx.fillRect(0, 12, 512, 26);
  cbndCtx.fillStyle = '#059669';
  cbndCtx.fillRect(0, 46, 512, 34);
  cbndCtx.fillStyle = '#dc2626';
  cbndCtx.fillRect(0, 88, 512, 26);
  const convenienceBandAlbedo = track(configureTex(cbndC, true, aniso, 1, 1));

  // 16. Interior Stocked Store Shelves (glowing visible inside glass windows!)
  const [shfC, shfCtx] = makeCanvas(256, 128);
  shfCtx.fillStyle = '#fef3c7';
  shfCtx.fillRect(0, 0, 256, 128);
  const pkgColors = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#f97316', '#ec4899'];
  for (let row = 0; row < 4; row++) {
    const sy = 10 + row * 28;
    shfCtx.fillStyle = '#475569';
    shfCtx.fillRect(0, sy + 20, 256, 4);
    for (let x = 8; x < 248; x += 18) {
      shfCtx.fillStyle = pkgColors[(x + row) % pkgColors.length];
      shfCtx.fillRect(x, sy + 4, 13, 16);
    }
  }
  const storeShelvesAlbedo = track(configureTex(shfC, true, aniso, 1, 1));

  // 17. Vietnamese Flag (Red with Golden Star)
  const [flgC, flgCtx] = makeCanvas(256, 160);
  flgCtx.fillStyle = '#da251d';
  flgCtx.fillRect(0, 0, 256, 160);
  flgCtx.fillStyle = '#ffff00';
  flgCtx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerA = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const innerA = outerA + Math.PI / 5;
    const ox = 128 + Math.cos(outerA) * 44;
    const oy = 80 + Math.sin(outerA) * 44;
    const ix = 128 + Math.cos(innerA) * 18;
    const iy = 80 + Math.sin(innerA) * 18;
    if (i === 0) flgCtx.moveTo(ox, oy);
    else flgCtx.lineTo(ox, oy);
    flgCtx.lineTo(ix, iy);
  }
  flgCtx.closePath();
  flgCtx.fill();
  const vnFlagAlbedo = track(configureTex(flgC, true, aniso, 1, 1));

  // 18. Tết "CHÚC MỪNG NĂM MỚI" Banner
  const tetBannerAlbedo = track(
    createSignCanvasTexture(
      'CHÚC MỪNG NĂM MỚI',
      'XUÂN AN KHANG · GIAO HÀNG TÀI LỘC',
      '#991b1b',
      '#fde047',
      '#facc15',
      aniso
    )
  );

  // 19. Brick Normal Map (mortar recessed joints)
  const [brNC, brNCtx] = makeCanvas(256, 256);
  brNCtx.fillStyle = 'rgb(128,128,255)';
  brNCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    const by = row * 16;
    brNCtx.fillStyle = 'rgb(128,100,220)';
    brNCtx.fillRect(0, by, 256, 2);
    for (let col = -1; col < 9; col++) {
      brNCtx.fillStyle = 'rgb(102,128,225)';
      brNCtx.fillRect(col * 32 + offset, by, 2, 16);
    }
  }
  const brickNormal = track(configureTex(brNC, false, aniso, 2, 2));

  // 20. Tire Tread Normal Map
  const [trNC, trNCtx] = makeCanvas(256, 256);
  trNCtx.fillStyle = 'rgb(128,128,255)';
  trNCtx.fillRect(0, 0, 256, 256);
  trNCtx.strokeStyle = 'rgb(128,84,215)';
  trNCtx.lineWidth = 7;
  for (let y = 0; y < 256; y += 24) {
    trNCtx.beginPath();
    trNCtx.moveTo(0, y + 8);
    trNCtx.lineTo(128, y + 20);
    trNCtx.lineTo(256, y + 8);
    trNCtx.stroke();
  }
  const tireTreadNormal = track(configureTex(trNC, false, aniso, 6, 1));

  // 21. Brushed Metal Normal + Roughness
  const [mNC, mNCtx] = makeCanvas(128, 128);
  const [mRC, mRCtx] = makeCanvas(128, 128);
  mNCtx.fillStyle = 'rgb(128,128,255)';
  mNCtx.fillRect(0, 0, 128, 128);
  mRCtx.fillStyle = 'rgb(64,64,64)';
  mRCtx.fillRect(0, 0, 128, 128);
  const rMet = seededRand(1212);
  for (let y = 0; y < 128; y++) {
    const shade = Math.round(120 + rMet() * 16);
    mNCtx.fillStyle = `rgb(128,${shade},250)`;
    mNCtx.fillRect(0, y, 128, 1);
    const rShade = Math.round(48 + rMet() * 44);
    mRCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    mRCtx.fillRect(0, y, 128, 1);
  }
  const metalBrushedNormal = track(configureTex(mNC, false, aniso, 2, 2));
  const metalBrushedRoughness = track(configureTex(mRC, false, aniso, 2, 2));

  // 22. Leather Grain Normal (motorcycle seat, gloves, shoes)
  const [lNC, lNCtx] = makeCanvas(128, 128);
  lNCtx.fillStyle = 'rgb(128,128,255)';
  lNCtx.fillRect(0, 0, 128, 128);
  const rLea = seededRand(1313);
  for (let i = 0; i < 900; i++) {
    const lx = rLea() * 128;
    const ly = rLea() * 128;
    lNCtx.fillStyle = rLea() > 0.5 ? 'rgb(146,142,245)' : 'rgb(110,114,242)';
    lNCtx.fillRect(lx, ly, 3, 2);
  }
  const leatherGrainNormal = track(configureTex(lNC, false, aniso, 3, 3));

  // 23. Matte Plastic Pebble Normal (dashboard, inner shield, cargo box)
  const [pNC, pNCtx] = makeCanvas(128, 128);
  pNCtx.fillStyle = 'rgb(128,128,255)';
  pNCtx.fillRect(0, 0, 128, 128);
  const rPl = seededRand(1414);
  for (let i = 0; i < 1400; i++) {
    pNCtx.fillStyle = rPl() > 0.5 ? 'rgb(140,136,248)' : 'rgb(116,120,248)';
    pNCtx.fillRect(rPl() * 128, rPl() * 128, 2, 2);
  }
  const plasticPebbleNormal = track(configureTex(pNC, false, aniso, 4, 4));

  // 24. Fabric Weave + Soft Crease Normal (clothing polo, trousers, backpack)
  const [fNC, fNCtx] = makeCanvas(128, 128);
  fNCtx.fillStyle = 'rgb(128,128,255)';
  fNCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    fNCtx.fillStyle = 'rgb(128,138,250)';
    fNCtx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    fNCtx.fillStyle = 'rgba(140,128,250,0.5)';
    fNCtx.fillRect(x, 0, 2, 128);
  }
  // Subtle diagonal cloth drape folds
  fNCtx.fillStyle = 'rgba(105,115,240,0.45)';
  fNCtx.fillRect(0, 24, 128, 7);
  fNCtx.fillRect(0, 76, 128, 8);
  const fabricWeaveNormal = track(configureTex(fNC, false, aniso, 3, 3));

  // 25. Soft Ambient Occlusion Gradient Map
  const [aoC, aoCtx] = makeCanvas(128, 128);
  const aoGrad = aoCtx.createLinearGradient(0, 0, 0, 128);
  aoGrad.addColorStop(0, 'rgb(245,245,245)');
  aoGrad.addColorStop(0.5, 'rgb(255,255,255)');
  aoGrad.addColorStop(1, 'rgb(200,200,200)');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 128, 128);
  const surfaceAoSoft = track(configureTex(aoC, false, aniso, 1, 1));

  // 26. Stylized Realistic Face Albedo Map (eyes, brows, nose shade, natural skin tone)
  const [fcC, fcCtx] = makeCanvas(256, 256);
  fcCtx.fillStyle = '#e7b692';
  fcCtx.fillRect(0, 0, 256, 256);
  // Subtle cheek blush & jaw shading
  const jawShade = fcCtx.createLinearGradient(0, 150, 0, 256);
  jawShade.addColorStop(0, 'rgba(180,110,80,0)');
  jawShade.addColorStop(1, 'rgba(150,90,65,0.28)');
  fcCtx.fillStyle = jawShade;
  fcCtx.fillRect(0, 150, 256, 106);
  // Eyes & eyebrows centered around U=0.5 (face forward -Z in lathe UV)
  for (const ex of [104, 152]) {
    fcCtx.fillStyle = '#291d16';
    fcCtx.fillRect(ex - 12, 92, 24, 5); // brow
    fcCtx.fillStyle = '#f8fafc';
    fcCtx.beginPath();
    fcCtx.ellipse(ex, 112, 10, 5.5, 0, 0, Math.PI * 2);
    fcCtx.fill();
    fcCtx.fillStyle = '#1e1b18';
    fcCtx.beginPath();
    fcCtx.arc(ex, 112, 4.5, 0, Math.PI * 2);
    fcCtx.fill();
  }
  // Mouth subtle natural line
  fcCtx.strokeStyle = '#9f5f4e';
  fcCtx.lineWidth = 3.5;
  fcCtx.beginPath();
  fcCtx.moveTo(114, 154);
  fcCtx.quadraticCurveTo(128, 160, 142, 154);
  fcCtx.stroke();
  const shipperFaceAlbedo = track(configureTex(fcC, true, aniso, 1, 1));
  shipperFaceAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  shipperFaceAlbedo.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltAlbedo,
    asphaltNormal,
    roadRoughnessDry,
    roadRoughnessWet,
    sidewalkAlbedo,
    crosswalkAlbedo,
    grassAlbedo,
    facadeWarmAlbedo,
    facadeWarmEmissive,
    facadeGlassAlbedo,
    facadeGlassEmissive,
    brickAlbedo,
    brickNormal,
    woodCrateAlbedo,
    cardboardAlbedo,
    tireTreadAlbedo,
    tireTreadNormal,
    speedometerDial,
    shutterAlbedo,
    convenienceBandAlbedo,
    storeShelvesAlbedo,
    vnFlagAlbedo,
    tetBannerAlbedo,
    metalBrushedNormal,
    metalBrushedRoughness,
    leatherGrainNormal,
    plasticPebbleNormal,
    fabricWeaveNormal,
    surfaceAoSoft,
    shipperFaceAlbedo,
    dispose: () => {
      for (const tex of created) {
        tex.dispose();
      }
    },
  };
}
