import * as THREE from 'three';
import { AssetManager } from '../AssetManager';

export interface TrafficSignalVisual {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export function buildTreeModel(assets: AssetManager, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = assets.getOrCreateMaterial('env_trunk', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
    m.userData.shared = true;
    return m;
  });
  const leafDarkMat = assets.getOrCreateMaterial('env_leaf_dark', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
    m.userData.shared = true;
    return m;
  });
  const leafLightMat = assets.getOrCreateMaterial('env_leaf_light', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 });
    m.userData.shared = true;
    return m;
  });

  const trunkGeo = assets.getOrCreateGeometry('env_tree_trunk', () => {
    const geo = new THREE.CylinderGeometry(0.16, 0.25, 2.3, 6);
    geo.userData.shared = true;
    return geo;
  });
  const crownGeo = assets.getOrCreateGeometry('env_tree_crown', () => {
    const geo = new THREE.DodecahedronGeometry(1.35, 0);
    geo.userData.shared = true;
    return geo;
  });

  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.15;
  const crown1 = new THREE.Mesh(crownGeo, leafDarkMat);
  crown1.position.set(0, 3.1, 0);
  const crown2 = new THREE.Mesh(crownGeo, leafLightMat);
  crown2.scale.setScalar(0.75);
  crown2.position.set(0.42, 3.7, 0.3);

  g.add(trunk, crown1, crown2);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Potted Vietnamese Tết Tree: Hoa Mai Vàng (Golden Apricot) or Hoa Đào Hồng (Pink Peach Blossom)
 * using shared low-poly spheres and terracotta pot.
 */
export function buildTetBlossomPot(
  kind: 'mai' | 'dao',
  assets: AssetManager
): THREE.Group {
  const g = new THREE.Group();
  const potMat = assets.getOrCreateMaterial('tet_pot_mat', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
    m.userData.shared = true;
    return m;
  });
  const trunkMat = assets.getOrCreateMaterial('env_trunk', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
    m.userData.shared = true;
    return m;
  });
  const blossomMat = assets.getOrCreateMaterial(`tet_blossom_${kind}`, () => {
    const m = new THREE.MeshStandardMaterial({
      color: kind === 'mai' ? 0xfacc15 : 0xf472b6,
      emissive: kind === 'mai' ? 0xca8a04 : 0xdb2777,
      emissiveIntensity: 0.22,
      roughness: 0.45,
    });
    m.userData.shared = true;
    return m;
  });

  const pot = new THREE.Mesh(
    assets.getOrCreateGeometry('tet_pot_geo', () => {
      const geo = new THREE.CylinderGeometry(0.45, 0.32, 0.55, 8);
      geo.userData.shared = true;
      return geo;
    }),
    potMat
  );
  pot.position.y = 0.275;

  const trunk = new THREE.Mesh(
    assets.getOrCreateGeometry('tet_tree_trunk', () => {
      const geo = new THREE.CylinderGeometry(0.06, 0.1, 1.35, 6);
      geo.userData.shared = true;
      return geo;
    }),
    trunkMat
  );
  trunk.position.y = 1.05;

  const clusterGeo = assets.getOrCreateGeometry('tet_cluster_geo', () => {
    const geo = new THREE.DodecahedronGeometry(0.48, 0);
    geo.userData.shared = true;
    return geo;
  });
  const c1 = new THREE.Mesh(clusterGeo, blossomMat);
  c1.position.set(0, 1.82, 0);
  const c2 = new THREE.Mesh(clusterGeo, blossomMat);
  c2.scale.setScalar(0.75);
  c2.position.set(0.35, 1.62, 0.2);
  const c3 = new THREE.Mesh(clusterGeo, blossomMat);
  c3.scale.setScalar(0.72);
  c3.position.set(-0.34, 1.58, -0.18);

  g.add(pot, trunk, c1, c2, c3);
  return g;
}

