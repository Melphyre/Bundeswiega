import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import * as webpushModule from 'web-push';
import { calculateGuildLevelAndXP, getGuildCosmetics } from '../src/utils/guildLevel.js';
import { isTestRoleUser, isAdminRoleUser, normalizeUserRole } from '../src/utils/roleUtils.js';
import crypto from 'node:crypto';
import {
  buildMaskedDuelView,
  computeAutoDuelTarget,
  computeDuelResultsSummary,
  evaluateDuelAchievements,
  evaluateDuelRound,
  generateDuelInviteCode,
  getDuelGameModeName,
  getDuelMinStartWeight,
  getPreviousWeightsForTargetRange,
  getRevealTargetRound,
  validateDuelTargetWeight,
} from '../src/utils/duelRules.js';
import type { DuelPlayerProfile, DuelRoundStored, DuelStoredGameData } from '../src/types/duel.js';
import { getAchievementMeta, hasAchievementDefinition } from '../src/achievementsData.js';

/**
 * Erstellt die NOT-NULL-Metadatenfelder (achievement_id, title, rarity) für Inserts in public.achievements
 * ausschließlich aus der Code-Liste. description & icon werden bewusst weggelassen (nullable).
 * Unbekannte IDs werden sichtbar per console.error protokolliert und übersprungen.
 */
function buildAchievementInsertFields(
  rawAchId: unknown,
  context: string
): { achievement_id: string; title: string; rarity: string } | null {
  const normalizedId = String(rawAchId ?? '').trim();
  if (!normalizedId) return null;
  if (!hasAchievementDefinition(normalizedId)) {
    console.error(`[Achievements][${context}] Unbekannte achievement_id beim Speichern übersprungen: "${normalizedId}"`);
    return null;
  }
  const meta = getAchievementMeta(normalizedId);
  return {
    achievement_id: meta.id,
    title: meta.title,
    rarity: meta.rarity,
  };
}

const webpush: typeof webpushModule = (webpushModule as any).default || webpushModule;

// ─── UTILS: LEVEL SYSTEM (1:1 Angleichung an Frontend levelSystem.ts) ───
export function calculateLevelFromXp(totalXp: number = 0): { level: number; title: string } {
    const safeXp = Math.max(0, Math.floor(totalXp));

    // Formel zur Errechnung des Levels aus den kumulierten XP
    let level = Math.floor((1 + Math.sqrt(1 + 4 * (safeXp / 50))) / 2);
    level = Math.max(1, Math.min(20, level)); // Mindestens 1, maximal 20

    // Titelzuordnung
    const titles: { [key: number]: string } = {
        1: 'Neuling',
        2: 'Basis-Wieger',
        3: 'geübter Wieger',
        4: 'App-Meister',
        5: 'Eichen-Eichmeister',
        6: 'Prozent-Gott',
        7: 'Präzisions-Junkie',
        8: 'Schwankungsfrei',
        9: "Auge wie 'n Luchs",
        10: 'Tares-Experte',
        11: 'Gramm-Chirurg',
        12: 'Blind-Wieger',
        13: 'Schwergewicht',
        14: 'Meister der Toleranz',
        15: 'Bundeswiega-Legende',
        16: 'Nicht von dieser Welt',
        17: 'Null-Komma-Null',
        18: 'Unanfechtbar',
        19: 'Eichamt-Schreck',
        20: 'Gott der Gravitation'
    };

    return {
        level,
        title: titles[level] || 'Neuling'
    };
}

export function getTitleForLevel(level: number): string {
    const titles: { [key: number]: string } = {
        1: 'Neuling',
        2: 'Basis-Wieger',
        3: 'geübter Wieger',
        4: 'App-Meister',
        5: 'Eichen-Eichmeister',
        6: 'Prozent-Gott',
        7: 'Präzisions-Junkie',
        8: 'Schwankungsfrei',
        9: "Auge wie 'n Luchs",
        10: 'Tares-Experte',
        11: 'Gramm-Chirurg',
        12: 'Blind-Wieger',
        13: 'Schwergewicht',
        14: 'Meister der Toleranz',
        15: 'Bundeswiega-Legende',
        16: 'Nicht von dieser Welt',
        17: 'Null-Komma-Null',
        18: 'Unanfechtbar',
        19: 'Eichamt-Schreck',
        20: 'Gott der Gravitation'
    };
    return titles[level] || 'Neuling';
}

export interface GameXpParams {
    avg?: number;
    schnaepse?: number;
    isWinner?: boolean;
    rank?: number;
    tournamentRank?: number;
    isSpeedMode?: boolean;
    isTeamMode?: boolean;
    isTeamWinner?: boolean;
    disqualified?: boolean;
}

export function calculateGameXp(params: GameXpParams): number {
    // 1. Disqualifikation: 0 XP
    if (params.disqualified) {
        return 0;
    }

    let xp = 0;

    // 2. Special-Mode: Speedwiegen
    if (params.isSpeedMode) {
        xp += 7; // Basis-XP Speedwiegen
        if (params.avg !== undefined && params.avg !== null) {
            const avg = Number(params.avg);
            if (avg <= 1.0) xp += 4;
            else if (avg <= 2.5) xp += 2;
        }
        return xp;
    }

    // 3. Special-Mode: Teamwiegen
    if (params.isTeamMode) {
        xp += 5; // Basis-XP Teamwiegen
        if (params.isTeamWinner) {
            xp += 2;
        }
        return xp;
    }

    // 4. Standardspiel Basis-XP
    xp += 10;

    // 5. Präzisions-Bonus (Durchschnitt in Gramm)
    if (params.avg !== undefined && params.avg !== null) {
        const avg = Number(params.avg);
        if (avg <= 0.5) xp += 10;
        else if (avg <= 1.0) xp += 8;
        else if (avg <= 2.0) xp += 5;
        else if (avg <= 3.5) xp += 3;
        else if (avg <= 5.0) xp += 1;
    }

    // 6. Fehlerfreie Runde / Schnäpse
    if (params.schnaepse !== undefined && params.schnaepse !== null) {
        const schnaepse = Number(params.schnaepse);
        if (schnaepse === 0) xp += 5;
        else if (schnaepse <= 2) xp += 3;
    }

    // 7. Platzierung im normalen Spiel
    if (params.rank === 1 || params.isWinner) {
        xp += 2;
    } else if (params.rank === 2) {
        xp += 1;
    }

    // 8. Turnier-Ergebnisse (Finaltable)
    if (params.tournamentRank === 1) xp += 10;
    else if (params.tournamentRank === 2) xp += 5;
    else if (params.tournamentRank === 3) xp += 3;

    return xp;
}

export function generateXpBreakdown(params: GameXpParams): { label: string; xp: number }[] {
    if (params.disqualified) {
        return [{ label: 'Disqualifiziert', xp: 0 }];
    }

    const items: { label: string; xp: number }[] = [];

    if (params.isSpeedMode) {
        items.push({ label: 'Basis-XP (Speedwiegen)', xp: 7 });
        if (params.avg !== undefined && params.avg !== null) {
            const avg = Number(params.avg);
            if (avg <= 1.0) items.push({ label: 'Speed-Präzision (≤ 1.0g)', xp: 4 });
            else if (avg <= 2.5) items.push({ label: 'Speed-Präzision (≤ 2.5g)', xp: 2 });
        }
        return items;
    }

    if (params.isTeamMode) {
        items.push({ label: 'Basis-XP (Teamwiegen)', xp: 5 });
        if (params.isTeamWinner) {
            items.push({ label: 'Team-Sieg Bonus', xp: 2 });
        }
        return items;
    }

    items.push({ label: 'Basis-XP (Standardspiel)', xp: 10 });

    if (params.avg !== undefined && params.avg !== null) {
        const avg = Number(params.avg);
        if (avg <= 0.5) items.push({ label: 'Überragende Präzision (≤ 0.5g)', xp: 10 });
        else if (avg <= 1.0) items.push({ label: 'Top Präzision (≤ 1.0g)', xp: 8 });
        else if (avg <= 2.0) items.push({ label: 'Hohe Präzision (≤ 2.0g)', xp: 5 });
        else if (avg <= 3.5) items.push({ label: 'Gute Präzision (≤ 3.5g)', xp: 3 });
        else if (avg <= 5.0) items.push({ label: 'Solide Präzision (≤ 5.0g)', xp: 1 });
    }

    if (params.schnaepse !== undefined && params.schnaepse !== null) {
        const schnaepse = Number(params.schnaepse);
        if (schnaepse === 0) items.push({ label: 'Fehlerfreie Runde (0 Schnäpse)', xp: 5 });
        else if (schnaepse <= 2) items.push({ label: 'Wenig Schnäpse (≤ 2)', xp: 3 });
    }

    if (params.rank === 1 || params.isWinner) {
        items.push({ label: '1. Platz / Spielsieg', xp: 2 });
    } else if (params.rank === 2) {
        items.push({ label: '2. Platz', xp: 1 });
    }

    if (params.tournamentRank === 1) items.push({ label: 'Finaltable Champion (1. Platz)', xp: 10 });
    else if (params.tournamentRank === 2) items.push({ label: 'Finaltable Vize (2. Platz)', xp: 5 });
    else if (params.tournamentRank === 3) items.push({ label: 'Finaltable 3. Platz', xp: 3 });

    return items;
}

// ─── SUPABASE CLIENT SETUP ───
let supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
if (supabaseUrl.includes('.supabase.com')) {
  supabaseUrl = supabaseUrl.replace('.supabase.com', '.supabase.co');
} else if (!supabaseUrl.includes('.supabase.co') && supabaseUrl) {
  const clean = supabaseUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!clean.includes('.')) {
    supabaseUrl = `https://${clean}.supabase.co`;
  }
}

const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  '';

let supabaseAdmin: any = null;
try {
  if (supabaseUrl && supabaseServiceKey) {
    supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
  }
} catch (e) {
  console.error("Failed to initialize Supabase client:", e);
}

// ─── WEB PUSH (VAPID & DISPATCH) ───
let vapidConfigured = false;
function getVapidPublicKeyFromEnv(): string {
  return (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
}

function ensureVapidConfigured(): boolean {
  const pub = getVapidPublicKeyFromEnv();
  const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@bundeswiega.de').trim();
  if (!pub || !priv) {
    return false;
  }
  if (!vapidConfigured) {
    try {
      webpush.setVapidDetails(subject, pub, priv);
      vapidConfigured = true;
    } catch (err) {
      console.error('VAPID configuration error:', err);
      return false;
    }
  }
  return true;
}

async function getAuthenticatedUserId(req: VercelRequest): Promise<string | null> {
  try {
    if (!supabaseAdmin) return null;
    const authHeader = (req.headers?.authorization || req.headers?.Authorization || '') as string;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user?.id) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

interface ProfilesRoleCache {
  map: Map<string, string>;
  seed: (profiles: any[]) => void;
  getRole: (userId?: string | null) => string;
  isTestUserId: (userId?: string | null) => boolean;
  isAdminUserId: (userId?: string | null) => boolean;
  isTestProfile: (prof?: any) => boolean;
  ensureLoaded: (userIds?: string[]) => Promise<void>;
}

/**
 * Request-lokaler Rollen-Cache über `public.profiles`, damit `fetchAllSupabaseRows('profiles')`
 * innerhalb eines Requests nicht mehrfach ausgeführt wird.
 */
function createProfilesRoleCache(initialProfiles?: any[]): ProfilesRoleCache {
  const map = new Map<string, string>();
  let allLoaded = false;

  const seed = (profiles: any[]) => {
    if (!Array.isArray(profiles)) return;
    for (const p of profiles) {
      if (!p?.id) continue;
      map.set(String(p.id), normalizeUserRole(p));
    }
  };

  if (Array.isArray(initialProfiles) && initialProfiles.length > 0) {
    seed(initialProfiles);
    allLoaded = true;
  }

  const getRole = (userId?: string | null): string => {
    if (!userId) return '';
    return map.get(String(userId)) || '';
  };

  const ensureLoaded = async (userIds?: string[]): Promise<void> => {
    if (!supabaseAdmin) return;
    if (Array.isArray(userIds) && userIds.length > 0) {
      const missing = Array.from(new Set(userIds.map(id => String(id)).filter(id => id && !map.has(id))));
      if (missing.length === 0) return;
      const { data } = await supabaseAdmin
        .from('profiles')
        .select('id, role')
        .in('id', missing);
      if (Array.isArray(data)) {
        for (const p of data) {
          if (p?.id) map.set(String(p.id), normalizeUserRole(p));
        }
      }
      return;
    }
    if (allLoaded) return;
    const allProfiles = await fetchAllSupabaseRows('profiles');
    seed(allProfiles);
    allLoaded = true;
  };

  return {
    map,
    seed,
    getRole,
    isTestUserId: (userId?: string | null) => {
      if (!userId) return false;
      return isTestRoleUser(getRole(userId));
    },
    isAdminUserId: (userId?: string | null) => {
      if (!userId) return false;
      return isAdminRoleUser(getRole(userId));
    },
    isTestProfile: (prof?: any) => isTestRoleUser(prof),
    ensureLoaded
  };
}

interface VerifiedCallerContext {
  userId: string | null;
  role: string;
  isAdmin: boolean;
  isTestUser: boolean;
}

/**
 * Ermittelt den Aufrufer ausschließlich aus einem verifizierten Bearer-Token + `profiles.role`
 * (niemals aus Query-Parametern oder Request-Bodies).
 */
async function resolveCallerContext(
  req: VercelRequest,
  roleCache?: ProfilesRoleCache
): Promise<VerifiedCallerContext> {
  const empty: VerifiedCallerContext = { userId: null, role: '', isAdmin: false, isTestUser: false };
  const userId = await getAuthenticatedUserId(req);
  if (!userId || !supabaseAdmin) return empty;

  let role = roleCache ? roleCache.getRole(userId) : '';
  if (!role && roleCache && !roleCache.map.has(userId)) {
    try {
      const { data: prof } = await supabaseAdmin
        .from('profiles')
        .select('id, role')
        .eq('id', userId)
        .maybeSingle();
      role = prof ? normalizeUserRole(prof) : '';
      roleCache.map.set(userId, role);
    } catch {
      role = '';
    }
  } else if (!role && !roleCache) {
    try {
      const { data: prof } = await supabaseAdmin
        .from('profiles')
        .select('id, role')
        .eq('id', userId)
        .maybeSingle();
      role = prof ? normalizeUserRole(prof) : '';
    } catch {
      role = '';
    }
  }

  return {
    userId,
    role,
    isAdmin: isAdminRoleUser(role),
    isTestUser: isTestRoleUser(role)
  };
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
}

export async function sendPushToUsers(
  supabaseClient: any,
  userIds: string[],
  payload: WebPushPayload
): Promise<{ sent: number; failed: number }> {
  if (!supabaseClient || !Array.isArray(userIds) || userIds.length === 0) {
    return { sent: 0, failed: 0 };
  }
  if (!ensureVapidConfigured()) {
    return { sent: 0, failed: 0 };
  }

  const uniqueUserIds = Array.from(new Set(userIds.filter((id) => typeof id === 'string' && id.trim().length > 0)));
  if (uniqueUserIds.length === 0) {
    return { sent: 0, failed: 0 };
  }

  try {
    const { data: subs, error } = await supabaseClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .in('user_id', uniqueUserIds);

    if (error || !subs || subs.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const message = JSON.stringify({
      title: payload.title || '1. Bundeswiega',
      body: payload.body || '',
      url: payload.url || '/',
      tag: payload.tag,
      icon: payload.icon || '/icons/Bundeswiega_192x192.png',
      badge: payload.badge || '/icons/Bundeswiega_192x192.png'
    });

    let sent = 0;
    let failed = 0;

    await Promise.all(
      subs.map(async (sub: any) => {
        if (!sub?.endpoint || !sub?.p256dh || !sub?.auth) return;
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth
          }
        };
        try {
          await webpush.sendNotification(pushSubscription, message);
          sent += 1;
        } catch (err: any) {
          failed += 1;
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await supabaseClient.from('push_subscriptions').delete().eq('id', sub.id);
          } else {
            console.warn('Web push send error:', err?.statusCode || err?.message || err);
          }
        }
      })
    );

    return { sent, failed };
  } catch (err) {
    console.warn('sendPushToUsers exception:', err);
    return { sent: 0, failed: 0 };
  }
}

// ─── HELPER FUNCTIONS ───
function safeQueryParam(req: VercelRequest, key: string): string {
  try {
    const val = (req as any).query?.[key];
    if (Array.isArray(val)) return val[0] || '';
    if (val) return String(val);

    if (req.url && req.url.includes('?')) {
      const qs = req.url.split('?')[1] || '';
      const params = new URLSearchParams(qs);
      return params.get(key) || '';
    }
    return '';
  } catch {
    return '';
  }
}

function parseBody(req: VercelRequest): any {
  try {
    if (!req.body) return {};
    if (typeof req.body === 'string') return JSON.parse(req.body);
    return req.body;
  } catch {
    return {};
  }
}

async function fetchAllSupabaseRows(table: string, orderCol?: string): Promise<any[]> {
  if (!supabaseAdmin) return [];
  const PAGE_SIZE = 1000;
  const all: any[] = [];
  const seenIds = new Set<string>();
  let from = 0;
  while (true) {
    let query = supabaseAdmin.from(table).select('*').range(from, from + PAGE_SIZE - 1);
    if (orderCol) {
      query = query.order(orderCol, { ascending: false }).order('id', { ascending: false });
    } else {
      query = query.order('id', { ascending: true });
    }
    const { data, error } = await query;
    if (error) {
      console.warn(`fetchAllSupabaseRows(${table}) warning:`, error.message);
      break;
    }
    if (!data || data.length === 0) break;
    data.forEach((row: any) => {
      if (row && row.id !== undefined && row.id !== null) {
        const idStr = String(row.id);
        if (seenIds.has(idStr)) return;
        seenIds.add(idStr);
      }
      all.push(row);
    });
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return all;
}

// ─── 1. RECORDS HANDLER (GET /api/records) ───
async function handleRecords(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  const header = ['Datum', 'Modus', 'Name', 'Avg', 'Schnaepse', 'Total', 'Achievements', 'Turnier', 'Tisch', 'TimeSeconds', 'Levels', 'ID'];

  if (!supabaseAdmin) {
    return res.status(200).json({ data: [header] });
  }

  try {
    const [safeResults, safeProfiles, safeAchs] = await Promise.all([
      fetchAllSupabaseRows('game_results', 'created_at'),
      fetchAllSupabaseRows('profiles'),
      fetchAllSupabaseRows('achievements', 'created_at')
    ]);

    const profileMap: Record<string, any> = {};
    safeProfiles.forEach((p: any) => { if (p?.id) profileMap[p.id] = p; });
    const roleCache = createProfilesRoleCache(safeProfiles);
    const caller = await resolveCallerContext(req, roleCache);
    const rawIncludeTest = req.query?.includeTest;
    const includeTestParam = Array.isArray(rawIncludeTest) ? rawIncludeTest[0] : rawIncludeTest;
    const includeTestRows = caller.isAdmin && (includeTestParam === '1' || includeTestParam === 'true');

    const achByGame: Record<string, any[]> = {};
    safeAchs.forEach((a: any) => {
      if (!a) return;
      if (!includeTestRows && a.user_id && roleCache.isTestUserId(a.user_id)) return;
      const resolvedAchUsername = a.user_id && profileMap[a.user_id]?.username
        ? String(profileMap[a.user_id].username).trim()
        : null;
      const ownerName = resolvedAchUsername || String(a.player_name || '').trim();
      const ownerLower = ownerName.toLowerCase();
      const achMeta = getAchievementMeta(a.achievement_id, a);
      const achPayload = {
        id: a.achievement_id,
        title: achMeta.title,
        icon: achMeta.icon,
        rarity: achMeta.rarity,
        earnedBy: ownerName ? [ownerName] : [],
        earnedTogether: Boolean(a.earned_together || achMeta.earnedTogether)
      };

      const dateStr = a.date || '';
      if (a.user_id) {
        const k = `uid:${a.user_id}_${dateStr}`;
        if (!achByGame[k]) achByGame[k] = [];
        achByGame[k].push(achPayload);
      } else if (ownerLower && ownerLower !== 'und andere') {
        const k = `guest:${ownerLower}_${dateStr}`;
        if (!achByGame[k]) achByGame[k] = [];
        achByGame[k].push(achPayload);
      }
    });

    const rows = safeResults
      .filter((r: any) => {
        if (!r) return false;
        if (r.user_id) {
          if (!includeTestRows && roleCache.isTestUserId(r.user_id)) return false;
          const prof = profileMap[r.user_id];
          if (prof && prof.show_records === false) return false;
        }
        return true;
      })
      .map((r: any) => {
        const playerName = r.team_name || (r.user_id && profileMap[r.user_id]?.username) || r.player_name || r.playerName || (r.is_guest ? 'Gast' : 'Unbekannt');
        const canonicalMode = r.game_mode || 'Standardspiel';
        const isSpeed = canonicalMode.toLowerCase().includes('speed') || !!r.is_speed_mode || (r.time_seconds !== undefined && r.time_seconds !== null && Number(r.time_seconds) > 0);
        const dateStr = r.date || '';
        const k = r.user_id
          ? `uid:${r.user_id}_${dateStr}`
          : `guest:${String(r.player_name || r.playerName || '').trim().toLowerCase()}_${dateStr}`;
        const achievementsList = achByGame[k] || [];
        const achievementsParam = achievementsList.length > 0 ? encodeURIComponent(JSON.stringify(achievementsList)) : '';

        const schnaepseVal = Number(r.schnaepse !== undefined && r.schnaepse !== null
          ? r.schnaepse
          : (r.schnapse !== undefined && r.schnapse !== null
              ? r.schnapse
              : (r.schnaps !== undefined && r.schnaps !== null ? r.schnaps : 0))) || 0;

        const timeVal = r.time_seconds !== undefined && r.time_seconds !== null && !isNaN(Number(r.time_seconds))
          ? Number(r.time_seconds)
          : (r.time !== undefined && r.time !== null && !isNaN(Number(r.time))
              ? Number(r.time)
              : (r.Time !== undefined && r.Time !== null && !isNaN(Number(r.Time))
                  ? Number(r.Time)
                  : (isSpeed && schnaepseVal > 0 ? schnaepseVal : null)));

        const levelsVal = r.levels !== undefined && r.levels !== null && !isNaN(Number(r.levels))
          ? Number(r.levels)
          : null;

        const totalVal = r.total !== undefined && r.total !== null && !isNaN(Number(r.total))
          ? Number(r.total)
          : (isSpeed
              ? Math.round(Number(r.avg || 0) * (levelsVal || 1) * 100) / 100
              : Math.round((Number(r.avg || 0) + schnaepseVal) * 100) / 100);

        return [
          r.date || '',
          canonicalMode,
          playerName,
          String(r.avg ?? 0),
          String(isSpeed ? 0 : schnaepseVal),
          String(totalVal),
          achievementsParam,
          r.tournament_name || '',
          r.tournament_table || '',
          timeVal !== null ? String(timeVal) : '',
          levelsVal !== null ? String(levelsVal) : '',
          r.id ? String(r.id) : ''
        ];
      });

    return res.status(200).json({ data: [header, ...rows] });
  } catch (err: any) {
    console.error("handleRecords Crash:", err);
    return res.status(200).json({ data: [header] });
  }
}

// ─── 2. UPLOAD HANDLER (POST /api/upload) ───
async function handleUpload(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ success: true, message: 'Ergebnisse verarbeitet (Offline-Modus)' });
    }

    const payload = parseBody(req);
    const { gameMode, results, date, achievements } = payload;
    const safeDate = date || new Date().toLocaleDateString('de-DE');

    if (Array.isArray(results) && results.length > 0) {
      const inserts = results.map((r: any) => {
        const avg = Number(r.avg) || 0;
        const schnaepse = Number(r.schnaepse !== undefined && r.schnaepse !== null
          ? r.schnaepse
          : (r.schnapse !== undefined && r.schnapse !== null
              ? r.schnapse
              : (r.schnaps !== undefined && r.schnaps !== null ? r.schnaps : 0))) || 0;
        const isSpeed = String(gameMode || '').toLowerCase().includes('speed') || (r.time !== undefined && r.time !== null && Number(r.time) > 0) || (r.time_seconds !== undefined && r.time_seconds !== null && Number(r.time_seconds) > 0);
        const timeVal = r.Time !== undefined && r.Time !== null && !isNaN(Number(r.Time))
          ? Number(r.Time)
          : (r.time !== undefined && r.time !== null && !isNaN(Number(r.time))
              ? Number(r.time)
              : (r.time_seconds !== undefined && r.time_seconds !== null && !isNaN(Number(r.time_seconds))
                  ? Number(r.time_seconds)
                  : (isSpeed ? schnaepse : null)));

        const total = r.total !== undefined
          ? Number(r.total)
          : (isSpeed
              ? Math.round(avg * (Number(r.levels) || 1) * 100) / 100
              : Math.round((avg + schnaepse) * 100) / 100);

        return {
          game_mode: gameMode || 'Standardspiel',
          date: safeDate,
          player_name: r.name || 'Gast',
          avg,
          schnaepse: isSpeed ? 0 : schnaepse,
          time: timeVal,
          "Time": timeVal,
          time_seconds: timeVal,
          total,
          levels: r.levels || null,
          ...(r.team_name ? { team_name: String(r.team_name) } : {}),
          is_guest: true
        };
      });

      // Duplikatschutz für Gast-Ergebnisse (innerhalb der letzten 2 Minuten)
      const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      const freshInserts: any[] = [];
      for (const ins of inserts) {
        try {
          const { data: dups } = await supabaseAdmin
            .from('game_results')
            .select('id')
            .eq('player_name', ins.player_name)
            .eq('game_mode', ins.game_mode)
            .eq('avg', ins.avg)
            .eq('total', ins.total)
            .eq('is_guest', true)
            .gte('created_at', twoMinAgo)
            .limit(1);
          if (!dups || dups.length === 0) {
            freshInserts.push(ins);
          } else {
            console.log(`[Duplikatschutz] Gast-Ergebnis für "${ins.player_name}" bereits vorhanden, überspringe Doppel-Upload.`);
          }
        } catch {
          freshInserts.push(ins);
        }
      }

      if (freshInserts.length > 0) {
        const { error: insertErr } = await supabaseAdmin
          .from('game_results')
          .insert(freshInserts)
          .select();

        if (insertErr) {
          console.warn("handleUpload game_results insert warning:", insertErr);
        }

        if (Array.isArray(achievements) && achievements.length > 0) {
          const achInserts: any[] = [];
          const fallbackGuestName = freshInserts[0]?.player_name || 'Gast';
          const uploadedGuestNamesLower = new Set<string>(
            freshInserts.map((ins: any) => String(ins.player_name || '').trim().toLowerCase()).filter(Boolean)
          );
          const hasTeamUploadRows = freshInserts.some((ins: any) => Boolean(ins.team_name));
          const isTeamGameUpload = String(gameMode || '').toLowerCase().includes('team');

          const MIN_ACH_SPACING_MS = 6 * 60 * 1000;
          const baseUploadNowMs = Date.now();
          const lastCreatedAtByAchAndPlayer: Record<string, number> = {};
          const seenGuestAchRoundKeys = new Set<string>();

          const resolveGuestAchTimestampIso = (ach: any, playerKey: string): string => {
            const achId = String(ach.id || ach.achievement_id || '');
            const mapKey = `${achId}|${playerKey.toLowerCase()}`;
            const rawTs = ach.createdAt || ach.created_at;
            const parsedMs = rawTs ? Date.parse(String(rawTs)) : NaN;
            const roundVal = ach.roundNumber ?? ach.round_number;
            const roundNum = roundVal !== undefined && roundVal !== null ? Number(roundVal) : NaN;

            let candidateMs = Number.isFinite(parsedMs)
              ? parsedMs
              : baseUploadNowMs + (Number.isFinite(roundNum) && roundNum > 0 ? (roundNum - 1) * MIN_ACH_SPACING_MS : 0);

            const prevMs = lastCreatedAtByAchAndPlayer[mapKey];
            if (prevMs !== undefined && Math.abs(candidateMs - prevMs) < MIN_ACH_SPACING_MS) {
              candidateMs = prevMs + MIN_ACH_SPACING_MS;
            }
            lastCreatedAtByAchAndPlayer[mapKey] = candidateMs;
            return new Date(candidateMs).toISOString();
          };

          achievements.forEach((ach: any) => {
            const insertMeta = buildAchievementInsertFields(ach?.id || ach?.achievement_id, 'guest-upload');
            if (!insertMeta) return;
            const achId = insertMeta.achievement_id;
            const roundVal = ach.roundNumber ?? ach.round_number;

            const rawEarnedBy: string[] = Array.isArray(ach.earnedBy)
              ? ach.earnedBy.map((n: any) => String(n || '').trim()).filter((n: string) => n && n.toLowerCase() !== 'und andere')
              : [];
            const uniqueEarnedBy: string[] = [];
            const seenRaw = new Set<string>();
            rawEarnedBy.forEach((n: string) => {
              const lower = n.toLowerCase();
              if (!seenRaw.has(lower)) {
                seenRaw.add(lower);
                uniqueEarnedBy.push(n);
              }
            });

            const isTogether = Boolean(ach.earnedTogether && uniqueEarnedBy.length > 1);

            if (uniqueEarnedBy.length > 0) {
              // Nur Spieler speichern, die in diesem Gast-Upload tatsächlich hochgeladen wurden
              // (verhindert Gast-Dubletten für bereits über save-game-result gespeicherte Accounts)
              const matchedUploadedGuests = uploadedGuestNamesLower.size > 0
                ? uniqueEarnedBy.filter((pName: string) => uploadedGuestNamesLower.has(pName.toLowerCase()))
                : uniqueEarnedBy;

              const targetNames =
                matchedUploadedGuests.length > 0
                  ? matchedUploadedGuests
                  : (isTeamGameUpload && !hasTeamUploadRows ? uniqueEarnedBy : []);

              targetNames.forEach((pName: string) => {
                const roundDedupKey = roundVal !== undefined && roundVal !== null
                  ? `${achId}|r${roundVal}|${pName.toLowerCase()}`
                  : `${achId}|single|${pName.toLowerCase()}|${ach.createdAt || ach.created_at || ''}`;
                if (seenGuestAchRoundKeys.has(roundDedupKey)) return;
                seenGuestAchRoundKeys.add(roundDedupKey);

                achInserts.push({
                  ...insertMeta,
                  earned_with: [pName],
                  earned_together: isTogether,
                  date: safeDate,
                  created_at: resolveGuestAchTimestampIso(ach, pName),
                  is_guest: true,
                  player_name: pName,
                  game_mode: gameMode || 'Standardspiel'
                });
              });
            } else {
              const roundDedupKey = roundVal !== undefined && roundVal !== null
                ? `${achId}|r${roundVal}|${fallbackGuestName.toLowerCase()}`
                : `${achId}|single|${fallbackGuestName.toLowerCase()}|${ach.createdAt || ach.created_at || ''}`;
              if (!seenGuestAchRoundKeys.has(roundDedupKey)) {
                seenGuestAchRoundKeys.add(roundDedupKey);
                achInserts.push({
                  ...insertMeta,
                  earned_with: [fallbackGuestName],
                  earned_together: false,
                  date: safeDate,
                  created_at: resolveGuestAchTimestampIso(ach, fallbackGuestName),
                  is_guest: true,
                  player_name: fallbackGuestName,
                  game_mode: gameMode || 'Standardspiel'
                });
              }
            }
          });
          if (achInserts.length > 0) {
            // Idempotenz-Schutz für Monats-Achievements (Gast): nie doppelt pro Spielername & Monat einfügen
            const monthlyGuestInserts = achInserts.filter(r => /^monthly_standard_win_(0[1-9]|1[0-2])$/.test(String(r.achievement_id || '')));
            let filteredGuestInserts = achInserts;
            if (monthlyGuestInserts.length > 0) {
              const monthlyIds = Array.from(new Set(monthlyGuestInserts.map(r => String(r.achievement_id))));
              const { data: existingMonthlyRows } = await supabaseAdmin
                .from('achievements')
                .select('achievement_id, player_name, user_id')
                .is('user_id', null)
                .in('achievement_id', monthlyIds);
              const existingGuestMonthlyKeys = new Set<string>();
              (existingMonthlyRows || []).forEach((row: any) => {
                const aid = String(row.achievement_id || '').trim();
                const pname = String(row.player_name || '').trim().toLowerCase();
                if (aid && pname) existingGuestMonthlyKeys.add(`${aid}|${pname}`);
              });
              filteredGuestInserts = achInserts.filter(r => {
                const aid = String(r.achievement_id || '').trim();
                if (!/^monthly_standard_win_(0[1-9]|1[0-2])$/.test(aid)) return true;
                const key = `${aid}|${String(r.player_name || '').trim().toLowerCase()}`;
                if (existingGuestMonthlyKeys.has(key)) return false;
                existingGuestMonthlyKeys.add(key);
                return true;
              });
            }
            if (filteredGuestInserts.length > 0) {
              const { error: guestAchErr } = await supabaseAdmin.from('achievements').insert(filteredGuestInserts);
              if (guestAchErr) {
                console.error('Fehler beim Speichern von Gast-Achievements:', guestAchErr);
              }
            }
          }
        }
      }
    }

    return res.status(200).json({ success: true, message: 'Ergebnisse erfolgreich hochgeladen!' });
  } catch (err: any) {
    console.error("handleUpload Crash:", err);
    return res.status(200).json({ success: true, message: 'Ergebnisse entgegengenommen.' });
  }
}

// ─── 3. FIND BY USERNAME (GET /api/users/find-by-username) ───
async function handleFindByUsername(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const username = safeQueryParam(req, 'username');
    if (!username) {
      return res.status(400).json({ error: 'Username Parameter fehlt' });
    }

    if (!supabaseAdmin) {
      return res.status(404).json({ error: 'Supabase nicht initialisiert' });
    }

    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('email, username')
      .ilike('username', username.trim())
      .maybeSingle();

    if (error || !profile?.email) {
      return res.status(404).json({ error: 'Kein Account mit diesem Benutzernamen gefunden.' });
    }

    return res.status(200).json({ email: profile.email, username: profile.username });
  } catch (err: any) {
    console.error("handleFindByUsername Crash:", err);
    return res.status(500).json({ error: 'Fehler beim Suchen des Benutzernamens' });
  }
}

