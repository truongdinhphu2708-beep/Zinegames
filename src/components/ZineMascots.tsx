import React from 'react';

export const VietnamFlagBadge: React.FC<{ className?: string }> = ({
  className = 'w-14 h-9',
}) => (
  <svg
    viewBox="0 0 60 40"
    className={`rounded-md shadow-sm shrink-0 ${className}`}
    aria-label="Cờ Việt Nam"
  >
    <rect width="60" height="40" rx="5" fill="#DA251D" />
    <polygon
      points="30,8 33.5,18.2 44.3,18.2 35.5,24.5 38.9,34.8 30,28.4 21.1,34.8 24.5,24.5 15.7,18.2 26.5,18.2"
      fill="#FFFF00"
    />
  </svg>
);

export const GamepadHeaderIcon: React.FC<{ className?: string }> = ({
  className = 'w-14 h-10',
}) => (
  <svg
    viewBox="0 0 80 54"
    className={`shrink-0 drop-shadow-sm ${className}`}
    aria-hidden="true"
  >
    <path
      d="M21 10 C13 10 8 18 6 31 C4 41 10 47 17 44 C22 42 25 36 30 36 L50 36 C55 36 58 42 63 44 C70 47 76 41 74 31 C72 18 67 10 59 10 C53 10 50 13 40 13 C30 13 27 10 21 10 Z"
      fill="#FFFFFF"
      stroke="#111827"
      strokeWidth="4.2"
      strokeLinejoin="round"
    />
    <path
      d="M24 19 V30 M18.5 24.5 H29.5"
      stroke="#111827"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
    <circle cx="57" cy="21" r="2.8" fill="#111827" />
    <circle cx="51" cy="27" r="2.8" fill="#111827" />
    <circle cx="62" cy="27" r="2.8" fill="#111827" />
  </svg>
);

export const ZineGamesWordmark: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <span
    className={`inline-flex items-center font-display font-black tracking-tight text-slate-950 select-none ${className}`}
  >
    <span>Zi</span>
    <span className="relative inline-flex items-center">
      N
      <span className="sr-only">E</span>
    </span>
    <span>EGAMES</span>
  </span>
);

export const HeartFrogSvg: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg viewBox="0 0 80 72" className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Little floating heart */}
    <path
      d="M40 14 C37 9 30 10 30 15 C30 20 40 26 40 26 C40 26 50 20 50 15 C50 10 43 9 40 14 Z"
      fill="#F43F5E"
      stroke="#14532D"
      strokeWidth="2.2"
    />
    {/* Frog head & body */}
    <ellipse cx="40" cy="48" rx="28" ry="20" fill="#65B741" stroke="#14532D" strokeWidth="3" />
    <circle cx="24" cy="30" r="10" fill="#65B741" stroke="#14532D" strokeWidth="3" />
    <circle cx="56" cy="30" r="10" fill="#65B741" stroke="#14532D" strokeWidth="3" />
    {/* Eyes */}
    <circle cx="24" cy="30" r="5" fill="#111827" />
    <circle cx="22.5" cy="28.5" r="1.8" fill="#FFFFFF" />
    <circle cx="56" cy="30" r="5" fill="#111827" />
    <circle cx="54.5" cy="28.5" r="1.8" fill="#FFFFFF" />
    {/* Belly */}
    <ellipse cx="40" cy="54" rx="18" ry="11" fill="#DCFCE7" />
    {/* Cute smile */}
    <path d="M33 38 Q40 43 47 38" fill="none" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
    {/* Two hands holding pink hearts */}
    <rect x="20" y="49" width="7" height="19" rx="3.5" fill="#84CC16" stroke="#14532D" strokeWidth="2.2" />
    <rect x="53" y="49" width="7" height="19" rx="3.5" fill="#84CC16" stroke="#14532D" strokeWidth="2.2" />
    <path
      d="M23.5 40 C20 35 13 36 13 42 C13 47 23.5 54 23.5 54 C23.5 54 34 47 34 42 C34 36 27 35 23.5 40 Z"
      fill="#EC4899"
      stroke="#14532D"
      strokeWidth="2.2"
    />
    <path
      d="M56.5 40 C53 35 46 36 46 42 C46 47 56.5 54 56.5 54 C56.5 54 67 47 67 42 C67 36 60 35 56.5 40 Z"
      fill="#EC4899"
      stroke="#14532D"
      strokeWidth="2.2"
    />
  </svg>
);

