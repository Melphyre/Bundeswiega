import React, { useEffect, useRef } from 'react';
import { FrameShape } from '../utils/framePath';

interface SurfCrashFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  isFoam: boolean;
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

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scale = compact ? 0.65 : 1;
    const margin = compact ? 22 : 34;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const r = parent.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(40, Math.round(r.width + margin * 2));
      height = Math.max(40, Math.round(r.height + margin * 2));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.style.left = `${-margin}px`;
      canvas.style.top = `${-margin}px`;
    };

    resize();
    const obs = new ResizeObserver(resize);
    obs.observe(parent);

    const splashes: SplashParticle[] = [];
    // Zyklus von 0..1: 0..0.72 = Welle rollt von hinten gegen den Rand, 0.72..1 = Aufprall & Spritzer
    let cycle = reduced ? 0.76 : 0.2;
    let hitSide: 'left' | 'right' | 'top' | 'bottom' = 'right';
    let didBurst = false;
    let lastNow = performance.now();
    let raf = 0;

    const getColor = () =>
      (color && color !== 'transparent' ? color : '') ||
      getComputedStyle(parent).getPropertyValue('--frame-color').trim() ||
      '#0ea5e9';

    const getImpactTarget = () => {
      const left = margin;
      const right = width - margin;
      const top = margin;
      const bottom = height - margin;
      const cx = width * 0.5;
      const cy = height * 0.5;

      if (hitSide === 'right') return { x: right, y: cy, nx: 1, ny: 0 };
      if (hitSide === 'left') return { x: left, y: cy, nx: -1, ny: 0 };
      if (hitSide === 'bottom') return { x: cx, y: bottom, nx: 0, ny: 1 };
      return { x: cx, y: top, nx: 0, ny: -1 };
    };

    const spawnBurst = (tx: number, ty: number, nx: number, ny: number) => {
      const count = compact ? 18 : 24;
      for (let i = 0; i < count; i++) {
        // In alle Richtungen (360°), leicht mit Impuls vom Aufprall
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = (28 + Math.random() * 46) * scale;
        splashes.push({
          x: tx + nx * 2 * scale,
          y: ty + ny * 2 * scale,
          vx: Math.cos(ang) * speed + nx * 16 * scale,
          vy: Math.sin(ang) * speed + ny * 16 * scale - 10 * scale,
          size: (1.4 + Math.random() * 2.0) * scale,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          isFoam: i % 2 === 0,
        });
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const accent = getColor();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (!reduced) {
        cycle += dt * 0.42;
        if (cycle >= 1) {
          cycle = 0;
          didBurst = false;
          const sides: ('left' | 'right' | 'top' | 'bottom')[] = ['left', 'right', 'top', 'bottom'];
          hitSide = sides[Math.floor(Math.random() * sides.length)];
        }
      }

      const target = getImpactTarget();
      const innerW = Math.max(16, width - margin * 2);
      const innerH = Math.max(16, height - margin * 2);

      // Welle rollt von hinten/innen auf die jeweilige Kante zu (cycle 0 -> 0.72)
      const approach = Math.min(1, cycle / 0.72);
      const travelX = Math.min(18 * scale, innerW * 0.42);
      const travelY = Math.min(18 * scale, innerH * 0.42);
      const startX = target.x - target.nx * travelX;
      const startY = target.y - target.ny * travelY;
      const waveX = startX + (target.x - startX) * approach;
      const waveY = startY + (target.y - startY) * approach;

      // Gebogene Wellenfront, die von hinten gegen das Kärtchen/Profilbild drückt
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const waveGrad = ctx.createRadialGradient(waveX, waveY, 1, waveX, waveY, 22 * scale);
      waveGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      waveGrad.addColorStop(0.45, accent);
      waveGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = waveGrad;
      ctx.globalAlpha = 0.28 + approach * 0.57;
      ctx.beginPath();
      const perpX = -target.ny;
      const perpY = target.nx;
      const halfSpan = (20 + approach * 10) * scale;
      ctx.moveTo(waveX - perpX * halfSpan, waveY - perpY * halfSpan);
      ctx.quadraticCurveTo(
        waveX + target.nx * (6 + approach * 6) * scale,
        waveY + target.ny * (6 + approach * 6) * scale,
        waveX + perpX * halfSpan,
        waveY + perpY * halfSpan
      );
      ctx.quadraticCurveTo(
        waveX - target.nx * 8 * scale,
        waveY - target.ny * 8 * scale,
        waveX - perpX * halfSpan,
        waveY - perpY * halfSpan
      );
      ctx.closePath();
      ctx.fill();

      // Aufprall an der Kante wie gegen eine Felswand
      if (cycle >= 0.72 && !didBurst && !reduced) {
        didBurst = true;
        spawnBurst(target.x, target.y, target.nx, target.ny);
      }

      if (cycle >= 0.72) {
        const impactAlpha = Math.max(0, 1 - (cycle - 0.72) / 0.28);
        ctx.strokeStyle = '#f0f9ff';
        ctx.globalAlpha = impactAlpha * 0.8;
        ctx.lineWidth = 2.2 * scale;
        ctx.beginPath();
        ctx.arc(target.x, target.y, (4 + (1 - impactAlpha) * 10) * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Wasser- & Schaumpartikel in alle Richtungen
      for (let i = splashes.length - 1; i >= 0; i--) {
        const p = splashes[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          splashes.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 65 * scale * dt;
        const alpha = 1 - p.life / p.maxLife;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.isFoam ? '#f8fafc' : accent;
        ctx.globalAlpha = alpha * 0.9;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!reduced) raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, [shape, color, borderRadius, compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`bw-frame-canvas pointer-events-none absolute z-10 ${className}`}
    />
  );
}

export default SurfCrashFrame;
