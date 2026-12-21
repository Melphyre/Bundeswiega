import React from 'react';
import {
  AURORA_CONFIG,
  AuroraOverride,
  BonfireOverride,
  CHRISTMAS_TREES_CONFIG,
  ChristmasTreesOverride,
  OCEAN_EDGE_CONFIG,
  OceanEdgeOverride,
  RAIN_CONFIG,
  RainOverride,
  ResolvedSeasonalState,
  SEASON_THEMES,
  SeasonalThemeOverride,
  SNOW_GROUND_CONFIG,
  SnowGroundOverride,
  SOLSTICE_BONFIRE_CONFIG,
} from '../types/seasonal';
import { SEASON_BASE_LABELS } from '../backdrop/seasonLayers';
import {
  type OverrideMode,
  SEASON_SELECTION_OPTIONS,
  type SeasonSelection,
  SPECIAL_THEMES,
  type SpecialThemeId,
} from '../backdrop/seasonAndSolstice';
import { AppThemePreference, SkyCycleState } from '../utils/skyCycle';

const SKY_TIME_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: '06:20', minutes: 6 * 60 + 20 },
  { label: '07:00', minutes: 7 * 60 },
  { label: '07:40', minutes: 7 * 60 + 40 },
  { label: '12:00', minutes: 12 * 60 },
  { label: '18:20', minutes: 18 * 60 + 20 },
  { label: '19:00', minutes: 19 * 60 },
  { label: '19:40', minutes: 19 * 60 + 40 },
  { label: '22:30', minutes: 22 * 60 + 30 },
];

