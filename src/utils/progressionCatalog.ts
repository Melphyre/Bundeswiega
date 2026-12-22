import {
  LEVEL_PROGRESSION_TABLE,
  LEVEL_REWARDS,
  LevelProgressionEntry,
  LevelReward
} from './levelSystem';
import { PLAYER_TITLES, TitleCategory } from '../constants/titlesConfig';
import {
  NAME_BG_COLORS,
  NAME_BG_ANIMATIONS,
  NAME_BORDER_PATTERNS,
  NAME_BORDER_COLORS,
  parseNameBg
} from '../constants/nameTagConfig';
import {
  AVATAR_FRAME_OPTIONS,
  FRAME_COLOR_SWATCHES,
  parseAvatarFrame
} from '../constants/cosmeticsConfig';
import {
  SURFACE_COLOR_LEVELS,
  SURFACE_ANIMATION_QUESTS,
  SURFACE_SPECIAL_DESIGNS,
  SURFACE_SPECIAL_LEVELS,
  stripHash
} from './surfaceUnlockUtils';
import { normalizeFrameStyleId } from '../constants/frameStylesConfig';
import { LEVEL_QUESTS, QuestDefinition, getQuestTarget } from './questEvaluator';

export type RewardCategory =
  | 'title'
  | 'name_bg'
  | 'name_border'
  | 'avatar_frame'
  | 'table_theme';

export const REWARD_CATEGORIES: RewardCategory[] = [
  'title',
  'name_bg',
  'name_border',
  'avatar_frame',
  'table_theme'
];

export const REWARD_CATEGORY_META: Record<
  RewardCategory,
  {
    id: RewardCategory;
    label: string;
    shortLabel: string;
    icon: string;
    faIcon: string;
    badgeClass: string;
    sourcesLabel: string;
  }
> = {
  title: {
    id: 'title',
    label: 'Titel',
    shortLabel: 'Titel',
    icon: '👑',
    faIcon: 'fa-crown',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
    sourcesLabel: 'PLAYER_TITLES, LEVEL_REWARDS, LEVEL_QUESTS'
  },
  name_bg: {
    id: 'name_bg',
    label: 'Namenshintergründe',
    shortLabel: 'Namens-BG',
    icon: '🎨',
    faIcon: 'fa-palette',
    badgeClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/30',
    sourcesLabel: 'NAME_BG_COLORS, NAME_BG_ANIMATIONS, LEVEL_REWARDS, LEVEL_QUESTS'
  },
  name_border: {
    id: 'name_border',
    label: 'Namenskärtchen-Rahmen',
    shortLabel: 'Namens-Rahmen',
    icon: '🔲',
    faIcon: 'fa-border-all',
    badgeClass: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30',
    sourcesLabel: 'NAME_BORDER_PATTERNS, NAME_BORDER_COLORS, LEVEL_QUESTS'
  },
  avatar_frame: {
    id: 'avatar_frame',
    label: 'Profilbild-Rahmen',
    shortLabel: 'Profil-Rahmen',
    icon: '🖼️',
    faIcon: 'fa-user-circle',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    sourcesLabel: 'AVATAR_FRAME_OPTIONS, FRAME_COLOR_SWATCHES, LEVEL_REWARDS, LEVEL_QUESTS'
  },
  table_theme: {
    id: 'table_theme',
    label: 'Tabellenhintergründe',
    shortLabel: 'Tabellen',
    icon: '📊',
    faIcon: 'fa-table',
    badgeClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30',
    sourcesLabel: 'SURFACE_COLOR_LEVELS, SURFACE_ANIMATION_QUESTS, SURFACE_SPECIAL_DESIGNS, LEVEL_REWARDS'
  }
};

export interface UnlockSource {
  kind: 'level' | 'quest';
  level: number;
  label: string; // z. B. "Level 5" oder "Quest: Scharfschütze (Lv. 1)"
  questId?: string;
  questTitle?: string;
  xpReward?: number;
  originFile: string;
}

export interface CatalogItemPreview {
  swatchHex?: string;
  textHex?: string;
  borderHex?: string;
  icon?: string;
  cssClass?: string;
  compositeKey?: string;
}

export interface CatalogUnlockItem {
  key: string; // Eindeutiger Schlüssel über Kategorie + ID
  id: string; // Technischer Key/ID im Code
  category: RewardCategory;
  subType: string; // z. B. "Unifarbe", "Animation / Muster", "Rahmenfarbe", "Spielspalten-Design"
  label: string;
  description: string;
  preview: CatalogItemPreview;
  sources: UnlockSource[];
  codeOrigins: string[];
  hasMultipleSources: boolean;
  isCrossSourceConflict: boolean; // true, wenn unterschiedliche Level oder Level+Quest auf dasselbe Item zeigen
  titleCategory?: TitleCategory;
  inPlayerTitlesConfig?: boolean;
  conditionSummary: string;
}

export interface QuestRewardAggregation {
  quest: QuestDefinition;
  targetCount: number;
  rewards: CatalogUnlockItem[];
  rewardsByCategory: Record<RewardCategory, CatalogUnlockItem[]>;
  hasItemRewards: boolean;
  isMultiReward: boolean;
}

