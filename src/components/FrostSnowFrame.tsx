import React, { useEffect, useRef } from 'react';

export type FrameShape = 'rect' | 'circle';

interface FrostSnowFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface Snowflake {
  x: number;
  y: number;
  vy: number;
  vxPhase: number;
  vxAmp: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
  isCrystal: boolean;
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

function hash01(n: number) {
  const x = Math.sin(n * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

function drawMiniCrystal(
  ctx: CanvasRenderingContext2D,
  size: number,
  strokeStyle: string
) {
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = Math.max(0.9, size * 0.16);
  ctx.lineCap = 'round';

  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI) / 3;
    const dx = Math.cos(ang) * size;
    const dy = Math.sin(ang) * size;

    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();

    // Kleine Seitenäste
    const branchLen = size * 0.35;
    const bx = dx * 0.55;
    const by = dy * 0.55;
    for (const sign of [-1, 1]) {
      const sideAng = ang + sign * (Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(
        bx + Math.cos(sideAng) * branchLen,
        by + Math.sin(sideAng) * branchLen
      );
      ctx.stroke();
    }
  }
}

export function FrostSnowFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: FrostSnowFrameProps) {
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

    const margin = compact ? 10 : 18;
    const scale = compact ? 0.58 : 0.9;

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

    const maxFlakes = compact ? 10 : 18;

    const createFlake = (initialRandomY = false): Snowflake => {
      const t = Math.random();
      const pt = sampleFramePoint(t, width, height, margin, borderRadius, frameShape);
      const isCrystal = Math.random() < 0.45;
      return {
        x: pt.x + (Math.random() - 0.5) * 8 * scale,
        y: initialRandomY
          ? pt.y + Math.random() * 14 * scale
          : pt.y + Math.max(0, pt.ny * 3 * scale),
        vy: (12 + Math.random() * 14) * scale,
        vxPhase: Math.random() * Math.PI * 2,
        vxAmp: (3.5 + Math.random() * 5) * scale,
        size: (isCrystal ? 3.0 + Math.random() * 1.8 : 1.3 + Math.random() * 1.6) * scale,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.2,
        alpha: 0.55 + Math.random() * 0.4,
        isCrystal,
      };
    };

    const flakes: Snowflake[] = [];
    for (let i = 0; i < maxFlakes; i++) {
      flakes.push(createFlake(true));
    }

    let animId = 0;
    const startTime = performance.now();
    let lastTime = startTime;

    const getFrostColor = () => {
      if (color && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#7dd3fc';
    };

    const drawFrame = (now: number) => {
      const dt = prefersReducedMotion
        ? 0
        : Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const frostColor = getFrostColor();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pad = margin;

      // 1. Feine Frost-Kante rund um den Rahmen
      ctx.save();
      ctx.strokeStyle = frostColor;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const p = sampleFramePoint(i / 140, width, height, pad, borderRadius, frameShape);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // 2. Ungleichmäßige Eiszapfen an den nach unten zeigenden Stellen (ny > 0.2)
      const icicleCount = frameShape === 'circle' ? 14 : 20;
      for (let i = 0; i < icicleCount; i++) {
        const t = (i + 0.35) / icicleCount;
        const p = sampleFramePoint(t, width, height, pad, borderRadius, frameShape);
        if (p.ny <= 0.2) continue;

        const r1 = hash01(i * 13 + 1);
        const r2 = hash01(i * 29 + 7);
        const glint = 0.78 + 0.22 * Math.sin(elapsed * 3.5 + i * 1.4);

        const len = (4.5 + r1 * 7.5) * p.ny * scale;
        const halfW = (1.3 + r2 * 1.2) * scale;

        const tipX = p.x + (r1 - 0.5) * 1.2 * scale;
        const tipY = p.y + len;

        ctx.save();
        const grad = ctx.createLinearGradient(p.x, p.y, tipX, tipY);
        grad.addColorStop(0, 'rgba(240, 249, 255, 0.92)');
        grad.addColorStop(0.55, frostColor);
        grad.addColorStop(1, 'rgba(224, 242, 254, 0.25)');

        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.85 * glint;
        ctx.beginPath();
        ctx.moveTo(p.x - halfW, p.y);
        ctx.lineTo(p.x + halfW, p.y);
        ctx.lineTo(tipX, tipY);
        ctx.closePath();
        ctx.fill();

        // Zarter Glanzstreifen am Eiszapfen
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = Math.max(0.5, 0.7 * scale);
        ctx.beginPath();
        ctx.moveTo(p.x - halfW * 0.35, p.y + 1 * scale);
        ctx.lineTo(tipX - 0.2 * scale, tipY - 2 * scale);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Kontinuierlich rieselnde & sanft pendelnde Schneeflocken
      const fadeRange = compact ? 10 : 16;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!prefersReducedMotion) {
          f.y += f.vy * dt;
          f.rotation += f.rotSpeed * dt;
        }

        const driftX = Math.sin(elapsed * 2.2 + f.vxPhase) * f.vxAmp;
        const drawX = f.x + driftX;
        const drawY = f.y;

        // Sanftes Ausblenden nach unten hin
        const fadeOut = Math.max(0, 1 - Math.max(0, drawY - (height - pad - 4)) / fadeRange);

        if (!prefersReducedMotion && (fadeOut <= 0.02 || drawY > height - 4)) {
          flakes[i] = createFlake(false);
          continue;
        }

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(f.rotation);
        ctx.globalAlpha = f.alpha * fadeOut;

        if (f.isCrystal) {
          drawMiniCrystal(ctx, f.size, '#e0f2fe');
        } else {
          ctx.fillStyle = '#f0f9ff';
          ctx.beginPath();
          ctx.arc(0, 0, f.size, 0, Math.PI * 2);
          ctx.fill();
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

export default FrostSnowFrame;
