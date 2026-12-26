import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AvatarPresetId,
  BulletinCategory,
  BulletinPost,
  DailyCheckInReward,
  MemberBadge,
  MinigameAppState,
  MissionDefinition,
  PlusPreviewItem,
  PlusPreviewKind,
  PlusRequest,
  PlusRequestStatus,
  PortalGameId,
  SecurityEventRecord,
  SecurityEventType,
  WheelBadgeDef,
  WheelCollectionEnvelope,
  WheelLeaderboardEntry,
  WheelMissionDef,
  WheelPlayerStats,
  WheelTitleDef,
} from '../types';
import { DEVELOPER_HANDLE, formatAtHandle, sanitizeMediaOrSafeUrl, sanitizeSafeUrl } from '../utils/handleUtils';

export const GAME_UNLOCK_COST_COINS = 10_000;
export const DEFAULT_FREE_GAME_ID: PortalGameId = 'starcatcher';
export const PLUS_PRICE_VND = 5000;
export const PLUS_DURATION_MS = 90 * 24 * 60 * 60 * 1000; // 3 months
export const TRIAL_PLUS_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 1 month free trial for new accounts

export const DAILY_CHECK_IN_REWARDS: DailyCheckInReward[] = [
  { day: 1, coins: 150, labelVi: '+150 Xu', labelEn: '+150 Coins' },
  { day: 2, coins: 200, labelVi: '+200 Xu', labelEn: '+200 Coins' },
  { day: 3, coins: 300, labelVi: '+300 Xu + Bánh tráng', labelEn: '+300 Coins + Snack', bonusItem: 'banhtrang' },
  { day: 4, coins: 400, labelVi: '+400 Xu', labelEn: '+400 Coins' },
  { day: 5, coins: 500, labelVi: '+500 Xu + Xe tải VN', labelEn: '+500 Coins + VN Truck', bonusItem: 'truck' },
  { day: 6, coins: 750, labelVi: '+750 Xu', labelEn: '+750 Coins' },
  {
    day: 7,
    coins: 1500,
    labelVi: '+1.500 Xu + Voucher',
    labelEn: '+1,500 Coins + Voucher',
    voucherCodeHint: 'Mở kho Voucher trên trang chủ',
  },
];

export const MISSION_DEFINITIONS: MissionDefinition[] = [
  {
    id: 'm_sign_in',
    titleVi: 'Kết nối tài khoản Google',
    titleEn: 'Connect Google Account',
    descVi: 'Đồng bộ ví Xu, huy hiệu và tiến độ chơi game.',
    descEn: 'Sync your coins, badges, and progress across devices.',
    rewardCoins: 500,
    target: 1,
    kind: 'signed_in',
  },
  {
    id: 'm_first_game',
    titleVi: 'Chơi 1 ván bất kỳ',
    titleEn: 'Play 1 Game Match',
    descVi: 'Khởi động và hoàn thành ít nhất 1 lượt chơi.',
    descEn: 'Finish at least 1 run in any game.',
    rewardCoins: 300,
    target: 1,
    kind: 'games_played',
  },
  {
    id: 'm_play_5',
    titleVi: 'Cày game chăm chỉ (5 ván)',
    titleEn: 'Play 5 Matches',
    descVi: 'Hoàn thành tổng cộng 5 lượt chơi để nhận thưởng lớn.',
    descEn: 'Complete 5 total matches to earn bonus coins.',
    rewardCoins: 1000,
    target: 5,
    kind: 'games_played',
  },
  {
    id: 'm_score_500',
    titleVi: 'Đạt kỷ lục 500 điểm',
    titleEn: 'Reach 500 Best Score',
    descVi: 'Chinh phục mốc 500 điểm ở Hứng Tết hoặc Thuyền Xuyên Việt.',
    descEn: 'Hit a personal best score of 500 points.',
    rewardCoins: 800,
    target: 500,
    kind: 'best_score',
  },
  {
    id: 'm_stars_50',
    titleVi: 'Thu thập 50 vật phẩm / sao',
    titleEn: 'Collect 50 Items / Stars',
    descVi: 'Hứng lì xì, bánh tráng hoặc vượt mốc sông nước.',
    descEn: 'Collect 50 stars or festival items in total.',
    rewardCoins: 1200,
    target: 50,
    kind: 'total_stars',
  },
  {
    id: 'm_streak_3',
    titleVi: 'Điểm danh 3 ngày liên tiếp',
    titleEn: '3-Day Login Streak',
    descVi: 'Quay lại điểm danh đủ chuỗi 3 ngày.',
    descEn: 'Maintain a 3-day check-in streak.',
    rewardCoins: 600,
    target: 3,
    kind: 'login_streak',
  },
  {
    id: 'm_streak_7',
    titleVi: 'Chiến thần 7 ngày',
    titleEn: '7-Day Streak Master',
    descVi: 'Hoàn tất đủ chuỗi 7 ngày đăng nhập nhận quà.',
    descEn: 'Complete a full 7-day daily check-in streak.',
    rewardCoins: 2500,
    target: 7,
    kind: 'login_streak',
  },
  {
    id: 'm_fav_1',
    titleVi: 'Thả tim 1 tựa game',
    titleEn: 'Favorite 1 Game',
    descVi: 'Thêm ít nhất 1 trò chơi vào thư viện yêu thích.',
    descEn: 'Add at least 1 game to your favorites.',
    rewardCoins: 250,
    target: 1,
    kind: 'favorites',
  },
  {
    id: 'm_lucky_spin',
    titleVi: 'Quay Vòng Quay Lì Xì',
    titleEn: 'Spin the Lucky Wheel',
    descVi: 'Thử vận may tại mini-game Vòng Quay Lì Xì hôm nay.',
    descEn: 'Spin the Vietnamese Lucky Envelope Wheel once.',
    rewardCoins: 350,
    target: 1,
    kind: 'lucky_spin',
  },
];

