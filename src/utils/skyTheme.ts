const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

export const SKY_TEXTURES = {
  moon:
    viteEnv?.VITE_MOON_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Mond_Textur.jpeg`,
  night:
    viteEnv?.VITE_NIGHT_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Nacht_Textur.jpeg`,
  clouds:
    viteEnv?.VITE_CLOUD_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Wolken_Textur.jpeg`,
} as const;

export interface LoadedSkyTextures {
  moon: HTMLImageElement | null;
  night: HTMLImageElement | null;
  clouds: HTMLImageElement | null;
}

let cachedSkyTexturesPromise: Promise<LoadedSkyTextures> | null = null;
let cachedSkyTexturesValue: LoadedSkyTextures | null = null;

function loadTexture(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function getCachedSkyTextures(): LoadedSkyTextures | null {
  return cachedSkyTexturesValue;
}

export function loadSkyTextures(): Promise<LoadedSkyTextures> {
  if (!cachedSkyTexturesPromise) {
    cachedSkyTexturesPromise = Promise.all([
      loadTexture(SKY_TEXTURES.moon),
      loadTexture(SKY_TEXTURES.night),
      loadTexture(SKY_TEXTURES.clouds),
    ]).then(([moon, night, clouds]) => {
      const loaded = { moon, night, clouds };
      cachedSkyTexturesValue = loaded;
      return loaded;
    });
  }
  return cachedSkyTexturesPromise;
}

export interface SkyState {
  phase: 'night' | 'dawn' | 'day' | 'dusk';
  isWinter: boolean;
  twilightIntensity: number; // 0 = tiefste Nacht / Tag, 1 = Höhepunkt Dämmerung
  milkyWayOpacity: number;
  milkyWayTransform: {
    rotateDeg: number;
    offsetXPercent: number;
    offsetYPercent: number;
    scale: number;
    flipX: boolean;
  };
  horizonGlowX: number; // 0.22 = links (Aufgang), 0.78 = rechts (Untergang)
}

export function isWinterMonth(date: Date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || month === 0 || month === 1;
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / 86_400_000);
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getSkyState(date: Date = new Date()): SkyState {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  const daySeed = date.getFullYear() * 1000 + getDayOfYear(date);

  const rotateDeg = -28 + seededRand(daySeed + 1) * 56;
  const offsetXPercent = -6 + seededRand(daySeed + 2) * 12;
  const offsetYPercent = -5 + seededRand(daySeed + 3) * 10;
  const scale = 1.02 + seededRand(daySeed + 4) * 0.06;
  const flipX = seededRand(daySeed + 5) > 0.5;

  let phase: SkyState['phase'] = 'night';
  let twilightIntensity = 0;
  let milkyWayOpacity = 0.68;
  let horizonGlowX = 0.5;

  if (hour >= 6 && hour < 8) {
    phase = 'dawn';
    // Weicher Höhepunkt um 07:00 Uhr
    const dist = Math.abs(hour - 7);
    twilightIntensity = 1 - smoothstep(0, 1, dist);
    // Nacht_Textur.jpeg sanft von 0.68 (06:00) auf 0.0 (08:00) ausblenden
    milkyWayOpacity = 0.68 * (1 - smoothstep(6, 7.85, hour));
    horizonGlowX = 0.22;
  } else if (hour >= 18 && hour < 20) {
    phase = 'dusk';
    // Weicher Höhepunkt um 19:00 Uhr
    const dist = Math.abs(hour - 19);
    twilightIntensity = 1 - smoothstep(0, 1, dist);
    // Nacht_Textur.jpeg sanft von 0.0 (18:00) auf 0.68 (20:00) einblenden
    milkyWayOpacity = 0.68 * smoothstep(18.15, 20, hour);
    horizonGlowX = 0.78;
  } else if (hour >= 8 && hour < 18) {
    phase = 'day';
    twilightIntensity = 0;
    milkyWayOpacity = 0;
  }

  return {
    phase,
    isWinter: isWinterMonth(date),
    twilightIntensity: Math.max(0, Math.min(1, twilightIntensity)),
    milkyWayOpacity: Math.max(0, Math.min(1, milkyWayOpacity)),
    milkyWayTransform: { rotateDeg, offsetXPercent, offsetYPercent, scale, flipX },
    horizonGlowX,
  };
}
