import * as THREE from 'three';
import { BuildingKind } from '../../types';
import { AssetManager, ensureUv2 } from '../AssetManager';
import { createSignCanvasTexture } from '../textures/ProceduralTextures';

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  minY?: number;
}

export interface BuiltBuildingResult {
  group: THREE.Group;
  collider: BuildingCollider;
}

export interface BuildingPlacementConfig {
  kind: BuildingKind;
  x: number;
  z: number;
  rotY: number;
  label: string;
  accentHex?: number;
  variant?: number;
}

/**
 * Architectural 3D city buildings inspired by Vietnamese townhouses,
 * 24h convenience stores with stocked interior shelves & loading ramps,
 * white/grey corner-balcony apartments, red-brick fire-escape corner blocks
 * with sidewalk pipe scaffolding, and chamfered-canopy gas stations.
 */
export function buildCityBuilding(
  cfg: BuildingPlacementConfig,
  assets: AssetManager,
  maxAnisotropy: number
): BuiltBuildingResult {
  const group = new THREE.Group();
  group.name = `building_${cfg.kind}`;
  group.position.set(cfg.x, 0.14, cfg.z);
  group.rotation.y = cfg.rotY;

  const variant = cfg.variant ?? Math.abs(Math.round(cfg.x + cfg.z));

  const warmWallMat = assets.getOrCreateMaterial('bld_warm_facade', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.facadeWarmAlbedo,
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.35,
      emissiveMap: assets.textures.facadeWarmEmissive,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      roughness: 0.78,
    });
    m.userData.shared = true;
    m.userData.nightWindowMat = true;
    return m;
  });

  const glassWallMat = assets.getOrCreateMaterial('bld_glass_facade', () => {
    const m = new THREE.MeshPhysicalMaterial({
      map: assets.textures.facadeGlassAlbedo,
      emissiveMap: assets.textures.facadeGlassEmissive,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      roughness: 0.2,
      metalness: 0.35,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    });
    m.userData.shared = true;
    m.userData.nightWindowMat = true;
    return m;
  });

  const brickMat = assets.getOrCreateMaterial('bld_brick', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.brickAlbedo,
      normalMap: assets.textures.brickNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.42,
      roughness: 0.86,
    });
    m.userData.shared = true;
    return m;
  });

  const shutterMat = assets.getOrCreateMaterial('bld_shutter', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.shutterAlbedo,
      normalMap: assets.textures.metalBrushedNormal,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.52,
      metalness: 0.55,
    });
    m.userData.shared = true;
    return m;
  });

  const darkTrimMat = assets.getOrCreateMaterial('bld_dark_trim', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x242d3c,
      roughness: 0.5,
      metalness: 0.35,
    });
    m.userData.shared = true;
    return m;
  });

  const whiteTrimMat = assets.getOrCreateMaterial('bld_white_trim', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.3,
      roughness: 0.65,
    });
    m.userData.shared = true;
    return m;
  });

  const steelPipeMat = assets.getOrCreateMaterial('bld_steel_pipe', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      normalMap: assets.textures.metalBrushedNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      metalness: 0.72,
      roughness: 0.32,
    });
    m.userData.shared = true;
    return m;
  });

  const concreteMat = assets.getOrCreateMaterial('bld_concrete', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xc2c8d0,
      aoMap: assets.textures.surfaceAoSoft,
      aoMapIntensity: 0.35,
      roughness: 0.84,
    });
    m.userData.shared = true;
    return m;
  });

  const glassDoorMat = assets.getOrCreateMaterial('bld_glass_door', () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.24,
      roughness: 0.12,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    m.userData.shared = true;
    return m;
  });

  const vnFlagMat = assets.getOrCreateMaterial('bld_vn_flag', () => {
    const m = new THREE.MeshStandardMaterial({
      map: assets.textures.vnFlagAlbedo,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    m.userData.shared = true;
    return m;
  });

  const acMat = assets.getOrCreateMaterial('bld_ac_unit', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      normalMap: assets.textures.plasticPebbleNormal,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughness: 0.52,
    });
    m.userData.shared = true;
    return m;
  });

  const lanternMat = assets.getOrCreateMaterial('bld_tet_lantern', () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    m.userData.shared = true;
    return m;
  });

  const acGeo = assets.getOrCreateGeometry('bld_ac_geo', () => {
    const g = new THREE.BoxGeometry(0.78, 0.54, 0.34);
    g.userData.shared = true;
    return g;
  });
  const acFanGeo = assets.getOrCreateGeometry('bld_ac_fan_geo', () => {
    const g = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 10);
    g.rotateX(Math.PI / 2);
    g.userData.shared = true;
    return g;
  });
  const lanternGeo = assets.getOrCreateGeometry('bld_lantern_geo', () => {
    const g = new THREE.SphereGeometry(0.24, 8, 6);
    g.scale(1, 1.25, 1);
    g.userData.shared = true;
    return g;
  });
  const flagGeo = assets.getOrCreateGeometry('bld_flag_geo', () => {
    const g = new THREE.PlaneGeometry(1.05, 0.68);
    g.userData.shared = true;
    return g;
  });

  let width = 10;
  let depth = 9;
  let height = 10;

  const addShopSign = (
    title: string,
    sub: string,
    bg: string,
    fg: string,
    accent: string,
    w: number,
    h: number,
    yPos: number,
    zPos: number
  ) => {
    const signTex = assets.registerTexture(
      createSignCanvasTexture(title, sub, bg, fg, accent, maxAnisotropy)
    );
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.32,
    });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), signMat);
    signBox.position.set(0, yPos, zPos);
    group.add(signBox);
  };

  switch (cfg.kind) {
    case 'townhouse': {
      // Authentic Vietnamese old shophouse: porch steps + motorbike ramp, rolling shutter, wooden/glass shop door,
      // steel awning struts, upper iron security cages ("chuồng cọp"), AC condenser w/ fan grille, corrugated roof, VN flag, Tết lanterns
      width = 8.2;
      depth = 10;
      height = 12.8;
      const body = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), warmWallMat);
      body.position.y = height * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      // Ground concrete porch step + angled motorbike ramp
      const porchStep = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, 0.26, 1.15)), concreteMat);
      porchStep.position.set(0, 0.13, depth * 0.5 + 0.55);
      const bikeRamp = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(1.6, 0.16, 0.65)), concreteMat);
      bikeRamp.position.set(-1.6, 0.08, depth * 0.5 + 1.25);
      bikeRamp.rotation.x = 0.28;

      const shutterFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.25, 0.2), darkTrimMat);
      shutterFrame.position.set(-1.6, 1.82, depth * 0.5 + 0.06);
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(3.35, 3.05, 0.22), shutterMat);
      shutter.position.set(-1.6, 1.76, depth * 0.5 + 0.08);

      const shopDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.15, 0.2), darkTrimMat);
      shopDoorFrame.position.set(2.05, 1.78, depth * 0.5 + 0.06);
      const shopDoor = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.95, 0.22), glassDoorMat);
      shopDoor.position.set(2.05, 1.72, depth * 0.5 + 0.08);
      const doorMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.95, 0.24), darkTrimMat);
      doorMullion.position.set(2.05, 1.72, depth * 0.5 + 0.08);

      const awningMat = new THREE.MeshStandardMaterial({
        color: variant % 2 === 0 ? 0x15803d : 0xb91c1c,
        normalMap: assets.textures.fabricWeaveNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.68,
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.14, 1.95), awningMat);
      awning.position.set(0, 3.62, depth * 0.5 + 0.9);
      awning.rotation.x = 0.24;
      // Diagonal steel awning struts
      for (const sx of [-width * 0.42, 0, width * 0.42]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.45), darkTrimMat);
        strut.position.set(sx, 3.32, depth * 0.5 + 0.62);
        strut.rotation.x = -0.38;
        group.add(strut);
      }

      // Upper floor balconies + vertical bars + iron "chuồng cọp" security cage on 2nd floor
      for (const by of [6.5, 9.9]) {
        const balc = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width * 0.78, 0.22, 1.1)), concreteMat);
        balc.position.set(0, by - 0.32, depth * 0.5 + 0.52);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.08, 1.12), darkTrimMat);
        topRail.position.set(0, by + 0.55, depth * 0.5 + 0.52);
        group.add(balc, topRail);
        for (let rx = -width * 0.35; rx <= width * 0.35; rx += 0.55) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 5), darkTrimMat);
          bar.position.set(rx, by + 0.12, depth * 0.5 + 1.03);
          group.add(bar);
        }
        if (by > 9.0 && variant % 2 === 1) {
          // Projecting Vietnamese "chuồng cọp" iron security cage around upper balcony
          const cageTop = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.06, 1.08), darkTrimMat);
          cageTop.position.set(0, by + 1.95, depth * 0.5 + 0.52);
          group.add(cageTop);
          for (const cx of [-width * 0.36, -width * 0.12, width * 0.12, width * 0.36]) {
            const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.4, 5), darkTrimMat);
            vBar.position.set(cx, by + 1.25, depth * 0.5 + 1.02);
            group.add(vBar);
          }
        }
      }

      // Dual-fan AC condenser unit + grille ring + mounting bracket
      const acUnit = new THREE.Mesh(acGeo, acMat);
      acUnit.position.set(width * 0.34, 7.8, depth * 0.5 + 0.2);
      const acFan = new THREE.Mesh(acFanGeo, darkTrimMat);
      acFan.position.set(width * 0.32, 7.8, depth * 0.5 + 0.38);

      // Sloped corrugated tin roof overhang + side parapet walls
      const roofSlope = new THREE.Mesh(
        new THREE.CylinderGeometry(width * 0.58, width * 0.58, depth * 0.94, 3),
        shutterMat
      );
      roofSlope.rotation.x = Math.PI / 2;
      roofSlope.position.set(0, height + 0.8, 0);
      const roofEave = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.14, 1.2), shutterMat);
      roofEave.position.set(0, height - 0.1, depth * 0.5 + 0.5);
      roofEave.rotation.x = 0.2;

      // Vietnamese Flag on steel mast + Red Tết Lanterns under awning
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), steelPipeMat);
      flagPole.position.set(-width * 0.34, 4.9, depth * 0.5 + 0.52);
      flagPole.rotation.x = 0.55;
      const flag = new THREE.Mesh(flagGeo, vnFlagMat);
      flag.position.set(-width * 0.34, 5.15, depth * 0.5 + 0.92);
      flag.rotation.y = 0.45;
      flag.rotation.z = -0.22;

      for (const lx of [-2.4, 2.4]) {
        const lantern = new THREE.Mesh(lanternGeo, lanternMat);
        lantern.position.set(lx, 3.05, depth * 0.5 + 1.55);
        group.add(lantern);
      }

      group.add(
        body,
        porchStep,
        bikeRamp,
        shutterFrame,
        shutter,
        shopDoorFrame,
        shopDoor,
        doorMullion,
        awning,
        acUnit,
        acFan,
        roofSlope,
        roofEave,
        flagPole,
        flag
      );
      addShopSign(cfg.label.toUpperCase(), 'CHÚC MỪNG NĂM MỚI', '#7f1d1d', '#fde047', '#facc15', 6.4, 1.2, 4.65, depth * 0.5 + 0.24);
      break;
    }

    case 'house': {
      width = 9.2;
      depth = 8.6;
      height = 7.6;
      const base = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, 5.2, depth)), warmWallMat);
      base.position.y = 2.6;
      base.castShadow = true;
      base.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(width * 0.76, 2.8, 4),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
      );
      roof.position.y = 6.6;
      roof.rotation.y = Math.PI / 4;
      const porch = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(4.6, 0.24, 1.75)), concreteMat);
      porch.position.set(0, 3.0, depth * 0.5 + 0.82);
      const step = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(2.8, 0.22, 0.9)), concreteMat);
      step.position.set(0, 0.11, depth * 0.5 + 0.45);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.6, 0.2), darkTrimMat);
      door.position.set(0, 1.45, depth * 0.5 + 0.08);
      const flag = new THREE.Mesh(flagGeo, vnFlagMat);
      flag.position.set(2.2, 3.8, depth * 0.5 + 0.65);
      flag.rotation.y = -0.4;
      group.add(base, roof, porch, step, door, flag);
      break;
    }

    case 'apartment': {
      // Variant even: White/grey notched-corner modern apartment (reference image #5) with vertical pilaster fins, recessed stairwell glass shaft, corner balconies
      // Variant odd: Red-brick corner apartment block (reference image #10) with white exterior steel fire-escape stairs & sidewalk pipe scaffolding canopy
      const isBrickCorner = variant % 2 === 1;
      width = 16;
      depth = 12;
      height = 22.4;

      const tower = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(width, height, depth)),
        isBrickCorner ? brickMat : warmWallMat
      );
      tower.position.y = height * 0.5;
      tower.castShadow = true;
      tower.receiveShadow = true;

      if (!isBrickCorner) {
        // Vertical concrete corner pilasters & recessed central stairwell glass spine (reference image #5)
        for (const px of [-width * 0.5 + 0.45, width * 0.5 - 0.45]) {
          const fin = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(0.95, height + 0.3, depth + 0.35)), whiteTrimMat);
          fin.position.set(px, height * 0.5, 0);
          group.add(fin);
        }
        const stairShaft = new THREE.Mesh(new THREE.BoxGeometry(2.6, height - 3.6, 0.4), glassWallMat);
        stairShaft.position.set(0, height * 0.5 + 1.4, depth * 0.5 + 0.05);
        group.add(stairShaft);

        // Wrap-around notched-corner balconies with metal guardrails
        for (let floor = 1; floor <= 4; floor++) {
          for (const bx of [-width * 0.36, width * 0.36]) {
            const balc = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(4.6, 0.32, 2.5)), whiteTrimMat);
            balc.position.set(bx, floor * 4.2 + 0.6, depth * 0.5 + 0.52);
            const wallParapet = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(2.6, 0.72, 2.45)), whiteTrimMat);
            wallParapet.position.set(bx > 0 ? bx - 0.9 : bx + 0.9, floor * 4.2 + 1.05, depth * 0.5 + 0.52);
            const rail = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.1, 2.52), darkTrimMat);
            rail.position.set(bx, floor * 4.2 + 1.56, depth * 0.5 + 0.52);
            group.add(balc, wallParapet, rail);
          }
        }
      } else {
        // Brick corner building (reference image #10): white window lintels, exterior white fire-escape balconies + zigzag stair flights, and sidewalk scaffolding canopy!
        for (let floor = 1; floor <= 4; floor++) {
          const fy = floor * 4.2 + 1.2;
          for (const wx of [-5.0, -1.6, 1.8, 5.2]) {
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.3), whiteTrimMat);
            lintel.position.set(wx, fy + 1.1, depth * 0.5 + 0.08);
            const sill = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.35), whiteTrimMat);
            sill.position.set(wx, fy - 0.85, depth * 0.5 + 0.1);
            group.add(lintel, sill);
          }

          // White exterior steel fire-escape landing + guardrail on right facade (+X)
          const feDeck = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 4.6), whiteTrimMat);
          feDeck.position.set(width * 0.5 + 0.68, fy - 0.8, 0);
          const feRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 4.6), whiteTrimMat);
          feRail.position.set(width * 0.5 + 1.36, fy - 0.36, 0);
          group.add(feDeck, feRail);

          if (floor < 4) {
            // Diagonal stair stringer connecting floor -> floor + 1
            const stair = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 4.4), whiteTrimMat);
            stair.position.set(width * 0.5 + 0.72, fy + 1.25, 0);
            stair.rotation.x = floor % 2 === 0 ? 0.72 : -0.72;
            group.add(stair);
          }
        }

        // Sidewalk Steel Pipe Scaffolding Canopy over front entrance (matching reference #10)
        const scaffoldGreenMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.65 });
        const scDeck = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.42, 2.8), scaffoldGreenMat);
        scDeck.position.set(0, 3.65, depth * 0.5 + 1.35);
        const scTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.65, 0.24, 2.84), whiteTrimMat);
        scTrim.position.set(0, 3.92, depth * 0.5 + 1.35);
        group.add(scDeck, scTrim);
        for (const px of [-width * 0.45, -width * 0.15, width * 0.15, width * 0.45]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 3.55, 6), steelPipeMat);
          post.position.set(px, 1.77, depth * 0.5 + 2.55);
          const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 5), steelPipeMat);
          brace.position.set(px, 2.95, depth * 0.5 + 1.9);
          brace.rotation.x = 0.75;
          group.add(post, brace);
        }
      }

      const lobby = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 0.35), glassDoorMat);
      lobby.position.set(0, 1.95, depth * 0.5 + 0.1);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.32, 2.3), darkTrimMat);
      canopy.position.set(0, 3.9, depth * 0.5 + 1.08);
      const steps = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(7.2, 0.25, 1.3)), concreteMat);
      steps.position.set(0, 0.12, depth * 0.5 + 0.6);

      const roofCap = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width + 0.7, 0.92, depth + 0.7)), darkTrimMat);
      roofCap.position.y = height + 0.46;
      const penthouse = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(6.4, 2.2, 5.2)), concreteMat);
      penthouse.position.y = height + 1.5;

      group.add(tower, lobby, canopy, steps, roofCap, penthouse);
      break;
    }

    case 'office': {
      width = 16;
      depth = 14;
      height = 30;
      const core = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), glassWallMat);
      core.position.y = height * 0.5;
      core.castShadow = true;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 3.0, depth * 0.78), darkTrimMat);
      crown.position.y = height + 1.5;
      const entrance = new THREE.Mesh(new THREE.BoxGeometry(7.0, 4.2, 1.2), glassDoorMat);
      entrance.position.set(0, 2.1, depth * 0.5 + 0.4);
      group.add(core, crown, entrance);
      addShopSign('VN TECH TOWER', 'XUÂN BÍNH NGỌ', '#0f172a', '#f8fafc', '#38bdf8', 9.0, 1.8, 5.4, depth * 0.5 + 0.25);
      break;
    }

    case 'mall': {
      width = 24;
      depth = 18;
      height = 15;
      const main = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), concreteMat);
      main.position.y = height * 0.5;
      main.castShadow = true;
      const glassAtrium = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 1.2), glassDoorMat);
      glassAtrium.position.set(0, 6.2, depth * 0.5 + 0.35);
      const roofSign = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 1.2, depth + 0.5), darkTrimMat);
      roofSign.position.y = height + 0.6;
      group.add(main, glassAtrium, roofSign);
      addShopSign('SAIGON PLAZA', 'HỘI CHỢ XUÂN TẾT', '#7f1d1d', '#fde047', '#facc15', 13, 2.6, 13.6, depth * 0.5 + 0.45);
      break;
    }

    case 'supermarket': {
      width = 18;
      depth = 14;
      height = 9;
      const box = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), concreteMat);
      box.position.y = height * 0.5;
      box.castShadow = true;
      const shelvesBack = new THREE.Mesh(
        new THREE.PlaneGeometry(11.2, 3.6),
        new THREE.MeshStandardMaterial({
          map: assets.textures.storeShelvesAlbedo,
          emissiveMap: assets.textures.storeShelvesAlbedo,
          emissive: 0xffffff,
          emissiveIntensity: 0.48,
        })
      );
      shelvesBack.position.set(0, 1.9, depth * 0.5 + 0.14);
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.4, 2.2, depth + 0.4),
        new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 })
      );
      fascia.position.y = height - 0.6;
      group.add(box, shelvesBack, fascia);
      addShopSign('SIÊU THỊ XANH', 'SẮM TẾT ĐỦ ĐẦY', '#064e3b', '#ffffff', '#fde047', 11.5, 2.2, 7.6, depth * 0.5 + 0.35);
      break;
    }

    case 'restaurant': {
      width = 12;
      depth = 10;
      height = 8.6;
      const base = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), brickMat);
      base.position.y = height * 0.5;
      base.castShadow = true;
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 0.25), glassDoorMat);
      frontWin.position.set(0, 1.6, depth * 0.5 + 0.06);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.4, 0.3, 2.0),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
      );
      canopy.position.set(0, 3.6, depth * 0.5 + 0.9);
      canopy.rotation.x = 0.2;
      for (const lx of [-4.2, 0, 4.2]) {
        const l = new THREE.Mesh(lanternGeo, lanternMat);
        l.position.set(lx, 3.1, depth * 0.5 + 1.65);
        group.add(l);
      }
      group.add(base, frontWin, canopy);
      addShopSign(cfg.label.toUpperCase(), 'ẨM THỰC TẾT VIỆT', '#7f1d1d', '#fef08a', '#facc15', 9.2, 1.9, 6.2, depth * 0.5 + 0.24);
      break;
    }

    case 'cafe': {
      width = 10;
      depth = 9;
      height = 7.4;
      const body = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(width, height, depth)),
        new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.78 })
      );
      body.position.y = height * 0.5;
      body.castShadow = true;
      const glassWall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.3, 0.24), glassDoorMat);
      glassWall.position.set(0, 1.65, depth * 0.5 + 0.06);
      const patioDeck = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(width + 1.2, 0.16, 2.5)),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 })
      );
      patioDeck.position.set(0, 0.08, depth * 0.5 + 1.25);
      group.add(body, glassWall, patioDeck);
      addShopSign(cfg.label.toUpperCase(), 'CÀ PHÊ · TRÀ ĐÀO', '#292524', '#fef3c7', '#f59e0b', 7.8, 1.6, 5.2, depth * 0.5 + 0.24);
      break;
    }

    case 'convenience': {
      // 7-Eleven-style Convenience 24h (reference photos #8 & #19: Mansard roof + floodlights + 3-stripe fascia + stocked interior shelves + side delivery shutter ramp & safety bollards)
      width = 12.6;
      depth = 9.5;
      height = 5.8;
      const body = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), brickMat);
      body.position.y = height * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      // Mansard angled roof cap
      const mansardRoof = new THREE.Mesh(
        new THREE.CylinderGeometry(width * 0.62, width * 0.72, 1.25, 4),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 })
      );
      mansardRoof.rotation.y = Math.PI / 4;
      mansardRoof.position.y = height + 0.6;

      // Roof floodlight housings shining onto 3-stripe fascia
      for (const fx of [-3.6, 3.6]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.8), darkTrimMat);
        arm.position.set(fx, 5.25, depth * 0.5 + 0.45);
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.18, 0.28),
          new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.9 })
        );
        lamp.position.set(fx, 5.22, depth * 0.5 + 0.82);
        lamp.rotation.x = 0.55;
        group.add(arm, lamp);
      }

      // Iconic Orange-Green-Red Striped Fascia Band
      const bandMat = assets.getOrCreateMaterial('bld_conv_band', () => {
        const m = new THREE.MeshStandardMaterial({
          map: assets.textures.convenienceBandAlbedo,
          emissiveMap: assets.textures.convenienceBandAlbedo,
          emissive: 0xffffff,
          emissiveIntensity: 0.55,
          roughness: 0.3,
        });
        m.userData.shared = true;
        return m;
      });
      const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(width + 0.7, 1.18, depth + 0.7), bandMat);
      canopyBand.position.y = 4.35;

      // Visible bright stocked interior shelves behind aluminum-framed glass doors
      const shelvesFace = new THREE.Mesh(
        new THREE.PlaneGeometry(9.6, 3.1),
        new THREE.MeshStandardMaterial({
          map: assets.textures.storeShelvesAlbedo,
          emissiveMap: assets.textures.storeShelvesAlbedo,
          emissive: 0xffffff,
          emissiveIntensity: 0.7,
        })
      );
      shelvesFace.position.set(-0.6, 1.65, depth * 0.5 + 0.08);
      for (const mx of [-5.4, -2.2, 1.0, 4.2]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.25, 0.16), steelPipeMat);
        mullion.position.set(mx, 1.65, depth * 0.5 + 0.12);
        group.add(mullion);
      }

      // Right-side utility wing: rolling shutter + concrete ramp + handrail + dumpster
      const sideShutter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 2.8), shutterMat);
      sideShutter.position.set(width * 0.5 + 0.05, 1.65, -0.5);
      const loadingRamp = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(1.5, 0.35, 3.2)), concreteMat);
      loadingRamp.position.set(width * 0.5 + 0.75, 0.18, -0.5);
      const rampRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 3.1), steelPipeMat);
      rampRail.position.set(width * 0.5 + 1.4, 0.65, -0.5);
      const dumpster = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.05, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 })
      );
      dumpster.position.set(width * 0.5 + 0.75, 0.52, -3.1);

      // Yellow safety bollards along sidewalk entrance
      const bollardMat = assets.getOrCreateMaterial('bld_bollard', () => {
        const m = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
        m.userData.shared = true;
        return m;
      });
      const bollardGeo = assets.getOrCreateGeometry('bld_bollard_geo', () => {
        const g = new THREE.CylinderGeometry(0.11, 0.12, 0.85, 8);
        g.userData.shared = true;
        return g;
      });
      for (const bx of [-4.4, -1.6, 1.2, 4.0]) {
        const bol = new THREE.Mesh(bollardGeo, bollardMat);
        bol.position.set(bx, 0.42, depth * 0.5 + 1.15);
        group.add(bol);
      }

      group.add(body, mansardRoof, canopyBand, shelvesFace, sideShutter, loadingRamp, rampRail, dumpster);
      addShopSign('24H MINI MART', 'MỞ CỬA XUYÊN TẾT', '#064e3b', '#ffffff', '#f97316', 7.4, 1.25, 4.35, depth * 0.5 + 0.42);
      break;
    }

    case 'gas_station': {
      // Modern Blue-White Chamfered Canopy Gas Station (reference photos #16 & #17:
      // Stepped canopy roof, illuminated ceiling tiles, blue arched columns + fire extinguisher, fuel island curb, dual pumps w/ hoses, fire hydrant, speed bump)
      width = 16;
      depth = 12.6;
      height = 6.6;

      const canopyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28 });
      const canopyBlueMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const ledTrimMat = new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfacc15,
        emissiveIntensity: 1.35,
      });
      const ceilingGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.85,
      });

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.85, 9.8), canopyWhiteMat);
      canopy.position.set(0, 5.25, 1.2);
      canopy.castShadow = true;

      // Upper stepped chamfered roof cap
      const canopyCap = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.42, 9.1), canopyWhiteMat);
      canopyCap.position.set(0, 5.82, 1.2);

      const blueBand = new THREE.Mesh(new THREE.BoxGeometry(14.95, 0.4, 9.95), canopyBlueMat);
      blueBand.position.set(0, 5.02, 1.2);

      const ledRim = new THREE.Mesh(new THREE.BoxGeometry(15.02, 0.14, 10.02), ledTrimMat);
      ledRim.position.set(0, 5.65, 1.2);

      // Recessed illuminated ceiling light panels underneath canopy
      for (const lx of [-4.2, 0, 4.2]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 5.6), ceilingGlowMat);
        panel.position.set(lx, 4.8, 1.2);
        group.add(panel);
      }

      // Concrete raised fuel island base + yellow/black corner bumpers
      const islandCurb = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(10.8, 0.2, 2.2)), concreteMat);
      islandCurb.position.set(0, 0.1, 1.2);

      // Twin branded arch columns + fire extinguisher cylinders
      const redCylMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
      for (const px of [-4.2, 4.2]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.88, 4.8, 1.15), canopyBlueMat);
        col.position.set(px, 2.5, 1.2);
        const flare = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.45), canopyWhiteMat);
        flare.position.set(px, 4.55, 1.2);
        const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8), redCylMat);
        ext.position.set(px > 0 ? px - 0.52 : px + 0.52, 1.1, 1.2);
        group.add(col, flare, ext);
      }

      // Sculpted dual fuel dispensers + nozzle + rubber hose + digital price readout
      const hoseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
      for (const fx of [-2.0, 2.0]) {
        const pump = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 1.85, 0.64),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
        );
        pump.position.set(fx, 1.02, 1.2);
        const topHead = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.38, 0.72), canopyBlueMat);
        topHead.position.set(fx, 1.98, 1.2);
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.44, 0.68),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.95 })
        );
        screen.position.set(fx, 1.42, 1.2);
        const hose = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 6, 12, Math.PI), hoseMat);
        hose.position.set(fx + 0.5, 1.15, 1.2);
        hose.rotation.z = -Math.PI * 0.5;
        group.add(pump, topHead, screen, hose);
      }

      // Yellow-black speed bump strip & red fire hydrant
      const speedBump = new THREE.Mesh(
        new THREE.BoxGeometry(12.2, 0.09, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
      );
      speedBump.position.set(0, 0.045, 5.2);

      const hydrant = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 8), redCylMat);
      hydrant.position.set(6.4, 0.42, 4.6);
      const hydrantCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8), steelPipeMat);
      hydrantCap.position.set(6.4, 0.86, 4.6);

      const kiosk = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(8.4, 3.8, 4.2)), concreteMat);
      kiosk.position.set(0, 1.9, -4.2);
      const kioskGlass = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.4, 0.2), glassDoorMat);
      kioskGlass.position.set(0, 1.5, -2.05);

      group.add(
        canopy,
        canopyCap,
        blueBand,
        ledRim,
        islandCurb,
        speedBump,
        hydrant,
        hydrantCap,
        kiosk,
        kioskGlass
      );
      addShopSign('PETRO TẾT 24/7', 'ĐỔ XĂNG & NẠP NĂNG LƯỢNG', '#1e3a8a', '#ffffff', '#facc15', 11.4, 1.5, 5.4, 6.2);
      break;
    }

    case 'garage': {
      width = 15;
      depth = 12;
      height = 7.0;
      const body = new THREE.Mesh(ensureUv2(new THREE.BoxGeometry(width, height, depth)), brickMat);
      body.position.y = height * 0.5;
      body.castShadow = true;
      const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.0, 0.25), shutterMat);
      bayDoor.position.set(-2.5, 2.0, depth * 0.5 + 0.08);
      const officeWin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4, 0.25), glassDoorMat);
      officeWin.position.set(4.0, 1.8, depth * 0.5 + 0.08);
      group.add(body, bayDoor, officeWin);
      addShopSign('GARA SỬA XE', 'BẢO DƯỠNG ĐÓN XUÂN', '#1e3a8a', '#ffffff', '#f59e0b', 10.5, 1.8, 5.4, depth * 0.5 + 0.24);
      break;
    }

    case 'warehouse': {
      width = 20;
      depth = 15;
      height = 10.5;
      const hall = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(width, height, depth)),
        new THREE.MeshStandardMaterial({
          color: 0x64748b,
          normalMap: assets.textures.metalBrushedNormal,
          normalScale: new THREE.Vector2(0.3, 0.3),
          roughness: 0.62,
          metalness: 0.38,
        })
      );
      hall.position.y = height * 0.5;
      hall.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.8, depth + 0.5), darkTrimMat);
      roof.position.y = height + 0.4;
      for (const dx of [-5.2, 0, 5.2]) {
        const dock = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.8, 0.25), shutterMat);
        dock.position.set(dx, 1.9, depth * 0.5 + 0.08);
        group.add(dock);
      }
      group.add(hall, roof);
      addShopSign('KHO HÀNG TẾT', 'PHÂN PHỐI ĐƠN TOÀN THÀNH PHỐ', '#0f172a', '#fde047', '#f97316', 12, 2.0, 7.6, depth * 0.5 + 0.24);
      break;
    }
  }

  const cos = Math.abs(Math.cos(cfg.rotY));
  const sin = Math.abs(Math.sin(cfg.rotY));
  const halfW = (width * cos + depth * sin) * 0.5;
  const halfD = (width * sin + depth * cos) * 0.5;

  return {
    group,
    collider: {
      minX: cfg.x - halfW,
      maxX: cfg.x + halfW,
      minZ: cfg.z - halfD,
      maxZ: cfg.z + halfD,
      height,
    },
  };
}

