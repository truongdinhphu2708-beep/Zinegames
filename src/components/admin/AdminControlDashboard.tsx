import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Code2,
  Coins,
  Copy,
  Crown,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Gamepad2,
  HardDrive,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Monitor,
  Music,
  Palette,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  Upload,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import {
  ALL_GENRES,
  ALL_PLATFORMS,
  BannerFocalPosition,
  BannerFitMode,
  CatalogGame,
  GAME_CATALOG,
  GameGenre,
} from '../../data/gameCatalog';
import {
  AdminLogEntry,
  AvatarPresetId,
  CustomMediaAsset,
  GameStats,
  LeaderboardEntry,
  SitePortalConfig,
  UserAccountStatus,
  UserRole,
} from '../../types';
import {
  checkSystemHealth,
  createLeaderboardEntryAdmin,
  DEFAULT_SITE_CONFIG,
  deleteAdminLog,
  deleteCatalogGameFromFirestore,
  deleteGlobalCatalogReview,
  deleteLeaderboardEntryAdmin,
  fetchAdminLogs,
  GlobalCatalogReview,
  logAdminActivity,
  MediaAssetItem,
  REAL_MEDIA_LIBRARY,
  saveCatalogGameToFirestore,
  saveSiteConfig,
  SystemDiagnosticResult,
  updateLeaderboardEntryAdmin,
} from '../../utils/adminSync';
import { fetchLeaderboardTop } from '../../utils/firestoreSync';
import { computeGameHotScore } from '../../utils/gameStatsSync';
import {
  ADMIN_EMAILS,
  DEVELOPER_EMAIL,
  formatAtHandle,
  getHandleInitials,
  isWebAdmin,
  sanitizeMediaOrSafeUrl,
  sanitizeSlugId,
} from '../../utils/handleUtils';
import {
  CompressedImageResult,
  compressImageFileToDataUrl,
  deleteCustomMediaAsset,
  resolveMediaSrc,
  uploadCustomMediaAsset,
} from '../../utils/mediaLibrary';
import { playUiSound } from '../../utils/soundEffects';
import { DonateSupportSection, VIETNAM_BANK_BINS } from '../DonateSupportSection';

export type AdminDashboardSection =
  | 'overview'
  | 'users'
  | 'content'
  | 'pages'
  | 'media'
  | 'reviews'
  | 'categories'
  | 'analytics'
  | 'logs'
  | 'api'
  | 'appearance'
  | 'system'
  | 'rbac'
  | 'tools';

export interface AdminGoogleUserSummary {
  uid: string;
  email: string | null;
  emailVerified?: boolean;
  displayName: string | null;
  photoURL: string | null;
}

export interface DesktopWallpaperOption {
  id: string;
  label: string;
  url: string;
}

export const DESKTOP_WALLPAPERS: DesktopWallpaperOption[] = [
  {
    id: 'landmark81',
    label: 'Sài Gòn Landmark 81 Đêm',
    url: '/assets/aistudio/the-landmark-la-toa-nha-cao-nhat-viet-nam-va-ca-khu-vuc-dong-nam-a_66dced9a.jpg',
  },
  {
    id: 'saigon-fireworks',
    label: 'Pháo Hoa Giao Thừa',
    url: '/assets/backgrounds/vn_saigon_fireworks.jpg',
  },
  {
    id: 'hoian-lanterns',
    label: 'Hội An Hoa Đăng',
    url: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
  },
  {
    id: 'halong-bay',
    label: 'Vịnh Hạ Long',
    url: '/assets/backgrounds/vn_halong_bay.jpg',
  },
  {
    id: 'hoankiem',
    label: 'Hồ Gươm Hà Nội',
    url: '/assets/aistudio/Hoan_Kiem_10082026_6a5d41b0.jpg',
  },
];

interface AdminControlDashboardProps {
  googleUser: AdminGoogleUserSummary | null;
  siteConfig: SitePortalConfig;
  catalogGames: CatalogGame[];
  globalReviews: GlobalCatalogReview[];
  gameStatsById?: Record<string, GameStats>;
  customMediaAssets?: CustomMediaAsset[];
  adminCoins: number;
  adminTruckItems: number;
  adminBanhTrangItems: number;
  initialSection?: AdminDashboardSection;
  initialEditGameId?: string | null;
  wallpaperId?: string;
  onChangeWallpaper?: (id: string) => void;
  onClearInitialEditGame?: () => void;
  onSiteConfigUpdated: (next: SitePortalConfig) => void;
  onCatalogChanged: () => Promise<void>;
  onReviewsChanged: () => Promise<void>;
  onAdjustAdminWallet: (updates: {
    coins: number;
    truckItems: number;
    banhTrangItems: number;
  }) => void;
  onGoToPortal: () => void;
  onExitToDesktop?: () => void;
  onGoogleSignOut?: () => void;
  compactMode?: boolean;
}

const AVATAR_PRESETS: AvatarPresetId[] = ['crimson', 'amber', 'emerald', 'indigo', 'slate'];

