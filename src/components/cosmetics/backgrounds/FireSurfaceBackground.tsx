import React, { useEffect, useRef } from 'react';
import {
  getCachedFireTextures,
  getFirePalette,
  LoadedFireTextures,
  loadFireTextures,
} from './fireTheme';
import { isColorlessValue, resolveColorlessState } from '../../../utils/waterThemeColor';
import { debugLog } from '../../../utils/debugLogger';

interface FireSurfaceBackgroundProps {
  color?: string;
  className?: string;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  life: number;
  maxLife: number;
}

function createEmber(w: number, h: number, randomY = false): EmberParticle {
  return {
    x: Math.random() * Math.max(1, w),
    y: randomY ? Math.random() * Math.max(1, h) : h + Math.random() * 6,
    vx: (Math.random() - 0.5) * 14,
    vy: -(18 + Math.random() * 28),
    size: 0.8 + Math.random() * 1.4,
    alpha: 0.55 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    life: randomY ? Math.random() * 1.2 : 0,
    maxLife: 0.9 + Math.random() * 1.4,
  };
}

function drawFlameTiles(
  targetCtx: CanvasRenderingContext2D,
  flames: HTMLImageElement,
  w: number,
  h: number,
  t: number,
  reducedMotion: boolean,
  alpha: number
) {
  const tileW = Math.max(46, w * 0.46);
  const tileH = Math.max(30, h * 1.05);
  const stepX = tileW * 0.78;
  const count = Math.ceil((w + tileW) / stepX) + 1;

  targetCtx.save();
  targetCtx.globalCompositeOperation = 'screen';
  targetCtx.globalAlpha = alpha;
  for (let i = -1; i < count; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const sway = reducedMotion ? 0 : Math.cos(t * (1.45 + (i % 3) * 0.25) + i * 1.1) * 7 * dir;
    const bob = reducedMotion ? 0 : Math.sin(t * (2.6 + (i % 2) * 0.45) + i) * 3.5;
    const drawX = i * stepX - tileW * 0.15 + sway;
    const drawY = h - tileH + 7 + bob;
    targetCtx.drawImage(flames, drawX, drawY, tileW, tileH);
  }
  targetCtx.restore();
}

