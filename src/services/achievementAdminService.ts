import { MASTER_ACHIEVEMENTS_DEFINITIONS } from '../achievementsData';

export type AchievementRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type AchievementCategory =
  | 'precision'
  | 'penalty'
  | 'special'
  | 'progress'
  | 'result'
  | 'announcement'
  | 'speed'
  | 'team'
  | 'tournament'
  | 'duel';

export interface AdminAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
  condition: string;
  category: AchievementCategory;
  categoryLabel: string;
  earnedTogether?: boolean;
}

export interface UnknownDbAchievementEntry {
  id: string;
  count: number;
}

export const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  precision: '🎯 Präzision',
  penalty: '🪨 Strafen',
  special: '✨ Spezial',
  progress: '📈 Verlauf',
  result: '🏆 Ergebnis',
  announcement: '🔮 Ansage',
  speed: '⚡ Speedwiegen',
  team: '👥 Teamwiegen',
  tournament: '🥇 Turnier',
  duel: '⚔️ 1v1-Duell',
};

export const RARITY_LABELS: Record<AchievementRarity, string> = {
  common: 'Gewöhnlich',
  uncommon: 'Ungewöhnlich',
  rare: 'Selten',
  epic: 'Episch',
  legendary: 'Legendär',
};

// Trigger-Bedingungen & Kategorien je Achievement-ID (Titel, Beschreibung, Icon, Rarität & earnedTogether kommen ausschließlich aus MASTER_ACHIEVEMENTS_DEFINITIONS)
const ADMIN_ACHIEVEMENT_METADATA: Record<string, { category: AchievementCategory; condition: string }> = {
  // --- Präzision ---
  sharpshooter: { category: 'precision', condition: 'streak(dist < 5g) >= 3' },
  bullseye_king: { category: 'precision', condition: 'count(dist == 0g) >= 3' },
  millimeter: { category: 'precision', condition: 'end_of_game && !isDisqualified && official_avg_dist(!isFinal) < 3.5g' },
  perfect_balance: { category: 'precision', condition: 'end_of_game && !isDisqualified && all_rounds(dist == 0g)' },
  drop_by_drop: { category: 'precision', condition: 'end_of_game && !isDisqualified && all_rounds(dist <= 5g)' },
  perfectionist: { category: 'precision', condition: 'end_of_game && schnaepse == 0 && !isDisqualified' },
  poker_face: { category: 'precision', condition: 'consecutive_rounds(max(dist) - min(dist) <= 1g) == 3' },
  blitzstart: { category: 'precision', condition: 'round[0].dist == 0g' },
  double_hit: { category: 'precision', condition: 'consecutive_rounds(dist == 0g) >= 2' },

  // --- Straf-Achievements ---
  lead_hand: { category: 'penalty', condition: 'all_rounds(isMaxDistInRound == true)' },
  schnaepse_king: { category: 'penalty', condition: 'end_of_game && max(schnaepse) in game' },
  catastrophe: { category: 'penalty', condition: 'any_round(dist > 35g)' },
  consistently_bad: { category: 'penalty', condition: 'all_rounds(dist >= 15g && dist <= 25g)' },
  unlucky_bird: { category: 'penalty', condition: 'schnaepse >= 5 && all_rounds(!isMaxDistInRound)' },
  eternal_second: { category: 'penalty', condition: 'all_rounds(isSecondMinDistInRound == true)' },

  // --- Spezial-Achievements ---
  twins: { category: 'special', condition: 'count_rounds_with_any_match(player.weight == other.weight) >= 3' },
  doppelganger: { category: 'special', condition: 'same_pair_rounds(playerA.weight == playerB.weight) >= 3' },
  schnapps_hunter: { category: 'special', condition: 'count(weight in [11,22,33,44,55,66,77,88,99,...]) >= 2' },
  triple_seven: { category: 'special', condition: 'any_round(weight == 77g)' },
  mirror_number: { category: 'special', condition: 'reverse_digits(weightA) == weightB && weightA != weightB' },
  round_number: { category: 'special', condition: 'any_round(weight in [100, 200, 300])' },
  so_close: { category: 'special', condition: 'count(dist == 1g) >= 2' },
  near_death: { category: 'special', condition: 'any_round(dist == 49g)' },
  outsider: { category: 'special', condition: 'all_rounds(min_diff_to_others >= 10g)' },
  shadow: { category: 'special', condition: 'all_rounds(abs(weightA - weightB) <= 2g)' },
  six_seven: { category: 'special', condition: 'any_round(weight == 67g)' },
  four_twenty: { category: 'special', condition: 'any_round(weight == 420g)' },
  sixty_nine: { category: 'special', condition: 'any_round(weight == 69g)' },
  standard_robin_hood: { category: 'special', condition: '!isFinal && dist == 0g && exists_other(weight == my.weight)' },

  // --- Verlaufs-Achievements ---
  rising_star: { category: 'progress', condition: 'strictly_decreasing(dist) && rounds >= 2' },
  falling_star: { category: 'progress', condition: 'strictly_increasing(dist) && rounds >= 2' },
  rollercoaster: { category: 'progress', condition: 'alternating(isMinDist, isMaxDist) >= 4' },
  sandbagging: { category: 'progress', condition: 'first_3_rounds(isMaxDist) && official_avg_dist(!isFinal) < 5.0g' },
  small_straight: { category: 'progress', condition: 'consecutive_rounds(step == +1g || step == -1g, length == 3)' },
  large_straight: { category: 'progress', condition: 'consecutive_rounds(step == +1g || step == -1g, length == 5)' },
  prime_master: { category: 'progress', condition: 'end_of_game && all_rounds(is_prime(dist) && dist >= 2) && rounds >= 2' },
  even_line: { category: 'progress', condition: 'end_of_game && all_rounds(dist % 2 == 0) && rounds >= 2' },
  odd_track: { category: 'progress', condition: 'end_of_game && all_rounds(dist % 2 == 1) && rounds >= 2' },
  zigzag_course: { category: 'progress', condition: 'end_of_game && all_rounds_alternating_parity(dist) && rounds >= 3' },
  five_rhythm: { category: 'progress', condition: 'end_of_game && all_rounds(dist % 5 == 0) && rounds >= 2' },
  standard_blauer_panzer: { category: 'progress', condition: 'round >= 2 && streak_rank1_before >= 3 && currRank >= 2' },
  standard_roter_panzer: { category: 'progress', condition: 'round >= 2 && streak_same_rank_before >= 4 && currRank >= prevRank + 1' },
  standard_gruener_panzer: { category: 'progress', condition: 'round >= 2 && streak_same_rank_before >= 2 && currRank - prevRank >= 2' },
  standard_banane: { category: 'progress', condition: 'round >= 2 && pursuer_streak_at(myRank+1) >= 2 && pursuer_dropped && currRank <= prevRank' },
  standard_power_stern: { category: 'progress', condition: 'round >= 2 && same_rank_as_dropping_player(other.currRank == my.currRank && other.currRank >= other.prevRank + 1)' },
  standard_blitz: { category: 'progress', condition: 'round >= 2 && only_climber_in_round(climbers.length == 1 && myRank < prevRank)' },
  standard_pilz: { category: 'progress', condition: 'round >= 2 && prevRank - currRank >= 2' },
  standard_bullet_bill: { category: 'progress', condition: 'round >= 2 && prevRank >= 4 && currRank == 1' },
  standard_drei_gruene_panzer: { category: 'progress', condition: 'round >= 2 && players >= 3 && currRank == prevRank && currRank > 1 && currRank < lastRank && aboveChanged && belowChanged' },

  // --- Ergebnis-Achievements ---
  lucky_loser: { category: 'result', condition: 'end_of_game && schnaepse == max(schnaepse) && official_total_score == min(official_total_score)' },
  comeback: { category: 'result', condition: 'end_of_game && rank_after_round_1 == last && official_final_rank == 1' },
  equilibrium: { category: 'result', condition: 'all_players_all_rounds(dist < 5.0g)' },
  standard_11_meter: { category: 'result', condition: 'end_of_game && !isDisqualified && exists_other(other.avg == my.avg && other.schnaepse != my.schnaepse)' },
  standard_golden_goal: { category: 'result', condition: 'end_of_game && !isDisqualified && exists_other(other.avg == my.avg && other.schnaepse == my.schnaepse)' },
  standard_ballkuenstler: { category: 'result', condition: 'end_of_game && !isDisqualified && exists_other(other.total == my.total && other.avg != my.avg && other.schnaepse != my.schnaepse)' },
  monthly_standard_win_01: { category: 'result', condition: 'mode == standard && isWin && month == 01 (Europe/Berlin)' },
  monthly_standard_win_02: { category: 'result', condition: 'mode == standard && isWin && month == 02 (Europe/Berlin)' },
  monthly_standard_win_03: { category: 'result', condition: 'mode == standard && isWin && month == 03 (Europe/Berlin)' },
  monthly_standard_win_04: { category: 'result', condition: 'mode == standard && isWin && month == 04 (Europe/Berlin)' },
  monthly_standard_win_05: { category: 'result', condition: 'mode == standard && isWin && month == 05 (Europe/Berlin)' },
  monthly_standard_win_06: { category: 'result', condition: 'mode == standard && isWin && month == 06 (Europe/Berlin)' },
  monthly_standard_win_07: { category: 'result', condition: 'mode == standard && isWin && month == 07 (Europe/Berlin)' },
  monthly_standard_win_08: { category: 'result', condition: 'mode == standard && isWin && month == 08 (Europe/Berlin)' },
  monthly_standard_win_09: { category: 'result', condition: 'mode == standard && isWin && month == 09 (Europe/Berlin)' },
  monthly_standard_win_10: { category: 'result', condition: 'mode == standard && isWin && month == 10 (Europe/Berlin)' },
  monthly_standard_win_11: { category: 'result', condition: 'mode == standard && isWin && month == 11 (Europe/Berlin)' },
  monthly_standard_win_12: { category: 'result', condition: 'mode == standard && isWin && month == 12 (Europe/Berlin)' },

  // --- Ansage-Achievements ---
  prophet: { category: 'announcement', condition: 'is_announcer && !isFinal && abs(weight - target) == 0g' },
  strategist: { category: 'announcement', condition: 'is_announcer && !isFinal && other_player(dist == 0g)' },
  calculator: { category: 'announcement', condition: 'isFinal && abs(weight - individualTarget) == 0g' },
  thirsty: { category: 'announcement', condition: 'any_round(weight < target - 20g)' },
  guzzler: { category: 'announcement', condition: 'all_rounds(weight < target)' },
  standard_old_reliable: { category: 'announcement', condition: 'is_announcer && !isFinal && targetWeight == 480g (max 1x per game)' },
  standard_netz: { category: 'announcement', condition: 'round == 1 && is_announcer && !isFinal && dist >= maxDistInRound' },
  standard_aufschlag_ass: { category: 'announcement', condition: 'round == 1 && is_announcer && !isFinal && dist <= minDistInRound' },
  standard_bogey: { category: 'announcement', condition: 'round >= 2 && is_announcer && !isFinal && dist >= maxDistInRound' },
  standard_double_bogey: { category: 'announcement', condition: 'every 2x standard_bogey in the same game' },
  standard_par: { category: 'announcement', condition: 'is_announcer && !isFinal && abs(weight - target) == 5g' },
  standard_birdie: { category: 'announcement', condition: 'is_announcer && !isFinal && abs(weight - target) == 3g' },
  standard_albatross: { category: 'announcement', condition: 'is_announcer && !isFinal && abs(weight - target) == 1g' },
  standard_hole_in_one: { category: 'announcement', condition: 'is_announcer && !isFinal && abs(weight - target) == 0g && (isSchnappszahl(target) || target % 100 == 0)' },
  standard_schnappsfalle: { category: 'announcement', condition: 'is_announcer && !isFinal && adjacentSchnappszahl(target) !== null' },
  standard_fallenkarte_aktiviert: { category: 'announcement', condition: 'is_announcer && !isFinal && S = adjacentSchnappszahl(target) && exists_other(weight == S)' },
  standard_ins_eigene_loch_gefallen: { category: 'announcement', condition: 'is_announcer && !isFinal && S = adjacentSchnappszahl(target) && announcer.weight == S' },
  standard_doppelschnappsfalle: { category: 'announcement', condition: 'is_announcer && !isFinal && isSchnappszahl(target)' },
  standard_vorsichtiger_schluck: { category: 'announcement', condition: 'is_announcer && !isFinal && target <= maxTarget && (maxTarget - target) < 10' },
  standard_eine_gosch_voll: { category: 'announcement', condition: 'is_announcer && !isFinal && target >= minTarget && (target - minTarget) < 10' },

  // --- Speedwiegen Achievements ---
  speed_blitzpraezise: { category: 'speed', condition: 'speed: avg_dist < 3.0g && total_time < 90s' },
  speed_zeitlos: { category: 'speed', condition: 'speed: all_stages(dist < 2.0g)' },
  speed_stufenmeister: { category: 'speed', condition: 'speed: monotonic_decreasing(dist)' },
  speed_steigerungsmeister: { category: 'speed', condition: 'speed: strictly_decreasing(dist)' },
  speed_nullsumme: { category: 'speed', condition: 'speed: count(dist == 0g) >= 2' },
  speed_roboter: { category: 'speed', condition: 'speed: all_stages(dist < 3.0g)' },
  speed_speedstar: { category: 'speed', condition: 'speed: total_time < 60s' },
  speed_hastig: { category: 'speed', condition: 'speed: total_time < 50s' },
  speed_gemuetlich: { category: 'speed', condition: 'speed: total_time > 150s && avg_dist < 5.0g' },
  speed_warmup: { category: 'speed', condition: 'speed: stage[0] == unique_max_dist && stage[last] == unique_min_dist' },
  speed_kaltstart: { category: 'speed', condition: 'speed: stage[0] == unique_min_dist && stage[last] == unique_max_dist' },
  speed_spiegellaeufer: { category: 'speed', condition: 'speed: consecutive_mirror(dist[i], dist[i+1])' },
  speed_gleichlauf: { category: 'speed', condition: 'speed: all_stages(dist == dist[0])' },
  speed_schnappsstufe: { category: 'speed', condition: 'speed: count(dist in [11,22,33,...]) >= 2' },
  speed_maxattack: { category: 'speed', condition: 'speed: all_stages(dist == 0g)' },
  speed_small_straight: { category: 'speed', condition: 'speed: consecutive_stages(step == +1g || step == -1g, length == 3)' },
  speed_large_straight: { category: 'speed', condition: 'speed: consecutive_stages(step == +1g || step == -1g, length == 5)' },
  speed_superstart: { category: 'speed', condition: 'speed: stage[0].dist == 0g' },
  speed_oedipus: { category: 'speed', condition: 'speed: all_stages(is_prime(dist) && dist >= 2) && stages >= 2' },
  speed_bleib_gerade: { category: 'speed', condition: 'speed: all_stages(dist % 2 == 0) && stages >= 2' },
  speed_ungerade_bahn: { category: 'speed', condition: 'speed: all_stages(dist % 2 == 1) && stages >= 2' },
  speed_schlangenlinie: { category: 'speed', condition: 'speed: all_stages_alternating_parity(dist) && stages >= 3' },
  speed_turbo_achterbahnspeed: { category: 'speed', condition: 'speed: stages >= 3 && direction_changes(dist) >= 3' },
  speed_fuenfer_takt: { category: 'speed', condition: 'speed: all_stages(dist % 5 == 0) && stages >= 2' },
  speed_doppel_null: { category: 'speed', condition: 'speed: consecutive_stages(dist[i] == 0g && dist[i+1] == 0g)' },

  // --- Teamwiegen Achievements ---
  team_traumteam: { category: 'team', condition: 'team: all_members_in_round(dist < 5.0g)' },
  team_perfekt: { category: 'team', condition: 'team: round_total_dist == 0g' },
  team_ausgleich: { category: 'team', condition: 'team: !isFinal && last_member_brings_team_round_dist == 0g (nur ausgleichendes Mitglied)' },
  team_synchron: { category: 'team', condition: 'team: all_members_in_round(weight !== undefined && weight == weight[0])' },
  team_rueckendeckung: { category: 'team', condition: 'team: any_member(dist > 20g) && team_dist == 0g' },
  team_taktiker: { category: 'team', condition: 'team: end_of_game && team_won && never_had_lowest_single_dist' },
  team_underdog: { category: 'team', condition: 'team: end_of_game(incl_final) && halftime_points == max && final_rank == 1' },
  team_champions: { category: 'team', condition: 'team: end_of_game && all_rounds(abs(team_dist - avg_dist) <= 5.0g)' },
  team_nerven: { category: 'team', condition: 'team: end_of_game(incl_final) && points_before_final == max && final_rank == 1' },
  team_schnapps: { category: 'team', condition: 'team: consecutive_schnapps(team_dist) >= 2' },
  team_spiegel: { category: 'team', condition: 'team: reverse_digits(teamA_dist) == teamB_dist' },
  team_gleichstand: { category: 'team', condition: 'team: consecutive_ties_with_other_team >= 3' },
  team_unschlagbar: { category: 'team', condition: 'team: end_of_game && total_schnaepse == 0' },
  team_pechvoegel: { category: 'team', condition: 'team: count(schnapps_penalty) >= 3' },

  // --- Turnier Achievements ---
  tournament_gold: { category: 'tournament', condition: 'tournament: final_table_rank == 1' },
  tournament_silver: { category: 'tournament', condition: 'tournament: final_table_rank == 2' },
  tournament_bronze: { category: 'tournament', condition: 'tournament: final_table_rank == 3' },
  tournament_second_chance_finalist: { category: 'tournament', condition: 'tournament: qualified_via_second_chance' },
  tournament_second_chance_winner: { category: 'tournament', condition: 'tournament: was_second_chance && final_rank == 1' },
  tournament_schnapskoenig: { category: 'tournament', condition: 'tournament: max(total_schnaepse)' },
  tournament_best_avg: { category: 'tournament', condition: 'tournament: min(overall_avg_dist)' },
  tournament_avg_better_than_rank: { category: 'tournament', condition: 'tournament: best_avg && final_rank > 4' },
  tournament_tischkoenig: { category: 'tournament', condition: 'tournament: min(preliminary_total_score)' },
  tournament_sauber: { category: 'tournament', condition: 'tournament: in_final && tournament_schnaepse == 0' },
  tournament_eiserner_wille: { category: 'tournament', condition: 'tournament: was_second_chance && final_rank <= 3' },
  tournament_durchstarter: { category: 'tournament', condition: 'tournament: final_avg_dist < preliminary_avg_dist' },
  tournament_konstanz: { category: 'tournament', condition: 'tournament: in_final && all_tables(avg_dist < 15.0g)' },
  tournament_streber: { category: 'tournament', condition: 'tournament: preliminary_rank == 1 && final_table_rank == 1' },
  tournament_dominator: { category: 'tournament', condition: 'tournament: preliminary_lead >= 10.0g' },
  tournament_marathon: { category: 'tournament', condition: 'tournament: played_tables >= 3 (Vorrunde, 2nd Chance, Finale)' },
  tournament_pechvogel: { category: 'tournament', condition: 'tournament: min(final_avg_dist) && final_rank > 1' },
  tournament_stehauf: { category: 'tournament', condition: 'tournament: preliminary_rank == last && final_rank < last' },
  tournament_minimalist: { category: 'tournament', condition: 'tournament: final_rank == 4' },
};