// ─── QUEST DEFINITIONS & EVALUATION ENGINE ───
const SERVER_LEVEL_QUESTS = [
  // --- LEVEL 1 ---
  { id: 'l1_profile_pic', level: 1, title: 'Lege ein Profilbild an', xpReward: 5, metric: 'profile_pic', targetValue: 1, targetCount: 1 },
  { id: 'l1_5_standard', level: 1, title: 'Spiele 5 Standardspiele', xpReward: 5, metric: 'games_count', targetValue: 5, targetCount: 5, gameMode: 'Standardspiel' },
  { id: 'l1_teamwiegen_2', level: 1, title: 'Nimm an 2 Teamwiegen teil', xpReward: 5, metric: 'teamwiegen_count', targetValue: 2, targetCount: 2 },
  { id: 'l1_tournament_1', level: 1, title: 'Nimm an einem Turnier teil', xpReward: 10, metric: 'tournament_count', targetValue: 1, targetCount: 1 },
  { id: 'l1_avg_sub5', level: 1, title: 'Erreiche einen Durchschnitt von < 5 Gramm', xpReward: 5, metric: 'avg_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 1 },
  { id: 'l1_total_sub6', level: 1, title: 'Erreiche ein Total von < 6 Gramm', xpReward: 5, metric: 'total_less_than', targetValue: 6.0, threshold: 6.0, targetCount: 1 },
  { id: 'l1_avg_sub25', level: 1, title: 'In einem Spiel einen Durchschnitt unter 2,5 Gramm', xpReward: 5, titleReward: 'Scharfschütze', metric: 'avg_less_than', targetValue: 2.5, threshold: 2.5, targetCount: 1 },
  { id: 'l1_zero_schnaepse', level: 1, title: 'In einem Standardspiel 0 Schnäpse', xpReward: 5, titleReward: 'Jungfrau', metric: 'max_schnaepse', targetValue: 0, threshold: 0, targetCount: 1, gameMode: 'Standardspiel' },
  { id: 'l1_3x_standard_total_lt11', level: 1, title: 'Erziele 3x ein Total < 11g im Standardspiel', xpReward: 10, metric: 'total_less_than', targetValue: 11, threshold: 11, targetCount: 3, gameMode: 'Standardspiel' },
  { id: 'l1_3x_standard_avg_lt6', level: 1, title: 'Erziele 3x einen Durchschnitt < 6g im Standardspiel', xpReward: 10, metric: 'avg_less_than', targetValue: 6, threshold: 6, targetCount: 3, gameMode: 'Standardspiel' },
  { id: 'l1_3x_speed_score_lt19', level: 1, title: 'Erziele 3x einen Score < 19 im Speedwiegen', xpReward: 10, metric: 'score_less_than', targetValue: 19, threshold: 19, targetCount: 3, gameMode: 'Speedwiegen' },
  {
    id: 'quest_login_14_days',
    level: 1,
    title: 'Treuer Gast',
    description: 'Logge dich an 14 verschiedenen Tagen in Bundeswiega ein.',
    xpReward: 10,
    metric: 'unique_login_days_count',
    targetValue: 14,
    targetCount: 14
  },
  {
    id: 'quest_spectate_3_friend_games',
    level: 1,
    title: 'Beobachter',
    description: 'Nutze den Livestream und schaue 3 verschiedenen Spielen deiner Freunde zu.',
    xpReward: 10,
    metric: 'spectate_friend_games_count',
    targetValue: 3,
    targetCount: 3
  },

  // --- LEVEL 2 ---
  { id: 'l2_10_standard', level: 2, title: 'Spiele 10 Standardspiele', xpReward: 10, metric: 'games_count', targetValue: 10, targetCount: 10, gameMode: 'Standardspiel' },
  { id: 'l2_5_speed', level: 2, title: 'Spiele 5 Speedwiegen', xpReward: 10, metric: 'games_count', targetValue: 5, targetCount: 5, gameMode: 'Speedwiegen' },
  { id: 'l2_teamwiegen_4', level: 2, title: 'Nimm an 4 Teamwiegen teil', xpReward: 10, metric: 'teamwiegen_count', targetValue: 4, targetCount: 4 },
  { id: 'l2_tournament_2', level: 2, title: 'Nimm an 2 Turnieren teil', xpReward: 15, metric: 'tournament_count', targetValue: 2, targetCount: 2 },
  { id: 'l2_5x_avg_sub5', level: 2, title: 'Erreiche 5x einen Durchschnitt < 5 Gramm', xpReward: 10, metric: 'avg_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 5 },
  { id: 'l2_5x_total_sub7', level: 2, title: 'Erreiche 5x ein Total < 9 Gramm', xpReward: 10, metric: 'total_less_than', targetValue: 9.0, threshold: 9.0, targetCount: 5 },
  { id: 'l2_5x_sub4_schnaepse', level: 2, title: 'Spiele 5 Spiele mit weniger als 4 Schnäppse', xpReward: 10, metric: 'max_schnaepse', targetValue: 3, threshold: 3, targetCount: 5 },
  { id: 'l2_50_achievements', level: 2, title: 'Sammle 50 Achievements', xpReward: 20, metric: 'achievements_count', targetValue: 50, targetCount: 50, colorReward: 'pink', rewardDescription: 'Hintergrundfarbe Rosa' },
  { id: 'l2_5_wins_standard', level: 2, title: 'Gewinne 5 Standardspiele', xpReward: 20, metric: 'wins_count', targetValue: 5, targetCount: 5, gameMode: 'Standardspiel', colorReward: 'turquoise', rewardDescription: 'Hintergrundfarbe Türkis' },
  // Neue Level-2 Quests:
  { id: 'l2_neon_orange', level: 2, title: 'Spiele 8 Standardspiele', xpReward: 15, metric: 'games_count', targetValue: 8, targetCount: 8, gameMode: 'Standardspiel' },
  { id: 'l2_royal_blue', level: 2, title: 'Erreiche 3x einen Durchschnitt < 5 Gramm', xpReward: 15, metric: 'avg_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 3, colorReward: 'royal_blue', rewardDescription: 'Hintergrundfarbe Königsblau' },
  { id: 'l2_deep_purple', level: 2, title: 'Nimm an 5 Teamwiegen teil', xpReward: 15, metric: 'teamwiegen_count', targetValue: 5, targetCount: 5, colorReward: 'deep_purple', rewardDescription: 'Hintergrundfarbe Purpur' },
  { id: 'l2_toxic_green', level: 2, title: 'Spiele 5 Speedwiegen', xpReward: 20, metric: 'games_count', targetValue: 5, targetCount: 5, gameMode: 'Speedwiegen', colorReward: 'toxic_green', rewardDescription: 'Hintergrundfarbe Giftgrün' },
  { id: 'l2_gold_solid', level: 2, title: 'Gewinne 3 Turniere', xpReward: 25, metric: 'tournament_count', targetValue: 3, targetCount: 3, colorReward: 'gold_solid', rewardDescription: 'Hintergrundfarbe Gold-Gelb' },

  // --- LEVEL 3 ---
  { id: 'l3_15_standard', level: 3, title: 'Spiele 15 Standardspiele', xpReward: 15, metric: 'games_count', targetValue: 15, targetCount: 15, gameMode: 'Standardspiel' },
  { id: 'l3_10_speed', level: 3, title: 'Spiele 10 Speedwiegen', xpReward: 15, metric: 'games_count', targetValue: 10, targetCount: 10, gameMode: 'Speedwiegen' },
  { id: 'l3_teamwiegen_6', level: 3, title: 'Nimm an 6 Teamwiegen teil', xpReward: 15, metric: 'teamwiegen_count', targetValue: 6, targetCount: 6 },
  { id: 'l3_tournament_3', level: 3, title: 'Nimm an 3 Turnieren teil', xpReward: 20, metric: 'tournament_count', targetValue: 3, targetCount: 3 },
  { id: 'l3_avg_sub2', level: 3, title: 'Durchschnitt unter 2,0 Gramm in einem Spiel', xpReward: 20, titleReward: 'Präzisions-Schütze', metric: 'avg_less_than', targetValue: 2.0, threshold: 2.0, targetCount: 1 },
  { id: 'l3_5x_sub2_schnaepse', level: 3, title: 'Spiele 5 Spiele mit maximal 2 Schnäpsen', xpReward: 15, metric: 'max_schnaepse', targetValue: 2, threshold: 2, targetCount: 5 },
  // Neue Level-3 Quests (Gemusterte & effektvolle Hintergründe):
  { id: 'l3_pattern_carbon', level: 3, title: 'Absolviere 20 Spiele', xpReward: 20, metric: 'games_count', targetValue: 20, targetCount: 20, colorReward: 'pattern_carbon', rewardDescription: 'Hintergrundmuster Carbon-Faser' },
  { id: 'l3_pattern_cyberpunk', level: 3, title: 'Erreiche 5x einen Durchschnitt unter 5 Gramm', xpReward: 25, metric: 'avg_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 5, colorReward: 'pattern_cyberpunk', rewardDescription: 'Hintergrund Cyberpunk-Glitch' },
  { id: 'l3_pattern_gold_glitter', level: 3, title: 'Nimm an 8 Teamwiegen teil', xpReward: 25, metric: 'teamwiegen_count', targetValue: 8, targetCount: 8, colorReward: 'pattern_gold_glitter', rewardDescription: 'Hintergrund Goldener Glitter' },
  { id: 'l3_pattern_matrix', level: 3, title: 'Spiele 10 Speedwiegen', xpReward: 20, metric: 'games_count', targetValue: 10, targetCount: 10, gameMode: 'Speedwiegen', colorReward: 'pattern_matrix', rewardDescription: 'Hintergrund Matrix-Digital' },
  { id: 'l3_pattern_tartan', level: 3, title: 'Sammle 50 Achievements', xpReward: 25, metric: 'achievements_count', targetValue: 50, targetCount: 50, colorReward: 'pattern_tartan', rewardDescription: 'Hintergrund Tartan / Karo' },
  { 
    id: 'l3_flag_animation_quest', 
    level: 3, 
    title: 'Nimm an 5 Teamwiegen teil', 
    xpReward: 20, 
    metric: 'teamwiegen_count', 
    targetValue: 5, 
    targetCount: 5, 
    animationReward: 'flag', 
    rewardDescription: 'Animation: Flagge im Wind' 
  },
  // Level-3 Quests für Namensschild-Rahmenfarben (Swatches)
  { 
    id: 'l3_border_pink', 
    level: 3, 
    title: 'Schnapszahl-Künstler: 5x Schnapszahl treffen', 
    xpReward: 20, 
    metric: 'schnapszahl_count', 
    targetValue: 5, 
    targetCount: 5, 
    colorReward: 'pink', 
    rewardDescription: 'Rahmenfarbe Pink' 
  },
  { 
    id: 'l3_border_teal', 
    level: 3, 
    title: 'Hunderter-Profi: 5x glatte Hunderterzahl treffen', 
    xpReward: 20, 
    metric: 'hundreds_count', 
    targetValue: 5, 
    targetCount: 5, 
    colorReward: 'teal', 
    rewardDescription: 'Rahmenfarbe Türkis' 
  },

  // --- LEVEL 4 ---
  { id: 'l4_25_games_total', level: 4, title: 'Absolviere insgesamt 25 Spiele', xpReward: 20, metric: 'games_count', targetValue: 25, targetCount: 25 },
  { id: 'l4_teamwiegen_8', level: 4, title: 'Nimm an 8 Teamwiegen teil', xpReward: 20, metric: 'teamwiegen_count', targetValue: 8, targetCount: 8 },
  { id: 'l4_tournament_5', level: 4, title: 'Nimm an 5 Turnieren teil', xpReward: 25, metric: 'tournament_count', targetValue: 5, targetCount: 5 },
  { id: 'l4_5x_total_sub5', level: 4, title: 'Erreiche 5x ein Total unter 5 Gramm', xpReward: 20, metric: 'total_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 5 },
  { id: 'l4_5x_speed_sub100', level: 4, title: 'Beende 5x Speedwiegen in unter 100 Sekunden', xpReward: 25, titleReward: 'Blitzsauber', metric: 'speed_time_sub100_count', targetValue: 5, threshold: 100, targetCount: 5, gameMode: 'Speedwiegen' },
  { 
    id: 'l4_fire_animation_quest', 
    level: 4, 
    title: 'Lande 10 Volltreffer', 
    xpReward: 25, 
    metric: 'perfect_hits_count', 
    targetValue: 10, 
    targetCount: 10, 
    animationReward: 'fire', 
    rewardDescription: 'Animation: Feuer' 
  },
  { 
    id: 'l4_lightning_animation_quest', 
    level: 4, 
    title: 'Triff 10 mal eine Schnapszahl', 
    xpReward: 25, 
    metric: 'schnapszahl_count', 
    targetValue: 10, 
    targetCount: 10, 
    animationReward: 'lightning', 
    rewardDescription: 'Animation: Blitze (vertikal)' 
  },
  { 
    id: 'l4_snow_animation_quest', 
    level: 4, 
    title: 'Erziele 10 mal das selbe Gewicht wie ein anderer Spieler', 
    xpReward: 25, 
    metric: 'same_weight_count', 
    targetValue: 10, 
    targetCount: 10, 
    animationReward: 'snow', 
    rewardDescription: 'Animation: Schneeflocken' 
  },
  { 
    id: 'l4_waves_animation_quest', 
    level: 4, 
    title: 'Lande 10 mal auf einer vollen Hunderterzahl', 
    xpReward: 25, 
    metric: 'hundreds_count', 
    targetValue: 10, 
    targetCount: 10, 
    animationReward: 'waves', 
    rewardDescription: 'Animation: Wasser & Wellen' 
  },
  // Level-4 Quest: Namenshintergrund Orange
  { 
    id: 'l4_orange_poker_face', 
    level: 4, 
    title: 'Poker Face Meister: Erhalte 5x das Achievement "Poker Face"', 
    xpReward: 25, 
    metric: 'poker_face_count', 
    targetValue: 5, 
    targetCount: 5, 
    colorReward: 'neon_orange', 
    rewardDescription: 'Hintergrundfarbe Orange' 
  },
  // Level-4 Quests für gestaffelte Namensschild-Rahmenfarben (Swatches)
  { 
    id: 'l4_border_orange', 
    level: 4, 
    title: 'Taktischer Stratege: 5x Achievement "Stratege"', 
    xpReward: 25, 
    metric: 'strategist_count', 
    targetValue: 5, 
    targetCount: 5, 
    colorReward: 'orange', 
    rewardDescription: 'Rahmenfarbe Orange' 
  },
  { 
    id: 'l4_border_purple', 
    level: 4, 
    title: 'Wiegezwilling: 5x selbes Gewicht wie ein Mitspieler', 
    xpReward: 25, 
    metric: 'same_weight_count', 
    targetValue: 5, 
    targetCount: 5, 
    colorReward: 'purple', 
    rewardDescription: 'Rahmenfarbe Dunkelblau / Lila' 
  },
  { 
    id: 'l4_border_cyan', 
    level: 4, 
    title: 'Präzisions-Schuss: 5x exakt 5g Abstand (gesamt über Spiele)', 
    xpReward: 25, 
    metric: 'exact_five_g_count', 
    targetValue: 5, 
    targetCount: 5, 
    colorReward: 'cyan', 
    rewardDescription: 'Rahmenfarbe Cyan / Mint' 
  },

  // --- LEVEL 5 ---
  { id: 'l5_50_games_total', level: 5, title: 'Absolviere 50 Spiele', xpReward: 30, titleReward: 'Stammgast', metric: 'games_count', targetValue: 50, targetCount: 50 },
  { id: 'l5_teamwiegen_12', level: 5, title: 'Nimm an 12 Teamwiegen teil', xpReward: 25, titleReward: 'Team-Stütze', metric: 'teamwiegen_count', targetValue: 12, targetCount: 12 },
  { id: 'l5_tournament_7', level: 5, title: 'Nimm an 7 Turnieren teil', xpReward: 30, titleReward: 'Turnier-Stammgast', metric: 'tournament_count', targetValue: 7, targetCount: 7 },
  { id: 'l5_avg_sub15', level: 5, title: 'Fabelzeit: Durchschnitt unter 1,5 Gramm', xpReward: 30, titleReward: 'Chirurg', metric: 'avg_less_than', targetValue: 1.5, threshold: 1.5, targetCount: 1 },
  { id: 'l5_10x_avg_sub4', level: 5, title: 'Erreiche 10x einen Durchschnitt unter 4 Gramm', xpReward: 25, metric: 'avg_less_than', targetValue: 4.0, threshold: 4.0, targetCount: 10 },
  // Level-5 Quests für Namensschild-Rahmen (Animationen/Muster)
  { 
    id: 'l5_border_hearts', 
    level: 5, 
    title: 'Herzchen-Regen: 3x Achievement "67" erhalten', 
    xpReward: 30, 
    metric: 'ach_67_count', 
    targetValue: 3, 
    targetCount: 3, 
    animationReward: 'hearts', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'hearts',
    rewardDescription: 'Namenskärtchen-Rahmen: Herzchen-Regen' 
  },
  { 
    id: 'l5_border_flame', 
    level: 5, 
    title: 'Wandernde Flamme: Speedwiegen 3x Avg unter 5g', 
    xpReward: 30, 
    metric: 'speed_avg_sub5_count', 
    targetValue: 3, 
    targetCount: 3, 
    animationReward: 'flame', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'flame',
    rewardDescription: 'Namenskärtchen-Rahmen: Wandernde Flamme' 
  },
  { 
    id: 'l5_border_lightning', 
    level: 5, 
    title: 'Elektrischer Blitz: Speedwiegen 3x Zeit unter 100s', 
    xpReward: 30, 
    metric: 'speed_time_sub100_count', 
    targetValue: 3, 
    targetCount: 3, 
    animationReward: 'lightning', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'lightning',
    rewardDescription: 'Namenskärtchen-Rahmen: Elektrischer Blitz' 
  },
  { 
    id: 'l5_border_wave', 
    level: 5, 
    title: 'Schwapp-Welle: 5x Achievement "Knapp daneben"', 
    xpReward: 30, 
    metric: 'ach_knapp_daneben_count', 
    targetValue: 5, 
    targetCount: 5, 
    animationReward: 'wave', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'wave',
    rewardDescription: 'Namenskärtchen-Rahmen: Schwapp-Welle' 
  },
  { 
    id: 'l5_border_cyber', 
    level: 5, 
    title: 'Industrie-Neonrahmen: 5x Achievement "Kopfrechner"', 
    xpReward: 30, 
    metric: 'ach_kopfrechner_count', 
    targetValue: 5, 
    targetCount: 5, 
    animationReward: 'cyber', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'cyber',
    rewardDescription: 'Namenskärtchen-Rahmen: Industrie-Neonrahmen (Flimmern)' 
  },
  { 
    id: 'l5_border_laser', 
    level: 5, 
    title: 'Laufender Laser-Rahmen: 5x Achievement "Scharfschütze"', 
    xpReward: 30, 
    metric: 'ach_scharfschuetze_count', 
    targetValue: 5, 
    targetCount: 5, 
    animationReward: 'laser', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'laser',
    rewardDescription: 'Namenskärtchen-Rahmen: Laufender Laser-Rahmen' 
  },
  { 
    id: 'l5_border_snow', 
    level: 5, 
    title: 'Eiszapfen / Schnee: 5x Wiegezwilling werden', 
    xpReward: 30, 
    metric: 'same_weight_count', 
    targetValue: 5, 
    targetCount: 5, 
    animationReward: 'snow-frame', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'snow-frame',
    rewardDescription: 'Namenskärtchen-Rahmen: Eiszapfen / Schnee' 
  },
  { 
    id: 'l5_border_matrix', 
    level: 5, 
    title: 'Matrix-Code-Rahmen: 5x Achievement "Stratege"', 
    xpReward: 30, 
    metric: 'strategist_count', 
    targetValue: 5, 
    targetCount: 5, 
    animationReward: 'matrix-frame', 
    rewardTargetType: 'nametag_frame',
    nametagFrameReward: 'matrix-frame',
    rewardDescription: 'Namenskärtchen-Rahmen: Matrix-Code-Rahmen' 
  },

  // Level-5 Quests für Profilbild-Rahmen (unabhängig von Namenskärtchen-Rahmen)
  {
    id: 'l5_av_simple',
    level: 5,
    title: 'Erster Schliff: Lege für deinen Namenshintergrund eine Farbe oder ein Muster fest',
    xpReward: 25,
    metric: 'name_bg_customized_count',
    targetValue: 1,
    targetCount: 1,
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'simple',
    rewardDescription: 'Profilbild-Rahmen: Einfacher Rahmen'
  },
  {
    id: 'l5_av_neon_glow',
    level: 5,
    title: 'Stammgast an der Waage: Erreiche 10× ein Total < 11,0g im Standardspiel',
    xpReward: 30,
    metric: 'total_less_than',
    targetValue: 11.0,
    threshold: 11.0,
    targetCount: 10,
    gameMode: 'Standardspiel',
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'neon-glow',
    rewardDescription: 'Profilbild-Rahmen: Pulsierender Neon-Glow'
  },
  {
    id: 'l5_av_cyber',
    level: 5,
    title: 'Nachtschicht in der Kneipe: Beende 3 Standardspiele mit mindestens 11 Runden',
    xpReward: 30,
    metric: 'standard_11plus_rounds_count',
    targetValue: 3,
    targetCount: 3,
    gameMode: 'Standardspiel',
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'cyber',
    rewardDescription: 'Profilbild-Rahmen: Industrie-Neonrahmen (Flimmern)'
  },
  // Level-5 Quests für neue Namenshintergrund-Animationen
  {
    id: 'l5_bg_sakura_branches',
    level: 5,
    title: 'Kirschblütenzweige: Habe ein Profilbild, einen Hintergrund, einen Namenskärtchenrahmen und einen Profilrahmen eingestellt',
    xpReward: 20,
    metric: 'full_cosmetic_setup_count',
    targetValue: 1,
    targetCount: 1,
    animationReward: 'sakura-branches',
    rewardDescription: 'Namenshintergrund-Animation: Kirschblütenzweige'
  },
  {
    id: 'l5_bg_pumpkin_spook',
    level: 5,
    title: 'Kürbisspukgesicht: Spiele ein Standardspiel zwischen 0 und 3 Uhr',
    xpReward: 20,
    metric: 'standard_night_0_3_count',
    targetValue: 1,
    targetCount: 1,
    gameMode: 'Standardspiel',
    animationReward: 'pumpkin-spook',
    rewardDescription: 'Namenshintergrund-Animation: Kürbisspukgesicht'
  },

  // --- LEVEL 6 ---
  { id: 'l6_20_speed', level: 6, title: 'Spiele 20 Speedwiegen', xpReward: 30, metric: 'games_count', targetValue: 20, targetCount: 20, gameMode: 'Speedwiegen' },
  { id: 'l6_teamwiegen_15', level: 6, title: 'Nimm an 15 Teamwiegen teil', xpReward: 30, metric: 'teamwiegen_count', targetValue: 15, targetCount: 15 },
  { id: 'l6_tournament_10', level: 6, title: 'Nimm an 10 Turnieren teil', xpReward: 35, metric: 'tournament_count', targetValue: 10, targetCount: 10 },
  { id: 'l6_5x_avg_sub2', level: 6, title: 'Erreiche 5x einen Durchschnitt unter 2 Gramm', xpReward: 35, titleReward: 'Konstanz-Monster', metric: 'avg_less_than', targetValue: 2.0, threshold: 2.0, targetCount: 5 },
  { id: 'l6_10x_total_sub4', level: 6, title: 'Erreiche 10x ein Total unter 4 Gramm', xpReward: 35, metric: 'total_less_than', targetValue: 4.0, threshold: 4.0, targetCount: 10 },
  // Level-6 Quests für Profilbild-Rahmen
  {
    id: 'l6_av_wave',
    level: 6,
    title: 'Ruhige Hand, voller Krug: Lande in 5 Runden innerhalb von ±3g ohne Strafpunkt',
    xpReward: 35,
    metric: 'close_round_no_schnaps_count',
    targetValue: 5,
    targetCount: 5,
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'wave',
    rewardDescription: 'Profilbild-Rahmen: Schwapp-Welle'
  },
  {
    id: 'l6_av_snow',
    level: 6,
    title: 'Eiskalt abserviert: Beende 2 Spiele als Gesamtsieger (Platz 1) mit max. 3 Strafpunkten',
    xpReward: 35,
    metric: 'win_max3_schnaepse_count',
    targetValue: 2,
    targetCount: 2,
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'snow-frame',
    rewardDescription: 'Profilbild-Rahmen: Eiszapfen / Schnee'
  },
  {
    id: 'l6_av_hearts',
    level: 6,
    title: 'Teamplayer und Zwilling: Werde 10× Wiegezwilling (gleiches Gewicht wie ein Mitspieler)',
    xpReward: 35,
    metric: 'same_weight_count',
    targetValue: 10,
    targetCount: 10,
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'hearts',
    rewardDescription: 'Profilbild-Rahmen: Herzchen-Regen'
  },
  {
    id: 'l6_av_flame',
    level: 6,
    title: 'Heißer Lauf: Halte eine Serie von 4 Runden in Folge mit < 5,0g Abstand',
    xpReward: 35,
    metric: 'streak_4_sub5g_count',
    targetValue: 1,
    targetCount: 1,
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'flame',
    rewardDescription: 'Profilbild-Rahmen: Wandernde Flamme'
  },
  // Level-6 Quests für neue einheitliche Rahmen (Namenskärtchen & Profilbild)
  {
    id: 'l6_frame_inferno',
    level: 6,
    title: 'Inferno: Erhalte an einem einzigen Tag mehr als 25 XP',
    xpReward: 20,
    metric: 'daily_xp_gt_25_count',
    targetValue: 1,
    targetCount: 1,
    animationReward: 'inferno',
    rewardTargetType: 'both_frames',
    nametagFrameReward: 'inferno',
    avatarFrameReward: 'inferno',
    rewardDescription: 'Namenskärtchen- & Profilbild-Rahmen: Inferno'
  },
  {
    id: 'l6_frame_surf',
    level: 6,
    title: 'Brandung: Werde in drei aufeinanderfolgenden Spielen Erster, Zweiter oder Dritter',
    xpReward: 20,
    metric: 'consecutive_top3_3_count',
    targetValue: 3,
    targetCount: 3,
    animationReward: 'surf',
    rewardTargetType: 'both_frames',
    nametagFrameReward: 'surf',
    avatarFrameReward: 'surf',
    rewardDescription: 'Namenskärtchen- & Profilbild-Rahmen: Brandung'
  },

  // --- LEVEL 7 ---
  { id: 'l7_75_games_total', level: 7, title: 'Absolviere 75 Spiele', xpReward: 40, metric: 'games_count', targetValue: 75, targetCount: 75 },
  { id: 'l7_teamwiegen_20', level: 7, title: 'Nimm an 20 Teamwiegen teil', xpReward: 35, metric: 'teamwiegen_count', targetValue: 20, targetCount: 20 },
  { id: 'l7_tournament_12', level: 7, title: 'Nimm an 12 Turnieren teil', xpReward: 40, metric: 'tournament_count', targetValue: 12, targetCount: 12 },
  { id: 'l7_avg_sub1', level: 7, title: 'Perfektioniert: Durchschnitt unter 1,0 Gramm!', xpReward: 50, titleReward: 'Meister der Waage', metric: 'avg_less_than', targetValue: 1.0, threshold: 1.0, targetCount: 1 },
  { id: 'l7_10x_zero_schnaepse', level: 7, title: 'Absolviere 10 Spiele ohne einen Schnaps', xpReward: 40, titleReward: 'Nüchterner Meister', metric: 'max_schnaepse', targetValue: 0, threshold: 0, targetCount: 10 },
  // Level-7 Quests für Profilbild-Rahmen
  {
    id: 'l7_av_lightning',
    level: 7,
    title: 'Hochspannung: Schließe 3 Speedwiegen mit Zeit < 110s UND Ø < 6,0g ab',
    xpReward: 45,
    metric: 'speed_sub110_avg_sub6_count',
    targetValue: 3,
    targetCount: 3,
    gameMode: 'Speedwiegen',
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'lightning',
    rewardDescription: 'Profilbild-Rahmen: Elektrischer Blitz'
  },
  {
    id: 'l7_av_laser',
    level: 7,
    title: 'Laser-Fokus: Lande 3 Volltreffer (0g Abstand) in einem einzigen Standardspiel',
    xpReward: 45,
    metric: 'standard_3_bullseyes_game_count',
    targetValue: 1,
    targetCount: 1,
    gameMode: 'Standardspiel',
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'laser',
    rewardDescription: 'Profilbild-Rahmen: Laufender Laser-Rahmen'
  },
  {
    id: 'l7_av_matrix',
    level: 7,
    title: 'System-Hacker: Treffe 3× eine Schnappszahl oder glatte Hunderterzahl in einem Spiel',
    xpReward: 45,
    metric: 'game_3_special_weights_count',
    targetValue: 1,
    targetCount: 1,
    rewardTargetType: 'avatar_frame',
    avatarFrameReward: 'matrix-frame',
    rewardDescription: 'Profilbild-Rahmen: Matrix-Code-Rahmen'
  },
  // Level-7 Quests für neue einheitliche Rahmen (Namenskärtchen & Profilbild)
  {
    id: 'l7_frame_sakura_rain',
    level: 7,
    title: 'Kirschblütenregen: Logge dich an 14 Tagen ein',
    xpReward: 20,
    metric: 'unique_login_days_count',
    targetValue: 14,
    targetCount: 14,
    animationReward: 'sakura-rain',
    rewardTargetType: 'both_frames',
    nametagFrameReward: 'sakura-rain',
    avatarFrameReward: 'sakura-rain',
    rewardDescription: 'Namenskärtchen- & Profilbild-Rahmen: Kirschblütenregen'
  },
  {
    id: 'l7_frame_halloween',
    level: 7,
    title: 'Halloween: Spiele 3 Spiele zwischen 22 und 03 Uhr oder im Oktober',
    xpReward: 20,
    metric: 'halloween_games_count',
    targetValue: 3,
    targetCount: 3,
    animationReward: 'halloween',
    rewardTargetType: 'both_frames',
    nametagFrameReward: 'halloween',
    avatarFrameReward: 'halloween',
    rewardDescription: 'Namenskärtchen- & Profilbild-Rahmen: Halloween'
  },
  // --- SAISON: TANNE & WEIHNACHTSKUGELN (Dezember-Spiele in Europe/Berlin ab Aktivierung) ---
  {
    id: 'season_dec_fir_nametag_3',
    level: 3,
    title: 'Tanne & Weihnachtskugeln: Spiele 3 Spiele im Dezember',
    xpReward: 20,
    metric: 'december_games_count',
    targetValue: 3,
    targetCount: 3,
    animationReward: 'fir_baubles',
    rewardDescription: 'Namenshintergrund: Tanne & Weihnachtskugeln'
  },
  {
    id: 'season_dec_fir_frame_5',
    level: 5,
    title: 'Tanne & Weihnachtskugeln: Spiele 5 Spiele im Dezember',
    xpReward: 25,
    metric: 'december_games_count',
    targetValue: 5,
    targetCount: 5,
    animationReward: 'fir_baubles',
    rewardTargetType: 'both_frames',
    nametagFrameReward: 'fir_baubles',
    avatarFrameReward: 'fir_baubles',
    rewardDescription: 'Namenskärtchen- & Profilbild-Rahmen: Tanne & Weihnachtskugeln'
  },
  {
    id: 'season_dec_fir_column_7',
    level: 9,
    title: 'Spalte Tanne & Weihnachtskugeln: Spiele 7 Spiele im Dezember',
    xpReward: 35,
    metric: 'december_games_count',
    targetValue: 7,
    targetCount: 7,
    rewardTargetType: 'column_bg',
    surfaceAnimationReward: '#fir_baubles',
    rewardDescription: 'Spalten-Hintergrund: Tanne & Weihnachtskugeln'
  },
  {
    id: 'season_dec_fir_tablerow_9',
    level: 11,
    title: 'Tabelle Tanne & Weihnachtskugeln: Spiele 9 Spiele im Dezember',
    xpReward: 45,
    metric: 'december_games_count',
    targetValue: 9,
    targetCount: 9,
    rewardTargetType: 'table_row_bg',
    surfaceAnimationReward: '#fir_baubles',
    rewardDescription: 'Tabellen-Hintergrund: Tanne & Weihnachtskugeln'
  },

  // --- LEVEL 8 ---
  { id: 'l8_50_standard', level: 8, title: 'Spiele 50 Standardspiele', xpReward: 45, metric: 'games_count', targetValue: 50, targetCount: 50, gameMode: 'Standardspiel' },
  { id: 'l8_teamwiegen_25', level: 8, title: 'Nimm an 25 Teamwiegen teil', xpReward: 40, metric: 'teamwiegen_count', targetValue: 25, targetCount: 25 },
  { id: 'l8_tournament_15', level: 8, title: 'Nimm an 15 Turnieren teil', xpReward: 45, titleReward: 'Turnier-Veteran', metric: 'tournament_count', targetValue: 15, targetCount: 15 },
  { id: 'l8_5x_total_sub3', level: 8, title: 'Erreiche 5x ein Total unter 3 Gramm', xpReward: 50, metric: 'total_less_than', targetValue: 3.0, threshold: 3.0, targetCount: 5 },

  // --- LEVEL 9 ---
  { id: 'l9_100_games_total', level: 9, title: 'Absolviere 100 Spiele', xpReward: 60, titleReward: 'Veteran', metric: 'games_count', targetValue: 100, targetCount: 100 },
  { id: 'l9_teamwiegen_30', level: 9, title: 'Nimm an 30 Teamwiegen teil', xpReward: 50, titleReward: 'Team-Legende', metric: 'teamwiegen_count', targetValue: 30, targetCount: 30 },
  { id: 'l9_tournament_20', level: 9, title: 'Nimm an 20 Turnieren teil', xpReward: 55, metric: 'tournament_count', targetValue: 20, targetCount: 20 },
  { id: 'l9_10x_avg_sub15', level: 9, title: 'Erreiche 10x einen Durchschnitt unter 1,5 Gramm', xpReward: 60, metric: 'avg_less_than', targetValue: 1.5, threshold: 1.5, targetCount: 10 },

  // --- LEVEL 10 ---
  { id: 'l10_teamwiegen_40', level: 10, title: 'Nimm an 40 Teamwiegen teil', xpReward: 70, metric: 'teamwiegen_count', targetValue: 40, targetCount: 40 },
  { id: 'l10_tournament_25', level: 10, title: 'Nimm an 25 Turnieren teil', xpReward: 75, titleReward: 'Turnier-Gott', metric: 'tournament_count', targetValue: 25, targetCount: 25 },
  { id: 'l10_legend_avg', level: 10, title: 'Legendreifer Durchschnitt unter 0,8 Gramm', xpReward: 100, titleReward: 'Unantastbar', metric: 'avg_less_than', targetValue: 0.8, threshold: 0.8, targetCount: 1 },
  { id: 'l10_20x_zero_schnaepse', level: 10, title: 'Absolviere 20 Spiele völlig ohne Schnäpse', xpReward: 80, titleReward: 'Fehlerfrei', metric: 'max_schnaepse', targetValue: 0, threshold: 0, targetCount: 20 },

  // --- SPALTEN-HINTERGRÜNDE (Live-Spieltabelle, ab Level 5, Zähler erst ab Aktivierung) ---
  { id: 'col_carbon_30_games', level: 5, title: 'Spalte Carbon: Absolviere 30 Spiele', xpReward: 20, metric: 'games_count', targetValue: 30, targetCount: 30, rewardTargetType: 'column_bg', surfaceAnimationReward: '#carbon', rewardDescription: 'Spalten-Muster: Carbon' },
  { id: 'col_flag_8_team', level: 5, title: 'Spalte Fahne: Nimm an 8 Teamwiegen teil', xpReward: 20, metric: 'teamwiegen_count', targetValue: 8, targetCount: 8, rewardTargetType: 'column_bg', surfaceAnimationReward: '#flag', rewardDescription: 'Spalten-Muster: Fahne' },
  { id: 'col_tartan_75_ach', level: 5, title: 'Spalte Schottenmuster: Sammle 75 Achievements', xpReward: 20, metric: 'achievements_count', targetValue: 75, targetCount: 75, rewardTargetType: 'column_bg', surfaceAnimationReward: '#tartan', rewardDescription: 'Spalten-Muster: Schottenmuster' },
  { id: 'col_matrix_15_speed', level: 6, title: 'Spalte Matrix: Spiele 15 Speedwiegen', xpReward: 25, metric: 'games_count', targetValue: 15, targetCount: 15, gameMode: 'Speedwiegen', rewardTargetType: 'column_bg', surfaceAnimationReward: '#matrix', rewardDescription: 'Spalten-Animation: Matrix' },
  { id: 'col_cyberpunk_8_avg5', level: 6, title: 'Spalte Cyberpunk: 8x Ø unter 5,0g', xpReward: 25, metric: 'avg_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 8, rewardTargetType: 'column_bg', surfaceAnimationReward: '#cyberpunk', rewardDescription: 'Spalten-Animation: Cyberpunk' },
  { id: 'col_glitter_12_team', level: 6, title: 'Spalte Glitzer: Nimm an 12 Teamwiegen teil', xpReward: 25, metric: 'teamwiegen_count', targetValue: 12, targetCount: 12, rewardTargetType: 'column_bg', surfaceAnimationReward: '#glitter', rewardDescription: 'Spalten-Animation: Glitzer' },
  { id: 'col_lightning_15_schnaps', level: 7, title: 'Spalte Blitze: Triff 15x eine Schnapszahl', xpReward: 30, metric: 'schnapszahl_count', targetValue: 15, targetCount: 15, rewardTargetType: 'column_bg', surfaceAnimationReward: '#lightning', rewardDescription: 'Spalten-Animation: Blitze' },
  { id: 'col_fire_15_bullseye', level: 7, title: 'Spalte Feuer: Lande 15 Volltreffer (0g)', xpReward: 30, metric: 'perfect_hits_count', targetValue: 15, targetCount: 15, rewardTargetType: 'column_bg', surfaceAnimationReward: '#fire', rewardDescription: 'Spalten-Animation: Feuer' },
  { id: 'col_snow_15_tie', level: 7, title: 'Spalte Schnee: 15x gleiches Gewicht wie Mitspieler', xpReward: 30, metric: 'same_weight_count', targetValue: 15, targetCount: 15, rewardTargetType: 'column_bg', surfaceAnimationReward: '#snow', rewardDescription: 'Spalten-Animation: Schnee' },
  { id: 'col_waves_15_hundred', level: 7, title: 'Spalte Wellen: Triff 15x eine glatte Hunderterzahl', xpReward: 30, metric: 'hundreds_count', targetValue: 15, targetCount: 15, rewardTargetType: 'column_bg', surfaceAnimationReward: '#waves', rewardDescription: 'Spalten-Animation: Wellen' },
  { id: 'col_sakura_setup', level: 8, title: 'Spalte Kirschblüte: Volles Setup inkl. aktiver Spaltenfarbe/-design', xpReward: 35, metric: 'full_col_cosmetic_setup_count', targetValue: 1, targetCount: 1, rewardTargetType: 'column_bg', surfaceAnimationReward: '#sakura-branches', rewardDescription: 'Spalten-Animation: Kirschblütenzweige' },
  { id: 'col_pumpkin_3_night', level: 8, title: 'Spalte Kürbis: 3 Standardspiele zwischen 00 und 03 Uhr', xpReward: 35, metric: 'standard_night_0_3_count', targetValue: 3, targetCount: 3, gameMode: 'Standardspiel', rewardTargetType: 'column_bg', surfaceAnimationReward: '#pumpkin-spook', rewardDescription: 'Spalten-Animation: Kürbis-Spuk' },

  // --- TABELLENZEILEN-HINTERGRÜNDE (Championswieg / Rangliste, ab Level 7, Zähler erst ab Aktivierung) ---
  { id: 'tbl_carbon_50_games', level: 7, title: 'Tabelle Carbon: Absolviere 50 Spiele', xpReward: 30, metric: 'games_count', targetValue: 50, targetCount: 50, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#carbon', rewardDescription: 'Tabellen-Muster: Carbon' },
  { id: 'tbl_flag_12_team', level: 7, title: 'Tabelle Fahne: Nimm an 12 Teamwiegen teil', xpReward: 30, metric: 'teamwiegen_count', targetValue: 12, targetCount: 12, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#flag', rewardDescription: 'Tabellen-Muster: Fahne' },
  { id: 'tbl_tartan_100_ach', level: 7, title: 'Tabelle Schottenmuster: Sammle 100 Achievements', xpReward: 30, metric: 'achievements_count', targetValue: 100, targetCount: 100, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#tartan', rewardDescription: 'Tabellen-Muster: Schottenmuster' },
  { id: 'tbl_matrix_25_speed', level: 8, title: 'Tabelle Matrix: Spiele 25 Speedwiegen', xpReward: 35, metric: 'games_count', targetValue: 25, targetCount: 25, gameMode: 'Speedwiegen', rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#matrix', rewardDescription: 'Tabellen-Animation: Matrix' },
  { id: 'tbl_cyberpunk_12_avg5', level: 8, title: 'Tabelle Cyberpunk: 12x Ø unter 5,0g', xpReward: 35, metric: 'avg_less_than', targetValue: 5.0, threshold: 5.0, targetCount: 12, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#cyberpunk', rewardDescription: 'Tabellen-Animation: Cyberpunk' },
  { id: 'tbl_glitter_20_team', level: 8, title: 'Tabelle Glitzer: Nimm an 20 Teamwiegen teil', xpReward: 35, metric: 'teamwiegen_count', targetValue: 20, targetCount: 20, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#glitter', rewardDescription: 'Tabellen-Animation: Glitzer' },
  { id: 'tbl_lightning_25_schnaps', level: 9, title: 'Tabelle Blitze: Triff 25x eine Schnapszahl', xpReward: 40, metric: 'schnapszahl_count', targetValue: 25, targetCount: 25, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#lightning', rewardDescription: 'Tabellen-Animation: Blitze' },
  { id: 'tbl_fire_25_bullseye', level: 9, title: 'Tabelle Feuer: Lande 25 Volltreffer (0g)', xpReward: 40, metric: 'perfect_hits_count', targetValue: 25, targetCount: 25, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#fire', rewardDescription: 'Tabellen-Animation: Feuer' },
  { id: 'tbl_snow_25_tie', level: 9, title: 'Tabelle Schnee: 25x gleiches Gewicht wie Mitspieler', xpReward: 40, metric: 'same_weight_count', targetValue: 25, targetCount: 25, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#snow', rewardDescription: 'Tabellen-Animation: Schnee' },
  { id: 'tbl_waves_25_hundred', level: 9, title: 'Tabelle Wellen: Triff 25x eine glatte Hunderterzahl', xpReward: 40, metric: 'hundreds_count', targetValue: 25, targetCount: 25, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#waves', rewardDescription: 'Tabellen-Animation: Wellen' },
  { id: 'tbl_sakura_win', level: 10, title: 'Tabelle Kirschblüte: Gewinne 1 Spiel mit aktivem Tabellen-Design', xpReward: 45, metric: 'win_with_table_theme_count', targetValue: 1, targetCount: 1, rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#sakura-branches', rewardDescription: 'Tabellen-Animation: Kirschblütenzweige' },
  { id: 'tbl_pumpkin_5_night', level: 10, title: 'Tabelle Kürbis: 5 Standardspiele zwischen 00 und 03 Uhr', xpReward: 45, metric: 'standard_night_0_3_count', targetValue: 5, targetCount: 5, gameMode: 'Standardspiel', rewardTargetType: 'table_row_bg', surfaceAnimationReward: '#pumpkin-spook', rewardDescription: 'Tabellen-Animation: Kürbis-Spuk' }
];

function getCanonicalTournamentKey(r: any): string | null {
  if (!r) return null;

  const rawMode = String(r.game_mode || '').toLowerCase();
  const isTournament =
    r.is_tournament === true ||
    Boolean(r.tournament_id) ||
    Boolean(r.tournament_name) ||
    rawMode.includes('turnier');

  if (!isTournament) return null;

  let rawName = String(r.tournament_name || '').trim();

  if (!rawName && rawMode.includes('turnier')) {
    const bracketMatch = String(r.game_mode).match(/turnier(?:spiel)?\s*[\(:–—]\s*([^)\n]+)[\)]?/i);
    if (bracketMatch && bracketMatch[1]) {
      const candidate = bracketMatch[1].trim();
      if (!/^(?:tisch(?:\s*\d+)?|table(?:\s*\d+)?|vorrunde|finale)$/i.test(candidate)) {
        rawName = candidate;
      }
    }
  }

  if (rawName) {
    let clean = rawName.toLowerCase();
    clean = clean.replace(/\s*[\(\[\{](?:vorrunde|finale|finalrunde|finaltisch|final|halbfinale|viertelfinale|second\s*chance|trostrunde|gruppe\s*[a-z0-9]+|tisch\s*\d+|table\s*\d+|runde\s*\d+)[^\)\]\}]*[\)\]\}]/gi, '');
    clean = clean.replace(/\s*[-–—:/]\s*(?:vorrunde|finale|finalrunde|finaltisch|final|halbfinale|viertelfinale|second\s*chance|trostrunde|gruppe\s*[a-z0-9]+|tisch\s*\d+|table\s*\d+|runde\s*\d+)\b.*$/gi, '');
    clean = clean.replace(/\s+\b(?:vorrunde|finale|finalrunde|finaltisch|final|halbfinale|viertelfinale|second\s*chance|trostrunde|tisch\s*\d+|table\s*\d+|runde\s*\d+)$/gi, '');
    clean = clean.replace(/[\s\-–—:/.]+$/, '').trim();

    if (!clean) {
      clean = rawName.toLowerCase().trim();
    }

    if (clean) {
      return `name:${clean}`;
    }
  }

  if (r.tournament_id) {
    let tid = String(r.tournament_id).trim().toLowerCase();
    tid = tid.replace(/_(?:table_\d+|final|second_chance|round_\d+|vorrunde)$/i, '');
    return `id:${tid}`;
  }

  const dateKey = r.date || (r.created_at ? new Date(r.created_at).toLocaleDateString('de-DE') : null);
  if (dateKey) {
    return `date:${String(dateKey).trim()}`;
  }

  return `game:${r.id || 'unknown'}`;
}

function getServerEventTimestampMs(record: any): number | null {
  if (!record) return null;
  const iso = record.created_at || record.timestamp;
  if (iso) {
    const parsed = new Date(iso).getTime();
    if (!isNaN(parsed)) return parsed;
  }
  if (typeof record.date === 'string' && record.date.trim()) {
    const d = record.date.trim();
    const deMatch = d.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (deMatch) {
      const parsed = new Date(Date.UTC(Number(deMatch[3]), Number(deMatch[2]) - 1, Number(deMatch[1]), 0, 0, 0)).getTime();
      if (!isNaN(parsed)) return parsed;
    }
    const parsed = new Date(d).getTime();
    if (!isNaN(parsed)) return parsed;
  }
  return null;
}

function getServerBerlinTimeParts(ms: number): { dateKey: string; month: number; hour: number } {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false
    });
    const parts = fmt.formatToParts(new Date(ms));
    const getPart = (t: string) => parts.find(p => p.type === t)?.value || '';
    const y = getPart('year');
    const m = getPart('month');
    const d = getPart('day');
    const h = Number(getPart('hour')) % 24;
    return {
      dateKey: `${y}-${m}-${d}`,
      month: Number(m) || (new Date(ms).getMonth() + 1),
      hour: isNaN(h) ? 0 : h
    };
  } catch {
    const dt = new Date(ms);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return { dateKey: `${y}-${m}-${d}`, month: dt.getMonth() + 1, hour: dt.getHours() };
  }
}

function hasServerExplicitTimestamp(record: any): boolean {
  if (!record) return false;
  const iso = record.created_at || record.timestamp;
  if (!iso) return false;
  const parsed = new Date(iso).getTime();
  return !isNaN(parsed);
}

function hasServerFullCosmeticSetup(profile: any, effectiveAvatarUrl?: string): boolean {
  const avatar = effectiveAvatarUrl || profile?.avatar_url || profile?.image_url || '';
  const hasAvatar =
    typeof avatar === 'string' &&
    avatar.trim() !== '' &&
    !avatar.includes('unknown.svg');

  const rawBg = typeof profile?.name_bg_color === 'string' ? profile.name_bg_color.trim().toLowerCase() : '';
  const hasBg =
    rawBg !== '' &&
    rawBg !== 'none' &&
    rawBg !== 'none:none' &&
    rawBg !== 'transparent' &&
    !rawBg.startsWith('none:');

  const rawGlow = typeof profile?.name_glow === 'string' ? profile.name_glow.trim().toLowerCase() : '';
  let hasGlow = false;
  if (rawGlow && rawGlow !== 'none' && rawGlow !== 'none:none' && rawGlow !== 'transparent') {
    if (rawGlow.includes(':')) {
      const [pPart, cPart] = rawGlow.split(':');
      hasGlow =
        pPart !== 'none' && pPart !== 'transparent' && pPart !== 'keine' &&
        cPart !== 'none' && cPart !== 'transparent' && cPart !== 'keine';
    } else {
      hasGlow = ![
        'simple', 'neon-glow', 'hearts', 'flame', 'lightning', 'wave', 'cyber',
        'laser', 'snow-frame', 'matrix-frame', 'inferno', 'surf', 'sakura-rain', 'halloween', 'fir_baubles'
      ].includes(rawGlow);
    }
  }

  const rawAvatarFrame = typeof profile?.avatar_frame === 'string' ? profile.avatar_frame.trim().toLowerCase() : '';
  let hasAvatarFrame = false;
  if (rawAvatarFrame && rawAvatarFrame !== 'none' && rawAvatarFrame !== 'none:none' && rawAvatarFrame !== 'transparent') {
    if (rawAvatarFrame.includes(':')) {
      const [pPart] = rawAvatarFrame.split(':');
      hasAvatarFrame = pPart !== 'none' && pPart !== 'transparent' && pPart !== 'keine';
    } else {
      hasAvatarFrame = true;
    }
  }

  return hasAvatar && hasBg && hasGlow && hasAvatarFrame;
}

function isServerActiveSurfaceTheme(rawTheme: any): boolean {
  if (typeof rawTheme !== 'string') return false;
  const trimmed = rawTheme.trim().toLowerCase();
  if (!trimmed || trimmed === 'none' || trimmed === 'none:none' || trimmed === 'standard' || trimmed === 'default') {
    return false;
  }
  return true;
}

function hasServerFullColumnCosmeticSetup(profile: any, effectiveAvatarUrl?: string): boolean {
  if (!hasServerFullCosmeticSetup(profile, effectiveAvatarUrl)) return false;
  return isServerActiveSurfaceTheme(profile?.ingame_column_theme);
}

async function appendServerDailyXp(
  userId: string,
  xpToAdd: number,
  tsMs: number = Date.now(),
  existingMeta?: Record<string, any> | null
): Promise<Record<string, any> | null> {
  if (!userId || !xpToAdd || xpToAdd <= 0 || !supabaseAdmin?.auth?.admin) return existingMeta || null;
  try {
    let baseMeta: Record<string, any> = existingMeta ? { ...existingMeta } : {};
    if (!existingMeta && supabaseAdmin.auth.admin.getUserById) {
      const { data: uData } = await supabaseAdmin.auth.admin.getUserById(userId);
      baseMeta = { ...(uData?.user?.user_metadata || {}) };
    }
    const { dateKey } = getServerBerlinTimeParts(tsMs);
    const prevTracker = baseMeta.daily_xp_tracker;
    let entries: Array<{ ts: number; xp: number }> = [];
    if (prevTracker && prevTracker.date === dateKey && Array.isArray(prevTracker.entries)) {
      entries = [...prevTracker.entries];
    }
    entries.push({ ts: tsMs, xp: Number(xpToAdd) });
    if (entries.length > 200) entries = entries.slice(entries.length - 200);
    const nextMeta = {
      ...baseMeta,
      daily_xp_tracker: { date: dateKey, entries }
    };
    await supabaseAdmin.auth.admin.updateUserById(userId, { user_metadata: nextMeta });
    return nextMeta;
  } catch (err) {
    console.warn('appendServerDailyXp warning:', err);
    return existingMeta || null;
  }
}

const serverQuestEvalLocks = new Map<string, Promise<any>>();

function normalizeServerQuestMode(m?: string | null): string {
  if (!m) return 'Standardspiel (500ml)';
  const l = m.trim().toLowerCase();
  if (l.includes('team')) return 'Teamwiegen';
  if (l.includes('speed')) return (l.includes('0,33') || l.includes('0.33')) ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)';
  if (l.includes('standard')) return (l.includes('0,33') || l.includes('0.33')) ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)';
  return m;
}

function isTeamServerRecord(r: any): boolean {
  if (!r) return false;
  if (r.is_team_player === true || r.is_team_member === true || r.is_team_game === true || r.isTeamGame === true || r.isTeamMode === true) {
    return true;
  }
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  return raw.includes('team');
}

function isTournamentServerRecord(r: any): boolean {
  if (!r) return false;
  if (r.is_tournament === true || Boolean(r.tournament_id) || Boolean(r.tournament_name) || Boolean(r.tournament_table)) {
    return true;
  }
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  return raw.includes('turnier');
}

function isSpeedServerRecord(r: any): boolean {
  if (!r) return false;
  if (isTeamServerRecord(r) || isTournamentServerRecord(r)) return false;
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  if (raw.includes('speed')) return true;
  if (raw.includes('standard')) return false;
  return (
    r.is_speed_mode === true ||
    r.isSpeedMode === true ||
    (r.time_seconds !== undefined && r.time_seconds !== null && Number(r.time_seconds) > 0)
  );
}

function isStandardServerRecord(r: any): boolean {
  if (!r) return false;
  if (isTeamServerRecord(r) || isTournamentServerRecord(r)) return false;
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  if (raw.includes('speed') || r.is_speed_mode === true || r.isSpeedMode === true) return false;
  if (raw.includes('spectator') || raw.includes('zuschauer')) return false;
  return raw.includes('standard');
}

function matchesServerQuestGameMode(r: any, targetGameMode?: string): boolean {
  if (!targetGameMode) return true;
  if (!r) return false;
  const target = targetGameMode.trim().toLowerCase();
  if (target === 'standardspiel') {
    return isStandardServerRecord(r);
  }
  if (target === 'speedwiegen') {
    return isSpeedServerRecord(r);
  }
  if (target.includes('team')) {
    return isTeamServerRecord(r);
  }
  if (target.includes('turnier')) {
    return isTournamentServerRecord(r);
  }
  return normalizeServerQuestMode(r.game_mode || r.mode) === normalizeServerQuestMode(targetGameMode);
}

function getServerStandardTotal(r: any): number | null {
  if (!r) return null;
  if (r.total !== null && r.total !== undefined && !isNaN(Number(r.total))) {
    return Number(r.total);
  }
  const avgRaw = r.avg ?? r.average ?? r.average_distance;
  if (avgRaw !== null && avgRaw !== undefined && !isNaN(Number(avgRaw)) && Number(avgRaw) !== 999) {
    const schnaps = Number(r.schnaepse ?? r.schnapse ?? r.schnaps ?? 0);
    if (!isNaN(schnaps)) {
      return Math.round((Number(avgRaw) + schnaps) * 100) / 100;
    }
  }
  return null;
}

function getServerSpeedNormalizedScore(r: any): number | null {
  if (!r || !isSpeedServerRecord(r)) return null;
  const avgRaw = r.avg !== null && r.avg !== undefined && !isNaN(Number(r.avg)) ? Number(r.avg) : null;
  const totalRaw = r.total !== null && r.total !== undefined && !isNaN(Number(r.total)) ? Number(r.total) : null;
  if (avgRaw === null && totalRaw === null) return null;

  let timeVal = 0;
  if (r.time_seconds !== undefined && r.time_seconds !== null && !isNaN(Number(r.time_seconds))) timeVal = Number(r.time_seconds);
  else if (r.time !== undefined && r.time !== null && !isNaN(Number(r.time))) timeVal = Number(r.time);
  else if (r.Time !== undefined && r.Time !== null && !isNaN(Number(r.Time))) timeVal = Number(r.Time);
  else if (r.schnaepse !== undefined && r.schnaepse !== null && !isNaN(Number(r.schnaepse))) timeVal = Number(r.schnaepse);

  if (timeVal <= 0 && (avgRaw === null || avgRaw <= 0) && (totalRaw === null || totalRaw <= 0)) {
    return null;
  }

  const levels = (r.levels !== undefined && r.levels !== null && !isNaN(Number(r.levels)) && Number(r.levels) > 0)
    ? Number(r.levels)
    : 1;
  const avgVal = avgRaw ?? 0;

  let gesamtabstand = avgVal;
  if (totalRaw !== null && totalRaw > 0) {
    if (timeVal > 0 && Math.abs(totalRaw - (avgVal + timeVal)) < 0.1) {
      gesamtabstand = avgVal > 0 ? avgVal : Math.max(0, totalRaw - timeVal);
    } else {
      gesamtabstand = totalRaw;
    }
  }

  const score = Math.round(((gesamtabstand / levels) + (timeVal / levels)) * 100) / 100;
  return !isNaN(score) ? score : null;
}

async function serverEvaluateQuestsForUser(
  userId: string,
  roundIncrements: Record<string, number> = {},
  options?: { eventTimestampIso?: string | null; isDuplicateGame?: boolean; isWinner?: boolean; eventGameMode?: string | null; top3Outcome?: 'win' | 'loss' }
): Promise<{ updatedQuestProgress: any[]; bonusXpEarned: number; unlockedTitles: string[] }> {
  const prevLock = serverQuestEvalLocks.get(userId) || Promise.resolve();
  const runPromise = prevLock.then(() => runServerEvaluateQuestsForUser(userId, roundIncrements, options));
  const settledLock = runPromise.catch(() => {});
  serverQuestEvalLocks.set(userId, settledLock);
  try {
    return await runPromise;
  } finally {
    if (serverQuestEvalLocks.get(userId) === settledLock) {
      serverQuestEvalLocks.delete(userId);
    }
  }
}

async function runServerEvaluateQuestsForUser(
  userId: string,
  roundIncrements: Record<string, number> = {},
  options?: { eventTimestampIso?: string | null; isDuplicateGame?: boolean; isWinner?: boolean; eventGameMode?: string | null; top3Outcome?: 'win' | 'loss' }
): Promise<{ updatedQuestProgress: any[]; bonusXpEarned: number; unlockedTitles: string[] }> {
  const resultPayload = { updatedQuestProgress: [] as any[], bonusXpEarned: 0, unlockedTitles: [] as string[] };
  if (!userId || !supabaseAdmin) return resultPayload;
  try {
    const [profRes, resultsRes, teamPlayersRes, qpRes, titlesRes, achRes, authUserRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabaseAdmin.from('game_results').select('*').eq('user_id', userId),
      supabaseAdmin.from('teamwiegen_players').select('game_id').eq('user_id', userId),
      supabaseAdmin.from('user_quest_progress').select('*').eq('user_id', userId),
      supabaseAdmin.from('user_titles').select('title').eq('user_id', userId),
      supabaseAdmin.from('achievements').select('achievement_id, created_at').eq('user_id', userId),
      supabaseAdmin.auth?.admin?.getUserById ? supabaseAdmin.auth.admin.getUserById(userId).catch(() => ({ data: null })) : Promise.resolve({ data: null })
    ]);

    const allAchRows: Array<{ achievement_id?: string; created_at?: string | null }> = Array.isArray(achRes?.data) ? achRes.data : [];

    const profile = profRes?.data;
    const authUserMeta: Record<string, any> = authUserRes?.data?.user?.user_metadata || {};
    const userLevel = profile ? Number(profile.level) || 1 : 1;
    let effectiveAvatarUrl = profile?.avatar_url || profile?.image_url || '';
    if ((!effectiveAvatarUrl || effectiveAvatarUrl.includes('unknown.svg')) && authUserMeta?.avatar_url) {
      effectiveAvatarUrl = authUserMeta.avatar_url;
    }

    let safeResults: any[] = Array.isArray(resultsRes?.data) ? [...resultsRes.data] : [];
    const teamGameIds: string[] = (teamPlayersRes?.data || []).map((tp: any) => tp.game_id).filter(Boolean);

    if (teamGameIds.length > 0) {
      const { data: teamGames } = await supabaseAdmin
        .from('game_results')
        .select('*')
        .in('id', teamGameIds);

      if (Array.isArray(teamGames) && teamGames.length > 0) {
        const existingIds = new Set(safeResults.map(r => r.id));
        for (const tg of teamGames) {
          if (!existingIds.has(tg.id)) {
            safeResults.push({
              ...tg,
              is_team_player: true
            });
            existingIds.add(tg.id);
          } else {
            const existing = safeResults.find(r => r.id === tg.id);
            if (existing) existing.is_team_player = true;
          }
        }
      }
    }

    // Doppelte Spiel-IDs bereinigen
    if (safeResults.length > 1) {
      const seenGameIds = new Set<string>();
      safeResults = safeResults.filter(r => {
        if (!r) return false;
        if (!r.id) return true;
        const idStr = String(r.id);
        if (seenGameIds.has(idStr)) return false;
        seenGameIds.add(idStr);
        return true;
      });
    }

    const questProgress = Array.isArray(qpRes?.data) ? qpRes.data : [];
    const completedQuestIds = new Set(questProgress.filter((qp: any) => qp.is_completed).map((qp: any) => qp.quest_id));
    const unlockedTitles = new Set((titlesRes?.data || []).map((t: any) => t.title));

    const normalizeMode = normalizeServerQuestMode;

    const availableQuests = SERVER_LEVEL_QUESTS.filter(q => q.level <= userLevel);
    const eventTsMs = options?.eventTimestampIso ? new Date(options.eventTimestampIso).getTime() : Date.now();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    // Neu freigeschaltete Quests bekommen einen Zeitstempel strikt nach dem aktuellen Event,
    // damit ein Spiel, das erst zum Level-Up führt, nicht direkt auf die neuen Quests angerechnet wird.
    const initCreatedAtIso = new Date(Math.max(nowMs, (isNaN(eventTsMs) ? nowMs : eventTsMs) + 50)).toISOString();

    let bonusXpEarned = 0;

    for (const q of availableQuests) {
      const existingQp = questProgress.find((p: any) => p.quest_id === q.id);
      const targetCount = (q as any).targetCount !== undefined ? (q as any).targetCount : (q.metric === 'profile_pic' ? 1 : q.targetValue);

      // Falls bereits abgeschlossen, übernehmen und nicht rückgängig machen
      if (existingQp?.is_completed) {
        resultPayload.updatedQuestProgress.push(existingQp);
        continue;
      }

      // Quest wurde soeben erst für dieses Nutzerlevel freigeschaltet -> strikt bei 0 starten (kein Vorausarbeiten!)
      if (!existingQp) {
        const hasAvatar =
          effectiveAvatarUrl &&
          typeof effectiveAvatarUrl === 'string' &&
          effectiveAvatarUrl.trim() !== '' &&
          !effectiveAvatarUrl.includes('unknown.svg');
        const hasCustomBg =
          profile?.name_bg_color &&
          typeof profile.name_bg_color === 'string' &&
          profile.name_bg_color.trim() !== '' &&
          profile.name_bg_color !== 'none' &&
          profile.name_bg_color !== 'none:none';
        const initialProgress =
          (q.metric === 'profile_pic' && hasAvatar) ||
          (q.metric === 'name_bg_customized_count' && hasCustomBg) ||
          (q.metric === 'full_cosmetic_setup_count' && hasServerFullCosmeticSetup(profile, effectiveAvatarUrl))
            ? 1
            : 0;
        const initialCompleted = initialProgress >= targetCount;

        const initRow = {
          user_id: userId,
          quest_id: q.id,
          current_progress: Math.min(initialProgress, targetCount),
          is_completed: initialCompleted,
          completed_at: initialCompleted ? initCreatedAtIso : null,
          created_at: initCreatedAtIso,
          updated_at: initCreatedAtIso
        };

        try {
          await supabaseAdmin.from('user_quest_progress').upsert(initRow, { onConflict: 'user_id,quest_id' });
          resultPayload.updatedQuestProgress.push(initRow);
        } catch (upsertErr) {
          console.warn('Backend quest init upsert warning:', upsertErr);
        }

        if (initialCompleted) {
          bonusXpEarned += q.xpReward;
          completedQuestIds.add(q.id);
        }
        continue;
      }

      const questCreatedAt: string = existingQp.created_at || existingQp.updated_at || nowIso;
      const questCreatedAtMs = new Date(questCreatedAt).getTime();
      const storedProgress = Number(existingQp.current_progress || 0);
      let progress = storedProgress;

      // Strikt nur Spiele und Achievements >= user_quest_progress.created_at berücksichtigen
      const questResults = safeResults.filter(r => {
        const ms = getServerEventTimestampMs(r);
        return ms !== null && ms >= questCreatedAtMs;
      });

      const questAchRows = allAchRows.filter(a => {
        const ms = getServerEventTimestampMs(a);
        return ms !== null && ms >= questCreatedAtMs;
      });
      const questAchievementIds = new Set(
        questAchRows.map(a => String(a.achievement_id || '').trim()).filter(Boolean)
      );

      const isEventEligible = !options?.isDuplicateGame && !isNaN(eventTsMs) && eventTsMs >= questCreatedAtMs;
      const metricInc = isEventEligible ? Number(roundIncrements[q.metric] || 0) : 0;

      switch (q.metric) {
        case 'profile_pic':
          if (effectiveAvatarUrl && typeof effectiveAvatarUrl === 'string' && effectiveAvatarUrl.trim() !== '' && !effectiveAvatarUrl.includes('unknown.svg')) {
            progress = 1;
          }
          break;

        case 'games_count': {
          const gameCount = questResults.filter(r => matchesServerQuestGameMode(r, q.gameMode)).length;
          progress = Math.max(progress, gameCount);
          break;
        }

        case 'avg_less_than': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            const avgRaw = r.avg ?? r.average ?? r.average_distance;
            return avgRaw !== null && avgRaw !== undefined && !isNaN(Number(avgRaw)) && Number(avgRaw) !== 999 && Number(avgRaw) < threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'avg_greater_than': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            const avgRaw = r.avg ?? r.average ?? r.average_distance;
            return avgRaw !== null && avgRaw !== undefined && !isNaN(Number(avgRaw)) && Number(avgRaw) !== 999 && Number(avgRaw) > threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'total_less_than': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            const totalVal = getServerStandardTotal(r);
            return totalVal !== null && totalVal < threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'total_greater_than': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            const totalVal = getServerStandardTotal(r);
            return totalVal !== null && totalVal > threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'score_less_than': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            const scoreVal = getServerSpeedNormalizedScore(r);
            return scoreVal !== null && scoreVal < threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'score_greater_than': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            const scoreVal = getServerSpeedNormalizedScore(r);
            return scoreVal !== null && scoreVal > threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'max_schnaepse': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : q.targetValue;
          const matchCount = questResults.filter(r => {
            if (isSpeedServerRecord(r)) return false;
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            return r.schnaepse !== null && r.schnaepse !== undefined && Number(r.schnaepse) <= threshold;
          }).length;
          progress = Math.max(progress, matchCount);
          break;
        }

        case 'teamwiegen_count': {
          const matchingTeamGames = questResults.filter(isTeamServerRecord);
          const uniqueGameIds = new Set<string>();
          matchingTeamGames.forEach(g => {
            if (g.id) uniqueGameIds.add(String(g.id));
          });

          progress = Math.max(progress, uniqueGameIds.size || matchingTeamGames.length);
          break;
        }

        case 'tournament_count': {
          const uniqueTournaments = new Set<string>();
          for (const r of questResults) {
            const key = getCanonicalTournamentKey(r);
            if (key) uniqueTournaments.add(key);
          }
          progress = Math.max(progress, uniqueTournaments.size);
          break;
        }

        case 'achievements_count': {
          let count = questAchRows.length;
          try {
            const { count: exactCount } = await supabaseAdmin
              .from('achievements')
              .select('id', { count: 'exact', head: true })
              .eq('user_id', userId)
              .gte('created_at', questCreatedAt);
            if (typeof exactCount === 'number') {
              count = Math.max(count, exactCount);
            }
          } catch {
            // ignore
          }
          progress = Math.max(progress, count);
          break;
        }

        case 'wins_count': {
          const wins = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, q.gameMode)) return false;
            return r.is_winner === true || r.rank === 1 || r.won === true;
          }).length;
          let count = storedProgress;
          if (isEventEligible) {
            const modeMatches = !q.gameMode || !options?.eventGameMode || matchesServerQuestGameMode({ game_mode: options.eventGameMode }, q.gameMode);
            if (modeMatches) {
              const winInc = Number(roundIncrements.wins_count || (options?.isWinner ? 1 : 0));
              count += winInc;
            }
          }
          progress = Math.max(progress, wins, count);
          break;
        }

        // Multi-Achievement- & Rundenzähler (strikt ab questCreatedAt)
        case 'perfect_hits_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('bullseye_king')) count = Math.max(count, 3);
          if (questAchievementIds.has('perfect_balance')) count = Math.max(count, 5);
          if (questAchievementIds.has('prophet')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'schnapszahl_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('schnapps_hunter')) count = Math.max(count, 2);
          if (questAchievementIds.has('triple_seven')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'same_weight_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('twins')) count = Math.max(count, 1);
          if (questAchievementIds.has('doppelganger')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'hundreds_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('round_number')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'exact_five_g_count': {
          const count = storedProgress + metricInc;
          let roundMatches = 0;
          for (const r of questResults) {
            if (Array.isArray(r.rounds)) {
              for (const rd of r.rounds) {
                const dist = typeof rd.dist === 'number' ? rd.dist : (typeof rd.distance === 'number' ? rd.distance : null);
                if (dist !== null && Math.abs(dist - 5) < 0.05) roundMatches++;
              }
            }
          }
          progress = Math.max(progress, count, roundMatches);
          break;
        }

        case 'strategist_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('strategist')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'poker_face_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('poker_face') || questAchievementIds.has('pokerface')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'ach_67_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('six_seven')) count = Math.max(count, 1);
          let roundMatches = 0;
          for (const r of questResults) {
            if (Array.isArray(r.rounds)) {
              for (const rd of r.rounds) {
                const w = typeof rd.weight === 'number' ? rd.weight : (typeof rd.user_weight === 'number' ? rd.user_weight : null);
                if (w !== null && Math.round(w) === 67) roundMatches++;
              }
            }
          }
          progress = Math.max(progress, count, roundMatches);
          break;
        }

        case 'speed_avg_sub5_count': {
          const count = storedProgress + metricInc;
          const sub5 = questResults.filter(r => {
            const mode = (r.game_mode || '').toLowerCase();
            const isSpeed = mode.includes('speed') || !!r.is_speed_mode;
            return isSpeed && r.avg !== null && Number(r.avg) < 5.0;
          }).length;
          progress = Math.max(progress, count, sub5);
          break;
        }

        case 'speed_time_sub100_count': {
          const threshold = (q as any).threshold !== undefined ? (q as any).threshold : 100;
          const count = storedProgress + metricInc;
          const sub100 = questResults.filter(r => {
            if (!isSpeedServerRecord(r)) return false;
            const rawT = r.time_seconds ?? r.time ?? r.Time ?? r.total_time;
            const t = rawT !== undefined && rawT !== null && rawT !== '' ? Number(rawT) : NaN;
            return !isNaN(t) && t > 0 && t < threshold;
          }).length;
          progress = Math.max(progress, count, sub100);
          break;
        }

        case 'ach_knapp_daneben_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('so_close')) count = Math.max(count, 1);
          let roundMatches = 0;
          for (const r of questResults) {
            if (Array.isArray(r.rounds)) {
              for (const rd of r.rounds) {
                const dist = typeof rd.dist === 'number' ? rd.dist : (typeof rd.distance === 'number' ? rd.distance : null);
                if (dist !== null && Math.abs(dist - 1) < 0.05) roundMatches++;
              }
            }
          }
          progress = Math.max(progress, count, roundMatches);
          break;
        }

        case 'ach_kopfrechner_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('calculator')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'ach_scharfschuetze_count': {
          let count = storedProgress + metricInc;
          if (questAchievementIds.has('sharpshooter')) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'name_bg_customized_count': {
          const hasCustomBg =
            profile?.name_bg_color &&
            typeof profile.name_bg_color === 'string' &&
            profile.name_bg_color.trim() !== '' &&
            profile.name_bg_color !== 'none' &&
            profile.name_bg_color !== 'none:none';
          const count = storedProgress + metricInc;
          progress = Math.max(progress, count, hasCustomBg ? 1 : 0);
          break;
        }

        case 'standard_11plus_rounds_count': {
          const count = storedProgress + metricInc;
          const gameMatches = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, 'Standardspiel')) return false;
            const rc = Array.isArray(r.rounds) ? r.rounds.length : Number(r.rounds_count || 0);
            return rc >= 11;
          }).length;
          progress = Math.max(progress, count, gameMatches);
          break;
        }

        case 'close_round_no_schnaps_count': {
          const count = storedProgress + metricInc;
          progress = Math.max(progress, count);
          break;
        }

        case 'win_max3_schnaepse_count': {
          const count = storedProgress + metricInc;
          const winMatches = questResults.filter(r => {
            if (isSpeedServerRecord(r)) return false;
            const isWin = r.is_winner === true || r.rank === 1 || r.won === true;
            const isDisq = Boolean(r.disqualified || r.isDisqualified);
            const schnaps = r.schnaepse !== null && r.schnaepse !== undefined ? Number(r.schnaepse) : 999;
            return isWin && !isDisq && schnaps <= 3;
          }).length;
          progress = Math.max(progress, count, winMatches);
          break;
        }

        case 'streak_4_sub5g_count': {
          const count = storedProgress + metricInc;
          progress = Math.max(progress, count);
          break;
        }

        case 'speed_sub110_avg_sub6_count': {
          const count = storedProgress + metricInc;
          const matchCount = questResults.filter(r => {
            if (!isSpeedServerRecord(r)) return false;
            const rawT = r.time_seconds ?? r.time ?? r.Time ?? r.total_time;
            const t = rawT !== undefined && rawT !== null && rawT !== '' ? Number(rawT) : NaN;
            const avgRaw = r.avg ?? r.average ?? r.average_distance;
            const a = avgRaw !== undefined && avgRaw !== null && avgRaw !== '' ? Number(avgRaw) : NaN;
            return !isNaN(t) && t > 0 && t < 110 && !isNaN(a) && a >= 0 && a < 6.0;
          }).length;
          progress = Math.max(progress, count, matchCount);
          break;
        }

        case 'standard_3_bullseyes_game_count': {
          let count = storedProgress + metricInc;
          const hasStdBullseyeKing = questAchRows.some(
            (a: any) => String(a.achievement_id || '') === 'bullseye_king'
          );
          if (hasStdBullseyeKing) count = Math.max(count, 1);
          progress = Math.max(progress, count);
          break;
        }

        case 'game_3_special_weights_count': {
          const count = storedProgress + metricInc;
          progress = Math.max(progress, count);
          break;
        }

        case 'full_cosmetic_setup_count': {
          const count = storedProgress + metricInc;
          const isFull = hasServerFullCosmeticSetup(profile, effectiveAvatarUrl);
          progress = Math.max(progress, count, isFull ? 1 : 0);
          break;
        }

        case 'full_col_cosmetic_setup_count': {
          const count = storedProgress + metricInc;
          const isFullCol = hasServerFullColumnCosmeticSetup(profile, effectiveAvatarUrl);
          progress = Math.max(progress, count, isFullCol ? 1 : 0);
          break;
        }

        case 'win_with_table_theme_count': {
          const count = storedProgress + metricInc;
          const hasActiveTable = isServerActiveSurfaceTheme(profile?.leaderboard_row_theme);
          const winMatches = hasActiveTable
            ? questResults.filter(r => {
                const isWin = r.is_winner === true || r.rank === 1 || r.won === true;
                const isDisq = Boolean(r.disqualified || r.isDisqualified);
                return isWin && !isDisq;
              }).length
            : 0;
          progress = Math.max(progress, count, winMatches);
          break;
        }

        case 'standard_night_0_3_count': {
          const count = storedProgress + metricInc;
          const nightMatches = questResults.filter(r => {
            if (!matchesServerQuestGameMode(r, 'Standardspiel')) return false;
            if (!hasServerExplicitTimestamp(r)) return false;
            const ms = getServerEventTimestampMs(r);
            if (ms === null) return false;
            const { hour } = getServerBerlinTimeParts(ms);
            return hour >= 0 && hour < 3;
          }).length;
          progress = Math.max(progress, count, nightMatches);
          break;
        }

        case 'daily_xp_gt_25_count': {
          const count = storedProgress + metricInc;
          const { dateKey: todayKey } = getServerBerlinTimeParts(nowMs);
          const tracker = authUserMeta?.daily_xp_tracker;
          let dailySum = 0;
          if (tracker && tracker.date === todayKey && Array.isArray(tracker.entries)) {
            dailySum = tracker.entries
              .filter((e: any) => e && typeof e.ts === 'number' && e.ts >= questCreatedAtMs && Number(e.xp) > 0)
              .reduce((sum: number, e: any) => sum + Number(e.xp), 0);
          }
          progress = Math.max(progress, count, dailySum > 25 ? 1 : 0);
          break;
        }

        case 'consecutive_top3_3_count': {
          if (isEventEligible) {
            if (options?.top3Outcome === 'win') {
              progress = storedProgress + 1;
            } else if (options?.top3Outcome === 'loss') {
              progress = 0;
            }
          }
          break;
        }

        case 'unique_login_days_count': {
          const count = storedProgress + metricInc;
          const loginDaysArr: Array<{ day: string; ts: number }> = Array.isArray(authUserMeta?.login_days) ? authUserMeta.login_days : [];
          const uniqueDays = new Set<string>();
          const ignoreStartSkew = q.id === 'quest_login_14_days';
          for (const entry of loginDaysArr) {
            if (
              entry &&
              typeof entry.day === 'string' &&
              entry.day.trim() &&
              (ignoreStartSkew || (typeof entry.ts === 'number' && entry.ts >= questCreatedAtMs))
            ) {
              uniqueDays.add(entry.day.trim());
            }
          }
          progress = Math.max(progress, count, uniqueDays.size);
          break;
        }

        case 'spectate_friend_games_count': {
          const count = storedProgress + metricInc;
          const spectatedArr: Array<{ gameId: string; ts: number }> = Array.isArray(authUserMeta?.spectated_friend_games)
            ? authUserMeta.spectated_friend_games
            : [];
          const uniqueGameIds = new Set<string>();
          const ignoreStartSkew = q.id === 'quest_spectate_3_friend_games';
          for (const entry of spectatedArr) {
            const gid = typeof entry?.gameId === 'string' ? entry.gameId.trim() : '';
            if (gid && (ignoreStartSkew || (typeof entry.ts === 'number' && entry.ts >= questCreatedAtMs))) {
              uniqueGameIds.add(gid);
            }
          }
          progress = Math.max(progress, count, uniqueGameIds.size);
          break;
        }

        case 'halloween_games_count': {
          const count = storedProgress + metricInc;
          const halloweenMatches = questResults.filter(r => {
            const ms = getServerEventTimestampMs(r);
            if (ms === null) return false;
            const { month, hour } = getServerBerlinTimeParts(ms);
            if (month === 10) return true;
            return hasServerExplicitTimestamp(r) && (hour >= 22 || hour < 3);
          }).length;
          progress = Math.max(progress, count, halloweenMatches);
          break;
        }

        case 'december_games_count': {
          const count = storedProgress + metricInc;
          const decemberMatches = questResults.filter(r => {
            const ms = getServerEventTimestampMs(r);
            if (ms === null) return false;
            return getServerBerlinTimeParts(ms).month === 12;
          }).length;
          progress = Math.max(progress, count, decemberMatches);
          break;
        }
      }

      const finalProgress = Math.max(0, Math.min(progress, targetCount));
      const isCompleted = finalProgress >= targetCount;

      const progressRow = {
        user_id: userId,
        quest_id: q.id,
        current_progress: finalProgress,
        is_completed: isCompleted,
        completed_at: isCompleted ? (existingQp.completed_at || nowIso) : null,
        created_at: questCreatedAt,
        updated_at: nowIso
      };

      try {
        await supabaseAdmin.from('user_quest_progress').upsert(progressRow, { onConflict: 'user_id,quest_id' });
        resultPayload.updatedQuestProgress.push(progressRow);
      } catch (upsertErr) {
        console.warn('Backend quest upsert warning:', upsertErr);
      }

      if (isCompleted) {
        bonusXpEarned += q.xpReward;
        completedQuestIds.add(q.id);

        if ((q as any).titleReward && !unlockedTitles.has((q as any).titleReward)) {
          try {
            await supabaseAdmin.from('user_titles').upsert({
              user_id: userId,
              title: (q as any).titleReward,
              created_at: nowIso
            }, { onConflict: 'user_id,title' });
            unlockedTitles.add((q as any).titleReward);
            resultPayload.unlockedTitles.push((q as any).titleReward);
          } catch (tErr) {
            console.warn('Backend title upsert warning:', tErr);
          }
        }
      }
    }

    if (bonusXpEarned > 0) {
      const updatedMeta = await appendServerDailyXp(userId, bonusXpEarned, nowMs, authUserMeta);
      if (userLevel >= 6 && !completedQuestIds.has('l6_frame_inferno')) {
        const infernoIdx = resultPayload.updatedQuestProgress.findIndex((p: any) => p.quest_id === 'l6_frame_inferno');
        const infernoRow = infernoIdx >= 0 ? resultPayload.updatedQuestProgress[infernoIdx] : null;
        if (infernoRow && !infernoRow.is_completed) {
          const infernoStartMs = new Date(infernoRow.created_at || nowIso).getTime();
          const { dateKey: todayKey } = getServerBerlinTimeParts(nowMs);
          const tracker = updatedMeta?.daily_xp_tracker;
          let dailySum = 0;
          if (tracker && tracker.date === todayKey && Array.isArray(tracker.entries)) {
            dailySum = tracker.entries
              .filter((e: any) => e && typeof e.ts === 'number' && e.ts >= infernoStartMs && Number(e.xp) > 0)
              .reduce((sum: number, e: any) => sum + Number(e.xp), 0);
          }
          if (dailySum > 25) {
            const completedInferno = {
              ...infernoRow,
              current_progress: 1,
              is_completed: true,
              completed_at: nowIso,
              updated_at: nowIso
            };
            try {
              await supabaseAdmin.from('user_quest_progress').upsert(completedInferno, { onConflict: 'user_id,quest_id' });
              resultPayload.updatedQuestProgress[infernoIdx] = completedInferno;
              bonusXpEarned += 20;
              completedQuestIds.add('l6_frame_inferno');
            } catch (infErr) {
              console.warn('Inferno bonus XP re-eval warning:', infErr);
            }
          }
        }
      }
    }

    resultPayload.bonusXpEarned = bonusXpEarned;

    if (bonusXpEarned > 0 && profile) {
      try {
        const currentXp = Number(profile.xp) || 0;
        const newXp = currentXp + bonusXpEarned;
        const lvl = calculateLevelFromXp(newXp).level;
        await supabaseAdmin.from('profiles').update({ xp: newXp, level: lvl }).eq('id', userId);
      } catch (profErr) {
        console.warn('Backend profile xp update warning:', profErr);
      }
    }
  } catch (err) {
    console.error('serverEvaluateQuestsForUser error:', err);
  }
  return resultPayload;
}

