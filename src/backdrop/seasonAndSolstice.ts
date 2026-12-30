import {
  getSeasonBase,
  type OverrideMode,
  type SeasonBaseId,
} from './seasonLayers';

export type { OverrideMode, SeasonBaseId };
export type SeasonSelection = 'auto' | SeasonBaseId;

export type SpecialThemePriority = 'daily_special' | 'seasonal_event';

export type SpecialThemeId =
  | 'valentines'
  | 'womens-day'
  | 'mens-day'
  | 'star-wars-day'
  | 'perseids'
  | 'cherry-blossom'
  | 'spring-equinox'
  | 'carnival'
  | 'oktoberfest'
  | 'halloween'
  | 'christmas'
  | 'fireworks'
  | 'summer-solstice'
  | 'winter-solstice';

export interface SpecialThemeConfig {
  id: SpecialThemeId;
  label: string;
  icon: string;
  periodLabel: string;
  badgeLabel?: string;
  priority: SpecialThemePriority;
  /** Whether this overlay renders particle effects that pause when a daily special is active. */
  hasParticleOverlay?: boolean;
  windows: Array<{ startMonth: number; startDay: number; endMonth: number; endDay: number }>;
  supportsBonfire?: boolean;
}

export const SPECIAL_THEMES: SpecialThemeConfig[] = [
  {
    id: 'valentines',
    label: 'Valentinstag',
    icon: '♥',
    periodLabel: '14.02. (Tagesspecial – Herzen & Rosenblüten)',
    priority: 'daily_special',
    hasParticleOverlay: true,
    windows: [{ startMonth: 2, startDay: 14, endMonth: 2, endDay: 14 }],
  },
  {
    id: 'womens-day',
    label: 'Weltfrauentag',
    icon: '♀',
    periodLabel: '08.03. (Tagesspecial – ♀-Symbole)',
    priority: 'daily_special',
    hasParticleOverlay: true,
    windows: [{ startMonth: 3, startDay: 8, endMonth: 3, endDay: 8 }],
  },
  {
    id: 'mens-day',
    label: 'Internationaler Männertag',
    icon: '♂',
    periodLabel: '19.11. (Tagesspecial – ♂-Symbole)',
    priority: 'daily_special',
    hasParticleOverlay: true,
    windows: [{ startMonth: 11, startDay: 19, endMonth: 11, endDay: 19 }],
  },
  {
    id: 'star-wars-day',
    label: 'Star Wars Day',
    icon: '⚔️',
    periodLabel: '04.05. (Tagesspecial – Lichtschwert-Duell & Laserschüsse)',
    badgeLabel: 'May the 4th · 04.05.',
    priority: 'daily_special',
    hasParticleOverlay: true,
    windows: [{ startMonth: 5, startDay: 4, endMonth: 5, endDay: 4 }],
  },
  {
    id: 'perseids',
    label: 'Perseiden',
    icon: '🌠',
    periodLabel: '09.08. – 14.08. (Nacht-Special · verstärkte Sternschnuppen)',
    badgeLabel: 'Nacht-Special · Peak 12.08.',
    priority: 'seasonal_event',
    hasParticleOverlay: false,
    windows: [{ startMonth: 8, startDay: 9, endMonth: 8, endDay: 14 }],
  },
  {
    id: 'cherry-blossom',
    label: 'Kirschblüten',
    icon: '🌸',
    periodLabel: '01.03. – 15.04.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 3, startDay: 1, endMonth: 4, endDay: 15 }],
  },
  {
    id: 'spring-equinox',
    label: 'Frühlingsanfang',
    icon: '🌱',
    periodLabel: '16.04. – 25.04. (Triebe, junge Blätter & feiner Lichtstaub)',
    badgeLabel: 'Frühling · 16.04.–25.04.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 4, startDay: 16, endMonth: 4, endDay: 25 }],
  },
  {
    id: 'carnival',
    label: 'Karneval',
    icon: '🎭',
    periodLabel: '01.02. – 28.02.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 2, startDay: 1, endMonth: 2, endDay: 28 }],
  },
  {
    id: 'summer-solstice',
    label: 'Sommersonnenwende',
    icon: '☀️',
    periodLabel: '19.06. – 23.06. (verlängerte Goldene Stunde + Nachtfeuer)',
    priority: 'seasonal_event',
    hasParticleOverlay: false,
    windows: [{ startMonth: 6, startDay: 19, endMonth: 6, endDay: 23 }],
    supportsBonfire: true,
  },
  {
    id: 'oktoberfest',
    label: 'Oktoberfest / Wiesn',
    icon: '🥨',
    periodLabel: '19.09. – 05.10. (Lichterkette, Wimpel, Partikel & Wiesn-Silhouette)',
    badgeLabel: 'Wiesn · 19.09.–05.10.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 9, startDay: 19, endMonth: 10, endDay: 5 }],
  },
  {
    id: 'halloween',
    label: 'Halloween',
    icon: '🎃',
    periodLabel: '20.10. – 05.11.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 10, startDay: 20, endMonth: 11, endDay: 5 }],
  },
  {
    id: 'winter-solstice',
    label: 'Wintersonnenwende',
    icon: '🌌',
    periodLabel: '19.12. – 23.12. (tiefe Dämmerung + Nachtfeuer)',
    priority: 'seasonal_event',
    hasParticleOverlay: false,
    windows: [{ startMonth: 12, startDay: 19, endMonth: 12, endDay: 23 }],
    supportsBonfire: true,
  },
  {
    id: 'christmas',
    label: 'Weihnachten',
    icon: '🎄',
    periodLabel: '21.12. – 28.12.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 12, startDay: 21, endMonth: 12, endDay: 28 }],
  },
  {
    id: 'fireworks',
    label: 'Feuerwerk',
    icon: '🎆',
    periodLabel: '29.12. – 05.01.',
    priority: 'seasonal_event',
    hasParticleOverlay: true,
    windows: [{ startMonth: 12, startDay: 29, endMonth: 1, endDay: 5 }],
  },
];

