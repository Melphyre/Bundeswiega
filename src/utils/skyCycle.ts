import { getDaySkyPreset, type DaySeason } from './skyPresets';

export type AppThemePreference = 'auto' | 'light' | 'dark';

export interface SkyCycleState {
  minutesOfDay: number; // 0..1439
  phaseLabel: string;
  suggestedTheme: 'light' | 'dark';
  skyTopHex: string;
  skyMidHex: string;
  skyBottomHex: string;
  horizonGlowColor: string; // Verdrängtes Morgen-/Abendrot unten
  horizonGlowAlpha: number; // 0..1 (bleibt unten am längsten sichtbar)
  starAlpha: number; // 0..1
  moonProgress: number; // 0 = außerhalb, 1 = voll in Zielposition oben rechts
  sunProgress: number; // 0 = außerhalb, 1 = voll in Zielposition oben rechts
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function parseColorToRgb(color: string): [number, number, number] {
  const rgbMatch = color.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const clean = color.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [15, 23, 42];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function lerpColor(colorA: string, colorB: string, t: number): string {
  const [r1, g1, b1] = parseColorToRgb(colorA);
  const [r2, g2, b2] = parseColorToRgb(colorB);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `rgb(${r}, ${g}, ${b})`;
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

// Farbpaletten
const NIGHT_TOP = '#02040a';
const NIGHT_MID = '#050a16';
const NIGHT_BOT = '#081124';

const DAWN_DUSK_TOP = '#1f1844';
const DAWN_DUSK_MID = '#742e56';
const DAWN_DUSK_BOT = '#e06242';

export function resolveSkyCycleState(
  now: Date = new Date(),
  forcedSeason?: DaySeason
): SkyCycleState {
  const minutesOfDay = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const seasonPreset = getDaySkyPreset(now, false, forcedSeason);
  const DAY_TOP = seasonPreset.skyTop;
  const DAY_MID = seasonPreset.skyMid;
  const DAY_BOT = seasonPreset.skyBottom;

  // 08:00 (480) bis 18:00 (1080): Tag (Himmelblau, Sonne)
  if (minutesOfDay >= 480 && minutesOfDay < 1080) {
    return {
      minutesOfDay,
      phaseLabel: 'Tag (Himmelblau)',
      suggestedTheme: 'light',
      skyTopHex: DAY_TOP,
      skyMidHex: DAY_MID,
      skyBottomHex: DAY_BOT,
      horizonGlowColor: 'rgba(255, 190, 108, 0)',
      horizonGlowAlpha: 0,
      starAlpha: 0,
      moonProgress: 0,
      sunProgress: 1,
    };
  }

  // 20:00 (1200) bis 24:00 oder 00:00 bis 06:00 (360): Nacht (Darkmode, Sterne, Mond)
  if (minutesOfDay >= 1200 || minutesOfDay < 360) {
    return {
      minutesOfDay,
      phaseLabel: 'Nacht (Sternenhimmel & Mond)',
      suggestedTheme: 'dark',
      skyTopHex: NIGHT_TOP,
      skyMidHex: NIGHT_MID,
      skyBottomHex: NIGHT_BOT,
      horizonGlowColor: 'rgba(224, 98, 66, 0)',
      horizonGlowAlpha: 0,
      starAlpha: 1,
      moonProgress: 1,
      sunProgress: 0,
    };
  }

  // MORGENDÄMMERUNG: 06:00 (360) bis 08:00 (480)
  if (minutesOfDay >= 360 && minutesOfDay < 480) {
    // 06:00 - 06:45 (45 Min): Nacht -> Indigo/Violett/Morgenrot, Mond geht raus, Sterne blenden aus
    if (minutesOfDay < 405) {
      const p = smoothstep01((minutesOfDay - 360) / 45);
      return {
        minutesOfDay,
        phaseLabel: 'Morgendämmerung: Übergang zu Morgenrot',
        suggestedTheme: p < 0.55 ? 'dark' : 'light',
        skyTopHex: lerpColor(NIGHT_TOP, DAWN_DUSK_TOP, p),
        skyMidHex: lerpColor(NIGHT_MID, DAWN_DUSK_MID, p),
        skyBottomHex: lerpColor(NIGHT_BOT, DAWN_DUSK_BOT, p),
        horizonGlowColor: 'rgba(255, 190, 108, 0.52)',
        horizonGlowAlpha: p * 0.65,
        starAlpha: 1 - p,
        moonProgress: 1 - p,
        sunProgress: 0,
      };
    }

    // 06:45 - 07:15 (30 Min): Höhepunkt Morgenrot (Indigo -> Violett -> Pfirsich -> Gold), kein Himmelskörper
    if (minutesOfDay < 435) {
      return {
        minutesOfDay,
        phaseLabel: 'Morgendämmerung: Morgenrot (ohne Himmelskörper)',
        suggestedTheme: 'light',
        skyTopHex: DAWN_DUSK_TOP,
        skyMidHex: DAWN_DUSK_MID,
        skyBottomHex: DAWN_DUSK_BOT,
        horizonGlowColor: 'rgba(255, 190, 108, 0.58)',
        horizonGlowAlpha: 0.72,
        starAlpha: 0,
        moonProgress: 0,
        sunProgress: 0,
      };
    }

    // 07:15 - 08:00 (45 Min): Morgenrot weicht sanft dem Himmelblau, Sonne kommt rein
    const p = smoothstep01((minutesOfDay - 435) / 45);
    return {
      minutesOfDay,
      phaseLabel: 'Morgendämmerung: Übergang zu Himmelblau',
      suggestedTheme: 'light',
      skyTopHex: lerpColor(DAWN_DUSK_TOP, DAY_TOP, p),
      skyMidHex: lerpColor(DAWN_DUSK_MID, DAY_MID, p),
      skyBottomHex: lerpColor(DAWN_DUSK_BOT, DAY_BOT, p),
      horizonGlowColor: 'rgba(255, 190, 108, 0.55)',
      horizonGlowAlpha: Math.pow(1 - p, 0.65) * 0.68,
      starAlpha: 0,
      moonProgress: 0,
      sunProgress: p,
    };
  }

  // ABENDDÄMMERUNG: 18:00 (1080) bis 20:00 (1200) - symmetrisch analog
  // 18:00 - 18:45 (45 Min): Himmelblau -> Abendrot, Sonne geht raus
  if (minutesOfDay < 1125) {
    const p = smoothstep01((minutesOfDay - 1080) / 45);
    return {
      minutesOfDay,
      phaseLabel: 'Abenddämmerung: Übergang zu Abendrot',
      suggestedTheme: 'light',
      skyTopHex: lerpColor(DAY_TOP, DAWN_DUSK_TOP, p),
      skyMidHex: lerpColor(DAY_MID, DAWN_DUSK_MID, p),
      skyBottomHex: lerpColor(DAY_BOT, DAWN_DUSK_BOT, p),
      horizonGlowColor: 'rgba(235, 98, 68, 0.52)',
      horizonGlowAlpha: 0.25 + p * 0.45,
      starAlpha: 0,
      moonProgress: 0,
      sunProgress: 1 - p,
    };
  }

  // 18:45 - 19:15 (30 Min): Höhepunkt Abendrot (Indigo -> Violett -> Pfirsich -> Gold), kein Himmelskörper
  if (minutesOfDay < 1155) {
    return {
      minutesOfDay,
      phaseLabel: 'Abenddämmerung: Abendrot (ohne Himmelskörper)',
      suggestedTheme: 'dark',
      skyTopHex: DAWN_DUSK_TOP,
      skyMidHex: DAWN_DUSK_MID,
      skyBottomHex: DAWN_DUSK_BOT,
      horizonGlowColor: 'rgba(235, 98, 68, 0.58)',
      horizonGlowAlpha: 0.72,
      starAlpha: 0,
      moonProgress: 0,
      sunProgress: 0,
    };
  }

  // 19:15 - 20:00 (45 Min): Abendrot wird sanft durch Nacht-Dunkel verdrängt, Sterne & Mond kommen rein
  const p = smoothstep01((minutesOfDay - 1155) / 45);
  return {
    minutesOfDay,
    phaseLabel: 'Abenddämmerung: Übergang zur Nacht',
    suggestedTheme: 'dark',
    skyTopHex: lerpColor(DAWN_DUSK_TOP, NIGHT_TOP, p),
    skyMidHex: lerpColor(DAWN_DUSK_MID, NIGHT_MID, p),
    skyBottomHex: lerpColor(DAWN_DUSK_BOT, NIGHT_BOT, p),
    horizonGlowColor: 'rgba(224, 98, 66, 0.52)',
    horizonGlowAlpha: Math.pow(1 - p, 0.65) * 0.68,
    starAlpha: p,
    moonProgress: p,
    sunProgress: 0,
  };
}
