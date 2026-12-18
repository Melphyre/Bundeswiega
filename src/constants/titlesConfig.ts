import { LEVEL_REWARDS } from '../utils/levelSystem';
import { LEVEL_QUESTS } from '../utils/questEvaluator';
import { isTestRoleUser } from '../utils/roleUtils';

export interface ProfileData {
  games_played?: number;
  gamesPlayed?: number;
  total_points?: number;
  totalPoints?: number;
  totalSchnaepse?: number;
  high_score?: number | null;
  highScore?: number | null;
  bestAvg?: number | null;
  games_won?: number;
  gamesWon?: number;
  achievements_count?: number;
  achievementsCount?: number;
  level?: number;
  xp?: number;
  name_bg_color?: string | null;
  [key: string]: any;
}

export type TitleCategory = 'level' | 'spiele' | 'praezision' | 'schnaepse' | 'achievements' | 'special';

export interface PlayerTitle {
  id: string;
  name: string;
  description: string;
  icon: string;
  badgeBg: string;
  textColor: string;
  borderColor: string;
  category: TitleCategory;
  conditionText: string;
  requiredLevel?: number;
  isUnlocked: (profile: ProfileData) => boolean;
}

/**
 * Normalisiert Profilstatistiken unabhängig davon,
 * ob sie im snake_case (Datenbank) oder camelCase (Frontend) vorliegen.
 */
export const extractProfileStats = (profile: ProfileData | null | undefined) => {
  if (!profile) {
    return {
      gamesPlayed: 0,
      totalPoints: 0,
      highScore: null,
      gamesWon: 0,
      achievementsCount: 0,
      level: 1,
      xp: 0,
      nameBgColor: 'none'
    };
  }

  const gamesPlayed = Number(profile.games_played ?? profile.gamesPlayed ?? 0);
  const totalPoints = Number(profile.total_points ?? profile.totalPoints ?? profile.totalSchnaepse ?? 0);
  
  const rawHigh = profile.high_score ?? profile.highScore ?? profile.bestAvg;
  const highScore = (rawHigh !== null && rawHigh !== undefined && !isNaN(Number(rawHigh)))
    ? Number(rawHigh)
    : null;

  const gamesWon = Number(profile.games_won ?? profile.gamesWon ?? 0);
  const achievementsCount = Number(profile.achievements_count ?? profile.achievementsCount ?? 0);
  const level = Number(profile.level ?? 1);
  const xp = Number(profile.xp ?? 0);
  const nameBgColor = profile.name_bg_color || profile.nameBgColor || 'none';

  return {
    gamesPlayed,
    totalPoints,
    highScore,
    gamesWon,
    achievementsCount,
    level,
    xp,
    nameBgColor
  };
};

/**
 * =========================================================================
 * ZENTRALE TITEL-KONFIGURATION
 * =========================================================================
 * Alle früheren Test-Titel wurden bereinigt. Nur der Standardtitel "Neuling"
 * (Level 1) ist aktiv.
 * 
 * Neue Titel können hier einfach als weiteres Objekt zum Array hinzugefügt werden:
 * 
 * {
 *   id: 'bier_meister',
 *   name: 'Biermeister',
 *   description: 'Erreiche Level 5',
 *   icon: '🍺',
 *   badgeBg: 'bg-amber-500/15 dark:bg-amber-500/25',
 *   textColor: 'text-amber-700 dark:text-amber-300',
 *   borderColor: 'border-amber-500/40',
 *   category: 'level',
 *   conditionText: 'Erfordert Level 5',
 *   requiredLevel: 5,
 *   isUnlocked: (p) => extractProfileStats(p).level >= 5
 * }
 */
