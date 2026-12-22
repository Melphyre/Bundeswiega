export interface DrawSnowmanParams {
  x: number;
  groundY: number;
  scale?: number;
  scarfColor?: string;
  isChristmas?: boolean;
  tilt?: number;
}

export function drawSnowman(
  ctx: CanvasRenderingContext2D,
  params: DrawSnowmanParams
) {
  const {
    x,
    groundY,
    scale = 1.25,
    scarfColor = '#1B7F79',
    isChristmas = false,
    tilt = 0,
  } = params;

  ctx.save();
  ctx.translate(x, groundY - 4 * scale);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Stärkerer, bläulicher Kontakt-Schatten auf der Schneedecke
  ctx.save();
  ctx.translate(0, 4);
  ctx.scale(38, 9);
  const shadowGrad = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
  shadowGrad.addColorStop(0, 'rgba(30, 58, 95, 0.36)');
  shadowGrad.addColorStop(0.6, 'rgba(30, 58, 95, 0.18)');
  shadowGrad.addColorStop(1, 'rgba(30, 58, 95, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const drawBall = (cy: number, r: number) => {
    const g = ctx.createRadialGradient(-r * 0.3, cy - r * 0.35, r * 0.12, 0, cy, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.68, '#E4EEF7');
    g.addColorStop(1, '#A8BDD6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Hauchdünne Kontur für Klarheit vor hellem Hintergrund
    ctx.strokeStyle = 'rgba(71, 100, 134, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  // Körper & Kopf
  drawBall(-24, 26);
  drawBall(-60, 19);
  drawBall(-89, 13.5);

  // Ärmchen
  ctx.strokeStyle = '#4A3525';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-17, -64);
  ctx.lineTo(-37, -76);
  ctx.moveTo(17, -64);
  ctx.lineTo(36, -74);
  ctx.stroke();

  // Schal (im Weihnachtsevent festliches Rot oder übergebene Kontrastfarbe)
  const resolvedScarfColor = isChristmas && scarfColor === '#1B7F79' ? '#B91C1C' : scarfColor;
  ctx.fillStyle = resolvedScarfColor;
  ctx.beginPath();
  ctx.roundRect(-16, -79, 32, 8, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(6, -75, 7, 19, 3.5);
  ctx.fill();

  if (isChristmas) {
    // Dezenter Gold-Streifen auf dem Schalende
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fillRect(6, -61, 7, 2.2);
  }

  // Karottennase
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(0, -89);
  ctx.lineTo(15, -86);
  ctx.lineTo(0, -83);
  ctx.closePath();
  ctx.fill();

  // Augen & Knöpfe
  ctx.fillStyle = '#1E293B';
  for (const [bx, by] of [
    [-5, -94],
    [4, -94],
    [0, -64],
    [0, -54],
    [0, -44],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isChristmas) {
    // Zwei zusätzliche kleine Knopf-Punkte auf dem unteren Bauch
    ctx.beginPath();
    ctx.arc(0, -33, 2, 0, Math.PI * 2);
    ctx.arc(0, -22, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Festliche Weihnachtsmütze mit weißem Pelzrand & Bommel
    ctx.save();
    ctx.translate(0, -100);
    ctx.rotate(-0.14);

    // Rote Mütze
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(-4, -22, 16, -12);
    ctx.lineTo(14, 2);
    ctx.closePath();
    ctx.fill();

    // Weißer Pelzrand
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = 'rgba(71, 100, 134, 0.18)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(-15, -1, 30, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    // Bommel
    ctx.beginPath();
    ctx.arc(17, -11, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
