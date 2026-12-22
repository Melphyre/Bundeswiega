import React, { useId } from 'react';
import MonthAchievementBadge from './MonthAchievementBadge';
import { parseMonthlyStandardWinMonth } from '../achievements/monthlyStandardWins';

export type BadgeRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface AchievementBadgeProps {
  achievementId?: string;
  rarity?: BadgeRarity | string;
  isNew?: boolean;
  unlocked?: boolean;
  className?: string;
  fallbackEmoji?: string;
}

interface RarityVisualConfig {
  rimStart: string;
  rimMid: string;
  rimEnd: string;
  bgInner: string;
  bgOuter: string;
  innerRing: string;
  accent: string;
  accentSoft: string;
  glowClass: string;
}

export const RARITY_STYLES: Record<BadgeRarity, RarityVisualConfig> = {
  common: {
    rimStart: '#e2e8f0',
    rimMid: '#94a3b8',
    rimEnd: '#475569',
    bgInner: '#334155',
    bgOuter: '#0f172a',
    innerRing: '#cbd5e1',
    accent: '#f8fafc',
    accentSoft: '#94a3b8',
    glowClass: 'drop-shadow-[0_0_6px_rgba(148,163,184,0.45)]'
  },
  uncommon: {
    rimStart: '#6ee7b7',
    rimMid: '#10b981',
    rimEnd: '#065f46',
    bgInner: '#064e3b',
    bgOuter: '#022c22',
    innerRing: '#a7f3d0',
    accent: '#34d399',
    accentSoft: '#6ee7b7',
    glowClass: 'drop-shadow-[0_0_10px_rgba(16,185,129,0.6)]'
  },
  rare: {
    rimStart: '#93c5fd',
    rimMid: '#3b82f6',
    rimEnd: '#1e3a8a',
    bgInner: '#1e3a8a',
    bgOuter: '#09163a',
    innerRing: '#bfdbfe',
    accent: '#60a5fa',
    accentSoft: '#93c5fd',
    glowClass: 'drop-shadow-[0_0_12px_rgba(59,130,246,0.7)]'
  },
  epic: {
    rimStart: '#f0abfc',
    rimMid: '#a855f7',
    rimEnd: '#581c87',
    bgInner: '#4c1d95',
    bgOuter: '#1b0938',
    innerRing: '#e9d5ff',
    accent: '#d946ef',
    accentSoft: '#e879f9',
    glowClass: 'drop-shadow-[0_0_14px_rgba(168,85,247,0.8)]'
  },
  legendary: {
    rimStart: '#fef08a',
    rimMid: '#f59e0b',
    rimEnd: '#92400e',
    bgInner: '#78350f',
    bgOuter: '#271203',
    innerRing: '#fde68a',
    accent: '#facc15',
    accentSoft: '#fef08a',
    glowClass: 'drop-shadow-[0_0_18px_rgba(250,204,21,0.9)]'
  }
};

function normalizeRarity(rarity?: string): BadgeRarity {
  if (rarity === 'uncommon' || rarity === 'rare' || rarity === 'epic' || rarity === 'legendary') {
    return rarity;
  }
  return 'common';
}

