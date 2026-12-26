import {
  DistrictDef,
  LandmarkDef,
  MissionDef,
  NpcProfile,
  OpenWorldSettings,
  OutfitDef,
  PropertyAssetDef,
} from '../types';

export const WORLD_HALF_SIZE = 250; // Compact 500m x 500m open-world map
export const ROAD_COORDS = [-180, -90, -30, 30, 90, 180] as const;
export const ROAD_WIDTH = 14;
export const ROAD_HALF = ROAD_WIDTH * 0.5;
export const LANE_OFFSET = 3.25;
export const SIDEWALK_OUTER = 11.2;
export const SIDEWALK_HEIGHT = 0.16;

export const HOSPITAL_RESPAWN = { x: -45, z: -42 };
export const POLICE_STATION_SPAWN = { x: 45, z: -42 };
export const PLAYER_START_POS = { x: -16, z: 36, heading: Math.PI };

export const DEFAULT_SETTINGS: OpenWorldSettings = {
  graphicsQuality: 'high',
  volume: 0.72,
  mouseSensitivity: 1.0,
  daySpeedMultiplier: 2.0,
  weatherLock: 'auto',
};

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'park',
    name: 'Công Viên Trung Tâm',
    subtitle: 'Quảng trường cây xanh & đài phun nước',
    centerX: 0,
    centerZ: 0,
    radius: 36,
    accentHex: '#22c55e',
  },
  {
    id: 'downtown',
    name: 'Khu Tài Chính – Cao Ốc',
    subtitle: 'Đại lộ hiện đại & tháp kính trung tâm',
    centerX: 0,
    centerZ: -60,
    radius: 36,
    accentHex: '#38bdf8',
  },
  {
    id: 'mall',
    name: 'Trung Tâm Thương Mại',
    subtitle: 'Khu mua sắm sầm uất & bãi đỗ xe',
    centerX: 60,
    centerZ: 0,
    radius: 36,
    accentHex: '#f59e0b',
  },
  {
    id: 'civic',
    name: 'Đồn Cảnh Sát Thành Phố',
    subtitle: 'Trụ sở tuần tra & an ninh đô thị',
    centerX: 60,
    centerZ: -60,
    radius: 36,
    accentHex: '#3b82f6',
  },
  {
    id: 'service',
    name: 'Bệnh Viện Đa Khoa',
    subtitle: 'Cấp cứu 24/7 & phục hồi thể lực',
    centerX: -60,
    centerZ: -60,
    radius: 36,
    accentHex: '#ef4444',
  },
  {
    id: 'commercial',
    name: 'Phố Thương Mại & Ẩm Thực',
    subtitle: '7-Eleven, bánh mì, trà đá & cây xăng',
    centerX: -60,
    centerZ: 0,
    radius: 36,
    accentHex: '#10b981',
  },
  {
    id: 'residential',
    name: 'Khu Dân Cư Bình Yên',
    subtitle: 'Hẻm nhà phố, cửa hàng & tủ đồ cá nhân',
    centerX: 0,
    centerZ: 60,
    radius: 56,
    accentHex: '#eab308',
  },
];

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'central_park',
    name: 'Công Viên Trung Tâm',
    category: 'park',
    x: 0,
    z: 0,
    interactX: 0,
    interactZ: 15,
    interactLabel: 'Ngắm cảnh & nghỉ chân',
    color: '#22c55e',
    district: 'park',
  },
  {
    id: 'saigon_plaza',
    name: 'Trung Tâm Thương Mại',
    category: 'mall',
    x: 60,
    z: 0,
    interactX: 46,
    interactZ: 0,
    interactLabel: 'Cửa hàng thời trang & mua sắm',
    color: '#f59e0b',
    district: 'mall',
  },
  {
    id: 'city_hospital',
    name: 'Bệnh Viện Thành Phố',
    category: 'hospital',
    x: -60,
    z: -60,
    interactX: -45,
    interactZ: -45,
    interactLabel: 'Hồi phục đầy máu (Miễn phí)',
    color: '#ef4444',
    district: 'service',
  },
  {
    id: 'police_hq',
    name: 'Đồn Cảnh Sát',
    category: 'police',
    x: 60,
    z: -60,
    interactX: 46,
    interactZ: -46,
    interactLabel: 'Nộp phạt xóa truy nã',
    color: '#3b82f6',
    district: 'civic',
  },
  {
    id: 'gas_station',
    name: 'Cây Xăng Trung Tâm',
    category: 'gas',
    x: -60,
    z: 60,
    interactX: -54,
    interactZ: 46,
    interactLabel: 'Đổ xăng & sửa chữa xe (150.000₫)',
    color: '#f97316',
    district: 'residential',
  },
  {
    id: 'seven_eleven',
    name: 'Cửa Hàng 7-Eleven',
    category: 'shop',
    x: -60,
    z: -4,
    interactX: -45,
    interactZ: 4,
    interactLabel: 'Mua đồ ăn hồi máu (50.000₫)',
    color: '#10b981',
    district: 'commercial',
  },
  {
    id: 'food_street',
    name: 'Phố Ẩm Thực & Bánh Mì',
    category: 'restaurant',
    x: 60,
    z: 60,
    interactX: 46,
    interactZ: 46,
    interactLabel: 'Ăn phở & bánh mì hồi máu',
    color: '#fb923c',
    district: 'residential',
  },
  {
    id: 'skyline_tower',
    name: 'Tháp Tài Chính Trung Tâm',
    category: 'skyscraper',
    x: 0,
    z: -60,
    interactX: 0,
    interactZ: -42,
    interactLabel: 'Khám phá quảng trường tháp',
    color: '#38bdf8',
    district: 'downtown',
  },
  {
    id: 'home_wardrobe',
    name: 'Khu Dân Cư & Tủ Đồ',
    category: 'wardrobe',
    x: 0,
    z: 60,
    interactX: -12,
    interactZ: 46,
    interactLabel: 'Mở tủ đồ & quản lý tài sản',
    color: '#eab308',
    district: 'residential',
  },
];

