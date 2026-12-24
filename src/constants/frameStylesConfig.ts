import type { CSSProperties } from 'react';

export type UnifiedFramePatternId =
  | 'simple'
  | 'neon-glow'
  | 'cyber'
  | 'wave'
  | 'snow-frame'
  | 'hearts'
  | 'flame'
  | 'lightning'
  | 'laser'
  | 'matrix-frame'
  | 'inferno'
  | 'surf'
  | 'sakura-rain'
  | 'halloween'
  | 'fir_baubles';

export interface UnifiedFrameStyleMeta {
  id: UnifiedFramePatternId;
  aliases: string[];
  label: string;
  icon: string;
  description: string;
  rectCssClass: string;
  circleCssClass: string;
  unifiedCssClass: string;
  defaultColorHex: string;
}

export const FRAME_STYLES: UnifiedFrameStyleMeta[] = [
  {
    id: 'simple',
    aliases: ['simple', 'einfach'],
    label: 'Einfacher Rahmen',
    icon: '🔲',
    description: 'Klarer Kontur-Rahmen in deiner gewählten Farbe ohne Animation',
    rectCssClass: 'name-frame-simple-border',
    circleCssClass: 'bw-frame-simple',
    unifiedCssClass: 'bw-frame-simple',
    defaultColorHex: '#3B82F6'
  },
  {
    id: 'neon-glow',
    aliases: ['neon-glow', 'neonglow', 'glow', 'neon_purple_glow'],
    label: 'Pulsierender Neon-Glow',
    icon: '✨',
    description: 'Sanft pulsierender, leuchtender Neon-Glow in deiner gewählten Farbe',
    rectCssClass: 'name-frame-neon-glow',
    circleCssClass: 'avatar-frame-neon-glow bw-frame-neon-glow',
    unifiedCssClass: 'bw-frame-neon-glow',
    defaultColorHex: '#38BDF8'
  },
  {
    id: 'cyber',
    aliases: ['cyber', 'double-border', 'industrial', 'industrial-neon', 'industrie-neon', 'neon-flicker'],
    label: 'Industrie-Neonrahmen (Flimmern)',
    icon: '⚡',
    description: 'Doppelter Industrie-Neon-Schlauch mit authentischem Wackelkontakt & Flimmer-Effekt',
    rectCssClass: 'name-frame-double-border',
    circleCssClass: 'avatar-frame-double-border bw-frame-cyber',
    unifiedCssClass: 'bw-frame-cyber',
    defaultColorHex: '#06B6D4'
  },
  {
    id: 'wave',
    aliases: ['wave', 'welle', 'wellen'],
    label: 'Schwapp-Welle',
    icon: '🌊',
    description: 'Organisch ausschwappende und zurückweichende Wasserwelle in deiner gewählten Farbe',
    rectCssClass: 'name-frame-wave',
    circleCssClass: 'bw-frame-wave',
    unifiedCssClass: 'bw-frame-wave',
    defaultColorHex: '#06B6D4'
  },
  {
    id: 'snow-frame',
    aliases: ['snow-frame', 'snow', 'schnee'],
    label: 'Eiszapfen / Schnee',
    icon: '❄️',
    description: 'Hängende Eiszapfen & rieselnde Schneeflocken mit frostigem Farb-Glow',
    rectCssClass: 'name-frame-snow',
    circleCssClass: 'bw-frame-snow',
    unifiedCssClass: 'bw-frame-snow',
    defaultColorHex: '#38BDF8'
  },
  {
    id: 'hearts',
    aliases: ['hearts', 'herzen', 'herzchen'],
    label: 'Herzchen-Regen',
    icon: '💖',
    description: 'Rieselnder Herzchen-Regen in deiner gewählten Rahmen-Farbe',
    rectCssClass: 'name-frame-hearts',
    circleCssClass: 'bw-frame-hearts',
    unifiedCssClass: 'bw-frame-hearts',
    defaultColorHex: '#EC4899'
  },
  {
    id: 'flame',
    aliases: ['flame', 'feuer', 'flamme'],
    label: 'Wandernde Flamme',
    icon: '🔥',
    description: 'Lodernde, umlaufende Flamme mit Glut-Schweif, Flackern und Funken in deiner gewählten Rahmen-Farbe',
    rectCssClass: 'name-frame-flame',
    circleCssClass: 'bw-frame-flame',
    unifiedCssClass: 'bw-frame-flame',
    defaultColorHex: '#F97316'
  },
  {
    id: 'lightning',
    aliases: ['lightning', 'blitz', 'blitze'],
    label: 'Elektrischer Blitz',
    icon: '⚡',
    description: 'Hochenergetischer Lichtbogen & knisternde Blitze entlang der Außenkante',
    rectCssClass: 'name-frame-lightning',
    circleCssClass: 'bw-frame-lightning',
    unifiedCssClass: 'bw-frame-lightning',
    defaultColorHex: '#38BDF8'
  },
  {
    id: 'laser',
    aliases: ['laser', 'laser-pulse'],
    label: 'Laufender Laser-Rahmen',
    icon: '🎯',
    description: 'Präziser Laser-Lichtstrahl kreist exakt auf der Außenkante',
    rectCssClass: 'name-frame-laser-pulse',
    circleCssClass: 'avatar-frame-laser-pulse bw-frame-laser',
    unifiedCssClass: 'bw-frame-laser',
    defaultColorHex: '#3B82F6'
  },
  {
    id: 'matrix-frame',
    aliases: ['matrix-frame', 'matrix'],
    label: 'Matrix-Code-Rahmen',
    icon: '💻',
    description: 'Rieselnder digitaler Matrix-Zahlencode unterhalb des Rahmens (in gewählter Rahmen-Farbe)',
    rectCssClass: 'name-frame-matrix',
    circleCssClass: 'bw-frame-matrix',
    unifiedCssClass: 'bw-frame-matrix',
    defaultColorHex: '#22C55E'
  },
  {
    id: 'inferno',
    aliases: ['inferno', 'hellfire'],
    label: 'Inferno',
    icon: '🔥',
    description: 'Gewaltiges loderndes Flammenmeer mit aufsteigender Glut rund um den Rahmen',
    rectCssClass: 'name-frame-inferno',
    circleCssClass: 'bw-frame-inferno',
    unifiedCssClass: 'bw-frame-inferno',
    defaultColorHex: '#F97316'
  },
  {
    id: 'surf',
    aliases: ['surf', 'brandung'],
    label: 'Brandung',
    icon: '🌊',
    description: 'Heranrollende Meereswelle, die an der Rahmenkante schäumend aufbricht und spritzt',
    rectCssClass: 'name-frame-surf',
    circleCssClass: 'bw-frame-surf',
    unifiedCssClass: 'bw-frame-surf',
    defaultColorHex: '#0EA5E9'
  },
  {
    id: 'sakura-rain',
    aliases: ['sakura-rain', 'sakura', 'kirschbluetenregen', 'kirschblütenregen'],
    label: 'Kirschblütenregen',
    icon: '🌸',
    description: 'Sanft herabschwebende, wirbelnde Kirschblütenblätter vor zartrosa Rahmenkontur',
    rectCssClass: 'name-frame-sakura-rain',
    circleCssClass: 'bw-frame-sakura-rain',
    unifiedCssClass: 'bw-frame-sakura-rain',
    defaultColorHex: '#F472B6'
  },
  {
    id: 'halloween',
    aliases: ['halloween', 'spook'],
    label: 'Halloween',
    icon: '🎃',
    description: 'Gruselige Fledermäuse und Spinnen am Faden um eine schaurige Rahmenkontur',
    rectCssClass: 'name-frame-halloween',
    circleCssClass: 'bw-frame-halloween',
    unifiedCssClass: 'bw-frame-halloween',
    defaultColorHex: '#F97316'
  },
  {
    id: 'fir_baubles',
    aliases: ['fir_baubles', 'fir-baubles', 'tanne', 'weihnachtskugeln', 'tanne_weihnachtskugeln'],
    label: 'Tanne & Weihnachtskugeln',
    icon: '🎄',
    description: 'Festlicher Tannenkranz mit glänzenden Weihnachtskugeln in deiner gewählten Farbe',
    rectCssClass: 'name-frame-fir-baubles',
    circleCssClass: 'bw-frame-fir_baubles',
    unifiedCssClass: 'bw-frame-fir_baubles',
    defaultColorHex: '#DC2626'
  }
];

