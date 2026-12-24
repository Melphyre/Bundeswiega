import React from 'react';
import {
  buildUnifiedFrameCssVars,
  resolveUnifiedFramePatternId,
  UnifiedFramePatternId
} from '../constants/frameStylesConfig';
import { WanderingFlameFrame } from './WanderingFlameFrame';
import { isColorlessValue } from '../utils/waterThemeColor';
import { ElectricBoltFrame } from './ElectricBoltFrame';
import { FrostSnowFrame } from './FrostSnowFrame';
import { HeartRainFrame } from './HeartRainFrame';
import { SloshWaveFrame } from './SloshWaveFrame';
import { InfernoFrame } from './InfernoFrame';
import { SurfCrashFrame } from './SurfCrashFrame';
import { SakuraRainFrame } from './SakuraRainFrame';
import { HalloweenFrame } from './HalloweenFrame';
import { FirBaublesFrame } from './FirBaublesFrame';

export interface UnifiedFrameOverlayProps {
  patternId: string;
  colorHex: string;
  shape: 'rect' | 'circle';
  compact?: boolean;
  vertical?: boolean;
  className?: string;
  innerClassName?: string;
  style?: React.CSSProperties;
  innerStyle?: React.CSSProperties;
  title?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  children: React.ReactNode;
}

