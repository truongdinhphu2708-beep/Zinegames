import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  Monitor,
  Power,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Users,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { CatalogGame } from '../../data/gameCatalog';
import { CustomMediaAsset, GameStats, SitePortalConfig } from '../../types';
import {
  checkSystemHealth,
  GlobalCatalogReview,
  REAL_MEDIA_LIBRARY,
  SystemDiagnosticResult,
} from '../../utils/adminSync';
import { ADMIN_EMAILS, formatAtHandle, getHandleInitials, isWebAdmin } from '../../utils/handleUtils';
import { playUiSound } from '../../utils/soundEffects';
import {
  AdminControlDashboard,
  AdminDashboardSection,
  AdminGoogleUserSummary,
  DESKTOP_WALLPAPERS,
} from './AdminControlDashboard';

const DESKTOP_WALLPAPER_STORAGE_KEY = 'zine_admin_desktop_wallpaper_v1';

export type DesktopAppId =
  | 'admin-web'
  | 'portal-home'
  | 'users'
  | 'content'
  | 'media'
  | 'analytics'
  | 'reviews'
  | 'system'
  | 'monitor'
  | 'logs'
  | 'rbac'
  | 'help';

interface DesktopWindowState {
  id: string;
  appId: DesktopAppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minimized: boolean;
  maximized: boolean;
  zIndex: number;
  section?: AdminDashboardSection;
}

interface AdminDesktopOSProps {
  googleUser: AdminGoogleUserSummary | null;
  siteConfig: SitePortalConfig;
  catalogGames: CatalogGame[];
  globalReviews: GlobalCatalogReview[];
  gameStatsById?: Record<string, GameStats>;
  customMediaAssets?: CustomMediaAsset[];
  adminCoins: number;
  adminTruckItems: number;
  adminBanhTrangItems: number;
  initialEditGameId?: string | null;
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
  onGoogleSignOut?: () => void;
}

interface DesktopAppMeta {
  id: DesktopAppId;
  label: string;
  shortLabel: string;
  gradient: string;
  icon: React.FC<{ className?: string }>;
  section?: AdminDashboardSection;
}

const DESKTOP_APPS: DesktopAppMeta[] = [
  {
    id: 'admin-web',
    label: 'Admin Web',
    shortLabel: 'Admin Web',
    gradient: 'from-[#7C3AED] to-[#4C1D95]',
    icon: Crown,
    section: 'overview',
  },
  {
    id: 'portal-home',
    label: 'This PC (Trang chủ)',
    shortLabel: 'Trang chủ',
    gradient: 'from-sky-500 to-blue-700',
    icon: Monitor,
  },
  {
    id: 'users',
    label: 'Quản lý Người dùng',
    shortLabel: 'Người dùng',
    gradient: 'from-cyan-500 to-blue-600',
    icon: Users,
    section: 'users',
  },
  {
    id: 'content',
    label: 'Quản lý Nội dung',
    shortLabel: 'Nội dung',
    gradient: 'from-amber-400 to-orange-600',
    icon: FileText,
    section: 'content',
  },
  {
    id: 'media',
    label: 'Thư viện Media',
    shortLabel: 'Media',
    gradient: 'from-emerald-400 to-teal-600',
    icon: ImageIcon,
    section: 'media',
  },
  {
    id: 'analytics',
    label: 'Thống kê Báo cáo',
    shortLabel: 'Thống kê',
    gradient: 'from-indigo-500 to-violet-700',
    icon: BarChart3,
    section: 'analytics',
  },
  {
    id: 'reviews',
    label: 'Bình luận Đánh giá',
    shortLabel: 'Đánh giá',
    gradient: 'from-rose-500 to-pink-700',
    icon: MessageSquare,
    section: 'reviews',
  },
  {
    id: 'system',
    label: 'Cài đặt Hệ thống',
    shortLabel: 'Cài đặt',
    gradient: 'from-slate-500 to-slate-700',
    icon: Settings,
    section: 'system',
  },
  {
    id: 'monitor',
    label: 'Giám sát Hệ thống',
    shortLabel: 'Giám sát',
    gradient: 'from-emerald-500 to-cyan-700',
    icon: Activity,
  },
  {
    id: 'logs',
    label: 'Nhật ký Hoạt động',
    shortLabel: 'Nhật ký',
    gradient: 'from-purple-500 to-indigo-700',
    icon: Clock,
    section: 'logs',
  },
  {
    id: 'rbac',
    label: 'Phân quyền RBAC',
    shortLabel: 'Bảo mật',
    gradient: 'from-emerald-600 to-green-800',
    icon: Shield,
    section: 'rbac',
  },
  {
    id: 'help',
    label: 'Trợ giúp',
    shortLabel: 'Trợ giúp',
    gradient: 'from-blue-500 to-indigo-600',
    icon: HelpCircle,
  },
];