export function getTodayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(now = new Date()): string {
  const dt = new Date(now);
  dt.setDate(dt.getDate() - 1);
  return getTodayKey(dt);
}

export function computePlayerLevel(gamesPlayed: number, totalStars: number, bestScore: number) {
  const xp = Math.max(0, gamesPlayed * 120 + totalStars * 15 + Math.floor(bestScore * 0.5));
  const level = Math.max(1, Math.floor(xp / 500) + 1);
  const currentLevelXp = xp % 500;
  const nextLevelXp = 500;
  const progressPct = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));
  return { xp, level, currentLevelXp, nextLevelXp, progressPct };
}

export function isGameUnlocked(
  playableId: PortalGameId | undefined,
  unlockedGames: string[] | undefined,
  isAdmin: boolean
): boolean {
  if (!playableId) return true;
  if (isAdmin) return true;
  if (playableId === DEFAULT_FREE_GAME_ID) return true;
  return Array.isArray(unlockedGames) && unlockedGames.includes(playableId);
}

export function isBadgePlusActive(badge: MemberBadge | null | undefined, nowMs = Date.now()): boolean {
  if (!badge || !badge.plusActive) return false;
  if (badge.plusExpiresAtMs === 0) return true;
  return badge.plusExpiresAtMs > nowMs;
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================================
// BULLETINS (Public Admin Announcements on Home Page)
// ============================================================================
export async function fetchBulletins(maxItems = 20): Promise<BulletinPost[]> {
  try {
    const q = query(
      collection(db, 'bulletins'),
      orderBy('createdAtMs', 'desc'),
      limit(Math.max(1, Math.min(50, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const cat = raw.category;
        const category: BulletinCategory =
          cat === 'event' || cat === 'update' || cat === 'plus_preview' ? cat : 'news';
        return {
          id: typeof raw.id === 'string' ? raw.id : d.id,
          title: typeof raw.title === 'string' ? raw.title : '',
          body: typeof raw.body === 'string' ? raw.body : '',
          category,
          pinned: Boolean(raw.pinned),
          mediaUrl: sanitizeMediaOrSafeUrl(raw.mediaUrl as string | undefined, ''),
          linkUrl: sanitizeSafeUrl(raw.linkUrl as string | undefined, '') || undefined,
          linkLabel: typeof raw.linkLabel === 'string' ? raw.linkLabel : undefined,
          createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : DEVELOPER_HANDLE,
          createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : 0,
        };
      })
      .filter((b) => Boolean(b.title && b.body))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAtMs - a.createdAtMs;
      });
  } catch {
    return [];
  }
}

export async function saveBulletin(
  input: Omit<BulletinPost, 'id' | 'createdAtMs' | 'createdBy'> & { id?: string },
  adminHandle = DEVELOPER_HANDLE
): Promise<BulletinPost> {
  const id = (input.id && /^[a-zA-Z0-9_\-]{3,120}$/.test(input.id))
    ? input.id
    : makeDocId('news');
  const path = `bulletins/${id}`;
  const ref = doc(db, 'bulletins', id);
  const nowMs = Date.now();

  const clean: Record<string, unknown> = {
    id,
    title: input.title.trim().slice(0, 140),
    body: input.body.trim().slice(0, 2000),
    category: input.category,
    pinned: Boolean(input.pinned),
    mediaUrl: sanitizeMediaOrSafeUrl(input.mediaUrl, ''),
    linkUrl: sanitizeSafeUrl(input.linkUrl, ''),
    linkLabel: (input.linkLabel ?? '').trim().slice(0, 60),
    createdBy: formatAtHandle(adminHandle),
    createdAtMs: nowMs,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        ...clean,
        createdAtMs: (existing.data() as Record<string, unknown>).createdAtMs ?? nowMs,
      });
    }
    return {
      id,
      title: String(clean.title),
      body: String(clean.body),
      category: input.category,
      pinned: Boolean(input.pinned),
      mediaUrl: String(clean.mediaUrl),
      linkUrl: String(clean.linkUrl) || undefined,
      linkLabel: String(clean.linkLabel) || undefined,
      createdBy: String(clean.createdBy),
      createdAtMs: nowMs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteBulletin(id: string): Promise<void> {
  const safeId = id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  try {
    await deleteDoc(doc(db, 'bulletins', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `bulletins/${safeId}`);
  }
}

// ============================================================================
// PLUS PREVIEWS (Strictly PLUS & Admin)
// ============================================================================
export async function fetchPlusPreviews(maxItems = 20): Promise<PlusPreviewItem[]> {
  try {
    const q = query(
      collection(db, 'plusPreviews'),
      orderBy('createdAtMs', 'desc'),
      limit(Math.max(1, Math.min(50, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const kind: PlusPreviewKind =
        raw.kind === 'video' || raw.kind === 'live' ? raw.kind : 'feature';
      return {
        id: typeof raw.id === 'string' ? raw.id : d.id,
        title: typeof raw.title === 'string' ? raw.title : '',
        summary: typeof raw.summary === 'string' ? raw.summary : '',
        kind,
        mediaUrl: sanitizeMediaOrSafeUrl(raw.mediaUrl as string | undefined, ''),
        createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : DEVELOPER_HANDLE,
        createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : 0,
      };
    });
  } catch {
    return [];
  }
}

export async function savePlusPreview(
  input: Omit<PlusPreviewItem, 'id' | 'createdAtMs' | 'createdBy'>,
  adminHandle = DEVELOPER_HANDLE
): Promise<PlusPreviewItem> {
  const id = makeDocId('prev');
  const nowMs = Date.now();
  const payload = {
    id,
    title: input.title.trim().slice(0, 140),
    summary: input.summary.trim().slice(0, 1200),
    kind: input.kind,
    mediaUrl: sanitizeMediaOrSafeUrl(input.mediaUrl, ''),
    createdBy: formatAtHandle(adminHandle),
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'plusPreviews', id), payload);
    return {
      id,
      title: payload.title,
      summary: payload.summary,
      kind: payload.kind,
      mediaUrl: payload.mediaUrl,
      createdBy: payload.createdBy,
      createdAtMs: nowMs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `plusPreviews/${id}`);
  }
}

export async function deletePlusPreview(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'plusPreviews', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `plusPreviews/${id}`);
  }
}

