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

          <div className="flex flex-wrap gap-1.5 p-0.5">
            {swatches.map((color) => {
              const isSelected = borderColor.toLowerCase() === color.hex.toLowerCase() && borderPattern !== 'none';
              const isDisabled = borderPattern === 'none' || disabled;

              return (
                <button
                  key={color.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleColorChange(color.hex)}
                  title={isDisabled ? 'Wähle links zuerst ein Muster aus' : color.label}
                  className={`relative px-2 py-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 transition-all focus:outline-none ${
                    isSelected
                      ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-500/15'
                      : darkMode
                      ? 'border-slate-700 bg-slate-900/70 hover:bg-slate-800'
                      : 'border-gray-300 bg-white hover:bg-gray-50'
                  } ${isDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/25 dark:border-white/30 shrink-0"
                    style={{ background: color.hex }}
                  />
                  <span className="whitespace-nowrap">{color.label}</span>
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
