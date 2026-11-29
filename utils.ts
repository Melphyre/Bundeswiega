
import { Round, Player } from './types.js';

export const SPECIAL_NUMBERS = [555, 444, 333, 222, 111, 99, 88, 77, 66, 55, 44, 33, 22, 11];

export const TOGETHER_ACHIEVEMENT_IDS = [
  'twins',          // Zwillinge
  'doppelganger',   // Doppelgänger
  'mirror_number',  // Spiegelzahl
  'shadow',         // Schatten
  'equilibrium',    // Gleichgewicht
  'team_traumteam',
  'team_perfekt',
  'team_synchron',
  'team_rueckendeckung',
  'team_taktiker',
  'team_underdog',
  'team_champions',
  'team_nerven',
  'team_schnapps',
  'team_spiegel',
  'team_gleichstand',
  'team_unschlagbar',
  'team_pechvoegel'
];

export function calculateAverageDistance(playerId: string, rounds: Round[]): number {
  if (rounds.length === 0) return 0;
  
  const distances = rounds
    .filter(r => !r.isFinal)
    .map(r => {
      const weight = r.results[playerId];
      const target = r.targetWeight;
      return weight !== undefined && target !== undefined ? Math.abs(weight - target) : null;
    })
    .filter((d): d is number => d !== null);
    
  if (distances.length === 0) return 0;
  return distances.reduce((a, b) => a + b, 0) / distances.length;
}

export function getRoundSummary(round: Round, players: Player[], tournamentMode: boolean = true): {
  furthestPlayers: string[];
  specialHits: { playerName: string; value: number }[];
  duplicates: { weight: number; playerNames: string[] }[];
  exactHits: string[];
  pointsToAward: string[]; // This will now contain duplicate IDs if multiple points are awarded
  isFinal: boolean;
} {
  let maxDist = -1;
  let furthestPlayerIds: string[] = [];
  const specialHits: { playerName: string; value: number }[] = [];
  const weightGroups: Record<number, string[]> = {};
  const weightGroupsIds: Record<number, string[]> = {};
  const exactHits: string[] = [];
  const pointsToAward: string[] = [];

  const activePlayers = players.filter(p => !p.isDisqualified);

  activePlayers.forEach(p => {
    const weight = round.results[p.id];
    if (weight === undefined) return;

    const target = (round.isFinal && round.individualTargets) ? round.individualTargets[p.id] : round.targetWeight;
    const dist = Math.abs(weight - target!);
    
    if (dist > maxDist) {
      maxDist = dist;
      furthestPlayerIds = [p.id];
    } else if (dist === maxDist && dist >= 0) {
      furthestPlayerIds.push(p.id);
    }

    if (weight === target) {
      exactHits.push(p.name);
      pointsToAward.push(p.id);
    }

    // Special Numbers (Schnapszahlen)
    if (!round.isFinal && SPECIAL_NUMBERS.includes(weight)) {
      specialHits.push({ playerName: p.name, value: weight });
      pointsToAward.push(p.id);
    }
    
    if (!weightGroups[weight]) {
      weightGroups[weight] = [];
      weightGroupsIds[weight] = [];
    }
    weightGroups[weight].push(p.name);
    weightGroupsIds[weight].push(p.id);
  });

  if (!round.isFinal) {
    if (!tournamentMode || maxDist < 50) {
      furthestPlayerIds.forEach(id => pointsToAward.push(id));
    }

    // Weight Twins (Wiegezwillinge)
    Object.values(weightGroupsIds).forEach(ids => {
      if (ids.length > 1) {
        ids.forEach(id => pointsToAward.push(id));
      }
    });
  } else {
    // In final round, only furthest distance and exact hits are called out
    furthestPlayerIds.forEach(id => pointsToAward.push(id));
  }

  const duplicates = !round.isFinal 
    ? Object.entries(weightGroups)
        .filter(([_, names]) => names.length > 1)
        .map(([weight, names]) => ({
          weight: parseInt(weight),
          playerNames: names
        }))
    : [];

  return {
    furthestPlayers: players.filter(p => furthestPlayerIds.includes(p.id)).map(p => p.name),
    specialHits,
    duplicates,
    exactHits,
    pointsToAward,
    isFinal: !!round.isFinal
  };
}

export function getTargetRange(previousWeights: number[]): { min: number; max: number } {
  if (previousWeights.length === 0) return { min: 0, max: 0 };
  const minW = Math.min(...previousWeights);
  const maxW = Math.max(...previousWeights);
  
  const upperBound = Math.max(0, minW - 10);
  let lowerBound = Math.max(0, maxW - 100);

  if (lowerBound > upperBound) {
    lowerBound = upperBound;
  }

  return {
    min: lowerBound,
    max: upperBound
  };
}

export { checkTournamentAchievements } from './src/achievementsData.js';

