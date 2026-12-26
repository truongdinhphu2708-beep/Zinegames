import { GameDifficulty } from '../types';

export type ShipperZoneId =
  | 'residential'
  | 'downtown'
  | 'commercial'
  | 'suburbs'
  | 'industrial';

export type ShipperWeather = 'sunny' | 'rain' | 'night' | 'fog';

export type ShipperVehicleId =
  | 'scooter_classic'
  | 'vespa_spring'
  | 'bagac_tet'
  | 'sport_moto'
  | 'kei_truck';

export type ShipperTrimId = 'none' | 'lantern' | 'apricot' | 'lion_flag';

export type ShipperBoosterId = 'startShield' | 'startMagnet' | 'startTurbo';

export interface ShipperZoneConfig {
  id: ShipperZoneId;
  name: string;
  shortName: string;
  tagline: string;
  bgSrc: string;
  skyTop: string;
  skyBottom: string;
  roadTint: string;
  sidewalkBase: string;
  sidewalkTileA: string;
  sidewalkTileB: string;
  blossomColor: string;
  curbPrimary: string;
  curbSecondary: string;
  propStyle: 'houses' | 'towers' | 'market' | 'orchard' | 'warehouse';
  dropOffLocations: string[];
  /** Relative spawn weights for obstacles in this zone */
  obstacleWeights: {
    car: number;
    truck: number;
    bus: number;
    construction: number;
    puddle: number;
    pothole: number;
    cart: number;
    firecracker: number;
  };
}

