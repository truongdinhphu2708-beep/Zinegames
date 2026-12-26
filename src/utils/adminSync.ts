import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ALL_GENRES,
  ALL_PLATFORMS,
  BannerFitMode,
  BannerFocalPosition,
  CatalogGame,
  GAME_CATALOG,
  GameGenre,
  GamePlatform,
  GameUserReview,
} from '../data/gameCatalog';
import { SHOP_ITEMS } from '../data/initialData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminLogEntry,
  AvatarPresetId,
  SeasonTheme,
  ShopItemOverride,
  SitePortalConfig,
  SupportItemId,
  UserAccountStatus,
  UserRole,
} from '../types';
import {
  DEVELOPER_HANDLE,
  formatAtHandle,
  sanitizeHandleForFirestore,
  sanitizeMediaOrSafeUrl,
  sanitizeSafeUrl,
  sanitizeSlugId,
} from './handleUtils';

const SITE_CONFIG_CACHE_KEY = 'zine_site_config_cache_v1';
const CATALOG_CACHE_KEY = 'zine_catalog_cms_cache_v1';
const ADMIN_LOGS_CACHE_KEY = 'zine_admin_logs_cache_v1';

const FALLBACK_COVER = '/assets/backgrounds/vn_saigon_fireworks.jpg';
const FALLBACK_LOGO = '/assets/aistudio/CM_20261205_144053_0000_299418b0.png';

export const DEFAULT_SITE_CONFIG: SitePortalConfig = {
  siteName: 'Zì Nè Games',
  heroTitlePrefix: '',
  heroBannerUrl: '/assets/aistudio/hero_lotus_vn_crop.jpg',
  heroBannerOverlayOpacity: 62,
  heroBannerPosition: 'center',
  adBannerEnabled: true,
  adBannerTitle: 'Ưu đãi Tết 2026',
  adBannerSubtitle: 'Khám phá sự kiện lễ hội và nhận vật phẩm hỗ trợ miễn phí ngay trong game.',
  adBannerImageUrl: '/assets/backgrounds/vn_saigon_fireworks.jpg',
  adBannerCtaLabel: 'Xem ngay',
  adBannerTargetGameId: 'vac-ro-hung-sao',
  adBannerTargetUrl: '',
  adBannerAccentColor: '#E98B25',
  adBannerBadgeText: 'SỰ KIỆN NỔI BẬT',
  donateEnabled: true,
  donateAccountNumber: '0865893937',
  donateAccountName: 'NGUYEN NGOC SUONG',
  donateBankBin: '',
  donateBankName: '',
  donateMessage: 'Ủng hộ Zì Nè Games phát triển thêm nhiều tựa game Việt chất lượng!',
  promoTitle: 'Chọn game cho tôi',
  promoDesc: 'Gợi ý ngẫu nhiên một tựa game hay ngay lúc này',
  footerNote: '© 2026 Zì Nè Studio · @dsphu',
  defaultTheme: 'light',
  seasonTheme: 'none',
  logoUrl: FALLBACK_LOGO,
  featuredGameIds: [],
  hiddenGameIds: [],
  banhTrangName: SHOP_ITEMS.banhtrang.name,
  banhTrangPrice: SHOP_ITEMS.banhtrang.price,
  banhTrangDesc: SHOP_ITEMS.banhtrang.desc,
  truckName: SHOP_ITEMS.truck.name,
  truckPrice: SHOP_ITEMS.truck.price,
  truckDesc: SHOP_ITEMS.truck.desc,
};

export interface GlobalCatalogReview extends GameUserReview {
  id: string;
  gameId: string;
  ownerId: string;
}

function clampString(val: unknown, max: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, max) : fallback;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function clampRating(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  if (val <= 0) return 0;
  return Number(Math.max(1, Math.min(5, val)).toFixed(1));
}

function sanitizeBannerPosition(val: unknown, fallback: BannerFocalPosition = 'center'): BannerFocalPosition {
  return val === 'center' || val === 'top' || val === 'bottom' || val === 'left' || val === 'right'
    ? val
    : fallback;
}

function sanitizeBannerFit(val: unknown, fallback: BannerFitMode = 'cover'): BannerFitMode {
  return val === 'contain' ? 'contain' : val === 'cover' ? 'cover' : fallback;
}

function sanitizeHexColor(val: unknown, fallback = '#B80D0D'): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeSeasonTheme(val: unknown): SeasonTheme {
  return val === 'spring' || val === 'summer' || val === 'autumn' || val === 'winter'
    ? val
    : 'none';
}

function sanitizeStringList(val: unknown, maxItems: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((s) => s.trim().slice(0, 200))
    .slice(0, maxItems);
}

