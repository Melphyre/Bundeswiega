import type { CSSProperties } from 'react';
import {
  FRAME_STYLES,
  UnifiedFramePatternId,
  normalizeFrameStyleId,
  buildUnifiedFrameCssVars,
  hexToRgbString
} from './frameStylesConfig';
import { isTestRoleUser } from '../utils/roleUtils';

/**
 * Kosmetik- & Design-System für Bundeswiega (Level 5-20 Belohnungen & Avatar-Rahmen-Quests)
 * 
 * Beinhaltet Definitionen, Freischaltstufen, CSS-Klassen und Hilfsfunktionen für:
 * 1. Avatar-Rahmen (avatar_frame) — ausschließlich die 10 einheitlichen Rahmen-Stile aus FRAME_STYLES
 * 2. Ingame-Spielspalten-Designs (ingame_column_theme)
 * 3. Ranglisten- & Statistik-Zeilendesigns (leaderboard_row_theme)
 * 4. Namenshintergründe (name_bg_color Erweiterungen)
 */

// ─── 1. AVATAR RAHMEN (avatar_frame) ───
export type AvatarFramePatternId = 'none' | UnifiedFramePatternId;

export type AvatarFrameId = AvatarFramePatternId | string;

export interface AvatarFrameOption {
  id: AvatarFramePatternId;
  label: string;
  requiredLevel: number;
  requiredQuestId?: string;
  questTitle?: string;
  questName?: string;
  questMetric?: string;
  questTarget?: number;
  isUnifiedStyle?: boolean;
  defaultColorHex?: string;
  description: string;
  icon: string;
  className: string;
}

export interface FrameColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const FRAME_COLOR_SWATCHES: FrameColorSwatch[] = [
  { id: 'cyan', label: 'Neon Cyan', hex: '#06B6D4' },
  { id: 'blue', label: 'Neon Blau', hex: '#3B82F6' },
  { id: 'purple', label: 'Neon Lila', hex: '#A855F7' },
  { id: 'pink', label: 'Neon Pink', hex: '#EC4899' },
  { id: 'red', label: 'Neon Rot', hex: '#EF4444' },
  { id: 'orange', label: 'Neon Orange', hex: '#F97316' },
  { id: 'amber', label: 'Gold Amber', hex: '#FBBF24' },
  { id: 'green', label: 'Smaragd Grün', hex: '#10B981' },
  { id: 'mint', label: 'Neon Mint', hex: '#00FFA3' },
  { id: 'white', label: 'Eisweiß', hex: '#FFFFFF' }
];

const AVATAR_UNIFIED_QUEST_META: Record<
  UnifiedFramePatternId,
  {
    requiredLevel: number;
    requiredQuestId: string;
    questName: string;
    questTitle: string;
    questMetric: string;
    questTarget: number;
  }
