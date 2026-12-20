import React, { useCallback, useEffect, useRef, useState } from 'react';
import { COSORI_CONFIG } from '../../scale/cosoriConfig';
import { debugLog } from '../../utils/debugLogger';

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
  samplesInWindow?: number;
  packetSeq?: number; // Inkrementiert bei jedem gültigen Waagen-Paket (auch instabil)
  stableSeq: number; // Inkrementiert bei jedem stabilen Paket im Hook
  manualApplySeq?: number; // Inkrementiert bei Klick auf „Wert übernehmen“
  onResetStability?: () => void; // Leert den 5-Paket-Stabilitätsbuffer im Hook
  onActiveStageChange?: (stageIndex: number) => void;
  darkMode?: boolean;
  accentColor?: string;
}

type GuardState = 'ARMED_INITIAL' | 'WAITING_FOR_DROP' | 'ARMED_AFTER_DROP';

/** Gewichtsschwelle (g), unter der die Waage als entlastet / leer gilt (kein Auto-Commit). */
const DROP_TO_EMPTY_GRAMS = 2.0;
/** Mindestabfall (g) ohne vollständiges Abheben, um die nächste Stufe scharf zu schalten. */
const MIN_STEP_DROP_GRAMS = 8.0;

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
  samplesInWindow = 0,
  packetSeq = 0,
  stableSeq,
  manualApplySeq = 0,
  onResetStability,
  onActiveStageChange,
  darkMode = true,
  accentColor,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Synchronisierte Refs gegen Stale Closures bei schnellen BLE-Notifications & Stoppuhr-Re-Renders
  const activeIndexRef = useRef(0);
  const activeRowIdRef = useRef<number | null>(rows[0]?.stage ?? null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const onChangeRowValueRef = useRef(onChangeRowValue);
  onChangeRowValueRef.current = onChangeRowValue;
  const onActiveStageChangeRef = useRef(onActiveStageChange);
  onActiveStageChangeRef.current = onActiveStageChange;
  const onResetStabilityRef = useRef(onResetStability);
  onResetStabilityRef.current = onResetStability;

  // Stabilitäts- & Drop-Guard-Zustandsautomat (komplett entkoppelt von Live-Vorschau und Fokus)
  const guardStateRef = useRef<GuardState>('ARMED_INITIAL');
  const baselineWeightRef = useRef<number | null>(null);
  const cycleIdRef = useRef(1);
  const committedForRowKeyRef = useRef<string | null>(null);
  const lastProcessedPacketSeqRef = useRef(packetSeq);
  const lastProcessedStableSeqRef = useRef(stableSeq);
  const lastLoggedSamplesRef = useRef(-1);
  const lastHandledManualSeqRef = useRef(manualApplySeq);
  // Verhindert, dass programmatischer Auto-Fokus (focusRow) als manuelles Tippen gewertet wird
  const isProgrammaticFocusRef = useRef(false);
  const isUserTypingRef = useRef(false);

  const devLog = useCallback((event: string, payload?: Record<string, unknown>) => {
    debugLog('weighing', event, payload);
  }, []);

  /** Zentrale, synchrone Zeilenumschaltung + Buffer-Reset (ohne Abhängigkeit von onFocus/onClick) */
  const switchToRow = useCallback(
    (
      targetIdx: number,
      reason: 'auto-advance' | 'manual-advance' | 'row-click' | 'input-focus' | 'clamp',
      options?: { nextGuardState?: GuardState; baselineWeight?: number | null; bumpCycle?: boolean; focusInput?: boolean }
    ) => {
      const currentRows = rowsRef.current;
      if (currentRows.length === 0) return;

      const clamped = Math.max(0, Math.min(currentRows.length - 1, targetIdx));
      const nextRow = currentRows[clamped];
      const prevIdx = activeIndexRef.current;
      const prevRowId = activeRowIdRef.current;

      activeIndexRef.current = clamped;
      activeRowIdRef.current = nextRow?.stage ?? null;
      setActiveIndex(clamped);
      onActiveStageChangeRef.current?.(clamped);

      if (options?.bumpCycle) {
        cycleIdRef.current += 1;
        committedForRowKeyRef.current = null;
      }

      if (options?.nextGuardState !== undefined) {
        guardStateRef.current = options.nextGuardState;
      }
      if (options && 'baselineWeight' in options) {
        baselineWeightRef.current = options.baselineWeight ?? null;
      }

      if (reason !== 'input-focus') {
        isUserTypingRef.current = false;
        lastLoggedSamplesRef.current = -1;
        onResetStabilityRef.current?.();
      }

      devLog('rowChange', {
        reason,
        fromIdx: prevIdx,
        fromRowId: prevRowId,
        toIdx: clamped,
        toRowId: nextRow?.stage ?? null,
        guardState: guardStateRef.current,
        baseline: baselineWeightRef.current,
        cycleId: cycleIdRef.current,
      });

      if (options?.focusInput && nextRow && !nextRow.isEmptyStage) {
        isProgrammaticFocusRef.current = true;
        requestAnimationFrame(() => {
          inputRefs.current[clamped]?.focus();
          // Sicherheits-Reset, falls das Feld bereits fokussiert war oder im Hintergrund-Tab kein focus-Event feuert
          window.setTimeout(() => {
            isProgrammaticFocusRef.current = false;
          }, 60);
        });
      }
    },
    [devLog]
  );

  /** Isolierter Commit-Helper: schreibt das Gewicht ausschließlich in die aktuelle Ref-Zeile und schaltet weiter */
  const commitWeightToRow = useCallback(
    (grams: number, source: 'auto' | 'manual', seqLabel: string) => {
      const idx = activeIndexRef.current;
      const currentRows = rowsRef.current;
      const currentRow = currentRows[idx];
      if (!currentRow || currentRow.isEmptyStage) return false;

      const rowKey = `${cycleIdRef.current}:${currentRow.stage}`;
      if (source === 'auto' && committedForRowKeyRef.current === rowKey) {
        return false;
      }

      committedForRowKeyRef.current = rowKey;
      const formatted = grams.toFixed(1);
      onChangeRowValueRef.current(idx, formatted);

      devLog('autoCommit', {
        source,
        seq: seqLabel,
        rowIdx: idx,
        rowId: currentRow.stage,
        grams: Number(formatted),
        rowKey,
      });

      const nextIdx = idx + 1;
      if (nextIdx < currentRows.length) {
        switchToRow(nextIdx, source === 'auto' ? 'auto-advance' : 'manual-advance', {
          nextGuardState: 'WAITING_FOR_DROP',
          baselineWeight: grams,
          focusInput: true,
        });
      } else {
        guardStateRef.current = 'WAITING_FOR_DROP';
        baselineWeightRef.current = grams;
        lastLoggedSamplesRef.current = -1;
        onResetStabilityRef.current?.();
      }
      return true;
    },
    [devLog, switchToRow]
  );

  // Beim Mount / Re-Aktivieren der Waage Stabilitätsbuffer sauber leeren & Initialzustand setzen
  useEffect(() => {
    if (!scaleEnabled) return;
    activeIndexRef.current = Math.max(0, Math.min(rowsRef.current.length - 1, activeIndexRef.current));
    activeRowIdRef.current = rowsRef.current[activeIndexRef.current]?.stage ?? null;
    guardStateRef.current = 'ARMED_INITIAL';
    baselineWeightRef.current = null;
    committedForRowKeyRef.current = null;
    isUserTypingRef.current = false;
    lastLoggedSamplesRef.current = -1;
    lastProcessedPacketSeqRef.current = packetSeq;
    lastProcessedStableSeqRef.current = stableSeq;
    onResetStabilityRef.current?.();
    onActiveStageChangeRef.current?.(activeIndexRef.current);
  }, [scaleEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sicherheits-Clamp, falls sich die Stufenanzahl verringert
  useEffect(() => {
    if (rows.length > 0 && activeIndexRef.current >= rows.length) {
      switchToRow(rows.length - 1, 'clamp', { nextGuardState: 'ARMED_INITIAL', baselineWeight: null });
    }
  }, [rows.length, switchToRow]);

  // Stabilitäts- & Drop-Guard-Pipeline: reagiert rein auf neue Waagen-Pakete (kein onFocus/onClick nötig)
  useEffect(() => {
    if (!scaleEnabled || transferMode !== 'auto-stable') return;
    if (liveGrams === null) return;

    const hasNewPacket = packetSeq !== lastProcessedPacketSeqRef.current;
    const hasNewStable = stableSeq !== lastProcessedStableSeqRef.current;
    if (!hasNewPacket && !hasNewStable) return;

    lastProcessedPacketSeqRef.current = packetSeq;
    if (hasNewStable) {
      lastProcessedStableSeqRef.current = stableSeq;
    }

    const idx = activeIndexRef.current;
    const currentRow = rowsRef.current[idx];
    if (!currentRow || currentRow.isEmptyStage) return;

    const guard = guardStateRef.current;
    const baseline = baselineWeightRef.current;

    // 1) Zustand WAITING_FOR_DROP: auf Abheben (<= DROP_TO_EMPTY_GRAMS) oder deutlichen Abfall (>= 8g) warten
    if (guard === 'WAITING_FOR_DROP') {
      const liftedOff = liveGrams <= DROP_TO_EMPTY_GRAMS;
      const steppedDown = baseline !== null && baseline - liveGrams >= MIN_STEP_DROP_GRAMS;

      if (liftedOff || steppedDown) {
        guardStateRef.current = 'ARMED_AFTER_DROP';
        // Kein lastCommittedWeight-Blocker: Baseline löschen, damit auch ein identisches/nahes Zielgewicht
        // beim erneuten Auflegen in der neuen Zeile sofort übernommen wird.
        baselineWeightRef.current = null;
        isUserTypingRef.current = false;
        lastLoggedSamplesRef.current = -1;
        onResetStabilityRef.current?.();

        devLog('dropDetected', {
          reason: liftedOff ? 'lift-off' : 'step-drop',
          rowIdx: idx,
          rowId: currentRow.stage,
          liveGrams,
          prevBaseline: baseline,
          nextGuard: guardStateRef.current,
        });
      }
      return;
    }

    // 2) Leere Waage (<= DROP_TO_EMPTY_GRAMS) niemals automatisch in eine Stufe eintragen
    if (liveGrams <= DROP_TO_EMPTY_GRAMS) {
      return;
    }

    // 3) Nicht überschreiben, solange der Nutzer aktiv manuell in diesem Feld tippt
    if (isUserTypingRef.current) {
      return;
    }

    // 4) Kompaktes Stability-Tick-Logging (nur bei Fortschritt im 5-Paket-Fenster)
    const targetSamples = COSORI_CONFIG.stabilityWindowPackets;
    if (samplesInWindow > 0 && samplesInWindow !== lastLoggedSamplesRef.current) {
      lastLoggedSamplesRef.current = samplesInWindow;
      devLog('stabilityTick', {
        rowIdx: idx,
        rowId: currentRow.stage,
        guard,
        liveGrams,
        samples: `${samplesInWindow}/${targetSamples}`,
        stable: isStable,
        packetSeq,
      });
    }

    // 5) Commit ausschließlich, wenn das 5-Paket-Fenster stabil ist
    if (isStable && samplesInWindow >= targetSamples) {
      commitWeightToRow(liveGrams, 'auto', `p${packetSeq}/s${stableSeq}`);
    }
  }, [
    scaleEnabled,
    transferMode,
    packetSeq,
    stableSeq,
    liveGrams,
    isStable,
    samplesInWindow,
    commitWeightToRow,
    devLog,
  ]);

  // Manuelle Übernahme über „Wert übernehmen“-Button in der ScaleBar
  useEffect(() => {
    if (!scaleEnabled || manualApplySeq === lastHandledManualSeqRef.current) return;
    lastHandledManualSeqRef.current = manualApplySeq;
    if (liveGrams === null) return;

    commitWeightToRow(liveGrams, 'manual', `m${manualApplySeq}`);
  }, [manualApplySeq, scaleEnabled, liveGrams, commitWeightToRow]);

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
                    if (scaleEnabled && idx !== activeIndexRef.current) {
                      switchToRow(idx, 'row-click', {
                        nextGuardState: 'ARMED_INITIAL',
                        baselineWeight: null,
                        bumpCycle: true,
                      });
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
                        onKeyDown={(e) => {
                          if (!['Tab', 'Enter', 'Escape'].includes(e.key)) {
                            isUserTypingRef.current = true;
                          }
                        }}
                        onFocus={() => {
                          if (isProgrammaticFocusRef.current) {
                            isProgrammaticFocusRef.current = false;
                            return;
                          }
                          if (idx !== activeIndexRef.current) {
                            switchToRow(idx, 'input-focus', {
                              nextGuardState: 'ARMED_INITIAL',
                              baselineWeight: null,
                              bumpCycle: true,
                            });
                          }
                        }}
                        onBlur={() => {
                          isUserTypingRef.current = false;
                        }}
                        onChange={(e) => {
                          isUserTypingRef.current = true;
                          onChangeRowValueRef.current(idx, e.target.value);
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
