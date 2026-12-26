import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  History,
  Info,
  Lock,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth } from '../firebase';
import { useLanguage } from '../i18n/translations';
import {
  createDefaultWheelStats,
  fetchWheelLeaderboard,
  getTodayKey,
  getVietnamWeekKey,
  logSecurityEvent,
  WHEEL_BADGES,
  WHEEL_ENVELOPES,
  WHEEL_MISSIONS,
  WHEEL_TITLES,
} from '../services/hubService';
import {
  WheelLeaderboardEntry,
  WheelMissionDef,
  WheelPlayerStats,
  WheelSpinHistoryItem,
} from '../types';
import { formatAtHandle } from '../utils/handleUtils';
import { playUiSound } from '../utils/soundEffects';

interface WheelSliceVisual {
  id: string;
  labelVi: string;
  labelEn: string;
  shortLabel: string;
  coins: number;
  probabilityPct: number;
  color: string;
  textColor: string;
  tier: 'common' | 'uncommon' | 'rare' | 'jackpot';
  icon: 'lixi' | 'coin' | 'mai' | 'banhchung' | 'drum' | 'fan' | 'lotus' | 'blessing';
}

const DEFAULT_WHEEL_SLICES: WheelSliceVisual[] = [
  { id: 'lixi_50', labelVi: 'Lì xì 50 Xu', labelEn: '50 Xu Envelope', shortLabel: '50 Xu', coins: 50, probabilityPct: 24.0, color: '#991B1B', textColor: '#FEF3C7', tier: 'common', icon: 'mai' },
  { id: 'lixi_200', labelVi: 'Lì xì 200 Xu', labelEn: '200 Xu Envelope', shortLabel: '200 Xu', coins: 200, probabilityPct: 20.0, color: '#FFFBEB', textColor: '#991B1B', tier: 'common', icon: 'banhchung' },
  { id: 'lixi_100', labelVi: 'Lì xì 100 Xu', labelEn: '100 Xu Envelope', shortLabel: '100 Xu', coins: 100, probabilityPct: 26.0, color: '#DC2626', textColor: '#FEF9C3', tier: 'common', icon: 'lixi' },
  { id: 'lixi_500', labelVi: 'Phát Tài 500 Xu', labelEn: '500 Xu Fortune', shortLabel: '500 Xu', coins: 500, probabilityPct: 9.5, color: '#F59E0B', textColor: '#450A0A', tier: 'rare', icon: 'drum' },
  { id: 'lixi_300', labelVi: 'Lì xì 300 Xu', labelEn: '300 Xu Envelope', shortLabel: '300 Xu', coins: 300, probabilityPct: 14.0, color: '#B91C1C', textColor: '#FEF3C7', tier: 'uncommon', icon: 'fan' },
  { id: 'lixi_800', labelVi: 'Vạn Sự 800 Xu', labelEn: '800 Xu Prosperity', shortLabel: '800 Xu', coins: 800, probabilityPct: 4.0, color: '#FEF3C7', textColor: '#991B1B', tier: 'rare', icon: 'lotus' },
  { id: 'lixi_1200', labelVi: 'Kim Bảo 1.200 Xu', labelEn: '1,200 Xu Gold', shortLabel: '1.200 Xu', coins: 1200, probabilityPct: 2.0, color: '#7F1D1D', textColor: '#FDE047', tier: 'rare', icon: 'coin' },
  { id: 'lixi_2500', labelVi: 'Đại Cát 2.500 Xu', labelEn: '2,500 Xu Jackpot', shortLabel: '2.500 Xu', coins: 2500, probabilityPct: 0.5, color: '#FACC15', textColor: '#7F1D1D', tier: 'jackpot', icon: 'blessing' },
];

const EXTRA_SPIN_COST = 100;

type WheelTab = 'wheel' | 'missions' | 'collection' | 'leaderboard';

interface SpinApiResponse {
  spinId: string;
  winnerIndex: number;
  sliceId: string;
  sliceLabel: string;
  tier: 'common' | 'uncommon' | 'rare' | 'jackpot';
  coinsWon: number;
  coinsSpent: number;
  coinsDelta: number;
  usedFreeSpin: boolean;
  todayKey: string;
  envelopeId: string;
  spamFlagged?: boolean;
  spinSignature?: string;
  error?: string;
}

interface LuckyWheelGameProps {
  coins: number;
  luckyFreeSpinDay: string;
  lastCheckInDay?: string;
  playerName?: string;
  currentUserUid?: string | null;
  wheelStats?: WheelPlayerStats;
  soundEffects: boolean;
  onToggleSound: () => void;
  onExitMenu: () => void;
  onSpinComplete: (result: {
    coinsDelta: number;
    coinsWon: number;
    coinsSpent: number;
    usedFreeSpin: boolean;
    todayKey: string;
    label: string;
    envelopeId: string;
    tier: 'common' | 'uncommon' | 'rare' | 'jackpot';
  }) => void;
  onClaimWheelMission: (mission: WheelMissionDef) => void;
  onEquipWheelTitle: (titleLabel: string) => void;
}

