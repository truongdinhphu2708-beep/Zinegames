import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Atom,
  Award,
  CheckCircle2,
  ChevronLeft,
  Coins,
  Crown,
  Flame,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Snowflake,
  TicketPercent,
  Trash2,
  Trophy,
  Truck,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import bannerStarcatcherHero from '../assets/images/banner_starcatcher_hero_1796729795954.jpg';
import itemBanhTrangArt from '../assets/images/item_banhtrang_art_1796729797076.jpg';
import itemVietnamTruckArt from '../assets/images/item_vietnam_truck_art_1796729795469.jpg';
import { DIFFICULTY_OPTIONS, SHOP_ITEMS } from '../data/initialData';
import {
  GameDifficulty,
  GameScoreEntry,
  PromoCodeRecord,
  ShopItemOverride,
  SupportItemId,
} from '../types';
import { formatAtHandle } from '../utils/handleUtils';
import { playUiSound } from '../utils/soundEffects';
import { GlobalLeaderboard } from './GlobalLeaderboard';
import {
  LandscapeGameViewport,
  requestGameFullscreen,
  useLandscapeStage,
} from './LandscapeGameViewport';
import { UserHandleBadge } from './UserHandleBadge';
import { AnimatedBagIcon } from './InteractiveControls';

export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

// Note: Support items ('truck', 'banhtrang') are strictly purchasable in Shop and NEVER spawn randomly.
type FallingItemKind =
  | 'snack'
  | 'lixi'
  | 'lantern'
  | 'rare'
  | 'nitro'
  | 'enlarge'
  | 'slow'
  | 'chili'
  | 'durian'
  | 'firecracker';

type SnackVariant = 'fishball' | 'mango' | 'banhtrang';

interface FallingItem {
  id: number;
  kind: FallingItemKind;
  snackVariant?: SnackVariant;
  x: number;
  y: number;
  radius: number;
  vy: number;
  rotation: number;
  vRot: number;
  wobbleSeed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  isSmoke?: boolean;
}

interface BlossomPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  swayOffset: number;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  twinkleOffset: number;
}

interface CaughtLootItem {
  kind: 'snack' | 'lixi' | 'lantern' | 'rare';
  snackVariant?: SnackVariant;
  rx: number;
  ry: number;
  rot: number;
  ageSec: number;
}

interface VietnamScene {
  id: string;
  name: string;
  subtitle: string;
  src: string | null;
  proceduralMode?: 'nightfestival' | 'fireworks_tet';
}

interface CompletedRunPayload {
  difficulty: GameDifficulty;
  score: number;
  starsCaught: number;
  maxCombo: number;
  durationSec: number;
  coinsEarned: number;
}

interface StarCatcherGameProps {
  bestScore: number;
  gamesPlayed?: number;
  totalStars?: number;
  coins?: number;
  truckItems?: number;
  banhTrangItems?: number;
  scores?: GameScoreEntry[];
  playerName: string;
  playerEmail?: string | null;
  currentUserUid?: string | null;
  soundEffects?: boolean;
  autoStartKey?: number;
  onGoogleSignIn?: () => void;
  onToggleSound?: () => void;
  onOpenSettings?: () => void;
  onBuyShopItem?: (itemId: SupportItemId) => boolean;
  onConsumeSupportItem?: (itemId: SupportItemId) => boolean;
  onDeleteScore?: (scoreId: string) => void;
  onExitMenu?: () => void;
  onPhaseChange?: (phase: GamePhase) => void;
  onCompleteRun: (run: CompletedRunPayload) => void;
  shopItemsOverride?: Record<SupportItemId, ShopItemOverride>;
  publicVouchers?: PromoCodeRecord[];
  onOpenPromoModal?: (initialCode?: string) => void;
}

interface HudSnapshot {
  score: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  lives: number;
  itemsCaught: number;
  rareCaught: number;
  bigLixiCount: number;
  shieldSec: number;
  spicySec: number;
  slowSec: number;
  nitroSec: number;
  enlargeSec: number;
  shrinkSec: number;
  truckSec: number;
  banhTrangSec: number;
  durationSec: number;
  coinsEarned: number;
  revivesUsed: number;
  isNewRecord: boolean;
}

const ZINE_LOGO_SRC = '/assets/aistudio/CM_20261205_144053_0000_299418b0.png';
const BASKET_ASPECT = 264 / 480;
const SCENE_DURATION_MS = 16000;
const TRANSITION_DURATION_MS = 1200;

const ZERO_LIXI_MESSAGES = [
  'Lì xì 0đ · Còn cái nịt!',
  '0đ · Chúc bạn may mắn nha!',
  '0đ · Lấy vía vui vẻ thôi!',
  'Lì xì 0đ · Đẹp trai xinh gái!',
];

const SNACK_LABELS: Record<SnackVariant, string> = {
  fishball: 'Cá viên chiên',
  mango: 'Xoài lắc',
  banhtrang: 'Bánh tráng',
};

const VIETNAM_SCENES: VietnamScene[] = [
  {
    id: 'halong',
    name: 'Vịnh Hạ Long · Quảng Ninh',
    subtitle: 'Thuyền buồm nâu rực nắng hoàng hôn trên vịnh ngọc',
    src: '/assets/backgrounds/vn_halong_bay.jpg',
  },
  {
    id: 'hoian',
    name: 'Phố Cổ Hội An · Quảng Nam',
    subtitle: 'Hoa đăng lung linh bên dòng sông Hoài',
    src: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
  },
  {
    id: 'cairang',
    name: 'Chợ Nổi Cái Răng · Cần Thơ',
    subtitle: 'Bình minh rộn ràng ghe thuyền miền Tây sông nước',
    src: '/assets/backgrounds/vn_cairang_market.jpg',
  },
  {
    id: 'danang',
    name: 'Cầu Rồng · Đà Nẵng',
    subtitle: 'Rồng vàng rực sáng bên bờ sông Hàn đêm hội',
    src: '/assets/backgrounds/vn_danang_dragon.jpg',
  },
  {
    id: 'hue',
    name: 'Ngọ Môn · Cố Đô Huế',
    subtitle: 'Đèn lồng thả trời đêm soi bóng hồ sen kinh thành',
    src: '/assets/backgrounds/vn_hue_citadel.jpg',
  },
  {
    id: 'mucangchai',
    name: 'Mù Cang Chải · Yên Bái',
    subtitle: 'Ruộng bậc thang mùa lúa chín vàng rực Tây Bắc',
    src: '/assets/backgrounds/vn_mucangchai_rice.jpg',
  },
  {
    id: 'saigon',
    name: 'Chợ Bến Thành · Sài Gòn',
    subtitle: 'Đêm pháo hoa rộn ràng hoa mai vàng phố thị',
    src: '/assets/backgrounds/vn_saigon_fireworks.jpg',
  },
  {
    id: 'trangan_boat',
    name: 'Tràng An · Ninh Bình',
    subtitle: 'Thuyền nan áo dài trên dòng sông xanh non nước',
    src: '/assets/aistudio/1762108107779_3_2_00fc0476.jpg',
  },
  {
    id: 'teahills',
    name: 'Đồi Chè Cao Nguyên · Lâm Đồng',
    subtitle: 'Đồi chè xanh mướt giữa mây trời đại ngàn',
    src: '/assets/aistudio/cao-nguyen-Cameron_ffcc7ab3.jpg',
  },
  {
    id: 'thuydinh',
    name: 'Thủy Đình Tràng An · Ninh Bình',
    subtitle: 'Nắng vàng hoàng hôn giữa núi non kỳ vĩ',
    src: '/assets/aistudio/Untitled-1-175135882272etu_5b304c5e.png',
  },
  {
    id: 'landmark81',
    name: 'Landmark 81 · TP. Hồ Chí Minh',
    subtitle: 'Đêm rực rỡ cờ đỏ sao vàng bên sông Sài Gòn',
    src: '/assets/aistudio/the-landmark-la-toa-nha-cao-nhat-viet-nam-va-ca-khu-vuc-dong-nam-a_66dced9a.jpg',
  },
  {
    id: 'hoankiem',
    name: 'Hồ Hoàn Kiếm · Hà Nội',
    subtitle: 'Tháp Rùa cổ kính nghìn năm văn hiến',
    src: '/assets/aistudio/Hoan_Kiem_10082026_6a5d41b0.jpg',
  },
  {
    id: 'nightfestival',
    name: 'Đêm Hội Sân Đình',
    subtitle: 'Mái ngói cổ & đèn lồng rực sáng giữa trăng rằm',
    src: null,
    proceduralMode: 'nightfestival',
  },
  {
    id: 'fireworks_tet',
    name: 'Đêm Giao Thừa Pháo Hoa',
    subtitle: 'Pháo hoa nở rộ bầu trời mừng xuân Việt Nam',
    src: null,
    proceduralMode: 'fireworks_tet',
  },
];

function getComboMultiplier(combo: number): number {
  if (combo >= 22) return 5;
  if (combo >= 15) return 4;
  if (combo >= 9) return 3;
  if (combo >= 4) return 2;
  return 1;
}

function calcCoinsEarned(score: number, itemsCaught: number): number {
  return Math.max(10, Math.floor(score / 10) + Math.floor(itemsCaught / 2));
}

