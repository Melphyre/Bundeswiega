import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeedStageRow {
  stage: number; // 1..10
  targetLabel: string; // z. B. "480g" oder "LEER"
  targetValue?: number | null; // Numerischer Zielwert für Abstands-Berechnung
  isEmptyStage?: boolean;
  value: string;
}

interface SpeedWeighingBoardProps {
  playerLabel: string;
  elapsedLabel: string; // z. B. "3.08s"
  rows: SpeedStageRow[];
  onChangeRowValue: (index: number, nextValue: string) => void;
  onDrinkEmpty: () => void;
  scaleEnabled: boolean;
  transferMode: 'auto-stable' | 'manual';
  liveGrams: number | null;
  isStable: boolean;
  stableSeq: number; // Inkrementiert bei jedem stabilen Paket im Hook
  manualApplySeq?: number; // Inkrementiert bei Klick auf „Wert übernehmen“
  onActiveStageChange?: (stageIndex: number) => void;
  darkMode?: boolean;
  accentColor?: string;
}

const MIN_STEP_DROP_GRAMS = 8;

function formatDiffGrams(diff: number): string {
  const rounded = Math.round(diff * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}g` : `${rounded.toFixed(1)}g`;
}

export const SpeedWeighingBoard: React.FC<SpeedWeighingBoardProps> = ({
  playerLabel,
  elapsedLabel,
  rows,
  onChangeRowValue,
  onDrinkEmpty,
  scaleEnabled,
  transferMode,
  liveGrams,
  isStable,
  stableSeq,
  manualApplySeq = 0,
  onActiveStageChange,
  darkMode = true,
  accentColor,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const lastAppliedGramsRef = useRef<number | null>(null);
  const lastHandledSeqRef = useRef(0);
  const lastHandledManualSeqRef = useRef(manualApplySeq);
  // Verhindert, dass programmatischer Auto-Fokus (focusStage) das nächste Auto-Advance blockiert
  const isUserTypingRef = useRef(false);

  const focusStage = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(rows.length - 1, idx));
      setActiveIndex(clamped);
      onActiveStageChange?.(clamped);
      isUserTypingRef.current = false;
      const row = rows[clamped];
      if (row && !row.isEmptyStage) {
        requestAnimationFrame(() => {
          inputRefs.current[clamped]?.focus();
        });
      }
    },
    [rows, onActiveStageChange]
  );

  // Sync aktive Stufe beim ersten Mount / wenn Stufenanzahl sinkt
  useEffect(() => {
    if (activeIndex >= rows.length && rows.length > 0) {
      const next = rows.length - 1;
      setActiveIndex(next);
      onActiveStageChange?.(next);
    } else {
      onActiveStageChange?.(activeIndex);
    }
  }, [rows.length, activeIndex, onActiveStageChange]);

  // Automatische Übernahme + sofortiger Fokus-Sprung auf die nächste Stufe (nur Stufen 1..9)
  useEffect(() => {
    if (!scaleEnabled || transferMode !== 'auto-stable') return;
    if (!isStable || liveGrams === null) return;
    if (stableSeq === lastHandledSeqRef.current) return;

    const currentRow = rows[activeIndex];
    if (!currentRow || currentRow.isEmptyStage) return;

    // Nicht überschreiben, während der Nutzer aktiv in diesem Feld tippt
    if (isUserTypingRef.current) return;

    const prev = lastAppliedGramsRef.current;
    if (prev !== null && prev - liveGrams < MIN_STEP_DROP_GRAMS) {
      return;
    }

    lastHandledSeqRef.current = stableSeq;
    lastAppliedGramsRef.current = liveGrams;

    onChangeRowValue(activeIndex, liveGrams.toFixed(1));

    const nextIdx = activeIndex + 1;
    if (nextIdx < rows.length) {
      focusStage(nextIdx);
    }
  }, [
    scaleEnabled,
    transferMode,
    isStable,
    liveGrams,
    stableSeq,
    activeIndex,
    rows,
    onChangeRowValue,
    focusStage,
  ]);

  // Manuelle Übernahme über „Wert übernehmen“-Button in der ScaleBar
  useEffect(() => {
    if (!scaleEnabled || manualApplySeq === lastHandledManualSeqRef.current) return;
    lastHandledManualSeqRef.current = manualApplySeq;
    if (liveGrams === null) return;

    const currentRow = rows[activeIndex];
    if (!currentRow || currentRow.isEmptyStage) return;

    lastAppliedGramsRef.current = liveGrams;
    lastHandledSeqRef.current = stableSeq;
    onChangeRowValue(activeIndex, liveGrams.toFixed(1));

    const nextIdx = activeIndex + 1;
    if (nextIdx < rows.length) {
      focusStage(nextIdx);
    }
  }, [manualApplySeq, scaleEnabled, liveGrams, rows, activeIndex, stableSeq, onChangeRowValue, focusStage]);

  const activeRow = rows[activeIndex];
  const isEmptyStageActive = Boolean(scaleEnabled && activeRow?.isEmptyStage);

  return (
    <div
      className={`rounded-2xl border p-4 shadow-xl transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-950/90 text-white'
          : 'border-slate-200 bg-white/95 text-slate-900'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="text-lg font-extrabold tracking-wide uppercase truncate">
            {playerLabel}
          </h2>
          {scaleEnabled && activeRow && (
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                activeRow.isEmptyStage
                  ? darkMode
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                  : darkMode
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'bg-sky-100 text-sky-800'
              }`}
            >
              {activeRow.isEmptyStage
                ? `Stufe ${activeRow.stage}: Leertrinken`
                : `Aktiv: Stufe ${activeRow.stage}`}
            </span>
          )}
        </div>
        <span className="font-mono text-2xl font-bold text-emerald-400">
          {elapsedLabel}
        </span>
      </div>

      {isEmptyStageActive && (
        <div
          role="status"
          className={`mb-3 rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
            darkMode
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span>🏁</span>
          <span>
            Stufe {activeRow.stage}: „Leertrinken“ antippen oder manuell eintragen – kein Gewicht wird
            automatisch als LEER gewertet.
          </span>
        </div>
      )}

      <div
        className={`overflow-x-auto rounded-xl border ${
          darkMode ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <table className="w-full border-collapse text-left text-sm">
          <thead
            className={`text-xs ${
              darkMode ? 'bg-slate-900/90 text-slate-300' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <tr>
              <th className="px-3 py-2.5">Stufe</th>
              <th className="px-3 py-2.5">Ziel</th>
              <th className="px-3 py-2.5">Ergebnis (g)</th>
              <th className="px-3 py-2.5 text-right">Abstand zum nächsten Ziel</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const isActive = scaleEnabled && idx === activeIndex;
              const prevValueRaw = idx > 0 ? rows[idx - 1].value : '';
              const targetNumeric =
                typeof row.targetValue === 'number' && !Number.isNaN(row.targetValue)
                  ? row.targetValue
                  : parseFloat(row.targetLabel.replace(',', '.'));

              let differenceStr = '-';
              if (idx > 0) {
                if (prevValueRaw !== '' && !row.isEmptyStage && !Number.isNaN(targetNumeric)) {
                  const prevVal = parseFloat(prevValueRaw.replace(',', '.'));
                  if (!Number.isNaN(prevVal)) {
                    differenceStr = formatDiffGrams(Math.abs(prevVal - targetNumeric));
                  } else {
                    differenceStr = '?';
                  }
                } else if (prevValueRaw !== '' && row.isEmptyStage) {
                  const prevVal = parseFloat(prevValueRaw.replace(',', '.'));
                  differenceStr = !Number.isNaN(prevVal) ? formatDiffGrams(Math.abs(prevVal)) : '?';
                } else {
                  differenceStr = '?';
                }
              }

              return (
                <tr
                  key={row.stage}
                  onClick={() => {
                    if (scaleEnabled) {
                      setActiveIndex(idx);
                      onActiveStageChange?.(idx);
                    }
                  }}
                  className={`border-t transition ${
                    darkMode ? 'border-slate-800/80' : 'border-slate-200'
                  } ${
                    isActive
                      ? darkMode
                        ? 'bg-sky-500/10'
                        : 'bg-sky-50'
                      : darkMode
                        ? 'hover:bg-slate-900/40'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-3 py-2.5 font-semibold">{row.stage}</td>
                  <td
                    className={`px-3 py-2.5 font-bold ${
                      row.isEmptyStage
                        ? 'text-emerald-400 uppercase'
                        : darkMode
                          ? 'text-white'
                          : 'text-slate-900'
                    }`}
                  >
                    {row.targetLabel}
                  </td>
                  <td className="px-3 py-2.5">
                    {row.isEmptyStage ? (
                      <span className={`italic ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        Leertrinken
                      </span>
                    ) : (
                      <input
                        ref={(el) => {
                          inputRefs.current[idx] = el;
                        }}
                        type="number"
                        step="0.1"
                        inputMode="decimal"
                        placeholder="?"
                        value={row.value}
                        onPointerDown={() => {
                          isUserTypingRef.current = true;
                        }}
                        onKeyDown={() => {
                          isUserTypingRef.current = true;
                        }}
                        onFocus={() => {
                          setActiveIndex(idx);
                          onActiveStageChange?.(idx);
                        }}
                        onBlur={() => {
                          isUserTypingRef.current = false;
                        }}
                        onChange={(e) => {
                          isUserTypingRef.current = true;
                          const nextVal = e.target.value;
                          onChangeRowValue(idx, nextVal);
                          const parsed = parseFloat(nextVal.replace(',', '.'));
                          if (!Number.isNaN(parsed)) {
                            lastAppliedGramsRef.current = parsed;
                          }
                        }}
                        className={`w-24 rounded-md border px-2.5 py-1.5 text-center font-mono outline-none ${
                          darkMode
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-900'
                        } ${
                          isActive
                            ? 'border-sky-400 ring-2 ring-sky-400/50'
                            : darkMode
                              ? 'border-slate-600'
                              : 'border-slate-300'
                        }`}
                      />
                    )}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-semibold ${
                      darkMode ? 'text-indigo-300' : 'text-indigo-600'
                    }`}
                  >
                    {differenceStr}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={onDrinkEmpty}
        className="mt-4 w-full rounded-xl bg-teal-600 py-3.5 text-base font-bold text-white transition hover:bg-teal-500 active:scale-[0.99] cursor-pointer shadow-lg"
        style={accentColor ? { backgroundColor: accentColor } : undefined}
      >
        Leertrinken
      </button>
    </div>
  );
};

export default SpeedWeighingBoard;
