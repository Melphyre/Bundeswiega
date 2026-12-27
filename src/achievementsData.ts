import { GameState, Player, Round, Team, Achievement, RoundHistoryData } from '../types.js';
import {
  calculateAverageDistance,
  calculateCompetitionRanks,
  calculateTeamCompetitionRanks,
  getRoundSummary,
  getTargetRange,
  SPECIAL_NUMBERS,
  TOGETHER_ACHIEVEMENT_IDS
} from '../utils.js';
import {
  MONTHLY_STANDARD_ACHIEVEMENTS,
  evaluateMonthlyStandardWinAchievements,
} from './achievements/monthlyStandardWins.js';
import { DUEL_ACHIEVEMENTS_DEFINITIONS } from './achievements/duelAchievements.js';

export const MASTER_ACHIEVEMENTS_DEFINITIONS: Array<{
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  earnedTogether?: boolean;
}> = [
  // Präzision
  { id: 'sharpshooter', title: 'Scharfschütze', description: '3x hintereinander unter 5g Abstand', icon: '🎯', rarity: 'uncommon' },
  { id: 'bullseye_king', title: 'Volltreffer-König', description: '3x Volltreffer (exakt 0g Abstand) in einem Spiel', icon: '👑', rarity: 'epic' },
  { id: 'millimeter', title: 'Millimeterarbeit', description: 'Durchschnittsabstand unter 3,5g', icon: '🔬', rarity: 'rare' },
  { id: 'perfect_balance', title: 'Die Waage', description: 'Durchschnittsabstand exakt 0g (jede Runde Volltreffer)', icon: '⚖️', rarity: 'legendary' },
  { id: 'drop_by_drop', title: 'Tropfen für Tropfen', description: 'Nie mehr als 5g Abstand in einer Runde gehabt', icon: '💧', rarity: 'rare' },
  { id: 'perfectionist', title: 'Jungfrau', description: 'Das Spiel mit 0 Strafpunkten beendet', icon: '✨', rarity: 'epic' },
  { id: 'poker_face', title: 'Poker Face', description: 'In 3 aufeinanderfolgenden Runden exakt denselben Abstand (±1g)', icon: '🃏', rarity: 'rare' },
  { id: 'blitzstart', title: 'Blitzstart', description: 'Direkt in der ersten Runde exakt das Zielgewicht getroffen (0g Abstand)', icon: '⚡', rarity: 'epic' },
  { id: 'double_hit', title: 'Doppel-Treffer', description: 'In zwei aufeinanderfolgenden Runden exakt das Zielgewicht getroffen (0g Abstand)', icon: '💫', rarity: 'legendary' },

  // Straf-Achievements
  { id: 'lead_hand', title: 'Bleihand', description: 'In jeder Runde den größten Abstand gehabt', icon: '🪨', rarity: 'common' },
  { id: 'schnaepse_king', title: 'Schnäpse-König', description: 'Die meisten Strafpunkte im Spiel', icon: '🍺', rarity: 'common' },
  { id: 'catastrophe', title: 'Katastrophe', description: 'Einmal mehr als 35g Abstand gehabt', icon: '💥', rarity: 'common' },
  { id: 'consistently_bad', title: 'Noch kein Meister vom Himmel gefallen', description: 'Abstand in jeder Runde zwischen 15g und 25g', icon: '📉', rarity: 'common' },
  { id: 'unlucky_bird', title: 'Unglücksvogel', description: 'Nie den größten Abstand, aber trotzdem ≥5 Strafpunkte', icon: '🐦', rarity: 'rare' },
  { id: 'eternal_second', title: 'Ewiger Zweiter', description: 'In jeder Runde den zweitkleinsten Abstand gehabt', icon: '🥈', rarity: 'common' },

  // Spezial-Achievements
  { id: 'twins', title: 'Zwillinge', description: 'Zwei Spieler mit exakt demselben Gewicht in 3+ Runden', icon: '👯', rarity: 'rare', earnedTogether: true },
  { id: 'doppelganger', title: 'Doppelgänger', description: 'Dasselbe Spielerpaar mit exakt demselben Gewicht in 3+ Runden', icon: '👤', rarity: 'epic', earnedTogether: true },
  { id: 'schnapps_hunter', title: 'Schnappszahl-Jäger', description: 'In einem Spiel 2+ Schnappszahlen getroffen', icon: '🎯', rarity: 'rare' },
  { id: 'triple_seven', title: '777', description: 'Exakt 77g in einer Runde getroffen', icon: '🎰', rarity: 'epic' },
  { id: 'mirror_number', title: 'Spiegelzahl', description: 'Zwei Spieler mit gespiegelten Gewichten in einer Runde', icon: '🪞', rarity: 'epic', earnedTogether: true },
  { id: 'round_number', title: 'Runde Sache', description: 'Exakt 100g, 200g oder 300g getroffen', icon: '🔵', rarity: 'common' },
  { id: 'so_close', title: 'Knapp daneben', description: 'In 2+ Runden exakt 1g vom Volltreffer entfernt', icon: '😬', rarity: 'common' },
  { id: 'near_death', title: 'Nahtoderfahrung', description: 'In einer Runde exakt 49g neben dem Zielgewicht gelandet', icon: '😱', rarity: 'rare' },
  { id: 'outsider', title: 'Außenseiter', description: 'In jeder Runde mindestens 10g von allen anderen entfernt', icon: '🏝️', rarity: 'rare' },
  { id: 'shadow', title: 'Schatten', description: 'Zwei Spieler in jeder Runde maximal 2g voneinander entfernt', icon: '👥', rarity: 'epic', earnedTogether: true },
  { id: 'six_seven', title: 'Six Seven', description: 'In einer Runde exakt 67g getroffen', icon: '6️⃣7️⃣', rarity: 'rare' },
  { id: 'four_twenty', title: 'Four Twenty', description: 'In einer Runde exakt 420g getroffen', icon: '🌿', rarity: 'rare' },
  { id: 'sixty_nine', title: '69', description: 'In einer Runde exakt 69g getroffen', icon: '♋', rarity: 'rare' },

  // Verlaufs-Achievements
  { id: 'rising_star', title: 'Aufsteiger', description: 'Abstand in jeder Runde kleiner als in der vorherigen', icon: '📈', rarity: 'rare' },
  { id: 'falling_star', title: 'Absteiger', description: 'Abstand in jeder Runde größer als in der vorherigen', icon: '📉', rarity: 'common' },
  { id: 'rollercoaster', title: 'Achterbahn', description: 'Abwechselnd bester und schlechtester Spieler in ≥4 Runden', icon: '🎢', rarity: 'rare' },
  { id: 'sandbagging', title: 'Sandbagging', description: 'Erste 3 Runden der Schlechteste, am Ende Gesamtdurchschnitt < 5g', icon: '🎭', rarity: 'legendary' },
  { id: 'small_straight', title: 'Kleine Straße', description: 'In 3 aufeinanderfolgenden Runden immer um genau 1g auf- oder absteigenden Abstand erzielt (z.B. 1g, 2g, 3g oder 5g, 4g, 3g)', icon: '🛣️', rarity: 'rare' },
  { id: 'large_straight', title: 'Große Straße', description: 'In 5 aufeinanderfolgenden Runden immer um genau 1g auf- oder absteigenden Abstand erzielt (z.B. 2g, 3g, 4g, 5g, 6g)', icon: '🛤️', rarity: 'legendary' },
  { id: 'prime_master', title: 'Ödipus, checkst du', description: 'Alle Abstände von Anfang bis Ende des Spiels sind Primzahlen (2, 3, 5, 7, ...)', icon: '🔢', rarity: 'legendary' },
  { id: 'even_line', title: 'Gerade Linie', description: 'Alle Abstände von Anfang bis Ende des Spiels sind gerade Zahlen (inkl. 0g)', icon: '📏', rarity: 'rare' },
  { id: 'odd_track', title: 'Ungerade Spur', description: 'Alle Abstände von Anfang bis Ende des Spiels sind ungerade Zahlen', icon: '〰️', rarity: 'rare' },
  { id: 'zigzag_course', title: 'Zickzack-Kurs', description: 'Über alle Runden hinweg (mind. 3) wechselt der Abstand konsequent zwischen gerade und ungerade', icon: '🐍', rarity: 'rare' },
  { id: 'five_rhythm', title: 'Fünfer-Rhythmus', description: 'Alle Abstände von Anfang bis Ende des Spiels sind durch 5 teilbar (inkl. 0g)', icon: '🖐️', rarity: 'rare' },

  // Ergebnis-Achievements
  { id: 'lucky_loser', title: 'Lucky Loser', description: 'Meiste Strafpunkte, aber niedrigster Gesamtscore aller Spieler', icon: '🍀', rarity: 'rare' },
  { id: 'comeback', title: 'Comeback', description: 'Nach Runde 1 Letzter, am Ende das Spiel gewonnen', icon: '💪', rarity: 'epic' },
  { id: 'equilibrium', title: 'Gleichgewicht', description: 'Alle Spieler in jeder Runde unter 5g Abstand', icon: '☯️', rarity: 'legendary', earnedTogether: true },

  // Ansage-Achievements
  { id: 'prophet', title: 'Hellseher', description: 'Zielgewicht angesagt und selbst einen Volltreffer gelandet', icon: '🔮', rarity: 'uncommon' },
  { id: 'strategist', title: 'Stratege', description: 'Zielgewicht angesagt und ein anderer Spieler landet einen Volltreffer', icon: '🧠', rarity: 'common' },
  { id: 'calculator', title: 'Kopfrechner', description: 'Im Finale das eigene Gewicht exakt so getroffen wie angesagt (0g Abstand)', icon: '🧮', rarity: 'common' },
  { id: 'thirsty', title: 'Durstiger', description: 'In einer Runde mehr als 20g unter dem Zielgewicht gelandet', icon: '🫗', rarity: 'common' },
  { id: 'guzzler', title: 'Schluckspecht', description: 'In jeder Runde unter dem Zielgewicht gelandet', icon: '🍻', rarity: 'common' },

  // Mario-Kart Platzierungs-Achievements (Standardspiel, ab Runde 2, mehrfach pro Spiel möglich)
  { id: 'standard_blauer_panzer', title: 'Blauer Panzer', description: 'Mindestens 3 aufeinanderfolgende Runden auf Platz 1 gelegen und dann die Führung verloren', icon: '🔵', rarity: 'rare' },
  { id: 'standard_roter_panzer', title: 'Roter Panzer', description: 'Mindestens 4 aufeinanderfolgende Runden auf demselben Rang gelegen und dann mindestens 1 Platz gefallen', icon: '🔴', rarity: 'rare' },
  { id: 'standard_gruener_panzer', title: 'Grüner Panzer', description: 'Mindestens 2 aufeinanderfolgende Runden auf demselben Rang gelegen und dann um mindestens 2 Plätze gefallen', icon: '🟢', rarity: 'rare' },
  { id: 'standard_banane', title: 'Banane', description: 'Ein Spieler lag mind. 2 Runden exakt 1 Rang hinter dir und fällt ab, während du deinen Rang hältst oder steigst', icon: '🍌', rarity: 'uncommon' },
  { id: 'standard_power_stern', title: 'Power-Stern', description: 'Exakt gleiches Total & gleicher Durchschnitt (selber Rang) wie ein anderer Spieler, der in dieser Runde abfällt', icon: '⭐', rarity: 'epic' },
  { id: 'standard_blitz', title: 'Blitz', description: 'Als einziger Spieler der gesamten Partie in dieser Runde im Rang aufgestiegen', icon: '⚡', rarity: 'uncommon' },
  { id: 'standard_pilz', title: 'Pilz', description: 'Innerhalb einer einzigen Runde um mindestens 2 Plätze im Rang aufgestiegen', icon: '🍄', rarity: 'common' },
  { id: 'standard_bullet_bill', title: 'Bullet Bill', description: 'Innerhalb einer einzigen Runde von Platz 4 oder schlechter direkt auf Platz 1 vorgerückt', icon: '🚀', rarity: 'legendary' },
  { id: 'standard_drei_gruene_panzer', title: 'Drei grüne Panzer', description: 'Behalte deinen Rang, während der Spieler direkt vor dir und direkt hinter dir wechselt.', icon: '🐢', rarity: 'rare' },

  // Neue Standardspiel-Achievements (Ergebnis, Ansage & Spezial)
  { id: 'standard_11_meter', title: '11 Meter', description: 'Beende das Spiel mit exakt demselben Durchschnitt wie ein anderer Spieler (bei unterschiedlichen Schnäpsen).', icon: '⚽', rarity: 'epic' },
  { id: 'standard_golden_goal', title: 'Golden Goal', description: 'Beende das Spiel mit exakt demselben Durchschnitt und derselben Anzahl an Schnäpsen wie ein anderer Spieler.', icon: '🥅', rarity: 'legendary' },
  { id: 'standard_ballkuenstler', title: 'Ballkünstler', description: 'Erreiche am Spielende exakt dasselbe Total wie ein anderer Spieler, aber mit unterschiedlichem Durchschnitt und unterschiedlichen Schnäpsen.', icon: '🤹', rarity: 'legendary' },
  { id: 'standard_old_reliable', title: 'Old Reliable', description: 'Sage 480 g als Zielgewicht an.', icon: '⚓', rarity: 'common' },
  { id: 'standard_robin_hood', title: 'Robin Hood', description: 'Lande in derselben Runde einen Volltreffer und werde gleichzeitig Wiegezwilling.', icon: '🏹', rarity: 'epic' },
  { id: 'standard_netz', title: 'Netz', description: 'Sage in der ersten Runde das Zielgewicht an und liege am weitesten daneben.', icon: '🕸️', rarity: 'uncommon' },
  { id: 'standard_aufschlag_ass', title: 'Aufschlag-Ass', description: 'Sage in der ersten Runde das Zielgewicht an und sei am nächsten dran.', icon: '🎾', rarity: 'uncommon' },
  { id: 'standard_bogey', title: 'Bogey', description: 'Sage ab Runde 2 das Zielgewicht an und liege am weitesten daneben.', icon: '⛳', rarity: 'common' },
  { id: 'standard_double_bogey', title: 'Double Bogey', description: 'Erhalte zwei „Bogey“-Achievements innerhalb eines Spiels.', icon: '🏌️', rarity: 'uncommon' },
  { id: 'standard_par', title: 'Par', description: 'Sage das Zielgewicht an und liege exakt 5 g daneben.', icon: '5️⃣', rarity: 'uncommon' },
  { id: 'standard_birdie', title: 'Birdie', description: 'Sage das Zielgewicht an und liege exakt 3 g daneben.', icon: '🐤', rarity: 'uncommon' },
  { id: 'standard_albatross', title: 'Albatross', description: 'Sage das Zielgewicht an und liege exakt 1 g daneben.', icon: '🦅', rarity: 'rare' },
  { id: 'standard_hole_in_one', title: 'Hole in One', description: 'Sage eine Schnapszahl oder glatte Hunderterzahl an und lande einen Volltreffer.', icon: '🕳️', rarity: 'epic' },
  { id: 'standard_schnappsfalle', title: 'Schnappsfalle', description: 'Sage ein Zielgewicht an, das direkt neben einer Schnappszahl liegt.', icon: '🪤', rarity: 'common' },
  { id: 'standard_fallenkarte_aktiviert', title: 'Fallenkarte aktiviert', description: 'Sage eine Zahl neben einer Schnappszahl an und ein Mitspieler trifft exakt die Schnappszahl.', icon: '🃏', rarity: 'rare' },
  { id: 'standard_ins_eigene_loch_gefallen', title: 'Ins eigene Loch gefallen', description: 'Sage eine Zahl neben einer Schnappszahl an und treffe selbst exakt die Schnappszahl.', icon: '🕳️', rarity: 'epic' },
  { id: 'standard_doppelschnappsfalle', title: 'Doppelschnappsfalle', description: 'Sage eine Schnappszahl als Zielgewicht an.', icon: '🥂', rarity: 'common' },
  { id: 'standard_vorsichtiger_schluck', title: 'Vorsichtiger Schluck', description: 'Sage ein Zielgewicht an, das weniger als 10 g unter dem höchsten verfügbaren Zielgewicht liegt.', icon: '💧', rarity: 'common' },
  { id: 'standard_eine_gosch_voll', title: 'Eine Gosch voll', description: 'Sage ein Zielgewicht an, das weniger als 10 g über dem niedrigst möglichen Zielgewicht liegt.', icon: '🍺', rarity: 'common' },

  // Speedwiegen Achievements
  { id: 'speed_blitzpraezise', title: 'Blitzpräzise', description: 'Unter 3g Durchschnitt UND unter 90 Sekunden Gesamtzeit', icon: '⚡', rarity: 'epic' },
  { id: 'speed_zeitlos', title: 'Zeitlos', description: 'Alle Stufen unter 2g Abstand, unabhängig von der Zeit', icon: '🎯', rarity: 'legendary' },
  { id: 'speed_stufenmeister', title: 'Stufen-Meister', description: 'Jede Stufe hatte einen kleineren oder gleichen Abstand als die vorherige', icon: '📈', rarity: 'rare' },
  { id: 'speed_steigerungsmeister', title: 'Steigerungs-Meister', description: 'Jede aufeinanderfolgende Stufe hatte einen strikt kleineren Abstand als die vorherige', icon: '🚀', rarity: 'epic' },
  { id: 'speed_nullsumme', title: 'Nullsumme', description: 'Mindestens 2 Volltreffer (exakt 0g Abstand) in einer Speed-Runde', icon: '🎰', rarity: 'epic' },
  { id: 'speed_roboter', title: 'Roboter', description: 'In jeder Stufe unter 3g Abstand', icon: '🤖', rarity: 'rare' },
  { id: 'speed_speedstar', title: 'Speedstar', description: 'Gesamtzeit unter 60 Sekunden', icon: '⭐', rarity: 'common' },
  { id: 'speed_hastig', title: 'Hastig', description: 'Gesamtzeit unter 50 Sekunden (unabhängig von Präzision)', icon: '💨', rarity: 'rare' },
  { id: 'speed_gemuetlich', title: 'Gemütlich', description: 'Trotz über 150 Sekunden Gesamtzeit unter 5g Durchschnitt', icon: '🛋️', rarity: 'rare' },
  { id: 'speed_warmup', title: 'Warm-up', description: 'Erste Stufe war die schlechteste, letzte Stufe war die beste (strikt)', icon: '🔥', rarity: 'common' },
  { id: 'speed_kaltstart', title: 'Kaltstart', description: 'Erste Stufe war die beste, letzte Stufe war die schlechteste (strikt)', icon: '❄️', rarity: 'common' },
  { id: 'speed_spiegellaeufer', title: 'Spiegelläufer', description: 'Zwei aufeinanderfolgende Stufen hatten gespiegelte Abstände (z.B. 12g & 21g)', icon: '🪞', rarity: 'epic' },
  { id: 'speed_gleichlauf', title: 'Gleichlauf', description: 'Alle Stufen hatten exakt denselben Abstand zum Zielgewicht', icon: '🔄', rarity: 'rare' },
  { id: 'speed_schnappsstufe', title: 'Schnappsstufe', description: 'Mindestens 2 mal einen Abstand mit einer Schnappszahl auf einer Stufe getroffen', icon: '🥂', rarity: 'rare' },
  { id: 'speed_maxattack', title: 'Max-Attack', description: 'Auf allen Stufen exakt das Zielgewicht getroffen (0g Abstand auf jeder Stufe)', icon: '👑', rarity: 'legendary' },
  { id: 'speed_small_straight', title: 'Kleine Straße (Speed)', description: 'In 3 aufeinanderfolgenden Stufen immer um genau 1g auf- oder absteigenden Abstand erzielt (z.B. 1g, 2g, 3g oder 5g, 4g, 3g)', icon: '🛣️', rarity: 'rare' },
  { id: 'speed_large_straight', title: 'Große Straße (Speed)', description: 'In 5 aufeinanderfolgenden Stufen immer um genau 1g auf- oder absteigenden Abstand erzielt (z.B. 2g, 3g, 4g, 5g, 6g)', icon: '🛤️', rarity: 'legendary' },
  { id: 'speed_superstart', title: 'Superstart', description: 'Auf der ersten Stufe exakt das Zielgewicht getroffen (0g Abstand)', icon: '⚡', rarity: 'epic' },
  { id: 'speed_oedipus', title: 'Ödipus', description: 'Alle Abstände der Runde von Anfang bis Ende sind Primzahlen (2, 3, 5, 7, ...)', icon: '🏛️', rarity: 'legendary' },
  { id: 'speed_bleib_gerade', title: 'Bleib gerade', description: 'Alle Abstände der Runde von Anfang bis Ende sind gerade Zahlen (inkl. 0g)', icon: '📏', rarity: 'rare' },
  { id: 'speed_ungerade_bahn', title: 'Auf der ungeraden Bahn', description: 'Alle Abstände der Runde von Anfang bis Ende sind ungerade Zahlen', icon: '〰️', rarity: 'rare' },
  { id: 'speed_schlangenlinie', title: 'Schlangenlinie gefahren', description: 'Über alle Stufen hinweg (mind. 3) wechselt die Parität der Abstände konsequent zwischen gerade und ungerade', icon: '🐍', rarity: 'rare' },
  { id: 'speed_turbo_achterbahnspeed', title: 'Turbo-Achterbahn', description: 'Über den gesamten Verlauf der Runde (mind. 3 Stufen) treten wiederholt Richtungswechsel zwischen Anstieg und Abfall der Abstände auf (mind. 3 Wechsel)', icon: '🎢', rarity: 'rare' },
  { id: 'speed_fuenfer_takt', title: 'Fünfer-Takt', description: 'Alle Abstände der Runde von Anfang bis Ende sind durch 5 teilbar (inkl. 0g)', icon: '🖐️', rarity: 'rare' },
  { id: 'speed_doppel_null', title: 'Doppel-Null', description: 'Innerhalb einer Speed-Runde zwei aufeinanderfolgende 0g-Volltreffer erzielt', icon: '💫', rarity: 'legendary' },

  // Teamwiegen Achievements
  { id: 'team_traumteam', title: 'Traumteam', description: 'Alle Teammitglieder eines Teams lagen in einer Runde unter 5g Abstand vom Zielgewicht', icon: '🌟', rarity: 'rare', earnedTogether: true },
  { id: 'team_perfekt', title: 'Perfektes Team', description: 'Ein Team erreicht in einer Runde einen Gesamtabstand von exakt 0g', icon: '🎯', rarity: 'epic', earnedTogether: true },
  { id: 'team_ausgleich', title: 'Ausgleichskünstler', description: 'Hat als letztes Teammitglied in einer regulären Runde gewogen und den Gesamtabstand des Teams exakt auf 0g ausgeglichen', icon: '⚖️', rarity: 'epic' },
  { id: 'team_synchron', title: 'Synchronschwimmer', description: 'Alle Teammitglieder eines Teams treffen in einer Runde exakt dasselbe Gewicht', icon: '🏊', rarity: 'legendary', earnedTogether: true },
  { id: 'team_rueckendeckung', title: 'Rückendeckung', description: 'Ein Teammitglied hatte über 20g Abstand vom Ziel, und die anderen Teammitglieder haben die Abweichung gemeinsam komplett ausgeglichen (Gesamtabstand = 0g)', icon: '💪', rarity: 'epic', earnedTogether: true },
  { id: 'team_taktiker', title: 'Taktiker', description: 'Ein Team gewinnt das Spiel ohne je in einer Runde den niedrigsten Einzelabstand aller Spieler gehabt zu haben', icon: '🧠', rarity: 'epic', earnedTogether: true },
  { id: 'team_underdog', title: 'Underdog-Team', description: 'Nach der Hälfte der Runden auf dem letzten Platz (meiste Strafpunkte) und am Ende trotzdem gewonnen', icon: '🐾', rarity: 'legendary', earnedTogether: true },
  { id: 'team_champions', title: 'Championswieg-Team', description: 'Der Team-Gesamtabstand weicht in keiner Runde mehr als 5g vom eigenen Durchschnitt ab', icon: '🏆', rarity: 'epic', earnedTogether: true },
  { id: 'team_nerven', title: 'Nerven aus Stahl', description: 'In der letzten Runde vom letzten Platz auf den ersten Platz gekommen', icon: '🔩', rarity: 'legendary', earnedTogether: true },
  { id: 'team_schnapps', title: 'Schnappsteam', description: 'Ein Team hat in 2 aufeinanderfolgenden Runden einen Gesamtabstand mit einer Schnappszahl erreicht', icon: '🥂', rarity: 'rare', earnedTogether: true },
  { id: 'team_spiegel', title: 'Spiegelteams', description: 'Zwei Teams haben in einer Runde gespiegelte Gesamtabstände (z.B. 12g & 21g)', icon: '🪞', rarity: 'epic', earnedTogether: true },
  { id: 'team_gleichstand', title: 'Gleichstand-Könige', description: 'Ein Team hatte in 3 aufeinanderfolgenden Runden Gleichstand mit mindestens einem anderen Team', icon: '👑', rarity: 'rare', earnedTogether: true },
  { id: 'team_unschlagbar', title: 'Mehr Jungfrauen', description: 'Ein Team bekommt im gesamten Spiel keinen einzigen Strafpunkt', icon: '😇', rarity: 'legendary', earnedTogether: true },
  { id: 'team_pechvoegel', title: 'Pechvögel', description: 'Ein Team hat 3 mal im Spiel eine Schnappszahl als Gesamtabstand erreicht und dadurch Strafpunkte erhalten', icon: '🐦', rarity: 'common', earnedTogether: true },

  // Turnier Achievements
  { id: 'tournament_gold', title: 'Goldwaage', description: 'Sieger des Finales (Platz 1 im Finaltisch)', icon: '🥇', rarity: 'legendary' },
  { id: 'tournament_silver', title: 'Silberwaage', description: '2. Platz im Finale des Turniers', icon: '🥈', rarity: 'epic' },
  { id: 'tournament_bronze', title: 'Bronzewaage', description: '3. Platz im Finale des Turniers', icon: '🥉', rarity: 'rare' },
  { id: 'tournament_second_chance_finalist', title: 'Ohne Proben nach oben', description: 'Über den Second Chance Tisch ins Finale eingezogen', icon: '🔄', rarity: 'epic' },
  { id: 'tournament_second_chance_winner', title: 'Unerwarteter Favorit', description: 'War im Second Chance Tisch und hat das Turnier gewonnen', icon: '🎭', rarity: 'legendary' },
  { id: 'tournament_schnapskoenig', title: 'Schnaps-König des Turniers', description: 'Die meisten Schnäpse im gesamten Turnier getrunken', icon: '🍻', rarity: 'epic' },
  { id: 'tournament_best_avg', title: 'Nah dran', description: 'Den kleinsten Durchschnitt über alle Tische im Turnier', icon: '🎯', rarity: 'rare' },
  { id: 'tournament_avg_better_than_rank', title: 'Weggeschnappt', description: 'Bester Durchschnitt im Turnier, aber wegen Strafpunkten schlechter als Platz 4 im Finale', icon: '😤', rarity: 'epic' },
  { id: 'tournament_tischkoenig', title: 'Final-Favorit', description: 'Niedrigster Gesamtscore aller Spieler in der Vorrunde', icon: '👑', rarity: 'epic' },
  { id: 'tournament_sauber', title: 'Sauber geblieben', description: 'Das Finale erreicht und im gesamten Turnier keinen einzigen Schnaps getrunken', icon: '✨', rarity: 'epic' },
  { id: 'tournament_eiserner_wille', title: 'Eiserner Wille', description: 'Aus dem Second Chance Tisch bis ins Finale und dort unter die Top 3 gekommen', icon: '🛡️', rarity: 'epic' },
  { id: 'tournament_durchstarter', title: 'Durchstarter', description: 'Durchschnittsabstand im Finale war besser als in der Vorrunde', icon: '🚀', rarity: 'rare' },
  { id: 'tournament_konstanz', title: 'Konstanz-Monster', description: 'Das Finale erreicht und an allen gespielten Tischen einen Ø Abstand unter 15,0g gehabt', icon: '📏', rarity: 'epic' },
  { id: 'tournament_streber', title: 'Streber', description: 'Sowohl Vorrundentisch als auch Finaltisch gewonnen', icon: '🤓', rarity: 'legendary' },
  { id: 'tournament_dominator', title: 'Tisch-Dominator', description: 'Vorrundentisch mit mindestens 10g Vorsprung gewonnen', icon: '💥', rarity: 'epic' },
  { id: 'tournament_marathon', title: 'Marathon-Mann', description: 'Vorrunde, Second Chance und Finale gespielt', icon: '🏃', rarity: 'epic' },
  { id: 'tournament_pechvogel', title: 'Pechvogel des Turniers', description: 'Bester Ø Abstand im Finale, aber nicht gewonnen', icon: '😭', rarity: 'rare' },
  { id: 'tournament_stehauf', title: 'Stehaufmännchen', description: 'In der Vorrunde Letzter an seinem Tisch, aber im Finale nicht Letzter', icon: '🧗', rarity: 'rare' },
  { id: 'tournament_minimalist', title: 'Der Minimalist', description: 'Im Finale genau den 4. Platz belegt', icon: '🤏', rarity: 'common' },

  // Monatliche Standardspiel-Siege (12x Common, Januar bis Dezember)
  ...MONTHLY_STANDARD_ACHIEVEMENTS.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    icon: m.fallbackEmoji,
    rarity: m.rarity,
  })),

  // 1v1-Duell-Achievements (Grundstock, Etappe C)
  ...DUEL_ACHIEVEMENTS_DEFINITIONS.map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    icon: d.icon,
    rarity: d.rarity,
    ...(d.earnedTogether ? { earnedTogether: true } : {}),
  })),
];

