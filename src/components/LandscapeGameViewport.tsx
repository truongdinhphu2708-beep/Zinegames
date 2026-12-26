import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface FullscreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface LockableOrientation {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
  addEventListener?: (type: string, listener: EventListener) => void;
  removeEventListener?: (type: string, listener: EventListener) => void;
}

export function isLikelyMobileOrTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  const minScreenSide = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );
  return coarse || (hasTouch && minScreenSide <= 1024);
}

export function isBrowserFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      el.requestFullscreen ||
      el.webkitRequestFullscreen
  );
}

export function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function unlockScreenOrientation(): void {
  if (typeof window === 'undefined') return;
  const orientation = window.screen?.orientation as unknown as LockableOrientation | undefined;
  try {
    orientation?.unlock?.();
  } catch {
    // Ignore unsupported unlock
  }
  const legacyScreen = window.screen as unknown as {
    unlockOrientation?: () => boolean;
    mozUnlockOrientation?: () => boolean;
    msUnlockOrientation?: () => boolean;
  };
  try {
    legacyScreen?.unlockOrientation?.();
    legacyScreen?.mozUnlockOrientation?.();
    legacyScreen?.msUnlockOrientation?.();
  } catch {
    // Ignore legacy unlock restrictions
  }
}

export async function tryLockLandscapeOrientation(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const orientation = window.screen?.orientation as unknown as LockableOrientation | undefined;
  if (orientation?.lock) {
    // Try generic 'landscape' first (best compatibility on Android Chrome / WebViews), then explicit primaries
    for (const mode of ['landscape', 'landscape-primary', 'landscape-secondary'] as const) {
      try {
        await orientation.lock(mode);
        return true;
      } catch {
        // Try next mode or fallback
      }
    }
  }
  const legacyScreen = window.screen as unknown as {
    lockOrientation?: (o: string | string[]) => boolean;
    mozLockOrientation?: (o: string | string[]) => boolean;
    msLockOrientation?: (o: string | string[]) => boolean;
  };
  try {
    if (legacyScreen?.lockOrientation?.(['landscape', 'landscape-primary', 'landscape-secondary'])) {
      return true;
    }
    if (legacyScreen?.mozLockOrientation?.(['landscape', 'landscape-primary', 'landscape-secondary'])) {
      return true;
    }
    if (legacyScreen?.msLockOrientation?.(['landscape', 'landscape-primary', 'landscape-secondary'])) {
      return true;
    }
  } catch {
    // Ignore legacy restrictions
  }
  return false;
}

