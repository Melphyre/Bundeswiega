import { calculateLevelFromXp } from './levelSystem';
import { supabase as defaultClient } from '../supabaseClient';
import { normalizeGameMode } from './gameModeUtils';
import { isActiveSurfaceTheme } from './surfaceUnlockUtils';

export interface QuestDefinition {
  id: string;
  level: number;
  title: string;
  description?: string;
  xpReward: number;
  titleReward?: string;
  colorReward?: string;
  animationReward?: string; // Neu: Entkoppelte Animation (Namenskärtchen)
  rewardTargetType?: 'nametag_frame' | 'avatar_frame' | 'both_frames' | 'column_bg' | 'table_row_bg';
  surfaceAnimationReward?: string; // z. B. '#carbon' für Spalte/Tabelle (ohne Nametag-Leak)
  nametagFrameReward?: string;
  avatarFrameReward?: string;
  rewardDescription?: string;
  metric: 
    | 'profile_pic' 
    | 'games_count' 
    | 'avg_less_than' 
    | 'avg_greater_than'
    | 'total_less_than' 
    | 'total_greater_than'
    | 'score_less_than'
    | 'score_greater_than'
    | 'max_schnaepse'
    | 'teamwiegen_count'
    | 'tournament_count'
    | 'achievements_count'
    | 'wins_count'
    | 'perfect_hits_count'
    | 'schnapszahl_count'
    | 'same_weight_count'
    | 'hundreds_count'
    | 'exact_five_g_count'
    | 'strategist_count'
    | 'ach_67_count'
    | 'speed_avg_sub5_count'
    | 'speed_time_sub100_count'
    | 'ach_knapp_daneben_count'
    | 'ach_kopfrechner_count'
    | 'ach_scharfschuetze_count'
    | 'poker_face_count'
    | 'name_bg_customized_count'
    | 'standard_11plus_rounds_count'
    | 'close_round_no_schnaps_count'
    | 'win_max3_schnaepse_count'
    | 'streak_4_sub5g_count'
    | 'speed_sub110_avg_sub6_count'
    | 'standard_3_bullseyes_game_count'
    | 'game_3_special_weights_count'
    | 'full_cosmetic_setup_count'
    | 'full_col_cosmetic_setup_count'
    | 'win_with_table_theme_count'
    | 'standard_night_0_3_count'
    | 'daily_xp_gt_25_count'
    | 'consecutive_top3_3_count'
    | 'unique_login_days_count'
    | 'spectate_friend_games_count'
    | 'halloween_games_count'
    | 'december_games_count';
  targetValue: number;
  gameMode?: string;
  threshold?: number;
  targetCount?: number;
}

export const LEVEL_QUESTS: QuestDefinition[] = [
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
  // Neue Level-4 Quests für entkoppelte Namenshintergrund-Animationen:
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

/**
 * Ermittelt einen eindeutigen Schlüssel für ein Turnier anhand des Turniernamens.
 * Tische, Vorrunden und Finalrunden desselben Turniers (z.B. "Sommerturnier - Vorrunde",
 * "Sommerturnier - Finale", "Sommerturnier (Tisch 1)") werden auf den gemeinsamen
 * Grundnamen ("sommerturnier") normiert, sodass sie als ein einziges Turnier zählen.
 */
export function getCanonicalTournamentKey(r: any): string | null {
  if (!r) return null;

  const rawMode = String(r.game_mode || '').toLowerCase();
  const isTournament =
    r.is_tournament === true ||
    Boolean(r.tournament_id) ||
    Boolean(r.tournament_name) ||
    rawMode.includes('turnier');

  if (!isTournament) return null;

  let rawName = String(r.tournament_name || '').trim();

  // Falls kein tournament_name vorliegt, versuchen wir den Namen aus game_mode zu extrahieren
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
    
    // 1. Klammern mit Runden-/Tisch-Angaben entfernen:
    clean = clean.replace(/\s*[\(\[\{](?:vorrunde|finale|finalrunde|finaltisch|final|halbfinale|viertelfinale|second\s*chance|trostrunde|gruppe\s*[a-z0-9]+|tisch\s*\d+|table\s*\d+|runde\s*\d+)[^\)\]\}]*[\)\]\}]/gi, '');
    
    // 2. Trennzeichen (- , : /) gefolgt von Runden-/Tischangaben entfernen:
    clean = clean.replace(/\s*[-–—:/]\s*(?:vorrunde|finale|finalrunde|finaltisch|final|halbfinale|viertelfinale|second\s*chance|trostrunde|gruppe\s*[a-z0-9]+|tisch\s*\d+|table\s*\d+|runde\s*\d+)\b.*$/gi, '');
    
    // 3. Nachgestellte Wörter für Runde/Tisch entfernen:
    clean = clean.replace(/\s+\b(?:vorrunde|finale|finalrunde|finaltisch|final|halbfinale|viertelfinale|second\s*chance|trostrunde|tisch\s*\d+|table\s*\d+|runde\s*\d+)$/gi, '');
    
    // 4. Leerzeichen und Satzzeichen am Ende bereinigen
    clean = clean.replace(/[\s\-–—:/.]+$/, '').trim();

    // Falls die Bereinigung den ganzen Namen geleert hätte, Original behalten
    if (!clean) {
      clean = rawName.toLowerCase().trim();
    }

    if (clean) {
      return `name:${clean}`;
    }
  }

  // Fallback: tournament_id (falls vorhanden, z.B. turnier-uuid ohne Suffix)
  if (r.tournament_id) {
    let tid = String(r.tournament_id).trim().toLowerCase();
    tid = tid.replace(/_(?:table_\d+|final|second_chance|round_\d+|vorrunde)$/i, '');
    return `id:${tid}`;
  }

  // Fallback: Wenn mehrere Turnierspiele am selben Datum gespielt wurden, gehören sie zum selben Turnier
  const dateKey = r.date || (r.created_at ? new Date(r.created_at).toLocaleDateString('de-DE') : null);
  if (dateKey) {
    return `date:${String(dateKey).trim()}`;
  }

  return `game:${r.id || 'unknown'}`;
}

export function getQuestTarget(quest: QuestDefinition): number {
  if (quest.targetCount !== undefined) return quest.targetCount;
  if (quest.metric === 'profile_pic') return 1;
  if (quest.metric === 'games_count') return quest.targetValue;
  return 1;
}

function isTeamQuestRecord(r: any): boolean {
  if (!r) return false;
  if (r.is_team_player === true || r.is_team_member === true || r.is_team_game === true || r.isTeamGame === true || r.isTeamMode === true) {
    return true;
  }
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  return raw.includes('team');
}

function isTournamentQuestRecord(r: any): boolean {
  if (!r) return false;
  if (r.is_tournament === true || Boolean(r.tournament_id) || Boolean(r.tournament_name) || Boolean(r.tournament_table)) {
    return true;
  }
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  return raw.includes('turnier');
}

function isSpeedQuestRecord(r: any): boolean {
  if (!r) return false;
  if (isTeamQuestRecord(r) || isTournamentQuestRecord(r)) return false;
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  if (raw.includes('speed')) return true;
  if (raw.includes('standard')) return false;
  return (
    r.is_speed_mode === true ||
    r.isSpeedMode === true ||
    (r.time_seconds !== undefined && r.time_seconds !== null && Number(r.time_seconds) > 0)
  );
}

function isStandardQuestRecord(r: any): boolean {
  if (!r) return false;
  if (isTeamQuestRecord(r) || isTournamentQuestRecord(r)) return false;
  const raw = String(r.game_mode || r.mode || '').toLowerCase();
  if (raw.includes('speed') || r.is_speed_mode === true || r.isSpeedMode === true) return false;
  if (raw.includes('spectator') || raw.includes('zuschauer')) return false;
  return raw.includes('standard');
}

