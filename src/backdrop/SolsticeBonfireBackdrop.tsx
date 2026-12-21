import React, { useEffect, useRef } from 'react';
import { getBonfireAnchorX, getSnowSurfaceY } from './snowContour';
import { drawBonfireGroundGlow } from './bonfireGroundGlow';

const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

const FIRE_TEXTURE_URLS = [
  viteEnv?.VITE_FIRE_TEXTURE_URL?.trim() || `${DEFAULT_BLOB_BASE}/Texturen/Feuer_Textur.jpeg`,
  viteEnv?.VITE_FLAMES_TEXTURE_URL?.trim() || `${DEFAULT_BLOB_BASE}/Texturen/Flammen_Textur.jpeg`,
];

const BARK_TEXTURE_URLS = [
  viteEnv?.VITE_BARK_TEXTURE_URL?.trim() ||
    viteEnv?.VITE_TREE_TRUNK_TEXTURE_URL?.trim() ||
    `${DEFAULT_BLOB_BASE}/Texturen/Baumstamm_Textur.jpeg`,
];

interface CachedBonfireTextures {
  fire: HTMLImageElement | null;
  flames: HTMLImageElement | null;
  bark: HTMLImageElement | null;
}

let cachedTexturesPromise: Promise<CachedBonfireTextures> | null = null;
let cachedTexturesValue: CachedBonfireTextures | null = null;

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function loadBonfireTextures(): Promise<CachedBonfireTextures> {
  if (!cachedTexturesPromise) {
    cachedTexturesPromise = Promise.all([
      loadImage(FIRE_TEXTURE_URLS[0]),
      loadImage(FIRE_TEXTURE_URLS[1]),
      loadImage(BARK_TEXTURE_URLS[0]),
    ]).then(([fire, flames, bark]) => {
      cachedTexturesValue = { fire, flames, bark };
      return cachedTexturesValue;
    });
  }
  return cachedTexturesPromise;
}

interface FlameTongue {
  offsetX: number;
  width: number;
  height: number;
  age: number;
  maxAge: number;
  driftX: number;
  seed: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  turbulencePhase: number;
}

export interface SolsticeBonfireBackdropProps {
  visible: boolean;
  variant?: 'summer' | 'winter';
  referenceDate?: Date;
  date?: Date;
}

