/**
 * 1. Bundeswiega - Levelsystem & Erfahrungspunkte (XP)
 * 
 * Berechnet Level, Schwellenwerte, Fortschritt und spielbezogene XP-Gewinne.
 * Enthält die zentrale Level-Progressionstabelle für Level 1 bis 20.
 */

export interface LevelInfo {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  neededForNextLevel: number;
  progressPercent: number;
  title: string;
  nextReward?: LevelReward;
}

export interface XpBreakdownItem {
  label: string;
  xp: number;
  icon?: string;
}

export interface GameXpResult {
  totalXp: number;
  items: XpBreakdownItem[];
}

export interface GameXpParams {
  avg?: number;
  schnaepse?: number;
  isWinner?: boolean;
  rank?: number; // 1 = 1. Platz, 2 = 2. Platz
  tournamentRank?: number; // 1 = 1. Platz Finaltable, 2 = 2. Platz, 3 = 3. Platz
  isSpeedMode?: boolean;
  isTeamMode?: boolean;
  isTeamWinner?: boolean;
  speedLevels?: number;
  timeSeconds?: number;
  achievementsCount?: number;
  disqualified?: boolean;
}

/**
 * =========================================================================
 * ZENTRALE LEVEL-PROGRESSIONSTABELLE (LEVEL 1 BIS 20)
 * =========================================================================
 * Übersichtliche Schwellenwerte für Level, benötigte XP für die jeweilige Stufe,
 * kumulierte Gesamt-XP und freigeschaltete Belohnungen / Features.
 * Kann für Balancing-Anpassungen direkt hier modifiziert werden.
 */
export interface LevelProgressionEntry {
  level: number;
  xpRequiredForLevel: number; // XP benötigt für diesen Stufenaufstieg
  cumulativeXp: number;       // Kumulierte Gesamt-XP
  rewardTitle: string;        // Titel / Hauptbelohnung
  rewardDescription: string;  // Detaillierte Beschreibung
  rewardType: 'title' | 'feature' | 'badge' | 'cosmetic';
  icon: string;
  badgeText?: string;
}

