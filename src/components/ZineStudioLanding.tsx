import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Crown,
  Gamepad2,
  Gift,
  Globe,
  HelpCircle,
  Home,
  Info,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Pencil,
  Pin,
  Play,
  RefreshCw,
  Settings,
  ShieldCheck,
  TicketPercent,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { resolveMediaSrc, useCustomMediaMap } from '../utils/mediaLibrary';
import { sanitizeSafeUrl } from '../utils/handleUtils';
import { GoogleGIcon } from './GoogleGIcon';
import { VIETNAM_FLAG_ICON_SRC, VietnamVerifiedBadge } from './VietnameseQuizModal';
import { CatalogGame } from '../data/gameCatalog';
import {
  BulletinPost,
  EncyclopediaConfig,
  GameStats,
  MemberBadge,
  MinigameAppState,
  PortalGameId,
  PromoCodeRecord,
  RedeemedGiftRecord,
  SitePortalConfig,
  WEB_VERSION,
} from '../types';
import { useLanguage } from '../i18n/translations';
import { GAME_UNLOCK_COST_COINS, isBadgePlusActive, isGameUnlocked } from '../services/hubService';
import { BlackTickBadge, PlusBadge } from './MembershipBadges';
import { CommunityFeed } from './CommunityFeed';
import {
  CONTACT_REASON_OPTIONS,
  ContactReason,
  fetchSiteGameSummary,
  fetchSiteVisitorSnapshot,
  recordSiteVisitOnce,
  SiteGameSummary,
  SiteVisitorSnapshot,
  startSitePresenceHeartbeat,
  submitContactMessage,
} from '../services/siteService';
import {
  isPromoExhausted,
  isPromoExpired,
  loadSavedVoucherCodes,
  saveVoucherCodeLocally,
} from '../services/promoService';
import { getSeasonMeta, SeasonalDecoration } from './SeasonalDecoration';
import {
  getVoucherHeroValue,
  VoucherCountdown,
  VoucherTicketCard,
} from './VoucherTicketCard';
import { AnimatedHeartButton, DayNightToggle } from './InteractiveControls';

interface ZineStudioLandingProps {
  catalogGames: CatalogGame[];
  siteConfig: SitePortalConfig;
  encyclopedia: EncyclopediaConfig;
  publicVouchers: PromoCodeRecord[];
  equippedGift?: RedeemedGiftRecord;
  gameStatsById: Record<string, GameStats>;
  userEmail: string | null;
  userDisplayName: string;
  userPhotoUrl: string | null;
  vietnamVerified?: boolean;
  favoriteGameIds?: string[];
  themeMode?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onToggleFavorite?: (gameId: string) => void;
  isAdmin: boolean;
  authBusy: boolean;
  authError?: string | null;
  onDismissAuthError?: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onOpenVietnamQuiz: () => void;
  onOpenPromoModal: (initialCode?: string) => void;
  onPlayGame: (playableId: PortalGameId) => void;
  onOpenGameDetail: (gameId: string) => void;
  onOpenCatalog: () => void;
  onOpenAdmin: (editGameId?: string) => void;
  onOpenEncyclopediaEditor?: () => void;
  onOpenCodesEditor?: () => void;
  featuredPlusMembers?: MemberBadge[];
  publicMemberBadges?: MemberBadge[];
  myMemberBadge?: MemberBadge | null;
  bulletins?: BulletinPost[];
  onOpenBulletinsAdmin?: () => void;
  appState?: MinigameAppState;
  firebaseUser?: User | null;
  userFullName?: string;
  onOpenHub?: () => void;
  onOpenPlus?: () => void;
  onOpenDsphu?: () => void;
  onOpenNews?: () => void;
  onOpenTerms?: () => void;
}

type SectionAnchor = 'vouchers' | 'about' | 'games' | 'community' | 'stats' | 'contact';

const OFFICIAL_GAME_ORDER: PortalGameId[] = ['starcatcher', 'boat', 'luckywheel'];

const NAV_ITEMS: { id: SectionAnchor; label: string }[] = [
  { id: 'vouchers', label: 'Voucher' },
  { id: 'about', label: 'Thông Tin DSPHU' },
  { id: 'games', label: 'Chơi game' },
  { id: 'community', label: 'Cộng đồng' },
  { id: 'stats', label: 'Trực tiếp' },
  { id: 'contact', label: 'Liên hệ' },
];

const EASE_ENTER = [0.16, 1, 0.3, 1] as const;
const EASE_EXIT = [0.4, 0, 1, 1] as const;
const SPRING_UI = { type: 'spring' as const, stiffness: 420, damping: 30 };
const SPRING_JELLY = { type: 'spring' as const, stiffness: 440, damping: 18, mass: 0.74 };

function formatCount(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '0';
  return val.toLocaleString('vi-VN');
}

/** Count-up number animation (nhảy số) respecting prefers-reduced-motion */
const AnimatedCounter: React.FC<{
  value: number | null | undefined;
  fallback?: string;
  className?: string;
}> = ({ value, fallback = 'Chưa có', className = '' }) => {
  const prefersReduced = useReducedMotion();
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const [displayValue, setDisplayValue] = useState<number>(numeric ?? 0);
  const prevValueRef = useRef<number>(0);

  useEffect(() => {
    if (numeric === null) return;
    if (prefersReduced) {
      setDisplayValue(numeric);
      prevValueRef.current = numeric;
      return;
    }
    const startVal = prevValueRef.current === numeric ? 0 : prevValueRef.current;
    const controls = animate(startVal, numeric, {
      duration: 0.65,
      ease: EASE_ENTER,
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });
    prevValueRef.current = numeric;
    return () => controls.stop();
  }, [numeric, prefersReduced]);

  if (numeric === null) return <span className={className}>{fallback}</span>;
  return <span className={`site-nums ${className}`}>{displayValue.toLocaleString('vi-VN')}</span>;
};

/** Subtle editorial text reveal */
const RevealBlock: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.14 }}
    transition={{ duration: 0.34, delay, ease: EASE_ENTER }}
    className={className}
  >
    {children}
  </motion.div>
);

function isIconUrl(icon: string): boolean {
  return (
    icon.startsWith('data:image/') ||
    icon.startsWith('https://') ||
    icon.startsWith('http://') ||
    icon.startsWith('/')
  );
}

const GiftDecorationMark: React.FC<{ gift: RedeemedGiftRecord; size?: 'sm' | 'md' }> = ({
  gift,
  size = 'sm',
}) => {
  const box = size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';
  if (gift.giftImage) {
    return (
      <img
        src={gift.giftImage}
        alt={gift.giftName || gift.title}
        title={gift.giftName || gift.title}
        className={`${box} rounded-md object-cover border border-[#8952E8]/30 shrink-0`}
      />
    );
  }
  if (gift.giftIcon && isIconUrl(gift.giftIcon)) {
    return (
      <img
        src={gift.giftIcon}
        alt={gift.giftName || gift.title}
        title={gift.giftName || gift.title}
        className={`${box} rounded-md object-contain shrink-0`}
      />
    );
  }
  if (gift.giftIcon) {
    return (
      <span
        title={gift.giftName || gift.title}
        className={size === 'sm' ? 'text-[16px] leading-none shrink-0' : 'text-[18px] leading-none shrink-0'}
      >
        {gift.giftIcon}
      </span>
    );
  }
  return <Gift className={`${size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} text-[#8952E8] shrink-0`} />;
};

