import { supabase, isSupabaseConfigured } from '../../supabaseClient';
import { triggerGameStartPush } from './pushService';
import { isTestRoleUser } from '../utils/roleUtils';

export interface ActiveGame {
  id: string;
  host_user_id: string;
  game_mode: string;
  status: 'in_progress' | 'finished';
  current_round: number;
  players: any[];
  game_data: any;
  created_at: string;
  updated_at: string;
  host_profile?: {
    id: string;
    username: string;
    avatar_url?: string | null;
    title?: string;
    level?: number;
    name_bg_color?: string | null;
    name_glow?: string | null;
    role?: string;
    isTestUser?: boolean;
  };
  spectators_count?: number;
}

export interface SpectatorPresenceUser {
  user_id: string;
  username: string;
  avatar_url?: string | null;
  title?: string;
  is_host?: boolean;
  joined_at?: string;
}

/**
 * Stellt sicher, dass das Feld avatar_url für jeden Spieler im players-Array gesetzt ist.
 * Falls nicht vorhanden, werden fehlende Profilbilder über die 'profiles'-Tabelle nachgeladen.
 */
export async function normalizePlayersWithAvatar(players: any[]): Promise<any[]> {
  if (!Array.isArray(players)) return [];

  const normalized = players.map(p => {
    if (!p || typeof p !== 'object') return p;
    const avatar = p.avatar_url || p.imageUrl || null;
    return {
      ...p,
      avatar_url: avatar,
      imageUrl: avatar
    };
  });

  // Sammle Spieler mit fehlendem avatar_url, die eine userId besitzen
  const missingUserIds = normalized
    .filter(p => (!p.avatar_url || String(p.avatar_url).trim() === '') && p.userId)
    .map(p => p.userId);

  if (missingUserIds.length > 0 && isSupabaseConfigured()) {
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, avatar_url, username')
        .in('id', missingUserIds);

      if (!error && profiles && profiles.length > 0) {
        const avatarMap = new Map<string, string>();
        profiles.forEach(pr => {
          if (pr.avatar_url) avatarMap.set(pr.id, pr.avatar_url);
        });

        normalized.forEach(p => {
          if ((!p.avatar_url || String(p.avatar_url).trim() === '') && p.userId && avatarMap.has(p.userId)) {
            const found = avatarMap.get(p.userId)!;
            p.avatar_url = found;
            p.imageUrl = found;
          }
        });
      }
    } catch (e) {
      console.warn('normalizePlayersWithAvatar: Error fetching profiles:', e);
    }
  }

  return normalized;
}

/**
 * Synchroner Fallback für normalizePlayersWithAvatar
 */
export function normalizePlayersWithAvatarSync(players: any[]): any[] {
  if (!Array.isArray(players)) return [];
  return players.map(p => {
    if (!p || typeof p !== 'object') return p;
    const avatar = p.avatar_url || p.imageUrl || null;
    return {
      ...p,
      avatar_url: avatar,
      imageUrl: avatar
    };
  });
}

/**
 * Erstellt ein neues aktives Spiel in der active_games Tabelle
 */
