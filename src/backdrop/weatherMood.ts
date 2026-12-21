export interface WeatherSkyMood {
  darknessOverlayAlpha: number;
  cloudTint: string;
  cloudAlphaMultiplier: number;
  sunGlowMultiplier: number;
  oceanDimMultiplier: number;
  showFireflies: boolean;
}

export function resolveWeatherSkyMood(params: {
  isNight: boolean;
  isRaining: boolean;
  hasThunder: boolean;
  flashIntensity?: number; // 0..1
}): WeatherSkyMood {
  const { isNight, isRaining, hasThunder, flashIntensity = 0 } = params;

  if (!isRaining) {
    return {
      darknessOverlayAlpha: isNight ? 0.12 : 0,
      cloudTint: isNight ? 'rgba(20, 28, 45, 0.55)' : 'rgba(255, 255, 255, 0.15)',
      cloudAlphaMultiplier: isNight ? 0.55 : 0.85,
      sunGlowMultiplier: isNight ? 0 : 1,
      oceanDimMultiplier: 1,
      showFireflies: isNight,
    };
  }

  // Regen hat nachts strikt Vorrang vor Glühwürmchen
  const baseDark = isNight ? 0.42 : hasThunder ? 0.62 : 0.44;
  const flashLift = Math.min(0.28, Math.max(0, flashIntensity) * 0.35);

  return {
    darknessOverlayAlpha: Math.max(0.15, baseDark - flashLift),
    cloudTint: hasThunder ? 'rgba(24, 29, 38, 0.86)' : 'rgba(58, 66, 78, 0.72)',
    cloudAlphaMultiplier: hasThunder ? 1.15 : 0.95,
    sunGlowMultiplier: hasThunder ? 0.04 : 0.14,
    oceanDimMultiplier: hasThunder ? 0.42 : 0.62,
    showFireflies: false,
  };
}
