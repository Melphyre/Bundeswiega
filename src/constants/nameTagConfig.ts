import React from 'react';
import { isTestRoleUser } from '../utils/roleUtils';
import {
  FRAME_STYLES,
  UnifiedFramePatternId,
  normalizeFrameStyleId,
  resolveUnifiedFramePatternId
} from './frameStylesConfig';

/**
 * =========================================================================
 * ORTHOGONALES NAMENSHINTERGRUND-SYSTEM (Farben & Animationen/Muster entkoppelt)
 * =========================================================================
 * 
 * Jede freigeschaltete Farbe kann mit jedem freigeschalteten Effekt kombiniert werden.
 * Speicherung in Supabase:
 * - profiles.name_bg_color = "color:animation" (z.B. "red:flag", "toxic_green:matrix")
 * - profiles.bg_color = "color"
 * - profiles.bg_animation = "animation"
 */

// ─── 1. REINE UNIFARBEN (bg_color) ───
export type NameBgColorId =
  | 'none'
  | 'red'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'pink'
  | 'turquoise'
  | 'neon_orange'
  | 'royal_blue'
  | 'deep_purple'
  | 'toxic_green'
  | 'gold_solid'
  | 'black'
  | 'white'
  | 'neon_mint'
  // Legacy aliases
  | 'pattern_carbon'
  | 'pattern_cyberpunk'
  | 'pattern_gold_glitter'
  | 'pattern_matrix'
  | 'pattern_tartan'
  | 'cyberpunk_pink_yellow'
  | 'aurora_name_glow'
  | 'galaxy_pattern';

export interface NameBgColorOption {
  id: NameBgColorId;
  label: string;
  bgHex: string;
  textHex: string;
  borderHex: string;
  requiredLevel: number;
  requiredQuestId?: string;
  unlockConditionText?: string;
  cssClasses: string;
  textCssClasses: string;
}

export const NAME_BG_COLORS: NameBgColorOption[] = [
  {
    id: 'none',
    label: 'Kein Hintergrund',
    bgHex: 'transparent',
    textHex: 'inherit',
    borderHex: 'transparent',
    cssClasses: 'bg-transparent',
    textCssClasses: '',
    requiredLevel: 0
  },
  {
    id: 'red',
    label: 'Rot',
    bgHex: '#DC2626',
    textHex: '#FFFFFF',
    borderHex: '#B91C1C',
    cssClasses: 'bg-red-600 text-white shadow-sm border border-red-700/60',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2
  },
  {
    id: 'yellow',
    label: 'Gelb',
    bgHex: '#FACC15',
    textHex: '#0F172A',
    borderHex: '#EAB308',
    cssClasses: 'bg-amber-400 text-slate-950 shadow-sm border border-amber-500/60',
    textCssClasses: 'text-slate-950 font-black',
    requiredLevel: 2
  },
  {
    id: 'green',
    label: 'Grün',
    bgHex: '#16A34A',
    textHex: '#FFFFFF',
    borderHex: '#15803D',
    cssClasses: 'bg-emerald-600 text-white shadow-sm border border-emerald-700/60',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2
  },
  {
    id: 'blue',
    label: 'Blau',
    bgHex: '#2563EB',
    textHex: '#FFFFFF',
    borderHex: '#1D4ED8',
    cssClasses: 'bg-blue-600 text-white shadow-sm border border-blue-700/60',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2
  },
  {
    id: 'pink',
    label: 'Pink',
    bgHex: '#EC4899',
    textHex: '#FFFFFF',
    borderHex: '#DB2777',
    cssClasses: 'bg-pink-500 text-white shadow-sm border border-pink-600',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2,
    requiredQuestId: 'l2_50_achievements',
    unlockConditionText: 'Quest: Sammle 50 Achievements'
  },
  {
    id: 'turquoise',
    label: 'Türkis',
    bgHex: '#0D9488',
    textHex: '#FFFFFF',
    borderHex: '#0F766E',
    cssClasses: 'bg-teal-600 text-white shadow-sm border border-teal-700',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2,
    requiredQuestId: 'l2_5_wins_standard',
    unlockConditionText: 'Quest: Gewinne 5 Standardspiele'
  },
  {
    id: 'neon_orange',
    label: 'Orange',
    bgHex: '#FF5E00',
    textHex: '#FFFFFF',
    borderHex: '#EA580C',
    cssClasses: 'bg-[#FF5E00] text-white shadow-md shadow-[#FF5E00]/40 border border-[#EA580C]',
    textCssClasses: 'text-white font-black',
    requiredLevel: 4,
    requiredQuestId: 'l4_orange_poker_face',
    unlockConditionText: "Quest: Erhalte 5x das Achievement 'Poker Face'"
  },
  {
    id: 'royal_blue',
    label: 'Königsblau',
    bgHex: '#1E3A8A',
    textHex: '#FFFFFF',
    borderHex: '#3B82F6',
    cssClasses: 'bg-[#1E3A8A] text-white shadow-md shadow-blue-900/60 border border-blue-400',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2,
    requiredQuestId: 'l2_royal_blue',
    unlockConditionText: 'Quest: Erreiche 3x einen Durchschnitt < 5 Gramm'
  },
  {
    id: 'deep_purple',
    label: 'Purpur',
    bgHex: '#4C1D95',
    textHex: '#FFFFFF',
    borderHex: '#7C3AED',
    cssClasses: 'bg-[#4C1D95] text-purple-100 shadow-md shadow-purple-950/60 border border-purple-500',
    textCssClasses: 'text-purple-100 font-black',
    requiredLevel: 2,
    requiredQuestId: 'l2_deep_purple',
    unlockConditionText: 'Quest: Nimm an 5 Teamwiegen teil'
  },
  {
    id: 'toxic_green',
    label: 'Giftgrün',
    bgHex: '#76FF03',
    textHex: '#022C22',
    borderHex: '#39FF14',
    cssClasses: 'bg-[#76FF03] text-slate-950 shadow-md shadow-[#76FF03]/40 border border-[#39FF14]',
    textCssClasses: 'text-slate-950 font-black',
    requiredLevel: 2,
    requiredQuestId: 'l2_toxic_green',
    unlockConditionText: 'Quest: Spiele 5 Speedwiegen'
  },
  {
    id: 'gold_solid',
    label: 'Gold-Gelb',
    bgHex: '#D97706',
    textHex: '#FFFFFF',
    borderHex: '#F59E0B',
    cssClasses: 'bg-[#D97706] text-white shadow-md shadow-amber-900/60 border border-amber-300',
    textCssClasses: 'text-white font-black',
    requiredLevel: 2,
    requiredQuestId: 'l2_gold_solid',
    unlockConditionText: 'Quest: Gewinne 3 Turniere'
  },
  {
    id: 'black',
    label: 'Schwarz',
    bgHex: '#0F172A',
    textHex: '#FFFFFF',
    borderHex: '#334155',
    cssClasses: 'bg-slate-950 text-white shadow-sm border border-slate-700',
    textCssClasses: 'text-white font-black',
    requiredLevel: 3,
    unlockConditionText: 'Freischaltung ab Level 3'
  },
  {
    id: 'white',
    label: 'Weiß',
    bgHex: '#FFFFFF',
    textHex: '#0F172A',
    borderHex: '#CBD5E1',
    cssClasses: 'bg-white text-slate-950 shadow-sm border border-slate-300',
    textCssClasses: 'text-slate-950 font-black',
    requiredLevel: 3,
    unlockConditionText: 'Freischaltung ab Level 3'
  },
  {
    id: 'neon_mint',
    label: 'Neon-Mint',
    bgHex: '#00FFA3',
    textHex: '#0F172A',
    borderHex: '#00E08F',
    cssClasses: 'bg-[#00FFA3] text-slate-950 shadow-sm border border-[#00E08F]',
    textCssClasses: 'text-slate-950 font-black',
    requiredLevel: 6,
    unlockConditionText: 'Freischaltung ab Level 6'
  }
];