// ============================================================================
// MEMBER BADGES (Black Tick & PLUS — Strictly Admin Write!)
// ============================================================================
export async function fetchMyMemberBadge(uid: string): Promise<MemberBadge | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'memberBadges', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return {
      ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : uid,
      displayName: formatAtHandle(raw.displayName as string | undefined),
      blackTick: Boolean(raw.blackTick),
      plusActive: Boolean(raw.plusActive),
      plusExpiresAtMs: typeof raw.plusExpiresAtMs === 'number' ? raw.plusExpiresAtMs : 0,
      featuredOnHome: Boolean(raw.featuredOnHome),
      updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : DEVELOPER_HANDLE,
    };
  } catch {
    return null;
  }
}

export async function fetchPublicMemberBadges(): Promise<MemberBadge[]> {
  try {
    const [plusSnap, tickSnap] = await Promise.all([
      getDocs(query(collection(db, 'memberBadges'), where('plusActive', '==', true), limit(40))).catch(
        () => null
      ),
      getDocs(query(collection(db, 'memberBadges'), where('blackTick', '==', true), limit(40))).catch(
        () => null
      ),
    ]);
    const map = new Map<string, MemberBadge>();
    const absorb = (snap: typeof plusSnap) => {
      if (!snap) return;
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        map.set(d.id, {
          ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : d.id,
          displayName: formatAtHandle(raw.displayName as string | undefined),
          blackTick: Boolean(raw.blackTick),
          plusActive: Boolean(raw.plusActive),
          plusExpiresAtMs: typeof raw.plusExpiresAtMs === 'number' ? raw.plusExpiresAtMs : 0,
          featuredOnHome: Boolean(raw.featuredOnHome),
          updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : DEVELOPER_HANDLE,
        });
      });
    };
    absorb(plusSnap);
    absorb(tickSnap);
    return Array.from(map.values());
  } catch {
    return [];
  }
}

