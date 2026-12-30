import type { OverrideMode, SeasonBaseId } from '../backdrop/seasonLayers';
import type { SeasonSelection, SpecialThemeId } from '../backdrop/seasonAndSolstice';

export type SeasonThemeId =
  | 'none'
  | 'valentines'
  | 'womens_day'
  | 'mens_day'
  | 'star_wars_day'
  | 'snow'
  | 'christmas'
  | 'fireworks'
  | 'carnival'
  | 'sakura'
  | 'spring_equinox'
  | 'summer_day'
  | 'summer_night'
  | 'autumn'
  | 'oktoberfest'
  | 'halloween';

export type SeasonalThemeOverride = SeasonThemeId | 'auto';
export type AuroraOverride = OverrideMode;
export type RainOverride = OverrideMode;
export type SnowGroundOverride = OverrideMode;
export type OceanEdgeOverride = OverrideMode;
export type ChristmasTreesOverride = OverrideMode;
export type BonfireOverride = OverrideMode;
export type ShootingStarsOverride = OverrideMode;
export type AutumnGaleOverride = OverrideMode;
export type BloodMoonOverride = OverrideMode;

export interface ThemeDefinition {
  id: SeasonThemeId;
  label: string;
  icon: string;
  periodLabel: string;
  description: string;
}

export const SEASON_THEMES: Record<SeasonThemeId, ThemeDefinition> = {
  none: {
    id: 'none',
    label: 'Kein Effekt',
    icon: '🚫',
    periodLabel: 'Außerhalb der definierten Zeiträume / Deaktiviert',
    description: 'Ruhiger Hintergrund ohne saisonale Partikel.',
  },
  valentines: {
    id: 'valentines',
    label: 'Valentinstag',
    icon: '♥',
    periodLabel: '14.02.',
    description: 'Langsam rieselnde Herzen (♥) und zarte Rosenblüten (Tagesspecial mit Priorität).',
  },
  womens_day: {
    id: 'womens_day',
    label: 'Weltfrauentag',
    icon: '♀',
    periodLabel: '08.03.',
    description: 'Langsam rieselnde ♀-Symbole in dezentem Rosé, Violett und Gold (Tagesspecial mit Priorität).',
  },
  mens_day: {
    id: 'mens_day',
    label: 'Internationaler Männertag',
    icon: '♂',
    periodLabel: '19.11.',
    description: 'Langsam rieselnde ♂-Symbole in dezentem Blau, Stahl und Gold (Tagesspecial mit Priorität).',
  },
  star_wars_day: {
    id: 'star_wars_day',
    label: 'Star Wars Day',
    icon: '⚔️',
    periodLabel: '04.05.',
    description: 'Galaktischer Hintergrund mit minütlich wechselndem Klick-Effekt: Lichtschwert-Duell oder Laserschüsse ins All (Tagesspecial mit Priorität).',
  },
  snow: {
    id: 'snow',
    label: 'Schneeanimation',
    icon: '❄️',
    periodLabel: '01.12. – 20.12. & 06.01. – 31.01.',
    description: 'Sanft fallende Schneeflocken mit leichter Sinus-Drift, Tiefenebenen und Glanzpunkten.',
  },
  christmas: {
    id: 'christmas',
    label: 'Weihnachten',
    icon: '🎄',
    periodLabel: '21.12. – 28.12.',
    description: 'Weihnachtsmützen, klingelnde Glöckchen, Tannenzweige, Sterne, Kerzen-Funkeln & Goldstaub.',
  },
  fireworks: {
    id: 'fireworks',
    label: 'Feuerwerk',
    icon: '🎆',
    periodLabel: '29.12. – 05.01.',
    description: 'Aufsteigende Leuchtraketen & funkelnde Sternen-Explosionen (auch gezielt per Klick/Tap).',
  },
  carnival: {
    id: 'carnival',
    label: 'Karneval',
    icon: '🎭',
    periodLabel: '01.02. – 28.02.',
    description: 'Bunte Karnevalshüte und wild tanzendes Konfetti mit Rotation und Flip.',
  },
  sakura: {
    id: 'sakura',
    label: 'Kirschblüten',
    icon: '🌸',
    periodLabel: '01.03. – 15.04.',
    description: 'Zarte rosa/weiße Kirschblütenblätter, die im Frühlingswind taumeln und rotieren.',
  },
  spring_equinox: {
    id: 'spring_equinox',
    label: 'Frühlingsanfang',
    icon: '🌱',
    periodLabel: '16.04. – 25.04.',
    description: 'Feine, frische Triebe, junge Blätter und ruhiger Lichtstaub hinter dem UI-Scrim (nach den Kirschblüten).',
  },
  summer_day: {
    id: 'summer_day',
    label: 'Sommer (Tag)',
    icon: '🫧',
    periodLabel: '01.07. – 30.08. (Tag: 07:00 – 19:59 Uhr)',
    description: 'Seifenblasen mit schimmerndem Rand und leichtes Hitzeflimmern.',
  },
  summer_night: {
    id: 'summer_night',
    label: 'Sommer (Nacht)',
    icon: '✨',
    periodLabel: '01.07. – 30.08. (Nacht: 20:00 – 06:59 Uhr)',
    description: 'Langsam schwebende Glühwürmchen, die weich an- und abschwellen.',
  },
  autumn: {
    id: 'autumn',
    label: 'Herbst',
    icon: '🍁',
    periodLabel: '15.09. – 19.10.',
    description: 'Rot-goldene Ahornblätter, die im Wind segeln, sich drehen und leicht schaukeln.',
  },
  oktoberfest: {
    id: 'oktoberfest',
    label: 'Oktoberfest / Wiesn',
    icon: '🥨',
    periodLabel: '19.09. – 05.10.',
    description: 'Dezente Lichterkette, blau-weiße Wimpel, Wiesn-Bodensilhouette sowie ruhige Brezeln, Rauten & Lichtfunken hinter der UI.',
  },
  halloween: {
    id: 'halloween',
    label: 'Halloween',
    icon: '🎃',
    periodLabel: '20.10. – 05.11.',
    description: 'Wabernder Bodennebel, flatternde Fledermäuse und leuchtende Kürbisse.',
  },
};