// Backwards-compatible alias for existing imports
export const NAME_TAG_COLORS = NAME_BG_COLORS;

// ─── 2. ANIMATIONEN & MUSTER (bg_animation) ───
export type NameBgAnimationId =
  | 'none'
  | 'flag'
  | 'carbon'
  | 'cyberpunk'
  | 'glitter'
  | 'matrix'
  | 'tartan'
  | 'fire'
  | 'lightning'
  | 'snow'
  | 'waves'
  | 'sakura-branches'
  | 'pumpkin-spook'
  | 'fir_baubles';

export interface NameBgAnimationOption {
  id: NameBgAnimationId;
  label: string;
  icon: string;
  description: string;
  cssClass: string;
  requiredLevel: number;
  requiredQuestId?: string;
  unlockConditionText?: string;
}

export const NAME_BG_ANIMATIONS: NameBgAnimationOption[] = [
  {
    id: 'none',
    label: 'Keine (Einfarbig)',
    icon: '🚫',
    description: 'Klassischer, reiner Unifarbton ohne Zusatzeffekt',
    cssClass: '',
    requiredLevel: 0
  },
  {
    id: 'flag',
    label: 'Flagge',
    icon: '🚩',
    description: 'Ein leichter, dunkler Schatten-/Waber-Effekt, der wie eine im Wind wehende Flagge über den Hintergrund zieht',
    cssClass: 'name-anim-flag',
    requiredLevel: 3,
    requiredQuestId: 'l3_flag_animation_quest',
    unlockConditionText: 'Quest: Nimm an 5 Teamwiegen teil'
  },
  {
    id: 'carbon',
    label: 'Carbon',
    icon: '🏁',
    description: 'Edles 4px Twill-Weave Kohlefasergewebe mit gleitendem Lichtglanz und dezenter Farbnuance',
    cssClass: 'name-anim-carbon',
    requiredLevel: 3,
    requiredQuestId: 'l3_pattern_carbon',
    unlockConditionText: 'Quest: Absolviere 20 Spiele'
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    icon: '⚡',
    description: 'Farbige Blitze in deiner gewählten Farbe, die auf schwarzem Grund zucken',
    cssClass: 'name-anim-cyberpunk',
    requiredLevel: 3,
    requiredQuestId: 'l3_pattern_cyberpunk',
    unlockConditionText: 'Quest: Erreiche 5x einen Durchschnitt unter 5 Gramm'
  },
  {
    id: 'glitter',
    label: 'Glitzer',
    icon: '✨',
    description: 'Edle, funkelnde Sternchen mit weißem Kern und leuchtender Farbaura auf tiefschwarzem Grund',
    cssClass: 'name-anim-glitter',
    requiredLevel: 3,
    requiredQuestId: 'l3_pattern_gold_glitter',
    unlockConditionText: 'Quest: Nimm an 8 Teamwiegen teil'
  },
  {
    id: 'matrix',
    label: 'Matrix',
    icon: '💻',
    description: 'Animierter digitaler Matrix-Ziffernregen (0 bis 9) mit leuchtendem Neon-Kopf in deiner gewählten Farbe',
    cssClass: 'name-anim-matrix',
    requiredLevel: 3,
    requiredQuestId: 'l3_pattern_matrix',
    unlockConditionText: 'Quest: Spiele 10 Speedwiegen'
  },
  {
    id: 'tartan',
    label: 'Tartan',
    icon: '🧣',
    description: 'Ein kariertes Schottenmuster in deiner gewählten Farbe',
    cssClass: 'name-anim-tartan',
    requiredLevel: 3,
    requiredQuestId: 'l3_pattern_tartan',
    unlockConditionText: 'Quest: Sammle 50 Achievements'
  },
  // Neue Level-4 Animationen
  {
    id: 'fire',
    label: 'Feuer',
    icon: '🔥',
    description: 'Züngelnde Flammen und aufsteigende Glut-Partikel über deinem gewählten Hintergrund',
    cssClass: 'name-anim-fire',
    requiredLevel: 4,
    requiredQuestId: 'l4_fire_animation_quest',
    unlockConditionText: 'Quest: Lande 10 Volltreffer'
  },
  {
    id: 'lightning',
    label: 'Blitze',
    icon: '⚡',
    description: 'Helle Blitze, die von oben nach unten vertikal über das Namensschild zucken',
    cssClass: 'name-anim-lightning',
    requiredLevel: 4,
    requiredQuestId: 'l4_lightning_animation_quest',
    unlockConditionText: 'Quest: Triff 10 mal eine Schnapszahl'
  },
  {
    id: 'snow',
    label: 'Schneeflocken',
    icon: '❄️',
    description: 'Filigrane Schneekristalle (❄, ❅, ❆) mit sanftem Schaukel-Drift und eisigem Leuchten auf tiefschwarzem Grund',
    cssClass: 'name-anim-snow',
    requiredLevel: 4,
    requiredQuestId: 'l4_snow_animation_quest',
    unlockConditionText: 'Quest: Erziele 10 mal das selbe Gewicht wie ein anderer Spieler'
  },
  {
    id: 'waves',
    label: 'Wasser & Wellen',
    icon: '🌊',
    description: 'Lebendige, organische Wassertextur mit sanft fließenden Caustics-Lichtreflexen',
    cssClass: 'name-anim-waves',
    requiredLevel: 4,
    requiredQuestId: 'l4_waves_animation_quest',
    unlockConditionText: 'Quest: Lande 10 mal auf einer vollen Hunderterzahl'
  },
  // Neue Level-5 Canvas-Hintergrundanimationen
  {
    id: 'sakura-branches',
    label: 'Kirschblütenzweige',
    icon: '🌸',
    description: 'Sanft wiegende Kirschblütenzweige links und rechts vor abendlichem Farbverlauf',
    cssClass: 'name-anim-sakura-branches',
    requiredLevel: 5,
    requiredQuestId: 'l5_bg_sakura_branches',
    unlockConditionText: 'Quest: Habe ein Profilbild, einen Hintergrund, einen Namenskärtchenrahmen und einen Profilrahmen eingestellt'
  },
  {
    id: 'pumpkin-spook',
    label: 'Kürbisspukgesicht',
    icon: '🎃',
    description: 'Gruselige Kürbisgesichter in der Nacht mit flackernden Augen und gelegentlichem Blitzlicht',
    cssClass: 'name-anim-pumpkin-spook',
    requiredLevel: 5,
    requiredQuestId: 'l5_bg_pumpkin_spook',
    unlockConditionText: 'Quest: Spiele ein Standardspiel zwischen 0 und 3 Uhr'
  },
  {
    id: 'fir_baubles',
    label: 'Tanne & Weihnachtskugeln',
    icon: '🎄',
    description: 'Dunkle Tannenzweig-Textur mit glänzenden Weihnachtskugeln in deiner gewählten Farbe',
    cssClass: 'name-anim-fir-baubles',
    requiredLevel: 3,
    requiredQuestId: 'season_dec_fir_nametag_3',
    unlockConditionText: 'Saison-Quest (Dezember): Spiele 3 Spiele im Dezember'
  }
];

// ─── 3. HILFSFUNKTIONEN: KOMPLEMENTÄRFARBEN & ALIASE ───

