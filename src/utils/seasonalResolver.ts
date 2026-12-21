import {
  AURORA_CONFIG,
  AuroraOverride,
  BonfireOverride,
  CHRISTMAS_TREES_CONFIG,
  ChristmasTreesOverride,
  OCEAN_EDGE_CONFIG,
  OceanEdgeOverride,
  RAIN_CONFIG,
  RainOverride,
  ResolvedSeasonalState,
  SEASON_THEMES,
  SeasonalThemeOverride,
  SeasonThemeId,
  SNOW_GROUND_CONFIG,
  SnowGroundOverride,
  SOLSTICE_BONFIRE_CONFIG,
} from '../types/seasonal';
import {
  getStormDayState,
  shouldShowOceanEdge,
} from '../backdrop/seasonLayers';
import {
  isNightHour,
  type OverrideMode,
  resolveSeasonBase,
  resolveSpecialThemes,
  type SeasonSelection,
  shouldShowSolsticeBonfire,
  type SpecialThemeId,
} from '../backdrop/seasonAndSolstice';

export { getStormDayState };

function toMonthDay(date: Date): number {
  return (date.getMonth() + 1) * 100 + date.getDate();
}

function isInMonthDayRange(md: number, startMd: number, endMd: number): boolean {
  if (startMd <= endMd) {
    return md >= startMd && md <= endMd;
  }
  return md >= startMd || md <= endMd;
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyRoll(date: Date, salt: string): number {
  const key = `bundeswiega-${salt}-${formatDateKey(date)}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 10000) / 10000;
}

export function getDailyAuroraRoll(date: Date): number {
  return getDailyRoll(date, 'aurora');
}

export function isSnowGroundSeason(date: Date): boolean {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  return isInMonthDayRange(md, 1201, 131);
}

export function resolveSeasonalState(
  now: Date = new Date(),
  override?: {
    theme?: SeasonalThemeOverride;
    seasonSelection?: SeasonSelection;
    specialThemeOverrides?: Partial<Record<SpecialThemeId, OverrideMode>>;
    auroraOverride?: AuroraOverride;
    rainOverride?: RainOverride;
    snowGroundOverride?: SnowGroundOverride;
    oceanEdgeOverride?: OceanEdgeOverride;
    christmasTreesOverride?: ChristmasTreesOverride;
    bonfireOverride?: BonfireOverride;
  }
): ResolvedSeasonalState {
  const md = toMonthDay(now);
  const hour = now.getHours();
  const matchedPeriods: string[] = [];

  const seasonSelection: SeasonSelection = override?.seasonSelection ?? 'auto';
  const seasonBase = resolveSeasonBase(seasonSelection, now);
  const specialOverrides = override?.specialThemeOverrides ?? {};
  const activeSpecialThemes = resolveSpecialThemes(specialOverrides, now);
  const summerSolsticeActive = activeSpecialThemes['summer-solstice'];
  const winterSolsticeActive = activeSpecialThemes['winter-solstice'];
  const isNightHourWindow = isNightHour(now);

  // Basis-Partikel aus Datum/Saison erkennen (ohne Event-Überschreibung)
  let detectedTheme: SeasonThemeId = 'none';

  if (isInMonthDayRange(md, 1229, 105)) {
    detectedTheme = 'fireworks';
    matchedPeriods.push(SEASON_THEMES.fireworks.periodLabel);
  } else if (isInMonthDayRange(md, 1221, 1228)) {
    detectedTheme = 'christmas';
    matchedPeriods.push(SEASON_THEMES.christmas.periodLabel);
  } else if (
    isInMonthDayRange(md, 1201, 1220) ||
    isInMonthDayRange(md, 106, 131)
  ) {
    detectedTheme = 'snow';
    matchedPeriods.push(SEASON_THEMES.snow.periodLabel);
  } else if (isInMonthDayRange(md, 201, 229)) {
    detectedTheme = 'carnival';
    matchedPeriods.push(SEASON_THEMES.carnival.periodLabel);
  } else if (isInMonthDayRange(md, 301, 415)) {
    detectedTheme = 'sakura';
    matchedPeriods.push(SEASON_THEMES.sakura.periodLabel);
  } else if (isInMonthDayRange(md, 701, 830)) {
    const isNight = hour >= 20 || hour < 7;
    detectedTheme = isNight ? 'summer_night' : 'summer_day';
    matchedPeriods.push(SEASON_THEMES[detectedTheme].periodLabel);
  } else if (isInMonthDayRange(md, 915, 1019)) {
    detectedTheme = 'autumn';
    matchedPeriods.push(SEASON_THEMES.autumn.periodLabel);
  } else if (isInMonthDayRange(md, 1020, 1105)) {
    detectedTheme = 'halloween';
    matchedPeriods.push(SEASON_THEMES.halloween.periodLabel);
  }

  // Basis-Stimmung bei expliziter Jahreszeiten-Auswahl in Sektion A respektieren
  let baseSeasonalTheme: SeasonThemeId = detectedTheme;
  if (seasonSelection !== 'auto') {
    if (seasonSelection === 'winter') {
      baseSeasonalTheme = 'snow';
    } else if (seasonSelection === 'summer') {
      baseSeasonalTheme = hour >= 20 || hour < 7 ? 'summer_night' : 'summer_day';
    } else if (seasonSelection === 'autumn') {
      baseSeasonalTheme = 'autumn';
    } else {
      baseSeasonalTheme = 'none';
    }
  } else {
    // Auto-Saison: OFF-Overrides einzelner Spezial-Themes ausblenden
    if (baseSeasonalTheme === 'fireworks' && !activeSpecialThemes.fireworks) baseSeasonalTheme = 'none';
    if (baseSeasonalTheme === 'christmas' && !activeSpecialThemes.christmas) {
      baseSeasonalTheme = isInMonthDayRange(md, 1201, 131) ? 'snow' : 'none';
    }
    if (baseSeasonalTheme === 'halloween' && !activeSpecialThemes.halloween) baseSeasonalTheme = 'none';
    if (baseSeasonalTheme === 'carnival' && !activeSpecialThemes.carnival) baseSeasonalTheme = 'none';
    if (baseSeasonalTheme === 'sakura' && !activeSpecialThemes['cherry-blossom']) baseSeasonalTheme = 'none';
  }

  // Primäres Partikel-Theme nach Priorität der aktiven Spezial-Themes bestimmen
  // (Sommer-/Wintersonnenwende, Boden-Layer, Bäume & Feuer stapeln sich unabhängig darüber/darunter)
  let stackedPrimaryTheme: SeasonThemeId = baseSeasonalTheme;
  if (activeSpecialThemes.fireworks) stackedPrimaryTheme = 'fireworks';
  else if (activeSpecialThemes.christmas) stackedPrimaryTheme = 'christmas';
  else if (activeSpecialThemes.halloween) stackedPrimaryTheme = 'halloween';
  else if (activeSpecialThemes.carnival) stackedPrimaryTheme = 'carnival';
  else if (activeSpecialThemes['cherry-blossom']) stackedPrimaryTheme = 'sakura';

  const auroraRollValue = getDailyAuroraRoll(now);
  const isAuroraNightWindow = hour >= 20 || hour < 6;
  const inAuroraSeason = isInMonthDayRange(md, 1115, 131);
  const inAuroraPeak = isInMonthDayRange(md, 1201, 1220);
  const auroraProb = !inAuroraSeason
    ? 0
    : inAuroraPeak
      ? AURORA_CONFIG.peakProbability
      : AURORA_CONFIG.probability;
  const naturalAurora = inAuroraSeason && isAuroraNightWindow && auroraRollValue < auroraProb;

  if (inAuroraSeason) {
    const activeAuroraLabel = inAuroraPeak
      ? AURORA_CONFIG.peakPeriodLabel
      : AURORA_CONFIG.periodLabel;
    matchedPeriods.push(
      `${activeAuroraLabel} -> Heute: ${naturalAurora ? 'AKTIV' : 'INAKTIV'} (${(auroraRollValue * 100).toFixed(1)}%)`
    );
  }

  const rainRollValue = getDailyRoll(now, 'rain');
  let rainProb = 0;
  let activeRainPeriodLabel: string | null = null;

  if (isInMonthDayRange(md, 420, 905)) {
    rainProb = RAIN_CONFIG.springSummerProb;
    activeRainPeriodLabel = RAIN_CONFIG.springSummerPeriod;
  } else if (isInMonthDayRange(md, 906, 1015)) {
    rainProb = RAIN_CONFIG.autumnProb;
    activeRainPeriodLabel = RAIN_CONFIG.autumnPeriod;
  }

  const inRainSeason = rainProb > 0;
  const naturalRain = inRainSeason && rainRollValue < rainProb;

  if (activeRainPeriodLabel) {
    matchedPeriods.push(
      `${activeRainPeriodLabel} -> Heute: ${naturalRain ? 'AKTIV' : 'INAKTIV'} (${(rainRollValue * 100).toFixed(1)}%)`
    );
  }

  const primaryTheme =
    override?.theme && override.theme !== 'auto' ? override.theme : stackedPrimaryTheme;

  let auroraActive = naturalAurora;
  if (override?.auroraOverride === 'on') auroraActive = isAuroraNightWindow;
  if (override?.auroraOverride === 'off') auroraActive = false;

  let rainActive = naturalRain;
  if (override?.rainOverride === 'on') rainActive = true;
  if (override?.rainOverride === 'off') rainActive = false;

  const inSnowGroundSeason = isSnowGroundSeason(now);
  const isWinterGroundTheme =
    primaryTheme === 'snow' ||
    primaryTheme === 'christmas' ||
    primaryTheme === 'fireworks' ||
    seasonBase === 'winter' ||
    winterSolsticeActive;
  const naturalSnowGround =
    (inSnowGroundSeason && seasonSelection === 'auto' && (!override?.theme || override.theme === 'auto')) ||
    (isWinterGroundTheme && (seasonSelection === 'winter' || winterSolsticeActive || primaryTheme === 'snow' || primaryTheme === 'christmas' || primaryTheme === 'fireworks'));

  if (inSnowGroundSeason) {
    matchedPeriods.push(SNOW_GROUND_CONFIG.periodLabel);
  }

  let snowGroundActive = naturalSnowGround;
  if (override?.snowGroundOverride === 'on') snowGroundActive = true;
  if (override?.snowGroundOverride === 'off') snowGroundActive = false;

  const naturalChristmasTrees = activeSpecialThemes.christmas || primaryTheme === 'christmas';
  let christmasTreesActive = naturalChristmasTrees;
  if (override?.christmasTreesOverride === 'on') christmasTreesActive = true;
  if (override?.christmasTreesOverride === 'off') christmasTreesActive = false;

  const isDaytimeWindow = hour >= 8 && hour < 18;
  const naturalOceanEdge = shouldShowOceanEdge({
    mode: 'auto',
    date: now,
    seasonBase,
    isDaytime: isDaytimeWindow,
    isRaining: rainActive,
  });
  const oceanEdgeActive = shouldShowOceanEdge({
    mode: override?.oceanEdgeOverride ?? 'auto',
    date: now,
    seasonBase,
    isDaytime: isDaytimeWindow,
    isRaining: rainActive,
  });
  if (seasonBase === 'summer') {
    matchedPeriods.push(OCEAN_EDGE_CONFIG.periodLabel);
  }

  const naturalBonfire = shouldShowSolsticeBonfire({
    bonfireMode: 'auto',
    activeThemes: activeSpecialThemes,
    date: now,
    isRaining: rainActive,
  });
  const bonfireActive = shouldShowSolsticeBonfire({
    bonfireMode: override?.bonfireOverride ?? 'auto',
    activeThemes: activeSpecialThemes,
    date: now,
    isRaining: rainActive,
  });
  if (summerSolsticeActive || winterSolsticeActive) {
    matchedPeriods.push(SOLSTICE_BONFIRE_CONFIG.periodLabel);
  }

  const stormState = getStormDayState(now);

  return {
    seasonSelection,
    seasonBase,
    activeSpecialThemes,
    summerSolsticeActive,
    winterSolsticeActive,
    isNightHourWindow,
    bonfireActive,
    naturalBonfire,
    isDaytimeWindow,
    primaryTheme,
    detectedTheme,
    auroraActive,
    naturalAurora,
    inAuroraSeason,
    isAuroraNightWindow,
    auroraProb,
    auroraRollValue,
    rainActive,
    naturalRain,
    inRainSeason,
    rainProb,
    rainRollValue,
    isStormDay: stormState.isStormDay,
    stormRoll: stormState.stormRoll,
    stormChance: stormState.stormChance,
    snowGroundActive,
    naturalSnowGround,
    inSnowGroundSeason,
    oceanEdgeActive,
    naturalOceanEdge,
    christmasTreesActive,
    naturalChristmasTrees,
    dateKey: formatDateKey(now),
    matchedPeriods,
  };
}
