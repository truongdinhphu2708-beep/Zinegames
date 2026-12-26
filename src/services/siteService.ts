import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

const VISITOR_UNIQUE_KEY = 'zine_unique_visitor_id_v2';
const SESSION_TAB_KEY = 'zine_session_id_v2';
const VISIT_TRACKED_KEY = 'zine_visit_tracked_day_v2';
const PV_SESSION_KEY = 'zine_pv_counted_v2';
const RATE_LIMIT_KEY = 'zine_last_message_sent_ms_v2';

const ONLINE_WINDOW_MS = 150_000;
const HEARTBEAT_INTERVAL_MS = 60_000;
const COOLDOWN_MS = 30_000;

export type ContactReason =
  | 'explore'
  | 'collaboration'
  | 'games'
  | 'business'
  | 'visiting';

export const CONTACT_REASON_OPTIONS: { value: ContactReason; label: string }[] = [
  { value: 'games', label: 'Hỏi về trò chơi' },
  { value: 'collaboration', label: 'Hợp tác dự án' },
  { value: 'business', label: 'Liên hệ công việc' },
  { value: 'explore', label: 'Góp ý giao diện' },
  { value: 'visiting', label: 'Chào hỏi' },
];

export interface VisitorDailyPoint {
  date: string;
  label: string;
  pageViews: number;
  uniqueVisitors: number;
}

export interface SiteVisitorSnapshot {
  totalUniqueVisitors: number;
  totalPageViews: number;
  todayVisitors: number;
  monthlyVisitors: number;
  onlineVisitors: number;
  recentDaily: VisitorDailyPoint[];
  source: 'live' | 'empty';
}

export interface SiteGameSummary {
  totalPlayers: number | null;
  totalSessions: number;
  totalViews: number;
}

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

function getDateKeys(now = new Date()): { dayKey: string; monthKey: string } {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return { dayKey: `${y}-${m}-${d}`, monthKey: `${y}-${m}` };
}

function formatShortDateLabel(dayKey: string): string {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return dayKey;
  return `${parts[2]}/${parts[1]}`;
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session_0';
  try {
    let id = window.sessionStorage.getItem(SESSION_TAB_KEY);
    if (!id || !/^[a-zA-Z0-9_\-]{8,64}$/.test(id)) {
      id = makeSafeId('sess');
      window.sessionStorage.setItem(SESSION_TAB_KEY, id);
    }
    return id;
  } catch {
    return makeSafeId('sess');
  }
}

function checkIsUniqueVisitorToday(dayKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    let visitorId = window.localStorage.getItem(VISITOR_UNIQUE_KEY);
    const isFirstEver = !visitorId;
    if (!visitorId) {
      visitorId = makeSafeId('vis');
      window.localStorage.setItem(VISITOR_UNIQUE_KEY, visitorId);
    }
    const lastTrackedDay = window.localStorage.getItem(VISIT_TRACKED_KEY);
    if (isFirstEver || lastTrackedDay !== dayKey) {
      window.localStorage.setItem(VISIT_TRACKED_KEY, dayKey);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function wasPageViewCountedThisSession(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (window.sessionStorage.getItem(PV_SESSION_KEY) === '1') return true;
    window.sessionStorage.setItem(PV_SESSION_KEY, '1');
    return false;
  } catch {
    return true;
  }
}

async function incrementTotalStats(incUnique: boolean): Promise<void> {
  const ref = doc(db, 'portfolioStats', 'main');
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        statId: 'main',
        totalPageViews: 1,
        totalUniqueVisitors: 1,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    const raw = snap.data() as Record<string, unknown>;
    const prevPv = typeof raw.totalPageViews === 'number' ? Math.max(0, Math.floor(raw.totalPageViews)) : 0;
    const prevUv =
      typeof raw.totalUniqueVisitors === 'number' ? Math.max(0, Math.floor(raw.totalUniqueVisitors)) : 0;
    const nextPv = Math.min(100_000_000, prevPv + 1);
    const nextUv = Math.min(nextPv, prevUv + (incUnique ? 1 : 0));
    tx.update(ref, {
      totalPageViews: nextPv,
      totalUniqueVisitors: nextUv,
      updatedAt: serverTimestamp(),
    });
  });
}

