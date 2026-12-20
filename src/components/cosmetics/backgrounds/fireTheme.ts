import { resolveWaterPalette } from '../../../utils/waterThemeColor';

const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

export const FIRE_TEXTURES = {
  embers:
    viteEnv?.VITE_FIRE_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Feuer_Textur.jpeg`,
  flames:
    viteEnv?.VITE_FLAMES_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Flammen_Textur.jpeg`,
} as const;

export interface LoadedFireTextures {
  embers: HTMLImageElement | null;
  flames: HTMLImageElement | null;
}

let cachedFireTexturesPromise: Promise<LoadedFireTextures> | null = null;
let cachedFireTexturesValue: LoadedFireTextures | null = null;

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

export function getCachedFireTextures(): LoadedFireTextures | null {
  return cachedFireTexturesValue;
}

export function loadFireTextures(): Promise<LoadedFireTextures> {
  if (!cachedFireTexturesPromise) {
    cachedFireTexturesPromise = Promise.all([
      loadTexture(FIRE_TEXTURES.embers),
      loadTexture(FIRE_TEXTURES.flames),
    ]).then(([embers, flames]) => {
      const loaded = { embers, flames };
      cachedFireTexturesValue = loaded;
      return loaded;
    });
  }
  return cachedFireTexturesPromise;
}

export function getFirePalette(host: HTMLElement | null, fallbackColor?: string) {
  const palette = resolveWaterPalette(host, fallbackColor || '#ef4444');
  const [r, g, b] = palette.rgb;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

  return {
    ...palette,
    luminance,
    deepFloor: `rgb(${clamp(r * 0.18)}, ${clamp(g * 0.14)}, ${clamp(b * 0.16)})`,
    upperGlow: `rgba(${clamp(r * 0.92)}, ${clamp(g * 0.92)}, ${clamp(b * 0.92)}, 0.72)`,
    coreTint: `rgba(${clamp(r + 95)}, ${clamp(g + 85)}, ${clamp(b + 75)}, 0.45)`,
    emberGlow: `rgba(${r}, ${g}, ${b}, 0.72)`,
  };
}
