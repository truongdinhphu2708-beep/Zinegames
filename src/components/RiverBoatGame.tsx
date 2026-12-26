import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  ChevronLeft,
  CloudLightning,
  Coins,
  Compass,
  Flame,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_OPTIONS } from '../data/initialData';
import { GameDifficulty } from '../types';
import { playUiSound } from '../utils/soundEffects';
import { GlobalLeaderboard } from './GlobalLeaderboard';
import {
  LandscapeGameViewport,
  requestGameFullscreen,
  useLandscapeStage,
} from './LandscapeGameViewport';
import { GamePhase } from './StarCatcherGame';

interface RiverBoatGameProps {
  bestBoatScore?: number;
  coins?: number;
  playerName: string;
  playerEmail?: string | null;
  currentUserUid?: string | null;
  soundEffects?: boolean;
  autoStartKey?: number;
  onGoogleSignIn?: () => void;
  onToggleSound?: () => void;
  onOpenSettings?: () => void;
  onExitMenu?: () => void;
  onPhaseChange?: (phase: GamePhase) => void;
  onCompleteBoatRun: (run: {
    difficulty: GameDifficulty;
    score: number;
    distanceMeters: number;
    itemsCaught: number;
    maxCombo: number;
    durationSec: number;
    coinsEarned: number;
  }) => void;
}

type BoatMenuTab = 'main' | 'difficulty' | 'leaderboard';

type BoatEntityKind =
  | 'rock'
  | 'stake'
  | 'hyacinth'
  | 'net'
  | 'traffic_sampan'
  | 'traffic_speedboat'
  | 'traffic_barge'
  | 'lane_boost'
  | 'lantern'
  | 'water_star'
  | 'lixi'
  | 'boost';

type RiverTwistType = 'none' | 'whirlpool' | 'night_wind';

interface BoatEntity {
  id: number;
  nx: number;
  y: number;
  baseWidth: number;
  baseHeight: number;
  kind: BoatEntityKind;
  speedOffset: number;
  driftVxNorm: number;
  wobbleSeed: number;
}

interface BoatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind?: 'drop' | 'glow' | 'spark';
}

interface BoatPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface BoatWake {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface ShoreLandmark {
  id: number;
  side: 'left' | 'right';
  y: number;
  kind:
    | 'palm'
    | 'lantern_post'
    | 'pagoda'
    | 'stilt_house'
    | 'bamboo_clump'
    | 'flag_dock';
}

interface Firefly {
  nx: number;
  ny: number;
  phase: number;
  speedX: number;
  speedY: number;
  size: number;
  warm: boolean;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export interface BoatRunRecord {
  id: string;
  score: number;
  distanceMeters: number;
  maxCombo: number;
  difficulty: GameDifficulty;
  playedAt: number;
}

interface BoatLocalStorageData {
  bestScore: number;
  bestDistance: number;
  bestCombo: number;
  runs: BoatRunRecord[];
}

const BOAT_STORAGE_KEY = 'zine_boat_records_v1';
const BOAT_MENU_ORIGINAL_ART = '/assets/aistudio/Thuy_n_20261209_121548_0000_a109e24a.png';
const STAGE_LENGTH_METERS = 250;
const STORM_INTERVAL_MS = 60000;
const STORM_DURATION_MS = 10000;
const STORM_WARNING_MS = 3000;
const HIGHWAY_LANES = [0.14, 0.38, 0.62, 0.86];

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const VIETNAM_RIVER_STAGES = [
  {
    name: 'Chợ Nổi Cái Răng',
    bgSrc: '/assets/backgrounds/vn_cairang_market.jpg',
    skyTop: '#161438',
    skyMid: '#7C2D12',
    skyHorizon: '#F59E0B',
    waterTop: '#08384A',
    waterMid: '#052538',
    waterBot: '#031320',
  },
  {
    name: 'Bến Hội An Đèn Lồng',
    bgSrc: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
    skyTop: '#0B132B',
    skyMid: '#4C1D95',
    skyHorizon: '#FB7185',
    waterTop: '#0A364B',
    waterMid: '#06213B',
    waterBot: '#040F24',
  },
  {
    name: 'Vịnh Hạ Long Đá Ngầm',
    bgSrc: '/assets/backgrounds/vn_halong_bay.jpg',
    skyTop: '#062639',
    skyMid: '#0E647B',
    skyHorizon: '#38BDF8',
    waterTop: '#0A4446',
    waterMid: '#062C33',
    waterBot: '#03191F',
  },
  {
    name: 'Cầu Rồng Sông Hàn',
    bgSrc: '/assets/backgrounds/vn_danang_dragon.jpg',
    skyTop: '#091022',
    skyMid: '#1E3A8A',
    skyHorizon: '#F97316',
    waterTop: '#083652',
    waterMid: '#06223C',
    waterBot: '#031222',
  },
  {
    name: 'Cố Đô Huế Sông Hương',
    bgSrc: '/assets/backgrounds/vn_hue_citadel.jpg',
    skyTop: '#060B1E',
    skyMid: '#312E81',
    skyHorizon: '#F43F5E',
    waterTop: '#0C2D4E',
    waterMid: '#081D3A',
    waterBot: '#040E21',
  },
];

function loadBoatLocalRecords(): BoatLocalStorageData {
  if (typeof window === 'undefined') {
    return { bestScore: 0, bestDistance: 0, bestCombo: 0, runs: [] };
  }
  try {
    const raw = window.localStorage.getItem(BOAT_STORAGE_KEY);
    if (!raw) return { bestScore: 0, bestDistance: 0, bestCombo: 0, runs: [] };
    const parsed = JSON.parse(raw) as Partial<BoatLocalStorageData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, parsed.bestScore) : 0,
      bestDistance:
        typeof parsed.bestDistance === 'number' ? Math.max(0, parsed.bestDistance) : 0,
      bestCombo: typeof parsed.bestCombo === 'number' ? Math.max(0, parsed.bestCombo) : 0,
      runs: Array.isArray(parsed.runs) ? parsed.runs.slice(0, 12) : [],
    };
  } catch {
    return { bestScore: 0, bestDistance: 0, bestCombo: 0, runs: [] };
  }
}