export async function upsertMemberBadgeAdmin(
  input: {
    ownerId: string;
    displayName: string;
    blackTick: boolean;
    plusActive: boolean;
    plusExpiresAtMs: number;
    featuredOnHome: boolean;
  },
  adminHandle = DEVELOPER_HANDLE
): Promise<MemberBadge> {
  const safeUid = input.ownerId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `memberBadges/${safeUid}`;
  const ref = doc(db, 'memberBadges', safeUid);
  const clean = {
    ownerId: safeUid,
    displayName: formatAtHandle(input.displayName),
    blackTick: Boolean(input.blackTick),
    plusActive: Boolean(input.plusActive),
    plusExpiresAtMs: Math.max(0, Math.floor(input.plusExpiresAtMs)),
    featuredOnHome: Boolean(input.featuredOnHome),
    updatedBy: formatAtHandle(adminHandle),
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, clean);
    }
    return {
      ownerId: clean.ownerId,
      displayName: clean.displayName,
      blackTick: clean.blackTick,
      plusActive: clean.plusActive,
      plusExpiresAtMs: clean.plusExpiresAtMs,
      featuredOnHome: clean.featuredOnHome,
      updatedBy: clean.updatedBy,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ============================================================================
// PLUS ACTIVATION REQUESTS (5.000đ / 3 tháng via @dsphu — ZERO fake payment)
// ============================================================================
export async function submitPlusVerificationRequest(input: {
  ownerId: string;
  displayName: string;
  contactNote: string;
}): Promise<PlusRequest> {
  const id = makeDocId('plusreq');
  const nowMs = Date.now();
  const payload = {
    id,
    ownerId: input.ownerId,
    displayName: formatAtHandle(input.displayName),
    plan: 'plus_3m' as const,
    amountVnd: PLUS_PRICE_VND,
    contactNote: input.contactNote.trim().slice(0, 240),
    status: 'pending' as const,
    adminNote: '',
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'plusRequests', id), payload);
    return {
      id,
      ownerId: payload.ownerId,
      displayName: payload.displayName,
      plan: 'plus_3m',
      amountVnd: PLUS_PRICE_VND,
      contactNote: payload.contactNote,
      status: 'pending',
      adminNote: '',
      createdAtMs: nowMs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `plusRequests/${id}`);
  }
}