> = {
  simple: {
    requiredLevel: 5,
    requiredQuestId: 'l5_av_simple',
    questName: 'Erster Schliff',
    questTitle: 'Lege für deinen Namenshintergrund eine Farbe oder ein Muster fest',
    questMetric: 'name_bg_customized_count',
    questTarget: 1
  },
  'neon-glow': {
    requiredLevel: 5,
    requiredQuestId: 'l5_av_neon_glow',
    questName: 'Stammgast an der Waage',
    questTitle: 'Erreiche 10× ein Total < 11,0g im Standardspiel',
    questMetric: 'total_less_than',
    questTarget: 10
  },
  cyber: {
    requiredLevel: 5,
    requiredQuestId: 'l5_av_cyber',
    questName: 'Nachtschicht in der Kneipe',
    questTitle: 'Beende 3 Standardspiele mit mindestens 11 Runden',
    questMetric: 'standard_11plus_rounds_count',
    questTarget: 3
  },
  wave: {
    requiredLevel: 6,
    requiredQuestId: 'l6_av_wave',
    questName: 'Ruhige Hand, voller Krug',
    questTitle: 'Lande in 5 Runden innerhalb von ±3g zum Zielgewicht ohne Strafpunkt',
    questMetric: 'close_round_no_schnaps_count',
    questTarget: 5
  },
  'snow-frame': {
    requiredLevel: 6,
    requiredQuestId: 'l6_av_snow',
    questName: 'Eiskalt abserviert',
    questTitle: 'Beende 2 Spiele als Gesamtsieger (Platz 1) mit max. 3 Strafpunkten',
    questMetric: 'win_max3_schnaepse_count',
    questTarget: 2
  },
  hearts: {
    requiredLevel: 6,
    requiredQuestId: 'l6_av_hearts',
    questName: 'Teamplayer und Zwilling',
    questTitle: 'Werde 10× Wiegezwilling (exakt gleiches Gewicht wie ein Mitspieler)',
    questMetric: 'same_weight_count',
    questTarget: 10
  },
  flame: {
    requiredLevel: 6,
    requiredQuestId: 'l6_av_flame',
    questName: 'Heißer Lauf',
    questTitle: 'Halte eine Serie von 4 Runden in Folge mit < 5,0g Abstand',
    questMetric: 'streak_4_sub5g_count',
    questTarget: 1
  },
  lightning: {
    requiredLevel: 7,
    requiredQuestId: 'l7_av_lightning',
    questName: 'Hochspannung',
    questTitle: 'Schließe 3 Speedwiegen mit Zeit < 110s UND Ø < 6,0g ab',
    questMetric: 'speed_sub110_avg_sub6_count',
    questTarget: 3
  },
  laser: {
    requiredLevel: 7,
    requiredQuestId: 'l7_av_laser',
    questName: 'Laser-Fokus',
    questTitle: 'Lande 3 Volltreffer (0g Abstand) in einem einzigen Standardspiel',
    questMetric: 'standard_3_bullseyes_game_count',
    questTarget: 1
  },
  'matrix-frame': {
    requiredLevel: 7,
    requiredQuestId: 'l7_av_matrix',
    questName: 'System-Hacker',
    questTitle: 'Treffe 3× eine Schnappszahl oder glatte Hunderterzahl in einem einzigen Spiel',
    questMetric: 'game_3_special_weights_count',
    questTarget: 1
  },
  inferno: {
    requiredLevel: 6,
    requiredQuestId: 'l6_frame_inferno',
    questName: 'Inferno',
    questTitle: 'Erhalte an einem einzigen Tag mehr als 25 XP',
    questMetric: 'daily_xp_gt_25_count',
    questTarget: 1
  },
  surf: {
    requiredLevel: 6,
    requiredQuestId: 'l6_frame_surf',
    questName: 'Brandung',
    questTitle: 'Werde in drei aufeinanderfolgenden Spielen Erster, Zweiter oder Dritter',
    questMetric: 'consecutive_top3_3_count',
    questTarget: 3
  },
  'sakura-rain': {
    requiredLevel: 7,
    requiredQuestId: 'l7_frame_sakura_rain',
    questName: 'Kirschblütenregen',
    questTitle: 'Logge dich an 14 Tagen ein',
    questMetric: 'unique_login_days_count',
    questTarget: 14
  },
  halloween: {
    requiredLevel: 7,
    requiredQuestId: 'l7_frame_halloween',
    questName: 'Halloween',
    questTitle: 'Spiele 3 Spiele zwischen 22 und 03 Uhr oder im Oktober',
    questMetric: 'halloween_games_count',
    questTarget: 3
  }
};

const UNIFIED_AVATAR_OPTIONS: AvatarFrameOption[] = FRAME_STYLES.map((styleMeta) => {
  const qMeta = AVATAR_UNIFIED_QUEST_META[styleMeta.id];
  return {
    id: styleMeta.id,
    label: styleMeta.label,
    requiredLevel: qMeta.requiredLevel,
    requiredQuestId: qMeta.requiredQuestId,
    questName: qMeta.questName,
    questTitle: qMeta.questTitle,
    questMetric: qMeta.questMetric,
    questTarget: qMeta.questTarget,
    isUnifiedStyle: true,
    defaultColorHex: styleMeta.defaultColorHex,
    description: `${styleMeta.description} (Runde Profilbild-Variante mit freier Farbwahl)`,
    icon: styleMeta.icon,
    className: styleMeta.circleCssClass
  };
});

export const AVATAR_FRAME_PATTERNS: AvatarFrameOption[] = [
  {
    id: 'none',
    label: 'Kein Rahmen',
    requiredLevel: 0,
    description: 'Standard-Avatar ohne zusätzlichen Schmuckrahmen',
    icon: '🚫',
    className: ''
  },
  ...UNIFIED_AVATAR_OPTIONS
];

export const AVATAR_FRAME_OPTIONS: AvatarFrameOption[] = [...AVATAR_FRAME_PATTERNS];

// ─── 2. SPIELSPALTEN-DESIGNS (ingame_column_theme) ───
export type IngameColumnThemeId =
  | 'none'
  | 'bronze_highlight'
  | 'gradient_header'
  | 'lightning_bolts'
  | 'gold_column'
  | 'plasma_wave'
  | 'diamond_crown';

