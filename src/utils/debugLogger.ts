export type DebugScope = 'scale' | 'weighing' | 'general';

export interface DebugFlags {
  debugEnabled: boolean;
  scaleDebugEnabled: boolean;
  weighingDebugEnabled: boolean;
}

export const DEBUG_STORAGE_KEYS = {
  master: 'bw_debug_enabled',
  scale: 'bw_debug_scale_enabled',
  weighing: 'bw_debug_weighing_enabled',
} as const;

export const EMPTY_DEBUG_FLAGS: DebugFlags = {
  debugEnabled: false,
  scaleDebugEnabled: false,
  weighingDebugEnabled: false,
};

let currentIsAdmin = false;
let currentFlags: DebugFlags = { ...EMPTY_DEBUG_FLAGS };

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function purgeStoredDebugFlags(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(DEBUG_STORAGE_KEYS.master);
    storage.removeItem(DEBUG_STORAGE_KEYS.scale);
    storage.removeItem(DEBUG_STORAGE_KEYS.weighing);
  } catch {
    // Optional (z. B. privater Modus)
  }
}

export function readStoredDebugFlags(isAdmin: boolean): DebugFlags {
  if (!isAdmin) {
    purgeStoredDebugFlags();
    return { ...EMPTY_DEBUG_FLAGS };
  }

  const storage = getStorage();
  if (!storage) return { ...EMPTY_DEBUG_FLAGS };

  try {
    return {
      debugEnabled: storage.getItem(DEBUG_STORAGE_KEYS.master) === 'true',
      scaleDebugEnabled: storage.getItem(DEBUG_STORAGE_KEYS.scale) === 'true',
      weighingDebugEnabled: storage.getItem(DEBUG_STORAGE_KEYS.weighing) === 'true',
    };
  } catch {
    return { ...EMPTY_DEBUG_FLAGS };
  }
}

export function persistDebugFlags(isAdmin: boolean, flags: DebugFlags): void {
  if (!isAdmin) {
    purgeStoredDebugFlags();
    return;
  }

  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(DEBUG_STORAGE_KEYS.master, flags.debugEnabled ? 'true' : 'false');
    storage.setItem(DEBUG_STORAGE_KEYS.scale, flags.scaleDebugEnabled ? 'true' : 'false');
    storage.setItem(DEBUG_STORAGE_KEYS.weighing, flags.weighingDebugEnabled ? 'true' : 'false');
  } catch {
    // Optional
  }
}

/**
 * Synchronisiert den zentralen Admin-Debug-Status für nicht-reaktive Logger-Aufrufe.
 * Bei fehlender Admin-Rolle werden sämtliche Flags hart auf `false` gesetzt und
 * manipulierte localStorage-Einträge bereinigt.
 */
export function syncAdminDebugState(isAdmin: boolean, flags: DebugFlags): void {
  if (!isAdmin) {
    currentIsAdmin = false;
    currentFlags = { ...EMPTY_DEBUG_FLAGS };
    return;
  }

  currentIsAdmin = true;
  currentFlags = {
    debugEnabled: Boolean(flags.debugEnabled),
    scaleDebugEnabled: Boolean(flags.scaleDebugEnabled),
    weighingDebugEnabled: Boolean(flags.weighingDebugEnabled),
  };
}

export function isDebugFlagEnabled(scope: DebugScope): boolean {
  if (!currentIsAdmin) return false;
  if (currentFlags.debugEnabled) return true;
  if (scope === 'scale') return currentFlags.scaleDebugEnabled;
  if (scope === 'weighing') return currentFlags.weighingDebugEnabled;
  return false;
}

export function debugLog(
  scope: DebugScope,
  event: string,
  payload?: Record<string, unknown>
): void {
  if (!isDebugFlagEnabled(scope)) return;
  const label = scope === 'weighing' ? 'SpeedScale' : scope === 'scale' ? 'Scale' : 'Debug';
  console.debug(`[${label}] ${event}`, payload ?? {});
}