async function incrementPeriodStats(
  periodId: string,
  kind: 'day' | 'month',
  incUnique: boolean
): Promise<void> {
  const ref = doc(db, 'portfolioDailyStats', periodId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        periodId,
        kind,
        pageViews: 1,
        uniqueVisitors: 1,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    const raw = snap.data() as Record<string, unknown>;
    const prevPv = typeof raw.pageViews === 'number' ? Math.max(0, Math.floor(raw.pageViews)) : 0;
    const prevUv =
      typeof raw.uniqueVisitors === 'number' ? Math.max(0, Math.floor(raw.uniqueVisitors)) : 0;
    const nextPv = Math.min(100_000_000, prevPv + 1);
    const nextUv = Math.min(nextPv, prevUv + (incUnique ? 1 : 0));
    tx.update(ref, {
      pageViews: nextPv,
      uniqueVisitors: nextUv,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function recordSiteVisitOnce(): Promise<void> {
  if (wasPageViewCountedThisSession()) return;
  const { dayKey, monthKey } = getDateKeys();
  const isUnique = checkIsUniqueVisitorToday(dayKey);
  try {
    await Promise.all([
      incrementTotalStats(isUnique),
      incrementPeriodStats(dayKey, 'day', isUnique),
      incrementPeriodStats(monthKey, 'month', isUnique),
    ]);
  } catch {
    // Ignore transient offline or quota errors so UI remains responsive
  }
}

export function startSitePresenceHeartbeat(routePath = '/'): () => void {
  const send = async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const sessionId = getOrCreateSessionId();
    try {
      await setDoc(
        doc(db, 'portfolioPresence', sessionId),
        {
          sessionId,
          path: (routePath || '/').slice(0, 120),
          lastSeenMs: Date.now(),
          lastSeen: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Non-critical presence heartbeat
    }
  };
  void send();
  const timer = window.setInterval(() => void send(), HEARTBEAT_INTERVAL_MS);
  const onVisible = () => {
    if (document.visibilityState === 'visible') void send();
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

export async function fetchSiteVisitorSnapshot(): Promise<SiteVisitorSnapshot> {
  const { dayKey, monthKey } = getDateKeys();
  const cutoffMs = Date.now() - ONLINE_WINDOW_MS;

  const [totalSnap, todaySnap, monthSnap, recentDaysSnap, presenceSnap] = await Promise.all([
    getDoc(doc(db, 'portfolioStats', 'main')),
    getDoc(doc(db, 'portfolioDailyStats', dayKey)),
    getDoc(doc(db, 'portfolioDailyStats', monthKey)),
    getDocs(
      query(
        collection(db, 'portfolioDailyStats'),
        where('kind', '==', 'day'),
        orderBy('periodId', 'desc'),
        limit(7)
      )
    ).catch(async () =>
      getDocs(query(collection(db, 'portfolioDailyStats'), where('pageViews', '>=', 0), limit(30)))
    ),
    getDocs(
      query(collection(db, 'portfolioPresence'), where('lastSeenMs', '>=', cutoffMs), limit(100))
    ).catch(() => null),
  ]);

  const totalData = totalSnap.exists() ? (totalSnap.data() as Record<string, unknown>) : null;
  const todayData = todaySnap.exists() ? (todaySnap.data() as Record<string, unknown>) : null;
  const monthData = monthSnap.exists() ? (monthSnap.data() as Record<string, unknown>) : null;

  const dailyMap = new Map<string, VisitorDailyPoint>();
  recentDaysSnap.docs.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    if (raw.kind !== 'day') return;
    const pid = typeof raw.periodId === 'string' ? raw.periodId : d.id;
    dailyMap.set(pid, {
      date: pid,
      label: formatShortDateLabel(pid),
      pageViews: typeof raw.pageViews === 'number' ? Math.max(0, Math.floor(raw.pageViews)) : 0,
      uniqueVisitors:
        typeof raw.uniqueVisitors === 'number' ? Math.max(0, Math.floor(raw.uniqueVisitors)) : 0,
    });
  });

  const recentDaily: VisitorDailyPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const key = getDateKeys(dt).dayKey;
    recentDaily.push(
      dailyMap.get(key) ?? {
        date: key,
        label: formatShortDateLabel(key),
        pageViews: 0,
        uniqueVisitors: 0,
      }
    );
  }

  const totalPageViews =
    totalData && typeof totalData.totalPageViews === 'number'
      ? Math.max(0, Math.floor(totalData.totalPageViews))
      : 0;
  const totalUniqueVisitors =
    totalData && typeof totalData.totalUniqueVisitors === 'number'
      ? Math.max(0, Math.floor(totalData.totalUniqueVisitors))
      : 0;
  const todayVisitors =
    todayData && typeof todayData.uniqueVisitors === 'number'
      ? Math.max(0, Math.floor(todayData.uniqueVisitors))
      : 0;
  const monthlyVisitors =
    monthData && typeof monthData.uniqueVisitors === 'number'
      ? Math.max(0, Math.floor(monthData.uniqueVisitors))
      : 0;
  const onlineVisitors = presenceSnap ? presenceSnap.docs.length : 0;

  return {
    totalUniqueVisitors,
    totalPageViews,
    todayVisitors,
    monthlyVisitors,
    onlineVisitors,
    recentDaily,
    source: totalPageViews > 0 || onlineVisitors > 0 ? 'live' : 'empty',
  };
}

export async function fetchSiteGameSummary(): Promise<SiteGameSummary> {
  let totalPlayers: number | null = null;
  let totalSessions = 0;
  let totalViews = 0;

  try {
    const [countSnap, statsSnap] = await Promise.all([
      getCountFromServer(query(collection(db, 'leaderboard'), where('bestScore', '>=', 0))).catch(
        () => null
      ),
      getDocs(query(collection(db, 'gameStats'), where('views', '>=', 0), limit(100))).catch(
        () => null
      ),
    ]);
    if (countSnap) totalPlayers = countSnap.data().count;
    if (statsSnap) {
      statsSnap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        totalSessions += typeof raw.plays === 'number' ? Math.max(0, Math.floor(raw.plays)) : 0;
        totalViews += typeof raw.views === 'number' ? Math.max(0, Math.floor(raw.views)) : 0;
      });
    }
  } catch {
    // Keep zero fallback on network failure
  }

  return { totalPlayers, totalSessions, totalViews };
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  link: string;
  reason: ContactReason;
  message: string;
  privacyAccepted: boolean;
  honeypot?: string;
}): Promise<{ id: string }> {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    throw new Error('Yêu cầu không hợp lệ.');
  }
  const name = input.name.trim();
  if (name.length < 1 || name.length > 100) {
    throw new Error('Vui lòng nhập tên của bạn (tối đa 100 ký tự).');
  }
  const email = input.email.trim();
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) {
    throw new Error('Địa chỉ email không đúng định dạng.');
  }
  const link = input.link.trim();
  if (link && (link.length > 300 || !(link.startsWith('https://') || link.startsWith('http://')))) {
    throw new Error('Liên kết cần bắt đầu bằng https:// hoặc http://.');
  }
  const message = input.message.trim();
  if (message.length < 5 || message.length > 1500) {
    throw new Error('Lời nhắn cần có từ 5 đến 1.500 ký tự.');
  }
  if (!input.privacyAccepted) {
    throw new Error('Vui lòng xác nhận đồng ý lưu trữ lời nhắn riêng tư.');
  }
  if (typeof window !== 'undefined') {
    try {
      const lastMs = Number(window.localStorage.getItem(RATE_LIMIT_KEY) || '0');
      const remaining = COOLDOWN_MS - (Date.now() - lastMs);
      if (remaining > 0) {
        throw new Error(`Vui lòng đợi ${Math.ceil(remaining / 1000)} giây trước khi gửi tiếp.`);
      }
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('Vui lòng đợi')) throw e;
    }
  }

  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'portfolioMessages', messageId), {
      id: messageId,
      name: name.slice(0, 100),
      email: email.slice(0, 200),
      link: link.slice(0, 300),
      reason: input.reason,
      message: message.slice(0, 1500),
      privacyAccepted: true,
      status: 'new',
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
      } catch {
        // Ignore storage error
      }
    }
    return { id: messageId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `portfolioMessages/${messageId}`);
  }
}