export const SEASON_SELECTION_OPTIONS: Array<{ id: SeasonSelection; label: string; icon: string; subtitle: string }> = [
  { id: 'auto', label: 'AUTO', icon: '🗓️', subtitle: 'Automatisch nach Datum' },
  { id: 'spring', label: 'Frühling', icon: '🌱', subtitle: 'März – Mai' },
  { id: 'summer', label: 'Sommer', icon: '☀️', subtitle: 'Juni – August' },
  { id: 'autumn', label: 'Herbst', icon: '🍂', subtitle: 'September – November' },
  { id: 'winter', label: 'Winter', icon: '❄️', subtitle: 'Dezember – Februar' },
];

export function resolveSeasonBase(
  selection: SeasonSelection,
  date: Date = new Date()
): SeasonBaseId {
  if (selection !== 'auto') return selection;
  return getSeasonBase(date);
}

function isDateInWindow(
  month: number,
  day: number,
  w: { startMonth: number; startDay: number; endMonth: number; endDay: number }
): boolean {
  const current = month * 100 + day;
  const start = w.startMonth * 100 + w.startDay;
  const end = w.endMonth * 100 + w.endDay;
  return start <= end ? current >= start && current <= end : current >= start || current <= end;
}

export function resolveSpecialThemes(
  overrides: Partial<Record<SpecialThemeId, OverrideMode>>,
  date: Date = new Date()
): Record<SpecialThemeId, boolean> {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const result = {} as Record<SpecialThemeId, boolean>;

  for (const cfg of SPECIAL_THEMES) {
    const mode = overrides[cfg.id] ?? 'auto';
    if (mode === 'on') result[cfg.id] = true;
    else if (mode === 'off') result[cfg.id] = false;
    else result[cfg.id] = cfg.windows.some((w) => isDateInWindow(m, d, w));
  }
  return result;
}