export interface LevelProgressionAggregation {
  entry: LevelProgressionEntry;
  levelReward?: LevelReward;
  directItems: CatalogUnlockItem[];
  directByCategory: Record<RewardCategory, CatalogUnlockItem[]>;
  questItems: CatalogUnlockItem[];
  questByCategory: Record<RewardCategory, CatalogUnlockItem[]>;
  questsAtLevel: QuestRewardAggregation[];
  freeDirectCategories: RewardCategory[];
  freeOverallCategories: RewardCategory[];
  hasDirectItems: boolean;
  hasAnyItems: boolean;
  hasMultiDirectReward: boolean;
  hasMultiSourceItem: boolean;
}

export interface ProgressionCatalogSummary {
  items: CatalogUnlockItem[];
  itemsByCategory: Record<RewardCategory, CatalogUnlockItem[]>;
  levels: LevelProgressionAggregation[];
  quests: QuestRewardAggregation[];
  multiSourceItems: CatalogUnlockItem[];
  stats: {
    maxLevel: number;
    totalLevels: number;
    maxCumulativeXp: number;
    totalQuests: number;
    questsWithRewards: number;
    questsWithoutRewards: number;
    totalItems: number;
    multiSourceCount: number;
    freeDirectLevelsCount: number;
    categoryCounts: Record<RewardCategory, number>;
  };
}

const createEmptyCategoryMap = <T,>(): Record<RewardCategory, T[]> => ({
  title: [],
  name_bg: [],
  name_border: [],
  avatar_frame: [],
  table_theme: []
});

const slugifyId = (raw: string): string => {
  return raw
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
};

const isAvatarFrameQuest = (q: QuestDefinition): boolean => {
  return (
    q.rewardTargetType === 'both_frames' ||
    q.rewardTargetType === 'avatar_frame' ||
    Boolean(q.avatarFrameReward) ||
    q.id.toLowerCase().includes('_av_')
  );
};

const isBorderQuest = (q: QuestDefinition): boolean => {
  if (q.rewardTargetType === 'both_frames') return true;
  if (isAvatarFrameQuest(q)) return false;
  const idLower = q.id.toLowerCase();
  const descLower = (q.rewardDescription || '').toLowerCase();
  const titleLower = q.title.toLowerCase();
  return (
    q.rewardTargetType === 'nametag_frame' ||
    Boolean(q.nametagFrameReward) ||
    idLower.includes('border') ||
    idLower.includes('rahmen') ||
    descLower.includes('rahmen') ||
    titleLower.includes('rahmen:')
  );
};

const inferTitleCategoryFromQuest = (q: QuestDefinition): TitleCategory => {
  switch (q.metric) {
    case 'avg_less_than':
    case 'avg_greater_than':
    case 'total_less_than':
    case 'total_greater_than':
    case 'score_less_than':
    case 'score_greater_than':
    case 'perfect_hits_count':
    case 'exact_five_g_count':
      return 'praezision';
    case 'max_schnaepse':
      return 'schnaepse';
    case 'achievements_count':
    case 'strategist_count':
    case 'ach_67_count':
    case 'ach_knapp_daneben_count':
    case 'ach_kopfrechner_count':
    case 'ach_scharfschuetze_count':
    case 'poker_face_count':
      return 'achievements';
    case 'games_count':
    case 'teamwiegen_count':
    case 'tournament_count':
    case 'wins_count':
    default:
      return 'spiele';
  }
};

function mergeSource(item: CatalogUnlockItem, source: UnlockSource) {
  if (!item.codeOrigins.includes(source.originFile)) {
    item.codeOrigins.push(source.originFile);
  }
  const exists = item.sources.some(
    s =>
      s.kind === source.kind &&
      s.level === source.level &&
      (s.questId || '') === (source.questId || '')
  );
  if (!exists) {
    item.sources.push(source);
  }
}