const PRESET_ART_OPTIONS = [
  { label: 'Logo Zì Nè Studio', url: '/assets/aistudio/CM_20261205_144053_0000_299418b0.png' },
  { label: 'Sài Gòn pháo hoa', url: '/assets/backgrounds/vn_saigon_fireworks.jpg' },
  { label: 'Hội An hoa đăng', url: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg' },
  { label: 'Vịnh Hạ Long', url: '/assets/backgrounds/vn_halong_bay.jpg' },
  { label: 'Cầu Rồng Đà Nẵng', url: '/assets/backgrounds/vn_danang_dragon.jpg' },
  { label: 'Kinh thành Huế', url: '/assets/backgrounds/vn_hue_citadel.jpg' },
  { label: 'Chợ nổi Cái Răng', url: '/assets/backgrounds/vn_cairang_market.jpg' },
  { label: 'Mù Cang Chải', url: '/assets/backgrounds/vn_mucangchai_rice.jpg' },
  { label: 'Hồ Gươm Tháp Rùa', url: '/assets/aistudio/Hoan_Kiem_10082026_6a5d41b0.jpg' },
  {
    label: 'Landmark 81',
    url: '/assets/aistudio/the-landmark-la-toa-nha-cao-nhat-viet-nam-va-ca-khu-vuc-dong-nam-a_66dced9a.jpg',
  },
];

function buildEmptyNewGame(): CatalogGame {
  return {
    id: `game-${Date.now()}`,
    title: '',
    shortDescription: '',
    fullDescription: '',
    genre: 'Arcade',
    publisher: 'Zì Nè Studio',
    releaseDate: '2026-12-12',
    platforms: ['Web'],
    baseRating: 0,
    baseReviewCount: 0,
    popularity: 92,
    coverSrc: '/assets/backgrounds/vn_saigon_fireworks.jpg',
    iconSrc: '/assets/aistudio/CM_20261205_144053_0000_299418b0.png',
    trailerUrl: '',
    trailerPosterSrc: '',
    trailerAutoplayMuted: true,
    trailerLoop: true,
    bannerFit: 'cover',
    bannerPosition: 'center',
    bannerOverlayOpacity: 20,
    bannerBadgeText: '',
    bannerAccentColor: '#FBBF24',
    officialUrl: '/',
    officialStoreLabel: 'Chỉ chơi trên Web',
    gallerySrcs: ['/assets/backgrounds/vn_halong_bay.jpg'],
    defaultReviews: [],
    hidden: false,
    isCustom: true,
  };
}

function buildSparklinePath(values: number[], width = 92, height = 34): string {
  if (values.length < 2) return `M0,${height / 2} L${width},${height / 2}`;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const y = height - 4 - ((val - min) / span) * (height - 8);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function formatRelativeTimeVi(tsMs: number): string {
  const diff = Math.max(0, Date.now() - tsMs);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  return `${days} ngày trước`;
}

export const AdminControlDashboard: React.FC<AdminControlDashboardProps> = ({
  googleUser,
  siteConfig,
  catalogGames,
  globalReviews,
  gameStatsById = {},
  customMediaAssets = [],
  adminCoins,
  adminTruckItems,
  adminBanhTrangItems,
  initialSection = 'overview',
  initialEditGameId = null,
  wallpaperId = DESKTOP_WALLPAPERS[0].id,
  onChangeWallpaper,
  onClearInitialEditGame,
  onSiteConfigUpdated,
  onCatalogChanged,
  onReviewsChanged,
  onAdjustAdminWallet,
  onGoToPortal,
  onExitToDesktop,
  onGoogleSignOut,
  compactMode = false,
}) => {
  const isAuthorizedAdmin = isWebAdmin(googleUser?.email, googleUser?.emailVerified);
  const adminHandle = formatAtHandle(googleUser?.displayName || '@dsphu', googleUser?.email);

  const customMediaMap = useMemo(
    () => Object.fromEntries(customMediaAssets.map((a) => [a.id, a.dataUrl])),
    [customMediaAssets]
  );

  const [activeSection, setActiveSection] = useState<AdminDashboardSection>(initialSection);
  const [chartRange, setChartRange] = useState<'7d' | '30d' | '90d' | '1y'>('7d');
  const [globalSearch, setGlobalSearch] = useState('');
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showNotifPopover, setShowNotifPopover] = useState(false);

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Site config draft + wallet draft
  const [cfgDraft, setCfgDraft] = useState<SitePortalConfig>(siteConfig);
  const [walletDraft, setWalletDraft] = useState({
    coins: adminCoins,
    truckItems: adminTruckItems,
    banhTrangItems: adminBanhTrangItems,
  });

  // Games CRUD state
  const [gameSearch, setGameSearch] = useState('');
  const [editingGame, setEditingGame] = useState<CatalogGame | null>(null);
  const [isCreatingGame, setIsCreatingGame] = useState(false);
  const [galleryText, setGalleryText] = useState('');
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [previewEditingTrailer, setPreviewEditingTrailer] = useState(false);
  const [showGamePreSavePreview, setShowGamePreSavePreview] = useState(false);
  const [showPagesPreSavePreview, setShowPagesPreSavePreview] = useState(false);

  // Image Upload + Preview Before Save state
  type UploadTargetSlot =
    | 'media_only'
    | 'heroBanner'
    | 'adBanner'
    | 'logo'
    | 'gameCover'
    | 'gameIcon'
    | 'gamePoster'
    | 'gameGallery';
  const [pendingUpload, setPendingUpload] = useState<{
    target: UploadTargetSlot;
    compressed: CompressedImageResult;
    assetName: string;
    category: string;
  } | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);

  // Users / Leaderboard state
  const [usersList, setUsersList] = useState<LeaderboardEntry[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [editingUser, setEditingUser] = useState<LeaderboardEntry | null>(null);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserDraft, setNewUserDraft] = useState<{
    displayName: string;
    avatarPreset: AvatarPresetId;
    bestScore: number;
    maxCombo: number;
    gamesPlayed: number;
    totalStars: number;
    role: UserRole;
    accountStatus: UserAccountStatus;
  }>({
    displayName: '@nguoichoi_moi',
    avatarPreset: 'crimson',
    bestScore: 0,
    maxCombo: 0,
    gamesPlayed: 0,
    totalStars: 0,
    role: 'member',
    accountStatus: 'active',
  });
  const [userPage, setUserPage] = useState(1);

  // Media state
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video' | 'audio'>('all');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<MediaAssetItem | null>(null);

  // Reviews moderation state
  const [reviewGameFilter, setReviewGameFilter] = useState<string>('all');

  // Logs & Health state
  const [adminLogs, setAdminLogs] = useState<AdminLogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [healthResult, setHealthResult] = useState<SystemDiagnosticResult | null>(null);
  const [healthChecking, setHealthChecking] = useState(false);

  // Clock
  const [clockText, setClockText] = useState(() => {
    const d = new Date();
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setClockText(
        d.toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setCfgDraft(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    setWalletDraft({
      coins: adminCoins,
      truckItems: adminTruckItems,
      banhTrangItems: adminBanhTrangItems,
    });
  }, [adminCoins, adminTruckItems, adminBanhTrangItems]);

  useEffect(() => {
    if (!initialEditGameId) return;
    const target = catalogGames.find((g) => g.id === initialEditGameId);
    if (target) {
      setActiveSection('content');
      setEditingGame({ ...target });
      setIsCreatingGame(false);
      setGalleryText(target.gallerySrcs.join('\n'));
      onClearInitialEditGame?.();
    }
  }, [initialEditGameId, catalogGames, onClearInitialEditGame]);

  // Ctrl + K global search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
      if (e.key === 'Escape') {
        setShowCommandPalette(false);
        setShowNotifPopover(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const recordLog = useCallback(
    async (
      action: string,
      target: string,
      detail: string,
      severity: AdminLogEntry['severity'] = 'info'
    ) => {
      try {
        const entry = await logAdminActivity({
          actor: adminHandle,
          action,
          target,
          detail,
          severity,
        });
        setAdminLogs((prev) => [entry, ...prev].slice(0, 60));
      } catch {
        // Offline/cached fallback already persisted in logAdminActivity
      }
    },
    [adminHandle]
  );

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const list = await fetchLeaderboardTop(80);
      setUsersList(list);
    } catch {
      showToast('err', 'Không thể tải danh sách người dùng từ Firestore.');
    } finally {
      setUsersLoading(false);
    }
  }, [showToast]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const list = await fetchAdminLogs(60);
      setAdminLogs(list);
    } catch {
      // keep existing logs
    } finally {
      setLogsLoading(false);
    }
  }, []);

  const runHealthCheck = useCallback(async () => {
    setHealthChecking(true);
    try {
      const res = await checkSystemHealth();
      setHealthResult(res);
    } finally {
      setHealthChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    loadUsers();
    loadLogs();
    runHealthCheck();
  }, [isAuthorizedAdmin, loadUsers, loadLogs, runHealthCheck]);

  // Derived Real Analytics Metrics
  const visibleGamesCount = useMemo(
    () => catalogGames.filter((g) => !g.hidden).length,
    [catalogGames]
  );
  const totalGamesPlayed = useMemo(
    () => usersList.reduce((acc, u) => acc + u.gamesPlayed, 0),
    [usersList]
  );
  const totalStarsCollected = useMemo(
    () => usersList.reduce((acc, u) => acc + u.totalStars, 0),
    [usersList]
  );
  const totalReviewsCount = useMemo(() => globalReviews.length, [globalReviews.length]);
  const totalGameViews = useMemo(
    () => Object.values(gameStatsById).reduce((acc, s) => acc + (s?.views ?? 0), 0),
    [gameStatsById]
  );
  const totalGameLikes = useMemo(
    () => Object.values(gameStatsById).reduce((acc, s) => acc + (s?.likes ?? 0), 0),
    [gameStatsById]
  );
  const totalGamePlays = useMemo(
    () => Object.values(gameStatsById).reduce((acc, s) => acc + (s?.plays ?? 0), 0),
    [gameStatsById]
  );

  const reviewStatsByGame = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    globalReviews.forEach((r) => {
      if (!r.gameId) return;
      const prev = map.get(r.gameId) ?? { sum: 0, count: 0 };
      map.set(r.gameId, { sum: prev.sum + r.rating, count: prev.count + 1 });
    });
    return map;
  }, [globalReviews]);

  const topPopularGames = useMemo(
    () =>
      [...catalogGames]
        .sort((a, b) => {
          const diff =
            computeGameHotScore(gameStatsById[b.id]) -
            computeGameHotScore(gameStatsById[a.id]);
          if (diff !== 0) return diff;
          return b.popularity - a.popularity;
        })
        .slice(0, 5),
    [catalogGames, gameStatsById]
  );

  const artDropdownOptions = useMemo(() => {
    const customOpts = customMediaAssets.map((a) => ({
      label: `[Thư viện tải lên] ${a.name}`,
      url: `media://${a.id}`,
    }));
    return [...customOpts, ...PRESET_ART_OPTIONS];
  }, [customMediaAssets]);

  const allMediaItems = useMemo(() => {
    const map = new Map<string, MediaAssetItem>();
    customMediaAssets.forEach((a) => {
      const refUrl = `media://${a.id}`;
      map.set(refUrl, {
        id: `uploaded-${a.id}`,
        name: a.name,
        url: refUrl,
        type: 'image',
        category: `${a.category} (Đã tải lên)`,
      });
    });
    REAL_MEDIA_LIBRARY.forEach((m) => map.set(m.url, m));
    catalogGames.forEach((g) => {
      if (g.coverSrc && !map.has(g.coverSrc)) {
        map.set(g.coverSrc, {
          id: `game-cover-${g.id}`,
          name: `Ảnh bìa: ${g.title}`,
          url: g.coverSrc,
          type: 'image',
          category: 'Ảnh Game',
        });
      }
      if (g.trailerUrl && !map.has(g.trailerUrl)) {
        map.set(g.trailerUrl, {
          id: `game-trailer-${g.id}`,
          name: `Trailer: ${g.title}`,
          url: g.trailerUrl,
          type: 'video',
          category: 'Trailer Video',
        });
      }
    });
    return Array.from(map.values());
  }, [catalogGames, customMediaAssets]);

  const filteredMedia = useMemo(
    () =>
      mediaFilter === 'all'
        ? allMediaItems
        : allMediaItems.filter((m) => m.type === mediaFilter),
    [allMediaItems, mediaFilter]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userRoleFilter !== 'all' && (u.role ?? 'member') !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.role ?? 'member').toLowerCase().includes(q)
      );
    });
  }, [usersList, userSearch, userRoleFilter]);

  const pageSize = 6;
  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const pagedUsers = useMemo(() => {
    const safePage = Math.min(userPage, totalUserPages);
    const start = (safePage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, userPage, totalUserPages]);

  const filteredGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    if (!q) return catalogGames;
    return catalogGames.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.publisher.toLowerCase().includes(q)
    );
  }, [catalogGames, gameSearch]);

  const filteredReviews = useMemo(() => {
    if (reviewGameFilter === 'all') return globalReviews;
    return globalReviews.filter((r) => r.gameId === reviewGameFilter);
  }, [globalReviews, reviewGameFilter]);

  const chartSeries = useMemo(() => {
    const pointsCount = chartRange === '7d' ? 7 : chartRange === '30d' ? 8 : chartRange === '90d' ? 9 : 12;
    const labels =
      chartRange === '7d'
        ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
        : chartRange === '30d'
        ? ['Đ1', 'Đ2', 'Đ3', 'Đ4', 'Đ5', 'Đ6', 'Đ7', 'Hiện tại']
        : chartRange === '90d'
        ? ['Đ1', 'Đ2', 'Đ3', 'Đ4', 'Đ5', 'Đ6', 'Đ7', 'Đ8', 'Hiện tại']
        : ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];

    const rangeMs =
      chartRange === '7d'
        ? 7 * 86400000
        : chartRange === '30d'
        ? 30 * 86400000
        : chartRange === '90d'
        ? 90 * 86400000
        : 365 * 86400000;
    const nowMs = Date.now();
    const startMs = nowMs - rangeMs;
    const bucketMs = rangeMs / pointsCount;

    const activityCounts = new Array<number>(pointsCount).fill(0);
    const activeActorsPerBucket = Array.from({ length: pointsCount }, () => new Set<string>());

    globalReviews.forEach((rev) => {
      if (rev.createdAt >= startMs && rev.createdAt <= nowMs) {
        const idx = Math.min(
          pointsCount - 1,
          Math.max(0, Math.floor((rev.createdAt - startMs) / bucketMs))
        );
        activityCounts[idx] += 1;
        activeActorsPerBucket[idx].add(rev.ownerId || rev.author);
      }
    });

    adminLogs.forEach((log) => {
      if (log.createdAtMs >= startMs && log.createdAtMs <= nowMs) {
        const idx = Math.min(
          pointsCount - 1,
          Math.max(0, Math.floor((log.createdAtMs - startMs) / bucketMs))
        );
        activityCounts[idx] += 1;
        activeActorsPerBucket[idx].add(log.actor);
      }
    });

    const visits = activityCounts;
    const actives = activeActorsPerBucket.map((set, idx) =>
      idx === pointsCount - 1
        ? Math.max(set.size, usersList.filter((u) => u.accountStatus !== 'locked').length)
        : set.size
    );
    return { labels, visits, actives };
  }, [chartRange, globalReviews, adminLogs, usersList]);

  // Handlers
  const handleSaveSiteConfig = async (
    e?: React.FormEvent,
    overrideCfg?: SitePortalConfig,
    logActionLabel = 'Cập nhật cấu hình website'
  ) => {
    if (e) e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const target = overrideCfg ?? cfgDraft;
      const saved = await saveSiteConfig(target, adminHandle);
      onSiteConfigUpdated(saved);
      await onCatalogChanged();
      await recordLog(
        logActionLabel,
        saved.siteName,
        `Giao diện mặc định: ${saved.defaultTheme}, Game nổi bật: ${saved.featuredGameIds.length}`,
        'success'
      );
      playUiSound('remember');
      showToast('ok', 'Đã lưu và đồng bộ cấu hình website lên Firestore.');
    } catch {
      showToast('err', 'Lỗi khi lưu cấu hình website.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    onAdjustAdminWallet(walletDraft);
    recordLog(
      'Điều chỉnh kho đồ Admin',
      adminHandle,
      `Xu: ${walletDraft.coins}, Xe tải: ${walletDraft.truckItems}, Bánh tráng: ${walletDraft.banhTrangItems}`,
      'info'
    );
    playUiSound('remember');
    showToast('ok', 'Đã cập nhật Xu & vật phẩm của tài khoản Quản trị.');
  };

  const handleSelectImageFileForPreview = async (
    file: File | undefined,
    target: UploadTargetSlot,
    category: string
  ) => {
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimension: target === 'gameIcon' || target === 'logo' ? 512 : 1280,
      });
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'Ảnh tải lên';
      playUiSound('tap');
      setPendingUpload({
        target,
        compressed,
        assetName: baseName.slice(0, 100),
        category,
      });
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không thể xử lý ảnh đã chọn.');
    }
  };

  const handleConfirmPendingUpload = async () => {
    if (!pendingUpload || uploadBusy) return;
    setUploadBusy(true);
    try {
      const asset = await uploadCustomMediaAsset({
        name: pendingUpload.assetName,
        category: pendingUpload.category,
        compressed: pendingUpload.compressed,
        adminHandle,
      });
      const mediaRef = `media://${asset.id}`;
      if (pendingUpload.target === 'heroBanner') {
        setCfgDraft((p) => ({ ...p, heroBannerUrl: mediaRef }));
      } else if (pendingUpload.target === 'adBanner') {
        setCfgDraft((p) => ({ ...p, adBannerImageUrl: mediaRef }));
      } else if (pendingUpload.target === 'logo') {
        setCfgDraft((p) => ({ ...p, logoUrl: mediaRef }));
      } else if (pendingUpload.target === 'gameCover') {
        setEditingGame((p) => (p ? { ...p, coverSrc: mediaRef } : p));
      } else if (pendingUpload.target === 'gameIcon') {
        setEditingGame((p) => (p ? { ...p, iconSrc: mediaRef } : p));
      } else if (pendingUpload.target === 'gamePoster') {
        setEditingGame((p) => (p ? { ...p, trailerPosterSrc: mediaRef } : p));
      } else if (pendingUpload.target === 'gameGallery') {
        setGalleryText((prev) => {
          const list = prev
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          if (list.length >= 10) return prev;
          return [...list, mediaRef].join('\n');
        });
      }
      await recordLog(
        'Tải ảnh lên Thư viện Media',
        asset.name,
        `${asset.width}x${asset.height} · ${(asset.sizeBytes / 1024).toFixed(1)} KB`,
        'success'
      );
      setPendingUpload(null);
      playUiSound('remember');
      showToast('ok', 'Đã lưu ảnh vào Thư viện Media và áp dụng vào ô xem trước.');
    } catch {
      showToast('err', 'Không thể tải ảnh lên Firestore. Kiểm tra quyền Admin.');
    } finally {
      setUploadBusy(false);
    }
  };

  const commitSaveGame = async () => {
    if (!editingGame || busy) return;
    setBusy(true);
    try {
      const parsedGallery = galleryText
        .split('\n')
        .map((line) => sanitizeMediaOrSafeUrl(line.trim(), ''))
        .filter(Boolean)
        .slice(0, 10);

      const finalId = isCreatingGame ? sanitizeSlugId(editingGame.title || editingGame.id) : editingGame.id;
      await saveCatalogGameToFirestore(
        {
          ...editingGame,
          id: finalId,
          gallerySrcs: parsedGallery.length > 0 ? parsedGallery : [editingGame.coverSrc],
        },
        adminHandle
      );
      await onCatalogChanged();
      await recordLog(
        isCreatingGame ? 'Thêm trò chơi mới' : 'Chỉnh sửa trò chơi',
        editingGame.title || finalId,
        `Thể loại: ${editingGame.genre} · Banner: ${editingGame.bannerFit ?? 'cover'}`,
        'success'
      );
      setShowGamePreSavePreview(false);
      setEditingGame(null);
      setIsCreatingGame(false);
      setPreviewEditingTrailer(false);
      playUiSound('remember');
      showToast('ok', 'Đã lưu thông tin trò chơi lên hệ thống.');
    } catch {
      showToast('err', 'Không thể lưu trò chơi. Kiểm tra đường dẫn URL hoặc media hợp lệ.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame || busy) return;
    await commitSaveGame();
  };

  const handleToggleGameHidden = async (game: CatalogGame) => {
    if (busy) return;
    setBusy(true);
    try {
      const nextHidden = !game.hidden;
      await saveCatalogGameToFirestore({ ...game, hidden: nextHidden }, adminHandle);
      await onCatalogChanged();
      await recordLog(
        nextHidden ? 'Ẩn trò chơi' : 'Hiển thị trò chơi',
        game.title,
        nextHidden ? 'Đã ẩn khỏi trang chủ' : 'Đã bật hiển thị công khai',
        'warning'
      );
      playUiSound('tap');
      showToast('ok', nextHidden ? `Đã ẩn "${game.title}".` : `Đã hiển thị "${game.title}".`);
    } catch {
      showToast('err', 'Không thể cập nhật trạng thái hiển thị game.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOrRestoreGame = async (game: CatalogGame) => {
    if (busy) return;
    setBusy(true);
    const isBuiltIn = GAME_CATALOG.some((g) => g.id === game.id);
    try {
      await deleteCatalogGameFromFirestore(game.id);
      await onCatalogChanged();
      await recordLog(
        isBuiltIn ? 'Khôi phục game mặc định' : 'Xóa trò chơi tùy chỉnh',
        game.title,
        `ID: ${game.id}`,
        'warning'
      );
      playUiSound('forget');
      showToast(
        'ok',
        isBuiltIn ? `Đã khôi phục "${game.title}" về dữ liệu gốc.` : `Đã xóa "${game.title}".`
      );
    } catch {
      showToast('err', 'Không thể xóa/khôi phục trò chơi lúc này.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || busy) return;
    setBusy(true);
    try {
      await updateLeaderboardEntryAdmin(editingUser.uid, {
        displayName: editingUser.displayName,
        avatarPreset: editingUser.avatarPreset,
        bestScore: editingUser.bestScore,
        maxCombo: editingUser.maxCombo,
        gamesPlayed: editingUser.gamesPlayed,
        totalStars: editingUser.totalStars,
        role: editingUser.role ?? 'member',
        accountStatus: editingUser.accountStatus ?? 'active',
      });
      await loadUsers();
      await recordLog(
        'Cập nhật tài khoản người dùng',
        editingUser.displayName,
        `Vai trò: ${editingUser.role ?? 'member'} · Trạng thái: ${editingUser.accountStatus ?? 'active'}`,
        'success'
      );
      setEditingUser(null);
      playUiSound('remember');
      showToast('ok', 'Đã lưu thông tin & phân quyền người dùng.');
    } catch {
      showToast('err', 'Không thể cập nhật người dùng lúc này.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await createLeaderboardEntryAdmin(newUserDraft);
      await loadUsers();
      await recordLog(
        'Tạo hồ sơ người dùng mới',
        newUserDraft.displayName,
        `Vai trò: ${newUserDraft.role}`,
        'success'
      );
      setIsAddingUser(false);
      setNewUserDraft({
        displayName: '@nguoichoi_moi',
        avatarPreset: 'crimson',
        bestScore: 0,
        maxCombo: 0,
        gamesPlayed: 0,
        totalStars: 0,
        role: 'member',
        accountStatus: 'active',
      });
      playUiSound('remember');
      showToast('ok', 'Đã thêm người dùng mới vào bảng dữ liệu.');
    } catch {
      showToast('err', 'Không thể tạo người dùng mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleUserLock = async (userRow: LeaderboardEntry) => {
    if (busy) return;
    setBusy(true);
    const nextStatus: UserAccountStatus =
      userRow.accountStatus === 'locked' ? 'active' : 'locked';
    try {
      await updateLeaderboardEntryAdmin(userRow.uid, {
        displayName: userRow.displayName,
        avatarPreset: userRow.avatarPreset,
        bestScore: userRow.bestScore,
        maxCombo: userRow.maxCombo,
        gamesPlayed: userRow.gamesPlayed,
        totalStars: userRow.totalStars,
        role: userRow.role ?? 'member',
        accountStatus: nextStatus,
      });
      await loadUsers();
      await recordLog(
        nextStatus === 'locked' ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
        userRow.displayName,
        `UID: ${userRow.uid}`,
        nextStatus === 'locked' ? 'warning' : 'success'
      );
      playUiSound('tap');
      showToast(
        'ok',
        nextStatus === 'locked'
          ? `Đã khóa tài khoản ${userRow.displayName}.`
          : `Đã mở khóa ${userRow.displayName}.`
      );
    } catch {
      showToast('err', 'Không thể thay đổi trạng thái khóa tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async (userRow: LeaderboardEntry) => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteLeaderboardEntryAdmin(userRow.uid);
      await loadUsers();
      await recordLog('Xóa người dùng', userRow.displayName, `UID: ${userRow.uid}`, 'warning');
      playUiSound('forget');
      showToast('ok', `Đã xóa hồ sơ ${userRow.displayName}.`);
    } catch {
      showToast('err', 'Không thể xóa người dùng.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteReview = async (rev: GlobalCatalogReview) => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteGlobalCatalogReview(rev.id);
      await onReviewsChanged();
      await recordLog('Xóa bình luận', rev.author, rev.comment.slice(0, 80), 'warning');
      playUiSound('forget');
      showToast('ok', 'Đã xóa bình luận khỏi hệ thống.');
    } catch {
      showToast('err', 'Không thể xóa bình luận.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyMediaUrl = (url: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedUrl(url);
    playUiSound('tap');
    window.setTimeout(() => setCopiedUrl((c) => (c === url ? null : c)), 1800);
  };

  const handleExportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      exportedBy: adminHandle,
      siteConfig,
      stats: {
        usersCount: usersList.length,
        gamesCount: catalogGames.length,
        visibleGamesCount,
        totalGamesPlayed,
        totalReviewsCount,
      },
      games: catalogGames.map((g) => ({
        id: g.id,
        title: g.title,
        genre: g.genre,
        popularity: g.popularity,
        baseRating: g.baseRating,
        hidden: Boolean(g.hidden),
      })),
      users: usersList,
      recentReviews: globalReviews.slice(0, 50),
      logs: adminLogs.slice(0, 50),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zinegames-admin-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    recordLog('Xuất báo cáo JSON', 'Hệ thống Zì Nè', 'Tải xuống toàn bộ dữ liệu quản trị', 'info');
    showToast('ok', 'Đã xuất file báo cáo JSON thành công.');
  };

  const navItems: {
    id: AdminDashboardSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
  }[] = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'users', label: 'Quản lý người dùng', icon: Users, badge: String(usersList.length) },
    { id: 'content', label: 'Quản lý nội dung', icon: FileText, badge: String(catalogGames.length) },
    { id: 'pages', label: 'Quản lý trang', icon: Layers },
    { id: 'media', label: 'Thư viện Media', icon: ImageIcon, badge: String(allMediaItems.length) },
    { id: 'reviews', label: 'Bình luận & Đánh giá', icon: MessageSquare, badge: String(globalReviews.length) },
    { id: 'categories', label: 'Quản lý danh mục', icon: FolderKanban },
    { id: 'analytics', label: 'Thống kê & Báo cáo', icon: BarChart3 },
    { id: 'logs', label: 'Nhật ký hoạt động', icon: Activity },
    { id: 'api', label: 'Quản lý API', icon: Code2 },
    { id: 'appearance', label: 'Cài đặt giao diện', icon: Palette },
    { id: 'system', label: 'Cài đặt hệ thống', icon: Settings },
    { id: 'rbac', label: 'Phân quyền', icon: Shield },
    { id: 'tools', label: 'Công cụ & Tiện ích', icon: Wrench },
  ];

  // Command Search Results (must run before early return to keep hook order invariant)
  const commandMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const sectionMatches = navItems
      .filter((n) => !q || n.label.toLowerCase().includes(q))
      .map((n) => ({
        key: `nav-${n.id}`,
        title: n.label,
        sub: 'Chức năng quản trị',
        onPick: () => {
          setActiveSection(n.id);
          setShowCommandPalette(false);
        },
      }));
    const gameMatches = q
      ? catalogGames
          .filter((g) => g.title.toLowerCase().includes(q))
          .slice(0, 4)
          .map((g) => ({
            key: `game-${g.id}`,
            title: g.title,
            sub: `Chỉnh sửa game · ${g.genre}`,
            onPick: () => {
              setActiveSection('content');
              setEditingGame({ ...g });
              setIsCreatingGame(false);
              setGalleryText(g.gallerySrcs.join('\n'));
              setShowCommandPalette(false);
            },
          }))
      : [];
    const userMatches = q
      ? usersList
          .filter((u) => u.displayName.toLowerCase().includes(q))
          .slice(0, 4)
          .map((u) => ({
            key: `usr-${u.uid}`,
            title: u.displayName,
            sub: `Người dùng · ${u.bestScore} điểm`,
            onPick: () => {
              setActiveSection('users');
              setEditingUser(u);
              setShowCommandPalette(false);
            },
          }))
      : [];
    return [...gameMatches, ...userMatches, ...sectionMatches].slice(0, 10);
  }, [globalSearch, catalogGames, usersList]);

  // Strict RBAC Lock View
  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-[420px] rounded-2xl bg-[#110C22] border border-rose-500/30 p-8 flex flex-col items-center justify-center text-center space-y-4 text-white">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center">
          <ShieldAlert className="w-8 h-8 text-rose-400" />
        </div>
        <h2 className="font-display text-xl font-black">Từ chối truy cập Quản trị viên</h2>
        <p className="text-sm text-slate-300 max-w-md">
          Khu vực <strong>ADMIN CONTROL</strong> chỉ dành riêng cho tài khoản Quản trị viên đã xác thực ({ADMIN_EMAILS.join(', ')}).
        </p>
        <button
          type="button"
          onClick={onGoToPortal}
          className="min-h-[42px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold cursor-pointer"
        >
          Quay về Trang Chủ
        </button>
      </div>
    );
  }


  // SVG Chart Path helper
  const renderAreaChart = () => {
    const w = 640;
    const h = 188;
    const padX = 36;
    const padY = 18;
    const { labels, visits, actives } = chartSeries;
    const maxVal = Math.max(20, ...visits, ...actives) * 1.15;

    const toCoords = (vals: number[]) =>
      vals.map((val, idx) => {
        const x = padX + (idx / Math.max(1, vals.length - 1)) * (w - padX * 1.4);
        const y = h - padY - (val / maxVal) * (h - padY * 2);
        return { x, y, val };
      });

    const vPts = toCoords(visits);
    const aPts = toCoords(actives);
    const makeLine = (pts: { x: number; y: number }[]) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const makeArea = (pts: { x: number; y: number }[]) =>
      `${makeLine(pts)} L${pts[pts.length - 1].x.toFixed(1)},${h - padY} L${pts[0].x.toFixed(1)},${h - padY} Z`;

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-48 overflow-visible">
        <defs>
          <linearGradient id="adminPurpleFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="adminBlueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = h - padY - ratio * (h - padY * 2);
          const labelVal = Math.round(maxVal * ratio);
          return (
            <g key={idx}>
              <line
                x1={padX}
                y1={y}
                x2={w - 14}
                y2={y}
                stroke="rgba(255,255,255,0.07)"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        <path d={makeArea(vPts)} fill="url(#adminPurpleFill)" />
        <path d={makeArea(aPts)} fill="url(#adminBlueFill)" />
        <path d={makeLine(vPts)} fill="none" stroke="#A78BFA" strokeWidth="2.5" />
        <path d={makeLine(aPts)} fill="none" stroke="#60A5FA" strokeWidth="2.5" />

        {vPts.map((p, i) => (
          <g key={`vp-${i}`}>
            <circle cx={p.x} cy={p.y} r="4" fill="#C4B5FD" stroke="#17112B" strokeWidth="2" />
            <text
              x={p.x}
              y={h - 2}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-semibold"
            >
              {labels[i]}
            </text>
          </g>
        ))}
        {aPts.map((p, i) => (
          <circle
            key={`ap-${i}`}
            cx={p.x}
            cy={p.y}
            r="3.5"
            fill="#93C5FD"
            stroke="#17112B"
            strokeWidth="2"
          />
        ))}
      </svg>
    );
  };

  return (
    <div
      className={`flex flex-col lg:flex-row bg-[#0D091A] text-slate-100 select-none overflow-hidden ${
        compactMode ? 'h-full' : 'min-h-screen'
      }`}
    >
      {/* LEFT NAVIGATION SIDEBAR */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#120D24] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between">
        <div className="p-3.5 space-y-3 overflow-y-auto max-h-[38vh] lg:max-h-none">
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#4C1D95] flex items-center justify-center shadow-lg shadow-violet-900/40 shrink-0">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-black tracking-wide text-white truncate">
                ADMIN CONTROL
              </p>
              <p className="text-[11px] text-violet-300/75 truncate">Quản trị hệ thống web</p>
            </div>
          </div>

          {/* Nav Menu */}
          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1" aria-label="Menu Admin Control">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    setActiveSection(item.id);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#6D28D9] to-[#5B21B6] text-white shadow-md shadow-violet-950/50'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 opacity-90" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                playUiSound('tap');
                if (onExitToDesktop) {
                  onExitToDesktop();
                } else if (onGoogleSignOut) {
                  onGoogleSignOut();
                } else {
                  onGoToPortal();
                }
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{onExitToDesktop ? 'Thu về Desktop' : 'Đăng xuất'}</span>
            </button>
          </nav>
        </div>

        {/* Bottom System Health Pill */}
        <div className="hidden lg:block p-3 border-t border-white/10">
          <div className="rounded-xl bg-[#181230] border border-emerald-500/25 px-3 py-2.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Hệ thống hoạt động tốt</span>
            </div>
            <p className="text-[10px] font-mono text-slate-400 tabular-nums">
              Thời gian: {clockText}
            </p>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-gradient-to-b from-[#110D22] via-[#0D091A] to-[#0A0715]">
        {/* TOP HEADER BAR */}
        <header className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#130E26]/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={globalSearch}
              onFocus={() => setShowCommandPalette(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setShowCommandPalette(true);
              }}
              placeholder="Tìm kiếm chức năng, người dùng, nội dung... (Ctrl + K)"
              className="w-full min-h-[38px] pl-10 pr-4 rounded-xl bg-[#1B1434] border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            {showCommandPalette && (
              <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl bg-[#191230] border border-violet-400/30 shadow-2xl p-2 space-y-1 max-h-72 overflow-y-auto">
                <div className="flex items-center justify-between px-2 py-1 text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Điều hướng nhanh</span>
                  <button
                    type="button"
                    onClick={() => setShowCommandPalette(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    Đóng (Esc)
                  </button>
                </div>
                {commandMatches.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={m.onPick}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-violet-600/25 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-bold text-white truncate">{m.title}</span>
                    <span className="text-[11px] text-violet-300/80 shrink-0">{m.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {onExitToDesktop && (
              <button
                type="button"
                onClick={onExitToDesktop}
                className="min-h-[36px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Monitor className="w-3.5 h-3.5 text-violet-300" />
                <span className="hidden sm:inline">Desktop OS</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToPortal}
              className="min-h-[36px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifPopover((v) => !v)}
                aria-label="Thông báo hệ thống"
                className="relative w-9 h-9 rounded-xl bg-[#1B1434] border border-white/10 hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-4 h-4 text-slate-200" />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                  {Math.min(9, Math.max(1, adminLogs.length))}
                </span>
              </button>
              {showNotifPopover && (
                <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl bg-[#191230] border border-white/15 shadow-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>Thông báo & Hoạt động</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifPopover(false)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {adminLogs.length === 0 ? (
                      <p className="text-xs text-slate-400 py-2">
                        Hệ thống ổn định. Mọi thao tác quản trị mới sẽ xuất hiện tại đây.
                      </p>
                    ) : (
                      adminLogs.slice(0, 6).map((l) => (
                        <div
                          key={l.id}
                          className="rounded-xl bg-white/5 p-2 text-[11px] space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-white">
                            <span className="truncate">{l.action}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatRelativeTimeVi(l.createdAtMs)}
                            </span>
                          </div>
                          <p className="text-slate-300 truncate">{l.target}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-white/10">
              {googleUser?.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={adminHandle}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-violet-400/50"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center text-xs font-bold">
                  {getHandleInitials(adminHandle)}
                </div>
              )}
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-bold text-white">{adminHandle}</p>
                <p className="text-[10px] text-violet-300/80">Quản trị viên</p>
              </div>
            </div>
          </div>
        </header>

        {/* NOTICE TOAST */}
        {notice && (
          <div
            className={`mx-4 sm:mx-6 mt-3 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
              notice.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {notice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              {notice.text}
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* SCROLLABLE SECTION CONTENT */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* 1. OVERVIEW DASHBOARD */}
          {activeSection === 'overview' && (
            <div className="space-y-5">
              {/* Header row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-violet-400" />
                    <span>Tổng quan hệ thống</span>
                  </h1>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Thống kê trực tiếp từ Firestore và tình trạng hoạt động của {siteConfig.siteName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      loadUsers();
                      loadLogs();
                      runHealthCheck();
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#1A1332] border border-white/10 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${healthChecking ? 'animate-spin' : ''}`} />
                    <span>Đồng bộ trực tiếp</span>
                  </button>
                </div>
              </div>

              {/* 4 KPI Cards with 100% Real Data */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {[
                  {
                    label: 'Tổng người chơi',
                    value: usersList.length.toLocaleString('vi-VN'),
                    delta: `${usersList.filter((u) => u.accountStatus !== 'locked').length} hoạt động`,
                    icon: Users,
                    color: 'text-sky-400 bg-sky-500/15',
                    stroke: '#38BDF8',
                    spark: chartSeries.actives.slice(-6),
                  },
                  {
                    label: 'Tổng trò chơi & Nội dung',
                    value: catalogGames.length.toLocaleString('vi-VN'),
                    delta: `${visibleGamesCount} công khai`,
                    icon: Gamepad2,
                    color: 'text-emerald-400 bg-emerald-500/15',
                    stroke: '#34D399',
                    spark: [
                      visibleGamesCount,
                      visibleGamesCount,
                      catalogGames.length,
                      catalogGames.length,
                    ],
                  },
                  {
                    label: 'Lượt truy cập, Thích & Chơi',
                    value: (totalGameViews + totalGameLikes + totalGamePlays).toLocaleString('vi-VN'),
                    delta: `${totalGameViews} xem · ${totalGameLikes} thích · ${totalGamePlays} chơi`,
                    icon: Eye,
                    color: 'text-amber-400 bg-amber-500/15',
                    stroke: '#FBBF24',
                    spark: [
                      0,
                      totalGameViews,
                      totalGameViews + totalGameLikes,
                      totalGameViews + totalGameLikes + totalGamePlays,
                    ],
                  },
                  {
                    label: 'Kho Xu Admin & Sao',
                    value: `${adminCoins.toLocaleString('vi-VN')} Xu`,
                    delta: `${totalStarsCollected.toLocaleString('vi-VN')} sao toàn server`,
                    icon: Coins,
                    color: 'text-violet-400 bg-violet-500/15',
                    stroke: '#A78BFA',
                    spark: [
                      0,
                      totalGamesPlayed,
                      totalStarsCollected,
                      totalReviewsCount,
                    ],
                  },
                ].map((kpi, idx) => {
                  const KpiIcon = kpi.icon;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#16102B] border border-white/10 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${kpi.color}`}>
                            <KpiIcon className="w-4 h-4" />
                          </span>
                          <span className="text-xs text-slate-300 font-medium truncate">
                            {kpi.label}
                          </span>
                        </div>
                        <p className="font-display text-xl sm:text-2xl font-black text-white tabular-nums truncate">
                          {kpi.value}
                        </p>
                        <p className="text-[11px] font-semibold text-emerald-400 truncate">
                          ↑ {kpi.delta}
                        </p>
                      </div>
                      <svg viewBox="0 0 92 34" className="w-20 h-9 shrink-0">
                        <path
                          d={buildSparklinePath(kpi.spark)}
                          fill="none"
                          stroke={kpi.stroke}
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  );
                })}
              </div>

              {/* Middle Row: Area Chart + Recent Activity */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-8 rounded-2xl bg-[#16102B] border border-white/10 p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-white">
                        Biểu đồ hoạt động & tương tác
                      </h2>
                      <div className="flex items-center gap-4 text-[11px] text-slate-300 mt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-violet-400" />
                          Tổng tương tác
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                          Người chơi hoạt động
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D091A] border border-white/10">
                      {(
                        [
                          { id: '7d', label: '7 ngày' },
                          { id: '30d', label: '30 ngày' },
                          { id: '90d', label: '90 ngày' },
                          { id: '1y', label: '1 năm' },
                        ] as const
                      ).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setChartRange(r.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            chartRange === r.id
                              ? 'bg-violet-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {renderAreaChart()}
                </div>

                {/* Recent Activity Feed */}
                <div className="xl:col-span-4 rounded-2xl bg-[#16102B] border border-white/10 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm sm:text-base font-bold text-white">
                      Hoạt động gần đây
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('logs')}
                      className="text-xs font-bold text-violet-400 hover:text-violet-300 cursor-pointer"
                    >
                      Xem tất cả →
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {adminLogs.length === 0 ? (
                      <div className="rounded-xl bg-white/5 p-4 text-xs text-slate-300 space-y-1">
                        <p className="font-semibold text-white">Sẵn sàng ghi nhận hoạt động</p>
                        <p className="text-slate-400">
                          Mỗi thao tác chỉnh sửa game, người dùng, bình luận hoặc cài đặt sẽ được lưu vào nhật ký quản trị.
                        </p>
                      </div>
                    ) : (
                      adminLogs.slice(0, 5).map((log) => (
                        <div
                          key={log.id}
                          className="flex items-start justify-between gap-2.5 text-xs border-b border-white/5 pb-2 last:border-b-0"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                log.severity === 'success'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : log.severity === 'warning'
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : log.severity === 'error'
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : 'bg-violet-500/20 text-violet-300'
                              }`}
                            >
                              <Activity className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-white truncate">{log.action}</p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {log.target} {log.detail ? `· ${log.detail}` : ''}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatRelativeTimeVi(log.createdAtMs)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom 3 Panels: Top Content, Latest Users, System Status */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Top Popular Content */}
                <div className="lg:col-span-4 rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white">
                      Top nội dung phổ biến
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSection('content')}
                      className="text-xs font-bold text-violet-400 hover:underline cursor-pointer"
                    >
                      Xem thêm →
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {topPopularGames.map((g, i) => {
                      const stat = reviewStatsByGame.get(g.id);
                      const gStats = gameStatsById[g.id];
                      const realAvg = stat && stat.count > 0 ? (stat.sum / stat.count).toFixed(1) : null;
                      return (
                        <div
                          key={g.id}
                          onClick={() => {
                            setActiveSection('content');
                            setEditingGame({ ...g });
                            setIsCreatingGame(false);
                            setPreviewEditingTrailer(false);
                            setGalleryText(g.gallerySrcs.join('\n'));
                          }}
                          className="flex items-center justify-between gap-2.5 p-1.5 rounded-xl hover:bg-white/5 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-5 text-xs font-mono font-bold text-slate-400">
                              {i + 1}
                            </span>
                            <img
                              src={resolveMediaSrc(g.coverSrc, customMediaMap)}
                              alt={g.title}
                              className="w-10 h-7 rounded-lg object-cover shrink-0 border border-white/10"
                            />
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-white truncate block">
                                {g.title}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 block">
                                👁 {gStats?.views ?? 0} · ❤ {gStats?.likes ?? 0} · 🎮 {gStats?.plays ?? 0}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                            {realAvg ? `★ ${realAvg} (${stat?.count})` : 'Chưa có ★'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Latest Users */}
                <div className="lg:col-span-4 rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white">
                      Người dùng mới nhất
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSection('users')}
                      className="text-xs font-bold text-violet-400 hover:underline cursor-pointer"
                    >
                      Xem tất cả →
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {usersList.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        Chưa có dữ liệu người chơi trên bảng xếp hạng.
                      </p>
                    ) : (
                      usersList.slice(0, 5).map((u) => (
                        <div
                          key={u.uid}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-violet-600/30 border border-violet-400/30 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {getHandleInitials(u.displayName)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate">{u.displayName}</p>
                              <p className="text-[10px] text-slate-400 font-mono">
                                {u.bestScore.toLocaleString('vi-VN')} điểm · {u.gamesPlayed} ván
                              </p>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              u.accountStatus === 'locked'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {u.accountStatus === 'locked' ? 'Đã khóa' : 'Hoạt động'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* System Health */}
                <div className="lg:col-span-4 rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Trạng thái hệ thống</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                      {healthResult?.online === false ? 'Offline' : 'Hoạt động'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    {[
                      {
                        label: 'Ứng dụng Web Portal',
                        status: 'Online',
                        metric: 'Vite SPA',
                      },
                      {
                        label: 'Cơ sở dữ liệu Firestore',
                        status: healthResult?.siteConfigOk ? 'Online' : 'Kiểm tra...',
                        metric: healthResult ? `${healthResult.firestoreLatencyMs}ms` : '—',
                      },
                      {
                        label: 'Xác thực Google Auth',
                        status: 'Online',
                        metric: 'Verified',
                      },
                      {
                        label: 'Kho Media & Tài nguyên',
                        status: 'Online',
                        metric: `${allMediaItems.length} tệp`,
                      },
                    ].map((row, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 py-1">
                        <span className="text-slate-300">{row.label}</span>
                        <div className="flex items-center gap-3 font-mono text-[11px]">
                          <span className="text-emerald-400 inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            {row.status}
                          </span>
                          <span className="text-slate-400 w-16 text-right">{row.metric}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. USER MANAGEMENT */}
          {activeSection === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-black text-white">Quản lý người dùng</h1>
                  <p className="text-xs text-slate-400">
                    Tìm kiếm, lọc vai trò, khóa/mở khóa hoặc chỉnh sửa hồ sơ người chơi trên Firestore.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingUser((v) => !v);
                    setEditingUser(null);
                  }}
                  className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm người dùng</span>
                </button>
              </div>

              {/* Filter Toolbar */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      setUserPage(1);
                    }}
                    placeholder="Tìm kiếm @tên người dùng hoặc UID..."
                    className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                  />
                </div>
                <select
                  value={userRoleFilter}
                  onChange={(e) => {
                    setUserRoleFilter(e.target.value as 'all' | UserRole);
                    setUserPage(1);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white cursor-pointer"
                >
                  <option value="all">Tất cả vai trò</option>
                  <option value="admin">Admin</option>
                  <option value="editor">Biên tập viên</option>
                  <option value="member">Thành viên</option>
                </select>
                <button
                  type="button"
                  onClick={loadUsers}
                  disabled={usersLoading}
                  className="min-h-[38px] px-3 rounded-xl bg-[#16102B] border border-white/10 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>

              {/* Add User Form */}
              {isAddingUser && (
                <form
                  onSubmit={handleCreateUser}
                  className="rounded-2xl bg-[#16102B] border border-violet-400/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Thêm người dùng mới</h3>
                    <button
                      type="button"
                      onClick={() => setIsAddingUser(false)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="@tentaikhoan"
                      value={newUserDraft.displayName}
                      onChange={(e) =>
                        setNewUserDraft((p) => ({ ...p, displayName: e.target.value }))
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                    />
                    <select
                      value={newUserDraft.role}
                      onChange={(e) =>
                        setNewUserDraft((p) => ({ ...p, role: e.target.value as UserRole }))
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                    >
                      <option value="member">Thành viên</option>
                      <option value="editor">Biên tập viên</option>
                      <option value="admin">Admin</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      placeholder="Điểm ban đầu"
                      value={newUserDraft.bestScore}
                      onChange={(e) =>
                        setNewUserDraft((p) => ({ ...p, bestScore: Number(e.target.value) || 0 }))
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white font-mono"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Tạo tài khoản
                    </button>
                  </div>
                </form>
              )}

              {/* Edit User Form */}
              {editingUser && (
                <form
                  onSubmit={handleSaveUserEdit}
                  className="rounded-2xl bg-[#16102B] border border-violet-400/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      Chỉnh sửa: {editingUser.displayName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingUser(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Tên @handle</label>
                      <input
                        type="text"
                        required
                        value={editingUser.displayName}
                        onChange={(e) =>
                          setEditingUser((p) => (p ? { ...p, displayName: e.target.value } : p))
                        }
                        className="w-full min-h-[36px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Vai trò</label>
                      <select
                        value={editingUser.role ?? 'member'}
                        onChange={(e) =>
                          setEditingUser((p) =>
                            p ? { ...p, role: e.target.value as UserRole } : p
                          )
                        }
                        className="w-full min-h-[36px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs"
                      >
                        <option value="member">Thành viên</option>
                        <option value="editor">Biên tập viên</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Trạng thái</label>
                      <select
                        value={editingUser.accountStatus ?? 'active'}
                        onChange={(e) =>
                          setEditingUser((p) =>
                            p ? { ...p, accountStatus: e.target.value as UserAccountStatus } : p
                          )
                        }
                        className="w-full min-h-[36px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs"
                      >
                        <option value="active">Hoạt động</option>
                        <option value="locked">Bị khóa</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Điểm cao</label>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        value={editingUser.bestScore}
                        onChange={(e) =>
                          setEditingUser((p) =>
                            p ? { ...p, bestScore: Number(e.target.value) || 0 } : p
                          )
                        }
                        className="w-full min-h-[36px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Số ván</label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={editingUser.gamesPlayed}
                        onChange={(e) =>
                          setEditingUser((p) =>
                            p ? { ...p, gamesPlayed: Number(e.target.value) || 0 } : p
                          )
                        }
                        className="w-full min-h-[36px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Màu avatar</label>
                      <select
                        value={editingUser.avatarPreset}
                        onChange={(e) =>
                          setEditingUser((p) =>
                            p ? { ...p, avatarPreset: e.target.value as AvatarPresetId } : p
                          )
                        }
                        className="w-full min-h-[36px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs"
                      >
                        {AVATAR_PRESETS.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[36px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Lưu thay đổi</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Users Table */}
              <div className="rounded-2xl bg-[#16102B] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/5 text-slate-300 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4 font-semibold">#</th>
                      <th className="py-3 px-4 font-semibold">Người dùng</th>
                      <th className="py-3 px-4 font-semibold">Vai trò</th>
                      <th className="py-3 px-4 font-semibold">Thành tích</th>
                      <th className="py-3 px-4 font-semibold">Trạng thái</th>
                      <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {pagedUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          {usersLoading ? 'Đang tải danh sách...' : 'Không tìm thấy người dùng phù hợp.'}
                        </td>
                      </tr>
                    ) : (
                      pagedUsers.map((u, idx) => {
                        const rowNumber = (userPage - 1) * pageSize + idx + 1;
                        const role = u.role ?? 'member';
                        const locked = u.accountStatus === 'locked';
                        return (
                          <tr key={u.uid} className="hover:bg-white/5">
                            <td className="py-3 px-4 font-mono text-slate-400">{rowNumber}</td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-full bg-violet-600/35 flex items-center justify-center font-bold text-[11px] shrink-0">
                                  {getHandleInitials(u.displayName)}
                                </span>
                                <div>
                                  <p className="font-bold text-white">{u.displayName}</p>
                                  <p className="text-[10px] font-mono text-slate-400 truncate max-w-[140px]">
                                    {u.uid}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  role === 'admin'
                                    ? 'bg-violet-500/25 text-violet-200'
                                    : role === 'editor'
                                    ? 'bg-sky-500/20 text-sky-300'
                                    : 'bg-slate-600/30 text-slate-200'
                                }`}
                              >
                                {role === 'admin'
                                  ? 'Admin'
                                  : role === 'editor'
                                  ? 'Biên tập viên'
                                  : 'Thành viên'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-300">
                              {u.bestScore.toLocaleString('vi-VN')}đ · {u.gamesPlayed} ván
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  locked
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {locked ? 'Bị khóa' : 'Hoạt động'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingUser(u)}
                                title="Chỉnh sửa"
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-violet-600/30 text-amber-300 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickToggleUserLock(u)}
                                title={locked ? 'Mở khóa' : 'Khóa'}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-amber-500/25 text-sky-300 cursor-pointer"
                              >
                                {locked ? (
                                  <Unlock className="w-3.5 h-3.5" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                title="Xóa"
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Hiển thị {pagedUsers.length} / {filteredUsers.length} người dùng
                </span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalUserPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setUserPage(p)}
                      className={`w-7 h-7 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                        userPage === p
                          ? 'bg-violet-600 text-white'
                          : 'bg-[#16102B] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. CONTENT / GAMES CRUD */}
          {activeSection === 'content' && (
            <div className="space-y-4">
              {editingGame ? (
                <form
                  onSubmit={handleSaveGame}
                  className="rounded-2xl bg-[#16102B] border border-white/10 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <h2 className="font-display text-lg font-bold text-white">
                      {isCreatingGame ? 'Thêm trò chơi mới' : `Chỉnh sửa: ${editingGame.title}`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGame(null);
                        setIsCreatingGame(false);
                      }}
                      className="text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                    >
                      ← Quay lại danh sách
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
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
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Nhà phát triển *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={editingGame.publisher}
                        onChange={(e) =>
                          setEditingGame((p) => (p ? { ...p, publisher: e.target.value } : p))
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Thể loại
                      </label>
                      <select
                        value={editingGame.genre}
                        onChange={(e) =>
                          setEditingGame((p) =>
                            p ? { ...p, genre: e.target.value as GameGenre } : p
                          )
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-sm text-white"
                      >
                        {ALL_GENRES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Ngày phát hành</label>
                        <input
                          type="text"
                          value={editingGame.releaseDate}
                          onChange={(e) =>
                            setEditingGame((p) =>
                              p ? { ...p, releaseDate: e.target.value } : p
                            )
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#0D091A] border border-white/10 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Đánh giá thực tế</label>
                        <div className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#0D091A]/70 border border-white/10 text-xs font-mono text-amber-300 flex items-center">
                          {(() => {
                            const stat = reviewStatsByGame.get(editingGame.id);
                            if (!stat || stat.count === 0) return 'Chưa có đánh giá';
                            return `★ ${(stat.sum / stat.count).toFixed(1)} (${stat.count})`;
                          })()}
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Mô tả ngắn *
                      </label>
                      <textarea
                        rows={2}
                        required
                        maxLength={300}
                        value={editingGame.shortDescription}
                        onChange={(e) =>
                          setEditingGame((p) =>
                            p ? { ...p, shortDescription: e.target.value } : p
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Mô tả chi tiết *
                      </label>
                      <textarea
                        rows={3}
                        required
                        maxLength={2500}
                        value={editingGame.fullDescription}
                        onChange={(e) =>
                          setEditingGame((p) =>
                            p ? { ...p, fullDescription: e.target.value } : p
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                      />
                    </div>

                    {/* Deep Banner, Photo Gallery & Trailer Customizer */}
                    <div className="sm:col-span-2 rounded-2xl bg-[#0D091A]/90 border border-violet-400/25 p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-violet-400" />
                            <span>Tùy chỉnh Chuyên sâu Banner, Ảnh &amp; Trailer</span>
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            Xem trước trực tiếp bố cục 16:9, vùng cắt, lớp phủ tối, nhãn nổi bật và video trailer.
                          </p>
                        </div>
                        {editingGame.trailerUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewEditingTrailer((v) => !v)}
                            className="min-h-[30px] px-3 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-violet-200 text-[11px] font-bold cursor-pointer"
                          >
                            {previewEditingTrailer ? 'Xem Banner ảnh' : 'Xem thử Trailer'}
                          </button>
                        )}
                      </div>

                      {/* Live 16:9 Preview */}
                      <div className="relative aspect-[16/9] max-h-56 w-full rounded-2xl overflow-hidden bg-black border border-white/15">
                        {previewEditingTrailer && editingGame.trailerUrl ? (
                          <video
                            src={editingGame.trailerUrl}
                            poster={resolveMediaSrc(editingGame.trailerPosterSrc || editingGame.coverSrc, customMediaMap)}
                            controls
                            muted={editingGame.trailerAutoplayMuted !== false}
                            loop={editingGame.trailerLoop !== false}
                            playsInline
                            className="w-full h-full object-contain bg-black"
                          />
                        ) : (
                          <>
                            <img
                              src={resolveMediaSrc(editingGame.coverSrc, customMediaMap)}
                              alt="Banner preview"
                              className={`w-full h-full ${
                                editingGame.bannerFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                editingGame.bannerPosition === 'top'
                                  ? 'object-top'
                                  : editingGame.bannerPosition === 'bottom'
                                  ? 'object-bottom'
                                  : editingGame.bannerPosition === 'left'
                                  ? 'object-left'
                                  : editingGame.bannerPosition === 'right'
                                  ? 'object-right'
                                  : 'object-center'
                              }`}
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background: `linear-gradient(to top, rgba(0,0,0,${
                                  ((editingGame.bannerOverlayOpacity ?? 20) / 100).toFixed(2)
                                }) 0%, transparent 75%)`,
                              }}
                            />
                            {editingGame.bannerBadgeText && (
                              <span
                                className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black uppercase text-slate-950 shadow"
                                style={{ backgroundColor: editingGame.bannerAccentColor || '#FBBF24' }}
                              >
                                {editingGame.bannerBadgeText}
                              </span>
                            )}
                            <div className="absolute bottom-3 left-3 flex items-center gap-2.5">
                              <img
                                src={resolveMediaSrc(editingGame.iconSrc, customMediaMap)}
                                alt="Icon"
                                className="w-10 h-10 rounded-xl object-cover border border-white/30 bg-black/50"
                              />
                              <div className="text-white drop-shadow">
                                <p className="text-xs font-black">{editingGame.title || 'Tên trò chơi'}</p>
                                <p className="text-[10px] text-white/80">{editingGame.genre}</p>
                              </div>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Banner Cover, Icon & Styling Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="block text-[11px] font-semibold text-slate-300">
                              Link ảnh Banner chính *
                            </label>
                            <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600/35 hover:bg-violet-600/55 text-violet-100 text-[10px] font-bold cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>Tải từ thư viện máy</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleSelectImageFileForPreview(f, 'gameCover', 'Ảnh Game');
                                }}
                              />
                            </label>
                          </div>
                          <input
                            type="text"
                            required
                            value={editingGame.coverSrc}
                            onChange={(e) =>
                              setEditingGame((p) => (p ? { ...p, coverSrc: e.target.value } : p))
                            }
                            className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                          />
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                setEditingGame((p) =>
                                  p ? { ...p, coverSrc: e.target.value } : p
                                );
                              }
                            }}
                            className="mt-1.5 w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs text-violet-200 cursor-pointer"
                          >
                            <option value="">Chọn ảnh từ Thư viện Media...</option>
                            {artDropdownOptions.map((opt) => (
                              <option key={opt.url} value={opt.url}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="block text-[11px] font-semibold text-slate-300">
                              Link biểu tượng (Icon) *
                            </label>
                            <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600/35 hover:bg-violet-600/55 text-violet-100 text-[10px] font-bold cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>Tải từ máy</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleSelectImageFileForPreview(f, 'gameIcon', 'Icon Game');
                                }}
                              />
                            </label>
                          </div>
                          <input
                            type="text"
                            required
                            value={editingGame.iconSrc}
                            onChange={(e) =>
                              setEditingGame((p) => (p ? { ...p, iconSrc: e.target.value } : p))
                            }
                            className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                          />
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                setEditingGame((p) =>
                                  p ? { ...p, iconSrc: e.target.value } : p
                                );
                              }
                            }}
                            className="mt-1.5 w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs text-violet-200 cursor-pointer"
                          >
                            <option value="">Chọn nhanh Icon từ kho...</option>
                            {artDropdownOptions.map((opt) => (
                              <option key={opt.url} value={opt.url}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Tỷ lệ khung hình Banner (Fit)
                          </label>
                          <select
                            value={editingGame.bannerFit ?? 'cover'}
                            onChange={(e) =>
                              setEditingGame((p) =>
                                p ? { ...p, bannerFit: e.target.value as BannerFitMode } : p
                              )
                            }
                            className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white cursor-pointer"
                          >
                            <option value="cover">Lấp đầy khung (Cover)</option>
                            <option value="contain">Hiển thị toàn ảnh (Contain)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Vùng lấy nét ảnh (Focal Position)
                          </label>
                          <select
                            value={editingGame.bannerPosition ?? 'center'}
                            onChange={(e) =>
                              setEditingGame((p) =>
                                p
                                  ? { ...p, bannerPosition: e.target.value as BannerFocalPosition }
                                  : p
                              )
                            }
                            className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white cursor-pointer"
                          >
                            <option value="center">Chính giữa (Center)</option>
                            <option value="top">Phía trên (Top)</option>
                            <option value="bottom">Phía dưới (Bottom)</option>
                            <option value="left">Bên trái (Left)</option>
                            <option value="right">Bên phải (Right)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Độ tối lớp phủ Banner ({editingGame.bannerOverlayOpacity ?? 20}%)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={90}
                            step={5}
                            value={editingGame.bannerOverlayOpacity ?? 20}
                            onChange={(e) =>
                              setEditingGame((p) =>
                                p ? { ...p, bannerOverlayOpacity: Number(e.target.value) } : p
                              )
                            }
                            className="w-full accent-violet-500 cursor-pointer"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-2">
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Nhãn nổi bật Banner
                            </label>
                            <input
                              type="text"
                              maxLength={40}
                              placeholder="VD: Mùa Tết 2027"
                              value={editingGame.bannerBadgeText ?? ''}
                              onChange={(e) =>
                                setEditingGame((p) =>
                                  p ? { ...p, bannerBadgeText: e.target.value } : p
                                )
                              }
                              className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Màu nhấn
                            </label>
                            <input
                              type="color"
                              value={editingGame.bannerAccentColor || '#FBBF24'}
                              onChange={(e) =>
                                setEditingGame((p) =>
                                  p ? { ...p, bannerAccentColor: e.target.value } : p
                                )
                              }
                              className="w-full h-[36px] rounded-xl bg-[#16102B] border border-white/10 p-1 cursor-pointer"
                            />
                          </div>
                        </div>

                        {/* Trailer Settings */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Link Video Trailer (MP4)
                          </label>
                          <input
                            type="text"
                            value={editingGame.trailerUrl ?? ''}
                            onChange={(e) =>
                              setEditingGame((p) => (p ? { ...p, trailerUrl: e.target.value } : p))
                            }
                            placeholder="/assets/aistudio/2026_12_06_07_22_12_97117efb.mp4"
                            className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                          />
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                setEditingGame((p) =>
                                  p ? { ...p, trailerUrl: e.target.value } : p
                                );
                              }
                            }}
                            className="mt-1.5 w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs text-violet-200 cursor-pointer"
                          >
                            <option value="">Chọn Video từ Thư viện Media...</option>
                            {REAL_MEDIA_LIBRARY.filter((m) => m.type === 'video').map((vid) => (
                              <option key={vid.url} value={vid.url}>
                                {vid.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="block text-[11px] font-semibold text-slate-300">
                              Ảnh Poster Trailer (tùy chọn)
                            </label>
                            <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600/35 hover:bg-violet-600/55 text-violet-100 text-[10px] font-bold cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>Tải Poster</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleSelectImageFileForPreview(f, 'gamePoster', 'Ảnh Game');
                                }}
                              />
                            </label>
                          </div>
                          <input
                            type="text"
                            value={editingGame.trailerPosterSrc ?? ''}
                            onChange={(e) =>
                              setEditingGame((p) =>
                                p ? { ...p, trailerPosterSrc: e.target.value } : p
                              )
                            }
                            placeholder="Mặc định dùng ảnh bìa chính"
                            className="w-full min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                          />
                          <div className="flex items-center gap-4 mt-2 text-[11px] text-slate-300">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingGame.trailerAutoplayMuted !== false}
                                onChange={(e) =>
                                  setEditingGame((p) =>
                                    p ? { ...p, trailerAutoplayMuted: e.target.checked } : p
                                  )
                                }
                                className="accent-violet-500"
                              />
                              <span>Tự phát tắt tiếng</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingGame.trailerLoop !== false}
                                onChange={(e) =>
                                  setEditingGame((p) =>
                                    p ? { ...p, trailerLoop: e.target.checked } : p
                                  )
                                }
                                className="accent-violet-500"
                              />
                              <span>Lặp lại trailer</span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Interactive Photo Gallery Manager */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-[11px] font-semibold text-slate-300">
                            Bộ sưu tập Ảnh trong game ({galleryText.split('\n').filter((x) => x.trim()).length}/10)
                          </label>
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600/35 hover:bg-violet-600/55 text-violet-100 text-[11px] font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Tải ảnh từ thư viện máy</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                void handleSelectImageFileForPreview(f, 'gameGallery', 'Ảnh Game');
                              }}
                            />
                          </label>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={newGalleryUrl}
                            onChange={(e) => setNewGalleryUrl(e.target.value)}
                            placeholder="Dán link ảnh hoặc chọn nhanh bên cạnh..."
                            className="flex-1 min-w-[200px] min-h-[34px] px-3 rounded-lg bg-[#16102B] border border-white/10 text-xs text-white"
                          />
                          <select
                            value=""
                            onChange={(e) => {
                              if (!e.target.value) return;
                              const list = galleryText
                                .split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean);
                              if (!list.includes(e.target.value) && list.length < 10) {
                                setGalleryText([...list, e.target.value].join('\n'));
                              }
                            }}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs text-violet-200 cursor-pointer"
                          >
                            <option value="">+ Thêm ảnh từ kho</option>
                            {artDropdownOptions.map((opt) => (
                              <option key={opt.url} value={opt.url}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const cleaned = sanitizeMediaOrSafeUrl(newGalleryUrl.trim(), '');
                              if (!cleaned) return;
                              const list = galleryText
                                .split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean);
                              if (list.length < 10) {
                                setGalleryText([...list, cleaned].join('\n'));
                                setNewGalleryUrl('');
                              }
                            }}
                            className="min-h-[34px] px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                          >
                            Thêm link
                          </button>
                        </div>

                        {galleryText
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean).length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            {galleryText
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .map((imgUrl, idx, arr) => (
                                <div
                                  key={`${imgUrl}-${idx}`}
                                  className="relative rounded-xl overflow-hidden bg-black/50 border border-white/10 group"
                                >
                                  <img
                                    src={resolveMediaSrc(imgUrl, customMediaMap)}
                                    alt={`Gallery ${idx + 1}`}
                                    className="w-full h-16 object-cover"
                                  />
                                  <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1.5 py-0.5 flex items-center justify-between gap-1 text-[10px]">
                                    <div className="flex items-center gap-1">
                                      {idx > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const copy = [...arr];
                                            [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                            setGalleryText(copy.join('\n'));
                                          }}
                                          className="text-slate-200 hover:text-amber-300 cursor-pointer"
                                          title="Đẩy lên"
                                        >
                                          ←
                                        </button>
                                      )}
                                      {idx < arr.length - 1 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const copy = [...arr];
                                            [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                            setGalleryText(copy.join('\n'));
                                          }}
                                          className="text-slate-200 hover:text-amber-300 cursor-pointer"
                                          title="Đẩy xuống"
                                        >
                                          →
                                        </button>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = arr.filter((_, i) => i !== idx);
                                        setGalleryText(next.join('\n'));
                                      }}
                                      className="text-rose-400 hover:text-rose-300 font-bold cursor-pointer"
                                    >
                                      Xóa
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Nền tảng hỗ trợ
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {ALL_PLATFORMS.map((plat) => {
                          const checked = editingGame.platforms.includes(plat);
                          return (
                            <button
                              key={plat}
                              type="button"
                              onClick={() =>
                                setEditingGame((p) => {
                                  if (!p) return p;
                                  const next = checked
                                    ? p.platforms.filter((x) => x !== plat)
                                    : [...p.platforms, plat];
                                  return { ...p, platforms: next.length ? next : [plat] };
                                })
                              }
                              className={`min-h-[32px] px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                                checked
                                  ? 'bg-violet-600 border-violet-500 text-white'
                                  : 'bg-[#0D091A] border-white/10 text-slate-300'
                              }`}
                            >
                              {plat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingGame.hidden)}
                        onChange={(e) =>
                          setEditingGame((p) => (p ? { ...p, hidden: e.target.checked } : p))
                        }
                        className="w-4 h-4 accent-violet-500"
                      />
                      <span>Ẩn trò chơi khỏi trang chủ công khai</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGame(null);
                        setIsCreatingGame(false);
                      }}
                      className="min-h-[38px] px-4 rounded-xl border border-white/15 text-xs font-semibold cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGamePreSavePreview(true)}
                      className="min-h-[38px] px-4 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Xem trước trước khi lưu</span>
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[38px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{busy ? 'Đang lưu...' : 'Lưu trò chơi'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="font-display text-xl font-black text-white">
                        Quản lý nội dung & Trò chơi
                      </h1>
                      <p className="text-xs text-slate-400">
                        Chỉnh sửa, thêm mới, ẩn/hiện hoặc khôi phục game trên trang chủ.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const fresh = buildEmptyNewGame();
                        setEditingGame(fresh);
                        setIsCreatingGame(true);
                        setGalleryText(fresh.gallerySrcs.join('\n'));
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm game mới</span>
                    </button>
                  </div>

                  <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={gameSearch}
                      onChange={(e) => setGameSearch(e.target.value)}
                      placeholder="Tìm game theo tên, thể loại, studio..."
                      className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white"
                    />
                  </div>

                  <div className="rounded-2xl bg-[#16102B] border border-white/10 divide-y divide-white/5 overflow-hidden">
                    {filteredGames.map((game) => {
                      const isBuiltIn = GAME_CATALOG.some((g) => g.id === game.id);
                      const gStats = gameStatsById[game.id];
                      return (
                        <div
                          key={game.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={resolveMediaSrc(game.coverSrc, customMediaMap)}
                              alt={game.title}
                              className="w-16 h-11 rounded-xl object-cover shrink-0 border border-white/10"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">
                                {game.title}{' '}
                                {game.hidden && (
                                  <span className="text-xs text-rose-400">(Đang ẩn)</span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-400 font-mono truncate">
                                {game.genre} · {game.publisher} ·{' '}
                                {(() => {
                                  const stat = reviewStatsByGame.get(game.id);
                                  return stat && stat.count > 0
                                    ? `★ ${(stat.sum / stat.count).toFixed(1)} (${stat.count})`
                                    : 'Chưa có đánh giá';
                                })()}{' '}
                                · 👁 {gStats?.views ?? 0} · ❤ {gStats?.likes ?? 0} · 🎮 {gStats?.plays ?? 0}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGame({ ...game });
                                setIsCreatingGame(false);
                                setGalleryText(game.gallerySrcs.join('\n'));
                              }}
                              className="min-h-[32px] px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleGameHidden(game)}
                              className="min-h-[32px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {game.hidden ? (
                                <>
                                  <Eye className="w-3 h-3 text-emerald-400" />
                                  <span>Hiện</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3 h-3 text-amber-300" />
                                  <span>Ẩn</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOrRestoreGame(game)}
                              className="min-h-[32px] px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isBuiltIn ? (
                                <>
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Gốc</span>
                                </>
                              ) : (
                                <>
                                  <Trash2 className="w-3 h-3" />
                                  <span>Xóa</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* 4. PAGES & STOREFRONT BANNER MANAGEMENT */}
          {activeSection === 'pages' && (
            <form
              onSubmit={(e) => handleSaveSiteConfig(e, cfgDraft, 'Cập nhật nội dung trang')}
              className="space-y-4"
            >
              <div>
                <h1 className="font-display text-xl font-black text-white">Quản lý trang & Banner</h1>
                <p className="text-xs text-slate-400">
                  Chỉnh sửa chữ đầu trang chủ, banner giới thiệu và nội dung chân trang hiển thị trực tiếp ngoài ZINEGAMES.
                </p>
              </div>

              <div className="rounded-2xl bg-[#16102B] border border-white/10 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Chữ phụ trên Banner Trang Chủ (tùy chọn)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={cfgDraft.heroTitlePrefix}
                    onChange={(e) =>
                      setCfgDraft((p) => ({ ...p, heroTitlePrefix: e.target.value }))
                    }
                    placeholder="VD: CỔNG GAME TẾT VIỆT NAM 2027"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Chú thích bản quyền Chân trang (Footer)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={cfgDraft.footerNote}
                    onChange={(e) =>
                      setCfgDraft((p) => ({ ...p, footerNote: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tiêu đề thẻ gợi ý
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={cfgDraft.promoTitle}
                    onChange={(e) =>
                      setCfgDraft((p) => ({ ...p, promoTitle: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Mô tả thẻ gợi ý
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={240}
                    value={cfgDraft.promoDesc}
                    onChange={(e) =>
                      setCfgDraft((p) => ({ ...p, promoDesc: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                  />
                </div>

                {/* Custom Storefront Hero Banner Editor */}
                <div className="sm:col-span-2 pt-3 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-amber-300">
                      Tùy chỉnh Ảnh nền Banner Trang Chủ (Hero Banner)
                    </p>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-violet-600/35 hover:bg-violet-600/55 text-violet-100 text-[11px] font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Tải ảnh Banner từ thư viện máy</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          void handleSelectImageFileForPreview(f, 'heroBanner', 'Banner Trang Chủ');
                        }}
                      />
                    </label>
                  </div>

                  {/* Live Hero Banner Preview */}
                  <div className="relative rounded-2xl bg-[#B80D0D] px-4 py-4 text-white overflow-hidden border border-white/15">
                    {cfgDraft.heroBannerUrl && (
                      <>
                        <img
                          src={resolveMediaSrc(cfgDraft.heroBannerUrl, customMediaMap)}
                          alt="Hero banner preview"
                          className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${
                            cfgDraft.heroBannerPosition === 'top'
                              ? 'object-top'
                              : cfgDraft.heroBannerPosition === 'bottom'
                              ? 'object-bottom'
                              : 'object-center'
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background: `linear-gradient(90deg, rgba(158,11,11,${
                              (cfgDraft.heroBannerOverlayOpacity ?? 52) / 100
                            }) 0%, rgba(184,13,13,${Math.max(
                              0.2,
                              ((cfgDraft.heroBannerOverlayOpacity ?? 52) / 100) * 0.78
                            )}) 50%, rgba(158,11,11,${
                              (cfgDraft.heroBannerOverlayOpacity ?? 52) / 100
                            }) 100%)`,
                          }}
                        />
                      </>
                    )}
                    <div className="relative z-10 text-center space-y-0.5">
                      {cfgDraft.heroTitlePrefix && (
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                          {cfgDraft.heroTitlePrefix}
                        </p>
                      )}
                      <p className="font-display text-sm sm:text-base font-black uppercase">
                        CHỌN TRÒ CHƠI MÀ BẠN THÍCH !!!
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Link ảnh Hero Banner (để trống = nền đỏ mặc định)
                      </label>
                      <input
                        type="text"
                        value={cfgDraft.heroBannerUrl ?? ''}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, heroBannerUrl: e.target.value }))
                        }
                        placeholder="https://... hoặc /assets/... hoặc media://..."
                        className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                      />
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setCfgDraft((p) => ({ ...p, heroBannerUrl: e.target.value }));
                          }
                        }}
                        className="mt-1.5 w-full min-h-[34px] px-2.5 rounded-lg bg-[#0D091A] border border-white/10 text-xs text-violet-200 cursor-pointer"
                      >
                        <option value="">Chọn ảnh nền từ Thư viện Media...</option>
                        {artDropdownOptions.map((opt) => (
                          <option key={opt.url} value={opt.url}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Vùng căn ảnh Hero
                        </label>
                        <select
                          value={cfgDraft.heroBannerPosition ?? 'center'}
                          onChange={(e) =>
                            setCfgDraft((p) => ({
                              ...p,
                              heroBannerPosition: e.target.value as 'center' | 'top' | 'bottom',
                            }))
                          }
                          className="w-full min-h-[36px] px-2.5 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white cursor-pointer"
                        >
                          <option value="center">Giữa (Center)</option>
                          <option value="top">Trên (Top)</option>
                          <option value="bottom">Dưới (Bottom)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Độ đậm lớp phủ đỏ ({cfgDraft.heroBannerOverlayOpacity ?? 52}%)
                        </label>
                        <input
                          type="range"
                          min={10}
                          max={85}
                          step={5}
                          value={cfgDraft.heroBannerOverlayOpacity ?? 52}
                          onChange={(e) =>
                            setCfgDraft((p) => ({
                              ...p,
                              heroBannerOverlayOpacity: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-violet-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Customizable Ad Banner Editor */}
                <div className="sm:col-span-2 pt-4 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-amber-300" />
                      <p className="text-xs font-bold text-amber-300">
                        Banner Quảng Cáo Tùy Chỉnh (Hiển thị trên Trang Chủ)
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfgDraft.adBannerEnabled !== false}
                          onChange={(e) =>
                            setCfgDraft((p) => ({ ...p, adBannerEnabled: e.target.checked }))
                          }
                          className="w-4 h-4 accent-violet-500"
                        />
                        <span>Hiển thị Banner Quảng Cáo</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[11px] font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải ảnh Quảng Cáo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleSelectImageFileForPreview(f, 'adBanner', 'Banner Quảng Cáo');
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Live Preview of Ad Banner */}
                  {cfgDraft.adBannerEnabled !== false && (
                    <div
                      className="relative rounded-2xl overflow-hidden border border-amber-300/40 p-4 text-white"
                      style={{
                        background: `linear-gradient(115deg, #7C0909 0%, ${
                          cfgDraft.adBannerAccentColor || '#D97706'
                        } 100%)`,
                      }}
                    >
                      {cfgDraft.adBannerImageUrl && (
                        <>
                          <img
                            src={resolveMediaSrc(cfgDraft.adBannerImageUrl, customMediaMap)}
                            alt="Ad Banner Preview"
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/25"
                          />
                        </>
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
                        <div className="space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black uppercase">
                            {cfgDraft.adBannerBadgeText || 'QUẢNG CÁO'}
                          </span>
                          <p className="text-sm font-black">
                            {cfgDraft.adBannerTitle || 'Tiêu đề Banner Quảng Cáo'}
                          </p>
                          <p className="text-[11px] text-amber-100/85">
                            {cfgDraft.adBannerSubtitle || 'Mô tả ngắn gọn chiến dịch hoặc game nổi bật'}
                          </p>
                        </div>
                        <span className="px-3.5 py-2 rounded-xl bg-amber-300 text-slate-950 text-xs font-black">
                          {cfgDraft.adBannerCtaLabel || 'Khám Phá Ngay'} →
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Tiêu đề Banner Quảng Cáo
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={cfgDraft.adBannerTitle ?? ''}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, adBannerTitle: e.target.value }))
                        }
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Nhãn Badge & Màu nền nhấn
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={cfgDraft.adBannerBadgeText ?? ''}
                          onChange={(e) =>
                            setCfgDraft((p) => ({ ...p, adBannerBadgeText: e.target.value }))
                          }
                          placeholder="QUẢNG CÁO"
                          className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                        />
                        <input
                          type="color"
                          value={cfgDraft.adBannerAccentColor || '#D97706'}
                          onChange={(e) =>
                            setCfgDraft((p) => ({ ...p, adBannerAccentColor: e.target.value }))
                          }
                          className="w-12 h-[36px] rounded-xl bg-[#0D091A] border border-white/10 p-1 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Mô tả Banner Quảng Cáo
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={cfgDraft.adBannerSubtitle ?? ''}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, adBannerSubtitle: e.target.value }))
                        }
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Ảnh nền Banner Quảng Cáo
                      </label>
                      <input
                        type="text"
                        value={cfgDraft.adBannerImageUrl ?? ''}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, adBannerImageUrl: e.target.value }))
                        }
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                      />
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setCfgDraft((p) => ({ ...p, adBannerImageUrl: e.target.value }));
                          }
                        }}
                        className="mt-1.5 w-full min-h-[34px] px-2.5 rounded-lg bg-[#0D091A] border border-white/10 text-xs text-violet-200 cursor-pointer"
                      >
                        <option value="">Chọn ảnh từ Thư viện Media...</option>
                        {artDropdownOptions.map((opt) => (
                          <option key={opt.url} value={opt.url}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Chữ nút CTA
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={cfgDraft.adBannerCtaLabel ?? ''}
                          onChange={(e) =>
                            setCfgDraft((p) => ({ ...p, adBannerCtaLabel: e.target.value }))
                          }
                          placeholder="Khám Phá Ngay"
                          className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Mở Game khi bấm nút (hoặc dán link ngoài bên dưới)
                        </label>
                        <select
                          value={cfgDraft.adBannerTargetGameId ?? ''}
                          onChange={(e) =>
                            setCfgDraft((p) => ({ ...p, adBannerTargetGameId: e.target.value }))
                          }
                          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0D091A] border border-white/10 text-xs text-white cursor-pointer"
                        >
                          <option value="">-- Mở Game nổi bật đầu bảng --</option>
                          {catalogGames.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">
                          Link đích ngoài (tùy chọn, ưu tiên nếu có)
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.adBannerTargetUrl ?? ''}
                          onChange={(e) =>
                            setCfgDraft((p) => ({ ...p, adBannerTargetUrl: e.target.value }))
                          }
                          placeholder="https://..."
                          className="w-full min-h-[34px] px-3 rounded-lg bg-[#0D091A] border border-white/10 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPagesPreSavePreview(true)}
                  className="min-h-[40px] px-4 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem trước trước khi lưu</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToPortal}
                  className="min-h-[40px] px-4 rounded-xl border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Xem trang chủ</span>
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Lưu nội dung trang</span>
                </button>
              </div>
            </form>
          )}

          {/* 5. MEDIA LIBRARY */}
          {activeSection === 'media' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-black text-white">Thư viện Media</h1>
                  <p className="text-xs text-slate-400">
                    Tải lên ảnh Banner / ảnh Game từ thiết bị (xem trước khi lưu) và quản lý toàn bộ tài nguyên thực tế.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[34px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Tải ảnh lên (Xem trước)</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleSelectImageFileForPreview(f, 'media_only', 'Ảnh Tải Lên');
                      }}
                    />
                  </label>

                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Tất cả' },
                        { id: 'image', label: 'Hình ảnh' },
                        { id: 'video', label: 'Video' },
                        { id: 'audio', label: 'Âm thanh' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMediaFilter(f.id)}
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                          mediaFilter === f.id
                            ? 'bg-violet-600 text-white'
                            : 'bg-[#16102B] border border-white/10 text-slate-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {previewMedia && (
                <div className="rounded-2xl bg-[#16102B] border border-violet-400/40 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-white">{previewMedia.name}</p>
                    <button
                      type="button"
                      onClick={() => setPreviewMedia(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Đóng xem trước
                    </button>
                  </div>
                  {previewMedia.type === 'image' && (
                    <img
                      src={resolveMediaSrc(previewMedia.url, customMediaMap)}
                      alt={previewMedia.name}
                      className="max-h-72 rounded-xl object-contain mx-auto bg-black/40"
                    />
                  )}
                  {previewMedia.type === 'video' && (
                    <video
                      src={previewMedia.url}
                      controls
                      className="max-h-72 w-full rounded-xl bg-black"
                    />
                  )}
                  {previewMedia.type === 'audio' && (
                    <audio src={previewMedia.url} controls className="w-full" />
                  )}
                  <p className="text-[11px] font-mono text-violet-300 break-all">{previewMedia.url}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredMedia.map((item) => {
                  const isCustomUpload = item.url.startsWith('media://');
                  const customId = isCustomUpload ? item.url.slice('media://'.length) : '';
                  const resolvedImgUrl =
                    item.type === 'image' ? resolveMediaSrc(item.url, customMediaMap) : item.url;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#16102B] border border-white/10 overflow-hidden flex flex-col justify-between"
                    >
                      <div
                        onClick={() => setPreviewMedia(item)}
                        className="aspect-[16/9] bg-[#0D091A] relative flex items-center justify-center cursor-pointer group overflow-hidden"
                      >
                        {item.type === 'image' ? (
                          <img
                            src={resolvedImgUrl}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : item.type === 'video' ? (
                          <div className="flex flex-col items-center gap-2 text-violet-300">
                            <Video className="w-9 h-9" />
                            <span className="text-xs font-bold">Nhấn để phát Video MP4</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-amber-300">
                            <Music className="w-9 h-9" />
                            <span className="text-xs font-bold">Nhấn để nghe Âm thanh MP3</span>
                          </div>
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-bold text-white">
                          {item.category}
                        </span>
                      </div>
                      <div className="p-3 space-y-2">
                        <p className="text-xs font-bold text-white truncate">{item.name}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyMediaUrl(item.url)}
                            className="flex-1 min-h-[30px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            {copiedUrl === item.url ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-300">Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Chép link</span>
                              </>
                            )}
                          </button>
                          {item.type === 'image' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = { ...cfgDraft, heroBannerUrl: item.url };
                                  setCfgDraft(next);
                                  handleSaveSiteConfig(undefined, next, 'Đổi Hero Banner từ Thư viện Media');
                                }}
                                className="min-h-[30px] px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[11px] font-bold cursor-pointer"
                              >
                                Làm Banner
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = { ...cfgDraft, logoUrl: item.url };
                                  setCfgDraft(next);
                                  handleSaveSiteConfig(undefined, next, 'Đổi Logo từ Thư viện Media');
                                }}
                                className="min-h-[30px] px-2.5 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-violet-200 text-[11px] font-bold cursor-pointer"
                              >
                                Làm Logo
                              </button>
                            </>
                          )}
                          {isCustomUpload && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await deleteCustomMediaAsset(customId);
                                  showToast('ok', `Đã xóa ảnh "${item.name}".`);
                                } catch {
                                  showToast('err', 'Không thể xóa ảnh.');
                                }
                              }}
                              title="Xóa ảnh tải lên"
                              className="min-h-[30px] px-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. REVIEWS & COMMENTS MODERATION */}
          {activeSection === 'reviews' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-black text-white">
                    Bình luận & Đánh giá
                  </h1>
                  <p className="text-xs text-slate-400">
                    Kiểm duyệt và xóa bình luận của người chơi trên toàn bộ trò chơi.
                  </p>
                </div>
                <select
                  value={reviewGameFilter}
                  onChange={(e) => setReviewGameFilter(e.target.value)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs text-white cursor-pointer"
                >
                  <option value="all">Tất cả trò chơi ({globalReviews.length})</option>
                  {catalogGames.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {filteredReviews.length === 0 ? (
                <div className="rounded-2xl bg-[#16102B] border border-white/10 p-8 text-center text-xs text-slate-400">
                  Chưa có bình luận trực tuyến nào từ người chơi.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredReviews.map((rev) => {
                    const gameTitle =
                      catalogGames.find((g) => g.id === rev.gameId)?.title ?? rev.gameId;
                    return (
                      <div
                        key={rev.id}
                        className="rounded-2xl bg-[#16102B] border border-white/10 p-4 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="font-bold text-white">{rev.author}</span>
                            <span className="text-violet-300 font-semibold">· {gameTitle}</span>
                            <span className="text-amber-400 font-mono font-bold inline-flex items-center gap-0.5">
                              <Star className="w-3 h-3 fill-amber-400" />
                              {rev.rating}.0
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-200">{rev.comment}</p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteReview(rev)}
                          className="min-h-[32px] px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 7. CATEGORIES & GENRE MANAGEMENT */}
          {activeSection === 'categories' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-black text-white">Quản lý danh mục</h1>
                <p className="text-xs text-slate-400">
                  Phân bổ thể loại game và chuyển nhanh thể loại từng trò chơi.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ALL_GENRES.map((genre) => {
                  const gamesInGenre = catalogGames.filter((g) => g.genre === genre);
                  return (
                    <div
                      key={genre}
                      className="rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-white">{genre}</span>
                        <span className="px-2 py-0.5 rounded-full bg-violet-600/30 text-violet-200 text-xs font-mono font-bold">
                          {gamesInGenre.length} game
                        </span>
                      </div>
                      <div className="space-y-1">
                        {gamesInGenre.length === 0 ? (
                          <p className="text-[11px] text-slate-500">Chưa có trò chơi nào.</p>
                        ) : (
                          gamesInGenre.map((g) => (
                            <div
                              key={g.id}
                              className="flex items-center justify-between gap-2 text-xs text-slate-300"
                            >
                              <span className="truncate">{g.title}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSection('content');
                                  setEditingGame({ ...g });
                                  setIsCreatingGame(false);
                                  setGalleryText(g.gallerySrcs.join('\n'));
                                }}
                                className="text-[11px] text-violet-400 hover:underline shrink-0 cursor-pointer"
                              >
                                Sửa
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. ANALYTICS & REPORTS */}
          {activeSection === 'analytics' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-black text-white">
                    Thống kê & Báo cáo
                  </h1>
                  <p className="text-xs text-slate-400">
                    Tổng hợp số liệu người chơi, đánh giá, danh mục và xuất báo cáo JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất báo cáo JSON</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Tỷ lệ thể loại trò chơi</h3>
                  {ALL_GENRES.map((genre) => {
                    const count = catalogGames.filter((g) => g.genre === genre).length;
                    const pct = Math.round((count / Math.max(1, catalogGames.length)) * 100);
                    return (
                      <div key={genre} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-300">{genre}</span>
                          <span className="font-mono text-violet-300">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-600 to-sky-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Xếp hạng người chơi hàng đầu</h3>
                  {usersList.slice(0, 6).map((u, idx) => (
                    <div
                      key={u.uid}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-white/5 last:border-b-0"
                    >
                      <span className="font-semibold text-white">
                        #{idx + 1} {u.displayName}
                      </span>
                      <span className="font-mono text-amber-300">
                        {u.bestScore.toLocaleString('vi-VN')} điểm · Combo x{u.maxCombo}
                      </span>
                    </div>
                  ))}
                  {usersList.length === 0 && (
                    <p className="text-xs text-slate-400">Chưa có dữ liệu điểm số trên Firestore.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 9. ACTIVITY LOGS */}
          {activeSection === 'logs' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-black text-white">Nhật ký hoạt động</h1>
                  <p className="text-xs text-slate-400">
                    Lịch sử thao tác quản trị được lưu bảo mật trên Firestore (/adminLogs).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadLogs}
                  disabled={logsLoading}
                  className="min-h-[36px] px-3 rounded-xl bg-[#16102B] border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>

              <div className="rounded-2xl bg-[#16102B] border border-white/10 divide-y divide-white/5">
                {adminLogs.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-400">
                    Chưa có nhật ký nào được ghi nhận.
                  </p>
                ) : (
                  adminLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-white">{log.action}</span>
                          <span className="text-violet-300 font-semibold">· {log.target}</span>
                          <span className="text-[11px] font-mono text-slate-400">
                            bởi {log.actor}
                          </span>
                        </div>
                        {log.detail && <p className="text-slate-300">{log.detail}</p>}
                        <p className="text-[10px] font-mono text-slate-500">
                          {new Date(log.createdAtMs).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAdminLog(log.id).catch(() => {});
                          setAdminLogs((prev) => prev.filter((item) => item.id !== log.id));
                        }}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
                        title="Xóa dòng nhật ký"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 10. API & FIRESTORE DIAGNOSTICS */}
          {activeSection === 'api' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-black text-white">
                    Quản lý API & Kết nối Firestore
                  </h1>
                  <p className="text-xs text-slate-400">
                    Kiểm tra độ trễ kết nối thực tế tới các collection và trạng thái dịch vụ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={runHealthCheck}
                  disabled={healthChecking}
                  className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${healthChecking ? 'animate-spin' : ''}`} />
                  <span>Kiểm tra lại kết nối</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {[
                  {
                    name: 'Firestore /siteConfig',
                    ok: healthResult?.siteConfigOk ?? true,
                    detail: `Độ trễ: ${healthResult?.firestoreLatencyMs ?? '—'} ms`,
                    icon: Database,
                  },
                  {
                    name: 'Firestore /catalogGames',
                    ok: true,
                    detail: `${healthResult?.catalogCount ?? catalogGames.length} bản ghi tùy chỉnh`,
                    icon: Server,
                  },
                  {
                    name: 'Firestore /leaderboard',
                    ok: true,
                    detail: `${healthResult?.leaderboardCount ?? usersList.length} hồ sơ người chơi`,
                    icon: Users,
                  },
                  {
                    name: 'Firestore /catalogReviews',
                    ok: true,
                    detail: `${healthResult?.reviewsCount ?? globalReviews.length} bình luận`,
                    icon: MessageSquare,
                  },
                  {
                    name: 'Firestore /adminLogs',
                    ok: true,
                    detail: `${healthResult?.logsCount ?? adminLogs.length} nhật ký quản trị`,
                    icon: Activity,
                  },
                  {
                    name: 'Firebase Google Auth',
                    ok: Boolean(googleUser?.emailVerified),
                    detail: `Đã xác thực: ${googleUser?.email ?? '—'}`,
                    icon: ShieldCheck,
                  },
                ].map((ep, idx) => {
                  const EpIcon = ep.icon;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-white">
                          <EpIcon className="w-4 h-4 text-violet-400" />
                          {ep.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ep.ok
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {ep.ok ? 'Hoạt động' : 'Cảnh báo'}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-300">{ep.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 11. APPEARANCE SETTINGS */}
          {activeSection === 'appearance' && (
            <form
              onSubmit={(e) => handleSaveSiteConfig(e, cfgDraft, 'Cập nhật giao diện & Logo')}
              className="space-y-4"
            >
              <div>
                <h1 className="font-display text-xl font-black text-white">Cài đặt giao diện</h1>
                <p className="text-xs text-slate-400">
                  Logo thương hiệu, giao diện mặc định và hình nền Admin Desktop OS.
                </p>
              </div>

              <div className="rounded-2xl bg-[#16102B] border border-white/10 p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        Link Logo Website
                      </label>
                      <label className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-violet-600/35 hover:bg-violet-600/55 text-violet-100 text-[10px] font-bold cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>Tải Logo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleSelectImageFileForPreview(f, 'logo', 'Logo');
                          }}
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={cfgDraft.logoUrl}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, logoUrl: e.target.value }))
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                    />
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          setCfgDraft((p) => ({ ...p, logoUrl: e.target.value }));
                        }
                      }}
                      className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-violet-200 cursor-pointer"
                    >
                      <option value="">Chọn ảnh Logo có sẵn...</option>
                      {artDropdownOptions.map((opt) => (
                        <option key={opt.url} value={opt.url}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-4">
                    <img
                      src={resolveMediaSrc(cfgDraft.logoUrl || DEFAULT_SITE_CONFIG.logoUrl, customMediaMap)}
                      alt="Logo Preview"
                      className="w-20 h-20 rounded-2xl object-cover border border-white/15 bg-black/30"
                    />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-white">Chế độ màu mặc định</p>
                      <select
                        value={cfgDraft.defaultTheme}
                        onChange={(e) =>
                          setCfgDraft((p) => ({
                            ...p,
                            defaultTheme: e.target.value === 'light' ? 'light' : 'dark',
                          }))
                        }
                        className="min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white cursor-pointer"
                      >
                        <option value="dark">Tối (Dark Mode)</option>
                        <option value="light">Sáng (Light Mode)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {onChangeWallpaper && (
                  <div className="space-y-2 pt-3 border-t border-white/10">
                    <p className="text-xs font-bold text-white">Hình nền Admin Desktop OS</p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {DESKTOP_WALLPAPERS.map((wp) => (
                        <button
                          key={wp.id}
                          type="button"
                          onClick={() => {
                            onChangeWallpaper(wp.id);
                            showToast('ok', `Đã đổi hình nền Desktop OS: ${wp.label}`);
                          }}
                          className={`rounded-xl overflow-hidden border-2 text-left cursor-pointer transition-all ${
                            wallpaperId === wp.id
                              ? 'border-violet-400 scale-[1.02]'
                              : 'border-white/10 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img src={wp.url} alt={wp.label} className="w-full h-14 object-cover" />
                          <p className="p-1.5 text-[10px] font-semibold text-white truncate bg-[#0D091A]">
                            {wp.label}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Lưu giao diện</span>
                </button>
              </div>
            </form>
          )}

          {/* 12. SYSTEM SETTINGS & SHOP / WALLET */}
          {activeSection === 'system' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-xl font-black text-white">Cài đặt hệ thống</h1>
                <p className="text-xs text-slate-400">
                  Tên website, giá vật phẩm trong game và quản lý ví Xu Admin.
                </p>
              </div>

              <form
                onSubmit={(e) => handleSaveSiteConfig(e, cfgDraft, 'Cập nhật cài đặt hệ thống')}
                className="rounded-2xl bg-[#16102B] border border-white/10 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Tên website *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={cfgDraft.siteName}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, siteName: e.target.value }))
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Mô tả chân trang
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={cfgDraft.footerNote}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, footerNote: e.target.value }))
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Shop Items */}
                <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-[#0D091A] border border-white/10 p-3.5 space-y-2">
                    <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5" /> Vật phẩm 1 (Bánh tráng)
                    </p>
                    <input
                      type="text"
                      value={cfgDraft.banhTrangName}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, banhTrangName: e.target.value }))
                      }
                      className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={cfgDraft.banhTrangPrice}
                      onChange={(e) =>
                        setCfgDraft((p) => ({
                          ...p,
                          banhTrangPrice: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs font-mono"
                    />
                  </div>
                  <div className="rounded-xl bg-[#0D091A] border border-white/10 p-3.5 space-y-2">
                    <p className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5" /> Vật phẩm 2 (Xe tải VN)
                    </p>
                    <input
                      type="text"
                      value={cfgDraft.truckName}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, truckName: e.target.value }))
                      }
                      className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={cfgDraft.truckPrice}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, truckPrice: Number(e.target.value) || 0 }))
                      }
                      className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#16102B] border border-white/10 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Donate & QR Code Config + Live Preview */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" />
                      <span>Cấu hình Mục Ủng Hộ & Mã QR Ngân Hàng</span>
                    </p>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfgDraft.donateEnabled !== false}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, donateEnabled: e.target.checked }))
                        }
                        className="w-4 h-4 accent-violet-500"
                      />
                      <span>Hiển thị mục Ủng Hộ ngoài Trang Chủ</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Số tài khoản (STK)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={cfgDraft.donateAccountNumber ?? '0865893937'}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, donateAccountNumber: e.target.value }))
                        }
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Tên chủ tài khoản
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={cfgDraft.donateAccountName ?? 'NGUYEN NGOC SUONG'}
                        onChange={(e) =>
                          setCfgDraft((p) => ({ ...p, donateAccountName: e.target.value }))
                        }
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs uppercase text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Ngân hàng (để tạo VietQR chuẩn)
                      </label>
                      <select
                        value={cfgDraft.donateBankBin ?? ''}
                        onChange={(e) => {
                          const bin = e.target.value;
                          const matched = VIETNAM_BANK_BINS.find((b) => b.bin === bin);
                          setCfgDraft((p) => ({
                            ...p,
                            donateBankBin: bin,
                            donateBankName: matched && matched.bin ? matched.shortName : '',
                          }));
                        }}
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white cursor-pointer"
                      >
                        {VIETNAM_BANK_BINS.map((b) => (
                          <option key={b.bin || 'generic'} value={b.bin}>
                            {b.shortName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">
                      Lời nhắn ủng hộ
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={cfgDraft.donateMessage ?? ''}
                      onChange={(e) =>
                        setCfgDraft((p) => ({ ...p, donateMessage: e.target.value }))
                      }
                      className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                    />
                  </div>

                  <DonateSupportSection
                    isDark
                    compact
                    sectionId="admin-donate-preview"
                    accountNumber={cfgDraft.donateAccountNumber || '0865893937'}
                    accountName={cfgDraft.donateAccountName || 'NGUYEN NGOC SUONG'}
                    bankBin={cfgDraft.donateBankBin || ''}
                    bankName={cfgDraft.donateBankName || ''}
                    message={cfgDraft.donateMessage || DEFAULT_SITE_CONFIG.donateMessage}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[38px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Lưu cấu hình chung</span>
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleSaveWallet}
                className="rounded-2xl bg-[#16102B] border border-amber-400/25 p-5 space-y-3"
              >
                <p className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Ví Xu & Kho vật phẩm của Admin
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">Số Xu hiện có</label>
                    <input
                      type="number"
                      min={0}
                      max={100000000}
                      value={walletDraft.coins}
                      onChange={(e) =>
                        setWalletDraft((p) => ({ ...p, coins: Number(e.target.value) || 0 }))
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">Xe tải VN</label>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={walletDraft.truckItems}
                      onChange={(e) =>
                        setWalletDraft((p) => ({
                          ...p,
                          truckItems: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">Bánh tráng</label>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={walletDraft.banhTrangItems}
                      onChange={(e) =>
                        setWalletDraft((p) => ({
                          ...p,
                          banhTrangItems: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs font-mono"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="min-h-[36px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Cập nhật ví Admin
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 13. RBAC & SECURITY */}
          {activeSection === 'rbac' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-black text-white">
                  Phân quyền & Bảo mật RBAC
                </h1>
                <p className="text-xs text-slate-400">
                  Danh sách tài khoản Quản trị viên cấp cao được Firestore Rules bảo vệ nghiêm ngặt.
                </p>
              </div>

              <div className="rounded-2xl bg-[#16102B] border border-emerald-400/25 p-4 space-y-3">
                <p className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  Danh sách Quản trị viên xác thực (Verified Admins)
                </p>
                <div className="space-y-2">
                  {ADMIN_EMAILS.map((email) => (
                    <div
                      key={email}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#0D091A] p-3 border border-white/10 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <Crown className="w-4 h-4 text-amber-300" />
                        <div>
                          <p className="font-bold text-white">{email}</p>
                          <p className="text-[11px] text-slate-400">
                            {email === DEVELOPER_EMAIL
                              ? 'Chủ sở hữu tối cao (@dsphu) · Toàn quyền hệ thống'
                              : 'Quản trị viên Web được ủy quyền'}
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                        email_verified == true
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#16102B] border border-white/10 p-4 space-y-2 text-xs text-slate-300">
                <p className="font-bold text-white flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-violet-400" />
                  Cơ chế phòng vệ Firestore Rules đang kích hoạt:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-300">
                  <li>Chặn người dùng thường tự nâng cấp trường <code>role</code> hoặc <code>accountStatus</code>.</li>
                  <li>Chặn mọi truy cập đọc/ghi trái phép vào <code>/adminLogs</code>, <code>/siteConfig</code>, <code>/catalogGames</code>.</li>
                  <li>Cách ly email cá nhân tại <code>/users/&#123;uid&#125;/private/account</code> chỉ chủ tài khoản đọc được.</li>
                  <li>Kiểm tra định dạng URL an toàn (<code>https://</code>, <code>http://</code>, <code>/</code>) chống XSS.</li>
                </ul>
              </div>
            </div>
          )}

          {/* 14. TOOLS & UTILITIES */}
          {activeSection === 'tools' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-black text-white">Công cụ & Tiện ích</h1>
                <p className="text-xs text-slate-400">
                  Làm mới bộ nhớ đệm, sao lưu dữ liệu hoặc khôi phục cấu hình mặc định.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={async () => {
                    await onCatalogChanged();
                    await onReviewsChanged();
                    await loadUsers();
                    await loadLogs();
                    showToast('ok', 'Đã đồng bộ toàn bộ dữ liệu từ Firestore.');
                  }}
                  className="rounded-2xl bg-[#16102B] border border-white/10 hover:border-violet-400/50 p-4 text-left space-y-1 cursor-pointer"
                >
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-sky-400" /> Đồng bộ lại toàn bộ Firestore
                  </p>
                  <p className="text-xs text-slate-400">
                    Tải mới danh sách game, bình luận, bảng xếp hạng và nhật ký.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleExportReport}
                  className="rounded-2xl bg-[#16102B] border border-white/10 hover:border-violet-400/50 p-4 text-left space-y-1 cursor-pointer"
                >
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-400" /> Sao lưu dữ liệu JSON
                  </p>
                  <p className="text-xs text-slate-400">
                    Tải về toàn bộ cấu hình website, game, người dùng và nhật ký.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCfgDraft(DEFAULT_SITE_CONFIG);
                    handleSaveSiteConfig(
                      undefined,
                      DEFAULT_SITE_CONFIG,
                      'Khôi phục cấu hình mặc định'
                    );
                  }}
                  className="rounded-2xl bg-[#16102B] border border-white/10 hover:border-amber-400/50 p-4 text-left space-y-1 cursor-pointer"
                >
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <RotateCcw className="w-4 h-4 text-amber-400" /> Khôi phục cấu hình mặc định
                  </p>
                  <p className="text-xs text-slate-400">
                    Đưa tên trang, mô tả và giá vật phẩm về thiết lập ban đầu.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={onGoToPortal}
                  className="rounded-2xl bg-[#16102B] border border-white/10 hover:border-violet-400/50 p-4 text-left space-y-1 cursor-pointer"
                >
                  <p className="text-sm font-bold text-white flex items-center gap-2">
                    <ExternalLink className="w-4 h-4 text-violet-400" /> Mở trang chủ Zì Nè Games
                  </p>
                  <p className="text-xs text-slate-400">
                    Kiểm tra giao diện thực tế sau khi chỉnh sửa nội dung.
                  </p>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* PREVIEW MODAL 1: UPLOADED IMAGE PREVIEW BEFORE SAVING TO MEDIA LIBRARY */}
      {pendingUpload && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#16102B] border border-violet-400/40 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-black text-white">
                  Xem trước ảnh trước khi lưu
                </h2>
                <p className="text-[11px] text-slate-400">
                  {pendingUpload.compressed.width}×{pendingUpload.compressed.height} px ·{' '}
                  {(pendingUpload.compressed.sizeBytes / 1024).toFixed(1)} KB (đã tối ưu)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingUpload(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#0D091A] border border-white/10 p-2 flex items-center justify-center max-h-72 overflow-hidden">
              <img
                src={pendingUpload.compressed.dataUrl}
                alt="Xem trước ảnh tải lên"
                className="max-h-64 w-auto object-contain rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Tên ảnh trong Thư viện Media
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={pendingUpload.assetName}
                  onChange={(e) =>
                    setPendingUpload((p) => (p ? { ...p, assetName: e.target.value } : p))
                  }
                  className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Phân loại
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={pendingUpload.category}
                  onChange={(e) =>
                    setPendingUpload((p) => (p ? { ...p, category: e.target.value } : p))
                  }
                  className="w-full min-h-[36px] px-3 rounded-xl bg-[#0D091A] border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setPendingUpload(null)}
                className="min-h-[38px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={uploadBusy}
                onClick={handleConfirmPendingUpload}
                className="min-h-[38px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{uploadBusy ? 'Đang lưu ảnh...' : 'Xác nhận Lưu & Áp dụng'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL 2: GAME CARD & DETAIL PREVIEW BEFORE SAVING */}
      {showGamePreSavePreview && editingGame && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-xl rounded-2xl bg-[#16102B] border border-amber-400/40 p-5 space-y-4 shadow-2xl my-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-black text-white">
                Xem trước Game trước khi lưu
              </h2>
              <button
                type="button"
                onClick={() => setShowGamePreSavePreview(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-3xl bg-[#B80D0D] p-4 text-white space-y-3 shadow-xl">
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-900 border border-white/20">
                <img
                  src={resolveMediaSrc(editingGame.coverSrc, customMediaMap)}
                  alt={editingGame.title}
                  className={`w-full h-full ${
                    editingGame.bannerFit === 'contain' ? 'object-contain' : 'object-cover'
                  }`}
                />
                {editingGame.bannerBadgeText && (
                  <span
                    className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-black text-slate-950"
                    style={{ backgroundColor: editingGame.bannerAccentColor || '#FBBF24' }}
                  >
                    {editingGame.bannerBadgeText}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <img
                  src={resolveMediaSrc(editingGame.iconSrc, customMediaMap)}
                  alt="Icon"
                  className="w-12 h-12 rounded-xl object-cover border border-white/25 shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-base font-extrabold truncate">
                    Tên Game: {editingGame.title || 'Chưa đặt tên'}
                  </p>
                  <p className="text-xs text-white/90 line-clamp-2">
                    Mô Tả: {editingGame.shortDescription || 'Chưa có mô tả ngắn'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowGamePreSavePreview(false)}
                className="min-h-[38px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Quay lại sửa
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={commitSaveGame}
                className="min-h-[38px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busy ? 'Đang lưu...' : 'Xác nhận Lưu Trò Chơi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL 3: PORTAL HERO + AD BANNER + DONATE PREVIEW BEFORE SAVING */}
      {showPagesPreSavePreview && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-[#16102B] border border-amber-400/40 p-5 space-y-4 shadow-2xl my-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-black text-white">
                Xem trước Banner Trang Chủ & Quảng Cáo trước khi lưu
              </h2>
              <button
                type="button"
                onClick={() => setShowPagesPreSavePreview(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-white p-4 space-y-3 text-slate-900">
              <div className="relative rounded-2xl bg-[#B80D0D] px-4 py-4 text-white overflow-hidden text-center">
                {cfgDraft.heroBannerUrl && (
                  <img
                    src={resolveMediaSrc(cfgDraft.heroBannerUrl, customMediaMap)}
                    alt=""
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-50"
                  />
                )}
                <div className="relative z-10">
                  {cfgDraft.heroTitlePrefix && (
                    <p className="text-[10px] font-extrabold uppercase text-amber-200">
                      {cfgDraft.heroTitlePrefix}
                    </p>
                  )}
                  <p className="font-display text-lg font-black uppercase">
                    CHỌN TRÒ CHƠI MÀ BẠN THÍCH !!!
                  </p>
                </div>
              </div>

              {cfgDraft.adBannerEnabled !== false && (
                <div
                  className="relative rounded-2xl overflow-hidden p-4 text-white"
                  style={{
                    background: `linear-gradient(115deg, #7C0909 0%, ${
                      cfgDraft.adBannerAccentColor || '#D97706'
                    } 100%)`,
                  }}
                >
                  {cfgDraft.adBannerImageUrl && (
                    <img
                      src={resolveMediaSrc(cfgDraft.adBannerImageUrl, customMediaMap)}
                      alt=""
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">
                        {cfgDraft.adBannerBadgeText || 'QUẢNG CÁO'}
                      </span>
                      <p className="font-black text-sm mt-1">
                        {cfgDraft.adBannerTitle || 'Ưu đãi Tết 2026'}
                      </p>
                      <p className="text-xs text-amber-100/90">{cfgDraft.adBannerSubtitle}</p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-amber-300 text-slate-950 text-xs font-black shrink-0">
                      {cfgDraft.adBannerCtaLabel || 'Khám Phá Ngay'} →
                    </span>
                  </div>
                </div>
              )}

              <p className="text-center text-[11px] font-bold text-slate-500">
                {cfgDraft.footerNote}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowPagesPreSavePreview(false)}
                className="min-h-[38px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Quay lại sửa
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await handleSaveSiteConfig(undefined, cfgDraft, 'Cập nhật nội dung trang & Banner');
                  setShowPagesPreSavePreview(false);
                }}
                className="min-h-[38px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busy ? 'Đang lưu...' : 'Xác nhận Lưu Trang'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
