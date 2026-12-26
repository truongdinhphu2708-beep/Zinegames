import React from 'react';
import { Crown } from 'lucide-react';

/** Admin-granted verified Black Checkmark badge (strictly controlled via Firestore memberBadges). */
export const BlackTickBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md';
  title?: string;
}> = ({ size = 'sm', title = 'Tài khoản tích đen đã được xác minh bởi quản trị viên' }) => {
  const cls =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'md'
        ? 'w-5 h-5'
        : 'w-4 h-4';

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label={title}
      className={`${cls} shrink-0 inline-block`}
    >
      <title>{title}</title>
      <path
        d="M12 1.75L14.88 3.63L18.29 3.24L19.48 6.47L22.25 8.5L21.37 11.83L22.25 15.16L19.48 17.19L18.29 20.42L14.88 20.03L12 21.91L9.12 20.03L5.71 20.42L4.52 17.19L1.75 15.16L2.63 11.83L1.75 8.5L4.52 6.47L5.71 3.24L9.12 3.63L12 1.75Z"
        fill="#111111"
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
      <path
        d="M8.5 12.1L10.85 14.45L15.75 9.55"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/** Exclusive ZÌ NÈ GAMES PLUS badge (5.000đ / 3 tháng, activated strictly after @dsphu verification). */
export const PlusBadge: React.FC<{
  size?: 'xs' | 'sm';
  darkSurface?: boolean;
}> = ({ size = 'xs', darkSurface = false }) => (
  <span
    aria-label="ZÌ NÈ GAMES PLUS"
    className={`inline-flex items-center gap-0.5 font-extrabold tracking-[0.04em] uppercase whitespace-nowrap shrink-0 border rounded-md ${
      size === 'xs' ? 'px-1.5 py-0.5 text-[10px] leading-none' : 'px-2 py-1 text-[11px] leading-none'
    } ${
      darkSurface
        ? 'bg-[#0B63F6]/25 text-[#93C5FD] border-[#60A5FA]/50'
        : 'bg-[#0B63F6] text-[#FFFFFF] border-[#0B63F6]'
    }`}
  >
    <Crown className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'} aria-hidden="true" />
    <span>PLUS</span>
  </span>
);
