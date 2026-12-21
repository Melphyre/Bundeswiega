import React, { useEffect, useRef } from 'react';

const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

const OCEAN_TEXTURE_URL =
  viteEnv?.VITE_OCEAN_TEXTURE_URL?.trim() ||
  viteEnv?.VITE_SURF_OCEAN_TEXTURE_URL?.trim() ||
  `${DEFAULT_BLOB_BASE}/Texturen/ocean_textur.jpeg`;

const WAVE_CREST_URL =
  viteEnv?.VITE_SURF_WAVE_TEXTURE_URL?.trim() ||
  `${DEFAULT_BLOB_BASE}/Texturen/wave_texture.jpeg`;

interface CachedOceanTextures {
  ocean: HTMLImageElement | null;
  crest: HTMLImageElement | null;
}

let cachedOceanPromise: Promise<CachedOceanTextures> | null = null;
let cachedOceanValue: CachedOceanTextures | null = null;

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function loadOceanTextures(): Promise<CachedOceanTextures> {
  if (!cachedOceanPromise) {
    cachedOceanPromise = Promise.all([
      loadImage(OCEAN_TEXTURE_URL),
      loadImage(WAVE_CREST_URL),
    ]).then(([ocean, crest]) => {
      cachedOceanValue = { ocean, crest };
      return cachedOceanValue;
    });
  }
  return cachedOceanPromise;
}

export interface OceanEdgeBackdropProps {
  visible: boolean;
  animateWaves?: boolean;
  rainBlend?: number; // 0..1
}

