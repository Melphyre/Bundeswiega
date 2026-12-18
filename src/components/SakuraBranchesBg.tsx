import React, { useEffect, useRef } from 'react';

interface SakuraBranchesBgProps {
  color?: string;
}

export function SakuraBranchesBg({ color }: SakuraBranchesBgProps) {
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

    const getTint = () => {
      if (color && color !== 'transparent') return color;
      const styles = getComputedStyle(parent);
      return (
        styles.getPropertyValue('--bg-color').trim() ||
        styles.getPropertyValue('--selected-color').trim() ||
        styles.getPropertyValue('--name-accent-color').trim() ||
        '#f472b6'
      );
    };

    const drawFlower = (x: number, y: number, r: number, rot: number, tint: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        const grad = ctx.createRadialGradient(0, -r * 0.55, 0, 0, -r * 0.55, r);
        grad.addColorStop(0, '#fff1f2');
        grad.addColorStop(0.6, '#fbcfe8');
        grad.addColorStop(1, tint);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.55, r * 0.42, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const draw = (now: number) => {
      if (width <= 0 || height <= 0) {
        if (!prefersReducedMotion) animId = requestAnimationFrame(draw);
        return;
      }
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const tint = getTint();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Sanfter abendlicher Hintergrundverlauf
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#1e1024');
      bg.addColorStop(0.55, '#2b1331');
      bg.addColorStop(1, '#180c1d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const swayL = Math.sin(elapsed * 1.4) * 2.5;
      const swayR = Math.cos(elapsed * 1.2) * 2.5;

      // Linker Kirschblütenzweig
      ctx.save();
      ctx.strokeStyle = '#5c3a21';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, Math.min(4, height * 0.06));
      ctx.beginPath();
      ctx.moveTo(-4, height * 0.2);
      ctx.quadraticCurveTo(width * 0.22, height * 0.35 + swayL, width * 0.42, height * 0.22 + swayL);
      ctx.stroke();

      ctx.lineWidth = Math.max(1, Math.min(2.6, height * 0.038));
      ctx.beginPath();
      ctx.moveTo(width * 0.16, height * 0.28 + swayL * 0.5);
      ctx.quadraticCurveTo(width * 0.26, height * 0.62 + swayL, width * 0.34, height * 0.72 + swayL);
      ctx.stroke();

      const flowerR = Math.max(3, Math.min(6, height * 0.11));
      drawFlower(width * 0.12, height * 0.24 + swayL * 0.4, flowerR * 0.9, elapsed * 0.1, tint);
      drawFlower(width * 0.26, height * 0.3 + swayL * 0.7, flowerR * 1.05, -elapsed * 0.12, tint);
      drawFlower(width * 0.4, height * 0.22 + swayL, flowerR * 0.88, elapsed * 0.08, tint);
      drawFlower(width * 0.31, height * 0.66 + swayL, flowerR * 0.82, elapsed * 0.15, tint);
      ctx.restore();

      // Rechter Kirschblütenzweig
      ctx.save();
      ctx.strokeStyle = '#5c3a21';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, Math.min(4, height * 0.06));
      ctx.beginPath();
      ctx.moveTo(width + 4, height * 0.78);
      ctx.quadraticCurveTo(width * 0.78, height * 0.62 + swayR, width * 0.58, height * 0.72 + swayR);
      ctx.stroke();

      ctx.lineWidth = Math.max(1, Math.min(2.6, height * 0.038));
      ctx.beginPath();
      ctx.moveTo(width * 0.82, height * 0.68 + swayR * 0.5);
      ctx.quadraticCurveTo(width * 0.74, height * 0.32 + swayR, width * 0.66, height * 0.24 + swayR);
      ctx.stroke();

      drawFlower(width * 0.88, height * 0.72 + swayR * 0.4, flowerR * 0.95, -elapsed * 0.1, tint);
      drawFlower(width * 0.73, height * 0.66 + swayR * 0.8, flowerR, elapsed * 0.12, tint);
      drawFlower(width * 0.6, height * 0.71 + swayR, flowerR * 0.85, -elapsed * 0.09, tint);
      drawFlower(width * 0.68, height * 0.27 + swayR, flowerR * 0.84, elapsed * 0.11, tint);
      ctx.restore();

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

export default SakuraBranchesBg;
