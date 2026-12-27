import { supabase } from '../../supabaseClient';
import type { DuelGameView, OpenDuelLobby } from '../types/duel';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface DuelLobbiesResponse {
  success: boolean;
  myActiveGames: DuelGameView[];
  openFriendLobbies: OpenDuelLobby[];
  error?: string;
}

export interface DuelStateResponse {
  success: boolean;
  game?: DuelGameView;
  status?: number;
  alreadyFinished?: boolean;
  error?: string;
}

export async function fetchDuelLobbies(): Promise<DuelLobbiesResponse> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/active-games/duel/lobbies', { headers });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return {
        success: false,
        myActiveGames: [],
        openFriendLobbies: [],
        error: json?.error || 'Offene 1v1-Spiele konnten nicht geladen werden.',
      };
    }
    return {
      success: true,
      myActiveGames: json.myActiveGames || [],
      openFriendLobbies: json.openFriendLobbies || [],
    };
  } catch (err: any) {
    return {
      success: false,
      myActiveGames: [],
      openFriendLobbies: [],
      error: err?.message || 'Netzwerkfehler beim Laden der 1v1-Lobbys.',
    };
  }
}

export async function fetchDuelState(gameId: string): Promise<DuelStateResponse> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/active-games/duel/state?gameId=${encodeURIComponent(gameId)}`, {
      headers,
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { success: false, status: res.status, error: json?.error || 'Spielstatus konnte nicht geladen werden.' };
    }
    return { success: true, status: res.status, game: json.game };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Netzwerkfehler beim Laden des Spielstatus.' };
  }
}

export async function createDuelLobby(isShortMode: boolean): Promise<DuelStateResponse> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/active-games/duel/create', {
      method: 'POST',
      headers,
      body: JSON.stringify({ isShortMode }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { success: false, status: res.status, error: json?.error || '1v1-Lobby konnte nicht erstellt werden.' };
    }
    return { success: true, status: res.status, game: json.game };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Netzwerkfehler beim Erstellen.' };
  }
}

export async function joinDuelLobby(params: {
  gameId?: string;
  inviteCode?: string;
}): Promise<DuelStateResponse> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/active-games/duel/join', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { success: false, status: res.status, error: json?.error || 'Beitritt fehlgeschlagen.' };
    }
    return { success: true, status: res.status, game: json.game };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Netzwerkfehler beim Beitreten.' };
  }
}

export async function sendDuelAction(
  gameId: string,
  action:
    | 'submit_start_weight'
    | 'submit_target_weight'
    | 'submit_final_target'
    | 'submit_round_weight'
    | 'reveal_my_weight'
    | 'set_shared_scale_mode'
    | 'respond_shared_scale_mode'
    | 'abort',
  payload?: {
    weight?: number;
    targetWeight?: number;
    targetPlayerId?: string;
    enabled?: boolean;
    accept?: boolean;
  }
): Promise<DuelStateResponse> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/active-games/duel/action', {
      method: 'POST',
      headers,
      body: JSON.stringify({ gameId, action, ...(payload || {}) }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return {
        success: false,
        status: res.status,
        alreadyFinished: Boolean(json?.alreadyFinished),
        game: json?.game,
        error: json?.error || 'Aktion konnte nicht ausgeführt werden.',
      };
    }
    return { success: true, status: res.status, game: json.game };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Netzwerkfehler bei der Übertragung.' };
  }
}