// Circular Progress Ring for System Monitor Window
const GaugeRing: React.FC<{
  percent: number;
  label: string;
  valueText: string;
  subText: string;
  strokeColor: string;
}> = ({ percent, label, valueText, subText, strokeColor }) => {
  const r = 34;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(4, Math.min(100, percent));
  const offset = c - (clamped / 100) * c;
  return (
    <div className="rounded-2xl bg-[#141A2E] border border-white/10 p-3.5 flex flex-col items-center text-center space-y-1.5">
      <div className="relative w-20 h-20 flex items-center justify-center">
        <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="7"
          />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold text-slate-400 uppercase">{label}</span>
          <span className="text-sm font-black font-mono text-white tabular-nums">{valueText}</span>
        </div>
      </div>
      <p className="text-[11px] font-semibold text-slate-300">{subText}</p>
    </div>
  );
};

export const AdminDesktopOS: React.FC<AdminDesktopOSProps> = ({
  googleUser,
  siteConfig,
  catalogGames,
  globalReviews,
  gameStatsById = {},
  customMediaAssets = [],
  adminCoins,
  adminTruckItems,
  adminBanhTrangItems,
  initialEditGameId = null,
  onClearInitialEditGame,
  onSiteConfigUpdated,
  onCatalogChanged,
  onReviewsChanged,
  onAdjustAdminWallet,
  onGoToPortal,
  onGoogleSignOut,
}) => {
  const isAuthorizedAdmin = isWebAdmin(googleUser?.email, googleUser?.emailVerified);
  const adminHandle = formatAtHandle(googleUser?.displayName || '@dsphu', googleUser?.email);

  const [wallpaperId, setWallpaperId] = useState<string>(() => {
    if (typeof window === 'undefined') return DESKTOP_WALLPAPERS[0].id;
    return window.localStorage.getItem(DESKTOP_WALLPAPER_STORAGE_KEY) || DESKTOP_WALLPAPERS[0].id;
  });

  const activeWallpaper = useMemo(
    () => DESKTOP_WALLPAPERS.find((w) => w.id === wallpaperId) ?? DESKTOP_WALLPAPERS[0],
    [wallpaperId]
  );

  const handleChangeWallpaper = useCallback((id: string) => {
    setWallpaperId(id);
    try {
      window.localStorage.setItem(DESKTOP_WALLPAPER_STORAGE_KEY, id);
    } catch {
      // Ignore storage error
    }
  }, []);

  const [selectedIconId, setSelectedIconId] = useState<DesktopAppId | null>(null);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [startSearch, setStartSearch] = useState('');
  const [lockedScreen, setLockedScreen] = useState(false);
  const [showStatusToast, setShowStatusToast] = useState(true);
  const [zCounter, setZCounter] = useState(20);

  // Live clock
  const [nowDate, setNowDate] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  // System Monitor diagnostic telemetry
  const [health, setHealth] = useState<SystemDiagnosticResult | null>(null);
  const [healthHistory, setHealthHistory] = useState<number[]>([]);
  const [monitorBusy, setMonitorBusy] = useState(false);

  const refreshMonitor = useCallback(async () => {
    setMonitorBusy(true);
    try {
      const res = await checkSystemHealth();
      setHealth(res);
      setHealthHistory((prev) => [...prev.slice(-9), res.firestoreLatencyMs]);
    } finally {
      setMonitorBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    refreshMonitor();
  }, [isAuthorizedAdmin, refreshMonitor]);

  // Initial Windows State
  const [windows, setWindows] = useState<DesktopWindowState[]>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 780;
    const isNarrow = vw < 900;

    if (initialEditGameId) {
      return [
        {
          id: 'win-content-edit',
          appId: 'content',
          title: 'Quản lý Nội dung — Chỉnh sửa Trò chơi',
          x: isNarrow ? 8 : 110,
          y: isNarrow ? 8 : 36,
          width: isNarrow ? vw - 16 : Math.min(1060, vw - 140),
          height: isNarrow ? vh - 72 : Math.min(660, vh - 96),
          minimized: false,
          maximized: isNarrow,
          zIndex: 20,
          section: 'content',
        },
      ];
    }

    return [
      {
        id: 'win-admin-web',
        appId: 'admin-web',
        title: 'ADMIN CONTROL — Quản trị Hệ thống Web',
        x: isNarrow ? 8 : Math.max(120, Math.round((vw - Math.min(1080, vw - 180)) / 2)),
        y: isNarrow ? 8 : 34,
        width: isNarrow ? vw - 16 : Math.min(1080, vw - 180),
        height: isNarrow ? vh - 72 : Math.min(640, vh - 104),
        minimized: false,
        maximized: false,
        zIndex: 20,
        section: 'overview',
      },
    ];
  });

  const bringToFront = useCallback(
    (winId: string) => {
      setZCounter((prevZ) => {
        const nextZ = prevZ + 1;
        setWindows((prevWins) =>
          prevWins.map((w) =>
            w.id === winId ? { ...w, zIndex: nextZ, minimized: false } : w
          )
        );
        return nextZ;
      });
    },
    []
  );

  const openAppWindow = useCallback(
    (appId: DesktopAppId) => {
      playUiSound('select');
      setStartMenuOpen(false);

      if (appId === 'portal-home') {
        onGoToPortal();
        return;
      }

      const meta = DESKTOP_APPS.find((a) => a.id === appId);
      if (!meta) return;

      const existing = windows.find((w) => w.appId === appId);
      if (existing) {
        bringToFront(existing.id);
        return;
      }

      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 780;
      const isNarrow = vw < 900;
      const offset = (windows.length % 5) * 26;

      const defaultW =
        appId === 'monitor' || appId === 'help'
          ? Math.min(540, vw - 32)
          : Math.min(1040, vw - 170);
      const defaultH =
        appId === 'monitor' || appId === 'help'
          ? Math.min(440, vh - 110)
          : Math.min(620, vh - 100);

      setZCounter((prevZ) => {
        const nextZ = prevZ + 1;
        const newWin: DesktopWindowState = {
          id: `win-${appId}-${Date.now()}`,
          appId,
          title: meta.label,
          x: isNarrow ? 8 : Math.min(vw - defaultW - 24, 150 + offset),
          y: isNarrow ? 8 : Math.min(vh - defaultH - 72, 36 + offset),
          width: isNarrow ? vw - 16 : defaultW,
          height: isNarrow ? vh - 72 : defaultH,
          minimized: false,
          maximized: isNarrow,
          zIndex: nextZ,
          section: meta.section,
        };
        setWindows((prev) => [...prev, newWin]);
        return nextZ;
      });
    },
    [bringToFront, onGoToPortal, windows]
  );

  const closeWindow = useCallback((winId: string) => {
    playUiSound('tap');
    setWindows((prev) => prev.filter((w) => w.id !== winId));
  }, []);

  const toggleMinimizeWindow = useCallback((winId: string) => {
    playUiSound('tap');
    setWindows((prev) =>
      prev.map((w) => (w.id === winId ? { ...w, minimized: !w.minimized } : w))
    );
  }, []);

  const toggleMaximizeWindow = useCallback((winId: string) => {
    playUiSound('tap');
    setZCounter((prevZ) => {
      const nextZ = prevZ + 1;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === winId
            ? { ...w, maximized: !w.maximized, minimized: false, zIndex: nextZ }
            : w
        )
      );
      return nextZ;
    });
  }, []);

  // Drag Window Pointer Handling
  const dragRef = useRef<{
    winId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === drag.winId
            ? {
                ...w,
                x: Math.max(-w.width + 120, Math.min(window.innerWidth - 120, drag.origX + dx)),
                y: Math.max(0, Math.min(window.innerHeight - 90, drag.origY + dy)),
              }
            : w
        )
      );
    };

    const onPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const startDrag = (e: React.PointerEvent, win: DesktopWindowState) => {
    if (win.maximized) return;
    if ((e.target as HTMLElement).closest('button')) return;
    bringToFront(win.id);
    dragRef.current = {
      winId: win.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
  };

  // RBAC Guard
  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0E1A] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#151A2E] border border-rose-500/35 p-7 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/40 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-8 h-8 text-rose-400" />
          </div>
          <h1 className="font-display text-2xl font-black">Không Có Quyền Truy Cập</h1>
          <p className="text-sm text-slate-300">
            Môi trường <strong>Admin Desktop OS</strong> chỉ mở cho Quản trị viên đã xác minh ({ADMIN_EMAILS.join(', ')}).
          </p>
          <button
            type="button"
            onClick={onGoToPortal}
            className="min-h-[44px] px-6 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold cursor-pointer"
          >
            Quay về ZINEGAMES
          </button>
        </div>
      </div>
    );
  }

  const filteredStartApps = DESKTOP_APPS.filter(
    (app) =>
      !startSearch.trim() ||
      app.label.toLowerCase().includes(startSearch.trim().toLowerCase())
  );

  const timeFormatted = nowDate.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateFormatted = nowDate.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const renderWindowBody = (win: DesktopWindowState) => {
    if (win.appId === 'monitor') {
      const storageUsedPct = Math.min(92, Math.max(12, REAL_MEDIA_LIBRARY.length * 2 + catalogGames.length));
      const latencyScore = health ? Math.min(100, Math.max(8, Math.round(health.firestoreLatencyMs / 4))) : 0;
      const sparkPoints =
        healthHistory.length >= 2
          ? healthHistory
              .map((v, idx) => {
                const x = (idx / Math.max(1, healthHistory.length - 1)) * 280;
                const y = 44 - Math.min(38, Math.max(6, v * 0.28));
                return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(' ')
          : healthHistory.length === 1
          ? `M0,${(44 - Math.min(38, Math.max(6, healthHistory[0] * 0.28))).toFixed(1)} L280,${(44 - Math.min(38, Math.max(6, healthHistory[0] * 0.28))).toFixed(1)}`
          : 'M0,40 L280,40';

      return (
        <div className="h-full bg-[#0E1324] text-white p-4 sm:p-5 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-black">Giám sát Hệ thống Trực tiếp</h2>
              <p className="text-xs text-slate-400">
                Đo độ trễ Firestore, tình trạng tài nguyên và kết nối mạng thực tế.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshMonitor}
              disabled={monitorBusy}
              className="min-h-[34px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${monitorBusy ? 'animate-spin' : ''}`} />
              <span>Đo lại</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <GaugeRing
              percent={latencyScore}
              label="API"
              valueText={health ? `${health.firestoreLatencyMs}ms` : '...'}
              subText="Độ trễ Firestore"
              strokeColor="#38BDF8"
            />
            <GaugeRing
              percent={storageUsedPct}
              label="MEDIA"
              valueText={`${REAL_MEDIA_LIBRARY.length}`}
              subText="Tệp nội bộ"
              strokeColor="#34D399"
            />
            <GaugeRing
              percent={Math.min(100, catalogGames.length * 7)}
              label="GAMES"
              valueText={`${catalogGames.length}`}
              subText="Trò chơi CMS"
              strokeColor="#FBBF24"
            />
          </div>

          <div className="rounded-2xl bg-[#141A2E] border border-white/10 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">Biểu đồ phản hồi Firestore (ms)</span>
              <span className="text-emerald-400 font-mono font-bold">
                {health?.online !== false ? '● Trực tuyến' : '● Ngoại tuyến'}
              </span>
            </div>
            <svg viewBox="0 0 280 50" className="w-full h-14">
              <path d={sparkPoints} fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-slate-300 pt-1 border-t border-white/10">
              <span>Games DB: {health?.catalogCount ?? catalogGames.length}</span>
              <span>Reviews DB: {health?.reviewsCount ?? globalReviews.length}</span>
              <span>Players DB: {health?.leaderboardCount ?? 0}</span>
            </div>
          </div>
        </div>
      );
    }

    if (win.appId === 'help') {
      return (
        <div className="h-full bg-[#0E1324] text-white p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
          <h2 className="font-display text-lg font-black text-violet-300">
            Hướng dẫn Admin Desktop OS
          </h2>
          <div className="rounded-2xl bg-[#141A2E] border border-white/10 p-4 space-y-2 text-slate-200">
            <p>• <strong>Mở ứng dụng:</strong> Nhấp đúp chuột (hoặc chạm 1 lần trên di động) vào biểu tượng trên màn hình Desktop hoặc trong Start Menu.</p>
            <p>• <strong>Quản lý cửa sổ:</strong> Kéo thanh tiêu đề để di chuyển, dùng nút Thu nhỏ (_), Phóng to (□) hoặc Đóng (×).</p>
            <p>• <strong>Tìm kiếm nhanh:</strong> Nhấn <code>Ctrl + K</code> bên trong cửa sổ Admin Web để tìm và nhảy thẳng tới game, người dùng hoặc cài đặt.</p>
            <p>• <strong>Quay lại Website:</strong> Nhấp biểu tượng <em>This PC (Trang chủ)</em> hoặc nút <em>Trang chủ</em> ở thanh trên cùng.</p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onGoToPortal}
              className="min-h-[38px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Mở Trang Chủ ZINEGAMES</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <AdminControlDashboard
        googleUser={googleUser}
        siteConfig={siteConfig}
        catalogGames={catalogGames}
        globalReviews={globalReviews}
        gameStatsById={gameStatsById}
        customMediaAssets={customMediaAssets}
        adminCoins={adminCoins}
        adminTruckItems={adminTruckItems}
        adminBanhTrangItems={adminBanhTrangItems}
        initialSection={win.section ?? 'overview'}
        initialEditGameId={win.appId === 'content' ? initialEditGameId : null}
        wallpaperId={wallpaperId}
        onChangeWallpaper={handleChangeWallpaper}
        onClearInitialEditGame={onClearInitialEditGame}
        onSiteConfigUpdated={onSiteConfigUpdated}
        onCatalogChanged={onCatalogChanged}
        onReviewsChanged={onReviewsChanged}
        onAdjustAdminWallet={onAdjustAdminWallet}
        onGoToPortal={onGoToPortal}
        onExitToDesktop={() => toggleMinimizeWindow(win.id)}
        onGoogleSignOut={onGoogleSignOut}
        compactMode
      />
    );
  };

  return (
    <div
      onClick={() => {
        setSelectedIconId(null);
        setStartMenuOpen(false);
      }}
      className="relative w-screen h-screen overflow-hidden bg-[#060914] text-white select-none"
    >
      {/* FULLSCREEN VIETNAMESE SCENIC WALLPAPER */}
      <img
        src={activeWallpaper.url}
        alt={activeWallpaper.label}
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#070B19]/75 via-[#0B1024]/45 to-[#060914]/85 pointer-events-none" />

      {/* Subtle Floating Vietnam Flag Emblem in Sky Area */}
      <div className="hidden md:flex items-center gap-2 absolute top-5 right-6 z-0 opacity-85 pointer-events-none">
        <div className="px-3 py-1.5 rounded-full bg-black/45 border border-white/15 backdrop-blur-sm flex items-center gap-2 text-xs font-bold text-amber-200">
          <span className="inline-flex w-5 h-3.5 rounded-[2px] bg-[#DA251D] items-center justify-center text-[#FFFF00] text-[9px] leading-none">
            ★
          </span>
          <span>Zì Nè Admin Desktop OS</span>
        </div>
      </div>

      {/* DESKTOP TOP-RIGHT HEALTH TOAST (Screenshot #2) */}
      {showStatusToast && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="hidden sm:flex items-center justify-between gap-3 absolute top-14 right-5 z-30 w-80 rounded-2xl bg-[#101628]/90 backdrop-blur-md border border-emerald-400/35 px-4 py-3 shadow-2xl"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Hệ thống hoạt động tốt!</p>
              <p className="text-[11px] text-slate-300 truncate">
                Website đang hoạt động bình thường{health ? ` · ${health.firestoreLatencyMs}ms` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowStatusToast(false)}
            aria-label="Đóng thông báo"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* LEFT DESKTOP ICON GRID */}
      <div className="relative z-10 p-3 sm:p-4 grid grid-flow-col grid-rows-6 gap-2.5 w-fit max-h-[calc(100vh-64px)]">
        {DESKTOP_APPS.map((app) => {
          const Icon = app.icon;
          const selected = selectedIconId === app.id;
          return (
            <button
              key={app.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIconId(app.id);
                // On mobile/touch screens, single tap opens immediately for convenience
                if (window.innerWidth < 768) {
                  openAppWindow(app.id);
                }
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openAppWindow(app.id);
              }}
              title={`Nhấp đúp để mở ${app.label}`}
              className={`w-[84px] sm:w-[92px] p-2 rounded-xl flex flex-col items-center gap-1.5 text-center cursor-pointer transition-all ${
                selected
                  ? 'bg-white/20 ring-1 ring-white/40 backdrop-blur-sm'
                  : 'hover:bg-white/10'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${app.gradient} flex items-center justify-center shadow-lg border border-white/25`}
              >
                <Icon className="w-6 h-6 text-white drop-shadow" />
              </div>
              <span className="text-[11px] font-semibold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] line-clamp-2">
                {app.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* OPEN FLOATING OS WINDOWS */}
      {windows
        .filter((w) => !w.minimized)
        .map((win) => {
          const style: React.CSSProperties = win.maximized
            ? {
                left: 0,
                top: 0,
                width: '100vw',
                height: 'calc(100vh - 52px)',
                zIndex: win.zIndex,
              }
            : {
                left: win.x,
                top: win.y,
                width: win.width,
                height: win.height,
                zIndex: win.zIndex,
              };

          return (
            <section
              key={win.id}
              style={style}
              onClick={(e) => {
                e.stopPropagation();
                bringToFront(win.id);
              }}
              className={`fixed flex flex-col overflow-hidden bg-[#0D091A] border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.72)] ${
                win.maximized ? 'rounded-none' : 'rounded-2xl'
              }`}
            >
              {/* Draggable Window Titlebar */}
              <div
                onPointerDown={(e) => startDrag(e, win)}
                onDoubleClick={() => toggleMaximizeWindow(win.id)}
                className="h-10 px-3.5 bg-[#13192D] border-b border-white/10 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing shrink-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Crown className="w-4 h-4 text-violet-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-100 truncate">{win.title}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMinimizeWindow(win.id)}
                    aria-label="Thu nhỏ"
                    className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMaximizeWindow(win.id)}
                    aria-label={win.maximized ? 'Khôi phục kích thước' : 'Phóng to'}
                    className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                  >
                    {win.maximized ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeWindow(win.id)}
                    aria-label="Đóng cửa sổ"
                    className="w-7 h-7 rounded-lg hover:bg-rose-600 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Window Body */}
              <div className="flex-1 min-h-0 overflow-hidden">{renderWindowBody(win)}</div>
            </section>
          );
        })}

      {/* START MENU POPUP (Screenshot #2 Bottom-Left) */}
      {startMenuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed left-3 bottom-16 z-50 w-[340px] sm:w-[390px] rounded-2xl bg-[#11162B]/95 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden"
        >
          <div className="p-4 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={startSearch}
                onChange={(e) => setStartSearch(e.target.value)}
                placeholder="Tìm ứng dụng quản trị..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#090D1C] border border-white/10 text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">Ứng dụng chính</span>
                <span className="text-[11px] text-violet-300">
                  {filteredStartApps.length} ứng dụng
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-56 overflow-y-auto">
                {filteredStartApps.map((app) => {
                  const Icon = app.icon;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => openAppWindow(app.id)}
                      className="p-2 rounded-xl hover:bg-white/10 flex flex-col items-center gap-1.5 text-center cursor-pointer"
                    >
                      <span
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${app.gradient} flex items-center justify-center shadow`}
                      >
                        <Icon className="w-5 h-5 text-white" />
                      </span>
                      <span className="text-[10px] font-semibold text-slate-200 line-clamp-2 leading-tight">
                        {app.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* System Quick Controls */}
            <div className="pt-2 border-t border-white/10 space-y-1 text-xs">
              <button
                type="button"
                onClick={() => openAppWindow('system')}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-slate-200 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-400" />
                <span>Cài đặt chung & Giao diện</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartMenuOpen(false);
                  setLockedScreen(true);
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-slate-200 cursor-pointer"
              >
                <Lock className="w-4 h-4 text-amber-300" />
                <span>Khóa màn hình Desktop</span>
              </button>
              <button
                type="button"
                onClick={onGoToPortal}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-sky-300 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Về Trang Chủ ZINEGAMES</span>
              </button>
            </div>
          </div>

          {/* Start Footer */}
          <div className="px-4 py-2.5 bg-[#0A0E1D] border-t border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center text-xs font-bold">
                {getHandleInitials(adminHandle)}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-white">{adminHandle}</p>
                <p className="text-[10px] text-slate-400">Quản trị viên</p>
              </div>
            </div>
            {onGoogleSignOut && (
              <button
                type="button"
                onClick={onGoogleSignOut}
                title="Đăng xuất Google"
                className="p-2 rounded-xl hover:bg-rose-500/20 text-rose-400 cursor-pointer"
              >
                <Power className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* LOCK SCREEN OVERLAY */}
      {lockedScreen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[100] bg-[#070B1A]/90 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center space-y-5"
        >
          <p className="font-display text-5xl sm:text-6xl font-black tracking-tight tabular-nums">
            {timeFormatted}
          </p>
          <p className="text-sm text-slate-300">{dateFormatted}</p>
          <div className="w-20 h-20 rounded-full bg-violet-600 border-4 border-violet-300/40 flex items-center justify-center text-2xl font-black shadow-xl">
            {getHandleInitials(adminHandle)}
          </div>
          <div className="space-y-1">
            <p className="font-display text-lg font-bold text-white">{adminHandle}</p>
            <p className="text-xs text-violet-300">Phiên làm việc Admin đã được khóa tạm thời</p>
          </div>
          <button
            type="button"
            onClick={() => {
              playUiSound('select');
              setLockedScreen(false);
            }}
            className="min-h-[44px] px-6 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <Sparkles className="w-4 h-4" />
            <span>Mở khóa Desktop</span>
          </button>
        </div>
      )}

      {/* WINDOWS 11-STYLE TASKBAR */}
      <footer
        onClick={(e) => e.stopPropagation()}
        className="fixed bottom-0 inset-x-0 h-[52px] z-40 bg-[#0A0F1E]/90 backdrop-blur-xl border-t border-white/10 px-3 flex items-center justify-between gap-2"
      >
        {/* Left Weather / Status */}
        <div className="hidden md:flex items-center gap-2 px-2 text-xs text-slate-300 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="font-semibold">VN · Hoạt động</span>
        </div>

        {/* Center Start + Search + Pinned & Open Windows */}
        <div className="flex items-center gap-1.5 overflow-x-auto mx-auto">
          <button
            type="button"
            onClick={() => {
              playUiSound('tap');
              setStartMenuOpen((v) => !v);
            }}
            aria-label="Mở Start Menu"
            title="Start Menu"
            className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
              startMenuOpen ? 'bg-violet-600 text-white' : 'hover:bg-white/10 text-sky-400'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
              <rect x="2" y="2" width="9" height="9" rx="1.5" />
              <rect x="13" y="2" width="9" height="9" rx="1.5" />
              <rect x="2" y="13" width="9" height="9" rx="1.5" />
              <rect x="13" y="13" width="9" height="9" rx="1.5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(true);
            }}
            aria-label="Tìm ứng dụng"
            title="Tìm kiếm"
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-white/10 mx-1 shrink-0" />

          {/* Pinned & Active Windows */}
          {(
            ['admin-web', 'users', 'content', 'media', 'monitor', 'system'] as DesktopAppId[]
          ).map((appId) => {
            const meta = DESKTOP_APPS.find((a) => a.id === appId)!;
            const Icon = meta.icon;
            const openWin = windows.find((w) => w.appId === appId);
            const isActive = openWin && !openWin.minimized;
            return (
              <button
                key={appId}
                type="button"
                onClick={() => {
                  if (openWin) {
                    if (openWin.minimized) {
                      bringToFront(openWin.id);
                    } else {
                      const topZ = Math.max(...windows.map((w) => w.zIndex));
                      if (openWin.zIndex < topZ) {
                        bringToFront(openWin.id);
                      } else {
                        toggleMinimizeWindow(openWin.id);
                      }
                    }
                  } else {
                    openAppWindow(appId);
                  }
                }}
                title={meta.label}
                className={`relative h-10 px-2.5 rounded-xl flex items-center gap-2 cursor-pointer transition-colors shrink-0 ${
                  isActive
                    ? 'bg-white/15 text-white'
                    : openWin
                    ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                    : 'hover:bg-white/10 text-slate-300'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg bg-gradient-to-br ${meta.gradient} flex items-center justify-center`}
                >
                  <Icon className="w-3.5 h-3.5 text-white" />
                </span>
                <span className="hidden lg:inline text-xs font-semibold">{meta.shortLabel}</span>
                {openWin && (
                  <span
                    className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 h-0.5 rounded-full ${
                      isActive ? 'w-5 bg-violet-400' : 'w-2 bg-slate-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right System Tray & Live Clock */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-slate-300">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <Volume2 className="w-3.5 h-3.5" />
            <button
              type="button"
              onClick={() => setShowStatusToast((v) => !v)}
              title="Hiện/Ẩn thông báo trạng thái"
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer relative"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </button>
          </div>

          <button
            type="button"
            onClick={onGoToPortal}
            title="Thoát về Trang chủ Website"
            className="hidden sm:inline-flex min-h-[32px] px-2.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-bold items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            <span>Trang chủ</span>
          </button>

          <div className="text-right font-mono leading-tight pl-1 border-l border-white/10">
            <p className="text-[11px] font-bold text-white tabular-nums">{timeFormatted}</p>
            <p className="text-[10px] text-slate-400 tabular-nums">{dateFormatted}</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