export type AchievementRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface AchievementMeta {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
  earnedTogether?: boolean;
  isKnown: boolean;
}

export interface LegacyAchievementMetaRow {
  title?: string | null;
  description?: string | null;
  icon?: string | null;
  rarity?: string | null;
  earnedTogether?: boolean | null;
  earned_together?: boolean | null;
}

const VALID_ACHIEVEMENT_RARITIES: ReadonlySet<string> = new Set([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
]);

const MASTER_ACHIEVEMENTS_BY_ID = new Map(
  MASTER_ACHIEVEMENTS_DEFINITIONS.map((def) => [def.id, def])
);

const loggedUnknownAchievementIds = new Set<string>();

function normalizeAchievementRarity(raw?: string | null): AchievementRarity {
  const lowered = String(raw ?? '').trim().toLowerCase();
  if (VALID_ACHIEVEMENT_RARITIES.has(lowered)) {
    return lowered as AchievementRarity;
  }
  return 'common';
}

export function hasAchievementDefinition(achievementId?: string | null): boolean {
  const normalizedId = String(achievementId ?? '').trim();
  if (!normalizedId) return false;
  return MASTER_ACHIEVEMENTS_BY_ID.has(normalizedId);
}

export function getUnknownAchievementIds(): string[] {
  return Array.from(loggedUnknownAchievementIds).sort();
}

