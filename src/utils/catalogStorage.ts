import { GameUserReview } from '../data/gameCatalog';

export interface ViewedGameEntry {
  gameId: string;
  viewedAt: number;
}

interface CatalogUserStorage {
  favorites: string[];
  history: ViewedGameEntry[];
  reviewsByGame: Record<string, GameUserReview[]>;
}

const STORAGE_KEY = 'zine_catalog_prefs_v1';

const EMPTY_DATA: CatalogUserStorage = {
  favorites: [],
  history: [],
  reviewsByGame: {},
};

export function loadCatalogUserStorage(): CatalogUserStorage {
  if (typeof window === 'undefined') return EMPTY_DATA;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw) as Partial<CatalogUserStorage>;
    return {
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites.filter((id): id is string => typeof id === 'string')
        : [],
      history: Array.isArray(parsed.history)
        ? parsed.history
            .filter(
              (item): item is ViewedGameEntry =>
                Boolean(item) &&
                typeof item.gameId === 'string' &&
                typeof item.viewedAt === 'number'
            )
            .slice(0, 20)
        : [],
      reviewsByGame:
        parsed.reviewsByGame && typeof parsed.reviewsByGame === 'object'
          ? parsed.reviewsByGame
          : {},
    };
  } catch {
    return EMPTY_DATA;
  }
}

export function saveCatalogUserStorage(data: CatalogUserStorage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatRelativeVietnameseTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Vừa xem';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} ngày trước`;
}
