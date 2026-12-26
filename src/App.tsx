import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { ArrowLeft, Crown, Gamepad2, LogOut, Settings, ShieldCheck } from 'lucide-react';
import { AdminPanel, AdminTab } from './components/AdminPanel';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { DsphuProfilePage } from './components/DsphuProfilePage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventsAndBulletinPage } from './components/EventsAndBulletinPage';
import { GameDetailModal } from './components/GameDetailModal';
import { GameHubSection } from './components/GameHubSection';
import { CurtainState, PageCurtainTransition } from './components/InteractiveControls';
import { installMobileFullscreenLandscapeSync } from './components/LandscapeGameViewport';
import { LuckyWheelGame } from './components/LuckyWheelGame';
import { OnboardingWizard } from './components/OnboardingWizard';
import { PlusMembershipPage } from './components/PlusMembershipPage';
import { PromoCodeModal } from './components/PromoCodeModal';
import { RiverBoatGame } from './components/RiverBoatGame';
import { SeasonalDecoration } from './components/SeasonalDecoration';
import { SettingsView } from './components/SettingsView';
import { StarCatcherGame } from './components/StarCatcherGame';
import { TermsOfServiceModal } from './components/TermsOfServiceModal';
import { VietnameseQuizModal } from './components/VietnameseQuizModal';
import { ZineStudioLanding } from './components/ZineStudioLanding';
import { GameUserReview } from './data/gameCatalog';
import { createEmptyMinigameState, INITIAL_MINIGAME_STATE } from './data/initialData';
import { auth, signInWithGoogle, signOutGoogle } from './firebase';
import { LanguageProvider, useLanguage } from './i18n/translations';
import {
  DAILY_CHECK_IN_REWARDS,
  GAME_UNLOCK_COST_COINS,
  WHEEL_TITLES,
  createDefaultWheelStats,
  fetchBulletins,
  fetchMyMemberBadge,
  fetchMyPlusRequests,
  fetchPlusPreviews,
  fetchPublicMemberBadges,
  getTodayKey,
  getVietnamWeekKey,
  getYesterdayKey,
  hasAnyPlusAccess,
  isBadgePlusActive,
  isGameUnlocked,
  syncWheelLeaderboard,
} from './services/hubService';
import {
  fetchEncyclopediaConfig,
  fetchPublicVouchers,
  fetchUserRedemptions,
  loadCachedEncyclopediaConfig,
  RedeemResult,
} from './services/promoService';
import {
  AppSection,
  BulletinPost,
  EncyclopediaConfig,
  GameDifficulty,
  GameScoreEntry,
  GameSettings,
  GameStats,
  LanguageCode,
  MemberBadge,
  MinigameAppState,
  OnboardingPreferences,
  PlayHistoryItem,
  PlayerProfile,
  PlusPreviewItem,
  PlusRequest,
  PortalGameId,
  ProfileThemeId,
  PromoCodeRecord,
  RedeemedGiftRecord,
  SitePortalConfig,
  SupportItemId,
  TERMS_VERSION,
  WheelMissionDef,
} from './types';
import {
  buildShopItemsMap,
  createGlobalCatalogReview,
  deleteGlobalCatalogReview,
  fetchCatalogGamesFromFirestore,
  fetchGlobalCatalogReviews,
  fetchSiteConfig,
  GlobalCatalogReview,
  loadCachedCatalogGames,
  loadCachedSiteConfig,
  mergeCatalogWithOverrides,
} from './utils/adminSync';
import {
  deleteScoreFromFirestore,
  hydrateUserFromFirestoreWithMeta,
  resetScoresInFirestore,
  saveGameRunToFirestore,
  syncUserStateToFirestore,
} from './utils/firestoreSync';
import {
  loadCachedGameStats,
  recordGameStatDelta,
  subscribeGameStats,
} from './utils/gameStatsSync';
import { isWebAdmin } from './utils/handleUtils';
import { subscribeCustomMediaAssets } from './utils/mediaLibrary';
import { playUiSound, setSoundEffectsEnabled } from './utils/soundEffects';
import { loadPlayerState, savePlayerState } from './utils/storage';

const WELCOME_AUTO_SHOWN_KEY = 'zine_welcome_guide_v3_seen';
const TERMS_STORAGE_KEY = 'zine_terms_accepted_v1';