export const PeekFrogSvg: React.FC<{ className?: string }> = ({
  className = 'w-14 h-12',
}) => (
  <svg viewBox="0 0 84 68" className={`shrink-0 ${className}`} aria-hidden="true">
    <ellipse cx="42" cy="46" rx="28" ry="19" fill="#65B741" stroke="#14532D" strokeWidth="3" />
    <circle cx="24" cy="24" r="10.5" fill="#65B741" stroke="#14532D" strokeWidth="3" />
    <circle cx="60" cy="24" r="10.5" fill="#65B741" stroke="#14532D" strokeWidth="3" />
    <circle cx="24" cy="24" r="5.5" fill="#111827" />
    <circle cx="22" cy="22" r="2" fill="#FFFFFF" />
    <circle cx="60" cy="24" r="5.5" fill="#111827" />
    <circle cx="58" cy="22" r="2" fill="#FFFFFF" />
    <ellipse cx="18" cy="34" rx="4.5" ry="2.5" fill="#FB7185" opacity="0.7" />
    <ellipse cx="66" cy="34" rx="4.5" ry="2.5" fill="#FB7185" opacity="0.7" />
    <ellipse cx="42" cy="54" rx="19" ry="10" fill="#ECFCCB" />
    <path d="M34 36 Q42 42 50 36" fill="none" stroke="#14532D" strokeWidth="2.6" strokeLinecap="round" />
    <ellipse cx="22" cy="54" rx="5.5" ry="8" fill="#84CC16" stroke="#14532D" strokeWidth="2.4" />
    <ellipse cx="62" cy="54" rx="5.5" ry="8" fill="#84CC16" stroke="#14532D" strokeWidth="2.4" />
  </svg>
);

export const GrumpyFrogAvatarSvg: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 120 120" className={className} aria-label="Ảnh đại diện Ếch Zì Nè">
    <rect width="120" height="120" fill="#FFF200" />
    {/* Anger mark */}
    <path
      d="M92 22 L97 27 M102 22 L97 27 M90 31 L97 31 M97 17 L97 24"
      stroke="#E11D48"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
    {/* Frog body */}
    <ellipse cx="60" cy="75" rx="41" ry="32" fill="#65B741" stroke="#14532D" strokeWidth="3.5" />
    <circle cx="34" cy="44" r="14" fill="#65B741" stroke="#14532D" strokeWidth="3.5" />
    <circle cx="86" cy="44" r="14" fill="#65B741" stroke="#14532D" strokeWidth="3.5" />
    {/* Eyebrows */}
    <path d="M26 27 L42 32" stroke="#14532D" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M94 27 L78 32" stroke="#14532D" strokeWidth="3.5" strokeLinecap="round" />
    {/* Eyes */}
    <circle cx="34" cy="45" r="7" fill="#111827" />
    <circle cx="31.5" cy="42.5" r="2.3" fill="#FFFFFF" />
    <circle cx="86" cy="45" r="7" fill="#111827" />
    <circle cx="83.5" cy="42.5" r="2.3" fill="#FFFFFF" />
    {/* Pouting mouth */}
    <path d="M51 54 Q60 59 54 65" fill="none" stroke="#14532D" strokeWidth="3" strokeLinecap="round" />
    <path d="M56 59 Q64 56 69 61" fill="none" stroke="#14532D" strokeWidth="3" strokeLinecap="round" />
    {/* White belly */}
    <ellipse cx="60" cy="84" rx="25" ry="18" fill="#FFFFFF" />
    {/* Crossed arms */}
    <path
      d="M27 83 C40 74 62 76 76 84 C84 89 79 97 68 95 C52 92 38 92 27 89 Z"
      fill="#84CC16"
      stroke="#14532D"
      strokeWidth="3"
    />
    <path
      d="M93 83 C80 74 58 76 44 84 C36 89 41 97 52 95 C68 92 82 92 93 89 Z"
      fill="#84CC16"
      stroke="#14532D"
      strokeWidth="3"
    />
  </svg>
);

