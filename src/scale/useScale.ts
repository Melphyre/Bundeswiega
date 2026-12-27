import { useCallback, useEffect, useRef, useState } from 'react';
import {
  COSORI_CONFIG,
  dataViewToHex,
  isCompatibleScaleBrowser,
  parseWeight,
  StabilityResult,
} from './cosoriConfig';
import { debugLog } from '../utils/debugLogger';

export type ScaleStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
export type TransferMode = 'auto-stable' | 'manual';
export type ScalePhase = 'start' | 'round';

export interface ScaleTarget {
  phase: ScalePhase;
  playerIndex: number;
}

export interface DebugLogEntry {
  id: number;
  timestamp: string;
  hex: string;
  parsed: StabilityResult | null;
  valid: boolean;
}

interface UseScaleOptions {
  /** Framework-Callback zum Schreiben des Gewichts in Startgewicht oder Runden-Feld */
  onApplyGrams: (grams: number, target: ScaleTarget | null) => void;
  /** Optional: verhindert Auto-Übernahme während aktiver manueller Eingabe */
  isUserEditing?: () => boolean;
  /** Striktes Admin-Gate für Debug-Flags, Hex-Logs & Console-Ausgaben */
  isAdmin?: boolean;
  /** Zentrales Debug-Flag aus useAdminDebug */
  debugEnabled?: boolean;
  /** Optionaler Setter zum Synchronisieren des Scale-Debug-Flags in useAdminDebug */
  onDebugEnabledChange?: (enabled: boolean) => void;
}

const MODE_KEY = 'bw_scale_transfer_mode';

function readInitialMode(): TransferMode {
  try {
    const v = window.sessionStorage.getItem(MODE_KEY);
    return v === 'manual' ? 'manual' : 'auto-stable';
  } catch {
    return 'auto-stable';
  }
}

function formatTime(d: Date): string {
  return (
    d.toLocaleTimeString('de-DE', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + `.${String(d.getMilliseconds()).padStart(3, '0')}`
  );
}

function mapError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotFoundError') return 'Auswahl abgebrochen oder kein Gerät gefunden.';
    if (err.name === 'SecurityError') return 'Bluetooth blockiert (HTTPS & Klick erforderlich).';
    if (err.name === 'NetworkError') return 'Verbindung fehlgeschlagen oder Waage außer Reichweite.';
    if (err.name === 'NotSupportedError') return 'GATT-Dienst oder Characteristic nicht verfügbar.';
  }
  return err instanceof Error ? `Bluetooth-Fehler: ${err.message}` : 'Unbekannter Bluetooth-Fehler.';
}

