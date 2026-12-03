import { MASTER_ACHIEVEMENTS_DEFINITIONS, normalizeGameMode } from '../constants';

export interface GroundableGameResult {
  id?: string | number | null;
  user_id?: string | null;
  player_name?: string | null;
  playerName?: string | null;
  name?: string | null;
  team_name?: string | null;
  game_mode?: string | null;
  mode?: string | null;
  date?: string | null;
  created_at?: string | null;
  tournament_name?: string | null;
}

export interface NormalizedGameSlot {
  id: string;
  userId: string | null;
  playerLower: string;
  teamLower: string;
  date: string;
  normMode: string;
  rawMode: string;
  createdAtMs: number;
  tournamentName: string;
}

export function formatAchievementDate(rawDate?: string | null, rawCreatedAt?: string | null): string {
  if (rawDate) {
    const trimmed = String(rawDate).trim();
    if (trimmed.includes('.')) {
      const dotParts = trimmed.split('.').map(p => p.trim());
      if (dotParts.length === 3 && dotParts.every(p => /^\d+$/.test(p))) {
        return `${parseInt(dotParts[0], 10)}.${parseInt(dotParts[1], 10)}.${dotParts[2]}`;
      }
      return trimmed;
    }
    if (trimmed.includes('-')) {
      const parts = trimmed.split('-');
      if (parts.length === 3) {
        return `${parseInt(parts[2], 10)}.${parseInt(parts[1], 10)}.${parts[0]}`;
      }
    }
    if (trimmed) return trimmed;
  }
  if (rawCreatedAt) {
    const ms = new Date(rawCreatedAt).getTime();
    if (!isNaN(ms)) return new Date(ms).toLocaleDateString('de-DE');
  }
  return '';
}

export function getAchievementTimestampMs(rawCreatedAt?: string | null): number {
  if (!rawCreatedAt) return 0;
  const ms = new Date(rawCreatedAt).getTime();
  return isNaN(ms) ? 0 : ms;
}

export function resolveCanonicalAchievementId(rawAch: any): string {
  if (!rawAch) return '';
  const rawId = String(rawAch.achievement_id || rawAch.id || '').trim();
  const rawTitle = String(rawAch.title || '').trim();
  const def =
    MASTER_ACHIEVEMENTS_DEFINITIONS.find(d => d.id === rawId) ||
    (rawTitle
      ? MASTER_ACHIEVEMENTS_DEFINITIONS.find(d => d.title.toLowerCase() === rawTitle.toLowerCase())
      : undefined);
  return String(def?.id || rawId || rawTitle).toLowerCase();
}

function extractModeCategory(modeStr: string, achId?: string, tournamentName?: string): 'speed' | 'team' | 'turnier' | 'standard' {
  const m = String(modeStr || '').toLowerCase();
  const id = String(achId || '').toLowerCase();
  if (id.startsWith('speed_') || m.includes('speed')) return 'speed';
  if (id.startsWith('team_') || m.includes('team')) return 'team';
  if (id.startsWith('tournament_') || m.includes('turnier') || Boolean(tournamentName)) return 'turnier';
  return 'standard';
}

function extractBottleSize(modeStr: string): '0,33l' | '500ml' | null {
  const m = String(modeStr || '').toLowerCase();
  if (!m) return null;
  if (m.includes('0,33') || m.includes('0.33') || m.includes('0,3') || m.includes('330') || m.includes('33l')) {
    return '0,33l';
  }
  if (m.includes('500')) {
    return '500ml';
  }
  return null;
}

export function areAchievementAndGameModesCompatible(
  achModeRaw?: string | null,
  gameModeRaw?: string | null,
  achId?: string,
  tournamentName?: string | null
): boolean {
  const achCat = extractModeCategory(achModeRaw || '', achId);
  const gameCat = extractModeCategory(gameModeRaw || '', undefined, tournamentName || undefined);

  if (achCat === 'speed') {
    if (gameCat !== 'speed') return false;
  } else if (achCat === 'team') {
    if (gameCat !== 'team') return false;
  } else {
    // standard or turnier: Turnierspiel tables can have standard achievements saved under either Turnierspiel or Standardspiel
    if (gameCat === 'speed' || gameCat === 'team') return false;
  }

  const achSize = extractBottleSize(achModeRaw || '');
  const gameSize = extractBottleSize(gameModeRaw || '');
  if (achSize && gameSize && achSize !== gameSize) {
    return false;
  }
  return true;
}

