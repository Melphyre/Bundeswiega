import React, { useEffect, useRef } from 'react';

export type FrameShape = 'rect' | 'circle';

interface ElectricBoltFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
  compact?: boolean;
  className?: string;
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

// Deterministischer Pseudo-Zufall für knackige Blitz-Zacken ohne Wackel-Brei
function hashNoise(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function ElectricBoltFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: ElectricBoltFrameProps) {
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

    const margin = compact ? 14 : 26;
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

    const getAccentColor = () => {
      if (color && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#38bdf8';
    };

    const drawFrame = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const accent = getAccentColor();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pad = margin;
      // Blitz-Zacken erneuern sich ca. 14x pro Sekunde für echtes elektrisches Knistern
      const boltTick = prefersReducedMotion ? 1 : Math.floor(elapsed * 14);
      // Wandernde Hauptentladung läuft um den Rahmen
      const headT = (elapsed * 0.24) % 1;
      const span = 0.34;
      const segments = 34;

      // 1. Feine Grundlinie des Rahmens (dezent)
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const p = sampleFramePoint(i / 120, width, height, pad, borderRadius, frameShape);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // 2. Haupt-Blitzbogen mit scharfen Zacken & Seiten-Abzweigungen
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const pts: { x: number; y: number; nx: number; ny: number; fade: number }[] = [];

      for (let i = 0; i <= segments; i++) {
        const frac = i / segments; // 0 = Kopf, 1 = Schweif-Ende
        const t = headT - frac * span;
        const base = sampleFramePoint(t, width, height, pad, borderRadius, frameShape);

        const fade = Math.sin(Math.min(1, frac * 1.15) * Math.PI) * (1 - frac * 0.72);
        const rnd = (hashNoise(boltTick * 97 + i * 13) - 0.5) * 2;
        const jagAmp = (i === 0 || i === segments ? 0.5 : 8.5) * Math.max(0.25, fade) * scale;

        pts.push({
          x: base.x + base.nx * rnd * jagAmp,
          y: base.y + base.ny * rnd * jagAmp,
          nx: base.nx,
          ny: base.ny,
          fade,
        });
      }

      // Äußerer farbiger Glow-Bogen
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        ctx.strokeStyle = accent;
        ctx.globalAlpha = Math.max(0.08, a.fade * 0.65);
        ctx.lineWidth = 4.2 * scale;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Innerer gleißend heller Blitzkern (Weiß/Hellgelb)
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        ctx.strokeStyle = i < 4 ? '#ffffff' : '#fef08a';
        ctx.globalAlpha = Math.max(0.12, a.fade * 0.95);
        ctx.lineWidth = (i < 4 ? 2.2 : 1.5) * scale;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Kleine Seiten-Verzweigungen (Branches) an ausgewählten Knicken
      for (let i = 3; i < pts.length - 4; i += 5) {
        const branchRoll = hashNoise(boltTick * 31 + i * 19);
        if (branchRoll > 0.45) {
          const p0 = pts[i];
          const dirSign = branchRoll > 0.72 ? 1 : -1;
          const midX =
            p0.x + (p0.nx * dirSign * 7 + (hashNoise(boltTick + i) - 0.5) * 5) * scale;
          const midY = p0.y + (p0.ny * dirSign * 7 - 2) * scale;
          const endX =
            midX + (p0.nx * dirSign * 6 + (hashNoise(boltTick + i + 7) - 0.5) * 7) * scale;
          const endY = midY + (p0.ny * dirSign * 6 - 4) * scale;

          ctx.strokeStyle = accent;
          ctx.globalAlpha = p0.fade * 0.55;
          ctx.lineWidth = 1.4 * scale;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(midX, midY);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = p0.fade * 0.75;
          ctx.lineWidth = 0.8 * scale;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(midX, midY);
          ctx.stroke();
        }
      }

      // Heller Entladungs-Funken an der Blitzspitze
      const tip = pts[0];
      const sparkR = (7 + 3 * Math.sin(elapsed * 38)) * scale;
      const grad = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, sparkR);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.35, accent);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, sparkR, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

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

export default ElectricBoltFrame;