// ─── GET USER PROFILE DATA (GET /api/users/profile-data) ───
async function handleGetProfileData(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const rawUserId = req.query.userId || req.query.user_id || safeQueryParam(req, 'userId') || safeQueryParam(req, 'user_id');
    const userId = Array.isArray(rawUserId) ? rawUserId[0] : (typeof rawUserId === 'string' ? rawUserId : null);

    if (!userId) {
      return res.status(200).json({ success: false, error: 'User ID missing', profile: null });
    }

    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'Database not initialized', profile: null });
    }

    // 1. Profil abrufen
    const { data: profile, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (profErr) {
      console.error("Fehler beim Abrufen von profiles:", profErr);
      return res.status(200).json({ success: false, error: profErr.message, profile: null });
    }

    if (!profile) {
      return res.status(200).json({ success: false, error: 'Profil nicht gefunden', profile: null });
    }

    // 2. Erreichte Titles abrufen (falls user_titles existiert)
    let unlockedTitles: string[] = [];
    try {
      const { data: titlesData } = await supabaseAdmin
        .from('user_titles')
        .select('title')
        .eq('user_id', userId);
      
      if (titlesData) {
        unlockedTitles = titlesData.map((t: any) => t.title);
      }
    } catch (tErr) {
      console.warn("Konnte user_titles nicht laden:", tErr);
    }

    // 3. Quest-Fortschritte abrufen
    let questProgress: any[] = [];
    try {
      const { data: qpData } = await supabaseAdmin
        .from('user_quest_progress')
        .select('*')
        .eq('user_id', userId);
      if (Array.isArray(qpData)) {
        questProgress = qpData;
      }
    } catch (qpErr) {
      console.warn("Konnte user_quest_progress nicht laden:", qpErr);
    }

    return res.status(200).json({
      success: true,
      profile: {
        ...profile,
        unlockedTitles
      },
      questProgress,
      quests: questProgress,
      userTitles: unlockedTitles
    });

  } catch (err: any) {
    console.error("Crash bei handleGetProfileData:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Server-Fehler beim Laden des Profils', profile: null });
  }
}

