import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronRight,
  Cpu,
  Eye,
  Film,
  Gamepad2,
  HardDrive,
  Heart,
  Maximize2,
  Pencil,
  Play,
  Send,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { CatalogGame, GameUserReview } from '../data/gameCatalog';
import { GameStats } from '../types';
import { resolveMediaSrc, useCustomMediaMap } from '../utils/mediaLibrary';
import { useAdaptiveMotion } from '../utils/motionSystem';
import { playUiSound } from '../utils/soundEffects';
import { computeGameRatingStats, formatVietnameseDate } from './GameDetailModal';
import { PortalGameId } from '../types';
import {
  exitGameFullscreen,
  LandscapeMediaLightbox,
  requestGameFullscreen,
  tryLockLandscapeOrientation,
} from './LandscapeGameViewport';

type DetailTab = 'intro' | 'photos' | 'reviews' | 'specs';

interface GameDetailPageProps {
  game: CatalogGame;
  stats?: GameStats;
  weeklyRank: number;
  isFavorite: boolean;
  userReviews: GameUserReview[];
  playerHandle: string;
  currentUserUid?: string | null;
  isAdmin?: boolean;
  onBack: () => void;
  onToggleFavorite: (gameId: string) => void;
  onSubmitReview: (gameId: string, rating: number, comment: string) => void;
  onDeleteReview?: (reviewId: string) => void;
  onEditGame?: (gameId: string) => void;
  onLaunchPlayable?: (playableId: PortalGameId) => void;
  footerNote?: string;
}

