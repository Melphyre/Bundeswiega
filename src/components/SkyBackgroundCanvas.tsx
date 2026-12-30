import React, { useEffect, useMemo, useRef, useState } from 'react';
import { lerpColor, resolveSkyCycleState } from '../utils/skyCycle';
import {
  getCachedSkyTextures,
  getSkyState,
  LoadedSkyTextures,
  loadSkyTextures,
  SKY_TEXTURES,
  SkyState,
} from '../utils/skyTheme';
import {
  type DailySkyMode,
  getBerlinDateKey,
  getDailySkyVariant,
  readDailySkyModeFromUrl,
} from '../utils/dailySkyVariant';
import {
  DayPreset,
  getBlendedDaySkyPreset,
  getDaySkyPreset,
  RAIN_DAY_PRESET,
} from '../utils/skyPresets';
import { isOvercastSeasonBase } from '../backdrop/seasonLayers';
import { getStormDayState } from '../backdrop/stormDay';
import {
  advanceCloudOffset,
  resolveSeasonBase,
  type SeasonSelection,
} from '../backdrop/seasonAndSolstice';
import { resolveWeatherSkyMood } from '../backdrop/weatherMood';

interface Props {
  simulatedDate?: Date | null;
  cloudTriggerCount?: number;
  forcedThemeMode?: 'light' | 'dark' | null;
  rainActive?: boolean;
  isRaining?: boolean;
  hasThunder?: boolean;
  lightningTriggerCount?: number;
  seasonSelection?: SeasonSelection;
  summerSolsticeActive?: boolean;
  winterSolsticeActive?: boolean;
  shootingStarsActive?: boolean;
  shootingStarsForceVisible?: boolean;
  shootingStarsIntensity?: 'normal' | 'elevated' | 'peak';
  bloodMoonActive?: boolean;
  bloodMoonForceVisible?: boolean;
  dailySkyModeOverride?: DailySkyMode | null;
}

export interface ShootingStar {
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  length: number;
  ageSec: number;
  flightDurationSec: number;
  afterglowDurationSec: number;
  maxAlpha: number;
  width: number;
  hueTint: string;
}

export function createShootingStar(
  width: number,
  height: number,
  isMobile: boolean,
  intensity: 'normal' | 'elevated' | 'peak' = 'normal'
): ShootingStar {
  // Links->rechts oder rechts->links leicht schräg nach unten
  const goingRight = Math.random() < 0.58;
  const angleDeg = 22 + Math.random() * (intensity === 'peak' ? 24 : 20);
  const angleRad = (angleDeg * Math.PI) / 180;
  const speedBoost = intensity === 'peak' ? 1.12 : intensity === 'elevated' ? 1.05 : 1;
  const speedPxPerSec =
    ((isMobile ? 420 : 620) + Math.random() * (isMobile ? 180 : 280)) * speedBoost;
  const startX = goingRight
    ? width * (0.04 + Math.random() * 0.58)
    : width * (0.38 + Math.random() * 0.58);
  const startY = height * (0.03 + Math.random() * (intensity === 'normal' ? 0.34 : 0.42));
  const lengthBoost =
    intensity === 'peak'
      ? 1.12 + Math.random() * 0.25
      : intensity === 'elevated'
        ? 1.04 + Math.random() * 0.16
        : 1;
  const length =
    ((isMobile ? 75 : 120) + Math.random() * (isMobile ? 55 : 105)) * lengthBoost;
  const tintRoll = Math.random();
  const hueTint =
    intensity !== 'normal' && tintRoll < 0.32
      ? '254, 240, 180' // zartes Goldweiß bei den Perseiden
      : tintRoll < 0.25
        ? '254, 243, 199' // leicht warmweiß
        : tintRoll < 0.68
          ? '186, 230, 253' // Eisblau
          : '241, 245, 249'; // klares Weiß
  const isBolide = intensity === 'peak' && Math.random() < 0.22;

  return {
    startX,
    startY,
    vx: (goingRight ? 1 : -1) * Math.cos(angleRad) * speedPxPerSec,
    vy: Math.sin(angleRad) * speedPxPerSec,
    length: isBolide ? length * 1.28 : length,
    ageSec: 0,
    flightDurationSec: 0.56 + Math.random() * (isBolide ? 0.46 : 0.38),
    afterglowDurationSec:
      (intensity === 'peak' ? 0.42 : intensity === 'elevated' ? 0.38 : 0.34) +
      Math.random() * (isBolide ? 0.34 : 0.22),
    maxAlpha: Math.min(0.95, (isBolide ? 0.78 : 0.62) + Math.random() * 0.26),
    width: (isMobile ? 1.2 : 1.55) * (isBolide ? 1.25 : 1),
    hueTint,
  };
}

