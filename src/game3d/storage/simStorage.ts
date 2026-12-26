import {
  BikeSpec,
  DistrictId,
  PaintFinishSpec,
  PlayerBikeId,
  SimProgressState,
  TrimStyleId,
} from '../types';

export const SIM_STORAGE_KEY = 'zine_delivery_life_3d_v1';

export const BIKE_CATALOG: BikeSpec[] = [
  {
    id: 'underbone_wave',
    name: 'Wave Shipper 110',
    subtitle: 'Xe số quốc dân bền bỉ, tiết kiệm xăng',
    priceVnd: 0,
    style: 'underbone',
    topSpeedKmh: 78,
    accelPower: 1.0,
    brakePower: 1.0,
    fuelTankLiters: 4.2,
    cargoCapacity: 2,
    handling: 1.05,
    payoutBonusPct: 0,
  },
  {
    id: 'city_scooter',
    name: 'Volantis Scooter 125',
    subtitle: 'Tay ga linh hoạt, êm ái trong phố đông',
    priceVnd: 450000,
    style: 'scooter',
    topSpeedKmh: 88,
    accelPower: 1.15,
    brakePower: 1.12,
    fuelTankLiters: 5.5,
    cargoCapacity: 3,
    handling: 1.16,
    payoutBonusPct: 12,
  },
  {
    id: 'electric_cargo',
    name: 'E-Scooter Cargo Pro',
    subtitle: 'Xe giao hàng chuyên dụng thùng lớn & ổn định',
    priceVnd: 920000,
    style: 'electric',
    topSpeedKmh: 94,
    accelPower: 1.28,
    brakePower: 1.24,
    fuelTankLiters: 7.2,
    cargoCapacity: 4,
    handling: 1.12,
    payoutBonusPct: 22,
  },
  {
    id: 'sport_naked',
    name: 'Hyper Street 250',
    subtitle: 'Mô tô thể thao bứt tốc vượt trội đơn khẩn cấp',
    priceVnd: 1650000,
    style: 'sport',
    topSpeedKmh: 118,
    accelPower: 1.48,
    brakePower: 1.35,
    fuelTankLiters: 8.5,
    cargoCapacity: 3,
    handling: 1.22,
    payoutBonusPct: 30,
  },
  {
    id: 'heavy_tourer',
    name: 'Grand Freighter 400',
    subtitle: 'Chở tối đa đơn đa điểm & thưởng VNĐ cực khủng',
    priceVnd: 2600000,
    style: 'tourer',
    topSpeedKmh: 112,
    accelPower: 1.35,
    brakePower: 1.4,
    fuelTankLiters: 11.0,
    cargoCapacity: 5,
    handling: 1.08,
    payoutBonusPct: 45,
  },
];

