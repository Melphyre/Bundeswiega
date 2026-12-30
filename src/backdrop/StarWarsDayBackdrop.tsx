import React, { useEffect, useRef, useState } from 'react';

export type StarWarsEffectMode = 'duel' | 'blaster';

export type StarWarsBladeColorId = 'red' | 'blue' | 'green' | 'purple' | 'white';

export interface StarWarsBladeColor {
  id: StarWarsBladeColorId;
  label: string;
  main: string;
  core: string;
  glow: string;
}

export interface StarWarsColorPair {
  left: StarWarsBladeColor;
  right: StarWarsBladeColor;
}

const DEFAULT_BLOB_BASE = 'https://mrmtucopoztvjlis.public.blob.vercel-storage.com';

const viteEnv =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

export const STAR_WARS_BG_URL =
  viteEnv?.VITE_STAR_WARS_BG_URL?.trim() || `${DEFAULT_BLOB_BASE}/img/bg_4_20.jpeg`;

export const STAR_WARS_SWORD_URL =
  viteEnv?.VITE_STAR_WARS_SWORD_URL?.trim() || `${DEFAULT_BLOB_BASE}/img/Laser_sword.png`;

// Exact blade geometry measured from Laser_sword.png (1344 x 756 RGBA):
// Hilt occupies x = 90..480 (dark metallic); neutral white blade runs from emitter to tip.
const SWORD_ASPECT = 1344 / 756;
const BLADE_BASE_X = 0.368;
const BLADE_BASE_Y = 0.585;
const BLADE_TIP_X = 0.926;
const BLADE_TIP_Y = 0.225;
const BLADE_CLASH_T = 0.62;
const BLADE_CLASH_X = BLADE_BASE_X + (BLADE_TIP_X - BLADE_BASE_X) * BLADE_CLASH_T;
const BLADE_CLASH_Y = BLADE_BASE_Y + (BLADE_TIP_Y - BLADE_BASE_Y) * BLADE_CLASH_T;

export const STAR_WARS_BLADE_COLORS: StarWarsBladeColor[] = [
  { id: 'red', label: 'Rot', main: '#dc2626', core: '#ffe4e6', glow: '#ff2a3c' },
  { id: 'blue', label: 'Blau', main: '#2563eb', core: '#dbeafe', glow: '#22a8ff' },
  { id: 'green', label: 'Grün', main: '#16a34a', core: '#dcfce7', glow: '#10ff60' },
  { id: 'purple', label: 'Lila', main: '#7e22ce', core: '#f3e8ff', glow: '#c044ff' },
  { id: 'white', label: 'Weiß', main: '#e2e8f0', core: '#ffffff', glow: '#f8fafc' },
];

export function pickRandomLightsaberPair(
  rng: () => number = Math.random,
  allowIdentical = false
): StarWarsColorPair {
  const count = STAR_WARS_BLADE_COLORS.length;
  const leftIdx = Math.min(count - 1, Math.max(0, Math.floor(rng() * count)));
  const left = STAR_WARS_BLADE_COLORS[leftIdx];
  if (allowIdentical || count < 2) {
    const rightIdx = Math.min(count - 1, Math.max(0, Math.floor(rng() * count)));
    return { left, right: STAR_WARS_BLADE_COLORS[rightIdx] };
  }
  const offset = 1 + Math.min(count - 2, Math.max(0, Math.floor(rng() * (count - 1))));
  const right = STAR_WARS_BLADE_COLORS[(leftIdx + offset) % count];
  return { left, right };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const BLASTER_COLORS = [
  { main: '#ff4d2e', core: '#fff1e6', glow: '#fb923c' },
  { main: '#ef4444', core: '#fee2e2', glow: '#f87171' },
  { main: '#3b82f6', core: '#dbeafe', glow: '#38bdf8' },
  { main: '#22c55e', core: '#dcfce7', glow: '#4ade80' },
];

const MAX_DUELS = 4;
const MAX_SPARKS = 240;
const MAX_BOLTS = 28;
const DUEL_DURATION_MS = 1180;
const DUEL_IMPACT_MS = 260;
const DUEL_LOCK_END_MS = 700;

export function getStarWarsEffectMode(nowMs: number = Date.now()): StarWarsEffectMode {
  return Math.floor(nowMs / 60_000) % 2 === 0 ? 'duel' : 'blaster';
}

export function isInteractiveClickTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).closest !== 'function') return false;
  return Boolean(
    (target as HTMLElement).closest(
      'button, a, input, select, textarea, label, [role="button"], [role="dialog"], [aria-modal="true"], [data-no-starwars-effect]'
    )
  );
}