export async function createActiveGame(params: {
  hostUserId: string;
  gameMode: string;
  currentRound?: number;
  players: any[];
  gameData: any;
}): Promise<string | null> {
  if (!isSupabaseConfigured() || !params.hostUserId) return null;

  try {
    const normalizedPlayers = await normalizePlayersWithAvatar(params.players);
    const payload = {
      host_user_id: params.hostUserId,
      game_mode: params.gameMode,
      status: 'in_progress',
      current_round: params.currentRound || 1,
      players: normalizedPlayers,
      game_data: params.gameData || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('active_games')
      .insert(payload)
      .select('id')
      .single();

    if (error) {
      console.warn('createActiveGame error:', error.message);
      return null;
    }

    if (data?.id) {
      triggerGameStartPush({
        hostUserId: params.hostUserId,
        gameMode: params.gameMode,
        gameId: data.id
      });
    }

    return data?.id || null;
  } catch (err: any) {
    console.error('createActiveGame exception:', err);
    return null;
  }
}

/**
 * Aktualisiert ein laufendes Spiel (Runden, Spieler, Zwischenstände)
 */
export async function updateActiveGame(
  gameId: string,
  params: {
    currentRound?: number;
    players?: any[];
    gameData?: any;
    status?: 'in_progress' | 'finished';
  }
): Promise<boolean> {
  if (!isSupabaseConfigured() || !gameId) return false;

  try {
    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString()
    };

    if (params.currentRound !== undefined) updatePayload.current_round = params.currentRound;
    if (params.players !== undefined) {
      updatePayload.players = await normalizePlayersWithAvatar(params.players);
    }
    if (params.gameData !== undefined) updatePayload.game_data = params.gameData;
    if (params.status !== undefined) updatePayload.status = params.status;

    const { error } = await supabase
      .from('active_games')
      .update(updatePayload)
      .eq('id', gameId);

    if (error) {
      console.warn('updateActiveGame error:', error.message);
      return false;
    }

    return true;
  } catch (err: any) {
    console.error('updateActiveGame exception:', err);
    return false;
  }
}

/**
 * Setzt den Status auf 'finished'
 */
export async function finishActiveGame(gameId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !gameId) return false;

  try {
    const { error } = await supabase
      .from('active_games')
      .update({
        status: 'finished',
        updated_at: new Date().toISOString()
      })
      .eq('id', gameId);

    if (error) {
      console.warn('finishActiveGame error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('finishActiveGame exception:', err);
    return false;
  }
}

/**
 * Löscht ein aktives Spiel (z. B. bei Spielabbruch im Setup)
 */
export async function deleteActiveGame(gameId: string): Promise<boolean> {
  if (!isSupabaseConfigured() || !gameId) return false;

  try {
    const { error } = await supabase
      .from('active_games')
      .delete()
      .eq('id', gameId);

    return !error;
  } catch (err) {
    console.error('deleteActiveGame exception:', err);
    return false;
  }
}

async function getActiveGameAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}

/**
 * Beendet oder bricht ein aktives Spiel ab (setzt status = 'finished' und startet den 30-Minuten-Löschtimer)
 */
export async function abortActiveGame(gameId: string): Promise<boolean> {
  if (!gameId) return false;
  try {
    const url = typeof window !== 'undefined' ? '/api/active-games/finish' : 'http://localhost:3000/api/active-games/finish';
    const headers = await getActiveGameAuthHeaders();
    fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ gameId }),
      keepalive: true
    }).catch(() => {});
  } catch {}

  return await finishActiveGame(gameId);
}

/**
 * Bereinigt Spiele mit status: 'finished', die älter als 30 Minuten sind,
 * sowie abgebrochene Spiele, die seit mehr als 30 Minuten inaktiv sind.
 */
export async function cleanupFinishedActiveGames(): Promise<number> {
  // 1. Serverseitige Bereinigung über Admin-Rechte (löscht zuverlässig ohne RLS-Blockaden)
  try {
    const url = typeof window !== 'undefined' ? '/api/active-games/cleanup' : 'http://localhost:3000/api/active-games/cleanup';
    const headers = await getActiveGameAuthHeaders();
    const res = await fetch(url, { method: 'POST', headers });
    if (res.status === 401 || res.status === 403) {
      return 0;
    }
    if (res.ok) {
      const json = await res.json();
      if (json && typeof json.deleted === 'number') {
        return json.deleted;
      }
    }
  } catch (apiErr) {
    console.warn('cleanupFinishedActiveGames API call failed, using client fallback:', apiErr);
  }

  // 2. Clientseitiger Fallback über Supabase
  if (!isSupabaseConfigured()) return 0;

  try {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    
    // Finished games älter als 30 Minuten
    const { data: d1 } = await supabase
      .from('active_games')
      .delete()
      .eq('status', 'finished')
      .lt('updated_at', thirtyMinutesAgo)
      .select('id');

    // Inaktive/abgebrochene Spiele älter als 30 Minuten
    const { data: d2 } = await supabase
      .from('active_games')
      .delete()
      .lt('updated_at', thirtyMinutesAgo)
      .select('id');

    return (d1?.length || 0) + (d2?.length || 0);
  } catch (err) {
    console.error('cleanupFinishedActiveGames exception:', err);
    return 0;
  }
}

