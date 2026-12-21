import React, { useEffect, useRef } from 'react';

export type BranchVariant = 'autumn' | 'cherry-blossom';

export interface BranchOverlayBackdropProps {
  visible: boolean;
  variant: BranchVariant;
  windIntensity?: number; // ~0.15 calm, 0.62 rain, 0.95 storm
  autumnWeight?: number; // 0..1 optional explicit weight for crossfade
  cherryBlossomWeight?: number; // 0..1 optional explicit weight for crossfade
}

const DEFAULT_BARK_TEXTURE_URL =
  'https://mrmtucopoztvjlis.public.blob.vercel-storage.com/Texturen/Baumstamm_Textur.jpeg';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

const BARK_TEXTURE_URL =
  viteEnv?.VITE_BARK_TEXTURE_URL?.trim() ||
  viteEnv?.VITE_TREE_TRUNK_TEXTURE_URL?.trim() ||
  DEFAULT_BARK_TEXTURE_URL;

let cachedBarkImage: HTMLImageElement | null = null;
let cachedBarkPromise: Promise<HTMLImageElement | null> | null = null;

function loadBarkTexture(): Promise<HTMLImageElement | null> {
  if (cachedBarkImage) {
    return Promise.resolve(cachedBarkImage);
  }
  if (cachedBarkPromise) {
    return cachedBarkPromise;
  }

  cachedBarkPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      cachedBarkImage = img;
      resolve(img);
    };
    img.onerror = () => {
      resolve(null);
    };
    img.src = BARK_TEXTURE_URL;
  });

  return cachedBarkPromise;
}

interface BranchPoint {
  x: number;
  y: number;
}

interface BranchSegment {
  p0: BranchPoint;
  c1: BranchPoint;
  c2: BranchPoint;
  p1: BranchPoint;
  w0: number;
  w1: number;
  depth: number;
  phaseOffset: number;
  patternAngle: number;
  patternScale: number;
  patternShiftX: number;
  patternShiftY: number;
  foliageT: number[]; // positions along segment (0..1) carrying clusters
}

interface FoliageCluster {
  x: number;
  y: number;
  size: number;
  angle: number;
  seed: number;
  isTip: boolean;
}

