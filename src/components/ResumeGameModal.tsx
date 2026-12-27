import React, { useEffect, useState } from 'react';
import {
  ActiveGame,
  ResumableGameSummary,
  resumeActiveGame,
} from '../services/activeGamesService';
import PlayerAvatar from './PlayerAvatar';
import { BRAND_COLOR } from '../constants';

interface ResumeGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  games: ResumableGameSummary[];
  loading: boolean;
  onRefresh: () => void;
  onResumeConfirmed: (result: { isDuel: boolean; gameId: string; game?: ActiveGame }) => void;
  darkMode?: boolean;
  accessToken?: string | null;
}

function formatAgo(iso: string, nowMs: number): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return 'unbekannt';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `vor ${diffSec} Sek.`;
  const mins = Math.floor(diffSec / 60);
  if (mins === 1) return 'vor 1 Min.';
  return `vor ${mins} Min.`;
}

function getModeStyle(g: ResumableGameSummary): { icon: string; badgeClass: string; label: string } {
  if (g.isDuel) {
    return {
      icon: 'fas fa-user-friends',
      badgeClass: 'bg-sky-500/20 text-sky-400 border-sky-500/30',
      label: g.game_mode,
    };
  }
  if (g.isTeam) {
    return {
      icon: 'fas fa-users',
      badgeClass: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      label: g.game_mode,
    };
  }
  if (g.isTournament) {
    return {
      icon: 'fas fa-trophy',
      badgeClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
      label: g.game_mode,
    };
  }
  return {
    icon: 'fas fa-balance-scale',
    badgeClass: 'bg-teal-500/20 text-teal-400 border-teal-500/30',
    label: g.game_mode,
  };
}

function getPhaseText(g: ResumableGameSummary): string {
  if (g.isDuel) {
    switch (g.phase) {
      case 'waiting': return 'Lobby – wartet auf Gegner';
      case 'start_weights': return 'Startgewichte';
      case 'round_target': return 'Zielgewicht ansagen';
      case 'round_results': return `Runde ${g.current_round} – Wiegen`;
      case 'final_targets': return 'Finale – Schätzwerte';
      case 'final_results': return 'Finale – Wiegen';
      default: return `Runde ${g.current_round}`;
    }
  }
  switch (g.gameState) {
    case 'ROUND_TARGET':
    case 'TEAM_ROUND_TARGET':
      return `Runde ${g.current_round} – Ziel ansagen`;
    case 'GAMEPLAY':
    case 'TEAM_GAMEPLAY':
      return `Runde ${g.current_round} – Wiegen`;
    case 'FINAL_ROUND_TARGETS':
      return 'Finale – Schätzwerte';
    case 'FINAL_ROUND_RESULTS':
      return 'Finale – Wiegen';
    default:
      return `Runde ${g.current_round}`;
  }
}

