import React, { useEffect, useRef } from 'react';

export type FrameShape = 'rect' | 'circle';

interface HeartRainFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface HeartParticle {
  x: number;
  y: number;
  vy: number;
  driftPhase: number;
  driftAmp: number;
  size: number;
  tilt: number;
  tiltSpeed: number;
  alpha: number;
  life: number;
  maxLife: number;
  isSparkle: boolean;
}

function sampleFramePoint(
  t: number,
  w: number,
  h: number,
  pad: number,
  radius: number,
  shape: FrameShape
) {
  const wrapped = ((t % 1) + 1) % 1;

  if (shape === 'circle') {
    const cx = w / 2;
    const cy = h / 2;
    const rx = Math.max(8, w / 2 - pad);
    const ry = Math.max(8, h / 2 - pad);
    const angle = wrapped * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      x: cx + cos * rx,
      y: cy + sin * ry,
      nx: cos,
      ny: sin,
    };
  }

  const left = pad;
  const top = pad;
  const right = Math.max(left + 16, w - pad);
  const bottom = Math.max(top + 16, h - pad);
  const rw = right - left;
  const rh = bottom - top;
  const r = Math.min(radius, rw / 2, rh / 2);

  const straightW = Math.max(0, rw - 2 * r);
  const straightH = Math.max(0, rh - 2 * r);
  const arcLen = (Math.PI * r) / 2;
  const totalLen = 2 * straightW + 2 * straightH + 4 * arcLen;

  if (totalLen <= 0) {
    return { x: left, y: top, nx: 0, ny: -1 };
  }

  let dist = wrapped * totalLen;

  if (dist <= straightW) {
    return { x: left + r + dist, y: top, nx: 0, ny: -1 };
  }
  dist -= straightW;

  if (dist <= arcLen && r > 0) {
    const a = -Math.PI / 2 + dist / r;
    return {
      x: right - r + Math.cos(a) * r,
      y: top + r + Math.sin(a) * r,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  }
  dist -= arcLen;

  if (dist <= straightH) {
    return { x: right, y: top + r + dist, nx: 1, ny: 0 };
  }
  dist -= straightH;

  if (dist <= arcLen && r > 0) {
    const a = dist / r;
    return {
      x: right - r + Math.cos(a) * r,
      y: bottom - r + Math.sin(a) * r,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  }
  dist -= arcLen;

  if (dist <= straightW) {
    return { x: right - r - dist, y: bottom, nx: 0, ny: 1 };
  }
  dist -= straightW;

  if (dist <= arcLen && r > 0) {
    const a = Math.PI / 2 + dist / r;
    return {
      x: left + r + Math.cos(a) * r,
      y: bottom - r + Math.sin(a) * r,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  }
  dist -= arcLen;

  if (dist <= straightH) {
    return { x: left, y: bottom - r - dist, nx: -1, ny: 0 };
  }
  dist -= straightH;

  const a = r > 0 ? Math.PI + dist / r : Math.PI;
  return {
    x: left + r + Math.cos(a) * r,
    y: top + r + Math.sin(a) * r,
    nx: Math.cos(a),
    ny: Math.sin(a),
  };
}

function drawCleanHeart(
  ctx: CanvasRenderingContext2D,
  size: number,
  fillStyle: string
) {
  const s = size;
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.15, -s * 0.95, s * 0.35, 0, s * 1.0);
  ctx.bezierCurveTo(s * 0.95, s * 0.35, s * 0.55, -s * 0.15, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

function drawFourPointSparkle(
  ctx: CanvasRenderingContext2D,
  size: number,
  fillStyle: string
) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(0, 0, size, 0);
  ctx.quadraticCurveTo(0, 0, 0, size);
  ctx.quadraticCurveTo(0, 0, -size, 0);
  ctx.quadraticCurveTo(0, 0, 0, -size);
  ctx.closePath();
  ctx.fill();
}

export function HeartRainFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: HeartRainFrameProps) {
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

    const margin = compact ? 18 : 32;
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

    const pad = margin;
    const maxParticles = compact ? 10 : 18;

    const createParticle = (initialProgress = false): HeartParticle => {
      const t = Math.random();
      const pt = sampleFramePoint(t, width, height, pad, borderRadius, frameShape);
      const isSparkle = Math.random() < 0.32;
      const maxLife = 1.6 + Math.random() * 1.4;
      const life = initialProgress ? Math.random() * maxLife : 0;

      return {
        x: pt.x + pt.nx * (4 + Math.random() * 8) * scale + (Math.random() - 0.5) * 10 * scale,
        y: pt.y + pt.ny * (4 + Math.random() * 8) * scale - 4 * scale + life * 12 * scale,
        vy: (10 + Math.random() * 13) * scale,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: (5 + Math.random() * 7) * scale,
        size: (isSparkle ? 3.5 + Math.random() * 2.5 : 5.5 + Math.random() * 3.5) * scale,
        tilt: (Math.random() - 0.5) * 0.45,
        tiltSpeed: (Math.random() - 0.5) * 1.2,
        alpha: 0.75 + Math.random() * 0.25,
        life,
        maxLife,
        isSparkle,
      };
    };

    const particles: HeartParticle[] = [];
    for (let i = 0; i < maxParticles; i++) {
      particles.push(createParticle(true));
    }

    let animId = 0;
    const startTime = performance.now();
    let lastTime = startTime;

    const getHeartColor = () => {
      if (color && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#f43f5e';
    };

    const drawFrame = (now: number) => {
      const dt = prefersReducedMotion
        ? 0
        : Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const accent = getHeartColor();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Sanft pulsierender Rahmen in der gewählten Farbe
      const pulse = 0.85 + 0.15 * Math.sin(elapsed * 3.2);
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.55 * pulse;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const p = sampleFramePoint(i / 140, width, height, pad, borderRadius, frameShape);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // 2. Sanft rieselnde Herzen & Glitzer-Funken
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.life += dt;
          p.y += p.vy * dt;
          p.tilt += p.tiltSpeed * dt;
        }

        if (!prefersReducedMotion && p.life >= p.maxLife) {
          particles[i] = createParticle(false);
          continue;
        }

        const progress = Math.min(1, p.life / p.maxLife);
        // Weiches Ein- und Ausblenden über die Lebensdauer
        const fade = Math.sin(progress * Math.PI);
        const xOffset = Math.sin(elapsed * 2.4 + p.driftPhase) * p.driftAmp;

        ctx.save();
        ctx.translate(p.x + xOffset, p.y);
        ctx.rotate(p.tilt);
        ctx.globalAlpha = Math.max(0, p.alpha * fade);

        if (p.isSparkle) {
          drawFourPointSparkle(ctx, p.size, '#fff1f2');
        } else {
          drawCleanHeart(ctx, p.size, accent);
        }
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(drawFrame);
      }
    };

    animId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(animId);
      observer.disconnect();
    };
  }, [frameShape, color, borderRadius, compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 ${className}`}
    />
  );
}

export default HeartRainFrame;
