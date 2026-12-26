import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Coins,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Globe,
  ImagePlus,
  Inbox,
  Infinity as InfinityIcon,
  LayoutDashboard,
  MailCheck,
  MailOpen,
  Megaphone,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Tag,
  TicketPercent,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  ALL_GENRES,
  ALL_PLATFORMS,
  CatalogGame,
  GAME_CATALOG,
  GameGenre,
  GamePlatform,
} from '../data/gameCatalog';
import {
  CONTACT_REASON_OPTIONS,
  ContactMessageRecord,
  deleteContactMessage,
  fetchContactMessages,
  fetchSiteGameSummary,
  fetchSiteVisitorSnapshot,
  SiteGameSummary,
  SiteVisitorSnapshot,
  updateContactMessageStatus,
} from '../services/siteService';
import {
  DEFAULT_ENCYCLOPEDIA_CONFIG,
  deletePromoCode,
  fetchAllPromoCodes,
  normalizePromoCode,
  saveEncyclopediaConfig,
  savePromoCode,
} from '../services/promoService';
import {
  AvatarPresetId,
  EncyclopediaConfig,
  GiftDisplayStyle,
  LeaderboardEntry,
  PortalGameId,
  PromoCodeRecord,
  PromoCodeType,
  SitePortalConfig,
  WEB_VERSION,
} from '../types';
import {
  DEFAULT_SITE_CONFIG,
  deleteCatalogGameFromFirestore,
  deleteGlobalCatalogReview,
  deleteLeaderboardEntryAdmin,
  GlobalCatalogReview,
  saveCatalogGameToFirestore,
  saveSiteConfig,
  updateLeaderboardEntryAdmin,
} from '../utils/adminSync';
import { fetchLeaderboardTop } from '../utils/firestoreSync';
import {
  DEVELOPER_HANDLE,
  formatAtHandle,
  isDsphuOwner,
  isWebAdmin,
  sanitizeMediaOrSafeUrl,
  sanitizeSafeUrl,
} from '../utils/handleUtils';
import {
  compressImageFileToDataUrl,
  resolveMediaSrc,
  uploadCustomMediaAsset,
  useCustomMediaMap,
} from '../utils/mediaLibrary';
import { playUiSound } from '../utils/soundEffects';
import { UserHandleBadge } from './UserHandleBadge';
import { SEASON_OPTIONS } from './SeasonalDecoration';
import { VoucherTicketCard } from './VoucherTicketCard';
import { AdminBulletinsTab } from './AdminBulletinsTab';
import { AdminMembersTab } from './AdminMembersTab';
import { AdminSecurityTab } from './AdminSecurityTab';

export type AdminTab =
  | 'overview'
  | 'site'
  | 'games'
  | 'codes'
  | 'bulletins'
  | 'members'
  | 'security'
  | 'encyclopedia'
  | 'messages'
  | 'leaderboard'
  | 'reviews';

const OFFICIAL_GAME_ORDER: PortalGameId[] = ['starcatcher', 'boat', 'luckywheel'];

interface GoogleUserSummary {
  uid: string;
  email: string | null;
  emailVerified?: boolean | null;
  displayName: string | null;
  photoURL?: string | null;
}

interface AdminPanelProps {
  googleUser: GoogleUserSummary | null;
  siteConfig: SitePortalConfig;
  encyclopediaConfig: EncyclopediaConfig;
  catalogGames: CatalogGame[];
  globalReviews: GlobalCatalogReview[];
  adminCoins: number;
  adminTruckItems: number;
  adminBanhTrangItems: number;
  onBadgesChanged?: () => void;
  initialEditGameId?: string | null;
  initialTab?: AdminTab | null;
  onClearInitialEditGame?: () => void;
  onClearInitialTab?: () => void;
  onSiteConfigUpdated: (next: SitePortalConfig) => void;
  onEncyclopediaUpdated: (next: EncyclopediaConfig) => void;
  onVouchersChanged?: () => void;
  onCatalogChanged: () => Promise<void>;
  onReviewsChanged: () => Promise<void>;
  onAdjustAdminWallet: (updates: {
    coins: number;
    truckItems: number;
    banhTrangItems: number;
  }) => void;
  onGoToPortal: () => void;
}