export function useScale({
  onApplyGrams,
  isUserEditing,
  isAdmin = false,
  debugEnabled: externalDebugEnabled,
  onDebugEnabledChange,
}: UseScaleOptions) {
  const isSupported = isCompatibleScaleBrowser();
  const effectiveIsAdmin = Boolean(isAdmin);

  const [scaleEnabledInGame, setScaleEnabledInGame] = useState(false);
  const [activeTarget, setActiveTarget] = useState<ScaleTarget | null>({
    phase: 'start',
    playerIndex: 0,
  });

  const [status, setStatus] = useState<ScaleStatus>('disconnected');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [liveWeight, setLiveWeight] = useState<StabilityResult | null>(null);
  const [stableSeq, setStableSeq] = useState(0);
  const [packetSeq, setPacketSeq] = useState(0);
  const [transferMode, setTransferModeState] = useState<TransferMode>(readInitialMode);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [internalDebugEnabled, setInternalDebugEnabled] = useState(false);
  const [debugLogs, setDebugLogs] = useState<DebugLogEntry[]>([]);

  const effectiveDebugEnabled = effectiveIsAdmin
    ? Boolean(externalDebugEnabled !== undefined ? externalDebugEnabled : internalDebugEnabled)
    : false;

  const setDebugEnabled = useCallback(
    (enabled: boolean) => {
      if (!effectiveIsAdmin) {
        setInternalDebugEnabled(false);
        setDebugLogs([]);
        return;
      }
      const next = Boolean(enabled);
      if (onDebugEnabledChange) {
        onDebugEnabledChange(next);
      } else {
        setInternalDebugEnabled(next);
      }
      if (!next) {
        setDebugLogs([]);
      }
    },
    [effectiveIsAdmin, onDebugEnabledChange]
  );

  // Sofortiges Verwerfen von Debug-Logs, falls Admin-Status entfällt oder Debug ausgeschaltet wird
  useEffect(() => {
    if (!effectiveIsAdmin || !effectiveDebugEnabled) {
      setDebugLogs((prev) => (prev.length === 0 ? prev : []));
    }
    if (!effectiveIsAdmin) {
      setInternalDebugEnabled(false);
    }
  }, [effectiveIsAdmin, effectiveDebugEnabled]);

  const deviceRef = useRef<BluetoothDevice | null>(null);
  const charRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const manualDisconnectRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectCountRef = useRef(0);
  const logIdRef = useRef(0);
  const recentWeightsRef = useRef<number[]>([]);
  const stableSeqRef = useRef(0);
  const packetSeqRef = useRef(0);
  const unmountedRef = useRef(false);

  const onApplyRef = useRef(onApplyGrams);
  onApplyRef.current = onApplyGrams;
  const editingRef = useRef(isUserEditing);
  editingRef.current = isUserEditing;
  const modeRef = useRef(transferMode);
  modeRef.current = transferMode;
  const targetRef = useRef(activeTarget);
  targetRef.current = activeTarget;
  const captureHexLogsRef = useRef(effectiveIsAdmin && effectiveDebugEnabled);
  captureHexLogsRef.current = effectiveIsAdmin && effectiveDebugEnabled;

  const clearTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const handleNotification = useCallback((event: Event) => {
    const ch = event.target as BluetoothRemoteGATTCharacteristic | null;
    const value = ch?.value;
    if (!value || unmountedRef.current) return;

    const hex = dataViewToHex(value);
    const parsed = parseWeight(value);

    if (!parsed) {
      if (captureHexLogsRef.current) {
        logIdRef.current += 1;
        setDebugLogs((prev) =>
          [
            {
              id: logIdRef.current,
              timestamp: formatTime(new Date()),
              hex,
              parsed: null,
              valid: false,
            },
            ...prev,
          ].slice(0, 200)
        );
        debugLog('scale', 'invalidPacket', { hex });
      }
      return; // Still ignorieren (keine Auto-Übernahme, kein Crash)
    }

    const history = [...recentWeightsRef.current, parsed.grams].slice(
      -COSORI_CONFIG.stabilityWindowPackets
    );
    recentWeightsRef.current = history;

    const stable =
      history.length >= COSORI_CONFIG.stabilityWindowPackets &&
      history.every(
        (w) => Math.abs(w - parsed.grams) <= COSORI_CONFIG.stabilityToleranceGrams
      );

    const nextWeight: StabilityResult = {
      grams: parsed.grams,
      stable,
      samplesInWindow: history.length,
    };

    setLiveWeight(nextWeight);
    packetSeqRef.current += 1;
    setPacketSeq(packetSeqRef.current);
    if (stable) {
      stableSeqRef.current += 1;
      setStableSeq(stableSeqRef.current);
    }
    if (captureHexLogsRef.current) {
      logIdRef.current += 1;
      setDebugLogs((prev) =>
        [
          {
            id: logIdRef.current,
            timestamp: formatTime(new Date()),
            hex,
            parsed: nextWeight,
            valid: true,
          },
          ...prev,
        ].slice(0, 200)
      );
      if (stable) {
        debugLog('scale', 'packetStable', {
          grams: parsed.grams,
          samples: history.length,
          packetSeq: packetSeqRef.current,
        });
      }
    }

    if (stable && modeRef.current === 'auto-stable' && !editingRef.current?.()) {
      onApplyRef.current(parsed.grams, targetRef.current);
    }
  }, []);

  const detachChar = useCallback(() => {
    if (charRef.current) {
      charRef.current.removeEventListener('characteristicvaluechanged', handleNotification);
      charRef.current = null;
    }
  }, [handleNotification]);

  const connectGatt = useCallback(
    async (device: BluetoothDevice) => {
      if (!device.gatt) throw new Error('GATT-Server nicht verfügbar.');

      detachChar();
      recentWeightsRef.current = [];
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(COSORI_CONFIG.serviceUuid);
      const characteristic = await service.getCharacteristic(COSORI_CONFIG.notifyCharacteristicUuid);

      charRef.current = characteristic;
      characteristic.addEventListener('characteristicvaluechanged', handleNotification);
      await characteristic.startNotifications();

      reconnectCountRef.current = 0;
      setReconnectAttempt(0);
      setErrorMessage(null);
      setStatus('connected');
    },
    [detachChar, handleNotification]
  );

  const scheduleReconnect = useCallback(
    (device: BluetoothDevice) => {
      if (manualDisconnectRef.current || unmountedRef.current) return;

      if (reconnectCountRef.current >= COSORI_CONFIG.maxReconnectAttempts) {
        setStatus('error');
        setErrorMessage('Verbindung unterbrochen (3/3 Versuche fehlgeschlagen). Bitte neu verbinden.');
        return;
      }

      reconnectCountRef.current += 1;
      setReconnectAttempt(reconnectCountRef.current);
      setStatus('connecting');
      setErrorMessage(`Verbindung verloren – Reconnect ${reconnectCountRef.current}/3…`);

      const delay = COSORI_CONFIG.reconnectBaseDelayMs * reconnectCountRef.current;
      clearTimer();
      reconnectTimerRef.current = window.setTimeout(async () => {
        try {
          await connectGatt(device);
        } catch (err) {
          if (!manualDisconnectRef.current && !unmountedRef.current) {
            scheduleReconnect(device);
          } else {
            setStatus('error');
            setErrorMessage(mapError(err));
          }
        }
      }, delay);
    },
    [clearTimer, connectGatt]
  );

  const handleDisconnected = useCallback(() => {
    detachChar();
    if (unmountedRef.current) return;
    if (manualDisconnectRef.current) {
      setStatus('disconnected');
      setErrorMessage(null);
      return;
    }
    if (deviceRef.current) scheduleReconnect(deviceRef.current);
    else setStatus('disconnected');
  }, [detachChar, scheduleReconnect]);

  const disconnect = useCallback(async () => {
    manualDisconnectRef.current = true;
    clearTimer();
    reconnectCountRef.current = 0;
    setReconnectAttempt(0);

    if (charRef.current) {
      try {
        await charRef.current.stopNotifications();
      } catch {
        // Bereits getrennt
      }
    }
    detachChar();

    const dev = deviceRef.current;
    if (dev) {
      dev.removeEventListener('gattserverdisconnected', handleDisconnected);
      if (dev.gatt?.connected) {
        try {
          dev.gatt.disconnect();
        } catch {
          // Ignorieren
        }
      }
    }
    recentWeightsRef.current = [];
    setLiveWeight(null);
    setStatus('disconnected');
    setErrorMessage(null);
  }, [clearTimer, detachChar, handleDisconnected]);

  const connect = useCallback(async () => {
    if (!isSupported) {
      setStatus('error');
      setErrorMessage('Bitte Chrome oder Edge (Android, PC, Mac) per HTTPS verwenden. Auf dem iPhone nicht möglich.');
      return;
    }

    manualDisconnectRef.current = false;
    clearTimer();
    reconnectCountRef.current = 0;
    recentWeightsRef.current = [];
    setReconnectAttempt(0);
    setErrorMessage(null);
    setStatus('connecting');

    try {
      const device = await navigator.bluetooth!.requestDevice({
        filters: [{ namePrefix: COSORI_CONFIG.namePrefix }],
        optionalServices: [COSORI_CONFIG.serviceUuid],
      });

      if (deviceRef.current) {
        deviceRef.current.removeEventListener('gattserverdisconnected', handleDisconnected);
      }
      deviceRef.current = device;
      setDeviceName(device.name || COSORI_CONFIG.namePrefix);
      device.addEventListener('gattserverdisconnected', handleDisconnected);

      await connectGatt(device);
    } catch (err) {
      if (unmountedRef.current) return;
      setStatus('error');
      setErrorMessage(mapError(err));
    }
  }, [clearTimer, connectGatt, handleDisconnected, isSupported]);

  /** Schneller Reconnect ohne zwingend neuen Dialog, falls Gerät noch im Ref liegt */
  const reconnectNow = useCallback(async () => {
    const dev = deviceRef.current;
    if (!dev?.gatt) {
      await connect();
      return;
    }
    manualDisconnectRef.current = false;
    clearTimer();
    reconnectCountRef.current = 0;
    setReconnectAttempt(0);
    setStatus('connecting');
    setErrorMessage(null);
    try {
      await connectGatt(dev);
    } catch {
      await connect();
    }
  }, [clearTimer, connect, connectGatt]);

  const resetStability = useCallback(() => {
    recentWeightsRef.current = [];
    setLiveWeight((prev) =>
      prev && (prev.stable || prev.samplesInWindow > 0)
        ? { ...prev, stable: false, samplesInWindow: 0 }
        : prev
    );
  }, []);

  const applyCurrentWeight = useCallback(() => {
    if (liveWeight) onApplyRef.current(liveWeight.grams, targetRef.current);
  }, [liveWeight]);

  const setTransferMode = useCallback((mode: TransferMode) => {
    setTransferModeState(mode);
    try {
      window.sessionStorage.setItem(MODE_KEY, mode);
    } catch {
      // Optional
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      manualDisconnectRef.current = true;
      clearTimer();
      detachChar();
      const dev = deviceRef.current;
      if (dev) {
        dev.removeEventListener('gattserverdisconnected', handleDisconnected);
        if (dev.gatt?.connected) {
          try {
            dev.gatt.disconnect();
          } catch {
            // Ignorieren
          }
        }
      }
    };
  }, [clearTimer, detachChar, handleDisconnected]);

  return {
    isSupported,
    scaleEnabledInGame,
    setScaleEnabledInGame,
    activeTarget,
    setActiveTarget,
    status,
    errorMessage,
    deviceName,
    liveWeight,
    stableSeq,
    packetSeq,
    resetStability,
    transferMode,
    setTransferMode,
    reconnectAttempt,
    isAdminDebugAllowed: effectiveIsAdmin,
    debugEnabled: effectiveDebugEnabled,
    setDebugEnabled,
    debugLogs: effectiveIsAdmin ? debugLogs : [],
    clearDebugLogs: () => setDebugLogs([]),
    connect,
    reconnectNow,
    disconnect,
    applyCurrentWeight,
  };
}
