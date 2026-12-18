import React, { useEffect, useRef } from 'react';

export type FrameShape = 'rect' | 'circle';

interface WanderingFlameFrameProps {
  shape?: FrameShape;
  /** Hauptfarbe (z. B. aus --frame-color oder Swatch); Standard ist Feuer-Orange */
  color?: string;
  /** Radius in px für Rechtecke (bei 'circle' wird automatisch ein Kreis genutzt) */
  borderRadius?: number;
  /** Kompakte Skalierung für kleine Avatare in Listen/Tabellen */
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

/**
 * Liefert einen Punkt (x, y) sowie die äußere Normale (nx, ny)
 * entlang eines abgerundeten Rechtecks oder Kreises für t in [0, 1).
 */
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

  // Abgerundetes Rechteck im Uhrzeigersinn (startet oben links nach dem Radius)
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

  // 1. Obere Kante (links -> rechts)
  if (dist <= straightW) {
    return { x: left + r + dist, y: top, nx: 0, ny: -1 };
  }
  dist -= straightW;

  // 2. Ecke oben rechts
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

  // 3. Rechte Kante (oben -> unten)
  if (dist <= straightH) {
    return { x: right, y: top + r + dist, nx: 1, ny: 0 };
  }
  dist -= straightH;

  // 4. Ecke unten rechts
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

  // 5. Untere Kante (rechts -> links)
  if (dist <= straightW) {
    return { x: right - r - dist, y: bottom, nx: 0, ny: 1 };
  }
  dist -= straightW;

  // 6. Ecke unten links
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

  // 7. Linke Kante (unten -> oben)
  if (dist <= straightH) {
    return { x: left, y: bottom - r - dist, nx: -1, ny: 0 };
  }
  dist -= straightH;

  // 8. Ecke oben links
  const a = r > 0 ? Math.PI + dist / r : Math.PI;
  return {
    x: left + r + Math.cos(a) * r,
    y: top + r + Math.sin(a) * r,
    nx: Math.cos(a),
    ny: Math.sin(a),
  };
}

