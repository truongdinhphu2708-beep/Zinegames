import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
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
  GameDifficulty,
  GameScoreEntry,
  LeaderboardEntry,
  MinigameAppState,
  OnboardingPreferences,
} from '../types';
import {
  formatAtHandle,
  isDsphuOwner,
  sanitizeHandleForFirestore,
} from './handleUtils';
import { sanitizeOnboardingPreferences, sanitizeWheelStats } from './storage';
import { logSecurityEvent, TRIAL_PLUS_DURATION_MS } from '../services/hubService';

const VALID_AVATARS: AvatarPresetId[] = [
  'indigo',
  'crimson',
  'emerald',
  'amber',
  'slate',
];

const VALID_DIFFICULTIES: GameDifficulty[] = ['easy', 'normal', 'turbo'];

function sanitizeDisplayName(
  raw: string | null | undefined,
  email?: string | null
): string {
  if (email !== undefined) {
    return sanitizeHandleForFirestore(raw, email);
  }
  return formatAtHandle(raw);
}

function sanitizeAvatarPreset(raw: unknown): AvatarPresetId {
  return VALID_AVATARS.includes(raw as AvatarPresetId)
    ? (raw as AvatarPresetId)
    : 'crimson';
}

function sanitizeInt(val: unknown, max: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 0;
  return Math.max(0, Math.min(max, n));
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned.length >= 1 ? cleaned : `id_${Date.now()}`;
}

function toFirestoreOnboarding(prefs: OnboardingPreferences) {
  return {
    completed: Boolean(prefs.completed),
    skipped: Boolean(prefs.skipped),
    completedAtMs:
      typeof prefs.completedAtMs === 'number' && Number.isFinite(prefs.completedAtMs)
        ? Math.floor(prefs.completedAtMs)
        : Date.now(),
    referralSources: prefs.referralSources.slice(0, 8),
    purposes: prefs.purposes.slice(0, 8),
    interestedFeatures: prefs.interestedFeatures.slice(0, 8),
    preferredTheme: prefs.preferredTheme === 'light' ? 'light' : 'dark',
    userGroup: prefs.userGroup,
  };
}

