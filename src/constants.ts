import { Player, ParsedRecord } from '../types';
import { TOGETHER_ACHIEVEMENT_IDS } from '../utils';
import { MASTER_ACHIEVEMENTS_DEFINITIONS } from './achievementsData';
export { MASTER_ACHIEVEMENTS_DEFINITIONS };
export * from './constants/titlesConfig';
export { DEFAULT_AVATAR_URL, getAvatarUrl, handleAvatarError } from './supabaseClient';

export const LOGO_URL = "https://github.com/Melphyre/Bundeswiega/blob/main/Bundeswiega.png?raw=true";
export const INSTAGRAM_URL = "https://www.instagram.com/bundeswiega/";

export const BRAND_COLOR = "#238183";
export const GOLD_COLOR = "#D4AF37";
export const DARK_GRAY = "#374151";

export const TOURNAMENT_TABLE_COLORS = [
  '#3B82F6', // Blau
  '#10B981', // Grün
  '#F59E0B', // Orange
  '#8B5CF6', // Lila
  '#EF4444', // Rot
  '#06B6D4', // Cyan
  '#EC4899', // Pink
  '#84CC16', // Hellgrün
  '#F97316', // Dunkelorange
  '#6366F1', // Indigo
];

// Optionen-Button temporär ausgeblendet – auf true setzen um ihn wieder anzuzeigen
export const SHOW_OPTIONS_BUTTON = false;

export const PLAYER_COLORS = [
  '#238183', '#6366f1', '#f43f5e', '#f59e0b', '#06b6d4', 
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#3b82f6'
];

export const KLASSISCH_CAN_START_WEIGHT = 520;

export const KLASSISCH_OFFSETS: Record<number, number | 'leer'> = {
  1: 40,   // 520 - 480 = 40g abgetrunken
  2: 100,  // 520 - 420 = 100g abgetrunken
  3: 151,  // 520 - 369 = 151g abgetrunken
  4: 188,  // 520 - 332 = 188g abgetrunken
  5: 270,  // 520 - 250 = 270g abgetrunken
  6: 298,  // 520 - 222 = 298g abgetrunken
  7: 351,  // 520 - 169 = 351g abgetrunken
  8: 397,  // 520 - 123 = 397g abgetrunken
  9: 451,  // 520 - 69 = 451g abgetrunken
  10: 'leer'
};

export function getKlassischTargetsForStartWeight(startWeight: number = 520): Record<number, string> {
  const w = (!isNaN(startWeight) && startWeight > 0) ? startWeight : KLASSISCH_CAN_START_WEIGHT;
  const result: Record<number, string> = {};
  for (const [lvlStr, offset] of Object.entries(KLASSISCH_OFFSETS)) {
    const lvl = Number(lvlStr);
    if (offset === 'leer') {
      result[lvl] = 'leer';
    } else {
      result[lvl] = Math.max(0, Math.round(w - offset)).toString();
    }
  }
  return result;
}

export const KLASSISCH_TARGETS: Record<number, string> = getKlassischTargetsForStartWeight(520);

export function formatTableName(tableIndex: number, customName: string): string {
  const clean = (customName || '').trim();
  if (!clean) return `Tisch ${tableIndex}`;
  if (clean.toLowerCase().startsWith('tisch')) return clean;
  return `Tisch ${tableIndex} (${clean})`;
}

export function extractCustomName(rawTableName: string, tableIndex: number): string {
  if (!rawTableName) return '';
  const match = rawTableName.match(/\(([^)]+)\)/);
  if (match && match[1]) return match[1].trim();
  if (rawTableName.startsWith(`Tisch ${tableIndex}`)) {
    const rest = rawTableName.replace(`Tisch ${tableIndex}`, '').trim();
    if (rest.startsWith('(') && rest.endsWith(')')) return rest.slice(1, -1).trim();
    return rest;
  }
  return rawTableName;
}

export function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function distributePlayers(names: string[], tableIds: string[]): Record<string, string[]> {
  const distribution: Record<string, string[]> = {};
  tableIds.forEach(id => { distribution[id] = []; });
  if (names.length === 0 || tableIds.length === 0) return distribution;

  const shuffled = shuffleArray(names);
  shuffled.forEach((name, idx) => {
    const targetTableId = tableIds[idx % tableIds.length];
    distribution[targetTableId].push(name);
  });
  return distribution;
}

