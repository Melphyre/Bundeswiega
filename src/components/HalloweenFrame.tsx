import React, { useEffect, useRef } from 'react';
import { FrameShape, sampleFramePoint } from '../utils/framePath';

interface HalloweenFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

export function HalloweenFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: HalloweenFrameProps) {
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

    const margin = compact ? 18 : 30;
    const scale = compact ? 0.62 : 1;
    let width = 0;
    let height = 0;
    let dpr = 1;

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
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    let animId = 0;
    const startTime = performance.now();

    const getAccent = () => {
      if (color && color !== 'transparent') return color;
      return getComputedStyle(parent).getPropertyValue('--frame-color').trim() || '#f97316';
    };

    const drawBat = (x: number, y: number, flap: number, batScale: number, accent: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(batScale * scale, batScale * scale);

      const wingY = Math.sin(flap) * 6;
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;

      // Flügel
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(-9, -8 + wingY, -16, -2 + wingY);
      ctx.quadraticCurveTo(-11, 4 + wingY * 0.4, -7, 2);
      ctx.quadraticCurveTo(-4, 5, 0, 3);
      ctx.quadraticCurveTo(4, 5, 7, 2);
      ctx.quadraticCurveTo(11, 4 + wingY * 0.4, 16, -2 + wingY);
      ctx.quadraticCurveTo(9, -8 + wingY, 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kopf & Ohren
      ctx.beginPath();
      ctx.arc(0, -1, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-2.5, -3);
      ctx.lineTo(-1.5, -6.5);
      ctx.lineTo(-0.5, -3.5);
      ctx.moveTo(0.5, -3.5);
      ctx.lineTo(1.5, -6.5);
      ctx.lineTo(2.5, -3);
      ctx.fill();

      // Glühende Augen
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-1.5, -1.8, 1, 1);
      ctx.fillRect(0.6, -1.8, 1, 1);

      ctx.restore();
    };

    const drawSpider = (anchorX: number, anchorY: number, dropLen: number, accent: string) => {
      const sy = anchorY + dropLen;
      ctx.save();
      // Faden
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(anchorX, sy);
      ctx.stroke();

      // Spinnenkörper
      ctx.translate(anchorX, sy);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 8 Beine
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        for (let b = 0; b < 4; b++) {
          const angle = (b - 1.5) * 0.42;
          ctx.beginPath();
          ctx.moveTo(side * 2.5, b * 0.6 - 1);
          ctx.lineTo(side * 6.5, Math.sin(angle) * 4 - 1.5);
          ctx.lineTo(side * 8.5, Math.sin(angle) * 6 + 2.5);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const draw = (now: number) => {
      const elapsed = prefersReducedMotion ? 0.5 : (now - startTime) / 1000;
      const primary = getAccent();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Düstere Halloween-Kontur
      const samples = frameShape === 'circle' ? 120 : 160;
      ctx.save();
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 2.2 * scale;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 10 * scale;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const pt = sampleFramePoint(i / samples, width, height, margin, borderRadius, frameShape);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();

      // 2. Zwei Spinnen, die an Fäden auf und ab krabbeln
      const drop1 = (9 + ((Math.sin(elapsed * 1.4) + 1) / 2) * 14) * scale;
      const drop2 = (7 + ((Math.cos(elapsed * 1.1 + 1.2) + 1) / 2) * 12) * scale;
      drawSpider(margin + (width - margin * 2) * 0.18, margin, drop1, primary);
      drawSpider(margin + (width - margin * 2) * 0.82, margin, drop2, primary);

      // 3. Fliegende Fledermäuse rund um den Rahmen
      const bat1T = (elapsed * 0.14) % 1;
      const b1 = sampleFramePoint(bat1T, width, height, margin, borderRadius, frameShape);
      drawBat(
        b1.x + b1.nx * 14 * scale,
        b1.y + b1.ny * 14 * scale + Math.sin(elapsed * 6) * 3 * scale,
        elapsed * 14,
        0.95,
        primary
      );

      const bat2T = (elapsed * 0.14 + 0.5) % 1;
      const b2 = sampleFramePoint(bat2T, width, height, margin, borderRadius, frameShape);
      drawBat(
        b2.x + b2.nx * 12 * scale,
        b2.y + b2.ny * 12 * scale + Math.cos(elapsed * 5.5) * 3 * scale,
        elapsed * 13 + 1.5,
        0.78,
        primary
      );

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

export default HalloweenFrame;
