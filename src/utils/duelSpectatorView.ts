import type {
  DuelPhase,
  DuelRoundSummaryData,
  DuelSharedScaleState,
  DuelStoredGameData,
} from '../types/duel';

export interface DuelSpectatorPlayerSummary {
  id: string;
  username: string;
  avatar_url?: string | null;
  avatar_frame?: string | null;
  level: number;
  startWeight: number | null;
  avg: number | null;
  ruleSchnaepse: number;
  peekSchnaepse: number;
  totalSchnaepse: number;
  total: number | null;
  rank: number;
  isWinner: boolean;
  completedRounds: number;
}

export interface DuelSpectatorRoundPlayerEntry {
  weight: number | null;
  target: number | null;
  diff: number | null;
  rulePoints: number;
  revealedByPeek: boolean;
  isPending: boolean;
}

export interface DuelSpectatorRound {
  roundNumber: number;
  targetWeight: number;
  individualTargets?: Record<string, number>;
  announcingPlayerId: string;
  announcingPlayerName: string;
  isFinal: boolean;
  autoTargetReason?: string;
  summary?: DuelRoundSummaryData;
  byPlayer: Record<string, DuelSpectatorRoundPlayerEntry>;
}

export interface DuelSpectatorView {
  isShortMode: boolean;
  gameMode: '1v1 (500ml)' | '1v1 (0,33L)';
  phase: DuelPhase;
  isFinished: boolean;
  hostId: string;
  guestId: string | null;
  players: DuelSpectatorPlayerSummary[];
  currentAnnouncerId: string | null;
  currentAnnouncerName: string | null;
  currentRoundNumber: number;
  pendingTargetWeight: number | null;
  pendingFinalTargets: Record<string, number>;
  pendingRoundResults: Record<string, number>;
  rounds: DuelSpectatorRound[];
  finalTriggered: boolean;
  triggeringPlayerNames: string[];
  sharedScale: DuelSharedScaleState;
  lastEvent?: {
    id: string;
    type: string;
    message: string;
    at: string;
  };
}

/**
 * Unmaskierte Zuschauer-Projektion für 1v1-Duelle (Variante A).
 * Enthält alle abgegebenen Werte, Zielgewichte, Runden, Schnäpse und Zwischenstände.
 * Browser- und Server-kompatibel (keine Node-Imports).
 * HINWEIS: Das Spieler-Endpoint /api/duel/state nutzt weiterhin buildMaskedDuelView!
 */