export const PLAYER_TITLES: PlayerTitle[] = [
  {
    id: 'neuling',
    name: 'Neuling',
    description: 'Beginne deine Wiege-Karriere (Standard)',
    icon: '🌱',
    badgeBg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
    textColor: 'text-emerald-700 dark:text-emerald-300',
    borderColor: 'border-emerald-500/30',
    category: 'level',
    conditionText: 'Standard bei Registrierung (Level 1)',
    requiredLevel: 1,
    isUnlocked: () => true
  },
  {
    id: 'basis_wieger',
    name: 'Basis-Wieger',
    description: 'Belohnung für das Erreichen von Stufe 2',
    icon: '⚖️',
    badgeBg: 'bg-blue-500/10 dark:bg-blue-500/20',
    textColor: 'text-blue-700 dark:text-blue-300',
    borderColor: 'border-blue-500/30',
    category: 'level',
    conditionText: 'Erfordert Level 2',
    requiredLevel: 2,
    isUnlocked: (p) =>
      extractProfileStats(p).level >= 2 ||
      ((p as any)?.unlockedTitles || []).includes('Basis-Wieger') ||
      p?.title === 'Basis-Wieger'
  },
  {
    id: 'geuebter_wieger',
    name: 'geübter Wieger',
    description: 'Belohnung für das Erreichen von Stufe 3',
    icon: '🍺',
    badgeBg: 'bg-indigo-500/10 dark:bg-indigo-500/20',
    textColor: 'text-indigo-700 dark:text-indigo-300',
    borderColor: 'border-indigo-500/30',
    category: 'level',
    conditionText: 'Erfordert Level 3',
    requiredLevel: 3,
    isUnlocked: (p) =>
      extractProfileStats(p).level >= 3 ||
      ((p as any)?.unlockedTitles || []).includes('geübter Wieger') ||
      p?.title === 'geübter Wieger'
  },
  {
    id: 'app_meister',
    name: 'App-Meister',
    description: 'Belohnung für das Erreichen von Stufe 4',
    icon: '📱',
    badgeBg: 'bg-purple-500/10 dark:bg-purple-500/20',
    textColor: 'text-purple-700 dark:text-purple-300',
    borderColor: 'border-purple-500/30',
    category: 'level',
    conditionText: 'Erfordert Level 4',
    requiredLevel: 4,
    isUnlocked: (p) =>
      extractProfileStats(p).level >= 4 ||
      ((p as any)?.unlockedTitles || []).includes('App-Meister') ||
      p?.title === 'App-Meister'
  },
  {
    id: 'wiegemeister',
    name: 'Wiegemeister',
    description: 'Belohnung für das Erreichen von Stufe 4',
    icon: '👑',
    badgeBg: 'bg-amber-500/10 dark:bg-amber-500/20',
    textColor: 'text-amber-700 dark:text-amber-300',
    borderColor: 'border-amber-500/30',
    category: 'level',
    conditionText: 'Erfordert Level 4',
    requiredLevel: 4,
    isUnlocked: (p) =>
      extractProfileStats(p).level >= 4 ||
      ((p as any)?.unlockedTitles || []).includes('Wiegemeister') ||
      p?.title === 'Wiegemeister'
  },
  {
    id: 'scharfschuetze',
    name: 'Scharfschütze',
    description: 'Quest-Belohnung: Durchschnitt unter 2,5 Gramm',
    icon: '🎯',
    badgeBg: 'bg-teal-500/10 dark:bg-teal-500/20',
    textColor: 'text-teal-700 dark:text-teal-300',
    borderColor: 'border-teal-500/30',
    category: 'praezision',
    conditionText: 'Quest: In einem Spiel einen Durchschnitt unter 2,5 Gramm',
    isUnlocked: (p) => {
      const titles = (p as any)?.unlockedTitles || (p as any)?.userTitles || [];
      return titles.includes('Scharfschütze') || p?.title === 'Scharfschütze';
    }
  },
  {
    id: 'jungfrau',
    name: 'Jungfrau',
    description: 'Quest-Belohnung: In einem Standardspiel 0 Schnäpse',
    icon: '😇',
    badgeBg: 'bg-sky-500/10 dark:bg-sky-500/20',
    textColor: 'text-sky-700 dark:text-sky-300',
    borderColor: 'border-sky-500/30',
    category: 'schnaepse',
    conditionText: 'Quest: In einem Standardspiel 0 Schnäpse',
    isUnlocked: (p) => {
      const titles = (p as any)?.unlockedTitles || (p as any)?.userTitles || [];
      return titles.includes('Jungfrau') || p?.title === 'Jungfrau';
    }
  }
];

/**
 * Standardtitel (immer Neuling)
 */
export const DEFAULT_TITLE: PlayerTitle = PLAYER_TITLES[0];

const slugifyTitleId = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const hasExplicitTitleUnlock = (profile: ProfileData | null | undefined, titleName: string): boolean => {
  if (!profile) return false;
  const target = titleName.trim().toLowerCase();
  const titles: string[] = (profile as any)?.unlockedTitles || (profile as any)?.userTitles || [];
  if (Array.isArray(titles) && titles.some(t => typeof t === 'string' && t.trim().toLowerCase() === target)) {
    return true;
  }
  return typeof profile?.title === 'string' && profile.title.trim().toLowerCase() === target;
};

/**
 * Liefert dynamisch alle verfügbaren Spielertitel aus:
 * - PLAYER_TITLES (titlesConfig.ts)
 * - LEVEL_REWARDS (levelSystem.ts)
 * - LEVEL_QUESTS (questEvaluator.ts)
 */
