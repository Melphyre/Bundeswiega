import React, { useState, useEffect } from 'react';
import {
  NameBorderPatternId,
  NameBgColorId,
  NAME_BORDER_PATTERNS,
  NAME_BORDER_COLORS,
  parseNameBorder,
  NameBorderPatternOption
} from '../constants/nameTagConfig';
import { PlayerNameTag } from './PlayerNameTag';
import { getUserQuestCounters, UserQuestCounters } from '../utils/questEvaluator';
import { isTestRoleUser } from '../utils/roleUtils';

export interface NameBorderSelectorProps {
  currentValue?: string | null;
  userLevel: number;
  userQuests?: UserQuestCounters;
  userId?: string;
  unlockedContext?: {
    completedQuestIds?: string[];
    achievementsCount?: number;
    standardWins?: number;
    unlockedColors?: string[];
    userQuests?: UserQuestCounters;
    questProgresses?: any[];
    myGameData?: any[];
    myAchievementsData?: any[];
    isTestUser?: boolean;
  };
  playerName?: string;
  activeBg?: string | null;
  disabled?: boolean;
  onSave: (newPattern: NameBorderPatternId, newColorId: NameBgColorId, serialized: string) => Promise<void> | void;
  message?: string | null;
  darkMode?: boolean;
  isTestUser?: boolean;
}

