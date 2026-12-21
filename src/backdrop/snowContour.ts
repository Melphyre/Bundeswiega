export function getDailySnowSeed(date: Date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return date.getFullYear() * 1000 + dayOfYear;
}

export function getSnowSurfaceY(
  x: number,
  width: number,
  viewportHeight: number,
  date: Date = new Date()
): number {
  const seed = getDailySnowSeed(date);
  const nx = width > 0 ? x / width : 0.5;

  const baseHeight = Math.max(48, Math.min(104, viewportHeight * 0.085));
  const phase1 = ((seed * 0.37) % 1) * Math.PI * 2;
  const phase2 = ((seed * 0.73) % 1) * Math.PI * 2;
  const amp1 = 8 + (seed % 11) * 0.9;
  const amp2 = 4 + (seed % 7) * 0.7;

  const wave =
    Math.sin(nx * Math.PI * 2.4 + phase1) * amp1 +
    Math.cos(nx * Math.PI * 5.1 + phase2) * amp2;

  return viewportHeight - Math.max(24, baseHeight + wave);
}

export function getBonfireAnchorX(width: number): number {
  if (width < 768) return width * 0.19;
  return width > 1100 ? width * 0.14 : width * 0.17;
}
