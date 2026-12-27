export type DuelPhase =
  | 'waiting'
  | 'start_weights'
  | 'round_target'
  | 'round_results'
  | 'final_targets'
  | 'final_results'
  | 'finished'
  | 'aborted';

export interface DuelPlayerProfile {
  id: string;
  username: string;
  avatar_url?: string | null;
  avatar_frame?: string | null;
  title?: string | null;
  name_bg_color?: string | null;
  name_glow?: string | null;
  level: number;
  xp?: number;
}

export interface DuelRoundSummaryData {
  furthestPlayers: string[];
  specialHits: { playerName: string; value: number }[];
  duplicates: { weight: number; playerNames: string[] }[];
  exactHits: string[];
  isFinal: boolean;
}

export interface DuelRoundStored {
  roundNumber: number;
  targetWeight: number;
  individualTargets?: Record<string, number>;
  results: Record<string, number>; // playerId -> grams (entered by opponent!)
  isFinal: boolean;
  announcingPlayerId: string;
  summary?: DuelRoundSummaryData;
  /** Map playerId -> true if this player paid 1 Schnaps to reveal their own weight for THIS round */
  revealedSelfByPlayer?: Record<string, boolean>;
  /** Rule schnäpse earned in this round (playerId -> count) */
  rulePointsByPlayer?: Record<string, number>;
  autoTargetReason?: string;
}

export interface DuelStoredGameData {
  isDuel: true;
  inviteCode: string;
  isShortMode: boolean; // true = 0,33L, false = 500ml
  phase: DuelPhase;
  hostId: string;
  guestId: string | null;
  playersMeta: Record<string, DuelPlayerProfile>;
  /** Start weights entered by each player FOR their opponent (key = target playerId) */
  startWeights: Record<string, number>;
  /** First announcer picked randomly when Player 2 joins */
  firstAnnouncerId: string | null;
  /** Alternating announcer index (0 = host, 1 = guest relative to announcerOrder) */
  announcerOrder: string[];
  currentAnnouncerId: string | null;
  rounds: DuelRoundStored[];
  /** Pending target inputs during final round (playerId -> own estimated empty weight) */
  pendingFinalTargets: Record<string, number>;
  /** Pending result weights during active round (key = target playerId, entered by opponent) */
  pendingRoundResults: Record<string, number>;
  /** Total rule-based schnäpse per player */
  ruleSchnaepse: Record<string, number>;
  /** Total peek/reveal schnäpse per player (1 per revealed round) */
  peekSchnaepse: Record<string, number>;
  /** Whether viewer revealed their own start weight? (Prompt: only current weight -> false) */
  finalTriggered: boolean;
  triggeringPlayerNames: string[];
  autoTargetPending: boolean;
  savedToResults: boolean;
  /** Optional per-player persistence tracking (inside existing game_data JSON) for safe retry without duplicates */
  savedResultPlayerIds?: string[];
  savedXpPlayerIds?: string[];
  savedAchievementPlayerIds?: string[];
  finishedAt?: string | null;
  saveClaimedAt?: string | null;
  lastSaveError?: string | null;
  abortedByUserId?: string | null;
  sharedScale?: DuelSharedScaleState;
  lastEvent?: {
    id: string;
    type: string;
    message: string;
    at: string;
  };
}

export interface DuelSharedScaleState {
  enabled: boolean;
  operatorId: string | null;
  opponentAccepted: boolean;
  requestedAt?: string | null;
  acceptedAt?: string | null;
}

export interface DuelRoundView {
  roundNumber: number;
  targetWeight: number;
  individualTargets?: Record<string, number>;
  isFinal: boolean;
  announcingPlayerId: string;
  /** Opponent's weight is visible; viewer's own weight is null (shown as ???) unless revealed or game finished */
  myWeight: number | null;
  myWeightHidden: boolean;
  myWeightRevealedByPeek: boolean;
  opponentWeight: number | null;
  myDistance: number | null;
  opponentDistance: number | null;
  myRulePoints: number;
  opponentRulePoints: number;
  summary?: DuelRoundSummaryData;
  autoTargetReason?: string;
}

export interface DuelPlayerSummary {
  userId: string;
  username: string;
  avg: number;
  ruleSchnaepse: number;
  peekSchnaepse: number;
  totalSchnaepse: number;
  total: number;
  rank: number;
  isWinner: boolean;
  xpEarned: number;
  xpBreakdown: Array<{ label: string; xp: number; icon?: string }>;
}

export interface DuelEarnedAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  earnedTogether?: boolean;
}

export interface DuelGameView {
  gameId: string;
  gameMode: '1v1 (500ml)' | '1v1 (0,33L)';
  status: 'in_progress' | 'finished';
  inviteCode: string;
  isShortMode: boolean;
  phase: DuelPhase;
  isHost: boolean;
  viewerId: string;
  opponentId: string | null;
  me: DuelPlayerProfile;
  opponent: DuelPlayerProfile | null;
  /** Start weights projected securely (viewer's own startWeight is ALWAYS null until finished!) */
  myStartWeight: number | null;
  myStartWeightSubmitted: boolean;
  opponentStartWeight: number | null;
  opponentStartWeightSubmitted: boolean;
  firstAnnouncerId: string | null;
  currentAnnouncerId: string | null;
  isMyTurnToAnnounce: boolean;
  currentRoundNumber: number;
  currentTargetWeight: number | null;
  myCurrentFinalTarget: number | null;
  opponentCurrentFinalTargetSubmitted: boolean;
  /** Has opponent entered MY reached weight for the current round? (never leaks the value!) */
  myWeightSubmittedThisRound: boolean;
  /** Have I entered my OPPONENT's reached weight for the current round? */
  opponentWeightSubmittedThisRound: boolean;
  opponentWeightPendingValue: number | null;
  /** Can viewer currently click "Akt. Gewicht zeigen (1 Schnaps)"? */
  canRevealCurrentWeight: boolean;
  revealRoundNumber: number | null;
  currentWeightAlreadyRevealed: boolean;
  rounds: DuelRoundView[];
  myRuleSchnaepse: number;
  myPeekSchnaepse: number;
  myTotalSchnaepse: number;
  opponentRuleSchnaepse: number;
  opponentPeekSchnaepse: number;
  opponentTotalSchnaepse: number;
  myLiveAvg: number | null;
  opponentLiveAvg: number | null;
  finalTriggered: boolean;
  triggeringPlayerNames: string[];
  resultsSummary: DuelPlayerSummary[] | null;
  myEarnedAchievements?: DuelEarnedAchievement[];
  sharedScale: DuelSharedScaleState;
  lastEvent?: {
    id: string;
    type: string;
    message: string;
    at: string;
  };
  updatedAt: string;
}

export interface OpenDuelLobby {
  gameId: string;
  hostUserId: string;
  hostProfile: DuelPlayerProfile;
  gameMode: '1v1 (500ml)' | '1v1 (0,33L)';
  isShortMode: boolean;
  inviteCode?: string; // only shown to host
  createdAt: string;
  isFriend: boolean;
}