export function inferAchievementCategory(id: string): AchievementCategory {
  if (id.startsWith('duel_')) return 'duel';
  if (id.startsWith('speed_')) return 'speed';
  if (id.startsWith('team_')) return 'team';
  if (id.startsWith('tournament_')) return 'tournament';
  return 'precision';
}

// Katalog direkt über Verweisung aus MASTER_ACHIEVEMENTS_DEFINITIONS erzeugt (Single Source of Truth)
export const DEFAULT_ACHIEVEMENTS_CATALOG: AdminAchievement[] = MASTER_ACHIEVEMENTS_DEFINITIONS.map((def) => {
  const meta = ADMIN_ACHIEVEMENT_METADATA[def.id] || {
    category: inferAchievementCategory(def.id),
    condition: def.description,
  };
  return {
    id: def.id,
    title: def.title,
    description: def.description,
    icon: def.icon,
    rarity: def.rarity,
    ...(def.earnedTogether ? { earnedTogether: true } : {}),
    category: meta.category,
    categoryLabel: CATEGORY_LABELS[meta.category],
    condition: meta.condition,
  };
});

/**
 * Rein lesend: Gibt alle Achievements ausschließlich aus MASTER_ACHIEVEMENTS_DEFINITIONS zurück.
 * Alte localStorage-Einträge (bundeswiega_custom_achievements_v1) werden bewusst ignoriert.
 */
