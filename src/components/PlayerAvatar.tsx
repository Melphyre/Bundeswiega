import React from 'react';
import { DEFAULT_AVATAR_URL, handleAvatarError, getAvatarUrl } from '../supabaseClient';
import { parseAvatarFrame } from '../constants/cosmeticsConfig';
import { usePlayerStandardPodium } from '../contexts/StandardPodiumContext';
import { PodiumSizeVariant, StandardPodiumBadge } from './StandardPodiumBadge';

export interface PlayerAvatarProps {
  /** Die URL des Profilbilds (null, undefined oder "" nutzt automatisch unknown.svg) */
  url?: string | null;
  /** Zusätzlicher Parameter / Alias für avatar_url */
  avatar_url?: string | null;
  /** Name des Spielers (für alt-Attribut und Fallback-Titel) */
  name?: string;
  /** Zusätzliche CSS-Klassen */
  className?: string;
  /** Optionale Rahmenfarbe oder Inline-Styles */
  style?: React.CSSProperties;
  /** Größe: Vordefiniert oder über className steuerbar */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  /** Freigeschalteter Kosmetik-Rahmen (z. B. oak_wood, neon-glow, neon-glow:#3B82F6, etc.) */
  avatar_frame?: string | null;
  avatarFrame?: string | null;
  frame?: string | null;
  /** Klick-Handler für interaktive Avatare (z. B. Großansicht & Details) */
  onClick?: (e: React.MouseEvent<HTMLImageElement>) => void;
  /** Tooltip-Titel */
  title?: string;
  /** Steuert, ob das Standardspiel-Siegerpodest unter dem Avatar angezeigt wird (Standard: true) */
  showPodium?: boolean;
  /** Optionale explizite Podestgröße */
  podiumSize?: PodiumSizeVariant;
}

const sizeClassesMap = {
  xs: 'w-5 h-5',
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
  xl: 'w-20 h-20',
  custom: '',
};

function resolvePodiumLayout(
  size: string | undefined,
  className: string,
  explicitSize?: PodiumSizeVariant
): { visible: boolean; variant: PodiumSizeVariant } {
  if (explicitSize) {
    return { visible: true, variant: explicitSize };
  }

  if (size === 'xs' || size === 'sm') {
    return { visible: false, variant: 'compact' };
  }
  if (size === 'md') {
    return { visible: true, variant: 'compact' };
  }
  if (size === 'lg') {
    return { visible: true, variant: 'md' };
  }
  if (size === 'xl') {
    return { visible: true, variant: 'lg' };
  }

  // Breite aus Tailwind-Klassen (z. B. w-5, w-8, w-12, w-24, sm:w-28) erkennen
  const widthMatches = Array.from(className.matchAll(/(?:^|\s)(?:[a-z]+:)?w-(\d+(?:\.\d+)?)(?=\s|$)/g));
  if (widthMatches.length > 0) {
    const maxWidthToken = Math.max(...widthMatches.map((m) => parseFloat(m[1])));
    if (maxWidthToken <= 6) {
      return { visible: false, variant: 'compact' };
    }
    if (maxWidthToken <= 9) {
      return { visible: true, variant: 'compact' };
    }
    if (maxWidthToken <= 16) {
      return { visible: true, variant: 'md' };
    }
    return { visible: true, variant: 'lg' };
  }

  return { visible: true, variant: 'md' };
}

/**
 * Universelle Avatar-Komponente für alle Spieler & Accounts.
 * - Rendert ein <img>-Element mit der übergebenen avatar_url / url.
 * - Nutzt automatisch DEFAULT_AVATAR_URL (unknown.svg aus Supabase Storage 'avatars'),
 *   falls kein Profilbild hinterlegt ist.
 * - Fängt 404- bzw. Ladefehler per onError ab und schaltet auf unknown.svg um.
 * - Unterstützt freigeschaltete Avatar-Rahmen (decoupled Muster & Leuchtfarben).
 * - Zeigt unterhalb des Profilbilds automatisch das Siegerpodest (500 ml / 0,33 L),
 *   sofern der Spieler in den Standardspiel-Top-3 (3+ Spiele Ø) platziert ist.
 */
export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  url,
  avatar_url,
  name = 'Spieler',
  className = '',
  style,
  size = 'custom',
  avatar_frame,
  avatarFrame,
  frame,
  onClick,
  title,
  showPodium = true,
  podiumSize,
}) => {
  const targetUrl = (avatar_url !== undefined && avatar_url !== null) ? avatar_url : url;
  const finalSrc = getAvatarUrl(targetUrl);
  const sizeClass = size !== 'custom' ? sizeClassesMap[size] : '';
  const effectiveFrame = avatar_frame || avatarFrame || frame;
  const parsed = parseAvatarFrame(effectiveFrame);
  const frameClass = parsed.className;

  // Wenn ein Rahmen aktiv ist, dynamische Styles (--frame-color, borderColor) anwenden
  const dynamicStyle = parsed.pattern !== 'none'
    ? { ...style, ...parsed.style }
    : style;

  const podium = usePlayerStandardPodium(showPodium ? name : undefined);
  const podiumLayout = resolvePodiumLayout(size, className, podiumSize);
  const hasAnyPodiumPlacement =
    !!podium &&
    (([1, 2, 3] as const).some((r) => (podium['500ml']?.ranks[r]?.length ?? 0) > 0) ||
      ([1, 2, 3] as const).some((r) => (podium['0,33L']?.ranks[r]?.length ?? 0) > 0));

  const imgElement = (
    <img
      src={finalSrc}
      alt={name ? `Profilbild von ${name}` : 'Profilbild'}
      title={title}
      onClick={onClick}
      onError={handleAvatarError}
      className={`rounded-full object-cover select-none shrink-0 ${onClick ? 'cursor-pointer hover:opacity-95 active:scale-95' : ''} ${sizeClass} ${frameClass} ${className}`}
      style={dynamicStyle}
      loading="lazy"
    />
  );

  if (!showPodium || !podiumLayout.visible || !hasAnyPodiumPlacement) {
    return imgElement;
  }

  return (
    <div className="inline-flex flex-col items-center shrink-0">
      {imgElement}
      <StandardPodiumBadge podium={podium} sizeVariant={podiumLayout.variant} />
    </div>
  );
};

export default PlayerAvatar;

