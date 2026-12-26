import { GameDifficulty, MinigameAppState } from '../types';
import { formatAtHandle } from '../utils/handleUtils';

export const DIFFICULTY_OPTIONS: {
  id: GameDifficulty;
  label: string;
  subtitle: string;
  speedMultiplier: number;
  spawnIntervalMs: number;
  meteorChance: number;
  startingLives: number;
}[] = [
  {
    id: 'easy',
    label: 'Thư giãn',
    subtitle: 'Nhịp dịu · 4 tim',
    speedMultiplier: 0.82,
    spawnIntervalMs: 920,
    meteorChance: 0.14,
    startingLives: 4,
  },
  {
    id: 'normal',
    label: 'Chuẩn Arcade',
    subtitle: 'Cân bằng · 3 tim',
    speedMultiplier: 1.0,
    spawnIntervalMs: 740,
    meteorChance: 0.2,
    startingLives: 3,
  },
  {
    id: 'turbo',
    label: 'Siêu Tốc',
    subtitle: 'Gay cấn · 3 tim',
    speedMultiplier: 1.24,
    spawnIntervalMs: 580,
    meteorChance: 0.26,
    startingLives: 3,
  },
];

export const SHOP_ITEMS = {
  banhtrang: {
    id: 'banhtrang' as const,
    name: 'Bánh tráng hứng (10s)',
    shortName: 'Bánh tráng 10s',
    price: 80,
    durationSec: 10,
    desc: 'Trải mâm bánh tráng giòn rộng 1.95× hứng đồ trong 10 giây (+15% điểm). Chỉ nhận qua Cửa hàng.',
  },
  truck: {
    id: 'truck' as const,
    name: 'Xe tải Việt Nam (10s)',
    shortName: 'Xe tải VN 10s',
    price: 120,
    durationSec: 10,
    desc: 'Lái xe tải Việt Nam thùng rộng 2.25×, bất tử trước pháo nổ & nhân ×1.5 điểm trong 10 giây. Chỉ nhận qua Cửa hàng.',
  },
};

export function createEmptyMinigameState(
  displayName = '@nguoichoi',
  email?: string | null
): MinigameAppState {
  return {
    installed: false,
    profile: {
      name: formatAtHandle(displayName, email),
      avatarPreset: 'crimson',
    },
    settings: {
      theme: 'light',
      soundEffects: true,
      bgmEnabled: true,
    },
    coins: 120,
    truckItems: 0,
    banhTrangItems: 0,
    bestScore: 0,
    gamesPlayed: 0,
    totalStars: 0,
    scores: [],
  };
}

export const INITIAL_MINIGAME_STATE: MinigameAppState = createEmptyMinigameState();
