import React, { useEffect, useRef } from 'react';

export type FrameShape = 'rect' | 'circle';

interface SloshWaveFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
}

interface Droplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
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

export function SloshWaveFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: SloshWaveFrameProps) {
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

    const margin = compact ? 10 : 16;
    const scale = compact ? 0.58 : 0.88;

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

    const droplets: Droplet[] = [];
    const maxDroplets = compact ? 9 : 18;
    let animId = 0;
    const startTime = performance.now();
    let lastTime = startTime;

    const getWaveColor = () => {
      if (color && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#3b82f6';
    };

    const drawFrame = (now: number) => {
      const dt = prefersReducedMotion
        ? 0
        : Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const waveColor = getWaveColor();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pad = margin;
      const samples = frameShape === 'circle' ? 140 : 190;

      // Schwapp-Pendelbewegung: schwappt rhythmisch hin und her + wandert leicht
      const sloshPhase = elapsed * 2.6;
      const sloshSwing = Math.sin(sloshPhase) * 0.16;

      // 1. Hintere Wellen-Schicht (breiter, weich in Rahmenfarbe)
      ctx.save();
      ctx.strokeStyle = waveColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 6.5 * scale;

      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const p = sampleFramePoint(u, width, height, pad, borderRadius, frameShape);
        const crest =
          Math.sin(u * Math.PI * 6 - sloshPhase * 1.4) * 0.65 +
          Math.cos(u * Math.PI * 3 + sloshSwing * 6) * 0.35;
        const disp = crest * (4.5 + 2.5 * Math.sin(sloshPhase)) * scale;

        const px = p.x + p.nx * disp;
        const py = p.y + p.ny * disp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // 2. Vordere Schaum-Welle an den Wellenbergen (heller Kamm)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 0; i < samples; i++) {
        const u0 = i / samples;
        const u1 = (i + 1) / samples;
        const p0 = sampleFramePoint(u0, width, height, pad, borderRadius, frameShape);
        const p1 = sampleFramePoint(u1, width, height, pad, borderRadius, frameShape);

        const crest0 =
          Math.sin(u0 * Math.PI * 6 - sloshPhase * 1.4) * 0.65 +
          Math.cos(u0 * Math.PI * 3 + sloshSwing * 6) * 0.35;
        const crest1 =
          Math.sin(u1 * Math.PI * 6 - sloshPhase * 1.4) * 0.65 +
          Math.cos(u1 * Math.PI * 3 + sloshSwing * 6) * 0.35;

        const disp0 = crest0 * (5.2 + 2.8 * Math.sin(sloshPhase)) * scale;
        const disp1 = crest1 * (5.2 + 2.8 * Math.sin(sloshPhase)) * scale;

        // Schaum ist besonders hell dort, wo die Welle nach außen schwappt
        const foamStrength = Math.max(0, Math.min(1, (crest0 - 0.15) * 1.1));
        if (foamStrength > 0.05) {
          ctx.strokeStyle = foamStrength > 0.65 ? '#e0f2fe' : waveColor;
          ctx.globalAlpha = foamStrength * 0.75;
          ctx.lineWidth = (2.2 + foamStrength * 2.2) * scale;
          ctx.beginPath();
          ctx.moveTo(p0.x + p0.nx * disp0, p0.y + p0.ny * disp0);
          ctx.lineTo(p1.x + p1.nx * disp1, p1.y + p1.ny * disp1);
          ctx.stroke();

          // Feiner weißer Schaum-Kamm auf der Spitze
          if (
            foamStrength > 0.45 &&
            !prefersReducedMotion &&
            Math.random() < 0.08 &&
            droplets.length < maxDroplets
          ) {
            droplets.push({
              x: p0.x + p0.nx * (disp0 + 2 * scale),
              y: p0.y + p0.ny * (disp0 + 2 * scale),
              vx: (p0.nx * (6 + Math.random() * 8) + Math.sin(sloshPhase) * 4) * scale,
              vy: (p0.ny * (6 + Math.random() * 8) - (4 + Math.random() * 6)) * scale,
              size: (1.1 + Math.random() * 1.2) * scale,
              life: 0,
              maxLife: 0.32 + Math.random() * 0.25,
            });
          }
        }
      }
      ctx.restore();

      // 3. Kleine überschwappende Wasser-Spritzer / Schaumperlen
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          droplets.splice(i, 1);
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 28 * scale * dt; // leichte Schwerkraft nach dem Überschwappen

        const alpha = 1 - d.life / d.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#e0f2fe';
        ctx.globalAlpha = alpha * 0.85;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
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

export default SloshWaveFrame;
