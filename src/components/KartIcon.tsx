import React from 'react';

interface KartIconProps {
  className?: string;
  size?: number;
  title?: string;
}

export const KartIcon: React.FC<KartIconProps> = ({
  className = 'w-8 h-8 inline-block align-middle',
  size,
  title = 'Go-Kart Superstart'
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id="kartChassisGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="55%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id="kartBoostGrad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#fef08a" />
        </linearGradient>
        <linearGradient id="kartHelmetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {/* Speed / Start-Boost Streaks */}
      <line x1="2" y1="24" x2="16" y2="24" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      <line x1="5" y1="31" x2="15" y2="31" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" opacity="0.95" />
      <line x1="1" y1="38" x2="13" y2="38" stroke="#2dd4bf" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />

      {/* Exhaust Boost Flame */}
      <path
        d="M15 39 L6 36 L11 39.5 L5 42.5 L15 43 Z"
        fill="url(#kartBoostGrad)"
      />

      {/* Rear Wing / Spoiler */}
      <path
        d="M14 27 L20 27 L22 36 L16 36 Z"
        fill="#0f172a"
        stroke="#334155"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="12" y="25" width="9" height="3" rx="1.2" fill="#f59e0b" />

      {/* Driver Seat */}
      <path
        d="M24 27 C24 25 27 25 28 27 L31 39 L23 39 Z"
        fill="#1e293b"
        stroke="#475569"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Driver Torso & Arms */}
      <path
        d="M27 28 C30 27 33 28 35 31 L40 31.5"
        fill="none"
        stroke="#f8fafc"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="40.5" cy="31.5" r="1.7" fill="#fbbf24" />

      {/* Driver Helmet & Visor */}
      <circle cx="31.5" cy="21.5" r="6.2" fill="url(#kartHelmetGrad)" stroke="#0f172a" strokeWidth="1.4" />
      <path
        d="M32.5 19 C35.5 19 37.5 20.3 37.5 22.3 C37.5 23.6 35.4 24.4 32.5 24 Z"
        fill="#0f172a"
      />
      <path
        d="M28.3 18.2 C29.5 17 31.3 16.7 32.8 17.1"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.8"
      />

      {/* Steering Column & Wheel */}
      <line x1="39" y1="36" x2="42" y2="29" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="40.2" y1="27.5" x2="43.2" y2="30.5" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />

      {/* Main Go-Kart Chassis & Side Pod */}
      <path
        d="M16 37 L42 35 L56 38.5 C58.5 39 59.5 41 59 43 L56 44.5 L17 44.5 C15 44.5 14 42.5 14.5 40.5 Z"
        fill="url(#kartChassisGrad)"
        stroke="#0f172a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Racing Speed Stripe on Chassis */}
      <path
        d="M24 38.8 L51 39.8 L49 42.2 L23 41.5 Z"
        fill="#fbbf24"
        opacity="0.95"
      />

      {/* Front Nose Accent */}
      <path
        d="M46 36 L55 38.5 L53 41 L45 39 Z"
        fill="#0f172a"
        opacity="0.25"
      />

      {/* Rear Wheel */}
      <circle cx="21" cy="45.5" r="7.5" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
      <circle cx="21" cy="45.5" r="3.6" fill="#cbd5e1" />
      <circle cx="21" cy="45.5" r="1.4" fill="#0f172a" />

      {/* Front Wheel */}
      <circle cx="49" cy="46.2" r="6.6" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
      <circle cx="49" cy="46.2" r="3.1" fill="#cbd5e1" />
      <circle cx="49" cy="46.2" r="1.2" fill="#0f172a" />
    </svg>
  );
};

interface AchievementIconProps {
  icon?: string | null;
  className?: string;
  kartClassName?: string;
}

export const AchievementIcon: React.FC<AchievementIconProps> = ({
  icon,
  className = '',
  kartClassName = 'w-[1.2em] h-[1.2em] inline-block align-middle shrink-0'
}) => {
  const normalized = String(icon || '').trim();
  if (normalized === 'kart') {
    return <KartIcon className={kartClassName} />;
  }
  if (normalized.startsWith('fa-') || normalized.startsWith('fas ') || normalized.startsWith('far ') || normalized.startsWith('fab ')) {
    return <i className={`${normalized} ${className}`.trim()} aria-hidden="true"></i>;
  }
  return <span className={className}>{normalized || '🏆'}</span>;
};

export default KartIcon;