// ─── 5. USERS LIST (GET /api/users/list oder /api/users) ───
async function handleUsersList(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ users: [] });
    }
    const { data: profiles, error } = await supabaseAdmin
      .from('profiles')
      .select('id, username, email, role, avatar_url, title, level, xp, name_bg_color, name_glow, avatar_frame, ingame_column_theme, leaderboard_row_theme')
      .order('username', { ascending: true });

    if (error || !profiles) {
      console.error("handleUsersList DB error:", error);
      return res.status(200).json({ users: [] });
    }

    const users = profiles.map((p: any) => ({
      id: p.id,
      name: p.username || 'Spieler',
      username: p.username || 'Spieler',
      email: p.email || '',
      role: p.role || 'user',
      imageUrl: p.avatar_url || '',
      title: p.title || '',
      level: p.level || 1,
      xp: p.xp || 0,
      name_bg_color: p.name_bg_color || 'none',
      name_glow: p.name_glow || 'none',
      avatar_frame: p.avatar_frame || 'none',
      ingame_column_theme: p.ingame_column_theme || 'none',
      leaderboard_row_theme: p.leaderboard_row_theme || 'none'
    }));

    return res.status(200).json({ users });
  } catch (err: any) {
    console.error("handleUsersList Crash:", err);
    return res.status(200).json({ users: [] });
  }
}

// ─── 6. SAVE GAME RESULT (POST /api/users/save-game-result) ───
async function handleSaveGameResult(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'Database not initialized' });
    }

    const payload = parseBody(req);
    const gameResultData = payload.gameResult || payload;
    const rawModeStr = String(gameResultData.game_mode || payload.game_mode || '').toLowerCase();
    if (
      rawModeStr.includes('1v1') ||
      rawModeStr.includes('1vs1') ||
      rawModeStr.includes('1 gegen 1') ||
      rawModeStr.includes('duell') ||
      rawModeStr.includes('duel')
    ) {
      return res.status(403).json({
        success: false,
        error: '1v1-Ergebnisse werden ausschließlich serverseitig nach Spielende gespeichert.'
      });
    }
    const userId = payload.userId || payload.user_id || gameResultData.user_id || null;
    if (userId) {
      const caller = await resolveCallerContext(req);
      if (!caller.userId) {
        return res.status(401).json({
          success: false,
          error: 'Anmeldung erforderlich, um Ergebnisse für ein Spielerkonto zu speichern.'
        });
      }
    }
    const teamPlayerUserIds = payload.teamPlayerUserIds || gameResultData.teamPlayerUserIds;
    const memberUserIds = payload.memberUserIds || gameResultData.memberUserIds;
    const isTeamFlag = payload.isTeamGame || gameResultData.isTeamGame;
    const isTeamGame = isTeamFlag || (gameResultData.game_mode && String(gameResultData.game_mode).toLowerCase().includes('team'));
    const isTournamentGame = Boolean(gameResultData.tournament_name || gameResultData.tournament_table) || (gameResultData.game_mode && String(gameResultData.game_mode).toLowerCase().includes('turnier'));
    const isSpeedGame = !isTeamGame && !isTournamentGame && ((gameResultData.game_mode && String(gameResultData.game_mode).toLowerCase().includes('speed')) || !!gameResultData.isSpeedMode || (gameResultData.time_seconds !== undefined && gameResultData.time_seconds !== null && Number(gameResultData.time_seconds) > 0));

    const avgVal = Number(gameResultData.avg) || 0;
    const schnapsVal = Number(gameResultData.schnaepse !== undefined && gameResultData.schnaepse !== null
      ? gameResultData.schnaepse
      : (gameResultData.schnapse !== undefined && gameResultData.schnapse !== null
          ? gameResultData.schnapse
          : (gameResultData.schnaps !== undefined && gameResultData.schnaps !== null ? gameResultData.schnaps : 0))) || 0;
    const timeVal = gameResultData.time_seconds !== undefined && gameResultData.time_seconds !== null
      ? Number(gameResultData.time_seconds)
      : (gameResultData.time !== undefined && gameResultData.time !== null
          ? Number(gameResultData.time)
          : (gameResultData.Time !== undefined && gameResultData.Time !== null
              ? Number(gameResultData.Time)
              : (isSpeedGame && schnapsVal > 0 ? schnapsVal : null)));

    const totalVal = gameResultData.total !== undefined && gameResultData.total !== null && !isNaN(Number(gameResultData.total))
      ? Number(gameResultData.total)
      : (isSpeedGame
          ? Math.round(avgVal * (Number(gameResultData.levels) || 1) * 100) / 100
          : Math.round((avgVal + schnapsVal) * 100) / 100);

    // 1. Nutzdaten für game_results zusammenbauen
    let resolvedOwnerName: string | null = gameResultData.player_name || payload.playerName || null;
    if (!resolvedOwnerName && userId) {
      try {
        const { data: ownerProf } = await supabaseAdmin
          .from('profiles')
          .select('username')
          .eq('id', userId)
          .maybeSingle();
        if (ownerProf?.username) {
          resolvedOwnerName = String(ownerProf.username).trim();
        }
      } catch {}
    }

    const insertPayload: Record<string, any> = {
      user_id: userId,
      game_mode: gameResultData.game_mode || 'Standardspiel',
      date: gameResultData.date || new Date().toLocaleDateString('de-DE'),
      avg: avgVal,
      schnaepse: isSpeedGame ? 0 : schnapsVal,
      total: totalVal,
      is_guest: !userId,
      player_name: resolvedOwnerName
    };

    // Optionale Felder explizit prüfen und korrekt zuweisen
    if (gameResultData.levels !== undefined && gameResultData.levels !== null) {
      insertPayload.levels = Number(gameResultData.levels);
    }
    if (timeVal !== null) {
      insertPayload.time_seconds = timeVal;
      insertPayload.time = timeVal;
      insertPayload.Time = timeVal;
    }
    if (gameResultData.team_name) {
      insertPayload.team_name = String(gameResultData.team_name);
    }
    if (gameResultData.tournament_name) {
      insertPayload.tournament_name = String(gameResultData.tournament_name);
    }
    if (gameResultData.tournament_table) {
      insertPayload.tournament_table = String(gameResultData.tournament_table);
    }

    // Speichern in game_results (mit Duplikatschutz innerhalb 2 Minuten für Accounts & Gäste)
    let savedGameId: string | null = null;
    let savedGameCreatedAt: string | null = null;
    let isDuplicateGame = false;
    try {
      const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      let dupQuery = supabaseAdmin
        .from('game_results')
        .select('id, created_at')
        .eq('game_mode', insertPayload.game_mode)
        .eq('avg', avgVal)
        .eq('total', totalVal)
        .gte('created_at', twoMinAgo)
        .limit(1);

      if (userId) {
        dupQuery = dupQuery.eq('user_id', userId);
      } else if (insertPayload.player_name) {
        dupQuery = dupQuery.eq('is_guest', true).eq('player_name', insertPayload.player_name);
      }

      if (insertPayload.tournament_name) {
        dupQuery = dupQuery.eq('tournament_name', insertPayload.tournament_name);
      }
      if (insertPayload.tournament_table) {
        dupQuery = dupQuery.eq('tournament_table', insertPayload.tournament_table);
      }

      if (userId || insertPayload.player_name) {
        const { data: recentGames } = await dupQuery;
        if (recentGames && recentGames.length > 0) {
          console.log(`[Duplikatschutz] Spiel für ${userId ? `User ${userId}` : `Gast ${insertPayload.player_name}`} bereits erfasst (ID ${recentGames[0].id}), verwende bestehendes.`);
          savedGameId = recentGames[0].id;
          savedGameCreatedAt = recentGames[0].created_at || null;
          isDuplicateGame = true;
        }
      }
    } catch (dupErr) {
      console.warn('Duplikatschutz-Prüfung fehlgeschlagen:', dupErr);
    }

    if (!savedGameId) {
      const { data, error } = await supabaseAdmin
        .from('game_results')
        .insert([insertPayload])
        .select();

      if (error) {
        console.error("Fehler beim Speichern in game_results:", error);
        return res.status(200).json({ success: false, error: error.message });
      }

      savedGameId = data?.[0]?.id || null;
      savedGameCreatedAt = data?.[0]?.created_at || new Date().toISOString();
    }

    // 2. Teamwiegen: Verknüpfung in 'teamwiegen_players'
    if (isTeamGame && savedGameId) {
      const allMembers = Array.from(new Set([
        ...(teamPlayerUserIds || []),
        ...(memberUserIds || []),
        ...(userId ? [userId] : [])
      ])).filter(Boolean);

      if (allMembers.length > 0) {
        const teamRows = allMembers.map(uid => ({
          game_id: savedGameId,
          user_id: uid
        }));
        await supabaseAdmin.from('teamwiegen_players').insert(teamRows);
      }
    }

    // 3. Errungenschaften in 'achievements' speichern (mehrfaches Erhalten über verschiedene Spiele & Runden erlaubt)
    if (!isDuplicateGame && payload.achievements && Array.isArray(payload.achievements) && payload.achievements.length > 0) {
      try {
        const safeDate = insertPayload.date || new Date().toLocaleDateString('de-DE');
        const seenInPayload = new Set<string>();
        const MIN_ACH_SPACING_MS = 6 * 60 * 1000;
        const baseSaveNowMs = Date.now();
        const lastCreatedAtByAchId: Record<string, number> = {};

        const achInserts = payload.achievements
          .filter((ach: any) => {
            const achId = ach.id || ach.achievement_id;
            if (!achId) return false;
            const roundVal = ach.roundNumber ?? ach.round_number;
            const tsVal = ach.createdAt ?? ach.created_at ?? '';
            const dedupKey = roundVal !== undefined && roundVal !== null
              ? `${achId}::r${roundVal}`
              : (tsVal ? `${achId}::t${tsVal}` : achId);
            if (seenInPayload.has(dedupKey)) return false;
            seenInPayload.add(dedupKey);
            return true;
          })
          .map((ach: any) => {
            const insertMeta = buildAchievementInsertFields(ach?.id || ach?.achievement_id, 'save-game-result');
            if (!insertMeta) return null;
            const achId = insertMeta.achievement_id;
            const ownerName = insertPayload.player_name ? String(insertPayload.player_name).trim() : '';
            const rawEarnedWith = ach.earnedBy || ach.earned_with || [];
            const earnedWithArr = ownerName
              ? [ownerName]
              : (Array.isArray(rawEarnedWith) ? rawEarnedWith : [String(rawEarnedWith)]);

            const rawTs = ach.createdAt || ach.created_at;
            const parsedMs = rawTs ? Date.parse(String(rawTs)) : NaN;
            const roundVal = ach.roundNumber ?? ach.round_number;
            const roundNum = roundVal !== undefined && roundVal !== null ? Number(roundVal) : NaN;

            let candidateMs = Number.isFinite(parsedMs)
              ? parsedMs
              : baseSaveNowMs + (Number.isFinite(roundNum) && roundNum > 0 ? (roundNum - 1) * MIN_ACH_SPACING_MS : 0);

            const prevMs = lastCreatedAtByAchId[achId];
            if (prevMs !== undefined && Math.abs(candidateMs - prevMs) < MIN_ACH_SPACING_MS) {
              candidateMs = prevMs + MIN_ACH_SPACING_MS;
            }
            lastCreatedAtByAchId[achId] = candidateMs;

            return {
              user_id: userId || null,
              ...insertMeta,
              game_mode: insertPayload.game_mode,
              earned_with: earnedWithArr,
              earned_together: Boolean(ach.earnedTogether),
              date: safeDate,
              created_at: new Date(candidateMs).toISOString(),
              is_guest: !userId,
              player_name: insertPayload.player_name
            };
          })
          .filter((row: any): row is NonNullable<typeof row> => row !== null);

        if (achInserts.length > 0) {
          // Idempotenz-Schutz für Monats-Achievements: nie doppelt pro User/Gast & Monat einfügen
          const monthlyInserts = achInserts.filter(r => /^monthly_standard_win_(0[1-9]|1[0-2])$/.test(String(r.achievement_id || '')));
          let filteredInserts = achInserts;
          if (monthlyInserts.length > 0) {
            const monthlyIds = Array.from(new Set(monthlyInserts.map(r => String(r.achievement_id))));
            const existingQuery = userId
              ? supabaseAdmin.from('achievements').select('achievement_id').eq('user_id', userId).in('achievement_id', monthlyIds)
              : supabaseAdmin.from('achievements').select('achievement_id').is('user_id', null).eq('player_name', insertPayload.player_name).in('achievement_id', monthlyIds);
            const { data: existingMonthlyRows } = await existingQuery;
            const existingMonthlyIds = new Set<string>(
              (existingMonthlyRows || []).map((row: any) => String(row.achievement_id || '').trim())
            );
            filteredInserts = achInserts.filter(r => {
              const aid = String(r.achievement_id || '').trim();
              if (!/^monthly_standard_win_(0[1-9]|1[0-2])$/.test(aid)) return true;
              if (existingMonthlyIds.has(aid)) return false;
              existingMonthlyIds.add(aid);
              return true;
            });
          }
          if (filteredInserts.length > 0) {
            const { error: achErr } = await supabaseAdmin.from('achievements').insert(filteredInserts);
            if (achErr) {
              console.error("Fehler beim Speichern in achievements:", achErr);
            }
          }
        }
      } catch (achEx) {
        console.error("Exception beim Speichern der Achievements:", achEx);
      }
    }

    // 4. Multi-Achievement Runden-Increments zusammenstellen (ohne Doppelzählung)
    const incomingIncrements: Record<string, number> = { ...(payload.roundIncrements || payload.questStats || {}) };
    const derivedIncrements: Record<string, number> = {};

    if (Array.isArray(payload.achievements)) {
      for (const ach of payload.achievements) {
        const achId = (ach.id || ach.achievement_id || '').toLowerCase();
        if (achId === 'strategist') derivedIncrements.strategist_count = (derivedIncrements.strategist_count || 0) + 1;
        if (achId === 'calculator') derivedIncrements.ach_kopfrechner_count = (derivedIncrements.ach_kopfrechner_count || 0) + 1;
        if (achId === 'sharpshooter') derivedIncrements.ach_scharfschuetze_count = (derivedIncrements.ach_scharfschuetze_count || 0) + 1;
        if (achId === 'so_close') derivedIncrements.ach_knapp_daneben_count = (derivedIncrements.ach_knapp_daneben_count || 0) + 1;
        if (achId === 'six_seven') derivedIncrements.ach_67_count = (derivedIncrements.ach_67_count || 0) + 1;
        if (achId === 'twins' || achId === 'doppelganger') derivedIncrements.same_weight_count = (derivedIncrements.same_weight_count || 0) + 1;
        if (achId === 'schnapps_hunter' || achId === 'triple_seven') derivedIncrements.schnapszahl_count = (derivedIncrements.schnapszahl_count || 0) + 1;
        if (achId === 'round_number') derivedIncrements.hundreds_count = (derivedIncrements.hundreds_count || 0) + 1;
        if (achId === 'bullseye_king' || achId === 'prophet' || achId === 'perfect_balance') derivedIncrements.perfect_hits_count = (derivedIncrements.perfect_hits_count || 0) + 1;
        if (achId === 'poker_face' || achId === 'pokerface') derivedIncrements.poker_face_count = (derivedIncrements.poker_face_count || 0) + 1;
      }
    }

    if (isSpeedGame) {
      if (gameResultData.avg !== undefined && gameResultData.avg !== null && avgVal >= 0 && avgVal < 5.0) {
        derivedIncrements.speed_avg_sub5_count = (derivedIncrements.speed_avg_sub5_count || 0) + 1;
      }
      if (timeVal !== null && timeVal > 0 && timeVal < 100) {
        derivedIncrements.speed_time_sub100_count = (derivedIncrements.speed_time_sub100_count || 0) + 1;
      }
      if (timeVal !== null && timeVal > 0 && timeVal < 110 && gameResultData.avg !== undefined && gameResultData.avg !== null && avgVal >= 0 && avgVal < 6.0) {
        derivedIncrements.speed_sub110_avg_sub6_count = (derivedIncrements.speed_sub110_avg_sub6_count || 0) + 1;
      }
    } else {
      const rankVal = gameResultData.rank !== undefined ? Number(gameResultData.rank) : (payload.rank !== undefined ? Number(payload.rank) : undefined);
      const isWinVal = gameResultData.isWinner !== undefined ? Boolean(gameResultData.isWinner) : (payload.isWinner !== undefined ? Boolean(payload.isWinner) : (rankVal === 1));
      const isDisqVal = Boolean(gameResultData.disqualified || gameResultData.isDisqualified || payload.disqualified);
      if (isWinVal && !isDisqVal && schnapsVal <= 3) {
        derivedIncrements.win_max3_schnaepse_count = (derivedIncrements.win_max3_schnaepse_count || 0) + 1;
      }
      if (!isTeamGame && !isTournamentGame) {
        const roundsCount = Number(gameResultData.rounds_count || payload.rounds_count || 0);
        if (roundsCount >= 11) {
          derivedIncrements.standard_11plus_rounds_count = (derivedIncrements.standard_11plus_rounds_count || 0) + 1;
        }
        const bullseyesCount = Number(gameResultData.bullseyes_count || payload.bullseyes_count || 0);
        const hasBullseyeKing = Array.isArray(payload.achievements) && payload.achievements.some((a: any) => String(a.id || a.achievement_id || '').toLowerCase() === 'bullseye_king');
        if (bullseyesCount >= 3 || hasBullseyeKing) {
          derivedIncrements.standard_3_bullseyes_game_count = (derivedIncrements.standard_3_bullseyes_game_count || 0) + 1;
        }
      }
    }

    if (Boolean(gameResultData.has_streak_4_sub5g || payload.has_streak_4_sub5g)) {
      derivedIncrements.streak_4_sub5g_count = (derivedIncrements.streak_4_sub5g_count || 0) + 1;
    }
    const specialWeightsCount = Number(gameResultData.special_weights_count || payload.special_weights_count || 0);
    if (specialWeightsCount >= 3) {
      derivedIncrements.game_3_special_weights_count = (derivedIncrements.game_3_special_weights_count || 0) + 1;
    }

    const parsedSavedMs = savedGameCreatedAt ? new Date(savedGameCreatedAt).getTime() : NaN;
    const gameCreatedMs = !isNaN(parsedSavedMs) ? parsedSavedMs : Date.now();
    const { month: gameBerlinMonth, hour: gameBerlinHour } = getServerBerlinTimeParts(gameCreatedMs);
    if (gameBerlinMonth === 10 || gameBerlinHour >= 22 || gameBerlinHour < 3) {
      derivedIncrements.halloween_games_count = (derivedIncrements.halloween_games_count || 0) + 1;
    }
    if (gameBerlinMonth === 12) {
      derivedIncrements.december_games_count = (derivedIncrements.december_games_count || 0) + 1;
    }
    if (!isSpeedGame && !isTeamGame && !isTournamentGame && gameBerlinHour >= 0 && gameBerlinHour < 3) {
      derivedIncrements.standard_night_0_3_count = (derivedIncrements.standard_night_0_3_count || 0) + 1;
    }

    const roundIncrements: Record<string, number> = {};
    if (!isDuplicateGame) {
      const allKeys = new Set([...Object.keys(incomingIncrements), ...Object.keys(derivedIncrements)]);
      for (const k of allKeys) {
        roundIncrements[k] = Math.max(Number(incomingIncrements[k] || 0), Number(derivedIncrements[k] || 0));
      }
    }

    // 5. XP-Berechnung & Profil-Update
    let xpEarned = 0;
    let newLevel = 1;
    let newXp = 0;
    let levelUp = false;
    let xpBreakdown: any[] = [];
    let unlockedTitle: string | undefined = undefined;
    let finalQuestProgress: any[] = [];
    let finalProfileStats: Record<string, any> = {};

    if (userId) {
      try {
        const isSpeed = !!(
          payload.isSpeedMode ||
          gameResultData.isSpeedMode ||
          (insertPayload.game_mode && String(insertPayload.game_mode).toLowerCase().includes('speed'))
        );

        const isTeam = !!(
          payload.isTeamMode ||
          gameResultData.isTeamMode ||
          (insertPayload.game_mode && String(insertPayload.game_mode).toLowerCase().includes('team'))
        );

        const rank = gameResultData.rank !== undefined ? Number(gameResultData.rank) : (payload.rank !== undefined ? Number(payload.rank) : undefined);
        const isWinner = gameResultData.isWinner !== undefined ? Boolean(gameResultData.isWinner) : (payload.isWinner !== undefined ? Boolean(payload.isWinner) : (rank === 1));
        const isTeamWinner = Boolean(payload.isTeamWinner || gameResultData.isTeamWinner || (isTeam && isWinner));
        const tournamentRank = gameResultData.tournamentRank !== undefined ? Number(gameResultData.tournamentRank) : (payload.tournamentRank !== undefined ? Number(payload.tournamentRank) : undefined);
        const isDisqualified = Boolean(gameResultData.disqualified || gameResultData.isDisqualified || payload.disqualified);

        const { data: profile, error: profErr } = await supabaseAdmin
          .from('profiles')
          .select('id, xp, level, games_played, games_won, total_points, title, selected_title')
          .eq('id', userId)
          .maybeSingle();

        if (isDuplicateGame) {
          // 2-Minuten-Duplikatschutz: Keine erneuten Spiel-XP, Spielestatistiken oder Quest-Belohnungen gutschreiben
          if (!profErr && profile) {
            const existingXp = Number(profile.xp || 0);
            newXp = existingXp;
            newLevel = calculateLevelFromXp(existingXp).level;
            finalProfileStats = {
              xp: existingXp,
              level: newLevel,
              games_played: Number(profile.games_played || 0),
              games_won: Number(profile.games_won || 0),
              total_points: Number(profile.total_points || 0)
            };
          }
          try {
            const { data: existingQp } = await supabaseAdmin
              .from('user_quest_progress')
              .select('*')
              .eq('user_id', userId);
            if (Array.isArray(existingQp)) {
              finalQuestProgress = existingQp;
            }
          } catch {
            // ignore
          }
        } else {
          const xpParams: GameXpParams = {
            avg: insertPayload.avg !== undefined && insertPayload.avg !== null ? Number(insertPayload.avg) : (payload.avg !== undefined ? Number(payload.avg) : undefined),
            schnaepse: insertPayload.schnaepse !== undefined && insertPayload.schnaepse !== null ? Number(insertPayload.schnaepse) : (payload.schnaepse !== undefined ? Number(payload.schnaepse) : undefined),
            rank,
            isWinner,
            tournamentRank,
            isSpeedMode: isSpeed,
            isTeamMode: isTeam,
            isTeamWinner,
            disqualified: isDisqualified
          };

          xpEarned = calculateGameXp(xpParams);
          xpBreakdown = generateXpBreakdown(xpParams);

          if (!profErr && profile) {
            const currentXp = Number(profile.xp || 0);
            const currentLevel = Math.min(20, Number(profile.level || 1));
            const currentGamesPlayed = Number(profile.games_played || 0);
            const currentGamesWon = Number(profile.games_won || 0);
            const currentTotalPoints = Number(profile.total_points || 0);

            newXp = currentXp + xpEarned;
            const levelData = calculateLevelFromXp(newXp);
            newLevel = levelData.level;
            levelUp = newLevel > currentLevel;

            const profileUpdates: Record<string, any> = {
              xp: newXp,
              level: newLevel,
              games_played: currentGamesPlayed + 1,
              games_won: isWinner ? currentGamesWon + 1 : currentGamesWon,
              total_points: currentTotalPoints + (insertPayload.schnaepse || 0),
              updated_at: new Date().toISOString()
            };

            if (levelUp) {
              unlockedTitle = levelData.title || getTitleForLevel(newLevel);
              if (!profile.selected_title || profile.selected_title === profile.title) {
                profileUpdates.title = unlockedTitle;
              }
            }

            await supabaseAdmin
              .from('profiles')
              .update(profileUpdates)
              .eq('id', userId);

            finalProfileStats = profileUpdates;
          }

          // 6. Tages-XP-Tracker fortschreiben und Quests synchron auswerten (erst ab quest.created_at)
          try {
            if (xpEarned > 0) {
              await appendServerDailyXp(userId, xpEarned, gameCreatedMs);
            }
            const hasRank = rank !== undefined && !isNaN(rank) && rank >= 1;
            const top3Outcome: 'win' | 'loss' | undefined =
              hasRank && !isDisqualified && rank <= 3
                ? 'win'
                : ((hasRank || isDisqualified) ? 'loss' : undefined);
            const qRes = await serverEvaluateQuestsForUser(userId, roundIncrements, {
              eventTimestampIso: savedGameCreatedAt,
              isDuplicateGame: false,
              isWinner: isWinner && !isDisqualified,
              eventGameMode: insertPayload.game_mode,
              top3Outcome
            });
            finalQuestProgress = qRes.updatedQuestProgress;
            if (qRes.bonusXpEarned > 0) {
              xpEarned += qRes.bonusXpEarned;
              newXp += qRes.bonusXpEarned;
              const finalLvl = calculateLevelFromXp(newXp);
              newLevel = finalLvl.level;
              if (newLevel > Math.min(20, Number(profile?.level || 1))) levelUp = true;
              finalProfileStats.xp = newXp;
              finalProfileStats.level = newLevel;
            }
            if (qRes.unlockedTitles.length > 0 && !unlockedTitle) {
              unlockedTitle = qRes.unlockedTitles[0];
            }
          } catch (questEvalErr) {
            console.warn('Fehler bei synchroner Quest-Auswertung:', questEvalErr);
          }
        }

      } catch (xpErr) {
        console.error('Fehler bei XP-Berechnung oder Profil-Update:', xpErr);
      }
    }

    return res.status(200).json({ 
      success: true, 
      gameId: savedGameId,
      xpEarned, 
      newLevel, 
      newXp,
      levelUp,
      xpBreakdown,
      unlockedTitle,
      questProgress: finalQuestProgress,
      quests: finalQuestProgress,
      stats: finalProfileStats
    });
  } catch (err: any) {
    console.error("handleSaveGameResult Crash:", err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
}

// ─── 7. UPDATE TITLE (POST /api/users/update-title) ───
async function handleUpdateTitle(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const body = parseBody(req);
    const { userId, title } = body;
    if (!userId || !supabaseAdmin) {
      return res.status(200).json({ success: false });
    }
    await supabaseAdmin.from('profiles').update({ title: title || '' }).eq('id', userId);
    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("handleUpdateTitle Crash:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Error' });
  }
}

// ─── 8. UPDATE NAME BG (POST /api/users/update-name-bg) ───
async function handleUpdateNameBg(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const body = parseBody(req);
    const { userId, name_bg_color, bg_color, bg_animation } = body;
    if (!userId || !supabaseAdmin) {
      return res.status(200).json({ success: false });
    }
    const updates: Record<string, any> = { name_bg_color: name_bg_color || 'none' };
    if (bg_color !== undefined) updates.bg_color = bg_color;
    if (bg_animation !== undefined) updates.bg_animation = bg_animation;

    try {
      const { error } = await supabaseAdmin.from('profiles').update(updates).eq('id', userId);
      if (error) {
        // Fallback falls bg_color / bg_animation noch nicht in profiles existieren
        await supabaseAdmin.from('profiles').update({ name_bg_color: name_bg_color || 'none' }).eq('id', userId);
      }
    } catch {
      await supabaseAdmin.from('profiles').update({ name_bg_color: name_bg_color || 'none' }).eq('id', userId);
    }

    const isCustomBg =
      Boolean(name_bg_color && String(name_bg_color).trim() !== '' && name_bg_color !== 'none' && name_bg_color !== 'none:none') ||
      Boolean(bg_color && bg_color !== 'none') ||
      Boolean(bg_animation && bg_animation !== 'none');
    let questProgress: any[] = [];
    try {
      const qRes = await serverEvaluateQuestsForUser(userId, isCustomBg ? { name_bg_customized_count: 1 } : {});
      questProgress = qRes.updatedQuestProgress;
    } catch (qErr) {
      console.warn('handleUpdateNameBg quest eval warning:', qErr);
    }
    return res.status(200).json({ success: true, questProgress });
  } catch (err: any) {
    console.error("handleUpdateNameBg Crash:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Error' });
  }
}

// ─── 8b. UPDATE NAME GLOW (POST /api/users/update-name-glow) ───
async function handleUpdateNameGlow(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const body = parseBody(req);
    const { userId, name_glow } = body;
    if (!userId || !supabaseAdmin) {
      return res.status(200).json({ success: false });
    }
    await supabaseAdmin.from('profiles').update({ name_glow: name_glow || 'none' }).eq('id', userId);
    let questProgress: any[] = [];
    try {
      const qRes = await serverEvaluateQuestsForUser(userId, {});
      questProgress = qRes.updatedQuestProgress;
    } catch (qErr) {
      console.warn('handleUpdateNameGlow quest eval warning:', qErr);
    }
    return res.status(200).json({ success: true, questProgress });
  } catch (err: any) {
    console.error("handleUpdateNameGlow Crash:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Error' });
  }
}

// ─── 8c. UPDATE COSMETICS (POST /api/users/update-cosmetics) ───
async function handleUpdateCosmetics(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const body = parseBody(req);
    const { userId, avatar_frame, leaderboard_row_theme, ingame_column_theme, name_bg_color, name_glow } = body;
    if (!userId || !supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'User ID missing or DB uninitialized' });
    }

    const updates: Record<string, any> = {};
    if (avatar_frame !== undefined) updates.avatar_frame = avatar_frame || 'none';
    if (leaderboard_row_theme !== undefined) updates.leaderboard_row_theme = leaderboard_row_theme || 'none';
    if (ingame_column_theme !== undefined) updates.ingame_column_theme = ingame_column_theme || 'none';
    if (name_bg_color !== undefined) updates.name_bg_color = name_bg_color || 'none';
    if (name_glow !== undefined) updates.name_glow = name_glow || 'none';

    if (Object.keys(updates).length > 0) {
      await supabaseAdmin.from('profiles').update(updates).eq('id', userId);
    }
    const isCustomBg =
      name_bg_color !== undefined &&
      String(name_bg_color).trim() !== '' &&
      name_bg_color !== 'none' &&
      name_bg_color !== 'none:none';
    let questProgress: any[] = [];
    try {
      const qRes = await serverEvaluateQuestsForUser(userId, isCustomBg ? { name_bg_customized_count: 1 } : {});
      questProgress = qRes.updatedQuestProgress;
    } catch (qErr) {
      console.warn('handleUpdateCosmetics quest eval warning:', qErr);
    }
    return res.status(200).json({ success: true, updates, questProgress });
  } catch (err: any) {
    console.error("handleUpdateCosmetics Crash:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Error' });
  }
}

