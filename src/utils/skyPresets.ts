export type DaySeason = 'springSummer' | 'autumnWinter';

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

export const SPRING_SUMMER_DAY_PRESET: DayPreset = {
  season: 'springSummer',
  skyTop: '#1468b8',
  skyMid: '#2b8bd6',
  skyBottom: '#9fd4f5',
  cloudAlphaFar: 0.16,
  cloudAlphaNear: 0.28,
  cloudFilter: 'brightness(1.05) contrast(1.02) saturate(0.95)',
  sunGlowAlpha: 0.26,
  vignetteAlpha: 0.12,
};

export const AUTUMN_WINTER_DAY_PRESET: DayPreset = {
  season: 'autumnWinter',
  skyTop: '#1c2d40',
  skyMid: '#2e4257',
  skyBottom: '#637384',
  cloudAlphaFar: 0.58,
  cloudAlphaNear: 0.76,
  cloudFilter: 'brightness(0.72) contrast(1.12) saturate(0.45)',
  sunGlowAlpha: 0.08,
  vignetteAlpha: 0.24,
};

export const RAIN_DAY_PRESET: DayPreset = {
  season: 'autumnWinter',
  skyTop: '#141c26',
  skyMid: '#222c38',
  skyBottom: '#44505e',
  cloudAlphaFar: 0.72,
  cloudAlphaNear: 0.88,
  cloudFilter: 'brightness(0.55) contrast(1.18) saturate(0.2)',
  sunGlowAlpha: 0,
  vignetteAlpha: 0.28,
};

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
  const month = date.getMonth(); // 0 = Jan .. 11 = Dez
  return month >= 2 && month <= 7; // März bis August
}

export function getDaySkyPreset(date: Date = new Date(), isRaining = false): DayPreset {
  if (isRaining) {
    return RAIN_DAY_PRESET;
  }

  return isSpringSummerMonth(date) ? SPRING_SUMMER_DAY_PRESET : AUTUMN_WINTER_DAY_PRESET;
}

export function getBlendedDaySkyPreset(date: Date = new Date(), rainBlend = 0): DayPreset {
  const t = clamp01(rainBlend);
  const base = getDaySkyPreset(date, false);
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
