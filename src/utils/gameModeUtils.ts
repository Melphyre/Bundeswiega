export function normalizeGameMode(rawMode?: string | null): string {
  if (!rawMode) return 'Standardspiel (500ml)';
  const trimmed = rawMode.trim();
  const lower = trimmed.toLowerCase();

  // Teamwiegen variants
  if (lower.includes('team')) {
    return 'Teamwiegen';
  }

  // Speedwiegen variants
  if (lower.includes('speed')) {
    if (lower.includes('0,33') || lower.includes('0.33') || lower.includes('0,3') || lower.includes('330') || lower.includes('33l')) {
      return 'Speedwiegen (0,33L)';
    }
    return 'Speedwiegen (500ml)';
  }

  // 1v1 / Duell variants
  if (lower.includes('1v1') || lower.includes('1vs1') || lower.includes('1 gegen 1') || lower.includes('duell') || lower.includes('duel')) {
    if (lower.includes('0,33') || lower.includes('0.33') || lower.includes('0,3') || lower.includes('330') || lower.includes('33l')) {
      return '1v1 (0,33L)';
    }
    return '1v1 (500ml)';
  }

  // Standardspiel variants
  if (lower.includes('standard')) {
    if (lower.includes('0,33') || lower.includes('0.33') || lower.includes('0,3') || lower.includes('330') || lower.includes('33l')) {
      return 'Standardspiel (0,33L)';
    }
    return 'Standardspiel (500ml)';
  }

  // Exact fallback checks
  if (trimmed === '1v1 (0,33L)') return '1v1 (0,33L)';
  if (trimmed === '1v1 (500ml)') return '1v1 (500ml)';
  if (trimmed === 'Speedwiegen (0,33L)') return 'Speedwiegen (0,33L)';
  if (trimmed === 'Speedwiegen (500ml)') return 'Speedwiegen (500ml)';
  if (trimmed === 'Standardspiel (0,33L)') return 'Standardspiel (0,33L)';
  if (trimmed === 'Standardspiel (500ml)') return 'Standardspiel (500ml)';

  return trimmed;
}

export function matchesGameMode(itemMode: string | undefined | null, targetMode: string): boolean {
  if (!itemMode || !targetMode) return false;
  if (targetMode.trim().toLowerCase() === 'alle') return true;

  const normalizedItem = normalizeGameMode(itemMode).trim().toLowerCase();
  const normalizedTarget = normalizeGameMode(targetMode).trim().toLowerCase();
  return normalizedItem === normalizedTarget;
}
