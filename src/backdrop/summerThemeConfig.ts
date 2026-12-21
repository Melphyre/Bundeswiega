export interface SummerBackdropConfig {
  fireflyCount: number;
  fireflyCoreRadius: [number, number];
  fireflyHaloMultiplier: number;
  fireflyMaxAlpha: number;
  forestBackTint: string;
  forestFrontTint: string;
  grassEdgeJitterPx: number;
  bubbleOpacity: number;
}

export function resolveSummerBackdropConfig(params: {
  width: number;
  isNight: boolean;
  isRaining: boolean;
  hasThunder: boolean;
  rainBlend?: number;
}): SummerBackdropConfig {
  const { width, isNight, isRaining, hasThunder } = params;
  const rainBlend = Math.min(1, Math.max(0, params.rainBlend ?? (isRaining ? 1 : 0)));
  const isCompact = width < 768;

  const showFireflies = isNight && !isRaining && rainBlend < 0.05;
  const bubbleOpacity = isNight
    ? 0
    : Math.max(0, (1 - rainBlend * 1.25) * (hasThunder ? 0 : 0.85));

  return {
    fireflyCount: showFireflies ? (isCompact ? 24 : 42) : 0,
    fireflyCoreRadius: [1.1, 2.3],
    fireflyHaloMultiplier: 5.5,
    fireflyMaxAlpha: 0.88,
    forestBackTint: 'rgba(14, 24, 34, 0.72)',
    forestFrontTint: 'rgba(7, 12, 19, 0.94)',
    grassEdgeJitterPx: isCompact ? 5 : 8,
    bubbleOpacity,
  };
}
