import React from 'react';
import {
  SurfaceRenderMode,
  SurfaceTarget,
  SurfaceUnlockContext,
  getSurfaceIntensity,
  parseSurfaceDesign,
  resolveEffectiveSurfaceDesign
} from '../utils/surfaceUnlockUtils';
import { SakuraBranchesBg } from './SakuraBranchesBg';
import { PumpkinSpookBg } from './PumpkinSpookBg';
import { WaterSurfaceBackground } from './WaterSurfaceBackground';
import { FireSurfaceBackground } from './cosmetics/backgrounds/FireSurfaceBackground';

const SURFACE_MATRIX_COLUMNS = [
  { left: '6%', dur: '2.2s', delay: '-0.4s', digits: ['8', '1', '0', '5', '3', '9', '2', '7'] },
  { left: '22%', dur: '2.7s', delay: '-1.3s', digits: ['4', '9', '2', '6', '0', '1', '8', '3'] },
  { left: '40%', dur: '1.9s', delay: '-0.7s', digits: ['1', '5', '7', '3', '8', '0', '4', '9'] },
  { left: '58%', dur: '2.9s', delay: '-2.0s', digits: ['6', '0', '3', '8', '1', '5', '9', '2'] },
  { left: '76%', dur: '2.3s', delay: '-1.0s', digits: ['9', '2', '8', '4', '7', '3', '0', '5'] },
  { left: '91%', dur: '2.1s', delay: '-0.5s', digits: ['3', '7', '1', '9', '5', '2', '8', '0'] },
];

const SURFACE_SNOWFLAKES = [
  { char: '❄', left: '8%', size: '13px', dur: '3.6s', delay: '-0.4s', swayClass: 'snow-sway-1', opacity: 0.85 },
  { char: '❅', left: '28%', size: '15px', dur: '4.4s', delay: '-1.8s', swayClass: 'snow-sway-2', opacity: 0.9 },
  { char: '❆', left: '52%', size: '12px', dur: '4.9s', delay: '-1.1s', swayClass: 'snow-sway-3', opacity: 0.8 },
  { char: '❄', left: '74%', size: '14px', dur: '3.8s', delay: '-2.3s', swayClass: 'snow-sway-1', opacity: 0.85 },
  { char: '❅', left: '90%', size: '13px', dur: '4.2s', delay: '-0.7s', swayClass: 'snow-sway-2', opacity: 0.85 },
];

export interface SurfaceBackgroundLayerProps {
  designKey?: string | null;
  surface: SurfaceRenderMode;
  darkMode?: boolean;
  className?: string;
  unlockContext?: SurfaceUnlockContext | null;
}

/**
 * Liefert dezente Akzent-Border-Styles für die übergeordnete Zelle / Zeile.
 */
export function getSurfaceContainerBorderStyle(
  designKey: string | null | undefined,
  surface: SurfaceTarget,
  darkMode: boolean
): React.CSSProperties {
  const parsed = parseSurfaceDesign(designKey, surface);
  if (!parsed.isActive) return {};
  const hex = parsed.accentHex;
  if (surface === 'column') {
    return {
      borderLeft: `2px solid ${hex}${darkMode ? 'AA' : 'CC'}`,
      borderRight: `2px solid ${hex}${darkMode ? 'AA' : 'CC'}`,
    };
  }
  return {
    borderLeftWidth: 4,
    borderLeftColor: hex,
    borderColor: `${hex}${darkMode ? '70' : '88'}`,
  };
}

/**
 * Gemeinsamer Renderer für Namenskärtchen-, Spielspalten- und Ranglisten-Zeilen-Hintergründe.
 * Nutzt exakt dieselben Farbswatches, CSS-Klassen und Effekt-Komponenten wie `PlayerNameTag`,
 * reguliert jedoch Deckkraft und Lesbarkeits-Scrim über `getSurfaceIntensity(surface)`.
 */