/**
 * Löscht ALLE Live-Spiele (Admin-Funktion für hängengebliebene Spiele)
 */
export async function adminClearAllActiveGames(): Promise<{ success: boolean; count?: number; error?: string }> {
  // 1. Serverseitig mit Admin Service Role
  try {
    const url = typeof window !== 'undefined' ? '/api/active-games/clear-all' : 'http://localhost:3000/api/active-games/clear-all';
    const headers = await getActiveGameAuthHeaders();
    const res = await fetch(url, { method: 'POST', headers });
    if (res.status === 401 || res.status === 403) {
      let errMsg = 'Keine Berechtigung zum Löschen aller Live-Spiele.';
      try {
        const errJson = await res.json();
        if (errJson?.error) errMsg = errJson.error;
      } catch {}
      return { success: false, error: errMsg };
    }
    if (res.ok) {
      const json = await res.json();
      return { success: true, count: json.deleted || 0 };
    }
  } catch (e) {
    console.warn('API clear-all failed, trying client fallback:', e);
  }

  // 2. Clientseitiger Fallback
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('active_games')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000')
        .select('id');

      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true, count: data?.length || 0 };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  }

  return { success: false, error: 'Datenbank nicht erreichbar' };
}

/**
 * Prüft, ob ein Nutzer in einem aktiven Spiel als Host, Mitspieler oder 1v1-Gast teilnimmt.
 */
export function isUserParticipantInGame(
  game: Partial<ActiveGame> | null | undefined,
  userId: string | null | undefined
): boolean {
  if (!game || !userId) return false;
  if (game.host_user_id === userId) return true;
  if (Array.isArray(game.players)) {
    if (game.players.some((p: any) => p && (p.userId === userId || p.id === userId))) {
      return true;
    }
  }
  const gd = game.game_data;
  if (gd && typeof gd === 'object') {
    if (gd.hostId === userId || gd.guestId === userId) return true;
  }
  return false;
}

export const RESUMABLE_MAX_AGE_MS = 30 * 60 * 1000;

export interface ResumableGameSummary {
  id: string;
  host_user_id: string;
  isHost: boolean;
  game_mode: string;
  current_round: number;
  players: Array<{
    id?: string;
    userId?: string;
    name: string;
    avatar_url?: string | null;
  }>;
  created_at: string;
  updated_at: string;
  isDuel: boolean;
  isTeam: boolean;
  isTournament: boolean;
  phase?: string | null;
  gameState?: string | null;
}

/**
 * Lädt alle eigenen laufenden Spiele innerhalb des 30-Minuten-Zeitfensters (ohne Speedwiegen).
 */
export async function fetchResumableActiveGames(
  accessToken?: string | null
): Promise<{ success: boolean; games: ResumableGameSummary[]; maxAgeMs?: number; error?: string }> {
  try {
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (isSupabaseConfigured()) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
    }
    if (!headers.Authorization) {
      return { success: false, games: [], error: 'Nicht angemeldet.' };
    }
    const res = await fetch('/api/active-games/resumable', { method: 'GET', headers });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        games: [],
        error: json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      maxAgeMs: typeof json.maxAgeMs === 'number' ? json.maxAgeMs : RESUMABLE_MAX_AGE_MS,
      games: Array.isArray(json.games) ? json.games : [],
    };
  } catch (err: any) {
    return { success: false, games: [], error: err?.message || String(err) };
  }
}

/**
 * Prüft Berechtigung & Gültigkeit serverseitig und liefert den vollständigen Spielstand zum Fortsetzen.
 */
