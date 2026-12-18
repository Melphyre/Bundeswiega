import React, { useEffect, useRef } from 'react';

interface PumpkinSpookBgProps {
  color?: string;
}

export function PumpkinSpookBg({ color }: PumpkinSpookBgProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    let animId = 0;
    const startTime = performance.now();

    const getAccent = () => {
      if (color && color !== 'transparent') return color;
      const styles = getComputedStyle(parent);
      return (
        styles.getPropertyValue('--bg-color').trim() ||
        styles.getPropertyValue('--selected-color').trim() ||
        styles.getPropertyValue('--name-accent-color').trim() ||
        '#f97316'
      );
    };

    const drawPumpkin = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      lit: boolean,
      glowBoost: number,
      accent: string
    ) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Stiel
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.moveTo(-rx * 0.14, -ry * 0.85);
      ctx.quadraticCurveTo(0, -ry * 1.25, rx * 0.22, -ry * 1.15);
      ctx.lineTo(rx * 0.12, -ry * 0.82);
      ctx.closePath();
      ctx.fill();

      // Kürbis-Körper (leicht gerippt)
      const bodyGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      bodyGrad.addColorStop(0, lit ? '#fb923c' : '#9a3412');
      bodyGrad.addColorStop(0.65, lit ? accent : '#7c2d12');
      bodyGrad.addColorStop(1, '#431407');
      ctx.fillStyle = bodyGrad;

      ctx.beginPath();
      ctx.ellipse(-rx * 0.38, 0, rx * 0.55, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.ellipse(rx * 0.38, 0, rx * 0.55, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, rx * 0.62, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Augen & zackiger Mund
      if (lit) {
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 10 + glowBoost * 8;
        ctx.fillStyle = glowBoost > 0.3 ? '#ffffff' : '#fef08a';
      } else {
        ctx.fillStyle = '#1c0a00';
      }

      // Linkes Dreiecksauge
      ctx.beginPath();
      ctx.moveTo(-rx * 0.45, -ry * 0.1);
      ctx.lineTo(-rx * 0.25, -ry * 0.42);
      ctx.lineTo(-rx * 0.12, -ry * 0.08);
      ctx.closePath();
      ctx.fill();

      // Rechtes Dreiecksauge
      ctx.beginPath();
      ctx.moveTo(rx * 0.45, -ry * 0.1);
      ctx.lineTo(rx * 0.25, -ry * 0.42);
      ctx.lineTo(rx * 0.12, -ry * 0.08);
      ctx.closePath();
      ctx.fill();

      // Zickzack-Spukmund
      ctx.beginPath();
      ctx.moveTo(-rx * 0.52, ry * 0.18);
      ctx.lineTo(-rx * 0.32, ry * 0.44);
      ctx.lineTo(-rx * 0.16, ry * 0.24);
      ctx.lineTo(0, ry * 0.46);
      ctx.lineTo(rx * 0.16, ry * 0.24);
      ctx.lineTo(rx * 0.32, ry * 0.44);
      ctx.lineTo(rx * 0.52, ry * 0.18);
      ctx.lineTo(rx * 0.38, ry * 0.58);
      ctx.lineTo(0, ry * 0.64);
      ctx.lineTo(-rx * 0.38, ry * 0.58);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const draw = (now: number) => {
      if (width <= 0 || height <= 0) {
        if (!prefersReducedMotion) animId = requestAnimationFrame(draw);
        return;
      }
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const accent = getAccent();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Düsterer Nachthimmel
      const cycle = elapsed % 4.0;
      const isBlitz = !prefersReducedMotion && cycle > 3.1 && cycle < 3.45;
      const blitzAlpha = isBlitz ? Math.sin(((cycle - 3.1) / 0.35) * Math.PI) : 0;

      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#090612');
      bg.addColorStop(1, '#1a0b24');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      if (blitzAlpha > 0) {
        ctx.fillStyle = `rgba(255, 237, 213, ${blitzAlpha * 0.22})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Kürbisgesichter links und rechts neben dem Spielernamen platzieren
      const lit = prefersReducedMotion ? true : Math.floor(elapsed * 2.2) % 3 !== 0 || isBlitz;
      const ry = Math.max(6, Math.min(16, height * 0.32));
      const rx = ry * 1.18;

      drawPumpkin(rx + 6, height * 0.54, rx, ry, lit, blitzAlpha, accent);
      if (width > rx * 5) {
        drawPumpkin(width - rx - 6, height * 0.54, rx * 0.9, ry * 0.9, !lit || isBlitz, blitzAlpha, accent);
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
  }, [color]);

  return (
    <>
      <div
        className="bw-bg-layer absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0 rounded-[inherit]"
        aria-hidden="true"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
      <div
        className="bw-bg-legibility-scrim absolute inset-0 w-full h-full pointer-events-none z-[5] rounded-[inherit]"
        aria-hidden="true"
      />
    </>
  );
}

export default PumpkinSpookBg;
