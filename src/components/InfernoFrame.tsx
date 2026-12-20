import React, { useEffect, useRef } from 'react';
import {
  getCachedFireTextures,
  LoadedFireTextures,
  loadFireTextures,
} from './cosmetics/backgrounds/fireTheme';
import { resolveColorlessState, resolveWaterPalette } from '../utils/waterThemeColor';

export type FrameShape = 'rect' | 'circle';

interface InfernoFrameProps {
  shape?: FrameShape;
  color?: string;
  borderRadius?: number;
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

interface InfernoColorMode {
  isColorless: boolean;
  rgb: [number, number, number];
  cssRgb: string;
  primaryColor: string;
  midGlow: string;
  tipGlow: string;
  coreHot: string;
  shadowRgba: string;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function clampByte(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function resolveInfernoColorMode(parent: HTMLElement | null, propColor?: string): InfernoColorMode {
  const { isColorless, rawColor } = resolveColorlessState(parent, propColor);
  if (isColorless) {
    return {
      isColorless: true,
      rgb: [239, 68, 68],
      cssRgb: '239, 68, 68',
      primaryColor: 'rgb(239, 68, 68)',
      midGlow: 'rgba(249, 115, 22, 0.72)',
      tipGlow: 'rgba(249, 115, 22, 0)',
      coreHot: 'rgba(253, 224, 71, 0.56)',
      shadowRgba: 'rgba(249, 115, 22, 0.65)',
    };
  }

  const palette = resolveWaterPalette(parent, rawColor);
  const [r, g, b] = palette.rgb;
  // Starkes Rot nicht zu Rosa/Weiß aufhellen -> tiefe Glut-Orange-Nuance
  const isWarmRed = r > 170 && r > g * 1.7 && r > b * 1.7;
  const midGlow = isWarmRed
    ? `rgba(${clampByte(r)}, ${clampByte(Math.min(118, g + 46))}, ${clampByte(Math.max(10, b * 0.4))}, 0.72)`
    : `rgba(${clampByte(r * 1.08 + 18)}, ${clampByte(g * 1.08 + 18)}, ${clampByte(b * 1.08 + 18)}, 0.68)`;
  const coreHot = isWarmRed
    ? 'rgba(255, 165, 62, 0.56)'
    : `rgba(${clampByte(r * 1.18 + 38)}, ${clampByte(g * 1.18 + 38)}, ${clampByte(b * 1.18 + 38)}, 0.52)`;

  return {
    isColorless: false,
    rgb: [r, g, b],
    cssRgb: `${r}, ${g}, ${b}`,
    primaryColor: `rgb(${r}, ${g}, ${b})`,
    midGlow,
    tipGlow: `rgba(${r}, ${g}, ${b}, 0)`,
    coreHot,
    shadowRgba: `rgba(${r}, ${g}, ${b}, 0.62)`,
  };
}

/** Lebendigere Flammenkrone: breite Basis + schmalere, wechselnde Zungen */
function flameHeightAt(u: number, time: number): number {
  const baseArch = 0.34 + Math.sin(u * Math.PI) * 0.26;
  const swell = Math.sin(u * Math.PI * 5 - time * 4.6) * 0.22;
  const rawTongue = Math.sin(u * Math.PI * 15 + time * 8.4) * 0.5 + 0.5;
  const sharpTongue = Math.pow(rawTongue, 2.2) * 0.52;
  const micro = Math.cos(u * Math.PI * 23 - time * 11.2) * 0.1;
  return clamp(baseArch + swell + sharpTongue + micro, 0.18, 1.25);
}

export const InfernoFrame: React.FC<InfernoFrameProps> = ({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const bandCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<LoadedFireTextures>(
    getCachedFireTextures() ?? { embers: null, flames: null }
  );
  const renderOnceRef = useRef<(() => void) | null>(null);

  // Texturen genau einmal über den geteilten Cache/Loader beziehen (kein Reload bei ResizeObserver)
  useEffect(() => {
    const cached = getCachedFireTextures();
    if (cached && (cached.embers || cached.flames)) {
      texturesRef.current = cached;
      renderOnceRef.current?.();
      return;
    }

    let cancelled = false;
    loadFireTextures().then((loaded) => {
      if (cancelled) return;
      texturesRef.current = loaded;
      renderOnceRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const parent = canvas.parentElement;
    if (!ctx || !parent) return;

    if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
    if (!bandCanvasRef.current) bandCanvasRef.current = document.createElement('canvas');
    if (!maskCanvasRef.current) maskCanvasRef.current = document.createElement('canvas');

    const offCanvas = offscreenRef.current;
    const offCtx = offCanvas.getContext('2d');
    const bandCanvas = bandCanvasRef.current;
    const bandCtx = bandCanvas.getContext('2d');
    const maskCanvas = maskCanvasRef.current;
    const maskCtx = maskCanvas.getContext('2d');
    if (!offCtx || !bandCtx || !maskCtx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const scale = compact ? 0.68 : 1;
    const padTop = compact ? 28 : 40;
    const padSide = compact ? 16 : 26;
    const padBottom = compact ? 16 : 26;

    let boxW = 0;
    let boxH = 0;
    let totalW = 0;
    let totalH = 0;
    let dpr = 1;
    let cachedEmbersImg: HTMLImageElement | null = null;
    let cachedEmbersPattern: CanvasPattern | null = null;

    const ensureEmbersPattern = (img: HTMLImageElement) => {
      if (cachedEmbersImg !== img) {
        cachedEmbersImg = img;
        try {
          cachedEmbersPattern = offCtx.createPattern(img, 'repeat');
        } catch {
          cachedEmbersPattern = null;
        }
      }
    };

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      boxW = Math.max(24, rect.width);
      boxH = Math.max(20, rect.height);
      totalW = Math.round(boxW + padSide * 2);
      totalH = Math.round(boxH + padTop + padBottom);

      canvas.width = Math.round(totalW * dpr);
      canvas.height = Math.round(totalH * dpr);
      canvas.style.width = `${totalW}px`;
      canvas.style.height = `${totalH}px`;
      canvas.style.left = `${-padSide}px`;
      canvas.style.top = `${-padTop}px`;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    const sparks: Spark[] = [];
    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;
    let isDisposed = false;

    const traceBoxPath = (
      targetCtx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      r: number
    ) => {
      targetCtx.beginPath();
      if (shape === 'circle') {
        targetCtx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
        return;
      }
      const rad = Math.min(r, w / 2, h / 2);
      targetCtx.moveTo(x + rad, y);
      targetCtx.arcTo(x + w, y, x + w, y + h, rad);
      targetCtx.arcTo(x + w, y + h, x, y + h, rad);
      targetCtx.arcTo(x, y + h, x, y, rad);
      targetCtx.arcTo(x, y, x + w, y, rad);
      targetCtx.closePath();
    };

    const drawEdgeTongue = (
      x: number,
      y: number,
      dx: number,
      dy: number,
      length: number,
      halfWidth: number,
      colorMode: InfernoColorMode,
      alpha: number,
      drift: number
    ) => {
      const px = -dy;
      const py = dx;
      const tipX = x + dx * length + px * drift;
      const tipY = y + dy * length + py * drift;

      const grad = ctx.createLinearGradient(x, y, tipX, tipY);
      if (colorMode.isColorless) {
        grad.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.45})`);
        grad.addColorStop(0.35, `rgba(249, 115, 22, ${alpha * 0.62})`);
      } else {
        grad.addColorStop(0, colorMode.coreHot);
        grad.addColorStop(0.35, colorMode.midGlow);
      }
      grad.addColorStop(0.78, `rgba(${colorMode.cssRgb}, ${alpha * 0.24})`);
      grad.addColorStop(1, colorMode.tipGlow);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - px * halfWidth, y - py * halfWidth);
      ctx.bezierCurveTo(
        x + dx * (length * 0.35) - px * (halfWidth * 1.15),
        y + dy * (length * 0.35) - py * (halfWidth * 1.15),
        tipX - px * (halfWidth * 0.22),
        tipY - py * (halfWidth * 0.22),
        tipX,
        tipY
      );
      ctx.bezierCurveTo(
        tipX + px * (halfWidth * 0.22),
        tipY + py * (halfWidth * 0.22),
        x + dx * (length * 0.35) + px * (halfWidth * 1.15),
        y + dy * (length * 0.35) + py * (halfWidth * 1.15),
        x + px * halfWidth,
        y + py * halfWidth
      );
      ctx.closePath();
      ctx.fill();
    };

    const drawInfernoTextureLayer = (
      t: number,
      left: number,
      top: number,
      right: number,
      cx: number,
      cy: number,
      circleR: number,
      arcTopY: number,
      segments: number,
      colorMode: InfernoColorMode,
      getTopRimPoint: (u: number, insetRatio: number) => { x: number; y: number }
    ) => {
      const { embers, flames } = texturesRef.current;
      const embersReady = Boolean(embers && embers.complete && embers.naturalWidth > 0);
      const flamesReady = Boolean(flames && flames.complete && flames.naturalWidth > 0);
      if (!embersReady && !flamesReady) return;

      const pw = Math.max(1, Math.round(totalW * dpr));
      const ph = Math.max(1, Math.round(totalH * dpr));
      if (offCanvas.width !== pw || offCanvas.height !== ph) {
        offCanvas.width = pw;
        offCanvas.height = ph;
      }
      if (bandCanvas.width !== pw || bandCanvas.height !== ph) {
        bandCanvas.width = pw;
        bandCanvas.height = ph;
      }
      if (maskCanvas.width !== pw || maskCanvas.height !== ph) {
        maskCanvas.width = pw;
        maskCanvas.height = ph;
      }

      if (embersReady && embers) ensureEmbersPattern(embers);

      // 1. Aufsteigende Glut- & Flammentextur auf Offscreen-Canvas aufbauen
      offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      offCtx.globalCompositeOperation = 'source-over';
      offCtx.globalAlpha = 1;
      offCtx.clearRect(0, 0, totalW, totalH);

      offCtx.save();
      if (!colorMode.isColorless && 'filter' in offCtx) {
        offCtx.filter = 'grayscale(100%) contrast(1.4) brightness(1.15)';
      }

      const driftX = prefersReducedMotion ? 0 : Math.sin(t * 1.4) * 10 * scale;
      const rise = prefersReducedMotion ? 0 : (t * 28 * scale) % 256;

      if (embersReady && cachedEmbersPattern) {
        cachedEmbersPattern.setTransform(
          new DOMMatrix().translate(driftX, -rise).scale(0.36, 0.36)
        );
        offCtx.globalAlpha = 0.72;
        offCtx.fillStyle = cachedEmbersPattern;
        offCtx.fillRect(0, 0, totalW, totalH);
      }

      if (flamesReady && flames) {
        offCtx.globalCompositeOperation = 'screen';
        offCtx.globalAlpha = 0.76;
        const sway = prefersReducedMotion ? 0 : Math.sin(t * 2.6) * 8 * scale;
        const tileW = Math.max(48, totalW * 0.56);
        const scrollY = prefersReducedMotion ? 0 : (t * 32 * scale) % (totalH * 0.5);
        offCtx.drawImage(flames, -6 + sway, -scrollY * 0.35, tileW + 14, totalH + 18);
        offCtx.drawImage(
          flames,
          totalW - tileW - 6 - sway * 0.8,
          -scrollY * 0.25,
          tileW + 14,
          totalH + 18
        );
      }
      offCtx.restore();

      // 2. Maske strikt auf schmales Rahmenband + obere Flammenkrone beschränken
      //    (Zentrum hinter Test_Uwe bleibt vollständig transparent!)
      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.globalAlpha = 1;
      maskCtx.clearRect(0, 0, totalW, totalH);

      maskCtx.save();
      if ('filter' in maskCtx) {
        maskCtx.filter = `blur(${(1.6 * scale).toFixed(2)}px)`;
      }

      // Rahmenband-Stroke (rect oder circle)
      traceBoxPath(maskCtx, left, top, boxW, boxH, borderRadius);
      maskCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      maskCtx.lineWidth = (shape === 'circle' ? 11.5 : 13) * scale;
      maskCtx.stroke();

      // Obere Flammenkrone mit weichem vertikalen Auslauf nach oben
      const crownGrad = maskCtx.createLinearGradient(0, arcTopY + 6 * scale, 0, arcTopY - 34 * scale);
      crownGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      crownGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.68)');
      crownGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      maskCtx.fillStyle = crownGrad;
      maskCtx.beginPath();
      const startRim = getTopRimPoint(0, 0.94);
      maskCtx.moveTo(startRim.x, startRim.y + 4 * scale);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const rim = getTopRimPoint(u, 0.94);
        const h = flameHeightAt(u, t) * 29 * scale;
        maskCtx.lineTo(rim.x, rim.y - h);
      }
      if (shape === 'circle') {
        for (let i = segments; i >= 0; i--) {
          const u = i / segments;
          const rim = getTopRimPoint(u, 0.94);
          maskCtx.lineTo(rim.x, rim.y + 4 * scale);
        }
      } else {
        maskCtx.lineTo(right - 2 * scale, top + 4 * scale);
      }
      maskCtx.closePath();
      maskCtx.fill();
      maskCtx.restore();

      // Innenbereich sauber wieder freistanzen, damit Test_Uwe niemals überdeckt wird
      maskCtx.save();
      maskCtx.globalCompositeOperation = 'destination-out';
      if (shape === 'circle') {
        const clearR = Math.max(0, circleR - 3.5 * scale);
        maskCtx.fillStyle = '#000';
        maskCtx.beginPath();
        maskCtx.arc(cx, cy, clearR, 0, Math.PI * 2);
        maskCtx.fill();
      } else {
        const inset = 3.5 * scale;
        const iw = Math.max(0, boxW - inset * 2);
        const ih = Math.max(0, boxH - inset * 2);
        if (iw > 0 && ih > 0) {
          traceBoxPath(maskCtx, left + inset, top + inset, iw, ih, Math.max(2, borderRadius - inset));
          maskCtx.fillStyle = '#000';
          maskCtx.fill();
        }
      }
      maskCtx.restore();

      // 3. Textur in Band+Krone stanzen und bei Swatch-Farbe gezielt einfärben
      bandCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bandCtx.globalCompositeOperation = 'source-over';
      bandCtx.globalAlpha = 1;
      bandCtx.clearRect(0, 0, totalW, totalH);
      bandCtx.drawImage(offCanvas, 0, 0, totalW, totalH);

      if (!colorMode.isColorless) {
        bandCtx.save();
        bandCtx.globalCompositeOperation = 'source-atop';
        bandCtx.fillStyle = `rgba(${colorMode.cssRgb}, 0.45)`;
        bandCtx.fillRect(0, 0, totalW, totalH);
        bandCtx.restore();
      }

      bandCtx.save();
      bandCtx.globalCompositeOperation = 'destination-in';
      bandCtx.drawImage(maskCanvas, 0, 0, totalW, totalH);
      bandCtx.restore();

      // 4. Texturiertes Flammenmeer per screen über den Glow blenden
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = colorMode.isColorless ? 0.88 : 0.82;
      ctx.drawImage(bandCanvas, 0, 0, totalW, totalH);
      ctx.restore();
    };

    const render = (now: number) => {
      if (isDisposed) return;
      if (boxW <= 0 || boxH <= 0) {
        if (!prefersReducedMotion) rafId = requestAnimationFrame(render);
        return;
      }

      const t = prefersReducedMotion ? 0.4 : (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const colorMode = resolveInfernoColorMode(parent, color);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, totalW, totalH);

      const left = padSide;
      const top = padTop;
      const right = left + boxW;
      const bottom = top + boxH;
      const cx = left + boxW / 2;
      const cy = top + boxH / 2;
      const circleR = Math.min(boxW, boxH) / 2;
      const arcTopY = shape === 'circle' ? cy - circleR : top;
      const pulse = 0.85 + 0.15 * Math.sin(t * 4.2);
      const segments = Math.max(44, Math.floor(boxW / 3.5));

      // Hilfsfunktion: Basispunkt entlang der Oberseite (gerade bei rect, oberer Bogen bei circle)
      const getTopRimPoint = (u: number, insetRatio: number) => {
        if (shape === 'circle') {
          const halfSpan = circleR * insetRatio;
          const dx = (u - 0.5) * 2 * halfSpan;
          const yRim = cy - Math.sqrt(Math.max(0, circleR * circleR - dx * dx));
          return { x: cx + dx, y: yRim };
        }
        const insetPx = insetRatio < 0.9 ? 8 * scale : 4 * scale;
        return {
          x: left + insetPx + u * Math.max(8, boxW - insetPx * 2),
          y: top,
        };
      };

      // 1. Weicher Glow/Schein rund um den gesamten Rahmen
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = colorMode.isColorless
        ? `rgba(249, 115, 22, ${0.65 * pulse})`
        : colorMode.shadowRgba;
      ctx.shadowBlur = 18 * scale;
      traceBoxPath(ctx, left, top, boxW, boxH, borderRadius);
      ctx.strokeStyle = `rgba(${colorMode.cssRgb}, 0.56)`;
      ctx.lineWidth = 3.2 * scale;
      ctx.stroke();
      ctx.restore();

      // 2. Züngelnde Flammen an Seiten & Unterkante
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if ('filter' in ctx) ctx.filter = `blur(${(1.2 * scale).toFixed(2)}px)`;
      const sideFractions = [0.25, 0.55, 0.82];
      sideFractions.forEach((f, idx) => {
        const flick = 0.65 + 0.35 * Math.sin(t * 9.5 + idx * 2.1);
        const drift = Math.sin(t * 6.2 + idx) * 2.2 * scale;
        if (shape === 'circle') {
          const rightAngle = -0.3 + f * 1.0;
          const leftAngle = Math.PI - rightAngle;
          drawEdgeTongue(
            cx + Math.cos(leftAngle) * circleR,
            cy + Math.sin(leftAngle) * circleR,
            -0.78,
            0.62,
            11 * scale * flick,
            4.2 * scale * flick,
            colorMode,
            0.54,
            drift
          );
          drawEdgeTongue(
            cx + Math.cos(rightAngle) * circleR,
            cy + Math.sin(rightAngle) * circleR,
            0.78,
            0.62,
            11 * scale * flick,
            4.2 * scale * flick,
            colorMode,
            0.54,
            -drift
          );
        } else {
          const y = top + boxH * f;
          drawEdgeTongue(left, y, -0.78, 0.62, 11 * scale * flick, 4.2 * scale * flick, colorMode, 0.54, drift);
          drawEdgeTongue(right, y, 0.78, 0.62, 11 * scale * flick, 4.2 * scale * flick, colorMode, 0.54, -drift);
        }
      });

      const bottomFractions = [0.18, 0.38, 0.5, 0.62, 0.82];
      bottomFractions.forEach((f, idx) => {
        const flick = 0.6 + 0.4 * Math.cos(t * 8.4 + idx * 1.7);
        const drift = Math.sin(t * 5.8 + idx * 1.4) * 2.5 * scale;
        if (shape === 'circle') {
          const angle = Math.PI * 0.5 + (0.5 - f) * 1.35;
          drawEdgeTongue(
            cx + Math.cos(angle) * circleR,
            cy + Math.sin(angle) * circleR,
            (f - 0.5) * 0.45,
            0.92,
            10 * scale * flick,
            5.0 * scale * flick,
            colorMode,
            0.48,
            drift
          );
        } else {
          const x = left + boxW * f;
          drawEdgeTongue(
            x,
            bottom,
            (f - 0.5) * 0.45,
            0.92,
            10 * scale * flick,
            5.0 * scale * flick,
            colorMode,
            0.48,
            drift
          );
        }
      });
      ctx.restore();

      // 3. Prozedurales Flammenmeer über die Oberseite (farb- & farblos-synchronisiert)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if ('filter' in ctx) ctx.filter = `blur(${(1.8 * scale).toFixed(2)}px)`;
      ctx.shadowColor = colorMode.shadowRgba;
      ctx.shadowBlur = 12 * scale;

      const outerGrad = ctx.createLinearGradient(0, arcTopY + 8 * scale, 0, arcTopY - 32 * scale);
      outerGrad.addColorStop(0, `rgba(${colorMode.cssRgb}, 0.14)`);
      outerGrad.addColorStop(0.22, `rgba(${colorMode.cssRgb}, 0.82)`);
      outerGrad.addColorStop(0.68, colorMode.isColorless ? 'rgba(249, 115, 22, 0.65)' : colorMode.midGlow);
      outerGrad.addColorStop(1, colorMode.tipGlow);

      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      const outerStart = getTopRimPoint(0, 0.92);
      ctx.moveTo(outerStart.x, outerStart.y + 4 * scale);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const rim = getTopRimPoint(u, 0.92);
        const h = flameHeightAt(u, t) * 27 * scale;
        ctx.lineTo(rim.x, rim.y - h);
      }
      if (shape === 'circle') {
        for (let i = segments; i >= 0; i--) {
          const u = i / segments;
          const rim = getTopRimPoint(u, 0.92);
          ctx.lineTo(rim.x, rim.y + 4 * scale);
        }
      } else {
        ctx.lineTo(right - 4 * scale, top + 4 * scale);
      }
      ctx.closePath();
      ctx.fill();

      // Innerer Kern ohne harte Kante
      const innerGrad = ctx.createLinearGradient(0, arcTopY + 6 * scale, 0, arcTopY - 18 * scale);
      innerGrad.addColorStop(0, colorMode.isColorless ? 'rgba(255, 251, 235, 0.08)' : `rgba(${colorMode.cssRgb}, 0.08)`);
      innerGrad.addColorStop(0.32, colorMode.coreHot);
      innerGrad.addColorStop(0.72, `rgba(${colorMode.cssRgb}, 0.34)`);
      innerGrad.addColorStop(1, colorMode.tipGlow);

      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      const innerStart = getTopRimPoint(0, 0.84);
      ctx.moveTo(innerStart.x, innerStart.y + 3 * scale);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const rim = getTopRimPoint(u, 0.84);
        const h = flameHeightAt(u + 0.13, t * 1.2) * 15 * scale;
        ctx.lineTo(rim.x, rim.y - h);
      }
      if (shape === 'circle') {
        for (let i = segments; i >= 0; i--) {
          const u = i / segments;
          const rim = getTopRimPoint(u, 0.84);
          ctx.lineTo(rim.x, rim.y + 3 * scale);
        }
      } else {
        ctx.lineTo(right - 8 * scale, top + 3 * scale);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Texturiertes Flammenmeer (Feuer_Textur.jpeg & Flammen_Textur.jpeg) strikt in Band & Krone geclippt
      drawInfernoTextureLayer(
        t,
        left,
        top,
        right,
        cx,
        cy,
        circleR,
        arcTopY,
        segments,
        colorMode,
        getTopRimPoint
      );

      // 5. Aufsteigende Funken
      if (!prefersReducedMotion && Math.random() < (compact ? 0.45 : 0.65) && sparks.length < 30) {
        const u = 0.06 + Math.random() * 0.88;
        const rim = getTopRimPoint(u, 0.86);
        sparks.push({
          x: rim.x,
          y: rim.y - flameHeightAt(u, t) * 18 * scale,
          vx: (Math.random() - 0.5) * 18 * scale,
          vy: -(24 + Math.random() * 28) * scale,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          size: (1 + Math.random() * 1.3) * scale,
        });
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += (s.vx + Math.sin(t * 10 + i) * 7 * scale) * dt;
        s.y += s.vy * dt;
        const alpha = 1 - s.life / s.maxLife;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle =
          alpha > 0.5
            ? colorMode.isColorless
              ? '#fef08a'
              : colorMode.coreHot
            : colorMode.primaryColor;
        ctx.globalAlpha = alpha * 0.9;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!prefersReducedMotion && !isDisposed) {
        rafId = requestAnimationFrame(render);
      }
    };

    renderOnceRef.current = () => {
      if (isDisposed) return;
      render(performance.now());
    };

    rafId = requestAnimationFrame(render);
    return () => {
      isDisposed = true;
      renderOnceRef.current = null;
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [shape, color, borderRadius, compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`bw-inferno-canvas ${className}`}
    />
  );
};

export default InfernoFrame;