export const SHIPPER_ZONES: ShipperZoneConfig[] = [
  {
    id: 'residential',
    name: 'Khu Dân Cư Ngày Tết',
    shortName: 'Khu dân cư',
    tagline: 'Ngõ nhỏ hoa đào, bánh chưng nghi ngút khói',
    bgSrc: '/assets/aistudio/Hoan_Kiem_10082026_6a5d41b0.jpg',
    skyTop: '#1E1B4B',
    skyBottom: '#9D174D',
    roadTint: '#2C2738',
    sidewalkBase: '#572814',
    sidewalkTileA: '#783519',
    sidewalkTileB: '#632B13',
    blossomColor: '#FB7185',
    curbPrimary: '#F59E0B',
    curbSecondary: '#DC2626',
    propStyle: 'houses',
    dropOffLocations: [
      'Ngõ Đào Thắm',
      'Khu Tập Thể C4',
      'Nhà Văn Hóa Phường',
      'Hẻm Mai Vàng',
      'Sân Đình Làng Xuân',
    ],
    obstacleWeights: {
      car: 14,
      truck: 6,
      bus: 4,
      construction: 10,
      puddle: 14,
      pothole: 16,
      cart: 20,
      firecracker: 16,
    },
  },
  {
    id: 'downtown',
    name: 'Trung Tâm Thành Phố',
    shortName: 'Trung tâm TP',
    tagline: 'Đường hoa rực rỡ, xe cộ nhộn nhịp đón Xuân',
    bgSrc: '/assets/backgrounds/vn_saigon_fireworks.jpg',
    skyTop: '#160B2E',
    skyBottom: '#7C2D12',
    roadTint: '#252336',
    sidewalkBase: '#4A2511',
    sidewalkTileA: '#6B3418',
    sidewalkTileB: '#5A2B13',
    blossomColor: '#FACC15',
    curbPrimary: '#FACC15',
    curbSecondary: '#DC2626',
    propStyle: 'towers',
    dropOffLocations: [
      'Đường Hoa Nguyễn Huệ',
      'Nhà Hát Thành Phố',
      'Bưu Điện Trung Tâm',
      'Hồ Con Rùa',
      'Công Viên 23/9',
    ],
    obstacleWeights: {
      car: 24,
      truck: 8,
      bus: 18,
      construction: 10,
      puddle: 8,
      pothole: 8,
      cart: 12,
      firecracker: 12,
    },
  },
  {
    id: 'commercial',
    name: 'Khu Thương Mại Sầm Uất',
    shortName: 'Khu thương mại',
    tagline: 'Chợ Tết đèn lồng, đơn hỏa tốc liên hoàn',
    bgSrc: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
    skyTop: '#0B132B',
    skyBottom: '#9A3412',
    roadTint: '#2A2126',
    sidewalkBase: '#5C2218',
    sidewalkTileA: '#7F1D1D',
    sidewalkTileB: '#661818',
    blossomColor: '#F59E0B',
    curbPrimary: '#FDE047',
    curbSecondary: '#B91C1C',
    propStyle: 'market',
    dropOffLocations: [
      'Chợ Bến Thành',
      'Phố Đèn Lồng',
      'Trung Tâm Mua Sắm Xuân',
      'Chợ Hoa Hồ Thị Kỷ',
      'Cửa Hàng Áo Dài',
    ],
    obstacleWeights: {
      car: 18,
      truck: 14,
      bus: 10,
      construction: 8,
      puddle: 10,
      pothole: 8,
      cart: 22,
      firecracker: 10,
    },
  },
  {
    id: 'suburbs',
    name: 'Ngoại Ô Vườn Mai',
    shortName: 'Ngoại ô',
    tagline: 'Vườn mai vườn đào thanh bình, đường đê thoáng đãng',
    bgSrc: '/assets/backgrounds/vn_cairang_market.jpg',
    skyTop: '#091E3A',
    skyBottom: '#0F766E',
    roadTint: '#24303C',
    sidewalkBase: '#365314',
    sidewalkTileA: '#3F6212',
    sidewalkTileB: '#365314',
    blossomColor: '#FDE047',
    curbPrimary: '#FDE047',
    curbSecondary: '#16A34A',
    propStyle: 'orchard',
    dropOffLocations: [
      'Vườn Mai Thủ Đức',
      'Làng Hoa Sa Đéc',
      'Cổng Làng Bình An',
      'Bến Đò Xuân',
      'Trang Trại Bưởi Diễn',
    ],
    obstacleWeights: {
      car: 14,
      truck: 12,
      bus: 8,
      construction: 10,
      puddle: 22,
      pothole: 18,
      cart: 10,
      firecracker: 6,
    },
  },
  {
    id: 'industrial',
    name: 'Khu Công Nghiệp Logistics',
    shortName: 'Khu công nghiệp',
    tagline: 'Xe tải hạng nặng, công trình thi công đêm Giao Thừa',
    bgSrc: '/assets/backgrounds/vn_danang_dragon.jpg',
    skyTop: '#060919',
    skyBottom: '#312E81',
    roadTint: '#1B1E2D',
    sidewalkBase: '#1E293B',
    sidewalkTileA: '#334155',
    sidewalkTileB: '#1E293B',
    blossomColor: '#FB923C',
    curbPrimary: '#F59E0B',
    curbSecondary: '#1E293B',
    propStyle: 'warehouse',
    dropOffLocations: [
      'Kho Hàng Số 1',
      'Cảng Cát Lái',
      'Xưởng Bánh Kẹo Tết',
      'Trạm Trung Chuyển Bắc Nam',
      'Bãi Xe Container Xuân',
    ],
    obstacleWeights: {
      car: 14,
      truck: 26,
      bus: 10,
      construction: 22,
      puddle: 14,
      pothole: 10,
      cart: 2,
      firecracker: 2,
    },
  },
];

export const WEATHER_CONFIG: Record<
  ShipperWeather,
  {
    id: ShipperWeather;
    label: string;
    shortDesc: string;
    skyOverlay: string;
    gripMultiplier: number;
    puddleBonusWeight: number;
  }