function AppContent() {
  const { lang, t } = useLanguage();
  const [section, setSection] = useState<AppSection>('home');
  const [activeGame, setActiveGame] = useState<PortalGameId | null>(null);
  const [detailGameId, setDetailGameId] = useState<string | null>(null);
  const [playerState, setPlayerState] = useState<MinigameAppState>(INITIAL_MINIGAME_STATE);
  const playerStateRef = useRef<MinigameAppState>(INITIAL_MINIGAME_STATE);
  playerStateRef.current = playerState;

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const googleUserRef = useRef<User | null>(null);
  googleUserRef.current = googleUser;

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [siteConfig, setSiteConfig] = useState<SitePortalConfig>(() => loadCachedSiteConfig());
  const [catalogOverrides, setCatalogOverrides] = useState(() => loadCachedCatalogGames());
  const [globalReviews, setGlobalReviews] = useState<GlobalCatalogReview[]>([]);
  const [gameStatsById, setGameStatsById] = useState<Record<string, GameStats>>(() =>
    loadCachedGameStats()
  );
  const [favoriteGameIds, setFavoriteGameIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('zine_favorites_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('zine_theme_mode_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [curtain, setCurtain] = useState<CurtainState>({ active: false, label: '', imageSrc: null });
  const curtainTimerRef = useRef<number[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
    try {
      window.localStorage.setItem('zine_theme_mode_v1', themeMode);
    } catch {
      // Ignore storage errors
    }
  }, [themeMode]);

  useEffect(() => {
    return () => {
      curtainTimerRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    playUiSound('tap');
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const runWithCurtain = useCallback(
    (label: string, imageSrc: string | null | undefined, action: () => void) => {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        action();
        return;
      }
      curtainTimerRef.current.forEach((id) => window.clearTimeout(id));
      curtainTimerRef.current = [];
      setCurtain({ active: true, label, imageSrc: imageSrc ?? null });
      const t1 = window.setTimeout(() => {
        action();
      }, 220);
      const t2 = window.setTimeout(() => {
        setCurtain((prev) => ({ ...prev, active: false }));
      }, 420);
      curtainTimerRef.current = [t1, t2];
    },
    []
  );

  const [autoStartKey, setAutoStartKey] = useState(0);
  const [adminEditGameId, setAdminEditGameId] = useState<string | null>(null);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [encyclopediaConfig, setEncyclopediaConfig] = useState<EncyclopediaConfig>(() =>
    loadCachedEncyclopediaConfig()
  );
  const [publicVouchers, setPublicVouchers] = useState<PromoCodeRecord[]>([]);
  const [ownedRedemptions, setOwnedRedemptions] = useState<RedeemedGiftRecord[]>([]);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoModalInitialCode, setPromoModalInitialCode] = useState('');
  const [vietnamQuizOpen, setVietnamQuizOpen] = useState(false);
  const [bulletins, setBulletins] = useState<BulletinPost[]>([]);
  const [publicMemberBadges, setPublicMemberBadges] = useState<MemberBadge[]>([]);
  const [myMemberBadge, setMyMemberBadge] = useState<MemberBadge | null>(null);
  const [myPlusRequests, setMyPlusRequests] = useState<PlusRequest[]>([]);
  const [plusPreviews, setPlusPreviews] = useState<PlusPreviewItem[]>([]);
  const [cookieBannerKey, setCookieBannerKey] = useState(0);
  const [cookieForceShow, setCookieForceShow] = useState(false);
  const [termsAcceptedLocal, setTermsAcceptedLocal] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(TERMS_STORAGE_KEY) === TERMS_VERSION;
    } catch {
      return false;
    }
  });
  const [termsDeclined, setTermsDeclined] = useState(false);
  const [termsManualOpen, setTermsManualOpen] = useState(false);

  const isAdmin = useMemo(() => isWebAdmin(googleUser?.email), [googleUser?.email]);
  const featuredPlusMembers = useMemo(
    () => publicMemberBadges.filter((b) => b.featuredOnHome && isBadgePlusActive(b)),
    [publicMemberBadges]
  );

  const shopItemsOverride = useMemo(() => buildShopItemsMap(siteConfig), [siteConfig]);

  const catalogGames = useMemo(
    () => mergeCatalogWithOverrides(catalogOverrides, siteConfig.hiddenGameIds),
    [catalogOverrides, siteConfig.hiddenGameIds]
  );

  const globalReviewsByGame = useMemo(() => {
    const grouped: Record<string, GameUserReview[]> = {};
    for (const review of globalReviews) {
      if (!grouped[review.gameId]) {
        grouped[review.gameId] = [];
      }
      grouped[review.gameId].push(review);
    }
    return grouped;
  }, [globalReviews]);

  useEffect(() => {
    setSoundEffectsEnabled(playerState.settings.soundEffects);
  }, [playerState.settings.soundEffects]);

  useEffect(() => {
    return installMobileFullscreenLandscapeSync();
  }, []);

  const refreshCatalogFromCloud = useCallback(async () => {
    try {
      const docs = await fetchCatalogGamesFromFirestore();
      setCatalogOverrides(docs);
    } catch {
      // Keep cached/default catalog when offline or unavailable
    }
  }, []);

  const refreshReviewsFromCloud = useCallback(async () => {
    try {
      const list = await fetchGlobalCatalogReviews();
      setGlobalReviews(list);
    } catch {
      // Keep current reviews when offline or unavailable
    }
  }, []);

  const refreshPublicVouchers = useCallback(async () => {
    try {
      const list = await fetchPublicVouchers();
      setPublicVouchers(list);
    } catch {
      // Ignore offline voucher fetch errors
    }
  }, []);

  const refreshMemberBadges = useCallback(async () => {
    try {
      const list = await fetchPublicMemberBadges();
      setPublicMemberBadges(list);
      const user = googleUserRef.current;
      if (user) {
        const mine = await fetchMyMemberBadge(user.uid);
        setMyMemberBadge(mine);
      }
    } catch {
      // Ignore badge refresh errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSiteConfig()
      .then((cfg) => {
        if (active) setSiteConfig(cfg);
      })
      .catch(() => {});
    void fetchEncyclopediaConfig()
      .then((wiki) => {
        if (active) setEncyclopediaConfig(wiki);
      })
      .catch(() => {});
    void fetchPublicVouchers()
      .then((list) => {
        if (active) setPublicVouchers(list);
      })
      .catch(() => {});
    void fetchCatalogGamesFromFirestore()
      .then((docs) => {
        if (active) setCatalogOverrides(docs);
      })
      .catch(() => {});
    void fetchGlobalCatalogReviews()
      .then((list) => {
        if (active) setGlobalReviews(list);
      })
      .catch(() => {});
    void fetchBulletins(12)
      .then((list) => {
        if (active) setBulletins(list);
      })
      .catch(() => {});
    void fetchPublicMemberBadges()
      .then((list) => {
        if (active) setPublicMemberBadges(list);
      })
      .catch(() => {});

    const unsubscribeStats = subscribeGameStats(
      (map) => {
        if (active) setGameStatsById(map);
      },
      () => {}
    );
    const unsubscribeMedia = subscribeCustomMediaAssets(
      () => {},
      () => {}
    );

    // Show the new-user welcome guide automatically once for first-time visitors
    try {
      const seen = window.localStorage.getItem(WELCOME_AUTO_SHOWN_KEY);
      if (!seen) {
        setShowOnboarding(true);
      }
    } catch {
      // Ignore storage errors
    }

    return () => {
      active = false;
      unsubscribeStats();
      unsubscribeMedia();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!mounted) return;
      setGoogleUser(user);
      setAuthError(null);
      void (async () => {
        try {
          const local = await loadPlayerState(
            user?.uid,
            user?.displayName ?? undefined,
            user?.email ?? undefined
          );
          if (!mounted) return;
          setPlayerState(local);
          let resolvedState = local;
          if (user) {
            void fetchUserRedemptions(user.uid)
              .then((reds) => {
                if (mounted) setOwnedRedemptions(reds);
              })
              .catch(() => {});
            void fetchMyMemberBadge(user.uid)
              .then((badge) => {
                if (mounted) setMyMemberBadge(badge);
              })
              .catch(() => {});
            void fetchMyPlusRequests(user.uid)
              .then((reqs) => {
                if (mounted) setMyPlusRequests(reqs);
              })
              .catch(() => {});
            try {
              const { state: hydrated, isNewAccount } = await hydrateUserFromFirestoreWithMeta(
                user,
                local
              );
              if (mounted) {
                resolvedState = hydrated;
                setPlayerState(hydrated);
                await savePlayerState(hydrated, user.uid);
                if (isNewAccount) {
                  setShowOnboarding(true);
                }
              }
            } catch {
              // Fall back to local player state if Firestore hydration fails
            }
          } else {
            setOwnedRedemptions([]);
            setMyMemberBadge(null);
            setMyPlusRequests([]);
            setPlusPreviews([]);
          }
          // Onboarding remains accessible manually from Settings without blocking startup
        } catch {
          if (mounted) {
            setPlayerState(
              createEmptyMinigameState(user?.displayName ?? undefined, user?.email ?? undefined)
            );
          }
        }
      })();
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const canViewPreviews = hasAnyPlusAccess(playerState.trialPlusExpiresAtMs, myMemberBadge, isAdmin);
    if (!canViewPreviews || !googleUser) {
      setPlusPreviews([]);
      return;
    }
    let active = true;
    void fetchPlusPreviews(20)
      .then((list) => {
        if (active) setPlusPreviews(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [googleUser, isAdmin, myMemberBadge, playerState.trialPlusExpiresAtMs]);

  useEffect(() => {
    if (playerState.termsAcceptedVersion === TERMS_VERSION && !termsAcceptedLocal) {
      try {
        window.localStorage.setItem(TERMS_STORAGE_KEY, TERMS_VERSION);
      } catch {
        // Ignore storage errors
      }
      setTermsAcceptedLocal(true);
      setTermsDeclined(false);
    }
  }, [playerState.termsAcceptedVersion, termsAcceptedLocal]);

  const persistState = useCallback(
    (next: MinigameAppState, options?: { syncCloud?: boolean; markNameChanged?: boolean }) => {
      playerStateRef.current = next;
      setPlayerState(next);
      const user = googleUserRef.current;
      void savePlayerState(next, user?.uid).catch(() => {});
      if (options?.syncCloud !== false && user) {
        void syncUserStateToFirestore(
          user.uid,
          next,
          user.email,
          Boolean(options?.markNameChanged)
        ).catch(() => {});
      }
    },
    []
  );

  const handleGoogleSignIn = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup và thử lại.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('Tên miền hiện tại chưa được cấp phép đăng nhập Google trong Firebase Console.');
      } else {
        setAuthError('Không thể đăng nhập Google lúc này. Vui lòng thử lại.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy]);

  const handleGoogleSignOut = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutGoogle();
      if (section === 'admin') {
        setSection('home');
      }
    } catch {
      setAuthError('Không thể đăng xuất lúc này.');
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, section]);

  const handleUpdateProfile = useCallback(
    (updates: Partial<PlayerProfile>) => {
      const prev = playerStateRef.current;
      const handleChanged = Boolean(updates.name && updates.name !== prev.profile.name);
      const fullNameChanged = Boolean(
        updates.fullName !== undefined &&
          updates.fullName.trim() !== (prev.profile.fullName ?? '').trim()
      );
      const nameChanged = handleChanged || fullNameChanged;
      const next: MinigameAppState = {
        ...prev,
        profile: {
          ...prev.profile,
          ...updates,
          nameChangedAt: nameChanged ? Date.now() : prev.profile.nameChangedAt,
        },
      };
      persistState(next, { syncCloud: true, markNameChanged: nameChanged });
    },
    [persistState]
  );

  const handleUpdateSettings = useCallback(
    (updates: Partial<GameSettings>) => {
      const prev = playerStateRef.current;
      const next: MinigameAppState = {
        ...prev,
        settings: {
          ...prev.settings,
          ...updates,
        },
      };
      persistState(next, { syncCloud: true });
    },
    [persistState]
  );

  const handleToggleSound = useCallback(() => {
    const current = playerStateRef.current.settings.soundEffects;
    handleUpdateSettings({ soundEffects: !current });
  }, [handleUpdateSettings]);

  const handleBuyShopItem = useCallback(
    (itemId: SupportItemId): boolean => {
      const item = shopItemsOverride[itemId];
      const prev = playerStateRef.current;
      if (!item || prev.coins < item.price) return false;
      const next: MinigameAppState = {
        ...prev,
        coins: prev.coins - item.price,
        truckItems: itemId === 'truck' ? prev.truckItems + 1 : prev.truckItems,
        banhTrangItems: itemId === 'banhtrang' ? prev.banhTrangItems + 1 : prev.banhTrangItems,
      };
      persistState(next, { syncCloud: true });
      playUiSound('buy');
      return true;
    },
    [persistState, shopItemsOverride]
  );

  const handleConsumeSupportItem = useCallback(
    (itemId: SupportItemId): boolean => {
      const prev = playerStateRef.current;
      if (itemId === 'truck') {
        if (prev.truckItems <= 0) return false;
        persistState({ ...prev, truckItems: prev.truckItems - 1 }, { syncCloud: true });
        return true;
      }
      if (prev.banhTrangItems <= 0) return false;
      persistState({ ...prev, banhTrangItems: prev.banhTrangItems - 1 }, { syncCloud: true });
      return true;
    },
    [persistState]
  );

  const handleCompleteRun = useCallback(
    (run: {
      difficulty: GameDifficulty;
      score: number;
      starsCaught: number;
      maxCombo: number;
      durationSec: number;
      coinsEarned: number;
    }) => {
      const prev = playerStateRef.current;
      const entry: GameScoreEntry = {
        id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        difficulty: run.difficulty,
        score: Math.max(0, Math.floor(run.score)),
        starsCaught: Math.max(0, Math.floor(run.starsCaught)),
        maxCombo: Math.max(0, Math.floor(run.maxCombo)),
        durationSec: Math.max(0, Math.floor(run.durationSec)),
        playedAt: Date.now(),
      };
      const next: MinigameAppState = {
        ...prev,
        coins: prev.coins + Math.max(0, Math.floor(run.coinsEarned)),
        bestScore: Math.max(prev.bestScore, entry.score),
        gamesPlayed: prev.gamesPlayed + 1,
        totalStars: prev.totalStars + entry.starsCaught,
        scores: [entry, ...prev.scores].slice(0, 50),
      };
      playerStateRef.current = next;
      setPlayerState(next);
      const user = googleUserRef.current;
      void savePlayerState(next, user?.uid).catch(() => {});
      if (user) {
        void saveGameRunToFirestore(user.uid, entry, next, user.email).catch(() => {});
      }
    },
    []
  );

  const handleDeleteScore = useCallback(
    (scoreId: string) => {
      const prev = playerStateRef.current;
      const nextScores = prev.scores.filter((s) => s.id !== scoreId);
      const next: MinigameAppState = {
        ...prev,
        scores: nextScores,
      };
      persistState(next, { syncCloud: false });
      const user = googleUserRef.current;
      if (user) {
        void deleteScoreFromFirestore(user.uid, scoreId).catch(() => {});
      }
    },
    [persistState]
  );

  const handleResetScores = useCallback(() => {
    const prev = playerStateRef.current;
    const next: MinigameAppState = {
      ...prev,
      bestScore: 0,
      gamesPlayed: 0,
      totalStars: 0,
      scores: [],
    };
    playerStateRef.current = next;
    setPlayerState(next);
    const user = googleUserRef.current;
    void savePlayerState(next, user?.uid).catch(() => {});
    if (user) {
      void resetScoresInFirestore(user.uid, next, user.email).catch(() => {});
    }
  }, []);

  const handleRecordGameView = useCallback((gameId: string) => {
    setGameStatsById((prev) => {
      const cur = prev[gameId] ?? { gameId, views: 0, likes: 0, plays: 0 };
      return { ...prev, [gameId]: { ...cur, views: cur.views + 1 } };
    });
    void recordGameStatDelta(gameId, { views: 1 }).catch(() => {});
  }, []);

  const handleRecordGameLikeDelta = useCallback((gameId: string, delta: 1 | -1) => {
    setGameStatsById((prev) => {
      const cur = prev[gameId] ?? { gameId, views: 0, likes: 0, plays: 0 };
      return { ...prev, [gameId]: { ...cur, likes: Math.max(0, cur.likes + delta) } };
    });
    void recordGameStatDelta(gameId, { likes: delta }).catch(() => {});
  }, []);

  const handleRecordGamePlay = useCallback((gameId: string) => {
    setGameStatsById((prev) => {
      const cur = prev[gameId] ?? { gameId, views: 0, likes: 0, plays: 0 };
      return { ...prev, [gameId]: { ...cur, plays: cur.plays + 1 } };
    });
    void recordGameStatDelta(gameId, { plays: 1 }).catch(() => {});
  }, []);

  const handleSubmitGlobalReview = useCallback(
    async (gameId: string, rating: number, comment: string) => {
      const user = googleUserRef.current;
      if (!user) return;
      const author = playerStateRef.current.profile.name;
      await createGlobalCatalogReview(user, gameId, author, rating, comment);
      await refreshReviewsFromCloud();
    },
    [refreshReviewsFromCloud]
  );

  const handleDeleteGlobalReview = useCallback(
    async (reviewId: string) => {
      await deleteGlobalCatalogReview(reviewId);
      await refreshReviewsFromCloud();
    },
    [refreshReviewsFromCloud]
  );

  const handleAdjustAdminWallet = useCallback(
    (updates: { coins: number; truckItems: number; banhTrangItems: number }) => {
      const prev = playerStateRef.current;
      persistState(
        {
          ...prev,
          coins: Math.max(0, Math.floor(updates.coins)),
          truckItems: Math.max(0, Math.floor(updates.truckItems)),
          banhTrangItems: Math.max(0, Math.floor(updates.banhTrangItems)),
        },
        { syncCloud: true }
      );
    },
    [persistState]
  );

  const handleGoToPortal = useCallback(() => {
    runWithCurtain(siteConfig.siteName || 'Zì Nè Games', siteConfig.logoUrl || null, () => {
      setActiveGame(null);
      setDetailGameId(null);
      setSection('home');
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, [runWithCurtain, siteConfig.logoUrl, siteConfig.siteName]);

  const handleOpenAdminPanel = useCallback(
    (editGameId?: string, tab?: AdminTab) => {
      if (!isAdmin) return;
      runWithCurtain('Quản trị Zì Nè', null, () => {
        setActiveGame(null);
        setDetailGameId(null);
        setAdminEditGameId(editGameId ?? null);
        setAdminInitialTab(tab ?? (editGameId ? 'games' : null));
        setSection('admin');
        window.scrollTo({ top: 0, behavior: 'auto' });
      });
    },
    [isAdmin, runWithCurtain]
  );

  const handleOpenPromoModal = useCallback((initialCode = '') => {
    setPromoModalInitialCode(initialCode);
    setPromoModalOpen(true);
  }, []);

  const handlePromoRedeemed = useCallback(
    (result: RedeemResult) => {
      if (!result.ok || !result.redemption) return;
      const red = result.redemption;
      const prev = playerStateRef.current;
      if (red.rewardCoins > 0 || red.rewardTruck > 0 || red.rewardBanhTrang > 0) {
        persistState(
          {
            ...prev,
            coins: prev.coins + red.rewardCoins,
            truckItems: prev.truckItems + red.rewardTruck,
            banhTrangItems: prev.banhTrangItems + red.rewardBanhTrang,
          },
          { syncCloud: true }
        );
      }
      setOwnedRedemptions((list) => {
        const idx = list.findIndex((item) => item.code === red.code);
        if (idx >= 0) {
          const copy = [...list];
          copy[idx] = red;
          return copy;
        }
        return [red, ...list];
      });
      void refreshPublicVouchers();
    },
    [persistState, refreshPublicVouchers]
  );

  const handleEquipGift = useCallback(
    (gift: RedeemedGiftRecord | undefined) => {
      const prev = playerStateRef.current;
      persistState(
        {
          ...prev,
          profile: {
            ...prev.profile,
            equippedGift: gift,
          },
        },
        { syncCloud: false }
      );
    },
    [persistState]
  );

  const appendPlayHistory = useCallback(
    (prev: MinigameAppState, gameId: string, title: string, score?: number): PlayHistoryItem[] => {
      const item: PlayHistoryItem = { gameId, title, playedAtMs: Date.now(), score };
      return [item, ...(prev.playHistory ?? [])].slice(0, 20);
    },
    []
  );

  const handleDailyCheckIn = useCallback(() => {
    const prev = playerStateRef.current;
    const today = getTodayKey();
    if (prev.lastCheckInDay === today) return;
    const yesterday = getYesterdayKey();
    const nextStreak = prev.lastCheckInDay === yesterday ? (prev.loginStreak ?? 0) + 1 : 1;
    const reward = DAILY_CHECK_IN_REWARDS[(nextStreak - 1) % 7];
    const next: MinigameAppState = {
      ...prev,
      coins: prev.coins + reward.coins,
      truckItems: reward.bonusItem === 'truck' ? prev.truckItems + 1 : prev.truckItems,
      banhTrangItems:
        reward.bonusItem === 'banhtrang' ? prev.banhTrangItems + 1 : prev.banhTrangItems,
      loginStreak: nextStreak,
      lastCheckInDay: today,
    };
    persistState(next, { syncCloud: true });
    playUiSound('remember');
  }, [persistState]);

  const handleClaimMission = useCallback(
    (missionId: string, rewardCoins: number) => {
      const prev = playerStateRef.current;
      const existing = prev.claimedMissions ?? [];
      if (existing.includes(missionId)) return;
      const next: MinigameAppState = {
        ...prev,
        coins: prev.coins + Math.max(0, Math.floor(rewardCoins)),
        claimedMissions: [...existing, missionId],
      };
      persistState(next, { syncCloud: true });
      playUiSound('remember');
    },
    [persistState]
  );

  const handleUnlockGameWithCoins = useCallback(
    (playableId: PortalGameId): boolean => {
      const prev = playerStateRef.current;
      if (isGameUnlocked(playableId, prev.unlockedGames, isAdmin)) return true;
      if (prev.coins < GAME_UNLOCK_COST_COINS) return false;
      const nextUnlocked = Array.from(new Set([...(prev.unlockedGames ?? []), playableId]));
      const next: MinigameAppState = {
        ...prev,
        coins: prev.coins - GAME_UNLOCK_COST_COINS,
        unlockedGames: nextUnlocked,
      };
      persistState(next, { syncCloud: true });
      playUiSound('buy');
      return true;
    },
    [isAdmin, persistState]
  );

  const handleLuckyWheelSpin = useCallback(
    (result: {
      coinsDelta: number;
      coinsWon: number;
      coinsSpent: number;
      usedFreeSpin: boolean;
      todayKey: string;
      label: string;
      envelopeId: string;
      tier: 'common' | 'uncommon' | 'rare' | 'jackpot';
    }) => {
      const prev = playerStateRef.current;
      const curStats = prev.wheelStats ?? createDefaultWheelStats();
      const weekKey = getVietnamWeekKey();
      const prevWeeklyCoins = curStats.weekKey === weekKey ? curStats.weeklyCoins : 0;
      const prevDailySpins = curStats.dailySpinDay === result.todayKey ? curStats.dailySpinCount : 0;
      const nextTotalSpins = curStats.totalSpins + 1;
      const nextBigWins = curStats.bigWins + (result.coinsWon >= 500 ? 1 : 0);
      const nextEnvelopes = Array.from(
        new Set([...curStats.unlockedEnvelopes, result.envelopeId].filter(Boolean))
      );
      const autoBadges = new Set(curStats.unlockedBadges);
      if (nextTotalSpins >= 1) autoBadges.add('badge_first_spin');
      if (nextTotalSpins >= 5) autoBadges.add('badge_five_spins');
      if (nextEnvelopes.length >= 3) autoBadges.add('badge_collector_3');
      if (nextEnvelopes.length >= 6) autoBadges.add('badge_collector_all');
      if (nextBigWins >= 1) autoBadges.add('badge_lucky_master');
      if (prev.lastCheckInDay === result.todayKey) autoBadges.add('badge_daily_regular');

      const historyItem = {
        id: `wh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: result.label,
        coinsWon: result.coinsWon,
        coinsSpent: result.coinsSpent,
        envelopeId: result.envelopeId,
        timestampMs: Date.now(),
        tier: result.tier,
      };

      const nextStats = {
        ...curStats,
        totalSpins: nextTotalSpins,
        weeklyCoins: prevWeeklyCoins + Math.max(0, result.coinsWon),
        weekKey,
        bigWins: nextBigWins,
        unlockedEnvelopes: nextEnvelopes,
        unlockedBadges: Array.from(autoBadges),
        dailySpinDay: result.todayKey,
        dailySpinCount: prevDailySpins + 1,
        history: [historyItem, ...curStats.history].slice(0, 20),
      };

      const next: MinigameAppState = {
        ...prev,
        coins: Math.max(0, prev.coins + result.coinsDelta),
        luckyFreeSpinDay: result.usedFreeSpin ? result.todayKey : (prev.luckyFreeSpinDay ?? ''),
        wheelStats: nextStats,
        playHistory: appendPlayHistory(prev, 'vong-quay-li-xi', 'Vòng Quay Lì Xì', result.coinsWon),
      };
      persistState(next, { syncCloud: true });
      const user = googleUserRef.current;
      if (user) {
        const isPlus = hasAnyPlusAccess(next.trialPlusExpiresAtMs, myMemberBadge, isAdmin);
        void syncWheelLeaderboard(user.uid, next, isPlus, user.email).catch(() => {});
      }
    },
    [appendPlayHistory, isAdmin, myMemberBadge, persistState]
  );

  const handleClaimWheelMission = useCallback(
    (mission: WheelMissionDef) => {
      const prev = playerStateRef.current;
      const curStats = prev.wheelStats ?? createDefaultWheelStats();
      if (curStats.claimedWheelMissions.includes(mission.id)) return;
      const nextBadges = mission.rewardBadgeId
        ? Array.from(new Set([...curStats.unlockedBadges, mission.rewardBadgeId]))
        : curStats.unlockedBadges;
      const nextStats = {
        ...curStats,
        questsCompleted: curStats.questsCompleted + 1,
        claimedWheelMissions: [...curStats.claimedWheelMissions, mission.id],
        unlockedBadges: nextBadges,
      };
      const next: MinigameAppState = {
        ...prev,
        coins: prev.coins + Math.max(0, Math.floor(mission.rewardCoins)),
        wheelStats: nextStats,
      };
      persistState(next, { syncCloud: true });
      playUiSound('remember');
      const user = googleUserRef.current;
      if (user) {
        const isPlus = hasAnyPlusAccess(next.trialPlusExpiresAtMs, myMemberBadge, isAdmin);
        void syncWheelLeaderboard(user.uid, next, isPlus, user.email).catch(() => {});
      }
    },
    [isAdmin, myMemberBadge, persistState]
  );

  const handleEquipWheelTitle = useCallback(
    (titleLabel: string) => {
      const prev = playerStateRef.current;
      const curStats = prev.wheelStats ?? createDefaultWheelStats();
      if (titleLabel) {
        const matchingTitle = WHEEL_TITLES.find(
          (item) => item.labelVi === titleLabel || item.labelEn === titleLabel
        );
        if (matchingTitle?.badgeRequiredId && !curStats.unlockedBadges.includes(matchingTitle.badgeRequiredId)) {
          return;
        }
      }
      const next: MinigameAppState = {
        ...prev,
        wheelStats: {
          ...curStats,
          equippedTitle: titleLabel,
        },
      };
      persistState(next, { syncCloud: true });
      playUiSound('remember');
      const user = googleUserRef.current;
      if (user) {
        const isPlus = hasAnyPlusAccess(next.trialPlusExpiresAtMs, myMemberBadge, isAdmin);
        void syncWheelLeaderboard(user.uid, next, isPlus, user.email).catch(() => {});
      }
    },
    [isAdmin, myMemberBadge, persistState]
  );

  const handleAcceptTerms = useCallback(() => {
    try {
      window.localStorage.setItem(TERMS_STORAGE_KEY, TERMS_VERSION);
    } catch {
      // Ignore storage errors
    }
    setTermsAcceptedLocal(true);
    setTermsDeclined(false);
    setTermsManualOpen(false);
    const prev = playerStateRef.current;
    persistState(
      {
        ...prev,
        termsAcceptedVersion: TERMS_VERSION,
        termsAcceptedAtMs: Date.now(),
      },
      { syncCloud: Boolean(googleUserRef.current) }
    );
    playUiSound('remember');
  }, [persistState]);

  const handleDeclineTerms = useCallback(() => {
    try {
      window.localStorage.removeItem(TERMS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setTermsAcceptedLocal(false);
    setTermsDeclined(true);
    setTermsManualOpen(false);
  }, []);

  const handleChangeProfileTheme = useCallback(
    (profileTheme: ProfileThemeId) => {
      const prev = playerStateRef.current;
      persistState({ ...prev, profileTheme }, { syncCloud: true });
    },
    [persistState]
  );

  const handleOpenHub = useCallback(() => {
    runWithCurtain(t.nav.hub, null, () => {
      setActiveGame(null);
      setDetailGameId(null);
      setSection('hub');
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, [runWithCurtain, t.nav.hub]);

  const handleOpenPlus = useCallback(() => {
    runWithCurtain(t.nav.plus, null, () => {
      setActiveGame(null);
      setDetailGameId(null);
      setSection('plus');
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, [runWithCurtain, t.nav.plus]);

  const handleOpenDsphu = useCallback(() => {
    runWithCurtain(t.nav.dsphu, null, () => {
      setActiveGame(null);
      setDetailGameId(null);
      setSection('dsphu');
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, [runWithCurtain, t.nav.dsphu]);

  const handleOpenNews = useCallback(() => {
    runWithCurtain(t.nav.newsBulletin, null, () => {
      setActiveGame(null);
      setDetailGameId(null);
      setSection('news');
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, [runWithCurtain, t.nav.newsBulletin]);

  const handleOpenPlayableGame = useCallback(
    (playableId: PortalGameId) => {
      if (!isGameUnlocked(playableId, playerStateRef.current.unlockedGames, isAdmin)) {
        handleOpenHub();
        return;
      }
      const target = catalogGames.find((g) => g.playableId === playableId);
      const fallbackTitle =
        playableId === 'boat'
          ? 'Thuyền Xuyên Việt'
          : playableId === 'luckywheel'
            ? 'Vòng Quay Lì Xì'
            : 'Hứng Tết Việt';
      runWithCurtain(
        target?.title || fallbackTitle,
        target?.coverSrc || null,
        () => {
          setDetailGameId(null);
          setSection('home');
          setActiveGame(playableId);
          setAutoStartKey((n) => n + 1);
          handleRecordGamePlay(target?.id ?? playableId);
          const prev = playerStateRef.current;
          persistState(
            {
              ...prev,
              playHistory: appendPlayHistory(prev, target?.id ?? playableId, target?.title || fallbackTitle),
            },
            { syncCloud: false }
          );
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      );
    },
    [appendPlayHistory, catalogGames, handleOpenHub, handleRecordGamePlay, isAdmin, persistState, runWithCurtain]
  );

  const handleOpenGameDetailFromLanding = useCallback(
    (gameId: string) => {
      setDetailGameId(gameId);
      handleRecordGameView(gameId);
    },
    [handleRecordGameView]
  );

  const handleOpenCatalogFromLanding = useCallback(() => {
    setActiveGame(null);
    setDetailGameId(null);
    setSection('home');
    window.requestAnimationFrame(() => {
      document.getElementById('games')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const handleToggleFavorite = useCallback(
    (gameId: string) => {
      setFavoriteGameIds((prev) => {
        const exists = prev.includes(gameId);
        const next = exists ? prev.filter((id) => id !== gameId) : [...prev, gameId];
        try {
          window.localStorage.setItem('zine_favorites_v1', JSON.stringify(next));
        } catch {
          // Ignore storage restrictions
        }
        const cur = playerStateRef.current;
        persistState({ ...cur, favoriteGames: next }, { syncCloud: true });
        handleRecordGameLikeDelta(gameId, exists ? -1 : 1);
        return next;
      });
    },
    [handleRecordGameLikeDelta, persistState]
  );

  const handleSaveOnboarding = useCallback(
    (prefs: OnboardingPreferences) => {
      try {
        window.localStorage.setItem(WELCOME_AUTO_SHOWN_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      const prev = playerStateRef.current;
      persistState(
        {
          ...prev,
          onboarding: prefs,
          settings: {
            ...prev.settings,
            theme: 'light',
          },
        },
        { syncCloud: true }
      );
      setShowOnboarding(false);
    },
    [persistState]
  );

  const handleVietnamVerified = useCallback(() => {
    const prev = playerStateRef.current;
    persistState(
      {
        ...prev,
        profile: {
          ...prev.profile,
          vietnamVerified: true,
          vietnamVerifiedAtMs: Date.now(),
        },
      },
      { syncCloud: false }
    );
    playUiSound('remember');
  }, [persistState]);

  const handleRefreshAssets = useCallback(() => {
    void refreshCatalogFromCloud();
    void refreshReviewsFromCloud();
    void fetchSiteConfig()
      .then((cfg) => setSiteConfig(cfg))
      .catch(() => {});
  }, [refreshCatalogFromCloud, refreshReviewsFromCloud]);

  const googleUserSummary = googleUser
    ? {
        uid: googleUser.uid,
        email: googleUser.email,
        emailVerified: googleUser.emailVerified,
        displayName: googleUser.displayName,
        photoURL: googleUser.photoURL,
      }
    : null;

  const detailGame = detailGameId
    ? catalogGames.find((g) => g.id === detailGameId) ?? null
    : null;

  const hasAcceptedTerms =
    termsAcceptedLocal || playerState.termsAcceptedVersion === TERMS_VERSION;

  const termsModalNode = (
    <TermsOfServiceModal
      open={!hasAcceptedTerms || termsManualOpen}
      declined={termsDeclined}
      canClose={hasAcceptedTerms && termsManualOpen}
      onAccept={handleAcceptTerms}
      onDecline={handleDeclineTerms}
      onReviewAgain={() => setTermsDeclined(false)}
      onClose={() => setTermsManualOpen(false)}
    />
  );

  if (section === 'home' && activeGame !== null) {
    if (activeGame === 'starcatcher') {
      return (
        <>
          <StarCatcherGame
            bestScore={playerState.bestScore}
            gamesPlayed={playerState.gamesPlayed}
            totalStars={playerState.totalStars}
            coins={playerState.coins}
            truckItems={playerState.truckItems}
            banhTrangItems={playerState.banhTrangItems}
            scores={playerState.scores}
            playerName={playerState.profile.name}
            playerEmail={googleUser?.email ?? null}
            currentUserUid={googleUser?.uid ?? null}
            soundEffects={playerState.settings.soundEffects}
            autoStartKey={autoStartKey}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onToggleSound={handleToggleSound}
            onOpenSettings={() => {
              runWithCurtain('Hồ sơ & Cài đặt', null, () => {
                setActiveGame(null);
                setSection('settings');
              });
            }}
            onBuyShopItem={handleBuyShopItem}
            onConsumeSupportItem={handleConsumeSupportItem}
            onDeleteScore={handleDeleteScore}
            onExitMenu={handleGoToPortal}
            onCompleteRun={handleCompleteRun}
            shopItemsOverride={shopItemsOverride}
            publicVouchers={publicVouchers}
            onOpenPromoModal={(code) => {
              setActiveGame(null);
              handleOpenPromoModal(code);
            }}
          />
          <PageCurtainTransition curtain={curtain} />
          {termsModalNode}
        </>
      );
    }

    if (activeGame === 'luckywheel') {
      return (
        <>
          <LuckyWheelGame
            coins={playerState.coins}
            luckyFreeSpinDay={playerState.luckyFreeSpinDay ?? ''}
            lastCheckInDay={playerState.lastCheckInDay}
            playerName={playerState.profile.name}
            currentUserUid={googleUser?.uid ?? null}
            wheelStats={playerState.wheelStats}
            soundEffects={playerState.settings.soundEffects}
            onToggleSound={handleToggleSound}
            onExitMenu={handleGoToPortal}
            onSpinComplete={handleLuckyWheelSpin}
            onClaimWheelMission={handleClaimWheelMission}
            onEquipWheelTitle={handleEquipWheelTitle}
          />
          <PageCurtainTransition curtain={curtain} />
          {termsModalNode}
        </>
      );
    }

    return (
      <>
        <RiverBoatGame
          bestBoatScore={playerState.bestScore}
          coins={playerState.coins}
          playerName={playerState.profile.name}
          playerEmail={googleUser?.email ?? null}
          currentUserUid={googleUser?.uid ?? null}
          soundEffects={playerState.settings.soundEffects}
          autoStartKey={autoStartKey}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onToggleSound={handleToggleSound}
          onOpenSettings={() => {
            runWithCurtain('Hồ sơ & Cài đặt', null, () => {
              setActiveGame(null);
              setSection('settings');
            });
          }}
          onExitMenu={handleGoToPortal}
          onCompleteBoatRun={(run) =>
            handleCompleteRun({
              difficulty: run.difficulty,
              score: run.score,
              starsCaught: run.itemsCaught,
              maxCombo: run.maxCombo,
              durationSec: run.durationSec,
              coinsEarned: run.coinsEarned,
            })
          }
        />
        <PageCurtainTransition curtain={curtain} />
        {termsModalNode}
      </>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8F7F4] dark:bg-[#0F1014] text-[#111111] dark:text-[#F5F5F7] relative transition-colors duration-200">
        <PageCurtainTransition curtain={curtain} />
        <AnimatePresence mode="wait" initial={false}>
          {section === 'home' && (
            <motion.div
              key="view-home"
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                y: -6,
                transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
              }}
            >
              <ZineStudioLanding
                catalogGames={catalogGames}
                siteConfig={siteConfig}
                encyclopedia={encyclopediaConfig}
                publicVouchers={publicVouchers}
                equippedGift={playerState.profile.equippedGift}
                gameStatsById={gameStatsById}
                userEmail={googleUser?.email ?? null}
                userDisplayName={playerState.profile.name}
                userFullName={playerState.profile.fullName || googleUser?.displayName || ''}
                userPhotoUrl={googleUser?.photoURL ?? null}
                firebaseUser={googleUser}
                vietnamVerified={Boolean(playerState.profile.vietnamVerified)}
                favoriteGameIds={favoriteGameIds}
                themeMode={themeMode}
                onToggleTheme={handleToggleTheme}
                onToggleFavorite={handleToggleFavorite}
                isAdmin={isAdmin}
                authBusy={authBusy}
                authError={authError}
                onDismissAuthError={() => setAuthError(null)}
                onGoogleSignIn={() => void handleGoogleSignIn()}
                onGoogleSignOut={() => void handleGoogleSignOut()}
                onOpenSettings={() => {
                  runWithCurtain('Hồ sơ & Cài đặt', null, () => {
                    setActiveGame(null);
                    setDetailGameId(null);
                    setSection('settings');
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  });
                }}
                onOpenGuide={() => setShowOnboarding(true)}
                onOpenVietnamQuiz={() => setVietnamQuizOpen(true)}
                onOpenPromoModal={handleOpenPromoModal}
                onPlayGame={handleOpenPlayableGame}
                onOpenGameDetail={handleOpenGameDetailFromLanding}
                onOpenCatalog={handleOpenCatalogFromLanding}
                onOpenAdmin={(editGameId?: string) => handleOpenAdminPanel(editGameId)}
                onOpenEncyclopediaEditor={
                  isAdmin ? () => handleOpenAdminPanel(undefined, 'encyclopedia') : undefined
                }
                onOpenCodesEditor={
                  isAdmin ? () => handleOpenAdminPanel(undefined, 'codes') : undefined
                }
                featuredPlusMembers={featuredPlusMembers}
                publicMemberBadges={publicMemberBadges}
                myMemberBadge={myMemberBadge}
                bulletins={bulletins}
                onOpenBulletinsAdmin={
                  isAdmin ? () => handleOpenAdminPanel(undefined, 'bulletins') : undefined
                }
                appState={playerState}
                onOpenHub={handleOpenHub}
                onOpenPlus={handleOpenPlus}
                onOpenDsphu={handleOpenDsphu}
                onOpenNews={handleOpenNews}
                onOpenTerms={() => setTermsManualOpen(true)}
              />
            </motion.div>
          )}

          {section === 'news' && (
            <motion.div
              key="view-news"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F1117]"
            >
              <EventsAndBulletinPage
                bulletins={bulletins}
                appState={playerState}
                isSignedIn={Boolean(googleUser)}
                isAdmin={isAdmin}
                authBusy={authBusy}
                favoriteCount={favoriteGameIds.length}
                onBack={handleGoToPortal}
                onDailyCheckIn={handleDailyCheckIn}
                onClaimMission={handleClaimMission}
                onOpenVouchers={() => {
                  setActiveGame(null);
                  setDetailGameId(null);
                  setSection('home');
                  window.requestAnimationFrame(() => {
                    document
                      .getElementById('vouchers')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  });
                }}
                onOpenLuckyWheel={() => handleOpenPlayableGame('luckywheel')}
                onGoogleSignIn={() => void handleGoogleSignIn()}
                onGoogleSignOut={() => void handleGoogleSignOut()}
                onOpenAdmin={isAdmin ? () => handleOpenAdminPanel() : undefined}
              />
            </motion.div>
          )}

          {section === 'hub' && (
            <motion.div
              key="view-hub"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F1117]"
            >
              <GameHubSection
                standalone
                games={catalogGames}
                statsById={gameStatsById}
                favorites={favoriteGameIds}
                unlockedGames={playerState.unlockedGames}
                coins={playerState.coins}
                isAdmin={isAdmin}
                onBack={handleGoToPortal}
                onToggleFavorite={handleToggleFavorite}
                onPlayGame={handleOpenPlayableGame}
                onUnlockGame={handleUnlockGameWithCoins}
              />
            </motion.div>
          )}

          {section === 'plus' && (
            <motion.div
              key="view-plus"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F1117]"
            >
              <PlusMembershipPage
                currentUserUid={googleUser?.uid ?? null}
                playerHandle={playerState.profile.name}
                myBadge={myMemberBadge}
                myRequests={myPlusRequests}
                featuredMembers={featuredPlusMembers}
                previews={plusPreviews}
                isAdmin={isAdmin}
                trialPlusExpiresAtMs={playerState.trialPlusExpiresAtMs}
                onBack={handleGoToPortal}
                onGoogleSignIn={() => void handleGoogleSignIn()}
                onRequestCreated={(req) => setMyPlusRequests((prev) => [req, ...prev])}
              />
            </motion.div>
          )}

          {section === 'dsphu' && (
            <motion.div
              key="view-dsphu"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F1117]"
            >
              <DsphuProfilePage
                games={catalogGames}
                encyclopedia={encyclopediaConfig}
                onBack={handleGoToPortal}
                onPlayGame={handleOpenPlayableGame}
                onOpenPlus={handleOpenPlus}
              />
            </motion.div>
          )}

          {section === 'settings' && (
            <motion.div
              key="view-settings"
              initial={{ opacity: 0, y: 12 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                y: -8,
                transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
              }}
              className="min-h-screen bg-[#F8F7F4] text-[#111111]"
            >
              <SeasonalDecoration theme={siteConfig.seasonTheme} />
              <div className="sticky top-0 z-30 border-b border-[#EAE8ED] bg-[#FFFFFF]/92 backdrop-blur-md">
                <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={handleGoToPortal}
                    className="inline-flex items-center gap-2 site-sm font-semibold text-[#111111] hover:text-[#8952E8] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Về trang chủ</span>
                  </motion.button>
                  <div className="flex items-center gap-2 sm:gap-3">
                    {isAdmin && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleOpenAdminPanel()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full site-sm font-semibold bg-[#24104F] text-[#FFFFFF] hover:bg-[#8952E8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Quản trị</span>
                      </motion.button>
                    )}
                    {googleUser && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        disabled={authBusy}
                        onClick={() => void handleGoogleSignOut()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full site-sm font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Đăng xuất</span>
                      </motion.button>
                    )}
                    <span className="hidden sm:inline-flex items-center gap-1.5 site-sm font-medium text-[#524F5A]">
                      <Settings className="w-3.5 h-3.5" />
                      Hồ sơ &amp; Cài đặt
                    </span>
                  </div>
                </div>
              </div>
              <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8">
                <SettingsView
                  profile={playerState.profile}
                  settings={playerState.settings}
                  coins={playerState.coins}
                  truckItems={playerState.truckItems}
                  banhTrangItems={playerState.banhTrangItems}
                  googleUser={googleUserSummary}
                  firebaseUser={googleUser}
                  ownedRedemptions={ownedRedemptions}
                  authBusy={authBusy}
                  authError={authError}
                  onGoogleSignIn={() => void handleGoogleSignIn()}
                  onGoogleSignOut={() => void handleGoogleSignOut()}
                  onUpdateProfile={handleUpdateProfile}
                  onUpdateSettings={handleUpdateSettings}
                  onResetScores={handleResetScores}
                  onRefreshAssets={handleRefreshAssets}
                  onGoToPortal={handleGoToPortal}
                  onPromoRedeemed={handlePromoRedeemed}
                  onEquipGift={handleEquipGift}
                  onboarding={playerState.onboarding}
                  onOpenOnboarding={() => setShowOnboarding(true)}
                  onOpenVietnamQuiz={() => setVietnamQuizOpen(true)}
                  myMemberBadge={myMemberBadge}
                  gamesPlayed={playerState.gamesPlayed}
                  totalStars={playerState.totalStars}
                  bestScore={playerState.bestScore}
                  favoriteGameIds={favoriteGameIds}
                  playHistory={playerState.playHistory}
                  profileTheme={playerState.profileTheme}
                  onChangeProfileTheme={handleChangeProfileTheme}
                  onOpenPlus={handleOpenPlus}
                  onReopenCookieBanner={() => {
                    setCookieForceShow(true);
                    setCookieBannerKey((k) => k + 1);
                  }}
                />
              </div>
            </motion.div>
          )}

          {section === 'admin' && isAdmin && (
            <motion.div
              key="view-admin"
              initial={{ opacity: 0, y: 12 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                y: -8,
                transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
              }}
              className="min-h-screen bg-[#F8F7F4] text-[#111111]"
            >
              <div className="sticky top-0 z-30 border-b border-[#EAE8ED] bg-[#FFFFFF]/92 backdrop-blur-md">
                <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={handleGoToPortal}
                    className="inline-flex items-center gap-2 site-sm font-semibold text-[#111111] hover:text-[#8952E8] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Về trang chủ</span>
                  </motion.button>
                  <span className="inline-flex items-center gap-1.5 site-sm font-semibold text-[#24104F]">
                    <ShieldCheck className="w-4 h-4 text-[#8952E8]" />
                    Quản trị Zì Nè Studio
                  </span>
                </div>
              </div>
              <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
                <AdminPanel
                  googleUser={googleUserSummary}
                  siteConfig={siteConfig}
                  encyclopediaConfig={encyclopediaConfig}
                  catalogGames={catalogGames}
                  globalReviews={globalReviews}
                  adminCoins={playerState.coins}
                  adminTruckItems={playerState.truckItems}
                  adminBanhTrangItems={playerState.banhTrangItems}
                  initialEditGameId={adminEditGameId}
                  initialTab={adminInitialTab}
                  onClearInitialEditGame={() => setAdminEditGameId(null)}
                  onClearInitialTab={() => setAdminInitialTab(null)}
                  onSiteConfigUpdated={setSiteConfig}
                  onEncyclopediaUpdated={setEncyclopediaConfig}
                  onVouchersChanged={() => void refreshPublicVouchers()}
                  onCatalogChanged={refreshCatalogFromCloud}
                  onReviewsChanged={refreshReviewsFromCloud}
                  onAdjustAdminWallet={handleAdjustAdminWallet}
                  onBadgesChanged={() => void refreshMemberBadges()}
                  onGoToPortal={handleGoToPortal}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {section === 'home' && detailGame && (
            <motion.div
              key={`detail-${detailGame.id}`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{
                opacity: 1,
                scale: 1,
                transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                scale: 0.985,
                transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
              }}
              className="fixed inset-0 z-50"
            >
              <GameDetailModal
                game={detailGame}
                stats={gameStatsById[detailGame.id]}
                isFavorite={favoriteGameIds.includes(detailGame.id)}
                userReviews={globalReviewsByGame[detailGame.id] ?? []}
                playerHandle={playerState.profile.name}
                currentUserUid={googleUser?.uid ?? null}
                isAdmin={isAdmin}
                publicVouchers={publicVouchers}
                onOpenPromoModal={handleOpenPromoModal}
                onClose={() => setDetailGameId(null)}
                onToggleFavorite={handleToggleFavorite}
                onSubmitReview={(gameId, rating, comment) =>
                  void handleSubmitGlobalReview(gameId, rating, comment)
                }
                onDeleteReview={(reviewId) => void handleDeleteGlobalReview(reviewId)}
                onEditGame={isAdmin ? (gid) => handleOpenAdminPanel(gid) : undefined}
                onLaunchPlayable={handleOpenPlayableGame}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <PromoCodeModal
          open={promoModalOpen}
          googleUser={googleUser}
          initialCode={promoModalInitialCode}
          publicVouchers={publicVouchers}
          authBusy={authBusy}
          onClose={() => setPromoModalOpen(false)}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onRedeemed={handlePromoRedeemed}
          onEquipGift={handleEquipGift}
        />

        <OnboardingWizard
          open={showOnboarding}
          displayName={
            playerState.profile.fullName
              ? `${playerState.profile.fullName} (${playerState.profile.name})`
              : playerState.profile.name
          }
          currentTheme="light"
          initialPreferences={playerState.onboarding}
          isReplay={Boolean(playerState.onboarding?.completed)}
          vietnamVerified={Boolean(playerState.profile.vietnamVerified)}
          onPreviewTheme={() => {}}
          onOpenPromoModal={() => {
            setShowOnboarding(false);
            handleOpenPromoModal();
          }}
          onOpenVietnamQuiz={() => {
            setShowOnboarding(false);
            setVietnamQuizOpen(true);
          }}
          onComplete={handleSaveOnboarding}
          onSkip={handleSaveOnboarding}
          onClose={() => {
            try {
              window.localStorage.setItem(WELCOME_AUTO_SHOWN_KEY, '1');
            } catch {
              // Ignore storage errors
            }
            setShowOnboarding(false);
          }}
        />

        <VietnameseQuizModal
          open={vietnamQuizOpen}
          alreadyVerified={Boolean(playerState.profile.vietnamVerified)}
          onClose={() => setVietnamQuizOpen(false)}
          onVerified={handleVietnamVerified}
        />

        <CookieConsentBanner
          key={cookieBannerKey}
          forceOpen={cookieForceShow}
          onClose={() => setCookieForceShow(false)}
        />

        {termsModalNode}
      </div>
    </MotionConfig>
  );
}

export default function App() {
  const handleLangChange = useCallback((_next: LanguageCode) => {
    // Persisted automatically in real cookie by LanguageProvider
  }, []);
  return (
    <ErrorBoundary>
      <LanguageProvider onLanguageChange={handleLangChange}>
        <AppContent />
      </LanguageProvider>
    </ErrorBoundary>
  );
}