/**
 * Zentrale Nachschlage-Funktion für Achievement-Metadaten (Single Source of Truth: MASTER_ACHIEVEMENTS_DEFINITIONS).
 * Für unbekannte IDs (nicht in der Code-Liste) wird eine fehlertolerante Reserve aus ggf. vorhandenen
 * DB-Zeilenwerten oder neutralen Platzhaltern zurückgegeben und die ID einmalig inkl. Gesamtliste im Debug-Log gemeldet.
 */
export function getAchievementMeta(
  achievementId?: string | null,
  legacyRow?: LegacyAchievementMetaRow | null
): AchievementMeta {
  const normalizedId = String(achievementId ?? '').trim();
  const def = normalizedId ? MASTER_ACHIEVEMENTS_BY_ID.get(normalizedId) : undefined;

  if (def) {
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      icon: def.icon,
      rarity: def.rarity,
      ...(def.earnedTogether ? { earnedTogether: true } : {}),
      isKnown: true,
    };
  }

  const logKey = normalizedId || '(leer)';
  if (!loggedUnknownAchievementIds.has(logKey)) {
    loggedUnknownAchievementIds.add(logKey);
    console.debug(
      `[Achievements] Unbekannte achievement_id: "${logKey}" | Gesamtliste unbekannter IDs (${loggedUnknownAchievementIds.size}):`,
      Array.from(loggedUnknownAchievementIds).sort()
    );
  }

  const fallbackTitle = String(legacyRow?.title ?? '').trim() || 'Unbekanntes Achievement';
  const fallbackIcon = String(legacyRow?.icon ?? '').trim() || '🏆';
  const fallbackDescription = String(legacyRow?.description ?? '').trim();
  const fallbackRarity = normalizeAchievementRarity(legacyRow?.rarity);
  const fallbackTogether = Boolean(legacyRow?.earnedTogether ?? legacyRow?.earned_together);

  return {
    id: normalizedId,
    title: fallbackTitle,
    description: fallbackDescription,
    icon: fallbackIcon,
    rarity: fallbackRarity,
    ...(fallbackTogether ? { earnedTogether: true } : {}),
    isKnown: false,
  };
}


export function getTeamAlternatingPlayerSequence(teams: Team[]): Array<{ playerId: string; teamId: string }> {
  const sequence: Array<{ playerId: string; teamId: string }> = [];
  if (!teams || teams.length === 0) return sequence;
  const maxTeamSize = Math.max(...teams.map(t => t.playerIds.length));
  for (let m = 0; m < maxTeamSize; m++) {
    for (let t = 0; t < teams.length; t++) {
      if (m < teams[t].playerIds.length) {
        sequence.push({
          playerId: teams[t].playerIds[m],
          teamId: teams[t].id
        });
      }
    }
  }
  return sequence;
}

export function toExactIntDistance(rawDist: number): number | null {
  if (typeof rawDist !== 'number' || !Number.isFinite(rawDist)) return null;
  const abs = Math.abs(rawDist);
  const rounded = Math.round(abs);
  if (Math.abs(abs - rounded) < 1e-6 && Number.isInteger(rounded)) {
    return rounded;
  }
  return null;
}

export function extractExactIntDistances(dists: number[]): number[] | null {
  if (!Array.isArray(dists) || dists.length === 0) return null;
  const result: number[] = [];
  for (let i = 0; i < dists.length; i++) {
    const parsed = toExactIntDistance(dists[i]);
    if (parsed === null) return null;
    result.push(parsed);
  }
  return result;
}

export function isPrimeDistance(rawDist: number): boolean {
  const n = toExactIntDistance(rawDist);
  if (n === null || n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let i = 3; i * i <= n; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

export function areAllPrimeDistances(dists: number[], minLength: number = 2): boolean {
  const ints = extractExactIntDistances(dists);
  if (!ints || ints.length < minLength) return false;
  return ints.every(n => isPrimeDistance(n));
}

export function areAllEvenDistances(dists: number[], minLength: number = 2): boolean {
  const ints = extractExactIntDistances(dists);
  if (!ints || ints.length < minLength) return false;
  return ints.every(n => n % 2 === 0);
}

export function areAllOddDistances(dists: number[], minLength: number = 2): boolean {
  const ints = extractExactIntDistances(dists);
  if (!ints || ints.length < minLength) return false;
  return ints.every(n => Math.abs(n % 2) === 1);
}

export function hasFullAlternatingParity(dists: number[], minLength: number = 3): boolean {
  const ints = extractExactIntDistances(dists);
  if (!ints || ints.length < minLength) return false;
  for (let i = 1; i < ints.length; i++) {
    if (Math.abs(ints[i] % 2) === Math.abs(ints[i - 1] % 2)) {
      return false;
    }
  }
  return true;
}

export function hasTurboRollercoasterPattern(
  dists: number[],
  minStages: number = 3,
  minDirectionChanges: number = 3
): boolean {
  const ints = extractExactIntDistances(dists);
  if (!ints || ints.length < minStages) return false;
  let prevDir = 0;
  let changes = 0;
  for (let i = 1; i < ints.length; i++) {
    const delta = ints[i] - ints[i - 1];
    if (delta === 0) continue;
    const dir = delta > 0 ? 1 : -1;
    if (prevDir !== 0 && dir !== prevDir) {
      changes++;
    }
    prevDir = dir;
  }
  return changes >= minDirectionChanges;
}

export function areAllDivisibleBy5(dists: number[], minLength: number = 2): boolean {
  const ints = extractExactIntDistances(dists);
  if (!ints || ints.length < minLength) return false;
  return ints.every(n => n % 5 === 0);
}

export function hasConsecutiveDoubleZero(dists: number[]): boolean {
  if (!Array.isArray(dists) || dists.length < 2) return false;
  for (let i = 0; i < dists.length - 1; i++) {
    if (toExactIntDistance(dists[i]) === 0 && toExactIntDistance(dists[i + 1]) === 0) {
      return true;
    }
  }
  return false;
}

export function hasFirstStageZero(dists: number[]): boolean {
  if (!Array.isArray(dists) || dists.length < 1) return false;
  return toExactIntDistance(dists[0]) === 0;
}

export function isSchnappszahl(n: number): boolean {
  if (typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n) || n < 10) {
    return false;
  }
  const str = String(n);
  return str.length >= 2 && str.split('').every(ch => ch === str[0]);
}

export function adjacentSchnappszahl(target: number, matchingWeight?: number): number | null {
  if (typeof target !== 'number' || !Number.isFinite(target) || !Number.isInteger(target)) {
    return null;
  }
  if (isSchnappszahl(target)) {
    return null;
  }
  const candidates: number[] = [];
  if (isSchnappszahl(target - 1)) candidates.push(target - 1);
  if (isSchnappszahl(target + 1)) candidates.push(target + 1);
  if (candidates.length === 0) return null;
  if (typeof matchingWeight === 'number' && candidates.includes(matchingWeight)) {
    return matchingWeight;
  }
  return candidates[0];
}

export function isSchnappszahlOrSmoothHundred(val: number): boolean {
  if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val) || val <= 0) {
    return false;
  }
  if (val >= 100 && val % 100 === 0) {
    return true;
  }
  if (SPECIAL_NUMBERS.includes(val)) {
    return true;
  }
  return isSchnappszahl(val);
}

export const MULTI_TRIGGER_PER_GAME_ACHIEVEMENT_IDS = [
  'standard_blauer_panzer',
  'standard_roter_panzer',
  'standard_gruener_panzer',
  'standard_banane',
  'standard_power_stern',
  'standard_blitz',
  'standard_pilz',
  'standard_bullet_bill',
  'standard_drei_gruene_panzer',
  'standard_robin_hood',
  'standard_bogey',
  'standard_double_bogey',
  'standard_par',
  'standard_birdie',
  'standard_albatross',
  'standard_hole_in_one',
  'standard_schnappsfalle',
  'standard_fallenkarte_aktiviert',
  'standard_ins_eigene_loch_gefallen',
  'standard_doppelschnappsfalle',
  'standard_vorsichtiger_schluck',
  'standard_eine_gosch_voll'
];

export const ACHIEVEMENT_ROUND_OFFSET_MS = 6 * 60 * 1000; // Mindestens 6 Minuten Abstand für Supabase-Dublettenschutz

export function computeStandardRanksPerRound(
  players: Player[],
  completedRounds: Round[],
  tournamentMode: boolean = true
): {
  playerIds: string[];
  ranksPerRound: number[][];
  rankMapsPerRound: Array<Record<string, number>>;
  sortedPlayerIdsPerRound: string[][];
  disqualifiedMapsPerRound: Array<Record<string, boolean>>;
  participatedMapsPerRound: Array<Record<string, boolean>>;
} {
  const playerIds = players.map(p => p.id);
  const ranksPerRound: number[][] = [];
  const rankMapsPerRound: Array<Record<string, number>> = [];
  const sortedPlayerIdsPerRound: string[][] = [];
  const disqualifiedMapsPerRound: Array<Record<string, boolean>> = [];
  const participatedMapsPerRound: Array<Record<string, boolean>> = [];

  if (!players.length || !completedRounds.length) {
    return {
      playerIds,
      ranksPerRound,
      rankMapsPerRound,
      sortedPlayerIdsPerRound,
      disqualifiedMapsPerRound,
      participatedMapsPerRound
    };
  }

  const schnaepseById: Record<string, number> = {};
  const disqById: Record<string, boolean> = {};
  players.forEach(p => {
    schnaepseById[p.id] = 0;
    disqById[p.id] = false;
  });

  for (let rIdx = 0; rIdx < completedRounds.length; rIdx++) {
    const round = completedRounds[rIdx];
    const playersBeforeRound = players.map(p => ({
      ...p,
      schnaepse: schnaepseById[p.id] || 0,
      isDisqualified: disqById[p.id] || false
    }));

    const summary = getRoundSummary(round, playersBeforeRound, tournamentMode);
    const participatedThisRound: Record<string, boolean> = {};

    players.forEach(p => {
      const hasResult = round.results && round.results[p.id] !== undefined;
      participatedThisRound[p.id] = !disqById[p.id] && hasResult;
      if (disqById[p.id]) return;

      const pts = summary.pointsToAward.filter(id => id === p.id).length;
      schnaepseById[p.id] = (schnaepseById[p.id] || 0) + pts;

      if (!round.isFinal && tournamentMode && hasResult) {
        const dist = Math.abs(round.results[p.id] - round.targetWeight);
        if (dist >= 50) {
          disqById[p.id] = true;
        }
      }
    });

    const roundsSlice = completedRounds.slice(0, rIdx + 1);
    const hasNonFinal = roundsSlice.some(rs => !rs.isFinal);

    const scoreItems = players.map(p => {
      let avg = 0;
      if (hasNonFinal) {
        avg = calculateAverageDistance(p.id, roundsSlice);
      } else {
        const w = round.results[p.id];
        const t = (round.isFinal && round.individualTargets) ? round.individualTargets[p.id] : round.targetWeight;
        avg = w !== undefined && t !== undefined ? Math.abs(w - t) : 0;
      }
      const schnaepse = schnaepseById[p.id] || 0;
      return {
        id: p.id,
        name: p.name,
        avg,
        schnaepse,
        total: avg + schnaepse,
        isDisqualified: disqById[p.id] || false
      };
    });

    const ranked = calculateCompetitionRanks(scoreItems);
    const rankMap: Record<string, number> = {};
    ranked.forEach(item => {
      rankMap[item.id] = item.rank;
    });

    ranksPerRound.push(playerIds.map(pid => rankMap[pid] ?? players.length));
    rankMapsPerRound.push(rankMap);
    sortedPlayerIdsPerRound.push(ranked.map(item => item.id));
    disqualifiedMapsPerRound.push({ ...disqById });
    participatedMapsPerRound.push(participatedThisRound);
  }

  return {
    playerIds,
    ranksPerRound,
    rankMapsPerRound,
    sortedPlayerIdsPerRound,
    disqualifiedMapsPerRound,
    participatedMapsPerRound
  };
}

