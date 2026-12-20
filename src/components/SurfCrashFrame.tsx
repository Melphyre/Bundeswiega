import React, { useEffect, useRef } from 'react';
import { FrameShape } from '../utils/framePath';
import { LoadedSurfTextures, loadSurfTextures } from './surfTextures';

interface SurfCrashFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface SprayParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
  life: number;
  maxLife: number;
  tinted: boolean;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  tinted: boolean;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function parseCssColorToRgb(colorStr: string): [number, number, number] {
  const c = colorStr.trim();
  if (c.startsWith('#')) {
    const hex =
      c.length === 4
        ? c
            .slice(1)
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : c.slice(1, 7);
    const num = parseInt(hex, 16);
    if (!Number.isNaN(num)) {
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }
  }
  const rgbMatch = c.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return [59, 130, 246]; // Fallback #3B82F6
}

export function SurfCrashFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: SurfCrashFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<LoadedSurfTextures>({ oceanFoam: null, waveCrest: null });
  const renderOnceRef = useRef<(() => void) | null>(null);

  // Texturen genau einmal laden (nicht bei ResizeObserver oder Re-Render)
  useEffect(() => {
    let cancelled = false;
    loadSurfTextures().then((loaded) => {
      if (cancelled) return;
      texturesRef.current = loaded;
      renderOnceRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const parent = canvas.parentElement;
    if (!ctx || !parent) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const s = compact ? 0.65 : 1;
    const padTop = Math.round(44 * s);
    const padSide = Math.round(28 * s);
    const padBottom = Math.round(26 * s);

    let boxW = 0;
    let boxH = 0;
    let totalW = 0;
    let totalH = 0;
    let dpr = 1;
    let cachedFoamImg: HTMLImageElement | null = null;
    let cachedFoamPattern: CanvasPattern | null = null;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      boxW = Math.max(compact ? 24 : 40, rect.width);
      boxH = Math.max(compact ? 18 : 24, rect.height);
      totalW = Math.round(boxW + padSide * 2);
      totalH = Math.round(boxH + padTop + padBottom);

      canvas.width = Math.round(totalW * dpr);
      canvas.height = Math.round(totalH * dpr);
      canvas.style.width = `${totalW}px`;
      canvas.style.height = `${totalH}px`;
      canvas.style.left = `${-padSide}px`;
      canvas.style.top = `${-padTop}px`;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    const spray: SprayParticle[] = [];
    const ripples: Ripple[] = [];
    let lastCrashCycle = -1;
    let lastFrameTime = performance.now();
    const startTime = lastFrameTime;
    let rafId = 0;

    const getFoamPattern = (img: HTMLImageElement): CanvasPattern | null => {
      if (cachedFoamImg !== img) {
        cachedFoamImg = img;
        try {
          cachedFoamPattern = ctx.createPattern(img, 'repeat');
        } catch {
          cachedFoamPattern = null;
        }
      }
      return cachedFoamPattern;
    };

    const render = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      if (boxW <= 0 || boxH <= 0) {
        if (!prefersReducedMotion) rafId = requestAnimationFrame(render);
        return;
      }

      const elapsed = (now - startTime) / 1000;
      const cycleDuration = 4.4;
      const cycleIndex = Math.floor(elapsed / cycleDuration);
      const phase = prefersReducedMotion ? 0.52 : (elapsed % cycleDuration) / cycleDuration;

      // Aktive Rahmenfarbe live aus --frame-color lesen (Fallback auf color-Prop / #3B82F6)
      const cssVarColor =
        getComputedStyle(parent).getPropertyValue('--frame-color').trim() ||
        (color && color !== 'none' && color !== 'transparent' ? color : '') ||
        '#3B82F6';
      const [r, g, b] = parseCssColorToRgb(cssVarColor);
      const frameRgb = `${r}, ${g}, ${b}`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalW, totalH);

      const left = padSide;
      const top = padTop;
      const right = left + boxW;
      const bottom = top + boxH;
      const surfaceY = bottom + 4 * s;

      // 0.00-0.46 Aufbau | 0.46-0.70 Brechen | 0.70-0.90 Vollständiger Rückzug | 0.90-1.00 Ruhe
      const rise = smoothstep(0.03, 0.46, phase);
      const retract = 1 - smoothstep(0.68, 0.9, phase);
      const wavePower = phase >= 0.9 ? 0 : clamp(rise * retract, 0, 1);
      const crash = smoothstep(0.42, 0.56, phase) * (1 - smoothstep(0.64, 0.85, phase));
      const restFade = 1 - smoothstep(0.84, 0.96, phase);

      const { oceanFoam, waveCrest } = texturesRef.current;

      // 1. Dauerhafte Wasseroberfläche unten (in aktiver Rahmenfarbe, weich verblendet)
      const sidePad = 18 * s;
      const basinGrad = ctx.createLinearGradient(0, surfaceY - 5 * s, 0, totalH);
      basinGrad.addColorStop(0, `rgba(${frameRgb}, 0)`);
      basinGrad.addColorStop(0.2, `rgba(255, 255, 255, 0.28)`);
      basinGrad.addColorStop(0.42, `rgba(${frameRgb}, 0.62)`);
      basinGrad.addColorStop(1, `rgba(${frameRgb}, 0)`);

      ctx.save();
      const surfSegs = 40;
      const pathBasin = new Path2D();
      pathBasin.moveTo(left - sidePad, totalH);
      for (let i = 0; i <= surfSegs; i++) {
        const u = i / surfSegs;
        const x = left - sidePad + u * (boxW + sidePad * 2);
        const edgeTaper = Math.sin(u * Math.PI);
        const y = surfaceY + Math.sin(u * Math.PI * 3.5 - elapsed * 2.4) * 1.6 * s * edgeTaper;
        pathBasin.lineTo(x, y);
      }
      pathBasin.lineTo(right + sidePad, totalH);
      pathBasin.closePath();
      ctx.fillStyle = basinGrad;
      ctx.fill(pathBasin);

      // Leichter Schaumglanz auf dem Becken in aktiver Rahmenfarbe
      if (oceanFoam && !prefersReducedMotion) {
        const basinPattern = getFoamPattern(oceanFoam);
        if (basinPattern) {
          ctx.save();
          ctx.clip(pathBasin);
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.28;
          ctx.translate(-((elapsed * 20) % 256), 0);
          ctx.fillStyle = basinPattern;
          ctx.fillRect(-256, surfaceY - 4 * s, totalW + 512, totalH - surfaceY + 8 * s);
          ctx.restore();
        }
      }
      ctx.restore();

      // 2. Höhere, kräftig brechende Wellenrolle mit farb-getintetem Textur-Overlay
      if (wavePower > 0.01) {
        // ca. +30 % höhere Welle gegenüber vorher
        const maxRise = Math.min(
          shape === 'circle' ? boxH * 0.56 : boxH * 0.92,
          72 * s
        );
        const currentRise = maxRise * wavePower;
        const waveSpan = boxW + (shape === 'circle' ? 18 : 30) * s;
        const waveLeft = left + boxW / 2 - waveSpan / 2;
        const waveBottomY = surfaceY + 12 * s;
        const overhang = smoothstep(0.36, 0.72, phase) * 10 * s;

        const getWaveArch = (u: number) => {
          const base = Math.sin(u * Math.PI);
          return Math.max(0, Math.pow(base, 1.28) * (1.04 - (u - 0.36) * 0.16));
        };

        const segs = 48;
        const pathWaveBody = new Path2D();
        pathWaveBody.moveTo(waveLeft, waveBottomY);
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const arch = getWaveArch(u);
          const chop =
            Math.sin(u * Math.PI * 5 - elapsed * 5.4) * 1.8 * s * wavePower * Math.sin(u * Math.PI);
          const x = waveLeft + u * waveSpan + arch * overhang;
          const y = surfaceY - arch * currentRise + chop;
          pathWaveBody.lineTo(x, y);
        }
        pathWaveBody.lineTo(waveLeft + waveSpan, waveBottomY);
        pathWaveBody.closePath();

        // A) Wellenkörper zuerst in der aktiven Rahmenfarbe füllen
        ctx.save();
        if ('filter' in ctx) ctx.filter = `blur(${0.9 * s}px)`;
        const bodyGrad = ctx.createLinearGradient(0, surfaceY - currentRise, 0, waveBottomY);
        bodyGrad.addColorStop(0, `rgba(${frameRgb}, ${0.88 * wavePower})`);
        bodyGrad.addColorStop(0.65, `rgba(${frameRgb}, 0.65)`);
        bodyGrad.addColorStop(1, `rgba(${frameRgb}, 0)`);
        ctx.fillStyle = bodyGrad;
        ctx.fill(pathWaveBody);
        ctx.restore();

        // B) wave_texture.jpeg dezent + Farb-Tint zurück in die aktive --frame-color
        const textureAlpha = phase >= 0.9 ? 0 : clamp(wavePower * retract, 0, 1);
        if (textureAlpha > 0.01 && waveCrest && waveCrest.width > 0) {
          ctx.save();
          ctx.clip(pathWaveBody);
          ctx.globalAlpha = textureAlpha * 0.28;
          const drawW = Math.max(waveSpan, waveCrest.width * s);
          const scrollX = ((elapsed * 32) % drawW) - drawW;
          const drawY = surfaceY - currentRise - 8 * s;
          const drawH = currentRise + 22 * s;
          ctx.drawImage(waveCrest, waveLeft + scrollX, drawY, drawW + 28 * s, drawH);
          ctx.drawImage(waveCrest, waveLeft + scrollX + drawW, drawY, drawW + 28 * s, drawH);

          // Farb-Tint, damit die Textur niemals fix türkis bleibt
          ctx.globalCompositeOperation = 'color';
          ctx.globalAlpha = textureAlpha * 0.72;
          ctx.fillStyle = `rgb(${frameRgb})`;
          ctx.fillRect(waveLeft - 20 * s, surfaceY - currentRise - 20 * s, waveSpan + 40 * s, currentRise + 40 * s);
          ctx.restore();
        }

        // C) ocean_textur.jpeg kräftiger für Schaum & Gischt ('screen')
        if (textureAlpha > 0.01 && oceanFoam) {
          const pattern = getFoamPattern(oceanFoam);
          if (pattern) {
            ctx.save();
            ctx.clip(pathWaveBody);
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = Math.min(1, textureAlpha * (0.55 + crash * 0.45));
            ctx.translate(-((elapsed * 42) % 256), (elapsed * 18) % 256);
            ctx.fillStyle = pattern;
            ctx.fillRect(-256, -256, totalW + 512, totalH + 512);
            ctx.restore();
          }
        }

        // D) Kräftige, aufschäumende Brecherkrone (Weiß + leichter Rahmenfarben-Rand)
        if (crash > 0.05) {
          ctx.save();
          if ('filter' in ctx) ctx.filter = `blur(${1.4 * s}px)`;
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * crash})`;
          ctx.lineWidth = (3.6 * crash + 1.0) * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const arch = getWaveArch(u);
            const chop =
              Math.cos(u * Math.PI * 8 + elapsed * 10) * 2.2 * s * crash * Math.sin(u * Math.PI);
            const x = waveLeft + u * waveSpan + arch * overhang;
            const y = surfaceY - arch * currentRise + chop;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Dichte Gischt-Schleier entlang des Kamms
          for (let i = 3; i < segs - 3; i += 3) {
            const u = i / segs;
            const arch = getWaveArch(u);
            const x = waveLeft + u * waveSpan + arch * overhang;
            const y = surfaceY - arch * currentRise - 1.2 * s;
            const rad = (2.8 + ((i * 5) % 3)) * crash * s;
            const wispGrad = ctx.createRadialGradient(x, y, 0, x, y, rad * 1.65);
            wispGrad.addColorStop(0, `rgba(255, 255, 255, ${0.65 * crash})`);
            wispGrad.addColorStop(0.6, `rgba(${frameRgb}, ${0.22 * crash})`);
            wispGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = wispGrad;
            ctx.beginPath();
            ctx.arc(x, y, rad * 1.65, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // E) Deutlich mehr Spritz- & Tropfenpartikel entlang einer höheren Wurfparabel
        if (!prefersReducedMotion && phase >= 0.45 && cycleIndex !== lastCrashCycle) {
          lastCrashCycle = cycleIndex;
          const splashCount = compact
            ? shape === 'circle'
              ? 24
              : 32
            : shape === 'circle'
              ? 42
              : 56;
          for (let i = 0; i < splashCount; i++) {
            const u = 0.08 + (i / Math.max(1, splashCount - 1)) * 0.84;
            const arch = getWaveArch(u);
            const sx = waveLeft + u * waveSpan + arch * overhang + (Math.random() - 0.5) * 6 * s;
            const sy = surfaceY - arch * currentRise + (Math.random() - 0.5) * 4 * s;
            const dir = u < 0.5 ? -1 : 1;
            const impulse = 1.25 + Math.random() * 0.2;
            spray.push({
              x: sx,
              y: sy,
              vx: (dir * (18 + Math.random() * 34) + (Math.random() - 0.5) * 16) * s,
              vy: -(24 + Math.random() * 28) * impulse * s,
              alpha: 0.72 + Math.random() * 0.26,
              size: (0.9 + Math.random() * 1.6) * s,
              life: 0,
              maxLife: 0.52 + Math.random() * 0.36,
              tinted: Math.random() < 0.35,
            });
          }
        }
      }

      // 3. Gischt- & Spritzpartikel (Weiß + leicht eingefärbte Rahmenfarbe)
      const gravity = 170 * s;
      for (let i = spray.length - 1; i >= 0; i--) {
        const p = spray[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          spray.splice(i, 1);
          continue;
        }
        p.vy += gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.y >= surfaceY) {
          if (ripples.length < 36) {
            ripples.push({
              x: clamp(p.x, left - 12 * s, right + 12 * s),
              y: surfaceY + 1 * s,
              r: 1.5 * s,
              maxR: (8 + Math.random() * 5.5) * s,
              alpha: 0.52 * restFade,
              tinted: p.tinted,
            });
          }
          spray.splice(i, 1);
          continue;
        }

        const fade = (1 - p.life / p.maxLife) * restFade;
        if (fade <= 0.01) continue;
        ctx.save();
        ctx.fillStyle = p.tinted
          ? `rgba(${frameRgb}, ${p.alpha * fade * 0.85})`
          : `rgba(255, 255, 255, ${p.alpha * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Weiche Rückfluss-Ringe im unteren Becken
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 15 * s * dt;
        rp.alpha -= 0.92 * dt;
        const displayAlpha = rp.alpha * restFade;
        if (rp.alpha <= 0 || rp.r >= rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        if (displayAlpha <= 0.01) continue;
        ctx.save();
        ctx.strokeStyle = rp.tinted
          ? `rgba(${frameRgb}, ${displayAlpha * 0.9})`
          : `rgba(255, 255, 255, ${displayAlpha})`;
        ctx.lineWidth = 0.9 * s;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r * 1.32, rp.r * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    renderOnceRef.current = () => {
      if (prefersReducedMotion) {
        render(performance.now());
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      renderOnceRef.current = null;
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [shape, color, borderRadius, compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`bw-surf-canvas ${className}`}
    />
  );
}

export default SurfCrashFrame;
