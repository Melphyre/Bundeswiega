import {
  getSeasonBase,
  resolveDaySkyConfig,
  type SeasonBaseId,
} from '../backdrop/seasonLayers';

export type DaySeason = SeasonBaseId;

export interface DayPreset {
  season: DaySeason;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  cloudAlphaFar: number;
  cloudAlphaNear: number;
  cloudFilter: string;
  sunGlowAlpha: number;
  vignetteAlpha: number;
}

function toDayPreset(
  date: Date,
  isRaining: boolean,
  forcedSeason?: SeasonBaseId
): DayPreset {
  const cfg = resolveDaySkyConfig(date, isRaining, forcedSeason);
  return {
    season: cfg.id,
    skyTop: cfg.skyTop,
    skyMid: cfg.skyMid,
    skyBottom: cfg.skyBottom,
    cloudAlphaFar: cfg.cloudAlphaFar,
    cloudAlphaNear: cfg.cloudAlphaNear,
    cloudFilter: cfg.cloudFilter,
    sunGlowAlpha: cfg.sunGlowAlpha,
    vignetteAlpha: cfg.vignetteAlpha,
  };
}

export const RAIN_DAY_PRESET: DayPreset = toDayPreset(new Date(2026, 5, 15), true);

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return [20, 28, 38];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpHexColor(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHexRgb(a);
  const [r2, g2, b2] = parseHexRgb(b);
  return `rgb(${Math.round(lerp(r1, r2, t))}, ${Math.round(lerp(g1, g2, t))}, ${Math.round(lerp(b1, b2, t))})`;
}

export function isSpringSummerMonth(date: Date = new Date()): boolean {
  const season = getSeasonBase(date);
  return season === 'spring' || season === 'summer';
}

export function getDaySkyPreset(
  date: Date = new Date(),
  isRaining = false,
  forcedSeason?: SeasonBaseId
): DayPreset {
  return toDayPreset(date, isRaining, forcedSeason);
}

export function getBlendedDaySkyPreset(
  date: Date = new Date(),
  rainBlend = 0,
  forcedSeason?: SeasonBaseId
): DayPreset {
  const t = clamp01(rainBlend);
  const base = toDayPreset(date, false, forcedSeason);
  if (t <= 0.001) return base;
  if (t >= 0.999) return { ...RAIN_DAY_PRESET, season: base.season };

  return {
    season: base.season,
    skyTop: lerpHexColor(base.skyTop, RAIN_DAY_PRESET.skyTop, t),
    skyMid: lerpHexColor(base.skyMid, RAIN_DAY_PRESET.skyMid, t),
    skyBottom: lerpHexColor(base.skyBottom, RAIN_DAY_PRESET.skyBottom, t),
    cloudAlphaFar: lerp(base.cloudAlphaFar, RAIN_DAY_PRESET.cloudAlphaFar, t),
    cloudAlphaNear: lerp(base.cloudAlphaNear, RAIN_DAY_PRESET.cloudAlphaNear, t),
    cloudFilter: t >= 0.5 ? RAIN_DAY_PRESET.cloudFilter : base.cloudFilter,
    sunGlowAlpha: lerp(base.sunGlowAlpha, RAIN_DAY_PRESET.sunGlowAlpha, t),
    vignetteAlpha: lerp(base.vignetteAlpha, RAIN_DAY_PRESET.vignetteAlpha, t),
  };
}