export const getPlayerColor = (name: string, playersList: Player[] = []): string => {
  if (!name) return PLAYER_COLORS[0];
  const pIdx = playersList.findIndex(p => p.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (pIdx !== -1) {
    return PLAYER_COLORS[pIdx % PLAYER_COLORS.length];
  }
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % PLAYER_COLORS.length;
  return PLAYER_COLORS[idx];
};

export const GAME_MODES = [
  'Standardspiel (500ml)',
  'Standardspiel (0,33L)',
  'Speedwiegen (500ml)',
  'Speedwiegen (0,33L)'
] as const;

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

  // Standardspiel variants
  if (lower.includes('standard')) {
    if (lower.includes('0,33') || lower.includes('0.33') || lower.includes('0,3') || lower.includes('330') || lower.includes('33l')) {
      return 'Standardspiel (0,33L)';
    }
    return 'Standardspiel (500ml)';
  }

  // Exact fallback checks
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

export interface UserModeStats {
  gamesPlayed: number;
  totalSchnaepse: number;
  bestAvg: number | null;
  bestTime: number | null;
  bestScore: number | null;
  achievementsCount: number;
  careerAvg: number | null;
}

export function calculateUserModeStats(
  gameResults: Array<{
    user_id?: string;
    game_mode?: string;
    mode?: string;
    avg?: number;
    schnaepse?: number;
    total?: number;
    time_seconds?: number;
    levels?: number;
  }>,
  achievements: Array<{
    user_id?: string;
    game_mode?: string;
  }>,
  userId: string,
  selectedGameMode: string | 'alle'
): UserModeStats {
  const userResults = (gameResults || []).filter((r: any) => {
    if (!r) return false;
    if (!userId) return true;
    return !r.user_id || r.user_id === userId || r.is_team_player || r.is_team_member;
  });

  const modeFiltered = selectedGameMode === 'alle'
    ? userResults
    : userResults.filter(r => matchesGameMode(r.game_mode || r.mode, selectedGameMode));

  const gamesPlayed = modeFiltered.length;
  const totalSchnaepse = modeFiltered.reduce((sum, r) => sum + (Number(r.schnaepse) || 0), 0);

  const validAvgs = modeFiltered
    .map(r => r.avg)
    .filter((a): a is number => typeof a === 'number' && !isNaN(a) && a !== 999);
  const bestAvg = validAvgs.length > 0 ? Number(Math.min(...validAvgs).toFixed(2)) : null;
  const careerAvg = validAvgs.length > 0
    ? Number((validAvgs.reduce((s, a) => s + a, 0) / validAvgs.length).toFixed(2))
    : null;

  const validTimes = modeFiltered
    .map(r => {
      const isSpeed = String(r.game_mode || r.mode || '').includes('Speedwiegen');
      const anyR = r as any;
      if (anyR.Time !== undefined && anyR.Time !== null && !isNaN(Number(anyR.Time))) return Number(anyR.Time);
      if (anyR.time !== undefined && anyR.time !== null && !isNaN(Number(anyR.time))) return Number(anyR.time);
      if (anyR.time_seconds !== undefined && anyR.time_seconds !== null && !isNaN(Number(anyR.time_seconds))) return Number(anyR.time_seconds);
      if (isSpeed && r.schnaepse !== undefined && r.schnaepse !== null) return Number(r.schnaepse);
      return null;
    })
    .filter((t): t is number => typeof t === 'number' && !isNaN(t) && t > 0);
  const bestTime = validTimes.length > 0 ? Number(Math.min(...validTimes).toFixed(1)) : null;

  const validScores = modeFiltered
    .map(r => {
      const isSpeed = String(r.game_mode || r.mode || '').includes('Speedwiegen');
      const anyR = r as any;
      if (isSpeed) {
        const levels = (anyR.levels && Number(anyR.levels) > 0) ? Number(anyR.levels) : 1;
        let t = 0;
        if (anyR.time_seconds !== undefined && anyR.time_seconds !== null && !isNaN(Number(anyR.time_seconds))) t = Number(anyR.time_seconds);
        else if (anyR.time !== undefined && anyR.time !== null && !isNaN(Number(anyR.time))) t = Number(anyR.time);
        else if (anyR.Time !== undefined && anyR.Time !== null && !isNaN(Number(anyR.Time))) t = Number(anyR.Time);
        else if (isSpeed && r.schnaepse !== undefined && r.schnaepse !== null) t = Number(r.schnaepse) || 0;

        const a = typeof r.avg === 'number' && !isNaN(r.avg) ? r.avg : 0;
        const totalVal = anyR.total !== undefined && anyR.total !== null && !isNaN(Number(anyR.total))
          ? Number(anyR.total)
          : undefined;

        let gesamtabstand: number;
        if (totalVal !== undefined && totalVal > 0) {
          if (t > 0 && Math.abs(totalVal - (a + t)) < 0.1) {
            gesamtabstand = a > 0 ? a : Math.max(0, totalVal - t);
          } else {
            gesamtabstand = totalVal;
          }
        } else {
          gesamtabstand = a;
        }

        return Number(((gesamtabstand / levels) + (t / levels)).toFixed(2));
      }
      if (anyR.total !== undefined && anyR.total !== null && !isNaN(Number(anyR.total)) && Number(anyR.total) > 0) {
        return Number(anyR.total);
      }
      const a = typeof r.avg === 'number' && !isNaN(r.avg) ? r.avg : 0;
      const s = Number(r.schnaepse) || 0;
      return a + s;
    })
    .filter(s => s > 0);
  const bestScore = validScores.length > 0 ? Number(Math.min(...validScores).toFixed(2)) : null;

  const userAchs = (achievements || []).filter(a => {
    if (!a) return false;
    if (!userId) return true;
    return !a.user_id || a.user_id === userId;
  });
  const achFiltered = selectedGameMode === 'alle'
    ? userAchs
    : userAchs.filter(a => matchesGameMode(a.game_mode, selectedGameMode));

  return {
    gamesPlayed,
    totalSchnaepse,
    bestAvg,
    bestTime,
    bestScore,
    achievementsCount: achFiltered.length,
    careerAvg
  };
}

export const parseRecords = (data: any[][]): ParsedRecord[] => {
  if (!data || data.length < 2) return [];
  const list: ParsedRecord[] = [];
  
  // Skip row 0 which is the header row
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    if (!row) continue;
    
    // Support object row directly if passed as objects
    if (typeof row === 'object' && !Array.isArray(row)) {
      const obj = row as any;
      const canonicalMode = normalizeGameMode(obj.game_mode || obj.gameMode);
      const isSpeed = canonicalMode.includes('Speedwiegen');
      const timeVal = obj.time_seconds !== undefined && obj.time_seconds !== null && !isNaN(Number(obj.time_seconds))
        ? Number(obj.time_seconds)
        : (obj.time !== undefined && obj.time !== null && !isNaN(Number(obj.time))
            ? Number(obj.time)
            : (obj.Time !== undefined && obj.Time !== null && !isNaN(Number(obj.Time))
                ? Number(obj.Time)
                : (isSpeed && obj.schnaepse !== undefined && obj.schnaepse !== null && !isNaN(Number(obj.schnaepse))
                    ? Number(obj.schnaepse)
                    : undefined)));

      const rawSchnaepse = obj.schnaepse !== undefined && obj.schnaepse !== null
        ? obj.schnaepse
        : (obj.schnapse !== undefined && obj.schnapse !== null
            ? obj.schnapse
            : (obj.schnaps !== undefined && obj.schnaps !== null ? obj.schnaps : 0));
      const schnaepseVal = Number(rawSchnaepse) || 0;

      const avgVal = Number(obj.avg) || 0;
      const levelsVal = obj.levels !== undefined && obj.levels !== null && !isNaN(Number(obj.levels))
        ? Number(obj.levels)
        : (obj.speed_levels !== undefined && obj.speed_levels !== null && !isNaN(Number(obj.speed_levels))
            ? Number(obj.speed_levels)
            : undefined);

      const totalVal = obj.total !== undefined && obj.total !== null && !isNaN(Number(obj.total))
        ? Number(obj.total)
        : (isSpeed && timeVal !== undefined
            ? Math.round((avgVal + timeVal) * 100) / 100
            : Math.round((avgVal + schnaepseVal) * 100) / 100);

      list.push({
        id: obj.id ? String(obj.id) : undefined,
        game_mode: canonicalMode,
        gameMode: canonicalMode,
        playerName: String(obj.playerName || obj.player_name || obj.name || (obj.is_guest ? 'Gast' : '')),
        date: String(obj.date || ''),
        avg: avgVal,
        schnaepse: isSpeed ? 0 : schnaepseVal,
        time: timeVal,
        Time: timeVal,
        time_seconds: timeVal,
        levels: levelsVal,
        total: totalVal,
        tournament_name: obj.tournament_name || undefined,
        tournament_table: obj.tournament_table || undefined,
        achievements: obj.achievements,
      });
      continue;
    }

    if (row.length < 5) continue;
    
    const dateVal = row[0];
    const rawGameMode = row[1];
    const playerName = row[2];
    const avgVal = row[3] !== undefined && row[3] !== null && row[3] !== "" && !isNaN(Number(row[3])) ? Number(row[3]) : 0;
    const schnaepseVal = row[4] !== undefined && row[4] !== null && row[4] !== "" && !isNaN(Number(row[4])) ? Number(row[4]) : 0;

    const canonicalMode = normalizeGameMode(rawGameMode);
    const isSpeed = canonicalMode.includes('Speedwiegen');

    let totalVal: number | undefined = undefined;
    let levelsVal: number | undefined = undefined;
    let timeVal: number | undefined = undefined;

    // TimeSeconds in column 9 if available
    if (row[9] !== undefined && row[9] !== null && row[9] !== "" && !isNaN(Number(row[9]))) {
      timeVal = Number(row[9]);
    } else if (isSpeed && schnaepseVal > 0) {
      timeVal = schnaepseVal;
    }

    // Levels in column 10 if available
    if (row[10] !== undefined && row[10] !== null && row[10] !== "" && !isNaN(Number(row[10]))) {
      levelsVal = Number(row[10]);
    }

    // Total in column 5 (if numeric and not achievement JSON)
    if (row[5] !== undefined && row[5] !== null && row[5] !== "" && !isNaN(Number(row[5]))) {
      if (row.length >= 7) {
        totalVal = Number(row[5]);
      } else if (isSpeed && Number(row[5]) <= 20 && Number.isInteger(Number(row[5]))) {
        levelsVal = Number(row[5]);
      } else {
        totalVal = Number(row[5]);
      }
    }

    if (totalVal === undefined || isNaN(totalVal)) {
      if (isSpeed && timeVal !== undefined) {
        totalVal = Math.round((avgVal + timeVal) * 100) / 100;
      } else {
        totalVal = Math.round((avgVal + schnaepseVal) * 100) / 100;
      }
    }

    let achievementsVal: ParsedRecord['achievements'] = undefined;
    const rawAch = (row[6] && (row[6].startsWith('%5B') || row[6].startsWith('[')) ? row[6] : (row[5] && (row[5].startsWith('%5B') || row[5].startsWith('[')) ? row[5] : undefined));
    if (rawAch) {
      try {
        const decoded = rawAch.startsWith('%') ? decodeURIComponent(rawAch) : rawAch;
        const parsed = JSON.parse(decoded);
        if (Array.isArray(parsed)) {
          achievementsVal = parsed.map((a: any) => {
            const isTogether = typeof a.earnedTogether === 'boolean'
              ? a.earnedTogether
              : (TOGETHER_ACHIEVEMENT_IDS.includes(a.id) ? true : undefined);

            const mDef = MASTER_ACHIEVEMENTS_DEFINITIONS.find(d => d.id === a.id);
            return {
              id: String(a.id || ''),
              title: String(mDef?.title || a.title || ''),
              icon: String(mDef?.icon || a.icon || ''),
              rarity: String(mDef?.rarity || a.rarity || 'common'),
              earnedBy: Array.isArray(a.earnedBy) && a.earnedBy.length > 0 ? a.earnedBy.map(String) : [String(playerName)],
              ...(isTogether ? { earnedTogether: true } : {})
            };
          });
        }
      } catch (e) {
        console.warn("Could not parse achievements column from CSV:", e);
      }
    }

    const tourneyName = (row[7] !== undefined && row[7] !== null && String(row[7]).trim() !== '')
      ? String(row[7]).trim()
      : undefined;
    const tourneyTable = (row[8] !== undefined && row[8] !== null && String(row[8]).trim() !== '')
      ? String(row[8]).trim()
      : undefined;
    const idVal = (row[11] !== undefined && row[11] !== null && String(row[11]).trim() !== '')
      ? String(row[11]).trim()
      : undefined;

    if (dateVal && playerName) {
      list.push({
        id: idVal,
        game_mode: canonicalMode,
        gameMode: canonicalMode,
        playerName: String(playerName),
        date: String(dateVal),
        avg: avgVal,
        schnaepse: isSpeed ? 0 : schnaepseVal,
        time: timeVal,
        Time: timeVal,
        time_seconds: timeVal,
        levels: levelsVal,
        total: totalVal,
        tournament_name: tourneyName || undefined,
        tournament_table: tourneyTable || undefined,
        achievements: achievementsVal,
      });
    }
  }

  // Dedupliziere die Liste: Bevorzuge eindeutige ID, sonst Datum + Modus + Name + Avg + Schnäpse
  const seenRecordKeys = new Set<string>();
  const deduplicatedList: ParsedRecord[] = [];
  for (const item of list) {
    const key = item.id
      ? `id:${item.id}`
      : `comp:${item.date}_${item.game_mode}_${item.playerName.toLowerCase().trim()}_${item.avg.toFixed(2)}_${item.schnaepse}_${item.tournament_name || ''}`;
    if (!seenRecordKeys.has(key)) {
      seenRecordKeys.add(key);
      deduplicatedList.push(item);
    }
  }
  return deduplicatedList;
};

// Offizielles Profilbild / Wappen für die fiktive Wiegschaft "Freie Spieler"
export const FREE_PLAYERS_LOGO_URL = 'https://gzfeauqvpnjowyfbavwl.supabase.co/storage/v1/object/public/avatars/Logo%20Freie%20Spieler.png';