> = {
  sunny: {
    id: 'sunny',
    label: 'Trời Nắng Xuân',
    shortDesc: 'Tầm nhìn rõ, bám đường tốt',
    skyOverlay: 'rgba(253, 224, 71, 0.05)',
    gripMultiplier: 1.0,
    puddleBonusWeight: 0,
  },
  rain: {
    id: 'rain',
    label: 'Mưa Phùn Tết',
    shortDesc: 'Đường hơi trơn, nhiều vũng nước',
    skyOverlay: 'rgba(15, 23, 42, 0.25)',
    gripMultiplier: 0.86,
    puddleBonusWeight: 14,
  },
  night: {
    id: 'night',
    label: 'Đêm Giao Thừa',
    shortDesc: 'Bật đèn pha, pháo hoa rực sáng',
    skyOverlay: 'rgba(2, 6, 23, 0.52)',
    gripMultiplier: 1.0,
    puddleBonusWeight: 4,
  },
  fog: {
    id: 'fog',
    label: 'Sương Mù Sáng Sớm',
    shortDesc: 'Tầm nhìn xa mờ ảo, chú ý xe tải',
    skyOverlay: 'rgba(203, 213, 225, 0.22)',
    gripMultiplier: 0.94,
    puddleBonusWeight: 6,
  },
};

export interface ShipperMissionConfig {
  id: string;
  orderIndex: number;
  zoneId: ShipperZoneId;
  title: string;
  subtitle: string;
  weather: ShipperWeather;
  difficulty: GameDifficulty;
  durationSec: number;
  ordersTarget: number;
  speedMultiplier: number;
  rewardCoins: number;
  rewardXp: number;
  starThresholds: [number, number, number]; // Score thresholds for 1, 2, 3 stars (upon finishing orders)
}