export const UNIFIED_FRAME_STYLES = FRAME_STYLES;

export const VALID_FRAME_IDS = new Set<string>(FRAME_STYLES.map((s) => s.id));

const UNIFIED_ALIAS_MAP: Record<string, UnifiedFramePatternId> = FRAME_STYLES.reduce(
  (acc, item) => {
    acc[item.id] = item.id;
    item.aliases.forEach((alias) => {
      acc[alias.toLowerCase()] = item.id;
    });
    return acc;
  },
  {} as Record<string, UnifiedFramePatternId>
);

export const resolveUnifiedFramePatternId = (raw?: string | null): UnifiedFramePatternId | null => {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  return UNIFIED_ALIAS_MAP[clean] || null;
};

export function normalizeFrameStyleId(id?: string | null): string {
  if (!id) return 'none';
  const trimmed = id.trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'transparent' || trimmed === 'none:none') {
    return 'none';
  }
  const basePart = trimmed.includes(':') ? trimmed.split(':')[0].trim() : trimmed;
  if (VALID_FRAME_IDS.has(basePart)) {
    return basePart;
  }
  const resolved = resolveUnifiedFramePatternId(basePart);
  return resolved && VALID_FRAME_IDS.has(resolved) ? resolved : 'none';
}

export function sanitizeSerializedFrame(raw?: string | null): string {
  if (!raw) return 'none';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'transparent' || trimmed === 'none:none') {
    return 'none';
  }
  const normalizedPattern = normalizeFrameStyleId(trimmed);
  if (normalizedPattern === 'none') {
    return 'none';
  }
  if (trimmed.includes(':')) {
    const colorPart = trimmed.split(':')[1]?.trim();
    return colorPart ? `${normalizedPattern}:${colorPart}` : normalizedPattern;
  }
  return normalizedPattern;
}

