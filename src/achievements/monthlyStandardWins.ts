export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface MonthlyStandardAchievement {
  id: string;
  month: number; // 1..12
  rarity: 'common';
  title: string;
  description: string;
  badgeIcon: string;
  fallbackEmoji: string;
  shortLabel: string;
  accentHex: string;
  accentRgb: string;
}

export const GERMAN_MONTHS = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
] as const;

export const MONTHLY_STANDARD_WIN_PREFIX = 'monthly_standard_win_';

const MONTH_ACCENTS: ReadonlyArray<{
  hex: string;
  rgb: string;
  icon: string;
  emoji: string;
  short: string;
}> = [
  { hex: '#38BDF8', rgb: '56, 189, 248', icon: 'snowflake', emoji: '❄️', short: 'JAN' },
  { hex: '#F472B6', rgb: '244, 114, 182', icon: 'sprout', emoji: '🌱', short: 'FEB' },
  { hex: '#34D399', rgb: '52, 211, 153', icon: 'flower', emoji: '🌸', short: 'MÄR' },
  { hex: '#22D3EE', rgb: '34, 211, 238', icon: 'droplet', emoji: '💧', short: 'APR' },
  { hex: '#4ADE80', rgb: '74, 222, 128', icon: 'leaf', emoji: '🍃', short: 'MAI' },
  { hex: '#FACC15', rgb: '250, 204, 21', icon: 'sun', emoji: '☀️', short: 'JUN' },
  { hex: '#2DD4BF', rgb: '45, 212, 191', icon: 'waves', emoji: '🌊', short: 'JUL' },
  { hex: '#FBBF24', rgb: '251, 191, 36', icon: 'sparkles', emoji: '✨', short: 'AUG' },
  { hex: '#FB923C', rgb: '251, 146, 60', icon: 'acorn', emoji: '🌰', short: 'SEP' },
  { hex: '#F97316', rgb: '249, 115, 22', icon: 'flame', emoji: '🎃', short: 'OKT' },
  { hex: '#94A3B8', rgb: '148, 163, 184', icon: 'wind', emoji: '🍂', short: 'NOV' },
  { hex: '#10B981', rgb: '16, 185, 129', icon: 'tree', emoji: '🎄', short: 'DEZ' },
];

export const MONTHLY_STANDARD_ACHIEVEMENTS: readonly MonthlyStandardAchievement[] =
  GERMAN_MONTHS.map((monthName, idx) => {
    const month = idx + 1;
    const padded = String(month).padStart(2, '0');
    const accent = MONTH_ACCENTS[idx];
    return {
      id: `${MONTHLY_STANDARD_WIN_PREFIX}${padded}`,
      month,
      rarity: 'common',
      title: `${monthName}-Sieger`,
      description: `Gewinne ein Standardspiel im ${monthName}.`,
      badgeIcon: accent.icon,
      fallbackEmoji: accent.emoji,
      shortLabel: accent.short,
      accentHex: accent.hex,
      accentRgb: accent.rgb,
    };
  });

export const MONTHLY_STANDARD_ACHIEVEMENT_IDS: ReadonlySet<string> = new Set(
  MONTHLY_STANDARD_ACHIEVEMENTS.map((a) => a.id)
);

export function isMonthlyStandardWinAchievementId(id?: string | null): boolean {
  if (!id) return false;
  return MONTHLY_STANDARD_ACHIEVEMENT_IDS.has(String(id).trim());
}

/**
 * Extracts the month number (1..12) from an achievement ID like `monthly_standard_win_04`.
 * Returns `null` if the ID is not one of the 12 monthly achievements.
 */
export function parseMonthlyStandardWinMonth(achievementId?: string | null): number | null {
  if (!achievementId) return null;
  const match = /^monthly_standard_win_(0[1-9]|1[0-2])$/.exec(String(achievementId).trim());
  if (!match) return null;
  return Number(match[1]);
}

export function getMonthlyStandardAchievementByMonth(
  month: number
): MonthlyStandardAchievement | undefined {
  if (!Number.isInteger(month) || month < 1 || month > 12) return undefined;
  return MONTHLY_STANDARD_ACHIEVEMENTS[month - 1];
}

export function getMonthInTimeZone(date: Date, timeZone = 'Europe/Berlin'): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      month: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const monthPart = parts.find((p) => p.type === 'month')?.value;
    const parsed = Number(monthPart);
    return parsed >= 1 && parsed <= 12 ? parsed : date.getMonth() + 1;
  } catch {
    return date.getMonth() + 1;
  }
}

export function evaluateMonthlyStandardWinAchievements(params: {
  mode: string;
  isWin: boolean;
  completedAt?: Date | string | number;
  unlockedIds: ReadonlySet<string>;
  timeZone?: string;
}): string[] {
  const {
    mode,
    isWin,
    completedAt = new Date(),
    unlockedIds,
    timeZone = 'Europe/Berlin',
  } = params;
  if (mode !== 'standard' || !isWin) return [];

  const date = completedAt instanceof Date ? completedAt : new Date(completedAt);
  if (Number.isNaN(date.getTime())) return [];

  const month = getMonthInTimeZone(date, timeZone);
  const achievement = MONTHLY_STANDARD_ACHIEVEMENTS[month - 1];
  if (!achievement || unlockedIds.has(achievement.id)) return [];

  return [achievement.id];
}

export interface RetroactiveMonthlyMatch {
  mode: string;
  isWin: boolean;
  completedAt?: Date | string | number;
}

/**
 * Optional idempotent helper to compute monthly standard-win achievements
 * that should be retroactively unlocked from a list of historical matches.
 */
export function evaluateRetroactiveMonthlyStandardWins(
  matches: ReadonlyArray<RetroactiveMonthlyMatch>,
  alreadyUnlockedIds: ReadonlySet<string>,
  timeZone = 'Europe/Berlin'
): string[] {
  const seen = new Set<string>(alreadyUnlockedIds);
  const newlyUnlocked: string[] = [];

  for (const match of matches) {
    if (!match) continue;
    const ids = evaluateMonthlyStandardWinAchievements({
      mode: match.mode,
      isWin: match.isWin,
      completedAt: match.completedAt,
      unlockedIds: seen,
      timeZone,
    });
    for (const id of ids) {
      seen.add(id);
      newlyUnlocked.push(id);
    }
  }

  return newlyUnlocked;
}
