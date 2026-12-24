import React from 'react';
import { PlayerAvatar } from './PlayerAvatar';
import { PlayerNameTag } from './PlayerNameTag';
import { PlayerLevelBadge } from './PlayerLevelBadge';
import { PlayerTitleBadge } from './PlayerTitleBadge';
import { ShotGlassIcon, AverageDiameterIcon, TotalSigmaIcon } from './MetricIcons';
import { SurfaceBackgroundLayer, getSurfaceContainerBorderStyle } from './SurfaceBackgroundLayer';
import { isActiveSurfaceTheme, parseSurfaceDesign } from '../utils/surfaceUnlockUtils';

export interface LeaderboardStats {
  schnaepse?: number | string | null;
  avg?: number | string | null;
  total?: number | string | null;
  time?: number | string | null;
  score?: number | string | null;
  spiele?: number | string | null;
  games?: number | string | null;
  date?: string | null;
  levels?: number | string | null;
}

export interface LeaderboardCardProps {
  rank: number;
  playerName: string;
  avatarUrl?: string | null;
  avatarFrame?: string | null;
  nameBgColor?: string | null;
  nameGlow?: string | null;
  leaderboardRowTheme?: string | null;
  playerLevel?: number;
  playerTitle?: string | null;
  isGuest?: boolean;
  gameMode?: 'standard' | 'speed' | 'team';
  activeTab?: 'avg' | 'schnapps' | 'total' | 'speed' | 'points' | string;
  viewMode?: 'gesamt' | 'einzelspiel' | string;
  stats?: LeaderboardStats;
  primaryValue?: React.ReactNode;
  primaryValueColor?: string;
  subValue?: React.ReactNode;
  tournamentTag?: string | null;
  onClickPlayer?: () => void;
  darkMode?: boolean;
}

export interface LeaderboardStatRowProps {
  activeTab?: 'avg' | 'schnapps' | 'total' | 'speed' | 'points' | string;
  viewMode?: 'gesamt' | 'einzelspiel' | string;
  stats: LeaderboardStats;
  gameMode?: 'standard' | 'speed' | 'team';
  darkMode?: boolean;
  tournamentTag?: string | null;
}

/**
 * LeaderboardStatRow:
 * Rendert dynamisch nur den für die aktuelle Sortierung und Ansicht relevanten Wert:
 * - Durchschnittsrekord: "Durchschnittlicher Abstand" (Mobil: "Ø Abstand") + im Gesamtmodus Spiele
 * - Schnappsrekord: "Schnäpse" + im Gesamtmodus Spiele
 * - Total Rekord: "Total" + im Gesamtmodus Spiele
 */