export async function resumeActiveGame(
  gameId: string,
  accessToken?: string | null
): Promise<{
  success: boolean;
  status?: number;
  isDuel?: boolean;
  gameId?: string;
  game?: ActiveGame;
  error?: string;
}> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (isSupabaseConfigured()) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
    }
    const res = await fetch('/api/active-games/resume', {
      method: 'POST',
      headers,
      body: JSON.stringify({ gameId }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        status: res.status,
        error: json?.error || `Fehler beim Fortsetzen (HTTP ${res.status})`,
      };
    }
    return {
      success: true,
      status: res.status,
      isDuel: Boolean(json.isDuel),
      gameId: json.gameId || json.game?.id || gameId,
      game: json.game,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || String(err) };
  }
}

/**
 * Lädt alle aktuell laufenden Spiele ('in_progress'), deren Host ein akzeptierter Freund ist
 */
export async function fetchFriendsActiveGames(
  currentUserId: string,
  options?: { viewerIsAdmin?: boolean }
): Promise<ActiveGame[]> {
  if (!isSupabaseConfigured() || !currentUserId) return [];
  const viewerIsAdmin = options?.viewerIsAdmin === true;

  try {
    // 1. Akzeptierte Freundschaften ermitteln
    const { data: friendships, error: fError } = await supabase
      .from('friendships')
      .select('requester_id, receiver_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`);

    if (fError) {
      console.warn('Error fetching friendships for active games:', fError.message);
      return [];
    }

    const friendIds: string[] = [];
    (friendships || []).forEach(f => {
      if (f.requester_id === currentUserId && f.receiver_id) {
        friendIds.push(f.receiver_id);
      } else if (f.receiver_id === currentUserId && f.requester_id) {
        friendIds.push(f.requester_id);
      }
    });

    if (friendIds.length === 0) {
      return [];
    }

    // 2. Aktive Spiele der Freunde abrufen
    const { data: activeGames, error: gError } = await supabase
      .from('active_games')
      .select('*')
      .eq('status', 'in_progress')
      .in('host_user_id', friendIds)
      .order('created_at', { ascending: false });

    if (gError) {
      console.warn('Error fetching active games of friends:', gError.message);
      return [];
    }

    if (!activeGames || activeGames.length === 0) {
      return [];
    }

    // 3. Profile der Hosts laden
    const hostUserIds = Array.from(new Set(activeGames.map(g => g.host_user_id).filter(Boolean)));
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, selected_title, active_title, title, level, xp, name_bg_color, name_glow, role')
      .in('id', hostUserIds);

    const profileMap = new Map<string, any>();
    const testHostIds = new Set<string>();
    (profiles || []).forEach(p => {
      const hostIsTest = isTestRoleUser(p);
      if (hostIsTest) {
        testHostIds.add(p.id);
      }
      profileMap.set(p.id, {
        id: p.id,
        username: p.username || 'Freund',
        avatar_url: p.avatar_url || null,
        title: p.selected_title || p.active_title || p.title || '',
        level: p.level || 1,
        name_bg_color: p.name_bg_color || null,
        name_glow: p.name_glow || null,
        ...(viewerIsAdmin && hostIsTest ? { role: p.role, isTestUser: true } : {})
      });
    });

    const visibleGames = activeGames.filter(g => {
      if (isUserParticipantInGame(g, currentUserId)) return false;
      if (!viewerIsAdmin && testHostIds.has(g.host_user_id)) return false;
      return true;
    });

    const enrichedGames: ActiveGame[] = visibleGames.map(g => ({
      ...g,
      host_profile: profileMap.get(g.host_user_id) || {
        id: g.host_user_id,
        username: 'Freund',
        avatar_url: null,
        title: '',
        level: 1
      }
    }));

    return enrichedGames;
  } catch (err: any) {
    console.error('fetchFriendsActiveGames exception:', err);
    return [];
  }
}