export const OceanEdgeBackdrop: React.FC<OceanEdgeBackdropProps> = ({
  visible,
  animateWaves = true,
  rainBlend = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const texRef = useRef<CachedOceanTextures>(
    cachedOceanValue ?? { ocean: null, crest: null }
  );
  const rainTargetRef = useRef<number>(Math.max(0, Math.min(1, rainBlend)));
  const rainCurrentRef = useRef<number>(Math.max(0, Math.min(1, rainBlend)));
  const drawOnceRef = useRef<(() => void) | null>(null);

  rainTargetRef.current = Math.max(0, Math.min(1, rainBlend));

  useEffect(() => {
    if (cachedOceanValue) {
      texRef.current = cachedOceanValue;
      drawOnceRef.current?.();
      return;
    }

    let cancelled = false;
    loadOceanTextures().then((loaded) => {
      if (cancelled) return;
      texRef.current = loaded;
      drawOnceRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    drawOnceRef.current?.();
  }, [rainBlend, visible, animateWaves]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let rafId = 0;
    let isDisposed = false;
    let lastTs = performance.now();
    let waveTime = 0;

    const drawFrame = (nowTs: number) => {
      if (isDisposed) return;

      const dt = Math.min(2.5, Math.max(0.25, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;

      const reducedMotion = Boolean(motionQuery?.matches);
      const shouldAnimate = animateWaves && !reducedMotion;
      if (shouldAnimate) {
        waveTime += dt * 0.016667;
      }

      // Weiche Interpolation der Regen-Abdunklung (bei reducedMotion sofort)
      const targetRain = rainTargetRef.current;
      if (reducedMotion) {
        rainCurrentRef.current = targetRain;
      } else {
        const diff = targetRain - rainCurrentRef.current;
        if (Math.abs(diff) < 0.002) {
          rainCurrentRef.current = targetRain;
        } else {
          rainCurrentRef.current += diff * Math.min(1, 0.045 * dt);
        }
      }
      const rb = rainCurrentRef.current;

      const parent = canvas.parentElement;
      const w = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
      const edgeH = Math.max(54, Math.min(115, Math.round(window.innerHeight * 0.1)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(edgeH * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
        canvas.style.height = `${edgeH}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, edgeH);

      // Sanfte Wellenkontur entlang der oberen Wasserkante
      const crestBaseY = edgeH * 0.22;
      const waveAmp = shouldAnimate ? 3.5 : 1.5;
      const buildWavePath = (yOffset: number, phaseOffset: number, ampScale = 1) => {
        ctx.beginPath();
        const step = Math.max(16, Math.round(w / 48));
        ctx.moveTo(0, edgeH);
        for (let x = 0; x <= w + step; x += step) {
          const clampedX = Math.min(w, x);
          const wy =
            crestBaseY +
            yOffset +
            Math.sin(clampedX * 0.012 + waveTime * 1.35 + phaseOffset) * waveAmp * ampScale +
            Math.cos(clampedX * 0.025 - waveTime * 0.85 + phaseOffset * 0.7) * (waveAmp * 0.48 * ampScale);
          ctx.lineTo(clampedX, wy);
        }
        ctx.lineTo(w, edgeH);
        ctx.closePath();
      };

      // Basis-Verlauf (bei Regen gedämpfter & graublauer)
      ctx.save();
      buildWavePath(0, 0, 1);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, crestBaseY * 0.4, 0, edgeH);
      const topR = Math.round(26 * (1 - rb * 0.35) + 18 * rb * 0.35);
      const topG = Math.round(130 * (1 - rb * 0.48) + 52 * rb * 0.48);
      const topB = Math.round(178 * (1 - rb * 0.42) + 74 * rb * 0.42);
      const botR = Math.round(11 * (1 - rb * 0.2) + 12 * rb * 0.2);
      const botG = Math.round(74 * (1 - rb * 0.48) + 28 * rb * 0.48);
      const botB = Math.round(118 * (1 - rb * 0.42) + 46 * rb * 0.42);
      grad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.25)`);
      grad.addColorStop(0.28, `rgba(${topR}, ${topG}, ${topB}, ${Math.max(0.45, 0.76 - rb * 0.2).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, 0.96)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, edgeH);

      // Textur-Parallaxe (ocean_textur.jpeg)
      const { ocean, crest } = texRef.current;
      if (ocean && ocean.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.18, 0.78 * (1 - rb * 0.65));
        if ('filter' in ctx) {
          ctx.filter = `saturate(${(1 - rb * 0.65).toFixed(3)}) brightness(${(1 - rb * 0.45).toFixed(3)})`;
        }
        const tileW = Math.max(w, edgeH * (ocean.naturalWidth / Math.max(1, ocean.naturalHeight)) * 1.4);
        const drift = shouldAnimate ? (waveTime * 18) % tileW : 0;
        const drawY = edgeH * 0.14;
        const drawH = edgeH * 0.9;
        for (let x = -drift; x < w + tileW; x += tileW) {
          ctx.drawImage(ocean, x, drawY, tileW, drawH);
        }
        ctx.restore();
      }

      // Feine, gegengläufige Gischt-Textur (wave_texture.jpeg)
      if (crest && crest.naturalWidth > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.max(0.05, 0.24 * (1 - rb * 0.72));
        const tileW = Math.max(w * 0.9, edgeH * (crest.naturalWidth / Math.max(1, crest.naturalHeight)) * 1.8);
        const driftBack = shouldAnimate ? (waveTime * 28) % tileW : 0;
        for (let x = -tileW + driftBack; x < w + tileW; x += tileW) {
          ctx.drawImage(crest, x, crestBaseY - 4, tileW, edgeH * 0.42);
        }
        ctx.restore();
      }

      // Feiner Gischt-Saum oben (weiche Lichtkante)
      const foam = ctx.createLinearGradient(0, crestBaseY - 6, 0, edgeH * 0.42);
      foam.addColorStop(0, 'rgba(255, 255, 255, 0)');
      foam.addColorStop(0.32, `rgba(235, 248, 255, ${(0.34 * (1 - rb * 0.7)).toFixed(3)})`);
      foam.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = foam;
      ctx.fillRect(0, crestBaseY - 6, w, edgeH * 0.36);

      ctx.restore();

      // Weiche weiße Wellenlinie als dezenter Abschluss oben
      ctx.save();
      ctx.beginPath();
      const step = Math.max(16, Math.round(w / 48));
      for (let x = 0; x <= w + step; x += step) {
        const clampedX = Math.min(w, x);
        const wy =
          crestBaseY +
          Math.sin(clampedX * 0.012 + waveTime * 1.35) * waveAmp +
          Math.cos(clampedX * 0.025 - waveTime * 0.85) * (waveAmp * 0.48);
        if (x === 0) ctx.moveTo(clampedX, wy);
        else ctx.lineTo(clampedX, wy);
      }
      ctx.strokeStyle = `rgba(235, 248, 255, ${(0.32 * (1 - rb * 0.72)).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      const needsRainStep = !reducedMotion && Math.abs(rainTargetRef.current - rainCurrentRef.current) > 0.002;
      if (shouldAnimate || needsRainStep) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const scheduleFrame = () => {
      if (isDisposed || rafId) return;
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    drawOnceRef.current = () => {
      if (isDisposed) return;
      if (rafId) return;
      drawFrame(performance.now());
      const reducedMotion = Boolean(motionQuery?.matches);
      if ((animateWaves && !reducedMotion) || (!reducedMotion && Math.abs(rainTargetRef.current - rainCurrentRef.current) > 0.002)) {
        scheduleFrame();
      }
    };

    const handleResize = () => drawOnceRef.current?.();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(handleResize)
        : null;
    if (canvas.parentElement) {
      resizeObserver?.observe(canvas.parentElement);
    }
    window.addEventListener('resize', handleResize, { passive: true });
    motionQuery?.addEventListener?.('change', handleResize);

    drawFrame(performance.now());
    const reducedMotion = Boolean(motionQuery?.matches);
    if (animateWaves && !reducedMotion) {
      scheduleFrame();
    }

    return () => {
      isDisposed = true;
      drawOnceRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      motionQuery?.removeEventListener?.('change', handleResize);
    };
  }, [visible, animateWaves]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-0 w-full select-none transition-opacity duration-700 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
};
