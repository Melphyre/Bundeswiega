import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { supabase } from '../../supabaseClient';
import { ActiveGame } from '../services/activeGamesService';
import { recordSpectatedFriendGameClient } from '../utils/questEvaluator';
import { useLiveSync, type LiveSyncRefreshReason } from '../hooks/useLiveSync';
import { LiveSyncStatusBadge } from './LiveSyncStatusBadge';
import { buildSpectatorDuelView } from '../utils/duelSpectatorView';
import { LiveSpectatorPresence } from './LiveSpectatorPresence';
import {
  useLiveEmojiReactions,
  LiveEmojiOverlay,
  LiveEmojiBar
} from './LiveEmojiReactions';
import { GameTable } from './GameTable';
import PlayerAvatar from './PlayerAvatar';
import PlayerTitleBadge from './PlayerTitleBadge';
import PlayerLevelBadge from './PlayerLevelBadge';
import { BRAND_COLOR, DARK_GRAY, PLAYER_COLORS } from '../constants';
import { SurfaceBackgroundLayer, getSurfaceContainerBorderStyle } from './SurfaceBackgroundLayer';
import { isActiveSurfaceTheme } from '../utils/surfaceUnlockUtils';

interface SpectatorViewProps {
  initialGame: ActiveGame;
  currentUser: {
    id: string;
    username: string;
    avatarUrl?: string | null;
    title?: string;
  };
  onClose: () => void;
  darkMode?: boolean;
  accessToken?: string;
  isAdmin?: boolean;
  friendIds?: string[];
}

