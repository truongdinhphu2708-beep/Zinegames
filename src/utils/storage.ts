import { createEmptyMinigameState } from '../data/initialData';
import {
  MinigameAppState,
  OnboardingPreferences,
  OnboardingUserGroup,
  WheelPlayerStats,
  WheelSpinHistoryItem,
} from '../types';
import { formatAtHandle } from './handleUtils';

const DB_NAME = 'zine_minigame_db';
const STORE_NAME = 'player_state';

const VALID_USER_GROUPS: readonly OnboardingUserGroup[] = [
  'casual_gamer',
  'tet_lover',
  'speedrunner',
  'explorer',
  'creator',
];

function sanitizeStringArray(raw: unknown, maxItems = 8, maxLen = 60): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim().slice(0, maxLen);
    if (trimmed && !out.includes(trimmed)) {
      out.push(trimmed);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export function sanitizeOnboardingPreferences(
  raw: unknown
): OnboardingPreferences | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const userGroup = VALID_USER_GROUPS.includes(obj.userGroup as OnboardingUserGroup)
    ? (obj.userGroup as OnboardingUserGroup)
    : 'tet_lover';

  return {
    completed: Boolean(obj.completed),
    skipped: Boolean(obj.skipped),
    completedAtMs:
      typeof obj.completedAtMs === 'number' &&
      Number.isFinite(obj.completedAtMs) &&
      obj.completedAtMs > 0
        ? Math.floor(obj.completedAtMs)
        : undefined,
    referralSources: sanitizeStringArray(obj.referralSources, 8, 60),
    purposes: sanitizeStringArray(obj.purposes, 8, 60),
    interestedFeatures: sanitizeStringArray(obj.interestedFeatures, 8, 60),
    preferredTheme: obj.preferredTheme === 'light' ? 'light' : 'dark',
    userGroup,
  };
}

