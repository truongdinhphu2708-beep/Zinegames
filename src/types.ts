export type AppSection = 'home' | 'settings' | 'admin' | 'plus' | 'dsphu' | 'hub' | 'news';

export type PortalGameId = 'starcatcher' | 'boat' | 'luckywheel';
export type PortalTab =
  | 'discover'
  | 'library'
  | 'favorites'
  | 'leaderboard'
  | 'community'
  | 'offers'
  | 'profile'
  | 'top';

export type LanguageCode = 'vi' | 'en';
export type HubCategory = 'Tất cả' | 'Simulator' | 'Horror' | 'Giải trí' | 'Chơi nhanh';
export type ProfileThemeId = 'blue' | 'slate' | 'midnight' | 'emerald';

export type GameDifficulty = 'easy' | 'normal' | 'turbo';

export type AvatarPresetId = 'crimson' | 'amber' | 'emerald' | 'indigo' | 'slate';

export type SupportItemId = 'truck' | 'banhtrang';

export type OnboardingUserGroup =
  | 'casual_gamer'
  | 'tet_lover'
  | 'speedrunner'
  | 'explorer'
  | 'creator';

export interface OnboardingPreferences {
  completed: boolean;
  skipped?: boolean;
  completedAtMs?: number;
  referralSources: string[];
  purposes: string[];
  interestedFeatures: string[];
  preferredTheme: 'light' | 'dark';
  userGroup: OnboardingUserGroup;
}

export interface PlayerProfile {
  name: string;
  fullName?: string;
  avatarPreset: AvatarPresetId;
  avatarImage?: string;
  nameChangedAt?: number;
  equippedGift?: RedeemedGiftRecord;
  vietnamVerified?: boolean;
  vietnamVerifiedAtMs?: number;
}

export interface GameSettings {
  theme: 'light' | 'dark';
  soundEffects: boolean;
  bgmEnabled: boolean;
}

export interface GameScoreEntry {
  id: string;
  difficulty: GameDifficulty;
  score: number;
  starsCaught: number;
  maxCombo: number;
  durationSec: number;
  playedAt: number;
}

export interface PlayHistoryItem {
  gameId: string;
  title: string;
  playedAtMs: number;
  score?: number;
}

export const TERMS_VERSION = '2026-12-26';

export interface WheelSpinHistoryItem {
  id: string;
  label: string;
  coinsWon: number;
  coinsSpent: number;
  envelopeId: string;
  timestampMs: number;
  tier: 'common' | 'uncommon' | 'rare' | 'jackpot';
}

export interface WheelCollectionEnvelope {
  id: string;
  nameVi: string;
  nameEn: string;
  meaningVi: string;
  meaningEn: string;
  rarity: 'common' | 'rare' | 'legendary';
  primaryHex: string;
  accentHex: string;
  symbol: string;
}

export interface WheelBadgeDef {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold';
}

export interface WheelTitleDef {
  id: string;
  labelVi: string;
  labelEn: string;
  unlockConditionVi: string;
  unlockConditionEn: string;
  badgeRequiredId?: string;
}

export interface WheelMissionDef {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  rewardCoins: number;
  rewardBadgeId?: string;
  target: number;
  kind: 'daily_login' | 'total_spins' | 'daily_spins' | 'envelopes_collected' | 'big_wins';
}

export interface WheelPlayerStats {
  totalSpins: number;
  weeklyCoins: number;
  weekKey: string;
  questsCompleted: number;
  bigWins: number;
  unlockedEnvelopes: string[];
  unlockedBadges: string[];
  claimedWheelMissions: string[];
  equippedTitle: string;
  dailySpinDay: string;
  dailySpinCount: number;
  history: WheelSpinHistoryItem[];
}

export interface WheelLeaderboardEntry {
  uid: string;
  displayName: string;
  avatarPreset: AvatarPresetId;
  weekKey: string;
  weeklyCoins: number;
  questsCompleted: number;
  totalSpins: number;
  equippedTitle: string;
  isPlus: boolean;
}

export type SecurityEventType = 'spam_code' | 'spam_account' | 'spam_spin';

export interface SecurityEventRecord {
  id: string;
  ownerId: string;
  displayName: string;
  eventType: SecurityEventType;
  severity: 'low' | 'medium' | 'high';
  detail: string;
  status: 'open' | 'resolved';
  createdAtMs: number;
}

export interface MinigameAppState {
  installed: boolean;
  profile: PlayerProfile;
  settings: GameSettings;
  coins: number;
  truckItems: number;
  banhTrangItems: number;
  bestScore: number;
  gamesPlayed: number;
  totalStars: number;
  scores: GameScoreEntry[];
  onboarding?: OnboardingPreferences;
  unlockedGames?: string[];
  loginStreak?: number;
  lastCheckInDay?: string;
  claimedMissions?: string[];
  language?: LanguageCode;
  profileTheme?: ProfileThemeId;
  luckyFreeSpinDay?: string;
  favoriteGames?: string[];
  playHistory?: PlayHistoryItem[];
  trialPlusExpiresAtMs?: number;
  termsAcceptedVersion?: string;
  termsAcceptedAtMs?: number;
  wheelStats?: WheelPlayerStats;
}

export type UserRole = 'admin' | 'editor' | 'member';
export type UserAccountStatus = 'active' | 'locked';

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  avatarPreset: AvatarPresetId;
  bestScore: number;
  maxCombo: number;
  gamesPlayed: number;
  totalStars: number;
  role?: UserRole;
  accountStatus?: UserAccountStatus;
}

