import {
  AURORA_CONFIG,
  AuroraOverride,
  ChristmasTreesOverride,
  RAIN_CONFIG,
  RainOverride,
  ResolvedSeasonalState,
  SEASON_THEMES,
  SeasonalThemeOverride,
  SeasonThemeId,
  SNOW_GROUND_CONFIG,
  SnowGroundOverride,
} from '../types/seasonal';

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

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

export function getStormDayState(date: Date = new Date()) {
  const month = date.getMonth(); // 0 = Jan .. 11 = Dez
  const stormChance =
    month >= 4 && month <= 7 ? 0.25 : month === 3 || month === 8 ? 0.12 : 0.02;

  const daySeed = date.getFullYear() * 1000 + getDayOfYear(date);
  const stormRoll = seededRand(daySeed + 909);

  return {
    isStormDay: stormRoll < stormChance,
    stormRoll,
    stormChance,
  };
}

export function resolveSeasonalState(
  now: Date = new Date(),
  override?: {
    theme?: SeasonalThemeOverride;
    auroraOverride?: AuroraOverride;
    rainOverride?: RainOverride;
    snowGroundOverride?: SnowGroundOverride;
    christmasTreesOverride?: ChristmasTreesOverride;
  }
): ResolvedSeasonalState {
  const md = toMonthDay(now);
  const hour = now.getHours();
  const matchedPeriods: string[] = [];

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
    override?.theme && override.theme !== 'auto' ? override.theme : detectedTheme;

  let auroraActive = naturalAurora;
  if (override?.auroraOverride === 'on') auroraActive = isAuroraNightWindow;
  if (override?.auroraOverride === 'off') auroraActive = false;

  let rainActive = naturalRain;
  if (override?.rainOverride === 'on') rainActive = true;
  if (override?.rainOverride === 'off') rainActive = false;

  const inSnowGroundSeason = isSnowGroundSeason(now);
  const isWinterGroundTheme =
    primaryTheme === 'snow' || primaryTheme === 'christmas' || primaryTheme === 'fireworks';
  const naturalSnowGround =
    (inSnowGroundSeason && (!override?.theme || override.theme === 'auto')) ||
    isWinterGroundTheme;

  if (inSnowGroundSeason) {
    matchedPeriods.push(SNOW_GROUND_CONFIG.periodLabel);
  }

  let snowGroundActive = naturalSnowGround;
  if (override?.snowGroundOverride === 'on') snowGroundActive = true;
  if (override?.snowGroundOverride === 'off') snowGroundActive = false;

  const naturalChristmasTrees = primaryTheme === 'christmas';
  let christmasTreesActive = naturalChristmasTrees;
  if (override?.christmasTreesOverride === 'on') christmasTreesActive = true;
  if (override?.christmasTreesOverride === 'off') christmasTreesActive = false;

  const stormState = getStormDayState(now);

  return {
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
    christmasTreesActive,
    naturalChristmasTrees,
    dateKey: formatDateKey(now),
    matchedPeriods,
  };
}
