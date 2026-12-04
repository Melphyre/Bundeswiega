import React, { useEffect, useRef } from 'react';
import { SeasonThemeId } from '../types/seasonal';
import { resolveSkyCycleState } from '../utils/skyCycle';

interface Props {
  theme: SeasonThemeId;
  auroraActive: boolean;
  rainActive?: boolean;
  snowGroundActive?: boolean;
  snowDriftEnabled?: boolean;
  isDarkMode: boolean;
  enabled?: boolean;
  referenceDate?: Date;
}

interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  rotation: number;
  vRot: number;
  phase: number;
  color: string;
  secondaryColor?: string;
  kind: string;
  leafShape?: 'maple' | 'oak' | 'birch' | 'beech';
  life: number;
  maxLife: number;
  targetY?: number;
}

type AuroraPaletteMode = 'green_red_mix' | 'mostly_green' | 'mostly_red';

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getDailyAuroraPaletteMode(date: Date): AuroraPaletteMode {
  const daySeed =
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const r = seededUnit(daySeed * 37 + 11);
  if (r < 0.5) return 'green_red_mix';
  if (r < 0.75) return 'mostly_green';
  return 'mostly_red';
}

function hashDateToSeed(date: Date): number {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const key = `${date.getFullYear()}-${m}-${d}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

// Erlaubte Ecken für Overlays (NIEMALS oben rechts, da dort Sonne/Mond sitzen!):
// 0 = oben links, 1 = unten links, 2 = unten rechts
type AllowedCorner = 0 | 1 | 2;

function pickDailyCorners(seed: number, count: number): AllowedCorner[] {
  const all: AllowedCorner[] = [0, 1, 2];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(seededRand(seed + 401 + i * 19) * (i + 1));
    const tmp = all[i];
    all[i] = all[j];
    all[j] = tmp;
  }
  return all.slice(0, Math.min(count, all.length));
}

function drawHalloweenWeb(
  ctx: CanvasRenderingContext2D,
  corner: AllowedCorner,
  width: number,
  height: number,
  size: number,
  isDarkMode: boolean,
  seed: number
) {
  const ox = corner === 2 ? width : 0;
  const oy = corner === 0 ? 0 : height;
  const startAngle =
    corner === 0
      ? 0
      : corner === 1
        ? -Math.PI / 2
        : Math.PI;
  const sweep = Math.PI / 2;

  ctx.save();
  ctx.strokeStyle = isDarkMode
    ? 'rgba(226, 232, 240, 0.24)'
    : 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1.15;

  const spokes = 6 + Math.floor(seededRand(seed + 11) * 3);
  const angles: number[] = [];
  for (let i = 0; i <= spokes; i++) {
    const jitter = i === 0 || i === spokes ? 0 : (seededRand(seed + 30 + i) - 0.5) * 0.08;
    const a = startAngle + (i / spokes) * sweep + jitter;
    angles.push(a);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(a) * size, oy + Math.sin(a) * size);
    ctx.stroke();
  }

  const rings = 4 + Math.floor(seededRand(seed + 17) * 2);
  for (let rIdx = 1; rIdx <= rings; rIdx++) {
    const r = (size * rIdx) / (rings + 0.35);
    ctx.beginPath();
    for (let i = 0; i < angles.length; i++) {
      const a1 = angles[i];
      const x1 = ox + Math.cos(a1) * r;
      const y1 = oy + Math.sin(a1) * r;
      if (i === 0) {
        ctx.moveTo(x1, y1);
      } else {
        const aPrev = angles[i - 1];
        const midA = (aPrev + a1) * 0.5;
        const sagR = r * 0.88;
        const cx = ox + Math.cos(midA) * sagR;
        const cy = oy + Math.sin(midA) * sagR;
        ctx.quadraticCurveTo(cx, cy, x1, y1);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawCornerBranch(
  ctx: CanvasRenderingContext2D,
  corner: AllowedCorner,
  width: number,
  height: number,
  length: number,
  barkColor: string,
  blossomColors: string[],
  seed: number,
  isLeafStyle: boolean
) {
  const ox = corner === 2 ? width : 0;
  const oy = corner === 0 ? 0 : height;
  const dirX = corner === 2 ? -1 : 1;
  const dirY = corner === 0 ? 1 : -1;

  ctx.save();
  ctx.strokeStyle = barkColor;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;

  const endX = ox + dirX * length * (0.85 + seededRand(seed + 3) * 0.2);
  const endY = oy + dirY * length * (0.42 + seededRand(seed + 5) * 0.2);
  const cpX = ox + dirX * length * 0.45;
  const cpY = oy + dirY * length * 0.14;

  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.quadraticCurveTo(cpX, cpY, endX, endY);
  ctx.stroke();

  // Seitenzweige
  const twigs = 3;
  const nodes: Array<{ x: number; y: number }> = [];
  for (let i = 1; i <= twigs; i++) {
    const t = i / (twigs + 0.5);
    const bx = (1 - t) * (1 - t) * ox + 2 * (1 - t) * t * cpX + t * t * endX;
    const by = (1 - t) * (1 - t) * oy + 2 * (1 - t) * t * cpY + t * t * endY;
    const tx = bx + dirX * (26 + seededRand(seed + i * 19) * 28);
    const ty = by + dirY * ((i % 2 === 0 ? 1 : -0.4) * (18 + seededRand(seed + i * 29) * 22));
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    nodes.push({ x: bx, y: by }, { x: tx, y: ty });
  }
  nodes.push({ x: endX, y: endY });

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const cluster = 2 + Math.floor(seededRand(seed + 90 + i) * 3);
    for (let k = 0; k < cluster; k++) {
      const px = node.x + (seededRand(seed + 200 + i * 7 + k) - 0.5) * 20;
      const py = node.y + (seededRand(seed + 300 + i * 7 + k) - 0.5) * 18;
      const r = 3.5 + seededRand(seed + 400 + i * 7 + k) * 3.5;
      ctx.fillStyle = blossomColors[(i + k) % blossomColors.length];
      ctx.beginPath();
      if (isLeafStyle) {
        ctx.ellipse(px, py, r * 1.35, r * 0.72, seededRand(seed + k) * Math.PI, 0, Math.PI * 2);
      } else {
        ctx.arc(px, py, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCornerGarlandOrBunting(
  ctx: CanvasRenderingContext2D,
  corner: AllowedCorner,
  width: number,
  height: number,
  span: number,
  colors: string[],
  isChristmas: boolean,
  seed: number,
  isDarkMode: boolean
) {
  // Nur obere linke Ecke oder untere Ecken – niemals oben rechts!
  const isTop = corner === 0;
  const x0 = corner === 2 ? width - span : 0;
  const x1 = corner === 2 ? width : span;
  const y0 = isTop ? 8 : height - 6;
  const y1 = isTop ? 10 : height - 8;
  const sagY = isTop ? 36 + seededRand(seed + 12) * 18 : height - 28 - seededRand(seed + 12) * 14;

  ctx.save();
  ctx.strokeStyle = isChristmas
    ? isDarkMode
      ? '#166534'
      : '#14532d'
    : isDarkMode
      ? 'rgba(226, 232, 240, 0.55)'
      : 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = isChristmas ? 4 : 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, sagY, x1, y1);
  ctx.stroke();

  const items = 7;
  for (let i = 1; i < items; i++) {
    const t = i / items;
    const gx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) * 0.5) + t * t * x1;
    const gy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * sagY + t * t * y1;
    const c = colors[(i + Math.floor(seededRand(seed + i * 7) * colors.length)) % colors.length];
    ctx.fillStyle = c;
    if (isChristmas) {
      ctx.beginPath();
      ctx.arc(gx, gy + (isTop ? 5 : -5), 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(gx - 6, gy);
      ctx.lineTo(gx + 6, gy);
      ctx.lineTo(gx, gy + (isTop ? 13 : -13));
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

const drawSeasonalFixedGround = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: SeasonThemeId,
  isDarkMode: boolean,
  isMobile: boolean,
  referenceDate: Date
) => {
  if (theme === 'none') return;
  const seed = hashDateToSeed(referenceDate);
  const corners = pickDailyCorners(seed, isMobile ? 1 : 2);

  ctx.save();

  if (theme === 'halloween') {
    const webCorners = pickDailyCorners(seed + 17, isMobile ? 1 : 2);
    for (let i = 0; i < webCorners.length; i++) {
      const size = (isMobile ? 95 : 145) + seededRand(seed + 61 + i) * 45;
      drawHalloweenWeb(ctx, webCorners[i], width, height, size, isDarkMode, seed + i * 97);
    }

    // Flache gruselige Hügel-/Zaun-Silhouette ganz unten
    ctx.fillStyle = isDarkMode ? 'rgba(15, 23, 42, 0.72)' : 'rgba(30, 41, 59, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    const step = isMobile ? 18 : 14;
    for (let x = 0; x <= width + step; x += step) {
      const hill =
        10 +
        Math.sin(x * 0.008 + seededRand(seed + 4) * 6) * 7 +
        Math.cos(x * 0.019 + seededRand(seed + 8) * 6) * 4;
      ctx.lineTo(x, height - hill);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'sakura') {
    const branchCorners = pickDailyCorners(seed + 23, isMobile ? 1 : 2);
    const blossomPalette = isDarkMode
      ? ['rgba(251, 207, 232, 0.78)', 'rgba(244, 114, 182, 0.72)', 'rgba(253, 242, 248, 0.78)']
      : ['rgba(236, 72, 153, 0.75)', 'rgba(244, 114, 182, 0.78)', 'rgba(251, 207, 232, 0.9)'];
    for (let i = 0; i < branchCorners.length; i++) {
      drawCornerBranch(
        ctx,
        branchCorners[i],
        width,
        height,
        isMobile ? 105 : 155,
        isDarkMode ? 'rgba(120, 53, 15, 0.65)' : 'rgba(87, 45, 28, 0.72)',
        blossomPalette,
        seed + i * 53,
        false
      );
    }
    // Sanfter Frühlings-Wiesenstreifen unten
    ctx.fillStyle = isDarkMode ? 'rgba(20, 83, 45, 0.45)' : 'rgba(22, 163, 74, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 16; x += 16) {
      const h = 12 + Math.sin(x * 0.007 + seededRand(seed + 5) * 6) * 6;
      ctx.lineTo(x, height - h);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'autumn') {
    const branchCorners = pickDailyCorners(seed + 31, isMobile ? 1 : 2);
    const leafPalette = isDarkMode
      ? ['rgba(245, 158, 11, 0.8)', 'rgba(234, 88, 12, 0.78)', 'rgba(220, 38, 38, 0.75)']
      : ['rgba(217, 119, 6, 0.85)', 'rgba(234, 88, 12, 0.8)', 'rgba(185, 28, 28, 0.78)'];
    for (let i = 0; i < branchCorners.length; i++) {
      drawCornerBranch(
        ctx,
        branchCorners[i],
        width,
        height,
        isMobile ? 105 : 150,
        isDarkMode ? 'rgba(92, 51, 23, 0.7)' : 'rgba(69, 26, 3, 0.72)',
        leafPalette,
        seed + i * 71,
        true
      );
    }
    ctx.fillStyle = isDarkMode ? 'rgba(120, 53, 15, 0.42)' : 'rgba(180, 83, 9, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 16; x += 16) {
      const h = 12 + Math.sin(x * 0.009 + seededRand(seed + 9) * 6) * 7;
      ctx.lineTo(x, height - h);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'carnival') {
    const buntColors = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
    for (let i = 0; i < corners.length; i++) {
      drawCornerGarlandOrBunting(
        ctx,
        corners[i],
        width,
        height,
        isMobile ? 130 : 210,
        buntColors,
        false,
        seed + i * 43,
        isDarkMode
      );
    }
  } else if (theme === 'christmas') {
    const garlandCorners = pickDailyCorners(seed + 41, isMobile ? 1 : 2);
    const baubleColors = ['#ef4444', '#facc15', '#38bdf8', '#f97316'];
    for (let i = 0; i < garlandCorners.length; i++) {
      drawCornerGarlandOrBunting(
        ctx,
        garlandCorners[i],
        width,
        height,
        isMobile ? 140 : 230,
        baubleColors,
        true,
        seed + i * 67,
        isDarkMode
      );
    }
  } else if (theme === 'fireworks') {
    // Flache nächtliche Skyline-Silhouette ganz unten + Party-Wimpel in erlaubten Ecken
    ctx.fillStyle = isDarkMode ? 'rgba(15, 23, 42, 0.72)' : 'rgba(15, 23, 42, 0.35)';
    const buildingW = isMobile ? 22 : 30;
    for (let x = 0; x < width; x += buildingW) {
      const bh = 10 + seededRand(seed + x * 3) * (isMobile ? 14 : 22);
      ctx.fillRect(x, height - bh, buildingW - 2, bh);
    }
    drawCornerGarlandOrBunting(
      ctx,
      corners[0],
      width,
      height,
      isMobile ? 120 : 185,
      ['#facc15', '#fb7185', '#38bdf8', '#4ade80'],
      false,
      seed + 83,
      isDarkMode
    );
  } else if (theme === 'summer_day' || theme === 'summer_night') {
    // Flache Küsten-/Wiesen-Silhouette + Grasbüschel in unteren Ecken (niemals oben rechts)
    const isNight = theme === 'summer_night';
    ctx.fillStyle = isNight
      ? 'rgba(6, 78, 59, 0.45)'
      : isDarkMode
        ? 'rgba(217, 119, 6, 0.25)'
        : 'rgba(234, 179, 8, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 16; x += 16) {
      const h = 11 + Math.sin(x * 0.006 + seededRand(seed + 15) * 6) * 6;
      ctx.lineTo(x, height - h);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    const reedCorner: AllowedCorner = seededRand(seed + 99) > 0.5 ? 1 : 2;
    const baseRx = reedCorner === 2 ? width - 16 : 16;
    const dir = reedCorner === 2 ? -1 : 1;
    ctx.strokeStyle = isNight
      ? 'rgba(52, 211, 153, 0.38)'
      : isDarkMode
        ? 'rgba(101, 163, 13, 0.42)'
        : 'rgba(21, 128, 61, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const bx = baseRx + dir * i * (isMobile ? 8 : 11);
      const bh = 22 + seededRand(seed + 300 + i) * 20;
      ctx.beginPath();
      ctx.moveTo(bx, height);
      ctx.quadraticCurveTo(bx + dir * 6, height - bh * 0.6, bx + dir * (10 + i), height - bh);
      ctx.stroke();
    }
  } else if (theme === 'snow') {
    // Dezente Winter-Tannen-Silhouetten in den unteren Ecken (falls nicht von Schneedecke verdeckt)
    const treeCorner: AllowedCorner = seededRand(seed + 55) > 0.5 ? 1 : 2;
    const baseTx = treeCorner === 2 ? width - 28 : 28;
    const dir = treeCorner === 2 ? -1 : 1;
    ctx.fillStyle = isDarkMode ? 'rgba(30, 58, 138, 0.45)' : 'rgba(51, 65, 85, 0.28)';
    for (let i = 0; i < 3; i++) {
      const tx = baseTx + dir * i * 24;
      const th = 28 + seededRand(seed + 500 + i) * 16;
      ctx.beginPath();
      ctx.moveTo(tx, height - th - 12);
      ctx.lineTo(tx - 11, height - 10);
      ctx.lineTo(tx + 11, height - 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
};

function drawDaySnowGroundAndGlow(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isDarkMode: boolean,
  isMobile: boolean,
  snowDriftEnabled: boolean,
  isDaylight: boolean,
  referenceDate: Date = new Date()
) {
  ctx.save();

  const key = `${referenceDate.getFullYear()}-${referenceDate.getMonth() + 1}-${referenceDate.getDate()}`;
  let seed = 2166136261;
  for (let i = 0; i < key.length; i++) {
    seed ^= key.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const u = (n: number) => {
    const x = Math.sin((seed >>> 0) * 0.0001 + n * 19.37) * 43758.5453;
    return x - Math.floor(x);
  };

  const baseHeight = (isMobile ? 16 : 24) + u(1) * (isMobile ? 10 : 16);
  const ampA = (isMobile ? 5 : 8) + u(2) * (isMobile ? 6 : 10);
  const ampB = (isMobile ? 3 : 5) + u(3) * (isMobile ? 4 : 6);
  const freqA = 0.003 + u(2) * 0.004;
  const freqB = 0.008 + u(3) * 0.007;
  const phase = u(4) * Math.PI * 2;

  // Sanfter bläulicher Glow entlang der Schneekante (besonders klar bei Tag)
  const glowTop = height - (baseHeight + ampA + ampB + (isDaylight ? 36 : 24));
  const blueGlow = ctx.createLinearGradient(0, glowTop, 0, height);
  if (isDaylight || !isDarkMode) {
    blueGlow.addColorStop(0, 'rgba(125, 211, 252, 0)');
    blueGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.22)');
    blueGlow.addColorStop(1, 'rgba(14, 165, 233, 0.34)');
  } else {
    blueGlow.addColorStop(0, 'rgba(56, 189, 248, 0)');
    blueGlow.addColorStop(0.6, 'rgba(56, 189, 248, 0.2)');
    blueGlow.addColorStop(1, 'rgba(125, 211, 252, 0.32)');
  }
  ctx.fillStyle = blueGlow;
  ctx.fillRect(0, glowTop, width, height - glowTop);

  // Klares Schneeweiß ohne Orange-Stich
  const snowGrad = ctx.createLinearGradient(0, height - baseHeight - ampA - ampB, 0, height);
  snowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  snowGrad.addColorStop(0.65, 'rgba(248, 250, 252, 0.98)');
  snowGrad.addColorStop(1, 'rgba(224, 242, 254, 1)');

  ctx.fillStyle = snowGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);

  const step = isMobile ? 14 : 10;
  for (let x = 0; x <= width + step; x += step) {
    const hWave =
      Math.sin(x * freqA + phase) * ampA +
      Math.cos(x * freqB - phase * 0.7) * ampB;
    const topY = height - Math.max(8, baseHeight + hWave);
    ctx.lineTo(x, topY);
  }

  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Zarte bläuliche Kantenlinie
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let x = 0; x <= width + step; x += step) {
    const hWave =
      Math.sin(x * freqA + phase) * ampA +
      Math.cos(x * freqB - phase * 0.7) * ampB;
    const topY = height - Math.max(8, baseHeight + hWave);
    if (x === 0) ctx.moveTo(x, topY);
    else ctx.lineTo(x, topY);
  }
  ctx.stroke();

  // Optional: Leichte flache Schnee-Verwehungen direkt über der Schneedecke (ohne Wellen-Wabern)
  if (snowDriftEnabled) {
    const streakCount = isMobile ? 6 : 12;
    ctx.fillStyle = isDarkMode
      ? 'rgba(224, 242, 254, 0.42)'
      : 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < streakCount; i++) {
      const sRand = seededRand(seed + 100 + i * 13);
      const speed = 0.6 + sRand * 1.1;
      const sx = ((i * 211 + t * speed) % (width + 140)) - 70;
      const sy = height - (baseHeight * 0.55 + sRand * 10);
      const w = 18 + sRand * 28;
      const h = 2 + sRand * 2.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export const SeasonalBackgroundCanvas: React.FC<Props> = ({
  theme,
  auroraActive,
  rainActive = false,
  snowGroundActive = false,
  snowDriftEnabled = true,
  isDarkMode,
  enabled = true,
  referenceDate,
}) => {
  const groundCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveDate = referenceDate ?? new Date();
  const dateKey = `${effectiveDate.getFullYear()}-${String(effectiveDate.getMonth() + 1).padStart(2, '0')}-${String(effectiveDate.getDate()).padStart(2, '0')}`;
  const skyCycle = resolveSkyCycleState(effectiveDate);
  const isDaylight =
    skyCycle.horizonGlowAlpha < 0.15 && (skyCycle.suggestedTheme === 'light' || !isDarkMode);
  const referenceDateRef = useRef<Date>(effectiveDate);
  referenceDateRef.current = effectiveDate;
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const burstQueueRef = useRef<Array<{ x: number; y: number; theme: SeasonThemeId }>>([]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input, select, textarea, label, [role="button"]')) {
        return;
      }
      burstQueueRef.current.push({ x: e.clientX, y: e.clientY, theme });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('click', onClick, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('click', onClick);
    };
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (
      !enabled ||
      motionQuery?.matches ||
      (theme === 'none' && !auroraActive && !rainActive)
    ) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isMobile = width < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const palette = {
      snow: ['#ffffff', '#f8fafc', '#f0f9ff'],
      sakura: isDarkMode ? ['#fbcfe8', '#f9a8d4', '#fdf2f8'] : ['#ec4899', '#f472b6', '#db2777'],
      autumn: isDarkMode
        ? ['#f59e0b', '#fb923c', '#f87171', '#fbbf24', '#ea580c']
        : ['#d97706', '#ea580c', '#dc2626', '#b45309', '#92400e'],
      carnival: isDarkMode
        ? ['#f87171', '#facc15', '#4ade80', '#60a5fa', '#c084fc', '#fb7185']
        : ['#dc2626', '#ca8a04', '#16a34a', '#2563eb', '#9333ea', '#e11d48'],
      firefly: isDarkMode ? '#bef264' : '#65a30d',
      bubble: isDarkMode ? 'rgba(125, 211, 252, 0.55)' : 'rgba(2, 132, 199, 0.45)',
      christmasBokeh: isDarkMode
        ? ['rgba(253, 224, 71, 0.22)', 'rgba(251, 146, 60, 0.18)', 'rgba(248, 113, 113, 0.16)']
        : ['rgba(245, 158, 11, 0.18)', 'rgba(234, 88, 12, 0.14)', 'rgba(220, 38, 38, 0.12)'],
      fireworks: isDarkMode
        ? ['#fb7185', '#facc15', '#38bdf8', '#4ade80', '#c084fc', '#fb923c']
        : ['#e11d48', '#d97706', '#0284c7', '#16a34a', '#7c3aed', '#ea580c'],
    };

    const particles: Particle[] = [];

    const spawnParticle = (customX?: number, customY?: number, kindOverride?: string): Particle => {
      const x = customX ?? Math.random() * width;
      const y = customY ?? Math.random() * height;
      const kind = kindOverride ?? theme;
      const depth = 0.45 + Math.random() * 0.75;

      let vx = (Math.random() - 0.5) * 0.7;
      let vy = (0.7 + Math.random() * 1.1) * depth;
      let size = (isMobile ? 7 : 9) + Math.random() * (isMobile ? 6 : 9);
      let color = '#ffffff';

      if (kind === 'snow') {
        const isCrystal = Math.random() < 0.28;
        size = isCrystal
          ? (isMobile ? 4.5 : 5.5) + Math.random() * 4
          : (isMobile ? 1.8 : 2.2) + Math.random() * 3.2;
        vy = (0.55 + Math.random() * 1.15) * depth;
        vx = (Math.random() - 0.5) * 0.45;
        color = palette.snow[Math.floor(Math.random() * palette.snow.length)];
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx,
          vy,
          size,
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.025,
          phase: Math.random() * Math.PI * 2,
          color,
          kind: isCrystal ? 'snow_crystal' : 'snow',
          life: 0,
          maxLife: 999999,
        };
      }

      if (kind === 'sakura') {
        size = (isMobile ? 6 : 8) + Math.random() * 6;
        vy = (0.65 + Math.random() * 0.9) * depth;
        vx = 0.45 + Math.random() * 0.85;
        color = palette.sakura[Math.floor(Math.random() * palette.sakura.length)];
      } else if (kind === 'autumn') {
        const leafShapes = ['maple', 'oak', 'birch', 'beech'] as const;
        const leafShape = leafShapes[Math.floor(Math.random() * leafShapes.length)];
        size = (isMobile ? 11 : 14) + Math.random() * (isMobile ? 6 : 9);
        vy = (0.75 + Math.random() * 1.1) * depth;
        vx = 0.45 + Math.random() * 0.95;
        color = palette.autumn[Math.floor(Math.random() * palette.autumn.length)];
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx,
          vy,
          size,
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.035,
          phase: Math.random() * Math.PI * 2,
          color,
          kind: 'autumn',
          leafShape,
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'carnival') {
        const isHat = Math.random() < 0.18;
        color = palette.carnival[Math.floor(Math.random() * palette.carnival.length)];
        const secondaryColor = palette.carnival[Math.floor(Math.random() * palette.carnival.length)];
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * 2.0,
          vy: (isHat ? 0.9 : 1.3) + Math.random() * 1.8,
          size: isHat ? (isMobile ? 10 : 13) : (isMobile ? 5.5 : 7) + Math.random() * 5,
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2,
          color,
          secondaryColor,
          kind: isHat ? 'carnival_hat' : 'carnival',
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'summer_night') {
        size = (isMobile ? 2.4 : 3.0) + Math.random() * 3.0;
        vx = (Math.random() - 0.5) * 0.45;
        vy = (Math.random() - 0.5) * 0.45;
        color = palette.firefly;
      } else if (kind === 'summer_day') {
        size = (isMobile ? 7 : 9) + Math.random() * (isMobile ? 12 : 16);
        vy = -(0.45 + Math.random() * 0.95);
        vx = (Math.random() - 0.5) * 0.55;
        color = palette.bubble;
      } else if (kind === 'christmas') {
        const roll = Math.random();
        const sub =
          roll < 0.22
            ? 'bokeh'
            : roll < 0.42
              ? 'hat'
              : roll < 0.62
                ? 'bell'
                : roll < 0.80
                  ? 'branch'
                  : 'star';
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: sub === 'bokeh' ? (Math.random() - 0.5) * 0.2 : (Math.random() - 0.5) * 0.65,
          vy: sub === 'bokeh' ? -0.15 - Math.random() * 0.25 : 0.6 + Math.random() * 1.05,
          size:
            sub === 'bokeh'
              ? (isMobile ? 14 : 22) + Math.random() * 20
              : (isMobile ? 9.5 : 12.5) + Math.random() * 4,
          depth,
          rotation: (Math.random() - 0.5) * 0.35,
          vRot: sub === 'star' ? (Math.random() - 0.5) * 0.025 : (Math.random() - 0.5) * 0.015,
          phase: Math.random() * Math.PI * 2,
          color:
            sub === 'bokeh'
              ? palette.christmasBokeh[Math.floor(Math.random() * palette.christmasBokeh.length)]
              : sub === 'star'
                ? '#facc15'
                : sub === 'bell'
                  ? '#eab308'
                  : sub === 'branch'
                    ? '#16a34a'
                    : '#dc2626',
          kind: sub,
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'golddust') {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.8 + Math.random() * 2.8;
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          size: 1.8 + Math.random() * 2.6,
          depth: 1,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() > 0.35 ? '#facc15' : '#fef08a',
          kind: 'golddust',
          life: 0,
          maxLife: 45 + Math.floor(Math.random() * 35),
        };
      } else if (kind === 'halloween') {
        const roll = Math.random();
        const sub = roll < 0.28 ? 'mist' : roll < 0.68 ? 'bat' : 'pumpkin';
        const mistY = height * (0.72 + Math.random() * 0.26);
        return {
          x,
          y: sub === 'mist' ? (customY ?? mistY) : y,
          prevX: x,
          prevY: sub === 'mist' ? (customY ?? mistY) : y,
          vx:
            sub === 'bat'
              ? (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.1)
              : sub === 'mist'
                ? (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.35)
                : (Math.random() - 0.5) * 0.4,
          vy: sub === 'bat' ? (Math.random() - 0.5) * 0.55 : sub === 'mist' ? 0 : 0.35 + Math.random() * 0.5,
          size:
            sub === 'mist'
              ? (isMobile ? 90 : 140) + Math.random() * 80
              : (isMobile ? 10 : 13) + Math.random() * 5,
          depth,
          rotation: sub === 'pumpkin' ? (Math.random() - 0.5) * 0.2 : 0,
          vRot: sub === 'pumpkin' ? (Math.random() - 0.5) * 0.012 : 0,
          phase: Math.random() * Math.PI * 2,
          color: sub === 'pumpkin' ? '#ea580c' : isDarkMode ? '#cbd5e1' : '#334155',
          kind: sub,
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'rocket') {
        const launchX = customX ?? width * (0.15 + Math.random() * 0.7);
        const targetY = customY ?? height * (0.14 + Math.random() * 0.34);
        const colorPick = palette.fireworks[Math.floor(Math.random() * palette.fireworks.length)];
        return {
          x: launchX,
          y: height + 10,
          prevX: launchX,
          prevY: height + 10,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -(6.2 + Math.random() * 2.6),
          size: 2.5,
          depth: 1,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          color: colorPick,
          kind: 'rocket',
          life: 0,
          maxLife: 120,
          targetY,
        };
      } else if (kind === 'fireworks') {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 4.4;
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.0 + Math.random() * 2.2,
          depth: 1,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          color: kindOverride === 'fireworks' && customX !== undefined
            ? palette.fireworks[Math.floor(Math.random() * palette.fireworks.length)]
            : palette.fireworks[Math.floor(Math.random() * palette.fireworks.length)],
          kind: 'spark',
          life: 0,
          maxLife: 48 + Math.floor(Math.random() * 34),
        };
      }

      return {
        x,
        y,
        prevX: x,
        prevY: y,
        vx,
        vy,
        size,
        depth,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.04,
        phase: Math.random() * Math.PI * 2,
        color,
        kind,
        life: 0,
        maxLife: 999999,
      };
    };

    const spawnFireworkExplosion = (cx: number, cy: number, forcedColor?: string) => {
      const count = isMobile ? 20 : 34;
      const baseColor = forcedColor || palette.fireworks[Math.floor(Math.random() * palette.fireworks.length)];
      const accentColor = palette.fireworks[Math.floor(Math.random() * palette.fireworks.length)];
      for (let i = 0; i < count; i++) {
        const p = spawnParticle(cx, cy, 'fireworks');
        p.color = i % 3 === 0 ? accentColor : baseColor;
        particles.push(p);
      }
    };

    const baseCount = isMobile ? 24 : 52;
    if (theme !== 'none' && theme !== 'fireworks') {
      for (let i = 0; i < baseCount; i++) {
        particles.push(spawnParticle());
      }
    } else if (theme === 'fireworks') {
      // Initialer Start-Schuss für sofortiges visuelles Feedback
      particles.push(spawnParticle(width * 0.35, height * 0.25, 'rocket'));
      if (!isMobile) {
        particles.push(spawnParticle(width * 0.68, height * 0.22, 'rocket'));
      }
    }

    let autoFireworkTimer = 0;
    let animId = 0;
    let tick = 0;
    let lastTs = performance.now();

    const drawAurora = (t: number) => {
      ctx.save();
      ctx.globalCompositeOperation = isDarkMode ? 'screen' : 'source-over';

      const curtainCount = isMobile ? 2 : 3;
      const baseOpacity = isDarkMode ? 0.34 : 0.2;
      const paletteMode = getDailyAuroraPaletteMode(referenceDateRef.current);

      for (let c = 0; c < curtainCount; c++) {
        const centerY = height * (0.24 + c * 0.085);
        const amp1 = 34 + c * 10;
        const amp2 = 16 + c * 6;
        const speed1 = 0.009 + c * 0.002;
        const speed2 = 0.015 - c * 0.0025;

        let x = -50;
        let rayIndex = 0;

        while (x <= width + 50) {
          const n1 = seededUnit(rayIndex * 17 + c * 131 + 1);
          const n2 = seededUnit(rayIndex * 31 + c * 257 + 2);
          const n3 = seededUnit(rayIndex * 47 + c * 389 + 3);
          const n4 = seededUnit(rayIndex * 61 + c * 521 + 4);

          // Unregelmäßige Dicke und Abstände zwischen den Strahlen (kein Flackern)
          const rayWidth = (isMobile ? 4 : 3) + n1 * (isMobile ? 10 : 9);
          const gapStep = rayWidth * (0.65 + n2 * 0.85);

          // Geschwungene Vorhanglinie
          const curveY =
            centerY +
            Math.sin(x * 0.0045 + t * speed1 + c * 2.1) * amp1 +
            Math.cos(x * 0.011 - t * speed2 + c) * amp2;

          // Vorhanghöhe und Lichtintensität variieren entlang der X-Achse (Falten & Strahlen)
          const foldWave =
            0.5 +
            0.5 *
              Math.sin(x * 0.02 + t * 0.017 + c * 1.4) *
              Math.cos(x * 0.007 - t * 0.01);

          const rayHeight = (isMobile ? 105 : 165) * (0.48 + foldWave * 0.72 + n4 * 0.25);
          const topY = Math.max(-45, curveY - rayHeight);
          const bottomY = curveY + 24;

          const grad = ctx.createLinearGradient(x, topY, x, bottomY);
          const peakAlpha = baseOpacity * (0.32 + foldWave * 0.58 + n4 * 0.18);

          // Farbverteilung:
          // 50% green_red_mix (ca. 50/50 grün/rot),
          // 25% mostly_green (ca. 80% grün, 20% rote Nuancen),
          // 25% mostly_red (ca. 80% rot, 20% grüne Nuancen)
          const useRed =
            paletteMode === 'green_red_mix'
              ? n3 > 0.5
              : paletteMode === 'mostly_green'
                ? n3 > 0.8
                : n3 > 0.2;

          if (useRed) {
            grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
            grad.addColorStop(0.42, `rgba(244, 63, 94, ${peakAlpha * 0.5})`);
            grad.addColorStop(0.82, `rgba(251, 113, 133, ${peakAlpha * 0.92})`);
            grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
          } else {
            grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
            grad.addColorStop(0.42, `rgba(16, 185, 129, ${peakAlpha * 0.48})`);
            grad.addColorStop(0.82, `rgba(74, 222, 128, ${peakAlpha})`);
            grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
          }

          ctx.fillStyle = grad;
          ctx.fillRect(x, topY, rayWidth, Math.max(12, bottomY - topY));

          x += gapStep;
          rayIndex++;
        }
      }

      ctx.restore();
    };

    const drawSummerDayHeatShimmer = (t: number) => {
      if (theme !== 'summer_day') return;
      ctx.save();
      const lines = isMobile ? 4 : 7;
      ctx.strokeStyle = isDarkMode
        ? 'rgba(253, 224, 71, 0.06)'
        : 'rgba(245, 158, 11, 0.08)';
      ctx.lineWidth = 2;
      for (let i = 0; i < lines; i++) {
        const baseY = ((i + 1) / (lines + 1)) * height;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 32) {
          const y = baseY + Math.sin(x * 0.015 + t * 0.04 + i) * 5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawRainOverlay = (t: number) => {
      ctx.save();
      const rainColorPrimary = isDarkMode
        ? 'rgba(224, 242, 254, 0.72)'
        : 'rgba(15, 23, 42, 0.56)';
      const rainColorSecondary = isDarkMode
        ? 'rgba(186, 230, 253, 0.48)'
        : 'rgba(224, 242, 254, 0.52)';
      const splashColor = isDarkMode
        ? 'rgba(224, 242, 254, 0.58)'
        : 'rgba(30, 58, 138, 0.45)';

      const drops = isMobile ? 75 : 165;
      const windX = Math.sin(t * 0.009) * 1.6 - 2.3;

      for (let i = 0; i < drops; i++) {
        const uLen = seededUnit(i * 19 + 3);
        const uSpeed = seededUnit(i * 37 + 7);
        const uAngle = seededUnit(i * 53 + 11);
        const speedMul = 0.85 + uSpeed * 0.45;

        const seedX = ((i * 197 + t * 9.5 * speedMul) % (width + 140)) - 70;
        const seedY = ((i * 313 + t * 15.5 * speedMul) % (height + 90)) - 45;
        const len = 12 + uLen * 12; // 12 - 24 px
        const angleScatter = (uAngle - 0.5) * 1.8;

        let drawX = seedX;
        let drawY = seedY;
        if (pointerRef.current.active) {
          const dx = drawX - pointerRef.current.x;
          const dy = drawY - pointerRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < 95) {
            const push = ((95 - dist) / 95) * 18;
            drawX += (dx / dist) * push;
            drawY += (dy / dist) * (push * 0.4);
          }
        }

        const endX = drawX + windX * 3.2 + angleScatter;
        const endY = drawY + len;

        ctx.strokeStyle = i % 3 === 0 ? rainColorSecondary : rainColorPrimary;
        ctx.lineWidth = (isMobile ? 1.25 : 1.55) + (uLen > 0.65 ? 0.35 : 0);
        ctx.beginPath();
        ctx.moveTo(drawX, drawY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Kontrast-Aufspritz-/Splash-Ring am unteren Rand
        if (endY >= height - 10 && i % 3 === 0) {
          const splashPhase = (endY - (height - 10)) / 28;
          const r = 3.5 + Math.max(0, splashPhase) * (isMobile ? 7 : 10);
          ctx.save();
          ctx.strokeStyle = splashColor;
          ctx.lineWidth = 1.25;
          ctx.globalAlpha = Math.max(0.1, 0.65 - splashPhase * 0.5);
          ctx.beginPath();
          ctx.ellipse(endX, height - 6, r, r * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    };

    const drawParticle = (p: Particle, t: number) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = isDarkMode ? 0.88 : 0.78;

      if (p.kind === 'snow') {
        ctx.globalAlpha = 0.94;
        ctx.shadowColor = 'rgba(125, 211, 252, 0.85)';
        ctx.shadowBlur = isMobile ? 5 : 8;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        if (p.size > 3.0) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.beginPath();
          ctx.arc(-p.size * 0.25, -p.size * 0.25, p.size * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'snow_crystal') {
        ctx.globalAlpha = 0.95;
        ctx.shadowColor = 'rgba(125, 211, 252, 0.9)';
        ctx.shadowBlur = isMobile ? 5 : 8;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.35;
        ctx.lineCap = 'round';
        for (let arm = 0; arm < 3; arm++) {
          ctx.save();
          ctx.rotate((arm * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.lineTo(p.size, 0);
          ctx.stroke();
          ctx.restore();
        }
      } else if (p.kind === 'sakura') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.4, p.size * 0.7, p.size * 0.85, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.7, p.size * 0.85, -p.size * 0.9, -p.size * 0.4, 0, -p.size);
        ctx.fill();
      } else if (p.kind === 'autumn') {
        const tumble = Math.cos(t * 0.055 + p.phase);
        ctx.scale(Math.max(0.35, Math.abs(tumble)), 1);

        ctx.fillStyle = p.color;
        ctx.strokeStyle = isDarkMode ? 'rgba(69, 26, 3, 0.45)' : 'rgba(69, 26, 3, 0.35)';
        ctx.lineWidth = Math.max(0.8, p.size * 0.04);

        const shape = p.leafShape || 'maple';
        ctx.beginPath();

        if (shape === 'maple') {
          const s = p.size * 0.65;
          ctx.moveTo(0, -s * 1.15);
          ctx.lineTo(s * 0.28, -s * 0.55);
          ctx.lineTo(s * 0.95, -s * 0.72);
          ctx.lineTo(s * 0.68, -s * 0.12);
          ctx.lineTo(s * 1.12, s * 0.18);
          ctx.lineTo(s * 0.42, s * 0.42);
          ctx.lineTo(s * 0.22, s * 0.25);
          ctx.lineTo(0, s * 0.75);
          ctx.lineTo(-s * 0.22, s * 0.25);
          ctx.lineTo(-s * 0.42, s * 0.42);
          ctx.lineTo(-s * 1.12, s * 0.18);
          ctx.lineTo(-s * 0.68, -s * 0.12);
          ctx.lineTo(-s * 0.95, -s * 0.72);
          ctx.lineTo(-s * 0.28, -s * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, s * 0.72);
          ctx.lineTo(0, -s * 0.85);
          ctx.moveTo(0, -s * 0.1);
          ctx.lineTo(s * 0.72, -s * 0.52);
          ctx.moveTo(0, -s * 0.1);
          ctx.lineTo(-s * 0.72, -s * 0.52);
          ctx.stroke();
        } else if (shape === 'oak') {
          const s = p.size * 0.62;
          ctx.moveTo(0, -s * 1.1);
          ctx.bezierCurveTo(s * 0.55, -s * 1.05, s * 0.75, -s * 0.55, s * 0.42, -s * 0.35);
          ctx.bezierCurveTo(s * 0.95, -s * 0.25, s * 0.95, s * 0.25, s * 0.38, s * 0.32);
          ctx.bezierCurveTo(s * 0.7, s * 0.55, s * 0.45, s * 0.92, 0, s * 0.85);
          ctx.bezierCurveTo(-s * 0.45, s * 0.92, -s * 0.7, s * 0.55, -s * 0.38, s * 0.32);
          ctx.bezierCurveTo(-s * 0.95, s * 0.25, -s * 0.95, -s * 0.25, -s * 0.42, -s * 0.35);
          ctx.bezierCurveTo(-s * 0.75, -s * 0.55, -s * 0.55, -s * 1.05, 0, -s * 1.1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, s * 0.82);
          ctx.lineTo(0, -s * 0.9);
          ctx.stroke();
        } else if (shape === 'birch') {
          const s = p.size * 0.65;
          ctx.moveTo(0, -s * 1.15);
          ctx.quadraticCurveTo(s * 0.95, -s * 0.25, s * 0.55, s * 0.65);
          ctx.quadraticCurveTo(s * 0.2, s * 0.9, 0, s * 0.72);
          ctx.quadraticCurveTo(-s * 0.2, s * 0.9, -s * 0.55, s * 0.65);
          ctx.quadraticCurveTo(-s * 0.95, -s * 0.25, 0, -s * 1.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, s * 0.7);
          ctx.lineTo(0, -s * 0.95);
          ctx.stroke();
        } else {
          const s = p.size * 0.65;
          ctx.moveTo(0, -s * 1.2);
          ctx.bezierCurveTo(s * 0.65, -s * 0.45, s * 0.6, s * 0.45, 0, s * 0.85);
          ctx.bezierCurveTo(-s * 0.6, s * 0.45, -s * 0.65, -s * 0.45, 0, -s * 1.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, s * 0.82);
          ctx.lineTo(0, -s * 1.0);
          ctx.stroke();
        }

        // Kleiner Stiel am unteren Ende
        ctx.strokeStyle = isDarkMode ? '#92400e' : '#78350f';
        ctx.lineWidth = Math.max(1.2, p.size * 0.06);
        ctx.beginPath();
        ctx.moveTo(0, p.size * 0.45);
        ctx.lineTo(0, p.size * 0.78);
        ctx.stroke();
      } else if (p.kind === 'carnival') {
        const flip = Math.cos(t * 0.09 + p.phase);
        ctx.scale(1, Math.max(0.22, Math.abs(flip)));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.65, -p.size * 0.32, p.size * 1.3, p.size * 0.64);
      } else if (p.kind === 'carnival_hat') {
        const s = p.size;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.72, s * 0.55);
        ctx.lineTo(-s * 0.72, s * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.secondaryColor || '#facc15';
        ctx.beginPath();
        ctx.arc(0, -s, s * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-s * 0.76, s * 0.42, s * 1.52, s * 0.22);
      } else if (p.kind === 'summer_night') {
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 0.055 + p.phase));
        ctx.globalAlpha = pulse * (isDarkMode ? 0.95 : 0.75);
        const glowRadius = p.size * 3.4;
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, glowRadius);
        grad.addColorStop(0, p.color);
        grad.addColorStop(0.35, isDarkMode ? 'rgba(190, 242, 100, 0.45)' : 'rgba(101, 163, 13, 0.35)');
        grad.addColorStop(1, 'rgba(190, 242, 100, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'summer_day') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = isDarkMode ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(-p.size * 0.28, -p.size * 0.28, p.size * 0.42, Math.PI * 1.05, Math.PI * 1.55);
        ctx.stroke();
      } else if (p.kind === 'bokeh') {
        const twinkle = 0.6 + 0.4 * Math.sin(t * 0.04 + p.phase);
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'hat') {
        const s = p.size;
        const wobble = Math.sin(t * 0.06 + p.phase) * 0.16;
        ctx.rotate(wobble);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.9);
        ctx.lineTo(s * 0.72, s * 0.45);
        ctx.lineTo(-s * 0.72, s * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isDarkMode ? '#f8fafc' : '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(-s * 0.78, s * 0.34, s * 1.56, s * 0.3, s * 0.14);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -s * 0.92, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bell') {
        const s = p.size;
        const ringAngle = Math.sin(t * 0.1 + p.phase) * 0.32;
        ctx.rotate(ringAngle);
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.arc(0, -s * 0.2, s * 0.48, Math.PI, 0);
        ctx.lineTo(s * 0.65, s * 0.45);
        ctx.lineTo(-s * 0.65, s * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.arc(0, s * 0.52, s * 0.18, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'branch') {
        const s = p.size;
        const sway = Math.sin(t * 0.05 + p.phase) * 0.15;
        ctx.rotate(sway);
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-s * 0.7, s * 0.3);
        ctx.lineTo(s * 0.7, -s * 0.3);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        for (let k = -2; k <= 2; k++) {
          const bx = k * s * 0.22;
          const by = -k * s * 0.09;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - s * 0.18, by - s * 0.32);
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + s * 0.14, by + s * 0.32);
          ctx.stroke();
        }
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'star') {
        const s = p.size * 0.8;
        const twinkle = 0.45 + 0.55 * Math.sin(t * 0.1 + p.phase);
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * (s * 0.32), Math.sin(a + Math.PI / 4) * (s * 0.32));
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'golddust') {
        const fade = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'mist') {
        ctx.globalAlpha = isDarkMode ? 0.1 : 0.075;
        const grad = ctx.createRadialGradient(0, 0, p.size * 0.1, 0, 0, p.size);
        grad.addColorStop(0, isDarkMode ? '#94a3b8' : '#64748b');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bat') {
        const s = p.size;
        const flap = Math.sin(t * 0.22 + p.phase) * s * 0.42;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-s * 0.55, -s * 0.5 + flap, -s, flap * 0.6);
        ctx.quadraticCurveTo(-s * 0.45, s * 0.28, 0, s * 0.2);
        ctx.quadraticCurveTo(s * 0.45, s * 0.28, s, flap * 0.6);
        ctx.quadraticCurveTo(s * 0.55, -s * 0.5 + flap, 0, 0);
        ctx.fill();
      } else if (p.kind === 'pumpkin') {
        const s = p.size * 0.72;
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(-s * 0.12, -s * 1.05, s * 0.24, s * 0.35);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-s * 0.42, -s * 0.2);
        ctx.lineTo(-s * 0.22, -s * 0.05);
        ctx.lineTo(-s * 0.5, -s * 0.02);
        ctx.closePath();
        ctx.moveTo(s * 0.42, -s * 0.2);
        ctx.lineTo(s * 0.22, -s * 0.05);
        ctx.lineTo(s * 0.5, -s * 0.02);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'rocket') {
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo((p.prevX - p.x) * 2.4, (p.prevY - p.y) * 2.4);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        const fade = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.85;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo((p.prevX - p.x) * 2.1, (p.prevY - p.y) * 2.1);
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'rain_splash') {
        const progress = Math.min(1, p.life / p.maxLife);
        const radius = p.size + progress * (isMobile ? 22 : 34);
        ctx.globalAlpha = Math.max(0, (1 - progress) * (isDarkMode ? 0.65 : 0.45));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    };

    const render = (nowTs: number) => {
      const dt = Math.min(2.5, Math.max(0.5, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;
      tick += dt;

      ctx.clearRect(0, 0, width, height);

      if (auroraActive) {
        drawAurora(tick);
      }
      if (rainActive) {
        drawRainOverlay(tick);
      }
      drawSummerDayHeatShimmer(tick);

      if (theme === 'fireworks') {
        autoFireworkTimer += dt;
        const interval = isMobile ? 75 : 52;
        if (autoFireworkTimer >= interval) {
          autoFireworkTimer = 0;
          particles.push(spawnParticle(undefined, undefined, 'rocket'));
        }
      }

      while (burstQueueRef.current.length > 0) {
        const burst = burstQueueRef.current.shift()!;
        if (rainActive) {
          particles.push({
            x: burst.x,
            y: burst.y,
            prevX: burst.x,
            prevY: burst.y,
            vx: 0,
            vy: 0,
            size: 4,
            depth: 1,
            rotation: 0,
            vRot: 0,
            phase: 0,
            color: isDarkMode ? 'rgba(186, 230, 253, 0.7)' : 'rgba(30, 64, 175, 0.5)',
            kind: 'rain_splash',
            life: 0,
            maxLife: 28,
          });
        }
        if (burst.theme === 'fireworks') {
          spawnFireworkExplosion(burst.x, burst.y);
        } else if (burst.theme === 'christmas') {
          const count = isMobile ? 12 : 20;
          for (let i = 0; i < count; i++) {
            particles.push(spawnParticle(burst.x, burst.y, 'golddust'));
          }
        } else if (burst.theme !== 'none') {
          // Lokaler Impuls + kleiner Partikel-Impuls für andere Themes
          for (const p of particles) {
            const dx = p.x - burst.x;
            const dy = p.y - burst.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < 150) {
              const force = (150 - dist) / 150;
              p.x += (dx / dist) * force * 24;
              p.y += (dy / dist) * force * 24;
            }
          }
          if (burst.theme === 'summer_day' || burst.theme === 'snow' || burst.theme === 'carnival' || burst.theme === 'sakura') {
            const extra = isMobile ? 4 : 7;
            for (let i = 0; i < extra; i++) {
              particles.push(
                spawnParticle(
                  burst.x + (Math.random() - 0.5) * 32,
                  burst.y + (Math.random() - 0.5) * 32,
                  burst.theme
                )
              );
            }
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.prevX = p.x;
        p.prevY = p.y;
        p.life += dt;

        if (p.kind === 'rocket') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.045 * dt;
          if (p.y <= (p.targetY ?? height * 0.25) || p.vy >= -0.8) {
            const expX = p.x;
            const expY = p.y;
            const expColor = p.color;
            particles.splice(i, 1);
            spawnFireworkExplosion(expX, expY, expColor);
            continue;
          }
          drawParticle(p, tick);
          continue;
        }

        if (p.kind === 'spark') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.985;
          p.vy += 0.055 * dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
        } else if (p.kind === 'golddust') {
          p.x += p.vx * dt + Math.sin(tick * 0.08 + p.phase) * 0.35;
          p.y += p.vy * dt;
          p.vx *= 0.97;
          p.vy += 0.025 * dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
        } else if (p.kind === 'rain_splash') {
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
        } else {
          const swayFactor = p.kind === 'mist' ? 0.05 : p.kind === 'bokeh' ? 0.12 : 0.35;
          p.x += (p.vx + Math.sin(tick * 0.02 + p.phase) * swayFactor) * dt;
          p.y += p.vy * dt;
          p.rotation += p.vRot * dt;

          if (pointerRef.current.active && p.kind !== 'mist' && p.kind !== 'bokeh') {
            const dx = p.x - pointerRef.current.x;
            const dy = p.y - pointerRef.current.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < 110) {
              const force = (110 - dist) / 110;
              p.x += (dx / dist) * force * 2.2 * dt;
              p.y += (dy / dist) * force * 2.2 * dt;
            }
          }

          if (p.y > height + 45) {
            p.y = -30;
            p.x = Math.random() * width;
          } else if (p.y < -65) {
            p.y = height + 30;
            p.x = Math.random() * width;
          }
          if (p.x > width + 70) p.x = -55;
          if (p.x < -70) p.x = width + 55;
        }

        drawParticle(p, tick);
      }

      const maxParticles = isMobile ? 85 : 185;
      if (particles.length > maxParticles) {
        particles.splice(0, particles.length - maxParticles);
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    const onMotionChange = () => {
      if (motionQuery?.matches) {
        window.cancelAnimationFrame(animId);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      motionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, [theme, auroraActive, rainActive, isDarkMode, enabled]);

  useEffect(() => {
    const groundCanvas = groundCanvasRef.current;
    if (!groundCanvas) return;
    const gCtx = groundCanvas.getContext('2d');
    if (!gCtx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (!enabled || (theme === 'none' && !snowGroundActive)) {
      gCtx.clearRect(0, 0, groundCanvas.width, groundCanvas.height);
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isMobile = width < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeGround = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      groundCanvas.width = Math.floor(width * dpr);
      groundCanvas.height = Math.floor(height * dpr);
      groundCanvas.style.width = `${width}px`;
      groundCanvas.style.height = `${height}px`;
      gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeGround();

    const shouldAnimateDrift = snowGroundActive && snowDriftEnabled && !motionQuery?.matches;
    let groundTick = 0;
    let lastTs = performance.now();
    let animId = 0;

    const drawCombinedGround = (t: number, drift: boolean) => {
      gCtx.clearRect(0, 0, width, height);
      drawSeasonalFixedGround(
        gCtx,
        width,
        height,
        theme,
        isDarkMode,
        isMobile,
        referenceDateRef.current
      );
      if (snowGroundActive) {
        drawDaySnowGroundAndGlow(
          gCtx,
          width,
          height,
          t,
          isDarkMode,
          isMobile,
          drift,
          isDaylight,
          referenceDateRef.current
        );
      }
    };

    const handleResize = () => {
      resizeGround();
      if (!shouldAnimateDrift) {
        drawCombinedGround(0, false);
      }
    };
    window.addEventListener('resize', handleResize, { passive: true });

    if (!shouldAnimateDrift) {
      drawCombinedGround(0, false);
      return () => {
        window.removeEventListener('resize', handleResize);
      };
    }

    const renderGround = (nowTs: number) => {
      const dt = Math.min(2.5, Math.max(0.5, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;
      groundTick += dt;

      drawCombinedGround(groundTick, true);

      animId = window.requestAnimationFrame(renderGround);
    };

    animId = window.requestAnimationFrame(renderGround);

    const onMotionChange = () => {
      if (motionQuery?.matches) {
        window.cancelAnimationFrame(animId);
        drawCombinedGround(0, false);
      }
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      motionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, [theme, dateKey, isDaylight, snowGroundActive, snowDriftEnabled, isDarkMode, enabled]);

  return (
    <>
      <canvas
        ref={groundCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] select-none"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[35] select-none"
      />
    </>
  );
};