export const checkAchievements = (
  players: Player[],
  rounds: Round[],
  teams: Team[] = [],
  isEndOfGame: boolean = false,
  previouslyEarned: Achievement[] = [],
  roundHistory?: RoundHistoryData,
  baseTimestampMs?: number,
  tournamentMode: boolean = true,
  gameMode: string = 'standard',
  alreadyUnlockedIdsByPlayer?: Record<string, ReadonlySet<string>>
): Achievement[] => {
  if (teams && teams.length > 0) return [];
  if (!players || players.length === 0 || !rounds || rounds.length === 0) {
    return [];
  }

  const completedRounds = rounds.filter(r => r.results && Object.keys(r.results).length > 0);
  if (completedRounds.length === 0) return [];

  const achievementMap: Record<string, {
    id: string;
    title: string;
    description: string;
    icon: string;
    rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
    earnedTogether?: boolean;
    earnedBy: Set<string>;
  }> = {};

  MASTER_ACHIEVEMENTS_DEFINITIONS.forEach(def => {
    if (
      !def.id.startsWith('speed_') &&
      !def.id.startsWith('team_') &&
      !def.id.startsWith('tournament_') &&
      !def.id.startsWith('duel_')
    ) {
      achievementMap[def.id] = {
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        rarity: def.rarity,
        earnedTogether: def.earnedTogether,
        earnedBy: new Set<string>()
      };
    }
  });

  const playerRoundData: Record<string, Array<{
    roundIndex: number;
    weight: number;
    target: number;
    dist: number;
    isMinDistInRound: boolean;
    isMaxDistInRound: boolean;
    isSecondMinDistInRound: boolean;
  }>> = {};

  players.forEach(p => {
    playerRoundData[p.id] = [];
  });

  completedRounds.forEach((r, rIdx) => {
    const activePlayerIdsInRound = players
      .filter(p => r.results[p.id] !== undefined)
      .map(p => p.id);

    if (activePlayerIdsInRound.length === 0) return;

    const roundDistances: Record<string, number> = {};
    activePlayerIdsInRound.forEach(pid => {
      const w = r.results[pid];
      const target = (r.isFinal && r.individualTargets) ? r.individualTargets[pid] : r.targetWeight;
      roundDistances[pid] = Math.abs(w - target);
    });

    const distValues = Object.values(roundDistances);
    const minDist = Math.min(...distValues);
    const maxDist = Math.max(...distValues);

    const sortedUniqueDists = Array.from(new Set(distValues)).sort((a, b) => a - b);
    const secondMinDist = sortedUniqueDists.length > 1 ? sortedUniqueDists[1] : null;

    activePlayerIdsInRound.forEach(pid => {
      const w = r.results[pid];
      const target = (r.isFinal && r.individualTargets) ? r.individualTargets[pid] : r.targetWeight;
      const dist = roundDistances[pid];

      playerRoundData[pid].push({
        roundIndex: rIdx,
        weight: w,
        target,
        dist,
        isMinDistInRound: dist === minDist,
        isMaxDistInRound: dist === maxDist,
        isSecondMinDistInRound: secondMinDist !== null && dist === secondMinDist,
      });
    });
  });

  const hasNonFinalRounds = completedRounds.some(r => !r.isFinal);
  const getOfficialAvg = (pid: string): number => {
    if (hasNonFinalRounds) {
      return calculateAverageDistance(pid, completedRounds);
    }
    const pd = playerRoundData[pid] || [];
    return pd.length > 0 ? pd.reduce((acc, d) => acc + d.dist, 0) / pd.length : 0;
  };

  // Check player-specific achievements
  players.forEach(p => {
    const pData = playerRoundData[p.id] || [];
    if (pData.length === 0) return;

    // --- 1) Precision & Event Achievements (Counted for all players during their active rounds) ---
    let currStreak = 0;
    let maxStreak = 0;
    pData.forEach(d => {
      if (d.dist < 5) {
        currStreak++;
        if (currStreak > maxStreak) maxStreak = currStreak;
      } else {
        currStreak = 0;
      }
    });
    if (maxStreak >= 3) achievementMap.sharpshooter.earnedBy.add(p.name);

    const exactHitsCount = pData.filter(d => d.dist === 0).length;
    if (exactHitsCount >= 3) achievementMap.bullseye_king.earnedBy.add(p.name);

    // Blitzstart: Direkt in der 1. Runde des Spiels exakt 0g Abstand
    if (pData.some(d => d.roundIndex === 0 && toExactIntDistance(d.dist) === 0)) {
      achievementMap.blitzstart.earnedBy.add(p.name);
    }

    // Doppel-Treffer: Zwei aufeinanderfolgende Runden exakt 0g Abstand
    if (pData.length >= 2) {
      for (let i = 0; i < pData.length - 1; i++) {
        if (
          pData[i + 1].roundIndex === pData[i].roundIndex + 1 &&
          toExactIntDistance(pData[i].dist) === 0 &&
          toExactIntDistance(pData[i + 1].dist) === 0
        ) {
          achievementMap.double_hit.earnedBy.add(p.name);
          break;
        }
      }
    }

    for (let i = 0; i <= pData.length - 3; i++) {
      const d1 = pData[i].dist;
      const d2 = pData[i + 1].dist;
      const d3 = pData[i + 2].dist;
      if (Math.max(d1, d2, d3) - Math.min(d1, d2, d3) <= 1) {
        achievementMap.poker_face.earnedBy.add(p.name);
        break;
      }
    }

    // Kleine Straße (3 aufeinanderfolgende Runden mit jeweils +1g oder -1g Differenz)
    if (pData.length >= 3) {
      for (let i = 0; i <= pData.length - 3; i++) {
        const contiguous =
          pData[i + 1].roundIndex === pData[i].roundIndex + 1 &&
          pData[i + 2].roundIndex === pData[i + 1].roundIndex + 1;
        if (!contiguous) continue;
        const step1 = pData[i + 1].dist - pData[i].dist;
        const step2 = pData[i + 2].dist - pData[i + 1].dist;
        if ((step1 === 1 && step2 === 1) || (step1 === -1 && step2 === -1)) {
          achievementMap.small_straight.earnedBy.add(p.name);
          break;
        }
      }
    }

    // Große Straße (5 aufeinanderfolgende Runden mit jeweils +1g oder -1g Differenz)
    if (pData.length >= 5) {
      for (let i = 0; i <= pData.length - 5; i++) {
        let contiguous = true;
        let allAsc = true;
        let allDesc = true;
        for (let k = 1; k < 5; k++) {
          if (pData[i + k].roundIndex !== pData[i + k - 1].roundIndex + 1) {
            contiguous = false;
            break;
          }
          const step = pData[i + k].dist - pData[i + k - 1].dist;
          if (step !== 1) allAsc = false;
          if (step !== -1) allDesc = false;
        }
        if (contiguous && (allAsc || allDesc)) {
          achievementMap.large_straight.earnedBy.add(p.name);
          break;
        }
      }
    }

    if (pData.some(d => d.dist > 35)) {
      achievementMap.catastrophe.earnedBy.add(p.name);
    }

    const schnapsCount = pData.filter(d => SPECIAL_NUMBERS.includes(d.weight)).length;
    if (schnapsCount >= 2) achievementMap.schnapps_hunter.earnedBy.add(p.name);

    if (pData.some(d => d.weight === 77)) {
      achievementMap.triple_seven.earnedBy.add(p.name);
    }

    if (pData.some(d => d.weight === 67)) {
      achievementMap.six_seven.earnedBy.add(p.name);
    }

    if (pData.some(d => d.weight === 420)) {
      achievementMap.four_twenty.earnedBy.add(p.name);
    }

    if (pData.some(d => d.weight === 69)) {
      achievementMap.sixty_nine.earnedBy.add(p.name);
    }

    if (pData.some(d => [100, 200, 300].includes(d.weight))) {
      achievementMap.round_number.earnedBy.add(p.name);
    }

    const closeCount = pData.filter(d => d.dist === 1).length;
    if (closeCount >= 2) achievementMap.so_close.earnedBy.add(p.name);

    if (pData.some(d => d.dist === 49)) {
      achievementMap.near_death.earnedBy.add(p.name);
    }

    if (pData.some(d => d.weight < d.target - 20)) {
      achievementMap.thirsty.earnedBy.add(p.name);
    }

    completedRounds.forEach((r, rIdx) => {
      if (r.announcingPlayerId === p.id) {
        // RÜCKWÄRTSKOMPATIBILITÄT / FINALE AUSSCHLIESSEN:
        // Hellseher (prophet), Stratege (strategist) sowie Ansage-Achievements werden im Finale nicht vergeben.
        if (r.isFinal) return;

        // Old Reliable: 480g als Zielgewicht angesagt (max. 1x pro Spieler und Spiel)
        if (r.targetWeight === 480) {
          achievementMap.standard_old_reliable.earnedBy.add(p.name);
        }

        const pWeight = r.results[p.id];
        const pTarget = r.targetWeight;
        if (pWeight !== undefined && Math.abs(pWeight - pTarget) === 0) {
          achievementMap.prophet.earnedBy.add(p.name);
        }

        // Runde-1-Ansage-Achievements: Netz (am weitesten daneben) & Aufschlag-Ass (am nächsten dran)
        if (rIdx === 0 && pWeight !== undefined) {
          const pDataRound1 = pData.find(d => d.roundIndex === 0);
          const round1Participants = players.filter(pl => r.results[pl.id] !== undefined);
          if (pDataRound1 && round1Participants.length >= 2) {
            if (pDataRound1.isMaxDistInRound) {
              achievementMap.standard_netz.earnedBy.add(p.name);
            }
            if (pDataRound1.isMinDistInRound) {
              achievementMap.standard_aufschlag_ass.earnedBy.add(p.name);
            }
          }
        }

        const someoneElseExactHit = players.some(other => {
          if (other.id === p.id) return false;
          const ow = r.results[other.id];
          if (ow === undefined) return false;
          const ot = r.targetWeight;
          return Math.abs(ow - ot) === 0;
        });

        if (someoneElseExactHit) {
          achievementMap.strategist.earnedBy.add(p.name);
        }
      }

      if (r.isFinal && r.individualTargets && r.individualTargets[p.id] !== undefined && r.results[p.id] !== undefined) {
        const estDist = Math.abs(r.results[p.id] - r.individualTargets[p.id]);
        if (estDist === 0) {
          achievementMap.calculator.earnedBy.add(p.name);
        }
      }
    });

    // --- 2) End-of-Game & Full Game Achievements (EXCLUDE disqualified players) ---
    if (isEndOfGame && !p.isDisqualified) {
      const avgDist = getOfficialAvg(p.id);

      // "Tropfen für Tropfen" (drop_by_drop): Abstand in jeder gespielten Runde <= 5g
      if (pData.length >= 1 && pData.every(d => d.dist <= 5)) {
        achievementMap.drop_by_drop.earnedBy.add(p.name);
      }

      if (avgDist < 3.5) {
        achievementMap.millimeter.earnedBy.add(p.name);
      }

      if (pData.every(d => d.dist === 0)) {
        achievementMap.perfect_balance.earnedBy.add(p.name);
      }

      {
        if (p.schnaepse === 0) {
          achievementMap.perfectionist.earnedBy.add(p.name);
        }

        if (pData.length === completedRounds.length && pData.every(d => d.isMaxDistInRound)) {
          achievementMap.lead_hand.earnedBy.add(p.name);
        }

        if (pData.length === completedRounds.length && pData.every(d => d.dist >= 15 && d.dist <= 25)) {
          achievementMap.consistently_bad.earnedBy.add(p.name);
        }

        if (p.schnaepse >= 5 && pData.every(d => !d.isMaxDistInRound)) {
          achievementMap.unlucky_bird.earnedBy.add(p.name);
        }

        if (pData.length === completedRounds.length && pData.every(d => d.isSecondMinDistInRound)) {
          achievementMap.eternal_second.earnedBy.add(p.name);
        }

        if (pData.length === completedRounds.length && pData.every(d => d.weight < d.target)) {
          achievementMap.guzzler.earnedBy.add(p.name);
        }

        if (pData.length === completedRounds.length) {
          const isOutsiderInAll = completedRounds.every(r => {
            const pW = r.results[p.id];
            if (pW === undefined) return true;
            return Object.entries(r.results).every(([otherId, otherW]) => {
              if (otherId === p.id) return true;
              return Math.abs(pW - otherW) >= 10;
            });
          });
          if (isOutsiderInAll) {
            achievementMap.outsider.earnedBy.add(p.name);
          }
        }

        if (pData.length === completedRounds.length && pData.length >= 2) {
          let isRising = true;
          for (let i = 1; i < pData.length; i++) {
            if (pData[i].dist >= pData[i - 1].dist) {
              isRising = false;
              break;
            }
          }
          if (isRising) achievementMap.rising_star.earnedBy.add(p.name);
        }

        if (pData.length === completedRounds.length && pData.length >= 2) {
          let isFalling = true;
          for (let i = 1; i < pData.length; i++) {
            if (pData[i].dist <= pData[i - 1].dist) {
              isFalling = false;
              break;
            }
          }
          if (isFalling) achievementMap.falling_star.earnedBy.add(p.name);
        }

        if (pData.length >= 4) {
          for (let i = 0; i <= pData.length - 4; i++) {
            const slice = pData.slice(i, i + 4);
            const isBW = slice[0].isMinDistInRound && slice[1].isMaxDistInRound && slice[2].isMinDistInRound && slice[3].isMaxDistInRound;
            const isWB = slice[0].isMaxDistInRound && slice[1].isMinDistInRound && slice[2].isMaxDistInRound && slice[3].isMinDistInRound;
            if (isBW || isWB) {
              achievementMap.rollercoaster.earnedBy.add(p.name);
              break;
            }
          }
        }

        if (pData.length >= 3 && pData[0].isMaxDistInRound && pData[1].isMaxDistInRound && pData[2].isMaxDistInRound && avgDist < 5.0) {
          achievementMap.sandbagging.earnedBy.add(p.name);
        }

        // Ganzheitliche Muster-Achievements über alle Runden von Anfang bis Ende
        if (pData.length === completedRounds.length) {
          const allPlayerDists = pData.map(d => d.dist);
          if (areAllPrimeDistances(allPlayerDists, 2)) {
            achievementMap.prime_master.earnedBy.add(p.name);
          }
          if (areAllEvenDistances(allPlayerDists, 2)) {
            achievementMap.even_line.earnedBy.add(p.name);
          }
          if (areAllOddDistances(allPlayerDists, 2)) {
            achievementMap.odd_track.earnedBy.add(p.name);
          }
          if (hasFullAlternatingParity(allPlayerDists, 3)) {
            achievementMap.zigzag_course.earnedBy.add(p.name);
          }
          if (areAllDivisibleBy5(allPlayerDists, 2)) {
            achievementMap.five_rhythm.earnedBy.add(p.name);
          }
        }
      }
    }
  });

  // Zwillinge (beliebige Paare in 3+ Runden): Spieler hatte in >= 3 Runden exakt dasselbe Gewicht wie mindestens ein anderer Spieler
  players.forEach(p => {
    let roundsWithAnyTwin = 0;
    completedRounds.forEach(r => {
      const w = r.results[p.id];
      if (typeof w !== 'number' || Number.isNaN(w)) return;
      const hasTwinInRound = players.some(other => {
        if (other.id === p.id) return false;
        const otherW = r.results[other.id];
        return typeof otherW === 'number' && !Number.isNaN(otherW) && otherW === w;
      });
      if (hasTwinInRound) {
        roundsWithAnyTwin++;
      }
    });
    if (roundsWithAnyTwin >= 3) {
      achievementMap.twins.earnedBy.add(p.name);
    }
  });

  // Pairwise achievements (Doppelgänger, Spiegelzahl, Schatten)
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const p1 = players[i];
      const p2 = players[j];

      let sameWeightRoundsCount = 0;
      completedRounds.forEach(r => {
        const w1 = r.results[p1.id];
        const w2 = r.results[p2.id];
        if (typeof w1 === 'number' && !Number.isNaN(w1) && typeof w2 === 'number' && !Number.isNaN(w2)) {
          if (w1 === w2) {
            sameWeightRoundsCount++;
          }
        }
      });

      if (sameWeightRoundsCount >= 3) {
        achievementMap.doppelganger.earnedBy.add(p1.name);
        achievementMap.doppelganger.earnedBy.add(p2.name);
      }

      completedRounds.forEach(r => {
        const w1 = r.results[p1.id];
        const w2 = r.results[p2.id];
        if (typeof w1 === 'number' && !Number.isNaN(w1) && typeof w2 === 'number' && !Number.isNaN(w2)) {
          const s1 = String(w1);
          const s2 = String(w2);
          if (s1.length > 1 && s1 !== s2 && s1 === s2.split('').reverse().join('')) {
            achievementMap.mirror_number.earnedBy.add(p1.name);
            achievementMap.mirror_number.earnedBy.add(p2.name);
          }
        }
      });

      if (isEndOfGame && !p1.isDisqualified && !p2.isDisqualified && completedRounds.length >= 1) {
        const isShadowAll = completedRounds.every(r => {
          const w1 = r.results[p1.id];
          const w2 = r.results[p2.id];
          if (typeof w1 !== 'number' || Number.isNaN(w1) || typeof w2 !== 'number' || Number.isNaN(w2)) return false;
          return Math.abs(w1 - w2) <= 2;
        });
        if (isShadowAll) {
          achievementMap.shadow.earnedBy.add(p1.name);
          achievementMap.shadow.earnedBy.add(p2.name);
        }
      }
    }
  }

  // End of game group achievements (Schnäpse-König, Lucky Loser, Comeback, Gleichgewicht)
  if (isEndOfGame) {
    const nonDisqualifiedPlayers = players.filter(p => !p.isDisqualified);
    const candidatePlayers = nonDisqualifiedPlayers.length > 0 ? nonDisqualifiedPlayers : players;

    const maxSchnaepse = Math.max(...candidatePlayers.map(p => p.schnaepse));
    if (maxSchnaepse > 0) {
      candidatePlayers.filter(p => p.schnaepse === maxSchnaepse).forEach(p => {
        achievementMap.schnaepse_king.earnedBy.add(p.name);
      });
    }

    const playerTotalScores = candidatePlayers.map(p => {
      const avg = getOfficialAvg(p.id);
      return {
        id: p.id,
        name: p.name,
        avg,
        avgDist: avg,
        schnaepse: p.schnaepse,
        total: avg + p.schnaepse,
        totalScore: avg + p.schnaepse,
        isDisqualified: p.isDisqualified
      };
    });

    if (playerTotalScores.length > 0) {
      const minTotalScore = Math.min(...playerTotalScores.map(p => p.totalScore));
      const rankedFinal = calculateCompetitionRanks(playerTotalScores);
      const winnerIds = new Set(rankedFinal.filter(r => r.rank === 1).map(r => r.id));

      if (maxSchnaepse > 0) {
        playerTotalScores.forEach(p => {
          if (p.schnaepse === maxSchnaepse && Math.abs(p.totalScore - minTotalScore) < 0.0001) {
            achievementMap.lucky_loser.earnedBy.add(p.name);
          }
        });
      }

      // Nach Runde 1 Letzter: Offizielle Rangliste nach Runde 1 (Distanz + Strafpunkte der 1. Runde)
      const firstRound = completedRounds[0];
      const round1Summary = getRoundSummary(firstRound, candidatePlayers);
      const round1Standings = candidatePlayers
        .filter(p => firstRound.results[p.id] !== undefined)
        .map(p => {
          const target1 = (firstRound.isFinal && firstRound.individualTargets)
            ? (firstRound.individualTargets[p.id] ?? firstRound.targetWeight)
            : firstRound.targetWeight;
          const dist1 = Math.abs(firstRound.results[p.id] - target1);
          const pts1 = round1Summary.pointsToAward.filter(id => id === p.id).length;
          return {
            id: p.id,
            name: p.name,
            avg: dist1,
            schnaepse: pts1,
            total: dist1 + pts1
          };
        });

      const rankedAfterR1 = calculateCompetitionRanks(round1Standings);
      const maxRank1 = rankedAfterR1.length > 0 ? Math.max(...rankedAfterR1.map(r => r.rank)) : 1;
      const lastInRound1Ids = new Set(
        maxRank1 > 1
          ? rankedAfterR1.filter(r => r.rank === maxRank1).map(r => r.id)
          : []
      );

      playerTotalScores.forEach(p => {
        if (winnerIds.has(p.id) && lastInRound1Ids.has(p.id)) {
          achievementMap.comeback.earnedBy.add(p.name);
        }
      });

      // Monats-Achievements: nur bei beendetem Standardspiel für den/die offiziellen Sieger (idempotent, Europe/Berlin)
      if (gameMode === 'standard') {
        const completedAtDate = new Date(
          typeof baseTimestampMs === 'number' && Number.isFinite(baseTimestampMs)
            ? baseTimestampMs
            : Date.now()
        );
        playerTotalScores.forEach(p => {
          if (!winnerIds.has(p.id)) return;
          const lowerName = String(p.name || '').trim().toLowerCase();
          const unlockedSet = new Set<string>(
            alreadyUnlockedIdsByPlayer?.[p.id] ||
            alreadyUnlockedIdsByPlayer?.[lowerName] ||
            []
          );
          previouslyEarned.forEach(prev => {
            if (prev.earnedBy?.some(n => String(n || '').trim().toLowerCase() === lowerName)) {
              unlockedSet.add(prev.id);
            }
          });
          const monthlyIds = evaluateMonthlyStandardWinAchievements({
            mode: 'standard',
            isWin: true,
            completedAt: completedAtDate,
            unlockedIds: unlockedSet,
            timeZone: 'Europe/Berlin',
          });
          monthlyIds.forEach(mId => {
            if (achievementMap[mId]) {
              achievementMap[mId].earnedBy.add(p.name);
            }
          });
        });
      }
    }

    const allRoundsUnder5g = completedRounds.every(r => {
      return Object.entries(r.results).every(([pid, w]) => {
        const target = (r.isFinal && r.individualTargets) ? r.individualTargets[pid] : r.targetWeight;
        return Math.abs(w - target) < 5;
      });
    });

    if (allRoundsUnder5g) {
      candidatePlayers.forEach(p => {
        achievementMap.equilibrium.earnedBy.add(p.name);
      });
    }

    // 11 Meter, Golden Goal & Ballkünstler (nur nicht-disqualifizierte Spieler mit mind. 1 Runde, einmalig am Spielende)
    const eligibleEndPlayers = nonDisqualifiedPlayers
      .filter(p => (playerRoundData[p.id] || []).length > 0)
      .map(p => {
        const avgRounded = Number(getOfficialAvg(p.id).toFixed(2));
        const schnaepse = Number(p.schnaepse) || 0;
        const totalRounded = Number((avgRounded + schnaepse).toFixed(2));
        return {
          id: p.id,
          name: p.name,
          avgRounded,
          schnaepse,
          totalRounded
        };
      });

    if (eligibleEndPlayers.length >= 2) {
      eligibleEndPlayers.forEach(pA => {
        // 11 Meter: gleicher Durchschnitt (2 Nachkommastellen) wie ein anderer Spieler, aber unterschiedliche Schnäpse
        if (eligibleEndPlayers.some(pB => pB.id !== pA.id && pB.avgRounded === pA.avgRounded && pB.schnaepse !== pA.schnaepse)) {
          achievementMap.standard_11_meter.earnedBy.add(pA.name);
        }
        // Golden Goal: gleicher Durchschnitt (2 Nachkommastellen) UND gleiche Schnäpse wie ein anderer Spieler
        if (eligibleEndPlayers.some(pB => pB.id !== pA.id && pB.avgRounded === pA.avgRounded && pB.schnaepse === pA.schnaepse)) {
          achievementMap.standard_golden_goal.earnedBy.add(pA.name);
        }
        // Ballkünstler: gleiches Total (2 Nachkommastellen), aber unterschiedlicher Durchschnitt UND unterschiedliche Schnäpse
        if (
          eligibleEndPlayers.some(
            pB =>
              pB.id !== pA.id &&
              pB.totalRounded === pA.totalRounded &&
              pB.avgRounded !== pA.avgRounded &&
              pB.schnaepse !== pA.schnaepse
          )
        ) {
          achievementMap.standard_ballkuenstler.earnedBy.add(pA.name);
        }
      });
    }
  }

  const newlyUnlockedAchievements: Achievement[] = [];

  Object.values(achievementMap).forEach(def => {
    if (MULTI_TRIGGER_PER_GAME_ACHIEVEMENT_IDS.includes(def.id)) return;
    if (def.earnedBy.size === 0) return;

    const alreadyEarnedNames = new Set<string>();
    previouslyEarned.forEach(prev => {
      if (prev.id === def.id && prev.earnedBy) {
        prev.earnedBy.forEach(name => {
          const clean = String(name || '').trim().toLowerCase();
          if (clean) alreadyEarnedNames.add(clean);
        });
      }
    });

    const brandNewEarnedNames = Array.from(def.earnedBy).filter(
      name => !alreadyEarnedNames.has(String(name || '').trim().toLowerCase())
    );

    if (brandNewEarnedNames.length > 0) {
      const isTogether = Boolean((def.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(def.id)) && def.earnedBy.size > 1);
      newlyUnlockedAchievements.push({
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        rarity: def.rarity,
        earnedBy: brandNewEarnedNames,
        ...(isTogether ? { earnedTogether: true } : {})
      });
    }
  });

  const anchorBaseMs = typeof baseTimestampMs === 'number' && Number.isFinite(baseTimestampMs)
    ? baseTimestampMs
    : Date.now();

  const addMultiTriggerForRound = (achId: string, roundNumber: number, playerNames: string[]) => {
    if (playerNames.length === 0) return;
    const def = achievementMap[achId];
    if (!def) return;

    const alreadyEarnedThisRound = new Set<string>();
    previouslyEarned.forEach(prev => {
      if (prev.id === achId && prev.roundNumber === roundNumber && prev.earnedBy) {
        prev.earnedBy.forEach(name => {
          const clean = String(name || '').trim().toLowerCase();
          if (clean) alreadyEarnedThisRound.add(clean);
        });
      }
    });

    const brandNewNames = Array.from(new Set(playerNames)).filter(
      name => !alreadyEarnedThisRound.has(String(name || '').trim().toLowerCase())
    );

    if (brandNewNames.length > 0) {
      const createdAt = new Date(anchorBaseMs + (roundNumber - 1) * ACHIEVEMENT_ROUND_OFFSET_MS).toISOString();
      newlyUnlockedAchievements.push({
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        rarity: def.rarity,
        earnedBy: brandNewNames,
        roundNumber,
        createdAt
      });
    }
  };

  // --- Runden- & Ansage-Achievements (mehrfach pro Spiel über Runden auslösbar, ab Runde 1 bzw. Runde 2) ---
  const bogeyCountByPlayerId: Record<string, number> = {};
  const computedRanksForRounds = computeStandardRanksPerRound(players, completedRounds, tournamentMode);

  completedRounds.forEach((r, rIdx) => {
    if (r.isFinal) return;
    const roundNumber = rIdx + 1;
    const activeIdsInRound = players
      .filter(p => r.results && r.results[p.id] !== undefined)
      .map(p => p.id);

    if (activeIdsInRound.length === 0) return;

    const distByPid: Record<string, number> = {};
    activeIdsInRound.forEach(pid => {
      distByPid[pid] = Math.abs(r.results[pid] - r.targetWeight);
    });
    const maxDistInRound = Math.max(...Object.values(distByPid));

    const robinHoodNames: string[] = [];
    const bogeyNames: string[] = [];
    const doubleBogeyNames: string[] = [];
    const parNames: string[] = [];
    const birdieNames: string[] = [];
    const albatrossNames: string[] = [];
    const holeInOneNames: string[] = [];
    const schnappsfalleNames: string[] = [];
    const fallenkarteAktiviertNames: string[] = [];
    const insEigeneLochGefallenNames: string[] = [];
    const doppelschnappsfalleNames: string[] = [];
    const vorsichtigerSchluckNames: string[] = [];
    const eineGoschVollNames: string[] = [];

    // Robin Hood: in derselben Runde Volltreffer (0g) UND gleichzeitig Wiegezwilling (gleiches Gewicht/Abstand wie ein anderer Spieler)
    players.forEach(p => {
      const w = r.results[p.id];
      if (typeof w !== 'number' || Number.isNaN(w)) return;
      const dist = Math.abs(w - r.targetWeight);
      if (dist !== 0) return;
      const hasTwinInRound = players.some(other => {
        if (other.id === p.id) return false;
        const otherW = r.results[other.id];
        return typeof otherW === 'number' && !Number.isNaN(otherW) && otherW === w;
      });
      if (hasTwinInRound) {
        robinHoodNames.push(p.name);
      }
    });

    // minTarget / maxTarget dieser Runde bestimmen (direkt vom Round-Objekt oder aus vorherigen Füllständen abgeleitet)
    const hasExplicitBounds =
      typeof r.minTarget === 'number' &&
      Number.isFinite(r.minTarget) &&
      typeof r.maxTarget === 'number' &&
      Number.isFinite(r.maxTarget);

    let roundMinTarget: number | null = hasExplicitBounds ? r.minTarget! : null;
    let roundMaxTarget: number | null = hasExplicitBounds ? r.maxTarget! : null;

    if (!hasExplicitBounds) {
      const prevDisq = rIdx > 0 ? (computedRanksForRounds.disqualifiedMapsPerRound[rIdx - 1] || {}) : {};
      const prevWeights = players
        .filter(p => !prevDisq[p.id])
        .map(p => (rIdx === 0 ? p.startWeight : completedRounds[rIdx - 1]?.results?.[p.id]))
        .filter((w): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0);
      if (prevWeights.length > 0) {
        const computedRange = getTargetRange(prevWeights);
        roundMinTarget = computedRange.min;
        roundMaxTarget = computedRange.max;
      }
    }

    // Ansage-Achievements für den Ansager dieser regulären Runde
    if (r.announcingPlayerId) {
      const announcer = players.find(p => p.id === r.announcingPlayerId);
      const aWeight = announcer ? r.results[announcer.id] : undefined;
      const roundTarget = r.targetWeight;

      if (announcer && typeof roundTarget === 'number' && Number.isFinite(roundTarget)) {
        // 1. Schnappsfalle & 2. Fallenkarte aktiviert & 3. Ins eigene Loch gefallen
        const trapSchnapps = adjacentSchnappszahl(roundTarget);
        if (trapSchnapps !== null) {
          schnappsfalleNames.push(announcer.name);

          const otherHitTrap = players.some(other => {
            if (other.id === announcer.id) return false;
            const ow = r.results[other.id];
            return typeof ow === 'number' && Number.isFinite(ow) && ow === trapSchnapps;
          });
          if (otherHitTrap) {
            fallenkarteAktiviertNames.push(announcer.name);
          }

          if (typeof aWeight === 'number' && Number.isFinite(aWeight) && aWeight === trapSchnapps) {
            insEigeneLochGefallenNames.push(announcer.name);
          }
        }

        // 4. Doppelschnappsfalle: Schnappszahl als Zielgewicht angesagt
        if (isSchnappszahl(roundTarget)) {
          doppelschnappsfalleNames.push(announcer.name);
        }

        // 5. Vorsichtiger Schluck & 6. Eine Gosch voll (Randbereich-Ansagen)
        if (roundMaxTarget !== null && roundMinTarget !== null && roundMaxTarget >= roundMinTarget) {
          if (roundTarget <= roundMaxTarget && (roundMaxTarget - roundTarget) < 10) {
            vorsichtigerSchluckNames.push(announcer.name);
          }
          if (roundTarget >= roundMinTarget && (roundTarget - roundMinTarget) < 10) {
            eineGoschVollNames.push(announcer.name);
          }
        }
      }

      if (announcer && typeof aWeight === 'number' && !Number.isNaN(aWeight)) {
        const aDist = Math.abs(aWeight - r.targetWeight);
        const exactIntDist = toExactIntDistance(aDist);

        // Bogey & Double Bogey (ab Runde 2, Gleichstand beim weitesten Abstand zählt)
        if (rIdx >= 1 && activeIdsInRound.length >= 2 && aDist >= maxDistInRound) {
          bogeyNames.push(announcer.name);
          bogeyCountByPlayerId[announcer.id] = (bogeyCountByPlayerId[announcer.id] || 0) + 1;
          if (bogeyCountByPlayerId[announcer.id] % 2 === 0) {
            doubleBogeyNames.push(announcer.name);
          }
        }

        // Par (exakt 5g), Birdie (exakt 3g), Albatross (exakt 1g)
        if (exactIntDist === 5) parNames.push(announcer.name);
        if (exactIntDist === 3) birdieNames.push(announcer.name);
        if (exactIntDist === 1) albatrossNames.push(announcer.name);

        // Hole in One: Schnapszahl oder glatte Hunderterzahl angesagt und Volltreffer (0g)
        if (exactIntDist === 0 && isSchnappszahlOrSmoothHundred(r.targetWeight)) {
          holeInOneNames.push(announcer.name);
        }
      }
    }

    addMultiTriggerForRound('standard_robin_hood', roundNumber, robinHoodNames);
    addMultiTriggerForRound('standard_bogey', roundNumber, bogeyNames);
    addMultiTriggerForRound('standard_double_bogey', roundNumber, doubleBogeyNames);
    addMultiTriggerForRound('standard_par', roundNumber, parNames);
    addMultiTriggerForRound('standard_birdie', roundNumber, birdieNames);
    addMultiTriggerForRound('standard_albatross', roundNumber, albatrossNames);
    addMultiTriggerForRound('standard_hole_in_one', roundNumber, holeInOneNames);
    addMultiTriggerForRound('standard_schnappsfalle', roundNumber, schnappsfalleNames);
    addMultiTriggerForRound('standard_fallenkarte_aktiviert', roundNumber, fallenkarteAktiviertNames);
    addMultiTriggerForRound('standard_ins_eigene_loch_gefallen', roundNumber, insEigeneLochGefallenNames);
    addMultiTriggerForRound('standard_doppelschnappsfalle', roundNumber, doppelschnappsfalleNames);
    addMultiTriggerForRound('standard_vorsichtiger_schluck', roundNumber, vorsichtigerSchluckNames);
    addMultiTriggerForRound('standard_eine_gosch_voll', roundNumber, eineGoschVollNames);
  });

  // --- Mario-Kart Platzierungs-Achievements (Standardspiel, ab Runde 2, mehrfach pro Spiel auslösbar) ---
  if (completedRounds.length >= 2 && players.length >= 2) {
    const computedRanks = computedRanksForRounds;
    const useProvidedHistory =
      Boolean(roundHistory) &&
      Array.isArray(roundHistory?.ranksPerRound) &&
      roundHistory!.ranksPerRound.length === completedRounds.length &&
      Array.isArray(roundHistory?.playerIds) &&
      players.every(p => roundHistory!.playerIds.includes(p.id));

    const effectiveRankMaps: Array<Record<string, number>> = useProvidedHistory
      ? roundHistory!.ranksPerRound.map(row => {
          const map: Record<string, number> = {};
          roundHistory!.playerIds.forEach((pid, pIdx) => {
            if (typeof row[pIdx] === 'number') {
              map[pid] = row[pIdx];
            }
          });
          return map;
        })
      : computedRanks.rankMapsPerRound;

    // Ausschluss Runde 1: Schleife startet strikt bei rIdx = 1 (Runde 2)
    for (let rIdx = 1; rIdx < completedRounds.length; rIdx++) {
      const roundNumber = rIdx + 1;
      const currRanks = effectiveRankMaps[rIdx] || {};
      const prevRanks = effectiveRankMaps[rIdx - 1] || {};
      const currDisq = computedRanks.disqualifiedMapsPerRound[rIdx] || {};
      const currPart = computedRanks.participatedMapsPerRound[rIdx] || {};
      const sortedCurr = computedRanks.sortedPlayerIdsPerRound[rIdx] || [];
      const sortedPrev = computedRanks.sortedPlayerIdsPerRound[rIdx - 1] || [];
      const activeCurrRanks = players
        .filter(p => !currDisq[p.id] && typeof currRanks[p.id] === 'number')
        .map(p => currRanks[p.id]);
      const maxActiveRankCurr = activeCurrRanks.length > 0 ? Math.max(...activeCurrRanks) : 1;

      const isActiveInRound = (pid: string): boolean => {
        const hasRank = typeof currRanks[pid] === 'number' && typeof prevRanks[pid] === 'number';
        return hasRank && !currDisq[pid] && Boolean(currPart[pid]);
      };

      const blauerPanzerNames: string[] = [];
      const roterPanzerNames: string[] = [];
      const gruenerPanzerNames: string[] = [];
      const bananeNames: string[] = [];
      const powerSternNames: string[] = [];
      const blitzNames: string[] = [];
      const pilzNames: string[] = [];
      const bulletBillNames: string[] = [];
      const dreiGruenePanzerNames: string[] = [];

      // 6. Blitz: Alle Aufsteiger dieser Runde ermitteln
      const climbersThisRound = players.filter(p => isActiveInRound(p.id) && currRanks[p.id] < prevRanks[p.id]);
      const singleClimberId = climbersThisRound.length === 1 ? climbersThisRound[0].id : null;

      players.forEach(p => {
        const pid = p.id;
        if (!isActiveInRound(pid)) return;

        const currR = currRanks[pid];
        const prevR = prevRanks[pid];

        // 1. Blauer Panzer: Mind. 3 aufeinanderfolgende Runden auf Platz 1 und verliert die Führung (>= 2)
        if (
          rIdx >= 3 &&
          effectiveRankMaps[rIdx - 3]?.[pid] === 1 &&
          effectiveRankMaps[rIdx - 2]?.[pid] === 1 &&
          prevR === 1 &&
          currR >= 2
        ) {
          blauerPanzerNames.push(p.name);
        }

        // 2. Roter Panzer: Mind. 4 aufeinanderfolgende Runden auf demselben Rang und fällt mind. 1 Platz
        if (
          rIdx >= 4 &&
          effectiveRankMaps[rIdx - 4]?.[pid] === prevR &&
          effectiveRankMaps[rIdx - 3]?.[pid] === prevR &&
          effectiveRankMaps[rIdx - 2]?.[pid] === prevR &&
          currR >= prevR + 1
        ) {
          roterPanzerNames.push(p.name);
        }

        // 3. Grüner Panzer: Mind. 2 aufeinanderfolgende Runden auf demselben Rang und fällt mind. 2 Plätze
        if (
          rIdx >= 2 &&
          effectiveRankMaps[rIdx - 2]?.[pid] === prevR &&
          currR - prevR >= 2
        ) {
          gruenerPanzerNames.push(p.name);
        }

        // 4. Banane: Spieler X lag mind. 2 Runden direkt 1 Rang hinter dir (X = du + 1) und fällt ab, während du hältst/steigst
        if (rIdx >= 2 && currR <= prevR) {
          const hasBananaVictim = players.some(other => {
            if (other.id === pid) return false;
            const xPrev2 = effectiveRankMaps[rIdx - 2]?.[other.id];
            const xPrev1 = prevRanks[other.id];
            const xCurr = currRanks[other.id];
            const mePrev2 = effectiveRankMaps[rIdx - 2]?.[pid];
            if (
              typeof xPrev2 !== 'number' ||
              typeof xPrev1 !== 'number' ||
              typeof xCurr !== 'number' ||
              typeof mePrev2 !== 'number'
            ) {
              return false;
            }
            return xPrev2 === mePrev2 + 1 && xPrev1 === prevR + 1 && xCurr > xPrev1;
          });
          if (hasBananaVictim) {
            bananeNames.push(p.name);
          }
        }

        // 5. Power-Stern: Selber Rang (identisches Total & Ø) wie ein anderer aktiver Spieler, der in dieser Runde >= 1 Platz abfällt
        const hasFallingTiePartner = players.some(other => {
          if (other.id === pid) return false;
          if (!isActiveInRound(other.id)) return false;
          const oPrev = prevRanks[other.id];
          const oCurr = currRanks[other.id];
          return oCurr === currR && oCurr >= oPrev + 1;
        });
        if (hasFallingTiePartner) {
          powerSternNames.push(p.name);
        }

        // 6. Blitz: Einziger Spieler der gesamten Partie, der im Vergleich zur Vorrunde gestiegen ist
        if (singleClimberId === pid) {
          blitzNames.push(p.name);
        }

        // 7. Pilz: Um mindestens 2 Plätze im Rang aufgestiegen
        if (prevR - currR >= 2) {
          pilzNames.push(p.name);
        }

        // 8. Bullet Bill: Von Platz 4 oder schlechter direkt auf Platz 1 vorgerückt
        if (prevR >= 4 && currR === 1) {
          bulletBillNames.push(p.name);
        }

        // 9. Drei grüne Panzer: Rang behalten (weder 1. noch Letzter), während Spieler direkt davor UND direkt dahinter wechseln
        if (
          players.length >= 3 &&
          sortedCurr.length >= 3 &&
          sortedPrev.length >= 3 &&
          currR === prevR &&
          currR > 1 &&
          currR < maxActiveRankCurr
        ) {
          const currIdx = sortedCurr.indexOf(pid);
          const prevIdx = sortedPrev.indexOf(pid);
          if (
            currIdx > 0 &&
            currIdx < sortedCurr.length - 1 &&
            prevIdx > 0 &&
            prevIdx < sortedPrev.length - 1 &&
            sortedCurr[currIdx - 1] !== sortedPrev[prevIdx - 1] &&
            sortedCurr[currIdx + 1] !== sortedPrev[prevIdx + 1]
          ) {
            dreiGruenePanzerNames.push(p.name);
          }
        }
      });

      addMultiTriggerForRound('standard_blauer_panzer', roundNumber, blauerPanzerNames);
      addMultiTriggerForRound('standard_roter_panzer', roundNumber, roterPanzerNames);
      addMultiTriggerForRound('standard_gruener_panzer', roundNumber, gruenerPanzerNames);
      addMultiTriggerForRound('standard_banane', roundNumber, bananeNames);
      addMultiTriggerForRound('standard_power_stern', roundNumber, powerSternNames);
      addMultiTriggerForRound('standard_blitz', roundNumber, blitzNames);
      addMultiTriggerForRound('standard_pilz', roundNumber, pilzNames);
      addMultiTriggerForRound('standard_bullet_bill', roundNumber, bulletBillNames);
      addMultiTriggerForRound('standard_drei_gruene_panzer', roundNumber, dreiGruenePanzerNames);
    }
  }

  return newlyUnlockedAchievements;
};

