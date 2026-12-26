import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Crown, Globe, Lock, Medal, RefreshCw, Trophy } from 'lucide-react';
import { AvatarPresetId, LeaderboardEntry, MemberBadge } from '../types';
import {
  fetchPublicMemberBadges,
  isBadgePlusActive,
  isPlayerTrialPlusActive,
} from '../services/hubService';
import { fetchLeaderboardTop, subscribeLeaderboardTop } from '../utils/firestoreSync';
import { getHandleInitials } from '../utils/handleUtils';
import { playUiSound } from '../utils/soundEffects';
import { GoogleGIcon } from './GoogleGIcon';
import { UserHandleBadge } from './UserHandleBadge';

const AVATAR_PRESET_STYLES: Record<AvatarPresetId, string> = {
  crimson: 'bg-red-600 text-white',
  amber: 'bg-amber-500 text-slate-950',
  emerald: 'bg-emerald-600 text-white',
  indigo: 'bg-indigo-600 text-white',
  slate: 'bg-slate-600 text-white',
};

interface GlobalLeaderboardProps {
  currentUserUid?: string | null;
  refreshSignal?: number;
  variant?: 'portal' | 'overlay';
  onGoogleSignIn?: () => void;
  authBusy?: boolean;
  maxEntries?: number;
  memberBadgesByUid?: Record<string, MemberBadge>;
  trialPlusExpiresAtMs?: number;
}

