import React, { useMemo } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Coins,
  Gift,
  Lock,
  Sparkles,
  Target,
  Ticket,
} from 'lucide-react';
import {
  DAILY_CHECK_IN_REWARDS,
  MISSION_DEFINITIONS,
  getTodayKey,
  getYesterdayKey,
} from '../services/hubService';
import { useLanguage } from '../i18n/translations';
import { MinigameAppState } from '../types';

interface DailyCheckInAndMissionsProps {
  appState: MinigameAppState;
  isSignedIn: boolean;
  favoriteCount: number;
  onDailyCheckIn: () => void;
  onClaimMission: (missionId: string, rewardCoins: number) => void;
  onOpenVouchers?: () => void;
  onOpenLuckyWheel?: () => void;
  onGoogleSignIn?: () => void;
}

export const DailyCheckInAndMissions: React.FC<DailyCheckInAndMissionsProps> = ({
  appState,
  isSignedIn,
  favoriteCount,
  onDailyCheckIn,
  onClaimMission,
  onOpenVouchers,
  onOpenLuckyWheel,
  onGoogleSignIn,
}) => {
  const { lang, t } = useLanguage();
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  const lastCheckIn = appState.lastCheckInDay ?? '';
  const alreadyCheckedIn = lastCheckIn === today;
  const rawStreak = appState.loginStreak ?? 0;

  // Effective streak shown in the 7-day cycle
  const effectiveStreak = useMemo(() => {
    if (alreadyCheckedIn) return Math.max(1, rawStreak);
    if (lastCheckIn === yesterday) return rawStreak;
    return 0;
  }, [alreadyCheckedIn, rawStreak, lastCheckIn, yesterday]);

  // Which day index (1..7) is today's reward
  const completedInCycle = alreadyCheckedIn
    ? ((effectiveStreak - 1) % 7) + 1
    : effectiveStreak % 7;
  const nextClaimDay = alreadyCheckedIn ? completedInCycle : completedInCycle + 1;

  const claimedMissions = useMemo(
    () => new Set(appState.claimedMissions ?? []),
    [appState.claimedMissions]
  );

  const missionProgress = useMemo(() => {
    return MISSION_DEFINITIONS.map((m) => {
      let current = 0;
      switch (m.kind) {
        case 'signed_in':
          current = isSignedIn ? 1 : 0;
          break;
        case 'games_played':
          current = appState.gamesPlayed ?? 0;
          break;
        case 'best_score':
          current = appState.bestScore ?? 0;
          break;
        case 'total_stars':
          current = appState.totalStars ?? 0;
          break;
        case 'login_streak':
          current = Math.max(effectiveStreak, appState.loginStreak ?? 0);
          break;
        case 'favorites':
          current = favoriteCount;
          break;
        case 'lucky_spin':
          current = appState.luckyFreeSpinDay === today ? 1 : 0;
          break;
      }
      const isClaimed = claimedMissions.has(m.id);
      const isReady = !isClaimed && current >= m.target;
      const pct = Math.min(100, Math.round((current / Math.max(1, m.target)) * 100));
      return { def: m, current: Math.min(current, m.target), pct, isClaimed, isReady };
    });
  }, [
    appState.bestScore,
    appState.gamesPlayed,
    appState.loginStreak,
    appState.luckyFreeSpinDay,
    appState.totalStars,
    claimedMissions,
    effectiveStreak,
    favoriteCount,
    isSignedIn,
    today,
  ]);

  const readyCount = missionProgress.filter((m) => m.isReady).length;

  return (
    <section
      id="missions-section"
      className="space-y-4"
      aria-labelledby="checkin-heading"
    >
      {/* Compact 7-Day Login Rewards */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0B63F6]/10 dark:bg-[#0B63F6]/20 text-[#0B63F6] dark:text-sky-400 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="checkin-heading"
                  className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  {t.checkIn.title}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#0B63F6]/10 dark:bg-[#0B63F6]/25 text-[#0B63F6] dark:text-sky-300 font-mono text-[11px] font-bold tabular-nums">
                  {t.checkIn.streakLabel}: {effectiveStreak} {t.checkIn.days}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.checkIn.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDailyCheckIn}
            disabled={alreadyCheckedIn}
            className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
              alreadyCheckedIn
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 cursor-default'
                : 'bg-[#0B63F6] hover:bg-[#0952CC] text-white shadow-sm active:scale-[0.98]'
            }`}
          >
            {alreadyCheckedIn ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.checkIn.claimedToday}</span>
              </>
            ) : (
              <>
                <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.checkIn.claimToday}</span>
              </>
            )}
          </button>
        </div>

        {/* Compact 7-day horizontal step strip */}
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 sm:gap-2 mt-3.5">
          {DAILY_CHECK_IN_REWARDS.map((reward) => {
            const isPastClaimed = reward.day <= completedInCycle;
            const isTodayTarget = !alreadyCheckedIn && reward.day === nextClaimDay;
            const isDay7 = reward.day === 7;

            return (
              <div
                key={reward.day}
                className={`rounded-xl px-2 py-2 border text-center flex flex-col items-center justify-center gap-1 min-h-[72px] transition-colors ${
                  isPastClaimed
                    ? 'bg-emerald-50/80 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/30'
                    : isTodayTarget
                      ? 'bg-[#0B63F6]/[0.08] dark:bg-[#0B63F6]/20 border-[#0B63F6] ring-1 ring-[#0B63F6]/30'
                      : isDay7
                        ? 'bg-amber-50/80 dark:bg-amber-500/12 border-amber-300 dark:border-amber-500/35'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80'
                }`}
              >
                <span
                  className={`text-[10px] font-bold uppercase tracking-wide ${
                    isPastClaimed
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : isTodayTarget
                        ? 'text-[#0B63F6] dark:text-sky-300'
                        : isDay7
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {lang === 'en' ? `D${reward.day}` : `Ngày ${reward.day}`}
                </span>

                <div className="inline-flex items-center justify-center">
                  {isPastClaimed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : isDay7 ? (
                    <Ticket className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  ) : (
                    <Coins
                      className={`w-4 h-4 ${
                        isTodayTarget ? 'text-[#0B63F6] dark:text-sky-300' : 'text-amber-500'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>

                <span className="text-[11px] font-extrabold leading-tight text-slate-800 dark:text-slate-100 tabular-nums">
                  +{reward.coins.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0B63F6] shrink-0" aria-hidden="true" />
            <span>{t.checkIn.voucherHint}</span>
          </p>
          {onOpenVouchers && (
            <button
              type="button"
              onClick={onOpenVouchers}
              className="px-2.5 py-1 rounded-lg border border-[#0B63F6]/25 bg-[#0B63F6]/5 text-[#0B63F6] dark:text-sky-300 text-xs font-bold hover:bg-[#0B63F6]/10 inline-flex items-center gap-1 cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.nav.vouchers}</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Missions & Coin Farming */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0B63F6]/10 dark:bg-[#0B63F6]/20 text-[#0B63F6] dark:text-sky-400 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {t.checkIn.missionsTitle}
                </h3>
                {readyCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-[#0B63F6] text-white text-[11px] font-bold">
                    {readyCount} {lang === 'en' ? 'ready' : 'sẵn sàng'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.checkIn.missionsSubtitle}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
            <Coins className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span className="font-mono text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
              {appState.coins.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} {t.common.coins}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4">
          {missionProgress.map(({ def, current, pct, isClaimed, isReady }) => (
            <div
              key={def.id}
              className={`rounded-xl p-3 border flex flex-col justify-between gap-2.5 transition-colors ${
                isClaimed
                  ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 opacity-75'
                  : isReady
                    ? 'bg-[#0B63F6]/[0.05] dark:bg-[#0B63F6]/15 border-[#0B63F6]/60'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                    {lang === 'en' ? def.titleEn : def.titleVi}
                  </h4>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                    <Coins className="w-3 h-3" aria-hidden="true" />
                    +{def.rewardCoins.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                  {lang === 'en' ? def.descEn : def.descVi}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    {current.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} /{' '}
                    {def.target.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isClaimed
                        ? 'bg-emerald-500'
                        : isReady
                          ? 'bg-[#0B63F6]'
                          : 'bg-slate-400 dark:bg-slate-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {isClaimed ? (
                  <div className="min-h-[34px] rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.checkIn.claimed}</span>
                  </div>
                ) : isReady ? (
                  <button
                    type="button"
                    onClick={() => onClaimMission(def.id, def.rewardCoins)}
                    className="w-full min-h-[34px] rounded-lg bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold transition-all cursor-pointer active:scale-[0.98]"
                  >
                    {t.checkIn.claimReward} +{def.rewardCoins.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} {t.common.coins}
                  </button>
                ) : def.kind === 'signed_in' && onGoogleSignIn ? (
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    className="w-full min-h-[34px] rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
                  >
                    {t.common.signInGoogle}
                  </button>
                ) : def.kind === 'lucky_spin' && onOpenLuckyWheel ? (
                  <button
                    type="button"
                    onClick={onOpenLuckyWheel}
                    className="w-full min-h-[34px] rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
                  >
                    {t.common.playNow}
                  </button>
                ) : (
                  <div className="min-h-[34px] rounded-lg bg-slate-50 dark:bg-slate-800/60 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.checkIn.inProgress}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