export const AURORA_CONFIG = {
  id: 'aurora' as const,
  label: 'Polarlichter (Grün/Rot)',
  icon: '🌌',
  periodLabel: '15.11. – 31.01. • nur nachts 20:00–06:00 Uhr (33 % Tages-Chance, additiv)',
  peakPeriodLabel: '01.12. – 20.12. • nur nachts 20:00–06:00 Uhr (66 % Tages-Chance, additiv)',
  description: 'Grün-rote Schleier von oben (ausschließlich 20:00–06:00 Uhr, zusätzlich zu Schnee, Weihnachten oder Feuerwerk).',
  probability: 0.33,
  peakProbability: 0.66,
};

export const RAIN_CONFIG = {
  id: 'rain' as const,
  label: 'Regenanimation',
  icon: '🌧️',
  springSummerPeriod: '20.04. – 05.09. (10 % Tages-Chance, additiv)',
  autumnPeriod: '06.09. – 15.10. (50 % Tages-Chance, additiv)',
  springSummerProb: 0.1,
  autumnProb: 0.5,
};

export const SNOW_GROUND_CONFIG = {
  id: 'snow_ground' as const,
  label: 'Schneedecke (Unten)',
  icon: '🏔️',
  periodLabel: '01.12. – 31.01. (bei Schnee, Weihnachten & Feuerwerk)',
  description: 'Flache, täglich variierende Schneedecke am unteren Bildschirmrand mit optionalen Verwehungen.',
};

export const OCEAN_EDGE_CONFIG = {
  id: 'ocean_edge' as const,
  label: 'Ocean-Rand (Unten)',
  icon: '🌊',
  periodLabel: 'Juni – August (tagsüber, ohne Regen; wird bei Regen gedämpft)',
  description: 'Animierter Meeresrand mit Ocean-Textur und feinem Gischt-Saum am unteren Bildschirmrand.',
};

export const CHRISTMAS_TREES_CONFIG = {
  id: 'christmas_trees' as const,
  label: 'Weihnachtsbäume (Unten)',
  icon: '🌲',
  periodLabel: '21.12. – 28.12. (bei aktivem Weihnachts-Theme)',
  description: 'Mittelgroße, täglich variierende Tannenbäume am unteren Rand mit zarter Schneeauflage und warmen Lichtpunkten.',
};