export const getUnifiedFrameStyleMeta = (raw?: string | null): UnifiedFrameStyleMeta | null => {
  const canonical = resolveUnifiedFramePatternId(raw);
  if (!canonical) return null;
  return FRAME_STYLES.find((s) => s.id === canonical) || null;
};

export function toRgbTuple(colorOrKey: string): string {
  const presets: Record<string, string> = {
    blue: '59, 130, 246',
    red: '239, 68, 68',
    yellow: '234, 179, 8',
    green: '34, 197, 94',
    pink: '236, 72, 153',
  };

  if (!colorOrKey || typeof colorOrKey !== 'string') return presets.blue;
  const normalized = colorOrKey.trim().toLowerCase();
  if (presets[normalized]) return presets[normalized];

  const hex = normalized.replace(/^#/, '');
  if (/^[0-9a-f]{3}$/.test(hex)) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return `${r}, ${g}, ${b}`;
  }
  if (/^[0-9a-f]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }

  return presets.blue;
}

export const hexToRgbString = (hex?: string | null, fallback = '59, 130, 246'): string => {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `${r}, ${g}, ${b}`;
    }
  } else if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `${r}, ${g}, ${b}`;
    }
  }
  return fallback;
};

export const buildUnifiedFrameCssVars = (colorHex?: string | null): CSSProperties => {
  const effectiveHex = !colorHex || colorHex === 'transparent' ? '#3B82F6' : colorHex;
  const rgb = toRgbTuple(effectiveHex);
  return {
    ['--frame-rgb' as any]: rgb,
    ['--frame-color' as any]: effectiveHex,
    ['--frame-color-rgb' as any]: rgb,
    ['--glow-color' as any]: effectiveHex,
    ['--glow-color-rgb' as any]: rgb,
    ['--neon-color' as any]: effectiveHex,
    ['--snow-color' as any]: effectiveHex,
  };
};