export const SHIPPER_MISSIONS: ShipperMissionConfig[] = [
  {
    id: 'm1_res_morning',
    orderIndex: 1,
    zoneId: 'residential',
    title: 'Mở Hàng Đầu Xuân',
    subtitle: 'Giao bánh chưng & lì xì quanh khu dân cư nắng ấm',
    weather: 'sunny',
    difficulty: 'easy',
    durationSec: 65,
    ordersTarget: 3,
    speedMultiplier: 0.88,
    rewardCoins: 70,
    rewardXp: 90,
    starThresholds: [220, 460, 760],
  },
  {
    id: 'm2_res_rain',
    orderIndex: 2,
    zoneId: 'residential',
    title: 'Mưa Xuân Trong Ngõ',
    subtitle: 'Tránh vũng nước & xe đẩy dưới cơn mưa lất phất',
    weather: 'rain',
    difficulty: 'easy',
    durationSec: 70,
    ordersTarget: 4,
    speedMultiplier: 0.94,
    rewardCoins: 95,
    rewardXp: 120,
    starThresholds: [320, 620, 960],
  },
  {
    id: 'm3_res_night',
    orderIndex: 3,
    zoneId: 'residential',
    title: 'Đêm Dựng Nêu',
    subtitle: 'Rọi đèn pha giao mâm cỗ tất niên cho 4 gia đình',
    weather: 'night',
    difficulty: 'normal',
    durationSec: 75,
    ordersTarget: 4,
    speedMultiplier: 1.0,
    rewardCoins: 120,
    rewardXp: 150,
    starThresholds: [400, 780, 1200],
  },
  {
    id: 'm4_dt_flower',
    orderIndex: 4,
    zoneId: 'downtown',
    title: 'Đường Hoa Rực Rỡ',
    subtitle: 'Luồn lách giữa xe hơi & xe buýt tại đại lộ trung tâm',
    weather: 'sunny',
    difficulty: 'normal',
    durationSec: 75,
    ordersTarget: 5,
    speedMultiplier: 1.04,
    rewardCoins: 145,
    rewardXp: 180,
    starThresholds: [500, 920, 1450],
  },
  {
    id: 'm5_dt_fog',
    orderIndex: 5,
    zoneId: 'downtown',
    title: 'Sương Sớm Phố Lớn',
    subtitle: 'Sương mù phủ đại lộ, giữ chắc tay lái vượt giờ cao điểm',
    weather: 'fog',
    difficulty: 'normal',
    durationSec: 80,
    ordersTarget: 5,
    speedMultiplier: 1.08,
    rewardCoins: 170,
    rewardXp: 210,
    starThresholds: [580, 1050, 1650],
  },
  {
    id: 'm6_dt_nye',
    orderIndex: 6,
    zoneId: 'downtown',
    title: 'Giao Thừa Bắn Pháo Hoa',
    subtitle: 'Đêm hội trung tâm đông đúc, tốc độ cao & combo rực lửa',
    weather: 'night',
    difficulty: 'turbo',
    durationSec: 85,
    ordersTarget: 6,
    speedMultiplier: 1.15,
    rewardCoins: 210,
    rewardXp: 260,
    starThresholds: [720, 1300, 2000],
  },
  {
    id: 'm7_com_market',
    orderIndex: 7,
    zoneId: 'commercial',
    title: 'Phiên Chợ 28 Tết',
    subtitle: 'Khu thương mại tấp nập giỏ quà, giao nhanh kẻo lỡ giờ',
    weather: 'sunny',
    difficulty: 'normal',
    durationSec: 80,
    ordersTarget: 6,
    speedMultiplier: 1.12,
    rewardCoins: 235,
    rewardXp: 290,
    starThresholds: [780, 1400, 2150],
  },
  {
    id: 'm8_com_rain',
    orderIndex: 8,
    zoneId: 'commercial',
    title: 'Chợ Hoa Chiều Mưa',
    subtitle: 'Mưa lớn làm trơn mặt đường khu đèn lồng Hội An',
    weather: 'rain',
    difficulty: 'normal',
    durationSec: 85,
    ordersTarget: 6,
    speedMultiplier: 1.16,
    rewardCoins: 260,
    rewardXp: 320,
    starThresholds: [850, 1550, 2350],
  },
  {
    id: 'm9_com_night',
    orderIndex: 9,
    zoneId: 'commercial',
    title: 'Phố Đèn Lồng Tấp Nập',
    subtitle: 'Giao gấp 7 đơn quà VIP trong khu thương mại ban đêm',
    weather: 'night',
    difficulty: 'turbo',
    durationSec: 90,
    ordersTarget: 7,
    speedMultiplier: 1.2,
    rewardCoins: 300,
    rewardXp: 370,
    starThresholds: [980, 1750, 2650],
  },
  {
    id: 'm10_sub_orchard',
    orderIndex: 10,
    zoneId: 'suburbs',
    title: 'Vườn Mai Ngoại Ô',
    subtitle: 'Sương sớm trên đường làng, gom chậu mai chở về phố',
    weather: 'fog',
    difficulty: 'normal',
    durationSec: 85,
    ordersTarget: 6,
    speedMultiplier: 1.14,
    rewardCoins: 310,
    rewardXp: 390,
    starThresholds: [920, 1680, 2500],
  },
  {
    id: 'm11_sub_storm',
    orderIndex: 11,
    zoneId: 'suburbs',
    title: 'Đường Đê Mưa Rào',
    subtitle: 'Ổ gà và vũng nước dày đặc trên tuyến ngoại ô',
    weather: 'rain',
    difficulty: 'turbo',
    durationSec: 90,
    ordersTarget: 7,
    speedMultiplier: 1.22,
    rewardCoins: 350,
    rewardXp: 440,
    starThresholds: [1100, 1950, 2900],
  },
  {
    id: 'm12_ind_shift',
    orderIndex: 12,
    zoneId: 'industrial',
    title: 'Chuyến Hàng Kho Bãi',
    subtitle: 'Lách qua xe tải lớn và công trình đang sửa chữa',
    weather: 'sunny',
    difficulty: 'turbo',
    durationSec: 90,
    ordersTarget: 7,
    speedMultiplier: 1.24,
    rewardCoins: 400,
    rewardXp: 500,
    starThresholds: [1200, 2150, 3200],
  },
  {
    id: 'm13_ind_fog',
    orderIndex: 13,
    zoneId: 'industrial',
    title: 'Sương Đêm Công Trường',
    subtitle: 'Tầm nhìn hạn chế giữa hàng loạt xe container & rào chắn',
    weather: 'fog',
    difficulty: 'turbo',
    durationSec: 95,
    ordersTarget: 8,
    speedMultiplier: 1.28,
    rewardCoins: 460,
    rewardXp: 580,
    starThresholds: [1400, 2450, 3650],
  },
  {
    id: 'm14_ind_finale',
    orderIndex: 14,
    zoneId: 'industrial',
    title: 'Siêu Tốc Giao Thừa',
    subtitle: 'Thử thách tối thượng: 8 đơn VIP giữa đêm mưa khu công nghiệp',
    weather: 'night',
    difficulty: 'turbo',
    durationSec: 100,
    ordersTarget: 8,
    speedMultiplier: 1.34,
    rewardCoins: 600,
    rewardXp: 760,
    starThresholds: [1650, 2850, 4200],
  },
];