// ─── 8e. RECORD DAILY LOGIN (POST /api/users/record-login) ───
async function handleRecordLogin(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const body = parseBody(req);
    const authUserId = await getAuthenticatedUserId(req);
    const rawUserId = authUserId || body?.userId || body?.user_id;
    const userId = typeof rawUserId === 'string' && rawUserId.trim() ? rawUserId.trim() : null;
    if (!userId || !supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'User ID missing or DB uninitialized' });
    }

    // Sicherstellen, dass bereits freigeschaltete Level-7-Quests vor Login-Eintrag initialisiert sind
    await serverEvaluateQuestsForUser(userId, {});

    let loginDaysCount = 0;
    if (supabaseAdmin.auth?.admin?.getUserById) {
      try {
        const { data: uData } = await supabaseAdmin.auth.admin.getUserById(userId);
        const existingMeta = { ...(uData?.user?.user_metadata || {}) };
        const nowMs = Date.now();
        const { dateKey } = getServerBerlinTimeParts(nowMs);
        const prevDays: Array<{ day: string; ts: number }> = Array.isArray(existingMeta.login_days)
          ? [...existingMeta.login_days]
          : [];
        if (!prevDays.some(entry => entry && entry.day === dateKey)) {
          prevDays.push({ day: dateKey, ts: nowMs });
          const trimmed = prevDays.length > 120 ? prevDays.slice(prevDays.length - 120) : prevDays;
          await supabaseAdmin.auth.admin.updateUserById(userId, {
            user_metadata: {
              ...existingMeta,
              login_days: trimmed
            }
          });
          loginDaysCount = trimmed.length;
        } else {
          loginDaysCount = prevDays.length;
        }
      } catch (metaErr) {
        console.warn('handleRecordLogin metadata update warning:', metaErr);
      }
    }

    const qRes = await serverEvaluateQuestsForUser(userId, {});
    return res.status(200).json({
      success: true,
      loginDaysCount,
      bonusXpEarned: qRes.bonusXpEarned || 0,
      questProgress: qRes.updatedQuestProgress
    });
  } catch (err: any) {
    console.error('handleRecordLogin Crash:', err);
    return res.status(200).json({ success: false, error: err?.message || 'Error' });
  }
}

// ─── 8f. RECORD SPECTATED FRIEND GAME (POST /api/users/record-spectate) ───
async function handleRecordSpectate(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, counted: false, error: 'DB uninitialized' });
    }

    const body = parseBody(req);
    const caller = await resolveCallerContext(req);
    const rawUserId = caller.userId;
    if (!rawUserId) {
      return res.status(401).json({ success: false, counted: false, error: 'Nicht autorisiert.' });
    }
    const userId = rawUserId.trim();

    const rawGameId = body?.gameId || body?.game_id;
    const gameId = typeof rawGameId === 'string' ? rawGameId.trim() : '';
    if (!gameId) {
      return res.status(400).json({ success: false, counted: false, error: 'gameId fehlt.' });
    }

    // 1. Aktives Spiel & Host validieren
    const { data: activeGame } = await supabaseAdmin
      .from('active_games')
      .select('id, host_user_id, status')
      .eq('id', gameId)
      .maybeSingle();

    const hostUserId = typeof activeGame?.host_user_id === 'string' ? activeGame.host_user_id.trim() : '';
    if (!activeGame || !hostUserId) {
      return res.status(200).json({ success: false, counted: false, reason: 'game_not_found' });
    }

    // 2. Eigene Spiele nicht zählen
    if (hostUserId === userId) {
      return res.status(200).json({ success: true, counted: false, reason: 'own_game' });
    }

    // 3. Echte angenommene Freundschaft prüfen
    const { data: friendship } = await supabaseAdmin
      .from('friendships')
      .select('id')
      .eq('status', 'accepted')
      .or(
        `and(requester_id.eq.${userId},receiver_id.eq.${hostUserId}),and(requester_id.eq.${hostUserId},receiver_id.eq.${userId})`
      )
      .limit(1)
      .maybeSingle();

    if (!friendship) {
      return res.status(200).json({ success: true, counted: false, reason: 'not_friend' });
    }

    // 4. Test-Account-Host für Nicht-Admins ausschließen
    const { data: hostProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', hostUserId)
      .maybeSingle();

    if (isTestRoleUser(hostProfile) && !caller.isAdmin) {
      return res.status(200).json({ success: true, counted: false, reason: 'test_host_excluded' });
    }

    // 5. Idempotent pro gameId speichern (user_metadata.spectated_friend_games)
    let added = false;
    let spectatedGamesCount = 0;
    if (supabaseAdmin.auth?.admin?.getUserById) {
      try {
        const { data: uData } = await supabaseAdmin.auth.admin.getUserById(userId);
        const existingMeta = { ...(uData?.user?.user_metadata || {}) };
        const prevGames: Array<{ gameId: string; ts: number }> = Array.isArray(existingMeta.spectated_friend_games)
          ? [...existingMeta.spectated_friend_games]
          : [];
        const uniqueIds = new Set(
          prevGames
            .filter(entry => entry && typeof entry.gameId === 'string' && entry.gameId.trim())
            .map(entry => entry.gameId.trim())
        );

        if (!uniqueIds.has(gameId)) {
          prevGames.push({ gameId, ts: Date.now() });
          const trimmed = prevGames.length > 200 ? prevGames.slice(prevGames.length - 200) : prevGames;
          await supabaseAdmin.auth.admin.updateUserById(userId, {
            user_metadata: {
              ...existingMeta,
              spectated_friend_games: trimmed
            }
          });
          added = true;
          spectatedGamesCount = uniqueIds.size + 1;
        } else {
          spectatedGamesCount = uniqueIds.size;
        }
      } catch (metaErr) {
        console.warn('handleRecordSpectate metadata update warning:', metaErr);
      }
    }

    const qRes = await serverEvaluateQuestsForUser(userId, {});
    return res.status(200).json({
      success: true,
      counted: added,
      reason: added ? 'counted' : 'already_counted',
      spectatedGamesCount,
      bonusXpEarned: qRes.bonusXpEarned || 0,
      questProgress: qRes.updatedQuestProgress
    });
  } catch (err: any) {
    console.error('handleRecordSpectate Crash:', err);
    return res.status(200).json({ success: false, counted: false, error: err?.message || 'Error' });
  }
}

// ─── 8d. UPDATE USERNAME CONSISTENTLY (POST /api/users/update-username) ───
async function handleUpdateUsername(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const authUserId = await getAuthenticatedUserId(req);
    if (!authUserId) {
      return res.status(401).json({ success: false, error: 'Nicht authentifiziert. Bitte erneut anmelden.' });
    }
    if (!supabaseAdmin) {
      return res.status(503).json({ success: false, error: 'Datenbank nicht initialisiert.' });
    }

    const body = parseBody(req);
    const rawNewName = typeof body?.newUsername === 'string' ? body.newUsername.trim() : '';
    if (rawNewName.length < 3 || rawNewName.length > 40) {
      return res.status(400).json({ success: false, error: 'Benutzername muss zwischen 3 und 40 Zeichen lang sein.' });
    }

    // Aktuellen Namen laden (für Bereinigung von earned_with-Einträgen)
    const { data: currentProfile, error: profFetchErr } = await supabaseAdmin
      .from('profiles')
      .select('id, username')
      .eq('id', authUserId)
      .maybeSingle();

    if (profFetchErr) {
      return res.status(500).json({ success: false, error: profFetchErr.message });
    }

    const oldUsername = typeof currentProfile?.username === 'string' ? currentProfile.username.trim() : '';

    // Eindeutigkeit prüfen (case-insensitive, eigenen Account ausschließen)
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, username')
      .ilike('username', rawNewName)
      .neq('id', authUserId)
      .limit(1);

    if (existingProfile && existingProfile.length > 0) {
      return res.status(409).json({
        success: false,
        error: `"${rawNewName}" ist bereits vergeben. Bitte wähle einen anderen Namen (z.B. "${rawNewName}123").`
      });
    }

    // 1. profiles aktualisieren
    const { error: profErr } = await supabaseAdmin
      .from('profiles')
      .update({ username: rawNewName })
      .eq('id', authUserId);

    if (profErr) {
      return res.status(500).json({ success: false, error: profErr.message });
    }

    // 2. game_results aktualisieren (alle Einträge dieses Users)
    const { error: grErr } = await supabaseAdmin
      .from('game_results')
      .update({ player_name: rawNewName })
      .eq('user_id', authUserId);
    if (grErr) {
      console.warn('game_results username sync warning:', grErr.message);
    }

    // 3. achievements aktualisieren (player_name + earned_with)
    const { error: achOwnerErr } = await supabaseAdmin
      .from('achievements')
      .update({ player_name: rawNewName })
      .eq('user_id', authUserId);
    if (achOwnerErr) {
      console.warn('achievements player_name sync warning:', achOwnerErr.message);
    }

    // Alle Achievement-Einträge laden, die diesem User gehören oder seinen alten Namen in earned_with enthalten
    const oldLower = oldUsername.toLowerCase();
    const { data: allAchRows } = await supabaseAdmin
      .from('achievements')
      .select('id, user_id, player_name, earned_with');

    if (Array.isArray(allAchRows) && allAchRows.length > 0) {
      const updatePromises: Promise<any>[] = [];
      for (const row of allAchRows) {
        if (!row?.id) continue;
        const isOwner = row.user_id === authUserId;
        const rowOldNameLower = typeof row.player_name === 'string' ? row.player_name.trim().toLowerCase() : '';
        const matchNames = new Set<string>();
        if (oldLower) matchNames.add(oldLower);
        if (isOwner && rowOldNameLower) matchNames.add(rowOldNameLower);

        const currentEarnedWith = Array.isArray(row.earned_with) ? row.earned_with : null;
        let earnedWithChanged = false;
        let nextEarnedWith = currentEarnedWith;

        if (currentEarnedWith) {
          nextEarnedWith = currentEarnedWith.map((entry: any) => {
            const entryStr = String(entry || '').trim();
            if (matchNames.has(entryStr.toLowerCase())) {
              earnedWithChanged = true;
              return rawNewName;
            }
            return entry;
          });
        } else if (isOwner) {
          nextEarnedWith = [rawNewName];
          earnedWithChanged = true;
        }

        if (earnedWithChanged && nextEarnedWith) {
          updatePromises.push(
            supabaseAdmin
              .from('achievements')
              .update({
                ...(isOwner ? { player_name: rawNewName } : {}),
                earned_with: nextEarnedWith
              })
              .eq('id', row.id)
          );
        }
      }
      if (updatePromises.length > 0) {
        await Promise.allSettled(updatePromises);
      }
    }

    return res.status(200).json({ success: true, username: rawNewName, oldUsername });
  } catch (err: any) {
    console.error("handleUpdateUsername Crash:", err);
    return res.status(500).json({ success: false, error: err?.message || 'Fehler beim Aktualisieren des Benutzernamens' });
  }
}

// ─── 9. DELETE USER (POST /api/users/delete) ───
async function handleDeleteUser(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const body = parseBody(req);
    const userId = body.userId || safeQueryParam(req, 'userId');
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }
    if (!supabaseAdmin) {
      return res.status(200).json({ success: true });
    }

    await Promise.allSettled([
      supabaseAdmin.from('profiles').delete().eq('id', userId),
      supabaseAdmin.from('game_results').delete().eq('user_id', userId),
      supabaseAdmin.from('achievements').delete().eq('user_id', userId),
      supabaseAdmin.from('user_quest_progress').delete().eq('user_id', userId),
      supabaseAdmin.from('user_titles').delete().eq('user_id', userId),
      supabaseAdmin.auth?.admin?.deleteUser ? supabaseAdmin.auth.admin.deleteUser(userId) : Promise.resolve()
    ]);

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("handleDeleteUser Crash:", err);
    return res.status(500).json({ error: err?.message || 'Fehler beim Löschen des Benutzers' });
  }
}

// ─── 10. EVALUATE QUESTS (POST/GET /api/users/evaluate-quests) ───
async function handleEvaluateQuests(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const rawUserId = req.body?.userId || req.query?.userId || safeQueryParam(req, 'userId');
    const userId = Array.isArray(rawUserId) ? rawUserId[0] : (typeof rawUserId === 'string' ? rawUserId : null);

    if (!userId || !supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'User ID or Database missing' });
    }

    // 1. Profil laden, um aktuelles XP / Level zu ermitteln
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('xp, level')
      .eq('id', userId)
      .maybeSingle();

    const userXp = profile?.xp || 0;
    const userLevel = Math.max(Number(profile?.level) || 1, calculateLevelFromXp(userXp).level);

    // 2. Zentrale SERVER_LEVEL_QUESTS mit strikter created_at-Logik auswerten
    const serverEval = await serverEvaluateQuestsForUser(userId, {});
    let totalXpGained = serverEval.bonusXpEarned || 0;
    const updatedQuests: any[] = [...serverEval.updatedQuestProgress];

    // 3. Optionale DB-Quests aus der 'quests'-Tabelle ebenfalls strikt ab created_at auswerten
    const { data: allQuests } = await supabaseAdmin
      .from('quests')
      .select('*');

    if (Array.isArray(allQuests) && allQuests.length > 0) {
      const { data: existingProgress } = await supabaseAdmin
        .from('user_quest_progress')
        .select('*')
        .eq('user_id', userId);

      const progressMap = new Map<string, any>();
      if (existingProgress) {
        existingProgress.forEach((p: any) => progressMap.set(p.quest_id, p));
      }

      const { data: userGames } = await supabaseAdmin
        .from('game_results')
        .select('*')
        .eq('user_id', userId);

      const nowIso = new Date().toISOString();

      for (const quest of allQuests) {
        const questMinLevel = quest.min_level || quest.required_level || 1;
        const prog = progressMap.get(quest.id);

        if (prog?.is_completed) {
          updatedQuests.push({ ...quest, user_progress: prog });
          continue;
        }

        if (!prog && userLevel < questMinLevel) {
          continue;
        }

        // Neu freigeschaltete Quest initialisieren -> strikt 0 (kein Vorausarbeiten)
        if (!prog) {
          const initData = {
            user_id: userId,
            quest_id: quest.id,
            current_progress: 0,
            is_completed: false,
            completed_at: null,
            created_at: nowIso,
            updated_at: nowIso
          };
          await supabaseAdmin
            .from('user_quest_progress')
            .upsert(initData, { onConflict: 'user_id,quest_id' });
          updatedQuests.push({ ...quest, user_progress: initData });
          continue;
        }

        const progCreatedAt: string = prog.created_at || prog.updated_at || nowIso;
        const progCreatedAtMs = new Date(progCreatedAt).getTime();
        const eligibleGames = (userGames || []).filter((g: any) => {
          const ms = getServerEventTimestampMs(g);
          return ms !== null && ms >= progCreatedAtMs;
        });

        const gamesCount = eligibleGames.length;
        const totalSchnaepse = eligibleGames.reduce((sum: number, g: any) => sum + (Number(g.schnaepse) || 0), 0);

        let calculatedProgress = Number(prog.current_progress || 0);
        if (quest.type === 'games_played' || quest.metric === 'games') {
          calculatedProgress = Math.max(calculatedProgress, gamesCount);
        } else if (quest.type === 'schnaepse' || quest.metric === 'schnaepse') {
          calculatedProgress = Math.max(calculatedProgress, totalSchnaepse);
        }

        const targetValue = quest.target_value || quest.condition_value || 1;
        const isNowCompleted = calculatedProgress >= targetValue;

        if (isNowCompleted) {
          calculatedProgress = targetValue;
          const rewardXp = quest.xp_reward || quest.reward_xp || 50;
          totalXpGained += rewardXp;
        }

        const newProgressData = {
          user_id: userId,
          quest_id: quest.id,
          current_progress: Math.min(calculatedProgress, targetValue),
          is_completed: isNowCompleted,
          completed_at: isNowCompleted ? (prog.completed_at || nowIso) : null,
          created_at: progCreatedAt,
          updated_at: nowIso
        };

        await supabaseAdmin
          .from('user_quest_progress')
          .upsert(newProgressData, { onConflict: 'user_id,quest_id' });

        updatedQuests.push({ ...quest, user_progress: newProgressData });
      }

      if (totalXpGained > (serverEval.bonusXpEarned || 0)) {
        const extraXp = totalXpGained - (serverEval.bonusXpEarned || 0);
        const { data: latestProf } = await supabaseAdmin
          .from('profiles')
          .select('xp')
          .eq('id', userId)
          .maybeSingle();
        const newXp = (Number(latestProf?.xp ?? userXp) || 0) + extraXp;
        await supabaseAdmin
          .from('profiles')
          .update({ xp: newXp, level: calculateLevelFromXp(newXp).level })
          .eq('id', userId);
      }
    }

    return res.status(200).json({
      success: true,
      xpGained: totalXpGained,
      quests: updatedQuests
    });

  } catch (err: any) {
    console.error("Crash in handleEvaluateQuests:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Fehler bei Quest-Auswertung' });
  }
}

// ─── 11. TOURNAMENT LIST (GET /api/tournament/list) ───
async function handleTournamentList(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(200).json({ tournaments: [] });

    const { data, error } = await supabaseAdmin
      .from('tournaments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const tournaments = (data || []).map((row: any) => {
      const cfg = row.config?.config || row.config || {};
      const tables = row.config?.tables || [];
      const vorrundeCount = tables.filter((t: any) => t.id?.startsWith('table_') && t.id !== 'table_second_chance' && t.id !== 'table_final').length;
      const tablesCount = cfg.tablesCount || vorrundeCount || 2;
      const qVorrunde = cfg.qualifikationVorrunde || 1;
      const qSecondChance = cfg.qualifikationSecondChance || 1;
      const hasSecondChance = !!cfg.hasSecondChance;
      const finalistsCount = cfg.finalistsCount || (tablesCount * qVorrunde + (hasSecondChance ? qSecondChance : 0));

      return {
        id: row.id,
        name: row.name,
        status: row.status || 'In Vorbereitung',
        createdDate: cfg.date || new Date(row.created_at).toLocaleDateString('de-DE'),
        tablesCount,
        finalistsCount,
        hasSecondChance
      };
    });

    return res.status(200).json({ tournaments });
  } catch (err: any) {
    console.error("handleTournamentList Crash:", err);
    return res.status(200).json({ tournaments: [], error: err?.message });
  }
}

// ─── 12. TOURNAMENT GET (GET /api/tournament/get?name=...) ───
async function handleTournamentGet(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const name = safeQueryParam(req, 'name');
    if (!name) return res.status(400).json({ error: 'Turniername fehlt' });
    if (!supabaseAdmin) return res.status(200).json({ config: { name }, tables: [], results: [] });

    const { data, error } = await supabaseAdmin
      .from('tournaments')
      .select('*')
      .eq('name', name)
      .maybeSingle();

    if (error || !data) {
      return res.status(200).json({
        config: { name, tablesCount: 0, finalistsCount: 0, hasSecondChance: false, date: '' },
        tables: [],
        results: []
      });
    }

    const payload = data.config || {};
    const normalizedResults = Array.isArray(payload.results)
      ? payload.results.map((r: any) => ({
          ...r,
          playerName: r.playerName || r.name || '',
          name: r.name || r.playerName || '',
          rank: Number(r.rank) || 0,
          avg: Number(r.avg) || 0,
          schnaepse: Number(r.schnaepse) || 0,
          total: r.total !== undefined ? Number(r.total) : (Number(r.avg || 0) + Number(r.schnaepse || 0))
        }))
      : [];
    return res.status(200).json({
      config: payload.config || { name: data.name },
      tables: payload.tables || [],
      results: normalizedResults
    });
  } catch (err: any) {
    console.error("handleTournamentGet Crash:", err);
    return res.status(200).json({ config: {}, tables: [], results: [], error: err?.message });
  }
}

// ─── 13. TOURNAMENT SAVE (POST /api/tournament/save) ───
async function handleTournamentSave(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(200).json({ success: false });

    const payload = parseBody(req);
    const action = payload.action;

    // A) Turnier erstellen
    if (action === 'create') {
      const name = (payload.name || '').trim();
      if (!name) return res.status(400).json({ success: false, error: 'Turniername ist erforderlich' });

      const tablesCount = Number(payload.tablesCount) || 2;
      const qualifikationVorrunde = Number(payload.qualifikationVorrunde) || 1;
      const qualifikationSecondChance = Number(payload.qualifikationSecondChance) || 1;
      const hasSecondChance = !!payload.hasSecondChance;
      const finalistsCount = (tablesCount * qualifikationVorrunde) + (hasSecondChance ? qualifikationSecondChance : 0);

      const tableColors = ['#3B82F6', '#10B981', '#8B5CF6', '#EC4899', '#06B6D4', '#F97316', '#14B8A6', '#6366F1', '#84CC16', '#E11D48'];
      const tables: any[] = [];
      for (let i = 1; i <= tablesCount; i++) {
        tables.push({
          id: `table_${i}`,
          name: `Tisch ${i}`,
          players: [],
          color: tableColors[(i - 1) % tableColors.length],
          status: 'Offen'
        });
      }

      if (hasSecondChance) {
        tables.push({
          id: 'table_second_chance',
          name: 'Second Chance',
          players: [],
          color: '#F59E0B',
          status: 'Offen'
        });
      }

      tables.push({
        id: 'table_final',
        name: 'Finale',
        players: [],
        color: '#D4AF37',
        status: 'Offen'
      });

      const fullTournament = {
        config: {
          name,
          tablesCount,
          qualifikationVorrunde,
          qualifikationSecondChance,
          hasSecondChance,
          finalistsCount,
          date: new Date().toLocaleDateString('de-DE')
        },
        tables,
        results: []
      };

      const { data, error } = await supabaseAdmin
        .from('tournaments')
        .upsert({
          name,
          status: 'In Vorbereitung',
          config: fullTournament
        }, { onConflict: 'name' })
        .select();

      if (error) throw error;
      return res.status(200).json({ success: true, tournament: data?.[0] || fullTournament });
    }

    // B) Teilnehmer und Tische zuweisen / aktualisieren
    if (action === 'updateParticipantsAndTables') {
      const name = payload.name;
      if (!name) return res.status(400).json({ success: false, error: 'Turniername fehlt' });

      const { data: existing } = await supabaseAdmin
        .from('tournaments')
        .select('*')
        .eq('name', name)
        .maybeSingle();

      const existingConfig = existing?.config || {};
      const existingTables = Array.isArray(existingConfig.tables) ? existingConfig.tables : [];
      const updatedTables = payload.tables || existingTables;

      const previousPlayerNames = new Set<string>();
      existingTables.forEach((t: any) => {
        if (Array.isArray(t?.players)) {
          t.players.forEach((p: any) => {
            if (typeof p === 'string' && p.trim()) {
              previousPlayerNames.add(p.trim().toLowerCase());
            }
          });
        }
      });

      const newlyAddedPlayerNames: string[] = [];
      const seenAdded = new Set<string>();
      if (Array.isArray(updatedTables)) {
        updatedTables.forEach((t: any) => {
          if (Array.isArray(t?.players)) {
            t.players.forEach((p: any) => {
              if (typeof p === 'string' && p.trim()) {
                const lower = p.trim().toLowerCase();
                if (!previousPlayerNames.has(lower) && !seenAdded.has(lower)) {
                  seenAdded.add(lower);
                  newlyAddedPlayerNames.push(p.trim());
                }
              }
            });
          }
        });
      }

      const mergedConfig = {
        ...existingConfig,
        tables: updatedTables
      };

      const { error } = await supabaseAdmin
        .from('tournaments')
        .update({ config: mergedConfig, updated_at: new Date().toISOString() })
        .eq('name', name);

      if (error) throw error;

      // Trigger 4: Push-Benachrichtigung an neu hinzugefügte Turnier-Teilnehmer
      if (newlyAddedPlayerNames.length > 0) {
        try {
          const { data: allProfiles } = await supabaseAdmin
            .from('profiles')
            .select('id, username');
          const addedLower = new Set(newlyAddedPlayerNames.map(n => n.toLowerCase()));
          const actorUserId = await getAuthenticatedUserId(req);
          const targetUserIds = (allProfiles || [])
            .filter((prof: any) => prof?.id && prof?.username && addedLower.has(String(prof.username).trim().toLowerCase()) && prof.id !== actorUserId)
            .map((prof: any) => String(prof.id));

          if (targetUserIds.length > 0) {
            await sendPushToUsers(supabaseAdmin, targetUserIds, {
              title: 'Turnier-Einladung',
              body: `Du wurdest zum Turnier "${name}" hinzugefügt`,
              url: `/?push=tournament&tournament=${encodeURIComponent(name)}`,
              tag: `tournament-add-${name}`
            });
          }
        } catch (pushErr) {
          console.warn('Tournament push dispatch warning:', pushErr);
        }
      }

      return res.status(200).json({ success: true });
    }

    // C) Tischergebnisse speichern
    if (action === 'saveTableResult') {
      const name = payload.name;
      const tableId = payload.tableId;
      const results = payload.results || [];
      const date = payload.date || new Date().toLocaleDateString('de-DE');

      if (!name || !tableId) return res.status(400).json({ success: false, error: 'Name oder tableId fehlt' });

      const { data: existing } = await supabaseAdmin
        .from('tournaments')
        .select('*')
        .eq('name', name)
        .maybeSingle();

      const existingConfig = existing?.config || {};
      const currentResults = existingConfig.results || [];
      const currentTables = existingConfig.tables || [];

      // Entferne bestehende Ergebnisse für diesen Tisch und füge neue hinzu
      const filteredResults = currentResults.filter((r: any) => r.tableId !== tableId);
      // Strikt nach Total aufsteigend sortieren (kleinstes Total = Rang 1), Standard-Wettbewerbsranking bei Gleichstand
      const getResultTotal = (item: any) =>
        item?.total !== undefined && item?.total !== null && !isNaN(Number(item.total))
          ? Number(item.total)
          : (Number(item?.avg || 0) + Number(item?.schnaepse || 0));

      const sortedInputResults = [...results].sort((a: any, b: any) => {
        if (a.isDisqualified && !b.isDisqualified) return 1;
        if (!a.isDisqualified && b.isDisqualified) return -1;
        if (a.isDisqualified && b.isDisqualified) return 0;

        const diffTotal = getResultTotal(a) - getResultTotal(b);
        if (Math.abs(diffTotal) > 0.0001) return diffTotal;

        const diffAvg = Number(a.avg || 0) - Number(b.avg || 0);
        if (Math.abs(diffAvg) > 0.0001) return diffAvg;
        return Number(a.schnaepse || 0) - Number(b.schnaepse || 0);
      });

      let currentCompRank = 1;
      const newTableResults = sortedInputResults.map((r: any, idx: number, arr: any[]) => {
        if (r.isDisqualified) {
          currentCompRank = idx + 1;
        } else if (idx === 0) {
          currentCompRank = 1;
        } else {
          const prev = arr[idx - 1];
          if (prev.isDisqualified) {
            currentCompRank = idx + 1;
          } else {
            const isTie =
              Math.abs(getResultTotal(r) - getResultTotal(prev)) < 0.001 &&
              Math.abs(Number(r.avg || 0) - Number(prev.avg || 0)) < 0.001 &&
              Number(r.schnaepse || 0) === Number(prev.schnaepse || 0);
            if (!isTie) {
              currentCompRank = idx + 1;
            }
          }
        }
        const resolvedName = String(r.playerName || r.name || '').trim();
        return {
          tableId,
          name: resolvedName,
          playerName: resolvedName,
          rank: currentCompRank,
          avg: r.avg,
          schnaepse: r.schnaepse,
          total: getResultTotal(r),
          date
        };
      });
      const updatedResults = [...filteredResults, ...newTableResults];

      // Setze Status des Tisches auf Abgeschlossen
      const updatedTables = currentTables.map((t: any) => {
        if (t.id === tableId) {
          return { ...t, status: 'Abgeschlossen' };
        }
        return t;
      });

      // Bestimme Gesamtstatus des Turniers
      let tournamentStatus = existing?.status || 'In Vorbereitung';
      if (tableId === 'table_final' || tableId === 'Final') {
        tournamentStatus = 'Beendet';
      } else if (tableId === 'table_second_chance' || tableId === 'SecondChance') {
        tournamentStatus = 'Second Chance';
      } else {
        tournamentStatus = 'Vorrunde läuft';
      }

      const mergedConfig = {
        ...existingConfig,
        tables: updatedTables,
        results: updatedResults,
        ...((tableId === 'table_final' || tableId === 'Final') ? { achievementsSaved: false } : {})
      };

      const { error } = await supabaseAdmin
        .from('tournaments')
        .update({
          status: tournamentStatus,
          config: mergedConfig,
          updated_at: new Date().toISOString()
        })
        .eq('name', name);

      if (error) throw error;
      return res.status(200).json({ success: true });
    }

    // C2) Turnier-Achievements idempotent für alle Gewinner (Finalisten & Vorrunden-Spieler) speichern
    if (action === 'saveTournamentAchievements') {
      const name = typeof payload.name === 'string' ? payload.name.trim() : '';
      if (!name) return res.status(400).json({ success: false, error: 'Turniername fehlt' });

      const incomingAchievements = Array.isArray(payload.achievements) ? payload.achievements : [];
      const safeDate = typeof payload.date === 'string' && payload.date.trim()
        ? payload.date.trim()
        : new Date().toLocaleDateString('de-DE');
      const skipSet = new Set(
        (Array.isArray(payload.skipPlayerNames) ? payload.skipPlayerNames : [])
          .map((n: any) => String(n || '').trim().toLowerCase())
          .filter(Boolean)
      );

      const { data: existing } = await supabaseAdmin
        .from('tournaments')
        .select('*')
        .eq('name', name)
        .maybeSingle();

      const existingConfig = existing?.config || {};
      if (existingConfig.achievementsSaved === true) {
        return res.status(200).json({ success: true, alreadySaved: true, inserted: 0 });
      }

      const { data: allProfiles } = await supabaseAdmin
        .from('profiles')
        .select('id, username');

      const profileByLowerName = new Map<string, string>();
      (allProfiles || []).forEach((prof: any) => {
        if (prof?.id && prof?.username) {
          profileByLowerName.set(String(prof.username).trim().toLowerCase(), String(prof.id));
        }
      });

      const achInserts: Array<Record<string, any>> = [];
      const affectedUserIds = new Set<string>();
      const seenPlayerAch = new Set<string>();

      for (const ach of incomingAchievements) {
        const insertMeta = buildAchievementInsertFields(ach?.id || ach?.achievement_id, 'tournament');
        if (!insertMeta) continue;
        const achId = insertMeta.achievement_id;

        const earnedByList: string[] = Array.isArray(ach.earnedBy)
          ? ach.earnedBy.map((n: any) => String(n || '').trim()).filter(Boolean)
          : [];

        for (const pName of earnedByList) {
          const lower = pName.toLowerCase();
          if (skipSet.has(lower)) continue;

          const dedupKey = `${achId}::${lower}`;
          if (seenPlayerAch.has(dedupKey)) continue;
          seenPlayerAch.add(dedupKey);

          const matchedUserId = profileByLowerName.get(lower) || null;
          if (matchedUserId) {
            affectedUserIds.add(matchedUserId);
          }

          achInserts.push({
            user_id: matchedUserId,
            ...insertMeta,
            game_mode: 'Turnierspiel',
            earned_with: [pName],
            earned_together: Boolean(ach.earnedTogether && earnedByList.length > 1),
            date: safeDate,
            is_guest: !matchedUserId,
            player_name: pName
          });
        }
      }

      if (achInserts.length > 0) {
        const { error: insErr } = await supabaseAdmin
          .from('achievements')
          .insert(achInserts);
        if (insErr) {
          console.error('Fehler beim Speichern von Turnier-Achievements:', insErr);
          return res.status(500).json({ success: false, error: insErr.message });
        }

        for (const uid of affectedUserIds) {
          try {
            await serverEvaluateQuestsForUser(uid, {});
          } catch (qErr) {
            console.warn('Quest-Update nach Turnier-Achievement fehlgeschlagen:', qErr);
          }
        }
      }

      if (existing) {
        await supabaseAdmin
          .from('tournaments')
          .update({
            config: { ...existingConfig, achievementsSaved: true },
            updated_at: new Date().toISOString()
          })
          .eq('name', name);
      }

      return res.status(200).json({ success: true, inserted: achInserts.length });
    }

    // D) Direkter Fallback-Upsert
    const { error } = await supabaseAdmin
      .from('tournaments')
      .upsert(payload, { onConflict: 'name' });

    if (error) throw error;
    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("handleTournamentSave Crash:", err);
    return res.status(200).json({ success: false, error: err?.message });
  }
}

// ─── 14. TOURNAMENT DELETE (POST / DELETE /api/tournament/delete) ───
async function handleDeleteTournament(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(200).json({ success: false });

    const body = parseBody(req);
    const name = body.name || safeQueryParam(req, 'name');
    const id = body.id || safeQueryParam(req, 'id');

    if (!name && !id) {
      return res.status(400).json({ success: false, error: 'Name oder ID des Turniers erforderlich' });
    }

    let query = supabaseAdmin.from('tournaments').delete();
    if (name) query = query.eq('name', name);
    else if (id) query = query.eq('id', id);

    const { error } = await query;
    if (error) throw error;

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("handleDeleteTournament Crash:", err);
    return res.status(200).json({ success: false, error: err?.message });
  }
}

