import {
  DAILY_QUEST_POOL,
  SHIPPER_ACHIEVEMENTS,
  SHIPPER_MISSIONS,
  SHIPPER_PAINTS,
  SHIPPER_TRIMS,
  SHIPPER_VEHICLES,
  ShipperBoosterId,
  ShipperTrimId,
  ShipperVehicleId,
  UPGRADE_TRACKS,
} from '../data/tetShipperData';
import { GameDifficulty } from '../types';

export interface ShipperRunRecord {
  id: string;
  score: number;
  ordersDelivered: number;
  distanceMeters: number;
  maxCombo: number;
  difficulty: GameDifficulty;
  missionId?: string;
  stars?: number;
  playedAt: number;
}

export interface DailyQuestProgress {
  id: string;
  title: string;
  metric: 'orders' | 'coins' | 'runs' | 'perfect';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface ShipperProgressionState {
  shipperCoins: number;
  xp: number;
  level: number;
  selectedVehicleId: ShipperVehicleId;
  ownedVehicleIds: ShipperVehicleId[];
  selectedPaintId: string;
  ownedPaintIds: string[];
  selectedTrimId: ShipperTrimId;
  ownedTrimIds: ShipperTrimId[];
  upgrades: {
    speed: number;
    armor: number;
    cargo: number;
  };
  boosters: {
    startShield: number;
    startMagnet: number;
    startTurbo: number;
  };
  armedBoosters: {
    startShield: boolean;
    startMagnet: boolean;
    startTurbo: boolean;
  };
  missionStars: Record<string, 1 | 2 | 3>;
  missionBestScores: Record<string, number>;
  stats: {
    totalRuns: number;
    totalOrdersDelivered: number;
    totalCoinsCollected: number;
    totalPerfectRuns: number;
    totalDistanceMeters: number;
    maxComboEver: number;
  };
  claimedAchievements: string[];
  daily: {
    dateKey: string;
    quests: DailyQuestProgress[];
  };
  bestScore: number;
  bestOrders: number;
  runs: ShipperRunRecord[];
}

const LEGACY_STORAGE_KEY = 'zine_tet_shipper_v1';
const PROGRESSION_STORAGE_KEY = 'zine_tet_shipper_v2';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function xpForNextLevel(level: number): number {
  return Math.round(140 + (level - 1) * 90 + Math.pow(level - 1, 1.35) * 35);
}

function buildDailyQuestsForDate(dateKey: string): DailyQuestProgress[] {
  // Deterministic 3 daily quests per calendar date
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const picked: DailyQuestProgress[] = [];
  const pool = [...DAILY_QUEST_POOL];
  for (let i = 0; i < 3 && pool.length > 0; i += 1) {
    const idx = (hash + i * 7) % pool.length;
    const tpl = pool.splice(idx, 1)[0];
    picked.push({
      id: tpl.id,
      title: tpl.title,
      metric: tpl.metric,
      target: tpl.target,
      progress: 0,
      rewardCoins: tpl.rewardCoins,
      rewardXp: tpl.rewardXp,
      claimed: false,
    });
  }
  return picked;
}

export function createInitialProgressionState(): ShipperProgressionState {
  const today = getLocalDateKey();
  return {
    shipperCoins: 180,
    xp: 0,
    level: 1,
    selectedVehicleId: 'scooter_classic',
    ownedVehicleIds: ['scooter_classic'],
    selectedPaintId: 'crimson_tet',
    ownedPaintIds: ['crimson_tet'],
    selectedTrimId: 'none',
    ownedTrimIds: ['none'],
    upgrades: {
      speed: 1,
      armor: 1,
      cargo: 1,
    },
    boosters: {
      startShield: 1,
      startMagnet: 1,
      startTurbo: 0,
    },
    armedBoosters: {
      startShield: false,
      startMagnet: false,
      startTurbo: false,
    },
    missionStars: {},
    missionBestScores: {},
    stats: {
      totalRuns: 0,
      totalOrdersDelivered: 0,
      totalCoinsCollected: 0,
      totalPerfectRuns: 0,
      totalDistanceMeters: 0,
      maxComboEver: 0,
    },
    claimedAchievements: [],
    daily: {
      dateKey: today,
      quests: buildDailyQuestsForDate(today),
    },
    bestScore: 0,
    bestOrders: 0,
    runs: [],
  };
}

export function saveShipperProgression(state: ShipperProgressionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadShipperProgression(): ShipperProgressionState {
  const fallback = createInitialProgressionState();
  if (typeof window === 'undefined') return fallback;

  try {
    const rawV2 = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (rawV2) {
      const p = JSON.parse(rawV2) as Partial<ShipperProgressionState>;
      const today = getLocalDateKey();
      const sameDay = p.daily?.dateKey === today && Array.isArray(p.daily.quests);
      const merged: ShipperProgressionState = {
        ...fallback,
        ...p,
        shipperCoins: typeof p.shipperCoins === 'number' ? Math.max(0, p.shipperCoins) : fallback.shipperCoins,
        xp: typeof p.xp === 'number' ? Math.max(0, p.xp) : 0,
        level: typeof p.level === 'number' ? Math.max(1, p.level) : 1,
        ownedVehicleIds:
          Array.isArray(p.ownedVehicleIds) && p.ownedVehicleIds.length > 0
            ? (Array.from(new Set(['scooter_classic', ...p.ownedVehicleIds])) as ShipperVehicleId[])
            : ['scooter_classic'],
        ownedPaintIds:
          Array.isArray(p.ownedPaintIds) && p.ownedPaintIds.length > 0
            ? Array.from(new Set(['crimson_tet', ...p.ownedPaintIds]))
            : ['crimson_tet'],
        ownedTrimIds:
          Array.isArray(p.ownedTrimIds) && p.ownedTrimIds.length > 0
            ? (Array.from(new Set(['none', ...p.ownedTrimIds])) as ShipperTrimId[])
            : ['none'],
        upgrades: {
          speed: Math.min(5, Math.max(1, p.upgrades?.speed ?? 1)),
          armor: Math.min(5, Math.max(1, p.upgrades?.armor ?? 1)),
          cargo: Math.min(5, Math.max(1, p.upgrades?.cargo ?? 1)),
        },
        boosters: {
          startShield: Math.max(0, p.boosters?.startShield ?? 0),
          startMagnet: Math.max(0, p.boosters?.startMagnet ?? 0),
          startTurbo: Math.max(0, p.boosters?.startTurbo ?? 0),
        },
        armedBoosters: {
          startShield: Boolean(p.armedBoosters?.startShield),
          startMagnet: Boolean(p.armedBoosters?.startMagnet),
          startTurbo: Boolean(p.armedBoosters?.startTurbo),
        },
        missionStars: p.missionStars ?? {},
        missionBestScores: p.missionBestScores ?? {},
        stats: {
          ...fallback.stats,
          ...(p.stats ?? {}),
        },
        claimedAchievements: Array.isArray(p.claimedAchievements) ? p.claimedAchievements : [],
        daily: sameDay
          ? { dateKey: today, quests: p.daily!.quests }
          : { dateKey: today, quests: buildDailyQuestsForDate(today) },
        bestScore: typeof p.bestScore === 'number' ? Math.max(0, p.bestScore) : 0,
        bestOrders: typeof p.bestOrders === 'number' ? Math.max(0, p.bestOrders) : 0,
        runs: Array.isArray(p.runs) ? p.runs.slice(0, 12) : [],
      };
      return merged;
    }

    // Migrate legacy v1 records seamlessly
    const rawV1 = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as {
        bestScore?: number;
        bestOrders?: number;
        runs?: ShipperRunRecord[];
      };
      const migrated: ShipperProgressionState = {
        ...fallback,
        bestScore: typeof legacy.bestScore === 'number' ? Math.max(0, legacy.bestScore) : 0,
        bestOrders: typeof legacy.bestOrders === 'number' ? Math.max(0, legacy.bestOrders) : 0,
        runs: Array.isArray(legacy.runs) ? legacy.runs.slice(0, 12) : [],
      };
      saveShipperProgression(migrated);
      return migrated;
    }
  } catch {
    // Ignore invalid storage
  }
  return fallback;
}

export function applyXpGain(
  curLevel: number,
  curXp: number,
  gainedXp: number
): { level: number; xp: number; leveledUpBy: number } {
  let level = Math.max(1, curLevel);
  let xp = Math.max(0, curXp + Math.max(0, gainedXp));
  let leveledUpBy = 0;

  while (xp >= xpForNextLevel(level) && level < 99) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUpBy += 1;
  }
  return { level, xp, leveledUpBy };
}

