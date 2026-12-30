import React, { useEffect, useRef } from 'react';
import { SeasonThemeId } from '../types/seasonal';
import { resolveSkyCycleState } from '../utils/skyCycle';
import {
  getCachedChristmasTextures,
  LoadedChristmasTextures,
  loadChristmasTextures,
} from '../utils/christmasTextures';
import {
  buildShapeTargets,
  FireworkShape,
  pickFireworkPalette,
  pickFireworkShape,
} from '../utils/fireworkShapes';
import {
  getBonfireAnchorX,
  getDailySnowSeed,
  getSnowSurfaceY,
} from '../backdrop/snowContour';
import { resolveWeatherSkyMood } from '../backdrop/weatherMood';
import { resolveOceanWaveProfile } from '../backdrop/stormWaves';
import { resolveSummerBackdropConfig } from '../backdrop/summerThemeConfig';
import { drawSnowman } from '../backdrop/drawSnowman';

interface Props {
  theme: SeasonThemeId;
  auroraActive: boolean;
  rainActive?: boolean;
  autumnGaleActive?: boolean;
  hasThunder?: boolean;
  snowGroundActive?: boolean;
  snowDriftEnabled?: boolean;
  christmasTreesActive?: boolean;
  bonfireActive?: boolean;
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
  holdFrames?: number;
  burstId?: number;
  isShapeBurst?: boolean;
  isDailyBurst?: boolean;
  alpha?: number;
  pulseSpeed?: number;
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

export function getMobileGroundLift(height: number, isMobile: boolean): number {
  if (!isMobile) return 0;

  const viewportOffset =
    typeof window !== 'undefined' && window.visualViewport
      ? Math.max(0, window.innerHeight - window.visualViewport.height) * 0.5
      : 0;

  return Math.round(Math.max(38, height * 0.055) + viewportOffset);
}

export function getGroundY(
  height: number,
  isMobile: boolean,
  extraOffset = 0
): number {
  return height - getMobileGroundLift(height, isMobile) - extraOffset;
}

/**
 * Returns 0..1 attenuation factor so fireflies stay slightly sparser and softer
 * directly behind the header logo and central menu button column.
 */
function getFireflyUiDampFactor(
  x: number,
  y: number,
  width: number,
  height: number
): number {
  const isCompact = width < 768;
  const colHalfW = isCompact ? width * 0.32 : Math.min(280, width * 0.24);
  const cx = width * 0.5;
  const dx = Math.abs(x - cx) / Math.max(1, colHalfW);

  // Header logo zone (top-center / top-left)
  const inHeaderBand = y < height * 0.16 && (dx < 1.0 || x < Math.min(290, width * 0.55));
  if (inHeaderBand) return 0.35;

  // Central button column
  if (y >= height * 0.2 && y <= height * 0.8 && dx < 1.0) {
    return 0.3 + 0.7 * Math.pow(dx, 1.5);
  }

  return 1;
}

function drawHalloweenWeb(
  ctx: CanvasRenderingContext2D,
  corner: AllowedCorner,
  width: number,
  height: number,
  groundY: number,
  size: number,
  isDarkMode: boolean,
  seed: number
) {
  const ox = corner === 2 ? width : 0;
  const oy = corner === 0 ? 0 : groundY;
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
  groundY: number,
  length: number,
  barkColor: string,
  blossomColors: string[],
  seed: number,
  isLeafStyle: boolean
) {
  const ox = corner === 2 ? width : 0;
  const oy = corner === 0 ? 0 : groundY;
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
  groundY: number,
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
  const y0 = isTop ? 8 : groundY - 6;
  const y1 = isTop ? 10 : groundY - 8;
  const sagY = isTop ? 36 + seededRand(seed + 12) * 18 : groundY - 28 - seededRand(seed + 12) * 14;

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
  if (theme === 'none' || theme === 'star_wars_day') return;
  const seed = hashDateToSeed(referenceDate);
  const corners = pickDailyCorners(seed, isMobile ? 1 : 2);
  const groundY = getGroundY(height, isMobile);

  ctx.save();

  if (theme === 'halloween') {
    const webCorners = pickDailyCorners(seed + 17, isMobile ? 1 : 2);
    for (let i = 0; i < webCorners.length; i++) {
      const size = (isMobile ? 95 : 145) + seededRand(seed + 61 + i) * 45;
      drawHalloweenWeb(ctx, webCorners[i], width, height, groundY, size, isDarkMode, seed + i * 97);
    }

    // Flache gruselige Hügel-/Zaun-Silhouette am Boden
    ctx.fillStyle = isDarkMode ? 'rgba(15, 23, 42, 0.72)' : 'rgba(30, 41, 59, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    const step = isMobile ? 18 : 14;
    for (let x = 0; x <= width + step; x += step) {
      const hill =
        10 +
        Math.sin(x * 0.008 + seededRand(seed + 4) * 6) * 7 +
        Math.cos(x * 0.019 + seededRand(seed + 8) * 6) * 4;
      ctx.lineTo(x, groundY - hill);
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
        groundY,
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
      ctx.lineTo(x, groundY - h);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'spring_equinox') {
    // Ruhiger, dezenter Frühlings-Saum am unteren Rand (ohne dichte Äste)
    ctx.fillStyle = isDarkMode ? 'rgba(22, 101, 52, 0.34)' : 'rgba(34, 197, 94, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 18; x += 18) {
      const h = 8 + Math.sin(x * 0.006 + seededRand(seed + 13) * 6) * 4;
      ctx.lineTo(x, groundY - h);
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
        groundY,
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
      ctx.lineTo(x, groundY - h);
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
        groundY,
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
        groundY,
        isMobile ? 140 : 230,
        baubleColors,
        true,
        seed + i * 67,
        isDarkMode
      );
    }
  } else if (theme === 'fireworks') {
    // Flache nächtliche Skyline-Silhouette unten + Party-Wimpel in erlaubten Ecken
    ctx.fillStyle = isDarkMode ? 'rgba(15, 23, 42, 0.72)' : 'rgba(15, 23, 42, 0.35)';
    const buildingW = isMobile ? 22 : 30;
    for (let x = 0; x < width; x += buildingW) {
      const bh = 10 + seededRand(seed + x * 3) * (isMobile ? 14 : 22);
      const topY = groundY - bh;
      ctx.fillRect(x, topY, buildingW - 2, height - topY);
    }
    drawCornerGarlandOrBunting(
      ctx,
      corners[0],
      width,
      height,
      groundY,
      isMobile ? 120 : 185,
      ['#facc15', '#fb7185', '#38bdf8', '#4ade80'],
      false,
      seed + 83,
      isDarkMode
    );
  } else if (theme === 'summer_day') {
    // Flache Küsten-/Wiesen-Silhouette + Grasbüschel in unteren Ecken (niemals oben rechts)
    ctx.fillStyle = isDarkMode
      ? 'rgba(217, 119, 6, 0.25)'
      : 'rgba(234, 179, 8, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 16; x += 16) {
      const h = 11 + Math.sin(x * 0.006 + seededRand(seed + 15) * 6) * 6;
      ctx.lineTo(x, groundY - h);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    const reedCorner: AllowedCorner = seededRand(seed + 99) > 0.5 ? 1 : 2;
    const baseRx = reedCorner === 2 ? width - 16 : 16;
    const dir = reedCorner === 2 ? -1 : 1;
    ctx.strokeStyle = isDarkMode
      ? 'rgba(101, 163, 13, 0.42)'
      : 'rgba(21, 128, 61, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const bx = baseRx + dir * i * (isMobile ? 8 : 11);
      const bh = 22 + seededRand(seed + 300 + i) * 20;
      ctx.beginPath();
      ctx.moveTo(bx, groundY);
      ctx.quadraticCurveTo(bx + dir * 6, groundY - bh * 0.6, bx + dir * (10 + i), groundY - bh);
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
      ctx.moveTo(tx, groundY - th - 12);
      ctx.lineTo(tx - 11, groundY - 10);
      ctx.lineTo(tx + 11, groundY - 10);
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

  const seed = getDailySnowSeed(referenceDate);
  const step = isMobile ? 12 : 8;

  const samplePoints: Array<{ x: number; y: number }> = [];
  let minTopY = height;
  for (let x = 0; x <= width + step; x += step) {
    const cx = Math.min(width, x);
    const topY = getSnowSurfaceY(cx, width, height, referenceDate);
    if (topY < minTopY) minTopY = topY;
    samplePoints.push({ x: cx, y: topY });
    if (cx === width) break;
  }

  // Sanfter bläulicher Glow entlang der Schneekante (besonders klar bei Tag)
  const glowTop = Math.max(0, minTopY - (isDaylight ? 38 : 26));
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

  // Klares Schneeweiß exakt entlang getSnowSurfaceY
  const snowGrad = ctx.createLinearGradient(0, minTopY, 0, height);
  snowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  snowGrad.addColorStop(0.65, 'rgba(248, 250, 252, 0.98)');
  snowGrad.addColorStop(1, 'rgba(224, 242, 254, 1)');

  ctx.fillStyle = snowGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < samplePoints.length; i++) {
    ctx.lineTo(samplePoints[i].x, samplePoints[i].y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Zarte bläuliche Kantenlinie
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let i = 0; i < samplePoints.length; i++) {
    const pt = samplePoints[i];
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Optional: Leichte flache Schnee-Verwehungen entlang der Schneekante
  if (snowDriftEnabled) {
    const streakCount = isMobile ? 6 : 12;
    ctx.fillStyle = isDarkMode
      ? 'rgba(224, 242, 254, 0.42)'
      : 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < streakCount; i++) {
      const sRand = seededRand(seed + 100 + i * 13);
      const speed = 0.6 + sRand * 1.1;
      const sx = ((i * 211 + t * speed) % (width + 140)) - 70;
      const sy = getSnowSurfaceY(sx, width, height, referenceDate) + 10 + sRand * 18;
      const w = 18 + sRand * 28;
      const h = 2 + sRand * 2.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function hashDaySeed(date: Date): number {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function unitFromSeed(seed: number, offset: number): number {
  const x = Math.sin((seed >>> 0) * 0.00001 + offset * 43.17) * 43758.5453;
  return x - Math.floor(x);
}

export interface TreeSnowState {
  snowAccumulation: number; // 0..1 (wie stark die Zweige eingeschneit sind)
  slidingSnow: Array<{ x: number; y: number; vy: number; vx: number; r: number; alpha: number }>;
}

export interface SnowflakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

function drawTopStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  t: number,
  treeIndex: number
) {
  const pulse = 0.85 + 0.15 * Math.sin(t * 0.04 + treeIndex * 1.7);
  const rOut = outerRadius * pulse;
  const rIn = rOut * 0.42;

  ctx.save();
  // Dezenter, warmer Spitzenstern-Glow
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, rOut * 3.1);
  glow.addColorStop(0, 'rgba(255, 248, 200, 0.72)');
  glow.addColorStop(0.38, 'rgba(251, 191, 36, 0.28)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, rOut * 3.1, 0, Math.PI * 2);
  ctx.fill();

  // 5-zackiger Stern mit zartem Lichtschein
  ctx.shadowColor = 'rgba(253, 224, 71, 0.55)';
  ctx.shadowBlur = 7;
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  for (let p = 0; p < 10; p++) {
    const angle = -Math.PI / 2 + (p * Math.PI) / 5;
    const radius = p % 2 === 0 ? rOut : rIn;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (p === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const christmasPatternCache = new WeakMap<
  CanvasRenderingContext2D,
  {
    needlesImg: HTMLImageElement | null;
    needlesPattern: CanvasPattern | null;
    trunkImg: HTMLImageElement | null;
    trunkPattern: CanvasPattern | null;
  }
>();

function getChristmasPatterns(
  ctx: CanvasRenderingContext2D,
  textures?: LoadedChristmasTextures
): { needlesPattern: CanvasPattern | null; trunkPattern: CanvasPattern | null } {
  const needlesImg =
    textures?.needles && textures.needles.complete && textures.needles.naturalWidth > 0
      ? textures.needles
      : null;
  const trunkImg =
    textures?.trunk && textures.trunk.complete && textures.trunk.naturalWidth > 0
      ? textures.trunk
      : null;

  let entry = christmasPatternCache.get(ctx);
  if (!entry) {
    entry = { needlesImg: null, needlesPattern: null, trunkImg: null, trunkPattern: null };
    christmasPatternCache.set(ctx, entry);
  }

  if (entry.needlesImg !== needlesImg) {
    entry.needlesImg = needlesImg;
    try {
      entry.needlesPattern = needlesImg ? ctx.createPattern(needlesImg, 'repeat') : null;
    } catch {
      entry.needlesPattern = null;
    }
  }
  if (entry.trunkImg !== trunkImg) {
    entry.trunkImg = trunkImg;
    try {
      entry.trunkPattern = trunkImg ? ctx.createPattern(trunkImg, 'repeat') : null;
    } catch {
      entry.trunkPattern = null;
    }
  }

  return { needlesPattern: entry.needlesPattern, trunkPattern: entry.trunkPattern };
}

export function drawChristmasTreesEnhanced(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isDarkMode: boolean,
  isMobile: boolean,
  snowflakes: SnowflakeParticle[],
  treeStates: TreeSnowState[],
  referenceDate: Date = new Date(),
  textures?: LoadedChristmasTextures,
  bonfireActive = false
) {
  ctx.save();
  const { needlesPattern, trunkPattern } = getChristmasPatterns(ctx, textures);

  const seed = hashDaySeed(referenceDate);
  const treeCount = isMobile
    ? 4 + Math.floor(unitFromSeed(seed, 1) * 3) // 4..6
    : 5 + Math.floor(unitFromSeed(seed, 1) * 4); // 5..8

  // State-Array pro Baum initialisieren/angleichen
  while (treeStates.length < treeCount) {
    treeStates.push({ snowAccumulation: 0, slidingSnow: [] });
  }
  if (treeStates.length > treeCount) {
    treeStates.length = treeCount;
  }

  const fireX = getBonfireAnchorX(width);
  const minClearance = bonfireActive ? (isMobile ? 96 : 165) : 0;
  const sinkOffset = isMobile ? 5 : 7;
  const ornamentColors = ['#ef4444', '#facc15', '#38bdf8', '#f472b6'];

  for (let i = 0; i < treeCount; i++) {
    const state = treeStates[i];
    const uPos = unitFromSeed(seed, 10 + i * 7);
    const uHeight = unitFromSeed(seed, 11 + i * 7);
    const uWidth = unitFromSeed(seed, 12 + i * 7);

    const slotWidth = width / treeCount;
    const tx = (i + 0.2 + uPos * 0.6) * slotWidth;

    // Abstand zum Sonnenwendfeuer einhalten, damit das Feuer nicht in einen Baum schneidet
    if (bonfireActive && Math.abs(tx - fireX) < minClearance) {
      continue;
    }

    const groundY = getSnowSurfaceY(tx, width, height, referenceDate) + sinkOffset;

    // 150 % Größe der bisherigen Bäume
    const treeHeight = ((isMobile ? 58 : 85) + uHeight * (isMobile ? 48 : 72)) * 1.5;
    const treeWidth = treeHeight * (0.48 + uWidth * 0.16);
    const sway = Math.sin(t * 0.008 + i * 1.4) * (isMobile ? 1.4 : 2.5);

    const trunkW = Math.max(6, treeWidth * 0.14);
    const trunkH = Math.max(11, treeHeight * 0.14);
    const foliageBaseY = groundY - trunkH * 0.6;
    const foliageHeight = treeHeight - trunkH * 0.5;
    const foliageTopY = foliageBaseY - foliageHeight * 0.96;

    // --- SCHNEEFLOCKEN-KOLLISION & ANSAMMLUNG ---
    for (let s = snowflakes.length - 1; s >= 0; s--) {
      const fl = snowflakes[s];
      if (fl.y >= foliageTopY && fl.y <= groundY) {
        const relY = Math.max(0, Math.min(1, (fl.y - foliageTopY) / Math.max(1, groundY - foliageTopY)));
        const halfWAtY = (treeWidth * 0.52) * relY;
        if (Math.abs(fl.x - (tx + sway * relY)) <= halfWAtY) {
          snowflakes.splice(s, 1);
          state.snowAccumulation = Math.min(1, state.snowAccumulation + 0.045);
        }
      }
    }

    // --- SCHNEE ABRUTSCHEN LASSEN ---
    if (state.snowAccumulation > 0.45) {
      const slideRoll = Math.sin(t * 0.19 + i * 7.3) * 0.5 + 0.5;
      if (slideRoll > 0.965 && state.slidingSnow.length < 18) {
        const spawnRelY = 0.2 + ((i * 37 + Math.floor(t)) % 60) / 100;
        const spawnHalfW = treeWidth * 0.42 * spawnRelY;
        const sideSign = Math.sin(t * 1.7 + i) >= 0 ? 1 : -1;
        state.slidingSnow.push({
          x: tx + sideSign * spawnHalfW * 0.65,
          y: foliageTopY + spawnRelY * foliageHeight * 0.85,
          vy: 1.4 + (i % 3) * 0.35,
          vx: sideSign * 0.45,
          r: isMobile ? 2.2 : 2.8,
          alpha: 0.95,
        });
        state.snowAccumulation = Math.max(0.18, state.snowAccumulation - 0.08);
      }
    }

    // Weicher Kontakt-Schatten direkt unter dem Stamm auf der Schneedecke
    const shadowRx = Math.max(trunkW * 1.65, treeWidth * 0.26);
    const shadowRy = Math.max(3.6, trunkW * 0.36);
    ctx.save();
    ctx.translate(tx, groundY + 1);
    ctx.scale(shadowRx, shadowRy);
    const contactShadow = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    contactShadow.addColorStop(0, isDarkMode ? 'rgba(15, 23, 42, 0.46)' : 'rgba(15, 23, 42, 0.28)');
    contactShadow.addColorStop(0.6, isDarkMode ? 'rgba(15, 23, 42, 0.18)' : 'rgba(15, 23, 42, 0.1)');
    contactShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = contactShadow;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Stamm (mit Baumstamm_Textur.jpeg geclippt, sauberer Fallback auf flachen Vektor)
    const trunkX = tx - trunkW / 2;
    const trunkY = groundY - trunkH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(trunkX, trunkY, trunkW, trunkH);
    ctx.clip();

    ctx.fillStyle = isDarkMode ? '#3f2718' : '#5c3a21';
    ctx.fillRect(trunkX, trunkY, trunkW, trunkH);

    if (trunkPattern) {
      try {
        trunkPattern.setTransform(
          new DOMMatrix().translate(trunkX + i * 17, trunkY).scale(0.18, 0.2)
        );
      } catch {
        // ältere Browser ignorieren setTransform
      }
      ctx.globalAlpha = isDarkMode ? 0.8 : 0.94;
      ctx.fillStyle = trunkPattern;
      ctx.fillRect(trunkX, trunkY, trunkW, trunkH);
      ctx.globalAlpha = 1;
    }

    // Zylindrische Rinden-Schattierung
    const barkShade = ctx.createLinearGradient(trunkX, trunkY, trunkX + trunkW, trunkY);
    barkShade.addColorStop(0, 'rgba(10, 6, 4, 0.42)');
    barkShade.addColorStop(0.38, 'rgba(255, 240, 220, 0.08)');
    barkShade.addColorStop(1, 'rgba(10, 6, 4, 0.48)');
    ctx.fillStyle = barkShade;
    ctx.fillRect(trunkX, trunkY, trunkW, trunkH);
    ctx.restore();

    // 3 gestaffelte Tannen-Etagen von unten nach oben
    const tiers = 3;
    let highestTipX = tx;
    let highestTipY = foliageTopY;

    for (let tier = 0; tier < tiers; tier++) {
      const progress = tier / tiers;
      const tierBottomY = foliageBaseY - progress * foliageHeight * 0.68;
      const tierTopY = tierBottomY - foliageHeight * 0.48;
      const tierHalfW = (treeWidth * 0.5) * (1 - progress * 0.28);
      const tipX = tx + sway * (1 + progress * 0.4);
      const rightX = tx + tierHalfW + sway * 0.4;
      const leftX = tx - tierHalfW + sway * 0.2;
      const curveMidX = tx + sway * 0.2;
      const curveMidY = tierBottomY + 6;

      if (tier === tiers - 1) {
        highestTipX = tipX;
        highestTipY = tierTopY;
      }

      const tierPath = new Path2D();
      tierPath.moveTo(tipX, tierTopY);
      tierPath.lineTo(rightX, tierBottomY);
      tierPath.quadraticCurveTo(curveMidX, curveMidY, leftX, tierBottomY);
      tierPath.closePath();

      const treeGrad = ctx.createLinearGradient(tx, tierTopY, tx, tierBottomY);
      if (isDarkMode) {
        treeGrad.addColorStop(0, '#15803d');
        treeGrad.addColorStop(0.6, '#166534');
        treeGrad.addColorStop(1, '#14532d');
      } else {
        treeGrad.addColorStop(0, '#16a34a');
        treeGrad.addColorStop(0.65, '#15803d');
        treeGrad.addColorStop(1, '#166534');
      }

      ctx.save();
      ctx.clip(tierPath);

      // Basis-Farbverlauf (dient gleichzeitig als Fallback ohne Textur)
      ctx.fillStyle = treeGrad;
      ctx.fill(tierPath);

      // Feine Tannennadel-Textur (Skalierung 0.15 im Bereich 0.12–0.18)
      if (needlesPattern) {
        const needleScale = 0.14 + (i % 3) * 0.015;
        try {
          needlesPattern.setTransform(
            new DOMMatrix()
              .translate(tx + sway * 0.25 + i * 37, tierTopY + tier * 29)
              .scale(needleScale, needleScale)
          );
        } catch {
          // Fallback ohne setTransform
        }
        ctx.globalAlpha = isDarkMode ? 0.8 : 0.92;
        ctx.fillStyle = needlesPattern;
        ctx.fill(tierPath);
        ctx.globalAlpha = 1;
      }

      // Tiefere Schattierung am unteren Rand jeder Etage
      const bottomShadow = ctx.createLinearGradient(tipX, tierTopY, tipX, tierBottomY + 6);
      bottomShadow.addColorStop(0, 'rgba(10, 25, 15, 0)');
      bottomShadow.addColorStop(0.55, 'rgba(10, 25, 15, 0.14)');
      bottomShadow.addColorStop(1, 'rgba(10, 25, 15, 0.42)');
      ctx.fillStyle = bottomShadow;
      ctx.fill(tierPath);

      // Weiche, verlaufende Schnee-Highlights nur auf den oberen Etagen-Kanten (kein harter Außenrand)
      const leftEdgeGlow = ctx.createLinearGradient(
        tipX,
        tierTopY,
        leftX,
        tierBottomY
      );
      leftEdgeGlow.addColorStop(0, 'rgba(248, 250, 252, 0.56)');
      leftEdgeGlow.addColorStop(0.45, 'rgba(248, 250, 252, 0.24)');
      leftEdgeGlow.addColorStop(1, 'rgba(248, 250, 252, 0)');
      ctx.strokeStyle = leftEdgeGlow;
      ctx.lineWidth = isMobile ? 2.4 : 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tipX, tierTopY + 1);
      ctx.lineTo(leftX + (tipX - leftX) * 0.14, tierBottomY - (tierBottomY - tierTopY) * 0.14);
      ctx.stroke();

      const rightEdgeGlow = ctx.createLinearGradient(
        tipX,
        tierTopY,
        rightX,
        tierBottomY
      );
      rightEdgeGlow.addColorStop(0, 'rgba(248, 250, 252, 0.42)');
      rightEdgeGlow.addColorStop(0.42, 'rgba(248, 250, 252, 0.16)');
      rightEdgeGlow.addColorStop(1, 'rgba(248, 250, 252, 0)');
      ctx.strokeStyle = rightEdgeGlow;
      ctx.lineWidth = isMobile ? 2.0 : 2.6;
      ctx.beginPath();
      ctx.moveTo(tipX, tierTopY + 1);
      ctx.lineTo(rightX - (rightX - tipX) * 0.14, tierBottomY - (tierBottomY - tierTopY) * 0.14);
      ctx.stroke();

      // Weiche Schnee-Lippe entlang der unteren Etagenkante (subtil, gebrochen statt Rahmenstrich)
      const rimGlow = ctx.createLinearGradient(leftX, tierBottomY, rightX, tierBottomY);
      rimGlow.addColorStop(0, 'rgba(248, 250, 252, 0)');
      rimGlow.addColorStop(0.28, 'rgba(248, 250, 252, 0.22)');
      rimGlow.addColorStop(0.5, 'rgba(248, 250, 252, 0.34)');
      rimGlow.addColorStop(0.72, 'rgba(248, 250, 252, 0.22)');
      rimGlow.addColorStop(1, 'rgba(248, 250, 252, 0)');
      ctx.strokeStyle = rimGlow;
      ctx.lineWidth = isMobile ? 1.8 : 2.4;
      ctx.beginPath();
      ctx.moveTo(leftX + (rightX - leftX) * 0.08, tierBottomY - 0.5);
      ctx.quadraticCurveTo(curveMidX, curveMidY - 1.5, rightX - (rightX - leftX) * 0.08, tierBottomY - 0.5);
      ctx.stroke();

      ctx.restore();

      // --- WEISSFÄRBUNG DURCH SCHNEEANSAMMLUNG ---
      if (state.snowAccumulation > 0.02) {
        const snowAlpha = Math.min(0.92, state.snowAccumulation * 0.95);
        ctx.fillStyle = `rgba(248, 250, 252, ${snowAlpha})`;
        const snowDepth = 0.22 + state.snowAccumulation * 0.34;
        ctx.beginPath();
        ctx.moveTo(tipX, tierTopY);
        ctx.lineTo(
          tipX + (rightX - tipX) * snowDepth,
          tierTopY + (tierBottomY - tierTopY) * snowDepth
        );
        ctx.quadraticCurveTo(
          tipX,
          tierTopY + (tierBottomY - tierTopY) * (snowDepth + 0.06),
          tipX + (leftX - tipX) * snowDepth,
          tierTopY + (tierBottomY - tierTopY) * snowDepth
        );
        ctx.closePath();
        ctx.fill();
      }

      // --- KETTEN / GIRLANDEN AN DEN ETAGEN (mit dezentem warmem Glow) ---
      const garlandY = tierBottomY - (tierBottomY - tierTopY) * 0.34;
      const gSpan = tierHalfW * 0.72;
      ctx.save();
      ctx.shadowColor = 'rgba(253, 224, 71, 0.48)';
      ctx.shadowBlur = isMobile ? 4 : 6;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.76)';
      ctx.lineWidth = isMobile ? 1.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(tx - gSpan + sway * 0.25, garlandY - 3);
      ctx.quadraticCurveTo(tx + sway * 0.3, garlandY + 9, tx + gSpan + sway * 0.35, garlandY - 2);
      ctx.stroke();
      ctx.restore();

      // --- BUNTE KUGELN (mit sanftem, warmem Lichtschein) ---
      const ornamentCount = 3;
      const ornamentR = isMobile ? 2.8 : 3.6;
      for (let o = 0; o < ornamentCount; o++) {
        const rel = -0.48 + o * 0.48;
        const ox = tx + tierHalfW * rel + sway * 0.3;
        const oy = tierBottomY - (tierBottomY - tierTopY) * (0.24 + (o % 2) * 0.18);
        const color = ornamentColors[(i + tier + o) % ornamentColors.length];

        const ornGlow = ctx.createRadialGradient(ox, oy, ornamentR * 0.4, ox, oy, ornamentR * 2.4);
        ornGlow.addColorStop(0, `${color}48`);
        ornGlow.addColorStop(1, `${color}00`);
        ctx.fillStyle = ornGlow;
        ctx.beginPath();
        ctx.arc(ox, oy, ornamentR * 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(ox, oy, ornamentR, 0, Math.PI * 2);
        ctx.fill();

        // Kleiner Glanzpunkt auf der Kugel
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.arc(ox - 1, oy - 1, isMobile ? 0.9 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // --- KONSTANTE GELBE LICHTER + WARMER AMBIENT-GLOW + UNREGELMÄSSIGE PEAKS ---
      const bulbCount = 3;
      for (let b = 0; b < bulbCount; b++) {
        const side = -0.55 + b * 0.55;
        const bx = tx + tierHalfW * side + sway * 0.32;
        const by = tierBottomY - (tierBottomY - tierTopY) * 0.42;

        // Dezenter dauerhafter warmer Schein
        const baseGlowR = isMobile ? 5.5 : 8;
        const baseGlow = ctx.createRadialGradient(bx, by, 0, bx, by, baseGlowR);
        baseGlow.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
        baseGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = baseGlow;
        ctx.beginPath();
        ctx.arc(bx, by, baseGlowR, 0, Math.PI * 2);
        ctx.fill();

        // Konstantes gelbes Licht immer sichtbar
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(bx, by, isMobile ? 2.1 : 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Unregelmäßige weiche Glow-Spitzen
        const burstWave = Math.sin(t * 0.035 + i * 2.1 + tier * 3.7 + b * 5.3) * 0.5 + 0.5;
        const burstWave2 = Math.sin(t * 0.017 + b * 4.1 - i * 1.9) * 0.5 + 0.5;
        const glowPeak = Math.pow(burstWave * burstWave2, 3); // seltenere, weiche Peaks
        if (glowPeak > 0.08) {
          const glowR = (isMobile ? 6.5 : 10) * (0.6 + glowPeak * 1.1);
          const bulbGlow = ctx.createRadialGradient(bx, by, 0, bx, by, glowR);
          bulbGlow.addColorStop(0, `rgba(254, 240, 138, ${0.72 * glowPeak})`);
          bulbGlow.addColorStop(0.5, `rgba(250, 204, 21, ${0.26 * glowPeak})`);
          bulbGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = bulbGlow;
          ctx.beginPath();
          ctx.arc(bx, by, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // --- STERN AUF DER BAUMSPITZE ---
    drawTopStar(ctx, highestTipX, highestTipY - (isMobile ? 3 : 4), isMobile ? 6.5 : 8.5, t, i);

    // --- ABRUTSCHENDEN SCHNEE ANIMIEREN & IN DIE SCHNEEDECKE UNTEN LEITEN ---
    for (let sIdx = state.slidingSnow.length - 1; sIdx >= 0; sIdx--) {
      const drop = state.slidingSnow[sIdx];
      drop.y += drop.vy;
      drop.x += drop.vx;
      drop.vy += 0.08;

      ctx.fillStyle = `rgba(255, 255, 255, ${drop.alpha})`;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
      ctx.fill();

      // Wenn unten in der Schneedecke angekommen, entfernen
      const dropFloorY = getSnowSurfaceY(drop.x, width, height, referenceDate) + 2;
      if (drop.y >= dropFloorY) {
        state.slidingSnow.splice(sIdx, 1);
      }
    }
  }

  ctx.restore();
}

function hashDaySeedForForest(date: Date): number {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function unitForestSeed(seed: number, offset: number): number {
  const x = Math.sin((seed >>> 0) * 0.00001 + offset * 37.91) * 43758.5453;
  return x - Math.floor(x);
}

function drawSingleConifer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  treeH: number,
  treeW: number,
  sway: number,
  seedOffset = 0,
  seed = 1
) {
  const tiers = 5;
  const trunkH = treeH * 0.12;
  const trunkW = Math.max(3.5, treeW * 0.1);
  ctx.fillRect(cx - trunkW / 2, baseY - trunkH, trunkW, trunkH);

  const crownH = treeH - trunkH * 0.5;
  for (let tier = 0; tier < tiers; tier++) {
    const p = tier / tiers;
    const jitterL = 0.86 + unitForestSeed(seed, seedOffset + tier * 7 + 1) * 0.28;
    const jitterR = 0.86 + unitForestSeed(seed, seedOffset + tier * 7 + 2) * 0.28;
    const sagJitter = (unitForestSeed(seed, seedOffset + tier * 7 + 3) - 0.5) * 6;
    const topJitter = (unitForestSeed(seed, seedOffset + tier * 7 + 4) - 0.5) * 5;
    const bottomY = baseY - trunkH * 0.45 - p * crownH * 0.64;
    const topY = bottomY - crownH * (0.36 + (tier === tiers - 1 ? 0.08 : 0)) + topJitter;
    const halfBase = (treeW * 0.5) * (1 - p * 0.32);
    const tierSway = sway * (0.28 + p * 0.72);
    const tipX = cx + tierSway * 1.15 + (unitForestSeed(seed, seedOffset + tier * 7 + 5) - 0.5) * 5;
    const rightX = cx + halfBase * jitterR + tierSway * 0.38;
    const leftX = cx - halfBase * jitterL + tierSway * 0.22;

    ctx.beginPath();
    ctx.moveTo(tipX, topY);
    // Subtle jagged mid-bough indentation on right edge
    ctx.lineTo(
      tipX + (rightX - tipX) * 0.54,
      topY + (bottomY - topY) * 0.52 - 3
    );
    ctx.lineTo(rightX, bottomY + sagJitter * 0.35);
    ctx.quadraticCurveTo(
      cx + tierSway * 0.2,
      bottomY + 6 + sagJitter * 0.5,
      leftX,
      bottomY - sagJitter * 0.35
    );
    ctx.lineTo(
      tipX + (leftX - tipX) * 0.54,
      topY + (bottomY - topY) * 0.52 - 2
    );
    ctx.closePath();
    ctx.fill();
  }
}

function drawSingleDeciduousTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  treeH: number,
  treeW: number,
  sway: number,
  seedOffset: number,
  seed: number
) {
  const trunkH = treeH * 0.27;
  const trunkW = Math.max(4.5, treeW * 0.12);
  ctx.fillRect(cx - trunkW / 2 + sway * 0.15, baseY - trunkH, trunkW, trunkH);

  const canopyCenterY = baseY - trunkH - treeH * 0.34 + sway * 0.38;
  const rx = treeW * 0.5;
  const ry = treeH * 0.36;

  // Offset asymmetric main crown body
  const mainSkew = (unitForestSeed(seed, seedOffset + 91) - 0.5) * rx * 0.24;
  ctx.beginPath();
  ctx.ellipse(cx + sway * 0.48 + mainSkew, canopyCenterY, rx * 0.94, ry * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  // Irregular multi-lobe crown puffs for broken, organic treeline
  const puffs = 5;
  for (let p = 0; p < puffs; p++) {
    const uA = unitForestSeed(seed, seedOffset + p * 5 + 1);
    const uR = unitForestSeed(seed, seedOffset + p * 5 + 2);
    const uX = unitForestSeed(seed, seedOffset + p * 5 + 3);
    const uY = unitForestSeed(seed, seedOffset + p * 5 + 4);
    const ang = -Math.PI * 0.96 + (p / (puffs - 1)) * Math.PI * 0.92 + (uA - 0.5) * 0.35;
    const px = cx + sway * 0.55 + Math.cos(ang) * rx * (0.42 + uX * 0.34);
    const py = canopyCenterY + Math.sin(ang) * ry * (0.34 + uY * 0.38);
    const pr = Math.min(rx, ry) * (0.36 + uR * 0.28);

    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawForestSilhouetteAndGrass(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isDarkMode: boolean,
  isMobile: boolean,
  referenceDate: Date = new Date(),
  bonfireActive = false
) {
  ctx.save();

  const summerConfig = resolveSummerBackdropConfig({
    width,
    isNight: true,
    isRaining: false,
    hasThunder: false,
  });

  const seed = hashDaySeedForForest(referenceDate);
  const groundAnchorY = getGroundY(height, isMobile);
  const baseGroundY = getGroundY(height, isMobile, isMobile ? 16 : 24);
  const jitterPx = summerConfig.grassEdgeJitterPx;

  // 1. Hintere Waldschicht (sanfte, weiter entfernte Baumlinie mit unregelmäßigen Kronen)
  const backRidgeStep = isMobile ? 22 : 18;
  ctx.save();
  ctx.fillStyle = isDarkMode
    ? summerConfig.forestBackTint
    : 'rgba(20, 62, 54, 0.42)';

  // Durchgehender unregelmäßiger Hügel-/Wald-Horizont hinter den Bäumen
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + backRidgeStep; x += backRidgeStep) {
    const cx = Math.min(width, x);
    const ridgeH =
      (isMobile ? 48 : 76) +
      Math.sin(cx * 0.0045 + unitForestSeed(seed, 51) * 6.28) * (isMobile ? 18 : 28) +
      Math.cos(cx * 0.013 + unitForestSeed(seed, 52) * 6.28) * (isMobile ? 10 : 16) +
      (unitForestSeed(seed, 500 + Math.floor(cx / backRidgeStep)) - 0.5) * jitterPx * 1.4;
    ctx.lineTo(cx, baseGroundY - ridgeH);
    if (cx === width) break;
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  const backCount = isMobile ? 13 : 22;
  const backMinH = isMobile ? 125 : 195;
  const backMaxH = isMobile ? 230 : 345;

  for (let i = 0; i < backCount; i++) {
    const uType = unitForestSeed(seed, 1000 + i * 13);
    const uH = unitForestSeed(seed, 1100 + i * 13);
    const uW = unitForestSeed(seed, 1200 + i * 13);
    const uX = unitForestSeed(seed, 1300 + i * 13);

    const slotW = width / backCount;
    const cx = (i + 0.08 + uX * 0.84) * slotW;
    const treeH = backMinH + uH * (backMaxH - backMinH);
    const treeW = treeH * (0.42 + uW * 0.28);
    const sway = Math.sin(t * 0.0055 + i * 1.15) * (isMobile ? 1.2 : 2.1);

    if (uType < 0.5) {
      drawSingleConifer(ctx, cx, baseGroundY - 8, treeH, treeW, sway, 1500 + i * 19, seed);
    } else {
      drawSingleDeciduousTree(ctx, cx, baseGroundY - 8, treeH, treeW, sway, 1400 + i * 13, seed);
    }
  }
  ctx.restore();

  // 2. Vordere Waldschicht (dunklere, näher gelegene Silhouette für Tiefenstaffelung)
  const frontCount = isMobile ? 11 : 18;
  const frontMinH = isMobile ? 96 : 148;
  const frontMaxH = isMobile ? 178 : 272;

  ctx.save();
  ctx.fillStyle = isDarkMode
    ? summerConfig.forestFrontTint
    : 'rgba(13, 38, 32, 0.72)';

  // Niedrigere, unregelmäßige Strauch-/Unterholz-Kante vor den Stämmen
  const shrubStep = isMobile ? 16 : 14;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + shrubStep; x += shrubStep) {
    const cx = Math.min(width, x);
    const shrubH =
      (isMobile ? 22 : 34) +
      Math.sin(cx * 0.011 + unitForestSeed(seed, 71) * 6.28) * (isMobile ? 8 : 13) +
      (unitForestSeed(seed, 750 + Math.floor(cx / shrubStep)) - 0.5) * jitterPx * 1.8;
    ctx.lineTo(cx, baseGroundY - shrubH);
    if (cx === width) break;
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < frontCount; i++) {
    const uType = unitForestSeed(seed, 2000 + i * 17);
    const uH = unitForestSeed(seed, 2100 + i * 17);
    const uW = unitForestSeed(seed, 2200 + i * 17);
    const uX = unitForestSeed(seed, 2300 + i * 17);

    const slotW = width / frontCount;
    const cx = (i + 0.1 + uX * 0.8) * slotW;
    const treeH = frontMinH + uH * (frontMaxH - frontMinH);
    const treeW = treeH * (0.45 + uW * 0.28);
    const sway = Math.sin(t * 0.008 + i * 1.45) * (isMobile ? 1.6 : 2.9);

    if (uType < 0.46) {
      drawSingleConifer(ctx, cx, baseGroundY, treeH, treeW, sway, 2500 + i * 23, seed);
    } else {
      drawSingleDeciduousTree(ctx, cx, baseGroundY, treeH, treeW, sway, 2400 + i * 17, seed);
    }
  }
  ctx.restore();

  // Optionaler weicher Warm-Glow an Gras-/Kronenlinie NUR bei aktivem Sonnenwendfeuer
  if (bonfireActive) {
    const fireX = getBonfireAnchorX(width);
    const glowR = isMobile ? Math.min(width * 0.55, 220) : Math.min(width * 0.34, 380);
    const flicker = 0.88 + 0.12 * Math.sin(t * 0.09);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const fireRim = ctx.createRadialGradient(
      fireX,
      baseGroundY - 6,
      12,
      fireX,
      baseGroundY - 12,
      glowR
    );
    fireRim.addColorStop(0, `rgba(255, 194, 112, ${(0.36 * flicker).toFixed(3)})`);
    fireRim.addColorStop(0.32, `rgba(249, 115, 22, ${(0.2 * flicker).toFixed(3)})`);
    fireRim.addColorStop(0.68, `rgba(234, 88, 12, ${(0.07 * flicker).toFixed(3)})`);
    fireRim.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = fireRim;
    ctx.beginPath();
    ctx.ellipse(fireX, baseGroundY - 18, glowR, glowR * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Grasboden mit unregelmäßiger Kontur (grassEdgeJitterPx) & wiegenden Grashalmen
  const grassBedH = isMobile ? 26 : 36;
  const grassStep = isMobile ? 12 : 10;
  const grassTopPoints: Array<{ x: number; y: number }> = [];

  for (let x = 0; x <= width + grassStep; x += grassStep) {
    const cx = Math.min(width, x);
    const idx = Math.floor(cx / grassStep);
    const wave =
      Math.sin(cx * 0.017 + unitForestSeed(seed, 88) * 6.28) * (jitterPx * 0.65) +
      Math.cos(cx * 0.043 + unitForestSeed(seed, 89) * 6.28) * (jitterPx * 0.35);
    const micro = (unitForestSeed(seed, 2800 + idx * 7) - 0.5) * jitterPx * 1.1;
    grassTopPoints.push({
      x: cx,
      y: baseGroundY - grassBedH * 0.45 + wave + micro,
    });
    if (cx === width) break;
  }

  const bedGrad = ctx.createLinearGradient(0, baseGroundY - grassBedH * 0.7, 0, height);
  if (isDarkMode) {
    bedGrad.addColorStop(0, 'rgba(11, 24, 28, 0.92)');
    bedGrad.addColorStop(1, 'rgba(5, 11, 16, 0.98)');
  } else {
    bedGrad.addColorStop(0, 'rgba(20, 83, 45, 0.74)');
    bedGrad.addColorStop(1, 'rgba(12, 48, 30, 0.94)');
  }

  ctx.fillStyle = bedGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < grassTopPoints.length; i++) {
    ctx.lineTo(grassTopPoints[i].x, grassTopPoints[i].y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Zarte warme Gras-Kantenlinie nur bei aktivem Sonnenwendfeuer
  if (bonfireActive) {
    const fireX = getBonfireAnchorX(width);
    const span = isMobile ? 165 : 270;
    const edgeGlow = ctx.createLinearGradient(fireX - span, 0, fireX + span, 0);
    edgeGlow.addColorStop(0, 'rgba(251, 146, 60, 0)');
    edgeGlow.addColorStop(0.5, 'rgba(253, 186, 116, 0.45)');
    edgeGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.strokeStyle = edgeGlow;
    ctx.lineWidth = isMobile ? 1.8 : 2.2;
    ctx.beginPath();
    for (let i = 0; i < grassTopPoints.length; i++) {
      const pt = grassTopPoints[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  const bladeSpacing = isMobile ? 7 : 6;
  const bladeCount = Math.ceil(width / bladeSpacing) + 2;

  ctx.lineCap = 'round';
  for (let b = 0; b < bladeCount; b++) {
    const uLen = unitForestSeed(seed, 3000 + b * 3);
    const uLean = unitForestSeed(seed, 3100 + b * 3);
    const uClump = unitForestSeed(seed, 3200 + b * 3);
    const bx = b * bladeSpacing + (uLean - 0.5) * 5;
    const localJitter =
      Math.sin(bx * 0.017 + unitForestSeed(seed, 88) * 6.28) * (jitterPx * 0.45) +
      (uClump - 0.5) * jitterPx * 0.7;
    const by = groundAnchorY + localJitter * 0.45 - (b % 2 === 0 ? 1 : -3);
    const bladeH = (isMobile ? 11 : 16) + uLen * (isMobile ? 19 : 28);
    const windSway =
      Math.sin(t * 0.014 + b * 0.37) * (isMobile ? 2.4 : 4.1) +
      (uLean - 0.5) * 6.5;

    ctx.strokeStyle =
      b % 3 === 0
        ? isDarkMode
          ? 'rgba(38, 92, 76, 0.58)'
          : 'rgba(22, 163, 74, 0.72)'
        : isDarkMode
          ? 'rgba(16, 46, 42, 0.68)'
          : 'rgba(21, 128, 61, 0.62)';
    ctx.lineWidth = isMobile ? 1.15 : 1.45;

    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + windSway * 0.4, by - bladeH * 0.55, bx + windSway, by - bladeH);
    ctx.stroke();
  }

  ctx.restore();
}

export interface BubbleParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  wobblePhase: number;
  wobbleSpeed: number;
  alpha: number;
}

export function drawBubbles(
  ctx: CanvasRenderingContext2D,
  bubbles: BubbleParticle[],
  t: number,
  isDaylight: boolean,
  isDarkMode: boolean,
  opacityMultiplier = 1
) {
  if (opacityMultiplier <= 0.01) return;
  ctx.save();

  const useDayContrast = isDaylight || !isDarkMode;

  for (const b of bubbles) {
    const wobbleX = Math.sin(t * b.wobbleSpeed + b.wobblePhase) * 0.45;
    const bx = b.x + wobbleX;
    const by = b.y;
    const r = b.r;

    const baseAlpha =
      (useDayContrast
        ? Math.min(0.95, b.alpha * 1.85 + 0.25)
        : Math.min(0.85, b.alpha)) * opacityMultiplier;
    if (baseAlpha <= 0.01) continue;

    ctx.save();

    // 1. Zarter Innen-Schimmer (am Tag etwas deutlicher)
    const innerGrad = ctx.createRadialGradient(
      bx - r * 0.28,
      by - r * 0.28,
      r * 0.08,
      bx,
      by,
      r
    );
    if (useDayContrast) {
      innerGrad.addColorStop(0, `rgba(255, 255, 255, ${(baseAlpha * 0.35).toFixed(3)})`);
      innerGrad.addColorStop(0.7, `rgba(224, 242, 254, ${(baseAlpha * 0.14).toFixed(3)})`);
      innerGrad.addColorStop(1, `rgba(255, 255, 255, ${(baseAlpha * 0.45).toFixed(3)})`);
    } else {
      innerGrad.addColorStop(0, `rgba(224, 242, 254, ${(baseAlpha * 0.14).toFixed(3)})`);
      innerGrad.addColorStop(0.75, `rgba(125, 211, 252, ${(baseAlpha * 0.05).toFixed(3)})`);
      innerGrad.addColorStop(1, `rgba(186, 230, 253, ${(baseAlpha * 0.22).toFixed(3)})`);
    }

    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    // 2. Bei Tag: feine dunklere Kontur für klare Trennung vom blauen Himmel
    if (useDayContrast) {
      ctx.strokeStyle = `rgba(3, 105, 161, ${(baseAlpha * 0.45).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, r * 0.065);
      ctx.beginPath();
      ctx.arc(bx + 0.6, by + 0.6, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Haupt-Blasenrand
    ctx.strokeStyle = useDayContrast
      ? `rgba(255, 255, 255, ${(baseAlpha * 0.92).toFixed(3)})`
      : `rgba(186, 230, 253, ${(baseAlpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = useDayContrast ? Math.max(1.4, r * 0.075) : Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Klarer weißer Glanzpunkt / Reflex oben links
    ctx.fillStyle = useDayContrast
      ? `rgba(255, 255, 255, ${(Math.min(1, baseAlpha * 1.05)).toFixed(3)})`
      : `rgba(248, 250, 252, ${(baseAlpha * 0.65).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(
      bx - r * 0.34,
      by - r * 0.34,
      Math.max(1.8, r * 0.22),
      Math.max(1.1, r * 0.12),
      -Math.PI / 4,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

export const SeasonalBackgroundCanvas: React.FC<Props> = ({
  theme,
  auroraActive,
  rainActive = false,
  autumnGaleActive = false,
  hasThunder = false,
  snowGroundActive = false,
  snowDriftEnabled = true,
  christmasTreesActive = theme === 'christmas',
  bonfireActive = false,
  isDarkMode,
  enabled = true,
  referenceDate,
}) => {
  const groundCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const auroraCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveDate = referenceDate ?? new Date();
  const dateKey = `${effectiveDate.getFullYear()}-${String(effectiveDate.getMonth() + 1).padStart(2, '0')}-${String(effectiveDate.getDate()).padStart(2, '0')}`;
  const skyCycle = resolveSkyCycleState(effectiveDate);
  const isDaylight =
    skyCycle.horizonGlowAlpha < 0.15 && (skyCycle.suggestedTheme === 'light' || !isDarkMode);
  const isDaylightRef = useRef<boolean>(isDaylight);
  isDaylightRef.current = isDaylight;
  const referenceDateRef = useRef<Date>(effectiveDate);
  referenceDateRef.current = effectiveDate;
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const burstQueueRef = useRef<Array<{ x: number; y: number; theme: SeasonThemeId }>>([]);
  const particlesRef = useRef<Particle[]>([]);
  const treeStatesRef = useRef<TreeSnowState[]>([]);
  const christmasTexturesRef = useRef<LoadedChristmasTextures>(
    getCachedChristmasTextures() ?? { needles: null, trunk: null }
  );
  const groundRedrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!christmasTreesActive) return;
    const cached = getCachedChristmasTextures();
    if (cached && (cached.needles || cached.trunk)) {
      christmasTexturesRef.current = cached;
      groundRedrawRef.current?.();
      return;
    }

    let cancelled = false;
    loadChristmasTextures().then((loaded) => {
      if (cancelled) return;
      christmasTexturesRef.current = loaded;
      groundRedrawRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, [christmasTreesActive]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };
    const isDailySpecial =
      theme === 'valentines' || theme === 'womens_day' || theme === 'mens_day';
    const onPointerDown = (e: PointerEvent) => {
      if (!enabled || !isDailySpecial) return;
      burstQueueRef.current.push({ x: e.clientX, y: e.clientY, theme });
    };
    const onClick = (e: MouseEvent) => {
      if (isDailySpecial || theme === 'star_wars_day') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input, select, textarea, label, [role="button"]')) {
        return;
      }
      burstQueueRef.current.push({ x: e.clientX, y: e.clientY, theme });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('click', onClick, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('click', onClick);
    };
  }, [theme, enabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const auroraCanvas = auroraCanvasRef.current;
    const auroraCtx = auroraCanvas?.getContext('2d') ?? null;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (
      !enabled ||
      motionQuery?.matches ||
      ((theme === 'none' || theme === 'star_wars_day') &&
        !auroraActive &&
        !rainActive &&
        !autumnGaleActive)
    ) {
      particlesRef.current = [];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (auroraCanvas && auroraCtx) {
        auroraCtx.clearRect(0, 0, auroraCanvas.width, auroraCanvas.height);
      }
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
      if (auroraCanvas && auroraCtx) {
        auroraCanvas.width = Math.floor(width * dpr);
        auroraCanvas.height = Math.floor(height * dpr);
        auroraCanvas.style.width = `${width}px`;
        auroraCanvas.style.height = `${height}px`;
        auroraCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.visualViewport?.addEventListener('resize', resize, { passive: true });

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
      fireworks: isDarkMode
        ? ['#fb7185', '#facc15', '#38bdf8', '#4ade80', '#c084fc', '#fb923c']
        : ['#e11d48', '#d97706', '#0284c7', '#16a34a', '#7c3aed', '#ea580c'],
      valentinesHeart: ['#ff4d6d', '#e63946', '#ff758f'],
      valentinesPetal: ['#ff4d6d', '#e63946', '#ff758f'],
      womensDay: ['#ff3b5c', '#ef4444', '#fb7185'],
      mensDay: ['#3b82f6', '#60a5fa', '#2563eb'],
      springLeaf: isDarkMode
        ? ['#86efac', '#4ade80', '#a7f3d0', '#bef264']
        : ['#16a34a', '#22c55e', '#15803d', '#65a30d'],
      springSprout: isDarkMode
        ? ['#6ee7b7', '#4ade80', '#86efac']
        : ['#15803d', '#16a34a', '#0d9488'],
      springPollen: isDarkMode
        ? ['#fef9c3', '#dcfce7', '#ecfccb']
        : ['#ca8a04', '#65a30d', '#fef08a'],
      oktoberfestGlow: isDarkMode
        ? ['#fef08a', '#fbbf24', '#f59e0b']
        : ['#d97706', '#f59e0b', '#fbbf24'],
      oktoberfestDiamond: isDarkMode
        ? ['#3b82f6', '#93c5fd', '#cbd5e1', '#1e3a5f']
        : ['#1e3a5f', '#2563eb', '#64748b', '#93c5fd'],
      oktoberfestPretzel: isDarkMode ? ['#d97706', '#b45309', '#f59e0b'] : ['#92400e', '#b45309', '#d97706'],
      oktoberfestHop: isDarkMode ? ['#84cc16', '#65a30d', '#a3e635'] : ['#4d7c0f', '#65a30d', '#3f6212'],
    };

    const particles: Particle[] = [];
    particlesRef.current = particles;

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
      } else if (kind === 'spring_equinox') {
        const roll = Math.random();
        if (roll < 0.32) {
          color = palette.springPollen[Math.floor(Math.random() * palette.springPollen.length)];
          return {
            x,
            y,
            prevX: x,
            prevY: y,
            vx: 0.12 + (Math.random() - 0.35) * 0.32,
            vy: -0.18 + Math.random() * 0.42,
            size: (isMobile ? 2.4 : 3.2) + Math.random() * 2.8,
            depth,
            rotation: 0,
            vRot: 0,
            phase: Math.random() * Math.PI * 2,
            color,
            kind: 'spring_pollen',
            alpha: isDarkMode ? 0.36 + Math.random() * 0.34 : 0.4 + Math.random() * 0.32,
            pulseSpeed: 0.02 + Math.random() * 0.025,
            life: 0,
            maxLife: 999999,
          };
        }
        if (roll < 0.64) {
          color = palette.springSprout[Math.floor(Math.random() * palette.springSprout.length)];
          return {
            x,
            y,
            prevX: x,
            prevY: y,
            vx: 0.28 + Math.random() * 0.42,
            vy: (0.34 + Math.random() * 0.46) * depth,
            size: (isMobile ? 8.5 : 11) + Math.random() * 5,
            depth,
            rotation: (Math.random() - 0.5) * 0.8,
            vRot: (Math.random() - 0.5) * 0.016,
            phase: Math.random() * Math.PI * 2,
            color,
            kind: 'spring_sprout',
            alpha: isDarkMode ? 0.58 + Math.random() * 0.26 : 0.62 + Math.random() * 0.24,
            life: 0,
            maxLife: 999999,
          };
        }
        color = palette.springLeaf[Math.floor(Math.random() * palette.springLeaf.length)];
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: 0.34 + Math.random() * 0.5,
          vy: (0.4 + Math.random() * 0.54) * depth,
          size: (isMobile ? 7.5 : 9.5) + Math.random() * 4.5,
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.024,
          phase: Math.random() * Math.PI * 2,
          color,
          kind: 'spring_leaf',
          alpha: isDarkMode ? 0.56 + Math.random() * 0.28 : 0.62 + Math.random() * 0.24,
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'oktoberfest') {
        const roll = Math.random();
        if (roll < 0.34) {
          color = palette.oktoberfestGlow[Math.floor(Math.random() * palette.oktoberfestGlow.length)];
          return {
            x,
            y,
            prevX: x,
            prevY: y,
            vx: (Math.random() - 0.5) * 0.28,
            vy: -0.14 + Math.random() * 0.34,
            size: (isMobile ? 4.5 : 5.5) + Math.random() * 4,
            depth,
            rotation: 0,
            vRot: 0,
            phase: Math.random() * Math.PI * 2,
            color,
            kind: 'oktoberfest_glow',
            alpha: 0.65 + Math.random() * 0.25,
            pulseSpeed: 0.02 + Math.random() * 0.028,
            life: 0,
            maxLife: 999999,
          };
        }
        const periodSec = 10 + Math.random() * 8; // 10–18 s pro voller Umdrehung
        const dir = Math.random() < 0.5 ? 1 : -1;
        if (roll < 0.52) {
          color =
            palette.oktoberfestDiamond[
              Math.floor(Math.random() * palette.oktoberfestDiamond.length)
            ];
          return {
            x,
            y,
            prevX: x,
            prevY: y,
            vx: 0.16 + (Math.random() - 0.45) * 0.48,
            vy: (0.4 + Math.random() * 0.52) * depth,
            size: 22 + Math.random() * 12, // 22–34 px
            depth,
            rotation: Math.random() * Math.PI * 2,
            vRot: (dir * Math.PI * 2) / (periodSec * 60),
            phase: Math.random() * Math.PI * 2,
            color,
            kind: 'oktoberfest_diamond',
            alpha: 0.65 + Math.random() * 0.25,
            life: 0,
            maxLife: 999999,
          };
        }
        if (roll < 0.76) {
          color =
            palette.oktoberfestHop[
              Math.floor(Math.random() * palette.oktoberfestHop.length)
            ];
          return {
            x,
            y,
            prevX: x,
            prevY: y,
            vx: 0.12 + (Math.random() - 0.5) * 0.42,
            vy: (0.34 + Math.random() * 0.46) * depth,
            size: 20 + Math.random() * 10, // 20–30 px
            depth,
            rotation: Math.random() * Math.PI * 2,
            vRot: (dir * Math.PI * 2) / ((periodSec + 2) * 60),
            phase: Math.random() * Math.PI * 2,
            color,
            kind: 'oktoberfest_hop',
            alpha: 0.66 + Math.random() * 0.24,
            life: 0,
            maxLife: 999999,
          };
        }
        color =
          palette.oktoberfestPretzel[
            Math.floor(Math.random() * palette.oktoberfestPretzel.length)
          ];
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (0.36 + Math.random() * 0.44) * depth,
          size: 22 + Math.random() * 12, // 22–34 px
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (dir * Math.PI * 2) / (periodSec * 60),
          phase: Math.random() * Math.PI * 2,
          color,
          kind: 'oktoberfest_pretzel',
          alpha: 0.68 + Math.random() * 0.22,
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'valentines') {
        const isHeart = Math.random() < 0.6;
        color = isHeart
          ? palette.valentinesHeart[Math.floor(Math.random() * palette.valentinesHeart.length)]
          : palette.valentinesPetal[Math.floor(Math.random() * palette.valentinesPetal.length)];
        const periodSec = 6 + Math.random() * 8; // 6–14 s pro voller Umdrehung
        const dir = Math.random() < 0.5 ? 1 : -1;
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * 0.42,
          vy: (0.45 + Math.random() * 0.65) * depth,
          size: 20 + Math.random() * (isMobile ? 12 : 16), // 20–36 px
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (dir * Math.PI * 2) / (periodSec * 60),
          phase: Math.random() * Math.PI * 2,
          color,
          kind: isHeart ? 'valentine_heart' : 'valentine_petal',
          alpha: 0.65 + Math.random() * 0.25, // 0.65–0.90
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'womens_day') {
        color = palette.womensDay[Math.floor(Math.random() * palette.womensDay.length)];
        const periodSec = 6 + Math.random() * 8;
        const dir = Math.random() < 0.5 ? 1 : -1;
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (0.42 + Math.random() * 0.62) * depth,
          size: 20 + Math.random() * (isMobile ? 12 : 16), // 20–36 px
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (dir * Math.PI * 2) / (periodSec * 60),
          phase: Math.random() * Math.PI * 2,
          color,
          kind: 'womens_day_symbol',
          alpha: 0.65 + Math.random() * 0.25, // 0.65–0.90
          life: 0,
          maxLife: 999999,
        };
      } else if (kind === 'mens_day') {
        color = palette.mensDay[Math.floor(Math.random() * palette.mensDay.length)];
        const periodSec = 6 + Math.random() * 8;
        const dir = Math.random() < 0.5 ? 1 : -1;
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (0.42 + Math.random() * 0.62) * depth,
          size: 20 + Math.random() * (isMobile ? 12 : 16), // 20–36 px
          depth,
          rotation: Math.random() * Math.PI * 2,
          vRot: (dir * Math.PI * 2) / (periodSec * 60),
          phase: Math.random() * Math.PI * 2,
          color,
          kind: 'mens_day_symbol',
          alpha: 0.65 + Math.random() * 0.25, // 0.65–0.90
          life: 0,
          maxLife: 999999,
        };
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
        const summerCfg = resolveSummerBackdropConfig({
          width,
          isNight: true,
          isRaining: rainActive,
          hasThunder,
        });
        const [minR, maxR] = summerCfg.fireflyCoreRadius;
        // Bias toward smaller, crisp firefly cores instead of large uniform discs
        size = minR + Math.pow(Math.random(), 1.65) * (maxR - minR);
        let fx = customX ?? Math.random() * width;
        let fy = customY ?? height * (0.14 + Math.random() * 0.78);
        if (customX === undefined && customY === undefined) {
          // Prefer outer edges & meadow zone; keep density lower behind logo & button column
          for (let attempt = 0; attempt < 6; attempt++) {
            const damp = getFireflyUiDampFactor(fx, fy, width, height);
            if (Math.random() < damp) break;
            fx = Math.random() * width;
            fy = height * (0.14 + Math.random() * 0.78);
          }
        }
        const maxLife = 260 + Math.floor(Math.random() * 420);
        const startLife = customX === undefined ? Math.floor(Math.random() * maxLife * 0.65) : 0;
        return {
          x: fx,
          y: fy,
          prevX: fx,
          prevY: fy,
          vx: (Math.random() - 0.5) * 0.38,
          vy: (Math.random() - 0.5) * 0.34,
          size,
          depth,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          pulseSpeed: 0.032 + Math.random() * 0.062,
          color: Math.random() < 0.3 ? '#fde68a' : palette.firefly,
          kind: 'summer_night',
          life: startLife,
          maxLife,
          alpha: 1,
        };
      } else if (kind === 'summer_day') {
        size = (isMobile ? 7 : 9) + Math.random() * (isMobile ? 12 : 16);
        vy = -(0.45 + Math.random() * 0.95);
        vx = (Math.random() - 0.5) * 0.55;
        color = palette.bubble;
      } else if (kind === 'christmas') {
        const roll = Math.random();
        if (roll < 0.56) {
          return spawnParticle(x, y, 'snow');
        }
        const sub = roll < 0.72 ? 'hat' : roll < 0.87 ? 'bell' : 'branch';
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * 0.65,
          vy: 0.6 + Math.random() * 1.05,
          size: (isMobile ? 9.5 : 12.5) + Math.random() * 4,
          depth,
          rotation: (Math.random() - 0.5) * 0.35,
          vRot: (Math.random() - 0.5) * 0.015,
          phase: Math.random() * Math.PI * 2,
          color: sub === 'bell' ? '#eab308' : sub === 'branch' ? '#16a34a' : '#dc2626',
          kind: sub,
          life: 0,
          maxLife: 999999,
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
        const spawnX =
          customX ??
          (Math.random() < 0.5
            ? width * (0.1 + Math.random() * 0.22)
            : width * (0.68 + Math.random() * 0.22)); // raus aus der Button-Mitte
        const spawnY = customY ?? height * (0.12 + Math.random() * 0.26); // höherer Zündpunkt für bessere Sichtbarkeit
        const [colorPick] = pickFireworkPalette();
        return {
          x: spawnX,
          y: height + 10,
          prevX: spawnX,
          prevY: height + 10,
          vx: (Math.random() - 0.5) * 0.75,
          vy: -(6.8 + Math.random() * 2.2),
          size: 2.4,
          depth: 1,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          color: colorPick,
          kind: 'rocket',
          life: 0,
          maxLife: 120,
          targetY: spawnY,
        };
      } else if (kind === 'fireworks') {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 4.4;
        const [primary, accent] = pickFireworkPalette();
        return {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 1.9 + Math.random() * 2.0,
          depth: 1,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() > 0.72 ? accent : primary,
          kind: 'spark',
          life: 0,
          maxLife: 52 + Math.floor(Math.random() * 30),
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

    let nextBurstId = 1;
    const maxConcurrentBursts = isMobile ? 3 : 4;

    const countActiveBursts = (): number => {
      const seen = new Set<number>();
      for (let i = 0; i < particles.length; i++) {
        const bid = particles[i].burstId;
        if (bid !== undefined) seen.add(bid);
      }
      return seen.size;
    };

    const spawnFireworkExplosion = (
      cx: number,
      cy: number,
      _forcedColor?: string,
      forcedShape?: FireworkShape
    ) => {
      if (motionQuery?.matches) return;
      if (countActiveBursts() >= maxConcurrentBursts) return;

      const shape: FireworkShape = forcedShape ?? pickFireworkShape();
      const isShapeBurst = shape !== 'classic';
      const [primary, accent] = pickFireworkPalette();
      const count = isShapeBurst
        ? isMobile
          ? 42
          : 64
        : isMobile
          ? 28
          : 48;
      const targets = buildShapeTargets(shape, count);
      const burstId = nextBurstId++;
      const baseSpeed = isShapeBurst
        ? isMobile
          ? 5.2
          : 7.8
        : isMobile
          ? 3.8
          : 5.4;

      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        const jitter = isShapeBurst ? 0.98 + Math.random() * 0.04 : 0.72 + Math.random() * 0.56;
        const speed = baseSpeed * jitter;
        particles.push({
          x: cx,
          y: cy,
          prevX: cx,
          prevY: cy,
          vx: tgt.dx * speed,
          vy: tgt.dy * speed,
          size: isShapeBurst
            ? tgt.colorMix === 1
              ? isMobile ? 2.2 : 2.8
              : isMobile ? 1.9 : 2.4
            : 1.7 + Math.random() * 1.6,
          depth: 1,
          rotation: 0,
          vRot: 0,
          phase: Math.random() * Math.PI * 2,
          color: tgt.colorMix === 1 ? accent : primary,
          kind: 'spark',
          life: 0,
          maxLife: isShapeBurst ? 78 + Math.floor(Math.random() * 12) : 54 + Math.floor(Math.random() * 28),
          holdFrames: isShapeBurst ? 30 : 0,
          burstId,
          isShapeBurst,
        });
      }
    };

    const initialSummerConfig = resolveSummerBackdropConfig({
      width,
      isNight: theme === 'summer_night',
      isRaining: rainActive,
      hasThunder,
      rainBlend: rainActive ? 1 : 0,
    });
    const isDailySpecialTheme =
      theme === 'valentines' || theme === 'womens_day' || theme === 'mens_day';
    const baseCount =
      theme === 'summer_night'
        ? initialSummerConfig.fireflyCount
        : theme === 'spring_equinox' || theme === 'oktoberfest'
          ? isMobile
            ? 16
            : 28
          : isDailySpecialTheme
            ? isMobile
              ? 22
              : 40
            : isMobile
              ? 24
              : 52;

    const MAX_DAILY_BURST_PARTICLES = 80;

    const spawnDailySpecialBurst = (
      cx: number,
      cy: number,
      burstTheme: 'valentines' | 'womens_day' | 'mens_day'
    ) => {
      if (motionQuery?.matches) return;
      const count = 10 + Math.floor(Math.random() * 9); // 10–18 Partikel

      // Performance-Cap: max. ~80 Burst-Partikel gleichzeitig (älteste Burst-Partikel verwerfen)
      let currentBurstCount = 0;
      for (let i = 0; i < particles.length; i++) {
        if (particles[i].isDailyBurst) currentBurstCount++;
      }
      const overflow = currentBurstCount + count - MAX_DAILY_BURST_PARTICLES;
      if (overflow > 0) {
        let removed = 0;
        for (let i = 0; i < particles.length && removed < overflow; ) {
          if (particles[i].isDailyBurst) {
            particles.splice(i, 1);
            removed++;
          } else {
            i++;
          }
        }
      }

      for (let i = 0; i < count; i++) {
        // Radial/fächerförmig leicht nach oben und außen weg
        const spreadT = count > 1 ? i / (count - 1) : 0.5;
        const baseFanAngle = -Math.PI * 0.92 + spreadT * (Math.PI * 0.84);
        const angle =
          Math.random() < 0.78
            ? baseFanAngle + (Math.random() - 0.5) * 0.42
            : Math.random() * Math.PI * 2;
        const speed = 2.4 + Math.random() * 3.8;
        const spinDir = Math.random() < 0.5 ? 1 : -1;
        const lifeSec = 1.2 + Math.random() * 0.6; // 1.2–1.8 s

        let kind = 'womens_day_symbol';
        let color = palette.womensDay[Math.floor(Math.random() * palette.womensDay.length)];
        if (burstTheme === 'valentines') {
          const isHeart = Math.random() < 0.65;
          kind = isHeart ? 'valentine_heart' : 'valentine_petal';
          color = isHeart
            ? palette.valentinesHeart[Math.floor(Math.random() * palette.valentinesHeart.length)]
            : palette.valentinesPetal[Math.floor(Math.random() * palette.valentinesPetal.length)];
        } else if (burstTheme === 'mens_day') {
          kind = 'mens_day_symbol';
          color = palette.mensDay[Math.floor(Math.random() * palette.mensDay.length)];
        }

        particles.push({
          x: cx,
          y: cy,
          prevX: cx,
          prevY: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          size: 18 + Math.random() * (isMobile ? 12 : 16),
          depth: 1,
          rotation: Math.random() * Math.PI * 2,
          vRot: spinDir * (0.075 + Math.random() * 0.11),
          phase: Math.random() * Math.PI * 2,
          color,
          kind,
          isDailyBurst: true,
          alpha: 0.8 + Math.random() * 0.15,
          life: 0,
          maxLife: lifeSec * 60,
        });
      }
    };
    const allowInitialThemeParticles =
      theme !== 'none' &&
      theme !== 'star_wars_day' &&
      theme !== 'fireworks' &&
      !(theme === 'summer_night' && initialSummerConfig.fireflyCount <= 0) &&
      !(theme === 'summer_day' && initialSummerConfig.bubbleOpacity <= 0.02);

    if (allowInitialThemeParticles) {
      for (let i = 0; i < baseCount; i++) {
        particles.push(spawnParticle());
      }
    } else if (theme === 'fireworks' && !motionQuery?.matches) {
      // Initialer Start-Schuss außerhalb des Button-Zentrums
      particles.push(spawnParticle(width * 0.22, height * 0.24, 'rocket'));
      if (!isMobile) {
        particles.push(spawnParticle(width * 0.78, height * 0.22, 'rocket'));
      }
    }

    let rainBlendSmooth = rainActive ? 1 : 0;
    let autoFireworkTimer = 0;
    let animId = 0;
    let tick = 0;
    let lastTs = performance.now();

    const drawAurora = (t: number) => {
      const targetCtx = auroraCtx ?? ctx;
      targetCtx.save();
      targetCtx.globalCompositeOperation = isDarkMode ? 'screen' : 'source-over';

      const curtainCount = isMobile ? 2 : 3;
      const baseOpacity = isDarkMode ? 0.26 : 0.15;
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

          const grad = targetCtx.createLinearGradient(x, topY, x, bottomY);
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

          targetCtx.fillStyle = grad;
          targetCtx.fillRect(x, topY, rayWidth, Math.max(12, bottomY - topY));

          x += gapStep;
          rayIndex++;
        }
      }

      targetCtx.restore();
    };

    const drawSummerDayHeatShimmer = (t: number) => {
      if (theme !== 'summer_day' || rainActive) return;
      const targetCtx = auroraCtx ?? ctx;
      targetCtx.save();
      const lines = isMobile ? 4 : 7;
      targetCtx.strokeStyle = isDarkMode
        ? 'rgba(253, 224, 71, 0.06)'
        : 'rgba(245, 158, 11, 0.08)';
      targetCtx.lineWidth = 2;
      for (let i = 0; i < lines; i++) {
        const baseY = ((i + 1) / (lines + 1)) * height;
        targetCtx.beginPath();
        for (let x = 0; x <= width; x += 32) {
          const y = baseY + Math.sin(x * 0.015 + t * 0.04 + i) * 5;
          if (x === 0) targetCtx.moveTo(x, y);
          else targetCtx.lineTo(x, y);
        }
        targetCtx.stroke();
      }
      targetCtx.restore();
    };

    const drawRainOverlay = (t: number) => {
      ctx.save();
      ctx.lineCap = 'round';
      const rainGroundY = getGroundY(height, isMobile);
      const splashColor = isDarkMode
        ? 'rgba(224, 242, 254, 0.38)'
        : 'rgba(51, 65, 85, 0.3)';
      const windX = Math.sin(t * 0.008) * 1.4 - 2.1;

      const layers = [
        {
          // Hintergrund-Ebene: feiner, langsamer, weicher
          count: isMobile ? 48 : 105,
          speedX: 6.2,
          speedY: 11.2,
          minLen: 9,
          lenRange: 7,
          lineWidth: isMobile ? 0.8 : 0.95,
          windFactor: 2.3,
          color: isDarkMode ? 'rgba(186, 230, 253, 0.24)' : 'rgba(71, 85, 105, 0.2)',
          seedOffset: 1000,
          splashes: false,
        },
        {
          // Vordergrund-Ebene: länger, schneller, dezent akzentuiert
          count: isMobile ? 42 : 90,
          speedX: 10.4,
          speedY: 17.8,
          minLen: 15,
          lenRange: 9,
          lineWidth: isMobile ? 1.15 : 1.35,
          windFactor: 3.1,
          color: isDarkMode ? 'rgba(224, 242, 254, 0.44)' : 'rgba(30, 41, 59, 0.34)',
          seedOffset: 2500,
          splashes: true,
        },
      ];

      for (let li = 0; li < layers.length; li++) {
        const layer = layers[li];
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = layer.lineWidth;

        for (let i = 0; i < layer.count; i++) {
          const s = layer.seedOffset + i;
          const uLen = seededUnit(s * 19 + 3);
          const uSpeed = seededUnit(s * 37 + 7);
          const uAngle = seededUnit(s * 53 + 11);
          const speedMul = 0.86 + uSpeed * 0.38;

          let drawX = ((s * 197 + t * layer.speedX * speedMul) % (width + 160)) - 80;
          let drawY = ((s * 313 + t * layer.speedY * speedMul) % (height + 100)) - 50;
          const len = layer.minLen + uLen * layer.lenRange;
          const angleScatter = (uAngle - 0.5) * 1.4;

          if (pointerRef.current.active) {
            const dx = drawX - pointerRef.current.x;
            const dy = drawY - pointerRef.current.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < 95) {
              const push = ((95 - dist) / 95) * (li === 0 ? 10 : 18);
              drawX += (dx / dist) * push;
              drawY += (dy / dist) * (push * 0.35);
            }
          }

          const endX = drawX + windX * layer.windFactor + angleScatter;
          const endY = drawY + len;

          ctx.beginPath();
          ctx.moveTo(drawX, drawY);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          if (
            layer.splashes &&
            endY >= rainGroundY - 10 &&
            endY <= rainGroundY + 24 &&
            i % 3 === 0
          ) {
            const splashPhase = (endY - (rainGroundY - 10)) / 28;
            const r = 3 + Math.max(0, splashPhase) * (isMobile ? 6.5 : 9.5);
            ctx.save();
            ctx.strokeStyle = splashColor;
            ctx.lineWidth = 1.05;
            ctx.globalAlpha = Math.max(0.06, 0.48 - splashPhase * 0.42);
            ctx.beginPath();
            ctx.ellipse(endX, rainGroundY - 6, r, r * 0.32, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
      ctx.restore();
    };

    const drawAutumnGaleStreaks = (t: number) => {
      if (!autumnGaleActive) return;
      const targetCtx = auroraCtx ?? ctx;
      targetCtx.save();
      targetCtx.lineCap = 'round';
      const gustPulse = Math.max(
        0.35,
        Math.min(1.25, 0.7 + 0.32 * Math.sin(t * 0.022) + 0.18 * Math.sin(t * 0.053 + 1.4))
      );
      const streakCount = isMobile ? 16 : 30;
      const baseAlpha = (isDarkMode ? 0.16 : 0.13) * gustPulse;
      const strokeRgb = isDarkMode ? '226, 214, 198' : '71, 62, 52';

      for (let i = 0; i < streakCount; i++) {
        const s = 4100 + i;
        const uY = seededUnit(s * 17 + 5);
        const uSpeed = seededUnit(s * 29 + 11);
        const uLen = seededUnit(s * 43 + 7);
        const uThick = seededUnit(s * 61 + 3);
        const speed = (isMobile ? 9 : 13.5) + uSpeed * (isMobile ? 7.5 : 11);
        const len = (isMobile ? 48 : 85) + uLen * (isMobile ? 55 : 105);
        const slantY = len * (0.14 + seededUnit(s * 73 + 9) * 0.08);
        const spanW = width + len * 2.4;
        const x = (((s * 239 + t * speed) % spanW) + spanW) % spanW - len * 1.2;
        const baseY = uY * height;
        const y = baseY + Math.sin(t * 0.018 + i * 1.9) * 14 + (x / Math.max(1, width)) * 28;

        // Dezentere Deckkraft im zentralen Text-/Button-Bereich
        const cxDist = Math.abs(x + len * 0.5 - width * 0.5) / Math.max(1, width * 0.34);
        const centerDamp = cxDist < 1 ? 0.45 + 0.55 * cxDist : 1;
        const alpha = Math.max(0.02, Math.min(0.24, baseAlpha * (0.5 + uThick * 0.8) * centerDamp));

        const grad = targetCtx.createLinearGradient(x, y, x + len, y + slantY);
        grad.addColorStop(0, `rgba(${strokeRgb}, 0)`);
        grad.addColorStop(0.32, `rgba(${strokeRgb}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(${strokeRgb}, ${(alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${strokeRgb}, 0)`);

        targetCtx.strokeStyle = grad;
        targetCtx.lineWidth = isMobile ? 0.9 + uThick * 0.7 : 1.05 + uThick * 0.9;
        targetCtx.beginPath();
        targetCtx.moveTo(x, y);
        targetCtx.lineTo(x + len, y + slantY);
        targetCtx.stroke();
      }

      // Einzelne feine Staub-/Blattspuren-Böen in Bodennähe
      const dustCount = isMobile ? 10 : 18;
      const dustRgb = isDarkMode ? '217, 179, 130' : '120, 82, 42';
      for (let i = 0; i < dustCount; i++) {
        const s = 5300 + i;
        const uY = 0.72 + seededUnit(s * 19 + 3) * 0.25;
        const uSp = 10 + seededUnit(s * 31 + 13) * 8;
        const x = (((s * 181 + t * uSp) % (width + 120)) + (width + 120)) % (width + 120) - 60;
        const y = height * uY + Math.sin(t * 0.045 + i * 2.3) * 6;
        const r = 1.1 + seededUnit(s * 47 + 1) * 1.4;
        targetCtx.fillStyle = `rgba(${dustRgb}, ${(0.18 * gustPulse).toFixed(3)})`;
        targetCtx.beginPath();
        targetCtx.arc(x, y, r, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();
    };

    const drawParticle = (p: Particle, t: number) => {
      const isBehindUiParticle =
        p.kind === 'spring_sprout' ||
        p.kind === 'spring_leaf' ||
        p.kind === 'spring_pollen' ||
        p.kind === 'oktoberfest_glow' ||
        p.kind === 'oktoberfest_diamond' ||
        p.kind === 'oktoberfest_hop' ||
        p.kind === 'oktoberfest_pretzel';
      const activeCtx = isBehindUiParticle && auroraCtx ? auroraCtx : ctx;
      activeCtx.save();
      activeCtx.translate(p.x, p.y);
      activeCtx.rotate(p.rotation);
      activeCtx.globalAlpha = isDarkMode ? 0.82 : 0.72;

      if (p.kind === 'snow') {
        ctx.globalAlpha = 0.86;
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
        ctx.globalAlpha = 0.88;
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
      } else if (p.kind === 'spring_pollen') {
        const pulse = 0.7 + 0.3 * Math.sin(t * (p.pulseSpeed ?? 0.025) + p.phase);
        const r = p.size * (0.9 + pulse * 0.25);
        const grad = activeCtx.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
        grad.addColorStop(0, p.color);
        grad.addColorStop(0.38, isDarkMode ? 'rgba(217, 249, 157, 0.32)' : 'rgba(132, 204, 22, 0.25)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        activeCtx.globalAlpha = (p.alpha ?? 0.5) * pulse;
        activeCtx.fillStyle = grad;
        activeCtx.beginPath();
        activeCtx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
        activeCtx.fill();
      } else if (p.kind === 'spring_sprout') {
        const s = p.size * 0.65;
        activeCtx.globalAlpha = p.alpha ?? 0.68;
        activeCtx.strokeStyle = isDarkMode ? 'rgba(74, 222, 128, 0.82)' : 'rgba(21, 128, 61, 0.85)';
        activeCtx.fillStyle = p.color;
        activeCtx.lineWidth = Math.max(1.2, s * 0.14);
        activeCtx.lineCap = 'round';
        // Feiner Stiel
        activeCtx.beginPath();
        activeCtx.moveTo(0, s * 1.15);
        activeCtx.quadraticCurveTo(s * 0.12, s * 0.2, 0, -s * 0.35);
        activeCtx.stroke();
        // Zwei junge Keimblätter
        activeCtx.beginPath();
        activeCtx.moveTo(0, 0);
        activeCtx.quadraticCurveTo(-s * 0.95, -s * 0.25, -s * 0.88, -s * 0.95);
        activeCtx.quadraticCurveTo(-s * 0.22, -s * 0.78, 0, 0);
        activeCtx.fill();
        activeCtx.beginPath();
        activeCtx.moveTo(0, -s * 0.08);
        activeCtx.quadraticCurveTo(s * 0.92, -s * 0.35, s * 0.86, -s * 1.02);
        activeCtx.quadraticCurveTo(s * 0.2, -s * 0.82, 0, -s * 0.08);
        activeCtx.fill();
      } else if (p.kind === 'spring_leaf') {
        const flutter = Math.cos(t * 0.032 + p.phase);
        activeCtx.scale(Math.max(0.45, Math.abs(flutter)), 1);
        const s = p.size * 0.68;
        activeCtx.globalAlpha = p.alpha ?? 0.66;
        activeCtx.fillStyle = p.color;
        activeCtx.beginPath();
        activeCtx.moveTo(0, -s * 1.05);
        activeCtx.bezierCurveTo(s * 0.72, -s * 0.45, s * 0.66, s * 0.55, 0, s * 0.95);
        activeCtx.bezierCurveTo(-s * 0.66, s * 0.55, -s * 0.72, -s * 0.45, 0, -s * 1.05);
        activeCtx.closePath();
        activeCtx.fill();
        activeCtx.strokeStyle = isDarkMode ? 'rgba(20, 83, 45, 0.42)' : 'rgba(20, 83, 45, 0.32)';
        activeCtx.lineWidth = Math.max(0.7, p.size * 0.05);
        activeCtx.beginPath();
        activeCtx.moveTo(0, s * 0.82);
        activeCtx.lineTo(0, -s * 0.72);
        activeCtx.stroke();
      } else if (p.kind === 'oktoberfest_glow') {
        const pulse = 0.65 + 0.35 * Math.sin(t * (p.pulseSpeed ?? 0.025) + p.phase);
        const r = p.size * (0.9 + pulse * 0.25);
        const grad = activeCtx.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
        grad.addColorStop(0, '#fef9c3');
        grad.addColorStop(0.38, p.color);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        activeCtx.globalAlpha = (p.alpha ?? 0.72) * pulse;
        activeCtx.shadowColor = 'rgba(251, 191, 36, 0.35)';
        activeCtx.shadowBlur = isMobile ? 8 : 11;
        activeCtx.fillStyle = grad;
        activeCtx.beginPath();
        activeCtx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
        activeCtx.fill();
      } else if (p.kind === 'oktoberfest_diamond') {
        const flutter = Math.cos(t * 0.03 + p.phase);
        activeCtx.scale(Math.max(0.45, Math.abs(flutter)), 1);
        const s = p.size * 0.42;
        activeCtx.globalAlpha = p.alpha ?? 0.75;
        activeCtx.shadowColor = 'rgba(251, 191, 36, 0.35)';
        activeCtx.shadowBlur = isMobile ? 7 : 10;
        activeCtx.fillStyle = p.color;
        activeCtx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
        activeCtx.lineWidth = 1;
        activeCtx.beginPath();
        activeCtx.moveTo(0, -s * 1.15);
        activeCtx.lineTo(s * 0.72, 0);
        activeCtx.lineTo(0, s * 1.15);
        activeCtx.lineTo(-s * 0.72, 0);
        activeCtx.closePath();
        activeCtx.fill();
        activeCtx.stroke();
      } else if (p.kind === 'oktoberfest_hop') {
        const s = p.size * 0.42;
        activeCtx.globalAlpha = p.alpha ?? 0.78;
        activeCtx.shadowColor = 'rgba(132, 204, 22, 0.32)';
        activeCtx.shadowBlur = isMobile ? 6 : 9;
        activeCtx.fillStyle = p.color;
        activeCtx.strokeStyle = isDarkMode ? 'rgba(20, 83, 45, 0.45)' : 'rgba(20, 83, 45, 0.35)';
        activeCtx.lineWidth = 0.9;
        // Stilisierter Hopfenzapfen mit überlappenden Blättchen
        activeCtx.beginPath();
        activeCtx.moveTo(0, -s * 1.15);
        activeCtx.bezierCurveTo(s * 0.9, -s * 0.65, s * 0.95, s * 0.55, 0, s * 1.05);
        activeCtx.bezierCurveTo(-s * 0.95, s * 0.55, -s * 0.9, -s * 0.65, 0, -s * 1.15);
        activeCtx.closePath();
        activeCtx.fill();
        activeCtx.stroke();
        // Innere Zapfen-Linien
        activeCtx.beginPath();
        activeCtx.moveTo(-s * 0.55, -s * 0.25);
        activeCtx.quadraticCurveTo(0, s * 0.05, s * 0.55, -s * 0.25);
        activeCtx.moveTo(-s * 0.48, s * 0.32);
        activeCtx.quadraticCurveTo(0, s * 0.62, s * 0.48, s * 0.32);
        activeCtx.stroke();
        // Kleiner Stiel oben
        activeCtx.beginPath();
        activeCtx.moveTo(0, -s * 1.12);
        activeCtx.lineTo(0, -s * 1.48);
        activeCtx.stroke();
      } else if (p.kind === 'oktoberfest_pretzel') {
        const s = p.size * 0.4;
        activeCtx.globalAlpha = p.alpha ?? 0.8;
        activeCtx.shadowColor = 'rgba(251, 191, 36, 0.35)';
        activeCtx.shadowBlur = isMobile ? 8 : 12;
        activeCtx.strokeStyle = p.color;
        activeCtx.lineWidth = 2.4;
        activeCtx.lineCap = 'round';
        activeCtx.lineJoin = 'round';
        // Klassische Brezel-Schlaufe
        activeCtx.beginPath();
        activeCtx.moveTo(-s * 0.65, s * 0.55);
        activeCtx.bezierCurveTo(-s * 1.35, -s * 0.15, -s * 0.85, -s * 1.05, 0, -s * 0.75);
        activeCtx.bezierCurveTo(s * 0.85, -s * 1.05, s * 1.35, -s * 0.15, s * 0.65, s * 0.55);
        activeCtx.stroke();
        activeCtx.beginPath();
        activeCtx.moveTo(-s * 0.68, s * 0.52);
        activeCtx.quadraticCurveTo(-s * 0.15, s * 0.28, s * 0.35, -s * 0.22);
        activeCtx.moveTo(s * 0.68, s * 0.52);
        activeCtx.quadraticCurveTo(s * 0.15, s * 0.28, -s * 0.35, -s * 0.22);
        activeCtx.stroke();
      } else if (p.kind === 'valentine_heart') {
        const s = p.size * 0.42;
        const burstFade = p.isDailyBurst
          ? Math.pow(Math.max(0, 1 - p.life / p.maxLife), 1.35)
          : 1;
        ctx.globalAlpha = (p.alpha ?? 0.78) * burstFade;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = isMobile ? 8 : 11;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.9);
        ctx.bezierCurveTo(-s * 1.45, -s * 0.1, -s * 1.15, -s * 1.35, 0, -s * 0.45);
        ctx.bezierCurveTo(s * 1.15, -s * 1.35, s * 1.45, -s * 0.1, 0, s * 0.9);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'valentine_petal') {
        const s = p.size * 0.48;
        const flutter = Math.cos(t * 0.032 + p.phase);
        const burstFade = p.isDailyBurst
          ? Math.pow(Math.max(0, 1 - p.life / p.maxLife), 1.35)
          : 1;
        ctx.scale(Math.max(0.45, Math.abs(flutter)), 1);
        ctx.globalAlpha = (p.alpha ?? 0.76) * 0.94 * burstFade;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = isMobile ? 7 : 10;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.95, -s * 0.45, s * 0.72, s * 0.82, 0, s);
        ctx.bezierCurveTo(-s * 0.72, s * 0.82, -s * 0.95, -s * 0.45, 0, -s);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'womens_day_symbol') {
        const r = p.size * 0.28;
        const cy = -p.size * 0.16;
        const burstFade = p.isDailyBurst
          ? Math.pow(Math.max(0, 1 - p.life / p.maxLife), 1.35)
          : 1;
        ctx.globalAlpha = (p.alpha ?? 0.78) * burstFade;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = isMobile ? 9 : 13;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2.2, p.size * 0.115);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Kreis (Venus)
        ctx.beginPath();
        ctx.arc(0, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        // Senkrechter Schaft & Querbalken
        const stemTop = cy + r;
        const stemBot = cy + r + p.size * 0.44;
        const crossY = cy + r + p.size * 0.24;
        const crossHalf = p.size * 0.18;
        ctx.beginPath();
        ctx.moveTo(0, stemTop);
        ctx.lineTo(0, stemBot);
        ctx.moveTo(-crossHalf, crossY);
        ctx.lineTo(crossHalf, crossY);
        ctx.stroke();
      } else if (p.kind === 'mens_day_symbol') {
        const r = p.size * 0.28;
        const cx = -p.size * 0.08;
        const cy = p.size * 0.1;
        const burstFade = p.isDailyBurst
          ? Math.pow(Math.max(0, 1 - p.life / p.maxLife), 1.35)
          : 1;
        ctx.globalAlpha = (p.alpha ?? 0.78) * burstFade;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = isMobile ? 9 : 13;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2.2, p.size * 0.115);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Kreis (Mars)
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        // Diagonaler Pfeil nach rechts oben
        const ang = -Math.PI / 4;
        const startX = cx + Math.cos(ang) * r;
        const startY = cy + Math.sin(ang) * r;
        const tipLen = p.size * 0.38;
        const tipX = startX + Math.cos(ang) * tipLen;
        const tipY = startY + Math.sin(ang) * tipLen;
        const barbLen = p.size * 0.2;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(tipX, tipY);
        ctx.moveTo(tipX - barbLen, tipY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(tipX, tipY + barbLen);
        ctx.stroke();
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
        const summerCfg = resolveSummerBackdropConfig({
          width,
          isNight: true,
          isRaining: rainActive,
          hasThunder,
          rainBlend: rainBlendSmooth,
        });
        const lifeFrac = p.maxLife < 99999 ? Math.max(0, Math.min(1, p.life / p.maxLife)) : 0.5;
        const lifeFadeIn = Math.min(1, lifeFrac / 0.14);
        const lifeFadeOut = Math.min(1, (1 - lifeFrac) / 0.22);
        const lifeEnv = Math.max(0, Math.min(lifeFadeIn, lifeFadeOut));
        const pulseRate = p.pulseSpeed ?? 0.055;
        const pulse = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * pulseRate + p.phase), 1.45);
        const uiDamp = getFireflyUiDampFactor(p.x, p.y, width, height);
        const finalAlpha =
          (p.alpha ?? 1) *
          lifeEnv *
          pulse *
          uiDamp *
          summerCfg.fireflyMaxAlpha *
          (isDarkMode ? 1 : 0.78);

        if (finalAlpha > 0.015) {
          const haloRadius = p.size * summerCfg.fireflyHaloMultiplier;
          const haloGrad = ctx.createRadialGradient(0, 0, p.size * 0.2, 0, 0, haloRadius);
          haloGrad.addColorStop(
            0,
            isDarkMode ? 'rgba(255, 252, 210, 0.72)' : 'rgba(132, 204, 22, 0.45)'
          );
          haloGrad.addColorStop(
            0.28,
            isDarkMode ? 'rgba(190, 242, 100, 0.34)' : 'rgba(101, 163, 13, 0.24)'
          );
          haloGrad.addColorStop(1, 'rgba(190, 242, 100, 0)');
          ctx.globalAlpha = finalAlpha;
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
          ctx.fill();

          // Small crisp glowing core
          ctx.fillStyle = isDarkMode ? '#fefce8' : '#bef264';
          ctx.globalAlpha = Math.min(1, finalAlpha * 1.12);
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (p.kind === 'summer_day') {
        // Wird gesammelt über drawBubbles gerendert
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
        const hold = p.holdFrames ?? 0;
        const rawProgress = Math.max(0, Math.min(1, p.life / p.maxLife));
        // Motiv-Explosionen bleiben in der Haltephase klar sichtbar, danach weiches Ausfaden
        const fade = p.isShapeBurst && p.life < hold
          ? 0.96
          : Math.max(0, Math.pow(1 - Math.max(0, (p.life - hold * 0.7) / Math.max(1, p.maxLife - hold * 0.7)), 1.35));
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade;
        ctx.shadowBlur = p.isShapeBurst ? 18 : 10;
        ctx.shadowColor = p.color; // stärkerer Glow für Motive
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const trailScale = p.isShapeBurst ? 1.65 : 2.15;
        ctx.lineTo((p.prevX - p.x) * trailScale, (p.prevY - p.y) * trailScale);
        ctx.stroke();

        ctx.fillStyle = rawProgress < 0.22 ? '#fffef2' : p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (p.isShapeBurst ? 0.92 : 0.82), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalCompositeOperation = 'source-over';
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

      activeCtx.restore();
    };

    const render = (nowTs: number) => {
      const dt = Math.min(2.5, Math.max(0.5, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;
      tick += dt;

      ctx.clearRect(0, 0, width, height);
      if (auroraCtx) {
        auroraCtx.clearRect(0, 0, width, height);
      }

      if (auroraActive) {
        drawAurora(tick);
      }
      if (autumnGaleActive) {
        drawAutumnGaleStreaks(tick);
      }
      if (rainActive) {
        drawRainOverlay(tick);
      }
      drawSummerDayHeatShimmer(tick);

      if (theme === 'fireworks' && !motionQuery?.matches) {
        autoFireworkTimer += dt;
        const interval = isMobile ? 82 : 58;
        if (autoFireworkTimer >= interval && countActiveBursts() < maxConcurrentBursts) {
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
        } else if (
          burst.theme === 'valentines' ||
          burst.theme === 'womens_day' ||
          burst.theme === 'mens_day'
        ) {
          spawnDailySpecialBurst(burst.x, burst.y, burst.theme);
        } else if (burst.theme === 'christmas') {
          // Keine schwebenden Funken im Himmel – stattdessen sanfter Schneeflocken-Impuls
          const extra = isMobile ? 4 : 7;
          for (let i = 0; i < extra; i++) {
            particles.push(
              spawnParticle(
                burst.x + (Math.random() - 0.5) * 32,
                burst.y + (Math.random() - 0.5) * 32,
                'snow'
              )
            );
          }
        } else if (burst.theme !== 'none' && burst.theme !== 'star_wars_day') {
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
          if (
            (burst.theme === 'summer_day' && !rainActive && !hasThunder) ||
            burst.theme === 'snow' ||
            burst.theme === 'carnival' ||
            burst.theme === 'sakura' ||
            burst.theme === 'spring_equinox' ||
            burst.theme === 'oktoberfest'
          ) {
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

      const deltaSeconds = Math.min(0.05, Math.max(0.008, (dt * 16.667) / 1000));
      const rainTarget = rainActive ? 1 : 0;
      rainBlendSmooth += (rainTarget - rainBlendSmooth) * Math.min(1, deltaSeconds * 4.5);

      const activeMood = resolveWeatherSkyMood({
        isNight: theme === 'summer_night',
        isRaining: rainActive,
        hasThunder,
      });
      const activeWaveProfile = resolveOceanWaveProfile({
        isRaining: rainActive,
        hasThunder,
      });
      const activeSummerConfig = resolveSummerBackdropConfig({
        width,
        isNight: theme === 'summer_night',
        isRaining: rainActive,
        hasThunder,
        rainBlend: rainBlendSmooth,
      });
      const bubbleBatch: BubbleParticle[] = [];
      let activeFireflyCount = 0;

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
          const hold = p.holdFrames ?? 0;
          if (p.isShapeBurst && p.life < hold) {
            // Kurze Haltephase: bremst sanft ab, fast keine Gravitation -> Form bleibt klar erkennbar
            const drag = Math.pow(0.905, dt);
            p.vx *= drag;
            p.vy *= drag;
            p.vy += 0.004 * dt;
          } else {
            const drag = Math.pow(p.isShapeBurst ? 0.978 : 0.98, dt);
            p.vx *= drag;
            p.vy *= drag;
            p.vy += (p.isShapeBurst ? 0.042 : 0.055) * dt;
          }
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
        } else if (p.isDailyBurst) {
          const dragX = Math.pow(0.972, dt);
          const dragY = Math.pow(0.984, dt);
          p.vx *= dragX;
          p.vy *= dragY;
          p.vy += 0.115 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += p.vRot * dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
        } else {
          const isGentleSymbol =
            p.kind === 'valentine_heart' ||
            p.kind === 'valentine_petal' ||
            p.kind === 'womens_day_symbol' ||
            p.kind === 'mens_day_symbol' ||
            p.kind === 'spring_sprout' ||
            p.kind === 'spring_leaf' ||
            p.kind === 'spring_pollen' ||
            p.kind === 'oktoberfest_glow' ||
            p.kind === 'oktoberfest_diamond' ||
            p.kind === 'oktoberfest_hop' ||
            p.kind === 'oktoberfest_pretzel';
          const swayFactor =
            p.kind === 'mist'
              ? 0.05
              : p.kind === 'bokeh'
                ? 0.12
                : isGentleSymbol
                  ? 0.38
                  : 0.35;
          const swayFreq = isGentleSymbol ? 0.015 : 0.02;
          let gustExtraX = 0;
          let gustExtraY = 0;
          let gustRotBoost = 1;
          if (autumnGaleActive) {
            const gustPulse =
              0.55 +
              0.45 * Math.sin(tick * 0.022) +
              0.25 * Math.sin(tick * 0.051 + 1.3);
            if (p.kind === 'autumn') {
              gustExtraX = (3.1 + p.depth * 1.9) * Math.max(0.3, gustPulse);
              gustExtraY = Math.sin(tick * 0.068 + p.phase) * 0.95 * gustPulse - 0.18;
              gustRotBoost = 2.4 + Math.max(0, gustPulse) * 1.1;
            } else if (p.kind === 'mist') {
              gustExtraX = 0.85 * Math.max(0.25, gustPulse);
            } else if (
              p.kind === 'sakura' ||
              p.kind === 'spring_leaf' ||
              p.kind === 'spring_sprout' ||
              p.kind === 'oktoberfest_diamond' ||
              p.kind === 'oktoberfest_hop' ||
              p.kind === 'oktoberfest_pretzel'
            ) {
              gustExtraX = (1.5 + p.depth * 0.9) * Math.max(0.25, gustPulse);
              gustRotBoost = 1.6;
            }
          }
          p.x += (p.vx + gustExtraX + Math.sin(tick * swayFreq + p.phase) * swayFactor) * dt;
          p.y += (p.vy + gustExtraY) * dt;
          p.rotation += p.vRot * gustRotBoost * dt;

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

        if (p.kind === 'summer_night') {
          if (!activeMood.showFireflies || activeSummerConfig.fireflyCount <= 0) {
            p.alpha = (p.alpha ?? 1) * 0.72;
            if (p.alpha < 0.025) {
              particles.splice(i, 1);
              continue;
            }
          } else if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          } else {
            activeFireflyCount++;
          }
        }

        if (p.kind === 'summer_day') {
          const combinedBubbleOpacity =
            activeSummerConfig.bubbleOpacity * activeWaveProfile.summerBubblesMultiplier;
          if (combinedBubbleOpacity > 0.02) {
            bubbleBatch.push({
              x: p.x,
              y: p.y,
              r: p.size,
              vx: p.vx,
              vy: p.vy,
              wobblePhase: p.phase,
              wobbleSpeed: 0.035,
              alpha: 0.42 + (p.depth - 0.45) * 0.32,
            });
          }
        } else {
          drawParticle(p, tick);
        }
      }

      // Respawn expired fireflies gradually only when night & dry
      if (
        theme === 'summer_night' &&
        activeMood.showFireflies &&
        activeSummerConfig.fireflyCount > 0 &&
        activeFireflyCount < activeSummerConfig.fireflyCount
      ) {
        particles.push(spawnParticle(undefined, undefined, 'summer_night'));
      }

      if (bubbleBatch.length > 0) {
        const bubbleOpacity =
          activeSummerConfig.bubbleOpacity * activeWaveProfile.summerBubblesMultiplier;
        drawBubbles(ctx, bubbleBatch, tick, isDaylightRef.current, isDarkMode, bubbleOpacity);
      }

      const maxParticles = isMobile ? 135 : 265;
      if (particles.length > maxParticles) {
        particles.splice(0, particles.length - maxParticles);
      }

      if (!motionQuery?.matches) {
        animId = window.requestAnimationFrame(render);
      } else {
        animId = 0;
      }
    };

    if (!motionQuery?.matches) {
      animId = window.requestAnimationFrame(render);
    }

    const onMotionChange = () => {
      if (motionQuery?.matches) {
        window.cancelAnimationFrame(animId);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (auroraCanvas && auroraCtx) {
          auroraCtx.clearRect(0, 0, auroraCanvas.width, auroraCanvas.height);
        }
      }
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      motionQuery?.removeEventListener?.('change', onMotionChange);
      particlesRef.current = [];
    };
  }, [theme, auroraActive, rainActive, autumnGaleActive, hasThunder, isDarkMode, enabled]);

  useEffect(() => {
    const groundCanvas = groundCanvasRef.current;
    if (!groundCanvas) return;
    const gCtx = groundCanvas.getContext('2d');
    if (!gCtx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (
      !enabled ||
      ((theme === 'none' || theme === 'star_wars_day') &&
        !snowGroundActive &&
        !christmasTreesActive)
    ) {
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

    const shouldAnimateGround =
      ((snowGroundActive && snowDriftEnabled) || christmasTreesActive || theme === 'summer_night') &&
      !motionQuery?.matches;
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
      if (theme === 'summer_night') {
        drawForestSilhouetteAndGrass(
          gCtx,
          width,
          height,
          t,
          isDarkMode,
          isMobile,
          referenceDateRef.current,
          bonfireActive
        );
      }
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
      if (christmasTreesActive) {
        const sourceParticles = particlesRef.current;
        const snowBindings: Array<{ particle: Particle; flake: SnowflakeParticle }> = [];
        const snowFlakesForTrees: SnowflakeParticle[] = [];

        if (t > 0) {
          for (let idx = 0; idx < sourceParticles.length; idx++) {
            const p = sourceParticles[idx];
            if (p.kind === 'snow' || p.kind === 'snow_crystal') {
              const flake: SnowflakeParticle = {
                x: p.x,
                y: p.y,
                vx: p.vx,
                vy: p.vy,
                r: p.size,
                alpha: 0.94,
              };
              snowBindings.push({ particle: p, flake });
              snowFlakesForTrees.push(flake);
            }
          }
        }

        drawChristmasTreesEnhanced(
          gCtx,
          width,
          height,
          t,
          isDarkMode,
          isMobile,
          snowFlakesForTrees,
          treeStatesRef.current,
          referenceDateRef.current,
          christmasTexturesRef.current,
          bonfireActive
        );

        if (t > 0 && snowFlakesForTrees.length < snowBindings.length) {
          const surviving = new Set(snowFlakesForTrees);
          for (let b = 0; b < snowBindings.length; b++) {
            if (!surviving.has(snowBindings[b].flake)) {
              const hitParticle = snowBindings[b].particle;
              hitParticle.y = -20 - Math.random() * 45;
              hitParticle.x = Math.random() * width;
              hitParticle.prevX = hitParticle.x;
              hitParticle.prevY = hitParticle.y;
            }
          }
        }
      } else if (treeStatesRef.current.length > 0) {
        treeStatesRef.current = [];
      }

      if (snowGroundActive) {
        const isChristmasEvent = Boolean(christmasTreesActive || theme === 'christmas');
        const activeDate = referenceDateRef.current;
        const sampleSlopeTilt = (cx: number): number => {
          const sampleHalfSpan = 14;
          return Math.max(
            -0.08,
            Math.min(
              0.08,
              Math.atan2(
                getSnowSurfaceY(cx + sampleHalfSpan, width, height, activeDate) -
                  getSnowSurfaceY(cx - sampleHalfSpan, width, height, activeDate),
                sampleHalfSpan * 2
              )
            )
          );
        };

        // Haupt-Schneemann rechts (Desktop größer, sauber an Schneekontur verankert)
        const primaryX = width * (isMobile ? 0.82 : 0.84);
        const primaryGroundY = getSnowSurfaceY(primaryX, width, height, activeDate);
        drawSnowman(gCtx, {
          x: primaryX,
          groundY: primaryGroundY + (isMobile ? 3 : 5),
          scale: isMobile ? 0.78 : width >= 1200 ? 1.35 : 1.25,
          scarfColor: '#1B7F79',
          isChristmas: isChristmasEvent,
          tilt: sampleSlopeTilt(primaryX),
        });

        // Zweiter, etwas kleinerer Schneemann links (nur bei ausreichend Breite)
        if (width >= 960) {
          const fireX = getBonfireAnchorX(width);
          const secondaryX = bonfireActive
            ? Math.min(width * 0.28, fireX + 165)
            : width * 0.16;
          const secondaryGroundY = getSnowSurfaceY(secondaryX, width, height, activeDate);
          drawSnowman(gCtx, {
            x: secondaryX,
            groundY: secondaryGroundY + 4,
            scale: 0.95,
            scarfColor: isChristmasEvent ? '#166534' : '#26A69A',
            isChristmas: isChristmasEvent,
            tilt: sampleSlopeTilt(secondaryX),
          });
        }
      }
    };

    groundRedrawRef.current = () => {
      drawCombinedGround(groundTick, Boolean(snowGroundActive && snowDriftEnabled));
    };

    const handleResize = () => {
      resizeGround();
      if (!shouldAnimateGround) {
        drawCombinedGround(0, false);
      }
    };
    const resizeTarget = groundCanvas.parentElement ?? document.documentElement;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(resizeTarget);
    window.addEventListener('resize', handleResize, { passive: true });
    window.visualViewport?.addEventListener('resize', handleResize, { passive: true });

    if (!shouldAnimateGround) {
      drawCombinedGround(0, false);
      return () => {
        groundRedrawRef.current = null;
        resizeObserver?.disconnect();
        window.removeEventListener('resize', handleResize);
        window.visualViewport?.removeEventListener('resize', handleResize);
      };
    }

    const renderGround = (nowTs: number) => {
      const dt = Math.min(2.5, Math.max(0.5, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;
      groundTick += dt;

      drawCombinedGround(groundTick, snowGroundActive && snowDriftEnabled);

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
      groundRedrawRef.current = null;
      window.cancelAnimationFrame(animId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      motionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, [theme, dateKey, isDaylight, snowGroundActive, snowDriftEnabled, christmasTreesActive, bonfireActive, isDarkMode, enabled]);

  return (
    <>
      <canvas
        ref={groundCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 select-none"
      />
      <canvas
        ref={auroraCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] select-none"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 select-none"
      />
    </>
  );
};
