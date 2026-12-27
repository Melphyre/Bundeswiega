import crypto from 'node:crypto';
import { getTargetRange, getRoundSummary, SPECIAL_NUMBERS } from '../../utils.js';
import { calculateGameXp } from './levelSystem.js';
import {
  DUEL_ACHIEVEMENTS_DEFINITIONS,
  type DuelAchievementDefinition,
} from '../achievements/duelAchievements.js';
import type { Player, Round } from '../../types.js';
import type {
  DuelEarnedAchievement,
  DuelGameView,
  DuelPlayerSummary,
  DuelRoundStored,
  DuelRoundView,
  DuelStoredGameData,
} from '../types/duel.js';
export {
  buildSpectatorDuelView,
  type DuelSpectatorView,
  type DuelSpectatorPlayerSummary,
  type DuelSpectatorRound,
  type DuelSpectatorRoundPlayerEntry,
} from './duelSpectatorView.js';

export function getDuelGameModeName(isShortMode: boolean): '1v1 (500ml)' | '1v1 (0,33L)' {
  return isShortMode ? '1v1 (0,33L)' : '1v1 (500ml)';
}

export function getDuelMinStartWeight(isShortMode: boolean): number {
  return isShortMode ? 330 : 500;
}

export function getDuelFinalTriggerThreshold(isShortMode: boolean): number {
  return isShortMode ? 278 : 445;
}

export function generateDuelInviteCode(existingCodes: Set<string> = new Set()): string {
  for (let i = 0; i < 40; i++) {
    const code = String(crypto.randomInt(1000, 10000));
    if (!existingCodes.has(code)) return code;
  }
  return String(1000 + (Date.now() % 9000));
}

export function getPreviousWeightsForTargetRange(data: DuelStoredGameData): number[] {
  const playerIds = data.guestId ? [data.hostId, data.guestId] : [data.hostId];
  if (data.rounds.length === 0) {
    return playerIds
      .map((id) => data.startWeights[id])
      .filter((w): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0);
  }
  const lastRound = data.rounds[data.rounds.length - 1];
  return playerIds
    .map((id) => lastRound.results[id])
    .filter((w): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0);
}

/**
 * Prüft ein Zielgewicht ausschließlich im Hintergrund nach den Standardspiel-Bereichsregeln.
 * Gibt bei Regelverstoß KEINE Bereichsgrenzen zurück (neutrale Ablehnung laut Vorgabe).
 */
export function validateDuelTargetWeight(
  targetWeight: number,
  data: DuelStoredGameData
): { ok: boolean; error?: string } {
  if (!Number.isFinite(targetWeight) || targetWeight <= 0) {
    return { ok: false, error: 'Ungültiges Zielgewicht – bitte gib eine gültige Grammzahl ein.' };
  }
  const prev = getPreviousWeightsForTargetRange(data);
  if (prev.length < 2) {
    return { ok: false, error: 'Die vorherigen Gewichte liegen noch nicht vollständig vor.' };
  }
  const range = getTargetRange(prev);
  if (targetWeight < range.min || targetWeight > range.max) {
    return {
      ok: false,
      error: 'Ungültiges Zielgewicht – bitte wähle ein anderes Zielgewicht.',
    };
  }
  return { ok: true };
}

/**
 * Prüft, ob die berechnete Zielspanne kleiner als 10g ist -> Automatisches Zielgewicht wie im Standardspiel.
 */
export function computeAutoDuelTarget(prevWeights: number[]): { target: number; reason: string } | null {
  if (prevWeights.length < 2) return null;
  const minW = Math.min(...prevWeights);
  const maxW = Math.max(...prevWeights);
  if (minW - maxW + 90 < 10) {
    return {
      target: Math.max(0, Math.round(minW - 10)),
      reason: 'Automatisches Zielgewicht gesetzt.',
    };
  }
  return null;
}