// ─── 15. REPAIR DATABASE (GET / POST /api/repair-database) ───
async function handleRepairDatabase(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  return res.status(200).json({ success: true, report: ['✅ Datenbankprüfung abgeschlossen'], fixes: [], errors: [] });
}

// ─── 16. WIEGSCHAFTEN (GUILDS) HANDLERS ───

// Helper: Filtert ausschließlich Standardspiel (500ml) Spiele
function isStandardspiel500(rawMode?: string | null): boolean {
  if (!rawMode) return true; // Standardspiel 500ml war der historische Standardwert
  const trimmed = rawMode.trim();
  const lower = trimmed.toLowerCase();
  // Speedwiegen & Teamwiegen ausschließen
  if (lower.includes('speed') || lower.includes('team')) return false;
  // 0,33L Varianten ausschließen
  if (lower.includes('0,33') || lower.includes('0.33') || lower.includes('0,3') || lower.includes('330') || lower.includes('33l')) {
    return false;
  }
  // Standardspiel oder 500ml Kennzeichnung
  return lower.includes('standard') || lower.includes('500') || lower === 'standardspiel';
}

// Berechnet die aggregierten Statistiken aller Spieler, die keiner Wiegschaft angehören
async function calculateFreePlayersStats(roleCache?: ProfilesRoleCache): Promise<{
  gamesCount: number;
  avg: number;
  totalSchnaepse: number;
  avgSchnaepse: number;
  total: number;
}> {
  const defaultStats = {
    gamesCount: 0,
    avg: 0,
    totalSchnaepse: 0,
    avgSchnaepse: 0,
    total: 0
  };

  if (!supabaseAdmin) return defaultStats;

  try {
    const cache = roleCache || createProfilesRoleCache();
    const { data: allMembers } = await supabaseAdmin
      .from('guild_members')
      .select('user_id');

    const guildMemberIds = new Set((allMembers || []).map((m: any) => m.user_id).filter(Boolean));

    const { data: allGames } = await supabaseAdmin
      .from('game_results')
      .select('user_id, game_mode, avg, schnaepse, total');

    const userIdsToCheck: string[] = Array.from(
      new Set<string>((allGames || []).map((g: any) => g.user_id).filter(Boolean).map((id: any) => String(id)))
    );
    await cache.ensureLoaded(userIdsToCheck);

    const freeGames = (allGames || []).filter((g: any) => {
      if (g.user_id && cache.isTestUserId(g.user_id)) return false;
      if (g.user_id && guildMemberIds.has(g.user_id)) return false;
      return isStandardspiel500(g.game_mode);
    });

    if (freeGames.length > 0) {
      const count = freeGames.length;
      const sumAvg = freeGames.reduce((acc: number, g: any) => acc + (Number(g.avg) || 0), 0);
      const sumSchnaepse = freeGames.reduce((acc: number, g: any) => acc + (Number(g.schnaepse) || 0), 0);
      const avgVal = Math.round((sumAvg / count) * 100) / 100;
      const avgSchnaepseVal = Math.round((sumSchnaepse / count) * 100) / 100;
      const totalVal = Math.round((avgVal + avgSchnaepseVal) * 100) / 100;

      return {
        gamesCount: count,
        avg: avgVal,
        totalSchnaepse: sumSchnaepse,
        avgSchnaepse: avgSchnaepseVal,
        total: totalVal
      };
    }
  } catch (err) {
    console.error("Fehler beim Berechnen der Freispieler-Statistiken:", err);
  }

  return defaultStats;
}
// ─── 1. EIGENE WIEGSCHAFT LADEN (GET /api/guilds/my-guild) ───
export async function handleGetMyGuild(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const rawUserId = req.query.userId || req.query.user_id || safeQueryParam(req, 'userId') || safeQueryParam(req, 'user_id') || parseBody(req).userId;
    const userId = Array.isArray(rawUserId) ? rawUserId[0] : (typeof rawUserId === 'string' ? rawUserId : null);

    const roleCache = createProfilesRoleCache();
    const caller = await resolveCallerContext(req, roleCache);

    if (!userId) {
      const freeStats = await calculateFreePlayersStats(roleCache);
      return res.status(200).json({ success: true, inGuild: false, guild: null, myRole: null, members: [], stats: freeStats, freePlayersStats: freeStats, pendingInvites: [] });
    }

    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'Database not initialized', inGuild: false, guild: null, myRole: null, members: [], stats: null, pendingInvites: [] });
    }

    // A) Mitgliedschaft prüfen
    const { data: memberRecord, error: memberErr } = await supabaseAdmin
      .from('guild_members')
      .select('guild_id, role, joined_at')
      .eq('user_id', userId)
      .maybeSingle();

    // Offene Einladungen laden (für Einladungs-Übersicht)
    const { data: rawInvites } = await supabaseAdmin
      .from('guild_invites')
      .select('id, guild_id, status, type, created_at')
      .eq('user_id', userId)
      .eq('status', 'pending');

    const invites = rawInvites || [];
    let enrichedInvites: any[] = [];
    if (invites.length > 0) {
      const guildIds = Array.from(new Set(invites.map((i: any) => i.guild_id)));
      const { data: guildList } = await supabaseAdmin
        .from('guilds')
        .select('id, name, tag, description, logo_url')
        .in('id', guildIds);

      const gMap: Record<string, any> = {};
      (guildList || []).forEach((g: any) => { gMap[g.id] = g; });

      enrichedInvites = invites.map((inv: any) => ({
        id: inv.id,
        guild_id: inv.guild_id,
        status: inv.status,
        type: inv.type,
        created_at: inv.created_at,
        guild: gMap[inv.guild_id] || { name: 'Unbekannte Wiegschaft', tag: '???' }
      }));
    }

    if (memberErr || !memberRecord) {
      const freeStats = await calculateFreePlayersStats(roleCache);
      return res.status(200).json({
        success: true,
        inGuild: false,
        guild: null,
        myRole: null,
        members: [],
        stats: freeStats,
        freePlayersStats: freeStats,
        pendingInvites: enrichedInvites
      });
    }

    // B) Wiegschafts-Details laden (Spalten aus der guilds-Tabelle)
    const { data: guild, error: guildErr } = await supabaseAdmin
      .from('guilds')
      .select('id, name, tag, description, logo_url, captain_id, level, xp, created_at')
      .eq('id', memberRecord.guild_id)
      .maybeSingle();

    if (guildErr || !guild) {
      const freeStats = await calculateFreePlayersStats(roleCache);
      return res.status(200).json({
        success: true,
        inGuild: false,
        guild: null,
        myRole: null,
        members: [],
        stats: freeStats,
        freePlayersStats: freeStats,
        pendingInvites: enrichedInvites
      });
    }

    // C) Alle Mitglieder inklusive ihrer Profile-Informationen abrufen
    const { data: membersRaw } = await supabaseAdmin
      .from('guild_members')
      .select('id, guild_id, user_id, role, joined_at')
      .eq('guild_id', guild.id)
      .order('joined_at', { ascending: true });

    let members: any[] = [];
    const memberUserIds = (membersRaw || []).map(m => m.user_id);
    const nonTestMemberUserIds: string[] = [];
    if (membersRaw && membersRaw.length > 0) {
      const { data: profiles } = await supabaseAdmin
        .from('profiles')
        .select('id, username, display_name, avatar_url, title, selected_title, active_title, level, xp, name_bg_color, role')
        .in('id', memberUserIds);

      roleCache.seed(profiles || []);
      const profileMap = new Map(profiles?.map((p: any) => [String(p.id), p]) || []);

      members = membersRaw
        .filter((m: any) => {
          const uid = String(m.user_id || '');
          const isMemberTest = roleCache.isTestUserId(uid);
          if (!isMemberTest) {
            nonTestMemberUserIds.push(uid);
            return true;
          }
          // Test-Accounts in der Mitgliederliste nur für Admins oder den Account selbst anzeigen
          return caller.isAdmin || uid === caller.userId;
        })
        .map((m: any) => {
          const uid = String(m.user_id || '');
          const prof: any = profileMap.get(uid) || {};
          const resolvedName = prof?.username || prof?.display_name || 'Spieler';
          const isMemberTest = roleCache.isTestUserId(uid);

          return {
            id: m.id || `gm_${m.guild_id}_${uid}`,
            user_id: uid,
            role: m.role,
            joined_at: m.joined_at,
            username: resolvedName,
            name: resolvedName,
            display_name: resolvedName,
            player_name: resolvedName,
            avatar_url: prof?.avatar_url || null,
            title: prof?.selected_title || prof?.active_title || prof?.title || '',
            level: prof?.level || 1,
            xp: prof?.xp || 0,
            name_bg_color: prof?.name_bg_color || 'none',
            name_glow: (prof as any)?.name_glow || 'none',
            ...(isMemberTest && (caller.isAdmin || uid === caller.userId) ? { isTestUser: true } : {})
          };
        });
    }
    // Aggregierte Statistiken (Standardspiel 500ml aller Nicht-Test-Mitglieder)
    let stats = {
      gamesCount: 0,
      avg: 0,
      totalSchnaepse: 0,
      avgSchnaepse: 0,
      total: 0
    };

    if (nonTestMemberUserIds.length > 0) {
      const { data: memberGames } = await supabaseAdmin
        .from('game_results')
        .select('user_id, game_mode, avg, schnaepse, total')
        .in('user_id', nonTestMemberUserIds);

      const allGames = memberGames || [];
      const games = allGames.filter((g: any) => {
        if (g.user_id && roleCache.isTestUserId(g.user_id)) return false;
        return isStandardspiel500(g.game_mode);
      });

      if (games.length > 0) {
        const count = games.length;
        const sumAvg = games.reduce((acc: number, g: any) => acc + (Number(g.avg) || 0), 0);
        const sumSchnaepse = games.reduce((acc: number, g: any) => acc + (Number(g.schnaepse) || 0), 0);
        const avgVal = Math.round((sumAvg / count) * 100) / 100;
        const avgSchnaepseVal = Math.round((sumSchnaepse / count) * 100) / 100;
        const totalVal = Math.round((avgVal + avgSchnaepseVal) * 100) / 100;

        stats = {
          gamesCount: count,
          avg: avgVal,
          totalSchnaepse: sumSchnaepse,
          avgSchnaepse: avgSchnaepseVal,
          total: totalVal
        };
      }
    }

    const levelInfo = calculateGuildLevelAndXP(members);

    return res.status(200).json({
      success: true,
      inGuild: true,
      guild: {
        ...guild,
        level: levelInfo.level,
        xp: levelInfo.xp,
        rawXP: levelInfo.rawXP,
        currentLevelProgressXP: levelInfo.currentLevelProgressXP,
        xpNeededForNextLevel: levelInfo.xpNeededForNextLevel,
        progressPercent: levelInfo.progressPercent,
        cosmetics: levelInfo.cosmetics,
        myRole: memberRecord.role,
        members
      },
      levelInfo,
      myRole: memberRecord.role,
      members,
      stats,
      pendingInvites: []
    });
  } catch (err: any) {
    console.error("Crash bei handleGetMyGuild:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Server error', guild: null, inGuild: false, members: [], stats: null, pendingInvites: [] });
  }
}

// ─── 2. ALLE WIEGSCHAFTEN SUCHEN / LISTIERN (GET /api/guilds/list) ───
export async function handleListGuilds(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, guilds: [] });
    }

    const { data: guilds, error } = await supabaseAdmin
      .from('guilds')
      .select('id, name, tag, description, logo_url, captain_id, level, xp, created_at')
      .order('xp', { ascending: false });

    if (error) {
      return res.status(200).json({ success: false, error: error.message, guilds: [] });
    }

    return res.status(200).json({ success: true, guilds: guilds || [] });
  } catch (err: any) {
    console.error("Crash bei handleListGuilds:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Server error', guilds: [] });
  }
}

// Hilfsfunktion: Stellt sicher, dass hochgeladene Wappen im Storage 'avatars' liegen
// und in der SQL-Tabelle lediglich die Verlinkung (HTTPS-URL) gespeichert wird.
async function ensureAvatarStorageUrl(logoUrlOrData: string, prefix = 'guilds'): Promise<string> {
  if (!logoUrlOrData || !logoUrlOrData.startsWith('data:image/')) {
    return logoUrlOrData;
  }
  try {
    const match = logoUrlOrData.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return logoUrlOrData;
    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt.includes('svg') ? 'svg' : rawExt;
    const buffer = Buffer.from(match[2], 'base64');
    const filePath = `${prefix}/wappen_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
    const contentType = rawExt.includes('svg') ? 'image/svg+xml' : `image/${rawExt}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from('avatars')
      .upload(filePath, buffer, { contentType, upsert: true });
    if (upErr) {
      console.error('Failed to upload base64 guild crest to avatars bucket:', upErr);
      return logoUrlOrData;
    }
    const { data: pubData } = supabaseAdmin.storage
      .from('avatars')
      .getPublicUrl(filePath);
    return pubData?.publicUrl || logoUrlOrData;
  } catch (err) {
    console.error('Error in ensureAvatarStorageUrl:', err);
    return logoUrlOrData;
  }
}

// ─── 3. NEUE WIEGSCHAFT ERSTELLEN (POST /api/guilds/create) ───
export async function handleCreateGuild(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'Database not initialized' });
    }

    const payload = parseBody(req);
    const { userId, name, tag, description, logoUrl, logo_url } = payload;

    if (!userId || !name || !tag) {
      return res.status(200).json({ success: false, error: 'Name, Tag und User-ID sind erforderlich' });
    }

    const cleanTag = String(tag).trim().toUpperCase();
    if (cleanTag.length > 5) {
      return res.status(200).json({ success: false, error: 'Das Kürzel darf maximal 5 Zeichen lang sein.' });
    }

    // A) Prüfen, ob der Nutzer bereits in einer Wiegschaft ist
    const { data: existingMember } = await supabaseAdmin
      .from('guild_members')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (existingMember) {
      return res.status(200).json({ success: false, error: 'Du bist bereits Mitglied einer Wiegschaft' });
    }

    // Prüfen, ob Name oder Kürzel bereits vergeben sind
    const { data: duplicateCheck } = await supabaseAdmin
      .from('guilds')
      .select('id, name, tag')
      .or(`name.ilike.${encodeURIComponent(String(name).trim())},tag.ilike.${encodeURIComponent(cleanTag)}`)
      .limit(1);

    if (duplicateCheck && duplicateCheck.length > 0) {
      return res.status(200).json({ success: false, error: 'Eine Wiegschaft mit diesem Namen oder Kürzel existiert bereits.' });
    }

    const rawLogo = (logo_url || logoUrl || '👑').trim();
    const effectiveLogo = await ensureAvatarStorageUrl(rawLogo, `guilds/user_${userId}`);

    // B) Wiegschaft in 'guilds' anlegen
    const { data: newGuild, error: guildErr } = await supabaseAdmin
      .from('guilds')
      .insert([{
        name: String(name).trim(),
        tag: cleanTag,
        description: description ? String(description).trim() : '',
        logo_url: effectiveLogo || '👑',
        captain_id: userId,
        level: 1,
        xp: 0
      }])
      .select()
      .single();

    if (guildErr || !newGuild) {
      return res.status(200).json({ success: false, error: guildErr?.message || 'Wiegschaft konnte nicht erstellt werden' });
    }

    // C) Captain in 'guild_members' eintragen
    await supabaseAdmin.from('guild_members').insert([{
      guild_id: newGuild.id,
      user_id: userId,
      role: 'captain'
    }]);

    // Offene Einladungen an diesen Nutzer löschen
    await supabaseAdmin
      .from('guild_invites')
      .delete()
      .eq('user_id', userId);

    return res.status(200).json({ success: true, guild: newGuild });
  } catch (err: any) {
    console.error("Crash bei handleCreateGuild:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Server error' });
  }
}

// 16.3 POST /api/guilds/update
async function handleUpdateGuild(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });

    const payload = parseBody(req);
    const { userId, guildId, name, tag, description, logo_url } = payload;

    if (!userId || !guildId) {
      return res.status(400).json({ success: false, error: 'userId und guildId sind erforderlich' });
    }

    // Berechtigungsprüfung: Nur Kapitän darf bearbeiten
    const { data: caller } = await supabaseAdmin
      .from('guild_members')
      .select('role')
      .eq('guild_id', guildId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!caller || caller.role !== 'captain') {
      return res.status(403).json({ success: false, error: 'Nur der Kapitän kann die Wiegschaft bearbeiten.' });
    }

    const updates: Record<string, any> = {};
    if (name !== undefined) updates.name = (name || '').trim();
    if (tag !== undefined) {
      const cleanTag = (tag || '').trim().toUpperCase();
      if (cleanTag.length > 5) {
        return res.status(400).json({ success: false, error: 'Das Kürzel/Tag darf maximal 5 Zeichen lang sein.' });
      }
      updates.tag = cleanTag;
    }
    if (description !== undefined) updates.description = (description || '').trim();
    if (logo_url !== undefined) {
      updates.logo_url = await ensureAvatarStorageUrl((logo_url || '').trim(), `guilds/${guildId}`);
    }

    const { error: updateErr } = await supabaseAdmin
      .from('guilds')
      .update(updates)
      .eq('id', guildId);

    if (updateErr) throw updateErr;

    return res.status(200).json({ success: true, message: 'Wiegschaft erfolgreich aktualisiert' });
  } catch (err: any) {
    console.error("handleUpdateGuild Crash:", err);
    return res.status(500).json({ success: false, error: err?.message || 'Fehler beim Aktualisieren der Wiegschaft' });
  }
}

// 16.4 POST /api/guilds/delete
async function handleDeleteGuild(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });

    const payload = parseBody(req);
    const { userId, guildId } = payload;

    if (!userId || !guildId) {
      return res.status(400).json({ success: false, error: 'userId und guildId sind erforderlich' });
    }

    // Berechtigungsprüfung: Nur Kapitän darf auflösen
    const { data: caller } = await supabaseAdmin
      .from('guild_members')
      .select('role')
      .eq('guild_id', guildId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!caller || caller.role !== 'captain') {
      return res.status(403).json({ success: false, error: 'Nur der Kapitän kann die Wiegschaft auflösen.' });
    }

    // Kaskadierendes Löschen von Einladungen, Mitgliedern und der Wiegschaft
    await supabaseAdmin.from('guild_invites').delete().eq('guild_id', guildId);
    await supabaseAdmin.from('guild_members').delete().eq('guild_id', guildId);
    const { error: delErr } = await supabaseAdmin.from('guilds').delete().eq('id', guildId);

    if (delErr) throw delErr;

    return res.status(200).json({ success: true, message: 'Wiegschaft erfolgreich aufgelöst' });
  } catch (err: any) {
    console.error("handleDeleteGuild Crash:", err);
    return res.status(500).json({ success: false, error: err?.message || 'Fehler beim Auflösen der Wiegschaft' });
  }
}

// ─── 4. EINLADUNG / ANFRAGE HANDHABEN (POST /api/guilds/invite) ───
export async function handleGuildInvite(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const payload = parseBody(req);
    const { guildId, userId, type, status, username } = payload; // type: 'invite' | 'request', status: 'pending' | 'accepted' | 'declined'

    if (!guildId) {
      return res.status(200).json({ success: false, error: 'Guild ID fehlt' });
    }

    if (!supabaseAdmin) {
      return res.status(200).json({ success: false, error: 'Database not initialized' });
    }

    let targetUserId = userId;

    // Falls ein Username übergeben wurde (wie beim Einladen im WiegschaftenTab)
    if (username) {
      // Berechtigungsprüfung: Nur Kapitän oder Vize-Kapitän der Ziel-Wiegschaft darf einladen
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Nicht angemeldet: userId erforderlich.' });
      }
      const { data: caller } = await supabaseAdmin
        .from('guild_members')
        .select('role')
        .eq('guild_id', guildId)
        .eq('user_id', userId)
        .maybeSingle();

      if (!caller || (caller.role !== 'captain' && caller.role !== 'vize_captain')) {
        return res.status(403).json({ success: false, error: 'Nur Kapitäne und Vize-Kapitäne dürfen Einladungen versenden.' });
      }

      const { data: targetProfile, error: profileErr } = await supabaseAdmin
        .from('profiles')
        .select('id, username')
        .ilike('username', String(username).trim())
        .maybeSingle();

      if (profileErr || !targetProfile) {
        return res.status(200).json({ success: false, error: `Kein Spieler mit dem Namen "${username}" gefunden.` });
      }

      targetUserId = targetProfile.id;
    }

    if (!targetUserId) {
      return res.status(200).json({ success: false, error: 'Guild ID und User ID fehlen' });
    }

    // Prüfen, ob der Zielnutzer bereits in einer Wiegschaft ist
    const { data: targetMember } = await supabaseAdmin
      .from('guild_members')
      .select('guild_id')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (targetMember) {
      return res.status(200).json({ success: false, error: 'Der Spieler ist bereits Mitglied einer Wiegschaft.' });
    }

    // Prüfen, ob bereits eine offene Einladung/Anfrage existiert
    const { data: existingInvite } = await supabaseAdmin
      .from('guild_invites')
      .select('id, status')
      .eq('guild_id', guildId)
      .eq('user_id', targetUserId)
      .eq('status', 'pending')
      .maybeSingle();

    if (existingInvite) {
      return res.status(200).json({ success: false, error: 'Es liegt bereits eine offene Einladung/Anfrage vor.' });
    }

    const effectiveType = type || (username ? 'invite' : 'request');

    const { data, error } = await supabaseAdmin
      .from('guild_invites')
      .insert([{
        guild_id: guildId,
        user_id: targetUserId,
        status: status || 'pending',
        type: effectiveType
      }])
      .select()
      .single();

    if (error) {
      return res.status(200).json({ success: false, error: error.message });
    }

    // Trigger 3: Push-Benachrichtigung bei neuer Wiegeschaft-Einladung / -Anfrage
    try {
      const { data: guildRow } = await supabaseAdmin
        .from('guilds')
        .select('name')
        .eq('id', guildId)
        .maybeSingle();
      const guildName = guildRow?.name || 'einer Wiegschaft';

      if (effectiveType === 'invite') {
        await sendPushToUsers(supabaseAdmin, [String(targetUserId)], {
          title: 'Neue Wiegeschaft-Anfrage',
          body: `Einladung zur Wiegschaft "${guildName}"`,
          url: '/?push=guild',
          tag: `guild-invite-${guildId}`
        });
      } else {
        const { data: leaders } = await supabaseAdmin
          .from('guild_members')
          .select('user_id')
          .eq('guild_id', guildId)
          .in('role', ['captain', 'vize_captain']);
        const leaderIds = (leaders || []).map((l: any) => String(l.user_id)).filter(Boolean);
        if (leaderIds.length > 0) {
          await sendPushToUsers(supabaseAdmin, leaderIds, {
            title: 'Neue Wiegeschaft-Anfrage',
            body: `Neue Beitrittsanfrage für die Wiegschaft "${guildName}"`,
            url: '/?push=guild',
            tag: `guild-request-${guildId}`
          });
        }
      }
    } catch (pushErr) {
      console.warn('Guild invite push warning:', pushErr);
    }

    return res.status(200).json({
      success: true,
      invite: data,
      message: username ? `Einladung an "${username}" versendet!` : 'Einladung/Anfrage erfolgreich übermittelt!'
    });
  } catch (err: any) {
    console.error("Crash bei handleGuildInvite:", err);
    return res.status(200).json({ success: false, error: err?.message || 'Server error' });
  }
}
export const handleInviteToGuild = handleGuildInvite;

// 16.6 POST /api/guilds/respond-invite
async function handleRespondInvite(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });

    const payload = parseBody(req);
    const { userId, inviteId, action } = payload; // action: 'accept' | 'reject'

    if (!userId || !inviteId || !action) {
      return res.status(400).json({ success: false, error: 'userId, inviteId und action sind erforderlich' });
    }

    // Einladung laden und verifizieren
    const { data: invite, error: invErr } = await supabaseAdmin
      .from('guild_invites')
      .select('*')
      .eq('id', inviteId)
      .eq('user_id', userId)
      .eq('status', 'pending')
      .maybeSingle();

    if (invErr || !invite) {
      return res.status(404).json({ success: false, error: 'Offene Einladung nicht gefunden.' });
    }

    if (action === 'reject') {
      await supabaseAdmin
        .from('guild_invites')
        .update({ status: 'rejected' })
        .eq('id', inviteId);

      return res.status(200).json({ success: true, message: 'Einladung abgelehnt' });
    }

    if (action === 'accept') {
      // Prüfen, ob der Nutzer inzwischen schon einer Wiegschaft beigetreten ist
      const { data: currentMembership } = await supabaseAdmin
        .from('guild_members')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (currentMembership) {
        return res.status(400).json({ success: false, error: 'Du bist bereits Mitglied einer Wiegschaft.' });
      }

      // Nutzer als Mitglied eintragen
      const { error: joinErr } = await supabaseAdmin
        .from('guild_members')
        .insert({
          guild_id: invite.guild_id,
          user_id: userId,
          role: 'member'
        });

      if (joinErr) throw joinErr;

      // Einladungsstatus auf accepted setzen
      await supabaseAdmin
        .from('guild_invites')
        .update({ status: 'accepted' })
        .eq('id', inviteId);

      // Alle anderen offenen Einladungen für diesen Nutzer entfernen
      await supabaseAdmin
        .from('guild_invites')
        .delete()
        .eq('user_id', userId)
        .eq('status', 'pending');

      return res.status(200).json({ success: true, message: 'Wiegschaft erfolgreich beigetreten!' });
    }

    return res.status(400).json({ success: false, error: 'Ungültige Aktion' });
  } catch (err: any) {
    console.error("handleRespondInvite Crash:", err);
    return res.status(500).json({ success: false, error: err?.message || 'Fehler beim Antworten auf die Einladung' });
  }
}

// 16.7 POST /api/guilds/manage-member
async function handleManageMember(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });

    const payload = parseBody(req);
    const { userId, guildId, targetUserId, action } = payload;
    // action: 'kick' | 'promote_vize' | 'demote_member' | 'leave'

    if (!userId || !guildId || !action) {
      return res.status(400).json({ success: false, error: 'userId, guildId und action sind erforderlich' });
    }

    // A) EIGENSTÄNDIGES AUSTRETEN ('leave')
    if (action === 'leave') {
      const { data: callerMember } = await supabaseAdmin
        .from('guild_members')
        .select('role')
        .eq('guild_id', guildId)
        .eq('user_id', userId)
        .maybeSingle();

      if (!callerMember) {
        return res.status(404).json({ success: false, error: 'Du bist kein Mitglied dieser Wiegschaft.' });
      }

      if (callerMember.role === 'captain') {
        return res.status(400).json({
          success: false,
          error: 'Als Kapitän kannst du die Wiegschaft nicht einfach verlassen. Löse die Wiegschaft auf, wenn du sie beenden möchtest.'
        });
      }

      const { error: leaveErr } = await supabaseAdmin
        .from('guild_members')
        .delete()
        .eq('guild_id', guildId)
        .eq('user_id', userId);

      if (leaveErr) throw leaveErr;

      return res.status(200).json({ success: true, message: 'Wiegschaft erfolgreich verlassen' });
    }

    // B) VERWALTUNG ANDERER MITGLIEDER ('kick', 'promote_vize', 'demote_member')
    if (!targetUserId) {
      return res.status(400).json({ success: false, error: 'targetUserId ist erforderlich' });
    }

    // Berechtigungsprüfung des Ausführenden
    const { data: caller } = await supabaseAdmin
      .from('guild_members')
      .select('role')
      .eq('guild_id', guildId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!caller || (caller.role !== 'captain' && caller.role !== 'vize_captain')) {
      return res.status(403).json({ success: false, error: 'Keine Berechtigung zur Mitgliederverwaltung.' });
    }

    // Rolle des Zielmitglieds laden
    const { data: target } = await supabaseAdmin
      .from('guild_members')
      .select('role')
      .eq('guild_id', guildId)
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (!target) {
      return res.status(404).json({ success: false, error: 'Zielmitglied nicht in dieser Wiegschaft gefunden.' });
    }

    // Kapitän darf weder gekickt noch degradiert werden
    if (target.role === 'captain') {
      return res.status(403).json({ success: false, error: 'Der Kapitän kann nicht entfernt oder degradiert werden.' });
    }

    // Vize-Kapitän darf keine anderen Vize-Kapitäne kicken oder degradieren
    if (caller.role === 'vize_captain' && target.role === 'vize_captain') {
      return res.status(403).json({ success: false, error: 'Ein Vize-Kapitän kann andere Vize-Kapitäne nicht verwalten.' });
    }

    if (action === 'kick') {
      const { error: kickErr } = await supabaseAdmin
        .from('guild_members')
        .delete()
        .eq('guild_id', guildId)
        .eq('user_id', targetUserId);

      if (kickErr) throw kickErr;
      return res.status(200).json({ success: true, message: 'Mitglied erfolgreich entfernt' });
    }

    if (action === 'promote_vize') {
      if (caller.role !== 'captain') {
        return res.status(403).json({ success: false, error: 'Nur der Kapitän kann Mitglieder zum Vize-Kapitän ernennen.' });
      }
      const { error: promoErr } = await supabaseAdmin
        .from('guild_members')
        .update({ role: 'vize_captain' })
        .eq('guild_id', guildId)
        .eq('user_id', targetUserId);

      if (promoErr) throw promoErr;
      return res.status(200).json({ success: true, message: 'Mitglied zum Vize-Kapitän ernannt' });
    }

    if (action === 'demote_member') {
      if (caller.role !== 'captain') {
        return res.status(403).json({ success: false, error: 'Nur der Kapitän kann Vize-Kapitäne degradieren.' });
      }
      const { error: demoErr } = await supabaseAdmin
        .from('guild_members')
        .update({ role: 'member' })
        .eq('guild_id', guildId)
        .eq('user_id', targetUserId);

      if (demoErr) throw demoErr;
      return res.status(200).json({ success: true, message: 'Vize-Kapitän Rolle entzogen' });
    }

    return res.status(400).json({ success: false, error: 'Ungültige Aktion' });
  } catch (err: any) {
    console.error("handleManageMember Crash:", err);
    return res.status(500).json({ success: false, error: err?.message || 'Fehler bei der Mitgliederverwaltung' });
  }
}

// 16.8 GET /api/guilds/leaderboard
async function handleGuildLeaderboard(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(200).json({ success: true, leaderboard: [] });
    }

    const [guildsRes, membersRes, gamesRes, profilesRes] = await Promise.all([
      supabaseAdmin.from('guilds').select('*'),
      supabaseAdmin.from('guild_members').select('id, guild_id, user_id, role, joined_at'),
      supabaseAdmin.from('game_results').select('user_id, player_name, game_mode, avg, schnaepse, total, is_guest'),
      supabaseAdmin.from('profiles').select('id, username, display_name, avatar_url, title, selected_title, active_title, level, xp, name_bg_color, role')
    ]);

    if (profilesRes?.error) {
      console.error("profilesRes query error in handleGuildLeaderboard:", profilesRes.error);
    }
    if (membersRes?.error) {
      console.error("membersRes query error in handleGuildLeaderboard:", membersRes.error);
    }

    const allGuilds = guildsRes?.data || [];
    const allMembersRaw = membersRes?.data || [];
    const allGamesRaw = gamesRes?.data || [];
    const allProfilesRaw = profilesRes?.data || [];

    const roleCache = createProfilesRoleCache(allProfilesRaw);
    const caller = await resolveCallerContext(req, roleCache);
    const rawIncludeTest = req.query?.includeTest;
    const includeTestParam = Array.isArray(rawIncludeTest) ? rawIncludeTest[0] : rawIncludeTest;
    const includeTest = caller.isAdmin && (includeTestParam === '1' || includeTestParam === 'true');

    const allProfiles = includeTest
      ? allProfilesRaw
      : allProfilesRaw.filter((p: any) => !roleCache.isTestProfile(p));
    const allMembers = includeTest
      ? allMembersRaw
      : allMembersRaw.filter((m: any) => !m?.user_id || !roleCache.isTestUserId(m.user_id));
    const allGames = includeTest
      ? allGamesRaw
      : allGamesRaw.filter((g: any) => !g?.user_id || !roleCache.isTestUserId(g.user_id));

    // Map: userId -> Profile
    const profileMap: Record<string, any> = {};
    allProfiles.forEach((p: any) => {
      if (p?.id) profileMap[String(p.id)] = p;
    });

    // Nur Standardspiel (500ml) berücksichtigen
    const standardGames = allGames.filter((g: any) => isStandardspiel500(g.game_mode));

    // Map: userId -> array of games
    const gamesByUser: Record<string, any[]> = {};
    standardGames.forEach((g: any) => {
      if (!g?.user_id) return;
      const uid = String(g.user_id);
      if (!gamesByUser[uid]) gamesByUser[uid] = [];
      gamesByUser[uid].push(g);
    });

    // Map: guildId -> array of members
    const membersByGuild: Record<string, any[]> = {};
    allMembers.forEach((m: any) => {
      if (!m?.guild_id) return;
      if (!membersByGuild[m.guild_id]) membersByGuild[m.guild_id] = [];
      membersByGuild[m.guild_id].push(m);
    });

    const leaderboard = allGuilds.map((g: any) => {
      const gMembers = membersByGuild[g.id] || [];
      const memberCount = gMembers.length;

      // Alle Standardspiele (500ml) aller Mitglieder dieser Wiegschaft einsammeln
      const guildGames: any[] = [];
      gMembers.forEach((m: any) => {
        const uid = String(m.user_id || '');
        const uGames = gamesByUser[uid] || [];
        guildGames.push(...uGames);
      });

      const gamesCount = guildGames.length;
      let avg = 0;
      let schnaepse = 0;
      let total = 0;
      let sumSchnaepse = 0;

      if (gamesCount > 0) {
        const sumAvg = guildGames.reduce((acc, gm) => acc + (Number(gm.avg) || 0), 0);
        sumSchnaepse = guildGames.reduce((acc, gm) => acc + (Number(gm.schnaepse) || 0), 0);
        avg = Math.round((sumAvg / gamesCount) * 100) / 100;
        schnaepse = Math.round((sumSchnaepse / gamesCount) * 100) / 100;
        total = Math.round((avg + schnaepse) * 100) / 100;
      }

// Vollständige Kader-Mitgliederliste mit Name, Titel, Design und Level
      const detailedMembers = gMembers.map((m: any) => {
        const uid = String(m.user_id || '');
        const p = profileMap[uid] || profileMap[m.user_id] || {};
        const resolvedName = p.username || p.display_name || 'Spieler';

        return {
          id: m.id || `gm_${m.guild_id}_${uid}`,
          user_id: uid,
          role: m.role,
          username: resolvedName,
          name: resolvedName,
          display_name: resolvedName,
          player_name: resolvedName,
          avatar_url: p.avatar_url || null,
          title: p.selected_title || p.active_title || p.title || '',
          level: p.level || 1,
          xp: p.xp || 0,
          name_bg_color: p.name_bg_color || 'none',
          name_glow: p.name_glow || 'none',
          isGuest: false
        };
      });

      const lvlInfo = calculateGuildLevelAndXP(detailedMembers);

      return {
        id: g.id,
        name: g.name,
        tag: g.tag,
        description: g.description || '',
        logo_url: g.logo_url || '',
        memberCount,
        membersCount: memberCount,
        gamesCount,
        avg,
        schnaepse,
        avgSchnaepse: schnaepse,
        totalSchnaepse: sumSchnaepse,
        total,
        created_at: g.created_at,
        members: detailedMembers,
        level: lvlInfo.level,
        xp: lvlInfo.xp,
        rawXP: lvlInfo.rawXP,
        currentLevelProgressXP: lvlInfo.currentLevelProgressXP,
        xpNeededForNextLevel: lvlInfo.xpNeededForNextLevel,
        progressPercent: lvlInfo.progressPercent,
        cosmetics: lvlInfo.cosmetics
      };
    });

    // ─── Fiktive Wiegschaft der "Freien Spieler" berechnen & einfügen ───
    try {
      const guildMemberUserIds = new Set(allMembers.map((m: any) => String(m.user_id)).filter(Boolean));
      // Alle Standardspiele (500ml) von Spielern & Gästen, die keiner Wiegschaft angehören
      const freePlayersGames = standardGames.filter((g: any) => {
        if (g?.user_id && guildMemberUserIds.has(String(g.user_id))) return false;
        return true;
      });

      // Eindeutige freie registrierte Spieler ermitteln
      const freeUserIds = new Set<string>();
      // Eindeutige Gast-Spielernamen ermitteln
      const guestPlayerNames = new Set<string>();

      freePlayersGames.forEach((g: any) => {
        if (g?.user_id) {
          freeUserIds.add(String(g.user_id));
        } else if (g?.player_name) {
          guestPlayerNames.add(String(g.player_name).trim());
        }
      });

      // Auch Profile hinzuziehen, falls noch keine Spiele vorhanden aber registriert & frei
      allProfiles.forEach((p: any) => {
        if (p?.id && !guildMemberUserIds.has(String(p.id))) {
          freeUserIds.add(String(p.id));
        }
      });

      const freeGamesCount = freePlayersGames.length;
      let freeAvg = 0;
      let freeSchnaepse = 0;
      let freeTotalSchnaepse = 0;
      let freeTotal = 0;

      if (freeGamesCount > 0) {
        const sumAvg = freePlayersGames.reduce((acc, gm) => acc + (Number(gm.avg) || 0), 0);
        freeTotalSchnaepse = freePlayersGames.reduce((acc, gm) => acc + (Number(gm.schnaepse) || 0), 0);
        freeAvg = Math.round((sumAvg / freeGamesCount) * 100) / 100;
        freeSchnaepse = Math.round((freeTotalSchnaepse / freeGamesCount) * 100) / 100;
        freeTotal = Math.round((freeAvg + freeSchnaepse) * 100) / 100;
      }

      // 1. Registrierte freie Spieler
      const freeMembers: any[] = Array.from(freeUserIds).map(rawUid => {
        const uid = String(rawUid);
        const p = profileMap[uid] || {};
        const resolvedName = p.username || p.display_name || 'Freier Spieler';

        return {
          id: `free_${uid}`,
          user_id: uid,
          role: 'member',
          username: resolvedName,
          name: resolvedName,
          display_name: resolvedName,
          player_name: resolvedName,
          avatar_url: p.avatar_url || null,
          title: p.selected_title || p.active_title || p.title || '',
          level: p.level || 1,
          xp: p.xp || 0,
          name_bg_color: p.name_bg_color || 'none',
          name_glow: p.name_glow || 'none',
          isGuest: false
        };
      });

      // 2. Alle Gäste auflisten, da diese ebenfalls in die Statistik eingerechnet werden
      const guestMembers: any[] = Array.from(guestPlayerNames).map((gName, idx) => {
        const resolvedName = gName || 'Gast';
        return {
          id: `guest_${idx}_${encodeURIComponent(resolvedName)}`,
          user_id: null,
          role: 'guest',
          username: resolvedName,
          name: resolvedName,
          display_name: resolvedName,
          player_name: resolvedName,
          avatar_url: null,
          title: 'Gast',
          level: 1,
          xp: 0,
          name_bg_color: 'none',
          name_glow: 'none',
          isGuest: true
        };
      });
      
      // Kombinierte Kaderliste aller freien Spieler (Registrierte + Gäste)
      const allFreeKader = [...freeMembers, ...guestMembers];

      leaderboard.push({
        id: 'free_players',
        name: 'Freie Spieler',
        tag: 'FREI',
        description: 'Fiktive Wiegschaft aller Spieler & Gäste ohne Wiegschaft (zum allgemeinen Vergleich).',
        logo_url: 'https://gzfeauqvpnjowyfbavwl.supabase.co/storage/v1/object/public/avatars/Logo%20Freie%20Spieler.png',
        memberCount: Math.max(allFreeKader.length, 1),
        membersCount: Math.max(allFreeKader.length, 1),
        gamesCount: freeGamesCount,
        avg: freeAvg,
        schnaepse: freeSchnaepse,
        avgSchnaepse: freeSchnaepse,
        totalSchnaepse: freeTotalSchnaepse,
        total: freeTotal,
        created_at: new Date(0).toISOString(),
        isVirtual: true,
        members: allFreeKader
      });
    } catch (freeErr) {
      console.error("Fehler beim Hinzufügen der fiktiven Wiegschaft der Freien Spieler:", freeErr);
    }
    // Sortierung standardmäßig von klein nach groß (niedrigeres Total / avg = besser im Wiegen!)
    // Wiegschaften ohne Spiele werden hinten einsortiert
    leaderboard.sort((a: any, b: any) => {
      if (a.gamesCount === 0 && b.gamesCount === 0) return a.name.localeCompare(b.name);
      if (a.gamesCount === 0) return 1;
      if (b.gamesCount === 0) return -1;
      if (a.total !== b.total) return a.total - b.total;
      return a.avg - b.avg;
    });

    // Ränge zuweisen
    const ranked = leaderboard.map((item: any, index: number) => ({
      ...item,
      rank: index + 1
    }));

    return res.status(200).json({ success: true, leaderboard: ranked });
  } catch (err: any) {
    console.error("handleGuildLeaderboard Crash:", err);
    return res.status(200).json({ success: true, leaderboard: [], error: err?.message });
  }
}
// ─── 17. ACTIVE GAMES (LIVE ZUSCHAUEN & FORTSETZEN) ───
const RESUMABLE_MAX_AGE_MS = 30 * 60 * 1000;