export interface IngameColumnThemeOption {
  id: IngameColumnThemeId;
  label: string;
  requiredLevel: number;
  description: string;
  icon: string;
  className: string;
}

export const INGAME_COLUMN_THEME_OPTIONS: IngameColumnThemeOption[] = [
  {
    id: 'none',
    label: 'Standard-Spalte',
    requiredLevel: 0,
    description: 'Klassisches Spaltendesign in der Spieltabelle',
    icon: '🚫',
    className: ''
  },
  {
    id: 'bronze_highlight',
    label: 'Bronze Highlight',
    requiredLevel: 5,
    description: 'Dezenter Bronze-Hintergrund für die eigene Spalte im Spiel',
    icon: '🥉',
    className: 'column-theme-bronze_highlight'
  },
  {
    id: 'gradient_header',
    label: 'Farbverlauf-Header',
    requiredLevel: 9,
    description: 'Sanfter Farbverlauf hinter dem Avatar am oberen Ende der Spielspalte',
    icon: '🌅',
    className: 'column-theme-gradient_header'
  },
  {
    id: 'lightning_bolts',
    label: 'Blitz-Gewitter',
    requiredLevel: 12,
    description: 'Glow-Border mit dezent animierten Blitz-Effekten an den Seiten der Spielspalte',
    icon: '⚡',
    className: 'column-theme-lightning_bolts'
  },
  {
    id: 'gold_column',
    label: 'Goldene Spielspalte',
    requiredLevel: 15,
    description: 'Eigene Spalte strahlt in edlem Gold-Hintergrund',
    icon: '🥇',
    className: 'column-theme-gold_column'
  },
  {
    id: 'plasma_wave',
    label: 'Plasma-Welle',
    requiredLevel: 19,
    description: 'Pulsierende Energie-Welle an den Rändern der Spalte',
    icon: '🌊',
    className: 'column-theme-plasma_wave'
  },
  {
    id: 'diamond_crown',
    label: 'Diamant-Krone',
    requiredLevel: 20,
    description: 'Exklusiver Kronen-Header über dem Avatar & Diamant-Border',
    icon: '👑',
    className: 'column-theme-diamond_crown'
  }
];

// ─── 3. RANGLISTEN-ZEILEN (leaderboard_row_theme) ───
export type LeaderboardRowThemeId =
  | 'none'
  | 'carbon_fiber'
  | 'silver_contour'
  | 'brushed_steel'
  | 'gold_glow'
  | 'royal_blue_gold'
  | 'rainbow_aurora';

export interface LeaderboardRowThemeOption {
  id: LeaderboardRowThemeId;
  label: string;
  requiredLevel: number;
  description: string;
  icon: string;
  className: string;
}

export const LEADERBOARD_ROW_THEME_OPTIONS: LeaderboardRowThemeOption[] = [
  {
    id: 'none',
    label: 'Standard-Zeile',
    requiredLevel: 0,
    description: 'Klassische Tabellenzeile ohne besonderen Rand- oder Hintergrundeffekt',
    icon: '🚫',
    className: ''
  },
  {
    id: 'carbon_fiber',
    label: 'Carbon-Faser',
    requiredLevel: 7,
    description: 'Dunkles Carbon-Muster für Ranglisten- & Statistik-Einträge',
    icon: '⬛',
    className: 'row-theme-carbon_fiber'
  },
  {
    id: 'silver_contour',
    label: 'Silber-Kontur',
    requiredLevel: 10,
    description: 'Silberne Kontur & dezenter Metall-Gleim',
    icon: '🥈',
    className: 'row-theme-silver_contour'
  },
  {
    id: 'brushed_steel',
    label: 'Gebürsteter Edelstahl',
    requiredLevel: 14,
    description: 'Gebürsteter Edelstahl-Look in der Rangliste',
    icon: '🛡️',
    className: 'row-theme-brushed_steel'
  },
  {
    id: 'gold_glow',
    label: 'Gold-Glow',
    requiredLevel: 15,
    description: 'Goldener Rand mit glänzendem Lichtreflex',
    icon: '✨',
    className: 'row-theme-gold_glow'
  },
  {
    id: 'royal_blue_gold',
    label: 'Königsblau & Gold',
    requiredLevel: 18,
    description: 'Königsblaues Feld mit feiner Goldkante',
    icon: '👑',
    className: 'row-theme-royal_blue_gold'
  },
  {
    id: 'rainbow_aurora',
    label: 'Rainbow-Polarlichter',
    requiredLevel: 20,
    description: 'Sticht extrem durch fließende Rainbow-Polarlichter hervor',
    icon: '🌈',
    className: 'row-theme-rainbow_aurora'
  }
];