export const ResumeGameModal: React.FC<ResumeGameModalProps> = ({
  isOpen,
  onClose,
  games,
  loading,
  onRefresh,
  onResumeConfirmed,
  darkMode = true,
  accessToken,
}) => {
  const [nowMs, setNowMs] = useState(Date.now());
  const [pendingConfirm, setPendingConfirm] = useState<ResumableGameSummary | null>(null);
  const [resuming, setResuming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingConfirm(null);
      setErrorMsg(null);
      return;
    }
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirmResume = async () => {
    if (!pendingConfirm) return;
    setResuming(true);
    setErrorMsg(null);
    const res = await resumeActiveGame(pendingConfirm.id, accessToken);
    setResuming(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Spiel konnte nicht fortgesetzt werden.');
      if (res.status === 404 || res.status === 409) {
        onRefresh();
      }
      return;
    }

    setPendingConfirm(null);
    onResumeConfirmed({
      isDuel: Boolean(res.isDuel),
      gameId: res.gameId || pendingConfirm.id,
      game: res.game,
    });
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
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-500/20 mb-4 flex-shrink-0">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
                <i className="fas fa-play-circle text-xl" />
              </div>
              <div>
                <h2 className="text-xl font-black flex items-center gap-2 flex-wrap">
                  <span>Spiel fortsetzen</span>
                  {games.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-teal-500 text-white text-xs font-black">
                      {games.length}
                    </span>
                  )}
                </h2>
                <p className="text-xs opacity-60">
                  Eigene laufende Spiele der letzten 30 Minuten (ohne Speedwiegen)
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onRefresh}
                className="p-2 rounded-xl border border-gray-500/20 hover:bg-white/5 opacity-70 hover:opacity-100 transition-all cursor-pointer"
                title="Aktualisieren"
              >
                <i className={`fas fa-sync-alt text-xs ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-white/10 opacity-70 hover:opacity-100 transition-all cursor-pointer"
              >
                <i className="fas fa-times text-lg" />
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center justify-between gap-2 shrink-0">
              <span className="flex items-center gap-2">
                <i className="fas fa-exclamation-triangle" />
                <span>{errorMsg}</span>
              </span>
              <button type="button" onClick={() => setErrorMsg(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                ✕
              </button>
            </div>
          )}

          {/* Confirmation Card */}
          {pendingConfirm && (
            <div className={`mb-4 p-4 rounded-2xl border space-y-3 shrink-0 ${
              darkMode ? 'bg-teal-950/35 border-teal-500/40' : 'bg-teal-50 border-teal-300'
            }`}>
              <div className="space-y-1">
                <h3 className="font-black text-sm text-teal-400">
                  Spielstand laden und fortsetzen?
                </h3>
                <p className="text-xs opacity-80">
                  {pendingConfirm.game_mode} · {getPhaseText(pendingConfirm)} · Zuletzt aktualisiert {formatAgo(pendingConfirm.updated_at, nowMs)}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={resuming}
                  onClick={() => setPendingConfirm(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border border-gray-500/30 hover:bg-white/5 cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  disabled={resuming}
                  onClick={handleConfirmResume}
                  className="px-4 py-2 rounded-xl text-xs font-black text-white shadow cursor-pointer flex items-center gap-1.5 active:scale-95"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  {resuming ? (
                    <>
                      <i className="fas fa-circle-notch fa-spin" />
                      <span>Lädt…</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-play" />
                      <span>Jetzt fortsetzen</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Games List */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-3">
            {loading && games.length === 0 ? (
              <div className="py-12 text-center space-y-3 opacity-60">
                <i className="fas fa-circle-notch fa-spin text-3xl text-teal-400" />
                <p className="text-sm font-bold">Suche fortsetzbare Spiele…</p>
              </div>
            ) : games.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2 opacity-70">
                <div className="text-3xl">⏸️</div>
                <h3 className="font-black text-base">Keine laufenden Spiele</h3>
                <p className="text-xs opacity-75">
                  Es gibt aktuell kein eigenes Spiel innerhalb der letzten 30 Minuten.
                </p>
              </div>
            ) : (
              games.map((g) => {
                const style = getModeStyle(g);
                const playerNames = g.players.map((p) => p.name).join(', ');
                return (
                  <div
                    key={g.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      pendingConfirm?.id === g.id
                        ? 'border-teal-400 ring-1 ring-teal-400/50'
                        : darkMode
                          ? 'bg-slate-800/80 border-slate-700/80 hover:border-teal-500/40'
                          : 'bg-gray-50 border-gray-200 hover:border-teal-400'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${style.badgeClass}`}>
                            <i className={`${style.icon} text-[10px]`} />
                            <span>{style.label}</span>
                          </span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-gray-500/15 opacity-80">
                            {g.isHost ? 'Host' : 'Mitspieler'}
                          </span>
                        </div>

                        <div className="text-xs font-bold opacity-85">
                          {getPhaseText(g)}
                        </div>

                        {g.players.length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex -space-x-1.5">
                              {g.players.slice(0, 4).map((p, idx) => (
                                <PlayerAvatar
                                  key={p.id || idx}
                                  url={p.avatar_url}
                                  name={p.name}
                                  className="w-5 h-5 rounded-full border border-slate-900"
                                />
                              ))}
                            </div>
                            <span className="text-[11px] opacity-65 truncate max-w-[260px]">
                              {playerNames}
                            </span>
                          </div>
                        )}

                        <div className="text-[11px] opacity-55 flex items-center gap-1.5">
                          <i className="far fa-clock text-[10px]" />
                          <span>Zuletzt aktualisiert {formatAgo(g.updated_at, nowMs)}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={resuming}
                        onClick={() => {
                          setErrorMsg(null);
                          setPendingConfirm(g);
                        }}
                        className="px-4 py-2.5 rounded-xl font-black text-xs text-white shadow-md active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                        style={{ backgroundColor: BRAND_COLOR }}
                      >
                        <i className="fas fa-play" />
                        <span>Fortsetzen</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-gray-500/20 mt-4 flex justify-end flex-shrink-0">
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

export default ResumeGameModal;
