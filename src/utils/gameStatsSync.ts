import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameStats } from '../types';
import { sanitizeSlugId } from './handleUtils';

const STATS_CACHE_KEY = 'zine_game_stats_cache_v1';

export function loadCachedGameStats(): Record<string, GameStats> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STATS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, GameStats>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCachedGameStats(map: Record<string, GameStats>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeGameHotScore(stats?: Partial<GameStats> | null): number {
  if (!stats) return 0;
  const views = Math.max(0, stats.views ?? 0);
  const likes = Math.max(0, stats.likes ?? 0);
  const plays = Math.max(0, stats.plays ?? 0);
  return views * 1 + likes * 3 + plays * 5;
}

export function subscribeGameStats(
  onChange: (statsMap: Record<string, GameStats>) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'gameStats';
  const q = query(collection(db, path), where('views', '>=', 0), limit(100));
  const unsubscribe = onSnapshot(
    q,
    (snap) => {
      const next: Record<string, GameStats> = {};
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        next[d.id] = {
          gameId: d.id,
          views: typeof raw.views === 'number' && raw.views >= 0 ? Math.floor(raw.views) : 0,
          likes: typeof raw.likes === 'number' && raw.likes >= 0 ? Math.floor(raw.likes) : 0,
          plays: typeof raw.plays === 'number' && raw.plays >= 0 ? Math.floor(raw.plays) : 0,
          updatedAtMs: Date.now(),
        };
      });
      saveCachedGameStats(next);
      onChange(next);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Fallback silently on offline state
      }
    }
  );
  return unsubscribe;
}

export async function recordGameStatDelta(
  gameId: string,
  delta: { views?: 1; likes?: 1 | -1; plays?: 1 }
): Promise<GameStats | null> {
  const safeId = sanitizeSlugId(gameId);
  if (!safeId) return null;
  const path = `gameStats/${safeId}`;
  const ref = doc(db, 'gameStats', safeId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const vDelta = delta.views === 1 ? 1 : 0;
      const pDelta = delta.plays === 1 ? 1 : 0;
      const lDelta = delta.likes === 1 ? 1 : delta.likes === -1 ? -1 : 0;

      if (!snap.exists()) {
        const nextViews = Math.min(1, Math.max(0, vDelta));
        const nextLikes = Math.min(1, Math.max(0, lDelta));
        const nextPlays = Math.min(1, Math.max(0, pDelta));
        tx.set(ref, {
          gameId: safeId,
          views: nextViews,
          likes: nextLikes,
          plays: nextPlays,
          updatedAt: serverTimestamp(),
        });
        return {
          gameId: safeId,
          views: nextViews,
          likes: nextLikes,
          plays: nextPlays,
          updatedAtMs: Date.now(),
        };
      }

      const raw = snap.data() as Record<string, unknown>;
      const prevViews = typeof raw.views === 'number' && raw.views >= 0 ? Math.floor(raw.views) : 0;
      const prevLikes = typeof raw.likes === 'number' && raw.likes >= 0 ? Math.floor(raw.likes) : 0;
      const prevPlays = typeof raw.plays === 'number' && raw.plays >= 0 ? Math.floor(raw.plays) : 0;

      const nextViews = Math.min(100_000_000, prevViews + vDelta);
      const nextLikes = Math.min(100_000_000, Math.max(0, prevLikes + lDelta));
      const nextPlays = Math.min(100_000_000, prevPlays + pDelta);

      tx.update(ref, {
        views: nextViews,
        likes: nextLikes,
        plays: nextPlays,
        updatedAt: serverTimestamp(),
      });

      return {
        gameId: safeId,
        views: nextViews,
        likes: nextLikes,
        plays: nextPlays,
        updatedAtMs: Date.now(),
      };
    });
    return result;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Ignore offline/network failures for background counters
    }
    return null;
  }
}