export const LEVEL_PROGRESSION_TABLE: LevelProgressionEntry[] = [
  {
    level: 1,
    xpRequiredForLevel: 0,
    cumulativeXp: 0,
    rewardTitle: 'Standardtitel "Neuling"',
    rewardDescription: 'Start-Titel der 1. Bundeswiega bei Registrierung (Level 1)',
    rewardType: 'title',
    icon: '🌱',
    badgeText: 'Titel'
  },
  {
    level: 2,
    xpRequiredForLevel: 100,
    cumulativeXp: 100,
    rewardTitle: 'Titel "Basis-Wieger" & Namenshintergrund',
    rewardDescription: 'Titel "Basis-Wieger" + Namenshintergründe (Rot, Blau, Grün, Gelb) + Quests freigeschaltet',
    rewardType: 'feature',
    icon: '🎨',
    badgeText: 'Titel & Feature'
  },
  {
    level: 3,
    xpRequiredForLevel: 200,
    cumulativeXp: 300,
    rewardTitle: 'Titel "geübter Wieger" & Namensschild-Rahmen',
    rewardDescription: 'Titel "geübter Wieger" + Namensschild-Rahmen & Neon-Glow (Grundfarben Rot, Gelb, Grün, Blau) + Farben Schwarz/Weiß',
    rewardType: 'feature',
    icon: '✨',
    badgeText: 'Rahmen & Neon-Glow'
  },
  {
    level: 4,
    xpRequiredForLevel: 300,
    cumulativeXp: 600,
    rewardTitle: 'Titel "App-Meister" & "Wiegemeister" + Quest-Rahmenfarben',
    rewardDescription: 'Titel "App-Meister" & "Wiegemeister" + Gestaffelte Quest-Rahmenfarben (Orange, Lila, Cyan/Mint)',
    rewardType: 'cosmetic',
    icon: '🏆',
    badgeText: '2 Titel & Quests'
  },
  {
    level: 5,
    xpRequiredForLevel: 400,
    cumulativeXp: 1000,
    rewardTitle: 'Titel "Eichen-Eichmeister", Avatar-Rahmen & Spielspalten',
    rewardDescription: 'Titel "Eichen-Eichmeister" + Profilbild-Rahmen-Quests + Individuelle Spielspalten-Farben (Blau, Gelb, Grün, Rot) & erste Spalten-Quests',
    rewardType: 'cosmetic',
    icon: '🪵',
    badgeText: 'Meilenstein 1'
  },
  {
    level: 6,
    xpRequiredForLevel: 500,
    cumulativeXp: 1500,
    rewardTitle: 'Titel "Prozent-Gott", Neon-Mint & Spalten-Farben',
    rewardDescription: 'Titel "Prozent-Gott" + Namenshintergrund "Neon-Mint" + Spielspalten-Farben Türkis & Königsblau + neue Spalten-Quests',
    rewardType: 'cosmetic',
    icon: '🌿',
    badgeText: 'Titel & Farbe'
  },
  {
    level: 7,
    xpRequiredForLevel: 600,
    cumulativeXp: 2100,
    rewardTitle: 'Titel "Präzisions-Junkie" & Tabellen-Hintergründe',
    rewardDescription: 'Titel "Präzisions-Junkie" + Individuelle Ranglisten-Farben (Blau, Gelb, Grün, Rot), Tabellen-Quests & Spalten-Farben Schwarz/Weiß',
    rewardType: 'cosmetic',
    icon: '📊',
    badgeText: 'Titel & Rangliste'
  },
  {
    level: 8,
    xpRequiredForLevel: 700,
    cumulativeXp: 2800,
    rewardTitle: 'Titel "Schwankungsfrei" & neue Farb-/Quest-Stufen',
    rewardDescription: 'Spielertitel "Schwankungsfrei" + Spalten-Farben Purpur/Rosa + Tabellen-Farben Türkis/Königsblau + neue Design-Quests',
    rewardType: 'cosmetic',
    icon: '💜',
    badgeText: 'Titel & Designs'
  },
  {
    level: 9,
    xpRequiredForLevel: 800,
    cumulativeXp: 3600,
    rewardTitle: 'Titel "Auge wie \'n Luchs" & Neon-Farbstufe',
    rewardDescription: 'Titel "Auge wie \'n Luchs" + Spalten-Farben Giftgrün/Neon-Orange + Tabellen-Farben Schwarz/Weiß + Elementar-Tabellen-Quests',
    rewardType: 'cosmetic',
    icon: '👁️',
    badgeText: 'Titel & Designs'
  },
  {
    level: 10,
    xpRequiredForLevel: 900,
    cumulativeXp: 4500,
    rewardTitle: 'Titel "Tares-Experte", Gold-Spalte & Tabellen-Quests',
    rewardDescription: 'Titel "Tares-Experte" + Spalten-Farbe Gold + Tabellen-Farben Purpur/Rosa + finale Tabellen-Quests (Kirschblüte & Kürbis)',
    rewardType: 'cosmetic',
    icon: '🥇',
    badgeText: 'Gold-Meilenstein'
  },
  {
    level: 11,
    xpRequiredForLevel: 1000,
    cumulativeXp: 5500,
    rewardTitle: 'Titel "Gramm-Chirurg" & Cyberpunk Pink/Gelb',
    rewardDescription: 'Titel "Gramm-Chirurg" + Spezial-Design "Cyberpunk Pink/Gelb" (Namenskärtchen & Spielspalte) + Spalte Neon-Mint + Tabelle Giftgrün/Neon-Orange',
    rewardType: 'cosmetic',
    icon: '🧬',
    badgeText: 'Spezial-Design'
  },
  {
    level: 12,
    xpRequiredForLevel: 1100,
    cumulativeXp: 6600,
    rewardTitle: 'Titel "Blind-Wieger" & Cyberpunk-Tabelle',
    rewardDescription: 'Titel "Blind-Wieger" + Spezial-Design "Cyberpunk Pink/Gelb" für Ranglisten-Zeilen + Tabellen-Farbe Gold',
    rewardType: 'cosmetic',
    icon: '⚡',
    badgeText: 'Titel & Tabelle'
  },
  {
    level: 13,
    xpRequiredForLevel: 1200,
    cumulativeXp: 7800,
    rewardTitle: 'Titel "Schwergewicht" & Tabelle Neon-Mint',
    rewardDescription: 'Spielertitel "Schwergewicht" + Tabellen-Farbe "Neon-Mint"',
    rewardType: 'cosmetic',
    icon: '🔥',
    badgeText: 'Titel & Tabelle'
  },
  {
    level: 14,
    xpRequiredForLevel: 1300,
    cumulativeXp: 9100,
    rewardTitle: 'Titel "Meister der Toleranz"',
    rewardDescription: 'Neuer Spielertitel "Meister der Toleranz" (Stufe 14)',
    rewardType: 'title',
    icon: '🛡️',
    badgeText: 'Titel'
  },
  {
    level: 15,
    xpRequiredForLevel: 1400,
    cumulativeXp: 10500,
    rewardTitle: 'Titel "Bundeswiega-Legende" & Aurora Komplett-Set',
    rewardDescription: 'Titel "Bundeswiega-Legende" + Aurora Polarlichter (Namenskärtchen, Spielspalte & Ranglisten-Zeile)',
    rewardType: 'cosmetic',
    icon: '🌌',
    badgeText: 'Aurora Komplett-Set'
  },
  {
    level: 16,
    xpRequiredForLevel: 1500,
    cumulativeXp: 12000,
    rewardTitle: 'Titel "Nicht von dieser Welt" & Galaxie-Design',
    rewardDescription: 'Titel "Nicht von dieser Welt" + Spezial-Design "Galaxie & Sterne" (Namenskärtchen & Spielspalte)',
    rewardType: 'cosmetic',
    icon: '🪐',
    badgeText: 'Spezial-Design'
  },
  {
    level: 17,
    xpRequiredForLevel: 1600,
    cumulativeXp: 13600,
    rewardTitle: 'Titel "Null-Komma-Null" & Galaxie-Tabelle',
    rewardDescription: 'Titel "Null-Komma-Null" + Spezial-Design "Galaxie & Sterne" für Ranglisten-Zeilen',
    rewardType: 'cosmetic',
    icon: '💚',
    badgeText: 'Titel & Tabelle'
  },
  {
    level: 18,
    xpRequiredForLevel: 1700,
    cumulativeXp: 15300,
    rewardTitle: 'Titel "Unanfechtbar"',
    rewardDescription: 'Neuer Spielertitel "Unanfechtbar" (Stufe 18)',
    rewardType: 'title',
    icon: '👑',
    badgeText: 'Titel'
  },
  {
    level: 19,
    xpRequiredForLevel: 1800,
    cumulativeXp: 17100,
    rewardTitle: 'Titel "Eichamt-Schreck"',
    rewardDescription: 'Neuer Spielertitel "Eichamt-Schreck" (Stufe 19)',
    rewardType: 'title',
    icon: '🌊',
    badgeText: 'Titel'
  },
  {
    level: 20,
    xpRequiredForLevel: 1900,
    cumulativeXp: 19000,
    rewardTitle: 'Titel "Gott der Gravitation"',
    rewardDescription: 'Max-Level Status mit Titel "Gott der Gravitation"',
    rewardType: 'title',
    icon: '💎',
    badgeText: 'Max-Level Gott-Status'
  }
];