export const SOLSTICE_BONFIRE_CONFIG = {
  id: 'solstice_bonfire' as const,
  label: 'Sonnenwendfeuer (Nacht)',
  icon: '🔥',
  periodLabel: '20:00–05:59 Uhr bei aktiver Sommer- oder Wintersonnenwende (ohne Regen)',
  description: 'Seitlich gesetztes Sonnenwendfeuer mit Holzstapel, Glutbett, aufsteigenden Funken und warmem Bodenschein.',
};

export type PerseidsIntensity = 'normal' | 'elevated' | 'peak';

export const SHOOTING_STARS_CONFIG = {
  id: 'shooting_stars' as const,
  label: 'Sternschnuppen (Nacht)',
  icon: '🌠',
  periodLabel: 'Ganzjährig • nur nachts / tiefe Dämmerung (verstärkt während Perseiden 09.08.–14.08.)',
  description: 'Dünne, schräge Lichtspuren mit kurzem Nachglühen am Nachthimmel hinter Logo, Buttons und Karten.',
};

export const AUTUMN_GALE_CONFIG = {
  id: 'autumn_gale' as const,
  label: 'Starke Herbstwinde',
  icon: '🌬️',
  periodLabel: '10.10. – 25.10. (koexistiert mit Herbst & Halloween)',
  description: 'Stärkere horizontale Drift, Böen-Pulse und dezente schräge Wind-/Staubfäden für Herbstblätter und Zweige.',
};

export const BLOOD_MOON_CONFIG = {
  id: 'blood_moon' as const,
  label: 'Blutmond (Nacht)',
  icon: '🌕',
  periodLabel: 'Einmal pro Kalendermonat (Vollmond-Nacht, synchron für alle)',
  description: 'Ruhiger, tiefroter bis kupferner Mond-Glow im Hintergrund (bei starker Bewölkung leicht gedimmt).',
};

export interface ResolvedSeasonalState {
  seasonSelection: SeasonSelection;
  seasonBase: SeasonBaseId;
  activeSpecialThemes: Record<SpecialThemeId, boolean>;
  rawActiveSpecialThemes: Record<SpecialThemeId, boolean>;
  activeDailySpecials: SpecialThemeId[];
  activeDailySpecial: SpecialThemeId | null;
  overriddenSeasonalEvents: SpecialThemeId[];
  pausedByDailySpecial: boolean;
  summerSolsticeActive: boolean;
  winterSolsticeActive: boolean;
  perseidsInWindow: boolean;
  perseidsIsPeak: boolean;
  perseidsActive: boolean;
  isNightHourWindow: boolean;
  isShootingStarsNightWindow: boolean;
  shootingStarsActive: boolean;
  naturalShootingStars: boolean;
  shootingStarsIntensity: PerseidsIntensity;
  autumnGaleActive: boolean;
  naturalAutumnGale: boolean;
  inAutumnGaleWindow: boolean;
  bloodMoonDateKey: string;
  bloodMoonDayOfMonth: number;
  isBloodMoonNight: boolean;
  isBloodMoonNightWindow: boolean;
  bloodMoonActive: boolean;
  naturalBloodMoon: boolean;
  oktoberfestActive: boolean;
  starWarsDayActive: boolean;
  bonfireActive: boolean;
  naturalBonfire: boolean;
  isDaytimeWindow: boolean;
  primaryTheme: SeasonThemeId;
  detectedTheme: SeasonThemeId;
  auroraActive: boolean;
  naturalAurora: boolean;
  inAuroraSeason: boolean;
  isAuroraNightWindow: boolean;
  auroraProb: number;
  auroraRollValue: number;
  rainActive: boolean;
  naturalRain: boolean;
  inRainSeason: boolean;
  rainProb: number;
  rainRollValue: number;
  isStormDay: boolean;
  stormRoll: number;
  stormChance: number;
  snowGroundActive: boolean;
  naturalSnowGround: boolean;
  inSnowGroundSeason: boolean;
  oceanEdgeActive: boolean;
  naturalOceanEdge: boolean;
  christmasTreesActive: boolean;
  naturalChristmasTrees: boolean;
  dateKey: string;
  matchedPeriods: string[];
}
