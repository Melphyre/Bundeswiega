import React, { useState } from 'react';
import { formatGramsDe } from '../scale/cosoriConfig';
import { useScale } from '../scale/useScale';

type ScaleController = ReturnType<typeof useScale>;

interface ScaleBarProps {
  scale: ScaleController;
  targetLabel?: string;
  compact?: boolean;
  darkMode?: boolean;
  onApplyOverride?: () => void;
  /** Versteckt die Live-Grammzahl (z. B. Blind-Übernahme für eigenes Gefäß im Modus „Eine Waage“) */
  hideWeightValue?: boolean;
  /** Erlaubt den Debug-Schalter auch in der kompakten Ansicht (weiterhin nur für Admins!) */
  allowDebug?: boolean;
}

const STATUS_MAP: Record<string, string> = {
  disconnected: 'Getrennt',
  connecting: 'Verbinde…',
  connected: 'Verbunden',
  error: 'Fehler',
};

export const ScaleBar: React.FC<ScaleBarProps> = ({
  scale,
  targetLabel,
  compact = false,
  darkMode = true,
  onApplyOverride,
  hideWeightValue = false,
  allowDebug = false,
}) => {
  const [copied, setCopied] = useState(false);

  if (!scale.isSupported || !scale.scaleEnabledInGame) return null;

  const copyLogs = async () => {
    const text = scale.debugLogs
      .map(
        (e) =>
          `[${e.timestamp}] ${e.hex}` +
          (e.valid && e.parsed
            ? ` -> ${formatGramsDe(e.parsed.grams)} (${e.parsed.stable ? 'stabil' : 'schwankt'})`
            : ' [ungültig]')
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignorieren
    }
  };

  return (
    <div
      className={`mb-4 w-full rounded-2xl border-2 p-3.5 shadow-md transition-colors ${
        darkMode
          ? 'border-slate-700 bg-slate-900/90 text-slate-100'
          : 'border-slate-200 bg-white/95 text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              scale.status === 'connected'
                ? 'bg-emerald-400'
                : scale.status === 'connecting'
                ? 'animate-pulse bg-amber-400'
                : scale.status === 'error'
                ? 'bg-rose-500'
                : 'bg-slate-400'
            }`}
          />
          <span className="font-bold whitespace-nowrap">{STATUS_MAP[scale.status]}</span>

          {targetLabel && (
            <span
              className={`rounded-md border px-2 py-0.5 font-bold truncate max-w-[180px] ${
                darkMode
                  ? 'border-sky-500/30 bg-sky-500/15 text-sky-200'
                  : 'border-sky-300 bg-sky-50 text-sky-800'
              }`}
            >
              Ziel: {targetLabel}
            </span>
          )}

          <span className="ml-1 text-xl font-black tabular-nums whitespace-nowrap">
            {hideWeightValue
              ? (scale.liveWeight ? '??? g' : '— g')
              : (scale.liveWeight ? formatGramsDe(scale.liveWeight.grams) : '— g')}
          </span>

          {scale.liveWeight && (
            <span className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              ({scale.liveWeight.stable ? 'stabil' : 'schwankt'})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {scale.status !== 'connected' ? (
            <button
              type="button"
              onClick={scale.reconnectNow}
              disabled={scale.status === 'connecting'}
              className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {scale.status === 'error' || scale.deviceName ? 'Neu verbinden' : 'Waage verbinden'}
            </button>
          ) : (
            <button
              type="button"
              onClick={scale.disconnect}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                darkMode
                  ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Trennen
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              scale.setTransferMode(scale.transferMode === 'auto-stable' ? 'manual' : 'auto-stable')
            }
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
              darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {scale.transferMode === 'auto-stable' ? 'Auto (stabil)' : 'Manuell'}
          </button>

          {scale.transferMode === 'manual' && (
            <button
              type="button"
              onClick={onApplyOverride ?? scale.applyCurrentWeight}
              disabled={!scale.liveWeight}
              className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              Wert übernehmen
            </button>
          )}
        </div>
      </div>

      {scale.errorMessage && (
        <div
          role="alert"
          className={`mt-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
            darkMode
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {scale.errorMessage}
        </div>
      )}

      {(!compact || allowDebug) && scale.isAdminDebugAllowed && (
        <div className={`mt-2.5 border-t pt-2 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              className={`flex cursor-pointer items-center gap-2 font-semibold select-none ${
                darkMode ? 'text-slate-300' : 'text-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={scale.debugEnabled}
                onChange={(e) => scale.setDebugEnabled(e.target.checked)}
                className="cursor-pointer"
              />
              Debug-Modus (Hex-Log)
            </label>
            {scale.debugEnabled && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={copyLogs}
                  className={`rounded-lg border px-2 py-0.5 font-semibold cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {copied ? 'Kopiert ✓' : 'Log kopieren'}
                </button>
                <button
                  type="button"
                  onClick={scale.clearDebugLogs}
                  className={`rounded-lg border px-2 py-0.5 font-semibold cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-200'
                      : 'border-slate-300 bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Leeren
                </button>
              </div>
            )}
          </div>

          {scale.debugEnabled && (
            <pre
              className={`mt-2 max-h-36 overflow-auto rounded-xl border p-2.5 font-mono text-[11px] ${
                darkMode
                  ? 'border-slate-800 bg-slate-950 text-sky-200'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {scale.debugLogs.length === 0
                ? 'Keine Notifications empfangen.'
                : scale.debugLogs
                    .map(
                      (e) =>
                        `[${e.timestamp}] ${e.hex}` +
                        (e.valid && e.parsed
                          ? ` -> ${formatGramsDe(e.parsed.grams)} (${e.parsed.stable ? 'stabil' : 'schwankt'})`
                          : ' [ungültig]')
                    )
                    .join('\n')}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};

export default ScaleBar;
