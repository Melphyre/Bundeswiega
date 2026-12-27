import React, { useMemo } from 'react';
import {
  SurfaceTarget,
  buildSurfaceUnlockContextFromProgress,
  getSurfaceAnimationOptions,
  getSurfaceColorOptions,
  isSurfaceAnimationUnlocked,
  isSurfaceColorUnlocked,
  parseSurfaceDesign,
  resolveEffectiveSurfaceDesign,
} from '../utils/surfaceUnlockUtils';
import { LEVEL_QUESTS } from '../utils/questEvaluator';
import { SurfaceBackgroundLayer, getSurfaceContainerBorderStyle } from './SurfaceBackgroundLayer';
import { getAtmosphericEffectsForTarget } from '../constants/atmosphericEffectsConfig';
import { QuestProgress } from './QuestList';

interface SurfaceBgSelectorProps {
  target: SurfaceTarget;
  currentValue?: string | null;
  userLevel: number;
  questProgresses: QuestProgress[];
  isTestUser?: boolean;
  darkMode: boolean;
  disabled?: boolean;
  onSave: (newValue: string) => void | Promise<void>;
  message?: string | null;
  playerName?: string;
}

export const SurfaceBgSelector: React.FC<SurfaceBgSelectorProps> = ({
  target,
  currentValue,
  userLevel,
  questProgresses,
  isTestUser = false,
  darkMode,
  disabled = false,
  onSave,
  message,
  playerName = 'Spieler',
}) => {
  const unlockCtx = useMemo(
    () =>
      buildSurfaceUnlockContextFromProgress(userLevel, questProgresses, {
        isTestUser,
        legacyEquippedId: currentValue ?? null,
      }),
    [userLevel, questProgresses, isTestUser, currentValue]
  );

  const parsed = useMemo(
    () => parseSurfaceDesign(currentValue, target),
    [currentValue, target]
  );

  const resolvedDesign = useMemo(
    () => resolveEffectiveSurfaceDesign(target, currentValue, unlockCtx),
    [target, currentValue, unlockCtx]
  );
  const currentUnlockStatus = resolvedDesign.unlockCheck;
  const effectiveParsed = resolvedDesign.parsedEffective;

  const colorOptions = useMemo(() => getSurfaceColorOptions(target), [target]);
  const animationOptions = useMemo(() => getSurfaceAnimationOptions(target), [target]);
  const plannedEffects = useMemo(() => getAtmosphericEffectsForTarget(target), [target]);

  const accentBorder = target === 'column' ? 'border-blue-500/30 bg-blue-500/5' : 'border-emerald-500/30 bg-emerald-500/5';
  const accentText = target === 'column' ? 'text-blue-500 dark:text-blue-400' : 'text-emerald-500 dark:text-emerald-400';
  const badgeStyle =
    target === 'column'
      ? 'bg-blue-500/20 text-blue-500 dark:text-blue-400 border-blue-500/40'
      : 'bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 border-emerald-500/40';
  const minLevel = target === 'column' ? 5 : 7;

  const selectedSelectValue = parsed.specialId
    ? `special:${parsed.specialId}`
    : parsed.animationId;

  const handleSelectColor = (colorId: string) => {
    if (disabled) return;
    if (colorId !== 'none' && !isSurfaceColorUnlocked(target, colorId, unlockCtx)) return;

    if (colorId === 'none') {
      void onSave('none');
      return;
    }

    // Falls aktuell ein Spezial-Design aktiv ist, beim Klick auf eine Farbe auf reine Farbe wechseln
    if (parsed.specialId) {
      void onSave(`${colorId}:none`);
      return;
    }

    const animOk =
      parsed.animationId === 'none' ||
      isSurfaceAnimationUnlocked(target, parsed.animationId, unlockCtx);
    const nextAnim = animOk ? parsed.animationId : 'none';
    void onSave(`${colorId}:${nextAnim}`);
  };

  const handleSelectAnimation = (value: string) => {
    if (disabled) return;
    if (value.startsWith('special:')) {
      const specialId = value.slice('special:'.length);
      if (!isSurfaceAnimationUnlocked(target, specialId, unlockCtx)) return;
      void onSave(specialId);
      return;
    }

    const animId = value;
    if (animId !== 'none' && !isSurfaceAnimationUnlocked(target, animId, unlockCtx)) return;

    // Wenn noch keine Farbe gewählt ist, automatisch erste freigeschaltete Farbe (blue) setzen
    const baseColor =
      parsed.colorId && parsed.colorId !== 'none' && !parsed.specialId
        ? parsed.colorId
        : 'blue';
    const finalColor = isSurfaceColorUnlocked(target, baseColor, unlockCtx)
      ? baseColor
      : colorOptions.find(c => c.id !== 'none' && isSurfaceColorUnlocked(target, c.id, unlockCtx))?.id || 'blue';

    if (animId === 'none') {
      void onSave(parsed.isActive && !parsed.specialId ? `${finalColor}:none` : 'none');
      return;
    }
    void onSave(`${finalColor}:${animId}`);
  };

  const getQuestProgressLabel = (questId?: string): string => {
    if (!questId) return '';
    const qDef = LEVEL_QUESTS.find(q => q.id === questId);
    const targetCount = qDef?.targetCount ?? qDef?.targetValue ?? 1;
    const qp = questProgresses.find(p => p.quest_id === questId);
    if (!qp) return `0/${targetCount}`;
    if (qp.is_completed) return '✓';
    return `${Math.min(Number(qp.current_progress || 0), targetCount)}/${targetCount}`;
  };

  const previewBorderStyle = getSurfaceContainerBorderStyle(
    effectiveParsed.isActive ? effectiveParsed.normalizedKey : null,
    target,
    darkMode
  );

  return (
    <div className={`space-y-3 p-3.5 rounded-xl border ${accentBorder} animate-in fade-in`}>
      <div className="flex items-center justify-between flex-wrap gap-1">
        <label className={`block text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 ${accentText}`}>
          <i className={`fas ${target === 'column' ? 'fa-columns' : 'fa-list-ol'}`}></i>
          <span>{target === 'column' ? '🏛️ Spielspalten-Hintergrund:' : '📊 Ranglisten-Hintergrund:'}</span>
        </label>
        <span className={`text-[9px] uppercase font-black px-2 py-0.5 rounded-full border ${badgeStyle}`}>
          {isTestUser && userLevel < minLevel
            ? '🧪 Test-Vollzugriff'
            : `Ab Level ${minLevel} freigeschaltet`}
        </span>
      </div>

      <p className="text-[11px] opacity-75">
        {target === 'column'
          ? 'Nutzt deine freigeschalteten Farben & Spalten-Effekte individuell in der Live-Spieltabelle.'
          : 'Nutzt deine freigeschalteten Farben & Tabellen-Effekte individuell in Championswieg & Ranglisten.'}
      </p>

      {/* Legacy- oder gesperrter Wert */}
      {parsed.isActive && !currentUnlockStatus.unlocked && (
        <div
          className={`p-2.5 rounded-lg border text-[11px] font-bold flex items-start gap-2 ${
            darkMode
              ? 'bg-amber-950/40 border-amber-500/40 text-amber-300'
              : 'bg-amber-50 border-amber-300 text-amber-800'
          }`}
        >
          <span className="shrink-0">🔒</span>
          <span>
            Aktuell gespeichertes Design <strong>„{parsed.label}“</strong> ist{' '}
            {resolvedDesign.fallbackReason || currentUnlockStatus.reason || 'noch nicht freigeschaltet'}
            {parsed.wasLegacy ? ' (aus altem Design migriert).' : '.'} Wähle unten ein freigeschaltetes Design oder spiele den Effekt frei.
          </span>
        </div>
      )}

      {/* 1. Farb-Auswahl (Swatches) */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-black uppercase tracking-wider opacity-70">
          1. Farbe wählen (nach Level):
        </div>
        <div className="flex flex-wrap gap-1.5">
          {colorOptions.map(opt => {
            const isNone = opt.id === 'none';
            const unlocked = isNone || isSurfaceColorUnlocked(target, opt.id, unlockCtx);
            const isSelected = isNone
              ? !parsed.isActive
              : !parsed.specialId && parsed.colorId === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled || !unlocked}
                onClick={() => handleSelectColor(opt.id)}
                title={
                  isNone
                    ? 'Standard (kein Hintergrund)'
                    : unlocked
                    ? `${opt.label} (ab Lv. ${opt.surfaceLevel})`
                    : `${opt.label} – Gesperrt (ab Level ${opt.surfaceLevel})`
                }
                className={`relative px-2 py-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 transition-all ${
                  isSelected
                    ? target === 'column'
                      ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-500/15'
                      : 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-500/15'
                    : darkMode
                    ? 'border-slate-700 bg-slate-900/70 hover:bg-slate-800'
                    : 'border-gray-300 bg-white hover:bg-gray-50'
                } ${!unlocked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {isNone ? (
                  <span>🚫</span>
                ) : (
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/25 dark:border-white/30 shrink-0"
                    style={{ background: opt.bgHex }}
                  />
                )}
                <span className="whitespace-nowrap">{isNone ? 'Standard' : opt.label}</span>
                {!unlocked && (
                  <span className="text-[9px] font-mono opacity-80">🔒 Lv.{opt.surfaceLevel}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Muster / Animation / Spezialdesign */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-black uppercase tracking-wider opacity-70">
          2. Muster, Animation oder Spezial-Design:
        </label>
        <select
          value={selectedSelectValue}
          onChange={e => handleSelectAnimation(e.target.value)}
          disabled={disabled}
          className={`w-full p-2.5 rounded-xl border-2 font-bold text-xs cursor-pointer transition-all ${
            target === 'column'
              ? darkMode
                ? 'border-blue-500/40 bg-slate-900 text-white'
                : 'border-blue-300 bg-white text-black'
              : darkMode
              ? 'border-emerald-500/40 bg-slate-900 text-white'
              : 'border-emerald-300 bg-white text-black'
          }`}
        >
          {animationOptions.map(opt => {
            if (opt.isSpecial) {
              const unlocked = isSurfaceAnimationUnlocked(target, opt.id, unlockCtx);
              const val = `special:${opt.id}`;
              return (
                <option key={val} value={val} disabled={!unlocked}>
                  {unlocked ? opt.icon : '🔒'} ★ {opt.label} (Spezial · Lv. {opt.surfaceMinLevel}
                  {!unlocked ? ' – gesperrt' : ''})
                </option>
              );
            }

            const isNone = opt.id === 'none';
            const unlocked = isNone || isSurfaceAnimationUnlocked(target, opt.id, unlockCtx);
            const prog = !isNone && opt.surfaceQuestId ? getQuestProgressLabel(opt.surfaceQuestId) : '';
            return (
              <option key={opt.id} value={opt.id} disabled={!unlocked}>
                {isNone
                  ? '🚫 Ohne Effekt (nur Farbe)'
                  : `${unlocked ? opt.icon : '🔒'} ${opt.label} (ab Lv. ${opt.surfaceMinLevel}${
                      prog ? ` · Quest ${prog}` : ''
                    }${!unlocked ? ' – gesperrt' : ''})`}
              </option>
            );
          })}
          {plannedEffects.length > 0 && (
            <optgroup label="── In Vorbereitung (Lv. 12–20) ──">
              {plannedEffects.map(effect => (
                <option
                  key={`planned:${effect.id}`}
                  value={`planned:${effect.id}`}
                  disabled
                >
                  {effect.icon} {effect.label} (Geplant · ab Lv. {effect.slot.minLevel})
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* Kompakte Direkt-Vorschau */}
      <div className="space-y-1">
        <span className="text-[10px] font-bold opacity-65">
          Vorschau ({target === 'column' ? 'Spielspalte' : 'Ranglisten-Zeile'}):
        </span>
        {target === 'column' ? (
          <div
            className={`relative overflow-hidden isolate p-2.5 rounded-xl text-center max-w-[160px] border ${
              darkMode ? 'bg-slate-900/90 border-slate-700' : 'bg-white border-gray-200'
            }`}
            style={previewBorderStyle}
          >
            {effectiveParsed.isActive && (
              <SurfaceBackgroundLayer
                designKey={parsed.normalizedKey}
                surface="column"
                darkMode={darkMode}
                unlockContext={unlockCtx}
              />
            )}
            <div
              className={`relative z-10 ${
                effectiveParsed.isActive
                  ? darkMode
                    ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                    : '[text-shadow:0_1px_2px_rgba(255,255,255,0.85)]'
                  : ''
              }`}
            >
              <div className="text-[10px] font-black opacity-90">RUNDE 1</div>
              <div className="font-black text-sm my-0.5">250g</div>
              <div className={`text-[9px] font-bold ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>🎯 Ziel 250g</div>
            </div>
          </div>
        ) : (
          <div
            className={`relative overflow-hidden isolate p-2.5 rounded-xl flex items-center justify-between text-xs font-bold border ${
              darkMode ? 'bg-slate-900/90 border-slate-700' : 'bg-white border-gray-200'
            }`}
            style={previewBorderStyle}
          >
            {effectiveParsed.isActive && (
              <SurfaceBackgroundLayer
                designKey={parsed.normalizedKey}
                surface="tableRow"
                darkMode={darkMode}
                unlockContext={unlockCtx}
              />
            )}
            <div
              className={`relative z-10 flex items-center gap-2 ${
                effectiveParsed.isActive
                  ? darkMode
                    ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                    : '[text-shadow:0_1px_2px_rgba(255,255,255,0.85)]'
                  : ''
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-amber-400 text-black flex items-center justify-center text-[10px] font-black shadow-sm">
                #1
              </span>
              <span>{playerName}</span>
            </div>
            <span
              className={`relative z-10 font-mono font-black ${
                darkMode ? 'text-emerald-300' : 'text-emerald-700'
              } ${
                effectiveParsed.isActive
                  ? darkMode
                    ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                    : '[text-shadow:0_1px_2px_rgba(255,255,255,0.85)]'
                  : ''
              }`}
            >
              1.250 XP
            </span>
          </div>
        )}
      </div>

      {/* Info & Speicher-Feedback */}
      {parsed.isActive && (
        <div className={`text-[11px] font-medium px-1 flex items-center gap-1 ${accentText}`}>
          <span>ℹ️</span>
          <span>{parsed.description}</span>
        </div>
      )}

      {message && (
        <p className={`text-xs font-bold animate-in fade-in ${message.startsWith('✅') ? 'text-emerald-500' : 'text-red-500'}`}>
          {message}
        </p>
      )}
    </div>
  );
};

export default SurfaceBgSelector;