const PRESET_ART_OPTIONS: { label: string; url: string }[] = [
  { label: 'Logo Zì Nè', url: '/assets/aistudio/CM_20261205_144053_0000_299418b0.png' },
  { label: 'Thuyền Xuyên Việt', url: '/assets/aistudio/Thuy_n_20261209_121548_0000_a109e24a.png' },
  { label: 'Pháo hoa Sài Gòn', url: '/assets/backgrounds/vn_saigon_fireworks.jpg' },
  { label: 'Vịnh Hạ Long', url: '/assets/backgrounds/vn_halong_bay.jpg' },
  { label: 'Phố cổ Hội An', url: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg' },
  { label: 'Cầu Rồng Đà Nẵng', url: '/assets/backgrounds/vn_danang_dragon.jpg' },
  { label: 'Chợ nổi Cái Răng', url: '/assets/backgrounds/vn_cairang_market.jpg' },
  { label: 'Kinh thành Huế', url: '/assets/backgrounds/vn_hue_citadel.jpg' },
  { label: 'Hồ Gươm', url: '/assets/aistudio/Hoan_Kiem_10082026_6a5d41b0.jpg' },
  { label: 'Landmark Sài Gòn', url: '/assets/aistudio/the-landmark-la-toa-nha-cao-nhat-viet-nam-va-ca-khu-vuc-dong-nam-a_66dced9a.jpg' },
];

const AVATAR_PRESETS: AvatarPresetId[] = ['indigo', 'crimson', 'amber', 'emerald', 'slate'];

function formatReasonLabel(reason: string): string {
  return CONTACT_REASON_OPTIONS.find((r) => r.value === reason)?.label ?? reason;
}

function formatDateTime(ms: number): string {
  if (!ms) return 'Không rõ';
  return new Date(ms).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toDatetimeLocalValue(ms: number): string {
  if (!ms || ms <= 0) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(raw: string): number {
  if (!raw.trim()) return 0;
  const parsed = new Date(raw).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

function createEmptyPromoDraft(): Omit<PromoCodeRecord, 'usedCount' | 'updatedBy'> {
  return {
    code: '',
    type: 'reward',
    title: '',
    description: '',
    active: true,
    showOnHome: true,
    expiresAtMs: 0,
    maxUsesTotal: 100,
    maxUsesPerUser: 1,
    rewardCoins: 200,
    rewardTruck: 0,
    rewardBanhTrang: 0,
    giftName: '',
    giftImage: '',
    giftIcon: '',
    giftStyle: 'badge',
  };
}

function isGiftIconImage(icon: string): boolean {
  return icon.startsWith('data:image/') || icon.startsWith('https://') || icon.startsWith('http://') || icon.startsWith('/');
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  googleUser,
  siteConfig,
  encyclopediaConfig,
  catalogGames,
  globalReviews,
  adminCoins,
  adminTruckItems,
  adminBanhTrangItems,
  onBadgesChanged,
  initialEditGameId = null,
  initialTab = null,
  onClearInitialEditGame,
  onClearInitialTab,
  onSiteConfigUpdated,
  onEncyclopediaUpdated,
  onVouchersChanged,
  onCatalogChanged,
  onReviewsChanged,
  onAdjustAdminWallet,
  onGoToPortal,
}) => {
  const authorized = isWebAdmin(googleUser?.email, googleUser?.emailVerified);

  const [activeTab, setActiveTab] = useState<AdminTab>(
    initialTab ?? (initialEditGameId ? 'games' : 'overview')
  );
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initialTab) return;
    setActiveTab(initialTab);
    setNotice(null);
    onClearInitialTab?.();
  }, [initialTab, onClearInitialTab]);

  // Strictly lock managed games to the 3 official games
  const officialGames = useMemo(() => {
    const byPlayable = new Map<PortalGameId, CatalogGame>();
    for (const g of catalogGames) {
      if (g.playableId && OFFICIAL_GAME_ORDER.includes(g.playableId)) {
        byPlayable.set(g.playableId, g);
      }
    }
    return OFFICIAL_GAME_ORDER.map((pid) => byPlayable.get(pid)).filter(
      (g): g is CatalogGame => Boolean(g)
    );
  }, [catalogGames]);

  // Overview stats
  const [visitorSnap, setVisitorSnap] = useState<SiteVisitorSnapshot | null>(null);
  const [gameSummary, setGameSummary] = useState<SiteGameSummary | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // Site Config Draft (active fields only)
  const [siteDraft, setSiteDraft] = useState<SitePortalConfig>(siteConfig);
  const [walletDraft, setWalletDraft] = useState({
    coins: adminCoins,
    truckItems: adminTruckItems,
    banhTrangItems: adminBanhTrangItems,
  });

  useEffect(() => {
    setSiteDraft(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    setWalletDraft({
      coins: adminCoins,
      truckItems: adminTruckItems,
      banhTrangItems: adminBanhTrangItems,
    });
  }, [adminCoins, adminTruckItems, adminBanhTrangItems]);

  const customMediaMap = useCustomMediaMap();
  // Game Editor Draft
  const [editingGame, setEditingGame] = useState<CatalogGame | null>(null);
  const [galleryText, setGalleryText] = useState('');
  const [gameMediaBusy, setGameMediaBusy] = useState<'cover' | 'icon' | 'gallery' | null>(null);

  const openGameEditor = useCallback((game: CatalogGame) => {
    setEditingGame({
      ...game,
      coverSrc: game.coverSrc.startsWith('data:')
        ? '/assets/backgrounds/vn_saigon_fireworks.jpg'
        : game.coverSrc,
      iconSrc: game.iconSrc.startsWith('data:')
        ? '/assets/aistudio/CM_20261205_144053_0000_299418b0.png'
        : game.iconSrc,
      requirements: game.requirements ?? {
        os: 'Trình duyệt Web hiện đại',
        cpu: 'Dual-core 1.8 GHz',
        ram: '2 GB RAM',
        gpu: 'WebGL / Canvas 2D',
        storage: 'Chơi trực tiếp trên Web',
      },
    });
    setGalleryText((game.gallerySrcs ?? []).join('\n'));
  }, []);

  useEffect(() => {
    if (!initialEditGameId) return;
    const found = officialGames.find((g) => g.id === initialEditGameId);
    if (found) {
      setActiveTab('games');
      openGameEditor(found);
    }
    onClearInitialEditGame?.();
  }, [initialEditGameId, officialGames, openGameEditor, onClearInitialEditGame]);

  // Messages Inbox state (live portfolioMessages)
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageFilter, setMessageFilter] = useState<'all' | 'new' | 'read'>('all');
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const list = await fetchContactMessages(50);
      setMessages(list);
    } catch {
      setNotice({ type: 'err', text: 'Không thể tải hộp thư góp ý từ Firestore.' });
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const [vis, sum, msgs] = await Promise.all([
        fetchSiteVisitorSnapshot().catch(() => null),
        fetchSiteGameSummary().catch(() => null),
        fetchContactMessages(50).catch(() => []),
      ]);
      setVisitorSnap(vis);
      setGameSummary(sum);
      setMessages(msgs);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  // Promo & Gift Codes State
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [codesLoading, setCodesLoading] = useState(false);
  const [codeDraft, setCodeDraft] = useState<Omit<PromoCodeRecord, 'usedCount' | 'updatedBy'>>(
    createEmptyPromoDraft
  );
  const [maxUsesInput, setMaxUsesInput] = useState<string>('100');
  const [maxPerUserInput, setMaxPerUserInput] = useState<string>('1');
  const [codeQuantityInput, setCodeQuantityInput] = useState<string>('1');
  const [createdBatchCodes, setCreatedBatchCodes] = useState<string[]>([]);
  const [editingPromoCode, setEditingPromoCode] = useState<string | null>(null);
  const [keepUsedCount, setKeepUsedCount] = useState(true);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [codeFilter, setCodeFilter] = useState<'all' | 'reward' | 'gift' | 'home'>('all');
  const [giftUploadBusy, setGiftUploadBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Encyclopedia Editor State
  const [wikiDraft, setWikiDraft] = useState<EncyclopediaConfig>(encyclopediaConfig);
  useEffect(() => {
    setWikiDraft(encyclopediaConfig);
  }, [encyclopediaConfig]);

  const loadPromoCodes = useCallback(async () => {
    setCodesLoading(true);
    try {
      const list = await fetchAllPromoCodes();
      setPromoCodes(list);
    } catch {
      setNotice({ type: 'err', text: 'Không thể tải danh sách mã quà tặng từ Firestore.' });
    } finally {
      setCodesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authorized) return;
    if (activeTab === 'overview') {
      void loadOverview();
    } else if (activeTab === 'messages') {
      void loadMessages();
    } else if (activeTab === 'codes') {
      void loadPromoCodes();
    }
  }, [authorized, activeTab, loadOverview, loadMessages, loadPromoCodes]);

  // Leaderboard Moderation State
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbSearch, setLbSearch] = useState('');
  const [editingLb, setEditingLb] = useState<LeaderboardEntry | null>(null);
  const [confirmDeleteLbUid, setConfirmDeleteLbUid] = useState<string | null>(null);

  const loadLeaderboardForAdmin = useCallback(async () => {
    setLbLoading(true);
    try {
      const list = await fetchLeaderboardTop(50);
      setLbEntries(list);
    } catch {
      setNotice({ type: 'err', text: 'Không thể tải danh sách bảng xếp hạng.' });
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authorized && (activeTab === 'leaderboard' || activeTab === 'members')) {
      void loadLeaderboardForAdmin();
    }
  }, [authorized, activeTab, loadLeaderboardForAdmin]);

  // Reviews Filter State
  const [reviewGameFilter, setReviewGameFilter] = useState<string>('all');
  const [reviewSearch, setReviewSearch] = useState('');
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(null);

  const filteredMessages = useMemo(() => {
    if (messageFilter === 'all') return messages;
    return messages.filter((m) => m.status === messageFilter);
  }, [messages, messageFilter]);

  const unreadCount = useMemo(
    () => messages.filter((m) => m.status === 'new').length,
    [messages]
  );

  const filteredLeaderboard = useMemo(() => {
    const q = lbSearch.trim().toLowerCase();
    if (!q) return lbEntries;
    return lbEntries.filter((e) => e.displayName.toLowerCase().includes(q));
  }, [lbEntries, lbSearch]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    const officialIds = new Set(officialGames.map((g) => g.id));
    return globalReviews.filter((r) => {
      if (!officialIds.has(r.gameId)) return false;
      if (reviewGameFilter !== 'all' && r.gameId !== reviewGameFilter) return false;
      if (!q) return true;
      return (
        r.comment.toLowerCase().includes(q) ||
        r.author.toLowerCase().includes(q)
      );
    });
  }, [globalReviews, officialGames, reviewGameFilter, reviewSearch]);

  if (!authorized) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl bg-[#FFFFFF] border border-rose-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 inline-flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="site-display text-2xl font-semibold text-[#111111]">
          Khu vực Quản trị
        </h1>
        <p className="site-sm text-[#524F5A] leading-relaxed">
          Chỉ tài khoản quản trị{' '}
          <strong className="text-[#24104F]">{DEVELOPER_HANDLE}</strong> đã xác thực bằng Google mới có quyền truy cập bảng điều khiển này.
        </p>
        <button
          type="button"
          onClick={onGoToPortal}
          className="min-h-[44px] px-6 rounded-xl bg-[#111111] hover:bg-[#24104F] text-[#FFFFFF] site-sm font-semibold cursor-pointer transition-colors"
        >
          Về trang chủ
        </button>
      </div>
    );
  }

  const showSuccess = (text: string) => {
    playUiSound('remember');
    setNotice({ type: 'ok', text });
  };

  const showError = (text: string) => {
    playUiSound('forget');
    setNotice({ type: 'err', text });
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const saved = await saveSiteConfig(siteDraft, DEVELOPER_HANDLE);
      onSiteConfigUpdated(saved);
      showSuccess('Đã lưu nội dung trang chủ và cấu hình vật phẩm lên Firestore.');
    } catch {
      showError('Không thể lưu cấu hình web. Kiểm tra lại định dạng URL (https:// hoặc /).');
    } finally {
      setBusy(false);
    }
  };

  const handleResetSiteConfig = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const saved = await saveSiteConfig(DEFAULT_SITE_CONFIG, DEVELOPER_HANDLE);
      setSiteDraft(saved);
      onSiteConfigUpdated(saved);
      showSuccess('Đã khôi phục nội dung trang chủ về mặc định.');
    } catch {
      showError('Không thể khôi phục cấu hình mặc định.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame) return;
    if (!editingGame.title.trim()) {
      showError('Tên trò chơi không được để trống.');
      return;
    }
    const safeCover = sanitizeMediaOrSafeUrl(editingGame.coverSrc, '');
    const safeIcon = sanitizeMediaOrSafeUrl(editingGame.iconSrc, '');
    const safeOfficial = sanitizeSafeUrl(editingGame.officialUrl, '/') || '/';
    if (!safeCover || !safeIcon) {
      showError('Ảnh bìa và biểu tượng phải là ảnh tải lên, https://, http:// hoặc /.');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const parsedGallery = galleryText
        .split(/[\n,]+/)
        .map((s) => sanitizeMediaOrSafeUrl(s.trim(), ''))
        .filter(Boolean)
        .slice(0, 10);

      await saveCatalogGameToFirestore(
        {
          ...editingGame,
          coverSrc: safeCover,
          iconSrc: safeIcon,
          trailerUrl: sanitizeSafeUrl(editingGame.trailerUrl, '') || undefined,
          officialUrl: safeOfficial,
          officialStoreLabel: 'Chỉ chơi trên Web',
          gallerySrcs: parsedGallery,
        },
        DEVELOPER_HANDLE
      );
      await onCatalogChanged();
      setEditingGame(null);
      showSuccess(`Đã cập nhật "${editingGame.title}" trực tiếp lên trang chủ.`);
    } catch {
      showError('Lưu trò chơi thất bại. Vui lòng kiểm tra lại dữ liệu.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadGameMedia = async (
    target: 'cover' | 'icon' | 'gallery',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingGame) return;
    if (!file.type.startsWith('image/')) {
      showError('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP).');
      return;
    }
    setGameMediaBusy(target);
    setNotice(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimension: target === 'icon' ? 512 : 1200,
        maxDataUrlChars: target === 'icon' ? 180_000 : 220_000,
      });
      const asset = await uploadCustomMediaAsset({
        name: `${editingGame.title} - ${target}`,
        category: target === 'icon' ? 'Icon game' : target === 'cover' ? 'Banner game' : 'Ảnh bài game',
        compressed,
        adminHandle: DEVELOPER_HANDLE,
      });
      const refUrl = `media://${asset.id}`;
      if (target === 'cover') {
        setEditingGame((p) => (p ? { ...p, coverSrc: refUrl } : p));
        showSuccess('Đã tải banner game lên thư viện. Nhớ bấm "Lưu trò chơi" để áp dụng.');
      } else if (target === 'icon') {
        setEditingGame((p) => (p ? { ...p, iconSrc: refUrl } : p));
        showSuccess('Đã tải icon game lên thư viện. Nhớ bấm "Lưu trò chơi" để áp dụng.');
      } else {
        setGalleryText((prev) => {
          const items = prev
            .split(/[\n,]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (items.length >= 10) return prev;
          return [...items, refUrl].join('\n');
        });
        showSuccess('Đã thêm ảnh bài game vào thư viện. Nhớ bấm "Lưu trò chơi" để áp dụng.');
      }
    } catch {
      showError('Không thể tải ảnh lên. Hãy thử ảnh JPG/PNG/WebP dung lượng nhẹ hơn.');
    } finally {
      setGameMediaBusy(null);
    }
  };

  const handleToggleGameVisibility = async (game: CatalogGame) => {
    setBusy(true);
    setNotice(null);
    try {
      const nextHidden = !game.hidden;
      await saveCatalogGameToFirestore(
        {
          ...game,
          coverSrc: game.coverSrc.startsWith('data:')
            ? '/assets/backgrounds/vn_saigon_fireworks.jpg'
            : game.coverSrc,
          iconSrc: game.iconSrc.startsWith('data:')
            ? '/assets/aistudio/CM_20261205_144053_0000_299418b0.png'
            : game.iconSrc,
          hidden: nextHidden,
        },
        DEVELOPER_HANDLE
      );
      await onCatalogChanged();
      showSuccess(nextHidden ? `Đã ẩn "${game.title}".` : `Đã hiển thị "${game.title}".`);
    } catch {
      showError('Không thể đổi trạng thái hiển thị game.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreGameDefault = async (game: CatalogGame) => {
    if (!GAME_CATALOG.some((g) => g.id === game.id)) return;
    setBusy(true);
    setNotice(null);
    try {
      await deleteCatalogGameFromFirestore(game.id);
      await onCatalogChanged();
      setEditingGame(null);
      showSuccess(`Đã khôi phục "${game.title}" về dữ liệu gốc.`);
    } catch {
      showError('Không thể khôi phục dữ liệu gốc.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMessageStatus = async (msg: ContactMessageRecord) => {
    const nextStatus = msg.status === 'new' ? 'read' : 'new';
    setBusy(true);
    try {
      await updateContactMessageStatus(msg.id, nextStatus);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: nextStatus } : m))
      );
      showSuccess(nextStatus === 'read' ? 'Đã đánh dấu đã đọc.' : 'Đã chuyển về chưa đọc.');
    } catch {
      showError('Không thể cập nhật trạng thái lời nhắn.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    setBusy(true);
    try {
      await deleteContactMessage(msgId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      setConfirmDeleteMsgId(null);
      showSuccess('Đã xoá lời nhắn khỏi hộp thư.');
    } catch {
      showError('Không thể xoá lời nhắn.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLeaderboardEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLb) return;
    setBusy(true);
    setNotice(null);
    try {
      await updateLeaderboardEntryAdmin(editingLb.uid, {
        displayName: editingLb.displayName,
        avatarPreset: editingLb.avatarPreset,
        bestScore: editingLb.bestScore,
        maxCombo: editingLb.maxCombo,
        gamesPlayed: editingLb.gamesPlayed,
        totalStars: editingLb.totalStars,
      });
      await loadLeaderboardForAdmin();
      setEditingLb(null);
      showSuccess('Đã cập nhật điểm người chơi trên bảng xếp hạng.');
    } catch {
      showError('Không thể cập nhật bảng xếp hạng.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLeaderboardRow = async (uid: string, name: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await deleteLeaderboardEntryAdmin(uid);
      await loadLeaderboardForAdmin();
      setConfirmDeleteLbUid(null);
      showSuccess(`Đã xoá ${name} khỏi bảng xếp hạng.`);
    } catch {
      showError('Không thể xoá mục xếp hạng này.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await deleteGlobalCatalogReview(reviewId);
      await onReviewsChanged();
      setConfirmDeleteReviewId(null);
      showSuccess('Đã xoá bình luận khỏi hệ thống.');
    } catch {
      showError('Không thể xoá bình luận.');
    } finally {
      setBusy(false);
    }
  };

  const filteredPromoCodes = useMemo(() => {
    return promoCodes.filter((c) => {
      if (codeFilter === 'reward') return c.type === 'reward';
      if (codeFilter === 'gift') return c.type === 'gift';
      if (codeFilter === 'home') return c.showOnHome;
      return true;
    });
  }, [promoCodes, codeFilter]);

  const handleUploadGiftMedia = async (
    file: File | undefined,
    field: 'giftImage' | 'giftIcon'
  ) => {
    if (!file) return;
    setGiftUploadBusy(true);
    setNotice(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimension: field === 'giftImage' ? 320 : 128,
        maxDataUrlChars: field === 'giftImage' ? 60_000 : 40_000,
      });
      if (compressed.dataUrl.length > 64_000) {
        showError('Ảnh quá lớn sau khi nén. Vui lòng chọn ảnh đơn giản hơn (dưới 60KB).');
        return;
      }
      setCodeDraft((p) => ({ ...p, [field]: compressed.dataUrl }));
      showSuccess(field === 'giftImage' ? 'Đã tải & nén ảnh quà.' : 'Đã tải & nén biểu tượng quà.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Không thể xử lý ảnh quà.');
    } finally {
      setGiftUploadBusy(false);
    }
  };

  const handleStartEditPromo = (record: PromoCodeRecord) => {
    setEditingPromoCode(record.code);
    setKeepUsedCount(true);
    setMaxUsesInput(String(record.maxUsesTotal > 0 ? record.maxUsesTotal : 100));
    setMaxPerUserInput(String(Math.max(1, record.maxUsesPerUser || 1)));
    setCodeQuantityInput('1');
    setCreatedBatchCodes([]);
    setCodeDraft({
      code: record.code,
      type: record.type,
      title: record.title,
      description: record.description,
      active: record.active,
      showOnHome: record.showOnHome,
      expiresAtMs: record.expiresAtMs,
      maxUsesTotal: record.maxUsesTotal,
      maxUsesPerUser: record.maxUsesPerUser,
      rewardCoins: record.rewardCoins,
      rewardTruck: record.rewardTruck,
      rewardBanhTrang: record.rewardBanhTrang,
      giftName: record.giftName,
      giftImage: record.giftImage,
      giftIcon: record.giftIcon,
      giftStyle: record.giftStyle,
    });
    setNotice(null);
  };

  const handleResetPromoForm = () => {
    setEditingPromoCode(null);
    setKeepUsedCount(true);
    setMaxUsesInput('100');
    setMaxPerUserInput('1');
    setCodeQuantityInput('1');
    setCodeDraft(createEmptyPromoDraft());
  };

  const handleSavePromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizePromoCode(codeDraft.code);
    if (clean.length < 3 || clean.length > 32) {
      showError('Mã code cần từ 3 đến 32 ký tự chữ hoa/số không dấu.');
      return;
    }
    if (!codeDraft.title.trim()) {
      showError('Vui lòng nhập tên hiển thị cho mã.');
      return;
    }
    if (codeDraft.type === 'gift' && !codeDraft.giftName.trim()) {
      showError('Vui lòng nhập tên vật phẩm quà tặng.');
      return;
    }

    const parsedMaxTotal =
      codeDraft.maxUsesTotal === 0
        ? 0
        : Math.max(1, Math.min(1_000_000, Math.floor(Number(maxUsesInput) || 1)));
    const parsedMaxPerUser = Math.max(
      1,
      Math.min(100, Math.floor(Number(maxPerUserInput) || 1))
    );
    const batchQty = editingPromoCode
      ? 1
      : Math.max(1, Math.min(50, Math.floor(Number(codeQuantityInput) || 1)));

    setBusy(true);
    setNotice(null);
    setCreatedBatchCodes([]);
    try {
      if (editingPromoCode || batchQty === 1) {
        await savePromoCode(
          {
            ...codeDraft,
            code: clean,
            maxUsesTotal: parsedMaxTotal,
            maxUsesPerUser: parsedMaxPerUser,
          },
          DEVELOPER_HANDLE,
          editingPromoCode ? keepUsedCount : false
        );
        await loadPromoCodes();
        onVouchersChanged?.();
        handleResetPromoForm();
        showSuccess(`Đã lưu mã "${clean}" thành công.`);
      } else {
        const existingSet = new Set(promoCodes.map((c) => c.code));
        const generatedCodes: string[] = [];
        const basePrefix = clean.slice(0, 26);
        let suffixIndex = 1;
        while (generatedCodes.length < batchQty) {
          const suffix = `-${String(suffixIndex).padStart(2, '0')}`;
          const candidate = normalizePromoCode(`${basePrefix}${suffix}`).slice(0, 32);
          suffixIndex += 1;
          if (
            candidate.length >= 3 &&
            !existingSet.has(candidate) &&
            !generatedCodes.includes(candidate)
          ) {
            generatedCodes.push(candidate);
          }
          if (suffixIndex > 9999) break;
        }

        for (const generatedCode of generatedCodes) {
          await savePromoCode(
            {
              ...codeDraft,
              code: generatedCode,
              maxUsesTotal: parsedMaxTotal,
              maxUsesPerUser: parsedMaxPerUser,
            },
            DEVELOPER_HANDLE,
            false
          );
        }

        await loadPromoCodes();
        onVouchersChanged?.();
        handleResetPromoForm();
        setCreatedBatchCodes(generatedCodes);
        showSuccess(`Đã tạo thành công ${generatedCodes.length} mã từ tiền tố "${clean}".`);
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Không thể lưu mã code.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePromoActive = async (record: PromoCodeRecord) => {
    setBusy(true);
    setNotice(null);
    try {
      await savePromoCode(
        {
          ...record,
          active: !record.active,
        },
        DEVELOPER_HANDLE,
        true
      );
      await loadPromoCodes();
      onVouchersChanged?.();
      showSuccess(
        !record.active ? `Đã kích hoạt lại mã "${record.code}".` : `Đã tạm ngưng mã "${record.code}".`
      );
    } catch {
      showError('Không thể đổi trạng thái mã.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePromo = async (code: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await deletePromoCode(code);
      setPromoCodes((prev) => prev.filter((c) => c.code !== code));
      setConfirmDeleteCode(null);
      if (editingPromoCode === code) handleResetPromoForm();
      onVouchersChanged?.();
      showSuccess(`Đã xoá mã "${code}".`);
    } catch {
      showError('Không thể xoá mã này.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEncyclopedia = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const saved = await saveEncyclopediaConfig(wikiDraft, DEVELOPER_HANDLE);
      setWikiDraft(saved);
      onEncyclopediaUpdated(saved);
      showSuccess('Đã cập nhật Bách khoa DSPHU Studio lên Firestore.');
    } catch {
      showError('Không thể lưu nội dung Bách khoa toàn thư.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetEncyclopedia = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const saved = await saveEncyclopediaConfig(DEFAULT_ENCYCLOPEDIA_CONFIG, DEVELOPER_HANDLE);
      setWikiDraft(saved);
      onEncyclopediaUpdated(saved);
      showSuccess('Đã khôi phục Bách khoa DSPHU về bản gốc.');
    } catch {
      showError('Không thể khôi phục nội dung bách khoa.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = (code: string) => {
    void navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 1600);
  };

  const navItems: { id: AdminTab; label: string; count?: number; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Tổng quan',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'site',
      label: 'Nội dung trang chủ',
      icon: <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'games',
      label: '3 Trò chơi',
      count: officialGames.length,
      icon: <Gamepad2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'codes',
      label: 'Mã quà & Ưu đãi',
      count: promoCodes.length > 0 ? promoCodes.length : undefined,
      icon: <TicketPercent className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'bulletins',
      label: 'Bản tin & PLUS',
      icon: <Megaphone className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'members',
      label: 'Tích đen & Duyệt PLUS',
      icon: <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'security',
      label: 'An ninh & Chống Spam',
      icon: <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'encyclopedia',
      label: 'Bách khoa DSPHU',
      icon: <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'messages',
      label: 'Hộp thư góp ý',
      count: unreadCount > 0 ? unreadCount : undefined,
      icon: <Inbox className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'leaderboard',
      label: 'Bảng xếp hạng',
      icon: <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'reviews',
      label: 'Đánh giá',
      count: globalReviews.length > 0 ? globalReviews.length : undefined,
      icon: <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
  ];

  const activeNav = navItems.find((item) => item.id === activeTab) ?? navItems[0];

  return (
    <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT WORKSPACE SIDEBAR */}
      <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl bg-[#0B2353] text-[#FFFFFF] p-4 sm:p-5 space-y-5">
        <div className="flex items-center justify-between lg:block space-y-0 lg:space-y-2 pb-4 border-b border-white/12">
          <div className="space-y-0.5 min-w-0">
            <p className="site-sm text-sky-300 font-medium">
              Bảng điều khiển · {WEB_VERSION}
            </p>
            <h1 className="site-display text-[22px] font-semibold leading-tight">
              Zì Nè Studio
            </h1>
          </div>
          <div className="pt-1 hidden lg:block">
            <UserHandleBadge
              name={
                isDsphuOwner(googleUser?.email, googleUser?.emailVerified)
                  ? DEVELOPER_HANDLE
                  : formatAtHandle(googleUser?.displayName, googleUser?.email)
              }
              email={googleUser?.email}
              darkSurface
              className="site-sm font-medium text-[#E5D7FF]"
            />
          </div>
        </div>

        <nav
          role="tablist"
          aria-label="Mục quản trị"
          className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playUiSound('select');
                  setActiveTab(item.id);
                  setEditingGame(null);
                  setNotice(null);
                }}
                className={`min-h-[42px] px-3.5 rounded-xl site-sm font-medium flex items-center justify-between gap-2.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#8952E8] text-[#FFFFFF]'
                    : 'text-[#E5D7FF]/85 hover:bg-white/10 hover:text-[#FFFFFF]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`tabular-nums text-[12px] font-semibold ${
                      active ? 'text-[#FFFFFF]' : 'text-[#C6A6FF]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block pt-3 border-t border-white/12">
          <button
            type="button"
            onClick={onGoToPortal}
            className="w-full min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/18 text-[#FFFFFF] site-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" aria-hidden="true" />
            <span>Xem trang chủ</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE CONTENT */}
      <main className="lg:col-span-9 space-y-5 min-w-0">
        {/* Top Breadcrumb + Contextual Bar */}
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="site-sm text-[#6E687B]">
              Quản trị / <span className="text-[#111111] font-medium">{activeNav.label}</span>
            </p>
            <h2 className="site-display text-[26px] font-semibold text-[#111111] leading-tight">
              {activeNav.label}
            </h2>
          </div>
          {notice && (
            <div
              role="status"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl site-sm font-medium border ${
                notice.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setNotice(null)}
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                {
                  label: 'Tổng lượt xem trang',
                  value: overviewLoading ? '...' : (visitorSnap?.totalPageViews ?? 0).toLocaleString('vi-VN'),
                  sub: `${visitorSnap?.todayVisitors ?? 0} khách hôm nay`,
                },
                {
                  label: 'Khách duy nhất',
                  value: overviewLoading ? '...' : (visitorSnap?.totalUniqueVisitors ?? 0).toLocaleString('vi-VN'),
                  sub: `${visitorSnap?.onlineVisitors ?? 0} đang trực tuyến`,
                },
                {
                  label: 'Lượt chơi (2 game)',
                  value: overviewLoading ? '...' : (gameSummary?.totalSessions ?? 0).toLocaleString('vi-VN'),
                  sub: `${(gameSummary?.totalViews ?? 0).toLocaleString('vi-VN')} lượt xem chi tiết`,
                },
                {
                  label: 'Thư góp ý mới',
                  value: overviewLoading ? '...' : unreadCount.toLocaleString('vi-VN'),
                  sub: `${messages.length} thư tổng cộng`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 space-y-1.5"
                >
                  <p className="site-sm text-[#524F5A]">{kpi.label}</p>
                  <p className="site-display text-[32px] font-semibold tabular-nums text-[#111111] leading-none">
                    {kpi.value}
                  </p>
                  <p className="site-sm text-[#8952E8] tabular-nums">{kpi.sub}</p>
                </div>
              ))}
            </div>

            {/* Quick access to the 2 official games */}
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="site-body font-bold text-[#111111]">
                    2 trò chơi chính thức đang hoạt động
                  </h3>
                  <p className="site-sm text-[#524F5A]">
                    Bấm Sửa nhanh để cập nhật ảnh bìa, mô tả, thể loại hoặc trạng thái hiển thị.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={overviewLoading}
                  onClick={() => void loadOverview()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#EAE8ED] hover:border-[#8952E8]/40 site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${overviewLoading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>

              <div className="divide-y divide-[#EAE8ED] border border-[#EAE8ED] rounded-xl overflow-hidden">
                {officialGames.map((game) => (
                  <div
                    key={`ov-${game.id}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8F7F4]/70 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={resolveMediaSrc(game.coverSrc, customMediaMap)}
                        alt={game.title}
                        referrerPolicy="no-referrer"
                        className="w-20 h-12 rounded-lg object-cover border border-[#EAE8ED] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="site-body font-semibold text-[#111111] truncate">
                          {game.title}
                        </p>
                        <p className="site-sm text-[#524F5A]">
                          {game.genre} · {game.hidden ? 'Đang ẩn' : 'Đang hiển thị'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('games');
                        openGameEditor(game);
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sửa nhanh</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: ACTIVE SITE CONFIG ONLY (no deleted theme/hero-bg/promo-right clutter) */}
        {activeTab === 'site' && (
          <form onSubmit={handleSaveSiteConfig} className="space-y-5">
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="site-body font-bold text-[#111111]">
                  Thương hiệu &amp; Chữ hiển thị trên trang chủ
                </h3>
                <p className="site-sm text-[#524F5A]">
                  Chỉ hiển thị các trường đang thực sự liên kết với trang chủ mới.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Tên cổng web
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={siteDraft.siteName}
                    onChange={(e) => setSiteDraft((p) => ({ ...p, siteName: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-body text-[#111111] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Dòng nhãn đầu trang
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="STUDIO TRÒ CHƠI WEB · DSPHU"
                    value={siteDraft.heroTitlePrefix}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, heroTitlePrefix: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-body text-[#111111] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Logo URL (https:// hoặc /assets/...)
                  </label>
                  <input
                    type="text"
                    maxLength={800}
                    value={siteDraft.logoUrl}
                    onChange={(e) => setSiteDraft((p) => ({ ...p, logoUrl: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Ghi chú chân trang (Footer)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={siteDraft.footerNote}
                    onChange={(e) => setSiteDraft((p) => ({ ...p, footerNote: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Seasonal Decoration Selector */}
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="site-body font-bold text-[#111111]">
                  Trang trí website theo mùa
                </h3>
                <p className="site-sm text-[#524F5A]">
                  Hiệu ứng nhẹ nhàng chạy bằng GPU (tự tắt trong lúc chơi game để giữ FPS mượt trên điện thoại).
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {SEASON_OPTIONS.map((opt) => {
                  const active = (siteDraft.seasonTheme ?? 'none') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSiteDraft((p) => ({ ...p, seasonTheme: opt.id }))}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer space-y-2 ${
                        active
                          ? 'border-[#8952E8] bg-[#F4F2FA] shadow-sm'
                          : 'border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#8952E8]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`h-6 w-12 rounded-full border border-black/10 shrink-0 ${opt.bannerBg}`}
                          aria-hidden="true"
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="site-sm font-bold text-[#111111]">{opt.label}</p>
                      <p className="text-[11px] text-[#524F5A] leading-snug">{opt.shortDesc}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Live Promo Strip on Homepage */}
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="site-body font-bold text-[#111111]">
                    Thẻ thông báo sự kiện ở trang chủ
                  </h3>
                  <p className="site-sm text-[#524F5A]">
                    Hiển thị ngay phía dưới khu vực tiêu đề chính khi được bật.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 site-sm font-semibold text-[#111111] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={siteDraft.adBannerEnabled !== false}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, adBannerEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#8952E8]"
                  />
                  <span>Hiển thị trên trang chủ</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nhãn ngắn
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={siteDraft.adBannerBadgeText ?? ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, adBannerBadgeText: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Tiêu đề thông báo
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={siteDraft.adBannerTitle ?? ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, adBannerTitle: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Mô tả ngắn
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={siteDraft.adBannerSubtitle ?? ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, adBannerSubtitle: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nhãn nút hành động
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={siteDraft.adBannerCtaLabel ?? ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, adBannerCtaLabel: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Trò chơi liên kết
                  </label>
                  <select
                    value={siteDraft.adBannerTargetGameId ?? ''}
                    onChange={(e) =>
                      setSiteDraft((p) => ({ ...p, adBannerTargetGameId: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#8952E8] site-sm text-[#111111] cursor-pointer focus:outline-none"
                  >
                    {officialGames.map((g) => (
                      <option key={`promo-${g.id}`} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Compact Shop Override for StarCatcher (actively used inside game) */}
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#8952E8]" aria-hidden="true" />
                <h3 className="site-body font-bold text-[#111111]">
                  Giá vật phẩm hỗ trợ (Hứng Tết Việt)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] p-4 space-y-3">
                  <p className="site-sm font-semibold text-[#111111]">Bánh tráng giòn</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={80}
                      value={siteDraft.banhTrangName}
                      onChange={(e) =>
                        setSiteDraft((p) => ({ ...p, banhTrangName: e.target.value }))
                      }
                      aria-label="Tên Bánh tráng"
                      className="min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={siteDraft.banhTrangPrice}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          banhTrangPrice: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      aria-label="Giá Xu Bánh tráng"
                      className="min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] p-4 space-y-3">
                  <p className="site-sm font-semibold text-[#111111]">Xe tải Việt Nam</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      maxLength={80}
                      value={siteDraft.truckName}
                      onChange={(e) =>
                        setSiteDraft((p) => ({ ...p, truckName: e.target.value }))
                      }
                      aria-label="Tên Xe tải"
                      className="min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={siteDraft.truckPrice}
                      onChange={(e) =>
                        setSiteDraft((p) => ({
                          ...p,
                          truckPrice: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      aria-label="Giá Xu Xe tải"
                      className="min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Compact Admin Wallet */}
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#8952E8]" aria-hidden="true" />
                <h3 className="site-body font-bold text-[#111111]">
                  Ví kiểm thử tài khoản quản trị
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block site-sm text-[#524F5A] mb-1">Xu</label>
                  <input
                    type="number"
                    min={0}
                    value={walletDraft.coins}
                    onChange={(e) =>
                      setWalletDraft((p) => ({ ...p, coins: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm text-[#524F5A] mb-1">Xe tải VN</label>
                  <input
                    type="number"
                    min={0}
                    value={walletDraft.truckItems}
                    onChange={(e) =>
                      setWalletDraft((p) => ({
                        ...p,
                        truckItems: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm text-[#524F5A] mb-1">Bánh tráng</label>
                  <input
                    type="number"
                    min={0}
                    value={walletDraft.banhTrangItems}
                    onChange={(e) =>
                      setWalletDraft((p) => ({
                        ...p,
                        banhTrangItems: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAdjustAdminWallet(walletDraft);
                    showSuccess('Đã cập nhật ví kiểm thử.');
                  }}
                  className="min-h-[42px] px-4 rounded-xl border border-[#24104F] text-[#24104F] hover:bg-[#24104F] hover:text-[#FFFFFF] site-sm font-semibold transition-colors cursor-pointer"
                >
                  Cập nhật ví
                </button>
              </div>
            </section>

            {/* Primary Save Bar */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResetSiteConfig()}
                className="min-h-[44px] px-4 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#111111]/30 site-sm font-semibold text-[#524F5A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Khôi phục mặc định</span>
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-6 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{busy ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: STRICTLY 3 OFFICIAL GAMES EDITOR */}
        {activeTab === 'games' && (
          <div className="space-y-5">
            {editingGame ? (
              <form
                onSubmit={handleSaveGame}
                className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE8ED]">
                  <div>
                    <p className="site-sm text-[#8952E8] font-medium">Chỉnh sửa trò chơi chính thức</p>
                    <h3 className="site-display text-[24px] font-semibold text-[#111111]">
                      {editingGame.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingGame(null)}
                    className="min-h-[40px] px-4 rounded-xl border border-[#EAE8ED] site-sm font-medium text-[#524F5A] hover:text-[#111111] cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Tên trò chơi *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={editingGame.title}
                      onChange={(e) =>
                        setEditingGame((p) => (p ? { ...p, title: e.target.value } : p))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-body text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Thể loại
                    </label>
                    <select
                      value={editingGame.genre}
                      onChange={(e) =>
                        setEditingGame((p) =>
                          p ? { ...p, genre: e.target.value as GameGenre } : p
                        )
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] cursor-pointer"
                    >
                      {ALL_GENRES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Nhà phát hành
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={editingGame.publisher}
                      onChange={(e) =>
                        setEditingGame((p) => (p ? { ...p, publisher: e.target.value } : p))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Ngày phát hành
                    </label>
                    <input
                      type="date"
                      value={editingGame.releaseDate}
                      onChange={(e) =>
                        setEditingGame((p) => (p ? { ...p, releaseDate: e.target.value } : p))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Mô tả ngắn (hiện trên thẻ trang chủ)
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={editingGame.shortDescription}
                      onChange={(e) =>
                        setEditingGame((p) =>
                          p ? { ...p, shortDescription: e.target.value } : p
                        )
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Mô tả chi tiết
                    </label>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={editingGame.fullDescription}
                      onChange={(e) =>
                        setEditingGame((p) =>
                          p ? { ...p, fullDescription: e.target.value } : p
                        )
                      }
                      className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] resize-y"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block site-sm font-semibold text-[#111111]">
                      Banner / Ảnh bìa game (coverSrc)
                    </label>
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveMediaSrc(editingGame.coverSrc, customMediaMap)}
                        alt="Xem trước banner game"
                        referrerPolicy="no-referrer"
                        className="w-28 h-16 rounded-xl object-cover border border-[#EAE8ED] bg-[#24104F] shrink-0"
                      />
                      <label className="min-h-[42px] px-4 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer">
                        <ImagePlus className="w-4 h-4" />
                        <span>{gameMediaBusy === 'cover' ? 'Đang tải...' : 'Tải banner game'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={gameMediaBusy !== null}
                          onChange={(e) => void handleUploadGameMedia('cover', e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={editingGame.coverSrc}
                      onChange={(e) =>
                        setEditingGame((p) => (p ? { ...p, coverSrc: e.target.value } : p))
                      }
                      placeholder="https://..., /assets/... hoặc media://..."
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          setEditingGame((p) => (p ? { ...p, coverSrc: e.target.value } : p));
                        }
                      }}
                      className="w-full min-h-[38px] px-3 rounded-lg bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#524F5A] cursor-pointer"
                    >
                      <option value="">Hoặc chọn nhanh ảnh có sẵn...</option>
                      {PRESET_ART_OPTIONS.map((opt) => (
                        <option key={opt.url} value={opt.url}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="block site-sm font-semibold text-[#111111]">
                      Icon game (iconSrc)
                    </label>
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveMediaSrc(editingGame.iconSrc, customMediaMap)}
                        alt="Xem trước icon game"
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-xl object-cover border border-[#EAE8ED] bg-[#F8F7F4] shrink-0"
                      />
                      <label className="min-h-[42px] px-4 rounded-xl bg-[#0E7B73] hover:bg-[#0B665F] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer">
                        <ImagePlus className="w-4 h-4" />
                        <span>{gameMediaBusy === 'icon' ? 'Đang tải...' : 'Tải icon game'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={gameMediaBusy !== null}
                          onChange={(e) => void handleUploadGameMedia('icon', e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={editingGame.iconSrc}
                      onChange={(e) =>
                        setEditingGame((p) => (p ? { ...p, iconSrc: e.target.value } : p))
                      }
                      placeholder="https://..., /assets/... hoặc media://..."
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                    <label className="block site-sm text-[#524F5A] pt-1">
                      Video trailer (tuỳ chọn)
                    </label>
                    <input
                      type="text"
                      value={editingGame.trailerUrl ?? ''}
                      onChange={(e) =>
                        setEditingGame((p) => (p ? { ...p, trailerUrl: e.target.value } : p))
                      }
                      placeholder="https://..."
                      className="w-full min-h-[38px] px-3 rounded-lg bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Nền tảng hỗ trợ
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {ALL_PLATFORMS.map((plat: GamePlatform) => {
                        const checked = editingGame.platforms.includes(plat);
                        return (
                          <button
                            key={plat}
                            type="button"
                            onClick={() =>
                              setEditingGame((p) => {
                                if (!p) return p;
                                const next = checked
                                  ? p.platforms.filter((item) => item !== plat)
                                  : [...p.platforms, plat];
                                return { ...p, platforms: next.length > 0 ? next : ['Web'] };
                              })
                            }
                            className={`min-h-[38px] px-3.5 rounded-lg border site-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#8952E8] bg-[#F4F2FA] text-[#24104F]'
                                : 'border-[#EAE8ED] text-[#524F5A]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                            <span>{plat}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block site-sm font-semibold text-[#111111]">
                        Ảnh bài game / Thư viện ảnh (tối đa 10 ảnh)
                      </label>
                      <label className="min-h-[38px] px-3.5 rounded-xl bg-[#8952E8] hover:bg-[#7039D4] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                        <ImagePlus className="w-4 h-4" />
                        <span>
                          {gameMediaBusy === 'gallery' ? 'Đang tải...' : 'Tải ảnh bài game'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={gameMediaBusy !== null}
                          onChange={(e) => void handleUploadGameMedia('gallery', e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {galleryText.trim().length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                        {galleryText
                          .split(/[\n,]+/)
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 10)
                          .map((url, idx) => (
                            <div
                              key={`${url}-${idx}`}
                              className="relative group rounded-xl overflow-hidden border border-[#EAE8ED] bg-[#24104F] aspect-[16/10]"
                            >
                              <img
                                src={resolveMediaSrc(url, customMediaMap)}
                                alt={`Ảnh bài game ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                aria-label={`Xoá ảnh ${idx + 1}`}
                                onClick={() => {
                                  const nextItems = galleryText
                                    .split(/[\n,]+/)
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .filter((_, i) => i !== idx);
                                  setGalleryText(nextItems.join('\n'));
                                }}
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#111111]/80 hover:bg-rose-600 text-[#FFFFFF] inline-flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                    <textarea
                      rows={3}
                      value={galleryText}
                      onChange={(e) => setGalleryText(e.target.value)}
                      placeholder="Mỗi dòng 1 URL (hoặc bấm Tải ảnh bài game ở trên)"
                      className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE8ED]">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRestoreGameDefault(editingGame)}
                    className="min-h-[42px] px-4 rounded-xl border border-[#EAE8ED] hover:border-rose-300 text-[#524F5A] hover:text-rose-600 site-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Khôi phục bản gốc</span>
                  </button>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setEditingGame(null)}
                      className="min-h-[42px] px-4 rounded-xl border border-[#EAE8ED] site-sm font-medium text-[#524F5A] cursor-pointer"
                    >
                      Huỷ
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[42px] px-5 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{busy ? 'Đang lưu...' : 'Lưu trò chơi'}</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
                <p className="site-sm text-[#524F5A]">
                  Hệ thống đã khoá đúng <strong>2 trò chơi chính thức</strong> của DSPHU Studio để giữ đồng bộ với trang chủ.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {officialGames.map((game) => (
                    <div
                      key={game.id}
                      className="rounded-2xl border border-[#EAE8ED] bg-[#F8F7F4] overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#24104F]">
                        <img
                          src={resolveMediaSrc(game.coverSrc, customMediaMap)}
                          alt={game.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1">
                          <h3 className="site-display text-[20px] font-semibold text-[#111111]">
                            {game.title}
                          </h3>
                          <p className="site-sm text-[#524F5A]">
                            {game.genre} · {game.hidden ? 'Đang ẩn' : 'Công khai'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openGameEditor(game)}
                            className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Chỉnh sửa</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleGameVisibility(game)}
                            aria-label={game.hidden ? 'Hiện trò chơi' : 'Ẩn trò chơi'}
                            className="w-10 h-10 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] text-[#524F5A] hover:text-[#111111] inline-flex items-center justify-center cursor-pointer shrink-0"
                          >
                            {game.hidden ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: PROMO & GIFT CODES */}
        {activeTab === 'codes' && (
          <div className="space-y-5">
            <form
              onSubmit={handleSavePromoCode}
              className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE8ED]">
                <div>
                  <h3 className="site-body font-bold text-[#111111]">
                    {editingPromoCode
                      ? `Chỉnh sửa mã: ${editingPromoCode}`
                      : 'Tạo mã quà tặng hoặc mã ưu đãi mới'}
                  </h3>
                  <p className="site-sm text-[#524F5A]">
                    Hệ thống tự động quét sai định dạng, hết hạn, hết lượt hoặc nhập lặp lại.
                  </p>
                </div>
                {editingPromoCode && (
                  <button
                    type="button"
                    onClick={handleResetPromoForm}
                    className="min-h-[38px] px-3.5 rounded-xl border border-[#EAE8ED] site-sm font-medium text-[#524F5A] hover:text-[#111111] cursor-pointer"
                  >
                    Tạo mã mới
                  </button>
                )}
              </div>

              {/* Type Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: 'reward' as PromoCodeType,
                      title: 'Code ưu đãi (Xu & Vật phẩm)',
                      desc: 'Tặng Xu, Xe tải VN hoặc Bánh tráng trực tiếp vào ví game.',
                      icon: <Coins className="w-5 h-5" />,
                    },
                    {
                      id: 'gift' as PromoCodeType,
                      title: 'Code tặng quà (Ảnh & Icon)',
                      desc: 'Người dùng gắn lên hồ sơ, khung avatar hoặc trang trí web.',
                      icon: <Gift className="w-5 h-5" />,
                    },
                  ] as const
                ).map((opt) => {
                  const selected = codeDraft.type === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCodeDraft((p) => ({ ...p, type: opt.id }))}
                      className={`p-4 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#0E7B73] bg-[#E8F6F4] text-[#0E5B55]'
                          : 'border-[#EAE8ED] bg-[#F8F7F4] text-[#111111] hover:border-[#8952E8]/40'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#0E7B73] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#524F5A] border border-[#EAE8ED]'
                        }`}
                      >
                        {opt.icon}
                      </span>
                      <span className="space-y-0.5 min-w-0">
                        <span className="block site-sm font-bold">{opt.title}</span>
                        <span className="block site-sm text-[#524F5A]">{opt.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Form Fields */}
                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Mã code * (Chữ hoa, số, - hoặc _)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      disabled={Boolean(editingPromoCode)}
                      placeholder="VD: TET2026"
                      value={codeDraft.code}
                      onChange={(e) =>
                        setCodeDraft((p) => ({
                          ...p,
                          code: normalizePromoCode(e.target.value),
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#0E7B73] site-body font-mono uppercase tracking-[0.06em] text-[#111111] disabled:opacity-60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Tiêu đề hiển thị *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      placeholder="VD: Lì xì đầu năm 2026"
                      value={codeDraft.title}
                      onChange={(e) => setCodeDraft((p) => ({ ...p, title: e.target.value }))}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#0E7B73] site-sm text-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                      Mô tả ngắn / Điều kiện
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      placeholder="Áp dụng cho tất cả người chơi đã đăng nhập Google."
                      value={codeDraft.description}
                      onChange={(e) =>
                        setCodeDraft((p) => ({ ...p, description: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] focus:bg-[#FFFFFF] focus:border-[#0E7B73] site-sm text-[#111111] focus:outline-none"
                    />
                  </div>

                  {codeDraft.type === 'reward' ? (
                    <div className="sm:col-span-2 grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED]">
                      <div>
                        <label className="block site-sm font-semibold text-[#111111] mb-1">
                          Số Xu tặng
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={codeDraft.rewardCoins}
                          onChange={(e) =>
                            setCodeDraft((p) => ({
                              ...p,
                              rewardCoins: Math.max(0, Math.min(100000, Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                        />
                      </div>
                      <div>
                        <label className="block site-sm font-semibold text-[#111111] mb-1">
                          Xe tải VN
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={codeDraft.rewardTruck}
                          onChange={(e) =>
                            setCodeDraft((p) => ({
                              ...p,
                              rewardTruck: Math.max(0, Math.min(500, Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                        />
                      </div>
                      <div>
                        <label className="block site-sm font-semibold text-[#111111] mb-1">
                          Bánh tráng
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={codeDraft.rewardBanhTrang}
                          onChange={(e) =>
                            setCodeDraft((p) => ({
                              ...p,
                              rewardBanhTrang: Math.max(0, Math.min(500, Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="sm:col-span-2 p-4 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block site-sm font-semibold text-[#111111] mb-1">
                            Tên vật phẩm quà tặng *
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="VD: Huy hiệu Hoa Mai 2026"
                            value={codeDraft.giftName}
                            onChange={(e) =>
                              setCodeDraft((p) => ({ ...p, giftName: e.target.value }))
                            }
                            className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block site-sm font-semibold text-[#111111] mb-1">
                            Kiểu hiển thị trên hồ sơ &amp; web
                          </label>
                          <select
                            value={codeDraft.giftStyle}
                            onChange={(e) =>
                              setCodeDraft((p) => ({
                                ...p,
                                giftStyle: e.target.value as GiftDisplayStyle,
                              }))
                            }
                            className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111] cursor-pointer"
                          >
                            <option value="badge">Huy hiệu cạnh tên</option>
                            <option value="frame">Khung viền ảnh đại diện</option>
                            <option value="ribbon">Ruy-băng trang trí web</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Upload Gift Image */}
                        <div className="space-y-1.5">
                          <label className="block site-sm font-semibold text-[#111111]">
                            Ảnh quà tặng (nén tự động &lt;= 60KB)
                          </label>
                          <div className="flex items-center gap-2">
                            <label className="min-h-[40px] px-3.5 rounded-lg border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#0E7B73] site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                              <ImagePlus className="w-4 h-4 text-[#0E7B73]" />
                              <span>{giftUploadBusy ? 'Đang nén...' : 'Tải ảnh quà'}</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                className="sr-only"
                                disabled={giftUploadBusy}
                                onChange={(e) => {
                                  void handleUploadGiftMedia(e.target.files?.[0], 'giftImage');
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {codeDraft.giftImage && (
                              <button
                                type="button"
                                onClick={() => setCodeDraft((p) => ({ ...p, giftImage: '' }))}
                                className="site-sm text-rose-600 hover:underline cursor-pointer"
                              >
                                Gỡ ảnh
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            placeholder="Hoặc dán URL https://... hoặc /assets/..."
                            value={codeDraft.giftImage.startsWith('data:') ? '' : codeDraft.giftImage}
                            onChange={(e) =>
                              setCodeDraft((p) => ({ ...p, giftImage: e.target.value }))
                            }
                            className="w-full min-h-[38px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                          />
                        </div>

                        {/* Upload Gift Icon or Emoji */}
                        <div className="space-y-1.5">
                          <label className="block site-sm font-semibold text-[#111111]">
                            Icon quà (tải ảnh nhỏ hoặc nhập emoji)
                          </label>
                          <div className="flex items-center gap-2">
                            <label className="min-h-[40px] px-3.5 rounded-lg border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#0E7B73] site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                              <ImagePlus className="w-4 h-4 text-[#8952E8]" />
                              <span>Tải icon</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                className="sr-only"
                                disabled={giftUploadBusy}
                                onChange={(e) => {
                                  void handleUploadGiftMedia(e.target.files?.[0], 'giftIcon');
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {codeDraft.giftIcon && (
                              <button
                                type="button"
                                onClick={() => setCodeDraft((p) => ({ ...p, giftIcon: '' }))}
                                className="site-sm text-rose-600 hover:underline cursor-pointer"
                              >
                                Gỡ icon
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            maxLength={65000}
                            placeholder="VD: 🎁 hoặc 🧧 hoặc URL icon"
                            value={codeDraft.giftIcon.startsWith('data:') ? '' : codeDraft.giftIcon}
                            onChange={(e) =>
                              setCodeDraft((p) => ({ ...p, giftIcon: e.target.value }))
                            }
                            className="w-full min-h-[38px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block site-sm font-semibold text-[#111111]">
                        Thời hạn hết hạn
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0E7B73] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={codeDraft.expiresAtMs === 0}
                          onChange={(e) =>
                            setCodeDraft((p) => ({
                              ...p,
                              expiresAtMs: e.target.checked
                                ? 0
                                : Date.now() + 7 * 24 * 3600 * 1000,
                            }))
                          }
                          className="w-4 h-4 accent-[#0E7B73]"
                        />
                        <span>Vô thời hạn</span>
                      </label>
                    </div>
                    <input
                      type="datetime-local"
                      disabled={codeDraft.expiresAtMs === 0}
                      value={toDatetimeLocalValue(codeDraft.expiresAtMs)}
                      onChange={(e) =>
                        setCodeDraft((p) => ({
                          ...p,
                          expiresAtMs: fromDatetimeLocalValue(e.target.value),
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] disabled:opacity-45"
                    />
                  </div>
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <label className="block site-sm font-semibold text-[#111111]">
                          Tổng lượt tối đa
                        </label>
                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8952E8] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={codeDraft.maxUsesTotal === 0}
                            onChange={(e) => {
                              const unlimited = e.target.checked;
                              if (!unlimited && (!maxUsesInput || Number(maxUsesInput) < 1)) {
                                setMaxUsesInput('100');
                              }
                              setCodeDraft((p) => ({
                                ...p,
                                maxUsesTotal: unlimited
                                  ? 0
                                  : Math.max(1, Number(maxUsesInput) || 100),
                              }));
                            }}
                            className="w-3.5 h-3.5 accent-[#8952E8]"
                          />
                          <span>Không giới hạn</span>
                        </label>
                      </div>
                      {codeDraft.maxUsesTotal === 0 ? (
                        <div className="w-full min-h-[42px] px-3 rounded-xl bg-[#F4F2FA] border border-[#8952E8]/30 site-sm font-semibold text-[#8952E8] inline-flex items-center gap-1.5">
                          <InfinityIcon className="w-4 h-4 shrink-0" />
                          <span>Không giới hạn lượt</span>
                        </div>
                      ) : (
                        <input
                          type="number"
                          min={1}
                          max={1000000}
                          value={maxUsesInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setMaxUsesInput(raw);
                            const n = Math.floor(Number(raw));
                            if (Number.isFinite(n) && n >= 1) {
                              setCodeDraft((p) => ({
                                ...p,
                                maxUsesTotal: Math.min(1_000_000, n),
                              }));
                            }
                          }}
                          onBlur={() => {
                            const clamped = Math.max(
                              1,
                              Math.min(1_000_000, Math.floor(Number(maxUsesInput) || 1))
                            );
                            setMaxUsesInput(String(clamped));
                            setCodeDraft((p) => ({ ...p, maxUsesTotal: clamped }));
                          }}
                          placeholder="VD: 500"
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                        />
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <label className="block site-sm font-semibold text-[#111111]">
                        Tối đa / tài khoản
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={maxPerUserInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMaxPerUserInput(raw);
                          const n = Math.floor(Number(raw));
                          if (Number.isFinite(n) && n >= 1) {
                            setCodeDraft((p) => ({
                              ...p,
                              maxUsesPerUser: Math.min(100, n),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const clamped = Math.max(
                            1,
                            Math.min(100, Math.floor(Number(maxPerUserInput) || 1))
                          );
                          setMaxPerUserInput(String(clamped));
                          setCodeDraft((p) => ({ ...p, maxUsesPerUser: clamped }));
                        }}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block site-sm font-semibold text-[#111111]">
                        Số lượng mã tạo (1–50)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        disabled={Boolean(editingPromoCode)}
                        value={editingPromoCode ? '1' : codeQuantityInput}
                        onChange={(e) => setCodeQuantityInput(e.target.value)}
                        onBlur={() => {
                          const clamped = Math.max(
                            1,
                            Math.min(50, Math.floor(Number(codeQuantityInput) || 1))
                          );
                          setCodeQuantityInput(String(clamped));
                        }}
                        placeholder="1"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm tabular-nums text-[#111111] disabled:opacity-50"
                      />
                      <p className="text-[11px] text-[#6E687B]">
                        {editingPromoCode
                          ? 'Đang sửa 1 mã cố định'
                          : Number(codeQuantityInput) > 1
                            ? `Tạo hàng loạt ${Math.max(1, Math.min(50, Math.floor(Number(codeQuantityInput) || 1)))} mã (${normalizePromoCode(codeDraft.code || 'CODE').slice(0, 26)}-01...)`
                            : 'Nhập > 1 để tạo hàng loạt mã riêng'}
                      </p>
                    </div>
                  </div>

                  {createdBatchCodes.length > 0 && (
                    <div className="sm:col-span-2 rounded-xl bg-[#E8F6F4] border border-[#0E7B73]/30 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0E5B55]">
                          Đã tạo {createdBatchCodes.length} mã mới:
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyCode(createdBatchCodes.join('\n'))}
                          className="text-xs font-bold text-[#0E7B73] hover:underline cursor-pointer"
                        >
                          Sao chép tất cả
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {createdBatchCodes.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => void handleCopyCode(c)}
                            className="px-2 py-1 rounded-md bg-white border border-[#0E7B73]/25 font-mono text-[11px] font-bold text-[#111111] hover:border-[#0E7B73] cursor-pointer"
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
                    <label className="inline-flex items-center gap-2 site-sm font-medium text-[#111111] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={codeDraft.active}
                        onChange={(e) =>
                          setCodeDraft((p) => ({ ...p, active: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#0E7B73]"
                      />
                      <span>Đang kích hoạt</span>
                    </label>
                    <label className="inline-flex items-center gap-2 site-sm font-medium text-[#111111] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={codeDraft.showOnHome}
                        onChange={(e) =>
                          setCodeDraft((p) => ({ ...p, showOnHome: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#8952E8]"
                      />
                      <span>Hiển thị công khai ở khu vực Voucher trang chủ</span>
                    </label>
                    {editingPromoCode && (
                      <label className="inline-flex items-center gap-2 site-sm font-medium text-[#524F5A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={keepUsedCount}
                          onChange={(e) => setKeepUsedCount(e.target.checked)}
                          className="w-4 h-4 accent-[#24104F]"
                        />
                        <span>Giữ nguyên số lượt đã dùng</span>
                      </label>
                    )}
                  </div>
                </div>

                {/* Right Live Ticket Preview */}
                <div className="lg:col-span-4 space-y-3">
                  <p className="site-sm font-semibold text-[#524F5A]">Xem trước thẻ Voucher</p>
                  <VoucherTicketCard
                    preview
                    voucher={{
                      ...codeDraft,
                      code: codeDraft.code || 'CODE2026',
                      title: codeDraft.title || 'Tên chương trình',
                      usedCount: 0,
                      updatedBy: '@dsphu',
                    }}
                  />
                  <p className="site-sm text-[#6E687B]">
                    Mã không bật &ldquo;Công khai&rdquo; sẽ được bảo mật, người chơi phải tự nhập đúng mã mới nhận được.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EAE8ED]">
                <button
                  type="submit"
                  disabled={busy || giftUploadBusy}
                  className="min-h-[44px] px-6 rounded-xl bg-[#0E7B73] hover:bg-[#0B665F] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {busy
                      ? 'Đang lưu...'
                      : editingPromoCode
                        ? 'Cập nhật mã'
                        : 'Phát hành mã'}
                  </span>
                </button>
              </div>
            </form>

            {/* Promo Codes List */}
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F2FA]">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${promoCodes.length})` },
                      { id: 'reward', label: 'Ưu đãi Xu' },
                      { id: 'gift', label: 'Quà trang trí' },
                      { id: 'home', label: 'Hiện trang chủ' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCodeFilter(tab.id)}
                      className={`min-h-[36px] px-3 rounded-lg site-sm font-medium transition-colors cursor-pointer ${
                        codeFilter === tab.id
                          ? 'bg-[#FFFFFF] text-[#111111] shadow-sm'
                          : 'text-[#524F5A] hover:text-[#111111]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={codesLoading}
                  onClick={() => void loadPromoCodes()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#EAE8ED] site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${codesLoading ? 'animate-spin' : ''}`} />
                  <span>Tải lại</span>
                </button>
              </div>

              {codesLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="site-skeleton h-16 rounded-xl" />
                  ))}
                </div>
              ) : filteredPromoCodes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#EAE8ED] py-10 px-4 text-center space-y-1.5">
                  <TicketPercent className="w-8 h-8 text-[#0E7B73]/60 mx-auto" />
                  <p className="site-body font-semibold text-[#111111]">Chưa có mã nào</p>
                  <p className="site-sm text-[#524F5A]">
                    Tạo mã quà tặng hoặc mã ưu đãi Xu ở biểu mẫu phía trên để bắt đầu phát hành.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EAE8ED] border border-[#EAE8ED] rounded-xl overflow-hidden">
                  {filteredPromoCodes.map((item) => {
                    const isExpired = item.expiresAtMs > 0 && item.expiresAtMs <= Date.now();
                    const isUnlimited = item.maxUsesTotal === 0;
                    const isExhausted = !isUnlimited && item.usedCount >= item.maxUsesTotal;
                    const statusLabel = !item.active
                      ? 'Tạm ngưng'
                      : isExpired
                        ? 'Hết hạn'
                        : isExhausted
                          ? 'Hết lượt'
                          : 'Đang chạy';
                    const statusColor = !item.active
                      ? 'text-[#6E687B]'
                      : isExpired || isExhausted
                        ? 'text-rose-600'
                        : 'text-[#0E7B73]';
                    const pct = isUnlimited
                      ? 0
                      : Math.min(100, Math.round((item.usedCount / Math.max(1, item.maxUsesTotal)) * 100));

                    return (
                      <div
                        key={item.code}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8F7F4]/60 transition-colors"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border ${
                              item.type === 'gift'
                                ? 'bg-[#F4F2FA] border-[#8952E8]/25 text-[#8952E8]'
                                : 'bg-[#E8F6F4] border-[#0E7B73]/25 text-[#0E7B73]'
                            }`}
                          >
                            {item.type === 'gift' && item.giftImage ? (
                              <img
                                src={item.giftImage}
                                alt={item.giftName || item.title}
                                className="w-full h-full object-cover"
                              />
                            ) : item.type === 'gift' && item.giftIcon && !isGiftIconImage(item.giftIcon) ? (
                              <span className="text-[22px] leading-none">{item.giftIcon}</span>
                            ) : item.type === 'gift' ? (
                              <Gift className="w-5 h-5" />
                            ) : (
                              <Coins className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                              <button
                                type="button"
                                onClick={() => handleCopyCode(item.code)}
                                className="font-mono font-bold text-[#24104F] hover:text-[#8952E8] site-body inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>{item.code}</span>
                                {copiedCode === item.code ? (
                                  <Check className="w-3.5 h-3.5 text-[#0E7B73]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 opacity-60" />
                                )}
                              </button>
                              <span className={`site-sm font-semibold ${statusColor}`}>
                                {statusLabel}
                              </span>
                              <span className="site-sm text-[#6E687B]">
                                · {item.showOnHome ? 'Trang chủ' : 'Mã ẩn'}
                              </span>
                            </div>
                            <p className="site-sm text-[#111111] font-medium truncate">
                              {item.title}
                              <span className="text-[#524F5A] font-normal">
                                {' '}
                                ({item.type === 'gift'
                                  ? item.giftName || 'Quà trang trí'
                                  : `${item.rewardCoins.toLocaleString('vi-VN')} Xu`})
                              </span>
                            </p>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 site-sm text-[#6E687B] tabular-nums">
                              <span>
                                Đã nhận: <strong className="text-[#111111]">{item.usedCount}</strong>
                                {isUnlimited ? ' (∞ Không giới hạn)' : `/${item.maxUsesTotal} (${pct}%)`}
                              </span>
                              <span>Tối đa/người: {item.maxUsesPerUser}</span>
                              <span>
                                Hạn: {item.expiresAtMs > 0 ? formatDateTime(item.expiresAtMs) : 'Vô thời hạn'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleTogglePromoActive(item)}
                            aria-label={item.active ? 'Tạm ngưng mã' : 'Kích hoạt mã'}
                            className="w-9 h-9 rounded-lg border border-[#EAE8ED] hover:border-[#0E7B73] text-[#524F5A] hover:text-[#0E7B73] inline-flex items-center justify-center cursor-pointer"
                          >
                            {item.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditPromo(item)}
                            aria-label="Sửa mã"
                            className="min-h-[36px] px-3 rounded-lg border border-[#EAE8ED] hover:border-[#8952E8]/40 site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Sửa</span>
                          </button>
                          {confirmDeleteCode === item.code ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeletePromo(item.code)}
                              className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-[#FFFFFF] site-sm font-semibold cursor-pointer"
                            >
                              Xoá ngay
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCode(item.code)}
                              aria-label="Xoá mã"
                              className="w-9 h-9 rounded-lg border border-[#EAE8ED] hover:border-rose-300 text-[#524F5A] hover:text-rose-600 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB: EDITABLE DSPHU ENCYCLOPEDIA */}
        {activeTab === 'encyclopedia' && (
          <form onSubmit={handleSaveEncyclopedia} className="space-y-5">
            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="site-body font-bold text-[#111111]">
                  Tiêu đề &amp; Đoạn mở đầu Bách khoa toàn thư
                </h3>
                <p className="site-sm text-[#524F5A]">
                  Nội dung lưu tại đây cập nhật trực tiếp mục &ldquo;Về DSPHU&rdquo; trên trang chủ.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Phụ đề tiêu đề (masthead)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={wikiDraft.mastheadSubtitle}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, mastheadSubtitle: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Dòng từ khoá liên quan
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={wikiDraft.keywordsLine}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, keywordsLine: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Đoạn giới thiệu 1 (Drop-cap)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={1500}
                    value={wikiDraft.leadParagraph1}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, leadParagraph1: e.target.value }))
                    }
                    className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] resize-y"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Đoạn giới thiệu 2
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={wikiDraft.leadParagraph2}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, leadParagraph2: e.target.value }))
                    }
                    className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] resize-y"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <h3 className="site-body font-bold text-[#111111]">
                Nội dung chuyên mục (Quy chuẩn &amp; Kỹ thuật)
              </h3>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Tiêu đề mục 3
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={wikiDraft.craftHeading}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, craftHeading: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nội dung mục 3
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1500}
                    value={wikiDraft.craftBody}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, craftBody: e.target.value }))
                    }
                    className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] resize-y"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Tiêu đề mục 4
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={wikiDraft.techHeading}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, techHeading: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nội dung mục 4
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1500}
                    value={wikiDraft.techBody}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, techBody: e.target.value }))
                    }
                    className="w-full p-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] resize-y"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-4">
              <h3 className="site-body font-bold text-[#111111]">
                Hộp thông tin bên phải (Infobox) &amp; Tham khảo
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Tên Infobox
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={wikiDraft.infoboxTitle}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, infoboxTitle: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Phụ đề Infobox
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={wikiDraft.infoboxSubtitle}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, infoboxSubtitle: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nhà sáng lập
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={wikiDraft.founder}
                    onChange={(e) => setWikiDraft((p) => ({ ...p, founder: e.target.value }))}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nền tảng
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={wikiDraft.platform}
                    onChange={(e) => setWikiDraft((p) => ({ ...p, platform: e.target.value }))}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Chủ đề chính
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={wikiDraft.themes}
                    onChange={(e) => setWikiDraft((p) => ({ ...p, themes: e.target.value }))}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Chú thích biểu trưng
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={wikiDraft.infoboxCaption}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, infoboxCaption: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Nhãn kênh chính
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={wikiDraft.channelLabel}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, channelLabel: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Đường dẫn kênh chính
                  </label>
                  <input
                    type="url"
                    maxLength={240}
                    value={wikiDraft.channelUrl}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, channelUrl: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Email liên hệ
                  </label>
                  <input
                    type="email"
                    maxLength={120}
                    value={wikiDraft.contactEmail}
                    onChange={(e) =>
                      setWikiDraft((p) => ({ ...p, contactEmail: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block site-sm font-semibold text-[#111111] mb-1.5">
                    Ghi chú tham khảo [1]
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={wikiDraft.ref1}
                    onChange={(e) => setWikiDraft((p) => ({ ...p, ref1: e.target.value }))}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                  />
                </div>
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResetEncyclopedia()}
                className="min-h-[44px] px-4 rounded-xl border border-[#EAE8ED] bg-[#FFFFFF] hover:border-[#111111]/30 site-sm font-semibold text-[#524F5A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Khôi phục bản gốc</span>
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-6 rounded-xl bg-[#24104F] hover:bg-[#8952E8] text-[#FFFFFF] site-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{busy ? 'Đang lưu...' : 'Lưu Bách khoa'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 4: PRIVATE MESSAGES INBOX (live portfolioMessages) */}
        {activeTab === 'messages' && (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F2FA]">
                {(
                  [
                    { id: 'all', label: `Tất cả (${messages.length})` },
                    { id: 'new', label: `Mới (${unreadCount})` },
                    { id: 'read', label: `Đã đọc (${messages.length - unreadCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMessageFilter(tab.id)}
                    className={`min-h-[36px] px-3.5 rounded-lg site-sm font-medium transition-colors cursor-pointer ${
                      messageFilter === tab.id
                        ? 'bg-[#FFFFFF] text-[#111111] shadow-sm'
                        : 'text-[#524F5A] hover:text-[#111111]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={messagesLoading}
                onClick={() => void loadMessages()}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#EAE8ED] site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${messagesLoading ? 'animate-spin' : ''}`} />
                <span>Tải lại</span>
              </button>
            </div>

            {messagesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="site-skeleton h-24 rounded-xl" />
                ))}
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#EAE8ED] py-12 px-4 text-center space-y-1.5">
                <Inbox className="w-8 h-8 text-[#8952E8]/60 mx-auto" />
                <p className="site-body font-semibold text-[#111111]">Chưa có lời nhắn nào</p>
                <p className="site-sm text-[#524F5A]">
                  Góp ý gửi từ biểu mẫu liên hệ riêng tư trên trang chủ sẽ xuất hiện tại đây.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EAE8ED] border border-[#EAE8ED] rounded-xl overflow-hidden">
                {filteredMessages.map((msg) => (
                  <div key={msg.id} className="p-4 sm:p-5 space-y-3 bg-[#FFFFFF]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span className="site-body font-bold text-[#111111]">{msg.name}</span>
                          <span className="site-sm text-[#8952E8] font-medium">
                            {msg.status === 'new' ? 'Mới' : 'Đã đọc'}
                          </span>
                          <span className="site-sm text-[#6E687B]">
                            · {formatReasonLabel(msg.reason)}
                          </span>
                        </div>
                        <p className="site-sm text-[#524F5A] tabular-nums">
                          {formatDateTime(msg.createdAtMs)}
                          {msg.email ? ` · ${msg.email}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleMessageStatus(msg)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#EAE8ED] hover:border-[#8952E8]/40 site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {msg.status === 'new' ? (
                            <>
                              <MailCheck className="w-4 h-4 text-[#8952E8]" />
                              <span>Đánh dấu đã đọc</span>
                            </>
                          ) : (
                            <>
                              <MailOpen className="w-4 h-4 text-[#524F5A]" />
                              <span>Chuyển về mới</span>
                            </>
                          )}
                        </button>
                        {confirmDeleteMsgId === msg.id ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteMessage(msg.id)}
                            className="min-h-[38px] px-3 rounded-lg bg-rose-600 text-[#FFFFFF] site-sm font-semibold cursor-pointer"
                          >
                            Xoá ngay
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMsgId(msg.id)}
                            aria-label="Xoá lời nhắn"
                            className="w-9 h-9 rounded-lg border border-[#EAE8ED] hover:border-rose-300 text-[#524F5A] hover:text-rose-600 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="site-body text-[#2A2635] leading-relaxed whitespace-pre-wrap">
                      {msg.message}
                    </p>
                    {msg.link && (
                      <a
                        href={msg.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block site-sm text-[#8952E8] hover:underline break-all"
                      >
                        Liên kết đính kèm: {msg.link}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: LEADERBOARD */}
        {activeTab === 'leaderboard' && (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-[#6E687B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={lbSearch}
                  onChange={(e) => setLbSearch(e.target.value)}
                  placeholder="Tìm người chơi..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                />
              </div>
              <button
                type="button"
                disabled={lbLoading}
                onClick={() => void loadLeaderboardForAdmin()}
                className="min-h-[42px] px-4 rounded-xl border border-[#EAE8ED] site-sm font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${lbLoading ? 'animate-spin' : ''}`} />
                <span>Làm mới</span>
              </button>
            </div>

            {editingLb && (
              <form
                onSubmit={handleSaveLeaderboardEdit}
                className="rounded-xl bg-[#F8F7F4] border border-[#8952E8]/35 p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <p className="site-body font-bold text-[#111111]">
                    Chỉnh sửa: {editingLb.displayName}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingLb(null)}
                    className="site-sm text-[#524F5A] hover:text-[#111111] cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="col-span-2">
                    <label className="block site-sm text-[#524F5A] mb-1">Tên hiển thị</label>
                    <input
                      type="text"
                      value={editingLb.displayName}
                      onChange={(e) =>
                        setEditingLb((p) => (p ? { ...p, displayName: e.target.value } : p))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block site-sm text-[#524F5A] mb-1">Điểm cao nhất</label>
                    <input
                      type="number"
                      min={0}
                      value={editingLb.bestScore}
                      onChange={(e) =>
                        setEditingLb((p) =>
                          p ? { ...p, bestScore: Math.max(0, Number(e.target.value) || 0) } : p
                        )
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm tabular-nums text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block site-sm text-[#524F5A] mb-1">Màu đại diện</label>
                    <select
                      value={editingLb.avatarPreset}
                      onChange={(e) =>
                        setEditingLb((p) =>
                          p ? { ...p, avatarPreset: e.target.value as AvatarPresetId } : p
                        )
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#FFFFFF] border border-[#EAE8ED] site-sm text-[#111111]"
                    >
                      {AVATAR_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[40px] px-5 rounded-lg bg-[#24104F] text-[#FFFFFF] site-sm font-semibold cursor-pointer"
                  >
                    Lưu chỉnh sửa
                  </button>
                </div>
              </form>
            )}

            {lbLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="site-skeleton h-12 rounded-xl" />
                ))}
              </div>
            ) : filteredLeaderboard.length === 0 ? (
              <p className="site-sm text-[#524F5A] py-8 text-center">
                Chưa có dữ liệu bảng xếp hạng phù hợp.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#EAE8ED] rounded-xl">
                <table className="w-full text-left border-collapse site-sm">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#EAE8ED] text-[#524F5A]">
                      <th className="py-3 px-4 font-semibold">#</th>
                      <th className="py-3 px-4 font-semibold">Người chơi</th>
                      <th className="py-3 px-4 font-semibold text-right">Điểm cao</th>
                      <th className="py-3 px-4 font-semibold text-right">Combo</th>
                      <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE8ED]">
                    {filteredLeaderboard.map((entry, idx) => (
                      <tr key={entry.uid} className="hover:bg-[#F8F7F4]/60">
                        <td className="py-3 px-4 tabular-nums font-semibold text-[#524F5A]">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#111111]">
                          {entry.displayName}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#24104F] font-semibold">
                          {entry.bestScore.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#524F5A]">
                          {entry.maxCombo}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setEditingLb(entry)}
                            className="text-[#8952E8] hover:underline font-medium cursor-pointer"
                          >
                            Sửa
                          </button>
                          {confirmDeleteLbUid === entry.uid ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleDeleteLeaderboardRow(entry.uid, entry.displayName)
                              }
                              className="text-rose-600 font-semibold hover:underline cursor-pointer"
                            >
                              Xác nhận xoá
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLbUid(entry.uid)}
                              className="text-[#524F5A] hover:text-rose-600 cursor-pointer"
                            >
                              Xoá
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: REVIEWS (3 Official Games) */}
        {activeTab === 'reviews' && (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#EAE8ED] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-[#6E687B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={reviewSearch}
                  onChange={(e) => setReviewSearch(e.target.value)}
                  placeholder="Tìm bình luận..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111]"
                />
              </div>
              <select
                value={reviewGameFilter}
                onChange={(e) => setReviewGameFilter(e.target.value)}
                aria-label="Lọc theo trò chơi"
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F8F7F4] border border-[#EAE8ED] site-sm text-[#111111] cursor-pointer"
              >
                <option value="all">Tất cả 2 game</option>
                {officialGames.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            {filteredReviews.length === 0 ? (
              <p className="site-sm text-[#524F5A] py-8 text-center">
                Chưa có bình luận nào phù hợp bộ lọc.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE8ED] border border-[#EAE8ED] rounded-xl overflow-hidden">
                {filteredReviews.map((review) => {
                  const gameTitle =
                    officialGames.find((g) => g.id === review.gameId)?.title ?? review.gameId;
                  return (
                    <div
                      key={review.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span className="site-body font-bold text-[#111111]">
                            {review.author}
                          </span>
                          <span className="site-sm text-[#8952E8] font-medium tabular-nums">
                            {review.rating}/5 sao
                          </span>
                          <span className="site-sm text-[#6E687B]">· {gameTitle}</span>
                        </div>
                        <p className="site-body text-[#2A2635]">{review.comment}</p>
                      </div>
                      {confirmDeleteReviewId === review.id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteReview(review.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-[#FFFFFF] site-sm font-semibold shrink-0 cursor-pointer"
                        >
                          Xác nhận xoá
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteReviewId(review.id)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#EAE8ED] hover:border-rose-300 text-[#524F5A] hover:text-rose-600 site-sm font-medium shrink-0 cursor-pointer"
                        >
                          Xoá
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bulletins' && (
          <AdminBulletinsTab adminHandle={DEVELOPER_HANDLE} />
        )}

        {activeTab === 'members' && (
          <AdminMembersTab
            adminHandle={DEVELOPER_HANDLE}
            leaderboardPlayers={lbEntries}
            onBadgesChanged={onBadgesChanged}
          />
        )}

        {activeTab === 'security' && (
          <AdminSecurityTab
            leaderboardPlayers={lbEntries}
            onRefreshLeaderboard={loadLeaderboardForAdmin}
          />
        )}
      </main>
    </div>
  );
};