export function getTotalStarsEarned(state: ShipperProgressionState): number {
  return Object.values(state.missionStars).reduce((acc, s) => acc + s, 0);
}

export function isMissionUnlocked(
  state: ShipperProgressionState,
  missionOrderIndex: number
): boolean {
  if (missionOrderIndex <= 2) return true; // First 2 missions open immediately
  const prevMission = SHIPPER_MISSIONS.find((m) => m.orderIndex === missionOrderIndex - 1);
  if (!prevMission) return true;
  return (state.missionStars[prevMission.id] ?? 0) >= 1;
}

export function getEffectiveVehicleStats(state: ShipperProgressionState) {
  const vehicle =
    SHIPPER_VEHICLES.find((v) => v.id === state.selectedVehicleId) ?? SHIPPER_VEHICLES[0];
  const paint =
    SHIPPER_PAINTS.find((p) => p.id === state.selectedPaintId) ?? SHIPPER_PAINTS[0];
  const trim =
    SHIPPER_TRIMS.find((t) => t.id === state.selectedTrimId) ?? SHIPPER_TRIMS[0];

  const speedMult = 1 + (state.upgrades.speed - 1) * 0.065 + vehicle.speedBonus;
  const maxLivesBonus = Math.floor((state.upgrades.armor - 1) / 2) + vehicle.bonusArmor;
  const invulnBonusMs = (state.upgrades.armor - 1) * 220;
  const maxCargo = 2 + (state.upgrades.cargo - 1) + vehicle.bonusCargo;
  const coinMultiplier = 1 + vehicle.coinBonusPct / 100;
  const turboBonusMs = vehicle.turboBonusMs;

  return {
    vehicle,
    paint,
    trim,
    speedMult,
    maxLivesBonus,
    invulnBonusMs,
    maxCargo,
    coinMultiplier,
    turboBonusMs,
  };
}