export function buildSpectatorDuelView(
  data: Partial<DuelStoredGameData> | null | undefined,
  gameStatus?: string
): DuelSpectatorView {
  const safeData = data || {};
  const isShortMode = Boolean(safeData.isShortMode);
  const gameMode: '1v1 (500ml)' | '1v1 (0,33L)' = isShortMode ? '1v1 (0,33L)' : '1v1 (500ml)';
  const phase: DuelPhase = safeData.phase || 'waiting';
  const isFinished = phase === 'finished' || gameStatus === 'finished';

  const hostId = typeof safeData.hostId === 'string' ? safeData.hostId : '';
  const guestId = typeof safeData.guestId === 'string' && safeData.guestId ? safeData.guestId : null;
  const playerIds = [hostId, ...(guestId ? [guestId] : [])].filter(Boolean);

  const playersMeta = safeData.playersMeta && typeof safeData.playersMeta === 'object' ? safeData.playersMeta : {};
  const startWeights = safeData.startWeights && typeof safeData.startWeights === 'object' ? safeData.startWeights : {};
  const ruleSchnaepseMap = safeData.ruleSchnaepse && typeof safeData.ruleSchnaepse === 'object' ? safeData.ruleSchnaepse : {};
  const peekSchnaepseMap = safeData.peekSchnaepse && typeof safeData.peekSchnaepse === 'object' ? safeData.peekSchnaepse : {};
  const rawRounds = Array.isArray(safeData.rounds) ? safeData.rounds : [];
  const rawPendingFinalTargets =
    safeData.pendingFinalTargets && typeof safeData.pendingFinalTargets === 'object'
      ? safeData.pendingFinalTargets
      : {};
  const rawPendingRoundResults =
    safeData.pendingRoundResults && typeof safeData.pendingRoundResults === 'object'
      ? safeData.pendingRoundResults
      : {};

  const getPlayerName = (id: string | null | undefined): string => {
    if (!id) return 'Spieler';
    return playersMeta[id]?.username || 'Spieler';
  };

  const activeStoredRound =
    (phase === 'round_results' || phase === 'final_results') && rawRounds.length > 0
      ? rawRounds[rawRounds.length - 1]
      : null;

  const isActivePhase = phase === 'round_results' || phase === 'final_results';

  const rounds: DuelSpectatorRound[] = rawRounds.map((r, idx) => {
    const isCurrentActiveRound = isActivePhase && idx === rawRounds.length - 1;
    const byPlayer: Record<string, DuelSpectatorRoundPlayerEntry> = {};

    for (const pid of playerIds) {
      const committedWeight = typeof r.results?.[pid] === 'number' ? r.results[pid] : null;
      const pendingWeight =
        committedWeight === null && isCurrentActiveRound && typeof rawPendingRoundResults[pid] === 'number'
          ? rawPendingRoundResults[pid]
          : null;
      const weight = committedWeight !== null ? committedWeight : pendingWeight;
      const targetRaw = r.isFinal
        ? (typeof r.individualTargets?.[pid] === 'number'
            ? r.individualTargets[pid]
            : isCurrentActiveRound && typeof rawPendingFinalTargets[pid] === 'number'
              ? rawPendingFinalTargets[pid]
              : undefined)
        : r.targetWeight;
      const target = typeof targetRaw === 'number' && Number.isFinite(targetRaw) ? targetRaw : null;
      const diff = weight !== null && target !== null ? Math.abs(weight - target) : null;

      byPlayer[pid] = {
        weight,
        target,
        diff,
        rulePoints: Number(r.rulePointsByPlayer?.[pid] || 0),
        revealedByPeek: Boolean(r.revealedSelfByPlayer?.[pid]),
        isPending: committedWeight === null && pendingWeight !== null,
      };
    }

    return {
      roundNumber: r.roundNumber,
      targetWeight: r.targetWeight,
      individualTargets: r.individualTargets ? { ...r.individualTargets } : undefined,
      announcingPlayerId: r.announcingPlayerId,
      announcingPlayerName: getPlayerName(r.announcingPlayerId),
      isFinal: Boolean(r.isFinal),
      autoTargetReason: r.autoTargetReason,
      summary: r.summary,
      byPlayer,
    };
  });

  // Durchschnitt inkl. letzter Runde (individualTargets), analog calculateDuelAverageDistance
  const playerRows: DuelSpectatorPlayerSummary[] = playerIds.map((pid) => {
    const meta = playersMeta[pid];
    const dists: number[] = [];

    for (const r of rawRounds) {
      const w = r.results?.[pid];
      const t = r.isFinal ? r.individualTargets?.[pid] : r.targetWeight;
      if (typeof w === 'number' && Number.isFinite(w) && typeof t === 'number' && Number.isFinite(t)) {
        dists.push(Math.abs(w - t));
      }
    }

    const avg =
      dists.length > 0
        ? Number((dists.reduce((sum, d) => sum + d, 0) / dists.length).toFixed(2))
        : null;
    const ruleSchnaepse = Number(ruleSchnaepseMap[pid] || 0);
    const peekSchnaepse = Number(peekSchnaepseMap[pid] || 0);
    const totalSchnaepse = ruleSchnaepse + peekSchnaepse;
    const total = avg !== null ? Number((avg + totalSchnaepse).toFixed(2)) : null;

    return {
      id: pid,
      username: meta?.username || 'Spieler',
      avatar_url: meta?.avatar_url || null,
      avatar_frame: meta?.avatar_frame || null,
      level: typeof meta?.level === 'number' ? meta.level : 1,
      startWeight:
        typeof startWeights[pid] === 'number' && Number.isFinite(startWeights[pid])
          ? startWeights[pid]
          : null,
      avg,
      ruleSchnaepse,
      peekSchnaepse,
      totalSchnaepse,
      total,
      rank: 1,
      isWinner: false,
      completedRounds: dists.length,
    };
  });

  // Rangliste berechnen (nur sortieren/markieren, Reihenfolge für Anzeige Host/Guest getrennt oder rank-Feld setzen)
  const rankedRows = [...playerRows].sort((a, b) => {
    const totalA = a.total ?? Number.POSITIVE_INFINITY;
    const totalB = b.total ?? Number.POSITIVE_INFINITY;
    if (totalA !== totalB) return totalA - totalB;
    const avgA = a.avg ?? Number.POSITIVE_INFINITY;
    const avgB = b.avg ?? Number.POSITIVE_INFINITY;
    return avgA - avgB;
  });

  const rankById = new Map<string, { rank: number; isWinner: boolean }>();
  rankedRows.forEach((row, idx) => {
    let rank = idx + 1;
    if (idx > 0 && row.total === rankedRows[idx - 1].total && row.avg === rankedRows[idx - 1].avg) {
      rank = 1;
    }
    const isWinner = isFinished && row.total !== null && rank === 1;
    rankById.set(row.id, { rank, isWinner });
  });

  const players = playerRows.map((p) => {
    const info = rankById.get(p.id);
    return {
      ...p,
      rank: info ? info.rank : 1,
      isWinner: info ? info.isWinner : false,
    };
  });

  // Pending-Zielwerte (Finale: kombinierte pendingFinalTargets + activeStoredRound.individualTargets)
  const pendingFinalTargets: Record<string, number> = {};
  for (const pid of playerIds) {
    if (typeof rawPendingFinalTargets[pid] === 'number' && Number.isFinite(rawPendingFinalTargets[pid])) {
      pendingFinalTargets[pid] = rawPendingFinalTargets[pid];
    } else if (
      activeStoredRound?.isFinal &&
      typeof activeStoredRound.individualTargets?.[pid] === 'number' &&
      Number.isFinite(activeStoredRound.individualTargets[pid])
    ) {
      pendingFinalTargets[pid] = activeStoredRound.individualTargets[pid];
    }
  }

  const pendingRoundResults: Record<string, number> = {};
  for (const pid of playerIds) {
    if (typeof rawPendingRoundResults[pid] === 'number' && Number.isFinite(rawPendingRoundResults[pid])) {
      pendingRoundResults[pid] = rawPendingRoundResults[pid];
    }
  }

  const currentAnnouncerId = safeData.currentAnnouncerId || null;

  return {
    isShortMode,
    gameMode,
    phase,
    isFinished,
    hostId,
    guestId,
    players,
    currentAnnouncerId,
    currentAnnouncerName: currentAnnouncerId ? getPlayerName(currentAnnouncerId) : null,
    currentRoundNumber: activeStoredRound ? activeStoredRound.roundNumber : rawRounds.length + 1,
    pendingTargetWeight:
      activeStoredRound && !activeStoredRound.isFinal ? activeStoredRound.targetWeight : null,
    pendingFinalTargets,
    pendingRoundResults,
    rounds,
    finalTriggered: Boolean(safeData.finalTriggered),
    triggeringPlayerNames: Array.isArray(safeData.triggeringPlayerNames)
      ? safeData.triggeringPlayerNames
      : [],
    sharedScale: safeData.sharedScale
      ? {
          enabled: Boolean(safeData.sharedScale.enabled),
          operatorId: safeData.sharedScale.operatorId || null,
          opponentAccepted: Boolean(safeData.sharedScale.opponentAccepted),
          requestedAt: safeData.sharedScale.requestedAt || null,
          acceptedAt: safeData.sharedScale.acceptedAt || null,
        }
      : {
          enabled: false,
          operatorId: null,
          opponentAccepted: false,
        },
    lastEvent: safeData.lastEvent,
  };
}