function renderVietnameseIcon(
  icon: WheelSliceVisual['icon'],
  x: number,
  y: number
) {
  switch (icon) {
    case 'lixi':
    case 'blessing':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect x="-8" y="-11" width="16" height="22" rx="3" fill="#FACC15" stroke="#7F1D1D" strokeWidth="1.2" />
          <path d="M-8 -4 L0 2 L8 -4" stroke="#991B1B" strokeWidth="1.4" fill="none" />
          <circle cx="0" cy="4" r="2.8" fill="#DC2626" />
        </g>
      );
    case 'mai':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <circle
              key={deg}
              cx={Math.cos((deg * Math.PI) / 180) * 5.2}
              cy={Math.sin((deg * Math.PI) / 180) * 5.2}
              r="3.5"
              fill="#FACC15"
            />
          ))}
          <circle cx="0" cy="0" r="2.5" fill="#7F1D1D" />
        </g>
      );
    case 'banhchung':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect x="-9" y="-9" width="18" height="18" rx="3" fill="#15803D" stroke="#FDE047" strokeWidth="1.2" />
          <line x1="-9" y1="0" x2="9" y2="0" stroke="#FEF08A" strokeWidth="1.6" />
          <line x1="0" y1="-9" x2="0" y2="9" stroke="#FEF08A" strokeWidth="1.6" />
        </g>
      );
    case 'drum':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <circle cx="0" cy="0" r="9.5" fill="#FEF08A" stroke="#78350F" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="4.8" fill="none" stroke="#78350F" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#78350F" />
        </g>
      );
    case 'fan':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <path d="M-10 6 A11 11 0 0 1 10 6 L0 9 Z" fill="#FDE047" stroke="#7F1D1D" strokeWidth="1.2" />
          <line x1="0" y1="9" x2="0" y2="-4" stroke="#991B1B" strokeWidth="1" />
        </g>
      );
    case 'lotus':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <ellipse cx="0" cy="-2" rx="4.2" ry="8" fill="#EC4899" />
          <ellipse cx="-5.5" cy="1" rx="3.4" ry="6.5" transform="rotate(-28 -5.5 1)" fill="#F472B6" />
          <ellipse cx="5.5" cy="1" rx="3.4" ry="6.5" transform="rotate(28 5.5 1)" fill="#F472B6" />
          <circle cx="0" cy="3" r="2.2" fill="#FACC15" />
        </g>
      );
    case 'coin':
    default:
      return (
        <g transform={`translate(${x}, ${y})`}>
          <circle cx="0" cy="0" r="9" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.4" />
          <rect x="-3" y="-3" width="6" height="6" rx="0.8" fill="#991B1B" />
        </g>
      );
  }
}

