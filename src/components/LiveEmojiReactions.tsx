import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../supabaseClient';
import { LOGO_URL } from '../constants';

export const LOGO_REACTION_KEY = 'logo' as const;

export interface LiveEmojiOption {
  key: string;
  label: string;
  type: 'emoji' | 'image';
  emoji?: string;
  imageUrl?: string;
}

export const LIVE_EMOJI_OPTIONS: ReadonlyArray<LiveEmojiOption> = [
  { key: '🔥', label: 'Feuer', type: 'emoji', emoji: '🔥' },
  { key: '👑', label: 'Krone', type: 'emoji', emoji: '👑' },
  { key: '🍺', label: 'Bier', type: 'emoji', emoji: '🍺' },
  { key: '👏', label: 'Applaus', type: 'emoji', emoji: '👏' },
  { key: '😱', label: 'Schock', type: 'emoji', emoji: '😱' },
  { key: '😂', label: 'Lachen', type: 'emoji', emoji: '😂' },
  { key: '🎯', label: 'Volltreffer', type: 'emoji', emoji: '🎯' },
  { key: '⚖️', label: 'Waage', type: 'emoji', emoji: '⚖️' },
  { key: LOGO_REACTION_KEY, label: 'Logo', type: 'image', imageUrl: LOGO_URL }
];

export const INGAME_EMOJIS_STORAGE_KEY = 'ingame_emojis_enabled';

const MAX_EMOJIS_PER_SECOND = 3;
const EMOJI_ANIMATION_DURATION_MS = 2500;
const MAX_CONCURRENT_REACTIONS = 45;

export interface LiveEmojiReactionItem {
  id: number;
  emoji: string;
  type?: 'emoji' | 'image';
  xStart: number;
}

