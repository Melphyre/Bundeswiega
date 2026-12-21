export function drawBonfireGroundGlow(
  ctx: CanvasRenderingContext2D,
  params: {
    x: number;
    y: number;
    radiusX: number;
    radiusY: number;
    intensity?: number; // z. B. 1 im Winter, 0.75 im Sommer
    variant?: 'winter' | 'summer';
  }
) {
  const { x, y, radiusX, radiusY, intensity = 1, variant = 'winter' } = params;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, radiusY / Math.max(1, radiusX));

  const grad = ctx.createRadialGradient(0, 0, radiusX * 0.05, 0, 0, radiusX);
  if (variant === 'winter') {
    grad.addColorStop(0, `rgba(255, 174, 78, ${(0.38 * intensity).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(248, 134, 44, ${(0.24 * intensity).toFixed(3)})`);
    grad.addColorStop(0.58, `rgba(232, 102, 30, ${(0.1 * intensity).toFixed(3)})`);
    grad.addColorStop(0.82, `rgba(220, 88, 24, ${(0.03 * intensity).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(220, 88, 24, 0)');
  } else {
    grad.addColorStop(0, `rgba(255, 162, 68, ${(0.34 * intensity).toFixed(3)})`);
    grad.addColorStop(0.32, `rgba(238, 118, 34, ${(0.19 * intensity).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(220, 96, 26, ${(0.07 * intensity).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(220, 96, 26, 0)');
  }

  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radiusX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
