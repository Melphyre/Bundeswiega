import React, { useEffect, useRef } from 'react';
import { FrameShape, sampleFramePoint } from '../utils/framePath';

interface SakuraRainFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface Petal {
  x: number;
  y: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  rot: number;
  rotSpeed: number;
  size: number;
  alpha: number;
}

export function SakuraRainFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: SakuraRainFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameShape: FrameShape = shape;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const margin = compact ? 14 : 24;
    const scale = compact ? 0.65 : 1;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const petals: Petal[] = [];
    const petalCount = compact ? 12 : 18;

    const createPetal = (randomY = false): Petal => ({
      x: Math.random() * (width || 220),
      y: randomY ? Math.random() * (height || 80) : -8 * scale,
      vy: (18 + Math.random() * 20) * scale,
      swayAmp: (8 + Math.random() * 14) * scale,
      swayFreq: 1.4 + Math.random() * 1.4,
      swayPhase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.2,
      size: (4.2 + Math.random() * 3.5) * scale,
      alpha: 0.72 + Math.random() * 0.25,
    });

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(40, Math.round(rect.width + margin * 2));
      height = Math.max(40, Math.round(rect.height + margin * 2));

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.style.left = `${-margin}px`;
      canvas.style.top = `${-margin}px`;

      if (petals.length === 0) {
        for (let i = 0; i < petalCount; i++) petals.push(createPetal(true));
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    let animId = 0;
    const startTime = performance.now();
    let lastNow = startTime;

    const getAccent = () => {
      if (color && color !== 'transparent') return color;
      return getComputedStyle(parent).getPropertyValue('--frame-color').trim() || '#f472b6';
    };

    const drawPetal = (p: Petal, elapsed: number, primary: string) => {
      const x = p.x + Math.sin(elapsed * p.swayFreq + p.swayPhase) * p.swayAmp;
      const bottomFade = p.y > height - 18 * scale ? Math.max(0, (height - p.y) / (18 * scale)) : 1;

      ctx.save();
      ctx.translate(x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha * bottomFade;

      const s = p.size;
      const grad = ctx.createLinearGradient(-s, -s, s, s);
      grad.addColorStop(0, '#fdf2f8');
      grad.addColorStop(0.55, '#fbcfe8');
      grad.addColorStop(1, primary);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.9, -s * 0.55, s * 0.95, s * 0.6, 0, s);
      ctx.bezierCurveTo(-s * 0.95, s * 0.6, -s * 0.9, -s * 0.55, 0, -s);
      ctx.fill();

      // Kleine Kerbe an der Blütenspitze
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.beginPath();
      ctx.arc(0, -s * 0.2, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const draw = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const primary = getAccent();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Sanfter zartrosa Rahmen
      const samples = frameShape === 'circle' ? 120 : 160;
      ctx.save();
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2 * scale;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 8 * scale;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const pt = sampleFramePoint(i / samples, width, height, margin, borderRadius, frameShape);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        if (!prefersReducedMotion) {
          p.y += p.vy * dt;
          p.rot += p.rotSpeed * dt;
          if (p.y > height + 10 * scale) {
            petals[i] = createPetal(false);
          }
        }
        drawPetal(p, elapsed, primary);
      }

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(draw);
      }
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      observer.disconnect();
    };
  }, [frameShape, color, borderRadius, compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`bw-frame-canvas pointer-events-none absolute z-10 ${className}`}
    />
  );
}

export default SakuraRainFrame;
