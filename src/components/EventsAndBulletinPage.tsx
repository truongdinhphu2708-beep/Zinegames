import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarCheck,
  LogOut,
  Megaphone,
  ShieldCheck,
  TicketPercent,
} from 'lucide-react';
import { useLanguage } from '../i18n/translations';
import { BulletinPost, MinigameAppState } from '../types';
import { sanitizeSafeUrl } from '../utils/handleUtils';
import { DailyCheckInAndMissions } from './DailyCheckInAndMissions';

interface EventsAndBulletinPageProps {
  bulletins: BulletinPost[];
  appState: MinigameAppState;
  isSignedIn: boolean;
  isAdmin: boolean;
  authBusy: boolean;
  favoriteCount: number;
  onBack: () => void;
  onDailyCheckIn: () => void;
  onClaimMission: (missionId: string, rewardCoins: number) => void;
  onOpenVouchers: () => void;
  onOpenLuckyWheel: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenAdmin?: () => void;
}

export const EventsAndBulletinPage: React.FC<EventsAndBulletinPageProps> = ({
  bulletins,
  appState,
  isSignedIn,
  isAdmin,
  authBusy,
  favoriteCount,
  onBack,
  onDailyCheckIn,
  onClaimMission,
  onOpenVouchers,
  onOpenLuckyWheel,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenAdmin,
}) => {
  const { lang, t } = useLanguage();

  return (
    <div className="min-h-screen bg-[#F8F7F4] dark:bg-[#0F1014] text-[#111111] dark:text-[#F5F5F7]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#111111]/10 dark:border-white/10 bg-[#FFFFFF]/92 dark:bg-[#121319]/92 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 site-sm font-semibold text-[#111111] dark:text-white hover:text-[#0B63F6] dark:hover:text-sky-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.common.backHome}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenVouchers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#0E7B73]/30 bg-[#E8F6F4] dark:bg-[#0E7B73]/25 text-[#0E7B73] dark:text-[#4FD1C5] text-xs font-bold hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              <TicketPercent className="w-3.5 h-3.5" />
              <span>{t.nav.vouchers}</span>
            </button>
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#24104F] text-white text-xs font-semibold hover:bg-[#8952E8] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.common.admin}</span>
              </button>
            )}
            {isSignedIn && (
              <button
                type="button"
                disabled={authBusy}
                onClick={onGoogleSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-950/35 text-[#B91C1C] dark:text-red-300 text-xs font-semibold hover:bg-red-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.common.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-8">
        {/* Page Heading */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
            <CalendarCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.nav.newsBulletin}</span>
          </div>
          <h1 className="site-display text-[clamp(1.65rem,3vw,2.35rem)] font-bold tracking-tight text-[#111111] dark:text-white">
            {lang === 'en'
              ? '7-Day Check-In, Quests & Official Bulletins'
              : 'Điểm danh 7 ngày, Nhiệm vụ & Bản tin DSPHU'}
          </h1>
          <p className="text-sm text-[#524F5A] dark:text-[#B4B6C2] max-w-[66ch]">
            {lang === 'en'
              ? 'Claim daily rewards, complete missions to unlock games, and read official updates from @dsphu.'
              : 'Nhận quà mỗi ngày, làm nhiệm vụ cày Xu mở khoá game và theo dõi thông báo mới nhất từ quản trị viên.'}
          </p>
        </div>

        {/* 7-Day Check-In & Coin-Farming Missions */}
        <DailyCheckInAndMissions
          appState={appState}
          isSignedIn={isSignedIn}
          favoriteCount={favoriteCount}
          onDailyCheckIn={onDailyCheckIn}
          onClaimMission={onClaimMission}
          onOpenVouchers={onOpenVouchers}
          onOpenLuckyWheel={onOpenLuckyWheel}
          onGoogleSignIn={onGoogleSignIn}
        />

        {/* Admin Bulletins */}
        <section className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/85 dark:border-slate-800 p-5 sm:p-6 shadow-[0_8px_30px_rgba(11,99,246,0.06)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B63F6]/10 text-[#0B63F6] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {t.bulletin.heading}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.bulletin.subheading}
                </p>
              </div>
            </div>
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-xs font-bold text-[#0B63F6] hover:underline self-start sm:self-auto cursor-pointer"
              >
                {lang === 'en' ? 'Manage Bulletins' : 'Quản lý bản tin'}
              </button>
            )}
          </div>

          {bulletins.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-2">
              {t.bulletin.empty}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {bulletins.map((b) => {
                const safeLink = sanitizeSafeUrl(b.linkUrl, '');
                return (
                  <article
                    key={b.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-2.5 ${
                      b.pinned
                        ? 'border-[#0B63F6]/45 bg-[#0B63F6]/[0.04] dark:bg-[#0B63F6]/15'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
                          {b.pinned ? `${t.bulletin.pinned} · ` : ''}
                          {t.bulletin.categories[b.category]}
                        </span>
                        <span className="font-mono text-slate-400">
                          {new Date(b.createdAtMs).toLocaleDateString(
                            lang === 'en' ? 'en-US' : 'vi-VN'
                          )}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                        {b.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {b.body}
                      </p>
                    </div>
                    {safeLink && (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0B63F6] dark:text-sky-400 hover:underline"
                      >
                        <span>{b.linkLabel || (lang === 'en' ? 'Read more' : 'Xem thêm')}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
