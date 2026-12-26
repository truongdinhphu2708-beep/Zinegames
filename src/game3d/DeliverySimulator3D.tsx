import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Award,
  Box,
  CheckCircle2,
  Clock,
  Fuel,
  LogOut,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Package,
  Pause,
  Play,
  Settings,
  Star,
  Volume2,
  VolumeX,
  Wrench,
  XCircle,
} from 'lucide-react';
import { AssetManager, detectSoftwareWebGL, disposeHierarchy } from './assets/AssetManager';
import {
  bindVisibilityPause,
  createAdaptiveQualityController,
  detectDevicePerfProfile,
  getCappedPixelRatio,
  releaseWebGLRenderer,
  resizeRendererIfChanged,
  TARGET_FRAME_INTERVAL_MS,
} from '../utils/mobilePerf';
import { buildShipperCharacterRig, ShipperRigController } from './assets/characters/player/ShipperCharacterRig';
import { buildPackageModel } from './assets/packages/PackagePropBuilders';
import { buildPlayerMotorcycle, PlayerMotorcycleRig } from './assets/vehicles/player/PlayerMotorcycleBuilder';
import { SimAudioEngine } from './audio/SimAudioEngine';
import {
  DeliveryMissionVisuals,
  generateDeliveryOrder,
} from './simulation/DeliveryMissionEngine';
import { TrafficSystem } from './simulation/TrafficSystem';
import {
  addSimXp,
  BIKE_CATALOG,
  DISTRICT_INFO,
  formatVnd,
  getEffectiveBikePerformance,
  loadSimState,
  PAINT_CATALOG,
  saveSimState,
  SIM_ACHIEVEMENTS,
  SIM_UPGRADE_TRACKS,
  TRIM_CATALOG,
  xpNeededForLevel,
} from './storage/simStorage';
import {
  DeliveryOrder,
  DistrictId,
  PlayerBikeId,
  ShipperAnimState,
  SimProgressState,
  TimeOfDay,
  TrimStyleId,
  WeatherKind,
  WorldLocationMarker,
} from './types';
import { GarageShopModal } from './ui/GarageShopModal';
import { MinimapPose, MinimapRadar } from './ui/MinimapRadar';
import { ModelInspectorModal } from './ui/ModelInspectorModal';
import { SettingsModal } from './ui/SettingsModal';
import { TouchControls, TouchInputState } from './ui/TouchControls';
import { buildCityWorld, CITY_BOUND, CityWorldData } from './world/CityWorldBuilder';

export interface DeliverySimulator3DProps {
  playerName: string;
  soundEffects?: boolean;
  autoStartKey?: number;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onToggleFullscreen?: () => void;
  onToggleSound?: () => void;
  onExitMenu?: () => void;
  onCompleteOrderSync?: (payload: {
    score: number;
    ordersDelivered: number;
    coinsEarned: number;
    durationSec: number;
  }) => void;
  onShowLeaderboard?: () => void;
}

// Pre-allocated math temporaries (zero per-frame GC inside render loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _fwdDir = new THREE.Vector3();

const TIME_PRESETS: Record<
  TimeOfDay,
  {
    label: string;
    skyHex: number;
    fogHex: number;
    sunColor: number;
    sunIntensity: number;
    ambColor: number;
    ambIntensity: number;
    sunPos: [number, number, number];
    nightFactor: number;
  }
> = {
  morning: {
    label: 'Sáng sớm',
    skyHex: 0xfde6c4,
    fogHex: 0xf4dcc0,
    sunColor: 0xffd29d,
    sunIntensity: 2.0,
    ambColor: 0xbcd4f5,
    ambIntensity: 0.78,
    sunPos: [85, 52, 40],
    nightFactor: 0.1,
  },
  noon: {
    label: 'Ban trưa',
    skyHex: 0x7dd3fc,
    fogHex: 0xbfe6fa,
    sunColor: 0xffffff,
    sunIntensity: 2.45,
    ambColor: 0xdbeafe,
    ambIntensity: 0.92,
    sunPos: [30, 120, 45],
    nightFactor: 0,
  },
  afternoon: {
    label: 'Buổi chiều',
    skyHex: 0x93c5fd,
    fogHex: 0xd4e2f7,
    sunColor: 0xfff0d4,
    sunIntensity: 2.15,
    ambColor: 0xcbd5e1,
    ambIntensity: 0.8,
    sunPos: [-75, 68, -35],
    nightFactor: 0.05,
  },
  evening: {
    label: 'Hoàng hôn',
    skyHex: 0xfb923c,
    fogHex: 0x7c3f58,
    sunColor: 0xff8c42,
    sunIntensity: 1.55,
    ambColor: 0x64748b,
    ambIntensity: 0.55,
    sunPos: [-110, 26, 60],
    nightFactor: 0.65,
  },
  night: {
    label: 'Ban đêm',
    skyHex: 0x091124,
    fogHex: 0x0b152c,
    sunColor: 0x93c5fd,
    sunIntensity: 0.52,
    ambColor: 0x334155,
    ambIntensity: 0.42,
    sunPos: [-40, 85, -60],
    nightFactor: 1.0,
  },
};

const WEATHER_LABELS: Record<WeatherKind, string> = {
  sunny: 'Nắng đẹp',
  cloudy: 'Nhiều mây',
  light_rain: 'Mưa nhẹ',
  heavy_rain: 'Mưa lớn',
  fog: 'Sương mù',
};

