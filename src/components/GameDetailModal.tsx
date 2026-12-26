import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Cpu,
  Eye,
  Film,
  Gamepad2,
  Globe,
  HardDrive,
  Maximize2,
  Monitor,
  Pencil,
  Play,
  Send,
  Smartphone,
  Star,
  Tablet,
  TicketPercent,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CatalogGame,
  GamePlatform,
  GameUserReview,
} from '../data/gameCatalog';
import { GameStats, PromoCodeRecord } from '../types';
import { resolveMediaSrc, useCustomMediaMap } from '../utils/mediaLibrary';
import { useAdaptiveMotion } from '../utils/motionSystem';
import { playUiSound } from '../utils/soundEffects';
import { PortalGameId } from '../types';
import {
  loadSavedVoucherCodes,
  saveVoucherCodeLocally,
} from '../services/promoService';
import { VoucherTicketCard } from './VoucherTicketCard';
import { AnimatedHeartButton } from './InteractiveControls';
import {
  exitGameFullscreen,
  LandscapeMediaLightbox,
  requestGameFullscreen,
  tryLockLandscapeOrientation,
} from './LandscapeGameViewport';

interface GameDetailModalProps {
  game: CatalogGame;
  stats?: GameStats;
  publicVouchers?: PromoCodeRecord[];
  isFavorite: boolean;
  userReviews: GameUserReview[];
  playerHandle: string;
  currentUserUid?: string | null;
  isAdmin?: boolean;
  onClose: () => void;
  onToggleFavorite: (gameId: string) => void;
  onSubmitReview: (gameId: string, rating: number, comment: string) => void;
  onDeleteReview?: (reviewId: string) => void;
  onEditGame?: (gameId: string) => void;
  onLaunchPlayable?: (playableId: PortalGameId) => void;
  onOpenPromoModal?: (initialCode?: string) => void;
}

export function computeGameRatingStats(
  _game: CatalogGame,
  userReviews: GameUserReview[]
): { average: number; totalCount: number; allReviews: GameUserReview[] } {
  const allReviews = [...userReviews];
  const totalCount = allReviews.length;
  if (totalCount === 0) {
    return {
      average: 0,
      totalCount: 0,
      allReviews: [],
    };
  }
  const userSum = allReviews.reduce((acc, r) => acc + r.rating, 0);
  return {
    average: Number((userSum / totalCount).toFixed(1)),
    totalCount,
    allReviews,
  };
}

export function formatVietnameseDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const PlatformIcon: React.FC<{ platform: GamePlatform; className?: string }> = ({
  platform,
  className = 'w-3.5 h-3.5',
}) => {
  switch (platform) {
    case 'Android':
      return <Smartphone className={className} aria-hidden="true" />;
    case 'iOS':
      return <Tablet className={className} aria-hidden="true" />;
    case 'PC':
      return <Monitor className={className} aria-hidden="true" />;
    case 'Console':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'Web':
      return <Globe className={className} aria-hidden="true" />;
  }
};