export type ContactMessageStatus = 'new' | 'read';

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  link: string;
  reason: ContactReason;
  message: string;
  privacyAccepted: boolean;
  status: ContactMessageStatus;
  createdAtMs: number;
}

export async function fetchContactMessages(maxItems = 50): Promise<ContactMessageRecord[]> {
  const path = 'portfolioMessages';
  try {
    const q = query(
      collection(db, 'portfolioMessages'),
      where('createdAtMs', '>=', 0),
      orderBy('createdAtMs', 'desc'),
      limit(Math.max(1, Math.min(100, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const reasonRaw = typeof raw.reason === 'string' ? raw.reason : 'explore';
      const validReasons: ContactReason[] = [
        'explore',
        'collaboration',
        'games',
        'business',
        'visiting',
      ];
      const reason: ContactReason = validReasons.includes(reasonRaw as ContactReason)
        ? (reasonRaw as ContactReason)
        : 'explore';
      return {
        id: typeof raw.id === 'string' ? raw.id : d.id,
        name: typeof raw.name === 'string' ? raw.name : 'Người dùng',
        email: typeof raw.email === 'string' ? raw.email : '',
        link: typeof raw.link === 'string' ? raw.link : '',
        reason,
        message: typeof raw.message === 'string' ? raw.message : '',
        privacyAccepted: Boolean(raw.privacyAccepted),
        status: raw.status === 'read' ? 'read' : 'new',
        createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : 0,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(
  messageId: string,
  status: ContactMessageStatus
): Promise<void> {
  const path = `portfolioMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'portfolioMessages', messageId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(messageId: string): Promise<void> {
  const path = `portfolioMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'portfolioMessages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
