export const MIN_VALID_WEIGHT_GRAMS = 10;
export const MAX_PLAUSIBLE_WEIGHT_GRAMS = 2000;
export const MAX_TARGET_RATIO = 3;
export const MIN_TARGET_RATIO = 0.1;

export const SCALE_DROP_WINDOW_MS = 1500;
export const SCALE_DROP_MIN_GRAMS = 40;
export const SCALE_DROP_MIN_RATIO = 0.5;

export type WeightWarningReason =
  | 'below_min_10g'
  | 'extreme_high'
  | 'far_from_target';

export interface RoundWeightCheckInput {
  playerId: string;
  playerName: string;
  weightGrams: number;
  targetGrams?: number | null;
}

export interface WeightWarning {
  playerId: string;
  playerName: string;
  weightGrams: number;
  targetGrams?: number | null;
  reason: WeightWarningReason;
  message: string;
}

export function getWeightWarningReasonLabel(reason: WeightWarningReason): string {
  switch (reason) {
    case 'below_min_10g':
      return '< 10 g (Restwert)';
    case 'extreme_high':
      return 'Extrem hoch';
    case 'far_from_target':
      return 'Starke Abweichung zum Ziel';
  }
}

export function shouldIgnoreScaleDrop(
  previousWeight: number | null | undefined,
  nextWeight: number,
  elapsedMs: number
): boolean {
  if (!Number.isFinite(nextWeight)) {
    return true;
  }

  // Always reject leftover / empty-scale values below the minimum threshold.
  if (nextWeight < MIN_VALID_WEIGHT_GRAMS) {
    return true;
  }

  if (
    previousWeight === null ||
    previousWeight === undefined ||
    !Number.isFinite(previousWeight) ||
    previousWeight <= 0
  ) {
    return false;
  }

  const dropGrams = previousWeight - nextWeight;
  if (dropGrams <= 0) {
    return false;
  }

  const dropRatio = dropGrams / previousWeight;
  return (
    elapsedMs >= 0 &&
    elapsedMs <= SCALE_DROP_WINDOW_MS &&
    dropGrams >= SCALE_DROP_MIN_GRAMS &&
    dropRatio >= SCALE_DROP_MIN_RATIO
  );
}

export function evaluateRoundWeights(entries: RoundWeightCheckInput[]): WeightWarning[] {
  const warnings: WeightWarning[] = [];

  for (const entry of entries) {
    const { playerId, playerName, weightGrams, targetGrams } = entry;
    if (!Number.isFinite(weightGrams)) continue;

    if (weightGrams > 0 && weightGrams < MIN_VALID_WEIGHT_GRAMS) {
      warnings.push({
        playerId,
        playerName,
        weightGrams,
        targetGrams,
        reason: 'below_min_10g',
        message: `Wert (${weightGrams}g) liegt unter ${MIN_VALID_WEIGHT_GRAMS}g und wirkt wie ein Restwert.`,
      });
      continue;
    }

    if (weightGrams > MAX_PLAUSIBLE_WEIGHT_GRAMS) {
      warnings.push({
        playerId,
        playerName,
        weightGrams,
        targetGrams,
        reason: 'extreme_high',
        message: `Wert (${weightGrams}g) überschreitet ${MAX_PLAUSIBLE_WEIGHT_GRAMS}g deutlich.`,
      });
      continue;
    }

    if (
      typeof targetGrams === 'number' &&
      Number.isFinite(targetGrams) &&
      targetGrams > 0
    ) {
      const ratio = weightGrams / targetGrams;
      if (ratio > MAX_TARGET_RATIO || ratio < MIN_TARGET_RATIO) {
        warnings.push({
          playerId,
          playerName,
          weightGrams,
          targetGrams,
          reason: 'far_from_target',
          message: `Wert (${weightGrams}g) weicht extrem vom Ziel (${Math.round(targetGrams)}g) ab.`,
        });
      }
    }
  }

  return warnings;
}
