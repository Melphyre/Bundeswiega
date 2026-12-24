import React from 'react';
import { Player, Round } from '../../types';
import { PLAYER_COLORS } from '../constants';
import VerticalText from './VerticalText';
import { PlayerNameTag } from './PlayerNameTag';
import PlayerTitleBadge from './PlayerTitleBadge';
import PlayerAvatar from './PlayerAvatar';
import { SurfaceBackgroundLayer, getSurfaceContainerBorderStyle } from './SurfaceBackgroundLayer';
import { SurfaceUnlockContext, resolveEffectiveSurfaceDesign } from '../utils/surfaceUnlockUtils';
import { ActiveQuest, ActiveEffect } from '../types/worldOfWiegen';
import { getQuestById } from '../constants/worldOfWiegenQuests';

interface GameTableProps {
  showInputs?: boolean;
  players: Player[];
  rounds: Round[];
  darkMode: boolean;
  currentRoundResults: Record<string, string>;
  setCurrentRoundResults: (val: Record<string, string>) => void;
  playerAccountLinks?: Record<string, {
    userId: string;
    userName: string;
    imageUrl?: string | null;
    name_bg_color?: string | null;
    name_glow?: string | null;
    avatar_frame?: string | null;
    ingame_column_theme?: string | null;
  }>;
  getPlayerTitle?: (playerNameOrId?: string, playerObj?: Player) => string | undefined;
  getPlayerNameBgColor?: (playerNameOrId?: string, playerObj?: Player) => string | undefined;
  getPlayerNameGlow?: (playerNameOrId?: string, playerObj?: Player) => string | undefined;
  getPlayerAvatarFrame?: (playerNameOrId?: string, playerObj?: Player) => string | undefined;
  getPlayerColumnTheme?: (playerNameOrId?: string, playerObj?: Player) => string | undefined;
  currentUserId?: string;
  currentUserUnlockCtx?: SurfaceUnlockContext | null;
  worldOfWiegenActive?: boolean;
  activeQuests?: ActiveQuest[];
  activeEffects?: ActiveEffect[];
  onOpenQuestlog?: () => void;
  scaleActivePlayerIndex?: number | null;
  onSelectScaleTargetPlayer?: (playerIndex: number) => void;
  onScaleInputFocusChange?: (focused: boolean) => void;
  weightSources?: Record<string, 'scale' | 'manual'>;
  onManualWeightChange?: (playerId: string, value: string) => void;
  onClearPlayerWeight?: (playerId: string) => void;
}