export const OUTFITS: OutfitDef[] = [
  {
    id: 'street_classic',
    name: 'Đường Phố Năng Động',
    description: 'Áo sơ mi xám sáng, quần tối màu và giày thể thao trắng.',
    price: 0,
    topColor: 0xcfd4dc,
    topHex: '#cfd4dc',
    bottomColor: 0x1e293b,
    bottomHex: '#1e293b',
    accentColor: 0x38bdf8,
    shoeColor: 0xf1f5f9,
  },
  {
    id: 'crimson_racer',
    name: 'Tay Đua Đỏ Đô',
    description: 'Áo khoác đỏ thể thao nổi bật dành cho những chuyến đua phố.',
    price: 250000,
    topColor: 0xb91c1c,
    topHex: '#b91c1c',
    bottomColor: 0x18181b,
    bottomHex: '#18181b',
    accentColor: 0xfbbf24,
    shoeColor: 0xf8fafc,
  },
  {
    id: 'emerald_courier',
    name: 'Giao Hàng Thành Phố',
    description: 'Đồng phục xanh ngọc mát mắt của đội ngũ shipper tốc hành.',
    price: 180000,
    topColor: 0x059669,
    topHex: '#059669',
    bottomColor: 0x1f2937,
    bottomHex: '#1f2937',
    accentColor: 0xfde047,
    shoeColor: 0x0f172a,
  },
  {
    id: 'navy_executive',
    name: 'Doanh Nhân Trung Tâm',
    description: 'Phong cách lịch lãm xanh navy tại khu tài chính cao ốc.',
    price: 450000,
    topColor: 0x1e3a8a,
    topHex: '#1e3a8a',
    bottomColor: 0x0f172a,
    bottomHex: '#0f172a',
    accentColor: 0xe2e8f0,
    shoeColor: 0x451a03,
  },
  {
    id: 'gold_vip',
    name: 'Hào Quang Đại Lộ',
    description: 'Set đồ vàng hổ phách đặc biệt dành cho chủ sở hữu bất động sản.',
    price: 800000,
    topColor: 0xd97706,
    topHex: '#d97706',
    bottomColor: 0x1e293b,
    bottomHex: '#1e293b',
    accentColor: 0xfef08a,
    shoeColor: 0xf8fafc,
  },
  {
    id: 'midnight_black',
    name: 'Đêm Đô Thị',
    description: 'Áo tối giản đen than kết hợp quần jean xanh chàm hiện đại.',
    price: 320000,
    topColor: 0x18181b,
    topHex: '#18181b',
    bottomColor: 0x2b4162,
    bottomHex: '#2b4162',
    accentColor: 0x94a3b8,
    shoeColor: 0xf1f5f9,
  },
];