/**
 * Ermittelt die exakte Komplementärfarbe (für den Glitzer-Effekt).
 */
export const getComplementaryColorHex = (hex: string): string => {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 6) {
    const r = 255 - parseInt(clean.slice(0, 2), 16);
    const g = 255 - parseInt(clean.slice(2, 4), 16);
    const b = 255 - parseInt(clean.slice(4, 6), 16);
    // Vermeide zu dunkle Komplementärfarben für Glitzer-Sternchen
    const lum = (0.299 * r + 0.587 * g + 0.114 * b);
    if (lum < 90) {
      return '#FDE047'; // Helles Gold/Gelb als Leucht-Fallback
    }
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  return '#FDE047';
};

// Aliase für Farb-Namen und Legacy-Keys
const COLOR_ALIAS_MAP: Record<string, NameBgColorId> = {
  none: 'none',
  keine: 'none',
  transparent: 'none',
  rot: 'red',
  red: 'red',
  gelb: 'yellow',
  yellow: 'yellow',
  gruen: 'green',
  grün: 'green',
  green: 'green',
  blau: 'blue',
  blue: 'blue',
  schwarz: 'black',
  black: 'black',
  weiss: 'white',
  weiß: 'white',
  white: 'white',
  rosa: 'pink',
  pink: 'pink',
  tuerkis: 'turquoise',
  türkis: 'turquoise',
  turquoise: 'turquoise',
  orange: 'neon_orange',
  neonorange: 'neon_orange',
  neon_orange: 'neon_orange',
  koenigsblau: 'royal_blue',
  königsblau: 'royal_blue',
  royal_blue: 'royal_blue',
  purpur: 'deep_purple',
  violett: 'deep_purple',
  deep_purple: 'deep_purple',
  giftgruen: 'toxic_green',
  giftgrün: 'toxic_green',
  toxic_green: 'toxic_green',
  gold: 'gold_solid',
  gold_gelb: 'gold_solid',
  gold_solid: 'gold_solid',
  neon_mint: 'neon_mint',
  mint: 'neon_mint'
};

const ANIMATION_ALIAS_MAP: Record<string, NameBgAnimationId> = {
  none: 'none',
  keine: 'none',
  einfarbig: 'none',
  flag: 'flag',
  flagge: 'flag',
  waber: 'flag',
  carbon: 'carbon',
  carbon_fiber: 'carbon',
  cyberpunk: 'cyberpunk',
  glitter: 'glitter',
  glitzer: 'glitter',
  matrix: 'matrix',
  tartan: 'tartan',
  karo: 'tartan',
  fire: 'fire',
  feuer: 'fire',
  flamme: 'fire',
  flammen: 'fire',
  lightning: 'lightning',
  blitz: 'lightning',
  blitze: 'lightning',
  snow: 'snow',
  schnee: 'snow',
  schneeflocken: 'snow',
  waves: 'waves',
  welle: 'waves',
  wellen: 'waves',
  wasser: 'waves',
  'sakura-branches': 'sakura-branches',
  kirschbluetenzweige: 'sakura-branches',
  'kirschblütenzweige': 'sakura-branches',
  'pumpkin-spook': 'pumpkin-spook',
  kuerbisspukgesicht: 'pumpkin-spook',
  'kürbisspukgesicht': 'pumpkin-spook',
  fir_baubles: 'fir_baubles',
  'fir-baubles': 'fir_baubles',
  tanne: 'fir_baubles',
  weihnachtskugeln: 'fir_baubles',
  tanne_weihnachtskugeln: 'fir_baubles'
};

// ─── 4. PARSER: DECOUPLING COLOR & ANIMATION ───

export interface ParsedNameBg {
  colorId: NameBgColorId;
  animationId: NameBgAnimationId;
  colorOption: NameBgColorOption;
  animationOption: NameBgAnimationOption;
  label: string;
  compositeKey: string;
  bgHex: string;
  textHex: string;
  borderHex: string;
  compHex: string;
  cssClasses: string;
  textCssClasses: string;
  style: React.CSSProperties;
  id: string; // compatibility with existing consumers
}

/**
 * Zerlegt einen zusammengesetzten Farb- & Effekt-Key ("color:animation" oder Legacy "pattern_matrix" etc.)
 * in seine orthogonalen Bestandteile.
 */