// ─── SICHTBARKEITS-REGELN & HILFSFUNKTIONEN ───

/**
 * Zeige Kategorie "Avatar-Rahmen" erst an, wenn mindestens 1 Design freigeschaltet ist (ab Level 5 oder Test-Vollzugriff).
 */
export const hasUnlockedAnyAvatarFrame = (level: number, isTestUser = false): boolean => {
  return isTestUser || level >= 5;
};

/**
 * Zeige Kategorie "Spielspalten-Design" erst an, wenn mindestens 1 Design freigeschaltet ist (ab Level 5 oder Test-Vollzugriff).
 */
export const hasUnlockedAnyColumnTheme = (level: number, isTestUser = false): boolean => {
  return isTestUser || level >= 5;
};

/**
 * Zeige Kategorie "Ranglisten-Design" erst an, wenn mindestens 1 Design freigeschaltet ist (ab Level 7 oder Test-Vollzugriff).
 */
export const hasUnlockedAnyRowTheme = (level: number, isTestUser = false): boolean => {
  return isTestUser || level >= 7;
};

/**
 * Zeige Kategorie "Namenshintergründe" an (ab Level 2 oder Test-Vollzugriff).
 */
export const hasUnlockedAnyNameBg = (level: number, isTestUser = false): boolean => {
  return isTestUser || level >= 2;
};

export interface ParsedAvatarFrame {
  pattern: AvatarFramePatternId;
  colorHex: string;
  className: string;
  style: CSSProperties;
  label: string;
  description: string;
  icon: string;
  serialized: string;
  isUnifiedStyle: boolean;
}

const resolveSwatchColorHex = (rawColor?: string | null): string | null => {
  if (!rawColor) return null;
  const trimmed = rawColor.trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'transparent') return null;
  if (trimmed.startsWith('#')) return trimmed;
  const swatch = FRAME_COLOR_SWATCHES.find((s) => s.id.toLowerCase() === trimmed.toLowerCase());
  return swatch ? swatch.hex : null;
};

/**
 * Parst einen gespeicherten Avatar-Rahmen (z. B. "neon-glow:#3B82F6", "flame:#F97316" oder legacy "neon_purple_glow")
 * in kanonisches Muster, Swatch-Farbe, CSS-Klasse und Inline-Style (--frame-color, --frame-color-rgb).
 * Entfernte Alt-IDs (z. B. oak_wood, silver_metal, fire_aura, aurora_glow, matrix_green, diamond_glow) fallen sicher auf 'none' zurück.
 */
export const parseAvatarFrame = (rawFrame?: string | null): ParsedAvatarFrame => {
  const fallbackColor = '#3B82F6';
  if (!rawFrame || rawFrame === 'none' || rawFrame.trim() === '') {
    return {
      pattern: 'none',
      colorHex: fallbackColor,
      className: '',
      style: {},
      label: 'Kein Rahmen',
      description: 'Standard-Avatar ohne zusätzlichen Schmuckrahmen',
      icon: '🚫',
      serialized: 'none',
      isUnifiedStyle: false
    };
  }

  let patternPart = rawFrame.trim();
  let explicitColor: string | null = null;

  if (rawFrame.includes(':')) {
    const parts = rawFrame.split(':');
    patternPart = parts[0].trim();
    explicitColor = resolveSwatchColorHex(parts[1]);
  }

  const lowerPattern = patternPart.toLowerCase();
  if (lowerPattern === 'neon_purple_glow' && !explicitColor) {
    explicitColor = '#A855F7';
  }
  const normalizedPattern = normalizeFrameStyleId(patternPart);

  const patternOpt =
    AVATAR_FRAME_PATTERNS.find((p) => p.id === normalizedPattern) ||
    AVATAR_FRAME_PATTERNS[0];

  const colorHex = explicitColor || patternOpt.defaultColorHex || fallbackColor;
  const className = patternOpt.className || '';
  const style: CSSProperties =
    patternOpt.id === 'none'
      ? {}
      : {
          ...buildUnifiedFrameCssVars(colorHex),
          ['--frame-color-rgb' as any]: hexToRgbString(colorHex),
          borderColor: colorHex
        };

  return {
    pattern: patternOpt.id,
    colorHex,
    className,
    style,
    label: patternOpt.label,
    description: patternOpt.description,
    icon: patternOpt.icon,
    serialized: patternOpt.id === 'none' ? 'none' : `${patternOpt.id}:${colorHex}`,
    isUnifiedStyle: Boolean(patternOpt.isUnifiedStyle)
  };
};