export const getAllCatalogTitles = (): PlayerTitle[] => {
  const byName = new Map<string, PlayerTitle>();

  for (const base of PLAYER_TITLES) {
    byName.set(base.name.trim().toLowerCase(), base);
  }

  for (const lr of LEVEL_REWARDS) {
    const rawTitles =
      lr.unlockedTitles && lr.unlockedTitles.length > 0
        ? lr.unlockedTitles
        : lr.unlockedTitle && !lr.unlockedTitle.includes('&')
          ? [lr.unlockedTitle]
          : [];

    for (const rawTitle of rawTitles) {
      const cleanName = rawTitle.trim();
      const key = cleanName.toLowerCase();
      if (!cleanName || byName.has(key)) continue;

      byName.set(key, {
        id: slugifyTitleId(cleanName),
        name: cleanName,
        description: `Belohnung für das Erreichen von Stufe ${lr.level}`,
        icon: lr.icon || '🎖️',
        badgeBg: lr.level >= 15
          ? 'bg-amber-500/15 dark:bg-amber-500/25'
          : lr.level >= 10
            ? 'bg-purple-500/15 dark:bg-purple-500/25'
            : 'bg-teal-500/10 dark:bg-teal-500/20',
        textColor: lr.level >= 15
          ? 'text-amber-700 dark:text-amber-300'
          : lr.level >= 10
            ? 'text-purple-700 dark:text-purple-300'
            : 'text-teal-700 dark:text-teal-300',
        borderColor: lr.level >= 15
          ? 'border-amber-500/40'
          : lr.level >= 10
            ? 'border-purple-500/40'
            : 'border-teal-500/30',
        category: 'level',
        conditionText: `Erfordert Level ${lr.level}`,
        requiredLevel: lr.level,
        isUnlocked: (p) =>
          extractProfileStats(p).level >= lr.level || hasExplicitTitleUnlock(p, cleanName)
      });
    }
  }

  for (const q of LEVEL_QUESTS) {
    if (!q.titleReward) continue;
    const cleanName = q.titleReward.trim();
    const key = cleanName.toLowerCase();
    if (!cleanName || byName.has(key)) continue;

    byName.set(key, {
      id: slugifyTitleId(cleanName),
      name: cleanName,
      description: `Quest-Belohnung: ${q.title}`,
      icon: '🎯',
      badgeBg: 'bg-cyan-500/10 dark:bg-cyan-500/20',
      textColor: 'text-cyan-700 dark:text-cyan-300',
      borderColor: 'border-cyan-500/30',
      category: 'special',
      conditionText: `Quest (Level ${q.level}): ${q.title}`,
      requiredLevel: q.level,
      isUnlocked: (p) => hasExplicitTitleUnlock(p, cleanName)
    });
  }

  return Array.from(byName.values());
};

/**
 * Gibt nur die Titel zurück, die der Spieler gemäß seinen Daten freigeschaltet hat.
 * Für Nutzer mit Rolle `"test"` (`options.isTestUser` oder `isTestRoleUser(profile)`)
 * werden alle Spielertitel aus dem Gesamtkatalog zurückgegeben.
 */
export const getUnlockedTitles = (
  profile: ProfileData | null | undefined,
  options?: { isTestUser?: boolean }
): PlayerTitle[] => {
  const catalogTitles = getAllCatalogTitles();
  const hasFullTestAccess = Boolean(options?.isTestUser) || isTestRoleUser(profile);

  const titles = hasFullTestAccess
    ? [...catalogTitles]
    : catalogTitles.filter(title => title.isUnlocked(profile || {}));

  // Falls in userTitles benutzerdefinierte / dynamische Titel existieren, die nicht im Katalog sind
  const extraTitles = ((profile as any)?.unlockedTitles || (profile as any)?.userTitles || []) as string[];
  for (const extra of extraTitles) {
    if (typeof extra !== 'string' || !extra.trim()) continue;
    if (!titles.some(t => t.name.toLowerCase() === extra.trim().toLowerCase())) {
      titles.push({
        id: slugifyTitleId(extra),
        name: extra.trim(),
        description: 'Freigeschalteter Quest-Titel',
        icon: '🎖️',
        badgeBg: 'bg-amber-500/10 dark:bg-amber-500/20',
        textColor: 'text-amber-700 dark:text-amber-300',
        borderColor: 'border-amber-500/30',
        category: 'special',
        conditionText: 'Quest abgeschlossen',
        isUnlocked: () => true
      });
    }
  }

  // Garantiere, dass mindestens Neuling vorhanden ist
  if (titles.length === 0 && catalogTitles.length > 0) {
    return [catalogTitles[0]];
  }
  return titles;
};

/**
 * Sucht einen Titel anhand seiner ID oder seines Namens im gesamten Titel-Katalog.
 */
export const findTitle = (idOrName?: string | null): PlayerTitle | undefined => {
  if (!idOrName) return undefined;
  const clean = idOrName.trim().toLowerCase();
  return getAllCatalogTitles().find(t => t.id.toLowerCase() === clean || t.name.toLowerCase() === clean);
};
