export type FireworkShape = 'classic' | 'heart' | 'smiley' | 'star' | 'ring';

export interface FireworkTarget {
  dx: number; // normiert (-1..1)
  dy: number; // normiert (-1..1)
  colorMix?: number; // 0 = Hauptfarbe, 1 = Akzentfarbe
}

const PALETTES: Array<[string, string]> = [
  ['#ffd166', '#fff3b0'], // Gold / Champagner
  ['#ff4d8d', '#ffcad4'], // Rubin / Magenta / Rosa
  ['#38bdf8', '#e0f2fe'], // Eisblau / Cyan
  ['#34d399', '#d1fae5'], // Smaragd / Mint
  ['#c084fc', '#f3e8ff'], // Violett / Warmweiß-Lavendel
];

export function pickFireworkPalette(seed = Math.random()): [string, string] {
  const idx = Math.floor(Math.max(0, Math.min(0.999999, seed)) * PALETTES.length) % PALETTES.length;
  return PALETTES[idx];
}

export function pickFireworkShape(): FireworkShape {
  const r = Math.random();
  if (r < 0.68) return 'classic';
  if (r < 0.78) return 'heart';
  if (r < 0.87) return 'smiley';
  if (r < 0.94) return 'star';
  return 'ring';
}

export function buildShapeTargets(shape: FireworkShape, count = 64): FireworkTarget[] {
  const targets: FireworkTarget[] = [];

  if (shape === 'heart') {
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      );
      targets.push({ dx: x / 17, dy: y / 17, colorMix: i % 6 === 0 ? 1 : 0 });
    }
    return targets;
  }

  if (shape === 'smiley') {
    const ringCount = Math.floor(count * 0.56);
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      targets.push({ dx: Math.cos(a) * 0.92, dy: Math.sin(a) * 0.92, colorMix: 0 });
    }
    // Augen
    targets.push({ dx: -0.32, dy: -0.26, colorMix: 1 });
    targets.push({ dx: 0.32, dy: -0.26, colorMix: 1 });
    // Mund
    const mouthCount = Math.max(8, count - ringCount - 2);
    for (let i = 0; i < mouthCount; i++) {
      const t = -0.65 + (i / Math.max(1, mouthCount - 1)) * 1.3;
      targets.push({
        dx: Math.sin(t) * 0.52,
        dy: 0.12 + (1 - Math.cos(t)) * 0.55,
        colorMix: 1,
      });
    }
    return targets;
  }

  if (shape === 'star') {
    const points = 5;
    for (let i = 0; i < count; i++) {
      const t = (i / count) * points * 2;
      const seg = Math.floor(t);
      const frac = t - seg;
      const r1 = seg % 2 === 0 ? 1.0 : 0.42;
      const r2 = seg % 2 === 0 ? 0.42 : 1.0;
      const a1 = (seg * Math.PI) / points - Math.PI / 2;
      const a2 = ((seg + 1) * Math.PI) / points - Math.PI / 2;
      const x = Math.cos(a1) * r1 * (1 - frac) + Math.cos(a2) * r2 * frac;
      const y = Math.sin(a1) * r1 * (1 - frac) + Math.sin(a2) * r2 * frac;
      targets.push({ dx: x, dy: y, colorMix: seg % 2 === 0 ? 0 : 1 });
    }
    return targets;
  }

  if (shape === 'ring') {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const inner = i % 5 === 0;
      const r = inner ? 0.35 : 0.95;
      targets.push({ dx: Math.cos(a) * r, dy: Math.sin(a) * r, colorMix: inner ? 1 : 0 });
    }
    return targets;
  }

  // classic (Peony / Willow)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
    const r = 0.35 + Math.random() * 0.65;
    targets.push({ dx: Math.cos(a) * r, dy: Math.sin(a) * r, colorMix: Math.random() > 0.75 ? 1 : 0 });
  }
  return targets;
}