interface CornerBranchTree {
  side: 'left' | 'right';
  segments: BranchSegment[];
  clusters: FoliageCluster[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

function evalCubic(
  p0: BranchPoint,
  c1: BranchPoint,
  c2: BranchPoint,
  p1: BranchPoint,
  t: number
): BranchPoint {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * c1.x + 3 * mt * t2 * c2.x + t2 * t * p1.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * c1.y + 3 * mt * t2 * c2.y + t2 * t * p1.y,
  };
}

function evalCubicTangent(
  p0: BranchPoint,
  c1: BranchPoint,
  c2: BranchPoint,
  p1: BranchPoint,
  t: number
): BranchPoint {
  const mt = 1 - t;
  return {
    x:
      3 * mt * mt * (c1.x - p0.x) +
      6 * mt * t * (c2.x - c1.x) +
      3 * t * t * (p1.x - c2.x),
    y:
      3 * mt * mt * (c1.y - p0.y) +
      6 * mt * t * (c2.y - c1.y) +
      3 * t * t * (p1.y - c2.y),
  };
}

/**
 * Builds organically curved limbs anchored strictly in the upper-left or upper-right
 * corner zones so the central button column and lower viewport stay completely clear.
 */
function buildCornerBranches(width: number, height: number): CornerBranchTree[] {
  const isCompact = width < 640;
  // Keep limbs within outer corner margins so central UI buttons stay unobstructed
  const reachX = Math.min(width * (isCompact ? 0.34 : 0.27), isCompact ? 190 : 340);
  const reachY = Math.min(height * (isCompact ? 0.24 : 0.28), isCompact ? 175 : 250);
  const baseThick = clamp(Math.min(width, height) * 0.022, 11, 22);

  const trees: CornerBranchTree[] = [];

  for (const side of ['left', 'right'] as const) {
    const dir = side === 'left' ? 1 : -1;
    const anchorX = side === 'left' ? -18 : width + 18;
    const sideSeed = side === 'left' ? 101 : 307;

    const segments: BranchSegment[] = [];
    const clusters: FoliageCluster[] = [];

    const addSegment = (
      p0: BranchPoint,
      c1: BranchPoint,
      c2: BranchPoint,
      p1: BranchPoint,
      w0: number,
      w1: number,
      depth: number,
      idx: number,
      foliageT: number[],
      withTipCluster: boolean
    ) => {
      const seed = sideSeed + idx * 17.3;
      const seg: BranchSegment = {
        p0,
        c1,
        c2,
        p1,
        w0,
        w1,
        depth,
        phaseOffset: idx * 0.9 + (side === 'right' ? 1.7 : 0),
        patternAngle: (seededRand(seed) - 0.5) * 0.55 + Math.atan2(p1.y - p0.y, p1.x - p0.x) * 0.35,
        patternScale: 0.42 + seededRand(seed + 1) * 0.16,
        patternShiftX: seededRand(seed + 2) * 200,
        patternShiftY: seededRand(seed + 3) * 200,
        foliageT,
      };
      segments.push(seg);

      for (let i = 0; i < foliageT.length; i++) {
        const t = foliageT[i];
        const pt = evalCubic(p0, c1, c2, p1, t);
        const tan = evalCubicTangent(p0, c1, c2, p1, t);
        const len = Math.hypot(tan.x, tan.y) || 1;
        const offsetMag = (w0 * (1 - t) + w1 * t) * 0.55 + 4;
        const sign = i % 2 === 0 ? 1 : -1;
        clusters.push({
          x: pt.x + (-tan.y / len) * offsetMag * sign * 0.5,
          y: pt.y + (tan.x / len) * offsetMag * sign * 0.5,
          size: clamp((isCompact ? 11 : 14) + seededRand(seed + 10 + i) * 10 - depth * 1.4, 8, 22),
          angle: seededRand(seed + 20 + i) * Math.PI * 2,
          seed: seed + 30 + i * 7.1,
          isTip: false,
        });
      }

      if (withTipCluster) {
        clusters.push({
          x: p1.x,
          y: p1.y,
          size: clamp((isCompact ? 13 : 16) + seededRand(seed + 50) * 10, 10, 25),
          angle: seededRand(seed + 51) * Math.PI * 2,
          seed: seed + 60,
          isTip: true,
        });
      }
    };

    // Main sweeping upper bough
    const mainP0 = { x: anchorX, y: -12 + reachY * 0.08 };
    const mainC1 = { x: anchorX + dir * reachX * 0.34, y: reachY * 0.16 };
    const mainC2 = { x: anchorX + dir * reachX * 0.68, y: reachY * 0.36 };
    const mainP1 = { x: anchorX + dir * reachX * 0.94, y: reachY * 0.54 };
    addSegment(mainP0, mainC1, mainC2, mainP1, baseThick, baseThick * 0.28, 0, 1, [0.46, 0.72, 0.9], true);

    // Secondary drooping twig off upper bough
    const sub1Start = evalCubic(mainP0, mainC1, mainC2, mainP1, 0.42);
    const sub1P1 = {
      x: sub1Start.x + dir * reachX * 0.24,
      y: sub1Start.y + reachY * 0.44,
    };
    addSegment(
      sub1Start,
      { x: sub1Start.x + dir * reachX * 0.08, y: sub1Start.y + reachY * 0.16 },
      { x: sub1Start.x + dir * reachX * 0.14, y: sub1Start.y + reachY * 0.32 },
      sub1P1,
      baseThick * 0.5,
      baseThick * 0.14,
      1,
      2,
      [0.45, 0.75],
      true
    );

    // Fine twig branching slightly upward from main bough
    const sub2Start = evalCubic(mainP0, mainC1, mainC2, mainP1, 0.64);
    const sub2P1 = {
      x: sub2Start.x + dir * reachX * 0.26,
      y: Math.max(8, sub2Start.y - reachY * 0.22),
    };
    addSegment(
      sub2Start,
      { x: sub2Start.x + dir * reachX * 0.11, y: sub2Start.y - reachY * 0.05 },
      { x: sub2Start.x + dir * reachX * 0.19, y: sub2Start.y - reachY * 0.17 },
      sub2P1,
      baseThick * 0.34,
      baseThick * 0.1,
      1,
      3,
      [0.52, 0.8],
      true
    );

    // Lower secondary branch tucked along the far corner edge
    const lowP0 = { x: anchorX, y: reachY * 0.34 };
    const lowC1 = { x: anchorX + dir * reachX * 0.22, y: reachY * 0.46 };
    const lowC2 = { x: anchorX + dir * reachX * 0.4, y: reachY * 0.68 };
    const lowP1 = { x: anchorX + dir * reachX * 0.56, y: reachY * 0.84 };
    addSegment(lowP0, lowC1, lowC2, lowP1, baseThick * 0.74, baseThick * 0.2, 0, 4, [0.48, 0.76], true);

    // Tiny inner fork on lower branch
    const sub3Start = evalCubic(lowP0, lowC1, lowC2, lowP1, 0.52);
    const sub3P1 = {
      x: sub3Start.x + dir * reachX * 0.18,
      y: sub3Start.y + reachY * 0.18,
    };
    addSegment(
      sub3Start,
      { x: sub3Start.x + dir * reachX * 0.07, y: sub3Start.y + reachY * 0.04 },
      { x: sub3Start.x + dir * reachX * 0.13, y: sub3Start.y + reachY * 0.12 },
      sub3P1,
      baseThick * 0.26,
      baseThick * 0.08,
      2,
      5,
      [0.6],
      true
    );

    // Short framing twig near very top corner
    const topP0 = { x: anchorX + dir * reachX * 0.2, y: -14 };
    const topP1 = { x: anchorX + dir * reachX * 0.48, y: reachY * 0.18 };
    addSegment(
      topP0,
      { x: anchorX + dir * reachX * 0.29, y: reachY * 0.03 },
      { x: anchorX + dir * reachX * 0.39, y: reachY * 0.11 },
      topP1,
      baseThick * 0.38,
      baseThick * 0.1,
      1,
      6,
      [0.58],
      true
    );

    trees.push({ side, segments, clusters });
  }

  return trees;
}

/**
 * Draws a tapered cubic bezier limb segment as a filled ribbon polygon
 * so bark texture and edge shading follow the curvature without hard breaks.
 */
function traceTaperedSegment(ctx: CanvasRenderingContext2D, seg: BranchSegment, steps = 14) {
  const leftEdge: BranchPoint[] = [];
  const rightEdge: BranchPoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = evalCubic(seg.p0, seg.c1, seg.c2, seg.p1, t);
    const tan = evalCubicTangent(seg.p0, seg.c1, seg.c2, seg.p1, t);
    const len = Math.hypot(tan.x, tan.y) || 1;
    const nx = -tan.y / len;
    const ny = tan.x / len;
    // Slight organic pinch/curve taper
    const halfW = (seg.w0 * (1 - t) + seg.w1 * t) * 0.5;
    leftEdge.push({ x: pt.x + nx * halfW, y: pt.y + ny * halfW });
    rightEdge.push({ x: pt.x - nx * halfW, y: pt.y - ny * halfW });
  }