export interface ShipperVehicleSpec {
  id: ShipperVehicleId;
  name: string;
  subtitle: string;
  price: number;
  bodyStyle: 'scooter' | 'vespa' | 'tricycle' | 'sport' | 'truck';
  speedBonus: number; // additive multiplier
  bonusArmor: number; // extra starting helmets
  bonusCargo: number; // extra cargo slots
  coinBonusPct: number; // % extra coins earned
  turboBonusMs: number;
}

export const SHIPPER_VEHICLES: ShipperVehicleSpec[] = [
  {
    id: 'scooter_classic',
    name: 'Xe Số Giao Tết',
    subtitle: 'Nhỏ gọn, linh hoạt mọi ngõ hẻm ngày Xuân',
    price: 0,
    bodyStyle: 'scooter',
    speedBonus: 0,
    bonusArmor: 0,
    bonusCargo: 0,
    coinBonusPct: 0,
    turboBonusMs: 0,
  },
  {
    id: 'vespa_spring',
    name: 'Tay Ga Mai Vàng',
    subtitle: 'Thanh lịch, ôm cua mượt & cộng thêm +15% Xu',
    price: 320,
    bodyStyle: 'vespa',
    speedBonus: 0.08,
    bonusArmor: 0,
    bonusCargo: 1,
    coinBonusPct: 15,
    turboBonusMs: 500,
  },
  {
    id: 'bagac_tet',
    name: 'Xe Ba Gác Chở Xuân',
    subtitle: 'Chở cực nhiều chậu mai & bánh chưng (+2 Khoang, +1 Giáp)',
    price: 680,
    bodyStyle: 'tricycle',
    speedBonus: 0.03,
    bonusArmor: 1,
    bonusCargo: 2,
    coinBonusPct: 20,
    turboBonusMs: 400,
  },
  {
    id: 'sport_moto',
    name: 'Mô Tô Thần Tốc',
    subtitle: 'Tốc độ bứt phá & Siêu Tốc kéo dài vượt trội',
    price: 1150,
    bodyStyle: 'sport',
    speedBonus: 0.16,
    bonusArmor: 0,
    bonusCargo: 1,
    coinBonusPct: 25,
    turboBonusMs: 1400,
  },
  {
    id: 'kei_truck',
    name: 'Xe Tải Nhỏ Chở Tết',
    subtitle: 'Chiến mã logistics hạng nặng: +2 Giáp, +3 Khoang, +35% Xu',
    price: 1850,
    bodyStyle: 'truck',
    speedBonus: 0.08,
    bonusArmor: 2,
    bonusCargo: 3,
    coinBonusPct: 35,
    turboBonusMs: 800,
  },
];

export interface ShipperPaintSpec {
  id: string;
  name: string;
  price: number;
  primary: string;
  secondary: string;
  dark: string;
  accent: string;
}

