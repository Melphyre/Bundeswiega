export type DailySkyMode = 'calm' | 'milky_way' | 'galaxy_swirl';

export interface DailySkyVariant {
  dateKey: string; // YYYY-MM-DD in Europe/Berlin
  seed: number; // deterministic uint32 hash of dateKey
  bucket: number; // 0..99
  mode: DailySkyMode;
  milkyWayAngleDeg: number; // diagonal angle varying deterministically per day
  milkyWayOffsetXPercent: number;
  milkyWayOffsetYPercent: number;
  milkyWayOpacity: number; // 0.18..0.28
  galaxyCenterXPercent: number; // behind/near logo area
  galaxyCenterYPercent: number;
  galaxyRotationOffsetDeg: number;
  galaxyScale: number;
  galaxyOpacity: number; // 0.16..0.24
  galaxyBreathDurationSec: number;
  galaxySpinDurationSec: number;
}

const VALID_MODES: readonly DailySkyMode[] = ['calm', 'milky_way', 'galaxy_swirl'];

/**
 * Normalisiert ein optionales Override auf einen gültigen Tages-Himmelsmodus.
 */
export function parseDailySkyMode(raw?: string | null): DailySkyMode | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  return (VALID_MODES as readonly string[]).includes(clean)
    ? (clean as DailySkyMode)
    : null;
}

/**
 * Liefert das aktuelle Kalenderdatum (YYYY-MM-DD) strikt in der Zeitzone Europe/Berlin.
 */
export function getBerlinDateKey(date: Date = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = fmt.formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback auf UTC-ISO-Datum falls Intl/TimeZone nicht verfügbar ist
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deterministischer 32-Bit FNV-1a Hash für einen Datums-Key (z. B. "2026-12-23").
 */
export function hashBerlinDateKey(dateKey: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministische Pseudozufallszahl im Bereich [0, 1) aus Seed + Kanal-Salt.
 */
export function seededSkyUnit(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/**
 * Gewichtete Auswahl des Tagesmodus:
 * - calm:         40 % (0..39)
 * - milky_way:    35 % (40..74)
 * - galaxy_swirl: 25 % (75..99)
 */
export function selectDailySkyModeFromBucket(bucket: number): DailySkyMode {
  const b = ((Math.floor(bucket) % 100) + 100) % 100;
  if (b < 40) return 'calm';
  if (b < 75) return 'milky_way';
  return 'galaxy_swirl';
}

/**
 * Liest optionalen Query-Parameter (?skyMode=calm|milky_way|galaxy_swirl) für Tests.
 */
export function readDailySkyModeFromUrl(): DailySkyMode | null {
  if (typeof window === 'undefined' || !window.location?.search) return null;
  try {
    const params = new URLSearchParams(window.location.search);
    return parseDailySkyMode(params.get('skyMode'));
  } catch {
    return null;
  }
}

/**
 * Berechnet die vollständige, tagesdeterministische Himmelskonfiguration für Europe/Berlin.
 * Alle Besucher sehen am selben Tag exakt dieselbe Variante; erst ab 00:00 Uhr wechselt sie.
 */
export function getDailySkyVariant(
  date: Date = new Date(),
  overrideMode?: DailySkyMode | null
): DailySkyVariant {
  const dateKey = getBerlinDateKey(date);
  const seed = hashBerlinDateKey(dateKey);
  const bucket = Math.floor(seededSkyUnit(seed, 0) * 100);
  const validOverride = parseDailySkyMode(overrideMode);
  const mode = validOverride ?? selectDailySkyModeFromBucket(bucket);

  // Diagonaler Milchstraßen-Winkel: abwechselnd links-oben→rechts-unten oder rechts-oben→links-unten
  const sign = seededSkyUnit(seed, 1) >= 0.5 ? 1 : -1;
  const angleMag = 18 + seededSkyUnit(seed, 2) * 20; // 18°..38°
  const milkyWayAngleDeg = Math.round(sign * angleMag * 10) / 10;
  const milkyWayOffsetXPercent = Math.round((-8 + seededSkyUnit(seed, 3) * 16) * 10) / 10;
  const milkyWayOffsetYPercent = Math.round((-7 + seededSkyUnit(seed, 4) * 14) * 10) / 10;
  const milkyWayOpacity = Math.round((0.18 + seededSkyUnit(seed, 5) * 0.1) * 1000) / 1000; // 0.18..0.28

  // Galaxienwirbel dezent hinter/um den oberen Logo-Bereich positioniert
  const galaxyCenterXPercent = Math.round((44 + seededSkyUnit(seed, 6) * 12) * 10) / 10;
  const galaxyCenterYPercent = Math.round((22 + seededSkyUnit(seed, 7) * 12) * 10) / 10;
  const galaxyRotationOffsetDeg = Math.round(seededSkyUnit(seed, 8) * 360 * 10) / 10;
  const galaxyScale = Math.round((0.94 + seededSkyUnit(seed, 9) * 0.22) * 100) / 100;
  const galaxyOpacity = Math.round((0.16 + seededSkyUnit(seed, 10) * 0.08) * 1000) / 1000; // 0.16..0.24
  const galaxyBreathDurationSec = Math.round(16 + seededSkyUnit(seed, 11) * 8);
  const galaxySpinDurationSec = 180;

  return {
    dateKey,
    seed,
    bucket,
    mode,
    milkyWayAngleDeg,
    milkyWayOffsetXPercent,
    milkyWayOffsetYPercent,
    milkyWayOpacity,
    galaxyCenterXPercent,
    galaxyCenterYPercent,
    galaxyRotationOffsetDeg,
    galaxyScale,
    galaxyOpacity,
    galaxyBreathDurationSec,
    galaxySpinDurationSec,
  };
}
