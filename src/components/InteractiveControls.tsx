import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, Moon, ShoppingBag, Sun } from 'lucide-react';

interface DayNightToggleProps {
  isDark: boolean;
  onToggle: () => void;
  compact?: boolean;
  className?: string;
}

/** Tactile Google-style Day/Night pill switch with smooth sun/moon morph */
export const DayNightToggle: React.FC<DayNightToggleProps> = ({
  isDark,
  onToggle,
  compact = false,
  className = '',
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      onClick={onToggle}
      className={`group relative inline-flex items-center shrink-0 rounded-full border transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8952E8] ${
        compact ? 'h-9 w-[66px] px-1' : 'h-10 w-[74px] px-1'
      } ${
        isDark
          ? 'bg-[#1D1B2A] border-[#8952E8]/45 text-[#F5E8B3]'
          : 'bg-[#ECEAE4] border-[#111111]/12 text-[#111111]'
      } ${className}`}
    >
      {/* Subtle background hint icons */}
      <span className="flex w-full items-center justify-between px-1.5 pointer-events-none">
        <Sun
          className={`w-3.5 h-3.5 transition-opacity duration-200 ${
            isDark ? 'opacity-35 text-amber-200' : 'opacity-0'
          }`}
          aria-hidden="true"
        />
        <Moon
          className={`w-3.5 h-3.5 transition-opacity duration-200 ${
            isDark ? 'opacity-0' : 'opacity-40 text-slate-600'
          }`}
          aria-hidden="true"
        />
      </span>

      {/* Sliding thumb with rotating icon morph */}
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className={`absolute top-1/2 -translate-y-1/2 rounded-full flex items-center justify-center shadow-sm ${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } ${
          isDark
            ? 'left-[calc(100%-2.1rem)] bg-[#8952E8] text-white'
            : 'left-1 bg-white text-amber-600'
        }`}
        style={compact && isDark ? { left: 'calc(100% - 1.95rem)' } : undefined}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="icon-moon"
              initial={{ rotate: -60, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 60, scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="inline-flex"
            >
              <Moon className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            </motion.span>
          ) : (
            <motion.span
              key="icon-sun"
              initial={{ rotate: 60, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: -60, scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="inline-flex"
            >
              <Sun className="w-4 h-4" aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </button>
  );
};

interface AnimatedHeartButtonProps {
  active: boolean;
  count?: number;
  label?: string;
  onToggle: (e: React.MouseEvent) => void;
  size?: 'sm' | 'md';
  variant?: 'solid' | 'ghost' | 'dark';
  className?: string;
}

/** Tactile morphing heart button with restrained burst ring on favorite */
export const AnimatedHeartButton: React.FC<AnimatedHeartButtonProps> = ({
  active,
  count,
  label,
  onToggle,
  size = 'md',
  variant = 'solid',
  className = '',
}) => {
  const [burstKey, setBurstKey] = useState(0);

  const handleClick = (e: React.MouseEvent) => {
    if (!active) {
      setBurstKey((k) => k + 1);
    }
    onToggle(e);
  };

  const baseTone =
    variant === 'dark'
      ? active
        ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
        : 'border-white/20 bg-white/10 hover:bg-white/18 text-white'
      : variant === 'ghost'
        ? active
          ? 'border-transparent bg-rose-500/12 text-rose-600 dark:text-rose-300'
          : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10 text-[#524F5A] dark:text-[#C5C7D4]'
        : active
          ? 'border-rose-400/60 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300'
          : 'border-[#111111]/15 dark:border-white/15 bg-white dark:bg-[#1E2029] hover:border-rose-300 text-[#111111] dark:text-[#F5F5F7]';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={handleClick}
      aria-pressed={active}
      aria-label={label ?? (active ? 'Bỏ yêu thích' : 'Yêu thích')}
      className={`relative inline-flex items-center justify-center gap-1.5 border font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
        size === 'sm' ? 'min-h-[38px] px-3 rounded-full text-xs' : 'min-h-[44px] px-4 rounded-xl text-sm'
      } ${baseTone} ${className}`}
    >
      <span className="relative inline-flex items-center justify-center">
        {burstKey > 0 && active && (
          <span
            key={burstKey}
            aria-hidden="true"
            className="heart-burst pointer-events-none absolute -inset-1.5 rounded-full border-2 border-rose-400"
          />
        )}
        <motion.span
          key={active ? 'liked' : 'idle'}
          initial={active ? { scale: 0.65 } : { scale: 0.9 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 580, damping: 18 }}
          className="inline-flex"
        >
          <Heart
            className={`${size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} transition-colors ${
              active ? 'fill-rose-500 text-rose-500' : ''
            }`}
            aria-hidden="true"
          />
        </motion.span>
      </span>
      {label && <span>{label}</span>}
      {typeof count === 'number' && (
        <span className="tabular-nums opacity-85">({count})</span>
      )}
    </motion.button>
  );
};

/** Subtle morphing shopping bag icon that gently hops on hover/interaction */
export const AnimatedBagIcon: React.FC<{
  active?: boolean;
  className?: string;
}> = ({ active = false, className = 'w-4 h-4' }) => (
  <ShoppingBag
    className={`cart-hop-target transition-transform duration-200 ${active ? 'cart-hop-active' : ''} ${className}`}
    aria-hidden="true"
  />
);

export interface CurtainState {
  active: boolean;
  label: string;
  imageSrc?: string | null;
}

/** Smooth compositor-only sliding curtain with optional hero artwork expansion */
export const PageCurtainTransition: React.FC<{
  curtain: CurtainState;
}> = ({ curtain }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (curtain.active) {
      setVisible(true);
    } else {
      const id = window.setTimeout(() => setVisible(false), 260);
      return () => window.clearTimeout(id);
    }
  }, [curtain.active]);

  if (!visible && !curtain.active) return null;

  return (
    <AnimatePresence>
      {curtain.active && (
        <motion.div
          key="page-curtain"
          aria-hidden="true"
          initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          animate={{
            clipPath: 'inset(0% 0% 0% 0%)',
            transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
          }}
          exit={{
            clipPath: 'inset(0% 0% 100% 0%)',
            transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-[120] bg-[#160A30] flex flex-col items-center justify-center p-6 pointer-events-none select-none overflow-hidden"
        >
          {curtain.imageSrc && (
            <motion.img
              src={curtain.imageSrc}
              alt=""
              referrerPolicy="no-referrer"
              initial={{ scale: 0.92, opacity: 0.25 }}
              animate={{
                scale: 1.04,
                opacity: 0.36,
                transition: { duration: 0.34, ease: [0.16, 1, 0.3, 1] },
              }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="relative z-10 flex flex-col items-center gap-3 text-center">
            {curtain.imageSrc && (
              <motion.img
                src={curtain.imageSrc}
                alt=""
                referrerPolicy="no-referrer"
                initial={{ scale: 0.86, opacity: 0, y: 12 }}
                animate={{
                  scale: 1,
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
                }}
                className="w-28 h-18 sm:w-36 sm:h-22 rounded-2xl object-cover shadow-2xl border border-white/25"
              />
            )}
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.18, delay: 0.04 } }}
              className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight"
            >
              {curtain.label}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
