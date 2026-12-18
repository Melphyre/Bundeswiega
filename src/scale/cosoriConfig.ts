/**
 * Verifizierte BLE-Konfiguration für die Cosori CNS-R101S.
 * Es werden ausschließlich Notifications gelesen (Read-only / Notify).
 */

export const COSORI_CONFIG = {
  modelLabel: 'Cosori CNS-R101S',
  namePrefix: 'COSORI',

  // Bluetooth SIG 16-bit UUIDs (als number für Web Bluetooth optionalServices/getPrimaryService)
  serviceUuid: 0x1910,
  notifyCharacteristicUuid: 0x2c12,

  // Einstellbare Konstante: Anzahl aufeinanderfolgender gleicher Pakete für "stabil"
  stabilityWindowPackets: 5,

  // Toleranz in Gramm für Stabilitätsvergleich (0 = exakte Gleichheit)
  stabilityToleranceGrams: 0,

  maxReconnectAttempts: 3,
  reconnectBaseDelayMs: 1200,
} as const;

export interface ParsedWeight {
  /** Gewicht in Gramm (0,1-g-Schritte, negative Werte bei Tara erlaubt) */
  grams: number;
}

export interface StabilityResult {
  grams: number;
  stable: boolean;
  samplesInWindow: number;
}

/**
 * Dekodiert ein 12-Byte-Paket der Cosori CNS-R101S.
 * Gibt bei falscher Länge, falscher Kennung (FE EF) oder falscher Prüfsumme `null` zurück.
 */
export function parseWeight(dv: DataView): ParsedWeight | null {
  if (dv.byteLength < 12) return null;
  if (dv.getUint8(0) !== 0xfe || dv.getUint8(1) !== 0xef) return null;

  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += dv.getUint8(i);
  }
  if (((sum + 0x8f) & 0xff) !== dv.getUint8(11)) return null;

  const negative = dv.getUint8(6) === 1;
  const rawGrams = dv.getUint16(7, false) / 10;
  const grams = negative ? -rawGrams : rawGrams;

  return { grams };
}

export function dataViewToHex(view: DataView): string {
  const bytes: string[] = [];
  for (let i = 0; i < view.byteLength; i++) {
    bytes.push(view.getUint8(i).toString(16).padStart(2, '0').toUpperCase());
  }
  return bytes.join(' ');
}

export function formatGramsDe(grams: number): string {
  return `${grams.toLocaleString('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} g`;
}

export function isCompatibleScaleBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const hasBluetooth =
    typeof navigator.bluetooth !== 'undefined' &&
    typeof navigator.bluetooth.requestDevice === 'function';
  if (!hasBluetooth) return false;

  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return false;

  const isOpera = /OPR\/|Opera/i.test(ua);
  const isChrome = /Chrome\/|Chromium\/|CriOS\//i.test(ua) && !/Edg\//i.test(ua);
  return isChrome || isOpera;
}