export const PAINT_CATALOG: PaintFinishSpec[] = [
  {
    id: 'crimson_red',
    name: 'Đỏ Đô Shipper',
    hex: 0xc81e1e,
    cssHex: '#C81E1E',
    priceVnd: 0,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.9,
  },
  {
    id: 'tangerine_orange',
    name: 'Cam Năng Động',
    hex: 0xea580c,
    cssHex: '#EA580C',
    priceVnd: 80000,
    metalness: 0.35,
    roughness: 0.24,
    clearcoat: 0.95,
  },
  {
    id: 'volantis_blue',
    name: 'Xanh Đại Dương',
    hex: 0x1d4ed8,
    cssHex: '#1D4ED8',
    priceVnd: 120000,
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'emerald_grab',
    name: 'Xanh Lục Bảo',
    hex: 0x059669,
    cssHex: '#059669',
    priceVnd: 140000,
    metalness: 0.5,
    roughness: 0.26,
    clearcoat: 0.9,
  },
  {
    id: 'gold_mai',
    name: 'Vàng Mai Kim Loại',
    hex: 0xd97706,
    cssHex: '#D97706',
    priceVnd: 220000,
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  {
    id: 'obsidian_black',
    name: 'Đen Nhám Titan',
    hex: 0x1e293b,
    cssHex: '#1E293B',
    priceVnd: 260000,
    metalness: 0.75,
    roughness: 0.42,
    clearcoat: 0.35,
  },
];

export const TRIM_CATALOG: {
  id: TrimStyleId;
  name: string;
  desc: string;
  priceVnd: number;
}[] = [
  {
    id: 'standard',
    name: 'Thùng Tiêu Chuẩn',
    desc: 'Thùng giao hàng giữ nhiệt chuyên nghiệp',
    priceVnd: 0,
  },
  {
    id: 'led_neon',
    name: 'Viền LED An Toàn',
    desc: 'Đèn viền phản quang sáng rực trong đêm',
    priceVnd: 150000,
  },
  {
    id: 'tet_apricot',
    name: 'Cành Mai & Lồng Đèn',
    desc: 'Trang trí cành mai vàng và đèn lồng Tết Việt Nam',
    priceVnd: 200000,
  },
  {
    id: 'racing_stripe',
    name: 'Tem Thể Thao Carbon',
    desc: 'Sọc đua vàng đỏ tăng khí chất tốc độ',
    priceVnd: 280000,
  },
];

export const SIM_UPGRADE_TRACKS = [
  {
    id: 'engine' as const,
    name: 'Động Cơ & Bứt Tốc',
    desc: 'Tăng tốc độ tối đa và gia tốc lên dốc/cầu vượt',
    costsVnd: [0, 120000, 260000, 480000, 820000],
  },
  {
    id: 'brakes' as const,
    name: 'Hệ Thống Phanh Đĩa ABS',
    desc: 'Phanh ăn nhanh hơn, ổn định tay lái khi vào cua',
    costsVnd: [0, 100000, 220000, 400000, 700000],
  },
  {
    id: 'fuelTank' as const,
    name: 'Bình Xăng Mở Rộng',
    desc: 'Giảm tốc độ hao nhiên liệu & chạy đường dài thoải mái',
    costsVnd: [0, 90000, 200000, 360000, 620000],
  },
  {
    id: 'cargoBox' as const,
    name: 'Thùng Chở Chống Sốc',
    desc: 'Bảo vệ hàng dễ vỡ & tăng thêm tiền thưởng giao đơn',
    costsVnd: [0, 140000, 300000, 540000, 900000],
  },
];

export const DISTRICT_INFO: Record<
  DistrictId,
  { id: DistrictId; name: string; vibe: string; color: string }
> = {
  residential: {
    id: 'residential',
    name: 'Khu Dân Cư',
    vibe: 'Nhà phố san sát, hẻm xanh mát, khách đặt đồ ăn nhiều',
    color: '#22C55E',
  },
  downtown: {
    id: 'downtown',
    name: 'Trung Tâm Thành Phố',
    vibe: 'Cao ốc kính, đại lộ 4 làn, nút giao nhộn nhịp',
    color: '#3B82F6',
  },
  commercial: {
    id: 'commercial',
    name: 'Khu Thương Mại',
    vibe: 'Trung tâm mua sắm, siêu thị, quán cà phê & cửa hàng 24h',
    color: '#F59E0B',
  },
  industrial: {
    id: 'industrial',
    name: 'Khu Công Nghiệp',
    vibe: 'Kho hàng lớn, xe tải, gara sửa chữa & cầu vượt',
    color: '#64748B',
  },
  suburbs: {
    id: 'suburbs',
    name: 'Khu Ngoại Ô',
    vibe: 'Công viên ven sông, cây xanh thoáng đãng, trạm xăng',
    color: '#10B981',
  },
  night_street: {
    id: 'night_street',
    name: 'Khu Phố Đêm',
    vibe: 'Đèn lồng Hội An, nhà hàng đêm & phố ẩm thực rực sáng',
    color: '#EC4899',
  },
};

export const SIM_ACHIEVEMENTS = [
  {
    id: 'sim_first_delivery',
    title: 'Chuyến Giao Đầu Tiên',
    desc: 'Hoàn thành đơn hàng đầu tiên trong thành phố 3D',
    target: 1,
    metric: 'ordersCompleted' as const,
  },
  {
    id: 'sim_pro_10',
    title: 'Shipper Thành Thạo',
    desc: 'Hoàn thành 10 đơn hàng chuẩn xác',
    target: 10,
    metric: 'ordersCompleted' as const,
  },
  {
    id: 'sim_master_30',
    title: 'Vua Giao Hàng Đô Thị',
    desc: 'Hoàn thành 30 đơn hàng trong sự nghiệp',
    target: 30,
    metric: 'ordersCompleted' as const,
  },
  {
    id: 'sim_perfect_5',
    title: 'Tay Lái 5 Sao',
    desc: 'Đạt 5 chuyến giao hoàn hảo đúng giờ không hư hại',
    target: 5,
    metric: 'perfectDeliveries' as const,
  },
  {
    id: 'sim_rich_1m',
    title: 'Triệu Phú Shipper',
    desc: 'Tích lũy tài khoản đạt 1.000.000 VNĐ',
    target: 1000000,
    metric: 'moneyVnd' as const,
  },
  {
    id: 'sim_garage_3',
    title: 'Bộ Sưu Tập Xe Máy',
    desc: 'Sở hữu ít nhất 3 mẫu xe máy trong gara',
    target: 3,
    metric: 'ownedBikes' as const,
  },
];

export function xpNeededForLevel(level: number): number {
  return Math.round(150 + (level - 1) * 110 + Math.pow(level - 1, 1.3) * 40);
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function createInitialSimState(): SimProgressState {
  return {
    moneyVnd: 250000,
    xp: 0,
    level: 1,
    reputation: 4.5,
    ordersCompleted: 0,
    totalDistanceKm: 0,
    perfectDeliveries: 0,
    bestScore: 0,
    selectedBikeId: 'underbone_wave',
    ownedBikeIds: ['underbone_wave'],
    selectedPaintId: 'crimson_red',
    ownedPaintIds: ['crimson_red'],
    selectedTrimId: 'standard',
    ownedTrimIds: ['standard'],
    upgrades: {
      engine: 1,
      brakes: 1,
      fuelTank: 1,
      cargoBox: 1,
    },
    fuelPct: 100,
    bikeHealthPct: 100,
    unlockedAchievements: [],
    settings: {
      graphicsQuality: 'medium',
      touchSensitivity: 1.0,
      cameraDistance: 6.2,
      cameraHeight: 2.75,
      showFps: false,
      autoHeadlight: true,
      timeMode: 'auto',
      weatherMode: 'auto',
    },
  };
}

export function loadSimState(): SimProgressState {
  const fallback = createInitialSimState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(SIM_STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<SimProgressState>;
    return {
      ...fallback,
      ...p,
      moneyVnd: typeof p.moneyVnd === 'number' ? Math.max(0, p.moneyVnd) : fallback.moneyVnd,
      xp: typeof p.xp === 'number' ? Math.max(0, p.xp) : 0,
      level: typeof p.level === 'number' ? Math.max(1, p.level) : 1,
      reputation:
        typeof p.reputation === 'number'
          ? Math.min(5, Math.max(1, p.reputation))
          : fallback.reputation,
      ownedBikeIds:
        Array.isArray(p.ownedBikeIds) && p.ownedBikeIds.length > 0
          ? (Array.from(new Set(['underbone_wave', ...p.ownedBikeIds])) as PlayerBikeId[])
          : ['underbone_wave'],
      ownedPaintIds:
        Array.isArray(p.ownedPaintIds) && p.ownedPaintIds.length > 0
          ? Array.from(new Set(['crimson_red', ...p.ownedPaintIds]))
          : ['crimson_red'],
      ownedTrimIds:
        Array.isArray(p.ownedTrimIds) && p.ownedTrimIds.length > 0
          ? (Array.from(new Set(['standard', ...p.ownedTrimIds])) as TrimStyleId[])
          : ['standard'],
      upgrades: {
        engine: Math.min(5, Math.max(1, p.upgrades?.engine ?? 1)),
        brakes: Math.min(5, Math.max(1, p.upgrades?.brakes ?? 1)),
        fuelTank: Math.min(5, Math.max(1, p.upgrades?.fuelTank ?? 1)),
        cargoBox: Math.min(5, Math.max(1, p.upgrades?.cargoBox ?? 1)),
      },
      fuelPct: typeof p.fuelPct === 'number' ? Math.min(100, Math.max(8, p.fuelPct)) : 100,
      bikeHealthPct:
        typeof p.bikeHealthPct === 'number'
          ? Math.min(100, Math.max(15, p.bikeHealthPct))
          : 100,
      unlockedAchievements: Array.isArray(p.unlockedAchievements)
        ? p.unlockedAchievements
        : [],
      settings: {
        ...fallback.settings,
        ...(p.settings ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveSimState(state: SimProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota limits
  }
}

export function getEffectiveBikePerformance(state: SimProgressState) {
  const bike =
    BIKE_CATALOG.find((b) => b.id === state.selectedBikeId) ?? BIKE_CATALOG[0];
  const paint =
    PAINT_CATALOG.find((p) => p.id === state.selectedPaintId) ?? PAINT_CATALOG[0];
  const trim =
    TRIM_CATALOG.find((t) => t.id === state.selectedTrimId) ?? TRIM_CATALOG[0];

  const topSpeedMs =
    (bike.topSpeedKmh / 3.6) * (1 + (state.upgrades.engine - 1) * 0.08);
  const accelRate =
    14.5 * bike.accelPower * (1 + (state.upgrades.engine - 1) * 0.1);
  const brakeRate =
    26.0 * bike.brakePower * (1 + (state.upgrades.brakes - 1) * 0.12);
  const fuelBurnMult = 1 / (1 + (state.upgrades.fuelTank - 1) * 0.16);
  const cargoProtectMult = 1 / (1 + (state.upgrades.cargoBox - 1) * 0.16);
  const payoutMult =
    1 + bike.payoutBonusPct / 100 + (state.upgrades.cargoBox - 1) * 0.07;

  return {
    bike,
    paint,
    trim,
    topSpeedMs,
    accelRate,
    brakeRate,
    fuelBurnMult,
    cargoProtectMult,
    payoutMult,
  };
}

export function addSimXp(
  level: number,
  xp: number,
  gain: number
): { level: number; xp: number; leveledUp: boolean } {
  let lv = level;
  let cur = xp + Math.max(0, gain);
  let leveledUp = false;
  while (cur >= xpNeededForLevel(lv) && lv < 99) {
    cur -= xpNeededForLevel(lv);
    lv += 1;
    leveledUp = true;
  }
  return { level: lv, xp: cur, leveledUp };
}