/**
 * Festive Vietnamese Tết Welcome Arch Gate ("CHÚC MỪNG NĂM MỚI") spanning a boulevard.
 */
export function buildTetWelcomeArch(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const redPillarMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.25,
    metalness: 0.55,
    roughness: 0.3,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: assets.textures.tetBannerAlbedo,
    emissiveMap: assets.textures.tetBannerAlbedo,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
  });

  for (const px of [-7.6, 7.6]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 6.2, 10), redPillarMat);
    pillar.position.set(px, 3.1, 0);
    const goldBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.7, 10), goldMat);
    goldBase.position.set(px, 0.35, 0);
    const topLantern = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), goldMat);
    topLantern.position.set(px, 6.45, 0);
    g.add(pillar, goldBase, topLantern);
  }

  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.45, 0.7), redPillarMat);
  archBeam.position.set(0, 5.75, 0);
  const bannerFront = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.25), bannerMat);
  bannerFront.position.set(0, 5.75, 0.37);
  const bannerBack = bannerFront.clone();
  bannerBack.position.z = -0.37;
  bannerBack.rotation.y = Math.PI;
  const goldCrest = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.24, 0.85), goldMat);
  goldCrest.position.set(0, 6.55, 0);

  g.add(archBeam, bannerFront, bannerBack, goldCrest);
  return g;
}

/**
 * Traditional Vietnamese Tết Stall selling Bánh Chưng Xanh, Dưa Hấu Đỏ, & Lì Xì.
 */
export function buildTetMarketStall(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const woodMat = assets.getOrCreateMaterial('env_wood', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    m.userData.shared = true;
    return m;
  });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const banhChungMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  const watermelonMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45 });

  const table = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.4), woodMat);
  table.position.y = 0.45;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.35, 1.46), redMat);
  cloth.position.y = 0.74;

  for (const px of [-1.75, 1.75]) {
    for (const pz of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), woodMat);
      post.position.set(px, 1.35, pz);
      g.add(post);
    }
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 1.8), redMat);
  awning.position.set(0, 2.72, 0.05);
  awning.rotation.x = 0.18;

  // Stacked Bánh Chưng & Dưa Hấu Tết
  for (let i = 0; i < 3; i++) {
    const bc = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), banhChungMat);
    bc.position.set(-1.1 + i * 0.48, 0.98, 0);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.15, 0.04), goldMat);
    tie.position.copy(bc.position);
    g.add(bc, tie);
  }
  for (let w = 0; w < 3; w++) {
    const melon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), watermelonMat);
    melon.scale.set(1.15, 0.95, 0.95);
    melon.position.set(0.65 + w * 0.48, 1.1, 0.05);
    const sticker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), redMat);
    sticker.position.set(0.65 + w * 0.48, 1.14, 0.26);
    g.add(melon, sticker);
  }

  g.add(table, cloth, awning);
  return g;
}

export function buildBushAndPlanter(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const potMat = assets.getOrCreateMaterial('env_planter', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    m.userData.shared = true;
    return m;
  });
  const bushMat = assets.getOrCreateMaterial('env_bush', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
    m.userData.shared = true;
    return m;
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.68), potMat);
  box.position.y = 0.2;
  const bushA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), bushMat);
  bushA.position.set(-0.35, 0.56, 0);
  const bushB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), bushMat);
  bushB.position.set(0.32, 0.58, 0);
  g.add(box, bushA, bushB);
  return g;
}

export function buildStreetBench(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const woodMat = assets.getOrCreateMaterial('env_wood', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    m.userData.shared = true;
    return m;
  });
  const ironMat = assets.getOrCreateMaterial('env_iron', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
    m.userData.shared = true;
    return m;
  });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.5), woodMat);
  seat.position.y = 0.46;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 0.07), woodMat);
  back.position.set(0, 0.72, -0.22);
  back.rotation.x = -0.15;
  for (const lx of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.46), ironMat);
    leg.position.set(lx, 0.23, 0);
    g.add(leg);
  }
  g.add(seat, back);
  return g;
}

