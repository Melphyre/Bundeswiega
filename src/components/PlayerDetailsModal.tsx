import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { GAME_MODE_META, matchesGameMode, normalizeGameMode, parseRecords } from '../constants';
import { calculateLevelFromXp } from '../utils/levelSystem';
import { PlayerAvatar } from './PlayerAvatar';
import { StandardPodiumBadge } from './StandardPodiumBadge';
import { usePlayerStandardPodium } from '../contexts/StandardPodiumContext';
import { PlayerNameTag } from './PlayerNameTag';
import { PlayerLevelBadge } from './PlayerLevelBadge';
import PlayerTitleBadge from './PlayerTitleBadge';
import { Friend, ParsedRecord } from '../../types';
import { getAchievementMeta } from '../achievementsData';
import AchievementBadge from './AchievementBadge';
import { groundAndDeduplicatePlayerAchievements } from '../utils/achievementGrounding';
import { sendFriendRequest, acceptFriendRequest } from '../services/friendService';
import { isTestRoleUser } from '../utils/roleUtils';

export type GameModeContextTab = 'Standard' | 'Standardspiel' | '1v1' | 'Speedwiegen' | 'Teamwiegen';

export interface PlayerDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string | null;
  activeTab?: GameModeContextTab;
  initialSubTab?: 'overview' | 'history' | 'achievements';
  darkMode: boolean;
  recordsData: any[][] | null;
  supabaseUser?: any;
  friends?: Friend[];
  clerkUsers?: any[];
  playerGuildInfo?: { name: string; tag: string; logoUrl?: string; role?: string } | null;
  getPlayerAvatarUrl: (name: string) => string;
  getPlayerAvatarFrame: (name: string) => string | undefined;
  getPlayerTitle: (name: string) => string | undefined;
  getPlayerNameBgColor: (name: string) => string | undefined;
  getPlayerLevel: (name: string) => number;
  isPlayerGuest: (name: string) => boolean;
  getPlayerXp: (name: string) => number;
  isAdmin?: boolean;
  onSelectPlayer?: (name: string) => void;
  onFriendStatusChanged?: () => void;
}

export interface TeamMemberStat {
  name: string;
  userId?: string;
  avatarUrl?: string;
  avatarFrame?: string;
  level?: number;
  title?: string;
  nameBgColor?: string;
  gamesCount: number;
  avgAbstand: number;
  avgSchnaepse: number;
  avgTotal: number;
  bestAbstand: number;
}

