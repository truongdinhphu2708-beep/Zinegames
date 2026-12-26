// Real browser cookie utility with iframe-safe attributes and consent management.
// Non-essential preference cookies are only written when the user accepts cookies.

export type CookieConsentChoice = 'all' | 'necessary' | 'pending';

export const COOKIE_NAMES = {
  consent: 'zine_cookie_consent',
  language: 'zine_lang',
  theme: 'zine_theme',
  profileTheme: 'zine_profile_theme',
  lastVisit: 'zine_last_visit',
} as const;

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

function isSecureContext(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.protocol === 'https:';
}

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function setCookie(
  name: string,
  value: string,
  maxAgeSeconds = ONE_YEAR_SECONDS
): void {
  if (typeof document === 'undefined') return;
  const safeVal = encodeURIComponent(value.slice(0, 200));
  const secureFlag = isSecureContext() ? '; Secure' : '';
  document.cookie = `${name}=${safeVal}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  const secureFlag = isSecureContext() ? '; Secure' : '';
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
}

export function getCookieConsent(): CookieConsentChoice {
  const fromCookie = getCookie(COOKIE_NAMES.consent);
  if (fromCookie === 'all' || fromCookie === 'necessary') return fromCookie;
  try {
    const fromStorage = window.localStorage.getItem(COOKIE_NAMES.consent);
    if (fromStorage === 'all' || fromStorage === 'necessary') return fromStorage;
  } catch {
    // Ignore storage errors
  }
  return 'pending';
}

export function saveCookieConsent(choice: Exclude<CookieConsentChoice, 'pending'>): void {
  setCookie(COOKIE_NAMES.consent, choice, ONE_YEAR_SECONDS);
  try {
    window.localStorage.setItem(COOKIE_NAMES.consent, choice);
  } catch {
    // Ignore storage errors
  }
  if (choice === 'necessary') {
    deleteCookie(COOKIE_NAMES.lastVisit);
  } else {
    setCookie(COOKIE_NAMES.lastVisit, String(Date.now()), 30 * 24 * 60 * 60);
  }
}

export function setPreferenceCookie(
  name: typeof COOKIE_NAMES.language | typeof COOKIE_NAMES.theme | typeof COOKIE_NAMES.profileTheme,
  value: string
): void {
  const consent = getCookieConsent();
  // Language & theme are essential UX preferences if user explicitly toggles them; still honor cookie consent
  if (consent === 'all' || name === COOKIE_NAMES.language) {
    setCookie(name, value, ONE_YEAR_SECONDS);
  }
  try {
    window.localStorage.setItem(name, value);
  } catch {
    // Ignore storage errors
  }
}

export function getPreferenceValue(
  name: typeof COOKIE_NAMES.language | typeof COOKIE_NAMES.theme | typeof COOKIE_NAMES.profileTheme,
  fallback: string
): string {
  const c = getCookie(name);
  if (c) return c;
  try {
    const s = window.localStorage.getItem(name);
    if (s) return s;
  } catch {
    // Ignore storage errors
  }
  return fallback;
}
