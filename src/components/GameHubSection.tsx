import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Gamepad2,
  Heart,
  Lock,
  Play,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import { CatalogGame } from '../data/gameCatalog';
import { useLanguage } from '../i18n/translations';
import {
  GAME_UNLOCK_COST_COINS,
  isGameUnlocked,
} from '../services/hubService';
import { GameStats, HubCategory, PortalGameId } from '../types';

const HUB_CATEGORIES: HubCategory[] = ['Tất cả', 'Simulator', 'Horror', 'Giải trí', 'Chơi nhanh'];

function mapGameToHubCategory(game: CatalogGame): HubCategory {
  if (game.playableId === 'boat' || game.genre === 'Đua tốc độ' || game.genre === 'Mô phỏng') {
    return 'Simulator';
  }
  if (game.playableId === 'luckywheel') {
    return 'Chơi nhanh';
  }
  return 'Giải trí';
}

interface GameHubSectionProps {
  games: CatalogGame[];
  statsById: Record<string, GameStats>;
  favorites: string[];
  unlockedGames: string[] | undefined;
  coins: number;
  isAdmin: boolean;
  standalone?: boolean;
  onBack?: () => void;
  onToggleFavorite: (gameId: string) => void;
  onPlayGame: (playableId: PortalGameId) => void;
  onUnlockGame: (playableId: PortalGameId) => boolean;
}

export const GameHubSection: React.FC<GameHubSectionProps> = ({
  games,
  statsById,
  favorites,
  unlockedGames,
  coins,
  isAdmin,
  standalone = false,
  onBack,
  onToggleFavorite,
  onPlayGame,
  onUnlockGame,
}) => {
  const { lang, t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<HubCategory>('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');
  const [unlockModalGame, setUnlockModalGame] = useState<CatalogGame | null>(null);
  const [unlockFeedback, setUnlockFeedback] = useState<string | null>(null);

  const visibleGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      if (g.hidden) return false;
      const cat = mapGameToHubCategory(g);
      if (selectedCategory !== 'Tất cả' && cat !== selectedCategory) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.shortDescription.toLowerCase().includes(q) ||
        g.publisher.toLowerCase().includes(q)
      );
    });
  }, [games, searchQuery, selectedCategory]);

  const categoryLabel = (cat: HubCategory) => {
    if (lang !== 'en') return cat;
    switch (cat) {
      case 'Tất cả':
        return 'All';
      case 'Giải trí':
        return 'Casual';
      case 'Chơi nhanh':
        return 'Quick Play';
      default:
        return cat;
    }
  };

  const handleConfirmUnlock = () => {
    if (!unlockModalGame?.playableId) return;
    const ok = onUnlockGame(unlockModalGame.playableId);
    if (ok) {
      const pid = unlockModalGame.playableId;
      setUnlockModalGame(null);
      setUnlockFeedback(null);
      onPlayGame(pid);
    } else {
      setUnlockFeedback(t.common.notEnoughCoins);
    }
  };

  return (
    <section
      className={standalone ? 'max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6' : 'space-y-5'}
      aria-labelledby="game-hub-heading"
    >
      {standalone && onBack && (
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:border-[#0B63F6] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.common.backHome}</span>
        </button>
      )}

      {/* Header & Search */}
      <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-[0_8px_30px_rgba(11,99,246,0.06)] space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
              <Gamepad2 className="w-4 h-4" aria-hidden="true" />
              <span>Zì Nè Editorial</span>
            </div>
            <h2
              id="game-hub-heading"
              className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white"
            >
              {t.hub.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t.hub.subtitle}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.hub.searchPlaceholder}
              aria-label={t.hub.searchPlaceholder}
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B63F6]"
            />
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {HUB_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#0B63F6] text-white shadow-[0_4px_14px_rgba(11,99,246,0.28)]'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {categoryLabel(cat)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Game Grid */}
      {visibleGames.length === 0 ? (
        <div className="rounded-3xl bg-white/90 dark:bg-slate-900/80 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
          <Gamepad2 className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {t.hub.emptyCategory}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.hub.emptyHint}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleGames.map((game) => {
            const unlocked = isGameUnlocked(game.playableId, unlockedGames, isAdmin);
            const isFav = favorites.includes(game.id);
            const plays = statsById[game.id]?.plays ?? 0;
            const cat = mapGameToHubCategory(game);

            return (
              <article
                key={game.id}
                className="group rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-[0_14px_34px_rgba(11,99,246,0.12)] hover:border-[#0B63F6]/50 transition-all flex flex-col"
              >
                <div className="relative h-48 overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={game.coverSrc}
                    alt={game.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-white/92 backdrop-blur text-slate-900 text-[11px] font-extrabold">
                      {categoryLabel(cat)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(game.id)}
                      aria-label={isFav ? 'Bỏ yêu thích' : 'Yêu thích'}
                      className={`w-9 h-9 rounded-xl backdrop-blur flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                        isFav
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/85 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold">
                    <span className="tabular-nums">
                      {plays.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} {t.hub.playsLabel}
                    </span>
                    {!unlocked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 text-amber-300 font-bold">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>{GAME_UNLOCK_COST_COINS.toLocaleString('vi-VN')} Xu</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                      {game.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {game.shortDescription}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-400">
                      {t.hub.developerLabel} {game.publisher}
                    </p>
                  </div>

                  {game.playableId && unlocked ? (
                    <button
                      type="button"
                      onClick={() => onPlayGame(game.playableId!)}
                      className="w-full min-h-[42px] rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>{t.common.playNow}</span>
                    </button>
                  ) : game.playableId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUnlockModalGame(game);
                        setUnlockFeedback(null);
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Unlock className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {t.common.unlockFor}{' '}
                        {GAME_UNLOCK_COST_COINS.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}{' '}
                        {t.common.coins}
                      </span>
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Unlock Confirmation Modal */}
      {unlockModalGame && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-modal-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="unlock-modal-title"
                  className="font-display text-lg font-extrabold text-slate-900 dark:text-white"
                >
                  {t.hub.unlockTitle}: {unlockModalGame.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t.hub.unlockDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnlockModalGame(null)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'en' ? 'Your balance' : 'Số dư hiện tại'}
              </span>
              <span className="font-mono font-black text-[#0B63F6] dark:text-sky-400 inline-flex items-center gap-1 tabular-nums">
                <Coins className="w-4 h-4 text-amber-500" aria-hidden="true" />
                {coins.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} {t.common.coins}
              </span>
            </div>

            {unlockFeedback && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{unlockFeedback}</p>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.hub.unlockFreeNote}
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setUnlockModalGame(null)}
                className="flex-1 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmUnlock}
                disabled={coins < GAME_UNLOCK_COST_COINS}
                className="flex-1 min-h-[42px] rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Unlock className="w-4 h-4" aria-hidden="true" />
                <span>{GAME_UNLOCK_COST_COINS.toLocaleString('vi-VN')} Xu</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