export async function requestGameFullscreen(
  targetEl?: HTMLElement | null,
  fallbackEl?: HTMLElement | null
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (getFullscreenElement()) {
    await tryLockLandscapeOrientation();
    return true;
  }

  const primaryEl = (targetEl ?? document.documentElement) as FullscreenElement;
  const secondaryEl = (fallbackEl ?? document.documentElement) as FullscreenElement;

  const tryEnter = async (node: FullscreenElement): Promise<boolean> => {
    try {
      if (node.requestFullscreen) {
        try {
          await node.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          await node.requestFullscreen();
        }
        return true;
      }
      if (node.webkitRequestFullscreen) {
        await Promise.resolve(node.webkitRequestFullscreen());
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  let entered = await tryEnter(primaryEl);
  if (!entered && secondaryEl !== primaryEl) {
    entered = await tryEnter(secondaryEl);
  }
  if (entered) {
    const locked = await tryLockLandscapeOrientation();
    if (!locked) {
      // Retry right after browser completes fullscreen transition
      window.setTimeout(() => {
        void tryLockLandscapeOrientation();
      }, 90);
    }
  }
  return entered;
}

export function exitGameFullscreen(): void {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;
  if (getFullscreenElement()) {
    try {
      if (doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
      }
    } catch {
      // Ignore
    }
  }
  unlockScreenOrientation();
}

/**
 * Ensures any fullscreen entry on mobile/touch (including native <video> fullscreen or custom buttons)
 * automatically requests landscape orientation and unlocks on exit.
 */
export function installMobileFullscreenLandscapeSync(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  let retryTimer: number | null = null;
  const onFullscreenChange = () => {
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    const active = Boolean(getFullscreenElement());
    if (active) {
      if (isLikelyMobileOrTouchDevice()) {
        void tryLockLandscapeOrientation();
        retryTimer = window.setTimeout(() => {
          void tryLockLandscapeOrientation();
        }, 110);
      }
    } else {
      unlockScreenOrientation();
    }
  };

  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  return () => {
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
    }
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
  };
}

interface LandscapeStageContextValue {
  isRotated: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  toggleFullscreen: () => void;
  logicalWidth: number;
  logicalHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  toStagePoint: (
    clientX: number,
    clientY: number,
    el?: HTMLElement | null
  ) => {
    x: number;
    y: number;
    width: number;
    height: number;
    relX: number;
    relY: number;
  };
  toStageDelta: (dxClient: number, dyClient: number) => { dx: number; dy: number };
}

const DEFAULT_STAGE_CONTEXT: LandscapeStageContextValue = {
  isRotated: false,
  isFullscreen: false,
  fullscreenSupported: true,
  toggleFullscreen: () => {},
  logicalWidth: 1280,
  logicalHeight: 720,
  viewportWidth: 1280,
  viewportHeight: 720,
  toStagePoint: (clientX, clientY, el) => {
    const w = el?.clientWidth || window.innerWidth || 1280;
    const h = el?.clientHeight || window.innerHeight || 720;
    const rect = el?.getBoundingClientRect();
    const x = rect ? clientX - rect.left : clientX;
    const y = rect ? clientY - rect.top : clientY;
    return {
      x,
      y,
      width: w,
      height: h,
      relX: x / Math.max(1, w),
      relY: y / Math.max(1, h),
    };
  },
  toStageDelta: (dxClient, dyClient) => ({ dx: dxClient, dy: dyClient }),
};

const LandscapeStageContext = createContext<LandscapeStageContextValue>(DEFAULT_STAGE_CONTEXT);

export function useLandscapeStage() {
  return useContext(LandscapeStageContext);
}

interface LandscapeGameViewportProps {
  children: React.ReactNode;
  bgClassName?: string;
}

export const LandscapeGameViewport: React.FC<LandscapeGameViewportProps> = ({
  children,
  bgClassName = 'bg-[#050A14]',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() => {
    if (typeof window === 'undefined') return { vw: 1280, vh: 720 };
    return {
      vw: Math.ceil(window.visualViewport?.width ?? window.innerWidth),
      vh: Math.ceil(window.visualViewport?.height ?? window.innerHeight),
    };
  });
  const [nativeFullscreen, setNativeFullscreen] = useState<boolean>(() =>
    Boolean(getFullscreenElement())
  );
  const [softwareFullscreen, setSoftwareFullscreen] = useState<boolean>(false);
  const retryTimersRef = useRef<number[]>([]);

  const clearRetryTimers = useCallback(() => {
    retryTimersRef.current.forEach((id) => window.clearTimeout(id));
    retryTimersRef.current = [];
  }, []);

  const measureViewport = useCallback(() => {
    if (typeof window === 'undefined') return;
    const root = rootRef.current;
    const rect = root?.getBoundingClientRect();
    const vpW = window.visualViewport?.width ?? window.innerWidth;
    const vpH = window.visualViewport?.height ?? window.innerHeight;
    const useVp = Boolean(getFullscreenElement()) || !rect || rect.width < 100 || rect.height < 100;
    const rawW = useVp ? vpW : rect.width;
    const rawH = useVp ? vpH : rect.height;
    const vw = Math.max(240, Math.ceil(rawW));
    const vh = Math.max(240, Math.ceil(rawH));
    setViewport((prev) => (prev.vw === vw && prev.vh === vh ? prev : { vw, vh }));
  }, []);

  const scheduleRotationMeasureSequence = useCallback(() => {
    clearRetryTimers();
    const delays = [60, 160, 340, 680];
    retryTimersRef.current = delays.map((ms) =>
      window.setTimeout(() => {
        if (Boolean(getFullscreenElement())) {
          void tryLockLandscapeOrientation();
        }
        measureViewport();
        window.dispatchEvent(new Event('resize'));
      }, ms)
    );
  }, [clearRetryTimers, measureViewport]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(getFullscreenElement());
      setNativeFullscreen(active);
      if (active) {
        setSoftwareFullscreen(true);
        void tryLockLandscapeOrientation();
        scheduleRotationMeasureSequence();
      } else {
        setSoftwareFullscreen(false);
        unlockScreenOrientation();
      }
      measureViewport();
      window.dispatchEvent(new Event('resize'));
    };

    const handleOrientationSync = () => {
      measureViewport();
      window.dispatchEvent(new Event('resize'));
      window.setTimeout(() => {
        measureViewport();
        window.dispatchEvent(new Event('resize'));
      }, 90);
    };

    measureViewport();
    window.addEventListener('resize', measureViewport);
    window.addEventListener('orientationchange', handleOrientationSync);
    window.visualViewport?.addEventListener('resize', measureViewport);
    const screenOrientation = window.screen?.orientation as unknown as LockableOrientation | undefined;
    screenOrientation?.addEventListener?.('change', handleOrientationSync);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && rootRef.current) {
      ro = new ResizeObserver(measureViewport);
      ro.observe(rootRef.current);
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Best-effort fullscreen (targeting documentElement first so Android allows orientation.lock)
    requestGameFullscreen(document.documentElement, rootRef.current).then((entered) => {
      if (entered) {
        scheduleRotationMeasureSequence();
      } else {
        measureViewport();
      }
    });

    return () => {
      clearRetryTimers();
      ro?.disconnect();
      window.removeEventListener('resize', measureViewport);
      window.removeEventListener('orientationchange', handleOrientationSync);
      window.visualViewport?.removeEventListener('resize', measureViewport);
      screenOrientation?.removeEventListener?.('change', handleOrientationSync);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.body.style.overflow = prevOverflow;
      exitGameFullscreen();
    };
  }, [clearRetryTimers, measureViewport, scheduleRotationMeasureSequence]);

  const isFullscreen = nativeFullscreen || softwareFullscreen;
  // Always keep button enabled: supports both native Fullscreen API and full-bleed landscape maximize fallback
  const fullscreenSupported = true;

  const toggleFullscreen = useCallback(() => {
    clearRetryTimers();
    const currentlyActive = Boolean(getFullscreenElement()) || softwareFullscreen;

    if (currentlyActive) {
      setSoftwareFullscreen(false);
      exitGameFullscreen();
      window.setTimeout(() => {
        measureViewport();
        window.dispatchEvent(new Event('resize'));
      }, 60);
      return;
    }

    // Activate maximized mode synchronously and enforce landscape orientation lock
    setSoftwareFullscreen(true);
    void tryLockLandscapeOrientation();
    requestGameFullscreen(document.documentElement, rootRef.current).then(() => {
      void tryLockLandscapeOrientation();
      measureViewport();
      window.dispatchEvent(new Event('resize'));
    });

    scheduleRotationMeasureSequence();
  }, [clearRetryTimers, measureViewport, scheduleRotationMeasureSequence, softwareFullscreen]);

  const { vw, vh } = viewport;
  // Rotate +90deg whenever viewport height exceeds width (portrait mobile, tall window, or iframe blocking native orientation.lock)
  const isRotated = vh > vw;
  const logicalWidth = Math.max(300, isRotated ? vh : vw);
  const logicalHeight = Math.max(260, isRotated ? vw : vh);

  const toStagePoint = useCallback(
    (clientX: number, clientY: number, el?: HTMLElement | null) => {
      if (!isRotated) {
        const rect = el?.getBoundingClientRect();
        const width = el?.clientWidth || rect?.width || logicalWidth;
        const height = el?.clientHeight || rect?.height || logicalHeight;
        const x = rect ? clientX - rect.left : clientX;
        const y = rect ? clientY - rect.top : clientY;
        return {
          x,
          y,
          width,
          height,
          relX: x / Math.max(1, width),
          relY: y / Math.max(1, height),
        };
      }

      // Stage is rotated +90deg clockwise and centered in the portrait viewport (vw x vh):
      // logical X runs top-to-bottom along viewport Y; logical Y runs right-to-left along viewport X.
      const rootRect = rootRef.current?.getBoundingClientRect();
      const localX = rootRect ? clientX - rootRect.left : clientX;
      const localY = rootRect ? clientY - rootRect.top : clientY;
      const effW = rootRect?.width || vw;
      const x = localY;
      const y = effW - localX;
      return {
        x,
        y,
        width: logicalWidth,
        height: logicalHeight,
        relX: x / Math.max(1, logicalWidth),
        relY: y / Math.max(1, logicalHeight),
      };
    },
    [isRotated, logicalWidth, logicalHeight, vw]
  );

  const toStageDelta = useCallback(
    (dxClient: number, dyClient: number) => {
      if (!isRotated) return { dx: dxClient, dy: dyClient };
      return { dx: dyClient, dy: -dxClient };
    },
    [isRotated]
  );

  return (
    <LandscapeStageContext.Provider
      value={{
        isRotated,
        isFullscreen,
        fullscreenSupported,
        toggleFullscreen,
        logicalWidth,
        logicalHeight,
        viewportWidth: vw,
        viewportHeight: vh,
        toStagePoint,
        toStageDelta,
      }}
    >
      <div
        ref={rootRef}
        className={`fixed inset-0 z-50 w-full h-full overflow-hidden select-none touch-none ${bgClassName}`}
      >
        <div
          style={
            isRotated
              ? {
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: `${vh}px`,
                  height: `${vw}px`,
                  transform: 'translate(-50%, -50%) rotate(90deg)',
                  transformOrigin: 'center center',
                }
              : {
                  width: '100%',
                  height: '100%',
                }
          }
          className="relative overflow-hidden"
        >
          {children}
        </div>
      </div>
    </LandscapeStageContext.Provider>
  );
};