export const PlayerDetailsModal: React.FC<PlayerDetailsModalProps> = ({
  isOpen,
  onClose,
  playerName,
  activeTab = 'Standard',
  initialSubTab = 'overview',
  darkMode,
  recordsData,
  supabaseUser,
  friends = [],
  clerkUsers = [],
  playerGuildInfo,
  getPlayerAvatarUrl,
  getPlayerAvatarFrame,
  getPlayerTitle,
  getPlayerNameBgColor,
  getPlayerLevel,
  isPlayerGuest,
  getPlayerXp,
  isAdmin = false,
  onSelectPlayer,
  onFriendStatusChanged
}) => {
  // Normalize initial mode
  const normalizedInitialMode = useMemo<'Standard' | '1v1' | 'Speedwiegen' | 'Teamwiegen'>(() => {
    if (activeTab === '1v1') return '1v1';
    if (activeTab === 'Speedwiegen') return 'Speedwiegen';
    if (activeTab === 'Teamwiegen') return 'Teamwiegen';
    return 'Standard';
  }, [activeTab]);

  const [currentModeTab, setCurrentModeTab] = useState<'Standard' | '1v1' | 'Speedwiegen' | 'Teamwiegen'>(normalizedInitialMode);
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'history' | 'achievements'>(initialSubTab || 'overview');
  const [isFullscreenAvatar, setIsFullscreenAvatar] = useState(false);

  // Teamwiegen team members state
  const [teamMembers, setTeamMembers] = useState<TeamMemberStat[]>([]);
  const [teamMembersLoading, setTeamMembersLoading] = useState(false);
  const [teamGamesCount, setTeamGamesCount] = useState(0);

  // Sync mode and subtab whenever activeTab, playerName, or initialSubTab changes
  useEffect(() => {
    setCurrentModeTab(normalizedInitialMode);
    setActiveSubTab(initialSubTab || 'overview');
  }, [normalizedInitialMode, playerName, initialSubTab]);

  // DB Achievements & Games state (primär anhand user_id abrufen, mit Gast-Fallback)
  const [dbAchievements, setDbAchievements] = useState<any[]>([]);
  const [dbAchievementsLoaded, setDbAchievementsLoaded] = useState<boolean>(false);
  const [selectedAchRarity, setSelectedAchRarity] = useState<string>('all');
  const [achSearchQuery, setAchSearchQuery] = useState<string>('');
  const [resolvedTargetProfile, setResolvedTargetProfile] = useState<{ id: string; username: string; role?: string; isTestUser?: boolean } | null>(null);
  const [relationStatus, setRelationStatus] = useState<'none' | 'accepted' | 'outgoing_pending' | 'incoming_pending'>('none');
  const [incomingFriendshipId, setIncomingFriendshipId] = useState<string | null>(null);
  const [friendActionLoading, setFriendActionLoading] = useState<boolean>(false);
  const [friendActionFeedback, setFriendActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Direkte Abfrage aus der game_results Tabelle (primär anhand user_id, fallback für Gäste ohne user_id)
  const [dbPlayerGames, setDbPlayerGames] = useState<any[]>([]);

  useEffect(() => {
    if (!isOpen || !playerName) {
      setDbAchievements([]);
      setDbAchievementsLoaded(false);
      setDbPlayerGames([]);
      setResolvedTargetProfile(null);
      return;
    }
    let isMounted = true;

    async function resolveUserIdAndLoadData() {
      const cleanName = playerName!.trim();
      const targetLower = cleanName.toLowerCase();

      // 1. user_id lokal aus vorhandenen Account-Listen ermitteln
      let uid: string | null = null;
      let resolvedUsername = cleanName;
      let resolvedRole = '';

      if (supabaseUser?.id && ((supabaseUser.user_metadata?.username || '').trim().toLowerCase() === targetLower || (supabaseUser.email || '').trim().toLowerCase() === targetLower)) {
        uid = supabaseUser.id;
        resolvedUsername = (supabaseUser.user_metadata?.username || cleanName).trim();
        resolvedRole = typeof supabaseUser.profileRole === 'string' ? supabaseUser.profileRole : '';
      } else {
        const clerkMatch = clerkUsers.find(
          (u: any) =>
            (u?.name && String(u.name).trim().toLowerCase() === targetLower) ||
            (u?.username && String(u.username).trim().toLowerCase() === targetLower)
        );
        if (clerkMatch?.id) {
          uid = clerkMatch.id;
          resolvedUsername = (clerkMatch.username || clerkMatch.name || cleanName).trim();
          resolvedRole = typeof clerkMatch.role === 'string' ? clerkMatch.role : '';
        } else {
          const friendMatch = friends.find(
            (f) => f?.name?.trim().toLowerCase() === targetLower || f?.id === targetLower
          );
          if (friendMatch?.id) {
            uid = friendMatch.id;
            resolvedUsername = friendMatch.name || cleanName;
            resolvedRole = friendMatch.isTestUser ? 'test' : (friendMatch.role || '');
          }
        }
      }

      // 2. Fallback / Rollenprüfung: direkt in profiles nach aktuellem username oder id suchen
      if (!uid || !resolvedRole) {
        try {
          const profQuery = supabase
            .from('profiles')
            .select('id, username, role');
          const { data: profData } = uid
            ? await profQuery.eq('id', uid).maybeSingle()
            : await profQuery.ilike('username', cleanName).maybeSingle();
          if (profData?.id) {
            uid = profData.id;
            resolvedUsername = profData.username || cleanName;
            if (typeof profData.role === 'string') {
              resolvedRole = profData.role;
            }
          }
        } catch (err) {
          console.warn('Could not resolve profile id for player:', err);
        }
      }

      const targetIsTest = isTestRoleUser(resolvedRole);
      if (isMounted) {
        setResolvedTargetProfile(uid ? { id: uid, username: resolvedUsername, role: resolvedRole, isTestUser: targetIsTest } : null);
      }

      // Test-Profile für reguläre Nicht-Admin-Nutzer (außer eigenes Profil) nicht mit Daten befüllen
      if (targetIsTest && !isAdmin && uid !== supabaseUser?.id) {
        if (isMounted) {
          setDbAchievements([]);
          setDbAchievementsLoaded(true);
          setDbPlayerGames([]);
        }
        return;
      }

      // 3. Achievements & Spielhistorie anhand user_id abrufen (Gast-Einträge ohne user_id über player_name; earned_with wird ignoriert)
      try {
        if (uid) {
          const [achByUidRes, gamesByUidRes, gamesGuestRes, gamesTeamRes] = await Promise.all([
            supabase
              .from('achievements')
              .select('id, user_id, achievement_id, title, description, icon, rarity, game_mode, date, created_at, player_name, earned_together')
              .eq('user_id', uid)
              .range(0, 9999),
            supabase
              .from('game_results')
              .select('*')
              .eq('user_id', uid)
              .range(0, 9999),
            supabase
              .from('game_results')
              .select('*')
              .is('user_id', null)
              .ilike('player_name', cleanName)
              .range(0, 9999),
            supabase
              .from('game_results')
              .select('*')
              .ilike('team_name', cleanName)
              .range(0, 9999)
          ]);

          const mergedAchs = [...(achByUidRes.data || [])].filter(
            (item: any, idx: number, self: any[]) =>
              idx === self.findIndex((t: any) => (t.id && item.id ? t.id === item.id : t === item))
          );
          const mergedGames = [
            ...(gamesByUidRes.data || []),
            ...(gamesGuestRes.data || []),
            ...(gamesTeamRes.data || [])
          ].filter(
            (item: any, idx: number, self: any[]) =>
              idx === self.findIndex((t: any) => (t.id && item.id ? t.id === item.id : t === item))
          );

          if (isMounted) {
            setDbAchievements(mergedAchs);
            setDbAchievementsLoaded(true);
            setDbPlayerGames(mergedGames);
          }
        } else {
          const [achRes, gamesByNameRes, gamesByTeamRes] = await Promise.all([
            supabase
              .from('achievements')
              .select('id, user_id, achievement_id, title, description, icon, rarity, game_mode, date, created_at, player_name, earned_together')
              .is('user_id', null)
              .ilike('player_name', cleanName)
              .range(0, 9999),
            supabase
              .from('game_results')
              .select('*')
              .is('user_id', null)
              .ilike('player_name', cleanName)
              .range(0, 9999),
            supabase
              .from('game_results')
              .select('*')
              .ilike('team_name', cleanName)
              .range(0, 9999)
          ]);

          const mergedAchs = [...(achRes.data || [])].filter(
            (item: any, idx: number, self: any[]) =>
              idx === self.findIndex((t: any) => (t.id && item.id ? t.id === item.id : t === item))
          );
          const mergedGames = [...(gamesByNameRes.data || []), ...(gamesByTeamRes.data || [])].filter(
            (item: any, idx: number, self: any[]) =>
              idx === self.findIndex((t: any) => (t.id && item.id ? t.id === item.id : t === item))
          );

          if (isMounted) {
            setDbAchievements(mergedAchs);
            setDbAchievementsLoaded(true);
            setDbPlayerGames(mergedGames);
          }
        }
      } catch (err) {
        console.warn('Could not load player db records/achievements:', err);
        if (isMounted) setDbAchievementsLoaded(false);
      }
    }

    resolveUserIdAndLoadData();
    return () => { isMounted = false; };
  }, [isOpen, playerName, supabaseUser, clerkUsers, friends, isAdmin]);

  // Freundschaftsstatus (inkl. offener ausgehender/eingehender Anfragen) für Ziel-Profil laden
  useEffect(() => {
    setFriendActionFeedback(null);
    setFriendActionLoading(false);

    if (!isOpen || !playerName || !supabaseUser?.id || !resolvedTargetProfile?.id || resolvedTargetProfile.id === supabaseUser.id) {
      setRelationStatus('none');
      setIncomingFriendshipId(null);
      return;
    }

    let isMounted = true;
    const cleanTargetName = playerName.trim().toLowerCase();
    const alreadyInFriends = friends.some(
      (f) => f.id === resolvedTargetProfile.id || f.name?.trim().toLowerCase() === cleanTargetName
    );
    if (alreadyInFriends) {
      setRelationStatus('accepted');
      setIncomingFriendshipId(null);
      return;
    }

    async function loadRelationStatus() {
      try {
        const [{ data: relSent }, { data: relRec }] = await Promise.all([
          supabase
            .from('friendships')
            .select('id, status')
            .eq('requester_id', supabaseUser.id)
            .eq('receiver_id', resolvedTargetProfile!.id),
          supabase
            .from('friendships')
            .select('id, status')
            .eq('requester_id', resolvedTargetProfile!.id)
            .eq('receiver_id', supabaseUser.id)
        ]);

        if (!isMounted) return;

        const accepted = [...(relSent || []), ...(relRec || [])].some((r) => r.status === 'accepted');
        if (accepted) {
          setRelationStatus('accepted');
          setIncomingFriendshipId(null);
          return;
        }

        const outgoing = (relSent || []).find((r) => r.status === 'pending');
        if (outgoing) {
          setRelationStatus('outgoing_pending');
          setIncomingFriendshipId(null);
          return;
        }

        const incoming = (relRec || []).find((r) => r.status === 'pending');
        if (incoming) {
          setRelationStatus('incoming_pending');
          setIncomingFriendshipId(incoming.id);
          return;
        }

        setRelationStatus('none');
        setIncomingFriendshipId(null);
      } catch (err) {
        console.warn('Could not load friendship status:', err);
      }
    }

    loadRelationStatus();
    return () => {
      isMounted = false;
    };
  }, [isOpen, playerName, supabaseUser?.id, resolvedTargetProfile?.id, friends]);

  // All parsed records from cache
  const allParsed = useMemo(() => {
    return parseRecords(recordsData || []);
  }, [recordsData]);

  // Filter matches for this player/team name (kombiniert Cache-Records und direkte DB-Datensätze)
  const playerMatches = useMemo(() => {
    if (!playerName) return [];
    const target = playerName.trim().toLowerCase();
    const fromRecords = allParsed.filter(r => r.playerName?.trim().toLowerCase() === target);

    const formatDateVal = (rawDate?: string, rawCreatedAt?: string): string => {
      if (rawDate && rawDate.includes('.')) return rawDate.trim();
      if (rawDate && rawDate.includes('-')) {
        const parts = rawDate.split('-');
        if (parts.length === 3) return `${parseInt(parts[2], 10)}.${parseInt(parts[1], 10)}.${parts[0]}`;
      }
      if (rawCreatedAt) {
        return new Date(rawCreatedAt).toLocaleDateString('de-DE');
      }
      return rawDate || '';
    };

    // Mappe direkte Datensätze aus game_results
    const fromDb = (dbPlayerGames || []).map((g: any) => {
      const canonicalMode = normalizeGameMode(g.game_mode || 'Standardspiel');
      const isSpeed = canonicalMode.includes('Speedwiegen');
      const rawSchnaepse = g.schnaepse !== undefined && g.schnaepse !== null
        ? g.schnaepse
        : (g.schnapse !== undefined && g.schnapse !== null
            ? g.schnapse
            : (g.schnaps !== undefined && g.schnaps !== null ? g.schnaps : 0));
      const schnaepseVal = Number(rawSchnaepse) || 0;
      const timeVal = (g.time_seconds !== undefined && g.time_seconds !== null && !isNaN(Number(g.time_seconds)))
        ? Number(g.time_seconds)
        : ((g.time !== undefined && g.time !== null && !isNaN(Number(g.time)))
            ? Number(g.time)
            : (isSpeed && schnaepseVal > 0 ? schnaepseVal : 0));
      const totalVal = g.total !== undefined && g.total !== null && !isNaN(Number(g.total))
        ? Number(g.total)
        : (isSpeed ? Math.round((Number(g.avg || 0) + timeVal) * 100) / 100 : Math.round((Number(g.avg || 0) + schnaepseVal) * 100) / 100);

      return {
        id: g.id ? String(g.id) : undefined,
        game_mode: canonicalMode,
        gameMode: canonicalMode,
        playerName: (g.user_id && resolvedTargetProfile?.id === g.user_id)
          ? resolvedTargetProfile.username
          : (g.player_name || playerName),
        date: formatDateVal(g.date, g.created_at),
        avg: Number(g.avg || 0),
        schnaepse: isSpeed ? 0 : schnaepseVal,
        total: totalVal,
        time: timeVal,
        time_seconds: timeVal,
        levels: g.levels ? Number(g.levels) : undefined,
        tournament_name: g.tournament_name,
        tournament_table: g.tournament_table,
        is_guest: !!g.is_guest
      };
    });

    if (fromDb.length === 0) return fromRecords;
    if (fromRecords.length === 0) return fromDb;

    // Führe beide zusammen und dedupliziere strikt nach ID bzw. Normalisiertem Composite-Key
    const matchesMap = new Map<string, any>();

    // 1. Primär frische DB-Datensätze einfügen
    fromDb.forEach(item => {
      const key = item.id ? `id:${item.id}` : `comp:${item.date}_${item.game_mode}_${Number(item.avg || 0).toFixed(2)}_${item.schnaepse}_${item.tournament_name || ''}`;
      matchesMap.set(key, item);
    });

    // 2. Cache-Records nur hinzufügen, falls noch nicht vorhanden
    fromRecords.forEach(item => {
      const normalizedDate = formatDateVal(item.date);
      const key = item.id ? `id:${item.id}` : `comp:${normalizedDate}_${item.game_mode || item.gameMode}_${Number(item.avg || 0).toFixed(2)}_${item.schnaepse}_${item.tournament_name || ''}`;
      if (!matchesMap.has(key)) {
        matchesMap.set(key, item);
      }
    });

    const combined = Array.from(matchesMap.values());
    return combined.filter((item, index, self) =>
      index === self.findIndex(t => (t.id && item.id ? t.id === item.id : `${formatDateVal(t.date)}_${t.game_mode || t.gameMode}_${Number(t.avg || 0).toFixed(2)}_${t.schnaepse}` === `${formatDateVal(item.date)}_${item.game_mode || item.gameMode}_${Number(item.avg || 0).toFixed(2)}_${item.schnaepse}`))
    );
  }, [allParsed, dbPlayerGames, playerName]);

  // Aggregierte Achievements für diesen Spieler
  const playerAchievementsList = useMemo(() => {
    if (!playerName) return [];
    const target = playerName.trim().toLowerCase();
    const map: Record<string, {
      id: string;
      title: string;
      description: string;
      icon: string;
      rarity: string;
      count: number;
      dates: string[];
      modes: Set<string>;
    }> = {};

    const registerAch = (rawId: string, rawTitle: string, rawDesc: string, rawIcon: string, rawRarity: string, dateStr: string, modeStr?: string) => {
      const normalizedRawId = String(rawId || '').trim();
      const meta = getAchievementMeta(normalizedRawId, {
        title: rawTitle,
        description: rawDesc,
        icon: rawIcon,
        rarity: rawRarity,
      });
      const achId = meta.id || normalizedRawId || 'unknown_badge';
      const title = meta.title;
      const description = meta.description;
      const icon = meta.icon;
      const rarity = meta.rarity;

      if (!map[achId]) {
        map[achId] = {
          id: achId,
          title,
          description,
          icon,
          rarity,
          count: 0,
          dates: [],
          modes: new Set<string>()
        };
      }
      map[achId].count++;
      if (dateStr && !map[achId].dates.includes(dateStr)) {
        map[achId].dates.push(dateStr);
      }
      if (modeStr) {
        map[achId].modes.add(modeStr);
      }
    };

    // Primär direkt aus der Datenbank zählen (mit Pro-Spiel-Deduplizierung ohne Doppelzählung)
    if (dbAchievementsLoaded) {
      const groundedDbAchs = groundAndDeduplicatePlayerAchievements(dbAchievements, dbPlayerGames);
      groundedDbAchs.forEach(dba => {
        registerAch(
          dba.achievement_id || dba.id,
          dba.title,
          dba.description,
          dba.icon,
          dba.rarity,
          dba.date || (dba.created_at ? new Date(dba.created_at).toLocaleDateString('de-DE') : ''),
          dba.game_mode
        );
      });
    } else {
      allParsed.forEach(rec => {
        const isPlayerRecord = rec.playerName?.trim().toLowerCase() === target ||
          (rec.game_mode?.includes('Teamwiegen') && rec.playerName?.toLowerCase().includes(target));

        if (isPlayerRecord && rec.achievements && Array.isArray(rec.achievements)) {
          rec.achievements.forEach((ach: any) => {
            registerAch(ach.id, ach.title, ach.description, ach.icon, ach.rarity, rec.date, rec.game_mode);
          });
        }
      });
    }

    const rarityOrder: Record<string, number> = {
      legendary: 5,
      epic: 4,
      rare: 3,
      uncommon: 2,
      common: 1,
    };
    return Object.values(map).sort((a, b) => {
      const rDiff = (rarityOrder[b.rarity] || 0) - (rarityOrder[a.rarity] || 0);
      if (rDiff !== 0) return rDiff;
      return b.count - a.count;
    });
  }, [allParsed, playerName, dbAchievements, dbAchievementsLoaded, dbPlayerGames]);

  // Speed-Helper für Stufennormierung
  const getSpeedNormalized = (item: any) => {
    const levels = (item.levels !== undefined && item.levels !== null && !isNaN(Number(item.levels)) && Number(item.levels) > 0)
      ? Number(item.levels)
      : 1;
    const timeSec = Number(item.time_seconds ?? item.time ?? item.Time ?? 0);
    const avgVal = Number(item.avg) || 0;
    const totalRaw = item.total !== undefined && item.total !== null && !isNaN(Number(item.total))
      ? Number(item.total)
      : undefined;

    let gesamtabstand: number;
    if (totalRaw !== undefined && totalRaw > 0) {
      if (timeSec > 0 && Math.abs(totalRaw - (avgVal + timeSec)) < 0.1) {
        gesamtabstand = avgVal > 0 ? avgVal : Math.max(0, totalRaw - timeSec);
      } else {
        gesamtabstand = totalRaw;
      }
    } else {
      gesamtabstand = avgVal;
    }

    const avgDist = gesamtabstand / levels;
    const avgTime = timeSec / levels;
    const score = Math.round((avgDist + avgTime) * 100) / 100;

    return { levels, gesamtabstand, timeSec, avgDist, avgTime, score };
  };

  // 1. STANDARD-MODUS STATISTIKEN
  const standardStats = useMemo(() => {
    const matches = playerMatches.filter(r => matchesGameMode(r.game_mode || r.gameMode, 'Standardspiel'));
    const gamesCount = matches.length;
    if (gamesCount === 0) {
      return { gamesCount: 0, avg: 0, avgSchnaepse: 0, total: 0, bestAvg: 0, totalSchnaepse: 0 };
    }

    const sumAvg = matches.reduce((sum, g) => sum + Number(g.avg || 0), 0);
    const avg = sumAvg / gamesCount;

    const totalSchnaepse = matches.reduce((sum, g) => sum + Number(g.schnaepse ?? g.schnapse ?? g.schnaps ?? 0), 0);
    const avgSchnaepse = totalSchnaepse / gamesCount;

    const sumTotal = matches.reduce((sum, g) => {
      const gTot = (g.total !== undefined && g.total !== null && !isNaN(Number(g.total)) && Number(g.total) > 0)
        ? Number(g.total)
        : (Number(g.avg || 0) + Number(g.schnaepse ?? g.schnapse ?? g.schnaps ?? 0));
      return sum + gTot;
    }, 0);
    const total = sumTotal / gamesCount;
    const bestAvg = Math.min(...matches.map(g => Number(g.avg || 0)));

    return {
      gamesCount,
      avg: Number(avg.toFixed(2)),
      avgSchnaepse: Number(avgSchnaepse.toFixed(2)),
      total: Number(total.toFixed(2)),
      bestAvg: Number(bestAvg.toFixed(2)),
      totalSchnaepse
    };
  }, [playerMatches]);

  // 1b. 1V1-MODUS STATISTIKEN
  const duelStats = useMemo(() => {
    const matches = playerMatches.filter(r => {
      const m = String(r.game_mode || r.gameMode || '').toLowerCase();
      return (
        matchesGameMode(r.game_mode || r.gameMode, '1v1 (500ml)') ||
        matchesGameMode(r.game_mode || r.gameMode, '1v1 (0,33L)') ||
        m.includes('1v1') ||
        m.includes('duell') ||
        m.includes('duel')
      );
    });
    const gamesCount = matches.length;
    if (gamesCount === 0) {
      return { gamesCount: 0, avg: 0, avgSchnaepse: 0, total: 0, bestAvg: 0, totalSchnaepse: 0 };
    }

    const sumAvg = matches.reduce((sum, g) => sum + Number(g.avg || 0), 0);
    const avg = sumAvg / gamesCount;

    const totalSchnaepse = matches.reduce((sum, g) => sum + Number(g.schnaepse ?? g.schnapse ?? g.schnaps ?? 0), 0);
    const avgSchnaepse = totalSchnaepse / gamesCount;

    const sumTotal = matches.reduce((sum, g) => {
      const gTot = (g.total !== undefined && g.total !== null && !isNaN(Number(g.total)) && Number(g.total) > 0)
        ? Number(g.total)
        : (Number(g.avg || 0) + Number(g.schnaepse ?? g.schnapse ?? g.schnaps ?? 0));
      return sum + gTot;
    }, 0);
    const total = sumTotal / gamesCount;
    const bestAvg = Math.min(...matches.map(g => Number(g.avg || 0)));

    return {
      gamesCount,
      avg: Number(avg.toFixed(2)),
      avgSchnaepse: Number(avgSchnaepse.toFixed(2)),
      total: Number(total.toFixed(2)),
      bestAvg: Number(bestAvg.toFixed(2)),
      totalSchnaepse
    };
  }, [playerMatches]);

  // 2. SPEEDWIEGEN STATISTIKEN
  const speedStats = useMemo(() => {
    const matches = playerMatches.filter(r => matchesGameMode(r.game_mode || r.gameMode, 'Speedwiegen'));
    const gamesCount = matches.length;
    if (gamesCount === 0) {
      return { gamesCount: 0, avgDistancePerLevel: 0, avgTimeSec: 0, avgTimePerLevel: 0, bestScore: 0, fastestTime: 0 };
    }

    const normList = matches.map(getSpeedNormalized);
    const sumDistPerLevel = normList.reduce((sum, n) => sum + n.avgDist, 0);
    const avgDistancePerLevel = sumDistPerLevel / gamesCount;

    const sumTimeSec = normList.reduce((sum, n) => sum + n.timeSec, 0);
    const avgTimeSec = sumTimeSec / gamesCount;

    const sumTimePerLevel = normList.reduce((sum, n) => sum + n.avgTime, 0);
    const avgTimePerLevel = sumTimePerLevel / gamesCount;

    const bestScore = Math.min(...normList.map(n => n.score));
    const fastestTime = Math.min(...normList.map(n => n.timeSec));

    return {
      gamesCount,
      avgDistancePerLevel: Number(avgDistancePerLevel.toFixed(2)),
      avgTimeSec: Number(avgTimeSec.toFixed(1)),
      avgTimePerLevel: Number(avgTimePerLevel.toFixed(1)),
      bestScore: Number(bestScore.toFixed(1)),
      fastestTime: Number(fastestTime.toFixed(1))
    };
  }, [playerMatches]);

  // 3. TEAMWIEGEN DATEN ABFRAGEN & AGGREGIEREN
  useEffect(() => {
    if (!isOpen || !playerName || currentModeTab !== 'Teamwiegen') return;

    let isMounted = true;
    const fetchTeamwiegenMembers = async () => {
      setTeamMembersLoading(true);
      try {
        const targetClean = playerName.trim().toLowerCase();

        // 1. Suche in game_results nach Spielen im Teamwiegen
        const { data: teamGames, error: tgErr } = await supabase
          .from('game_results')
          .select('id, user_id, player_name, team_name, game_mode, avg, schnaepse, total, date, created_at')
          .ilike('game_mode', '%team%');

        if (tgErr) {
          console.warn('Teamwiegen game_results query warning:', tgErr.message);
        }

        // 2. Suche in teamwiegen_players
        const { data: tpAll } = await supabase
          .from('teamwiegen_players')
          .select('game_id, user_id');

        // 3. Profiles für Username-, Rollen- und Avatar-Lookup
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, avatar_url, avatar_frame, level, title, name_bg_color, role');

        const profileById: Record<string, any> = {};
        const profileByName: Record<string, any> = {};
        const testUserIds = new Set<string>();
        (profiles || []).forEach(p => {
          if (isTestRoleUser(p)) {
            if (p.id) testUserIds.add(p.id);
            return;
          }
          if (p.id) profileById[p.id] = p;
          if (p.username) profileByName[p.username.trim().toLowerCase()] = p;
        });

        const resolvedProfileForTarget = profileByName[targetClean];

        // Alle Team-Spiele für dieses Team bzw. diesen Spieler (ID-basiert + Teamname-Fallback), ohne Test-Accounts
        const gamesForTeam = (teamGames || []).filter(g => {
          if (g.user_id && testUserIds.has(g.user_id)) return false;
          const tName = (g.team_name || '').trim().toLowerCase();
          const pName = (g.player_name || '').trim().toLowerCase();
          const matchesByUid = !!(resolvedProfileForTarget?.id && g.user_id === resolvedProfileForTarget.id);
          return matchesByUid || tName === targetClean || pName === targetClean;
        });

        if (isMounted) {
          setTeamGamesCount(gamesForTeam.length);
        }

        const gameIds = new Set(gamesForTeam.map(g => g.id).filter(Boolean));

        // Alle verknüpften User-IDs
        const linkedUserIds = new Set<string>();
        (tpAll || []).forEach(tp => {
          if (gameIds.has(tp.game_id) && tp.user_id) {
            linkedUserIds.add(tp.user_id);
          }
        });

        // Aggregation per Spieler
        const playerMap: Record<string, {
          name: string;
          userId?: string;
          avatarUrl?: string;
          avatarFrame?: string;
          level?: number;
          title?: string;
          nameBgColor?: string;
          games: Array<{ avg: number; schnaepse: number; total: number; date: string }>;
        }> = {};

        // A) Aus den game_results Datensätzen
        gamesForTeam.forEach(g => {
          const prof = g.user_id ? profileById[g.user_id] : (g.player_name ? profileByName[g.player_name.trim().toLowerCase()] : null);
          const pName = prof?.username || g.player_name || 'Teamspieler';
          const key = pName.trim().toLowerCase();

          if (!playerMap[key]) {
            playerMap[key] = {
              name: pName,
              userId: g.user_id,
              avatarUrl: prof?.avatar_url || getPlayerAvatarUrl(pName),
              avatarFrame: prof?.avatar_frame || getPlayerAvatarFrame(pName),
              level: prof?.level || getPlayerLevel(pName),
              title: prof?.title || getPlayerTitle(pName),
              nameBgColor: prof?.name_bg_color || getPlayerNameBgColor(pName),
              games: []
            };
          }

          playerMap[key].games.push({
            avg: Number(g.avg || 0),
            schnaepse: Number(g.schnaepse || 0),
            total: Number(g.total || (Number(g.avg || 0) + Number(g.schnaepse || 0))),
            date: g.date || ''
          });
        });

        // B) Aus teamwiegen_players Verknüpfungen
        linkedUserIds.forEach(uid => {
          const prof = profileById[uid];
          if (prof) {
            const key = prof.username.trim().toLowerCase();
            if (!playerMap[key]) {
              const userGames = (teamGames || []).filter(g => g.user_id === uid);
              playerMap[key] = {
                name: prof.username,
                userId: uid,
                avatarUrl: prof.avatar_url || getPlayerAvatarUrl(prof.username),
                avatarFrame: prof.avatar_frame || getPlayerAvatarFrame(prof.username),
                level: prof.level || getPlayerLevel(prof.username),
                title: prof.title || getPlayerTitle(prof.username),
                nameBgColor: prof.name_bg_color || getPlayerNameBgColor(prof.username),
                games: userGames.map(g => ({
                  avg: Number(g.avg || 0),
                  schnaepse: Number(g.schnaepse || 0),
                  total: Number(g.total || 0),
                  date: g.date || ''
                }))
              };
            }
          }
        });

        // C) Auch Spiele aus allParsed (Google Sheets) berücksichtigen falls vorhanden
        const sheetGames = allParsed.filter(r => {
          if (!matchesGameMode(r.game_mode || r.gameMode, 'Teamwiegen')) return false;
          const pName = (r.playerName || '').trim().toLowerCase();
          const tName = ((r as any).team_name || '').trim().toLowerCase();
          return pName === targetClean || tName === targetClean || pName.includes(targetClean) || tName.includes(targetClean);
        });

        if (sheetGames.length > 0) {
          if (isMounted) {
            setTeamGamesCount(prev => Math.max(prev, gamesForTeam.length + sheetGames.length));
          }

          sheetGames.forEach(g => {
            const rawName = g.playerName || 'Teamspieler';
            // Prüfen ob mehrere Spielernamen kommagetrennt oder mit & / + angegeben sind
            const candidateNames = (rawName.includes(',') || rawName.includes('&') || rawName.includes('+'))
              ? rawName.split(/[,&+]/).map(s => s.trim()).filter(Boolean)
              : [rawName];

            candidateNames.forEach(pName => {
              const prof = profileByName[pName.trim().toLowerCase()];
              const key = pName.trim().toLowerCase();
              if (!playerMap[key]) {
                playerMap[key] = {
                  name: prof?.username || pName,
                  avatarUrl: prof?.avatar_url || getPlayerAvatarUrl(pName),
                  avatarFrame: prof?.avatar_frame || getPlayerAvatarFrame(pName),
                  level: prof?.level || getPlayerLevel(pName),
                  title: prof?.title || getPlayerTitle(pName),
                  nameBgColor: prof?.name_bg_color || getPlayerNameBgColor(pName),
                  games: []
                };
              }

              playerMap[key].games.push({
                avg: Number(g.avg || 0),
                schnaepse: Number(g.schnaepse || 0),
                total: Number(g.total || (Number(g.avg || 0) + Number(g.schnaepse || 0))),
                date: g.date || ''
              });
            });
          });
        }

        // Aggregierte Werte berechnen
        const memberList: TeamMemberStat[] = Object.values(playerMap).map(p => {
          const count = p.games.length;
          const avgAbstand = count > 0 ? (p.games.reduce((sum, g) => sum + g.avg, 0) / count) : 0;
          const avgSchnaepse = count > 0 ? (p.games.reduce((sum, g) => sum + g.schnaepse, 0) / count) : 0;
          const avgTotal = count > 0 ? (p.games.reduce((sum, g) => sum + g.total, 0) / count) : 0;
          const bestAbstand = count > 0 ? Math.min(...p.games.map(g => g.avg)) : 0;

          return {
            name: p.name,
            userId: p.userId,
            avatarUrl: p.avatarUrl,
            avatarFrame: p.avatarFrame,
            level: p.level,
            title: p.title,
            nameBgColor: p.nameBgColor,
            gamesCount: count,
            avgAbstand: Number(avgAbstand.toFixed(2)),
            avgSchnaepse: Number(avgSchnaepse.toFixed(1)),
            avgTotal: Number(avgTotal.toFixed(2)),
            bestAbstand: Number(bestAbstand.toFixed(2))
          };
        }).sort((a, b) => a.avgAbstand - b.avgAbstand);

        if (isMounted) {
          setTeamMembers(memberList);
        }
      } catch (err) {
        console.warn('fetchTeamwiegenMembers error:', err);
      } finally {
        if (isMounted) {
          setTeamMembersLoading(false);
        }
      }
    };

    fetchTeamwiegenMembers();

    return () => {
      isMounted = false;
    };
  }, [isOpen, playerName, currentModeTab, allParsed, getPlayerAvatarUrl, getPlayerAvatarFrame, getPlayerLevel, getPlayerTitle, getPlayerNameBgColor]);

  // Gefilterte Spiel-Historie
  const historyList = useMemo(() => {
    let list = [...playerMatches];
    if (currentModeTab === 'Standard') {
      list = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, 'Standardspiel'));
    } else if (currentModeTab === '1v1') {
      list = list.filter(r => {
        const m = String(r.game_mode || r.gameMode || '').toLowerCase();
        return (
          matchesGameMode(r.game_mode || r.gameMode, '1v1 (500ml)') ||
          matchesGameMode(r.game_mode || r.gameMode, '1v1 (0,33L)') ||
          m.includes('1v1') ||
          m.includes('duell') ||
          m.includes('duel')
        );
      });
    } else if (currentModeTab === 'Speedwiegen') {
      list = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, 'Speedwiegen'));
    } else if (currentModeTab === 'Teamwiegen') {
      list = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, 'Teamwiegen'));
    }

    const deduped = list.filter((item, index, self) =>
      index === self.findIndex(t => (t.id && item.id ? t.id === item.id : `${t.date}_${t.game_mode || t.gameMode}_${Number(t.avg || 0).toFixed(2)}_${t.schnaepse}_${t.tournament_name || ''}` === `${item.date}_${item.game_mode || item.gameMode}_${Number(item.avg || 0).toFixed(2)}_${item.schnaepse}_${item.tournament_name || ''}`))
    );

    return deduped.sort((a, b) => {
      const dateA = a.date ? new Date(a.date.split('.').reverse().join('-')).getTime() : 0;
      const dateB = b.date ? new Date(b.date.split('.').reverse().join('-')).getTime() : 0;
      return dateB - dateA;
    });
  }, [playerMatches, currentModeTab]);

  const playerPodium = usePlayerStandardPodium(playerName);

  if (!isOpen || !playerName) return null;

  const playerXp = getPlayerXp(playerName);
  const lvlInfo = calculateLevelFromXp(playerXp);
  const isGuest = isPlayerGuest(playerName);
  const avatarUrl = getPlayerAvatarUrl(playerName);
  const isFriend = friends.some(
    f => f.name?.trim().toLowerCase() === playerName.trim().toLowerCase() || f.id === playerName || (resolvedTargetProfile?.id && f.id === resolvedTargetProfile.id)
  );
  const isOwnProfile = Boolean(
    supabaseUser?.id &&
      (resolvedTargetProfile?.id === supabaseUser.id ||
        (supabaseUser.user_metadata?.username || '').trim().toLowerCase() === playerName.trim().toLowerCase())
  );
  const targetIsTestUser = Boolean(resolvedTargetProfile?.isTestUser);
  const isBlockedTestProfileForViewer = targetIsTestUser && !isAdmin && !isOwnProfile;
  const effectiveIsFriend = isFriend || relationStatus === 'accepted';
  const canShowFriendAction = Boolean(supabaseUser?.id) && !isOwnProfile && !isGuest && !isBlockedTestProfileForViewer && Boolean(resolvedTargetProfile?.id);

  const handleSendFriendRequestFromModal = async () => {
    if (!supabaseUser?.id || !resolvedTargetProfile?.id || friendActionLoading || isBlockedTestProfileForViewer) return;
    setFriendActionLoading(true);
    setFriendActionFeedback(null);
    try {
      const targetQuery = resolvedTargetProfile.username || playerName;
      const res = await sendFriendRequest(supabaseUser.id, targetQuery, { viewerIsAdmin: isAdmin });
      if (res.success) {
        setRelationStatus('outgoing_pending');
        setFriendActionFeedback({ type: 'success', text: res.message || 'Freundschaftsanfrage gesendet!' });
        onFriendStatusChanged?.();
      } else {
        setFriendActionFeedback({ type: 'error', text: res.error || 'Anfrage konnte nicht gesendet werden.' });
      }
    } catch (err: any) {
      setFriendActionFeedback({ type: 'error', text: err?.message || 'Anfrage konnte nicht gesendet werden.' });
    } finally {
      setFriendActionLoading(false);
    }
  };

  const handleAcceptFriendRequestFromModal = async () => {
    if (!incomingFriendshipId || friendActionLoading) return;
    setFriendActionLoading(true);
    setFriendActionFeedback(null);
    try {
      const res = await acceptFriendRequest(incomingFriendshipId);
      if (res.success) {
        setRelationStatus('accepted');
        setIncomingFriendshipId(null);
        setFriendActionFeedback({ type: 'success', text: res.message || 'Freundschaftsanfrage angenommen!' });
        onFriendStatusChanged?.();
      } else {
        setFriendActionFeedback({ type: 'error', text: res.error || 'Fehler beim Annehmen der Anfrage.' });
      }
    } catch (err: any) {
      setFriendActionFeedback({ type: 'error', text: err?.message || 'Fehler beim Annehmen der Anfrage.' });
    } finally {
      setFriendActionLoading(false);
    }
  };

  return (
    <>
      {/* Fullscreen Lightbox für Avatar */}
      {isFullscreenAvatar && (
        <div
          className="fixed inset-0 z-[950] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setIsFullscreenAvatar(false)}
        >
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/60 backdrop-blur-[1px]" />
          <div className="absolute top-4 right-4 flex items-center space-x-2 z-10">
            {avatarUrl && avatarUrl.startsWith('http') && (
              <a
                href={avatarUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/30 text-white text-xs font-bold transition-all flex items-center space-x-1.5 backdrop-blur-md"
              >
                <span>Original öffnen</span>
                <i className="fas fa-external-link-alt text-[10px]"></i>
              </a>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreenAvatar(false)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center text-lg cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="max-w-md max-h-[85vh] flex flex-col items-center justify-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="relative p-2.5 rounded-3xl bg-gradient-to-tr from-amber-500/30 to-yellow-500/10 border-2 border-amber-500/40 shadow-2xl">
              <img
                src={avatarUrl}
                alt={playerName}
                className="max-w-full max-h-[70vh] object-contain rounded-2xl shadow-2xl"
              />
            </div>
            <div className="text-center text-white/90 text-xs">
              <span className="font-black text-white text-base">{playerName}</span>
              <span className="mx-2 opacity-50">•</span>
              <span>Offizielles Profilbild</span>
            </div>
          </div>
        </div>
      )}

      {/* Haupt-Modal */}
      <div className="fixed inset-0 z-[850] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
        <div className={`bw-modal-surface relative z-10 rounded-3xl p-5 sm:p-7 max-w-xl w-full border shadow-2xl space-y-5 max-h-[92dvh] min-h-0 overflow-y-auto pb-16 flex flex-col ${
          darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'
        }`}>
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-500/15 pb-3">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center text-base font-black">
                {currentModeTab === 'Standard'
                  ? GAME_MODE_META.standard.emoji
                  : currentModeTab === '1v1'
                    ? GAME_MODE_META.duel.emoji
                    : currentModeTab === 'Speedwiegen'
                      ? GAME_MODE_META.speed.emoji
                      : GAME_MODE_META.team.emoji}
              </div>
              <div>
                <h3 className="font-black text-sm uppercase tracking-wider flex items-center space-x-2">
                  <span>Spieler-Profil & Details</span>
                </h3>
                <p className="text-[11px] opacity-60">
                  Kontext: <span className="font-bold text-amber-500">{currentModeTab === 'Standard' ? 'Standardspiel' : currentModeTab}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full border border-gray-500/20 flex items-center justify-center text-sm opacity-60 hover:opacity-100 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Hero Card: Großes Profilbild & Infos */}
          <div className={`p-4 sm:p-5 rounded-2xl border ${darkMode ? 'bg-black/30 border-white/5' : 'bg-gray-50 border-black/5'} flex flex-col sm:flex-row items-center sm:items-start gap-4`}>
            <div className="relative group shrink-0 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setIsFullscreenAvatar(true)}
                className="relative p-1 rounded-2xl cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none ring-2 ring-amber-500/40 hover:ring-amber-500"
                title="Klicken für Vollbild-Ansicht"
              >
                <PlayerAvatar
                  url={avatarUrl}
                  avatar_frame={getPlayerAvatarFrame(playerName)}
                  name={playerName}
                  showPodium={false}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl shadow-lg object-cover"
                />
                <div className="absolute inset-1 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <i className="fas fa-search-plus text-xl"></i>
                </div>
              </button>
              <StandardPodiumBadge podium={playerPodium} sizeVariant="lg" className="mt-1.5" />
              <span className="mt-1.5 text-[9px] font-bold text-amber-500 tracking-wider flex items-center space-x-1">
                <i className="fas fa-expand text-[8px]"></i>
                <span>Großansicht</span>
              </span>
            </div>

            <div className="flex-1 w-full text-center sm:text-left space-y-2">
              <div className="flex items-center justify-center sm:justify-start space-x-2 flex-wrap gap-y-1">
                <PlayerNameTag name={playerName} colorKey={getPlayerNameBgColor(playerName)} className="text-sm px-2.5 py-0.5" />
                {isAdmin && targetIsTestUser && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-400/40 text-[10px] font-black tracking-wider">
                    [TEST]
                  </span>
                )}
                <PlayerLevelBadge level={lvlInfo.level} isGuest={isGuest} size="md" />
                {getPlayerTitle(playerName) && (
                  <PlayerTitleBadge title={getPlayerTitle(playerName)} size="md" />
                )}
                {effectiveIsFriend ? (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>Befreundet</span>
                  </span>
                ) : canShowFriendAction ? (
                  relationStatus === 'outgoing_pending' ? (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-500 border border-amber-500/30">
                      <i className="fas fa-clock text-[9px]"></i>
                      <span>Anfrage gesendet</span>
                    </span>
                  ) : relationStatus === 'incoming_pending' && incomingFriendshipId ? (
                    <button
                      type="button"
                      onClick={handleAcceptFriendRequestFromModal}
                      disabled={friendActionLoading}
                      className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-400/30 transition-all cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
                    >
                      <i className={`fas ${friendActionLoading ? 'fa-spinner fa-spin' : 'fa-user-check'} text-[9px]`}></i>
                      <span>{friendActionLoading ? 'Wird angenommen...' : 'Anfrage annehmen'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSendFriendRequestFromModal}
                      disabled={friendActionLoading}
                      className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-teal-600 hover:bg-teal-500 text-white border border-teal-400/30 transition-all cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
                    >
                      <i className={`fas ${friendActionLoading ? 'fa-spinner fa-spin' : 'fa-user-plus'} text-[9px]`}></i>
                      <span>{friendActionLoading ? 'Sende...' : 'Freundschaftsanfrage'}</span>
                    </button>
                  )
                ) : null}
              </div>
              {isBlockedTestProfileForViewer && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs font-bold">
                  Dieses Testprofil ist für reguläre Konten ausgeblendet.
                </div>
              )}
              {friendActionFeedback && (
                <div
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg inline-flex items-center space-x-1.5 ${
                    friendActionFeedback.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-500 border border-red-500/30'
                  }`}
                >
                  <i className={`fas ${friendActionFeedback.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'} text-[10px]`}></i>
                  <span>{friendActionFeedback.text}</span>
                </div>
              )}

              {/* Wiegschaft / Gilde */}
              {playerGuildInfo ? (
                <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-600 dark:text-teal-400 text-xs font-bold">
                  <span>🏰 Wiegschaft:</span>
                  <span className="font-black">[{playerGuildInfo.tag}] {playerGuildInfo.name}</span>
                  {playerGuildInfo.role && (
                    <span className="text-[10px] opacity-75">
                      ({playerGuildInfo.role === 'leader' ? '👑 Anführer' : playerGuildInfo.role === 'officer' ? '⚔️ Offizier' : 'Mitglied'})
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-[11px] opacity-60">
                  {isGuest ? '👤 Gastspieler (ohne Account)' : '🛡️ Freier Spieler (keine Wiegschaft)'}
                </div>
              )}

              {/* XP Progress Bar */}
              <div className="space-y-1 pt-1 max-w-md">
                <div className="flex justify-between text-[10px] font-bold opacity-75">
                  <span>Level {lvlInfo.level} • {lvlInfo.title}</span>
                  <span>{lvlInfo.currentLevelXp} / {lvlInfo.neededForNextLevel} XP ({Math.round(lvlInfo.progressPercent)}%)</span>
                </div>
                <div className="h-2 w-full bg-black/20 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(5, lvlInfo.progressPercent))}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* DYNAMISCHE MODUS-REITER: Passt sich an den geklickten Tab an */}
          <div className="space-y-2">
            <div className="text-[11px] font-black uppercase opacity-60 tracking-wider flex items-center justify-between">
              <span>Statistik-Modus wählen</span>
              <span className="text-[10px] font-normal lowercase opacity-75">
                (aktiv: {currentModeTab === 'Standard' ? 'Standardspiel' : currentModeTab})
              </span>
            </div>
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/10 dark:bg-white/5 border border-white/5">
              {([
                {
                  id: 'Standard' as const,
                  emoji: GAME_MODE_META.standard.emoji,
                  label: GAME_MODE_META.standard.shortLabel,
                  activeClass: 'bg-amber-500 text-white shadow-md shadow-amber-500/20',
                },
                {
                  id: '1v1' as const,
                  emoji: GAME_MODE_META.duel.emoji,
                  label: GAME_MODE_META.duel.shortLabel,
                  activeClass: 'bg-teal-600 text-white shadow-md shadow-teal-600/20',
                },
                {
                  id: 'Speedwiegen' as const,
                  emoji: GAME_MODE_META.speed.emoji,
                  label: GAME_MODE_META.speed.shortLabel,
                  activeClass: 'bg-cyan-600 text-white shadow-md shadow-cyan-600/20',
                },
                {
                  id: 'Teamwiegen' as const,
                  emoji: GAME_MODE_META.team.emoji,
                  label: GAME_MODE_META.team.shortLabel,
                  activeClass: 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20',
                },
              ]).map((modeTab) => {
                const isActive = currentModeTab === modeTab.id;
                return (
                  <button
                    key={modeTab.id}
                    type="button"
                    onClick={() => setCurrentModeTab(modeTab.id)}
                    title={!isActive ? modeTab.label : undefined}
                    aria-label={modeTab.label}
                    aria-pressed={isActive}
                    className={`py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      isActive
                        ? `flex-1 px-3 ${modeTab.activeClass}`
                        : 'shrink-0 px-3.5 sm:flex-1 sm:px-2 opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="text-sm leading-none shrink-0">{modeTab.emoji}</span>
                    <span className={isActive ? 'inline whitespace-nowrap' : 'hidden sm:inline truncate'}>
                      {modeTab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub-Tabs: Übersicht vs. Verlauf vs. Achievements */}
          <div className="flex items-center gap-1.5 sm:gap-2 border-b border-gray-500/15 pb-2 text-xs font-bold overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveSubTab('overview')}
              title={activeSubTab !== 'overview' ? 'Modus-Übersicht' : undefined}
              aria-label="Modus-Übersicht"
              className={`pb-1.5 px-2.5 sm:px-3 border-b-2 font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeSubTab === 'overview'
                  ? 'border-amber-500 text-amber-500'
                  : 'border-transparent opacity-60 hover:opacity-100'
              }`}
            >
              <span>📊</span>
              <span className={activeSubTab === 'overview' ? 'inline' : 'hidden sm:inline'}>Modus-Übersicht</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('history')}
              title={activeSubTab !== 'history' ? `Spiel-Historie (${historyList.length})` : undefined}
              aria-label={`Spiel-Historie (${historyList.length})`}
              className={`pb-1.5 px-2.5 sm:px-3 border-b-2 font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeSubTab === 'history'
                  ? 'border-amber-500 text-amber-500'
                  : 'border-transparent opacity-60 hover:opacity-100'
              }`}
            >
              <span>📜</span>
              <span className={activeSubTab === 'history' ? 'inline' : 'hidden sm:inline'}>Spiel-Historie</span>
              <span className="text-[10px] opacity-80">({historyList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('achievements')}
              title={activeSubTab !== 'achievements' ? `Achievements (${playerAchievementsList.length})` : undefined}
              aria-label={`Achievements (${playerAchievementsList.length})`}
              className={`pb-1.5 px-2.5 sm:px-3 border-b-2 font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeSubTab === 'achievements'
                  ? 'border-amber-500 text-amber-500'
                  : 'border-transparent opacity-60 hover:opacity-100'
              }`}
            >
              <span>🏆</span>
              <span className={activeSubTab === 'achievements' ? 'inline' : 'hidden sm:inline'}>Achievements</span>
              <span className="text-[10px] opacity-80">({playerAchievementsList.length})</span>
            </button>
          </div>

          {/* TAB-INHALTE */}
          {activeSubTab === 'overview' && (
            <div className="space-y-4">
              {/* 1. STANDARDSPIEL ANSICHT */}
              {currentModeTab === 'Standard' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* 1. Durchschnittlicher Abweichungs-Wert (avg) */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🎯 Ø Abweichung (avg)
                      </span>
                      <span className="text-2xl font-black text-emerald-400">
                        {standardStats.gamesCount > 0 ? `${standardStats.avg.toFixed(2)}g` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Bester Wert: {standardStats.gamesCount > 0 ? `${standardStats.bestAvg.toFixed(2)}g` : '-'}
                      </span>
                    </div>

                    {/* 2. Gesamtanzahl der gespielten Standardspiele (games_count) */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🎮 Spiele Gesamt (games_count)
                      </span>
                      <span className="text-2xl font-black text-amber-400">
                        {standardStats.gamesCount}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Standardspiele (500ml & 0,33L)
                      </span>
                    </div>

                    {/* 3. Durchschnittliche Anzahl an Schnäpsen pro Spiel (schnaepse) */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🍻 Ø Schnäpse pro Spiel
                      </span>
                      <span className="text-2xl font-black text-yellow-400">
                        {standardStats.gamesCount > 0 ? `${standardStats.avgSchnaepse.toFixed(2)}` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Gesamt: {standardStats.totalSchnaepse} Schnäpse
                      </span>
                    </div>

                    {/* 4. Durchschnittlicher Gesamtwert (total) */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        👑 Ø Gesamtwert (total)
                      </span>
                      <span className="text-2xl font-black text-purple-400">
                        {standardStats.gamesCount > 0 ? `${standardStats.total.toFixed(2)}` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        (Ø Abweichung + Ø Schnäpse)
                      </span>
                    </div>
                  </div>

                  {standardStats.gamesCount === 0 && (
                    <div className="text-center py-6 opacity-60 text-xs">
                      Keine Standardspiele für {playerName} in der Datenbank erfasst.
                    </div>
                  )}
                </div>
              )}

              {/* 1b. 1V1-MODUS ANSICHT */}
              {currentModeTab === '1v1' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🎯 Ø Abweichung (avg)
                      </span>
                      <span className="text-2xl font-black text-emerald-400">
                        {duelStats.gamesCount > 0 ? `${duelStats.avg.toFixed(2)}g` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Bester Wert: {duelStats.gamesCount > 0 ? `${duelStats.bestAvg.toFixed(2)}g` : '-'}
                      </span>
                    </div>

                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        {GAME_MODE_META.duel.emoji} 1v1-Spiele Gesamt
                      </span>
                      <span className="text-2xl font-black text-teal-400">
                        {duelStats.gamesCount}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        1 gegen 1 (500ml & 0,33L)
                      </span>
                    </div>

                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🍻 Ø Schnäpse pro Duell
                      </span>
                      <span className="text-2xl font-black text-yellow-400">
                        {duelStats.gamesCount > 0 ? `${duelStats.avgSchnaepse.toFixed(2)}` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Gesamt: {duelStats.totalSchnaepse} Schnäpse
                      </span>
                    </div>

                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        👑 Ø Gesamtwert (total)
                      </span>
                      <span className="text-2xl font-black text-purple-400">
                        {duelStats.gamesCount > 0 ? `${duelStats.total.toFixed(2)}` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        (Ø Abweichung + Ø Schnäpse)
                      </span>
                    </div>
                  </div>

                  {duelStats.gamesCount === 0 && (
                    <div className="text-center py-6 opacity-60 text-xs">
                      Keine 1v1-Spiele für {playerName} in der Datenbank erfasst.
                    </div>
                  )}
                </div>
              )}

              {/* 2. SPEEDWIEGEN ANSICHT */}
              {currentModeTab === 'Speedwiegen' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* 1. Anzahl der absolvierten Speedwiegen-Spiele */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        ⚡ Absolvierte Speed-Spiele
                      </span>
                      <span className="text-2xl font-black text-cyan-400">
                        {speedStats.gamesCount}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Speedwiegen-Runden
                      </span>
                    </div>

                    {/* 2. Durchschnittlicher Gesamtabstand pro Stufe */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🎯 Ø Abstand pro Stufe
                      </span>
                      <span className="text-2xl font-black text-emerald-400">
                        {speedStats.gamesCount > 0 ? `${speedStats.avgDistancePerLevel.toFixed(2)}g` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        Normiert über alle Stufen
                      </span>
                    </div>

                    {/* 3. Durchschnittliche Zeit in Sekunden */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        ⏱️ Ø Zeit in Sekunden
                      </span>
                      <span className="text-2xl font-black text-amber-400">
                        {speedStats.gamesCount > 0 ? `${speedStats.avgTimeSec.toFixed(1)}s` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        {speedStats.gamesCount > 0 ? `Ø ${speedStats.avgTimePerLevel.toFixed(1)}s / Stufe` : 'Schnellste: -'}
                      </span>
                    </div>

                    {/* 4. Normierter Bester Score */}
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-[10px] uppercase font-bold opacity-50 block mb-1">
                        🏆 Bester Score (normiert)
                      </span>
                      <span className="text-2xl font-black text-purple-400">
                        {speedStats.gamesCount > 0 ? `${speedStats.bestScore.toFixed(1)}` : '-'}
                      </span>
                      <span className="text-[10px] opacity-60 block mt-1">
                        (Abstand/Stufe + Zeit/Stufe)
                      </span>
                    </div>
                  </div>

                  {speedStats.gamesCount === 0 && (
                    <div className="text-center py-6 opacity-60 text-xs">
                      Keine Speedwiegen-Ergebnisse für {playerName} gefunden.
                    </div>
                  )}
                </div>
              )}

              {/* 3. TEAMWIEGEN ANSICHT */}
              {currentModeTab === 'Teamwiegen' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-black text-xs uppercase tracking-wider text-indigo-400 flex items-center space-x-1.5">
                        <i className="fas fa-users"></i>
                        <span>Team-Mitglieder & Einzelergebnisse</span>
                      </h4>
                      <p className="text-[10px] opacity-60">
                        Durchschnittliche Ergebnisse der Spieler im Teamwiegen
                      </p>
                    </div>
                    {teamGamesCount > 0 && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                        {teamGamesCount} Team-Matches
                      </span>
                    )}
                  </div>

                  {teamMembersLoading ? (
                    <div className="flex flex-col items-center justify-center py-8 space-y-2 opacity-60">
                      <i className="fas fa-spinner fa-spin text-xl text-indigo-400"></i>
                      <span className="text-xs">Lade Teammitglieder & Statistiken...</span>
                    </div>
                  ) : teamMembers.length > 0 ? (
                    <div className="space-y-2 max-h-[35vh] overflow-y-auto pr-1">
                      {teamMembers.map((member, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-2xl border flex items-center justify-between text-xs transition-colors ${
                            darkMode ? 'bg-black/20 border-white/5 hover:bg-black/30' : 'bg-gray-50 border-black/5 hover:bg-gray-100'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <span className="font-black text-[10px] opacity-40 w-4 text-center shrink-0">
                              #{idx + 1}
                            </span>
                            <PlayerAvatar
                              url={member.avatarUrl || getPlayerAvatarUrl(member.name)}
                              avatar_frame={member.avatarFrame}
                              name={member.name}
                              className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/10"
                            />
                            <div className="min-w-0 truncate">
                              <div className="flex items-center space-x-1.5 flex-wrap">
                                <PlayerNameTag name={member.name} colorKey={member.nameBgColor} className="text-xs px-2 py-0.2" />
                                {member.level && (
                                  <PlayerLevelBadge level={member.level} isGuest={false} size="xs" />
                                )}
                                {member.title && (
                                  <PlayerTitleBadge title={member.title} size="xs" />
                                )}
                              </div>
                              <span className="text-[10px] opacity-50 block mt-0.5">
                                {member.gamesCount} {member.gamesCount === 1 ? 'Teamspiel' : 'Teamspiele'} absolviert
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0 pl-3">
                            <div className="font-black text-sm text-emerald-400">
                              Ø {member.avgAbstand.toFixed(2)}g
                            </div>
                            <div className="text-[10px] opacity-60">
                              Ø {member.avgSchnaepse.toFixed(1)} Pkt • Total {member.avgTotal.toFixed(2)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`p-5 rounded-2xl border text-center space-y-2 ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                      <span className="text-2xl block">👥</span>
                      <p className="font-black text-xs text-indigo-400">Team: {playerName}</p>
                      <p className="text-[11px] opacity-60 max-w-sm mx-auto">
                        Für dieses Team wurden noch keine separat verknüpften Einzelspieler-Accounts in der Datenbank erfasst.
                      </p>
                      {historyList.length > 0 && (
                        <div className="pt-2 text-xs font-bold text-amber-500">
                          {historyList.length} Teamwiegen-Spiele in der Historie vorhanden
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Direkte Auflistung der Spieler-Achievements in der Profil-Übersicht */}
              {!isBlockedTestProfileForViewer && (() => {
                const totalAwardsCount = playerAchievementsList.reduce((acc, a) => acc + a.count, 0);
                const previewAchs = playerAchievementsList.slice(0, 6);
                const hasMoreAchs = playerAchievementsList.length > previewAchs.length;

                return (
                  <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-black text-xs uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                        <span>🏆</span>
                        <span>Achievements ({playerAchievementsList.length})</span>
                        {totalAwardsCount > 0 && (
                          <span className="text-[10px] font-bold normal-case opacity-60 text-current">
                            · {totalAwardsCount}×
                          </span>
                        )}
                      </h4>
                      {playerAchievementsList.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveSubTab('achievements')}
                          className="text-[11px] font-bold text-amber-500 hover:text-amber-400 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          {hasMoreAchs ? `Alle ${playerAchievementsList.length} anzeigen →` : 'Details →'}
                        </button>
                      )}
                    </div>

                    {!dbAchievementsLoaded && playerAchievementsList.length === 0 ? (
                      <div className="flex items-center justify-center py-4 gap-2 text-xs opacity-60">
                        <i className="fas fa-spinner fa-spin text-amber-500"></i>
                        <span>Lade Achievements...</span>
                      </div>
                    ) : previewAchs.length === 0 ? (
                      <p className="text-xs opacity-60 text-center py-3">
                        Noch keine Achievements freigeschaltet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {previewAchs.map((ach) => {
                          const rarityBadge = {
                            common: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
                            uncommon: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
                            rare: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
                            epic: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
                            legendary: 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                          }[ach.rarity] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';

                          return (
                            <div
                              key={`ov_${ach.id}`}
                              className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${
                                darkMode ? 'bg-slate-800/70 border-slate-700/70' : 'bg-white border-gray-200'
                              }`}
                            >
                              <div className="shrink-0">
                                <AchievementBadge
                                  achievementId={ach.id}
                                  rarity={ach.rarity}
                                  className="w-9 h-9"
                                  fallbackEmoji={ach.icon}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="font-black text-xs truncate">{ach.title}</span>
                                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                                    {ach.count}×
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${rarityBadge}`}>
                                    {ach.rarity}
                                  </span>
                                  {ach.dates.length > 0 && (
                                    <span className="text-[10px] opacity-55 truncate">
                                      {ach.dates[ach.dates.length - 1]}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* 4. SPIEL-HISTORIE TAB */}
          {activeSubTab === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] opacity-60">
                <span>Gefiltert nach: {currentModeTab === 'Standard' ? 'Standardspiel' : currentModeTab}</span>
                <span>{historyList.length} Einträge</span>
              </div>

              {historyList.length === 0 ? (
                <div className="text-center py-8 opacity-60 text-xs">
                  Keine Spiele für {currentModeTab === 'Standard' ? 'Standardspiel' : currentModeTab} gefunden.
                </div>
              ) : (
                <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
                  {historyList.map((item, idx) => {
                    const isSpeed = matchesGameMode(item.game_mode || item.gameMode, 'Speedwiegen');
                    const isTeam = matchesGameMode(item.game_mode || item.gameMode, 'Teamwiegen');
                    const normSpeed = isSpeed ? getSpeedNormalized(item) : null;

                    return (
                      <div
                        key={item.id ? `hist_${item.id}` : `hist_${idx}_${item.date}`}
                        className={`p-3 rounded-2xl border flex justify-between items-center text-xs ${
                          darkMode ? 'bg-black/20 border-white/5' : 'bg-gray-50 border-black/5'
                        }`}
                      >
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold">{item.date}</span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 opacity-75">
                              {normalizeGameMode(item.game_mode || item.gameMode)}
                            </span>
                            {item.tournament_name && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">
                                [{item.tournament_name}]
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] opacity-50 block mt-0.5">
                            {isSpeed
                              ? `${normSpeed?.levels} Stufen • Zeit: ${normSpeed?.timeSec.toFixed(1)}s`
                              : isTeam
                              ? `Teamwertung: ${item.schnaepse ?? item.schnapse ?? item.schnaps ?? 0} Punkte`
                              : `${item.schnaepse ?? item.schnapse ?? item.schnaps ?? 0} Schnäpse`}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="font-black text-sm text-emerald-400">
                            {isSpeed
                              ? `Ø ${normSpeed?.avgDist.toFixed(2)}g`
                              : `Ø ${Number(item.avg || 0).toFixed(2)}g`}
                          </span>
                          <span className="block text-[10px] opacity-60">
                            {isSpeed
                              ? `Score: ${normSpeed?.score.toFixed(1)}`
                              : `Total: ${(Number(item.total) || (Number(item.avg || 0) + Number(item.schnaepse ?? item.schnapse ?? item.schnaps ?? 0))).toFixed(2)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. ACHIEVEMENTS TAB */}
          {activeSubTab === 'achievements' && (() => {
            const totalAwardsCount = playerAchievementsList.reduce((acc, a) => acc + a.count, 0);

            const filteredAchs = playerAchievementsList.filter(ach => {
              if (selectedAchRarity !== 'all' && ach.rarity !== selectedAchRarity) {
                return false;
              }
              if (achSearchQuery.trim()) {
                const q = achSearchQuery.trim().toLowerCase();
                const matchTitle = ach.title.toLowerCase().includes(q);
                const matchDesc = ach.description.toLowerCase().includes(q);
                if (!matchTitle && !matchDesc) return false;
              }
              return true;
            });

            return (
              <div className="space-y-3">
                {/* Header Stats & Filter */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-500 flex items-center space-x-1">
                      <i className="fas fa-trophy"></i>
                      <span>Freigeschaltete Badges ({playerAchievementsList.length})</span>
                    </span>
                    <span className="text-[11px] opacity-60 font-bold">
                      • {totalAwardsCount}× insgesamt
                    </span>
                  </div>

                  {/* Search input */}
                  <div className="relative flex-1 max-w-xs">
                    <i className="fas fa-search absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] opacity-40"></i>
                    <input
                      type="text"
                      value={achSearchQuery}
                      onChange={e => setAchSearchQuery(e.target.value)}
                      placeholder="Achievement suchen..."
                      className={`w-full pl-7 pr-6 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                      }`}
                    />
                    {achSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setAchSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] opacity-50 hover:opacity-100 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Rarity filter chips */}
                <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-[11px] scrollbar-thin">
                  {(['all', 'legendary', 'epic', 'rare', 'uncommon', 'common'] as const).map(rKey => {
                    const count = rKey === 'all'
                      ? playerAchievementsList.length
                      : playerAchievementsList.filter(a => a.rarity === rKey).length;
                    const label = {
                      all: 'Alle',
                      legendary: 'Legendary',
                      epic: 'Epic',
                      rare: 'Rare',
                      uncommon: 'Uncommon',
                      common: 'Common'
                    }[rKey];

                    return (
                      <button
                        key={rKey}
                        type="button"
                        onClick={() => setSelectedAchRarity(rKey)}
                        className={`px-2.5 py-1 rounded-lg font-bold border transition-all cursor-pointer whitespace-nowrap ${
                          selectedAchRarity === rKey
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 shadow-sm'
                            : 'opacity-60 hover:opacity-100 border-transparent bg-black/5 dark:bg-white/5'
                        }`}
                      >
                        {label} ({count})
                      </button>
                    );
                  })}
                </div>

                {/* Achievements List */}
                {filteredAchs.length === 0 ? (
                  <div className="text-center py-10 opacity-60 text-xs space-y-2">
                    <div className="text-3xl">🏆</div>
                    <p className="font-bold">Keine Errungenschaften gefunden.</p>
                    {playerAchievementsList.length === 0 ? (
                      <p className="text-[11px] opacity-75">Dieser Spieler hat bisher noch keine Errungenschaften freigeschaltet.</p>
                    ) : (
                      <p className="text-[11px] opacity-75">Keine Treffer für den aktuellen Such- oder Raritätsfilter.</p>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[44vh] overflow-y-auto pr-1">
                    {filteredAchs.map((ach) => {
                      const rarityBadge = {
                        common: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
                        uncommon: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
                        rare: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
                        epic: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
                        legendary: 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                      }[ach.rarity] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';

                      return (
                        <div
                          key={ach.id}
                          className={`p-3 rounded-2xl border flex flex-col justify-between transition-all ${
                            darkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-gray-50/90 border-gray-200'
                          }`}
                        >
                          <div className="flex items-start space-x-2.5">
                            <div className="flex items-center justify-center shrink-0">
                              <AchievementBadge
                                achievementId={ach.id}
                                rarity={ach.rarity}
                                className="w-11 h-11"
                                fallbackEmoji={ach.icon}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1 flex-wrap">
                                <h5 className="font-black text-xs truncate">{ach.title}</h5>
                                <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${rarityBadge}`}>
                                  {ach.rarity}
                                </span>
                              </div>
                              <p className="text-[11px] opacity-70 mt-0.5 leading-snug line-clamp-2">{ach.description}</p>
                            </div>
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-gray-500/10 flex items-center justify-between text-[10px]">
                            <span className="font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              {ach.count}× freigeschaltet
                            </span>
                            {ach.dates && ach.dates.length > 0 && (
                              <span className="opacity-60 truncate max-w-[150px]" title={ach.dates.join(', ')}>
                                {ach.dates[ach.dates.length - 1]}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Footer mit Schließen-Button */}
          <div className="pt-2 border-t border-gray-500/15">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-xl font-black uppercase text-xs tracking-widest border border-gray-500/20 opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-all"
            >
              Schließen
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default PlayerDetailsModal;
