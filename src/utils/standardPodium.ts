import { matchesGameMode, parseRecords } from '../constants';

export type PodiumModeKey = '500ml' | '0,33L';
export type PodiumRubric = 'schnapps' | 'avg' | 'total';
export type PodiumRank = 1 | 2 | 3;

export interface ModePodiumPlacement {
  /** Rang 1, 2 oder 3 -> welche Rubriken auf dieser Stufe belegt wurden */
  ranks: Partial<Record<PodiumRank, PodiumRubric[]>>;
}

export interface PlayerPodiumSummary {
  '500ml'?: ModePodiumPlacement;
  '0,33L'?: ModePodiumPlacement;
}

export type StandardPodiumMap = Record<string, PlayerPodiumSummary>;

interface PlayerAggregate {
  nameKey: string;
  displayName: string;
  gamesPlayed: number;
  totalSchnaepse: number;
  avgSchnaepsePerGame: number;
  careerAverage: number;
  careerAverageTotal: number;
}

const EPSILON = 1e-4;
const MIN_GAMES_REQUIRED = 3;

function assignTopThreeForRubric(
  players: PlayerAggregate[],
  rubric: PodiumRubric,
  modeKey: PodiumModeKey,
  result: StandardPodiumMap
): void {
  if (players.length === 0) return;

  const sorted = [...players].sort((a, b) => {
    if (rubric === 'schnapps') {
      if (Math.abs(b.avgSchnaepsePerGame - a.avgSchnaepsePerGame) > EPSILON) {
        return b.avgSchnaepsePerGame - a.avgSchnaepsePerGame;
      }
      if (b.gamesPlayed !== a.gamesPlayed) {
        return b.gamesPlayed - a.gamesPlayed;
      }
      if (b.totalSchnaepse !== a.totalSchnaepse) {
        return b.totalSchnaepse - a.totalSchnaepse;
      }
      return a.careerAverage - b.careerAverage;
    }

    if (rubric === 'avg') {
      if (Math.abs(a.careerAverage - b.careerAverage) > EPSILON) {
        return a.careerAverage - b.careerAverage;
      }
      if (b.gamesPlayed !== a.gamesPlayed) {
        return b.gamesPlayed - a.gamesPlayed;
      }
      return a.careerAverageTotal - b.careerAverageTotal;
    }

    // rubric === 'total'
    if (Math.abs(a.careerAverageTotal - b.careerAverageTotal) > EPSILON) {
      return a.careerAverageTotal - b.careerAverageTotal;
    }
    if (b.gamesPlayed !== a.gamesPlayed) {
      return b.gamesPlayed - a.gamesPlayed;
    }
    return a.careerAverage - b.careerAverage;
  });

  const getPrimaryValue = (p: PlayerAggregate): number => {
    if (rubric === 'schnapps') return p.avgSchnaepsePerGame;
    if (rubric === 'avg') return p.careerAverage;
    return p.careerAverageTotal;
  };

  let currentRank = 1;
  let prevValue: number | null = null;

  for (let i = 0; i < sorted.length; i++) {
    const player = sorted[i];
    const value = getPrimaryValue(player);

    if (prevValue !== null && Math.abs(value - prevValue) > EPSILON) {
      currentRank = i + 1;
    }

    if (currentRank > 3) {
      break;
    }

    prevValue = value;

    const rank = currentRank as PodiumRank;
    if (!result[player.nameKey]) {
      result[player.nameKey] = {};
    }
    if (!result[player.nameKey][modeKey]) {
      result[player.nameKey][modeKey] = { ranks: {} };
    }
    const modeRanks = result[player.nameKey][modeKey]!.ranks;
    if (!modeRanks[rank]) {
      modeRanks[rank] = [];
    }
    if (!modeRanks[rank]!.includes(rubric)) {
      modeRanks[rank]!.push(rubric);
    }
  }
}

/**
 * Berechnet für die Standardspiel-Kategorien (500 ml & 0,33 L) jeweils die Top 3
 * auf Basis des Gesamtdurchschnitts über alle Spiele mit mindestens 3 Spielen.
 */
export function computeStandardPodiumMap(recordsData: any[] | null | undefined): StandardPodiumMap {
  const result: StandardPodiumMap = {};
  if (!recordsData || recordsData.length === 0) {
    return result;
  }

  const parsed = parseRecords(recordsData);
  if (parsed.length === 0) {
    return result;
  }

  const modes: Array<{ key: PodiumModeKey; targetMode: string }> = [
    { key: '500ml', targetMode: 'Standardspiel (500ml)' },
    { key: '0,33L', targetMode: 'Standardspiel (0,33L)' },
  ];

  for (const { key, targetMode } of modes) {
    const modeGames = parsed.filter((r) => matchesGameMode(r.game_mode || r.gameMode, targetMode));
    if (modeGames.length === 0) continue;

    const statsByPlayer: Record<
      string,
      {
        nameKey: string;
        displayName: string;
        gamesPlayed: number;
        totalSchnaepse: number;
        sumAvg: number;
        sumTotal: number;
      }
    > = {};

    for (const item of modeGames) {
      const rawName = (item.playerName || '').trim();
      if (!rawName) continue;
      const nameKey = rawName.toLowerCase();

      if (!statsByPlayer[nameKey]) {
        statsByPlayer[nameKey] = {
          nameKey,
          displayName: rawName,
          gamesPlayed: 0,
          totalSchnaepse: 0,
          sumAvg: 0,
          sumTotal: 0,
        };
      }

      const entry = statsByPlayer[nameKey];
      const avg = Number(item.avg) || 0;
      const schnaepse = Number(item.schnaepse) || 0;

      entry.gamesPlayed += 1;
      entry.totalSchnaepse += schnaepse;
      entry.sumAvg += avg;
      entry.sumTotal += avg + schnaepse;
    }

    const eligiblePlayers: PlayerAggregate[] = Object.values(statsByPlayer)
      .filter((p) => p.gamesPlayed >= MIN_GAMES_REQUIRED)
      .map((p) => ({
        nameKey: p.nameKey,
        displayName: p.displayName,
        gamesPlayed: p.gamesPlayed,
        totalSchnaepse: p.totalSchnaepse,
        avgSchnaepsePerGame: p.totalSchnaepse / p.gamesPlayed,
        careerAverage: p.sumAvg / p.gamesPlayed,
        careerAverageTotal: p.sumTotal / p.gamesPlayed,
      }));

    if (eligiblePlayers.length === 0) continue;

    assignTopThreeForRubric(eligiblePlayers, 'schnapps', key, result);
    assignTopThreeForRubric(eligiblePlayers, 'avg', key, result);
    assignTopThreeForRubric(eligiblePlayers, 'total', key, result);
  }

  return result;
}
