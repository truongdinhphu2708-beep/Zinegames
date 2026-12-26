import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Cookie,
  Crown,
  Database,
  Gamepad2,
  Gift,
  Globe,
  Heart,
  History,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Trophy,
  User as UserIcon,
  Volume2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AvatarPresetId,
  GameSettings,
  MemberBadge,
  OnboardingPreferences,
  OnboardingUserGroup,
  PlayHistoryItem,
  PlayerProfile,
  ProfileThemeId,
  RedeemedGiftRecord,
  WEB_VERSION,
} from '../types';
import { useLanguage } from '../i18n/translations';
import { computePlayerLevel, isBadgePlusActive } from '../services/hubService';
import { deleteCookie, COOKIE_NAMES } from '../utils/cookies';
import { BlackTickBadge, PlusBadge } from './MembershipBadges';
import { RedeemResult } from '../services/promoService';
import {
  DEVELOPER_HANDLE,
  formatAtHandle,
  getHandleInitials,
  getRemainingRenameWait,
  isDsphuOwner,
} from '../utils/handleUtils';
import { playUiSound, setSoundEffectsEnabled } from '../utils/soundEffects';
import { compressImageFile } from '../utils/storage';
import { GoogleGIcon } from './GoogleGIcon';
import { PromoCodeCardContent } from './PromoCodeModal';
import { UserHandleBadge } from './UserHandleBadge';
import { VIETNAM_FLAG_ICON_SRC, VietnamVerifiedBadge } from './VietnameseQuizModal';

interface GoogleUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface SettingsViewProps {
  profile: PlayerProfile;
  settings: GameSettings;
  coins: number;
  truckItems: number;
  banhTrangItems: number;
  googleUser: GoogleUserSummary | null;
  firebaseUser: User | null;
  ownedRedemptions: RedeemedGiftRecord[];
  authBusy: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onUpdateProfile: (updates: Partial<PlayerProfile>) => void;
  onUpdateSettings: (updates: Partial<GameSettings>) => void;
  onPromoRedeemed: (result: RedeemResult) => void;
  onEquipGift: (gift: RedeemedGiftRecord | undefined) => void;
  onResetScores: () => void;
  onRefreshAssets: () => void;
  onGoToPortal: () => void;
  onboarding?: OnboardingPreferences;
  onOpenOnboarding?: () => void;
  onOpenVietnamQuiz?: () => void;
  myMemberBadge?: MemberBadge | null;
  gamesPlayed?: number;
  totalStars?: number;
  bestScore?: number;
  favoriteGameIds?: string[];
  playHistory?: PlayHistoryItem[];
  profileTheme?: ProfileThemeId;
  onChangeProfileTheme?: (theme: ProfileThemeId) => void;
  onOpenPlus?: () => void;
  onReopenCookieBanner?: () => void;
}

type SettingsCategoryId =
  | 'profile'
  | 'codes'
  | 'account'
  | 'inventory'
  | 'audio'
  | 'preferences'
  | 'data';

const ONBOARDING_GROUP_NAMES: Record<OnboardingUserGroup, string> = {
  casual_gamer: 'Người chơi giải trí',
  tet_lover: 'Đam mê không khí Tết',
  speedrunner: 'Săn kỷ lục & điểm cao',
  explorer: 'Khám phá cốt truyện',
  creator: 'Sáng tạo & tuỳ biến',
};