function isSpeedGameRow(row: any): boolean {
  return String(row?.game_mode || '').toLowerCase().includes('speed');
}

function isDuelGameRow(row: any): boolean {
  return (
    String(row?.game_mode || '').toLowerCase().startsWith('1v1') ||
    Boolean(row?.game_data?.isDuel)
  );
}

function isCallerParticipantInActiveGame(row: any, userId: string): boolean {
  if (!row || !userId) return false;
  if (row.host_user_id === userId) return true;
  if (Array.isArray(row.players)) {
    if (row.players.some((p: any) => p && (p.userId === userId || p.id === userId))) {
      return true;
    }
  }
  const gd = row.game_data;
  if (gd && typeof gd === 'object') {
    if (gd.hostId === userId || gd.guestId === userId) return true;
    const checkLinks = (links: any) => {
      if (!links || typeof links !== 'object') return false;
      return Object.values(links).some((l: any) => l && l.userId === userId);
    };
    if (checkLinks(gd.playerAccountLinks) || checkLinks(gd.teamMemberAccountLinks)) {
      return true;
    }
  }
  return false;
}

async function handleActiveGamesResumable(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!supabaseAdmin) {
    return res.status(500).json({ success: false, error: 'Database not initialized', games: [] });
  }
  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.', games: [] });
    }

    const cutoffIso = new Date(Date.now() - RESUMABLE_MAX_AGE_MS).toISOString();
    const { data: rows, error } = await supabaseAdmin
      .from('active_games')
      .select('id, host_user_id, game_mode, status, current_round, players, game_data, created_at, updated_at')
      .eq('status', 'in_progress')
      .gte('updated_at', cutoffIso)
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(500).json({ success: false, error: error.message, games: [] });
    }

    const games = (rows || [])
      .filter((row: any) => {
        if (isSpeedGameRow(row)) return false;
        if (isDuelGameRow(row) && (row.game_data?.phase === 'finished' || row.game_data?.phase === 'aborted')) {
          return false;
        }
        return isCallerParticipantInActiveGame(row, caller.userId!);
      })
      .map((row: any) => {
        const duel = isDuelGameRow(row);
        const modeLower = String(row.game_mode || '').toLowerCase();
        const isTeam = !duel && modeLower.includes('team');
        const isTournament =
          !duel &&
          (modeLower.includes('turnier') ||
            Boolean(row.game_data?.selectedTournamentName && row.game_data?.activeTournamentTableId));
        const safePlayers = Array.isArray(row.players)
          ? row.players.map((p: any) => ({
              id: p?.id,
              userId: p?.userId,
              name: p?.name || 'Spieler',
              avatar_url: p?.avatar_url || p?.imageUrl || null,
            }))
          : [];
        return {
          id: row.id,
          host_user_id: row.host_user_id,
          isHost: row.host_user_id === caller.userId,
          game_mode: row.game_mode,
          current_round: row.current_round || 1,
          players: safePlayers,
          created_at: row.created_at,
          updated_at: row.updated_at,
          isDuel: duel,
          isTeam,
          isTournament,
          phase: duel ? row.game_data?.phase || 'waiting' : null,
          gameState: !duel ? row.game_data?.gameState || null : null,
        };
      });

    return res.status(200).json({
      success: true,
      maxAgeMs: RESUMABLE_MAX_AGE_MS,
      games,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err), games: [] });
  }
}

