import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type LiveSyncStatus = 'live' | 'polling' | 'disconnected';
export type LiveSyncRefreshReason = 'poll' | 'visibility' | 'online' | 'subscribed';

const RECONNECT_BACKOFF_MS = [2000, 5000, 10000];

export interface UseLiveSyncOptions {
  enabled: boolean;
  /** Eindeutiger Schlüssel der überwachten Ressource; bei Wechsel wird der Kanal neu aufgebaut. */
  channelKey: string;
  /** Polling-Intervall als Notnetz in Millisekunden (Standard: 4000 ms). */
  pollIntervalMs?: number;
  /** Erstellt und abonniert einen Supabase-Realtime-Kanal. */
  createChannel: (onStatus: (status: string) => void) => RealtimeChannel | null;
  /** Entfernt einen Supabase-Realtime-Kanal sauber. */
  removeChannel: (channel: RealtimeChannel) => void;
  /** Callback zum Prüfen/Neuladen von Daten (poll = leichtgewichtiger updated_at-Check möglich). */
  onRefresh: (reason: LiveSyncRefreshReason) => void | Promise<void>;
}

function getIsOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function getIsVisible(): boolean {
  if (typeof document === 'undefined') return true;
  return document.visibilityState === 'visible';
}

/**
 * Gemeinsames Live-Sync-Notnetz für Realtime-Kanäle:
 * - Polling alle 4 s (nur bei sichtbarem Fenster und Online-Status)
 * - Sofortiges Neuladen bei visibilitychange (visible) und online-Event
 * - Automatischer Neuaufbau des Kanals mit Backoff bei CHANNEL_ERROR / TIMED_OUT / CLOSED
 * - Kompakte Status-Rückgabe: 'live' | 'polling' | 'disconnected'
 */
export function useLiveSync({
  enabled,
  channelKey,
  pollIntervalMs = 4000,
  createChannel,
  removeChannel,
  onRefresh,
}: UseLiveSyncOptions): { syncStatus: LiveSyncStatus; reconnectNow: () => void } {
  const [syncStatus, setSyncStatus] = useState<LiveSyncStatus>(() =>
    getIsOnline() ? 'polling' : 'disconnected'
  );

  const createChannelRef = useRef(createChannel);
  const removeChannelRef = useRef(removeChannel);
  const onRefreshRef = useRef(onRefresh);

  createChannelRef.current = createChannel;
  removeChannelRef.current = removeChannel;
  onRefreshRef.current = onRefresh;

  const activeChannelRef = useRef<RealtimeChannel | null>(null);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generationRef = useRef(0);
  const isMountedRef = useRef(true);
  const isSubscribedRef = useRef(false);
  const isPollInFlightRef = useRef(false);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const teardownChannel = useCallback(() => {
    clearRetryTimer();
    isSubscribedRef.current = false;
    const ch = activeChannelRef.current;
    activeChannelRef.current = null;
    if (ch) {
      try {
        removeChannelRef.current(ch);
      } catch {
        // Ignorieren, falls Kanal bereits geschlossen
      }
    }
  }, [clearRetryTimer]);

  const runRefresh = useCallback(async (reason: LiveSyncRefreshReason) => {
    if (reason === 'poll') {
      if (isPollInFlightRef.current) return;
      isPollInFlightRef.current = true;
      try {
        await onRefreshRef.current(reason);
      } finally {
        isPollInFlightRef.current = false;
      }
      return;
    }
    await onRefreshRef.current(reason);
  }, []);

  const connectChannelRef = useRef<() => void>(() => {});

  const scheduleReconnect = useCallback(() => {
    if (!isMountedRef.current || !getIsOnline()) return;
    if (retryTimerRef.current !== null) return;

    const delay =
      RECONNECT_BACKOFF_MS[Math.min(retryCountRef.current, RECONNECT_BACKOFF_MS.length - 1)];
    retryCountRef.current += 1;

    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (!isMountedRef.current || !getIsOnline()) return;
      connectChannelRef.current();
    }, delay);
  }, []);

  const connectChannel = useCallback(() => {
    if (!isMountedRef.current) return;
    teardownChannel();

    if (!getIsOnline()) {
      setSyncStatus('disconnected');
      return;
    }

    const gen = ++generationRef.current;
    setSyncStatus((prev) => (prev === 'live' ? 'polling' : prev === 'disconnected' ? 'polling' : prev));

    let created: RealtimeChannel | null = null;
    try {
      created = createChannelRef.current((status: string) => {
        if (!isMountedRef.current || gen !== generationRef.current) return;

        if (status === 'SUBSCRIBED') {
          isSubscribedRef.current = true;
          retryCountRef.current = 0;
          clearRetryTimer();
          setSyncStatus('live');
          void runRefresh('subscribed');
          return;
        }

        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          isSubscribedRef.current = false;
          const staleChannel = activeChannelRef.current;
          activeChannelRef.current = null;
          if (staleChannel) {
            try {
              removeChannelRef.current(staleChannel);
            } catch {
              // Ignorieren
            }
          }

          if (!getIsOnline()) {
            setSyncStatus('disconnected');
          } else {
            setSyncStatus('polling');
            scheduleReconnect();
          }
        }
      });
    } catch {
      if (isMountedRef.current && gen === generationRef.current) {
        setSyncStatus(getIsOnline() ? 'polling' : 'disconnected');
        scheduleReconnect();
      }
      return;
    }

    if (gen === generationRef.current) {
      activeChannelRef.current = created;
      if (!created) {
        setSyncStatus(getIsOnline() ? 'polling' : 'disconnected');
      }
    } else if (created) {
      try {
        removeChannelRef.current(created);
      } catch {
        // Ignorieren
      }
    }
  }, [clearRetryTimer, runRefresh, scheduleReconnect, teardownChannel]);

  connectChannelRef.current = connectChannel;

  const reconnectNow = useCallback(() => {
    retryCountRef.current = 0;
    clearRetryTimer();
    connectChannelRef.current();
  }, [clearRetryTimer]);

  useEffect(() => {
    isMountedRef.current = true;

    if (!enabled) {
      generationRef.current += 1;
      teardownChannel();
      return () => {
        isMountedRef.current = false;
      };
    }

    retryCountRef.current = 0;
    connectChannel();

    const pollTimer = setInterval(() => {
      if (!isMountedRef.current) return;
      if (!getIsVisible() || !getIsOnline()) return;
      void runRefresh('poll');
    }, pollIntervalMs);

    const handleVisibilityChange = () => {
      if (!isMountedRef.current) return;
      if (!getIsVisible()) return;
      void runRefresh('visibility');
      if (getIsOnline() && (!activeChannelRef.current || !isSubscribedRef.current)) {
        reconnectNow();
      }
    };

    const handleOnline = () => {
      if (!isMountedRef.current) return;
      retryCountRef.current = 0;
      clearRetryTimer();
      setSyncStatus('polling');
      void runRefresh('online');
      connectChannelRef.current();
    };

    const handleOffline = () => {
      if (!isMountedRef.current) return;
      clearRetryTimer();
      isSubscribedRef.current = false;
      setSyncStatus('disconnected');
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      isMountedRef.current = false;
      generationRef.current += 1;
      clearInterval(pollTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      teardownChannel();
    };
  }, [enabled, channelKey, pollIntervalMs, clearRetryTimer, connectChannel, reconnectNow, runRefresh, teardownChannel]);

  return { syncStatus, reconnectNow };
}