interface DuelInstance {
  cx: number;
  cy: number;
  startMs: number;
  swordWidth: number;
  pair: StarWarsColorPair;
  impactFired: boolean;
  seed: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface LaserBolt {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  speed: number;
  width: number;
  color: { main: string; core: string; glow: string };
  flashDone: boolean;
}

interface Props {
  visible: boolean;
  onModeChange?: (mode: StarWarsEffectMode) => void;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c;
}

export const StarWarsDayBackdrop: React.FC<Props> = ({
  visible,
  onModeChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swordImgRef = useRef<HTMLImageElement | null>(null);
  const [effectMode, setEffectMode] = useState<StarWarsEffectMode>(() => getStarWarsEffectMode());
  const effectModeRef = useRef<StarWarsEffectMode>(effectMode);
  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;

  const duelsRef = useRef<DuelInstance[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const boltsRef = useRef<LaserBolt[]>([]);
  const rafRef = useRef<number | null>(null);

  // Minute-aligned automatic rotation between duel and blaster modes
  useEffect(() => {
    if (!visible) {
      return;
    }

    const syncMode = () => {
      const next = getStarWarsEffectMode(Date.now());
      effectModeRef.current = next;
      setEffectMode(next);
      onModeChangeRef.current?.(next);
    };

    syncMode();

    let intervalId: number | null = null;
    const msUntilNextMinute = Math.max(200, 60_000 - (Date.now() % 60_000) + 40);
    const timeoutId = window.setTimeout(() => {
      syncMode();
      intervalId = window.setInterval(syncMode, 60_000);
    }, msUntilNextMinute);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [visible]);

  // Preload Laser_sword.png once active
  useEffect(() => {
    if (!visible || typeof Image === 'undefined') return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (!cancelled) {
        swordImgRef.current = img;
      }
    };
    img.src = STAR_WARS_SWORD_URL;
    return () => {
      cancelled = true;
    };
  }, [visible]);

  // Canvas animation & click interaction loop
  useEffect(() => {
    if (!visible) {
      duelsRef.current = [];
      sparksRef.current = [];
      boltsRef.current = [];
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const spawnSparks = (
      x: number,
      y: number,
      colors: string[],
      count: number,
      speedScale = 1
    ) => {
      const available = MAX_SPARKS - sparksRef.current.length;
      const toSpawn = Math.max(0, Math.min(count, available));
      if (toSpawn < count) {
        sparksRef.current.splice(0, Math.min(sparksRef.current.length, count - toSpawn));
      }
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (150 + Math.random() * 360) * speedScale;
        const color = colors[Math.floor(Math.random() * colors.length)];
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 70 * speedScale,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.46,
          size: 2 + Math.random() * 2.9,
          color,
        });
      }
    };

    // Pure Gaussian glow helper: draws the stroke offscreen in DPR-aligned screen space
    // and casts ONLY its soft blurred shadow onto (x1, y1)->(x2, y2) — exact under rotation,
    // scaleX(-1) mirroring, and Retina DPR, with zero sharp/pill-shaped outer stroke edge.
    const drawPureBlurredLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      lineWidth: number,
      blurPx: number,
      color: string,
      alpha: number,
      composite: GlobalCompositeOperation = 'screen'
    ) => {
      const OFFSCREEN_SHIFT = 4000;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = composite;
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.shadowColor = color;
      ctx.shadowBlur = blurPx * dpr;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = OFFSCREEN_SHIFT * dpr;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - OFFSCREEN_SHIFT);
      ctx.lineTo(x2, y2 - OFFSCREEN_SHIFT);
      ctx.stroke();
      ctx.restore();
    };

    const drawSwordWithPlasma = (
      swordWidth: number,
      color: StarWarsBladeColor,
      mirrored: boolean,
      cx: number,
      cy: number,
      offsetX: number,
      offsetY: number,
      tiltRad: number,
      alpha: number
    ) => {
      if (alpha <= 0.01) return;
      const swordHeight = swordWidth / SWORD_ASPECT;
      const bx = BLADE_BASE_X * swordWidth;
      const by = BLADE_BASE_Y * swordHeight;
      const tx = BLADE_TIP_X * swordWidth;
      const ty = BLADE_TIP_Y * swordHeight;
      const clashLocalX = BLADE_CLASH_X * swordWidth;
      const clashLocalY = BLADE_CLASH_Y * swordHeight;

      // Exact screen-space endpoints of the blade (matching translate -> scale(-1,1) -> rotate -> translate)
      const cos = Math.cos(tiltRad);
      const sin = Math.sin(tiltRad);
      const toScreen = (lx: number, ly: number): [number, number] => {
        const dx = lx - clashLocalX;
        const dy = ly - clashLocalY;
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        return [cx + offsetX + (mirrored ? -rx : rx), cy + offsetY + ry];
      };
      const [sbx, sby] = toScreen(bx, by);
      const [stx, sty] = toScreen(tx, ty);

      // 1) Rich double-stage soft Gaussian halo in screen space (strong hue, zero pill edge)
      const isWhite = color.id === 'white';
      const coreScale = Math.max(0.75, swordHeight / 170);
      const glowWide = hexToRgba(color.glow, isWhite ? 0.36 : 0.46);
      const glowMid = hexToRgba(color.main, isWhite ? 0.56 : 0.92);
      const glowTight = hexToRgba(color.glow, isWhite ? 0.72 : 1);

      // Wide low-opacity atmospheric fog
      drawPureBlurredLine(sbx, sby, stx, sty, 12.5 * coreScale, 54, glowWide, alpha * 0.65, 'screen');
      // Saturated mid halo
      drawPureBlurredLine(sbx, sby, stx, sty, 11.5 * coreScale, 28, glowMid, alpha * 0.92, isWhite ? 'screen' : 'lighter');
      // Tight vivid glow right around the blade
      drawPureBlurredLine(sbx, sby, stx, sty, 9.5 * coreScale, 13, glowTight, alpha * 0.96, 'screen');

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx + offsetX, cy + offsetY);
      if (mirrored) ctx.scale(-1, 1);
      ctx.rotate(tiltRad);
      ctx.translate(-clashLocalX, -clashLocalY);

      // 2) Crisp metallic hilt from Laser_sword.png (crop away white PNG blade to avoid double halo)
      const img = swordImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        const hiltCutRatio = BLADE_BASE_X + 0.008;
        const srcW = Math.floor(img.naturalWidth * hiltCutRatio);
        const dstW = swordWidth * hiltCutRatio;
        ctx.drawImage(img, 0, 0, srcW, img.naturalHeight, 0, 0, dstW, swordHeight);
      } else {
        ctx.save();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = Math.max(7, swordHeight * 0.075);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(swordWidth * 0.09, swordHeight * 0.76);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.restore();
      }