const AVATAR_COLORS: { id: AvatarPresetId; label: string; bgClass: string }[] = [
  { id: 'indigo', label: 'Tím Đêm', bgClass: 'from-[#24104F] to-[#8952E8]' },
  { id: 'crimson', label: 'Đỏ Tết', bgClass: 'from-rose-700 to-red-500' },
  { id: 'amber', label: 'Vàng Mai', bgClass: 'from-amber-600 to-orange-500' },
  { id: 'emerald', label: 'Xanh Lộc', bgClass: 'from-emerald-700 to-teal-500' },
  { id: 'slate', label: 'Than Chì', bgClass: 'from-slate-800 to-slate-600' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  settings,
  coins,
  truckItems,
  banhTrangItems,
  googleUser,
  firebaseUser,
  ownedRedemptions,
  authBusy,
  authError,
  onGoogleSignIn,
  onGoogleSignOut,
  onUpdateProfile,
  onUpdateSettings,
  onPromoRedeemed,
  onEquipGift,
  onResetScores,
  onRefreshAssets,
  onGoToPortal,
  onboarding,
  onOpenOnboarding,
  onOpenVietnamQuiz,
  myMemberBadge = null,
  gamesPlayed = 0,
  totalStars = 0,
  bestScore = 0,
  favoriteGameIds = [],
  playHistory = [],
  profileTheme = 'blue',
  onChangeProfileTheme,
  onOpenPlus,
  onReopenCookieBanner,
}) => {
  const { lang, t, setLang } = useLanguage();
  const levelInfo = useMemo(
    () => computePlayerLevel(gamesPlayed, totalStars, bestScore),
    [gamesPlayed, totalStars, bestScore]
  );
  const plusActive = isBadgePlusActive(myMemberBadge);
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('profile');
  // Instant mobile/tablet detail view - no scrolling down after tapping a category!
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [cacheRefreshed, setCacheRefreshed] = useState(false);
  const [fullNameDraft, setFullNameDraft] = useState(
    profile.fullName || googleUser?.displayName || profile.name.replace(/^@+/, '')
  );
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [nameFeedback, setNameFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detailPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setNameDraft(profile.name);
  }, [profile.name]);

  useEffect(() => {
    setFullNameDraft(
      profile.fullName || googleUser?.displayName || profile.name.replace(/^@+/, '')
    );
  }, [profile.fullName, googleUser?.displayName, profile.name]);

  const activePreset =
    AVATAR_COLORS.find((c) => c.id === profile.avatarPreset) ?? AVATAR_COLORS[0];
  const initials = getHandleInitials(profile.name);
  const formattedHandle = formatAtHandle(profile.name, googleUser?.email);
  const renameWait = getRemainingRenameWait(profile.nameChangedAt);
  const canOwnDsphu = isDsphuOwner(googleUser?.email, true);
  const equippedGift = profile.equippedGift;

  const ownedGifts = useMemo(
    () => ownedRedemptions.filter((r) => r.type === 'gift'),
    [ownedRedemptions]
  );

  const rewardHistory = useMemo(
    () => ownedRedemptions.filter((r) => r.type === 'reward'),
    [ownedRedemptions]
  );

  const selectCategory = (id: SettingsCategoryId) => {
    playUiSound('select');
    setActiveCategory(id);
    setMobileShowDetail(true);
    // Keep desktop sticky view at top instantly without forcing mobile user to scroll
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const setupSteps = useMemo(() => {
    const steps = [
      { label: 'Kết nối Google', done: Boolean(googleUser) },
      { label: 'Tên @handle', done: formattedHandle.length > 1 && formattedHandle !== '@khach' },
      { label: 'Ảnh đại diện', done: Boolean(profile.avatarImage) },
      { label: 'Gu chơi game', done: Boolean(onboarding?.completed && !onboarding.skipped) },
    ];
    const completed = steps.filter((s) => s.done).length;
    return { steps, completed, total: steps.length };
  }, [googleUser, formattedHandle, profile.avatarImage, onboarding]);

  const categories = useMemo(
    () =>
      [
        {
          id: 'profile' as SettingsCategoryId,
          title: 'Hồ sơ & Ảnh đại diện',
          subtitle: `${profile.fullName || formattedHandle} (${formattedHandle}) · Đổi tên & @user`,
          meta: profile.avatarImage ? 'Đã có ảnh' : activePreset.label,
          progress: profile.avatarImage ? 100 : 60,
          icon: <UserIcon className="w-5 h-5" aria-hidden="true" />,
          keywords: 'ho so anh dai dien ten handle avatar mau',
        },
        {
          id: 'codes' as SettingsCategoryId,
          title: 'Mã quà & Trang trí web',
          subtitle: 'Nhập code ưu đãi, nhận quà gắn hồ sơ',
          meta: ownedGifts.length > 0 ? `${ownedGifts.length} quà` : 'Nhập mã',
          progress: ownedGifts.length > 0 ? 100 : 35,
          icon: <Gift className="w-5 h-5" aria-hidden="true" />,
          keywords: 'ma code qua tang voucher uu dai trang tri gan ho so',
        },
        {
          id: 'account' as SettingsCategoryId,
          title: 'Tài khoản Google',
          subtitle: googleUser ? googleUser.email || 'Đã xác thực' : 'Chưa đăng nhập',
          meta: googleUser ? 'Đã kết nối' : 'Khách',
          progress: googleUser ? 100 : 20,
          icon: <ShieldCheck className="w-5 h-5" aria-hidden="true" />,
          keywords: 'tai khoan google dang nhap dang xuat xac thuc',
        },
        {
          id: 'inventory' as SettingsCategoryId,
          title: 'Kho đồ hỗ trợ',
          subtitle: 'Xu & vật phẩm dùng trong Hứng Tết Việt',
          meta: `${coins.toLocaleString('vi-VN')} Xu`,
          progress: Math.min(100, Math.max(15, truckItems + banhTrangItems > 0 ? 75 : 25)),
          icon: <ShoppingBag className="w-5 h-5" aria-hidden="true" />,
          keywords: 'xu kho do cua hang xe tai banh trang vat pham',
        },
        {
          id: 'audio' as SettingsCategoryId,
          title: 'Âm thanh & Hiệu ứng',
          subtitle: 'Hiệu ứng nút bấm, còi xe và tương tác game',
          meta: settings.soundEffects ? 'Đang bật' : 'Đang tắt',
          progress: settings.soundEffects ? 100 : 15,
          icon: <Volume2 className="w-5 h-5" aria-hidden="true" />,
          keywords: 'am thanh tieng hieu ung loa tat bat',
        },
        ...(onOpenOnboarding
          ? [
              {
                id: 'preferences' as SettingsCategoryId,
                title: 'Sở thích trải nghiệm',
                subtitle:
                  onboarding?.completed && !onboarding.skipped
                    ? ONBOARDING_GROUP_NAMES[onboarding.userGroup]
                    : 'Chọn gu chơi game cho trang chủ',
                meta: onboarding?.completed && !onboarding.skipped ? 'Đã thiết lập' : 'Chưa chọn',
                progress: onboarding?.completed && !onboarding.skipped ? 100 : 20,
                icon: <Sliders className="w-5 h-5" aria-hidden="true" />,
                keywords: 'so thich onboarding ca nhan hoa gu choi',
              },
            ]
          : []),
        {
          id: 'data' as SettingsCategoryId,
          title: 'Dữ liệu & Bộ nhớ',
          subtitle: 'Làm mới tài nguyên 2 game hoặc đặt lại điểm',
          meta: cacheRefreshed ? 'Đã làm mới' : WEB_VERSION,
          progress: 100,
          icon: <Database className="w-5 h-5" aria-hidden="true" />,
          keywords: 'du lieu tai nguyen bo nho dem dat lai diem xoa phien ban',
        },
      ] as {
        id: SettingsCategoryId;
        title: string;
        subtitle: string;
        meta: string;
        progress: number;
        icon: React.ReactNode;
        keywords: string;
      }[],
    [
      formattedHandle,
      profile.avatarImage,
      activePreset.label,
      ownedGifts.length,
      googleUser,
      coins,
      truckItems,
      banhTrangItems,
      settings.soundEffects,
      onOpenOnboarding,
      onboarding,
      cacheRefreshed,
    ]
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.keywords.includes(q)
    );
  }, [categories, searchQuery]);

  const cleanDraftFullName = fullNameDraft.trim().slice(0, 60);
  const currentFullName = (profile.fullName ?? '').trim();
  const nextFormattedHandle = formatAtHandle(nameDraft, googleUser?.email);
  const hasNameChanges =
    cleanDraftFullName !== currentFullName || nextFormattedHandle !== profile.name;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (renameWait.locked) return;
    if (!cleanDraftFullName) {
      setNameFeedback({ type: 'error', text: 'Vui lòng nhập tên hiển thị trước khi lưu.' });
      return;
    }
    if (nextFormattedHandle.toLowerCase() === DEVELOPER_HANDLE && !canOwnDsphu) {
      setNameDraft(profile.name);
      setNameFeedback({
        type: 'error',
        text: 'Tên @dsphu dành riêng cho nhà phát triển chính thức.',
      });
      return;
    }
    if (!hasNameChanges) {
      setNameDraft(profile.name);
      return;
    }
    playUiSound('remember');
    onUpdateProfile({
      fullName: cleanDraftFullName,
      name: nextFormattedHandle,
      nameChangedAt: Date.now(),
    });
    setFullNameDraft(cleanDraftFullName);
    setNameDraft(nextFormattedHandle);
    setNameFeedback({
      type: 'success',
      text: `Đã cập nhật thành "${cleanDraftFullName}" (${nextFormattedHandle}) trên toàn website.`,
    });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 480);
      playUiSound('remember');
      onUpdateProfile({ avatarImage: dataUrl });
    } catch {
      // Ignore invalid image files
    } finally {
      e.target.value = '';
    }
  };

  const avatarSrc = profile.avatarImage || googleUser?.photoURL || null;

  return (
    <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* LEFT COLUMN: Hidden on mobile while viewing an opened detail panel so content appears instantly without scrolling */}
      <aside
        className={`lg:col-span-5 space-y-5 ${mobileShowDetail ? 'hidden lg:block' : 'block'}`}
      >
        <div className="rounded-[24px] bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 shadow-[0_12px_32px_rgba(36,16,79,0.06)] space-y-5">
          <div className="flex items-center gap-4">
            <div
              className={`relative w-16 h-16 rounded-2xl bg-gradient-to-br ${activePreset.bgClass} text-[#FFFFFF] site-display font-semibold text-xl flex items-center justify-center shrink-0 overflow-hidden shadow-sm ${
                equippedGift?.giftStyle === 'frame' ? 'ring-3 ring-[#8952E8] ring-offset-2' : ''
              }`}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={`Ảnh đại diện ${formattedHandle}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="site-sm font-medium text-[#8952E8]">Xin chào,</p>
              {profile.fullName && (
                <p className="text-[17px] font-bold text-[#111111] truncate">{profile.fullName}</p>
              )}
              <div className="flex items-center gap-2 min-w-0">
                <div className={`${profile.fullName ? 'site-sm font-semibold text-[#524F5A]' : 'text-[19px] font-bold text-[#111111]'} truncate`}>
                  <UserHandleBadge
                    name={formattedHandle}
                    email={googleUser?.email}
                    vietnamVerified={Boolean(profile.vietnamVerified)}
                  />
                </div>
                {equippedGift && (
                  <span
                    title={`Đang gắn: ${equippedGift.giftName || equippedGift.title}`}
                    className="inline-flex items-center gap-1 shrink-0"
                  >
                    {equippedGift.giftImage ? (
                      <img
                        src={equippedGift.giftImage}
                        alt={equippedGift.giftName || equippedGift.title}
                        className="w-6 h-6 rounded-md object-cover border border-[#8952E8]/40"
                      />
                    ) : (
                      <span className="text-base leading-none">{equippedGift.giftIcon || '🎁'}</span>
                    )}
                  </span>
                )}
              </div>
              <p className="site-sm text-[#524F5A] truncate">
                {googleUser ? googleUser.email || 'Đã đồng bộ Google' : 'Chế độ khách · Chưa lưu đám mây'}
              </p>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#8952E8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mục cài đặt hoặc mã quà..."
              aria-label="Tìm mục cài đặt"
              className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-[#F4F2FA] border border-transparent focus:border-[#8952E8]/45 focus:bg-[#FFFFFF] site-sm text-[#111111] placeholder:text-[#6E687B] focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#524F5A] hover:text-[#111111] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              onGoToPortal();
            }}
            className="w-full rounded-2xl border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#8952E8]/40 p-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
          >
            <span className="w-11 h-11 rounded-full bg-[#24104F] text-[#FFFFFF] inline-flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="site-body font-semibold text-[#111111]">Quay lại chọn game</p>
              <p className="site-sm text-[#524F5A] truncate">3 tựa game chính thức · {WEB_VERSION}</p>
            </div>
          </button>
        </div>

        <div className="space-y-2.5" role="tablist" aria-label="Danh mục cài đặt">
          {filteredCategories.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-6 text-center space-y-2">
              <p className="site-sm font-medium text-[#111111]">Không tìm thấy mục phù hợp</p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="site-sm font-semibold text-[#8952E8] hover:underline cursor-pointer"
              >
                Hiển thị tất cả mục
              </button>
            </div>
          ) : (
            filteredCategories.map((cat) => {
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectCategory(cat.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer space-y-3 ${
                    isSelected
                      ? 'bg-[#FFFFFF] border-[#8952E8] shadow-[0_10px_28px_rgba(137,82,232,0.12)]'
                      : 'bg-[#FFFFFF] border-[#EAE8ED] hover:border-[#8952E8]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="site-body font-semibold text-[#111111] truncate">{cat.title}</p>
                      <p className="site-sm text-[#524F5A] truncate">{cat.subtitle}</p>
                    </div>
                    <span
                      className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#8952E8] text-[#FFFFFF]'
                          : 'bg-[#F4F2FA] text-[#5B21B6]'
                      }`}
                    >
                      {cat.icon}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-[#EAE8ED] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#24104F] to-[#8952E8]"
                        style={{ width: `${cat.progress}%` }}
                      />
                    </div>
                    <span className="site-sm font-medium text-[#524F5A] tabular-nums whitespace-nowrap">
                      {cat.meta}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* RIGHT COLUMN: Sticky on desktop + instant top screen on mobile when a category is tapped! */}
      <section
        ref={detailPanelRef}
        className={`lg:col-span-7 lg:sticky lg:top-20 rounded-[28px] bg-[#FFFFFF] border border-[#EAE8ED] shadow-[0_16px_40px_rgba(36,16,79,0.08)] overflow-hidden ${
          mobileShowDetail ? 'block' : 'hidden lg:block'
        }`}
      >
        {/* Mobile Back to Categories button */}
        <div className="lg:hidden px-4 py-3 border-b border-[#EAE8ED] bg-[#FFFFFF] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              setMobileShowDetail(false);
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            className="inline-flex items-center gap-2 min-h-[40px] px-2 site-sm font-semibold text-[#24104F] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại danh mục</span>
          </button>
          <span className="site-sm text-[#6E687B] truncate max-w-[55%]">
            {categories.find((c) => c.id === activeCategory)?.title}
          </span>
        </div>

        {/* Curved Geometric Purple Banner */}
        <div className="relative bg-gradient-to-br from-[#24104F] via-[#5321A8] to-[#8952E8] text-[#FFFFFF] px-6 sm:px-8 pt-6 pb-11 overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 600 220"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
          >
            <circle cx="95" cy="40" r="95" fill="#C6A6FF" fillOpacity="0.32" />
            <circle cx="520" cy="180" r="120" fill="#FFFFFF" fillOpacity="0.16" />
            <circle cx="385" cy="25" r="55" fill="none" stroke="#FFFFFF" strokeWidth="18" strokeOpacity="0.16" />
            <path d="M220 -20 L290 220" stroke="#C6A6FF" strokeWidth="6" strokeOpacity="0.22" />
            <path d="M245 -20 L315 220" stroke="#C6A6FF" strokeWidth="6" strokeOpacity="0.14" />
          </svg>

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-md">
              <p className="site-sm text-[#E5D7FF] font-medium">
                Hồ sơ &amp; Cài đặt · {WEB_VERSION}
              </p>
              <h1 className="site-display text-[28px] sm:text-[36px] font-semibold leading-[1.08] tracking-[-0.02em]">
                {categories.find((c) => c.id === activeCategory)?.title}
              </h1>
            </div>

            <div className="space-y-1.5 sm:text-right shrink-0">
              <div className="site-sm font-medium text-[#E5D7FF] tabular-nums">
                Hoàn thiện: {setupSteps.completed}/{setupSteps.total}
              </div>
              <div className="w-40 h-2 rounded-full bg-white/25 overflow-hidden sm:ml-auto">
                <div
                  className="h-full rounded-full bg-[#FFFFFF]"
                  style={{ width: `${Math.round((setupSteps.completed / setupSteps.total) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* White Curved Body */}
        <div className="relative -mt-6 rounded-t-[28px] bg-[#FFFFFF] px-5 sm:px-8 pt-6 pb-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EAE8ED]">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-14 h-14 -mt-10 rounded-2xl border-4 border-[#FFFFFF] bg-gradient-to-br ${activePreset.bgClass} text-[#FFFFFF] site-display font-semibold text-lg flex items-center justify-center shrink-0 overflow-hidden shadow-md`}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={`Ảnh đại diện ${formattedHandle}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div>
                <div className="site-body font-bold text-[#111111] flex flex-wrap items-center gap-2">
                  <span>{profile.fullName ? `${profile.fullName} (${formattedHandle})` : formattedHandle}</span>
                  {myMemberBadge?.blackTick && <BlackTickBadge size="sm" />}
                  {plusActive && <PlusBadge size="xs" />}
                  {profile.vietnamVerified && <VietnamVerifiedBadge size="sm" />}
                  {equippedGift && (
                    <span className="site-sm font-medium text-[#0B63F6]">
                      · {equippedGift.giftName || equippedGift.title}
                    </span>
                  )}
                </div>
                <p className="site-sm text-[#524F5A] tabular-nums">
                  {coins.toLocaleString('vi-VN')} Xu · {truckItems} Xe tải VN · {banhTrangItems} Bánh tráng
                </p>
              </div>
            </div>

            {onOpenPlus && (
              <button
                type="button"
                onClick={onOpenPlus}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0B63F6] hover:bg-[#0952CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{plusActive ? t.plus.activeBadge : t.nav.plus}</span>
              </button>
            )}
          </div>

          {/* Hub Progression Card: Level/XP, Achievements, Language & Cookies */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#0B63F6]" aria-hidden="true" />
                <span className="text-sm font-extrabold text-slate-900">
                  {lang === 'en' ? `Level ${levelInfo.level}` : `Cấp độ ${levelInfo.level}`}
                </span>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  ({levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP)
                </span>
              </div>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {gamesPlayed} {lang === 'en' ? 'games' : 'ván'} · {bestScore.toLocaleString('vi-VN')} max
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0B63F6] transition-all"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>

            {/* Quick Achievements */}
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  gamesPlayed >= 1
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-400 border-slate-200'
                }`}
              >
                {lang === 'en' ? 'First Match' : 'Tân binh'}
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  bestScore >= 500
                    ? 'bg-[#0B63F6]/10 text-[#0B63F6] border-[#0B63F6]/30'
                    : 'bg-white text-slate-400 border-slate-200'
                }`}
              >
                500+ {lang === 'en' ? 'Score' : 'Điểm'}
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg border ${
                  totalStars >= 50
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-white text-slate-400 border-slate-200'
                }`}
              >
                50+ {lang === 'en' ? 'Stars' : 'Vật phẩm'}
              </span>
              <span className="px-2.5 py-1 rounded-lg border bg-white text-slate-700 border-slate-200 inline-flex items-center gap-1">
                <Heart className="w-3 h-3 text-rose-500" aria-hidden="true" />
                {favoriteGameIds.length} {lang === 'en' ? 'Favorites' : 'Yêu thích'}
              </span>
            </div>

            {/* Language & Cookie & Profile Theme */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#0B63F6]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setLang('vi')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    lang === 'vi'
                      ? 'bg-[#0B63F6] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  Tiếng Việt
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#0B63F6] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  English
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {onChangeProfileTheme && (
                  (['blue', 'slate', 'midnight', 'emerald'] as ProfileThemeId[]).map((tid) => (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onChangeProfileTheme(tid)}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold capitalize cursor-pointer border ${
                        profileTheme === tid
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {tid}
                    </button>
                  ))
                )}
                <button
                  type="button"
                  onClick={() => {
                    deleteCookie(COOKIE_NAMES.consent);
                    onReopenCookieBanner?.();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-[#0B63F6] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Cookie className="w-3.5 h-3.5 text-[#0B63F6]" aria-hidden="true" />
                  <span>Cookies</span>
                </button>
              </div>
            </div>

            {playHistory.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                  <History className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Recent Play History' : 'Lịch sử chơi gần đây'}</span>
                </p>
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {playHistory.slice(0, 5).map((item, idx) => (
                    <div
                      key={`${item.gameId}-${item.playedAtMs}-${idx}`}
                      className="flex items-center justify-between text-xs text-slate-700 bg-white px-2.5 py-1.5 rounded-lg border border-slate-100"
                    >
                      <span className="font-semibold truncate">{item.title}</span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {typeof item.score === 'number' ? `${item.score}đ · ` : ''}
                        {new Date(item.playedAtMs).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* PANEL: PROFILE */}
          {activeCategory === 'profile' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <div
                  className={`w-24 h-24 rounded-2xl bg-gradient-to-br ${activePreset.bgClass} text-[#FFFFFF] site-display font-semibold text-2xl flex items-center justify-center shrink-0 overflow-hidden shadow-sm`}
                >
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={`Ảnh đại diện của ${formattedHandle}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="space-y-2.5 flex-1">
                  <div>
                    <h2 className="site-body font-bold text-[#111111]">Ảnh đại diện</h2>
                    <p className="site-sm text-[#524F5A]">
                      Hỗ trợ ảnh JPG/PNG/WebP. Tự nén nhẹ để hiển thị mượt trên di động.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        fileInputRef.current?.click();
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" aria-hidden="true" />
                      <span>Tải ảnh lên</span>
                    </button>
                    {profile.avatarImage && (
                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('tap');
                          onUpdateProfile({ avatarImage: undefined });
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl border border-[#EAE8ED] hover:border-rose-300 text-rose-600 site-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>Gỡ ảnh</span>
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveName} className="space-y-3 pt-4 border-t border-[#EAE8ED]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="site-sm font-semibold text-[#111111]">
                    Đổi tên &amp; @user
                  </span>
                  <span className="text-[12px] font-medium text-[#524F5A]">
                    {renameWait.locked
                      ? `Đã đổi gần đây · Còn ${renameWait.remainingDays} ngày để đổi lại`
                      : '7 ngày đổi được 1 lần'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="player-full-name"
                      className="block text-[12px] font-semibold text-[#524F5A] mb-1"
                    >
                      Tên hiển thị
                    </label>
                    <input
                      id="player-full-name"
                      type="text"
                      value={fullNameDraft}
                      disabled={renameWait.locked}
                      maxLength={60}
                      onChange={(e) => setFullNameDraft(e.target.value)}
                      placeholder="VD: Minh Anh"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EAE8ED] bg-[#F8F7F4] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-body text-[#111111] focus:outline-none disabled:opacity-60 transition-colors"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="player-display-name"
                      className="block text-[12px] font-semibold text-[#524F5A] mb-1"
                    >
                      Tên @user
                    </label>
                    <input
                      id="player-display-name"
                      type="text"
                      value={nameDraft}
                      disabled={renameWait.locked}
                      maxLength={80}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="@tennguoidung"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EAE8ED] bg-[#F8F7F4] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-body font-mono text-[#111111] focus:outline-none disabled:opacity-60 transition-colors"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[#6E687B]">
                    Sau khi lưu tên hiển thị và @user, bạn cần chờ đủ 7 ngày cho lần thay đổi tiếp theo.
                  </p>
                  <button
                    type="submit"
                    disabled={renameWait.locked || !cleanDraftFullName || !hasNameChanges}
                    className="min-h-[44px] px-5 rounded-xl bg-[#111111] hover:bg-[#24104F] text-[#FFFFFF] site-sm font-semibold shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    {renameWait.locked ? `Chờ ${renameWait.remainingDays} ngày` : 'Lưu tên & @user'}
                  </button>
                </div>

                {nameFeedback && (
                  <div
                    role="status"
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                      nameFeedback.type === 'success'
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border border-rose-200 text-rose-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{nameFeedback.text}</span>
                  </div>
                )}
              </form>

              <div className="space-y-2.5 pt-4 border-t border-[#EAE8ED]">
                <p className="site-sm font-semibold text-[#111111]">
                  Màu biểu tượng chữ cái
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {AVATAR_COLORS.map((color) => {
                    const selected = profile.avatarPreset === color.id && !profile.avatarImage;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => {
                          playUiSound('select');
                          onUpdateProfile({
                            avatarPreset: color.id,
                            avatarImage: undefined,
                          });
                        }}
                        className={`min-h-[42px] px-3.5 rounded-xl border site-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#8952E8] bg-[#F4F2FA] text-[#24104F]'
                            : 'border-[#EAE8ED] text-[#3F3B49] hover:border-[#8952E8]/40'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full bg-gradient-to-br ${color.bgClass} flex items-center justify-center text-[#FFFFFF]`}
                          aria-hidden="true"
                        >
                          {selected && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span>{color.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vietnam Verification & New User Guide Actions */}
              <div className="pt-4 border-t border-[#EAE8ED] grid grid-cols-1 sm:grid-cols-2 gap-3">
                {onOpenVietnamQuiz && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('select');
                      onOpenVietnamQuiz();
                    }}
                    className={`rounded-2xl border p-4 text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                      profile.vietnamVerified
                        ? 'border-[#DA251D]/30 bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                        : 'border-[#EAE8ED] bg-[#F8F7F4] hover:border-[#DA251D]/50'
                    }`}
                  >
                    <img
                      src={VIETNAM_FLAG_ICON_SRC}
                      alt="Cờ Việt Nam"
                      className="w-9 h-6 rounded-[4px] object-cover border border-[#DA251D]/35 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="site-sm font-bold text-[#111111]">
                        {profile.vietnamVerified ? 'Đã xác minh người Việt' : 'Xác minh người Việt Nam'}
                      </p>
                      <p className="site-sm text-[#524F5A] truncate">
                        {profile.vietnamVerified ? 'Bấm để chơi lại câu hỏi vui' : 'Đúng 3 câu nhận huy hiệu cờ'}
                      </p>
                    </div>
                  </button>
                )}
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('select');
                      onOpenOnboarding();
                    }}
                    className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] hover:border-[#8952E8]/50 p-4 text-left flex items-center gap-3.5 transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#8952E8]/15 text-[#8952E8] inline-flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="site-sm font-bold text-[#111111]">Hướng dẫn người mới</p>
                      <p className="site-sm text-[#524F5A] truncate">Xem lại cách chơi 2 game &amp; mẹo</p>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* PANEL: PROMO CODES & GIFTS DECORATION */}
          {activeCategory === 'codes' && (
            <div className="space-y-6">
              <PromoCodeCardContent
                compact
                googleUser={firebaseUser}
                authBusy={authBusy}
                onGoogleSignIn={onGoogleSignIn}
                onRedeemed={onPromoRedeemed}
                onEquipGift={(gift) => {
                  playUiSound('remember');
                  onEquipGift(gift);
                }}
              />

              {/* Equipped Gift & Owned Gift Gallery */}
              <div className="space-y-3 pt-2 border-t border-[#EAE8ED]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="site-body font-bold text-[#111111] inline-flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#8952E8]" />
                    <span>Bộ sưu tập quà đã nhận ({ownedGifts.length})</span>
                  </h2>
                  {equippedGift && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        onEquipGift(undefined);
                      }}
                      className="site-sm font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Bỏ gắn trang trí
                    </button>
                  )}
                </div>

                {ownedGifts.length === 0 ? (
                  <p className="site-sm text-[#524F5A] rounded-xl bg-[#F8F7F4] border border-dashed border-[#EAE8ED] p-4">
                    Bạn chưa có quà trang trí nào. Nhập code tặng quà ở trên để mở khoá ảnh và biểu tượng gắn lên hồ sơ.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ownedGifts.map((gift) => {
                      const isEquipped = equippedGift?.code === gift.code;
                      return (
                        <div
                          key={gift.code}
                          className={`rounded-2xl border p-3.5 flex items-center gap-3 transition-colors ${
                            isEquipped
                              ? 'border-[#8952E8] bg-[#F4F2FA]'
                              : 'border-[#EAE8ED] bg-[#FFFFFF]'
                          }`}
                        >
                          {gift.giftImage ? (
                            <img
                              src={gift.giftImage}
                              alt={gift.giftName || gift.title}
                              className="w-12 h-12 rounded-xl object-cover border border-[#EAE8ED] shrink-0"
                            />
                          ) : (
                            <span className="w-12 h-12 rounded-xl bg-[#F4F2FA] text-2xl inline-flex items-center justify-center shrink-0">
                              {gift.giftIcon || '🎁'}
                            </span>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="site-sm font-bold text-[#111111] truncate">
                              {gift.giftName || gift.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                playUiSound('select');
                                onEquipGift(isEquipped ? undefined : gift);
                              }}
                              className={`site-sm font-semibold cursor-pointer ${
                                isEquipped
                                  ? 'text-[#24104F]'
                                  : 'text-[#0E7B73] hover:underline'
                              }`}
                            >
                              {isEquipped ? 'Đang gắn lên web' : 'Gắn lên hồ sơ'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Redeemed Coin/Item Codes History */}
              {rewardHistory.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[#EAE8ED]">
                  <h3 className="site-sm font-semibold text-[#111111] inline-flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-[#0E7B73]" />
                    <span>Lịch sử mã ưu đãi đã đổi</span>
                  </h3>
                  <ul className="divide-y divide-[#EAE8ED] rounded-xl border border-[#EAE8ED] overflow-hidden site-sm">
                    {rewardHistory.map((item) => (
                      <li
                        key={item.code}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 bg-[#F8F7F4]"
                      >
                        <span className="font-semibold text-[#111111]">{item.code}</span>
                        <span className="text-[#524F5A] tabular-nums">
                          +{item.rewardCoins.toLocaleString('vi-VN')} Xu · {item.count} lần
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* PANEL: GOOGLE ACCOUNT */}
          {activeCategory === 'account' && (
            <div className="rounded-2xl bg-[#F8F7F4] border border-[#EAE8ED] p-5 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    googleUser ? 'text-emerald-600' : 'text-[#8952E8]'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <h2 className="site-body font-bold text-[#111111]">
                    {googleUser ? 'Tài khoản Google đã xác thực' : 'Chưa kết nối tài khoản Google'}
                  </h2>
                  <p className="site-sm text-[#524F5A] leading-relaxed">
                    {googleUser
                      ? `Đang đăng nhập với ${googleUser.email || formattedHandle}. Điểm cao, quà tặng và vật phẩm được đồng bộ giữa máy tính và điện thoại.`
                      : 'Zì Nè Games chỉ sử dụng đăng nhập Google để bảo mật và lưu vĩnh viễn dữ liệu chơi game của bạn.'}
                  </p>
                </div>
              </div>

              {authError && (
                <p className="site-sm font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
                  {authError}
                </p>
              )}

              <div>
                {googleUser ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onGoogleSignOut}
                    className="min-h-[44px] px-5 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] hover:border-rose-300 hover:text-rose-600 site-sm font-semibold text-[#111111] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>{authBusy ? 'Đang xử lý...' : 'Đăng xuất khỏi tài khoản'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onGoogleSignIn}
                    className="min-h-[46px] px-5 rounded-xl bg-[#111111] hover:bg-[#24104F] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <GoogleGIcon className="w-4 h-4 shrink-0" />
                    <span>{authBusy ? 'Đang kết nối Google...' : 'Đăng nhập bằng Google'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* PANEL: INVENTORY */}
          {activeCategory === 'inventory' && (
            <div className="space-y-5">
              <p className="site-sm text-[#524F5A]">
                Số dư Xu và vật phẩm hỗ trợ được lưu trữ theo tài khoản và áp dụng trực tiếp trong trò chơi <strong>Hứng Tết Việt</strong>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] p-5 space-y-1.5">
                  <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 inline-flex items-center justify-center">
                    <Coins className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="site-display text-[28px] font-semibold tabular-nums text-[#111111]">
                    {coins.toLocaleString('vi-VN')}
                  </p>
                  <p className="site-sm text-[#524F5A]">Xu hiện có</p>
                </div>
                <div className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] p-5 space-y-1.5">
                  <div className="w-9 h-9 rounded-full bg-[#EDE7FA] text-[#5B21B6] inline-flex items-center justify-center">
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="site-display text-[28px] font-semibold tabular-nums text-[#111111]">
                    {truckItems}
                  </p>
                  <p className="site-sm text-[#524F5A]">Xe tải VN (10s)</p>
                </div>
                <div className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] p-5 space-y-1.5">
                  <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-700 inline-flex items-center justify-center">
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="site-display text-[28px] font-semibold tabular-nums text-[#111111]">
                    {banhTrangItems}
                  </p>
                  <p className="site-sm text-[#524F5A]">Bánh tráng (10s)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectCategory('codes')}
                className="min-h-[42px] px-4 rounded-xl bg-[#0E7B73] hover:bg-[#0A615A] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Gift className="w-4 h-4" />
                <span>Nhập code nhận thêm Xu &amp; Quà</span>
              </button>
            </div>
          )}

          {/* PANEL: AUDIO */}
          {activeCategory === 'audio' && (
            <div className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="site-body font-bold text-[#111111]">Âm thanh hiệu ứng</h2>
                <p className="site-sm text-[#524F5A]">
                  Phát tiếng khi thao tác nút bấm, nhận mã quà, hứng vật phẩm, còi xe tải và chèo thuyền.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSoundEffectsEnabled(true);
                    playUiSound('remember');
                    setSoundEffectsEnabled(settings.soundEffects);
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#8952E8]/40 site-sm font-semibold text-[#111111] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Volume2 className="w-4 h-4 text-[#8952E8]" aria-hidden="true" />
                  <span>Nghe thử</span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.soundEffects}
                  aria-label="Bật hoặc tắt âm thanh hiệu ứng"
                  onClick={() => {
                    const next = !settings.soundEffects;
                    setSoundEffectsEnabled(next);
                    onUpdateSettings({ soundEffects: next });
                    if (next) playUiSound('remember');
                  }}
                  className="min-w-[56px] min-h-[42px] flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                      settings.soundEffects ? 'bg-[#8952E8] justify-end' : 'bg-[#D6D2DE] justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-[#FFFFFF] shadow-sm" />
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* PANEL: PREFERENCES */}
          {activeCategory === 'preferences' && onOpenOnboarding && (
            <div className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] p-5 space-y-4">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-[#8952E8] mt-0.5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="site-body font-bold text-[#111111]">Sở thích người chơi</h2>
                  {onboarding?.completed && !onboarding.skipped ? (
                    <p className="site-sm text-[#524F5A] leading-relaxed">
                      Nhóm hiện tại:{' '}
                      <strong className="text-[#111111]">
                        {ONBOARDING_GROUP_NAMES[onboarding.userGroup]}
                      </strong>
                      {onboarding.interestedFeatures.length > 0 &&
                        ` · Quan tâm: ${onboarding.interestedFeatures.join(', ')}`}
                    </p>
                  ) : (
                    <p className="site-sm text-[#524F5A] leading-relaxed">
                      Chọn phong cách chơi yêu thích để cổng game hiển thị nội dung phù hợp hơn.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playUiSound('select');
                  onOpenOnboarding();
                }}
                className="min-h-[44px] px-5 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sliders className="w-4 h-4" aria-hidden="true" />
                <span>{onboarding?.completed ? 'Chỉnh sửa sở thích' : 'Thiết lập ngay'}</span>
              </button>
            </div>
          )}

          {/* PANEL: DATA */}
          {activeCategory === 'data' && (
            <div className="divide-y divide-[#EAE8ED] rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] overflow-hidden">
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="site-body font-bold text-[#111111]">Phiên bản ứng dụng</h2>
                  <p className="site-sm text-[#524F5A]">
                    Zì Nè Games hiện đang chạy phiên bản <strong>{WEB_VERSION}</strong>.
                  </p>
                </div>
                <span className="site-sm font-semibold text-[#24104F] tabular-nums">{WEB_VERSION}</span>
              </div>

              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="site-body font-bold text-[#111111]">Tài nguyên 2 trò chơi</h2>
                  <p className="site-sm text-[#524F5A]">
                    Làm mới bộ nhớ đệm của Hứng Tết Việt và Thuyền Xuyên Việt.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('select');
                    onRefreshAssets();
                    setCacheRefreshed(true);
                    window.setTimeout(() => setCacheRefreshed(false), 2000);
                  }}
                  className="min-h-[42px] px-4 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#8952E8]/40 site-sm font-semibold text-[#111111] inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-4 h-4 text-[#8952E8]" aria-hidden="true" />
                  <span>{cacheRefreshed ? 'Đã làm mới' : 'Tải lại tài nguyên'}</span>
                </button>
              </div>

              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="site-body font-bold text-[#111111]">Đặt lại điểm số cá nhân</h2>
                  <p className="site-sm text-[#524F5A]">
                    Chỉ xoá lịch sử điểm ván cục bộ. Tài khoản Google, Xu, quà tặng và vật phẩm giữ nguyên.
                  </p>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('tap');
                      setConfirmReset(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl border border-rose-200 bg-[#FFFFFF] hover:bg-rose-50 text-rose-600 site-sm font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Đặt lại điểm</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setConfirmReset(false);
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] site-sm font-semibold text-[#524F5A] cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('forget');
                        onResetScores();
                        setConfirmReset(false);
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-[#FFFFFF] site-sm font-semibold cursor-pointer transition-colors"
                    >
                      Xác nhận xóa
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
