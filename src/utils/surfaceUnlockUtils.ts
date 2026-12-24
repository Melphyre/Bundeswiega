import {
  NAME_BG_COLORS,
  NAME_BG_ANIMATIONS,
  NameBgColorId,
  NameBgAnimationId,
  NameBgColorOption,
  NameBgAnimationOption,
  parseNameBg,
  ParsedNameBg
} from '../constants/nameTagConfig';

export type SurfaceTarget = 'column' | 'tableRow';
export type SurfaceRenderMode = 'nametag' | 'column' | 'tableRow';

export type SurfaceSpecialDesignId =
  | 'cyberpunk_pink_yellow'
  | 'aurora_name_glow'
  | 'galaxy_pattern';

export interface SurfaceQuestUnlockInput {
  completedQuestIds: ReadonlySet<string> | readonly string[];
  questStartedAt?: Record<string, string | null | undefined>;
}

export interface SurfaceUnlockContext {
  level: number;
  quests: SurfaceQuestUnlockInput;
  legacyEquippedId?: string | null;
  isTestUser?: boolean;
}

export const SURFACE_COLOR_LEVELS: Record<SurfaceTarget, Record<string, number>> = {
  column: {
    '#blue': 5,
    '#yellow': 5,
    '#green': 5,
    '#red': 5,
    '#turquoise': 6,
    '#royal_blue': 6,
    '#black': 7,
    '#white': 7,
    '#deep_purple': 8,
    '#pink': 8,
    '#toxic_green': 9,
    '#neon_orange': 9,
    '#gold_solid': 10,
    '#neon_mint': 11,
  },
  tableRow: {
    '#blue': 7,
    '#yellow': 7,
    '#green': 7,
    '#red': 7,
    '#turquoise': 8,
    '#royal_blue': 8,
    '#black': 9,
    '#white': 9,
    '#deep_purple': 10,
    '#pink': 10,
    '#toxic_green': 11,
    '#neon_orange': 11,
    '#gold_solid': 12,
    '#neon_mint': 13,
  },
};

export interface SurfaceAnimationQuestRule {
  questId: string;
  minLevel: number;
}

export const SURFACE_ANIMATION_QUESTS: Record<
  SurfaceTarget,
  Record<string, SurfaceAnimationQuestRule>
> = {
  column: {
    '#carbon': { questId: 'col_carbon_30_games', minLevel: 5 },
    '#flag': { questId: 'col_flag_8_team', minLevel: 5 },
    '#tartan': { questId: 'col_tartan_75_ach', minLevel: 5 },
    '#matrix': { questId: 'col_matrix_15_speed', minLevel: 6 },
    '#cyberpunk': { questId: 'col_cyberpunk_8_avg5', minLevel: 6 },
    '#glitter': { questId: 'col_glitter_12_team', minLevel: 6 },
    '#lightning': { questId: 'col_lightning_15_schnaps', minLevel: 7 },
    '#fire': { questId: 'col_fire_15_bullseye', minLevel: 7 },
    '#snow': { questId: 'col_snow_15_tie', minLevel: 7 },
    '#waves': { questId: 'col_waves_15_hundred', minLevel: 7 },
    '#sakura-branches': { questId: 'col_sakura_setup', minLevel: 8 },
    '#pumpkin-spook': { questId: 'col_pumpkin_3_night', minLevel: 8 },
    '#fir_baubles': { questId: 'season_dec_fir_column_7', minLevel: 9 },
  },
  tableRow: {
    '#carbon': { questId: 'tbl_carbon_50_games', minLevel: 7 },
    '#flag': { questId: 'tbl_flag_12_team', minLevel: 7 },
    '#tartan': { questId: 'tbl_tartan_100_ach', minLevel: 7 },
    '#matrix': { questId: 'tbl_matrix_25_speed', minLevel: 8 },
    '#cyberpunk': { questId: 'tbl_cyberpunk_12_avg5', minLevel: 8 },
    '#glitter': { questId: 'tbl_glitter_20_team', minLevel: 8 },
    '#lightning': { questId: 'tbl_lightning_25_schnaps', minLevel: 9 },
    '#fire': { questId: 'tbl_fire_25_bullseye', minLevel: 9 },
    '#snow': { questId: 'tbl_snow_25_tie', minLevel: 9 },
    '#waves': { questId: 'tbl_waves_25_hundred', minLevel: 9 },
    '#sakura-branches': { questId: 'tbl_sakura_win', minLevel: 10 },
    '#pumpkin-spook': { questId: 'tbl_pumpkin_5_night', minLevel: 10 },
    '#fir_baubles': { questId: 'season_dec_fir_tablerow_9', minLevel: 11 },
  },
};

