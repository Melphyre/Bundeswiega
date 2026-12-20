import { useCallback, useEffect, useState } from 'react';
import {
  DEBUG_STORAGE_KEYS,
  DebugFlags,
  EMPTY_DEBUG_FLAGS,
  persistDebugFlags,
  purgeStoredDebugFlags,
  readStoredDebugFlags,
  syncAdminDebugState,
} from '../utils/debugLogger';

interface UseAdminDebugOptions {
  isAdmin: boolean;
  authLoading?: boolean;
}

const STORAGE_KEY_SET = new Set<string>(Object.values(DEBUG_STORAGE_KEYS));

/**
 * Zentrales Admin-Gate für sämtliche Debug-Flags und Debug-Logs.
 * - Bei fehlendem/unklarem Auth-Status (`authLoading === true` oder `isAdmin !== true`)
 *   sind sämtliche Flags strikt `false`.
 * - Manuell im `localStorage` gesetzte Flags von Nicht-Admins werden ignoriert und gelöscht.
 */
export function useAdminDebug({ isAdmin, authLoading = false }: UseAdminDebugOptions) {
  const effectiveIsAdmin = Boolean(isAdmin && !authLoading);

  const [flags, setFlags] = useState<DebugFlags>(() => ({ ...EMPTY_DEBUG_FLAGS }));

  // Effektive Flags sind für Nicht-Admins immer strikt false (auch vor Effect-Flush)
  const effectiveFlags: DebugFlags = effectiveIsAdmin ? flags : EMPTY_DEBUG_FLAGS;

  // Synchrones Update des Modul-Loggers, damit auch erste Effect-Ticks korrekt gegatet sind
  syncAdminDebugState(effectiveIsAdmin, effectiveFlags);

  // Sync beim Auth-Wechsel: für Admins laden, für Nicht-Admins sofort verwerfen & bereinigen
  useEffect(() => {
    if (authLoading) {
      syncAdminDebugState(false, EMPTY_DEBUG_FLAGS);
      return;
    }

    if (!isAdmin) {
      purgeStoredDebugFlags();
      setFlags({ ...EMPTY_DEBUG_FLAGS });
      syncAdminDebugState(false, EMPTY_DEBUG_FLAGS);
      return;
    }

    const stored = readStoredDebugFlags(true);
    setFlags(stored);
    syncAdminDebugState(true, stored);
  }, [isAdmin, authLoading]);

  // Schutz gegen manuelles Manipulieren der localStorage-Flags in anderen Tabs/DevTools
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key && !STORAGE_KEY_SET.has(e.key)) return;
      if (!effectiveIsAdmin) {
        purgeStoredDebugFlags();
        setFlags({ ...EMPTY_DEBUG_FLAGS });
        syncAdminDebugState(false, EMPTY_DEBUG_FLAGS);
        return;
      }
      const next = readStoredDebugFlags(true);
      setFlags(next);
      syncAdminDebugState(true, next);
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [effectiveIsAdmin]);

  const updateFlag = useCallback(
    (key: keyof DebugFlags, value: boolean) => {
      if (!effectiveIsAdmin) {
        purgeStoredDebugFlags();
        setFlags({ ...EMPTY_DEBUG_FLAGS });
        syncAdminDebugState(false, EMPTY_DEBUG_FLAGS);
        return;
      }

      setFlags((prev) => {
        const next: DebugFlags = { ...prev, [key]: Boolean(value) };
        persistDebugFlags(true, next);
        syncAdminDebugState(true, next);
        return next;
      });
    },
    [effectiveIsAdmin]
  );

  const setDebugEnabled = useCallback(
    (value: boolean) => updateFlag('debugEnabled', value),
    [updateFlag]
  );

  const setScaleDebugEnabled = useCallback(
    (value: boolean) => updateFlag('scaleDebugEnabled', value),
    [updateFlag]
  );

  const setWeighingDebugEnabled = useCallback(
    (value: boolean) => updateFlag('weighingDebugEnabled', value),
    [updateFlag]
  );

  const resetAllDebugFlags = useCallback(() => {
    purgeStoredDebugFlags();
    setFlags({ ...EMPTY_DEBUG_FLAGS });
    syncAdminDebugState(effectiveIsAdmin, EMPTY_DEBUG_FLAGS);
  }, [effectiveIsAdmin]);

  return {
    isAdmin: effectiveIsAdmin,
    debugEnabled: effectiveFlags.debugEnabled,
    scaleDebugEnabled: effectiveFlags.scaleDebugEnabled,
    weighingDebugEnabled: effectiveFlags.weighingDebugEnabled,
    setDebugEnabled,
    setScaleDebugEnabled,
    setWeighingDebugEnabled,
    resetAllDebugFlags,
  };
}
