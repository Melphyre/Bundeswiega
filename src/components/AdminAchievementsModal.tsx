import React, { useState, useMemo, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import {
  AdminAchievement,
  AchievementRarity,
  CATEGORY_LABELS,
  UnknownDbAchievementEntry,
  loadAdminAchievements,
  fetchUnknownDatabaseAchievementIds,
  getRarityBadgeProps,
} from '../services/achievementAdminService';
import { BRAND_COLOR } from '../constants';
import AchievementBadge from './AchievementBadge';

interface AdminAchievementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  darkMode: boolean;
  isAdmin?: boolean;
  isTestUser?: boolean;
}

export const AdminAchievementsModal: React.FC<AdminAchievementsModalProps> = ({
  isOpen,
  onClose,
  darkMode,
  isAdmin = false,
  isTestUser = false,
}) => {
  const isProtectedTestMode = isTestUser && !isAdmin;
  const [achievements, setAchievements] = useState<AdminAchievement[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRarity, setSelectedRarity] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Rein lesende Warnliste unbekannter achievement_ids aus public.achievements
  const [unknownCheckLoading, setUnknownCheckLoading] = useState(false);
  const [unknownCheckError, setUnknownCheckError] = useState<string | null>(null);
  const [unknownIds, setUnknownIds] = useState<UnknownDbAchievementEntry[]>([]);
  const [checkedDbRows, setCheckedDbRows] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAchievements(loadAdminAchievements());

    if (!isAdmin) {
      setUnknownCheckLoading(false);
      setUnknownCheckError(null);
      setUnknownIds([]);
      setCheckedDbRows(null);
      return;
    }

    let cancelled = false;
    setUnknownCheckLoading(true);
    setUnknownCheckError(null);

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data?.session?.access_token;
        const res = await fetchUnknownDatabaseAchievementIds(token);
        if (cancelled) return;
        if (res.success) {
          setUnknownIds(res.unknownIds || []);
          setCheckedDbRows(typeof res.totalRows === 'number' ? res.totalRows : 0);
        } else {
          setUnknownCheckError(res.error || 'Prüfung fehlgeschlagen.');
        }
      } catch (err: any) {
        if (!cancelled) {
          setUnknownCheckError(err?.message || 'Prüfung fehlgeschlagen.');
        }
      } finally {
        if (!cancelled) setUnknownCheckLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, isAdmin]);

  const filteredAchievements = useMemo(() => {
    return achievements.filter((ach) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchTitle = ach.title.toLowerCase().includes(query);
        const matchDesc = ach.description.toLowerCase().includes(query);
        const matchId = ach.id.toLowerCase().includes(query);
        const matchCond = ach.condition.toLowerCase().includes(query);
        if (!matchTitle && !matchDesc && !matchId && !matchCond) {
          return false;
        }
      }
      if (selectedRarity !== 'all' && ach.rarity !== selectedRarity) {
        return false;
      }
      if (selectedCategory !== 'all' && ach.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [achievements, searchQuery, selectedRarity, selectedCategory]);

  const rarityCounts = useMemo(() => {
    const counts = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
    achievements.forEach((a) => {
      if (counts[a.rarity] !== undefined) counts[a.rarity]++;
    });
    return counts;
  }, [achievements]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[800] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
      <div
        className={`bw-modal-surface relative z-10 w-full max-w-6xl rounded-t-3xl md:rounded-3xl flex flex-col max-h-[94dvh] shadow-2xl border ${
          darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-gray-300 text-gray-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 md:p-6 border-b border-gray-500/20 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-xl shadow-inner border border-amber-500/30">
              🏆
            </div>
            <div>
              <h3 className="text-lg md:text-xl font-black flex items-center space-x-2 text-amber-400 flex-wrap gap-y-1">
                <span>Achievements Übersicht</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-500/20 text-slate-300 border border-slate-500/30 font-bold uppercase tracking-wider">
                  Nur lesend
                </span>
                {isProtectedTestMode && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-400/30 font-bold">
                    🧪 Test-Ansicht
                  </span>
                )}
              </h3>
              <p className="text-xs opacity-60 font-medium mt-0.5">
                {achievements.length} Errungenschaften aus dem Code-Katalog (Single Source of Truth)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-gray-500/10 hover:bg-gray-500/20 text-xl font-bold cursor-pointer transition-all"
            title="Schließen"
          >
            ✕
          </button>
        </div>

        {/* Warnliste unbekannter DB-IDs (nur Admin, rein lesend) */}
        {isAdmin && (
          <div className="mx-4 md:mx-6 mt-4 flex-shrink-0">
            {unknownCheckLoading ? (
              <div className="p-3 rounded-xl border border-slate-500/30 bg-slate-500/10 text-xs flex items-center gap-2 opacity-75">
                <i className="fas fa-circle-notch fa-spin" />
                <span>Prüfe Datenbank auf unbekannte achievement_ids…</span>
              </div>
            ) : unknownCheckError ? (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs flex items-center gap-2">
                <i className="fas fa-exclamation-circle" />
                <span>DB-ID-Prüfung nicht verfügbar: {unknownCheckError}</span>
              </div>
            ) : unknownIds.length === 0 ? (
              <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs flex items-center gap-2">
                <i className="fas fa-check-circle" />
                <span>
                  Alle {checkedDbRows ?? 0} Zeilen in <span className="font-mono">public.achievements</span> nutzen bekannte Code-IDs (0 unbekannt).
                </span>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs space-y-2">
                <div className="font-black flex items-center gap-2">
                  <i className="fas fa-exclamation-triangle" />
                  <span>
                    Warnung: {unknownIds.length} unbekannte achievement_id(s) in der Datenbank gefunden
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unknownIds.map((entry) => (
                    <span
                      key={entry.id}
                      className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-rose-950/60 border border-rose-500/40"
                    >
                      {entry.id} ({entry.count})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filters and Search Toolbar */}
        <div className="p-4 md:p-6 pb-4 border-b border-gray-500/20 flex-shrink-0 space-y-3 bg-black/5 dark:bg-white/5 mt-2">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none"></i>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Suche nach Name, Beschreibung, Trigger oder ID..."
                className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Dropdown */}
            <div className="flex items-center space-x-2">
              <label className="text-xs font-bold opacity-60 uppercase whitespace-nowrap">Kategorie:</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className={`py-2 px-3 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                }`}
              >
                <option value="all">Alle Kategorien ({achievements.length})</option>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                  const count = achievements.filter((a) => a.category === key).length;
                  return (
                    <option key={key} value={key}>
                      {label} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Rarity Filter Chips */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 pt-1 scrollbar-thin">
            <span className="text-xs font-bold opacity-60 uppercase mr-1 whitespace-nowrap">Rarität:</span>
            <button
              type="button"
              onClick={() => setSelectedRarity('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all whitespace-nowrap cursor-pointer ${
                selectedRarity === 'all'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                  : darkMode
                    ? 'bg-slate-800/80 border-slate-700 text-gray-300 hover:bg-slate-700'
                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-100'
              }`}
            >
              Alle ({achievements.length})
            </button>
            {(['common', 'uncommon', 'rare', 'epic', 'legendary'] as AchievementRarity[]).map((rarity) => {
              const count = rarityCounts[rarity];
              const badge = getRarityBadgeProps(rarity);
              const isActive = selectedRarity === rarity;
              return (
                <button
                  key={rarity}
                  type="button"
                  onClick={() => setSelectedRarity(rarity)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all whitespace-nowrap flex items-center space-x-1.5 cursor-pointer ${
                    isActive
                      ? 'ring-2 ring-amber-400 font-black ' + badge.badgeClass
                      : badge.badgeClass + ' opacity-75 hover:opacity-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${badge.dotColor}`}></span>
                  <span>{badge.label}</span>
                  <span className="opacity-60 text-[10px]">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content: Table & Cards (rein lesend) */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-24 space-y-3">
          <div className="flex items-center justify-between text-xs opacity-60 font-semibold px-1 pb-1">
            <span>Zeige {filteredAchievements.length} von {achievements.length} Achievements</span>
            <span>Quelle: Code-Liste</span>
          </div>

          {filteredAchievements.length === 0 ? (
            <div className={`p-12 text-center rounded-2xl border ${darkMode ? 'bg-slate-800/40 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
              <div className="text-4xl mb-3">🔍</div>
              <p className="font-bold text-base mb-1">Keine Achievements gefunden</p>
              <p className="text-xs opacity-60">Versuche die Suchbegriffe oder Filter anzupassen.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedRarity('all');
                  setSelectedCategory('all');
                }}
                className="mt-4 px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-all cursor-pointer"
              >
                Filter zurücksetzen
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block rounded-2xl border border-gray-500/20 overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs border-collapse">
                  <thead
                    className={`border-b border-gray-500/20 uppercase tracking-wider font-black text-[11px] ${
                      darkMode ? 'bg-slate-800/80 text-gray-300' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    <tr>
                      <th className="p-3.5 pl-4 w-[240px]">Icon &amp; Name</th>
                      <th className="p-3.5">Beschreibung</th>
                      <th className="p-3.5 w-[260px]">Auslöse-Logik (Bedingung)</th>
                      <th className="p-3.5 w-[130px]">Rarität</th>
                      <th className="p-3.5 pr-4 w-[150px]">Kategorie</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y border-gray-500/10 ${darkMode ? 'divide-slate-800/80' : 'divide-gray-200'}`}>
                    {filteredAchievements.map((ach) => {
                      const badge = getRarityBadgeProps(ach.rarity);
                      return (
                        <tr
                          key={ach.id}
                          className={`transition-colors ${darkMode ? 'hover:bg-slate-800/40' : 'hover:bg-gray-50'}`}
                        >
                          <td className="p-3.5 pl-4">
                            <div className="flex items-center space-x-2.5">
                              <span className="flex-shrink-0 flex items-center justify-center">
                                <AchievementBadge
                                  achievementId={ach.id}
                                  rarity={ach.rarity}
                                  className="w-10 h-10"
                                  fallbackEmoji={ach.icon}
                                />
                              </span>
                              <div className="min-w-0">
                                <div className="font-black text-sm truncate">{ach.title}</div>
                                <div className="font-mono text-[10px] opacity-40 truncate">
                                  id: {ach.id}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="p-3.5">
                            <p className="opacity-90 leading-relaxed max-w-sm">
                              {ach.description}
                            </p>
                            {ach.earnedTogether && (
                              <span className="inline-flex items-center space-x-1 mt-1 text-[10px] font-bold text-indigo-400 opacity-80">
                                <i className="fas fa-user-friends text-[9px]"></i>
                                <span>Zusammen errungen</span>
                              </span>
                            )}
                          </td>

                          <td className="p-3.5">
                            <div
                              className={`p-2 rounded-lg font-mono text-[11px] border leading-tight break-all ${
                                darkMode
                                  ? 'bg-slate-950/70 border-slate-800 text-emerald-400'
                                  : 'bg-gray-100 border-gray-300 text-emerald-700'
                              }`}
                            >
                              {ach.condition}
                            </div>
                          </td>

                          <td className="p-3.5">
                            <span
                              className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border ${badge.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dotColor}`}></span>
                              <span>{badge.label}</span>
                            </span>
                          </td>

                          <td className="p-3.5 pr-4">
                            <span className="text-xs opacity-75 font-semibold">
                              {ach.categoryLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {filteredAchievements.map((ach) => {
                  const badge = getRarityBadgeProps(ach.rarity);
                  return (
                    <div
                      key={ach.id}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center space-x-2.5">
                          <span className="flex items-center justify-center shrink-0">
                            <AchievementBadge
                              achievementId={ach.id}
                              rarity={ach.rarity}
                              className="w-11 h-11"
                              fallbackEmoji={ach.icon}
                            />
                          </span>
                          <div>
                            <div className="font-black text-base">{ach.title}</div>
                            <span className="font-mono text-[10px] opacity-40">id: {ach.id}</span>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black border flex-shrink-0 ${badge.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dotColor}`}></span>
                          <span>{badge.label}</span>
                        </span>
                      </div>

                      <p className="text-xs opacity-90 leading-relaxed">{ach.description}</p>

                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase opacity-60">Auslöse-Bedingung:</span>
                        <div
                          className={`p-2 rounded-lg font-mono text-[11px] border leading-tight break-all ${
                            darkMode
                              ? 'bg-slate-950/70 border-slate-800 text-emerald-400'
                              : 'bg-gray-100 border-gray-300 text-emerald-700'
                          }`}
                        >
                          {ach.condition}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-gray-500/10">
                        <span className="text-[11px] opacity-60 font-semibold">{ach.categoryLabel}</span>
                        {ach.earnedTogether && (
                          <span className="text-[10px] font-bold text-indigo-400">Zusammen errungen</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 md:p-5 border-t border-gray-500/20 flex-shrink-0 flex items-center justify-between bg-black/5 dark:bg-white/5">
          <div className="text-xs opacity-60 font-medium hidden sm:block">
            Anzeige erfolgt rein lesend aus <span className="font-mono">MASTER_ACHIEVEMENTS_DEFINITIONS</span>.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-white font-bold text-xs cursor-pointer shadow hover:opacity-90 transition-all"
            style={{ backgroundColor: BRAND_COLOR }}
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminAchievementsModal;
