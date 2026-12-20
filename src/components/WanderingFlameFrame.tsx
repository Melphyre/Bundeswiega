import React, { useEffect, useRef } from 'react';
import {
  getCachedFireTextures,
  LoadedFireTextures,
  loadFireTextures,
} from './cosmetics/backgrounds/fireTheme';
import { resolveColorlessState, resolveWaterPalette } from '../utils/waterThemeColor';

export type FrameShape = 'rect' | 'circle';

interface WanderingFlameFrameProps {
  shape?: FrameShape;
  /** Hauptfarbe (z. B. aus --frame-color oder Swatch); leer/'none'/'transparent' = Original-Feuerfarben */
  color?: string;
  /** Radius in px für Rechtecke (bei 'circle' wird automatisch ein Kreis/Ellipse genutzt) */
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

interface FlameColorMode {
  isColorless: boolean;
  primaryColor: string;
  cssRgb: string;
  trailGlow: string;
  headMid: string;
  edgeTint: string;
}

function clampByte(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function resolveFlameColorMode(parent: HTMLElement | null, propColor?: string): FlameColorMode {
  const { isColorless, rawColor } = resolveColorlessState(parent, propColor);
  if (isColorless) {
    return {
      isColorless: true,
      primaryColor: '#f97316',
      cssRgb: '249, 115, 22',
      trailGlow: 'rgba(249, 115, 22, 0.55)',
      headMid: 'rgba(253, 186, 65, 0.72)',
      edgeTint: 'rgba(220, 38, 38, 0)',
    };
  }

  const palette = resolveWaterPalette(parent, rawColor);
  const [r, g, b] = palette.rgb;
  // Starkes Rot darf nicht nach Rosa/Weiß aufhellen -> warme tiefe Glut-Nuance statt +95/+85/+75
  const isWarmRed = r > 170 && r > g * 1.7 && r > b * 1.7;
  const trailGlow = isWarmRed
    ? `rgba(${clampByte(r)}, ${clampByte(Math.min(115, g + 42))}, ${clampByte(Math.max(12, b * 0.45))}, 0.52)`
    : `rgba(${r}, ${g}, ${b}, 0.5)`;
  const headMid = isWarmRed
    ? `rgba(255, 140, 48, 0.68)`
    : `rgba(${clampByte(r * 1.08 + 24)}, ${clampByte(g * 1.08 + 24)}, ${clampByte(b * 1.08 + 24)}, 0.6)`;

  return {
    isColorless: false,
    primaryColor: `rgb(${r}, ${g}, ${b})`,
    cssRgb: `${r}, ${g}, ${b}`,
    trailGlow,
    headMid,
    edgeTint: `rgba(${r}, ${g}, ${b}, 0)`,
  };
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

/**
 * Zeichnet eine sanft verjüngende, entlang des Umfangs ausfadende Schweif-Maske
 * (funktioniert konsistent sowohl auf Kreisen als auch auf breiten Rechtecken).
 */
function strokeTaperedTrailMask(
  targetCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pad: number,
  radius: number,
  shape: FrameShape,
  headT: number,
  tailSpan: number,
  maxLineWidth: number
) {
  const segments = 30;
  targetCtx.save();
  targetCtx.lineCap = 'round';
  targetCtx.lineJoin = 'round';

  for (let i = 0; i < segments; i++) {
    const f0 = i / segments;
    const f1 = (i + 1) / segments;
    const p0 = sampleFramePoint(headT - f0 * tailSpan, width, height, pad, radius, shape);
    const p1 = sampleFramePoint(headT - f1 * tailSpan, width, height, pad, radius, shape);

    // Kopf hell & kräftig, Ende nach ~45 % Pfadlänge sanft auf alpha = 0 und dünn auslaufend
    const fade = Math.pow(Math.max(0, 1 - f0), 1.75);
    if (fade <= 0.015) continue;

    targetCtx.strokeStyle = `rgba(255, 255, 255, ${fade * 0.96})`;
    targetCtx.lineWidth = Math.max(1.8, maxLineWidth * (0.22 + 0.78 * Math.pow(1 - f0, 0.85)));
    targetCtx.beginPath();
    targetCtx.moveTo(p0.x, p0.y);
    targetCtx.lineTo(p1.x, p1.y);
    targetCtx.stroke();
  }
  targetCtx.restore();
}

function drawTexturedFlameTrail(
  ctx: CanvasRenderingContext2D,
  offCanvas: HTMLCanvasElement,
  offCtx: CanvasRenderingContext2D,
  bandCanvas: HTMLCanvasElement,
  bandCtx: CanvasRenderingContext2D,
  maskCanvas: HTMLCanvasElement,
  maskCtx: CanvasRenderingContext2D,
  textures: LoadedFireTextures,
  bounds: {
    width: number;
    height: number;
    pad: number;
    radius: number;
    shape: FrameShape;
    scale: number;
    dpr: number;
  },
  time: number,
  headT: number,
  colorMode: FlameColorMode,
  reducedMotion: boolean,
  cachedOffEmbersPattern: CanvasPattern | null
) {
  const { embers, flames } = textures;
  const embersReady = Boolean(embers && embers.complete && embers.naturalWidth > 0);
  const flamesReady = Boolean(flames && flames.complete && flames.naturalWidth > 0);
  if (!embersReady && !flamesReady) return;

  const { width, height, pad, radius, shape, scale, dpr } = bounds;
  const maxBandWidth = (shape === 'circle' ? 10 : 11.5) * scale;
  const tailSpan = 0.44;
  const pw = Math.max(1, Math.round(width * dpr));
  const ph = Math.max(1, Math.round(height * dpr));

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

  // 1. Offscreen-Textur fein skaliert & moderat transparent aufbauen (0.35–0.6)
  offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  offCtx.globalCompositeOperation = 'source-over';
  offCtx.globalAlpha = 1;
  offCtx.clearRect(0, 0, width, height);

  offCtx.save();
  if (!colorMode.isColorless && 'filter' in offCtx) {
    offCtx.filter = 'grayscale(100%) contrast(1.42) brightness(1.08)';
  }

  const roamAngle = headT * Math.PI * 2;
  const driftX = reducedMotion ? 0 : Math.cos(roamAngle) * 24 + time * 24;
  const driftY = reducedMotion ? 0 : Math.sin(roamAngle) * 24 - time * 18;

  if (embersReady && cachedOffEmbersPattern) {
    cachedOffEmbersPattern.setTransform(
      new DOMMatrix().translate(driftX % 256, driftY % 256).scale(0.35, 0.35)
    );
    offCtx.globalAlpha = 0.54;
    offCtx.fillStyle = cachedOffEmbersPattern;
    offCtx.fillRect(0, 0, width, height);
  }

  if (flamesReady && flames) {
    offCtx.globalCompositeOperation = 'screen';
    offCtx.globalAlpha = 0.58;
    const waveOffset = reducedMotion ? 0 : Math.sin(time * 2.4 + roamAngle) * 9 * scale;
    const tileW = Math.max(40, width * 0.52);
    const tileH = Math.max(40, height * 0.68);
    offCtx.drawImage(flames, -6 + waveOffset, -4, tileW + 12, height + 8);
    offCtx.drawImage(flames, width - tileW - 6 - waveOffset * 0.7, height - tileH - 4, tileW + 12, tileH + 10);
  }
  offCtx.restore();

  // 2. Separate, weich verlaufende Schweif-Maske erstellen (kein gleichmäßig dicker Schlauch)
  maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.globalAlpha = 1;
  maskCtx.clearRect(0, 0, width, height);
  maskCtx.save();
  if ('filter' in maskCtx) {
    maskCtx.filter = `blur(${1.1 * scale}px)`;
  }
  strokeTaperedTrailMask(maskCtx, width, height, pad, radius, shape, headT, tailSpan, maxBandWidth);
  maskCtx.restore();

  // 3. Textur in die weiche Schweif-Maske stanzen (Zentrum hinter Test_Uwe bleibt 100 % leer!)
  bandCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bandCtx.globalCompositeOperation = 'source-over';
  bandCtx.globalAlpha = 1;
  bandCtx.clearRect(0, 0, width, height);
  bandCtx.drawImage(offCanvas, 0, 0, width, height);

  // Dezent einfärben (nur bei Swatch-Farbe; bei Rot kein Weiß-/Rosa-Stich!)
  if (!colorMode.isColorless) {
    bandCtx.save();
    bandCtx.globalCompositeOperation = 'source-atop';
    bandCtx.fillStyle = `rgba(${colorMode.cssRgb}, 0.46)`;
    bandCtx.fillRect(0, 0, width, height);
    bandCtx.restore();
  }

  bandCtx.save();
  bandCtx.globalCompositeOperation = 'destination-in';
  bandCtx.drawImage(maskCanvas, 0, 0, width, height);
  bandCtx.restore();

  // 4. Maskierten Schweif sauber auf das Haupt-Canvas legen (keine Kasten-Füllung, keine Doppelkontur)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = colorMode.isColorless ? 0.92 : 0.88;
  ctx.drawImage(bandCanvas, 0, 0, width, height);
  ctx.restore();

  // 4b. Leichte Glut-Dichte-Anhebung (+12–15 % Alpha) ausschließlich im ersten Drittel hinter dem Kopf
  // ohne den äußeren Glow zu verbreitern oder weißlich/rosa auszufransen
  maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.globalAlpha = 1;
  maskCtx.clearRect(0, 0, width, height);
  maskCtx.save();
  if ('filter' in maskCtx) {
    maskCtx.filter = `blur(${0.75 * scale}px)`;
  }
  strokeTaperedTrailMask(
    maskCtx,
    width,
    height,
    pad,
    radius,
    shape,
    headT,
    tailSpan * 0.36,
    maxBandWidth * 0.84
  );
  maskCtx.restore();

  bandCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bandCtx.globalCompositeOperation = 'source-over';
  bandCtx.globalAlpha = 1;
  bandCtx.clearRect(0, 0, width, height);
  bandCtx.drawImage(offCanvas, 0, 0, width, height);
  if (!colorMode.isColorless) {
    bandCtx.save();
    bandCtx.globalCompositeOperation = 'source-atop';
    bandCtx.fillStyle = `rgba(${colorMode.cssRgb}, 0.52)`;
    bandCtx.fillRect(0, 0, width, height);
    bandCtx.restore();
  }
  bandCtx.save();
  bandCtx.globalCompositeOperation = 'destination-in';
  bandCtx.drawImage(maskCanvas, 0, 0, width, height);
  bandCtx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = shape === 'circle' ? 0.14 : 0.16;
  ctx.drawImage(bandCanvas, 0, 0, width, height);
  ctx.restore();

  // 5. Feiner, ebenfalls verjüngender Glühkern direkt am Pfad (satte Farbe statt Rosa-Schlauch)
  const glowSegments = 22;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < glowSegments; i++) {
    const f0 = i / glowSegments;
    const f1 = (i + 1) / glowSegments;
    const p0 = sampleFramePoint(headT - f0 * (tailSpan * 0.82), width, height, pad, radius, shape);
    const p1 = sampleFramePoint(headT - f1 * (tailSpan * 0.82), width, height, pad, radius, shape);
    const fade = Math.pow(Math.max(0, 1 - f0), 2.1);
    if (fade <= 0.02) continue;

    ctx.strokeStyle = colorMode.trailGlow;
    ctx.globalAlpha = fade * 0.55;
    ctx.lineWidth = Math.max(1.2, maxBandWidth * 0.42 * (1 - f0 * 0.65));
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function WanderingFlameFrame({
  shape = 'rect',
  color,
  borderRadius = 14,
  compact = false,
  className = '',
}: WanderingFlameFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const bandCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<LoadedFireTextures>(
    getCachedFireTextures() ?? { embers: null, flames: null }
  );
  const renderOnceRef = useRef<(() => void) | null>(null);
  const frameShape: FrameShape = shape;

  // Texturen genau einmal laden (kein Reload bei ResizeObserver oder Re-Render)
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
    if (!ctx) return;

    const parent = canvas.parentElement;
    if (!parent) return;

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

    const margin = compact ? 16 : 28;
    const scale = compact ? 0.62 : 1;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cachedEmbersImg: HTMLImageElement | null = null;
    let cachedOffEmbersPattern: CanvasPattern | null = null;

    const ensureOffEmbersPattern = (img: HTMLImageElement) => {
      if (cachedEmbersImg !== img) {
        cachedEmbersImg = img;
        try {
          cachedOffEmbersPattern = offCtx.createPattern(img, 'repeat');
        } catch {
          cachedOffEmbersPattern = null;
        }
      }
    };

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

    const sparks: Spark[] = [];
    let animId = 0;
    let isDisposed = false;
    const startTime = performance.now();
    let lastNow = startTime;

    const drawFrame = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const colorMode = resolveFlameColorMode(parent, color);
      const { embers } = texturesRef.current;
      if (embers && embers.complete && embers.naturalWidth > 0) {
        ensureOffEmbersPattern(embers);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const pad = margin;
      const samples = frameShape === 'circle' ? 120 : 180;
      const headT = prefersReducedMotion ? 0.14 : (elapsed * 0.18) % 1;

      // 1. Dünne, glimmende Grundlinie (keine dicke Doppelkontur)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < samples; i++) {
        const t0 = i / samples;
        const t1 = (i + 1) / samples;
        const p0 = sampleFramePoint(t0, width, height, pad, borderRadius, frameShape);
        const p1 = sampleFramePoint(t1, width, height, pad, borderRadius, frameShape);
        const flicker =
          0.65 + 0.35 * Math.sin(elapsed * 8.5 + i * 0.45) * Math.cos(elapsed * 5.1 - i * 0.2);

        ctx.strokeStyle = colorMode.primaryColor;
        ctx.globalAlpha = 0.2 * flicker;
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();

      // 1b. Innenring bei circle-Avataren sauber auf --frame-color (bzw. warmes Orange bei farblos) abstimmen
      if (frameShape === 'circle') {
        const innerRx = Math.max(4, width / 2 - pad - 1 * scale);
        const innerRy = Math.max(4, height / 2 - pad - 1 * scale);
        const innerR = Math.min(innerRx, innerRy);
        ctx.save();
        ctx.strokeStyle = `rgba(${colorMode.cssRgb}, 0.45)`;
        ctx.lineWidth = Math.max(1.2, 1.8 * scale);
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, innerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Verjüngter, texturierter Flammen-Schweif entlang des Rahmens
      drawTexturedFlameTrail(
        ctx,
        offCanvas,
        offCtx,
        bandCanvas,
        bandCtx,
        maskCanvas,
        maskCtx,
        texturesRef.current,
        {
          width,
          height,
          pad,
          radius: borderRadius,
          shape: frameShape,
          scale,
          dpr,
        },
        elapsed,
        headT,
        colorMode,
        prefersReducedMotion,
        cachedOffEmbersPattern
      );

      // 3. Feine, züngelnde Flammen-Spitzen am Kopf/Schweif (ohne Rosa-Stich)
      const tailSpan = 0.38;
      const flameSteps = 44;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let s = 0; s <= flameSteps; s++) {
        const frac = s / flameSteps;
        const t = headT - frac * tailSpan;
        const pt = sampleFramePoint(t, width, height, pad, borderRadius, frameShape);
        const ptBack = sampleFramePoint(t - 0.01, width, height, pad, borderRadius, frameShape);
        const angle = Math.atan2(ptBack.y - pt.y, ptBack.x - pt.x);

        const n1 = Math.sin(elapsed * 15 - frac * 22 + s * 0.65);
        const n2 = Math.cos(elapsed * 10.5 + frac * 13 - s * 0.4);
        const flick = 0.4 + 0.6 * ((n1 + n2 + 2) / 4);
        const envelope = Math.pow(1 - frac, 1.35);

        const offsetOut = (0.8 + 8 * envelope) * flick * scale;
        const cx = pt.x + pt.nx * offsetOut + n1 * 1.1 * scale;
        const cy = pt.y + pt.ny * offsetOut - Math.abs(n2) * 1.8 * scale;

        const len = (6 + 13 * envelope) * flick * scale;
        const thick = (1.3 + 3.0 * envelope) * flick * scale;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle + n1 * 0.2);

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
        if (colorMode.isColorless) {
          if (frac < 0.16) {
            grad.addColorStop(0, 'rgba(255, 240, 180, 0.46)');
            grad.addColorStop(0.45, 'rgba(249, 115, 22, 0.34)');
            grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          } else if (frac < 0.56) {
            grad.addColorStop(0, 'rgba(249, 115, 22, 0.38)');
            grad.addColorStop(0.5, '#ea580c');
            grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
          } else {
            grad.addColorStop(0, 'rgba(185, 28, 28, 0.28)');
            grad.addColorStop(0.6, 'rgba(127, 29, 29, 0.12)');
            grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
          }
        } else {
          if (frac < 0.16) {
            grad.addColorStop(0, colorMode.headMid);
            grad.addColorStop(0.45, `rgba(${colorMode.cssRgb}, 0.38)`);
            grad.addColorStop(1, colorMode.edgeTint);
          } else if (frac < 0.58) {
            grad.addColorStop(0, `rgba(${colorMode.cssRgb}, 0.4)`);
            grad.addColorStop(0.55, colorMode.trailGlow);
            grad.addColorStop(1, colorMode.edgeTint);
          } else {
            grad.addColorStop(0, `rgba(${colorMode.cssRgb}, 0.22)`);
            grad.addColorStop(1, colorMode.edgeTint);
          }
        }

        ctx.fillStyle = grad;
        ctx.globalAlpha = Math.max(0, Math.pow(1 - frac, 1.3) * 0.44);
        ctx.beginPath();
        ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Kompakter, leuchtender Flammenkopf
      const headPt = sampleFramePoint(headT, width, height, pad, borderRadius, frameShape);
      const pulse = 1 + 0.12 * Math.sin(elapsed * 22);
      const headR = 10.5 * pulse * scale;
      const coreGrad = ctx.createRadialGradient(headPt.x, headPt.y, 0, headPt.x, headPt.y, headR);
      if (colorMode.isColorless) {
        coreGrad.addColorStop(0, 'rgba(255, 250, 225, 0.94)');
        coreGrad.addColorStop(0.28, 'rgba(251, 191, 36, 0.68)');
        coreGrad.addColorStop(0.6, 'rgba(234, 88, 12, 0.36)');
        coreGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      } else {
        coreGrad.addColorStop(0, 'rgba(255, 250, 235, 0.9)');
        coreGrad.addColorStop(0.26, colorMode.headMid);
        coreGrad.addColorStop(0.6, `rgba(${colorMode.cssRgb}, 0.42)`);
        coreGrad.addColorStop(1, colorMode.edgeTint);
      }

      ctx.fillStyle = coreGrad;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 5. Feine, aufsteigende Glut-Funken am Kopf
      if (!prefersReducedMotion && Math.random() < (compact ? 0.42 : 0.62)) {
        const sparkT = headT - Math.random() * 0.14;
        const sp = sampleFramePoint(sparkT, width, height, pad, borderRadius, frameShape);
        sparks.push({
          x: sp.x + (Math.random() - 0.5) * 5 * scale,
          y: sp.y + (Math.random() - 0.5) * 5 * scale,
          vx: (sp.nx * (12 + Math.random() * 22) + (Math.random() - 0.5) * 16) * scale,
          vy: (sp.ny * (10 + Math.random() * 20) - (10 + Math.random() * 18)) * scale,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.42,
          size: (1.0 + Math.random() * 1.4) * scale,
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
        ctx.strokeStyle =
          alpha > 0.58
            ? colorMode.isColorless
              ? '#fde68a'
              : colorMode.headMid
            : colorMode.primaryColor;
        ctx.globalAlpha = alpha * 0.88;
        ctx.lineWidth = Math.max(0.75, k.size * 0.62);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(k.x, k.y);
        ctx.lineTo(k.x - k.vx * 0.038, k.y - k.vy * 0.038);
        ctx.stroke();
        ctx.restore();
      }

      if (!prefersReducedMotion && !isDisposed) {
        animId = requestAnimationFrame(drawFrame);
      }
    };

    renderOnceRef.current = () => {
      if (isDisposed) return;
      drawFrame(performance.now());
    };

    animId = requestAnimationFrame(drawFrame);

    return () => {
      isDisposed = true;
      renderOnceRef.current = null;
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

export default WanderingFlameFrame;