export function getAchievementStatValue(
  state: ShipperProgressionState,
  key: (typeof SHIPPER_ACHIEVEMENTS)[number]['statKey']
): number {
  switch (key) {
    case 'totalOrdersDelivered':
      return state.stats.totalOrdersDelivered;
    case 'totalCoinsCollected':
      return state.stats.totalCoinsCollected;
    case 'totalPerfectRuns':
      return state.stats.totalPerfectRuns;
    case 'totalRuns':
      return state.stats.totalRuns;
    case 'maxComboEver':
      return state.stats.maxComboEver;
    case 'totalStars':
      return getTotalStarsEarned(state);
    case 'vehiclesOwnedCount':
      return state.ownedVehicleIds.length;
    default:
      return 0;
  }
}

export function getUpgradeCost(
  trackId: 'speed' | 'armor' | 'cargo',
  currentLevel: number
): number | null {
  const track = UPGRADE_TRACKS.find((t) => t.id === trackId);
  if (!track || currentLevel >= track.maxLevel) return null;
  return track.costs[currentLevel] ?? null;
}

export function refreshDailyIfNeeded(
  state: ShipperProgressionState
): ShipperProgressionState {
  const today = getLocalDateKey();
  if (state.daily.dateKey === today) return state;
  const next: ShipperProgressionState = {
    ...state,
    daily: {
      dateKey: today,
      quests: buildDailyQuestsForDate(today),
    },
  };
  saveShipperProgression(next);
  return next;
}

export function consumeArmedBoosters(
  state: ShipperProgressionState
): {
  nextState: ShipperProgressionState;
  active: Record<ShipperBoosterId, boolean>;
} {
  const active: Record<ShipperBoosterId, boolean> = {
    startShield: state.armedBoosters.startShield && state.boosters.startShield > 0,
    startMagnet: state.armedBoosters.startMagnet && state.boosters.startMagnet > 0,
    startTurbo: state.armedBoosters.startTurbo && state.boosters.startTurbo > 0,
  };
  const nextState: ShipperProgressionState = {
    ...state,
    boosters: {
      startShield: active.startShield ? state.boosters.startShield - 1 : state.boosters.startShield,
      startMagnet: active.startMagnet ? state.boosters.startMagnet - 1 : state.boosters.startMagnet,
      startTurbo: active.startTurbo ? state.boosters.startTurbo - 1 : state.boosters.startTurbo,
    },
    armedBoosters: {
      startShield: false,
      startMagnet: false,
      startTurbo: false,
    },
  };
  saveShipperProgression(nextState);
  return { nextState, active };
}
