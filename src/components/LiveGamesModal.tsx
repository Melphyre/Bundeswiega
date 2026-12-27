import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../../supabaseClient';
import {
  ActiveGame,
  fetchFriendsActiveGames,
  cleanupFinishedActiveGames,
  adminClearAllActiveGames,
  isUserParticipantInGame
} from '../services/activeGamesService';
import { useLiveSync, type LiveSyncRefreshReason } from '../hooks/useLiveSync';
import { LiveSyncStatusBadge } from './LiveSyncStatusBadge';
import PlayerAvatar from './PlayerAvatar';
import PlayerTitleBadge from './PlayerTitleBadge';
import PlayerLevelBadge from './PlayerLevelBadge';

interface LiveGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  onSelectGame: (game: ActiveGame) => void;
  darkMode?: boolean;
  onOpenFriendsModal?: () => void;
  onSelectPlayer?: (name: string) => void;
  isAdmin?: boolean;
  isTestUser?: boolean;
}

export const LiveGamesModal: React.FC<LiveGamesModalProps> = ({
  isOpen,
  onClose,
  currentUserId,
  onSelectGame,
  darkMode = true,
  onOpenFriendsModal,
  onSelectPlayer,
  isAdmin = false,
  isTestUser = false
}) => {
  const [games, setGames] = useState<ActiveGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [clearing, setClearing] = useState(false);
  const [showAdminConfirm, setShowAdminConfirm] = useState(false);
  const [adminMessage, setAdminMessage] = useState<string | null>(null);
  const lastGamesSigRef = useRef<string>('');

  // Timer zur Aktualisierung der verstrichenen Zeit
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Spiele laden (inkl. automatischer Bereinigung von Spielen > 30 Min.)
  const loadGames = useCallback(async () => {
    if (!currentUserId) return;
    setLoading(true);
    try {
      // 30-Minuten-Löschung für beendete / inaktive Spiele ausführen
      await cleanupFinishedActiveGames();
      const active = await fetchFriendsActiveGames(currentUserId, { viewerIsAdmin: isAdmin });
      setGames(active.filter(g => !isUserParticipantInGame(g, currentUserId)));
    } catch (e) {
      console.error('Error loading friends active games:', e);
    } finally {
      setLoading(false);
    }
  }, [currentUserId, isAdmin]);

  // Admin-Funktion: Alle Livespiele entfernen
  const handleClearAllGames = async () => {
    if (!isAdmin) {
      setAdminMessage('🧪 Test-Modus: Globales Löschen aller Livespiele ist zum Schutz produktiver Sessions nur Admins erlaubt.');
      setShowAdminConfirm(false);
      setTimeout(() => setAdminMessage(null), 5000);
      return;
    }
    setClearing(true);
    setAdminMessage(null);
    try {
      const res = await adminClearAllActiveGames();
      if (res.success) {
        setAdminMessage(`${res.count || 0} Livespiel(e) erfolgreich entfernt.`);
        setShowAdminConfirm(false);
        lastGamesSigRef.current = '';
        await loadGames();
      } else {
        setAdminMessage(res.error || 'Fehler beim Entfernen der Livespiele.');
      }
    } catch (err: any) {
      setAdminMessage(err?.message || 'Fehler beim Entfernen.');
    } finally {
      setClearing(false);
      setTimeout(() => setAdminMessage(null), 5000);
    }
  };

  // Initiales Laden beim Öffnen
  useEffect(() => {
    if (!isOpen || !currentUserId) return;
    lastGamesSigRef.current = '';
    void loadGames();
  }, [isOpen, currentUserId, loadGames]);

  const handleSyncRefresh = useCallback(async (reason: LiveSyncRefreshReason) => {
    if (!currentUserId) return;
    if (reason === 'poll') {
      const { data: rows, error } = await supabase
        .from('active_games')
        .select('id, updated_at, status')
        .eq('status', 'in_progress');
      if (error || !Array.isArray(rows)) return;
      const sig = rows
        .map(r => `${r.id}:${r.updated_at || ''}:${r.status || ''}`)
        .sort()
        .join('|');
      if (sig === lastGamesSigRef.current) return;
      lastGamesSigRef.current = sig;
    }
    await loadGames();
  }, [currentUserId, loadGames]);

  const { syncStatus } = useLiveSync({
    enabled: isOpen && Boolean(currentUserId),
    channelKey: `live_games_list_${currentUserId || 'none'}`,
    pollIntervalMs: 4000,
    createChannel: (onStatus) =>
      supabase
        .channel('public_active_games_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'active_games'
          },
          () => {
            lastGamesSigRef.current = '';
            void loadGames();
          }
        )
        .subscribe(onStatus),
    removeChannel: (ch) => {
      supabase.removeChannel(ch);
    },
    onRefresh: handleSyncRefresh,
  });

  if (!isOpen) return null;

  // Helfer für verstrichene Zeit
  const formatElapsedTime = (createdAt: string) => {
    const start = new Date(createdAt).getTime();
    if (isNaN(start)) return 'Gerade gestartet';

    const diffSeconds = Math.max(0, Math.floor((now - start) / 1000));
    const mins = Math.floor(diffSeconds / 60);
    const secs = diffSeconds % 60;

    if (mins === 0) {
      return `${secs} Sek.`;
    }
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  // Helfer für Modus-Icon und Farbe
  const getModeInfo = (mode: string) => {
    const lower = (mode || '').toLowerCase();
    if (lower.includes('speed')) {
      return { icon: 'fas fa-bolt', label: mode, badgeBg: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
    }
    if (lower.includes('team')) {
      return { icon: 'fas fa-users', label: mode, badgeBg: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
    }
    if (lower.includes('turnier')) {
      return { icon: 'fas fa-trophy', label: mode, badgeBg: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
    }
    if (lower.includes('1v1')) {
      return { icon: 'fas fa-user-friends', label: mode, badgeBg: 'bg-sky-500/20 text-sky-400 border-sky-500/30' };
    }
    return { icon: 'fas fa-balance-scale', label: mode, badgeBg: 'bg-teal-500/20 text-teal-400 border-teal-500/30' };
  };

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
      <div className="fixed inset-0 z-[950] flex items-center justify-center p-4 animate-in fade-in">
      <div
        className={`bw-modal-surface w-full max-w-xl rounded-3xl p-6 shadow-2xl border flex flex-col max-h-[92dvh] min-h-0 ${
          darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-500/20 mb-4 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-500">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
            </div>
            <div>
              <h2 className="text-xl font-black flex items-center gap-2 flex-wrap">
                Live zuschauen
                {games.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-black">
                    {games.length} aktiv
                  </span>
                )}
                {isTestUser && !isAdmin && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-400/30 font-bold">
                    🧪 Test-Ansicht
                  </span>
                )}
              </h2>
              <p className="text-xs opacity-60">Laufende Spiele deiner Freunde in Echtzeit verfolgen</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <LiveSyncStatusBadge status={syncStatus} darkMode={darkMode} />
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdminConfirm(prev => !prev)}
                disabled={clearing}
                className="px-2.5 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-400 hover:text-red-300 font-bold text-xs flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                title="👑 Admin: Alle fehlerhaft hängengebliebenen Livespiele entfernen"
              >
                <i className={`fas fa-trash-alt text-xs ${clearing ? 'animate-spin' : ''}`}></i>
                <span className="hidden sm:inline">Livespiele bereinigen</span>
                <span className="sm:hidden">Bereinigen</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadGames}
              className="p-2 rounded-xl border border-gray-500/20 hover:bg-white/5 opacity-70 hover:opacity-100 transition-all cursor-pointer"
              title="Aktualisieren"
            >
              <i className={`fas fa-sync-alt text-xs ${loading ? 'animate-spin' : ''}`}></i>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/10 opacity-70 hover:opacity-100 transition-all cursor-pointer"
            >
              <i className="fas fa-times text-lg"></i>
            </button>
          </div>
        </div>

        {/* 👑 Admin Bestätigungs-Banner */}
        {showAdminConfirm && (
          <div className="p-4 mb-4 rounded-2xl bg-red-950/40 border border-red-500/40 animate-in fade-in space-y-3 shrink-0">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center shrink-0">
                <i className="fas fa-exclamation-triangle"></i>
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-black text-red-400">Alle Livespiele entfernen?</h4>
                <p className="text-xs opacity-75 mt-0.5 leading-relaxed">
                  Möchtest du wirklich alle aktiven und fehlerhaft hängengebliebenen Livespiele aus der Datenbank löschen? Laufende Sessions werden dabei sofort beendet.
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 pt-1 justify-end">
              <button
                type="button"
                onClick={() => setShowAdminConfirm(false)}
                disabled={clearing}
                className="px-3 py-1.5 rounded-xl border border-gray-500/30 hover:bg-white/5 text-xs font-bold transition-colors cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={handleClearAllGames}
                disabled={clearing}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow-md transition-all cursor-pointer flex items-center space-x-1.5 active:scale-95"
              >
                {clearing ? (
                  <>
                    <i className="fas fa-circle-notch fa-spin text-xs"></i>
                    <span>Löschen...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-trash-alt text-xs"></i>
                    <span>Ja, alle Livespiele löschen</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {adminMessage && (
          <div className="p-3 mb-4 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center space-x-2 animate-in fade-in shrink-0">
            <i className="fas fa-check-circle"></i>
            <span>{adminMessage}</span>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3">
          {loading && games.length === 0 ? (
            <div className="py-16 text-center space-y-3 opacity-60">
              <i className="fas fa-circle-notch fa-spin text-3xl text-teal-400"></i>
              <p className="text-sm font-bold">Suche laufende Spiele...</p>
            </div>
          ) : games.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-gray-500/10 border border-gray-500/20 flex items-center justify-center text-3xl opacity-50">
                <i className="fas fa-satellite-dish"></i>
              </div>
              <div className="max-w-sm mx-auto">
                <h3 className="font-black text-lg mb-1">Keine aktiven Spiele deiner Freunde</h3>
                <p className="text-xs opacity-60 leading-relaxed">
                  Aktuell ist keines deiner befreundeten Mitglieder in einer laufenden Runde. Sobald ein Freund ein Spiel startet, kannst du hier live mitfiebern!
                </p>
              </div>
              {onOpenFriendsModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFriendsModal();
                  }}
                  className="px-4 py-2 rounded-xl font-bold text-xs bg-teal-500/20 text-teal-400 border border-teal-500/30 hover:bg-teal-500/30 transition-all cursor-pointer inline-flex items-center space-x-1.5"
                >
                  <i className="fas fa-user-friends"></i>
                  <span>Freundesliste öffnen</span>
                </button>
              )}
            </div>
          ) : (
            games.map(game => {
              const modeInfo = getModeInfo(game.game_mode);
              const host = game.host_profile;
              const playersCount = Array.isArray(game.players) ? game.players.length : 0;
              const playerNames = Array.isArray(game.players)
                ? game.players.map(p => p.name || 'Spieler').slice(0, 3).join(', ')
                : '';

              return (
                <div
                  key={game.id}
                  className={`p-4 rounded-2xl border transition-all hover:border-teal-500/50 hover:shadow-lg ${
                    darkMode
                      ? 'bg-slate-800/80 border-slate-700/80'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Host & Meta Info */}
                    <div className="flex items-start space-x-3">
                      <div
                        onClick={e => {
                          if (onSelectPlayer && host?.username) {
                            e.stopPropagation();
                            onSelectPlayer(host.username);
                          }
                        }}
                        className={onSelectPlayer && host?.username ? "cursor-pointer group relative hover:scale-105 active:scale-95 transition-transform shrink-0" : "shrink-0"}
                        title={onSelectPlayer && host?.username ? `${host.username} - Profilbild vergrößern & Details ansehen` : undefined}
                      >
                        <PlayerAvatar
                          url={host?.avatar_url}
                          name={host?.username || 'Host'}
                          className="w-12 h-12 rounded-2xl border-2 border-teal-500 shadow-sm"
                        />
                        {onSelectPlayer && host?.username && (
                          <div className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] pointer-events-none">
                            <i className="fas fa-search-plus"></i>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-base truncate">
                            {host?.username || 'Freund'}
                          </span>
                          {isAdmin && host?.isTestUser && (
                            <span className="text-[10px] font-black tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-400/40">
                              [TEST]
                            </span>
                          )}
                          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded-full border border-teal-500/20">
                            Host
                          </span>
                          {host?.level && (
                            <PlayerLevelBadge level={host.level} isGuest={false} size="sm" />
                          )}
                        </div>

                        {host?.title && (
                          <div className="mt-0.5">
                            <PlayerTitleBadge title={host.title} size="sm" />
                          </div>
                        )}

                        {/* Modus, Runde, Zeit */}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${modeInfo.badgeBg}`}
                          >
                            <i className={`${modeInfo.icon} text-[10px]`}></i>
                            <span>{modeInfo.label}</span>
                          </span>

                          <span className="text-[11px] font-semibold opacity-75 bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded-lg">
                            {game.game_mode.includes('Speed')
                              ? `Level ${game.current_round || 1}`
                              : `Runde ${game.current_round || 1}`}
                          </span>

                          <span className="text-[11px] font-medium opacity-60 flex items-center gap-1">
                            <i className="far fa-clock text-[10px]"></i>
                            <span>{formatElapsedTime(game.created_at)}</span>
                          </span>
                        </div>

                        {/* Spielerliste Preview */}
                        {playersCount > 0 && (
                          <p className="text-[11px] opacity-60 mt-1.5 truncate">
                            <i className="fas fa-users mr-1 text-[10px]"></i>
                            {playersCount} {playersCount === 1 ? 'Spieler' : 'Mitspieler'}: {playerNames}
                            {playersCount > 3 ? '...' : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="flex sm:flex-col justify-end items-center sm:items-end flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-black text-sm text-white bg-teal-600 hover:bg-teal-500 active:scale-95 shadow-md flex items-center justify-center space-x-2 transition-all cursor-pointer"
                      >
                        <i className="fas fa-eye"></i>
                        <span>Zuschauen</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-gray-500/20 mt-4 flex justify-between items-center flex-shrink-0">
          <span className="text-xs opacity-50 flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${
              syncStatus === 'live'
                ? 'bg-emerald-400 animate-pulse'
                : syncStatus === 'polling'
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
            }`}></span>
            {syncStatus === 'live'
              ? 'Echtzeit-Synchronisation aktiv'
              : syncStatus === 'polling'
                ? 'Polling aktiv (alle 4 s)'
                : 'Verbindung getrennt'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-500/20 hover:bg-gray-500/30 transition-all cursor-pointer"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
    </>
  );
};
export default LiveGamesModal;
