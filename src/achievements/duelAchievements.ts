/**
 * Grundstock der 1v1-Duell-Achievements (Etappe C).
 * Namen folgen dem vereinbarten Schema: Standardspiel-Name + " (1v1)".
 * Alle IDs beginnen mit "duel_" und kollidieren mit keiner bestehenden ID.
 */
export interface DuelAchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  earnedTogether?: boolean;
}

export const DUEL_ACHIEVEMENTS_DEFINITIONS: readonly DuelAchievementDefinition[] = [
  // Präzision (7)
  {
    id: 'duel_sharpshooter',
    title: 'Scharfschütze (1v1)',
    description: '3x hintereinander unter 5g Abstand im 1v1',
    icon: '🎯',
    rarity: 'uncommon',
  },
  {
    id: 'duel_bullseye_king',
    title: 'Volltreffer-König (1v1)',
    description: '3x Volltreffer (exakt 0g Abstand) in einem 1v1-Duell',
    icon: '👑',
    rarity: 'epic',
  },
  {
    id: 'duel_millimeter',
    title: 'Millimeterarbeit (1v1)',
    description: 'Durchschnittsabstand im 1v1 (inkl. Finale) unter 3,5g',
    icon: '🔬',
    rarity: 'rare',
  },
  {
    id: 'duel_perfect_balance',
    title: 'Die Waage (1v1)',
    description: 'Durchschnittsabstand exakt 0g (jede Runde Volltreffer) im 1v1',
    icon: '⚖️',
    rarity: 'legendary',
  },
  {
    id: 'duel_drop_by_drop',
    title: 'Tropfen für Tropfen (1v1)',
    description: 'Nie mehr als 5g Abstand in einer Runde im 1v1 gehabt',
    icon: '💧',
    rarity: 'rare',
  },
  {
    id: 'duel_blitzstart',
    title: 'Blitzstart (1v1)',
    description: 'Direkt in der ersten Runde des 1v1 exakt das Zielgewicht getroffen (0g Abstand)',
    icon: '⚡',
    rarity: 'epic',
  },
  {
    id: 'duel_double_hit',
    title: 'Doppel-Treffer (1v1)',
    description: 'In zwei aufeinanderfolgenden Runden des 1v1 exakt das Zielgewicht getroffen (0g Abstand)',
    icon: '💫',
    rarity: 'legendary',
  },

  // Ansage (5)
  {
    id: 'duel_prophet',
    title: 'Hellseher (1v1)',
    description: 'Zielgewicht angesagt und selbst einen Volltreffer im 1v1 gelandet',
    icon: '🔮',
    rarity: 'uncommon',
  },
  {
    id: 'duel_strategist',
    title: 'Stratege (1v1)',
    description: 'Zielgewicht angesagt und der Gegner landet einen Volltreffer im 1v1',
    icon: '🧠',
    rarity: 'common',
  },
  {
    id: 'duel_calculator',
    title: 'Kopfrechner (1v1)',
    description: 'Im 1v1-Finale das eigene Gewicht exakt so getroffen wie angesagt (0g Abstand)',
    icon: '🧮',
    rarity: 'common',
  },
  {
    id: 'duel_thirsty',
    title: 'Durstiger (1v1)',
    description: 'In einer Runde des 1v1 mehr als 20g unter dem Zielgewicht gelandet',
    icon: '🫗',
    rarity: 'common',
  },
  {
    id: 'duel_guzzler',
    title: 'Schluckspecht (1v1)',
    description: 'In jeder Runde des 1v1 unter dem Zielgewicht gelandet',
    icon: '🍻',
    rarity: 'common',
  },

  // Zahlen-Spezials (8)
  {
    id: 'duel_triple_seven',
    title: '777 (1v1)',
    description: 'Exakt 77g in einer Runde des 1v1 getroffen',
    icon: '🎰',
    rarity: 'epic',
  },
  {
    id: 'duel_mirror_number',
    title: 'Spiegelzahl (1v1)',
    description: 'Beide Spieler mit gespiegelten Gewichten in einer Runde des 1v1',
    icon: '🪞',
    rarity: 'epic',
    earnedTogether: true,
  },
  {
    id: 'duel_round_number',
    title: 'Runde Sache (1v1)',
    description: 'Exakt 100g, 200g oder 300g in einer Runde des 1v1 getroffen',
    icon: '🔵',
    rarity: 'common',
  },
  {
    id: 'duel_near_death',
    title: 'Nahtoderfahrung (1v1)',
    description: 'In einer Runde des 1v1 exakt 49g neben dem Zielgewicht gelandet',
    icon: '😱',
    rarity: 'rare',
  },
  {
    id: 'duel_six_seven',
    title: 'Six Seven (1v1)',
    description: 'In einer Runde des 1v1 exakt 67g getroffen',
    icon: '6️⃣7️⃣',
    rarity: 'rare',
  },
  {
    id: 'duel_sixty_nine',
    title: '69 (1v1)',
    description: 'In einer Runde des 1v1 exakt 69g getroffen',
    icon: '♋',
    rarity: 'rare',
  },
  {
    id: 'duel_schnapps_hunter',
    title: 'Schnappszahl-Jäger (1v1)',
    description: 'In einem 1v1-Duell 2+ Schnappszahlen getroffen',
    icon: '🎯',
    rarity: 'rare',
  },
  {
    id: 'duel_twins',
    title: 'Zwillinge (1v1)',
    description: 'Beide Spieler mit exakt demselben Gewicht in 3+ Runden des 1v1',
    icon: '👯',
    rarity: 'rare',
    earnedTogether: true,
  },

  // Neue Duell-Achievements (2)
  {
    id: 'duel_comeback_win',
    title: 'Comeback im Finale (1v1)',
    description: 'Vor der letzten Runde im Rückstand gelegen (Ø + Regel-Schnäpse) und das 1v1-Duell gewonnen',
    icon: '💪',
    rarity: 'epic',
  },
  {
    id: 'duel_clean_sweep',
    title: 'Durchmarsch (1v1)',
    description: 'In jeder abgeschlossenen Runde des 1v1-Duells näher am Zielgewicht als der Gegner gelegen',
    icon: '🔥',
    rarity: 'legendary',
  },
];
