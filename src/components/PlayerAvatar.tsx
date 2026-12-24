import React from 'react';
import { handleAvatarError, getAvatarUrl } from '../supabaseClient';
import { parseAvatarFrame } from '../constants/cosmeticsConfig';
import { resolveUnifiedFramePatternId } from '../constants/frameStylesConfig';
import { usePlayerStandardPodium } from '../contexts/StandardPodiumContext';
import { PodiumSizeVariant, StandardPodiumBadge } from './StandardPodiumBadge';
import { UnifiedFrameOverlay } from './UnifiedFrameOverlay';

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
  /** Freigeschalteter Kosmetik-Rahmen (z. B. simple, neon-glow, flame:#F97316, etc.) */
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

function isCompactAvatarSize(size: string | undefined, className: string): boolean {
  if (size === 'xs' || size === 'sm' || size === 'md') return true;
  if (size === 'lg' || size === 'xl') return false;
  const widthMatches = Array.from(className.matchAll(/(?:^|\s)(?:[a-z]+:)?w-(\d+(?:\.\d+)?)(?=\s|$)/g));
  if (widthMatches.length > 0) {
    const maxWidthToken = Math.max(...widthMatches.map((m) => parseFloat(m[1])));
    return maxWidthToken <= 8;
  }
  return false;
}

function stripStaticAvatarWrapperClasses(classes: string): string {
  return classes
    .split(/\s+/)
    .filter(
      (token) =>
        token &&
        !/^(?:[a-z]+:)?(?:border(?:-[a-z0-9/[\].-]+)?|shadow(?:-[a-z0-9/[\].-]+)?|ring(?:-[a-z0-9/[\].-]+)?|object-[a-z0-9-]+|rounded(?:-[a-z0-9/[\].-]+)?)$/i.test(
          token
        )
    )
    .join(' ');
}

function stripStaticFrameInlineStyle(style?: React.CSSProperties): React.CSSProperties | undefined {
  if (!style) return undefined;
  const {
    border: _b,
    borderColor: _bc,
    borderWidth: _bw,
    borderStyle: _bs,
    borderTop: _bt,
    borderRight: _br,
    borderBottom: _bb,
    borderLeft: _bl,
    boxShadow: _sh,
    ...rest
  } = style;
  return Object.keys(rest).length > 0 ? rest : undefined;
}

/**
 * Universelle Avatar-Komponente für alle Spieler & Accounts.
 * Nutzt für alle 10 einheitlichen Rahmen-Stile aus FRAME_STYLES die gemeinsame
 * UnifiedFrameOverlay-Engine (runde Variante mit freier Swatch-Farbwahl über --frame-color).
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
  const unifiedPatternId = parsed.pattern !== 'none' ? resolveUnifiedFramePatternId(parsed.pattern) : null;
  const compact = isCompactAvatarSize(size, className);

  const dynamicStyle = parsed.pattern !== 'none'
    ? { ...style, ...parsed.style }
    : style;

  const podium = usePlayerStandardPodium(showPodium ? name : undefined);
  const podiumLayout = resolvePodiumLayout(size, className, podiumSize);
  const hasAnyPodiumPlacement =
    !!podium &&
    (([1, 2, 3] as const).some((r) => (podium['500ml']?.ranks[r]?.length ?? 0) > 0) ||
      ([1, 2, 3] as const).some((r) => (podium['0,33L']?.ranks[r]?.length ?? 0) > 0));

  let avatarVisual: React.ReactNode;

  if (unifiedPatternId) {
    const wrapperClass = stripStaticAvatarWrapperClasses(`${sizeClass} ${className}`.trim());
    const wrapperStyle = stripStaticFrameInlineStyle(style);
    avatarVisual = (
      <UnifiedFrameOverlay
        patternId={unifiedPatternId}
        colorHex={parsed.colorHex}
        shape="circle"
        compact={compact}
        className={`${wrapperClass} ${frameClass} bw-no-box-contour`.trim()}
        innerClassName="overflow-hidden block"
        style={wrapperStyle}
        title={title}
      >
        <img
          src={finalSrc}
          alt={name ? `Profilbild von ${name}` : 'Profilbild'}
          title={title}
          onClick={onClick}
          onError={handleAvatarError}
          className={`relative z-10 w-full h-full rounded-full object-cover opacity-100 select-none block ${onClick ? 'cursor-pointer hover:opacity-95 active:scale-95' : ''}`}
          loading="lazy"
        />
      </UnifiedFrameOverlay>
    );
  } else {
    avatarVisual = (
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
  }

  if (!showPodium || !podiumLayout.visible || !hasAnyPodiumPlacement) {
    return <>{avatarVisual}</>;
  }

  return (
    <div className="inline-flex flex-col items-center shrink-0">
      {avatarVisual}
      <StandardPodiumBadge podium={podium} sizeVariant={podiumLayout.variant} />
    </div>
  );
};

export default PlayerAvatar;
