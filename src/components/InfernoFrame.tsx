import React, { useEffect, useRef } from 'react';

export type FrameShape = 'rect' | 'circle';

interface InfernoFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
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
  return { r: 239, g: 68, b: 68 };
}

/** Lebendigere Flammenkrone: breite Basis + schmalere, wechselnde Zungen */
function flameHeightAt(u: number, time: number): number {
  const baseArch = 0.34 + Math.sin(u * Math.PI) * 0.26;
  const swell = Math.sin(u * Math.PI * 5 - time * 4.6) * 0.22;
  const rawTongue = Math.sin(u * Math.PI * 15 + time * 8.4) * 0.5 + 0.5;
  const sharpTongue = Math.pow(rawTongue, 2.2) * 0.52;
  const micro = Math.cos(u * Math.PI * 23 - time * 11.2) * 0.1;
  return clamp(baseArch + swell + sharpTongue + micro, 0.18, 1.25);
}

export const InfernoFrame: React.FC<InfernoFrameProps> = ({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}) => {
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

    const scale = compact ? 0.68 : 1;
    const padTop = compact ? 28 : 40;
    const padSide = compact ? 16 : 26;
    const padBottom = compact ? 16 : 26;

    let boxW = 0;
    let boxH = 0;
    let totalW = 0;
    let totalH = 0;
    let dpr = 1;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      boxW = Math.max(24, rect.width);
      boxH = Math.max(20, rect.height);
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

    const sparks: Spark[] = [];
    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;

    const resolveAccent = () => {
      if (color && color !== 'none' && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#ef4444';
    };

    const traceBoxPath = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      if (shape === 'circle') {
        ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
        return;
      }
      const rad = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    };

    const drawEdgeTongue = (
      x: number,
      y: number,
      dx: number,
      dy: number,
      length: number,
      halfWidth: number,
      rgb: { r: number; g: number; b: number },
      alpha: number,
      drift: number
    ) => {
      const px = -dy;
      const py = dx;
      const tipX = x + dx * length + px * drift;
      const tipY = y + dy * length + py * drift;

      const grad = ctx.createLinearGradient(x, y, tipX, tipY);
      grad.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.45})`);
      grad.addColorStop(0.35, `rgba(249, 115, 22, ${alpha * 0.62})`);
      grad.addColorStop(0.78, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.22})`);
      grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - px * halfWidth, y - py * halfWidth);
      ctx.bezierCurveTo(
        x + dx * (length * 0.35) - px * (halfWidth * 1.15),
        y + dy * (length * 0.35) - py * (halfWidth * 1.15),
        tipX - px * (halfWidth * 0.22),
        tipY - py * (halfWidth * 0.22),
        tipX,
        tipY
      );
      ctx.bezierCurveTo(
        tipX + px * (halfWidth * 0.22),
        tipY + py * (halfWidth * 0.22),
        x + dx * (length * 0.35) + px * (halfWidth * 1.15),
        y + dy * (length * 0.35) + py * (halfWidth * 1.15),
        x + px * halfWidth,
        y + py * halfWidth
      );
      ctx.closePath();
      ctx.fill();
    };

    const render = (now: number) => {
      if (boxW <= 0 || boxH <= 0) {
        if (!prefersReducedMotion) rafId = requestAnimationFrame(render);
        return;
      }

      const t = prefersReducedMotion ? 0.4 : (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const accent = resolveAccent();
      const rgb = hexToRgb(accent);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalW, totalH);

      const left = padSide;
      const top = padTop;
      const right = left + boxW;
      const bottom = top + boxH;
      const cx = left + boxW / 2;
      const cy = top + boxH / 2;
      const circleR = Math.min(boxW, boxH) / 2;
      const arcTopY = shape === 'circle' ? cy - circleR : top;
      const pulse = 0.85 + 0.15 * Math.sin(t * 4.2);

      // 1. Weicher Glow/Schein rund um den gesamten Rahmen
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = `rgba(249, 115, 22, ${0.65 * pulse})`;
      ctx.shadowBlur = 20 * scale;
      traceBoxPath(left, top, boxW, boxH, borderRadius);
      ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.58)`;
      ctx.lineWidth = 3.2 * scale;
      ctx.stroke();
      ctx.restore();

      // 2. Züngelnde Flammen an Seiten & Unterkante
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if ('filter' in ctx) ctx.filter = `blur(${(1.2 * scale).toFixed(2)}px)`;
      const sideFractions = [0.25, 0.55, 0.82];
      sideFractions.forEach((f, idx) => {
        const flick = 0.65 + 0.35 * Math.sin(t * 9.5 + idx * 2.1);
        const drift = Math.sin(t * 6.2 + idx) * 2.2 * scale;
        if (shape === 'circle') {
          const rightAngle = -0.3 + f * 1.0;
          const leftAngle = Math.PI - rightAngle;
          drawEdgeTongue(
            cx + Math.cos(leftAngle) * circleR,
            cy + Math.sin(leftAngle) * circleR,
            -0.78,
            0.62,
            11 * scale * flick,
            4.2 * scale * flick,
            rgb,
            0.56,
            drift
          );
          drawEdgeTongue(
            cx + Math.cos(rightAngle) * circleR,
            cy + Math.sin(rightAngle) * circleR,
            0.78,
            0.62,
            11 * scale * flick,
            4.2 * scale * flick,
            rgb,
            0.56,
            -drift
          );
        } else {
          const y = top + boxH * f;
          drawEdgeTongue(left, y, -0.78, 0.62, 11 * scale * flick, 4.2 * scale * flick, rgb, 0.56, drift);
          drawEdgeTongue(right, y, 0.78, 0.62, 11 * scale * flick, 4.2 * scale * flick, rgb, 0.56, -drift);
        }
      });

      const bottomFractions = [0.18, 0.38, 0.5, 0.62, 0.82];
      bottomFractions.forEach((f, idx) => {
        const flick = 0.6 + 0.4 * Math.cos(t * 8.4 + idx * 1.7);
        const drift = Math.sin(t * 5.8 + idx * 1.4) * 2.5 * scale;
        if (shape === 'circle') {
          const angle = Math.PI * 0.5 + (0.5 - f) * 1.35;
          drawEdgeTongue(
            cx + Math.cos(angle) * circleR,
            cy + Math.sin(angle) * circleR,
            (f - 0.5) * 0.45,
            0.92,
            10 * scale * flick,
            5.0 * scale * flick,
            rgb,
            0.5,
            drift
          );
        } else {
          const x = left + boxW * f;
          drawEdgeTongue(
            x,
            bottom,
            (f - 0.5) * 0.45,
            0.92,
            10 * scale * flick,
            5.0 * scale * flick,
            rgb,
            0.5,
            drift
          );
        }
      });
      ctx.restore();

      // Hilfsfunktion: Basispunkt entlang der Oberseite (gerade bei rect, oberer Bogen bei circle)
      const getTopRimPoint = (u: number, insetRatio: number) => {
        if (shape === 'circle') {
          const halfSpan = circleR * insetRatio;
          const dx = (u - 0.5) * 2 * halfSpan;
          const yRim = cy - Math.sqrt(Math.max(0, circleR * circleR - dx * dx));
          return { x: cx + dx, y: yRim };
        }
        const insetPx = insetRatio < 0.9 ? 8 * scale : 4 * scale;
        return {
          x: left + insetPx + u * Math.max(8, boxW - insetPx * 2),
          y: top,
        };
      };

      // 3. Flammenmeer über die komplette Oberseite (weichere Basis, schärfere Zungen)
      const segments = Math.max(44, Math.floor(boxW / 3.5));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if ('filter' in ctx) ctx.filter = `blur(${(1.9 * scale).toFixed(2)}px)`;
      ctx.shadowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.55)`;
      ctx.shadowBlur = 12 * scale;

      const outerGrad = ctx.createLinearGradient(0, arcTopY + 8 * scale, 0, arcTopY - 32 * scale);
      outerGrad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.15)`);
      outerGrad.addColorStop(0.22, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.88)`);
      outerGrad.addColorStop(0.68, 'rgba(249, 115, 22, 0.68)');
      outerGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');

      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      const outerStart = getTopRimPoint(0, 0.92);
      ctx.moveTo(outerStart.x, outerStart.y + 8 * scale);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const rim = getTopRimPoint(u, 0.92);
        const h = flameHeightAt(u, t) * 27 * scale;
        ctx.lineTo(rim.x, rim.y - h);
      }
      if (shape === 'circle') {
        for (let i = segments; i >= 0; i--) {
          const u = i / segments;
          const rim = getTopRimPoint(u, 0.92);
          ctx.lineTo(rim.x, rim.y + 8 * scale);
        }
      } else {
        ctx.lineTo(right - 4 * scale, top + 8 * scale);
      }
      ctx.closePath();
      ctx.fill();

      // Innerer Kern ohne harte Kante
      const innerGrad = ctx.createLinearGradient(0, arcTopY + 7 * scale, 0, arcTopY - 18 * scale);
      innerGrad.addColorStop(0, 'rgba(255, 251, 235, 0.08)');
      innerGrad.addColorStop(0.32, 'rgba(253, 224, 71, 0.56)');
      innerGrad.addColorStop(0.72, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.35)`);
      innerGrad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);

      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      const innerStart = getTopRimPoint(0, 0.84);
      ctx.moveTo(innerStart.x, innerStart.y + 7 * scale);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const rim = getTopRimPoint(u, 0.84);
        const h = flameHeightAt(u + 0.13, t * 1.2) * 15 * scale;
        ctx.lineTo(rim.x, rim.y - h);
      }
      if (shape === 'circle') {
        for (let i = segments; i >= 0; i--) {
          const u = i / segments;
          const rim = getTopRimPoint(u, 0.84);
          ctx.lineTo(rim.x, rim.y + 7 * scale);
        }
      } else {
        ctx.lineTo(right - 8 * scale, top + 7 * scale);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Aufsteigende Funken
      if (!prefersReducedMotion && Math.random() < (compact ? 0.45 : 0.65) && sparks.length < 30) {
        const u = 0.06 + Math.random() * 0.88;
        const rim = getTopRimPoint(u, 0.86);
        sparks.push({
          x: rim.x,
          y: rim.y - flameHeightAt(u, t) * 18 * scale,
          vx: (Math.random() - 0.5) * 18 * scale,
          vy: -(24 + Math.random() * 28) * scale,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          size: (1 + Math.random() * 1.3) * scale,
        });
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += (s.vx + Math.sin(t * 10 + i) * 7 * scale) * dt;
        s.y += s.vy * dt;
        const alpha = 1 - s.life / s.maxLife;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = alpha > 0.5 ? '#fef08a' : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
        ctx.globalAlpha = alpha * 0.9;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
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
      className={`bw-inferno-canvas ${className}`}
    />
  );
};

export default InfernoFrame;
