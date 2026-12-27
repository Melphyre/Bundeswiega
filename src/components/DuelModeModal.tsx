import React, { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { BRAND_COLOR, GAME_MODE_META } from '../constants';
import {
  createDuelLobby,
  fetchDuelLobbies,
  fetchDuelState,
  joinDuelLobby,
  sendDuelAction,
} from '../services/duelService';
import type { DuelGameView, OpenDuelLobby } from '../types/duel';
import { shouldIgnoreScaleDrop } from '../utils/weightPlausibility';
import { useScale } from '../scale/useScale';
import { getScaleUnsupportedReason, roundScaleGrams } from '../scale/cosoriConfig';
import { ScaleBar } from './ScaleBar';
import { ScaleSettingsToggle } from './ScaleSettingsToggle';
import { PlayerAvatar } from './PlayerAvatar';
import { PlayerNameTag } from './PlayerNameTag';
import { PlayerLevelBadge } from './PlayerLevelBadge';
import { useLiveSync, type LiveSyncRefreshReason } from '../hooks/useLiveSync';
import { LiveSyncStatusBadge } from './LiveSyncStatusBadge';

type ScaleController = ReturnType<typeof useScale>;

export interface DuelModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  supabaseUser: any;
  darkMode: boolean;
  scale: ScaleController;
  onOpenAuthModal?: () => void;
  onGameFinished?: () => void;
  autoResumeGameId?: string | null;
  onAutoResumeHandled?: () => void;
}