export function drawShootingStar(
  ctx: CanvasRenderingContext2D,
  star: ShootingStar,
  visibilityAlpha: number
) {
  if (visibilityAlpha <= 0.01) return;
  const totalLife = star.flightDurationSec + star.afterglowDurationSec;
  if (star.ageSec >= totalLife) return;

  const speed = Math.max(1, Math.hypot(star.vx, star.vy));
  const dirX = star.vx / speed;
  const dirY = star.vy / speed;

  const isAfterglow = star.ageSec > star.flightDurationSec;
  const flightT = Math.min(1, star.ageSec / star.flightDurationSec);
  const afterT = isAfterglow
    ? Math.min(1, (star.ageSec - star.flightDurationSec) / star.afterglowDurationSec)
    : 0;

  // Kopfposition friert beim Nachglühen am Endpunkt ein, während der Schweif weich verglimmt
  const traveled = star.flightDurationSec * flightT * speed;
  const headX = star.startX + dirX * traveled;
  const headY = star.startY + dirY * traveled;
  const activeTailLength = isAfterglow
    ? star.length * (1 - afterT * 0.32)
    : star.length * Math.min(1, flightT * 2.1);
  const tailX = headX - dirX * activeTailLength;
  const tailY = headY - dirY * activeTailLength;

  const envelope = isAfterglow
    ? Math.pow(1 - afterT, 1.8) * 0.68
    : flightT < 0.16
      ? flightT / 0.16
      : flightT > 0.85
        ? 0.68 + ((1 - flightT) / 0.15) * 0.32
        : 1;
  const alpha = Math.max(0, Math.min(1, star.maxAlpha * envelope * visibilityAlpha));
  if (alpha <= 0.008) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';

  // Dünne Lichtspur mit weichem Schweif
  const trailGrad = ctx.createLinearGradient(tailX, tailY, headX, headY);
  trailGrad.addColorStop(0, `rgba(${star.hueTint}, 0)`);
  trailGrad.addColorStop(0.55, `rgba(${star.hueTint}, ${(alpha * 0.38).toFixed(3)})`);
  trailGrad.addColorStop(0.9, `rgba(255, 255, 255, ${(alpha * 0.82).toFixed(3)})`);
  trailGrad.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);

  ctx.strokeStyle = trailGrad;
  ctx.lineWidth = star.width;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(headX, headY);
  ctx.stroke();

  // Zarter Nachglüh-Schleier (minimal breiter)
  ctx.strokeStyle = `rgba(${star.hueTint}, ${(alpha * 0.22).toFixed(3)})`;
  ctx.lineWidth = star.width * 2.6;
  ctx.beginPath();
  ctx.moveTo(tailX + dirX * activeTailLength * 0.22, tailY + dirY * activeTailLength * 0.22);
  ctx.lineTo(headX, headY);
  ctx.stroke();

  // Feiner leuchtender Kopf während der Flugphase
  if (!isAfterglow) {
    const headRadius = star.width * 2.4;
    const headGlow = ctx.createRadialGradient(headX, headY, 0, headX, headY, headRadius);
    headGlow.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    headGlow.addColorStop(0.45, `rgba(${star.hueTint}, ${(alpha * 0.55).toFixed(3)})`);
    headGlow.addColorStop(1, `rgba(${star.hueTint}, 0)`);
    ctx.fillStyle = headGlow;
    ctx.beginPath();
    ctx.arc(headX, headY, headRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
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
  forcedThemeMode = null,
  rainActive = false,
  isRaining = false,
  hasThunder,
  lightningTriggerCount = 0,
  seasonSelection = 'auto',
  summerSolsticeActive = false,
  winterSolsticeActive = false,
  shootingStarsActive = false,
  shootingStarsForceVisible = false,
  shootingStarsIntensity = 'normal',
  bloodMoonActive = false,
  bloodMoonForceVisible = false,
  dailySkyModeOverride = null,
}) => {
  const effectiveRain = Boolean(rainActive || isRaining);
  const urlModeOverride = useMemo(() => readDailySkyModeFromUrl(), []);
  const activeModeOverride = dailySkyModeOverride ?? urlModeOverride;
  const [berlinDateKey, setBerlinDateKey] = useState<string>(() =>
    getBerlinDateKey(simulatedDate ?? new Date())
  );
  const dailyVariant = useMemo(
    () => getDailySkyVariant(simulatedDate ?? new Date(`${berlinDateKey}T12:00:00Z`), activeModeOverride),
    [simulatedDate, berlinDateKey, activeModeOverride]
  );
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const texturesRef = useRef<LoadedSkyTextures>(
    getCachedSkyTextures() ?? { moon: null, night: null, clouds: null }
  );
  const cloudTileCacheRef = useRef<{
    source: HTMLImageElement | null;
    tiles: Record<string, HTMLCanvasElement>;
  }>({ source: null, tiles: {} });
  const renderOnceRef = useRef<(() => void) | null>(null);
  const manualLightningQueueRef = useRef<number>(0);
  const simulatedDateRef = useRef<Date | null>(simulatedDate);
  const forcedThemeModeRef = useRef<'light' | 'dark' | null>(forcedThemeMode);
  const rainActiveRef = useRef<boolean>(effectiveRain);
  const hasThunderPropRef = useRef<boolean | undefined>(hasThunder);
  const seasonSelectionRef = useRef<SeasonSelection>(seasonSelection);
  const summerSolsticeRef = useRef<boolean>(summerSolsticeActive);
  const winterSolsticeRef = useRef<boolean>(winterSolsticeActive);
  const shootingStarsActiveRef = useRef<boolean>(shootingStarsActive);
  const shootingStarsForceRef = useRef<boolean>(shootingStarsForceVisible);
  const shootingStarsIntensityRef = useRef<'normal' | 'elevated' | 'peak'>(shootingStarsIntensity);
  const bloodMoonActiveRef = useRef<boolean>(bloodMoonActive);
  const bloodMoonForceRef = useRef<boolean>(bloodMoonForceVisible);

  simulatedDateRef.current = simulatedDate;
  forcedThemeModeRef.current = forcedThemeMode;
  rainActiveRef.current = effectiveRain;
  hasThunderPropRef.current = hasThunder;
  seasonSelectionRef.current = seasonSelection;
  summerSolsticeRef.current = summerSolsticeActive;
  winterSolsticeRef.current = winterSolsticeActive;
  shootingStarsActiveRef.current = shootingStarsActive;
  shootingStarsForceRef.current = shootingStarsForceVisible;
  shootingStarsIntensityRef.current = shootingStarsIntensity;
  bloodMoonActiveRef.current = bloodMoonActive;
  bloodMoonForceRef.current = bloodMoonForceVisible;

  useEffect(() => {
    const cached = getCachedSkyTextures();
    if (cached && (cached.moon || cached.night || cached.clouds)) {
      texturesRef.current = cached;
      renderOnceRef.current?.();
      return;
    }

    let cancelled = false;
    loadSkyTextures().then((loaded) => {
      if (cancelled) return;
      texturesRef.current = loaded;
      renderOnceRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (lightningTriggerCount > 0) {
      manualLightningQueueRef.current += 1;
      renderOnceRef.current?.();
    }
  }, [lightningTriggerCount]);

  useEffect(() => {
    const nextKey = getBerlinDateKey(simulatedDate ?? new Date());
    setBerlinDateKey((prev) => (prev === nextKey ? prev : nextKey));
    renderOnceRef.current?.();
  }, [
    simulatedDate,
    forcedThemeMode,
    effectiveRain,
    seasonSelection,
    summerSolsticeActive,
    winterSolsticeActive,
    shootingStarsActive,
    shootingStarsForceVisible,
    shootingStarsIntensity,
    bloodMoonActive,
    bloodMoonForceVisible,
    activeModeOverride,
  ]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let width = Math.max(1, host.clientWidth || window.innerWidth);
    let height = Math.max(1, host.clientHeight || window.innerHeight);
    let isMobile = width < 768;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(1, host.clientWidth || window.innerWidth);
      height = Math.max(1, host.clientHeight || window.innerHeight);
      isMobile = width < 768;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.floor(width * dpr);
      const ph = Math.floor(height * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderOnceRef.current?.();
    };

    resize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', resize, { passive: true });

    let animId = 0;
    let tick = 0;
    let lastTs = performance.now();
    let rainBlend = rainActiveRef.current ? 1 : 0;
    const cloudOffsets = [0, 0, 0];
    let activeBolt: LightningBolt | null = null;
    // Mindestabstand 8–22 Sekunden zwischen automatischen Gewitter-Blitzen
    const rollNextLightningDelayMs = () => 8_000 + Math.random() * 14_000;
    let nextAutoLightningAtTs = performance.now() + rollNextLightningDelayMs();
    const shootingStars: ShootingStar[] = [];
    const rollNextShootingStarDelayMs = (intensity: 'normal' | 'elevated' | 'peak') => {
      if (intensity === 'peak') return 650 + Math.random() * 1_050;
      if (intensity === 'elevated') return 1_200 + Math.random() * 1_700;
      return 3_500 + Math.random() * 5_000;
    };
    let nextShootingStarAtTs = performance.now() + 900;
    let wasShootingStarsEnabled = false;
    let prevShootingStarIntensity: 'normal' | 'elevated' | 'peak' = shootingStarsIntensityRef.current;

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

    const drawMilkyWay = (skyState: SkyState, opacityScale: number, nowTs: number) => {
      const night = texturesRef.current.night;
      const alpha = Math.min(0.68, skyState.milkyWayOpacity) * opacityScale;
      if (!night || night.naturalWidth <= 0 || alpha <= 0.01) return;

      const mw = skyState.milkyWayTransform;
      const rad = (mw.rotateDeg * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(rad));
      const absSin = Math.abs(Math.sin(rad));
      const ox = (mw.offsetXPercent / 100) * width;
      const oy = (mw.offsetYPercent / 100) * height;
      const driftX = motionQuery?.matches ? 0 : Math.sin(nowTs * 0.00005) * 10;
      const driftY = motionQuery?.matches ? 0 : Math.cos(nowTs * 0.000035) * 6;

      // Exakte minimale Cover-Größe für den aktuellen Drehwinkel + Versatz,
      // damit die Sterne scharf bleiben und dennoch keine harten Bildkanten sichtbar werden
      const needW = (width * absCos + height * absSin + 2 * (Math.abs(ox) + 12)) * 1.02;
      const needH = (width * absSin + height * absCos + 2 * (Math.abs(oy) + 8)) * 1.02;
      const coverScale = Math.max(needW / night.naturalWidth, needH / night.naturalHeight);
      const drawW = night.naturalWidth * coverScale;
      const drawH = night.naturalHeight * coverScale;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = 'screen';
      if ('filter' in ctx) {
        ctx.filter = 'contrast(1.28) brightness(0.78)';
      }
      ctx.translate(width / 2, height / 2);
      ctx.rotate(rad);
      ctx.scale(mw.flipX ? -mw.scale : mw.scale, mw.scale);
      ctx.drawImage(night, -drawW / 2 + ox + driftX, -drawH / 2 + oy + driftY, drawW, drawH);
      ctx.restore();
    };

    const drawReadabilityVignette = (strength: number) => {
      if (strength <= 0.01) return;
      const cx = width * 0.5;
      const cy = height * 0.46;
      const outerR = Math.max(width, height) * 0.72;
      const vignette = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.06, cx, cy, outerR);
      vignette.addColorStop(0, `rgba(2, 5, 14, ${(0.52 * strength).toFixed(3)})`);
      vignette.addColorStop(0.58, `rgba(2, 5, 14, ${(0.24 * strength).toFixed(3)})`);
      vignette.addColorStop(1, 'rgba(2, 5, 14, 0)');

      ctx.save();
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    };

    const ensureFeatheredCloudTile = (
      img: HTMLImageElement,
      filterCss: string,
      denserEdge: boolean
    ): HTMLCanvasElement | null => {
      const cache = cloudTileCacheRef.current;
      if (cache.source !== img) {
        cache.source = img;
        cache.tiles = {};
      }
      const cacheKey = `${filterCss}|${denserEdge ? 'd' : 's'}`;
      if (cache.tiles[cacheKey]) {
        return cache.tiles[cacheKey];
      }

      const tileW = Math.min(1024, Math.max(256, img.naturalWidth));
      const tileH = Math.min(
        512,
        Math.max(128, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * tileW))
      );
      const tile = document.createElement('canvas');
      tile.width = tileW;
      tile.height = tileH;
      const tCtx = tile.getContext('2d');
      if (!tCtx) return null;

      tCtx.clearRect(0, 0, tileW, tileH);
      tCtx.save();
      if ('filter' in tCtx) {
        tCtx.filter = filterCss;
      }
      tCtx.drawImage(img, 0, 0, tileW, tileH);
      tCtx.restore();

      // Weiche vertikale Maske gegen harte Ober-/Unterkanten
      tCtx.save();
      tCtx.globalCompositeOperation = 'destination-in';
      const vMask = tCtx.createLinearGradient(0, 0, 0, tileH);
      vMask.addColorStop(0, 'rgba(255, 255, 255, 0)');
      vMask.addColorStop(denserEdge ? 0.14 : 0.24, 'rgba(255, 255, 255, 1)');
      vMask.addColorStop(denserEdge ? 0.86 : 0.76, 'rgba(255, 255, 255, 1)');
      vMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
      tCtx.fillStyle = vMask;
      tCtx.fillRect(0, 0, tileW, tileH);

      // Weiche horizontale Randmaske, damit sich Wolkenkacheln nahtlos überlappen
      const hMask = tCtx.createLinearGradient(0, 0, tileW, 0);
      hMask.addColorStop(0, 'rgba(255, 255, 255, 0)');
      hMask.addColorStop(0.14, 'rgba(255, 255, 255, 1)');
      hMask.addColorStop(0.86, 'rgba(255, 255, 255, 1)');
      hMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
      tCtx.fillStyle = hMask;
      tCtx.fillRect(0, 0, tileW, tileH);
      tCtx.restore();

      cache.tiles[cacheKey] = tile;
      return tile;
    };

    const drawDayAtmosphere = (
      dayFactor: number,
      dayPreset: DayPreset,
      rainFactor: number,
      nowTs: number
    ) => {
      const glowAlpha = dayPreset.sunGlowAlpha * dayFactor;
      if (glowAlpha <= 0.005) return;

      const t = motionQuery?.matches ? 0 : nowTs * 0.001;
      const sunX = width * 0.88;
      const sunY = height * 0.06;
      const isSpringSummer = !isOvercastSeasonBase(dayPreset.season);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const glowR = Math.max(width, height) * (isSpringSummer ? 0.5 : 0.44);
      const sunGlow = ctx.createRadialGradient(
        sunX,
        sunY,
        isSpringSummer ? 15 : 24,
        sunX,
        sunY,
        glowR
      );

      if (!isSpringSummer) {
        // Minimaler, diffuser Lichtschein im Herbst/Winter (bei Regen auf 0 ausgeblendet)
        sunGlow.addColorStop(0, `rgba(225, 234, 245, ${glowAlpha.toFixed(3)})`);
        sunGlow.addColorStop(0.42, `rgba(198, 212, 228, ${(glowAlpha * 0.45).toFixed(3)})`);
        sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        return;
      }

      // Frühling/Sommer: warmer, weicher Sonnenglow + dezente Crepuscular Rays
      sunGlow.addColorStop(0, `rgba(255, 246, 215, ${glowAlpha.toFixed(3)})`);
      sunGlow.addColorStop(0.28, `rgba(255, 238, 195, ${(glowAlpha * 0.5).toFixed(3)})`);
      sunGlow.addColorStop(0.65, `rgba(165, 212, 242, ${(glowAlpha * 0.2).toFixed(3)})`);
      sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, width, height);

      const rayStrength = dayFactor * (1 - rainFactor);
      if (rayStrength > 0.02) {
        const rayCount = isMobile ? 4 : 6;
        const rayLength = Math.hypot(width, height) * 0.95;
        for (let i = 0; i < rayCount; i++) {
          const sway = Math.sin(t * 0.14 + i * 1.35) * 0.025;
          const baseAngle = Math.PI * 0.62 + (i / Math.max(1, rayCount - 1)) * 0.52 + sway;
          const spread = 0.04 + (i % 2) * 0.022;
          const x1 = sunX + Math.cos(baseAngle - spread) * rayLength;
          const y1 = sunY + Math.sin(baseAngle - spread) * rayLength;
          const x2 = sunX + Math.cos(baseAngle + spread) * rayLength;
          const y2 = sunY + Math.sin(baseAngle + spread) * rayLength;
          const midX = (x1 + x2) * 0.5;
          const midY = (y1 + y2) * 0.5;

          const shaftGrad = ctx.createLinearGradient(sunX, sunY, midX, midY);
          shaftGrad.addColorStop(0, `rgba(255, 248, 224, ${(0.065 * rayStrength).toFixed(3)})`);
          shaftGrad.addColorStop(0.45, `rgba(255, 244, 210, ${(0.03 * rayStrength).toFixed(3)})`);
          shaftGrad.addColorStop(1, 'rgba(255, 244, 210, 0)');

          ctx.fillStyle = shaftGrad;
          ctx.beginPath();
          ctx.moveTo(sunX, sunY);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const drawParallaxClouds = (
      dayFactor: number,
      seasonPreset: DayPreset,
      rainFactor: number,
      deltaSec: number,
      cloudAlphaMultiplier = 1,
      cloudTint?: string
    ) => {
      const rainLayerFactor = Math.max(dayFactor, rainFactor * 0.48);
      if (dayFactor <= 0.01 && rainFactor <= 0.01) return;
      const rawCloud = texturesRef.current.clouds;
      if (!rawCloud || rawCloud.naturalWidth <= 0) return;

      const isOvercastSeason = isOvercastSeasonBase(seasonPreset.season);
      const denseLayout = isOvercastSeason || rainFactor > 0.35;
      const seasonTile =
        rainFactor < 0.999
          ? ensureFeatheredCloudTile(rawCloud, seasonPreset.cloudFilter, isOvercastSeason)
          : null;
      const rainTile =
        rainFactor > 0.001
          ? ensureFeatheredCloudTile(rawCloud, RAIN_DAY_PRESET.cloudFilter, true)
          : null;
      if (!seasonTile && !rainTile) return;

      const drawSingleTileLayer = (
        layerIndex: number,
        tile: HTMLCanvasElement,
        scaleFactor: number,
        baseSpeedPxPerSec: number,
        alpha: number,
        topRatio: number,
        heightRatio: number,
        flipSecond: boolean,
        flattenStretch: number,
        advanceOffset: boolean
      ) => {
        if (alpha <= 0.004) return;
        const layerH = Math.max(120, height * heightRatio);
        const layerW = Math.max(
          width * scaleFactor,
          layerH * (tile.width / tile.height) * flattenStretch
        );
        const stepX = layerW * (denseLayout ? 0.72 : 0.78);
        const wrapPeriod = flipSecond ? stepX * 2 : stepX;
        if (advanceOffset && !motionQuery?.matches) {
          cloudOffsets[layerIndex] = advanceCloudOffset(
            cloudOffsets[layerIndex],
            deltaSec,
            baseSpeedPxPerSec,
            wrapPeriod,
            rainFactor
          );
        }
        const drift = motionQuery?.matches ? 0 : cloudOffsets[layerIndex] % wrapPeriod;
        const y = height * topRatio;
        const copies = Math.ceil((width + layerW + wrapPeriod) / stepX) + 1;

        ctx.globalAlpha = Math.max(0, Math.min(0.96, alpha * cloudAlphaMultiplier));
        for (let i = -2; i < copies; i++) {
          const x = i * stepX - drift;
          if (flipSecond && (i & 1) !== 0) {
            ctx.save();
            ctx.translate(x + layerW, y);
            ctx.scale(-1, 1);
            ctx.drawImage(tile, 0, 0, layerW, layerH);
            ctx.restore();
          } else {
            ctx.drawImage(tile, x, y, layerW, layerH);
          }
        }
      };

      const layerSpecs = denseLayout
        ? [
            // Ebene 1 (Ferne): hoher Schleier, sehr langsam
            { scale: 0.72, speed: 9, top: -0.06, h: 0.52, flip: true, stretch: 1.45, alphaKey: 'far' as const, mul: 0.85 },
            // Ebene 2 (Mitte): ruhige Übergangsschicht
            { scale: 0.8, speed: 15, top: 0.06, h: 0.64, flip: true, stretch: 1.28, alphaKey: 'far' as const, mul: 0.52 },
            // Ebene 3 (Nähe): dichtes Volumen
            { scale: 0.88, speed: 22, top: 0.14, h: 0.8, flip: false, stretch: 1.18, alphaKey: 'near' as const, mul: 1.0 },
          ]
        : [
            // Frühling/Sommer trocken: sehr langsame Drift, niedrige Deckkraft
            { scale: 0.45, speed: 7, top: -0.04, h: 0.52, flip: true, stretch: 1.0, alphaKey: 'far' as const, mul: 0.9 },
            { scale: 0.6, speed: 12, top: 0.08, h: 0.58, flip: true, stretch: 1.1, alphaKey: 'far' as const, mul: 0.45 },
            { scale: 0.75, speed: 18, top: 0.18, h: 0.72, flip: false, stretch: 1.0, alphaKey: 'near' as const, mul: 1.0 },
          ];

      ctx.save();
      // Bei Regen/Gewitter 'source-over' statt 'screen', damit Wolken satt grau/anthrazit abdunkeln
      ctx.globalCompositeOperation = rainFactor > 0.35 ? 'source-over' : 'screen';

      for (let idx = 0; idx < layerSpecs.length; idx++) {
        const spec = layerSpecs[idx];
        let advanced = false;

        if (seasonTile && dayFactor > 0.01) {
          const baseAlpha =
            spec.alphaKey === 'far'
              ? seasonPreset.cloudAlphaFar
              : seasonPreset.cloudAlphaNear;
          drawSingleTileLayer(
            idx,
            seasonTile,
            spec.scale,
            spec.speed,
            baseAlpha * spec.mul * (1 - rainFactor) * dayFactor,
            spec.top,
            spec.h,
            spec.flip,
            spec.stretch,
            true
          );
          advanced = true;
        }
        if (rainTile) {
          const baseAlpha =
            spec.alphaKey === 'far'
              ? RAIN_DAY_PRESET.cloudAlphaFar
              : RAIN_DAY_PRESET.cloudAlphaNear;
          drawSingleTileLayer(
            idx,
            rainTile,
            spec.scale,
            spec.speed,
            baseAlpha * spec.mul * rainFactor * rainLayerFactor,
            spec.top,
            spec.h,
            spec.flip,
            spec.stretch,
            !advanced
          );
        }
      }

      if (cloudTint && rainFactor > 0.08) {
        const tintGrad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
        tintGrad.addColorStop(0, cloudTint);
        tintGrad.addColorStop(1, 'rgba(18, 22, 30, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, rainFactor);
        ctx.fillStyle = tintGrad;
        ctx.fillRect(0, 0, width, height * 0.72);
        ctx.restore();
      }

      ctx.restore();
    };

    const drawDayUiShield = (dayFactor: number, dayPreset: DayPreset) => {
      const strength = dayPreset.vignetteAlpha * dayFactor;
      if (strength <= 0.005) return;
      const cx = width * 0.5;
      const cy = height * 0.52;
      const isDarkMood = isOvercastSeasonBase(dayPreset.season) || dayPreset.sunGlowAlpha < 0.1;
      const outerR = Math.max(width, height) * (isDarkMood ? 0.62 : 0.55);
      const shield = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.08,
        cx,
        cy,
        outerR
      );
      shield.addColorStop(0, `rgba(12, 24, 44, ${strength.toFixed(3)})`);
      shield.addColorStop(0.62, `rgba(12, 24, 44, ${(strength * 0.38).toFixed(3)})`);
      shield.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.save();
      ctx.fillStyle = shield;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    };

    const drawTwilightOverlay = (skyState: SkyState, rainFactor: number) => {
      const ti = skyState.twilightIntensity * (1 - rainFactor * 0.55);
      if (ti <= 0.01) return;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Mehrstufiger Horizont-Verlauf: Indigo -> Violett -> Pfirsich/Rot-Orange -> warmes Gold
      const dawnDusk = ctx.createLinearGradient(0, 0, 0, height);
      dawnDusk.addColorStop(0, `rgba(22, 18, 48, ${(0.15 * ti).toFixed(3)})`);
      dawnDusk.addColorStop(0.45, `rgba(116, 46, 86, ${(0.36 * ti).toFixed(3)})`);
      dawnDusk.addColorStop(0.78, `rgba(224, 98, 66, ${(0.46 * ti).toFixed(3)})`);
      dawnDusk.addColorStop(1, `rgba(255, 190, 108, ${(0.56 * ti).toFixed(3)})`);
      ctx.fillStyle = dawnDusk;
      ctx.fillRect(0, 0, width, height);

      // Dezenter gerichteter Horizont-Glow: links beim Sonnenaufgang, rechts beim Sonnenuntergang
      const glow = ctx.createRadialGradient(
        width * skyState.horizonGlowX,
        height * 0.96,
        10,
        width * skyState.horizonGlowX,
        height * 0.92,
        Math.max(width, height) * 0.62
      );
      glow.addColorStop(0, `rgba(255, 214, 145, ${(0.55 * ti).toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(235, 92, 68, ${(0.28 * ti).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();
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

    const drawBloodMoonAtmosphere = (moonProgress: number, bloodBlend: number, t: number) => {
      if (moonProgress <= 0.01 || bloodBlend <= 0.01) return;
      const moonRadius = isMobile ? 145 : 220;
      const targetX = width - moonRadius * 0.15;
      const targetY = -moonRadius * 0.55;
      const cx = targetX + (1 - moonProgress) * 140;
      const cy = targetY - (1 - moonProgress) * 160;
      const pulse = motionQuery?.matches ? 1 : 0.96 + 0.04 * Math.sin(t * 0.008);
      const strength = Math.max(0, Math.min(1, moonProgress * bloodBlend)) * pulse;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Breiter, ruhiger tiefrot-kupferner Mond-Glow hinter Logo, Karten & Buttons
      const outerR = Math.max(width, height) * (isMobile ? 0.85 : 0.72);
      const crimsonHalo = ctx.createRadialGradient(cx, cy, moonRadius * 0.25, cx, cy, outerR);
      crimsonHalo.addColorStop(0, `rgba(184, 62, 38, ${(0.34 * strength).toFixed(3)})`);
      crimsonHalo.addColorStop(0.28, `rgba(146, 38, 28, ${(0.22 * strength).toFixed(3)})`);
      crimsonHalo.addColorStop(0.62, `rgba(88, 22, 22, ${(0.1 * strength).toFixed(3)})`);
      crimsonHalo.addColorStop(1, 'rgba(24, 6, 8, 0)');
      ctx.fillStyle = crimsonHalo;
      ctx.fillRect(0, 0, width, height);

      // Dezenter kupferner Schimmer am oberen Himmel für stimmige Nacht-Atmosphäre
      const washGrad = ctx.createLinearGradient(0, 0, 0, height * 0.82);
      washGrad.addColorStop(0, `rgba(112, 24, 22, ${(0.16 * strength).toFixed(3)})`);
      washGrad.addColorStop(0.45, `rgba(84, 20, 22, ${(0.08 * strength).toFixed(3)})`);
      washGrad.addColorStop(1, 'rgba(12, 8, 14, 0)');
      ctx.fillStyle = washGrad;
      ctx.fillRect(0, 0, width, height * 0.82);

      ctx.restore();
    };

    const drawMoon = (progress: number, bloodBlend = 0) => {
      if (progress <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = progress;

      const moonRadius = isMobile ? 145 : 220;
      const targetX = width - moonRadius * 0.15;
      const targetY = -moonRadius * 0.55;
      // Wandert von oben/rechts außen in die Zielposition
      const cx = targetX + (1 - progress) * 140;
      const cy = targetY - (1 - progress) * 160;
      const b = Math.max(0, Math.min(1, bloodBlend));

      // Äußeres Mondlicht-Halo (bei Blutmond ruhig kupfer-/tiefrot)
      const glowGrad = ctx.createRadialGradient(
        cx,
        cy,
        moonRadius * 0.55,
        cx,
        cy,
        moonRadius * (1.9 + b * 0.55)
      );
      if (b > 0.01) {
        glowGrad.addColorStop(0, `rgba(${Math.round(148 + b * 52)}, ${Math.round(197 - b * 130)}, ${Math.round(255 - b * 212)}, ${(0.32 + b * 0.14).toFixed(3)})`);
        glowGrad.addColorStop(0.48, `rgba(${Math.round(56 + b * 98)}, ${Math.round(189 - b * 150)}, ${Math.round(248 - b * 220)}, ${(0.12 + b * 0.12).toFixed(3)})`);
        glowGrad.addColorStop(1, 'rgba(64, 16, 14, 0)');
      } else {
        glowGrad.addColorStop(0, 'rgba(148, 197, 255, 0.32)');
        glowGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
        glowGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      }
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, moonRadius * (1.9 + b * 0.55), 0, Math.PI * 2);
      ctx.fill();

      // Mondkugel strikt clippen
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, moonRadius, 0, Math.PI * 2);
      ctx.clip();

      // Solide Fallback-Fläche, falls Mond_Textur.jpeg noch lädt oder fehlschlägt
      const fallbackGrad = ctx.createRadialGradient(
        cx - moonRadius * 0.25,
        cy + moonRadius * 0.35,
        moonRadius * 0.08,
        cx,
        cy,
        moonRadius
      );
      fallbackGrad.addColorStop(0, '#dbe3ee');
      fallbackGrad.addColorStop(0.55, '#9aa4b2');
      fallbackGrad.addColorStop(1, '#475569');
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);

      const moon = texturesRef.current.moon;
      if (moon && moon.naturalWidth > 0) {
        const aspect = moon.naturalWidth / Math.max(1, moon.naturalHeight);
        const baseSpan = moonRadius * 2.08;
        const drawW = aspect >= 1 ? baseSpan * aspect : baseSpan;
        const drawH = aspect >= 1 ? baseSpan : baseSpan / aspect;
        ctx.drawImage(moon, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
      }

      // Terminator-Schatten für räumliche Kugelform
      const terminator = ctx.createLinearGradient(
        cx - moonRadius * 0.82,
        cy + moonRadius * 0.3,
        cx + moonRadius * 0.95,
        cy - moonRadius * 0.78
      );
      terminator.addColorStop(0, 'rgba(8, 12, 24, 0)');
      terminator.addColorStop(0.58, 'rgba(8, 12, 24, 0.24)');
      terminator.addColorStop(1, 'rgba(4, 8, 18, 0.78)');
      ctx.fillStyle = terminator;
      ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);

      // Subtile Randabdunklung
      const limbShadow = ctx.createRadialGradient(
        cx - moonRadius * 0.22,
        cy + moonRadius * 0.26,
        moonRadius * 0.62,
        cx,
        cy,
        moonRadius
      );
      limbShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
      limbShadow.addColorStop(1, 'rgba(4, 8, 18, 0.36)');
      ctx.fillStyle = limbShadow;
      ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);

      // Subtile Blutmond-Färbung der Mondkugel (behält Krater-Textur & ruhigen Kupferton)
      if (b > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const eclipseTint = ctx.createRadialGradient(
          cx - moonRadius * 0.2,
          cy + moonRadius * 0.22,
          moonRadius * 0.1,
          cx,
          cy,
          moonRadius * 1.05
        );
        eclipseTint.addColorStop(0, `rgba(218, 112, 74, ${(0.88 * b).toFixed(3)})`);
        eclipseTint.addColorStop(0.55, `rgba(164, 56, 40, ${(0.92 * b).toFixed(3)})`);
        eclipseTint.addColorStop(1, `rgba(92, 24, 22, ${(0.95 * b).toFixed(3)})`);
        ctx.fillStyle = eclipseTint;
        ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const innerCopper = ctx.createRadialGradient(
          cx - moonRadius * 0.35,
          cy + moonRadius * 0.35,
          moonRadius * 0.06,
          cx,
          cy,
          moonRadius
        );
        innerCopper.addColorStop(0, `rgba(210, 96, 56, ${(0.24 * b).toFixed(3)})`);
        innerCopper.addColorStop(0.65, `rgba(148, 42, 30, ${(0.1 * b).toFixed(3)})`);
        innerCopper.addColorStop(1, 'rgba(60, 12, 12, 0)');
        ctx.fillStyle = innerCopper;
        ctx.fillRect(cx - moonRadius, cy - moonRadius, moonRadius * 2, moonRadius * 2);
        ctx.restore();
      }

      ctx.restore();

      // Subtiles silbernes bzw. kupferrotes Rim-Light entlang der beleuchteten unteren linken Mondkante
      ctx.save();
      ctx.strokeStyle =
        b > 0.01
          ? `rgba(${Math.round(226 + b * 6)}, ${Math.round(232 - b * 92)}, ${Math.round(240 - b * 145)}, 0.44)`
          : 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = isMobile ? 1.4 : 2;
      ctx.shadowColor =
        b > 0.01 ? 'rgba(214, 92, 58, 0.58)' : 'rgba(186, 230, 253, 0.65)';
      ctx.shadowBlur = isMobile ? 6 : 10;
      ctx.beginPath();
      ctx.arc(cx, cy, moonRadius - 0.5, Math.PI * 0.45, Math.PI * 1.18);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const drawSun = (progress: number, t: number, isWinter = false) => {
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

      if (isWinter) {
        // Diffuser, milchiger Winterschimmer hinter den Schneewolken ohne harte Strahlen
        const hazyGrad = ctx.createRadialGradient(cx, cy, sunRadius * 0.1, cx, cy, sunRadius * 2.1);
        hazyGrad.addColorStop(0, 'rgba(235, 242, 250, 0.24)');
        hazyGrad.addColorStop(0.38, 'rgba(220, 232, 245, 0.12)');
        hazyGrad.addColorStop(0.75, 'rgba(180, 200, 222, 0.04)');
        hazyGrad.addColorStop(1, 'rgba(180, 200, 222, 0)');
        ctx.fillStyle = hazyGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, sunRadius * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.restore();
        return;
      }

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

    const getEffectiveDate = (): Date => {
      const base = simulatedDateRef.current ?? new Date();
      const forced = forcedThemeModeRef.current;
      if (forced === 'dark') {
        const check = resolveSkyCycleState(base);
        if (check.suggestedTheme !== 'dark') {
          const d = new Date(base);
          d.setHours(22, 30, 0, 0);
          return d;
        }
      } else if (forced === 'light') {
        const check = resolveSkyCycleState(base);
        if (check.suggestedTheme !== 'light') {
          const d = new Date(base);
          d.setHours(12, 0, 0, 0);
          return d;
        }
      }
      return base;
    };

    let isDisposed = false;
    let isVisible = true;
    let isTabVisible = typeof document === 'undefined' || !document.hidden;

    const shouldAnimate = () =>
      !isDisposed && isVisible && isTabVisible && !motionQuery?.matches;

    const drawScene = (nowTs: number) => {
      if (isDisposed) return;

      const rawDeltaSec = Math.max(0, (nowTs - lastTs) / 1000);
      const deltaSec = Math.min(0.05, rawDeltaSec);
      const dt = Math.min(2.5, Math.max(0.5, (nowTs - lastTs) / 16.667));
      lastTs = nowTs;
      if (!motionQuery?.matches) {
        tick += dt;
      }

      const isRaining = rainActiveRef.current;

      const targetRainBlend = isRaining ? 1 : 0;
      if (motionQuery?.matches) {
        rainBlend = targetRainBlend;
      } else {
        rainBlend += (targetRainBlend - rainBlend) * Math.min(1, 0.045 * dt);
        if (Math.abs(targetRainBlend - rainBlend) < 0.002) {
          rainBlend = targetRainBlend;
        }
      }

      const effectiveDate = getEffectiveDate();
      const nextDateKey = getBerlinDateKey(effectiveDate);
      if (host.dataset.dailySkyDate && host.dataset.dailySkyDate !== nextDateKey) {
        setBerlinDateKey((prev) => (prev === nextDateKey ? prev : nextDateKey));
      }
      const forcedSeason = resolveSeasonBase(seasonSelectionRef.current, effectiveDate);
      const sky = resolveSkyCycleState(effectiveDate, forcedSeason);
      const skyState = getSkyState(effectiveDate);
      const seasonPreset = getDaySkyPreset(effectiveDate, false, forcedSeason);
      const dayPreset = getBlendedDaySkyPreset(effectiveDate, rainBlend, forcedSeason);
      const isOvercastDay = isOvercastSeasonBase(seasonPreset.season);
      const isDarkSky = sky.starAlpha > 0.35 || sky.minutesOfDay >= 1155 || sky.minutesOfDay < 380;
      const isSummerSolstice = summerSolsticeRef.current;
      const isWinterSolstice = winterSolsticeRef.current;
      const stormState = getStormDayState(effectiveDate);
      const effectiveThunder =
        hasThunderPropRef.current !== undefined
          ? hasThunderPropRef.current
          : isRaining && stormState.isStormDay;

      // Aktuelle Blitz-Flash-Stärke (0..1) für kurzes Aufhellen der dunklen Sturm-Decke
      const flashIntensity =
        activeBolt && activeBolt.age < activeBolt.maxAge
          ? Math.max(0, 1 - activeBolt.age / activeBolt.maxAge) * activeBolt.flashStrength
          : 0;

      const weatherMood = resolveWeatherSkyMood({
        isNight: isDarkSky,
        isRaining: rainBlend > 0.05,
        hasThunder: effectiveThunder,
        flashIntensity,
      });

      const targetSkyTop = effectiveThunder
        ? '#0d121a'
        : isDarkSky
          ? '#0b111c'
          : '#101824';
      const targetSkyMid = effectiveThunder
        ? '#161e2b'
        : isDarkSky
          ? '#162030'
          : '#1e2938';
      const targetSkyBottom = effectiveThunder
        ? '#2c3543'
        : isDarkSky
          ? '#1c2636'
          : '#384454';

      const skyTop =
        rainBlend > 0.005
          ? lerpColor(
              sky.skyTopHex,
              targetSkyTop,
              rainBlend * (isDarkSky ? 0.72 : 1)
            )
          : sky.skyTopHex;
      const skyMid =
        rainBlend > 0.005
          ? lerpColor(
              sky.skyMidHex,
              targetSkyMid,
              rainBlend * (isDarkSky ? 0.72 : 1)
            )
          : sky.skyMidHex;
      const skyBottom =
        rainBlend > 0.005
          ? lerpColor(
              sky.skyBottomHex,
              targetSkyBottom,
              rainBlend * (isDarkSky ? 0.72 : 1)
            )
          : sky.skyBottomHex;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSkyAndHorizon(
        isWinterSolstice && isDarkSky ? lerpColor(skyTop, '#020309', 0.35) : skyTop,
        isWinterSolstice && isDarkSky ? lerpColor(skyMid, '#040814', 0.35) : skyMid,
        skyBottom,
        isSummerSolstice && !isDarkSky && rainBlend < 0.35
          ? 'rgba(255, 198, 98, 0.58)'
          : sky.horizonGlowColor,
        Math.min(
          0.9,
          (sky.horizonGlowAlpha + (isSummerSolstice ? 0.22 : 0)) *
            (1 - rainBlend * (effectiveThunder ? 0.92 : 0.78))
        )
      );
      const dayFactor = Math.max(0, Math.min(1, sky.sunProgress));
      const sunVisibility =
        sky.sunProgress * Math.max(0, 1 - rainBlend) * weatherMood.sunGlowMultiplier;
      const milkyWayBoost = isWinterSolstice ? 1.18 : 1;
      // Einheitliche Nacht-Textur & tagesabhängige Overlays (CSS) über gemeinsame Alpha-Variable steuern
      const nightOverlayAlpha = Math.max(
        0,
        Math.min(1, (skyState.milkyWayOpacity / 0.68) * (1 - rainBlend * 0.85) * milkyWayBoost)
      );
      host.style.setProperty('--bw-night-overlay-alpha', nightOverlayAlpha.toFixed(3));
      // Nur sanfter Fallback auf Canvas falls die CSS-Basis noch nicht aktiv wäre (kein Doppel-Rendering)
      if (nightOverlayAlpha <= 0.001) {
        drawMilkyWay(skyState, 0, nowTs);
      }
      drawDayAtmosphere(dayFactor, dayPreset, rainBlend, nowTs);
      // Herbst/Winter: nur diffuser Lichtschein hinter den Wolken (bei Regen/Sturm stark gedämpft)
      if (isOvercastDay && sunVisibility > 0.01) {
        drawSun(sunVisibility * 0.45, tick, true);
      }
      drawParallaxClouds(
        dayFactor,
        seasonPreset,
        rainBlend,
        deltaSec,
        weatherMood.cloudAlphaMultiplier,
        weatherMood.cloudTint
      );
      const solsticeTwilightState =
        isSummerSolstice && rainBlend < 0.75
          ? {
              ...skyState,
              twilightIntensity: Math.max(skyState.twilightIntensity, dayFactor > 0.1 ? 0.28 : 0.12),
            }
          : isWinterSolstice
            ? {
                ...skyState,
                twilightIntensity: Math.min(1, skyState.twilightIntensity * 1.15),
              }
            : skyState;
      drawTwilightOverlay(solsticeTwilightState, rainBlend);
      drawDayUiShield(dayFactor, dayPreset);

      // Wetter-Abdunklung (sattes Schiefergrau / tiefes Anthrazit bei Gewitter, kurz aufgehellt bei Blitz)
      if (weatherMood.darknessOverlayAlpha > 0.01 && rainBlend > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const darkAlpha = weatherMood.darknessOverlayAlpha * Math.min(1, rainBlend);
        ctx.fillStyle = effectiveThunder
          ? `rgba(11, 15, 22, ${darkAlpha.toFixed(3)})`
          : `rgba(18, 24, 34, ${darkAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      const vignetteStrength = Math.max(
        sky.starAlpha * (isWinterSolstice ? 1.1 : 1),
        skyState.twilightIntensity * 0.6
      );
      drawReadabilityVignette(Math.min(1, vignetteStrength));
      drawStars(sky.starAlpha * (1 - rainBlend * 0.88), tick);

      // Sternschnuppen hinter Logo, Buttons & Karten (im AUTO-Modus nur nachts / tiefe Dämmerung; verstärkt bei Perseiden)
      const allowShootingStars = shootingStarsActiveRef.current && !motionQuery?.matches;
      const activeIntensity = shootingStarsIntensityRef.current;
      const maxConcurrentStars =
        activeIntensity === 'peak' ? 6 : activeIntensity === 'elevated' ? 4 : 2;
      const shootingStarVisibility = shootingStarsForceRef.current
        ? 0.92
        : sky.starAlpha * (1 - rainBlend * 0.78);
      if (allowShootingStars && shootingStarVisibility > 0.08) {
        if (!wasShootingStarsEnabled || prevShootingStarIntensity !== activeIntensity) {
          wasShootingStarsEnabled = true;
          prevShootingStarIntensity = activeIntensity;
          nextShootingStarAtTs =
            nowTs + (activeIntensity === 'normal' ? 900 + Math.random() * 1_100 : 250 + Math.random() * 450);
        }
        if (nowTs >= nextShootingStarAtTs && shootingStars.length < maxConcurrentStars) {
          shootingStars.push(createShootingStar(width, height, isMobile, activeIntensity));
          nextShootingStarAtTs = nowTs + rollNextShootingStarDelayMs(activeIntensity);
        }
      } else {
        wasShootingStarsEnabled = false;
        prevShootingStarIntensity = activeIntensity;
        if (!allowShootingStars && shootingStars.length > 0) {
          shootingStars.length = 0;
        }
      }
      for (let sIdx = shootingStars.length - 1; sIdx >= 0; sIdx--) {
        const s = shootingStars[sIdx];
        s.ageSec += deltaSec;
        if (s.ageSec >= s.flightDurationSec + s.afterglowDurationSec) {
          shootingStars.splice(sIdx, 1);
          continue;
        }
        drawShootingStar(ctx, s, shootingStarVisibility);
      }

      const isBloodMoonOn = bloodMoonActiveRef.current;
      const forceBloodMoon = bloodMoonForceRef.current;
      const bloodMoonWeatherDim = forceBloodMoon
        ? 1 - rainBlend * (effectiveThunder ? 0.35 : 0.25)
        : 1 - rainBlend * (effectiveThunder ? 0.78 : 0.62);
      const effectiveMoonProgress = isBloodMoonOn && forceBloodMoon
        ? Math.max(sky.moonProgress, 0.9) * bloodMoonWeatherDim
        : sky.moonProgress * (1 - rainBlend * (effectiveThunder ? 0.78 : 0.58));
      const bloodMoonBlend = isBloodMoonOn
        ? (forceBloodMoon ? 1 : Math.min(1, Math.max(sky.starAlpha, sky.moonProgress))) *
          bloodMoonWeatherDim
        : 0;

      if (bloodMoonBlend > 0.01) {
        drawBloodMoonAtmosphere(effectiveMoonProgress, bloodMoonBlend, tick);
      }
      drawMoon(effectiveMoonProgress, bloodMoonBlend);
      if (!isOvercastDay && sunVisibility > 0.01) {
        drawSun(sunVisibility, tick, false);
      }

      // Automatische Blitze nur bei aktivem Regen + deterministischem Gewittertag (8–22 s Cooldown) oder manuell im Admin
      if (manualLightningQueueRef.current > 0) {
        manualLightningQueueRef.current -= 1;
        activeBolt = createLightningBolt(width, height, isMobile);
        nextAutoLightningAtTs = nowTs + rollNextLightningDelayMs();
      } else if (isRaining && effectiveThunder && !motionQuery?.matches) {
        if (!activeBolt && nowTs >= nextAutoLightningAtTs) {
          activeBolt = createLightningBolt(width, height, isMobile);
          nextAutoLightningAtTs = nowTs + rollNextLightningDelayMs();
        }
      }

      if (activeBolt && activeBolt.age < activeBolt.maxAge) {
        drawLightningBolt(ctx, width, height, activeBolt, isMobile);
        if (activeBolt.age >= activeBolt.maxAge) {
          activeBolt = null;
        }
      }
    };

    const tickLoop = (nowTs: number) => {
      if (isDisposed || !shouldAnimate()) {
        animId = 0;
        return;
      }
      drawScene(nowTs);
      animId = window.requestAnimationFrame(tickLoop);
    };

    const ensureLoop = () => {
      if (isDisposed) return;
      if (shouldAnimate()) {
        if (!animId) {
          lastTs = performance.now();
          animId = window.requestAnimationFrame(tickLoop);
        }
      } else {
        if (animId) {
          window.cancelAnimationFrame(animId);
          animId = 0;
        }
        if (isVisible && isTabVisible) {
          drawScene(performance.now());
        }
      }
    };

    renderOnceRef.current = () => {
      if (isDisposed) return;
      drawScene(performance.now());
    };

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isVisible = entry ? entry.isIntersecting : true;
              ensureLoop();
            },
            { threshold: 0 }
          )
        : null;
    intersectionObserver?.observe(host);

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      ensureLoop();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleMotionChange = () => ensureLoop();
    motionQuery?.addEventListener?.('change', handleMotionChange);

    // Bei prefers-reduced-motion Uhrzeit einmal pro Minute still aktualisieren
    const staticClockTimer = window.setInterval(() => {
      if (!shouldAnimate() && isVisible && isTabVisible) {
        drawScene(performance.now());
      }
    }, 60_000);

    ensureLoop();

    return () => {
      isDisposed = true;
      renderOnceRef.current = null;
      if (animId) window.cancelAnimationFrame(animId);
      window.clearInterval(staticClockTimer);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery?.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  const hostStyle = {
    ['--bw-mw-angle' as string]: `${dailyVariant.milkyWayAngleDeg}deg`,
    ['--bw-mw-ox' as string]: `${dailyVariant.milkyWayOffsetXPercent}%`,
    ['--bw-mw-oy' as string]: `${dailyVariant.milkyWayOffsetYPercent}%`,
    ['--bw-mw-opacity' as string]: String(dailyVariant.milkyWayOpacity),
    ['--bw-galaxy-x' as string]: `${dailyVariant.galaxyCenterXPercent}%`,
    ['--bw-galaxy-y' as string]: `${dailyVariant.galaxyCenterYPercent}%`,
    ['--bw-galaxy-rot' as string]: `${dailyVariant.galaxyRotationOffsetDeg}deg`,
    ['--bw-galaxy-scale' as string]: String(dailyVariant.galaxyScale),
    ['--bw-galaxy-opacity' as string]: String(dailyVariant.galaxyOpacity),
    ['--bw-galaxy-breath-dur' as string]: `${dailyVariant.galaxyBreathDurationSec}s`,
    ['--bw-galaxy-spin-dur' as string]: `${dailyVariant.galaxySpinDurationSec}s`,
  } as React.CSSProperties;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-daily-sky-mode={dailyVariant.mode}
      data-daily-sky-date={dailyVariant.dateKey}
      className="bw-night-sky-host pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
      style={hostStyle}
    >
      <canvas ref={canvasRef} className="bw-night-sky-canvas block h-full w-full" />
      <div
        className="bw-sky-night-base"
        style={{ backgroundImage: `url("${SKY_TEXTURES.night}")` }}
      />
      {dailyVariant.mode === 'milky_way' && (
        <div className="bw-sky-milky-way">
          <div className="bw-sky-milky-way-nebula" />
          <div className="bw-sky-milky-way-stars" />
        </div>
      )}
      {dailyVariant.mode === 'galaxy_swirl' && (
        <div className="bw-sky-galaxy-swirl">
          <div className="bw-sky-galaxy-swirl-rotator" />
          <div className="bw-sky-galaxy-swirl-core" />
        </div>
      )}
    </div>
  );
};
