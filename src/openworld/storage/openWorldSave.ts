import { DEFAULT_SETTINGS } from '../data/cityConfig';
import { OpenWorldSaveData } from '../types';

const SAVE_KEY = 'zine_openworld_save_v1';

export function createDefaultSave(): OpenWorldSaveData {
  return {
    version: 1,
    cash: 500000,
    xp: 0,
    health: 100,
    activeOutfitId: 'street_classic',
    ownedOutfits: ['street_classic'],
    ownedAssets: ['home_apartment'],
    completedMissions: [],
    visitedLandmarks: [],
    timeOfDayHours: 10.5, // Bright sunny daylight on first launch
    weather: 'clear',
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadOpenWorldSave(): OpenWorldSaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<OpenWorldSaveData>;
    const base = createDefaultSave();
    return {
      ...base,
      ...parsed,
      ownedOutfits: Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length > 0
        ? Array.from(new Set(['street_classic', ...parsed.ownedOutfits]))
        : base.ownedOutfits,
      ownedAssets: Array.isArray(parsed.ownedAssets) && parsed.ownedAssets.length > 0
        ? Array.from(new Set(['home_apartment', ...parsed.ownedAssets]))
        : base.ownedAssets,
      completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
      visitedLandmarks: Array.isArray(parsed.visitedLandmarks) ? parsed.visitedLandmarks : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultSave();
  }
}

export function hasOpenWorldSave(): boolean {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function saveOpenWorldSave(data: OpenWorldSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function resetOpenWorldSave(): OpenWorldSaveData {
  const fresh = createDefaultSave();
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  return fresh;
}