function formatMinutesHHMM(totalMinutes: number): string {
  const m = Math.max(0, Math.min(1439, Math.floor(totalMinutes)));
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

interface Props {
  selectedTheme: SeasonalThemeOverride;
  seasonSelection: SeasonSelection;
  specialThemeOverrides: Partial<Record<SpecialThemeId, OverrideMode>>;
  auroraOverride: AuroraOverride;
  rainOverride: RainOverride;
  snowGroundOverride: SnowGroundOverride;
  snowDriftEnabled: boolean;
  oceanEdgeOverride: OceanEdgeOverride;
  oceanWavesEnabled: boolean;
  christmasTreesOverride: ChristmasTreesOverride;
  bonfireOverride: BonfireOverride;
  enabled: boolean;
  resolved: ResolvedSeasonalState;
  darkMode?: boolean;
  themePreference: AppThemePreference;
  skyCycleState: SkyCycleState;
  simulatedSkyMinutes: number | null;
  onChangeTheme: (value: SeasonalThemeOverride) => void;
  onChangeSeasonSelection: (value: SeasonSelection) => void;
  onChangeSpecialThemeOverride: (id: SpecialThemeId, mode: OverrideMode) => void;
  onResetSpecialThemeOverrides: () => void;
  onChangeAuroraOverride: (value: AuroraOverride) => void;
  onChangeRainOverride: (value: RainOverride) => void;
  onChangeSnowGroundOverride: (value: SnowGroundOverride) => void;
  onToggleSnowDrift: (enabled: boolean) => void;
  onChangeOceanEdgeOverride: (value: OceanEdgeOverride) => void;
  onToggleOceanWaves: (enabled: boolean) => void;
  onChangeChristmasTreesOverride: (value: ChristmasTreesOverride) => void;
  onChangeBonfireOverride: (value: BonfireOverride) => void;
  onChangeThemePreference: (pref: AppThemePreference) => void;
  onChangeSimulatedSkyMinutes: (minutes: number | null) => void;
  onTriggerCloud: () => void;
  onTriggerLightning: () => void;
  onToggleEnabled: (enabled: boolean) => void;
}

export const AdminSeasonalControl: React.FC<Props> = ({
  selectedTheme,
  seasonSelection,
  specialThemeOverrides,
  auroraOverride,
  rainOverride,
  snowGroundOverride,
  snowDriftEnabled,
  oceanEdgeOverride,
  oceanWavesEnabled,
  christmasTreesOverride,
  bonfireOverride,
  enabled,
  resolved,
  darkMode = true,
  themePreference,
  skyCycleState,
  simulatedSkyMinutes,
  onChangeTheme,
  onChangeSeasonSelection,
  onChangeSpecialThemeOverride,
  onResetSpecialThemeOverrides,
  onChangeAuroraOverride,
  onChangeRainOverride,
  onChangeSnowGroundOverride,
  onToggleSnowDrift,
  onChangeOceanEdgeOverride,
  onToggleOceanWaves,
  onChangeChristmasTreesOverride,
  onChangeBonfireOverride,
  onChangeThemePreference,
  onChangeSimulatedSkyMinutes,
  onTriggerCloud,
  onTriggerLightning,
  onToggleEnabled,
}) => {
  const allThemes = Object.values(SEASON_THEMES);
  const activeDetail =
    selectedTheme === 'auto' ? SEASON_THEMES[resolved.primaryTheme] : SEASON_THEMES[selectedTheme];
  const activeSpecialList = SPECIAL_THEMES.filter((t) => resolved.activeSpecialThemes[t.id]);

  const cardCls = darkMode
    ? 'border-slate-700/80 bg-slate-800/50'
    : 'border-gray-200 bg-white';

  const inactiveModeCls = darkMode
    ? 'bg-slate-700 text-slate-200 hover:bg-slate-600'
    : 'bg-gray-200 text-gray-800 hover:bg-gray-300';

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
            Datum ({resolved.dateKey}): Basis ={' '}
            <span className="font-bold text-sky-400">
              {SEASON_BASE_LABELS[resolved.seasonBase]}
            </span>{' '}
            • Partikel ={' '}
            <span className="font-bold text-emerald-500">
              {activeDetail.icon} {activeDetail.label}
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
              onChangeSeasonSelection('auto');
              onResetSpecialThemeOverrides();
              onChangeAuroraOverride('auto');
              onChangeRainOverride('auto');
              onChangeSnowGroundOverride('auto');
              onToggleSnowDrift(true);
              onChangeOceanEdgeOverride('auto');
              onToggleOceanWaves(true);
              onChangeChristmasTreesOverride('auto');
              onChangeBonfireOverride('auto');
              onChangeThemePreference('auto');
              onChangeSimulatedSkyMinutes(null);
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

      {/* Live-Status Übersicht */}
      <div
        className={`rounded-xl p-3 border ${
          darkMode ? 'bg-slate-800/80 border-slate-700/70' : 'bg-white border-gray-200'
        }`}
      >
        <div className="font-black text-amber-500 flex items-center gap-1.5">
          <span>{activeDetail.icon}</span>
          <span>
            Aktiv: {SEASON_BASE_LABELS[resolved.seasonBase]}
            {activeSpecialList.length > 0
              ? ` + ${activeSpecialList.map((t) => `${t.icon} ${t.label}`).join(', ')}`
              : ` (${activeDetail.label})`}
          </span>
        </div>
        <div className="mt-1 opacity-75">
          Boden: {resolved.snowGroundActive ? 'Schnee ' : ''}
          {resolved.oceanEdgeActive ? 'Ocean ' : ''}
          {resolved.christmasTreesActive ? 'Bäume ' : ''}
          {resolved.bonfireActive ? 'Sonnenwendfeuer ' : ''}
          {!resolved.snowGroundActive &&
          !resolved.oceanEdgeActive &&
          !resolved.christmasTreesActive &&
          !resolved.bonfireActive
            ? 'Kein Boden-Layer aktiv'
            : ''}
        </div>
      </div>

      {/* Sektion A – Jahreszeit (Basis, 1 aus 4 + AUTO) */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h5 className="text-[11px] font-black uppercase tracking-wider text-sky-400">
            Sektion A – Jahreszeit (Basis, 1 aus 4 + AUTO)
          </h5>
          <span className="text-[10px] opacity-65">
            Aktiv: <strong>{SEASON_BASE_LABELS[resolved.seasonBase]}</strong>
            {seasonSelection === 'auto' ? ' (AUTO)' : ' (Manuell)'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {SEASON_SELECTION_OPTIONS.map((opt) => {
            const isSelected = seasonSelection === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChangeSeasonSelection(opt.id);
                  if (selectedTheme !== 'auto') {
                    onChangeTheme('auto');
                  }
                }}
                className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                  isSelected
                    ? opt.id === 'auto'
                      ? 'border-emerald-500 bg-emerald-500/15'
                      : 'border-sky-500 bg-sky-500/15'
                    : darkMode
                      ? 'border-slate-700 bg-slate-800/60 hover:bg-slate-800'
                      : 'border-gray-200 bg-white hover:bg-gray-100'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <span>{opt.icon}</span>
                  <span>{opt.label}</span>
                </div>
                <div className="text-[10px] opacity-65 mt-0.5 leading-tight">{opt.subtitle}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sektion B – Spezial-Themes / Overlays (separat & stapelbar) */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h5 className="text-[11px] font-black uppercase tracking-wider text-amber-400">
            Sektion B – Spezial-Themes / Overlays (stapelbar)
          </h5>
          <span className="text-[10px] opacity-65">
            {activeSpecialList.length > 0
              ? `${activeSpecialList.length} aktiv`
              : 'Kein Overlay aktiv'}
          </span>
        </div>

        <div className="space-y-2">
          {SPECIAL_THEMES.map((theme) => {
            const mode: OverrideMode = specialThemeOverrides[theme.id] ?? 'auto';
            const isActive = resolved.activeSpecialThemes[theme.id];

            return (
              <div
                key={theme.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 ${cardCls}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold flex flex-wrap items-center gap-1.5">
                    <span>{theme.icon}</span>
                    <span>{theme.label}</span>
                    {theme.supportsBonfire && (
                      <span className="rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[9px] font-black text-amber-400">
                        🔥 Feuer
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold ${
                        isActive ? 'text-emerald-400' : 'opacity-45'
                      }`}
                    >
                      • {isActive ? 'AKTIV' : 'INAKTIV'}
                    </span>
                  </div>
                  <div className="text-[10px] opacity-65 mt-0.5">{theme.periodLabel}</div>
                </div>

                <div className="flex gap-1 shrink-0">
                  {(['auto', 'on', 'off'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeSpecialThemeOverride(theme.id, m)}
                      className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase cursor-pointer transition ${
                        mode === m
                          ? m === 'on'
                            ? 'bg-emerald-500 text-slate-950'
                            : m === 'off'
                              ? 'bg-rose-500 text-white'
                              : 'bg-sky-500 text-slate-950'
                          : inactiveModeCls
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sektion C – Wetter & Boden-Layer */}
      <section className="space-y-2">
        <h5 className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
          Sektion C – Wetter &amp; Boden-Layer
        </h5>

        {/* Regen Additiver Layer */}
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${cardCls}`}>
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
            <div className="text-[10px] opacity-60 mt-0.5">
              Gewitter:{' '}
              <strong className={resolved.isStormDay ? 'text-amber-400' : undefined}>
                {resolved.isStormDay ? 'JA' : 'NEIN'}
              </strong>{' '}
              • Roll: {(resolved.stormRoll * 100).toFixed(1)} % / Chance: {Math.round(resolved.stormChance * 100)} %
              {resolved.isStormDay ? ' (< Chance = Gewittertag)' : ' (nur an Regentagen aktiv)'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onTriggerLightning}
              className="rounded-lg bg-amber-400/20 border border-amber-400/40 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-400/30 cursor-pointer transition"
            >
              ⚡ Blitz auslösen
            </button>

            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeRainOverride(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  rainOverride === mode ? 'bg-sky-500 text-slate-950' : inactiveModeCls
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Polarlichter Additiver Layer */}
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${cardCls}`}>
          <div className="min-w-0 flex-1">
            <div className="font-black text-emerald-500 flex items-center gap-1.5">
              <span>{AURORA_CONFIG.icon}</span>
              <span>{AURORA_CONFIG.label}</span>
            </div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Zeiträume: {AURORA_CONFIG.periodLabel} • {AURORA_CONFIG.peakPeriodLabel}
            </div>
            <div className="text-[10px] opacity-60 mt-0.5">
              Aktive Chance:{' '}
              {resolved.inAuroraSeason
                ? `${Math.round(resolved.auroraProb * 100)} %`
                : '0 % (außerhalb Saison)'}{' '}
              • Heutiger Roll: {(resolved.auroraRollValue * 100).toFixed(1)} %
              {resolved.inAuroraSeason
                ? ` (< ${Math.round(resolved.auroraProb * 100)} % = aktiv)`
                : ''}{' '}
              • Natürlich: <strong>{resolved.naturalAurora ? 'AKTIV' : 'INAKTIV'}</strong> • Nachtfenster (20:00–06:00):{' '}
              <strong className={resolved.isAuroraNightWindow ? 'text-emerald-400' : 'text-amber-400'}>
                {resolved.isAuroraNightWindow ? 'OFFEN' : 'GESPERRT (Tag)'}
              </strong>
            </div>
          </div>

          <div className="flex gap-1.5 shrink-0">
            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeAuroraOverride(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  auroraOverride === mode ? 'bg-emerald-500 text-slate-950' : inactiveModeCls
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Schneedecke (Unten) & Verwehungen */}
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${cardCls}`}>
          <div className="min-w-0 flex-1">
            <div className="font-black text-cyan-400 flex items-center gap-1.5">
              <span>{SNOW_GROUND_CONFIG.icon}</span>
              <span>{SNOW_GROUND_CONFIG.label}</span>
            </div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Zeitraum: {SNOW_GROUND_CONFIG.periodLabel}
            </div>
            <div className="text-[10px] opacity-60 mt-0.5">
              Saison: {resolved.inSnowGroundSeason ? 'Ja' : 'Nein'} • Natürlich:{' '}
              <strong>{resolved.naturalSnowGround ? 'AKTIV' : 'INAKTIV'}</strong> • Verwehungen:{' '}
              <strong>{snowDriftEnabled ? 'AN' : 'AUS'}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSnowDrift(!snowDriftEnabled)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition border ${
                snowDriftEnabled
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                  : darkMode
                    ? 'bg-slate-700 text-slate-300 border-slate-600 hover:bg-slate-600'
                    : 'bg-gray-200 text-gray-700 border-gray-300 hover:bg-gray-300'
              }`}
            >
              Verwehungen: {snowDriftEnabled ? 'AN' : 'AUS'}
            </button>

            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeSnowGroundOverride(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  snowGroundOverride === mode ? 'bg-cyan-400 text-slate-950' : inactiveModeCls
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Ocean-Rand (Unten) & Wellenbewegung */}
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${cardCls}`}>
          <div className="min-w-0 flex-1">
            <div className="font-black text-sky-400 flex items-center gap-1.5">
              <span>{OCEAN_EDGE_CONFIG.icon}</span>
              <span>{OCEAN_EDGE_CONFIG.label}</span>
            </div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Zeitraum: {OCEAN_EDGE_CONFIG.periodLabel}
            </div>
            <div className="text-[10px] opacity-60 mt-0.5">
              Basis: {SEASON_BASE_LABELS[resolved.seasonBase]} • Natürlich:{' '}
              <strong>{resolved.naturalOceanEdge ? 'AKTIV' : 'INAKTIV'}</strong> • Sichtbar:{' '}
              <strong>{resolved.oceanEdgeActive ? 'AN' : 'AUS'}</strong> • Wellen:{' '}
              <strong>{oceanWavesEnabled ? 'AN' : 'AUS'}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleOceanWaves(!oceanWavesEnabled)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition border ${
                oceanWavesEnabled
                  ? 'bg-sky-500/20 text-sky-400 border-sky-500/40'
                  : darkMode
                    ? 'bg-slate-700 text-slate-300 border-slate-600 hover:bg-slate-600'
                    : 'bg-gray-200 text-gray-700 border-gray-300 hover:bg-gray-300'
              }`}
            >
              Wellen: {oceanWavesEnabled ? 'AN' : 'AUS'}
            </button>

            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeOceanEdgeOverride(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  oceanEdgeOverride === mode ? 'bg-sky-400 text-slate-950' : inactiveModeCls
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Weihnachtsbäume (Unten) */}
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${cardCls}`}>
          <div className="min-w-0 flex-1">
            <div className="font-black text-emerald-400 flex items-center gap-1.5">
              <span>{CHRISTMAS_TREES_CONFIG.icon}</span>
              <span>{CHRISTMAS_TREES_CONFIG.label}</span>
            </div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Zeitraum: {CHRISTMAS_TREES_CONFIG.periodLabel}
            </div>
            <div className="text-[10px] opacity-60 mt-0.5">
              Natürlich (Weihnachts-Theme):{' '}
              <strong>{resolved.naturalChristmasTrees ? 'AKTIV' : 'INAKTIV'}</strong> • Sichtbar:{' '}
              <strong>{resolved.christmasTreesActive ? 'AN' : 'AUS'}</strong>
            </div>
          </div>

          <div className="flex gap-1.5 shrink-0">
            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeChristmasTreesOverride(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  christmasTreesOverride === mode ? 'bg-emerald-500 text-slate-950' : inactiveModeCls
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Sonnenwendfeuer (Nacht) */}
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${cardCls}`}>
          <div className="min-w-0 flex-1">
            <div className="font-black text-amber-400 flex items-center gap-1.5">
              <span>{SOLSTICE_BONFIRE_CONFIG.icon}</span>
              <span>{SOLSTICE_BONFIRE_CONFIG.label}</span>
            </div>
            <div className="text-[11px] opacity-70 mt-0.5">
              Zeitraum: {SOLSTICE_BONFIRE_CONFIG.periodLabel}
            </div>
            <div className="text-[10px] opacity-60 mt-0.5">
              Sonnenwende:{' '}
              <strong>
                {resolved.summerSolsticeActive
                  ? 'Sommer'
                  : resolved.winterSolsticeActive
                    ? 'Winter'
                    : 'Inaktiv'}
              </strong>{' '}
              • Nachtfenster (20:00–05:59):{' '}
              <strong className={resolved.isNightHourWindow ? 'text-emerald-400' : 'text-amber-400'}>
                {resolved.isNightHourWindow ? 'OFFEN' : 'TAG'}
              </strong>{' '}
              • Natürlich: <strong>{resolved.naturalBonfire ? 'AKTIV' : 'INAKTIV'}</strong> • Sichtbar:{' '}
              <strong>{resolved.bonfireActive ? 'AN' : 'AUS'}</strong>
            </div>
          </div>

          <div className="flex gap-1.5 shrink-0">
            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeBonfireOverride(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  bonfireOverride === mode ? 'bg-amber-400 text-slate-950' : inactiveModeCls
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SkyCycleEngine: Tageszeit, Auto-Theme & Himmel-Simulation */}
      <div className={`space-y-3 rounded-xl border p-3 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="font-black text-sky-400 flex items-center gap-1.5">
              <span>🌤️</span>
              <span>SkyCycleEngine (Tageszeit &amp; Himmel)</span>
            </div>
            <div className="text-[11px] opacity-80 mt-0.5">
              Phase: <strong>{skyCycleState.phaseLabel}</strong> ({formatMinutesHHMM(skyCycleState.minutesOfDay)} Uhr
              {simulatedSkyMinutes !== null ? ' • Simulation' : ' • Live'})
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {(['auto', 'light', 'dark'] as const).map((pref) => (
              <button
                key={pref}
                type="button"
                onClick={() => onChangeThemePreference(pref)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer transition ${
                  themePreference === pref ? 'bg-sky-400 text-slate-950' : inactiveModeCls
                }`}
              >
                {pref}
              </button>
            ))}
          </div>
        </div>

        {/* Uhrzeit-Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] opacity-75">
            <span>Uhrzeit-Simulation: {formatMinutesHHMM(simulatedSkyMinutes ?? skyCycleState.minutesOfDay)} Uhr</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTriggerCloud}
                className="rounded-lg bg-sky-500/20 border border-sky-500/40 px-2.5 py-1 text-[11px] font-bold text-sky-400 hover:bg-sky-500/30 cursor-pointer transition"
              >
                ☁️ Wolke jetzt auslösen
              </button>
              {simulatedSkyMinutes !== null && (
                <button
                  type="button"
                  onClick={() => onChangeSimulatedSkyMinutes(null)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
                    darkMode
                      ? 'border-slate-600 text-slate-200 hover:bg-slate-700'
                      : 'border-gray-300 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Live-Zeit
                </button>
              )}
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={1439}
            step={5}
            value={Math.floor(simulatedSkyMinutes ?? skyCycleState.minutesOfDay)}
            onChange={(e) => onChangeSimulatedSkyMinutes(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          {SKY_TIME_PRESETS.map((preset) => {
            const isSelected = simulatedSkyMinutes === preset.minutes;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeSimulatedSkyMinutes(preset.minutes)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer transition border ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 border-amber-400'
                    : darkMode
                      ? 'bg-slate-900/70 text-slate-200 border-slate-700 hover:bg-slate-700'
                      : 'bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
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
          {SPECIAL_THEMES.map((t) => (
            <li key={t.id} className="flex flex-col sm:flex-row sm:justify-between gap-0.5 border-b border-gray-500/10 pb-1 last:border-b-0">
              <strong className="font-bold">
                {t.icon} {t.label}:
              </strong>
              <span className="opacity-75">{t.periodLabel}</span>
            </li>
          ))}
          {allThemes
            .filter((t) => ['snow', 'summer_day', 'summer_night', 'autumn'].includes(t.id))
            .map((t) => (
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
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-emerald-500">
            <strong className="font-bold">
              {AURORA_CONFIG.icon} {AURORA_CONFIG.label} (Hochsaison):
            </strong>
            <span>{AURORA_CONFIG.peakPeriodLabel}</span>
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
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-cyan-400">
            <strong className="font-bold">
              {SNOW_GROUND_CONFIG.icon} {SNOW_GROUND_CONFIG.label}:
            </strong>
            <span>{SNOW_GROUND_CONFIG.periodLabel}</span>
          </li>
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-sky-400">
            <strong className="font-bold">
              {OCEAN_EDGE_CONFIG.icon} {OCEAN_EDGE_CONFIG.label}:
            </strong>
            <span>{OCEAN_EDGE_CONFIG.periodLabel}</span>
          </li>
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-emerald-400">
            <strong className="font-bold">
              {CHRISTMAS_TREES_CONFIG.icon} {CHRISTMAS_TREES_CONFIG.label}:
            </strong>
            <span>{CHRISTMAS_TREES_CONFIG.periodLabel}</span>
          </li>
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-amber-400">
            <strong className="font-bold">
              {SOLSTICE_BONFIRE_CONFIG.icon} {SOLSTICE_BONFIRE_CONFIG.label}:
            </strong>
            <span>{SOLSTICE_BONFIRE_CONFIG.periodLabel}</span>
          </li>
          <li className="flex flex-col sm:flex-row sm:justify-between gap-0.5 pt-1 text-sky-400">
            <strong className="font-bold">🌤️ Tageshimmel &amp; Dämmerung:</strong>
            <span>06:00–07:59 Morgenrot • 08:00–17:59 Himmelblau • 18:00–19:59 Abendrot • 20:00–05:59 Nacht</span>
          </li>
        </ul>
      </details>
    </div>
  );
};