export interface AvatarFrameUnlockContext {
  completedQuestIds?: string[];
  questProgresses?: Array<{
    quest_id: string;
    current_progress?: number;
    target?: number;
    is_completed?: boolean;
  }>;
  unlockedAvatarFrames?: string[];
  isTestUser?: boolean;
  role?: string;
  user_metadata?: any;
  is_guest?: boolean;
  isGuest?: boolean;
}

export interface AvatarFrameUnlockStatus {
  unlocked: boolean;
  progress: number;
  target: number;
  requiredLevel: number;
  requiredQuestId?: string;
  questName?: string;
  questTitle?: string;
  reason?: string;
}

/**
 * STRIKT UNABHÄNGIGE Freischalt-Prüfung ausschließlich für Profilbild-Rahmen (avatar_frame).
 * Namenskärtchen-Rahmen-Quests (l5_border_*) schalten NIEMALS Profilbild-Rahmen frei — und umgekehrt!
 */
export const getAvatarFrameUnlockStatus = (
  patternId: string,
  userLevel: number,
  unlockedContext?: AvatarFrameUnlockContext,
  isTestUser = false
): AvatarFrameUnlockStatus => {
  const normalizedId = normalizeFrameStyleId(patternId);
  const opt = AVATAR_FRAME_PATTERNS.find((p) => p.id === normalizedId);

  if (!opt || opt.id === 'none') {
    return { unlocked: true, progress: 1, target: 1, requiredLevel: 0 };
  }

  const hasTestAccess =
    isTestUser || unlockedContext?.isTestUser === true || isTestRoleUser(unlockedContext);

  const target = opt.questTarget ?? 1;
  const qp = unlockedContext?.questProgresses?.find((q) => q.quest_id === opt.requiredQuestId);
  const currentProgress = qp
    ? qp.is_completed
      ? target
      : Math.min(target, Math.max(0, Number(qp.current_progress || 0)))
    : 0;

  if (hasTestAccess) {
    return {
      unlocked: true,
      progress: target,
      target,
      requiredLevel: opt.requiredLevel,
      requiredQuestId: opt.requiredQuestId,
      questName: opt.questName,
      questTitle: opt.questTitle
    };
  }

  // Explizit in Profilbild-Freischaltliste
  if (unlockedContext?.unlockedAvatarFrames?.includes(opt.id)) {
    return {
      unlocked: true,
      progress: target,
      target,
      requiredLevel: opt.requiredLevel,
      requiredQuestId: opt.requiredQuestId,
      questName: opt.questName,
      questTitle: opt.questTitle
    };
  }

  // Quest-basierter Profilbild-Rahmen (Level 5, 6, 7)
  if (opt.requiredQuestId) {
    const questCompleted =
      Boolean(qp?.is_completed) ||
      Boolean(unlockedContext?.completedQuestIds?.includes(opt.requiredQuestId)) ||
      (userLevel >= opt.requiredLevel && currentProgress >= target);

    if (questCompleted && userLevel >= opt.requiredLevel) {
      return {
        unlocked: true,
        progress: target,
        target,
        requiredLevel: opt.requiredLevel,
        requiredQuestId: opt.requiredQuestId,
        questName: opt.questName,
        questTitle: opt.questTitle
      };
    }

    return {
      unlocked: false,
      progress: userLevel >= opt.requiredLevel ? currentProgress : 0,
      target,
      requiredLevel: opt.requiredLevel,
      requiredQuestId: opt.requiredQuestId,
      questName: opt.questName,
      questTitle: opt.questTitle,
      reason:
        userLevel < opt.requiredLevel
          ? `Ab Level ${opt.requiredLevel} • Quest "${opt.questName}": ${opt.questTitle}`
          : `Quest "${opt.questName}": ${opt.questTitle} (${currentProgress}/${target})`
    };
  }

  const levelOk = userLevel >= opt.requiredLevel;
  return {
    unlocked: levelOk,
    progress: levelOk ? 1 : 0,
    target: 1,
    requiredLevel: opt.requiredLevel,
    reason: levelOk ? undefined : `Wird ab Level ${opt.requiredLevel} freigeschaltet`
  };
};