export function buildShopItemsMap(
  config: SitePortalConfig
): Record<SupportItemId, ShopItemOverride> {
  return {
    banhtrang: {
      ...SHOP_ITEMS.banhtrang,
      name: config.banhTrangName || SHOP_ITEMS.banhtrang.name,
      shortName: (config.banhTrangName || SHOP_ITEMS.banhtrang.shortName).slice(0, 26),
      price: config.banhTrangPrice,
      desc: config.banhTrangDesc || SHOP_ITEMS.banhtrang.desc,
    },
    truck: {
      ...SHOP_ITEMS.truck,
      name: config.truckName || SHOP_ITEMS.truck.name,
      shortName: (config.truckName || SHOP_ITEMS.truck.shortName).slice(0, 26),
      price: config.truckPrice,
      desc: config.truckDesc || SHOP_ITEMS.truck.desc,
    },
  };
}

export function loadCachedSiteConfig(): SitePortalConfig {
  if (typeof window === 'undefined') return DEFAULT_SITE_CONFIG;
  try {
    const raw = window.localStorage.getItem(SITE_CONFIG_CACHE_KEY);
    if (!raw) return DEFAULT_SITE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SitePortalConfig>;
    return normalizeSiteConfig(parsed);
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

function cacheSiteConfig(config: SitePortalConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_CONFIG_CACHE_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota errors
  }
}

export function normalizeSiteConfig(raw: Partial<SitePortalConfig> | Record<string, unknown>): SitePortalConfig {
  const heroPos =
    raw.heroBannerPosition === 'top' || raw.heroBannerPosition === 'bottom'
      ? raw.heroBannerPosition
      : 'center';
  const rawAccent = typeof raw.adBannerAccentColor === 'string' ? raw.adBannerAccentColor.trim() : '';
  const safeAdAccent = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : '#B80D0D';

  return {
    siteName: clampString(raw.siteName, 80, DEFAULT_SITE_CONFIG.siteName),
    heroTitlePrefix: typeof raw.heroTitlePrefix === 'string' ? raw.heroTitlePrefix.trim().slice(0, 120) : '',
    heroBannerUrl: sanitizeMediaOrSafeUrl(raw.heroBannerUrl as string | undefined, ''),
    heroBannerOverlayOpacity: clampInt(raw.heroBannerOverlayOpacity, 0, 90, 35),
    heroBannerPosition: heroPos,
    adBannerEnabled: typeof raw.adBannerEnabled === 'boolean' ? raw.adBannerEnabled : true,
    adBannerTitle:
      typeof raw.adBannerTitle === 'string'
        ? raw.adBannerTitle.trim().slice(0, 100)
        : DEFAULT_SITE_CONFIG.adBannerTitle,
    adBannerSubtitle:
      typeof raw.adBannerSubtitle === 'string'
        ? raw.adBannerSubtitle.trim().slice(0, 240)
        : DEFAULT_SITE_CONFIG.adBannerSubtitle,
    adBannerImageUrl: sanitizeMediaOrSafeUrl(
      raw.adBannerImageUrl as string | undefined,
      DEFAULT_SITE_CONFIG.adBannerImageUrl ?? ''
    ),
    adBannerCtaLabel:
      typeof raw.adBannerCtaLabel === 'string'
        ? raw.adBannerCtaLabel.trim().slice(0, 40)
        : DEFAULT_SITE_CONFIG.adBannerCtaLabel,
    adBannerTargetGameId:
      typeof raw.adBannerTargetGameId === 'string'
        ? raw.adBannerTargetGameId.trim().slice(0, 128)
        : DEFAULT_SITE_CONFIG.adBannerTargetGameId,
    adBannerTargetUrl: sanitizeSafeUrl(raw.adBannerTargetUrl as string | undefined, ''),
    adBannerAccentColor: safeAdAccent,
    adBannerBadgeText:
      typeof raw.adBannerBadgeText === 'string'
        ? raw.adBannerBadgeText.trim().slice(0, 30)
        : DEFAULT_SITE_CONFIG.adBannerBadgeText,
    donateEnabled: typeof raw.donateEnabled === 'boolean' ? raw.donateEnabled : true,
    donateAccountNumber: clampString(
      raw.donateAccountNumber,
      40,
      DEFAULT_SITE_CONFIG.donateAccountNumber ?? '0865893937'
    ),
    donateAccountName: clampString(
      raw.donateAccountName,
      80,
      DEFAULT_SITE_CONFIG.donateAccountName ?? 'NGUYEN NGOC SUONG'
    ),
    donateBankBin:
      typeof raw.donateBankBin === 'string' ? raw.donateBankBin.trim().slice(0, 20) : '',
    donateBankName:
      typeof raw.donateBankName === 'string' ? raw.donateBankName.trim().slice(0, 80) : '',
    donateMessage:
      typeof raw.donateMessage === 'string'
        ? raw.donateMessage.trim().slice(0, 240)
        : DEFAULT_SITE_CONFIG.donateMessage,
    promoTitle: clampString(raw.promoTitle, 80, DEFAULT_SITE_CONFIG.promoTitle),
    promoDesc: clampString(raw.promoDesc, 240, DEFAULT_SITE_CONFIG.promoDesc),
    footerNote:
      typeof raw.footerNote === 'string'
        ? raw.footerNote.trim().slice(0, 200)
        : DEFAULT_SITE_CONFIG.footerNote,
    defaultTheme: raw.defaultTheme === 'light' ? 'light' : 'dark',
    seasonTheme: sanitizeSeasonTheme(raw.seasonTheme),
    logoUrl: sanitizeMediaOrSafeUrl(raw.logoUrl as string | undefined, FALLBACK_LOGO),
    featuredGameIds: sanitizeStringList(raw.featuredGameIds, 12),
    hiddenGameIds: sanitizeStringList(raw.hiddenGameIds, 100),
    banhTrangName: clampString(raw.banhTrangName, 80, DEFAULT_SITE_CONFIG.banhTrangName),
    banhTrangPrice: clampInt(raw.banhTrangPrice, 0, 100000, DEFAULT_SITE_CONFIG.banhTrangPrice),
    banhTrangDesc: clampString(raw.banhTrangDesc, 260, DEFAULT_SITE_CONFIG.banhTrangDesc),
    truckName: clampString(raw.truckName, 80, DEFAULT_SITE_CONFIG.truckName),
    truckPrice: clampInt(raw.truckPrice, 0, 100000, DEFAULT_SITE_CONFIG.truckPrice),
    truckDesc: clampString(raw.truckDesc, 260, DEFAULT_SITE_CONFIG.truckDesc),
  };
}

export async function fetchSiteConfig(): Promise<SitePortalConfig> {
  const path = 'siteConfig/portal';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'portal'));
    if (!snap.exists()) {
      return loadCachedSiteConfig();
    }
    const normalized = normalizeSiteConfig(snap.data() as Record<string, unknown>);
    cacheSiteConfig(normalized);
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteConfig(
  config: SitePortalConfig,
  adminHandle = DEVELOPER_HANDLE
): Promise<SitePortalConfig> {
  const path = 'siteConfig/portal';
  const ref = doc(db, 'siteConfig', 'portal');
  const normalized = normalizeSiteConfig(config);
  const safeLogo = normalized.logoUrl
    ? sanitizeMediaOrSafeUrl(normalized.logoUrl, FALLBACK_LOGO)
    : '';
  const payload = {
    ...normalized,
    logoUrl: safeLogo,
    heroBannerUrl: sanitizeMediaOrSafeUrl(normalized.heroBannerUrl, ''),
    heroBannerOverlayOpacity: clampInt(normalized.heroBannerOverlayOpacity, 0, 90, 35),
    heroBannerPosition: normalized.heroBannerPosition ?? 'center',
    adBannerEnabled: normalized.adBannerEnabled !== false,
    adBannerTitle: (normalized.adBannerTitle ?? '').slice(0, 100),
    adBannerSubtitle: (normalized.adBannerSubtitle ?? '').slice(0, 240),
    adBannerImageUrl: sanitizeMediaOrSafeUrl(normalized.adBannerImageUrl, ''),
    adBannerCtaLabel: (normalized.adBannerCtaLabel ?? '').slice(0, 40),
    adBannerTargetGameId: (normalized.adBannerTargetGameId ?? '').slice(0, 128),
    adBannerTargetUrl: sanitizeSafeUrl(normalized.adBannerTargetUrl, ''),
    adBannerAccentColor: sanitizeHexColor(normalized.adBannerAccentColor, '#B80D0D'),
    adBannerBadgeText: (normalized.adBannerBadgeText ?? '').slice(0, 30),
    donateEnabled: normalized.donateEnabled !== false,
    donateAccountNumber: (normalized.donateAccountNumber ?? '0865893937').slice(0, 40),
    donateAccountName: (normalized.donateAccountName ?? 'NGUYEN NGOC SUONG').slice(0, 80),
    donateBankBin: (normalized.donateBankBin ?? '').slice(0, 20),
    donateBankName: (normalized.donateBankName ?? '').slice(0, 80),
    donateMessage: (normalized.donateMessage ?? '').slice(0, 240),
    seasonTheme: sanitizeSeasonTheme(normalized.seasonTheme),
    updatedBy: formatAtHandle(adminHandle),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
    cacheSiteConfig(normalized);
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function toSafeRemoteUrl(src: string, fallback: string): string {
  const clean = sanitizeSafeUrl(src, '');
  return clean || fallback;
}

function toSafeMediaOrRemoteUrl(src: string, fallback: string): string {
  const clean = sanitizeMediaOrSafeUrl(src, '');
  return clean || fallback;
}

function normalizeRemoteGameDoc(id: string, raw: Record<string, unknown>): CatalogGame {
  const defaultMatch = GAME_CATALOG.find((g) => g.id === id);
  const rawGenre = clampString(raw.genre, 40, defaultMatch?.genre ?? 'Arcade');
  const genre: GameGenre = ALL_GENRES.includes(rawGenre as GameGenre)
    ? (rawGenre as GameGenre)
    : defaultMatch?.genre ?? 'Arcade';

  const rawPlatforms = Array.isArray(raw.platforms)
    ? raw.platforms.filter((p): p is GamePlatform =>
        ALL_PLATFORMS.includes(p as GamePlatform)
      )
    : [];
  const platforms: GamePlatform[] =
    rawPlatforms.length > 0 ? rawPlatforms.slice(0, 5) : defaultMatch?.platforms ?? ['Web'];

  const playableRaw = typeof raw.playableId === 'string' ? raw.playableId : '';
  const playableId =
    playableRaw === 'starcatcher' || playableRaw === 'boat' || playableRaw === 'luckywheel'
      ? playableRaw
      : defaultMatch?.playableId;

  const reqOs = clampString(raw.reqOs, 120, '');
  const reqCpu = clampString(raw.reqCpu, 120, '');
  const reqRam = clampString(raw.reqRam, 80, '');
  const reqGpu = clampString(raw.reqGpu, 120, '');
  const reqStorage = clampString(raw.reqStorage, 80, '');
  const hasReqs = Boolean(reqOs || reqCpu || reqRam || reqGpu || reqStorage);

  const gallery = sanitizeStringList(raw.gallerySrcs, 10)
    .map((url) => sanitizeMediaOrSafeUrl(url, ''))
    .filter(Boolean);

  return {
    id,
    playableId,
    title: clampString(raw.title, 120, defaultMatch?.title ?? 'Trò chơi mới'),
    shortDescription: clampString(
      raw.shortDescription,
      300,
      defaultMatch?.shortDescription ?? 'Trải nghiệm giải trí đặc sắc trên Zì Nè.'
    ),
    fullDescription: clampString(
      raw.fullDescription,
      2500,
      defaultMatch?.fullDescription ?? 'Khám phá tựa game mới trên cổng giải trí Zì Nè.'
    ),
    genre,
    publisher: clampString(raw.publisher, 100, defaultMatch?.publisher ?? 'Zì Nè Studio'),
    releaseDate: clampString(raw.releaseDate, 20, defaultMatch?.releaseDate ?? '2026-12-08'),
    platforms,
    baseRating: clampRating(raw.baseRating, 0),
    baseReviewCount: 0,
    popularity: clampInt(raw.popularity, 0, 1000, defaultMatch?.popularity ?? 90),
    coverSrc: toSafeMediaOrRemoteUrl(
      String(raw.coverSrc ?? ''),
      defaultMatch?.coverSrc ?? FALLBACK_COVER
    ),
    iconSrc: toSafeMediaOrRemoteUrl(
      String(raw.iconSrc ?? ''),
      defaultMatch?.iconSrc ?? FALLBACK_LOGO
    ),
    trailerUrl: sanitizeSafeUrl(String(raw.trailerUrl ?? ''), '') || undefined,
    trailerPosterSrc: sanitizeMediaOrSafeUrl(String(raw.trailerPosterSrc ?? ''), '') || undefined,
    trailerAutoplayMuted:
      typeof raw.trailerAutoplayMuted === 'boolean' ? raw.trailerAutoplayMuted : true,
    trailerLoop: typeof raw.trailerLoop === 'boolean' ? raw.trailerLoop : true,
    bannerFit: sanitizeBannerFit(raw.bannerFit, defaultMatch?.bannerFit ?? 'cover'),
    bannerPosition: sanitizeBannerPosition(raw.bannerPosition, defaultMatch?.bannerPosition ?? 'center'),
    bannerOverlayOpacity: clampInt(raw.bannerOverlayOpacity, 0, 90, defaultMatch?.bannerOverlayOpacity ?? 25),
    bannerBadgeText: clampString(raw.bannerBadgeText, 40, defaultMatch?.bannerBadgeText ?? ''),
    bannerAccentColor: sanitizeHexColor(raw.bannerAccentColor, defaultMatch?.bannerAccentColor ?? '#B80D0D'),
    officialUrl: toSafeRemoteUrl(
      String(raw.officialUrl ?? ''),
      defaultMatch?.officialUrl ?? '/'
    ),
    officialStoreLabel: clampString(
      raw.officialStoreLabel,
      120,
      defaultMatch?.officialStoreLabel ?? 'Chỉ chơi trên Web'
    ),
    requirements: hasReqs
      ? {
          os: reqOs || 'Web / Mobile',
          cpu: reqCpu || 'Dual-core',
          ram: reqRam || '2 GB RAM',
          gpu: reqGpu || 'WebGL / 2D',
          storage: reqStorage || '50 MB',
        }
      : undefined,
    gallerySrcs: gallery.length > 0 ? gallery : defaultMatch?.gallerySrcs ?? [],
    defaultReviews: [],
    hidden: Boolean(raw.hidden),
    isCustom: !defaultMatch,
  };
}

export function mergeCatalogWithOverrides(
  overrides: CatalogGame[],
  hiddenGameIds: string[] = []
): CatalogGame[] {
  const overrideMap = new Map<string, CatalogGame>();
  overrides.forEach((g) => overrideMap.set(g.id, g));

  const mergedDefaults = GAME_CATALOG.map((base) => {
    const over = overrideMap.get(base.id);
    if (!over) {
      return {
        ...base,
        hidden: hiddenGameIds.includes(base.id),
      };
    }
    return {
      ...base,
      ...over,
      hidden: Boolean(over.hidden || hiddenGameIds.includes(base.id)),
      defaultReviews: base.defaultReviews,
    };
  });

  const baseIds = new Set(GAME_CATALOG.map((g) => g.id));
  const removedGameIds = new Set(['shipper-tet']);
  const customGames = overrides
    .filter((g) => !baseIds.has(g.id) && !removedGameIds.has(g.id))
    .map((g) => ({
      ...g,
      hidden: Boolean(g.hidden || hiddenGameIds.includes(g.id)),
      isCustom: true,
    }));

  return [...customGames, ...mergedDefaults];
}

export function loadCachedCatalogGames(): CatalogGame[] {
  if (typeof window === 'undefined') return GAME_CATALOG;
  try {
    const raw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return GAME_CATALOG;
    const parsed = JSON.parse(raw) as CatalogGame[];
    if (!Array.isArray(parsed)) return GAME_CATALOG;
    return mergeCatalogWithOverrides(parsed);
  } catch {
    return GAME_CATALOG;
  }
}

export async function fetchCatalogGamesFromFirestore(): Promise<CatalogGame[]> {
  const path = 'catalogGames';
  try {
    const q = query(collection(db, path), where('title', '>=', ''), limit(100));
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) =>
      normalizeRemoteGameDoc(d.id, d.data() as Record<string, unknown>)
    );
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(docs));
      } catch {
        // Ignore quota errors
      }
    }
    return docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCatalogGameToFirestore(
  game: CatalogGame,
  adminHandle = DEVELOPER_HANDLE
): Promise<CatalogGame> {
  const safeId = sanitizeSlugId(game.id);
  const path = `catalogGames/${safeId}`;
  const ref = doc(db, 'catalogGames', safeId);

  const defaultMatch = GAME_CATALOG.find((g) => g.id === safeId);
  const coverSrc = toSafeMediaOrRemoteUrl(game.coverSrc, defaultMatch?.coverSrc ?? FALLBACK_COVER);
  const iconSrc = toSafeMediaOrRemoteUrl(game.iconSrc, defaultMatch?.iconSrc ?? FALLBACK_LOGO);
  const finalCover = coverSrc.startsWith('data:') ? FALLBACK_COVER : coverSrc;
  const finalIcon = iconSrc.startsWith('data:') ? FALLBACK_LOGO : iconSrc;

  const platforms = (game.platforms.length > 0 ? game.platforms : ['Web']).slice(0, 5);
  const gallerySrcs = game.gallerySrcs
    .map((s) => sanitizeMediaOrSafeUrl(s, ''))
    .filter((s) => Boolean(s) && !s.startsWith('data:'))
    .slice(0, 10);

  const payload = {
    id: safeId,
    playableId: game.playableId ?? '',
    title: clampString(game.title, 120, 'Trò chơi mới'),
    shortDescription: clampString(game.shortDescription, 300, 'Mô tả ngắn gọn về trò chơi.'),
    fullDescription: clampString(game.fullDescription, 2500, 'Mô tả chi tiết về trò chơi.'),
    genre: clampString(game.genre, 40, 'Arcade'),
    publisher: clampString(game.publisher, 100, 'Zì Nè Studio'),
    releaseDate: clampString(game.releaseDate, 20, '2026-12-08'),
    platforms,
    baseRating: clampRating(game.baseRating, 0),
    baseReviewCount: 0,
    popularity: clampInt(game.popularity, 0, 1000, 90),
    coverSrc: finalCover,
    iconSrc: finalIcon,
    trailerUrl: sanitizeSafeUrl(game.trailerUrl, ''),
    trailerPosterSrc: sanitizeMediaOrSafeUrl(game.trailerPosterSrc, ''),
    trailerAutoplayMuted: game.trailerAutoplayMuted !== false,
    trailerLoop: game.trailerLoop !== false,
    bannerFit: sanitizeBannerFit(game.bannerFit, 'cover'),
    bannerPosition: sanitizeBannerPosition(game.bannerPosition, 'center'),
    bannerOverlayOpacity: clampInt(game.bannerOverlayOpacity, 0, 90, 25),
    bannerBadgeText: clampString(game.bannerBadgeText, 40, ''),
    bannerAccentColor: sanitizeHexColor(game.bannerAccentColor, '#B80D0D'),
    officialUrl: toSafeRemoteUrl(game.officialUrl, '/'),
    officialStoreLabel: clampString(game.officialStoreLabel, 120, 'Chỉ chơi trên Web'),
    reqOs: clampString(game.requirements?.os, 120, ''),
    reqCpu: clampString(game.requirements?.cpu, 120, ''),
    reqRam: clampString(game.requirements?.ram, 80, ''),
    reqGpu: clampString(game.requirements?.gpu, 120, ''),
    reqStorage: clampString(game.requirements?.storage, 80, ''),
    gallerySrcs,
    hidden: Boolean(game.hidden),
    updatedBy: formatAtHandle(adminHandle),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
    return {
      ...game,
      id: safeId,
      coverSrc: finalCover,
      iconSrc: finalIcon,
      gallerySrcs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCatalogGameFromFirestore(gameId: string): Promise<void> {
  const safeId = sanitizeSlugId(gameId);
  const path = `catalogGames/${safeId}`;
  try {
    await deleteDoc(doc(db, 'catalogGames', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchGlobalCatalogReviews(
  maxItems = 120
): Promise<GlobalCatalogReview[]> {
  const path = 'catalogReviews';
  try {
    const q = query(collection(db, path), where('gameId', '>=', ''), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          gameId: clampString(raw.gameId, 128, ''),
          ownerId: clampString(raw.ownerId, 128, ''),
          author: formatAtHandle(String(raw.author ?? '@nguoichoi')),
          rating: clampInt(raw.rating, 1, 5, 5),
          comment: clampString(raw.comment, 500, ''),
          createdAt: clampInt(raw.createdAtMs, 0, Number.MAX_SAFE_INTEGER, Date.now()),
        };
      })
      .filter((r) => Boolean(r.gameId && r.comment))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGlobalCatalogReview(
  user: User,
  gameId: string,
  authorHandle: string,
  rating: number,
  comment: string
): Promise<GlobalCatalogReview> {
  const safeGameId = sanitizeSlugId(gameId);
  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `catalogReviews/${reviewId}`;
  const nowMs = Date.now();
  const safeAuthor = sanitizeHandleForFirestore(authorHandle, user.email);
  const safeRating = clampInt(rating, 1, 5, 5);
  const safeComment = clampString(comment, 500, '');

  try {
    await setDoc(doc(db, 'catalogReviews', reviewId), {
      ownerId: user.uid,
      gameId: safeGameId,
      author: safeAuthor,
      rating: safeRating,
      comment: safeComment,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: reviewId,
      gameId: safeGameId,
      ownerId: user.uid,
      author: safeAuthor,
      rating: safeRating,
      comment: safeComment,
      createdAt: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGlobalCatalogReview(reviewId: string): Promise<void> {
  const safeId = reviewId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `catalogReviews/${safeId}`;
  try {
    await deleteDoc(doc(db, 'catalogReviews', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateLeaderboardEntryAdmin(
  uid: string,
  updates: {
    displayName: string;
    avatarPreset: AvatarPresetId;
    bestScore: number;
    maxCombo: number;
    gamesPlayed: number;
    totalStars: number;
    role?: UserRole;
    accountStatus?: UserAccountStatus;
  }
): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `leaderboard/${safeUid}`;
  const payload: Record<string, unknown> = {
    displayName: formatAtHandle(updates.displayName),
    avatarPreset: updates.avatarPreset,
    bestScore: clampInt(updates.bestScore, 0, 1000000, 0),
    maxCombo: clampInt(updates.maxCombo, 0, 10000, 0),
    gamesPlayed: clampInt(updates.gamesPlayed, 0, 100000, 0),
    totalStars: clampInt(updates.totalStars, 0, 10000000, 0),
    updatedAt: serverTimestamp(),
  };
  if (updates.role === 'admin' || updates.role === 'editor' || updates.role === 'member') {
    payload.role = updates.role;
  }
  if (updates.accountStatus === 'active' || updates.accountStatus === 'locked') {
    payload.accountStatus = updates.accountStatus;
  }
  try {
    await updateDoc(doc(db, 'leaderboard', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createLeaderboardEntryAdmin(input: {
  displayName: string;
  avatarPreset: AvatarPresetId;
  bestScore: number;
  maxCombo: number;
  gamesPlayed: number;
  totalStars: number;
  role: UserRole;
  accountStatus: UserAccountStatus;
}): Promise<string> {
  const uid = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `leaderboard/${uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      ownerId: uid,
      displayName: formatAtHandle(input.displayName),
      avatarPreset: input.avatarPreset,
      bestScore: clampInt(input.bestScore, 0, 1000000, 0),
      maxCombo: clampInt(input.maxCombo, 0, 10000, 0),
      gamesPlayed: clampInt(input.gamesPlayed, 0, 100000, 0),
      totalStars: clampInt(input.totalStars, 0, 10000000, 0),
      role: input.role,
      accountStatus: input.accountStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return uid;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteLeaderboardEntryAdmin(uid: string): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `leaderboard/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'leaderboard', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function loadCachedAdminLogs(): AdminLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ADMIN_LOGS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AdminLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedAdminLogs(logs: AdminLogEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_LOGS_CACHE_KEY, JSON.stringify(logs.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function logAdminActivity(entry: {
  actor: string;
  action: string;
  target: string;
  detail: string;
  severity?: 'info' | 'success' | 'warning' | 'error';
}): Promise<AdminLogEntry> {
  const nowMs = Date.now();
  const logId = `log_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanEntry: AdminLogEntry = {
    id: logId,
    actor: formatAtHandle(entry.actor).slice(0, 80),
    action: clampString(entry.action, 80, 'Cập nhật hệ thống'),
    target: clampString(entry.target, 120, 'Portal'),
    detail: clampString(entry.detail, 400, ''),
    severity: entry.severity ?? 'info',
    createdAtMs: nowMs,
  };

  const cached = loadCachedAdminLogs();
  saveCachedAdminLogs([cleanEntry, ...cached]);

  const path = `adminLogs/${logId}`;
  try {
    await setDoc(doc(db, 'adminLogs', logId), {
      actor: cleanEntry.actor,
      action: cleanEntry.action,
      target: cleanEntry.target,
      detail: cleanEntry.detail,
      severity: cleanEntry.severity,
      createdAtMs: cleanEntry.createdAtMs,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return cleanEntry;
}

export async function fetchAdminLogs(maxItems = 60): Promise<AdminLogEntry[]> {
  const path = 'adminLogs';
  try {
    const q = query(collection(db, path), where('createdAtMs', '>=', 0), limit(maxItems));
    const snap = await getDocs(q);
    const logs = snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const sev = raw.severity;
        const severity: AdminLogEntry['severity'] =
          sev === 'success' || sev === 'warning' || sev === 'error' ? sev : 'info';
        return {
          id: d.id,
          actor: clampString(raw.actor, 80, DEVELOPER_HANDLE),
          action: clampString(raw.action, 80, 'Thao tác quản trị'),
          target: clampString(raw.target, 120, 'Hệ thống'),
          detail: clampString(raw.detail, 400, ''),
          severity,
          createdAtMs: clampInt(raw.createdAtMs, 0, Number.MAX_SAFE_INTEGER, Date.now()),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    saveCachedAdminLogs(logs);
    return logs;
  } catch (error) {
    const cached = loadCachedAdminLogs();
    if (cached.length > 0) return cached;
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAdminLog(logId: string): Promise<void> {
  const safeId = logId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const cached = loadCachedAdminLogs().filter((item) => item.id !== safeId);
  saveCachedAdminLogs(cached);
  const path = `adminLogs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'adminLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SystemDiagnosticResult {
  firestoreLatencyMs: number;
  siteConfigOk: boolean;
  catalogCount: number;
  reviewsCount: number;
  leaderboardCount: number;
  logsCount: number;
  online: boolean;
  checkedAt: number;
}

export async function checkSystemHealth(): Promise<SystemDiagnosticResult> {
  const started = performance.now();
  const [siteSnap, gamesSnap, revSnap, lbSnap, logSnap] = await Promise.all([
    getDoc(doc(db, 'siteConfig', 'portal')).catch(() => null),
    getDocs(query(collection(db, 'catalogGames'), where('title', '>=', ''), limit(50))).catch(
      () => null
    ),
    getDocs(query(collection(db, 'catalogReviews'), where('gameId', '>=', ''), limit(120))).catch(
      () => null
    ),
    getDocs(query(collection(db, 'leaderboard'), where('bestScore', '>=', 0), limit(100))).catch(
      () => null
    ),
    getDocs(query(collection(db, 'adminLogs'), where('createdAtMs', '>=', 0), limit(60))).catch(
      () => null
    ),
  ]);
  const latency = Math.max(1, Math.round(performance.now() - started));
  return {
    firestoreLatencyMs: latency,
    siteConfigOk: Boolean(siteSnap),
    catalogCount: gamesSnap?.size ?? 0,
    reviewsCount: revSnap?.size ?? 0,
    leaderboardCount: lbSnap?.size ?? 0,
    logsCount: logSnap?.size ?? 0,
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    checkedAt: Date.now(),
  };
}

export interface MediaAssetItem {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'video' | 'audio';
  category: string;
}

export const REAL_MEDIA_LIBRARY: MediaAssetItem[] = [
  {
    id: 'media-logo',
    name: 'Logo Zì Nè Studio',
    url: '/assets/aistudio/CM_20261205_144053_0000_299418b0.png',
    type: 'image',
    category: 'Thương hiệu',
  },
  {
    id: 'media-landmark',
    name: 'Landmark 81 Sài Gòn Đêm',
    url: '/assets/aistudio/the-landmark-la-toa-nha-cao-nhat-viet-nam-va-ca-khu-vuc-dong-nam-a_66dced9a.jpg',
    type: 'image',
    category: 'Bối cảnh & Wallpaper',
  },
  {
    id: 'media-saigon',
    name: 'Pháo Hoa Đêm Sài Gòn',
    url: '/assets/backgrounds/vn_saigon_fireworks.jpg',
    type: 'image',
    category: 'Bối cảnh & Wallpaper',
  },
  {
    id: 'media-halong',
    name: 'Vịnh Hạ Long',
    url: '/assets/backgrounds/vn_halong_bay.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-hoian',
    name: 'Phố Cổ Hội An Hoa Đăng',
    url: '/assets/aistudio/hoi_an_76f65a48c5_1f3f6b85.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-hoankiem',
    name: 'Hồ Gươm Tháp Rùa',
    url: '/assets/aistudio/Hoan_Kiem_10082026_6a5d41b0.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-danang',
    name: 'Cầu Rồng Đà Nẵng',
    url: '/assets/backgrounds/vn_danang_dragon.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-hue',
    name: 'Kinh Thành Huế',
    url: '/assets/backgrounds/vn_hue_citadel.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-cairang',
    name: 'Chợ Nổi Cái Răng',
    url: '/assets/backgrounds/vn_cairang_market.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-mcc',
    name: 'Ruộng Bậc Thang Mù Cang Chải',
    url: '/assets/backgrounds/vn_mucangchai_rice.jpg',
    type: 'image',
    category: 'Bối cảnh Việt Nam',
  },
  {
    id: 'media-basket',
    name: 'Rổ Tre Hứng Sao',
    url: '/assets/basket_catcher.png',
    type: 'image',
    category: 'Vật phẩm Game',
  },
  {
    id: 'media-truck',
    name: 'Xe Tải Việt Nam',
    url: '/assets/aistudio/1796545297532_99871390.png',
    type: 'image',
    category: 'Vật phẩm Game',
  },
  {
    id: 'media-banhtrang',
    name: 'Bánh Tráng Trộn',
    url: '/assets/aistudio/1796547871136_ea0e6d27.png',
    type: 'image',
    category: 'Vật phẩm Game',
  },
  {
    id: 'media-boat-icon',
    name: 'Icon Thuyền Xuyên Việt',
    url: '/assets/aistudio/1796554834911_7e91f859.png',
    type: 'image',
    category: 'Vật phẩm Game',
  },
  {
    id: 'media-trailer-mp4',
    name: 'Video Trailer Giới Thiệu Zì Nè',
    url: '/assets/aistudio/2026_12_06_07_22_12_97117efb.mp4',
    type: 'video',
    category: 'Trailer Video',
  },
  {
    id: 'media-audio-mii',
    name: 'Nhạc Nền Xe Buýt Tết (Mii Channel)',
    url: '/assets/aistudio/mii-channel-music_5342c505.mp3',
    type: 'audio',
    category: 'Âm thanh Game',
  },
  {
    id: 'media-audio-fireworks',
    name: 'Hiệu Ứng Bắn Pháo Hoa',
    url: '/assets/aistudio/fireworks-10-shoot_345b776c.mp3',
    type: 'audio',
    category: 'Âm thanh Game',
  },
  {
    id: 'media-audio-banhbao',
    name: 'Tiếng Rao Bánh Bao Đêm',
    url: '/assets/aistudio/banh-bao-banh-bao-day_dc8744ef.mp3',
    type: 'audio',
    category: 'Âm thanh Game',
  },
  {
    id: 'media-audio-siren',
    name: 'Còi Cảnh Sát Thoát Hiểm',
    url: '/assets/aistudio/police-sirenss_fe4e92f2.mp3',
    type: 'audio',
    category: 'Âm thanh Game',
  },
];