export async function fetchMyPlusRequests(uid: string): Promise<PlusRequest[]> {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'plusRequests'),
      where('ownerId', '==', uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => parsePlusRequest(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

export async function fetchAllPlusRequestsAdmin(): Promise<PlusRequest[]> {
  try {
    const q = query(collection(db, 'plusRequests'), orderBy('createdAtMs', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => parsePlusRequest(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

function parsePlusRequest(id: string, raw: Record<string, unknown>): PlusRequest {
  const status: PlusRequestStatus =
    raw.status === 'approved' || raw.status === 'rejected' ? raw.status : 'pending';
  return {
    id: typeof raw.id === 'string' ? raw.id : id,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    displayName: formatAtHandle(raw.displayName as string | undefined),
    plan: 'plus_3m',
    amountVnd: PLUS_PRICE_VND,
    contactNote: typeof raw.contactNote === 'string' ? raw.contactNote : '',
    status,
    adminNote: typeof raw.adminNote === 'string' ? raw.adminNote : '',
    createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : 0,
  };
}

export async function resolvePlusRequestAdmin(
  req: PlusRequest,
  decision: 'approved' | 'rejected',
  adminNote: string,
  adminHandle = DEVELOPER_HANDLE
): Promise<void> {
  try {
    await updateDoc(doc(db, 'plusRequests', req.id), {
      status: decision,
      adminNote: adminNote.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
    if (decision === 'approved') {
      const existingBadge = await fetchMyMemberBadge(req.ownerId);
      const baseExpiry =
        existingBadge && existingBadge.plusActive && existingBadge.plusExpiresAtMs > Date.now()
          ? existingBadge.plusExpiresAtMs
          : Date.now();
      await upsertMemberBadgeAdmin(
        {
          ownerId: req.ownerId,
          displayName: req.displayName,
          blackTick: existingBadge?.blackTick ?? false,
          plusActive: true,
          plusExpiresAtMs: baseExpiry + PLUS_DURATION_MS,
          featuredOnHome: true,
        },
        adminHandle
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `plusRequests/${req.id}`);
  }
}

// ============================================================================
// 30-DAY FREE PLUS TRIAL + LUCKY WHEEL DATA + SECURITY INSPECTION
// ============================================================================
export function isPlayerTrialPlusActive(trialPlusExpiresAtMs?: number): boolean {
  return typeof trialPlusExpiresAtMs === 'number' && trialPlusExpiresAtMs > Date.now();
}

export function isPaidPlusActive(badge?: MemberBadge | null): boolean {
  return Boolean(
    badge &&
      badge.plusActive &&
      (badge.plusExpiresAtMs === 0 || badge.plusExpiresAtMs > Date.now())
  );
}

export function hasAnyPlusAccess(
  trialPlusExpiresAtMs?: number,
  badge?: MemberBadge | null,
  isAdminUser = false
): boolean {
  return isAdminUser || isPaidPlusActive(badge) || isPlayerTrialPlusActive(trialPlusExpiresAtMs);
}

export function getVietnamWeekKey(dateMs = Date.now()): string {
  const vn = new Date(dateMs + 7 * 60 * 60 * 1000);
  const year = vn.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const dayOfYear = Math.floor((vn.getTime() - startOfYear) / 86_400_000);
  const week = Math.floor(dayOfYear / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function createDefaultWheelStats(): WheelPlayerStats {
  return {
    totalSpins: 0,
    weeklyCoins: 0,
    weekKey: getVietnamWeekKey(),
    questsCompleted: 0,
    bigWins: 0,
    unlockedEnvelopes: [],
    unlockedBadges: [],
    claimedWheelMissions: [],
    equippedTitle: '',
    dailySpinDay: '',
    dailySpinCount: 0,
    history: [],
  };
}

export const WHEEL_ENVELOPES: readonly WheelCollectionEnvelope[] = [
  {
    id: 'env_phuc',
    nameVi: 'Bao Lì Xì Phúc Lộc',
    nameEn: 'Phúc Lộc Red Envelope',
    meaningVi: 'Bình an, thuận lợi đầu xuân năm mới.',
    meaningEn: 'Peace and smooth beginnings for the Lunar New Year.',
    rarity: 'common',
    primaryHex: '#DC2626',
    accentHex: '#FACC15',
    symbol: '福',
  },
  {
    id: 'env_mai',
    nameVi: 'Bao Lì Xì Hoa Mai',
    nameEn: 'Yellow Apricot Blossom Envelope',
    meaningVi: 'Sắc vàng phương Nam rạng rỡ may mắn.',
    meaningEn: 'Radiant Southern apricot blossoms bringing warmth and luck.',
    rarity: 'common',
    primaryHex: '#B91C1C',
    accentHex: '#FDE047',
    symbol: '✿',
  },
  {
    id: 'env_dao',
    nameVi: 'Bao Lì Xì Hoa Đào',
    nameEn: 'Peach Blossom Envelope',
    meaningVi: 'Nét xuân miền Bắc thanh tao, sum vầy.',
    meaningEn: 'Graceful Northern peach blossoms for family reunion.',
    rarity: 'common',
    primaryHex: '#991B1B',
    accentHex: '#FCA5A5',
    symbol: '❀',
  },
  {
    id: 'env_tai',
    nameVi: 'Bao Thần Tài Gõ Cửa',
    nameEn: 'Fortune Deity Envelope',
    meaningVi: 'Tài lộc dồi dào, mở kho Xu nhanh chóng.',
    meaningEn: 'Abundant fortune to boost your Xu wallet.',
    rarity: 'rare',
    primaryHex: '#D97706',
    accentHex: '#FEF08A',
    symbol: '祿',
  },
  {
    id: 'env_rong',
    nameVi: 'Bao Long Phụng Sum Vầy',
    nameEn: 'Imperial Dragon Envelope',
    meaningVi: 'Khí thế rồng bay, bứt phá bảng xếp hạng.',
    meaningEn: 'Soaring dragon spirit for leaderboard dominance.',
    rarity: 'rare',
    primaryHex: '#7F1D1D',
    accentHex: '#F59E0B',
    symbol: '壽',
  },
  {
    id: 'env_sen',
    nameVi: 'Bao Sen Vàng Hoàng Kim',
    nameEn: 'Golden Lotus Envelope',
    meaningVi: 'Tuyệt phẩm hiếm có dành cho người sưu tầm trọn bộ Tết.',
    meaningEn: 'Rare collectible treasure of Vietnamese Golden Lotus heritage.',
    rarity: 'legendary',
    primaryHex: '#FACC15',
    accentHex: '#7F1D1D',
    symbol: '✦',
  },
];

export const WHEEL_BADGES: readonly WheelBadgeDef[] = [
  {
    id: 'badge_first_spin',
    nameVi: 'Khai Xuân May Mắn',
    nameEn: 'Spring Opener',
    descVi: 'Thực hiện lượt quay Vòng Quay Lì Xì đầu tiên.',
    descEn: 'Complete your first Lucky Wheel spin.',
    icon: '🧧',
    tier: 'bronze',
  },
  {
    id: 'badge_daily_regular',
    nameVi: 'Khách Quen Mùng Tết',
    nameEn: 'Daily Tết Visitor',
    descVi: 'Hoàn thành nhiệm vụ điểm danh & quay trong ngày.',
    descEn: 'Complete the daily login & spin activity.',
    icon: '🏮',
    tier: 'bronze',
  },
  {
    id: 'badge_five_spins',
    nameVi: 'Tay Quay Bền Bỉ',
    nameEn: 'Steady Spinner',
    descVi: 'Tích luỹ đủ 5 lượt quay Vòng Quay Lì Xì.',
    descEn: 'Reach 5 total spins on the Lucky Wheel.',
    icon: '🎡',
    tier: 'silver',
  },
  {
    id: 'badge_collector_3',
    nameVi: 'Nhà Sưu Tầm Lì Xì',
    nameEn: 'Envelope Collector',
    descVi: 'Mở khoá ít nhất 3 mẫu Bao Lì Xì Việt Nam.',
    descEn: 'Collect at least 3 distinct Tết Red Envelopes.',
    icon: '✉️',
    tier: 'silver',
  },
  {
    id: 'badge_collector_all',
    nameVi: 'Trọn Bộ Lục Bảo Tết',
    nameEn: 'Master Collector',
    descVi: 'Sưu tầm đủ cả 6 mẫu Bao Lì Xì trong bộ sưu tập.',
    descEn: 'Unlock all 6 collectible Vietnamese Red Envelopes.',
    icon: '🏵️',
    tier: 'gold',
  },
  {
    id: 'badge_lucky_master',
    nameVi: 'Thần Tài Gõ Cửa',
    nameEn: 'Grand Fortune Master',
    descVi: 'Trúng ô thưởng lớn từ 500 Xu trở lên.',
    descEn: 'Hit a big prize slice of 500 Xu or more.',
    icon: '👑',
    tier: 'gold',
  },
];

export const WHEEL_TITLES: readonly WheelTitleDef[] = [
  {
    id: 'title_tanxuan',
    labelVi: 'Người Chơi Tân Xuân',
    labelEn: 'New Spring Player',
    unlockConditionVi: 'Mặc định cho mọi người chơi',
    unlockConditionEn: 'Default title for all players',
  },
  {
    id: 'title_khaixuan',
    labelVi: 'Khai Lộc Đầu Năm',
    labelEn: 'Lucky Starter',
    unlockConditionVi: 'Đạt huy hiệu Khai Xuân May Mắn',
    unlockConditionEn: 'Unlock Spring Opener badge',
    badgeRequiredId: 'badge_first_spin',
  },
  {
    id: 'title_suutam',
    labelVi: 'Sưu Tầm Bao Lì Xì',
    labelEn: 'Envelope Curator',
    unlockConditionVi: 'Đạt huy hiệu Nhà Sưu Tầm Lì Xì',
    unlockConditionEn: 'Unlock Envelope Collector badge',
    badgeRequiredId: 'badge_collector_3',
  },
  {
    id: 'title_thantai',
    labelVi: 'Thần Tài Gõ Cửa',
    labelEn: 'Fortune Bearer',
    unlockConditionVi: 'Đạt huy hiệu Thần Tài Gõ Cửa',
    unlockConditionEn: 'Unlock Grand Fortune Master badge',
    badgeRequiredId: 'badge_lucky_master',
  },
  {
    id: 'title_hoangkim',
    labelVi: 'Huyền Thoại Sen Vàng',
    labelEn: 'Golden Lotus Legend',
    unlockConditionVi: 'Sưu tầm đủ 6 mẫu Bao Lì Xì',
    unlockConditionEn: 'Unlock Master Collector badge',
    badgeRequiredId: 'badge_collector_all',
  },
];

export const WHEEL_MISSIONS: readonly WheelMissionDef[] = [
  {
    id: 'wm_daily_login',
    titleVi: 'Đăng nhập & điểm danh hôm nay',
    titleEn: 'Daily Login Check-In',
    descVi: 'Điểm danh ngày hôm nay để nhận lì xì khởi động.',
    descEn: 'Check in today to receive a daily starter reward.',
    rewardCoins: 120,
    rewardBadgeId: 'badge_daily_regular',
    target: 1,
    kind: 'daily_login',
  },
  {
    id: 'wm_first_spin',
    titleVi: 'Khai quay lượt đầu tiên',
    titleEn: 'First Wheel Spin',
    descVi: 'Thực hiện ít nhất 1 lượt quay Vòng Quay Lì Xì.',
    descEn: 'Complete at least 1 spin on the Lucky Wheel.',
    rewardCoins: 150,
    rewardBadgeId: 'badge_first_spin',
    target: 1,
    kind: 'total_spins',
  },
  {
    id: 'wm_daily_2_spins',
    titleVi: 'Hoạt động sôi nổi trong ngày (2 lượt)',
    titleEn: 'Daily Activity (2 Spins)',
    descVi: 'Quay 2 lượt trong cùng một ngày để nhận thưởng thêm.',
    descEn: 'Spin twice in a single day for bonus coins.',
    rewardCoins: 220,
    target: 2,
    kind: 'daily_spins',
  },
  {
    id: 'wm_5_spins',
    titleVi: 'Tay quay chăm chỉ (5 lượt)',
    titleEn: 'Dedicated Spinner (5 Spins)',
    descVi: 'Tích luỹ tổng cộng 5 lượt quay để mở huy hiệu bạc.',
    descEn: 'Reach 5 total spins to unlock the Silver Spinner badge.',
    rewardCoins: 450,
    rewardBadgeId: 'badge_five_spins',
    target: 5,
    kind: 'total_spins',
  },
  {
    id: 'wm_collect_3_env',
    titleVi: 'Sưu tầm 3 mẫu Bao Lì Xì',
    titleEn: 'Collect 3 Envelope Styles',
    descVi: 'Mở khoá 3 mẫu bao lì xì khác nhau trong Bộ sưu tập.',
    descEn: 'Unlock 3 distinct red envelope designs in your collection.',
    rewardCoins: 400,
    rewardBadgeId: 'badge_collector_3',
    target: 3,
    kind: 'envelopes_collected',
  },
  {
    id: 'wm_collect_6_env',
    titleVi: 'Sưu tầm trọn bộ 6 Bao Lì Xì',
    titleEn: 'Complete Envelope Set (6/6)',
    descVi: 'Thu thập đủ 6 mẫu bao lì xì Tết Việt Nam.',
    descEn: 'Collect all 6 Vietnamese Tết red envelope designs.',
    rewardCoins: 1500,
    rewardBadgeId: 'badge_collector_all',
    target: 6,
    kind: 'envelopes_collected',
  },
  {
    id: 'wm_big_win',
    titleVi: 'Săn lộc lớn (>= 500 Xu)',
    titleEn: 'Big Prize Winner (>= 500 Xu)',
    descVi: 'Quay trúng ô thưởng từ 500 Xu trở lên một lần.',
    descEn: 'Land on a slice worth 500 Xu or more.',
    rewardCoins: 600,
    rewardBadgeId: 'badge_lucky_master',
    target: 1,
    kind: 'big_wins',
  },
];

export async function syncWheelLeaderboard(
  uid: string,
  state: MinigameAppState,
  isPlus: boolean,
  email?: string | null
): Promise<void> {
  if (!uid || !state.wheelStats) return;
  const path = `wheelLeaderboard/${uid}`;
  const ref = doc(db, 'wheelLeaderboard', uid);
  const currentWeek = getVietnamWeekKey();
  const ws = state.wheelStats;
  const weeklyCoins = ws.weekKey === currentWeek ? Math.max(0, Math.floor(ws.weeklyCoins)) : 0;
  const validAvatar: AvatarPresetId =
    state.profile.avatarPreset === 'indigo' ||
    state.profile.avatarPreset === 'crimson' ||
    state.profile.avatarPreset === 'emerald' ||
    state.profile.avatarPreset === 'amber' ||
    state.profile.avatarPreset === 'slate'
      ? state.profile.avatarPreset
      : 'crimson';

  try {
    const snap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      displayName: formatAtHandle(state.profile.name, email),
      avatarPreset: validAvatar,
      weekKey: currentWeek,
      weeklyCoins,
      questsCompleted: Math.max(0, Math.min(10000, Math.floor(ws.questsCompleted))),
      totalSpins: Math.max(0, Math.min(1000000, Math.floor(ws.totalSpins))),
      equippedTitle: (ws.equippedTitle || '').slice(0, 60),
      isPlus: Boolean(isPlus),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchWheelLeaderboard(
  sortBy: 'weeklyCoins' | 'questsCompleted' = 'weeklyCoins',
  maxItems = 30
): Promise<WheelLeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'wheelLeaderboard'),
      where('weeklyCoins', '>=', 0),
      orderBy(sortBy, 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const avatarPreset: AvatarPresetId =
        raw.avatarPreset === 'indigo' ||
        raw.avatarPreset === 'crimson' ||
        raw.avatarPreset === 'emerald' ||
        raw.avatarPreset === 'amber' ||
        raw.avatarPreset === 'slate'
          ? raw.avatarPreset
          : 'crimson';
      return {
        uid: d.id,
        displayName: formatAtHandle(raw.displayName as string | undefined),
        avatarPreset,
        weekKey: typeof raw.weekKey === 'string' ? raw.weekKey : getVietnamWeekKey(),
        weeklyCoins: typeof raw.weeklyCoins === 'number' ? raw.weeklyCoins : 0,
        questsCompleted: typeof raw.questsCompleted === 'number' ? raw.questsCompleted : 0,
        totalSpins: typeof raw.totalSpins === 'number' ? raw.totalSpins : 0,
        equippedTitle: typeof raw.equippedTitle === 'string' ? raw.equippedTitle : '',
        isPlus: Boolean(raw.isPlus),
      };
    });
  } catch {
    return [];
  }
}

export async function logSecurityEvent(input: {
  ownerId: string;
  displayName: string;
  eventType: SecurityEventType;
  severity: 'low' | 'medium' | 'high';
  detail: string;
}): Promise<void> {
  if (!input.ownerId || input.ownerId === 'guest') return;
  const id = makeDocId('sec');
  const nowMs = Date.now();
  try {
    await setDoc(doc(db, 'securityEvents', id), {
      id,
      ownerId: input.ownerId.slice(0, 128),
      displayName: formatAtHandle(input.displayName).slice(0, 80),
      eventType: input.eventType,
      severity: input.severity,
      detail: input.detail.trim().slice(0, 400),
      status: 'open',
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function fetchSecurityEventsAdmin(maxItems = 60): Promise<SecurityEventRecord[]> {
  try {
    const q = query(
      collection(db, 'securityEvents'),
      where('createdAtMs', '>=', 0),
      orderBy('createdAtMs', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const eventType: SecurityEventType =
        raw.eventType === 'spam_code' ||
        raw.eventType === 'spam_account' ||
        raw.eventType === 'spam_spin'
          ? raw.eventType
          : 'spam_code';
      const severity =
        raw.severity === 'high' || raw.severity === 'low' ? raw.severity : 'medium';
      const status = raw.status === 'resolved' ? 'resolved' : 'open';
      return {
        id: typeof raw.id === 'string' ? raw.id : d.id,
        ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
        displayName: formatAtHandle(raw.displayName as string | undefined),
        eventType,
        severity,
        detail: typeof raw.detail === 'string' ? raw.detail : '',
        status,
        createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : 0,
      };
    });
  } catch {
    return [];
  }
}

export async function resolveSecurityEventAdmin(
  eventId: string,
  status: 'open' | 'resolved'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'securityEvents', eventId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `securityEvents/${eventId}`);
  }
}

