import React, { useState, useMemo } from 'react';
import { BRAND_COLOR } from '../constants';
import { PlayerTitleBadge } from './PlayerTitleBadge';
import { PlayerLevelBadge } from './PlayerLevelBadge';
import {
  buildProgressionCatalog,
  CatalogUnlockItem,
  REWARD_CATEGORIES,
  REWARD_CATEGORY_META,
  RewardCategory
} from '../utils/progressionCatalog';

interface AdminTitlesModalProps {
  isOpen: boolean;
  onClose: () => void;
  darkMode?: boolean;
}

type AdminTab = 'levels' | 'quests' | 'titles' | 'catalog';
type SourceFilter = 'all' | 'level' | 'quest' | 'multi';
type LevelStatusFilter = 'all' | 'multi' | 'has_free' | 'no_direct';
type QuestStatusFilter = 'all' | 'with_reward' | 'xp_only' | 'multi';

const RewardVisualBadge: React.FC<{
  item: CatalogUnlockItem;
  darkMode: boolean;
  compact?: boolean;
}> = ({ item, darkMode, compact = false }) => {
  const { category, preview, label, id, subType } = item;

  if (category === 'title') {
    return (
      <div className="inline-flex items-center gap-1.5 flex-wrap">
        <PlayerTitleBadge title={label} size={compact ? 'sm' : 'md'} />
        <span className="font-mono text-[10px] opacity-55 px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
          #{id}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs max-w-full ${
        darkMode
          ? 'bg-slate-900/70 border-slate-700/80 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {/* Visuelle Vorschau / Farbswatch */}
      {category === 'name_bg' && preview.swatchHex ? (
        <span
          className="w-5 h-5 rounded-md border border-black/20 dark:border-white/25 shadow-sm flex items-center justify-center text-[10px] flex-shrink-0"
          style={{ backgroundColor: preview.swatchHex, color: preview.textHex || '#fff' }}
          title={preview.swatchHex}
        >
          {preview.icon || 'Aa'}
        </span>
      ) : category === 'name_border' && preview.swatchHex ? (
        <span
          className="w-5 h-5 rounded-md border-2 bg-slate-900/80 flex-shrink-0 shadow-sm"
          style={{
            borderColor: preview.swatchHex,
            boxShadow: `0 0 6px ${preview.swatchHex}`
          }}
          title={preview.swatchHex}
        />
      ) : category === 'avatar_frame' && preview.swatchHex ? (
        <span
          className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] flex-shrink-0 bg-slate-900/70"
          style={{
            borderColor: preview.swatchHex,
            boxShadow: `0 0 6px ${preview.swatchHex}80`
          }}
          title={preview.swatchHex}
        >
          {preview.icon || ''}
        </span>
      ) : (
        <span className="text-sm leading-none flex-shrink-0">{preview.icon || REWARD_CATEGORY_META[category].icon}</span>
      )}

      <div className="min-w-0 flex flex-col">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold truncate">{label}</span>
          <span className="font-mono text-[10px] opacity-55">#{id}</span>
        </div>
        {!compact && (
          <span className="text-[10px] opacity-60 leading-tight">{subType}</span>
        )}
      </div>
    </div>
  );
};

