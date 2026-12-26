import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  EncyclopediaConfig,
  GiftDisplayStyle,
  PromoCodeRecord,
  PromoCodeType,
  RedeemedGiftRecord,
} from '../types';
import { DEVELOPER_HANDLE, formatAtHandle, sanitizeMediaOrSafeUrl } from '../utils/handleUtils';
import { logSecurityEvent } from './hubService';

const ENCYCLOPEDIA_CACHE_KEY = 'zine_encyclopedia_cache_v1';
const SAVED_VOUCHERS_KEY = 'zine_saved_vouchers_v1';
const WRONG_ATTEMPTS_KEY = 'zine_promo_wrong_attempts_v1';
const MAX_WRONG_ATTEMPTS = 5;
const WRONG_COOLDOWN_MS = 15_000;

export function loadSavedVoucherCodes(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_VOUCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === 'string').slice(0, 50)
      : [];
  } catch {
    return [];
  }
}

export function saveVoucherCodeLocally(rawCode: string): string[] {
  const code = normalizePromoCode(rawCode);
  const current = loadSavedVoucherCodes();
  if (!code || current.includes(code)) return current;
  const next = [code, ...current].slice(0, 50);
  try {
    window.localStorage.setItem(SAVED_VOUCHERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export const DEFAULT_ENCYCLOPEDIA_CONFIG: EncyclopediaConfig = {
  mastheadSubtitle: 'Bách khoa studio độc lập',
  keywordsLine:
    'Từ khoá liên quan: Zì Nè Games, Đình Phú, Hứng Tết Việt, Thuyền Xuyên Việt.',
  leadParagraph1:
    'DSPHU Studio (còn gọi là Zì Nè Games) là một studio phát triển trò chơi web độc lập do Đình Phú sáng lập và vận hành tại Việt Nam. Các sản phẩm của studio tập trung khai thác chất liệu văn hoá bản địa như không khí Tết cổ truyền và sông nước miền Tây, cho phép người chơi trải nghiệm trực tiếp trên trình duyệt mà không cần cài đặt.',
  leadParagraph2:
    'Thay vì mở rộng số lượng ồ ạt, DSPHU duy trì mô hình tinh gọn với đúng hai tựa game chính thức được cập nhật liên tục, kết nối đồng bộ điểm số, bình luận, mã quà tặng và hồ sơ người chơi bằng tài khoản Google.',
  craftHeading: '3. Quy chuẩn hình ảnh & âm thanh',
  craftBody:
    'Để tránh cảm giác bề mặt quá mịn hoặc thiếu tự nhiên, tư liệu hình ảnh của DSPHU luôn được kiểm tra lại giải phẫu, cắt cúp bố cục bất đối xứng và phủ một lớp hạt nhiễu film nhẹ. Ở phần âm thanh, studio ưu tiên giữ khoảng nghỉ và nhịp cắt rõ ràng thay vì phát dồn dập.',
  techHeading: '4. Tối ưu kỹ thuật & di động',
  techBody:
    'Các cảnh 3D sử dụng Three.js được giới hạn tốc độ khung hình ở mức 30 FPS trên thiết bị yếu, tự động chọn mức chất lượng LOW / MEDIUM / HIGH, giới hạn tỷ lệ điểm ảnh tối đa 1.0, tạm dừng vòng lặp khi ẩn tab và giải phóng bộ nhớ WebGL đúng cách khi thoát game để điện thoại Android cấu hình thấp chạy ổn định.',
  infoboxTitle: 'DSPHU Studio',
  infoboxSubtitle: 'Hồ sơ bách khoa',
  infoboxCaption: 'Biểu trưng chính thức Zì Nè Games',
  founder: 'Đình Phú (@dsphu)',
  platform: 'Trình duyệt Web (Máy tính & Android)',
  themes: 'Tết Việt, sông nước miền Tây',
  channelLabel: 'YouTube @dsphu',
  channelUrl: 'https://www.youtube.com/@dsphu',
  contactEmail: 'dsphustudio27@gmail.com',
  ref1: 'Hồ sơ phát triển Zì Nè Games bởi Đình Phú (DSPHU Studio), phát hành trực tiếp trên web.',
  ref2Label: 'Kênh video & cập nhật chính thức: youtube.com/@dsphu',
  ref3Label: 'Hộp thư hỗ trợ & hợp tác: dsphustudio27@gmail.com',
};

export function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9_\-]/g, '')
    .slice(0, 32);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function normalizePromoDoc(raw: Record<string, unknown>, id: string): PromoCodeRecord {
  const type: PromoCodeType = raw.type === 'gift' ? 'gift' : 'reward';
  const giftStyle: GiftDisplayStyle =
    raw.giftStyle === 'frame' || raw.giftStyle === 'ribbon' ? raw.giftStyle : 'badge';
  return {
    code: normalizePromoCode(typeof raw.code === 'string' ? raw.code : id) || id,
    type,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 80) : id,
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 240) : '',
    active: raw.active !== false,
    showOnHome: raw.showOnHome === true,
    expiresAtMs: clampInt(raw.expiresAtMs, 0, 9999999999999, 0),
    maxUsesTotal: clampInt(raw.maxUsesTotal, 0, 1_000_000, 100),
    maxUsesPerUser: clampInt(raw.maxUsesPerUser, 1, 100, 1),
    usedCount: clampInt(raw.usedCount, 0, 1_000_000, 0),
    rewardCoins: clampInt(raw.rewardCoins, 0, 100_000, 0),
    rewardTruck: clampInt(raw.rewardTruck, 0, 500, 0),
    rewardBanhTrang: clampInt(raw.rewardBanhTrang, 0, 500, 0),
    giftName: typeof raw.giftName === 'string' ? raw.giftName.trim().slice(0, 80) : '',
    giftImage: typeof raw.giftImage === 'string' ? raw.giftImage.slice(0, 65_000) : '',
    giftIcon: typeof raw.giftIcon === 'string' ? raw.giftIcon.slice(0, 65_000) : '',
    giftStyle,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy.slice(0, 80) : DEVELOPER_HANDLE,
  };
}