export const LeaderboardStatRow: React.FC<LeaderboardStatRowProps> = ({
  activeTab,
  viewMode = 'gesamt',
  stats,
  gameMode = 'standard',
  darkMode = true,
  tournamentTag,
}) => {
  const isEinzelspiel = viewMode === 'einzelspiel';
  const gamesCount = stats.games ?? stats.spiele;

  // Auto-Erkennung, falls activeTab nicht explizit gesetzt wurde
  const resolvedTab =
    activeTab ||
    (gameMode === 'speed'
      ? 'speed'
      : stats.avg !== undefined && stats.avg !== null && stats.schnaepse === undefined && stats.total === undefined
      ? 'avg'
      : stats.schnaepse !== undefined && stats.schnaepse !== null && stats.avg === undefined && stats.total === undefined
      ? 'schnapps'
      : stats.total !== undefined && stats.total !== null && stats.avg === undefined && stats.schnaepse === undefined
      ? 'total'
      : undefined);

  return (
    <div
      className={`flex items-center justify-between sm:justify-start sm:gap-4 pt-1.5 border-t text-[11px] sm:text-xs flex-wrap gap-y-1 overflow-x-auto no-scrollbar ${
        darkMode ? 'border-slate-800/80 text-slate-300' : 'border-slate-200 text-slate-700'
      }`}
    >
      {/* 1. DURCHSCHNITTSREKORD */}
      {resolvedTab === 'avg' && (
        <>
          <div className="flex items-center gap-1.5 shrink-0">
            <AverageDiameterIcon className="w-3.5 h-3.5 shrink-0 text-teal-500 dark:text-teal-400" />
            <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
              <span className="hidden sm:inline">Durchschnittlicher Abstand:</span>
              <span className="sm:hidden">Ø Abstand:</span>
            </span>
            <span className="font-bold text-teal-500 dark:text-teal-400 text-xs sm:text-sm">{stats.avg}</span>
          </div>

          {!isEinzelspiel && gamesCount !== undefined && gamesCount !== null && (
            <div className={`flex items-center gap-1.5 ml-auto text-xs font-medium shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Spiele:</span>
              <span className={`font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{gamesCount}</span>
            </div>
          )}

          {isEinzelspiel && stats.date && (
            <div className={`flex items-center gap-1.5 ml-auto text-[10px] shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{stats.date}</span>
            </div>
          )}
        </>
      )}

      {/* 2. SCHNAPPSREKORD */}
      {resolvedTab === 'schnapps' && (
        <>
          <div className="flex items-center gap-1.5 shrink-0">
            <ShotGlassIcon className="w-3.5 h-3.5 shrink-0" />
            <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Schnäpse:</span>
            <span className="font-bold text-teal-500 dark:text-teal-400 text-xs sm:text-sm">{stats.schnaepse}</span>
          </div>

          {!isEinzelspiel && gamesCount !== undefined && gamesCount !== null && (
            <div className={`flex items-center gap-1.5 ml-auto text-xs font-medium shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Spiele:</span>
              <span className={`font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{gamesCount}</span>
            </div>
          )}

          {isEinzelspiel && stats.date && (
            <div className={`flex items-center gap-1.5 ml-auto text-[10px] shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{stats.date}</span>
            </div>
          )}
        </>
      )}

      {/* 3. TOTAL REKORD */}
      {resolvedTab === 'total' && (
        <>
          <div className="flex items-center gap-1.5 shrink-0">
            <TotalSigmaIcon className="w-3.5 h-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
            <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Total:</span>
            <span className="font-bold text-amber-500 dark:text-amber-400 text-xs sm:text-sm">{stats.total}</span>
          </div>

          {!isEinzelspiel && gamesCount !== undefined && gamesCount !== null && (
            <div className={`flex items-center gap-1.5 ml-auto text-xs font-medium shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Spiele:</span>
              <span className={`font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{gamesCount}</span>
            </div>
          )}

          {isEinzelspiel && stats.date && (
            <div className={`flex items-center gap-1.5 ml-auto text-[10px] shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{stats.date}</span>
            </div>
          )}
        </>
      )}

      {/* 4. SPEEDWIEGEN */}
      {resolvedTab === 'speed' && (
        <>
          {stats.time !== undefined && stats.time !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Zeit:</span>
              <span className="font-semibold text-teal-500 dark:text-teal-400">{stats.time}</span>
            </div>
          )}
          {stats.avg !== undefined && stats.avg !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <AverageDiameterIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                <span className="hidden sm:inline">Durchschnittlicher Abstand:</span>
                <span className="sm:hidden">Ø Abstand:</span>
              </span>
              <span className={`font-semibold ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>{stats.avg}</span>
            </div>
          )}
          {stats.score !== undefined && stats.score !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Score:</span>
              <span className="font-semibold text-amber-500 dark:text-amber-400">{stats.score}</span>
            </div>
          )}
          {stats.levels !== undefined && stats.levels !== null && (
            <div className={`flex items-center gap-1 shrink-0 text-[10px] hidden xs:inline-flex ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <span>({stats.levels} St.)</span>
            </div>
          )}
          {stats.date && (
            <div className={`flex items-center gap-1 shrink-0 text-[10px] ml-auto hidden sm:inline-flex ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <span>{stats.date}</span>
            </div>
          )}
        </>
      )}

      {/* 5. ALLGEMEINER FALLBACK (falls mehrere Werte ohne activeTab) */}
      {!resolvedTab && (
        <>
          {stats.schnaepse !== undefined && stats.schnaepse !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <ShotGlassIcon className="w-3.5 h-3.5 shrink-0" />
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Schnäpse:</span>
              <span className="font-semibold text-teal-500 dark:text-teal-400">{stats.schnaepse}</span>
            </div>
          )}
          {stats.avg !== undefined && stats.avg !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <AverageDiameterIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                <span className="hidden sm:inline">Durchschnittlicher Abstand:</span>
                <span className="sm:hidden">Ø Abstand:</span>
              </span>
              <span className={`font-semibold ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>{stats.avg}</span>
            </div>
          )}
          {stats.total !== undefined && stats.total !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <TotalSigmaIcon className="w-3.5 h-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Total:</span>
              <span className="font-semibold text-amber-500 dark:text-amber-400">{stats.total}</span>
            </div>
          )}
          {gamesCount !== undefined && gamesCount !== null && (
            <div className="flex items-center gap-1 shrink-0">
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Spiele:</span>
              <span className="font-semibold text-amber-500 dark:text-amber-400">{gamesCount}</span>
            </div>
          )}
          {stats.date && (
            <div className={`flex items-center gap-1 shrink-0 text-[10px] hidden sm:inline-flex ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <span>{stats.date}</span>
            </div>
          )}
        </>
      )}

      {tournamentTag && (
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30 shrink-0 ml-auto sm:ml-0">
          {tournamentTag}
        </span>
      )}
    </div>
  );
};

/**
 * LeaderboardCard:
 * Zweizeilige, übersichtliche mobile Leaderboard-Karte für die Championswiegtabelle.
 * - Linker Bereich (über beide Zeilen): Rang-Medaille/Nummer (#1, #2, #3, ...) und Avatar mit Rahmen.
 * - Erste Zeile (oben): Vollständiges Namensschild mit allen Personalisierungen (Flamme, Blitz, Laser etc.)
 *   inklusive (Gast)-Hinweis, Level-Badge und Titel-Badge.
 * - Zweite Zeile (unten): Dynamisch gefilterte Kennzahlzeile (LeaderboardStatRow) je nach aktiver Ansicht.
 */
export const LeaderboardCard: React.FC<LeaderboardCardProps> = ({
  rank,
  playerName,
  avatarUrl,
  avatarFrame,
  nameBgColor,
  nameGlow,
  leaderboardRowTheme,
  playerLevel,
  playerTitle,
  isGuest = false,
  gameMode = 'standard',
  activeTab,
  viewMode = 'gesamt',
  stats,
  primaryValue,
  primaryValueColor = 'text-teal-400',
  subValue,
  tournamentTag,
  onClickPlayer,
  darkMode = true,
}) => {
  const hasRowTheme = !isGuest && isActiveSurfaceTheme(leaderboardRowTheme, 'tableRow');
  const isMatrixRow = hasRowTheme && parseSurfaceDesign(leaderboardRowTheme, 'tableRow').animationId === 'matrix';
  const rowBorderStyle = hasRowTheme
    ? getSurfaceContainerBorderStyle(leaderboardRowTheme, 'tableRow', darkMode)
    : undefined;
  const rankStyle =
    rank === 1
      ? 'text-amber-400 bg-amber-500/20 border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.25)]'
      : rank === 2
      ? 'text-slate-300 bg-slate-300/20 border-slate-400/40 shadow-[0_0_8px_rgba(203,213,225,0.2)]'
      : rank === 3
      ? 'text-amber-500 bg-amber-700/20 border-amber-700/40 shadow-[0_0_8px_rgba(217,119,6,0.2)]'
      : 'text-slate-400 bg-slate-800/80 border-slate-700';

  const medalIcon =
    rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

  return (
    <div
      style={rowBorderStyle}
      className={`relative overflow-visible hover:z-20 isolate flex gap-3 p-3 mb-2 rounded-xl border shadow-md transition-all duration-200 ${
        darkMode
          ? 'bg-slate-900/95 hover:bg-slate-900 border-slate-800 hover:border-amber-500/30 text-white'
          : 'bg-white/95 hover:bg-white border-slate-200 hover:border-amber-500/30 text-gray-900'
      }`}
    >
      {hasRowTheme && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0"
        >
          <SurfaceBackgroundLayer
            designKey={leaderboardRowTheme}
            surface="tableRow"
            darkMode={darkMode}
          />
        </div>
      )}
      {/* Linker Bereich (wirkt über beide Zeilen): Rang & Avatar */}
      <div className="relative z-10 flex items-center gap-2.5 shrink-0 self-center overflow-visible">
        {/* Rang Badge */}
        <div
          className={`flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold border shrink-0 select-none ${rankStyle}`}
          title={`Platz ${rank}`}
        >
          {medalIcon ? (
            <span className="flex items-center text-[11px]">
              <span className="text-[10px] mr-0.5">{medalIcon}</span>
              <span>{rank}</span>
            </span>
          ) : (
            `#${rank}`
          )}
        </div>

        {/* Avatar mit identischer Rahmen-Darstellung wie im Profil */}
        <button
          type="button"
          onClick={onClickPlayer}
          className="relative shrink-0 py-1 px-0.5 overflow-visible cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none bw-no-box-contour isolate"
          title={`Profil von ${playerName} ansehen`}
        >
          <PlayerAvatar
            url={avatarUrl}
            avatar_frame={avatarFrame}
            name={playerName}
            className="w-11 h-11 border-2 border-slate-500/50 dark:border-slate-600/70 shadow-sm shrink-0"
          />
        </button>
      </div>

      {/* Rechter Bereich: Zweizeiliges Layout */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between gap-1.5 overflow-visible">
        {/* ERSTE ZEILE (Oben): Vollständiges Namensschild mit freiem Raum für Glow/Rahmen */}
        <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1.5 min-w-0 overflow-visible py-1 px-1">
          <button
            type="button"
            onClick={onClickPlayer}
            className="relative z-10 text-left cursor-pointer font-black transition-colors inline-flex items-center shrink-0 max-w-full overflow-visible bw-no-box-contour group"
            title={playerName}
          >
            <PlayerNameTag
              name={playerName}
              colorKey={nameBgColor}
              glowKey={nameGlow}
              className="px-2.5 py-0.5 max-w-full"
            />
          </button>

          {isGuest && (
            <span
              className="relative z-10 px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30 shrink-0 select-none"
              title="Gast-Spieler ohne registrierten Account"
            >
              (Gast)
            </span>
          )}

          {!isGuest && typeof playerLevel === 'number' && (
            <PlayerLevelBadge level={playerLevel} isGuest={false} size="xs" className="relative z-10 shrink-0" />
          )}

          {playerTitle && (
            <PlayerTitleBadge title={playerTitle} size="sm" className="relative z-10 shrink-0" />
          )}
        </div>

        {/* ZWEITE ZEILE (Unten): Kennzahlen / Statistiken */}
        <div
          className={
            isMatrixRow
              ? 'bg-slate-950/65 backdrop-blur-[1px] rounded-lg px-2 py-0.5 border border-white/10 text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]'
              : ''
          }
        >
          {stats ? (
            <LeaderboardStatRow
              activeTab={activeTab}
              viewMode={viewMode}
              stats={stats}
              gameMode={gameMode}
              darkMode={isMatrixRow ? true : darkMode}
              tournamentTag={tournamentTag}
            />
          ) : (
            <div className={`flex items-center justify-between pt-1.5 border-t text-[11px] sm:text-xs ${
              isMatrixRow
                ? 'border-white/15 text-slate-100'
                : darkMode
                ? 'border-slate-800/80 text-slate-300'
                : 'border-slate-200 text-slate-700'
            }`}>
              <span className={`font-bold ${primaryValueColor}`}>{primaryValue}</span>
              {subValue && (
                <span className={`text-[10px] opacity-80 ${isMatrixRow || darkMode ? 'text-slate-300' : 'text-slate-500'}`}>{subValue}</span>
              )}
              {tournamentTag && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30 shrink-0 ml-auto">
                  {tournamentTag}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LeaderboardCard;
