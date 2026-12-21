import React, { useEffect, useRef } from 'react';
import { resolveOceanWaveProfile } from './stormWaves';
import { resolveWeatherSkyMood } from './weatherMood';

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
  isRaining?: boolean;
  hasThunder?: boolean;
}

export const OceanEdgeBackdrop: React.FC<OceanEdgeBackdropProps> = ({
  visible,
  animateWaves = true,
  rainBlend = 0,
  isRaining,
  hasThunder = false,
}) => {
  const effectiveRainTarget =
    typeof isRaining === 'boolean'
      ? isRaining
        ? Math.max(rainBlend, 1)
        : rainBlend
      : Math.max(0, Math.min(1, rainBlend));
  const effectiveThunderTarget = effectiveRainTarget > 0.05 && hasThunder ? 1 : 0;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const texRef = useRef<CachedOceanTextures>(
    cachedOceanValue ?? { ocean: null, crest: null }
  );
  const rainTargetRef = useRef<number>(Math.max(0, Math.min(1, effectiveRainTarget)));
  const rainCurrentRef = useRef<number>(Math.max(0, Math.min(1, effectiveRainTarget)));
  const thunderTargetRef = useRef<number>(effectiveThunderTarget);
  const thunderCurrentRef = useRef<number>(effectiveThunderTarget);
  const drawOnceRef = useRef<(() => void) | null>(null);

  rainTargetRef.current = Math.max(0, Math.min(1, effectiveRainTarget));
  thunderTargetRef.current = effectiveThunderTarget;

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
  }, [rainBlend, isRaining, hasThunder, visible, animateWaves]);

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

      const deltaSec = Math.max(0, Math.min(0.05, (nowTs - lastTs) / 1000));
      lastTs = nowTs;

      const reducedMotion = Boolean(motionQuery?.matches);
      const shouldAnimate = animateWaves && !reducedMotion;

      // Weiche Übergänge zwischen Trocken -> Regen -> Gewitter über deltaSeconds
      const smoothFactor = Math.min(1, deltaSec * 2.4);
      if (reducedMotion) {
        rainCurrentRef.current = rainTargetRef.current;
        thunderCurrentRef.current = thunderTargetRef.current;
      } else {
        const rDiff = rainTargetRef.current - rainCurrentRef.current;
        rainCurrentRef.current =
          Math.abs(rDiff) < 0.002
            ? rainTargetRef.current
            : rainCurrentRef.current + rDiff * smoothFactor;

        const tDiff = thunderTargetRef.current - thunderCurrentRef.current;
        thunderCurrentRef.current =
          Math.abs(tDiff) < 0.002
            ? thunderTargetRef.current
            : thunderCurrentRef.current + tDiff * smoothFactor;
      }

      const rb = rainCurrentRef.current;
      const tb = thunderCurrentRef.current;

      const waveProfile = resolveOceanWaveProfile({
        isRaining: rb > 0.05,
        hasThunder: tb > 0.02,
        rainBlend: rb,
        thunderBlend: tb,
      });
      const mood = resolveWeatherSkyMood({
        isNight: false,
        isRaining: rb > 0.05,
        hasThunder: tb > 0.15,
      });
      const dim = mood.oceanDimMultiplier;

      if (shouldAnimate) {
        waveTime += deltaSec * waveProfile.speedMultiplier;
      }

      const parent = canvas.parentElement;
      const w = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
      const vh = window.innerHeight;
      // Wellen-Container wächst moderat bei Regen/Sturm, bleibt aber strikt unterhalb der Button-Mitte
      const baseEdgeH = Math.max(58, Math.min(115, vh * 0.105));
      const extraStormH = Math.min(vh * 0.09, rb * 22 + tb * 38);
      const edgeH = Math.round(Math.min(vh * 0.21, baseEdgeH + extraStormH));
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

      const waveAmpBase = shouldAnimate ? 3.8 : 2.1;
      const waveAmp = waveAmpBase * waveProfile.amplitudeMultiplier;
      const chop = waveProfile.chopMultiplier;
      const crestBaseY = Math.max(
        waveAmp + 10,
        edgeH * (0.34 - rb * 0.04 - tb * 0.03)
      );
      const step = Math.max(12, Math.round(w / 64));

      const computeWaveY = (
        clampedX: number,
        yOffset: number,
        phaseOffset: number,
        ampScale = 1,
        freqScale = 1
      ) => {
        const s1 = Math.sin(clampedX * 0.011 * freqScale * (0.85 + chop * 0.25) + waveTime * 1.45 + phaseOffset);
        const s2 = Math.cos(clampedX * 0.024 * freqScale * chop - waveTime * 1.05 + phaseOffset * 0.7);
        const steep = tb > 0.05 ? Math.sign(s1) * Math.pow(Math.abs(s1), 1.35) : s1;
        const rawY =
          crestBaseY +
          yOffset +
          (steep * 0.68 + s2 * 0.36) * waveAmp * ampScale;
        return Math.max(6, Math.min(edgeH - 4, rawY));
      };

      const buildWavePath = (
        yOffset: number,
        phaseOffset: number,
        ampScale = 1,
        freqScale = 1
      ) => {
        ctx.beginPath();
        ctx.moveTo(0, edgeH);
        for (let x = 0; x <= w + step; x += step) {
          const clampedX = Math.min(w, x);
          ctx.lineTo(clampedX, computeWaveY(clampedX, yOffset, phaseOffset, ampScale, freqScale));
        }
        ctx.lineTo(w, edgeH);
        ctx.closePath();
      };

      // Hintere dunkle Sturmwelle (nur spürbar bei Regen/Gewitter)
      if (rb > 0.08 || tb > 0.05) {
        const backAlpha = Math.min(0.85, rb * 0.38 + tb * 0.42);
        ctx.save();
        buildWavePath(-8 - tb * 12, 1.9, 1.16, 0.92);
        const backGrad = ctx.createLinearGradient(0, 0, 0, edgeH);
        const br = Math.round(14 * dim);
        const bg = Math.round(42 * dim);
        const bb = Math.round(68 * dim);
        backGrad.addColorStop(0, `rgba(${br + 14}, ${bg + 20}, ${bb + 28}, ${(backAlpha * 0.65).toFixed(3)})`);
        backGrad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, ${backAlpha.toFixed(3)})`);
        ctx.fillStyle = backGrad;
        ctx.fill();

        // Sekundäre Wellenkamm-Kontur
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const clampedX = Math.min(w, x);
          const wy = computeWaveY(clampedX, -8 - tb * 12, 1.9, 1.16, 0.92);
          if (x === 0) ctx.moveTo(clampedX, wy);
          else ctx.lineTo(clampedX, wy);
        }
        ctx.strokeStyle = `rgba(186, 206, 224, ${(waveProfile.foamAlpha * 0.48).toFixed(3)})`;
        ctx.lineWidth = 1.4 + tb * 0.8;
        ctx.stroke();
        ctx.restore();
      }

      // Haupt-Wellenkörper (bei Regen/Gewitter spürbar dunkler & schiefergrauer)
      ctx.save();
      buildWavePath(0, 0, 1, 1);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, Math.max(0, crestBaseY * 0.35), 0, edgeH);
      const topR = Math.round((26 * (1 - rb * 0.35) + 16 * rb * 0.35) * (0.45 + 0.55 * dim));
      const topG = Math.round((130 * (1 - rb * 0.52) + 46 * rb * 0.52) * (0.42 + 0.58 * dim));
      const topB = Math.round((178 * (1 - rb * 0.46) + 64 * rb * 0.46) * (0.45 + 0.55 * dim));
      const botR = Math.round((11 * (1 - rb * 0.25) + 8 * rb * 0.25) * (0.45 + 0.55 * dim));
      const botG = Math.round((74 * (1 - rb * 0.52) + 20 * rb * 0.52) * (0.42 + 0.58 * dim));
      const botB = Math.round((118 * (1 - rb * 0.46) + 34 * rb * 0.46) * (0.45 + 0.55 * dim));
      grad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.32)`);
      grad.addColorStop(0.28, `rgba(${topR}, ${topG}, ${topB}, ${Math.max(0.56, 0.82 - rb * 0.14).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, 0.98)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, edgeH);

      // Textur-Parallaxe (ocean_textur.jpeg) gedimmt über oceanDimMultiplier
      const { ocean, crest } = texRef.current;
      if (ocean && ocean.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.18, 0.8 * dim);
        if ('filter' in ctx) {
          const sat = Math.max(0.18, 1 - rb * 0.55 - tb * 0.25);
          const bri = Math.max(0.32, dim * (1 - rb * 0.12));
          ctx.filter = `saturate(${sat.toFixed(3)}) brightness(${bri.toFixed(3)}) contrast(${(1 + tb * 0.22).toFixed(3)})`;
        }
        const tileW = Math.max(w, edgeH * (ocean.naturalWidth / Math.max(1, ocean.naturalHeight)) * 1.4);
        const drift = shouldAnimate ? (waveTime * 22) % tileW : 0;
        const drawY = Math.max(0, crestBaseY - waveAmp * 0.65);
        const drawH = edgeH - drawY + 4;
        for (let x = -drift; x < w + tileW; x += tileW) {
          ctx.drawImage(ocean, x, drawY, tileW, drawH);
        }
        ctx.restore();
      }

      // Gegenläufige Gischt-Textur (wave_texture.jpeg)
      if (crest && crest.naturalWidth > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.min(0.45, Math.max(0.06, waveProfile.foamAlpha * 0.52 * (0.55 + 0.45 * dim)));
        const tileW = Math.max(w * 0.9, edgeH * (crest.naturalWidth / Math.max(1, crest.naturalHeight)) * 1.8);
        const driftBack = shouldAnimate ? (waveTime * 34) % tileW : 0;
        for (let x = -tileW + driftBack; x < w + tileW; x += tileW) {
          ctx.drawImage(crest, x, Math.max(0, crestBaseY - 12), tileW, edgeH * 0.48);
        }
        ctx.restore();
      }

      // Feiner Gischt-Saum oben (dunklere, stürmische Gischt bei Regen/Gewitter)
      const foamR = Math.round(235 - rb * 38 - tb * 24);
      const foamG = Math.round(248 - rb * 36 - tb * 22);
      const foamB = Math.round(255 - rb * 26 - tb * 18);
      const foam = ctx.createLinearGradient(0, Math.max(0, crestBaseY - waveAmp - 6), 0, edgeH * 0.52);
      foam.addColorStop(0, `rgba(${foamR}, ${foamG}, ${foamB}, 0)`);
      foam.addColorStop(0.32, `rgba(${foamR}, ${foamG}, ${foamB}, ${(waveProfile.foamAlpha * 0.65).toFixed(3)})`);
      foam.addColorStop(1, `rgba(${foamR}, ${foamG}, ${foamB}, 0)`);
      ctx.fillStyle = foam;
      ctx.fillRect(0, Math.max(0, crestBaseY - waveAmp - 6), w, edgeH * 0.46);

      ctx.restore();

      // Haupt-Wellenkamm-Linie
      ctx.save();
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const clampedX = Math.min(w, x);
        const wy = computeWaveY(clampedX, 0, 0, 1, 1);
        if (x === 0) ctx.moveTo(clampedX, wy);
        else ctx.lineTo(clampedX, wy);
      }
      const lineR = Math.round(235 - rb * 35 - tb * 20);
      const lineG = Math.round(248 - rb * 32 - tb * 18);
      const lineB = Math.round(255 - rb * 22 - tb * 14);
      ctx.strokeStyle = `rgba(${lineR}, ${lineG}, ${lineB}, ${Math.min(0.8, waveProfile.foamAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.6 + rb * 0.8 + tb * 1.1;
      ctx.stroke();
      ctx.restore();

      // Zusätzliche vordere Sturmwelle bei kräftigem Regen/Gewitter
      if (tb > 0.12) {
        ctx.save();
        buildWavePath(edgeH * 0.26, 3.7, 0.72, 1.32);
        const fgGrad = ctx.createLinearGradient(0, edgeH * 0.4, 0, edgeH);
        fgGrad.addColorStop(0, `rgba(18, 30, 44, ${(tb * 0.48).toFixed(3)})`);
        fgGrad.addColorStop(1, `rgba(8, 16, 26, ${(tb * 0.72).toFixed(3)})`);
        ctx.fillStyle = fgGrad;
        ctx.fill();
        ctx.restore();
      }

      const needsStep =
        !reducedMotion &&
        (Math.abs(rainTargetRef.current - rainCurrentRef.current) > 0.002 ||
          Math.abs(thunderTargetRef.current - thunderCurrentRef.current) > 0.002);
      if (shouldAnimate || needsStep) {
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
      if (isDisposed || rafId) return;
      drawFrame(performance.now());
      const reducedMotion = Boolean(motionQuery?.matches);
      const needsStep =
        !reducedMotion &&
        (Math.abs(rainTargetRef.current - rainCurrentRef.current) > 0.002 ||
          Math.abs(thunderTargetRef.current - thunderCurrentRef.current) > 0.002);
      if ((animateWaves && !reducedMotion) || needsStep) {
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
