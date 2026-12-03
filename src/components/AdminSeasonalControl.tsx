import React from 'react';
import {
  AURORA_CONFIG,
  AuroraOverride,
  RAIN_CONFIG,
  RainOverride,
  ResolvedSeasonalState,
  SEASON_THEMES,
  SeasonalThemeOverride,
  SeasonThemeId,
} from '../types/seasonal';

interface Props {
  selectedTheme: SeasonalThemeOverride;
  auroraOverride: AuroraOverride;
  rainOverride: RainOverride;
  enabled: boolean;
  resolved: ResolvedSeasonalState;
  darkMode?: boolean;
  onChangeTheme: (value: SeasonalThemeOverride) => void;
  onChangeAuroraOverride: (value: AuroraOverride) => void;
  onChangeRainOverride: (value: RainOverride) => void;
  onToggleEnabled: (enabled: boolean) => void;
}

export const AdminSeasonalControl: React.FC<Props> = ({
  selectedTheme,
  auroraOverride,
  rainOverride,
  enabled,
  resolved,
  darkMode = true,
  onChangeTheme,
  onChangeAuroraOverride,
  onChangeRainOverride,
  onToggleEnabled,
}) => {
  const allThemes = Object.values(SEASON_THEMES);
  const activeDetail =
    selectedTheme === 'auto' ? SEASON_THEMES[resolved.primaryTheme] : SEASON_THEMES[selectedTheme];

  return (
    <div
      className={`space-y-4 rounded-2xl border p-4 text-xs animate-in fade-in ${
        darkMode
          ? 'border-slate-700 bg-slate-900/85 text-slate-100'
          : 'border-gray-200 bg-gray-50 text-gray-900'
      }`}
    >
      {/* Header & Global Toggle / Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-500/20 pb-3">
        <div>
          <h4 className="text-sm font-black uppercase tracking-tight flex items-center gap-1.5">
            <span>🌦️</span>
            <span>Saisonale Hintergründe</span>
          </h4>
          <p className="text-[11px] opacity-70 mt-0.5">
            Datum ({resolved.dateKey}): Auto-Erkennung ={' '}
            <span className="font-bold text-emerald-500">
              {SEASON_THEMES[resolved.detectedTheme].icon} {SEASON_THEMES[resolved.detectedTheme].label}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleEnabled(!enabled)}
            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
              enabled
                ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/40'
                : 'bg-red-500/20 text-red-400 border border-red-500/40'
            }`}
          >
            {enabled ? 'Aktiv' : 'Deaktiviert'}
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeTheme('auto');
              onChangeAuroraOverride('auto');
              onChangeRainOverride('auto');
              onToggleEnabled(true);
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
              darkMode
                ? 'border-slate-600 hover:bg-slate-800 text-slate-200'
                : 'border-gray-300 hover:bg-gray-200 text-gray-800'
            }`}
          >
            Auto-Reset
          </button>
        </div>
      </div>

      {/* Aktives Theme + Zeitraum */}
      <div
        className={`rounded-xl p-3 border ${
          darkMode ? 'bg-slate-800/80 border-slate-700/70' : 'bg-white border-gray-200'
        }`}
      >
        <div className="font-black text-amber-500 flex items-center gap-1.5">
          <span>{activeDetail.icon}</span>
          <span>
            Aktiv: {selectedTheme === 'auto' ? `Automatisch (${activeDetail.label})` : activeDetail.label}
          </span>
        </div>
        <div className="mt-1 opacity-85">
          <span className="font-bold">Zeitraum:</span> {activeDetail.periodLabel}
        </div>
        <div className="mt-0.5 opacity-65">{activeDetail.description}</div>
      </div>

      {/* Theme-Auswahl inkl. Zeitraum */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onChangeTheme('auto')}
          className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
            selectedTheme === 'auto'
              ? 'border-emerald-500 bg-emerald-500/15'
              : darkMode
                ? 'border-slate-700 bg-slate-800/60 hover:bg-slate-800'
                : 'border-gray-200 bg-white hover:bg-gray-100'
          }`}
        >
          <div className="font-bold flex items-center gap-1.5">
            <span>🗓️</span>
            <span>Automatisch</span>
          </div>
          <div className="text-[10px] opacity-65 mt-0.5">Nach Datum &amp; Uhrzeit</div>
        </button>

        {allThemes.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeTheme(t.id as SeasonThemeId)}
            className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
              selectedTheme === t.id
                ? 'border-sky-500 bg-sky-500/15'
                : darkMode
                  ? 'border-slate-700 bg-slate-800/60 hover:bg-slate-800'
                  : 'border-gray-200 bg-white hover:bg-gray-100'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5 truncate">
              <span>{t.icon}</span>
              <span className="truncate">{t.label}</span>
            </div>
            <div className="line-clamp-2 text-[10px] opacity-65 mt-0.5">{t.periodLabel}</div>
          </button>
        ))}
      </div>

      {/* Polarlichter Additiver Layer */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
          darkMode ? 'border-slate-700/80 bg-slate-800/50' : 'border-gray-200 bg-white'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="font-black text-emerald-500 flex items-center gap-1.5">
            <span>{AURORA_CONFIG.icon}</span>
            <span>{AURORA_CONFIG.label}</span>
          </div>
          <div className="text-[11px] opacity-70 mt-0.5">
            Zeitraum: {AURORA_CONFIG.periodLabel}
          </div>
          <div className="text-[10px] opacity-60 mt-0.5">
            Heutiger Roll: {(resolved.auroraRollValue * 100).toFixed(1)} % (&lt; 25 % = aktiv) • Natürlich:{' '}
            <strong>{resolved.naturalAurora ? 'AKTIV' : 'INAKTIV'}</strong>
          </div>
        </div>

        <div className="flex gap-1.5 shrink-0">
          {(['auto', 'on', 'off'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeAuroraOverride(mode)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                auroraOverride === mode
                  ? 'bg-emerald-500 text-slate-950'
                  : darkMode
                    ? 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                    : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Regen Additiver Layer */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
          darkMode ? 'border-slate-700/80 bg-slate-800/50' : 'border-gray-200 bg-white'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="font-black text-sky-500 flex items-center gap-1.5">
            <span>{RAIN_CONFIG.icon}</span>
            <span>{RAIN_CONFIG.label}</span>
          </div>
          <div className="text-[11px] opacity-70 mt-0.5">
            Zeiträume: {RAIN_CONFIG.springSummerPeriod} • {RAIN_CONFIG.autumnPeriod}
          </div>
          <div className="text-[10px] opacity-60 mt-0.5">
            Aktive Chance: {resolved.inRainSeason ? `${Math.round(resolved.rainProb * 100)} %` : '0 % (außerhalb Saison)'} • Heutiger Roll:{' '}
            {(resolved.rainRollValue * 100).toFixed(1)} % • Natürlich:{' '}
            <strong>{resolved.naturalRain ? 'AKTIV' : 'INAKTIV'}</strong>
          </div>
        </div>

        <div className="flex gap-1.5 shrink-0">
          {(['auto', 'on', 'off'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeRainOverride(mode)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                rainOverride === mode
                  ? 'bg-sky-500 text-slate-950'
                  : darkMode
                    ? 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                    : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Übersicht aller hinterlegten Zeiträume */}
      <details
        className={`rounded-xl border p-3 ${
          darkMode ? 'border-slate-800 bg-slate-950/50' : 'border-gray-200 bg-white'
        }`}
      >
        <summary className="cursor-pointer font-bold opacity-85">
          Alle hinterlegten Zeiträume anzeigen
        </summary>
        <ul className="mt-2.5 space-y-1.5 opacity-80">
          {allThemes.map((t) => (
            <li key={t.id} className="flex flex-col sm:flex-row sm:justify-between gap-0.5 border-b border-gray-500/10 pb-1 last:border-b-0">
              <strong className="font-bold">
                {t.icon} {t.label}:
              </strong>
              <span className="opacity-75">{t.periodLabel}</span>
            </li>
          ))}
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-emerald-500">
            <strong className="font-bold">
              {AURORA_CONFIG.icon} {AURORA_CONFIG.label}:
            </strong>
            <span>{AURORA_CONFIG.periodLabel}</span>
          </li>
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-sky-500">
            <strong className="font-bold">
              {RAIN_CONFIG.icon} {RAIN_CONFIG.label} (Frühling/Sommer):
            </strong>
            <span>{RAIN_CONFIG.springSummerPeriod}</span>
          </li>
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-sky-500">
            <strong className="font-bold">
              {RAIN_CONFIG.icon} {RAIN_CONFIG.label} (Herbst):
            </strong>
            <span>{RAIN_CONFIG.autumnPeriod}</span>
          </li>
        </ul>
      </details>
    </div>
  );
};
