import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OpenWorldAudio } from './audio/OpenWorldAudio';
import {
  bindVisibilityPause,
  createAdaptiveQualityController,
  detectDevicePerfProfile,
  disposeObject3DDeep,
  getCappedPixelRatio,
  releaseWebGLRenderer,
  resizeRendererIfChanged,
  TARGET_FRAME_INTERVAL_MS,
} from '../utils/mobilePerf';
import {
  formatVnd,
  getDistrictAt,
  HOSPITAL_RESPAWN,
  LANDMARKS,
  LANE_OFFSET,
  MISSIONS,
  NPC_PROFILES,
  OUTFITS,
  PLAYER_START_POS,
  POLICE_STATION_SPAWN,
  PROPERTY_ASSETS,
  ROAD_HALF,
  SIDEWALK_HEIGHT,
  WORLD_HALF_SIZE,
} from './data/cityConfig';
import {
  animateLowPolyCharacter,
  buildLowPolyCharacter,
  LOWPOLY_NPC_STYLES,
  LowPolyCharacterRig,
} from './lowpoly/buildLowPolyCharacters';
import { buildLowPolyCity } from './lowpoly/buildLowPolyCity';
import { buildLowPolyVehicle, LowPolyVehicleRig } from './lowpoly/buildLowPolyVehicles';
import { makeFlatMat, makeFlatPolyBall, makeFlatPrism, makeFlatRing } from './lowpoly/lowPolyGeo';
import { saveOpenWorldSave } from './storage/openWorldSave';
import {
  ActiveMissionState,
  ChatMessage,
  DrivableVehicleKind,
  InteractPrompt,
  MinimapBlip,
  OpenWorldHudSnapshot,
  OpenWorldSaveData,
  OpenWorldSettings,
  RadioStation,
  WeatherMode,
  WorldBoxCollider,
} from './types';
import { OpenWorldHud, TouchInputRef } from './ui/OpenWorldHud';
import { ActiveModalType, OpenWorldModals } from './ui/OpenWorldModals';

interface VehicleEntity {
  id: string;
  kind: DrivableVehicleKind;
  label: string;
  rig: LowPolyVehicleRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  maxSpeed: number;
  fuel: number;
  isAiTraffic: boolean;
  isPolice: boolean;
  axis: 'x' | 'z';
  dir: 1 | -1; // +1 or -1 along axis
  laneCoord: number; // fixed road coordinate for axis
  turnCooldown: number;
  baseColorVariant: number;
}

interface PedestrianEntity {
  id: string;
  rig: LowPolyCharacterRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  patrolMinX: number;
  patrolMaxX: number;
  patrolMinZ: number;
  patrolMaxZ: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  profileId?: string;
}

interface OpenWorldGameProps {
  initialSave: OpenWorldSaveData;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  muted: boolean;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onReturnHome: (latestSave: OpenWorldSaveData) => void;
  onSaveChanged: (latestSave: OpenWorldSaveData) => void;
  onOpenViewer?: () => void;
}

const VEHICLE_LABELS: Record<DrivableVehicleKind, string> = {
  sedan: 'Sedan Đô Thị',
  taxi: 'Taxi Comfort',
  motorbike: 'Honda Wave',
  truck: 'Xe Tải Thành Phố',
  bus: 'Xe Buýt Đô Thị',
  police: 'Xe Cảnh Sát Tuần Tra',
};

const VEHICLE_MAX_SPEED: Record<DrivableVehicleKind, number> = {
  sedan: 24,
  taxi: 23,
  motorbike: 26,
  truck: 17,
  bus: 16,
  police: 27,
};

function makeLatheBeam(radiusBot: number, radiusTop: number, height: number): THREE.BufferGeometry {
  const geo = makeFlatPrism(radiusBot, radiusTop, height, 8);
  geo.translate(0, height * 0.5, 0);
  return geo;
}

function resolveCircleVsBoxes(
  x: number,
  z: number,
  radius: number,
  colliders: WorldBoxCollider[]
): { x: number; z: number; hit: boolean } {
  let rx = x;
  let rz = z;
  let hit = false;

  const limit = WORLD_HALF_SIZE - radius - 1.2;
  if (rx < -limit) { rx = -limit; hit = true; }
  if (rx > limit) { rx = limit; hit = true; }
  if (rz < -limit) { rz = -limit; hit = true; }
  if (rz > limit) { rz = limit; hit = true; }

  for (const b of colliders) {
    const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Inside box center fallback: push toward nearest edge
        const toMinX = Math.abs(rx - b.minX);
        const toMaxX = Math.abs(b.maxX - rx);
        const toMinZ = Math.abs(rz - b.minZ);
        const toMaxZ = Math.abs(b.maxZ - rz);
        const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
        if (m === toMinX) rx = b.minX - radius;
        else if (m === toMaxX) rx = b.maxX + radius;
        else if (m === toMinZ) rz = b.minZ - radius;
        else rz = b.maxZ + radius;
      }
    }
  }
  return { x: rx, z: rz, hit };
}