export const SurfaceBackgroundLayer: React.FC<SurfaceBackgroundLayerProps> = ({
  designKey,
  surface,
  darkMode = true,
  className = '',
  unlockContext,
}) => {
  const target: SurfaceTarget = surface === 'column' ? 'column' : 'tableRow';
  const resolved = resolveEffectiveSurfaceDesign(target, designKey, unlockContext);
  const parsed = resolved.parsedEffective;
  if (!parsed.isActive) return null;

  const { opacity, scrimAlpha } = getSurfaceIntensity(surface);
  const scrimColor = darkMode
    ? `rgba(15, 23, 42, ${scrimAlpha})`
    : `rgba(255, 255, 255, ${Math.min(0.48, scrimAlpha)})`;

  // Spezialdesigns (Level 11/12 Cyberpunk Pink/Gelb, Level 15 Aurora, Level 16/17 Galaxie)
  if (parsed.specialId) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0 ${className}`}
      >
        <div
          className={`surface-bg-anim-fill surface-special-${parsed.specialId}`}
          style={{ opacity }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundColor: scrimColor }}
        />
      </div>
    );
  }

  const { bgOption, animationId, colorOption } = parsed;
  const isSpecialAnim =
    animationId === 'cyberpunk' ||
    animationId === 'matrix' ||
    animationId === 'glitter' ||
    animationId === 'fire' ||
    animationId === 'lightning' ||
    animationId === 'waves' ||
    animationId === 'carbon' ||
    animationId === 'snow' ||
    animationId === 'sakura-branches' ||
    animationId === 'pumpkin-spook';

  const layerStyle: React.CSSProperties = {
    opacity,
    backgroundColor: isSpecialAnim ? undefined : bgOption.bgHex,
    ...bgOption.style,
    border: 'none',
    boxShadow: 'none',
  };

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0 ${className}`}
    >
      <div
        className={`${bgOption.cssClasses} surface-bg-anim-fill`.replace(/\bborder\b|\bshadow-\S+/g, '')}
        style={layerStyle}
      >
        {animationId === 'lightning' && (
          <>
            <div className="lightning-flash-overlay" />
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 200 60"
              preserveAspectRatio="none"
            >
              <path
                className="lightning-svg-bolt"
                d="M 65,0 L 58,18 L 72,25 L 54,42 L 63,45 L 48,60"
              />
              <path
                className="lightning-svg-bolt lightning-svg-branch"
                d="M 72,25 L 90,36 L 84,50"
                style={{ animationDelay: '0.02s' }}
              />
              <path
                className="lightning-svg-bolt lightning-bolt-secondary"
                d="M 148,0 L 155,16 L 142,26 L 160,40 L 150,44 L 164,60"
              />
            </svg>
          </>
        )}
        {animationId === 'fire' && (
          <FireSurfaceBackground color={colorOption.bgHex} />
        )}
        {animationId === 'waves' && (
          <WaterSurfaceBackground color={colorOption.bgHex} />
        )}
        {animationId === 'matrix' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
            {SURFACE_MATRIX_COLUMNS.map((col, idx) => (
              <div
                key={idx}
                className="matrix-column"
                style={{
                  left: col.left,
                  animationDuration: col.dur,
                  animationDelay: col.delay,
                }}
              >
                {col.digits.map((digit, dIdx) => {
                  const isLeadingHead = dIdx === col.digits.length - 1;
                  const trailOpacity = 0.2 + (dIdx / col.digits.length) * 0.65;
                  return (
                    <span
                      key={dIdx}
                      className={isLeadingHead ? 'matrix-head' : undefined}
                      style={{ opacity: isLeadingHead ? 1 : trailOpacity }}
                    >
                      {digit}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        {animationId === 'carbon' && <div className="carbon-sheen" />}
        {animationId === 'glitter' && (
          <>
            <div className="glitter-particles glitter-layer-1" />
            <div className="glitter-particles glitter-layer-2" />
            <div className="glitter-particles glitter-layer-3" />
          </>
        )}
        {animationId === 'snow' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
            <div className="snow-ambient-glow" />
            <div className="snow-frost-edge" />
            {SURFACE_SNOWFLAKES.map((flake, idx) => (
              <span
                key={idx}
                className={`snowflake-flake snow-flake ${flake.swayClass}`}
                style={{
                  left: flake.left,
                  fontSize: flake.size,
                  animationDuration: flake.dur,
                  animationDelay: flake.delay,
                  opacity: flake.opacity,
                }}
              >
                {flake.char}
              </span>
            ))}
          </div>
        )}
        {animationId === 'sakura-branches' && (
          <SakuraBranchesBg color={colorOption.bgHex} />
        )}
        {animationId === 'pumpkin-spook' && (
          <PumpkinSpookBg color={colorOption.bgHex} />
        )}
      </div>

      {/* Kontrast-Scrim für optimale Lesbarkeit auf großen Flächen */}
      <div
        className="absolute inset-0"
        style={{ backgroundColor: scrimColor }}
      />
    </div>
  );
};

export default SurfaceBackgroundLayer;