export function buildNormalizedGameSlots(gameResults: GroundableGameResult[]): NormalizedGameSlot[] {
  const seenIds = new Set<string>();
  const slots: NormalizedGameSlot[] = [];

  (gameResults || []).forEach((g, idx) => {
    if (!g) return;
    const id = g.id !== undefined && g.id !== null && String(g.id).trim() !== ''
      ? String(g.id).trim()
      : `synth_${idx}_${formatAchievementDate(g.date, g.created_at)}_${g.created_at || ''}`;
    if (seenIds.has(id)) return;
    seenIds.add(id);

    const rawMode = String(g.game_mode || g.mode || '').trim();
    const normMode = normalizeGameMode(rawMode || 'Standardspiel').toLowerCase();
    slots.push({
      id,
      userId: g.user_id ? String(g.user_id) : null,
      playerLower: String(g.player_name || g.playerName || g.name || '').trim().toLowerCase(),
      teamLower: String(g.team_name || '').trim().toLowerCase(),
      date: formatAchievementDate(g.date, g.created_at),
      normMode,
      rawMode,
      createdAtMs: getAchievementTimestampMs(g.created_at),
      tournamentName: String(g.tournament_name || '').trim()
    });
  });

  return slots;
}

export function findMatchingGameSlotForAchievement(params: {
  achId: string;
  achDate: string;
  achModeRaw: string;
  achCreatedAtMs: number;
  candidateGames: NormalizedGameSlot[];
  consumedSlots: Set<string>;
  slotSuffix?: string;
}): {
  hasCandidateGames: boolean;
  matchedGame: NormalizedGameSlot | null;
  isDuplicate: boolean;
} {
  const { achId, achDate, achModeRaw, achCreatedAtMs, candidateGames, consumedSlots, slotSuffix = '' } = params;
  const compatible = (candidateGames || []).filter(g => {
    const isSameSaveWindow = achCreatedAtMs > 0 && g.createdAtMs > 0 && Math.abs(achCreatedAtMs - g.createdAtMs) <= 120000;
    if (!isSameSaveWindow && achDate && g.date && g.date !== achDate) return false;
    return areAchievementAndGameModesCompatible(achModeRaw, g.rawMode || g.normMode, achId, g.tournamentName);
  });

  if (compatible.length === 0) {
    return { hasCandidateGames: false, matchedGame: null, isDuplicate: false };
  }

  const makeSlotKey = (gameId: string) => `${gameId}|${achId}${slotSuffix ? `|${slotSuffix}` : ''}`;

  // Sort candidates by temporal distance to achievement creation
  const ordered = [...compatible].sort((a, b) => {
    if (achCreatedAtMs > 0 && a.createdAtMs > 0 && b.createdAtMs > 0) {
      return Math.abs(a.createdAtMs - achCreatedAtMs) - Math.abs(b.createdAtMs - achCreatedAtMs);
    }
    return a.createdAtMs - b.createdAtMs;
  });

  // 1. Prefer an unclaimed game from the exact same save request (<= 15s)
  if (achCreatedAtMs > 0) {
    const exactRequestMatch = ordered.find(
      g => g.createdAtMs > 0 && Math.abs(g.createdAtMs - achCreatedAtMs) <= 15000 && !consumedSlots.has(makeSlotKey(g.id))
    );
    if (exactRequestMatch) {
      consumedSlots.add(makeSlotKey(exactRequestMatch.id));
      return { hasCandidateGames: true, matchedGame: exactRequestMatch, isDuplicate: false };
    }
  }

  // 2. Inspect nearest game
  const nearest = ordered[0];
  const nearestKey = makeSlotKey(nearest.id);
  const nearestDelta = (achCreatedAtMs > 0 && nearest.createdAtMs > 0)
    ? Math.abs(nearest.createdAtMs - achCreatedAtMs)
    : 0;

  if (!consumedSlots.has(nearestKey)) {
    consumedSlots.add(nearestKey);
    return { hasCandidateGames: true, matchedGame: nearest, isDuplicate: false };
  }

  // Nearest game already consumed for this achievement:
  // If within 3 minutes (180s), it's a historical double-upload / duplicate click for that same game — do NOT steal another game!
  if (achCreatedAtMs > 0 && nearest.createdAtMs > 0 && nearestDelta <= 180000) {
    return { hasCandidateGames: true, matchedGame: nearest, isDuplicate: true };
  }

  // Otherwise check if there's an unclaimed game on the same date (e.g. legacy migrated data with mismatched timestamps)
  const fallbackUnclaimed = ordered.find(g => !consumedSlots.has(makeSlotKey(g.id)));
  if (fallbackUnclaimed) {
    consumedSlots.add(makeSlotKey(fallbackUnclaimed.id));
    return { hasCandidateGames: true, matchedGame: fallbackUnclaimed, isDuplicate: false };
  }

  return { hasCandidateGames: true, matchedGame: nearest, isDuplicate: true };
}