export function buildDuelPlayersAndRounds(data: DuelStoredGameData): {
  players: Player[];
  rounds: Round[];
} {
  const ids = [data.hostId, ...(data.guestId ? [data.guestId] : [])];
  const players: Player[] = ids.map((id) => {
    const totalSchnaepse = (data.ruleSchnaepse[id] || 0) + (data.peekSchnaepse[id] || 0);
    return {
      id,
      name: data.playersMeta[id]?.username || 'Spieler',
      startWeight: data.startWeights[id] || 0,
      points: totalSchnaepse,
      schnaepse: totalSchnaepse,
      isDisqualified: false,
    };
  });

  const rounds: Round[] = data.rounds.map((r) => ({
    targetWeight: r.targetWeight,
    individualTargets: r.individualTargets,
    results: r.results,
    isFinal: r.isFinal,
    announcingPlayerId: r.announcingPlayerId,
  }));

  return { players, rounds };
}

/**
 * Wertet eine abgeschlossene 1v1-Runde aus:
 * - Reguläre Runden: Schnäpse NUR für Volltreffer (exactHits) und Schnapszahl (specialHits).
 *   Kein Schnaps für größten Abstand und kein Schnaps für Wiegezwilling!
 * - Letzte Runde (isFinal): Schnaps NUR für Volltreffer (exactHits).
 */
export function evaluateDuelRound(data: DuelStoredGameData, round: DuelRoundStored): {
  summary: ReturnType<typeof getRoundSummary>;
  rulePointsByPlayer: Record<string, number>;
  finalTriggered: boolean;
  triggeringPlayerNames: string[];
} {
  const { players } = buildDuelPlayersAndRounds(data);
  const roundObj: Round = {
    targetWeight: round.targetWeight,
    individualTargets: round.individualTargets,
    results: round.results,
    isFinal: round.isFinal,
    announcingPlayerId: round.announcingPlayerId,
  };
  const baseSummary = getRoundSummary(roundObj, players, false);
  const rulePointsByPlayer: Record<string, number> = {};
  const duelPointsToAward: string[] = [];
  players.forEach((p) => {
    rulePointsByPlayer[p.id] = 0;
  });

  const nameToId = new Map<string, string>();
  players.forEach((p) => {
    nameToId.set(p.name, p.id);
  });

  // Volltreffer (exactHits) vergibt im 1v1 in ALLEN Runden (inkl. letzter Runde) 1 Schnaps
  baseSummary.exactHits.forEach((playerName) => {
    const pid = nameToId.get(playerName);
    if (pid) {
      rulePointsByPlayer[pid] = (rulePointsByPlayer[pid] || 0) + 1;
      duelPointsToAward.push(pid);
    }
  });

  // Schnapszahl (specialHits) vergibt in regulären Runden 1 Schnaps
  if (!round.isFinal) {
    baseSummary.specialHits.forEach((hit) => {
      const pid = nameToId.get(hit.playerName);
      if (pid) {
        rulePointsByPlayer[pid] = (rulePointsByPlayer[pid] || 0) + 1;
        duelPointsToAward.push(pid);
      }
    });
  }

  const summary: ReturnType<typeof getRoundSummary> = {
    ...baseSummary,
    furthestPlayers: [],
    duplicates: [],
    pointsToAward: duelPointsToAward,
  };

  let finalTriggered = data.finalTriggered;
  const triggeringPlayerNames: string[] = [];

  if (!round.isFinal) {
    const threshold = getDuelFinalTriggerThreshold(data.isShortMode);
    const validStarts = players
      .map((p) => p.startWeight)
      .filter((w) => typeof w === 'number' && w > 0);
    const minStart = validStarts.length > 0 ? Math.min(...validStarts) : getDuelMinStartWeight(data.isShortMode);
    const triggerLimit = minStart - threshold;
    players.forEach((p) => {
      const w = round.results[p.id];
      if (typeof w === 'number' && w < triggerLimit) {
        triggeringPlayerNames.push(p.name);
      }
    });
    if (triggeringPlayerNames.length > 0) {
      finalTriggered = true;
    }
  }

  return {
    summary,
    rulePointsByPlayer,
    finalTriggered,
    triggeringPlayerNames,
  };
}

/**
 * Berechnet die Durchschnittsabweichung im 1v1 INKLUSIVE der letzten Runde (über individualTargets).
 */
export function calculateDuelAverageDistance(playerId: string, rounds: Round[]): number {
  if (rounds.length === 0) return 0;

  const distances = rounds
    .map((r) => {
      const weight = r.results[playerId];
      const target = r.isFinal ? r.individualTargets?.[playerId] : r.targetWeight;
      return typeof weight === 'number' && typeof target === 'number'
        ? Math.abs(weight - target)
        : null;
    })
    .filter((d): d is number => d !== null);

  if (distances.length === 0) return 0;
  return distances.reduce((a, b) => a + b, 0) / distances.length;
}