export const GlobalLeaderboard: React.FC<GlobalLeaderboardProps> = ({
  currentUserUid = null,
  refreshSignal = 0,
  variant = 'portal',
  onGoogleSignIn,
  authBusy = false,
  maxEntries = 25,
  memberBadgesByUid,
  trialPlusExpiresAtMs = 0,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'dsplus'>('all');
  const [fetchedBadgesByUid, setFetchedBadgesByUid] = useState<Record<string, MemberBadge>>({});

  useEffect(() => {
    if (memberBadgesByUid) return;
    let active = true;
    void fetchPublicMemberBadges()
      .then((list) => {
        if (!active) return;
        const map: Record<string, MemberBadge> = {};
        list.forEach((b) => {
          map[b.ownerId] = b;
        });
        setFetchedBadgesByUid(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [memberBadgesByUid]);

  const effectiveBadgesByUid = memberBadgesByUid ?? fetchedBadgesByUid;

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchLeaderboardTop(maxEntries);
      setEntries(list);
    } catch {
      setError('Không thể tải bảng xếp hạng toàn cầu lúc này.');
    } finally {
      setLoading(false);
    }
  }, [maxEntries]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsubscribe = subscribeLeaderboardTop(
      maxEntries,
      (list) => {
        setEntries(list);
        setLoading(false);
        setError(null);
      },
      () => {
        loadLeaderboard();
      }
    );
    return () => {
      unsubscribe();
    };
  }, [maxEntries, refreshSignal, loadLeaderboard]);

  const isOverlay = variant === 'overlay';
  const isEntryPlus = useCallback(
    (entry: LeaderboardEntry) =>
      isBadgePlusActive(effectiveBadgesByUid[entry.uid]) ||
      Boolean(currentUserUid && entry.uid === currentUserUid && isPlayerTrialPlusActive(trialPlusExpiresAtMs)),
    [effectiveBadgesByUid, currentUserUid, trialPlusExpiresAtMs]
  );

  const displayedEntries = useMemo(
    () => (filterMode === 'dsplus' ? entries.filter(isEntryPlus) : entries),
    [entries, filterMode, isEntryPlus]
  );

  const topThree = displayedEntries.slice(0, 3);
  const restEntries = displayedEntries.slice(3);

  const currentRankIndex = currentUserUid
    ? displayedEntries.findIndex((item) => item.uid === currentUserUid)
    : -1;

  return (
    <div
      className={
        isOverlay
          ? 'space-y-3 text-white'
          : 'rounded-2xl bg-white dark:bg-[#24183C] border border-slate-200 dark:border-white/10 p-4 sm:p-5 space-y-4 shadow-sm'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Globe
              className={`w-5 h-5 shrink-0 ${
                isOverlay ? 'text-amber-300' : 'text-red-600 dark:text-amber-400'
              }`}
              aria-hidden="true"
            />
            <h2
              className={`font-display text-base sm:text-xl font-extrabold tracking-tight truncate ${
                isOverlay ? 'text-amber-300' : 'text-slate-900 dark:text-white'
              }`}
            >
              Bảng xếp hạng toàn cầu
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                isOverlay
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 badge-pulse-live" />
              <span>Cập nhật liên tục</span>
            </span>
          </div>
          {!isOverlay && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Top {maxEntries} cao thủ Zì Nè
              {currentRankIndex >= 0
                ? ` · Hạng của bạn: #${currentRankIndex + 1}`
                : ''}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            playUiSound('tap');
            loadLeaderboard();
          }}
          disabled={loading}
          aria-label="Làm mới bảng xếp hạng toàn cầu"
          className={`btn-portal btn-icon-nudge min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 ${
            isOverlay
              ? 'bg-white/10 hover:bg-white/20 text-white'
              : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
          }`}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 btn-icon ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline whitespace-nowrap">Làm mới</span>
        </button>
      </div>

      {/* Filter: All vs DSPLUS */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterMode('all')}
          className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            filterMode === 'all'
              ? isOverlay
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
              : isOverlay
                ? 'bg-white/10 text-white/80 hover:bg-white/15'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          Tất cả ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterMode('dsplus')}
          className={`min-h-[34px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            filterMode === 'dsplus'
              ? 'bg-[#0B63F6] text-white'
              : isOverlay
                ? 'bg-white/10 text-sky-200 hover:bg-white/15'
                : 'bg-sky-50 dark:bg-sky-500/15 text-[#0B63F6] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25'
          }`}
        >
          <Crown className="w-3.5 h-3.5" aria-hidden="true" />
          <span>BXH DSPLUS</span>
        </button>
      </div>

      {/* Sign-in Prompt for Guests */}
      {!currentUserUid && onGoogleSignIn && (
        <div
          className={`rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            isOverlay
              ? 'bg-sky-500/15 border border-sky-400/35'
              : 'bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800'
          }`}
        >
          <p
            className={`text-xs leading-snug ${
              isOverlay ? 'text-sky-100' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Đăng nhập Google để ghi danh @tài_khoản lên bảng xếp hạng toàn cầu.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={onGoogleSignIn}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 transition-colors ${
              isOverlay
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-white dark:bg-[#140B23] border border-slate-300 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-900 dark:text-white'
            }`}
          >
            <GoogleGIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{authBusy ? 'Đang kết nối...' : 'Đăng nhập Google'}</span>
          </button>
        </div>
      )}

      {/* States: Loading / Error / Empty / Data */}
      {loading && entries.length === 0 ? (
        <div className="space-y-2 py-2" aria-busy="true">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-20 rounded-xl animate-pulse ${
                  isOverlay ? 'bg-white/10' : 'bg-slate-100 dark:bg-slate-800/70'
                }`}
              />
            ))}
          </div>
          <div
            className={`h-28 rounded-xl animate-pulse ${
              isOverlay ? 'bg-white/5' : 'bg-slate-100/70 dark:bg-slate-800/40'
            }`}
          />
        </div>
      ) : error ? (
        <div className="py-8 text-center space-y-2.5">
          <p
            className={`text-xs font-medium ${
              isOverlay ? 'text-rose-300' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {error}
          </p>
          <button
            type="button"
            onClick={loadLeaderboard}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
              isOverlay
                ? 'bg-white/10 hover:bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
            }`}
          >
            Thử lại
          </button>
        </div>
      ) : displayedEntries.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <Trophy
            className={`w-8 h-8 mx-auto ${
              isOverlay ? 'text-amber-300' : 'text-amber-500'
            }`}
            aria-hidden="true"
          />
          <p
            className={`text-xs ${
              isOverlay ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {filterMode === 'dsplus'
              ? 'Chưa có thành viên DSPLUS nào trên bảng xếp hạng lúc này.'
              : 'Chưa có điểm nào trên bảng xếp hạng toàn cầu. Hãy chơi ván đầu tiên!'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Top 3 Podium (shown cleanly on Portal, or compact rows on Overlay) */}
          {!isOverlay && topThree.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {topThree.map((entry, idx) => {
                const rank = idx + 1;
                const isSelf = Boolean(currentUserUid && entry.uid === currentUserUid);
                const initials = getHandleInitials(entry.displayName);
                const podiumStyle =
                  rank === 1
                    ? 'border-amber-400/70 bg-amber-50/70 dark:bg-amber-500/10'
                    : rank === 2
                    ? 'border-slate-300 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-800/40'
                    : 'border-orange-300/70 dark:border-orange-500/40 bg-orange-50/60 dark:bg-orange-500/10';

                return (
                  <motion.div
                    key={entry.uid}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: idx * 0.05,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${podiumStyle} ${
                      isSelf ? 'ring-2 ring-red-500/50 dark:ring-amber-400/60' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-6 flex items-center justify-center shrink-0">
                        {rank === 1 ? (
                          <Crown
                            className="w-5 h-5 text-amber-500 dark:text-amber-300"
                            aria-label="Hạng 1"
                          />
                        ) : rank === 2 ? (
                          <Medal
                            className="w-5 h-5 text-slate-400 dark:text-slate-300"
                            aria-label="Hạng 2"
                          />
                        ) : (
                          <Medal
                            className="w-5 h-5 text-orange-500 dark:text-orange-400"
                            aria-label="Hạng 3"
                          />
                        )}
                      </div>

                      <span
                        className={`w-9 h-9 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          AVATAR_PRESET_STYLES[entry.avatarPreset] ??
                          AVATAR_PRESET_STYLES.crimson
                        }`}
                      >
                        {initials}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1 min-w-0 flex-wrap">
                          <UserHandleBadge
                            name={entry.displayName}
                            blackTick={Boolean(effectiveBadgesByUid[entry.uid]?.blackTick)}
                            plusActive={isEntryPlus(entry)}
                            className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white"
                          />
                          {entry.accountStatus === 'locked' && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Khoá
                            </span>
                          )}
                          {isSelf && (
                            <span className="text-[11px] font-bold text-red-600 dark:text-amber-300 shrink-0">
                              (Bạn)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          Combo x{entry.maxCombo} · {entry.gamesPlayed} ván
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-base font-black tabular-nums text-amber-600 dark:text-amber-300">
                        {entry.bestScore.toLocaleString('vi-VN')}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        điểm
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Ranked List (all entries in overlay mode, or #4+ in portal mode) */}
          {(isOverlay ? displayedEntries : restEntries).length > 0 && (
            <div
              className={
                isOverlay
                  ? 'space-y-1.5'
                  : 'divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-100 dark:border-slate-800/80 overflow-hidden'
              }
            >
              {(isOverlay ? displayedEntries : restEntries).map((entry, idx) => {
                const rank = isOverlay ? idx + 1 : idx + 4;
                const isSelf = Boolean(currentUserUid && entry.uid === currentUserUid);
                const initials = getHandleInitials(entry.displayName);

                return (
                  <motion.div
                    key={entry.uid}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.2,
                      delay: Math.min(idx * 0.025, 0.25),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`px-3 py-2 flex items-center justify-between gap-2.5 ${
                      isOverlay
                        ? `rounded-xl border ${
                            isSelf
                              ? 'bg-amber-400/18 border-amber-300/60'
                              : 'bg-white/5 border-white/10'
                          }`
                        : isSelf
                        ? 'bg-amber-50/70 dark:bg-amber-400/12'
                        : 'bg-white dark:bg-[#1D1330] hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 text-center shrink-0">
                        {rank === 1 ? (
                          <Crown
                            className="w-4 h-4 text-yellow-300 mx-auto"
                            aria-hidden="true"
                          />
                        ) : rank === 2 ? (
                          <Medal
                            className="w-4 h-4 text-slate-200 mx-auto"
                            aria-hidden="true"
                          />
                        ) : rank === 3 ? (
                          <Medal
                            className="w-4 h-4 text-amber-500 mx-auto"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className={`font-mono text-xs font-bold tabular-nums ${
                              isOverlay
                                ? 'text-white/60'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            #{rank}
                          </span>
                        )}
                      </div>

                      <span
                        className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          AVATAR_PRESET_STYLES[entry.avatarPreset] ??
                          AVATAR_PRESET_STYLES.crimson
                        }`}
                      >
                        {initials}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <UserHandleBadge
                            name={entry.displayName}
                            darkSurface={isOverlay}
                            blackTick={Boolean(effectiveBadgesByUid[entry.uid]?.blackTick)}
                            plusActive={isEntryPlus(entry)}
                            className={`text-xs font-bold ${
                              isOverlay
                                ? 'text-white'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          />
                          {entry.accountStatus === 'locked' && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-500">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Khoá
                            </span>
                          )}
                          {isSelf && (
                            <span
                              className={`text-[10px] font-bold shrink-0 ${
                                isOverlay
                                  ? 'text-amber-300'
                                  : 'text-red-600 dark:text-amber-300'
                              }`}
                            >
                              (Bạn)
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[10px] truncate tabular-nums ${
                            isOverlay
                              ? 'text-white/65'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Combo x{entry.maxCombo} · {entry.gamesPlayed} ván
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-sm font-black tabular-nums ${
                          isOverlay
                            ? 'text-amber-300'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {entry.bestScore.toLocaleString('vi-VN')}
                      </p>
                      <p
                        className={`text-[10px] ${
                          isOverlay
                            ? 'text-white/55'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        điểm
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
