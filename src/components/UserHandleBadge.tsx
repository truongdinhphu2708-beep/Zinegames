import React from 'react';
import { formatAtHandle, isDeveloperHandle } from '../utils/handleUtils';
import { VietnamVerifiedBadge } from './VietnameseQuizModal';
import { BlackTickBadge, PlusBadge } from './MembershipBadges';

interface UserHandleBadgeProps {
  name: string;
  email?: string | null;
  darkSurface?: boolean;
  showDevLabel?: boolean;
  vietnamVerified?: boolean;
  blackTick?: boolean;
  plusActive?: boolean;
  className?: string;
  nameClassName?: string;
}

export const VerifiedBlueCheckIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-label="Tài khoản xác minh"
    className={className}
  >
    <path
      d="M12 1.75L14.88 3.63L18.29 3.24L19.48 6.47L22.25 8.5L21.37 11.83L22.25 15.16L19.48 17.19L18.29 20.42L14.88 20.03L12 21.91L9.12 20.03L5.71 20.42L4.52 17.19L1.75 15.16L2.63 11.83L1.75 8.5L4.52 6.47L5.71 3.24L9.12 3.63L12 1.75Z"
      fill="#1D9BF0"
    />
    <path
      d="M8.5 12.1L10.85 14.45L15.75 9.55"
      stroke="#FFFFFF"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const UserHandleBadge: React.FC<UserHandleBadgeProps> = ({
  name,
  email,
  darkSurface = false,
  showDevLabel = true,
  vietnamVerified = false,
  blackTick = false,
  plusActive = false,
  className = '',
  nameClassName = '',
}) => {
  const formatted = formatAtHandle(name, email);
  const isDev = isDeveloperHandle(formatted, email);

  return (
    <span className={`inline-flex items-center gap-1 min-w-0 ${className}`}>
      <span className={`truncate ${nameClassName}`}>{formatted}</span>
      {isDev && (
        <>
          <VerifiedBlueCheckIcon className="w-4 h-4 shrink-0 drop-shadow-sm" />
          {showDevLabel && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold leading-none whitespace-nowrap shrink-0 border ${
                darkSurface
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/45'
                  : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}
            >
              Nhà phát triển
            </span>
          )}
        </>
      )}
      {blackTick && <BlackTickBadge size="sm" />}
      {plusActive && <PlusBadge size="xs" darkSurface={darkSurface} />}
      {vietnamVerified && <VietnamVerifiedBadge size="xs" />}
    </span>
  );
};