export const BADGE_ARTWORKS: Record<string, (accent: string, soft: string) => React.ReactNode> = {
  // --- PRÄZISION ---
  sharpshooter: (accent, soft) => (
    <g>
      <circle cx="32" cy="32" r="14" fill="none" stroke={soft} strokeWidth="2.4" />
      <circle cx="32" cy="32" r="8" fill="none" stroke="#ef4444" strokeWidth="2.4" />
      <circle cx="32" cy="32" r="2.8" fill={accent} />
      <path d="M32 14v5M32 45v5M14 32h5M45 32h5" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M44 20L33.5 30.5" stroke="#fbbf24" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M41 19l4 1 1 4-3.5 1-2.5-2.5z" fill="#fbbf24" />
    </g>
  ),
  bullseye_king: (_accent, soft) => (
    <g>
      <circle cx="32" cy="37" r="11" fill="none" stroke={soft} strokeWidth="2.2" />
      <circle cx="32" cy="37" r="5.5" fill="none" stroke="#ef4444" strokeWidth="2.2" />
      <circle cx="32" cy="37" r="2.2" fill="#facc15" />
      <path d="M21 24l3-8 8 5 8-5 3 8H21z" fill="#facc15" stroke="#fef08a" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="24" cy="15" r="1.4" fill="#fef08a" />
      <circle cx="32" cy="19.5" r="1.4" fill="#fef08a" />
      <circle cx="40" cy="15" r="1.4" fill="#fef08a" />
    </g>
  ),
  millimeter: (accent, soft) => (
    <g>
      <rect x="17" y="25" width="30" height="10" rx="2.5" fill="#1e293b" stroke={soft} strokeWidth="2" />
      <path d="M21 25v4M25 25v6M29 25v4M33 25v6M37 25v4M41 25v6" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 35v7l4-3v-4M38 35v7l-4-3v-4" fill={soft} stroke={accent} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="32" cy="19" r="3" fill="none" stroke="#38bdf8" strokeWidth="2" />
      <path d="M32 22v3" stroke="#38bdf8" strokeWidth="2" />
    </g>
  ),
  perfect_balance: (accent, soft) => (
    <g>
      <path d="M32 16v28M23 45h18" stroke="#facc15" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M18 23h28" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18 23l-4 11h8l-4-11zM46 23l-4 11h8l-4-11z" fill="none" stroke={soft} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13 34c1.5 3.5 8.5 3.5 10 0zM41 34c1.5 3.5 8.5 3.5 10 0z" fill="#facc15" />
      <circle cx="32" cy="16" r="2.5" fill="#fef08a" />
    </g>
  ),
  drop_by_drop: (accent, _soft) => (
    <g>
      <path d="M32 15c0 0-8 9.5-8 15a8 8 0 0016 0c0-5.5-8-15-8-15z" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.8" />
      <path d="M29 30a3 3 0 003 3" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M20 42c1.5 3 22.5 3 24 0" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="21" cy="24" r="2" fill="#7dd3fc" />
      <circle cx="43" cy="24" r="2" fill="#7dd3fc" />
    </g>
  ),
  perfectionist: (accent, soft) => (
    <g>
      <ellipse cx="32" cy="17" rx="10" ry="3" fill="none" stroke="#fde047" strokeWidth="2.2" />
      <path d="M32 22l9 10-9 14-9-14 9-10z" fill={soft} stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M23 32h18M32 22v24" stroke="#ffffff" strokeWidth="1.4" strokeOpacity="0.8" />
      <path d="M17 28l2 2-2 2-2-2zM47 28l2 2-2 2-2-2z" fill="#fef08a" />
    </g>
  ),
  poker_face: (_accent, soft) => (
    <g>
      <rect x="17" y="21" width="14" height="20" rx="2.5" transform="rotate(-12 24 31)" fill="#f8fafc" stroke={soft} strokeWidth="1.5" />
      <rect x="33" y="21" width="14" height="20" rx="2.5" transform="rotate(12 40 31)" fill="#f8fafc" stroke={soft} strokeWidth="1.5" />
      <rect x="24" y="19" width="16" height="23" rx="2.8" fill="#ffffff" stroke="#1e293b" strokeWidth="1.8" />
      <path d="M32 25c-2.5 3-4.5 4.8-4.5 6.8a2.5 2.5 0 004 2l-.8 2.7h2.6l-.8-2.7a2.5 2.5 0 004-2c0-2-2-3.8-4.5-6.8z" fill="#0f172a" />
    </g>
  ),
  blitzstart: () => (
    <g>
      <path d="M15 22l9-4v8l-9-4z" fill="#f8fafc" />
      <path d="M22 28h20l5 6v5H17v-5l5-6z" fill="#ef4444" stroke="#fecaca" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="27" y="24" width="10" height="5" rx="1.5" fill="#f8fafc" />
      <circle cx="22" cy="40" r="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.8" />
      <circle cx="42" cy="40" r="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.8" />
      <path d="M12 33h7M11 37h6" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  double_hit: (accent, _soft) => (
    <g>
      <circle cx="25" cy="32" r="9.5" fill="none" stroke="#facc15" strokeWidth="2.2" />
      <circle cx="25" cy="32" r="3" fill="#ef4444" />
      <circle cx="39" cy="32" r="9.5" fill="none" stroke={accent} strokeWidth="2.2" />
      <circle cx="39" cy="32" r="3" fill="#ef4444" />
      <path d="M32 16l2.2 4.5 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="#fef08a" transform="scale(0.6) translate(21,-4)" />
    </g>
  ),

  // --- STRAFEN ---
  lead_hand: (_accent, soft) => (
    <g>
      <path d="M25 20a7 7 0 0114 0v4H25v-4z" fill="none" stroke={soft} strokeWidth="2.6" />
      <path d="M20 24h24l4 19H16l4-19z" fill="#64748b" stroke="#e2e8f0" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M26 33h12M32 28v10" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  schnaepse_king: () => (
    <g>
      <path d="M23 26h18l-2.5 18h-13L23 26z" fill="#e2e8f0" fillOpacity="0.22" stroke="#f8fafc" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M24.6 35h14.8l-1.4 8.5h-12L24.6 35z" fill="#22c55e" />
      <path d="M24 22l2.5-6 5.5 4 5.5-4 2.5 6H24z" fill="#facc15" stroke="#fef08a" strokeWidth="1.2" strokeLinejoin="round" />
    </g>
  ),
  catastrophe: () => (
    <g>
      <path d="M32 15l4 8 9-2-4 8 7 5-8 4 2 9-10-4-10 4 2-9-8-4 7-5-4-8 9 2z" fill="#ef4444" stroke="#fecaca" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M32 25v9" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="39" r="2" fill="#ffffff" />
    </g>
  ),
  consistently_bad: (accent, soft) => (
    <g>
      <path d="M22 29a6 6 0 0111-3.5A7 7 0 0144 31a4.5 4.5 0 01-2 8.5H23a5 5 0 01-1-10.5z" fill={soft} stroke={accent} strokeWidth="1.6" />
      <path d="M25 40v6M32 40v8M39 40v6" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  unlucky_bird: (_accent, soft) => (
    <g>
      <path d="M19 37c2-9 9-14 17-14 4 0 8 2 9 5l4 1-4 3c-1 6-6 11-14 11-4 0-8-1.5-12-6z" fill="#334155" stroke={soft} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="39" cy="27" r="1.6" fill="#facc15" />
      <path d="M21 43l5-5M29 43l4-3" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  eternal_second: () => (
    <g>
      <path d="M23 15l6 11h6l6-11" fill="#3b82f6" stroke="#93c5fd" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="32" cy="35" r="11" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="2" />
      <circle cx="32" cy="35" r="7.5" fill="none" stroke="#64748b" strokeWidth="1.5" />
      <path d="M29 31.5c1-1.5 5.5-1.5 5.5 1.2 0 2-5.5 3.5-5.5 5.8h6" fill="none" stroke="#0f172a" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),

  // --- SPEZIAL ---
  twins: (accent, soft) => (
    <g>
      <circle cx="24" cy="24" r="4.5" fill={soft} stroke={accent} strokeWidth="1.8" />
      <path d="M16 42c0-5.5 3.5-9 8-9s8 3.5 8 9" fill={soft} stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="40" cy="24" r="4.5" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" />
      <path d="M32 42c0-5.5 3.5-9 8-9s8 3.5 8 9" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  doppelganger: (accent, soft) => (
    <g>
      <path d="M20 23c0-3 3-5 7-5s7 2 7 5v8c0 5-3 9-7 9s-7-4-7-9v-8z" fill={soft} stroke={accent} strokeWidth="1.8" />
      <path d="M31 25c0-3 3-5 7-5s7 2 7 5v8c0 5-3 9-7 9s-7-4-7-9v-8z" fill="#0f172a" fillOpacity="0.85" stroke="#c084fc" strokeWidth="1.8" />
      <circle cx="35.5" cy="29" r="1.2" fill="#e9d5ff" />
      <circle cx="40.5" cy="29" r="1.2" fill="#e9d5ff" />
    </g>
  ),
  schnapps_hunter: (accent, _soft) => (
    <g>
      <circle cx="32" cy="32" r="14" fill="none" stroke={accent} strokeWidth="1.8" strokeDasharray="4 3" />
      <path d="M21 27h8l-1.2 11h-5.6L21 27zM35 27h8l-1.2 11h-5.6L35 27z" fill="#f8fafc" fillOpacity="0.22" stroke="#f8fafc" strokeWidth="1.6" />
      <path d="M22 33h6l-.7 4.5h-4.6zM36 33h6l-.7 4.5h-4.6z" fill="#22c55e" />
    </g>
  ),
  triple_seven: () => (
    <g>
      <rect x="15" y="22" width="34" height="20" rx="4" fill="#1e293b" stroke="#facc15" strokeWidth="2" />
      <path d="M26 22v20M38 22v20" stroke="#475569" strokeWidth="1.5" />
      <path d="M18.5 27h4.5l-3 10M30 27h4.5l-3 10M41.5 27H46l-3 10" fill="none" stroke="#facc15" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  mirror_number: (accent, soft) => (
    <g>
      <line x1="32" y1="15" x2="32" y2="49" stroke="#f8fafc" strokeWidth="2" strokeDasharray="3 2" />
      <path d="M27 21L17 32l10 11V21z" fill={soft} stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M37 21l10 11-10 11V21z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" strokeLinejoin="round" />
    </g>
  ),
  round_number: (accent, soft) => (
    <g>
      <circle cx="32" cy="32" r="14" fill="none" stroke="#38bdf8" strokeWidth="3.2" />
      <circle cx="32" cy="32" r="8.5" fill="none" stroke={soft} strokeWidth="2.4" />
      <circle cx="32" cy="32" r="3.5" fill={accent} />
    </g>
  ),
  so_close: (accent, soft) => (
    <g>
      <circle cx="36" cy="32" r="11" fill="none" stroke={soft} strokeWidth="2" />
      <circle cx="36" cy="32" r="5" fill="#ef4444" />
      <path d="M15 24l11.5 6.5" stroke="#facc15" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M25 27l3 4.2-4.8 1.3z" fill={accent} />
    </g>
  ),
  near_death: () => (
    <g>
      <path d="M32 16L48 44H16L32 16z" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 36h5l2.5-6 3 10 2.5-4h7" fill="none" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  outsider: () => (
    <g>
      <path d="M16 42c4-4 28-4 32 0z" fill="#fde047" />
      <path d="M13 44c5 2 33 2 38 0" fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M32 39c0-7 2-13 5-16" fill="none" stroke="#a16207" strokeWidth="3" strokeLinecap="round" />
      <path d="M37 23c-4-3-8-2-10 1 4-1 7 0 10-1zM37 23c4-3 8-1 10 2-4-1-7-1-10-2zM37 23c1-4 4-6 8-5-3 1-5 3-8 5z" fill="#22c55e" />
    </g>
  ),
  shadow: (accent, _soft) => (
    <g>
      <circle cx="27" cy="24" r="5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
      <path d="M17 44c0-6 4.5-10 10-10s10 4 10 10z" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
      <circle cx="37" cy="22" r="5" fill={accent} fillOpacity="0.9" />
      <path d="M27 42c0-6 4.5-10 10-10s10 4 10 10z" fill={accent} fillOpacity="0.88" />
    </g>
  ),
  six_seven: (accent, soft) => (
    <g>
      <rect x="17" y="21" width="14" height="14" rx="3" fill="#f8fafc" stroke={soft} strokeWidth="1.8" />
      <circle cx="21" cy="25" r="1.4" fill="#0f172a" />
      <circle cx="27" cy="25" r="1.4" fill="#0f172a" />
      <circle cx="21" cy="28" r="1.4" fill="#0f172a" />
      <circle cx="27" cy="28" r="1.4" fill="#0f172a" />
      <circle cx="21" cy="31" r="1.4" fill="#0f172a" />
      <circle cx="27" cy="31" r="1.4" fill="#0f172a" />
      <rect x="33" y="29" width="14" height="14" rx="3" fill={soft} stroke={accent} strokeWidth="1.8" />
      <circle cx="37" cy="33" r="1.5" fill="#0f172a" />
      <circle cx="43" cy="39" r="1.5" fill="#0f172a" />
      <circle cx="40" cy="36" r="1.5" fill="#0f172a" />
    </g>
  ),
  four_twenty: () => (
    <g>
      <path d="M32 16c2 6 3 11 0 15-3-4-2-9 0-15z" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.2" />
      <path d="M32 31c-4-5-10-7-14-4 3 4 9 6 14 4zM32 31c4-5 10-7 14-4-3 4-9 6-14 4z" fill="#16a34a" stroke="#bbf7d0" strokeWidth="1.2" />
      <path d="M32 32c-5 0-10 3-11 7 4 1 8-1 11-7zM32 32c5 0 10 3 11 7-4 1-8-1-11-7z" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.2" />
      <path d="M32 33v14" stroke="#86efac" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  sixty_nine: () => (
    <>
      {/* OBEN: Liegende „9“ (Pink/Magenta) – Schleife links, Bogen nach rechts */}
      <circle
        cx="23"
        cy="24"
        r="5.2"
        stroke="#f472b6"
        strokeWidth="2.8"
        fill="none"
      />
      <path
        d="M28.2 24C28.2 19.5 34.5 19.5 41.5 23.5"
        stroke="#f472b6"
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="21.5" cy="22.5" r="1.3" fill="#fbcfe8" />

      {/* UNTEN: Liegende „6“ (Cyan/Blau) – Bogen von links, Schleife rechts */}
      <circle
        cx="41"
        cy="40"
        r="5.2"
        stroke="#38bdf8"
        strokeWidth="2.8"
        fill="none"
      />
      <path
        d="M35.8 40C35.8 44.5 29.5 44.5 22.5 40.5"
        stroke="#38bdf8"
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="42.5" cy="41.5" r="1.3" fill="#e0f2fe" />

      {/* Eindeutige „Nice“-Funkel- & Herz-Akzente */}
      <path
        d="M46.5 14.5L47.7 17.5L50.7 18.7L47.7 19.9L46.5 22.9L45.3 19.9L42.3 18.7L45.3 17.5L46.5 14.5Z"
        fill="#fde047"
      />
      <path
        d="M15.5 43.5C15.5 42 16.8 41.2 18 42.1C19.2 41.2 20.5 42 20.5 43.5C20.5 45.2 18 46.8 18 46.8C18 46.8 15.5 45.2 15.5 43.5Z"
        fill="#fb7185"
      />
    </>
  ),

  // --- VERLAUF ---
  rising_star: () => (
    <g>
      <path d="M16 42l10-9 7 4 13-16" fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39 20h8v8" fill="none" stroke="#86efac" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="33" r="2.2" fill="#f8fafc" />
      <circle cx="33" cy="37" r="2.2" fill="#f8fafc" />
    </g>
  ),
  falling_star: () => (
    <g>
      <path d="M16 21l10 9 7-4 13 16" fill="none" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39 43h8v-8" fill="none" stroke="#fca5a5" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="30" r="2.2" fill="#f8fafc" />
      <circle cx="33" cy="26" r="2.2" fill="#f8fafc" />
    </g>
  ),
  rollercoaster: (accent, _soft) => (
    <g>
      <path d="M14 40c5-14 9-14 14 0s9 14 14 0 5-12 8-12" fill="none" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M19 31v13M32 34v10M43 32v12" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="24" y="21" width="9" height="5" rx="2" fill={accent} stroke="#ffffff" strokeWidth="1.2" />
    </g>
  ),
  sandbagging: (accent, soft) => (
    <g>
      <path d="M22 25h20l3 16c0 2-2 3-4 3H23c-2 0-4-1-4-3l3-16z" fill="#b45309" stroke="#fde68a" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M26 25l-2-5h16l-2 5" fill="#d97706" stroke="#fde68a" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M25 32h14" stroke={soft} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M32 38l4-8h-3l2-6-6 9h3z" fill={accent} />
    </g>
  ),
  small_straight: (accent, soft) => (
    <g>
      <path d="M24 46l5-28h6l5 28H24z" fill="#334155" stroke={soft} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M32 21v4M32 29v5M32 38v6" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="20" cy="36" r="2.5" fill="#22c55e" />
      <circle cx="44" cy="27" r="2.5" fill="#facc15" />
    </g>
  ),
  large_straight: (_accent, soft) => (
    <g>
      <path d="M16 46l12-30h8l12 30H16z" fill="#1e293b" stroke={soft} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M32 18v3M32 24v4M32 31v5M32 39v6" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M27 16h10" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  prime_master: (accent, soft) => (
    <g>
      <path d="M21 21h22v4H21zM23 42h18v4H23z" fill={soft} stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M25 25v17M32 25v17M39 25v17" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="32" cy="17" r="2.5" fill="#facc15" />
    </g>
  ),
  even_line: (accent, soft) => (
    <g>
      <rect x="15" y="27" width="34" height="10" rx="5" fill="#0f172a" stroke={soft} strokeWidth="2" />
      <circle cx="32" cy="32" r="3.5" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.4" />
      <path d="M24 27v10M40 27v10" stroke={accent} strokeWidth="1.6" />
    </g>
  ),
  odd_track: (accent, soft) => (
    <g>
      <path d="M16 25h8v14h8V25h8v14h8" fill="none" stroke={soft} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="25" r="2.4" fill={accent} />
      <circle cx="32" cy="39" r="2.4" fill={accent} />
      <circle cx="40" cy="25" r="2.4" fill={accent} />
    </g>
  ),
  zigzag_course: () => (
    <g>
      <path d="M16 39l8-14 8 14 8-14 8 14" fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="48" cy="39" r="3" fill="#facc15" />
      <circle cx="16" cy="39" r="2.4" fill="#86efac" />
    </g>
  ),
  five_rhythm: (accent, soft) => (
    <g>
      <path d="M22 44l10-26 10 26H22z" fill="none" stroke={soft} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M32 39l10-16" stroke="#facc15" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="42" cy="23" r="2.6" fill={accent} />
      <circle cx="32" cy="39" r="2.4" fill="#f8fafc" />
    </g>
  ),

  // --- ERGEBNIS ---
  lucky_loser: () => (
    <g>
      <circle cx="27" cy="25" r="5.5" fill="#22c55e" />
      <circle cx="37" cy="25" r="5.5" fill="#22c55e" />
      <circle cx="27" cy="35" r="5.5" fill="#16a34a" />
      <circle cx="37" cy="35" r="5.5" fill="#16a34a" />
      <path d="M32 35c0 6-2 10-5 12" fill="none" stroke="#86efac" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  comeback: () => (
    <g>
      <path d="M18 39c4-4 8-9 14-9s10 5 14 9" fill="none" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M32 45V18" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
      <path d="M25 25l7-8 7 8" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  equilibrium: (accent, soft) => (
    <g>
      <circle cx="32" cy="32" r="13.5" fill="#0f172a" stroke={accent} strokeWidth="2" />
      <path d="M32 18.5a13.5 13.5 0 010 27 6.75 6.75 0 010-13.5 6.75 6.75 0 000-13.5z" fill={soft} />
      <circle cx="32" cy="25.25" r="2.3" fill="#0f172a" />
      <circle cx="32" cy="38.75" r="2.3" fill={soft} />
    </g>
  ),

  // --- ANSAGE ---
  prophet: () => (
    <g>
      <circle cx="32" cy="28" r="11" fill="#7e22ce" stroke="#e9d5ff" strokeWidth="2" />
      <path d="M26 24a6 6 0 016-4" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      <path d="M24 41h16l2 5H22l2-5z" fill="#facc15" stroke="#fef08a" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="34" cy="30" r="2" fill="#f0abfc" />
    </g>
  ),
  strategist: (accent, soft) => (
    <g>
      <path d="M23 44h18v3H23zM26 44c1-6 0-12 4-15-4 0-6-2-6-5 0-4 4-7 9-7 3 0 6 2 7 5l2 3-4 2c1 4 2 11 1 17H26z" fill={soft} stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="35" cy="22" r="1.4" fill="#0f172a" />
    </g>
  ),
  calculator: (accent, soft) => (
    <g>
      <rect x="19" y="18" width="26" height="28" rx="3" fill="none" stroke={accent} strokeWidth="2" />
      <path d="M19 26h26M19 34h26M19 42h26" stroke={soft} strokeWidth="1.6" />
      <circle cx="25" cy="26" r="2.6" fill="#facc15" />
      <circle cx="33" cy="26" r="2.6" fill="#facc15" />
      <circle cx="31" cy="34" r="2.6" fill="#38bdf8" />
      <circle cx="39" cy="34" r="2.6" fill="#38bdf8" />
      <circle cx="27" cy="42" r="2.6" fill="#22c55e" />
    </g>
  ),
  thirsty: () => (
    <g>
      <path d="M22 22h16l-2 15H24l-2-15z" fill="#38bdf8" fillOpacity="0.28" stroke="#bae6fd" strokeWidth="2" transform="rotate(-18 30 30)" />
      <path d="M35 33c3 3 4 7 4 11" fill="none" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="39" cy="46" r="2" fill="#7dd3fc" />
    </g>
  ),
  guzzler: () => (
    <g>
      <rect x="17" y="25" width="11" height="17" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.6" />
      <path d="M16 25c0-3 13-3 13 0z" fill="#ffffff" />
      <rect x="36" y="25" width="11" height="17" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.6" />
      <path d="M35 25c0-3 13-3 13 0z" fill="#ffffff" />
      <path d="M30 19l2-3 2 3" fill="none" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),

  // --- MARIO-KART STANDARD ---
  standard_blauer_panzer: () => (
    <g>
      <path d="M18 35c0-8 6-14 14-14s14 6 14 14H18z" fill="#2563eb" stroke="#bfdbfe" strokeWidth="1.8" />
      <path d="M16 35h32c0 4-4 7-16 7s-16-3-16-7z" fill="#f8fafc" stroke="#93c5fd" strokeWidth="1.4" />
      <path d="M32 14l3 7h-6l3-7zM21 20l5 4-4 4-1-8zM43 20l-1 8-4-4 5-4z" fill="#e2e8f0" />
      <path d="M14 27c-3-2-5-1-6 2 3 1 5 2 8 1M50 27c3-2 5-1 6 2-3 1-5 2-8 1" fill="#ffffff" />
    </g>
  ),
  standard_roter_panzer: () => (
    <g>
      <path d="M18 35c0-8 6-14 14-14s14 6 14 14H18z" fill="#dc2626" stroke="#fecaca" strokeWidth="1.8" />
      <path d="M16 35h32c0 4-4 7-16 7s-16-3-16-7z" fill="#f8fafc" stroke="#fca5a5" strokeWidth="1.4" />
      <polygon points="32,23 38,28 35,34 29,34 26,28" fill="none" stroke="#fef08a" strokeWidth="1.8" />
    </g>
  ),
  standard_gruener_panzer: () => (
    <g>
      <path d="M18 35c0-8 6-14 14-14s14 6 14 14H18z" fill="#16a34a" stroke="#bbf7d0" strokeWidth="1.8" />
      <path d="M16 35h32c0 4-4 7-16 7s-16-3-16-7z" fill="#f8fafc" stroke="#86efac" strokeWidth="1.4" />
      <polygon points="32,23 38,28 35,34 29,34 26,28" fill="none" stroke="#ffffff" strokeWidth="1.8" />
    </g>
  ),
  standard_banane: () => (
    <g>
      <path d="M31 16c2 4 1 8-3 12-5 5-9 10-8 16 4-2 8-4 12-7 4 3 8 5 12 7 1-6-3-11-8-16-4-4-5-8-3-12z" fill="#facc15" stroke="#fef08a" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="30" y="14" width="4" height="3" rx="1" fill="#78350f" />
    </g>
  ),
  standard_power_stern: () => (
    <g>
      <path d="M32 14l4.8 10.5 11.2 1.5-8.2 7.8 2 11.2L32 39.5 22.2 45l2-11.2L16 26l11.2-1.5z" fill="#facc15" stroke="#fef08a" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M29 28v4M35 28v4" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  standard_blitz: () => (
    <g>
      <path d="M35 14L20 34h10l-3 16 17-22H33l2-14z" fill="#facc15" stroke="#fef08a" strokeWidth="1.8" strokeLinejoin="round" />
    </g>
  ),
  standard_pilz: () => (
    <g>
      <path d="M17 31c0-9 6.5-15 15-15s15 6 15 15H17z" fill="#ef4444" stroke="#fecaca" strokeWidth="1.8" />
      <circle cx="25" cy="24" r="3" fill="#ffffff" />
      <circle cx="39" cy="24" r="3" fill="#ffffff" />
      <circle cx="32" cy="19" r="2.6" fill="#ffffff" />
      <rect x="25" y="31" width="14" height="13" rx="4" fill="#fef3c7" stroke="#fde68a" strokeWidth="1.6" />
      <path d="M29.5 35v3M34.5 35v3" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  standard_bullet_bill: () => (
    <g>
      <path d="M16 26h20c7 0 12 3 12 6s-5 6-12 6H16v-12z" fill="#1e293b" stroke="#e2e8f0" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M36 27l5 2.5-5 1.5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11 28l5 2-5 2 5 2-5 2" fill="#f97316" />
    </g>
  ),
  standard_drei_gruene_panzer: () => (
    <g>
      <ellipse cx="32" cy="22" rx="6" ry="4.5" fill="#16a34a" stroke="#bbf7d0" strokeWidth="1.5" />
      <ellipse cx="22" cy="38" rx="6" ry="4.5" fill="#16a34a" stroke="#bbf7d0" strokeWidth="1.5" />
      <ellipse cx="42" cy="38" rx="6" ry="4.5" fill="#16a34a" stroke="#bbf7d0" strokeWidth="1.5" />
      <circle cx="32" cy="33" r="11" fill="none" stroke="#86efac" strokeWidth="1.3" strokeDasharray="3 3" />
    </g>
  ),

  // --- NEUE STANDARD-ACHIEVEMENTS ---
  standard_11_meter: () => (
    <g>
      <path d="M18 32V20h28v12" fill="none" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="39" r="6" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
      <polygon points="32,36 34.5,38 33.5,41 30.5,41 29.5,38" fill="#0f172a" />
    </g>
  ),
  standard_golden_goal: () => (
    <g>
      <path d="M17 37V21h30v16" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 21v15M27 21v15M32 21v15M37 21v15M42 21v15M17 28h30" stroke="#fde047" strokeWidth="1" strokeOpacity="0.6" />
      <circle cx="32" cy="33" r="5.5" fill="#fef08a" stroke="#b45309" strokeWidth="1.6" />
    </g>
  ),
  standard_ballkuenstler: (accent, soft) => (
    <g>
      <path d="M18 38c3-14 25-14 28 0" fill="none" stroke={soft} strokeWidth="1.6" strokeDasharray="3 3" />
      <circle cx="20" cy="37" r="4" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.4" />
      <circle cx="32" cy="21" r="4.5" fill="#facc15" stroke="#fef08a" strokeWidth="1.4" />
      <circle cx="44" cy="37" r="4" fill={accent} stroke="#ffffff" strokeWidth="1.4" />
    </g>
  ),
  standard_old_reliable: (accent, soft) => (
    <g>
      <circle cx="32" cy="19" r="3.5" fill="none" stroke={accent} strokeWidth="2.2" />
      <path d="M32 22.5V45M24 27h16" stroke={soft} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M20 35c0 7 5 11 12 11s12-4 12-11" fill="none" stroke="#f8fafc" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M18 37l2-3 3 2M46 37l-2-3-3 2" fill="none" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  standard_robin_hood: () => (
    <g>
      <path d="M24 17c-8 7-8 23 0 30" fill="none" stroke="#d97706" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="24" y1="17" x2="24" y2="47" stroke="#f8fafc" strokeWidth="1.4" />
      <path d="M20 32h24" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M40 28l6 4-6 4z" fill="#facc15" />
    </g>
  ),
  standard_netz: (_accent, soft) => (
    <g>
      <path d="M16 25h32v14H16z" fill="#0f172a" fillOpacity="0.45" stroke={soft} strokeWidth="2" />
      <path d="M22 25v14M28 25v14M34 25v14M40 25v14M16 32h32" stroke="#cbd5e1" strokeWidth="1.3" />
      <circle cx="32" cy="32" r="4.5" fill="#a3e635" stroke="#ffffff" strokeWidth="1.4" />
    </g>
  ),
  standard_aufschlag_ass: () => (
    <g>
      <ellipse cx="29" cy="28" rx="9" ry="11" transform="rotate(-30 29 28)" fill="none" stroke="#38bdf8" strokeWidth="2.4" />
      <path d="M35 36l9 10" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
      <circle cx="42" cy="21" r="4.2" fill="#a3e635" stroke="#fef08a" strokeWidth="1.5" />
      <path d="M33 25l5-2" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  standard_bogey: () => (
    <g>
      <path d="M28 44V17" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M28 17l13 5-13 5z" fill="#ef4444" stroke="#fecaca" strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="32" cy="44" rx="12" ry="3" fill="#fde047" fillOpacity="0.7" />
    </g>
  ),
  standard_double_bogey: (accent, soft) => (
    <g>
      <path d="M21 44l18-24M43 44L25 20" stroke={soft} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M36 19l5 2M23 19l-5 2" stroke={accent} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="42" r="3" fill="#ffffff" />
    </g>
  ),
  standard_par: () => (
    <g>
      <path d="M18 42c6-4 22-4 28 0" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.6" />
      <path d="M31 40V18" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M31 18l11 4.5-11 4.5z" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
    </g>
  ),
  standard_birdie: () => (
    <g>
      <path d="M16 33c5-6 11-5 16 1 5-6 11-7 16-1-5 1-10 4-16 9-6-5-11-8-16-9z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="32" cy="24" r="2.5" fill="#facc15" />
    </g>
  ),
  standard_albatross: (accent, _soft) => (
    <g>
      <path d="M14 29c6-8 13-6 18 1 5-7 12-9 18-1-6 4-11 7-18 13-7-6-12-9-18-13z" fill="#f8fafc" stroke="#93c5fd" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M29 31l3 5 3-5" fill={accent} />
    </g>
  ),
  standard_hole_in_one: () => (
    <g>
      <ellipse cx="32" cy="42" rx="11" ry="3.5" fill="#0f172a" stroke="#22c55e" strokeWidth="2" />
      <path d="M32 17v15" stroke="#facc15" strokeWidth="2.2" strokeDasharray="3 2" />
      <circle cx="32" cy="35" r="4.5" fill="#ffffff" stroke="#fde047" strokeWidth="1.6" />
      <path d="M22 22l2 2-2 2-2-2zM42 22l2 2-2 2-2-2z" fill="#fef08a" />
    </g>
  ),
  standard_schnappsfalle: () => (
    <g>
      <path d="M23 19H41L38.5 45C38.3 46.5 37 47.5 35.5 47.5H28.5C27 47.5 25.7 46.5 25.5 45L23 19Z" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2.2" />
      <path d="M24.4 33H39.6L38.5 45H25.5L24.4 33Z" fill="#22c55e" />
      <path d="M17 24L21 28L17 32M47 24L43 28L47 32" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  standard_fallenkarte_aktiviert: () => (
    <g>
      <rect x="19" y="16" width="26" height="32" rx="4" fill="#1e1b4b" stroke="#7dd3fc" strokeWidth="2.2" />
      <path d="M32 22L39 32L32 42L25 32L32 22Z" fill="#22c55e" stroke="#dcfce7" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="2.5" fill="#fef08a" />
    </g>
  ),
  standard_ins_eigene_loch_gefallen: () => (
    <g>
      <ellipse cx="32" cy="38" rx="14" ry="6.5" fill="#09090b" stroke="#e879f9" strokeWidth="2.2" />
      <ellipse cx="32" cy="38" rx="8" ry="3.2" fill="#22c55e" />
      <path d="M32 15V33M27 28L32 34L37 28" stroke="#f5d0fe" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  standard_doppelschnappsfalle: () => (
    <g>
      <path d="M16 21H29L27 44H18L16 21Z" fill="#14532d" stroke="#86efac" strokeWidth="2" />
      <path d="M16.8 32H28.2L27 44H18L16.8 32Z" fill="#22c55e" />
      <path d="M35 21H48L46 44H37L35 21Z" fill="#14532d" stroke="#86efac" strokeWidth="2" />
      <path d="M35.8 32H47.2L46 44H37L35.8 32Z" fill="#22c55e" />
    </g>
  ),
  standard_vorsichtiger_schluck: () => (
    <g>
      <path d="M22 18H42L39.5 45H24.5L22 18Z" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2.2" />
      <path d="M23.3 25H40.7L40.2 29H23.8L23.3 25Z" fill="#38bdf8" />
      <path d="M27 14H37" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  standard_eine_gosch_voll: () => (
    <g>
      <path d="M19 21H39V44C39 45.6 37.6 47 36 47H22C20.4 47 19 45.6 19 44V21Z" fill="#d97706" stroke="#fef3c7" strokeWidth="2.2" />
      <path d="M39 26H44C46 26 47.5 27.5 47.5 29.5V36.5C47.5 38.5 46 40 44 40H39" stroke="#fef3c7" strokeWidth="2.2" />
      <path d="M20 24H38" stroke="#fde047" strokeWidth="2.6" />
    </g>
  ),

  // --- SPEEDWIEGEN ---
  speed_blitzpraezise: (accent, _soft) => (
    <g>
      <circle cx="32" cy="32" r="13" fill="none" stroke={accent} strokeWidth="2" />
      <path d="M34 17l-9 15h7l-2 15 11-17h-7l0-13z" fill="#facc15" stroke="#fef08a" strokeWidth="1.3" strokeLinejoin="round" />
    </g>
  ),
  speed_zeitlos: (accent, soft) => (
    <g>
      <path d="M22 18h20M22 46h20" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 18c0 8 8 11 8 14s-8 6-8 14M40 18c0 8-8 11-8 14s8 6 8 14" fill="none" stroke={soft} strokeWidth="2" />
      <circle cx="32" cy="32" r="2.5" fill="#facc15" />
    </g>
  ),
  speed_stufenmeister: (accent, soft) => (
    <g>
      <path d="M17 44v-7h7v-7h7v-7h7v-6" fill="none" stroke={soft} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38 17h8l-2 5h-6z" fill={accent} />
    </g>
  ),
  speed_steigerungsmeister: () => (
    <g>
      <path d="M18 42l8-6 6-8 10-11" fill="none" stroke="#f97316" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M37 16l7-1-1 7z" fill="#facc15" />
      <path d="M18 45h28" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  speed_nullsumme: (accent, soft) => (
    <g>
      <circle cx="26" cy="32" r="7.5" fill="none" stroke={soft} strokeWidth="2.6" />
      <circle cx="38" cy="32" r="7.5" fill="none" stroke="#facc15" strokeWidth="2.6" />
      <path d="M32 20l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill={accent} />
    </g>
  ),
  speed_roboter: () => (
    <g>
      <rect x="20" y="22" width="24" height="20" rx="4" fill="#334155" stroke="#93c5fd" strokeWidth="2" />
      <path d="M32 15v7" stroke="#93c5fd" strokeWidth="2.2" />
      <circle cx="32" cy="14" r="2.2" fill="#facc15" />
      <rect x="24" y="28" width="16" height="5" rx="2" fill="#0f172a" />
      <circle cx="28" cy="30.5" r="1.5" fill="#38bdf8" />
      <circle cx="36" cy="30.5" r="1.5" fill="#38bdf8" />
      <path d="M26 37h12" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  speed_speedstar: () => (
    <g>
      <path d="M16 42l12-10M14 35l10-6" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
      <path d="M35 18l3.5 7 7.5 1-5.5 5.2 1.3 7.5L35 35l-6.8 3.7 1.3-7.5L24 26l7.5-1z" fill="#facc15" stroke="#fef08a" strokeWidth="1.6" strokeLinejoin="round" />
    </g>
  ),
  speed_hastig: (accent, soft) => (
    <g>
      <circle cx="35" cy="34" r="11" fill="none" stroke={soft} strokeWidth="2.2" />
      <path d="M32 19h6M35 19v4M35 34l5-5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M13 28h10M15 34h8M13 40h10" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  speed_gemuetlich: () => (
    <g>
      <path d="M21 29h17v9a7 7 0 01-14 0h-3v-9z" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.6" />
      <path d="M38 31h3a3 3 0 010 6h-3" fill="none" stroke="#fef08a" strokeWidth="2" />
      <path d="M25 23c0-2 2-3 2-5M31 23c0-2 2-3 2-5" fill="none" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  speed_warmup: () => (
    <g>
      <path d="M32 16c4 6 9 10 9 17a9 9 0 01-18 0c0-4 2-7 5-10 0 3 2 4 4 4 0-4 0-8 0-11z" fill="#f97316" stroke="#fde047" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 30c2 3 4 5 4 8a4 4 0 01-8 0c0-3 2-5 4-8z" fill="#facc15" />
    </g>
  ),
  speed_kaltstart: () => (
    <g>
      <path d="M32 16v32M18 24l28 16M46 24L18 40" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="32" cy="32" r="4" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.6" />
    </g>
  ),
  speed_spiegellaeufer: (accent, soft) => (
    <g>
      <line x1="32" y1="16" x2="32" y2="48" stroke={soft} strokeWidth="2" strokeDasharray="3 2" />
      <circle cx="24" cy="22" r="3" fill={accent} />
      <path d="M24 26l-4 7 4 4v7" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="40" cy="22" r="3" fill="#38bdf8" />
      <path d="M40 26l4 7-4 4v7" fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  speed_gleichlauf: (accent, soft) => (
    <g>
      <path d="M18 26h24M37 21l5 5-5 5" fill="none" stroke={soft} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 38h24M37 33l5 5-5 5" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  speed_schnappsstufe: () => (
    <g>
      <path d="M18 43h10v-7h8v-7h10" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M35 16h10l-1.5 10h-7L35 16z" fill="#f8fafc" fillOpacity="0.25" stroke="#f8fafc" strokeWidth="1.5" />
      <path d="M36 21h8l-.8 4.5h-6.4z" fill="#22c55e" />
    </g>
  ),
  speed_maxattack: () => (
    <g>
      <path d="M18 39a14 14 0 0128 0" fill="none" stroke="#ef4444" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 39l9-10" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="32" cy="39" r="3" fill="#f8fafc" />
      <path d="M25 22l2-4 5 3 5-3 2 4H25z" fill="#facc15" />
    </g>
  ),
  speed_small_straight: () => (
    <g>
      <path d="M22 45l6-27h8l6 27H22z" fill="#334155" stroke="#93c5fd" strokeWidth="1.6" />
      <path d="M32 21v4M32 29v5M32 38v6" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="34" y="15" width="9" height="6" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
    </g>
  ),
  speed_large_straight: () => (
    <g>
      <path d="M16 46l11-29h10l11 29H16z" fill="#1e293b" stroke="#fde047" strokeWidth="1.8" />
      <path d="M32 20v4M32 27v5M32 35v7" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M23 16l4 5M41 16l-4 5" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  speed_superstart: () => (
    <g>
      <path d="M16 34l6-7h20l6 7v5H16v-5z" fill="#3b82f6" stroke="#bfdbfe" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="27" y="23" width="10" height="5" rx="1.5" fill="#f8fafc" />
      <circle cx="22" cy="40" r="4" fill="#0f172a" stroke="#f8fafc" strokeWidth="1.6" />
      <circle cx="42" cy="40" r="4" fill="#0f172a" stroke="#f8fafc" strokeWidth="1.6" />
      <path d="M11 32l6 2-6 2" fill="#facc15" />
    </g>
  ),
  speed_oedipus: (accent, soft) => (
    <g>
      <path d="M18 24l14-8 14 8H18z" fill={soft} stroke={accent} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M22 24v17M29 24v17M35 24v17M42 24v17" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17 42h30v3H17z" fill={soft} />
    </g>
  ),
  speed_bleib_gerade: () => (
    <g>
      <path d="M16 26h32M16 38h32" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M22 32h20" stroke="#facc15" strokeWidth="2.2" strokeDasharray="4 3" strokeLinecap="round" />
    </g>
  ),
  speed_ungerade_bahn: () => (
    <g>
      <path d="M17 40l7-14 8 14 8-14 7 14" fill="none" stroke="#c084fc" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points="24,22 27,27 21,27" fill="#f97316" />
      <polygon points="40,22 43,27 37,27" fill="#f97316" />
    </g>
  ),
  speed_schlangenlinie: () => (
    <g>
      <path d="M18 42c0-7 28-7 28-14s-28-7-28-14" fill="none" stroke="#22c55e" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="32" cy="21" r="2.3" fill="#f97316" />
      <circle cx="32" cy="35" r="2.3" fill="#f97316" />
    </g>
  ),
  speed_turbo_achterbahnspeed: () => (
    <g>
      <path d="M15 41c7 0 11-18 17-18s4 12-1 12-4-12 2-12 10 18 16 18" fill="none" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M35 14l-5 8h4l-2 7 6-9h-4z" fill="#facc15" />
    </g>
  ),
  speed_fuenfer_takt: (accent, soft) => (
    <g>
      <circle cx="32" cy="32" r="12" fill="none" stroke={soft} strokeWidth="2.2" />
      <path d="M32 32V20M32 32l11-4M32 32l7 10M32 32l-7 10M32 32l-11-4" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="32" r="2.6" fill="#facc15" />
    </g>
  ),
  speed_doppel_null: (accent, _soft) => (
    <g>
      <circle cx="24" cy="32" r="8" fill="none" stroke="#facc15" strokeWidth="2.6" />
      <circle cx="40" cy="32" r="8" fill="none" stroke="#facc15" strokeWidth="2.6" />
      <circle cx="24" cy="32" r="2.5" fill={accent} />
      <circle cx="40" cy="32" r="2.5" fill={accent} />
    </g>
  ),

  // --- TEAMWIEGEN ---
  team_traumteam: () => (
    <g>
      <path d="M21 21h22v14c0 7-11 12-11 12s-11-5-11-12V21z" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="27" r="2.2" fill="#facc15" />
      <circle cx="26.5" cy="33" r="2.2" fill="#facc15" />
      <circle cx="37.5" cy="33" r="2.2" fill="#facc15" />
    </g>
  ),
  team_perfekt: (accent, _soft) => (
    <g>
      <path d="M20 20h24v14c0 8-12 13-12 13s-12-5-12-13V20z" fill="#4c1d95" stroke="#e9d5ff" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="6" fill="none" stroke={accent} strokeWidth="2" />
      <circle cx="32" cy="32" r="2.4" fill="#facc15" />
    </g>
  ),
  team_ausgleich: (accent, soft) => (
    <g>
      <path d="M18 30h28M32 23v21M26 44h12" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17 30h7v6c0 3-3.5 5-3.5 5S17 39 17 36v-6z" fill={soft} stroke={accent} strokeWidth="1.4" />
      <path d="M40 30h7v6c0 3-3.5 5-3.5 5S40 39 40 36v-6z" fill={soft} stroke={accent} strokeWidth="1.4" />
    </g>
  ),
  team_synchron: () => (
    <g>
      <path d="M17 25c4-3 8-3 12 0s8 3 12 0 4-3 6 0" fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17 33c4-3 8-3 12 0s8 3 12 0 4-3 6 0" fill="none" stroke="#7dd3fc" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17 41c4-3 8-3 12 0s8 3 12 0 4-3 6 0" fill="none" stroke="#bae6fd" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  team_rueckendeckung: (accent, soft) => (
    <g>
      <path d="M18 19h22v14c0 8-11 13-11 13s-11-5-11-13V19z" fill="#334155" stroke={soft} strokeWidth="2" />
      <path d="M27 25h17v11c0 6-8.5 10-8.5 10s-8.5-4-8.5-10V25z" fill="#0284c7" stroke={accent} strokeWidth="2" />
    </g>
  ),
  team_taktiker: () => (
    <g>
      <rect x="18" y="21" width="28" height="22" rx="3" fill="#064e3b" stroke="#6ee7b7" strokeWidth="2" />
      <path d="M23 36l6-6 4 3 8-8" fill="none" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23 26l4 4M27 26l-4 4" stroke="#f87171" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  ),
  team_underdog: () => (
    <g>
      <path d="M20 20h24v14c0 8-12 13-12 13s-12-5-12-13V20z" fill="#7c2d12" stroke="#fed7aa" strokeWidth="2" />
      <circle cx="32" cy="35" r="4" fill="#fdba74" />
      <circle cx="26" cy="28" r="1.8" fill="#fdba74" />
      <circle cx="30" cy="25.5" r="1.8" fill="#fdba74" />
      <circle cx="34" cy="25.5" r="1.8" fill="#fdba74" />
      <circle cx="38" cy="28" r="1.8" fill="#fdba74" />
    </g>
  ),
  team_champions: () => (
    <g>
      <path d="M23 21h18v10a9 9 0 01-18 0V21z" fill="#facc15" stroke="#fef08a" strokeWidth="1.6" />
      <path d="M23 23h-4v4a4 4 0 004 4M41 23h4v4a4 4 0 01-4 4" fill="none" stroke="#fef08a" strokeWidth="1.8" />
      <path d="M32 40v5M26 45h12" stroke="#facc15" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  team_nerven: (accent, soft) => (
    <g>
      <ellipse cx="25" cy="32" rx="8" ry="5" transform="rotate(-30 25 32)" fill="none" stroke={soft} strokeWidth="2.8" />
      <ellipse cx="39" cy="32" rx="8" ry="5" transform="rotate(-30 39 32)" fill="none" stroke={accent} strokeWidth="2.8" />
    </g>
  ),
  team_schnapps: () => (
    <g>
      <path d="M19 26h9l-1.5 14h-6L19 26z" fill="#f8fafc" fillOpacity="0.24" stroke="#f8fafc" strokeWidth="1.5" transform="rotate(-10 23 33)" />
      <path d="M36 26h9l-1.5 14h-6L36 26z" fill="#f8fafc" fillOpacity="0.24" stroke="#f8fafc" strokeWidth="1.5" transform="rotate(10 40 33)" />
      <path d="M20.5 34h6l-.7 5h-4.6zM37.5 34h6l-.7 5h-4.6z" fill="#22c55e" />
      <path d="M32 18v4" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  team_spiegel: (accent, soft) => (
    <g>
      <path d="M30 20H19v13c0 7 11 12 11 12V20z" fill={soft} stroke={accent} strokeWidth="1.8" />
      <path d="M34 20h11v13c0 7-11 12-11 12V20z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" />
    </g>
  ),
  team_gleichstand: () => (
    <g>
      <path d="M18 27h11v9c0 5-5.5 8-5.5 8S18 41 18 36v-9z" fill="#3b82f6" stroke="#bfdbfe" strokeWidth="1.6" />
      <path d="M35 27h11v9c0 5-5.5 8-5.5 8S35 41 35 36v-9z" fill="#3b82f6" stroke="#bfdbfe" strokeWidth="1.6" />
      <path d="M25 21l2-4 5 3 5-3 2 4H25z" fill="#facc15" />
    </g>
  ),
  team_unschlagbar: () => (
    <g>
      <path d="M13 27c4-3 7-3 10 0M51 27c-4-3-7-3-10 0" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M22 20h20v14c0 7-10 12-10 12s-10-5-10-12V20z" fill="#facc15" stroke="#ffffff" strokeWidth="1.8" />
      <path d="M32 25l2 4 4 .5-3 2.8.8 4.2-3.8-2-3.8 2 .8-4.2-3-2.8 4-.5z" fill="#ffffff" />
    </g>
  ),
  team_pechvoegel: (_accent, soft) => (
    <g>
      <path d="M20 26a5 5 0 019-3 6 6 0 0110 2 4 4 0 01-2 7H21a4 4 0 01-1-6z" fill={soft} />
      <path d="M21 39l4-4 4 4M35 39l4-4 4 4" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),

  // --- TURNIER ---
  tournament_gold: () => (
    <g>
      <path d="M22 19h20v11a10 10 0 01-20 0V19z" fill="#facc15" stroke="#fef08a" strokeWidth="1.8" />
      <path d="M22 21h-4v4a4 4 0 004 4M42 21h4v4a4 4 0 01-4 4" fill="none" stroke="#fef08a" strokeWidth="1.8" />
      <path d="M32 40v5M25 45h14" stroke="#facc15" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 23l1.6 3.2 3.5.5-2.5 2.5.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.5 3.5-.5z" fill="#ffffff" />
    </g>
  ),
  tournament_silver: () => (
    <g>
      <path d="M22 19h20v11a10 10 0 01-20 0V19z" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.8" />
      <path d="M22 21h-4v4a4 4 0 004 4M42 21h4v4a4 4 0 01-4 4" fill="none" stroke="#f8fafc" strokeWidth="1.8" />
      <path d="M32 40v5M25 45h14" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  tournament_bronze: () => (
    <g>
      <path d="M22 19h20v11a10 10 0 01-20 0V19z" fill="#d97706" stroke="#fde68a" strokeWidth="1.8" />
      <path d="M22 21h-4v4a4 4 0 004 4M42 21h4v4a4 4 0 01-4 4" fill="none" stroke="#fde68a" strokeWidth="1.8" />
      <path d="M32 40v5M25 45h14" stroke="#d97706" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  tournament_second_chance_finalist: () => (
    <g>
      <path d="M20 35a12 12 0 1121 8" fill="none" stroke="#c084fc" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M36 44l6-1-1-6z" fill="#facc15" />
      <circle cx="32" cy="32" r="4" fill="#f8fafc" />
    </g>
  ),
  tournament_second_chance_winner: () => (
    <g>
      <path d="M18 29c4-3 9-3 14 0 5-3 10-3 14 0-1 6-6 10-14 10s-13-4-14-10z" fill="#a855f7" stroke="#f3e8ff" strokeWidth="1.6" />
      <circle cx="26" cy="32" r="1.8" fill="#0f172a" />
      <circle cx="38" cy="32" r="1.8" fill="#0f172a" />
      <path d="M25 22l2-4 5 3 5-3 2 4H25z" fill="#facc15" />
    </g>
  ),
  tournament_schnapskoenig: () => (
    <g>
      <path d="M23 26h18l-2.5 17h-13L23 26z" fill="#f8fafc" fillOpacity="0.22" stroke="#f8fafc" strokeWidth="1.8" />
      <path d="M24.5 34h15l-1.5 8h-12l-1.5-8z" fill="#22c55e" />
      <path d="M24 22l2.5-5 5.5 3.5 5.5-3.5 2.5 5H24z" fill="#facc15" />
    </g>
  ),
  tournament_best_avg: (accent, _soft) => (
    <g>
      <circle cx="32" cy="30" r="10" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
      <circle cx="32" cy="30" r="3" fill={accent} />
      <path d="M22 44h20" stroke="#93c5fd" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  tournament_avg_better_than_rank: () => (
    <g>
      <path d="M22 22h16v8a8 8 0 01-16 0V22z" fill="#94a3b8" stroke="#f8fafc" strokeWidth="1.6" />
      <path d="M24 41l16-19" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
    </g>
  ),
  tournament_tischkoenig: () => (
    <g>
      <rect x="17" y="31" width="30" height="6" rx="2" fill="#94a3b8" stroke="#f8fafc" strokeWidth="1.5" />
      <path d="M22 37v8M42 37v8" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M23 26l3-6 6 4 6-4 3 6H23z" fill="#facc15" stroke="#fef08a" strokeWidth="1.2" />
    </g>
  ),
  tournament_sauber: () => (
    <g>
      <path d="M32 16l8 12-8 16-8-16 8-12z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M19 25l2 2-2 2-2-2zM45 25l2 2-2 2-2-2z" fill="#ffffff" />
    </g>
  ),
  tournament_eiserner_wille: () => (
    <g>
      <path d="M21 20h22v14c0 8-11 13-11 13s-11-5-11-13V20z" fill="#475569" stroke="#e2e8f0" strokeWidth="2" />
      <path d="M32 17v25M26 26h12" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  tournament_durchstarter: () => (
    <g>
      <path d="M32 15c5 5 6 12 6 19H26c0-7 1-14 6-19z" fill="#f8fafc" stroke="#93c5fd" strokeWidth="1.6" />
      <path d="M26 30l-4 5h4M38 30l4 5h-4" fill="#ef4444" />
      <path d="M29 36l3 8 3-8z" fill="#f97316" />
    </g>
  ),
  tournament_konstanz: () => (
    <g>
      <rect x="21" y="21" width="22" height="22" rx="4" transform="rotate(45 32 32)" fill="none" stroke="#c084fc" strokeWidth="2.2" />
      <path d="M18 32h28" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="32" r="3" fill="#facc15" />
    </g>
  ),
  tournament_streber: () => (
    <g>
      <path d="M19 37c-3-6-2-13 3-17M45 37c3-6 2-13-3-17" fill="none" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 22h16v9a8 8 0 01-16 0V22z" fill="#facc15" stroke="#fef08a" strokeWidth="1.5" />
      <path d="M32 39v5M27 44h10" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  tournament_dominator: () => (
    <g>
      <rect x="20" y="18" width="24" height="10" rx="2" fill="#ef4444" stroke="#fecaca" strokeWidth="1.6" />
      <path d="M32 28v17" stroke="#f8fafc" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M17 44h30" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  ),
  tournament_marathon: () => (
    <g>
      <circle cx="22" cy="28" r="5" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
      <circle cx="32" cy="28" r="5" fill="none" stroke="#a855f7" strokeWidth="2.2" />
      <circle cx="42" cy="28" r="5" fill="none" stroke="#facc15" strokeWidth="2.2" />
      <path d="M22 41h20" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  ),
  tournament_pechvogel: () => (
    <g>
      <circle cx="27" cy="29" r="8" fill="none" stroke="#38bdf8" strokeWidth="2" />
      <circle cx="27" cy="29" r="2.5" fill="#facc15" />
      <path d="M36 42v-8h9v8z" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
    </g>
  ),
  tournament_stehauf: () => (
    <g>
      <path d="M18 44l10-10h8l10-10" fill="none" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="41" cy="19" r="2.8" fill="#facc15" />
      <path d="M35 23l5 3" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  tournament_minimalist: (accent, soft) => (
    <g>
      <rect x="21" y="21" width="22" height="22" rx="4" fill="none" stroke={soft} strokeWidth="2.2" />
      <circle cx="27" cy="27" r="2" fill={accent} />
      <circle cx="37" cy="27" r="2" fill={accent} />
      <circle cx="27" cy="37" r="2" fill={accent} />
      <circle cx="37" cy="37" r="2" fill={accent} />
    </g>
  )
};

export const AchievementBadge: React.FC<AchievementBadgeProps> = ({
  achievementId = '',
  rarity = 'common',
  isNew = false,
  unlocked = true,
  className = 'w-12 h-12',
  fallbackEmoji = '🏆'
}) => {
  const uid = useId().replace(/:/g, '');
  const monthlyMonth = parseMonthlyStandardWinMonth(achievementId);
  if (monthlyMonth !== null) {
    return (
      <MonthAchievementBadge
        month={monthlyMonth}
        unlocked={unlocked}
        isNew={isNew}
        className={className}
      />
    );
  }
  const resolvedRarity = normalizeRarity(rarity);
  const style = RARITY_STYLES[resolvedRarity];
  const artworkRenderer = achievementId ? BADGE_ARTWORKS[achievementId] : undefined;
  const safeFallback = fallbackEmoji === 'kart' ? '🏎️' : (fallbackEmoji || '🏆');

  const rimGradId = `bw-rim-${uid}`;
  const bgGradId = `bw-bg-${uid}`;

  return (
    <div
      className={`bw-no-box-contour relative inline-flex items-center justify-center shrink-0 select-none ${style.glowClass} ${className}`}
    >
      <div className="relative w-full h-full rounded-full overflow-hidden">
        <svg viewBox="0 0 64 64" className="w-full h-full block" aria-hidden="true">
          <defs>
            <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={style.rimStart} />
              <stop offset="50%" stopColor={style.rimMid} />
              <stop offset="100%" stopColor={style.rimEnd} />
            </linearGradient>
            <radialGradient id={bgGradId} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor={style.bgInner} />
              <stop offset="100%" stopColor={style.bgOuter} />
            </radialGradient>
          </defs>

          {/* Outer Medallion Rim */}
          <circle cx="32" cy="32" r="30.5" fill={`url(#${rimGradId})`} />
          <circle cx="32" cy="32" r="30.5" fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1" />

          {/* Inner Facet & Recessed Plaque */}
          <circle cx="32" cy="32" r="26" fill={`url(#${bgGradId})`} />
          <circle cx="32" cy="32" r="25.5" fill="none" stroke={style.innerRing} strokeOpacity="0.45" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="22" fill="none" stroke={style.innerRing} strokeOpacity="0.18" strokeWidth="0.9" strokeDasharray="2 3" />

          {/* Top Specular Gloss Arc */}
          <path
            d="M14 21a22 22 0 0136 0"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Medallion Rivets */}
          <circle cx="32" cy="9" r="1.2" fill={style.rimStart} opacity="0.9" />
          <circle cx="32" cy="55" r="1.2" fill={style.rimStart} opacity="0.9" />

          {/* Center Motif */}
          {artworkRenderer ? (
            artworkRenderer(style.accent, style.accentSoft)
          ) : (
            <text x="32" y="39" textAnchor="middle" fontSize="22">
              {safeFallback}
            </text>
          )}
        </svg>

        {/* One-time diagonal light beam sweep upon receiving */}
        {isNew && (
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

export default AchievementBadge;