  ctx.beginPath();
  ctx.moveTo(leftEdge[0].x, leftEdge[0].y);
  for (let i = 1; i < leftEdge.length; i++) {
    ctx.lineTo(leftEdge[i].x, leftEdge[i].y);
  }
  for (let i = rightEdge.length - 1; i >= 0; i--) {
    ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
  }
  ctx.closePath();
}

const AUTUMN_LEAF_COLORS = [
  'rgba(182, 82, 42, 0.88)',
  'rgba(204, 118, 44, 0.86)',
  'rgba(156, 62, 38, 0.88)',
  'rgba(218, 152, 62, 0.82)',
  'rgba(138, 76, 46, 0.84)',
];

const BLOSSOM_PETAL_COLORS = [
  'rgba(255, 224, 234, 0.92)',
  'rgba(255, 200, 218, 0.88)',
  'rgba(248, 178, 204, 0.85)',
  'rgba(255, 240, 245, 0.90)',
];

function drawAutumnCluster(
  ctx: CanvasRenderingContext2D,
  cluster: FoliageCluster,
  alpha: number
) {
  if (alpha <= 0.01) return;
  const leafCount = cluster.isTip ? 6 : 4;
  ctx.save();
  ctx.translate(cluster.x, cluster.y);
  ctx.globalAlpha = alpha;

  for (let i = 0; i < leafCount; i++) {
    const r = cluster.seed + i * 3.7;
    const dist = cluster.size * (0.28 + seededRand(r) * 0.56);
    const theta = cluster.angle + (i / leafCount) * Math.PI * 2 + (seededRand(r + 1) - 0.5) * 0.45;
    const lx = Math.cos(theta) * dist;
    const ly = Math.sin(theta) * dist;
    const leafLen = cluster.size * (0.48 + seededRand(r + 2) * 0.28);
    const leafWid = leafLen * 0.52;
    const color = AUTUMN_LEAF_COLORS[Math.floor(seededRand(r + 3) * AUTUMN_LEAF_COLORS.length)];

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(theta + (seededRand(r + 4) - 0.5) * 0.5);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.35, 0);
    ctx.quadraticCurveTo(0, -leafWid, leafLen * 0.65, 0);
    ctx.quadraticCurveTo(0, leafWid, -leafLen * 0.35, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle central vein highlight
    ctx.strokeStyle = 'rgba(255, 214, 155, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-leafLen * 0.22, 0);
    ctx.lineTo(leafLen * 0.48, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawBlossomCluster(
  ctx: CanvasRenderingContext2D,
  cluster: FoliageCluster,
  alpha: number
) {
  if (alpha <= 0.01) return;
  const flowerCount = cluster.isTip ? 5 : 4;
  ctx.save();
  ctx.translate(cluster.x, cluster.y);
  ctx.globalAlpha = alpha;

  for (let i = 0; i < flowerCount; i++) {
    const r = cluster.seed + i * 5.3;
    const dist = cluster.size * (0.22 + seededRand(r) * 0.62);
    const theta = cluster.angle + (i / flowerCount) * Math.PI * 2 + (seededRand(r + 1) - 0.5) * 0.5;
    const fx = Math.cos(theta) * dist;
    const fy = Math.sin(theta) * dist;
    const petalR = cluster.size * (0.26 + seededRand(r + 2) * 0.14);
    const color = BLOSSOM_PETAL_COLORS[Math.floor(seededRand(r + 3) * BLOSSOM_PETAL_COLORS.length)];

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(seededRand(r + 4) * Math.PI);

    // Soft bloom halo behind blossom
    ctx.fillStyle = 'rgba(255, 212, 226, 0.20)';
    ctx.beginPath();
    ctx.arc(0, 0, petalR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Five delicate petals
    ctx.fillStyle = color;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      ctx.save();
      ctx.rotate(pa);
      ctx.beginPath();
      ctx.ellipse(petalR * 0.85, 0, petalR * 0.68, petalR * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warm stamen center
    ctx.fillStyle = 'rgba(244, 152, 178, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, petalR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export const BranchOverlayBackdrop: React.FC<BranchOverlayBackdropProps> = ({
  visible,
  variant,
  windIntensity = 0.25,
  autumnWeight,
  cherryBlossomWeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barkImgRef = useRef<HTMLImageElement | null>(cachedBarkImage);
  const patternRef = useRef<CanvasPattern | null>(null);
  const patternCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const patternImgRef = useRef<HTMLImageElement | null>(null);
  const treesRef = useRef<CornerBranchTree[]>([]);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const swayTimeRef = useRef(0);
  const reducedMotionRef = useRef(false);

  const targetAutumn =
    typeof autumnWeight === 'number'
      ? clamp(autumnWeight, 0, 1)
      : variant === 'autumn'
      ? 1
      : 0;
  const targetBlossom =
    typeof cherryBlossomWeight === 'number'
      ? clamp(cherryBlossomWeight, 0, 1)
      : variant === 'cherry-blossom'
      ? 1
      : 0;

  const propsRef = useRef({
    visible,
    windIntensity: clamp(windIntensity, 0, 1.4),
    targetAutumn,
    targetBlossom,
  });

  propsRef.current = {
    visible,
    windIntensity: clamp(windIntensity, 0, 1.4),
    targetAutumn,
    targetBlossom,
  };

  const weightsRef = useRef({
    autumn: targetAutumn,
    blossom: targetBlossom,
  });

  useEffect(() => {
    let active = true;
    loadBarkTexture().then((img) => {
      if (active && img) {
        barkImgRef.current = img;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    reducedMotionRef.current = media.matches;
    const onChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    media.addEventListener?.('change', onChange);
    return () => {
      media.removeEventListener?.('change', onChange);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (
        width !== sizeRef.current.width ||
        height !== sizeRef.current.height ||
        dpr !== sizeRef.current.dpr
      ) {
        sizeRef.current = { width, height, dpr };
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        treesRef.current = buildCornerBranches(width, height);
      }
    };

    updateSize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    resizeObserver?.observe(document.documentElement);
    window.addEventListener('resize', updateSize, { passive: true });

    let rafId = 0;
    let lastTs = performance.now();

    const getBarkPattern = (): CanvasPattern | null => {
      const img = barkImgRef.current;
      if (!img) return null;
      if (
        patternRef.current &&
        patternCtxRef.current === ctx &&
        patternImgRef.current === img
      ) {
        return patternRef.current;
      }
      try {
        const pat = ctx.createPattern(img, 'repeat');
        patternRef.current = pat;
        patternCtxRef.current = ctx;
        patternImgRef.current = img;
        return pat;
      } catch {
        return null;
      }
    };

    const drawFrame = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = clamp(rawDt, 0, 0.05);

      const { width, height, dpr } = sizeRef.current;
      const { visible: isVisible, windIntensity: wind, targetAutumn: tAutumn, targetBlossom: tBlossom } =
        propsRef.current;

      // Smoothly crossfade weights between autumn and cherry-blossom
      const blendRate = Math.min(1, dt * 3.5);
      weightsRef.current.autumn += (tAutumn - weightsRef.current.autumn) * blendRate;
      weightsRef.current.blossom += (tBlossom - weightsRef.current.blossom) * blendRate;

      const totalW = weightsRef.current.autumn + weightsRef.current.blossom;
      const normAutumn = totalW > 0.001 ? weightsRef.current.autumn / totalW : 0;
      const normBlossom = totalW > 0.001 ? weightsRef.current.blossom / totalW : 0;

      if (!reducedMotionRef.current) {
        swayTimeRef.current += dt * (0.72 + wind * 0.85);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (isVisible && totalW > 0.01 && treesRef.current.length > 0) {
        const pattern = getBarkPattern();
        const swayAmp = reducedMotionRef.current ? 0 : 0.012 + wind * 0.022;
        const swayTime = swayTimeRef.current;

        for (const tree of treesRef.current) {
          const anchorX = tree.side === 'left' ? -10 : width + 10;
          const anchorY = 12;
          const dir = tree.side === 'left' ? 1 : -1;
          const treeSway =
            Math.sin(swayTime + (tree.side === 'right' ? 1.35 : 0)) * swayAmp +
            Math.sin(swayTime * 1.9 + (tree.side === 'left' ? 0.6 : 2.1)) * swayAmp * 0.35;

          ctx.save();
          ctx.translate(anchorX, anchorY);
          ctx.rotate(treeSway * dir);
          ctx.translate(-anchorX, -anchorY);

          // Draw tapered branch segments with cached bark pattern or brown gradient fallback
          for (const seg of tree.segments) {
            ctx.save();
            traceTaperedSegment(ctx, seg);

            if (pattern) {
              if (typeof DOMMatrix !== 'undefined' && typeof pattern.setTransform === 'function') {
                try {
                  const mat = new DOMMatrix()
                    .translate(seg.patternShiftX, seg.patternShiftY)
                    .rotate((seg.patternAngle * 180) / Math.PI)
                    .scale(seg.patternScale, seg.patternScale);
                  pattern.setTransform(mat);
                } catch {
                  // Ignore pattern transform issues on older engines
                }
              }
              ctx.fillStyle = pattern;
            } else {
              const grad = ctx.createLinearGradient(seg.p0.x, seg.p0.y, seg.p1.x, seg.p1.y);
              grad.addColorStop(0, '#3b2b22');
              grad.addColorStop(0.55, '#4c382c');
              grad.addColorStop(1, '#2f221b');
              ctx.fillStyle = grad;
            }
            ctx.fill();

            // Subtle top-to-bottom tint to match variant mood & eliminate flat image look
            ctx.save();
            ctx.clip();
            const r = Math.round(52 * normAutumn + 86 * normBlossom);
            const g = Math.round(56 * normAutumn + 56 * normBlossom);
            const b = Math.round(62 * normAutumn + 52 * normBlossom);
            const a = 0.42 * normAutumn + 0.28 * normBlossom;
            ctx.globalCompositeOperation = 'multiply';
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
            ctx.fillRect(
              Math.min(seg.p0.x, seg.p1.x, seg.c1.x, seg.c2.x) - seg.w0,
              Math.min(seg.p0.y, seg.p1.y, seg.c1.y, seg.c2.y) - seg.w0,
              Math.abs(seg.p1.x - seg.p0.x) + seg.w0 * 4 + 80,
              Math.abs(seg.p1.y - seg.p0.y) + seg.w0 * 4 + 80
            );
            ctx.globalCompositeOperation = 'source-over';

            // Delicate lower shadow edge for 3D limb depth
            ctx.strokeStyle = 'rgba(18, 13, 12, 0.36)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();

            ctx.restore();
          }

          // Render autumn leaf clusters & cherry blossom clusters with live crossfade
          for (const cluster of tree.clusters) {
            if (weightsRef.current.autumn > 0.01) {
              drawAutumnCluster(ctx, cluster, clamp(weightsRef.current.autumn, 0, 1));
            }
            if (weightsRef.current.blossom > 0.01) {
              drawBlossomCluster(ctx, cluster, clamp(weightsRef.current.blossom, 0, 1));
            }
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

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

export default BranchOverlayBackdrop;