/**
 * Berechnet die finale Endauswertung inkl. Standardspiel-XP für beide Spieler.
 */
export function computeDuelResultsSummary(data: DuelStoredGameData): DuelPlayerSummary[] {
  const { players, rounds } = buildDuelPlayersAndRounds(data);
  const completedRounds = rounds.filter((r) => players.every((p) => typeof r.results[p.id] === 'number'));

  const rows = players.map((p) => {
    const avgRaw = calculateDuelAverageDistance(p.id, completedRounds);
    const avg = Number(avgRaw.toFixed(2));
    const ruleSchnaepse = data.ruleSchnaepse[p.id] || 0;
    const peekSchnaepse = data.peekSchnaepse[p.id] || 0;
    const totalSchnaepse = ruleSchnaepse + peekSchnaepse;
    const total = Number((avg + totalSchnaepse).toFixed(2));
    return {
      userId: p.id,
      username: p.name,
      avg,
      ruleSchnaepse,
      peekSchnaepse,
      totalSchnaepse,
      total,
    };
  });

  rows.sort((a, b) => {
    if (a.total !== b.total) return a.total - b.total;
    return a.avg - b.avg;
  });

  return rows.map((row, idx) => {
    let rank = idx + 1;
    if (idx > 0 && row.total === rows[idx - 1].total && row.avg === rows[idx - 1].avg) {
      rank = 1;
    }
    const isWinner = rank === 1;
    const xpResult = calculateGameXp({
      avg: row.avg,
      schnaepse: row.totalSchnaepse,
      rank,
      isWinner,
      disqualified: false,
      isSpeedMode: false,
      isTeamMode: false,
    });
    return {
      ...row,
      rank,
      isWinner,
      xpEarned: xpResult.totalXp,
      xpBreakdown: xpResult.items,
    };
  });
}

export interface EvaluatedDuelAchievement extends DuelAchievementDefinition {
  earnedWith: string[];
}

/**
 * Wertet den 1v1-Achievement-Grundstock ausschließlich nach Spielende (phase === 'finished') aus.
 * Nutzt calculateDuelAverageDistance (inkl. letzter Runde), niemals während des laufenden Spiels!
 */