export function getStoredEmojisEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(INGAME_EMOJIS_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setStoredEmojisEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(INGAME_EMOJIS_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

interface UseLiveEmojiReactionsOptions {
  gameId: string | null | undefined;
  emojisEnabled: boolean;
}

export function useLiveEmojiReactions({
  gameId,
  emojisEnabled
}: UseLiveEmojiReactionsOptions) {
  const [reactions, setReactions] = useState<LiveEmojiReactionItem[]>([]);
  const [rateLimited, setRateLimited] = useState(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const emojisEnabledRef = useRef<boolean>(emojisEnabled);
  const clickTimestampsRef = useRef<number[]>([]);
  const activeTimersRef = useRef<Map<number, number>>(new Map());
  const rateLimitTimerRef = useRef<number | null>(null);

  // Sync latest local preference into ref so incoming events check it immediately without re-subscribing
  useEffect(() => {
    emojisEnabledRef.current = emojisEnabled;
    if (!emojisEnabled) {
      // Clear any currently flying emojis (inkl. Logo-Reactions) when muted
      activeTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      activeTimersRef.current.clear();
      setReactions([]);
    }
  }, [emojisEnabled]);

  const removeReaction = useCallback((id: number) => {
    const timerId = activeTimersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      activeTimersRef.current.delete(id);
    }
    setReactions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const spawnReaction = useCallback(
    (payload: Partial<LiveEmojiReactionItem>) => {
      if (!emojisEnabledRef.current) return;
      if (typeof payload.emoji !== 'string' || !payload.emoji) return;

      const id = typeof payload.id === 'number' ? payload.id : Math.random();
      const rawX = typeof payload.xStart === 'number' ? payload.xStart : 50;
      const xStart = Math.max(8, Math.min(86, rawX));
      const reactionType: 'emoji' | 'image' =
        payload.type === 'image' || payload.emoji === LOGO_REACTION_KEY
          ? 'image'
          : 'emoji';

      setReactions((prev) => {
        if (prev.some((r) => r.id === id)) return prev;
        const next = [
          ...prev,
          { id, emoji: payload.emoji as string, type: reactionType, xStart }
        ];
        return next.length > MAX_CONCURRENT_REACTIONS
          ? next.slice(next.length - MAX_CONCURRENT_REACTIONS)
          : next;
      });

      const timerId = window.setTimeout(() => {
        activeTimersRef.current.delete(id);
        setReactions((prev) => prev.filter((item) => item.id !== id));
      }, EMOJI_ANIMATION_DURATION_MS + 100);

      activeTimersRef.current.set(id, timerId);
    },
    []
  );

  useEffect(() => {
    if (!gameId) {
      channelRef.current = null;
      return;
    }

    const channel = supabase
      .channel(`game_stream_${gameId}`, {
        config: {
          broadcast: { self: true }
        }
      })
      .on('broadcast', { event: 'emoji_reaction' }, ({ payload }) => {
        if (!emojisEnabledRef.current) return;
        if (!payload || typeof payload !== 'object') return;
        spawnReaction(payload as Partial<LiveEmojiReactionItem>);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      activeTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      activeTimersRef.current.clear();
      if (rateLimitTimerRef.current !== null) {
        window.clearTimeout(rateLimitTimerRef.current);
        rateLimitTimerRef.current = null;
      }
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [gameId, spawnReaction]);

  const sendEmojiReaction = useCallback((reactionKey: string) => {
    const channel = channelRef.current;
    if (!channel) return;

    const now = Date.now();
    const recentClicks = clickTimestampsRef.current.filter((ts) => now - ts < 1000);
    if (recentClicks.length >= MAX_EMOJIS_PER_SECOND) {
      clickTimestampsRef.current = recentClicks;
      setRateLimited(true);
      if (rateLimitTimerRef.current !== null) {
        window.clearTimeout(rateLimitTimerRef.current);
      }
      rateLimitTimerRef.current = window.setTimeout(() => {
        setRateLimited(false);
        rateLimitTimerRef.current = null;
      }, 700);
      return;
    }

    recentClicks.push(now);
    clickTimestampsRef.current = recentClicks;

    const matchedOption = LIVE_EMOJI_OPTIONS.find((opt) => opt.key === reactionKey);
    const reactionType: 'emoji' | 'image' =
      matchedOption?.type === 'image' || reactionKey === LOGO_REACTION_KEY
        ? 'image'
        : 'emoji';

    const randomPercentage = Math.round((10 + Math.random() * 75) * 10) / 10;
    const payload: LiveEmojiReactionItem = {
      emoji: reactionKey,
      type: reactionType,
      id: Math.random(),
      xStart: randomPercentage
    };

    channel.send({
      type: 'broadcast',
      event: 'emoji_reaction',
      payload
    });
  }, []);

  return {
    reactions,
    rateLimited,
    sendEmojiReaction,
    removeReaction
  };
}

interface LiveEmojiOverlayProps {
  reactions: LiveEmojiReactionItem[];
  onComplete: (id: number) => void;
}

export const LiveEmojiOverlay: React.FC<LiveEmojiOverlayProps> = ({
  reactions,
  onComplete
}) => {
  if (reactions.length === 0) return null;

  return (
    <div
      className="fixed top-0 bottom-0 right-0 w-1/2 pointer-events-none z-[1100] overflow-hidden select-none"
      aria-hidden="true"
    >
      {reactions.map((item) => {
        const option = LIVE_EMOJI_OPTIONS.find((opt) => opt.key === item.emoji);
        const isImage =
          item.type === 'image' ||
          item.emoji === LOGO_REACTION_KEY ||
          option?.type === 'image';
        const imageSrc = option?.imageUrl || LOGO_URL;

        return (
          <span
            key={item.id}
            onAnimationEnd={() => onComplete(item.id)}
            style={{ left: `${item.xStart}%` }}
            className="live-emoji-float inline-flex items-center justify-center text-3xl sm:text-4xl leading-none"
          >
            {isImage ? (
              <img
                src={imageSrc}
                alt={option?.label || 'Logo'}
                draggable={false}
                decoding="async"
                className="w-9 h-9 sm:w-11 sm:h-11 object-contain rounded-xl select-none pointer-events-none"
              />
            ) : (
              item.emoji
            )}
          </span>
        );
      })}
    </div>
  );
};

interface LiveEmojiBarProps {
  onSend: (emoji: string) => void;
  rateLimited?: boolean;
  darkMode?: boolean;
}

export const LiveEmojiBar: React.FC<LiveEmojiBarProps> = ({
  onSend,
  rateLimited = false,
  darkMode = true
}) => {
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[1060] max-w-[95vw] pb-safe">
      <div
        className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-2 rounded-2xl border backdrop-blur-md shadow-2xl transition-all overflow-x-auto ${
          darkMode
            ? 'bg-gray-900/65 border-white/15 text-white'
            : 'bg-white/75 border-gray-300/60 text-gray-900'
        } ${rateLimited ? 'ring-2 ring-amber-400/60' : ''}`}
      >
        {LIVE_EMOJI_OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => onSend(option.key)}
            aria-label={`Reaktion ${option.label} senden`}
            title={`Reaktion ${option.label} senden`}
            className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-xl flex items-center justify-center text-lg sm:text-2xl cursor-pointer transition-transform duration-150 hover:scale-125 active:scale-90 hover:bg-white/10"
          >
            {option.type === 'image' && option.imageUrl ? (
              <img
                src={option.imageUrl}
                alt={option.label}
                draggable={false}
                decoding="async"
                className="w-6 h-6 sm:w-7 sm:h-7 object-contain rounded-lg select-none pointer-events-none"
              />
            ) : (
              <span>{option.emoji || option.key}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

interface InGameEmojiToggleProps {
  enabled: boolean;
  onToggle: () => void;
  darkMode?: boolean;
  className?: string;
}

export const InGameEmojiToggle: React.FC<InGameEmojiToggleProps> = ({
  enabled,
  onToggle,
  darkMode = true,
  className = ''
}) => {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label={
        enabled
          ? 'Live-Emoji-Reaktionen stummschalten'
          : 'Live-Emoji-Reaktionen aktivieren'
      }
      title={
        enabled
          ? 'Live-Emojis: Aktiv (klicken zum Stummschalten)'
          : 'Live-Emojis: Stummgeschaltet (klicken zum Aktivieren)'
      }
      className={`relative px-2.5 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
        enabled
          ? darkMode
            ? 'border-teal-500/40 bg-teal-500/15 text-teal-300 hover:bg-teal-500/25'
            : 'border-teal-500/40 bg-teal-500/10 text-teal-700 hover:bg-teal-500/20'
          : darkMode
          ? 'border-gray-600/50 bg-gray-800/70 text-gray-400 hover:text-gray-200'
          : 'border-gray-300 bg-gray-100 text-gray-500 hover:text-gray-800'
      } ${className}`}
    >
      <span className={`relative inline-flex items-center justify-center text-sm leading-none ${!enabled ? 'opacity-50' : ''}`}>
        <span>🔥</span>
        {!enabled && (
          <span
            aria-hidden="true"
            className="absolute inset-x-[-3px] top-1/2 h-[2px] -rotate-45 bg-red-500 rounded-full"
          />
        )}
      </span>
      <span className="hidden sm:inline text-[11px] font-black">
        {enabled ? 'Emojis An' : 'Emojis Aus'}
      </span>
    </button>
  );
};
