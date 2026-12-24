import React, { useEffect, useRef } from 'react';
import { getCachedChristmasTextures, loadChristmasTextures } from '../utils/christmasTextures';
import { SurfaceRenderMode } from '../utils/surfaceUnlockUtils';

interface FirBaublesBgProps {
  color?: string;
  surface?: SurfaceRenderMode;
}

export interface BaubleSpot {
  x: number;
  y: number;
  rScale: number;
  rotationRad: number;
  opacity: number;
  phase: number;
  hangLen?: number;
}

function seededRand(index: number, salt: number): number {
  const raw = Math.sin((index + 1) * 12.9898 + (salt + 1) * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

function drawProceduralFirNeedles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, '#091f14');
  baseGrad.addColorStop(0.5, '#0f2d1d');
  baseGrad.addColorStop(1, '#07170f');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle evergreen needle strokes as natural fallback / depth
  const stepX = 18;
  const stepY = 14;
  ctx.lineCap = 'round';
  for (let y = -4; y < height + stepY; y += stepY) {
    for (let x = -4; x < width + stepX; x += stepX) {
      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const rand = seed - Math.floor(seed);
      const len = 7 + rand * 5;
      const angle = (rand - 0.5) * 1.4 + (x % 36 === 0 ? -0.55 : 0.55);
      ctx.strokeStyle =
        rand > 0.65
          ? 'rgba(34, 120, 68, 0.48)'
          : rand > 0.3
            ? 'rgba(20, 83, 45, 0.6)'
            : 'rgba(10, 48, 28, 0.72)';
      ctx.lineWidth = 1.2 + rand * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    }
  }
}

