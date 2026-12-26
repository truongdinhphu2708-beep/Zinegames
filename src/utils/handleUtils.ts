export const DEVELOPER_HANDLE = '@dsphu';
export const DEVELOPER_EMAIL = 'truongdinhphu2708@gmail.com';
export const ADMIN_EMAILS = [
  'truongdinhphu2708@gmail.com',
  'dsphustudio27@gmail.com',
] as const;

export const NAME_CHANGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export function isDsphuOwner(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  if (emailVerified === false) return false;
  return (email ?? '').trim().toLowerCase() === DEVELOPER_EMAIL;
}

export function isWebAdmin(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  if (emailVerified === false) return false;
  const normalized = (email ?? '').trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function getRemainingRenameWait(
  nameChangedAt?: number,
  now = Date.now()
): {
  locked: boolean;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
} {
  if (
    typeof nameChangedAt !== 'number' ||
    !Number.isFinite(nameChangedAt) ||
    nameChangedAt <= 0
  ) {
    return { locked: false, remainingMs: 0, remainingDays: 0, remainingHours: 0 };
  }
  const elapsed = Math.max(0, now - nameChangedAt);
  const remainingMs = Math.max(0, NAME_CHANGE_COOLDOWN_MS - elapsed);
  if (remainingMs <= 0) {
    return { locked: false, remainingMs: 0, remainingDays: 0, remainingHours: 0 };
  }
  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  return { locked: true, remainingMs, remainingDays, remainingHours };
}

export function sanitizeSafeUrl(
  raw: string | null | undefined,
  fallback = ''
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed.slice(0, 800);
  }
  return fallback;
}

export function isMediaRef(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string') return false;
  return /^media:\/\/[a-zA-Z0-9_\-]+$/.test(raw.trim());
}

export function sanitizeMediaOrSafeUrl(
  raw: string | null | undefined,
  fallback = ''
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  if (isMediaRef(trimmed)) {
    return trimmed.slice(0, 800);
  }
  return sanitizeSafeUrl(trimmed, fallback);
}

export function sanitizeSlugId(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return normalized || `game-${Date.now()}`;
}

export function formatAtHandle(
  rawName: string | null | undefined,
  email?: string | null
): string {
  const cleaned = (rawName ?? '').trim();

  if (isDsphuOwner(email, true)) {
    const lower = cleaned.toLowerCase();
    if (
      !cleaned ||
      cleaned === 'Người chơi' ||
      lower === '@nguoichoi' ||
      lower === 'dsphu' ||
      lower === '@dsphu' ||
      lower === '@truongdinhphu2708'
    ) {
      return DEVELOPER_HANDLE;
    }
  }

  const withoutAt = cleaned.replace(/^@+/, '').trim();
  if (!withoutAt) {
    return isDsphuOwner(email, true) ? DEVELOPER_HANDLE : '@nguoichoi';
  }
  return `@${withoutAt}`.slice(0, 80);
}

export function sanitizeHandleForFirestore(
  rawName: string | null | undefined,
  email?: string | null
): string {
  const formatted = formatAtHandle(rawName, email);
  if (
    formatted.toLowerCase() === DEVELOPER_HANDLE &&
    !isDsphuOwner(email, true)
  ) {
    const emailLocal = (email ?? '')
      .split('@')[0]
      ?.replace(/[^a-zA-Z0-9_.\-]/g, '')
      .trim();
    if (emailLocal && emailLocal.toLowerCase() !== 'dsphu') {
      return `@${emailLocal}`.slice(0, 80);
    }
    return '@nguoichoi';
  }
  return formatted;
}

export function isDeveloperHandle(
  handleOrName: string | null | undefined,
  email?: string | null
): boolean {
  if (email !== undefined && email !== null && email.trim() !== '') {
    if (isDsphuOwner(email, true)) return true;
    return false;
  }
  const formatted = formatAtHandle(handleOrName).toLowerCase();
  return formatted === DEVELOPER_HANDLE;
}

export function getHandleInitials(handleOrName: string | null | undefined): string {
  const raw = (handleOrName ?? '').replace(/^@+/, '').trim();
  if (!raw) return 'ZN';
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (
      (parts[parts.length - 2][0]?.toUpperCase() ?? '') +
      (parts[parts.length - 1][0]?.toUpperCase() ?? '')
    );
  }
  return raw.slice(0, 2).toUpperCase();
}