export const ZineStudioLanding: React.FC<ZineStudioLandingProps> = ({
  catalogGames,
  siteConfig,
  encyclopedia,
  publicVouchers,
  equippedGift,
  gameStatsById,
  userEmail,
  userDisplayName,
  userPhotoUrl,
  vietnamVerified = false,
  favoriteGameIds = [],
  themeMode = 'light',
  onToggleTheme,
  onToggleFavorite,
  isAdmin,
  authBusy,
  authError = null,
  onDismissAuthError,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenSettings,
  onOpenGuide,
  onOpenVietnamQuiz,
  onOpenPromoModal,
  onPlayGame,
  onOpenGameDetail,
  onOpenAdmin,
  onOpenEncyclopediaEditor,
  onOpenCodesEditor,
  featuredPlusMembers = [],
  publicMemberBadges = [],
  myMemberBadge = null,
  bulletins = [],
  onOpenBulletinsAdmin,
  appState,
  firebaseUser = null,
  userFullName = '',
  onOpenHub,
  onOpenPlus,
  onOpenDsphu,
  onOpenNews,
  onOpenTerms,
}) => {
  const { lang, t, toggleLang } = useLanguage();
  const isDark = themeMode === 'dark';
  const customMediaMap = useCustomMediaMap();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const [copiedVoucherCode, setCopiedVoucherCode] = useState<string | null>(null);
  const [savedVoucherCodes, setSavedVoucherCodes] = useState<string[]>(() =>
    loadSavedVoucherCodes()
  );
  const [topBannerDismissed, setTopBannerDismissed] = useState(false);
  const [exitVoucherOpen, setExitVoucherOpen] = useState(false);
  const [wikiTab, setWikiTab] = useState<'overview' | 'games' | 'craft' | 'refs'>('overview');
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const mountedAtRef = useRef<number>(Date.now());

  const activePublicVouchers = useMemo(
    () => publicVouchers.filter((v) => !isPromoExpired(v) && !isPromoExhausted(v)),
    [publicVouchers]
  );
  const topPublicVoucher = activePublicVouchers[0] ?? publicVouchers[0] ?? null;
  const topActiveVoucher = activePublicVouchers[0] ?? null;
  const showTopBanner = !topBannerDismissed && Boolean(topActiveVoucher);
  const seasonMeta = getSeasonMeta(siteConfig.seasonTheme);

  const pinnedBulletins = useMemo(() => {
    const pinned = bulletins.filter((b) => b.pinned);
    return pinned.length > 0 ? pinned.slice(0, 3) : bulletins.slice(0, 1);
  }, [bulletins]);
  const hasExplicitPinned = bulletins.some((b) => b.pinned);

  // Exit-intent voucher popup (only after 10s dwell, once per session)
  useEffect(() => {
    if (!topActiveVoucher) return;
    const EXIT_KEY = 'zine_exit_voucher_shown';
    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY > 12) return;
      if (Date.now() - mountedAtRef.current < 10_000) return;
      try {
        if (window.sessionStorage.getItem(EXIT_KEY) === '1') return;
        window.sessionStorage.setItem(EXIT_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setExitVoucherOpen(true);
    };
    document.addEventListener('mouseleave', handleMouseLeave);
    return () => document.removeEventListener('mouseleave', handleMouseLeave);
  }, [topActiveVoucher]);

  const handleCopyVoucher = (code: string) => {
    void navigator.clipboard?.writeText(code).catch(() => {});
    const nextSaved = saveVoucherCodeLocally(code);
    setSavedVoucherCodes(nextSaved);
    setCopiedVoucherCode(code);
    window.setTimeout(() => setCopiedVoucherCode((c) => (c === code ? null : c)), 1800);
  };

  // Live Firestore snapshots
  const [visitors, setVisitors] = useState<SiteVisitorSnapshot | null>(null);
  const [gameSummary, setGameSummary] = useState<SiteGameSummary | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsStatus, setStatsStatus] = useState('');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  // Private contact form state (GoDaddy Airo glowing composer)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [reason, setReason] = useState<ContactReason>('games');
  const [message, setMessage] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorField, setFormErrorField] = useState<
    'name' | 'email' | 'link' | 'message' | 'privacy' | 'general' | null
  >(null);
  const [formSent, setFormSent] = useState(false);

  // Strictly display ONLY the 3 official games requested by user
  const officialGames = useMemo(() => {
    const byPlayable = new Map<PortalGameId, CatalogGame>();
    catalogGames.forEach((g) => {
      if (g.playableId && OFFICIAL_GAME_ORDER.includes(g.playableId)) {
        byPlayable.set(g.playableId, g);
      }
    });
    return OFFICIAL_GAME_ORDER.map((id) => byPlayable.get(id)).filter(
      (g): g is CatalogGame => Boolean(g)
    );
  }, [catalogGames]);

  const featuredGame = officialGames[0];

  const siteName = siteConfig.siteName?.trim() || 'Zì Nè Games';
  const heroEyebrow = siteConfig.heroTitlePrefix?.trim() || 'STUDIO TRÒ CHƠI WEB · DSPHU';
  const footerCopyright = siteConfig.footerNote?.trim() || '© 2026 Zì Nè Studio · Đình Phú';

  const markImageFailed = (id: string) => {
    setFailedImageIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const scrollTo = (id: SectionAnchor) => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const loadStats = async (announce = false) => {
    setStatsLoading(true);
    if (announce) setStatsStatus('Đang tải lại số liệu cộng đồng.');
    try {
      const [vis, gs] = await Promise.all([
        fetchSiteVisitorSnapshot().catch(() => null),
        fetchSiteGameSummary().catch(() => null),
      ]);
      setVisitors(vis);
      setGameSummary(gs);
      if (announce) setStatsStatus('Đã cập nhật số liệu cộng đồng.');
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen && !accountMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setAccountMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [mobileMenuOpen, accountMenuOpen]);

  useEffect(() => {
    void recordSiteVisitOnce();
    const stopPresence = startSitePresenceHeartbeat('/');
    void loadStats(false);
    return () => stopPresence();
  }, []);

  const clearFieldError = (
    field: 'name' | 'email' | 'link' | 'message' | 'privacy' | 'general'
  ) => {
    if (formSent) setFormSent(false);
    if (formErrorField === field) {
      setFormError(null);
      setFormErrorField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormSent(false);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedLink = link.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 1 || trimmedName.length > 100) {
      setFormErrorField('name');
      setFormError('Vui lòng nhập tên của bạn (tối đa 100 ký tự).');
      document.getElementById('zn-name')?.focus();
      return;
    }
    if (
      trimmedEmail &&
      (trimmedEmail.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail))
    ) {
      setFormErrorField('email');
      setFormError('Địa chỉ email không đúng định dạng.');
      document.getElementById('zn-email')?.focus();
      return;
    }
    if (
      trimmedLink &&
      (trimmedLink.length > 300 ||
        !(trimmedLink.startsWith('https://') || trimmedLink.startsWith('http://')))
    ) {
      setFormErrorField('link');
      setFormError('Liên kết cần bắt đầu bằng https:// hoặc http://.');
      document.getElementById('zn-link')?.focus();
      return;
    }
    if (trimmedMessage.length < 5 || trimmedMessage.length > 1500) {
      setFormErrorField('message');
      setFormError('Lời nhắn cần có từ 5 đến 1.500 ký tự.');
      document.getElementById('zn-msg')?.focus();
      return;
    }
    if (!privacyAccepted) {
      setFormErrorField('privacy');
      setFormError('Vui lòng xác nhận đồng ý lưu trữ lời nhắn riêng tư.');
      document.getElementById('zn-privacy')?.focus();
      return;
    }

    setFormError(null);
    setFormErrorField(null);
    setSubmitting(true);
    try {
      await submitContactMessage({
        name,
        email,
        link,
        reason,
        message,
        privacyAccepted,
        honeypot,
      });
      setFormSent(true);
      setName('');
      setEmail('');
      setLink('');
      setReason('games');
      setMessage('');
      setPrivacyAccepted(false);
    } catch (err) {
      setFormErrorField('general');
      setFormError(
        err instanceof Error ? err.message : 'Không thể gửi lời nhắn lúc này. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const dailyPoints = visitors?.recentDaily ?? [];
  const maxDailyPv = Math.max(1, ...dailyPoints.map((p) => p.pageViews));
  const primaryDisplayName = (userFullName && userFullName.trim()) || userDisplayName || userEmail || '';
  const accountInitial = (primaryDisplayName || 'U').replace(/^@/, '').trim().charAt(0).toUpperCase();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8F7F4] dark:bg-[#0F1014] text-[#111111] dark:text-[#F5F5F7] selection:bg-[#8952E8] selection:text-[#FFFFFF] transition-colors duration-200">
        <a href="#main-content" className="site-skip-link">
          Bỏ qua tới nội dung chính
        </a>

        {/* Seasonal subtle GPU-composited decoration */}
        <SeasonalDecoration theme={siteConfig.seasonTheme} />

        {/* Slim Top Announcement Bar (Voucher & Seasonal accent) */}
        {showTopBanner && topActiveVoucher && (
          <div
            role="region"
            aria-label="Thông báo mã ưu đãi nổi bật"
            className={`${seasonMeta.bannerBg} ${seasonMeta.bannerText} relative z-50 border-b border-black/10`}
          >
            <div className="max-w-[1360px] mx-auto px-3 sm:px-8 lg:px-12 min-h-[38px] py-1.5 flex items-center justify-between gap-2 text-[12px]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <TicketPercent className="w-3.5 h-3.5 shrink-0 opacity-95" aria-hidden="true" />
                <p className="truncate font-medium">
                  <strong className="font-extrabold">
                    {getVoucherHeroValue(topActiveVoucher).big}
                  </strong>{' '}
                  <span className="hidden sm:inline">· {topActiveVoucher.title}</span>{' '}
                  <span className="font-mono font-bold bg-black/20 px-1.5 py-0.5 rounded ml-1">
                    {topActiveVoucher.code}
                  </span>
                </p>
                {topActiveVoucher.expiresAtMs > 0 && (
                  <VoucherCountdown
                    expiresAtMs={topActiveVoucher.expiresAtMs}
                    className="hidden md:inline-flex text-[11px] font-bold bg-black/20 px-2 py-0.5 rounded shrink-0"
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyVoucher(topActiveVoucher.code)}
                  className="px-2.5 py-1 rounded-md bg-white/18 hover:bg-white/28 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {copiedVoucherCode === topActiveVoucher.code ||
                  savedVoucherCodes.includes(topActiveVoucher.code) ? (
                    <>
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>Đã lưu</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPromoModal(topActiveVoucher.code)}
                  className="px-2.5 py-1 rounded-md bg-white text-[#111111] hover:bg-white/90 font-extrabold text-[11px] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Dùng ngay
                </button>
                <button
                  type="button"
                  aria-label="Đóng thanh thông báo ưu đãi"
                  onClick={() => setTopBannerDismissed(true)}
                  className="p-1 rounded hover:bg-white/20 text-white/90 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* COMPACT EDITORIAL HEADER (Google-clean 3-zone bar) */}
        <header
          className={`sticky top-0 z-50 transition-[background-color,border-color] duration-200 ${
            scrolled
              ? 'bg-[#F8F7F4]/95 dark:bg-[#0F1014]/95 md:backdrop-blur-md border-b border-[#111111]/10 dark:border-white/10'
              : 'bg-[#F8F7F4]/92 dark:bg-[#0F1014]/92 border-b border-transparent'
          }`}
        >
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-3">
            {/* Logo left */}
            <motion.a
              href="#top"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_UI}
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2.5 shrink-0 whitespace-nowrap rounded-sm"
            >
              {siteConfig.logoUrl ? (
                <img
                  src={resolveMediaSrc(siteConfig.logoUrl, customMediaMap)}
                  alt={siteName}
                  className="w-8 h-8 rounded-[9px] object-cover border border-[#111111]/10 dark:border-white/15"
                />
              ) : (
                <span className="w-8 h-8 rounded-[9px] bg-[#24104F] text-[#FFFFFF] inline-flex items-center justify-center font-bold">
                  Z
                </span>
              )}
              <span className="site-display text-[19px] font-bold tracking-[-0.02em] text-[#111111] dark:text-[#F5F5F7]">
                {siteName}
              </span>
            </motion.a>

            {/* Centered clean single-line nav links with dedicated Trang chủ tab */}
            <nav
              aria-label="Điều hướng chính"
              className="hidden lg:flex items-center gap-1.5 xl:gap-2.5"
            >
              <button
                type="button"
                aria-current="page"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B63F6]/10 dark:bg-[#0B63F6]/25 text-[#0B63F6] dark:text-sky-300 text-[13px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.common.home}</span>
              </button>
              {onOpenHub && (
                <button
                  type="button"
                  onClick={onOpenHub}
                  className="site-nav-link px-2 py-1 text-[13px] font-semibold text-[#0B63F6] dark:text-sky-400 hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.nav.hub}
                </button>
              )}
              {onOpenNews && (
                <button
                  type="button"
                  onClick={onOpenNews}
                  className="site-nav-link px-2 py-1 text-[13px] font-semibold text-[#0E7B73] dark:text-[#4FD1C5] hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="xl:hidden">{lang === 'en' ? 'Events' : 'Bản tin'}</span>
                  <span className="hidden xl:inline">{t.nav.newsBulletin}</span>
                </button>
              )}
              {onOpenPlus && (
                <button
                  type="button"
                  onClick={onOpenPlus}
                  className="site-nav-link px-2 py-1 text-[13px] font-semibold text-[#0B63F6] dark:text-sky-400 inline-flex items-center gap-1 hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="xl:hidden">PLUS</span>
                  <span className="hidden xl:inline">{t.nav.plus}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => scrollTo('vouchers')}
                className="site-nav-link px-2 py-1 text-[13px] font-medium text-[#464250] dark:text-[#C5C7D4] hover:text-[#111111] dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.nav.vouchers}
              </button>
              <button
                type="button"
                onClick={() => (onOpenDsphu ? onOpenDsphu() : scrollTo('about'))}
                className="site-nav-link px-2 py-1 text-[13px] font-medium text-[#464250] dark:text-[#C5C7D4] hover:text-[#111111] dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="xl:hidden">DSPHU</span>
                <span className="hidden xl:inline">{t.nav.dsphu}</span>
              </button>
              <button
                type="button"
                onClick={() => scrollTo('games')}
                className="hidden xl:inline-flex site-nav-link px-2 py-1 text-[13px] font-medium text-[#464250] dark:text-[#C5C7D4] hover:text-[#111111] dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                {lang === 'en' ? t.nav.games : 'Chơi game'}
              </button>
              <button
                type="button"
                onClick={() => scrollTo('community')}
                className="site-nav-link px-2 py-1 text-[13px] font-medium text-[#464250] dark:text-[#C5C7D4] hover:text-[#111111] dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.nav.community}
              </button>
              <button
                type="button"
                onClick={toggleLang}
                aria-label={t.common.language}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0B63F6] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Globe className="w-3.5 h-3.5 text-[#0B63F6]" aria-hidden="true" />
                <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
              </button>
            </nav>

            {/* Right controls: Login / Account + Admin quick link + Primary CTA pill */}
            <div className="flex items-center gap-2.5 shrink-0">
              {userEmail ? (
                <div ref={accountMenuRef} className="relative hidden sm:block">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_UI}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setAccountMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-2 min-h-[44px] pl-1.5 pr-3.5 rounded-full bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/14 dark:border-white/15 hover:border-[#8952E8]/60 transition-colors cursor-pointer"
                  >
                    {userPhotoUrl ? (
                      <img
                        src={userPhotoUrl}
                        alt={primaryDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-[#24104F] text-[#FFFFFF] inline-flex items-center justify-center site-sm font-semibold">
                        {accountInitial}
                      </span>
                    )}
                    <span className="site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] max-w-[130px] truncate">
                      {primaryDisplayName}
                    </span>
                    {vietnamVerified && <VietnamVerifiedBadge size="xs" />}
                  </motion.button>

                  <AnimatePresence>
                    {accountMenuOpen && (
                      <motion.div
                        role="menu"
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.16, ease: EASE_ENTER } }}
                        exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.1, ease: EASE_EXIT } }}
                        className="absolute right-0 mt-2 w-60 rounded-[var(--radius-md)] bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/12 dark:border-white/15 shadow-xl p-1.5 z-[60] max-h-[calc(100dvh-84px)] overflow-y-auto"
                      >
                        <div className="px-3 py-2 border-b border-[#EAE8ED] dark:border-white/10 mb-1 space-y-0.5">
                          <div className="site-sm font-bold text-[#111111] dark:text-[#F5F5F7] truncate">
                            {primaryDisplayName}
                          </div>
                          {userFullName && userDisplayName && (
                            <div className="text-[11px] font-mono text-[#0B63F6] dark:text-sky-400 truncate">
                              {userDisplayName}
                            </div>
                          )}
                          <div className="text-[11px] text-[#524F5A] dark:text-[#B4B6C2] truncate">{userEmail}</div>
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onOpenPromoModal();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-sm)] site-sm font-medium text-[#0E7B73] hover:bg-[#E8F6F4] transition-colors cursor-pointer"
                        >
                          <TicketPercent className="w-4 h-4" />
                          <span>Nhập mã quà &amp; ưu đãi</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onOpenSettings();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-sm)] site-sm font-medium text-[#111111] dark:text-[#F5F5F7] hover:bg-[#EAE8ED] dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Settings className="w-4 h-4 text-[#524F5A] dark:text-[#B4B6C2]" />
                          <span>Cài đặt tài khoản</span>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onOpenAdmin();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-sm)] site-sm font-semibold text-[#8952E8] dark:text-[#C6A6FF] hover:bg-[#8952E8]/10 transition-colors cursor-pointer"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>Quản trị website</span>
                          </button>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          disabled={authBusy}
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onGoogleSignOut();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-sm)] site-sm font-medium text-[#B91C1C] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Đăng xuất</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_UI}
                  disabled={authBusy}
                  onClick={onGoogleSignIn}
                  aria-label="Đăng nhập bằng Google"
                  className="inline-flex items-center gap-2 min-h-[42px] px-3 sm:px-4 rounded-full bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/18 dark:border-white/18 hover:border-[#8952E8] shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  <GoogleGIcon className="w-4 h-4 shrink-0" />
                  <span className="site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] whitespace-nowrap">
                    {authBusy ? 'Đang mở...' : (
                      <>
                        <span className="sm:hidden">Google</span>
                        <span className="hidden sm:inline">Đăng nhập Google</span>
                      </>
                    )}
                  </span>
                </motion.button>
              )}

              {/* Primary black pill CTA with circular arrow badge */}
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scaleX: 1.04, scaleY: 0.92 }}
                transition={SPRING_JELLY}
                onClick={() => {
                  if (featuredGame?.playableId) {
                    onPlayGame(featuredGame.playableId);
                  } else {
                    scrollTo('games');
                  }
                }}
                className="btn-jelly btn-arrow-slide btn-glow-soft hidden md:inline-flex items-center gap-2.5 min-h-[44px] pl-5 pr-2 rounded-full bg-[#111111] dark:bg-[#8952E8] hover:bg-[#24104F] dark:hover:bg-[#7039D4] transition-colors duration-150 site-sm font-semibold text-[#FFFFFF] whitespace-nowrap cursor-pointer"
              >
                <span>Chơi ngay</span>
                <span className="w-8 h-8 rounded-full bg-[#FFFFFF] text-[#111111] inline-flex items-center justify-center">
                  <ArrowUpRight className="arrow-icon w-4 h-4" />
                </span>
              </motion.button>

              <motion.button
                ref={menuButtonRef}
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={SPRING_UI}
                aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className={`lg:hidden w-11 h-11 inline-flex flex-col items-center justify-center gap-[5px] rounded-full border transition-colors cursor-pointer ${
                  mobileMenuOpen
                    ? 'border-[#24104F] bg-[#24104F] text-[#FFFFFF]'
                    : 'border-[#111111]/16 dark:border-white/20 bg-[#FFFFFF] dark:bg-[#1C1E26] text-[#111111] dark:text-[#F5F5F7]'
                }`}
              >
                <span
                  className={`block h-[2px] w-5 rounded-full bg-current transition-transform duration-200 ${
                    mobileMenuOpen ? 'translate-y-[7px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`block h-[2px] w-3.5 rounded-full bg-current self-end mr-[11px] transition-opacity duration-150 ${
                    mobileMenuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`block h-[2px] w-5 rounded-full bg-current transition-transform duration-200 ${
                    mobileMenuOpen ? '-translate-y-[7px] -rotate-45' : ''
                  }`}
                />
              </motion.button>
            </div>
          </div>
        </header>

        {/* Decoupled GPU-composited Mobile Drawer outside sticky header to eliminate lag */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-[70] lg:hidden">
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.14 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                onClick={() => setMobileMenuOpen(false)}
                className="absolute inset-0 bg-[#111111]/45"
              />
              <motion.nav
                id="mobile-nav-drawer"
                aria-label="Điều hướng di động"
                initial={{ opacity: 0, y: -14 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE_ENTER } }}
                exit={{ opacity: 0, y: -12, transition: { duration: 0.12, ease: EASE_EXIT } }}
                style={{ willChange: 'transform, opacity' }}
                className={`absolute inset-x-0 ${
                  showTopBanner
                    ? 'top-[110px] max-h-[calc(100dvh-110px)]'
                    : 'top-[74px] max-h-[calc(100dvh-74px)]'
                } border-t border-[#111111]/10 dark:border-white/10 bg-[#F8F7F4] dark:bg-[#121319] px-4 pt-4 pb-24 space-y-4 shadow-2xl overflow-y-auto`}
              >
                {/* User Profile Card inside drawer */}
                <div className="rounded-2xl bg-[#24104F] text-[#FFFFFF] p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {userPhotoUrl ? (
                      <img
                        src={userPhotoUrl}
                        alt={userDisplayName || 'Người chơi'}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-white/30 shrink-0"
                      />
                    ) : (
                      <span className="w-11 h-11 rounded-full bg-[#8952E8] text-[#FFFFFF] inline-flex items-center justify-center site-body font-bold shrink-0">
                        {accountInitial}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="site-body font-semibold text-[#FFFFFF] flex items-center gap-1.5 min-w-0">
                        <span className="truncate">
                          {userEmail ? userFullName || userDisplayName || userEmail : 'Khách ghé thăm'}
                        </span>
                        {vietnamVerified && <VietnamVerifiedBadge size="xs" />}
                        {equippedGift && <GiftDecorationMark gift={equippedGift} size="sm" />}
                      </div>
                      <p className="site-sm text-[#C6A6FF] truncate">
                        {userEmail ? `${userDisplayName} · ${userEmail}` : `${siteName} · ${WEB_VERSION}`}
                      </p>
                    </div>
                  </div>
                  {userEmail ? (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onGoogleSignOut();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-300/40 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Đăng xuất</span>
                    </button>
                  ) : (
                    <span className="site-sm font-semibold text-[#E5D7FF] tabular-nums shrink-0">
                      {WEB_VERSION}
                    </span>
                  )}
                </div>

                {/* 2x2 Quick Action Tiles */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => scrollTo('games')}
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/10 dark:border-white/10 hover:border-[#8952E8] p-3.5 text-left space-y-1.5 cursor-pointer transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#24104F] text-[#FFFFFF] inline-flex items-center justify-center">
                      <Gamepad2 className="w-4 h-4" />
                    </span>
                    <div className="site-sm font-bold text-[#111111] dark:text-[#F5F5F7]">
                      {t.nav.hub} (3)
                    </div>
                  </button>

                  {onOpenNews ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenNews();
                      }}
                      className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#0B63F6]/25 dark:border-[#0B63F6]/45 hover:border-[#0B63F6] p-3.5 text-left space-y-1.5 cursor-pointer transition-colors"
                    >
                      <span className="w-9 h-9 rounded-xl bg-[#0B63F6] text-[#FFFFFF] inline-flex items-center justify-center">
                        <CalendarCheck className="w-4 h-4" />
                      </span>
                      <div className="site-sm font-bold text-[#111111] dark:text-[#F5F5F7]">
                        {t.nav.newsBulletin}
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenPromoModal();
                      }}
                      className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#0E7B73]/25 dark:border-[#0E7B73]/45 hover:border-[#0E7B73] p-3.5 text-left space-y-1.5 cursor-pointer transition-colors"
                    >
                      <span className="w-9 h-9 rounded-xl bg-[#0E7B73] text-[#FFFFFF] inline-flex items-center justify-center">
                        <TicketPercent className="w-4 h-4" />
                      </span>
                      <div className="site-sm font-bold text-[#111111] dark:text-[#F5F5F7]">
                        Voucher &amp; Mã
                        {publicVouchers.length > 0 ? ` (${publicVouchers.length})` : ''}
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenGuide();
                    }}
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/10 dark:border-white/10 hover:border-[#8952E8] p-3.5 text-left space-y-1.5 cursor-pointer transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#8952E8]/15 text-[#8952E8] dark:text-[#C6A6FF] inline-flex items-center justify-center">
                      <HelpCircle className="w-4 h-4" />
                    </span>
                    <div className="site-sm font-bold text-[#111111] dark:text-[#F5F5F7]">Hướng dẫn</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenVietnamQuiz();
                    }}
                    className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#DA251D]/25 dark:border-[#DA251D]/45 hover:border-[#DA251D] p-3.5 text-left space-y-1.5 cursor-pointer transition-colors"
                  >
                    <span className="h-9 inline-flex items-center">
                      <img
                        src={VIETNAM_FLAG_ICON_SRC}
                        alt="Cờ Việt Nam"
                        className="w-9 h-6 rounded-[4px] object-cover border border-[#DA251D]/35"
                      />
                    </span>
                    <div className="site-sm font-bold text-[#111111] dark:text-[#F5F5F7]">
                      {vietnamVerified ? 'Đã xác minh VN' : 'Xác minh VN'}
                    </div>
                  </button>
                </div>

                {/* Hairline Section Links + Home tab + Theme Toggle */}
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/10 dark:border-white/10 divide-y divide-[#EAE8ED] dark:divide-white/10 overflow-hidden">
                  <button
                    type="button"
                    aria-current="page"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full min-h-[48px] px-4 flex items-center justify-between site-sm font-bold text-[#0B63F6] dark:text-sky-300 bg-[#0B63F6]/[0.05] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Home className="w-4 h-4" aria-hidden="true" />
                      <span>{t.common.home}</span>
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  {NAV_ITEMS.filter((it) => it.id !== 'games').map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollTo(item.id)}
                      className="w-full min-h-[48px] px-4 flex items-center justify-between site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] hover:bg-[#F8F7F4] dark:hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-4 h-4 text-[#8952E8] dark:text-[#C6A6FF]" />
                    </button>
                  ))}
                  {onToggleTheme && (
                    <div className="min-h-[48px] px-4 flex items-center justify-between site-sm font-semibold text-[#111111] dark:text-[#F5F5F7]">
                      <span>Giao diện {isDark ? 'Tối' : 'Sáng'}</span>
                      <DayNightToggle isDark={isDark} onToggle={onToggleTheme} compact />
                    </div>
                  )}
                </div>

                {/* Account Footer */}
                <div className="flex flex-col gap-2">
                  {userEmail ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenSettings();
                        }}
                        className="min-h-[46px] px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/12 dark:border-white/15 inline-flex items-center justify-center gap-2 site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-[#524F5A] dark:text-[#B4B6C2]" />
                        <span>Cài đặt</span>
                      </button>
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onOpenAdmin();
                          }}
                          className="min-h-[46px] px-3 rounded-xl bg-[#8952E8] text-[#FFFFFF] inline-flex items-center justify-center gap-2 site-sm font-semibold cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>Quản trị</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onGoogleSignOut();
                          }}
                          className="min-h-[46px] px-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/35 text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-2 site-sm font-semibold cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Đăng xuất</span>
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onGoogleSignOut();
                          }}
                          className="col-span-2 min-h-[44px] rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/35 text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-2 site-sm font-semibold cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Đăng xuất tài khoản</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onGoogleSignIn();
                      }}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2.5 px-4 rounded-full bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/18 dark:border-white/18 shadow-xs site-body font-semibold text-[#111111] dark:text-[#F5F5F7] cursor-pointer disabled:opacity-50"
                    >
                      <GoogleGIcon className="w-5 h-5 shrink-0" />
                      <span>{authBusy ? 'Đang kết nối...' : 'Đăng nhập bằng Google'}</span>
                    </button>
                  )}
                </div>
              </motion.nav>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {authError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              role="alert"
              className="fixed top-[82px] right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-900 shadow-lg flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <p className="site-sm font-medium flex-1">{authError}</p>
              {onDismissAuthError && (
                <button
                  type="button"
                  onClick={onDismissAuthError}
                  aria-label="Đóng thông báo lỗi"
                  className="text-red-500 hover:text-red-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <main id="main-content">
          {/* 1. COMPACT GOOGLE-CLEAN HERO SECTION */}
          <section
            id="top"
            className="editorial-grid-light relative overflow-x-clip pt-5 sm:pt-8 pb-7 sm:pb-9 px-5 sm:px-8"
          >
            <div className="max-w-[1280px] mx-auto space-y-5">
              {/* Pinned Admin Bulletin Banner at the very top of Home */}
              {pinnedBulletins.length > 0 ? (
                <div
                  role="region"
                  aria-label="Bản tin được ghim"
                  className="rounded-2xl border border-[#0B63F6]/25 dark:border-[#0B63F6]/45 bg-white dark:bg-[#181A21] p-3.5 sm:px-5 sm:py-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
                      <Pin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {hasExplicitPinned
                          ? lang === 'en'
                            ? 'Pinned Official Bulletin'
                            : 'Bản tin được ghim trên trang chủ'
                          : lang === 'en'
                            ? 'Latest Official Bulletin'
                            : 'Bản tin mới nhất từ DSPHU'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isAdmin && onOpenBulletinsAdmin && (
                        <button
                          type="button"
                          onClick={onOpenBulletinsAdmin}
                          className="min-h-[32px] px-3 rounded-lg border border-[#8952E8]/35 bg-[#8952E8]/10 hover:bg-[#8952E8]/18 text-[#5B21B6] dark:text-[#C6A6FF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Quản lý bản tin</span>
                        </button>
                      )}
                      {onOpenNews && (
                        <button
                          type="button"
                          onClick={onOpenNews}
                          className="min-h-[32px] px-3 rounded-lg bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>{lang === 'en' ? 'View all bulletins' : 'Xem tất cả bản tin'}</span>
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className={`grid grid-cols-1 ${
                      pinnedBulletins.length >= 2 ? 'md:grid-cols-2' : ''
                    } gap-2.5`}
                  >
                    {pinnedBulletins.map((b) => {
                      const safeLink = sanitizeSafeUrl(b.linkUrl, '');
                      return (
                        <article
                          key={b.id}
                          className="rounded-xl border border-slate-200/90 dark:border-white/10 bg-[#F8FAFC] dark:bg-white/[0.04] px-3.5 py-2.5 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                              <span className="px-1.5 py-0.5 rounded bg-[#0B63F6]/10 dark:bg-[#0B63F6]/25 text-[#0B63F6] dark:text-sky-300 uppercase">
                                {t.bulletin.categories[b.category]}
                              </span>
                              <span className="text-slate-400 font-mono tabular-nums">
                                {new Date(b.createdAtMs).toLocaleDateString(
                                  lang === 'en' ? 'en-US' : 'vi-VN'
                                )}
                              </span>
                            </div>
                            <h2 className="text-sm font-extrabold text-[#111111] dark:text-white leading-snug">
                              {b.title}
                            </h2>
                            <p className="text-xs text-[#524F5A] dark:text-[#C5C7D4] line-clamp-2 leading-relaxed">
                              {b.body}
                            </p>
                          </div>
                          {safeLink && (
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 min-h-[34px] px-3 rounded-lg border border-[#0B63F6]/30 bg-white dark:bg-slate-900 text-[#0B63F6] dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1 hover:bg-[#0B63F6]/5"
                            >
                              <span>{b.linkLabel || 'Mở'}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              ) : (
                isAdmin &&
                onOpenBulletinsAdmin && (
                  <div className="rounded-xl border border-dashed border-[#0B63F6]/35 bg-white/80 dark:bg-[#181A21]/80 px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#524F5A] dark:text-[#C5C7D4] inline-flex items-center gap-2">
                      <Pin className="w-3.5 h-3.5 text-[#0B63F6]" aria-hidden="true" />
                      Chưa có bản tin ghim trên đầu trang chủ.
                    </span>
                    <button
                      type="button"
                      onClick={onOpenBulletinsAdmin}
                      className="min-h-[32px] px-3 rounded-lg bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold cursor-pointer"
                    >
                      Đăng bản tin ghim
                    </button>
                  </div>
                )
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, ease: EASE_ENTER }}
                  className="lg:col-span-9 space-y-3.5"
                >
                  {/* Golden-position Voucher spotlight directly above the fold */}
                  <button
                    type="button"
                    onClick={() => onOpenPromoModal(topActiveVoucher?.code)}
                    className="w-full sm:w-auto inline-flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0B63F6] to-[#0846B8] hover:from-[#0952CC] hover:to-[#073A99] text-white px-4 py-2.5 shadow-[0_8px_24px_rgba(11,99,246,0.28)] transition-all cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <TicketPercent className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold leading-tight truncate">
                          {t.hero.voucherBannerTitle}
                        </p>
                        <p className="text-[11px] text-sky-100 truncate">
                          {topActiveVoucher
                            ? `${topActiveVoucher.code} · ${topActiveVoucher.title}`
                            : t.hero.voucherBannerSub}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-white text-[#0B63F6] text-[11px] font-black shrink-0 whitespace-nowrap">
                      {t.hero.voucherCta}
                    </span>
                  </button>

                  <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#0B63F6] dark:text-sky-400">
                    {lang === 'en' ? t.hero.eyebrow : heroEyebrow}
                  </div>

                  <h1 className="site-display font-medium tracking-[-0.03em] leading-[1.06] text-[#111111] dark:text-[#F5F5F7] text-[clamp(2.1rem,5.2vw,4.35rem)] text-balance">
                    {lang === 'en' ? (
                      <>
                        {t.hero.title}
                      </>
                    ) : (
                      <>
                        Cập Nhật Thông Tin Về{' '}
                        <em className="italic text-[#0B63F6] dark:text-sky-400 font-medium">DSPHU</em>
                        {' '}và{' '}
                        <em className="italic text-[#0B63F6] dark:text-sky-400 font-medium">Games.</em>
                      </>
                    )}
                  </h1>

                  {/* User Greeting & Clear Action Buttons placed directly beneath the main headline */}
                  <div className="pt-2 flex flex-wrap items-center gap-2.5 text-[#2A2635] dark:text-[#D5D7E3]">
                    {userEmail ? (
                      <>
                        {userPhotoUrl ? (
                          <img
                            src={userPhotoUrl}
                            alt={`Ảnh đại diện ${primaryDisplayName}`}
                            referrerPolicy="no-referrer"
                            className={`w-9 h-9 rounded-full object-cover shrink-0 ${
                              equippedGift?.giftStyle === 'frame'
                                ? 'ring-2 ring-[#8952E8] ring-offset-2 ring-offset-[#F8F7F4] dark:ring-offset-[#0F1014]'
                                : 'border border-[#8952E8]/35'
                            }`}
                          />
                        ) : (
                          <span
                            className={`w-9 h-9 rounded-full bg-[#24104F] text-[#FFFFFF] inline-flex items-center justify-center site-sm font-semibold shrink-0 ${
                              equippedGift?.giftStyle === 'frame'
                                ? 'ring-2 ring-[#8952E8] ring-offset-2 ring-offset-[#F8F7F4] dark:ring-offset-[#0F1014]'
                                : ''
                            }`}
                          >
                            {accountInitial}
                          </span>
                        )}
                        <p className="site-body text-[#111111] dark:text-[#F5F5F7] inline-flex flex-wrap items-center gap-1.5 mr-1">
                          <span>Xin chào,</span>
                          <strong className="font-bold text-[#0B63F6] dark:text-sky-400">
                            {primaryDisplayName}
                          </strong>
                          {userFullName && userDisplayName && (
                            <span className="text-xs font-mono font-semibold text-[#524F5A] dark:text-[#B4B6C2] bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 px-2 py-0.5 rounded-md">
                              {userDisplayName}
                            </span>
                          )}
                          {myMemberBadge?.blackTick && <BlackTickBadge size="xs" />}
                          {isBadgePlusActive(myMemberBadge) && <PlusBadge size="xs" />}
                          {vietnamVerified && <VietnamVerifiedBadge size="sm" />}
                          {equippedGift && equippedGift.giftStyle !== 'ribbon' && (
                            <GiftDecorationMark gift={equippedGift} size="sm" />
                          )}
                          {equippedGift && equippedGift.giftStyle === 'ribbon' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4F2FA] dark:bg-[#24104F] border border-[#8952E8]/25 text-[#24104F] dark:text-[#E5D7FF] text-[12px] font-semibold">
                              <GiftDecorationMark gift={equippedGift} size="sm" />
                              <span>{equippedGift.giftName || equippedGift.title}</span>
                            </span>
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenPromoModal()}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[#0E7B73]/35 bg-white dark:bg-slate-900 hover:bg-[#E8F6F4] dark:hover:bg-[#0E7B73]/25 text-xs sm:text-sm font-bold text-[#0E7B73] dark:text-[#4FD1C5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <TicketPercent className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Nhập mã quà</span>
                        </button>
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[#8952E8]/35 bg-white dark:bg-slate-900 hover:bg-[#F4F2FA] dark:hover:bg-[#8952E8]/20 text-xs sm:text-sm font-bold text-[#5B21B6] dark:text-[#C6A6FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mở hồ sơ</span>
                        </button>
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={onGoogleSignOut}
                          className="min-h-[38px] px-3.5 rounded-xl border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-950/35 hover:bg-red-100 text-xs sm:text-sm font-bold text-[#B91C1C] dark:text-red-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Đăng xuất</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="site-body text-[#524F5A] dark:text-[#B4B6C2]">
                          Chào mừng bạn đến{' '}
                          <strong className="font-semibold text-[#111111] dark:text-[#F5F5F7]">{siteName}</strong>.
                        </span>
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={onGoogleSignIn}
                          className="min-h-[40px] px-4 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <GoogleGIcon className="w-4 h-4 bg-white rounded-full p-0.5 shrink-0" />
                          <span>{authBusy ? 'Đang đăng nhập...' : 'Đăng nhập Google nhận quà'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>

                {/* Foxmen Studio inspired right emblem seal (hidden on narrow mobile) */}
                <div className="hidden lg:flex lg:col-span-3 justify-end">
                  <div className="relative w-44 h-44 flex items-center justify-center">
                    <svg
                      viewBox="0 0 180 180"
                      className="emblem-ring-spin absolute inset-0 w-full h-full text-[#524F5A] dark:text-[#B4B6C2]"
                      aria-hidden="true"
                    >
                      <defs>
                        <path
                          id="zine-seal-ring"
                          d="M 90, 90 m -70, 0 a 70,70 0 1,1 140,0 a 70,70 0 1,1 -140,0"
                        />
                      </defs>
                      <text fontSize="11" letterSpacing="3.4" fill="currentColor" fontWeight="600">
                        <textPath href="#zine-seal-ring">
                          DSPHU · ZÌ NÈ GAMES · 3 WEB GAMES ·
                        </textPath>
                      </text>
                    </svg>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08, rotate: 6 }}
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_JELLY}
                      aria-label="Mở khu vực chơi game"
                      onClick={() => (onOpenHub ? onOpenHub() : scrollTo('games'))}
                      className="btn-glow-soft relative z-10 w-18 h-18 rounded-2xl bg-[#0B63F6]/15 dark:bg-[#0B63F6]/28 border border-[#0B63F6]/45 flex items-center justify-center text-[#0B63F6] dark:text-sky-300 cursor-pointer"
                    >
                      <Play className="w-7 h-7 fill-current translate-x-0.5" />
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Compact Google-clean Action & Utility Strip (Day/Night toggle + Primary CTA + Quick links) */}
              <div className="pt-4 border-t border-[#111111]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => (onOpenHub ? onOpenHub() : scrollTo('games'))}
                    className="btn-jelly btn-sweep btn-arrow-slide btn-glow-soft inline-flex items-center gap-2.5 min-h-[46px] pl-5 pr-2.5 rounded-full bg-[#0B63F6] hover:bg-[#0952CC] text-white site-sm font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <span>{t.hero.exploreHub}</span>
                    <span className="w-7 h-7 rounded-full bg-white text-[#0B63F6] inline-flex items-center justify-center">
                      <ArrowUpRight className="arrow-icon w-4 h-4" />
                    </span>
                  </button>

                  {onOpenPlus && (
                    <button
                      type="button"
                      onClick={onOpenPlus}
                      className="btn-arrow-slide inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-[#0B63F6]/35 bg-white dark:bg-slate-900 site-sm font-bold text-[#0B63F6] dark:text-sky-400 hover:bg-[#0B63F6]/10 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Crown className="w-4 h-4" aria-hidden="true" />
                      <span>{t.nav.plus}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => (onOpenDsphu ? onOpenDsphu() : scrollTo('about'))}
                    className="btn-arrow-slide inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-900 site-sm font-bold text-[#111111] dark:text-[#E5E7EB] hover:border-[#0B63F6] hover:text-[#0B63F6] dark:hover:text-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Info className="w-4 h-4 text-[#0B63F6] dark:text-sky-400" aria-hidden="true" />
                    <span>{t.nav.dsphu}</span>
                    <ChevronRight className="arrow-icon w-4 h-4" />
                  </button>

                  {onOpenNews && (
                    <button
                      type="button"
                      onClick={onOpenNews}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-[#0E7B73]/35 bg-white dark:bg-slate-900 site-sm font-bold text-[#0E7B73] dark:text-[#4FD1C5] hover:bg-[#E8F6F4] dark:hover:bg-[#0E7B73]/20 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                      <span>{t.nav.newsBulletin}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleLang}
                    className="lg:hidden inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#0B63F6]" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'English' : 'Tiếng Việt'}</span>
                  </button>
                </div>

                {onToggleTheme && (
                  <div className="inline-flex items-center gap-2.5">
                    <span className="site-sm font-medium text-[#524F5A] dark:text-[#B4B6C2]">
                      {isDark ? 'Tối' : 'Sáng'}
                    </span>
                    <DayNightToggle isDark={isDark} onToggle={onToggleTheme} />
                  </div>
                )}
              </div>

              {/* Compact Voucher & Quick Tools Bar */}
              <div className="rounded-2xl border border-[#0E7B73]/28 dark:border-[#0E7B73]/45 bg-[#FFFFFF] dark:bg-[#181A21] p-3.5 sm:px-5 sm:py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#0E7B73] text-[#FFFFFF] inline-flex items-center justify-center shrink-0">
                    <TicketPercent className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    {topPublicVoucher ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2 site-sm">
                          <span className="font-bold uppercase tracking-[0.06em] text-[#0E7B73] dark:text-[#4FD1C5]">
                            Mã đang mở ({activePublicVouchers.length})
                          </span>
                          <span className="font-mono font-bold text-[#24104F] dark:text-[#E5D7FF] bg-[#F4F2FA] dark:bg-[#24104F] px-2 py-0.5 rounded border border-dashed border-[#8952E8]/45">
                            {topPublicVoucher.code}
                          </span>
                          {topPublicVoucher.expiresAtMs > 0 && (
                            <VoucherCountdown
                              expiresAtMs={topPublicVoucher.expiresAtMs}
                              className="text-[11px] font-bold text-[#B91C1C] dark:text-red-300 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 rounded"
                            />
                          )}
                        </div>
                        <p className="site-sm text-[#524F5A] dark:text-[#B4B6C2] truncate">
                          {topPublicVoucher.title} ·{' '}
                          {topPublicVoucher.type === 'gift'
                            ? topPublicVoucher.giftName || 'Quà trang trí hồ sơ'
                            : `${topPublicVoucher.rewardCoins.toLocaleString('vi-VN')} Xu`}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="site-sm font-bold text-[#0E7B73] dark:text-[#4FD1C5]">
                          Ưu đãi &amp; Mã quà game DSPHU
                        </div>
                        <p className="site-sm text-[#524F5A] dark:text-[#B4B6C2]">
                          Nhập mã quà bí mật hoặc xem hướng dẫn người mới &amp; làm quiz xác minh người Việt.
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {topPublicVoucher && (
                    <button
                      type="button"
                      onClick={() => handleCopyVoucher(topPublicVoucher.code)}
                      className={`btn-jelly min-h-[40px] px-3.5 rounded-xl border site-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        copiedVoucherCode === topPublicVoucher.code ||
                        savedVoucherCodes.includes(topPublicVoucher.code)
                          ? 'border-[#0E7B73] bg-[#E8F6F4] dark:bg-[#0E7B73]/25 text-[#0E7B73] dark:text-[#4FD1C5]'
                          : 'border-[#EAE8ED] dark:border-white/15 hover:border-[#0E7B73] bg-[#F8F7F4] dark:bg-[#121319] text-[#111111] dark:text-[#F5F5F7]'
                      }`}
                    >
                      {copiedVoucherCode === topPublicVoucher.code ||
                      savedVoucherCodes.includes(topPublicVoucher.code) ? (
                        <Check className="w-4 h-4 text-[#0E7B73] dark:text-[#4FD1C5]" />
                      ) : (
                        <Copy className="w-4 h-4 text-[#524F5A] dark:text-[#B4B6C2]" />
                      )}
                      <span>
                        {copiedVoucherCode === topPublicVoucher.code ||
                        savedVoucherCodes.includes(topPublicVoucher.code)
                          ? 'Đã lưu'
                          : 'Sao chép'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenPromoModal(topPublicVoucher?.code)}
                    className="btn-jelly min-h-[40px] px-4 rounded-xl bg-[#0E7B73] hover:bg-[#0B665F] text-[#FFFFFF] site-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Gift className="w-4 h-4" />
                    <span>{topPublicVoucher ? 'Dùng ngay' : 'Nhập mã quà'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="btn-jelly min-h-[40px] px-3.5 rounded-xl border border-[#111111]/15 dark:border-white/15 hover:border-[#8952E8] bg-[#FFFFFF] dark:bg-[#1C1E26] site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <HelpCircle className="w-4 h-4 text-[#8952E8] dark:text-[#C6A6FF]" />
                    <span>Hướng dẫn</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenVietnamQuiz}
                    className="btn-jelly min-h-[40px] px-3.5 rounded-xl border border-[#DA251D]/30 dark:border-[#DA251D]/45 hover:bg-[#FEF2F2] dark:hover:bg-red-950/35 bg-[#FFFFFF] dark:bg-[#1C1E26] site-sm font-semibold text-[#B91C1C] dark:text-red-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <img
                      src={VIETNAM_FLAG_ICON_SRC}
                      alt="Cờ Việt Nam"
                      className="w-5 h-3.5 rounded-[2px] object-cover border border-[#DA251D]/30"
                    />
                    <span>{vietnamVerified ? 'Đã xác minh VN' : 'Xác minh VN'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. VOUCHER, PROMO & ADVERTISING ZONE (Prioritized right under Hero) */}
          <section
            id="vouchers"
            className="scroll-mt-[68px] py-9 sm:py-11 px-5 sm:px-8 bg-[#F8F7F4] dark:bg-[#121319] border-b border-[#111111]/10 dark:border-white/10 transition-colors"
          >
            <RevealBlock className="max-w-[1280px] mx-auto space-y-5">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1.5 max-w-[62ch]">
                  <div className="inline-flex items-center gap-2 site-sm font-semibold uppercase tracking-[0.08em] text-[#0E7B73] dark:text-[#4FD1C5]">
                    <TicketPercent className="w-4 h-4" aria-hidden="true" />
                    <span>Khu vực Voucher &amp; Quà tặng</span>
                  </div>
                  <h2 className="site-display font-semibold tracking-[-0.02em] leading-[1.08] text-[#111111] dark:text-[#F5F5F7] text-[clamp(1.7rem,3vw,2.35rem)]">
                    Săn mã ưu đãi &amp; quà trang trí
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {isAdmin && onOpenCodesEditor && (
                    <button
                      type="button"
                      onClick={onOpenCodesEditor}
                      className="btn-jelly min-h-[44px] px-4 rounded-xl border border-[#111111]/16 dark:border-white/15 bg-[#FFFFFF] dark:bg-[#1C1E26] hover:border-[#8952E8] site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 text-[#8952E8] dark:text-[#C6A6FF]" />
                      <span>Quản lý mã</span>
                    </button>
                  )}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_JELLY}
                    onClick={() => onOpenPromoModal()}
                    className="btn-jelly min-h-[46px] px-6 rounded-xl bg-[#0E7B73] hover:bg-[#0B665F] text-[#FFFFFF] site-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Gift className="w-4 h-4" aria-hidden="true" />
                    <span>Nhập mã quà &amp; ưu đãi</span>
                  </motion.button>
                </div>
              </div>

              {/* Public Voucher Tickets Grid (unified PC & mobile perforated ticket cards) */}
              {publicVouchers.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
                  {publicVouchers.map((voucher) => (
                    <VoucherTicketCard
                      key={voucher.code}
                      voucher={voucher}
                      isCopied={copiedVoucherCode === voucher.code}
                      isSaved={savedVoucherCodes.includes(voucher.code)}
                      onCopy={handleCopyVoucher}
                      onUse={(code) => onOpenPromoModal(code)}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#181A21] border border-[#111111]/12 dark:border-white/10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-start gap-4">
                    <span className="w-12 h-12 rounded-2xl bg-[#E8F6F4] dark:bg-[#0E7B73]/25 text-[#0E7B73] dark:text-[#4FD1C5] inline-flex items-center justify-center shrink-0">
                      <TicketPercent className="w-6 h-6" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="site-body font-bold text-[#111111] dark:text-[#F5F5F7]">
                        Đang chờ đợt phát mã mới
                      </h3>
                      <p className="site-sm text-[#524F5A] dark:text-[#B4B6C2] max-w-[56ch]">
                        Nếu bạn đã nhận mã quà bí mật từ kênh chính thức của DSPHU, hãy bấm nút Nhập mã để đổi thưởng ngay.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPromoModal()}
                    className="btn-jelly min-h-[42px] px-5 rounded-xl bg-[#24104F] dark:bg-[#8952E8] hover:bg-[#8952E8] dark:hover:bg-[#7039D4] text-[#FFFFFF] site-sm font-semibold shrink-0 transition-colors cursor-pointer"
                  >
                    Nhập mã bí mật
                  </button>
                </div>
              )}

              {/* Admin-Editable Advertising / Promo Spotlight Banner */}
              {siteConfig.adBannerEnabled !== false && siteConfig.adBannerTitle && (
                <div className="rounded-2xl bg-[#24104F] text-[#FFFFFF] p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
                  <div className="space-y-1.5 max-w-[66ch] relative z-10">
                    {siteConfig.adBannerBadgeText && (
                      <span className="inline-block site-sm font-semibold uppercase tracking-[0.1em] text-[#C6A6FF]">
                        {siteConfig.adBannerBadgeText}
                      </span>
                    )}
                    <h3 className="site-display text-[22px] sm:text-[26px] font-semibold leading-snug">
                      {siteConfig.adBannerTitle}
                    </h3>
                    {siteConfig.adBannerSubtitle && (
                      <p className="site-sm text-[#EAE8ED]/85">{siteConfig.adBannerSubtitle}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative z-10">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onOpenAdmin()}
                        className="min-h-[40px] px-3.5 rounded-xl border border-white/25 hover:bg-white/10 site-sm font-medium text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Sửa quảng bá</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const target = officialGames.find(
                          (g) => g.id === siteConfig.adBannerTargetGameId
                        );
                        if (target?.playableId) {
                          onPlayGame(target.playableId);
                        } else {
                          scrollTo('games');
                        }
                      }}
                      className="min-h-[44px] px-5 rounded-xl bg-[#FFFFFF] text-[#24104F] hover:bg-[#C6A6FF] hover:text-[#111111] site-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{siteConfig.adBannerCtaLabel || 'Khám phá ngay'}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </RevealBlock>
          </section>

          {/* 3. THÔNG TIN DSPHU (Encyclopedia + DSPLUS Spotlight) */}
          <section
            id="about"
            className="scroll-mt-[68px] py-9 sm:py-11 px-5 sm:px-8 bg-[#FFFFFF] dark:bg-[#161820] border-b border-[#111111]/10 dark:border-white/10 transition-colors"
          >
            <RevealBlock className="max-w-[1280px] mx-auto space-y-5">
              {/* Article Title Masthead */}
              <div className="space-y-3 border-b border-[#111111]/15 dark:border-white/12 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="site-sm text-[#524F5A] dark:text-[#B4B6C2] inline-flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#8952E8] dark:text-[#C6A6FF]" />
                    <span>
                      {encyclopedia.mastheadSubtitle} ·{' '}
                      <span className="text-[#8952E8] dark:text-[#C6A6FF] font-medium">{siteName}</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 site-sm text-[#524F5A] dark:text-[#B4B6C2]">
                    <span>Tiếng Việt · {WEB_VERSION}</span>
                    {isAdmin && onOpenEncyclopediaEditor && (
                      <button
                        type="button"
                        onClick={onOpenEncyclopediaEditor}
                        className="inline-flex items-center gap-1 font-semibold text-[#8952E8] dark:text-[#C6A6FF] hover:text-[#24104F] dark:hover:text-white underline underline-offset-4 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Sửa bách khoa</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="site-display font-semibold tracking-[-0.02em] leading-[1.08] text-[#111111] dark:text-[#F5F5F7] text-[clamp(2rem,4vw,3.2rem)]">
                      {encyclopedia.infoboxTitle}
                    </h2>
                    <p className="site-sm text-[#524F5A] dark:text-[#B4B6C2] italic">{encyclopedia.keywordsLine}</p>
                  </div>

                  {/* Interactive Tabs to keep reading compact */}
                  <div
                    role="tablist"
                    aria-label="Chuyển mục bách khoa DSPHU"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {(
                      [
                        { id: 'overview', label: 'Tổng quan' },
                        { id: 'games', label: '3 Game' },
                        { id: 'craft', label: 'Quy chuẩn & Kỹ thuật' },
                        { id: 'refs', label: 'Tham khảo' },
                      ] as const
                    ).map((tab) => {
                      const active = wikiTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setWikiTab(tab.id)}
                          className={`min-h-[38px] px-3.5 rounded-full site-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#24104F] dark:bg-[#8952E8] text-[#FFFFFF] border-[#24104F] dark:border-[#8952E8]'
                              : 'bg-[#F8F7F4] dark:bg-[#1E2029] text-[#3F3B49] dark:text-[#D1D3DE] border-[#EAE8ED] dark:border-white/10 hover:border-[#8952E8]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Asymmetric Encyclopedia Layout: 8-col Tabbed Article / 4-col Infobox */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                {/* Main Reading Column */}
                <article className="lg:col-span-8 text-[#1E1B26] dark:text-[#EAEBF0]">
                  <AnimatePresence mode="wait" initial={false}>
                    {wikiTab === 'overview' && (
                      <motion.div
                        key="wiki-tab-overview"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-4"
                      >
                        <p className="site-body text-[17px] leading-[1.78] max-w-[68ch] first-letter:font-[var(--font-display)] first-letter:text-[3.1rem] first-letter:leading-[0.9] first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[#24104F] dark:first-letter:text-[#C6A6FF]">
                          {encyclopedia.leadParagraph1}
                        </p>
                        <p className="site-body leading-[1.78] text-[#3F3B49] dark:text-[#C5C7D4] max-w-[68ch]">
                          {encyclopedia.leadParagraph2}
                        </p>
                      </motion.div>
                    )}

                    {wikiTab === 'games' && (
                      <motion.div
                        key="wiki-tab-games"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-4"
                      >
                        <p className="site-sm text-[#524F5A] dark:text-[#B4B6C2]">
                          Danh mục 3 trò chơi chính thức trên {siteName}, lượt chơi đồng bộ trực tiếp từ Firestore.
                        </p>
                        <div className="overflow-x-auto border border-[#111111]/12 dark:border-white/12 rounded-[var(--radius-sm)]">
                          <table className="w-full text-left border-collapse site-sm">
                            <thead>
                              <tr className="bg-[#F8F7F4] dark:bg-[#1E2029] border-b border-[#111111]/12 dark:border-white/12 text-[#111111] dark:text-[#F5F5F7]">
                                <th className="py-3 px-4 font-semibold">Tên trò chơi</th>
                                <th className="py-3 px-4 font-semibold">Thể loại</th>
                                <th className="py-3 px-4 font-semibold text-right">Lượt chơi</th>
                                <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#111111]/10 dark:divide-white/10">
                              {officialGames.map((game) => {
                                const stat = gameStatsById[game.id];
                                return (
                                  <tr
                                    key={`wiki-row-${game.id}`}
                                    className="hover:bg-[#F8F7F4]/70 dark:hover:bg-white/5 transition-colors"
                                  >
                                    <td className="py-3 px-4 font-semibold text-[#111111] dark:text-[#F5F5F7]">
                                      {game.title}
                                    </td>
                                    <td className="py-3 px-4 text-[#524F5A] dark:text-[#B4B6C2]">{game.genre}</td>
                                    <td className="py-3 px-4 text-right tabular-nums text-[#24104F] dark:text-[#C6A6FF] font-medium">
                                      {formatCount(stat?.plays ?? 0)}
                                    </td>
                                    <td className="py-3 px-4 text-right whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => onOpenGameDetail(game.id)}
                                        className="text-[#524F5A] dark:text-[#B4B6C2] hover:text-[#111111] dark:hover:text-white underline underline-offset-4 mr-3 cursor-pointer"
                                      >
                                        Chi tiết
                                      </button>
                                      {game.playableId && (
                                        <button
                                          type="button"
                                          onClick={() => onPlayGame(game.playableId!)}
                                          className="font-semibold text-[#8952E8] dark:text-[#C6A6FF] hover:text-[#24104F] dark:hover:text-white underline underline-offset-4 cursor-pointer"
                                        >
                                          Chơi ngay
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </motion.div>
                    )}

                    {wikiTab === 'craft' && (
                      <motion.div
                        key="wiki-tab-craft"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-5"
                      >
                        <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#1E2029] border border-[#EAE8ED] dark:border-white/10 p-5 space-y-2">
                          <h3 className="site-display text-[20px] font-semibold text-[#111111] dark:text-[#F5F5F7]">
                            {encyclopedia.craftHeading}
                          </h3>
                          <p className="site-sm leading-[1.75] text-[#3F3B49] dark:text-[#C5C7D4] whitespace-pre-line">
                            {encyclopedia.craftBody}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#1E2029] border border-[#EAE8ED] dark:border-white/10 p-5 space-y-2">
                          <h3 className="site-display text-[20px] font-semibold text-[#111111] dark:text-[#F5F5F7]">
                            {encyclopedia.techHeading}
                          </h3>
                          <p className="site-sm leading-[1.75] text-[#3F3B49] dark:text-[#C5C7D4] whitespace-pre-line">
                            {encyclopedia.techBody}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {wikiTab === 'refs' && (
                      <motion.div
                        key="wiki-tab-refs"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="rounded-xl bg-[#F8F7F4] dark:bg-[#1E2029] border border-[#EAE8ED] dark:border-white/10 p-5 space-y-3"
                      >
                        <h3 className="site-display text-[22px] font-semibold text-[#111111] dark:text-[#F5F5F7]">
                          Nguồn tham khảo &amp; ghi chú
                        </h3>
                        <ol className="space-y-2 site-sm text-[#524F5A] dark:text-[#C5C7D4] list-decimal list-inside">
                          <li>{encyclopedia.ref1}</li>
                          <li>
                            {encyclopedia.ref2Label}:{' '}
                            <a
                              href={encyclopedia.channelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#8952E8] dark:text-[#C6A6FF] hover:underline font-medium"
                            >
                              {encyclopedia.channelLabel}
                            </a>
                          </li>
                          <li>
                            {encyclopedia.ref3Label}:{' '}
                            <a
                              href={`mailto:${encyclopedia.contactEmail}`}
                              className="text-[#8952E8] dark:text-[#C6A6FF] hover:underline font-medium"
                            >
                              {encyclopedia.contactEmail}
                            </a>
                          </li>
                        </ol>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>

                {/* Right Structured Infobox (Wikipedia-inspired archival card) */}
                <aside className="lg:col-span-4 lg:sticky lg:top-24 border border-[#111111]/15 dark:border-white/12 bg-[#F8F7F4] dark:bg-[#1C1E26] rounded-[var(--radius-sm)] overflow-hidden">
                  <div className="bg-[#24104F] text-[#FFFFFF] px-5 py-3.5 text-center">
                    <div className="site-display text-[20px] font-semibold">
                      {encyclopedia.infoboxTitle}
                    </div>
                    <div className="site-sm text-[#C6A6FF]">
                      {encyclopedia.infoboxSubtitle}
                    </div>
                  </div>

                  {/* Studio emblem */}
                  <div className="p-5 flex flex-col items-center gap-2 border-b border-[#111111]/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#181A21]">
                    <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-[#111111]/10 dark:border-white/12 bg-[#F8F7F4] dark:bg-[#24104F]/40 flex items-center justify-center">
                      {siteConfig.logoUrl ? (
                        <img
                          src={resolveMediaSrc(siteConfig.logoUrl, customMediaMap)}
                          alt={`Biểu trưng ${siteName}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Gamepad2 className="w-10 h-10 text-[#24104F] dark:text-[#C6A6FF]" />
                      )}
                      <div className="photo-grain-overlay" aria-hidden="true" />
                    </div>
                    <p className="site-sm text-[#524F5A] dark:text-[#B4B6C2] italic text-center">
                      {encyclopedia.infoboxCaption}
                    </p>
                  </div>

                  {/* Structured Key-Value Metadata */}
                  <dl className="divide-y divide-[#111111]/10 dark:divide-white/10 site-sm">
                    <div className="grid grid-cols-12 gap-2 px-4 py-3">
                      <dt className="col-span-5 font-semibold text-[#111111] dark:text-[#F5F5F7]">Nhà sáng lập</dt>
                      <dd className="col-span-7 text-[#3F3B49] dark:text-[#C5C7D4]">{encyclopedia.founder}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-2 px-4 py-3">
                      <dt className="col-span-5 font-semibold text-[#111111] dark:text-[#F5F5F7]">Nền tảng</dt>
                      <dd className="col-span-7 text-[#3F3B49] dark:text-[#C5C7D4]">{encyclopedia.platform}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-2 px-4 py-3">
                      <dt className="col-span-5 font-semibold text-[#111111] dark:text-[#F5F5F7]">Số game</dt>
                      <dd className="col-span-7 text-[#3F3B49] dark:text-[#C5C7D4] tabular-nums">
                        {officialGames.length} tựa game chính thức
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-2 px-4 py-3">
                      <dt className="col-span-5 font-semibold text-[#111111] dark:text-[#F5F5F7]">Chủ đề chính</dt>
                      <dd className="col-span-7 text-[#3F3B49] dark:text-[#C5C7D4]">{encyclopedia.themes}</dd>
                    </div>
                    <div className="grid grid-cols-12 gap-2 px-4 py-3">
                      <dt className="col-span-5 font-semibold text-[#111111] dark:text-[#F5F5F7]">Kênh chính</dt>
                      <dd className="col-span-7">
                        <a
                          href={encyclopedia.channelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#8952E8] dark:text-[#C6A6FF] hover:underline font-medium"
                        >
                          {encyclopedia.channelLabel}
                        </a>
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-2 px-4 py-3">
                      <dt className="col-span-5 font-semibold text-[#111111] dark:text-[#F5F5F7]">Liên hệ</dt>
                      <dd className="col-span-7 break-all">
                        <a
                          href={`mailto:${encyclopedia.contactEmail}`}
                          className="text-[#8952E8] dark:text-[#C6A6FF] hover:underline font-medium"
                        >
                          {encyclopedia.contactEmail}
                        </a>
                      </dd>
                    </div>
                  </dl>

                  {/* Account / Admin quick actions inside Infobox */}
                  <div className="p-4 border-t border-[#111111]/12 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#181A21] space-y-3">
                    <div className="site-sm font-semibold text-[#111111] dark:text-[#F5F5F7]">
                      {userEmail ? `Tài khoản: ${userFullName || userDisplayName}` : 'Tài khoản người chơi'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {userEmail ? (
                        <>
                          <button
                            type="button"
                            onClick={onOpenSettings}
                            className="btn-jelly inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#111111] dark:bg-[#24104F] hover:bg-[#24104F] dark:hover:bg-[#8952E8] transition-colors site-sm font-semibold text-[#FFFFFF] cursor-pointer"
                          >
                            <Settings className="w-4 h-4" />
                            <span>Hồ sơ &amp; Cài đặt</span>
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onOpenAdmin()}
                              className="btn-jelly inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#8952E8] hover:bg-[#7039D4] transition-colors site-sm font-semibold text-[#FFFFFF] cursor-pointer"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              <span>Quản trị</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={onGoogleSignOut}
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-[#111111]/16 dark:border-white/18 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-red-400 transition-colors site-sm font-medium text-[#111111] dark:text-[#F5F5F7] cursor-pointer disabled:opacity-50"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>Đăng xuất</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={onGoogleSignIn}
                          className="btn-jelly w-full inline-flex items-center justify-center gap-2.5 min-h-[44px] px-4 rounded-lg bg-[#FFFFFF] dark:bg-[#1C1E26] border border-[#111111]/18 dark:border-white/18 hover:border-[#8952E8] shadow-xs transition-colors site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] cursor-pointer disabled:opacity-50"
                        >
                          <GoogleGIcon className="w-4 h-4 shrink-0" />
                          <span>{authBusy ? 'Đang kết nối...' : 'Đăng nhập bằng Google'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </aside>
              </div>

              {/* Compact DSPLUS Promo & Members Spotlight */}
              <div className="rounded-3xl bg-[#F8F7F4] dark:bg-[#1C1E26] border border-[#0B63F6]/25 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0B63F6] dark:text-sky-400">
                    <Crown className="w-4 h-4" aria-hidden="true" />
                    <span>{t.plus.spotlightTitle}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    DSPLUS 5.000đ / 3 tháng — Huy hiệu riêng, lên trang chủ, xem trước tính năng &amp; video mới. Tặng dùng thử 1 tháng cho tài khoản mới.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {featuredPlusMembers.slice(0, 12).map((m) => (
                    <span
                      key={m.ownerId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                    >
                      <span>{m.displayName}</span>
                      {m.blackTick && <BlackTickBadge size="xs" />}
                      {isBadgePlusActive(m) && <PlusBadge size="xs" />}
                    </span>
                  ))}
                  {onOpenPlus && (
                    <button
                      type="button"
                      onClick={onOpenPlus}
                      className="px-4 py-2 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      {t.hero.joinPlus}
                    </button>
                  )}
                </div>
              </div>
            </RevealBlock>
          </section>

          {/* 4. COMPACT 3-GAME SHOWCASE */}
          <section
            id="games"
            className="editorial-grid-dark relative overflow-hidden scroll-mt-[68px] py-9 sm:py-12 px-5 sm:px-8 text-[#FFFFFF]"
          >
            <div aria-hidden="true" className="slow-purple-glow absolute inset-0" />

            <div className="relative z-10 max-w-[1280px] mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5 max-w-xl">
                  <div className="site-sm font-medium uppercase tracking-[0.1em] text-sky-300">
                    {lang === 'en' ? '3 Official Games' : '3 trò chơi chính thức'}
                  </div>
                  <h2 className="site-display font-medium tracking-[-0.025em] leading-[1.1] text-[clamp(1.75rem,3.4vw,2.65rem)] text-balance">
                    Chọn thế giới <em className="italic text-sky-300">Việt Nam</em> để bước vào.
                  </h2>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onOpenAdmin(featuredGame?.id)}
                    className="btn-jelly inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full border border-sky-300/40 bg-[#FFFFFF]/10 hover:bg-[#FFFFFF]/18 transition-colors site-sm font-semibold text-[#FFFFFF] cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    <Pencil className="w-4 h-4 text-sky-300" />
                    <span>Quản trị &amp; Sửa game</span>
                  </button>
                )}
              </div>

              {/* 3 Official Game Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {officialGames.map((game) => {
                  const stats = gameStatsById[game.id];
                  const isFav = favoriteGameIds.includes(game.id);
                  const unlocked = isGameUnlocked(game.playableId, appState?.unlockedGames, isAdmin);
                  return (
                    <article
                      key={game.id}
                      className="group rounded-2xl overflow-hidden border border-white/15 hover:border-[#C6A6FF]/60 bg-[#FFFFFF]/[0.07] transition-all duration-200 flex flex-col justify-between"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            game.playableId ? onPlayGame(game.playableId) : onOpenGameDetail(game.id)
                          }
                          className="relative block w-full aspect-[16/9] overflow-hidden bg-[#14082E] cursor-pointer"
                        >
                          {failedImageIds[game.id] ? (
                            <span className="w-full h-full flex items-center justify-center bg-[#24104F] text-[#C6A6FF] site-body font-semibold">
                              {game.title}
                            </span>
                          ) : (
                            <>
                              <img
                                src={resolveMediaSrc(game.coverSrc, customMediaMap)}
                                alt={game.title}
                                referrerPolicy="no-referrer"
                                onError={() => markImageFailed(game.id)}
                                className="w-full h-full object-cover object-[50%_40%] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                              />
                              <span
                                aria-hidden="true"
                                className="photo-grain-overlay absolute inset-0"
                              />
                            </>
                          )}
                        </button>

                        <div className="p-4 sm:p-5 space-y-2">
                          <div className="flex items-center justify-between gap-2 site-sm text-sky-300 site-nums">
                            <span>{game.genre}</span>
                            {!unlocked && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                <span>{GAME_UNLOCK_COST_COINS.toLocaleString('vi-VN')} Xu</span>
                              </span>
                            )}
                            <span>
                              <AnimatedCounter value={stats?.plays ?? 0} /> lượt chơi ·{' '}
                              <AnimatedCounter value={stats?.views ?? 0} /> xem
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {game.iconSrc && (
                                <img
                                  src={resolveMediaSrc(game.iconSrc, customMediaMap)}
                                  alt={`Icon ${game.title}`}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-xl object-cover border border-white/20 shrink-0"
                                />
                              )}
                              <h3 className="site-display text-[22px] sm:text-[24px] font-semibold leading-snug text-[#FFFFFF] truncate">
                                {game.title}
                              </h3>
                            </div>
                            {onToggleFavorite && (
                              <AnimatedHeartButton
                                active={isFav}
                                count={stats?.likes ?? 0}
                                size="sm"
                                variant="dark"
                                onToggle={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite(game.id);
                                }}
                              />
                            )}
                          </div>
                          <p className="site-sm text-[#EAE8ED]/88 line-clamp-2">
                            {game.shortDescription}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-2.5 flex items-center justify-between gap-2.5 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() =>
                            game.playableId ? onPlayGame(game.playableId) : onOpenGameDetail(game.id)
                          }
                          className="btn-jelly btn-arrow-slide btn-glow-soft inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-[#FFFFFF] hover:bg-[#C6A6FF] text-[#111111] site-sm font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Chơi ngay</span>
                          <ChevronRight className="arrow-icon w-4 h-4 -ml-1" />
                        </button>

                        <div className="flex items-center gap-1.5">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onOpenAdmin(game.id)}
                              aria-label={`Sửa ${game.title} trong quản trị`}
                              className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-full bg-[#C6A6FF]/18 hover:bg-[#C6A6FF]/32 site-sm font-medium text-[#FFFFFF] cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Sửa</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenGameDetail(game.id)}
                            className="btn-arrow-slide inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-full border border-white/25 hover:bg-white/12 text-[#FFFFFF] site-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <span>Chi tiết</span>
                            <ArrowUpRight className="arrow-icon w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 5. COMMUNITY POSTS FEED (Facebook-style text + image) */}
          <CommunityFeed
            firebaseUser={firebaseUser}
            authorName={userFullName || userDisplayName}
            authorHandle={userDisplayName}
            authorPhotoUrl={userPhotoUrl}
            isAdmin={isAdmin}
            authBusy={authBusy}
            publicMemberBadges={publicMemberBadges}
            onGoogleSignIn={onGoogleSignIn}
          />

          {/* 5. DEEP PURPLE LIVE STATISTICS & OFFICIAL CHANNELS */}
          <section
            id="stats"
            className="editorial-grid-dark relative overflow-hidden scroll-mt-[68px] py-9 sm:py-11 px-5 sm:px-8 text-[#FFFFFF]"
          >
            <div className="relative z-10 max-w-[1280px] mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div className="space-y-2 max-w-[60ch]">
                  <div className="site-sm font-medium uppercase tracking-[0.12em] text-[#C6A6FF]">
                    Dữ liệu thực tế từ Firestore
                  </div>
                  <h2 className="site-display font-medium tracking-[-0.025em] leading-[1.08] text-[clamp(1.9rem,3.8vw,3rem)]">
                    Số liệu cộng đồng
                  </h2>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_UI}
                  disabled={statsLoading}
                  onClick={() => void loadStats(true)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full border border-[#C6A6FF]/35 bg-white/10 hover:bg-white/18 transition-colors disabled:opacity-50 site-sm font-medium text-[#FFFFFF] cursor-pointer whitespace-nowrap self-start sm:self-end"
                >
                  <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`} />
                  <span>{statsLoading ? 'Đang tải...' : 'Làm mới'}</span>
                </motion.button>
              </div>

              <p className="sr-only" aria-live="polite">
                {statsStatus}
              </p>

              <AnimatePresence mode="wait" initial={false}>
                {statsLoading ? (
                  <motion.div
                    key="stats-skeleton"
                    aria-busy="true"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-8 border-y border-white/15"
                  >
                    {[
                      'Khách duy nhất',
                      'Tổng lượt xem trang',
                      'Lượt chơi trò chơi',
                      'Người chơi xếp hạng',
                    ].map((label) => (
                      <div key={label} className="space-y-2.5">
                        <div className="site-sm text-[#C6A6FF]/85">{label}</div>
                        <div className="h-9 w-24 rounded-[var(--radius-sm)] bg-white/15 animate-pulse" />
                      </div>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    key="stats-live"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-8 border-y border-white/15"
                  >
                    <div className="space-y-1">
                      <div className="site-sm text-sky-200/90">
                        {lang === 'en' ? 'Site Status' : 'Trạng thái trực tiếp'}
                      </div>
                      <div className="site-display text-[clamp(1.2rem,2.1vw,1.65rem)] font-bold text-[#FFFFFF] inline-flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            (visitors?.onlineVisitors ?? 0) > 0
                              ? 'bg-emerald-400 animate-pulse'
                              : 'bg-sky-300'
                          }`}
                        />
                        <span>
                          {(visitors?.onlineVisitors ?? 0) > 0
                            ? t.common.liveActive
                            : t.common.liveQuiet}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="site-sm text-sky-200/90">
                        {lang === 'en' ? 'Game Sessions' : 'Lượt chơi trò chơi'}
                      </div>
                      <div className="site-display text-[clamp(1.9rem,3.4vw,2.8rem)] font-medium text-sky-300">
                        <AnimatedCounter value={gameSummary?.totalSessions ?? 0} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="site-sm text-sky-200/90">
                        {lang === 'en' ? 'Ranked Players' : 'Người chơi xếp hạng'}
                      </div>
                      <div className="site-display text-[clamp(1.9rem,3.4vw,2.8rem)] font-medium text-[#FFFFFF]">
                        <AnimatedCounter value={gameSummary?.totalPlayers} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="site-sm text-sky-200/90">
                        {lang === 'en' ? 'Official Games' : 'Tựa game chính thức'}
                      </div>
                      <div className="site-display text-[clamp(1.9rem,3.4vw,2.8rem)] font-medium text-[#FFFFFF]">
                        {officialGames.length}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 site-sm text-[#EAE8ED]/80">
                    <span>Lưu lượng 7 ngày gần nhất</span>
                    <span className="text-[#C6A6FF] site-nums min-h-[21px]" aria-live="polite">
                      {statsLoading
                        ? 'Đang đồng bộ biểu đồ...'
                        : hoveredDay ?? 'Di chuột hoặc nhấn Tab vào cột để xem chi tiết'}
                    </span>
                  </div>

                  {statsLoading ? (
                    <div className="grid grid-cols-7 gap-2 sm:gap-5 h-44 items-end pt-4 border-b border-white/15 pb-3">
                      {[42, 68, 54, 82, 48, 76, 60].map((pct, idx) => (
                        <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end">
                          <div className="w-full flex items-end justify-center gap-1 h-[108px]">
                            <div
                              style={{ height: `${pct}%` }}
                              className="w-3 sm:w-5 rounded-t-[3px] bg-white/15 animate-pulse"
                            />
                            <div
                              style={{ height: `${Math.max(20, Math.round(pct * 0.55))}%` }}
                              className="w-2.5 sm:w-4 rounded-t-[3px] bg-white/10 animate-pulse"
                            />
                          </div>
                          <div className="h-4 w-8 rounded bg-white/15 animate-pulse" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="grid grid-cols-7 gap-2 sm:gap-5 h-44 items-end pt-4 border-b border-white/15 pb-3"
                      role="list"
                      aria-label="Biểu đồ lưu lượng 7 ngày gần nhất"
                    >
                      {dailyPoints.map((pt) => {
                        const pvHeight = Math.max(
                          pt.pageViews > 0 ? 12 : 4,
                          Math.round((pt.pageViews / maxDailyPv) * 100)
                        );
                        const uvHeight = Math.max(
                          pt.uniqueVisitors > 0 ? 8 : 0,
                          Math.round((pt.uniqueVisitors / maxDailyPv) * 100)
                        );
                        const daySummary = `${pt.label}: ${formatCount(pt.pageViews)} xem, ${formatCount(pt.uniqueVisitors)} duy nhất`;
                        return (
                          <div
                            key={pt.date}
                            role="listitem"
                            tabIndex={0}
                            aria-label={daySummary}
                            onMouseEnter={() => setHoveredDay(daySummary)}
                            onMouseLeave={() => setHoveredDay(null)}
                            onFocus={() => setHoveredDay(daySummary)}
                            onBlur={() => setHoveredDay(null)}
                            className="flex flex-col items-center gap-2 h-full justify-end rounded-[var(--radius-sm)] cursor-default"
                          >
                            <div className="w-full flex items-end justify-center gap-1 h-[108px]">
                              <motion.div
                                initial={{ scaleY: 0 }}
                                whileInView={{ scaleY: 1 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{ duration: 0.32, ease: EASE_ENTER }}
                                style={{ height: `${pvHeight}%`, transformOrigin: 'bottom center' }}
                                className="w-3 sm:w-5 rounded-t-[3px] bg-[#C6A6FF]"
                              />
                              {pt.uniqueVisitors > 0 && (
                                <motion.div
                                  initial={{ scaleY: 0 }}
                                  whileInView={{ scaleY: 1 }}
                                  viewport={{ once: true, amount: 0.2 }}
                                  transition={{ duration: 0.36, delay: 0.04, ease: EASE_ENTER }}
                                  style={{ height: `${uvHeight}%`, transformOrigin: 'bottom center' }}
                                  className="w-2.5 sm:w-4 rounded-t-[3px] bg-[#FFFFFF]"
                                />
                              )}
                            </div>
                            <span className="site-sm text-[#EAE8ED]/80 site-nums">{pt.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 space-y-5">
                  <div className="space-y-2">
                    <h3 className="site-body font-bold text-[#FFFFFF]">
                      Theo dõi kênh chính thức của chúng tôi
                    </h3>
                    <p className="site-sm text-[#EAE8ED]/80">
                      Nhận thông báo sớm nhất về bản cập nhật của 2 trò chơi và thông tin chính thức từ DSPHU Studio.
                    </p>
                  </div>

                  <div className="divide-y divide-white/15 border-y border-white/15">
                    <motion.a
                      href="https://www.youtube.com/@dsphu"
                      target="_blank"
                      rel="noopener noreferrer"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_UI}
                      className="site-arrow-nudge flex items-center justify-between gap-3 min-h-[56px] py-3.5 text-[#FFFFFF] hover:text-[#C6A6FF] transition-colors rounded-sm"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Bell className="w-4 h-4 text-[#C6A6FF] shrink-0" />
                        <span className="site-sm font-semibold truncate">
                          Kênh chính thức Zì Nè Studio
                        </span>
                      </span>
                      <ArrowUpRight className="site-arrow w-4 h-4 shrink-0" />
                    </motion.a>

                    <motion.a
                      href="mailto:dsphustudio27@gmail.com"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_UI}
                      className="site-arrow-nudge flex items-center justify-between gap-3 min-h-[56px] py-3.5 text-[#FFFFFF] hover:text-[#C6A6FF] transition-colors rounded-sm"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Mail className="w-4 h-4 text-[#C6A6FF] shrink-0" />
                        <span className="site-sm font-semibold truncate">
                          Email hỗ trợ chính thức
                        </span>
                      </span>
                      <ArrowUpRight className="site-arrow w-4 h-4 shrink-0" />
                    </motion.a>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 6. PROMINENT CONTACT COMPOSER (Compact & Dark-mode aware) */}
          <section
            id="contact"
            className="editorial-grid-light scroll-mt-[68px] py-9 sm:py-12 px-5 sm:px-8"
          >
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="text-center space-y-2">
                <div className="site-sm font-medium uppercase tracking-[0.1em] text-[#8952E8] dark:text-[#C6A6FF]">
                  Liên hệ riêng tư
                </div>
                <h2 className="site-display font-medium tracking-[-0.025em] leading-[1.08] text-[#111111] dark:text-[#F5F5F7] text-[clamp(1.85rem,4vw,2.9rem)]">
                  Gửi lời nhắn tới{' '}
                  <em className="italic text-[#8952E8] dark:text-[#C6A6FF]">DSPHU.</em>
                </h2>
                <p className="site-body text-[#524F5A] dark:text-[#B4B6C2] max-w-[52ch] mx-auto">
                  Góp ý về Hứng Tết Việt hoặc Thuyền Xuyên Việt. Lời nhắn được lưu riêng tư chỉ quản trị viên mới xem được.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="ai-input-glow rounded-[var(--radius-lg)] bg-[#FFFFFF] dark:bg-[#181A21] p-6 sm:p-8 space-y-5"
                noValidate
              >
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="zn-hp">Website</label>
                  <input
                    id="zn-hp"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="zn-name" className="block site-sm font-medium text-[#111111] dark:text-[#F5F5F7]">
                      Tên của bạn *
                    </label>
                    <input
                      id="zn-name"
                      type="text"
                      required
                      maxLength={100}
                      aria-invalid={formErrorField === 'name'}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder="Tên hoặc biệt danh"
                      className={`w-full min-h-[44px] h-11 px-4 rounded-[var(--radius-sm)] bg-[#F8F7F4] dark:bg-[#101218] border site-body text-[#111111] dark:text-[#F5F5F7] placeholder:text-[#6E6A78] dark:placeholder:text-[#8E91A0] transition-colors ${
                        formErrorField === 'name'
                          ? 'border-[#B91C1C]'
                          : 'border-[#111111]/12 dark:border-white/14 focus:border-[#8952E8] focus:bg-[#FFFFFF] dark:focus:bg-[#141720]'
                      }`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="zn-email" className="block site-sm font-medium text-[#111111] dark:text-[#F5F5F7]">
                      Email (không bắt buộc)
                    </label>
                    <input
                      id="zn-email"
                      type="email"
                      maxLength={200}
                      aria-invalid={formErrorField === 'email'}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="you@example.com"
                      className={`w-full min-h-[44px] h-11 px-4 rounded-[var(--radius-sm)] bg-[#F8F7F4] dark:bg-[#101218] border site-body text-[#111111] dark:text-[#F5F5F7] placeholder:text-[#6E6A78] dark:placeholder:text-[#8E91A0] transition-colors ${
                        formErrorField === 'email'
                          ? 'border-[#B91C1C]'
                          : 'border-[#111111]/12 dark:border-white/14 focus:border-[#8952E8] focus:bg-[#FFFFFF] dark:focus:bg-[#141720]'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="zn-link" className="block site-sm font-medium text-[#111111] dark:text-[#F5F5F7]">
                      Liên kết (không bắt buộc)
                    </label>
                    <input
                      id="zn-link"
                      type="url"
                      maxLength={300}
                      aria-invalid={formErrorField === 'link'}
                      value={link}
                      onChange={(e) => {
                        setLink(e.target.value);
                        clearFieldError('link');
                      }}
                      placeholder="https://..."
                      className={`w-full min-h-[44px] h-11 px-4 rounded-[var(--radius-sm)] bg-[#F8F7F4] dark:bg-[#101218] border site-body text-[#111111] dark:text-[#F5F5F7] placeholder:text-[#6E6A78] dark:placeholder:text-[#8E91A0] transition-colors ${
                        formErrorField === 'link'
                          ? 'border-[#B91C1C]'
                          : 'border-[#111111]/12 dark:border-white/14 focus:border-[#8952E8] focus:bg-[#FFFFFF] dark:focus:bg-[#141720]'
                      }`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="zn-reason" className="block site-sm font-medium text-[#111111] dark:text-[#F5F5F7]">
                      Chủ đề *
                    </label>
                    <select
                      id="zn-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value as ContactReason)}
                      className="w-full min-h-[44px] h-11 px-4 rounded-[var(--radius-sm)] bg-[#F8F7F4] dark:bg-[#101218] border border-[#111111]/12 dark:border-white/14 focus:border-[#8952E8] focus:bg-[#FFFFFF] dark:focus:bg-[#141720] site-body text-[#111111] dark:text-[#F5F5F7] transition-colors cursor-pointer"
                    >
                      {CONTACT_REASON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between site-sm">
                    <label htmlFor="zn-msg" className="font-medium text-[#111111] dark:text-[#F5F5F7]">
                      Nội dung *
                    </label>
                    <span className="text-[#524F5A] dark:text-[#B4B6C2] site-nums">{message.length}/1500</span>
                  </div>
                  <textarea
                    id="zn-msg"
                    required
                    rows={4}
                    maxLength={1500}
                    aria-invalid={formErrorField === 'message'}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      clearFieldError('message');
                    }}
                    placeholder="Viết góp ý, báo lỗi hoặc đề xuất hợp tác của bạn..."
                    className={`w-full p-4 rounded-[var(--radius-sm)] bg-[#F8F7F4] dark:bg-[#101218] border site-body text-[#111111] dark:text-[#F5F5F7] placeholder:text-[#6E6A78] dark:placeholder:text-[#8E91A0] resize-y transition-colors ${
                      formErrorField === 'message'
                        ? 'border-[#B91C1C]'
                        : 'border-[#111111]/12 dark:border-white/14 focus:border-[#8952E8] focus:bg-[#FFFFFF] dark:focus:bg-[#141720]'
                    }`}
                  />
                </div>

                <label
                  htmlFor="zn-privacy"
                  className="flex items-start gap-3 min-h-[44px] py-1 site-sm text-[#524F5A] dark:text-[#B4B6C2] cursor-pointer"
                >
                  <input
                    id="zn-privacy"
                    type="checkbox"
                    checked={privacyAccepted}
                    aria-invalid={formErrorField === 'privacy'}
                    onChange={(e) => {
                      setPrivacyAccepted(e.target.checked);
                      clearFieldError('privacy');
                    }}
                    className="mt-1 w-4 h-4 accent-[#8952E8] rounded shrink-0 cursor-pointer"
                  />
                  <span>
                    Tôi đồng ý lưu lời nhắn riêng tư trên máy chủ để quản trị viên xem và phản hồi.
                  </span>
                </label>

                <AnimatePresence mode="wait">
                  {formError ? (
                    <motion.div
                      key="form-error"
                      role="alert"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="flex items-start gap-2 px-4 py-3 rounded-[var(--radius-sm)] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/35 site-sm text-red-800 dark:text-red-200"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </motion.div>
                  ) : formSent ? (
                    <motion.div
                      key="form-sent"
                      role="status"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="flex items-start gap-2 px-4 py-3 rounded-[var(--radius-sm)] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/35 site-sm text-emerald-900 dark:text-emerald-200"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>Đã gửi lời nhắn thành công. Cảm ơn bạn đã liên hệ.</span>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <a
                    href="mailto:dsphustudio27@gmail.com"
                    className="site-sm text-[#524F5A] dark:text-[#B4B6C2] hover:text-[#8952E8] dark:hover:text-[#C6A6FF] transition-colors underline underline-offset-4 decoration-[#111111]/20 dark:decoration-white/20"
                  >
                    dsphustudio27@gmail.com
                  </a>

                  <motion.button
                    type="submit"
                    whileHover={{ scale: submitting ? 1 : 1.03 }}
                    whileTap={{ scaleX: submitting ? 1 : 1.04, scaleY: submitting ? 1 : 0.92 }}
                    transition={SPRING_JELLY}
                    disabled={submitting}
                    className={`btn-jelly btn-glow-soft inline-flex items-center justify-center min-w-[172px] min-h-[48px] px-6 py-3 rounded-full transition-colors duration-150 disabled:opacity-65 site-sm font-semibold text-[#FFFFFF] cursor-pointer whitespace-nowrap ${
                      formSent ? 'bg-emerald-700' : 'bg-[#24104F] dark:bg-[#8952E8] hover:bg-[#8952E8] dark:hover:bg-[#7039D4]'
                    }`}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {submitting ? (
                        <motion.span
                          key="submit-loading"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="inline-flex items-center gap-2"
                        >
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Đang gửi...</span>
                        </motion.span>
                      ) : formSent ? (
                        <motion.span
                          key="submit-sent"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="inline-flex items-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Đã gửi thành công</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="submit-idle"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                        >
                          Gửi lời nhắn
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </div>
              </form>
            </div>
          </section>
        </main>

        {/* COMPLETE EDITORIAL FOOTER */}
        <footer className="bg-[#111111] text-[#EAE8ED] pt-14 pb-28 md:pb-12 px-5 sm:px-8 lg:px-12">
          <div className="max-w-[1360px] mx-auto space-y-10">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
              <div className="space-y-3">
                <div className="site-display text-[26px] font-semibold text-[#FFFFFF]">
                  {siteName}
                </div>
                <p className="site-sm text-[#EAE8ED]/70 max-w-[30ch]">
                  Nền tảng trò chơi web Việt Nam độc lập do Đình Phú (DSPHU Studio) phát triển.
                </p>
              </div>

              <div className="space-y-3">
                <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#C6A6FF]">
                  3 Trò chơi chính thức
                </div>
                <ul className="space-y-2 site-sm text-[#EAE8ED]/80">
                  {officialGames.map((game) => (
                    <li key={game.id}>
                      <button
                        type="button"
                        onClick={() =>
                          game.playableId ? onPlayGame(game.playableId) : onOpenGameDetail(game.id)
                        }
                        className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
                      >
                        {game.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#C6A6FF]">
                  Khám phá
                </div>
                <ul className="space-y-2 site-sm text-[#EAE8ED]/80">
                  {NAV_ITEMS.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => scrollTo(item.id)}
                        className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      onClick={onOpenGuide}
                      className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
                    >
                      Hướng dẫn người mới
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onOpenVietnamQuiz}
                      className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
                    >
                      Xác minh người Việt Nam
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <div className="site-sm font-semibold uppercase tracking-[0.1em] text-[#C6A6FF]">
                  Tài khoản & Kênh
                </div>
                <ul className="space-y-2 site-sm text-[#EAE8ED]/80">
                  <li>
                    <a
                      href="https://www.youtube.com/@dsphu"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#FFFFFF] transition-colors"
                    >
                      Kênh chính thức Zì Nè Studio
                    </a>
                  </li>
                  <li>
                    <a
                      href="mailto:dsphustudio27@gmail.com"
                      className="hover:text-[#FFFFFF] transition-colors"
                    >
                      dsphustudio27@gmail.com
                    </a>
                  </li>
                  {userEmail ? (
                    <>
                      <li>
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
                        >
                          Cài đặt tài khoản
                        </button>
                      </li>
                      {isAdmin && (
                        <li>
                          <button
                            type="button"
                            onClick={() => onOpenAdmin()}
                            className="text-[#C6A6FF] hover:text-[#FFFFFF] transition-colors cursor-pointer font-semibold"
                          >
                            Quản trị website
                          </button>
                        </li>
                      )}
                    </>
                  ) : (
                    <li>
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onGoogleSignIn}
                        className="hover:text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Đăng nhập Google
                      </button>
                    </li>
                  )}
                  {onOpenTerms && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenTerms}
                        className="hover:text-[#FFFFFF] transition-colors cursor-pointer"
                      >
                        Điều khoản sử dụng
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div className="pt-6 border-t border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 site-sm text-[#EAE8ED]/65">
              <span>{footerCopyright}</span>
              <span className="tabular-nums">Phiên bản {WEB_VERSION} · Chơi trực tiếp trên web</span>
            </div>
          </div>
        </footer>

        {/* Exit-Intent Voucher Popup (triggers once per session on cursor leave after 10s) */}
        <AnimatePresence>
          {exitVoucherOpen && topActiveVoucher && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="exit-voucher-title"
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                onClick={() => setExitVoucherOpen(false)}
                className="absolute inset-0 bg-[#111111]/60"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: EASE_ENTER } }}
                exit={{ opacity: 0, scale: 0.95, y: 8, transition: { duration: 0.14, ease: EASE_EXIT } }}
                className="relative w-full max-w-md rounded-3xl bg-[#F8F7F4] dark:bg-[#181A21] border border-[#111111]/12 dark:border-white/15 p-5 sm:p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#EA580C] dark:text-amber-400">
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Khoan đã · Quà tặng dành riêng cho bạn</span>
                    </div>
                    <h2 id="exit-voucher-title" className="site-display text-[22px] font-bold text-[#111111] dark:text-[#F5F5F7] leading-snug">
                      Lưu nhanh mã trước khi rời trang
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Đóng cửa sổ quà tặng"
                    onClick={() => setExitVoucherOpen(false)}
                    className="w-9 h-9 rounded-full border border-[#111111]/14 dark:border-white/18 bg-white dark:bg-[#232632] text-[#524F5A] dark:text-[#D1D3DE] hover:text-[#111111] dark:hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <VoucherTicketCard
                  voucher={topActiveVoucher}
                  compact
                  isCopied={copiedVoucherCode === topActiveVoucher.code}
                  isSaved={savedVoucherCodes.includes(topActiveVoucher.code)}
                  onCopy={handleCopyVoucher}
                  onUse={(code) => {
                    setExitVoucherOpen(false);
                    onOpenPromoModal(code);
                  }}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Mobile Thumb-Zone Quick Bar */}
        <nav
          aria-label="Hành động nhanh di động"
          className="thumb-dock-glass md:hidden fixed inset-x-0 bottom-0 z-40 px-3 pt-2 pb-[calc(0.6rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center gap-2 max-w-md mx-auto">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={SPRING_UI}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-full border border-[#0B63F6]/30 bg-[#0B63F6]/10 dark:bg-[#0B63F6]/20 site-sm font-bold text-[#0B63F6] dark:text-sky-300 cursor-pointer"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>{t.common.home}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={SPRING_UI}
              onClick={() => (onOpenDsphu ? onOpenDsphu() : scrollTo('about'))}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-full border border-[#111111]/16 dark:border-white/18 bg-[#FFFFFF] dark:bg-[#1C1E26] site-sm font-semibold text-[#111111] dark:text-[#F5F5F7] cursor-pointer"
            >
              <Info className="w-4 h-4" aria-hidden="true" />
              <span>DSPHU</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scaleX: 1.045, scaleY: 0.91 }}
              transition={SPRING_JELLY}
              onClick={() => scrollTo('games')}
              className="btn-jelly flex-[1.15] inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-[#24104F] dark:bg-[#8952E8] site-sm font-bold text-[#FFFFFF] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-[#C6A6FF] dark:text-white" aria-hidden="true" />
              <span>Chơi game</span>
            </motion.button>
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
};
