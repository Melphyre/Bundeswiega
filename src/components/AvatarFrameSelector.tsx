import React, { useState, useEffect, useMemo } from 'react';
import {
  AVATAR_FRAME_PATTERNS,
  FRAME_COLOR_SWATCHES,
  parseAvatarFrame,
  getAvatarFrameUnlockStatus,
  AvatarFrameOption,
  AvatarFrameUnlockContext
} from '../constants/cosmeticsConfig';
import { PlayerAvatar } from './PlayerAvatar';
import { isTestRoleUser } from '../utils/roleUtils';

export interface AvatarFrameSelectorProps {
  currentValue?: string | null;
  userLevel: number;
  userId?: string;
  unlockedContext?: AvatarFrameUnlockContext;
  avatarUrl?: string | null;
  playerName?: string;
  disabled?: boolean;
  onSave: (serialized: string) => Promise<void> | void;
  message?: string | null;
  darkMode?: boolean;
  isTestUser?: boolean;
}

export const AvatarFrameSelector: React.FC<AvatarFrameSelectorProps> = ({
  currentValue,
  userLevel,
  userId,
  unlockedContext,
  avatarUrl,
  playerName = 'Spieler',
  disabled = false,
  onSave,
  message,
  darkMode = true,
  isTestUser = false
}) => {
  const hasFullTestAccess = Boolean(
    isTestUser || unlockedContext?.isTestUser || isTestRoleUser(unlockedContext)
  );

  const effectiveContext: AvatarFrameUnlockContext = useMemo(
    () => ({
      ...unlockedContext,
      isTestUser: hasFullTestAccess
    }),
    [unlockedContext, hasFullTestAccess]
  );

  const initialParsed = parseAvatarFrame(currentValue);
  const [borderPattern, setBorderPattern] = useState<string>(initialParsed.pattern);
  const [borderColor, setBorderColor] = useState<string>(initialParsed.colorHex);

  useEffect(() => {
    const parsed = parseAvatarFrame(currentValue);
    setBorderPattern(parsed.pattern);
    setBorderColor(parsed.colorHex);
  }, [currentValue]);

  const swatches = FRAME_COLOR_SWATCHES;

  // Strikte Unabhängigkeit: prüft ausschließlich Profilbild-Rahmen-Status (Avatar-Quests & Avatar-Meilensteine)
  const frameEntries = useMemo(() => {
    return AVATAR_FRAME_PATTERNS.map((opt) => {
      const status = getAvatarFrameUnlockStatus(opt.id, userLevel, effectiveContext, hasFullTestAccess);
      return { opt, status };
    });
  }, [userLevel, effectiveContext, hasFullTestAccess, userId]);

  const selectableEntries = frameEntries.filter((e) => e.opt.id !== 'none');
  const unlockedCount = selectableEntries.filter((e) => e.status.unlocked).length;
  const totalSelectable = selectableEntries.length;

  const activeEntry =
    frameEntries.find((e) => e.opt.id === borderPattern) || frameEntries[0];
  const activePattern: AvatarFrameOption = activeEntry.opt;
  const activeColorSwatch =
    swatches.find((s) => s.hex.toLowerCase() === borderColor.toLowerCase()) || swatches[0];

  const handlePatternChange = (newPattern: string) => {
    if (disabled) return;
    const target = frameEntries.find((e) => e.opt.id === newPattern);
    if (!target || !target.status.unlocked) return;

    setBorderPattern(newPattern);
    const nextColor = borderColor || target.opt.defaultColorHex || '#3B82F6';
    const serialized = newPattern === 'none' ? 'none' : `${newPattern}:${nextColor}`;
    onSave(serialized);
  };

  const handleColorChange = (newHex: string) => {
    if (disabled || borderPattern === 'none') return;
    if (!activeEntry.status.unlocked && !hasFullTestAccess) return;
    setBorderColor(newHex);
    const serialized = `${borderPattern}:${newHex}`;
    onSave(serialized);
  };

  const previewFrame = borderPattern === 'none' ? 'none' : `${borderPattern}:${borderColor}`;

  return (
    <div className="space-y-4">
      {/* Live-Vorschau des Avatars mit dem gewählten Profilbild-Rahmen */}
      <div className={`p-4 pt-7 pb-5 rounded-xl border overflow-visible flex flex-col sm:flex-row items-center justify-between gap-4 ${
        darkMode ? 'bg-slate-900/90 border-slate-700/80' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center space-x-4 overflow-visible">
          <div className="py-3 px-4 shrink-0 overflow-visible">
            <PlayerAvatar
              url={avatarUrl}
              name={playerName}
              className="w-16 h-16 shadow-lg"
              avatar_frame={previewFrame}
            />
          </div>
          <div>
            <span className={`text-[10px] uppercase font-black tracking-wider block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Live-Vorschau Profilbild &amp; Rahmen:
            </span>
            <div className="text-sm font-black flex items-center space-x-2 pt-0.5">
              <span>{activePattern.icon} {activePattern.label}</span>
            </div>
            {borderPattern !== 'none' && (
              <span className={`text-[11px] font-semibold flex items-center space-x-1.5 ${darkMode ? 'text-amber-400' : 'text-amber-700'}`}>
                <span className="w-2.5 h-2.5 rounded-full inline-block shadow-sm" style={{ backgroundColor: borderColor }}></span>
                <span>Farbe: {activeColorSwatch.label} ({borderColor})</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs font-bold shrink-0">
          <span className={`px-2.5 py-1 rounded-lg border ${
            darkMode
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              : 'bg-amber-50 text-amber-800 border-amber-300'
          }`}>
            {borderPattern === 'none' ? 'Kein Rahmen aktiv' : 'Aktiv ausgerüstet'}
          </span>
        </div>
      </div>

      {/* Hauptbereich: Muster links, freie Swatch-Farbwahl rechts */}
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 p-4 sm:p-5 rounded-xl border ${
        darkMode ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-amber-200'
      }`}>
        {/* Linke Spalte: Muster-Auswahl */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <label className={`text-sm font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-800'}`}>✨ RAHMEN-ANIMATION / MUSTER:</label>
            <span className={`text-xs font-bold shrink-0 ${darkMode ? 'text-amber-400' : 'text-amber-700'}`}>
              {unlockedCount} / {totalSelectable} freigeschaltet
            </span>
          </div>

          <select
            value={borderPattern}
            onChange={(e) => handlePatternChange(e.target.value)}
            disabled={disabled}
            className={`w-full border rounded-lg p-3 font-bold cursor-pointer focus:border-amber-500 focus:outline-none transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-white'
                : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          >
            {frameEntries.map(({ opt, status }) => {
              const suffix =
                opt.id === 'none'
                  ? ''
                  : status.unlocked
                    ? ` ✅ (${opt.requiredQuestId ? `Quest Lv. ${opt.requiredLevel}` : `Level ${opt.requiredLevel}`})`
                    : ` 🔒 (${opt.requiredQuestId ? `Lv. ${opt.requiredLevel} • ${opt.questName} ${status.progress}/${status.target}` : `Ab Level ${opt.requiredLevel}`})`;
              return (
                <option
                  key={opt.id}
                  value={opt.id}
                  disabled={!status.unlocked}
                  className={darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}
                >
                  {opt.icon} {opt.label}{suffix}
                </option>
              );
            })}
          </select>

          {/* Erklärungstext zum aktuell gewählten Rahmen-Muster */}
          <div className={`text-xs p-3 rounded-lg border leading-relaxed min-h-[44px] ${
            darkMode
              ? 'text-slate-400 bg-slate-900/60 border-slate-800'
              : 'text-slate-600 bg-slate-50 border-slate-200'
          }`}>
            <span className={`font-bold ${darkMode ? 'text-slate-200' : 'text-slate-900'}`}>{activePattern.label}: </span>
            {activePattern.description}
          </div>
        </div>

        {/* Rechte Spalte: Freie Swatch-Farbwahl für ALLE Profilbild-Rahmen */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <label className={`text-sm font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-800'}`}>🎨 RAHMEN-FARBE (SWATCHES):</label>
            {borderPattern !== 'none' && (
              <span className={`text-xs font-bold shrink-0 ${darkMode ? 'text-teal-400' : 'text-teal-700'}`}>
                {activeColorSwatch.label}
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-2 p-1">
            {swatches.map((color) => {
              const isSelected = borderColor.toLowerCase() === color.hex.toLowerCase() && borderPattern !== 'none';
              const isDisabled = borderPattern === 'none' || disabled;

              return (
                <button
                  key={color.id}
                  type="button"
                  disabled={isDisabled}
                  style={{ backgroundColor: color.hex }}
                  onClick={() => handleColorChange(color.hex)}
                  title={isDisabled ? 'Wähle links zuerst ein Muster aus' : color.label}
                  className={`h-10 rounded-lg relative flex items-center justify-center transition-all border border-black/15 ${
                    isDisabled
                      ? 'opacity-30 cursor-not-allowed'
                      : 'hover:scale-105 active:scale-95 cursor-pointer shadow-sm'
                  } ${
                    isSelected
                      ? `ring-2 ring-offset-2 scale-105 z-10 shadow-md ${darkMode ? 'ring-white ring-offset-[#0f172a]' : 'ring-teal-600 ring-offset-white'}`
                      : ''
                  }`}
                >
                  {isSelected && (
                    <span className="text-white font-black text-sm drop-shadow-md">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className={`text-xs pt-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {borderPattern === 'none'
              ? 'Wähle links zuerst einen Profilbild-Rahmen, um die Farbe über die Swatches anzupassen.'
              : 'Freie Farbwahl aktiv: Jede Farbe steuert alle Profilbild-Rahmen dynamisch (--frame-color).'}
          </p>
        </div>
      </div>

      {/* Kompakte Übersicht aller Profilbild-Rahmen inkl. Quest-Fortschritt & strikt unabhängigem Status */}
      <div className={`p-4 rounded-xl border space-y-2.5 ${
        darkMode ? 'bg-[#0f172a]/80 border-slate-800' : 'bg-white border-amber-200'
      }`}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className={`text-xs font-black uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-800'}`}>
            🖼️ Alle Profilbild-Rahmen &amp; Quests (unabhängig von Namenskärtchen-Rahmen)
          </span>
          <span className={`text-[11px] font-bold ${darkMode ? 'text-amber-400' : 'text-amber-700'}`}>
            {unlockedCount} / {totalSelectable} freigeschaltet
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1 pt-1">
          {selectableEntries.map(({ opt, status }) => {
            const isActive = borderPattern === opt.id;
            const badgeColor = borderColor || opt.defaultColorHex || '#3B82F6';
            const cardFramePreview = `${opt.id}:${isActive ? badgeColor : (opt.defaultColorHex || '#3B82F6')}`;

            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled || !status.unlocked}
                onClick={() => handlePatternChange(opt.id)}
                className={`text-left p-2.5 rounded-lg border flex items-center gap-3 transition-all ${
                  isActive
                    ? (darkMode
                        ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/50 cursor-pointer'
                        : 'bg-amber-50 border-amber-500 ring-1 ring-amber-400/50 cursor-pointer')
                    : status.unlocked
                      ? (darkMode
                          ? 'bg-slate-900/70 border-slate-700 hover:border-amber-500/50 cursor-pointer'
                          : 'bg-slate-50 border-slate-200 hover:border-amber-400 cursor-pointer')
                      : (darkMode
                          ? 'bg-slate-900/35 border-slate-800/80 opacity-65 cursor-not-allowed'
                          : 'bg-slate-100/80 border-slate-200 opacity-65 cursor-not-allowed')
                }`}
              >
                <div className="shrink-0 py-1">
                  <PlayerAvatar
                    url={avatarUrl}
                    name={playerName}
                    className="w-9 h-9"
                    avatar_frame={cardFramePreview}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-xs font-bold truncate ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                      {opt.icon} {opt.label}
                    </span>
                    <span className={`text-[10px] font-black shrink-0 ${
                      status.unlocked
                        ? (darkMode ? 'text-emerald-400' : 'text-emerald-700')
                        : (darkMode ? 'text-slate-400' : 'text-slate-500')
                    }`}>
                      {status.unlocked ? '✅ Frei' : '🔒 Gesperrt'}
                    </span>
                  </div>
                  <div className={`text-[10px] leading-snug line-clamp-2 mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    {opt.requiredQuestId ? (
                      <>
                        <span className={`font-semibold ${darkMode ? 'text-amber-400/90' : 'text-amber-700'}`}>
                          Lv. {opt.requiredLevel} · {opt.questName}:
                        </span>{' '}
                        {opt.questTitle}
                        {!status.unlocked && (
                          <span className={`ml-1 font-bold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                            ({status.progress}/{status.target})
                          </span>
                        )}
                      </>
                    ) : (
                      <span>Meilenstein Level {opt.requiredLevel}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback / Statusmeldung */}
      {message && (
        <p className={`text-xs font-bold p-3 rounded-xl border animate-in fade-in ${
          message.startsWith('✅')
            ? (darkMode ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-300 text-emerald-700')
            : (darkMode ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-red-50 border-red-300 text-red-700')
        }`}>
          {message}
        </p>
      )}
    </div>
  );
};

export default AvatarFrameSelector;