export function buildTrashBin(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const binMat = assets.getOrCreateMaterial('env_bin', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
    m.userData.shared = true;
    return m;
  });
  const lidMat = assets.getOrCreateMaterial('env_bin_lid', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    m.userData.shared = true;
    return m;
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.82, 8), binMat);
  body.position.y = 0.41;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 8), lidMat);
  cap.position.y = 0.86;
  g.add(body, cap);
  return g;
}

export function buildFenceSegment(assets: AssetManager, length = 4): THREE.Group {
  const g = new THREE.Group();
  const metalMat = assets.getOrCreateMaterial('env_fence', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.7 });
    m.userData.shared = true;
    return m;
  });
  for (let x = -length * 0.5; x <= length * 0.5; x += 2) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), metalMat);
    post.position.set(x, 0.45, 0);
    g.add(post);
  }
  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, 0.05), metalMat);
  rail1.position.y = 0.78;
  const rail2 = rail1.clone();
  rail2.position.y = 0.42;
  g.add(rail1, rail2);
  return g;
}

export function buildTrafficSign(kind: 'oneway' | 'speed50' | 'stop', assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const poleMat = assets.getOrCreateMaterial('env_pole', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.75 });
    m.userData.shared = true;
    return m;
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.7, 6), poleMat);
  pole.position.y = 1.35;
  const signColor = kind === 'stop' ? 0xdc2626 : kind === 'oneway' ? 0x2563eb : 0xfacc15;
  const board = new THREE.Mesh(
    kind === 'speed50'
      ? new THREE.CylinderGeometry(0.34, 0.34, 0.05, 10)
      : new THREE.BoxGeometry(0.62, 0.62, 0.05),
    new THREE.MeshStandardMaterial({ color: signColor, roughness: 0.35 })
  );
  if (kind === 'speed50') board.rotation.x = Math.PI / 2;
  board.position.set(0, 2.55, 0.04);
  g.add(pole, board);
  return g;
}

export function buildUtilityPole(assets: AssetManager): THREE.Group {
  const g = new THREE.Group();
  const poleMat = assets.getOrCreateMaterial('env_util_pole', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
    m.userData.shared = true;
    return m;
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 6), poleMat);
  pole.position.y = 3.6;
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.12), poleMat);
  crossArm.position.y = 6.7;
  g.add(pole, crossArm);
  return g;
}

export function buildTrafficSignalPole(assets: AssetManager): TrafficSignalVisual {
  const group = new THREE.Group();
  const poleMat = assets.getOrCreateMaterial('env_signal_pole', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    m.userData.shared = true;
    return m;
  });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.8, 8), poleMat);
  post.position.y = 2.4;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat);
  arm.position.set(1.2, 4.65, 0);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.34), poleMat);
  housing.position.set(2.1, 4.35, 0);

  const redMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xef4444, emissiveIntensity: 0 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xf59e0b, emissiveIntensity: 0 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x052e16, emissive: 0x22c55e, emissiveIntensity: 1.8 });

  const lampGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const redLamp = new THREE.Mesh(lampGeo, redMat);
  redLamp.position.set(2.1, 4.72, 0.18);
  const amberLamp = new THREE.Mesh(lampGeo, amberMat);
  amberLamp.position.set(2.1, 4.35, 0.18);
  const greenLamp = new THREE.Mesh(lampGeo, greenMat);
  greenLamp.position.set(2.1, 3.98, 0.18);

  const redBack = redLamp.clone();
  redBack.position.z = -0.18;
  const amberBack = amberLamp.clone();
  amberBack.position.z = -0.18;
  const greenBack = greenLamp.clone();
  greenBack.position.z = -0.18;

  group.add(post, arm, housing, redLamp, amberLamp, greenLamp, redBack, amberBack, greenBack);

  return { group, redMat, amberMat, greenMat };
}
