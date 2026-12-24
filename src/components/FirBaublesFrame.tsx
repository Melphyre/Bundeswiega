import React, { useEffect, useRef } from 'react';
import { FrameShape, sampleFramePoint } from '../utils/framePath';

interface FirBaublesFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

function drawMiniBauble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colorHex: string,
  shimmer: number
) {
  ctx.save();

  // Gentle calm glow
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.1);
  glow.addColorStop(0, `${colorHex}${Math.round(58 + shimmer * 32).toString(16).padStart(2, '0')}`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Tiny gold cap
  const capW = r * 0.62;
  const capH = r * 0.36;
  ctx.fillStyle = '#d97706';
  ctx.fillRect(x - capW / 2, y - r - capH * 0.4, capW, capH);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x - capW * 0.26, y - r - capH * 0.4, capW * 0.25, capH);

  // Glossy sphere
  const sphere = ctx.createRadialGradient(
    x - r * 0.32,
    y - r * 0.35,
    r * 0.08,
    x,
    y,
    r * 1.05
  );
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.24, colorHex);
  sphere.addColorStop(0.84, colorHex);
  sphere.addColorStop(1, '#09090b');

  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.lineWidth = Math.max(0.65, r * 0.12);
  ctx.stroke();

  // Specular glint
  ctx.fillStyle = `rgba(255, 255, 255, ${0.7 + shimmer * 0.28})`;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.28, r * 0.16, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function FirBaublesFrame({
  shape = 'rect',
  color,
  borderRadius = 10,
  compact = false,
  className = '',
}: FirBaublesFrameProps) {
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

    const margin = compact ? 10 : 14;
    const scale = compact ? 0.72 : 1;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(36, Math.round(rect.width + margin * 2));
      height = Math.max(30, Math.round(rect.height + margin * 2));

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.style.left = `${-margin}px`;
      canvas.style.top = `${-margin}px`;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    let animId = 0;
    const startTime = performance.now();

    const getAccent = () => {
      if (color && color !== 'transparent' && color.toLowerCase() !== 'none') return color;
      const fromVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return fromVar && fromVar !== 'transparent' ? fromVar : '#dc2626';
    };

    const draw = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const baubleColor = getAccent();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isCircle = frameShape === 'circle';
      const innerW = Math.max(12, width - margin * 2);
      const innerH = Math.max(12, height - margin * 2);
      const samples = isCircle ? (compact ? 42 : 60) : (compact ? 48 : 76);

      // 1. Outward fir needle wreath / garland (strictly hugging outer edge, never covering center)
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < samples; i++) {
        const t = i / samples;
        const pt = sampleFramePoint(t, width, height, margin, borderRadius, frameShape);
        const nextPt = sampleFramePoint((i + 0.5) / samples, width, height, margin, borderRadius, frameShape);
        const tx = nextPt.x - pt.x;
        const ty = nextPt.y - pt.y;
        const tLen = Math.hypot(tx, ty) || 1;
        const ux = tx / tLen;
        const uy = ty / tLen;
        // Outward normal (clockwise sampleFramePoint -> outward is (uy, -ux) or computed from center)
        const cx = width * 0.5;
        const cy = height * 0.5;
        let nx = uy;
        let ny = -ux;
        if (nx * (pt.x - cx) + ny * (pt.y - cy) < 0) {
          nx = -nx;
          ny = -ny;
        }

        const needleLen = (isCircle ? 6.2 : 4.8) * scale;
        const jitter = Math.sin(i * 7.3) * 0.25;
        const sway = Math.sin(elapsed * 1.15 + i * 0.6) * 0.08;

        // Draw a pair of layered evergreen needles pointing slightly outward along the rim
        for (const side of [-1, 1]) {
          const dirX = nx * 0.86 + ux * (0.45 * side + jitter + sway);
          const dirY = ny * 0.86 + uy * (0.45 * side + jitter + sway);
          const dLen = Math.hypot(dirX, dirY) || 1;
          const endX = pt.x + (dirX / dLen) * needleLen * (side === 1 ? 1.0 : 0.82);
          const endY = pt.y + (dirY / dLen) * needleLen * (side === 1 ? 1.0 : 0.82);

          ctx.strokeStyle =
            (i + (side > 0 ? 1 : 0)) % 3 === 0
              ? '#15803d'
              : (i % 2 === 0 ? '#166534' : '#0f3d23');
          ctx.lineWidth = (isCircle ? 2.2 : 1.9) * scale;
          ctx.beginPath();
          ctx.moveTo(pt.x - nx * 0.4 * scale, pt.y - ny * 0.4 * scale);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
      }

      // Thin dark-evergreen binding ring/border right on perimeter
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = (isCircle ? 2.4 : 2.1) * scale;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const pt = sampleFramePoint(i / 120, width, height, margin, borderRadius, frameShape);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();

      // 2. Glossy Christmas baubles
      const baubleR = (isCircle ? (compact ? 3.2 : 4.2) : (compact ? 3.0 : 3.6)) * scale;
      if (isCircle) {
        const r = Math.min(innerW, innerH) * 0.5 + 1.2 * scale;
        const cx = width * 0.5;
        const cy = height * 0.5;
        const angles = compact
          ? [-Math.PI * 0.25, Math.PI * 0.45, Math.PI * 1.1]
          : [-Math.PI * 0.25, Math.PI * 0.28, Math.PI * 0.78, Math.PI * 1.25];
        angles.forEach((angle, idx) => {
          const shimmer = 0.5 + 0.5 * Math.sin(elapsed * 1.8 + idx * 1.65);
          drawMiniBauble(
            ctx,
            cx + Math.cos(angle) * r,
            cy + Math.sin(angle) * r,
            baubleR,
            baubleColor,
            shimmer
          );
        });
      } else {
        // Rectangular nametag frame: baubles explicitly tucked in all 4 corners so name stays completely clear
        const x0 = margin + 1.5 * scale;
        const x1 = width - margin - 1.5 * scale;
        const y0 = margin + 1.5 * scale;
        const y1 = height - margin - 1.5 * scale;
        const corners = [
          { x: x0, y: y0, phase: 0.2 },
          { x: x1, y: y0, phase: 1.8 },
          { x: x1, y: y1, phase: 3.4 },
          { x: x0, y: y1, phase: 5.0 },
        ];
        for (const c of corners) {
          const shimmer = 0.5 + 0.5 * Math.sin(elapsed * 1.8 + c.phase);
          drawMiniBauble(ctx, c.x, c.y, baubleR, baubleColor, shimmer);
        }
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

export default FirBaublesFrame;