export const ACHIEVEMENT_DUPLICATE_WINDOW_MS = 5 * 60 * 1000; // 5 Minuten

/**
 * Deduplicates a single player's achievement rows (used in ProfileModal, PlayerDetailsModal & loadProfileStats)
 * strictly by `created_at`: rows for the same achievement within <= 5 minutes are treated as duplicates,
 * while unlocks > 5 minutes apart (even on the same day across multiple games) are preserved.
 */
export function groundAndDeduplicatePlayerAchievements<T extends Record<string, any>>(
  achievements: T[],
  _gameResults?: GroundableGameResult[]
): T[] {
  const uniqueById: T[] = [];
  const seenIds = new Set<string>();
  (achievements || []).forEach(a => {
    if (!a) return;
    if (a.id !== undefined && a.id !== null) {
      const idKey = String(a.id);
      if (seenIds.has(idKey)) return;
      seenIds.add(idKey);
    }
    uniqueById.push(a);
  });

  uniqueById.sort((a, b) => {
    const ta = getAchievementTimestampMs(a.created_at);
    const tb = getAchievementTimestampMs(b.created_at);
    if (ta !== tb) return ta - tb;
    const ida = a.id !== undefined && a.id !== null ? String(a.id) : '';
    const idb = b.id !== undefined && b.id !== null ? String(b.id) : '';
    return ida.localeCompare(idb);
  });

  const keptTimestampsByAch = new Map<string, number[]>();
  const undatedFallbackKeys = new Set<string>();
  const out: T[] = [];

  uniqueById.forEach(a => {
    const achId = resolveCanonicalAchievementId(a);
    if (!achId) return;
    const dateStr = formatAchievementDate(a.date, a.created_at);
    const rawMode = String(a.game_mode || '').trim();
    const normMode = normalizeGameMode(rawMode).toLowerCase();
    const ts = getAchievementTimestampMs(a.created_at);

    if (ts > 0) {
      const prevTimes = keptTimestampsByAch.get(achId) || [];
      const isDuplicateWithin5Min = prevTimes.some(
        prevTs => prevTs > 0 && Math.abs(ts - prevTs) <= ACHIEVEMENT_DUPLICATE_WINDOW_MS
      );
      if (isDuplicateWithin5Min) {
        return;
      }
      keptTimestampsByAch.set(achId, [...prevTimes, ts]);
      out.push(a);
      return;
    }

    // Fallback nur für Alt-Einträge ohne created_at-Zeitstempel
    const fbKey = `${achId}|${dateStr}|${normMode}`;
    if (undatedFallbackKeys.has(fbKey)) {
      return;
    }
    undatedFallbackKeys.add(fbKey);
    out.push(a);
  });

  return out;
}