export function matchesQuestGameMode(r: any, targetGameMode?: string): boolean {
  if (!targetGameMode) return true;
  if (!r) return false;
  const target = targetGameMode.trim().toLowerCase();
  if (target === 'standardspiel') {
    return isStandardQuestRecord(r);
  }
  if (target === 'speedwiegen') {
    return isSpeedQuestRecord(r);
  }
  if (target.includes('team')) {
    return isTeamQuestRecord(r);
  }
  if (target.includes('turnier')) {
    return isTournamentQuestRecord(r);
  }
  return normalizeGameMode(r.game_mode || r.mode) === normalizeGameMode(targetGameMode);
}

export function getStandardTotalForQuest(r: any): number | null {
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

export function getSpeedNormalizedScoreForQuest(r: any): number | null {
  if (!r || !isSpeedQuestRecord(r)) return null;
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

export type QuestStatMetric =
  | 'perfect_hits_count'
  | 'schnapszahl_count'
  | 'same_weight_count'
  | 'hundreds_count'
  | 'exact_five_g_count'
  | 'strategist_count'
  | 'ach_67_count'
  | 'speed_avg_sub5_count'
  | 'speed_time_sub100_count'
  | 'ach_knapp_daneben_count'
  | 'ach_kopfrechner_count'
  | 'ach_scharfschuetze_count'
  | 'poker_face_count'
  | 'name_bg_customized_count'
  | 'standard_11plus_rounds_count'
  | 'close_round_no_schnaps_count'
  | 'win_max3_schnaepse_count'
  | 'streak_4_sub5g_count'
  | 'speed_sub110_avg_sub6_count'
  | 'standard_3_bullseyes_game_count'
  | 'game_3_special_weights_count'
  | 'full_cosmetic_setup_count'
  | 'full_col_cosmetic_setup_count'
  | 'win_with_table_theme_count'
  | 'standard_night_0_3_count'
  | 'daily_xp_gt_25_count'
  | 'consecutive_top3_3_count'
  | 'unique_login_days_count'
  | 'spectate_friend_games_count'
  | 'halloween_games_count'
  | 'december_games_count';

interface TimestampedQuestEvent {
  metric: string;
  amount: number;
  ts: number;
}

export function getBerlinTimeParts(ms: number): { dateKey: string; month: number; hour: number } {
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

export function hasExplicitQuestTimestamp(record: any): boolean {
  if (!record) return false;
  const iso = record.created_at || record.timestamp;
  if (!iso) return false;
  const parsed = new Date(iso).getTime();
  return !isNaN(parsed);
}

export function hasFullCosmeticSetup(profile: any, effectiveAvatarUrl?: string): boolean {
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

export function hasFullColumnCosmeticSetup(profile: any, effectiveAvatarUrl?: string): boolean {
  if (!hasFullCosmeticSetup(profile, effectiveAvatarUrl)) return false;
  return isActiveSurfaceTheme(profile?.ingame_column_theme, 'column');
}

export function recordDailyLoginClient(userId: string): void {
  if (!userId) return;
  try {
    const now = Date.now();
    const { dateKey } = getBerlinTimeParts(now);
    const key = `bundeswiega_login_days_${userId}`;
    const raw = localStorage.getItem(key);
    const list: Array<{ day: string; ts: number }> = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    if (!safeList.some(entry => entry && entry.day === dateKey)) {
      safeList.push({ day: dateKey, ts: now });
      const trimmed = safeList.length > 120 ? safeList.slice(safeList.length - 120) : safeList;
      localStorage.setItem(key, JSON.stringify(trimmed));
    }
  } catch {}
}

export function getStoredLoginDaysCount(userId: string, sinceMs?: number): number {
  if (!userId) return 0;
  try {
    const raw = localStorage.getItem(`bundeswiega_login_days_${userId}`);
    if (!raw) return 0;
    const list: Array<{ day: string; ts: number }> = JSON.parse(raw);
    if (!Array.isArray(list)) return 0;
    const uniqueDays = new Set<string>();
    const minTs = typeof sinceMs === 'number' && !isNaN(sinceMs) ? sinceMs : 0;
    for (const item of list) {
      if (item && item.day && (minTs <= 0 || (typeof item.ts === 'number' && item.ts >= minTs))) {
        uniqueDays.add(item.day);
      }
    }
    return uniqueDays.size;
  } catch {
    return 0;
  }
}

export function recordSpectatedFriendGameClient(
  userId: string,
  gameId: string
): { added: boolean; count: number } {
  if (!userId || !gameId) return { added: false, count: 0 };
  const normalizedGameId = String(gameId).trim();
  if (!normalizedGameId) return { added: false, count: 0 };
  try {
    const now = Date.now();
    const key = `bundeswiega_spectated_friend_games_${userId}`;
    const raw = localStorage.getItem(key);
    const list: Array<{ gameId: string; ts: number }> = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    const existingIds = new Set(
      safeList
        .filter(entry => entry && typeof entry.gameId === 'string' && entry.gameId.trim())
        .map(entry => entry.gameId.trim())
    );
    if (existingIds.has(normalizedGameId)) {
      return { added: false, count: existingIds.size };
    }
    safeList.push({ gameId: normalizedGameId, ts: now });
    const trimmed = safeList.length > 200 ? safeList.slice(safeList.length - 200) : safeList;
    localStorage.setItem(key, JSON.stringify(trimmed));
    return { added: true, count: existingIds.size + 1 };
  } catch {
    return { added: false, count: 0 };
  }
}

export function getStoredSpectatedFriendGamesCount(userId: string, sinceMs?: number): number {
  if (!userId) return 0;
  try {
    const raw = localStorage.getItem(`bundeswiega_spectated_friend_games_${userId}`);
    if (!raw) return 0;
    const list: Array<{ gameId: string; ts: number }> = JSON.parse(raw);
    if (!Array.isArray(list)) return 0;
    const uniqueGameIds = new Set<string>();
    const minTs = typeof sinceMs === 'number' && !isNaN(sinceMs) ? sinceMs : 0;
    for (const item of list) {
      const gid = typeof item?.gameId === 'string' ? item.gameId.trim() : '';
      if (gid && (minTs <= 0 || (typeof item.ts === 'number' && item.ts >= minTs))) {
        uniqueGameIds.add(gid);
      }
    }
    return uniqueGameIds.size;
  } catch {
    return 0;
  }
}

export function recordDailyXpClient(userId: string, xpEarned: number): void {
  if (!userId || !xpEarned || xpEarned <= 0) return;
  try {
    const now = Date.now();
    const { dateKey } = getBerlinTimeParts(now);
    const key = `bundeswiega_daily_xp_${userId}`;
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    let entries: Array<{ ts: number; xp: number }> = [];
    if (parsed && parsed.date === dateKey && Array.isArray(parsed.entries)) {
      entries = parsed.entries;
    }
    entries.push({ ts: now, xp: Number(xpEarned) });
    if (entries.length > 200) entries = entries.slice(entries.length - 200);
    localStorage.setItem(key, JSON.stringify({ date: dateKey, entries }));
  } catch {}
}

export function getStoredDailyXpSince(userId: string, sinceMs: number): number {
  if (!userId) return 0;
  try {
    const { dateKey } = getBerlinTimeParts(Date.now());
    const raw = localStorage.getItem(`bundeswiega_daily_xp_${userId}`);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.date !== dateKey || !Array.isArray(parsed.entries)) return 0;
    return parsed.entries
      .filter((e: any) => e && typeof e.ts === 'number' && e.ts >= sinceMs && Number(e.xp) > 0)
      .reduce((sum: number, e: any) => sum + Number(e.xp), 0);
  } catch {
    return 0;
  }
}

export function recordTop3OutcomeClient(userId: string, isTop3: boolean): void {
  if (!userId) return;
  try {
    const key = `bundeswiega_top3_streak_${userId}`;
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    const prevStreak = parsed && typeof parsed.streak === 'number' ? parsed.streak : 0;
    const nextStreak = isTop3 ? prevStreak + 1 : 0;
    localStorage.setItem(key, JSON.stringify({ streak: nextStreak, updatedAt: Date.now() }));
  } catch {}
}

/**
 * Parst den Zeitstempel eines Spiels oder Achievements in Epoch-Millisekunden.
 * Gibt null zurück, wenn kein gültiges Datum vorhanden ist (verhindert rückwirkende Anrechnung).
 */
export function getQuestEventTimestampMs(record: any): number | null {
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

function getStoredQuestEventList(userId: string): TimestampedQuestEvent[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(`bundeswiega_quest_events_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function getStoredQuestEventsCount(userId: string, metric: string, sinceMs: number): number {
  if (!userId) return 0;
  const events = getStoredQuestEventList(userId);
  return events
    .filter(ev => ev && ev.metric === metric && typeof ev.ts === 'number' && ev.ts >= sinceMs)
    .reduce((sum, ev) => sum + (Number(ev.amount) || 0), 0);
}

export function getStoredQuestStats(userId: string, sinceIso?: string): Record<string, number> {
  if (!userId) return {};
  try {
    if (sinceIso) {
      const sinceMs = new Date(sinceIso).getTime();
      if (isNaN(sinceMs)) return {};
      const counts: Record<string, number> = {};
      for (const ev of getStoredQuestEventList(userId)) {
        if (ev && ev.metric && typeof ev.ts === 'number' && ev.ts >= sinceMs) {
          counts[ev.metric] = (counts[ev.metric] || 0) + (Number(ev.amount) || 0);
        }
      }
      return counts;
    }
    const pendingRaw = localStorage.getItem(`bundeswiega_quest_pending_${userId}`);
    if (pendingRaw) return JSON.parse(pendingRaw);
  } catch {}
  return {};
}

export function consumePendingQuestIncrements(userId: string): Record<string, number> {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(`bundeswiega_quest_pending_${userId}`);
    localStorage.removeItem(`bundeswiega_quest_pending_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    }
  } catch {}
  return {};
}

export function clearAllPendingQuestIncrements(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('bundeswiega_quest_pending_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch {}
}

export interface UserQuestCounters {
  schnapszahl: number;
  hunderter: number;
  stratege: number;
  zwilling: number;
  exactFiveG: number;
  // Level 5 Quest-Rahmen
  ach_67: number;
  speed_avg_sub5: number;
  speed_time_sub100: number;
  ach_knapp_daneben: number;
  ach_kopfrechner: number;
  ach_scharfschuetze: number;
  pokerFace: number;
  daily_xp_gt_25: number;
  consecutive_top3_3: number;
  unique_login_days: number;
  spectate_friend_games?: number;
  halloween_games: number;
  december_games: number;
}

export function recordQuestStat(
  userId: string,
  metric: QuestStatMetric,
  amount: number = 1
): number {
  if (!userId || amount <= 0) return 0;
  try {
    const now = Date.now();
    // 1. Zeitgestempelten Event-Log für lokale Auswertung (strikt >= created_at) fortschreiben
    const events = getStoredQuestEventList(userId);
    events.push({ metric, amount, ts: now });
    const trimmed = events.length > 2000 ? events.slice(events.length - 2000) : events;
    localStorage.setItem(`bundeswiega_quest_events_${userId}`, JSON.stringify(trimmed));

    // 2. Runden-/Spiel-Inkremente nur für das laufende Spiel sammeln (wird beim Speichern verbraucht)
    const pendingRaw = localStorage.getItem(`bundeswiega_quest_pending_${userId}`);
    const pending: Record<string, number> = pendingRaw ? JSON.parse(pendingRaw) : {};
    const updatedPending = (Number(pending[metric]) || 0) + amount;
    pending[metric] = updatedPending;
    localStorage.setItem(`bundeswiega_quest_pending_${userId}`, JSON.stringify(pending));
    return updatedPending;
  } catch {}
  return 0;
}

function getEffectiveCounterForQuests(
  questIds: string[],
  target: number,
  questProgresses: any[] | undefined,
  directVal: number | undefined,
  fallbackAfterStart: (startMs: number) => number
): number {
  if (directVal !== undefined) return Number(directVal) || 0;

  if (Array.isArray(questProgresses)) {
    const matching = questProgresses.filter(qp => questIds.includes(qp.quest_id));
    // Wenn diese Quest für den Nutzer noch gar nicht existiert/freigeschaltet wurde -> strikt 0 (kein Vorausarbeiten)
    if (matching.length === 0) return 0;

    let best = 0;
    for (const qp of matching) {
      if (qp.is_completed) {
        best = Math.max(best, target);
        continue;
      }
      const stored = Number(qp.current_progress) || 0;
      const createdAtStr = qp.created_at || qp.updated_at;
      const startMs = createdAtStr ? new Date(createdAtStr).getTime() : NaN;
      const scopedFallback = !isNaN(startMs) ? fallbackAfterStart(startMs) : 0;
      best = Math.max(best, stored, scopedFallback);
    }
    return best;
  }

  return 0;
}

/**
 * Ermittelt kumulierte Zähler über mehrere Spiele für die Namensschild-Rahmenfarben und Level 5 Quest-Rahmen.
 * Zählt Ereignisse strikt erst ab `user_quest_progress.created_at`.
 */
export function getUserQuestCounters(
  userId?: string,
  questProgresses?: any[],
  myGameData?: any[],
  myAchievementsData?: any[],
  directUserQuests?: Partial<UserQuestCounters>
): UserQuestCounters {
  const filterGamesSince = (startMs: number) =>
    Array.isArray(myGameData)
      ? myGameData.filter(g => {
          const ts = getQuestEventTimestampMs(g);
          return ts !== null && ts >= startMs;
        })
      : [];

  const hasAchSince = (achIds: string[], _titles: string[], startMs: number) => {
    if (!Array.isArray(myAchievementsData)) return 0;
    return myAchievementsData.filter(a => {
      if (a.unlocked === false || a.is_unlocked === false) return false;
      const achId = String(a.achievement_id || a.id || '').trim();
      const idMatch = achId !== '' && achIds.includes(achId);
      if (!idMatch) return false;
      const ts = getQuestEventTimestampMs(a);
      return ts !== null && ts >= startMs;
    }).length;
  };

  // 1. Schnapszahl
  const schnapszahl = getEffectiveCounterForQuests(
    ['l4_lightning_animation_quest', 'l3_border_pink'],
    5,
    questProgresses,
    directUserQuests?.schnapszahl,
    (startMs) => (userId ? getStoredQuestEventsCount(userId, 'schnapszahl_count', startMs) : 0)
  );

  // 2. Hunderter
  const hunderter = getEffectiveCounterForQuests(
    ['l4_waves_animation_quest', 'l3_border_teal'],
    5,
    questProgresses,
    directUserQuests?.hunderter,
    (startMs) => (userId ? getStoredQuestEventsCount(userId, 'hundreds_count', startMs) : 0)
  );

  // 3. Stratege (target: 5)
  const stratege = getEffectiveCounterForQuests(
    ['l4_border_orange', 'l5_border_matrix'],
    5,
    questProgresses,
    directUserQuests?.stratege,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'strategist_count', startMs) : 0;
      const ach = hasAchSince(['strategist'], ['Stratege'], startMs);
      return Math.max(ev, ach);
    }
  );

  // 4. Wiegezwilling (target: 5)
  const zwilling = getEffectiveCounterForQuests(
    ['l4_snow_animation_quest', 'l4_border_purple', 'l5_border_snow'],
    5,
    questProgresses,
    directUserQuests?.zwilling,
    (startMs) => (userId ? getStoredQuestEventsCount(userId, 'same_weight_count', startMs) : 0)
  );

  // 5. Exakt 5g Abstand (target: 5)
  const exactFiveG = getEffectiveCounterForQuests(
    ['l4_border_cyan'],
    5,
    questProgresses,
    directUserQuests?.exactFiveG,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'exact_five_g_count', startMs) : 0;
      let fiveGCount = 0;
      for (const g of filterGamesSince(startMs)) {
        if (Array.isArray(g.rounds)) {
          for (const r of g.rounds) {
            const dist = typeof r.dist === 'number' ? r.dist : (typeof r.distance === 'number' ? r.distance : null);
            if (dist !== null && Math.abs(dist - 5) < 0.05) fiveGCount++;
          }
        }
      }
      return Math.max(ev, fiveGCount);
    }
  );

  // 6. ach_67: 3x Achievement 67 ("six_seven")
  const ach_67 = getEffectiveCounterForQuests(
    ['l5_border_hearts'],
    3,
    questProgresses,
    directUserQuests?.ach_67,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'ach_67_count', startMs) : 0;
      const ach = hasAchSince(['six_seven'], ['Six Seven', '67'], startMs);
      let count67 = 0;
      for (const g of filterGamesSince(startMs)) {
        if (Array.isArray(g.rounds)) {
          for (const r of g.rounds) {
            const w = typeof r.weight === 'number' ? r.weight : (typeof r.user_weight === 'number' ? r.user_weight : null);
            if (w !== null && Math.round(w) === 67) count67++;
          }
        }
      }
      return Math.max(ev, ach, count67);
    }
  );

  // 7. speed_avg_sub5: Speedwiegen 3x Avg unter 5g
  const speed_avg_sub5 = getEffectiveCounterForQuests(
    ['l5_border_flame'],
    3,
    questProgresses,
    directUserQuests?.speed_avg_sub5,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'speed_avg_sub5_count', startMs) : 0;
      const sub5Games = filterGamesSince(startMs).filter(g => {
        const mode = (g.game_mode || '').toLowerCase();
        const isSpeed = mode.includes('speed') || !!g.is_speed_mode;
        const avg = typeof g.avg === 'number' ? g.avg : (typeof g.average === 'number' ? g.average : (typeof g.average_distance === 'number' ? g.average_distance : null));
        return isSpeed && avg !== null && avg < 5.0;
      }).length;
      return Math.max(ev, sub5Games);
    }
  );

  // 8. speed_time_sub100: Speedwiegen 3x Zeit unter 100s
  const speed_time_sub100 = getEffectiveCounterForQuests(
    ['l5_border_lightning'],
    3,
    questProgresses,
    directUserQuests?.speed_time_sub100,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'speed_time_sub100_count', startMs) : 0;
      const sub100Games = filterGamesSince(startMs).filter(g => {
        const mode = (g.game_mode || '').toLowerCase();
        const isSpeed = mode.includes('speed') || !!g.is_speed_mode;
        const t = typeof g.total_time === 'number' ? g.total_time : (typeof g.time === 'number' ? g.time : (typeof g.time_seconds === 'number' ? g.time_seconds : null));
        return isSpeed && t !== null && t > 0 && t < 100;
      }).length;
      return Math.max(ev, sub100Games);
    }
  );

  // 9. ach_knapp_daneben: 5x Achievement "Knapp daneben" ("so_close")
  const ach_knapp_daneben = getEffectiveCounterForQuests(
    ['l5_border_wave'],
    5,
    questProgresses,
    directUserQuests?.ach_knapp_daneben,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'ach_knapp_daneben_count', startMs) : 0;
      const ach = hasAchSince(['so_close'], ['Knapp daneben'], startMs);
      let countClose = 0;
      for (const g of filterGamesSince(startMs)) {
        if (Array.isArray(g.rounds)) {
          for (const r of g.rounds) {
            const dist = typeof r.dist === 'number' ? r.dist : (typeof r.distance === 'number' ? r.distance : null);
            if (dist !== null && Math.abs(dist - 1) < 0.05) countClose++;
          }
        }
      }
      return Math.max(ev, ach, countClose);
    }
  );

  // 10. ach_kopfrechner: 5x Achievement "Kopfrechner" ("calculator")
  const ach_kopfrechner = getEffectiveCounterForQuests(
    ['l5_border_cyber'],
    5,
    questProgresses,
    directUserQuests?.ach_kopfrechner,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'ach_kopfrechner_count', startMs) : 0;
      const ach = hasAchSince(['calculator'], ['Kopfrechner'], startMs);
      return Math.max(ev, ach);
    }
  );

  // 11. ach_scharfschuetze: 5x Achievement "Scharfschütze" ("sharpshooter")
  const ach_scharfschuetze = getEffectiveCounterForQuests(
    ['l5_border_laser'],
    5,
    questProgresses,
    directUserQuests?.ach_scharfschuetze,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'ach_scharfschuetze_count', startMs) : 0;
      const ach = hasAchSince(['sharpshooter'], ['Scharfschütze'], startMs);
      return Math.max(ev, ach);
    }
  );

  // 12. pokerFace: 5x Achievement "Poker Face" ("poker_face")
  const pokerFace = getEffectiveCounterForQuests(
    ['l4_orange_poker_face'],
    5,
    questProgresses,
    directUserQuests?.pokerFace,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'poker_face_count', startMs) : 0;
      const ach = hasAchSince(['poker_face', 'pokerface'], ['Poker Face'], startMs);
      return Math.max(ev, ach);
    }
  );

  // 13. daily_xp_gt_25: An einem Tag > 25 XP (target: 1)
  const daily_xp_gt_25 = getEffectiveCounterForQuests(
    ['l6_frame_inferno'],
    1,
    questProgresses,
    directUserQuests?.daily_xp_gt_25,
    (startMs) => (userId && getStoredDailyXpSince(userId, startMs) > 25 ? 1 : 0)
  );

  // 14. consecutive_top3_3: 3x in Folge Top 3 (target: 3)
  const consecutive_top3_3 = getEffectiveCounterForQuests(
    ['l6_frame_surf'],
    3,
    questProgresses,
    directUserQuests?.consecutive_top3_3,
    () => 0
  );

  // 15. unique_login_days: 14 verschiedene Login-Tage (target: 14)
  const unique_login_days = getEffectiveCounterForQuests(
    ['l7_frame_sakura_rain', 'quest_login_14_days'],
    14,
    questProgresses,
    directUserQuests?.unique_login_days,
    (startMs) => (userId ? getStoredLoginDaysCount(userId, startMs) : 0)
  );

  // 15b. spectate_friend_games: 3 verschiedene Freundes-Spiele im Livestream (target: 3)
  const spectate_friend_games = getEffectiveCounterForQuests(
    ['quest_spectate_3_friend_games'],
    3,
    questProgresses,
    directUserQuests?.spectate_friend_games,
    () => (userId ? getStoredSpectatedFriendGamesCount(userId) : 0)
  );

  // 16. halloween_games: 3 Spiele 22-03 Uhr oder im Oktober (target: 3)
  const halloween_games = getEffectiveCounterForQuests(
    ['l7_frame_halloween'],
    3,
    questProgresses,
    directUserQuests?.halloween_games,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'halloween_games_count', startMs) : 0;
      const gameCnt = filterGamesSince(startMs).filter(g => {
        const ts = getQuestEventTimestampMs(g);
        if (ts === null) return false;
        const { month, hour } = getBerlinTimeParts(ts);
        if (month === 10) return true;
        return hasExplicitQuestTimestamp(g) && (hour >= 22 || hour < 3);
      }).length;
      return Math.max(ev, gameCnt);
    }
  );

  // 17. december_games: Spiele im Dezember (Europe/Berlin, month === 12) ab Aktivierung
  const december_games = getEffectiveCounterForQuests(
    ['season_dec_fir_nametag_3', 'season_dec_fir_frame_5', 'season_dec_fir_column_7', 'season_dec_fir_tablerow_9'],
    9,
    questProgresses,
    directUserQuests?.december_games,
    (startMs) => {
      const ev = userId ? getStoredQuestEventsCount(userId, 'december_games_count', startMs) : 0;
      const gameCnt = filterGamesSince(startMs).filter(g => {
        const ts = getQuestEventTimestampMs(g);
        if (ts === null) return false;
        const { month } = getBerlinTimeParts(ts);
        return month === 12;
      }).length;
      return Math.max(ev, gameCnt);
    }
  );

  return {
    schnapszahl,
    hunderter,
    stratege,
    zwilling,
    exactFiveG,
    ach_67,
    speed_avg_sub5,
    speed_time_sub100,
    ach_knapp_daneben,
    ach_kopfrechner,
    ach_scharfschuetze,
    pokerFace,
    daily_xp_gt_25,
    consecutive_top3_3,
    unique_login_days,
    spectate_friend_games,
    halloween_games,
    december_games
  };
}