export const AdminTitlesModal: React.FC<AdminTitlesModalProps> = ({
  isOpen,
  onClose,
  darkMode = false
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('levels');
  const [search, setSearch] = useState('');
  const [rewardTypeFilter, setRewardTypeFilter] = useState<'all' | RewardCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [levelStatusFilter, setLevelStatusFilter] = useState<LevelStatusFilter>('all');
  const [questLevelFilter, setQuestLevelFilter] = useState<number | 'all'>('all');
  const [questStatusFilter, setQuestStatusFilter] = useState<QuestStatusFilter>('all');
  const [selectedTitleCategory, setSelectedTitleCategory] = useState<string>('all');
  const [showCodeGuide, setShowCodeGuide] = useState(false);

  // Live-Aggregation aller Level, Quests, Titel & Kosmetik-Kataloge aus den echten Code-Definitionen
  const catalog = useMemo(() => buildProgressionCatalog(), [isOpen]);

  const titleCategories: Array<{ id: string; label: string; icon: string }> = [
    { id: 'all', label: 'Alle', icon: 'fa-list' },
    { id: 'level', label: 'Level & Stufen', icon: 'fa-layer-group' },
    { id: 'spiele', label: 'Spieleanzahl', icon: 'fa-dice' },
    { id: 'praezision', label: 'Präzision (Ø)', icon: 'fa-bullseye' },
    { id: 'schnaepse', label: 'Schnäpse', icon: 'fa-glass-whiskey' },
    { id: 'achievements', label: 'Achievements', icon: 'fa-trophy' }
  ];

  const availableQuestLevels = useMemo(() => {
    const lvSet = new Set<number>();
    catalog.quests.forEach(q => lvSet.add(q.quest.level));
    return Array.from(lvSet).sort((a, b) => a - b);
  }, [catalog]);

  // Gefilterte Level-Daten
  const filteredLevels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.levels.filter(lvl => {
      if (levelStatusFilter === 'multi' && !lvl.hasMultiDirectReward && !lvl.hasMultiSourceItem) {
        return false;
      }
      if (levelStatusFilter === 'has_free' && lvl.freeDirectCategories.length === 0) {
        return false;
      }
      if (levelStatusFilter === 'no_direct' && lvl.hasDirectItems) {
        return false;
      }

      if (rewardTypeFilter !== 'all') {
        const hasDirectCat = lvl.directByCategory[rewardTypeFilter].length > 0;
        const hasQuestCat = lvl.questByCategory[rewardTypeFilter].length > 0;
        if (!hasDirectCat && !hasQuestCat) return false;
      }

      if (!q) return true;

      const matchesEntry =
        lvl.entry.level.toString().includes(q) ||
        `level ${lvl.entry.level}`.includes(q) ||
        `lv. ${lvl.entry.level}`.includes(q) ||
        lvl.entry.rewardTitle.toLowerCase().includes(q) ||
        lvl.entry.rewardDescription.toLowerCase().includes(q) ||
        (lvl.entry.badgeText && lvl.entry.badgeText.toLowerCase().includes(q));

      const matchesDirectItems = lvl.directItems.some(
        it =>
          it.label.toLowerCase().includes(q) ||
          it.id.toLowerCase().includes(q) ||
          it.subType.toLowerCase().includes(q)
      );

      const matchesQuests = lvl.questsAtLevel.some(
        qr =>
          qr.quest.title.toLowerCase().includes(q) ||
          qr.quest.id.toLowerCase().includes(q) ||
          qr.rewards.some(r => r.label.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
      );

      return matchesEntry || matchesDirectItems || matchesQuests;
    });
  }, [catalog.levels, search, rewardTypeFilter, levelStatusFilter]);

  // Gefilterte Quest-Daten
  const filteredQuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.quests.filter(qr => {
      if (questLevelFilter !== 'all' && qr.quest.level !== questLevelFilter) return false;
      if (questStatusFilter === 'with_reward' && !qr.hasItemRewards) return false;
      if (questStatusFilter === 'xp_only' && qr.hasItemRewards) return false;
      if (questStatusFilter === 'multi' && !qr.isMultiReward && !qr.rewards.some(r => r.hasMultipleSources)) {
        return false;
      }

      if (rewardTypeFilter !== 'all' && qr.rewardsByCategory[rewardTypeFilter].length === 0) {
        return false;
      }

      if (!q) return true;

      return (
        qr.quest.title.toLowerCase().includes(q) ||
        qr.quest.id.toLowerCase().includes(q) ||
        (qr.quest.gameMode && qr.quest.gameMode.toLowerCase().includes(q)) ||
        (qr.quest.rewardDescription && qr.quest.rewardDescription.toLowerCase().includes(q)) ||
        qr.rewards.some(
          r =>
            r.label.toLowerCase().includes(q) ||
            r.id.toLowerCase().includes(q) ||
            REWARD_CATEGORY_META[r.category].label.toLowerCase().includes(q)
        )
      );
    });
  }, [catalog.quests, search, questLevelFilter, questStatusFilter, rewardTypeFilter]);

  // Gefilterte Spielertitel (kombiniert aus PLAYER_TITLES, LEVEL_REWARDS und LEVEL_QUESTS)
  const filteredTitles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.itemsByCategory.title.filter(item => {
      if (selectedTitleCategory !== 'all' && item.titleCategory !== selectedTitleCategory) {
        return false;
      }
      if (sourceFilter === 'level' && !item.sources.some(s => s.kind === 'level')) return false;
      if (sourceFilter === 'quest' && !item.sources.some(s => s.kind === 'quest')) return false;
      if (sourceFilter === 'multi' && !item.hasMultipleSources) return false;

      if (!q) return true;

      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.conditionSummary.toLowerCase().includes(q) ||
        item.sources.some(s => s.label.toLowerCase().includes(q) || (s.questId && s.questId.toLowerCase().includes(q)))
      );
    });
  }, [catalog.itemsByCategory.title, search, selectedTitleCategory, sourceFilter]);

  // Gefilterter Gesamtkatalog über alle 5 Belohnungsarten
  const filteredCatalogItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.items.filter(item => {
      if (rewardTypeFilter !== 'all' && item.category !== rewardTypeFilter) return false;
      if (sourceFilter === 'level' && !item.sources.some(s => s.kind === 'level')) return false;
      if (sourceFilter === 'quest' && !item.sources.some(s => s.kind === 'quest')) return false;
      if (sourceFilter === 'multi' && !item.hasMultipleSources) return false;

      if (!q) return true;

      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.subType.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.conditionSummary.toLowerCase().includes(q) ||
        REWARD_CATEGORY_META[item.category].label.toLowerCase().includes(q) ||
        item.sources.some(s => s.label.toLowerCase().includes(q) || (s.questId && s.questId.toLowerCase().includes(q)))
      );
    });
  }, [catalog.items, search, rewardTypeFilter, sourceFilter]);

  if (!isOpen) return null;

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearch('');
  };

  return (
    <div
      className="fixed inset-0 z-[950] flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
      <div
        className={`bw-modal-surface relative z-10 rounded-3xl p-4 sm:p-5 md:p-7 max-w-6xl w-full shadow-2xl space-y-4 border-2 max-h-[93vh] flex flex-col ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-gray-900'
        }`}
      >
        {/* Header */}
        <div className="flex justify-between items-center border-b pb-3.5 border-gray-500/20 flex-shrink-0 gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white text-lg shadow-sm flex-shrink-0"
              style={{ backgroundColor: BRAND_COLOR }}
            >
              <i className="fas fa-layer-group"></i>
            </div>
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-black uppercase tracking-tight truncate">
                Titel & Level-Progression verwalten
              </h3>
              <p className="text-xs opacity-65 truncate">
                Live aus Code-Katalogen: {catalog.stats.totalLevels} Level, {catalog.stats.totalQuests} Quests & {catalog.stats.totalItems} Belohnungen über {REWARD_CATEGORIES.length} Kategorien
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-bold text-lg flex-shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-500/20 gap-1 sm:gap-2 overflow-x-auto scrollbar-none flex-shrink-0">
          <button
            type="button"
            onClick={() => switchTab('levels')}
            className={`py-2.5 px-3 sm:px-4 font-black text-xs md:text-sm border-b-2 transition-all cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'levels'
                ? 'border-[#238183] text-[#238183]'
                : 'border-transparent opacity-60 hover:opacity-100'
            }`}
          >
            <i className="fas fa-chart-line"></i>
            <span>Level-Progression (1–{catalog.stats.maxLevel})</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#238183]/15 text-[#238183] font-bold">
              {catalog.stats.totalLevels} Stufen
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('quests')}
            className={`py-2.5 px-3 sm:px-4 font-black text-xs md:text-sm border-b-2 transition-all cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'quests'
                ? 'border-[#238183] text-[#238183]'
                : 'border-transparent opacity-60 hover:opacity-100'
            }`}
          >
            <i className="fas fa-scroll"></i>
            <span>Quest-Belohnungen</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#238183]/15 text-[#238183] font-bold">
              {catalog.stats.totalQuests}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('titles')}
            className={`py-2.5 px-3 sm:px-4 font-black text-xs md:text-sm border-b-2 transition-all cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'titles'
                ? 'border-[#238183] text-[#238183]'
                : 'border-transparent opacity-60 hover:opacity-100'
            }`}
          >
            <i className="fas fa-crown"></i>
            <span>Spielertitel</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#238183]/15 text-[#238183] font-bold">
              {catalog.stats.categoryCounts.title}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('catalog')}
            className={`py-2.5 px-3 sm:px-4 font-black text-xs md:text-sm border-b-2 transition-all cursor-pointer flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'catalog'
                ? 'border-[#238183] text-[#238183]'
                : 'border-transparent opacity-60 hover:opacity-100'
            }`}
          >
            <i className="fas fa-cubes"></i>
            <span>Belohnungs-Katalog</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#238183]/15 text-[#238183] font-bold">
              {catalog.stats.totalItems} Items
            </span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: LEVEL PROGRESSION */}
        {/* ========================================================================= */}
        {activeTab === 'levels' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            {/* Live Summary Banner */}
            <div className={`p-3.5 rounded-2xl border text-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 flex-shrink-0 ${
              darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="space-y-1">
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <span className="font-black text-teal-600 dark:text-teal-400 uppercase tracking-wide">
                    Live Single-Source-of-Truth
                  </span>
                  <span className="font-mono text-[11px] bg-black/10 dark:bg-white/10 px-2 py-0.5 rounded font-bold">
                    Kumuliert: 50 * (Level - 1) * Level
                  </span>
                </div>
                <p className="text-[11px] opacity-75">
                  Liest live aus <code className="font-mono font-bold">levelSystem.ts</code>, <code className="font-mono font-bold">titlesConfig.ts</code>, <code className="font-mono font-bold">nameTagConfig.ts</code>, <code className="font-mono font-bold">cosmeticsConfig.ts</code> & <code className="font-mono font-bold">questEvaluator.ts</code>.
                </p>
              </div>

              <div className="flex items-center space-x-4 flex-shrink-0 flex-wrap gap-y-2">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold opacity-60 block">Max Level</span>
                  <span className="text-sm font-black text-teal-600 dark:text-teal-400">
                    Stufe {catalog.stats.maxLevel}
                  </span>
                </div>
                <div className="h-7 w-px bg-gray-500/20"></div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold opacity-60 block">Gesamt-XP</span>
                  <span className="text-sm font-black text-amber-500">
                    {catalog.stats.maxCumulativeXp.toLocaleString('de-DE')} XP
                  </span>
                </div>
                <div className="h-7 w-px bg-gray-500/20"></div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold opacity-60 block">Mehrfach-Quellen</span>
                  <span className="text-sm font-black text-purple-500">
                    {catalog.stats.multiSourceCount} Items
                  </span>
                </div>
              </div>
            </div>

            {/* Filter & Suche */}
            <div className="space-y-2 flex-shrink-0">
              <div className="flex flex-col md:flex-row gap-2.5">
                <div className="relative flex-1">
                  <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 opacity-40 text-xs"></i>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Level, Belohnung, #ID oder Quest suchen..."
                    className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-[#238183] ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-gray-50 border-gray-300 text-gray-900'
                    }`}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-100 text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Status-Filter */}
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: 'Alle Stufen' },
                    { id: 'multi', label: 'Mehrfach-Belohnungen' },
                    { id: 'has_free', label: 'Mit freien Kategorien' },
                    { id: 'no_direct', label: 'Ohne Direkt-Items' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLevelStatusFilter(opt.id as LevelStatusFilter)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                        levelStatusFilter === opt.id
                          ? 'text-white border-transparent shadow-sm'
                          : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200')
                      }`}
                      style={levelStatusFilter === opt.id ? { backgroundColor: BRAND_COLOR } : {}}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Belohnungsart-Filter */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setRewardTypeFilter('all')}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    rewardTypeFilter === 'all'
                      ? 'text-white border-transparent'
                      : (darkMode ? 'bg-slate-800/70 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                  }`}
                  style={rewardTypeFilter === 'all' ? { backgroundColor: BRAND_COLOR } : {}}
                >
                  Alle Kategorien
                </button>
                {REWARD_CATEGORIES.map(catId => {
                  const meta = REWARD_CATEGORY_META[catId];
                  return (
                    <button
                      key={catId}
                      type="button"
                      onClick={() => setRewardTypeFilter(catId)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border flex items-center gap-1.5 ${
                        rewardTypeFilter === catId
                          ? 'text-white border-transparent'
                          : (darkMode ? 'bg-slate-800/70 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                      }`}
                      style={rewardTypeFilter === catId ? { backgroundColor: BRAND_COLOR } : {}}
                    >
                      <span>{meta.icon}</span>
                      <span>{meta.label}</span>
                      <span className="opacity-75 text-[10px]">({catalog.stats.categoryCounts[catId]})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Level-Liste */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {filteredLevels.length === 0 ? (
                <div className="text-center py-12 opacity-50 space-y-2">
                  <i className="fas fa-search text-3xl"></i>
                  <p className="text-sm font-bold">Keine passenden Level-Stufen gefunden.</p>
                </div>
              ) : (
                filteredLevels.map(lvl => {
                  const { entry } = lvl;
                  const isLevel1 = entry.level === 1;
                  const visibleCategories =
                    rewardTypeFilter === 'all' ? REWARD_CATEGORIES : [rewardTypeFilter];
                  const questsWithRewardsAtLevel = lvl.questsAtLevel.filter(q => q.hasItemRewards);
                  const xpOnlyQuestsAtLevel = lvl.questsAtLevel.filter(q => !q.hasItemRewards);

                  return (
                    <div
                      key={entry.level}
                      className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                        darkMode
                          ? 'bg-slate-800/40 border-slate-700/80'
                          : 'bg-gray-50/70 border-gray-200'
                      }`}
                    >
                      {/* Kopfzeile Level */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-gray-500/15">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <PlayerLevelBadge level={entry.level} size="md" />
                          <span className="text-base leading-none">{entry.icon}</span>
                          <span className="font-black text-xs sm:text-sm">{entry.rewardTitle}</span>
                          {lvl.hasMultiDirectReward && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/15 text-purple-500 border border-purple-500/30">
                              Multi-Belohnung ({lvl.directItems.length} direkt)
                            </span>
                          )}
                          {lvl.hasMultiSourceItem && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              Mehrfachzuordnung enthalten
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs font-mono flex-shrink-0">
                          <span className="opacity-75">
                            {isLevel1
                              ? 'Start (0 XP)'
                              : `+${entry.xpRequiredForLevel.toLocaleString('de-DE')} XP`}
                          </span>
                          <span className="font-black text-amber-500">
                            Σ {entry.cumulativeXp.toLocaleString('de-DE')} XP
                          </span>
                        </div>
                      </div>

                      {/* Aufschlüsselung nach den 5 Belohnungsarten (Direkt & Quest-Freischaltungen) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {visibleCategories.map(catId => {
                          const meta = REWARD_CATEGORY_META[catId];
                          const directList = lvl.directByCategory[catId];
                          const questList = lvl.questByCategory[catId];
                          const isEmpty = directList.length === 0 && questList.length === 0;

                          return (
                            <div
                              key={catId}
                              className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${
                                isEmpty
                                  ? (darkMode ? 'bg-slate-900/25 border-slate-800/70 opacity-60' : 'bg-white/40 border-slate-200/70 opacity-65')
                                  : (darkMode ? 'bg-slate-900/60 border-slate-700/70' : 'bg-white border-slate-200')
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border inline-flex items-center gap-1 ${meta.badgeClass}`}>
                                  <span>{meta.icon}</span>
                                  <span>{meta.label}</span>
                                </span>
                                {isEmpty ? (
                                  <span className="text-[10px] italic opacity-75">Noch frei</span>
                                ) : (
                                  <span className="text-[10px] font-bold opacity-70">
                                    {directList.length > 0 && `${directList.length} direkt`}
                                    {directList.length > 0 && questList.length > 0 && ' · '}
                                    {questList.length > 0 && `${questList.length} Quest`}
                                  </span>
                                )}
                              </div>

                              {!isEmpty && (
                                <div className="space-y-1.5 pt-0.5">
                                  {directList.map(item => (
                                    <div key={item.key} className="space-y-0.5">
                                      <RewardVisualBadge item={item} darkMode={darkMode} compact />
                                      {item.hasMultipleSources && (
                                        <div className="text-[10px] text-amber-500 font-bold pl-1">
                                          ⚠ Auch über: {item.sources.filter(s => !(s.kind === 'level' && s.level === entry.level)).map(s => s.label).join(', ')}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                  {questList.map(item => {
                                    const levelQuests = item.sources.filter(
                                      s => s.kind === 'quest' && s.level === entry.level
                                    );
                                    return (
                                      <div key={item.key} className="space-y-0.5">
                                        <RewardVisualBadge item={item} darkMode={darkMode} compact />
                                        <div className="text-[10px] opacity-70 pl-1 truncate" title={levelQuests.map(q => `${q.questTitle} (#${q.questId})`).join(', ')}>
                                          ↳ Quest: {levelQuests.map(q => q.questTitle || q.questId).join(', ')}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Fußzeile pro Level: Quests-Zusammenfassung & freie Kategorien */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[11px] opacity-80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {lvl.questsAtLevel.length > 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 border border-blue-500/20 font-bold">
                              {lvl.questsAtLevel.length} Quests auf Lv. {entry.level} ({questsWithRewardsAtLevel.length} mit Item-Belohnung, {xpOnlyQuestsAtLevel.length} nur XP)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400 border border-slate-500/20 font-semibold">
                              Keine Quests auf Stufe {entry.level} (reine Level-Stufe)
                            </span>
                          )}
                        </div>

                        {lvl.freeOverallCategories.length > 0 && (
                          <span className="text-[10px] opacity-75">
                            Komplett frei auf Lv. {entry.level}:{' '}
                            <strong className="font-bold">
                              {lvl.freeOverallCategories.map(c => REWARD_CATEGORY_META[c].shortLabel).join(', ')}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: QUEST-BELOHNUNGEN */}
        {/* ========================================================================= */}
        {activeTab === 'quests' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            {/* Quest Summary Banner */}
            <div className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 flex-shrink-0 ${
              darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="space-y-0.5">
                <div className="font-black text-teal-600 dark:text-teal-400 uppercase tracking-wide">
                  Alle Quests aus LEVEL_QUESTS (questEvaluator.ts)
                </div>
                <p className="text-[11px] opacity-75">
                  Zeigt für jede Quest das Freischalt-Level, XP-Belohnung sowie alle verknüpften Titel, Namenshintergründe & Rahmen – inklusive noch freier XP-only Quest-Slots.
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0 text-right">
                <div>
                  <span className="text-[10px] uppercase font-bold opacity-60 block">Mit Belohnung</span>
                  <span className="text-sm font-black text-emerald-500">{catalog.stats.questsWithRewards}</span>
                </div>
                <div className="h-7 w-px bg-gray-500/20"></div>
                <div>
                  <span className="text-[10px] uppercase font-bold opacity-60 block">Nur XP (frei)</span>
                  <span className="text-sm font-black text-slate-400">{catalog.stats.questsWithoutRewards}</span>
                </div>
              </div>
            </div>

            {/* Filter & Suche */}
            <div className="space-y-2 flex-shrink-0">
              <div className="flex flex-col md:flex-row gap-2.5">
                <div className="relative flex-1">
                  <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 opacity-40 text-xs"></i>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Quest-Name, #ID, Modus oder Belohnung suchen..."
                    className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-[#238183] ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-gray-50 border-gray-300 text-gray-900'
                    }`}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-100 text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Level-Auswahl */}
                <select
                  value={questLevelFilter}
                  onChange={(e) => setQuestLevelFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-white'
                      : 'bg-gray-50 border-gray-300 text-gray-900'
                  }`}
                >
                  <option value="all">Alle Quest-Level ({availableQuestLevels.length})</option>
                  {availableQuestLevels.map(lv => (
                    <option key={lv} value={lv}>
                      Ab Level {lv}
                    </option>
                  ))}
                </select>

                {/* Quest-Status */}
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: 'Alle' },
                    { id: 'with_reward', label: 'Mit Item-Belohnung' },
                    { id: 'xp_only', label: 'Nur XP (frei)' },
                    { id: 'multi', label: 'Mehrfach' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuestStatusFilter(opt.id as QuestStatusFilter)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                        questStatusFilter === opt.id
                          ? 'text-white border-transparent'
                          : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                      }`}
                      style={questStatusFilter === opt.id ? { backgroundColor: BRAND_COLOR } : {}}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Belohnungsart-Filter */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setRewardTypeFilter('all')}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer border ${
                    rewardTypeFilter === 'all'
                      ? 'text-white border-transparent'
                      : (darkMode ? 'bg-slate-800/70 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                  }`}
                  style={rewardTypeFilter === 'all' ? { backgroundColor: BRAND_COLOR } : {}}
                >
                  Alle Belohnungsarten
                </button>
                {REWARD_CATEGORIES.map(catId => {
                  const meta = REWARD_CATEGORY_META[catId];
                  return (
                    <button
                      key={catId}
                      type="button"
                      onClick={() => setRewardTypeFilter(catId)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer border flex items-center gap-1.5 ${
                        rewardTypeFilter === catId
                          ? 'text-white border-transparent'
                          : (darkMode ? 'bg-slate-800/70 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                      }`}
                      style={rewardTypeFilter === catId ? { backgroundColor: BRAND_COLOR } : {}}
                    >
                      <span>{meta.icon}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quest-Liste */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
              {filteredQuests.length === 0 ? (
                <div className="text-center py-12 opacity-50 space-y-2">
                  <i className="fas fa-search text-3xl"></i>
                  <p className="text-sm font-bold">Keine passenden Quests gefunden.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {filteredQuests.map(qr => {
                    const { quest, rewards } = qr;
                    return (
                      <div
                        key={quest.id}
                        className={`p-3.5 rounded-2xl border flex flex-col justify-between space-y-2.5 ${
                          darkMode
                            ? 'bg-slate-800/40 border-slate-700/80'
                            : 'bg-gray-50/70 border-gray-200'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <PlayerLevelBadge level={quest.level} size="sm" />
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30">
                                +{quest.xpReward} XP
                              </span>
                              {quest.gameMode && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/15 text-blue-500 border border-blue-500/30">
                                  {quest.gameMode}
                                </span>
                              )}
                              {qr.isMultiReward && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/15 text-purple-500 border border-purple-500/30">
                                  Multi-Belohnung ({rewards.length})
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] opacity-55 px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                              #{quest.id}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm font-black leading-snug">{quest.title}</p>
                          <p className="text-[11px] opacity-65 font-mono">
                            Metrik: {quest.metric} · Ziel: {qr.targetCount}
                            {quest.threshold !== undefined ? ` (Schwelle: ${quest.threshold})` : ''}
                          </p>
                        </div>

                        <div className={`pt-2.5 border-t space-y-1.5 ${
                          darkMode ? 'border-slate-700/60' : 'border-gray-200'
                        }`}>
                          {!qr.hasItemRewards ? (
                            <div className="flex items-center justify-between text-[11px] opacity-65">
                              <span className="italic">Keine Titel-/Kosmetik-Belohnung verknüpft (nur XP)</span>
                              <span className="px-2 py-0.5 rounded bg-slate-500/15 font-bold text-[10px]">
                                Slot frei
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {rewards.map(item => (
                                <div key={item.key} className="flex flex-col gap-1">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <RewardVisualBadge item={item} darkMode={darkMode} compact />
                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${REWARD_CATEGORY_META[item.category].badgeClass}`}>
                                      {REWARD_CATEGORY_META[item.category].label}
                                    </span>
                                  </div>
                                  {item.hasMultipleSources && (
                                    <span className="text-[10px] text-amber-500 font-bold">
                                      ⚠ Mehrfachzuordnung: {item.sources.map(s => s.label).join(' • ')}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: SPIELERTITEL (AGGREGIERT AUS TITLESCONFIG, LEVEL_REWARDS & QUESTS) */}
        {/* ========================================================================= */}
        {activeTab === 'titles' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            <div className="space-y-2.5 flex-shrink-0">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 opacity-40 text-xs"></i>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Titel nach Name, #ID, Level oder Quest filtern..."
                    className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-[#238183] ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-gray-50 border-gray-300 text-gray-900'
                    }`}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-100 text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Quellen-Filter */}
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: 'Alle Quellen' },
                    { id: 'level', label: 'Level' },
                    { id: 'quest', label: 'Quests' },
                    { id: 'multi', label: 'Mehrfach' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSourceFilter(opt.id as SourceFilter)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                        sourceFilter === opt.id
                          ? 'text-white border-transparent'
                          : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                      }`}
                      style={sourceFilter === opt.id ? { backgroundColor: BRAND_COLOR } : {}}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowCodeGuide(!showCodeGuide)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer ${
                    showCodeGuide
                      ? 'bg-teal-500/20 border-teal-500 text-teal-400'
                      : (darkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-gray-100 border-gray-300 hover:bg-gray-200')
                  }`}
                >
                  <i className="fas fa-code"></i>
                  <span>{showCodeGuide ? 'Quellen ausblenden' : 'Code-Quellen'}</span>
                </button>
              </div>

              {/* Themen-Filter */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                {titleCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedTitleCategory(cat.id)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center space-x-1.5 cursor-pointer ${
                      selectedTitleCategory === cat.id
                        ? 'text-white shadow-sm'
                        : (darkMode ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700')
                    }`}
                    style={selectedTitleCategory === cat.id ? { backgroundColor: BRAND_COLOR } : {}}
                  >
                    <i className={`fas ${cat.icon} text-[10px]`}></i>
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {showCodeGuide && (
              <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 animate-in fade-in flex-shrink-0 ${
                darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-teal-50/80 border-teal-200'
              }`}>
                <div className="flex items-center space-x-2 font-black uppercase text-teal-500 tracking-wider">
                  <i className="fas fa-database"></i>
                  <span>Dynamische Titel-Quellen (Live-Aggregation)</span>
                </div>
                <p className="opacity-80 leading-relaxed">
                  Alle angezeigten Spielertitel werden automatisch aus <code className="font-mono bg-black/15 dark:bg-white/10 px-1 rounded">PLAYER_TITLES</code> (<code className="font-mono">titlesConfig.ts</code>), <code className="font-mono bg-black/15 dark:bg-white/10 px-1 rounded">LEVEL_REWARDS</code> (<code className="font-mono">levelSystem.ts</code>) und <code className="font-mono bg-black/15 dark:bg-white/10 px-1 rounded">LEVEL_QUESTS.titleReward</code> (<code className="font-mono">questEvaluator.ts</code>) zusammengeführt.
                </p>
              </div>
            )}

            {/* Titel-Karten */}
            <div className="flex-1 overflow-y-auto pr-1">
              {filteredTitles.length === 0 ? (
                <div className="text-center py-12 opacity-50 space-y-2">
                  <i className="fas fa-search text-3xl"></i>
                  <p className="text-sm font-bold">Keine passenden Titel gefunden.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTitles.map((item) => (
                    <div
                      key={item.key}
                      className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-2.5 ${
                        darkMode
                          ? 'bg-slate-800/40 border-slate-700/80 hover:border-slate-600'
                          : 'bg-gray-50/70 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <PlayerTitleBadge title={item.label} size="md" />
                          <div className="flex items-center gap-1.5">
                            {item.inPlayerTitlesConfig ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-bold border border-emerald-500/25">
                                PLAYER_TITLES
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-400 font-bold border border-slate-500/25">
                                Dynamisch (Level/Quest)
                              </span>
                            )}
                            <span className="font-mono text-[10px] opacity-55 px-2 py-0.5 rounded-md bg-black/10 dark:bg-white/10">
                              #{item.id}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs opacity-75 font-medium leading-snug">
                          {item.description}
                        </p>
                      </div>

                      <div className={`pt-2 border-t text-[11px] space-y-1.5 ${
                        darkMode ? 'border-slate-700/60' : 'border-gray-200'
                      }`}>
                        <div className="flex flex-wrap gap-1.5">
                          {item.sources.map((src, idx) => (
                            <span
                              key={`${src.kind}-${src.level}-${src.questId || idx}`}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                src.kind === 'level'
                                  ? 'bg-teal-500/15 text-teal-500 border-teal-500/30'
                                  : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
                              }`}
                            >
                              {src.label}
                              {src.questId ? ` (#${src.questId})` : ''}
                            </span>
                          ))}
                          {item.hasMultipleSources && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              Mehrfachzuordnung
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[10px] opacity-55">
                          <span className="truncate">{item.codeOrigins.join(' · ')}</span>
                          <span className="uppercase font-black tracking-wider whitespace-nowrap">
                            {item.titleCategory || 'level'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: GESAMTER BELOHNUNGS-KATALOG (ALLE 5 KATEGORIEN) */}
        {/* ========================================================================= */}
        {activeTab === 'catalog' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            {/* Kategorie-Übersicht */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 flex-shrink-0">
              {REWARD_CATEGORIES.map(catId => {
                const meta = REWARD_CATEGORY_META[catId];
                const isSelected = rewardTypeFilter === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => setRewardTypeFilter(isSelected ? 'all' : catId)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#238183] border-[#238183]'
                        : (darkMode ? 'bg-slate-800/50 border-slate-700 hover:bg-slate-800' : 'bg-slate-50 border-slate-200 hover:bg-slate-100')
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>{meta.icon}</span>
                      <span className="text-sm">{catalog.stats.categoryCounts[catId]}</span>
                    </div>
                    <div className="text-[11px] font-bold truncate pt-0.5">{meta.label}</div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSourceFilter(sourceFilter === 'multi' ? 'all' : 'multi')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  sourceFilter === 'multi'
                    ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-500/10'
                    : (darkMode ? 'bg-slate-800/50 border-slate-700 hover:bg-slate-800' : 'bg-slate-50 border-slate-200 hover:bg-slate-100')
                }`}
              >
                <div className="flex items-center justify-between text-xs font-black text-amber-500">
                  <span>⚠</span>
                  <span className="text-sm">{catalog.stats.multiSourceCount}</span>
                </div>
                <div className="text-[11px] font-bold truncate pt-0.5">Mehrfachzuordnung</div>
              </button>
            </div>

            {/* Suche & Filter */}
            <div className="flex flex-col md:flex-row gap-2.5 flex-shrink-0">
              <div className="relative flex-1">
                <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 opacity-40 text-xs"></i>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Belohnung nach Name, #ID, Subtyp, Level oder Quest durchsuchen..."
                  className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-[#238183] ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-white'
                      : 'bg-gray-50 border-gray-300 text-gray-900'
                  }`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 hover:opacity-100 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Filter nach Quelle */}
              <div className="flex gap-1.5 flex-wrap">
                {[
                  { id: 'all', label: 'Alle Quellen' },
                  { id: 'level', label: 'Level' },
                  { id: 'quest', label: 'Quests' },
                  { id: 'multi', label: 'Mehrfach' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSourceFilter(opt.id as SourceFilter)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                      sourceFilter === opt.id
                        ? 'text-white border-transparent'
                        : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-gray-100 border-gray-200 text-gray-700')
                    }`}
                    style={sourceFilter === opt.id ? { backgroundColor: BRAND_COLOR } : {}}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Item-Katalog Grid */}
            <div className="flex-1 overflow-y-auto pr-1">
              {filteredCatalogItems.length === 0 ? (
                <div className="text-center py-12 opacity-50 space-y-2">
                  <i className="fas fa-search text-3xl"></i>
                  <p className="text-sm font-bold">Keine passenden Belohnungen gefunden.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredCatalogItems.map(item => {
                    const meta = REWARD_CATEGORY_META[item.category];
                    return (
                      <div
                        key={item.key}
                        className={`p-3.5 rounded-2xl border flex flex-col justify-between space-y-2.5 ${
                          item.hasMultipleSources
                            ? (darkMode ? 'bg-amber-950/15 border-amber-500/40' : 'bg-amber-50/70 border-amber-300')
                            : (darkMode ? 'bg-slate-800/40 border-slate-700/80' : 'bg-gray-50/70 border-gray-200')
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <RewardVisualBadge item={item} darkMode={darkMode} />
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${meta.badgeClass}`}>
                                {meta.icon} {meta.label}
                              </span>
                              {item.hasMultipleSources && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/20 text-amber-500 border border-amber-500/40">
                                  Mehrfach ({item.sources.length})
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="text-xs opacity-75 leading-snug">{item.description}</p>
                        </div>

                        <div className={`pt-2 border-t space-y-1.5 ${
                          darkMode ? 'border-slate-700/60' : 'border-gray-200'
                        }`}>
                          <div className="flex flex-wrap gap-1.5">
                            {item.sources.map((src, idx) => (
                              <span
                                key={`${src.kind}-${src.level}-${src.questId || idx}`}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  src.kind === 'level'
                                    ? 'bg-teal-500/15 text-teal-500 border-teal-500/30'
                                    : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
                                }`}
                              >
                                {src.label}
                                {src.questId ? ` (#${src.questId})` : ''}
                              </span>
                            ))}
                          </div>
                          <div className="text-[10px] opacity-55 font-mono truncate">
                            Quelle: {item.codeOrigins.join(' · ')}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-between items-center pt-2 border-t border-gray-500/20 text-xs opacity-70 flex-shrink-0">
          <span>
            {activeTab === 'levels' &&
              `${filteredLevels.length} von ${catalog.stats.totalLevels} Level-Stufen angezeigt`}
            {activeTab === 'quests' &&
              `${filteredQuests.length} von ${catalog.stats.totalQuests} Quests angezeigt`}
            {activeTab === 'titles' &&
              `${filteredTitles.length} von ${catalog.stats.categoryCounts.title} Titeln angezeigt`}
            {activeTab === 'catalog' &&
              `${filteredCatalogItems.length} von ${catalog.stats.totalItems} Belohnungen angezeigt`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border font-bold hover:opacity-100 cursor-pointer"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminTitlesModal;
