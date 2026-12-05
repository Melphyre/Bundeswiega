import React, { useEffect, useRef } from 'react';
import { lerpColor, resolveSkyCycleState } from '../utils/skyCycle';

interface Props {
  simulatedDate?: Date | null;
  cloudTriggerCount?: number;
  forcedThemeMode?: 'light' | 'dark' | null;
  rainActive?: boolean;
  lightningTriggerCount?: number;
}

interface CloudPuff {
  ox: number;
  oy: number;
  r: number;
}

interface CloudCluster {
  x: number;
  y: number;
  vx: number;
  scale: number;
  alpha: number;
  puffs: CloudPuff[];
}

export interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  isBranch: boolean;
}

export interface LightningBolt {
  segments: BoltSegment[];
  age: number;
  maxAge: number;
  flashStrength: number;
}

export function createLightningBolt(
  width: number,
  height: number,
  isMobile: boolean
): LightningBolt {
  const segments: BoltSegment[] = [];
  const startX = width * (0.18 + Math.random() * 0.64);
  const startY = -10;
  const endY = height * (isMobile ? 0.58 : 0.68);
  const mainSteps = isMobile ? 11 : 15;
  const stepY = (endY - startY) / mainSteps;

  let currX = startX;
  let currY = startY;

  for (let i = 0; i < mainSteps; i++) {
    const isLast = i === mainSteps - 1;
    const jitterX = isLast
      ? (Math.random() - 0.5) * 24
      : (Math.random() - 0.5) * (isMobile ? 38 : 56);
    const nextX = Math.max(20, Math.min(width - 20, currX + jitterX));
    const nextY = isLast ? endY : currY + stepY * (0.8 + Math.random() * 0.4);

    segments.push({
      x1: currX,
      y1: currY,
      x2: nextX,
      y2: nextY,
      width: isMobile ? 3.2 : 4.2,
      isBranch: false,
    });

    // Seitenast ab der 2. Stufe mit hoher Wahrscheinlichkeit
    if (i >= 1 && i < mainSteps - 1 && Math.random() < 0.52) {
      let bx = nextX;
      let by = nextY;
      let bAngle =
        Math.PI / 2 + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.55);
      const branchSteps = isMobile ? 4 : 6;
      const bLen = (isMobile ? 16 : 24) + Math.random() * 14;

      for (let s = 0; s < branchSteps; s++) {
        bAngle += (Math.random() - 0.5) * 0.45;
        const nbx = bx + Math.cos(bAngle) * bLen * (1 - s * 0.12);
        const nby = by + Math.sin(bAngle) * bLen * (1 - s * 0.12);

        segments.push({
          x1: bx,
          y1: by,
          x2: nbx,
          y2: nby,
          width: Math.max(1.1, (isMobile ? 1.8 : 2.3) * (1 - s * 0.16)),
          isBranch: true,
        });

        // Kleine Unterverästelung
        if (s === 1 && Math.random() < 0.45) {
          const subAngle = bAngle + (Math.random() < 0.5 ? -0.55 : 0.55);
          segments.push({
            x1: nbx,
            y1: nby,
            x2: nbx + Math.cos(subAngle) * (bLen * 0.65),
            y2: nby + Math.sin(subAngle) * (bLen * 0.65),
            width: 1.1,
            isBranch: true,
          });
        }

        bx = nbx;
        by = nby;
      }
    }

    currX = nextX;
    currY = nextY;
  }

  return {
    segments,
    age: 0,
    maxAge: 24,
    flashStrength: 0.95,
  };
}

