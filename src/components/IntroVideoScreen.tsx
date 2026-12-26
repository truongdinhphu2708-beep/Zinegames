import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';

const INTRO_VIDEO_SRC = '/assets/aistudio/Z__N__GAMES_20261213_201753_0000_57fae666.mp4';

interface IntroVideoScreenProps {
  soundEnabled?: boolean;
  onComplete: () => void;
}

export const IntroVideoScreen: React.FC<IntroVideoScreenProps> = ({
  soundEnabled = true,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const safetyTimerRef = useRef<number | null>(null);
  const [isMutedFallback, setIsMutedFallback] = useState(false);
  const [needsManualTap, setNeedsManualTap] = useState(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    onComplete();
  }, [onComplete]);

  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (videoRef.current && !soundEnabled) {
      videoRef.current.muted = true;
      setIsMutedFallback(true);
    }
  }, [soundEnabled]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      finishIntro();
      return;
    }

    // Safety timeout in case autoplay/ended stalls on restricted devices
    safetyTimerRef.current = window.setTimeout(finishIntro, 8000);

    const startPlayback = async () => {
      try {
        video.currentTime = 0;
        video.muted = !soundEnabledRef.current;
        await video.play();
        setIsMutedFallback(!soundEnabledRef.current);
        setNeedsManualTap(false);
      } catch {
        // Browser blocked unmuted autoplay before gesture: fall back to muted autoplay immediately
        try {
          video.muted = true;
          await video.play();
          setIsMutedFallback(true);
          setNeedsManualTap(false);
        } catch {
          // Extreme Low Power Mode fallback: allow 1 tap to start
          setNeedsManualTap(true);
        }
      }
    };

    void startPlayback();

    return () => {
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
    };
  }, [finishIntro]);

  const handleToggleSoundOrTapPlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (needsManualTap) {
      try {
        video.muted = !soundEnabled;
        await video.play();
        setNeedsManualTap(false);
        setIsMutedFallback(video.muted);
      } catch {
        finishIntro();
      }
      return;
    }
    if (!soundEnabled) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMutedFallback(nextMuted);
    if (video.paused) {
      try {
        await video.play();
      } catch {
        // Ignore
      }
    }
  };

  return (
    <motion.div
      key="zine-intro-video"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => void handleToggleSoundOrTapPlay()}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-white select-none overflow-hidden"
    >
      <video
        ref={videoRef}
        src={INTRO_VIDEO_SRC}
        autoPlay
        playsInline
        preload="auto"
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            if (safetyTimerRef.current !== null) {
              window.clearTimeout(safetyTimerRef.current);
            }
            safetyTimerRef.current = window.setTimeout(
              finishIntro,
              Math.min(12000, Math.ceil((dur + 1.5) * 1000))
            );
          }
        }}
        onEnded={finishIntro}
        onError={finishIntro}
        className="w-full h-full max-w-4xl max-h-[85vh] object-contain pointer-events-none"
      />

      {soundEnabled && isMutedFallback && !needsManualTap && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleToggleSoundOrTapPlay();
          }}
          aria-label="Bật âm thanh intro"
          className="fixed bottom-5 right-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/10 hover:bg-black/20 text-slate-800 transition-colors cursor-pointer"
        >
          <VolumeX className="w-5 h-5" />
        </button>
      )}

      {soundEnabled && !isMutedFallback && !needsManualTap && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleToggleSoundOrTapPlay();
          }}
          aria-label="Tắt âm thanh intro"
          className="fixed bottom-5 right-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/5 hover:bg-black/15 text-slate-600 transition-colors cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      )}

      {needsManualTap && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleToggleSoundOrTapPlay();
          }}
          className="fixed bottom-8 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-bold text-white shadow-lg cursor-pointer"
        >
          Chạm để phát Intro
        </button>
      )}
    </motion.div>
  );
};