export const GameTable: React.FC<GameTableProps> = ({
  showInputs = false,
  players,
  rounds,
  darkMode,
  currentRoundResults,
  setCurrentRoundResults,
  playerAccountLinks,
  getPlayerTitle,
  getPlayerNameBgColor,
  getPlayerNameGlow,
  getPlayerAvatarFrame,
  getPlayerColumnTheme,
  currentUserId,
  currentUserUnlockCtx,
  worldOfWiegenActive = false,
  activeQuests = [],
  activeEffects = [],
  onOpenQuestlog,
  scaleActivePlayerIndex = null,
  onSelectScaleTargetPlayer,
  onScaleInputFocusChange,
  weightSources,
  onManualWeightChange,
  onClearPlayerWeight
}) => {
  const resolveColumnDesign = (p: Player) => {
    const accountLink = playerAccountLinks?.[p.id];
    const pUserId = p.userId || accountLink?.userId;
    const rawTheme =
      (getPlayerColumnTheme
        ? getPlayerColumnTheme(pUserId || p.id, p) || getPlayerColumnTheme(p.name, p)
        : undefined) ||
      (p as any).ingame_column_theme ||
      accountLink?.ingame_column_theme;

    const isCurrentUser = Boolean(
      currentUserId &&
        currentUserUnlockCtx &&
        (pUserId === currentUserId || p.id === currentUserId)
    );
    const unlockCtx = isCurrentUser ? currentUserUnlockCtx : null;
    const resolved = resolveEffectiveSurfaceDesign('column', rawTheme, unlockCtx);
    const hasColTheme = resolved.parsedEffective.isActive;
    const colBorderStyle = hasColTheme
      ? getSurfaceContainerBorderStyle(resolved.effectiveKey, 'column', darkMode)
      : undefined;
    return {
      accountLink,
      pUserId,
      designKey: resolved.effectiveKey,
      hasColTheme,
      isMatrixCol: hasColTheme && resolved.parsedEffective.animationId === 'matrix',
      colBorderStyle,
      unlockCtx,
    };
  };

  const headBorderCls = darkMode ? 'border-b border-white/20' : 'border-b border-gray-700/20';
  const rowBorderCls = darkMode ? 'border-b border-white/10' : 'border-b border-gray-700/10';

  return (
    <div className={`p-2 md:p-4 rounded-3xl ${darkMode ? 'bg-slate-900/85 border-black text-white' : 'bg-white/90 border-black text-gray-900'} backdrop-blur-md border-2 shadow-lg overflow-x-auto w-full mb-6`}>
      {/* World of Wiegen Live Status Banner */}
      {worldOfWiegenActive && (
        <div className="mb-3 p-2.5 px-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center space-x-2">
            <span className="text-base animate-pulse">⚔️</span>
            <span className="font-black text-amber-600 dark:text-amber-400">World of Wiegen</span>
            {activeEffects.length > 0 && (
              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                <span>✨ {activeEffects.length} {activeEffects.length === 1 ? 'Effekt aktiv' : 'Effekte aktiv'}</span>
              </span>
            )}
            {activeQuests.length > 0 && (
              <span className="hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <span>📜 {activeQuests.filter(q => q.status === 'active').length} Quests</span>
              </span>
            )}
          </div>
          {onOpenQuestlog && (
            <button
              type="button"
              onClick={onOpenQuestlog}
              className="px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-black shadow-sm active:scale-95 transition-all cursor-pointer flex items-center space-x-1"
            >
              <span>📜 Questlog &amp; Effekte</span>
            </button>
          )}
        </div>
      )}

      <table className={`w-full text-[10px] md:text-xs text-left border-separate border-spacing-0 min-w-[320px] ${darkMode ? 'text-white' : 'text-gray-900'}`}>
        <thead>
          <tr className="font-black">
            <th className={`py-2 px-1 align-bottom ${headBorderCls}`}>RND</th>
            {players.map((p, idx) => {
              const { accountLink, pUserId, designKey, hasColTheme, colBorderStyle, unlockCtx } = resolveColumnDesign(p);
              const avatarUrl = p.avatar_url || p.imageUrl || accountLink?.imageUrl || (accountLink as any)?.avatar_url;
              const resolvedTitle = (getPlayerTitle ? (getPlayerTitle(pUserId || p.id, p) || getPlayerTitle(p.name, p)) : undefined) || p.title || undefined;
              const resolvedNameBg = (getPlayerNameBgColor ? (getPlayerNameBgColor(pUserId || p.id, p) || getPlayerNameBgColor(p.name, p)) : undefined) || p.name_bg_color || accountLink?.name_bg_color;
              const resolvedNameGlow = (getPlayerNameGlow ? (getPlayerNameGlow(pUserId || p.id, p) || getPlayerNameGlow(p.name, p)) : undefined) || p.name_glow || accountLink?.name_glow;
              const resolvedAvatarFrame = (getPlayerAvatarFrame ? (getPlayerAvatarFrame(pUserId || p.id, p) || getPlayerAvatarFrame(p.name, p)) : undefined) || (p as any).avatar_frame || accountLink?.avatar_frame;

              const isScaleTarget = showInputs && !p.isDisqualified && scaleActivePlayerIndex === idx;
              const canSelectScale = Boolean(showInputs && onSelectScaleTargetPlayer && !p.isDisqualified);

              return (
                <th
                  key={p.id}
                  onClick={() => {
                    if (canSelectScale) onSelectScaleTargetPlayer?.(idx);
                  }}
                  title={canSelectScale ? `Waagenziel auf ${p.name} setzen` : p.name}
                  style={hasColTheme ? colBorderStyle : undefined}
                  className={`relative text-center p-1.5 align-top transition-all rounded-t-xl ${headBorderCls} ${
                    canSelectScale ? 'cursor-pointer select-none' : ''
                  } ${
                    isScaleTarget
                      ? darkMode
                        ? 'bg-teal-500/15 ring-2 ring-inset ring-teal-400/70'
                        : 'bg-teal-50 ring-2 ring-inset ring-teal-500/70'
                      : ''
                  }`}
                >
                  {hasColTheme && (
                    <SurfaceBackgroundLayer
                      designKey={designKey}
                      surface="column"
                      darkMode={darkMode}
                      unlockContext={unlockCtx}
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center space-y-1.5 min-w-[66px] max-w-[92px] md:max-w-[112px] mx-auto overflow-visible">
                    {isScaleTarget && (
                      <span className="text-[9px] font-black uppercase tracking-wider text-teal-600 dark:text-teal-300 whitespace-nowrap">
                        ⚖️ Ziel
                      </span>
                    )}
                    {/* Spielertitel über dem Profilbild (nur wenn belegt) */}
                    {resolvedTitle && (
                      <div className="flex justify-center w-full min-h-[18px] items-center">
                        <PlayerTitleBadge
                          title={resolvedTitle}
                          size="sm"
                          showIcon={true}
                          className="text-[9px] py-0.5 px-1 max-w-[82px] justify-center shadow-sm"
                        />
                      </div>
                    )}

                    {/* Profilbild / Avatar (mit unknown.svg Fallback und onError + Avatar Frame) */}
                    <PlayerAvatar
                      url={avatarUrl}
                      avatar_url={avatarUrl}
                      avatar_frame={resolvedAvatarFrame}
                      name={p.name}
                      className="w-8 h-8 border-2 flex-shrink-0 shadow-sm"
                      style={{ borderColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}
                    />

                    {/* Namenskärtchen horizontal einzeilig mit truncate (kein vertikales Buchstaben-Umbrechen) */}
                    <div className="flex justify-center w-full my-0.5 px-0.5 min-w-0 max-w-full">
                      <PlayerNameTag
                        name={p.name}
                        colorKey={resolvedNameBg}
                        glowKey={resolvedNameGlow}
                        vertical={false}
                        className="text-[10px] md:text-xs font-black shadow-sm tracking-tight max-w-full whitespace-nowrap"
                      />
                    </div>

                    {/* World of Wiegen Quest Badge */}
                    {worldOfWiegenActive && (() => {
                      const activeQ = activeQuests.find(q => q.playerId === p.id && q.status === 'active');
                      if (!activeQ) return null;
                      const qDef = getQuestById(activeQ.questId);
                      const isChamp = activeQ.pool === 'championswieg';
                      return (
                        <button
                          type="button"
                          onClick={onOpenQuestlog}
                          title={`Quest: ${qDef?.name || activeQ.questId} [${isChamp ? '👑 Championswieg' : '🤝 Kreiswiega'}] • ${activeQ.progressText}`}
                          className={`mt-1 px-1 py-0.5 rounded-full text-[8px] font-bold border hover:scale-105 active:scale-95 transition-all flex items-center space-x-0.5 max-w-[56px] cursor-pointer ${
                            isChamp
                              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40'
                              : 'bg-teal-500/20 text-teal-600 dark:text-teal-400 border-teal-500/40'
                          }`}
                        >
                          <span className="text-[9px]">{isChamp ? '👑' : '🤝'}</span>
                          <span className="truncate">{qDef?.shortTitle || 'Quest'}</span>
                        </button>
                      );
                    })()}

                    {/* World of Wiegen Player Effects */}
                    {worldOfWiegenActive && (() => {
                      const pEffects = activeEffects.filter(eff => {
                        if (!eff.targetPlayerIds || eff.targetPlayerIds.length === 0) return true; // affects all
                        return eff.targetPlayerIds.includes(p.id);
                      });
                      if (pEffects.length === 0) return null;
                      return (
                        <div className="flex items-center space-x-1 justify-center flex-wrap pt-0.5" title="Aktive Effekte auf diesen Spieler">
                          {pEffects.slice(0, 3).map(eff => (
                            <span key={eff.id} title={`${eff.name} [${eff.effectId}]: ${eff.description}`} className="text-[10px] cursor-pointer" onClick={onOpenQuestlog}>
                              {eff.icon}
                            </span>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </th>
              );
            })}
            <th className={`py-2 text-right px-1 align-bottom ${headBorderCls}`}>ZIEL</th>
          </tr>
        </thead>
        <tbody>
          {rounds.map((r, i) => (
            <tr key={i}>
              <td className={`py-2 px-1 opacity-70 font-bold ${rowBorderCls}`}>#{i+1}</td>
              {players.map(p => {
                const { designKey, hasColTheme, isMatrixCol, colBorderStyle, unlockCtx } = resolveColumnDesign(p);
                const v = r.results[p.id];
                const tg = r.isFinal ? r.individualTargets?.[p.id] : r.targetWeight;
                const dist = v !== undefined && tg !== undefined ? Math.abs(v - tg) : null;
                const isLastRow = !showInputs && i === rounds.length - 1;
                return (
                  <td
                    key={p.id}
                    style={hasColTheme ? colBorderStyle : undefined}
                    className={`relative overflow-hidden text-center py-2 transition-all ${rowBorderCls} ${isLastRow ? 'rounded-b-xl' : ''}`}
                  >
                    {hasColTheme && (
                      <SurfaceBackgroundLayer
                        designKey={designKey}
                        surface="column"
                        darkMode={darkMode}
                        unlockContext={unlockCtx}
                      />
                    )}
                    <div
                      className={`relative z-10 inline-block ${
                        isMatrixCol
                          ? 'bg-black/65 border border-white/10 rounded-md px-1.5 py-0.5 text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]'
                          : hasColTheme
                          ? darkMode
                            ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                            : '[text-shadow:0_1px_2px_rgba(255,255,255,0.85)]'
                          : ''
                      }`}
                    >
                      <div className="font-bold">{v !== undefined ? `${v}g` : '-'}</div>
                      {dist !== null && (
                        <div className={`text-[8px] md:text-[10px] ${
                          dist === 0
                            ? `${isMatrixCol || darkMode ? 'text-emerald-300' : 'text-emerald-700'} font-black`
                            : dist > 50
                              ? `${isMatrixCol || darkMode ? 'text-red-300' : 'text-red-700'} font-black`
                              : hasColTheme
                                ? (isMatrixCol || darkMode ? 'text-white/90 font-semibold' : 'text-black/80 font-semibold')
                                : (darkMode ? 'text-white/40' : 'text-black/40')
                        }`}>
                          {dist === 0 ? '🎯' : `+${dist}`}
                        </div>
                      )}
                    </div>
                  </td>
                );
              })}
              <td className={`py-2 text-right font-black px-1 ${rowBorderCls}`}>{r.isFinal ? 'FIN' : `${r.targetWeight}g`}</td>
            </tr>
          ))}
          {showInputs && (
            <tr className={`${darkMode ? 'bg-brand/20' : 'bg-brand/5'}`}>
              <td className="py-3 font-bold text-brand italic px-1">Akt.</td>
              {players.map((p, idx) => {
                const { designKey, hasColTheme, colBorderStyle, unlockCtx } = resolveColumnDesign(p);
                const isScaleTarget = !p.isDisqualified && scaleActivePlayerIndex === idx;
                return (
                  <td
                    key={p.id}
                    onClick={() => {
                      if (onSelectScaleTargetPlayer && !p.isDisqualified) {
                        onSelectScaleTargetPlayer(idx);
                      }
                    }}
                    style={hasColTheme ? colBorderStyle : undefined}
                    className={`relative overflow-hidden rounded-b-xl text-center p-1 ${
                      isScaleTarget
                        ? darkMode
                          ? 'bg-teal-500/15'
                          : 'bg-teal-50'
                        : ''
                    }`}
                  >
                    {hasColTheme && (
                      <SurfaceBackgroundLayer
                        designKey={designKey}
                        surface="column"
                        darkMode={darkMode}
                        unlockContext={unlockCtx}
                      />
                    )}
                    <div className="relative z-10">
                      {!p.isDisqualified ? (() => {
                        const rawVal = currentRoundResults[p.id] || '';
                        const hasVal = rawVal.trim() !== '';
                        const source = hasVal ? weightSources?.[p.id] : undefined;
                        return (
                          <div className="flex flex-col items-center gap-0.5">
                            <div className="relative inline-flex items-center">
                              <input
                                type="number"
                                min="0"
                                data-player-weight-input={p.id}
                                value={rawVal}
                                onFocus={() => {
                                  onSelectScaleTargetPlayer?.(idx);
                                  onScaleInputFocusChange?.(true);
                                }}
                                onBlur={() => onScaleInputFocusChange?.(false)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectScaleTargetPlayer?.(idx);
                                }}
                                onChange={(e) => {
                                  if (onManualWeightChange) {
                                    onManualWeightChange(p.id, e.target.value);
                                  } else {
                                    setCurrentRoundResults({ ...currentRoundResults, [p.id]: e.target.value });
                                  }
                                }}
                                className={`w-12 md:w-16 p-1 ${hasVal && onClearPlayerWeight ? 'pr-4 md:pr-5' : ''} rounded border-2 ${
                                  isScaleTarget
                                    ? darkMode
                                      ? 'border-teal-400 bg-slate-800 text-white ring-2 ring-teal-400/50'
                                      : 'border-teal-600 bg-white text-black ring-2 ring-teal-500/40'
                                    : darkMode
                                    ? 'border-brand/60 bg-slate-800 text-white'
                                    : 'border-brand/40 bg-white text-black'
                                } text-center font-black tabular-nums`}
                                placeholder="g"
                              />
                              {hasVal && onClearPlayerWeight && (
                                <button
                                  type="button"
                                  aria-label={`Wert für ${p.name} löschen`}
                                  title="Wert löschen"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onClearPlayerWeight(p.id);
                                  }}
                                  className={`absolute right-0.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 md:w-4 md:h-4 rounded-full flex items-center justify-center text-[9px] md:text-[10px] font-black leading-none cursor-pointer transition-colors ${
                                    darkMode
                                      ? 'text-white/70 hover:bg-white/20 hover:text-white'
                                      : 'text-black/50 hover:bg-black/15 hover:text-black'
                                  }`}
                                >
                                  ×
                                </button>
                              )}
                            </div>
                            {source && (
                              <span
                                className={`text-[8px] font-bold leading-none tracking-tight whitespace-nowrap ${
                                  source === 'scale'
                                    ? darkMode
                                      ? 'text-teal-300'
                                      : 'text-teal-700'
                                    : darkMode
                                    ? 'text-slate-300/80'
                                    : 'text-slate-600'
                                }`}
                              >
                                {source === 'scale' ? '⚖️ Waage' : 'Manuell'}
                              </span>
                            )}
                          </div>
                        );
                      })() : (
                        <div className="text-center opacity-30">💀</div>
                      )}
                    </div>
                  </td>
                );
              })}
              <td className="py-3 text-right font-black opacity-30 px-1">---</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default GameTable;