export function applySpecialThemePriority(
  rawActive: Record<SpecialThemeId, boolean>
): {
  effectiveActive: Record<SpecialThemeId, boolean>;
  activeDailySpecials: SpecialThemeId[];
  activeDailySpecial: SpecialThemeId | null;
  overriddenSeasonalEvents: SpecialThemeId[];
} {
  const activeDailySpecials: SpecialThemeId[] = [];
  for (const cfg of SPECIAL_THEMES) {
    if (cfg.priority === 'daily_special' && rawActive[cfg.id]) {
      activeDailySpecials.push(cfg.id);
    }
  }

  const activeDailySpecial = activeDailySpecials[0] ?? null;
  const effectiveActive: Record<SpecialThemeId, boolean> = { ...rawActive };
  const overriddenSeasonalEvents: SpecialThemeId[] = [];

  if (activeDailySpecial !== null) {
    for (const cfg of SPECIAL_THEMES) {
      if (
        cfg.priority === 'seasonal_event' &&
        cfg.hasParticleOverlay &&
        rawActive[cfg.id]
      ) {
        effectiveActive[cfg.id] = false;
        overriddenSeasonalEvents.push(cfg.id);
      }
    }
  }

  return {
    effectiveActive,
    activeDailySpecials,
    activeDailySpecial,
    overriddenSeasonalEvents,
  };
}

export function isNightHour(date: Date = new Date()): boolean {
  const h = date.getHours();
  return h >= 20 || h < 6;
}

export function isPerseidsPeakDate(date: Date = new Date()): boolean {
  return date.getMonth() + 1 === 8 && date.getDate() === 12;
}

const SYNODIC_MONTH_DAYS = 29.530588853;
const REF_FULL_MOON_UTC_MS = Date.UTC(2000, 0, 21, 4, 40, 0);
const MS_PER_DAY = 86_400_000;

/**
 * Deterministic astronomical full-moon slot: strictly ONE day per calendar month
 * so every player sees the blood moon simultaneously once each month.
 */
export function getMonthlyBloodMoonDay(year: number, monthIndex0: number): number {
  const monthStartMs = Date.UTC(year, monthIndex0, 1, 0, 0, 0);
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const nStart = Math.floor((monthStartMs - REF_FULL_MOON_UTC_MS) / (SYNODIC_MONTH_DAYS * MS_PER_DAY)) - 1;

  for (let n = nStart; n <= nStart + 3; n++) {
    const fmDate = new Date(REF_FULL_MOON_UTC_MS + n * SYNODIC_MONTH_DAYS * MS_PER_DAY);
    if (fmDate.getUTCFullYear() === year && fmDate.getUTCMonth() === monthIndex0) {
      return Math.max(1, Math.min(daysInMonth, fmDate.getUTCDate()));
    }
  }

  return Math.min(15, daysInMonth);
}

export function getMonthlyBloodMoonDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m0 = date.getMonth();
  const day = getMonthlyBloodMoonDay(y, m0);
  return `${y}-${String(m0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isBloodMoonDate(date: Date = new Date()): boolean {
  return date.getDate() === getMonthlyBloodMoonDay(date.getFullYear(), date.getMonth());
}

export function shouldShowSolsticeBonfire(params: {
  bonfireMode: OverrideMode;
  activeThemes: Record<SpecialThemeId, boolean>;
  date?: Date;
  isRaining?: boolean;
}): boolean {
  if (params.bonfireMode === 'off') return false;
  if (params.bonfireMode === 'on') return true;
  const night = isNightHour(params.date ?? new Date());
  const solsticeActive =
    params.activeThemes['summer-solstice'] || params.activeThemes['winter-solstice'];
  return night && solsticeActive && !(params.isRaining ?? false);
}

export function advanceCloudOffset(
  currentOffset: number,
  deltaSec: number,
  baseSpeedPxPerSec: number,
  tileWidth: number,
  rainBlend: number
): number {
  if (tileWidth <= 0) return 0;
  const clampedDelta = Math.max(0, Math.min(0.05, deltaSec));
  const speedMultiplier = 1 + Math.max(0, Math.min(1, rainBlend)) * 0.3;
  const next = (currentOffset + clampedDelta * baseSpeedPxPerSec * speedMultiplier) % tileWidth;
  return next < 0 ? next + tileWidth : next;
}