export interface AdminLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  createdAtMs: number;
}

export interface ShopItemOverride {
  id: SupportItemId;
  name: string;
  shortName: string;
  price: number;
  durationSec: number;
  desc: string;
}

export interface SitePortalConfig {
  siteName: string;
  heroTitlePrefix: string;
  heroBannerUrl?: string;
  heroBannerOverlayOpacity?: number;
  heroBannerPosition?: 'center' | 'top' | 'bottom';
  adBannerEnabled?: boolean;
  adBannerTitle?: string;
  adBannerSubtitle?: string;
  adBannerImageUrl?: string;
  adBannerCtaLabel?: string;
  adBannerTargetGameId?: string;
  adBannerTargetUrl?: string;
  adBannerAccentColor?: string;
  adBannerBadgeText?: string;
  donateEnabled?: boolean;
  donateAccountNumber?: string;
  donateAccountName?: string;
  donateBankBin?: string;
  donateBankName?: string;
  donateMessage?: string;
  promoTitle: string;
  promoDesc: string;
  footerNote: string;
  defaultTheme: 'light' | 'dark';
  seasonTheme?: SeasonTheme;
  logoUrl: string;
  featuredGameIds: string[];
  hiddenGameIds: string[];
  banhTrangName: string;
  banhTrangPrice: number;
  banhTrangDesc: string;
  truckName: string;
  truckPrice: number;
  truckDesc: string;
}

export type SeasonTheme = 'none' | 'spring' | 'summer' | 'autumn' | 'winter';

export interface GameStats {
  gameId: string;
  views: number;
  likes: number;
  plays: number;
  updatedAtMs?: number;
}

export interface CustomMediaAsset {
  id: string;
  name: string;
  category: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdBy: string;
  createdAtMs: number;
}

export const WEB_VERSION = 'ZN.VN01';

export type PromoCodeType = 'gift' | 'reward';
export type GiftDisplayStyle = 'badge' | 'frame' | 'ribbon';

export interface PromoCodeRecord {
  code: string;
  type: PromoCodeType;
  title: string;
  description: string;
  active: boolean;
  showOnHome: boolean;
  expiresAtMs: number;
  maxUsesTotal: number;
  maxUsesPerUser: number;
  usedCount: number;
  rewardCoins: number;
  rewardTruck: number;
  rewardBanhTrang: number;
  giftName: string;
  giftImage: string;
  giftIcon: string;
  giftStyle: GiftDisplayStyle;
  updatedBy: string;
}

export interface RedeemedGiftRecord {
  code: string;
  type: PromoCodeType;
  title: string;
  count: number;
  rewardCoins: number;
  rewardTruck: number;
  rewardBanhTrang: number;
  giftName: string;
  giftImage: string;
  giftIcon: string;
  giftStyle: GiftDisplayStyle;
  lastRedeemedAtMs: number;
}

export interface EncyclopediaConfig {
  mastheadSubtitle: string;
  keywordsLine: string;
  leadParagraph1: string;
  leadParagraph2: string;
  craftHeading: string;
  craftBody: string;
  techHeading: string;
  techBody: string;
  infoboxTitle: string;
  infoboxSubtitle: string;
  infoboxCaption: string;
  founder: string;
  platform: string;
  themes: string;
  channelLabel: string;
  channelUrl: string;
  contactEmail: string;
  ref1: string;
  ref2Label: string;
  ref3Label: string;
}

export type BulletinCategory = 'news' | 'event' | 'update' | 'plus_preview';

export interface BulletinPost {
  id: string;
  title: string;
  body: string;
  category: BulletinCategory;
  pinned: boolean;
  mediaUrl: string;
  linkUrl?: string;
  linkLabel?: string;
  createdBy: string;
  createdAtMs: number;
}

export type PlusPreviewKind = 'feature' | 'video' | 'live';

export interface PlusPreviewItem {
  id: string;
  title: string;
  summary: string;
  kind: PlusPreviewKind;
  mediaUrl: string;
  createdBy: string;
  createdAtMs: number;
}

export interface MemberBadge {
  ownerId: string;
  displayName: string;
  blackTick: boolean;
  plusActive: boolean;
  plusExpiresAtMs: number;
  featuredOnHome: boolean;
  updatedBy: string;
}

export type PlusRequestStatus = 'pending' | 'approved' | 'rejected';

export interface PlusRequest {
  id: string;
  ownerId: string;
  displayName: string;
  plan: 'plus_3m';
  amountVnd: number;
  contactNote: string;
  status: PlusRequestStatus;
  adminNote: string;
  createdAtMs: number;
}

export interface DailyCheckInReward {
  day: number;
  coins: number;
  labelVi: string;
  labelEn: string;
  voucherCodeHint?: string;
  bonusItem?: 'truck' | 'banhtrang';
}

export interface MissionDefinition {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  rewardCoins: number;
  target: number;
  kind: 'games_played' | 'best_score' | 'total_stars' | 'login_streak' | 'favorites' | 'signed_in' | 'lucky_spin';
}

export interface CommunityPost {
  id: string;
  ownerId: string;
  authorName: string;
  authorHandle: string;
  authorPhotoUrl: string;
  content: string;
  imageDataUrl: string;
  likesCount: number;
  createdAtMs: number;
}