function saveBoatLocalRecord(run: BoatRunRecord): BoatLocalStorageData {
  const current = loadBoatLocalRecords();
  const nextRuns = [run, ...current.runs]
    .sort((a, b) => b.score - a.score || b.distanceMeters - a.distanceMeters)
    .slice(0, 10);
  const next: BoatLocalStorageData = {
    bestScore: Math.max(current.bestScore, run.score),
    bestDistance: Math.max(current.bestDistance, run.distanceMeters),
    bestCombo: Math.max(current.bestCombo, run.maxCombo),
    runs: nextRuns,
  };
  try {
    window.localStorage.setItem(BOAT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function activeDifficultyInterval(diff: GameDifficulty): number {
  if (diff === 'easy') return 560;
  if (diff === 'turbo') return 350;
  return 440;
}

const LifeBuoyIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active = true,
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="8.5"
      fill="none"
      stroke={active ? '#F97316' : 'rgba(255,255,255,0.22)'}
      strokeWidth="4.2"
    />
    <circle
      cx="12"
      cy="12"
      r="8.5"
      fill="none"
      stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.34)'}
      strokeWidth="4.2"
      strokeDasharray="4.5 8.85"
      strokeDashoffset="2.2"
    />
    <circle
      cx="12"
      cy="12"
      r="10.4"
      fill="none"
      stroke={active ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.12)'}
      strokeWidth="0.9"
    />
  </svg>
);

const RiverBoatGameInner: React.FC<RiverBoatGameProps> = ({
  bestBoatScore = 0,
  coins = 0,
  playerName,
  playerEmail = null,
  currentUserUid = null,
  soundEffects = true,
  autoStartKey = 0,
  onGoogleSignIn,
  onToggleSound,
  onOpenSettings,
  onExitMenu,
  onPhaseChange,
  onCompleteBoatRun,
}) => {
  const {
    logicalWidth,
    logicalHeight,
    isFullscreen,
    fullscreenSupported,
    toggleFullscreen,
    toStagePoint,
  } = useLandscapeStage();
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [menuTab, setMenuTab] = useState<BoatMenuTab>('main');
  const [leaderboardScope, setLeaderboardScope] = useState<'global' | 'personal'>('global');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const [localRecords, setLocalRecords] = useState<BoatLocalStorageData>(() =>
    loadBoatLocalRecords()
  );

  const effectiveBestScore = Math.max(localRecords.bestScore, bestBoatScore);
  const effectiveBestDistance = localRecords.bestDistance;

  const [hud, setHud] = useState({
    score: 0,
    distanceMeters: 0,
    speedKmh: 58,
    stage: 1,
    stageName: VIETNAM_RIVER_STAGES[0].name,
    lives: 3,
    combo: 0,
    maxCombo: 0,
    itemsCaught: 0,
    dashSec: 0,
    slowSec: 0,
    stormSec: 0,
    nextStormSec: 60,
    activeTwist: 'none' as RiverTwistType,
    warningText: null as string | null,
    windDir: 1,
    coinsEarned: 0,
    isNewRecord: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bgImagesRef = useRef<Record<string, HTMLImageElement>>({});

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const difficultyRef = useRef<GameDifficulty>('normal');
  const bestScoreRef = useRef<number>(effectiveBestScore);
  const bestDistanceRef = useRef<number>(effectiveBestDistance);
  const onCompleteRunRef = useRef(onCompleteBoatRun);

  useEffect(() => {
    VIETNAM_RIVER_STAGES.forEach((stage) => {
      if (!bgImagesRef.current[stage.bgSrc]) {
        const img = new Image();
        img.src = stage.bgSrc;
        bgImagesRef.current[stage.bgSrc] = img;
      }
    });
  }, []);

  useEffect(() => {
    phaseRef.current = phase;
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    bestScoreRef.current = effectiveBestScore;
    bestDistanceRef.current = effectiveBestDistance;
  }, [effectiveBestScore, effectiveBestDistance]);

  useEffect(() => {
    onCompleteRunRef.current = onCompleteBoatRun;
  }, [onCompleteBoatRun]);

  const simRef = useRef({
    width: 720,
    height: 540,
    dpr: 1,
    boatNx: 0.38,
    prevBoatNx: 0.38,
    boatY: 448,
    boatWidth: 50,
    boatHeight: 74,
    boatAngle: 0,
    boatVx: 0,
    boatVy: 0,
    targetBoatX: null as number | null,
    targetBoatY: null as number | null,
    pointerDown: false,
    joyX: 0,
    joyY: 0,
    circleButtonActive: false,
    keys: { left: false, right: false, up: false, down: false, circle: false },
    entities: [] as BoatEntity[],
    particles: [] as BoatParticle[],
    popups: [] as BoatPopup[],
    wakes: [] as BoatWake[],
    landmarks: [] as ShoreLandmark[],
    fireflies: Array.from({ length: 26 }, () => ({
      nx: Math.random(),
      ny: 0.24 + Math.random() * 0.72,
      phase: Math.random() * Math.PI * 2,
      speedX: (Math.random() - 0.5) * 0.025,
      speedY: (Math.random() - 0.5) * 0.018,
      size: 1.4 + Math.random() * 2.1,
      warm: Math.random() < 0.75,
    })) as Firefly[],
    waterScroll: 0,
    rainDrops: Array.from({ length: 72 }, () => ({
      x: Math.random() * 800,
      y: Math.random() * 650,
      len: 12 + Math.random() * 14,
      speed: 520 + Math.random() * 240,
    })) as RainDrop[],
    score: 0,
    distanceMeters: 0,
    stage: 1,
    nextMilestoneM: STAGE_LENGTH_METERS,
    milestoneWarnedFor: 0,
    calmStretchUntilM: 45,
    lives: 3,
    combo: 0,
    maxCombo: 0,
    itemsCaught: 0,
    dashMs: 0,
    slowMs: 0,
    invulnMs: 0,
    shakeMs: 0,
    baseSpeed: 210,
    spawnTimerMs: 0,
    landmarkTimerMs: 0,
    wakeTimerMs: 0,
    sprayTimerMs: 0,
    hudSyncTimerMs: 0,
    elapsedMs: 0,
    // 10s Storm & Flood cycle every 60s
    nextStormAtMs: STORM_INTERVAL_MS,
    stormWarnedForMs: 0,
    stormMs: 0,
    lightningAlpha: 0,
    lightningCooldownMs: 1400,
    // River twist scheduler
    twistTimerMs: 11000,
    warningTwist: 'none' as RiverTwistType,
    warningTimerMs: 0,
    activeTwist: 'none' as RiverTwistType,
    twistActiveMs: 0,
    windDir: 1,
    recordBrokenAnnounced: false,
    finishedSent: false,
  });

  const syncHudNow = useCallback(() => {
    const s = simRef.current;
    const stageMeta =
      VIETNAM_RIVER_STAGES[(s.stage - 1) % VIETNAM_RIVER_STAGES.length];
    let warningText: string | null = null;

    if (s.stormMs > 0) {
      warningText = `Gió Bão & Lũ Lụt (${Math.ceil(s.stormMs / 1000)}s) · Điểm ×2!`;
    } else if (
      s.elapsedMs >= s.nextStormAtMs - STORM_WARNING_MS &&
      s.elapsedMs < s.nextStormAtMs
    ) {
      warningText = 'CẢNH BÁO: Gió bão & Lũ lụt 10s sắp ập tới!';
    } else if (s.warningTimerMs > 0 && s.warningTwist === 'whirlpool') {
      warningText = 'Cảnh báo: Nước xoáy sát mép bờ! Giữ giữa luồng';
    } else if (s.warningTimerMs > 0 && s.warningTwist === 'night_wind') {
      warningText = `Cảnh báo: Gió đêm thổi ${s.windDir > 0 ? 'sang phải →' : '← sang trái'}!`;
    } else if (
      s.distanceMeters >= s.nextMilestoneM - 30 &&
      s.distanceMeters < s.nextMilestoneM
    ) {
      const nextStageMeta =
        VIETNAM_RIVER_STAGES[s.stage % VIETNAM_RIVER_STAGES.length];
      warningText = `Sắp tới mốc ${s.nextMilestoneM}m · ${nextStageMeta.name}!`;
    } else if (s.activeTwist === 'whirlpool') {
      warningText = 'Nước xoáy mép sông đang hoạt động';
    } else if (s.activeTwist === 'night_wind') {
      warningText = `Gió đêm thổi ${s.windDir > 0 ? 'sang phải →' : '← sang trái'}`;
    }

    setHud({
      score: s.score,
      distanceMeters: Math.floor(s.distanceMeters),
      speedKmh: Math.max(28, Math.round(s.baseSpeed * 0.28)),
      stage: s.stage,
      stageName: stageMeta.name,
      lives: s.lives,
      combo: s.combo,
      maxCombo: s.maxCombo,
      itemsCaught: s.itemsCaught,
      dashSec: Math.ceil(s.dashMs / 1000),
      slowSec: Math.ceil(s.slowMs / 1000),
      stormSec: Math.ceil(s.stormMs / 1000),
      nextStormSec: Math.max(0, Math.ceil((s.nextStormAtMs - s.elapsedMs) / 1000)),
      activeTwist: s.activeTwist,
      warningText,
      windDir: s.windDir,
      coinsEarned: Math.max(12, Math.floor(s.score / 8)),
      isNewRecord:
        s.score > 0 &&
        (s.score > bestScoreRef.current ||
          Math.floor(s.distanceMeters) > bestDistanceRef.current),
    });
  }, []);

  const finalizeRunIfNeeded = useCallback(() => {
    const s = simRef.current;
    if (s.finishedSent || s.elapsedMs < 300) return;
    s.finishedSent = true;
    const dist = Math.floor(s.distanceMeters);
    const runRecord: BoatRunRecord = {
      id: `boat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      score: s.score,
      distanceMeters: dist,
      maxCombo: s.maxCombo,
      difficulty: difficultyRef.current,
      playedAt: Date.now(),
    };
    const updatedLocal = saveBoatLocalRecord(runRecord);
    setLocalRecords(updatedLocal);

    onCompleteRunRef.current({
      difficulty: difficultyRef.current,
      score: s.score,
      distanceMeters: dist,
      itemsCaught: s.itemsCaught,
      maxCombo: s.maxCombo,
      durationSec: Math.max(1, Math.round(s.elapsedMs / 1000)),
      coinsEarned: Math.max(12, Math.floor(s.score / 8)),
    });
  }, []);

  const startBoatGame = useCallback(
    (chosenDifficulty?: GameDifficulty) => {
      requestGameFullscreen();
      const activeDiff = chosenDifficulty ?? difficultyRef.current;
      difficultyRef.current = activeDiff;
      setDifficulty(activeDiff);
      const cfg =
        DIFFICULTY_OPTIONS.find((d) => d.id === activeDiff) ?? DIFFICULTY_OPTIONS[1];
      const s = simRef.current;
      const horizonY = Math.round(s.height * 0.22);

      s.boatNx = 0.38;
      s.prevBoatNx = 0.38;
      s.boatY = Math.max(horizonY + 80, s.height - 82);
      s.boatAngle = 0;
      s.boatVx = 0;
      s.boatVy = 0;
      s.targetBoatX = null;
      s.targetBoatY = null;
      s.pointerDown = false;
      s.joyX = 0;
      s.joyY = 0;
      s.circleButtonActive = false;
      s.keys = { left: false, right: false, up: false, down: false, circle: false };
      s.entities = [];
      s.particles = [];
      s.popups = [];
      s.wakes = [];
      s.waterScroll = 0;
      s.landmarks = [
        { id: 1, side: 'left', y: horizonY + 35, kind: 'flag_dock' },
        { id: 2, side: 'right', y: horizonY + 82, kind: 'stilt_house' },
        { id: 3, side: 'left', y: horizonY + 150, kind: 'palm' },
        { id: 4, side: 'right', y: horizonY + 215, kind: 'lantern_post' },
        { id: 5, side: 'left', y: horizonY + 275, kind: 'stilt_house' },
        { id: 6, side: 'right', y: horizonY + 335, kind: 'bamboo_clump' },
      ];
      s.score = 0;
      s.distanceMeters = 0;
      s.stage = 1;
      s.nextMilestoneM = STAGE_LENGTH_METERS;
      s.milestoneWarnedFor = 0;
      s.calmStretchUntilM = 35;
      s.lives = cfg.startingLives;
      s.combo = 0;
      s.maxCombo = 0;
      s.itemsCaught = 0;
      s.dashMs = 0;
      s.slowMs = 0;
      s.invulnMs = 0;
      s.shakeMs = 0;
      s.baseSpeed = 205 * cfg.speedMultiplier;
      s.spawnTimerMs = 240;
      s.landmarkTimerMs = 260;
      s.wakeTimerMs = 0;
      s.sprayTimerMs = 0;
      s.hudSyncTimerMs = 0;
      s.elapsedMs = 0;
      s.nextStormAtMs = STORM_INTERVAL_MS;
      s.stormWarnedForMs = 0;
      s.stormMs = 0;
      s.lightningAlpha = 0;
      s.lightningCooldownMs = 1400;
      s.twistTimerMs = 9500;
      s.warningTwist = 'none';
      s.warningTimerMs = 0;
      s.activeTwist = 'none';
      s.twistActiveMs = 0;
      s.windDir = Math.random() < 0.5 ? -1 : 1;
      s.recordBrokenAnnounced = false;
      s.finishedSent = false;

      setMenuTab('main');
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      syncHudNow();
      playUiSound('boat_splash');
    },
    [syncHudNow]
  );

  useEffect(() => {
    if (autoStartKey > 0) {
      startBoatGame();
    }
  }, [autoStartKey, startBoatGame]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      playUiSound('tap');
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (phaseRef.current === 'PAUSED') {
      playUiSound('tap');
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.keys.left = true;
        simRef.current.targetBoatX = null;
        simRef.current.targetBoatY = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.keys.right = true;
        simRef.current.targetBoatX = null;
        simRef.current.targetBoatY = null;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (phaseRef.current === 'PLAYING') e.preventDefault();
        simRef.current.keys.up = true;
        simRef.current.targetBoatX = null;
        simRef.current.targetBoatY = null;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (phaseRef.current === 'PLAYING') e.preventDefault();
        simRef.current.keys.down = true;
        simRef.current.targetBoatX = null;
        simRef.current.targetBoatY = null;
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') {
        simRef.current.keys.circle = true;
      } else if (e.key === 'Escape' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.keys.right = false;
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        simRef.current.keys.up = false;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        simRef.current.keys.down = false;
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') {
        simRef.current.keys.circle = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [togglePause]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resizeCanvas = () => {
      const width = Math.max(300, Math.round(container.clientWidth || logicalWidth));
      const height = Math.max(260, Math.round(container.clientHeight || logicalHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      simRef.current.width = width;
      simRef.current.height = height;
      simRef.current.dpr = dpr;
      const horizonY = Math.round(height * 0.22);
      simRef.current.boatY = Math.min(
        height - 46,
        Math.max(horizonY + 46, simRef.current.boatY || height - 82)
      );
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(container);
    return () => ro.disconnect();
  }, [logicalWidth, logicalHeight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const drawSharpFivePointStar = (
      cx: number,
      cy: number,
      outerR: number,
      innerR: number
    ) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const drawVietnamFlag = (
      poleX: number,
      poleBaseY: number,
      poleHeight: number,
      flagW: number,
      flagH: number,
      wavePhase: number,
      dir = 1
    ) => {
      const poleTopY = poleBaseY - poleHeight;
      const wave = Math.sin(wavePhase) * 2.5;

      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(poleX, poleBaseY);
      ctx.lineTo(poleX, poleTopY);
      ctx.stroke();

      ctx.fillStyle = '#DA251D';
      ctx.beginPath();
      ctx.moveTo(poleX, poleTopY);
      ctx.quadraticCurveTo(
        poleX + flagW * 0.5 * dir,
        poleTopY + wave,
        poleX + flagW * dir,
        poleTopY + 1 + wave * 0.5
      );
      ctx.lineTo(poleX + flagW * dir, poleTopY + flagH + wave * 0.5);
      ctx.quadraticCurveTo(
        poleX + flagW * 0.5 * dir,
        poleTopY + flagH + wave,
        poleX,
        poleTopY + flagH
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = '#FFFF00';
      drawSharpFivePointStar(
        poleX + flagW * 0.5 * dir,
        poleTopY + flagH * 0.5 + wave * 0.45,
        flagH * 0.34,
        flagH * 0.14
      );
      ctx.fill();
    };

    const getBankMeanderOffset = (
      y: number,
      scroll: number,
      side: 'left' | 'right',
      w: number,
      t: number
    ) => {
      // Smooth highway-style river curve with subtle organic water edge shimmer
      const worldPhase = (y - scroll * 0.52) * 0.014;
      const raw = Math.sin(worldPhase + (side === 'left' ? 0 : 1.6));
      return raw * Math.min(5, w * 0.008) * (0.25 + t * 0.75);
    };

    const getSpanAtY = (y: number, w: number, h: number, scroll = 0) => {
      const horizonY = Math.round(h * 0.22);
      const bankW = Math.max(22, Math.min(44, w * 0.058));
      const t = Math.max(0, Math.min(1, (y - horizonY) / Math.max(1, h - horizonY)));
      // Wider multi-lane river expressway perspective
      const baseLeft = w * 0.24 * (1 - t) + bankW * t;
      const baseRight = w * 0.76 * (1 - t) + (w - bankW) * t;
      const leftX = baseLeft + getBankMeanderOffset(y, scroll, 'left', w, t);
      const rightX = baseRight + getBankMeanderOffset(y, scroll, 'right', w, t);
      const scale = 0.36 + t * 0.74;
      return { horizonY, bankW, t, leftX, rightX, channelW: rightX - leftX, scale };
    };

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count = 12,
      speed = 135,
      kind: BoatParticle['kind'] = 'drop'
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const mag = speed * (0.45 + Math.random() * 0.75);
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          radius: kind === 'glow' ? 2.4 + Math.random() * 2.8 : 2 + Math.random() * 2.6,
          color,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.24,
          kind,
        });
      }
    };

    const spawnWave = () => {
      const s = simRef.current;
      const horizonY = Math.round(s.height * 0.22);
      const isCalmStretch = s.distanceMeters < s.calmStretchUntilM && s.stormMs <= 0;
      const stageBoost = Math.min(1.55, 1 + (s.stage - 1) * 0.14);

      if (isCalmStretch) {
        const laneNx = HIGHWAY_LANES[Math.floor(Math.random() * HIGHWAY_LANES.length)];
        const kindRoll = Math.random();
        const kind: BoatEntityKind =
          kindRoll < 0.22
            ? 'lane_boost'
            : kindRoll < 0.36
            ? 'boost'
            : kindRoll < 0.56
            ? 'lixi'
            : kindRoll < 0.78
            ? 'lantern'
            : 'water_star';
        s.entities.push({
          id: Math.random(),
          nx: laneNx,
          y: horizonY - 8,
          baseWidth: kind === 'lane_boost' ? 56 : kind === 'boost' ? 40 : 36,
          baseHeight: kind === 'lane_boost' ? 68 : kind === 'boost' ? 40 : 36,
          kind,
          speedOffset: 0,
          driftVxNorm: 0,
          wobbleSeed: Math.random() * Math.PI * 2,
        });
        return;
      }

      const patternRoll = Math.random();

      // Pattern 1: Highway Multi-Lane Convoy (2 lanes with traffic boats + 1-2 open passing lanes with rewards/boost strip)
      if (patternRoll < 0.42) {
        const shuffledLanes = [...HIGHWAY_LANES].sort(() => Math.random() - 0.5);
        const trafficLanes = shuffledLanes.slice(0, s.stage >= 2 && Math.random() < 0.45 ? 2 : 1);
        const clearLane = shuffledLanes[3];

        trafficLanes.forEach((laneNx, idx) => {
          const isLeftSide = laneNx < 0.5;
          const vRoll = Math.random();
          const kind: BoatEntityKind =
            vRoll < 0.28
              ? 'traffic_barge'
              : vRoll < 0.64
              ? 'traffic_speedboat'
              : 'traffic_sampan';
          const baseWidth =
            kind === 'traffic_barge' ? 48 : kind === 'traffic_speedboat' ? 34 : 38;
          const baseHeight =
            kind === 'traffic_barge' ? 88 : kind === 'traffic_speedboat' ? 62 : 66;
          // Left lanes act like oncoming fast traffic or slower convoy; right lanes act like cruising traffic
          const speedOffset =
            kind === 'traffic_speedboat'
              ? (isLeftSide ? 95 : 55) * stageBoost
              : kind === 'traffic_barge'
              ? -52
              : -24 + (idx % 2 === 0 ? 12 : -8);

          s.entities.push({
            id: Math.random(),
            nx: laneNx,
            y: horizonY - 14 - idx * 18,
            baseWidth,
            baseHeight,
            kind,
            speedOffset,
            driftVxNorm: 0,
            wobbleSeed: Math.random() * Math.PI * 2,
          });
        });

        // Clear passing lane gets either an Express Highway Boost Pad or a collectible
        const rewardRoll = Math.random();
        const rewardKind: BoatEntityKind =
          rewardRoll < 0.34
            ? 'lane_boost'
            : rewardRoll < 0.52
            ? 'lixi'
            : rewardRoll < 0.76
            ? 'lantern'
            : 'water_star';
        s.entities.push({
          id: Math.random(),
          nx: clearLane,
          y: horizonY - 10,
          baseWidth: rewardKind === 'lane_boost' ? 56 : 36,
          baseHeight: rewardKind === 'lane_boost' ? 68 : 36,
          kind: rewardKind,
          speedOffset: 0,
          driftVxNorm: 0,
          wobbleSeed: Math.random() * 6,
        });
        return;
      }

      // Pattern 2: River Net + Open Express Passing Lane
      if (patternRoll < 0.58) {
        const netOnLeft = Math.random() < 0.5;
        s.entities.push({
          id: Math.random(),
          nx: netOnLeft ? 0.24 : 0.76,
          y: horizonY - 10,
          baseWidth: 108,
          baseHeight: 28,
          kind: 'net',
          speedOffset: 8,
          driftVxNorm: 0,
          wobbleSeed: Math.random() * 6,
        });

        const lanePick = Math.random();
        const laneKind: BoatEntityKind =
          lanePick < 0.32
            ? 'lane_boost'
            : lanePick < 0.48
            ? 'boost'
            : lanePick < 0.74
            ? 'lantern'
            : 'water_star';
        s.entities.push({
          id: Math.random(),
          nx: netOnLeft ? 0.62 : 0.38,
          y: horizonY - 10,
          baseWidth: laneKind === 'lane_boost' ? 56 : laneKind === 'boost' ? 40 : 36,
          baseHeight: laneKind === 'lane_boost' ? 68 : laneKind === 'boost' ? 40 : 36,
          kind: laneKind,
          speedOffset: 0,
          driftVxNorm: 0,
          wobbleSeed: Math.random() * 6,
        });
        return;
      }

      // Pattern 3: Shoulder Stakes + Center Highway Action
      if (patternRoll < 0.72) {
        const bothSides = s.stage >= 2 && Math.random() < 0.45;
        const leftSide = Math.random() < 0.5;
        if (bothSides || leftSide) {
          s.entities.push({
            id: Math.random(),
            nx: 0.1 + Math.random() * 0.06,
            y: horizonY - 10,
            baseWidth: 36,
            baseHeight: 46,
            kind: 'stake',
            speedOffset: 0,
            driftVxNorm: 0,
            wobbleSeed: Math.random() * 6,
          });
        }
        if (bothSides || !leftSide) {
          s.entities.push({
            id: Math.random(),
            nx: 0.9 - Math.random() * 0.06,
            y: horizonY - 10,
            baseWidth: 36,
            baseHeight: 46,
            kind: 'stake',
            speedOffset: 0,
            driftVxNorm: 0,
            wobbleSeed: Math.random() * 6,
          });
        }
        if (Math.random() < 0.78) {
          const midRoll = Math.random();
          const midKind: BoatEntityKind =
            midRoll < 0.25
              ? 'lane_boost'
              : midRoll < 0.42
              ? 'boost'
              : midRoll < 0.65
              ? 'lixi'
              : 'water_star';
          s.entities.push({
            id: Math.random(),
            nx: Math.random() < 0.5 ? 0.38 : 0.62,
            y: horizonY - 12,
            baseWidth: midKind === 'lane_boost' ? 56 : midKind === 'boost' ? 40 : 36,
            baseHeight: midKind === 'lane_boost' ? 68 : midKind === 'boost' ? 40 : 36,
            kind: midKind,
            speedOffset: 0,
            driftVxNorm: 0,
            wobbleSeed: Math.random() * 6,
          });
        }
        return;
      }

      // Pattern 4: Mixed Lane Hazards & Collectibles
      const roll = Math.random();
      let kind: BoatEntityKind = 'rock';
      if (roll < 0.12) kind = 'lane_boost';
      else if (roll < 0.2) kind = 'boost';
      else if (roll < 0.32) kind = 'lantern';
      else if (roll < 0.42) kind = 'water_star';
      else if (roll < 0.5) kind = 'lixi';
      else if (roll < 0.64) kind = 'hyacinth';
      else if (roll < 0.78) kind = 'rock';
      else if (roll < 0.9) kind = 'traffic_sampan';
      else kind = 'stake';

      const laneNx = HIGHWAY_LANES[Math.floor(Math.random() * HIGHWAY_LANES.length)];
      const baseWidth =
        kind === 'hyacinth'
          ? 56
          : kind === 'lane_boost'
          ? 56
          : kind === 'rock'
          ? 44
          : kind === 'boost'
          ? 40
          : kind === 'traffic_sampan'
          ? 38
          : 36;
      const baseHeight =
        kind === 'hyacinth'
          ? 38
          : kind === 'lane_boost'
          ? 68
          : kind === 'traffic_sampan'
          ? 66
          : kind === 'rock'
          ? 38
          : kind === 'boost'
          ? 40
          : kind === 'stake'
          ? 46
          : 36;

      s.entities.push({
        id: Math.random(),
        nx: kind === 'hyacinth' ? 0.14 + Math.random() * 0.72 : laneNx,
        y: horizonY - 10,
        baseWidth,
        baseHeight,
        kind,
        speedOffset:
          kind === 'hyacinth'
            ? -36
            : kind === 'traffic_sampan'
            ? -22
            : kind === 'rock' || kind === 'stake'
            ? (Math.random() - 0.3) * 20 * stageBoost
            : 0,
        driftVxNorm:
          kind === 'hyacinth' ? (Math.random() < 0.5 ? -1 : 1) * 0.042 : 0,
        wobbleSeed: Math.random() * Math.PI * 2,
      });
    };

    const render = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = simRef.current;
      const w = s.width;
      const h = s.height;
      const horizonY = Math.round(h * 0.22);
      const stageMeta =
        VIETNAM_RIVER_STAGES[(s.stage - 1) % VIETNAM_RIVER_STAGES.length];
      const inStorm = s.stormMs > 0;

      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      if (s.shakeMs > 0 || inStorm) {
        const shakeAmp =
          s.shakeMs > 0
            ? (s.shakeMs / 340) * 6.5
            : 1.4; // subtle turbulent river vibration during storm-flood
        ctx.translate(
          (Math.random() - 0.5) * shakeAmp * 2,
          (Math.random() - 0.5) * shakeAmp * 2
        );
      }

      // 1. REAL VIETNAM SCENIC PANORAMA HORIZON HARMONIZED WITH RIVER ATMOSPHERE
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 28);
      if (inStorm) {
        skyGrad.addColorStop(0, '#020617');
        skyGrad.addColorStop(0.65, '#1E293B');
        skyGrad.addColorStop(1, '#1E293B');
      } else {
        skyGrad.addColorStop(0, stageMeta.skyTop);
        skyGrad.addColorStop(0.55, stageMeta.skyMid);
        skyGrad.addColorStop(1, stageMeta.waterTop);
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 28);

      // Blend real Vietnam scenic image softly into twilight sky & river horizon
      const bgImg = bgImagesRef.current[stageMeta.bgSrc];
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = inStorm ? 0.28 : 0.72;
        const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
        const targetH = horizonY + 36;
        const drawW = Math.max(w, targetH * imgAspect);
        const drawH = drawW / imgAspect;
        ctx.drawImage(
          bgImg,
          (w - drawW) / 2,
          Math.min(0, horizonY + 22 - drawH * 0.84),
          drawW,
          drawH
        );

        // Warm twilight & deep teal atmospheric color-harmony wash over panorama
        const harmonyTint = ctx.createLinearGradient(0, 0, 0, horizonY + 18);
        harmonyTint.addColorStop(0, inStorm ? 'rgba(15, 23, 42, 0.45)' : 'rgba(12, 24, 48, 0.24)');
        harmonyTint.addColorStop(0.65, inStorm ? 'rgba(30, 41, 59, 0.22)' : 'rgba(245, 158, 11, 0.08)');
        harmonyTint.addColorStop(1, inStorm ? 'rgba(30, 41, 59, 0.65)' : 'rgba(8, 56, 74, 0.58)');
        ctx.fillStyle = harmonyTint;
        ctx.fillRect(0, 0, w, horizonY + 18);
        ctx.restore();

        // Soft luminous white-mist feather dissolving seamlessly into the water horizon
        ctx.save();
        const whiteBlurGrad = ctx.createLinearGradient(0, horizonY - 30, 0, horizonY + 20);
        whiteBlurGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        whiteBlurGrad.addColorStop(
          0.45,
          inStorm ? 'rgba(226, 232, 240, 0.16)' : 'rgba(255, 250, 240, 0.26)'
        );
        whiteBlurGrad.addColorStop(
          0.75,
          inStorm ? 'rgba(203, 213, 225, 0.28)' : 'rgba(255, 252, 246, 0.34)'
        );
        whiteBlurGrad.addColorStop(
          1,
          inStorm ? 'rgba(30, 41, 59, 0)' : 'rgba(8, 56, 74, 0)'
        );
        ctx.fillStyle = whiteBlurGrad;
        ctx.fillRect(0, horizonY - 30, w, 50);
        ctx.restore();
      }

      // Drifting Warm Sky Lanterns in the twilight sky
      if (!inStorm) {
        for (let i = 0; i < 7; i += 1) {
          const lx = (w * (0.09 + i * 0.14) + Math.sin(now * 0.0005 + i) * 14) % w;
          const ly = horizonY * (0.18 + ((i * 0.23 + now * 0.00003) % 0.56));
          ctx.save();
          ctx.shadowColor = '#FBBF24';
          ctx.shadowBlur = 10;
          ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
          ctx.beginPath();
          ctx.roundRect(lx - 4, ly - 6, 8, 11, 2.5);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(lx, ly + 2.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2. DEEP NIGHT MEKONG RIVER & MEANDERING NATURAL RIVERBANKS
      // Base deep riverside earth & jungle foliage backdrop
      const landGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      if (inStorm) {
        landGrad.addColorStop(0, '#0F172A');
        landGrad.addColorStop(0.5, '#062C22');
        landGrad.addColorStop(1, '#041C16');
      } else {
        landGrad.addColorStop(0, '#0D3B26');
        landGrad.addColorStop(0.45, '#072E1F');
        landGrad.addColorStop(1, '#041D14');
      }
      ctx.fillStyle = landGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Subtle dappled shoreline undergrowth texture along left/right terrain
      const scrollY = s.waterScroll;
      const bankSteps = 22;
      const leftBankPts: Array<{ x: number; y: number; scale: number }> = [];
      const rightBankPts: Array<{ x: number; y: number; scale: number }> = [];
      for (let i = 0; i <= bankSteps; i += 1) {
        const y = horizonY + (i / bankSteps) * (h - horizonY);
        const span = getSpanAtY(y, w, h, scrollY);
        leftBankPts.push({ x: span.leftX, y, scale: span.scale });
        rightBankPts.push({ x: span.rightX, y, scale: span.scale });
      }

      // Draw deep earthen riverbank slopes flanking the water
      const earthGradLeft = ctx.createLinearGradient(0, horizonY, w * 0.25, h);
      earthGradLeft.addColorStop(0, '#4A2C16');
      earthGradLeft.addColorStop(1, '#2B180B');
      ctx.fillStyle = earthGradLeft;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      leftBankPts.forEach((pt) => ctx.lineTo(pt.x + 6 * pt.scale, pt.y));
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, horizonY);
      rightBankPts.forEach((pt) => ctx.lineTo(pt.x - 6 * pt.scale, pt.y));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Grass & mud embankment rim hugging the river curve
      ctx.fillStyle = inStorm ? '#052E16' : '#0B462A';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      leftBankPts.forEach((pt) => ctx.lineTo(pt.x - 14 * pt.scale, pt.y));
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, horizonY);
      rightBankPts.forEach((pt) => ctx.lineTo(pt.x + 14 * pt.scale, pt.y));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Deep Night Teal / Navy River Water Polygon matching meandering banks
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      if (inStorm) {
        waterGrad.addColorStop(0, '#1E293B');
        waterGrad.addColorStop(0.42, '#0E3A40');
        waterGrad.addColorStop(0.8, '#2E1E12');
        waterGrad.addColorStop(1, '#1C110A');
      } else {
        waterGrad.addColorStop(0, stageMeta.waterTop);
        waterGrad.addColorStop(0.45, stageMeta.waterMid);
        waterGrad.addColorStop(1, stageMeta.waterBot);
      }
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.moveTo(leftBankPts[0].x, horizonY);
      for (let i = 1; i < leftBankPts.length; i += 1) {
        ctx.lineTo(leftBankPts[i].x, leftBankPts[i].y);
      }
      for (let i = rightBankPts.length - 1; i >= 0; i -= 1) {
        ctx.lineTo(rightBankPts[i].x, rightBankPts[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // Clip inside river channel for animated water ripples, swirls & lantern reflections
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(leftBankPts[0].x, horizonY);
      for (let i = 1; i < leftBankPts.length; i += 1) {
        ctx.lineTo(leftBankPts[i].x, leftBankPts[i].y);
      }
      for (let i = rightBankPts.length - 1; i >= 0; i -= 1) {
        ctx.lineTo(rightBankPts[i].x, rightBankPts[i].y);
      }
      ctx.closePath();
      ctx.clip();

      // Mirrored panoramic reflection shimmering softly on upper river water
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0 && !inStorm) {
        ctx.save();
        ctx.translate(0, horizonY * 2);
        ctx.scale(1, -1);
        ctx.globalAlpha = 0.16;
        const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
        const drawW = Math.max(w, (horizonY + 26) * imgAspect);
        const drawH = drawW / imgAspect;
        ctx.drawImage(bgImg, (w - drawW) / 2, horizonY - 72, drawW, drawH * 0.55);
        ctx.restore();
      }

      // Soft misty white-teal veil dissolving horizon cleanly into the deep night river
      const horizonWhiteSoft = ctx.createLinearGradient(0, horizonY, 0, horizonY + 56);
      horizonWhiteSoft.addColorStop(
        0,
        inStorm ? 'rgba(148, 163, 184, 0.26)' : 'rgba(255, 251, 242, 0.24)'
      );
      horizonWhiteSoft.addColorStop(
        0.45,
        inStorm ? 'rgba(30, 41, 59, 0.2)' : 'rgba(14, 78, 94, 0.16)'
      );
      horizonWhiteSoft.addColorStop(1, 'rgba(8, 56, 74, 0)');
      ctx.fillStyle = horizonWhiteSoft;
      ctx.fillRect(0, horizonY, w, 56);

      // Warm Shimmering Twilight & Lantern Reflection Path on Center Water
      if (!inStorm) {
        const ribbonGrad = ctx.createLinearGradient(0, horizonY, 0, h * 0.85);
        ribbonGrad.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
        ribbonGrad.addColorStop(0.45, 'rgba(245, 158, 11, 0.1)');
        ribbonGrad.addColorStop(1, 'rgba(13, 148, 136, 0.02)');
        ctx.fillStyle = ribbonGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.42, horizonY);
        ctx.lineTo(w * 0.58, horizonY);
        ctx.lineTo(w * 0.68, h);
        ctx.lineTo(w * 0.32, h);
        ctx.closePath();
        ctx.fill();
      }

      // River Highway Multi-Lane Divider Markings & Buoy Reflectors (4 Express Water Lanes!)
      const highwayScroll = ((scrollY * 0.0085) % 1 + 1) % 1;
      const dashSegs = 12;
      for (let d = 0; d < dashSegs; d += 1) {
        const pt0 = (d / dashSegs + highwayScroll) % 1;
        const pt1 = Math.min(1, pt0 + 0.044);
        if (pt1 <= pt0) continue;
        const y0 = horizonY + Math.pow(pt0, 1.35) * (h - horizonY);
        const y1 = horizonY + Math.pow(pt1, 1.35) * (h - horizonY);
        const sp0 = getSpanAtY(y0, w, h, scrollY);
        const sp1 = getSpanAtY(y1, w, h, scrollY);

        // Outer dashed lane dividers (0.26 & 0.74)
        [0.26, 0.74].forEach((laneBorder) => {
          ctx.strokeStyle = inStorm
            ? `rgba(226, 232, 240, ${(0.24 + sp0.t * 0.35).toFixed(2)})`
            : `rgba(186, 230, 253, ${(0.24 + sp0.t * 0.38).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.4, 3.2 * sp0.scale);
          ctx.beginPath();
          ctx.moveTo(sp0.leftX + laneBorder * sp0.channelW, y0);
          ctx.lineTo(sp1.leftX + laneBorder * sp1.channelW, y1);
          ctx.stroke();
        });

        // Double yellow center expressway median (0.493 & 0.507)
        [0.493, 0.507].forEach((centerLine) => {
          ctx.strokeStyle = `rgba(251, 191, 36, ${(0.36 + sp0.t * 0.44).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.4, 2.8 * sp0.scale);
          ctx.beginPath();
          ctx.moveTo(sp0.leftX + centerLine * sp0.channelW, y0);
          ctx.lineTo(sp1.leftX + centerLine * sp1.channelW, y1);
          ctx.stroke();
        });

        // Glowing amber highway reflector buoy every 2 segments on center median
        if (d % 2 === 0) {
          const mx = sp0.leftX + 0.5 * sp0.channelW;
          ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
          ctx.beginPath();
          ctx.ellipse(mx, y0, 3.6 * sp0.scale, 2.2 * sp0.scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Highway Shoulder Safety Guard Lines + Red/Amber Edge Marker Buoys (0.045 & 0.955)
      [0.045, 0.955].forEach((edgeNorm) => {
        ctx.strokeStyle = inStorm
          ? 'rgba(248, 113, 113, 0.38)'
          : 'rgba(251, 146, 60, 0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let step = 0; step <= 14; step += 1) {
          const ry = horizonY + (step / 14) * (h - horizonY);
          const sp = getSpanAtY(ry, w, h, scrollY);
          const rx = sp.leftX + edgeNorm * sp.channelW;
          if (step === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      });

      // Animated Flowing Water Currents & Organic Wave Ripples (moving with boat speed)
      const flowShift = scrollY * 0.72;
      for (let lane = 0; lane < 7; lane += 1) {
        const laneNorm = 0.12 + lane * 0.126;
        ctx.strokeStyle = inStorm
          ? 'rgba(203, 213, 225, 0.14)'
          : lane % 2 === 0
          ? 'rgba(94, 234, 212, 0.09)'
          : 'rgba(186, 230, 253, 0.08)';
        ctx.lineWidth = inStorm ? 2 : 1.4;
        ctx.beginPath();
        for (let step = 0; step <= 18; step += 1) {
          const t = step / 18;
          const perspT = Math.pow(t, 1.35);
          const ry = horizonY + perspT * (h - horizonY);
          const span = getSpanAtY(ry, w, h, scrollY);
          const sway =
            Math.sin((ry - flowShift) * 0.032 + lane * 1.4) *
            (5 + perspT * 8);
          const rx = span.leftX + laneNorm * span.channelW + sway;
          if (step === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      }

      // Perspective Water Swirl Rings & Shimmering Wavelets flowing toward camera
      const rippleCount = 16;
      const ripplePhase = ((scrollY * 0.0022) % 1 + 1) % 1;
      for (let r = 0; r < rippleCount; r += 1) {
        const pt = (r / rippleCount + ripplePhase) % 1;
        const perspT = pt * pt;
        const ry = horizonY + 8 + perspT * (h - horizonY);
        const span = getSpanAtY(ry, w, h, scrollY);
        const laneSeed = ((r * 37) % 100) / 100;
        const rx =
          span.leftX +
          (0.14 + laneSeed * 0.72) * span.channelW +
          Math.sin(now * 0.0025 + r) * 8 * span.scale;
        const rw = (18 + (r % 3) * 10) * span.scale;

        // Soft water wavelet
        ctx.strokeStyle = inStorm
          ? `rgba(241, 245, 249, ${(0.12 + perspT * 0.25).toFixed(3)})`
          : `rgba(165, 243, 252, ${(0.06 + perspT * 0.18).toFixed(3)})`;
        ctx.lineWidth = (inStorm ? 1.8 : 1.2) * span.scale;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rw, rw * 0.28, 0, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();

        // Shimmering gold twilight reflection flecks near middle channel
        if (!inStorm && laneSeed > 0.28 && laneSeed < 0.72) {
          ctx.fillStyle = `rgba(253, 224, 71, ${(0.12 + (1 - perspT) * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(
            rx + Math.sin(now * 0.005 + r) * 6,
            ry + 3,
            rw * 0.55,
            1.6 * span.scale,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      // Luminous Water Reflections cast by Collectibles (Hoa đăng, Sao nước, Lì xì, Tăng tốc)
      s.entities.forEach((ent) => {
        if (
          ent.kind !== 'lantern' &&
          ent.kind !== 'water_star' &&
          ent.kind !== 'lixi' &&
          ent.kind !== 'boost'
        ) {
          return;
        }
        const span = getSpanAtY(ent.y, w, h, scrollY);
        const ex = span.leftX + ent.nx * span.channelW;
        const glowColor =
          ent.kind === 'boost'
            ? 'rgba(45, 212, 191,'
            : ent.kind === 'lantern'
            ? 'rgba(251, 146, 60,'
            : ent.kind === 'water_star'
            ? 'rgba(56, 189, 248,'
            : 'rgba(248, 113, 113,';

        const rGrad = ctx.createRadialGradient(
          ex,
          ent.y + 8 * span.scale,
          2,
          ex,
          ent.y + 18 * span.scale,
          36 * span.scale
        );
        rGrad.addColorStop(0, `${glowColor} 0.34)`);
        rGrad.addColorStop(0.5, `${glowColor} 0.12)`);
        rGrad.addColorStop(1, `${glowColor} 0)`);
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.ellipse(
          ex,
          ent.y + 16 * span.scale,
          30 * span.scale,
          20 * span.scale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Undulating reflection bars on ripples below floating lantern
        for (let b = 0; b < 3; b += 1) {
          const by = ent.y + (16 + b * 8) * span.scale;
          const bw = (12 - b * 3) * span.scale;
          const bx = ex + Math.sin(now * 0.008 + b + ent.wobbleSeed) * 3 * span.scale;
          ctx.fillStyle = `rgba(254, 240, 138, ${(0.28 - b * 0.07).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(bx, by, bw, 1.8 * span.scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Warm Water Reflections from Riverside Stilt Houses & Lantern Posts
      s.landmarks.forEach((lm) => {
        if (lm.kind !== 'lantern_post' && lm.kind !== 'stilt_house' && lm.kind !== 'pagoda') {
          return;
        }
        const span = getSpanAtY(lm.y, w, h, scrollY);
        const edgeX = lm.side === 'left' ? span.leftX + 12 * span.scale : span.rightX - 12 * span.scale;
        const glowR = 46 * span.scale;
        const lGrad = ctx.createRadialGradient(edgeX, lm.y + 6, 2, edgeX, lm.y + 6, glowR);
        lGrad.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
        lGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.14)');
        lGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.ellipse(edgeX, lm.y + 6, glowR, glowR * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // Twist Visuals (Whirlpool / Night Wind)
      if (s.activeTwist === 'whirlpool' || s.warningTwist === 'whirlpool') {
        const alpha = s.activeTwist === 'whirlpool' ? 0.3 : 0.13;
        ctx.fillStyle = `rgba(14, 165, 233, ${alpha})`;
        ctx.fillRect(0, horizonY, w * 0.26, h - horizonY);
        ctx.fillRect(w * 0.74, horizonY, w * 0.26, h - horizonY);

        const swirlSpin = now * 0.0065;
        for (let wy = horizonY + 80; wy < h - 60; wy += 130) {
          const span = getSpanAtY(wy, w, h, scrollY);
          [
            span.leftX + span.channelW * 0.11,
            span.rightX - span.channelW * 0.11,
          ].forEach((wx, sideIdx) => {
            ctx.save();
            ctx.translate(wx, wy);
            ctx.scale(1, 0.55);
            ctx.rotate(sideIdx === 0 ? swirlSpin : -swirlSpin);
            ctx.strokeStyle =
              s.activeTwist === 'whirlpool'
                ? 'rgba(186, 230, 253, 0.65)'
                : 'rgba(186, 230, 253, 0.28)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, 18 * span.scale, 0, Math.PI * 1.45);
            ctx.stroke();
            ctx.restore();
          });
        }
      }

      if (s.activeTwist === 'night_wind' || s.warningTwist === 'night_wind') {
        const windAlpha = s.activeTwist === 'night_wind' ? 0.38 : 0.15;
        ctx.strokeStyle = `rgba(186, 230, 253, ${windAlpha})`;
        ctx.lineWidth = 2;
        const shift = ((now * 0.3) % 180) * s.windDir;
        for (let sy = horizonY + 40; sy < h; sy += 90) {
          const sx = (w * 0.2 + shift + sy * 0.4 + w) % w;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 60 * s.windDir, sy + 14);
          ctx.stroke();
        }
      }

      ctx.restore(); // end river clip

      // Subtle wet bank foam & earthy shoreline rim lines
      ctx.strokeStyle = inStorm ? 'rgba(203, 213, 225, 0.36)' : 'rgba(165, 243, 252, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      leftBankPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.beginPath();
      rightBankPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      // Distant Mekong foliage silhouettes bridging left/right banks seamlessly into upper panorama
      ctx.save();
      ctx.fillStyle = inStorm ? '#06201A' : '#063B27';
      [0.06, 0.14, 0.23, 0.31, 0.69, 0.77, 0.86, 0.94].forEach((nx, idx) => {
        const cx = w * nx;
        const r = 18 + (idx % 3) * 8;
        ctx.beginPath();
        ctx.arc(cx, horizonY + 4, r, Math.PI, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 3. SIMULATION STEP
      if (phaseRef.current === 'PLAYING') {
        s.elapsedMs += dt * 1000;
        const cfg =
          DIFFICULTY_OPTIONS.find((d) => d.id === difficultyRef.current) ??
          DIFFICULTY_OPTIONS[1];

        if (s.dashMs > 0) s.dashMs = Math.max(0, s.dashMs - dt * 1000);
        if (s.slowMs > 0) s.slowMs = Math.max(0, s.slowMs - dt * 1000);
        if (s.invulnMs > 0) s.invulnMs = Math.max(0, s.invulnMs - dt * 1000);
        if (s.shakeMs > 0) s.shakeMs = Math.max(0, s.shakeMs - dt * 1000);
        if (s.lightningAlpha > 0) s.lightningAlpha = Math.max(0, s.lightningAlpha - dt * 2.6);

        // 10-SECOND STORM & FLOOD CYCLE EVERY 60 SECONDS
        if (
          s.elapsedMs >= s.nextStormAtMs - STORM_WARNING_MS &&
          s.stormWarnedForMs < s.nextStormAtMs
        ) {
          s.stormWarnedForMs = s.nextStormAtMs;
          playUiSound('boat_warning');
        }
        if (s.elapsedMs >= s.nextStormAtMs) {
          s.stormMs = STORM_DURATION_MS;
          s.nextStormAtMs += STORM_INTERVAL_MS;
          s.lightningAlpha = 0.75;
          s.popups.push({
            x: w / 2,
            y: h * 0.34,
            text: 'BÃO LŨ 10s! ĐIỂM ×2',
            color: '#FDE047',
            life: 0,
            maxLife: 1.5,
          });
          playUiSound('boat_hit');
        }
        if (s.stormMs > 0) {
          s.stormMs = Math.max(0, s.stormMs - dt * 1000);
          s.lightningCooldownMs -= dt * 1000;
          if (s.lightningCooldownMs <= 0) {
            s.lightningAlpha = 0.62;
            s.lightningCooldownMs = 1900 + Math.random() * 1800;
          }
          s.rainDrops.forEach((rd) => {
            rd.y += rd.speed * dt;
            rd.x += 120 * dt;
            if (rd.y > h) {
              rd.y = -20;
              rd.x = Math.random() * w;
            }
            if (rd.x > w) rd.x -= w;
          });
        }

        const stormSurgeMult = s.stormMs > 0 ? 1.28 : 1;
        const dashMult = s.dashMs > 0 ? 1.62 : 1;
        const slowMult = s.slowMs > 0 ? 0.68 : 1;
        const stageFactor = 1 + (s.stage - 1) * 0.11;
        const throttleMult = s.keys.up ? 1.22 : s.keys.down ? 0.84 : 1;

        s.baseSpeed =
          (195 + Math.min(165, s.distanceMeters * 0.18)) *
          cfg.speedMultiplier *
          stageFactor *
          stormSurgeMult *
          dashMult *
          slowMult *
          throttleMult;

        s.distanceMeters += dt * 19 * cfg.speedMultiplier * dashMult * slowMult * throttleMult;

        if (
          s.distanceMeters >= s.nextMilestoneM - 30 &&
          s.milestoneWarnedFor < s.nextMilestoneM
        ) {
          s.milestoneWarnedFor = s.nextMilestoneM;
          playUiSound('boat_warning');
        }

        if (s.distanceMeters >= s.nextMilestoneM) {
          s.stage += 1;
          s.score += 50;
          s.calmStretchUntilM = s.nextMilestoneM + 42;
          const nextStageMeta =
            VIETNAM_RIVER_STAGES[(s.stage - 1) % VIETNAM_RIVER_STAGES.length];
          s.popups.push({
            x: w / 2,
            y: h * 0.36,
            text: `${nextStageMeta.name} +50đ`,
            color: '#FDE047',
            life: 0,
            maxLife: 1.4,
          });
          s.nextMilestoneM += STAGE_LENGTH_METERS;
          playUiSound('combo');
        }

        if (
          !s.recordBrokenAnnounced &&
          bestScoreRef.current > 0 &&
          s.score > bestScoreRef.current
        ) {
          s.recordBrokenAnnounced = true;
          s.popups.push({
            x: w / 2,
            y: h * 0.27,
            text: 'PHÁ KỶ LỤC MỚI!',
            color: '#FACC15',
            life: 0,
            maxLife: 1.5,
          });
          playUiSound('boat_record');
        }

        // Twist Scheduler (paused while Storm-Flood is active so twists don't stack unfairly)
        if (s.stormMs <= 0) {
          if (s.warningTimerMs > 0) {
            s.warningTimerMs -= dt * 1000;
            if (s.warningTimerMs <= 0) {
              s.activeTwist = s.warningTwist;
              s.warningTwist = 'none';
              s.twistActiveMs = 7500;
            }
          } else if (s.activeTwist !== 'none') {
            s.twistActiveMs -= dt * 1000;
            if (s.twistActiveMs <= 0) {
              s.activeTwist = 'none';
              s.twistTimerMs = 9500 + Math.random() * 4000;
            }
          } else {
            s.twistTimerMs -= dt * 1000;
            if (s.twistTimerMs <= 0 && s.distanceMeters >= s.calmStretchUntilM) {
              s.warningTwist = Math.random() < 0.5 ? 'whirlpool' : 'night_wind';
              s.windDir = Math.random() < 0.5 ? -1 : 1;
              s.warningTimerMs = 2500;
              playUiSound('boat_warning');
            }
          }
        }

        // Full 2D + 360-Degree Circular & Highway Left/Right Boat Steering
        s.prevBoatNx = s.boatNx;
        const curSpan = getSpanAtY(s.boatY, w, h, s.waterScroll);
        let boatPxX = curSpan.leftX + s.boatNx * curSpan.channelW;
        const moveFactor = s.slowMs > 0 ? 0.65 : s.dashMs > 0 ? 1.2 : 1;
        const maxSpeedX = Math.max(290, w * 0.52) * moveFactor;
        const maxSpeedY = Math.max(230, h * 0.48) * moveFactor;

        const ix = (s.keys.right ? 1 : 0) - (s.keys.left ? 1 : 0);
        const iy = (s.keys.down ? 1 : 0) - (s.keys.up ? 1 : 0);
        const joyMag = Math.hypot(s.joyX, s.joyY);

        let targetVx = 0;
        let targetVy = 0;

        if (s.keys.circle || s.circleButtonActive) {
          // Continuous smooth 360° circular orbit maneuver
          s.boatAngle += 4.3 * dt;
          const orbitSpeed = 235 * moveFactor;
          targetVx = Math.sin(s.boatAngle) * orbitSpeed;
          targetVy = -Math.cos(s.boatAngle) * (orbitSpeed * 0.82);
        } else if (joyMag > 0.12) {
          const clampedMag = Math.min(1, joyMag);
          const nx = s.joyX / joyMag;
          const ny = s.joyY / joyMag;
          const desiredAngle = Math.atan2(nx, -ny);
          s.boatAngle += normalizeAngle(desiredAngle - s.boatAngle) * Math.min(1, dt * 12);
          targetVx = nx * clampedMag * maxSpeedX;
          targetVy = ny * clampedMag * maxSpeedY;
        } else if (ix !== 0 || iy !== 0) {
          const len = Math.hypot(ix, iy);
          const nx = ix / len;
          const ny = iy / len;
          targetVx = nx * maxSpeedX;
          targetVy = ny * maxSpeedY;
          if (iy === 0) {
            // Pure Left/Right highway lane switch: crisp banking tilt without spinning backwards
            const bankAngle = ix * 0.52;
            s.boatAngle += normalizeAngle(bankAngle - s.boatAngle) * Math.min(1, dt * 13);
          } else {
            // Full 2D directional steering (enables circular loops via W->D->S->A!)
            const desiredAngle = Math.atan2(nx, -ny);
            s.boatAngle += normalizeAngle(desiredAngle - s.boatAngle) * Math.min(1, dt * 11);
          }
        } else if (s.targetBoatX !== null && s.targetBoatY !== null) {
          const dx = s.targetBoatX - boatPxX;
          const dy = s.targetBoatY - s.boatY;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            const desiredAngle = Math.atan2(dx, -dy);
            s.boatAngle += normalizeAngle(desiredAngle - s.boatAngle) * Math.min(1, dt * 12);
            const speedScale = Math.min(1.15, dist / 64);
            targetVx = (dx / dist) * maxSpeedX * speedScale;
            targetVy = (dy / dist) * maxSpeedY * speedScale;
          } else if (!s.pointerDown) {
            s.boatAngle += normalizeAngle(0 - s.boatAngle) * Math.min(1, dt * 8);
          }
        } else {
          // Idle: gently re-align bow forward along highway
          s.boatAngle += normalizeAngle(0 - s.boatAngle) * Math.min(1, dt * 7);
        }

        s.boatVx += (targetVx - s.boatVx) * Math.min(1, dt * 14);
        s.boatVy += (targetVy - s.boatVy) * Math.min(1, dt * 14);

        boatPxX += s.boatVx * dt;
        s.boatY += s.boatVy * dt;

        // Environmental storm / whirlpool / night wind drift
        if (s.stormMs > 0 && s.dashMs <= 0) {
          boatPxX += Math.sin(s.elapsedMs * 0.0028) * curSpan.channelW * 0.14 * dt;
        }
        if (s.activeTwist === 'night_wind' && s.dashMs <= 0) {
          boatPxX += s.windDir * curSpan.channelW * 0.12 * dt;
        }

        const minBoatY = horizonY + 46;
        const maxBoatY = h - 46;
        s.boatY = Math.max(minBoatY, Math.min(maxBoatY, s.boatY));

        const updatedBoatSpan = getSpanAtY(s.boatY, w, h, s.waterScroll);
        let nextNx = (boatPxX - updatedBoatSpan.leftX) / Math.max(1, updatedBoatSpan.channelW);
        if (s.activeTwist === 'whirlpool' && s.dashMs <= 0) {
          if (nextNx < 0.24) nextNx += 0.34 * dt;
          else if (nextNx > 0.76) nextNx -= 0.34 * dt;
        }
        s.boatNx = Math.max(0.06, Math.min(0.94, nextNx));

        // Advance smooth river water scroll & ambient fireflies
        s.waterScroll += s.baseSpeed * dt;
        s.fireflies.forEach((ff) => {
          ff.nx += ff.speedX * dt;
          ff.ny += ff.speedY * dt;
          if (ff.nx < 0.02) ff.nx = 0.98;
          else if (ff.nx > 0.98) ff.nx = 0.02;
          if (ff.ny < 0.23) ff.ny = 0.94;
          else if (ff.ny > 0.96) ff.ny = 0.24;
        });

        // Boat Bow Water Spray Effects ("rẽ sóng" droplets rotated with heading!)
        const boatSpan = getSpanAtY(s.boatY, w, h, s.waterScroll);
        const boatCenterX = boatSpan.leftX + s.boatNx * boatSpan.channelW;
        const cosA = Math.cos(s.boatAngle);
        const sinA = Math.sin(s.boatAngle);
        s.sprayTimerMs -= dt * 1000;
        if (s.sprayTimerMs <= 0) {
          s.sprayTimerMs =
            s.dashMs > 0 || s.stormMs > 0 || s.keys.circle || s.circleButtonActive ? 28 : 54;
          [-1, 1].forEach((side) => {
            const localX = side * 12;
            const localY = -s.boatHeight * 0.28;
            const sx = boatCenterX + localX * cosA - localY * sinA;
            const sy = s.boatY + localX * sinA + localY * cosA;
            const outVx = (side * 42) * cosA - 48 * sinA;
            const outVy = (side * 42) * sinA + 48 * cosA;
            s.particles.push({
              x: sx,
              y: sy,
              vx: outVx + (Math.random() - 0.5) * 20,
              vy: outVy + (Math.random() - 0.5) * 20,
              radius: s.dashMs > 0 ? 3.1 : 2,
              color:
                s.keys.circle || s.circleButtonActive
                  ? '#FDE047'
                  : s.dashMs > 0
                  ? '#5EEAD4'
                  : '#E0F2FE',
              life: 0,
              maxLife: 0.36,
              kind: 'drop',
            });
          });
        }

        // Rich Vietnamese Shoreline Landmarks
        s.landmarkTimerMs -= dt * 1000;
        if (s.landmarkTimerMs <= 0) {
          s.landmarkTimerMs = 390;
          const kinds: ShoreLandmark['kind'][] = [
            'palm',
            'stilt_house',
            'lantern_post',
            'bamboo_clump',
            'flag_dock',
            'pagoda',
          ];
          s.landmarks.push({
            id: Math.random(),
            side: Math.random() < 0.5 ? 'left' : 'right',
            y: horizonY + 4,
            kind: kinds[Math.floor(Math.random() * kinds.length)],
          });
        }
        for (let i = s.landmarks.length - 1; i >= 0; i -= 1) {
          const lm = s.landmarks[i];
          const span = getSpanAtY(lm.y, w, h, s.waterScroll);
          lm.y += s.baseSpeed * (0.45 + span.t * 0.8) * dt;
          if (lm.y > h + 75) s.landmarks.splice(i, 1);
        }

        // Boat wake trail emitted from actual rotated stern (shows circular loop trails!)
        s.wakeTimerMs -= dt * 1000;
        if (s.wakeTimerMs <= 0) {
          s.wakeTimerMs =
            s.dashMs > 0 || s.keys.circle || s.circleButtonActive ? 24 : 46;
          const sternLocalY = s.boatHeight * 0.38;
          const sternX = boatCenterX - sternLocalY * sinA;
          const sternY = s.boatY + sternLocalY * cosA;
          s.wakes.push({
            x: sternX,
            y: sternY,
            radius: s.dashMs > 0 ? 18 : 11,
            life: 0,
            maxLife: 0.65,
          });
        }

        // Spawn waves
        s.spawnTimerMs -= dt * 1000;
        if (s.spawnTimerMs <= 0) {
          spawnWave();
          const minInterval = activeDifficultyInterval(difficultyRef.current);
          s.spawnTimerMs = Math.max(
            minInterval,
            (920 / cfg.speedMultiplier) / stageFactor / (s.stormMs > 0 ? 1.18 : 1) -
              s.distanceMeters * 0.16
          );
        }

        let hudDirty = false;
        const boatScaleAtY = boatSpan.scale;

        for (let i = s.entities.length - 1; i >= 0; i -= 1) {
          const ent = s.entities[i];
          const entSpan = getSpanAtY(ent.y, w, h, s.waterScroll);
          const depthSpeedFactor = 0.42 + entSpan.t * 0.85;
          const windPushNorm =
            s.stormMs > 0
              ? Math.sin(s.elapsedMs * 0.003 + ent.wobbleSeed) * 0.08 * dt
              : s.activeTwist === 'night_wind'
              ? s.windDir * 0.095 * dt
              : 0;

          ent.y += (s.baseSpeed + ent.speedOffset) * depthSpeedFactor * dt;
          ent.nx += ent.driftVxNorm * dt + windPushNorm;

          if (ent.nx < 0.08) {
            ent.nx = 0.08;
            ent.driftVxNorm = Math.abs(ent.driftVxNorm);
          } else if (ent.nx > 0.92) {
            ent.nx = 0.92;
            ent.driftVxNorm = -Math.abs(ent.driftVxNorm);
          }

          if (ent.y > h + 95) {
            s.entities.splice(i, 1);
            continue;
          }

          const updatedSpan = getSpanAtY(ent.y, w, h, s.waterScroll);
          const ex = updatedSpan.leftX + ent.nx * updatedSpan.channelW;
          const ew = ent.baseWidth * updatedSpan.scale;
          const eh = ent.baseHeight * updatedSpan.scale;

          // Rotated boat collision check in boat local frame
          const dx = ex - boatCenterX;
          const dy = ent.y - s.boatY;
          const localDx = dx * cosA + dy * sinA;
          const localDy = -dx * sinA + dy * cosA;
          const boatHalfW = s.boatWidth * 0.38 * Math.max(0.72, boatScaleAtY);
          const boatHalfH = s.boatHeight * 0.36 * Math.max(0.72, boatScaleAtY);

          const hit =
            Math.abs(localDx) < boatHalfW + ew * 0.42 &&
            Math.abs(localDy) < boatHalfH + eh * 0.42;

          if (!hit) continue;

          s.entities.splice(i, 1);

          if (ent.kind === 'lane_boost') {
            s.combo += 1;
            s.maxCombo = Math.max(s.maxCombo, s.combo);
            s.itemsCaught += 1;
            s.slowMs = 0;
            s.dashMs = Math.min(5000, Math.max(s.dashMs, 2400));
            const stormMult = s.stormMs > 0 ? 2 : 1;
            const pts = 35 * stormMult;
            s.score += pts;
            spawnParticles(ex, ent.y, '#2DD4BF', 16, 155, 'glow');
            s.popups.push({
              x: ex,
              y: ent.y - 14,
              text: stormMult > 1 ? `⚡ LÀN CAO TỐC +${pts}đ (×2)` : `⚡ LÀN CAO TỐC +${pts}đ`,
              color: '#5EEAD4',
              life: 0,
              maxLife: 0.95,
            });
            playUiSound('boat_dash');
            hudDirty = true;
          } else if (ent.kind === 'boost') {
            s.combo += 1;
            s.maxCombo = Math.max(s.maxCombo, s.combo);
            s.itemsCaught += 1;
            s.slowMs = 0;
            s.dashMs = Math.min(5000, (s.dashMs > 0 ? s.dashMs : 0) + 3000);
            const stormMult = s.stormMs > 0 ? 2 : 1;
            const pts = 40 * stormMult;
            s.score += pts;

            for (let p = 0; p < 22; p += 1) {
              const ang = (Math.PI * 2 * p) / 22 + Math.random() * 0.25;
              const spd = 115 + Math.random() * 145;
              s.particles.push({
                x: ex + Math.cos(ang) * 8,
                y: ent.y + Math.sin(ang) * 8,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd + 24,
                radius: 2.3 + Math.random() * 2.5,
                color: p % 3 === 0 ? '#FDE047' : p % 2 === 0 ? '#2DD4BF' : '#E0F2FE',
                life: 0,
                maxLife: 0.48 + Math.random() * 0.24,
                kind: p % 2 === 0 ? 'glow' : 'drop',
              });
            }
            s.popups.push({
              x: ex,
              y: ent.y - 16,
              text: stormMult > 1 ? `⚡ +${pts}đ (×2)` : `⚡ +${pts}đ`,
              color: '#5EEAD4',
              life: 0,
              maxLife: 1.05,
            });
            playUiSound('boat_dash');
            hudDirty = true;
          } else if (
            ent.kind === 'lantern' ||
            ent.kind === 'water_star' ||
            ent.kind === 'lixi'
          ) {
            s.combo += 1;
            s.maxCombo = Math.max(s.maxCombo, s.combo);
            s.itemsCaught += 1;
            const comboMult = Math.min(2.4, 1 + Math.floor(s.combo / 4) * 0.25);
            const stormMult = s.stormMs > 0 ? 2 : 1;

            const basePts =
              ent.kind === 'lixi' ? 60 : ent.kind === 'lantern' ? 40 : 25;

            const pts = Math.round(basePts * comboMult * stormMult);
            s.score += pts;

            spawnParticles(
              ex,
              ent.y,
              ent.kind === 'lixi'
                ? '#FCA5A5'
                : ent.kind === 'lantern'
                ? '#F9A8D4'
                : '#FDE047',
              12,
              145,
              'glow'
            );
            spawnParticles(ex, ent.y, '#BAE6FD', 8, 125, 'drop');
            s.popups.push({
              x: ex,
              y: ent.y - 10,
              text: stormMult > 1 ? `+${pts}đ (×2)` : `+${pts}đ`,
              color:
                ent.kind === 'lixi'
                  ? '#FCA5A5'
                  : ent.kind === 'lantern'
                  ? '#FDE047'
                  : '#7DD3FC',
              life: 0,
              maxLife: 0.78,
            });
            playUiSound(ent.kind === 'lixi' ? 'lixi_big' : 'catch');
            hudDirty = true;
          } else {
            if (s.dashMs > 0) {
              s.score += 35;
              spawnParticles(ex, ent.y, '#7DD3FC', 14, 160);
              s.popups.push({
                x: ex,
                y: ent.y - 10,
                text: 'Lướt phá! +35',
                color: '#7DD3FC',
                life: 0,
                maxLife: 0.75,
              });
              playUiSound('boat_splash');
              hudDirty = true;
            } else if (ent.kind === 'hyacinth' || ent.kind === 'net') {
              s.combo = 0;
              s.slowMs = 1850;
              s.shakeMs = 240;
              spawnParticles(
                ex,
                ent.y,
                ent.kind === 'hyacinth' ? '#4ADE80' : '#E2E8F0',
                14,
                140
              );
              s.popups.push({
                x: ex,
                y: ent.y - 10,
                text: ent.kind === 'hyacinth' ? 'Vướng lục bình!' : 'Kẹt lưới chài!',
                color: '#FDE047',
                life: 0,
                maxLife: 0.85,
              });
              playUiSound('boat_hit');
              hudDirty = true;
            } else if (s.invulnMs <= 0) {
              s.lives -= 1;
              s.combo = 0;
              s.invulnMs = 1250;
              s.shakeMs = 340;
              spawnParticles(ex, ent.y, '#F87171', 16, 165);
              spawnParticles(ex, ent.y, '#E0F2FE', 10, 120);
              s.popups.push({
                x: ex,
                y: ent.y - 10,
                text: '-1 Tim!',
                color: '#FB7185',
                life: 0,
                maxLife: 0.88,
              });
              playUiSound('boat_hit');
              hudDirty = true;

              if (s.lives <= 0) {
                syncHudNow();
                setPhase('GAME_OVER');
                phaseRef.current = 'GAME_OVER';
                finalizeRunIfNeeded();
                break;
              }
            }
          }
        }

        for (let i = s.wakes.length - 1; i >= 0; i -= 1) {
          const wk = s.wakes[i];
          wk.life += dt;
          wk.y += s.baseSpeed * 0.44 * dt;
          wk.radius += dt * 32;
          if (wk.life >= wk.maxLife) s.wakes.splice(i, 1);
        }
        for (let i = s.particles.length - 1; i >= 0; i -= 1) {
          const p = s.particles[i];
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life >= p.maxLife) s.particles.splice(i, 1);
        }
        for (let i = s.popups.length - 1; i >= 0; i -= 1) {
          const pop = s.popups[i];
          pop.life += dt;
          pop.y -= 44 * dt;
          if (pop.life >= pop.maxLife) s.popups.splice(i, 1);
        }

        s.hudSyncTimerMs += dt * 1000;
        if (hudDirty || s.hudSyncTimerMs >= 130) {
          s.hudSyncTimerMs = 0;
          syncHudNow();
        }
      }

      // 4. DRAW LUSH MEKONG RIVERBANKS (Stilt Houses, Nipa Palms, Bamboo, Lanterns, Flags)
      const sortedLandmarks = [...s.landmarks].sort((a, b) => a.y - b.y);
      sortedLandmarks.forEach((lm) => {
        const span = getSpanAtY(lm.y, w, h, s.waterScroll);
        const dir = lm.side === 'left' ? 1 : -1;
        const lx =
          lm.side === 'left'
            ? span.leftX - 22 * span.scale
            : span.rightX + 22 * span.scale;
        ctx.save();
        ctx.translate(lx, lm.y);
        ctx.scale(span.scale, span.scale);

        // Soft ambient shadow under bank landmark
        ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        if (lm.kind === 'palm') {
          // Bụi cây ven bờ + Cụm dừa nước cong tự nhiên
          ctx.fillStyle = '#064E3B';
          ctx.beginPath();
          ctx.arc(-8, 2, 11, 0, Math.PI * 2);
          ctx.arc(8, 3, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#5C3A21';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 5);
          ctx.quadraticCurveTo(4 * dir, -12, 2 * dir, -28);
          ctx.stroke();

          // Nipa/Coconut Palm Fronds
          [-0.95, -0.42, 0.12, 0.68, 1.15].forEach((ang, idx) => {
            ctx.save();
            ctx.translate(2 * dir, -28);
            ctx.rotate(ang);
            ctx.fillStyle = idx % 2 === 0 ? '#065F46' : '#10B981';
            ctx.beginPath();
            ctx.ellipse(12, 0, 14, 4.2, 0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#6EE7B7';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(24, 0);
            ctx.stroke();
            ctx.restore();
          });
        } else if (lm.kind === 'bamboo_clump') {
          // Lũy Tre Làng & Bụi Cỏ Ven Bờ
          ctx.fillStyle = '#064E3B';
          ctx.beginPath();
          ctx.ellipse(0, 3, 16, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          [-8, -2, 4, 10].forEach((bx, idx) => {
            ctx.strokeStyle = idx % 2 === 0 ? '#15803D' : '#22C55E';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(bx, 4);
            ctx.quadraticCurveTo(
              bx + (inStorm ? 9 : 3) * dir,
              -18,
              bx + (inStorm ? 14 : 6) * dir,
              -38
            );
            ctx.stroke();
          });
          ctx.fillStyle = '#16A34A';
          ctx.beginPath();
          ctx.arc(3 * dir, -34, 12, 0, Math.PI * 2);
          ctx.arc(-5 * dir, -29, 9, 0, Math.PI * 2);
          ctx.fill();
        } else if (lm.kind === 'stilt_house') {
          // Nếp Nhà Sàn Gỗ Miền Tây Treo Đèn Lồng Ấm Áp
          // Timber stilts standing into bank edge
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-16, 12);
          ctx.lineTo(-16, -6);
          ctx.moveTo(0, 14);
          ctx.lineTo(0, -6);
          ctx.moveTo(16, 12);
          ctx.lineTo(16, -6);
          ctx.stroke();

          // Wooden platform & cabin walls
          ctx.fillStyle = '#78350F';
          ctx.fillRect(-21, -8, 42, 5);
          ctx.fillStyle = '#5C2B10';
          ctx.fillRect(-17, -24, 34, 17);

          // Warm glowing doorway/window
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(-5, -20, 10, 12);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.fillRect(-13, -19, 5, 5);

          // Pitched palm-leaf / wood roof
          ctx.fillStyle = '#9A3412';
          ctx.beginPath();
          ctx.moveTo(-24, -22);
          ctx.lineTo(0, -37);
          ctx.lineTo(24, -22);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Hanging warm Hội An lantern under veranda eave
          ctx.save();
          ctx.shadowColor = '#FBBF24';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.ellipse(15 * dir, -17, 4.5, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(15 * dir, -17, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (lm.kind === 'lantern_post') {
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(0, 5);
          ctx.lineTo(0, -34);
          ctx.lineTo(14 * dir, -30);
          ctx.stroke();
          ctx.save();
          ctx.shadowColor = '#FBBF24';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.ellipse(14 * dir, -22, 6, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(14 * dir, -22, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (lm.kind === 'flag_dock') {
          // Bến Đò Gỗ + Cờ Đỏ Sao Vàng Việt Nam
          ctx.fillStyle = '#78350F';
          ctx.fillRect(-10, -4, 26 * dir, 9);
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(-10, -4, 26 * dir, 9);
          drawVietnamFlag(5 * dir, -4, 34, 21, 13, now * 0.009 + lm.id, dir);
        } else {
          // Mái Đình / Chùa Cổ Mái Đao Cong Việt Nam
          ctx.fillStyle = '#7C2D12';
          ctx.fillRect(-16, -15, 32, 17);
          ctx.fillStyle = '#B91C1C';
          ctx.beginPath();
          ctx.moveTo(-25, -14);
          ctx.quadraticCurveTo(0, -34, 25, -14);
          ctx.lineTo(18, -17);
          ctx.lineTo(-18, -17);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(-5, -11, 10, 9);
        }

        ctx.restore();
      });

      // 5. Draw 3D Perspective Boat Wakes (Foam Rings & Circular Drift Trails)
      s.wakes.forEach((wk) => {
        const span = getSpanAtY(wk.y, w, h, scrollY);
        const alpha = Math.max(0, 1 - wk.life / wk.maxLife) * 0.48;
        ctx.strokeStyle =
          s.dashMs > 0
            ? `rgba(94, 234, 212, ${alpha.toFixed(3)})`
            : `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (s.dashMs > 0 ? 2.6 : 1.9) * span.scale;
        ctx.beginPath();
        ctx.ellipse(
          wk.x,
          wk.y,
          wk.radius * span.scale,
          wk.radius * 0.48 * span.scale,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      });

      // 6. DRAW EXPRESS LANE PADS, HIGHWAY TRAFFIC BOATS, OBSTACLES & COLLECTIBLES
      const sortedEntities = [...s.entities].sort((a, b) => {
        if (a.kind === 'lane_boost' && b.kind !== 'lane_boost') return -1;
        if (b.kind === 'lane_boost' && a.kind !== 'lane_boost') return 1;
        return a.y - b.y;
      });
      sortedEntities.forEach((ent) => {
        const span = getSpanAtY(ent.y, w, h, scrollY);
        const ex = span.leftX + ent.nx * span.channelW;
        const bob =
          ent.kind === 'lane_boost'
            ? 0
            : Math.sin(s.elapsedMs * 0.005 + ent.wobbleSeed) * 2.2;

        ctx.save();
        ctx.translate(ex, ent.y + bob);
        ctx.scale(span.scale, span.scale);

        // Submerged drop shadow under floating items / boats
        if (ent.kind !== 'lane_boost') {
          ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
          ctx.beginPath();
          ctx.ellipse(3, 9, ent.baseWidth * 0.5, ent.baseHeight * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (ent.kind === 'hyacinth') {
          // Khóm Lục Bình Nở Hoa Tím Chi Tiết
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 4, 28, 17, 0, 0, Math.PI * 2);
          ctx.stroke();

          const leaves = [
            { x: -13, y: 4, rx: 13, ry: 9, r: -0.3 },
            { x: 13, y: 2, rx: 13, ry: 9, r: 0.3 },
            { x: -3, y: 7, rx: 14, ry: 10, r: 0.1 },
            { x: 4, y: -3, rx: 12, ry: 8, r: -0.2 },
          ];
          leaves.forEach((lf) => {
            ctx.fillStyle = '#14532D';
            ctx.beginPath();
            ctx.ellipse(lf.x, lf.y + 2, lf.rx, lf.ry, lf.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#22C55E';
            ctx.beginPath();
            ctx.ellipse(lf.x, lf.y, lf.rx * 0.86, lf.ry * 0.84, lf.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#86EFAC';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(lf.x - lf.rx * 0.5, lf.y);
            ctx.lineTo(lf.x + lf.rx * 0.5, lf.y);
            ctx.stroke();
          });

          // Blossoming purple hyacinth flower clusters with golden throats
          const blooms = [
            { bx: -7, by: -6 },
            { bx: 8, by: -5 },
            { bx: 0, by: -10 },
          ];
          blooms.forEach((bl) => {
            ctx.fillStyle = '#A855F7';
            for (let p = 0; p < 5; p += 1) {
              const pa = (p * Math.PI * 2) / 5;
              ctx.beginPath();
              ctx.arc(bl.bx + Math.cos(pa) * 3.2, bl.by + Math.sin(pa) * 3.2, 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#E9D5FF';
            ctx.beginPath();
            ctx.arc(bl.bx, bl.by, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(bl.bx, bl.by, 1, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (ent.kind === 'stake') {
          // Cọc Tre Cắm Nghiêng Dưới Nước Có Bọt Sóng
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, 14, 18, 6.5, 0, 0, Math.PI * 2);
          ctx.stroke();

          [-8, 1, 10].forEach((ox, idx) => {
            ctx.save();
            ctx.translate(ox, 13);
            ctx.rotate((idx - 1) * 0.14);
            const poleGrad = ctx.createLinearGradient(-4, 0, 4, 0);
            poleGrad.addColorStop(0, '#78350F');
            poleGrad.addColorStop(0.5, idx === 1 ? '#F59E0B' : '#D97706');
            poleGrad.addColorStop(1, '#451A03');
            ctx.fillStyle = poleGrad;
            ctx.beginPath();
            ctx.roundRect(-3.8, -35, 7.6, 36, 2.5);
            ctx.fill();

            // Bamboo node rings
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-3.8, -12);
            ctx.lineTo(3.8, -12);
            ctx.moveTo(-3.8, -24);
            ctx.lineTo(3.8, -24);
            ctx.stroke();

            // Beveled bamboo top
            ctx.fillStyle = '#FDE68A';
            ctx.beginPath();
            ctx.ellipse(0, -34, 3.8, 1.9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
          // Cross rope tying the stakes
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-12, -2);
          ctx.lineTo(13, -4);
          ctx.stroke();
        } else if (ent.kind === 'rock') {
          // Alternates cleanly between Mossy River Boulder & Floating Wooden Barrel/Crate
          const isCrate = ent.wobbleSeed > Math.PI;
          if (isCrate) {
            // Thùng Gỗ Chợ Nổi Trôi Sông
            ctx.save();
            ctx.rotate(Math.sin(ent.wobbleSeed + now * 0.002) * 0.12);
            ctx.fillStyle = '#78350F';
            ctx.beginPath();
            ctx.roundRect(-18, -15, 36, 30, 6);
            ctx.fill();
            ctx.fillStyle = '#B45309';
            ctx.beginPath();
            ctx.roundRect(-16, -13, 32, 26, 5);
            ctx.fill();
            // Wooden slat lines & iron hoops
            ctx.strokeStyle = '#451A03';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-16, -4);
            ctx.lineTo(16, -4);
            ctx.moveTo(-16, 4);
            ctx.lineTo(16, 4);
            ctx.stroke();
            ctx.strokeStyle = '#94A3B8';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(-10, -14);
            ctx.lineTo(-10, 14);
            ctx.moveTo(10, -14);
            ctx.lineTo(10, 14);
            ctx.stroke();
            ctx.restore();
          } else {
            // Mỏm Đá Rêu Có Bọt Nước
            ctx.fillStyle = '#1E293B';
            ctx.beginPath();
            ctx.moveTo(-22, 10);
            ctx.lineTo(-14, -18);
            ctx.lineTo(8, -16);
            ctx.lineTo(22, 8);
            ctx.lineTo(0, 18);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.moveTo(-14, -18);
            ctx.lineTo(8, -16);
            ctx.lineTo(4, -2);
            ctx.lineTo(-12, 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#15803D';
            ctx.beginPath();
            ctx.ellipse(-4, -11, 7.5, 3.8, -0.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 12, 23, 6, 0, 0, Math.PI);
          ctx.stroke();
        } else if (ent.kind === 'net') {
          // Lưới Chài Giăng Ngang Luồng
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.fillRect(-ent.baseWidth / 2, -12, ent.baseWidth, 24);
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-ent.baseWidth / 2, -12, ent.baseWidth, 24);
          ctx.beginPath();
          for (let gx = -ent.baseWidth / 2 + 10; gx < ent.baseWidth / 2; gx += 10) {
            ctx.moveTo(gx, -12);
            ctx.lineTo(gx + 6, 12);
            ctx.moveTo(gx + 6, -12);
            ctx.lineTo(gx, 12);
          }
          ctx.stroke();
          [-ent.baseWidth / 2, ent.baseWidth / 2].forEach((px) => {
            ctx.fillStyle = '#92400E';
            ctx.fillRect(px - 3, -18, 6, 30);
            ctx.fillStyle = '#FB923C';
            ctx.beginPath();
            ctx.arc(px, -4, 5.5, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (ent.kind === 'lantern') {
          // Đèn Hoa Đăng Hoa Sen Hồng Phát Sáng Lấp Lánh
          const pulse = 1 + Math.sin(now * 0.007 + ent.wobbleSeed) * 0.08;
          ctx.save();
          ctx.scale(pulse, pulse);
          ctx.shadowColor = '#F472B6';
          ctx.shadowBlur = 18;

          // Outer lotus leaf base
          ctx.fillStyle = '#065F46';
          ctx.beginPath();
          ctx.ellipse(0, 6, 18, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          // Outer ring of pink lotus petals
          for (let p = 0; p < 8; p += 1) {
            const pa = (p * Math.PI * 2) / 8 + now * 0.0005;
            ctx.save();
            ctx.rotate(pa);
            ctx.fillStyle = p % 2 === 0 ? '#DB2777' : '#F472B6';
            ctx.beginPath();
            ctx.ellipse(0, -10, 4.8, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Inner warm blush petals
          for (let p = 0; p < 6; p += 1) {
            const pa = (p * Math.PI * 2) / 6 + 0.3;
            ctx.save();
            ctx.rotate(pa);
            ctx.fillStyle = '#FBCFE8';
            ctx.beginPath();
            ctx.ellipse(0, -6, 3.6, 6.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Glowing candle core
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(0, -1, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, -2, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (ent.kind === 'water_star') {
          // Hoa Đăng Sao Nước Ánh Ngọc Lấp Lánh
          const spin = now * 0.002 + ent.wobbleSeed;
          ctx.save();
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 16;
          ctx.rotate(spin);

          // Glowing turquoise lotus-star halo
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, 19, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0EA5E9';
          ctx.beginPath();
          for (let p = 0; p < 6; p += 1) {
            const outerA = (p * 2 * Math.PI) / 6 - Math.PI / 2;
            const innerA = outerA + Math.PI / 6;
            ctx.lineTo(Math.cos(outerA) * 16, Math.sin(outerA) * 16);
            ctx.lineTo(Math.cos(innerA) * 7, Math.sin(innerA) * 7);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (ent.kind === 'boost') {
          // Vật Phẩm Tăng Tốc (Bùa Sóng Vàng Ngọc Lấp Lánh)
          const pulse = 1 + Math.sin(now * 0.009 + ent.wobbleSeed) * 0.1;
          ctx.save();
          ctx.scale(pulse, pulse);
          ctx.shadowColor = '#2DD4BF';
          ctx.shadowBlur = 20;

          // Swirling outer jade-gold halo ring
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 18, now * 0.005, now * 0.005 + Math.PI * 1.5);
          ctx.stroke();

          // Luminous teal-emerald core orb
          const orbGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 16);
          orbGrad.addColorStop(0, '#FEF08A');
          orbGrad.addColorStop(0.5, '#2DD4BF');
          orbGrad.addColorStop(1, '#0F766E');
          ctx.fillStyle = orbGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.fill();

          // Crisp golden lightning / twin speed chevron emblem
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.moveTo(2, -10);
          ctx.lineTo(-6, 1);
          ctx.lineTo(-1, 1);
          ctx.lineTo(-3, 10);
          ctx.lineTo(6, -1);
          ctx.lineTo(1, -1);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (ent.kind === 'lane_boost') {
          // Làn Cao Tốc Tăng Tốc (Animated Highway Chevron Boost Strip)
          const pulse = 0.72 + 0.28 * Math.sin(now * 0.012 + ent.wobbleSeed);
          ctx.fillStyle = `rgba(20, 184, 166, ${(0.24 * pulse).toFixed(2)})`;
          ctx.beginPath();
          ctx.roundRect(-24, -32, 48, 64, 10);
          ctx.fill();
          ctx.strokeStyle = `rgba(94, 234, 212, ${(0.75 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.stroke();

          [-14, 0, 14].forEach((cy, idx) => {
            const glow = ((Math.floor(now / 140) + idx) % 3 === 0) ? '#FEF08A' : '#5EEAD4';
            ctx.strokeStyle = glow;
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(-13, cy + 5);
            ctx.lineTo(0, cy - 7);
            ctx.lineTo(13, cy + 5);
            ctx.stroke();
          });
        } else if (ent.kind === 'traffic_sampan') {
          // Ghe / Xuồng máy chở hàng chạy trên làn cao tốc
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-16, -24);
          ctx.lineTo(-22, 34);
          ctx.moveTo(16, -24);
          ctx.lineTo(22, 34);
          ctx.stroke();

          ctx.fillStyle = '#0F766E';
          ctx.beginPath();
          ctx.moveTo(0, -32);
          ctx.quadraticCurveTo(18, -8, 15, 29);
          ctx.quadraticCurveTo(0, 35, -15, 29);
          ctx.quadraticCurveTo(-18, -8, 0, -32);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#99F6E4';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Cargo tarpaulin & stern taillight
          ctx.fillStyle = '#B45309';
          ctx.fillRect(-10, -10, 20, 22);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-7, -6, 14, 12);
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(-8, 28, 3, 0, Math.PI * 2);
          ctx.arc(8, 28, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'traffic_speedboat') {
          // Ca nô cao tốc chạy nhanh trên làn cao tốc
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-4, 30);
          ctx.lineTo(-22, -26);
          ctx.moveTo(4, 30);
          ctx.lineTo(22, -26);
          ctx.stroke();

          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.moveTo(0, 32);
          ctx.quadraticCurveTo(15, 6, 12, -28);
          ctx.lineTo(-12, -28);
          ctx.quadraticCurveTo(-15, 6, 0, 32);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#0284C7';
          ctx.fillRect(-8, -14, 16, 18);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-7, -2, 14, 8);
          // Bright twin headlights facing camera
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(-6, 25, 3.2, 0, Math.PI * 2);
          ctx.arc(6, 25, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'traffic_barge') {
          // Xà lan chở container cỡ lớn trên làn cao tốc sông
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.roundRect(-22, -44, 44, 88, 9);
          ctx.fill();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Containers
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(-16, -34, 32, 22);
          ctx.fillStyle = '#2563EB';
          ctx.fillRect(-16, -8, 32, 22);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-14, 18, 28, 18);
          // Navigation lights
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(-17, 38, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22C55E';
          ctx.beginPath();
          ctx.arc(17, 38, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Bao Lì Xì Lộc Nổi Trên Mặt Sông
          ctx.save();
          ctx.shadowColor = '#F87171';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#991B1B';
          ctx.beginPath();
          ctx.roundRect(-11, -14, 24, 32, 4);
          ctx.fill();
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(-13, -16, 24, 32, 4);
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          // Gold flap & lucky coin emblem
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.moveTo(-12, -14);
          ctx.lineTo(-1, -4);
          ctx.lineTo(10, -14);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.arc(-1, 3, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(-2.6, 1.4, 3.2, 3.2);
          ctx.restore();
        }

        ctx.restore();
      });

      // 7. DRAW DETAILED TOP-DOWN WOODEN TAM BẢN BOAT (360° ROTATABLE!) + NÓN LÁ PADDLER + BOW LANTERN CONE + V-WAKE + VN FLAG
      const boatSpan = getSpanAtY(s.boatY, w, h, scrollY);
      const boatScreenX = boatSpan.leftX + s.boatNx * boatSpan.channelW;
      const blinkHide = s.invulnMs > 0 && Math.floor(s.invulnMs / 90) % 2 === 1;

      if (!blinkHide) {
        const boatBob = Math.sin(s.elapsedMs * 0.008) * (inStorm ? 3.5 : 1.8);
        const boatPerspScale = Math.max(0.74, boatSpan.scale);
        ctx.save();
        ctx.translate(boatScreenX, s.boatY + boatBob);
        ctx.rotate(s.boatAngle);
        ctx.scale(boatPerspScale, boatPerspScale);

        // Twin White-Foam V-Wake Waves slicing outward from the wooden bow
        ctx.save();
        ctx.strokeStyle =
          s.dashMs > 0
            ? 'rgba(94, 234, 212, 0.9)'
            : 'rgba(224, 242, 254, 0.65)';
        ctx.lineWidth = s.dashMs > 0 ? 3.6 : 2.4;
        ctx.beginPath();
        ctx.moveTo(-3, -s.boatHeight * 0.48);
        ctx.quadraticCurveTo(-s.boatWidth * 0.78, 8, -s.boatWidth * 1.15, s.boatHeight * 0.76);
        ctx.moveTo(3, -s.boatHeight * 0.48);
        ctx.quadraticCurveTo(s.boatWidth * 0.78, 8, s.boatWidth * 1.15, s.boatHeight * 0.76);
        ctx.stroke();

        // Secondary feathered inner foam V-lines
        ctx.strokeStyle =
          s.dashMs > 0
            ? 'rgba(253, 224, 71, 0.45)'
            : 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-2, -s.boatHeight * 0.44);
        ctx.quadraticCurveTo(-s.boatWidth * 0.54, 14, -s.boatWidth * 0.8, s.boatHeight * 0.72);
        ctx.moveTo(2, -s.boatHeight * 0.44);
        ctx.quadraticCurveTo(s.boatWidth * 0.54, 14, s.boatWidth * 0.8, s.boatHeight * 0.72);
        ctx.stroke();
        ctx.restore();

        // Conical Warm Bow Lantern Light Beam sweeping forward across dark river water
        ctx.save();
        const beamGrad = ctx.createLinearGradient(0, -s.boatHeight * 0.4, 0, -s.boatHeight * 2.1);
        beamGrad.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
        beamGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.16)');
        beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-6, -s.boatHeight * 0.42);
        ctx.lineTo(-56, -s.boatHeight * 2.05);
        ctx.quadraticCurveTo(0, -s.boatHeight * 2.25, 56, -s.boatHeight * 2.05);
        ctx.lineTo(6, -s.boatHeight * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (s.dashMs > 0) {
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.92)';
          ctx.fillStyle = 'rgba(45, 212, 191, 0.2)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, s.boatWidth * 0.96, s.boatHeight * 0.76, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Submerged Boat Shadow on Deep River Water
        ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
        ctx.beginPath();
        ctx.ellipse(5, 11, s.boatWidth * 0.58, s.boatHeight * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();

        // Animated Twin Wooden Oars ("Mái Chèo") with water dip rings
        const oarSwing = Math.sin(s.elapsedMs * (s.dashMs > 0 ? 0.022 : 0.012)) * 0.28;
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-s.boatWidth * 0.4, 2);
        ctx.lineTo(-s.boatWidth * 0.96, 18 + oarSwing * 22);
        ctx.moveTo(s.boatWidth * 0.4, 2);
        ctx.lineTo(s.boatWidth * 0.96, 18 - oarSwing * 22);
        ctx.stroke();
        // Oar paddle blades
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.ellipse(-s.boatWidth * 0.96, 18 + oarSwing * 22, 6, 3, -0.4, 0, Math.PI * 2);
        ctx.ellipse(s.boatWidth * 0.96, 18 - oarSwing * 22, 6, 3, 0.4, 0, Math.PI * 2);
        ctx.fill();

        // Outer Dark Ironwood Gunwale ("Vỏ thuyền tam bản")
        ctx.fillStyle = '#3B1807';
        ctx.beginPath();
        ctx.moveTo(0, -s.boatHeight * 0.54);
        ctx.quadraticCurveTo(
          s.boatWidth * 0.58,
          -s.boatHeight * 0.1,
          s.boatWidth * 0.46,
          s.boatHeight * 0.52
        );
        ctx.quadraticCurveTo(
          0,
          s.boatHeight * 0.62,
          -s.boatWidth * 0.46,
          s.boatHeight * 0.52
        );
        ctx.quadraticCurveTo(
          -s.boatWidth * 0.58,
          -s.boatHeight * 0.1,
          0,
          -s.boatHeight * 0.54
        );
        ctx.closePath();
        ctx.fill();

        // Warm Mahogany Wooden Hull Planking
        const hullGrad = ctx.createLinearGradient(-s.boatWidth / 2, 0, s.boatWidth / 2, 0);
        if (s.slowMs > 0) {
          hullGrad.addColorStop(0, '#475569');
          hullGrad.addColorStop(0.5, '#64748B');
          hullGrad.addColorStop(1, '#334155');
        } else {
          hullGrad.addColorStop(0, '#78350F');
          hullGrad.addColorStop(0.45, '#B45309');
          hullGrad.addColorStop(1, '#7C2D12');
        }
        ctx.fillStyle = hullGrad;
        ctx.beginPath();
        ctx.moveTo(0, -s.boatHeight * 0.5);
        ctx.quadraticCurveTo(
          s.boatWidth * 0.5,
          -s.boatHeight * 0.12,
          s.boatWidth * 0.4,
          s.boatHeight * 0.46
        );
        ctx.quadraticCurveTo(0, s.boatHeight * 0.55, -s.boatWidth * 0.4, s.boatHeight * 0.46);
        ctx.quadraticCurveTo(-s.boatWidth * 0.5, -s.boatHeight * 0.12, 0, -s.boatHeight * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#FDE68A';
        ctx.stroke();

        // Recessed Wooden Deck & Cross Thwarts ("Sạp thuyền")
        ctx.fillStyle = '#451A03';
        ctx.beginPath();
        ctx.ellipse(0, 3, s.boatWidth * 0.29, s.boatHeight * 0.33, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#92400E';
        ctx.fillRect(-s.boatWidth * 0.24, -13, s.boatWidth * 0.48, 5);
        ctx.fillRect(-s.boatWidth * 0.24, 15, s.boatWidth * 0.48, 5);

        // Vietnamese Paddler in Áo Bà Ba & Detailed Nón Lá
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.ellipse(0, 9, 10.5, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        const hatGrad = ctx.createRadialGradient(-3, 2, 2, 0, 5, 16);
        hatGrad.addColorStop(0, '#FEF9C3');
        hatGrad.addColorStop(0.65, '#FDE047');
        hatGrad.addColorStop(1, '#CA8A04');
        ctx.fillStyle = hatGrad;
        ctx.beginPath();
        ctx.arc(0, 5, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Radial bamboo weave ribs on Nón Lá
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, 5, 7.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(0, 5, 2, 0, Math.PI * 2);
        ctx.fill();

        // Fluttering Cờ Đỏ Sao Vàng Việt Nam on Stern Mast
        drawVietnamFlag(0, s.boatHeight * 0.4, 30, 23, 14, now * 0.011, 1);

        // Brass & Glowing Warm Bow Lantern at Boat Prow
        ctx.save();
        ctx.shadowColor = '#FBBF24';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(0, -s.boatHeight * 0.4, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, -s.boatHeight * 0.4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.restore();
      }

      // 8. AMBIENT DRIFTING FIREFLIES & TINY LANTERN SPARKS
      if (!inStorm) {
        s.fireflies.forEach((ff) => {
          const fx = ff.nx * w + Math.sin(now * 0.0014 + ff.phase) * 14;
          const fy = ff.ny * h + Math.cos(now * 0.0011 + ff.phase) * 10;
          const glowA = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.004 + ff.phase));
          ctx.save();
          ctx.globalAlpha = glowA;
          ctx.fillStyle = ff.warm ? '#FDE047' : '#A7F3D0';
          ctx.shadowColor = ff.warm ? '#FBBF24' : '#34D399';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(fx, fy, ff.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      // 9. Heavy Rain & Lightning Flash during 10s Storm & Flood
      if (inStorm) {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        s.rainDrops.forEach((rd) => {
          ctx.moveTo(rd.x, rd.y);
          ctx.lineTo(rd.x + 5, rd.y + rd.len);
        });
        ctx.stroke();
      }

      if (s.lightningAlpha > 0) {
        ctx.fillStyle = `rgba(248, 250, 252, ${s.lightningAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // 10. Water Splash Droplets, Glowing Particles & Floating Popups
      s.particles.forEach((p) => {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.kind === 'glow') {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.globalAlpha = 1;

      ctx.textAlign = 'center';
      ctx.font = '800 15px "JetBrains Mono", monospace';
      s.popups.forEach((pop) => {
        const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.lineWidth = 3.2;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      });
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [finalizeRunIfNeeded, syncHudNow]);

  const updatePointerBoat = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = toStagePoint(clientX, clientY, canvas);
    const s = simRef.current;
    const relPxX = (pt.x / Math.max(1, pt.width)) * s.width;
    const relPxY = (pt.y / Math.max(1, pt.height)) * s.height;
    const horizonY = Math.round(s.height * 0.22);
    s.targetBoatX = Math.max(24, Math.min(s.width - 24, relPxX));
    s.targetBoatY = Math.max(horizonY + 46, Math.min(s.height - 46, relPxY));
  };

  const scoreGap = Math.max(0, effectiveBestScore - hud.score);
  const distGap = Math.max(0, effectiveBestDistance - hud.distanceMeters);
  const goalMessage =
    effectiveBestScore === 0
      ? 'Lập kỷ lục đầu tiên trên cao tốc sông Việt!'
      : scoreGap === 0 && hud.score > 0
      ? 'Đang dẫn đầu kỷ lục cá nhân!'
      : distGap > 0
      ? `Còn thiếu ${distGap}m · ${scoreGap} điểm để phá kỷ lục`
      : `Còn thiếu ${scoreGap} điểm để phá kỷ lục`;

  const stageProgressPct = Math.min(
    100,
    Math.round(((hud.distanceMeters % STAGE_LENGTH_METERS) / STAGE_LENGTH_METERS) * 100)
  );

  return (
    <div className="w-full h-full">
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden bg-[#050C1C] select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (phase === 'PLAYING') {
              simRef.current.pointerDown = true;
              updatePointerBoat(e.clientX, e.clientY);
            }
          }}
          onPointerMove={(e) => {
            if (phase === 'PLAYING' && simRef.current.pointerDown) {
              updatePointerBoat(e.clientX, e.clientY);
            }
          }}
          onPointerUp={() => {
            simRef.current.pointerDown = false;
          }}
          onPointerLeave={() => {
            simRef.current.pointerDown = false;
            simRef.current.targetBoatX = null;
            simRef.current.targetBoatY = null;
          }}
          onTouchStart={(e) => {
            if (phase === 'PLAYING' && e.touches[0]) {
              simRef.current.pointerDown = true;
              updatePointerBoat(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchMove={(e) => {
            if (phase === 'PLAYING' && e.touches[0]) {
              updatePointerBoat(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchEnd={() => {
            simRef.current.pointerDown = false;
          }}
          className="w-full h-full block touch-none select-none cursor-crosshair"
        />

        {/* Storm & Flood Edge Glow */}
        {hud.stormSec > 0 && phase === 'PLAYING' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_92px_rgba(245,158,11,0.42)] ring-4 ring-inset ring-amber-400/50"
          />
        )}

        {/* TITLE MENU — Clean full-bleed artwork with crisp, easy-to-tap controls */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 overflow-hidden bg-[#050C1C] text-white">
            <img
              src={BOAT_MENU_ORIGINAL_ART}
              alt="Thuyền Xuyên Việt"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center select-none"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#040B1A]/75 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-[#040B1A]/94 via-[#040B1A]/65 to-transparent"
            />

            <div className="relative z-10 h-full flex flex-col justify-between pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] px-4 sm:px-8">
              {/* Top Utility Bar: Exit left + Controls right (>=44px touch targets) */}
              <div className="flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    onExitMenu?.();
                  }}
                  className="btn-jelly min-h-[44px] px-4 rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/24 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4 rotate-180" aria-hidden="true" />
                  <span>Thoát</span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        toggleFullscreen();
                      }}
                      aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                      className="btn-jelly min-h-[44px] min-w-[44px] rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/24 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-4 h-4" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {onToggleSound && (
                    <button
                      type="button"
                      onClick={onToggleSound}
                      aria-label={soundEffects ? 'Tắt âm thanh' : 'Bật âm thanh'}
                      className="btn-jelly min-h-[44px] min-w-[44px] rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/24 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {soundEffects ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-white/60" />
                      )}
                    </button>
                  )}
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        onOpenSettings();
                      }}
                      aria-label="Cài đặt"
                      className="btn-jelly min-h-[44px] min-w-[44px] rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/24 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Bottom-Center Launcher Dock */}
              {menuTab === 'main' && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-lg mx-auto text-center space-y-3.5"
                >
                  <div className="space-y-1 select-none">
                    <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-white [text-shadow:0_3px_16px_rgba(0,0,0,0.9)]">
                      Thuyền Xuyên Việt
                    </h1>
                    <p className="text-sm font-semibold text-amber-200 tabular-nums [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
                      Kỷ lục {effectiveBestScore.toLocaleString('vi-VN')}đ · Chạm &amp; kéo để lái thuyền
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('select');
                        requestGameFullscreen();
                        setMenuTab('difficulty');
                      }}
                      className="btn-jelly btn-arrow-slide min-h-[54px] px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-lg font-black inline-flex items-center justify-center gap-2 shadow-xl cursor-pointer transition-colors"
                    >
                      <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                      <span>Chơi ngay</span>
                      <ChevronLeft className="arrow-icon w-5 h-5 rotate-180 -ml-1" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('select');
                        setMenuTab('leaderboard');
                      }}
                      className="btn-jelly min-h-[54px] px-6 rounded-2xl bg-[#071126]/88 hover:bg-[#0F2147] border border-white/26 text-white font-display text-base font-bold inline-flex items-center justify-center gap-2 shadow-xl cursor-pointer transition-colors"
                    >
                      <Award className="w-5 h-5 text-amber-300" aria-hidden="true" />
                      <span>Bảng xếp hạng</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Difficulty Picker Overlay after clicking "Chơi ngay" */}
            {menuTab === 'difficulty' && (
              <div className="absolute inset-0 z-30 bg-[#040B1A]/78 backdrop-blur-[3px] p-4 flex items-center justify-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-lg rounded-3xl bg-[#071126]/95 border border-white/20 p-5 space-y-4 shadow-2xl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-extrabold text-white">
                      Chọn độ khó
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setMenuTab('main');
                      }}
                      className="btn-jelly min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Quay lại</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'easy' as GameDifficulty,
                          label: 'Dễ',
                          desc: 'Nhịp dịu · 4 phao',
                          style: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300/40',
                        },
                        {
                          id: 'normal' as GameDifficulty,
                          label: 'Trung Bình',
                          desc: 'Cân bằng · 3 phao',
                          style: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200',
                        },
                        {
                          id: 'turbo' as GameDifficulty,
                          label: 'Khó',
                          desc: 'Tốc độ cao · 3 phao',
                          style: 'bg-rose-600 hover:bg-rose-500 border-rose-300/40',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => startBoatGame(opt.id)}
                        className={`btn-jelly min-h-[76px] px-3 py-3 rounded-2xl border text-center flex flex-col items-center justify-center gap-1 shadow-lg cursor-pointer transition-colors ${
                          opt.id === 'normal' ? 'text-slate-950' : 'text-white'
                        } ${opt.style}`}
                      >
                        <p className="font-display text-base font-extrabold leading-tight inline-flex items-center gap-1.5">
                          <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                          <span>{opt.label}</span>
                        </p>
                        <p className="text-xs font-semibold opacity-90 leading-snug">
                          {opt.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </motion.div>
              </div>
            )}

            {/* Leaderboard Overlay after clicking "BẢNG XẾP HẠNG" */}
            {menuTab === 'leaderboard' && (
              <div className="absolute inset-0 z-30 bg-[#040B1A]/78 backdrop-blur-[3px] p-3 sm:p-4 flex items-center justify-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-lg rounded-2xl bg-[#071126]/95 border border-sky-300/30 p-4 space-y-3 shadow-2xl max-h-[88%] flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('tap');
                          setLeaderboardScope('global');
                        }}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          leaderboardScope === 'global'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        Toàn cầu
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('tap');
                          setLeaderboardScope('personal');
                        }}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          leaderboardScope === 'personal'
                            ? 'bg-sky-400 text-slate-950'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        Cá nhân
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setMenuTab('main');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Quay lại</span>
                    </button>
                  </div>

                  <div className="overflow-y-auto pr-1">
                    {leaderboardScope === 'global' ? (
                      <GlobalLeaderboard
                        currentUserUid={currentUserUid}
                        refreshSignal={effectiveBestScore + localRecords.runs.length}
                        variant="overlay"
                        onGoogleSignIn={onGoogleSignIn}
                      />
                    ) : localRecords.runs.length === 0 ? (
                      <div className="py-8 text-center space-y-2">
                        <Award className="w-7 h-7 text-sky-300 mx-auto" aria-hidden="true" />
                        <p className="text-xs text-sky-100/75">
                          Chưa có lượt chèo nào được lưu. Nhấn Chơi để lập kỷ lục đầu tiên!
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {localRecords.runs.map((run, idx) => (
                          <div
                            key={run.id}
                            className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono font-bold text-amber-300 w-5">
                                #{idx + 1}
                              </span>
                              <div>
                                <p className="font-mono font-bold text-white tabular-nums">
                                  {run.score} điểm · {run.distanceMeters}m
                                </p>
                                <p className="text-[10px] text-sky-200/75">
                                  Combo x{run.maxCombo} ·{' '}
                                  {run.difficulty === 'easy'
                                    ? 'Dễ'
                                    : run.difficulty === 'turbo'
                                    ? 'Khó'
                                    : 'Trung Bình'}
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] text-white/60 font-mono">
                              {new Date(run.playedAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </div>
        )}

        {/* IN-GAME HUD */}
        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <>
            <div
              className="pointer-events-none absolute top-0 left-0 right-0 z-20 h-[3px] bg-white/10"
              aria-hidden="true"
            >
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-orange-500 transition-[width] duration-200"
                style={{ width: `${stageProgressPct}%` }}
              />
            </div>

            <div className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3.5 right-3.5 z-20 flex items-start justify-between gap-2 text-white">
              <div className="space-y-1 min-w-0">
                <div className="flex items-end gap-3.5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] leading-none">
                      Điểm
                    </p>
                    <p className="font-mono text-2xl sm:text-3xl font-black tabular-nums text-amber-300 [text-shadow:0_2px_10px_rgba(0,0,0,0.95)] leading-none mt-0.5">
                      {hud.score}
                    </p>
                  </div>

                  {hud.combo >= 2 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300 [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] leading-none inline-flex items-center gap-0.5">
                        <Flame className="w-3 h-3" aria-hidden="true" />
                        Combo
                      </p>
                      <p className="font-display text-xl sm:text-2xl font-black tabular-nums text-orange-300 [text-shadow:0_2px_10px_rgba(249,115,22,0.75)] leading-none mt-0.5">
                        x{hud.combo}
                      </p>
                    </div>
                  )}
                </div>

                <p className="text-[10px] sm:text-[11px] font-semibold text-sky-100 [text-shadow:0_1px_5px_rgba(0,0,0,0.95)] truncate">
                  {hud.stageName} · {goalMessage}
                </p>

                {hud.stormSec > 0 && (
                  <p className="text-xs font-mono font-bold text-amber-300 inline-flex items-center gap-1 [text-shadow:0_1px_6px_rgba(0,0,0,0.95)]">
                    <CloudLightning className="w-3.5 h-3.5" aria-hidden="true" />
                    Bão Lũ {hud.stormSec}s (×2 Điểm)
                  </p>
                )}
                {hud.dashSec > 0 && (
                  <p className="text-xs font-mono font-bold text-teal-300 inline-flex items-center gap-1 [text-shadow:0_1px_6px_rgba(0,0,0,0.95)]">
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{hud.dashSec}s</span>
                  </p>
                )}
                {hud.slowSec > 0 && (
                  <p className="text-xs font-mono font-bold text-amber-300 [text-shadow:0_1px_6px_rgba(0,0,0,0.95)]">
                    Giảm nhịp {hud.slowSec}s
                  </p>
                )}
              </div>

              <div className="text-center shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-200/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] leading-none">
                  Quãng đường · Tốc độ
                </p>
                <p className="font-mono text-lg sm:text-xl font-black tabular-nums text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.95)] leading-none mt-0.5">
                  {hud.distanceMeters}m <span className="text-xs text-teal-300">· {hud.speedKmh}km/h</span>
                </p>
              </div>

              <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        toggleFullscreen();
                      }}
                      aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-950/55 hover:bg-slate-950/80 text-white flex items-center justify-center cursor-pointer"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-4 h-4" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {onToggleSound && (
                    <button
                      type="button"
                      onClick={onToggleSound}
                      aria-label={soundEffects ? 'Tắt âm thanh' : 'Bật âm thanh'}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-950/55 hover:bg-slate-950/80 text-white flex items-center justify-center cursor-pointer"
                    >
                      {soundEffects ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-white/60" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={togglePause}
                    aria-label={phase === 'PAUSED' ? 'Tiếp tục' : 'Tạm dừng'}
                    className="min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-md"
                  >
                    {phase === 'PAUSED' ? (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Tiếp tục</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Tạm dừng</span>
                      </>
                    )}
                  </button>
                </div>

                <div
                  className="flex items-center gap-1"
                  aria-label={`Còn ${hud.lives} phao cứu sinh`}
                >
                  {Array.from({
                    length:
                      DIFFICULTY_OPTIONS.find((d) => d.id === difficulty)
                        ?.startingLives ?? 3,
                  }).map((_, i) => (
                    <LifeBuoyIcon
                      key={i}
                      active={i < hud.lives}
                      className="w-5 h-5 drop-shadow transition-transform duration-200"
                    />
                  ))}
                </div>
              </div>
            </div>

            {hud.warningText && (
              <div className="pointer-events-none absolute top-[88px] left-1/2 -translate-x-1/2 z-20 max-w-[90%] rounded-xl bg-slate-950/82 border border-amber-300/60 px-3 py-1.5 text-center text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 backdrop-blur-sm shadow-lg">
                {hud.stormSec > 0 ? (
                  <CloudLightning className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                ) : hud.activeTwist === 'night_wind' ? (
                  <Wind className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle
                    className="w-4 h-4 text-amber-300 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{hud.warningText}</span>
              </div>
            )}

          </>
        )}

        {/* PAUSED OVERLAY */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 z-20 p-3 sm:p-4 bg-[#0B0F17]/80 backdrop-blur-sm overflow-y-auto flex items-center justify-center text-white">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="my-auto w-full max-w-xs rounded-2xl bg-[#131A26] border border-slate-800 p-4 sm:p-5 text-center space-y-3 sm:space-y-4 shadow-2xl scale-[0.92] sm:scale-100"
            >
              <div>
                <p className="text-xs font-semibold text-sky-300 inline-flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  {hud.stageName} · Chặng {hud.stage}
                </p>
                <h2 className="font-display text-2xl font-black text-white mt-0.5">
                  Đang tạm dừng
                </h2>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={togglePause}
                  className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Tiếp tục chèo</span>
                </button>
                <button
                  type="button"
                  onClick={() => startBoatGame(difficulty)}
                  className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chơi lại ngay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    setMenuTab('main');
                    setPhase('TITLE_MENU');
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-white/5 hover:bg-white/15 text-sky-300 text-xs font-semibold cursor-pointer"
                >
                  Về sảnh Đua thuyền
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    onExitMenu?.();
                  }}
                  className="w-full min-h-[42px] rounded-xl text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Về Cổng Game Zì Nè</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* GAME OVER */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 p-3 sm:p-4 bg-[#0B0F17]/88 backdrop-blur-sm overflow-y-auto flex flex-col items-center justify-center text-white">
            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="my-auto w-full max-w-sm rounded-2xl bg-[#131A26] border border-slate-800 p-4 sm:p-6 text-center space-y-3 sm:space-y-4 shadow-2xl scale-[0.9] sm:scale-100"
            >
              <div className="space-y-1">
                {hud.isNewRecord ? (
                  <p className="text-xs font-extrabold text-amber-300 inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>KỶ LỤC MỚI!</span>
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-sky-300">
                    {hud.stageName} · {goalMessage}
                  </p>
                )}
                <h2 className="font-display text-2xl font-black text-rose-400">
                  Kết thúc chuyến chèo
                </h2>
                <p className="font-mono text-3xl font-black tabular-nums text-amber-300">
                  {hud.score} <span className="text-sm font-normal text-white/70">điểm</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0B0F17] border border-slate-800 p-3 text-center">
                <div>
                  <p className="font-mono text-base font-bold tabular-nums text-white">
                    {hud.distanceMeters}m
                  </p>
                  <p className="text-[10px] text-slate-400">Quãng đường</p>
                </div>
                <div>
                  <p className="font-mono text-base font-bold tabular-nums text-orange-300">
                    x{hud.maxCombo}
                  </p>
                  <p className="text-[10px] text-slate-400">Combo cao nhất</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-bold tabular-nums text-sky-300">
                    {effectiveBestScore}đ · {effectiveBestDistance}m
                  </p>
                  <p className="text-[10px] text-slate-400">Kỷ lục tốt nhất</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-bold tabular-nums text-emerald-300 inline-flex items-center justify-center gap-1">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />+{hud.coinsEarned} Xu
                  </p>
                  <p className="text-[10px] text-slate-400">Nhận vào ví Zì Nè</p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => startBoatGame(difficulty)}
                  className="w-full min-h-[48px] rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Chơi lại ngay</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('tap');
                      setMenuTab('leaderboard');
                      setPhase('TITLE_MENU');
                    }}
                    className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                  >
                    Bảng kỷ lục
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('tap');
                      onExitMenu?.();
                    }}
                    className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-sky-300 cursor-pointer"
                  >
                    Chọn game khác
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
};

export const RiverBoatGame: React.FC<RiverBoatGameProps> = (props) => (
  <LandscapeGameViewport bgClassName="bg-[#050C1C]">
    <RiverBoatGameInner {...props} />
  </LandscapeGameViewport>
);
