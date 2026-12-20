const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

export const CHRISTMAS_TEXTURES = {
  needles:
    viteEnv?.VITE_PINE_NEEDLE_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Tannennadel_Textur.jpeg`,
  trunk:
    viteEnv?.VITE_TREE_TRUNK_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Baumstamm_Textur.jpeg`,
} as const;

export interface LoadedChristmasTextures {
  needles: HTMLImageElement | null;
  trunk: HTMLImageElement | null;
}

let cachedChristmasTexturesPromise: Promise<LoadedChristmasTextures> | null = null;
let cachedChristmasTexturesValue: LoadedChristmasTextures | null = null;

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

export function getCachedChristmasTextures(): LoadedChristmasTextures | null {
  return cachedChristmasTexturesValue;
}

export function loadChristmasTextures(): Promise<LoadedChristmasTextures> {
  if (!cachedChristmasTexturesPromise) {
    cachedChristmasTexturesPromise = Promise.all([
      loadTexture(CHRISTMAS_TEXTURES.needles),
      loadTexture(CHRISTMAS_TEXTURES.trunk),
    ]).then(([needles, trunk]) => {
      const loaded = { needles, trunk };
      cachedChristmasTexturesValue = loaded;
      return loaded;
    });
  }
  return cachedChristmasTexturesPromise;
}