export const DuelModeModal: React.FC<DuelModeModalProps> = ({
  isOpen,
  onClose,
  supabaseUser,
  darkMode,
  scale,
  onOpenAuthModal,
  onGameFinished,
  autoResumeGameId,
  onAutoResumeHandled,
}) => {
  const [isShortMode, setIsShortMode] = useState(false); // false = 500ml, true = 0,33L
  const [myActiveGames, setMyActiveGames] = useState<DuelGameView[]>([]);
  const [openLobbies, setOpenLobbies] = useState<OpenDuelLobby[]>([]);
  const [activeGame, setActiveGame] = useState<DuelGameView | null>(null);
  const [loadingLobbies, setLoadingLobbies] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Eingabefelder
  const [weightInput, setWeightInput] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [confirmRevealOpen, setConfirmRevealOpen] = useState(false);
  const [confirmAbortOpen, setConfirmAbortOpen] = useState(false);

  // Echtzeit-Verbindungsstatus & Waagen-Stabilitätsfilter
  const [scaleTargetRole, setScaleTargetRole] = useState<'opponent' | 'self'>('opponent');
  const [pendingScaleConfirm, setPendingScaleConfirm] = useState<{
    targetPlayerId: string;
    targetName: string;
    isSelf: boolean;
    weight: number;
    phase: 'start_weights' | 'round_results' | 'final_results';
  } | null>(null);
  const roomChannelRef = useRef<any>(null);
  const lastActiveSigRef = useRef<string>('');
  const lastLobbySigRef = useRef<string>('');
  const manualFocusRef = useRef(false);
  const lastStableRef = useRef<{ weight: number; at: number } | null>(null);
  const lastConfirmedSigRef = useRef<string | null>(null);
  const finishedNotifiedRef = useRef<Set<string>>(new Set());

  const showToastInfo = (msg: string) => {
    setInfoMsg(msg);
    setTimeout(() => {
      setInfoMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadLobbies = useCallback(async () => {
    if (!supabaseUser?.id) return;
    setLoadingLobbies(true);
    try {
      const res = await fetchDuelLobbies();
      if (res.success) {
        setMyActiveGames(res.myActiveGames);
        setOpenLobbies(res.openFriendLobbies);
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setLoadingLobbies(false);
    }
  }, [supabaseUser?.id]);

  const refreshActiveGame = useCallback(async (gameId: string) => {
    const res = await fetchDuelState(gameId);
    if (res.success && res.game) {
      lastActiveSigRef.current = `${res.game.gameId}:${res.game.updatedAt || ''}:${res.game.status || ''}`;
      setActiveGame(res.game);
      if (res.game.phase === 'finished' && !finishedNotifiedRef.current.has(res.game.gameId)) {
        finishedNotifiedRef.current.add(res.game.gameId);
        onGameFinished?.();
      }
    }
  }, [onGameFinished]);

  const notifyRoomSync = useCallback(async (gameId: string) => {
    try {
      if (roomChannelRef.current) {
        await roomChannelRef.current.send({
          type: 'broadcast',
          event: 'duel_sync',
          payload: { gameId, at: Date.now() },
        });
      }
    } catch {
      // Realtime Broadcast ist optionaler Beschleuniger neben postgres_changes
    }
  }, []);

  // Optional: Direktes Öffnen eines über "Spiel fortsetzen" ausgewählten 1v1-Duells
  useEffect(() => {
    if (!isOpen || !supabaseUser?.id || !autoResumeGameId) return;
    void (async () => {
      await refreshActiveGame(autoResumeGameId);
      onAutoResumeHandled?.();
    })();
  }, [isOpen, supabaseUser?.id, autoResumeGameId, refreshActiveGame, onAutoResumeHandled]);

  // Lobbys initial laden beim Öffnen
  useEffect(() => {
    if (!isOpen || !supabaseUser?.id || activeGame) return;
    lastLobbySigRef.current = '';
    void loadLobbies();
  }, [isOpen, supabaseUser?.id, activeGame, loadLobbies]);

  const handleLobbySyncRefresh = useCallback(async (reason: LiveSyncRefreshReason) => {
    if (!supabaseUser?.id) return;
    if (reason === 'poll') {
      const { data: rows, error } = await supabase
        .from('active_games')
        .select('id, updated_at, status')
        .eq('status', 'in_progress');
      if (error || !Array.isArray(rows)) return;
      const sig = rows
        .map((r) => `${r.id}:${r.updated_at || ''}:${r.status || ''}`)
        .sort()
        .join('|');
      if (sig === lastLobbySigRef.current) return;
      lastLobbySigRef.current = sig;
    }
    await loadLobbies();
  }, [supabaseUser?.id, loadLobbies]);

  const { syncStatus: lobbySyncStatus } = useLiveSync({
    enabled: isOpen && Boolean(supabaseUser?.id) && !activeGame,
    channelKey: `duel_lobbies_${supabaseUser?.id || 'none'}`,
    pollIntervalMs: 4000,
    createChannel: (onStatus) => {
      if (!supabaseUser?.id) return null;
      return supabase
        .channel(`duel_lobbies_${supabaseUser.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'active_games' },
          () => {
            lastLobbySigRef.current = '';
            void loadLobbies();
          }
        )
        .subscribe(onStatus);
    },
    removeChannel: (ch) => {
      supabase.removeChannel(ch);
    },
    onRefresh: handleLobbySyncRefresh,
  });

  // Aktives Spiel: Realtime (postgres_changes + broadcast) + Polling-Notnetz + Reconnect-Refresh
  const activeGameId = activeGame?.gameId || '';
  const handleRoomSyncRefresh = useCallback(async (reason: LiveSyncRefreshReason) => {
    if (!activeGameId) return;
    if (reason === 'poll') {
      const { data: meta, error } = await supabase
        .from('active_games')
        .select('updated_at, status')
        .eq('id', activeGameId)
        .maybeSingle();
      if (error || !meta) return;
      const sig = `${activeGameId}:${meta.updated_at || ''}:${meta.status || ''}`;
      if (sig === lastActiveSigRef.current) return;
    }
    await refreshActiveGame(activeGameId);
  }, [activeGameId, refreshActiveGame]);

  const { syncStatus: roomSyncStatus } = useLiveSync({
    enabled: isOpen && Boolean(activeGameId) && Boolean(supabaseUser?.id),
    channelKey: `duel_room_${activeGameId || 'none'}`,
    pollIntervalMs: 4000,
    createChannel: (onStatus) => {
      if (!activeGameId) return null;
      const channel = supabase
        .channel(`duel_room_${activeGameId}`, {
          config: { broadcast: { self: false } },
        })
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'active_games',
            filter: `id=eq.${activeGameId}`,
          },
          () => {
            void refreshActiveGame(activeGameId);
          }
        )
        .on('broadcast', { event: 'duel_sync' }, () => {
          void refreshActiveGame(activeGameId);
        })
        .subscribe(onStatus);

      roomChannelRef.current = channel;
      return channel;
    },
    removeChannel: (ch) => {
      if (roomChannelRef.current === ch) {
        roomChannelRef.current = null;
      }
      supabase.removeChannel(ch);
    },
    onRefresh: handleRoomSyncRefresh,
  });

  useEffect(() => {
    if (!isOpen || !activeGameId || !supabaseUser?.id) return;
    const handleFocus = () => {
      void refreshActiveGame(activeGameId);
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [isOpen, activeGameId, supabaseUser?.id, refreshActiveGame]);

  // Bluetooth-Waage: übernimmt stabile Messwerte mit Bestätigung (Option B: eigenes Gewicht verdeckt)
  useEffect(() => {
    if (!isOpen || !activeGame || !activeGame.opponent || !scale.scaleEnabledInGame || !scale.liveWeight) return;
    const phase = activeGame.phase;
    if (phase !== 'start_weights' && phase !== 'round_results' && phase !== 'final_results') return;
    if (manualFocusRef.current) return;

    const isSharedOperator = Boolean(
      activeGame.sharedScale?.enabled &&
      activeGame.sharedScale.opponentAccepted &&
      activeGame.sharedScale.operatorId === activeGame.viewerId
    );
    const effectiveRole: 'opponent' | 'self' = isSharedOperator ? scaleTargetRole : 'opponent';
    const isSelf = effectiveRole === 'self';
    const targetPlayerId = isSelf ? activeGame.viewerId : activeGame.opponent.id;
    const targetName = isSelf ? activeGame.me.username : activeGame.opponent.username;

    const alreadySubmitted =
      phase === 'start_weights'
        ? (isSelf ? activeGame.myStartWeightSubmitted : activeGame.opponentStartWeightSubmitted)
        : (isSelf ? activeGame.myWeightSubmittedThisRound : activeGame.opponentWeightSubmittedThisRound);

    // Im Einzelgeräte-Modus nicht automatisch erneut fragen, wenn schon eingetragen
    if (alreadySubmitted && !isSharedOperator) return;

    // Negative Werte (Tara) und Werte unter Mindestgewicht ignorieren
    if (scale.liveWeight.grams < 0) return;
    const minW =
      phase === 'start_weights'
        ? (activeGame.isShortMode ? 330 : 500)
        : phase === 'final_results'
          ? 0
          : 10;
    const incoming = roundScaleGrams(scale.liveWeight.grams);
    if (!Number.isFinite(incoming) || incoming < minW || incoming > 2000) return;

    const now = Date.now();
    const prev = lastStableRef.current;
    if (!isSelf && prev && shouldIgnoreScaleDrop(prev.weight, incoming, now - prev.at)) {
      return;
    }

    if (scale.liveWeight.stable) {
      const sig = `${activeGame.gameId}:${phase}:${activeGame.currentRoundNumber}:${targetPlayerId}:${incoming}`;
      if (lastConfirmedSigRef.current === sig) return;
      lastStableRef.current = { weight: incoming, at: now };
      if (!isSelf) {
        setWeightInput(String(incoming));
      }
      setPendingScaleConfirm({
        targetPlayerId,
        targetName,
        isSelf,
        weight: incoming,
        phase,
      });
    }
  }, [isOpen, activeGame, scale.scaleEnabledInGame, scale.liveWeight, scaleTargetRole]);

  // Reset Eingaben bei Phasenwechsel
  useEffect(() => {
    setWeightInput('');
    setTargetInput('');
    setErrorMsg(null);
    setPendingScaleConfirm(null);
    lastStableRef.current = null;
    lastConfirmedSigRef.current = null;
    setScaleTargetRole('opponent');
  }, [activeGame?.phase, activeGame?.currentRoundNumber]);

  if (!isOpen) return null;

  const isLoggedIn = Boolean(supabaseUser?.id);

  const handleCreateLobby = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await createDuelLobby(isShortMode);
      if (res.success && res.game) {
        setActiveGame(res.game);
        showToastInfo('1v1-Lobby erstellt! Teile den Code oder warte auf einen Freund.');
      } else {
        setErrorMsg(res.error || 'Lobby konnte nicht erstellt werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinByFriend = async (gameId: string) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await joinDuelLobby({ gameId });
      if (res.success && res.game) {
        setActiveGame(res.game);
        setTimeout(() => notifyRoomSync(res.game!.gameId), 250);
      } else {
        setErrorMsg(res.error || 'Beitritt fehlgeschlagen.');
        loadLobbies();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      setErrorMsg('Bitte gib einen 4-stelligen Einladungscode ein.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await joinDuelLobby({ inviteCode: clean });
      if (res.success && res.game) {
        setCodeInput('');
        setActiveGame(res.game);
        setTimeout(() => notifyRoomSync(res.game!.gameId), 250);
      } else {
        setErrorMsg(res.error || 'Kein offenes Spiel mit diesem Code gefunden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToastInfo(`Code: ${code}`);
    }
  };

  const handleSubmitStartWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame) return;
    const val = roundScaleGrams(Number(weightInput.replace(',', '.')));
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg('Bitte gib ein gültiges Startgewicht ein.');
      return;
    }
    const isSharedOperator = Boolean(
      activeGame.sharedScale?.enabled &&
      activeGame.sharedScale.opponentAccepted &&
      activeGame.sharedScale.operatorId === activeGame.viewerId
    );
    const targetPlayerId =
      isSharedOperator && scaleTargetRole === 'self'
        ? activeGame.viewerId
        : activeGame.opponentId || undefined;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'submit_start_weight', {
        weight: val,
        targetPlayerId,
      });
      if (res.success && res.game) {
        setActiveGame(res.game);
        setWeightInput('');
        setPendingScaleConfirm(null);
        scale.resetStability();
        await notifyRoomSync(activeGame.gameId);
      } else {
        setErrorMsg(res.error || 'Startgewicht konnte nicht gespeichert werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitTargetWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame) return;
    const val = Math.round(Number(targetInput.replace(',', '.')));
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg('Ungültiges Zielgewicht – bitte wähle ein anderes Zielgewicht.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'submit_target_weight', {
        targetWeight: val,
      });
      if (res.success && res.game) {
        setActiveGame(res.game);
        setTargetInput('');
        await notifyRoomSync(activeGame.gameId);
      } else {
        // Strikte Vorgabe: nur neutrale Ablehnung ohne Bereichsgrenzen
        setErrorMsg(res.error || 'Ungültiges Zielgewicht – bitte wähle ein anderes Zielgewicht.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFinalTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame) return;
    const val = Math.round(Number(targetInput.replace(',', '.')));
    if (!Number.isFinite(val) || val < 0) {
      setErrorMsg('Bitte gib dein geschätztes Leergewicht ein.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'submit_final_target', {
        targetWeight: val,
      });
      if (res.success && res.game) {
        setActiveGame(res.game);
        setTargetInput('');
        await notifyRoomSync(activeGame.gameId);
      } else {
        setErrorMsg(res.error || 'Leergewicht konnte nicht gespeichert werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRoundWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame) return;
    const val = roundScaleGrams(Number(weightInput.replace(',', '.')));
    if (!Number.isFinite(val) || (activeGame.phase !== 'final_results' && val < 10)) {
      setErrorMsg(
        activeGame.phase === 'final_results'
          ? 'Bitte gib ein gültiges Endgewicht ein.'
          : 'Bitte gib ein gültiges Gewicht (mind. 10 g) ein.'
      );
      return;
    }
    const isSharedOperator = Boolean(
      activeGame.sharedScale?.enabled &&
      activeGame.sharedScale.opponentAccepted &&
      activeGame.sharedScale.operatorId === activeGame.viewerId
    );
    const targetPlayerId =
      isSharedOperator && scaleTargetRole === 'self'
        ? activeGame.viewerId
        : activeGame.opponentId || undefined;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'submit_round_weight', {
        weight: val,
        targetPlayerId,
      });
      if (res.success && res.game) {
        setActiveGame(res.game);
        setWeightInput('');
        setPendingScaleConfirm(null);
        scale.resetStability();
        await notifyRoomSync(activeGame.gameId);
      } else if (res.status === 409) {
        if (res.game) {
          setActiveGame(res.game);
          if (res.game.phase === 'finished' && !finishedNotifiedRef.current.has(res.game.gameId)) {
            finishedNotifiedRef.current.add(res.game.gameId);
            onGameFinished?.();
          }
          setWeightInput('');
          setPendingScaleConfirm(null);
          await notifyRoomSync(activeGame.gameId);
        } else {
          await refreshActiveGame(activeGame.gameId);
          setErrorMsg(res.error || 'Gleichzeitige Änderung erkannt – aktueller Stand wurde geladen.');
        }
      } else {
        setErrorMsg(res.error || 'Gewicht konnte nicht gespeichert werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPendingScale = async () => {
    if (!activeGame || !pendingScaleConfirm) return;
    const item = pendingScaleConfirm;
    const action = item.phase === 'start_weights' ? 'submit_start_weight' : 'submit_round_weight';
    lastConfirmedSigRef.current = `${activeGame.gameId}:${item.phase}:${activeGame.currentRoundNumber}:${item.targetPlayerId}:${item.weight}`;
    setPendingScaleConfirm(null);
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, action, {
        weight: item.weight,
        targetPlayerId: item.targetPlayerId,
      });
      if (res.success && res.game) {
        setActiveGame(res.game);
        if (res.game.phase === 'finished' && !finishedNotifiedRef.current.has(res.game.gameId)) {
          finishedNotifiedRef.current.add(res.game.gameId);
          onGameFinished?.();
        }
        setWeightInput('');
        scale.resetStability();
        showToastInfo(
          item.isSelf
            ? `Gewicht verdeckt für ${item.targetName} übernommen (???).`
            : `${item.weight} g für ${item.targetName} übernommen.`
        );
        await notifyRoomSync(activeGame.gameId);
      } else if (res.status === 409) {
        if (res.game) {
          setActiveGame(res.game);
          if (res.game.phase === 'finished' && !finishedNotifiedRef.current.has(res.game.gameId)) {
            finishedNotifiedRef.current.add(res.game.gameId);
            onGameFinished?.();
          }
          setWeightInput('');
          await notifyRoomSync(activeGame.gameId);
        } else {
          await refreshActiveGame(activeGame.gameId);
          setErrorMsg(res.error || 'Gleichzeitige Änderung erkannt – aktueller Stand wurde geladen.');
        }
      } else {
        setErrorMsg(res.error || 'Waagenwert konnte nicht gespeichert werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetSharedScaleMode = async (enabled: boolean) => {
    if (!activeGame) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'set_shared_scale_mode', { enabled });
      if (res.success && res.game) {
        setActiveGame(res.game);
        setScaleTargetRole('opponent');
        setPendingScaleConfirm(null);
        if (enabled && scale.isSupported) {
          scale.setScaleEnabledInGame(true);
        }
        await notifyRoomSync(activeGame.gameId);
      } else {
        setErrorMsg(res.error || 'Modus „Eine Waage“ konnte nicht geändert werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespondSharedScaleMode = async (accept: boolean) => {
    if (!activeGame) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'respond_shared_scale_mode', { accept });
      if (res.success && res.game) {
        setActiveGame(res.game);
        await notifyRoomSync(activeGame.gameId);
      } else {
        setErrorMsg(res.error || 'Antwort konnte nicht gespeichert werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReveal = async () => {
    if (!activeGame) return;
    setConfirmRevealOpen(false);
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await sendDuelAction(activeGame.gameId, 'reveal_my_weight');
      if (res.success && res.game) {
        setActiveGame(res.game);
        showToastInfo('Dein aktuelles Gewicht wurde für diese Runde aufgedeckt (+1 Schnaps).');
        await notifyRoomSync(activeGame.gameId);
      } else {
        setErrorMsg(res.error || 'Gewicht konnte nicht aufgedeckt werden.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAbort = async () => {
    if (!activeGame) return;
    setConfirmAbortOpen(false);
    setSubmitting(true);
    try {
      const gid = activeGame.gameId;
      await sendDuelAction(gid, 'abort');
      await notifyRoomSync(gid);
      setActiveGame(null);
      loadLobbies();
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = darkMode
    ? 'bg-slate-800/70 border-slate-700/80 text-white'
    : 'bg-gray-50 border-gray-200 text-gray-900';

  const renderBottleToggle = () => (
    <div className="flex items-center justify-between gap-3 p-3 rounded-2xl border bg-black/5 dark:bg-white/5 border-gray-500/15">
      <div className="flex items-center gap-2 text-xs font-bold">
        <span>Flaschengröße</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsShortMode(false)}
          className={`text-xs font-bold cursor-pointer transition-colors ${
            !isShortMode ? 'text-[#238183] font-black' : 'opacity-60 hover:opacity-100'
          }`}
        >
          500ml
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={isShortMode}
          aria-label="0,33L Modus umschalten"
          onClick={() => setIsShortMode((v) => !v)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
            isShortMode ? 'bg-[#238183]' : 'bg-gray-400/50'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              isShortMode ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
        <button
          type="button"
          onClick={() => setIsShortMode(true)}
          className={`text-xs font-bold cursor-pointer transition-colors ${
            isShortMode ? 'text-[#238183] font-black' : 'opacity-60 hover:opacity-100'
          }`}
        >
          0,33L
        </button>
      </div>
    </div>
  );

  const renderAvatarBlock = (prof: DuelGameView['me'], subtitle?: string) => (
    <div className="flex items-center gap-2 min-w-0">
      <PlayerAvatar
        url={prof.avatar_url || ''}
        name={prof.username}
        avatar_frame={prof.avatar_frame || undefined}
        className="w-9 h-9 rounded-full object-cover shrink-0"
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <PlayerNameTag
            name={prof.username}
            colorKey={prof.name_bg_color || undefined}
            glowKey={prof.name_glow || undefined}
            className="text-xs px-2 py-0.5 max-w-[130px] truncate"
          />
          <PlayerLevelBadge level={prof.level || 1} isGuest={false} size="xs" />
        </div>
        {subtitle && <div className="text-[10px] opacity-60 truncate mt-0.5">{subtitle}</div>}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-slate-950/65 backdrop-blur-[2px]"
        onClick={activeGame && activeGame.phase !== 'finished' && activeGame.phase !== 'aborted' ? undefined : onClose}
      />

      {/* Bestätigungsdialog: Eigenes Gewicht für 1 Schnaps zeigen */}
      {confirmRevealOpen && (
        <div className="fixed inset-0 z-[920] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`max-w-sm w-full rounded-2xl border p-5 shadow-2xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'}`}>
            <h4 className="font-black text-base flex items-center gap-2">
              <span>👁️</span>
              <span>Aktuelles Gewicht zeigen?</span>
            </h4>
            <p className="text-xs opacity-80 leading-relaxed">
              Dein aktuelles Gewicht{activeGame?.revealRoundNumber ? ` aus Runde ${activeGame.revealRoundNumber}` : ''} wird für diese Runde dauerhaft sichtbar. Dies kostet dich <strong>1 Schnaps (+1,00 auf deinen Durchschnitt)</strong>.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmRevealOpen(false)}
                className="flex-1 py-2.5 rounded-xl font-bold text-xs border border-gray-500/30 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmReveal}
                className="flex-1 py-2.5 rounded-xl font-black text-xs text-white bg-amber-500 hover:bg-amber-600 cursor-pointer shadow-md"
              >
                Ja, 1 Schnaps zahlen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bestätigungsdialog: Spiel abbrechen / verlassen */}
      {confirmAbortOpen && (
        <div className="fixed inset-0 z-[920] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`max-w-sm w-full rounded-2xl border p-5 shadow-2xl space-y-4 ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'}`}>
            <h4 className="font-black text-base text-rose-500">1v1-Duell beenden?</h4>
            <p className="text-xs opacity-80 leading-relaxed">
              Das laufende Duell wird für beide Spieler beendet und nicht in die Championswiegtabelle gewertet.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmAbortOpen(false)}
                className="flex-1 py-2.5 rounded-xl font-bold text-xs border border-gray-500/30 cursor-pointer"
              >
                Weiterspielen
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmAbort}
                className="flex-1 py-2.5 rounded-xl font-black text-xs text-white bg-rose-600 hover:bg-rose-500 cursor-pointer"
              >
                Beenden
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        className={`bw-modal-surface relative z-10 w-full max-w-2xl max-h-[93dvh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden ${
          darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-gray-500/15 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg text-white shrink-0 shadow" style={{ backgroundColor: BRAND_COLOR }}>
              {GAME_MODE_META.duel.emoji}
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-base uppercase tracking-wide flex items-center gap-2 truncate">
                <span>1 gegen 1</span>
                {activeGame && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/30">
                    {activeGame.isShortMode ? '0,33L' : '500ml'}
                  </span>
                )}
              </h2>
              {activeGame ? (
                <div className="text-[11px] opacity-80 flex items-center gap-1.5 flex-wrap">
                  <LiveSyncStatusBadge status={roomSyncStatus} darkMode={darkMode} />
                  <span>
                    {activeGame.phase === 'waiting'
                      ? 'Offene Lobby · Warte auf Gegner'
                      : activeGame.phase === 'finished'
                        ? 'Duell beendet'
                        : activeGame.phase === 'aborted'
                          ? 'Abgebrochen'
                          : `Runde ${activeGame.currentRoundNumber}`}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] opacity-60 truncate">
                  Blind-Duell auf zwei Geräten mit Live-Sync
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!activeGame && (
              <LiveSyncStatusBadge status={lobbySyncStatus} darkMode={darkMode} />
            )}
            {activeGame && activeGame.phase !== 'finished' && activeGame.phase !== 'aborted' && (
              <button
                type="button"
                onClick={() => setConfirmAbortOpen(true)}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-rose-500 border border-rose-500/30 hover:bg-rose-500/10 cursor-pointer"
              >
                Abbrechen
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (activeGame && (activeGame.phase === 'finished' || activeGame.phase === 'aborted')) {
                  setActiveGame(null);
                  onClose();
                } else if (activeGame) {
                  setActiveGame(null);
                } else {
                  onClose();
                }
              }}
              className="w-8 h-8 rounded-full border border-gray-500/25 flex items-center justify-center text-sm opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Schließen"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-bold flex items-center justify-between gap-2">
              <span>⚠️ {errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                ✕
              </button>
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-xs font-bold">
              ✅ {infoMsg}
            </div>
          )}

          {/* NICHT EINGELOGGT */}
          {!isLoggedIn && (
            <div className={`p-6 rounded-2xl border text-center space-y-4 ${cardBg}`}>
              <div className="text-4xl">{GAME_MODE_META.duel.emoji}</div>
              <h3 className="font-black text-base">Anmeldung erforderlich</h3>
              <p className="text-xs opacity-75 max-w-sm mx-auto leading-relaxed">
                Der <strong>1-gegen-1-Modus</strong> kann nur von eingeloggten Spielern gestartet und gespielt werden, damit beide Geräte live synchronisiert und Ergebnisse in der Rangliste gespeichert werden können.
              </p>
              {onOpenAuthModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal();
                  }}
                  className="px-5 py-3 rounded-xl text-white font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  Jetzt anmelden
                </button>
              )}
            </div>
          )}

          {/* LOBBY-ÜBERSICHT */}
          {isLoggedIn && !activeGame && (
            <div className="space-y-4">
              {/* Laufende eigene 1v1-Spiele fortsetzen */}
              {myActiveGames.length > 0 && (
                <div className="p-3.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
                  <div className="text-xs font-black uppercase tracking-wider text-amber-500">
                    Laufendes 1v1 fortsetzen
                  </div>
                  {myActiveGames.map((g) => (
                    <div
                      key={g.gameId}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        darkMode ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="text-xs">
                        <div className="font-black">
                          {g.opponent ? `vs. ${g.opponent.username}` : `Wartende Lobby (Code: ${g.inviteCode})`}
                        </div>
                        <div className="opacity-60 text-[11px]">
                          {g.gameMode} · {g.phase === 'waiting' ? 'Wartet auf Gegner' : `Runde ${g.currentRoundNumber}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveGame(g)}
                        className="px-3.5 py-2 rounded-xl text-white text-xs font-black cursor-pointer"
                        style={{ backgroundColor: BRAND_COLOR }}
                      >
                        Öffnen
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Neues Spiel erstellen */}
              <div className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
                <h3 className="font-black text-sm uppercase tracking-wide flex items-center gap-2">
                  <span>{GAME_MODE_META.duel.emoji}</span>
                  <span>Neues 1v1-Duell starten</span>
                </h3>
                {renderBottleToggle()}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCreateLobby}
                  className="w-full py-3.5 rounded-xl text-white font-black text-sm uppercase tracking-wider shadow-lg active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  {submitting ? 'Erstelle Lobby …' : `1v1-Lobby eröffnen (${isShortMode ? '0,33L' : '500ml'})`}
                </button>
              </div>

              {/* Per 4-stelligem Code beitreten */}
              <form onSubmit={handleJoinByCode} className={`p-4 rounded-2xl border space-y-2.5 ${cardBg}`}>
                <label htmlFor="duel-invite-code" className="font-black text-xs uppercase tracking-wider block opacity-80">
                  Mit 4-stelligem Einladungscode beitreten
                </label>
                <div className="flex gap-2">
                  <input
                    id="duel-invite-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="z. B. 4821"
                    className={`flex-1 px-4 py-2.5 rounded-xl border text-center text-lg font-black tracking-[0.35em] focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                      darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={submitting || codeInput.length !== 4}
                    className="px-5 py-2.5 rounded-xl text-white font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-40"
                    style={{ backgroundColor: BRAND_COLOR }}
                  >
                    Beitreten
                  </button>
                </div>
              </form>

              {/* Offene Spiele von Freunden */}
              <div className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-xs uppercase tracking-wider opacity-80">
                    Offene 1v1-Spiele deiner Freunde ({openLobbies.length})
                  </h4>
                  <button
                    type="button"
                    onClick={loadLobbies}
                    className="text-[11px] font-bold text-teal-400 hover:underline cursor-pointer"
                  >
                    Aktualisieren
                  </button>
                </div>

                {loadingLobbies ? (
                  <div className="py-5 text-center text-xs opacity-60">
                    <i className="fas fa-spinner fa-spin mr-1.5" />
                    Suche offene Lobbys …
                  </div>
                ) : openLobbies.length === 0 ? (
                  <div className="py-5 text-center text-xs opacity-60">
                    Aktuell hat kein Freund eine offene 1v1-Lobby gestartet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {openLobbies.map((lobby) => (
                      <div
                        key={lobby.gameId}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          darkMode ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-gray-200'
                        }`}
                      >
                        {renderAvatarBlock(lobby.hostProfile, `${lobby.gameMode} · wartet`)}
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleJoinByFriend(lobby.gameId)}
                          className="px-4 py-2 rounded-xl text-white text-xs font-black uppercase cursor-pointer shrink-0 shadow"
                          style={{ backgroundColor: BRAND_COLOR }}
                        >
                          Beitreten
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WARTERAUM */}
          {isLoggedIn && activeGame && activeGame.phase === 'waiting' && (
            <div className={`p-6 rounded-2xl border text-center space-y-5 ${cardBg}`}>
              <div className="flex flex-col items-center gap-2">
                <span className="text-4xl animate-pulse">{GAME_MODE_META.duel.emoji}</span>
                <h3 className="font-black text-lg">Warte auf zweiten Spieler …</h3>
                <p className="text-xs opacity-70 max-w-sm">
                  Freunde sehen dein offenes Spiel direkt in ihrer 1v1-Übersicht. Alle anderen eingeloggten Spieler können über diesen 4-stelligen Code beitreten:
                </p>
              </div>

              <div className="inline-flex flex-col items-center gap-2 px-6 py-4 rounded-2xl bg-black/20 border-2 border-dashed border-teal-500/60">
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">
                  Einladungscode
                </span>
                <span className="text-4xl font-black tracking-[0.28em] text-teal-400 tabular-nums pl-2">
                  {activeGame.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(activeGame.inviteCode)}
                  className="text-xs font-bold text-teal-400 hover:underline cursor-pointer"
                >
                  {copiedCode ? '✓ Kopiert!' : 'Code kopieren'}
                </button>
              </div>

              <div className="text-[11px] opacity-60">
                Das Spiel startet automatisch, sobald der zweite Spieler beitritt.
              </div>
            </div>
          )}

          {/* ABGEBROCHEN */}
          {isLoggedIn && activeGame && activeGame.phase === 'aborted' && (
            <div className={`p-6 rounded-2xl border text-center space-y-4 ${cardBg}`}>
              <div className="text-3xl">🛑</div>
              <h3 className="font-black text-base">Duell beendet</h3>
              <p className="text-xs opacity-75">
                {activeGame.lastEvent?.message || 'Das 1v1-Duell wurde abgebrochen.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveGame(null);
                  loadLobbies();
                }}
                className="px-5 py-2.5 rounded-xl text-white font-black text-xs uppercase cursor-pointer"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Zurück zur Lobby
              </button>
            </div>
          )}

          {/* AKTIVES SPIEL */}
          {isLoggedIn &&
            activeGame &&
            activeGame.phase !== 'waiting' &&
            activeGame.phase !== 'aborted' &&
            activeGame.phase !== 'finished' && (
              <div className="space-y-4">
                {/* Bluetooth-Waage + Modus „Eine Waage“ */}
                {activeGame.opponent && (() => {
                  const ss = activeGame.sharedScale;
                  const isSharedActive = Boolean(ss?.enabled && ss.opponentAccepted);
                  const isSharedOperator = isSharedActive && ss.operatorId === activeGame.viewerId;
                  const isSharedPendingForMe = Boolean(ss?.enabled && !ss.opponentAccepted && ss.operatorId && ss.operatorId !== activeGame.viewerId);
                  const isSharedPendingByMe = Boolean(ss?.enabled && !ss.opponentAccepted && ss.operatorId === activeGame.viewerId);
                  const isSelfTarget = isSharedOperator && scaleTargetRole === 'self';
                  const unsupportedReason = getScaleUnsupportedReason();

                  return (
                    <div className="space-y-2.5">
                      {/* Anfrage für „Eine Waage“ beim Gegner */}
                      {isSharedPendingForMe && (
                        <div className="p-3.5 rounded-2xl border border-amber-500/50 bg-amber-500/10 space-y-2.5">
                          <div className="text-xs font-black text-amber-400">
                            ⚖️ {activeGame.opponent.username} möchte den Modus „Eine Waage“ nutzen
                          </div>
                          <p className="text-[11px] opacity-85">
                            Dabei bedient <strong>{activeGame.opponent.username}</strong> eine gemeinsame Waage für beide Gefäße. Bitte deckt das Waagen-Display physisch ab (z. B. Post-it/Zettel) und sprecht euch ab. Dein eigenes Gewicht bleibt in der App weiterhin als <strong>???</strong> verdeckt.
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleRespondSharedScaleMode(true)}
                              className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              Zustimmen
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleRespondSharedScaleMode(false)}
                              className="flex-1 py-2 rounded-xl border border-gray-500/40 text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              Ablehnen
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Status beim anfragenden Spieler */}
                      {isSharedPendingByMe && (
                        <div className="p-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-amber-400">
                            ⏳ Warte auf Zustimmung von {activeGame.opponent.username} für „Eine Waage“ …
                          </span>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleSetSharedScaleMode(false)}
                            className="px-2.5 py-1 rounded-lg border border-gray-500/30 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                          >
                            Abbrechen
                          </button>
                        </div>
                      )}

                      {/* Waagen-Schalter im 1v1 + Hinweis */}
                      <div className="space-y-1.5">
                        <ScaleSettingsToggle
                          isSupported={scale.isSupported}
                          enabled={scale.scaleEnabledInGame}
                          onChange={scale.setScaleEnabledInGame}
                          darkMode={darkMode}
                        />
                        {unsupportedReason ? (
                          <div className="px-3 py-1.5 rounded-xl bg-black/10 border border-gray-500/20 text-[11px] opacity-80">
                            ℹ️ {unsupportedReason}
                          </div>
                        ) : (
                          <div className="px-3 text-[10px] opacity-65">
                            Nur Chrome/Edge (Android, PC, Mac) per HTTPS. Auf dem iPhone nicht möglich (Fallback manuell). Die Waage erlaubt nur eine Verbindung – andere Apps (z. B. nRF Connect) vorher trennen.
                          </div>
                        )}
                      </div>

                      {/* Umschalter „Eine Waage“ */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl border border-gray-500/20 bg-black/10 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold">
                            ⚖️ Modus „Eine Waage“:{' '}
                            <span className={isSharedActive ? 'text-emerald-400' : 'opacity-65'}>
                              {isSharedActive
                                ? `Aktiv (Bediener: ${isSharedOperator ? 'Du' : activeGame.opponent.username})`
                                : 'Aus'}
                            </span>
                          </div>
                          {isSharedActive && (
                            <div className="text-[10px] opacity-70">
                              Option B: Waagen-Display physisch abdecken (Post-it/Zettel). Ein erneutes Senden vor dem Aufdecken überschreibt den Wert.
                            </div>
                          )}
                        </div>
                        {!isSharedActive && !isSharedPendingByMe && !isSharedPendingForMe && scale.isSupported && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleSetSharedScaleMode(true)}
                            className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black text-[11px] cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            Anfragen
                          </button>
                        )}
                        {isSharedActive && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleSetSharedScaleMode(false)}
                            className="px-3 py-1.5 rounded-xl border border-gray-500/30 font-bold text-[11px] cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            Beenden
                          </button>
                        )}
                      </div>

                      {/* Spieler-Auswahl für den Bediener im Modus „Eine Waage“ */}
                      {isSharedOperator &&
                        (activeGame.phase === 'start_weights' ||
                          activeGame.phase === 'round_results' ||
                          activeGame.phase === 'final_results') && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setScaleTargetRole('opponent');
                                setPendingScaleConfirm(null);
                                scale.resetStability();
                              }}
                              className={`p-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer ${
                                scaleTargetRole === 'opponent'
                                  ? 'border-teal-400 bg-teal-500/20 text-teal-300'
                                  : 'border-gray-500/25 opacity-75 hover:opacity-100'
                              }`}
                            >
                              🎯 {activeGame.opponent.username}
                              {(activeGame.phase === 'start_weights'
                                ? activeGame.opponentStartWeightSubmitted
                                : activeGame.opponentWeightSubmittedThisRound) && (
                                <span className="ml-1 text-emerald-400">✓</span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setScaleTargetRole('self');
                                setPendingScaleConfirm(null);
                                setWeightInput('');
                                scale.resetStability();
                              }}
                              className={`p-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer ${
                                scaleTargetRole === 'self'
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-gray-500/25 opacity-75 hover:opacity-100'
                              }`}
                            >
                              🙈 {activeGame.me.username} (verdeckt)
                              {(activeGame.phase === 'start_weights'
                                ? activeGame.myStartWeightSubmitted
                                : activeGame.myWeightSubmittedThisRound) && (
                                <span className="ml-1 text-emerald-400">✓</span>
                              )}
                            </button>
                          </div>
                        )}

                      {/* Live-Waagenleiste (Blind-Modus für eigenes Gefäß, Debug nur für Admins) */}
                      <ScaleBar
                        scale={scale}
                        targetLabel={
                          activeGame.phase === 'start_weights'
                            ? `Startgewicht ${isSelfTarget ? `${activeGame.me.username} (verdeckt)` : activeGame.opponent.username}`
                            : activeGame.phase === 'round_results' || activeGame.phase === 'final_results'
                              ? `${isSelfTarget ? `${activeGame.me.username} (verdeckt)` : activeGame.opponent.username}`
                              : undefined
                        }
                        compact
                        allowDebug
                        hideWeightValue={isSelfTarget}
                        darkMode={darkMode}
                        onApplyOverride={() => {
                          if (!scale.liveWeight || scale.liveWeight.grams < 0) return;
                          const minW =
                            activeGame.phase === 'start_weights'
                              ? (activeGame.isShortMode ? 330 : 500)
                              : activeGame.phase === 'final_results'
                                ? 0
                                : 10;
                          const rounded = roundScaleGrams(scale.liveWeight.grams);
                          if (rounded < minW || rounded > 2000) return;
                          const phase = activeGame.phase;
                          if (phase !== 'start_weights' && phase !== 'round_results' && phase !== 'final_results') return;
                          lastStableRef.current = { weight: rounded, at: Date.now() };
                          if (!isSelfTarget) {
                            setWeightInput(String(rounded));
                          }
                          setPendingScaleConfirm({
                            targetPlayerId: isSelfTarget ? activeGame.viewerId : activeGame.opponent!.id,
                            targetName: isSelfTarget ? activeGame.me.username : activeGame.opponent!.username,
                            isSelf: isSelfTarget,
                            weight: rounded,
                            phase,
                          });
                        }}
                      />

                      {/* Bestätigungs-Banner vor dem Absenden des Waagenwerts */}
                      {pendingScaleConfirm && (
                        <div className="p-3.5 rounded-2xl border border-emerald-500/50 bg-emerald-500/10 space-y-2.5">
                          <div className="text-sm font-black text-emerald-300">
                            {pendingScaleConfirm.isSelf
                              ? `Stabiles Gewicht erkannt – für ${pendingScaleConfirm.targetName} übernehmen?`
                              : `${pendingScaleConfirm.weight} g für ${pendingScaleConfirm.targetName} übernehmen?`}
                          </div>
                          {pendingScaleConfirm.isSelf && (
                            <div className="text-[11px] opacity-80">
                              Der Wert bleibt für dich verdeckt (???). Waagen-Display bitte abgedeckt lassen.
                            </div>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={handleConfirmPendingScale}
                              className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              Übernehmen
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => {
                                setPendingScaleConfirm(null);
                                scale.resetStability();
                              }}
                              className="flex-1 py-2 rounded-xl border border-gray-500/40 text-xs font-black cursor-pointer"
                            >
                              Abbrechen
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Letztes Live-Ereignis */}
                {activeGame.lastEvent?.message && (
                  <div className="px-3.5 py-2 rounded-xl bg-teal-500/10 border border-teal-500/25 text-xs font-semibold text-teal-400">
                    {activeGame.lastEvent.message}
                  </div>
                )}

                {/* AKTIONS-BEREICH JE NACH PHASE */}
                {activeGame.phase === 'start_weights' && activeGame.opponent && (
                  <div className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
                    <div className="text-xs font-black uppercase tracking-wider text-amber-500">
                      Phase 1: Startgewichte (jeweils für den Gegner)
                    </div>
                    {(!activeGame.opponentStartWeightSubmitted ||
                      (activeGame.sharedScale?.enabled &&
                        activeGame.sharedScale.opponentAccepted &&
                        activeGame.sharedScale.operatorId === activeGame.viewerId)) ? (
                      <form onSubmit={handleSubmitStartWeight} className="space-y-2.5">
                        <p className="text-xs opacity-80">
                          {activeGame.sharedScale?.enabled &&
                          activeGame.sharedScale.opponentAccepted &&
                          activeGame.sharedScale.operatorId === activeGame.viewerId &&
                          scaleTargetRole === 'self' ? (
                            <>Wiege verdeckt dein eigenes Gefäß (<strong>{activeGame.me.username}</strong>) über die Waage oder tippe im Notfall manuell (mind. {activeGame.isShortMode ? '330' : '500'} g):</>
                          ) : (
                            <>Wiege die volle Flasche/Dose von <strong>{activeGame.opponent.username}</strong> und trage das Startgewicht ein (mind. {activeGame.isShortMode ? '330' : '500'} g):</>
                          )}
                        </p>
                        <div className="flex gap-2">
                          <input
                            type={
                              activeGame.sharedScale?.enabled &&
                              activeGame.sharedScale.opponentAccepted &&
                              activeGame.sharedScale.operatorId === activeGame.viewerId &&
                              scaleTargetRole === 'self'
                                ? 'password'
                                : 'number'
                            }
                            inputMode="numeric"
                            value={weightInput}
                            onFocus={() => { manualFocusRef.current = true; }}
                            onBlur={() => { manualFocusRef.current = false; }}
                            onChange={(e) => setWeightInput(e.target.value)}
                            placeholder={
                              activeGame.sharedScale?.enabled &&
                              activeGame.sharedScale.opponentAccepted &&
                              activeGame.sharedScale.operatorId === activeGame.viewerId &&
                              scaleTargetRole === 'self'
                                ? 'Verdeckte Eingabe'
                                : (activeGame.isShortMode ? 'z. B. 355' : 'z. B. 520')
                            }
                            className={`flex-1 px-4 py-2.5 rounded-xl border text-base font-black tabular-nums ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={submitting || !weightInput}
                            className="px-5 py-2.5 rounded-xl text-white font-black text-xs uppercase cursor-pointer disabled:opacity-40"
                            style={{ backgroundColor: BRAND_COLOR }}
                          >
                            Speichern
                          </button>
                        </div>
                        {activeGame.opponentStartWeightSubmitted && (
                          <div className="text-[11px] text-emerald-400">
                            ✓ Bereits gespeichert ({activeGame.opponentStartWeight} g für {activeGame.opponent.username}). Erneutes Senden überschreibt vor Rundenstart.
                          </div>
                        )}
                      </form>
                    ) : (
                      <div className="text-xs font-bold text-emerald-400">
                        ✓ Du hast das Startgewicht von {activeGame.opponent.username} ({activeGame.opponentStartWeight} g) eingetragen.
                      </div>
                    )}
                    <div className="text-[11px] opacity-70">
                      {activeGame.myStartWeightSubmitted
                        ? `✓ Dein Startgewicht ist eingetragen (verdeckt: ???).`
                        : `⏳ Warte auf dein Startgewicht …`}
                    </div>
                  </div>
                )}

                {activeGame.phase === 'round_target' && activeGame.opponent && (
                  <div className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
                    <div className="text-xs font-black uppercase tracking-wider text-teal-400">
                      Runde {activeGame.currentRoundNumber}: Zielgewicht ansagen
                    </div>
                    {activeGame.isMyTurnToAnnounce ? (
                      <form onSubmit={handleSubmitTargetWeight} className="space-y-2.5">
                        <p className="text-xs opacity-80">
                          Du bist dran! Sage das nächste Zielgewicht in Gramm an. Die Bereichsregeln gelten unsichtbar im Hintergrund.
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={targetInput}
                            onChange={(e) => setTargetInput(e.target.value)}
                            placeholder="Zielgewicht in g"
                            className={`flex-1 px-4 py-2.5 rounded-xl border text-base font-black tabular-nums ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={submitting || !targetInput}
                            className="px-5 py-2.5 rounded-xl text-white font-black text-xs uppercase cursor-pointer disabled:opacity-40"
                            style={{ backgroundColor: BRAND_COLOR }}
                          >
                            Ansagen
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="py-2 text-xs font-semibold opacity-80">
                        <i className="fas fa-spinner fa-spin mr-1.5 text-teal-400" />
                        Warte darauf, dass <strong>{activeGame.opponent.username}</strong> das Zielgewicht ansagt …
                      </div>
                    )}
                  </div>
                )}

                {activeGame.phase === 'final_targets' && activeGame.opponent && (
                  <div className={`p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 space-y-3`}>
                    <div className="text-xs font-black uppercase tracking-wider text-amber-500">
                      🏁 Letzte Runde! Eigenes Leergewicht schätzen
                    </div>
                    {activeGame.myCurrentFinalTarget === null ? (
                      <form onSubmit={handleSubmitFinalTarget} className="space-y-2.5">
                        <p className="text-xs opacity-85">
                          Schätze jetzt das Leergewicht deiner eigenen Flasche/Dose in Gramm:
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={targetInput}
                            onChange={(e) => setTargetInput(e.target.value)}
                            placeholder="z. B. 20"
                            className={`flex-1 px-4 py-2.5 rounded-xl border text-base font-black tabular-nums ${
                              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={submitting || targetInput === ''}
                            className="px-5 py-2.5 rounded-xl text-white font-black text-xs uppercase bg-amber-500 hover:bg-amber-600 cursor-pointer disabled:opacity-40"
                          >
                            Bestätigen
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="text-xs font-bold text-emerald-400">
                        ✓ Dein geschätztes Leergewicht: {activeGame.myCurrentFinalTarget} g
                      </div>
                    )}
                    <div className="text-[11px] opacity-75">
                      {activeGame.opponentCurrentFinalTargetSubmitted
                        ? `✓ ${activeGame.opponent.username} hat geschätzt.`
                        : `⏳ Warte auf Schätzung von ${activeGame.opponent.username} …`}
                    </div>
                  </div>
                )}

                {(activeGame.phase === 'round_results' || activeGame.phase === 'final_results') &&
                  activeGame.opponent && (
                    <div className={`p-4 rounded-2xl border space-y-3 ${cardBg}`}>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-xs font-black uppercase tracking-wider text-teal-400">
                          {activeGame.phase === 'final_results'
                            ? '🏁 Letzte Runde: Gewichte eintragen'
                            : `Runde ${activeGame.currentRoundNumber}: Gewichte eintragen`}
                        </div>
                        {activeGame.phase !== 'final_results' && activeGame.currentTargetWeight !== null && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40 text-xs font-black tabular-nums">
                            Ziel: {activeGame.currentTargetWeight} g
                          </span>
                        )}
                      </div>

                      {(!activeGame.opponentWeightSubmittedThisRound ||
                        (activeGame.sharedScale?.enabled &&
                          activeGame.sharedScale.opponentAccepted &&
                          activeGame.sharedScale.operatorId === activeGame.viewerId)) ? (
                        <form onSubmit={handleSubmitRoundWeight} className="space-y-2.5">
                          <p className="text-xs opacity-80">
                            {activeGame.sharedScale?.enabled &&
                            activeGame.sharedScale.opponentAccepted &&
                            activeGame.sharedScale.operatorId === activeGame.viewerId &&
                            scaleTargetRole === 'self' ? (
                              <>Erreichtes Gewicht für <strong>{activeGame.me.username}</strong> (verdeckt über Waage oder manuell als Fallback):</>
                            ) : (
                              <>Trage das erreichte Gewicht von <strong>{activeGame.opponent.username}</strong> ein (per Hand oder Bluetooth-Waage):</>
                            )}
                          </p>
                          <div className="flex gap-2">
                            <input
                              type={
                                activeGame.sharedScale?.enabled &&
                                activeGame.sharedScale.opponentAccepted &&
                                activeGame.sharedScale.operatorId === activeGame.viewerId &&
                                scaleTargetRole === 'self'
                                  ? 'password'
                                  : 'number'
                              }
                              inputMode="numeric"
                              value={weightInput}
                              onFocus={() => { manualFocusRef.current = true; }}
                              onBlur={() => { manualFocusRef.current = false; }}
                              onChange={(e) => setWeightInput(e.target.value)}
                              placeholder={
                                activeGame.sharedScale?.enabled &&
                                activeGame.sharedScale.opponentAccepted &&
                                activeGame.sharedScale.operatorId === activeGame.viewerId &&
                                scaleTargetRole === 'self'
                                  ? 'Verdeckte Eingabe'
                                  : 'Gewicht in g'
                              }
                              className={`flex-1 px-4 py-2.5 rounded-xl border text-base font-black tabular-nums ${
                                darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                              }`}
                            />
                            <button
                              type="submit"
                              disabled={submitting || !weightInput}
                              className="px-5 py-2.5 rounded-xl text-white font-black text-xs uppercase cursor-pointer disabled:opacity-40"
                              style={{ backgroundColor: BRAND_COLOR }}
                            >
                              Eintragen
                            </button>
                          </div>
                          {activeGame.opponentWeightSubmittedThisRound && (
                            <div className="text-[11px] text-emerald-400">
                              ✓ Bereits eingetragen ({activeGame.opponentWeightPendingValue} g für {activeGame.opponent.username}). Erneutes Senden vor dem Aufdecken überschreibt.
                            </div>
                          )}
                        </form>
                      ) : (
                        <div className="text-xs font-bold text-emerald-400">
                          ✓ Gewicht von {activeGame.opponent.username} eingetragen: {activeGame.opponentWeightPendingValue} g
                        </div>
                      )}

                      <div className="text-[11px] opacity-70">
                        {activeGame.myWeightSubmittedThisRound
                          ? `✓ Dein Gewicht wurde eingetragen (verdeckt: ???).`
                          : `⏳ Warte auf dein Gewicht …`}
                      </div>
                    </div>
                  )}

                {/* SPIELTABELLE: Eigene Spalte (???) vs. Gegner-Spalte (sichtbar) */}
                {activeGame.opponent && (
                  <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
                    <div className="grid grid-cols-3 border-b border-gray-500/15 text-xs font-black">
                      <div className="p-2.5 opacity-60 uppercase tracking-wider flex items-center">
                        Runde
                      </div>
                      <div className="p-2.5 border-l border-gray-500/15 bg-black/10 space-y-1.5">
                        <div className="truncate">{activeGame.me.username} (Du)</div>
                        <button
                          type="button"
                          disabled={!activeGame.canRevealCurrentWeight || submitting}
                          onClick={() => setConfirmRevealOpen(true)}
                          className={`w-full py-1.5 px-2 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                            activeGame.canRevealCurrentWeight
                              ? 'bg-amber-500 hover:bg-amber-600 text-white shadow'
                              : 'bg-gray-500/20 text-gray-400 cursor-not-allowed opacity-70'
                          }`}
                          title="Nur dein aktuelles Gewicht aufdecken (kostet 1 Schnaps)"
                        >
                          {activeGame.currentWeightAlreadyRevealed
                            ? '✓ Akt. gezeigt'
                            : '👁️ Akt. Gewicht (1 Schnaps)'}
                        </button>
                      </div>
                      <div className="p-2.5 border-l border-gray-500/15 space-y-1">
                        <div className="truncate text-teal-400">{activeGame.opponent.username}</div>
                        <div className="text-[10px] opacity-70 font-bold">
                          Ø {activeGame.opponentLiveAvg !== null ? `${activeGame.opponentLiveAvg.toFixed(2)}g` : '—'}
                        </div>
                      </div>
                    </div>

                    {/* Startgewicht-Zeile */}
                    <div className="grid grid-cols-3 text-xs border-b border-gray-500/10">
                      <div className="p-2.5 opacity-65 font-bold">Start</div>
                      <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums text-amber-400">
                        {activeGame.myStartWeightSubmitted ? '???' : '—'}
                      </div>
                      <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                        {activeGame.opponentStartWeight !== null ? `${activeGame.opponentStartWeight}g` : '—'}
                      </div>
                    </div>

                    {/* Runden-Zeilen */}
                    {activeGame.rounds.map((r) => (
                      <div key={r.roundNumber} className="grid grid-cols-3 text-xs border-b border-gray-500/10">
                        <div className="p-2.5">
                          <div className="font-bold">{r.isFinal ? '🏁 Finale' : `R${r.roundNumber}`}</div>
                          <div className="text-[10px] opacity-60 tabular-nums">
                            {r.isFinal
                              ? (activeGame.myCurrentFinalTarget !== null ? `Ziel: ${activeGame.myCurrentFinalTarget}g` : 'Schätzung')
                              : `Ziel: ${r.targetWeight}g`}
                          </div>
                        </div>
                        <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                          {r.myWeight !== null ? (
                            <span className="text-emerald-400">
                              {r.myWeight}g
                              {r.myWeightRevealedByPeek && (
                                <span className="ml-1 text-[9px] text-amber-400">👁️</span>
                              )}
                            </span>
                          ) : r.myWeightHidden ? (
                            <span className="text-amber-400">???</span>
                          ) : (
                            <span className="opacity-40">—</span>
                          )}
                          {r.myDistance !== null && (
                            <div className="text-[10px] opacity-60 font-semibold">Δ {r.myDistance}g</div>
                          )}
                        </div>
                        <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                          {r.opponentWeight !== null ? (
                            <span>{r.opponentWeight}g</span>
                          ) : (
                            <span className="opacity-40">—</span>
                          )}
                          {r.opponentDistance !== null && (
                            <div className="text-[10px] opacity-60 font-semibold">Δ {r.opponentDistance}g</div>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Schnaps-Summenzeile */}
                    <div className="grid grid-cols-3 text-xs font-black bg-black/10">
                      <div className="p-2.5 opacity-75">Schnäpse</div>
                      <div className="p-2.5 border-l border-gray-500/15">
                        {activeGame.myTotalSchnaepse}
                        {activeGame.myPeekSchnaepse > 0 && (
                          <span className="ml-1 text-[10px] font-semibold text-amber-400">
                            (inkl. {activeGame.myPeekSchnaepse}👁️)
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 border-l border-gray-500/15">
                        {activeGame.opponentTotalSchnaepse}
                        {activeGame.opponentPeekSchnaepse > 0 && (
                          <span className="ml-1 text-[10px] font-semibold text-amber-400">
                            (inkl. {activeGame.opponentPeekSchnaepse}👁️)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* SPIELENDE: ALLE GEWICHTE AUFGEDECKT + XP */}
          {isLoggedIn && activeGame && activeGame.phase === 'finished' && activeGame.resultsSummary && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/15 to-teal-500/10 text-center space-y-2">
                <div className="text-4xl">🏆</div>
                <h3 className="font-black text-xl">
                  {activeGame.resultsSummary.filter((r) => r.isWinner).length > 1
                    ? 'Unentschieden!'
                    : `${activeGame.resultsSummary[0].username} gewinnt!`}
                </h3>
                <p className="text-xs opacity-75">
                  Alle verdeckten Gewichte wurden aufgedeckt und das Ergebnis im Bereich <strong>1v1</strong> gespeichert.
                </p>
              </div>

              {/* Platzierungen & Standardspiel-XP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeGame.resultsSummary.map((row) => {
                  const isMe = row.userId === activeGame.viewerId;
                  return (
                    <div
                      key={row.userId}
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        row.isWinner
                          ? 'border-amber-500/50 bg-amber-500/10'
                          : cardBg
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-sm">
                          {row.isWinner ? '🥇' : '🥈'} {row.username} {isMe ? '(Du)' : ''}
                        </span>
                        <span className="text-xs font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          +{row.xpEarned} XP
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                        <div className="p-2 rounded-xl bg-black/15">
                          <div className="text-[10px] opacity-60">Ø Abst.</div>
                          <div className="font-black">{row.avg.toFixed(2)}g</div>
                        </div>
                        <div className="p-2 rounded-xl bg-black/15">
                          <div className="text-[10px] opacity-60">Schnäpse</div>
                          <div className="font-black">{row.totalSchnaepse}</div>
                        </div>
                        <div className="p-2 rounded-xl bg-black/15">
                          <div className="text-[10px] opacity-60">Total</div>
                          <div className="font-black text-teal-400">{row.total.toFixed(2)}</div>
                        </div>
                      </div>
                      {row.peekSchnaepse > 0 && (
                        <div className="text-[10px] opacity-70">
                          Davon {row.ruleSchnaepse} Regel-Schnäpse & {row.peekSchnaepse} Aufdeck-Schnäpse (👁️).
                        </div>
                      )}
                      {isMe && (
                        <div className="pt-2 border-t border-gray-500/15 space-y-1 text-[11px]">
                          {row.xpBreakdown.map((it, idx) => (
                            <div key={idx} className="flex justify-between opacity-85">
                              <span>{it.icon} {it.label}</span>
                              <span className="font-bold text-emerald-400">+{it.xp} XP</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Verdiente 1v1-Achievements (nur nach Spielende sichtbar) */}
              {Array.isArray(activeGame.myEarnedAchievements) && activeGame.myEarnedAchievements.length > 0 && (
                <div className={`p-4 rounded-2xl border space-y-2.5 ${cardBg}`}>
                  <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                    🏆 Deine 1v1-Achievements ({activeGame.myEarnedAchievements.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeGame.myEarnedAchievements.map((ach) => (
                      <div
                        key={ach.id}
                        className="p-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 flex items-start gap-2 text-xs"
                      >
                        <span className="text-lg leading-none">{ach.icon}</span>
                        <div className="min-w-0">
                          <div className="font-black leading-tight">{ach.title}</div>
                          <div className="text-[11px] opacity-75">{ach.description}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Aufgedeckter Gesamtverlauf */}
              {activeGame.opponent && (
                <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
                  <div className="px-3.5 py-2.5 border-b border-gray-500/15 text-xs font-black uppercase tracking-wider text-teal-400">
                    Aufgedeckter Rundenverlauf
                  </div>
                  <div className="grid grid-cols-3 text-xs font-black border-b border-gray-500/15 bg-black/10">
                    <div className="p-2.5">Runde</div>
                    <div className="p-2.5 border-l border-gray-500/15">{activeGame.me.username}</div>
                    <div className="p-2.5 border-l border-gray-500/15">{activeGame.opponent.username}</div>
                  </div>
                  <div className="grid grid-cols-3 text-xs border-b border-gray-500/10">
                    <div className="p-2.5 font-bold opacity-70">Start</div>
                    <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                      {activeGame.myStartWeight ?? '—'}g
                    </div>
                    <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                      {activeGame.opponentStartWeight ?? '—'}g
                    </div>
                  </div>
                  {activeGame.rounds.map((r) => (
                    <div key={r.roundNumber} className="grid grid-cols-3 text-xs border-b border-gray-500/10">
                      <div className="p-2.5">
                        <div className="font-bold">{r.isFinal ? '🏁 Finale' : `R${r.roundNumber}`}</div>
                        <div className="text-[10px] opacity-60">
                          {r.isFinal ? 'Leergewicht' : `Ziel: ${r.targetWeight}g`}
                        </div>
                      </div>
                      <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                        {r.myWeight ?? '—'}g
                        {r.myDistance !== null && (
                          <div className="text-[10px] opacity-60">Δ {r.myDistance}g</div>
                        )}
                      </div>
                      <div className="p-2.5 border-l border-gray-500/10 font-black tabular-nums">
                        {r.opponentWeight ?? '—'}g
                        {r.opponentDistance !== null && (
                          <div className="text-[10px] opacity-60">Δ {r.opponentDistance}g</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveGame(null);
                    loadLobbies();
                  }}
                  className="flex-1 py-3 rounded-xl text-white font-black text-xs uppercase cursor-pointer"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  Neues 1v1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGame(null);
                    onClose();
                  }}
                  className="flex-1 py-3 rounded-xl font-black text-xs uppercase border border-gray-500/30 cursor-pointer"
                >
                  Schließen
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DuelModeModal;