export const SpectatorView: React.FC<SpectatorViewProps> = ({
  initialGame,
  currentUser,
  onClose,
  darkMode = true,
  accessToken,
  isAdmin = false,
  friendIds
}) => {
  const [game, setGame] = useState<ActiveGame>(initialGame);
  const [now, setNow] = useState(Date.now());
  const recordedGameIdRef = useRef<string | null>(null);
  const accessTokenRef = useRef(accessToken);
  const isAdminRef = useRef(isAdmin);
  const friendIdsRef = useRef(friendIds);
  const hostProfileRoleRef = useRef<string>(String((initialGame.host_profile as any)?.role || '').toLowerCase());
  const lastUpdatedAtRef = useRef<string | null>(initialGame.updated_at || null);
  const lastStatusRef = useRef<string | null>(initialGame.status || null);

  useEffect(() => {
    accessTokenRef.current = accessToken;
    isAdminRef.current = isAdmin;
    friendIdsRef.current = friendIds;
    hostProfileRoleRef.current = String((game.host_profile as any)?.role || '').toLowerCase();
  }, [accessToken, isAdmin, friendIds, game.host_profile]);

  const {
    reactions,
    rateLimited,
    sendEmojiReaction,
    removeReaction
  } = useLiveEmojiReactions({
    gameId: game.id,
    emojisEnabled: true
  });

  // Timer für verstrichene Zeit
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const recordSpectateIfEligible = useCallback(async (data: any) => {
    // Einmalig pro Spiel-ID Livestream-Quest-Fortschritt erfassen (keine Gäste / keine eigenen Spiele / keine Nicht-Freunde)
    const hostId = typeof data?.host_user_id === 'string' ? data.host_user_id : '';
    const viewerId = currentUser?.id || '';
    const currentFriendIds = friendIdsRef.current;
    const isHostKnownFriend = !Array.isArray(currentFriendIds) || currentFriendIds.includes(hostId);
    const isHostTestAccount = hostProfileRoleRef.current === 'test';

    if (
      viewerId &&
      hostId &&
      hostId !== viewerId &&
      isHostKnownFriend &&
      (!isHostTestAccount || isAdminRef.current) &&
      recordedGameIdRef.current !== data.id
    ) {
      recordedGameIdRef.current = data.id;
      try {
        let token = accessTokenRef.current;
        if (!token) {
          const { data: sess } = await supabase.auth.getSession();
          token = sess?.session?.access_token;
        }
        if (!token) {
          recordedGameIdRef.current = null;
          return;
        }
        const res = await fetch('/api/users/record-spectate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ gameId: data.id })
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && (json.counted || json.reason === 'already_counted')) {
            recordSpectatedFriendGameClient(viewerId, data.id);
            if (json.counted || (Array.isArray(json.questProgress) && json.questProgress.length > 0)) {
              window.dispatchEvent(new Event('questProgressUpdated'));
            }
          }
        }
      } catch {
        // Stiller Fehlschlag; beim nächsten Öffnen erneut versuchbar
        recordedGameIdRef.current = null;
      }
    }
  }, [currentUser?.id]);

  const fetchFullGame = useCallback(async (gameId: string) => {
    const { data, error } = await supabase
      .from('active_games')
      .select('*')
      .eq('id', gameId)
      .single();

    if (data && !error) {
      lastUpdatedAtRef.current = data.updated_at || null;
      lastStatusRef.current = data.status || null;
      setGame(prev => ({
        ...prev,
        ...data,
        host_profile: prev.host_profile
      }));
      void recordSpectateIfEligible(data);
    }
  }, [recordSpectateIfEligible]);

  // Initialer Frisch-Abruf beim Öffnen / Spielwechsel
  useEffect(() => {
    if (!game.id) return;
    void fetchFullGame(game.id);
  }, [game.id, fetchFullGame]);

  const handleSyncRefresh = useCallback(async (reason: LiveSyncRefreshReason) => {
    if (!game.id) return;
    if (reason === 'poll') {
      const { data: meta, error } = await supabase
        .from('active_games')
        .select('updated_at, status')
        .eq('id', game.id)
        .maybeSingle();

      if (error || !meta) return;
      const changed =
        (meta.updated_at || null) !== lastUpdatedAtRef.current ||
        (meta.status || null) !== lastStatusRef.current;
      if (!changed) return;
    }
    await fetchFullGame(game.id);
  }, [game.id, fetchFullGame]);

  const { syncStatus } = useLiveSync({
    enabled: Boolean(game.id),
    channelKey: `spectator_game_${game.id}`,
    pollIntervalMs: 4000,
    createChannel: (onStatus) => {
      if (!game.id) return null;
      return supabase
        .channel(`spectator_game_${game.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'active_games',
            filter: `id=eq.${game.id}`
          },
          payload => {
            if (payload.new) {
              const nextRow = payload.new as any;
              lastUpdatedAtRef.current = nextRow.updated_at || null;
              lastStatusRef.current = nextRow.status || null;
              setGame(prev => ({
                ...prev,
                ...nextRow,
                host_profile: prev.host_profile
              }));
            }
          }
        )
        .subscribe(onStatus);
    },
    removeChannel: (ch) => {
      supabase.removeChannel(ch);
    },
    onRefresh: handleSyncRefresh,
  });

  // Formatierung der verstrichenen Zeit
  const formatElapsedTime = (createdAt: string) => {
    const start = new Date(createdAt).getTime();
    if (isNaN(start)) return '0:00';
    const diffSeconds = Math.max(0, Math.floor((now - start) / 1000));
    const mins = Math.floor(diffSeconds / 60);
    const secs = diffSeconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs} Min.`;
  };

  // Modus-Details
  const gameMode = game.game_mode || 'Standardspiel';
  const gameData = game.game_data || {};
  const isSpeedMode = gameMode.toLowerCase().includes('speed');
  const isTeamMode = gameMode.toLowerCase().includes('team');
  const isTournament = gameMode.toLowerCase().includes('turnier');
  const isDuelMode = gameMode.toLowerCase().includes('1v1') || Boolean(gameData.isDuel);

  const duelView = useMemo(
    () => (isDuelMode ? buildSpectatorDuelView(gameData, game.status) : null),
    [isDuelMode, gameData, game.status]
  );

  const players = Array.isArray(game.players) ? game.players : [];
  const rounds = Array.isArray(gameData.rounds) ? gameData.rounds : [];
  const currentRoundResults = gameData.currentRoundResults || {};
  const isFinished = game.status === 'finished' || (duelView ? duelView.isFinished : false);

  const getDuelPhaseLabel = (phase: string): string => {
    switch (phase) {
      case 'waiting':
        return 'Wartet auf Gegner';
      case 'start_weights':
        return 'Startgewichte werden gewogen';
      case 'round_target':
        return 'Zielgewicht wird angesagt';
      case 'round_results':
        return 'Runde läuft – Gewichte werden eingetragen';
      case 'final_targets':
        return 'Finale – Eigene Leergewichte werden geschätzt';
      case 'final_results':
        return 'Finale – Abschlussgewichte werden gewogen';
      case 'finished':
        return 'Duell beendet';
      case 'aborted':
        return 'Duell abgebrochen';
      default:
        return phase;
    }
  };

  return (
    <div className={`min-h-dvh flex flex-col p-3 md:p-6 pb-52 md:pb-24 bg-transparent transition-colors duration-300 ${
      darkMode ? 'text-white' : 'text-gray-900'
    }`}>
      {/* Top Navigation & Status Bar */}
      <header className="max-w-5xl mx-auto w-full mb-6">
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-3xl border backdrop-blur-sm shadow-md ${
          darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-300/80'
        }`}>
          {/* Linker Bereich: Zurück & Host */}
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-2 rounded-2xl border active:scale-95 transition-all text-xs font-black flex items-center space-x-2 cursor-pointer shadow-sm ${
                darkMode
                  ? 'border-slate-600/70 bg-slate-800/75 hover:bg-slate-700/85 text-white'
                  : 'border-gray-300 bg-white/80 hover:bg-white text-gray-900'
              }`}
            >
              <i className="fas fa-arrow-left"></i>
              <span>Verlassen</span>
            </button>

            <div className="h-6 w-px bg-gray-500/20"></div>

            <div className="flex items-center space-x-2.5">
              <PlayerAvatar
                url={game.host_profile?.avatar_url}
                name={game.host_profile?.username || 'Host'}
                className="w-9 h-9 rounded-xl border-2 border-teal-500"
              />
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-black text-sm">
                    {game.host_profile?.username || 'Host'}
                  </span>
                  <span className="text-[9px] font-black uppercase text-teal-400 bg-teal-500/10 px-1.5 py-0.2 rounded-md">
                    Host
                  </span>
                  {game.host_profile?.level && (
                    <PlayerLevelBadge level={game.host_profile.level} isGuest={false} size="sm" />
                  )}
                </div>
                {game.host_profile?.title && (
                  <div className="mt-0.5">
                    <PlayerTitleBadge title={game.host_profile.title} size="sm" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Rechter Bereich: Modus, Runde, Zeit, Zuschauer */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Modus Badge */}
            <span className="px-3 py-1.5 rounded-xl text-xs font-black bg-teal-500/20 text-teal-400 border border-teal-500/30 flex items-center gap-1.5">
              <i className={isSpeedMode ? 'fas fa-bolt' : isTeamMode ? 'fas fa-users' : isTournament ? 'fas fa-trophy' : isDuelMode ? 'fas fa-user-friends' : 'fas fa-balance-scale'}></i>
              <span>{gameMode}</span>
            </span>

            {/* Runde Badge */}
            <span className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
              darkMode ? 'bg-slate-800/75 border-slate-600/60' : 'bg-white/75 border-gray-300/80'
            }`}>
              {isSpeedMode
                ? `Level ${game.current_round || 1}`
                : isDuelMode && duelView?.phase === 'waiting'
                  ? 'Lobby'
                  : `Runde ${isDuelMode && duelView ? duelView.currentRoundNumber : game.current_round || 1}`}
            </span>

            {/* Elapsed Time */}
            <span className="px-2.5 py-1.5 rounded-xl text-xs font-bold opacity-75 flex items-center gap-1">
              <i className="far fa-clock text-[11px]"></i>
              <span>{formatElapsedTime(game.created_at)}</span>
            </span>

            {/* Presence Viewer Pill */}
            <LiveSpectatorPresence
              gameId={game.id}
              currentUser={currentUser}
              isHost={false}
              darkMode={darkMode}
            />

            {/* Sync Status Badge */}
            <LiveSyncStatusBadge status={syncStatus} darkMode={darkMode} />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto w-full flex-1 flex flex-col space-y-6 pb-12">
        {/* Banner wenn Spiel beendet */}
        {isFinished && (
          <div className="p-4 rounded-3xl bg-amber-500/20 border-2 border-amber-500/40 text-center animate-in zoom-in-95">
            <h2 className="text-xl font-black text-amber-400 flex items-center justify-center gap-2">
              <span>🏁</span>
              <span>Dieses Spiel wurde beendet</span>
              <span>🏁</span>
            </h2>
            <p className="text-xs opacity-80 mt-1">
              Das finale Endergebnis wurde berechnet und in die Chronik eingetragen.
            </p>
          </div>
        )}

        {/* 1. SPEEDWIEGEN ZUSCHAUER ANSICHT */}
        {isSpeedMode && (
          <div className="space-y-6">
            <div className={`p-6 rounded-3xl border backdrop-blur-sm ${darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-200/90'} shadow-lg text-center`}>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-black mb-4">
                <i className="fas fa-bolt"></i>
                <span>Speedwiegen Live</span>
              </div>

              <div className="flex items-center justify-center space-x-3 mb-2">
                <PlayerAvatar
                  url={players[0]?.avatar_url || players[0]?.imageUrl || gameData.speedPlayerAvatar}
                  avatar_url={players[0]?.avatar_url || players[0]?.imageUrl || gameData.speedPlayerAvatar}
                  avatar_frame={players[0]?.avatar_frame || (players[0] as any)?.frame}
                  name={gameData.speedPlayerName || players[0]?.name || 'Spieler'}
                  className="w-12 h-12 rounded-2xl border-2 border-amber-400 flex-shrink-0"
                />
                <h2 className="text-2xl font-black">
                  {gameData.speedPlayerName || players[0]?.name || 'Spieler'}
                </h2>
              </div>

              <p className="text-sm opacity-60 mb-6">
                Ziel: {gameData.speedLevels || 3} Level in Bestzeit absolvieren
              </p>

              {/* Status / Level Progress */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-white/70 border-gray-200'}`}>
                  <p className="text-[10px] font-black uppercase opacity-60">Aktuelles Level</p>
                  <p className="text-2xl font-black text-amber-400">
                    {game.current_round || 1} / {gameData.speedLevels || 3}
                  </p>
                </div>
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-white/70 border-gray-200'}`}>
                  <p className="text-[10px] font-black uppercase opacity-60">Status</p>
                  <p className="text-2xl font-black">
                    {isFinished ? 'Beendet' : 'Läuft'}
                  </p>
                </div>
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-white/70 border-gray-200'}`}>
                  <p className="text-[10px] font-black uppercase opacity-60">Verstrichene Zeit</p>
                  <p className="text-2xl font-black font-mono text-teal-400">
                    {formatElapsedTime(game.created_at)}
                  </p>
                </div>
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-white/70 border-gray-200'}`}>
                  <p className="text-[10px] font-black uppercase opacity-60">Flaschengröße</p>
                  <p className="text-2xl font-black">
                    {gameData.speedIsShortMode ? '0,33L' : '500ml'}
                  </p>
                </div>
              </div>

              {/* Level-Ergebnisse & Zielgewichte */}
              {gameData.speedTargets && Object.keys(gameData.speedTargets).length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-500/20 text-center font-black opacity-75">
                        <th className="py-2">Level</th>
                        <th className="py-2">Ziel</th>
                        <th className="py-2">Gewogen</th>
                        <th className="py-2">Differenz</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(gameData.speedTargets).map((lvlKey) => {
                        const target = gameData.speedTargets[lvlKey];
                        const result = gameData.speedResults?.[lvlKey];
                        const diff = result !== undefined && target !== undefined ? Math.abs(Number(result) - Number(target)) : null;

                        return (
                          <tr key={lvlKey} className="border-b border-gray-500/10 text-center">
                            <td className="py-3 font-bold">Level {lvlKey}</td>
                            <td className="py-3 font-mono font-black">{target ? `${target}g` : '-'}</td>
                            <td className="py-3 font-mono font-bold text-teal-400">{result ? `${result}g` : 'Warten...'}</td>
                            <td className="py-3 font-bold">
                              {diff !== null ? (
                                <span className={diff === 0 ? 'text-emerald-400 font-black' : diff > 50 ? 'text-red-400' : 'opacity-80'}>
                                  {diff === 0 ? '🎯 Volltreffer' : `+${diff}g`}
                                </span>
                              ) : '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. TEAMWIEGEN ZUSCHAUER ANSICHT */}
        {isTeamMode && (
          <div className="space-y-6">
            <div className={`p-6 rounded-3xl border backdrop-blur-sm ${darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-200/90'} shadow-lg`}>
              <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
                <div>
                  <h2 className="text-xl font-black flex items-center gap-2">
                    <i className="fas fa-users text-purple-400"></i>
                    <span>Teamwiegen Live-Zwischenstand</span>
                  </h2>
                  <p className="text-xs opacity-60">Runde {game.current_round || 1}</p>
                </div>
              </div>

              {/* Teams Übersicht */}
              {Array.isArray(gameData.teams) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  {gameData.teams.map((t: any, idx: number) => {
                    const teamColor = idx === 0 ? '#3B82F6' : '#EF4444';
                    return (
                      <div
                        key={t.id || idx}
                        className="p-5 rounded-2xl border bg-black/10 dark:bg-white/5 space-y-3"
                        style={{ borderColor: teamColor }}
                      >
                        <div className="flex justify-between items-center">
                          <h3 className="font-black text-lg" style={{ color: teamColor }}>
                            {t.name || `Team ${idx + 1}`}
                          </h3>
                          <span className="text-sm font-black px-3 py-1 rounded-xl bg-black/20 dark:bg-white/10">
                            {t.points || 0} Pkt.
                          </span>
                        </div>

                        {/* Spieler des Teams */}
                        <div className="space-y-1.5">
                          {(t.playerIds || []).map((pId: string) => {
                            const p = players.find(x => x.id === pId);
                            const pAvatar = p?.avatar_url || p?.imageUrl;
                            return (
                              <div key={pId} className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-black/5 dark:bg-white/5">
                                <div className="flex items-center space-x-2 min-w-0">
                                  <PlayerAvatar
                                    url={pAvatar}
                                    avatar_url={pAvatar}
                                    name={p?.name || 'Spieler'}
                                    showPodium={false}
                                    className="w-5 h-5 rounded-md border flex-shrink-0"
                                  />
                                  <span className="font-bold truncate">{p?.name || 'Spieler'}</span>
                                </div>
                                <span className="opacity-60">{p?.startWeight ? `${p.startWeight}g` : ''}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Runden-Tabelle Teamwiegen */}
              {rounds.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-separate border-spacing-0">
                    <thead>
                      <tr className="font-black opacity-75">
                        <th className="py-2 border-b border-gray-500/20">RND</th>
                        <th className="py-2 text-right border-b border-gray-500/20">ZIEL</th>
                        {players.map(p => {
                          const rawColTheme = p.ingame_column_theme || (p as any).column_theme;
                          const hasColTheme = isActiveSurfaceTheme(rawColTheme, 'column');
                          const colBorderStyle = getSurfaceContainerBorderStyle(rawColTheme, 'column', true);
                          return (
                            <th
                              key={p.id}
                              style={hasColTheme ? colBorderStyle : undefined}
                              className="relative py-2 text-center transition-all border-b border-gray-500/20 rounded-t-lg"
                            >
                              {hasColTheme && (
                                <SurfaceBackgroundLayer
                                  designKey={rawColTheme}
                                  surface="column"
                                  darkMode={true}
                                />
                              )}
                              <div className="relative z-10 flex flex-col items-center gap-1">
                                <PlayerAvatar
                                  url={p.avatar_url || p.imageUrl}
                                  avatar_url={p.avatar_url || p.imageUrl}
                                  avatar_frame={p.avatar_frame}
                                  name={p.name}
                                  className="w-6 h-6 rounded-md border flex-shrink-0"
                                />
                                <span className="truncate max-w-[64px]">{p.name}</span>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {rounds.map((r: any, rIdx: number) => (
                        <tr key={rIdx}>
                          <td className="py-2 font-bold opacity-60 border-b border-gray-500/10">#{rIdx + 1}</td>
                          <td className="py-2 text-right font-black font-mono border-b border-gray-500/10">{r.targetWeight}g</td>
                          {players.map(p => {
                            const val = r.results?.[p.id];
                            const diff = val !== undefined ? Math.abs(val - r.targetWeight) : null;
                            const rawColTheme = p.ingame_column_theme || (p as any).column_theme;
                            const hasColTheme = isActiveSurfaceTheme(rawColTheme, 'column');
                            const colBorderStyle = getSurfaceContainerBorderStyle(rawColTheme, 'column', true);
                            return (
                              <td
                                key={p.id}
                                style={hasColTheme ? colBorderStyle : undefined}
                                className="relative overflow-hidden py-2 text-center transition-all border-b border-gray-500/10"
                              >
                                {hasColTheme && (
                                  <SurfaceBackgroundLayer
                                    designKey={rawColTheme}
                                    surface="column"
                                    darkMode={true}
                                  />
                                )}
                                <div className="relative z-10">
                                  <span className="font-mono font-bold">{val !== undefined ? `${val}g` : '-'}</span>
                                  {diff !== null && (
                                    <span className={`block text-[9px] ${diff === 0 ? 'text-emerald-400 font-black' : 'opacity-60'}`}>
                                      {diff === 0 ? '🎯' : `+${diff}`}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2b. 1V1-DUELL ZUSCHAUER ANSICHT (Variante A: vollständig unmaskiert) */}
        {isDuelMode && duelView && (
          <div className="space-y-6">
            {/* Status & Phase Banner */}
            <div className={`p-4 md:p-6 rounded-3xl border backdrop-blur-sm shadow-md ${
              darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-200/90'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`w-2.5 h-2.5 rounded-full ${
                      duelView.phase === 'finished'
                        ? 'bg-amber-400'
                        : duelView.phase === 'aborted'
                          ? 'bg-rose-400'
                          : 'bg-teal-400 animate-ping'
                    }`} />
                    <h3 className="font-black text-lg">
                      {getDuelPhaseLabel(duelView.phase)}
                    </h3>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30">
                      Live-Ansicht (offen)
                    </span>
                  </div>
                  <p className="text-xs opacity-65">
                    {duelView.currentAnnouncerName && duelView.phase === 'round_target'
                      ? `Ansage von ${duelView.currentAnnouncerName}`
                      : duelView.phase === 'final_targets' || duelView.phase === 'final_results'
                        ? 'Finalrunde mit individuellen geschätzten Leergewichten'
                        : duelView.sharedScale.enabled && duelView.sharedScale.opponentAccepted
                          ? 'Gemeinsame Waage aktiv'
                          : `Modus: ${duelView.gameMode} · Runde ${duelView.currentRoundNumber}`}
                  </p>
                </div>

                {/* Aktuelles Zielgewicht Highlight (reguläre Runde) */}
                {duelView.pendingTargetWeight !== null && (
                  <div className={`flex items-center gap-3 border border-teal-500/30 px-5 py-3 rounded-2xl ${
                    darkMode ? 'bg-slate-800/70' : 'bg-white/75'
                  }`}>
                    <div className="text-right">
                      <span className="text-[10px] font-black uppercase opacity-60 block">Zielgewicht</span>
                      <span className="text-2xl font-black text-teal-400 font-mono">
                        {duelView.pendingTargetWeight}g
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Sieger-Banner bei Ende */}
              {duelView.phase === 'finished' && duelView.players.some(p => p.isWinner) && (
                <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center gap-2 text-sm font-black text-emerald-400">
                  <span>🏆</span>
                  <span>
                    Sieger: {duelView.players.filter(p => p.isWinner).map(p => p.username).join(' & ')}
                  </span>
                </div>
              )}

              {/* Abgebrochen-Banner */}
              {duelView.phase === 'aborted' && (
                <div className="mt-4 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-center text-sm font-black text-rose-400">
                  Dieses 1v1-Duell wurde abgebrochen.
                </div>
              )}

              {/* Letztes Ereignis */}
              {duelView.lastEvent?.message && (
                <div className={`mt-4 px-3.5 py-2 rounded-xl text-xs border ${
                  darkMode ? 'bg-slate-800/60 border-slate-700/70 text-slate-200' : 'bg-gray-50 border-gray-200 text-gray-700'
                }`}>
                  <span className="font-black opacity-60 mr-1.5">Letzte Aktion:</span>
                  <span>{duelView.lastEvent.message}</span>
                </div>
              )}
            </div>

            {/* Beide Spieler im Direktvergleich (unmaskiert) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {duelView.players.map((p, idx) => {
                const pendingFinalTarget = duelView.pendingFinalTargets[p.id];
                const pendingWeight = duelView.pendingRoundResults[p.id];
                const isAnnouncer = duelView.currentAnnouncerId === p.id && duelView.phase === 'round_target';

                return (
                  <div
                    key={p.id}
                    className={`p-5 rounded-3xl border backdrop-blur-sm shadow-lg space-y-4 ${
                      p.isWinner
                        ? darkMode
                          ? 'bg-emerald-950/35 border-emerald-500/50'
                          : 'bg-emerald-50/90 border-emerald-400'
                        : darkMode
                          ? 'bg-slate-900/75 border-slate-700/80'
                          : 'bg-white/80 border-gray-200/90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          url={p.avatar_url}
                          avatar_url={p.avatar_url}
                          avatar_frame={p.avatar_frame || undefined}
                          name={p.username}
                          className="w-12 h-12 rounded-2xl border-2 border-teal-500 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-base truncate">{p.username}</span>
                            <PlayerLevelBadge level={p.level} isGuest={false} size="sm" />
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[10px] font-bold uppercase opacity-60">
                              {idx === 0 ? 'Host' : 'Gast'}
                            </span>
                            {isAnnouncer && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                Sagt an
                              </span>
                            )}
                            {p.isWinner && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                Platz 1
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-black uppercase opacity-55 block">Gesamt</span>
                        <span className="text-2xl font-black font-mono text-teal-400">
                          {p.total !== null ? p.total.toFixed(2) : '–'}
                        </span>
                      </div>
                    </div>

                    {/* Live-Kennzahlen */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className={`p-2.5 rounded-2xl border ${
                        darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-gray-50 border-gray-200'
                      }`}>
                        <span className="text-[9px] font-black uppercase opacity-60 block">Startgewicht</span>
                        <span className="text-sm font-black font-mono">
                          {p.startWeight !== null ? `${p.startWeight}g` : '–'}
                        </span>
                      </div>
                      <div className={`p-2.5 rounded-2xl border ${
                        darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-gray-50 border-gray-200'
                      }`}>
                        <span className="text-[9px] font-black uppercase opacity-60 block">Ø Abweichung</span>
                        <span className="text-sm font-black font-mono">
                          {p.avg !== null ? `${p.avg.toFixed(2)}g` : '–'}
                        </span>
                      </div>
                      <div className={`p-2.5 rounded-2xl border ${
                        darkMode ? 'bg-slate-800/65 border-slate-700/70' : 'bg-gray-50 border-gray-200'
                      }`}>
                        <span className="text-[9px] font-black uppercase opacity-60 block">Schnäpse</span>
                        <span className="text-sm font-black font-mono text-amber-400">
                          {p.totalSchnaepse}
                        </span>
                        <span className="text-[9px] opacity-60 block">
                          {p.ruleSchnaepse}R · {p.peekSchnaepse}A
                        </span>
                      </div>
                    </div>

                    {/* Offene Eingaben der laufenden Runde (unmaskiert) */}
                    {(pendingFinalTarget !== undefined || pendingWeight !== undefined) && (
                      <div className={`p-3 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        darkMode ? 'bg-sky-950/35 border-sky-500/30' : 'bg-sky-50 border-sky-200'
                      }`}>
                        {pendingFinalTarget !== undefined && (
                          <span>
                            <span className="opacity-70 mr-1">Geschätztes Leergewicht:</span>
                            <span className="font-mono font-black text-sky-400">{pendingFinalTarget}g</span>
                          </span>
                        )}
                        {pendingWeight !== undefined && (
                          <span>
                            <span className="opacity-70 mr-1">Aktueller Wurf:</span>
                            <span className="font-mono font-black text-teal-400">{pendingWeight}g</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {duelView.players.length < 2 && (
                <div className={`p-5 rounded-3xl border border-dashed flex flex-col items-center justify-center text-center gap-2 min-h-[140px] opacity-70 ${
                  darkMode ? 'bg-slate-900/50 border-slate-700' : 'bg-white/60 border-gray-300'
                }`}>
                  <i className="fas fa-user-clock text-2xl text-teal-400" />
                  <p className="text-sm font-black">Warte auf zweiten Spieler…</p>
                </div>
              )}
            </div>

            {/* Vollständige unmaskierte Rundenhistorie */}
            <div className={`rounded-3xl border backdrop-blur-sm p-3 md:p-5 shadow-lg ${
              darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-200/90'
            }`}>
              <h3 className="font-black text-sm mb-3 px-2 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <i className="fas fa-table text-teal-400" />
                  <span>1v1 Rundenübersicht</span>
                </span>
                <span className="text-[11px] font-normal opacity-50">
                  {duelView.rounds.length} {duelView.rounds.length === 1 ? 'Runde' : 'Runden'}
                </span>
              </h3>

              {duelView.rounds.length === 0 ? (
                <p className="text-xs opacity-60 text-center py-6">
                  Noch keine Runden gespielt.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-500/20 font-black opacity-75">
                        <th className="py-2 px-2">RND</th>
                        <th className="py-2 px-2">Ansage</th>
                        <th className="py-2 px-2 text-right">Ziel</th>
                        {duelView.players.map(p => (
                          <th key={p.id} className="py-2 px-2 text-center">
                            {p.username}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {duelView.rounds.map(r => (
                        <tr key={r.roundNumber} className="border-b border-gray-500/10">
                          <td className="py-2.5 px-2 font-black whitespace-nowrap">
                            #{r.roundNumber}
                            {r.isFinal && (
                              <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                FINALE
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 opacity-75 truncate max-w-[100px]">
                            {r.isFinal ? 'Selbst' : r.announcingPlayerName}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-black whitespace-nowrap">
                            {r.isFinal ? 'Individuell' : `${r.targetWeight}g`}
                          </td>
                          {duelView.players.map(p => {
                            const entry = r.byPlayer[p.id];
                            return (
                              <td key={p.id} className="py-2.5 px-2 text-center whitespace-nowrap">
                                <div className="font-mono font-bold">
                                  {entry?.weight !== null && entry?.weight !== undefined ? (
                                    <span className={entry.isPending ? 'text-sky-400' : ''}>
                                      {entry.weight}g
                                      {entry.isPending && <span className="ml-1 text-[9px]" title="Laufende Eingabe">⏳</span>}
                                      {entry.revealedByPeek && <span className="ml-1 text-[9px]" title="Vom Spieler aufgedeckt">👁</span>}
                                    </span>
                                  ) : (
                                    <span className="opacity-40">–</span>
                                  )}
                                </div>
                                {r.isFinal && entry?.target !== null && entry?.target !== undefined && (
                                  <div className="text-[9px] opacity-60 font-mono">
                                    Ziel: {entry.target}g
                                  </div>
                                )}
                                {entry?.diff !== null && entry?.diff !== undefined && (
                                  <div className={`text-[10px] font-bold ${
                                    entry.diff === 0 ? 'text-emerald-400' : 'opacity-65'
                                  }`}>
                                    {entry.diff === 0 ? '🎯 0g' : `±${entry.diff}g`}
                                    {entry.rulePoints > 0 && (
                                      <span className="ml-1 text-amber-400">+{entry.rulePoints}🥃</span>
                                    )}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. STANDARDSPIEL & TURNIERSPIEL ZUSCHAUER ANSICHT */}
        {!isSpeedMode && !isTeamMode && !isDuelMode && (
          <div className="space-y-6">
            {/* Aktuelle Runde Info-Karte */}
            <div className={`p-4 md:p-6 rounded-3xl border backdrop-blur-sm ${darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-200/90'} shadow-md`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping"></span>
                    <h3 className="font-black text-lg">
                      Runde {game.current_round || 1} im Gange
                    </h3>
                  </div>
                  <p className="text-xs opacity-60">
                    {rounds.length > 0 && rounds[rounds.length - 1]?.isFinal
                      ? 'Das Finale wird gerade gewogen!'
                      : rounds.length > 0
                      ? `Aktuelles Zielgewicht: ${rounds[rounds.length - 1]?.targetWeight}g`
                      : 'Das Spiel hat begonnen. Zielgewicht wird festgelegt.'}
                  </p>
                </div>

                {/* Zielgewicht Highlight */}
                {rounds.length > 0 && (
                  <div className={`flex items-center gap-3 border border-teal-500/30 px-5 py-3 rounded-2xl ${darkMode ? 'bg-slate-800/70' : 'bg-white/75'}`}>
                    <div className="text-right">
                      <span className="text-[10px] font-black uppercase opacity-60 block">Zielgewicht</span>
                      <span className="text-2xl font-black text-teal-400 font-mono">
                        {rounds[rounds.length - 1]?.targetWeight || 0}g
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Read-Only Spieltabelle (GameTable) */}
            <div className={`rounded-3xl border backdrop-blur-sm ${darkMode ? 'bg-slate-900/75 border-slate-700/80' : 'bg-white/80 border-gray-200/90'} p-3 md:p-5 shadow-lg`}>
              <h3 className="font-black text-sm mb-3 px-2 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <i className="fas fa-table text-teal-400"></i>
                  <span>Live-Spieltabelle</span>
                </span>
                <span className="text-[11px] font-normal opacity-50">
                  {rounds.length} {rounds.length === 1 ? 'Runde' : 'Runden'} gespielt
                </span>
              </h3>

              <GameTable
                showInputs={false}
                players={players}
                rounds={rounds}
                darkMode={darkMode}
                currentRoundResults={currentRoundResults}
                setCurrentRoundResults={() => {}}
              />
            </div>
          </div>
        )}
      </main>

      {/* Footer Info */}
      <footer className="max-w-5xl mx-auto w-full mt-6 py-4 text-center text-xs opacity-50 flex items-center justify-center gap-2">
        <span className={`w-2 h-2 rounded-full ${
          syncStatus === 'live'
            ? 'bg-emerald-400'
            : syncStatus === 'polling'
              ? 'bg-amber-400'
              : 'bg-rose-400'
        }`}></span>
        <span>
          {syncStatus === 'live'
            ? 'Echtzeit Live-Stream aktiv • Polling-Notnetz (4 s) läuft im Hintergrund'
            : syncStatus === 'polling'
              ? 'Polling-Modus aktiv (alle 4 s) • Realtime wird automatisch wieder aufgebaut'
              : 'Verbindung getrennt • Aktualisiert automatisch bei Rückkehr'}
        </span>
      </footer>

      {/* Mobiler Pufferabstand für Smartphones & Emoji-Bar */}
      <div className="h-36 sm:h-20 w-full flex-shrink-0 pointer-events-none" aria-hidden="true" />

      {/* Live-Emoji-Overlay (rechte Bildschirmhälfte) */}
      <LiveEmojiOverlay reactions={reactions} onComplete={removeReaction} />

      {/* Transparente horizontale Emoji-Bar für Zuschauer */}
      <LiveEmojiBar
        onSend={sendEmojiReaction}
        rateLimited={rateLimited}
        darkMode={darkMode}
      />
    </div>
  );
};
export default SpectatorView;