      // 3) Saturated colored plasma mantle (normal blend keeps hue bold over bright stars)
      ctx.save();
      ctx.lineCap = 'round';

      // Subtle colored emitter flare anchoring blade into the metallic hilt
      const emitterR = Math.max(10, swordHeight * 0.11);
      const emitterGrad = ctx.createRadialGradient(bx, by, 0, bx, by, emitterR);
      emitterGrad.addColorStop(0, `rgba(255, 255, 255, ${0.72 * alpha})`);
      emitterGrad.addColorStop(0.32, hexToRgba(color.glow, 0.7 * alpha));
      emitterGrad.addColorStop(1, hexToRgba(color.main, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = emitterGrad;
      ctx.beginPath();
      ctx.arc(bx, by, emitterR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rich colored outer blade sheath (wider so green/purple/red/blue stay unmistakable)
      ctx.shadowColor = color.glow;
      ctx.shadowBlur = 11 * dpr;
      ctx.strokeStyle = color.glow;
      ctx.lineWidth = Math.max(6.8, swordHeight * 0.052);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Deeper saturated inner sheath for extra color density along the blade
      ctx.shadowColor = color.main;
      ctx.shadowBlur = 4 * dpr;
      ctx.strokeStyle = color.main;
      ctx.lineWidth = Math.max(4.6, swordHeight * 0.036);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Narrower white-hot core so blade color dominates instead of bleaching out
      ctx.globalAlpha = alpha * (isWhite ? 1 : 0.92);
      ctx.shadowColor = color.core;
      ctx.shadowBlur = 2.5 * dpr;
      ctx.strokeStyle = isWhite ? '#ffffff' : color.core;
      ctx.lineWidth = Math.max(2, swordHeight * 0.015);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.restore();

      ctx.restore();
    };

    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const now = performance.now();

      ctx.clearRect(0, 0, width, height);

      // 1) Render lightsaber duels
      const duels = duelsRef.current;
      for (let i = duels.length - 1; i >= 0; i--) {
        const d = duels[i];
        const age = now - d.startMs;
        if (age >= DUEL_DURATION_MS) {
          duels.splice(i, 1);
          continue;
        }

        let slidePx = 0;
        let tiltExtra = 0;
        let alpha = 1;
        let jitterX = 0;
        let jitterY = 0;

        if (age < DUEL_IMPACT_MS) {
          const p = easeOutCubic(age / DUEL_IMPACT_MS);
          slidePx = (1 - p) * Math.min(360, width * 0.34);
          tiltExtra = (1 - p) * -0.22;
          alpha = Math.min(1, 0.28 + p * 0.82);
        } else if (age < DUEL_LOCK_END_MS) {
          const lockT = (age - DUEL_IMPACT_MS) / (DUEL_LOCK_END_MS - DUEL_IMPACT_MS);
          if (!d.impactFired) {
            d.impactFired = true;
            spawnSparks(
              d.cx,
              d.cy,
              [
                '#ffffff',
                '#fef08a',
                '#ffffff',
                d.pair.left.glow,
                d.pair.right.glow,
                d.pair.left.main,
                d.pair.right.main,
              ],
              40,
              1.1
            );
          }
          const vib = (1 - lockT * 0.45) * 2.2;
          jitterX = Math.sin(age * 0.085 + d.seed) * vib;
          jitterY = Math.cos(age * 0.11 + d.seed) * vib;
          tiltExtra = Math.sin(lockT * Math.PI) * 0.06;
        } else {
          const f = easeInCubic((age - DUEL_LOCK_END_MS) / (DUEL_DURATION_MS - DUEL_LOCK_END_MS));
          slidePx = f * Math.min(90, width * 0.08);
          tiltExtra = f * -0.14;
          alpha = 1 - f;
        }

        const baseTilt = -0.24 + tiltExtra;
        drawSwordWithPlasma(
          d.swordWidth,
          d.pair.left,
          false,
          d.cx,
          d.cy,
          -slidePx + jitterX,
          jitterY,
          baseTilt,
          alpha
        );
        drawSwordWithPlasma(
          d.swordWidth,
          d.pair.right,
          true,
          d.cx,
          d.cy,
          slidePx - jitterX,
          -jitterY,
          baseTilt,
          alpha
        );

        // Damped cinema impact flash (quick crisp peak & fast decay so colors stay vivid)
        if (age >= DUEL_IMPACT_MS && age < DUEL_IMPACT_MS + 320) {
          const ft = (age - DUEL_IMPACT_MS) / 320;
          const flashAlpha = Math.pow(1 - ft, 2.65) * 0.8;
          const flashR = 24 + ft * 80;
          const grad = ctx.createRadialGradient(d.cx, d.cy, 0, d.cx, d.cy, flashR);
          grad.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
          grad.addColorStop(0.18, `rgba(254, 240, 138, ${flashAlpha * 0.72})`);
          grad.addColorStop(0.45, hexToRgba(d.pair.left.glow, flashAlpha * 0.34));
          grad.addColorStop(0.75, hexToRgba(d.pair.right.glow, flashAlpha * 0.16));
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, flashR, 0, Math.PI * 2);
          ctx.fill();

          // Brief soft horizontal glint fading cleanly into both blade hues
          const flareLen = 36 + ft * 68;
          const flareH = Math.max(1.5, (1 - ft) * 7.5);
          const flareGrad = ctx.createLinearGradient(d.cx - flareLen, d.cy, d.cx + flareLen, d.cy);
          flareGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          flareGrad.addColorStop(0.42, `rgba(255, 255, 255, ${flashAlpha * 0.32})`);
          flareGrad.addColorStop(0.5, `rgba(255, 255, 255, ${flashAlpha * 0.85})`);
          flareGrad.addColorStop(0.58, `rgba(255, 255, 255, ${flashAlpha * 0.32})`);
          flareGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = flareGrad;
          ctx.beginPath();
          ctx.ellipse(d.cx, d.cy, flareLen, flareH, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2) Render laser bolts shooting deep into space (soft Gaussian glow, no pill rim)
      const bolts = boltsRef.current;
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.progress += b.speed * dt;
        if (b.progress >= 1) {
          if (!b.flashDone) {
            b.flashDone = true;
            spawnSparks(b.targetX, b.targetY, ['#ffffff', b.color.glow], 8, 0.36);
          }
          bolts.splice(i, 1);
          continue;
        }

        const easeHead = 1 - Math.pow(1 - b.progress, 2.25);
        const tailProgress = Math.max(0, b.progress - 0.14 * (1 - b.progress * 0.65));
        const easeTail = 1 - Math.pow(1 - tailProgress, 2.25);

        const hx = b.startX + (b.targetX - b.startX) * easeHead;
        const hy = b.startY + (b.targetY - b.startY) * easeHead;
        const tx = b.startX + (b.targetX - b.startX) * easeTail;
        const ty = b.startY + (b.targetY - b.startY) * easeTail;

        const depthScale = Math.max(0.14, 1 - easeHead * 0.86);
        const boltAlpha = b.progress > 0.82 ? (1 - b.progress) / 0.18 : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';

        drawPureBlurredLine(
          tx,
          ty,
          hx,
          hy,
          Math.max(2, b.width * 1.4 * depthScale),
          Math.max(8, 22 * depthScale),
          hexToRgba(b.color.glow, 0.85),
          boltAlpha * 0.9
        );

        ctx.globalAlpha = boltAlpha;
        ctx.shadowColor = b.color.glow;
        ctx.shadowBlur = Math.max(4, 9 * depthScale);
        ctx.strokeStyle = b.color.main;
        ctx.lineWidth = Math.max(1.2, b.width * 1.05 * depthScale);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.8, b.width * 0.5 * depthScale);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        ctx.restore();
      }

      // 3) Render high-contrast sparks with gravity and motion streaks
      const sparks = sparksRef.current;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const prevX = s.x;
        const prevY = s.y;
        s.vy += 420 * dt;
        s.vx *= 1 - 1.5 * dt;
        s.vy *= 1 - 0.75 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const lifeT = s.life / s.maxLife;
        const alpha = Math.pow(1 - lifeT, 1.25);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(1.1, s.size * (1 - lifeT * 0.48));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        ctx.restore();
      }