function getWrongAttemptState(): { count: number; lockUntilMs: number } {
  if (typeof window === 'undefined') return { count: 0, lockUntilMs: 0 };
  try {
    const raw = window.localStorage.getItem(WRONG_ATTEMPTS_KEY);
    if (!raw) return { count: 0, lockUntilMs: 0 };
    const parsed = JSON.parse(raw) as { count?: number; lockUntilMs?: number };
    return {
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      lockUntilMs: typeof parsed.lockUntilMs === 'number' ? parsed.lockUntilMs : 0,
    };
  } catch {
    return { count: 0, lockUntilMs: 0 };
  }
}

function recordWrongAttempt(): { count: number; lockUntilMs: number } {
  const st = getWrongAttemptState();
  const nextCount = st.count + 1;
  const lockUntilMs = nextCount >= MAX_WRONG_ATTEMPTS ? Date.now() + WRONG_COOLDOWN_MS : 0;
  try {
    window.localStorage.setItem(
      WRONG_ATTEMPTS_KEY,
      JSON.stringify({ count: lockUntilMs ? 0 : nextCount, lockUntilMs })
    );
  } catch {
    // Ignore storage quota errors
  }
  return { count: nextCount, lockUntilMs };
}

function clearWrongAttempts() {
  try {
    window.localStorage.removeItem(WRONG_ATTEMPTS_KEY);
  } catch {
    // Ignore
  }
}

export function isPromoExpired(voucher: PromoCodeRecord, nowMs = Date.now()): boolean {
  return voucher.expiresAtMs > 0 && voucher.expiresAtMs <= nowMs;
}

