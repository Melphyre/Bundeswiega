export interface OceanWaveProfile {
  amplitudeMultiplier: number;
  speedMultiplier: number;
  chopMultiplier: number;
  foamAlpha: number;
  summerBubblesMultiplier: number;
}

export function resolveOceanWaveProfile(params: {
  isRaining: boolean;
  hasThunder: boolean;
  rainBlend?: number; // 0..1
  thunderBlend?: number; // 0..1
}): OceanWaveProfile {
  const rain = Math.min(1, Math.max(0, params.rainBlend ?? (params.isRaining ? 1 : 0)));
  const storm = Math.min(
    1,
    Math.max(0, params.hasThunder ? (params.thunderBlend ?? 1) : 0)
  );

  const amplitudeMultiplier = 1 + rain * 0.8 + storm * 1.35; // ~1.0 -> ~1.8 -> ~3.15
  const speedMultiplier = 1 + rain * 0.45 + storm * 0.95;
  const chopMultiplier = 1 + rain * 0.5 + storm * 1.1;
  const foamAlpha = Math.min(0.85, 0.16 + rain * 0.28 + storm * 0.36);
  const summerBubblesMultiplier = Math.max(0, 1 - rain * 1.2);

  return {
    amplitudeMultiplier,
    speedMultiplier,
    chopMultiplier,
    foamAlpha,
    summerBubblesMultiplier,
  };
}