export function getScoreItemTotal(
  item: { total?: number; tot?: number; avg: number; schnaepse?: number }
): number {
  if (item.total !== undefined && item.total !== null && !isNaN(Number(item.total))) {
    return Number(item.total);
  }
  if (item.tot !== undefined && item.tot !== null && !isNaN(Number(item.tot))) {
    return Number(item.tot);
  }
  return (Number(item.avg) || 0) + (Number(item.schnaepse) || 0);
}

/**
 * Prüft, ob zwei Spieler exakt dieselben Leistungswerte haben (Gleichstand):
 * Identisches Total, identischer Durchschnittsabstand (avg) und identische Schnäpse (schnaepse).
 */
export function areScoresEqual(
  a: { total?: number; tot?: number; avg: number; schnaepse?: number },
  b: { total?: number; tot?: number; avg: number; schnaepse?: number }
): boolean {
  const totalDiff = Math.abs(getScoreItemTotal(a) - getScoreItemTotal(b));
  const avgDiff = Math.abs((Number(a.avg) || 0) - (Number(b.avg) || 0));
  const schnappsA = Number(a.schnaepse) || 0;
  const schnappsB = Number(b.schnaepse) || 0;
  return totalDiff < 0.001 && avgDiff < 0.001 && schnappsA === schnappsB;
}

export interface PlayerScoreItem {
  id?: string;
  name?: string;
  avg: number;
  schnaepse?: number;
  total?: number;
  tot?: number;
  isDisqualified?: boolean;
  [key: string]: any;
}

/**
 * Standard Competition Ranking (1224-Ranking / Wettbewerbs-Rangliste bei Gleichstand):
 * Sortierkriterien:
 * 1. Bestes Total / Gesamtergebnis (total aufsteigend; kleineres Total = bessere Platzierung)
 * 2. Bester Durchschnitt (avg aufsteigend) als Tie-Breaker
 * 3. Wenigste Schnäpse (schnaepse aufsteigend) als Tie-Breaker
 * 4. Bei absolutem Gleichstand erhalten die Spieler denselben Rang.
 *    Der Folgerang wird um die Anzahl der vorherigen Spieler übersprungen (z. B. Platz 1, Platz 1, Platz 3).
 * Disqualifizierte Spieler werden ans Ende gesetzt.
 */
export function calculateCompetitionRanks<T extends PlayerScoreItem>(
  players: T[],
  options?: {
    higherAvgIsBetter?: boolean;
  }
): (T & { rank: number })[] {
  const higherAvg = options?.higherAvgIsBetter ?? false;

  const sorted = [...players].sort((a, b) => {
    // Disqualifizierte Spieler immer ans Ende
    if (a.isDisqualified && !b.isDisqualified) return 1;
    if (!a.isDisqualified && b.isDisqualified) return -1;
    if (a.isDisqualified && b.isDisqualified) return 0;

    // 1. Kriterium: Strikt nach Total aufsteigend (kleineres Total = besser)
    const totalA = getScoreItemTotal(a);
    const totalB = getScoreItemTotal(b);
    const diffTotal = totalA - totalB;
    if (Math.abs(diffTotal) > 0.0001) return diffTotal;

    // 2. Kriterium (Tie-Breaker): Bester Durchschnitt (avg)
    const avgA = Number(a.avg) || 0;
    const avgB = Number(b.avg) || 0;
    const diffAvg = higherAvg ? avgB - avgA : avgA - avgB;
    if (Math.abs(diffAvg) > 0.0001) return diffAvg;

    // 3. Kriterium (Tie-Breaker): Wenigste Schnäpse
    const sA = Number(a.schnaepse) || 0;
    const sB = Number(b.schnaepse) || 0;
    if (sA !== sB) {
      return sA - sB;
    }

    return 0;
  });

  let currentRank = 1;
  return sorted.map((player, index, arr) => {
    if (player.isDisqualified) {
      return { ...player, rank: index + 1 };
    }

    if (index === 0) {
      currentRank = 1;
    } else {
      const prev = arr[index - 1];
      if (prev.isDisqualified) {
        currentRank = index + 1;
      } else {
        const isTie = areScoresEqual(player, prev);
        if (!isTie) {
          // Standard Competition Ranking: Überspringen um Anzahl der vorherigen Spieler
          currentRank = index + 1;
        }
      }
    }

    return { ...player, rank: currentRank };
  });
}

/**
 * Standard Competition Ranking für Teams (nach wenigsten Strafpunkten)
 */
export function calculateTeamCompetitionRanks<T extends { id?: string; name: string; points: number }>(
  teams: T[]
): (T & { rank: number })[] {
  const sorted = [...teams].sort((a, b) => (Number(a.points) || 0) - (Number(b.points) || 0));
  let currentRank = 1;
  return sorted.map((team, index, arr) => {
    if (index === 0) {
      currentRank = 1;
    } else {
      const prev = arr[index - 1];
      if ((Number(team.points) || 0) !== (Number(prev.points) || 0)) {
        currentRank = index + 1;
      }
    }
    return { ...team, rank: currentRank };
  });
}
