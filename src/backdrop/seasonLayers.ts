export type SeasonBaseId = 'spring' | 'summer' | 'autumn' | 'winter';
export type OverrideMode = 'auto' | 'on' | 'off';

export interface SeasonBaseConfig {
  id: SeasonBaseId;
  label: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  cloudAlphaFar: number;
  cloudAlphaNear: number;
  cloudFilter: string;
  sunGlowAlpha: number;
  vignetteAlpha: number;
}

export const SEASON_BASE_LABELS: Record<SeasonBaseId, string> = {
  spring: 'Frühling (Mär–Mai)',
  summer: 'Sommer (Jun–Aug)',
  autumn: 'Herbst (Sep–Nov)',
  winter: 'Winter (Dez–Feb)',
};

export function getSeasonBase(date: Date = new Date()): SeasonBaseId {
  const month = date.getMonth(); // 0 = Jan .. 11 = Dez
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}

export function isOvercastSeasonBase(season: SeasonBaseId): boolean {
  return season === 'autumn' || season === 'winter';
}

export function resolveDaySkyConfig(
  date: Date = new Date(),
  isRaining = false,
  forcedSeason?: SeasonBaseId
): SeasonBaseConfig {
  const season = forcedSeason ?? getSeasonBase(date);

  if (isRaining) {
    return {
      id: season,
      label: SEASON_BASE_LABELS[season],
      skyTop: '#141c26',
      skyMid: '#222c38',
      skyBottom: '#44505e',
      cloudAlphaFar: 0.72,
      cloudAlphaNear: 0.88,
      cloudFilter: 'brightness(0.55) contrast(1.18) saturate(0.2)',
      sunGlowAlpha: 0,
      vignetteAlpha: 0.28,
    };
  }

  switch (season) {
    case 'spring':
      return {
        id: season,
        label: SEASON_BASE_LABELS[season],
        skyTop: '#1468b8',
        skyMid: '#2b8bd6',
        skyBottom: '#9fd4f5',
        cloudAlphaFar: 0.16,
        cloudAlphaNear: 0.28,
        cloudFilter: 'brightness(1.05) contrast(1.02) saturate(0.95)',
        sunGlowAlpha: 0.26,
        vignetteAlpha: 0.12,
      };
    case 'summer':
      return {
        id: season,
        label: SEASON_BASE_LABELS[season],
        skyTop: '#0d5292',
        skyMid: '#1d77be',
        skyBottom: '#88c6eb',
        cloudAlphaFar: 0.15,
        cloudAlphaNear: 0.26,
        cloudFilter: 'brightness(1.06) contrast(1.03) saturate(1.0)',
        sunGlowAlpha: 0.3,
        vignetteAlpha: 0.12,
      };
    case 'autumn':
      return {
        id: season,
        label: SEASON_BASE_LABELS[season],
        skyTop: '#1c2d40',
        skyMid: '#2e4257',
        skyBottom: '#637384',
        cloudAlphaFar: 0.58,
        cloudAlphaNear: 0.76,
        cloudFilter: 'brightness(0.72) contrast(1.12) saturate(0.45)',
        sunGlowAlpha: 0.08,
        vignetteAlpha: 0.24,
      };
    case 'winter':
      return {
        id: season,
        label: SEASON_BASE_LABELS[season],
        skyTop: '#1a2b3d',
        skyMid: '#2c4157',
        skyBottom: '#6b7d90',
        cloudAlphaFar: 0.56,
        cloudAlphaNear: 0.74,
        cloudFilter: 'brightness(0.76) contrast(1.1) saturate(0.5)',
        sunGlowAlpha: 0.1,
        vignetteAlpha: 0.24,
      };
  }
}

export function shouldShowOceanEdge(params: {
  mode: OverrideMode;
  date?: Date;
  seasonBase?: SeasonBaseId;
  isDaytime: boolean;
  isRaining: boolean;
}): boolean {
  if (params.mode === 'off') return false;
  if (params.mode === 'on') return true;
  const season = params.seasonBase ?? getSeasonBase(params.date ?? new Date());
  return season === 'summer' && params.isDaytime && !params.isRaining;
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

export interface StormDayState {
  isStormDay: boolean;
  stormRoll: number;
  stormChance: number;
}

export function getStormDayState(date: Date = new Date()): StormDayState {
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
