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
import { FirBaublesBg } from './FirBaublesBg';
import { WaterSurfaceBackground } from './WaterSurfaceBackground';
import { FireSurfaceBackground } from './cosmetics/backgrounds/FireSurfaceBackground';

const SURFACE_MATRIX_COLUMNS = [
  { left: '2%', dur: '2.1s', delay: '-0.3s', size: '11px', digits: ['8', '1', '0', '5', '3', '9', '2', '7', '4', '1'] },
  { left: '8%', dur: '2.6s', delay: '-1.8s', size: '10px', digits: ['3', '7', '9', '2', '6', '0', '8', '4', '1', '5'] },
  { left: '14%', dur: '1.75s', delay: '-0.9s', size: '12px', digits: ['4', '9', '2', '6', '0', '1', '8', '3', '7', '9', '2'] },
  { left: '20%', dur: '2.35s', delay: '-1.4s', size: '10px', digits: ['6', '1', '8', '4', '0', '5', '9', '3', '2', '6'] },
  { left: '27%', dur: '1.9s', delay: '-0.5s', size: '11px', digits: ['1', '5', '7', '3', '8', '0', '4', '9', '6', '2'] },
  { left: '33%', dur: '2.8s', delay: '-2.1s', size: '10px', digits: ['9', '0', '4', '7', '2', '5', '1', '8', '3', '7'] },
  { left: '39%', dur: '1.65s', delay: '-1.1s', size: '12px', digits: ['5', '8', '2', '9', '1', '6', '3', '0', '7', '4', '8'] },
  { left: '46%', dur: '2.45s', delay: '-0.2s', size: '10px', digits: ['7', '3', '6', '0', '4', '8', '2', '9', '5', '1'] },
  { left: '52%', dur: '2.05s', delay: '-1.6s', size: '11px', digits: ['2', '9', '5', '1', '7', '3', '8', '4', '0', '6'] },
  { left: '58%', dur: '2.7s', delay: '-0.7s', size: '12px', digits: ['6', '0', '3', '8', '1', '5', '9', '2', '4', '7', '3'] },
  { left: '64%', dur: '1.8s', delay: '-2.2s', size: '10px', digits: ['0', '4', '8', '2', '6', '9', '3', '1', '5', '8'] },
  { left: '71%', dur: '2.25s', delay: '-1.0s', size: '11px', digits: ['9', '2', '8', '4', '7', '3', '0', '5', '6', '9'] },
  { left: '77%', dur: '1.7s', delay: '-0.4s', size: '12px', digits: ['4', '1', '6', '9', '2', '7', '5', '8', '3', '0', '4'] },
  { left: '84%', dur: '2.55s', delay: '-1.5s', size: '10px', digits: ['8', '5', '0', '3', '9', '4', '1', '6', '2', '7'] },
  { left: '90%', dur: '1.95s', delay: '-0.8s', size: '11px', digits: ['3', '7', '1', '9', '5', '2', '8', '0', '4', '6'] },
  { left: '96%', dur: '2.4s', delay: '-1.9s', size: '10px', digits: ['5', '2', '9', '4', '1', '8', '6', '3', '7', '0'] },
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

  const isMatrix = parsed.animationId === 'matrix';
  const { opacity, scrimAlpha } = getSurfaceIntensity(surface, parsed.animationId);
  const scrimColor = isMatrix
    ? `rgba(2, 6, 23, ${scrimAlpha})`
    : darkMode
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
    animationId === 'pumpkin-spook' ||
    animationId === 'fir_baubles';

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
        className={`${bgOption.cssClasses} surface-bg-anim-fill ${isMatrix ? 'surface-matrix-fill' : ''}`.replace(/\bborder\b|\bshadow-\S+/g, '')}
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
          <div className="surface-matrix-rain">
            {SURFACE_MATRIX_COLUMNS.map((col, idx) => (
              <div
                key={idx}
                className="surface-matrix-column"
                style={{
                  left: col.left,
                  fontSize: col.size,
                  lineHeight: col.size,
                  animationDuration: col.dur,
                  animationDelay: col.delay,
                }}
              >
                {col.digits.map((digit, dIdx) => {
                  const isLeadingHead = dIdx === col.digits.length - 1;
                  const trailOpacity = 0.36 + (dIdx / col.digits.length) * 0.62;
                  return (
                    <span
                      key={dIdx}
                      className={isLeadingHead ? 'surface-matrix-head' : undefined}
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
        {animationId === 'fir_baubles' && (
          <FirBaublesBg color={colorOption.bgHex} surface={surface} />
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