export function isPromoExhausted(voucher: PromoCodeRecord): boolean {
  return voucher.maxUsesTotal > 0 && voucher.usedCount >= voucher.maxUsesTotal;
}

export async function fetchPublicVouchers(): Promise<PromoCodeRecord[]> {
  try {
    const q = query(
      collection(db, 'promoCodes'),
      where('showOnHome', '==', true),
      limit(18)
    );
    const snap = await getDocs(q);
    const now = Date.now();
    return snap.docs
      .map((d) => normalizePromoDoc(d.data() as Record<string, unknown>, d.id))
      .filter((c) => c.active)
      .sort((a, b) => {
        const aInactive = isPromoExpired(a, now) || isPromoExhausted(a);
        const bInactive = isPromoExpired(b, now) || isPromoExhausted(b);
        if (aInactive !== bInactive) return aInactive ? 1 : -1;
        if (a.expiresAtMs && b.expiresAtMs) return a.expiresAtMs - b.expiresAtMs;
        if (a.expiresAtMs) return -1;
        if (b.expiresAtMs) return 1;
        return b.usedCount - a.usedCount;
      });
  } catch {
    return [];
  }
}

export async function fetchAllPromoCodes(): Promise<PromoCodeRecord[]> {
  const path = 'promoCodes';
  try {
    const q = query(collection(db, 'promoCodes'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizePromoDoc(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.code.localeCompare(b.code);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function savePromoCode(
  input: Omit<PromoCodeRecord, 'usedCount' | 'updatedBy'>,
  adminHandle = DEVELOPER_HANDLE,
  keepUsedCount = true
): Promise<PromoCodeRecord> {
  const cleanCode = normalizePromoCode(input.code);
  if (cleanCode.length < 3 || cleanCode.length > 32) {
    throw new Error('Mã code cần có từ 3 đến 32 ký tự chữ/số (không dấu).');
  }
  const safeGiftImage = input.giftImage
    ? input.giftImage.startsWith('data:image/')
      ? input.giftImage.slice(0, 65_000)
      : sanitizeMediaOrSafeUrl(input.giftImage, '')
    : '';
  const safeGiftIcon = input.giftIcon ? input.giftIcon.slice(0, 65_000) : '';

  const ref = doc(db, 'promoCodes', cleanCode);
  try {
    const existing = await getDoc(ref);
    const existingData = existing.exists()
      ? (existing.data() as Record<string, unknown>)
      : null;
    const prevUsed = existingData && typeof existingData.usedCount === 'number'
      ? Math.max(0, Math.floor(existingData.usedCount))
      : 0;
    const maxUsesTotal = clampInt(input.maxUsesTotal, 0, 1_000_000, 100);
    const usedCount = keepUsedCount
      ? maxUsesTotal > 0
        ? Math.min(maxUsesTotal, prevUsed)
        : prevUsed
      : 0;

    const payload = {
      code: cleanCode,
      type: input.type === 'gift' ? 'gift' : 'reward',
      title: input.title.trim().slice(0, 80) || cleanCode,
      description: input.description.trim().slice(0, 240),
      active: Boolean(input.active),
      showOnHome: Boolean(input.showOnHome),
      expiresAtMs: Math.max(0, Math.floor(input.expiresAtMs || 0)),
      maxUsesTotal,
      maxUsesPerUser: clampInt(input.maxUsesPerUser, 1, 100, 1),
      usedCount,
      rewardCoins: clampInt(input.rewardCoins, 0, 100_000, 0),
      rewardTruck: clampInt(input.rewardTruck, 0, 500, 0),
      rewardBanhTrang: clampInt(input.rewardBanhTrang, 0, 500, 0),
      giftName: input.giftName.trim().slice(0, 80),
      giftImage: safeGiftImage,
      giftIcon: safeGiftIcon,
      giftStyle:
        input.giftStyle === 'frame' || input.giftStyle === 'ribbon'
          ? input.giftStyle
          : 'badge',
      updatedBy: formatAtHandle(adminHandle),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };

    await setDoc(ref, payload, { merge: existing.exists() });
    return normalizePromoDoc({ ...payload, usedCount }, cleanCode);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `promoCodes/${cleanCode}`);
  }
}

export async function deletePromoCode(code: string): Promise<void> {
  const cleanCode = normalizePromoCode(code);
  try {
    await deleteDoc(doc(db, 'promoCodes', cleanCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `promoCodes/${cleanCode}`);
  }
}

export async function fetchUserRedemptions(userId: string): Promise<RedeemedGiftRecord[]> {
  try {
    const q = query(
      collection(db, 'users', userId, 'redemptions'),
      where('ownerId', '==', userId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          code: typeof raw.code === 'string' ? raw.code : d.id,
          type: raw.type === 'gift' ? 'gift' : 'reward',
          title: typeof raw.title === 'string' ? raw.title : d.id,
          count: clampInt(raw.count, 1, 100, 1),
          rewardCoins: clampInt(raw.rewardCoins, 0, 100_000, 0),
          rewardTruck: clampInt(raw.rewardTruck, 0, 500, 0),
          rewardBanhTrang: clampInt(raw.rewardBanhTrang, 0, 500, 0),
          giftName: typeof raw.giftName === 'string' ? raw.giftName : '',
          giftImage: typeof raw.giftImage === 'string' ? raw.giftImage : '',
          giftIcon: typeof raw.giftIcon === 'string' ? raw.giftIcon : '',
          giftStyle:
            raw.giftStyle === 'frame' || raw.giftStyle === 'ribbon'
              ? (raw.giftStyle as GiftDisplayStyle)
              : 'badge',
          lastRedeemedAtMs:
            typeof raw.lastRedeemedAtMs === 'number' ? raw.lastRedeemedAtMs : 0,
        } as RedeemedGiftRecord;
      })
      .sort((a, b) => b.lastRedeemedAtMs - a.lastRedeemedAtMs);
  } catch {
    return [];
  }
}

export type RedeemErrorKind =
  | 'auth'
  | 'rate_limit'
  | 'invalid_format'
  | 'not_found'
  | 'inactive'
  | 'expired'
  | 'global_limit'
  | 'user_limit'
  | 'unknown';

export interface RedeemResult {
  ok: boolean;
  errorKind?: RedeemErrorKind;
  message: string;
  promo?: PromoCodeRecord;
  redemption?: RedeemedGiftRecord;
}

export async function redeemPromoCode(
  user: User | null,
  rawCode: string
): Promise<RedeemResult> {
  if (!user) {
    return {
      ok: false,
      errorKind: 'auth',
      message: 'Vui lòng đăng nhập tài khoản Google trước khi nhập mã quà hoặc ưu đãi.',
    };
  }

  const attemptState = getWrongAttemptState();
  if (attemptState.lockUntilMs > Date.now()) {
    const secs = Math.ceil((attemptState.lockUntilMs - Date.now()) / 1000);
    return {
      ok: false,
      errorKind: 'rate_limit',
      message: `Hệ thống phát hiện nhập sai nhiều lần. Vui lòng thử lại sau ${secs} giây.`,
    };
  }

  const trimmed = rawCode.trim();
  const code = normalizePromoCode(trimmed);
  if (code.length < 3 || code.length > 32) {
    return {
      ok: false,
      errorKind: 'invalid_format',
      message: 'Mã không hợp lệ. Vui lòng kiểm tra ký tự (từ 3 đến 32 chữ/số không dấu).',
    };
  }

  const codeRef = doc(db, 'promoCodes', code);
  const redemptionRef = doc(db, 'users', user.uid, 'redemptions', code);

  try {
    const result = await runTransaction(db, async (tx) => {
      const codeSnap = await tx.get(codeRef);
      if (!codeSnap.exists()) {
        return {
          ok: false as const,
          errorKind: 'not_found' as RedeemErrorKind,
          message: `Mã "${code}" không tồn tại hoặc đã bị gỡ bỏ.`,
        };
      }

      const promo = normalizePromoDoc(codeSnap.data() as Record<string, unknown>, code);
      if (!promo.active) {
        return {
          ok: false as const,
          errorKind: 'inactive' as RedeemErrorKind,
          message: `Mã "${code}" hiện đang tạm ngưng sử dụng.`,
        };
      }

      const now = Date.now();
      if (promo.expiresAtMs > 0 && promo.expiresAtMs <= now) {
        const expDate = new Date(promo.expiresAtMs).toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        return {
          ok: false as const,
          errorKind: 'expired' as RedeemErrorKind,
          message: `Mã "${code}" đã hết hạn vào ${expDate}.`,
        };
      }

      if (promo.maxUsesTotal > 0 && promo.usedCount >= promo.maxUsesTotal) {
        return {
          ok: false as const,
          errorKind: 'global_limit' as RedeemErrorKind,
          message: `Mã "${code}" đã hết lượt phát (${promo.usedCount}/${promo.maxUsesTotal}).`,
        };
      }

      const redSnap = await tx.get(redemptionRef);
      const prevUserCount = redSnap.exists()
        ? clampInt((redSnap.data() as Record<string, unknown>).count, 0, 100, 0)
        : 0;

      if (prevUserCount >= promo.maxUsesPerUser) {
        return {
          ok: false as const,
          errorKind: 'user_limit' as RedeemErrorKind,
          message:
            promo.maxUsesPerUser === 1
              ? `Bạn đã sử dụng mã "${code}" trước đó. Không thể nhập lặp lại.`
              : `Bạn đã đạt giới hạn ${promo.maxUsesPerUser} lượt cho mã "${code}".`,
        };
      }

      const nextCount = prevUserCount + 1;
      tx.update(codeRef, {
        usedCount: promo.usedCount + 1,
        updatedAt: serverTimestamp(),
      });

      const redemptionPayload = {
        ownerId: user.uid,
        code: promo.code,
        type: promo.type,
        title: promo.title,
        count: nextCount,
        rewardCoins: promo.rewardCoins,
        rewardTruck: promo.rewardTruck,
        rewardBanhTrang: promo.rewardBanhTrang,
        giftName: promo.giftName,
        giftImage: promo.giftImage,
        giftIcon: promo.giftIcon,
        giftStyle: promo.giftStyle,
        lastRedeemedAtMs: now,
        updatedAt: serverTimestamp(),
      };

      if (redSnap.exists()) {
        tx.update(redemptionRef, {
          count: nextCount,
          lastRedeemedAtMs: now,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(redemptionRef, {
          ...redemptionPayload,
          createdAt: serverTimestamp(),
        });
      }

      const redemption: RedeemedGiftRecord = {
        code: promo.code,
        type: promo.type,
        title: promo.title,
        count: nextCount,
        rewardCoins: promo.rewardCoins,
        rewardTruck: promo.rewardTruck,
        rewardBanhTrang: promo.rewardBanhTrang,
        giftName: promo.giftName,
        giftImage: promo.giftImage,
        giftIcon: promo.giftIcon,
        giftStyle: promo.giftStyle,
        lastRedeemedAtMs: now,
      };

      return {
        ok: true as const,
        promo: { ...promo, usedCount: promo.usedCount + 1 },
        redemption,
        message:
          promo.type === 'gift'
            ? `Nhận quà thành công: ${promo.giftName || promo.title}! Bạn có thể gắn quà trong Hồ sơ.`
            : `Áp dụng ưu đãi thành công! Đã cộng ${promo.rewardCoins.toLocaleString('vi-VN')} Xu${
                promo.rewardTruck > 0 ? ` + ${promo.rewardTruck} Xe tải VN` : ''
              }${promo.rewardBanhTrang > 0 ? ` + ${promo.rewardBanhTrang} Bánh tráng` : ''}.`,
      };
    });

    if (!result.ok && result.errorKind === 'not_found') {
      const attemptInfo = recordWrongAttempt();
      if (attemptInfo.count >= 4) {
        logSecurityEvent({
          ownerId: user.uid,
          displayName: formatAtHandle(user.displayName || user.email, user.email),
          eventType: 'spam_code',
          severity: attemptInfo.lockUntilMs > 0 ? 'high' : 'medium',
          detail: `Nhập sai mã quà/voucher liên tiếp ${attemptInfo.count} lần (mã thử: ${code}).`,
        }).catch(() => {});
      }
    } else if (result.ok) {
      clearWrongAttempts();
    }
    return result;
  } catch (err) {
    console.error('Redeem error:', err);
    return {
      ok: false,
      errorKind: 'unknown',
      message: 'Không thể xác thực mã lúc này. Vui lòng thử lại sau giây lát.',
    };
  }
}

export function loadCachedEncyclopediaConfig(): EncyclopediaConfig {
  if (typeof window === 'undefined') return DEFAULT_ENCYCLOPEDIA_CONFIG;
  try {
    const raw = window.localStorage.getItem(ENCYCLOPEDIA_CACHE_KEY);
    if (!raw) return DEFAULT_ENCYCLOPEDIA_CONFIG;
    return { ...DEFAULT_ENCYCLOPEDIA_CONFIG, ...(JSON.parse(raw) as Partial<EncyclopediaConfig>) };
  } catch {
    return DEFAULT_ENCYCLOPEDIA_CONFIG;
  }
}

export async function fetchEncyclopediaConfig(): Promise<EncyclopediaConfig> {
  try {
    const snap = await getDoc(doc(db, 'portfolioConfig', 'encyclopedia'));
    if (!snap.exists()) return loadCachedEncyclopediaConfig();
    const payload = ((snap.data() as Record<string, unknown>).payload ?? {}) as Partial<EncyclopediaConfig>;
    const merged: EncyclopediaConfig = { ...DEFAULT_ENCYCLOPEDIA_CONFIG };
    (Object.keys(DEFAULT_ENCYCLOPEDIA_CONFIG) as (keyof EncyclopediaConfig)[]).forEach((k) => {
      if (typeof payload[k] === 'string' && payload[k]!.trim()) {
        merged[k] = payload[k]!.trim();
      }
    });
    try {
      window.localStorage.setItem(ENCYCLOPEDIA_CACHE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore
    }
    return merged;
  } catch {
    return loadCachedEncyclopediaConfig();
  }
}

export async function saveEncyclopediaConfig(
  config: EncyclopediaConfig,
  adminHandle = DEVELOPER_HANDLE
): Promise<EncyclopediaConfig> {
  const ref = doc(db, 'portfolioConfig', 'encyclopedia');
  const cleanPayload: Record<string, string> = {};
  (Object.keys(DEFAULT_ENCYCLOPEDIA_CONFIG) as (keyof EncyclopediaConfig)[]).forEach((k) => {
    cleanPayload[k] = (config[k] ?? DEFAULT_ENCYCLOPEDIA_CONFIG[k]).trim().slice(0, 1800);
  });
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await setDoc(
        ref,
        {
          configType: 'encyclopedia',
          payload: cleanPayload,
          updatedBy: formatAtHandle(adminHandle),
          updatedAt: serverTimestamp(),
          createdAt: (existing.data() as Record<string, unknown>).createdAt ?? serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        configType: 'encyclopedia',
        payload: cleanPayload,
        updatedBy: formatAtHandle(adminHandle),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      window.localStorage.setItem(ENCYCLOPEDIA_CACHE_KEY, JSON.stringify(cleanPayload));
    } catch {
      // Ignore
    }
    return cleanPayload as unknown as EncyclopediaConfig;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portfolioConfig/encyclopedia');
  }
}