export const SolsticeBonfireBackdrop: React.FC<SolsticeBonfireBackdropProps> = ({
  visible,
  variant = 'winter',
  referenceDate,
  date,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tongueCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<CachedBonfireTextures>(
    cachedTexturesValue ?? { fire: null, flames: null, bark: null }
  );
  const activeDateRef = useRef<Date>(referenceDate ?? date ?? new Date());
  const drawOnceRef = useRef<(() => void) | null>(null);

  activeDateRef.current = referenceDate ?? date ?? new Date();

  useEffect(() => {
    if (cachedTexturesValue) {
      texturesRef.current = cachedTexturesValue;
      drawOnceRef.current?.();
      return;
    }

    let cancelled = false;
    loadBonfireTextures().then((loaded) => {
      if (cancelled) return;
      texturesRef.current = loaded;
      drawOnceRef.current?.();
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    drawOnceRef.current?.();
  }, [referenceDate, date]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!maskCanvasRef.current) {
      maskCanvasRef.current = document.createElement('canvas');
    }
    if (!tongueCanvasRef.current) {
      tongueCanvasRef.current = document.createElement('canvas');
    }
    const maskCanvas = maskCanvasRef.current;
    const tongueCanvas = tongueCanvasRef.current;
    const mctx = maskCanvas.getContext('2d');
    const tctx = tongueCanvas.getContext('2d');

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const tongues: FlameTongue[] = [];
    const sparks: Spark[] = [];

    let scrollOffsetY = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let rafId = 0;
    let isDisposed = false;

    const createTongue = (flameW: number, flameH: number, startRandomAge = false): FlameTongue => {
      const maxAge = 0.72 + Math.random() * 0.92;
      return {
        offsetX: (Math.random() - 0.5) * flameW * 0.76,
        width: flameW * (0.17 + Math.random() * 0.16),
        height: flameH * (0.56 + Math.random() * 0.58),
        age: startRandomAge ? Math.random() * maxAge : 0,
        maxAge,
        driftX: (Math.random() - 0.5) * 26,
        seed: Math.random() * 100,
      };
    };

    const spawnSparkFromTip = (tipX: number, tipY: number) => {
      if (sparks.length >= 72) return;
      sparks.push({
        x: tipX + (Math.random() - 0.5) * 14,
        y: tipY,
        vx: (Math.random() - 0.35) * 34,
        vy: -(88 + Math.random() * 128),
        life: 0,
        maxLife: 1.8 + Math.random() * 2.1,
        size: 1.2 + Math.random() * 2.2,
        turbulencePhase: Math.random() * Math.PI * 2,
      });
    };

    const drawWoodLogs = (cx: number, groundY: number, logSpan: number, pulse: number) => {
      const bark = texturesRef.current.bark;
      const logThickness = Math.max(13, logSpan * 0.13);

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'none';

      // Breiter, satter Kontakt-Schatten direkt unter den unteren Scheiten auf der Schneekante
      const shadow = ctx.createRadialGradient(
        cx,
        groundY + 4,
        4,
        cx,
        groundY + 4,
        logSpan * 0.66
      );
      shadow.addColorStop(0, 'rgba(4, 8, 14, 0.78)');
      shadow.addColorStop(0.55, 'rgba(4, 8, 14, 0.36)');
      shadow.addColorStop(1, 'rgba(4, 8, 14, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 5, logSpan * 0.66, logThickness * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawSingleLog = (
        ox: number,
        yShift: number,
        angleRad: number,
        widthFactor: number,
        thickFactor: number,
        darken = 0.34
      ) => {
        const wLog = logSpan * widthFactor;
        const hLog = logThickness * thickFactor;
        ctx.save();
        ctx.translate(cx + ox, groundY + yShift);
        ctx.rotate(angleRad);

        const x = -wLog * 0.5;
        const y = -hLog * 0.5;
        const r = hLog * 0.44;

        ctx.beginPath();
        ctx.roundRect(x, y, wLog, hLog, r);
        ctx.clip();

        if (bark && bark.naturalWidth > 0) {
          ctx.drawImage(bark, x, y, wLog, hLog);
          ctx.fillStyle = `rgba(24, 13, 8, ${darken})`;
          ctx.fillRect(x, y, wLog, hLog);
        } else {
          const fallbackGrad = ctx.createLinearGradient(0, y, 0, y + hLog);
          fallbackGrad.addColorStop(0, '#5a3620');
          fallbackGrad.addColorStop(0.6, '#3b2214');
          fallbackGrad.addColorStop(1, '#24140c');
          ctx.fillStyle = fallbackGrad;
          ctx.fillRect(x, y, wLog, hLog);
        }

        // Verkohlung außen & warmer Glutschein innen
        const charGrad = ctx.createLinearGradient(x, 0, x + wLog, 0);
        charGrad.addColorStop(0, 'rgba(12, 8, 6, 0.58)');
        charGrad.addColorStop(0.5, `rgba(255, 118, 36, ${(0.28 * pulse).toFixed(3)})`);
        charGrad.addColorStop(1, 'rgba(12, 8, 6, 0.58)');
        ctx.fillStyle = charGrad;
        ctx.fillRect(x, y, wLog, hLog);

        // Zylindrische Rundung oben/unten
        const roundGrad = ctx.createLinearGradient(0, y, 0, y + hLog);
        roundGrad.addColorStop(0, 'rgba(255, 218, 168, 0.16)');
        roundGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
        roundGrad.addColorStop(1, 'rgba(6, 4, 3, 0.56)');
        ctx.fillStyle = roundGrad;
        ctx.fillRect(x, y, wLog, hLog);

        ctx.restore();
      };

      // 5-lagiger Holzstapel, leicht abgedunkelt, damit die Flammenbasis sauber aufliegt
      // Untere Reihe (2 leicht versetzte Grundscheite)
      drawSingleLog(-logSpan * 0.2, 0, -0.08, 0.66, 0.96, 0.48);
      drawSingleLog(logSpan * 0.2, 1, 0.07, 0.66, 0.96, 0.5);
      // Mittlere Reihe (2 gekreuzte Scheite)
      drawSingleLog(-logSpan * 0.11, -logThickness * 0.58, -0.21, 0.72, 0.9, 0.4);
      drawSingleLog(logSpan * 0.11, -logThickness * 0.54, 0.19, 0.72, 0.9, 0.42);

      // Glutbett zwischen den mittleren und vorderen Scheiten
      const emberAlpha = 0.62 * pulse;
      ctx.fillStyle = `rgba(248, 112, 30, ${emberAlpha.toFixed(3)})`;
      for (let e = 0; e < 9; e++) {
        ctx.beginPath();
        ctx.arc(
          cx + (e - 4) * (logSpan * 0.075),
          groundY - logThickness * 0.58 - (e % 2) * 3,
          2.2 + (e % 2) * 1.1,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Vorderer / oberer Querscheit fasst die Flammenbasis sauber ein
      drawSingleLog(0, -logThickness * 0.88, 0.02, 0.78, 0.82, 0.34);

      ctx.restore();
    };

    const drawFrame = (nowTs: number) => {
      if (isDisposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) * 0.001));
      lastTs = nowTs;
      const reducedMotion = Boolean(motionQuery?.matches);
      if (!reducedMotion) {
        elapsed += dt;
      }

      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));

      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const isMobile = w < 768;
      const activeDate = activeDateRef.current;
      const fireX = getBonfireAnchorX(w);
      const groundY = getSnowSurfaceY(fireX, w, h, activeDate);
      const flameH = Math.max(isMobile ? 136 : 165, Math.min(isMobile ? 215 : 285, h * 0.32));
      const flameW = flameH * 0.82;
      const logSpan = isMobile
        ? Math.max(115, flameW * 1.0)
        : Math.max(160, flameW * 1.05);
      const logThickness = Math.max(13, logSpan * 0.13);
      const fireBaseY = groundY - logThickness * 1.1;
      const pulse = reducedMotion ? 1 : 0.94 + Math.sin(elapsed * 5.1) * 0.06;

      if (tongues.length === 0) {
        for (let i = 0; i < 9; i++) {
          tongues.push(createTongue(flameW * 0.88, flameH, true));
        }
      }

      // Größere Offscreen-Canvases (2.8x Breite, 1.65x Höhe) gegen sichtbare Kasten-Kanten
      const mw = Math.max(2, Math.ceil(flameW * 2.8));
      const mh = Math.max(2, Math.ceil(flameH * 1.65));
      if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
        maskCanvas.width = mw;
        maskCanvas.height = mh;
      }
      if (tongueCanvas.width !== mw || tongueCanvas.height !== mh) {
        tongueCanvas.width = mw;
        tongueCanvas.height = mh;
      }

      const tileH = Math.max(1, mh * 0.82);
      if (!reducedMotion) {
        scrollOffsetY = (scrollOffsetY + dt * 115) % tileH;
      }

      // 1. Weicher, ruhiger Halo (reduzierter Blur gegen grobkörnige Kanten)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      ctx.save();
      ctx.filter = 'blur(3px)';
      const haloY = fireBaseY - flameH * 0.28;
      const haloRadius = flameH * 1.28 * pulse;
      const halo = ctx.createRadialGradient(fireX, haloY, 10, fireX, haloY, haloRadius);
      halo.addColorStop(
        0,
        variant === 'summer' ? 'rgba(255, 174, 72, 0.34)' : 'rgba(255, 146, 52, 0.32)'
      );
      halo.addColorStop(0.42, 'rgba(238, 104, 28, 0.15)');
      halo.addColorStop(0.75, 'rgba(196, 62, 16, 0.05)');
      halo.addColorStop(1, 'rgba(196, 62, 16, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(fireX, haloY, haloRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.filter = 'none';

      // Flacher elliptischer Boden-Glow direkt entlang getSnowSurfaceY / Wiese
      drawBonfireGroundGlow(ctx, {
        x: fireX,
        y: groundY + 2,
        radiusX: logSpan * (variant === 'winter' ? 1.55 : 1.05) * pulse,
        radiusY: logThickness * (variant === 'winter' ? 1.65 : 1.15),
        intensity: (variant === 'winter' ? 1.28 : 0.78) * pulse,
        variant: variant === 'winter' ? 'winter' : 'summer',
      });
      if (variant === 'winter') {
        // Breites, sehr weiches Streulicht links/rechts auf dem Schnee (läuft sanft auf 0 aus)
        drawBonfireGroundGlow(ctx, {
          x: fireX,
          y: groundY + 5,
          radiusX: logSpan * 2.25 * pulse,
          radiusY: logThickness * 2.25,
          intensity: 0.62 * pulse,
          variant: 'winter',
        });
      }

      // 2. Basis-Feuer mit Aufwärts-Scroll, X-Versatz, Spiegelung & sinusförmigem X-Warp
      if (mctx) {
        mctx.save();
        mctx.globalCompositeOperation = 'source-over';
        mctx.globalAlpha = 1;
        mctx.clearRect(0, 0, mw, mh);

        const { fire: fireImg, flames: flamesImg } = texturesRef.current;

        const drawWarpedScrollLayer = (
          img: HTMLImageElement,
          opts: {
            scrollY: number;
            drawX: number;
            drawW: number;
            alpha: number;
            composite: GlobalCompositeOperation;
            flipX?: boolean;
            warpAmp: number;
            warpFreq: number;
            warpSpeed: number;
            phase: number;
          }
        ) => {
          const srcW = img.naturalWidth;
          const srcH = img.naturalHeight;
          if (srcW <= 0 || srcH <= 0) return;

          const strips = 24;
          const destStripH = mh / strips + 1.5;
          const wrappedScroll = ((opts.scrollY % tileH) + tileH) % tileH;

          mctx.save();
          mctx.globalCompositeOperation = opts.composite;
          mctx.globalAlpha = opts.alpha;

          for (let s = 0; s < strips; s++) {
            const dy = (s / strips) * mh;
            const normY = (dy + wrappedScroll) / tileH;
            const fracY = normY - Math.floor(normY);
            const sy = Math.floor(fracY * srcH);
            const neededSh = Math.max(1, Math.ceil((destStripH / tileH) * srcH));
            const firstSh = Math.min(neededSh, srcH - sy);
            const firstDestH = (firstSh / neededSh) * destStripH;
            const secondSh = neededSh - firstSh;
            const secondDestH = destStripH - firstDestH;

            const wave1 = Math.sin(dy * opts.warpFreq - elapsed * opts.warpSpeed + opts.phase);
            const wave2 = Math.sin(dy * opts.warpFreq * 2.13 - elapsed * (opts.warpSpeed * 1.45) + opts.phase * 1.7);
            const xWarp = (wave1 * 0.68 + wave2 * 0.32) * opts.warpAmp;

            if (opts.flipX) {
              mctx.save();
              mctx.translate(mw, 0);
              mctx.scale(-1, 1);
              const fx = mw - opts.drawX - opts.drawW - xWarp;
              mctx.drawImage(img, 0, sy, srcW, firstSh, fx, dy, opts.drawW, firstDestH);
              if (secondSh > 0) {
                mctx.drawImage(img, 0, 0, srcW, secondSh, fx, dy + firstDestH, opts.drawW, secondDestH);
              }
              mctx.restore();
            } else {
              const dx = opts.drawX + xWarp;
              mctx.drawImage(img, 0, sy, srcW, firstSh, dx, dy, opts.drawW, firstDestH);
              if (secondSh > 0) {
                mctx.drawImage(img, 0, 0, srcW, secondSh, dx, dy + firstDestH, opts.drawW, secondDestH);
              }
            }
          }

          mctx.restore();
        };

        if (fireImg && fireImg.naturalWidth > 0) {
          // Ebene 1: Basis-Feuertextur, leicht nach links versetzt mit weicher X-Verzerrung
          drawWarpedScrollLayer(fireImg, {
            scrollY: scrollOffsetY,
            drawX: mw * 0.11,
            drawW: mw * 0.74,
            alpha: 0.9,
            composite: 'source-over',
            warpAmp: reducedMotion ? 0 : flameW * 0.055,
            warpFreq: 0.044,
            warpSpeed: 5.4,
            phase: 0.4,
          });

          // Ebene 2: Gespiegelte, breiter skalierte Feuertextur mit anderem Tempo & Gegen-Versatz
          drawWarpedScrollLayer(fireImg, {
            scrollY: scrollOffsetY * 1.27 + tileH * 0.39,
            drawX: mw * 0.08,
            drawW: mw * 0.84,
            alpha: 0.38,
            composite: 'screen',
            flipX: true,
            warpAmp: reducedMotion ? 0 : flameW * 0.072,
            warpFreq: 0.037,
            warpSpeed: 6.8,
            phase: 2.35,
          });
        }

        if (flamesImg && flamesImg.naturalWidth > 0) {
          // Ebene 3: Zusätzliche Flammen-Struktur, schneller und dezenter gegen vertikale Wiederholung
          drawWarpedScrollLayer(flamesImg, {
            scrollY: scrollOffsetY * 1.53 + tileH * 0.61,
            drawX: mw * 0.16,
            drawW: mw * 0.7,
            alpha: 0.26,
            composite: 'screen',
            warpAmp: reducedMotion ? 0 : flameW * 0.068,
            warpFreq: 0.052,
            warpSpeed: 7.5,
            phase: 4.1,
          });
        }

        // Gedämpfter Gold-Amber-Kern im inneren Bereich (erhält Texturstruktur statt Weiß-Clipping)
        mctx.globalAlpha = 1;
        mctx.globalCompositeOperation = 'screen';
        const coreGrad = mctx.createRadialGradient(
          mw * 0.5,
          mh * 0.73,
          mw * 0.02,
          mw * 0.5,
          mh * 0.62,
          mw * 0.21
        );
        coreGrad.addColorStop(0, 'rgba(255, 198, 102, 0.48)');
        coreGrad.addColorStop(0.45, 'rgba(242, 118, 28, 0.38)');
        coreGrad.addColorStop(0.82, 'rgba(196, 48, 14, 0.14)');
        coreGrad.addColorStop(1, 'rgba(196, 48, 14, 0)');
        mctx.fillStyle = coreGrad;
        mctx.beginPath();
        mctx.ellipse(mw * 0.5, mh * 0.65, mw * 0.21, mh * 0.32, 0, 0, Math.PI * 2);
        mctx.fill();

        // Kombinierte 4-Seiten-Maske (Horizontal + Vertikal + Radial-Falloff)
        mctx.globalCompositeOperation = 'destination-in';

        // a) Früher horizontaler Weichverlauf (strikt innerhalb von innerX..innerX+innerW auf 0)
        const hMask = mctx.createLinearGradient(0, 0, mw, 0);
        hMask.addColorStop(0, 'rgba(0,0,0,0)');
        hMask.addColorStop(0.21, 'rgba(0,0,0,0)');
        hMask.addColorStop(0.32, 'rgba(0,0,0,0.42)');
        hMask.addColorStop(0.42, 'rgba(0,0,0,1)');
        hMask.addColorStop(0.58, 'rgba(0,0,0,1)');
        hMask.addColorStop(0.68, 'rgba(0,0,0,0.42)');
        hMask.addColorStop(0.79, 'rgba(0,0,0,0)');
        hMask.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = hMask;
        mctx.fillRect(0, 0, mw, mh);

        // b) Vertikaler Flame-Fade (unten knapp über den Scheiten weich abgefangen, oben organisch auslaufend)
        const vMask = mctx.createLinearGradient(0, mh, 0, 0);
        vMask.addColorStop(0, 'rgba(0,0,0,0)');
        vMask.addColorStop(0.08, 'rgba(0,0,0,0)');
        vMask.addColorStop(0.18, 'rgba(0,0,0,0.92)');
        vMask.addColorStop(0.38, 'rgba(0,0,0,0.95)');
        vMask.addColorStop(0.64, 'rgba(0,0,0,0.58)');
        vMask.addColorStop(0.86, 'rgba(0,0,0,0.16)');
        vMask.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = vMask;
        mctx.fillRect(0, 0, mw, mh);

        // c) Radialer Kern-Falloff gegen jegliche Trapez-/Kastenkanten
        mctx.save();
        mctx.translate(mw * 0.5, mh * 0.68);
        mctx.scale(mw * 0.27, mh * 0.54);
        const rMask = mctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
        rMask.addColorStop(0, 'rgba(0,0,0,1)');
        rMask.addColorStop(0.46, 'rgba(0,0,0,0.78)');
        rMask.addColorStop(0.78, 'rgba(0,0,0,0.24)');
        rMask.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = rMask;
        mctx.beginPath();
        mctx.arc(0, 0, 1, 0, Math.PI * 2);
        mctx.fill();
        mctx.restore();

        mctx.restore();
        ctx.drawImage(maskCanvas, fireX - mw * 0.5, fireBaseY - mh * 0.85);
      }

      // 3. Zufällig hochzündelnde Flammenzungen auf wiederverwendbarem Offscreen-Canvas
      if (tctx) {
        tctx.save();
        tctx.globalCompositeOperation = 'source-over';
        tctx.clearRect(0, 0, mw, mh);

        const anchorX = mw * 0.5;
        const anchorY = mh * 0.85;

        for (let i = 0; i < tongues.length; i++) {
          const t = tongues[i];
          if (!reducedMotion) {
            t.age += dt;
          }
          if (t.age >= t.maxAge) {
            tongues[i] = createTongue(flameW * 0.88, flameH, false);
            continue;
          }

          const p = t.age / t.maxAge;
          const envelope = Math.sin(p * Math.PI);
          const currentH = t.height * (0.45 + p * 0.72);
          const currentW = t.width * (1 - p * 0.62);
          const localTipX =
            anchorX +
            t.offsetX +
            t.driftX * p +
            (reducedMotion ? 0 : Math.sin(elapsed * 8.0 + t.seed) * 5);
          const localTipY = anchorY - 4 - currentH * (0.55 + p * 0.45);

          const tongueGrad = tctx.createLinearGradient(
            localTipX,
            anchorY - 2,
            localTipX,
            localTipY
          );
          tongueGrad.addColorStop(0, `rgba(255, 204, 112, ${(0.58 * envelope).toFixed(3)})`);
          tongueGrad.addColorStop(0.5, `rgba(245, 118, 28, ${(0.44 * envelope).toFixed(3)})`);
          tongueGrad.addColorStop(0.85, `rgba(218, 66, 16, ${(0.18 * envelope).toFixed(3)})`);
          tongueGrad.addColorStop(1, 'rgba(220, 56, 12, 0)');

          tctx.fillStyle = tongueGrad;
          tctx.beginPath();
          tctx.moveTo(anchorX + t.offsetX - currentW * 0.5, anchorY - 2);
          tctx.quadraticCurveTo(
            anchorX + t.offsetX + t.driftX * 0.45 - currentW * 0.14,
            anchorY - currentH * 0.65,
            localTipX,
            localTipY
          );
          tctx.quadraticCurveTo(
            anchorX + t.offsetX + t.driftX * 0.55 + currentW * 0.42,
            anchorY - currentH * 0.65,
            anchorX + t.offsetX + currentW * 0.5,
            anchorY - 2
          );
          tctx.closePath();
          tctx.fill();

          // Funken lösen sich ausschließlich aus der oberen Zone der aktiven Flammenzungen
          if (!reducedMotion && p > 0.35 && p < 0.85 && Math.random() < dt * 7.5) {
            const worldTipX = fireX + (localTipX - anchorX);
            const worldTipY = fireBaseY + (localTipY - anchorY) + currentH * 0.14;
            spawnSparkFromTip(worldTipX, worldTipY);
          }
        }

        // Organische 4-Seiten-Maske für Flammenzungen (frühes Ausfaden + Radial-Falloff)
        tctx.globalCompositeOperation = 'destination-in';
        const tMaskH = tctx.createLinearGradient(0, 0, mw, 0);
        tMaskH.addColorStop(0, 'rgba(0,0,0,0)');
        tMaskH.addColorStop(0.24, 'rgba(0,0,0,0)');
        tMaskH.addColorStop(0.38, 'rgba(0,0,0,1)');
        tMaskH.addColorStop(0.62, 'rgba(0,0,0,1)');
        tMaskH.addColorStop(0.76, 'rgba(0,0,0,0)');
        tMaskH.addColorStop(1, 'rgba(0,0,0,0)');
        tctx.fillStyle = tMaskH;
        tctx.fillRect(0, 0, mw, mh);

        const topFade = tctx.createLinearGradient(0, mh, 0, 0);
        topFade.addColorStop(0, 'rgba(0,0,0,0)');
        topFade.addColorStop(0.1, 'rgba(0,0,0,0)');
        topFade.addColorStop(0.2, 'rgba(0,0,0,0.94)');
        topFade.addColorStop(0.72, 'rgba(0,0,0,0.72)');
        topFade.addColorStop(1, 'rgba(0,0,0,0)');
        tctx.fillStyle = topFade;
        tctx.fillRect(0, 0, mw, mh);

        tctx.save();
        tctx.translate(mw * 0.5, mh * 0.68);
        tctx.scale(mw * 0.28, mh * 0.56);
        const tRadMask = tctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
        tRadMask.addColorStop(0, 'rgba(0,0,0,1)');
        tRadMask.addColorStop(0.55, 'rgba(0,0,0,0.75)');
        tRadMask.addColorStop(1, 'rgba(0,0,0,0)');
        tctx.fillStyle = tRadMask;
        tctx.beginPath();
        tctx.arc(0, 0, 1, 0, Math.PI * 2);
        tctx.fill();
        tctx.restore();

        tctx.restore();
        ctx.drawImage(tongueCanvas, fireX - mw * 0.5, fireBaseY - mh * 0.85);
      }

      // 4. Scharfe Funken weit in den Nachthimmel (ohne Blur)
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (!reducedMotion) {
          s.life += dt;
          if (s.life >= s.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          const wind = Math.sin(elapsed * 2.2 + s.turbulencePhase) * 28;
          s.x += (s.vx + wind) * dt;
          s.y += s.vy * dt;
          s.vy *= 0.992;
        }

        const progress = Math.min(1, s.life / s.maxLife);
        const alpha = progress < 0.7 ? 0.92 : (1 - progress) / 0.3;
        ctx.fillStyle = `rgba(255, 212, 118, ${Math.max(0, alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1 - progress * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();

      // 5. Breiter 5-Scheit-Holzstapel mit Baumstamm_Textur exakt auf groundY
      drawWoodLogs(fireX, groundY, logSpan, pulse);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    drawOnceRef.current = () => {
      if (isDisposed || rafId) return;
      drawFrame(performance.now());
    };

    const handleResize = () => {
      if (!rafId) drawFrame(performance.now());
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(document.documentElement);
    window.addEventListener('resize', handleResize, { passive: true });

    const onMotionChange = () => {
      if (motionQuery?.matches && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        drawFrame(performance.now());
      } else if (!motionQuery?.matches && !rafId) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    lastTs = performance.now();
    if (!motionQuery?.matches) {
      rafId = window.requestAnimationFrame(drawFrame);
    } else {
      drawFrame(performance.now());
    }

    return () => {
      isDisposed = true;
      drawOnceRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      motionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, [visible, variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[2] h-full w-full select-none transition-opacity duration-700 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
};