export function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bolt: LightningBolt,
  isMobile: boolean
) {
  if (bolt.age >= bolt.maxAge) return;

  const progress = bolt.age / bolt.maxAge;
  // Kurzes Aufblitzen zu Beginn + sanftes Ausfaden über die Dauer
  const lifeAlpha =
    progress < 0.15
      ? 1
      : Math.pow(1 - (progress - 0.15) / 0.85, 1.45);

  // Dezent-realistischer Himmelsschein (nicht überblendend weiß)
  const skyFlashAlpha =
    (progress < 0.12 ? 0.22 : Math.max(0, (1 - progress) * 0.14)) *
    bolt.flashStrength;

  ctx.save();

  if (skyFlashAlpha > 0.005) {
    const flashGrad = ctx.createRadialGradient(
      bolt.segments[0]?.x1 ?? width * 0.5,
      height * 0.15,
      20,
      bolt.segments[0]?.x1 ?? width * 0.5,
      height * 0.25,
      Math.max(width, height) * 0.75
    );
    flashGrad.addColorStop(0, `rgba(186, 230, 253, ${skyFlashAlpha.toFixed(3)})`);
    flashGrad.addColorStop(0.5, `rgba(56, 189, 248, ${(skyFlashAlpha * 0.45).toFixed(3)})`);
    flashGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = flashGrad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Schicht 1: Breiter, starker Glow um Hauptkanal & Äste
  ctx.strokeStyle = `rgba(56, 189, 248, ${(lifeAlpha * 0.55).toFixed(3)})`;
  ctx.shadowColor = 'rgba(56, 189, 248, 0.95)';
  ctx.shadowBlur = isMobile ? 18 : 28;
  for (const seg of bolt.segments) {
    ctx.lineWidth = seg.width * (seg.isBranch ? 3.2 : 4.2);
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }

  // Schicht 2: Mittlerer leuchtender Hof
  ctx.strokeStyle = `rgba(224, 242, 254, ${(lifeAlpha * 0.85).toFixed(3)})`;
  ctx.shadowColor = 'rgba(186, 230, 253, 0.9)';
  ctx.shadowBlur = isMobile ? 10 : 16;
  for (const seg of bolt.segments) {
    ctx.lineWidth = seg.width * (seg.isBranch ? 1.6 : 2.1);
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }

  // Schicht 3: Scharfer, strahlend weißer Blitzkern
  ctx.shadowBlur = 0;
  ctx.strokeStyle = `rgba(255, 255, 255, ${(lifeAlpha * 0.98).toFixed(3)})`;
  for (const seg of bolt.segments) {
    ctx.lineWidth = seg.width;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }

  ctx.restore();
  bolt.age += 1;
}

export const SkyBackgroundCanvas: React.FC<Props> = ({
  simulatedDate = null,
  cloudTriggerCount = 0,
  forcedThemeMode = null,
  rainActive = false,
  lightningTriggerCount = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const manualCloudQueueRef = useRef<number>(0);
  const manualLightningQueueRef = useRef<number>(0);
  const simulatedDateRef = useRef<Date | null>(simulatedDate);
  const forcedThemeModeRef = useRef<'light' | 'dark' | null>(forcedThemeMode);
  const rainActiveRef = useRef<boolean>(rainActive);

  simulatedDateRef.current = simulatedDate;
  forcedThemeModeRef.current = forcedThemeMode;
  rainActiveRef.current = rainActive;

  useEffect(() => {
    if (cloudTriggerCount > 0) {
      manualCloudQueueRef.current += 1;
    }
  }, [cloudTriggerCount]);

  useEffect(() => {
    if (lightningTriggerCount > 0) {
      manualLightningQueueRef.current += 1;
    }
  }, [lightningTriggerCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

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

    const clouds: CloudCluster[] = [];
    // Alle 3 bis 5 Minuten (180s..300s bei ~60fps -> 10800..18000 Ticks)
    let nextCloudInFrames = Math.floor((180 + Math.random() * 120) * 60);

    const spawnCloudEvent = () => {
      const groupSize = Math.random() < 0.55 ? 1 : 2 + Math.floor(Math.random() * 3); // 1 Wolke oder Gruppe (2..4)
      const baseY = height * (0.12 + Math.random() * 0.28);
      const baseSpeed = (isMobile ? 0.22 : 0.35) + Math.random() * 0.2;

      for (let g = 0; g < groupSize; g++) {
        const scale = (isMobile ? 0.65 : 0.9) + Math.random() * 0.55;
        const puffCount = 4 + Math.floor(Math.random() * 3);
        const puffs: CloudPuff[] = [];
        for (let p = 0; p < puffCount; p++) {
          puffs.push({
            ox: (p - puffCount / 2) * 22 * scale,
            oy: ((p % 2 === 0 ? -1 : 1) * 5 + (Math.random() - 0.5) * 6) * scale,
            r: (18 + Math.random() * 14) * scale,
          });
        }
        clouds.push({
          x: -140 - g * (110 + Math.random() * 60),
          y: baseY + (g - groupSize / 2) * 24,
          vx: baseSpeed * (0.9 + Math.random() * 0.25),
          scale,
          alpha: 0.55 + Math.random() * 0.25,
          puffs,
        });
      }
    };

    let animId = 0;
    let tick = 0;
    let lastTs = performance.now();
    let rainBlend = rainActiveRef.current ? 1 : 0;
    let wasRainActive = rainActiveRef.current;
    let activeBolt: LightningBolt | null = null;
    // Alle 4 bis 8 Minuten (240s..480s bei ~60fps -> 14400..28800 Ticks)
    let nextThunderCheckInFrames = Math.floor((240 + Math.random() * 240) * 60);

    const drawSkyAndHorizon = (
      skyTop: string,
      skyMid: string,
      skyBottom: string,
      horizonColor: string,
      horizonAlpha: number
    ) => {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, skyTop);
      bgGrad.addColorStop(0.55, skyMid);
      bgGrad.addColorStop(1, skyBottom);

      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Morgen-/Abendrot wird nach unten hin verdrängt -> am unteren Rand am längsten sichtbar
      if (horizonAlpha > 0.01) {
        const glowHeight = Math.max(120, height * 0.42);
        const hGrad = ctx.createLinearGradient(0, height - glowHeight, 0, height);
        hGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
        hGrad.addColorStop(
          0.65,
          horizonColor.replace(/[\d.]+\)$/, `${(horizonAlpha * 0.45).toFixed(3)})`)
        );
        hGrad.addColorStop(
          1,
          horizonColor.replace(/[\d.]+\)$/, `${horizonAlpha.toFixed(3)})`)
        );

        ctx.fillStyle = hGrad;
        ctx.fillRect(0, height - glowHeight, width, glowHeight);
      }
    };

    const drawStars = (alpha: number, t: number) => {
      if (alpha <= 0.01) return;
      ctx.save();
      const count = isMobile ? 35 : 75;
      for (let i = 0; i < count; i++) {
        const sx = (i * 137.5) % Math.max(1, width);
        const sy = (i * 83.2) % Math.max(1, height * 0.72);
        const r = 0.7 + ((i * 17) % 16) / 10;
        const twinkle = Math.max(0, 0.35 + 0.65 * Math.sin(t * 0.03 + i * 1.37));
        ctx.fillStyle = `rgba(241, 245, 249, ${(alpha * twinkle * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawMoon = (progress: number) => {
      if (progress <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = progress;

      const moonRadius = isMobile ? 145 : 220;
      const targetX = width - moonRadius * 0.15;
      const targetY = -moonRadius * 0.55;
      // Wandert von oben/rechts außen in die Zielposition
      const cx = targetX + (1 - progress) * 140;
      const cy = targetY - (1 - progress) * 160;

      const glowGrad = ctx.createRadialGradient(
        cx,
        cy,
        moonRadius * 0.55,
        cx,
        cy,
        moonRadius * 1.9
      );
      glowGrad.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
      glowGrad.addColorStop(0.5, 'rgba(14, 165, 233, 0.16)');
      glowGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, moonRadius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, moonRadius, 0, Math.PI * 2);
      ctx.clip();

      const moonGrad = ctx.createRadialGradient(
        cx - moonRadius * 0.25,
        cy + moonRadius * 0.35,
        moonRadius * 0.1,
        cx,
        cy,
        moonRadius
      );
      moonGrad.addColorStop(0, '#f8fafc');
      moonGrad.addColorStop(0.55, '#cbd5e1');
      moonGrad.addColorStop(0.85, '#94a3b8');
      moonGrad.addColorStop(1, '#475569');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);

      // Größere dunkle Mondmeere (Maria)
      const mariaPatches = [
        { x: -0.32, y: 0.52, r: 0.34, alpha: 0.22 },
        { x: 0.14, y: 0.64, r: 0.38, alpha: 0.18 },
        { x: -0.05, y: 0.38, r: 0.26, alpha: 0.15 },
        { x: 0.38, y: 0.45, r: 0.28, alpha: 0.16 },
      ];

      for (const m of mariaPatches) {
        const mx = cx + m.x * moonRadius;
        const my = cy + m.y * moonRadius;
        const mr = m.r * moonRadius;
        const mGrad = ctx.createRadialGradient(mx, my, mr * 0.1, mx, my, mr);
        mGrad.addColorStop(0, `rgba(51, 65, 85, ${m.alpha})`);
        mGrad.addColorStop(0.7, `rgba(71, 85, 105, ${m.alpha * 0.6})`);
        mGrad.addColorStop(1, 'rgba(71, 85, 105, 0)');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Deterministische Krater mit Schatten & zartem hellem Kraterrand
      const craterCount = isMobile ? 22 : 38;
      for (let i = 0; i < craterCount; i++) {
        const s1 = Math.sin(i * 19.31 + 3.7) * 43758.5453;
        const u1 = s1 - Math.floor(s1);
        const s2 = Math.sin(i * 47.17 + 9.1) * 29431.1234;
        const u2 = s2 - Math.floor(s2);
        const s3 = Math.sin(i * 83.73 + 1.9) * 18273.6543;
        const u3 = s3 - Math.floor(s3);

        const offsetX = (u1 - 0.5) * 1.45;
        const offsetY = 0.18 + u2 * 0.82;
        const rFactor = 0.025 + u3 * 0.085;

        const crx = cx + offsetX * moonRadius;
        const cry = cy + offsetY * moonRadius;
        const crr = Math.max(2.5, rFactor * moonRadius);

        const crGrad = ctx.createRadialGradient(
          crx - crr * 0.15,
          cry - crr * 0.15,
          crr * 0.1,
          crx,
          cry,
          crr
        );
        crGrad.addColorStop(0, 'rgba(30, 41, 59, 0.34)');
        crGrad.addColorStop(0.75, 'rgba(51, 65, 85, 0.18)');
        crGrad.addColorStop(1, 'rgba(51, 65, 85, 0)');

        ctx.fillStyle = crGrad;
        ctx.beginPath();
        ctx.arc(crx, cry, crr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
        ctx.lineWidth = Math.max(0.7, crr * 0.08);
        ctx.beginPath();
        ctx.arc(crx, cry, crr * 0.92, 0.15 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
      }

      // Sanfte Randabdunklung
      const rimShadow = ctx.createRadialGradient(
        cx - moonRadius * 0.2,
        cy + moonRadius * 0.25,
        moonRadius * 0.65,
        cx,
        cy,
        moonRadius
      );
      rimShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
      rimShadow.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
      ctx.fillStyle = rimShadow;
      ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);

      ctx.restore();
      ctx.restore();
    };

    const drawSun = (progress: number, t: number) => {
      if (progress <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = progress;

      const sunRadius = isMobile ? 120 : 185;
      const targetX = width - sunRadius * 0.15;
      const targetY = -sunRadius * 0.55;

      // Sanftes Wandern der Sonne (inkl. Dämmerungs-Ein-/Auswandern + minimaler Tagesdrift)
      const gentleSkyDriftX = Math.sin(t * 0.0006) * (isMobile ? 10 : 18);
      const gentleSkyDriftY = Math.cos(t * 0.0005) * (isMobile ? 6 : 12);
      const cx = targetX + (1 - progress) * 140 + gentleSkyDriftX;
      const cy = targetY - (1 - progress) * 160 + gentleSkyDriftY;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // 1. Weicher äußerer Sonnen-Halo (leicht wabernd)
      const haloPulse = 1 + Math.sin(t * 0.012) * 0.06;
      const outerGlow = ctx.createRadialGradient(
        cx,
        cy,
        sunRadius * 0.2,
        cx,
        cy,
        sunRadius * 2.65 * haloPulse
      );
      outerGlow.addColorStop(0, 'rgba(255, 251, 235, 0.78)');
      outerGlow.addColorStop(0.25, 'rgba(254, 240, 138, 0.36)');
      outerGlow.addColorStop(0.6, 'rgba(186, 230, 253, 0.14)');
      outerGlow.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius * 2.65 * haloPulse, 0, Math.PI * 2);
      ctx.fill();

      // 2. Strahlen: wandern seitlich und strahlen phasenverschoben rein & raus
      const rayCount = isMobile ? 28 : 44;

      for (let i = 0; i < rayCount; i++) {
        const seedA = Math.sin(i * 19.73 + 4.1) * 43758.5453;
        const uA = seedA - Math.floor(seedA);
        const seedB = Math.sin(i * 53.19 + 11.7) * 29431.1234;
        const uB = seedB - Math.floor(seedB);
        const seedC = Math.sin(i * 97.41 + 2.3) * 19283.7465;
        const uC = seedC - Math.floor(seedC);

        // Seitliches Wandern jedes Strahls + langsames Gesamtwandern
        const angleWander =
          Math.sin(t * 0.004 + i * 0.85 + uC * 6.28) * 0.035 +
          Math.cos(t * 0.0018 - i * 0.3) * 0.02;
        const baseAngle = (i / rayCount) * Math.PI * 2 + t * 0.0005 + angleWander;

        // Rein- und Rausstrahlen (0..1)
        const reachWave =
          0.5 +
          0.5 *
            Math.sin(
              t * (0.014 + uB * 0.012) + i * 1.45 + uA * Math.PI * 2
            );
        // Wabern der Helligkeit/Spitze
        const waber =
          0.45 +
          0.55 *
            (0.5 +
              0.5 *
                Math.cos(t * (0.019 + uC * 0.01) - i * 1.1 + uB * 4));

        const minLen = sunRadius * (0.75 + uB * 0.45);
        const maxLen = sunRadius * (1.85 + uA * 1.15);
        const rayLength = minLen + (maxLen - minLen) * reachWave;

        const spreadHalf = (0.012 + uA * 0.02) * (0.8 + 0.3 * waber);

        const tipX = cx + Math.cos(baseAngle) * rayLength;
        const tipY = cy + Math.sin(baseAngle) * rayLength;
        const leftX = cx + Math.cos(baseAngle - spreadHalf) * (sunRadius * 0.32);
        const leftY = cy + Math.sin(baseAngle - spreadHalf) * (sunRadius * 0.32);
        const rightX = cx + Math.cos(baseAngle + spreadHalf) * (sunRadius * 0.32);
        const rightY = cy + Math.sin(baseAngle + spreadHalf) * (sunRadius * 0.32);

        const alphaPeak = (0.35 + 0.45 * reachWave) * waber;

        const rayGrad = ctx.createLinearGradient(cx, cy, tipX, tipY);
        rayGrad.addColorStop(0, `rgba(255, 251, 235, ${Math.min(0.9, alphaPeak)})`);
        rayGrad.addColorStop(0.5, `rgba(254, 249, 195, ${(alphaPeak * 0.45).toFixed(3)})`);
        rayGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(leftX, leftY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(rightX, rightY);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Heller Sonnenkern
      const corePulse = 1 + Math.sin(t * 0.016) * 0.03;
      const coreGrad = ctx.createRadialGradient(
        cx,
        cy,
        sunRadius * 0.05,
        cx,
        cy,
        sunRadius * 0.95 * corePulse
      );
      coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      coreGrad.addColorStop(0.45, 'rgba(255, 251, 235, 0.85)');
      coreGrad.addColorStop(0.8, 'rgba(254, 240, 138, 0.35)');
      coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius * 0.95 * corePulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();
    };

    const drawClouds = (
      allowSpawn: boolean,
      keepAlive: boolean,
      isRaining: boolean,
      rainFactor: number,
      isDarkSky: boolean,
      dt: number
    ) => {
      if (manualCloudQueueRef.current > 0) {
        manualCloudQueueRef.current -= 1;
        spawnCloudEvent();
      } else if (allowSpawn && !motionQuery?.matches) {
        nextCloudInFrames -= dt;
        if (nextCloudInFrames <= 0) {
          spawnCloudEvent();
          // Bei Regen spawnen Wolken 3- bis 4-mal häufiger
          const divisor = isRaining ? 3.5 : 1;
          nextCloudInFrames = Math.floor(((180 + Math.random() * 120) / divisor) * 60);
        }
      }

      if (!keepAlive && clouds.length === 0) return;

      const cloudColor =
        rainFactor > 0.05
          ? isDarkSky
            ? 'rgba(71, 85, 105, 0.68)'
            : 'rgba(148, 163, 184, 0.82)'
          : 'rgba(255, 255, 255, 0.85)';

      for (let i = clouds.length - 1; i >= 0; i--) {
        const c = clouds[i];
        c.x += c.vx * dt;
        if (!keepAlive) {
          c.alpha -= 0.004 * dt;
        }
        if (c.x > width + 220 || c.alpha <= 0) {
          clouds.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, c.alpha);
        ctx.fillStyle = cloudColor;
        for (const p of c.puffs) {
          ctx.beginPath();
          ctx.arc(c.x + p.ox, c.y + p.oy, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const getEffectiveDate = (): Date => {
      if (simulatedDateRef.current) return simulatedDateRef.current;
      const now = new Date();
      const forced = forcedThemeModeRef.current;
      if (forced === 'dark') {
        const check = resolveSkyCycleState(now);
        if (check.suggestedTheme !== 'dark') {
          const d = new Date(now);
          d.setHours(22, 30, 0, 0);
          return d;
        }
      } else if (forced === 'light') {
        const check = resolveSkyCycleState(now);
        if (check.suggestedTheme !== 'light') {
          const d = new Date(now);
          d.setHours(12, 0, 0, 0);
          return d;
        }
      }
      return now;
    };

    const render = (nowTs: number) => {
      const dt = Math.min(2.5, Math.max(0.5, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;
      if (!motionQuery?.matches) {
        tick += dt;
      }

      const isRaining = rainActiveRef.current;
      if (isRaining && !wasRainActive) {
        // Beim Einsetzen des Regens sofort Wolkenintervall verkürzen & Startwolke spawnen
        nextCloudInFrames = Math.min(nextCloudInFrames, Math.floor((45 + Math.random() * 35) * 60));
        if (clouds.length === 0 && !motionQuery?.matches) {
          spawnCloudEvent();
        }
      }
      wasRainActive = isRaining;

      const targetRainBlend = isRaining ? 1 : 0;
      rainBlend += (targetRainBlend - rainBlend) * Math.min(1, 0.045 * dt);

      const sky = resolveSkyCycleState(getEffectiveDate());
      const isDarkSky = sky.starAlpha > 0.35 || sky.minutesOfDay >= 1155 || sky.minutesOfDay < 380;

      const skyTop =
        rainBlend > 0.005
          ? lerpColor(
              sky.skyTopHex,
              isDarkSky ? '#0f172a' : '#1e293b',
              rainBlend * (isDarkSky ? 0.58 : 0.72)
            )
          : sky.skyTopHex;
      const skyMid =
        rainBlend > 0.005
          ? lerpColor(
              sky.skyMidHex,
              isDarkSky ? '#1e293b' : '#334155',
              rainBlend * (isDarkSky ? 0.58 : 0.78)
            )
          : sky.skyMidHex;
      const skyBottom =
        rainBlend > 0.005
          ? lerpColor(
              sky.skyBottomHex,
              isDarkSky ? '#1e293b' : '#475569',
              rainBlend * (isDarkSky ? 0.58 : 0.72)
            )
          : sky.skyBottomHex;

      drawSkyAndHorizon(
        skyTop,
        skyMid,
        skyBottom,
        sky.horizonGlowColor,
        sky.horizonGlowAlpha * (1 - rainBlend * 0.55)
      );
      drawStars(sky.starAlpha * (1 - rainBlend * 0.78), tick);
      drawMoon(sky.moonProgress * (1 - rainBlend * 0.45));
      drawSun(sky.sunProgress * (1 - rainBlend * 0.65), tick);

      const isDaytime = sky.minutesOfDay >= 480 && sky.minutesOfDay < 1080;
      drawClouds(
        isDaytime || isRaining,
        isDaytime || isRaining || (sky.minutesOfDay >= 1080 && sky.minutesOfDay < 1125),
        isRaining,
        rainBlend,
        isDarkSky,
        dt
      );

      // Seltene Gewitter-Blitze während Regenschauern (alle 4–8 Min, 16 % Chance) oder manuell im Admin
      if (manualLightningQueueRef.current > 0) {
        manualLightningQueueRef.current -= 1;
        activeBolt = createLightningBolt(width, height, isMobile);
      } else if (isRaining && !motionQuery?.matches) {
        nextThunderCheckInFrames -= dt;
        if (nextThunderCheckInFrames <= 0) {
          nextThunderCheckInFrames = Math.floor((240 + Math.random() * 240) * 60);
          if (Math.random() < 0.16) {
            activeBolt = createLightningBolt(width, height, isMobile);
          }
        }
      }

      if (activeBolt && activeBolt.age < activeBolt.maxAge) {
        drawLightningBolt(ctx, width, height, activeBolt, isMobile);
        if (activeBolt.age >= activeBolt.maxAge) {
          activeBolt = null;
        }
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none"
    />
  );
};
