import {
  getSeasonBase,
  type OverrideMode,
  type SeasonBaseId,
} from './seasonLayers';

export type { OverrideMode, SeasonBaseId };
export type SeasonSelection = 'auto' | SeasonBaseId;

export type SpecialThemeId =
  | 'cherry-blossom'
  | 'carnival'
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
  windows: Array<{ startMonth: number; startDay: number; endMonth: number; endDay: number }>;
  supportsBonfire?: boolean;
}

export const SPECIAL_THEMES: SpecialThemeConfig[] = [
  {
    id: 'cherry-blossom',
    label: 'Kirschblüten',
    icon: '🌸',
    periodLabel: '01.03. – 15.04.',
    windows: [{ startMonth: 3, startDay: 1, endMonth: 4, endDay: 15 }],
  },
  {
    id: 'carnival',
    label: 'Karneval',
    icon: '🎭',
    periodLabel: '01.02. – 28.02.',
    windows: [{ startMonth: 2, startDay: 1, endMonth: 2, endDay: 28 }],
  },
  {
    id: 'summer-solstice',
    label: 'Sommersonnenwende',
    icon: '☀️',
    periodLabel: '19.06. – 23.06. (verlängerte Goldene Stunde + Nachtfeuer)',
    windows: [{ startMonth: 6, startDay: 19, endMonth: 6, endDay: 23 }],
    supportsBonfire: true,
  },
  {
    id: 'halloween',
    label: 'Halloween',
    icon: '🎃',
    periodLabel: '20.10. – 05.11.',
    windows: [{ startMonth: 10, startDay: 20, endMonth: 11, endDay: 5 }],
  },
  {
    id: 'winter-solstice',
    label: 'Wintersonnenwende',
    icon: '🌌',
    periodLabel: '19.12. – 23.12. (tiefe Dämmerung + Nachtfeuer)',
    windows: [{ startMonth: 12, startDay: 19, endMonth: 12, endDay: 23 }],
    supportsBonfire: true,
  },
  {
    id: 'christmas',
    label: 'Weihnachten',
    icon: '🎄',
    periodLabel: '21.12. – 28.12.',
    windows: [{ startMonth: 12, startDay: 21, endMonth: 12, endDay: 28 }],
  },
  {
    id: 'fireworks',
    label: 'Feuerwerk',
    icon: '🎆',
    periodLabel: '29.12. – 05.01.',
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

export function isNightHour(date: Date = new Date()): boolean {
  const h = date.getHours();
  return h >= 20 || h < 6;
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