export function buildProgressionCatalog(): ProgressionCatalogSummary {
  const itemMap = new Map<string, CatalogUnlockItem>();
  const questById = new Map<string, QuestDefinition>(LEVEL_QUESTS.map(q => [q.id, q]));

  const upsertItem = (
    key: string,
    seed: Omit<CatalogUnlockItem, 'key' | 'sources' | 'codeOrigins' | 'hasMultipleSources' | 'isCrossSourceConflict' | 'conditionSummary'>
  ): CatalogUnlockItem => {
    const existing = itemMap.get(key);
    if (existing) {
      if (!existing.description && seed.description) existing.description = seed.description;
      if (!existing.preview.swatchHex && seed.preview.swatchHex) existing.preview.swatchHex = seed.preview.swatchHex;
      if (!existing.preview.icon && seed.preview.icon) existing.preview.icon = seed.preview.icon;
      if (seed.inPlayerTitlesConfig) existing.inPlayerTitlesConfig = true;
      if (seed.titleCategory && !existing.titleCategory) existing.titleCategory = seed.titleCategory;
      return existing;
    }
    const created: CatalogUnlockItem = {
      ...seed,
      key,
      sources: [],
      codeOrigins: [],
      hasMultipleSources: false,
      isCrossSourceConflict: false,
      conditionSummary: ''
    };
    itemMap.set(key, created);
    return created;
  };

  // =========================================================================
  // 1. SPIELERTITEL (PLAYER_TITLES + LEVEL_REWARDS + LEVEL_QUESTS)
  // =========================================================================
  const titleKeyByName = new Map<string, string>();

  for (const pt of PLAYER_TITLES) {
    const normName = pt.name.trim().toLowerCase();
    const key = `title:${normName}`;
    titleKeyByName.set(normName, key);

    const item = upsertItem(key, {
      id: pt.id,
      category: 'title',
      subType: 'Spielertitel',
      label: pt.name,
      description: pt.description,
      preview: {
        icon: pt.icon
      },
      titleCategory: pt.category,
      inPlayerTitlesConfig: true
    });

    if (pt.requiredLevel) {
      mergeSource(item, {
        kind: 'level',
        level: pt.requiredLevel,
        label: `Level ${pt.requiredLevel}`,
        originFile: 'titlesConfig.ts (PLAYER_TITLES)'
      });
    } else {
      // Suche zugehörige Quest in LEVEL_QUESTS
      const matchingQuests = LEVEL_QUESTS.filter(
        q => q.titleReward && q.titleReward.trim().toLowerCase() === normName
      );
      if (matchingQuests.length > 0) {
        for (const q of matchingQuests) {
          mergeSource(item, {
            kind: 'quest',
            level: q.level,
            label: `Quest: ${q.title} (Lv. ${q.level})`,
            questId: q.id,
            questTitle: q.title,
            xpReward: q.xpReward,
            originFile: 'titlesConfig.ts + questEvaluator.ts'
          });
        }
      } else {
        item.codeOrigins.push('titlesConfig.ts (PLAYER_TITLES)');
      }
    }
  }

  for (const lr of LEVEL_REWARDS) {
    const rawTitles =
      lr.unlockedTitles && lr.unlockedTitles.length > 0
        ? lr.unlockedTitles
        : lr.unlockedTitle
          ? [lr.unlockedTitle]
          : [];

    for (const rawTitle of rawTitles) {
      const cleanName = rawTitle.trim();
      const normName = cleanName.toLowerCase();
      const key = titleKeyByName.get(normName) || `title:${normName}`;
      titleKeyByName.set(normName, key);

      const item = upsertItem(key, {
        id: slugifyId(cleanName),
        category: 'title',
        subType: 'Spielertitel',
        label: cleanName,
        description: `Freigeschalteter Spielertitel auf Stufe ${lr.level}`,
        preview: {
          icon: lr.icon || '🏷️'
        },
        titleCategory: 'level',
        inPlayerTitlesConfig: false
      });

      mergeSource(item, {
        kind: 'level',
        level: lr.level,
        label: `Level ${lr.level}`,
        originFile: 'levelSystem.ts (LEVEL_REWARDS)'
      });
    }
  }

  for (const q of LEVEL_QUESTS) {
    if (!q.titleReward) continue;
    const cleanName = q.titleReward.trim();
    const normName = cleanName.toLowerCase();
    const key = titleKeyByName.get(normName) || `title:${normName}`;
    titleKeyByName.set(normName, key);

    const item = upsertItem(key, {
      id: slugifyId(cleanName),
      category: 'title',
      subType: 'Spielertitel',
      label: cleanName,
      description: `Quest-Titel: ${q.title}`,
      preview: {
        icon: '🎖️'
      },
      titleCategory: inferTitleCategoryFromQuest(q),
      inPlayerTitlesConfig: false
    });

    mergeSource(item, {
      kind: 'quest',
      level: q.level,
      label: `Quest: ${q.title} (Lv. ${q.level})`,
      questId: q.id,
      questTitle: q.title,
      xpReward: q.xpReward,
      originFile: 'questEvaluator.ts (LEVEL_QUESTS)'
    });
  }

  // =========================================================================
  // 2. NAMENSHINTERGRÜNDE (NAME_BG_COLORS + NAME_BG_ANIMATIONS + LEVEL_REWARDS + LEVEL_QUESTS)
  // =========================================================================
  for (const col of NAME_BG_COLORS) {
    if (col.id === 'none') continue;
    const key = `name_bg:color:${col.id}`;
    const item = upsertItem(key, {
      id: col.id,
      category: 'name_bg',
      subType: 'Unifarbe',
      label: col.label,
      description: col.unlockConditionText || `Namenshintergrund-Farbe ab Level ${col.requiredLevel}`,
      preview: {
        swatchHex: col.bgHex,
        textHex: col.textHex,
        borderHex: col.borderHex,
        cssClass: col.cssClasses
      }
    });

    if (col.requiredQuestId) {
      const q = questById.get(col.requiredQuestId);
      mergeSource(item, {
        kind: 'quest',
        level: q?.level ?? col.requiredLevel,
        label: q ? `Quest: ${q.title} (Lv. ${q.level})` : `Quest: ${col.requiredQuestId}`,
        questId: col.requiredQuestId,
        questTitle: q?.title || col.unlockConditionText,
        xpReward: q?.xpReward,
        originFile: 'nameTagConfig.ts (NAME_BG_COLORS) + questEvaluator.ts'
      });
    } else {
      mergeSource(item, {
        kind: 'level',
        level: col.requiredLevel,
        label: `Level ${col.requiredLevel}`,
        originFile: 'nameTagConfig.ts (NAME_BG_COLORS)'
      });
    }
  }

  for (const anim of NAME_BG_ANIMATIONS) {
    if (anim.id === 'none') continue;
    const key = `name_bg:anim:${anim.id}`;
    const item = upsertItem(key, {
      id: anim.id,
      category: 'name_bg',
      subType: 'Animation / Muster',
      label: anim.label,
      description: anim.description,
      preview: {
        icon: anim.icon,
        cssClass: anim.cssClass
      }
    });

    if (anim.requiredQuestId) {
      const q = questById.get(anim.requiredQuestId);
      mergeSource(item, {
        kind: 'quest',
        level: q?.level ?? anim.requiredLevel,
        label: q ? `Quest: ${q.title} (Lv. ${q.level})` : `Quest: ${anim.requiredQuestId}`,
        questId: anim.requiredQuestId,
        questTitle: q?.title || anim.unlockConditionText,
        xpReward: q?.xpReward,
        originFile: 'nameTagConfig.ts (NAME_BG_ANIMATIONS) + questEvaluator.ts'
      });
    } else {
      mergeSource(item, {
        kind: 'level',
        level: anim.requiredLevel,
        label: `Level ${anim.requiredLevel}`,
        originFile: 'nameTagConfig.ts (NAME_BG_ANIMATIONS)'
      });
    }
  }

  // Level-Spezialdesigns / Verweise aus LEVEL_REWARDS (z. B. Level 11 cyberpunk_pink_yellow, Level 15 aurora_name_glow, Level 16 galaxy_pattern)
  for (const lr of LEVEL_REWARDS) {
    if (!lr.nameBgColor) continue;
    const directColorKey = `name_bg:color:${lr.nameBgColor}`;
    const existingColor = itemMap.get(directColorKey);
    if (existingColor) {
      mergeSource(existingColor, {
        kind: 'level',
        level: lr.level,
        label: `Level ${lr.level}`,
        originFile: 'levelSystem.ts (LEVEL_REWARDS)'
      });
      continue;
    }

    const parsed = parseNameBg(lr.nameBgColor);
    const key = `name_bg:special:${lr.nameBgColor}`;
    const item = upsertItem(key, {
      id: lr.nameBgColor,
      category: 'name_bg',
      subType: 'Level-Spezialdesign',
      label: lr.nameBgColorLabel || parsed.label,
      description: `${lr.description} (Kombination: ${parsed.compositeKey})`,
      preview: {
        swatchHex: parsed.colorOption?.bgHex !== 'transparent' ? parsed.colorOption.bgHex : parsed.bgHex,
        textHex: parsed.textHex,
        borderHex: parsed.borderHex,
        icon: parsed.animationOption?.icon !== '🚫' ? parsed.animationOption.icon : lr.icon,
        compositeKey: parsed.compositeKey
      }
    });

    mergeSource(item, {
      kind: 'level',
      level: lr.level,
      label: `Level ${lr.level}`,
      originFile: 'levelSystem.ts (LEVEL_REWARDS) + nameTagConfig.ts'
    });
  }

  // Fallback-Scan auf LEVEL_QUESTS für Namenshintergrund-Quests, die evtl. noch nicht via requiredQuestId verknüpft wurden
  for (const q of LEVEL_QUESTS) {
    if (isBorderQuest(q) || isAvatarFrameQuest(q)) continue;
    if (q.colorReward) {
      // Prüfe ob bereits über requiredQuestId auf eine Farbe oder Animation gemappt
      const alreadyLinked = Array.from(itemMap.values()).some(
        it => it.category === 'name_bg' && it.sources.some(s => s.questId === q.id)
      );
      if (!alreadyLinked) {
        const cleanPatternId = q.colorReward.replace(/^pattern_/, '').replace('gold_glitter', 'glitter');
        const targetKey = itemMap.has(`name_bg:color:${q.colorReward}`)
          ? `name_bg:color:${q.colorReward}`
          : itemMap.has(`name_bg:anim:${cleanPatternId}`)
            ? `name_bg:anim:${cleanPatternId}`
            : `name_bg:color:${q.colorReward}`;

        const item = upsertItem(targetKey, {
          id: q.colorReward,
          category: 'name_bg',
          subType: 'Quest-Namenshintergrund',
          label: q.rewardDescription || q.colorReward,
          description: q.title,
          preview: {}
        });
        mergeSource(item, {
          kind: 'quest',
          level: q.level,
          label: `Quest: ${q.title} (Lv. ${q.level})`,
          questId: q.id,
          questTitle: q.title,
          xpReward: q.xpReward,
          originFile: 'questEvaluator.ts (LEVEL_QUESTS)'
        });
      }
    }
    if (q.animationReward) {
      const alreadyLinked = Array.from(itemMap.values()).some(
        it => it.category === 'name_bg' && it.sources.some(s => s.questId === q.id)
      );
      if (!alreadyLinked) {
        const targetKey = `name_bg:anim:${q.animationReward}`;
        const item = upsertItem(targetKey, {
          id: q.animationReward,
          category: 'name_bg',
          subType: 'Animation / Muster',
          label: q.rewardDescription || q.animationReward,
          description: q.title,
          preview: {}
        });
        mergeSource(item, {
          kind: 'quest',
          level: q.level,
          label: `Quest: ${q.title} (Lv. ${q.level})`,
          questId: q.id,
          questTitle: q.title,
          xpReward: q.xpReward,
          originFile: 'questEvaluator.ts (LEVEL_QUESTS)'
        });
      }
    }
  }

  // =========================================================================
  // 3. RAHMEN (NAME_BORDER_PATTERNS + NAME_BORDER_COLORS + LEVEL_QUESTS)
  // =========================================================================
  for (const pat of NAME_BORDER_PATTERNS) {
    if (pat.id === 'none') continue;
    const key = `name_border:pattern:${pat.id}`;
    const item = upsertItem(key, {
      id: pat.id,
      category: 'name_border',
      subType: 'Rahmen-Muster',
      label: pat.label,
      description: pat.description,
      preview: {
        icon: pat.icon,
        cssClass: pat.cssClass
      }
    });

    const matchingQuests = LEVEL_QUESTS.filter(
      q =>
        isBorderQuest(q) &&
        (q.nametagFrameReward === pat.id || q.animationReward === pat.id)
    );
    if (matchingQuests.length > 0) {
      for (const q of matchingQuests) {
        mergeSource(item, {
          kind: 'quest',
          level: q.level,
          label: `Quest: ${q.title} (Lv. ${q.level})`,
          questId: q.id,
          questTitle: q.title,
          xpReward: q.xpReward,
          originFile: 'nameTagConfig.ts (NAME_BORDER_PATTERNS) + questEvaluator.ts'
        });
      }
    } else {
      mergeSource(item, {
        kind: 'level',
        level: pat.requiredLevel,
        label: `Level ${pat.requiredLevel}`,
        originFile: 'nameTagConfig.ts (NAME_BORDER_PATTERNS)'
      });
    }
  }

  for (const col of NAME_BORDER_COLORS) {
    if (col.id === 'none') continue;
    const key = `name_border:color:${col.id}`;
    const item = upsertItem(key, {
      id: `border_${col.id}`,
      category: 'name_border',
      subType: 'Rahmenfarbe',
      label: `${col.label} (Rahmen)`,
      description: col.questTitle
        ? `Quest-Rahmenfarbe: ${col.questTitle} (ab Level ${col.minLevel})`
        : `Basis-Rahmenfarbe ab Level ${col.minLevel}`,
      preview: {
        swatchHex: col.hex
      }
    });

    if (col.requiredQuestId) {
      const q = questById.get(col.requiredQuestId);
      mergeSource(item, {
        kind: 'quest',
        level: q?.level ?? col.minLevel,
        label: q ? `Quest: ${q.title} (Lv. ${q.level})` : `Quest: ${col.requiredQuestId}`,
        questId: col.requiredQuestId,
        questTitle: q?.title || col.questTitle,
        xpReward: q?.xpReward,
        originFile: 'nameTagConfig.ts (NAME_BORDER_COLORS) + questEvaluator.ts'
      });
    } else {
      mergeSource(item, {
        kind: 'level',
        level: col.minLevel,
        label: `Level ${col.minLevel}`,
        originFile: 'nameTagConfig.ts (NAME_BORDER_COLORS)'
      });
    }
  }

  // Fallback-Scan auf LEVEL_QUESTS für eventuelle neue Rahmen-Quests
  for (const q of LEVEL_QUESTS) {
    if (!isBorderQuest(q)) continue;
    const alreadyLinked = Array.from(itemMap.values()).some(
      it => it.category === 'name_border' && it.sources.some(s => s.questId === q.id)
    );
    if (!alreadyLinked && (q.colorReward || q.animationReward)) {
      const rewardId = q.animationReward || q.colorReward!;
      const key = q.animationReward
        ? `name_border:pattern:${rewardId}`
        : `name_border:color:${rewardId}`;
      const item = upsertItem(key, {
        id: rewardId,
        category: 'name_border',
        subType: q.animationReward ? 'Rahmen-Muster' : 'Rahmenfarbe',
        label: q.rewardDescription || rewardId,
        description: q.title,
        preview: {}
      });
      mergeSource(item, {
        kind: 'quest',
        level: q.level,
        label: `Quest: ${q.title} (Lv. ${q.level})`,
        questId: q.id,
        questTitle: q.title,
        xpReward: q.xpReward,
        originFile: 'questEvaluator.ts (LEVEL_QUESTS)'
      });
    }
  }

  // =========================================================================
  // 4. PROFILBILD-RAHMEN (AVATAR_FRAME_OPTIONS + FRAME_COLOR_SWATCHES + LEVEL_REWARDS + LEVEL_QUESTS)
  // =========================================================================
  for (const opt of AVATAR_FRAME_OPTIONS) {
    if (opt.id === 'none') continue;
    const parsed = parseAvatarFrame(opt.id);
    const key = `avatar_frame:pattern:${opt.id}`;
    const item = upsertItem(key, {
      id: opt.id,
      category: 'avatar_frame',
      subType: opt.requiredQuestId ? 'Profilbild-Rahmen (Quest)' : 'Profilbild-Rahmen (Meilenstein)',
      label: opt.label,
      description: opt.description,
      preview: {
        icon: opt.icon,
        swatchHex: parsed.colorHex,
        cssClass: opt.className
      }
    });

    const matchingQuests = LEVEL_QUESTS.filter(
      q =>
        isAvatarFrameQuest(q) &&
        (q.id === opt.requiredQuestId || q.avatarFrameReward === opt.id || q.animationReward === opt.id)
    );

    if (matchingQuests.length > 0) {
      for (const q of matchingQuests) {
        mergeSource(item, {
          kind: 'quest',
          level: q.level,
          label: `Quest: ${q.title} (Lv. ${q.level})`,
          questId: q.id,
          questTitle: q.title,
          xpReward: q.xpReward,
          originFile: 'cosmeticsConfig.ts (AVATAR_FRAME_PATTERNS) + questEvaluator.ts'
        });
      }
    } else if (opt.requiredQuestId) {
      const q = questById.get(opt.requiredQuestId);
      mergeSource(item, {
        kind: 'quest',
        level: q?.level ?? opt.requiredLevel,
        label: q ? `Quest: ${q.title} (Lv. ${q.level})` : `Quest: ${opt.requiredQuestId}`,
        questId: opt.requiredQuestId,
        questTitle: q?.title || opt.questName,
        xpReward: q?.xpReward,
        originFile: 'cosmeticsConfig.ts (AVATAR_FRAME_PATTERNS) + questEvaluator.ts'
      });
    } else {
      mergeSource(item, {
        kind: 'level',
        level: opt.requiredLevel,
        label: `Level ${opt.requiredLevel}`,
        originFile: 'cosmeticsConfig.ts (AVATAR_FRAME_OPTIONS)'
      });
    }
  }

  for (const sw of FRAME_COLOR_SWATCHES) {
    const key = `avatar_frame:swatch:${sw.id}`;
    const item = upsertItem(key, {
      id: `frame_color_${sw.id}`,
      category: 'avatar_frame',
      subType: 'Profilbild-Rahmenfarbe',
      label: `${sw.label} (Profilbild-Farbe)`,
      description: 'Frei wählbare Rahmenfarbe (Swatch) für alle freigeschalteten Profilbild-Rahmen (ab Level 5)',
      preview: {
        swatchHex: sw.hex
      }
    });

    mergeSource(item, {
      kind: 'level',
      level: 5,
      label: 'Level 5',
      originFile: 'cosmeticsConfig.ts (FRAME_COLOR_SWATCHES)'
    });
  }

  for (const lr of LEVEL_REWARDS) {
    if (!lr.avatarFrame || normalizeFrameStyleId(lr.avatarFrame) === 'none') continue;
    const key = `avatar_frame:pattern:${lr.avatarFrame}`;
    const parsed = parseAvatarFrame(lr.avatarFrame);
    const item = upsertItem(key, {
      id: lr.avatarFrame,
      category: 'avatar_frame',
      subType: 'Profilbild-Rahmen (Meilenstein)',
      label: lr.avatarFrameLabel || parsed.label,
      description: parsed.description,
      preview: {
        icon: parsed.icon || lr.icon,
        swatchHex: parsed.colorHex,
        cssClass: parsed.className
      }
    });

    mergeSource(item, {
      kind: 'level',
      level: lr.level,
      label: `Level ${lr.level}`,
      originFile: 'levelSystem.ts (LEVEL_REWARDS)'
    });
  }

  // Fallback-Scan auf LEVEL_QUESTS für Avatar-Rahmen-Quests
  for (const q of LEVEL_QUESTS) {
    if (!isAvatarFrameQuest(q)) continue;
    const rewardId = q.avatarFrameReward || q.animationReward;
    if (!rewardId) continue;
    const alreadyLinked = Array.from(itemMap.values()).some(
      it => it.category === 'avatar_frame' && it.sources.some(s => s.questId === q.id)
    );
    if (!alreadyLinked) {
      const key = `avatar_frame:pattern:${rewardId}`;
      const parsed = parseAvatarFrame(rewardId);
      const item = upsertItem(key, {
        id: rewardId,
        category: 'avatar_frame',
        subType: 'Profilbild-Rahmen (Quest)',
        label: q.rewardDescription || parsed.label || rewardId,
        description: q.title,
        preview: {
          icon: parsed.icon,
          swatchHex: parsed.colorHex,
          cssClass: parsed.className
        }
      });
      mergeSource(item, {
        kind: 'quest',
        level: q.level,
        label: `Quest: ${q.title} (Lv. ${q.level})`,
        questId: q.id,
        questTitle: q.title,
        xpReward: q.xpReward,
        originFile: 'questEvaluator.ts (LEVEL_QUESTS)'
      });
    }
  }

  // =========================================================================
  // 5. TABELLENHINTERGRÜNDE (gekoppelt an nameTagConfig + surfaceUnlockUtils)
  // =========================================================================
  for (const surface of ['column', 'tableRow'] as const) {
    const subType = surface === 'column' ? 'Spielspalten-Design' : 'Ranglisten-Design';
    const keyPrefix = surface === 'column' ? 'table_theme:column' : 'table_theme:row';

    // Farben pro Level-Gate
    for (const [hashColorId, reqLevel] of Object.entries(SURFACE_COLOR_LEVELS[surface])) {
      const colorId = stripHash(hashColorId);
      const colorOpt = NAME_BG_COLORS.find(c => c.id === colorId);
      const key = `${keyPrefix}:color:${colorId}`;
      const item = upsertItem(key, {
        id: `${colorId}:none`,
        category: 'table_theme',
        subType,
        label: colorOpt ? `${colorOpt.label} (${surface === 'column' ? 'Spalte' : 'Tabelle'})` : colorId,
        description: `Farb-Hintergrund für ${surface === 'column' ? 'Spielspalte' : 'Ranglisten-Zeile'}`,
        preview: {
          swatchHex: colorOpt?.bgHex
        }
      });
      mergeSource(item, {
        kind: 'level',
        level: reqLevel,
        label: `Level ${reqLevel}`,
        originFile: 'surfaceUnlockUtils.ts (SURFACE_COLOR_LEVELS)'
      });
    }

    // Animationen/Muster pro Level + eigener Quest
    for (const [hashAnimId, rule] of Object.entries(SURFACE_ANIMATION_QUESTS[surface])) {
      const animId = stripHash(hashAnimId);
      const animOpt = NAME_BG_ANIMATIONS.find(a => a.id === animId);
      const quest = LEVEL_QUESTS.find(q => q.id === rule.questId);
      const key = `${keyPrefix}:anim:${animId}`;
      const item = upsertItem(key, {
        id: animId,
        category: 'table_theme',
        subType,
        label: animOpt ? `${animOpt.label} (${surface === 'column' ? 'Spalte' : 'Tabelle'})` : animId,
        description: quest?.title || animOpt?.description || '',
        preview: {
          icon: animOpt?.icon
        }
      });
      mergeSource(item, {
        kind: 'quest',
        level: rule.minLevel,
        label: quest ? `Quest: ${quest.title} (Ab Lv. ${rule.minLevel})` : `Ab Lv. ${rule.minLevel} (${rule.questId})`,
        questId: rule.questId,
        questTitle: quest?.title,
        xpReward: quest?.xpReward,
        originFile: 'surfaceUnlockUtils.ts (SURFACE_ANIMATION_QUESTS)'
      });
    }

    // Level-Spezialdesigns
    for (const design of SURFACE_SPECIAL_DESIGNS) {
      const reqLevel = SURFACE_SPECIAL_LEVELS[design.id]?.[surface];
      if (!reqLevel) continue;
      const key = `${keyPrefix}:special:${stripHash(design.id)}`;
      const item = upsertItem(key, {
        id: stripHash(design.id),
        category: 'table_theme',
        subType,
        label: `${design.label} (${surface === 'column' ? 'Spalte' : 'Tabelle'})`,
        description: design.description,
        preview: {
          icon: design.icon,
          swatchHex: design.accentHex
        }
      });
      mergeSource(item, {
        kind: 'level',
        level: reqLevel,
        label: `Level ${reqLevel}`,
        originFile: 'surfaceUnlockUtils.ts (SURFACE_SPECIAL_LEVELS)'
      });
    }
  }

  for (const lr of LEVEL_REWARDS) {
    if (lr.ingameColumnTheme) {
      const key = `table_theme:column:${lr.ingameColumnTheme}`;
      const item = upsertItem(key, {
        id: lr.ingameColumnTheme,
        category: 'table_theme',
        subType: 'Spielspalten-Design',
        label: lr.ingameColumnThemeLabel || lr.ingameColumnTheme,
        description: lr.description,
        preview: { icon: lr.icon }
      });
      mergeSource(item, {
        kind: 'level',
        level: lr.level,
        label: `Level ${lr.level}`,
        originFile: 'levelSystem.ts (LEVEL_REWARDS)'
      });
    }
    if (lr.leaderboardRowTheme) {
      const key = `table_theme:row:${lr.leaderboardRowTheme}`;
      const item = upsertItem(key, {
        id: lr.leaderboardRowTheme,
        category: 'table_theme',
        subType: 'Ranglisten-Design',
        label: lr.leaderboardRowThemeLabel || lr.leaderboardRowTheme,
        description: lr.description,
        preview: { icon: lr.icon }
      });
      mergeSource(item, {
        kind: 'level',
        level: lr.level,
        label: `Level ${lr.level}`,
        originFile: 'levelSystem.ts (LEVEL_REWARDS)'
      });
    }
  }

  // =========================================================================
  // 6. FINALISIERUNG, MEHRFACHZUORDNUNGEN & AGGREGATIONEN PRO LEVEL / QUEST
  // =========================================================================
  const allItems = Array.from(itemMap.values());
  for (const item of allItems) {
    item.sources.sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      if (a.kind !== b.kind) return a.kind === 'level' ? -1 : 1;
      return a.label.localeCompare(b.label, 'de');
    });

    item.hasMultipleSources = item.sources.length > 1;
    const distinctLevels = new Set(item.sources.map(s => s.level));
    const distinctKinds = new Set(item.sources.map(s => s.kind));
    item.isCrossSourceConflict =
      item.sources.length > 1 && (distinctLevels.size > 1 || distinctKinds.size > 1);

    if (item.sources.length === 0) {
      item.conditionSummary = 'Keine aktive Freischaltquelle hinterlegt';
    } else {
      item.conditionSummary = item.sources.map(s => s.label).join(' • ');
    }
  }

  const categoryOrder: Record<RewardCategory, number> = {
    title: 1,
    name_bg: 2,
    name_border: 3,
    avatar_frame: 4,
    table_theme: 5
  };

  allItems.sort((a, b) => {
    const minLvA = a.sources[0]?.level ?? 999;
    const minLvB = b.sources[0]?.level ?? 999;
    if (minLvA !== minLvB) return minLvA - minLvB;
    if (categoryOrder[a.category] !== categoryOrder[b.category]) {
      return categoryOrder[a.category] - categoryOrder[b.category];
    }
    return a.label.localeCompare(b.label, 'de');
  });

  const itemsByCategory = createEmptyCategoryMap<CatalogUnlockItem>();
  for (const item of allItems) {
    itemsByCategory[item.category].push(item);
  }

  // Quest-Aggregationen
  const quests: QuestRewardAggregation[] = LEVEL_QUESTS.map(quest => {
    const rewards = allItems.filter(it => it.sources.some(s => s.kind === 'quest' && s.questId === quest.id));
    const rewardsByCategory = createEmptyCategoryMap<CatalogUnlockItem>();
    for (const r of rewards) {
      rewardsByCategory[r.category].push(r);
    }
    return {
      quest,
      targetCount: getQuestTarget(quest),
      rewards,
      rewardsByCategory,
      hasItemRewards: rewards.length > 0,
      isMultiReward: rewards.length > 1
    };
  });

  // Level-Aggregationen
  const levels: LevelProgressionAggregation[] = LEVEL_PROGRESSION_TABLE.map(entry => {
    const levelReward = LEVEL_REWARDS.find(r => r.level === entry.level);
    const directItems = allItems.filter(it =>
      it.sources.some(s => s.kind === 'level' && s.level === entry.level)
    );
    const directByCategory = createEmptyCategoryMap<CatalogUnlockItem>();
    for (const it of directItems) {
      directByCategory[it.category].push(it);
    }

    const questsAtLevel = quests.filter(q => q.quest.level === entry.level);
    const questItems = allItems.filter(it =>
      it.sources.some(s => s.kind === 'quest' && s.level === entry.level)
    );
    const questByCategory = createEmptyCategoryMap<CatalogUnlockItem>();
    for (const it of questItems) {
      questByCategory[it.category].push(it);
    }

    const freeDirectCategories = REWARD_CATEGORIES.filter(
      cat => directByCategory[cat].length === 0
    );
    const freeOverallCategories = REWARD_CATEGORIES.filter(
      cat => directByCategory[cat].length === 0 && questByCategory[cat].length === 0
    );

    return {
      entry,
      levelReward,
      directItems,
      directByCategory,
      questItems,
      questByCategory,
      questsAtLevel,
      freeDirectCategories,
      freeOverallCategories,
      hasDirectItems: directItems.length > 0,
      hasAnyItems: directItems.length > 0 || questItems.length > 0,
      hasMultiDirectReward: directItems.length > 1,
      hasMultiSourceItem: [...directItems, ...questItems].some(it => it.hasMultipleSources)
    };
  });

  const multiSourceItems = allItems.filter(it => it.hasMultipleSources);
  const maxLevel = LEVEL_PROGRESSION_TABLE.reduce((max, e) => Math.max(max, e.level), 1);
  const maxCumulativeXp = LEVEL_PROGRESSION_TABLE.reduce((max, e) => Math.max(max, e.cumulativeXp), 0);
  const questsWithRewards = quests.filter(q => q.hasItemRewards).length;

  return {
    items: allItems,
    itemsByCategory,
    levels,
    quests,
    multiSourceItems,
    stats: {
      maxLevel,
      totalLevels: LEVEL_PROGRESSION_TABLE.length,
      maxCumulativeXp,
      totalQuests: quests.length,
      questsWithRewards,
      questsWithoutRewards: quests.length - questsWithRewards,
      totalItems: allItems.length,
      multiSourceCount: multiSourceItems.length,
      freeDirectLevelsCount: levels.filter(l => !l.hasDirectItems).length,
      categoryCounts: {
        title: itemsByCategory.title.length,
        name_bg: itemsByCategory.name_bg.length,
        name_border: itemsByCategory.name_border.length,
        avatar_frame: itemsByCategory.avatar_frame.length,
        table_theme: itemsByCategory.table_theme.length
      }
    }
  };
}
