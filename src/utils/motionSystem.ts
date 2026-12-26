import { useEffect, useMemo, useState } from 'react';
import type { Transition } from 'motion/react';

export type MotionTier = 'full' | 'balanced' | 'reduced';

// Apple-inspired fluid easing curves
export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;
export const APPLE_SHEET_EASE = [0.32, 0.72, 0, 1] as const;

interface NavigatorDeviceHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

export function detectDeviceMotionTier(): MotionTier {
  if (typeof window === 'undefined') return 'balanced';

  try {
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return 'reduced';

    const nav = navigator as Navigator & NavigatorDeviceHints;
    if (nav.connection?.saveData) return 'reduced';

    const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
    const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;

    if (cores <= 2 || mem <= 2) return 'reduced';
    if (cores <= 4 || mem <= 4 || window.innerWidth < 768) return 'balanced';
    return 'full';
  } catch {
    return 'balanced';
  }
}

export interface AdaptiveMotionProfile {
  tier: MotionTier;
  reducedMotion: boolean;
  orbAnimationEnabled: boolean;
  pageTransition: Transition;
  modalTransition: Transition;
  cardTransition: Transition;
  assistantWindowTransition: Transition;
  springTab: Transition;
  springBouncy: Transition;
  buttonTap: { scale: number } | undefined;
  buttonHover: { scale: number } | undefined;
  cardHover: { y: number } | undefined;
  duoButtonTap: { scale: number; y: number } | undefined;
}

export function buildMotionProfile(tier: MotionTier): AdaptiveMotionProfile {
  if (tier === 'reduced') {
    return {
      tier,
      reducedMotion: true,
      orbAnimationEnabled: false,
      pageTransition: { duration: 0.08, ease: 'linear' },
      modalTransition: { duration: 0.1, ease: 'linear' },
      cardTransition: { duration: 0.08, ease: 'linear' },
      assistantWindowTransition: { duration: 0.12, ease: 'linear' },
      springTab: { duration: 0.08, ease: 'linear' },
      springBouncy: { duration: 0.08, ease: 'linear' },
      buttonTap: undefined,
      buttonHover: undefined,
      cardHover: undefined,
      duoButtonTap: undefined,
    };
  }

  if (tier === 'balanced') {
    return {
      tier,
      reducedMotion: false,
      orbAnimationEnabled: true,
      pageTransition: { duration: 0.28, ease: MOTION_EASE },
      modalTransition: { duration: 0.3, ease: APPLE_SHEET_EASE },
      cardTransition: { duration: 0.24, ease: MOTION_EASE },
      assistantWindowTransition: { duration: 0.24, ease: APPLE_SHEET_EASE },
      springTab: { type: 'spring', stiffness: 420, damping: 36, mass: 0.78 },
      springBouncy: { type: 'spring', stiffness: 360, damping: 24, mass: 0.8 },
      buttonTap: { scale: 0.97 },
      buttonHover: { scale: 1.015 },
      cardHover: { y: -3 },
      duoButtonTap: { scale: 0.985, y: 2 },
    };
  }

  return {
    tier: 'full',
    reducedMotion: false,
    orbAnimationEnabled: true,
    pageTransition: { duration: 0.38, ease: MOTION_EASE },
    modalTransition: { type: 'spring', stiffness: 320, damping: 32, mass: 0.86 },
    cardTransition: { type: 'spring', stiffness: 340, damping: 30, mass: 0.8 },
    assistantWindowTransition: { type: 'spring', stiffness: 380, damping: 32, mass: 0.78 },
    springTab: { type: 'spring', stiffness: 460, damping: 36, mass: 0.72 },
    springBouncy: { type: 'spring', stiffness: 420, damping: 22, mass: 0.72 },
    buttonTap: { scale: 0.965 },
    buttonHover: { scale: 1.02 },
    cardHover: { y: -5 },
    duoButtonTap: { scale: 0.98, y: 3 },
  };
}

export function useAdaptiveMotion(): AdaptiveMotionProfile {
  const [tier, setTier] = useState<MotionTier>(() => detectDeviceMotionTier());

  useEffect(() => {
    const refresh = () => setTier(detectDeviceMotionTier());
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    mq?.addEventListener?.('change', refresh);
    window.addEventListener('resize', refresh, { passive: true });
    return () => {
      mq?.removeEventListener?.('change', refresh);
      window.removeEventListener('resize', refresh);
    };
  }, []);

  return useMemo(() => buildMotionProfile(tier), [tier]);
}