/**
 * Berechnet die kumulierten Gesamt-XP, die benötigt werden, um ein bestimmtes Level zu erreichen.
 */
export const xpForLevel = (level: number): number => {
  if (level <= 1) return 0;
  const entry = LEVEL_PROGRESSION_TABLE.find(e => e.level === level);
  if (entry) return entry.cumulativeXp;
  return Math.floor(50 * (level - 1) * level);
};

/**
 * Belohnungen / Meilensteine pro Level
 */
export interface LevelReward {
  level: number;
  title: string;
  unlockedTitle?: string;
  unlockedTitles?: string[];
  badge?: string;
  description: string;
  icon: string;
  avatarFrame?: string;
  avatarFrameLabel?: string;
  ingameColumnTheme?: string;
  ingameColumnThemeLabel?: string;
  leaderboardRowTheme?: string;
  leaderboardRowThemeLabel?: string;
  nameBgColor?: string;
  nameBgColorLabel?: string;
}

export const LEVEL_REWARDS: LevelReward[] = LEVEL_PROGRESSION_TABLE.map(entry => {
  let unlockedTitle: string | undefined;
  let unlockedTitles: string[] | undefined;
  let avatarFrame: string | undefined;
  let avatarFrameLabel: string | undefined;
  let ingameColumnTheme: string | undefined;
  let ingameColumnThemeLabel: string | undefined;
  let leaderboardRowTheme: string | undefined;
  let leaderboardRowThemeLabel: string | undefined;
  let nameBgColor: string | undefined;
  let nameBgColorLabel: string | undefined;

  switch (entry.level) {
    case 1:
      unlockedTitle = 'Neuling';
      unlockedTitles = ['Neuling'];
      break;
    case 2:
      unlockedTitle = 'Basis-Wieger';
      unlockedTitles = ['Basis-Wieger'];
      break;
    case 3:
      unlockedTitle = 'geübter Wieger';
      unlockedTitles = ['geübter Wieger'];
      break;
    case 4:
      unlockedTitle = 'App-Meister & Wiegemeister';
      unlockedTitles = ['App-Meister', 'Wiegemeister'];
      break;
    case 5:
      unlockedTitle = 'Eichen-Eichmeister';
      unlockedTitles = ['Eichen-Eichmeister'];
      ingameColumnTheme = 'blue:none';
      ingameColumnThemeLabel = 'Spielspalten-Farben (Grundfarben)';
      break;
    case 6:
      unlockedTitle = 'Prozent-Gott';
      unlockedTitles = ['Prozent-Gott'];
      nameBgColor = 'neon_mint';
      nameBgColorLabel = 'Neon-Mint';
      break;
    case 7:
      unlockedTitle = 'Präzisions-Junkie';
      unlockedTitles = ['Präzisions-Junkie'];
      leaderboardRowTheme = 'blue:none';
      leaderboardRowThemeLabel = 'Ranglisten-Farben (Grundfarben)';
      break;
    case 8:
      unlockedTitle = 'Schwankungsfrei';
      unlockedTitles = ['Schwankungsfrei'];
      break;
    case 9:
      unlockedTitle = "Auge wie 'n Luchs";
      unlockedTitles = ["Auge wie 'n Luchs"];
      break;
    case 10:
      unlockedTitle = 'Tares-Experte';
      unlockedTitles = ['Tares-Experte'];
      ingameColumnTheme = 'gold_solid:none';
      ingameColumnThemeLabel = 'Goldene Spielspalte';
      break;
    case 11:
      unlockedTitle = 'Gramm-Chirurg';
      unlockedTitles = ['Gramm-Chirurg'];
      nameBgColor = 'cyberpunk_pink_yellow';
      nameBgColorLabel = 'Cyberpunk Pink/Gelb';
      ingameColumnTheme = 'cyberpunk_pink_yellow';
      ingameColumnThemeLabel = 'Cyberpunk Pink/Gelb (Spalte)';
      break;
    case 12:
      unlockedTitle = 'Blind-Wieger';
      unlockedTitles = ['Blind-Wieger'];
      leaderboardRowTheme = 'cyberpunk_pink_yellow';
      leaderboardRowThemeLabel = 'Cyberpunk Pink/Gelb (Tabelle)';
      break;
    case 13:
      unlockedTitle = 'Schwergewicht';
      unlockedTitles = ['Schwergewicht'];
      leaderboardRowTheme = 'neon_mint:none';
      leaderboardRowThemeLabel = 'Neon-Mint (Tabelle)';
      break;
    case 14:
      unlockedTitle = 'Meister der Toleranz';
      unlockedTitles = ['Meister der Toleranz'];
      break;
    case 15:
      unlockedTitle = 'Bundeswiega-Legende';
      unlockedTitles = ['Bundeswiega-Legende'];
      nameBgColor = 'aurora_name_glow';
      nameBgColorLabel = 'Aurora Polarlichter';
      ingameColumnTheme = 'gold_column';
      ingameColumnThemeLabel = 'Aurora / Goldene Spielspalte';
      leaderboardRowTheme = 'gold_glow';
      leaderboardRowThemeLabel = 'Aurora / Gold-Glow';
      break;
    case 16:
      unlockedTitle = 'Nicht von dieser Welt';
      unlockedTitles = ['Nicht von dieser Welt'];
      nameBgColor = 'galaxy_pattern';
      nameBgColorLabel = 'Galaxie & Sterne';
      ingameColumnTheme = 'galaxy_pattern';
      ingameColumnThemeLabel = 'Galaxie & Sterne (Spalte)';
      break;
    case 17:
      unlockedTitle = 'Null-Komma-Null';
      unlockedTitles = ['Null-Komma-Null'];
      leaderboardRowTheme = 'galaxy_pattern';
      leaderboardRowThemeLabel = 'Galaxie & Sterne (Tabelle)';
      break;
    case 18:
      unlockedTitle = 'Unanfechtbar';
      unlockedTitles = ['Unanfechtbar'];
      break;
    case 19:
      unlockedTitle = 'Eichamt-Schreck';
      unlockedTitles = ['Eichamt-Schreck'];
      break;
    case 20:
      unlockedTitle = 'Gott der Gravitation';
      unlockedTitles = ['Gott der Gravitation'];
      break;
  }

  return {
    level: entry.level,
    title: entry.rewardTitle,
    unlockedTitle,
    unlockedTitles,
    badge: entry.badgeText,
    description: entry.rewardDescription,
    icon: entry.icon,
    avatarFrame,
    avatarFrameLabel,
    ingameColumnTheme,
    ingameColumnThemeLabel,
    leaderboardRowTheme,
    leaderboardRowThemeLabel,
    nameBgColor,
    nameBgColorLabel
  };
});

