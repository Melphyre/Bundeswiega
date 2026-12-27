import React from 'react';
import type { LiveSyncStatus } from '../hooks/useLiveSync';

interface LiveSyncStatusBadgeProps {
  status: LiveSyncStatus;
  darkMode?: boolean;
  className?: string;
}

export const LiveSyncStatusBadge: React.FC<LiveSyncStatusBadgeProps> = ({
  status,
  darkMode = true,
  className = '',
}) => {
  if (status === 'live') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black border ${
          darkMode
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
            : 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30'
        } ${className}`}
        title="Realtime verbunden"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span>Live</span>
      </span>
    );
  }

  if (status === 'polling') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black border ${
          darkMode
            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            : 'bg-amber-500/10 text-amber-700 border-amber-500/30'
        } ${className}`}
        title="Realtime unterbrochen – automatisches Polling aktiv (alle 4 Sek.)"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        <span>Polling</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black border ${
        darkMode
          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
          : 'bg-rose-500/10 text-rose-700 border-rose-500/30'
      } ${className}`}
      title="Offline – Verbindung getrennt"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
      <span>Getrennt</span>
    </span>
  );
};

export default LiveSyncStatusBadge;