export function evaluateDuelAchievements(
  data: DuelStoredGameData
): Record<string, EvaluatedDuelAchievement[]> {
  const byPlayerId: Record<string, EvaluatedDuelAchievement[]> = {};
  if (data.phase !== 'finished' || !data.guestId) {
    return byPlayerId;
  }

  const playerIds = [data.hostId, data.guestId];
  const { players, rounds } = buildDuelPlayersAndRounds(data);
  const completedRounds = rounds.filter((r) =>
    playerIds.every((pid) => typeof r.results[pid] === 'number')
  );
  if (completedRounds.length === 0) return byPlayerId;

  const defById = new Map<string, DuelAchievementDefinition>();
  DUEL_ACHIEVEMENTS_DEFINITIONS.forEach((d) => defById.set(d.id, d));

  const earnedSets: Record<string, Set<string>> = {
    [data.hostId]: new Set<string>(),
    [data.guestId]: new Set<string>(),
  };

  const award = (pid: string, achId: string) => {
    if (defById.has(achId) && earnedSets[pid]) {
      earnedSets[pid].add(achId);
    }
  };

  const summary = computeDuelResultsSummary(data);
  const summaryById = new Map(summary.map((s) => [s.userId, s]));

  // Vor-Finale-Stand (nur reguläre Runden + Regel-Schnäpse, da peekSchnaepse nur als Gesamtzahl gespeichert werden)
  const nonFinalRounds = completedRounds.filter((r) => !r.isFinal);
  const preFinalScoreById: Record<string, number> = {};
  if (nonFinalRounds.length > 0) {
    for (const pid of playerIds) {
      const avgBefore = calculateDuelAverageDistance(pid, nonFinalRounds);
      let rulePtsBefore = 0;
      for (const r of data.rounds) {
        if (!r.isFinal && r.rulePointsByPlayer?.[pid]) {
          rulePtsBefore += Number(r.rulePointsByPlayer[pid]) || 0;
        }
      }
      preFinalScoreById[pid] = avgBefore + rulePtsBefore;
    }
  }

  for (const pid of playerIds) {
    const oppId = pid === data.hostId ? data.guestId : data.hostId;
    const pData = completedRounds
      .map((r, idx) => {
        const w = r.results[pid];
        const oppW = r.results[oppId];
        const target = r.isFinal ? r.individualTargets?.[pid] : r.targetWeight;
        const oppTarget = r.isFinal ? r.individualTargets?.[oppId] : r.targetWeight;
        if (
          typeof w !== 'number' ||
          typeof oppW !== 'number' ||
          typeof target !== 'number' ||
          typeof oppTarget !== 'number'
        ) {
          return null;
        }
        return {
          idx,
          round: r,
          weight: w,
          oppWeight: oppW,
          target,
          dist: Math.abs(w - target),
          oppDist: Math.abs(oppW - oppTarget),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (pData.length === 0) continue;

    // Präzision (7)
    let currSub5 = 0;
    let maxSub5 = 0;
    for (const d of pData) {
      if (d.dist < 5) {
        currSub5++;
        if (currSub5 > maxSub5) maxSub5 = currSub5;
      } else {
        currSub5 = 0;
      }
    }
    if (maxSub5 >= 3) award(pid, 'duel_sharpshooter');

    const exactCount = pData.filter((d) => d.dist === 0).length;
    if (exactCount >= 3) award(pid, 'duel_bullseye_king');

    const duelAvg = calculateDuelAverageDistance(pid, completedRounds);
    if (duelAvg < 3.5) award(pid, 'duel_millimeter');

    if (pData.every((d) => d.dist === 0)) award(pid, 'duel_perfect_balance');
    if (pData.every((d) => d.dist <= 5)) award(pid, 'duel_drop_by_drop');

    if (pData[0]?.dist === 0) award(pid, 'duel_blitzstart');

    for (let i = 0; i < pData.length - 1; i++) {
      if (pData[i].dist === 0 && pData[i + 1].dist === 0) {
        award(pid, 'duel_double_hit');
        break;
      }
    }

    // Ansage (5)
    for (const d of pData) {
      if (!d.round.isFinal && d.round.announcingPlayerId === pid) {
        if (d.dist === 0) award(pid, 'duel_prophet');
        if (d.oppDist === 0) award(pid, 'duel_strategist');
      }
      if (d.round.isFinal && d.dist === 0) {
        award(pid, 'duel_calculator');
      }
    }
    if (pData.some((d) => d.weight < d.target - 20)) award(pid, 'duel_thirsty');
    if (pData.every((d) => d.weight < d.target)) award(pid, 'duel_guzzler');

    // Zahlen-Spezials (8)
    if (pData.some((d) => d.weight === 77)) award(pid, 'duel_triple_seven');
    if (pData.some((d) => d.weight === 67)) award(pid, 'duel_six_seven');
    if (pData.some((d) => d.weight === 69)) award(pid, 'duel_sixty_nine');
    if (pData.some((d) => [100, 200, 300].includes(d.weight))) award(pid, 'duel_round_number');
    if (pData.some((d) => d.dist === 49)) award(pid, 'duel_near_death');

    const schnapsCount = pData.filter((d) => SPECIAL_NUMBERS.includes(d.weight)).length;
    if (schnapsCount >= 2) award(pid, 'duel_schnapps_hunter');

    // Neue Duell-Achievements (2)
    if (pData.length >= 2 && pData.every((d) => d.dist < d.oppDist)) {
      award(pid, 'duel_clean_sweep');
    }

    const mySum = summaryById.get(pid);
    if (
      mySum?.isWinner &&
      nonFinalRounds.length > 0 &&
      preFinalScoreById[pid] > preFinalScoreById[oppId]
    ) {
      award(pid, 'duel_comeback_win');
    }
  }

  // Paar-Achievements (Zwillinge & Spiegelzahl)
  let twinRounds = 0;
  let hasMirror = false;
  for (const r of completedRounds) {
    const w1 = r.results[data.hostId];
    const w2 = r.results[data.guestId];
    if (typeof w1 !== 'number' || typeof w2 !== 'number') continue;
    if (w1 === w2) twinRounds++;
    const s1 = String(w1);
    const s2 = String(w2);
    if (s1.length > 1 && s1 !== s2 && s1 === s2.split('').reverse().join('')) {
      hasMirror = true;
    }
  }
  if (twinRounds >= 3) {
    award(data.hostId, 'duel_twins');
    award(data.guestId, 'duel_twins');
  }
  if (hasMirror) {
    award(data.hostId, 'duel_mirror_number');
    award(data.guestId, 'duel_mirror_number');
  }

  const allNames = players.map((p) => p.name);
  for (const pid of playerIds) {
    const myName = data.playersMeta[pid]?.username || 'Spieler';
    byPlayerId[pid] = Array.from(earnedSets[pid]).map((id) => {
      const def = defById.get(id)!;
      return {
        ...def,
        earnedWith: def.earnedTogether ? allNames : [myName],
      };
    });
  }

  return byPlayerId;
}

/**
 * Findet die aktuelle Runde, deren eigenes Gewicht der Spieler gegen 1 Schnaps aufdecken darf.
 * Immer NUR das letzte/aktuelle eigene Gewicht (laufend falls bereits vom Gegner eingetragen, sonst zuletzt abgeschlossene Runde).
 */
export function getRevealTargetRound(
  data: DuelStoredGameData,
  viewerId: string
): { roundNumber: number; roundIndex: number; alreadyRevealed: boolean } | null {
  if (data.phase === 'finished' || data.phase === 'waiting' || data.phase === 'start_weights' || data.phase === 'aborted') {
    return null;
  }

  // 1. Laufende Runde, falls Gegner mein Gewicht schon eingetragen hat
  if (
    (data.phase === 'round_results' || data.phase === 'final_results') &&
    typeof data.pendingRoundResults[viewerId] === 'number'
  ) {
    const activeRound = data.rounds[data.rounds.length - 1];
    if (activeRound) {
      return {
        roundNumber: activeRound.roundNumber,
        roundIndex: data.rounds.length - 1,
        alreadyRevealed: Boolean(activeRound.revealedSelfByPlayer?.[viewerId]),
      };
    }
  }

  // 2. Sonst die zuletzt abgeschlossene Runde, in der ein Gewicht für viewerId vorliegt
  for (let i = data.rounds.length - 1; i >= 0; i--) {
    const r = data.rounds[i];
    if (typeof r.results[viewerId] === 'number') {
      return {
        roundNumber: r.roundNumber,
        roundIndex: i,
        alreadyRevealed: Boolean(r.revealedSelfByPlayer?.[viewerId]),
      };
    }
  }

  return null;
}

/**
 * Erzeugt die serverseitig strikt maskierte Ansicht für einen bestimmten Spieler.
 * Eigene nicht aufgedeckte Gewichte werden NIEMALS an den Client gesendet!
 */
export function buildMaskedDuelView(
  gameId: string,
  status: 'in_progress' | 'finished',
  updatedAt: string,
  data: DuelStoredGameData,
  viewerId: string
): DuelGameView {
  const isFinished = data.phase === 'finished' || status === 'finished';
  const isHost = viewerId === data.hostId;
  const opponentId = isHost ? data.guestId : data.hostId;
  const me = data.playersMeta[viewerId] || { id: viewerId, username: 'Du', level: 1 };
  const opponent = opponentId ? data.playersMeta[opponentId] || { id: opponentId, username: 'Gegner', level: 1 } : null;

  const myStartRaw = data.startWeights[viewerId];
  const oppStartRaw = opponentId ? data.startWeights[opponentId] : undefined;

  const revealTarget = getRevealTargetRound(data, viewerId);

  const roundsView: DuelRoundView[] = data.rounds.map((r) => {
    const rawMyWeight =
      typeof r.results[viewerId] === 'number'
        ? r.results[viewerId]
        : typeof data.pendingRoundResults[viewerId] === 'number' &&
            r.roundNumber === data.rounds[data.rounds.length - 1]?.roundNumber &&
            (data.phase === 'round_results' || data.phase === 'final_results')
          ? data.pendingRoundResults[viewerId]
          : null;

    const rawOppWeight = opponentId
      ? typeof r.results[opponentId] === 'number'
        ? r.results[opponentId]
        : typeof data.pendingRoundResults[opponentId] === 'number' &&
            r.roundNumber === data.rounds[data.rounds.length - 1]?.roundNumber &&
            (data.phase === 'round_results' || data.phase === 'final_results')
          ? data.pendingRoundResults[opponentId]
          : null
      : null;

    const revealedByPeek = Boolean(r.revealedSelfByPlayer?.[viewerId]);
    const canSeeMyWeight = isFinished || revealedByPeek;
    const targetForMe = r.isFinal ? r.individualTargets?.[viewerId] : r.targetWeight;
    const targetForOpp = opponentId ? (r.isFinal ? r.individualTargets?.[opponentId] : r.targetWeight) : undefined;

    const myWeight = rawMyWeight !== null && canSeeMyWeight ? rawMyWeight : null;
    const myWeightHidden = rawMyWeight !== null && !canSeeMyWeight;

    const myDist =
      myWeight !== null && typeof targetForMe === 'number'
        ? Math.abs(myWeight - targetForMe)
        : null;
    const oppDist =
      rawOppWeight !== null && typeof targetForOpp === 'number'
        ? Math.abs(rawOppWeight - targetForOpp)
        : null;

    // Maskierte Zusammenfassung: während des Spiels keine eigenen exakten Werte über summary leaken!
    let safeSummary = r.summary;
    if (!isFinished && !revealedByPeek && safeSummary) {
      safeSummary = {
        ...safeSummary,
        specialHits: safeSummary.specialHits.filter((h) => h.playerName !== me.username),
        exactHits: safeSummary.exactHits.filter((name) => name !== me.username),
        duplicates: safeSummary.duplicates.map((d) => ({
          ...d,
          playerNames: d.playerNames,
          weight: -1, // Gewicht nicht verraten, solange eigenes Gewicht versteckt ist
        })),
      };
    }

    return {
      roundNumber: r.roundNumber,
      targetWeight: r.targetWeight,
      individualTargets: isFinished
        ? r.individualTargets
        : r.isFinal
          ? {
              ...(typeof r.individualTargets?.[viewerId] === 'number' ? { [viewerId]: r.individualTargets[viewerId] } : {}),
            }
          : undefined,
      isFinal: r.isFinal,
      announcingPlayerId: r.announcingPlayerId,
      myWeight,
      myWeightHidden,
      myWeightRevealedByPeek: revealedByPeek,
      opponentWeight: rawOppWeight,
      myDistance: myDist,
      opponentDistance: oppDist,
      myRulePoints: r.rulePointsByPlayer?.[viewerId] || 0,
      opponentRulePoints: opponentId ? r.rulePointsByPlayer?.[opponentId] || 0 : 0,
      summary: safeSummary,
      autoTargetReason: r.autoTargetReason,
    };
  });

  const oppCompletedDists = opponentId
    ? data.rounds
        .filter((r) => (!r.isFinal || isFinished) && typeof r.results[opponentId] === 'number')
        .map((r) => {
          const target = r.isFinal ? r.individualTargets?.[opponentId] : r.targetWeight;
          return typeof target === 'number' ? Math.abs(r.results[opponentId] - target) : null;
        })
        .filter((d): d is number => d !== null)
    : [];
  const opponentLiveAvg =
    oppCompletedDists.length > 0
      ? Number((oppCompletedDists.reduce((a, b) => a + b, 0) / oppCompletedDists.length).toFixed(2))
      : null;

  const myCompletedDists = isFinished
    ? data.rounds
        .filter((r) => typeof r.results[viewerId] === 'number')
        .map((r) => {
          const target = r.isFinal ? r.individualTargets?.[viewerId] : r.targetWeight;
          return typeof target === 'number' ? Math.abs(r.results[viewerId] - target) : null;
        })
        .filter((d): d is number => d !== null)
    : [];
  const myLiveAvg =
    myCompletedDists.length > 0
      ? Number((myCompletedDists.reduce((a, b) => a + b, 0) / myCompletedDists.length).toFixed(2))
      : null;

  const activeRound =
    data.phase === 'round_results' || data.phase === 'final_results'
      ? data.rounds[data.rounds.length - 1] || null
      : null;

  const resultsSummary = isFinished ? computeDuelResultsSummary(data) : null;
  const myEarnedAchievements: DuelEarnedAchievement[] | undefined = isFinished
    ? (evaluateDuelAchievements(data)[viewerId] || []).map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        icon: a.icon,
        rarity: a.rarity,
        ...(a.earnedTogether ? { earnedTogether: true } : {}),
      }))
    : undefined;

  return {
    gameId,
    gameMode: getDuelGameModeName(data.isShortMode),
    status: isFinished ? 'finished' : 'in_progress',
    inviteCode: data.inviteCode,
    isShortMode: data.isShortMode,
    phase: data.phase,
    isHost,
    viewerId,
    opponentId,
    me,
    opponent,
    myStartWeight: isFinished && typeof myStartRaw === 'number' ? myStartRaw : null,
    myStartWeightSubmitted: typeof myStartRaw === 'number',
    opponentStartWeight: typeof oppStartRaw === 'number' ? oppStartRaw : null,
    opponentStartWeightSubmitted: typeof oppStartRaw === 'number',
    firstAnnouncerId: data.firstAnnouncerId,
    currentAnnouncerId: data.currentAnnouncerId,
    isMyTurnToAnnounce: data.phase === 'round_target' && data.currentAnnouncerId === viewerId,
    currentRoundNumber: activeRound ? activeRound.roundNumber : data.rounds.length + 1,
    currentTargetWeight: activeRound && !activeRound.isFinal ? activeRound.targetWeight : null,
    myCurrentFinalTarget:
      typeof data.pendingFinalTargets[viewerId] === 'number'
        ? data.pendingFinalTargets[viewerId]
        : activeRound?.isFinal && typeof activeRound.individualTargets?.[viewerId] === 'number'
          ? activeRound.individualTargets[viewerId]
          : null,
    opponentCurrentFinalTargetSubmitted: opponentId
      ? typeof data.pendingFinalTargets[opponentId] === 'number' ||
        Boolean(activeRound?.isFinal && typeof activeRound.individualTargets?.[opponentId] === 'number')
      : false,
    myWeightSubmittedThisRound:
      (data.phase === 'round_results' || data.phase === 'final_results') &&
      typeof data.pendingRoundResults[viewerId] === 'number',
    opponentWeightSubmittedThisRound:
      Boolean(opponentId) &&
      (data.phase === 'round_results' || data.phase === 'final_results') &&
      typeof data.pendingRoundResults[opponentId!] === 'number',
    opponentWeightPendingValue:
      opponentId && typeof data.pendingRoundResults[opponentId] === 'number'
        ? data.pendingRoundResults[opponentId]
        : null,
    canRevealCurrentWeight: Boolean(revealTarget && !revealTarget.alreadyRevealed),
    revealRoundNumber: revealTarget ? revealTarget.roundNumber : null,
    currentWeightAlreadyRevealed: Boolean(revealTarget?.alreadyRevealed),
    rounds: roundsView,
    myRuleSchnaepse: data.ruleSchnaepse[viewerId] || 0,
    myPeekSchnaepse: data.peekSchnaepse[viewerId] || 0,
    myTotalSchnaepse: (data.ruleSchnaepse[viewerId] || 0) + (data.peekSchnaepse[viewerId] || 0),
    opponentRuleSchnaepse: opponentId ? data.ruleSchnaepse[opponentId] || 0 : 0,
    opponentPeekSchnaepse: opponentId ? data.peekSchnaepse[opponentId] || 0 : 0,
    opponentTotalSchnaepse: opponentId
      ? (data.ruleSchnaepse[opponentId] || 0) + (data.peekSchnaepse[opponentId] || 0)
      : 0,
    myLiveAvg,
    opponentLiveAvg,
    finalTriggered: data.finalTriggered,
    triggeringPlayerNames: data.triggeringPlayerNames,
    resultsSummary,
    ...(isFinished ? { myEarnedAchievements } : {}),
    sharedScale: data.sharedScale
      ? {
          enabled: Boolean(data.sharedScale.enabled),
          operatorId: data.sharedScale.operatorId || null,
          opponentAccepted: Boolean(data.sharedScale.opponentAccepted),
          requestedAt: data.sharedScale.requestedAt || null,
          acceptedAt: data.sharedScale.acceptedAt || null,
        }
      : {
          enabled: false,
          operatorId: null,
          opponentAccepted: false,
        },
    lastEvent: data.lastEvent,
    updatedAt,
  };
}