export const SURFACE_SPECIAL_LEVELS: Record<SurfaceTarget, Record<string, number>> = {
  column: {
    '#cyberpunk_pink_yellow': 11,
    '#aurora_name_glow': 15,
    '#galaxy_pattern': 16,
  },
  tableRow: {
    '#cyberpunk_pink_yellow': 12,
    '#aurora_name_glow': 15,
    '#galaxy_pattern': 17,
  },
};

export interface SurfaceSpecialDesignOption {
  id: SurfaceSpecialDesignId;
  hashId: string;
  label: string;
  icon: string;
  description: string;
  fallbackColorId: NameBgColorId;
  fallbackAnimationId: NameBgAnimationId;
  accentHex: string;
  nametagLevel: number;
  columnLevel: number;
  tableRowLevel: number;
}

export const SURFACE_SPECIAL_DESIGNS: SurfaceSpecialDesignOption[] = [
  {
    id: 'cyberpunk_pink_yellow',
    hashId: '#cyberpunk_pink_yellow',
    label: 'Cyberpunk Pink/Gelb',
    icon: '🧬',
    description: 'Kontraststarkes Pink-Gelb-Neon-Spezialdesign mit digitalem Schimmer',
    fallbackColorId: 'pink',
    fallbackAnimationId: 'cyberpunk',
    accentHex: '#FACC15',
    nametagLevel: 11,
    columnLevel: 11,
    tableRowLevel: 12,
  },
  {
    id: 'aurora_name_glow',
    hashId: '#aurora_name_glow',
    label: 'Aurora Polarlichter',
    icon: '🌌',
    description: 'Fließendes Polarlicht-Spezialdesign aus dem Level-15-Legendenpaket',
    fallbackColorId: 'turquoise',
    fallbackAnimationId: 'flag',
    accentHex: '#2DD4BF',
    nametagLevel: 15,
    columnLevel: 15,
    tableRowLevel: 15,
  },
  {
    id: 'galaxy_pattern',
    hashId: '#galaxy_pattern',
    label: 'Galaxie & Sterne',
    icon: '🪐',
    description: 'Tiefes Weltraum-Spezialdesign mit Nebel-Gradient und funkelnden Sternen',
    fallbackColorId: 'deep_purple',
    fallbackAnimationId: 'glitter',
    accentHex: '#A855F7',
    nametagLevel: 16,
    columnLevel: 16,
    tableRowLevel: 17,
  },
];

const SPECIAL_DESIGN_IDS = new Set<string>(SURFACE_SPECIAL_DESIGNS.map(s => s.id));

/**
 * Einmalige Legacy-Migration alter Spalten-/Tabellen-Design-IDs auf die nächstliegenden
 * Namenskärtchen-Keys (color:animation bzw. Spezialdesign-Key).
 */
export const LEGACY_COLUMN_THEME_MAP: Record<string, string> = {
  bronze_highlight: 'gold_solid:none',
  gradient_header: 'pink:flag',
  lightning_bolts: 'blue:lightning',
  gold_column: 'gold_solid:none',
  plasma_wave: 'deep_purple:waves',
  diamond_crown: 'aurora_name_glow',
};

export const LEGACY_TABLE_ROW_THEME_MAP: Record<string, string> = {
  carbon_fiber: 'black:carbon',
  silver_contour: 'white:flag',
  brushed_steel: 'black:flag',
  gold_glow: 'gold_solid:glitter',
  royal_blue_gold: 'royal_blue:glitter',
  rainbow_aurora: 'aurora_name_glow',
};