export function WanderingFlameFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: WanderingFlameFrameProps) {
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

    const margin = compact ? 16 : 28;
    const scale = compact ? 0.62 : 1;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Platz rundum für Flammenzungen, Rauch & Funken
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

    const sparks: Spark[] = [];
    let animId = 0;
    const startTime = performance.now();
    let lastNow = startTime;

    const getAccentColor = () => {
      if (color && color !== 'transparent') return color;
      const cssVar = getComputedStyle(parent).getPropertyValue('--frame-color').trim();
      return cssVar || '#f97316';
    };

    const drawFrame = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const primaryColor = getAccentColor();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pad = margin;
      const samples = frameShape === 'circle' ? 140 : 200;
      // Wandernde Flammen-Spitze läuft einmal in ~5.5 Sekunden um den Rahmen
      const headT = (elapsed * 0.18) % 1;

      // 1. Glimmende Grund-Glut entlang des gesamten Rahmens
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < samples; i++) {
        const t0 = i / samples;
        const t1 = (i + 1) / samples;
        const p0 = sampleFramePoint(t0, width, height, pad, borderRadius, frameShape);
        const p1 = sampleFramePoint(t1, width, height, pad, borderRadius, frameShape);

        const flicker =
          0.7 + 0.3 * Math.sin(elapsed * 9 + i * 0.45) * Math.cos(elapsed * 5.3 - i * 0.2);

        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = 0.28 * flicker;
        ctx.lineWidth = 3 * scale;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Lodernde Flammenzungen (ausgewogene Leuchtkraft, kein weißer Balken, kein blasser Rauch)
      const tailSpan = 0.40;
      const flameSteps = 60;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let s = 0; s <= flameSteps; s++) {
        const frac = s / flameSteps; // 0 = Kopf, 1 = Schweif-Ende
        const t = headT - frac * tailSpan;
        const pt = sampleFramePoint(t, width, height, pad, borderRadius, frameShape);
        const ptBack = sampleFramePoint(t - 0.01, width, height, pad, borderRadius, frameShape);
        const angle = Math.atan2(ptBack.y - pt.y, ptBack.x - pt.x);

        // Unregelmäßiges Züngeln für erkennbare einzelne Spitzen
        const n1 = Math.sin(elapsed * 15 - frac * 22 + s * 0.65);
        const n2 = Math.cos(elapsed * 10.5 + frac * 13 - s * 0.4);
        const flick = 0.4 + 0.6 * ((n1 + n2 + 2) / 4);
        const envelope = Math.pow(1 - frac, 0.7);

        // Abstand von der Kante (direkt an der Linie ansetzend, leicht nach außen züngelnd)
        const offsetOut = (1 + 10 * envelope) * flick;
        const cx = pt.x + pt.nx * offsetOut + n1 * 1.4;
        const cy = pt.y + pt.ny * offsetOut - Math.abs(n2) * 2.2;

        // Schmale, spitz zulaufende Flammen-Ellipse
        const len = (8 + 15 * envelope) * flick;
        const thick = (1.8 + 4.2 * envelope) * flick;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle + n1 * 0.22);

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
        if (frac < 0.16) {
          // Nur direkt hinter dem Kopf kurz Gelb/Weiß-Gold
          grad.addColorStop(0, 'rgba(255, 251, 200, 0.48)');
          grad.addColorStop(0.42, 'rgba(251, 146, 60, 0.32)');
          grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        } else if (frac < 0.58) {
          // Hauptkörper: sattes Orange / --frame-color
          grad.addColorStop(0, 'rgba(249, 115, 22, 0.40)');
          grad.addColorStop(0.48, primaryColor);
          grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        } else {
          // Schweif-Ende: glühendes Tiefrot
          grad.addColorStop(0, 'rgba(220, 38, 38, 0.32)');
          grad.addColorStop(0.55, 'rgba(153, 27, 27, 0.18)');
          grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
        }

        ctx.fillStyle = grad;
        ctx.globalAlpha = Math.max(0, (1 - frac * 0.9) * 0.52);
        ctx.beginPath();
        ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Heißer Flammenkopf (kompakt & leuchtend)
      const headPt = sampleFramePoint(headT, width, height, pad, borderRadius, frameShape);
      const pulse = 1 + 0.14 * Math.sin(elapsed * 22);
      const coreGrad = ctx.createRadialGradient(
        headPt.x,
        headPt.y,
        0,
        headPt.x,
        headPt.y,
        13 * pulse
      );
      coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      coreGrad.addColorStop(0.28, 'rgba(253, 224, 71, 0.72)');
      coreGrad.addColorStop(0.58, 'rgba(249, 115, 22, 0.42)');
      coreGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');

      ctx.fillStyle = coreGrad;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 13 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 4. Kleine wegfliegende Glut-Funken erzeugen & animieren
      if (!prefersReducedMotion && Math.random() < (compact ? 0.45 : 0.65)) {
        const sparkT = headT - Math.random() * 0.18;
        const sp = sampleFramePoint(sparkT, width, height, pad, borderRadius, frameShape);
        sparks.push({
          x: sp.x + (Math.random() - 0.5) * 6 * scale,
          y: sp.y + (Math.random() - 0.5) * 6 * scale,
          vx: (sp.nx * (12 + Math.random() * 24) + (Math.random() - 0.5) * 18) * scale,
          vy: (sp.ny * (12 + Math.random() * 24) - (8 + Math.random() * 18)) * scale,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          size: (1.2 + Math.random() * 1.6) * scale,
        });
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const k = sparks[i];
        k.life += dt;
        if (k.life >= k.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.vy -= 18 * scale * dt;

        const alpha = 1 - k.life / k.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = alpha > 0.55 ? '#fef08a' : primaryColor;
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = Math.max(0.8, k.size * 0.65);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(k.x, k.y);
        // Kurzer Schweif in Gegenrichtung der Bewegung
        ctx.lineTo(k.x - k.vx * 0.04, k.y - k.vy * 0.04);
        ctx.stroke();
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
};

export default WanderingFlameFrame;