export const SHIPPER_PAINTS: ShipperPaintSpec[] = [
  {
    id: 'crimson_tet',
    name: 'Đỏ May Mắn',
    price: 0,
    primary: '#EF4444',
    secondary: '#DC2626',
    dark: '#991B1B',
    accent: '#FACC15',
  },
  {
    id: 'golden_mai',
    name: 'Vàng Mai Rực',
    price: 150,
    primary: '#FACC15',
    secondary: '#EAB308',
    dark: '#A16207',
    accent: '#DC2626',
  },
  {
    id: 'jade_spring',
    name: 'Xanh Ngọc Bích',
    price: 220,
    primary: '#10B981',
    secondary: '#059669',
    dark: '#065F46',
    accent: '#FDE047',
  },
  {
    id: 'sunset_orange',
    name: 'Cam Giao Thừa',
    price: 260,
    primary: '#FB923C',
    secondary: '#EA580C',
    dark: '#9A3412',
    accent: '#FEF08A',
  },
  {
    id: 'imperial_violet',
    name: 'Tím Phố Hội',
    price: 340,
    primary: '#A855F7',
    secondary: '#7E22CE',
    dark: '#4C1D95',
    accent: '#FDE047',
  },
  {
    id: 'porcelain_white',
    name: 'Trắng Sứ Tết',
    price: 420,
    primary: '#F8FAFC',
    secondary: '#CBD5E1',
    dark: '#64748B',
    accent: '#EF4444',
  },
];

export interface ShipperTrimSpec {
  id: ShipperTrimId;
  name: string;
  desc: string;
  price: number;
}

export const SHIPPER_TRIMS: ShipperTrimSpec[] = [
  { id: 'none', name: 'Nguyên Bản', desc: 'Thùng hàng tiêu chuẩn', price: 0 },
  {
    id: 'lantern',
    name: 'Lồng Đèn Đỏ',
    desc: 'Treo cặp đèn lồng Hội An phía sau xe',
    price: 180,
  },
  {
    id: 'apricot',
    name: 'Cành Mai Vàng',
    desc: 'Gắn cành mai Tết nở rộ trên thùng hàng',
    price: 260,
  },
  {
    id: 'lion_flag',
    name: 'Cờ Lân Sư Rồng',
    desc: 'Cờ hội Xuân tung bay & hiệu ứng vệt vàng',
    price: 400,
  },
];

export interface ShipperBoosterSpec {
  id: ShipperBoosterId;
  name: string;
  shortName: string;
  desc: string;
  price: number;
}

export const SHIPPER_BOOSTERS: ShipperBoosterSpec[] = [
  {
    id: 'startShield',
    name: 'Khiên Khởi Đầu',
    shortName: 'Khiên Đầu Trận',
    desc: 'Bắt đầu ván với 1 lớp Khiên Bảo Vệ chắn va chạm',
    price: 60,
  },
  {
    id: 'startMagnet',
    name: 'Nam Châm Đầu Trận',
    shortName: 'Nam Châm 12s',
    desc: 'Tự động hút Xu, Lì Xì & quà Tết trong 12 giây đầu',
    price: 75,
  },
  {
    id: 'startTurbo',
    name: 'Tăng Tốc Xuất Phát',
    shortName: 'Siêu Tốc 5s',
    desc: 'Kích hoạt Siêu Tốc & bất tử suốt 5 giây đầu màn',
    price: 90,
  },
];

export const UPGRADE_TRACKS = [
  {
    id: 'speed' as const,
    name: 'Động Cơ & Tốc Độ',
    desc: 'Tăng tốc độ chạy & độ linh hoạt khi chuyển hướng',
    maxLevel: 5,
    costs: [0, 120, 260, 480, 820],
  },
  {
    id: 'armor' as const,
    name: 'Khung Giáp & Mũ Bảo Hiểm',
    desc: 'Tăng tối đa mũ chịu va chạm & thời gian hồi sau đụng xe',
    maxLevel: 5,
    costs: [0, 140, 300, 560, 920],
  },
  {
    id: 'cargo' as const,
    name: 'Khoang Chứa Hàng Tết',
    desc: 'Tăng số kiện hàng chứa cùng lúc (nhân thưởng khi qua cổng Giao Hàng!)',
    maxLevel: 5,
    costs: [0, 130, 280, 520, 860],
  },
];

export interface ShipperAchievementSpec {
  id: string;
  title: string;
  desc: string;
  rewardCoins: number;
  rewardXp: number;
  statKey:
    | 'totalOrdersDelivered'
    | 'totalCoinsCollected'
    | 'totalPerfectRuns'
    | 'totalRuns'
    | 'maxComboEver'
    | 'totalStars'
    | 'vehiclesOwnedCount';
  target: number;
}