function buildMutableProfileFields(state: MinigameAppState, email?: string | null) {
  const cleanFullName = (state.profile.fullName ?? '').trim().slice(0, 60);
  const fields: Record<string, unknown> = {
    displayName: sanitizeDisplayName(state.profile.name, email),
    ...(cleanFullName ? { fullName: cleanFullName } : {}),
    avatarPreset: sanitizeAvatarPreset(state.profile.avatarPreset),
    theme: state.settings.theme === 'light' ? 'light' : 'dark',
    soundEffects: Boolean(state.settings.soundEffects),
    bgmEnabled: Boolean(state.settings.bgmEnabled),
    coins: sanitizeInt(state.coins, 100000000),
    truckItems: sanitizeInt(state.truckItems, 999),
    banhTrangItems: sanitizeInt(state.banhTrangItems, 999),
    bestScore: sanitizeInt(state.bestScore, 1000000),
    gamesPlayed: sanitizeInt(state.gamesPlayed, 100000),
    totalStars: sanitizeInt(state.totalStars, 10000000),
    updatedAt: serverTimestamp(),
  };
  const cleanOnboarding = sanitizeOnboardingPreferences(state.onboarding);
  if (cleanOnboarding) {
    fields.onboarding = toFirestoreOnboarding(cleanOnboarding);
  }
  if (Array.isArray(state.unlockedGames)) {
    fields.unlockedGames = state.unlockedGames.filter((s) => typeof s === 'string').slice(0, 10);
  }
  if (typeof state.loginStreak === 'number') {
    fields.loginStreak = sanitizeInt(state.loginStreak, 3650);
  }
  if (typeof state.lastCheckInDay === 'string') {
    fields.lastCheckInDay = state.lastCheckInDay.slice(0, 16);
  }
  if (Array.isArray(state.claimedMissions)) {
    fields.claimedMissions = state.claimedMissions.filter((s) => typeof s === 'string').slice(0, 60);
  }
  if (state.language === 'vi' || state.language === 'en') {
    fields.language = state.language;
  }
  if (
    state.profileTheme === 'blue' ||
    state.profileTheme === 'slate' ||
    state.profileTheme === 'midnight' ||
    state.profileTheme === 'emerald'
  ) {
    fields.profileTheme = state.profileTheme;
  }
  if (typeof state.luckyFreeSpinDay === 'string') {
    fields.luckyFreeSpinDay = state.luckyFreeSpinDay.slice(0, 16);
  }
  if (Array.isArray(state.favoriteGames)) {
    fields.favoriteGames = state.favoriteGames.filter((s) => typeof s === 'string').slice(0, 30);
  }
  if (Array.isArray(state.playHistory)) {
    fields.playHistory = state.playHistory.slice(0, 40).map((item) => ({
      gameId: String(item.gameId ?? '').slice(0, 64),
      title: String(item.title ?? '').slice(0, 80),
      playedAtMs: sanitizeInt(item.playedAtMs, Number.MAX_SAFE_INTEGER),
      ...(typeof item.score === 'number' ? { score: sanitizeInt(item.score, 1000000) } : {}),
    }));
  }
  if (typeof state.termsAcceptedVersion === 'string' && state.termsAcceptedVersion) {
    fields.termsAcceptedVersion = state.termsAcceptedVersion.slice(0, 24);
  }
  if (typeof state.termsAcceptedAtMs === 'number' && Number.isFinite(state.termsAcceptedAtMs)) {
    fields.termsAcceptedAtMs = sanitizeInt(state.termsAcceptedAtMs, Number.MAX_SAFE_INTEGER);
  }
  const cleanWheel = sanitizeWheelStats(state.wheelStats);
  if (cleanWheel) {
    fields.wheelStats = cleanWheel;
  }
  return fields;
}

