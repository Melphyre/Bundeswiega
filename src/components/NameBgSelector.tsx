import React, { useState, useEffect } from 'react';
import {
  NameBgColorId,
  NameBgAnimationId,
  NAME_BG_COLORS,
  NAME_BG_ANIMATIONS,
  parseNameBg,
  getUnlockedColors,
  getUnlockedAnimations,
  isColorUnlocked,
  NameBgColorOption,
  NameBgAnimationOption
} from '../constants/nameTagConfig';
import { PlayerNameTag } from './PlayerNameTag';

export interface NameBgSelectorProps {
  currentValue?: string | null;
  userLevel: number;
  userId?: string;
  unlockedContext?: {
    completedQuestIds?: string[];
    achievementsCount?: number;
    standardWins?: number;
    unlockedColors?: string[];
    unlockedPatterns?: string[];
    pokerFaceCount?: number;
    questProgresses?: any[];
    myGameData?: any[];
    myAchievementsData?: any[];
    userId?: string;
    isTestUser?: boolean;
  };
  playerName?: string;
  activeGlow?: string | null;
  disabled?: boolean;
  onSave: (newColorId: NameBgColorId, newAnimationId: NameBgAnimationId, serialized: string) => Promise<void> | void;
  message?: string | null;
  darkMode?: boolean;
  isTestUser?: boolean;
}