export const NameBorderSelector: React.FC<NameBorderSelectorProps> = ({
  currentValue,
  userLevel,
  userQuests,
  userId,
  unlockedContext,
  playerName = 'Spieler',
  activeBg,
  disabled = false,
  onSave,
  message,
  darkMode = true,
  isTestUser = false
}) => {
  // Parsen des initialen Werts
  const initialParsed = parseNameBorder(currentValue);
  const [borderPattern, setBorderPattern] = useState<NameBorderPatternId>(
    initialParsed.patternId === 'none' ? 'simple' : initialParsed.patternId
  );
  const [selectedColor, setSelectedColor] = useState<string>(initialParsed.colorId);

  const hasFullTestAccess = Boolean(
    isTestUser || unlockedContext?.isTestUser || isTestRoleUser(unlockedContext)
  );

  // Kumulierte Zähler über alle Spiele für die gestaffelten Quests
  const effectiveQuests: UserQuestCounters =
    userQuests ||
    unlockedContext?.userQuests ||
    getUserQuestCounters(
      userId,
      unlockedContext?.questProgresses,
      unlockedContext?.myGameData,
      unlockedContext?.myAchievementsData
    );

  // Einheitliche Rahmen-Stile aus zentraler FRAME_STYLES-Quelle (über NAME_BORDER_PATTERNS), mit eigenen Namenskärtchen-Quests
  const borderPatterns = NAME_BORDER_PATTERNS.map((pat) => {
    const metricCount = pat.questMetric ? Number((effectiveQuests as any)[pat.questMetric] || 0) : 0;
    const target = pat.target || 0;
    const qpMatch = pat.requiredQuestId && Array.isArray(unlockedContext?.questProgresses)
      ? unlockedContext!.questProgresses!.find((q: any) => q.quest_id === pat.requiredQuestId)
      : undefined;
    const questCompleted = pat.requiredQuestId
      ? Boolean(unlockedContext?.completedQuestIds?.includes(pat.requiredQuestId)) || Boolean(qpMatch?.is_completed)
      : false;
    const unlocked =
      pat.id === 'none'
        ? true
        : hasFullTestAccess ||
          (questCompleted && userLevel >= pat.minLevel) ||
          (pat.questMetric && target > 0
            ? userLevel >= pat.minLevel && metricCount >= target
            : userLevel >= pat.minLevel);

    return {
      id: pat.id,
      name: pat.name,
      icon: pat.icon,
      minLevel: pat.minLevel,
      unlocked,
      progress: target > 0 ? Math.min(target, questCompleted ? target : metricCount) : undefined,
      target: target > 0 ? target : undefined,
      questTitle: pat.questTitle,
      description: pat.description
    };
  });

  // Farb-Swatches aus zentraler Konfiguration NAME_BORDER_COLORS (mit identischer Freischalt-Logik)
  const swatches = NAME_BORDER_COLORS.map((s) => {
    const metricCount = s.questMetric ? (effectiveQuests[s.questMetric] || 0) : 0;
    const target = s.target || 0;
    const unlocked =
      hasFullTestAccess || s.minLevel === 0
        ? true
        : s.questMetric
          ? userLevel >= s.minLevel && metricCount >= target
          : userLevel >= s.minLevel;

    return {
      ...s,
      unlocked,
      progress: s.questMetric ? Math.min(target, metricCount) : undefined
    };
  });

  // Gesperrte Rahmen-Muster und 'Kein Rahmen' ausblenden: 'none' wird nicht mehr im Dropdown angezeigt
  const availablePatterns = borderPatterns.filter(p => p.unlocked && p.id !== 'none');

  // Synchronisation bei externen Prop-Änderungen oder wenn das gewählte Muster noch nicht freigeschaltet ist
  useEffect(() => {
    const parsed = parseNameBorder(currentValue);
    const isValid = availablePatterns.some(p => p.id === parsed.patternId);
    const chosenPattern = isValid ? parsed.patternId : (availablePatterns[0]?.id || 'simple');
    setBorderPattern(chosenPattern);
    setSelectedColor(parsed.colorId);
  }, [currentValue, userLevel, availablePatterns.length, hasFullTestAccess]);

  const activePattern =
    availablePatterns.find(p => p.id === borderPattern) || availablePatterns[0] || borderPatterns[1];

  const activeColorMatch =
    swatches.find(s =>
      selectedColor === s.id ||
      selectedColor === s.hex ||
      (s.aliases && s.aliases.includes(String(selectedColor).toLowerCase()))
    ) || swatches[0];

  const isColorDeactivated = selectedColor === 'none' || selectedColor === 'transparent' || selectedColor === '';

  const handlePatternChange = (newPatternId: NameBorderPatternId) => {
    if (disabled) return;
    const targetPattern = availablePatterns.find(p => p.id === newPatternId);
    if (!targetPattern) return;

    setBorderPattern(newPatternId);

    const colorToUse = selectedColor || 'none';
    const serialized = `${newPatternId}:${colorToUse}`;
    onSave(newPatternId, colorToUse as NameBgColorId, serialized);
  };

  const handleColorChange = (swatch: typeof swatches[0]) => {
    if (disabled || !swatch.unlocked) return;
    setSelectedColor(swatch.id);
    
    // Nur speichern, wenn auch das gewählte Rahmenmuster freigeschaltet ist
    if (activePattern.unlocked) {
      const serialized = `${borderPattern}:${swatch.id}`;
      onSave(borderPattern, swatch.id as NameBgColorId, serialized);
    }
  };

  // Wenn keine Farbe gewählt ist, wird der Rahmen automatisch deaktiviert
  const previewSerialized = isColorDeactivated ? `${borderPattern}:none` : `${borderPattern}:${selectedColor}`;
  const unlockedColorsCount = swatches.filter(s => s.id !== 'none' && s.unlocked).length;
  // Gesperrte Farben komplett ausblenden: nur freigeschaltete Farben und 'none' im DOM rendern
  const visibleSwatches = swatches.filter(s => s.id === 'none' || s.unlocked);

  return (
    <div className="space-y-4">
      {/* 1. Live-Vorschau des Spielernamens mit Rahmen */}
      <div className={`p-3.5 rounded-xl border overflow-visible flex flex-col sm:flex-row items-center justify-between gap-3 ${
        darkMode ? 'bg-slate-900/80 border-slate-700/80' : 'bg-white border-slate-200'
      }`}>
        <div className="flex flex-col items-center sm:items-start gap-2.5 overflow-visible">
          <span className={`text-[10px] uppercase font-black tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            Live-Vorschau Namensschild &amp; Rahmen:
          </span>
          <div className="pt-7 pb-5 px-5 overflow-visible">
            <PlayerNameTag
              name={playerName}
              colorKey={activeBg}
              glowKey={previewSerialized}
              className="text-base sm:text-lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5 text-[11px] font-bold">
          <span className={`px-2 py-0.5 rounded-md border ${
            !activePattern.unlocked
              ? (darkMode ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : 'bg-amber-50 text-amber-700 border-amber-300')
              : (darkMode ? 'bg-purple-500/15 text-purple-400 border-purple-500/30' : 'bg-purple-50 text-purple-700 border-purple-300')
          }`}>
            {!activePattern.unlocked && '🔒 '}Rahmen: {activePattern.name}
          </span>
          {isColorDeactivated ? (
            <span className={`px-2 py-0.5 rounded-md border ${
              darkMode
                ? 'bg-slate-500/15 text-slate-400 border-slate-500/30'
                : 'bg-slate-100 text-slate-600 border-slate-300'
            }`}>
              Status: Deaktiviert (Farbe: Keine)
            </span>
          ) : (
            <span className={`px-2 py-0.5 rounded-md border ${
              darkMode
                ? 'bg-teal-500/15 text-teal-400 border-teal-500/30'
                : 'bg-teal-50 text-teal-700 border-teal-300'
            }`}>
              Farbe: {activeColorMatch.label}
            </span>
          )}
        </div>
      </div>

      {/* 2. Decoupled Auswahl: 2 Spalten (Muster links, Swatches rechts) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* SPALTE LINKS: Dropdown-Box für Rahmen-Animation / Muster */}
        <div className={`p-3.5 rounded-xl border space-y-2.5 ${
          darkMode ? 'bg-slate-900/40 border-purple-500/30' : 'bg-purple-50/60 border-purple-200'
        }`}>
          <div className="flex items-center justify-between gap-2">
            <label className={`text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 ${
              darkMode ? 'text-purple-400' : 'text-purple-700'
            }`}>
              <span>🔲 RAHMEN-STIL / MUSTER:</span>
            </label>
            <span className={`text-[10px] font-bold shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              {availablePatterns.length} / {borderPatterns.length - 1} freigeschaltet
            </span>
          </div>

          <select
            value={borderPattern}
            onChange={(e) => handlePatternChange(e.target.value as NameBorderPatternId)}
            disabled={disabled}
            className={`w-full p-2.5 rounded-xl border-2 font-bold text-sm cursor-pointer transition-all ${
              darkMode
                ? 'border-purple-500/40 bg-slate-900 text-white focus:border-purple-400'
                : 'border-purple-300 bg-white text-slate-900 focus:border-purple-500'
            }`}
          >
            {availablePatterns.map((pattern) => (
              <option
                key={pattern.id}
                value={pattern.id}
              >
                {pattern.icon} {pattern.name}
              </option>
            ))}
          </select>

          {/* Status- / Erklärungskarte zum gewählten Rahmen */}
          <div className={`text-[11px] leading-relaxed p-2.5 rounded-lg border ${
            darkMode
              ? 'bg-slate-950/60 border-purple-500/20 text-slate-300'
              : 'bg-white border-purple-200 text-slate-700'
          }`}>
            <div className="flex items-center justify-between mb-1 gap-2">
              <span className={`font-bold flex items-center space-x-1.5 ${darkMode ? 'text-purple-300' : 'text-purple-700'}`}>
                <span>{activePattern.icon} {activePattern.name}</span>
              </span>
              <span className={`text-[9px] uppercase font-black px-1.5 py-0.5 rounded border shrink-0 ${
                isColorDeactivated
                  ? (darkMode ? 'bg-slate-500/20 text-slate-400 border-slate-500/30' : 'bg-slate-100 text-slate-600 border-slate-300')
                  : (darkMode ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-300')
              }`}>
                {isColorDeactivated ? 'Deaktiviert (Farbe: Keine)' : 'Aktiv'}
              </span>
            </div>
            <p className={`text-[11px] ${darkMode ? 'text-slate-300/85' : 'text-slate-600'}`}>{activePattern.description}</p>
          </div>
        </div>

        {/* SPALTE RECHTS: Wählbare Rahmen-Farben (inklusive "Keine Farbe" Kachel) */}
        <div className={`p-3.5 rounded-xl border space-y-2.5 ${
          darkMode ? 'bg-slate-900/40 border-teal-500/30' : 'bg-teal-50/60 border-teal-200'
        }`}>
          <div className="flex items-center justify-between gap-2">
            <label className={`text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 ${
              darkMode ? 'text-teal-400' : 'text-teal-700'
            }`}>
              <span>🎨 RAHMEN-FARBE (SWATCHES):</span>
            </label>
            <span className={`text-[10px] font-bold shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              {unlockedColorsCount} / {swatches.length - 1} Farben frei
            </span>
          </div>

          {/* Grid der Farbkärtchen (nur freigeschaltete Farben rendern, gesperrte komplett ausblenden) */}
          <div className="grid grid-cols-5 gap-2 p-1.5">
            {visibleSwatches.map((swatch) => {
              const isClickable = !disabled;
              const isSelected =
                swatch.id === 'none'
                  ? isColorDeactivated
                  : selectedColor === swatch.id ||
                    selectedColor === swatch.hex ||
                    (swatch.aliases && swatch.aliases.includes(String(selectedColor).toLowerCase()));

              const tooltipText = swatch.id === 'none'
                ? 'Keine Farbe (Deaktiviert den Rahmen)'
                : `${swatch.label} (Freigeschaltet)`;

              return (
                <button
                  key={swatch.id}
                  type="button"
                  disabled={!isClickable}
                  style={swatch.id === 'none' ? undefined : { backgroundColor: swatch.hex }}
                  className={`relative h-11 rounded-lg transition-transform flex items-center justify-center hover:scale-105 shadow-sm cursor-pointer focus:outline-none ${
                    swatch.id === 'none'
                      ? (darkMode ? 'bg-slate-800/80 border-2 border-dashed border-slate-600 text-slate-200' : 'bg-slate-100 border-2 border-dashed border-slate-300 text-slate-700')
                      : 'border border-black/15'
                  } ${
                    isSelected
                      ? 'ring-2 ring-offset-2 ring-teal-500 scale-105 z-10 shadow-lg'
                      : ''
                  } ${
                    darkMode ? 'ring-offset-slate-900' : 'ring-offset-white'
                  }`}
                  title={tooltipText}
                  onClick={() => isClickable && handleColorChange(swatch)}
                >
                  {/* Kachel für "Keine Farbe" */}
                  {swatch.id === 'none' && (
                    <div className="flex flex-col items-center justify-center select-none pointer-events-none">
                      <span className="text-sm">🚫</span>
                      <span className="text-[8px] font-black uppercase tracking-tight opacity-75">Keine</span>
                    </div>
                  )}

                  {/* Häkchen bei ausgewählter Farbe */}
                  {isSelected && (
                    <span className={`font-black text-xs leading-none select-none pointer-events-none ${
                      swatch.id === 'none'
                        ? `absolute top-1 right-1 font-extrabold ${darkMode ? 'text-teal-400' : 'text-teal-700'}`
                        : 'drop-shadow-md text-white'
                    }`}>
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className={`text-[11px] pt-0.5 flex items-center justify-between gap-2 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            <span>
              {isColorDeactivated
                ? 'Rahmen ist deaktiviert. Wähle eine Farbe, um ihn einzuschalten.'
                : 'Klicke auf "Keine", um den Rahmen zu deaktivieren, oder wähle eine Farbe.'}
            </span>
            <span className={`font-bold shrink-0 ${
              isColorDeactivated
                ? (darkMode ? 'text-slate-400' : 'text-slate-500')
                : (darkMode ? 'text-teal-400' : 'text-teal-700')
            }`}>
              {isColorDeactivated ? 'Deaktiviert' : activeColorMatch.label}
            </span>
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

export default NameBorderSelector;