export const LuckyWheelGame: React.FC<LuckyWheelGameProps> = ({
  coins,
  luckyFreeSpinDay,
  lastCheckInDay = '',
  playerName = '@nguoichoi',
  currentUserUid = null,
  wheelStats,
  soundEffects,
  onToggleSound,
  onExitMenu,
  onSpinComplete,
  onClaimWheelMission,
  onEquipWheelTitle,
}) => {
  const { lang, t } = useLanguage();
  const todayKey = getTodayKey();
  const hasFreeSpin = luckyFreeSpinDay !== todayKey;
  const stats = wheelStats ?? createDefaultWheelStats();

  const [activeTab, setActiveTab] = useState<WheelTab>('wheel');
  const [slices, setSlices] = useState<WheelSliceVisual[]>(DEFAULT_WHEEL_SLICES);
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  const [spinning, setSpinning] = useState(false);
  const [pendingRequest, setPendingRequest] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<{
    slice: WheelSliceVisual;
    envelopeId: string;
    usedFreeSpin: boolean;
    coinsSpent: number;
    spinSignature?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [lbSort, setLbSort] = useState<'weeklyCoins' | 'questsCompleted'>('weeklyCoins');
  const [lbEntries, setLbEntries] = useState<WheelLeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  const rafRef = useRef<number | null>(null);
  const fireworkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fireworkRafRef = useRef<number | null>(null);

  // Sync authoritative probabilities from backend on mount
  useEffect(() => {
    let active = true;
    fetch('/api/lucky-wheel/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { slices?: { id: string; coins: number; probabilityPct: number; color: string; textColor: string; tier: WheelSliceVisual['tier'] }[] } | null) => {
        if (!active || !data?.slices?.length) return;
        setSlices((prev) =>
          prev.map((base, idx) => {
            const srv = data.slices?.[idx];
            if (!srv) return base;
            return {
              ...base,
              id: srv.id,
              coins: srv.coins,
              probabilityPct: srv.probabilityPct,
              color: srv.color,
              textColor: srv.textColor,
              tier: srv.tier,
            };
          })
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadLeaderboard = useCallback(async (sort: 'weeklyCoins' | 'questsCompleted') => {
    setLbLoading(true);
    try {
      const list = await fetchWheelLeaderboard(sort, 30);
      setLbEntries(list);
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'leaderboard') {
      void loadLeaderboard(lbSort);
    }
  }, [activeTab, lbSort, loadLeaderboard]);

  // Lightweight low-end-friendly firework + red envelope celebration
  const triggerCelebrationBurst = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const canvas = fireworkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = canvas.offsetWidth || 360);
    const h = (canvas.height = canvas.offsetHeight || 360);
    const colors = ['#FACC15', '#DC2626', '#FEF08A', '#F97316', '#FFFFFF'];
    const particles = Array.from({ length: 30 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.2;
      const speed = 2.2 + Math.random() * 4.2;
      return {
        x: w / 2,
        y: h / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: i % 3 === 0 ? 7 : 4.5,
        isEnvelope: i % 5 === 0,
        color: colors[i % colors.length],
        alpha: 1,
      };
    });

    if (fireworkRafRef.current) cancelAnimationFrame(fireworkRafRef.current);
    const startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, w, h);
      let alive = false;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.085;
        p.alpha = Math.max(0, 1 - elapsed / 1900);
        if (p.alpha > 0.02) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          if (p.isEnvelope) {
            ctx.fillRect(p.x - 4, p.y - 5.5, 8, 11);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (alive && elapsed < 2000) {
        fireworkRafRef.current = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, w, h);
        fireworkRafRef.current = null;
      }
    };

    fireworkRafRef.current = requestAnimationFrame(draw);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (fireworkRafRef.current) cancelAnimationFrame(fireworkRafRef.current);
    };
  }, []);

  const sliceAngle = 360 / slices.length;

  const wheelPaths = useMemo(() => {
    const r = 148;
    const cx = 160;
    const cy = 160;
    return slices.map((slice, idx) => {
      const startDeg = idx * sliceAngle - 90;
      const endDeg = startDeg + sliceAngle;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const midRad = ((startDeg + endDeg) / 2) * (Math.PI / 180);
      const iconX = cx + 102 * Math.cos(midRad);
      const iconY = cy + 102 * Math.sin(midRad);
      const labelX = cx + 64 * Math.cos(midRad);
      const labelY = cy + 64 * Math.sin(midRad);
      const textAngle = (startDeg + endDeg) / 2 + 90;
      const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      return { slice, d, iconX, iconY, labelX, labelY, textAngle };
    });
  }, [slices, sliceAngle]);

  const handleSpin = async () => {
    if (spinning || pendingRequest) return;
    setErrorMsg(null);
    const optimisticFree = luckyFreeSpinDay !== todayKey;
    if (!optimisticFree && coins < EXTRA_SPIN_COST) {
      setErrorMsg(t.luckyWheel.needCoins);
      return;
    }

    setPendingRequest(true);
    let serverResult: SpinApiResponse;
    try {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const resp = await fetch('/api/lucky-wheel/spin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          clientCoins: coins,
          clientLastFreeDay: luckyFreeSpinDay,
        }),
      });
      const json = (await resp.json()) as SpinApiResponse;
      if (!resp.ok) {
        setErrorMsg(json.error || 'Không thể kết nối máy chủ quay thưởng.');
        setPendingRequest(false);
        return;
      }
      serverResult = json;
    } catch {
      setErrorMsg('Kết nối máy chủ quay thưởng bị gián đoạn. Vui lòng thử lại.');
      setPendingRequest(false);
      return;
    }

    if (serverResult.spamFlagged && currentUserUid) {
      logSecurityEvent({
        ownerId: currentUserUid,
        displayName: formatAtHandle(playerName),
        eventType: 'spam_spin',
        severity: 'medium',
        detail: 'Tần suất quay Vòng Quay Lì Xì bất thường (>= 12 lượt / 30 giây).',
      }).catch(() => {});
    }

    const winnerIdx = Math.max(0, Math.min(slices.length - 1, serverResult.winnerIndex));
    const winnerSlice = slices[winnerIdx];
    const centerOfWinner = winnerIdx * sliceAngle + sliceAngle / 2;
    const targetOffset = (360 - centerOfWinner) % 360;
    const startRotation = rotationRef.current;
    const currentNorm = startRotation % 360;
    const extraTurns = 360 * 6;
    const deltaAngle = ((targetOffset - currentNorm + 360) % 360) + extraTurns;
    const finalRotation = startRotation + deltaAngle;

    setPendingRequest(false);
    setSpinning(true);
    setLastOutcome(null);
    playUiSound('wheel_start');

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const finishSpin = () => {
      rotationRef.current = finalRotation;
      setRotation(finalRotation);
      setSpinning(false);
      setLastOutcome({
        slice: winnerSlice,
        envelopeId: serverResult.envelopeId,
        usedFreeSpin: serverResult.usedFreeSpin,
        coinsSpent: serverResult.coinsSpent,
        spinSignature: serverResult.spinSignature,
      });
      playUiSound(serverResult.coinsWon >= 500 ? 'wheel_jackpot' : 'lixi_big');
      triggerCelebrationBurst();
      const label = lang === 'en' ? winnerSlice.labelEn : winnerSlice.labelVi;
      onSpinComplete({
        coinsDelta: serverResult.coinsDelta,
        coinsWon: serverResult.coinsWon,
        coinsSpent: serverResult.coinsSpent,
        usedFreeSpin: serverResult.usedFreeSpin,
        todayKey: serverResult.todayKey || todayKey,
        label,
        envelopeId: serverResult.envelopeId,
        tier: serverResult.tier,
      });
    };

    if (prefersReduced) {
      finishSpin();
      return;
    }

    const durationMs = 3900;
    const startTs = performance.now();
    let lastSliceBoundary = Math.floor(startRotation / sliceAngle);

    const step = (now: number) => {
      const tNorm = Math.min(1, (now - startTs) / durationMs);
      // Smooth cubic ease-out: fast initial acceleration feel into smooth realistic deceleration
      const eased =
        tNorm < 0.16
          ? 2.4 * tNorm * tNorm
          : 1 - Math.pow(1 - tNorm, 3.15) * (1 - 2.4 * 0.16 * 0.16);
      const currentAngle = startRotation + deltaAngle * Math.min(1, eased);
      rotationRef.current = currentAngle;
      setRotation(currentAngle);

      const boundary = Math.floor(currentAngle / sliceAngle);
      if (boundary !== lastSliceBoundary) {
        lastSliceBoundary = boundary;
        playUiSound('wheel_tick');
      }

      if (tNorm < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        finishSpin();
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const getMissionProgress = (m: WheelMissionDef): number => {
    switch (m.kind) {
      case 'daily_login':
        return lastCheckInDay === todayKey || stats.dailySpinDay === todayKey ? 1 : 0;
      case 'total_spins':
        return stats.totalSpins;
      case 'daily_spins':
        return stats.dailySpinDay === todayKey ? stats.dailySpinCount : 0;
      case 'envelopes_collected':
        return stats.unlockedEnvelopes.length;
      case 'big_wins':
        return stats.bigWins;
      default:
        return 0;
    }
  };

  const historyList: WheelSpinHistoryItem[] = stats.history;
  const currentWeek = getVietnamWeekKey();
  const weeklyCoinsShown = stats.weekKey === currentWeek ? stats.weeklyCoins : 0;
  const unlockedEnvelopeSet = new Set(stats.unlockedEnvelopes);
  const unlockedBadgeSet = new Set(stats.unlockedBadges);
  const droppedEnvelopeObj = lastOutcome
    ? WHEEL_ENVELOPES.find((e) => e.id === lastOutcome.envelopeId) ?? WHEEL_ENVELOPES[0]
    : null;

  return (
    <div className="min-h-screen bg-[#FFFBEB] text-[#450A0A] flex flex-col">
      {/* Top Bar — Vietnamese Tết Crimson & Gold */}
      <header className="sticky top-0 z-30 bg-[#7F1D1D] text-[#FFFBEB] border-b border-[#FACC15]/30 shadow-sm">
        <div className="max-w-[1160px] mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExitMenu}
            className="min-h-[40px] px-3.5 rounded-xl border border-[#FACC15]/35 bg-[#991B1B] hover:bg-[#B91C1C] text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#FACC15]" />
            <span>{t.luckyWheel.exit}</span>
          </button>

          <div className="flex items-center gap-2">
            {stats.equippedTitle && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FACC15]/15 border border-[#FACC15]/40 text-[12px] font-bold text-[#FDE047]">
                <Crown className="w-3.5 h-3.5" />
                <span>{stats.equippedTitle}</span>
              </span>
            )}
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#450A0A]/80 border border-[#FACC15]/45 text-[13.5px] font-bold text-[#FDE047] tabular-nums">
              <Coins className="w-4 h-4 text-[#FACC15]" />
              <span>
                {coins.toLocaleString('vi-VN')} {t.common.coins}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEffects ? t.luckyWheel.soundOn : t.luckyWheel.soundOff}
            className="min-h-[40px] px-3 rounded-xl border border-[#FACC15]/35 bg-[#991B1B] hover:bg-[#B91C1C] inline-flex items-center gap-1.5 text-[13px] font-semibold cursor-pointer"
          >
            {soundEffects ? (
              <Volume2 className="w-4 h-4 text-[#FDE047]" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-200" />
            )}
            <span className="hidden sm:inline">
              {soundEffects ? t.luckyWheel.soundOn : t.luckyWheel.soundOff}
            </span>
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="bg-[#991B1B] border-t border-[#FACC15]/20">
          <div className="max-w-[1160px] mx-auto px-4 flex items-center gap-1.5 overflow-x-auto py-2">
            {(
              [
                { id: 'wheel', labelVi: 'Vòng Quay Lì Xì', labelEn: 'Lucky Wheel', icon: RotateCw },
                { id: 'missions', labelVi: 'Nhiệm Vụ Tết', labelEn: 'Tết Quests', icon: Target },
                { id: 'collection', labelVi: 'Bộ Sưu Tập', labelEn: 'Collection', icon: Gift },
                { id: 'leaderboard', labelVi: 'Bảng Xếp Hạng', labelEn: 'Leaderboard', icon: Trophy },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] px-4 rounded-xl text-[13px] font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#FACC15] text-[#450A0A] shadow-sm'
                      : 'text-[#FEF3C7] hover:bg-[#7F1D1D]/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{lang === 'en' ? tab.labelEn : tab.labelVi}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 py-6 sm:py-8">
        {/* TAB 1: WHEEL & ODDS & HISTORY */}
        {activeTab === 'wheel' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left Column: Wheel Canvas + Spin CTA */}
            <div className="lg:col-span-7 flex flex-col items-center gap-5 bg-white border border-[#F59E0B]/30 rounded-3xl p-5 sm:p-7 shadow-sm relative overflow-hidden">
              <div className="text-center space-y-1">
                <h1 className="site-display text-2xl sm:text-4xl font-extrabold text-[#991B1B]">
                  {t.luckyWheel.title}
                </h1>
                <p className="text-[13.5px] sm:text-[14.5px] text-[#78350F]">
                  {lang === 'en'
                    ? 'Vietnamese Tết Wheel — server-verified prizes, 1 free spin daily & zero-loss guarantee.'
                    : 'Vòng quay Tết Việt Nam — kết quả xác thực từ máy chủ, 1 lượt miễn phí mỗi ngày & không mất xu khi quay.'}
                </p>
              </div>

              <div className="relative w-[290px] h-[290px] sm:w-[360px] sm:h-[360px] flex items-center justify-center">
                {/* Lightweight Celebration Fireworks Canvas */}
                <canvas
                  ref={fireworkCanvasRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full z-30"
                />

                {/* Top Gold/Crimson Pointer */}
                <div
                  aria-hidden="true"
                  className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[28px] border-l-transparent border-r-transparent border-t-[#FACC15] drop-shadow-[0_3px_4px_rgba(69,10,10,0.45)]"
                />

                {/* Single GPU-composited rotating wrapper */}
                <div
                  className="w-full h-full rounded-full shadow-[0_14px_38px_rgba(153,27,27,0.28)] border-[7px] border-[#FACC15] ring-4 ring-[#991B1B] bg-[#7F1D1D] overflow-hidden will-change-transform"
                  style={{ transform: `rotate(${rotation}deg)` }}
                >
                  <svg viewBox="0 0 320 320" className="w-full h-full">
                    {wheelPaths.map(({ slice, d, iconX, iconY, labelX, labelY, textAngle }) => (
                      <g key={slice.id}>
                        <path d={d} fill={slice.color} stroke="#FACC15" strokeWidth="1.5" />
                        {renderVietnameseIcon(slice.icon, iconX, iconY)}
                        <text
                          x={labelX}
                          y={labelY}
                          fill={slice.textColor}
                          fontSize="11.5"
                          fontWeight="800"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${textAngle} ${labelX} ${labelY})`}
                        >
                          {slice.coins}
                        </text>
                      </g>
                    ))}
                    <circle cx="160" cy="160" r="25" fill="#991B1B" stroke="#FACC15" strokeWidth="4" />
                    <text
                      x="160"
                      y="161"
                      fill="#FEF08A"
                      fontSize="10.5"
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      TẾT VN
                    </text>
                  </svg>
                </div>
              </div>

              <button
                type="button"
                disabled={spinning || pendingRequest}
                onClick={() => void handleSpin()}
                className="w-full max-w-[320px] min-h-[54px] rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:bg-slate-400 text-[#FFFBEB] text-[16px] font-extrabold tracking-wide shadow-[0_10px_24px_rgba(220,38,38,0.28)] border border-[#FACC15]/50 inline-flex items-center justify-center gap-2.5 cursor-pointer transition-transform active:scale-95"
              >
                <RotateCw className={`w-5 h-5 ${spinning || pendingRequest ? 'animate-spin' : ''}`} />
                <span>
                  {pendingRequest
                    ? lang === 'en'
                      ? 'Verifying server...'
                      : 'Đang lấy kết quả máy chủ...'
                    : spinning
                      ? t.luckyWheel.spinning
                      : hasFreeSpin
                        ? `${t.luckyWheel.spinBtn} (${t.common.free})`
                        : `${t.luckyWheel.spinBtn} (-${EXTRA_SPIN_COST} ${t.common.coins})`}
                </span>
              </button>

              {errorMsg && (
                <p className="text-[13px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-4 py-2 rounded-xl text-center">
                  {errorMsg}
                </p>
              )}

              {/* Safety & Transparency Pill-Free Footer */}
              <div className="w-full pt-3 border-t border-[#FDE68A] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] text-[#78350F]">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                  {lang === 'en' ? '100% Virtual Coins · Zero Real Money' : 'Chỉ dùng Xu ảo · Không tiền thật'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {lang === 'en' ? 'Every spin wins >= 50 Xu' : 'Mọi ô đều nhận tối thiểu 50 Xu'}
                </span>
              </div>
            </div>

            {/* Right Column: Result + Transparent Probability Table + History */}
            <div className="lg:col-span-5 space-y-4">
              {lastOutcome && (
                <div className="rounded-2xl bg-gradient-to-br from-[#991B1B] to-[#7F1D1D] text-[#FFFBEB] p-5 space-y-2 border border-[#FACC15]/60 shadow-md">
                  <div className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#FDE047]">
                    <Sparkles className="w-4 h-4" />
                    <span>{t.luckyWheel.wonTitle}</span>
                  </div>
                  <p className="site-display text-2xl sm:text-3xl font-extrabold text-[#FACC15]">
                    {lang === 'en' ? lastOutcome.slice.labelEn : lastOutcome.slice.labelVi}
                  </p>
                  {droppedEnvelopeObj && (
                    <div className="flex items-center gap-2.5 pt-1 text-[13px] bg-white/10 rounded-xl px-3 py-2">
                      <span className="text-lg font-extrabold text-[#FACC15]">
                        {droppedEnvelopeObj.symbol}
                      </span>
                      <div>
                        <p className="font-bold">
                          +{lang === 'en' ? droppedEnvelopeObj.nameEn : droppedEnvelopeObj.nameVi}
                        </p>
                        <p className="text-[11.5px] text-amber-100/90">
                          {lang === 'en'
                            ? 'Added to your Red Envelope Collection'
                            : 'Đã lưu vào Bộ sưu tập Bao Lì Xì'}
                        </p>
                      </div>
                    </div>
                  )}
                  <p className="text-[12px] text-amber-100/90">
                    {lastOutcome.usedFreeSpin
                      ? lang === 'en'
                        ? 'Used today free spin.'
                        : 'Đã dùng lượt miễn phí hôm nay.'
                      : lang === 'en'
                        ? `Extra spin (-${lastOutcome.coinsSpent} Xu).`
                        : `Quay thêm (-${lastOutcome.coinsSpent} Xu).`}{' '}
                    {lastOutcome.spinSignature ? `· ID: ${lastOutcome.spinSignature.slice(0, 8)}` : ''}
                  </p>
                </div>
              )}

              {/* Explicit Probability Table */}
              <div className="rounded-2xl bg-white border border-[#F59E0B]/30 p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-bold text-[#991B1B] inline-flex items-center gap-2">
                    <Info className="w-4 h-4 text-[#D97706]" />
                    <span>{lang === 'en' ? 'Transparent Prize Odds' : 'Xác suất phần thưởng minh bạch'}</span>
                  </h2>
                  <span className="text-[12px] font-bold text-[#78350F] tabular-nums">
                    {hasFreeSpin
                      ? lang === 'en'
                        ? 'Free today: 1'
                        : 'Miễn phí hôm nay: 1'
                      : lang === 'en'
                        ? 'Next: 100 Xu'
                        : 'Lượt thêm: 100 Xu'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[12.5px]">
                  {slices.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]"
                    >
                      <span className="font-semibold text-[#450A0A] truncate">{s.shortLabel}</span>
                      <span className="font-bold text-[#991B1B] tabular-nums">
                        {s.probabilityPct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Persistent History */}
              <div className="rounded-2xl bg-white border border-[#F59E0B]/30 p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#991B1B]" />
                    <h2 className="text-[15px] font-bold text-[#991B1B]">
                      {t.luckyWheel.historyTitle}
                    </h2>
                  </div>
                  <span className="text-[12px] font-semibold text-[#78350F] tabular-nums">
                    {stats.totalSpins} {lang === 'en' ? 'total spins' : 'lượt đã quay'}
                  </span>
                </div>
                {historyList.length === 0 ? (
                  <p className="text-[13px] text-[#78350F]">{t.luckyWheel.emptyHistory}</p>
                ) : (
                  <ul className="divide-y divide-[#FEF3C7] max-h-[260px] overflow-y-auto">
                    {historyList.map((row) => (
                      <li key={row.id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#450A0A] truncate">{row.label}</p>
                          <p className="text-[11px] text-[#78350F]">
                            {row.coinsSpent === 0
                              ? lang === 'en'
                                ? 'Free Spin'
                                : 'Lượt miễn phí'
                              : `-${row.coinsSpent} Xu`}{' '}
                            · {new Date(row.timestampMs).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <span className="font-bold text-[#15803D] tabular-nums shrink-0">
                          +{row.coinsWon.toLocaleString('vi-VN')} Xu
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MISSIONS SYSTEM */}
        {activeTab === 'missions' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-[#F59E0B]/30 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="site-display text-2xl font-extrabold text-[#991B1B]">
                  {lang === 'en' ? 'Tết Activity & Spin Quests' : 'Nhiệm vụ Vòng Quay Lì Xì'}
                </h2>
                <p className="text-[13.5px] text-[#78350F]">
                  {lang === 'en'
                    ? 'Complete daily check-ins, spins, and envelope collection milestones to earn Xu & Badges.'
                    : 'Hoàn thành đăng nhập mỗi ngày, lượt quay và bộ sưu tập để nhận thưởng Xu & Huy hiệu.'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[12px] text-[#78350F]">
                  {lang === 'en' ? 'Completed quests' : 'Nhiệm vụ đã hoàn thành'}
                </p>
                <p className="text-2xl font-extrabold text-[#991B1B] tabular-nums">
                  {stats.questsCompleted} / {WHEEL_MISSIONS.length}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {WHEEL_MISSIONS.map((m) => {
                const progress = getMissionProgress(m);
                const claimed = stats.claimedWheelMissions.includes(m.id);
                const ready = !claimed && progress >= m.target;
                const pct = Math.min(100, Math.round((progress / m.target) * 100));
                const badgeReward = m.rewardBadgeId
                  ? WHEEL_BADGES.find((b) => b.id === m.rewardBadgeId)
                  : null;

                return (
                  <div
                    key={m.id}
                    className="rounded-2xl bg-white border border-[#F59E0B]/30 p-5 flex flex-col justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-[15.5px] font-bold text-[#450A0A]">
                            {lang === 'en' ? m.titleEn : m.titleVi}
                          </h3>
                          <p className="text-[13px] text-[#78350F] mt-0.5">
                            {lang === 'en' ? m.descEn : m.descVi}
                          </p>
                        </div>
                        <span className="text-[13px] font-extrabold text-[#B45309] tabular-nums shrink-0">
                          +{m.rewardCoins.toLocaleString('vi-VN')} Xu
                        </span>
                      </div>

                      {badgeReward && (
                        <p className="text-[12px] font-semibold text-[#991B1B]">
                          {badgeReward.icon} {lang === 'en' ? 'Badge:' : 'Huy hiệu:'}{' '}
                          {lang === 'en' ? badgeReward.nameEn : badgeReward.nameVi}
                        </p>
                      )}

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[12px] text-[#78350F] tabular-nums">
                          <span>{lang === 'en' ? 'Progress' : 'Tiến độ'}</span>
                          <span className="font-bold">
                            {Math.min(progress, m.target)} / {m.target}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#FEF3C7] overflow-hidden">
                          <div
                            className="h-full bg-[#DC2626] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        if (!ready) return;
                        playUiSound('buy');
                        onClaimWheelMission(m);
                      }}
                      className={`w-full min-h-[42px] rounded-xl text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                        claimed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                          : ready
                            ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer'
                            : 'bg-[#FEF3C7] text-[#92400E] cursor-not-allowed opacity-75'
                      }`}
                    >
                      {claimed ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{lang === 'en' ? 'Claimed' : 'Đã nhận thưởng'}</span>
                        </>
                      ) : ready ? (
                        <span>{lang === 'en' ? 'Claim Reward' : 'Nhận thưởng ngay'}</span>
                      ) : (
                        <span>{lang === 'en' ? 'In Progress' : 'Chưa đủ điều kiện'}</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: COLLECTION (RED ENVELOPES + BADGES + TITLES) */}
        {activeTab === 'collection' && (
          <div className="space-y-8">
            {/* Red Envelopes Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="site-display text-2xl font-extrabold text-[#991B1B]">
                  {lang === 'en' ? 'Vietnamese Red Envelope Collection' : 'Bộ sưu tập Bao Lì Xì'}
                </h2>
                <span className="text-[13.5px] font-bold text-[#78350F] tabular-nums">
                  {stats.unlockedEnvelopes.length} / {WHEEL_ENVELOPES.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {WHEEL_ENVELOPES.map((env) => {
                  const unlocked = unlockedEnvelopeSet.has(env.id);
                  return (
                    <div
                      key={env.id}
                      className={`rounded-2xl border p-4 flex items-center gap-4 transition-all ${
                        unlocked
                          ? 'bg-white border-[#F59E0B]/50 shadow-sm'
                          : 'bg-[#FFFBEB]/60 border-[#FDE68A] opacity-70'
                      }`}
                    >
                      <div
                        className="w-16 h-20 rounded-xl shrink-0 flex flex-col items-center justify-center border-2 shadow-inner relative"
                        style={{
                          backgroundColor: unlocked ? env.primaryHex : '#E2E8F0',
                          borderColor: unlocked ? env.accentHex : '#CBD5E1',
                          color: unlocked ? env.accentHex : '#64748B',
                        }}
                      >
                        <span className="text-2xl font-extrabold">{unlocked ? env.symbol : '?'}</span>
                        {!unlocked && <Lock className="w-3.5 h-3.5 mt-1" />}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                          {env.rarity === 'legendary'
                            ? 'Huyền thoại'
                            : env.rarity === 'rare'
                              ? 'Hiếm'
                              : 'Phổ thông'}{' '}
                          · {unlocked ? (lang === 'en' ? 'Unlocked' : 'Đã sở hữu') : (lang === 'en' ? 'Locked' : 'Chưa mở')}
                        </p>
                        <h3 className="text-[15px] font-bold text-[#450A0A]">
                          {lang === 'en' ? env.nameEn : env.nameVi}
                        </h3>
                        <p className="text-[12px] text-[#78350F] leading-snug">
                          {lang === 'en' ? env.meaningEn : env.meaningVi}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Achievement Badges */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="site-display text-2xl font-extrabold text-[#991B1B]">
                  {lang === 'en' ? 'Achievement Badges' : 'Huy hiệu thành tích'}
                </h2>
                <span className="text-[13.5px] font-bold text-[#78350F] tabular-nums">
                  {stats.unlockedBadges.length} / {WHEEL_BADGES.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {WHEEL_BADGES.map((b) => {
                  const unlocked = unlockedBadgeSet.has(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`rounded-2xl border p-4 flex items-start gap-3 ${
                        unlocked
                          ? 'bg-white border-[#F59E0B]/50 shadow-sm'
                          : 'bg-[#FFFBEB]/60 border-[#FDE68A] opacity-70'
                      }`}
                    >
                      <span className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-2xl inline-flex items-center justify-center shrink-0">
                        {unlocked ? b.icon : '🔒'}
                      </span>
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="text-[14.5px] font-bold text-[#450A0A]">
                          {lang === 'en' ? b.nameEn : b.nameVi}
                        </h3>
                        <p className="text-[12px] text-[#78350F]">
                          {lang === 'en' ? b.descEn : b.descVi}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Equipable Player Titles */}
            <section className="space-y-3">
              <h2 className="site-display text-2xl font-extrabold text-[#991B1B]">
                {lang === 'en' ? 'Player Titles' : 'Danh hiệu người chơi'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {WHEEL_TITLES.map((titleItem) => {
                  const titleLabel = lang === 'en' ? titleItem.labelEn : titleItem.labelVi;
                  const unlocked =
                    !titleItem.badgeRequiredId || unlockedBadgeSet.has(titleItem.badgeRequiredId);
                  const equipped = stats.equippedTitle === titleLabel;
                  return (
                    <div
                      key={titleItem.id}
                      className="rounded-2xl bg-white border border-[#F59E0B]/35 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-bold text-[#991B1B] inline-flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-[#D97706] shrink-0" />
                          <span className="truncate">{titleLabel}</span>
                        </p>
                        <p className="text-[12px] text-[#78350F]">
                          {lang === 'en'
                            ? titleItem.unlockConditionEn
                            : titleItem.unlockConditionVi}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onEquipWheelTitle(equipped ? '' : titleLabel)}
                        className={`min-h-[36px] px-3 rounded-lg text-[12px] font-bold shrink-0 cursor-pointer transition-colors ${
                          equipped
                            ? 'bg-[#991B1B] text-[#FEF08A]'
                            : unlocked
                              ? 'bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#78350F]'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {equipped
                          ? lang === 'en'
                            ? 'Equipped'
                            : 'Đang dùng'
                          : unlocked
                            ? lang === 'en'
                              ? 'Equip'
                              : 'Trang bị'
                            : lang === 'en'
                              ? 'Locked'
                              : 'Khoá'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: WEEKLY & QUEST LEADERBOARDS */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-[#F59E0B]/30 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="site-display text-2xl font-extrabold text-[#991B1B]">
                  {lang === 'en' ? 'Tết Weekly & Quest Leaderboard' : 'Bảng xếp hạng Vòng Quay Lì Xì'}
                </h2>
                <p className="text-[13px] text-[#78350F]">
                  Tuần {currentWeek} · Thành tích của bạn: <strong className="tabular-nums">{weeklyCoinsShown.toLocaleString('vi-VN')} Xu</strong> · <strong className="tabular-nums">{stats.questsCompleted}</strong> nhiệm vụ
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-[#FEF3C7] p-1 border border-[#F59E0B]/30">
                <button
                  type="button"
                  onClick={() => setLbSort('weeklyCoins')}
                  className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold cursor-pointer transition-colors ${
                    lbSort === 'weeklyCoins'
                      ? 'bg-[#991B1B] text-[#FFFBEB]'
                      : 'text-[#78350F]'
                  }`}
                >
                  {lang === 'en' ? 'Weekly Xu' : 'Thành tích tuần'}
                </button>
                <button
                  type="button"
                  onClick={() => setLbSort('questsCompleted')}
                  className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold cursor-pointer transition-colors ${
                    lbSort === 'questsCompleted'
                      ? 'bg-[#991B1B] text-[#FFFBEB]'
                      : 'text-[#78350F]'
                  }`}
                >
                  {lang === 'en' ? 'Quests Completed' : 'Nhiệm vụ'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#F59E0B]/30 overflow-hidden">
              {lbLoading ? (
                <div className="p-8 text-center text-sm text-[#78350F]">
                  Đang tải bảng xếp hạng...
                </div>
              ) : lbEntries.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#78350F]">
                  {lang === 'en'
                    ? 'Sign in with Google and spin to record your weekly Tết score!'
                    : 'Đăng nhập Google và quay Vòng Quay Lì Xì để lên bảng xếp hạng tuần này!'}
                </div>
              ) : (
                <div className="divide-y divide-[#FEF3C7]">
                  {lbEntries.map((row, idx) => {
                    const isSelf = currentUserUid && row.uid === currentUserUid;
                    return (
                      <div
                        key={row.uid}
                        className={`px-4 py-3 flex items-center justify-between gap-3 ${
                          isSelf ? 'bg-[#FFFBEB]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg text-xs font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums ${
                              idx === 0
                                ? 'bg-[#FACC15] text-[#450A0A]'
                                : idx === 1
                                  ? 'bg-slate-200 text-slate-900'
                                  : idx === 2
                                    ? 'bg-amber-700 text-white'
                                    : 'bg-[#FEF3C7] text-[#78350F]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold text-[#450A0A] truncate">
                              {row.displayName}{' '}
                              {row.isPlus && (
                                <span className="text-[11px] font-extrabold text-[#0B63F6]">
                                  · DSPLUS
                                </span>
                              )}
                            </p>
                            <p className="text-[12px] text-[#78350F] truncate">
                              {row.equippedTitle || 'Người Chơi Tân Xuân'} · {row.totalSpins} lượt quay
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-[14px] font-extrabold text-[#991B1B]">
                            {lbSort === 'weeklyCoins'
                              ? `${row.weeklyCoins.toLocaleString('vi-VN')} Xu`
                              : `${row.questsCompleted} nhiệm vụ`}
                          </p>
                          <p className="text-[11px] text-[#78350F]">
                            {lbSort === 'weeklyCoins'
                              ? `${row.questsCompleted} nhiệm vụ`
                              : `${row.weeklyCoins.toLocaleString('vi-VN')} Xu tuần`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