export const getRewardForLevel = (level: number): LevelReward | undefined => {
  return LEVEL_REWARDS.find(r => r.level === level);
};

/**
 * Berechnet das aktuelle Level und den Fortschritt anhand der Gesamt-XP.
 */
export const calculateLevelFromXp = (totalXp: number = 0): LevelInfo => {
  const safeXp = Math.max(0, Math.floor(totalXp));
  
  let level = 1;
  for (let i = LEVEL_PROGRESSION_TABLE.length - 1; i >= 0; i--) {
    if (safeXp >= LEVEL_PROGRESSION_TABLE[i].cumulativeXp) {
      level = LEVEL_PROGRESSION_TABLE[i].level;
      break;
    }
  }

  level = Math.max(1, Math.min(20, level));

  let currentLevelXp: number;
  let neededForNextLevel: number;
  let progressPercent: number;

  if (level >= 20) {
    const maxLevelSpan = Math.max(1, xpForLevel(20) - xpForLevel(19));
    currentLevelXp = maxLevelSpan;
    neededForNextLevel = maxLevelSpan;
    progressPercent = 100;
  } else {
    const currentLevelStartXp = xpForLevel(level);
    const nextLevelStartXp = xpForLevel(level + 1);
    neededForNextLevel = Math.max(1, nextLevelStartXp - currentLevelStartXp);
    currentLevelXp = safeXp - currentLevelStartXp;
    progressPercent = Math.min(100, Math.max(0, Math.round((currentLevelXp / neededForNextLevel) * 100)));
  }

  const nextReward = level >= 20 ? undefined : LEVEL_REWARDS.find(r => r.level > level);

  return {
    level,
    totalXp: safeXp,
    currentLevelXp,
    neededForNextLevel,
    progressPercent,
    title: getTitleForLevel(level),
    nextReward
  };
};