function segmentIntersectsBox(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: WorldBoxCollider
): number | null {
  // Slab intersection returning earliest t in [0..1]
  const dx = bx - ax;
  const dz = bz - az;
  let tmin = 0;
  let tmax = 1;
  if (Math.abs(dx) < 1e-6) {
    if (ax < box.minX || ax > box.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ax) * inv;
    let t2 = (box.maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (Math.abs(dz) < 1e-6) {
    if (az < box.minZ || az > box.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - az) * inv;
    let t2 = (box.maxZ - az) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}

function applyOutfitToRig(rig: LowPolyCharacterRig, outfitId: string): void {
  const outfit = OUTFITS.find((o) => o.id === outfitId) ?? OUTFITS[0];
  rig.topMat.color.setHex(outfit.topColor);
  rig.bottomMat.color.setHex(outfit.bottomColor);
  rig.accentMat.color.setHex(outfit.accentColor);
  rig.shoeMat.color.setHex(outfit.shoeColor);
}

export const OpenWorldGame: React.FC<OpenWorldGameProps> = ({
  initialSave,
  isFullscreen,
  fullscreenSupported,
  muted,
  onToggleFullscreen,
  onToggleMute,
  onReturnHome,
  onSaveChanged,
  onOpenViewer,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const saveRef = useRef<OpenWorldSaveData>(initialSave);
  const [saveUi, setSaveUi] = useState<OpenWorldSaveData>(initialSave);
  const [isReady, setIsReady] = useState(false);
  const [modal, setModal] = useState<ActiveModalType>('none');
  const modalRef = useRef<ActiveModalType>('none');
  modalRef.current = modal;

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const audioRef = useRef<OpenWorldAudio | null>(null);
  const touchInputRef = useRef<TouchInputRef>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    steer: 0,
    steerLeft: false,
    steerRight: false,
    throttle: 0,
    gas: false,
    brake: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    isLooking: false,
    pinchDelta: 0,
  });

  // Mutable simulation action hooks bridged from Three.js engine
  const actionsRef = useRef<{
    interact: () => void;
    horn: () => void;
    resetCamera: () => void;
    applyOutfit: (outfitId: string) => void;
    spawnOwnedVehicle: (kind: 'taxi' | 'motorbike' | 'sedan') => void;
    startMission: (missionId: string) => void;
    cancelMission: () => void;
    setWeatherNow: (w: WeatherMode) => void;
    setTimeNow: (h: number) => void;
    resetWorld: () => void;
    updateGraphicsQuality: (q: 'low' | 'medium' | 'high') => void;
    cycleRadio: () => void;
    submitChat: (msg: string) => void;
  } | null>(null);

  const [hud, setHud] = useState<OpenWorldHudSnapshot>({
    health: initialSave.health,
    maxHealth: 100,
    armor: 65,
    stamina: 100,
    cash: initialSave.cash,
    xp: initialSave.xp,
    wantedStars: 0,
    wantedCooldownRatio: 0,
    timeOfDayHours: initialSave.timeOfDayHours,
    weather: initialSave.weather,
    districtName: getDistrictAt(PLAYER_START_POS.x, PLAYER_START_POS.z).name,
    playerX: PLAYER_START_POS.x,
    playerZ: PLAYER_START_POS.z,
    playerHeading: PLAYER_START_POS.heading,
    speedKmh: 0,
    inVehicle: false,
    vehicleLabel: '',
    vehicleFuel: 100,
    radioStation: 'OFF',
    unreadMissions: Math.max(0, MISSIONS.length - initialSave.completedMissions.length),
    chatMessages: [],
    activeMission: null,
    interactPrompt: null,
    toast: null,
    npcDialogue: null,
    blips: [],
    bustedCount: 0,
    completedCount: initialSave.completedMissions.length,
    totalMissions: MISSIONS.length,
    muted,
    isPaused: false,
  });

  const persistSave = useCallback(
    (next: OpenWorldSaveData) => {
      saveRef.current = next;
      setSaveUi(next);
      saveOpenWorldSave(next);
      onSaveChanged(next);
    },
    [onSaveChanged]
  );

  // Sync volume/mute changes into audio engine
  useEffect(() => {
    audioRef.current?.setVolume(saveUi.settings.volume, muted);
  }, [saveUi.settings.volume, muted]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let cancelled = false;
    let cleanupFn: (() => void) | null = null;
    setIsReady(false);

    // Paint the pure black loading screen first frame, then immediately construct the 3D city
    const bootRafId = window.requestAnimationFrame(() => {
      if (cancelled || !mountRef.current) return;
      const audio = new OpenWorldAudio();
      audio.setVolume(saveRef.current.settings.volume, mutedRef.current);
      audioRef.current = audio;

    // Detect software WebGL safely for pixel-ratio / shadow pacing
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const isLowEndDevice =
      isSoftwareGl ||
      (typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 4) <= 4) ||
      window.innerWidth < 900;

    // Scene & Bright Sunny Sky Renderer
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x6ec6ff);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x9bd7ff, 0.0024);

    const perf = detectDevicePerfProfile(isSoftwareGl);
    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    const lastSize = { width, height };
    const camera = new THREE.PerspectiveCamera(56, width / height, 0.25, 620);

    const renderer = new THREE.WebGLRenderer({
      antialias: perf.enableAntialias && !isLowEndDevice,
      powerPreference: 'default',
    });
    const dprLimit =
      isSoftwareGl || perf.tier === 'low' || saveRef.current.settings.graphicsQuality === 'low'
        ? getCappedPixelRatio(0.85)
        : getCappedPixelRatio(1.0);
    renderer.setPixelRatio(dprLimit);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = `${width}px`;
    renderer.domElement.style.height = `${height}px`;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const enableInitShadows =
      perf.enableShadows && saveRef.current.settings.graphicsQuality !== 'low';
    renderer.shadowMap.enabled = enableInitShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    mount.appendChild(renderer.domElement);

    // Subtle studio environment reflection for glass/water pop
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Grounded golden-hour / urban daylight lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd7e8f7, 0x4f5646, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffead2, 2.15);
    sunLight.position.set(70, 88, 55);
    sunLight.castShadow = enableInitShadows;
    const initShadowRes = enableInitShadows ? Math.max(256, perf.shadowMapSize || 512) : 512;
    sunLight.shadow.mapSize.set(initShadowRes, initShadowRes);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 260;
    const sc = 96;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Subtle night headlight pool for driven vehicle
    const playerHeadLight = new THREE.SpotLight(0xfff6dc, 0, 38, Math.PI / 5, 0.48, 1.15);
    scene.add(playerHeadLight, playerHeadLight.target);

    // Build GTA Mobile semi-realistic urban city
    const city = buildLowPolyCity();
    scene.add(city.root);
    city.detailsGroup.visible = saveRef.current.settings.graphicsQuality !== 'low';

    // Lightweight pooled tire dust / exhaust smoke particles (InstancedMesh geodesic puffs)
    const DUST_COUNT = 28;
    const dustGeo = makeFlatPolyBall(0.42, 0, 0.14, 4);
    const dustMat = makeFlatMat(0xd4cfc4, {
      roughness: 0.95,
      transparent: true,
      opacity: 0.36,
    });
    dustMat.depthWrite = false;
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_COUNT);
    dustMesh.frustumCulled = false;
    const dustDummy = new THREE.Object3D();
    const dustPool = Array.from({ length: DUST_COUNT }, () => ({
      x: 0,
      y: -10,
      z: 0,
      vy: 0,
      life: 0,
      maxLife: 0.65,
      scale: 0.1,
    }));
    dustPool.forEach((_, i) => {
      dustDummy.position.set(0, -10, 0);
      dustDummy.scale.setScalar(0.01);
      dustDummy.updateMatrix();
      dustMesh.setMatrixAt(i, dustDummy.matrix);
    });
    let dustCursor = 0;
    let dustSpawnAccum = 0;
    scene.add(dustMesh);

    // Rain streak LineSegments particle field
    const rainCount = 600;
    const rainPos = new Float32Array(rainCount * 6);
    const rainOffsets: { x: number; y: number; z: number; spd: number }[] = [];
    for (let i = 0; i < rainCount; i++) {
      rainOffsets.push({
        x: (Math.random() - 0.5) * 68,
        y: Math.random() * 28,
        z: (Math.random() - 0.5) * 68,
        spd: 22 + Math.random() * 10,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.48,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    // Mission Waypoint 3D Beacon (faceted low-poly beam + ring)
    const beaconGroup = new THREE.Group();
    const beaconBeamMat = makeFlatMat(0xfacc15, {
      emissive: 0xfacc15,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.3,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });
    beaconBeamMat.depthWrite = false;
    const beaconBeam = new THREE.Mesh(makeLatheBeam(0.75, 0.28, 18), beaconBeamMat);
    const beaconRing = new THREE.Mesh(
      makeFlatRing(2.8, 0.16, 10),
      makeFlatMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.8, roughness: 0.2 })
    );
    beaconRing.position.y = 0.25;
    beaconGroup.add(beaconBeam, beaconRing);
    beaconGroup.visible = false;
    scene.add(beaconGroup);

    // Stylized Urban Player Character
    const playerRig = buildLowPolyCharacter(LOWPOLY_NPC_STYLES[0], 0);
    applyOutfitToRig(playerRig, saveRef.current.activeOutfitId);
    scene.add(playerRig.root);

    // Mutable Game State
    const RADIO_LIST: RadioStation[] = ['OFF', 'City FM', 'Sunset Vibe', 'Night Drive'];
    const state = {
      playerX: PLAYER_START_POS.x,
      playerY: SIDEWALK_HEIGHT,
      playerZ: PLAYER_START_POS.z,
      playerVy: 0,
      playerHeading: PLAYER_START_POS.heading,
      grounded: true,
      health: Math.max(20, saveRef.current.health || 100),
      armor: 65,
      stamina: 100,
      wantedStars: 0,
      wantedCooldown: 0,
      bustedCount: 0,
      activeVehicleId: null as string | null,
      timeOfDayHours: saveRef.current.timeOfDayHours,
      weather: saveRef.current.weather as WeatherMode,
      weatherTimer: 95,
      wetness: saveRef.current.weather === 'rain' ? 1 : 0,
      elapsedSec: 0,
      camYaw: PLAYER_START_POS.heading,
      camPitch: 0.24,
      camDist: 7.4,
      toastId: 0,
      toast: null as OpenWorldHudSnapshot['toast'],
      toastTimer: 0,
      npcDialogue: null as OpenWorldHudSnapshot['npcDialogue'],
      activeMissionId: 'story_1_welcome' as string | null,
      missionWpIdx: 0,
      missionRemainingSec: null as number | null,
      lastXPhase: 'red' as 'red' | 'amber' | 'green',
      lastZPhase: 'green' as 'red' | 'amber' | 'green',
      damageCooldown: 0,
      crimeCooldown: 0,
      incomeTimer: 60,
      radioIndex: 0,
      chatId: 0,
      chatMessages: [] as ChatMessage[],
      vehPitch: 0,
      vehRoll: 0,
      prevVehSpeed: 0,
      sectorCullTimer: 0,
    };

    // Start first uncompleted story mission automatically if fresh
    const firstPending = MISSIONS.find((m) => !saveRef.current.completedMissions.includes(m.id));
    state.activeMissionId = firstPending ? firstPending.id : null;
    if (firstPending?.timeLimitSec) state.missionRemainingSec = firstPending.timeLimitSec;

    const pushToast = (title: string, subtitle?: string, tone: 'gold' | 'info' | 'danger' = 'info') => {
      state.toastId += 1;
      state.toast = { id: state.toastId, title, subtitle, tone };
      state.toastTimer = 3.6;
    };

    // =====================================================================
    // SPAWN DRIVEABLE PARKED VEHICLES, AI TRAFFIC & POLICE CRUISERS
    // =====================================================================
    const vehicles: VehicleEntity[] = [];
    const spawnVehicle = (opts: {
      id: string;
      kind: DrivableVehicleKind;
      x: number;
      z: number;
      heading: number;
      variant?: number;
      isAiTraffic?: boolean;
      axis?: 'x' | 'z';
      dir?: 1 | -1;
      laneCoord?: number;
    }): VehicleEntity => {
      const rig = buildLowPolyVehicle(opts.kind, opts.variant ?? 0);
      rig.root.position.set(opts.x, 0.04, opts.z);
      rig.root.rotation.y = opts.heading;
      scene.add(rig.root);

      const entity: VehicleEntity = {
        id: opts.id,
        kind: opts.kind,
        label: VEHICLE_LABELS[opts.kind],
        rig,
        x: opts.x,
        z: opts.z,
        heading: opts.heading,
        speed: opts.isAiTraffic ? 6.5 : 0,
        maxSpeed: VEHICLE_MAX_SPEED[opts.kind],
        fuel: 100,
        isAiTraffic: Boolean(opts.isAiTraffic),
        isPolice: opts.kind === 'police',
        axis: opts.axis ?? 'z',
        dir: opts.dir ?? 1,
        laneCoord: opts.laneCoord ?? -30,
        turnCooldown: 1.5,
        baseColorVariant: opts.variant ?? 0,
      };
      vehicles.push(entity);
      return entity;
    };

    // Convenient parked starter vehicles right near player spawn & landmarks
    spawnVehicle({ id: 'parked_taxi_1', kind: 'taxi', x: -24, z: 36, heading: Math.PI * 0.5 });
    spawnVehicle({ id: 'parked_wave_1', kind: 'motorbike', x: -19, z: 42, heading: 0, variant: 1 });
    spawnVehicle({ id: 'parked_sedan_mall', kind: 'sedan', x: 38, z: 8, heading: 0, variant: 0 });
    spawnVehicle({ id: 'parked_truck_shop', kind: 'truck', x: -38, z: 12, heading: Math.PI, variant: 3 });
    spawnVehicle({ id: 'parked_bus_park', kind: 'bus', x: -2, z: -24, heading: -Math.PI * 0.5, variant: 2 });

    // Ambient AI Traffic circling grid avenues in right-hand lanes
    const trafficSeeds: [DrivableVehicleKind, 'x' | 'z', number, 1 | -1, number, number][] = [
      ['sedan', 'z', -30, 1, -55, 0],
      ['taxi', 'z', -30, -1, 45, 2],
      ['motorbike', 'z', 30, 1, -10, 1],
      ['sedan', 'z', 30, -1, 70, 4],
      ['truck', 'x', -30, 1, -48, 3],
      ['motorbike', 'x', -30, -1, 20, 5],
      ['sedan', 'x', 30, 1, 5, 1],
      ['bus', 'x', 30, -1, 52, 0],
      ['taxi', 'x', -90, 1, -20, 2],
      ['sedan', 'z', 90, -1, 10, 3],
    ];
    trafficSeeds.forEach(([kind, axis, roadC, dir, along, variant], idx) => {
      const laneOffset = dir === 1 ? -LANE_OFFSET : LANE_OFFSET;
      const x = axis === 'z' ? roadC + laneOffset : along;
      const z = axis === 'x' ? roadC - laneOffset : along;
      const heading =
        axis === 'z' ? (dir === 1 ? Math.PI : 0) : dir === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
      spawnVehicle({
        id: `ai_car_${idx}`,
        kind,
        x,
        z,
        heading,
        variant,
        isAiTraffic: true,
        axis,
        dir,
        laneCoord: roadC,
      });
    });

    // Police patrol cruisers (start roaming calmly, chase aggressively when wantedStars > 0)
    const policeSeeds: ['x' | 'z', number, 1 | -1, number][] = [
      ['x', -30, 1, 44],
      ['z', 30, -1, -42],
      ['x', 30, -1, -60],
    ];
    policeSeeds.forEach(([axis, roadC, dir, along], idx) => {
      const laneOffset = dir === 1 ? -LANE_OFFSET : LANE_OFFSET;
      const x = axis === 'z' ? roadC + laneOffset : along;
      const z = axis === 'x' ? roadC - laneOffset : along;
      const heading =
        axis === 'z' ? (dir === 1 ? Math.PI : 0) : dir === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
      spawnVehicle({
        id: `police_${idx}`,
        kind: 'police',
        x,
        z,
        heading,
        isAiTraffic: true,
        axis,
        dir,
        laneCoord: roadC,
      });
    });

    // =====================================================================
    // SPAWN NAMED INTERACTIVE NPCs & WALKING SIDEWALK PEDESTRIANS
    // =====================================================================
    const peds: PedestrianEntity[] = [];
    const namedPlacements: { profileId: string; x: number; z: number; heading: number }[] = [
      { profileId: 'npc_minh', x: 0, z: 14, heading: 0 },
      { profileId: 'npc_lan', x: -46.5, z: 4, heading: -Math.PI * 0.5 },
      { profileId: 'npc_tuan', x: 39, z: -2, heading: Math.PI * 0.5 },
      { profileId: 'npc_ba_hoa', x: 47, z: 47, heading: Math.PI },
      { profileId: 'npc_chu_nam', x: -12, z: 44, heading: Math.PI },
      { profileId: 'npc_an', x: 8, z: 11, heading: -Math.PI * 0.35 },
    ];
    namedPlacements.forEach((np, i) => {
      const style = LOWPOLY_NPC_STYLES[i % LOWPOLY_NPC_STYLES.length];
      const rig = buildLowPolyCharacter(style, i * 1.1);
      rig.root.position.set(np.x, SIDEWALK_HEIGHT, np.z);
      rig.root.rotation.y = np.heading;
      scene.add(rig.root);
      peds.push({
        id: np.profileId,
        rig,
        x: np.x,
        z: np.z,
        heading: np.heading,
        speed: 0,
        patrolMinX: np.x,
        patrolMaxX: np.x,
        patrolMinZ: np.z,
        patrolMaxZ: np.z,
        axis: 'x',
        dir: 1,
        profileId: np.profileId,
      });
    });

    // Ambient walking cartoon pedestrians along sidewalks
    const pedWalks: ['x' | 'z', number, number, number][] = [
      ['x', -19.5, -18, 18],
      ['x', 19.5, -18, 18],
      ['z', -19.5, -18, 18],
      ['z', 19.5, -18, 18],
      ['x', 40.5, -18, 18],
      ['x', -40.5, -18, 18],
      ['z', 40.5, -18, 18],
      ['z', -40.5, -18, 18],
      ['x', 40.5, 42, 74],
      ['x', -40.5, 42, 74],
    ];
    pedWalks.forEach(([axis, fixed, minC, maxC], i) => {
      const style = LOWPOLY_NPC_STYLES[(i + 2) % LOWPOLY_NPC_STYLES.length];
      const rig = buildLowPolyCharacter(style, i * 0.77);
      const start = (minC + maxC) * 0.5 + (i % 2 === 0 ? -4 : 4);
      const x = axis === 'x' ? start : fixed;
      const z = axis === 'z' ? start : fixed;
      rig.root.position.set(x, SIDEWALK_HEIGHT, z);
      scene.add(rig.root);
      peds.push({
        id: `walker_${i}`,
        rig,
        x,
        z,
        heading: axis === 'x' ? -Math.PI * 0.5 : Math.PI,
        speed: 1.45 + (i % 3) * 0.22,
        patrolMinX: axis === 'x' ? minC : fixed,
        patrolMaxX: axis === 'x' ? maxC : fixed,
        patrolMinZ: axis === 'z' ? minC : fixed,
        patrolMaxZ: axis === 'z' ? maxC : fixed,
        axis,
        dir: i % 2 === 0 ? 1 : -1,
      });
    });

    // =====================================================================
    // INPUT LISTENERS (Keyboard + Mouse Orbit Drag + Scroll Zoom)
    // =====================================================================
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      audio.unlock();
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) {
        e.preventDefault();
      }
      if (e.repeat) {
        keys.add(k);
        return;
      }
      keys.add(k);

      if (k === 'escape' || k === 'p') {
        if (state.npcDialogue) {
          state.npcDialogue = null;
        } else {
          setModal((prev) => (prev === 'none' ? 'pause' : 'none'));
        }
      } else if (k === 'i' || k === 'tab') {
        setModal((prev) => (prev === 'wardrobe' ? 'none' : 'wardrobe'));
      } else if (k === 'm') {
        setModal((prev) => (prev === 'missions' ? 'none' : 'missions'));
      } else if (k === 'f' || k === 'e') {
        if (modalRef.current === 'none') actionsRef.current?.interact();
      } else if (k === 'h' || k === 'r') {
        if (modalRef.current === 'none' && state.activeVehicleId) actionsRef.current?.horn();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let dragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== renderer.domElement) return;
      audio.unlock();
      dragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || modalRef.current !== 'none') return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      const sens = saveRef.current.settings.mouseSensitivity;
      state.camYaw -= dx * 0.0052 * sens;
      state.camPitch = THREE.MathUtils.clamp(state.camPitch + dy * 0.0038 * sens, 0.1, 0.78);
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (modalRef.current !== 'none') return;
      state.camDist = THREE.MathUtils.clamp(state.camDist + e.deltaY * 0.008, 4.2, 16.5);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    // Resize Observer with dimension deduplication
    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      if (w !== lastSize.width || h !== lastSize.height) {
        camera.fov = w / h < 1.25 ? 64 : 56;
        resizeRendererIfChanged(renderer, camera, w, h, lastSize);
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);
    onResize();

    // Helper: Find nearest interactable target
    const getNearestInteract = (): {
      prompt: InteractPrompt;
      exec: () => void;
    } | null => {
      if (state.activeVehicleId) {
        return {
          prompt: { key: 'F', label: 'Xuống xe', kind: 'vehicle' },
          exec: () => {
            const v = vehicles.find((veh) => veh.id === state.activeVehicleId);
            if (!v) return;
            v.speed *= 0.2;
            const exitX = v.x + Math.cos(v.heading) * (v.rig.halfWidth + 1.45);
            const exitZ = v.z - Math.sin(v.heading) * (v.rig.halfWidth + 1.45);
            const resolved = resolveCircleVsBoxes(exitX, exitZ, 0.45, city.colliders);
            state.playerX = resolved.x;
            state.playerZ = resolved.z;
            state.playerY = SIDEWALK_HEIGHT;
            state.activeVehicleId = null;
            playerRig.root.visible = true;
          },
        };
      }

      // Check nearby named NPCs first
      for (const ped of peds) {
        if (!ped.profileId) continue;
        const d = Math.hypot(ped.x - state.playerX, ped.z - state.playerZ);
        if (d < 3.4) {
          const prof = NPC_PROFILES.find((p) => p.id === ped.profileId)!;
          return {
            prompt: { key: 'E', label: `Nói chuyện: ${prof.name}`, kind: 'npc' },
            exec: () => {
              const line = prof.dialogue[Math.floor(Math.random() * prof.dialogue.length)];
              const hasUnfinishedMission =
                prof.missionId && !saveRef.current.completedMissions.includes(prof.missionId);
              state.npcDialogue = {
                name: prof.name,
                role: prof.role,
                text: line,
                missionId: hasUnfinishedMission ? prof.missionId : undefined,
              };
            },
          };
        }
      }

      // Check nearby vehicles
      let bestVeh: VehicleEntity | null = null;
      let bestVehDist = 4.2;
      for (const v of vehicles) {
        const d = Math.hypot(v.x - state.playerX, v.z - state.playerZ);
        if (d < bestVehDist) {
          bestVehDist = d;
          bestVeh = v;
        }
      }
      if (bestVeh) {
        return {
          prompt: { key: 'F', label: `Lên ${bestVeh.label}`, kind: 'vehicle' },
          exec: () => {
            state.activeVehicleId = bestVeh!.id;
            bestVeh!.isAiTraffic = false;
            playerRig.root.visible = false;
            state.camYaw = bestVeh!.heading;
            if (bestVeh!.isPolice && state.wantedStars < 2) {
              state.wantedStars = 2;
              state.wantedCooldown = 28;
              pushToast('Bị truy nã 2 sao!', 'Bạn vừa chiếm xe cảnh sát tuần tra!', 'danger');
            } else if (bestVeh!.id.startsWith('ai_car_') && state.wantedStars < 1) {
              state.wantedStars = 1;
              state.wantedCooldown = 20;
              pushToast('Truy nã 1 sao', 'Hãy cẩn thận với xe cảnh sát quanh đây!', 'danger');
            }
          },
        };
      }

      // Check landmarks
      for (const lm of LANDMARKS) {
        const d = Math.hypot(lm.interactX - state.playerX, lm.interactZ - state.playerZ);
        if (d < 5.2) {
          return {
            prompt: { key: 'E', label: lm.interactLabel, kind: lm.category === 'gas' ? 'gas' : lm.category === 'wardrobe' || lm.category === 'mall' ? 'wardrobe' : lm.category === 'hospital' ? 'hospital' : 'shop' },
            exec: () => {
              if (lm.category === 'wardrobe' || lm.category === 'mall') {
                setModal('wardrobe');
              } else if (lm.category === 'hospital') {
                state.health = 100;
                audio.playCashChime();
                pushToast('Đã hồi phục hoàn toàn', 'Bệnh viện Thành Phố chăm sóc miễn phí!', 'info');
              } else if (lm.category === 'shop' || lm.category === 'restaurant') {
                if (saveRef.current.cash >= 50000) {
                  persistSave({ ...saveRef.current, cash: saveRef.current.cash - 50000, health: 100 });
                  state.health = 100;
                  audio.playCashChime();
                  pushToast('Đã ăn uống no nê', 'Máu đầy 100% (-50.000₫)', 'gold');
                } else {
                  pushToast('Không đủ tiền mặt', 'Cần 50.000₫ để mua đồ ăn.', 'danger');
                }
              } else if (lm.category === 'gas') {
                if (saveRef.current.cash >= 150000) {
                  persistSave({ ...saveRef.current, cash: saveRef.current.cash - 150000 });
                  vehicles.forEach((v) => { v.fuel = 100; });
                  audio.playCashChime();
                  pushToast('Đổ đầy bình xăng', 'Tất cả phương tiện đã sẵn sàng (-150.000₫)', 'gold');
                } else {
                  pushToast('Không đủ tiền mặt', 'Cần 150.000₫ để đổ xăng & bảo dưỡng.', 'danger');
                }
              } else if (lm.category === 'police') {
                if (state.wantedStars > 0) {
                  const fine = state.wantedStars * 100000;
                  const nextCash = Math.max(0, saveRef.current.cash - fine);
                  persistSave({ ...saveRef.current, cash: nextCash });
                  state.wantedStars = 0;
                  state.wantedCooldown = 0;
                  pushToast('Đã xóa truy nã', `Nộp phạt ${formatVnd(fine)} tại Đồn Cảnh Sát.`, 'info');
                } else {
                  pushToast('Hồ sơ sạch sẽ', 'Bạn hiện không có lệnh truy nã nào.', 'info');
                }
              } else if (lm.category === 'park' || lm.category === 'skyscraper') {
                state.health = Math.min(100, state.health + 15);
                pushToast(lm.name, 'Không khí thành phố thật trong lành! (+15 HP)', 'info');
              }
            },
          };
        }
      }
      return null;
    };

    // Bridge React actions into live Three.js engine
    actionsRef.current = {
      interact: () => {
        const hit = getNearestInteract();
        if (hit) hit.exec();
      },
      horn: () => audio.playHorn(),
      applyOutfit: (outfitId) => applyOutfitToRig(playerRig, outfitId),
      spawnOwnedVehicle: (kind) => {
        const sx = state.playerX + Math.sin(state.playerHeading) * 3.8;
        const sz = state.playerZ + Math.cos(state.playerHeading) * 3.8;
        const existing = vehicles.find((v) => v.id === `owned_${kind}`);
        if (existing) {
          existing.x = sx;
          existing.z = sz;
          existing.heading = state.playerHeading;
          existing.speed = 0;
          existing.fuel = 100;
          existing.isAiTraffic = false;
        } else {
          spawnVehicle({
            id: `owned_${kind}`,
            kind,
            x: sx,
            z: sz,
            heading: state.playerHeading,
            variant: kind === 'sedan' ? 0 : kind === 'motorbike' ? 0 : 2,
          });
        }
        audio.playCashChime();
        pushToast('Đã gọi xe riêng', `${VEHICLE_LABELS[kind]} đã sẵn sàng ngay cạnh bạn!`, 'gold');
      },
      startMission: (missionId) => {
        const m = MISSIONS.find((x) => x.id === missionId);
        if (!m) return;
        state.activeMissionId = m.id;
        state.missionWpIdx = 0;
        state.missionRemainingSec = m.timeLimitSec ?? null;
        state.npcDialogue = null;
        pushToast(`Nhiệm vụ: ${m.title}`, m.description, 'info');
      },
      cancelMission: () => {
        state.activeMissionId = null;
        state.missionRemainingSec = null;
        pushToast('Đã hủy nhiệm vụ', undefined, 'info');
      },
      setWeatherNow: (w) => {
        state.weather = w;
      },
      setTimeNow: (h) => {
        state.timeOfDayHours = h;
      },
      updateGraphicsQuality: (q) => {
        const dpr = isSoftwareGl || q === 'low' ? getCappedPixelRatio(0.85) : getCappedPixelRatio(1.0);
        renderer.setPixelRatio(dpr);
        const shadowOn = !isSoftwareGl && !perf.isMobile && q !== 'low';
        renderer.shadowMap.enabled = shadowOn;
        sunLight.castShadow = shadowOn;
        const res = q === 'high' ? 1024 : 512;
        if (sunLight.shadow.mapSize.x !== res) {
          sunLight.shadow.mapSize.set(res, res);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
        city.detailsGroup.visible = q !== 'low';
        dustMesh.visible = q !== 'low';
      },
      cycleRadio: () => {
        audio.unlock();
        state.radioIndex = (state.radioIndex + 1) % RADIO_LIST.length;
        const st = RADIO_LIST[state.radioIndex];
        audio.setRadioStation(st);
        pushToast(`Radio: ${st}`, st === 'OFF' ? 'Đã tắt nhạc nền' : 'Đang phát kênh âm nhạc thành phố', 'info');
      },
      submitChat: (raw) => {
        const text = raw.trim();
        if (!text) return;
        const pushMsg = (author: string, msg: string, tone: 'system' | 'player' = 'system') => {
          state.chatId += 1;
          state.chatMessages = [...state.chatMessages.slice(-4), { id: state.chatId, author, text: msg, tone }];
        };
        if (text.startsWith('/')) {
          const cmd = text.toLowerCase();
          if (cmd === '/sunny' || cmd === '/clear') {
            state.weather = 'clear';
            pushMsg('Hệ thống', 'Đã đổi thời tiết sang Nắng đẹp.');
          } else if (cmd === '/rain') {
            state.weather = 'rain';
            pushMsg('Hệ thống', 'Đã bật Mưa rào.');
          } else if (cmd === '/day') {
            state.timeOfDayHours = 11.5;
            pushMsg('Hệ thống', 'Đã chuyển sang Buổi trưa.');
          } else if (cmd === '/sunset') {
            state.timeOfDayHours = 17.5;
            pushMsg('Hệ thống', 'Đã chuyển sang Hoàng hôn.');
          } else if (cmd === '/night') {
            state.timeOfDayHours = 21.5;
            pushMsg('Hệ thống', 'Đã chuyển sang Ban đêm.');
          } else if (cmd === '/repair') {
            state.health = 100;
            state.armor = 100;
            vehicles.forEach((v) => { v.fuel = 100; });
            pushMsg('Hệ thống', 'Đã hồi máu, giáp và đổ đầy xăng.');
          } else if (cmd === '/car') {
            actionsRef.current?.spawnOwnedVehicle('sedan');
            pushMsg('Hệ thống', 'Đã gọi GT Coupe tới ngay cạnh bạn!');
          } else {
            pushMsg('Hệ thống', 'Lệnh: /sunny /rain /day /sunset /night /car /repair');
          }
        } else {
          pushMsg('Bạn', text, 'player');
        }
      },
      resetCamera: () => {
        state.camYaw = state.playerHeading;
        state.camPitch = 0.28;
        state.camDist = state.activeVehicleId ? 8.6 : 7.4;
      },
      resetWorld: () => {
        state.playerX = PLAYER_START_POS.x;
        state.playerZ = PLAYER_START_POS.z;
        state.playerY = SIDEWALK_HEIGHT;
        state.playerHeading = PLAYER_START_POS.heading;
        state.activeVehicleId = null;
        state.health = 100;
        state.wantedStars = 0;
        state.wantedCooldown = 0;
        state.activeMissionId = MISSIONS[0].id;
        state.missionWpIdx = 0;
        state.missionRemainingSec = null;
        playerRig.root.visible = true;
        applyOutfitToRig(playerRig, 'street_classic');
        pushToast('Đã đặt lại thành phố', 'Chào mừng trở lại vạch xuất phát!', 'info');
      },
    };

    // Pre-compile shaders on hardware GPUs to prevent entry stutter (skip on slow software GL)
    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // safe fallback
      }
    }
    let lastTouchLookTime = -10;
    let warmedFrames = 0;

    // Main Animation Loop
    let rafId = 0;
    let isPausedHidden = typeof document !== 'undefined' && document.hidden;
    let lastRenderMs = 0;
    let lastTime = performance.now();
    let hudSyncTimer = 0;
    const camPosTarget = new THREE.Vector3();
    const camLookTarget = new THREE.Vector3();
    const daySky = new THREE.Color(0x6ec6ff);
    const sunsetSky = new THREE.Color(0xffb38a);
    const nightSky = new THREE.Color(0x0d172a);
    const cloudySky = new THREE.Color(0x7b8999);
    const tmpSky = new THREE.Color();
    const adaptiveCtrl = createAdaptiveQualityController(perf.tier, (nextTier) => {
      if (nextTier === 'low') {
        renderer.shadowMap.enabled = false;
        sunLight.castShadow = false;
        renderer.setPixelRatio(getCappedPixelRatio(0.85));
        city.detailsGroup.visible = false;
        dustMesh.visible = false;
      } else {
        renderer.setPixelRatio(getCappedPixelRatio(1.0));
      }
    });

    const loop = (now: number) => {
      if (cancelled || isPausedHidden) return;
      rafId = requestAnimationFrame(loop);
      if (now - lastRenderMs < TARGET_FRAME_INTERVAL_MS) return;
      const frameElapsed = lastRenderMs > 0 ? now - lastRenderMs : 33;
      lastRenderMs = now;
      adaptiveCtrl.recordFrameMs(frameElapsed, now);

      const rawDt = (now - lastTime) * 0.001;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      const paused = modalRef.current !== 'none';

      if (!paused) {
        state.elapsedSec += dt;
        state.damageCooldown = Math.max(0, state.damageCooldown - dt);
        state.crimeCooldown = Math.max(0, state.crimeCooldown - dt);
        if (state.toastTimer > 0) {
          state.toastTimer -= dt;
          if (state.toastTimer <= 0) state.toast = null;
        }

        // Passive business income every 75s
        state.incomeTimer -= dt;
        if (state.incomeTimer <= 0) {
          state.incomeTimer = 75;
          const totalIncome = PROPERTY_ASSETS.reduce(
            (sum, a) => (saveRef.current.ownedAssets.includes(a.id) ? sum + (a.incomePerCycle ?? 0) : sum),
            0
          );
          if (totalIncome > 0) {
            persistSave({ ...saveRef.current, cash: saveRef.current.cash + totalIncome });
            audio.playCashChime();
            pushToast('Thu nhập tài sản', `+${formatVnd(totalIncome)} từ bất động sản của bạn!`, 'gold');
          }
        }

        // Day/Night progression
        state.timeOfDayHours =
          (state.timeOfDayHours + dt * 0.032 * saveRef.current.settings.daySpeedMultiplier) % 24;

        // Automatic weather rotation if unlocked
        if (saveRef.current.settings.weatherLock === 'auto') {
          state.weatherTimer -= dt;
          if (state.weatherTimer <= 0) {
            state.weatherTimer = 65 + Math.random() * 45;
            const choices: WeatherMode[] = ['clear', 'clear', 'cloudy', 'rain'];
            state.weather = choices[Math.floor(Math.random() * choices.length)];
          }
        } else {
          state.weather = saveRef.current.settings.weatherLock;
        }

        const targetWet = state.weather === 'rain' ? 1 : 0;
        state.wetness = THREE.MathUtils.lerp(state.wetness, targetWet, dt * 0.8);

        // Compute sun arc & GTA golden-hour / urban sky gradient colors
        const h = state.timeOfDayHours;
        const sunAng = ((h - 6) / 12) * Math.PI;
        const sunElev = Math.sin(sunAng);
        const nightFactor = THREE.MathUtils.clamp((0.18 - sunElev) / 0.52, 0, 1);
        const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.16) / 0.36, 0, 1) * (1 - nightFactor * 0.45);

        tmpSky.copy(daySky);
        if (state.weather === 'cloudy' || state.weather === 'rain') {
          tmpSky.lerp(cloudySky, 0.72);
        }
        tmpSky.lerp(sunsetSky, sunsetFactor * 0.75);
        tmpSky.lerp(nightSky, nightFactor);
        skyColor.copy(tmpSky);

        const skyTopCol = new THREE.Color(0x2e6ba8);
        if (state.weather === 'cloudy' || state.weather === 'rain') skyTopCol.lerp(new THREE.Color(0x526070), 0.7);
        skyTopCol.lerp(new THREE.Color(0x4f4e7a), sunsetFactor * 0.65);
        skyTopCol.lerp(new THREE.Color(0x0b1220), nightFactor);

        const skyHorizCol = new THREE.Color(0xbad6eb);
        if (state.weather === 'cloudy' || state.weather === 'rain') skyHorizCol.lerp(new THREE.Color(0x7c8a99), 0.75);
        skyHorizCol.lerp(new THREE.Color(0xf5a462), sunsetFactor * 0.88);
        skyHorizCol.lerp(new THREE.Color(0x162238), nightFactor);

        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(skyHorizCol);
          const q = saveRef.current.settings.graphicsQuality;
          const baseFog = q === 'low' ? 0.0052 : q === 'medium' ? 0.0038 : 0.0029;
          scene.fog.density = baseFog + state.wetness * 0.0038 + nightFactor * 0.0018;
        }

        const sunDirVec = new THREE.Vector3(Math.cos(sunAng) * 95, Math.max(16, sunElev * 105 + 16), 52);
        sunLight.position.copy(sunDirVec);
        sunLight.intensity = THREE.MathUtils.lerp(
          state.weather === 'rain' ? 0.95 : 2.15,
          0.32,
          nightFactor
        );
        sunLight.color.setHex(nightFactor > 0.6 ? 0x93c5fd : sunsetFactor > 0.42 ? 0xffc68f : 0xfff7e6);
        hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.28, nightFactor);

        // Update city lights, sky dome, helicopter, fountain, wet roads
        const phases = city.updateDynamicWorld({
          elapsedSec: state.elapsedSec,
          nightFactor,
          sunsetFactor,
          wetness: state.wetness,
          lightCycleSec: state.elapsedSec,
          sunDir: sunDirVec,
          skyTop: skyTopCol,
          skyHorizon: skyHorizCol,
        });
        state.lastXPhase = phases.xPhase;
        state.lastZPhase = phases.zPhase;

        // Distance-based sector culling for Android 30-60 FPS
        state.sectorCullTimer += dt;
        if (state.sectorCullTimer >= 0.2) {
          state.sectorCullTimer = 0;
          const q = saveRef.current.settings.graphicsQuality;
          const cullDist = q === 'low' ? 115 : q === 'medium' ? 165 : 260;
          for (const sec of city.sectors) {
            const dist = Math.hypot(sec.x - state.playerX, sec.z - state.playerZ);
            sec.group.visible = dist < cullDist + sec.radius;
          }
        }

        // Rain streaks animation following player
        rainLines.visible = state.wetness > 0.15;
        if (rainLines.visible) {
          rainMat.opacity = 0.44 * state.wetness;
          const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < rainCount; i++) {
            const roItem = rainOffsets[i];
            roItem.y -= roItem.spd * dt;
            if (roItem.y < 0) roItem.y = 28;
            const bx = state.playerX + roItem.x;
            const bz = state.playerZ + roItem.z;
            const idx = i * 6;
            arr[idx] = bx;
            arr[idx + 1] = roItem.y;
            arr[idx + 2] = bz;
            arr[idx + 3] = bx - 0.16;
            arr[idx + 4] = roItem.y - 1.15;
            arr[idx + 5] = bz;
          }
          attr.needsUpdate = true;
        }

        // Player & Vehicle Input Processing
        const touch = touchInputRef.current;
        const activeVeh = state.activeVehicleId
          ? vehicles.find((v) => v.id === state.activeVehicleId) ?? null
          : null;

        if (!activeVeh) {
          // ON-FOOT CONTROLLER
          const forwardIn =
            (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
            (keys.has('s') || keys.has('arrowdown') ? 1 : 0) +
            touch.moveY;
          const rightIn =
            (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
            (keys.has('a') || keys.has('arrowleft') ? 1 : 0) +
            touch.moveX;
          const mag = Math.hypot(forwardIn, rightIn);
          const wantSprint = keys.has('shift') || touch.sprint;
          const sprinting = wantSprint && state.stamina > 4 && mag > 0.08;
          if (sprinting) {
            state.stamina = Math.max(0, state.stamina - dt * 18);
          } else {
            state.stamina = Math.min(100, state.stamina + dt * (mag > 0.08 ? 8 : 16));
          }
          const moveSpeed = sprinting ? 9.8 : 5.4;

          if (mag > 0.08) {
            const nf = forwardIn / Math.max(1, mag);
            const nr = rightIn / Math.max(1, mag);
            // Relative to camera yaw (-Z forward)
            const camFwdX = -Math.sin(state.camYaw);
            const camFwdZ = -Math.cos(state.camYaw);
            const camRightX = Math.cos(state.camYaw);
            const camRightZ = -Math.sin(state.camYaw);
            const wx = camFwdX * nf + camRightX * nr;
            const wz = camFwdZ * nf + camRightZ * nr;
            const targetHeading = Math.atan2(-wx, -wz);
            let diff = targetHeading - state.playerHeading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            state.playerHeading += diff * Math.min(1, dt * 11);

            state.playerX += wx * moveSpeed * dt;
            state.playerZ += wz * moveSpeed * dt;
          }

          // Jump + Gravity
          if ((keys.has(' ') || touch.jump) && state.grounded) {
            state.playerVy = 7.4;
            state.grounded = false;
            audio.playJump();
          }
          const groundY =
            Math.abs(state.playerX - Math.round(state.playerX / 60) * 60) < 23 &&
            Math.abs(state.playerZ - Math.round(state.playerZ / 60) * 60) < 23
              ? SIDEWALK_HEIGHT
              : 0.04;
          if (!state.grounded || state.playerY > groundY + 0.01) {
            state.playerVy -= 19.5 * dt;
            state.playerY += state.playerVy * dt;
            if (state.playerY <= groundY) {
              state.playerY = groundY;
              state.playerVy = 0;
              state.grounded = true;
            }
          } else {
            state.playerY = THREE.MathUtils.lerp(state.playerY, groundY, Math.min(1, dt * 14));
          }

          const res = resolveCircleVsBoxes(state.playerX, state.playerZ, 0.48, city.colliders);
          state.playerX = res.x;
          state.playerZ = res.z;

          playerRig.root.position.set(state.playerX, state.playerY, state.playerZ);
          playerRig.root.rotation.y = state.playerHeading;
          const pose = !state.grounded
            ? 'jump'
            : mag > 0.08
            ? sprinting
              ? 'run'
              : 'walk'
            : 'idle';
          animateLowPolyCharacter(playerRig, pose, state.elapsedSec);
          playerHeadLight.intensity = 0;
        } else {
          // DRIVING VEHICLE CONTROLLER (Keyboard + Mobile Gas/Brake/Joystick Steer)
          const gasPedal = touch.gas ? 1 : 0;
          const brakePedal = touch.brake ? -1 : 0;
          const joyThrottle = touch.gas || touch.brake ? 0 : touch.throttle;
          const throttleIn = Math.max(
            -1,
            Math.min(
              1,
              (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
                (keys.has('s') || keys.has('arrowdown') ? 1 : 0) +
                gasPedal +
                brakePedal +
                joyThrottle * 0.85
            )
          );
          const steerBtn = (touch.steerLeft ? 1 : 0) - (touch.steerRight ? 1 : 0);
          const steerIn = THREE.MathUtils.clamp(
            (keys.has('a') || keys.has('arrowleft') ? 1 : 0) -
              (keys.has('d') || keys.has('arrowright') ? 1 : 0) +
              steerBtn -
              touch.steer,
            -1,
            1
          );
          const handbrake = keys.has(' ');

          const accel = activeVeh.fuel > 0 ? 15.5 : 3.5;
          state.prevVehSpeed = activeVeh.speed;
          if (throttleIn > 0.05) {
            activeVeh.speed = Math.min(activeVeh.maxSpeed, activeVeh.speed + accel * throttleIn * dt);
            activeVeh.fuel = Math.max(0, activeVeh.fuel - dt * 0.45);
          } else if (throttleIn < -0.05) {
            if (activeVeh.speed > 0.4) {
              activeVeh.speed = Math.max(0, activeVeh.speed - 26 * dt);
            } else {
              activeVeh.speed = Math.max(-9, activeVeh.speed + accel * 0.65 * throttleIn * dt);
            }
          } else {
            activeVeh.speed *= Math.pow(0.28, dt);
          }
          if (handbrake) {
            activeVeh.speed *= Math.pow(0.06, dt);
          }

          const speedFactor = THREE.MathUtils.clamp(Math.abs(activeVeh.speed) / 5.5, 0, 1);
          const dirSign = activeVeh.speed >= -0.1 ? 1 : -1;
          activeVeh.heading += steerIn * 2.25 * speedFactor * dirSign * dt;

          const fx = -Math.sin(activeVeh.heading);
          const fz = -Math.cos(activeVeh.heading);
          activeVeh.x += fx * activeVeh.speed * dt;
          activeVeh.z += fz * activeVeh.speed * dt;

          // Subtle suspension body pitch (accel/brake) and roll (steering)
          const dv = (activeVeh.speed - state.prevVehSpeed) / Math.max(0.001, dt);
          const targetPitch = THREE.MathUtils.clamp(-dv * 0.0032, -0.045, 0.045);
          const targetRoll = THREE.MathUtils.clamp(-steerIn * speedFactor * 0.055, -0.065, 0.065);
          state.vehPitch = THREE.MathUtils.lerp(state.vehPitch, targetPitch, Math.min(1, dt * 8));
          state.vehRoll = THREE.MathUtils.lerp(state.vehRoll, targetRoll, Math.min(1, dt * 8));
          activeVeh.rig.bodyGroup.rotation.x = state.vehPitch;
          activeVeh.rig.bodyGroup.rotation.z = state.vehRoll;

          // Spawn lightweight tire dust puffs when moving briskly or braking/turning hard
          if (
            saveRef.current.settings.graphicsQuality !== 'low' &&
            Math.abs(activeVeh.speed) > 7 &&
            (handbrake || Math.abs(steerIn) > 0.45 || throttleIn > 0.5)
          ) {
            dustSpawnAccum += dt;
            if (dustSpawnAccum >= 0.065) {
              dustSpawnAccum = 0;
              for (const side of [-0.72, 0.72]) {
                const p = dustPool[dustCursor];
                dustCursor = (dustCursor + 1) % DUST_COUNT;
                const rx = Math.cos(activeVeh.heading) * side;
                const rz = -Math.sin(activeVeh.heading) * side;
                p.x = activeVeh.x - fx * 1.45 + rx;
                p.y = 0.24;
                p.z = activeVeh.z - fz * 1.45 + rz;
                p.vy = 0.65 + Math.random() * 0.4;
                p.life = 0.52 + Math.random() * 0.25;
                p.maxLife = p.life;
                p.scale = 0.35 + Math.random() * 0.28;
              }
            }
          }

          const colRad = Math.max(activeVeh.rig.halfWidth, activeVeh.rig.halfLength * 0.62);
          const res = resolveCircleVsBoxes(activeVeh.x, activeVeh.z, colRad, city.colliders);
          activeVeh.x = res.x;
          activeVeh.z = res.z;
          if (res.hit && Math.abs(activeVeh.speed) > 4) {
            audio.playCollision(Math.abs(activeVeh.speed) / 22);
            activeVeh.speed *= -0.3;
          }

          // Update wheel spin, steer pivots & brake lights
          for (const w of activeVeh.rig.wheels) w.rotation.x -= (activeVeh.speed * dt) / 0.34;
          for (const p of activeVeh.rig.frontSteerPivots) p.rotation.y = steerIn * 0.42;
          activeVeh.rig.setBraking(throttleIn < -0.1 || handbrake);
          activeVeh.rig.setTurnSignal(steerIn > 0.25 ? -1 : steerIn < -0.25 ? 1 : 0, state.elapsedSec);
          if (activeVeh.rig.setSirenActive) {
            activeVeh.rig.setSirenActive(state.wantedStars > 0, state.elapsedSec);
          }

          // Sync player location with driven vehicle
          state.playerX = activeVeh.x;
          state.playerZ = activeVeh.z;
          state.playerHeading = activeVeh.heading;

          // Auto-align chase camera softly behind vehicle ONLY after user finishes manual drag
          if (!dragging && !touch.isLooking && state.elapsedSec - lastTouchLookTime > 1.6 && Math.abs(activeVeh.speed) > 1.2) {
            let yawDiff = activeVeh.heading - state.camYaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            state.camYaw += yawDiff * Math.min(1, dt * 3.4);
          }

          // Speeding past police raises wanted level
          if (Math.abs(activeVeh.speed) > 19.5 && state.crimeCooldown <= 0) {
            const nearCop = vehicles.some(
              (c) => c.isPolice && c.id !== activeVeh.id && Math.hypot(c.x - activeVeh.x, c.z - activeVeh.z) < 28
            );
            if (nearCop && state.wantedStars < 3) {
              state.wantedStars += 1;
              state.wantedCooldown = 26;
              state.crimeCooldown = 6;
              pushToast(`Truy nã ${state.wantedStars} sao!`, 'Vượt quá tốc độ trước mặt cảnh sát!', 'danger');
            }
          }

          // Night headlights
          playerHeadLight.intensity = nightFactor > 0.2 ? 3.2 * nightFactor : 0;
          playerHeadLight.position.set(activeVeh.x + fx * 1.9, 1.0, activeVeh.z + fz * 1.9);
          playerHeadLight.target.position.set(activeVeh.x + fx * 22, 0.2, activeVeh.z + fz * 22);
        }

        // Update AI TRAFFIC & POLICE CRUISERS
        let closestCopDist = Infinity;
        for (const v of vehicles) {
          if (v.id === state.activeVehicleId) {
            v.rig.root.position.set(v.x, 0.04, v.z);
            v.rig.root.rotation.y = v.heading;
            continue;
          }

          const distToPlayer = Math.hypot(v.x - state.playerX, v.z - state.playerZ);
          if (v.isPolice) closestCopDist = Math.min(closestCopDist, distToPlayer);

          if (v.isPolice && state.wantedStars > 0) {
            // ACTIVE POLICE PURSUIT
            const dx = state.playerX - v.x;
            const dz = state.playerZ - v.z;
            const targetH = Math.atan2(-dx, -dz);
            let diff = targetH - v.heading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            v.heading += diff * Math.min(1, dt * 3.4);
            const chaseSpeed = 9 + state.wantedStars * 2.1;
            v.speed = THREE.MathUtils.lerp(v.speed, distToPlayer > 6 ? chaseSpeed : 4, dt * 2.5);
            v.x += -Math.sin(v.heading) * v.speed * dt;
            v.z += -Math.cos(v.heading) * v.speed * dt;
            const res = resolveCircleVsBoxes(v.x, v.z, 2.1, city.colliders);
            v.x = res.x;
            v.z = res.z;
            v.rig.setSirenActive?.(true, state.elapsedSec);

            // Check bust/collision damage when police catch player
            if (distToPlayer < 3.8 && state.damageCooldown <= 0) {
              if (!activeVeh || Math.abs(activeVeh.speed) < 3.5) {
                // BUSTED!
                const fine = state.wantedStars * 150000;
                persistSave({ ...saveRef.current, cash: Math.max(0, saveRef.current.cash - fine) });
                state.wantedStars = 0;
                state.wantedCooldown = 0;
                state.bustedCount += 1;
                state.activeVehicleId = null;
                playerRig.root.visible = true;
                state.playerX = POLICE_STATION_SPAWN.x;
                state.playerZ = POLICE_STATION_SPAWN.z;
                state.damageCooldown = 2.5;
                audio.playCollision(0.9);
                pushToast('Bị cảnh sát bắt giữ!', `Nộp phạt ${formatVnd(fine)} & về Đồn Cảnh Sát.`, 'danger');
              } else {
                state.health = Math.max(0, state.health - 12);
                state.damageCooldown = 1.2;
                audio.playCollision(0.8);
              }
            }
          } else if (v.isAiTraffic) {
            if (v.isPolice) v.rig.setSirenActive?.(false, state.elapsedSec);

            // Calm right-hand lane patrol obeying central intersection signals
            let targetSpeed = 7.2;
            const stopPhase = v.axis === 'z' ? state.lastZPhase : state.lastXPhase;
            if (stopPhase === 'red') {
              const along = v.axis === 'z' ? v.z : v.x;
              for (const rc of [-30, 30]) {
                const delta = (rc - along) * v.dir;
                if (delta > ROAD_HALF + 0.5 && delta < ROAD_HALF + 7.5) {
                  targetSpeed = 0;
                }
              }
            }
            // Slow down for player or vehicle right ahead
            const aheadX = v.x - Math.sin(v.heading) * 6.5;
            const aheadZ = v.z - Math.cos(v.heading) * 6.5;
            if (Math.hypot(aheadX - state.playerX, aheadZ - state.playerZ) < 4.5) {
              targetSpeed = 0;
            }
            for (const other of vehicles) {
              if (other.id === v.id) continue;
              if (Math.hypot(aheadX - other.x, aheadZ - other.z) < 4.2) {
                targetSpeed = Math.min(targetSpeed, 0.5);
                break;
              }
            }

            v.speed = THREE.MathUtils.lerp(v.speed, targetSpeed, dt * 4.2);
            const moveStep = v.speed * dt;
            if (v.axis === 'z') v.z += v.dir * moveStep;
            else v.x += v.dir * moveStep;

            // Clean U-turn / wrap at outer 500m city grid bounds
            const limit = 218;
            if (v.axis === 'z' && Math.abs(v.z) > limit) {
              v.dir = (v.dir === 1 ? -1 : 1) as 1 | -1;
              v.z = Math.sign(v.z) * limit;
              v.x = v.laneCoord + (v.dir === 1 ? -LANE_OFFSET : LANE_OFFSET);
            } else if (v.axis === 'x' && Math.abs(v.x) > limit) {
              v.dir = (v.dir === 1 ? -1 : 1) as 1 | -1;
              v.x = Math.sign(v.x) * limit;
              v.z = v.laneCoord - (v.dir === 1 ? -LANE_OFFSET : LANE_OFFSET);
            }

            v.heading =
              v.axis === 'z'
                ? v.dir === 1
                  ? Math.PI
                  : 0
                : v.dir === 1
                ? -Math.PI * 0.5
                : Math.PI * 0.5;
            v.rig.setBraking(targetSpeed < 1);
          }

          // Vehicle-to-Player collision when driving or on foot
          if (distToPlayer < 2.6 && state.damageCooldown <= 0 && !activeVeh && v.speed > 3) {
            state.health = Math.max(0, state.health - 15);
            state.damageCooldown = 1.0;
            audio.playCollision(0.75);
          } else if (activeVeh && distToPlayer < 3.1 && state.damageCooldown <= 0) {
            const impact = Math.abs(activeVeh.speed - v.speed);
            if (impact > 6) {
              audio.playCollision(Math.min(1, impact / 18));
              activeVeh.speed *= 0.45;
              v.speed *= 0.3;
              state.damageCooldown = 0.6;
              if (state.wantedStars < 2 && state.crimeCooldown <= 0) {
                state.wantedStars += 1;
                state.wantedCooldown = 22;
                state.crimeCooldown = 5;
                pushToast(`Truy nã ${state.wantedStars} sao!`, 'Va chạm giao thông nghiêm trọng!', 'danger');
              }
            }
          }

          for (const w of v.rig.wheels) w.rotation.x -= (v.speed * dt) / 0.34;
          v.rig.root.position.set(v.x, 0.04, v.z);
          v.rig.root.rotation.y = v.heading;
        }

        // Wanted level cooldown when player stays clear of police
        if (state.wantedStars > 0) {
          if (closestCopDist > 26) {
            state.wantedCooldown -= dt;
            if (state.wantedCooldown <= 0) {
              state.wantedStars = 0;
              state.wantedCooldown = 0;
              pushToast('Đã thoát truy nã!', 'Cảnh sát đã ngừng truy đuổi.', 'info');
            }
          } else {
            state.wantedCooldown = Math.max(state.wantedCooldown, 14);
          }
        }

        // Health depletion → Hospital respawn
        if (state.health <= 0) {
          state.health = 100;
          state.wantedStars = 0;
          state.wantedCooldown = 0;
          state.activeVehicleId = null;
          playerRig.root.visible = true;
          state.playerX = HOSPITAL_RESPAWN.x;
          state.playerZ = HOSPITAL_RESPAWN.z;
          persistSave({ ...saveRef.current, cash: Math.max(0, saveRef.current.cash - 100000), health: 100 });
          pushToast('Đưa về Bệnh Viện', 'Đã được cấp cứu hồi phục (-100.000₫ viện phí).', 'danger');
        }

        // Pedestrian sidewalk walking & wave/talk animations
        for (const ped of peds) {
          if (ped.profileId) {
            const d = Math.hypot(ped.x - state.playerX, ped.z - state.playerZ);
            animateLowPolyCharacter(ped.rig, d < 4.5 ? 'wave' : 'idle', state.elapsedSec);
            continue;
          }
          if (ped.axis === 'x') {
            ped.x += ped.dir * ped.speed * dt;
            if (ped.x > ped.patrolMaxX) ped.dir = -1;
            if (ped.x < ped.patrolMinX) ped.dir = 1;
            ped.heading = ped.dir === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
          } else {
            ped.z += ped.dir * ped.speed * dt;
            if (ped.z > ped.patrolMaxZ) ped.dir = -1;
            if (ped.z < ped.patrolMinZ) ped.dir = 1;
            ped.heading = ped.dir === 1 ? Math.PI : 0;
          }
          ped.rig.root.position.set(ped.x, SIDEWALK_HEIGHT, ped.z);
          ped.rig.root.rotation.y = ped.heading;
          animateLowPolyCharacter(ped.rig, 'walk', state.elapsedSec);
        }

        // Mission Waypoint Tracking & Completion
        const activeMission = state.activeMissionId
          ? MISSIONS.find((m) => m.id === state.activeMissionId) ?? null
          : null;
        if (activeMission) {
          if (state.missionRemainingSec !== null) {
            state.missionRemainingSec -= dt;
            if (state.missionRemainingSec <= 0) {
              state.activeMissionId = null;
              state.missionRemainingSec = null;
              pushToast('Hết thời gian!', `Nhiệm vụ "${activeMission.title}" đã thất bại.`, 'danger');
            }
          }
          const wp = activeMission.waypoints[state.missionWpIdx];
          if (wp) {
            beaconGroup.visible = true;
            beaconGroup.position.set(wp.x, 0.08, wp.z);
            beaconRing.scale.setScalar(1 + Math.sin(state.elapsedSec * 4.5) * 0.14);
            beaconBeamMat.opacity = 0.24 + Math.sin(state.elapsedSec * 3) * 0.08;

            const dist = Math.hypot(wp.x - state.playerX, wp.z - state.playerZ);
            if (dist <= (wp.radius ?? 6)) {
              if (activeMission.requireVehicle && !activeVeh) {
                if (state.toastTimer <= 0) {
                  pushToast('Cần phương tiện!', 'Hãy lên xe rồi đi qua cổng kiểm tra.', 'info');
                }
              } else if (state.missionWpIdx + 1 < activeMission.waypoints.length) {
                state.missionWpIdx += 1;
                audio.playCashChime();
                pushToast('Đã qua điểm mốc!', `Tiếp theo: ${activeMission.waypoints[state.missionWpIdx].label}`, 'info');
              } else {
                // MISSION COMPLETE!
                const alreadyDone = saveRef.current.completedMissions.includes(activeMission.id);
                const nextCompleted = alreadyDone
                  ? saveRef.current.completedMissions
                  : [...saveRef.current.completedMissions, activeMission.id];
                persistSave({
                  ...saveRef.current,
                  cash: saveRef.current.cash + activeMission.rewardCash,
                  xp: saveRef.current.xp + activeMission.rewardXp,
                  completedMissions: nextCompleted,
                  timeOfDayHours: state.timeOfDayHours,
                  weather: state.weather,
                  health: state.health,
                });
                audio.playMissionComplete();
                pushToast(
                  `Hoàn thành: ${activeMission.title}`,
                  `+${formatVnd(activeMission.rewardCash)} • +${activeMission.rewardXp} XP`,
                  'gold'
                );
                const nextM = MISSIONS.find((m) => !nextCompleted.includes(m.id));
                state.activeMissionId = nextM ? nextM.id : null;
                state.missionWpIdx = 0;
                state.missionRemainingSec = nextM?.timeLimitSec ?? null;
              }
            }
          }
        } else {
          beaconGroup.visible = false;
        }

        // Animate pooled tire dust puffs
        if (dustMesh.visible) {
          let dirty = false;
          for (let i = 0; i < DUST_COUNT; i++) {
            const p = dustPool[i];
            if (p.life > 0) {
              p.life -= dt;
              p.y += p.vy * dt;
              p.scale += dt * 1.15;
              const fade = Math.max(0, p.life / p.maxLife);
              dustDummy.position.set(p.x, p.y, p.z);
              dustDummy.scale.setScalar(p.scale * (0.65 + (1 - fade) * 0.55));
              dustDummy.rotation.set(0, i * 0.9, 0);
              dustDummy.updateMatrix();
              dustMesh.setMatrixAt(i, dustDummy.matrix);
              dirty = true;
              if (p.life <= 0) {
                dustDummy.position.set(0, -10, 0);
                dustDummy.scale.setScalar(0.01);
                dustDummy.updateMatrix();
                dustMesh.setMatrixAt(i, dustDummy.matrix);
              }
            }
          }
          if (dirty) dustMesh.instanceMatrix.needsUpdate = true;
        }

        // Update continuous Web Audio & optional procedural Radio
        audio.tickRadio(dt, false);
        audio.updateContinuous({
          driving: Boolean(activeVeh),
          speedRatio: activeVeh ? Math.abs(activeVeh.speed) / activeVeh.maxSpeed : 0,
          sirenIntensity:
            state.wantedStars > 0 ? THREE.MathUtils.clamp(1 - closestCopDist / 65, 0.15, 1) : 0,
          rainIntensity: state.wetness,
          elapsedSec: state.elapsedSec,
          paused: false,
        });
      } else {
        audio.updateContinuous({
          driving: false,
          speedRatio: 0,
          sirenIntensity: 0,
          rainIntensity: 0,
          elapsedSec: state.elapsedSec,
          paused: true,
        });
      }

      // Consume smooth mobile touch-look deltas & pinch zoom
      const touchLook = touchInputRef.current;
      if (Math.abs(touchLook.lookDeltaX) > 0.01 || Math.abs(touchLook.lookDeltaY) > 0.01) {
        const sens = saveRef.current.settings.mouseSensitivity;
        state.camYaw -= touchLook.lookDeltaX * 0.0068 * sens;
        state.camPitch = THREE.MathUtils.clamp(
          state.camPitch + touchLook.lookDeltaY * 0.0046 * sens,
          0.12,
          0.82
        );
        touchLook.lookDeltaX = 0;
        touchLook.lookDeltaY = 0;
        lastTouchLookTime = state.elapsedSec;
      }
      if (Math.abs(touchLook.pinchDelta) > 0.01) {
        state.camDist = THREE.MathUtils.clamp(state.camDist + touchLook.pinchDelta * 0.025, 4.5, 16.5);
        touchLook.pinchDelta = 0;
      }

      // Collision-safe 3rd-Person Chase Camera
      const inVeh = Boolean(state.activeVehicleId);
      const targetDist = inVeh ? Math.max(8.2, state.camDist + 1.4) : state.camDist;
      const focusY = inVeh ? 1.55 : state.playerY + 1.45;
      camLookTarget.set(state.playerX, focusY, state.playerZ);

      const desiredX = state.playerX + Math.sin(state.camYaw) * Math.cos(state.camPitch) * targetDist;
      const desiredZ = state.playerZ + Math.cos(state.camYaw) * Math.cos(state.camPitch) * targetDist;
      const desiredY = focusY + Math.sin(state.camPitch) * targetDist + 0.6;

      let pullT = 1;
      for (const box of city.colliders) {
        if (box.height < 2.2) continue;
        const hitT = segmentIntersectsBox(state.playerX, state.playerZ, desiredX, desiredZ, box);
        if (hitT !== null && hitT < pullT) {
          pullT = Math.max(0.28, hitT - 0.08);
        }
      }
      camPosTarget.set(
        THREE.MathUtils.lerp(state.playerX, desiredX, pullT),
        Math.max(1.25, desiredY),
        THREE.MathUtils.lerp(state.playerZ, desiredZ, pullT)
      );
      camera.position.lerp(camPosTarget, paused || warmedFrames < 2 ? 1 : Math.min(1, dt * 10));
      camera.lookAt(camLookTarget);

      renderer.render(scene, camera);

      if (warmedFrames < 2) {
        warmedFrames += 1;
        if (warmedFrames === 2 && !cancelled) {
          setIsReady(true);
        }
      }

      // Throttled HUD Snapshot Sync (~10 Hz for crisp minimap & silky React perf)
      hudSyncTimer += rawDt;
      if (hudSyncTimer >= 0.09) {
        hudSyncTimer = 0;
        const curVeh = state.activeVehicleId
          ? vehicles.find((v) => v.id === state.activeVehicleId) ?? null
          : null;
        const curMissionDef = state.activeMissionId
          ? MISSIONS.find((m) => m.id === state.activeMissionId) ?? null
          : null;
        const curWp = curMissionDef ? curMissionDef.waypoints[state.missionWpIdx] : null;
        const activeMissionState: ActiveMissionState | null =
          curMissionDef && curWp
            ? {
                missionId: curMissionDef.id,
                title: curMissionDef.title,
                type: curMissionDef.type,
                waypointIndex: state.missionWpIdx,
                totalWaypoints: curMissionDef.waypoints.length,
                waypointLabel: curWp.label,
                waypointX: curWp.x,
                waypointZ: curWp.z,
                distanceMeters: Math.hypot(curWp.x - state.playerX, curWp.z - state.playerZ),
                remainingSec: state.missionRemainingSec,
              }
            : null;

        const blips: MinimapBlip[] = [];
        for (const v of vehicles) {
          if (v.id === state.activeVehicleId) continue;
          if (v.isPolice) {
            blips.push({
              x: v.x,
              z: v.z,
              kind: 'police',
              color: '#38bdf8',
              flashing: state.wantedStars > 0,
            });
          } else if (v.isAiTraffic) {
            blips.push({ x: v.x, z: v.z, kind: 'traffic', color: '#94a3b8' });
          } else {
            blips.push({ x: v.x, z: v.z, kind: 'vehicle', color: '#fbbf24' });
          }
        }
        if (curWp) {
          blips.push({ x: curWp.x, z: curWp.z, kind: 'mission', color: '#facc15' });
        }

        const interactHit = getNearestInteract();
        setHud({
          health: state.health,
          maxHealth: 100,
          armor: state.armor,
          stamina: state.stamina,
          cash: saveRef.current.cash,
          xp: saveRef.current.xp,
          wantedStars: state.wantedStars,
          wantedCooldownRatio: state.wantedStars > 0 ? Math.min(1, state.wantedCooldown / 28) : 0,
          timeOfDayHours: state.timeOfDayHours,
          weather: state.weather,
          districtName: getDistrictAt(state.playerX, state.playerZ).name,
          playerX: state.playerX,
          playerZ: state.playerZ,
          playerHeading: state.playerHeading,
          speedKmh: curVeh ? Math.abs(curVeh.speed) * 3.6 : 0,
          inVehicle: Boolean(curVeh),
          vehicleLabel: curVeh ? curVeh.label : '',
          vehicleFuel: curVeh ? curVeh.fuel : 100,
          radioStation: RADIO_LIST[state.radioIndex],
          unreadMissions: Math.max(0, MISSIONS.length - saveRef.current.completedMissions.length),
          chatMessages: state.chatMessages,
          activeMission: activeMissionState,
          interactPrompt: interactHit ? interactHit.prompt : null,
          toast: state.toast,
          npcDialogue: state.npcDialogue,
          blips,
          bustedCount: state.bustedCount,
          completedCount: saveRef.current.completedMissions.length,
          totalMissions: MISSIONS.length,
          muted: mutedRef.current,
          isPaused: modalRef.current !== 'none',
        });
      }
    };

    const unbindVisibility = bindVisibilityPause(
      () => {
        isPausedHidden = true;
        cancelAnimationFrame(rafId);
      },
      () => {
        if (cancelled) return;
        isPausedHidden = false;
        lastTime = performance.now();
        lastRenderMs = 0;
        rafId = requestAnimationFrame(loop);
      }
    );

    if (!isPausedHidden) {
      rafId = requestAnimationFrame(loop);
    }

      cleanupFn = () => {
        unbindVisibility();
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('wheel', onWheel);
        disposeObject3DDeep(scene);
        audio.dispose();
        envTex.dispose();
        releaseWebGLRenderer(renderer);
        if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
        saveOpenWorldSave({
          ...saveRef.current,
          timeOfDayHours: state.timeOfDayHours,
          weather: state.weather,
          health: state.health,
        });
      };
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(bootRafId);
      cleanupFn?.();
    };
  }, [persistSave]);

  // Modal Callbacks
  const handleEquipOutfit = (outfitId: string) => {
    persistSave({ ...saveRef.current, activeOutfitId: outfitId });
    actionsRef.current?.applyOutfit(outfitId);
    audioRef.current?.playCashChime();
  };

  const handleBuyOutfit = (outfitId: string) => {
    const o = OUTFITS.find((x) => x.id === outfitId);
    if (!o || saveRef.current.cash < o.price) return;
    persistSave({
      ...saveRef.current,
      cash: saveRef.current.cash - o.price,
      ownedOutfits: [...saveRef.current.ownedOutfits, outfitId],
      activeOutfitId: outfitId,
    });
    actionsRef.current?.applyOutfit(outfitId);
    audioRef.current?.playCashChime();
  };

  const handleBuyAsset = (assetId: string) => {
    const a = PROPERTY_ASSETS.find((x) => x.id === assetId);
    if (!a || saveRef.current.cash < a.price) return;
    persistSave({
      ...saveRef.current,
      cash: saveRef.current.cash - a.price,
      ownedAssets: [...saveRef.current.ownedAssets, assetId],
    });
    audioRef.current?.playCashChime();
  };

  const handleUpdateSettings = (partial: Partial<OpenWorldSettings>) => {
    const nextSettings = { ...saveRef.current.settings, ...partial };
    persistSave({ ...saveRef.current, settings: nextSettings });
    if (partial.graphicsQuality) actionsRef.current?.updateGraphicsQuality(partial.graphicsQuality);
  };

  const handleResetGame = () => {
    const fresh: OpenWorldSaveData = {
      version: 1,
      cash: 500000,
      xp: 0,
      health: 100,
      activeOutfitId: 'street_classic',
      ownedOutfits: ['street_classic'],
      ownedAssets: ['home_apartment'],
      completedMissions: [],
      visitedLandmarks: [],
      timeOfDayHours: 10.5,
      weather: 'clear',
      settings: saveRef.current.settings,
    };
    persistSave(fresh);
    actionsRef.current?.resetWorld();
    setModal('none');
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {isReady && (
        <OpenWorldHud
          hud={hud}
          isFullscreen={isFullscreen}
          fullscreenSupported={fullscreenSupported}
          onToggleFullscreen={onToggleFullscreen}
          onToggleMute={onToggleMute}
          onOpenPause={() => setModal('pause')}
          onOpenWardrobe={() => setModal('wardrobe')}
          onOpenMissions={() => setModal('missions')}
          onOpenSettings={() => setModal('settings')}
          onInteract={() => actionsRef.current?.interact()}
          onHorn={() => actionsRef.current?.horn()}
          onResetCamera={() => actionsRef.current?.resetCamera()}
          onCloseDialogue={() => setHud((prev) => ({ ...prev, npcDialogue: null }))}
          onAcceptMission={(id) => actionsRef.current?.startMission(id)}
          onCycleRadio={() => actionsRef.current?.cycleRadio()}
          onSubmitChat={(msg) => actionsRef.current?.submitChat(msg)}
          touchInputRef={touchInputRef}
        />
      )}

      {/* Solid Black Loading Screen until city build, shader compile & first frames complete */}
      {!isReady && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white"
          role="status"
          aria-live="polite"
        >
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-amber-400" />
          <p className="mt-4 text-sm font-semibold tracking-wide text-slate-200">
            Đang tải thành phố 3D...
          </p>
        </div>
      )}

      <OpenWorldModals
        modal={modal}
        saveData={saveUi}
        activeMissionId={hud.activeMission?.missionId ?? null}
        onClose={() => setModal('none')}
        onOpenModal={setModal}
        onReturnHome={() => onReturnHome(saveRef.current)}
        onEquipOutfit={handleEquipOutfit}
        onBuyOutfit={handleBuyOutfit}
        onBuyAsset={handleBuyAsset}
        onSpawnOwnedVehicle={(kind) => actionsRef.current?.spawnOwnedVehicle(kind)}
        onStartMission={(id) => actionsRef.current?.startMission(id)}
        onCancelMission={() => actionsRef.current?.cancelMission()}
        onUpdateSettings={handleUpdateSettings}
        onSetWeatherNow={(w) => actionsRef.current?.setWeatherNow(w)}
        onSetTimeNow={(h) => actionsRef.current?.setTimeNow(h)}
        onResetGame={handleResetGame}
        onOpenViewer={onOpenViewer}
      />
    </div>
  );
};