export function loadAdminAchievements(): AdminAchievement[] {
  return DEFAULT_ACHIEVEMENTS_CATALOG;
}

/**
 * Lädt rein lesend alle achievement_ids aus public.achievements, die nicht im Code-Katalog stehen.
 */
export async function fetchUnknownDatabaseAchievementIds(accessToken?: string): Promise<{
  success: boolean;
  totalRows?: number;
  unknownIds?: UnknownDbAchievementEntry[];
  error?: string;
}> {
  try {
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    const res = await fetch('/api/admin/unknown-achievement-ids', {
      method: 'GET',
      headers,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        error: json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      totalRows: typeof json.totalRows === 'number' ? json.totalRows : 0,
      unknownIds: Array.isArray(json.unknownIds) ? json.unknownIds : [],
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || String(err),
    };
  }
}

/**
 * Gibt Styling-Klassen für Raritäts-Badges zurück.
 */
export function getRarityBadgeProps(rarity: AchievementRarity): {
  label: string;
  badgeClass: string;
  dotColor: string;
} {
  switch (rarity) {
    case 'common':
      return {
        label: 'Gewöhnlich',
        badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600',
        dotColor: 'bg-slate-400',
      };
    case 'uncommon':
      return {
        label: 'Ungewöhnlich',
        badgeClass: 'bg-emerald-900/40 text-emerald-300 border-emerald-500/50',
        dotColor: 'bg-emerald-400',
      };
    case 'rare':
      return {
        label: 'Selten',
        badgeClass: 'bg-blue-900/40 text-blue-300 border-blue-500/50',
        dotColor: 'bg-blue-400',
      };
    case 'epic':
      return {
        label: 'Episch',
        badgeClass: 'bg-purple-900/40 text-purple-300 border-purple-500/50',
        dotColor: 'bg-purple-400',
      };
    case 'legendary':
      return {
        label: 'Legendär',
        badgeClass: 'bg-amber-900/40 text-amber-300 border-amber-500/60 shadow-[0_0_8px_rgba(245,158,11,0.25)]',
        dotColor: 'bg-amber-400',
      };
  }
}
