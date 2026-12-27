export type AtmosphericEffectId =
  | 'gold_dust'
  | 'fireflies'
  | 'shooting_stars'
  | 'mist_drift'
  | 'prism_rim'
  | 'corona_halo';

export type AtmosphericEffectTarget = 'nametag' | 'frame' | 'column' | 'tableRow';

export interface AtmosphericEffectTargetSlot {
  target: AtmosphericEffectTarget;
  minLevel: number;
  /** Bewusst niedrige Deckkraft hinter dem Text-Scrim für ruhige Lesbarkeit. */
  opacity: number;
  pointerEvents: 'none';
  layer: 'behind_scrim';
  reducedMotionSafe: true;
  cssClass: string;
}

export interface AtmosphericEffectSlot {
  id: AtmosphericEffectId;
  label: string;
  icon: string;
  description: string;
  /** Platzhalter-Status für zukünftige Aktivierung (Lv. 12–20). */
  status: 'planned';
  targets: Record<AtmosphericEffectTarget, AtmosphericEffectTargetSlot>;
}

function buildTargetSlots(
  id: AtmosphericEffectId,
  levels: Record<AtmosphericEffectTarget, number>,
  opacities: Record<AtmosphericEffectTarget, number>
): Record<AtmosphericEffectTarget, AtmosphericEffectTargetSlot> {
  return {
    nametag: {
      target: 'nametag',
      minLevel: levels.nametag,
      opacity: opacities.nametag,
      pointerEvents: 'none',
      layer: 'behind_scrim',
      reducedMotionSafe: true,
      cssClass: `bw-atmo-nametag-${id}`,
    },
    frame: {
      target: 'frame',
      minLevel: levels.frame,
      opacity: opacities.frame,
      pointerEvents: 'none',
      layer: 'behind_scrim',
      reducedMotionSafe: true,
      cssClass: `bw-atmo-frame-${id}`,
    },
    column: {
      target: 'column',
      minLevel: levels.column,
      opacity: opacities.column,
      pointerEvents: 'none',
      layer: 'behind_scrim',
      reducedMotionSafe: true,
      cssClass: `bw-atmo-column-${id}`,
    },
    tableRow: {
      target: 'tableRow',
      minLevel: levels.tableRow,
      opacity: opacities.tableRow,
      pointerEvents: 'none',
      layer: 'behind_scrim',
      reducedMotionSafe: true,
      cssClass: `bw-atmo-tableRow-${id}`,
    },
  };
}

/**
 * Vorbereitete Platzhalter-Slots für harmonische Licht- & Wettereffekte (Level 12–20),
 * jeweils getrennt konfiguriert für Namens-BG, Rahmen, Spielspalte und Championswieg-Tabelle.
 * Alle Effekte liegen strikt mit `pointer-events: none` hinter dem Text-Scrim bei niedriger Opacity.
 */
export const ATMOSPHERIC_EFFECT_SLOTS: readonly AtmosphericEffectSlot[] = [
  {
    id: 'gold_dust',
    label: 'Goldstaub',
    icon: '✨',
    description: 'Feine, langsam treibende Goldpartikel in geringer Dichte hinter dem Lesbarkeits-Scrim',
    status: 'planned',
    targets: buildTargetSlots(
      'gold_dust',
      { nametag: 12, frame: 13, column: 14, tableRow: 15 },
      { nametag: 0.22, frame: 0.24, column: 0.16, tableRow: 0.14 }
    ),
  },
  {
    id: 'fireflies',
    label: 'Glühwürmchen',
    icon: '🪲',
    description: 'Sanft pulsierende warme Lichtpunkte an den Rändern ohne Unruhe in der Mitte',
    status: 'planned',
    targets: buildTargetSlots(
      'fireflies',
      { nametag: 13, frame: 14, column: 15, tableRow: 16 },
      { nametag: 0.22, frame: 0.24, column: 0.16, tableRow: 0.13 }
    ),
  },
  {
    id: 'mist_drift',
    label: 'Nebelschleier',
    icon: '🌫️',
    description: 'Ruhiger, horizontal ziehender Dunstschleier in gedecktem Silber-Blau',
    status: 'planned',
    targets: buildTargetSlots(
      'mist_drift',
      { nametag: 14, frame: 15, column: 16, tableRow: 17 },
      { nametag: 0.2, frame: 0.18, column: 0.15, tableRow: 0.12 }
    ),
  },
  {
    id: 'prism_rim',
    label: 'Prisma-Kante',
    icon: '🔮',
    description: 'Dezentes, weiches Farbspektrum entlang der Außenkante bei klarer dunkler Mitte',
    status: 'planned',
    targets: buildTargetSlots(
      'prism_rim',
      { nametag: 15, frame: 16, column: 17, tableRow: 18 },
      { nametag: 0.22, frame: 0.26, column: 0.14, tableRow: 0.12 }
    ),
  },
  {
    id: 'shooting_stars',
    label: 'Sternschnuppen',
    icon: '🌠',
    description: 'Seltene, feine Lichtspuren in diagonaler Richtung für ruhige Nacht-Akzente',
    status: 'planned',
    targets: buildTargetSlots(
      'shooting_stars',
      { nametag: 16, frame: 17, column: 18, tableRow: 19 },
      { nametag: 0.22, frame: 0.22, column: 0.15, tableRow: 0.12 }
    ),
  },
  {
    id: 'corona_halo',
    label: 'Korona-Schimmer',
    icon: '☀️',
    description: 'Sehr weicher, atmender Lichthof rund um den Rand ohne Überstrahlung des Inhalts',
    status: 'planned',
    targets: buildTargetSlots(
      'corona_halo',
      { nametag: 17, frame: 18, column: 19, tableRow: 20 },
      { nametag: 0.2, frame: 0.24, column: 0.14, tableRow: 0.11 }
    ),
  },
] as const;

export const ATMOSPHERIC_EFFECT_IDS = new Set<string>(
  ATMOSPHERIC_EFFECT_SLOTS.map((e) => e.id)
);

export function getAtmosphericEffectById(
  id?: string | null
): AtmosphericEffectSlot | undefined {
  if (!id) return undefined;
  const clean = id.trim().toLowerCase().replace(/^#+/, '');
  return ATMOSPHERIC_EFFECT_SLOTS.find((e) => e.id === clean);
}

export function getAtmosphericEffectsForTarget(
  target: AtmosphericEffectTarget
): Array<AtmosphericEffectSlot & { slot: AtmosphericEffectTargetSlot }> {
  return ATMOSPHERIC_EFFECT_SLOTS.map((effect) => ({
    ...effect,
    slot: effect.targets[target],
  })).sort((a, b) => a.slot.minLevel - b.slot.minLevel);
}