export const NameBgSelector: React.FC<NameBgSelectorProps> = ({
  currentValue,
  userLevel,
  userId,
  unlockedContext,
  playerName = 'Spieler',
  activeGlow,
  disabled = false,
  onSave,
  message,
  darkMode = true,
  isTestUser = false
}) => {
  // Parsen des initialen Werts
  const initialParsed = parseNameBg(currentValue);
  const [selectedColor, setSelectedColor] = useState<NameBgColorId>(initialParsed.colorId);
  const [selectedAnimation, setSelectedAnimation] = useState<NameBgAnimationId>(initialParsed.animationId);

  // Synchronisation bei externen Prop-Änderungen
  useEffect(() => {
    const parsed = parseNameBg(currentValue);
    setSelectedColor(parsed.colorId);
    setSelectedAnimation(parsed.animationId);
  }, [currentValue]);

  const effectiveUnlockedContext = {
    ...unlockedContext,
    userId: userId || unlockedContext?.userId,
    isTestUser: Boolean(isTestUser || unlockedContext?.isTestUser)
  };

  // Freigeschaltete Animationen und Farben
  const unlockedAnimations: NameBgAnimationOption[] = getUnlockedAnimations(userLevel, effectiveUnlockedContext);
  const unlockedColors: NameBgColorOption[] = getUnlockedColors(userLevel, effectiveUnlockedContext);

  // Echte Animationen/Muster (außer dem Standard "Keine")
  const totalSpecialAnimationsCount = NAME_BG_ANIMATIONS.filter(a => a.id !== 'none').length;
  const unlockedSpecialAnimations = unlockedAnimations.filter(a => a.id !== 'none');
  const hasUnlockedAnimations = unlockedSpecialAnimations.length > 0;

  // Swatches für das Grid: Nur noch freigeschaltete Farben rendern (gesperrte Farben komplett ausblenden)
  const displayColors = unlockedColors;

  // Falls die aktuell gespeicherte Farbe oder Animation noch nicht freigeschaltet ist, Fallback auf freigeschaltete
  const activeColorMatch = unlockedColors.find(c => c.id === selectedColor) || unlockedColors[0] || NAME_BG_COLORS[0];
  const activeAnimMatch = unlockedAnimations.find(a => a.id === selectedAnimation) || unlockedAnimations[0] || NAME_BG_ANIMATIONS[0];

  const handleColorChange = (newColorId: NameBgColorId) => {
    if (disabled) return;
    setSelectedColor(newColorId);
    const animToUse = hasUnlockedAnimations ? selectedAnimation : 'none';
    const serialized = `${newColorId}:${animToUse}`;
    onSave(newColorId, animToUse, serialized);
  };

  const handleAnimationChange = (newAnimId: NameBgAnimationId) => {
    if (disabled) return;
    setSelectedAnimation(newAnimId);
    const serialized = `${selectedColor}:${newAnimId}`;
    onSave(selectedColor, newAnimId, serialized);
  };

  const effectiveAnimation = hasUnlockedAnimations ? selectedAnimation : 'none';
  const previewSerialized = `${selectedColor}:${effectiveAnimation}`;

  return (
    <div className="space-y-4">
      {/* 1. Live-Vorschau des Spielernamens */}
      <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
        darkMode ? 'bg-slate-900/80 border-slate-700/80' : 'bg-white border-slate-200'
      }`}>
        <div className="flex flex-col items-center sm:items-start gap-2.5">
          <span className={`text-[10px] uppercase font-black tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            Live-Vorschau Namensschild:
          </span>
          <div className="pt-4 pb-2 px-2">
            <PlayerNameTag
              name={playerName}
              colorKey={previewSerialized}
              glowKey={activeGlow}
              className="text-base sm:text-lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5 text-[11px] font-bold">
          <span className={`px-2 py-0.5 rounded-md border ${
            darkMode
              ? 'bg-teal-500/15 text-teal-400 border-teal-500/30'
              : 'bg-teal-50 text-teal-700 border-teal-300'
          }`}>
            Farbe: {activeColorMatch.label}
          </span>
          {hasUnlockedAnimations && (
            <span className={`px-2 py-0.5 rounded-md border ${
              darkMode
                ? 'bg-purple-500/15 text-purple-400 border-purple-500/30'
                : 'bg-purple-50 text-purple-700 border-purple-300'
            }`}>
              Muster: {activeAnimMatch.label}
            </span>
          )}
        </div>
      </div>

      {/* 2. Decoupled Auswahl: Dropdown (Animation) nur wenn mindestens eine freigeschaltet ist, neben Swatches */}
      <div className={hasUnlockedAnimations ? "grid grid-cols-1 md:grid-cols-2 gap-4 items-start" : "w-full"}>
        {/* SPALTE LINKS: Dropdown-Box für Animation / Muster (nur eingeblendet bei freigeschalteter Animation) */}
        {hasUnlockedAnimations && (
          <div className={`p-3.5 rounded-xl border space-y-2.5 ${
            darkMode ? 'bg-slate-900/40 border-purple-500/30' : 'bg-purple-50/60 border-purple-200'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <label className={`text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 ${
                darkMode ? 'text-purple-400' : 'text-purple-700'
              }`}>
                <span>✨ Animation / Muster:</span>
              </label>
              <span className={`text-[10px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                {unlockedSpecialAnimations.length} von {totalSpecialAnimationsCount} frei
              </span>
            </div>

            <select
              value={selectedAnimation}
              onChange={(e) => handleAnimationChange(e.target.value as NameBgAnimationId)}
              disabled={disabled}
              className={`w-full p-2.5 rounded-xl border-2 font-bold text-sm cursor-pointer transition-all ${
                darkMode
                  ? 'border-purple-500/40 bg-slate-900 text-white focus:border-purple-400'
                  : 'border-purple-300 bg-white text-slate-900 focus:border-purple-500'
              }`}
            >
              {unlockedAnimations.map((anim) => (
                <option key={anim.id} value={anim.id}>
                  {anim.icon} {anim.label}
                </option>
              ))}
            </select>

            {/* Erklärungstext zum aktuell gewählten Muster */}
            <div className={`text-[11px] leading-relaxed min-h-[36px] p-2.5 rounded-lg border ${
              darkMode
                ? 'bg-slate-950/60 border-purple-500/20 text-slate-300'
                : 'bg-white border-purple-200 text-slate-700'
            }`}>
              <span className={`font-bold ${darkMode ? 'text-purple-300' : 'text-purple-700'}`}>
                {activeAnimMatch.icon} {activeAnimMatch.label}:{' '}
              </span>
              {activeAnimMatch.description}
            </div>
          </div>
        )}

        {/* SPALTE RECHTS (Direkt daneben oder volle Breite): Visuelle Auswahlbox (Farbkästchen / Swatches) */}
        <div className={`p-3.5 rounded-xl border space-y-2.5 ${
          darkMode ? 'bg-slate-900/40 border-teal-500/30' : 'bg-teal-50/60 border-teal-200'
        }`}>
          <div className="flex items-center justify-between gap-2">
            <label className={`text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 ${
              darkMode ? 'text-teal-400' : 'text-teal-700'
            }`}>
              <span>🎨 Wählbare Farben (Swatches):</span>
            </label>
            <span className={`text-[10px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              {unlockedColors.length} von {NAME_BG_COLORS.length} frei
            </span>
          </div>

          {/* Grid der Farbkärtchen */}
          <div className={`grid gap-2 p-1.5 max-h-[170px] overflow-y-auto ${
            hasUnlockedAnimations
              ? 'grid-cols-5 sm:grid-cols-6 md:grid-cols-5 lg:grid-cols-8'
              : 'grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12'
          }`}>
            {displayColors.map((col) => {
              const isSelected = selectedColor === col.id;
              const isNone = col.id === 'none';
              const tooltipText = isNone ? 'Kein Hintergrund' : `${col.label} (Freigeschaltet)`;

              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleColorChange(col.id)}
                  disabled={disabled}
                  title={tooltipText}
                  className={`group relative h-9 w-9 rounded-xl flex items-center justify-center transition-all transform hover:scale-110 active:scale-95 cursor-pointer focus:outline-none ${
                    isSelected
                      ? 'ring-2 ring-offset-2 ring-teal-500 scale-105 z-10 shadow-lg opacity-100'
                      : 'hover:opacity-95 opacity-85'
                  } ${
                    darkMode ? 'ring-offset-slate-900' : 'ring-offset-white'
                  }`}
                  style={{
                    backgroundColor: isNone ? (darkMode ? 'rgba(30,41,59,0.7)' : '#f8fafc') : col.bgHex,
                    border: isNone
                      ? '2px dashed rgba(150, 150, 150, 0.6)'
                      : `2px solid ${col.borderHex || 'rgba(0,0,0,0.18)'}`
                  }}
                >
                  {isNone ? (
                    <span className="text-xs">🚫</span>
                  ) : isSelected ? (
                    <span
                      className="font-black text-xs leading-none drop-shadow-md"
                      style={{ color: col.textHex }}
                    >
                      ✓
                    </span>
                  ) : null}

                  {/* Tooltip on hover (nur Desktop/Maus, damit er auf Touchscreens keine Kacheln verdeckt) */}
                  <span className="pointer-events-none hidden sm:block absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-950 px-2 py-1 text-[10px] font-bold text-white opacity-0 shadow-xl transition-opacity group-hover:opacity-100 z-50 border border-slate-700">
                    {tooltipText}
                  </span>
                </button>
              );
            })}
          </div>

          <p className={`text-[11px] pt-0.5 flex items-center justify-between gap-2 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            <span>Klicke auf ein Kästchen, um die Farbe zu wechseln</span>
            <span className={`font-bold shrink-0 ${darkMode ? 'text-teal-400' : 'text-teal-700'}`}>{activeColorMatch.label}</span>
          </p>
        </div>
      </div>

      {/* 3. Feedback / Statusmeldung */}
      {message && (
        <p className={`text-xs font-bold animate-in fade-in p-2.5 rounded-xl border ${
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

export default NameBgSelector;