export const PROPERTY_ASSETS: PropertyAssetDef[] = [
  {
    id: 'home_apartment',
    name: 'Căn Hộ Khu Dân Cư',
    type: 'apartment',
    description: 'Chỗ ở riêng ngay trung tâm khu dân cư bình yên.',
    price: 0,
    incomePerCycle: 0,
  },
  {
    id: 'coffee_kiosk',
    name: 'Quán Cà Phê Vỉa Hè',
    type: 'shop',
    description: 'Mang lại thu nhập thụ động 120.000₫ mỗi buổi.',
    price: 650000,
    incomePerCycle: 120000,
  },
  {
    id: 'downtown_studio',
    name: 'Văn Phòng Khu Cao Ốc',
    type: 'apartment',
    description: 'Tài sản giá trị cao tại đại lộ tài chính trung tâm.',
    price: 1500000,
    incomePerCycle: 250000,
  },
  {
    id: 'own_taxi',
    name: 'Chìa Khóa Taxi Comfort',
    type: 'vehicle',
    description: 'Triệu hồi ngay chiếc taxi cổ điển bất cứ lúc nào từ tủ đồ.',
    price: 550000,
    vehicleKind: 'taxi',
  },
  {
    id: 'own_motorbike',
    name: 'Chìa Khóa Honda Wave',
    type: 'vehicle',
    description: 'Xe máy linh hoạt luồn lách phố phường siêu nhanh.',
    price: 300000,
    vehicleKind: 'motorbike',
  },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'story_1_welcome',
    title: 'Bước Chân Đầu Tiên',
    type: 'story',
    description: 'Đi đến Công Viên Trung Tâm để gặp người liên hệ đầu tiên của bạn.',
    rewardCash: 350000,
    rewardXp: 150,
    waypoints: [{ x: 0, z: 15, label: 'Công Viên Trung Tâm', radius: 6 }],
  },
  {
    id: 'story_2_shopping',
    title: 'Hợp Đồng Thương Mại',
    type: 'story',
    description: 'Nhận hồ sơ tại Trung Tâm Thương Mại rồi giao tới Tháp Tài Chính.',
    rewardCash: 550000,
    rewardXp: 250,
    waypoints: [
      { x: 46, z: 0, label: 'Trung Tâm Thương Mại', radius: 6 },
      { x: 0, z: -42, label: 'Tháp Tài Chính', radius: 6.5 },
    ],
  },
  {
    id: 'delivery_1_coffee',
    title: 'Giao Hàng Tốc Hành',
    type: 'delivery',
    description: 'Lấy đơn tại 7-Eleven và giao nhanh tới Phố Ẩm Thực trước khi hết giờ.',
    rewardCash: 450000,
    rewardXp: 200,
    timeLimitSec: 95,
    waypoints: [
      { x: -45, z: 4, label: 'Lấy hàng tại 7-Eleven', radius: 5.5 },
      { x: 46, z: 46, label: 'Giao tới Phố Ẩm Thực', radius: 6 },
    ],
  },
  {
    id: 'race_1_downtown',
    title: 'Vòng Đua Đại Lộ',
    type: 'race',
    description: 'Lên xe và vượt qua 5 cổng kiểm tra xung quanh quảng trường trung tâm.',
    rewardCash: 800000,
    rewardXp: 350,
    timeLimitSec: 120,
    requireVehicle: true,
    waypoints: [
      { x: 30, z: 0, label: 'Cổng 1 — Đại Lộ Đông', radius: 7 },
      { x: 30, z: -60, label: 'Cổng 2 — Ngã Tư Đồn', radius: 7 },
      { x: -30, z: -60, label: 'Cổng 3 — Khu Bệnh Viện', radius: 7 },
      { x: -30, z: 30, label: 'Cổng 4 — Ngã Tư Tây', radius: 7 },
      { x: 0, z: 30, label: 'Đích — Quảng Trường Nam', radius: 8 },
    ],
  },
  {
    id: 'side_1_taxi',
    title: 'Chuyến Xe Bất Ngờ',
    type: 'side',
    description: 'Đón khách tại Phố Ẩm Thực và đưa đến Bệnh Viện Thành Phố an toàn.',
    rewardCash: 400000,
    rewardXp: 180,
    waypoints: [
      { x: 46, z: 46, label: 'Đón khách tại Phố Ẩm Thực', radius: 6 },
      { x: -45, z: -45, label: 'Trả khách tại Bệnh Viện', radius: 6.5 },
    ],
  },
  {
    id: 'explore_city',
    title: 'Khám Phá Thành Phố',
    type: 'explore',
    description: 'Ghé thăm 4 địa danh nổi bật: Cây Xăng, Bệnh Viện, Đồn Cảnh Sát và Công Viên.',
    rewardCash: 500000,
    rewardXp: 260,
    waypoints: [
      { x: -54, z: 46, label: 'Cây Xăng Trung Tâm', radius: 6.5 },
      { x: -45, z: -45, label: 'Bệnh Viện Thành Phố', radius: 6.5 },
      { x: 46, z: -46, label: 'Đồn Cảnh Sát', radius: 6.5 },
      { x: 0, z: 15, label: 'Công Viên Trung Tâm', radius: 6.5 },
    ],
  },
  {
    id: 'story_3_grand',
    title: 'Ông Trùm Đại Lộ',
    type: 'story',
    description: 'Bàn giao báo cáo cuối cùng tại Đồn Cảnh Sát để hoàn tất hành trình chính.',
    rewardCash: 1200000,
    rewardXp: 500,
    waypoints: [
      { x: 0, z: -42, label: 'Lấy báo cáo tại Tháp Tài Chính', radius: 6 },
      { x: 46, z: -46, label: 'Bàn giao tại Đồn Cảnh Sát', radius: 6.5 },
    ],
  },
];