export const SHIPPER_ACHIEVEMENTS: ShipperAchievementSpec[] = [
  {
    id: 'ach_first_order',
    title: 'Đơn Hàng Đầu Xuân',
    desc: 'Giao thành công tổng cộng 5 đơn hàng Tết',
    rewardCoins: 80,
    rewardXp: 100,
    statKey: 'totalOrdersDelivered',
    target: 5,
  },
  {
    id: 'ach_pro_shipper',
    title: 'Shipper Xuyên Tết',
    desc: 'Giao thành công tổng cộng 35 đơn hàng Tết',
    rewardCoins: 220,
    rewardXp: 300,
    statKey: 'totalOrdersDelivered',
    target: 35,
  },
  {
    id: 'ach_master_shipper',
    title: 'Huyền Thoại Giao Hàng',
    desc: 'Giao thành công tổng cộng 100 đơn hàng Tết',
    rewardCoins: 500,
    rewardXp: 700,
    statKey: 'totalOrdersDelivered',
    target: 100,
  },
  {
    id: 'ach_coin_hunter',
    title: 'Thần Tài Gõ Cửa',
    desc: 'Nhặt tổng cộng 120 đồng xu trên đường chạy',
    rewardCoins: 150,
    rewardXp: 180,
    statKey: 'totalCoinsCollected',
    target: 120,
  },
  {
    id: 'ach_perfect_run',
    title: 'Tay Lái Lụa',
    desc: 'Hoàn thành 3 nhiệm vụ không va chạm lần nào',
    rewardCoins: 240,
    rewardXp: 320,
    statKey: 'totalPerfectRuns',
    target: 3,
  },
  {
    id: 'ach_combo_20',
    title: 'Chuỗi Giao Siêu Hạng',
    desc: 'Đạt Combo ×20 trong một chuyến giao',
    rewardCoins: 200,
    rewardXp: 250,
    statKey: 'maxComboEver',
    target: 20,
  },
  {
    id: 'ach_star_collector',
    title: 'Chinh Phục Phố Xuân',
    desc: 'Tích lũy tổng cộng 18 sao từ các nhiệm vụ',
    rewardCoins: 350,
    rewardXp: 450,
    statKey: 'totalStars',
    target: 18,
  },
  {
    id: 'ach_garage_collector',
    title: 'Ông Chủ Bãi Xe Tết',
    desc: 'Sở hữu ít nhất 3 loại xe trong gara',
    rewardCoins: 300,
    rewardXp: 400,
    statKey: 'vehiclesOwnedCount',
    target: 3,
  },
];

export interface DailyQuestTemplate {
  id: string;
  title: string;
  metric: 'orders' | 'coins' | 'runs' | 'perfect';
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

export const DAILY_QUEST_POOL: DailyQuestTemplate[] = [
  {
    id: 'dq_orders_6',
    title: 'Giao thành công 6 đơn hàng hôm nay',
    metric: 'orders',
    target: 6,
    rewardCoins: 110,
    rewardXp: 140,
  },
  {
    id: 'dq_coins_25',
    title: 'Thu thập 25 đồng xu trên phố',
    metric: 'coins',
    target: 25,
    rewardCoins: 95,
    rewardXp: 120,
  },
  {
    id: 'dq_runs_3',
    title: 'Hoàn thành 3 chuyến chạy giao Tết',
    metric: 'runs',
    target: 3,
    rewardCoins: 100,
    rewardXp: 130,
  },
  {
    id: 'dq_orders_12',
    title: 'Giao thành công 12 đơn hàng trong ngày',
    metric: 'orders',
    target: 12,
    rewardCoins: 180,
    rewardXp: 220,
  },
  {
    id: 'dq_perfect_1',
    title: 'Hoàn thành 1 nhiệm vụ không va chạm',
    metric: 'perfect',
    target: 1,
    rewardCoins: 150,
    rewardXp: 180,
  },
];