export const checkSpeedAchievements = (
  playerName: string,
  levels: number,
  speedTargets: Record<number, string>,
  speedResults: Record<number, string>,
  startTime: number | null,
  endTime: number | null,
  previouslyEarned: Achievement[] = [],
  emptyWeightDiff?: number
): Achievement[] => {
  if (!startTime || !endTime || levels <= 0) return [];
  const totalSeconds = (endTime - startTime) / 1000;

  const levelKeys = Array.from({ length: levels }, (_, i) => i + 1);
  const diffs: number[] = [];
  const patternDiffs: number[] = [];
  let totalDiff = 0;

  const parseSpeedNumeric = (raw: unknown): number | null => {
    if (raw === undefined || raw === null || raw === '') return null;
    const n = Number(String(raw).trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };

  for (const k of levelKeys) {
    if (k === levels && emptyWeightDiff !== undefined) {
      const safeDiff = Number.isFinite(emptyWeightDiff) ? Math.abs(emptyWeightDiff) : 0;
      diffs.push(safeDiff);
      patternDiffs.push(Number.isFinite(emptyWeightDiff) ? Math.abs(emptyWeightDiff) : NaN);
      totalDiff += safeDiff;
    } else {
      const rawTarget = parseSpeedNumeric(speedTargets[k]);
      const rawResult = parseSpeedNumeric(speedResults[k]);
      const target = parseInt(speedTargets[k]) || 0;
      const result = parseInt(speedResults[k]) || 0;
      const diff = Math.abs(result - target);
      diffs.push(diff);
      patternDiffs.push(rawTarget !== null && rawResult !== null ? Math.abs(rawResult - rawTarget) : NaN);
      totalDiff += diff;
    }
  }

  const avgDiff = totalDiff / levels;
  const earnedSet = new Set<string>();

  // 1. speed_blitzpraezise
  if (avgDiff < 3 && totalSeconds < 90) earnedSet.add('speed_blitzpraezise');

  // 2. speed_zeitlos
  if (diffs.every(d => d < 2)) earnedSet.add('speed_zeitlos');

  // 3. speed_stufenmeister
  if (diffs.length > 1 && diffs.every((d, i) => i === 0 || d <= diffs[i - 1])) {
    earnedSet.add('speed_stufenmeister');
  }

  // 4. speed_steigerungsmeister
  if (diffs.length > 1 && diffs.every((d, i) => i === 0 || d < diffs[i - 1])) {
    earnedSet.add('speed_steigerungsmeister');
  }

  // 5. speed_nullsumme
  if (diffs.filter(d => d === 0).length >= 2) earnedSet.add('speed_nullsumme');

  // 6. speed_roboter
  if (diffs.every(d => d < 3)) earnedSet.add('speed_roboter');

  // 7. speed_speedstar
  if (totalSeconds < 60) earnedSet.add('speed_speedstar');

  // 8. speed_hastig
  if (totalSeconds < 50) earnedSet.add('speed_hastig');

  // 9. speed_gemuetlich
  if (totalSeconds > 150 && avgDiff < 5) earnedSet.add('speed_gemuetlich');

  // 10. speed_warmup (erste Stufe strikt die schlechteste, letzte Stufe strikt die beste)
  if (diffs.length >= 2) {
    const maxDiff = Math.max(...diffs);
    const minDiff = Math.min(...diffs);
    const isFirstStrictlyWorst = diffs[0] === maxDiff && diffs.filter(d => d === maxDiff).length === 1;
    const isLastStrictlyBest = diffs[diffs.length - 1] === minDiff && diffs.filter(d => d === minDiff).length === 1;
    if (isFirstStrictlyWorst && isLastStrictlyBest && diffs[0] > diffs[diffs.length - 1]) {
      earnedSet.add('speed_warmup');
    }
  }

  // 11. speed_kaltstart (erste Stufe strikt die beste, letzte Stufe strikt die schlechteste)
  if (diffs.length >= 2) {
    const maxDiff = Math.max(...diffs);
    const minDiff = Math.min(...diffs);
    const isFirstStrictlyBest = diffs[0] === minDiff && diffs.filter(d => d === minDiff).length === 1;
    const isLastStrictlyWorst = diffs[diffs.length - 1] === maxDiff && diffs.filter(d => d === maxDiff).length === 1;
    if (isFirstStrictlyBest && isLastStrictlyWorst && diffs[0] < diffs[diffs.length - 1]) {
      earnedSet.add('speed_kaltstart');
    }
  }

  // 12. speed_spiegellaeufer
  for (let i = 1; i < diffs.length; i++) {
    const d1 = diffs[i - 1];
    const d2 = diffs[i];
    if (d1 >= 10 && d2 >= 10 && d1 !== d2) {
      const s1 = d1.toString();
      const s2Rev = d2.toString().split('').reverse().join('');
      if (s1 === s2Rev) {
        earnedSet.add('speed_spiegellaeufer');
        break;
      }
    }
  }

  // 13. speed_gleichlauf
  if (diffs.length > 1 && diffs.every(d => d === diffs[0])) {
    earnedSet.add('speed_gleichlauf');
  }

  // 14. speed_schnappsstufe
  if (diffs.filter(d => SPECIAL_NUMBERS.includes(d)).length >= 2) {
    earnedSet.add('speed_schnappsstufe');
  }

  // 15. speed_maxattack
  if (diffs.every(d => d === 0)) earnedSet.add('speed_maxattack');

  // 16. speed_small_straight (3 aufeinanderfolgende Stufen mit jeweils +1g oder -1g)
  if (diffs.length >= 3) {
    for (let i = 0; i <= diffs.length - 3; i++) {
      const step1 = diffs[i + 1] - diffs[i];
      const step2 = diffs[i + 2] - diffs[i + 1];
      if ((step1 === 1 && step2 === 1) || (step1 === -1 && step2 === -1)) {
        earnedSet.add('speed_small_straight');
        break;
      }
    }
  }

  // 17. speed_large_straight (5 aufeinanderfolgende Stufen mit jeweils +1g oder -1g)
  if (diffs.length >= 5) {
    for (let i = 0; i <= diffs.length - 5; i++) {
      let allAsc = true;
      let allDesc = true;
      for (let k = 1; k < 5; k++) {
        const step = diffs[i + k] - diffs[i + k - 1];
        if (step !== 1) allAsc = false;
        if (step !== -1) allDesc = false;
      }
      if (allAsc || allDesc) {
        earnedSet.add('speed_large_straight');
        break;
      }
    }
  }

  // 18. speed_superstart (1. Stufe exakt 0g Abstand)
  if (hasFirstStageZero(patternDiffs)) {
    earnedSet.add('speed_superstart');
  }

  // 19. speed_oedipus (alle Abstände der Runde Primzahlen >= 2)
  if (areAllPrimeDistances(patternDiffs, 2)) {
    earnedSet.add('speed_oedipus');
  }

  // 20. speed_bleib_gerade (alle Abstände gerade Zahlen, inkl. 0)
  if (areAllEvenDistances(patternDiffs, 2)) {
    earnedSet.add('speed_bleib_gerade');
  }

  // 21. speed_ungerade_bahn (alle Abstände ungerade Zahlen)
  if (areAllOddDistances(patternDiffs, 2)) {
    earnedSet.add('speed_ungerade_bahn');
  }

  // 22. speed_schlangenlinie (mind. 3 Stufen, durchgängig abwechselnde Parität von Anfang bis Ende)
  if (hasFullAlternatingParity(patternDiffs, 3)) {
    earnedSet.add('speed_schlangenlinie');
  }

  // 23. speed_turbo_achterbahnspeed (mind. 3 Stufen, wiederholte Richtungswechsel >= 3 über den Rundenverlauf)
  if (hasTurboRollercoasterPattern(patternDiffs, 3, 3)) {
    earnedSet.add('speed_turbo_achterbahnspeed');
  }

  // 24. speed_fuenfer_takt (alle Abstände durch 5 teilbar, inkl. 0)
  if (areAllDivisibleBy5(patternDiffs, 2)) {
    earnedSet.add('speed_fuenfer_takt');
  }

  // 25. speed_doppel_null (zwei aufeinanderfolgende 0g-Treffer innerhalb einer Speed-Runde)
  if (hasConsecutiveDoubleZero(patternDiffs)) {
    earnedSet.add('speed_doppel_null');
  }

  const cleanPlayerName = String(playerName || '').trim().toLowerCase();
  const brandNew: Achievement[] = [];
  earnedSet.forEach(id => {
    const def = MASTER_ACHIEVEMENTS_DEFINITIONS.find(a => a.id === id);
    if (!def) return;
    const alreadyEarned = previouslyEarned.some(
      p => p.id === id && p.earnedBy?.some(eb => String(eb || '').trim().toLowerCase() === cleanPlayerName)
    );
    if (!alreadyEarned) {
      brandNew.push({
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        rarity: def.rarity as any,
        earnedBy: [playerName]
      });
    }
  });

  return brandNew;
};

export const checkTeamAchievements = (
  teams: Team[],
  players: Player[],
  rounds: Round[],
  isEndOfGame: boolean = false,
  previouslyEarned: Achievement[] = []
): Achievement[] => {
  if (!teams || teams.length === 0 || !rounds || rounds.length === 0) return [];

  const completedRounds = rounds.filter(r => r.results && Object.keys(r.results).length > 0);
  if (completedRounds.length === 0) return [];

  const teamEarnedMap: Record<string, Set<string>> = {};
  teams.forEach(t => { teamEarnedMap[t.id] = new Set<string>(); });
  const individualEarnedMap: Record<string, Set<string>> = {};

  const playerMap = new Map<string, string>();
  players.forEach(p => playerMap.set(p.id, p.name));

  const teamRoundStats: Array<Record<string, { rawOffsetSum: number; absDist: number; playerDiffs: number[]; hasAllResults: boolean }>> = [];

  completedRounds.forEach((r, rIdx) => {
    const statsThisRound: Record<string, { rawOffsetSum: number; absDist: number; playerDiffs: number[]; hasAllResults: boolean }> = {};
    teams.forEach(t => {
      let rawSum = 0;
      const pDiffs: number[] = [];
      let playedCount = 0;
      t.playerIds.forEach(pid => {
        const val = r.results[pid];
        if (val === undefined) return;
        playedCount++;
        const target = (r.isFinal && r.individualTargets && r.individualTargets[pid] !== undefined)
          ? r.individualTargets[pid]
          : r.targetWeight;
        const diff = val - target;
        rawSum += diff;
        pDiffs.push(Math.abs(diff));
      });
      const hasAllResults = t.playerIds.length > 0 && playedCount === t.playerIds.length;
      const absDist = Math.abs(rawSum);
      statsThisRound[t.id] = {
        rawOffsetSum: rawSum,
        absDist,
        playerDiffs: pDiffs,
        hasAllResults
      };

      // 3. team_ausgleich: Nur das Teammitglied, das als letztes in einer regulären Runde gewogen und das Team auf exakt 0g ausgeglichen hat (nicht in der Finalrunde)
      if (!r.isFinal && hasAllResults && absDist === 0 && t.playerIds.length > 0) {
        const lastMemberIdx = (rIdx + t.playerIds.length - 1) % t.playerIds.length;
        const lastPid = t.playerIds[lastMemberIdx];
        const lastName = lastPid ? playerMap.get(lastPid) : undefined;
        if (lastName) {
          if (!individualEarnedMap['team_ausgleich']) {
            individualEarnedMap['team_ausgleich'] = new Set<string>();
          }
          individualEarnedMap['team_ausgleich'].add(lastName);
        }
      }
    });
    teamRoundStats.push(statsThisRound);
  });

  // Hilfsfunktion zur exakten Nachbildung der Teamwiegen-Strafpunkte pro Runde (inkl. Finalrunde, Gleichstand, Volltreffer, Schnapszahl)
  const computeRoundPenalties = (roundStats: Record<string, { absDist: number }>): Record<string, number> => {
    const pts: Record<string, number> = {};
    teams.forEach(tm => { pts[tm.id] = 0; });
    const dists = teams.map(tm => roundStats[tm.id]?.absDist ?? 0);
    const isAllTie = teams.length > 1 && dists.every(d => d === dists[0]);

    if (!isAllTie) {
      const maxDist = Math.max(...dists);
      teams.forEach(tm => {
        if ((roundStats[tm.id]?.absDist ?? 0) === maxDist) {
          pts[tm.id] += 1;
        }
      });

      const hasBullseye = teams.some(tm => (roundStats[tm.id]?.absDist ?? 0) === 0);
      if (hasBullseye) {
        teams.forEach(tm => {
          if ((roundStats[tm.id]?.absDist ?? 0) > 0) {
            pts[tm.id] += 1;
          }
        });
      }
    }

    teams.forEach(tm => {
      const d = roundStats[tm.id]?.absDist;
      if (d !== undefined && SPECIAL_NUMBERS.includes(d)) {
        pts[tm.id] += 1;
      }
    });

    return pts;
  };

  const rankedTeamsAtEnd = isEndOfGame ? calculateTeamCompetitionRanks(teams) : [];

  teams.forEach(t => {
    const tSet = teamEarnedMap[t.id];

    // 1. team_traumteam
    const hasTraumteam = teamRoundStats.some(s => {
      const st = s[t.id];
      return st && st.hasAllResults && st.playerDiffs.every(d => d < 5);
    });
    if (hasTraumteam) tSet.add('team_traumteam');

    // 2. team_perfekt
    const hasPerfekt = teamRoundStats.some(s => {
      const st = s[t.id];
      return st && st.hasAllResults && st.absDist === 0;
    });
    if (hasPerfekt) tSet.add('team_perfekt');

    // 4. team_synchron (nur wenn alle Teammitglieder in der Runde gültige Gewichte haben)
    const hasSynchron = completedRounds.some(r => {
      const vals = t.playerIds.map(pid => r.results[pid]);
      return vals.length > 0 && vals.every(v => v !== undefined && v === vals[0]);
    });
    if (hasSynchron) tSet.add('team_synchron');

    // 5. team_rueckendeckung
    const hasRueckendeckung = teamRoundStats.some(s => {
      const st = s[t.id];
      if (!st || !st.hasAllResults) return false;
      return st.absDist === 0 && st.playerDiffs.some(d => d > 20);
    });
    if (hasRueckendeckung) tSet.add('team_rueckendeckung');

    const allAbsDists = teamRoundStats.map(s => s[t.id]?.absDist ?? 0);

    // 10. team_schnapps
    for (let rIdx = 1; rIdx < teamRoundStats.length; rIdx++) {
      const d1 = teamRoundStats[rIdx - 1][t.id]?.absDist;
      const d2 = teamRoundStats[rIdx][t.id]?.absDist;
      if (d1 !== undefined && d2 !== undefined && SPECIAL_NUMBERS.includes(d1) && SPECIAL_NUMBERS.includes(d2)) {
        tSet.add('team_schnapps');
        break;
      }
    }

    // 12. team_gleichstand
    if (teams.length > 1 && teamRoundStats.length >= 3) {
      for (let rIdx = 2; rIdx < teamRoundStats.length; rIdx++) {
        const checkRound = (idx: number) => {
          const myDist = teamRoundStats[idx][t.id]?.absDist;
          return teams.some(otherT => otherT.id !== t.id && teamRoundStats[idx][otherT.id]?.absDist === myDist);
        };
        if (checkRound(rIdx - 2) && checkRound(rIdx - 1) && checkRound(rIdx)) {
          tSet.add('team_gleichstand');
          break;
        }
      }
    }

    // 14. team_pechvoegel
    const schnappsCount = allAbsDists.filter(d => SPECIAL_NUMBERS.includes(d)).length;
    if (schnappsCount >= 3) tSet.add('team_pechvoegel');

    if (isEndOfGame) {
      const isWinner = rankedTeamsAtEnd.find(rt => rt.id === t.id)?.rank === 1;

      // 8. team_champions (erst am Spielende über alle Runden inkl. Finale bewertbar)
      if (allAbsDists.length > 0) {
        const avgDist = allAbsDists.reduce((sum, d) => sum + d, 0) / allAbsDists.length;
        if (allAbsDists.every(d => Math.abs(d - avgDist) <= 5)) {
          tSet.add('team_champions');
        }
      }

      // 6. team_taktiker
      if (isWinner) {
        const hadLowestSingleInAnyRound = completedRounds.some(r => {
          const playerDiffMap: Record<string, number> = {};
          players.forEach(p => {
            const w = r.results[p.id];
            if (w === undefined) return;
            const target = (r.isFinal && r.individualTargets && r.individualTargets[p.id] !== undefined)
              ? r.individualTargets[p.id]
              : r.targetWeight;
            playerDiffMap[p.id] = Math.abs(w - target);
          });
          const allDiffs = Object.values(playerDiffMap);
          if (allDiffs.length === 0) return false;
          const minSingleDiff = Math.min(...allDiffs);
          return t.playerIds.some(pid => playerDiffMap[pid] !== undefined && playerDiffMap[pid] === minSingleDiff);
        });
        if (!hadLowestSingleInAnyRound) tSet.add('team_taktiker');
      }

      // 7. team_underdog (alle Strafpunkte inkl. Gleichstand/Volltreffer/Schnapszahl & Finalrunde)
      if (isWinner && teamRoundStats.length >= 2) {
        const halfRounds = Math.floor(teamRoundStats.length / 2);
        const pointsAtHalf: Record<string, number> = {};
        teams.forEach(tm => { pointsAtHalf[tm.id] = 0; });

        for (let rIdx = 0; rIdx < halfRounds; rIdx++) {
          const roundPts = computeRoundPenalties(teamRoundStats[rIdx]);
          teams.forEach(tm => {
            pointsAtHalf[tm.id] += roundPts[tm.id] || 0;
          });
        }
        const halfPointValues = teams.map(tm => pointsAtHalf[tm.id]);
        const maxHalf = Math.max(...halfPointValues);
        const minHalf = Math.min(...halfPointValues);
        if (maxHalf > minHalf && pointsAtHalf[t.id] === maxHalf) {
          tSet.add('team_underdog');
        }
      }

      // 9. team_nerven (alle Strafpunkte vor der letzten Runde inkl. Finalrunde am Ende)
      if (isWinner && teamRoundStats.length >= 2) {
        const pointsBeforeLast: Record<string, number> = {};
        teams.forEach(tm => { pointsBeforeLast[tm.id] = 0; });

        for (let rIdx = 0; rIdx < teamRoundStats.length - 1; rIdx++) {
          const roundPts = computeRoundPenalties(teamRoundStats[rIdx]);
          teams.forEach(tm => {
            pointsBeforeLast[tm.id] += roundPts[tm.id] || 0;
          });
        }
        const beforeLastValues = teams.map(tm => pointsBeforeLast[tm.id]);
        const maxBeforeLast = Math.max(...beforeLastValues);
        const minBeforeLast = Math.min(...beforeLastValues);
        if (maxBeforeLast > minBeforeLast && pointsBeforeLast[t.id] === maxBeforeLast) {
          tSet.add('team_nerven');
        }
      }

      // 13. team_unschlagbar
      if (t.points === 0) tSet.add('team_unschlagbar');
    }
  });

  // 11. team_spiegel
  if (teams.length >= 2) {
    teamRoundStats.forEach(stats => {
      const teamIds = teams.map(tm => tm.id);
      for (let i = 0; i < teamIds.length; i++) {
        for (let j = i + 1; j < teamIds.length; j++) {
          const d1 = stats[teamIds[i]]?.absDist;
          const d2 = stats[teamIds[j]]?.absDist;
          if (d1 !== undefined && d2 !== undefined && d1 >= 10 && d2 >= 10 && d1 !== d2) {
            const s1 = d1.toString();
            const s2Rev = d2.toString().split('').reverse().join('');
            if (s1 === s2Rev) {
              teamEarnedMap[teamIds[i]].add('team_spiegel');
              teamEarnedMap[teamIds[j]].add('team_spiegel');
            }
          }
        }
      }
    });
  }

  const brandNew: Achievement[] = [];

  teams.forEach(t => {
    const tSet = teamEarnedMap[t.id];
    const memberNames = t.playerIds.map(pid => playerMap.get(pid) || pid).filter(Boolean);

    tSet.forEach(achId => {
      const def = MASTER_ACHIEVEMENTS_DEFINITIONS.find(a => a.id === achId);
      if (!def) return;

      const alreadyEarned = previouslyEarned.some(p => p.id === achId && memberNames.every(m => p.earnedBy?.includes(m)));
      if (!alreadyEarned) {
        const existingInBrandNew = brandNew.find(b => b.id === achId);
        if (existingInBrandNew) {
          memberNames.forEach(m => {
            if (!existingInBrandNew.earnedBy.includes(m)) existingInBrandNew.earnedBy.push(m);
          });
        } else {
          brandNew.push({
            id: def.id,
            title: def.title,
            description: def.description,
            icon: def.icon,
            rarity: def.rarity as any,
            earnedBy: [...memberNames],
            earnedTogether: true
          });
        }
      }
    });
  });

  // Individuelle Team-Achievements (z.B. team_ausgleich)
  Object.entries(individualEarnedMap).forEach(([achId, nameSet]) => {
    const def = MASTER_ACHIEVEMENTS_DEFINITIONS.find(a => a.id === achId);
    if (!def || nameSet.size === 0) return;

    const alreadyEarnedNames = new Set<string>();
    previouslyEarned.forEach(prev => {
      if (prev.id === achId && prev.earnedBy) {
        prev.earnedBy.forEach(n => alreadyEarnedNames.add(n));
      }
    });

    const brandNewNames = Array.from(nameSet).filter(name => !alreadyEarnedNames.has(name));
    if (brandNewNames.length > 0) {
      brandNew.push({
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        rarity: def.rarity as any,
        earnedBy: brandNewNames
      });
    }
  });

  return brandNew;
};

export function checkTournamentAchievements(
  tournamentData: {
    config?: any;
    tables?: any[];
    results: Array<{ tableId: string; playerName?: string; name?: string; rank: number; avg: number; schnaepse: number }>;
  }
): Array<{ id: string; earnedBy: string[] }> {
  const { results = [] } = tournamentData;
  const earned: Array<{ id: string; earnedBy: string[] }> = [];
  const EPS = 0.0001;

  const normalizedResults = results
    .map(r => ({
      tableId: r.tableId === 'Final' ? 'table_final' : (r.tableId === 'SecondChance' ? 'table_second_chance' : r.tableId),
      playerName: String(r.playerName || r.name || '').trim(),
      rank: Number(r.rank) || 0,
      avg: Number(r.avg) || 0,
      schnaepse: Number(r.schnaepse) || 0
    }))
    .filter(r => r.playerName.length > 0);

  const addAchievement = (id: string, playerNames: string[]) => {
    if (playerNames.length === 0) return;
    earned.push({ id, earnedBy: Array.from(new Set(playerNames)) });
  };

  const finalResults = normalizedResults.filter(r => r.tableId === 'table_final').sort((a, b) => a.rank - b.rank);
  const secondChanceResults = normalizedResults.filter(r => r.tableId === 'table_second_chance').sort((a, b) => a.rank - b.rank);
  const vorrundeResults = normalizedResults.filter(r => r.tableId !== 'table_final' && r.tableId !== 'table_second_chance');

  // Group by player
  const playerMap: Record<string, typeof normalizedResults> = {};
  normalizedResults.forEach(r => {
    if (!playerMap[r.playerName]) playerMap[r.playerName] = [];
    playerMap[r.playerName].push(r);
  });

  // Group by table
  const tableMap: Record<string, typeof normalizedResults> = {};
  normalizedResults.forEach(r => {
    if (!tableMap[r.tableId]) tableMap[r.tableId] = [];
    tableMap[r.tableId].push(r);
  });

  // 1. Goldwaage (Platz 1 im Finale, inkl. Gleichstand)
  const goldPlayers = finalResults.filter(r => r.rank === 1).map(r => r.playerName);
  addAchievement('tournament_gold', goldPlayers);

  // 2. Silberwaage (Platz 2 im Finale, inkl. Gleichstand)
  const silverPlayers = finalResults.filter(r => r.rank === 2).map(r => r.playerName);
  addAchievement('tournament_silver', silverPlayers);

  // 3. Bronzewaage (Platz 3 im Finale, inkl. Gleichstand)
  const bronzePlayers = finalResults.filter(r => r.rank === 3).map(r => r.playerName);
  addAchievement('tournament_bronze', bronzePlayers);

  // 4. Second Chance Finalist (Über Second Chance ins Finale)
  const scPlayerNames = secondChanceResults.map(r => r.playerName);
  const finalPlayerNames = finalResults.map(r => r.playerName);
  const scFinalists = scPlayerNames.filter(p => finalPlayerNames.includes(p));
  addAchievement('tournament_second_chance_finalist', scFinalists);

  // 5. Second Chance Winner (Aus Second Chance und Turnier gewonnen, inkl. Gleichstand)
  const scWinners = finalResults
    .filter(r => r.rank === 1 && scPlayerNames.includes(r.playerName))
    .map(r => r.playerName);
  addAchievement('tournament_second_chance_winner', scWinners);

  // Aggregate player stats across all tournament tables
  const playerList = Object.keys(playerMap);
  const playerStats: Record<string, { totalSchnaepse: number; totalAvg: number; tablesCount: number }> = {};
  playerList.forEach(p => {
    const pResList = playerMap[p];
    const totalSchnaepse = pResList.reduce((sum, r) => sum + r.schnaepse, 0);
    const totalAvg = pResList.reduce((sum, r) => sum + r.avg, 0);
    playerStats[p] = { totalSchnaepse, totalAvg, tablesCount: pResList.length };
  });

  if (playerList.length > 0) {
    // 6. Die meisten Schnäpse im gesamten Turnier
    const maxSchnaepse = Math.max(...playerList.map(p => playerStats[p].totalSchnaepse));
    if (maxSchnaepse > 0) {
      const mostSchnaepsePlayers = playerList.filter(p => playerStats[p].totalSchnaepse === maxSchnaepse);
      addAchievement('tournament_schnapskoenig', mostSchnaepsePlayers);
    }

    // 7. Kleinsten Durchschnitt über alle Tische (mit Rundungs-Toleranz)
    const minAvg = Math.min(...playerList.map(p => playerStats[p].totalAvg / playerStats[p].tablesCount));
    const bestAvgPlayers = playerList.filter(
      p => Math.abs((playerStats[p].totalAvg / playerStats[p].tablesCount) - minAvg) < EPS
    );
    addAchievement('tournament_best_avg', bestAvgPlayers);

    // 8. Bester Durchschnitt aber schlechter als Platz 4 im Finale
    bestAvgPlayers.forEach(p => {
      const fRes = finalResults.find(r => r.playerName === p);
      if (fRes && fRes.rank > 4) {
        addAchievement('tournament_avg_better_than_rank', [p]);
      }
    });
  }

  // 9. Final-Favorit (niedrigster Gesamtscore Avg + Schnaepse in allen Vorrundentischen, mit Rundungs-Toleranz)
  if (vorrundeResults.length > 0) {
    const minVorrundeScore = Math.min(...vorrundeResults.map(r => r.avg + r.schnaepse));
    const tischKoenigPlayers = vorrundeResults
      .filter(r => Math.abs((r.avg + r.schnaepse) - minVorrundeScore) < EPS)
      .map(r => r.playerName);
    addAchievement('tournament_tischkoenig', tischKoenigPlayers);
  }

  // 10. Sauber geblieben (Finale erreicht und 0 Schnäpse im gesamten Turnier)
  const sauberPlayers = playerList.filter(p => {
    const hasFinal = finalResults.some(r => r.playerName === p);
    return hasFinal && playerStats[p].totalSchnaepse === 0;
  });
  addAchievement('tournament_sauber', sauberPlayers);

  // 11. Eiserner Wille (Aus Second Chance ins Finale & Platz 1-3)
  const eisernerWillePlayers = finalResults
    .filter(r => r.rank <= 3 && scPlayerNames.includes(r.playerName))
    .map(r => r.playerName);
  addAchievement('tournament_eiserner_wille', eisernerWillePlayers);

  // 12. Durchstarter (Ø Abstand im Finale besser als in der Vorrunde)
  const durchstarterPlayers: string[] = [];
  finalResults.forEach(fRes => {
    const vRes = vorrundeResults.find(r => r.playerName === fRes.playerName);
    if (vRes && fRes.avg < vRes.avg - EPS) {
      durchstarterPlayers.push(fRes.playerName);
    }
  });
  addAchievement('tournament_durchstarter', durchstarterPlayers);

  // 13. Konstanz-Monster (Finale erreicht und in allen gespielten Tischen Ø Abstand < 15.0g)
  const konstanzPlayers = playerList.filter(p => {
    const hasFinal = finalResults.some(r => r.playerName === p);
    return hasFinal && playerMap[p].every(r => r.avg < 15.0);
  });
  addAchievement('tournament_konstanz', konstanzPlayers);

  // 14. Streber (Vorrunde Platz 1 UND Finale Platz 1)
  const streberPlayers = finalResults
    .filter(fRes => fRes.rank === 1)
    .filter(fRes => {
      const vRes = vorrundeResults.find(r => r.playerName === fRes.playerName);
      return vRes && vRes.rank === 1;
    })
    .map(r => r.playerName);
  addAchievement('tournament_streber', streberPlayers);

  // 15. Tisch-Dominator (Vorrundentisch mit ≥ 10g Vorsprung auf Platz 2 gewonnen)
  const dominatorPlayers: string[] = [];
  Object.values(tableMap).forEach(tResults => {
    const isVorrunde = tResults.some(r => r.tableId !== 'table_final' && r.tableId !== 'table_second_chance');
    if (isVorrunde && tResults.length >= 2) {
      const sortedByScore = [...tResults].sort((a, b) => (a.avg + a.schnaepse) - (b.avg + b.schnaepse));
      const rank1 = sortedByScore[0];
      const rank2 = sortedByScore[1];
      const lead = (rank2.avg + rank2.schnaepse) - (rank1.avg + rank1.schnaepse);
      if (lead >= 10.0 - EPS) {
        dominatorPlayers.push(rank1.playerName);
      }
    }
  });
  addAchievement('tournament_dominator', dominatorPlayers);

  // 16. Marathon-Mann (Vorrunde, Second Chance UND Finale gespielt)
  const marathonPlayers = playerList.filter(p => {
    const hasVorrunde = vorrundeResults.some(r => r.playerName === p);
    const hasSecondChance = secondChanceResults.some(r => r.playerName === p);
    const hasFinal = finalResults.some(r => r.playerName === p);
    return hasVorrunde && hasSecondChance && hasFinal;
  });
  addAchievement('tournament_marathon', marathonPlayers);

  // 17. Pechvogel des Turniers (Bester Ø Abstand im Finale, aber nicht Platz 1 im Finale, mit Rundungs-Toleranz)
  if (finalResults.length > 0) {
    const minFinalAvg = Math.min(...finalResults.map(r => r.avg));
    const pechvogelPlayers = finalResults
      .filter(r => Math.abs(r.avg - minFinalAvg) < EPS && r.rank !== 1)
      .map(r => r.playerName);
    addAchievement('tournament_pechvogel', pechvogelPlayers);
  }

  // 18. Stehaufmännchen (In Vorrunde Letzter an seinem Tisch, aber im Finale nicht Letzter)
  if (finalResults.length > 0) {
    const maxFinalRank = Math.max(...finalResults.map(r => r.rank));
    const stehaufPlayers: string[] = [];
    finalResults.forEach(fRes => {
      if (fRes.rank < maxFinalRank) {
        const vRes = vorrundeResults.find(r => r.playerName === fRes.playerName);
        if (vRes) {
          const vTableResults = tableMap[vRes.tableId] || [];
          const maxVRank = Math.max(...vTableResults.map(r => r.rank));
          if (vRes.rank === maxVRank && maxVRank > 1) {
            stehaufPlayers.push(fRes.playerName);
          }
        }
      }
    });
    addAchievement('tournament_stehauf', stehaufPlayers);
  }

  // 19. Der Minimalist (Im Finale exakt Platz 4, inkl. Gleichstand)
  const minimalistPlayers = finalResults.filter(r => r.rank === 4).map(r => r.playerName);
  addAchievement('tournament_minimalist', minimalistPlayers);

  return earned;
}