export const stripHash = (id?: string | null): string =>
  String(id || '').trim().replace(/^#+/, '').toLowerCase();

export const toHashId = (id?: string | null): string => {
  const clean = stripHash(id);
  return clean ? `#${clean}` : '';
};

export function hasCompletedQuest(
  quests: SurfaceQuestUnlockInput,
  questId: string
): boolean {
  const set =
    quests.completedQuestIds instanceof Set
      ? quests.completedQuestIds
      : new Set(quests.completedQuestIds);
  if (!set.has(questId)) return false;
  // Zähler gilt erst ab Erhalt/Aktivierung der Quest
  const startedAt = quests.questStartedAt?.[questId];
  return startedAt !== null;
}

export function isSurfaceColorUnlocked(
  target: SurfaceTarget,
  colorId: string,
  ctx: SurfaceUnlockContext
): boolean {
  if (ctx.isTestUser) return true;
  const clean = stripHash(colorId);
  if (!clean || clean === 'none') return true;
  const requiredLevel = SURFACE_COLOR_LEVELS[target][toHashId(clean)];
  if (requiredLevel === undefined) return false;
  return ctx.level >= requiredLevel;
}

export function isSurfaceAnimationUnlocked(
  target: SurfaceTarget,
  animationId: string,
  ctx: SurfaceUnlockContext
): boolean {
  if (ctx.isTestUser) return true;
  const clean = stripHash(animationId);
  if (!clean || clean === 'none') return true;

  const hashId = toHashId(clean);
  const specialLevel = SURFACE_SPECIAL_LEVELS[target][hashId];
  if (specialLevel !== undefined) {
    return ctx.level >= specialLevel;
  }

  const rule = SURFACE_ANIMATION_QUESTS[target][hashId];
  if (!rule) return false;
  return ctx.level >= rule.minLevel && hasCompletedQuest(ctx.quests, rule.questId);
}

export function getSurfaceIntensity(
  mode: SurfaceRenderMode,
  animationId?: NameBgAnimationId | string | null
): {
  opacity: number;
  scrimAlpha: number;
} {
  if (animationId === 'matrix') {
    switch (mode) {
      case 'nametag':
        return { opacity: 1, scrimAlpha: 0.08 };
      case 'column':
        return { opacity: 1, scrimAlpha: 0.14 };
      case 'tableRow':
        return { opacity: 0.96, scrimAlpha: 0.18 };
    }
  }

  switch (mode) {
    case 'nametag':
      return { opacity: 1, scrimAlpha: 0.15 };
    case 'column':
      return { opacity: 0.82, scrimAlpha: 0.3 };
    case 'tableRow':
      return { opacity: 0.65, scrimAlpha: 0.42 };
  }
}

export interface LegacySurfaceMappingResult {
  key: string;
  wasLegacy: boolean;
  originalId: string;
}

/**
 * Mappt Legacy-Spalten-/Tabellen-IDs sicher auf das einheitliche Namenskärtchen-Key-Format.
 * Spezialdesigns bleiben als eigene Keys erhalten ('cyberpunk_pink_yellow', 'aurora_name_glow', 'galaxy_pattern').
 */
export function mapLegacySurfaceTheme(
  rawId?: string | null,
  target: SurfaceTarget = 'column'
): LegacySurfaceMappingResult {
  const original = String(rawId || '').trim();
  if (!original) {
    return { key: 'none:none', wasLegacy: false, originalId: '' };
  }

  const lowered = original.toLowerCase().replace(/^#+/, '');
  if (!lowered || lowered === 'none' || lowered === 'none:none' || lowered === 'transparent') {
    return { key: 'none:none', wasLegacy: false, originalId: original };
  }

  const legacyMap = target === 'column' ? LEGACY_COLUMN_THEME_MAP : LEGACY_TABLE_ROW_THEME_MAP;
  if (legacyMap[lowered]) {
    return {
      key: legacyMap[lowered],
      wasLegacy: true,
      originalId: original,
    };
  }

  if (SPECIAL_DESIGN_IDS.has(lowered)) {
    return { key: lowered, wasLegacy: false, originalId: original };
  }

  // Normale color:animation Keys (# entfernen falls vorhanden)
  if (lowered.includes(':')) {
    const [cPart, aPart] = lowered.split(':').map(part => stripHash(part));
    const parsed = parseNameBg(`${cPart || 'none'}:${aPart || 'none'}`);
    return {
      key: parsed.compositeKey,
      wasLegacy: original.includes('#'),
      originalId: original,
    };
  }

  // Legacy-Namenskärtchen-Pattern oder reine Farbe
  const parsed = parseNameBg(lowered);
  return {
    key: parsed.compositeKey,
    wasLegacy: original.includes('#'),
    originalId: original,
  };
}

export function isActiveSurfaceTheme(rawId?: string | null, target: SurfaceTarget = 'column'): boolean {
  const mapped = mapLegacySurfaceTheme(rawId, target);
  if (!mapped.key || mapped.key === 'none' || mapped.key === 'none:none') return false;
  if (SPECIAL_DESIGN_IDS.has(mapped.key)) return true;
  const parsed = parseNameBg(mapped.key);
  return parsed.colorId !== 'none';
}

export interface ParsedSurfaceDesign {
  rawKey: string;
  normalizedKey: string;
  wasLegacy: boolean;
  isActive: boolean;
  specialId: SurfaceSpecialDesignId | null;
  specialOption: SurfaceSpecialDesignOption | null;
  colorId: NameBgColorId;
  animationId: NameBgAnimationId;
  colorOption: NameBgColorOption;
  animationOption: NameBgAnimationOption;
  bgOption: ParsedNameBg;
  label: string;
  description: string;
  icon: string;
  accentHex: string;
}

export function parseSurfaceDesign(
  rawId?: string | null,
  target: SurfaceTarget = 'column'
): ParsedSurfaceDesign {
  const mapped = mapLegacySurfaceTheme(rawId, target);
  const specialOpt = SURFACE_SPECIAL_DESIGNS.find(s => s.id === mapped.key) || null;

  if (specialOpt) {
    const bgOption = parseNameBg(`${specialOpt.fallbackColorId}:${specialOpt.fallbackAnimationId}`);
    return {
      rawKey: String(rawId || ''),
      normalizedKey: specialOpt.id,
      wasLegacy: mapped.wasLegacy,
      isActive: true,
      specialId: specialOpt.id,
      specialOption: specialOpt,
      colorId: specialOpt.fallbackColorId,
      animationId: specialOpt.fallbackAnimationId,
      colorOption: bgOption.colorOption,
      animationOption: bgOption.animationOption,
      bgOption,
      label: specialOpt.label,
      description: specialOpt.description,
      icon: specialOpt.icon,
      accentHex: specialOpt.accentHex,
    };
  }

  const bgOption = parseNameBg(mapped.key);
  const isActive = bgOption.colorId !== 'none';
  return {
    rawKey: String(rawId || ''),
    normalizedKey: bgOption.compositeKey,
    wasLegacy: mapped.wasLegacy,
    isActive,
    specialId: null,
    specialOption: null,
    colorId: bgOption.colorId,
    animationId: bgOption.animationId,
    colorOption: bgOption.colorOption,
    animationOption: bgOption.animationOption,
    bgOption,
    label: isActive ? bgOption.label : target === 'column' ? 'Standard-Spalte' : 'Standard-Zeile',
    description: !isActive
      ? target === 'column'
        ? 'Klassisches Spaltendesign in der Spieltabelle'
        : 'Klassische Tabellenzeile ohne besonderen Hintergrundeffekt'
      : bgOption.animationId === 'none'
      ? `Unifarbener Hintergrund (${bgOption.colorOption.label})`
      : `${bgOption.colorOption.label} mit Effekt „${bgOption.animationOption.label}“`,
    icon: !isActive ? '🚫' : bgOption.animationId !== 'none' ? bgOption.animationOption.icon : '🎨',
    accentHex: isActive ? bgOption.colorOption.bgHex : '#64748b',
  };
}

export interface SurfaceDesignUnlockCheck {
  unlocked: boolean;
  colorUnlocked: boolean;
  animationUnlocked: boolean;
  requiredColorLevel: number;
  requiredAnimLevel: number;
  requiredQuestId?: string;
  reason?: string;
}

export function checkSurfaceDesignUnlocked(
  target: SurfaceTarget,
  rawId: string | null | undefined,
  ctx: SurfaceUnlockContext
): SurfaceDesignUnlockCheck {
  const parsed = parseSurfaceDesign(rawId, target);
  if (!parsed.isActive) {
    return {
      unlocked: true,
      colorUnlocked: true,
      animationUnlocked: true,
      requiredColorLevel: 0,
      requiredAnimLevel: 0,
    };
  }

  if (ctx.isTestUser) {
    return {
      unlocked: true,
      colorUnlocked: true,
      animationUnlocked: true,
      requiredColorLevel: 0,
      requiredAnimLevel: 0,
    };
  }

  if (parsed.specialId) {
    const reqLvl = SURFACE_SPECIAL_LEVELS[target][toHashId(parsed.specialId)] ?? 99;
    const ok = ctx.level >= reqLvl;
    return {
      unlocked: ok,
      colorUnlocked: ok,
      animationUnlocked: ok,
      requiredColorLevel: reqLvl,
      requiredAnimLevel: reqLvl,
      reason: ok ? undefined : `Ab Level ${reqLvl} freigeschaltet`,
    };
  }

  const reqColorLvl = SURFACE_COLOR_LEVELS[target][toHashId(parsed.colorId)] ?? 99;
  const colorUnlocked = isSurfaceColorUnlocked(target, parsed.colorId, ctx);

  if (parsed.animationId === 'none') {
    return {
      unlocked: colorUnlocked,
      colorUnlocked,
      animationUnlocked: true,
      requiredColorLevel: reqColorLvl,
      requiredAnimLevel: 0,
      reason: colorUnlocked ? undefined : `Farbe ab Level ${reqColorLvl} freigeschaltet`,
    };
  }

  const rule = SURFACE_ANIMATION_QUESTS[target][toHashId(parsed.animationId)];
  const animUnlocked = isSurfaceAnimationUnlocked(target, parsed.animationId, ctx);
  const unlocked = colorUnlocked && animUnlocked;

  let reason: string | undefined;
  if (!colorUnlocked) {
    reason = `Farbe ab Level ${reqColorLvl} freigeschaltet`;
  } else if (!animUnlocked && rule) {
    reason =
      ctx.level < rule.minLevel
        ? `Effekt ab Level ${rule.minLevel} + zugehörige Quest`
        : 'Zugehörige Quest noch offen';
  }

  return {
    unlocked,
    colorUnlocked,
    animationUnlocked: animUnlocked,
    requiredColorLevel: reqColorLvl,
    requiredAnimLevel: rule?.minLevel ?? 0,
    requiredQuestId: rule?.questId,
    reason,
  };
}

export function getSurfaceMinLevel(target: SurfaceTarget): number {
  const colorLevels = Object.values(SURFACE_COLOR_LEVELS[target]);
  return colorLevels.length > 0 ? Math.min(...colorLevels) : target === 'column' ? 5 : 7;
}

export function getSurfaceColorOptions(target: SurfaceTarget): Array<NameBgColorOption & { surfaceLevel: number }> {
  const levels = SURFACE_COLOR_LEVELS[target];
  return [
    { ...NAME_BG_COLORS[0], surfaceLevel: 0 },
    ...NAME_BG_COLORS.filter(c => c.id !== 'none' && levels[toHashId(c.id)] !== undefined).map(c => ({
      ...c,
      surfaceLevel: levels[toHashId(c.id)],
    })),
  ];
}

export function getSurfaceAnimationOptions(target: SurfaceTarget): Array<
  (NameBgAnimationOption & { surfaceMinLevel: number; surfaceQuestId?: string; isSpecial?: false }) |
  (SurfaceSpecialDesignOption & { surfaceMinLevel: number; surfaceQuestId?: undefined; isSpecial: true })
> {
  const animRules = SURFACE_ANIMATION_QUESTS[target];
  const standardAnims = [
    { ...NAME_BG_ANIMATIONS[0], surfaceMinLevel: 0, surfaceQuestId: undefined, isSpecial: false as const },
    ...NAME_BG_ANIMATIONS.filter(a => a.id !== 'none' && animRules[toHashId(a.id)] !== undefined).map(a => ({
      ...a,
      surfaceMinLevel: animRules[toHashId(a.id)].minLevel,
      surfaceQuestId: animRules[toHashId(a.id)].questId,
      isSpecial: false as const,
    })),
  ];
  const specials = SURFACE_SPECIAL_DESIGNS.map(s => ({
    ...s,
    surfaceMinLevel: SURFACE_SPECIAL_LEVELS[target][s.hashId] ?? 99,
    surfaceQuestId: undefined,
    isSpecial: true as const,
  }));
  return [...standardAnims, ...specials];
}

/**
 * Erstellt einen SurfaceUnlockContext direkt aus User-Level und user_quest_progress-Zeilen.
 */
export function buildSurfaceUnlockContextFromProgress(
  level: number,
  questProgresses: Array<{
    quest_id: string;
    is_completed?: boolean;
    created_at?: string | null;
    updated_at?: string | null;
  }> = [],
  options?: {
    isTestUser?: boolean;
    legacyEquippedId?: string | null;
  }
): SurfaceUnlockContext {
  const completedQuestIds = new Set<string>();
  const questStartedAt: Record<string, string | null | undefined> = {};

  for (const qp of questProgresses) {
    if (!qp?.quest_id) continue;
    questStartedAt[qp.quest_id] = qp.created_at ?? null;
    if (qp.is_completed && qp.created_at !== null) {
      completedQuestIds.add(qp.quest_id);
    }
  }

  return {
    level: Math.max(1, Number(level) || 1),
    quests: {
      completedQuestIds,
      questStartedAt,
    },
    legacyEquippedId: options?.legacyEquippedId ?? null,
    isTestUser: Boolean(options?.isTestUser),
  };
}

export interface EffectiveSurfaceDesignResult {
  effectiveKey: string;
  originalKey: string;
  isFallback: boolean;
  fallbackReason?: string;
  parsedEffective: ParsedSurfaceDesign;
  parsedOriginal: ParsedSurfaceDesign;
  unlockCheck: SurfaceDesignUnlockCheck;
}

/**
 * Einheitliche Fallback-Auflösung für Customizer und Live-Spieltabelle:
 * - Gesperrtes Spezialdesign -> Standard ('none:none')
 * - Gesperrte Farbe -> Standard ('none:none')
 * - Freigeschaltete Farbe + gesperrte Animation/Muster -> nur Farbe (`${colorId}:none`)
 */
export function resolveEffectiveSurfaceDesign(
  target: SurfaceTarget,
  rawId: string | null | undefined,
  ctx?: SurfaceUnlockContext | null
): EffectiveSurfaceDesignResult {
  const parsedOriginal = parseSurfaceDesign(rawId, target);

  if (!ctx || !parsedOriginal.isActive) {
    return {
      effectiveKey: parsedOriginal.isActive ? parsedOriginal.normalizedKey : 'none:none',
      originalKey: parsedOriginal.normalizedKey,
      isFallback: false,
      parsedEffective: parsedOriginal,
      parsedOriginal,
      unlockCheck: {
        unlocked: true,
        colorUnlocked: true,
        animationUnlocked: true,
        requiredColorLevel: 0,
        requiredAnimLevel: 0,
      },
    };
  }

  const unlockCheck = checkSurfaceDesignUnlocked(target, rawId, ctx);
  if (unlockCheck.unlocked) {
    return {
      effectiveKey: parsedOriginal.normalizedKey,
      originalKey: parsedOriginal.normalizedKey,
      isFallback: false,
      parsedEffective: parsedOriginal,
      parsedOriginal,
      unlockCheck,
    };
  }

  // Gesperrtes Spezialdesign oder gesperrte Basisfarbe -> Standard
  if (parsedOriginal.specialId || !unlockCheck.colorUnlocked) {
    const parsedFallback = parseSurfaceDesign('none:none', target);
    return {
      effectiveKey: 'none:none',
      originalKey: parsedOriginal.normalizedKey,
      isFallback: true,
      fallbackReason: unlockCheck.reason || 'Noch nicht freigeschaltet',
      parsedEffective: parsedFallback,
      parsedOriginal,
      unlockCheck,
    };
  }

  // Basisfarbe freigeschaltet, aber Animation/Muster noch gesperrt -> Fallback auf reine Farbe
  const colorOnlyKey = `${parsedOriginal.colorId}:none`;
  const parsedColorOnly = parseSurfaceDesign(colorOnlyKey, target);
  return {
    effectiveKey: colorOnlyKey,
    originalKey: parsedOriginal.normalizedKey,
    isFallback: true,
    fallbackReason: unlockCheck.reason
      ? `${unlockCheck.reason} – aktiv ist vorerst nur die Farbe „${parsedOriginal.colorOption.label}“`
      : `Effekt noch gesperrt – aktiv ist vorerst nur die Farbe „${parsedOriginal.colorOption.label}“`,
    parsedEffective: parsedColorOnly,
    parsedOriginal,
    unlockCheck,
  };
}