interface LandscapeMediaLightboxProps {
  src: string | null;
  alt: string;
  mediaType?: 'image' | 'video';
  poster?: string;
  onClose: () => void;
}

export const LandscapeMediaLightbox: React.FC<LandscapeMediaLightboxProps> = ({
  src,
  alt,
  mediaType = 'image',
  poster,
  onClose,
}) => {
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() => {
    if (typeof window === 'undefined') return { vw: 1280, vh: 720 };
    return {
      vw: Math.ceil(window.visualViewport?.width ?? window.innerWidth),
      vh: Math.ceil(window.visualViewport?.height ?? window.innerHeight),
    };
  });

  useEffect(() => {
    if (!src || typeof window === 'undefined') return;
    const measure = () => {
      setViewport({
        vw: Math.max(240, Math.ceil(window.visualViewport?.width ?? window.innerWidth)),
        vh: Math.max(240, Math.ceil(window.visualViewport?.height ?? window.innerHeight)),
      });
    };
    measure();
    if (isLikelyMobileOrTouchDevice()) {
      void tryLockLandscapeOrientation();
    }
    const screenOrientation = window.screen?.orientation as unknown as LockableOrientation | undefined;
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    screenOrientation?.addEventListener?.('change', measure);
    document.addEventListener('fullscreenchange', measure);
    document.addEventListener('webkitfullscreenchange', measure);

    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      screenOrientation?.removeEventListener?.('change', measure);
      document.removeEventListener('fullscreenchange', measure);
      document.removeEventListener('webkitfullscreenchange', measure);
    };
  }, [src]);

  if (!src) return null;

  const { vw, vh } = viewport;
  const shouldRotateLandscape = vh > vw && isLikelyMobileOrTouchDevice();

  const handleClose = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    exitGameFullscreen();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mediaType === 'video' ? 'Xem video phóng to ngang' : 'Xem ảnh phóng to ngang'}
      onClick={handleClose}
      className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-md overflow-hidden"
    >
      <div
        style={
          shouldRotateLandscape
            ? {
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${vh}px`,
                height: `${vw}px`,
                transform: 'translate(-50%, -50%) rotate(90deg)',
                transformOrigin: 'center center',
              }
            : {
                width: '100%',
                height: '100%',
              }
        }
        className="relative flex items-center justify-center p-4"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Đóng chế độ phóng to"
          className="btn-tactile absolute top-4 right-4 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {mediaType === 'video' ? (
          <video
            src={src}
            poster={poster}
            controls
            autoPlay
            playsInline
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full rounded-2xl object-contain bg-black shadow-2xl border border-white/15"
          />
        ) : (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full rounded-2xl object-contain shadow-2xl border border-white/15"
          />
        )}
      </div>
    </div>
  );
};