export const NonLaSvg: React.FC<{ className?: string }> = ({
  className = 'w-28 h-20',
}) => (
  <svg viewBox="0 0 140 96" className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Green chin strap */}
    <path
      d="M32 54 Q62 94 106 54"
      fill="none"
      stroke="#0D6E4E"
      strokeWidth="5"
      strokeLinecap="round"
    />
    <circle cx="67" cy="74" r="4.5" fill="#0D6E4E" />
    {/* Conical straw hat */}
    <ellipse cx="70" cy="54" rx="58" ry="12" fill="#C49A6C" stroke="#9C7346" strokeWidth="1.5" />
    <path
      d="M12 52 L70 10 L128 52 Q70 66 12 52 Z"
      fill="#E6C999"
      stroke="#B68D5E"
      strokeWidth="1.5"
    />
    {/* Woven ring lines */}
    <path d="M26 42 Q70 52 114 42" fill="none" stroke="#C69C6D" strokeWidth="1.2" />
    <path d="M40 31 Q70 39 100 31" fill="none" stroke="#C69C6D" strokeWidth="1.2" />
    <path d="M54 21 Q70 26 86 21" fill="none" stroke="#C69C6D" strokeWidth="1.2" />
  </svg>
);

export const FirecrackerStrandSvg: React.FC<{ className?: string }> = ({
  className = 'w-24 h-24',
}) => (
  <svg viewBox="0 0 120 120" className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Cord */}
    <path d="M20 14 L98 94" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
    {[0, 1, 2, 3, 4].map((i) => {
      const cx = 30 + i * 15;
      const cy = 24 + i * 15;
      return (
        <g key={i}>
          <g transform={`translate(${cx - 10}, ${cy + 6}) rotate(-32)`}>
            <rect width="20" height="7" rx="2" fill="#DC2626" />
            <rect x="3" width="3" height="7" fill="#FACC15" />
            <rect x="14" width="3" height="7" fill="#FACC15" />
          </g>
          <g transform={`translate(${cx + 8}, ${cy - 10}) rotate(56)`}>
            <rect width="20" height="7" rx="2" fill="#B91C1C" />
            <rect x="3" width="3" height="7" fill="#FACC15" />
            <rect x="14" width="3" height="7" fill="#FACC15" />
          </g>
        </g>
      );
    })}
    {/* Spark burst at bottom */}
    <path
      d="M100 94 L112 90 M100 94 L110 104 M100 94 L98 110 M100 94 L89 105"
      stroke="#F59E0B"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <circle cx="100" cy="94" r="4" fill="#FDE047" />
  </svg>
);

export const MaiBlossomBranchSvg: React.FC<{ className?: string }> = ({
  className = 'w-24 h-16',
}) => (
  <svg viewBox="0 0 140 90" className={`shrink-0 ${className}`} aria-hidden="true">
    <path
      d="M12 72 Q52 54 128 24 M58 52 Q70 30 92 16 M86 42 Q104 52 122 60"
      fill="none"
      stroke="#5C3A21"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    {[
      [34, 62, 1],
      [62, 42, 1.1],
      [90, 20, 0.95],
      [118, 28, 1.05],
      [108, 56, 0.9],
      [78, 58, 0.85],
    ].map(([fx, fy, sc], idx) => (
      <g key={idx} transform={`translate(${fx}, ${fy}) scale(${sc})`}>
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-7"
            rx="4.2"
            ry="6"
            fill="#FACC15"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx="0" cy="0" r="3" fill="#EA580C" />
      </g>
    ))}
  </svg>
);

export const LionDanceEmblemSvg: React.FC<{ className?: string }> = ({
  className = 'w-16 h-16',
}) => (
  <svg viewBox="0 0 80 80" className={`shrink-0 ${className}`} aria-hidden="true">
    {/* Flowing dragon/lion cape */}
    <path
      d="M18 46 Q40 34 62 48 L56 68 Q40 60 22 68 Z"
      fill="#16A34A"
      stroke="#FACC15"
      strokeWidth="2.5"
    />
    {/* Lion head */}
    <circle cx="38" cy="30" r="16" fill="#DC2626" stroke="#FACC15" strokeWidth="2.5" />
    <circle cx="32" cy="27" r="4" fill="#FFFFFF" />
    <circle cx="32" cy="27" r="2" fill="#111827" />
    <circle cx="44" cy="27" r="4" fill="#FFFFFF" />
    <circle cx="44" cy="27" r="2" fill="#111827" />
    <path d="M27 36 Q38 42 49 36" fill="none" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
    {/* Pom-pom */}
    <circle cx="38" cy="12" r="4.5" fill="#FACC15" />
  </svg>
);
