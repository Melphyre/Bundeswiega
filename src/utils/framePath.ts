export type FrameShape = 'rect' | 'circle';

export interface FrameSample {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export function sampleFramePoint(
  t: number,
  w: number,
  h: number,
  pad: number,
  radius: number,
  shape: FrameShape
): FrameSample {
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

  // 1. Obere Kante (links -> rechts)
  if (dist <= straightW) {
    return { x: left + r + dist, y: top, nx: 0, ny: -1 };
  }
  dist -= straightW;

  // 2. Ecke oben rechts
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

  // 3. Rechte Kante (oben -> unten)
  if (dist <= straightH) {
    return { x: right, y: top + r + dist, nx: 1, ny: 0 };
  }
  dist -= straightH;

  // 4. Ecke unten rechts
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

  // 5. Untere Kante (rechts -> links)
  if (dist <= straightW) {
    return { x: right - r - dist, y: bottom, nx: 0, ny: 1 };
  }
  dist -= straightW;

  // 6. Ecke unten links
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

  // 7. Linke Kante (unten -> oben)
  if (dist <= straightH) {
    return { x: left, y: bottom - r - dist, nx: -1, ny: 0 };
  }
  dist -= straightH;

  // 8. Ecke oben links
  const a = r > 0 ? Math.PI + dist / r : Math.PI;
  return {
    x: left + r + Math.cos(a) * r,
    y: top + r + Math.sin(a) * r,
    nx: Math.cos(a),
    ny: Math.sin(a),
  };
}
