import bannerRiverboatHero from '../assets/images/banner_riverboat_hero_1796729796867.jpg';
import bannerStarcatcherHero from '../assets/images/banner_starcatcher_hero_1796729795954.jpg';
import { PortalGameId } from '../types';

export type GamePlatform = 'Android' | 'iOS' | 'PC' | 'Console' | 'Web';

export type GameGenre =
  | 'Arcade'
  | 'Đua tốc độ'
  | 'Mô phỏng'
  | 'Phiêu lưu'
  | 'Hành động'
  | 'Chiến thuật'
  | 'Nhập vai';

export type GameSortOption = 'popular' | 'rating' | 'releaseDate';

export type BannerFocalPosition = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type BannerFitMode = 'cover' | 'contain';

export interface GameSystemRequirements {
  os: string;
  cpu: string;
  ram: string;
  gpu: string;
  storage: string;
}

export interface GameUserReview {
  id: string;
  gameId?: string;
  ownerId?: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface CatalogGame {
  id: string;
  playableId?: PortalGameId;
  title: string;
  shortDescription: string;
  fullDescription: string;
  genre: GameGenre;
  publisher: string;
  releaseDate: string; // YYYY-MM-DD
  platforms: GamePlatform[];
  baseRating: number;
  baseReviewCount: number;
  popularity: number;
  coverSrc: string;
  iconSrc: string;
  trailerUrl?: string;
  trailerPosterSrc?: string;
  trailerAutoplayMuted?: boolean;
  trailerLoop?: boolean;
  bannerFit?: BannerFitMode;
  bannerPosition?: BannerFocalPosition;
  bannerOverlayOpacity?: number;
  bannerBadgeText?: string;
  bannerAccentColor?: string;
  officialUrl: string;
  officialStoreLabel: string;
  requirements?: GameSystemRequirements;
  gallerySrcs: string[];
  defaultReviews: GameUserReview[];
  hidden?: boolean;
  isCustom?: boolean;
}

export const ALL_PLATFORMS: GamePlatform[] = ['Android', 'iOS', 'PC', 'Console', 'Web'];

export const ALL_GENRES: GameGenre[] = [
  'Arcade',
  'Đua tốc độ',
  'Mô phỏng',
  'Phiêu lưu',
  'Hành động',
  'Chiến thuật',
  'Nhập vai',
];

const ZINE_LOGO_SRC = '/assets/aistudio/CM_20261205_144053_0000_299418b0.png';
const BOAT_ICON_SRC = '/assets/aistudio/1796554834911_7e91f859.png';

export const GAME_CATALOG: CatalogGame[] = [
  {
    id: 'vac-ro-hung-sao',
    playableId: 'starcatcher',
    title: 'Hứng Tết Việt',
    shortDescription:
      'Điều khiển rổ tre 3D hứng lì xì, bánh tráng và sao đêm qua 14 bối cảnh lễ hội Việt Nam.',
    fullDescription:
      'Hứng Tết Việt đưa người chơi đi qua 14 khung cảnh di sản từ Vịnh Hạ Long, Phố cổ Hội An đến đêm hội Sài Gòn rực rỡ. Phối hợp phản xạ nhanh, kích hoạt vật phẩm hỗ trợ như Xe tải Việt Nam hay Bánh tráng giòn để giữ chuỗi combo và tranh top bảng xếp hạng toàn cầu.',
    genre: 'Arcade',
    publisher: 'DSPHU Studio',
    releaseDate: '2026-12-01',
    platforms: ['Web'],
    baseRating: 0,
    baseReviewCount: 0,
    popularity: 99,
    coverSrc: bannerStarcatcherHero,
    iconSrc: ZINE_LOGO_SRC,
    trailerUrl: '/assets/aistudio/2026_12_06_07_22_12_97117efb.mp4',
    trailerPosterSrc: bannerStarcatcherHero,
    trailerAutoplayMuted: false,
    trailerLoop: true,
    bannerFit: 'cover',
    bannerPosition: 'center',
    bannerOverlayOpacity: 35,
    bannerBadgeText: 'Chơi trực tiếp',
    bannerAccentColor: '#8952E8',
    officialUrl: '/',
    officialStoreLabel: 'Chỉ chơi trên Web',
    requirements: {
      os: 'Trình duyệt Web (Chrome, Safari, Edge)',
      cpu: 'Dual-core 1.8 GHz trở lên',
      ram: '2 GB RAM',
      gpu: 'Hỗ trợ Canvas 2D / WebGL',
      storage: 'Chơi trực tiếp trên Web',
    },
    gallerySrcs: [
      '/assets/backgrounds/vn_halong_bay.jpg',
      '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
      '/assets/backgrounds/vn_saigon_fireworks.jpg',
    ],
    defaultReviews: [],
  },
  {
    id: 'duathuyen-vuotsong',
    playableId: 'boat',
    title: 'Thuyền Xuyên Việt',
    shortDescription:
      'Lái thuyền trên đường cao tốc sông nước Việt Nam: đi vòng tròn 360°, đánh lái trái phải và vượt làn xe thủy.',
    fullDescription:
      'Hóa thân thành người lái thuyền vượt qua các tuyến cao tốc sông nước nổi tiếng từ Chợ nổi Cái Răng, Cầu Rồng Đà Nẵng đến Sông Hương xứ Huế. Lái tự do xoay vòng tròn 360°, đánh lái trái phải luồn lách giữa các làn thuyền và ghe hàng trên cao tốc sông, chinh phục 3 mức độ Dễ, Trung Bình, Khó.',
    genre: 'Đua tốc độ',
    publisher: 'DSPHU Studio',
    releaseDate: '2026-12-05',
    platforms: ['Web'],
    baseRating: 0,
    baseReviewCount: 0,
    popularity: 97,
    coverSrc: bannerRiverboatHero,
    iconSrc: BOAT_ICON_SRC,
    trailerPosterSrc: bannerRiverboatHero,
    trailerAutoplayMuted: false,
    trailerLoop: true,
    bannerFit: 'cover',
    bannerPosition: 'center',
    bannerOverlayOpacity: 35,
    bannerBadgeText: 'Đua thuyền 360°',
    bannerAccentColor: '#8952E8',
    officialUrl: '/',
    officialStoreLabel: 'Chỉ chơi trên Web',
    requirements: {
      os: 'Trình duyệt Web trên Máy tính & Điện thoại',
      cpu: 'Dual-core 1.8 GHz trở lên',
      ram: '2 GB RAM',
      gpu: 'WebGL / Canvas tăng tốc phần cứng',
      storage: 'Chơi trực tiếp trên Web',
    },
    gallerySrcs: [
      '/assets/backgrounds/vn_cairang_market.jpg',
      '/assets/backgrounds/vn_danang_dragon.jpg',
      '/assets/backgrounds/vn_hue_citadel.jpg',
    ],
    defaultReviews: [],
  },
  {
    id: 'vong-quay-li-xi',
    playableId: 'luckywheel',
    title: 'Vòng Quay Lì Xì',
    shortDescription:
      'Quay lì xì may mắn phong cách Việt Nam với Bánh chưng, Hoa mai, Trống đồng và phần thưởng Xu thật.',
    fullDescription:
      'Mini-game giải trí nhanh gọn mang đậm sắc Tết Việt Nam. Mỗi ngày nhận 1 lượt quay miễn phí để trúng Xu vàng, lì xì lớn và tích luỹ mở khoá các tựa game trong Zì Nè Game Hub.',
    genre: 'Arcade',
    publisher: 'DSPHU Studio',
    releaseDate: '2026-12-26',
    platforms: ['Web'],
    baseRating: 0,
    baseReviewCount: 0,
    popularity: 95,
    coverSrc: '/assets/backgrounds/vn_saigon_fireworks.jpg',
    iconSrc: ZINE_LOGO_SRC,
    bannerFit: 'cover',
    bannerPosition: 'center',
    bannerOverlayOpacity: 35,
    bannerBadgeText: 'Chơi nhanh',
    bannerAccentColor: '#0B63F6',
    officialUrl: '/',
    officialStoreLabel: 'Chỉ chơi trên Web',
    requirements: {
      os: 'Trình duyệt Web trên Máy tính & Điện thoại',
      cpu: 'Mọi thiết bị',
      ram: '1 GB RAM',
      gpu: 'Canvas 2D / SVG nhẹ',
      storage: 'Chơi trực tiếp trên Web',
    },
    gallerySrcs: [
      '/assets/backgrounds/vn_saigon_fireworks.jpg',
      '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
    ],
    defaultReviews: [],
  },
];