export const getLevelFromXP = (xp: number): number => {
  return calculateLevelFromXp(xp).level;
};

export const getTitleForLevel = (level: number): string => {
  if (level >= 20) return 'Gott der Gravitation';
  if (level >= 19) return 'Eichamt-Schreck';
  if (level >= 18) return 'Unanfechtbar';
  if (level >= 17) return 'Null-Komma-Null';
  if (level >= 16) return 'Nicht von dieser Welt';
  if (level >= 15) return 'Bundeswiega-Legende';
  if (level >= 14) return 'Meister der Toleranz';
  if (level >= 13) return 'Schwergewicht';
  if (level >= 12) return 'Blind-Wieger';
  if (level >= 11) return 'Gramm-Chirurg';
  if (level >= 10) return 'Tares-Experte';
  if (level >= 9) return "Auge wie 'n Luchs";
  if (level >= 8) return 'Schwankungsfrei';
  if (level >= 7) return 'Präzisions-Junkie';
  if (level >= 6) return 'Prozent-Gott';
  if (level >= 5) return 'Eichen-Eichmeister';
  if (level >= 4) return 'App-Meister';
  if (level >= 3) return 'geübter Wieger';
  if (level >= 2) return 'Basis-Wieger';
  return 'Neuling';
};

/**
 * Berechnet die in einem Spiel verdienten XP inklusive transparenter Aufschlüsselung.
 */