export const NPC_PROFILES: NpcProfile[] = [
  {
    id: 'npc_minh',
    name: 'Anh Minh',
    role: 'Người dẫn đường',
    preset: 'bus_driver',
    dialogue: [
      'Chào mừng bạn tới thành phố! Mọi con đường đều mở rộng trước mắt.',
      'Nhấn F cạnh bất kỳ xe nào để lên lái, hoặc mở nhiệm vụ để kiếm tiền mua đồ.',
    ],
    missionId: 'story_1_welcome',
  },
  {
    id: 'npc_lan',
    name: 'Chị Lan',
    role: 'Quản lý cửa hàng',
    preset: 'co_ban_ve',
    dialogue: [
      'Cửa hàng lúc nào cũng tấp nập. Bạn giúp mình giao đơn tới Phố Ẩm Thực nhé?',
      'Hết máu thì ghé vào 7-Eleven hoặc Bệnh Viện là khỏe ngay thôi!',
    ],
    missionId: 'delivery_1_coffee',
  },
  {
    id: 'npc_tuan',
    name: 'Tuấn Tốc Độ',
    role: 'Tay đua đường phố',
    preset: 'passenger_student',
    dialogue: [
      'Đại lộ đêm nay đẹp lắm! Nếu có xe ngon thì thử sức Vòng Đua Đại Lộ xem sao.',
      'Coi chừng cảnh sát tuần tra nếu bạn phóng quá nhanh đấy nhé.',
    ],
    missionId: 'race_1_downtown',
  },
  {
    id: 'npc_ba_hoa',
    name: 'Cô Hoa',
    role: 'Chủ quán ẩm thực',
    preset: 'ba_chu_quan',
    dialogue: [
      'Bánh mì nóng giòn, trà đá mát lạnh đây cháu ơi!',
      'Thành phố đông vui nhộn nhịp suốt ngày đêm, đi dạo thoải mái nhé.',
    ],
    missionId: 'side_1_taxi',
  },
  {
    id: 'npc_chu_nam',
    name: 'Chú Năm',
    role: 'Cư dân địa phương',
    preset: 'passenger_elder',
    dialogue: [
      'Khu dân cư này yên bình lắm. Góc đường có cả cây xăng và trung tâm thương mại.',
      'Nếu muốn đổi trang phục mới thì ghé khu mua sắm hoặc mở Tủ Đồ bằng phím I.',
    ],
    missionId: 'explore_city',
  },
  {
    id: 'npc_an',
    name: 'An',
    role: 'Bạn đồng hành',
    preset: 'sister_an',
    dialogue: [
      'Hôm nay trời đẹp quá! Mình đi dạo công viên hay lái xe quanh đại lộ đây?',
    ],
  },
];

export function getDistrictAt(x: number, z: number): DistrictDef {
  let best = DISTRICTS[0];
  let bestDist = Infinity;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.centerX, z - d.centerZ);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}
