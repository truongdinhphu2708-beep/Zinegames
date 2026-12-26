import React from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Gamepad2,
  Mail,
  Play,
  Rocket,
  ShieldCheck,
  UserCheck,
  Youtube,
} from 'lucide-react';
import { CatalogGame } from '../data/gameCatalog';
import { useLanguage } from '../i18n/translations';
import { EncyclopediaConfig, PortalGameId } from '../types';
import { DEVELOPER_HANDLE, sanitizeSafeUrl } from '../utils/handleUtils';
import { BlackTickBadge } from './MembershipBadges';

interface DsphuProfilePageProps {
  games: CatalogGame[];
  encyclopedia?: EncyclopediaConfig;
  onBack: () => void;
  onPlayGame: (playableId: PortalGameId) => void;
  onOpenPlus: () => void;
}

export const DsphuProfilePage: React.FC<DsphuProfilePageProps> = ({
  games,
  encyclopedia,
  onBack,
  onPlayGame,
  onOpenPlus,
}) => {
  const { lang, t } = useLanguage();
  const channelUrl = sanitizeSafeUrl(
    encyclopedia?.channelUrl || 'https://www.youtube.com/@dsphu',
    'https://www.youtube.com'
  );
  const contactEmail = encyclopedia?.contactEmail || 'truongdinhphu2708@gmail.com';

  const projects = [
    {
      title: 'Zì Nè Games Hub',
      tag: lang === 'en' ? 'Web Platform' : 'Cổng game Web',
      desc:
        lang === 'en'
          ? 'Editorial browser game portal featuring real leaderboards, coin unlocks, daily rewards, and PLUS membership.'
          : 'Cổng game trình duyệt phong cách editorial với BXH toàn cầu, mở khoá bằng Xu, điểm danh 7 ngày và gói ZÌ NÈ PLUS.',
    },
    {
      title: 'Hứng Tết Việt',
      tag: 'Arcade · 2D/3D',
      desc:
        lang === 'en'
          ? 'Fast festival-catching game touring 14 iconic Vietnamese heritage backdrops with real combos and boosts.'
          : 'Trò chơi hứng lì xì & sao đêm qua 14 bối cảnh lễ hội Việt Nam cùng hệ thống vật phẩm hỗ trợ.',
    },
    {
      title: 'Thuyền Xuyên Việt',
      tag: 'Simulator · 360°',
      desc:
        lang === 'en'
          ? '360-degree riverboat steering across Vietnamese waterways — optimized cleanly for drag & steer controls.'
          : 'Trải nghiệm lái thuyền xuyên sông nước Việt Nam với điều khiển kéo/lái mượt mà trên cả điện thoại và PC.',
    },
  ];

  const changelog = [
    {
      date: '2026-12-26',
      ver: 'v3.0',
      note:
        lang === 'en'
          ? 'Launched Zì Nè Game Hub, ZÌ NÈ PLUS (5k/3mo verified by @dsphu), Lucky Envelope Wheel, 7-day rewards, missions, cookies consent, and 100% English mode.'
          : 'Ra mắt Zì Nè Game Hub, ZÌ NÈ GAMES PLUS (5k/3 tháng duyệt qua @dsphu), game Vòng Quay Lì Xì, điểm danh 7 ngày, nhiệm vụ cày Xu, Cookies & Tiếng Anh 100%.',
    },
    {
      date: '2026-12-12',
      ver: 'v2.4',
      note:
        lang === 'en'
          ? 'Redesigned Voucher tickets with countdowns, seasonal themes, and simplified Thuyền Xuyên Việt controls.'
          : 'Nâng cấp thẻ Voucher kiểu vé xé, thêm giao diện mùa Xuân/Hạ/Thu/Đông và tối ưu điều khiển kéo lái Thuyền Xuyên Việt.',
    },
    {
      date: '2026-12-01',
      ver: 'v2.0',
      note:
        lang === 'en'
          ? 'Introduced Google Sign-In, real Firestore leaderboard, and Vietnamese heritage art assets.'
          : 'Tích hợp đăng nhập Google, bảng xếp hạng Firestore thời gian thực và bộ nền di sản Việt Nam.',
    },
  ];

  const videos = [
    {
      title: lang === 'en' ? 'Hứng Tết Việt — Gameplay Preview' : 'Hứng Tết Việt — Video giới thiệu',
      desc:
        lang === 'en'
          ? 'Watch real footage of combos, festival maps, and mobile playability.'
          : 'Xem trước lối chơi hứng lì xì, combo và các khung cảnh Tết Việt Nam.',
      url: channelUrl,
    },
    {
      title: lang === 'en' ? 'DSPHU Studio — Devlog & Updates' : 'DSPHU Studio — Hậu trường & Live',
      desc:
        lang === 'en'
          ? 'Behind-the-scenes clips and upcoming release previews on @dsphu.'
          : 'Cập nhật hậu trường phát triển và lịch phát sóng mới nhất trên kênh @dsphu.',
      url: channelUrl,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:border-[#0B63F6] cursor-pointer transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{t.common.backHome}</span>
      </button>

      {/* Brand Hero */}
      <section className="rounded-3xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 shadow-[0_10px_36px_rgba(11,99,246,0.07)]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-20 h-20 rounded-3xl bg-[#0B63F6] text-white flex items-center justify-center font-display text-2xl font-black tracking-tight shrink-0 shadow-[0_10px_28px_rgba(11,99,246,0.3)]">
            DP
          </div>
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                {t.dsphu.title}
              </h1>
              <BlackTickBadge size="md" />
              <span className="font-mono text-xs font-bold text-[#0B63F6] dark:text-sky-400">
                {DEVELOPER_HANDLE}
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t.dsphu.role}
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t.dsphu.publisher}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            {t.dsphu.introHeading}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            {encyclopedia?.leadParagraph1 || t.dsphu.introBody}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <a
            href={channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <Youtube className="w-4 h-4" aria-hidden="true" />
            <span>YouTube {DEVELOPER_HANDLE}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onOpenPlus}
            className="min-h-[42px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#0B63F6]" aria-hidden="true" />
            <span>{t.nav.plus}</span>
          </button>
        </div>
      </section>

      {/* Featured Projects */}
      <section className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Rocket className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {t.dsphu.projectsHeading}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div
              key={p.title}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
                {p.tag}
              </span>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{p.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Official Games */}
      <section className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Gamepad2 className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {t.dsphu.gamesHeading}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {games.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 flex flex-col"
            >
              <img
                src={g.coverSrc}
                alt={g.title}
                loading="lazy"
                className="w-full h-36 object-cover bg-slate-100 dark:bg-slate-800"
              />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {g.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {g.shortDescription}
                  </p>
                </div>
                {g.playableId && (
                  <button
                    type="button"
                    onClick={() => onPlayGame(g.playableId!)}
                    className="w-full min-h-[38px] rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.common.playNow}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Videos & YouTube (no YouTube API key required) */}
      <section className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Youtube className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {t.dsphu.videosHeading}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {videos.map((v) => (
            <a
              key={v.title}
              href={v.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#0B63F6] p-4 flex items-start justify-between gap-3 transition-colors"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{v.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{v.desc}</p>
              </div>
              <ExternalLink className="w-4 h-4 text-[#0B63F6] shrink-0 mt-0.5" aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>

      {/* Changelog */}
      <section className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {t.dsphu.changelogHeading}
          </h2>
        </div>
        <ol className="space-y-3 border-l-2 border-[#0B63F6]/25 pl-4">
          {changelog.map((item) => (
            <li key={item.ver} className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="font-mono text-[#0B63F6] dark:text-sky-400">{item.ver}</span>
                <span className="text-slate-400">· {item.date}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {item.note}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Credits & Contact */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-5 space-y-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              {t.dsphu.creditsHeading}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <strong>Developer:</strong> Trương Đình Phú (DSPHU)
          </p>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <strong>Publisher:</strong> DSPHU, ZI NÉ GAMES
          </p>
        </div>

        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-5 space-y-2">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#0B63F6]" aria-hidden="true" />
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              {t.dsphu.contactHeading}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Handle: <strong className="font-mono text-[#0B63F6]">{DEVELOPER_HANDLE}</strong>
          </p>
          <a
            href={`mailto:${contactEmail}`}
            className="text-xs sm:text-sm font-semibold text-[#0B63F6] dark:text-sky-400 hover:underline inline-block break-all"
          >
            {contactEmail}
          </a>
        </div>
      </section>
    </div>
  );
};
