import React, { useEffect, useRef } from 'react';
import {
  isColorlessValue,
  resolveColorlessState,
  resolveWaterPalette,
} from '../utils/waterThemeColor';
import { getCachedSurfTextures, loadSurfTextures } from './surfTextures';
import { debugLog } from '../utils/debugLogger';

interface WaterSurfaceBackgroundProps {
  color?: string;
  className?: string;
}

export function WaterSurfaceBackground({ color, className = '' }: WaterSurfaceBackgroundProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const foamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const texRef = useRef<HTMLImageElement | null>(getCachedSurfTextures()?.oceanFoam ?? null);
  const renderOnceRef = useRef<(() => void) | null>(null);
  const lastLogKeyRef = useRef<string>('');

  // Textur einmalig über den gemeinsamen Singleton-Loader (identisch zu SurfCrashFrame) beziehen
  useEffect(() => {
    const cached = getCachedSurfTextures()?.oceanFoam ?? null;
    if (cached && cached.complete && cached.naturalWidth > 0) {
      texRef.current = cached;
      renderOnceRef.current?.();
      return;
    }

    let cancelled = false;
    loadSurfTextures().then(({ oceanFoam }) => {
      if (cancelled || !oceanFoam) return;
      texRef.current = oceanFoam;
      renderOnceRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!foamCanvasRef.current) {
      foamCanvasRef.current = document.createElement('canvas');
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let visible = true;
    let isDisposed = false;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const start = performance.now();

    let cachedTexImg: HTMLImageElement | null = null;
    let cachedMainPatternA: CanvasPattern | null = null;
    let cachedMainPatternB: CanvasPattern | null = null;
    let cachedFoamPatternA: CanvasPattern | null = null;
    let cachedFoamPatternB: CanvasPattern | null = null;

    const ensurePatterns = (img: HTMLImageElement, foamCtx: CanvasRenderingContext2D | null) => {
      if (cachedTexImg !== img) {
        cachedTexImg = img;
        try {
          cachedMainPatternA = ctx.createPattern(img, 'repeat');
          cachedMainPatternB = ctx.createPattern(img, 'repeat');
        } catch {
          cachedMainPatternA = null;
          cachedMainPatternB = null;
        }
        if (foamCtx) {
          try {
            cachedFoamPatternA = foamCtx.createPattern(img, 'repeat');
            cachedFoamPatternB = foamCtx.createPattern(img, 'repeat');
          } catch {
            cachedFoamPatternA = null;
            cachedFoamPatternB = null;
          }
        }
      }
    };

    const drawFrame = (now: number) => {
      if (width <= 0 || height <= 0) return;

      const t = (now - start) * 0.001;
      const { isColorless, rawColor } = resolveColorlessState(host, color);
      const tex = texRef.current;
      const texReady = Boolean(tex && tex.complete && tex.naturalWidth > 0);
      const fc = foamCanvasRef.current;
      const foamCtx = fc?.getContext('2d') ?? null;

      if (texReady && tex) {
        ensurePatterns(tex, foamCtx);
      }

      const palette = isColorless ? null : resolveWaterPalette(host, rawColor);
      const colorLabel = isColorless ? 'colorless' : `rgb(${palette!.cssRgb})`;

      // Admin-gated Quick-Check (nur bei Zustandsänderung, kein Spam)
      const logKey = `${Math.round(width)}x${Math.round(height)}|${isColorless}|${texReady}|${colorLabel}`;
      if (lastLogKeyRef.current !== logKey) {
        lastLogKeyRef.current = logKey;
        debugLog('general', 'waterBgState', {
          width: Math.round(width),
          height: Math.round(height),
          isColorless,
          texReady,
          color: colorLabel,
          propColor: color ?? null,
        });
      }

      const scaleA = reducedMotion ? 0.34 : 0.34 + Math.sin(t * 0.85) * 0.025;
      const scaleB = reducedMotion ? 0.38 : 0.38 + Math.cos(t * 0.65) * 0.028;
      const driftX1 = reducedMotion ? 0 : (t * 14) % 256;
      const driftY1 = reducedMotion ? 0 : Math.sin(t * 0.75) * 10;
      const driftX2 = reducedMotion ? 0 : -((t * 18) % 256);
      const driftY2 = reducedMotion ? 0 : Math.cos(t * 0.9) * 9;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      if (isColorless) {
        // Farblos: ocean_textur.jpeg in echten Originalfarben ohne Grayscale & ohne Farb-Tint
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#04141c';
        ctx.fillRect(0, 0, width, height);

        if (texReady && cachedMainPatternA) {
          cachedMainPatternA.setTransform(
            new DOMMatrix().translate(driftX1, driftY1).scale(scaleA, scaleA)
          );
          ctx.save();
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = cachedMainPatternA;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        if (texReady && cachedMainPatternB) {
          cachedMainPatternB.setTransform(
            new DOMMatrix().translate(driftX2, driftY2).scale(scaleB, scaleB)
          );
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.42;
          ctx.fillStyle = cachedMainPatternB;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      } else {
        const activePalette = palette!;
        // 1. Basis-Farbverlauf aus aktiver Farbeinstellung (ohne Vollbild-'color'-Pass)
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, activePalette.deepHex);
        grad.addColorStop(0.52, activePalette.midHex);
        grad.addColorStop(1, `rgba(${activePalette.cssRgb}, 0.94)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // 2. Gleiche Textur-Pipeline wie SurfCrashFrame, aber fein skaliert (scale ~0.34)
        if (fc && foamCtx && texReady && cachedFoamPatternA) {
          const fw = Math.max(1, Math.round(width * dpr));
          const fh = Math.max(1, Math.round(height * dpr));
          if (fc.width !== fw || fc.height !== fh) {
            fc.width = fw;
            fc.height = fh;
          }
          foamCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          foamCtx.globalCompositeOperation = 'source-over';
          foamCtx.globalAlpha = 1;
          foamCtx.clearRect(0, 0, width, height);

          foamCtx.save();
          if ('filter' in foamCtx) {
            foamCtx.filter = 'grayscale(1) contrast(1.45) brightness(1.12)';
          }
          cachedFoamPatternA.setTransform(
            new DOMMatrix().translate(driftX1, driftY1).scale(scaleA, scaleA)
          );
          foamCtx.globalAlpha = 0.8;
          foamCtx.fillStyle = cachedFoamPatternA;
          foamCtx.fillRect(0, 0, width, height);

          if (cachedFoamPatternB) {
            cachedFoamPatternB.setTransform(
              new DOMMatrix().translate(driftX2, driftY2).scale(scaleB, scaleB)
            );
            foamCtx.globalAlpha = 0.5;
            foamCtx.fillStyle = cachedFoamPatternB;
            foamCtx.fillRect(0, 0, width, height);
          }
          foamCtx.restore();

          // Sanfter Farb-Tint (schwächer, damit weiße Schaum-Highlights nicht absaufen)
          foamCtx.save();
          foamCtx.globalCompositeOperation = 'multiply';
          foamCtx.fillStyle = `rgba(${activePalette.cssRgb}, 0.28)`;
          foamCtx.fillRect(0, 0, width, height);
          foamCtx.restore();

          // Kräftiges 'screen'-Blending analog SurfCrashFrame + dezentes 'soft-light' für Tiefe
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = reducedMotion ? 0.68 : 0.86;
          ctx.drawImage(fc, 0, 0, width, height);

          ctx.globalCompositeOperation = 'soft-light';
          ctx.globalAlpha = reducedMotion ? 0.22 : 0.3;
          ctx.drawImage(fc, 0, 0, width, height);
          ctx.restore();
        }

        // 3. Dezenter Bewegungs-Glanz (niedrige Deckkraft)
        ctx.save();
        const sheenX = width * (0.5 + (reducedMotion ? 0 : Math.sin(t * 0.9) * 0.18));
        const sheen = ctx.createRadialGradient(
          sheenX,
          height * 0.35,
          3,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.85
        );
        sheen.addColorStop(0, activePalette.glowRgba);
        sheen.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Feiner dunkler Kontrastschleier in der Mitte für gestochen scharfen Namen
      ctx.save();
      const luminance = isColorless
        ? 110
        : 0.299 * palette!.rgb[0] + 0.587 * palette!.rgb[1] + 0.114 * palette!.rgb[2];
      const scrimAlpha = luminance > 175 ? 0.38 : 0.22;
      const scrim = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.65
      );
      scrim.addColorStop(0, `rgba(0, 0, 0, ${scrimAlpha})`);
      scrim.addColorStop(1, 'rgba(0, 0, 0, 0.04)');
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (isDisposed || !visible || reducedMotion) {
        rafId = 0;
        return;
      }
      drawFrame(now);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (isDisposed || !visible || reducedMotion || rafId) return;
      rafId = requestAnimationFrame(tick);
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(performance.now());
    };

    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const observer = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries[0]?.isIntersecting ?? true;
        visible = nextVisible;
        if (visible) {
          drawFrame(performance.now());
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(host);

    renderOnceRef.current = () => {
      if (isDisposed) return;
      drawFrame(performance.now());
      startLoop();
    };

    if (!reducedMotion) {
      startLoop();
    }

    return () => {
      isDisposed = true;
      renderOnceRef.current = null;
      stopLoop();
      observer.disconnect();
      ro.disconnect();
    };
  }, [color]);

  const hasExplicitColor = !isColorlessValue(color);

  return (
    <div
      ref={hostRef}
      className={`bw-water-bg-host bw-bg-layer ${className}`}
      style={
        hasExplicitColor
          ? ({ ['--nametag-color' as string]: color, ['--frame-color' as string]: color } as React.CSSProperties)
          : undefined
      }
    >
      <canvas ref={canvasRef} className="bw-water-bg-canvas" aria-hidden="true" />
    </div>
  );
}

export default WaterSurfaceBackground;