export const GameDetailModal: React.FC<GameDetailModalProps> = ({
  game,
  stats,
  publicVouchers = [],
  isFavorite,
  userReviews,
  playerHandle,
  currentUserUid = null,
  isAdmin = false,
  onClose,
  onToggleFavorite,
  onSubmitReview,
  onDeleteReview,
  onEditGame,
  onLaunchPlayable,
  onOpenPromoModal,
}) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [savedCodes, setSavedCodes] = useState<string[]>(() => loadSavedVoucherCodes());
  const motionProfile = useAdaptiveMotion();
  const customMediaMap = useCustomMediaMap();
  const resolvedCoverSrc = resolveMediaSrc(game.coverSrc, customMediaMap);
  const resolvedIconSrc = resolveMediaSrc(game.iconSrc, customMediaMap);
  const resolvedTrailerPoster = resolveMediaSrc(game.trailerPosterSrc || game.coverSrc, customMediaMap);
  const resolvedGallerySrcs = game.gallerySrcs.map((s) => resolveMediaSrc(s, customMediaMap));
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [reviewText, setReviewText] = useState('');
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState<boolean>(false);
  const [lightboxMedia, setLightboxMedia] = useState<{
    src: string;
    type: 'image' | 'video';
  } | null>(null);

  const { average, totalCount, allReviews } = computeGameRatingStats(
    game,
    userReviews
  );

  useEffect(() => {
    setShowTrailer(false);
    setReviewNotice(null);
    setReviewText('');
    setSelectedStars(5);
    setLightboxMedia(null);
  }, [game.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxMedia) {
          exitGameFullscreen();
          setLightboxMedia(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxMedia, onClose]);

  const openEnlargedMedia = (src: string, type: 'image' | 'video') => {
    playUiSound('tap');
    void tryLockLandscapeOrientation();
    void requestGameFullscreen();
    setLightboxMedia({ src, type });
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reviewText.trim();
    if (!trimmed) {
      setReviewNotice('Vui lòng viết vài dòng cảm nhận trước khi gửi đánh giá.');
      return;
    }
    playUiSound('remember');
    onSubmitReview(game.id, selectedStars, trimmed);
    setReviewText('');
    setReviewNotice('Đã đăng đánh giá của bạn.');
  };

  const bannerFitClass = game.bannerFit === 'contain' ? 'object-contain' : 'object-cover';
  const bannerPositionClass =
    game.bannerPosition === 'top'
      ? 'object-top'
      : game.bannerPosition === 'bottom'
      ? 'object-bottom'
      : game.bannerPosition === 'left'
      ? 'object-left'
      : game.bannerPosition === 'right'
      ? 'object-right'
      : 'object-center';
  const overlayOpacity =
    typeof game.bannerOverlayOpacity === 'number'
      ? Math.max(0, Math.min(0.9, game.bannerOverlayOpacity / 100))
      : 0.45;
  const accentColor = game.bannerAccentColor || '#7C3AED';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-detail-title"
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
      onClick={onClose}
    >
      <motion.article
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={motionProfile.modalTransition}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl my-auto rounded-2xl bg-white dark:bg-[#1B112E] border border-slate-200 dark:border-white/12 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* 1. Large Cover Artwork / Optional Trailer Stage */}
        <div className="relative aspect-[16/9] max-h-[380px] w-full bg-[#120A1E] overflow-hidden">
          {showTrailer && game.trailerUrl ? (
            <video
              src={game.trailerUrl}
              poster={resolvedTrailerPoster}
              controls
              autoPlay
              muted={game.trailerAutoplayMuted !== false}
              loop={game.trailerLoop !== false}
              playsInline
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <>
              <img
                src={resolvedCoverSrc}
                alt={`Ảnh bìa ${game.title}`}
                referrerPolicy="no-referrer"
                className={`w-full h-full ${bannerFitClass} ${bannerPositionClass}`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(to top, rgba(27,17,46,${Math.min(0.95, overlayOpacity + 0.35)}) 0%, rgba(18,10,30,${overlayOpacity}) 55%, rgba(0,0,0,0.2) 100%)`,
                }}
              />
            </>
          )}

          {/* Top Bar Inside Cover: Trailer Switch + Close */}
          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-10">
            {game.trailerUrl ? (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    setShowTrailer(false);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    !showTrailer
                      ? 'bg-white text-slate-950'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  Ảnh bìa lớn
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    setShowTrailer(true);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    showTrailer
                      ? 'bg-violet-500 text-white'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Video trailer</span>
                </button>
              </div>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  showTrailer && game.trailerUrl
                    ? openEnlargedMedia(game.trailerUrl, 'video')
                    : openEnlargedMedia(resolvedCoverSrc, 'image')
                }
                aria-label={showTrailer && game.trailerUrl ? 'Phóng to video xoay ngang' : 'Phóng to ảnh bìa'}
                className="btn-portal min-h-[40px] min-w-[40px] rounded-xl bg-black/65 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer backdrop-blur-md transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playUiSound('tap');
                  onClose();
                }}
                aria-label="Đóng chi tiết game"
                className="btn-portal min-h-[40px] min-w-[40px] rounded-xl bg-black/65 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer backdrop-blur-md transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bottom Title Overlay when viewing Cover */}
          {!showTrailer && (
            <div className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={resolvedIconSrc}
                  alt={`Biểu tượng ${game.title}`}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover bg-white/95 border border-white/25 shadow-lg shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-violet-200 flex-wrap">
                    <span>{game.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span>{game.publisher}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatVietnameseDate(game.releaseDate)}
                    </span>
                  </div>
                    <h1
                    id="game-detail-title"
                    className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] mt-0.5 flex items-center gap-2 flex-wrap"
                  >
                    <span>{game.title}</span>
                    {game.bannerBadgeText && (
                      <span
                        className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full text-white shadow"
                        style={{ backgroundColor: accentColor }}
                      >
                        {game.bannerBadgeText}
                      </span>
                    )}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {totalCount > 0 ? (
                  <>
                    <span className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-amber-300 inline-flex items-center gap-1.5">
                      <Star className="w-5 h-5 fill-amber-300 text-amber-300" aria-hidden="true" />
                      <span>{average}</span>
                    </span>
                    <span className="text-xs text-white/75 font-mono tabular-nums">
                      ({totalCount} đánh giá)
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-white/80 font-semibold px-2.5 py-1 rounded-full bg-white/10">
                    Chưa có đánh giá
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Main Body */}
        <div className="p-4 sm:p-6 space-y-6">
          {/* Action Row: Playable Direct Web Launch / Web-Only Indicator + Favorite Toggle */}
          <div className="flex flex-wrap items-center gap-3 pb-5 border-b border-slate-200 dark:border-white/10">
            {game.playableId && onLaunchPlayable ? (
              <button
                type="button"
                onClick={() => {
                  playUiSound('select');
                  void requestGameFullscreen();
                  onLaunchPlayable(game.playableId!);
                }}
                className="btn-jelly btn-arrow-slide btn-glow-soft min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="arrow-icon w-4 h-4 fill-current" aria-hidden="true" />
                <span>Chơi ngay trên Web</span>
              </button>
            ) : (
              <span className="min-h-[44px] px-4 py-2.5 rounded-xl bg-violet-500/12 border border-violet-400/25 text-violet-700 dark:text-violet-200 text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>Chỉ chơi trên Web</span>
              </span>
            )}

            <AnimatedHeartButton
              active={isFavorite}
              count={stats?.likes ?? 0}
              label={isFavorite ? 'Đã yêu thích' : 'Yêu thích'}
              onToggle={() => {
                playUiSound('select');
                onToggleFavorite(game.id);
              }}
            />

            <div className="inline-flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-violet-200/80 px-2">
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                <span className="font-mono tabular-nums">{stats?.views ?? 0}</span> truy cập
              </span>
              <span className="inline-flex items-center gap-1">
                <Gamepad2 className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                <span className="font-mono tabular-nums">{stats?.plays ?? 0}</span> lượt chơi
              </span>
            </div>

            {game.trailerUrl && (
              <button
                type="button"
                onClick={() => {
                  playUiSound('tap');
                  setShowTrailer((v) => !v);
                }}
                className="btn-portal min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Film className="w-4 h-4 text-violet-500 dark:text-violet-300" aria-hidden="true" />
                <span>{showTrailer ? 'Xem ảnh bìa' : 'Xem video trailer'}</span>
              </button>
            )}

            {isAdmin && onEditGame && (
              <button
                type="button"
                onClick={() => {
                  playUiSound('select');
                  onClose();
                  onEditGame(game.id);
                }}
                className="btn-portal min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ml-auto"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>Chỉnh sửa game</span>
              </button>
            )}
          </div>

          {/* Shopee / Lazada style Voucher Strip right beneath main CTA */}
          {publicVouchers.length > 0 && (
            <section
              aria-label="Voucher ưu đãi dành cho trò chơi này"
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <TicketPercent className="w-4 h-4 text-[#0E7B73]" aria-hidden="true" />
                  <span>Voucher &amp; Mã quà đang mở</span>
                </h2>
                {onOpenPromoModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPromoModal();
                    }}
                    className="text-xs font-bold text-[#0E7B73] hover:underline cursor-pointer"
                  >
                    Nhập mã khác →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                {publicVouchers.slice(0, 2).map((voucher) => (
                  <VoucherTicketCard
                    key={voucher.code}
                    voucher={voucher}
                    compact
                    isCopied={copiedCode === voucher.code}
                    isSaved={savedCodes.includes(voucher.code)}
                    onCopy={(code) => {
                      void navigator.clipboard?.writeText(code).catch(() => {});
                      setSavedCodes(saveVoucherCodeLocally(code));
                      setCopiedCode(code);
                      window.setTimeout(
                        () => setCopiedCode((c) => (c === code ? null : c)),
                        1800
                      );
                    }}
                    onUse={
                      onOpenPromoModal
                        ? (code) => {
                            onClose();
                            onOpenPromoModal(code);
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            </section>
          )}

          {/* 2-Column Editorial Info & Metadata */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Giới thiệu chi tiết
                </h2>
                <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                  {game.fullDescription}
                </p>
              </div>

              {resolvedGallerySrcs.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-violet-200/75">
                    Hình ảnh trong game (nhấn để phóng to)
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {resolvedGallerySrcs.map((imgSrc, i) => (
                      <button
                        key={`${game.id}-gal-${i}`}
                        type="button"
                        onClick={() => {
                          openEnlargedMedia(imgSrc, 'image');
                        }}
                        className="btn-portal aspect-[16/10] rounded-xl overflow-hidden bg-slate-900 border border-white/10 hover:border-violet-400 cursor-pointer transition-colors"
                      >
                        <img
                          src={imgSrc}
                          alt={`${game.title} cảnh ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Structured Specs & Metadata Table */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl bg-slate-50 dark:bg-[#24183C] border border-slate-200 dark:border-white/10 p-4 space-y-3">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Thông tin phát hành
                </h2>
                <dl className="divide-y divide-slate-200 dark:divide-white/10 text-xs sm:text-sm">
                  <div className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-slate-500 dark:text-violet-200/70">Thể loại</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white text-right">
                      {game.genre}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-slate-500 dark:text-violet-200/70">Nhà phát hành</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white text-right">
                      {game.publisher}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-slate-500 dark:text-violet-200/70 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ngày phát hành</span>
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatVietnameseDate(game.releaseDate)}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-slate-500 dark:text-violet-200/70">Đánh giá</dt>
                    <dd className="font-mono font-bold tabular-nums text-amber-600 dark:text-amber-300 inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>
                        {totalCount > 0 ? `${average} / 5 (${totalCount})` : 'Chưa có đánh giá'}
                      </span>
                    </dd>
                  </div>
                  <div className="pt-2.5 space-y-1.5">
                    <dt className="text-slate-500 dark:text-violet-200/70">Nền tảng hỗ trợ</dt>
                    <dd className="flex flex-wrap items-center gap-3 pt-0.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-violet-100">
                        <Globe
                          className="w-3.5 h-3.5 text-violet-600 dark:text-violet-300"
                          aria-hidden="true"
                        />
                        <span>Chỉ chơi trên Web</span>
                      </span>
                    </dd>
                  </div>
                </dl>
              </div>

              {/* System Requirements (Rendered if available) */}
              {game.requirements && (
                <div className="rounded-xl bg-slate-50 dark:bg-[#24183C] border border-slate-200 dark:border-white/10 p-4 space-y-2.5">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-violet-500 dark:text-violet-300" aria-hidden="true" />
                    <span>Cấu hình yêu cầu</span>
                  </h2>
                  <dl className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
                    <div className="py-1.5 flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-violet-200/70 shrink-0">Hệ điều hành</dt>
                      <dd className="font-medium text-right text-slate-800 dark:text-slate-100">
                        {game.requirements.os}
                      </dd>
                    </div>
                    <div className="py-1.5 flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-violet-200/70 shrink-0">Vi xử lý</dt>
                      <dd className="font-medium text-right text-slate-800 dark:text-slate-100">
                        {game.requirements.cpu}
                      </dd>
                    </div>
                    <div className="py-1.5 flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-violet-200/70 shrink-0">RAM</dt>
                      <dd className="font-mono font-medium text-right text-slate-800 dark:text-slate-100">
                        {game.requirements.ram}
                      </dd>
                    </div>
                    <div className="py-1.5 flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-violet-200/70 shrink-0">Đồ họa</dt>
                      <dd className="font-medium text-right text-slate-800 dark:text-slate-100">
                        {game.requirements.gpu}
                      </dd>
                    </div>
                    <div className="py-1.5 flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-violet-200/70 inline-flex items-center gap-1 shrink-0">
                        <HardDrive className="w-3 h-3" aria-hidden="true" />
                        <span>Dung lượng</span>
                      </dt>
                      <dd className="font-mono font-medium text-right text-slate-800 dark:text-slate-100">
                        {game.requirements.storage}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          </div>

          {/* Player Reviews & Interactive Rating Submission */}
          <section
            aria-label="Đánh giá của người chơi"
            className="pt-5 border-t border-slate-200 dark:border-white/10 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Đánh giá từ người chơi ({allReviews.length})
              </h2>
              <span className="text-xs font-mono tabular-nums text-amber-600 dark:text-amber-300 font-semibold">
                {totalCount > 0 ? `Trung bình ${average} / 5 sao` : 'Chưa có đánh giá'}
              </span>
            </div>

            <form
              onSubmit={handleReviewSubmit}
              className="rounded-xl bg-slate-50 dark:bg-[#24183C] border border-slate-200 dark:border-white/10 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-violet-100 inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-violet-500 dark:text-violet-300" aria-hidden="true" />
                  <span>Gửi đánh giá với tên {playerHandle}</span>
                </span>

                <div className="flex items-center gap-1" role="radiogroup" aria-label="Chọn số sao">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverStars || selectedStars);
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={selectedStars === star}
                        aria-label={`${star} sao`}
                        onMouseEnter={() => setHoverStars(star)}
                        onMouseLeave={() => setHoverStars(0)}
                        onClick={() => {
                          playUiSound('tap');
                          setSelectedStars(star);
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer transition-colors"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-400 dark:text-white/25'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  maxLength={280}
                  placeholder="Chia sẻ trải nghiệm thực tế của bạn về trò chơi này..."
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#140B24] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-violet-300/45 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Gửi đánh giá</span>
                </button>
              </div>

              {reviewNotice && (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-300">
                  {reviewNotice}
                </p>
              )}
            </form>

            {allReviews.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-violet-200/70 py-2">
                Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ đánh giá cho trò chơi này!
              </p>
            ) : (
              <div className="space-y-2.5">
                {allReviews.map((rev) => {
                  const canDelete =
                    Boolean(onDeleteReview) &&
                    !rev.id.startsWith('rev-star-') &&
                    !rev.id.startsWith('rev-boat-') &&
                    !rev.id.startsWith('rev-ship-') &&
                    !rev.id.startsWith('rev-sg-') &&
                    !rev.id.startsWith('rev-ha-') &&
                    !rev.id.startsWith('rev-dn-') &&
                    (isAdmin || Boolean(currentUserUid && rev.ownerId === currentUserUid));

                  return (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#24183C]/60 px-4 py-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {rev.author}
                        </span>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-amber-500 dark:text-amber-300">
                          <span className="inline-flex items-center gap-0.5">
                            <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                            {rev.rating}.0
                          </span>
                          <span className="text-slate-400 dark:text-violet-200/50">
                            {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteReview?.(rev.id)}
                              aria-label="Xóa bình luận"
                              className="p-1 rounded-md text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </motion.article>

      <LandscapeMediaLightbox
        src={lightboxMedia?.src ?? null}
        mediaType={lightboxMedia?.type ?? 'image'}
        poster={resolvedTrailerPoster}
        alt={game.title}
        onClose={() => setLightboxMedia(null)}
      />
    </div>
  );
};