const NonLaIcon: React.FC<{ active?: boolean; className?: string; light?: boolean }> = ({
  active = true,
  className = 'w-5 h-5',
  light = false,
}) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 4.2L2.5 16.4c3.1 1.6 6.3 2.2 9.5 2.2s6.4-.6 9.5-2.2L12 4.2z"
      fill={light ? '#FFFFFF' : active ? '#FCD34D' : 'rgba(255,255,255,0.18)'}
      stroke={light ? '#E2E8F0' : active ? '#B45309' : 'rgba(255,255,255,0.35)'}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M12 4.2L8.3 17.8M12 4.2L15.7 17.8M12 4.2V18.4"
      stroke={light ? '#94A3B8' : active ? '#D97706' : 'rgba(255,255,255,0.22)'}
      strokeWidth="0.9"
      strokeLinecap="round"
    />
    <path
      d="M6.8 17.5c1.5 2.3 3.4 3.2 5.2 3.2s3.7-.9 5.2-3.2"
      fill="none"
      stroke={light ? '#EF4444' : active ? '#EF4444' : 'rgba(255,255,255,0.22)'}
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const StarCatcherGameInner: React.FC<StarCatcherGameProps> = ({
  bestScore,
  gamesPlayed = 0,
  totalStars = 0,
  coins = 0,
  truckItems = 0,
  banhTrangItems = 0,
  scores = [],
  playerName,
  playerEmail = null,
  currentUserUid = null,
  soundEffects = true,
  autoStartKey = 0,
  onGoogleSignIn,
  onToggleSound,
  onOpenSettings,
  onBuyShopItem,
  onConsumeSupportItem,
  onDeleteScore,
  onExitMenu,
  onPhaseChange,
  onCompleteRun,
  shopItemsOverride,
  publicVouchers = [],
  onOpenPromoModal,
}) => {
  const activeShopItems = shopItemsOverride ?? SHOP_ITEMS;
  const {
    logicalWidth,
    logicalHeight,
    isFullscreen,
    fullscreenSupported,
    toggleFullscreen,
    toStagePoint,
  } = useLandscapeStage();
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const [menuSubView, setMenuSubView] = useState<
    'main' | 'shop' | 'achievements' | 'leaderboard' | 'relics' | 'guide'
  >('main');
  const [shopFeedback, setShopFeedback] = useState<string | null>(null);
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [sceneProgressPct, setSceneProgressPct] = useState<number>(0);
  const [sceneBanner, setSceneBanner] = useState<VietnamScene | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    lives: 3,
    itemsCaught: 0,
    rareCaught: 0,
    bigLixiCount: 0,
    shieldSec: 0,
    spicySec: 0,
    slowSec: 0,
    nitroSec: 0,
    enlargeSec: 0,
    shrinkSec: 0,
    truckSec: 0,
    banhTrangSec: 0,
    durationSec: 0,
    coinsEarned: 0,
    revivesUsed: 0,
    isNewRecord: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneImagesRef = useRef<Record<string, HTMLImageElement>>({});

  const bestComboRecord = useMemo(
    () => scores.reduce((max, item) => Math.max(max, item.maxCombo), 0),
    [scores]
  );

  const turboBestScore = useMemo(
    () =>
      scores
        .filter((s) => s.difficulty === 'turbo')
        .reduce((max, item) => Math.max(max, item.score), 0),
    [scores]
  );

  const personalAchievements = useMemo(
    () => [
      {
        id: 'first_run',
        title: 'Khai Xuân Mở Hàng',
        desc: 'Hoàn thành ván chơi đầu tiên',
        current: Math.min(gamesPlayed, 1),
        target: 1,
        unlocked: gamesPlayed >= 1,
      },
      {
        id: 'five_runs',
        title: 'Tay Hứng Chuyên Cần',
        desc: 'Chơi đủ 5 ván lễ hội',
        current: Math.min(gamesPlayed, 5),
        target: 5,
        unlocked: gamesPlayed >= 5,
      },
      {
        id: 'score_300',
        title: 'Bội Thu Ngày Tết',
        desc: 'Đạt từ 300 điểm trong một ván',
        current: Math.min(bestScore, 300),
        target: 300,
        unlocked: bestScore >= 300,
      },
      {
        id: 'score_800',
        title: 'Vía Thần Tài',
        desc: 'Đạt từ 800 điểm trong một ván',
        current: Math.min(bestScore, 800),
        target: 800,
        unlocked: bestScore >= 800,
      },
      {
        id: 'score_1500',
        title: 'Huyền Thoại Zì Nè',
        desc: 'Chạm mốc 1.500 điểm kỷ lục',
        current: Math.min(bestScore, 1500),
        target: 1500,
        unlocked: bestScore >= 1500,
      },
      {
        id: 'items_100',
        title: 'Kho Lộc Đầy Ắp',
        desc: 'Hứng tổng cộng 100 vật phẩm',
        current: Math.min(totalStars, 100),
        target: 100,
        unlocked: totalStars >= 100,
      },
      {
        id: 'combo_15',
        title: 'Chuỗi Combo Bất Tận',
        desc: 'Đạt chuỗi Combo x15 trở lên',
        current: Math.min(bestComboRecord, 15),
        target: 15,
        unlocked: bestComboRecord >= 15,
      },
      {
        id: 'turbo_300',
        title: 'Bản Lĩnh Siêu Tốc',
        desc: 'Đạt 300 điểm ở chế độ Siêu Tốc',
        current: Math.min(turboBestScore, 300),
        target: 300,
        unlocked: turboBestScore >= 300,
      },
    ],
    [gamesPlayed, bestScore, totalStars, bestComboRecord, turboBestScore]
  );

  const unlockedAchievementsCount = useMemo(
    () => personalAchievements.filter((a) => a.unlocked).length,
    [personalAchievements]
  );

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const difficultyRef = useRef<GameDifficulty>('normal');
  const bestScoreRef = useRef<number>(bestScore);
  const onCompleteRunRef = useRef(onCompleteRun);
  const onConsumeSupportRef = useRef(onConsumeSupportItem);
  const bannerTimerRef = useRef<number | null>(null);
  const shopToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    onCompleteRunRef.current = onCompleteRun;
  }, [onCompleteRun]);

  useEffect(() => {
    onConsumeSupportRef.current = onConsumeSupportItem;
  }, [onConsumeSupportItem]);

  useEffect(() => {
    VIETNAM_SCENES.forEach((scene) => {
      if (!scene.src) return;
      const img = new Image();
      img.onload = () => {
        sceneImagesRef.current[scene.id] = img;
      };
      img.src = scene.src;
    });

    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (shopToastTimerRef.current) window.clearTimeout(shopToastTimerRef.current);
    };
  }, []);

  const simRef = useRef({
    width: 720,
    height: 520,
    basketX: 360,
    prevBasketX: 360,
    basketTilt: 0,
    basketBounceY: 0,
    basketBounceVy: 0,
    basketShakeMs: 0,
    targetBasketX: null as number | null,
    baseBasketWidth: 118,
    basketWidth: 118,
    basketHeight: Math.round(118 * BASKET_ASPECT),
    keys: { left: false, right: false },
    items: [] as FallingItem[],
    caughtLoot: [] as CaughtLootItem[],
    particles: [] as Particle[],
    petals: [] as BlossomPetal[],
    popups: [] as FloatingPopup[],
    bgStars: [] as BgStar[],
    nextItemId: 1,
    spawnTimerMs: 0,
    rareSpawnTimerMs: 16000,
    elapsedMs: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    lives: 3,
    itemsCaught: 0,
    rareCaught: 0,
    bigLixiCount: 0,
    shieldTimeMs: 0,
    spicyTimeMs: 0,
    slowTimeMs: 0,
    nitroTimeMs: 0,
    enlargeTimeMs: 0,
    shrinkTimeMs: 0,
    truckTimeMs: 0,
    banhTrangTimeMs: 0,
    shakeTimeMs: 0,
    revivesUsed: 0,
    finishedSent: false,
    lastHudSyncMs: 0,
    currentSceneIdx: 0,
    prevSceneIdx: 0,
    sceneElapsedMs: 0,
    transitionElapsedMs: TRANSITION_DURATION_MS,
    lastProgressSyncMs: 0,
  });

  const spawnBlossomShower = useCallback((count = 26) => {
    const s = simRef.current;
    const colors = ['#FACC15', '#FDE047', '#FDA4AF', '#FB7185'];
    for (let i = 0; i < count; i += 1) {
      s.petals.push({
        x: Math.random() * s.width,
        y: -12 - Math.random() * (s.height * 0.45),
        vx: (Math.random() - 0.5) * 44,
        vy: 55 + Math.random() * 75,
        size: 4 + Math.random() * 4.5,
        color: colors[i % colors.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 3.5,
        swayOffset: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 2.1 + Math.random() * 1.1,
      });
    }
  }, []);

  const triggerSceneTransition = useCallback(
    (targetIdx?: number, playChime = true) => {
      const s = simRef.current;
      const nextIdx =
        typeof targetIdx === 'number'
          ? ((targetIdx % VIETNAM_SCENES.length) + VIETNAM_SCENES.length) %
            VIETNAM_SCENES.length
          : (s.currentSceneIdx + 1) % VIETNAM_SCENES.length;

      s.prevSceneIdx = s.currentSceneIdx;
      s.currentSceneIdx = nextIdx;
      s.sceneElapsedMs = 0;
      s.transitionElapsedMs = 0;
      setSceneIndex(nextIdx);
      setSceneProgressPct(0);

      spawnBlossomShower(28);
      if (playChime) {
        playUiSound('scene');
      }

      const nextScene = VIETNAM_SCENES[nextIdx];
      setSceneBanner(nextScene);
      if (bannerTimerRef.current) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        setSceneBanner(null);
      }, 2800);
    },
    [spawnBlossomShower]
  );

  const generateBgStars = useCallback((width: number, height: number): BgStar[] => {
    const count = 48;
    const stars: BgStar[] = [];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * (height * 0.72),
        r: 0.9 + Math.random() * 1.4,
        twinkleOffset: Math.random() * Math.PI * 2,
      });
    }
    return stars;
  }, []);

  const syncHudNow = useCallback(() => {
    const s = simRef.current;
    setHud({
      score: s.score,
      combo: s.combo,
      maxCombo: s.maxCombo,
      multiplier: getComboMultiplier(s.combo),
      lives: s.lives,
      itemsCaught: s.itemsCaught,
      rareCaught: s.rareCaught,
      bigLixiCount: s.bigLixiCount,
      shieldSec: Math.ceil(s.shieldTimeMs / 1000),
      spicySec: Math.ceil(s.spicyTimeMs / 1000),
      slowSec: Math.ceil(s.slowTimeMs / 1000),
      nitroSec: Math.ceil(s.nitroTimeMs / 1000),
      enlargeSec: Math.ceil(s.enlargeTimeMs / 1000),
      shrinkSec: Math.ceil(s.shrinkTimeMs / 1000),
      truckSec: Math.ceil(s.truckTimeMs / 1000),
      banhTrangSec: Math.ceil(s.banhTrangTimeMs / 1000),
      durationSec: Math.max(1, Math.round(s.elapsedMs / 1000)),
      coinsEarned: calcCoinsEarned(s.score, s.itemsCaught),
      revivesUsed: s.revivesUsed,
      isNewRecord: s.score > 0 && s.score > bestScoreRef.current,
    });
  }, []);

  const activateSupportItem = useCallback(
    (itemId: SupportItemId) => {
      if (phaseRef.current !== 'PLAYING') return;
      const s = simRef.current;
      if (itemId === 'truck' && s.truckTimeMs > 0) return;
      if (itemId === 'banhtrang' && s.banhTrangTimeMs > 0) return;

      const consumed = onConsumeSupportRef.current?.(itemId);
      if (!consumed) return;

      if (itemId === 'truck') {
        s.truckTimeMs = 10000;
        s.slowTimeMs = 0;
        s.spicyTimeMs = 0;
        s.shrinkTimeMs = 0;
        playUiSound('truck');
        s.popups.push({
          x: s.basketX,
          y: Math.max(96, s.height - 96),
          text: 'XE TẢI VIỆT NAM 10s!',
          color: '#38BDF8',
          life: 0,
          maxLife: 1.15,
          scale: 1.25,
        });
      } else {
        s.banhTrangTimeMs = 10000;
        s.shrinkTimeMs = 0;
        playUiSound('banhtrang');
        s.popups.push({
          x: s.basketX,
          y: Math.max(96, s.height - 96),
          text: 'BÁNH TRÁNG HỨNG 10s!',
          color: '#FDE047',
          life: 0,
          maxLife: 1.15,
          scale: 1.25,
        });
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const finalizeRunIfNeeded = useCallback(() => {
    const s = simRef.current;
    if (s.finishedSent || s.elapsedMs < 500) return;
    s.finishedSent = true;
    onCompleteRunRef.current({
      difficulty: difficultyRef.current,
      score: s.score,
      starsCaught: s.itemsCaught,
      maxCombo: s.maxCombo,
      durationSec: Math.max(1, Math.round(s.elapsedMs / 1000)),
      coinsEarned: calcCoinsEarned(s.score, s.itemsCaught),
    });
  }, []);

  const startNewGame = useCallback(
    (selectedDiff?: GameDifficulty) => {
      requestGameFullscreen();
      const diffId = selectedDiff ?? difficultyRef.current;
      const cfg =
        DIFFICULTY_OPTIONS.find((d) => d.id === diffId) ?? DIFFICULTY_OPTIONS[1];
      const s = simRef.current;

      const bw = Math.max(96, Math.min(134, Math.round(s.width * 0.21)));
      s.baseBasketWidth = bw;
      s.basketWidth = bw;
      s.basketHeight = Math.round(bw * BASKET_ASPECT);
      s.basketX = s.width / 2;
      s.prevBasketX = s.width / 2;
      s.basketTilt = 0;
      s.basketBounceY = 0;
      s.basketBounceVy = 0;
      s.basketShakeMs = 0;
      s.targetBasketX = null;
      s.items = [];
      s.caughtLoot = [];
      s.particles = [];
      s.popups = [];
      s.spawnTimerMs = 420;
      s.rareSpawnTimerMs = 15000 + Math.random() * 4500;
      s.elapsedMs = 0;
      s.score = 0;
      s.combo = 0;
      s.maxCombo = 0;
      s.lives = cfg.startingLives;
      s.itemsCaught = 0;
      s.rareCaught = 0;
      s.bigLixiCount = 0;
      s.shieldTimeMs = 0;
      s.spicyTimeMs = 0;
      s.slowTimeMs = 0;
      s.nitroTimeMs = 0;
      s.enlargeTimeMs = 0;
      s.shrinkTimeMs = 0;
      s.truckTimeMs = 0;
      s.banhTrangTimeMs = 0;
      s.shakeTimeMs = 0;
      s.revivesUsed = 0;
      s.finishedSent = false;
      s.lastHudSyncMs = 0;

      setMenuSubView('main');
      setDifficulty(diffId);
      difficultyRef.current = diffId;
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      syncHudNow();
      playUiSound('select');
    },
    [syncHudNow]
  );

  const handleReviveRun = useCallback(() => {
    const s = simRef.current;
    if (s.revivesUsed >= 1 || phaseRef.current !== 'GAME_OVER') return;
    s.revivesUsed += 1;
    s.lives = 1;
    s.shieldTimeMs = 3000;
    s.spicyTimeMs = 0;
    s.slowTimeMs = 0;
    s.shrinkTimeMs = 0;
    s.items = s.items.filter(
      (it) => it.kind !== 'firecracker' || it.y < s.height * 0.55
    );
    s.finishedSent = false;
    setPhase('PLAYING');
    phaseRef.current = 'PLAYING';
    syncHudNow();
    playUiSound('remember');
  }, [syncHudNow]);

  const lastAutoStartKeyRef = useRef<number>(0);
  useEffect(() => {
    if (autoStartKey > 0 && autoStartKey !== lastAutoStartKeyRef.current) {
      lastAutoStartKeyRef.current = autoStartKey;
      const timer = window.setTimeout(() => {
        startNewGame(difficultyRef.current);
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [autoStartKey, startNewGame]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      playUiSound('tap');
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (phaseRef.current === 'PAUSED') {
      playUiSound('tap');
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.keys.left = true;
        simRef.current.targetBasketX = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.keys.right = true;
        simRef.current.targetBasketX = null;
      } else if (e.key === '1') {
        if (phaseRef.current === 'PLAYING') activateSupportItem('truck');
      } else if (e.key === '2') {
        if (phaseRef.current === 'PLAYING') activateSupportItem('banhtrang');
      } else if (e.key === 'Escape' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.keys.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activateSupportItem, togglePause]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resizeCanvas = () => {
      const width = Math.max(300, Math.round(container.clientWidth || logicalWidth));
      const height = Math.max(260, Math.round(container.clientHeight || logicalHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const prevW = simRef.current.width || width;
      const ratio = simRef.current.basketX / prevW;
      const bw = Math.max(88, Math.min(134, Math.round(width * 0.18)));

      simRef.current.width = width;
      simRef.current.height = height;
      simRef.current.baseBasketWidth = bw;
      const activeScale =
        simRef.current.truckTimeMs > 0
          ? 2.15
          : simRef.current.banhTrangTimeMs > 0
          ? 1.92
          : simRef.current.enlargeTimeMs > 0
          ? 1.42
          : simRef.current.shrinkTimeMs > 0
          ? 0.78
          : 1;
      simRef.current.basketWidth = Math.min(width - 24, Math.round(bw * activeScale));
      simRef.current.basketHeight = Math.round(
        bw * BASKET_ASPECT * (activeScale > 1.7 ? 1.18 : activeScale)
      );
      simRef.current.basketX = Math.max(
        simRef.current.basketWidth / 2 + 8,
        Math.min(width - simRef.current.basketWidth / 2 - 8, ratio * width)
      );

      if (simRef.current.bgStars.length === 0) {
        simRef.current.bgStars = generateBgStars(width, height);
      }
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(container);
    return () => ro.disconnect();
  }, [generateBgStars, logicalWidth, logicalHeight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const spawnBurst = (
      x: number,
      y: number,
      color: string,
      count = 12,
      includeSmoke = false
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 75 + Math.random() * 145;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          radius: 2 + Math.random() * 2.6,
          color,
          alpha: 1,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25,
        });
      }
      if (includeSmoke) {
        for (let i = 0; i < 8; i += 1) {
          const angle = Math.PI + (Math.random() - 0.5) * Math.PI;
          const speed = 25 + Math.random() * 65;
          s.particles.push({
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 8,
            vx: Math.cos(angle) * speed,
            vy: -25 - Math.random() * 55,
            radius: 6 + Math.random() * 6,
            color: i % 2 === 0 ? '#94A3B8' : '#475569',
            alpha: 0.72,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.25,
            isSmoke: true,
          });
        }
      }
    };

    const addPopup = (x: number, y: number, text: string, color: string, scale = 1) => {
      const clampedX = Math.max(76, Math.min(simRef.current.width - 76, x));
      simRef.current.popups.push({
        x: clampedX,
        y,
        text,
        color,
        life: 0,
        maxLife: 0.96,
        scale,
      });
    };

    const spawnFallingItem = (forcedRare = false) => {
      const s = simRef.current;
      const cfg =
        DIFFICULTY_OPTIONS.find((d) => d.id === difficultyRef.current) ??
        DIFFICULTY_OPTIONS[1];

      const timeFactor = Math.min(1, s.elapsedMs / 95000);
      const easeRamp =
        1 + (1 - Math.pow(1 - timeFactor, 2)) * 0.5 + Math.min(0.26, s.itemsCaught * 0.003);

      let kind: FallingItemKind = 'snack';
      let snackVariant: SnackVariant | undefined;

      if (forcedRare) {
        kind = 'rare';
      } else {
        const earlyFactor = Math.min(1, s.elapsedMs / 8000);
        const firecrackerChance = cfg.meteorChance * (0.45 + 0.55 * earlyFactor);
        const chiliChance = 0.055;
        const durianChance = 0.055;
        const slowChance = 0.055;
        const nitroChance = 0.06;
        const enlargeChance = 0.06;
        const lanternChance = 0.095;
        const lixiChance = 0.195;

        const roll = Math.random();
        let cursor = firecrackerChance;
        if (roll < cursor) {
          kind = 'firecracker';
        } else if (roll < (cursor += chiliChance)) {
          kind = 'chili';
        } else if (roll < (cursor += durianChance)) {
          kind = 'durian';
        } else if (roll < (cursor += slowChance)) {
          kind = 'slow';
        } else if (roll < (cursor += nitroChance)) {
          kind = 'nitro';
        } else if (roll < (cursor += enlargeChance)) {
          kind = 'enlarge';
        } else if (roll < (cursor += lanternChance)) {
          kind = 'lantern';
        } else if (roll < (cursor += lixiChance)) {
          kind = 'lixi';
        } else {
          kind = 'snack';
          const variants: SnackVariant[] = ['fishball', 'mango', 'banhtrang'];
          snackVariant = variants[Math.floor(Math.random() * variants.length)];
        }
      }

      const radius =
        kind === 'rare' || kind === 'durian'
          ? 18
          : kind === 'firecracker' || kind === 'nitro' || kind === 'enlarge' || kind === 'slow'
          ? 17
          : kind === 'lantern' || kind === 'lixi'
          ? 16
          : 15;

      const x = radius + 18 + Math.random() * Math.max(40, s.width - (radius + 18) * 2);

      const baseSpeed =
        kind === 'rare'
          ? 310
          : kind === 'nitro'
          ? 238
          : kind === 'enlarge'
          ? 210
          : kind === 'slow'
          ? 205
          : kind === 'firecracker'
          ? 208 + Math.random() * 52
          : kind === 'durian'
          ? 222 + Math.random() * 45
          : kind === 'lantern'
          ? 196
          : kind === 'lixi'
          ? 200 + Math.random() * 38
          : kind === 'chili'
          ? 212 + Math.random() * 40
          : 186 + Math.random() * 44;

      s.items.push({
        id: s.nextItemId++,
        kind,
        snackVariant,
        x,
        y: -radius - 10,
        radius,
        vy: baseSpeed * cfg.speedMultiplier * easeRamp,
        rotation: (Math.random() - 0.5) * 0.25,
        vRot:
          kind === 'lantern' || kind === 'lixi' || kind === 'nitro' || kind === 'enlarge'
            ? (Math.random() - 0.5) * 0.9
            : kind === 'rare'
            ? 2.2
            : (Math.random() - 0.5) * 2.2,
        wobbleSeed: Math.random() * Math.PI * 2,
      });
    };

    const drawStarShape = (
      cx: number,
      cy: number,
      spikes: number,
      outerR: number,
      innerR: number,
      rot: number
    ) => {
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i += 1) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = rot + (i * Math.PI) / spikes;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const drawCornerLantern = (
      x: number,
      yOffset: number,
      sway: number,
      scale = 1,
      alpha = 0.85
    ) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, yOffset);
      ctx.rotate(sway);
      ctx.scale(scale, scale);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 18);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.shadowColor = 'rgba(245, 158, 11, 0.5)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(0, 32, 11, 14, 0, 0, Math.PI * 2);
      const lGrad = ctx.createRadialGradient(0, 30, 2, 0, 32, 14);
      lGrad.addColorStop(0, '#FEF08A');
      lGrad.addColorStop(0.6, '#EA580C');
      lGrad.addColorStop(1, '#991B1B');
      ctx.fillStyle = lGrad;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-5, 17, 10, 3);
      ctx.fillRect(-5, 44, 10, 3);

      ctx.beginPath();
      ctx.moveTo(0, 47);
      ctx.lineTo(0, 58);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    };

    const drawFestivalDepthOverlay = (width: number, height: number, tSec: number) => {
      ctx.save();

      const bokehSpots = [
        { x: width * 0.12, y: height * 0.24, r: 24, c: 'rgba(251, 146, 60, 0.16)' },
        { x: width * 0.34, y: height * 0.18, r: 18, c: 'rgba(250, 204, 21, 0.12)' },
        { x: width * 0.68, y: height * 0.22, r: 22, c: 'rgba(244, 63, 94, 0.14)' },
        { x: width * 0.88, y: height * 0.3, r: 20, c: 'rgba(250, 204, 21, 0.15)' },
      ];
      bokehSpots.forEach((b, idx) => {
        const driftY = Math.sin(tSec * 0.9 + idx * 1.4) * 4;
        const g = ctx.createRadialGradient(b.x, b.y + driftY, 2, b.x, b.y + driftY, b.r);
        g.addColorStop(0, b.c);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y + driftY, b.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = 'rgba(7, 11, 26, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height - 34);
      ctx.quadraticCurveTo(width * 0.12, height - 56, width * 0.26, height - 36);
      ctx.lineTo(width * 0.36, height - 30);
      ctx.quadraticCurveTo(width * 0.52, height - 52, width * 0.72, height - 32);
      ctx.quadraticCurveTo(width * 0.86, height - 56, width, height - 36);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      const swayA = Math.sin(tSec * 1.35) * 0.05;
      const swayB = Math.sin(tSec * 1.35 + 1.4) * 0.05;
      drawCornerLantern(24, 54, swayA, 0.72, 0.45);
      drawCornerLantern(width - 24, 54, swayB, 0.72, 0.45);

      ctx.restore();
    };

    const drawProceduralScene = (
      mode: 'nightfestival' | 'fireworks_tet',
      width: number,
      height: number,
      tSec: number
    ) => {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (mode === 'fireworks_tet') {
        bgGrad.addColorStop(0, '#040B1C');
        bgGrad.addColorStop(0.55, '#141B3E');
        bgGrad.addColorStop(1, '#31102F');
      } else {
        bgGrad.addColorStop(0, '#070D21');
        bgGrad.addColorStop(0.55, '#111A3D');
        bgGrad.addColorStop(1, '#231433');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      if (mode === 'fireworks_tet') {
        // Animated Vietnamese Tet Fireworks in deep night sky
        const bursts = [
          { cx: width * 0.26, cy: height * 0.26, color: '#FACC15', speed: 1.2, phase: 0 },
          { cx: width * 0.72, cy: height * 0.22, color: '#FB7185', speed: 1.05, phase: 1.8 },
          { cx: width * 0.5, cy: height * 0.34, color: '#38BDF8', speed: 1.35, phase: 3.1 },
        ];
        bursts.forEach((b) => {
          const cycle = ((tSec * b.speed + b.phase) % 2.4) / 2.4;
          const rMax = 68;
          const radius = cycle * rMax;
          const fade = Math.max(0, 1 - cycle);
          ctx.save();
          ctx.globalAlpha = fade * 0.85;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 2;
          for (let k = 0; k < 14; k += 1) {
            const ang = (k * Math.PI * 2) / 14;
            ctx.beginPath();
            ctx.moveTo(b.cx + Math.cos(ang) * radius * 0.4, b.cy + Math.sin(ang) * radius * 0.4);
            ctx.lineTo(b.cx + Math.cos(ang) * radius, b.cy + Math.sin(ang) * radius);
            ctx.stroke();
          }
          ctx.restore();
        });
      } else {
        const moonX = width * 0.8;
        const moonY = height * 0.22;
        const moonHalo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 92);
        moonHalo.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
        moonHalo.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = moonHalo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 92, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(254, 249, 195, 0.88)';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      simRef.current.bgStars.forEach((st) => {
        const alpha = 0.24 + 0.48 * Math.abs(Math.sin(tSec * 1.3 + st.twinkleOffset));
        ctx.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = 'rgba(10, 15, 32, 0.78)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height - 50);
      ctx.quadraticCurveTo(width * 0.16, height - 86, width * 0.34, height - 52);
      ctx.lineTo(width * 0.65, height - 48);
      ctx.quadraticCurveTo(width * 0.82, height - 84, width, height - 48);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    };

    const drawSingleSceneLayer = (
      sIdx: number,
      width: number,
      height: number,
      tSec: number,
      alpha: number,
      zoomFactor: number
    ) => {
      if (alpha <= 0.005) return;
      const scene = VIETNAM_SCENES[sIdx] ?? VIETNAM_SCENES[0];
      const img = scene.src ? sceneImagesRef.current[scene.id] : undefined;

      ctx.save();
      ctx.globalAlpha = alpha;

      if (img && img.complete && img.naturalWidth > 0) {
        const baseScale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
        const drawW = img.naturalWidth * baseScale * zoomFactor;
        const drawH = img.naturalHeight * baseScale * zoomFactor;
        const panX = Math.sin(tSec * 0.22 + sIdx) * 8;
        const dx = (width - drawW) / 2 + panX;
        const dy = (height - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);

        // Balanced twilight scrim so falling sprites & popups always read crisply
        const scrim = ctx.createLinearGradient(0, 0, 0, height);
        scrim.addColorStop(0, 'rgba(7, 11, 28, 0.56)');
        scrim.addColorStop(0.52, 'rgba(7, 11, 28, 0.44)');
        scrim.addColorStop(1, 'rgba(7, 11, 28, 0.7)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      } else {
        drawProceduralScene(scene.proceduralMode ?? 'nightfestival', width, height, tSec);
      }

      ctx.restore();
    };

    const drawVietnameseTransitionOverlay = (
      width: number,
      height: number,
      rawProgress: number
    ) => {
      if (rawProgress >= 1) return;
      const ease =
        rawProgress < 0.5
          ? 4 * rawProgress * rawProgress * rawProgress
          : 1 - Math.pow(-2 * rawProgress + 2, 3) / 2;
      const bell = Math.sin(rawProgress * Math.PI);

      const cx = width * 0.5;
      const cy = height * 0.48;
      const maxR = Math.hypot(width, height) * 0.55;
      const ringR = Math.max(12, ease * maxR);

      ctx.save();

      const aura = ctx.createRadialGradient(cx, cy, ringR * 0.15, cx, cy, ringR * 1.15);
      aura.addColorStop(0, `rgba(254, 240, 138, ${(0.18 * bell).toFixed(3)})`);
      aura.addColorStop(0.55, `rgba(220, 38, 38, ${(0.12 * bell).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      ctx.translate(cx, cy);
      ctx.rotate(ease * 0.65);

      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 * bell).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(251, 146, 60, ${(0.4 * bell).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      const petalCount = 8;
      const petalR = ringR * 0.46;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.48 * bell).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < petalCount; i += 1) {
        const ang = (i * Math.PI * 2) / petalCount;
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(petalR * 0.42, -petalR * 0.55, 0, -petalR);
        ctx.quadraticCurveTo(-petalR * 0.42, -petalR * 0.55, 0, 0);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    const drawSnackIcon = (variant: SnackVariant, radius: number) => {
      if (variant === 'fishball') {
        ctx.beginPath();
        ctx.moveTo(-radius * 0.65, radius * 0.65);
        ctx.lineTo(radius * 0.65, -radius * 0.65);
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        const offsets = [-radius * 0.36, 0, radius * 0.36];
        offsets.forEach((off, idx) => {
          ctx.beginPath();
          ctx.arc(off, -off, radius * 0.33, 0, Math.PI * 2);
          ctx.fillStyle = idx === 1 ? '#F59E0B' : '#FBBF24';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#78350F';
          ctx.stroke();
        });
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, -1, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (variant === 'mango') {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.68, radius * 0.92, -0.25, 0, Math.PI * 2);
        const mGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
        mGrad.addColorStop(0, '#A3E635');
        mGrad.addColorStop(0.5, '#FACC15');
        mGrad.addColorStop(1, '#F59E0B');
        ctx.fillStyle = mGrad;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#FEF9C3';
        ctx.stroke();

        ctx.fillStyle = '#DC2626';
        [
          [-3, -4],
          [3, 1],
          [-2, 5],
          [4, -5],
        ].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.beginPath();
        ctx.moveTo(-radius * 0.68, -radius * 0.45);
        ctx.lineTo(radius * 0.68, -radius * 0.45);
        ctx.lineTo(0, radius * 0.88);
        ctx.closePath();
        ctx.fillStyle = '#FB923C';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#FED7AA';
        ctx.stroke();

        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(-4, -3, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(4, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(0, 1, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawCaughtLoot = (loot: CaughtLootItem) => {
      if (loot.kind === 'lixi') {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.roundRect(-5.5, -7.5, 11, 15, 2);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, -1, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (loot.kind === 'lantern') {
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2, 7.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#0EA5E9';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = '#E0F2FE';
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-3.2, -7.5, 6.4, 2);
        ctx.fillRect(-3.2, 5.5, 6.4, 2);
      } else if (loot.kind === 'rare') {
        drawStarShape(0, 0, 5, 8.5, 4, 0);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#FEF9C3';
        ctx.stroke();
      } else {
        drawSnackIcon(loot.snackVariant ?? 'fishball', 7.5);
      }
    };

    // Draw 3D Vietnamese Cargo Truck Catcher (10s Shop Support Item)
    const drawVietnamTruckCatcher = (
      bw: number,
      bh: number,
      facingRight: boolean,
      tSec: number
    ) => {
      ctx.save();
      const dir = facingRight ? 1 : -1;
      ctx.scale(dir, 1);

      const halfW = bw * 0.48;
      const bedLeft = -halfW;
      const bedRight = halfW * 0.46;
      const cabLeft = bedRight + 3;
      const cabRight = halfW;
      const wheelY = bh * 0.34;
      const bedBottomY = bh * 0.24;
      const bedTopY = -bh * 0.24;

      // Golden energy outline under truck
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfW * 1.05, bh * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Rear Cargo Bed Back Wall
      ctx.fillStyle = '#1E40AF';
      ctx.beginPath();
      ctx.roundRect(bedLeft, bedTopY, bedRight - bedLeft, bedBottomY - bedTopY, 6);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#93C5FD';
      ctx.stroke();

      // Caught Loot riding inside the cargo bed
      simRef.current.caughtLoot.slice(-8).forEach((loot, idx) => {
        const lx = bedLeft + 16 + ((idx * 23) % Math.max(24, bedRight - bedLeft - 32));
        const ly = bedTopY + 6 + (idx % 2) * 5;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(loot.rot * 0.5);
        drawCaughtLoot(loot);
        ctx.restore();
      });

      // Cargo Bed Front Side Rail with Blue-White-Red Vietnamese Truck Striping
      const bedGrad = ctx.createLinearGradient(0, bedTopY + 8, 0, bedBottomY);
      bedGrad.addColorStop(0, '#38BDF8');
      bedGrad.addColorStop(0.45, '#0284C7');
      bedGrad.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = bedGrad;
      ctx.beginPath();
      ctx.roundRect(bedLeft, bedTopY + 10, bedRight - bedLeft, bedBottomY - (bedTopY + 10), 5);
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Vertical cargo ribs + VN badge
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(bedLeft + 10, bedTopY + 16, 30, 12);
      ctx.fillStyle = '#FACC15';
      ctx.font = '900 8px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VN', bedLeft + 25, bedTopY + 22);

      // Cab body
      const cabGrad = ctx.createLinearGradient(cabLeft, -bh * 0.48, cabRight, bedBottomY);
      cabGrad.addColorStop(0, '#F8FAFC');
      cabGrad.addColorStop(0.55, '#E2E8F0');
      cabGrad.addColorStop(1, '#94A3B8');
      ctx.fillStyle = cabGrad;
      ctx.beginPath();
      ctx.moveTo(cabLeft, bedBottomY);
      ctx.lineTo(cabLeft, -bh * 0.48);
      ctx.lineTo(cabRight - 14, -bh * 0.48);
      ctx.quadraticCurveTo(cabRight, -bh * 0.46, cabRight, -bh * 0.14);
      ctx.lineTo(cabRight, bedBottomY);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#38BDF8';
      ctx.stroke();

      // Cab Windshield
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(cabLeft + 6, -bh * 0.14);
      ctx.lineTo(cabLeft + 6, -bh * 0.4);
      ctx.lineTo(cabRight - 15, -bh * 0.4);
      ctx.lineTo(cabRight - 4, -bh * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Vietnamese Red Flag with Golden Star on Cab Roof!
      const flagX = cabLeft + 14;
      const flagTopY = -bh * 0.48 - 18;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(flagX, -bh * 0.48);
      ctx.lineTo(flagX, flagTopY);
      ctx.stroke();

      const wave = Math.sin(tSec * 9) * 2;
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(flagX, flagTopY);
      ctx.quadraticCurveTo(flagX - 10, flagTopY + wave, flagX - 20, flagTopY + 1);
      ctx.lineTo(flagX - 20, flagTopY + 13);
      ctx.quadraticCurveTo(flagX - 10, flagTopY + 12 + wave, flagX, flagTopY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      drawStarShape(flagX - 10, flagTopY + 6 + wave * 0.4, 5, 4, 1.8, -Math.PI / 2);
      ctx.fill();

      // Glowing Headlight Beam
      const beamGrad = ctx.createLinearGradient(cabRight, 4, cabRight + 34, 4);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(cabRight, 0);
      ctx.lineTo(cabRight + 34, -10);
      ctx.lineTo(cabRight + 34, 16);
      ctx.closePath();
      ctx.fill();

      // Heavy Chassis Bumper
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(bedLeft - 4, bedBottomY - 2, bw * 0.98, 8, 3);
      ctx.fill();

      // Rotating Wheels
      const wheelXs = [bedLeft + bw * 0.16, bedLeft + bw * 0.46, cabRight - bw * 0.12];
      wheelXs.forEach((wx) => {
        ctx.save();
        ctx.translate(wx, wheelY);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.rotate(tSec * 12);
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(-1, -4, 2, 8);
        ctx.restore();
      });

      ctx.restore();
    };

    // Draw Giant Golden Bánh Tráng Catcher Overlay (10s Shop Support Item)
    const drawBanhTrangSheet = (bw: number, bh: number, tSec: number) => {
      ctx.save();
      const sheetRX = bw * 0.52;
      const sheetRY = bh * 0.34;
      const sheetY = -bh * 0.28 + Math.sin(tSec * 5) * 1.5;

      // Glowing golden aura
      ctx.shadowColor = 'rgba(250, 204, 21, 0.75)';
      ctx.shadowBlur = 18;

      const riceGrad = ctx.createRadialGradient(-sheetRX * 0.2, sheetY - 4, 8, 0, sheetY, sheetRX);
      riceGrad.addColorStop(0, '#FEF9C3');
      riceGrad.addColorStop(0.55, '#FDE047');
      riceGrad.addColorStop(1, '#D97706');
      ctx.fillStyle = riceGrad;
      ctx.beginPath();
      ctx.ellipse(0, sheetY, sheetRX, sheetRY, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Bamboo weave crosshatch pattern inside Bánh Tráng!
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.24)';
      ctx.lineWidth = 1.2;
      for (let gx = -sheetRX; gx <= sheetRX; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, sheetY - sheetRY);
        ctx.lineTo(gx + 14, sheetY + sheetRY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(gx, sheetY + sheetRY);
        ctx.lineTo(gx + 14, sheetY - sheetRY);
        ctx.stroke();
      }
      // Toasted black & white sesame dots (mè rang)
      ctx.fillStyle = '#451A03';
      for (let i = -5; i <= 5; i += 1) {
        const sx = i * (sheetRX / 6.2);
        const sy = sheetY + Math.sin(i * 1.9) * (sheetRY * 0.45);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 2.2, 1.3, i * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    };

    const step = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const s = simRef.current;
      const cfg =
        DIFFICULTY_OPTIONS.find((d) => d.id === difficultyRef.current) ??
        DIFFICULTY_OPTIONS[1];

      // 16-second automatic Vietnamese landmark rotation so scenery never feels stale
      if (phaseRef.current !== 'PAUSED') {
        s.sceneElapsedMs += dt * 1000;
        if (s.sceneElapsedMs >= SCENE_DURATION_MS) {
          triggerSceneTransition(undefined, phaseRef.current === 'PLAYING');
        } else if (now - s.lastProgressSyncMs > 250) {
          s.lastProgressSyncMs = now;
          setSceneProgressPct(
            Math.min(100, Math.round((s.sceneElapsedMs / SCENE_DURATION_MS) * 100))
          );
        }
      }

      if (s.transitionElapsedMs < TRANSITION_DURATION_MS) {
        s.transitionElapsedMs = Math.min(
          TRANSITION_DURATION_MS,
          s.transitionElapsedMs + dt * 1000
        );
      }

      if (phaseRef.current === 'PLAYING') {
        s.elapsedMs += dt * 1000;
        if (s.shieldTimeMs > 0) s.shieldTimeMs = Math.max(0, s.shieldTimeMs - dt * 1000);
        if (s.spicyTimeMs > 0) s.spicyTimeMs = Math.max(0, s.spicyTimeMs - dt * 1000);
        if (s.slowTimeMs > 0) s.slowTimeMs = Math.max(0, s.slowTimeMs - dt * 1000);
        if (s.nitroTimeMs > 0) s.nitroTimeMs = Math.max(0, s.nitroTimeMs - dt * 1000);
        if (s.enlargeTimeMs > 0) s.enlargeTimeMs = Math.max(0, s.enlargeTimeMs - dt * 1000);
        if (s.shrinkTimeMs > 0) s.shrinkTimeMs = Math.max(0, s.shrinkTimeMs - dt * 1000);
        if (s.truckTimeMs > 0) s.truckTimeMs = Math.max(0, s.truckTimeMs - dt * 1000);
        if (s.banhTrangTimeMs > 0) s.banhTrangTimeMs = Math.max(0, s.banhTrangTimeMs - dt * 1000);
        if (s.shakeTimeMs > 0) s.shakeTimeMs = Math.max(0, s.shakeTimeMs - dt * 1000);
        if (s.basketShakeMs > 0) s.basketShakeMs = Math.max(0, s.basketShakeMs - dt * 1000);

        const sizeScale =
          s.truckTimeMs > 0
            ? 2.15
            : s.banhTrangTimeMs > 0
            ? 1.92
            : s.enlargeTimeMs > 0
            ? 1.42
            : s.shrinkTimeMs > 0
            ? 0.78
            : 1;
        const targetBW = Math.min(s.width - 24, s.baseBasketWidth * sizeScale);
        s.basketWidth += (targetBW - s.basketWidth) * Math.min(1, dt * 11);
        const heightScale = s.truckTimeMs > 0 ? 1.24 : s.banhTrangTimeMs > 0 ? 1.15 : sizeScale;
        s.basketHeight +=
          (Math.round(s.baseBasketWidth * BASKET_ASPECT * heightScale) - s.basketHeight) *
          Math.min(1, dt * 11);

        const springForce = -140 * s.basketBounceY - 12 * s.basketBounceVy;
        s.basketBounceVy += springForce * dt;
        s.basketBounceY += s.basketBounceVy * dt;

        const halfB = s.basketWidth / 2;
        const invincibleActive = s.nitroTimeMs > 0 || s.truckTimeMs > 0;
        const speedFactor =
          s.nitroTimeMs > 0 ? 1.68 : s.truckTimeMs > 0 ? 1.32 : s.slowTimeMs > 0 ? 0.48 : 1;
        const pointerDamp =
          s.nitroTimeMs > 0 ? 34 : s.truckTimeMs > 0 ? 28 : s.slowTimeMs > 0 ? 6.5 : 22;
        const moveSpeed = Math.max(480, s.width * 0.9) * speedFactor;
        s.prevBasketX = s.basketX;

        if (s.keys.left) s.basketX -= moveSpeed * dt;
        if (s.keys.right) s.basketX += moveSpeed * dt;
        if (s.targetBasketX !== null) {
          const diff = s.targetBasketX - s.basketX;
          s.basketX += diff * Math.min(1, dt * pointerDamp);
        }

        s.basketX = Math.max(halfB + 8, Math.min(s.width - halfB - 8, s.basketX));
        const vx = (s.basketX - s.prevBasketX) / dt;
        const targetTilt = Math.max(-0.14, Math.min(0.14, vx * 0.00018));
        s.basketTilt += (targetTilt - s.basketTilt) * Math.min(1, dt * 14);

        if ((s.nitroTimeMs > 0 || s.truckTimeMs > 0) && Math.abs(vx) > 45 && Math.random() < 0.65) {
          s.particles.push({
            x: s.basketX + (vx > 0 ? -halfB * 0.75 : halfB * 0.75),
            y: s.height - 20 + (Math.random() - 0.5) * 10,
            vx: -vx * 0.22 + (Math.random() - 0.5) * 35,
            vy: -20 - Math.random() * 45,
            radius: s.truckTimeMs > 0 ? 4 + Math.random() * 3 : 2.2 + Math.random() * 2,
            color:
              s.truckTimeMs > 0
                ? '#CBD5E1'
                : Math.random() < 0.5
                ? '#FACC15'
                : '#FB923C',
            alpha: 0.9,
            life: 0,
            maxLife: 0.36,
            isSmoke: s.truckTimeMs > 0,
          });
        }

        const timeProg = Math.min(1, s.elapsedMs / 90000);
        const currentInterval = Math.max(
          340,
          cfg.spawnIntervalMs * (1 - 0.42 * timeProg)
        );
        s.spawnTimerMs -= dt * 1000;
        if (s.spawnTimerMs <= 0) {
          spawnFallingItem(false);
          s.spawnTimerMs = currentInterval;
        }

        s.rareSpawnTimerMs -= dt * 1000;
        if (s.rareSpawnTimerMs <= 0) {
          spawnFallingItem(true);
          s.rareSpawnTimerMs = 15000 + Math.random() * 5000;
          addPopup(s.width * 0.5, 84, 'Lộc hiếm đang rơi!', '#FDE047', 1.05);
        }

        const basketCenterY = s.height - 16 - s.basketHeight / 2 + s.basketBounceY;
        const catchTop = basketCenterY - s.basketHeight * 0.4;
        const catchBottom = basketCenterY + s.basketHeight * 0.34;
        const fallTimeScale = s.nitroTimeMs > 0 ? 1.6 : s.slowTimeMs > 0 ? 0.78 : 1;
        const pointBoost =
          (s.nitroTimeMs > 0 || s.truckTimeMs > 0 ? 1.5 : 1) *
          (s.banhTrangTimeMs > 0 ? 1.15 : 1);

        for (let i = s.items.length - 1; i >= 0; i -= 1) {
          const item = s.items[i];
          item.y += item.vy * fallTimeScale * dt;
          item.rotation += item.vRot * dt;
          if (item.kind === 'rare') {
            item.x += Math.sin(s.elapsedMs * 0.008 + item.wobbleSeed) * 32 * dt;
          }

          const hitY = item.y + item.radius >= catchTop && item.y - item.radius <= catchBottom;
          const hitX =
            item.x >= s.basketX - halfB * 0.95 - item.radius * 0.45 &&
            item.x <= s.basketX + halfB * 0.95 + item.radius * 0.45;

          if (hitY && hitX) {
            s.items.splice(i, 1);

            const pushLoot = (
              lootKind: CaughtLootItem['kind'],
              variant?: SnackVariant
            ) => {
              const relOffset = Math.max(
                -0.28,
                Math.min(0.28, (item.x - s.basketX) / Math.max(1, s.basketWidth))
              );
              const jitterX = (Math.random() - 0.5) * 0.08;
              s.caughtLoot.push({
                kind: lootKind,
                snackVariant: variant,
                rx: Math.max(-0.3, Math.min(0.3, relOffset + jitterX)),
                ry: -0.22 + Math.random() * 0.14,
                rot: (Math.random() - 0.5) * 0.65,
                ageSec: 0,
              });
              if (s.caughtLoot.length > 14) s.caughtLoot.shift();
            };

            const prevMult = getComboMultiplier(s.combo);

            if (item.kind === 'snack') {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.itemsCaught += 1;
              const mult = getComboMultiplier(s.combo);
              const pts = Math.round(12 * mult * pointBoost);
              s.score += pts;
              pushLoot('snack', item.snackVariant);
              spawnBurst(item.x, catchTop, '#FBBF24', 10);
              const label = SNACK_LABELS[item.snackVariant ?? 'fishball'];
              addPopup(
                item.x,
                catchTop - 10,
                mult > 1 ? `${label} +${pts} (COMBO ×${mult})` : `${label} +${pts}`,
                '#FDE047',
                mult > prevMult ? 1.18 : 1
              );
              playUiSound(mult > prevMult ? 'combo' : 'catch');
            } else if (item.kind === 'lantern') {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.itemsCaught += 1;
              const mult = getComboMultiplier(s.combo);
              const pts = Math.round(25 * mult * pointBoost);
              s.score += pts;
              s.shieldTimeMs = 6000;
              pushLoot('lantern');
              spawnBurst(item.x, catchTop, '#38BDF8', 15);
              addPopup(item.x, catchTop - 10, `+${pts} · Khiên 6s`, '#7DD3FC');
              playUiSound(mult > prevMult ? 'combo' : 'remember');
            } else if (item.kind === 'lixi') {
              s.itemsCaught += 1;
              const lixiRoll = Math.random();
              if (lixiRoll < 0.28) {
                s.combo += 2;
                s.maxCombo = Math.max(s.maxCombo, s.combo);
                s.bigLixiCount += 1;
                const mult = getComboMultiplier(s.combo);
                const pts = Math.round((60 + mult * 10) * pointBoost);
                s.score += pts;
                pushLoot('lixi');
                spawnBurst(item.x, catchTop, '#FACC15', 22);
                addPopup(item.x, catchTop - 12, `Lộc Lớn! +${pts}`, '#FDE047', 1.18);
                playUiSound('lixi_big');
              } else if (lixiRoll < 0.8) {
                s.combo += 1;
                s.maxCombo = Math.max(s.maxCombo, s.combo);
                const mult = getComboMultiplier(s.combo);
                const pts = Math.round(24 * mult * pointBoost);
                s.score += pts;
                pushLoot('lixi');
                spawnBurst(item.x, catchTop, '#FB7185', 14);
                addPopup(item.x, catchTop - 10, `Lì xì +${pts}`, '#FDA4AF');
                playUiSound(mult > prevMult ? 'combo' : 'remember');
              } else {
                const msg =
                  ZERO_LIXI_MESSAGES[
                    Math.floor(Math.random() * ZERO_LIXI_MESSAGES.length)
                  ];
                const brokeStreak = s.combo >= 5;
                if (brokeStreak) {
                  s.combo = 0;
                }
                pushLoot('lixi');
                spawnBurst(item.x, catchTop, '#FCA5A5', 10);
                addPopup(
                  item.x,
                  catchTop - 12,
                  brokeStreak ? 'Lì xì 0đ · Đứt chuỗi!' : msg,
                  '#FDE68A'
                );
                playUiSound('lixi_empty');
              }
            } else if (item.kind === 'rare') {
              s.combo += 2;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.itemsCaught += 1;
              s.rareCaught += 1;
              const pts = Math.round(100 * pointBoost);
              s.score += pts;
              pushLoot('rare');
              spawnBurst(item.x, catchTop, '#FDE047', 24);
              addPopup(item.x, catchTop - 14, `Lộc Hiếm +${pts}!`, '#FEF08A', 1.22);
              playUiSound('lixi_big');
            } else if (item.kind === 'nitro') {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.itemsCaught += 1;
              s.score += 30;
              s.nitroTimeMs = 3000;
              s.slowTimeMs = 0;
              s.spicyTimeMs = 0;
              s.shrinkTimeMs = 0;
              spawnBurst(item.x, catchTop, '#FB923C', 22);
              addPopup(item.x, catchTop - 12, 'NITRO BẤT TỬ 3s! +30', '#FDBA74', 1.15);
              playUiSound('nitro');
            } else if (item.kind === 'enlarge') {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.itemsCaught += 1;
              s.score += 25;
              s.enlargeTimeMs = 3000;
              s.shrinkTimeMs = 0;
              spawnBurst(item.x, catchTop, '#34D399', 18);
              addPopup(item.x, catchTop - 12, 'Phóng to rổ 3s!', '#6EE7B7', 1.12);
              playUiSound('enlarge');
            } else if (item.kind === 'slow') {
              if (invincibleActive) {
                s.score += 15;
                spawnBurst(item.x, catchTop, '#FDBA74', 14);
                addPopup(item.x, catchTop - 12, 'Phá băng! +15', '#FDE047');
                playUiSound('shield');
              } else {
                s.slowTimeMs = 1000;
                spawnBurst(item.x, catchTop, '#38BDF8', 14);
                addPopup(item.x, catchTop - 12, 'Làm chậm 1s!', '#93C5FD', 1.06);
                playUiSound('slow');
              }
            } else if (item.kind === 'chili') {
              if (invincibleActive) {
                s.score += 15;
                spawnBurst(item.x, catchTop, '#FDBA74', 14);
                addPopup(item.x, catchTop - 12, 'Không sợ cay! +15', '#FDE047');
                playUiSound('shield');
              } else {
                s.spicyTimeMs = 1000;
                spawnBurst(item.x, catchTop, '#EF4444', 14);
                addPopup(item.x, catchTop - 12, 'Ớt hiểm! Cay 1s', '#FCA5A5', 1.05);
                playUiSound('chili');
              }
            } else if (item.kind === 'durian') {
              s.score += 10;
              s.itemsCaught += 1;
              if (invincibleActive) {
                spawnBurst(item.x, catchTop, '#FACC15', 14);
                addPopup(item.x, catchTop - 12, 'Bổ sầu riêng! +10', '#D9F99D');
                playUiSound('catch');
              } else {
                s.basketBounceVy = 155;
                s.basketShakeMs = 320;
                s.enlargeTimeMs = 0;
                s.shrinkTimeMs = 4000;
                spawnBurst(item.x, catchTop, '#A3E635', 14);
                addPopup(item.x, catchTop - 12, 'Sầu riêng nặng! Rổ teo 4s', '#D9F99D');
                playUiSound('durian');
              }
            } else if (item.kind === 'firecracker') {
              if (invincibleActive) {
                s.score += 20;
                s.itemsCaught += 1;
                spawnBurst(item.x, catchTop, '#FACC15', 18, true);
                addPopup(
                  item.x,
                  catchTop - 12,
                  s.truckTimeMs > 0 ? 'Xe tải húc pháo! +20' : 'Nitro bất tử! +20',
                  '#FDE047',
                  1.1
                );
                playUiSound('shield');
              } else if (s.shieldTimeMs > 0) {
                s.shieldTimeMs = 0;
                spawnBurst(item.x, catchTop, '#38BDF8', 16, true);
                addPopup(item.x, catchTop - 10, 'Khiên đỡ pháo!', '#7DD3FC');
                playUiSound('shield');
              } else {
                s.lives -= 1;
                s.combo = 0;
                s.shakeTimeMs = 320;
                spawnBurst(item.x, catchTop, '#FB7185', 18, true);
                addPopup(item.x, catchTop - 12, '-1 Tim · Pháo nổ!', '#FDA4AF', 1.08);
                playUiSound('forget');

                if (s.lives <= 0) {
                  s.lives = 0;
                  setPhase('GAME_OVER');
                  phaseRef.current = 'GAME_OVER';
                  if (s.revivesUsed >= 1) {
                    finalizeRunIfNeeded();
                  }
                  syncHudNow();
                }
              }
            }

            syncHudNow();
            continue;
          }

          if (item.y - item.radius > s.height + 16) {
            if (
              item.kind === 'snack' ||
              item.kind === 'lantern' ||
              item.kind === 'lixi'
            ) {
              if (s.combo > 0) {
                s.combo = 0;
                syncHudNow();
              }
            }
            s.items.splice(i, 1);
          }
        }

        if (now - s.lastHudSyncMs > 220) {
          s.lastHudSyncMs = now;
          syncHudNow();
        }
      }

      for (let i = 0; i < s.caughtLoot.length; i += 1) {
        s.caughtLoot[i].ageSec = Math.min(1, s.caughtLoot[i].ageSec + dt);
      }

      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const p = s.particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.isSmoke) {
          p.radius += 16 * dt;
          p.vx *= 0.96;
          p.alpha = Math.max(0, 0.7 * (1 - p.life / p.maxLife));
        } else {
          p.vy += 260 * dt;
          p.alpha = Math.max(0, 1 - p.life / p.maxLife);
        }
        if (p.life >= p.maxLife) s.particles.splice(i, 1);
      }

      for (let i = s.petals.length - 1; i >= 0; i -= 1) {
        const pt = s.petals[i];
        pt.life += dt;
        pt.x += (pt.vx + Math.sin(pt.life * 3.2 + pt.swayOffset) * 28) * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
        if (pt.life >= pt.maxLife || pt.y > s.height + 20) {
          s.petals.splice(i, 1);
        }
      }

      for (let i = s.popups.length - 1; i >= 0; i -= 1) {
        const pop = s.popups[i];
        pop.life += dt;
        pop.y -= 42 * dt;
        if (pop.life >= pop.maxLife) s.popups.splice(i, 1);
      }

      // Render Frame
      const dpr = canvas.width / Math.max(1, s.width);
      const tSec = now / 1000;
      ctx.save();
      ctx.scale(dpr, dpr);

      if (s.shakeTimeMs > 0) {
        const mag = (s.shakeTimeMs / 320) * 7;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      const transProgress = Math.min(1, s.transitionElapsedMs / TRANSITION_DURATION_MS);
      const easeTrans =
        transProgress < 0.5
          ? 4 * transProgress * transProgress * transProgress
          : 1 - Math.pow(-2 * transProgress + 2, 3) / 2;

      if (transProgress < 1 && s.prevSceneIdx !== s.currentSceneIdx) {
        drawSingleSceneLayer(s.prevSceneIdx, s.width, s.height, tSec, 1, 1 + easeTrans * 0.03);
        drawSingleSceneLayer(
          s.currentSceneIdx,
          s.width,
          s.height,
          tSec,
          easeTrans,
          1.04 - easeTrans * 0.04
        );
        drawFestivalDepthOverlay(s.width, s.height, tSec);
        drawVietnameseTransitionOverlay(s.width, s.height, transProgress);
      } else {
        const drift = 1 + Math.min(0.035, (s.sceneElapsedMs / SCENE_DURATION_MS) * 0.035);
        drawSingleSceneLayer(s.currentSceneIdx, s.width, s.height, tSec, 1, drift);
        drawFestivalDepthOverlay(s.width, s.height, tSec);
      }

      const floorGrad = ctx.createLinearGradient(0, s.height - 95, 0, s.height);
      floorGrad.addColorStop(0, 'rgba(7, 11, 28, 0)');
      floorGrad.addColorStop(1, 'rgba(7, 11, 28, 0.72)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, s.height - 95, s.width, 95);

      s.petals.forEach((pt) => {
        const fade = Math.max(0, 1 - Math.pow(pt.life / pt.maxLife, 2));
        ctx.save();
        ctx.globalAlpha = fade * 0.88;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      s.items.forEach((item) => {
        ctx.save();
        ctx.translate(item.x, item.y);

        ctx.shadowColor = 'rgba(2, 6, 23, 0.9)';
        ctx.shadowBlur = 12;

        if (item.kind === 'snack') {
          ctx.rotate(Math.sin(item.rotation) * 0.25);
          drawSnackIcon(item.snackVariant ?? 'fishball', item.radius);
        } else if (item.kind === 'lixi') {
          ctx.rotate(Math.sin(item.rotation * 2) * 0.14);
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(-11, -15, 22, 30, 4);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FACC15';
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.moveTo(-11, -15);
          ctx.lineTo(0, -4);
          ctx.lineTo(11, -15);
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#991B1B';
          ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('LỘC', 0, 2.5);
        } else if (item.kind === 'lantern') {
          ctx.rotate(Math.sin(item.rotation * 2) * 0.15);
          ctx.beginPath();
          ctx.ellipse(0, 0, item.radius * 0.78, item.radius * 0.95, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#0EA5E9';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#E0F2FE';
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-6, -item.radius, 12, 3);
          ctx.fillRect(-6, item.radius - 3, 12, 3);
          ctx.beginPath();
          ctx.moveTo(0, item.radius);
          ctx.lineTo(0, item.radius + 7);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (item.kind === 'rare') {
          ctx.save();
          ctx.shadowBlur = 0;
          const trailGrad = ctx.createLinearGradient(0, -item.radius * 2.8, 0, 0);
          trailGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
          trailGrad.addColorStop(1, 'rgba(253, 224, 71, 0.55)');
          ctx.fillStyle = trailGrad;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(0, -item.radius * 2.8);
          ctx.lineTo(7, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          ctx.rotate(item.rotation);
          ctx.shadowColor = 'rgba(250, 204, 21, 0.95)';
          ctx.shadowBlur = 18;
          drawStarShape(0, 0, 5, item.radius, item.radius * 0.48, 0);
          ctx.fillStyle = '#FDE047';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else if (item.kind === 'nitro') {
          ctx.rotate(Math.sin(item.rotation * 2) * 0.14);
          ctx.shadowColor = 'rgba(249, 115, 22, 0.9)';
          ctx.shadowBlur = 16;
          const nGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, item.radius);
          nGrad.addColorStop(0, '#FEF08A');
          nGrad.addColorStop(0.55, '#F97316');
          nGrad.addColorStop(1, '#C2410C');
          ctx.beginPath();
          ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
          ctx.fillStyle = nGrad;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFBEB';
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(2, -9);
          ctx.lineTo(-5, 1);
          ctx.lineTo(0, 1);
          ctx.lineTo(-2, 9);
          ctx.lineTo(6, -1);
          ctx.lineTo(1, -1);
          ctx.closePath();
          ctx.fill();
        } else if (item.kind === 'enlarge') {
          ctx.rotate(Math.sin(item.rotation * 1.5) * 0.12);
          ctx.shadowColor = 'rgba(16, 185, 129, 0.9)';
          ctx.shadowBlur = 16;
          const eGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, item.radius);
          eGrad.addColorStop(0, '#A7F3D0');
          eGrad.addColorStop(0.6, '#10B981');
          eGrad.addColorStop(1, '#047857');
          ctx.beginPath();
          ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
          ctx.fillStyle = eGrad;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FDE047';
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-9, 0);
          ctx.lineTo(9, 0);
          ctx.moveTo(-5, -4);
          ctx.lineTo(-9, 0);
          ctx.lineTo(-5, 4);
          ctx.moveTo(5, -4);
          ctx.lineTo(9, 0);
          ctx.lineTo(5, 4);
          ctx.stroke();
        } else if (item.kind === 'slow') {
          ctx.rotate(item.rotation * 0.8);
          ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
          ctx.shadowBlur = 14;
          const sGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, item.radius);
          sGrad.addColorStop(0, '#E0F2FE');
          sGrad.addColorStop(0.6, '#0284C7');
          sGrad.addColorStop(1, '#1E3A8A');
          ctx.beginPath();
          ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
          ctx.fillStyle = sGrad;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#BAE6FD';
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          for (let k = 0; k < 3; k += 1) {
            ctx.save();
            ctx.rotate((k * Math.PI) / 3);
            ctx.beginPath();
            ctx.moveTo(-7, 0);
            ctx.lineTo(7, 0);
            ctx.stroke();
            ctx.restore();
          }
        } else if (item.kind === 'chili') {
          ctx.rotate(Math.sin(item.rotation * 1.5) * 0.2);
          ctx.beginPath();
          ctx.moveTo(-3, -12);
          ctx.quadraticCurveTo(10, -4, 4, 13);
          ctx.quadraticCurveTo(-5, 6, -6, -6);
          ctx.closePath();
          ctx.fillStyle = '#EF4444';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#FECACA';
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.moveTo(-4, -10);
          ctx.quadraticCurveTo(-8, -16, -2, -18);
          ctx.strokeStyle = '#22C55E';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (item.kind === 'durian') {
          ctx.rotate(item.rotation * 0.7);
          drawStarShape(0, 0, 12, item.radius * 1.05, item.radius * 0.78, 0);
          ctx.fillStyle = '#84CC16';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#ECFCCB';
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.ellipse(0, 0, item.radius * 0.56, item.radius * 0.66, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#BEF264';
          ctx.fill();
          ctx.fillStyle = '#4D7C0F';
          ctx.fillRect(-2, -item.radius * 1.08, 4, 6);
        } else {
          ctx.rotate(item.rotation * 0.6);
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.roundRect(-8, -14, 16, 26, 4);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FECDD3';
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-8, -3, 16, 5);
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.quadraticCurveTo(4, -20, 8, -19);
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(8, -19, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      });

      // Draw Player Catcher (Vietnamese Truck 10s, Giant Bánh Tráng 10s, or 3D Blue Plastic Basket)
      const shakeX =
        s.basketShakeMs > 0 ? Math.sin(tSec * 65) * 3.5 * (s.basketShakeMs / 320) : 0;
      const basketCenterY = s.height - 22 - s.basketHeight / 2 + s.basketBounceY;

      const bw = s.basketWidth;
      const bh = s.basketHeight;
      const squashRatio = Math.max(-0.08, Math.min(0.08, s.basketBounceVy * 0.00035));

      ctx.save();
      const groundShadow = ctx.createRadialGradient(
        s.basketX + shakeX,
        s.height - 13,
        4,
        s.basketX + shakeX,
        s.height - 13,
        bw * 0.48
      );
      groundShadow.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
      groundShadow.addColorStop(0.65, 'rgba(2, 6, 23, 0.36)');
      groundShadow.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = groundShadow;
      ctx.beginPath();
      ctx.ellipse(s.basketX + shakeX, s.height - 13, bw * 0.48, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(s.basketX + shakeX, basketCenterY);
      ctx.rotate(s.basketTilt);
      ctx.scale(1 + squashRatio, 1 - squashRatio);

      if (s.truckTimeMs > 0) {
        drawVietnamTruckCatcher(bw, bh, s.basketX >= s.prevBasketX, tSec);
        if (s.banhTrangTimeMs > 0) {
          drawBanhTrangSheet(bw, bh, tSec);
        }
      } else {
        const topHalfW = bw * 0.5;
        const botHalfW = bw * 0.345;
        const topY = -bh * 0.42;
        const botY = bh * 0.46;
        const rimDepthY = bh * 0.17;
        const botDepthY = bh * 0.1;

        if (s.banhTrangTimeMs > 0) {
          drawBanhTrangSheet(bw, bh, tSec);
        }

        if (s.enlargeTimeMs > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, bw * 0.59, bh * 0.64, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
          ctx.lineWidth = 2.6;
          ctx.shadowColor = 'rgba(16, 185, 129, 0.8)';
          ctx.shadowBlur = 16;
          ctx.stroke();
          ctx.restore();
        }

        if (s.nitroTimeMs > 0) {
          ctx.save();
          const pulse = 1 + Math.sin(tSec * 22) * 0.05;
          ctx.beginPath();
          ctx.ellipse(0, -2, bw * 0.64 * pulse, bh * 0.76 * pulse, 0, 0, Math.PI * 2);
          const auraFill = ctx.createRadialGradient(0, 0, bw * 0.14, 0, 0, bw * 0.66);
          auraFill.addColorStop(0, 'rgba(253, 224, 71, 0.1)');
          auraFill.addColorStop(1, 'rgba(249, 115, 22, 0.34)');
          ctx.fillStyle = auraFill;
          ctx.fill();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.96)';
          ctx.lineWidth = 3.4;
          ctx.shadowColor = 'rgba(249, 115, 22, 0.95)';
          ctx.shadowBlur = 22;
          ctx.stroke();
          ctx.restore();
        }

        if (s.slowTimeMs > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, bw * 0.57, bh * 0.58, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.shadowColor = 'rgba(56, 189, 248, 0.8)';
          ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.restore();
        }

        if (s.shieldTimeMs > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, -bh * 0.08, bw * 0.6, bh * 0.7, 0, Math.PI, Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.96)';
          ctx.lineWidth = 3.2;
          ctx.shadowColor = 'rgba(56, 189, 248, 0.88)';
          ctx.shadowBlur = 16;
          ctx.stroke();
          ctx.restore();
        }

        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(
            side * (topHalfW + 2),
            topY + bh * 0.14,
            bw * 0.075,
            bh * 0.14,
            side * 0.18,
            0,
            Math.PI * 2
          );
          ctx.lineWidth = 4.2;
          ctx.strokeStyle = side === -1 ? '#3B82F6' : '#1D4ED8';
          ctx.stroke();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = 'rgba(191, 219, 254, 0.65)';
          ctx.stroke();
          ctx.restore();
        });

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, topY, topHalfW * 0.97, rimDepthY, 0, 0, Math.PI * 2);
        const innerWallGrad = ctx.createLinearGradient(0, topY - rimDepthY, 0, botY);
        innerWallGrad.addColorStop(0, '#1E40AF');
        innerWallGrad.addColorStop(0.55, '#0F2A7A');
        innerWallGrad.addColorStop(1, '#09184D');
        ctx.fillStyle = innerWallGrad;
        ctx.fill();

        ctx.clip();
        for (let r = -5; r <= 5; r += 1) {
          const theta = (r / 6) * (Math.PI * 0.44);
          const rxTop = Math.sin(theta) * topHalfW * 0.92;
          const rxBot = Math.sin(theta) * botHalfW * 0.92;
          const ryTop = topY - Math.cos(theta) * rimDepthY * 0.9;
          ctx.beginPath();
          ctx.moveTo(rxTop, ryTop);
          ctx.lineTo(rxBot, topY + rimDepthY * 0.9);
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.24)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, topY, topHalfW, rimDepthY, 0, Math.PI, Math.PI * 2);
        const backRimGrad = ctx.createLinearGradient(-topHalfW, 0, topHalfW, 0);
        backRimGrad.addColorStop(0, '#1D4ED8');
        backRimGrad.addColorStop(0.38, '#60A5FA');
        backRimGrad.addColorStop(0.75, '#2563EB');
        backRimGrad.addColorStop(1, '#1E3A8A');
        ctx.strokeStyle = backRimGrad;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle = 'rgba(219, 234, 254, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        if (s.caughtLoot.length > 0) {
          const innerGlow = ctx.createRadialGradient(0, topY + 2, 3, 0, topY + 2, bw * 0.42);
          innerGlow.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
          innerGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = innerGlow;
          ctx.beginPath();
          ctx.ellipse(0, topY + 2, bw * 0.42, bh * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        s.caughtLoot.forEach((loot) => {
          const popScale = Math.min(1, loot.ageSec / 0.18);
          const bounce = popScale < 1 ? 0.65 + Math.sin(popScale * Math.PI) * 0.55 : 1;
          const lx = loot.rx * bw * 0.88;
          const ly =
            topY +
            rimDepthY * 0.22 +
            loot.ry * bh * 0.48 -
            (popScale < 1 ? (1 - popScale) * 10 : 0);

          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(loot.rot);
          ctx.scale(bounce, bounce);
          ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
          ctx.shadowBlur = 4;
          drawCaughtLoot(loot);
          ctx.restore();
        });

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, topY, topHalfW, rimDepthY, 0, 0, Math.PI);
        ctx.lineTo(-botHalfW, botY);
        ctx.ellipse(0, botY, botHalfW, botDepthY, 0, Math.PI, 0, true);
        ctx.closePath();

        const bodyGrad = ctx.createLinearGradient(-topHalfW, 0, topHalfW, 0);
        bodyGrad.addColorStop(0, '#1E3A8A');
        bodyGrad.addColorStop(0.22, '#2563EB');
        bodyGrad.addColorStop(0.42, '#60A5FA');
        bodyGrad.addColorStop(0.68, '#2563EB');
        bodyGrad.addColorStop(1, '#172554');
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        ctx.clip();
        const vertShade = ctx.createLinearGradient(0, topY, 0, botY + botDepthY);
        vertShade.addColorStop(0, 'rgba(147, 197, 253, 0.22)');
        vertShade.addColorStop(0.45, 'rgba(29, 78, 216, 0.12)');
        vertShade.addColorStop(1, 'rgba(15, 23, 42, 0.45)');
        ctx.fillStyle = vertShade;
        ctx.fillRect(-topHalfW - 4, topY - 4, bw + 8, bh + 16);

        const rows = 3;
        const cols = 11;
        for (let row = 0; row < rows; row += 1) {
          const v0 = 0.2 + row * 0.23;
          const v1 = v0 + 0.14;
          const y0 = topY + rimDepthY * 0.55 + (botY - topY - rimDepthY * 0.4) * v0;
          const y1 = topY + rimDepthY * 0.55 + (botY - topY - rimDepthY * 0.4) * v1;
          const w0 = topHalfW + (botHalfW - topHalfW) * v0;
          const w1 = topHalfW + (botHalfW - topHalfW) * v1;

          for (let col = 0; col < cols; col += 1) {
            const tA = -Math.PI * 0.44 + (col / cols) * Math.PI * 0.88 + 0.025;
            const tB = -Math.PI * 0.44 + ((col + 1) / cols) * Math.PI * 0.88 - 0.025;
            const sagA = Math.cos(tA) * (rimDepthY * (1 - v0 * 0.42));
            const sagB = Math.cos(tB) * (rimDepthY * (1 - v0 * 0.42));

            ctx.beginPath();
            ctx.moveTo(Math.sin(tA) * w0, y0 + sagA);
            ctx.lineTo(Math.sin(tB) * w0, y0 + sagB);
            ctx.lineTo(Math.sin(tB) * w1, y1 + sagB * 0.9);
            ctx.lineTo(Math.sin(tA) * w1, y1 + sagA * 0.9);
            ctx.closePath();
            ctx.fillStyle = 'rgba(8, 22, 66, 0.56)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(147, 197, 253, 0.22)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        for (let col = 0; col <= cols; col += 1) {
          const theta = -Math.PI * 0.44 + (col / cols) * Math.PI * 0.88;
          const xTop = Math.sin(theta) * topHalfW;
          const yTopRib = topY + Math.cos(theta) * rimDepthY;
          const xBot = Math.sin(theta) * botHalfW;
          const yBotRib = botY + Math.cos(theta) * botDepthY;

          ctx.beginPath();
          ctx.moveTo(xTop, yTopRib);
          ctx.lineTo(xBot, yBotRib);
          ctx.strokeStyle =
            Math.abs(theta + 0.35) < 0.45
              ? 'rgba(191, 219, 254, 0.55)'
              : 'rgba(59, 130, 246, 0.45)';
          ctx.lineWidth = 1.9;
          ctx.stroke();
        }

        const sheenGrad = ctx.createLinearGradient(-topHalfW * 0.52, 0, -topHalfW * 0.05, 0);
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sheenGrad.addColorStop(0.5, 'rgba(219, 234, 254, 0.22)');
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(-topHalfW * 0.55, topY, topHalfW * 0.55, bh + 12);

        ctx.beginPath();
        ctx.ellipse(0, botY, botHalfW * 1.02, botDepthY, 0, 0, Math.PI);
        ctx.strokeStyle = '#1E3A8A';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, topY, topHalfW, rimDepthY, 0, 0.03, Math.PI - 0.03);
        const frontRimGrad = ctx.createLinearGradient(-topHalfW, 0, topHalfW, 0);
        frontRimGrad.addColorStop(0, '#1D4ED8');
        frontRimGrad.addColorStop(0.28, '#60A5FA');
        frontRimGrad.addColorStop(0.52, '#93C5FD');
        frontRimGrad.addColorStop(0.8, '#2563EB');
        frontRimGrad.addColorStop(1, '#1E3A8A');
        ctx.strokeStyle = frontRimGrad;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, topY - 1.2, topHalfW * 0.96, rimDepthY * 0.92, 0, 0.14, Math.PI - 0.14);
        ctx.strokeStyle = 'rgba(239, 246, 255, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        if (s.nitroTimeMs > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, topY + bh * 0.25, bw * 0.58, rimDepthY * 1.2, 0, 0.15, Math.PI - 0.15);
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
          ctx.lineWidth = 2.4;
          ctx.shadowColor = 'rgba(249, 115, 22, 0.9)';
          ctx.shadowBlur = 12;
          ctx.stroke();
          ctx.restore();
        }

        // Fluttering Vietnam Flag mounted on the right rim of the 3D Basket
        ctx.save();
        const poleBaseX = topHalfW * 0.84;
        const poleBaseY = topY + 2;
        const poleTopY = topY - 24;
        const flagWave = Math.sin(tSec * 8.5) * 2.2;

        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(poleBaseX, poleBaseY);
        ctx.lineTo(poleBaseX, poleTopY);
        ctx.stroke();

        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.moveTo(poleBaseX, poleTopY);
        ctx.quadraticCurveTo(
          poleBaseX + 12,
          poleTopY + flagWave,
          poleBaseX + 24,
          poleTopY + 1 + flagWave * 0.5
        );
        ctx.lineTo(poleBaseX + 24, poleTopY + 16 + flagWave * 0.5);
        ctx.quadraticCurveTo(
          poleBaseX + 12,
          poleTopY + 15 + flagWave,
          poleBaseX,
          poleTopY + 15
        );
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.fillStyle = '#FACC15';
        drawStarShape(
          poleBaseX + 12,
          poleTopY + 7.5 + flagWave * 0.45,
          5,
          4.8,
          2.0,
          -Math.PI / 2
        );
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Particles
      s.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // High-contrast floating popups
      s.popups.forEach((pop) => {
        const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        const fontSize = Math.round(14.5 * (pop.scale ?? 1));
        ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(7, 11, 28, 0.95)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      });

      // Full-bleed Edge-to-Edge Canvas Effects (Spicy 1s, Slow 1s, Nitro 3s, Truck 10s, Bánh Tráng 10s)
      if (s.spicyTimeMs > 0) {
        const pulse = 0.26 + 0.16 * Math.sin(tSec * 12);
        const edgeGrad = ctx.createRadialGradient(
          s.width / 2,
          s.height / 2,
          Math.min(s.width, s.height) * 0.22,
          s.width / 2,
          s.height / 2,
          Math.hypot(s.width, s.height) * 0.56
        );
        edgeGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        edgeGrad.addColorStop(1, `rgba(220, 38, 38, ${pulse.toFixed(3)})`);
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, s.width, s.height);
      }

      if (s.slowTimeMs > 0) {
        const pulse = 0.24 + 0.1 * Math.sin(tSec * 7);
        const frostGrad = ctx.createRadialGradient(
          s.width / 2,
          s.height / 2,
          Math.min(s.width, s.height) * 0.24,
          s.width / 2,
          s.height / 2,
          Math.hypot(s.width, s.height) * 0.58
        );
        frostGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        frostGrad.addColorStop(1, `rgba(14, 165, 233, ${pulse.toFixed(3)})`);
        ctx.fillStyle = frostGrad;
        ctx.fillRect(0, 0, s.width, s.height);
      }

      if (s.nitroTimeMs > 0 || s.truckTimeMs > 0) {
        const edgeFlame = ctx.createRadialGradient(
          s.width / 2,
          s.height / 2,
          Math.min(s.width, s.height) * 0.25,
          s.width / 2,
          s.height / 2,
          Math.hypot(s.width, s.height) * 0.58
        );
        edgeFlame.addColorStop(0, 'rgba(245, 158, 11, 0)');
        edgeFlame.addColorStop(
          1,
          s.truckTimeMs > 0 ? 'rgba(56, 189, 248, 0.26)' : 'rgba(249, 115, 22, 0.26)'
        );
        ctx.fillStyle = edgeFlame;
        ctx.fillRect(0, 0, s.width, s.height);

        ctx.save();
        ctx.lineCap = 'round';
        for (let idx = 0; idx < 10; idx += 1) {
          const isLeft = idx % 2 === 0;
          const sx = isLeft ? 6 + ((idx * 3) % 18) : s.width - 6 - ((idx * 5) % 18);
          const sy = ((tSec * 900 + idx * 130) % (s.height + 120)) - 90;
          const len = 48 + (idx % 3) * 26;
          const lGrad = ctx.createLinearGradient(sx, sy, sx, sy + len);
          lGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
          lGrad.addColorStop(
            0.5,
            s.truckTimeMs > 0 ? 'rgba(125, 211, 252, 0.72)' : 'rgba(253, 224, 71, 0.72)'
          );
          lGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.strokeStyle = lGrad;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + len);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [finalizeRunIfNeeded, syncHudNow, triggerSceneTransition]);

  const updatePointerBasket = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = toStagePoint(clientX, clientY, canvas);
    const relX = (pt.x / Math.max(1, pt.width)) * simRef.current.width;
    simRef.current.targetBasketX = relX;
  };

  const triggerBuy = (itemId: SupportItemId) => {
    const item = activeShopItems[itemId];
    const ok = onBuyShopItem?.(itemId) ?? false;
    if (ok) {
      setShopFeedback(`Đã mua ${item.shortName}! Vào game để sử dụng.`);
    } else {
      playUiSound('tap');
      setShopFeedback(`Chưa đủ Xu (cần ${item.price} Xu). Chơi thêm để nhận Xu nhé!`);
    }
    if (shopToastTimerRef.current) window.clearTimeout(shopToastTimerRef.current);
    shopToastTimerRef.current = window.setTimeout(() => setShopFeedback(null), 2600);
  };

  const currentScene = VIETNAM_SCENES[sceneIndex] ?? VIETNAM_SCENES[0];
  const formattedPlayerHandle = formatAtHandle(playerName, playerEmail);

  return (
    <div className="w-full h-full">
      {/* Full-bleed edge-to-edge widescreen landscape stage on all devices */}
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden bg-[#0B0F17] select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            if (phase === 'PLAYING') {
              updatePointerBasket(e.clientX, e.clientY);
            }
          }}
          onPointerMove={(e) => {
            if (phase === 'PLAYING' && (e.pointerType === 'mouse' || e.buttons > 0)) {
              updatePointerBasket(e.clientX, e.clientY);
            }
          }}
          onTouchStart={(e) => {
            if (phase === 'PLAYING' && e.touches[0]) {
              updatePointerBasket(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchMove={(e) => {
            if (phase === 'PLAYING' && e.touches[0]) {
              updatePointerBasket(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          className={`w-full h-full block touch-none select-none cursor-crosshair transition-[filter] duration-200 ${
            hud.spicySec > 0 ? 'blur-[1.3px] saturate-150' : ''
          }`}
        />

        {/* Full-bleed Edge Overlays */}
        {hud.spicySec > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_88px_rgba(239,68,68,0.62)] ring-4 ring-inset ring-rose-500/65"
          />
        )}

        {hud.slowSec > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_88px_rgba(56,189,248,0.52)] ring-4 ring-inset ring-sky-400/60"
          />
        )}

        {(hud.nitroSec > 0 || hud.truckSec > 0) && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-10 ring-4 ring-inset ${
              hud.truckSec > 0
                ? 'shadow-[inset_0_0_96px_rgba(56,189,248,0.48)] ring-sky-400/65'
                : 'shadow-[inset_0_0_96px_rgba(245,158,11,0.48)] ring-amber-400/65'
            }`}
          />
        )}

        {(hud.enlargeSec > 0 || hud.banhTrangSec > 0) && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-10 ring-2 ring-inset ${
              hud.banhTrangSec > 0
                ? 'shadow-[inset_0_0_72px_rgba(250,204,21,0.34)] ring-yellow-400/55'
                : 'shadow-[inset_0_0_72px_rgba(16,185,129,0.34)] ring-emerald-400/50'
            }`}
          />
        )}

        {/* FRAMELESS IN-GAME HUD (Zero box/border around Score & Prominent COMBO) */}
        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <>
            <div
              className="pointer-events-none absolute top-0 left-0 right-0 z-20 h-[2px] bg-white/10"
              aria-hidden="true"
            >
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 transition-[width] duration-200"
                style={{ width: `${sceneProgressPct}%` }}
              />
            </div>

            <div className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3.5 right-3.5 z-20 flex items-start justify-between gap-2 text-white">
              {/* Left: Frameless Score, Extra-Prominent Glowing COMBO & Hearts */}
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-end gap-4 sm:gap-6 flex-wrap">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] leading-none">
                      Điểm
                    </p>
                    <p className="font-mono text-2xl sm:text-3xl font-black tabular-nums text-amber-300 [text-shadow:0_2px_10px_rgba(0,0,0,0.95)] leading-none mt-0.5">
                      {hud.score}
                    </p>
                  </div>

                  {/* Prominent Frameless COMBO Typography */}
                  <div
                    className={`transition-transform duration-150 ${
                      hud.combo >= 4 ? 'scale-105' : 'scale-100'
                    }`}
                  >
                    <p className="font-display text-[11px] sm:text-xs font-black uppercase tracking-[0.14em] text-orange-300 [text-shadow:0_0_12px_rgba(251,146,60,0.95),0_2px_4px_rgba(0,0,0,0.98)] leading-none">
                      COMBO
                    </p>
                    <p
                      className={`font-display text-2xl sm:text-3xl font-black tabular-nums leading-none mt-0.5 ${
                        hud.combo >= 9
                          ? 'text-yellow-300 [text-shadow:0_0_18px_rgba(250,204,21,0.95),0_2px_6px_rgba(124,45,18,0.95)]'
                          : hud.combo > 0
                          ? 'text-orange-300 [text-shadow:0_0_14px_rgba(249,115,22,0.9),0_2px_6px_rgba(0,0,0,0.95)]'
                          : 'text-white/60 [text-shadow:0_2px_6px_rgba(0,0,0,0.95)]'
                      }`}
                    >
                      {hud.combo > 0 ? `×${hud.combo}` : '—'}
                      {hud.multiplier > 1 && (
                        <span className="ml-1.5 text-sm sm:text-base font-extrabold text-amber-200">
                          ({hud.multiplier}x)
                        </span>
                      )}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1 pb-1"
                    aria-label={`Còn ${hud.lives} nón lá`}
                  >
                    {Array.from({ length: Math.max(hud.lives, 3) }).map((_, idx) => (
                      <NonLaIcon
                        key={idx}
                        active={idx < hud.lives}
                        className="w-5 h-5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] transition-transform duration-200"
                      />
                    ))}
                  </div>
                </div>

                {/* Frameless active status indicators */}
                {(hud.truckSec > 0 ||
                  hud.banhTrangSec > 0 ||
                  hud.nitroSec > 0 ||
                  hud.shieldSec > 0 ||
                  hud.enlargeSec > 0 ||
                  hud.slowSec > 0 ||
                  hud.spicySec > 0 ||
                  hud.shrinkSec > 0) && (
                  <div className="flex items-center flex-wrap gap-3 text-xs font-mono font-bold tabular-nums [text-shadow:0_2px_6px_rgba(0,0,0,0.95)]">
                    {hud.truckSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                        Xe tải VN {hud.truckSec}s
                      </span>
                    )}
                    {hud.banhTrangSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-yellow-300">
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        Bánh tráng {hud.banhTrangSec}s
                      </span>
                    )}
                    {hud.nitroSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                        Nitro Bất tử {hud.nitroSec}s
                      </span>
                    )}
                    {hud.shieldSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        Khiên {hud.shieldSec}s
                      </span>
                    )}
                    {hud.enlargeSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Phóng to {hud.enlargeSec}s
                      </span>
                    )}
                    {hud.slowSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-sky-200">
                        <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                        Chậm {hud.slowSec}s
                      </span>
                    )}
                    {hud.spicySec > 0 && (
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                        Cay {hud.spicySec}s
                      </span>
                    )}
                    {hud.shrinkSec > 0 && (
                      <span className="inline-flex items-center gap-1 text-lime-300">
                        <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Rổ teo {hud.shrinkSec}s
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Compact Scene Switcher, Sound, Pause & Purchased Shop Support Activation */}
              <div className="pointer-events-auto flex flex-col items-end gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <div className="hidden sm:flex items-center gap-1 text-xs font-mono font-bold text-amber-200 mr-1 [text-shadow:0_2px_6px_rgba(0,0,0,0.95)]">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    <span className="tabular-nums">{Math.max(bestScore, hud.score)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerSceneTransition(undefined, true)}
                    title={`Đổi cảnh Việt Nam (${currentScene.name})`}
                    aria-label="Đổi cảnh nền Việt Nam"
                    className="min-h-[36px] px-2.5 rounded-xl bg-slate-950/50 hover:bg-slate-950/75 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer backdrop-blur-[2px]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Đổi cảnh</span>
                  </button>

                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        toggleFullscreen();
                      }}
                      aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-950/50 hover:bg-slate-950/75 text-white flex items-center justify-center cursor-pointer backdrop-blur-[2px]"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-4 h-4" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </button>
                  )}

                  {onToggleSound && (
                    <button
                      type="button"
                      onClick={onToggleSound}
                      aria-label={soundEffects ? 'Tắt âm thanh' : 'Bật âm thanh'}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-950/50 hover:bg-slate-950/75 text-white flex items-center justify-center cursor-pointer backdrop-blur-[2px]"
                    >
                      {soundEffects ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-white/60" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={togglePause}
                    aria-label={phase === 'PAUSED' ? 'Tiếp tục' : 'Tạm dừng'}
                    className="min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-md"
                  >
                    {phase === 'PAUSED' ? (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Tiếp tục</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Tạm dừng</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Purchased Support Item Tactical Triggers (only usable if owned in Shop!) */}
                {phase === 'PLAYING' && (truckItems > 0 || banhTrangItems > 0) && (
                  <div className="flex flex-col items-end gap-1.5">
                    {truckItems > 0 && (
                      <button
                        type="button"
                        disabled={hud.truckSec > 0}
                        onClick={() => activateSupportItem('truck')}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl bg-sky-600/90 hover:bg-sky-500 disabled:opacity-50 border border-sky-200/70 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition-transform"
                      >
                        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xe tải 10s</span>
                        <span className="font-mono px-1 rounded bg-black/30 tabular-nums">
                          ×{truckItems}
                        </span>
                      </button>
                    )}

                    {banhTrangItems > 0 && (
                      <button
                        type="button"
                        disabled={hud.banhTrangSec > 0}
                        onClick={() => activateSupportItem('banhtrang')}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl bg-amber-500/95 hover:bg-amber-400 disabled:opacity-50 border border-yellow-100/80 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition-transform"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Bánh tráng 10s</span>
                        <span className="font-mono px-1 rounded bg-black/15 tabular-nums">
                          ×{banhTrangItems}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* In-game Vietnamese Location Banner */}
        {sceneBanner && (phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="pointer-events-none absolute top-[82px] left-3.5 z-20 max-w-[72%] flex items-center gap-2 text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-300 truncate">{sceneBanner.name}</p>
              <p className="text-[10px] text-slate-200 truncate">{sceneBanner.subtitle}</p>
            </div>
          </div>
        )}

        {/* INTERACTIVE ZÌ NÈ GAME MENU — Clean, high-contrast, easy-to-tap */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 overflow-hidden bg-[#060E22] text-white">
            <img
              src={bannerStarcatcherHero}
              alt="Nền đêm hội sân đình đèn lồng Hứng Tết Việt"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040B1A]/80 via-[#071228]/60 to-[#040B1A]/92"
            />

            <div className="relative z-10 h-full flex flex-col justify-between pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] px-4 sm:px-8 overflow-y-auto">
              {/* Top Utility Bar: Exit left + Controls right (>=44px touch targets) */}
              <div className="flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {onExitMenu && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        onExitMenu();
                      }}
                      className="btn-jelly min-h-[44px] px-3.5 rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/22 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-4 h-4 rotate-180" aria-hidden="true" />
                      <span>Thoát</span>
                    </button>
                  )}
                  <div className="hidden sm:flex items-center gap-2 px-3 min-h-[44px] rounded-full bg-[#071126]/70 border border-white/15 min-w-0">
                    <UserHandleBadge
                      name={formattedPlayerHandle}
                      email={playerEmail}
                      darkSurface
                      className="text-xs font-bold text-amber-100 truncate"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        toggleFullscreen();
                      }}
                      aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                      className="btn-jelly min-h-[44px] min-w-[44px] rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/22 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-4 h-4" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('tap');
                      onOpenSettings?.();
                    }}
                    aria-label="Cài đặt"
                    className="btn-jelly min-h-[44px] min-w-[44px] rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/22 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  {onToggleSound && (
                    <button
                      type="button"
                      onClick={onToggleSound}
                      aria-label={soundEffects ? 'Tắt âm thanh' : 'Bật âm thanh'}
                      className="btn-jelly min-h-[44px] min-w-[44px] rounded-full bg-[#071126]/82 hover:bg-[#0F1F42] border border-white/22 text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {soundEffects ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-white/60" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Centered Launcher */}
              {menuSubView === 'main' && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="my-auto py-3 w-full max-w-[460px] mx-auto flex flex-col items-stretch gap-3.5"
                >
                  {/* Title & Compact Stats */}
                  <div className="flex flex-col items-center text-center gap-2 select-none">
                    <div className="flex items-center gap-3">
                      <img
                        src={ZINE_LOGO_SRC}
                        alt="Logo Zì Nè"
                        className="w-12 h-12 rounded-2xl object-contain bg-white p-0.5 border border-amber-300/80 shadow-md shrink-0"
                      />
                      <div className="text-left">
                        <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-white leading-none [text-shadow:0_2px_12px_rgba(0,0,0,0.85)]">
                          Vác Rổ Hứng Sao
                        </h1>
                        <p className="mt-1 text-xs sm:text-sm font-semibold text-amber-200 tabular-nums [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">
                          Kỷ lục {bestScore}đ · {coins.toLocaleString('vi-VN')} Xu
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Single Primary Launcher Panel */}
                  <div className="rounded-3xl bg-[#071126]/88 border border-white/18 p-4 sm:p-5 shadow-2xl space-y-3.5">
                    {/* Prominent Primary Play CTA */}
                    <button
                      type="button"
                      onClick={() => startNewGame(difficulty)}
                      className="btn-jelly btn-arrow-slide w-full min-h-[56px] px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-lg font-black tracking-wide inline-flex items-center justify-center gap-2.5 shadow-lg cursor-pointer transition-colors"
                    >
                      <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                      <span>Chơi ngay</span>
                      <ChevronLeft className="arrow-icon w-5 h-5 rotate-180 -ml-1" aria-hidden="true" />
                    </button>

                    {/* Clean 3-Segment Difficulty Control */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-white/75 px-1">
                        <span>Độ khó</span>
                        <span className="text-amber-200">
                          {DIFFICULTY_OPTIONS.find((d) => d.id === difficulty)?.subtitle}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white/8 border border-white/10">
                        {DIFFICULTY_OPTIONS.map((opt) => {
                          const selected = difficulty === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                playUiSound('select');
                                setDifficulty(opt.id);
                              }}
                              className={`min-h-[46px] px-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-white text-slate-950 shadow-sm'
                                  : 'text-white/85 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4 Spacious Action Buttons */}
                    <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('select');
                          setMenuSubView('shop');
                        }}
                        className="btn-jelly group min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <AnimatedBagIcon className="w-5 h-5 text-amber-300 shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-white leading-tight">
                            Cửa hàng
                          </span>
                          <span className="block text-xs text-amber-200/90 tabular-nums truncate">
                            {coins.toLocaleString('vi-VN')} Xu
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('select');
                          setMenuSubView('guide');
                        }}
                        className="btn-jelly min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <List className="w-5 h-5 text-sky-300 shrink-0" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-white leading-tight">
                            Hướng dẫn
                          </span>
                          <span className="block text-xs text-white/70 truncate">
                            Cách chơi
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('select');
                          setMenuSubView('leaderboard');
                        }}
                        className="btn-jelly min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Crown className="w-5 h-5 text-yellow-300 shrink-0" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-white leading-tight">
                            Xếp hạng
                          </span>
                          <span className="block text-xs text-white/70 truncate">
                            Toàn cầu
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('select');
                          setMenuSubView('achievements');
                        }}
                        className="btn-jelly min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Award className="w-5 h-5 text-emerald-300 shrink-0" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-white leading-tight">
                            Thành tích
                          </span>
                          <span className="block text-xs text-emerald-200/90 tabular-nums truncate">
                            {unlockedAchievementsCount}/{personalAchievements.length} đã mở
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* SUB-VIEW: HƯỚNG DẪN TRÒ CHƠI */}
              {menuSubView === 'guide' && (
                <div className="my-auto py-2 w-full max-w-md mx-auto rounded-2xl bg-[#071126]/92 backdrop-blur-md border border-sky-300/30 p-4 space-y-3 shadow-2xl max-h-[72dvh] flex flex-col">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <h2 className="font-display text-base font-extrabold text-sky-300 inline-flex items-center gap-1.5">
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Hướng Dẫn Trò Chơi</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setMenuSubView('main');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Menu</span>
                    </button>
                  </div>

                  <div className="overflow-y-auto space-y-2.5 text-xs text-white/85 pr-1">
                    <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1">
                      <p className="font-bold text-amber-300">1. Cách Điều Khiển &amp; Rổ 3D</p>
                      <p className="text-[11px] text-white/75 leading-relaxed">
                        Chạm và kéo rổ sang trái/phải trên điện thoại hoặc dùng phím <span className="font-mono text-amber-200">← →</span> / <span className="font-mono text-amber-200">A D</span> trên máy tính. Rổ hứng lộc mượt mà tràn viền màn hình!
                      </p>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1">
                      <p className="font-bold text-orange-400">2. Nitro Tăng Tốc (3s)</p>
                      <p className="text-[11px] text-white/75 leading-relaxed">
                        Khi ăn <strong>Tia Chớp Nitro</strong>, tốc độ rổ hứng VÀ tốc độ rơi của vật phẩm đều được tăng tốc tối đa trong 3 giây, kèm nhân ×1.5 điểm!
                      </p>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1">
                      <p className="font-bold text-sky-400">3. Cửa Hàng Bán Đồ (10s)</p>
                      <p className="text-[11px] text-white/75 leading-relaxed">
                        Mua <strong>Xe tải Việt Nam (10s)</strong> hoặc <strong>Bánh tráng hứng (10s)</strong> tại Cửa hàng. Bấm phím <span className="font-mono text-sky-200">1</span> hoặc <span className="font-mono text-sky-200">2</span> (hoặc nút HUD trong trận) để kích hoạt siêu rộng lập tức.
                      </p>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 space-y-1">
                      <p className="font-bold text-rose-400">4. Hiệu Ứng Bẫy (1s)</p>
                      <p className="text-[11px] text-white/75 leading-relaxed">
                        <strong>Ớt cay</strong> và <strong>Băng lạnh</strong> tạo hiệu ứng tràn viền trong 1 giây (không mất nón lá). Tránh pháo nổ đỏ để bảo toàn nón lá và chuỗi Combo!
                      </p>
                    </div>

                    <div className="text-[10px] text-sky-200/70 text-center pt-1 border-t border-white/10">
                      Âm thanh trò chơi: Pixabay Sound Effects (pixabay.com/vi/sound-effects/search/app/)
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-VIEW: CỬA HÀNG VẬT PHẨM HỖ TRỢ (VND PRICING & ILLUSTRATIONS) */}
              {menuSubView === 'shop' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="my-auto py-2 w-full max-w-md mx-auto rounded-2xl bg-[#071126]/92 backdrop-blur-md border border-amber-300/30 p-4 space-y-3 shadow-2xl max-h-[72dvh] flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                      <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                      <span>Cửa Hàng Bán Đồ (Hỗ Trợ 10s)</span>
                    </h2>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/40 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                        <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                        {coins} Xu
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playUiSound('tap');
                          setMenuSubView('main');
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Menu</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-sky-100/80 leading-snug shrink-0">
                    Vật phẩm <strong>chỉ áp dụng khi mua tại Cửa hàng</strong>. Tích Xu từ ván chơi hoặc đổi thưởng để sở hữu siêu phẩm hỗ trợ.
                  </p>

                  {shopFeedback && (
                    <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/45 px-3 py-2 text-xs font-semibold text-emerald-200 shrink-0">
                      {shopFeedback}
                    </div>
                  )}

                  <div className="overflow-y-auto space-y-2.5 pr-1">
                    {(() => {
                      const banhPrice = Math.max(1, activeShopItems.banhtrang.price);
                      const banhPct = Math.min(100, Math.round((coins / banhPrice) * 100));
                      const banhMissing = Math.max(0, banhPrice - coins);
                      const truckPrice = Math.max(1, activeShopItems.truck.price);
                      const truckPct = Math.min(100, Math.round((coins / truckPrice) * 100));
                      const truckMissing = Math.max(0, truckPrice - coins);
                      const firstActiveVoucher = publicVouchers.find(
                        (v) =>
                          v.active &&
                          (v.expiresAtMs === 0 || v.expiresAtMs > Date.now()) &&
                          (v.maxUsesTotal === 0 || v.usedCount < v.maxUsesTotal)
                      );

                      return (
                        <>
                          {/* Item 1: Bánh tráng hứng 10s */}
                          <div className="rounded-xl bg-white/5 border border-white/15 p-3 space-y-2">
                            <div className="flex items-start gap-3">
                              <img
                                src={itemBanhTrangArt}
                                alt={activeShopItems.banhtrang.name}
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-xl object-cover border border-amber-400/50 shadow-md shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                                    {activeShopItems.banhtrang.name}
                                  </p>
                                  <span className="font-mono text-[11px] font-bold text-amber-200 bg-white/10 px-2 py-0.5 rounded-lg shrink-0 tabular-nums">
                                    Có: {banhTrangItems}
                                  </span>
                                </div>
                                <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
                                  {activeShopItems.banhtrang.desc}
                                </p>
                                <p className="text-[11px] font-mono font-bold text-amber-300 mt-1">
                                  Giá: {activeShopItems.banhtrang.price.toLocaleString('vi-VN')} Xu
                                </p>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                                  style={{ width: `${banhPct}%` }}
                                />
                              </div>
                              <p className="text-[10px] font-medium text-amber-100/85 tabular-nums">
                                {banhMissing > 0
                                  ? `Còn thiếu ${banhMissing.toLocaleString('vi-VN')} Xu để mua`
                                  : 'Đã đủ Xu để mua ngay!'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={coins < activeShopItems.banhtrang.price}
                              onClick={() => triggerBuy('banhtrang')}
                              className="w-full min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-white/40 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                            >
                              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                Mua {activeShopItems.banhtrang.shortName} (
                                {activeShopItems.banhtrang.price.toLocaleString('vi-VN')} Xu)
                              </span>
                            </button>
                          </div>

                          {/* Item 2: Xe tải Việt Nam 10s */}
                          <div className="rounded-xl bg-white/5 border border-sky-400/30 p-3 space-y-2">
                            <div className="flex items-start gap-3">
                              <img
                                src={itemVietnamTruckArt}
                                alt={activeShopItems.truck.name}
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-xl object-cover border border-sky-400/50 shadow-md shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                                    {activeShopItems.truck.name}
                                  </p>
                                  <span className="font-mono text-[11px] font-bold text-sky-200 bg-white/10 px-2 py-0.5 rounded-lg shrink-0 tabular-nums">
                                    Có: {truckItems}
                                  </span>
                                </div>
                                <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
                                  {activeShopItems.truck.desc}
                                </p>
                                <p className="text-[11px] font-mono font-bold text-sky-300 mt-1">
                                  Giá: {activeShopItems.truck.price.toLocaleString('vi-VN')} Xu
                                </p>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-sky-400 transition-all duration-300"
                                  style={{ width: `${truckPct}%` }}
                                />
                              </div>
                              <p className="text-[10px] font-medium text-sky-100/85 tabular-nums">
                                {truckMissing > 0
                                  ? `Còn thiếu ${truckMissing.toLocaleString('vi-VN')} Xu để mua`
                                  : 'Đã đủ Xu để mua ngay!'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={coins < activeShopItems.truck.price}
                              onClick={() => triggerBuy('truck')}
                              className="w-full min-h-[42px] rounded-xl bg-sky-400 hover:bg-sky-300 disabled:bg-white/10 disabled:text-white/40 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                            >
                              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                Mua {activeShopItems.truck.shortName} (
                                {activeShopItems.truck.price.toLocaleString('vi-VN')} Xu)
                              </span>
                            </button>
                          </div>

                          {/* Voucher shortcut inside Shop */}
                          {onOpenPromoModal && (
                            <button
                              type="button"
                              onClick={() => {
                                playUiSound('tap');
                                onOpenPromoModal(firstActiveVoucher?.code);
                              }}
                              className="w-full min-h-[44px] rounded-xl border border-dashed border-emerald-400/60 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                            >
                              <TicketPercent className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {firstActiveVoucher
                                  ? `Nhận thêm Xu từ Voucher (${firstActiveVoucher.code})`
                                  : 'Nhập mã Voucher để nhận thêm Xu'}
                              </span>
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </motion.div>
              )}

              {/* SUB-VIEW: THÀNH TÍCH CÁ NHÂN */}
              {menuSubView === 'achievements' && (
                <div className="my-auto py-2 w-full max-w-md mx-auto rounded-2xl bg-[#071126]/92 backdrop-blur-md border border-white/25 p-4 space-y-3 shadow-2xl max-h-[72dvh] flex flex-col">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                      <Award className="w-5 h-5" aria-hidden="true" />
                      <span>Thành tích cá nhân</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setMenuSubView('main');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Menu</span>
                    </button>
                  </div>

                  {/* Career Summary */}
                  <div className="grid grid-cols-4 gap-1.5 text-center bg-white/5 rounded-xl p-2.5 border border-white/10 shrink-0">
                    <div>
                      <p className="font-mono text-base font-extrabold tabular-nums text-amber-300">
                        {bestScore}
                      </p>
                      <p className="text-[10px] text-white/70">Kỷ lục</p>
                    </div>
                    <div>
                      <p className="font-mono text-base font-extrabold tabular-nums text-white">
                        {gamesPlayed}
                      </p>
                      <p className="text-[10px] text-white/70">Số ván</p>
                    </div>
                    <div>
                      <p className="font-mono text-base font-extrabold tabular-nums text-emerald-300">
                        {totalStars}
                      </p>
                      <p className="text-[10px] text-white/70">Vật phẩm</p>
                    </div>
                    <div>
                      <p className="font-mono text-base font-extrabold tabular-nums text-sky-300">
                        x{bestComboRecord}
                      </p>
                      <p className="text-[10px] text-white/70">Combo max</p>
                    </div>
                  </div>

                  <div className="overflow-y-auto space-y-3 pr-1">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
                        Danh hiệu ({unlockedAchievementsCount}/{personalAchievements.length})
                      </p>
                      {personalAchievements.map((ach) => {
                        const pct = Math.min(100, Math.round((ach.current / ach.target) * 100));
                        return (
                          <div
                            key={ach.id}
                            className={`rounded-xl border px-3 py-2 space-y-1.5 ${
                              ach.unlocked
                                ? 'bg-emerald-500/12 border-emerald-400/40'
                                : 'bg-white/5 border-white/10'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate">
                                  {ach.title}
                                </p>
                                <p className="text-[11px] text-white/70">{ach.desc}</p>
                              </div>
                              {ach.unlocked ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 shrink-0">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Đạt
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] tabular-nums text-white/60 shrink-0">
                                  {ach.current}/{ach.target}
                                </span>
                              )}
                            </div>
                            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  ach.unlocked ? 'bg-emerald-400' : 'bg-amber-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-white/10">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
                        Lịch sử ván gần đây ({scores.length})
                      </p>
                      {scores.length === 0 ? (
                        <p className="text-xs text-white/65 py-2 text-center">
                          Chưa có ván chơi nào được ghi nhận.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/10">
                          {scores.slice(0, 8).map((entry, idx) => (
                            <div
                              key={entry.id}
                              className="py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-bold text-amber-300">
                                  #{idx + 1} · {entry.score}đ
                                </span>
                                <span className="text-white/70 ml-1.5">
                                  · Combo x{entry.maxCombo} · {entry.starsCaught} món
                                </span>
                              </div>
                              {onDeleteScore && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playUiSound('tap');
                                    onDeleteScore(entry.id);
                                  }}
                                  aria-label="Xóa ván này"
                                  className="min-w-[34px] min-h-[34px] rounded-lg text-white/50 hover:text-rose-300 hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-VIEW: BẢNG XẾP HẠNG TOÀN CẦU */}
              {menuSubView === 'leaderboard' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="my-auto py-2 w-full max-w-md mx-auto rounded-2xl bg-[#071126]/92 backdrop-blur-md border border-white/25 p-4 space-y-3 shadow-2xl max-h-[74dvh] flex flex-col"
                >
                  <div className="flex items-center justify-end shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setMenuSubView('main');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Menu</span>
                    </button>
                  </div>

                  <div className="overflow-y-auto pr-1">
                    <GlobalLeaderboard
                      currentUserUid={currentUserUid}
                      refreshSignal={gamesPlayed + bestScore}
                      variant="overlay"
                      onGoogleSignIn={onGoogleSignIn}
                    />
                  </div>
                </motion.div>
              )}

              {/* SUB-VIEW: CỔ VẬT & MẸO */}
              {menuSubView === 'relics' && (
                <div className="my-auto py-2 w-full max-w-md mx-auto rounded-2xl bg-[#071126]/92 backdrop-blur-md border border-white/25 p-4 space-y-3 shadow-2xl">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                      <Atom className="w-5 h-5" aria-hidden="true" />
                      <span>Cổ Vật &amp; Hiệu Ứng</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('tap');
                        setMenuSubView('main');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Menu</span>
                    </button>
                  </div>

                  <div className="space-y-2 text-xs">
                    {[
                      {
                        name: 'Xe tải Việt Nam & Bánh tráng (10s)',
                        desc: 'Chỉ mở khi mua trong Cửa hàng, kích hoạt ngay trong trận để hứng siêu rộng.',
                        unlocked: true,
                      },
                      {
                        name: 'Nitro Bất Tử (3s)',
                        desc: 'Tăng tốc rổ 3D, nhân ×1.5 điểm và miễn nhiễm mọi bẫy trong 3 giây.',
                        unlocked: true,
                      },
                      {
                        name: 'Phóng To Rổ 3D (3s)',
                        desc: 'Mở rộng rổ 1.42 lần trong 3 giây để hứng trọn lộc tết.',
                        unlocked: true,
                      },
                      {
                        name: 'Ớt Hiểm Cay (1s) & Băng Chậm (1s)',
                        desc: 'Hiệu ứng tràn viền trong 1 giây không mất nón lá.',
                        unlocked: true,
                      },
                      {
                        name: 'Đèn Lồng Hội An',
                        desc: 'Mở khóa danh hiệu khi đạt 200 điểm trở lên (Khiên 6s).',
                        unlocked: bestScore >= 200,
                      },
                    ].map((relic) => (
                      <div
                        key={relic.name}
                        className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{relic.name}</p>
                          <p className="text-white/70 text-[11px]">{relic.desc}</p>
                        </div>
                        <span
                          className={`text-[11px] font-bold shrink-0 ${
                            relic.unlocked ? 'text-emerald-300' : 'text-white/45'
                          }`}
                        >
                          {relic.unlocked ? 'Sẵn sàng' : 'Chưa mở'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom Exit & Scene Indicator */}
              <div className="flex items-center justify-between gap-3 shrink-0 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    onExitMenu?.();
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-black/35 hover:bg-black/55 border border-white/15 text-white/90 hover:text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-rose-300" aria-hidden="true" />
                  <span>Thoát</span>
                </button>

                <span className="text-[11px] text-amber-100/80 truncate [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">
                  {currentScene.name} · 14 cảnh Việt Nam
                </span>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 z-10 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] px-4 bg-[#0B0F17]/75 backdrop-blur-sm overflow-y-auto flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="my-auto w-full max-w-xs rounded-2xl bg-[#131A26] border border-slate-800 p-5 text-center space-y-3 shadow-2xl text-white scale-[0.92] sm:scale-100"
            >
              <h2 className="font-display text-xl font-bold text-amber-400">
                Đang tạm dừng
              </h2>
              <p className="text-xs text-slate-300">
                Điểm hiện tại:{' '}
                <strong className="font-mono tabular-nums text-white">{hud.score}</strong>
              </p>

              <p className="text-xs text-slate-400">
                Cảnh hiện tại: {currentScene.name}
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Tiếp tục chơi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    finalizeRunIfNeeded();
                    setPhase('TITLE_MENU');
                    phaseRef.current = 'TITLE_MENU';
                  }}
                  className="w-full min-h-[46px] px-5 py-2 rounded-xl border border-slate-700 bg-[#0B0F17] text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  Về màn hình chính
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* FAILED UI OVERLAY */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] px-4 bg-[#24124D]/82 backdrop-blur-sm overflow-y-auto flex flex-col items-center justify-center">
            <div className="absolute top-[max(0.85rem,env(safe-area-inset-top))] left-4 flex items-center gap-2 text-amber-300 font-display font-extrabold text-base sm:text-lg [text-shadow:0_2px_0_#78350F]">
              <span>Ván #{gamesPlayed + 1}</span>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-sm flex flex-col items-center pt-5 my-auto scale-[0.9] sm:scale-100"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-48 flex justify-between"
              >
                <span className="w-1 h-7 bg-gradient-to-b from-amber-200 to-amber-500 rounded-full shadow" />
                <span className="w-1 h-7 bg-gradient-to-b from-amber-200 to-amber-500 rounded-full shadow" />
              </div>

              <div className="relative z-10 w-full max-w-[300px] rounded-2xl bg-gradient-to-b from-[#FFF5F8] via-[#FCE7F3] to-[#FBCFE8] border-[3px] border-white shadow-[0_8px_24px_rgba(0,0,0,0.45)] px-6 py-2.5 flex flex-col items-center">
                <svg
                  viewBox="0 0 260 66"
                  className="w-56 h-14 overflow-visible"
                  role="img"
                  aria-label="Failed"
                >
                  <defs>
                    <linearGradient id="failedFillGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FDE047" />
                      <stop offset="55%" stopColor="#FBBF24" />
                      <stop offset="100%" stopColor="#F97316" />
                    </linearGradient>
                  </defs>
                  <text
                    x="130"
                    y="49"
                    textAnchor="middle"
                    fontSize="50"
                    fontWeight="900"
                    fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="12"
                    strokeLinejoin="round"
                  >
                    Failed
                  </text>
                  <text
                    x="130"
                    y="49"
                    textAnchor="middle"
                    fontSize="50"
                    fontWeight="900"
                    fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                    fill="url(#failedFillGrad)"
                    stroke="#65A30D"
                    strokeWidth="5.5"
                    strokeLinejoin="round"
                    style={{ paintOrder: 'stroke' }}
                  >
                    Failed
                  </text>
                </svg>

                {hud.isNewRecord ? (
                  <p className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700 -mt-1">
                    <Trophy className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Kỷ lục mới!</span>
                  </p>
                ) : (
                  <p className="text-[11px] font-bold text-rose-700/85 -mt-1">
                    Hết nón lá rồi · Tổng kết ván
                  </p>
                )}
              </div>

              <div className="w-full max-w-[300px] mt-3 rounded-2xl bg-[#190B3A]/85 border border-white/20 px-4 py-3 text-center text-white shadow-xl">
                <p className="font-mono text-3xl font-black tabular-nums text-amber-300 leading-none">
                  {hud.score}
                  <span className="text-xs font-semibold text-amber-200/80 ml-1">điểm</span>
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-mono font-bold text-emerald-300 tabular-nums">
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>+{hud.coinsEarned} Xu thưởng vào túi</span>
                </p>
                <div className="mt-2 pt-2 border-t border-white/15 grid grid-cols-3 text-xs">
                  <div>
                    <p className="font-mono font-bold tabular-nums">{hud.itemsCaught}</p>
                    <p className="text-[10px] text-white/65">Vật phẩm</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold tabular-nums">x{hud.maxCombo}</p>
                    <p className="text-[10px] text-white/65">Combo</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold tabular-nums">{hud.durationSec}s</p>
                    <p className="text-[10px] text-white/65">Thời gian</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 w-full max-w-[290px]">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap');
                    finalizeRunIfNeeded();
                    setMenuSubView('main');
                    setPhase('TITLE_MENU');
                    phaseRef.current = 'TITLE_MENU';
                  }}
                  aria-label="Về menu trò chơi"
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="relative w-full h-14 rounded-xl border-[3px] border-white bg-gradient-to-b from-[#FFE066] via-[#FFC107] to-[#F59E0B] shadow-[0_5px_0_#B45309,0_10px_18px_rgba(0,0,0,0.45)] group-active:translate-y-1 group-active:shadow-[0_2px_0_#B45309] flex items-center justify-center transition-all">
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-2 w-2.5 h-1.5 rounded-full bg-white/80"
                    />
                    <List className="w-7 h-7 text-white drop-shadow-[0_2px_0_rgba(180,83,9,0.75)] stroke-[3]" />
                  </span>
                  <span className="text-[11px] font-bold text-white/90">Menu</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    finalizeRunIfNeeded();
                    startNewGame(difficulty);
                  }}
                  aria-label="Chơi lại ván này"
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="relative w-full h-14 rounded-xl border-[3px] border-white bg-gradient-to-b from-[#FFE066] via-[#FFC107] to-[#F59E0B] shadow-[0_5px_0_#B45309,0_10px_18px_rgba(0,0,0,0.45)] group-active:translate-y-1 group-active:shadow-[0_2px_0_#B45309] flex items-center justify-center transition-all">
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-2 w-2.5 h-1.5 rounded-full bg-white/80"
                    />
                    <RotateCcw className="w-7 h-7 text-white drop-shadow-[0_2px_0_rgba(180,83,9,0.75)] stroke-[3]" />
                  </span>
                  <span className="text-[11px] font-bold text-white/90">Chơi lại</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    finalizeRunIfNeeded();
                    const nextDiff: GameDifficulty =
                      difficulty === 'easy'
                        ? 'normal'
                        : difficulty === 'normal'
                        ? 'turbo'
                        : 'normal';
                    startNewGame(nextDiff);
                  }}
                  aria-label="Chơi chế độ tiếp theo"
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="relative w-full h-14 rounded-xl border-[3px] border-white bg-gradient-to-b from-[#FFE066] via-[#FFC107] to-[#F59E0B] shadow-[0_5px_0_#B45309,0_10px_18px_rgba(0,0,0,0.45)] group-active:translate-y-1 group-active:shadow-[0_2px_0_#B45309] flex items-center justify-center transition-all">
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-2 w-2.5 h-1.5 rounded-full bg-white/80"
                    />
                    <Play className="w-7 h-7 text-white fill-white drop-shadow-[0_2px_0_rgba(180,83,9,0.75)]" />
                  </span>
                  <span className="text-[11px] font-bold text-white/90">Đổi tốc độ</span>
                </button>
              </div>

              <div className="mt-3 w-full max-w-[92px]">
                <button
                  type="button"
                  disabled={hud.revivesUsed >= 1}
                  onClick={handleReviveRun}
                  aria-label={
                    hud.revivesUsed >= 1
                      ? 'Đã dùng lượt hồi sinh trong ván này'
                      : 'Hồi sinh thêm 1 nón lá'
                  }
                  className="group w-full flex flex-col items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="relative w-full h-14 rounded-xl border-[3px] border-white bg-gradient-to-b from-[#7DD3FC] via-[#38BDF8] to-[#0284C7] shadow-[0_5px_0_#0369A1,0_10px_18px_rgba(0,0,0,0.45)] group-active:translate-y-1 group-active:shadow-[0_2px_0_#0369A1] flex items-center justify-center transition-all">
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-2 w-2.5 h-1.5 rounded-full bg-white/80"
                    />
                    <NonLaIcon
                      light
                      className="w-8 h-8 drop-shadow-[0_2px_0_rgba(3,105,161,0.75)]"
                    />
                  </span>
                  <span className="text-[10px] font-bold text-sky-200 whitespace-nowrap">
                    {hud.revivesUsed >= 1 ? 'Đã hồi sinh' : 'Hồi sinh +1'}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
};

export const StarCatcherGame: React.FC<StarCatcherGameProps> = (props) => (
  <LandscapeGameViewport bgClassName="bg-[#0B0F17]">
    <StarCatcherGameInner {...props} />
  </LandscapeGameViewport>
);