// Never automatically delete existing private account documents; only create if absent or update changed fields.
export async function ensurePrivateAccountDoc(user: User): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}/private/account`;
  const ref = doc(db, 'users', uid, 'private', 'account');
  const email = (user.email ?? '').slice(0, 254);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        email,
        googleLinked: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const data = snap.data() as Record<string, unknown>;
    if (data.email !== email || data.googleLinked !== true) {
      await updateDoc(ref, {
        email,
        googleLinked: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface HydrateUserResult {
  state: MinigameAppState;
  isNewAccount: boolean;
}

export async function hydrateUserFromFirestore(
  user: User,
  localState: MinigameAppState
): Promise<MinigameAppState> {
  const result = await hydrateUserFromFirestoreWithMeta(user, localState);
  return result.state;
}

export async function hydrateUserFromFirestoreWithMeta(
  user: User,
  localState: MinigameAppState
): Promise<HydrateUserResult> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  let isNewAccount = false;

  await ensurePrivateAccountDoc(user);

  let profileData: Record<string, unknown> | null = null;
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      profileData = userSnap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!profileData) {
    isNewAccount = true;
    const initialDisplayName = sanitizeDisplayName(
      user.displayName || localState.profile.name,
      user.email
    );
    const initialFullName = (
      user.displayName ||
      localState.profile.fullName ||
      initialDisplayName.replace(/^@+/, '')
    )
      .trim()
      .slice(0, 60);
    const trialExpiresAtMs = Date.now() + TRIAL_PLUS_DURATION_MS;
    const createPayload: Record<string, unknown> = {
      ownerId: uid,
      displayName: initialDisplayName,
      ...(initialFullName ? { fullName: initialFullName } : {}),
      avatarPreset: sanitizeAvatarPreset(localState.profile.avatarPreset),
      theme: localState.settings.theme === 'light' ? 'light' : 'dark',
      soundEffects: Boolean(localState.settings.soundEffects),
      bgmEnabled: Boolean(localState.settings.bgmEnabled),
      coins: sanitizeInt(localState.coins, 100000000),
      truckItems: sanitizeInt(localState.truckItems, 999),
      banhTrangItems: sanitizeInt(localState.banhTrangItems, 999),
      bestScore: sanitizeInt(localState.bestScore, 1000000),
      gamesPlayed: sanitizeInt(localState.gamesPlayed, 100000),
      totalStars: sanitizeInt(localState.totalStars, 10000000),
      trialPlusExpiresAtMs: trialExpiresAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (localState.termsAcceptedVersion) {
      createPayload.termsAcceptedVersion = localState.termsAcceptedVersion.slice(0, 24);
    }
    if (typeof localState.termsAcceptedAtMs === 'number') {
      createPayload.termsAcceptedAtMs = sanitizeInt(localState.termsAcceptedAtMs, Number.MAX_SAFE_INTEGER);
    }
    const cleanLocalWheel = sanitizeWheelStats(localState.wheelStats);
    if (cleanLocalWheel) {
      createPayload.wheelStats = cleanLocalWheel;
    }

    try {
      await setDoc(userRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    profileData = createPayload;

    // Anti-spam check for rapid multi-account creation from the same IP
    try {
      const idToken = await user.getIdToken().catch(() => '');
      const resp = await fetch('/api/security/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({ eventType: 'spam_account' }),
      });
      if (resp.ok) {
        const reportData = (await resp.json()) as { spamDetected?: boolean; recentCount?: number };
        if (reportData.spamDetected) {
          await logSecurityEvent({
            ownerId: uid,
            displayName: initialDisplayName,
            eventType: 'spam_account',
            severity: 'high',
            detail: `Phát hiện tạo nhiều tài khoản mới liên tiếp (${reportData.recentCount ?? 3} tài khoản trong 10 phút).`,
          });
        }
      }
    } catch {
      // Non-blocking security report
    }
  } else {
    // Preserve existing user document completely — never delete user account docs!
    const existingDisplayName =
      typeof profileData.displayName === 'string' && profileData.displayName.trim().length > 0
        ? profileData.displayName
        : user.displayName || localState.profile.name;
    const normalizedDisplayName = sanitizeDisplayName(existingDisplayName, user.email);

    const hasRemoteCoins = typeof profileData.coins === 'number' && Number.isInteger(profileData.coins);
    const hasRemoteTruck = typeof profileData.truckItems === 'number' && Number.isInteger(profileData.truckItems);
    const hasRemoteBanhTrang =
      typeof profileData.banhTrangItems === 'number' && Number.isInteger(profileData.banhTrangItems);

    const remoteBest = sanitizeInt(profileData.bestScore, 1000000);
    const remoteGames = sanitizeInt(profileData.gamesPlayed, 100000);
    const remoteStars = sanitizeInt(profileData.totalStars, 10000000);

    const mergedBest = Math.max(remoteBest, sanitizeInt(localState.bestScore, 1000000));
    const mergedGames = Math.max(remoteGames, sanitizeInt(localState.gamesPlayed, 100000));
    const mergedStars = Math.max(remoteStars, sanitizeInt(localState.totalStars, 10000000));

    const preferLocalWallet = localState.gamesPlayed > remoteGames;
    const mergedCoins = hasRemoteCoins
      ? preferLocalWallet
        ? Math.max(sanitizeInt(profileData.coins, 100000000), sanitizeInt(localState.coins, 100000000))
        : sanitizeInt(profileData.coins, 100000000)
      : sanitizeInt(localState.coins, 100000000);

    const mergedTruck = hasRemoteTruck
      ? preferLocalWallet
        ? Math.max(sanitizeInt(profileData.truckItems, 999), sanitizeInt(localState.truckItems, 999))
        : sanitizeInt(profileData.truckItems, 999)
      : sanitizeInt(localState.truckItems, 999);

    const mergedBanhTrang = hasRemoteBanhTrang
      ? preferLocalWallet
        ? Math.max(sanitizeInt(profileData.banhTrangItems, 999), sanitizeInt(localState.banhTrangItems, 999))
        : sanitizeInt(profileData.banhTrangItems, 999)
      : sanitizeInt(localState.banhTrangItems, 999);

    const remoteNameChangedAtMs =
      profileData.nameChangedAt &&
      typeof (profileData.nameChangedAt as { toMillis?: () => number }).toMillis === 'function'
        ? (profileData.nameChangedAt as { toMillis: () => number }).toMillis()
        : undefined;

    const existingRawName =
      typeof profileData.displayName === 'string' ? profileData.displayName.trim() : '';
    const isCooldownActive = Boolean(
      remoteNameChangedAtMs && Date.now() - remoteNameChangedAtMs < 604800000
    );
    const isRestoringDsphu =
      isDsphuOwner(user.email, true) && normalizedDisplayName === '@dsphu';
    const rawNeedsNameMigration = existingRawName !== normalizedDisplayName;
    const canMigrateName =
      rawNeedsNameMigration &&
      (isRestoringDsphu || !isCooldownActive || !existingRawName);
    const targetPatchDisplayName = canMigrateName ? normalizedDisplayName : existingRawName;

    const remoteOnboarding = sanitizeOnboardingPreferences(profileData.onboarding);
    const localOnboarding = sanitizeOnboardingPreferences(localState.onboarding);
    const needsOnboardingAttach = !remoteOnboarding && Boolean(localOnboarding?.completed);

    const needsMigrationOrMerge =
      canMigrateName ||
      !hasRemoteCoins ||
      !hasRemoteTruck ||
      !hasRemoteBanhTrang ||
      typeof profileData.bgmEnabled !== 'boolean' ||
      typeof profileData.soundEffects !== 'boolean' ||
      !VALID_AVATARS.includes(profileData.avatarPreset as AvatarPresetId) ||
      (profileData.theme !== 'light' && profileData.theme !== 'dark') ||
      mergedBest !== remoteBest ||
      mergedGames !== remoteGames ||
      mergedStars !== remoteStars ||
      needsOnboardingAttach;

    const resolvedPreset = sanitizeAvatarPreset(
      profileData.avatarPreset ?? localState.profile.avatarPreset
    );
    const resolvedTheme =
      profileData.theme === 'light' || profileData.theme === 'dark'
        ? profileData.theme
        : localState.settings.theme === 'light'
        ? 'light'
        : 'dark';
    const resolvedSfx =
      typeof profileData.soundEffects === 'boolean'
        ? profileData.soundEffects
        : Boolean(localState.settings.soundEffects);
    const resolvedBgm =
      typeof profileData.bgmEnabled === 'boolean'
        ? profileData.bgmEnabled
        : Boolean(localState.settings.bgmEnabled);

    if (needsMigrationOrMerge) {
      const patched: Record<string, unknown> = {
        displayName: targetPatchDisplayName,
        avatarPreset: resolvedPreset,
        theme: resolvedTheme,
        soundEffects: resolvedSfx,
        bgmEnabled: resolvedBgm,
        coins: mergedCoins,
        truckItems: mergedTruck,
        banhTrangItems: mergedBanhTrang,
        bestScore: mergedBest,
        gamesPlayed: mergedGames,
        totalStars: mergedStars,
        updatedAt: serverTimestamp(),
      };
      if (needsOnboardingAttach && localOnboarding) {
        patched.onboarding = toFirestoreOnboarding(localOnboarding);
      }
      if (canMigrateName && !isRestoringDsphu && targetPatchDisplayName !== existingRawName) {
        patched.nameChangedAt = serverTimestamp();
      }
      try {
        await updateDoc(userRef, patched);
        profileData = { ...profileData, ...patched };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }
  }

  const scoresPath = `users/${uid}/scores`;
  let remoteScores: GameScoreEntry[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'scores'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    remoteScores = snap.docs
      .map((d) => {
        const raw = d.data();
        const diff = VALID_DIFFICULTIES.includes(raw.difficulty as GameDifficulty)
          ? (raw.difficulty as GameDifficulty)
          : 'normal';
        return {
          id: d.id,
          difficulty: diff,
          score: sanitizeInt(raw.score, 1000000),
          starsCaught: sanitizeInt(raw.starsCaught, 100000),
          maxCombo: sanitizeInt(raw.maxCombo, 10000),
          durationSec: sanitizeInt(raw.durationSec, 86400),
          playedAt: sanitizeInt(raw.playedAtMs, Number.MAX_SAFE_INTEGER),
        };
      })
      .sort((a, b) => b.playedAt - a.playedAt)
      .slice(0, 30);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, scoresPath);
  }

  // Merge remote & local scores by id so nothing is lost across devices
  const scoreMap = new Map<string, GameScoreEntry>();
  remoteScores.forEach((item) => scoreMap.set(item.id, item));
  localState.scores.forEach((item) => {
    if (!scoreMap.has(item.id)) scoreMap.set(item.id, item);
  });
  const combinedScores = Array.from(scoreMap.values())
    .sort((a, b) => b.playedAt - a.playedAt)
    .slice(0, 30);

  const remoteNameChangedMs =
    profileData.nameChangedAt &&
    typeof (profileData.nameChangedAt as { toMillis?: () => number }).toMillis === 'function'
      ? (profileData.nameChangedAt as { toMillis: () => number }).toMillis()
      : typeof localState.profile.nameChangedAt === 'number' &&
        profileData.nameChangedAt !== undefined
      ? localState.profile.nameChangedAt
      : undefined;

  const resolvedFullName =
    typeof profileData.fullName === 'string' && profileData.fullName.trim().length > 0
      ? profileData.fullName.trim().slice(0, 60)
      : localState.profile.fullName?.trim().slice(0, 60) ||
        (user.displayName ?? '').trim().slice(0, 60) ||
        undefined;

  const mergedState: MinigameAppState = {
    installed: localState.installed,
    profile: {
      name: sanitizeDisplayName(
        (profileData.displayName as string | undefined) || user.displayName,
        user.email
      ),
      fullName: resolvedFullName,
      avatarPreset: sanitizeAvatarPreset(profileData.avatarPreset),
      avatarImage: localState.profile.avatarImage || user.photoURL || undefined,
      nameChangedAt: remoteNameChangedMs,
    },
    settings: {
      theme: profileData.theme === 'light' ? 'light' : 'dark',
      soundEffects:
        typeof profileData.soundEffects === 'boolean'
          ? profileData.soundEffects
          : localState.settings.soundEffects,
      bgmEnabled:
        typeof profileData.bgmEnabled === 'boolean'
          ? profileData.bgmEnabled
          : localState.settings.bgmEnabled,
    },
    coins: sanitizeInt(profileData.coins, 100000000),
    truckItems: sanitizeInt(profileData.truckItems, 999),
    banhTrangItems: sanitizeInt(profileData.banhTrangItems, 999),
    bestScore: Math.max(sanitizeInt(profileData.bestScore, 1000000), localState.bestScore),
    gamesPlayed: Math.max(sanitizeInt(profileData.gamesPlayed, 100000), localState.gamesPlayed),
    totalStars: Math.max(sanitizeInt(profileData.totalStars, 10000000), localState.totalStars),
    scores: combinedScores,
    onboarding:
      sanitizeOnboardingPreferences(profileData.onboarding) ??
      sanitizeOnboardingPreferences(localState.onboarding),
    unlockedGames: Array.isArray(profileData.unlockedGames)
      ? Array.from(
          new Set([
            ...(profileData.unlockedGames as string[]).filter((s) => typeof s === 'string'),
            ...(localState.unlockedGames ?? []),
          ])
        ).slice(0, 10)
      : localState.unlockedGames ?? [],
    loginStreak: Math.max(sanitizeInt(profileData.loginStreak, 3650), sanitizeInt(localState.loginStreak, 3650)),
    lastCheckInDay:
      typeof profileData.lastCheckInDay === 'string' && profileData.lastCheckInDay
        ? profileData.lastCheckInDay.slice(0, 16)
        : localState.lastCheckInDay ?? '',
    claimedMissions: Array.isArray(profileData.claimedMissions)
      ? Array.from(
          new Set([
            ...(profileData.claimedMissions as string[]).filter((s) => typeof s === 'string'),
            ...(localState.claimedMissions ?? []),
          ])
        ).slice(0, 60)
      : localState.claimedMissions ?? [],
    language:
      profileData.language === 'en' || profileData.language === 'vi'
        ? profileData.language
        : localState.language ?? 'vi',
    profileTheme:
      profileData.profileTheme === 'blue' ||
      profileData.profileTheme === 'slate' ||
      profileData.profileTheme === 'midnight' ||
      profileData.profileTheme === 'emerald'
        ? profileData.profileTheme
        : localState.profileTheme ?? 'blue',
    luckyFreeSpinDay:
      typeof profileData.luckyFreeSpinDay === 'string'
        ? profileData.luckyFreeSpinDay.slice(0, 16)
        : localState.luckyFreeSpinDay ?? '',
    favoriteGames: Array.isArray(profileData.favoriteGames)
      ? (profileData.favoriteGames as string[]).filter((s) => typeof s === 'string').slice(0, 30)
      : localState.favoriteGames ?? [],
    playHistory: Array.isArray(profileData.playHistory)
      ? (profileData.playHistory as MinigameAppState['playHistory'])?.slice(0, 40) ?? []
      : localState.playHistory ?? [],
    trialPlusExpiresAtMs:
      typeof profileData.trialPlusExpiresAtMs === 'number' && Number.isFinite(profileData.trialPlusExpiresAtMs)
        ? Math.max(0, Math.floor(profileData.trialPlusExpiresAtMs))
        : undefined,
    termsAcceptedVersion:
      typeof profileData.termsAcceptedVersion === 'string' && profileData.termsAcceptedVersion
        ? profileData.termsAcceptedVersion.slice(0, 24)
        : localState.termsAcceptedVersion,
    termsAcceptedAtMs:
      typeof profileData.termsAcceptedAtMs === 'number' && Number.isFinite(profileData.termsAcceptedAtMs)
        ? Math.max(0, Math.floor(profileData.termsAcceptedAtMs))
        : localState.termsAcceptedAtMs,
    wheelStats: sanitizeWheelStats(profileData.wheelStats) ?? sanitizeWheelStats(localState.wheelStats),
  };

  await syncLeaderboardEntry(uid, mergedState, false, user.email).catch(() => {});
  return { state: mergedState, isNewAccount };
}

export async function syncLeaderboardEntry(
  uid: string,
  state: MinigameAppState,
  allowReset = false,
  email?: string | null
): Promise<void> {
  const path = `leaderboard/${uid}`;
  const ref = doc(db, 'leaderboard', uid);
  const maxComboFromScores = state.scores.reduce(
    (acc, item) => Math.max(acc, sanitizeInt(item.maxCombo, 10000)),
    0
  );
  const displayName = sanitizeDisplayName(state.profile.name, email);
  const avatarPreset = sanitizeAvatarPreset(state.profile.avatarPreset);
  const bestScore = sanitizeInt(state.bestScore, 1000000);
  const gamesPlayed = sanitizeInt(state.gamesPlayed, 100000);
  const totalStars = sanitizeInt(state.totalStars, 10000000);

  let existing: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      existing = snap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    if (!existing) {
      await setDoc(ref, {
        ownerId: uid,
        displayName,
        avatarPreset,
        bestScore,
        maxCombo: maxComboFromScores,
        gamesPlayed,
        totalStars,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const prevBest = sanitizeInt(existing.bestScore, 1000000);
    const prevCombo = sanitizeInt(existing.maxCombo, 10000);
    const prevGames = sanitizeInt(existing.gamesPlayed, 100000);
    const prevStars = sanitizeInt(existing.totalStars, 10000000);

    await updateDoc(ref, {
      displayName,
      avatarPreset,
      bestScore: allowReset ? bestScore : Math.max(prevBest, bestScore),
      maxCombo: allowReset ? maxComboFromScores : Math.max(prevCombo, maxComboFromScores),
      gamesPlayed: allowReset ? gamesPlayed : Math.max(prevGames, gamesPlayed),
      totalStars: allowReset ? totalStars : Math.max(prevStars, totalStars),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboardTop(
  maxEntries = 25
): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('bestScore', '>=', 0),
      orderBy('bestScore', 'desc'),
      limit(maxEntries)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data();
      const role =
        raw.role === 'admin' || raw.role === 'editor' || raw.role === 'member'
          ? raw.role
          : 'member';
      const accountStatus = raw.accountStatus === 'locked' ? 'locked' : 'active';
      return {
        uid: d.id,
        displayName: sanitizeDisplayName(raw.displayName as string | undefined),
        avatarPreset: sanitizeAvatarPreset(raw.avatarPreset),
        bestScore: sanitizeInt(raw.bestScore, 1000000),
        maxCombo: sanitizeInt(raw.maxCombo, 10000),
        gamesPlayed: sanitizeInt(raw.gamesPlayed, 100000),
        totalStars: sanitizeInt(raw.totalStars, 10000000),
        role,
        accountStatus,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeLeaderboardTop(
  maxEntries: number,
  onChange: (entries: LeaderboardEntry[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('bestScore', '>=', 0),
    orderBy('bestScore', 'desc'),
    limit(maxEntries)
  );
  return onSnapshot(
    q,
    (snap) => {
      const entries: LeaderboardEntry[] = snap.docs.map((d) => {
        const raw = d.data();
        const role =
          raw.role === 'admin' || raw.role === 'editor' || raw.role === 'member'
            ? raw.role
            : 'member';
        const accountStatus = raw.accountStatus === 'locked' ? 'locked' : 'active';
        return {
          uid: d.id,
          displayName: sanitizeDisplayName(raw.displayName as string | undefined),
          avatarPreset: sanitizeAvatarPreset(raw.avatarPreset),
          bestScore: sanitizeInt(raw.bestScore, 1000000),
          maxCombo: sanitizeInt(raw.maxCombo, 10000),
          gamesPlayed: sanitizeInt(raw.gamesPlayed, 100000),
          totalStars: sanitizeInt(raw.totalStars, 10000000),
          role,
          accountStatus,
        };
      });
      onChange(entries);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

async function writeUserProfileSafe(
  uid: string,
  state: MinigameAppState,
  email?: string | null,
  markNameChanged = false,
  extraFields?: Record<string, unknown>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const fields: Record<string, unknown> = {
    ...buildMutableProfileFields(state, email),
    ...(extraFields ?? {}),
  };

  let snapData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      snapData = snap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    const createPayload: Record<string, unknown> = {
      ownerId: uid,
      ...fields,
      trialPlusExpiresAtMs:
        typeof state.trialPlusExpiresAtMs === 'number' && Number.isFinite(state.trialPlusExpiresAtMs)
          ? Math.max(0, Math.floor(state.trialPlusExpiresAtMs))
          : Date.now() + TRIAL_PLUS_DURATION_MS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    delete createPayload.nameChangedAt;
    try {
      await setDoc(ref, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  const existingName =
    typeof snapData.displayName === 'string' ? snapData.displayName.trim() : '';
  const targetName = String(fields.displayName ?? '');
  const existingFull =
    typeof snapData.fullName === 'string' ? snapData.fullName.trim() : '';
  const targetFull =
    typeof fields.fullName === 'string' ? fields.fullName.trim() : existingFull;
  if (!('fullName' in fields) && existingFull) {
    fields.fullName = existingFull;
  }

  const handleChanged = targetName !== existingName;
  const fullChanged = targetFull !== existingFull;
  const dsphuRestoring =
    isDsphuOwner(email, true) && targetName === '@dsphu' && !fullChanged;
  const existingChangedAtMs =
    snapData.nameChangedAt &&
    typeof (snapData.nameChangedAt as { toMillis?: () => number }).toMillis === 'function'
      ? (snapData.nameChangedAt as { toMillis: () => number }).toMillis()
      : 0;
  const isCooldownActive = Boolean(
    existingChangedAtMs && Date.now() - existingChangedAtMs < 604800000
  );

  if (handleChanged || fullChanged) {
    if (dsphuRestoring) {
      // Rules allow @dsphu owner to restore '@dsphu' without touching nameChangedAt
    } else if (markNameChanged && !isCooldownActive) {
      fields.nameChangedAt = serverTimestamp();
    } else {
      if (
        handleChanged &&
        existingName.length >= 1 &&
        existingName.length <= 80 &&
        (existingName.toLowerCase() !== '@dsphu' || isDsphuOwner(email, true))
      ) {
        fields.displayName = existingName;
      } else if (handleChanged && !isCooldownActive) {
        fields.nameChangedAt = serverTimestamp();
      }
      if (fullChanged) {
        if (existingFull) {
          fields.fullName = existingFull;
        } else {
          delete fields.fullName;
        }
      }
    }
  }

  try {
    await updateDoc(ref, fields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncUserStateToFirestore(
  uid: string,
  state: MinigameAppState,
  email?: string | null,
  markNameChanged = false
): Promise<void> {
  await writeUserProfileSafe(uid, state, email, markNameChanged);
  await syncLeaderboardEntry(uid, state, false, email).catch(() => {});
}

export async function saveGameRunToFirestore(
  uid: string,
  entry: GameScoreEntry,
  nextState: MinigameAppState,
  email?: string | null
): Promise<void> {
  const scoreId = sanitizeDocId(entry.id);
  const scorePath = `users/${uid}/scores/${scoreId}`;
  const scoreRef = doc(db, 'users', uid, 'scores', scoreId);

  try {
    await setDoc(scoreRef, {
      ownerId: uid,
      difficulty: VALID_DIFFICULTIES.includes(entry.difficulty)
        ? entry.difficulty
        : 'normal',
      score: sanitizeInt(entry.score, 1000000),
      starsCaught: sanitizeInt(entry.starsCaught, 100000),
      maxCombo: sanitizeInt(entry.maxCombo, 10000),
      durationSec: sanitizeInt(entry.durationSec, 86400),
      playedAtMs: Math.max(0, Math.floor(entry.playedAt)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, scorePath);
  }

  await writeUserProfileSafe(uid, nextState, email, false);
  await syncLeaderboardEntry(uid, nextState, false, email).catch(() => {});
}

export async function deleteScoreFromFirestore(
  uid: string,
  scoreId: string
): Promise<void> {
  const safeId = sanitizeDocId(scoreId);
  const path = `users/${uid}/scores/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'scores', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function resetScoresInFirestore(
  uid: string,
  nextState: MinigameAppState,
  email?: string | null
): Promise<void> {
  const scoresPath = `users/${uid}/scores`;
  try {
    const q = query(
      collection(db, 'users', uid, 'scores'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, scoresPath);
  }

  await writeUserProfileSafe(uid, nextState, email, false, {
    bestScore: 0,
    gamesPlayed: 0,
    totalStars: 0,
  });

  await syncLeaderboardEntry(uid, nextState, true, email).catch(() => {});
}