export const parseNameBg = (raw?: string | null): ParsedNameBg => {
  if (!raw || raw === 'none' || raw === 'transparent') {
    const noneColor = NAME_BG_COLORS[0];
    const noneAnim = NAME_BG_ANIMATIONS[0];
    return {
      id: 'none',
      colorId: 'none',
      animationId: 'none',
      colorOption: noneColor,
      animationOption: noneAnim,
      label: 'Kein Hintergrund',
      compositeKey: 'none:none',
      bgHex: 'transparent',
      textHex: 'inherit',
      borderHex: 'transparent',
      compHex: '#FDE047',
      cssClasses: 'bg-transparent',
      textCssClasses: '',
      style: {}
    };
  }

  const clean = raw.trim().toLowerCase();
  let resolvedColorId: NameBgColorId = 'blue';
  let resolvedAnimId: NameBgAnimationId = 'none';

  if (clean.includes(':')) {
    const [cPart, aPart] = clean.split(':');
    resolvedColorId = COLOR_ALIAS_MAP[cPart] || (cPart as NameBgColorId) || 'blue';
    resolvedAnimId = ANIMATION_ALIAS_MAP[aPart] || (aPart as NameBgAnimationId) || 'none';
  } else {
    // Migration von Legacy-Mustern
    if (clean === 'pattern_carbon' || clean === 'carbon') {
      resolvedColorId = 'black';
      resolvedAnimId = 'carbon';
    } else if (clean === 'pattern_cyberpunk' || clean === 'cyberpunk') {
      resolvedColorId = 'neon_orange';
      resolvedAnimId = 'cyberpunk';
    } else if (clean === 'pattern_gold_glitter' || clean === 'glitter' || clean === 'glitzer') {
      resolvedColorId = 'gold_solid';
      resolvedAnimId = 'glitter';
    } else if (clean === 'pattern_matrix' || clean === 'matrix') {
      resolvedColorId = 'toxic_green';
      resolvedAnimId = 'matrix';
    } else if (clean === 'pattern_tartan' || clean === 'tartan') {
      resolvedColorId = 'red';
      resolvedAnimId = 'tartan';
    } else if (clean === 'cyberpunk_pink_yellow') {
      resolvedColorId = 'pink';
      resolvedAnimId = 'cyberpunk';
    } else if (clean === 'aurora_name_glow') {
      resolvedColorId = 'turquoise';
      resolvedAnimId = 'flag';
    } else if (clean === 'galaxy_pattern') {
      resolvedColorId = 'deep_purple';
      resolvedAnimId = 'glitter';
    } else {
      // Reiner Farbname
      resolvedColorId = COLOR_ALIAS_MAP[clean] || (clean as NameBgColorId) || 'blue';
      resolvedAnimId = 'none';
    }
  }

  // Suche Color Option
  const colorMatch = NAME_BG_COLORS.find(c => c.id === resolvedColorId) || NAME_BG_COLORS[1]; // fallback red
  // Suche Animation Option
  const animMatch = NAME_BG_ANIMATIONS.find(a => a.id === resolvedAnimId) || NAME_BG_ANIMATIONS[0];

  const compositeKey = `${colorMatch.id}:${animMatch.id}`;
  const compHex = getComplementaryColorHex(colorMatch.bgHex);

  // Label generieren: z.B. "Rot" oder "Rot (Flagge)"
  const label = animMatch.id === 'none'
    ? colorMatch.label
    : `${colorMatch.label} (${animMatch.label})`;

  // CSS-Klassen und Style zusammenbauen
  let cssClasses = '';
  let style: React.CSSProperties = {};
  let borderHex = colorMatch.borderHex;

  if (colorMatch.id === 'none') {
    cssClasses = 'bg-transparent';
    style = {};
  } else {
    // Basis-Klassen
    const textClass = colorMatch.textHex === '#FFFFFF' ? 'text-white' : 'text-slate-950';

    if (animMatch.id === 'none') {
      // Reine Unifarbe
      cssClasses = `${colorMatch.cssClasses} ${textClass} font-black`;
      style = {
        backgroundColor: colorMatch.bgHex,
        color: colorMatch.textHex,
        borderColor: borderHex
      };
    } else if (animMatch.id === 'cyberpunk') {
      // Cyberpunk: Schwarzer Hintergrund mit farbigen zuckenden Blitzen
      cssClasses = `name-anim-cyberpunk text-white font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#06060a',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'matrix') {
      // Matrix: Schwarzer Grund mit vertikal fallendem digitalem Ziffernregen in der gewählten Farbe
      cssClasses = `name-anim-matrix matrix-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#000000',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 0 4px #000000, 0 0 8px #000000, 0 0 12px #000000, 0 2px 4px rgba(0, 0, 0, 0.95)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'glitter') {
      // Glitzer: Tiefschwarzer Grund (#000000) mit funkelnden Sternchen und Partikeln in der gewählten Farbe
      cssClasses = `name-anim-glitter glitter-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#000000',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 2px 5px rgba(0, 0, 0, 0.95), 0 0 10px var(--selected-color, #ef4444)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'fire') {
      // Feuer: Tiefschwarzer Grund (#000000), leuchtend weißer Hitze-Flammenkern mit Übergang in die gewählte Farbe und aufsteigenden Funken
      cssClasses = `name-anim-fire fire-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#000000',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex,
        ['--nametag-color' as any]: colorMatch.bgHex,
        ['--frame-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'lightning') {
      // Blitze: Tiefschwarzer Grund (#000000), gezackte weiße Blitze mit dynamisch gefärbter Aura & Umgebungs-Flash
      cssClasses = `name-anim-lightning lightning-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#000000',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'waves') {
      // Wasser & Wellen: Organische Wassertextur mit fließenden Caustics Lichtreflexen
      cssClasses = `name-anim-waves water-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#030d1a',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex,
        ['--nametag-color' as any]: colorMatch.bgHex,
        ['--frame-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'carbon') {
      // Carbon: Feines 4px Twill-Weave Kohlefasergewebe mit diagonalem Lackglanz & dezentem Farbakzent
      cssClasses = `name-anim-carbon carbon-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#111111',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 2px 4px rgba(0, 0, 0, 0.95), 0 0 6px var(--selected-color, #22c55e)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'snow') {
      // Schneeflocken: Tiefschwarzer Grund (#000000) mit großen leuchtenden Schneekristallen (❄, ❅, ❆) und starkem Rundum-Glow
      cssClasses = `name-anim-snow snow-effect-container font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#000000',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 0 4px #000000, 0 0 8px #000000, 0 2px 6px rgba(0, 0, 0, 0.95), 0 0 12px var(--selected-color, #38bdf8)',
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'sakura-branches') {
      cssClasses = `name-anim-sakura-branches font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#1e1024',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9)',
        ['--bg-color' as any]: colorMatch.bgHex,
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'pumpkin-spook') {
      cssClasses = `name-anim-pumpkin-spook font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#090612',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9)',
        ['--bg-color' as any]: colorMatch.bgHex,
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    } else if (animMatch.id === 'fir_baubles') {
      cssClasses = `name-anim-fir-baubles font-black shadow-md border`;
      borderHex = colorMatch.bgHex;
      style = {
        backgroundColor: '#091f14',
        color: '#ffffff',
        borderColor: colorMatch.bgHex,
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.9)',
        ['--bg-color' as any]: colorMatch.bgHex,
        ['--selected-color' as any]: colorMatch.bgHex,
        ['--name-accent-color' as any]: colorMatch.bgHex,
        ['--frame-color' as any]: colorMatch.bgHex
      };
    } else {
      // Flagge, Tartan
      cssClasses = `${animMatch.cssClass} ${textClass} font-black shadow-md border`;
      style = {
        backgroundColor: colorMatch.bgHex,
        color: colorMatch.textHex,
        borderColor: borderHex,
        ['--name-accent-color' as any]: colorMatch.bgHex
      };
    }
  }

  const isDarkCanvas = animMatch.id === 'fire' || animMatch.id === 'lightning' || animMatch.id === 'waves' || animMatch.id === 'matrix' || animMatch.id === 'carbon' || animMatch.id === 'glitter' || animMatch.id === 'snow' || animMatch.id === 'sakura-branches' || animMatch.id === 'pumpkin-spook' || animMatch.id === 'fir_baubles';

  return {
    id: compositeKey,
    colorId: colorMatch.id,
    animationId: animMatch.id,
    colorOption: colorMatch,
    animationOption: animMatch,
    label,
    compositeKey,
    bgHex: isDarkCanvas
      ? (animMatch.id === 'waves'
          ? '#030d1a'
          : animMatch.id === 'carbon'
            ? '#111111'
            : animMatch.id === 'sakura-branches'
              ? '#1e1024'
              : animMatch.id === 'pumpkin-spook'
                ? '#090612'
                : animMatch.id === 'fir_baubles'
                  ? '#091f14'
                  : '#000000')
      : colorMatch.bgHex,
    textHex: isDarkCanvas ? '#ffffff' : colorMatch.textHex,
    borderHex,
    compHex,
    cssClasses,
    textCssClasses: isDarkCanvas ? 'text-white font-black' : colorMatch.textCssClasses,
    style
  };
};

/**
 * Rückwärtskompatible Wrapper-Funktion für alle Komponenten
 */
export const getNameTagOption = (colorId?: string | null): any => {
  return parseNameBg(colorId);
};

export const hasActiveNameBg = (colorId?: string | null): boolean => {
  if (!colorId || colorId === 'none' || colorId === 'transparent') return false;
  const parsed = parseNameBg(colorId);
  return parsed.colorId !== 'none' || parsed.animationId !== 'none';
};

// ─── 5. FREISCHALTUNGSPRÜFUNGEN (LEVEL & QUESTS) ───

/**
 * Prüft, ob eine Farbe für den Nutzer freigeschaltet ist.
 */
export const isColorUnlocked = (
  colorId: string,
  userLevel: number,
  unlockedContext?: {
    completedQuestIds?: string[];
    achievementsCount?: number;
    standardWins?: number;
    unlockedColors?: string[];
    pokerFaceCount?: number;
    questProgresses?: any[];
    myAchievementsData?: any[];
    userId?: string;
    isTestUser?: boolean;
    role?: string;
    user_metadata?: any;
    is_guest?: boolean;
    isGuest?: boolean;
  }
): { unlocked: boolean; reason?: string; progress?: number; target?: number; requiredLevel?: number } => {
  const clean = (colorId || '').trim().toLowerCase();
  const aliasResolved = COLOR_ALIAS_MAP[clean] || clean;
  if (!aliasResolved || aliasResolved === 'none') return { unlocked: true };

  if (unlockedContext?.isTestUser === true || isTestRoleUser(unlockedContext)) {
    return { unlocked: true };
  }

  const opt = NAME_BG_COLORS.find(c => c.id === aliasResolved);
  if (!opt) return { unlocked: false, reason: 'Unbekannte Farbe' };

  // Spezielle Freischalt- und Sperrlogik für die Namenshintergrund-Farbe Orange (neon_orange)
  if (opt.id === 'neon_orange') {
    // 1. Level-Voraussetzung: Erst ab Nutzer-Level 4 verfügbar bzw. sichtbar
    if (userLevel < 4) {
      return {
        unlocked: false,
        reason: 'Wird erst ab Level 4 freigeschaltet.',
        progress: 0,
        target: 5,
        requiredLevel: 4
      };
    }

    // 2. Explizit freigeschaltet (z. B. im Profil gespeichert)
    if (
      unlockedContext?.unlockedColors?.includes('neon_orange') ||
      unlockedContext?.unlockedColors?.includes('orange') ||
      unlockedContext?.completedQuestIds?.includes('l4_orange_poker_face')
    ) {
      return { unlocked: true, progress: 5, target: 5, requiredLevel: 4 };
    }

    // 3. Ermittle Poker Face Zähler (0 bis 5) — strikt erst ab Quest-Freischaltung (created_at)
    let pokerCount = 0;
    const hasQpList = Array.isArray(unlockedContext?.questProgresses);
    const qp = hasQpList
      ? unlockedContext!.questProgresses!.find(
          (q: any) => q.quest_id === 'l4_orange_poker_face' || q.quest_id === 'l4_quest_poker_face'
        )
      : undefined;
    if (qp) {
      pokerCount = qp.is_completed
        ? 5
        : Math.max(Number(qp.current_progress || 0), unlockedContext?.pokerFaceCount ?? 0);
    } else if (!hasQpList) {
      pokerCount = unlockedContext?.pokerFaceCount ?? 0;
    }

    pokerCount = Math.min(5, Math.max(0, pokerCount));

    if (pokerCount >= 5) {
      return { unlocked: true, progress: 5, target: 5, requiredLevel: 4 };
    }

    return {
      unlocked: false,
      reason: `Freischaltbar über Quest: Erhalte 5x das Achievement 'Poker Face' (Fortschritt: ${pokerCount}/5).`,
      progress: pokerCount,
      target: 5,
      requiredLevel: 4
    };
  }

  // Explizit in freigeschalteten Farben
  if (unlockedContext?.unlockedColors?.includes(aliasResolved)) {
    return { unlocked: true };
  }

  if (opt.requiredQuestId) {
    if (unlockedContext?.completedQuestIds?.includes(opt.requiredQuestId)) {
      return { unlocked: true };
    }
    // Fallbacks für Achievements & Siege
    if (opt.id === 'pink' && (unlockedContext?.achievementsCount ?? 0) >= 50 && userLevel >= 2) {
      return { unlocked: true };
    }
    if (opt.id === 'turquoise' && (unlockedContext?.standardWins ?? 0) >= 5 && userLevel >= 2) {
      return { unlocked: true };
    }
    return { unlocked: false, reason: opt.unlockConditionText || 'Quest noch nicht abgeschlossen' };
  }

  // Level 3 Farben: Schwarz & Weiß
  if (opt.id === 'black' || opt.id === 'white') {
    if (userLevel >= 3) return { unlocked: true };
    return { unlocked: false, reason: 'Freischaltung ab Level 3' };
  }

  // Höhere Level
  if (opt.requiredLevel > 3) {
    if (userLevel >= opt.requiredLevel) return { unlocked: true };
    return { unlocked: false, reason: opt.unlockConditionText || `Freischaltung ab Level ${opt.requiredLevel}` };
  }

  // Basis-Farben (Rot, Gelb, Grün, Blau) ab Level 2
  if (userLevel >= 2) return { unlocked: true };
  return { unlocked: false, reason: 'Freischaltung ab Level 2' };
};

/**
 * Prüft, ob ein Muster/Effekt für den Nutzer freigeschaltet ist.
 */
export const isAnimationUnlocked = (
  animId: string,
  userLevel: number,
  unlockedContext?: {
    completedQuestIds?: string[];
    questProgresses?: any[];
    achievementsCount?: number;
    standardWins?: number;
    unlockedPatterns?: string[];
    unlockedColors?: string[];
    isTestUser?: boolean;
    role?: string;
    user_metadata?: any;
    is_guest?: boolean;
    isGuest?: boolean;
  }
): { unlocked: boolean; reason?: string } => {
  const clean = (animId || '').trim().toLowerCase();
  const aliasResolved = ANIMATION_ALIAS_MAP[clean] || clean;
  if (!aliasResolved || aliasResolved === 'none') return { unlocked: true };

  if (unlockedContext?.isTestUser === true || isTestRoleUser(unlockedContext)) {
    return { unlocked: true };
  }

  // Explizit freigeschaltet in Kontext (unterstützt auch legacy pattern_ ids)
  if (
    unlockedContext?.unlockedPatterns?.includes(aliasResolved) ||
    unlockedContext?.unlockedColors?.includes(aliasResolved) ||
    unlockedContext?.unlockedColors?.includes(`pattern_${aliasResolved}`)
  ) {
    return { unlocked: true };
  }

  const opt = NAME_BG_ANIMATIONS.find(a => a.id === aliasResolved);
  if (!opt) return { unlocked: false, reason: 'Unbekanntes Muster' };

  if (opt.requiredQuestId) {
    const qpMatch = Array.isArray(unlockedContext?.questProgresses)
      ? unlockedContext!.questProgresses!.find((q: any) => q.quest_id === opt.requiredQuestId)
      : undefined;
    if (
      unlockedContext?.completedQuestIds?.includes(opt.requiredQuestId) ||
      Boolean(qpMatch?.is_completed)
    ) {
      return { unlocked: true };
    }
    // Tartan Fallback (50 Achievements)
    if (opt.id === 'tartan' && (unlockedContext?.achievementsCount ?? 0) >= 50 && userLevel >= 3) {
      return { unlocked: true };
    }
    return { unlocked: false, reason: opt.unlockConditionText || 'Quest noch nicht abgeschlossen' };
  }

  if (userLevel >= opt.requiredLevel) return { unlocked: true };
  return { unlocked: false, reason: opt.unlockConditionText || `Freischaltung ab Level ${opt.requiredLevel}` };
};

export const getUnlockedColors = (
  userLevel: number,
  context?: {
    completedQuestIds?: string[];
    achievementsCount?: number;
    standardWins?: number;
    unlockedColors?: string[];
    isTestUser?: boolean;
    role?: string;
    user_metadata?: any;
    is_guest?: boolean;
    isGuest?: boolean;
  }
): NameBgColorOption[] => {
  return NAME_BG_COLORS.filter(c => isColorUnlocked(c.id, userLevel, context).unlocked);
};

export const getUnlockedAnimations = (
  userLevel: number,
  context?: {
    completedQuestIds?: string[];
    questProgresses?: any[];
    achievementsCount?: number;
    standardWins?: number;
    unlockedPatterns?: string[];
    unlockedColors?: string[];
    isTestUser?: boolean;
    role?: string;
    user_metadata?: any;
    is_guest?: boolean;
    isGuest?: boolean;
  }
): NameBgAnimationOption[] => {
  return NAME_BG_ANIMATIONS.filter(a => isAnimationUnlocked(a.id, userLevel, context).unlocked);
};

// ─── 6. RAHMEN- & GLOW-KONFIGURATION (LEVEL 3 & LEVEL 5+) ───
export type NameBorderPatternId =
  | 'none'
  | 'simple'
  | 'neon-glow'
  | 'hearts'
  | 'flame'
  | 'lightning'
  | 'wave'
  | 'cyber'
  | 'double-border'
  | 'laser'
  | 'laser-pulse'
  | 'snow-frame'
  | 'matrix-frame'
  | 'inferno'
  | 'surf'
  | 'sakura-rain'
  | 'halloween'
  | 'fir_baubles';

export interface NameBorderPatternOption {
  id: NameBorderPatternId;
  name: string;
  label: string;
  icon: string;
  description: string;
  cssClass: string;
  minLevel: number;
  requiredLevel: number;
  requiredQuestId?: string;
  questTitle?: string;
  questMetric?: string;
  target?: number;
}

const NAME_BORDER_QUEST_META: Record<
  UnifiedFramePatternId,
  {
    minLevel: number;
    requiredQuestId?: string;
    questTitle?: string;
    questMetric?: string;
    target?: number;
    description?: string;
  }
> = {
  simple: {
    minLevel: 3,
    description: 'Einfacher Balkenrahmen um dein Namenskärtchen in der gewählten Farbe ohne Animation'
  },
  'neon-glow': {
    minLevel: 3,
    description: 'Sanft pulsierender, leuchtender Box-Shadow und Rahmen in deiner gewählten Farbe'
  },
  cyber: {
    minLevel: 5,
    questTitle: '5x "Kopfrechner"',
    questMetric: 'ach_kopfrechner',
    target: 5,
    description: 'Doppelter Industrie-Neon-Schlauch an der Unterkante mit Wackelkontakt & Flimmer-Effekt'
  },
  wave: {
    minLevel: 5,
    questTitle: '5x "Knapp daneben"',
    questMetric: 'ach_knapp_daneben',
    target: 5,
    description: 'Organisch ausschwappende und zurückweichende Welle in deiner gewählten Rahmen-Farbe'
  },
  'snow-frame': {
    minLevel: 5,
    questTitle: '5x Wiegezwilling',
    questMetric: 'zwilling',
    target: 5,
    description: 'Hängende Eiszapfen & rieselnde Schneeflocken mit frostigem Farb-Glow'
  },
  hearts: {
    minLevel: 5,
    questTitle: '3x Achievement "67"',
    questMetric: 'ach_67',
    target: 3,
    description: 'Rieselnder Herzchen-Regen in deiner gewählten Rahmen-Farbe um das Namensschild'
  },
  flame: {
    minLevel: 5,
    questTitle: 'Speedwiegen: 3x Avg < 5g',
    questMetric: 'speed_avg_sub5',
    target: 3,
    description: 'Lodernde, umlaufende Flamme mit Glut-Schweif, Flackern und Funken in deiner gewählten Rahmen-Farbe'
  },
  lightning: {
    minLevel: 5,
    questTitle: 'Speedwiegen: 3x Zeit < 100s',
    questMetric: 'speed_time_sub100',
    target: 3,
    description: 'Hochenergetischer Lichtbogen & knisternde Blitze entlang der Außenkante'
  },
  laser: {
    minLevel: 5,
    questTitle: '5x "Scharfschütze"',
    questMetric: 'ach_scharfschuetze',
    target: 5,
    description: 'Präziser Laser-Lichtstrahl kreist als Border-Light exakt auf der Außenkante'
  },
  'matrix-frame': {
    minLevel: 5,
    questTitle: '5x Achievement Stratege',
    questMetric: 'stratege',
    target: 5,
    description: 'Rieselnder digitaler Matrix-Zahlencode unterhalb des Namensschildes'
  },
  inferno: {
    minLevel: 6,
    requiredQuestId: 'l6_frame_inferno',
    questTitle: 'An einem einzigen Tag mehr als 25 XP erhalten',
    questMetric: 'daily_xp_gt_25',
    target: 1,
    description: 'Gewaltiges loderndes Flammenmeer mit aufsteigender Glut rund um den Rahmen'
  },
  surf: {
    minLevel: 6,
    requiredQuestId: 'l6_frame_surf',
    questTitle: '3× in Folge Platz 1, 2 oder 3 belegen',
    questMetric: 'consecutive_top3_3',
    target: 3,
    description: 'Heranrollende Meereswelle, die an der Rahmenkante schäumend aufbricht und spritzt'
  },
  'sakura-rain': {
    minLevel: 7,
    requiredQuestId: 'l7_frame_sakura_rain',
    questTitle: 'An 14 Tagen einloggen',
    questMetric: 'unique_login_days',
    target: 14,
    description: 'Sanft herabschwebende, wirbelnde Kirschblütenblätter vor zartrosa Rahmenkontur'
  },
  halloween: {
    minLevel: 7,
    requiredQuestId: 'l7_frame_halloween',
    questTitle: '3 Spiele zwischen 22–03 Uhr oder im Oktober',
    questMetric: 'halloween_games',
    target: 3,
    description: 'Gruselige Fledermäuse und Spinnen am Faden um eine schaurige Rahmenkontur'
  },
  fir_baubles: {
    minLevel: 5,
    requiredQuestId: 'season_dec_fir_frame_5',
    questTitle: '5 Spiele im Dezember',
    questMetric: 'december_games',
    target: 5,
    description: 'Schlanke Tannengirlande mit glänzenden Weihnachtskugeln in den vier Ecken'
  }
};

export const NAME_BORDER_PATTERNS: NameBorderPatternOption[] = [
  {
    id: 'none',
    name: 'Kein Rahmen',
    label: 'Kein Rahmen',
    icon: '🚫',
    description: 'Kein zusätzlicher Rahmen um das Namensschild',
    cssClass: '',
    minLevel: 3,
    requiredLevel: 3
  },
  ...FRAME_STYLES.map((styleMeta) => {
    const qMeta = NAME_BORDER_QUEST_META[styleMeta.id];
    return {
      id: styleMeta.id as NameBorderPatternId,
      name: styleMeta.label,
      label: styleMeta.label,
      icon: styleMeta.icon,
      description: qMeta.description || styleMeta.description,
      cssClass: styleMeta.rectCssClass,
      minLevel: qMeta.minLevel,
      requiredLevel: qMeta.minLevel,
      requiredQuestId: qMeta.requiredQuestId,
      questTitle: qMeta.questTitle,
      questMetric: qMeta.questMetric,
      target: qMeta.target
    };
  })
];

export interface NameBorderColorOption {
  id: string;
  label: string;
  hex: string;
  minLevel: number;
  requiredQuestId?: string;
  questMetric?: 'schnapszahl' | 'hunderter' | 'stratege' | 'zwilling' | 'exactFiveG';
  questTitle?: string;
  questName?: string;
  target?: number;
  aliases: string[];
}

export const NAME_BORDER_COLORS: NameBorderColorOption[] = [
  {
    id: 'none',
    label: 'Keine Farbe (Deaktiviert)',
    hex: 'transparent',
    minLevel: 0,
    aliases: ['none', 'keine', 'transparent', '']
  },
  {
    id: 'red',
    label: 'Rot',
    hex: '#DC2626',
    minLevel: 3,
    aliases: ['red', 'rot', '#dc2626', '#ef4444']
  },
  {
    id: 'yellow',
    label: 'Gelb',
    hex: '#FACC15',
    minLevel: 3,
    aliases: ['yellow', 'gelb', '#facc15', '#eab308']
  },
  {
    id: 'blue',
    label: 'Blau',
    hex: '#2563EB',
    minLevel: 3,
    aliases: ['blue', 'blau', '#2563eb', '#3b82f6']
  },
  {
    id: 'green',
    label: 'Grün',
    hex: '#16A34A',
    minLevel: 3,
    aliases: ['green', 'gruen', 'grün', '#16a34a', '#22c55e']
  },
  {
    id: 'pink',
    label: 'Pink',
    hex: '#EC4899',
    minLevel: 3,
    requiredQuestId: 'l3_border_pink',
    questMetric: 'schnapszahl',
    questTitle: '5x Schnapszahl treffen',
    questName: 'Schnapszahl-Künstler',
    target: 5,
    aliases: ['pink', 'rosa', '#ec4899']
  },
  {
    id: 'teal',
    label: 'Türkis',
    hex: '#0D9488',
    minLevel: 3,
    requiredQuestId: 'l3_border_teal',
    questMetric: 'hunderter',
    questTitle: '5x glatte Hunderterzahl',
    questName: 'Hunderter-Profi',
    target: 5,
    aliases: ['teal', 'turquoise', 'tuerkis', 'türkis', '#0d9488', '#14b8a6']
  },
  {
    id: 'orange',
    label: 'Orange',
    hex: '#FF5E00',
    minLevel: 4,
    requiredQuestId: 'l4_border_orange',
    questMetric: 'stratege',
    questTitle: '5x Achievement "Stratege"',
    questName: 'Taktischer Stratege',
    target: 5,
    aliases: ['orange', 'neon_orange', '#ff5e00', '#f97316']
  },
  {
    id: 'purple',
    label: 'Purpur',
    hex: '#4C1D95',
    minLevel: 4,
    requiredQuestId: 'l4_border_purple',
    questMetric: 'zwilling',
    questTitle: '5x Wiegezwilling werden',
    questName: 'Wiegezwilling',
    target: 5,
    aliases: ['purple', 'deep_purple', 'purpur', 'lila', 'violett', '#4c1d95', '#a855f7']
  },
  {
    id: 'cyan',
    label: 'Neon-Mint',
    hex: '#00FFA3',
    minLevel: 4,
    requiredQuestId: 'l4_border_cyan',
    questMetric: 'exactFiveG',
    questTitle: '5x exakt 5g Abstand (gesamt über Spiele)',
    questName: 'Präzisions-Schuss',
    target: 5,
    aliases: ['cyan', 'mint', 'neon_mint', '#00ffa3', '#06b6d4']
  }
];

export interface ParsedNameBorder {
  patternId: NameBorderPatternId;
  colorId: NameBgColorId;
  patternOption: NameBorderPatternOption;
  colorOption: NameBgColorOption;
  label: string;
  colorHex: string;
  glowClass: string;
  compositeKey: string;
  style: React.CSSProperties;
}

export const SWATCH_BORDER_MAP: Record<string, { label: string; hex: string; id: NameBgColorId }> = {
  none: { label: 'Keine Farbe', hex: 'transparent', id: 'none' },
  keine: { label: 'Keine Farbe', hex: 'transparent', id: 'none' },
  transparent: { label: 'Keine Farbe', hex: 'transparent', id: 'none' },
  red: { label: 'Rot', hex: '#DC2626', id: 'red' },
  rot: { label: 'Rot', hex: '#DC2626', id: 'red' },
  '#dc2626': { label: 'Rot', hex: '#DC2626', id: 'red' },
  '#ef4444': { label: 'Rot', hex: '#DC2626', id: 'red' },
  yellow: { label: 'Gelb', hex: '#FACC15', id: 'yellow' },
  gelb: { label: 'Gelb', hex: '#FACC15', id: 'yellow' },
  '#facc15': { label: 'Gelb', hex: '#FACC15', id: 'yellow' },
  '#eab308': { label: 'Gelb', hex: '#FACC15', id: 'yellow' },
  blue: { label: 'Blau', hex: '#2563EB', id: 'blue' },
  blau: { label: 'Blau', hex: '#2563EB', id: 'blue' },
  '#2563eb': { label: 'Blau', hex: '#2563EB', id: 'blue' },
  '#3b82f6': { label: 'Blau', hex: '#2563EB', id: 'blue' },
  green: { label: 'Grün', hex: '#16A34A', id: 'green' },
  gruen: { label: 'Grün', hex: '#16A34A', id: 'green' },
  grün: { label: 'Grün', hex: '#16A34A', id: 'green' },
  '#16a34a': { label: 'Grün', hex: '#16A34A', id: 'green' },
  '#22c55e': { label: 'Grün', hex: '#16A34A', id: 'green' },
  pink: { label: 'Pink', hex: '#EC4899', id: 'pink' },
  rosa: { label: 'Pink', hex: '#EC4899', id: 'pink' },
  '#ec4899': { label: 'Pink', hex: '#EC4899', id: 'pink' },
  teal: { label: 'Türkis', hex: '#0D9488', id: 'turquoise' },
  turquoise: { label: 'Türkis', hex: '#0D9488', id: 'turquoise' },
  tuerkis: { label: 'Türkis', hex: '#0D9488', id: 'turquoise' },
  türkis: { label: 'Türkis', hex: '#0D9488', id: 'turquoise' },
  '#0d9488': { label: 'Türkis', hex: '#0D9488', id: 'turquoise' },
  '#14b8a6': { label: 'Türkis', hex: '#0D9488', id: 'turquoise' },
  orange: { label: 'Orange', hex: '#FF5E00', id: 'neon_orange' },
  neon_orange: { label: 'Orange', hex: '#FF5E00', id: 'neon_orange' },
  '#ff5e00': { label: 'Orange', hex: '#FF5E00', id: 'neon_orange' },
  '#f97316': { label: 'Orange', hex: '#FF5E00', id: 'neon_orange' },
  purple: { label: 'Purpur', hex: '#4C1D95', id: 'deep_purple' },
  deep_purple: { label: 'Purpur', hex: '#4C1D95', id: 'deep_purple' },
  lila: { label: 'Purpur', hex: '#4C1D95', id: 'deep_purple' },
  purpur: { label: 'Purpur', hex: '#4C1D95', id: 'deep_purple' },
  '#4c1d95': { label: 'Purpur', hex: '#4C1D95', id: 'deep_purple' },
  '#a855f7': { label: 'Purpur', hex: '#4C1D95', id: 'deep_purple' },
  cyan: { label: 'Neon-Mint', hex: '#00FFA3', id: 'neon_mint' },
  neon_mint: { label: 'Neon-Mint', hex: '#00FFA3', id: 'neon_mint' },
  mint: { label: 'Neon-Mint', hex: '#00FFA3', id: 'neon_mint' },
  '#00ffa3': { label: 'Neon-Mint', hex: '#00FFA3', id: 'neon_mint' },
  '#06b6d4': { label: 'Neon-Mint', hex: '#00FFA3', id: 'neon_mint' }
};

const GLOW_ALIAS_MAP: Record<string, NameBgColorId> = {
  none: 'none',
  keine: 'none',
  transparent: 'none',
  blau: 'blue',
  blue: 'blue',
  rot: 'red',
  red: 'red',
  gruen: 'green',
  grün: 'green',
  green: 'green',
  gelb: 'yellow',
  yellow: 'yellow',
  teal: 'turquoise',
  tuerkis: 'turquoise',
  türkis: 'turquoise',
  pink: 'pink',
  orange: 'neon_orange',
  purple: 'deep_purple',
  lila: 'deep_purple',
  cyan: 'neon_mint',
  mint: 'neon_mint'
};

const PATTERN_ALIAS_MAP: Record<string, NameBorderPatternId> = {
  none: 'none',
  kein: 'none',
  keine: 'none',
  simple: 'simple',
  einfach: 'simple',
  'neon-glow': 'neon-glow',
  neonglow: 'neon-glow',
  glow: 'neon-glow',
  hearts: 'hearts',
  herzen: 'hearts',
  herzchen: 'hearts',
  flame: 'flame',
  feuer: 'flame',
  flamme: 'flame',
  lightning: 'lightning',
  blitz: 'lightning',
  blitze: 'lightning',
  wave: 'wave',
  welle: 'wave',
  wellen: 'wave',
  cyber: 'cyber',
  'double-border': 'cyber',
  industrial: 'cyber',
  'industrial-neon': 'cyber',
  'industrie-neon': 'cyber',
  'neon-flicker': 'cyber',
  laser: 'laser',
  'laser-pulse': 'laser',
  snow: 'snow-frame',
  'snow-frame': 'snow-frame',
  schnee: 'snow-frame',
  matrix: 'matrix-frame',
  'matrix-frame': 'matrix-frame',
  inferno: 'inferno',
  hellfire: 'inferno',
  surf: 'surf',
  brandung: 'surf',
  'sakura-rain': 'sakura-rain',
  sakura: 'sakura-rain',
  kirschbluetenregen: 'sakura-rain',
  'kirschblütenregen': 'sakura-rain',
  halloween: 'halloween',
  spook: 'halloween',
  fir_baubles: 'fir_baubles',
  'fir-baubles': 'fir_baubles',
  tanne: 'fir_baubles',
  weihnachtskugeln: 'fir_baubles',
  tanne_weihnachtskugeln: 'fir_baubles'
};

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

export const parseNameBorder = (raw?: string | null): ParsedNameBorder => {
  if (!raw || raw === 'none' || raw === 'transparent' || raw === 'none:none') {
    return {
      patternId: 'none',
      colorId: 'none',
      patternOption: NAME_BORDER_PATTERNS[0],
      colorOption: NAME_BG_COLORS[0],
      label: 'Kein Rahmen',
      colorHex: 'transparent',
      glowClass: '',
      compositeKey: 'none:none',
      style: {}
    };
  }

  const clean = raw.trim().toLowerCase();
  let resolvedPattern: NameBorderPatternId = 'simple';
  let resolvedColorId: NameBgColorId = 'none';
  let explicitHex: string | null = null;
  let explicitLabel: string | null = null;

  if (clean.includes(':')) {
    const [pPart, cPart] = clean.split(':');
    const normalizedId = normalizeFrameStyleId(pPart);
    const mappedPattern = PATTERN_ALIAS_MAP[pPart] || resolveUnifiedFramePatternId(pPart) || normalizedId;
    const patternMatch = NAME_BORDER_PATTERNS.find(p => p.id === mappedPattern);
    resolvedPattern = patternMatch ? patternMatch.id : 'none';
    
    if (cPart === 'none' || cPart === 'transparent' || cPart === 'keine') {
      resolvedColorId = 'none';
      explicitHex = 'transparent';
      explicitLabel = 'Keine Farbe';
    } else if (SWATCH_BORDER_MAP[cPart]) {
      resolvedColorId = SWATCH_BORDER_MAP[cPart].id;
      explicitHex = SWATCH_BORDER_MAP[cPart].hex;
      explicitLabel = SWATCH_BORDER_MAP[cPart].label;
    } else if (cPart.startsWith('#')) {
      explicitHex = cPart;
      resolvedColorId = 'blue';
    } else {
      resolvedColorId = (cPart as NameBgColorId) || 'blue';
    }
  } else {
    // Migration von Legacy Keys wie 'blue', 'red', 'green', 'yellow', 'neon-glow-blue'
    if (clean === 'blue' || clean === 'neon-glow-blue' || clean === 'blau') {
      resolvedPattern = 'neon-glow';
      resolvedColorId = 'blue';
    } else if (clean === 'red' || clean === 'neon-glow-red' || clean === 'rot') {
      resolvedPattern = 'neon-glow';
      resolvedColorId = 'red';
    } else if (clean === 'green' || clean === 'neon-glow-green' || clean === 'gruen' || clean === 'grün') {
      resolvedPattern = 'neon-glow';
      resolvedColorId = 'green';
    } else if (clean === 'yellow' || clean === 'neon-glow-yellow' || clean === 'gelb') {
      resolvedPattern = 'neon-glow';
      resolvedColorId = 'yellow';
    } else if (SWATCH_BORDER_MAP[clean]) {
      resolvedPattern = 'neon-glow';
      resolvedColorId = SWATCH_BORDER_MAP[clean].id;
      explicitHex = SWATCH_BORDER_MAP[clean].hex;
      explicitLabel = SWATCH_BORDER_MAP[clean].label;
    } else {
      const normalizedId = normalizeFrameStyleId(clean);
      const mappedPattern = PATTERN_ALIAS_MAP[clean] || resolveUnifiedFramePatternId(clean) || normalizedId;
      const patternMatch = NAME_BORDER_PATTERNS.find(p => p.id === mappedPattern);
      resolvedPattern = patternMatch ? patternMatch.id : 'none';
      resolvedColorId = 'none';
    }
  }

  const patternOption = NAME_BORDER_PATTERNS.find(p => p.id === resolvedPattern) || NAME_BORDER_PATTERNS[0];
  const colorOption = NAME_BG_COLORS.find(c => c.id === resolvedColorId) || NAME_BG_COLORS[0];

  const isColorNone = patternOption.id === 'none' || resolvedColorId === 'none' || explicitHex === 'transparent';
  const colorHex = isColorNone ? 'transparent' : (explicitHex || colorOption.bgHex);
  const colorRgb = isColorNone ? '' : hexToRgbString(colorHex);
  const glowClass = isColorNone ? '' : patternOption.cssClass;
  const colorLabel = isColorNone ? 'Keine Farbe' : (explicitLabel || colorOption.label);
  const label = isColorNone
    ? (patternOption.id === 'none' ? 'Kein Rahmen' : `${patternOption.label} (Deaktiviert)`)
    : `${patternOption.label} (${colorLabel})`;

  return {
    patternId: patternOption.id,
    colorId: colorOption.id,
    patternOption,
    colorOption,
    label,
    colorHex,
    glowClass,
    compositeKey: `${patternOption.id}:${colorOption.id}`,
    style: isColorNone ? {} : {
      ['--frame-rgb' as any]: colorRgb,
      ['--glow-color' as any]: colorHex,
      ['--glow-color-rgb' as any]: colorRgb,
      ...(patternOption.id === 'neon-glow' ? {} : { borderColor: colorHex })
    }
  };
};

// Backwards-compatible exports
export type NameGlowColorId = NameBgColorId | 'none';

export interface NameGlowOption {
  id: string;
  patternId: NameBorderPatternId;
  colorId: NameBgColorId;
  label: string;
  colorHex: string;
  glowClass: string;
  requiredLevel: number;
  style: React.CSSProperties;
}

export const NAME_GLOW_OPTIONS = NAME_BORDER_PATTERNS.map(p => ({
  id: p.id,
  label: p.label,
  colorHex: '#3B82F6',
  glowClass: p.cssClass,
  requiredLevel: p.requiredLevel
}));

export const getNameGlowOption = (glowId?: string | null): NameGlowOption => {
  const parsed = parseNameBorder(glowId);
  return {
    id: parsed.compositeKey,
    patternId: parsed.patternId,
    colorId: parsed.colorId,
    label: parsed.label,
    colorHex: parsed.colorHex,
    glowClass: parsed.glowClass,
    requiredLevel: 3,
    style: parsed.style
  };
};

export const hasActiveNameGlow = (glowId?: string | null): boolean => {
  if (!glowId || glowId === 'none' || glowId === 'none:none' || glowId === 'transparent') return false;
  const parsed = parseNameBorder(glowId);
  return parsed.colorId !== 'none' && parsed.colorHex !== 'transparent' && Boolean(parsed.glowClass);
};