export function FireSurfaceBackground({ color, className = '' }: FireSurfaceBackgroundProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<LoadedFireTextures>(
    getCachedFireTextures() ?? { embers: null, flames: null }
  );
  const renderOnceRef = useRef<(() => void) | null>(null);
  const lastLogKeyRef = useRef<string>('');

  // Texturen genau einmal laden (kein Reload bei Resize oder Farbwechsel)
  useEffect(() => {
    const cached = getCachedFireTextures();
    if (cached && (cached.embers || cached.flames)) {
      texturesRef.current = cached;
      renderOnceRef.current?.();
      return;
    }

    let cancelled = false;
    loadFireTextures().then((loaded) => {
      if (cancelled) return;
      texturesRef.current = loaded;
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

    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const offCanvas = offscreenRef.current;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let visible = true;
    let isDisposed = false;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let lastTime = performance.now();
    const start = lastTime;
    const particles: EmberParticle[] = [];

    let cachedEmbersImg: HTMLImageElement | null = null;
    let cachedMainEmbersPattern: CanvasPattern | null = null;
    let cachedOffEmbersPattern: CanvasPattern | null = null;

    const ensureEmbersPatterns = (img: HTMLImageElement) => {
      if (cachedEmbersImg !== img) {
        cachedEmbersImg = img;
        try {
          cachedMainEmbersPattern = ctx.createPattern(img, 'repeat');
        } catch {
          cachedMainEmbersPattern = null;
        }
        try {
          cachedOffEmbersPattern = offCtx.createPattern(img, 'repeat');
        } catch {
          cachedOffEmbersPattern = null;
        }
      }
    };

    const seedParticles = (count: number) => {
      particles.length = 0;
      for (let i = 0; i < count; i++) {
        particles.push(createEmber(w, h, true));
      }
    };

    const drawProceduralFallback = (
      targetCtx: CanvasRenderingContext2D,
      t: number,
      warmOriginal: boolean
    ) => {
      const pulse = reducedMotion ? 1 : 0.92 + Math.sin(t * 4.2) * 0.08;
      for (let i = 0; i < 4; i++) {
        const fx =
          w * (0.18 + i * 0.22) + (reducedMotion ? 0 : Math.sin(t * (2.2 + i * 0.4) + i) * 9);
        const radX = Math.max(16, w * (0.16 + (i % 2) * 0.05));
        const radY = Math.max(14, h * (0.85 + (i % 2) * 0.22) * pulse);
        const fg = targetCtx.createRadialGradient(
          fx,
          h * 0.98,
          2,
          fx,
          h * 0.68,
          Math.max(radX, radY)
        );
        if (warmOriginal) {
          fg.addColorStop(0, 'rgba(255, 224, 130, 0.9)');
          fg.addColorStop(0.4, 'rgba(234, 88, 12, 0.72)');
          fg.addColorStop(1, 'rgba(18, 6, 4, 0)');
        } else {
          fg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          fg.addColorStop(0.42, 'rgba(195, 195, 195, 0.58)');
          fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        targetCtx.fillStyle = fg;
        targetCtx.fillRect(0, 0, w, h);
      }
    };

    const drawFrame = (now: number) => {
      if (w <= 0 || h <= 0) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const t = (now - start) * 0.001;
      const { isColorless, rawColor } = resolveColorlessState(host, color);
      const { embers, flames } = texturesRef.current;
      const embersReady = Boolean(embers && embers.complete && embers.naturalWidth > 0);
      const flamesReady = Boolean(flames && flames.complete && flames.naturalWidth > 0);

      if (embersReady && embers) {
        ensureEmbersPatterns(embers);
      }

      const palette = isColorless ? null : getFirePalette(host, rawColor);
      const colorLabel = isColorless ? 'colorless' : `rgb(${palette!.cssRgb})`;

      // Admin-gated Quick-Check (nur bei Zustandswechsel)
      const logKey = `${Math.round(w)}x${Math.round(h)}|${isColorless}|${embersReady}|${flamesReady}|${colorLabel}`;
      if (lastLogKeyRef.current !== logKey) {
        lastLogKeyRef.current = logKey;
        debugLog('general', 'fireBgState', {
          width: Math.round(w),
          height: Math.round(h),
          isColorless,
          embersReady,
          flamesReady,
          color: colorLabel,
          propColor: color ?? null,
        });
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      if (isColorless) {
        // 1. Farblos: Original-Texturfarben (Orange/Rot/Gelb) ohne Grayscale & ohne Blau-Fallback
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#120604';
        ctx.fillRect(0, 0, w, h);

        if (embersReady && cachedMainEmbersPattern) {
          const tx = reducedMotion ? 0 : Math.sin(t * 1.1) * 14;
          const ty = reducedMotion ? 0 : -(t * 26) % 256;
          cachedMainEmbersPattern.setTransform(
            new DOMMatrix().translate(tx, ty).scale(0.32, 0.32)
          );
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = cachedMainEmbersPattern;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        if (flamesReady && flames) {
          drawFlameTiles(ctx, flames, w, h, t, reducedMotion, 0.88);
        }

        if (!embersReady && !flamesReady) {
          drawProceduralFallback(ctx, t, true);
        }

        // Warmer Kern-Schimmer unten mittig
        const hotPulse = reducedMotion ? 0.2 : 0.18 + Math.sin(t * 6.2) * 0.06;
        const hotCore = ctx.createRadialGradient(
          w * 0.5 + (reducedMotion ? 0 : Math.sin(t * 3.1) * w * 0.08),
          h * 0.98,
          1,
          w * 0.5,
          h * 0.9,
          Math.max(w * 0.4, h * 0.82)
        );
        hotCore.addColorStop(0, `rgba(255, 240, 200, ${hotPulse})`);
        hotCore.addColorStop(0.5, `rgba(249, 115, 22, ${hotPulse * 0.45})`);
        hotCore.addColorStop(1, 'rgba(255, 240, 200, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = hotCore;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      } else {
        const activePalette = palette!;
        // 1. Farbabhängiger Basis-Verlauf (tiefer Grund -> volle Swatch-Farbe -> dunklerer oberer Saum)
        const baseGrad = ctx.createLinearGradient(0, h, 0, 0);
        baseGrad.addColorStop(0, activePalette.midHex);
        baseGrad.addColorStop(0.45, `rgba(${activePalette.cssRgb}, 0.92)`);
        baseGrad.addColorStop(0.85, activePalette.deepHex);
        baseGrad.addColorStop(1, activePalette.deepFloor);
        ctx.fillStyle = baseGrad;
        ctx.fillRect(0, 0, w, h);

        // 2. Entsättigte, fein skalierte Flammen-/Glut-Schicht im Offscreen-Canvas
        offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        offCtx.globalCompositeOperation = 'source-over';
        offCtx.globalAlpha = 1;
        offCtx.clearRect(0, 0, w, h);

        offCtx.save();
        if ('filter' in offCtx) {
          offCtx.filter = 'grayscale(100%) contrast(1.45) brightness(1.15)';
        }

        if (embersReady || flamesReady) {
          if (embersReady && cachedOffEmbersPattern) {
            const tx = reducedMotion ? 0 : Math.sin(t * 1.1) * 14;
            const ty = reducedMotion ? 0 : -(t * 28) % 256;
            cachedOffEmbersPattern.setTransform(
              new DOMMatrix().translate(tx, ty).scale(0.32, 0.32)
            );
            offCtx.save();
            offCtx.globalAlpha = 0.65;
            offCtx.fillStyle = cachedOffEmbersPattern;
            offCtx.fillRect(0, 0, w, h);
            offCtx.restore();
          }

          if (flamesReady && flames) {
            drawFlameTiles(offCtx, flames, w, h, t, reducedMotion, 0.78);
          }
        } else {
          drawProceduralFallback(offCtx, t, false);
        }
        offCtx.restore();

        // Sanfter Farb-Tint auf den Offscreen-Layer, damit helle Spitzen nicht flach werden
        offCtx.save();
        offCtx.globalCompositeOperation = 'multiply';
        offCtx.fillStyle = `rgba(${activePalette.cssRgb}, 0.24)`;
        offCtx.fillRect(0, 0, w, h);
        offCtx.restore();

        // 3. Offscreen-Flammenlayer per 'screen' + subtiler 'lighter'-Glut-Kern über Basis-Verlauf
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = reducedMotion ? 0.72 : 0.88;
        ctx.drawImage(offCanvas, 0, 0, w, h);

        const baseGlow = ctx.createLinearGradient(0, h, 0, h * 0.35);
        baseGlow.addColorStop(0, activePalette.coreTint);
        baseGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = reducedMotion ? 0.25 : 0.34 + Math.sin(t * 5.2) * 0.06;
        ctx.fillStyle = baseGlow;
        ctx.fillRect(0, h * 0.3, w, h * 0.7);

        const hotPulse = reducedMotion ? 0.22 : 0.2 + Math.sin(t * 6.4) * 0.06;
        const hotCore = ctx.createRadialGradient(
          w * 0.5 + (reducedMotion ? 0 : Math.sin(t * 3.1) * w * 0.08),
          h * 0.98,
          1,
          w * 0.5,
          h * 0.9,
          Math.max(w * 0.42, h * 0.85)
        );
        hotCore.addColorStop(0, `rgba(255, 245, 220, ${hotPulse})`);
        hotCore.addColorStop(0.45, `rgba(255, 245, 220, ${hotPulse * 0.32})`);
        hotCore.addColorStop(1, 'rgba(255, 245, 220, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = hotCore;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 4. Aufsteigende Glut-/Funken-Partikel (Original-Orange bei Farblos, Swatch-Farbe sonst)
      const sparkGlow = isColorless ? 'rgba(249, 115, 22, 0.78)' : palette!.emberGlow;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          p.life += dt;
          p.x += (p.vx + Math.sin(t * 4.2 + p.phase) * 14) * dt;
          p.y += p.vy * dt;
          if (p.life >= p.maxLife || p.y < -4 || p.x < -6 || p.x > w + 6) {
            particles[i] = createEmber(w, h, false);
            continue;
          }
        }
        const lifeFade = reducedMotion ? 0.65 : Math.sin((p.life / p.maxLife) * Math.PI);
        const alpha = Math.max(0, p.alpha * lifeFade);
        if (alpha <= 0.02) continue;

        ctx.fillStyle = sparkGlow;
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 245, 220, 0.95)';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Feine Lesbarkeits-Vignette für gestochen scharfen Namen
      ctx.save();
      const lum = isColorless ? 110 : palette!.luminance;
      const centerScrim = lum > 175 ? 0.36 : 0.2;
      const edgeScrim = lum > 175 ? 0.56 : 0.42;
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.12,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, `rgba(0, 0, 0, ${centerScrim})`);
      vig.addColorStop(1, `rgba(0, 0, 0, ${edgeScrim})`);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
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
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      offCanvas.width = Math.max(1, Math.round(w * dpr));
      offCanvas.height = Math.max(1, Math.round(h * dpr));
      if (particles.length === 0) {
        seedParticles(Math.min(22, Math.max(12, Math.round(w / 10))));
      }
      drawFrame(performance.now());
    };

    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) {
          lastTime = performance.now();
          drawFrame(lastTime);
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
      data-bg-theme="fire"
      className={`bw-fire-bg-host bw-bg-layer ${className}`}
      style={
        hasExplicitColor
          ? ({
              ['--nametag-color' as string]: color,
              ['--frame-color' as string]: color,
            } as React.CSSProperties)
          : undefined
      }
    >
      <canvas ref={canvasRef} className="bw-fire-bg-canvas" aria-hidden="true" />
    </div>
  );
}

export default FireSurfaceBackground;
