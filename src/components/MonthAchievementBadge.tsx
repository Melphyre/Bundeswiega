import React, { useId } from 'react';
import { getMonthlyStandardAchievementByMonth } from '../achievements/monthlyStandardWins';

export interface MonthAchievementBadgeProps {
  month: number; // 1..12
  unlocked?: boolean;
  isNew?: boolean;
  className?: string;
}

function renderMonthMotif(month: number, accentHex: string): React.ReactNode {
  switch (month) {
    case 1: // Januar: Schneeflocke
      return (
        <g stroke={accentHex} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M32 14v24M21.6 20l20.8 12M42.4 20L21.6 32" />
          <path d="M29 17l3 3 3-3M29 35l3-3 3 3" strokeWidth="1.6" />
          <path d="M22.5 23.8l4.1-.4-1.2-3.9M41.5 28.2l-4.1.4 1.2 3.9" strokeWidth="1.5" />
          <path d="M39.4 19.5l-1.2 3.9 4.1.4M24.6 32.5l1.2-3.9-4.1-.4" strokeWidth="1.5" />
          <circle cx="32" cy="26" r="2.2" fill={accentHex} stroke="none" />
        </g>
      );

    case 2: // Februar: Herz-Knospe / Sprout
      return (
        <g>
          <path d="M32 37V27" stroke="#26A69A" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M32 28c-6.5-4.4-9.5-9.2-6.5-12.5 2.4-2.5 5.4-1.1 6.5 2.1 1.1-3.2 4.1-4.6 6.5-2.1 3 3.3 0 8.1-6.5 12.5z"
            fill={accentHex}
            fillOpacity="0.88"
            stroke={accentHex}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M32 34c-4.5 0-8-2.4-8.5-5.8 3.6 0 6.8 1.9 8.5 5.8zM32 34c4.5 0 8-2.4 8.5-5.8-3.6 0-6.8 1.9-8.5 5.8z"
            fill="#26A69A"
            fillOpacity="0.82"
          />
        </g>
      );

    case 3: // März: Krokus-Blüte
      return (
        <g>
          <path d="M32 38v-9" stroke="#26A69A" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M32 35c-5-1.4-8.5-4.8-9.5-9.2 4.2 1.2 7.5 4.2 9.5 9.2zM32 35c5-1.4 8.5-4.8 9.5-9.2-4.2 1.2-7.5 4.2-9.5 9.2z" fill="#1B7F79" />
          <path
            d="M32 29c-4.5-2.2-6.5-7.2-4.5-12.2 2.4 2.2 4 5.4 4.5 12.2zM32 29c4.5-2.2 6.5-7.2 4.5-12.2-2.4 2.2-4 5.4-4.5 12.2z"
            fill={accentHex}
            fillOpacity="0.72"
            stroke={accentHex}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M32 29c-2.6-4.5-2.6-10.2 0-14 2.6 3.8 2.6 9.5 0 14z" fill={accentHex} />
          <circle cx="32" cy="21" r="1.6" fill="#FDE047" />
        </g>
      );

    case 4: // April: Regentropfen
      return (
        <g>
          <path
            d="M32 14c0 0-9.2 10.6-9.2 16.4a9.2 9.2 0 0018.4 0C41.2 24.6 32 14 32 14z"
            fill={accentHex}
            fillOpacity="0.32"
            stroke={accentHex}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M27.8 30.2a4.6 4.6 0 004.2 4.4"
            fill="none"
            stroke={accentHex}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="21" cy="22" r="1.8" fill={accentHex} fillOpacity="0.85" />
          <circle cx="43.5" cy="21" r="1.4" fill={accentHex} fillOpacity="0.7" />
        </g>
      );

    case 5: // Mai: Frisches Blatt
      return (
        <g>
          <path
            d="M20 36c1-11 9.5-20.5 23-20.5-1 13.5-9.5 21.5-20.5 21.5-1.1 0-1.9-.3-2.5-1z"
            fill={accentHex}
            fillOpacity="0.28"
            stroke={accentHex}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M19.5 37.5L40 18.5" stroke={accentHex} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M27.5 30l-1-6M32.5 25.2l5.8.6M27.5 30l5.6 1.1" stroke={accentHex} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 6: // Juni: Sonne
      return (
        <g>
          <g stroke={accentHex} strokeWidth="2.1" strokeLinecap="round">
            <path d="M32 13v3.8M32 35.2V39M19 26h3.8M41.2 26H45" />
            <path d="M22.8 16.8l2.7 2.7M38.5 32.5l2.7 2.7M41.2 16.8l-2.7 2.7M25.5 32.5l-2.7 2.7" />
          </g>
          <circle cx="32" cy="26" r="7.2" fill={accentHex} fillOpacity="0.34" stroke={accentHex} strokeWidth="2.1" />
          <circle cx="32" cy="26" r="3.4" fill={accentHex} />
        </g>
      );

    case 7: // Juli: Welle
      return (
        <g fill="none" stroke={accentHex} strokeWidth="2.4" strokeLinecap="round">
          <path d="M15 21c4-4 8.5-4 12.5 0s8.5 4 12.5 0 6-3 9-1.5" />
          <path d="M15 28c4-4 8.5-4 12.5 0s8.5 4 12.5 0 6-3 9-1.5" strokeOpacity="0.9" />
          <path d="M16 35c3.8-3.6 8-3.6 11.8 0s8 3.6 11.8 0 5.6-2.5 8.4-1.2" strokeOpacity="0.65" strokeWidth="2.1" />
        </g>
      );

    case 8: // August: Sommer-Sterne & Ähre
      return (
        <g>
          <path
            d="M32 14l2.7 6.8 6.8 2.7-6.8 2.7L32 33l-2.7-6.8-6.8-2.7 6.8-2.7z"
            fill={accentHex}
            fillOpacity="0.35"
            stroke={accentHex}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M43 16l1.3 3.2 3.2 1.3-3.2 1.3L43 25l-1.3-3.2-3.2-1.3 3.2-1.3z" fill={accentHex} />
          <path d="M20.5 29l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill={accentHex} fillOpacity="0.85" />
          <path d="M32 33v6" stroke={accentHex} strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case 9: // September: Eichel
      return (
        <g>
          <path d="M32 13v4" stroke={accentHex} strokeWidth="2.3" strokeLinecap="round" />
          <path
            d="M21 24c0-5 5-7.5 11-7.5s11 2.5 11 7.5z"
            fill={accentHex}
            fillOpacity="0.88"
            stroke={accentHex}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M23 24h18c0 7.2-3.8 12.2-9 14.2-5.2-2-9-7-9-14.2z"
            fill={accentHex}
            fillOpacity="0.28"
            stroke={accentHex}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M26 19.5l4 3M34 19.5l4 3M30 19.5l2 3.5" stroke="#0f172a" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );

    case 10: // Oktober: Kürbis mit Stiel
      return (
        <g>
          <path d="M32 18c.2-2.5 1.4-4 3.4-4.6" stroke="#26A69A" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <ellipse cx="24.5" cy="27.5" rx="6.2" ry="8.5" fill={accentHex} fillOpacity="0.3" stroke={accentHex} strokeWidth="1.8" />
          <ellipse cx="39.5" cy="27.5" rx="6.2" ry="8.5" fill={accentHex} fillOpacity="0.3" stroke={accentHex} strokeWidth="1.8" />
          <ellipse cx="32" cy="27.5" rx="6.8" ry="9.4" fill={accentHex} fillOpacity="0.45" stroke={accentHex} strokeWidth="2" />
          <path d="M26.5 26l2.4-2.2 1.2 2.2zM37.5 26l-2.4-2.2-1.2 2.2z" fill="#0f172a" fillOpacity="0.82" />
          <path d="M27.5 31.2l2.2 1.6 2.3-1.4 2.3 1.4 2.2-1.6" stroke="#0f172a" strokeOpacity="0.82" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      );

    case 11: // November: Wind & Nebelblatt
      return (
        <g fill="none" stroke={accentHex} strokeLinecap="round">
          <path d="M16 21h20a3.5 3.5 0 10-3.2-5" strokeWidth="2.2" />
          <path d="M14 27.5h29a3.5 3.5 0 11-3.2 5" strokeWidth="2.2" strokeOpacity="0.9" />
          <path d="M19 34h16" strokeWidth="2" strokeOpacity="0.65" />
          <path
            d="M41.5 18.5c3.5.5 6.5 3 6.5 6.8-3.8 0-6.5-2.6-6.5-6.8z"
            fill={accentHex}
            fillOpacity="0.45"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>
      );

    case 12: // Dezember: Tanne mit Stern
      return (
        <g>
          <path
            d="M32 18l-8 9h5l-6.5 8h19L35 27h5l-8-9z"
            fill={accentHex}
            fillOpacity="0.34"
            stroke={accentHex}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="30" y="35" width="4" height="4.2" rx="1" fill={accentHex} />
          <path d="M32 11.2l1.3 2.8 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z" fill="#FACC15" />
        </g>
      );

    default:
      return null;
  }
}

export const MonthAchievementBadge: React.FC<MonthAchievementBadgeProps> = ({
  month,
  unlocked = true,
  isNew = false,
  className = 'w-12 h-12',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = getMonthlyStandardAchievementByMonth(month) ?? getMonthlyStandardAchievementByMonth(1)!;
  const bgGradId = `bw-month-bg-${uid}`;
  const sheenGradId = `bw-month-sheen-${uid}`;

  const accentHex = unlocked ? meta.accentHex : '#64748b';
  const ringOpacity = unlocked ? 0.95 : 0.48;
  const plaqueStroke = unlocked ? '#26A69A' : '#475569';

  return (
    <div
      className={`bw-no-box-contour relative inline-flex items-center justify-center shrink-0 select-none rounded-full transition-all duration-300 ${
        unlocked ? '' : 'grayscale opacity-50'
      } ${className}`}
      style={{
        color: accentHex,
        isolation: 'isolate',
      }}
      title={unlocked ? meta.title : `${meta.title} (gesperrt)`}
    >
      {/* Weicher RGB-Halo hinter dem Badge ohne Weiß-Clipping */}
      {unlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-full"
          style={{
            zIndex: -1,
            background: `radial-gradient(circle, rgba(${meta.accentRgb}, 0.36) 0%, rgba(${meta.accentRgb}, 0.14) 55%, rgba(${meta.accentRgb}, 0) 78%)`,
            boxShadow: `0 0 12px rgba(${meta.accentRgb}, 0.45), 0 0 24px rgba(${meta.accentRgb}, 0.22)`,
          }}
        />
      )}

      <div className="relative w-full h-full rounded-full overflow-hidden">
        <svg viewBox="0 0 64 64" className="w-full h-full block" aria-hidden="true">
          <defs>
            <radialGradient id={bgGradId} cx="35%" cy="28%" r="74%">
              <stop offset="0%" stopColor={unlocked ? '#1e293b' : '#1e293b'} />
              <stop offset="60%" stopColor={unlocked ? '#0f2728' : '#0f172a'} />
              <stop offset="100%" stopColor="#090f1a" />
            </radialGradient>
            <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={unlocked ? '#26A69A' : '#64748b'} stopOpacity="0.45" />
              <stop offset="100%" stopColor={accentHex} stopOpacity="0.15" />
            </linearGradient>
          </defs>

          {/* Dunkle Medaillen-Basis */}
          <circle cx="32" cy="32" r="30" fill={`url(#${bgGradId})`} />

          {/* Sauberer currentColor-Außenrahmen */}
          <circle
            cx="32"
            cy="32"
            r="29.5"
            fill="none"
            stroke="currentColor"
            strokeOpacity={ringOpacity}
            strokeWidth="2.4"
          />

          {/* Dezenter Teal-Innenring */}
          <circle
            cx="32"
            cy="32"
            r="25.2"
            fill="none"
            stroke={plaqueStroke}
            strokeOpacity={unlocked ? 0.55 : 0.25}
            strokeWidth="1.2"
          />

          {/* Saisonales Innenfeld */}
          <circle cx="32" cy="32" r="24" fill={`url(#${sheenGradId})`} opacity={unlocked ? 0.38 : 0.16} />

          {/* Saisonales Monatsmotiv */}
          {renderMonthMotif(meta.month, accentHex)}

          {/* Monatskürzel-Plakette unten */}
          <rect
            x="20"
            y="43"
            width="24"
            height="10.5"
            rx="5.25"
            fill="#0b1322"
            fillOpacity="0.92"
            stroke={unlocked ? accentHex : '#475569'}
            strokeOpacity={unlocked ? 0.65 : 0.35}
            strokeWidth="1"
          />
          <text
            x="32"
            y="50.6"
            textAnchor="middle"
            fill={unlocked ? accentHex : '#94a3b8'}
            fontSize="6.6"
            fontWeight="900"
            letterSpacing="0.8"
            style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
          >
            {meta.shortLabel}
          </text>
        </svg>

        {isNew && unlocked && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
          >
            <span className="animate-badge-shine bw-badge-shine-beam" />
          </span>
        )}
      </div>
    </div>
  );
};

export default MonthAchievementBadge;