/**
 * Liefert alle für das Level + Avatar-Quest-Fortschritt (oder bei Test-Vollzugriff alle) freigeschalteten Avatar-Rahmen (inklusive 'none').
 */
export const getUnlockedAvatarFrames = (
  level: number,
  isTestUser = false,
  unlockedContext?: AvatarFrameUnlockContext
): AvatarFrameOption[] => {
  if (isTestUser || unlockedContext?.isTestUser === true || isTestRoleUser(unlockedContext)) {
    return AVATAR_FRAME_OPTIONS;
  }
  return AVATAR_FRAME_OPTIONS.filter(
    (opt) => getAvatarFrameUnlockStatus(opt.id, level, unlockedContext, false).unlocked
  );
};

export const getUnlockedAvatarFramePatterns = (
  level: number,
  isTestUser = false,
  unlockedContext?: AvatarFrameUnlockContext
): AvatarFrameOption[] => {
  if (isTestUser || unlockedContext?.isTestUser === true || isTestRoleUser(unlockedContext)) {
    return AVATAR_FRAME_PATTERNS;
  }
  return AVATAR_FRAME_PATTERNS.filter(
    (opt) => getAvatarFrameUnlockStatus(opt.id, level, unlockedContext, false).unlocked
  );
};

/**
 * Liefert alle für das Level (oder bei Test-Vollzugriff alle) freigeschalteten Spalten-Designs (inklusive 'none').
 */
export const getUnlockedColumnThemes = (level: number, isTestUser = false): IngameColumnThemeOption[] => {
  if (isTestUser) return INGAME_COLUMN_THEME_OPTIONS;
  return INGAME_COLUMN_THEME_OPTIONS.filter((opt) => opt.requiredLevel === 0 || opt.requiredLevel <= level);
};

/**
 * Liefert alle für das Level (oder bei Test-Vollzugriff alle) freigeschalteten Zeilen-Designs (inklusive 'none').
 */
export const getUnlockedRowThemes = (level: number, isTestUser = false): LeaderboardRowThemeOption[] => {
  if (isTestUser) return LEADERBOARD_ROW_THEME_OPTIONS;
  return LEADERBOARD_ROW_THEME_OPTIONS.filter((opt) => opt.requiredLevel === 0 || opt.requiredLevel <= level);
};

/**
 * Liefert die CSS-Klasse für einen Avatar-Rahmen.
 */
export const getAvatarFrameClass = (frameId?: string | null): string => {
  return parseAvatarFrame(frameId).className;
};

/**
 * Liefert den Inline-Style für einen Avatar-Rahmen (z. B. --frame-color).
 */
export const getAvatarFrameStyle = (frameId?: string | null): CSSProperties => {
  return parseAvatarFrame(frameId).style;
};

/**
 * Liefert die CSS-Klasse für ein Spalten-Design.
 */
export const getColumnThemeClass = (themeId?: string | null): string => {
  if (!themeId || themeId === 'none') return '';
  const match = INGAME_COLUMN_THEME_OPTIONS.find((c) => c.id === themeId);
  return match?.className || '';
};

/**
 * Liefert die CSS-Klasse für ein Zeilen-Design.
 */
export const getRowThemeClass = (themeId?: string | null): string => {
  if (!themeId || themeId === 'none') return '';
  const match = LEADERBOARD_ROW_THEME_OPTIONS.find((r) => r.id === themeId);
  return match?.className || '';
};

export const getAvatarFrameOption = (frameId?: string | null): AvatarFrameOption => {
  const parsed = parseAvatarFrame(frameId);
  return (
    AVATAR_FRAME_PATTERNS.find((f) => f.id === parsed.pattern) ||
    AVATAR_FRAME_OPTIONS.find((f) => f.id === parsed.pattern) ||
    AVATAR_FRAME_OPTIONS[0]
  );
};

export const getColumnThemeOption = (themeId?: string | null): IngameColumnThemeOption => {
  if (!themeId || themeId === 'none') return INGAME_COLUMN_THEME_OPTIONS[0];
  return INGAME_COLUMN_THEME_OPTIONS.find((c) => c.id === themeId) || INGAME_COLUMN_THEME_OPTIONS[0];
};

export const getRowThemeOption = (themeId?: string | null): LeaderboardRowThemeOption => {
  if (!themeId || themeId === 'none') return LEADERBOARD_ROW_THEME_OPTIONS[0];
  return LEADERBOARD_ROW_THEME_OPTIONS.find((r) => r.id === themeId) || LEADERBOARD_ROW_THEME_OPTIONS[0];
};