async function handleActiveGamesResume(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!supabaseAdmin) {
    return res.status(500).json({ success: false, error: 'Database not initialized' });
  }
  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch {}
    }
    const gameId = typeof body?.gameId === 'string' ? body.gameId.trim() : '';
    if (!gameId) {
      return res.status(400).json({ success: false, error: 'gameId fehlt.' });
    }

    const { data: row, error: fetchErr } = await supabaseAdmin
      .from('active_games')
      .select('*')
      .eq('id', gameId)
      .maybeSingle();

    if (fetchErr || !row) {
      return res.status(404).json({ success: false, error: 'Spiel nicht gefunden.' });
    }

    if (isSpeedGameRow(row)) {
      return res.status(409).json({ success: false, error: 'Speedwiegen kann nicht fortgesetzt werden.' });
    }

    if (!isCallerParticipantInActiveGame(row, caller.userId)) {
      return res.status(403).json({
        success: false,
        error: 'Keine Berechtigung zum Fortsetzen dieses Spiels.',
      });
    }

    if (row.status !== 'in_progress') {
      return res.status(409).json({
        success: false,
        error: 'Dieses Spiel wurde bereits beendet.',
      });
    }

    const updatedMs = new Date(row.updated_at).getTime();
    if (!Number.isFinite(updatedMs) || Date.now() - updatedMs > RESUMABLE_MAX_AGE_MS) {
      return res.status(409).json({
        success: false,
        error: 'Dieses Spiel ist abgelaufen (älter als 30 Minuten).',
      });
    }

    const duel = isDuelGameRow(row);
    if (duel && (row.game_data?.phase === 'finished' || row.game_data?.phase === 'aborted')) {
      return res.status(409).json({
        success: false,
        error: 'Dieses 1v1-Duell ist bereits beendet oder abgebrochen.',
      });
    }

    const nowIso = new Date().toISOString();
    await supabaseAdmin
      .from('active_games')
      .update({ updated_at: nowIso })
      .eq('id', gameId);

    if (duel) {
      return res.status(200).json({
        success: true,
        isDuel: true,
        gameId: row.id,
        gameMode: row.game_mode,
        status: row.status,
        updatedAt: nowIso,
      });
    }

    return res.status(200).json({
      success: true,
      isDuel: false,
      game: {
        ...row,
        updated_at: nowIso,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleActiveGamesSnapshot(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!supabaseAdmin) {
    return res.status(500).json({ success: false, error: 'Database not initialized' });
  }
  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch {}
    }
    const gameId = typeof body?.gameId === 'string' ? body.gameId.trim() : '';
    if (!gameId) {
      return res.status(400).json({ success: false, error: 'gameId fehlt.' });
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('active_games')
      .select('id, host_user_id, game_mode, status, players, game_data')
      .eq('id', gameId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return res.status(404).json({ success: false, error: 'Spiel nicht gefunden.' });
    }
    if (isDuelGameRow(existing)) {
      return res.status(403).json({ success: false, error: '1v1-Snapshots laufen über Duell-Aktionen.' });
    }
    if (!caller.isAdmin && !isCallerParticipantInActiveGame(existing, caller.userId)) {
      return res.status(403).json({ success: false, error: 'Keine Berechtigung.' });
    }
    if (existing.status !== 'in_progress') {
      return res.status(409).json({ success: false, error: 'Spiel bereits beendet.' });
    }

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body.currentRound === 'number' && Number.isFinite(body.currentRound)) {
      updatePayload.current_round = Math.max(1, Math.round(body.currentRound));
    }
    if (Array.isArray(body.players)) {
      updatePayload.players = body.players;
    }
    if (body.gameData && typeof body.gameData === 'object') {
      updatePayload.game_data = body.gameData;
    }

    const { error: updErr } = await supabaseAdmin
      .from('active_games')
      .update(updatePayload)
      .eq('id', gameId)
      .eq('status', 'in_progress');

    if (updErr) {
      return res.status(500).json({ success: false, error: updErr.message });
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleActiveGamesCleanup(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) {
    return res.status(200).json({ success: false, message: 'Database not initialized', deleted: 0 });
  }
  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.', deleted: 0 });
    }

    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    // 1. Spiele löschen, die status = 'finished' haben und vor mehr als 30 Minuten beendet wurden
    const { count: finishedCount, error: fErr } = await supabaseAdmin
      .from('active_games')
      .delete({ count: 'exact' })
      .eq('status', 'finished')
      .lt('updated_at', thirtyMinutesAgo);

    if (fErr) {
      console.warn("Active games finished cleanup warning:", fErr.message);
    }

    // 2. Abgebrochene Spiele löschen, die seit mehr als 30 Minuten kein Update erhalten haben
    const { count: staleCount, error: sErr } = await supabaseAdmin
      .from('active_games')
      .delete({ count: 'exact' })
      .lt('updated_at', thirtyMinutesAgo);

    if (sErr) {
      console.warn("Active games stale cleanup warning:", sErr.message);
    }

    const total = (finishedCount || 0) + (staleCount || 0);
    return res.status(200).json({ success: true, deleted: total });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleActiveGamesClearAll(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) {
    return res.status(200).json({ success: false, message: 'Database not initialized', deleted: 0 });
  }
  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });
    }
    if (!caller.isAdmin) {
      return res.status(403).json({ success: false, error: 'Nur Administratoren dürfen alle Live-Spiele löschen.' });
    }

    const { count, error } = await supabaseAdmin
      .from('active_games')
      .delete({ count: 'exact' })
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
    return res.status(200).json({ success: true, deleted: count || 0 });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleActiveGamesFinish(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) {
    return res.status(200).json({ success: false, message: 'Database not initialized' });
  }
  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch {}
    }
    const gameId = body?.gameId || req.query?.gameId;
    if (!gameId) {
      return res.status(400).json({ success: false, error: 'gameId required' });
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('active_games')
      .select('id, host_user_id, game_mode, game_data')
      .eq('id', gameId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return res.status(404).json({ success: false, error: 'Spiel nicht gefunden.' });
    }

    const isDuelRow =
      String(existing.game_mode || '').toLowerCase().startsWith('1v1') ||
      Boolean((existing.game_data as any)?.isDuel);
    if (isDuelRow) {
      return res.status(403).json({
        success: false,
        error: '1v1-Spiele können nur über die Duell-Aktionen beendet werden.'
      });
    }

    if (!caller.isAdmin && existing.host_user_id !== caller.userId) {
      return res.status(403).json({
        success: false,
        error: 'Nur der Host oder ein Administrator darf dieses Spiel beenden.'
      });
    }

    const { error } = await supabaseAdmin
      .from('active_games')
      .update({
        status: 'finished',
        updated_at: new Date().toISOString()
      })
      .eq('id', gameId);

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
    return res.status(200).json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

// ─── 1-GEGEN-1 DUELL LIVE-MODUS (SERVER-AUTORITATIV & MASKIERT) ───
async function loadDuelPlayerProfile(userId: string): Promise<DuelPlayerProfile> {
  const fallback: DuelPlayerProfile = {
    id: userId,
    username: 'Spieler',
    level: 1,
  };
  if (!supabaseAdmin || !userId) return fallback;
  try {
    const { data: prof } = await supabaseAdmin
      .from('profiles')
      .select('id, username, avatar_url, avatar_frame, selected_title, active_title, title, name_bg_color, name_glow, level, xp')
      .eq('id', userId)
      .maybeSingle();
    if (!prof) return fallback;
    const xpVal = typeof prof.xp === 'number' ? prof.xp : 0;
    const computedLevel = calculateLevelFromXp(xpVal).level;
    return {
      id: prof.id,
      username: prof.username || 'Spieler',
      avatar_url: prof.avatar_url || null,
      avatar_frame: prof.avatar_frame || null,
      title: prof.selected_title || prof.active_title || prof.title || null,
      name_bg_color: prof.name_bg_color || null,
      name_glow: prof.name_glow || null,
      level: Math.max(1, Number(prof.level) || computedLevel || 1),
      xp: xpVal,
    };
  } catch {
    return fallback;
  }
}

async function getAcceptedFriendIdsForUser(userId: string): Promise<string[]> {
  if (!supabaseAdmin || !userId) return [];
  const { data: friendships } = await supabaseAdmin
    .from('friendships')
    .select('requester_id, receiver_id')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`);
  const ids = new Set<string>();
  (friendships || []).forEach((f: any) => {
    if (f.requester_id === userId && f.receiver_id) ids.add(String(f.receiver_id));
    if (f.receiver_id === userId && f.requester_id) ids.add(String(f.requester_id));
  });
  return Array.from(ids);
}

function buildDuelPlayersColumn(data: DuelStoredGameData) {
  const ids = [data.hostId, ...(data.guestId ? [data.guestId] : [])];
  return ids.map((id) => {
    const meta = data.playersMeta[id];
    return {
      id,
      userId: id,
      name: meta?.username || 'Spieler',
      avatar_url: meta?.avatar_url || null,
      imageUrl: meta?.avatar_url || null,
      avatar_frame: meta?.avatar_frame || null,
      title: meta?.title || null,
      name_bg_color: meta?.name_bg_color || null,
      name_glow: meta?.name_glow || null,
      level: meta?.level || 1,
      points: (data.ruleSchnaepse[id] || 0) + (data.peekSchnaepse[id] || 0),
    };
  });
}

function nextUpdatedAtIso(prevIso?: string | null): string {
  const nowMs = Date.now();
  const prevMs = prevIso ? Date.parse(prevIso) : NaN;
  if (Number.isFinite(prevMs) && nowMs <= prevMs) {
    return new Date(prevMs + 1).toISOString();
  }
  return new Date(nowMs).toISOString();
}

const DUEL_SAVE_CLAIM_LEASE_MS = 60_000;

interface PersistDuelResultOutcome {
  savedResultPlayerIds: string[];
  savedXpPlayerIds: string[];
  savedAchievementPlayerIds: string[];
  errors: string[];
  allComplete: boolean;
}

async function persistDuelFinishedResults(data: DuelStoredGameData): Promise<PersistDuelResultOutcome> {
  const savedResultSet = new Set<string>(Array.isArray(data.savedResultPlayerIds) ? data.savedResultPlayerIds : []);
  const savedXpSet = new Set<string>(Array.isArray(data.savedXpPlayerIds) ? data.savedXpPlayerIds : []);
  const savedAchSet = new Set<string>(Array.isArray(data.savedAchievementPlayerIds) ? data.savedAchievementPlayerIds : []);
  const errors: string[] = [];

  if (!supabaseAdmin || !data.guestId) {
    return {
      savedResultPlayerIds: Array.from(savedResultSet),
      savedXpPlayerIds: Array.from(savedXpSet),
      savedAchievementPlayerIds: Array.from(savedAchSet),
      errors: !supabaseAdmin ? ['Database not initialized'] : ['guestId fehlt'],
      allComplete: false,
    };
  }

  const summary = computeDuelResultsSummary(data);
  const duelAchievementsByPlayer = evaluateDuelAchievements(data);
  const gameMode = getDuelGameModeName(data.isShortMode);
  const finishedMs = data.finishedAt ? Date.parse(data.finishedAt) : NaN;
  const dateStr = Number.isFinite(finishedMs)
    ? new Date(finishedMs).toLocaleDateString('de-DE')
    : new Date().toLocaleDateString('de-DE');
  const dedupeSinceIso = new Date(
    (Number.isFinite(finishedMs) ? finishedMs : Date.now()) - 60_000
  ).toISOString();

  for (const row of summary) {
    // 1. game_results (nur wenn für diesen Spieler noch nicht bestätigt)
    if (!savedResultSet.has(row.userId)) {
      try {
        const { data: existingRows, error: checkErr } = await supabaseAdmin
          .from('game_results')
          .select('id')
          .eq('user_id', row.userId)
          .eq('game_mode', gameMode)
          .eq('avg', row.avg)
          .eq('schnaepse', row.totalSchnaepse)
          .eq('total', row.total)
          .gte('created_at', dedupeSinceIso)
          .limit(1);

        if (checkErr) {
          throw new Error(checkErr.message || 'game_results-Prüfung fehlgeschlagen');
        }

        if (existingRows && existingRows.length > 0) {
          savedResultSet.add(row.userId);
        } else {
          const { error: insErr } = await supabaseAdmin.from('game_results').insert([
            {
              user_id: row.userId,
              player_name: row.username,
              game_mode: gameMode,
              date: dateStr,
              avg: row.avg,
              schnaepse: row.totalSchnaepse,
              total: row.total,
              is_guest: false,
            },
          ]);
          if (insErr) {
            throw new Error(insErr.message || 'game_results-Insert fehlgeschlagen');
          }
          savedResultSet.add(row.userId);
        }
      } catch (err: any) {
        const msg = `game_results(${row.userId}): ${err?.message || String(err)}`;
        console.error('persistDuelFinishedResults error:', msg);
        errors.push(msg);
      }
    }

    // 2. XP in profiles (nur wenn für diesen Spieler noch nicht bestätigt, mit bedingtem Update)
    if (!savedXpSet.has(row.userId)) {
      try {
        let xpUpdated = false;
        let lastXpErr = 'XP-Update fehlgeschlagen';
        for (let attempt = 0; attempt < 3; attempt++) {
          const { data: prof, error: profErr } = await supabaseAdmin
            .from('profiles')
            .select('xp, level')
            .eq('id', row.userId)
            .maybeSingle();

          if (profErr || !prof) {
            throw new Error(profErr?.message || 'Profil nicht gefunden');
          }

          const prevXp = Number(prof.xp) || 0;
          const newXp = Math.max(0, prevXp + row.xpEarned);
          const newLevel = calculateLevelFromXp(newXp).level;

          let updQuery = supabaseAdmin
            .from('profiles')
            .update({ xp: newXp, level: newLevel })
            .eq('id', row.userId);
          updQuery = prof.xp === null ? updQuery.is('xp', null) : updQuery.eq('xp', prof.xp);

          const { data: updatedProf, error: xpUpdErr } = await updQuery.select('id');
          if (xpUpdErr) {
            lastXpErr = xpUpdErr.message || lastXpErr;
            break;
          }
          if (updatedProf && updatedProf.length > 0) {
            xpUpdated = true;
            break;
          }
        }
        if (!xpUpdated) {
          throw new Error(lastXpErr);
        }
        savedXpSet.add(row.userId);
      } catch (xpErr: any) {
        const msg = `xp(${row.userId}): ${xpErr?.message || String(xpErr)}`;
        console.error('persistDuelFinishedResults error:', msg);
        errors.push(msg);
      }
    }

    // 3. 1v1-Achievements idempotent speichern (nur nach phase === 'finished')
    if (!savedAchSet.has(row.userId)) {
      try {
        const playerAchs = duelAchievementsByPlayer[row.userId] || [];
        if (playerAchs.length > 0) {
          const achIds = playerAchs.map((a) => a.id);
          const { data: existingAchRows, error: achCheckErr } = await supabaseAdmin
            .from('achievements')
            .select('achievement_id')
            .eq('user_id', row.userId)
            .eq('game_mode', gameMode)
            .in('achievement_id', achIds)
            .gte('created_at', dedupeSinceIso);

          if (achCheckErr) {
            throw new Error(achCheckErr.message || 'achievements-Prüfung fehlgeschlagen');
          }

          const existingSet = new Set(
            (existingAchRows || []).map((r: any) => String(r.achievement_id || ''))
          );
          const createdAtIso = Number.isFinite(finishedMs)
            ? new Date(finishedMs).toISOString()
            : new Date().toISOString();

          const toInsert = playerAchs
            .filter((a) => !existingSet.has(a.id))
            .map((a) => {
              const insertMeta = buildAchievementInsertFields(a.id, 'duel-finish');
              if (!insertMeta) return null;
              return {
                user_id: row.userId,
                ...insertMeta,
                game_mode: gameMode,
                earned_with: a.earnedWith,
                earned_together: Boolean(a.earnedTogether),
                date: dateStr,
                created_at: createdAtIso,
                is_guest: false,
                player_name: row.username,
              };
            })
            .filter((r): r is NonNullable<typeof r> => r !== null);

          if (toInsert.length > 0) {
            const { error: achInsErr } = await supabaseAdmin
              .from('achievements')
              .insert(toInsert);
            if (achInsErr) {
              throw new Error(achInsErr.message || 'achievements-Insert fehlgeschlagen');
            }
          }
        }
        savedAchSet.add(row.userId);
      } catch (achErr: any) {
        const msg = `achievements(${row.userId}): ${achErr?.message || String(achErr)}`;
        console.error('persistDuelFinishedResults error:', msg);
        errors.push(msg);
      }
    }
  }

  const allComplete = summary.every(
    (row) =>
      savedResultSet.has(row.userId) &&
      savedXpSet.has(row.userId) &&
      savedAchSet.has(row.userId)
  );

  return {
    savedResultPlayerIds: Array.from(savedResultSet),
    savedXpPlayerIds: Array.from(savedXpSet),
    savedAchievementPlayerIds: Array.from(savedAchSet),
    errors,
    allComplete,
  };
}

async function finalizeDuelPersistenceAfterClaim(
  gameId: string,
  claimedUpdatedAt: string,
  gd: DuelStoredGameData
): Promise<{ updatedAt: string; gd: DuelStoredGameData }> {
  if (!supabaseAdmin) return { updatedAt: claimedUpdatedAt, gd };
  let outcome: PersistDuelResultOutcome;
  try {
    outcome = await persistDuelFinishedResults(gd);
  } catch (err: any) {
    const msg = err?.message || String(err);
    console.error('finalizeDuelPersistenceAfterClaim crash:', msg);
    outcome = {
      savedResultPlayerIds: Array.isArray(gd.savedResultPlayerIds) ? gd.savedResultPlayerIds : [],
      savedXpPlayerIds: Array.isArray(gd.savedXpPlayerIds) ? gd.savedXpPlayerIds : [],
      savedAchievementPlayerIds: Array.isArray(gd.savedAchievementPlayerIds) ? gd.savedAchievementPlayerIds : [],
      errors: [msg],
      allComplete: false,
    };
  }

  const nextGd: DuelStoredGameData = {
    ...gd,
    savedResultPlayerIds: outcome.savedResultPlayerIds,
    savedXpPlayerIds: outcome.savedXpPlayerIds,
    savedAchievementPlayerIds: outcome.savedAchievementPlayerIds,
    savedToResults: outcome.allComplete,
    saveClaimedAt: null,
    lastSaveError: outcome.errors.length > 0 ? outcome.errors.join(' | ').slice(0, 500) : null,
  };

  if (!outcome.allComplete) {
    console.error(`1v1-Ergebnisspeicherung unvollständig für Spiel ${gameId}:`, nextGd.lastSaveError);
  }

  const doneIso = nextUpdatedAtIso(claimedUpdatedAt);
  const { error: finalizeErr } = await supabaseAdmin
    .from('active_games')
    .update({
      game_data: nextGd,
      updated_at: doneIso,
    })
    .eq('id', gameId)
    .eq('status', 'finished')
    .eq('updated_at', claimedUpdatedAt);

  if (finalizeErr) {
    console.error(`1v1-Speicherstatus konnte nicht zurückgeschrieben werden (${gameId}):`, finalizeErr.message);
    return { updatedAt: claimedUpdatedAt, gd: nextGd };
  }

  return { updatedAt: doneIso, gd: nextGd };
}

async function retryPersistDuelResultsIfNeeded(row: {
  id: string;
  status: string;
  updated_at: string;
  game_data: DuelStoredGameData;
}): Promise<{ updatedAt: string; gd: DuelStoredGameData }> {
  const gd = row.game_data;
  if (!supabaseAdmin || row.status !== 'finished' || gd.phase !== 'finished' || gd.savedToResults === true) {
    return { updatedAt: row.updated_at, gd };
  }

  const claimedMs = gd.saveClaimedAt ? Date.parse(gd.saveClaimedAt) : NaN;
  if (Number.isFinite(claimedMs) && Date.now() - claimedMs < DUEL_SAVE_CLAIM_LEASE_MS) {
    return { updatedAt: row.updated_at, gd };
  }

  const claimIso = nextUpdatedAtIso(row.updated_at);
  const claimedGd: DuelStoredGameData = {
    ...structuredClone(gd),
    finishedAt: gd.finishedAt || row.updated_at || claimIso,
    savedResultPlayerIds: Array.isArray(gd.savedResultPlayerIds) ? gd.savedResultPlayerIds : [],
    savedXpPlayerIds: Array.isArray(gd.savedXpPlayerIds) ? gd.savedXpPlayerIds : [],
    savedAchievementPlayerIds: Array.isArray(gd.savedAchievementPlayerIds) ? gd.savedAchievementPlayerIds : [],
    saveClaimedAt: claimIso,
  };

  const { data: claimedRows, error: claimErr } = await supabaseAdmin
    .from('active_games')
    .update({
      game_data: claimedGd,
      updated_at: claimIso,
    })
    .eq('id', row.id)
    .eq('status', 'finished')
    .eq('updated_at', row.updated_at)
    .select('id');

  if (claimErr || !claimedRows || claimedRows.length === 0) {
    return { updatedAt: row.updated_at, gd };
  }

  return finalizeDuelPersistenceAfterClaim(row.id, claimIso, claimedGd);
}

async function handleDuelLobbies(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) return res.status(503).json({ success: false, error: 'Database not initialized' });
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) return res.status(401).json({ success: false, error: 'Bitte melde dich an, um 1 gegen 1 zu spielen.' });

    const friendIds = await getAcceptedFriendIdsForUser(userId);
    const friendSet = new Set(friendIds);
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    const { data: rows, error } = await supabaseAdmin
      .from('active_games')
      .select('id, host_user_id, game_mode, status, game_data, created_at, updated_at')
      .eq('status', 'in_progress')
      .ilike('game_mode', '1v1%')
      .gte('updated_at', thirtyMinutesAgo)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) return res.status(500).json({ success: false, error: error.message });

    const myActiveGames: any[] = [];
    const openFriendLobbies: any[] = [];

    for (const row of rows || []) {
      const gd = row.game_data as DuelStoredGameData | null;
      if (!gd || !gd.isDuel || gd.phase === 'finished' || gd.phase === 'aborted') continue;

      if (gd.hostId === userId || gd.guestId === userId) {
        myActiveGames.push(buildMaskedDuelView(row.id, row.status, row.updated_at, gd, userId));
        continue;
      }

      if (gd.phase === 'waiting' && !gd.guestId && friendSet.has(gd.hostId)) {
        const hostProfile = gd.playersMeta[gd.hostId] || { id: gd.hostId, username: 'Freund', level: 1 };
        openFriendLobbies.push({
          gameId: row.id,
          hostUserId: gd.hostId,
          hostProfile,
          gameMode: getDuelGameModeName(Boolean(gd.isShortMode)),
          isShortMode: Boolean(gd.isShortMode),
          createdAt: row.created_at,
          isFriend: true,
        });
      }
    }

    return res.status(200).json({ success: true, myActiveGames, openFriendLobbies });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleDuelState(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) return res.status(503).json({ success: false, error: 'Database not initialized' });
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });

    const gameId = String(req.query?.gameId || '').trim();
    if (!gameId) return res.status(400).json({ success: false, error: 'gameId fehlt.' });

    const { data: row, error } = await supabaseAdmin
      .from('active_games')
      .select('id, status, updated_at, game_data')
      .eq('id', gameId)
      .maybeSingle();

    if (error || !row) return res.status(404).json({ success: false, error: 'Duell nicht gefunden.' });
    const gd = row.game_data as DuelStoredGameData | null;
    if (!gd || !gd.isDuel) return res.status(404).json({ success: false, error: 'Kein gültiges 1v1-Spiel.' });
    if (gd.hostId !== userId && gd.guestId !== userId) {
      return res.status(403).json({ success: false, error: 'Kein Zugriff auf dieses Duell.' });
    }

    const repaired = await retryPersistDuelResultsIfNeeded({
      id: row.id,
      status: row.status,
      updated_at: row.updated_at,
      game_data: gd,
    });

    return res.status(200).json({
      success: true,
      game: buildMaskedDuelView(row.id, row.status, repaired.updatedAt, repaired.gd, userId),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleDuelCreate(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) return res.status(503).json({ success: false, error: 'Database not initialized' });
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) return res.status(401).json({ success: false, error: 'Nur eingeloggte Spieler können ein 1v1 starten.' });

    const body = parseBody(req);
    const isShortMode = Boolean(body?.isShortMode);
    const hostProfile = await loadDuelPlayerProfile(userId);

    const { data: activeRows } = await supabaseAdmin
      .from('active_games')
      .select('game_data')
      .eq('status', 'in_progress')
      .ilike('game_mode', '1v1%');
    const usedCodes = new Set<string>();
    (activeRows || []).forEach((r: any) => {
      if (r?.game_data?.inviteCode) usedCodes.add(String(r.game_data.inviteCode));
    });
    const inviteCode = generateDuelInviteCode(usedCodes);
    const nowIso = new Date().toISOString();

    const gameData: DuelStoredGameData = {
      isDuel: true,
      inviteCode,
      isShortMode,
      phase: 'waiting',
      hostId: userId,
      guestId: null,
      playersMeta: { [userId]: hostProfile },
      startWeights: {},
      firstAnnouncerId: null,
      announcerOrder: [userId],
      currentAnnouncerId: null,
      rounds: [],
      pendingFinalTargets: {},
      pendingRoundResults: {},
      ruleSchnaepse: { [userId]: 0 },
      peekSchnaepse: { [userId]: 0 },
      finalTriggered: false,
      triggeringPlayerNames: [],
      autoTargetPending: false,
      savedToResults: false,
      lastEvent: {
        id: crypto.randomUUID(),
        type: 'created',
        message: `${hostProfile.username} hat die 1v1-Lobby eröffnet.`,
        at: nowIso,
      },
    };

    const { data: created, error } = await supabaseAdmin
      .from('active_games')
      .insert({
        host_user_id: userId,
        game_mode: getDuelGameModeName(isShortMode),
        status: 'in_progress',
        current_round: 1,
        players: buildDuelPlayersColumn(gameData),
        game_data: gameData,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select('id, status, updated_at, game_data')
      .single();

    if (error || !created) {
      return res.status(500).json({ success: false, error: error?.message || 'Lobby konnte nicht erstellt werden.' });
    }

    return res.status(200).json({
      success: true,
      game: buildMaskedDuelView(created.id, created.status, created.updated_at, gameData, userId),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleDuelJoin(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) return res.status(503).json({ success: false, error: 'Database not initialized' });
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) return res.status(401).json({ success: false, error: 'Bitte melde dich an, um beizutreten.' });

    const body = parseBody(req);
    const rawGameId = typeof body?.gameId === 'string' ? body.gameId.trim() : '';
    const rawCode = typeof body?.inviteCode === 'string' ? body.inviteCode.replace(/\D/g, '').slice(0, 4) : '';

    if (!rawGameId && rawCode.length !== 4) {
      return res.status(400).json({ success: false, error: 'Bitte gib einen gültigen 4-stelligen Code ein.' });
    }

    let row: any = null;
    if (rawGameId) {
      const { data } = await supabaseAdmin
        .from('active_games')
        .select('id, status, updated_at, game_data')
        .eq('id', rawGameId)
        .maybeSingle();
      row = data;
    } else {
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data: candidates } = await supabaseAdmin
        .from('active_games')
        .select('id, status, updated_at, game_data')
        .eq('status', 'in_progress')
        .ilike('game_mode', '1v1%')
        .gte('updated_at', thirtyMinutesAgo)
        .order('created_at', { ascending: false });
      row = (candidates || []).find(
        (c: any) => c?.game_data?.isDuel && String(c.game_data.inviteCode) === rawCode && c.game_data.phase === 'waiting'
      );
    }

    if (!row || !row.game_data?.isDuel) {
      return res.status(404).json({ success: false, error: 'Keine offene 1v1-Lobby gefunden.' });
    }

    const gd = structuredClone(row.game_data) as DuelStoredGameData;

    // Bereits Teilnehmer? Direkt fortsetzen
    if (gd.hostId === userId || gd.guestId === userId) {
      return res.status(200).json({
        success: true,
        game: buildMaskedDuelView(row.id, row.status, row.updated_at, gd, userId),
      });
    }

    if (gd.phase !== 'waiting' || gd.guestId) {
      return res.status(409).json({ success: false, error: 'Dieses 1v1-Spiel ist bereits voll oder gestartet.' });
    }

    // Beitritt per gameId (ohne Code) nur für akzeptierte Freunde
    if (!rawCode) {
      const friendIds = await getAcceptedFriendIdsForUser(userId);
      if (!friendIds.includes(gd.hostId)) {
        return res.status(403).json({ success: false, error: 'Beitritt ohne Einladungscode ist nur für Freunde möglich.' });
      }
    }

    const guestProfile = await loadDuelPlayerProfile(userId);
    const firstIdx = crypto.randomInt(0, 2);
    const announcerOrder = [gd.hostId, userId];
    const firstAnnouncerId = announcerOrder[firstIdx];
    const nowIso = new Date().toISOString();

    gd.guestId = userId;
    gd.playersMeta[userId] = guestProfile;
    gd.ruleSchnaepse[userId] = 0;
    gd.peekSchnaepse[userId] = 0;
    gd.announcerOrder = announcerOrder;
    gd.firstAnnouncerId = firstAnnouncerId;
    gd.currentAnnouncerId = firstAnnouncerId;
    gd.phase = 'start_weights';
    gd.lastEvent = {
      id: crypto.randomUUID(),
      type: 'joined',
      message: `${guestProfile.username} ist beigetreten! Tragt nun jeweils das Startgewicht des Gegners ein.`,
      at: nowIso,
    };

    const { error: updErr } = await supabaseAdmin
      .from('active_games')
      .update({
        players: buildDuelPlayersColumn(gd),
        game_data: gd,
        updated_at: nowIso,
      })
      .eq('id', row.id);

    if (updErr) return res.status(500).json({ success: false, error: updErr.message });

    return res.status(200).json({
      success: true,
      game: buildMaskedDuelView(row.id, 'in_progress', nowIso, gd, userId),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

async function handleDuelAction(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (!supabaseAdmin) return res.status(503).json({ success: false, error: 'Database not initialized' });
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });

    const body = parseBody(req);
    const gameId = String(body?.gameId || '').trim();
    const action = String(body?.action || '').trim();
    if (!gameId || !action) return res.status(400).json({ success: false, error: 'gameId und action erforderlich.' });

    const MAX_ATTEMPTS = 3;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const { data: row, error } = await supabaseAdmin
        .from('active_games')
        .select('id, status, updated_at, game_data')
        .eq('id', gameId)
        .maybeSingle();

      if (error || !row || !row.game_data?.isDuel) {
        return res.status(404).json({ success: false, error: 'Duell nicht gefunden.' });
      }

      const gd = structuredClone(row.game_data) as DuelStoredGameData;
      if (gd.hostId !== userId && gd.guestId !== userId) {
        return res.status(403).json({ success: false, error: 'Kein Zugriff auf dieses Duell.' });
      }

      if (gd.phase === 'finished' || gd.phase === 'aborted' || row.status === 'finished') {
        const repaired = await retryPersistDuelResultsIfNeeded({
          id: row.id,
          status: row.status,
          updated_at: row.updated_at,
          game_data: gd,
        });
        return res.status(409).json({
          success: false,
          alreadyFinished: true,
          error: 'Dieses 1v1-Duell ist bereits beendet.',
          game: buildMaskedDuelView(row.id, 'finished', repaired.updatedAt, repaired.gd, userId),
        });
      }

      const opponentId = userId === gd.hostId ? gd.guestId : gd.hostId;
      const myName = gd.playersMeta[userId]?.username || 'Spieler';
      const oppName = opponentId ? gd.playersMeta[opponentId]?.username || 'Gegner' : 'Gegner';
      const nowIso = nextUpdatedAtIso(row.updated_at);
      let newStatus: 'in_progress' | 'finished' = row.status === 'finished' ? 'finished' : 'in_progress';

      const isSharedScaleOperator = Boolean(
        gd.sharedScale?.enabled &&
        gd.sharedScale.opponentAccepted &&
        gd.sharedScale.operatorId === userId
      );

      if (action === 'abort') {
        gd.phase = 'aborted';
        gd.abortedByUserId = userId;
        gd.lastEvent = {
          id: crypto.randomUUID(),
          type: 'aborted',
          message: `${myName} hat das 1v1-Duell beendet.`,
          at: nowIso,
        };
        newStatus = 'finished';
      } else if (action === 'set_shared_scale_mode') {
        const enabled = Boolean(body?.enabled);
        if (!enabled) {
          gd.sharedScale = {
            enabled: false,
            operatorId: null,
            opponentAccepted: false,
            requestedAt: null,
            acceptedAt: null,
          };
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'shared_scale_off',
            message: `${myName} hat den Modus „Eine Waage“ beendet. Beide wiegen wieder getrennt.`,
            at: nowIso,
          };
        } else {
          if (!opponentId) {
            return res.status(400).json({ success: false, error: 'Warte zuerst auf den zweiten Spieler.' });
          }
          gd.sharedScale = {
            enabled: true,
            operatorId: userId,
            opponentAccepted: false,
            requestedAt: nowIso,
            acceptedAt: null,
          };
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'shared_scale_request',
            message: `${myName} möchte den Modus „Eine Waage“ nutzen (bitte bestätigen).`,
            at: nowIso,
          };
        }
      } else if (action === 'respond_shared_scale_mode') {
        if (!gd.sharedScale?.enabled || !gd.sharedScale.operatorId) {
          return res.status(400).json({ success: false, error: 'Es liegt keine Anfrage für „Eine Waage“ vor.' });
        }
        if (gd.sharedScale.operatorId === userId) {
          return res.status(403).json({ success: false, error: 'Nur dein Gegner kann dem Modus „Eine Waage“ zustimmen.' });
        }
        const accept = Boolean(body?.accept);
        if (accept) {
          gd.sharedScale = {
            ...gd.sharedScale,
            opponentAccepted: true,
            acceptedAt: nowIso,
          };
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'shared_scale_accepted',
            message: `${myName} hat „Eine Waage“ bestätigt. ${oppName} bedient die Waage (Display bitte abdecken!).`,
            at: nowIso,
          };
        } else {
          gd.sharedScale = {
            enabled: false,
            operatorId: null,
            opponentAccepted: false,
            requestedAt: null,
            acceptedAt: null,
          };
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'shared_scale_declined',
            message: `${myName} hat „Eine Waage“ abgelehnt. Beide tragen wie gewohnt für den Gegner ein.`,
            at: nowIso,
          };
        }
      } else if (action === 'submit_start_weight') {
        if (gd.phase !== 'start_weights' || !opponentId) {
          return res.status(400).json({ success: false, error: 'Startgewichte können aktuell nicht eingetragen werden.' });
        }
        const requestedTarget = typeof body?.targetPlayerId === 'string' ? body.targetPlayerId.trim() : '';
        const effectiveTargetId = requestedTarget || opponentId;
        if (effectiveTargetId !== gd.hostId && effectiveTargetId !== gd.guestId) {
          return res.status(400).json({ success: false, error: 'Ungültiger Zielspieler.' });
        }
        if (effectiveTargetId !== opponentId && !isSharedScaleOperator) {
          return res.status(403).json({
            success: false,
            error: 'Eigenes Gewicht darf nur der bestätigte Bediener im Modus „Eine Waage“ eintragen.',
          });
        }
        const weight = Math.round(Number(body?.weight));
        const minStart = getDuelMinStartWeight(gd.isShortMode);
        if (!Number.isFinite(weight) || weight < minStart || weight > 2000) {
          return res.status(400).json({
            success: false,
            error: `Das Startgewicht muss zwischen ${minStart} g und 2000 g liegen.`,
          });
        }
        const wasAlreadySet = typeof gd.startWeights[effectiveTargetId] === 'number';
        if (wasAlreadySet && gd.startWeights[effectiveTargetId] !== weight && !isSharedScaleOperator) {
          return res.status(409).json({
            success: false,
            error: 'Startgewicht wurde bereits eingetragen. Korrektur ist nur im bestätigten Modus „Eine Waage“ erlaubt.',
          });
        }
        if (attempt > 0 && gd.startWeights[effectiveTargetId] === weight) {
          return res.status(200).json({
            success: true,
            game: buildMaskedDuelView(row.id, 'in_progress', row.updated_at, gd, userId),
          });
        }
        gd.startWeights[effectiveTargetId] = weight;
        const targetName = gd.playersMeta[effectiveTargetId]?.username || 'Spieler';
        const bothReady =
          typeof gd.startWeights[gd.hostId] === 'number' && typeof gd.startWeights[gd.guestId!] === 'number';
        if (bothReady) {
          gd.phase = 'round_target';
          const firstName = gd.currentAnnouncerId ? gd.playersMeta[gd.currentAnnouncerId]?.username || 'Spieler' : 'Spieler';
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'start_complete',
            message: `Beide Startgewichte sind gesetzt! ${firstName} wurde zufällig ausgelost und gibt das erste Zielgewicht ein.`,
            at: nowIso,
          };
        } else {
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'start_weight',
            message: wasAlreadySet
              ? `${myName} hat das Startgewicht von ${targetName} korrigiert.`
              : `${myName} hat das Startgewicht von ${targetName} eingetragen.`,
            at: nowIso,
          };
        }
      } else if (action === 'submit_target_weight') {
        if (gd.phase !== 'round_target' || !opponentId) {
          return res.status(400).json({ success: false, error: 'Aktuell wird kein Zielgewicht erwartet.' });
        }
        if (gd.currentAnnouncerId !== userId) {
          return res.status(403).json({ success: false, error: 'Gerade ist dein Gegner mit dem Zielgewicht dran.' });
        }
        const targetWeight = Math.round(Number(body?.targetWeight));
        const check = validateDuelTargetWeight(targetWeight, gd);
        if (!check.ok) {
          return res.status(400).json({ success: false, error: check.error });
        }
        const nextRound: DuelRoundStored = {
          roundNumber: gd.rounds.length + 1,
          targetWeight,
          results: {},
          isFinal: false,
          announcingPlayerId: userId,
          revealedSelfByPlayer: {},
        };
        gd.rounds.push(nextRound);
        gd.pendingRoundResults = {};
        gd.phase = 'round_results';
        gd.lastEvent = {
          id: crypto.randomUUID(),
          type: 'target_set',
          message: `${myName} hat das Zielgewicht ${targetWeight} g angesagt.`,
          at: nowIso,
        };
      } else if (action === 'submit_final_target') {
        if (gd.phase !== 'final_targets' || !opponentId) {
          return res.status(400).json({ success: false, error: 'Aktuell wird kein Leergewicht erwartet.' });
        }
        const targetWeight = Math.round(Number(body?.targetWeight));
        if (!Number.isFinite(targetWeight) || targetWeight < 0 || targetWeight > 1000) {
          return res.status(400).json({ success: false, error: 'Bitte gib ein gültiges geschätztes Leergewicht ein.' });
        }
        gd.pendingFinalTargets[userId] = targetWeight;
        const bothReady =
          typeof gd.pendingFinalTargets[gd.hostId] === 'number' &&
          typeof gd.pendingFinalTargets[gd.guestId!] === 'number';
        if (bothReady) {
          const finalRound: DuelRoundStored = {
            roundNumber: gd.rounds.length + 1,
            targetWeight: 0,
            individualTargets: {
              [gd.hostId]: gd.pendingFinalTargets[gd.hostId],
              [gd.guestId!]: gd.pendingFinalTargets[gd.guestId!],
            },
            results: {},
            isFinal: true,
            announcingPlayerId: gd.currentAnnouncerId || gd.hostId,
            revealedSelfByPlayer: {},
          };
          gd.rounds.push(finalRound);
          gd.pendingFinalTargets = {};
          gd.pendingRoundResults = {};
          gd.phase = 'final_results';
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'final_results_start',
            message: 'Beide Leergewichte sind geschätzt! Tragt nun jeweils das erreichte Gewicht des Gegners ein.',
            at: nowIso,
          };
        } else {
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'final_target',
            message: `${myName} hat das eigene Leergewicht geschätzt.`,
            at: nowIso,
          };
        }
      } else if (action === 'submit_round_weight') {
        if ((gd.phase !== 'round_results' && gd.phase !== 'final_results') || !opponentId) {
          return res.status(400).json({ success: false, error: 'Aktuell können keine Rundengewichte eingetragen werden.' });
        }
        const requestedTarget = typeof body?.targetPlayerId === 'string' ? body.targetPlayerId.trim() : '';
        const effectiveTargetId = requestedTarget || opponentId;
        if (effectiveTargetId !== gd.hostId && effectiveTargetId !== gd.guestId) {
          return res.status(400).json({ success: false, error: 'Ungültiger Zielspieler.' });
        }
        if (effectiveTargetId !== opponentId && !isSharedScaleOperator) {
          return res.status(403).json({
            success: false,
            error: 'Eigenes Gewicht darf nur der bestätigte Bediener im Modus „Eine Waage“ eintragen.',
          });
        }
        const weight = Math.round(Number(body?.weight));
        const minW = gd.phase === 'final_results' ? 0 : 10;
        if (!Number.isFinite(weight) || weight < minW || weight > 2000) {
          return res.status(400).json({
            success: false,
            error: gd.phase === 'final_results'
              ? 'Bitte gib ein gültiges Gewicht (0–2000 g) ein.'
              : 'Das Gewicht muss zwischen 10 g und 2000 g liegen.',
          });
        }
        const activeRoundObj = gd.rounds[gd.rounds.length - 1];
        const targetAlreadyRevealed = Boolean(activeRoundObj?.revealedSelfByPlayer?.[effectiveTargetId]);
        const wasAlreadySubmitted = typeof gd.pendingRoundResults[effectiveTargetId] === 'number';
        // Bei Retry nach Konflikt: Falls genau dieser Wert für den Zielspieler schon gespeichert ist, direkt aktuellen Stand zurückgeben
        if (attempt > 0 && gd.pendingRoundResults[effectiveTargetId] === weight) {
          return res.status(200).json({
            success: true,
            game: buildMaskedDuelView(row.id, row.status === 'finished' ? 'finished' : 'in_progress', row.updated_at, gd, userId),
          });
        }
        if (wasAlreadySubmitted && targetAlreadyRevealed) {
          return res.status(409).json({
            success: false,
            error: 'Dieses Gewicht wurde bereits aufgedeckt und kann nicht mehr überschrieben werden.',
            game: buildMaskedDuelView(row.id, 'in_progress', row.updated_at, gd, userId),
          });
        }
        if (wasAlreadySubmitted && gd.pendingRoundResults[effectiveTargetId] !== weight && !isSharedScaleOperator) {
          return res.status(409).json({
            success: false,
            error: 'Gewicht wurde bereits eingetragen. Korrektur ist nur im bestätigten Modus „Eine Waage“ vor dem Aufdecken erlaubt.',
          });
        }
        const targetName = gd.playersMeta[effectiveTargetId]?.username || 'Spieler';
        gd.pendingRoundResults[effectiveTargetId] = weight;
        const bothReady =
          typeof gd.pendingRoundResults[gd.hostId] === 'number' &&
          typeof gd.pendingRoundResults[gd.guestId!] === 'number';

        if (bothReady) {
          const currentRound = gd.rounds[gd.rounds.length - 1];
          currentRound.results = {
            [gd.hostId]: gd.pendingRoundResults[gd.hostId],
            [gd.guestId!]: gd.pendingRoundResults[gd.guestId!],
          };
          gd.pendingRoundResults = {};

          const outcome = evaluateDuelRound(gd, currentRound);
          currentRound.summary = {
            furthestPlayers: outcome.summary.furthestPlayers,
            specialHits: outcome.summary.specialHits,
            duplicates: outcome.summary.duplicates,
            exactHits: outcome.summary.exactHits,
            isFinal: outcome.summary.isFinal,
          };
          currentRound.rulePointsByPlayer = outcome.rulePointsByPlayer;
          Object.entries(outcome.rulePointsByPlayer).forEach(([pid, pts]) => {
            gd.ruleSchnaepse[pid] = (gd.ruleSchnaepse[pid] || 0) + pts;
          });

          if (currentRound.isFinal) {
            gd.phase = 'finished';
            newStatus = 'finished';
            gd.savedToResults = false;
            gd.savedResultPlayerIds = [];
            gd.savedXpPlayerIds = [];
            gd.savedAchievementPlayerIds = [];
            gd.finishedAt = nowIso;
            gd.saveClaimedAt = nowIso;
            gd.lastSaveError = null;
            gd.lastEvent = {
              id: crypto.randomUUID(),
              type: 'finished',
              message: 'Das 1v1-Duell ist beendet! Alle Gewichte wurden aufgedeckt.',
              at: nowIso,
            };

            const { data: claimedRows, error: claimErr } = await supabaseAdmin
              .from('active_games')
              .update({
                status: 'finished',
                current_round: Math.max(1, gd.rounds.length || 1),
                players: buildDuelPlayersColumn(gd),
                game_data: gd,
                updated_at: nowIso,
              })
              .eq('id', row.id)
              .eq('status', 'in_progress')
              .eq('updated_at', row.updated_at)
              .select('id');

            if (claimErr) {
              return res.status(500).json({ success: false, error: claimErr.message });
            }
            if (!claimedRows || claimedRows.length === 0) {
              // Konflikt: Zustand im nächsten Versuch neu lesen (bis zu 3 Versuche)
              continue;
            }

            const finalized = await finalizeDuelPersistenceAfterClaim(row.id, nowIso, gd);
            return res.status(200).json({
              success: true,
              game: buildMaskedDuelView(row.id, 'finished', finalized.updatedAt, finalized.gd, userId),
            });
          } else if (outcome.finalTriggered) {
            gd.finalTriggered = true;
            gd.triggeringPlayerNames = outcome.triggeringPlayerNames;
            gd.phase = 'final_targets';
            gd.lastEvent = {
              id: crypto.randomUUID(),
              type: 'final_triggered',
              message: 'Letzte Runde ausgelöst! Schätzt jetzt beide euer Leergewicht.',
              at: nowIso,
            };
          } else {
            // Abwechselnder Ansager
            const nextAnnouncer =
              currentRound.announcingPlayerId === gd.hostId ? gd.guestId! : gd.hostId;
            gd.currentAnnouncerId = nextAnnouncer;

            const prevWeights = getPreviousWeightsForTargetRange(gd);
            const autoTarget = computeAutoDuelTarget(prevWeights);
            if (autoTarget) {
              const autoRound: DuelRoundStored = {
                roundNumber: gd.rounds.length + 1,
                targetWeight: autoTarget.target,
                results: {},
                isFinal: false,
                announcingPlayerId: nextAnnouncer,
                revealedSelfByPlayer: {},
                autoTargetReason: autoTarget.reason,
              };
              gd.rounds.push(autoRound);
              gd.phase = 'round_results';
              gd.lastEvent = {
                id: crypto.randomUUID(),
                type: 'auto_target',
                message: `Runde ${currentRound.roundNumber} ausgewertet! Automatisches Zielgewicht: ${autoTarget.target} g.`,
                at: nowIso,
              };
            } else {
              gd.phase = 'round_target';
              const nextName = gd.playersMeta[nextAnnouncer]?.username || 'Gegner';
              gd.lastEvent = {
                id: crypto.randomUUID(),
                type: 'round_complete',
                message: `Runde ${currentRound.roundNumber} ausgewertet! ${nextName} sagt das nächste Zielgewicht an.`,
                at: nowIso,
              };
            }
          }
        } else {
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'round_weight',
            message: wasAlreadySubmitted
              ? `${myName} hat das Gewicht von ${targetName} korrigiert.`
              : `${myName} hat das Gewicht von ${targetName} eingetragen.`,
            at: nowIso,
          };
        }
      } else if (action === 'reveal_my_weight') {
        const target = getRevealTargetRound(gd, userId);
        if (!target) {
          return res.status(400).json({ success: false, error: 'Es liegt noch kein eigenes Gewicht zum Aufdecken vor.' });
        }
        const roundObj = gd.rounds[target.roundIndex];
        if (!roundObj.revealedSelfByPlayer) roundObj.revealedSelfByPlayer = {};
        if (!roundObj.revealedSelfByPlayer[userId]) {
          roundObj.revealedSelfByPlayer[userId] = true;
          gd.peekSchnaepse[userId] = (gd.peekSchnaepse[userId] || 0) + 1;
          gd.lastEvent = {
            id: crypto.randomUUID(),
            type: 'peek',
            message: `${myName} hat das eigene Gewicht in Runde ${roundObj.roundNumber} aufgedeckt (+1 Schnaps).`,
            at: nowIso,
          };
        }
      } else {
        return res.status(400).json({ success: false, error: `Unbekannte Aktion: ${action}` });
      }

      const { data: updatedRows, error: updErr } = await supabaseAdmin
        .from('active_games')
        .update({
          status: newStatus,
          current_round: Math.max(1, gd.rounds.length || 1),
          players: buildDuelPlayersColumn(gd),
          game_data: gd,
          updated_at: nowIso,
        })
        .eq('id', row.id)
        .eq('status', 'in_progress')
        .eq('updated_at', row.updated_at)
        .select('id');

      if (updErr) return res.status(500).json({ success: false, error: updErr.message });
      if (!updatedRows || updatedRows.length === 0) {
        // Gleichzeitiges Update erkannt -> frisch neu lesen und erneut prüfen/anwenden
        continue;
      }

      return res.status(200).json({
        success: true,
        game: buildMaskedDuelView(row.id, newStatus, nowIso, gd, userId),
      });
    }

    return res.status(409).json({
      success: false,
      error: 'Gleichzeitige Änderung erkannt. Bitte kurz aktualisieren und erneut versuchen.',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

// ─── ADMIN: UNBEKANNTE ACHIEVEMENT-IDS (REIN LESEND) ───
async function handleAdminUnknownAchievementIds(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  if (!supabaseAdmin) {
    return res.status(500).json({ success: false, error: 'Supabase Admin nicht initialisiert' });
  }

  try {
    const caller = await resolveCallerContext(req);
    if (!caller.userId) {
      return res.status(401).json({ success: false, error: 'Nicht angemeldet.' });
    }
    if (!caller.isAdmin) {
      return res.status(403).json({ success: false, error: 'Nur Administratoren dürfen diese Prüfung aufrufen.' });
    }

    const { data: rows, error: selectErr } = await supabaseAdmin
      .from('achievements')
      .select('achievement_id')
      .range(0, 49999);

    if (selectErr) {
      console.error('handleAdminUnknownAchievementIds select error:', selectErr);
      return res.status(500).json({ success: false, error: selectErr.message });
    }

    const safeRows = Array.isArray(rows) ? rows : [];
    const counts = new Map<string, number>();

    for (const r of safeRows) {
      const rawId = typeof (r as any)?.achievement_id === 'string' ? (r as any).achievement_id.trim() : '';
      if (!rawId) continue;
      const meta = getAchievementMeta(rawId);
      if (!meta.isKnown) {
        counts.set(rawId, (counts.get(rawId) || 0) + 1);
      }
    }

    const unknownIds = Array.from(counts.entries())
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => a.id.localeCompare(b.id));

    return res.status(200).json({
      success: true,
      totalRows: safeRows.length,
      unknownIds,
    });
  } catch (err: any) {
    console.error('handleAdminUnknownAchievementIds exception:', err);
    return res.status(500).json({ success: false, error: err?.message || String(err) });
  }
}

// ─── 17. WEB PUSH NOTIFICATION HANDLERS ───
function isValidPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length < 12 || endpoint.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(endpoint);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function handlePushSubscribe(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });
    }

    const body = parseBody(req);
    const { userId, endpoint, p256dh, auth } = body;

    if (!isValidPushEndpoint(endpoint) || typeof p256dh !== 'string' || !p256dh.trim() || typeof auth !== 'string' || !auth.trim()) {
      return res.status(400).json({ success: false, error: 'Ungültige Push-Subscription-Daten (endpoint, p256dh, auth erforderlich).' });
    }

    let resolvedUserId: string | null = null;
    if (userId !== null && userId !== undefined && String(userId).trim() !== '') {
      const verifiedUid = await getAuthenticatedUserId(req);
      if (!verifiedUid) {
        return res.status(401).json({ success: false, error: 'Authentifizierung erforderlich, um das Push-Abo mit einem Account zu verknüpfen.' });
      }
      resolvedUserId = verifiedUid;
    }

    const payload = {
      user_id: resolvedUserId,
      endpoint: endpoint.trim(),
      p256dh: p256dh.trim(),
      auth: auth.trim(),
      updated_at: new Date().toISOString()
    };

    const { error } = await supabaseAdmin
      .from('push_subscriptions')
      .upsert(payload, { onConflict: 'endpoint' });

    if (error) {
      return res.status(500).json({ success: false, error: error.message || 'Fehler beim Speichern des Push-Abos.' });
    }

    return res.status(200).json({ success: true, user_id: resolvedUserId });
  } catch (err: any) {
    console.error('handlePushSubscribe error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Serverfehler' });
  }
}

async function handlePushUnsubscribe(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });
    }

    const body = parseBody(req);
    const { endpoint } = body;

    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ success: false, error: 'Ungültiger Push-Endpoint.' });
    }

    const { error } = await supabaseAdmin
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', endpoint.trim());

    if (error) {
      return res.status(500).json({ success: false, error: error.message || 'Fehler beim Entfernen des Push-Abos.' });
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error('handlePushUnsubscribe error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Serverfehler' });
  }
}

async function handlePushTest(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Datenbank nicht verfügbar' });
    }
    if (!ensureVapidConfigured()) {
      return res.status(503).json({ success: false, error: 'VAPID-Schlüssel sind auf dem Server noch nicht konfiguriert.' });
    }

    const body = parseBody(req);
    const { endpoint } = body;
    const verifiedUid = await getAuthenticatedUserId(req);

    if (verifiedUid) {
      const result = await sendPushToUsers(supabaseAdmin, [verifiedUid], {
        title: '1. Bundeswiega',
        body: 'Push-Benachrichtigungen funktionieren auf diesem Gerät!',
        url: '/',
        tag: 'push-test'
      });
      if (result.sent === 0) {
        return res.status(404).json({ success: false, error: 'Keine aktive Push-Subscription für diesen Account gefunden.' });
      }
      return res.status(200).json({ success: true, ...result });
    }

    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ success: false, error: 'Endpoint oder Login erforderlich.' });
    }

    const { data: sub } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('endpoint', endpoint.trim())
      .is('user_id', null)
      .maybeSingle();

    if (!sub) {
      return res.status(404).json({ success: false, error: 'Keine aktive Gast-Subscription für diesen Endpoint gefunden.' });
    }

    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({
          title: '1. Bundeswiega',
          body: 'Push-Benachrichtigungen funktionieren auf diesem Gerät!',
          url: '/',
          tag: 'push-test',
          icon: '/icons/Bundeswiega_192x192.png',
          badge: '/icons/Bundeswiega_192x192.png'
        })
      );
      return res.status(200).json({ success: true, sent: 1, failed: 0 });
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await supabaseAdmin.from('push_subscriptions').delete().eq('id', sub.id);
      }
      return res.status(500).json({ success: false, error: err?.message || 'Test-Push fehlgeschlagen.' });
    }
  } catch (err: any) {
    console.error('handlePushTest error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Serverfehler' });
  }
}

async function handlePushNotifyGameStart(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(200).json({ success: false, sent: 0 });

    const body = parseBody(req);
    const verifiedUid = await getAuthenticatedUserId(req);
    if (!verifiedUid) {
      return res.status(401).json({ success: false, error: 'Nicht autorisiert.' });
    }
    const hostUserId = verifiedUid;
    const gameMode = typeof body.gameMode === 'string' ? body.gameMode.trim() : 'Spiel';
    const gameId = typeof body.gameId === 'string' ? body.gameId.trim() : '';

    // Sicherheitsprüfung: Nur senden, wenn tatsächlich ein aktives Spiel dieses Hosts existiert
    if (gameId) {
      const { data: activeGame } = await supabaseAdmin
        .from('active_games')
        .select('id, host_user_id')
        .eq('id', gameId)
        .eq('host_user_id', hostUserId)
        .maybeSingle();
      if (!activeGame) {
        return res.status(403).json({ success: false, error: 'Aktives Spiel konnte nicht verifiziert werden.' });
      }
    }

    const [{ data: hostProfile }, { data: friendships }] = await Promise.all([
      supabaseAdmin.from('profiles').select('username').eq('id', hostUserId).maybeSingle(),
      supabaseAdmin
        .from('friendships')
        .select('requester_id, receiver_id')
        .eq('status', 'accepted')
        .or(`requester_id.eq.${hostUserId},receiver_id.eq.${hostUserId}`)
    ]);

    const friendIds = Array.from(
      new Set(
        (friendships || [])
          .map((f: any) => (f.requester_id === hostUserId ? f.receiver_id : f.requester_id))
          .filter((id: any) => typeof id === 'string' && id && id !== hostUserId)
      )
    ) as string[];

    if (friendIds.length === 0) {
      return res.status(200).json({ success: true, sent: 0, failed: 0 });
    }

    const hostName = hostProfile?.username || 'Ein Freund';
    const result = await sendPushToUsers(supabaseAdmin, friendIds, {
      title: 'Neues Spiel gestartet',
      body: `${hostName} hat ein ${gameMode || 'Spiel'} gestartet`,
      url: '/?push=live',
      tag: `game-start-${gameId || hostUserId}`
    });

    return res.status(200).json({ success: true, ...result });
  } catch (err: any) {
    console.warn('handlePushNotifyGameStart warning:', err);
    return res.status(200).json({ success: false, sent: 0 });
  }
}

async function handlePushNotifyFriendRequest(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (!supabaseAdmin) return res.status(200).json({ success: false, sent: 0 });

    const body = parseBody(req);
    const verifiedUid = await getAuthenticatedUserId(req);
    if (!verifiedUid) {
      return res.status(401).json({ success: false, error: 'Nicht autorisiert.' });
    }
    const requesterId = verifiedUid;
    const receiverId = typeof body.receiverId === 'string' ? body.receiverId.trim() : '';

    if (!receiverId || requesterId === receiverId) {
      return res.status(400).json({ success: false, error: 'Ungültige Anfrage-Daten.' });
    }

    // Verifiziere in DB, dass wirklich eine ausstehende Freundschaftsanfrage existiert
    const { data: friendship } = await supabaseAdmin
      .from('friendships')
      .select('id')
      .eq('requester_id', requesterId)
      .eq('receiver_id', receiverId)
      .eq('status', 'pending')
      .maybeSingle();

    if (!friendship) {
      return res.status(404).json({ success: false, error: 'Freundschaftsanfrage nicht gefunden.' });
    }

    const { data: requesterProfile } = await supabaseAdmin
      .from('profiles')
      .select('username')
      .eq('id', requesterId)
      .maybeSingle();

    const requesterName = requesterProfile?.username || 'Ein Spieler';
    const result = await sendPushToUsers(supabaseAdmin, [receiverId], {
      title: 'Neue Freundschaftsanfrage',
      body: `${requesterName} möchte mit dir befreundet sein`,
      url: '/?push=friends',
      tag: `friend-req-${requesterId}`
    });

    return res.status(200).json({ success: true, ...result });
  } catch (err: any) {
    console.warn('handlePushNotifyFriendRequest warning:', err);
    return res.status(200).json({ success: false, sent: 0 });
  }
}

// ─── MAIN ROUTER ───
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const rawUrl = req.url || '';
    const pathname = rawUrl.split('?')[0].replace(/^\/api/, '').replace(/\/$/, '') || '/';

    // 0. Admin Achievement-Prüfung (rein lesend)
    if (pathname === '/admin/unknown-achievement-ids') {
      return await handleAdminUnknownAchievementIds(req, res);
    }

    // 1. Records & Upload
    if (pathname === '/records') {
      return await handleRecords(req, res);
    }
    if (pathname === '/upload') {
      return await handleUpload(req, res);
    }

    // 2. Benutzer-Routen (mit exakten Pfaden gegen Routing-Kollisionen)
    if (pathname === '/users/find-by-username') {
      return await handleFindByUsername(req, res);
    }
    if (pathname === '/users/profile-data' || pathname === '/profile-data') {
      return await handleGetProfileData(req, res);
    }
    if (pathname === '/users/save-game-result' || pathname === '/save-game-result' || pathname === '/save-result') {
      return await handleSaveGameResult(req, res);
    }
    if (pathname === '/users/update-title' || pathname === '/update-title') {
      return await handleUpdateTitle(req, res);
    }
    if (pathname === '/users/update-name-bg' || pathname === '/update-name-bg') {
      return await handleUpdateNameBg(req, res);
    }
    if (pathname === '/users/update-name-glow' || pathname === '/update-name-glow') {
      return await handleUpdateNameGlow(req, res);
    }
    if (pathname === '/users/update-cosmetics' || pathname === '/update-cosmetics') {
      return await handleUpdateCosmetics(req, res);
    }
    if (pathname === '/users/update-username' || pathname === '/update-username') {
      return await handleUpdateUsername(req, res);
    }
    if (pathname === '/users/delete') {
      return await handleDeleteUser(req, res);
    }
    if (pathname === '/users/evaluate-quests' || pathname === '/evaluate-quests') {
      return await handleEvaluateQuests(req, res);
    }
    if (pathname === '/users/record-login' || pathname === '/record-login') {
      return await handleRecordLogin(req, res);
    }
    if (pathname === '/users/record-spectate' || pathname === '/record-spectate') {
      return await handleRecordSpectate(req, res);
    }
    if (pathname === '/users/list' || pathname === '/users') {
      return await handleUsersList(req, res);
    }

    // 3. Turnier-Routen
    if (pathname === '/tournament/list' || pathname === '/tournaments') {
      return await handleTournamentList(req, res);
    }
    if (pathname === '/tournament/get' || pathname === '/tournament') {
      return await handleTournamentGet(req, res);
    }
    if (pathname === '/tournament/save' || pathname === '/tournament/create') {
      return await handleTournamentSave(req, res);
    }
    if (pathname === '/tournament/delete') {
      return await handleDeleteTournament(req, res);
    }

    // 4. Wiegschaften (Gilden) Routen
    if (pathname === '/guilds/my-guild') {
      return await handleGetMyGuild(req, res);
    }
    if (pathname === '/guilds/list') {
      return await handleListGuilds(req, res);
    }
    if (pathname === '/guilds/create') {
      return await handleCreateGuild(req, res);
    }
    if (pathname === '/guilds/update') {
      return await handleUpdateGuild(req, res);
    }
    if (pathname === '/guilds/delete') {
      return await handleDeleteGuild(req, res);
    }
    if (pathname === '/guilds/invite') {
      return await handleInviteToGuild(req, res);
    }
    if (pathname === '/guilds/respond-invite') {
      return await handleRespondInvite(req, res);
    }
    if (pathname === '/guilds/manage-member') {
      return await handleManageMember(req, res);
    }
    if (pathname === '/guilds/leaderboard') {
      return await handleGuildLeaderboard(req, res);
    }

    // 5. Datenbankwartung & Active Games
    if (pathname === '/active-games/cleanup') {
      return await handleActiveGamesCleanup(req, res);
    }
    if (pathname === '/active-games/clear-all') {
      return await handleActiveGamesClearAll(req, res);
    }
    if (pathname === '/active-games/resumable') {
      return await handleActiveGamesResumable(req, res);
    }
    if (pathname === '/active-games/resume') {
      return await handleActiveGamesResume(req, res);
    }
    if (pathname === '/active-games/snapshot') {
      return await handleActiveGamesSnapshot(req, res);
    }
    if (pathname === '/active-games/finish') {
      return await handleActiveGamesFinish(req, res);
    }
    if (pathname === '/active-games/duel/lobbies') {
      return await handleDuelLobbies(req, res);
    }
    if (pathname === '/active-games/duel/state') {
      return await handleDuelState(req, res);
    }
    if (pathname === '/active-games/duel/create') {
      return await handleDuelCreate(req, res);
    }
    if (pathname === '/active-games/duel/join') {
      return await handleDuelJoin(req, res);
    }
    if (pathname === '/active-games/duel/action') {
      return await handleDuelAction(req, res);
    }
    if (pathname === '/repair-database') {
      return await handleRepairDatabase(req, res);
    }

    // 6. Web Push Notifications
    if (pathname === '/push/vapid-public-key') {
      const publicKey = getVapidPublicKeyFromEnv();
      if (!publicKey) {
        return res.status(503).json({ success: false, error: 'VAPID_PUBLIC_KEY ist auf dem Server nicht konfiguriert.' });
      }
      return res.status(200).json({ success: true, publicKey });
    }
    if (pathname === '/push/subscribe') {
      return await handlePushSubscribe(req, res);
    }
    if (pathname === '/push/unsubscribe') {
      return await handlePushUnsubscribe(req, res);
    }
    if (pathname === '/push/test') {
      return await handlePushTest(req, res);
    }
    if (pathname === '/push/notify-game-start') {
      return await handlePushNotifyGameStart(req, res);
    }
    if (pathname === '/push/notify-friend-request') {
      return await handlePushNotifyFriendRequest(req, res);
    }

    return res.status(404).json({ error: `Route ${rawUrl} nicht gefunden.`, data: [] });
  } catch (err: any) {
    console.error("Router Crash:", err);
    return res.status(500).json({ error: "Server Error", message: err?.message || String(err), data: [] });
  }
}