export const DeliverySimulator3D: React.FC<DeliverySimulator3DProps> = ({
  playerName,
  soundEffects = true,
  autoStartKey = 0,
  isFullscreen = false,
  fullscreenSupported = false,
  onToggleFullscreen,
  onToggleSound,
  onExitMenu,
  onCompleteOrderSync,
  onShowLeaderboard,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [simState, setSimState] = useState<SimProgressState>(() => loadSimState());
  const simStateRef = useRef<SimProgressState>(simState);

  const [loadPct, setLoadPct] = useState(0);
  const [loadLabel, setLoadLabel] = useState('Khởi tạo Simulator 3D...');
  const [worldReady, setWorldReady] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);

  const [activeOrder, setActiveOrder] = useState<DeliveryOrder | null>(null);
  const activeOrderRef = useRef<DeliveryOrder | null>(null);

  const [worldMarkers, setWorldMarkers] = useState<WorldLocationMarker[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [hud, setHud] = useState({
    speedKmh: 0,
    fps: 60,
    districtId: 'downtown' as DistrictId,
    timeOfDay: 'afternoon' as TimeOfDay,
    weather: 'sunny' as WeatherKind,
    clockText: '15:20',
    headlightOn: false,
    targetDistM: 0,
    interactAction: null as {
      kind: 'pickup' | 'dropoff' | 'gas' | 'garage';
      label: string;
      marker?: WorldLocationMarker;
    } | null,
    isDismounting: false,
  });

  const isPlayingRef = useRef(false);
  const isPausedRef = useRef(false);
  const isInspectorOpenRef = useRef(false);
  const soundEnabledRef = useRef(soundEffects);
  const lastAutoStartRef = useRef(0);
  const onCompleteOrderSyncRef = useRef(onCompleteOrderSync);

  useEffect(() => {
    onCompleteOrderSyncRef.current = onCompleteOrderSync;
  }, [onCompleteOrderSync]);

  const touchInputRef = useRef<TouchInputState>({
    steer: 0,
    throttle: 0,
    brake: 0,
  });
  const keyInputRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
  });
  const minimapPoseRef = useRef<MinimapPose>({ x: 0, z: 14, yaw: 0 });

  // Live 3D controller hooks exposed from Three.js effect
  const sceneHooksRef = useRef<{
    rebuildPlayerBike: (bikeId: PlayerBikeId, paintId: string, trimId: TrimStyleId) => void;
    updatePaintOnly: (paintId: string) => void;
    updateTrimOnly: (trimId: TrimStyleId) => void;
    setTrafficQuality: (q: SimProgressState['settings']['graphicsQuality']) => void;
    toggleHeadlight: () => void;
    resetCamera: () => void;
    triggerHorn: () => void;
    triggerInteract: () => void;
    audio: SimAudioEngine;
  } | null>(null);

  useEffect(() => {
    simStateRef.current = simState;
    saveSimState(simState);
  }, [simState]);

  useEffect(() => {
    activeOrderRef.current = activeOrder;
  }, [activeOrder]);

  useEffect(() => {
    soundEnabledRef.current = soundEffects;
    sceneHooksRef.current?.audio.setMuted(!soundEffects);
  }, [soundEffects]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    isInspectorOpenRef.current = showInspector;
    isPausedRef.current = isPaused || showGarage || showSettings || showInspector;
  }, [isPlaying, isPaused, showGarage, showSettings, showInspector]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  const startCareerPlay = useCallback(() => {
    sceneHooksRef.current?.audio.unlock();
    sceneHooksRef.current?.audio.playEngineStartup();
    setIsPlaying(true);
    setIsPaused(false);
  }, []);

  useEffect(() => {
    if (autoStartKey > 0 && autoStartKey !== lastAutoStartRef.current && worldReady) {
      lastAutoStartRef.current = autoStartKey;
      startCareerPlay();
    }
  }, [autoStartKey, worldReady, startCareerPlay]);

  // Order Accept / Decline handlers
  const handleAcceptOrder = useCallback(() => {
    const cur = activeOrderRef.current;
    if (!cur || cur.stage !== 'offered') return;
    sceneHooksRef.current?.audio.unlock();
    sceneHooksRef.current?.audio.playCashChime();
    const accepted: DeliveryOrder = { ...cur, stage: 'to_pickup' };
    activeOrderRef.current = accepted;
    setActiveOrder(accepted);
    showToast(`Đã nhận đơn: Tới ${accepted.pickup.label} lấy hàng!`);
  }, [showToast]);

  const handleDeclineOrder = useCallback(() => {
    activeOrderRef.current = null;
    setActiveOrder(null);
  }, []);

  // Garage / Shop Actions (side-effect free updaters: compute from simStateRef.current outside setSimState)
  const handleSelectOrBuyBike = useCallback(
    (bikeId: PlayerBikeId) => {
      const spec = BIKE_CATALOG.find((b) => b.id === bikeId);
      if (!spec) return;
      const prev = simStateRef.current;
      if (prev.ownedBikeIds.includes(bikeId)) {
        sceneHooksRef.current?.rebuildPlayerBike(
          bikeId,
          prev.selectedPaintId,
          prev.selectedTrimId
        );
        sceneHooksRef.current?.audio.playEngineStartup();
        showToast(`Đã đổi sang ${spec.name}!`);
        setSimState((cur) => ({ ...cur, selectedBikeId: bikeId }));
        return;
      }
      if (prev.moneyVnd < spec.priceVnd) return;
      sceneHooksRef.current?.audio.playCashChime();
      sceneHooksRef.current?.rebuildPlayerBike(
        bikeId,
        prev.selectedPaintId,
        prev.selectedTrimId
      );
      sceneHooksRef.current?.audio.playEngineStartup();
      showToast(`Mua thành công ${spec.name}!`);
      setSimState((cur) =>
        cur.moneyVnd < spec.priceVnd || cur.ownedBikeIds.includes(bikeId)
          ? cur
          : {
              ...cur,
              moneyVnd: cur.moneyVnd - spec.priceVnd,
              ownedBikeIds: [...cur.ownedBikeIds, bikeId],
              selectedBikeId: bikeId,
            }
      );
    },
    [showToast]
  );

  const handleSelectOrBuyPaint = useCallback(
    (paintId: string) => {
      const spec = PAINT_CATALOG.find((p) => p.id === paintId);
      if (!spec) return;
      const prev = simStateRef.current;
      if (prev.ownedPaintIds.includes(paintId)) {
        sceneHooksRef.current?.updatePaintOnly(paintId);
        setSimState((cur) => ({ ...cur, selectedPaintId: paintId }));
        return;
      }
      if (prev.moneyVnd < spec.priceVnd) return;
      sceneHooksRef.current?.audio.playCashChime();
      sceneHooksRef.current?.updatePaintOnly(paintId);
      showToast(`Đã sơn màu ${spec.name}!`);
      setSimState((cur) =>
        cur.moneyVnd < spec.priceVnd || cur.ownedPaintIds.includes(paintId)
          ? cur
          : {
              ...cur,
              moneyVnd: cur.moneyVnd - spec.priceVnd,
              ownedPaintIds: [...cur.ownedPaintIds, paintId],
              selectedPaintId: paintId,
            }
      );
    },
    [showToast]
  );

  const handleSelectOrBuyTrim = useCallback(
    (trimId: TrimStyleId) => {
      const spec = TRIM_CATALOG.find((t) => t.id === trimId);
      if (!spec) return;
      const prev = simStateRef.current;
      if (prev.ownedTrimIds.includes(trimId)) {
        sceneHooksRef.current?.updateTrimOnly(trimId);
        setSimState((cur) => ({ ...cur, selectedTrimId: trimId }));
        return;
      }
      if (prev.moneyVnd < spec.priceVnd) return;
      sceneHooksRef.current?.audio.playCashChime();
      sceneHooksRef.current?.updateTrimOnly(trimId);
      showToast(`Đã lắp ${spec.name}!`);
      setSimState((cur) =>
        cur.moneyVnd < spec.priceVnd || cur.ownedTrimIds.includes(trimId)
          ? cur
          : {
              ...cur,
              moneyVnd: cur.moneyVnd - spec.priceVnd,
              ownedTrimIds: [...cur.ownedTrimIds, trimId],
              selectedTrimId: trimId,
            }
      );
    },
    [showToast]
  );

  const handleUpgrade = useCallback(
    (trackId: 'engine' | 'brakes' | 'fuelTank' | 'cargoBox') => {
      const track = SIM_UPGRADE_TRACKS.find((t) => t.id === trackId);
      if (!track) return;
      const prev = simStateRef.current;
      const curLv = prev.upgrades[trackId];
      if (curLv >= 5) return;
      const cost = track.costsVnd[curLv];
      if (prev.moneyVnd < cost) return;
      sceneHooksRef.current?.audio.playCashChime();
      showToast(`Đã nâng ${track.name} lên Cấp ${curLv + 1}!`);
      setSimState((cur) => {
        const lv = cur.upgrades[trackId];
        if (lv >= 5 || cur.moneyVnd < track.costsVnd[lv]) return cur;
        return {
          ...cur,
          moneyVnd: cur.moneyVnd - track.costsVnd[lv],
          upgrades: { ...cur.upgrades, [trackId]: lv + 1 },
        };
      });
    },
    [showToast]
  );

  const handleQuickService = useCallback(
    (service: 'refuel' | 'repair') => {
      const prev = simStateRef.current;
      if (service === 'refuel') {
        if (prev.fuelPct >= 99 || prev.moneyVnd < 20000) return;
        sceneHooksRef.current?.audio.playCashChime();
        showToast('Đã đổ đầy bình xăng!');
        setSimState((cur) =>
          cur.fuelPct >= 99 || cur.moneyVnd < 20000
            ? cur
            : { ...cur, moneyVnd: cur.moneyVnd - 20000, fuelPct: 100 }
        );
        return;
      }
      if (prev.bikeHealthPct >= 99 || prev.moneyVnd < 35000) return;
      sceneHooksRef.current?.audio.playCashChime();
      showToast('Đã sửa chữa phục hồi xe 100%!');
      setSimState((cur) =>
        cur.bikeHealthPct >= 99 || cur.moneyVnd < 35000
          ? cur
          : { ...cur, moneyVnd: cur.moneyVnd - 35000, bikeHealthPct: 100 }
      );
    },
    [showToast]
  );

  const handleQuickServiceRef = useRef(handleQuickService);
  const showToastRef = useRef(showToast);
  useEffect(() => {
    handleQuickServiceRef.current = handleQuickService;
    showToastRef.current = showToast;
  }, [handleQuickService, showToast]);

  // Main Three.js Engine Lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    setLoadPct(12);
    setLoadLabel('Kiểm tra phần cứng đồ họa WebGL...');

    const cap = detectSoftwareWebGL();
    const perf = detectDevicePerfProfile(cap.isSoftwareGl);
    setIsSoftwareGl(cap.isSoftwareGl);

    const renderer = new THREE.WebGLRenderer({
      antialias: perf.enableAntialias,
      powerPreference: 'default',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = perf.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const getQualityDpr = (q: SimProgressState['settings']['graphicsQuality']) => {
      if (cap.isSoftwareGl || perf.tier === 'low' || q === 'low') return getCappedPixelRatio(0.85);
      return getCappedPixelRatio(1.0);
    };

    const lastSize = {
      width: Math.max(320, container.clientWidth),
      height: Math.max(240, container.clientHeight),
    };
    renderer.setPixelRatio(getQualityDpr(simStateRef.current.settings.graphicsQuality));
    renderer.setSize(lastSize.width, lastSize.height, false);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = `${lastSize.width}px`;
    renderer.domElement.style.height = `${lastSize.height}px`;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(TIME_PRESETS.afternoon.skyHex);
    scene.fog = new THREE.Fog(TIME_PRESETS.afternoon.fogHex, 85, 290);

    const camera = new THREE.PerspectiveCamera(
      60,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.35,
      480
    );

    // Studio IBL Environment for realistic metallic paints, chrome exhausts, & vehicle glass
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGen.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Lighting setup (Ambient + Hemisphere + Directional Sun)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.15);
    sunLight.position.set(-75, 68, -35);
    if (perf.enableShadows) {
      sunLight.castShadow = true;
      const sSize = Math.max(256, perf.shadowMapSize || 512);
      sunLight.shadow.mapSize.set(sSize, sSize);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 230;
      sunLight.shadow.camera.left = -75;
      sunLight.shadow.camera.right = 75;
      sunLight.shadow.camera.top = 75;
      sunLight.shadow.camera.bottom = -75;
      sunLight.shadow.bias = -0.0008;
    }
    scene.add(sunLight);
    scene.add(sunLight.target);

    setLoadPct(35);
    setLoadLabel('Tổng hợp Texture PBR & Vật liệu...');
    const assets = new AssetManager(cap.maxAnisotropy);

    setLoadPct(58);
    setLoadLabel('Xây dựng Thành Phố 3D 6 Khu Vực...');
    const world: CityWorldData = buildCityWorld(assets, cap.maxAnisotropy);
    scene.add(world.root);
    setWorldMarkers(world.markers);

    setLoadPct(78);
    setLoadLabel('Triển khai Giao Thông, Đèn Tín Hiệu & Người Đi Bộ...');
    const traffic = new TrafficSystem(
      world,
      assets,
      simStateRef.current.settings.graphicsQuality
    );
    scene.add(traffic.root);

    const missionVisuals = new DeliveryMissionVisuals(assets);
    scene.add(missionVisuals.root);

    // Rain particle system (pre-allocated buffer, zero GC)
    const RAIN_COUNT = cap.isSoftwareGl ? 320 : 750;
    const rainPositions = new Float32Array(RAIN_COUNT * 6); // 2 vertices per streak line
    const rainSeeds = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainSeeds[i * 3] = (Math.random() - 0.5) * 46;
      rainSeeds[i * 3 + 1] = Math.random() * 24;
      rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.45,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    // Vietnamese Tet drifting Hoa Mai (gold) & Hoa Dao (pink) blossom petals
    const PETAL_COUNT = cap.isSoftwareGl ? 60 : 120;
    const petalPositions = new Float32Array(PETAL_COUNT * 3);
    const petalColors = new Float32Array(PETAL_COUNT * 3);
    const petalSeeds = new Float32Array(PETAL_COUNT * 4);
    for (let i = 0; i < PETAL_COUNT; i++) {
      petalSeeds[i * 4] = (Math.random() - 0.5) * 44;
      petalSeeds[i * 4 + 1] = Math.random() * 14 + 0.4;
      petalSeeds[i * 4 + 2] = (Math.random() - 0.5) * 44;
      petalSeeds[i * 4 + 3] = Math.random() * Math.PI * 2;
      const isMai = i % 3 !== 0;
      petalColors[i * 3] = isMai ? 0.98 : 0.96;
      petalColors[i * 3 + 1] = isMai ? 0.8 : 0.45;
      petalColors[i * 3 + 2] = isMai ? 0.12 : 0.72;
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
    petalGeo.setAttribute('color', new THREE.BufferAttribute(petalColors, 3));
    const petalMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const petalPoints = new THREE.Points(petalGeo, petalMat);
    petalPoints.frustumCulled = false;
    scene.add(petalPoints);

    setLoadPct(92);
    setLoadLabel('Lắp ráp Xe Máy & Nhân Vật Shipper...');

    // Player Bike + Shipper Rig
    let playerBike: PlayerMotorcycleRig | null = null;
    let mountedPkgMesh: THREE.Group | null = null;
    let handPkgMesh: THREE.Group | null = null;
    const shipperRig: ShipperRigController = buildShipperCharacterRig(assets);

    const mountBike = (
      bikeId: PlayerBikeId,
      paintId: string,
      trimId: TrimStyleId
    ) => {
      if (playerBike) {
        scene.remove(playerBike.root);
        disposeHierarchy(playerBike.root);
      }
      const paint =
        PAINT_CATALOG.find((p) => p.id === paintId) ?? PAINT_CATALOG[0];
      playerBike = buildPlayerMotorcycle(
        bikeId,
        paint,
        trimId,
        assets,
        cap.isSoftwareGl
      );
      playerBike.riderSeatAnchor.add(shipperRig.root);
      shipperRig.root.position.set(0, -0.78, 0.04);
      shipperRig.root.rotation.set(0, 0, 0);
      scene.add(playerBike.root);
    };

    const initSt = simStateRef.current;
    mountBike(
      initSt.selectedBikeId,
      initSt.selectedPaintId,
      initSt.selectedTrimId
    );

    const audio = new SimAudioEngine();
    audio.setMuted(!soundEnabledRef.current);

    // Simulation mutable physics & state
    const sim = {
      x: 0,
      y: 0,
      z: 14,
      yaw: 0, // 0 = facing -Z
      speedMs: 0,
      steerSmoothed: 0,
      steerAngle: 0,
      leanAngle: 0,
      headlightManual: null as boolean | null,
      headlightOn: false,
      camYawOffset: 0,
      camPitchOffset: 0.14,
      camShake: 0,
      crashCooldownSec: 0,
      worldClockSec: 15 * 3600 + 20 * 60, // starts 15:20 afternoon
      weatherClockSec: 0,
      autoWeatherIdx: 0,
      offerCooldownSec: 3.5,
      hudSyncAcc: 0,
      fpsCount: 0,
      fpsAcc: 0,
      fpsLast: 60,
      dismountSeq: null as {
        mode: 'pickup' | 'dropoff';
        timer: number;
        targetX: number;
        targetZ: number;
      } | null,
    };

    // Camera orbit pointer drag over open 3D viewport
    let orbitPointerId: number | null = null;
    let orbitLastX = 0;
    let orbitLastY = 0;
    let isOrbitDragging = false;

    const onViewportPointerDown = (e: PointerEvent) => {
      if (e.target !== renderer.domElement) return;
      audio.unlock();
      orbitPointerId = e.pointerId;
      orbitLastX = e.clientX;
      orbitLastY = e.clientY;
      isOrbitDragging = true;
    };
    const onViewportPointerMove = (e: PointerEvent) => {
      if (!isOrbitDragging || e.pointerId !== orbitPointerId) return;
      const dx = e.clientX - orbitLastX;
      const dy = e.clientY - orbitLastY;
      orbitLastX = e.clientX;
      orbitLastY = e.clientY;
      sim.camYawOffset -= dx * 0.0065;
      sim.camPitchOffset = Math.max(
        -0.12,
        Math.min(0.65, sim.camPitchOffset + dy * 0.0045)
      );
    };
    const onViewportPointerUp = (e: PointerEvent) => {
      if (e.pointerId === orbitPointerId) {
        isOrbitDragging = false;
        orbitPointerId = null;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onViewportPointerDown);
    window.addEventListener('pointermove', onViewportPointerMove);
    window.addEventListener('pointerup', onViewportPointerUp);
    window.addEventListener('pointercancel', onViewportPointerUp);

    const setMountedCargoVisual = (kind: DeliveryOrder['packageKind'] | null) => {
      if (!playerBike) return;
      if (mountedPkgMesh) {
        playerBike.cargoPackageSlot.remove(mountedPkgMesh);
        disposeHierarchy(mountedPkgMesh);
        mountedPkgMesh = null;
      }
      if (kind) {
        mountedPkgMesh = buildPackageModel(kind, assets, 0.88);
        playerBike.cargoPackageSlot.add(mountedPkgMesh);
      }
    };

    const setHandPackageVisual = (kind: DeliveryOrder['packageKind'] | null) => {
      if (handPkgMesh) {
        shipperRig.handPackageSlot.remove(handPkgMesh);
        disposeHierarchy(handPkgMesh);
        handPkgMesh = null;
      }
      if (kind) {
        handPkgMesh = buildPackageModel(kind, assets, 0.72);
        shipperRig.handPackageSlot.add(handPkgMesh);
      }
    };

    const completeCurrentStopOrOrder = (order: DeliveryOrder) => {
      const perf = getEffectiveBikePerformance(simStateRef.current);
      if (order.stage === 'to_pickup') {
        const nextOrder: DeliveryOrder = { ...order, stage: 'to_dropoff' };
        activeOrderRef.current = nextOrder;
        setActiveOrder(nextOrder);
        setMountedCargoVisual(nextOrder.packageKind);
        audio.playCashChime();
        showToastRef.current(
          `Đã lấy hàng! Hãy giao tới ${nextOrder.dropoffs[0].label}!`
        );
        return;
      }

      if (order.stage === 'to_dropoff') {
        if (order.currentDropoffIndex + 1 < order.dropoffs.length) {
          const nextIdx = order.currentDropoffIndex + 1;
          const nextOrder: DeliveryOrder = {
            ...order,
            currentDropoffIndex: nextIdx,
          };
          activeOrderRef.current = nextOrder;
          setActiveOrder(nextOrder);
          audio.playCashChime();
          showToastRef.current(
            `Đã giao điểm ${nextIdx}/${order.dropoffs.length}! Tiếp tục tới ${order.dropoffs[nextIdx].label}!`
          );
          return;
        }

        // Order completely delivered!
        setMountedCargoVisual(null);
        const onTime = order.timeLeftSec > 0;
        const intact = order.cargoIntegrity >= 80;
        const timeRatio = Math.max(
          0,
          order.timeLeftSec / Math.max(1, order.timeLimitSec)
        );
        const integrityRatio = order.cargoIntegrity / 100;
        const earnedTip =
          onTime && intact
            ? Math.round(order.tipMaxVnd * (0.4 + 0.6 * timeRatio) * integrityRatio)
            : 0;
        const lateMult = onTime ? 1 : 0.65;
        const totalVnd =
          Math.round(
            (order.payoutVnd * perf.payoutMult * lateMult * integrityRatio +
              earnedTip) /
              500
          ) * 500;
        const xpGain = Math.round(order.xpReward * (onTime ? 1.15 : 0.7));
        const isPerfect = onTime && order.cargoIntegrity >= 95;
        const repDelta = isPerfect ? 0.08 : onTime ? 0.03 : -0.15;

        const prevSnapshot = simStateRef.current;
        const runScore = Math.round(totalVnd / 100) + (isPerfect ? 150 : 50);

        setSimState((prev) => {
          const xpRes = addSimXp(prev.level, prev.xp, xpGain);
          const nextOrders = prev.ordersCompleted + 1;
          const nextPerfect = prev.perfectDeliveries + (isPerfect ? 1 : 0);
          const nextMoney = prev.moneyVnd + totalVnd;
          const nextRep = Math.min(5.0, Math.max(1.0, prev.reputation + repDelta));

          const newlyUnlocked = [...prev.unlockedAchievements];
          for (const ach of SIM_ACHIEVEMENTS) {
            if (newlyUnlocked.includes(ach.id)) continue;
            const val =
              ach.metric === 'ordersCompleted'
                ? nextOrders
                : ach.metric === 'perfectDeliveries'
                ? nextPerfect
                : ach.metric === 'moneyVnd'
                ? nextMoney
                : prev.ownedBikeIds.length;
            if (val >= ach.target) newlyUnlocked.push(ach.id);
          }

          return {
            ...prev,
            moneyVnd: nextMoney,
            xp: xpRes.xp,
            level: xpRes.level,
            reputation: Number(nextRep.toFixed(2)),
            ordersCompleted: nextOrders,
            perfectDeliveries: nextPerfect,
            bestScore: prev.bestScore + runScore,
            unlockedAchievements: newlyUnlocked,
          };
        });

        onCompleteOrderSyncRef.current?.({
          score: prevSnapshot.bestScore + runScore,
          ordersDelivered: 1,
          coinsEarned: Math.max(12, Math.round(totalVnd / 1800)),
          durationSec: Math.max(
            15,
            Math.round(order.timeLimitSec - order.timeLeftSec)
          ),
        });

        activeOrderRef.current = null;
        setActiveOrder(null);
        sim.offerCooldownSec = 2.8;
        audio.playCashChime();
        showToastRef.current(
          `Giao thành công! +${formatVnd(totalVnd)} (+${xpGain} XP)${
            isPerfect ? ' · Hoàn Hảo ★' : ''
          }`
        );
      }
    };

    const getNearbyInteract = () => {
      const ord = activeOrderRef.current;
      if (ord && ord.stage === 'to_pickup') {
        const d = Math.hypot(ord.pickup.x - sim.x, ord.pickup.z - sim.z);
        if (d < 7.0) {
          return {
            kind: 'pickup' as const,
            label: `Nhận hàng · ${ord.pickup.label}`,
          };
        }
      } else if (ord && ord.stage === 'to_dropoff') {
        const drop = ord.dropoffs[ord.currentDropoffIndex];
        const d = Math.hypot(drop.x - sim.x, drop.z - sim.z);
        if (d < 7.0) {
          return {
            kind: 'dropoff' as const,
            label: `Giao hàng · ${drop.label}`,
          };
        }
      }
      for (const m of world.markers) {
        if (m.kind === 'gas' && Math.hypot(m.x - sim.x, m.z - sim.z) < 8.5) {
          return { kind: 'gas' as const, label: 'Đổ đầy xăng (20.000đ)', marker: m };
        }
        if (m.kind === 'garage' && Math.hypot(m.x - sim.x, m.z - sim.z) < 8.5) {
          return { kind: 'garage' as const, label: 'Sửa xe tại Gara (35.000đ)', marker: m };
        }
      }
      return null;
    };

    const handleInteractAction = () => {
      if (sim.dismountSeq || !isPlayingRef.current) return;
      const nearby = getNearbyInteract();
      if (!nearby) return;
      audio.unlock();

      if (nearby.kind === 'gas') {
        handleQuickServiceRef.current('refuel');
        return;
      }
      if (nearby.kind === 'garage') {
        handleQuickServiceRef.current('repair');
        return;
      }

      const ord = activeOrderRef.current;
      if (!ord) return;
      const tgt =
        nearby.kind === 'pickup'
          ? ord.pickup
          : ord.dropoffs[ord.currentDropoffIndex];

      sim.speedMs = 0;
      sim.dismountSeq = {
        mode: nearby.kind,
        timer: 0,
        targetX: tgt.x,
        targetZ: tgt.z,
      };

      if (nearby.kind === 'dropoff') {
        setMountedCargoVisual(null);
        setHandPackageVisual(ord.packageKind);
      } else {
        setHandPackageVisual(ord.packageKind);
      }
    };

    sceneHooksRef.current = {
      rebuildPlayerBike: mountBike,
      updatePaintOnly: (paintId) => {
        const p = PAINT_CATALOG.find((x) => x.id === paintId) ?? PAINT_CATALOG[0];
        playerBike?.setPaint(p);
      },
      updateTrimOnly: (trimId) => {
        playerBike?.setTrim(trimId);
      },
      setTrafficQuality: (q) => {
        renderer.setPixelRatio(getQualityDpr(q));
        const shadowOn = !cap.isSoftwareGl && !perf.isMobile && q !== 'low';
        renderer.shadowMap.enabled = shadowOn;
        sunLight.castShadow = shadowOn;
        traffic.setQuality(q);
      },
      toggleHeadlight: () => {
        sim.headlightManual = !(sim.headlightManual ?? sim.headlightOn);
      },
      resetCamera: () => {
        sim.camYawOffset = 0;
        sim.camPitchOffset = 0.14;
      },
      triggerHorn: () => {
        audio.unlock();
        audio.playHorn();
      },
      triggerInteract: handleInteractAction,
      audio,
    };

    // Keyboard bindings
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keyInputRef.current.up = true;
      else if (k === 's' || e.key === 'ArrowDown' || e.key === ' ') {
        if (e.key === ' ') e.preventDefault();
        keyInputRef.current.down = true;
      } else if (k === 'a' || e.key === 'ArrowLeft') keyInputRef.current.left = true;
      else if (k === 'd' || e.key === 'ArrowRight') keyInputRef.current.right = true;
      else if (k === 'e') handleInteractAction();
      else if (k === 'h') sceneHooksRef.current?.triggerHorn();
      else if (k === 'l') sceneHooksRef.current?.toggleHeadlight();
      else if (k === 'c') sceneHooksRef.current?.resetCamera();
      else if (e.key === 'Escape' && isPlayingRef.current) {
        setIsPaused((p) => !p);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keyInputRef.current.up = false;
      else if (k === 's' || e.key === 'ArrowDown' || e.key === ' ')
        keyInputRef.current.down = false;
      else if (k === 'a' || e.key === 'ArrowLeft') keyInputRef.current.left = false;
      else if (k === 'd' || e.key === 'ArrowRight') keyInputRef.current.right = false;
    };
    const onBlur = () => {
      keyInputRef.current = { left: false, right: false, up: false, down: false };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // ResizeObserver with dimension deduplication
    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      resizeRendererIfChanged(renderer, camera, w, h, lastSize);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Software-GL safe animation loop pacing (afterDraw vs requestAnimationFrame)
    const glCtx = renderer.getContext() as WebGL2RenderingContext;
    const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && glCtx instanceof WebGL2RenderingContext;

    const afterDraw = (cb: () => void) => {
      if (!cap.isSoftwareGl || !isWebGL2 || typeof glCtx.fenceSync !== 'function') {
        requestAnimationFrame(cb);
        return;
      }
      const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        setTimeout(cb, 80);
        return;
      }
      const started = performance.now();
      const poll = () => {
        if (disposed) {
          glCtx.deleteSync(sync);
          return;
        }
        const res = glCtx.clientWaitSync(sync, 0, 0);
        if (
          res === glCtx.ALREADY_SIGNALED ||
          res === glCtx.CONDITION_SATISFIED ||
          performance.now() - started > 80
        ) {
          glCtx.deleteSync(sync);
          requestAnimationFrame(cb);
        } else {
          setTimeout(poll, 4);
        }
      };
      setTimeout(poll, 16);
    };

    setLoadPct(100);
    setLoadLabel('Sẵn sàng xuất phát!');
    setWorldReady(true);

    let prevTime = performance.now();
    let rafHandle = 0;
    let isPausedHidden = typeof document !== 'undefined' && document.hidden;
    let lastRenderMs = 0;
    let activeWeatherRendered: WeatherKind = 'sunny';
    const adaptiveCtrl = createAdaptiveQualityController(perf.tier, (nextTier) => {
      if (nextTier === 'low') {
        renderer.shadowMap.enabled = false;
        sunLight.castShadow = false;
        renderer.setPixelRatio(getCappedPixelRatio(0.85));
        traffic.setQuality('low');
      } else {
        renderer.setPixelRatio(getCappedPixelRatio(1.0));
      }
    });

    const tick = () => {
      if (disposed || isPausedHidden) return;

      const now = performance.now();
      if (now - lastRenderMs < TARGET_FRAME_INTERVAL_MS) {
        rafHandle = requestAnimationFrame(tick);
        return;
      }
      const frameElapsed = lastRenderMs > 0 ? now - lastRenderMs : 33;
      lastRenderMs = now;
      adaptiveCtrl.recordFrameMs(frameElapsed, now);

      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      // FPS calculation
      sim.fpsCount += 1;
      sim.fpsAcc += dt;
      if (sim.fpsAcc >= 0.5) {
        sim.fpsLast = Math.round(sim.fpsCount / sim.fpsAcc);
        sim.fpsCount = 0;
        sim.fpsAcc = 0;
      }

      const st = simStateRef.current;
      const perf = getEffectiveBikePerformance(st);
      const paused = isPausedRef.current;

      // 1. Time of Day & Weather Engine
      if (!paused) {
        sim.worldClockSec = (sim.worldClockSec + dt * 45) % 86400; // 1 game hour = 80s real
        sim.weatherClockSec += dt;
        if (sim.weatherClockSec > 75) {
          sim.weatherClockSec = 0;
          sim.autoWeatherIdx = (sim.autoWeatherIdx + 1) % 5;
        }
      }

      const hourFloat = sim.worldClockSec / 3600;
      const autoTod: TimeOfDay =
        hourFloat >= 5.5 && hourFloat < 10
          ? 'morning'
          : hourFloat >= 10 && hourFloat < 14.5
          ? 'noon'
          : hourFloat >= 14.5 && hourFloat < 17.5
          ? 'afternoon'
          : hourFloat >= 17.5 && hourFloat < 19.5
          ? 'evening'
          : 'night';
      const activeTod = st.settings.timeMode === 'auto' ? autoTod : st.settings.timeMode;
      const todCfg = TIME_PRESETS[activeTod];

      const autoWeatherList: WeatherKind[] = [
        'sunny',
        'cloudy',
        'light_rain',
        'sunny',
        'heavy_rain',
        'fog',
      ];
      const activeWeather =
        st.settings.weatherMode === 'auto'
          ? autoWeatherList[sim.autoWeatherIdx % autoWeatherList.length]
          : st.settings.weatherMode;

      const isRain =
        activeWeather === 'light_rain' || activeWeather === 'heavy_rain';
      const isFog = activeWeather === 'fog';
      const isCloudy = activeWeather === 'cloudy' || isRain;

      // Apply sky, fog, lighting & wet-road roughness smoothly
      (scene.background as THREE.Color).setHex(todCfg.skyHex);
      if (isFog || isRain) {
        (scene.background as THREE.Color).lerp(new THREE.Color(0x64748b), 0.35);
      }
      const fog = scene.fog as THREE.Fog;
      fog.color.copy(scene.background as THREE.Color);
      fog.near = isFog ? 26 : isRain ? 55 : 95;
      fog.far = isFog ? 120 : isRain ? 210 : 300;

      sunLight.color.setHex(todCfg.sunColor);
      sunLight.intensity = todCfg.sunIntensity * (isCloudy ? 0.52 : 1.0);
      sunLight.position.set(
        sim.x + todCfg.sunPos[0],
        todCfg.sunPos[1],
        sim.z + todCfg.sunPos[2]
      );
      sunLight.target.position.set(sim.x, 0, sim.z);

      hemiLight.color.setHex(todCfg.ambColor);
      hemiLight.intensity = todCfg.ambIntensity * (isRain ? 0.72 : 1.0);

      // Streetlights & Night Window glow
      const nightGlow = todCfg.nightFactor;
      for (const m of world.streetLampGlowMats) {
        m.emissiveIntensity = nightGlow > 0.35 ? 1.85 : 0.1;
      }
      for (const m of world.lanternGlowMats) {
        m.emissiveIntensity = nightGlow > 0.35 ? 1.65 : 0.45;
      }
      for (const m of world.nightWindowMats) {
        if (nightGlow > 0.35) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = nightGlow * 0.9;
        } else {
          m.emissiveIntensity = 0;
        }
      }

      if (activeWeather !== activeWeatherRendered) {
        activeWeatherRendered = activeWeather;
        const targetRoughMap = isRain
          ? assets.textures.roadRoughnessWet
          : assets.textures.roadRoughnessDry;
        for (const rMat of world.roadSurfaceMats) {
          rMat.roughnessMap = targetRoughMap;
          rMat.roughness = isRain ? 0.35 : 0.85;
          rMat.needsUpdate = true;
        }
      }

      // Rain streaks update
      rainLines.visible = isRain;
      if (isRain && !paused) {
        const activeCount =
          activeWeather === 'heavy_rain' ? RAIN_COUNT : Math.floor(RAIN_COUNT * 0.48);
        rainGeo.setDrawRange(0, activeCount * 2);
        const dropSpeed = activeWeather === 'heavy_rain' ? 32 : 21;
        const arr = rainPositions;
        for (let i = 0; i < activeCount; i++) {
          rainSeeds[i * 3 + 1] -= dropSpeed * dt;
          if (rainSeeds[i * 3 + 1] < 0) rainSeeds[i * 3 + 1] = 22 + Math.random() * 4;
          const rx = sim.x + rainSeeds[i * 3];
          const ry = sim.y + rainSeeds[i * 3 + 1];
          const rz = sim.z + rainSeeds[i * 3 + 2];
          const idx = i * 6;
          arr[idx] = rx;
          arr[idx + 1] = ry;
          arr[idx + 2] = rz;
          arr[idx + 3] = rx - 0.16;
          arr[idx + 4] = ry - 0.72;
          arr[idx + 5] = rz - 0.12;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Drifting Tet blossom petals update (paused during rain)
      petalPoints.visible = !isRain;
      if (!isRain && !paused) {
        const tNow = now * 0.0012;
        for (let i = 0; i < PETAL_COUNT; i++) {
          petalSeeds[i * 4 + 1] -= 1.35 * dt;
          if (petalSeeds[i * 4 + 1] < 0.2) {
            petalSeeds[i * 4 + 1] = 12 + Math.random() * 4;
          }
          const ph = petalSeeds[i * 4 + 3];
          petalPositions[i * 3] =
            sim.x + petalSeeds[i * 4] + Math.sin(tNow + ph) * 1.15;
          petalPositions[i * 3 + 1] = sim.y + petalSeeds[i * 4 + 1];
          petalPositions[i * 3 + 2] =
            sim.z + petalSeeds[i * 4 + 2] + Math.cos(tNow * 0.85 + ph) * 1.15;
        }
        petalGeo.attributes.position.needsUpdate = true;
      }

      // Auto Headlight logic
      const autoNeedLight =
        st.settings.autoHeadlight &&
        (nightGlow > 0.45 || isRain || (sim.x < -42 && sim.x > -116 && Math.abs(sim.z + 78) < 9));
      sim.headlightOn =
        sim.headlightManual !== null ? sim.headlightManual : autoNeedLight;
      playerBike?.setHeadlight(sim.headlightOn);

      // 2. Active Career Loop (Physics, Dismount Cutscene, Traffic, Orders)
      if (!paused) {
        sim.crashCooldownSec = Math.max(0, sim.crashCooldownSec - dt);
        const passByProx = traffic.update(dt, sim.x, sim.z);
        if (passByProx > 0.15 && isPlayingRef.current) {
          audio.playNpcPassBy(passByProx);
        }
        missionVisuals.syncOrderVisuals(activeOrderRef.current, sim.x, sim.z, dt);
      }

      let throttle01 = 0;
      let brake01 = 0;

      if (isPlayingRef.current && !paused && playerBike) {
        if (sim.dismountSeq) {
          // Animated Get Off -> Pickup/Deliver -> Remount sequence
          const seq = sim.dismountSeq;
          seq.timer += dt;
          playerBike.setKickstandDown(true, dt * 8);
          playerBike.setCargoLidOpen(seq.timer < 1.1 ? Math.min(1, seq.timer * 3) : Math.max(0, 1 - (seq.timer - 1.1) * 4));

          if (seq.timer < 0.35) {
            shipperRig.setState('GettingOff', 0.12);
          } else if (seq.timer < 1.0) {
            // Detach shipper temporarily beside bike on ground facing target
            if (shipperRig.root.parent === playerBike.riderSeatAnchor) {
              scene.add(shipperRig.root);
            }
            shipperRig.root.position.set(
              sim.x - Math.cos(sim.yaw) * 0.9,
              sim.y,
              sim.z + Math.sin(sim.yaw) * 0.9
            );
            shipperRig.root.lookAt(seq.targetX, sim.y, seq.targetZ);
            shipperRig.setState(
              seq.mode === 'pickup' ? 'PickingUpPackage' : 'DeliveringPackage',
              0.15
            );
          } else if (seq.timer < 1.35) {
            setHandPackageVisual(null);
            shipperRig.setState('Riding', 0.18);
          } else {
            // Re-mount seat & complete order stop
            playerBike.riderSeatAnchor.add(shipperRig.root);
            shipperRig.root.position.set(0, -0.78, 0.04);
            shipperRig.root.rotation.set(0, 0, 0);
            playerBike.setCargoLidOpen(0);
            sim.dismountSeq = null;

            const ord = activeOrderRef.current;
            if (ord) completeCurrentStopOrOrder(ord);
          }
          shipperRig.update(dt);
        } else {
          // Normal Riding Physics
          const keys = keyInputRef.current;
          const touch = touchInputRef.current;

          throttle01 = Math.max(keys.up ? 1 : 0, touch.throttle);
          brake01 = Math.max(keys.down ? 1 : 0, touch.brake);
          const rawSteer =
            (keys.left ? 1 : 0) -
            (keys.right ? 1 : 0) -
            touch.steer * st.settings.touchSensitivity;
          const clampedSteer = Math.max(-1, Math.min(1, rawSteer));
          sim.steerSmoothed += (clampedSteer - sim.steerSmoothed) * Math.min(1, dt * 13);
          const steerInput = Math.abs(sim.steerSmoothed) < 0.01 ? 0 : sim.steerSmoothed;

          // Fuel & bike condition modifiers
          const lowFuelMult = st.fuelPct <= 1 ? 0.38 : 1.0;
          const lowHealthMult = st.bikeHealthPct <= 10 ? 0.72 : 1.0;
          const rainGrip = isRain ? 0.8 : 1.0;

          const effectiveTop = perf.topSpeedMs * lowFuelMult * lowHealthMult;
          if (throttle01 > 0.05) {
            sim.speedMs += perf.accelRate * throttle01 * lowFuelMult * dt;
          } else if (brake01 > 0.05) {
            if (sim.speedMs > 0.2) {
              sim.speedMs = Math.max(0, sim.speedMs - perf.brakeRate * brake01 * dt);
            } else {
              // Gentle reverse speed when stationary & holding brake
              sim.speedMs = Math.max(-4.5, sim.speedMs - 8 * brake01 * dt);
            }
          } else {
            // Natural rolling & aero drag
            sim.speedMs *= Math.max(0, 1 - dt * 1.45);
            if (Math.abs(sim.speedMs) < 0.08) sim.speedMs = 0;
          }

          sim.speedMs = Math.min(effectiveTop, sim.speedMs);

          // Turn rate scales smoothly with velocity so stationary wheels don't spin on spot
          const turnAuthority =
            Math.abs(sim.speedMs) > 0.35
              ? Math.min(1, Math.abs(sim.speedMs) / 5.5) *
                (sim.speedMs >= 0 ? 1 : -0.7)
              : 0;
          const targetSteer = steerInput * 0.46;
          sim.steerAngle += (targetSteer - sim.steerAngle) * Math.min(1, dt * 11);
          sim.yaw +=
            steerInput *
            2.15 *
            perf.bike.handling *
            rainGrip *
            turnAuthority *
            dt;

          const targetLean =
            steerInput *
            Math.min(0.4, (Math.abs(sim.speedMs) / 18) * 0.38) *
            (sim.speedMs >= 0 ? 1 : 0);
          sim.leanAngle += (targetLean - sim.leanAngle) * Math.min(1, dt * 9);

          const prevX = sim.x;
          const prevZ = sim.z;
          const vx = -Math.sin(sim.yaw) * sim.speedMs;
          const vz = -Math.cos(sim.yaw) * sim.speedMs;
          sim.x = Math.max(-CITY_BOUND, Math.min(CITY_BOUND, sim.x + vx * dt));
          sim.z = Math.max(-CITY_BOUND, Math.min(CITY_BOUND, sim.z + vz * dt));
          sim.y = world.getSurfaceHeightAt(sim.x, sim.z, sim.y);

          // Building & World Structure AABB Collisions (with vertical height/minY check + smooth wall slide)
          const bikeR = 0.72;
          for (const b of world.colliders) {
            const bMinY = b.minY ?? 0;
            if (sim.y >= b.height - 0.1 || sim.y + 1.55 <= bMinY) continue;
            if (
              sim.x + bikeR > b.minX &&
              sim.x - bikeR < b.maxX &&
              sim.z + bikeR > b.minZ &&
              sim.z - bikeR < b.maxZ
            ) {
              const overlapL = sim.x + bikeR - b.minX;
              const overlapR = b.maxX - (sim.x - bikeR);
              const overlapF = sim.z + bikeR - b.minZ;
              const overlapB = b.maxZ - (sim.z - bikeR);
              const minO = Math.min(overlapL, overlapR, overlapF, overlapB);
              const hitXWall = minO === overlapL || minO === overlapR;
              if (minO === overlapL) sim.x = b.minX - bikeR;
              else if (minO === overlapR) sim.x = b.maxX + bikeR;
              else if (minO === overlapF) sim.z = b.minZ - bikeR;
              else sim.z = b.maxZ + bikeR;

              if (Math.abs(sim.speedMs) > 6.5 && sim.crashCooldownSec <= 0) {
                sim.crashCooldownSec = 0.55;
                audio.playCrash(Math.min(1, Math.abs(sim.speedMs) / 22));
                sim.camShake = 0.28;
                const dmg = Math.min(18, Math.round(Math.abs(sim.speedMs) * 0.75));
                setSimState((prev) => ({
                  ...prev,
                  bikeHealthPct: Math.max(10, prev.bikeHealthPct - dmg),
                }));
                if (activeOrderRef.current?.fragility) {
                  const nextFrag = Math.max(
                    30,
                    activeOrderRef.current.cargoIntegrity -
                      Math.round(dmg * 1.4 * perf.cargoProtectMult)
                  );
                  activeOrderRef.current = {
                    ...activeOrderRef.current,
                    cargoIntegrity: nextFrag,
                  };
                  setActiveOrder(activeOrderRef.current);
                  showToastRef.current(`Va chạm! Độ nguyên vẹn hàng: ${nextFrag}%`);
                }
              }
              // Smoothly slide along wall tangent while damping perpendicular impact
              const tangentSpeedRatio = hitXWall
                ? Math.abs(Math.cos(sim.yaw))
                : Math.abs(Math.sin(sim.yaw));
              sim.speedMs *= Math.max(0.28, Math.min(0.82, tangentSpeedRatio));
            }
          }

          // NPC Traffic Collisions
          const tCol = traffic.checkPlayerCollision(sim.x, sim.z, sim.y, bikeR);
          if (tCol.hit) {
            sim.x += tCol.pushX;
            sim.z += tCol.pushZ;
            if (Math.abs(sim.speedMs) > 5.0 && sim.crashCooldownSec <= 0) {
              sim.crashCooldownSec = 0.55;
              audio.playCrash(Math.min(1, tCol.relSpeed / 20));
              sim.camShake = 0.34;
              const dmg = Math.min(20, Math.round(Math.abs(sim.speedMs) * 0.9));
              setSimState((prev) => ({
                ...prev,
                bikeHealthPct: Math.max(10, prev.bikeHealthPct - dmg),
              }));
              if (activeOrderRef.current?.fragility) {
                const nextFrag = Math.max(
                  25,
                  activeOrderRef.current.cargoIntegrity -
                    Math.round(dmg * 1.5 * perf.cargoProtectMult)
                );
                activeOrderRef.current = {
                  ...activeOrderRef.current,
                  cargoIntegrity: nextFrag,
                };
                setActiveOrder(activeOrderRef.current);
              }
            }
            sim.speedMs *= 0.25;
          }

          // Fuel burn & distance accumulation
          const distDelta = Math.hypot(sim.x - prevX, sim.z - prevZ);
          if (distDelta > 0.01) {
            const fuelDrop = (distDelta / 1000) * 4.5 * perf.fuelBurnMult;
            setSimState((prev) => ({
              ...prev,
              fuelPct: Math.max(0, prev.fuelPct - fuelDrop),
              totalDistanceKm: prev.totalDistanceKm + distDelta / 1000,
            }));
          }

          // Update Motorcycle Rig & Shipper Animation State
          playerBike.root.position.set(sim.x, sim.y, sim.z);
          playerBike.root.rotation.y = sim.yaw;
          playerBike.setSteerAndLean(sim.steerAngle, sim.leanAngle);
          playerBike.setWheelSpin((sim.speedMs * dt) / 0.3);
          playerBike.setBraking(brake01 > 0.1);
          playerBike.setKickstandDown(Math.abs(sim.speedMs) < 0.2, dt * 8);

          let animState: ShipperAnimState = 'Riding';
          if (Math.abs(sim.speedMs) < 0.35) animState = 'Idle';
          else if (brake01 > 0.25) animState = 'Braking';
          else if (steerInput > 0.28) animState = 'TurningLeft';
          else if (steerInput < -0.28) animState = 'TurningRight';
          else if (throttle01 > 0.45) animState = 'Accelerating';
          shipperRig.setState(animState, 0.16);
          shipperRig.update(dt);

          // Delivery Order Offer & Countdown timers
          const ord = activeOrderRef.current;
          if (!ord) {
            sim.offerCooldownSec -= dt;
            if (sim.offerCooldownSec <= 0) {
              const newOrd = generateDeliveryOrder(
                world,
                st.level,
                perf.bike.cargoCapacity,
                sim.x,
                sim.z
              );
              activeOrderRef.current = newOrd;
              setActiveOrder(newOrd);
              sim.offerCooldownSec = 6.0;
            }
          } else if (ord.stage === 'offered') {
            ord.expiresInOfferSec -= dt;
            if (ord.expiresInOfferSec <= 0) {
              activeOrderRef.current = null;
              setActiveOrder(null);
              sim.offerCooldownSec = 3.5;
            }
          } else {
            ord.timeLeftSec = Math.max(0, ord.timeLeftSec - dt);
          }
        }
      } else if (playerBike) {
        // Gentle idle showroom pose on title screen
        playerBike.root.position.set(sim.x, sim.y, sim.z);
        playerBike.root.rotation.y = sim.yaw;
        playerBike.setKickstandDown(true, 1);
        shipperRig.setState('Idle', 0.2);
        shipperRig.update(dt);
      }

      // 3. Third-Person Chase Camera with Orbit + Wall Collision Prevention
      const speedKmh = Math.abs(sim.speedMs) * 3.6;
      if (!isOrbitDragging && speedKmh > 14 && isPlayingRef.current) {
        sim.camYawOffset += (0 - sim.camYawOffset) * Math.min(1, dt * 2.2);
      }

      const camAngle = sim.yaw + sim.camYawOffset;
      const dist = st.settings.cameraDistance + Math.min(1.4, (speedKmh / 100) * 1.4);
      const height = st.settings.cameraHeight + sim.camPitchOffset * 2.2;

      _camTarget.set(sim.x, sim.y + 1.35, sim.z);
      _camDesired.set(
        sim.x + Math.sin(camAngle) * dist,
        sim.y + height,
        sim.z + Math.cos(camAngle) * dist
      );

      // Ray-march segment against building colliders so desired camera never enters walls
      const clampCameraRay = (posVec: THREE.Vector3) => {
        _fwdDir.subVectors(posVec, _camTarget);
        for (let step = 0.25; step <= 1.0; step += 0.08) {
          const cx = _camTarget.x + _fwdDir.x * step;
          const cz = _camTarget.z + _fwdDir.z * step;
          const cy = _camTarget.y + _fwdDir.y * step;
          const blocked = world.colliders.some(
            (b) =>
              cy >= (b.minY ?? 0) - 0.2 &&
              cy < b.height + 0.5 &&
              cx > b.minX - 0.35 &&
              cx < b.maxX + 0.35 &&
              cz > b.minZ - 0.35 &&
              cz < b.maxZ + 0.35
          );
          if (blocked) {
            posVec.copy(_camTarget).addScaledVector(_fwdDir, Math.max(0.24, step - 0.1));
            break;
          }
        }
      };

      clampCameraRay(_camDesired);

      if (sim.camShake > 0) {
        sim.camShake = Math.max(0, sim.camShake - dt);
        _camDesired.x += (Math.random() - 0.5) * sim.camShake * 0.9;
        _camDesired.y += (Math.random() - 0.5) * sim.camShake * 0.6;
      }

      if (!isPlayingRef.current) {
        // Gentle scenic third-person title camera angle
        const t = now * 0.00025;
        camera.position.set(
          sim.x + Math.sin(t) * 5.2,
          sim.y + 2.35,
          sim.z + Math.cos(t) * 5.2
        );
        camera.lookAt(sim.x, sim.y + 1.05, sim.z);
      } else {
        const camAlpha = 1 - Math.exp(-12 * dt);
        camera.position.lerp(_camDesired, camAlpha);
        clampCameraRay(camera.position);
        camera.lookAt(_camTarget);
      }

      const targetFov = 58 + Math.min(12, (speedKmh / 100) * 12);
      if (Math.abs(camera.fov - targetFov) > 0.15) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      }

      minimapPoseRef.current.x = sim.x;
      minimapPoseRef.current.z = sim.z;
      minimapPoseRef.current.yaw = sim.yaw;

      audio.updateLoop(
        speedKmh,
        throttle01,
        activeWeather === 'heavy_rain' ? 1 : activeWeather === 'light_rain' ? 0.55 : 0,
        isPlayingRef.current && !paused
      );

      // Sync React HUD at ~10 Hz (avoids excessive React re-renders!)
      sim.hudSyncAcc += dt;
      if (sim.hudSyncAcc >= 0.1) {
        sim.hudSyncAcc = 0;
        const hh = String(Math.floor(hourFloat) % 24).padStart(2, '0');
        const mm = String(Math.floor((hourFloat % 1) * 60)).padStart(2, '0');
        const nearby = getNearbyInteract();
        const ord = activeOrderRef.current;
        let tDist = 0;
        if (ord && ord.stage !== 'offered') {
          const tgt =
            ord.stage === 'to_pickup'
              ? ord.pickup
              : ord.dropoffs[ord.currentDropoffIndex];
          tDist = Math.round(Math.hypot(tgt.x - sim.x, tgt.z - sim.z));
        }

        // Trigger React refresh on offered countdown
        if (ord) {
          setActiveOrder({ ...ord });
        }

        setHud({
          speedKmh: Math.round(speedKmh),
          fps: sim.fpsLast,
          districtId: world.getDistrictAt(sim.x, sim.z),
          timeOfDay: activeTod,
          weather: activeWeather,
          clockText: `${hh}:${mm}`,
          headlightOn: sim.headlightOn,
          targetDistM: tDist,
          interactAction: nearby,
          isDismounting: sim.dismountSeq !== null,
        });
      }

      if (!isInspectorOpenRef.current) {
        renderer.render(scene, camera);
      }
      afterDraw(() => {
        if (!disposed && !isPausedHidden) rafHandle = requestAnimationFrame(tick);
      });
    };

    const unbindVisibility = bindVisibilityPause(
      () => {
        isPausedHidden = true;
        cancelAnimationFrame(rafHandle);
      },
      () => {
        if (disposed) return;
        isPausedHidden = false;
        prevTime = performance.now();
        lastRenderMs = 0;
        rafHandle = requestAnimationFrame(tick);
      }
    );

    if (!isPausedHidden) {
      rafHandle = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      unbindVisibility();
      cancelAnimationFrame(rafHandle);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('pointerdown', onViewportPointerDown);
      window.removeEventListener('pointermove', onViewportPointerMove);
      window.removeEventListener('pointerup', onViewportPointerUp);
      window.removeEventListener('pointercancel', onViewportPointerUp);

      shipperRig.dispose();
      disposeHierarchy(world.root);
      audio.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      assets.disposeAll();
      envTarget.dispose();
      pmremGen.dispose();
      releaseWebGLRenderer(renderer);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeDistrict = DISTRICT_INFO[hud.districtId];
  const xpGoal = xpNeededForLevel(simState.level);
  const xpPct = Math.min(100, Math.round((simState.xp / xpGoal) * 100));

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-slate-950 font-sans text-white">
      {/* Three.js Fullscreen 3D Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* Initial Loading Overlay (shown until WebGL & City finish building) */}
      {!worldReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090F1E] px-6 text-center">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <h1 className="text-xl font-black tracking-wide text-amber-400">
              DELIVERY LIFE SIMULATOR 3D
            </h1>
            <p className="mt-1 text-xs text-slate-400">{loadLabel}</p>
            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-200"
                style={{ width: `${loadPct}%` }}
              />
            </div>
            <div className="mt-2 text-right text-xs font-bold text-amber-300">
              {loadPct}%
            </div>
          </div>
        </div>
      )}

      {/* Top HUD (Compact, non-blocking, NO backdrop-blur) */}
      {worldReady && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-2 sm:flex-nowrap sm:p-3.5">
          {/* Top-Left: Shipper Career Profile + Bike Vitals */}
          <div className="pointer-events-auto flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-700/90 bg-[#0B1020]/90 px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-lg">
              <span className="text-xs sm:text-sm font-black text-emerald-400">
                {formatVnd(simState.moneyVnd)}
              </span>
              <span className="h-3.5 w-px bg-slate-700" />
              <div className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-amber-300">
                <span>Lv.{simState.level}</span>
                <div className="h-1.5 w-10 sm:w-12 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>
              <span className="h-3.5 w-px bg-slate-700" />
              <span className="flex items-center gap-0.5 text-[11px] sm:text-xs font-bold text-yellow-300">
                <Star className="h-3 w-3 sm:h-3.5 sm:w-3.5 fill-yellow-400 text-yellow-400" />
                {simState.reputation.toFixed(1)}
              </span>
            </div>

            {/* Fuel, Condition & Current District */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-700/80 bg-[#0B1020]/88 px-2 py-1 text-[10px] sm:text-[11px] font-bold shadow">
              <span className="flex items-center gap-1 text-rose-300">
                <Fuel className="h-3 w-3" />
                {Math.round(simState.fuelPct)}%
              </span>
              <span className="flex items-center gap-1 text-sky-300">
                <Wrench className="h-3 w-3" />
                {Math.round(simState.bikeHealthPct)}%
              </span>
              <span className="h-3 w-px bg-slate-700" />
              <span className="flex items-center gap-1 text-slate-200 max-w-[115px] truncate sm:max-w-none">
                <MapPin className="h-3 w-3 shrink-0 text-emerald-400" />
                {activeDistrict.name}
              </span>
              {simState.settings.showFps && (
                <span className="rounded bg-slate-800 px-1 py-0.5 text-[10px] text-lime-300">
                  {hud.fps} FPS
                </span>
              )}
            </div>
          </div>

          {/* Top-Center: Active Delivery Status or New Order Offer */}
          {isPlaying && activeOrder && (
            <div className="pointer-events-auto order-3 w-full max-w-[270px] sm:order-none sm:w-auto sm:max-w-sm">
              {activeOrder.stage === 'offered' ? (
                <div className="rounded-xl border-2 border-amber-400 bg-[#0F172A]/95 p-2 sm:p-2.5 shadow-2xl">
                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-black text-amber-300">
                    <span className="flex items-center gap-1 truncate">
                      <Package className="h-3.5 w-3.5 shrink-0" />
                      Đơn Mới: {activeOrder.categoryLabel}
                    </span>
                    <span className="shrink-0 text-emerald-300">
                      {formatVnd(activeOrder.payoutVnd)}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] sm:text-[11px] text-slate-300 line-clamp-2">
                    Lấy: <strong className="text-white">{activeOrder.pickup.label}</strong> →
                    Giao:{' '}
                    <strong className="text-white">
                      {activeOrder.dropoffs.map((d) => d.label).join(' → ')}
                    </strong>
                  </div>
                  <div className="mt-1.5 sm:mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAcceptOrder}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500 py-1.5 text-[11px] sm:text-xs font-black text-slate-950 hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Nhận Đơn ({Math.ceil(activeOrder.expiresInOfferSec)}s)
                    </button>
                    <button
                      type="button"
                      onClick={handleDeclineOrder}
                      className="flex items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-500/70 bg-[#0B1020]/92 px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-xl">
                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-extrabold">
                    <span
                      className={`truncate ${
                        activeOrder.stage === 'to_pickup'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {activeOrder.stage === 'to_pickup'
                        ? `Lấy hàng: ${activeOrder.pickup.label}`
                        : `Giao (${activeOrder.currentDropoffIndex + 1}/${
                            activeOrder.dropoffs.length
                          }): ${activeOrder.dropoffs[activeOrder.currentDropoffIndex].label}`}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-slate-200">
                      <Navigation className="h-3 w-3 text-sky-400" />
                      {hud.targetDistM}m
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-300">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-amber-400" />
                      {Math.ceil(activeOrder.timeLeftSec)}s
                    </span>
                    {activeOrder.fragility > 0 && (
                      <span className="font-bold text-rose-300">
                        Dễ vỡ: {activeOrder.cargoIntegrity}%
                      </span>
                    )}
                    <span className="font-bold text-emerald-400">
                      +{formatVnd(activeOrder.payoutVnd)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top-Right: Toolbar + Speedometer + Minimap */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1020]/90 px-2.5 py-1 text-[11px] font-bold text-slate-200">
                <span>{hud.clockText}</span>
                <span className="text-slate-500">·</span>
                <span className="text-sky-300">{WEATHER_LABELS[hud.weather]}</span>
              </div>

              <button
                type="button"
                onClick={() => setShowGarage(true)}
                className="rounded-xl border border-amber-400/70 bg-amber-500/20 px-2.5 py-1.5 text-xs font-extrabold text-amber-300 shadow"
              >
                Gara
              </button>
              <button
                type="button"
                onClick={() => setShowInspector(true)}
                title="Kiểm Tra Model 3D 360° & Xuất GLB"
                className="flex h-8 items-center gap-1 rounded-xl border border-sky-500/60 bg-sky-950/80 px-2 text-xs font-bold text-sky-300"
              >
                <Box className="h-3.5 w-3.5" />
                <span className="hidden md:inline">3D Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="Cài đặt"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#0B1020]/90 text-slate-200"
              >
                <Settings className="h-4 w-4" />
              </button>
              {onToggleSound && (
                <button
                  type="button"
                  onClick={onToggleSound}
                  title="Âm thanh"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#0B1020]/90 text-slate-200"
                >
                  {soundEffects ? (
                    <Volume2 className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  )}
                </button>
              )}
              {fullscreenSupported && onToggleFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  title="Toàn màn hình"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#0B1020]/90 text-slate-200"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
              )}
              {isPlaying && (
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  title="Tạm dừng"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#0B1020]/90 text-slate-200"
                >
                  <Pause className="h-4 w-4" />
                </button>
              )}
            </div>

            {isPlaying && (
              <div className="flex items-end gap-2">
                {/* Digital Speedometer */}
                <div className="flex flex-col items-center rounded-xl border border-slate-700 bg-[#0B1020]/90 px-2.5 py-1 shadow-lg">
                  <span className="text-lg font-black leading-none text-sky-300">
                    {hud.speedKmh}
                  </span>
                  <span className="text-[9px] font-bold text-slate-400">KM/H</span>
                </div>
                <MinimapRadar
                  poseRef={minimapPoseRef}
                  markers={worldMarkers}
                  activeOrder={activeOrder}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-xl border border-amber-400/70 bg-slate-900/95 px-4 py-1.5 text-xs font-extrabold text-amber-300 shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Touch & Action Controls during Active Driving */}
      {worldReady && isPlaying && !isPaused && !showGarage && !showSettings && !showInspector && (
        <TouchControls
          inputRef={touchInputRef}
          headlightOn={hud.headlightOn}
          interactLabel={hud.interactAction?.label ?? null}
          onToggleHeadlight={() => sceneHooksRef.current?.toggleHeadlight()}
          onHorn={() => sceneHooksRef.current?.triggerHorn()}
          onInteract={() => sceneHooksRef.current?.triggerInteract()}
          onResetCamera={() => sceneHooksRef.current?.resetCamera()}
        />
      )}

      {/* Title Screen Banner (leaves 3D Motorcycle & City visible in center!) */}
      {worldReady && !isPlaying && !showGarage && !showSettings && !showInspector && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex flex-col items-center px-4">
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-slate-700 bg-[#0B1020]/92 p-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-amber-400">
                  DELIVERY LIFE SIMULATOR 3D
                </h1>
                <p className="text-xs text-slate-300">
                  Xin chào <strong className="text-white">{playerName}</strong> · Lái xe
                  góc nhìn thứ 3 qua 6 khu vực thành phố thực tế
                </p>
              </div>
              <div className="text-right text-[11px] text-slate-400">
                <div>Đơn đã giao: {simState.ordersCompleted}</div>
                <div>Quãng đường: {simState.totalDistanceKm.toFixed(1)} km</div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startCareerPlay}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:brightness-105"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Bắt Đầu Lái Xe Giao Hàng
              </button>
              <button
                type="button"
                onClick={() => setShowGarage(true)}
                className="rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-slate-700"
              >
                Gara & Xe Máy
              </button>
              <button
                type="button"
                onClick={() => setShowInspector(true)}
                className="flex items-center gap-1 rounded-xl border border-sky-500/60 bg-sky-950/70 px-3 py-2.5 text-xs font-extrabold text-sky-300 hover:bg-sky-900/70"
              >
                <Box className="h-4 w-4" />
                Model 3D (360°)
              </button>
              {onShowLeaderboard && (
                <button
                  type="button"
                  onClick={onShowLeaderboard}
                  className="flex items-center gap-1 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-xs font-bold text-sky-300 hover:bg-slate-700"
                >
                  <Award className="h-4 w-4" />
                  BXH
                </button>
              )}
              {onExitMenu && (
                <button
                  type="button"
                  onClick={onExitMenu}
                  className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-4 w-4" />
                  Thoát
                </button>
              )}
            </div>

            <div className="mt-2.5 text-center text-[10px] text-slate-400">
              PC: WASD/Mũi tên · Mobile: Nút Trái/Phải &amp; Ga/Phanh · E Nhận/Giao hàng Tết · L Đèn pha · H Còi · C Đặt lại góc nhìn
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {isPaused && !showGarage && !showSettings && !showInspector && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0F172A] p-5 text-center shadow-2xl">
            <h2 className="text-lg font-black text-amber-400">TẠM DỪNG CHUYẾN ĐI</h2>
            <p className="mt-1 text-xs text-slate-400">
              Khu vực hiện tại: {activeDistrict.name}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setIsPaused(false)}
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-black text-slate-950"
              >
                Tiếp Tục Lái Xe
              </button>
              <button
                type="button"
                onClick={() => setShowGarage(true)}
                className="w-full rounded-xl border border-slate-600 bg-slate-800 py-2 text-xs font-bold text-amber-300"
              >
                Mở Gara & Nâng Cấp
              </button>
              <button
                type="button"
                onClick={() => setShowInspector(true)}
                className="w-full rounded-xl border border-sky-600/60 bg-sky-950/70 py-2 text-xs font-bold text-sky-300"
              >
                Kiểm Tra Model 3D (360° Studio)
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="w-full rounded-xl border border-slate-600 bg-slate-800 py-2 text-xs font-bold text-sky-300"
              >
                Cài Đặt Đồ Họa & Thời Tiết
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPaused(false);
                  setIsPlaying(false);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-slate-300"
              >
                Về Màn Hình Chính
              </button>
              {onExitMenu && (
                <button
                  type="button"
                  onClick={onExitMenu}
                  className="w-full rounded-xl border border-red-800/60 bg-red-950/50 py-2 text-xs font-bold text-red-300"
                >
                  Thoát Về Cổng Game
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Garage Shop Modal */}
      {showGarage && (
        <GarageShopModal
          simState={simState}
          onClose={() => setShowGarage(false)}
          onSelectOrBuyBike={handleSelectOrBuyBike}
          onSelectOrBuyPaint={handleSelectOrBuyPaint}
          onSelectOrBuyTrim={handleSelectOrBuyTrim}
          onUpgrade={handleUpgrade}
          onQuickService={handleQuickService}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={simState.settings}
          isSoftwareGl={isSoftwareGl}
          onUpdate={(patch) => {
            setSimState((prev) => {
              const nextSettings = { ...prev.settings, ...patch };
              if (patch.graphicsQuality) {
                sceneHooksRef.current?.setTrafficQuality(patch.graphicsQuality);
              }
              return { ...prev, settings: nextSettings };
            });
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* 360° Interactive Model Inspector & GLB Exporter */}
      {showInspector && (
        <ModelInspectorModal
          initialModelId={simState.selectedBikeId}
          onClose={() => setShowInspector(false)}
        />
      )}
    </div>
  );
};