function drawBauble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colorHex: string,
  shimmer: number,
  hangLen = 0,
  rotationRad = 0,
  opacity = 1
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0.25, Math.min(1, opacity));
  ctx.translate(x, y);
  if (rotationRad !== 0) {
    ctx.rotate(rotationRad);
  }

  // Optional tiny hanging thread from top edge
  if (hangLen > 0) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    ctx.lineWidth = Math.max(0.8, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, -r - hangLen);
    ctx.lineTo(0, -r * 0.85);
    ctx.stroke();
  }

  // Calm soft ambient halo around bauble
  const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 2.15);
  halo.addColorStop(0, `${colorHex}${Math.round(58 + shimmer * 32).toString(16).padStart(2, '0')}`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.15, 0, Math.PI * 2);
  ctx.fill();

  // Gold metallic cap on top
  const capW = r * 0.62;
  const capH = r * 0.36;
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-capW / 2, -r - capH * 0.45, capW, capH);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(-capW * 0.3, -r - capH * 0.45, capW * 0.26, capH);

  // Glossy spherical bauble body
  const sphere = ctx.createRadialGradient(
    -r * 0.34,
    -r * 0.36,
    r * 0.08,
    0,
    0,
    r * 1.05
  );
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.24, colorHex);
  sphere.addColorStop(0.82, colorHex);
  sphere.addColorStop(1, '#09090b');

  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle dark rim to ground the bauble
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = Math.max(0.7, r * 0.11);
  ctx.stroke();

  // Specular highlight glint
  ctx.fillStyle = `rgba(255, 255, 255, ${0.65 + shimmer * 0.3})`;
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.28, r * 0.17, -0.65, 0, Math.PI * 2);
  ctx.fill();

  // Subtle decorative gold band across mid-equator
  ctx.strokeStyle = `rgba(254, 240, 138, ${0.28 + shimmer * 0.2})`;
  ctx.lineWidth = Math.max(0.6, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

export function generateBaubleSpots(
  surface: SurfaceRenderMode,
  width: number,
  height: number
): BaubleSpot[] {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  if (surface === 'column') {
    // Kompaktes Intervall für Customizer-Vorschau, ~185px (160–220px) auf hohen Live-Spalten
    const isCompactPreview = safeH < 240;
    const stepY = isCompactPreview ? 105 : 185;
    const padY = Math.min(26, Math.max(12, safeH * 0.08));
    const usableH = Math.max(1, safeH - padY * 2);
    const bandCount = Math.max(2, Math.round(usableH / stepY) + 1);
    const spots: BaubleSpot[] = [];

    for (let i = 0; i < bandCount; i++) {
      const t = bandCount === 1 ? 0.5 : i / (bandCount - 1);
      const baseY = padY + t * usableH;

      // Linke Flanke (zentrale Spur 24%–76% bleibt komplett frei für RND / #1 / Akt.)
      const leftJitterY = (seededRand(i, 1) - 0.5) * Math.min(26, stepY * 0.16);
      const leftXFrac = 0.09 + seededRand(i, 2) * 0.1; // 9%..19%
      spots.push({
        x: Math.max(7, Math.min(safeW * 0.22, safeW * leftXFrac)),
        y: Math.max(10, Math.min(safeH - 10, baseY + leftJitterY)),
        rScale: 0.74 + seededRand(i, 3) * 0.36,
        rotationRad: (seededRand(i, 4) - 0.5) * 0.44,
        opacity: 0.76 + seededRand(i, 5) * 0.22,
        phase: seededRand(i, 6) * Math.PI * 2,
        hangLen: i === 0 || seededRand(i, 7) > 0.6 ? 4 + Math.round(seededRand(i, 8) * 4) : 0,
      });

      // Rechte Flanke leicht vertikal versetzt für natürlichen Look
      const staggerY = i % 2 === 0 ? Math.min(34, stepY * 0.2) : -Math.min(34, stepY * 0.2);
      const rightJitterY = (seededRand(i, 9) - 0.5) * Math.min(22, stepY * 0.14);
      const rightXFrac = 0.81 + seededRand(i, 10) * 0.1; // 81%..91%
      spots.push({
        x: Math.min(safeW - 7, Math.max(safeW * 0.78, safeW * rightXFrac)),
        y: Math.max(10, Math.min(safeH - 10, baseY + staggerY + rightJitterY)),
        rScale: 0.72 + seededRand(i, 11) * 0.38,
        rotationRad: (seededRand(i, 12) - 0.5) * 0.44,
        opacity: 0.74 + seededRand(i, 13) * 0.24,
        phase: seededRand(i, 14) * Math.PI * 2,
        hangLen: i === 0 || seededRand(i, 15) > 0.6 ? 4 + Math.round(seededRand(i, 16) * 4) : 0,
      });
    }
    return spots;
  }

  if (surface === 'tableRow') {
    // Kompaktes Intervall für schmale Vorschau, ~215px (180–260px) für breite Championswieg-Zeilen
    const isCompactPreview = safeW < 420;
    const stepX = isCompactPreview ? 135 : 215;
    const padX = Math.min(30, Math.max(14, safeW * 0.035));
    const usableW = Math.max(1, safeW - padX * 2);
    const stationCount = Math.max(3, Math.round(usableW / stepX) + 1);
    const spots: BaubleSpot[] = [];

    for (let i = 0; i < stationCount; i++) {
      const t = stationCount === 1 ? 0.5 : i / (stationCount - 1);
      const jitterX = (seededRand(i, 21) - 0.5) * Math.min(36, stepX * 0.22);
      const x = Math.max(12, Math.min(safeW - 12, padX + t * usableW + jitterX));
      // Abwechselnd oberer / unterer Rand, damit Name, Rang und XP mittig sauber frei bleiben
      const isTop = i % 2 === 0;
      const yFrac = isTop
        ? 0.14 + seededRand(i, 22) * 0.12 // 14%..26%
        : 0.74 + seededRand(i, 23) * 0.12; // 74%..86%
      spots.push({
        x,
        y: Math.max(9, Math.min(safeH - 9, safeH * yFrac)),
        rScale: 0.72 + seededRand(i, 24) * 0.38,
        rotationRad: (seededRand(i, 25) - 0.5) * 0.42,
        opacity: 0.74 + seededRand(i, 26) * 0.24,
        phase: seededRand(i, 27) * Math.PI * 2,
        hangLen: isTop ? 4 + Math.round(seededRand(i, 28) * 4) : 0,
      });

      // Auf sehr breiten Zeilen zusätzliche kleine Begleitkugel am gegenüberliegenden Rand am Anfang/Ende
      if (i === 0 || i === stationCount - 1) {
        const oppTop = !isTop;
        const oppYFrac = oppTop
          ? 0.16 + seededRand(i, 29) * 0.1
          : 0.75 + seededRand(i, 30) * 0.1;
        const oppOffset = i === 0 ? 22 : -22;
        spots.push({
          x: Math.max(12, Math.min(safeW - 12, x + oppOffset)),
          y: Math.max(9, Math.min(safeH - 9, safeH * oppYFrac)),
          rScale: 0.66 + seededRand(i, 31) * 0.2,
          rotationRad: (seededRand(i, 32) - 0.5) * 0.38,
          opacity: 0.68 + seededRand(i, 33) * 0.22,
          phase: seededRand(i, 34) * Math.PI * 2,
          hangLen: oppTop ? 3 : 0,
        });
      }
    }
    return spots;
  }

  // nametag: keep middle clear for player name
  return [
    { x: safeW * 0.1, y: safeH * 0.34, rScale: 0.92, rotationRad: -0.1, opacity: 0.96, phase: 0.3, hangLen: 4 },
    { x: safeW * 0.2, y: safeH * 0.72, rScale: 0.72, rotationRad: 0.12, opacity: 0.84, phase: 2.0 },
    { x: safeW * 0.82, y: safeH * 0.7, rScale: 0.74, rotationRad: -0.11, opacity: 0.86, phase: 3.6 },
    { x: safeW * 0.91, y: safeH * 0.32, rScale: 0.92, rotationRad: 0.09, opacity: 0.96, phase: 4.9, hangLen: 4 },
  ];
}

export function FirBaublesBg({ color, surface = 'nametag' }: FirBaublesBgProps) {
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
    let needleImg: HTMLImageElement | null = getCachedChristmasTextures()?.needles || null;
    let needlePattern: CanvasPattern | null = null;
    let isDisposed = false;

    const rebuildPattern = () => {
      if (needleImg && needleImg.complete && needleImg.naturalWidth > 0) {
        needlePattern = ctx.createPattern(needleImg, 'repeat');
      } else {
        needlePattern = null;
      }
    };

    if (!needleImg) {
      loadChristmasTextures().then((loaded) => {
        if (isDisposed || !loaded.needles) return;
        needleImg = loaded.needles;
        rebuildPattern();
        if (prefersReducedMotion) draw(performance.now());
      });
    } else {
      rebuildPattern();
    }

    let spots: BaubleSpot[] = [];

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
      spots = generateBaubleSpots(surface, width, height);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);

    let animId = 0;
    const startTime = performance.now();

    const getTint = () => {
      if (color && color !== 'transparent' && color.toLowerCase() !== 'none') return color;
      const styles = getComputedStyle(parent);
      const fromVars =
        styles.getPropertyValue('--frame-color').trim() ||
        styles.getPropertyValue('--selected-color').trim() ||
        styles.getPropertyValue('--bg-color').trim() ||
        styles.getPropertyValue('--name-accent-color').trim();
      return fromVars && fromVars !== 'transparent' ? fromVars : '#dc2626';
    };

    const draw = (now: number) => {
      if (isDisposed || width <= 0 || height <= 0) {
        if (!isDisposed && !prefersReducedMotion) animId = requestAnimationFrame(draw);
        return;
      }
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) / 1000;
      const tint = getTint();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Existing fir needle texture as dark, natural base (procedural fallback if not yet loaded)
      if (needlePattern) {
        ctx.save();
        if (typeof needlePattern.setTransform === 'function') {
          const tileScale = surface === 'nametag' ? 0.34 : 0.45;
          needlePattern.setTransform(new DOMMatrix().scale(tileScale, tileScale));
        }
        ctx.fillStyle = needlePattern;
        ctx.fillRect(0, 0, width, height);
        // Dark evergreen tint to keep text/numbers crisp
        ctx.fillStyle = surface === 'nametag' ? 'rgba(6, 28, 16, 0.46)' : 'rgba(6, 28, 16, 0.48)';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      } else {
        drawProceduralFirNeedles(ctx, width, height);
      }

      // 2. Subtle festive vignette framing edges
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.16,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.68
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
      vig.addColorStop(1, 'rgba(2, 12, 8, 0.45)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      // 3. Small glossy Christmas baubles dynamically distributed along edges/flanks
      const baseR =
        surface === 'nametag'
          ? Math.max(4.0, Math.min(6.2, height * 0.22))
          : surface === 'column'
            ? Math.max(4.5, Math.min(7.5, Math.min(width, height) * 0.1))
            : Math.max(5.5, Math.min(8.8, height * 0.13));

      for (const spot of spots) {
        const shimmer = 0.5 + 0.5 * Math.sin(elapsed * 2.1 + spot.phase);
        const r = baseR * spot.rScale;
        drawBauble(
          ctx,
          spot.x,
          spot.y,
          r,
          tint,
          shimmer,
          spot.hangLen || 0,
          spot.rotationRad,
          spot.opacity
        );
      }

      // 4. Minimal calm twinkling frost sparkles scaled with surface dimensions
      const sparkleCount =
        surface === 'nametag'
          ? 4
          : surface === 'column'
            ? Math.max(6, Math.round(height / 140) * 2)
            : Math.max(6, Math.round(width / 135));
      for (let i = 0; i < sparkleCount; i++) {
        const sx =
          surface === 'column'
            ? width * (i % 2 === 0 ? 0.08 + seededRand(i, 41) * 0.1 : 0.82 + seededRand(i, 42) * 0.1)
            : width * ((i + 0.5) / sparkleCount);
        const sy =
          surface === 'column'
            ? height * ((i + 0.5) / sparkleCount)
            : height * (i % 2 === 0 ? 0.15 : 0.85);
        const pulse = Math.max(0, Math.sin(elapsed * 2.4 + i * 1.7));
        if (pulse > 0.35) {
          ctx.fillStyle = `rgba(254, 249, 195, ${(pulse - 0.35) * 0.82})`;
          ctx.beginPath();
          ctx.arc(sx, sy, surface === 'nametag' ? 1.1 : 1.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(draw);
      }
    };

    animId = requestAnimationFrame(draw);
    return () => {
      isDisposed = true;
      cancelAnimationFrame(animId);
      observer.disconnect();
    };
  }, [color, surface]);

  return (
    <>
      <div
        className="bw-bg-layer absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0 rounded-[inherit]"
        aria-hidden="true"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
      {surface === 'nametag' && (
        <div
          className="bw-bg-legibility-scrim absolute inset-0 w-full h-full pointer-events-none z-[5] rounded-[inherit]"
          aria-hidden="true"
        />
      )}
    </>
  );
}

export default FirBaublesBg;