export const UnifiedFrameOverlay: React.FC<UnifiedFrameOverlayProps> = ({
  patternId,
  colorHex,
  shape,
  compact = false,
  vertical = false,
  className = '',
  innerClassName = '',
  style,
  innerStyle,
  title,
  onClick,
  children
}) => {
  const canonical: UnifiedFramePatternId = resolveUnifiedFramePatternId(patternId) || 'simple';
  const isCircle = shape === 'circle';
  const radiusClass = isCircle ? 'rounded-full' : 'rounded-lg';
  const innerRadiusClass = isCircle ? 'rounded-full' : 'rounded-[6px]';
  const effectiveColor = colorHex && colorHex !== 'transparent' ? colorHex : '#3B82F6';
  const cssVars = buildUnifiedFrameCssVars(effectiveColor);
  const frameMarkerClass = `bw-frame-${canonical} ${isCircle ? 'avatar-frame-unified' : 'name-frame-unified'}`;

  // 1. Herzchen-Regen (hearts) — Canvas-2D pulsierender Rahmen, schwebende Herzen & Glitzer-Funken
  if (canonical === 'hearts') {
    const heartColor = colorHex && colorHex !== 'transparent' ? colorHex : '#F43F5E';
    const heartCssVars = buildUnifiedFrameCssVars(heartColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...heartCssVars,
          ...style
        }}
      >
        <HeartRainFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={heartColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 2. Wandernde Flamme (flame) — Canvas-2D lodernde Flammenzungen, Textur-Band, Hotspot & Glut-Funken
  if (canonical === 'flame') {
    const isFlameColorless = isColorlessValue(colorHex);
    const flameColor = isFlameColorless ? 'transparent' : colorHex;
    const flameCssVars = buildUnifiedFrameCssVars(isFlameColorless ? '#F97316' : colorHex);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...flameCssVars,
          ...style
        }}
      >
        <WanderingFlameFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={flameColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 3. Elektrischer Blitz (lightning) — Canvas-2D Lichtbogen mit scharfen Zacken, Abzweigungen & Spitzenfunke
  if (canonical === 'lightning') {
    const boltColor = colorHex && colorHex !== 'transparent' ? colorHex : '#38BDF8';
    const boltCssVars = buildUnifiedFrameCssVars(boltColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...boltCssVars,
          ...style
        }}
      >
        <ElectricBoltFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={boltColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 4. Schwapp-Welle (wave) — Canvas-2D überlagerte Wellen-Schichten, Schaum-Kamm & Wasser-Spritzer
  if (canonical === 'wave') {
    const waveColor = colorHex && colorHex !== 'transparent' ? colorHex : '#06B6D4';
    const waveCssVars = buildUnifiedFrameCssVars(waveColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...waveCssVars,
          ...style
        }}
      >
        <SloshWaveFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={waveColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 4b. Inferno (inferno) — Canvas-2D loderndes Flammenmeer & aufsteigende Glut
  if (canonical === 'inferno') {
    const isInfernoColorless = isColorlessValue(colorHex);
    const infernoColor = isInfernoColorless ? 'transparent' : colorHex;
    const infernoCssVars = buildUnifiedFrameCssVars(isInfernoColorless ? '#F97316' : colorHex);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate bw-inferno-host ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...infernoCssVars,
          ...style
        }}
      >
        <InfernoFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={infernoColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 4c. Brandung (surf) — Canvas-2D heranrollende Meereswelle & Spritz-Gischt
  if (canonical === 'surf') {
    const surfColor = colorHex && colorHex !== 'transparent' ? colorHex : '#0EA5E9';
    const surfCssVars = buildUnifiedFrameCssVars(surfColor);

    return (
      <span
        onClick={onClick}
        title={title}
        data-shape={isCircle ? 'circle' : 'rect'}
        className={`bw-surf-host relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...surfCssVars,
          ...style
        }}
      >
        <SurfCrashFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={surfColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`bw-surf-content relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 4d. Kirschblütenregen (sakura-rain) — Canvas-2D schwebende Kirschblütenblätter
  if (canonical === 'sakura-rain') {
    const sakuraColor = colorHex && colorHex !== 'transparent' ? colorHex : '#F472B6';
    const sakuraCssVars = buildUnifiedFrameCssVars(sakuraColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...sakuraCssVars,
          ...style
        }}
      >
        <SakuraRainFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={sakuraColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 4e. Halloween (halloween) — Canvas-2D Fledermäuse & Spinnen am Faden
  if (canonical === 'halloween') {
    const halloweenColor = colorHex && colorHex !== 'transparent' ? colorHex : '#F97316';
    const halloweenCssVars = buildUnifiedFrameCssVars(halloweenColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...halloweenCssVars,
          ...style
        }}
      >
        <HalloweenFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={halloweenColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 4f. Tanne & Weihnachtskugeln (fir_baubles) — Tannenkranz/Girlande & glänzende Kugeln
  if (canonical === 'fir_baubles') {
    const firColor = colorHex && colorHex !== 'transparent' ? colorHex : '#DC2626';
    const firCssVars = buildUnifiedFrameCssVars(firColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...firCssVars,
          ...style
        }}
      >
        <FirBaublesFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={firColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 5. Industrie-Neonrahmen (cyber / double-border)
  if (canonical === 'cyber') {
    const outerOffset = isCircle ? (compact ? '-inset-[3px]' : '-inset-1.5') : '-inset-1.5';
    const outerRadius = isCircle ? 'rounded-full' : 'rounded-2xl';
    const innerRingRadius = isCircle ? 'rounded-full' : 'rounded-xl';

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${frameMarkerClass} ${
          isCircle
            ? `${compact ? 'p-[1.5px]' : 'p-0.5'} rounded-full inline-flex items-center justify-center shrink-0 overflow-visible`
            : `${vertical ? 'inline-flex flex-col items-center justify-center p-0.5 w-fit max-w-full' : 'inline-flex items-center p-0.5 w-fit max-w-full'} rounded-xl overflow-visible shadow-md`
        } ${className}`}
        style={{
          ...cssVars,
          ...style
        }}
      >
        <div
          className={`absolute ${outerOffset} ${outerRadius} pointer-events-none animate-industrial-flicker z-10`}
          style={{
            border: `${compact ? '1.5px' : '2px'} solid ${effectiveColor}`,
            boxShadow: `0 0 ${compact ? '5px' : '8px'} ${effectiveColor}, inset 0 0 4px ${effectiveColor}`
          }}
        />
        <div
          className={`absolute inset-0 ${innerRingRadius} pointer-events-none animate-industrial-flicker z-10 opacity-85`}
          style={{
            border: `${compact ? '1px' : '1.5px'} solid ${effectiveColor}`,
            boxShadow: `0 0 5px ${effectiveColor}`
          }}
        />
        <span
          className={`relative z-20 w-full h-full ${isCircle ? 'rounded-full' : 'rounded-md'} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 6. Eiszapfen & rieselnde Schneeflocken (snow-frame) — Canvas-2D Frostkante, glitzernde Eiszapfen & pendelnde Schneeflocken
  if (canonical === 'snow-frame') {
    const snowColor = colorHex && colorHex !== 'transparent' ? colorHex : '#7DD3FC';
    const snowCssVars = buildUnifiedFrameCssVars(snowColor);

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[1.5px]' : 'p-[2px]'} ${radiusClass} overflow-visible ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...snowCssVars,
          ...style
        }}
      >
        <FrostSnowFrame
          shape={isCircle ? 'circle' : 'rect'}
          color={snowColor}
          borderRadius={isCircle ? undefined : 10}
          compact={compact}
        />

        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 7. Matrix-Code-Rahmen (matrix-frame) — unterhalb der unteren Rahmenkante rieselnd & verblassend
  if (canonical === 'matrix-frame') {
    const matrixColor = colorHex && colorHex !== 'transparent' ? colorHex : '#22C55E';
    const matrixCssVars = buildUnifiedFrameCssVars(matrixColor);
    const frameColumnsRect = [
      { left: '6%', dur: '1.65s', delay: '-0.3s', digits: ['8', '1', '0', '5', '3', '9'] },
      { left: '17%', dur: '2.25s', delay: '-1.3s', digits: ['4', '9', '2', '6', '0', '1'] },
      { left: '28%', dur: '1.55s', delay: '-0.7s', digits: ['1', '5', '7', '3', '8', '0'] },
      { left: '39%', dur: '2.4s', delay: '-1.8s', digits: ['6', '0', '3', '8', '1', '5'] },
      { left: '50%', dur: '1.9s', delay: '-1.0s', digits: ['9', '2', '8', '4', '7', '3'] },
      { left: '61%', dur: '1.75s', delay: '-0.5s', digits: ['3', '7', '1', '9', '5', '2'] },
      { left: '72%', dur: '2.3s', delay: '-1.5s', digits: ['0', '4', '8', '2', '6', '1'] },
      { left: '83%', dur: '1.85s', delay: '-0.9s', digits: ['5', '8', '3', '0', '7', '4'] },
      { left: '91%', dur: '2.1s', delay: '-1.6s', digits: ['2', '6', '9', '1', '4', '8'] }
    ];
    const frameColumnsVertical = [
      { left: '14%', dur: '1.75s', delay: '-0.4s', digits: ['8', '1', '0', '5', '3', '9'] },
      { left: '38%', dur: '2.2s', delay: '-1.3s', digits: ['4', '9', '2', '6', '0', '1'] },
      { left: '62%', dur: '1.65s', delay: '-0.8s', digits: ['1', '5', '7', '3', '8', '0'] },
      { left: '84%', dur: '2.3s', delay: '-1.6s', digits: ['6', '0', '3', '8', '1', '5'] }
    ];
    const frameColumnsCircle = compact
      ? [
          { left: '22%', dur: '1.8s', delay: '-0.4s', digits: ['8', '1', '0', '5'] },
          { left: '50%', dur: '1.55s', delay: '-0.9s', digits: ['4', '9', '2', '6'] },
          { left: '76%', dur: '2.1s', delay: '-1.4s', digits: ['1', '5', '7', '3'] }
        ]
      : [
          { left: '20%', dur: '1.7s', delay: '-0.3s', digits: ['8', '1', '0', '5', '3', '9'] },
          { left: '35%', dur: '2.25s', delay: '-1.2s', digits: ['4', '9', '2', '6', '0', '1'] },
          { left: '50%', dur: '1.6s', delay: '-0.7s', digits: ['1', '5', '7', '3', '8', '0'] },
          { left: '65%', dur: '2.35s', delay: '-1.7s', digits: ['6', '0', '3', '8', '1', '5'] },
          { left: '80%', dur: '1.9s', delay: '-1.0s', digits: ['9', '2', '8', '4', '7', '3'] }
        ];

    const codeColumns = isCircle
      ? frameColumnsCircle
      : vertical
        ? frameColumnsVertical
        : frameColumnsRect;

    const digitFontSize = compact ? '7px' : '9px';
    const digitLineHeight = compact ? '7.5px' : '9.5px';

    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${frameMarkerClass} ${
          isCircle
            ? `${compact ? 'p-[1.5px]' : 'p-[2px]'} rounded-full inline-flex items-center justify-center shrink-0 overflow-visible`
            : `${vertical ? 'inline-flex flex-col items-center justify-center p-0.5 w-fit max-w-full' : 'inline-flex items-center p-0.5 w-fit max-w-full'} rounded-xl overflow-visible shadow-md`
        } ${className}`}
        style={{
          ...matrixCssVars,
          ...(isCircle
            ? {
                border: `${compact ? '1.5px' : '2px'} solid ${matrixColor}`,
                boxShadow: `0 0 10px ${matrixColor}75`
              }
            : {
                border: `1.5px solid ${matrixColor}`,
                boxShadow: `0 0 8px ${matrixColor}70`
              }),
          ...style
        }}
      >
        <div
          className={`absolute inset-x-0 top-full ${compact ? 'h-7' : 'h-12'} pointer-events-none overflow-hidden z-10 bw-matrix-frame-rain`}
          aria-hidden="true"
        >
          {codeColumns.map((col, colIdx) => (
            <div
              key={colIdx}
              className="bw-matrix-frame-column"
              style={{
                left: col.left,
                fontSize: digitFontSize,
                lineHeight: digitLineHeight,
                animationDuration: col.dur,
                animationDelay: col.delay
              }}
            >
              {col.digits.map((digit, dIdx) => {
                const isLeadingHead = dIdx === col.digits.length - 1;
                const trailOpacity = 0.22 + (dIdx / col.digits.length) * 0.7;
                return (
                  <span
                    key={dIdx}
                    className={isLeadingHead ? 'bw-matrix-frame-head' : undefined}
                    style={{ opacity: isLeadingHead ? 1 : trailOpacity }}
                  >
                    {digit}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <span
          className={`relative z-20 w-full h-full ${isCircle ? 'rounded-full' : 'rounded-md'} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 8. Laufender Laser-Rahmen (laser / laser-pulse)
  if (canonical === 'laser') {
    const borderGradient = `conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 270deg, ${effectiveColor} 325deg, #ffffff 360deg)`;
    return (
      <span
        onClick={onClick}
        title={title}
        className={`relative isolate ${compact ? 'p-[2px]' : 'p-[2.5px]'} ${radiusClass} overflow-hidden ${frameMarkerClass} ${
          isCircle
            ? 'inline-flex items-center justify-center shrink-0'
            : vertical
              ? 'inline-flex flex-col items-center justify-center w-fit max-w-full shadow-md'
              : 'inline-flex items-center w-fit max-w-full shadow-md'
        } ${className}`}
        style={{
          ...cssVars,
          boxShadow: `0 0 ${compact ? '8px' : '12px'} ${effectiveColor}65`,
          ...style
        }}
      >
        <div className={`absolute inset-0 ${radiusClass} overflow-hidden pointer-events-none z-10`}>
          <div
            className="absolute -inset-[180%] animate-spin-laser pointer-events-none opacity-95"
            style={{ background: borderGradient }}
          />
        </div>
        <span
          className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
          style={innerStyle}
        >
          {children}
        </span>
      </span>
    );
  }

  // 9. Pulsierender Neon-Glow (neon-glow) & 10. Einfacher Rahmen (simple)
  const baseClass =
    canonical === 'neon-glow'
      ? 'bw-frame-neon-glow nameplate-frame--neon-pulse'
      : 'bw-frame-simple';
  const overflowClass = canonical === 'neon-glow' ? 'overflow-visible' : 'overflow-hidden';
  return (
    <span
      onClick={onClick}
      title={title}
      className={`relative isolate ${radiusClass} ${baseClass} ${frameMarkerClass} ${
        isCircle
          ? `inline-flex items-center justify-center shrink-0 ${overflowClass}`
          : vertical
            ? `inline-flex flex-col items-center justify-center w-fit max-w-full ${overflowClass}`
            : `inline-flex items-center w-fit max-w-full ${overflowClass}`
      } ${className}`}
      style={{
        ...cssVars,
        ...(canonical === 'neon-glow' ? {} : { borderColor: effectiveColor }),
        ...style
      }}
    >
      <span
        className={`relative z-20 w-full h-full ${innerRadiusClass} ${innerClassName}`}
        style={innerStyle}
      >
        {children}
      </span>
    </span>
  );
};

export default UnifiedFrameOverlay;