function getCurrentVnWeekKey(): string {
  const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const year = vn.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const dayOfYear = Math.floor((vn.getTime() - startOfYear) / 86_400_000);
  const week = Math.floor(dayOfYear / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function sanitizeWheelStats(raw: unknown): WheelPlayerStats | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const clamp = (v: unknown, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;

  const historyRaw = Array.isArray(obj.history) ? obj.history : [];
  const history: WheelSpinHistoryItem[] = historyRaw
    .slice(0, 20)
    .map((entry): WheelSpinHistoryItem | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const tier =
        item.tier === 'uncommon' || item.tier === 'rare' || item.tier === 'jackpot'
          ? item.tier
          : 'common';
      return {
        id: typeof item.id === 'string' ? item.id.slice(0, 48) : `spin_${Date.now()}`,
        label: typeof item.label === 'string' ? item.label.slice(0, 60) : 'Lì xì',
        coinsWon: clamp(item.coinsWon, 100000),
        coinsSpent: clamp(item.coinsSpent, 10000),
        envelopeId: typeof item.envelopeId === 'string' ? item.envelopeId.slice(0, 24) : 'env_phuc',
        timestampMs: clamp(item.timestampMs, Number.MAX_SAFE_INTEGER),
        tier,
      };
    })
    .filter((item): item is WheelSpinHistoryItem => item !== null);

  return {
    totalSpins: clamp(obj.totalSpins, 1000000),
    weeklyCoins: clamp(obj.weeklyCoins, 100000000),
    weekKey:
      typeof obj.weekKey === 'string' && obj.weekKey.trim()
        ? obj.weekKey.trim().slice(0, 16)
        : getCurrentVnWeekKey(),
    questsCompleted: clamp(obj.questsCompleted, 10000),
    bigWins: clamp(obj.bigWins, 100000),
    unlockedEnvelopes: sanitizeStringArray(obj.unlockedEnvelopes, 20, 32),
    unlockedBadges: sanitizeStringArray(obj.unlockedBadges, 20, 32),
    claimedWheelMissions: sanitizeStringArray(obj.claimedWheelMissions, 30, 40),
    equippedTitle:
      typeof obj.equippedTitle === 'string' ? obj.equippedTitle.trim().slice(0, 60) : '',
    dailySpinDay:
      typeof obj.dailySpinDay === 'string' ? obj.dailySpinDay.trim().slice(0, 16) : '',
    dailySpinCount: clamp(obj.dailySpinCount, 1000),
    history,
  };
}

function getRecordKey(uid?: string): string {
  return uid ? `player_${uid}` : 'guest_default';
}

function getLocalFallbackKey(uid?: string): string {
  return uid ? `zine_game_v1_${uid}` : 'zine_game_v1_guest';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function normalizePlayerState(
  parsed: Partial<MinigameAppState>,
  defaultDisplayName?: string,
  email?: string | null
): MinigameAppState {
  const emptyBase = createEmptyMinigameState(defaultDisplayName, email);
  const rawName = parsed.profile?.name ?? emptyBase.profile.name;
  return {
    ...emptyBase,
    ...parsed,
    installed: Boolean(parsed.installed),
    profile: {
      ...emptyBase.profile,
      ...(parsed.profile ?? {}),
      name: formatAtHandle(rawName, email),
      nameChangedAt:
        typeof parsed.profile?.nameChangedAt === 'number' &&
        Number.isFinite(parsed.profile.nameChangedAt) &&
        parsed.profile.nameChangedAt > 0
          ? Math.floor(parsed.profile.nameChangedAt)
          : undefined,
    },
    settings: {
      theme: parsed.settings?.theme === 'light' ? 'light' : 'dark',
      soundEffects:
        typeof parsed.settings?.soundEffects === 'boolean'
          ? parsed.settings.soundEffects
          : emptyBase.settings.soundEffects,
      bgmEnabled:
        typeof parsed.settings?.bgmEnabled === 'boolean'
          ? parsed.settings.bgmEnabled
          : emptyBase.settings.bgmEnabled,
    },
    coins:
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : emptyBase.coins,
    truckItems:
      typeof parsed.truckItems === 'number' && Number.isFinite(parsed.truckItems)
        ? Math.max(0, Math.min(999, Math.floor(parsed.truckItems)))
        : 0,
    banhTrangItems:
      typeof parsed.banhTrangItems === 'number' && Number.isFinite(parsed.banhTrangItems)
        ? Math.max(0, Math.min(999, Math.floor(parsed.banhTrangItems)))
        : 0,
    bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
    gamesPlayed:
      typeof parsed.gamesPlayed === 'number' ? Math.max(0, Math.floor(parsed.gamesPlayed)) : 0,
    totalStars:
      typeof parsed.totalStars === 'number' ? Math.max(0, Math.floor(parsed.totalStars)) : 0,
    scores: Array.isArray(parsed.scores) ? parsed.scores : [],
    onboarding: sanitizeOnboardingPreferences(parsed.onboarding),
    trialPlusExpiresAtMs:
      typeof parsed.trialPlusExpiresAtMs === 'number' && Number.isFinite(parsed.trialPlusExpiresAtMs)
        ? Math.max(0, Math.floor(parsed.trialPlusExpiresAtMs))
        : undefined,
    termsAcceptedVersion:
      typeof parsed.termsAcceptedVersion === 'string'
        ? parsed.termsAcceptedVersion.slice(0, 24)
        : undefined,
    termsAcceptedAtMs:
      typeof parsed.termsAcceptedAtMs === 'number' && Number.isFinite(parsed.termsAcceptedAtMs)
        ? Math.max(0, Math.floor(parsed.termsAcceptedAtMs))
        : undefined,
    wheelStats: sanitizeWheelStats(parsed.wheelStats),
  };
}

export async function loadPlayerState(
  uid?: string,
  defaultDisplayName?: string,
  email?: string | null
): Promise<MinigameAppState> {
  const recordKey = getRecordKey(uid);
  const fallbackKey = getLocalFallbackKey(uid);

  try {
    const db = await openDatabase();
    const stored = await new Promise<MinigameAppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(recordKey);
      req.onsuccess = () => resolve(req.result as MinigameAppState | undefined);
      req.onerror = () => reject(req.error);
    });

    if (stored) {
      return normalizePlayerState(stored, defaultDisplayName, email);
    }
  } catch {
    try {
      const raw = window.localStorage.getItem(fallbackKey);
      if (raw) {
        return normalizePlayerState(
          JSON.parse(raw) as Partial<MinigameAppState>,
          defaultDisplayName,
          email
        );
      }
    } catch {
      // Ignore
    }
  }
  return createEmptyMinigameState(defaultDisplayName, email);
}

export async function savePlayerState(
  state: MinigameAppState,
  uid?: string
): Promise<void> {
  const recordKey = getRecordKey(uid);
  const fallbackKey = getLocalFallbackKey(uid);

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, recordKey);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      window.localStorage.setItem(fallbackKey, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }
}

export function compressImageFile(file: File, maxSize = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Không đọc được ảnh'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/webp', 0.84));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.onerror = () => reject(new Error('Lỗi tải ảnh'));
    reader.readAsDataURL(file);
  });
}
