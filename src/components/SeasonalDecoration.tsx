import React, { useMemo } from 'react';
import { SeasonTheme } from '../types';

export interface SeasonMeta {
  id: SeasonTheme;
  label: string;
  shortDesc: string;
  swatch: string;
  bannerBg: string;
  bannerText: string;
  accentHex: string;
}

export const SEASON_OPTIONS: SeasonMeta[] = [
  {
    id: 'none',
    label: 'Mặc định',
    shortDesc: 'Không phủ hiệu ứng theo mùa',
    swatch: '#8952E8',
    bannerBg: 'bg-[#24104F]',
    bannerText: 'text-[#FFFFFF]',
    accentHex: '#8952E8',
  },
  {
    id: 'spring',
    label: 'Mùa Xuân',
    shortDesc: 'Hoa mai, hoa đào rơi nhẹ & sắc Tết tươi sáng',
    swatch: '#EC4899',
    bannerBg: 'bg-gradient-to-r from-[#BE123C] via-[#DB2777] to-[#D97706]',
    bannerText: 'text-[#FFFFFF]',
    accentHex: '#DB2777',
  },
  {
    id: 'summer',
    label: 'Mùa Hạ',
    shortDesc: 'Ánh nắng vàng rực rỡ & sắc biển tươi mát',
    swatch: '#0284C7',
    bannerBg: 'bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#F59E0B]',
    bannerText: 'text-[#FFFFFF]',
    accentHex: '#0284C7',
  },
  {
    id: 'autumn',
    label: 'Mùa Thu',
    shortDesc: 'Lá vàng rơi êm dịu & sắc hổ phách ấm áp',
    swatch: '#EA580C',
    bannerBg: 'bg-gradient-to-r from-[#9A3412] via-[#C2410C] to-[#D97706]',
    bannerText: 'text-[#FFFFFF]',
    accentHex: '#C2410C',
  },
  {
    id: 'winter',
    label: 'Mùa Đông',
    shortDesc: 'Tuyết trắng rơi nhẹ & sắc xanh băng dịu mắt',
    swatch: '#38BDF8',
    bannerBg: 'bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0284C7]',
    bannerText: 'text-[#FFFFFF]',
    accentHex: '#0369A1',
  },
];

export function getSeasonMeta(theme?: SeasonTheme): SeasonMeta {
  return SEASON_OPTIONS.find((s) => s.id === theme) ?? SEASON_OPTIONS[0];
}

interface ParticleDef {
  id: number;
  leftPct: number;
  size: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  color: string;
}

const SPRING_COLORS = ['#F472B6', '#FBCFE8', '#FACC15', '#FB7185'];
const AUTUMN_COLORS = ['#F59E0B', '#EA580C', '#D97706', '#DC2626'];

function buildParticles(season: SeasonTheme): ParticleDef[] {
  if (season === 'none' || season === 'summer') return [];
  const count = 14;
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx * 37 + 13) % 100;
    const leftPct = (idx * 7.4 + (seed % 5)) % 98;
    const size = season === 'winter' ? 6 + (idx % 4) * 2.5 : 10 + (idx % 4) * 3;
    const durationSec = season === 'winter' ? 8 + (idx % 5) * 1.6 : 7.5 + (idx % 5) * 1.5;
    const delaySec = -((idx * 1.7) % 10);
    const driftPx = idx % 2 === 0 ? 28 + (idx % 4) * 10 : -(24 + (idx % 4) * 10);
    const color =
      season === 'spring'
        ? SPRING_COLORS[idx % SPRING_COLORS.length]
        : season === 'autumn'
          ? AUTUMN_COLORS[idx % AUTUMN_COLORS.length]
          : '#FFFFFF';
    return { id: idx, leftPct, size, durationSec, delaySec, driftPx, color };
  });
}

/** Compositor-only, pointer-events-none seasonal overlay synchronized across desktop & mobile */
export const SeasonalDecoration: React.FC<{ theme?: SeasonTheme }> = React.memo(
  ({ theme = 'none' }) => {
    const particles = useMemo(() => buildParticles(theme), [theme]);

    if (theme === 'none') return null;

    return (
      <div
        aria-hidden="true"
        className="seasonal-overlay pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Subtle ambient corner tint */}
        {theme === 'spring' && (
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#F472B6]/12 blur-3xl" />
        )}
        {theme === 'summer' && (
          <>
            <div className="absolute -top-20 -right-16 w-[340px] h-[340px] rounded-full bg-[#FBBF24]/20 blur-3xl" />
            <div className="absolute -top-24 left-[15%] w-[260px] h-[260px] rounded-full bg-[#38BDF8]/12 blur-3xl" />
          </>
        )}
        {theme === 'autumn' && (
          <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#F59E0B]/14 blur-3xl" />
        )}
        {theme === 'winter' && (
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#BAE6FD]/18 to-transparent" />
        )}

        {/* Falling Petals / Leaves / Snowflakes */}
        {particles.map((p) => (
          <span
            key={p.id}
            className="seasonal-particle absolute -top-6 will-change-transform"
            style={{
              left: `${p.leftPct}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDuration: `${p.durationSec}s`,
              animationDelay: `${p.delaySec}s`,
              ['--drift-x' as string]: `${p.driftPx}px`,
            }}
          >
            {theme === 'winter' ? (
              <span
                className="block w-full h-full rounded-full bg-white/85 shadow-[0_0_6px_rgba(186,230,253,0.95)]"
              />
            ) : theme === 'spring' ? (
              <svg viewBox="0 0 24 24" className="w-full h-full opacity-85">
                <path
                  d="M12 2C15 6 19 8 19 13C19 17.5 15.8 21 12 21C8.2 21 5 17.5 5 13C5 8 9 6 12 2Z"
                  fill={p.color}
                />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-full h-full opacity-85">
                <path
                  d="M12 2L14.8 8.5L21 9L16 13.5L18.5 19.5L12 16L5.5 19.5L8 13.5L3 9L9.2 8.5L12 2Z"
                  fill={p.color}
                />
              </svg>
            )}
          </span>
        ))}
      </div>
    );
  }
);
SeasonalDecoration.displayName = 'SeasonalDecoration';
