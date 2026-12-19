import React, { useEffect, useRef } from 'react';
import { FrameShape } from '../utils/framePath';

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
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return { r: 59, g: 130, b: 246 };
}

export function SurfCrashFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: SurfCrashFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
    const padTop = Math.round(34 * s);
    const padSide = Math.round(24 * s);
    const padBottom = Math.round(26 * s);

    let boxW = 0;
    let boxH = 0;
    let totalW = 0;
    let totalH = 0;
    let dpr = 1;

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

    const resolveAccent = () => {
      if (color && color !== 'none' && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#3b82f6';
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
      const phase = prefersReducedMotion ? 0.55 : (elapsed % cycleDuration) / cycleDuration;

      const rgb = hexToRgb(resolveAccent());

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalW, totalH);

      const left = padSide;
      const top = padTop;
      const right = left + boxW;
      const bottom = top + boxH;
      const surfaceY = bottom + 4 * s;

      // 0.00-0.46 Aufbau | 0.46-0.72 Brechen | 0.72-0.94 Rückzug ins Becken | 0.94-1.00 Ruhe
      const rise = smoothstep(0.03, 0.46, phase);
      const retract = 1 - smoothstep(0.7, 0.93, phase);
      const wavePower = phase > 0.94 ? 0 : clamp(rise * retract, 0, 1);
      const crash = smoothstep(0.44, 0.56, phase) * (1 - smoothstep(0.64, 0.84, phase));

      // 1. Dauerhafte Wasseroberfläche unten
      const sidePad = 10 * s;
      const basinGrad = ctx.createLinearGradient(0, surfaceY - 2 * s, 0, totalH);
      basinGrad.addColorStop(0, 'rgba(186, 230, 253, 0.78)');
      basinGrad.addColorStop(0.45, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.55)`);
      basinGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');

      ctx.save();
      ctx.beginPath();
      const surfSegs = 36;
      ctx.moveTo(left - sidePad, totalH);
      for (let i = 0; i <= surfSegs; i++) {
        const u = i / surfSegs;
        const x = left - sidePad + u * (boxW + sidePad * 2);
        const y = surfaceY + Math.sin(u * Math.PI * 4 - elapsed * 2.6) * 1.8 * s;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(right + sidePad, totalH);
      ctx.closePath();
      ctx.fillStyle = basinGrad;
      ctx.fill();
      ctx.restore();

      // 2. Asymmetrische Brecherwelle mit Schaumkrone
      if (wavePower > 0.01) {
        const heightFactor = shape === 'circle' ? 0.52 : 0.64;
        const maxRise = Math.min(boxH * heightFactor + 18 * s, 48 * s);
        const currentRise = maxRise * wavePower;
        const waveSpan = boxW + (shape === 'circle' ? 12 : 28) * s;
        const waveLeft = left + boxW / 2 - waveSpan / 2;
        const overhang = smoothstep(0.35, 0.68, phase) * 11 * s;

        const bodyGrad = ctx.createLinearGradient(0, surfaceY, 0, surfaceY - currentRise - 10 * s);
        bodyGrad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.72)`);
        bodyGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.72)');
        bodyGrad.addColorStop(1, 'rgba(224, 242, 254, 0.45)');

        ctx.save();
        if ('filter' in ctx) ctx.filter = `blur(${1 * s}px)`;
        ctx.beginPath();
        ctx.moveTo(waveLeft, surfaceY);

        const segs = 44;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          // Brecherprofil: links/Mitte höher, rechts überhängend
          const arch = Math.pow(Math.sin(u * Math.PI), 0.78) * (1.08 - u * 0.24);
          const chop = Math.sin(u * Math.PI * 6 - elapsed * 6.0) * 2.2 * s * wavePower;
          const x = waveLeft + u * waveSpan + arch * overhang;
          const y = surfaceY - arch * currentRise + chop;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(waveLeft + waveSpan, surfaceY);
        ctx.closePath();
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Aufgebrochene Schaumkrone beim Crash
        if (crash > 0.05) {
          ctx.save();
          if ('filter' in ctx) ctx.filter = `blur(${1.6 * s}px)`;
          ctx.strokeStyle = `rgba(240, 249, 255, ${0.9 * crash})`;
          ctx.lineWidth = (3.4 * crash + 1) * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const arch = Math.pow(Math.sin(u * Math.PI), 0.78) * (1.08 - u * 0.24);
            const chop = Math.cos(u * Math.PI * 9 + elapsed * 10) * 2.8 * s * crash;
            const x = waveLeft + u * waveSpan + arch * overhang;
            const y = surfaceY - arch * currentRise + chop;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Schaum-Flecken entlang des Kamms
          for (let i = 2; i < segs - 2; i += 3) {
            const u = i / segs;
            const arch = Math.pow(Math.sin(u * Math.PI), 0.78) * (1.08 - u * 0.24);
            const x = waveLeft + u * waveSpan + arch * overhang;
            const y = surfaceY - arch * currentRise - 1 * s;
            const r = (2.2 + ((i * 7) % 3)) * crash * s;
            ctx.fillStyle = `rgba(255, 255, 255, ${0.65 * crash})`;
            ctx.beginPath();
            ctx.ellipse(x, y, r * 1.5, r * 0.75, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();

        // Gischt-Auswurf beim Brechen
        if (!prefersReducedMotion && phase >= 0.48 && cycleIndex !== lastCrashCycle) {
          lastCrashCycle = cycleIndex;
          const count = compact
            ? (shape === 'circle' ? 14 : 20)
            : (shape === 'circle' ? 20 : 28);
          for (let i = 0; i < count; i++) {
            const u = 0.08 + (i / (count - 1)) * 0.84;
            const arch = Math.pow(Math.sin(u * Math.PI), 0.78) * (1.08 - u * 0.24);
            const sx = waveLeft + u * waveSpan + arch * overhang;
            const sy = surfaceY - arch * currentRise;
            const dir = u < 0.52 ? -1 : 1;
            spray.push({
              x: sx,
              y: sy,
              vx: (dir * (28 + Math.random() * 34) + (Math.random() - 0.5) * 14) * s,
              vy: -(32 + Math.random() * 30) * s,
              alpha: 0.85,
              size: (1.4 + Math.random() * 1.8) * s,
              life: 0,
              maxLife: 0.65 + Math.random() * 0.35,
            });
          }
        }
      }

      // 3. Gischt-Partikel -> bogenförmig außen zurück in surfaceY
      const gravity = 175 * s;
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

        // Um das Kärtchen herumführen
        if (p.y > top && p.y < bottom) {
          if (p.x > left - 2 * s && p.x < left + boxW * 0.5) p.x = left - 8 * s;
          if (p.x < right + 2 * s && p.x >= left + boxW * 0.5) p.x = right + 8 * s;
        }

        if (p.y >= surfaceY) {
          ripples.push({
            x: clamp(p.x, left - 14 * s, right + 14 * s),
            y: surfaceY + 1 * s,
            r: 2 * s,
            maxR: (10 + Math.random() * 7) * s,
            alpha: 0.72,
          });
          spray.splice(i, 1);
          continue;
        }

        const fade = 1 - p.life / p.maxLife;
        const angle = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);
        ctx.fillStyle = `rgba(240, 249, 255, ${p.alpha * fade})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.45, p.size * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Rückfluss-Ringe im unteren Becken
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.r += 18 * s * dt;
        r.alpha -= 1.0 * dt;
        if (r.alpha <= 0 || r.r >= r.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${r.alpha})`;
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r * 1.5, r.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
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