export const GameDetailPage: React.FC<GameDetailPageProps> = ({
  game,
  stats,
  weeklyRank,
  isFavorite,
  userReviews,
  playerHandle,
  currentUserUid = null,
  isAdmin = false,
  onBack,
  onToggleFavorite,
  onSubmitReview,
  onDeleteReview,
  onEditGame,
  onLaunchPlayable,
  footerNote,
}) => {
  const motionProfile = useAdaptiveMotion();
  const customMediaMap = useCustomMediaMap();
  const [activeTab, setActiveTab] = useState<DetailTab>('intro');
  const [selectedMediaIdx, setSelectedMediaIdx] = useState(0);
  const [showTrailer, setShowTrailer] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<{
    src: string;
    type: 'image' | 'video';
  } | null>(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [hoverStars, setHoverStars] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [nonPlayableNotice, setNonPlayableNotice] = useState<string | null>(null);
  const reviewsSectionRef = useRef<HTMLElement | null>(null);

  const { average, totalCount, allReviews } = computeGameRatingStats(game, userReviews);

  const resolvedCoverSrc = resolveMediaSrc(game.coverSrc, customMediaMap);
  const resolvedTrailerPoster = resolveMediaSrc(game.trailerPosterSrc || game.coverSrc, customMediaMap);

  const mediaItems = useMemo(() => {
    const items = [
      resolvedCoverSrc,
      ...game.gallerySrcs.map((src) => resolveMediaSrc(src, customMediaMap)),
    ].filter(Boolean);
    return Array.from(new Set(items));
  }, [resolvedCoverSrc, game.gallerySrcs, customMediaMap]);

  useEffect(() => {
    setActiveTab('intro');
    setSelectedMediaIdx(0);
    setShowTrailer(false);
    setLightboxMedia(null);
    setReviewNotice(null);
    setNonPlayableNotice(null);
    setReviewText('');
    setSelectedStars(5);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [game.id]);

  useEffect(() => {
    if (!lightboxMedia) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        exitGameFullscreen();
        setLightboxMedia(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxMedia]);

  const positivePct = useMemo(() => {
    if (totalCount === 0) return null;
    const positiveCount = allReviews.filter((r) => r.rating >= 4).length;
    return Math.round((positiveCount / totalCount) * 100);
  }, [allReviews, totalCount]);

  const starDistribution = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    if (allReviews.length === 0) {
      return [5, 4, 3, 2, 1].map((s) => ({ stars: s, pct: 0 }));
    }
    allReviews.forEach((r) => {
      const idx = Math.min(5, Math.max(1, Math.round(r.rating))) - 1;
      counts[idx] += 1;
    });
    return [5, 4, 3, 2, 1].map((s) => ({
      stars: s,
      pct: Math.round((counts[s - 1] / allReviews.length) * 100),
    }));
  }, [allReviews]);

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reviewText.trim();
    if (!trimmed) {
      setReviewNotice('Vui lòng viết cảm nhận trước khi gửi đánh giá.');
      return;
    }
    playUiSound('remember');
    onSubmitReview(game.id, selectedStars, trimmed);
    setReviewText('');
    setReviewNotice('Đã đăng đánh giá của bạn thành công!');
  };

  const handleFocusReviews = () => {
    playUiSound('tap');
    setActiveTab('reviews');
    window.setTimeout(() => {
      reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const openEnlargedMedia = (src: string, type: 'image' | 'video') => {
    playUiSound('tap');
    void tryLockLandscapeOrientation();
    void requestGameFullscreen();
    setLightboxMedia({ src, type });
  };

  const handlePlayNow = () => {
    if (game.playableId && onLaunchPlayable) {
      playUiSound('select');
      void requestGameFullscreen();
      onLaunchPlayable(game.playableId);
      return;
    }
    if (game.trailerUrl) {
      playUiSound('tap');
      setShowTrailer(true);
      return;
    }
    playUiSound('tap');
    setNonPlayableNotice(
      'Phiên bản chơi trực tiếp trên trình duyệt của tựa game này đang được hoàn thiện. Hãy thử ngay các game nổi bật như Hứng Tết Việt và Thuyền Xuyên Việt!'
    );
  };

  const formatCompactCount = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);

  const activeImageSrc = mediaItems[selectedMediaIdx] ?? resolvedCoverSrc;
  const viewCount = stats?.views ?? 0;
  const likeCount = stats?.likes ?? 0;
  const playCount = stats?.plays ?? 0;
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
      : 0;
  const accentColor = game.bannerAccentColor || '#FFD000';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={motionProfile.pageTransition}
      className="min-h-screen bg-[#DC1C1C] text-white flex flex-col"
    >
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6 flex-1">
        {/* Top Breadcrumb + Back Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Đường dẫn trang"
            className="flex items-center gap-1.5 text-xs sm:text-sm text-white/85 flex-wrap"
          >
            <button
              type="button"
              onClick={() => {
                playUiSound('tap');
                onBack();
              }}
              className="hover:underline font-semibold cursor-pointer"
            >
              Trang chủ
            </button>
            <ChevronRight className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            <span>{game.genre}</span>
            <ChevronRight className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            <span className="font-bold text-white">{game.title}</span>
          </nav>

          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              onBack();
            }}
            className="btn-portal btn-icon-nudge min-h-[38px] px-4 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowLeft className="btn-icon w-4 h-4" aria-hidden="true" />
            <span>Quay Lại</span>
          </button>
        </div>

        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Game Cover Image + Thumbnail Gallery */}
          <div className="lg:col-span-4 space-y-3">
            <div className="relative aspect-square sm:aspect-[4/3] lg:aspect-square rounded-3xl overflow-hidden bg-black/40 border-2 border-white/20 shadow-xl group">
              {showTrailer && game.trailerUrl ? (
                <>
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
                  <button
                    type="button"
                    onClick={() => openEnlargedMedia(game.trailerUrl!, 'video')}
                    aria-label="Phóng to video xoay ngang"
                    className="btn-tactile absolute top-3 right-3 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer transition-opacity"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <img
                    src={activeImageSrc}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    onClick={() => openEnlargedMedia(activeImageSrc, 'image')}
                    className={`w-full h-full ${bannerFitClass} ${bannerPositionClass} cursor-zoom-in`}
                  />
                  {overlayOpacity > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `linear-gradient(to top, rgba(0,0,0,${overlayOpacity}) 0%, rgba(0,0,0,${overlayOpacity * 0.35}) 60%, transparent 100%)`,
                      }}
                    />
                  )}
                  {game.bannerBadgeText && (
                    <span
                      className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black uppercase text-slate-950 shadow-md"
                      style={{ backgroundColor: accentColor }}
                    >
                      {game.bannerBadgeText}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => openEnlargedMedia(activeImageSrc, 'image')}
                    aria-label="Phóng to ảnh bìa"
                    className="btn-tactile absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center opacity-80 group-hover:opacity-100 cursor-pointer transition-opacity"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {mediaItems.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {mediaItems.slice(0, 3).map((src, idx) => (
                  <button
                    key={`${game.id}-thumb-${idx}`}
                    type="button"
                    onClick={() => {
                      playUiSound('tap');
                      setShowTrailer(false);
                      setSelectedMediaIdx(idx);
                    }}
                    className={`aspect-[16/10] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      !showTrailer && selectedMediaIdx === idx
                        ? 'border-amber-300 scale-[1.03]'
                        : 'border-white/25 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`${game.title} ảnh ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Center Column: Title, Chips, Rating & Info */}
          <div className="lg:col-span-5 space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-black uppercase tracking-tight leading-[1.08] text-white">
              {game.title}
            </h1>

            {/* White Pill Tags */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1 rounded-full bg-white text-slate-900 text-xs font-bold shadow-sm">
                {game.genre}
              </span>
              <span className="px-3.5 py-1 rounded-full bg-white text-slate-900 text-xs font-bold shadow-sm">
                Việt Nam
              </span>
              <span className="px-3.5 py-1 rounded-full bg-white text-slate-900 text-xs font-bold shadow-sm">
                {game.platforms[0] ?? 'Web'}
              </span>
            </div>

            {/* Rating White Box + Positive Percentage */}
            <div className="flex flex-wrap items-center gap-5 pt-1">
              <div className="space-y-1">
                <div className="bg-white rounded-2xl px-4 py-2 text-slate-900 inline-flex items-center gap-2 shadow-md">
                  <Star className="w-7 h-7 fill-amber-400 text-amber-400" aria-hidden="true" />
                  <span className="font-display text-3xl font-black tabular-nums">
                    {totalCount > 0 ? average : '—'}
                  </span>
                </div>
                <p className="text-xs text-white/90 font-medium pl-1">
                  {totalCount > 0
                    ? `(${formatCompactCount(totalCount)} đánh giá)`
                    : 'Chưa có đánh giá'}
                </p>
              </div>

              <div>
                <div className="font-display text-2xl sm:text-3xl font-black tabular-nums">
                  {positivePct !== null ? `${positivePct}%` : 'Chưa có'}
                </div>
                <p className="text-xs sm:text-sm text-white/90 font-medium">
                  {positivePct !== null ? 'Đánh giá tích cực' : 'Hãy đánh giá đầu tiên'}
                </p>
              </div>
            </div>

            {/* Live Engagement Stats Strip */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl bg-black/20 border border-white/15 px-3 py-2">
                <div className="flex items-center gap-1 text-[11px] text-white/80 font-semibold">
                  <Eye className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Truy cập</span>
                </div>
                <div className="font-mono text-base font-black tabular-nums text-white mt-0.5">
                  {formatCompactCount(viewCount)}
                </div>
              </div>
              <div className="rounded-xl bg-black/20 border border-white/15 px-3 py-2">
                <div className="flex items-center gap-1 text-[11px] text-white/80 font-semibold">
                  <Heart className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                  <span>Lượt thích</span>
                </div>
                <div className="font-mono text-base font-black tabular-nums text-white mt-0.5">
                  {formatCompactCount(likeCount)}
                </div>
              </div>
              <div className="rounded-xl bg-black/20 border border-white/15 px-3 py-2">
                <div className="flex items-center gap-1 text-[11px] text-white/80 font-semibold">
                  <Gamepad2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Lượt chơi</span>
                </div>
                <div className="font-mono text-base font-black tabular-nums text-white mt-0.5">
                  {formatCompactCount(playCount)}
                </div>
              </div>
            </div>

            {/* Developer / Release / Storage / Platform List */}
            <dl className="space-y-1.5 text-sm pt-1">
              <div className="flex items-center gap-2">
                <dt className="text-white/85">Nhà phát triển:</dt>
                <dd className="font-extrabold uppercase">{game.publisher}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-white/85">Ngày phát hành:</dt>
                <dd className="font-extrabold font-mono tabular-nums">
                  {formatVietnameseDate(game.releaseDate)}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-white/85">Dung lượng:</dt>
                <dd className="font-extrabold">
                  {game.requirements?.storage || '30MB'}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-white/85">Nền tảng:</dt>
                <dd className="font-extrabold">Web</dd>
              </div>
            </dl>
          </div>

          {/* Right Column: Action Buttons Stack */}
          <div className="lg:col-span-3 flex flex-col gap-3 pt-1">
            <button
              type="button"
              onClick={handlePlayNow}
              className="btn-portal btn-sheen btn-icon-nudge w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#FFAE00] hover:bg-[#FFC226] text-white font-display text-base font-extrabold shadow-md inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Play className="btn-icon w-4 h-4 fill-current" aria-hidden="true" />
              <span>{game.playableId ? 'Chơi Ngay' : 'Khám Phá Game'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playUiSound('select');
                onToggleFavorite(game.id);
              }}
              aria-pressed={isFavorite}
              className={`btn-portal btn-icon-nudge w-full min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-sm shadow inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                isFavorite
                  ? 'bg-rose-950 text-amber-200 border border-amber-300/60'
                  : 'bg-[#FFF9E6] hover:bg-white text-[#B80D0D]'
              }`}
            >
              <Heart
                className={`btn-icon w-4 h-4 ${isFavorite ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isFavorite ? 'Đã yêu thích' : 'Thêm vào yêu thích'} ({formatCompactCount(likeCount)})
              </span>
            </button>

            <button
              type="button"
              onClick={handleFocusReviews}
              className="btn-portal btn-icon-nudge w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FDE68A] hover:bg-[#FEF08A] text-[#92400E] font-extrabold text-sm shadow inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Star className="btn-icon w-4 h-4 fill-amber-500 text-amber-500" aria-hidden="true" />
              <span>ĐÁNH GIÁ</span>
            </button>

            {game.trailerUrl && (
              <button
                type="button"
                onClick={() => {
                  playUiSound('tap');
                  setShowTrailer((v) => !v);
                }}
                className="btn-portal btn-icon-nudge w-full min-h-[40px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Film className="btn-icon w-4 h-4" aria-hidden="true" />
                <span>{showTrailer ? 'Xem Ảnh Bìa' : 'Xem Trailer'}</span>
              </button>
            )}

            {isAdmin && onEditGame && (
              <button
                type="button"
                onClick={() => {
                  playUiSound('select');
                  onEditGame(game.id);
                }}
                className="btn-portal btn-icon-nudge w-full min-h-[40px] px-4 py-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil className="btn-icon w-3.5 h-3.5" aria-hidden="true" />
                <span>Chỉnh sửa game</span>
              </button>
            )}
          </div>
        </section>

        {nonPlayableNotice && (
          <div className="rounded-2xl bg-black/25 border border-white/25 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-100">
            {nonPlayableNotice}
          </div>
        )}

        {/* Horizontal Tab Navigation matching Image 4 */}
        <div className="border-b border-white/30 flex items-center gap-5 sm:gap-8 overflow-x-auto">
          {(
            [
              { id: 'intro', label: 'Giới Thiệu' },
              { id: 'photos', label: 'Ảnh Chụp' },
              { id: 'reviews', label: `Đánh Giá (${formatCompactCount(totalCount)})` },
              { id: 'specs', label: 'Cấu Hình' },
            ] as { id: DetailTab; label: string }[]
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playUiSound('tap');
                  setActiveTab(t.id);
                }}
                className={`btn-portal py-3 text-sm sm:text-base font-bold whitespace-nowrap border-b-[3px] transition-colors cursor-pointer ${
                  active
                    ? 'border-white text-white'
                    : 'border-transparent text-white/75 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Active Tab Body */}
        {activeTab === 'intro' && (
          <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center py-2">
            <div className="md:col-span-7 space-y-4 text-sm sm:text-base leading-relaxed text-white/95">
              <p>{game.fullDescription}</p>
              <p className="text-white/90">
                Với đồ họa đậm chất Việt Nam, cốt truyện ý nghĩa và lối chơi cuốn hút, {game.title} hứa hẹn mang đến những giây phút giải trí tuyệt vời!
              </p>
            </div>

            <div className="md:col-span-5">
              <div className="rounded-3xl bg-white text-slate-950 px-6 py-8 text-center shadow-xl">
                <div className="font-display text-4xl sm:text-5xl font-black uppercase tracking-tight leading-none">
                  #{weeklyRank} GAMES
                  <br />
                  CỦA TUẦN
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'photos' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-2">
            {mediaItems.map((src, i) => (
              <button
                key={`${game.id}-photo-${i}`}
                type="button"
                onClick={() => {
                  setShowTrailer(false);
                  setSelectedMediaIdx(i);
                  openEnlargedMedia(src, 'image');
                }}
                className="btn-tactile aspect-[16/10] rounded-2xl overflow-hidden border-2 border-white/25 hover:border-amber-300 bg-black/30 cursor-pointer transition-all"
              >
                <img
                  src={src}
                  alt={`${game.title} ảnh chụp ${i + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </section>
        )}

        {activeTab === 'specs' && (
          <section className="rounded-3xl bg-white text-slate-900 p-5 sm:p-6 shadow-xl space-y-3">
            <h2 className="font-display text-lg font-extrabold inline-flex items-center gap-2 text-[#B80D0D]">
              <Cpu className="w-5 h-5" aria-hidden="true" />
              <span>Cấu Hình Yêu Cầu (Chơi trực tiếp trên Web)</span>
            </h2>
            <dl className="divide-y divide-slate-200 text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Hệ điều hành</dt>
                <dd className="font-bold text-right">
                  {game.requirements?.os || 'Windows 10 / macOS / Android / iOS (Trình duyệt Web)'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Vi xử lý</dt>
                <dd className="font-bold text-right">
                  {game.requirements?.cpu || 'Dual-Core 2.0GHz trở lên'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">RAM</dt>
                <dd className="font-bold font-mono text-right">
                  {game.requirements?.ram || '4 GB'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Đồ họa</dt>
                <dd className="font-bold text-right">
                  {game.requirements?.gpu || 'WebGL 2.0 hỗ trợ tăng tốc phần cứng'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 inline-flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4" aria-hidden="true" />
                  <span>Dung lượng bộ nhớ đệm</span>
                </dt>
                <dd className="font-bold font-mono text-right">
                  {game.requirements?.storage || '30 MB'}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* Review Submission Composer (shown inside Reviews tab or when writing review) */}
        {activeTab === 'reviews' && (
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-3xl bg-white text-slate-900 p-5 sm:p-6 shadow-xl space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[#B80D0D] inline-flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                <span>Viết đánh giá với tên {playerHandle}</span>
              </span>
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Chọn số sao">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= (hoverStars || selectedStars);
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverStars(star)}
                      onMouseLeave={() => setHoverStars(0)}
                      onClick={() => {
                        playUiSound('tap');
                        setSelectedStars(star);
                      }}
                      aria-label={`${star} sao`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          active ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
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
                placeholder="Chia sẻ cảm nhận của bạn về trò chơi này..."
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-100 border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DC1C1C]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#DC1C1C] hover:bg-[#B80D0D] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Gửi Đánh Giá</span>
              </button>
            </div>
            {reviewNotice && (
              <p className="text-xs font-bold text-emerald-600">{reviewNotice}</p>
            )}
          </form>
        )}

        {/* Bottom White Player Reviews Card matching Image 4 */}
        <section
          ref={reviewsSectionRef}
          aria-label="Đánh Giá Của Người Chơi"
          className="rounded-3xl bg-white text-slate-900 p-5 sm:p-7 shadow-xl space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-black text-slate-950">
              Đánh Giá Của Người Chơi
            </h2>
            <button
              type="button"
              onClick={handleFocusReviews}
              className="text-xs sm:text-sm font-extrabold text-[#DC1C1C] hover:underline cursor-pointer"
            >
              Xem tất cả →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Left Rating Summary & Bars */}
            <div className="md:col-span-4 md:border-r md:border-slate-200 md:pr-6 space-y-3">
              <div className="flex items-baseline gap-1 font-display">
                <span className="text-4xl font-black text-[#DC1C1C] tabular-nums">
                  {totalCount > 0 ? average : '0'}
                </span>
                <span className="text-2xl font-bold text-slate-500">/5</span>
              </div>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-5 h-5 ${
                      totalCount > 0 && s <= Math.round(average)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-slate-500">
                {totalCount > 0
                  ? `(${formatCompactCount(totalCount)} đánh giá)`
                  : 'Chưa có đánh giá'}
              </p>

              <div className="space-y-2 pt-2">
                {starDistribution.map((row) => (
                  <div key={row.stars} className="flex items-center gap-2 text-xs">
                    <span className="w-10 text-slate-600 shrink-0">{row.stars} sao</span>
                    <div className="flex-1 h-2.5 rounded-full bg-amber-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-slate-500">
                      {row.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Review Cards */}
            <div className="md:col-span-8 space-y-4">
              {allReviews.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  Chưa có bình luận nào. Nhấn nút ★ ĐÁNH GIÁ để chia sẻ cảm nhận đầu tiên!
                </p>
              ) : (
                (activeTab === 'reviews' ? allReviews : allReviews.slice(0, 3)).map((rev, idx) => {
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
                      className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                    >
                      <div
                        className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-bold text-xs text-slate-900 ${
                          idx % 2 === 0 ? 'bg-orange-200' : 'bg-rose-200'
                        }`}
                      >
                        {rev.author.replace(/^@/, '').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900">
                            {rev.author}
                          </span>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span>{new Date(rev.createdAt).toLocaleDateString('vi-VN')}</span>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteReview?.(rev.id)}
                                aria-label="Xóa bình luận"
                                className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= rev.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        <footer className="pt-4 pb-2 text-center text-xs text-white/90 font-medium">
          {footerNote?.trim() || '© 2026 ZÌ NÈ GAMES. All rights reserved.'}
        </footer>
      </div>

      <LandscapeMediaLightbox
        src={lightboxMedia?.src ?? null}
        mediaType={lightboxMedia?.type ?? 'image'}
        poster={resolvedTrailerPoster}
        alt={game.title}
        onClose={() => setLightboxMedia(null)}
      />
    </motion.div>
  );
};
