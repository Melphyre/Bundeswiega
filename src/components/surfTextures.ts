const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

export const SURF_TEXTURES = {
  oceanFoam:
    viteEnv?.VITE_SURF_OCEAN_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/ocean_textur.jpeg`,
  waveCrest:
    viteEnv?.VITE_SURF_WAVE_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/wave_texture.jpeg`,
} as const;

export interface LoadedSurfTextures {
  oceanFoam: HTMLImageElement | null;
  waveCrest: HTMLImageElement | null;
}

let cachedTexturesPromise: Promise<LoadedSurfTextures> | null = null;
let cachedTexturesValue: LoadedSurfTextures | null = null;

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

export function getCachedSurfTextures(): LoadedSurfTextures | null {
  return cachedTexturesValue;
}

export function loadSurfTextures(): Promise<LoadedSurfTextures> {
  if (!cachedTexturesPromise) {
    cachedTexturesPromise = Promise.all([
      loadTexture(SURF_TEXTURES.oceanFoam),
      loadTexture(SURF_TEXTURES.waveCrest),
    ]).then(([oceanFoam, waveCrest]) => {
      const loaded = { oceanFoam, waveCrest };
      cachedTexturesValue = loaded;
      return loaded;
    });
  }
  return cachedTexturesPromise;
}