export async function processQuestsForUser(userId: string, customClient?: any) {
  if (!userId) return;

  const db = customClient || defaultClient;
  if (!db) return;

  try {
    let profile: any = null;
    try {
      const { data } = await db
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      profile = data;
    } catch (profErr) {
      console.warn('Could not select * from profiles in questEvaluator:', profErr);
    }

    let userLevel = profile ? Number(profile.level) || 1 : 1;
    let effectiveAvatarUrl = profile?.avatar_url || profile?.image_url || '';

    if (!effectiveAvatarUrl || effectiveAvatarUrl.includes('unknown.svg')) {
      try {
        if (db.auth?.getUser) {
          const { data: authData } = await db.auth.getUser();
          if (authData?.user?.id === userId && authData.user.user_metadata?.avatar_url) {
            effectiveAvatarUrl = authData.user.user_metadata.avatar_url;
          }
        }
      } catch {}

      try {
        if (db.auth?.admin?.getUserById) {
          const { data: adminAuthData } = await db.auth.admin.getUserById(userId);
          if (adminAuthData?.user?.user_metadata?.avatar_url) {
            effectiveAvatarUrl = adminAuthData.user.user_metadata.avatar_url;
          }
        }
      } catch {}
    }

    if (effectiveAvatarUrl && !effectiveAvatarUrl.includes('unknown.svg') && profile && !profile.avatar_url) {
      try {
        await db.from('profiles').update({ avatar_url: effectiveAvatarUrl }).eq('id', userId);
      } catch {}
    }

    let safeResults: any[] = [];
    try {
      const { data: results } = await db
        .from('game_results')
        .select('*')
        .eq('user_id', userId);
      if (Array.isArray(results)) {
        safeResults = [...results];
      }
    } catch {}

    let teamGameIds: string[] = [];
    try {
      const { data: teamPlayers } = await db
        .from('teamwiegen_players')
        .select('game_id')
        .eq('user_id', userId);

      teamGameIds = (teamPlayers || []).map((t: any) => t.game_id).filter(Boolean);

      if (teamGameIds.length > 0) {
        const { data: teamGames } = await db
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
              if (existing) {
                existing.is_team_player = true;
              }
            }
          }
        }
      }
    } catch {}

    // Doppelte Spiel-IDs bereinigen, damit kein Spiel doppelt gewertet wird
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

    let questProgress: any[] = [];
    try {
      const { data: qpData } = await db
        .from('user_quest_progress')
        .select('*')
        .eq('user_id', userId);
      if (Array.isArray(qpData)) {
        questProgress = qpData;
      }
    } catch {}

    let existingTitles: any[] = [];
    try {
      const { data: tData } = await db
        .from('user_titles')
        .select('title')
        .eq('user_id', userId);
      if (Array.isArray(tData)) {
        existingTitles = tData;
      }
    } catch {}

    const completedQuestIds = new Set(questProgress.filter((qp: any) => qp.is_completed).map((qp: any) => qp.quest_id));
    const unlockedTitles = new Set(existingTitles.map((t: any) => t.title));
    
    let userAchRows: Array<{ achievement_id: string; created_at?: string | null }> = [];
    try {
      const { data: achData } = await db
        .from('achievements')
        .select('achievement_id, created_at')
        .eq('user_id', userId);
      if (Array.isArray(achData)) {
        userAchRows = achData;
      }
    } catch {}

    const questProgressMap = new Map<string, any>();
    questProgress.forEach((qp: any) => {
      if (qp?.quest_id) {
        questProgressMap.set(qp.quest_id, qp);
      }
    });

    const availableQuests = LEVEL_QUESTS.filter(q => q.level <= userLevel && !completedQuestIds.has(q.id));

    let bonusXpEarned = 0;
    const nowIso = new Date().toISOString();

    for (const q of availableQuests) {
      const existingProgressObj = questProgressMap.get(q.id);
      const targetCount = getQuestTarget(q);

      if (!existingProgressObj) {
        // Neu freigeschaltete Quest initialisieren -> startet strikt bei 0 (kein Vorausarbeiten),
        // Ausnahme: l1_profile_pic (Zustandsprüfung ob Profilbild bereits existiert)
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
          (q.metric === 'full_cosmetic_setup_count' && hasFullCosmeticSetup(profile, effectiveAvatarUrl))
            ? 1
            : 0;
        const initialCompleted = initialProgress >= targetCount;

        try {
          await db.from('user_quest_progress').upsert({
            user_id: userId,
            quest_id: q.id,
            current_progress: Math.min(initialProgress, targetCount),
            is_completed: initialCompleted,
            completed_at: initialCompleted ? nowIso : null,
            created_at: nowIso,
            updated_at: nowIso
          }, { onConflict: 'user_id,quest_id' });
        } catch (err) {
          console.warn('Could not initialize quest progress:', err);
        }

        if (initialCompleted) {
          bonusXpEarned += q.xpReward;
          completedQuestIds.add(q.id);
          if (q.animationReward) {
            try {
              const storedP = localStorage.getItem(`bundeswiega_user_unlocked_patterns_${userId}`);
              const unlockedPatterns: string[] = storedP ? JSON.parse(storedP) : [];
              if (!unlockedPatterns.includes(q.animationReward)) {
                unlockedPatterns.push(q.animationReward);
                localStorage.setItem(`bundeswiega_user_unlocked_patterns_${userId}`, JSON.stringify(unlockedPatterns));
              }
            } catch {}
          }
        }
        continue;
      }

      const questStartedAt: string = existingProgressObj.created_at || existingProgressObj.updated_at || nowIso;
      const startMs = new Date(questStartedAt).getTime();

      // Strikt nur Ereignisse >= user_quest_progress.created_at werten (undatierte Legacy-Spiele ignorieren)
      const filteredResults = safeResults.filter(r => {
        const eventMs = getQuestEventTimestampMs(r);
        return eventMs !== null && eventMs >= startMs;
      });

      const questAchievementRows = userAchRows.filter(a => {
        const achMs = getQuestEventTimestampMs(a);
        return achMs !== null && achMs >= startMs;
      });
      const questAchievementIds = new Set(questAchievementRows.map(a => String(a.achievement_id)));

      const currentStored = Number(existingProgressObj.current_progress || 0);
      let progress = currentStored;

      switch (q.metric) {
        case 'profile_pic':
          if (
            effectiveAvatarUrl &&
            typeof effectiveAvatarUrl === 'string' &&
            effectiveAvatarUrl.trim() !== '' &&
            !effectiveAvatarUrl.includes('unknown.svg')
          ) {
            progress = 1;
          }
          break;

        case 'games_count': {
          const cnt = filteredResults.filter(r => matchesQuestGameMode(r, q.gameMode)).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'avg_less_than': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            const avgRaw = r.avg ?? r.average ?? r.average_distance;
            return avgRaw !== null && avgRaw !== undefined && !isNaN(Number(avgRaw)) && Number(avgRaw) !== 999 && Number(avgRaw) < threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'avg_greater_than': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            const avgRaw = r.avg ?? r.average ?? r.average_distance;
            return avgRaw !== null && avgRaw !== undefined && !isNaN(Number(avgRaw)) && Number(avgRaw) !== 999 && Number(avgRaw) > threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'total_less_than': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            const totalVal = getStandardTotalForQuest(r);
            return totalVal !== null && totalVal < threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'total_greater_than': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            const totalVal = getStandardTotalForQuest(r);
            return totalVal !== null && totalVal > threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'score_less_than': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            const scoreVal = getSpeedNormalizedScoreForQuest(r);
            return scoreVal !== null && scoreVal < threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'score_greater_than': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            const scoreVal = getSpeedNormalizedScoreForQuest(r);
            return scoreVal !== null && scoreVal > threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'max_schnaepse': {
          const threshold = q.threshold !== undefined ? q.threshold : q.targetValue;
          const cnt = filteredResults.filter(r => {
            if (isSpeedQuestRecord(r)) return false;
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            return r.schnaepse !== null && r.schnaepse !== undefined && Number(r.schnaepse) <= threshold;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'teamwiegen_count': {
          const matchingTeamGames = filteredResults.filter(isTeamQuestRecord);
          const uniqueGameIds = new Set<string>();
          matchingTeamGames.forEach(g => {
            if (g.id) uniqueGameIds.add(String(g.id));
          });
          progress = Math.max(currentStored, uniqueGameIds.size || matchingTeamGames.length);
          break;
        }

        case 'tournament_count': {
          const uniqueTournaments = new Set<string>();

          for (const r of filteredResults) {
            const key = getCanonicalTournamentKey(r);
            if (key) {
              uniqueTournaments.add(key);
            }
          }

          progress = Math.max(currentStored, uniqueTournaments.size);
          break;
        }

        case 'achievements_count': {
          let count = questAchievementRows.length;
          try {
            const { count: exactCount } = await db
              .from('achievements')
              .select('id', { count: 'exact', head: true })
              .eq('user_id', userId)
              .gte('created_at', questStartedAt);
            if (typeof exactCount === 'number') {
              count = Math.max(count, exactCount);
            }
          } catch {}
          progress = Math.max(currentStored, count);
          break;
        }

        case 'wins_count': {
          const cnt = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, q.gameMode)) return false;
            return r.is_winner === true || r.rank === 1 || r.won === true;
          }).length;
          progress = Math.max(currentStored, cnt);
          break;
        }

        case 'perfect_hits_count': {
          let count = getStoredQuestEventsCount(userId, 'perfect_hits_count', startMs);
          if (questAchievementIds.has('bullseye_king')) count = Math.max(count, 3);
          if (questAchievementIds.has('perfect_balance')) count = Math.max(count, 5);
          if (questAchievementIds.has('prophet')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'schnapszahl_count': {
          let count = getStoredQuestEventsCount(userId, 'schnapszahl_count', startMs);
          if (questAchievementIds.has('schnapps_hunter')) count = Math.max(count, 2);
          if (questAchievementIds.has('triple_seven')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'same_weight_count': {
          let count = getStoredQuestEventsCount(userId, 'same_weight_count', startMs);
          if (questAchievementIds.has('twins')) count = Math.max(count, 1);
          if (questAchievementIds.has('doppelganger')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'hundreds_count': {
          let count = getStoredQuestEventsCount(userId, 'hundreds_count', startMs);
          if (questAchievementIds.has('round_number')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'exact_five_g_count': {
          const count = getStoredQuestEventsCount(userId, 'exact_five_g_count', startMs);
          let roundMatches = 0;
          for (const g of filteredResults) {
            if (Array.isArray(g.rounds)) {
              for (const r of g.rounds) {
                const dist = typeof r.dist === 'number' ? r.dist : (typeof r.distance === 'number' ? r.distance : null);
                if (dist !== null && Math.abs(dist - 5) < 0.05) roundMatches++;
              }
            }
          }
          progress = Math.max(currentStored, count, roundMatches);
          break;
        }

        case 'strategist_count': {
          let count = getStoredQuestEventsCount(userId, 'strategist_count', startMs);
          if (questAchievementIds.has('strategist')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'poker_face_count': {
          let count = getStoredQuestEventsCount(userId, 'poker_face_count', startMs);
          if (questAchievementIds.has('poker_face') || questAchievementIds.has('pokerface')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'ach_67_count': {
          let count = getStoredQuestEventsCount(userId, 'ach_67_count', startMs);
          if (questAchievementIds.has('six_seven')) count = Math.max(count, 1);
          let count67 = 0;
          for (const g of filteredResults) {
            if (Array.isArray(g.rounds)) {
              for (const r of g.rounds) {
                const w = typeof r.weight === 'number' ? r.weight : (typeof r.user_weight === 'number' ? r.user_weight : null);
                if (w !== null && Math.round(w) === 67) count67++;
              }
            }
          }
          count = Math.max(count, count67);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'speed_avg_sub5_count': {
          const count = getStoredQuestEventsCount(userId, 'speed_avg_sub5_count', startMs);
          const sub5 = filteredResults.filter(r => {
            const mode = (r.game_mode || '').toLowerCase();
            const isSpeed = mode.includes('speed') || !!r.is_speed_mode;
            return isSpeed && r.avg !== null && Number(r.avg) < 5.0;
          }).length;
          progress = Math.max(currentStored, count, sub5);
          break;
        }

        case 'speed_time_sub100_count': {
          const threshold = q.threshold !== undefined ? q.threshold : 100;
          const count = getStoredQuestEventsCount(userId, 'speed_time_sub100_count', startMs);
          const sub100 = filteredResults.filter(r => {
            if (!isSpeedQuestRecord(r)) return false;
            const rawT = r.time_seconds ?? r.time ?? r.Time ?? r.total_time;
            const t = rawT !== undefined && rawT !== null && rawT !== '' ? Number(rawT) : NaN;
            return !isNaN(t) && t > 0 && t < threshold;
          }).length;
          progress = Math.max(currentStored, count, sub100);
          break;
        }

        case 'ach_knapp_daneben_count': {
          let count = getStoredQuestEventsCount(userId, 'ach_knapp_daneben_count', startMs);
          if (questAchievementIds.has('so_close')) count = Math.max(count, 1);
          let closeCount = 0;
          for (const g of filteredResults) {
            if (Array.isArray(g.rounds)) {
              for (const r of g.rounds) {
                const dist = typeof r.dist === 'number' ? r.dist : (typeof r.distance === 'number' ? r.distance : null);
                if (dist !== null && Math.abs(dist - 1) < 0.05) closeCount++;
              }
            }
          }
          count = Math.max(count, closeCount);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'ach_kopfrechner_count': {
          let count = getStoredQuestEventsCount(userId, 'ach_kopfrechner_count', startMs);
          if (questAchievementIds.has('calculator')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'ach_scharfschuetze_count': {
          let count = getStoredQuestEventsCount(userId, 'ach_scharfschuetze_count', startMs);
          if (questAchievementIds.has('sharpshooter')) count = Math.max(count, 1);
          progress = Math.max(currentStored, count);
          break;
        }

        case 'name_bg_customized_count': {
          const evCount = getStoredQuestEventsCount(userId, 'name_bg_customized_count', startMs);
          const hasCustomBg =
            profile?.name_bg_color &&
            typeof profile.name_bg_color === 'string' &&
            profile.name_bg_color.trim() !== '' &&
            profile.name_bg_color !== 'none' &&
            profile.name_bg_color !== 'none:none';
          progress = Math.max(currentStored, evCount, hasCustomBg ? 1 : 0);
          break;
        }

        case 'standard_11plus_rounds_count': {
          const evCount = getStoredQuestEventsCount(userId, 'standard_11plus_rounds_count', startMs);
          const gameMatchCount = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, 'Standardspiel')) return false;
            const rc = Array.isArray(r.rounds) ? r.rounds.length : Number(r.rounds_count || 0);
            return rc >= 11;
          }).length;
          progress = Math.max(currentStored, evCount, gameMatchCount);
          break;
        }

        case 'close_round_no_schnaps_count': {
          const evCount = getStoredQuestEventsCount(userId, 'close_round_no_schnaps_count', startMs);
          progress = Math.max(currentStored, evCount);
          break;
        }

        case 'win_max3_schnaepse_count': {
          const evCount = getStoredQuestEventsCount(userId, 'win_max3_schnaepse_count', startMs);
          const winMatches = filteredResults.filter(r => {
            if (isSpeedQuestRecord(r)) return false;
            const isWin = r.is_winner === true || r.rank === 1 || r.won === true;
            const isDisq = Boolean(r.disqualified || r.isDisqualified);
            const schnaps = r.schnaepse !== null && r.schnaepse !== undefined ? Number(r.schnaepse) : 999;
            return isWin && !isDisq && schnaps <= 3;
          }).length;
          progress = Math.max(currentStored, evCount, winMatches);
          break;
        }

        case 'streak_4_sub5g_count': {
          const evCount = getStoredQuestEventsCount(userId, 'streak_4_sub5g_count', startMs);
          let gameMatch = 0;
          for (const g of filteredResults) {
            if (g.has_streak_4_sub5g) {
              gameMatch++;
            } else if (Array.isArray(g.rounds)) {
              let streak = 0;
              for (const rd of g.rounds) {
                const dist = typeof rd.dist === 'number' ? rd.dist : (typeof rd.distance === 'number' ? rd.distance : null);
                if (!rd.disqualified && dist !== null && dist < 5.0) {
                  streak++;
                  if (streak >= 4) {
                    gameMatch++;
                    break;
                  }
                } else {
                  streak = 0;
                }
              }
            }
          }
          progress = Math.max(currentStored, evCount, gameMatch);
          break;
        }

        case 'speed_sub110_avg_sub6_count': {
          const evCount = getStoredQuestEventsCount(userId, 'speed_sub110_avg_sub6_count', startMs);
          const matchCount = filteredResults.filter(r => {
            if (!isSpeedQuestRecord(r)) return false;
            const rawT = r.time_seconds ?? r.time ?? r.Time ?? r.total_time;
            const t = rawT !== undefined && rawT !== null && rawT !== '' ? Number(rawT) : NaN;
            const avgRaw = r.avg ?? r.average ?? r.average_distance;
            const a = avgRaw !== undefined && avgRaw !== null && avgRaw !== '' ? Number(avgRaw) : NaN;
            return !isNaN(t) && t > 0 && t < 110 && !isNaN(a) && a >= 0 && a < 6.0;
          }).length;
          progress = Math.max(currentStored, evCount, matchCount);
          break;
        }

        case 'standard_3_bullseyes_game_count': {
          let count = getStoredQuestEventsCount(userId, 'standard_3_bullseyes_game_count', startMs);
          const hasStdBullseyeKing = questAchievementRows.some(
            (a: any) => String(a.achievement_id) === 'bullseye_king' && (!a.game_mode || normalizeGameMode(a.game_mode) === 'Standardspiel')
          );
          if (hasStdBullseyeKing) count = Math.max(count, 1);
          const gameMatches = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, 'Standardspiel')) return false;
            if (Number(r.bullseyes_count || 0) >= 3) return true;
            if (Array.isArray(r.rounds)) {
              const bullseyes = r.rounds.filter((rd: any) => {
                const dist = typeof rd.dist === 'number' ? rd.dist : (typeof rd.distance === 'number' ? rd.distance : null);
                return dist !== null && Math.abs(dist) < 0.05;
              }).length;
              return bullseyes >= 3;
            }
            return false;
          }).length;
          progress = Math.max(currentStored, count, gameMatches);
          break;
        }

        case 'game_3_special_weights_count': {
          const evCount = getStoredQuestEventsCount(userId, 'game_3_special_weights_count', startMs);
          const gameMatches = filteredResults.filter(r => Number(r.special_weights_count || 0) >= 3).length;
          progress = Math.max(currentStored, evCount, gameMatches);
          break;
        }

        case 'full_cosmetic_setup_count': {
          const evCount = getStoredQuestEventsCount(userId, 'full_cosmetic_setup_count', startMs);
          const isFull = hasFullCosmeticSetup(profile, effectiveAvatarUrl);
          progress = Math.max(currentStored, evCount, isFull ? 1 : 0);
          break;
        }

        case 'full_col_cosmetic_setup_count': {
          const evCount = getStoredQuestEventsCount(userId, 'full_col_cosmetic_setup_count', startMs);
          const isFullCol = hasFullColumnCosmeticSetup(profile, effectiveAvatarUrl);
          progress = Math.max(currentStored, evCount, isFullCol ? 1 : 0);
          break;
        }

        case 'win_with_table_theme_count': {
          const evCount = getStoredQuestEventsCount(userId, 'win_with_table_theme_count', startMs);
          const hasActiveTable = isActiveSurfaceTheme(profile?.leaderboard_row_theme, 'tableRow');
          const winMatches = hasActiveTable
            ? filteredResults.filter(r => {
                const isWin = r.is_winner === true || r.rank === 1 || r.won === true;
                const isDisq = Boolean(r.disqualified || r.isDisqualified);
                return isWin && !isDisq;
              }).length
            : 0;
          progress = Math.max(currentStored, evCount, winMatches);
          break;
        }

        case 'standard_night_0_3_count': {
          const evCount = getStoredQuestEventsCount(userId, 'standard_night_0_3_count', startMs);
          const nightMatches = filteredResults.filter(r => {
            if (!matchesQuestGameMode(r, 'Standardspiel')) return false;
            if (!hasExplicitQuestTimestamp(r)) return false;
            const ts = getQuestEventTimestampMs(r);
            if (ts === null) return false;
            const { hour } = getBerlinTimeParts(ts);
            return hour >= 0 && hour < 3;
          }).length;
          progress = Math.max(currentStored, evCount, nightMatches);
          break;
        }

        case 'daily_xp_gt_25_count': {
          const evCount = getStoredQuestEventsCount(userId, 'daily_xp_gt_25_count', startMs);
          const dailyXp = getStoredDailyXpSince(userId, startMs);
          progress = Math.max(currentStored, evCount, dailyXp > 25 ? 1 : 0);
          break;
        }

        case 'consecutive_top3_3_count': {
          // Die Server-Datenbank (currentStored) führt die autoritative Serie (kann bei Nicht-Top-3 auf 0 zurückgesetzt werden)
          progress = currentStored;
          break;
        }

        case 'unique_login_days_count': {
          const evCount = getStoredQuestEventsCount(userId, 'unique_login_days_count', startMs);
          const loginDays =
            q.id === 'quest_login_14_days'
              ? getStoredLoginDaysCount(userId)
              : getStoredLoginDaysCount(userId, startMs);
          progress = Math.max(currentStored, evCount, loginDays);
          break;
        }

        case 'spectate_friend_games_count': {
          const evCount = getStoredQuestEventsCount(userId, 'spectate_friend_games_count', startMs);
          const spectatedCount =
            q.id === 'quest_spectate_3_friend_games'
              ? getStoredSpectatedFriendGamesCount(userId)
              : getStoredSpectatedFriendGamesCount(userId, startMs);
          progress = Math.max(currentStored, evCount, spectatedCount);
          break;
        }

        case 'halloween_games_count': {
          const evCount = getStoredQuestEventsCount(userId, 'halloween_games_count', startMs);
          const halloweenMatches = filteredResults.filter(r => {
            const ts = getQuestEventTimestampMs(r);
            if (ts === null) return false;
            const { month, hour } = getBerlinTimeParts(ts);
            if (month === 10) return true;
            return hasExplicitQuestTimestamp(r) && (hour >= 22 || hour < 3);
          }).length;
          progress = Math.max(currentStored, evCount, halloweenMatches);
          break;
        }

        case 'december_games_count': {
          const evCount = getStoredQuestEventsCount(userId, 'december_games_count', startMs);
          const decemberMatches = filteredResults.filter(r => {
            const ts = getQuestEventTimestampMs(r);
            if (ts === null) return false;
            return getBerlinTimeParts(ts).month === 12;
          }).length;
          progress = Math.max(currentStored, evCount, decemberMatches);
          break;
        }
      }

      const clampedProgress = Math.max(0, Math.min(progress, targetCount));
      const isCompleted = clampedProgress >= targetCount;

      try {
        await db.from('user_quest_progress').upsert({
          user_id: userId,
          quest_id: q.id,
          current_progress: clampedProgress,
          is_completed: isCompleted,
          completed_at: isCompleted ? (existingProgressObj.completed_at || nowIso) : null,
          created_at: questStartedAt,
          updated_at: nowIso
        }, { onConflict: 'user_id,quest_id' });
      } catch (upsertErr) {
        console.warn('user_quest_progress upsert error:', upsertErr);
      }

      if (isCompleted) {
        bonusXpEarned += q.xpReward;
        completedQuestIds.add(q.id);

        if (q.colorReward) {
          try {
            const stored = localStorage.getItem(`bundeswiega_user_unlocked_colors_${userId}`);
            const unlockedList: string[] = stored ? JSON.parse(stored) : [];
            if (!unlockedList.includes(q.colorReward)) {
              unlockedList.push(q.colorReward);
              localStorage.setItem(`bundeswiega_user_unlocked_colors_${userId}`, JSON.stringify(unlockedList));
            }
          } catch {}
        }

        // Strikte Trennung: Namenskärtchen-Rahmen und Profilbild-Rahmen schreiben in getrennte Listen!
        // Neue einheitliche Rahmen (both_frames) schalten beide gleichzeitig frei.
        if (q.rewardTargetType === 'both_frames') {
          const avReward = q.avatarFrameReward || q.animationReward;
          const ntReward = q.nametagFrameReward || q.animationReward;
          if (avReward) {
            try {
              const storedAv = localStorage.getItem(`bundeswiega_user_unlocked_avatar_frames_${userId}`);
              const unlockedAvatarFrames: string[] = storedAv ? JSON.parse(storedAv) : [];
              if (!unlockedAvatarFrames.includes(avReward)) {
                unlockedAvatarFrames.push(avReward);
                localStorage.setItem(`bundeswiega_user_unlocked_avatar_frames_${userId}`, JSON.stringify(unlockedAvatarFrames));
              }
            } catch {}
          }
          if (ntReward) {
            try {
              const storedP = localStorage.getItem(`bundeswiega_user_unlocked_patterns_${userId}`);
              const unlockedPatterns: string[] = storedP ? JSON.parse(storedP) : [];
              if (!unlockedPatterns.includes(ntReward)) {
                unlockedPatterns.push(ntReward);
                localStorage.setItem(`bundeswiega_user_unlocked_patterns_${userId}`, JSON.stringify(unlockedPatterns));
              }
              const storedC = localStorage.getItem(`bundeswiega_user_unlocked_colors_${userId}`);
              const unlockedColors: string[] = storedC ? JSON.parse(storedC) : [];
              if (!unlockedColors.includes(ntReward)) {
                unlockedColors.push(ntReward);
                localStorage.setItem(`bundeswiega_user_unlocked_colors_${userId}`, JSON.stringify(unlockedColors));
              }
            } catch {}
          }
        } else if (q.rewardTargetType === 'avatar_frame' || q.avatarFrameReward) {
          const avReward = q.avatarFrameReward || q.animationReward;
          if (avReward) {
            try {
              const storedAv = localStorage.getItem(`bundeswiega_user_unlocked_avatar_frames_${userId}`);
              const unlockedAvatarFrames: string[] = storedAv ? JSON.parse(storedAv) : [];
              if (!unlockedAvatarFrames.includes(avReward)) {
                unlockedAvatarFrames.push(avReward);
                localStorage.setItem(`bundeswiega_user_unlocked_avatar_frames_${userId}`, JSON.stringify(unlockedAvatarFrames));
              }
            } catch {}
          }
        } else if (q.animationReward || q.nametagFrameReward) {
          const ntReward = q.nametagFrameReward || q.animationReward;
          if (ntReward) {
            try {
              const storedP = localStorage.getItem(`bundeswiega_user_unlocked_patterns_${userId}`);
              const unlockedPatterns: string[] = storedP ? JSON.parse(storedP) : [];
              if (!unlockedPatterns.includes(ntReward)) {
                unlockedPatterns.push(ntReward);
                localStorage.setItem(`bundeswiega_user_unlocked_patterns_${userId}`, JSON.stringify(unlockedPatterns));
              }
              const storedC = localStorage.getItem(`bundeswiega_user_unlocked_colors_${userId}`);
              const unlockedColors: string[] = storedC ? JSON.parse(storedC) : [];
              if (!unlockedColors.includes(ntReward)) {
                unlockedColors.push(ntReward);
                localStorage.setItem(`bundeswiega_user_unlocked_colors_${userId}`, JSON.stringify(unlockedColors));
              }
            } catch {}
          }
        }

        if (q.titleReward && !unlockedTitles.has(q.titleReward)) {
          try {
            await db.from('user_titles').upsert({
              user_id: userId,
              title: q.titleReward,
              created_at: nowIso
            }, { onConflict: 'user_id,title' });
            unlockedTitles.add(q.titleReward);
          } catch (tErr) {
            console.warn('user_titles upsert error:', tErr);
          }
        }
      }
    }

    if (bonusXpEarned > 0 && profile) {
      try {
        const currentXp = Number(profile.xp) || 0;
        const newXp = currentXp + bonusXpEarned;
        const { level: newLevel } = calculateLevelFromXp(newXp);
        await db.from('profiles').update({ xp: newXp, level: newLevel }).eq('id', userId);
      } catch (profUpdateErr) {
        console.warn('Profile xp update error:', profUpdateErr);
      }
    }
  } catch (err) {
    console.error('Quest evaluation error:', err);
  }
}