export const calculateGameXp = (params: GameXpParams): GameXpResult => {
  const items: XpBreakdownItem[] = [];

  // 1. Disqualifikation: Keine XP
  if (params.disqualified) {
    items.push({ label: 'Disqualifiziert', xp: 0, icon: '💀' });
    return { totalXp: 0, items };
  }

  // 2. Special-Mode: Speedwiegen
  if (params.isSpeedMode) {
    items.push({ label: 'Speedwiegen abgeschlossen', xp: 7, icon: '⏱️' });
    if (params.avg !== undefined && params.avg !== null) {
      const avg = Number(params.avg);
      if (avg <= 1.0) items.push({ label: 'Präzisions-Bonus (Ø ≤ 1,0g)', xp: 4, icon: '🎯' });
      else if (avg <= 2.5) items.push({ label: 'Präzisions-Bonus (Ø ≤ 2,5g)', xp: 2, icon: '✨' });
    }
    const totalXp = items.reduce((sum, item) => sum + item.xp, 0);
    return { totalXp, items };
  }

  // 3. Special-Mode: Teamwiegen
  if (params.isTeamMode) {
    items.push({ label: 'Teamwiegen abgeschlossen', xp: 5, icon: '👥' });
    if (params.isTeamWinner) {
      items.push({ label: 'Siegerteam', xp: 2, icon: '🏆' });
    }
    const totalXp = items.reduce((sum, item) => sum + item.xp, 0);
    return { totalXp, items };
  }

  // 4. Basis-XP für das Beenden eines normalen Spiels
  items.push({ label: 'Spiel abgeschlossen', xp: 10, icon: '🎮' });

  // 5. Präzisions-Bonus (anhand des Durchschnitts in Gramm)
  if (params.avg !== undefined && params.avg !== null) {
    const avg = Number(params.avg);
    if (avg <= 0.5) {
      items.push({ label: 'Göttliche Präzision (Ø ≤ 0,5g)', xp: 10, icon: '🎯' });
    } else if (avg <= 1.0) {
      items.push({ label: 'Scharfschütze (Ø ≤ 1,0g)', xp: 8, icon: '🏹' });
    } else if (avg <= 2.0) {
      items.push({ label: 'Meisterhafte Genauigkeit (Ø ≤ 2,0g)', xp: 5, icon: '⚡' });
    } else if (avg <= 3.5) {
      items.push({ label: 'Gutes Händchen (Ø ≤ 3,5g)', xp: 3, icon: '✨' });
    } else if (avg <= 5.0) {
      items.push({ label: 'Solide Leistung (Ø ≤ 5,0g)', xp: 1, icon: '👍' });
    }
  }

  // 6. Schnäpse / Fehler-Vermeidung
  if (params.schnaepse !== undefined && params.schnaepse !== null) {
    const schnaepse = Number(params.schnaepse);
    if (schnaepse === 0) {
      items.push({ label: 'Fehlerfreie Runde (0 Schnäpse)', xp: 5, icon: '🛡️' });
    } else if (schnaepse <= 2) {
      items.push({ label: 'Wenig Strafen (≤ 2 Schnäpse)', xp: 3, icon: '🍺' });
    }
  }

  // 7. Platzierung im normalen Spiel
  if (params.rank === 1 || params.isWinner) {
    items.push({ label: '1. Platz / Sieg', xp: 2, icon: '🏆' });
  } else if (params.rank === 2) {
    items.push({ label: '2. Platz', xp: 1, icon: '🥈' });
  }

  // 8. Turnier-Ergebnisse am Finaltable
  if (params.tournamentRank === 1) {
    items.push({ label: '1. Platz am Finaltable', xp: 10, icon: '🥇' });
  } else if (params.tournamentRank === 2) {
    items.push({ label: '2. Platz am Finaltable', xp: 5, icon: '🥈' });
  } else if (params.tournamentRank === 3) {
    items.push({ label: '3. Platz am Finaltable', xp: 3, icon: '🥉' });
  }

  const totalXp = items.reduce((sum, item) => sum + item.xp, 0);
  return { totalXp, items };
};

/**
 * Liefert die gespeicherten XP aus Profilstatistiken ohne veraltete Schätz-Fallbacks.
 */
export const calculateTotalXpFromStats = (stats: any): number => {
  if (!stats || stats.xp === undefined || stats.xp === null) return 0;
  return Math.max(0, Number(stats.xp) || 0);
};