      if (duels.length > 0 || bolts.length > 0 || sparks.length > 0) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
      }
    };

    const ensureLoop = () => {
      if (rafRef.current === null) {
        lastTs = performance.now();
        rafRef.current = requestAnimationFrame(frame);
      }
    };

    const triggerDuel = (rawX: number, rawY: number) => {
      const marginX = Math.min(110, width * 0.14);
      const marginY = Math.min(110, height * 0.14);
      const cx = Math.max(marginX, Math.min(width - marginX, rawX));
      const cy = Math.max(marginY, Math.min(height - marginY, rawY));
      const pair = pickRandomLightsaberPair(Math.random, false);

      const swordWidth = Math.max(190, Math.min(340, Math.min(width, height) * 0.36));
      if (duelsRef.current.length >= MAX_DUELS) {
        duelsRef.current.shift();
      }
      duelsRef.current.push({
        cx,
        cy,
        startMs: performance.now(),
        swordWidth,
        pair,
        impactFired: false,
        seed: Math.random() * Math.PI * 2,
      });
      ensureLoop();
    };

    const triggerBlaster = (rawX: number, rawY: number) => {
      const useWarm = Math.random() < 0.55;
      const palette = useWarm ? BLASTER_COLORS.slice(0, 2) : BLASTER_COLORS.slice(2, 4);
      const boltCount = 2 + (Math.random() < 0.5 ? 1 : 0);

      const vanishX = rawX * 0.52 + width * 0.48;
      const vanishY = rawY * 0.52 + height * 0.42;

      for (let i = 0; i < boltCount; i++) {
        if (boltsRef.current.length >= MAX_BOLTS) {
          boltsRef.current.shift();
        }
        const fromLeft = i % 2 === 0;
        const startX = fromLeft
          ? Math.max(-20, rawX - 110 - Math.random() * 140)
          : Math.min(width + 20, rawX + 110 + Math.random() * 140);
        const startY = Math.min(height + 24, rawY + 95 + Math.random() * 140);
        const jitterX = (Math.random() - 0.5) * 70;
        const jitterY = (Math.random() - 0.5) * 44;

        boltsRef.current.push({
          startX,
          startY,
          targetX: vanishX + jitterX,
          targetY: vanishY + jitterY,
          progress: i * 0.04,
          speed: 1.45 + Math.random() * 0.45,
          width: 4.4 + Math.random() * 1.8,
          color: palette[Math.floor(Math.random() * palette.length)],
          flashDone: false,
        });
      }
      ensureLoop();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (motionQuery?.matches) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (isInteractiveClickTarget(e.target)) return;

      if (effectModeRef.current === 'duel') {
        triggerDuel(e.clientX, e.clientY);
      } else {
        triggerBlaster(e.clientX, e.clientY);
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onPointerDown);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      duelsRef.current = [];
      sparksRef.current = [];
      boltsRef.current = [];
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      {/* Hintergrundbild bg_4_20.jpeg klar & kontrastreich mit sanfter Rand-Vignette */}
      <div className="pointer-events-none fixed inset-0 z-[1] overflow-hidden bg-slate-950/30">
        <img
          src={STAR_WARS_BG_URL}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="star-wars-bg-photo h-full w-full object-cover object-center opacity-80 transition-opacity duration-700"
        />
        <div className="star-wars-bg-vignette absolute inset-0" />
      </div>

      {/* Interaktive Effekt-Ebene (Lichtschwert-Duell & Laserschüsse ins All) */}
      <canvas
        ref={canvasRef}
        data-star-wars-mode={effectMode}
        className="pointer-events-none fixed inset-0 z-[30]"
      />
    </div>
  );
};
