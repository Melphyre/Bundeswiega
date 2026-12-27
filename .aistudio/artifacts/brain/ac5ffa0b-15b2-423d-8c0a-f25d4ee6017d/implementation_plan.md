# 1-gegen-1-Modus (Echtzeit-Duell)

Ein neuer Live-Spielmodus für zwei eingeloggte Spieler auf zwei getrennten Geräten: Jeder sieht nur die erreichten Gewichte des Gegners, trägt dessen Werte (auch per Bluetooth-Waage) ein und kann sein eigenes aktuelles Gewicht gegen 1 Schnaps sichtbar machen. Gewertet wird das Duell in einem eigenen **1v1**-Bereich der Championswiegtabelle mit den identischen XP wie im Standardspiel.

## User Review & Critical Decisions

> [!IMPORTANT] Alle vier offenen Logik-Fragen wurden von dir geklärt und sind verbindlich in diesem Plan verankert.

- **Bestätigte Entscheidung 1 (Lobby & Beitritt):** Offene 1-gegen-1-Spiele sind im Untermenü direkt für **Freunde** sichtbar; zusätzlich erzeugt jede Lobby einen **4-stelligen Einladungscode**, über den auch andere eingeloggte Spieler beitreten können.
- **Bestätigte Entscheidung 2 (Eigenes Gewicht aufdecken):** Der Button „Eigenes Gewicht zeigen (−1 Schnaps)“ deckt das **letzte/aktuelle eigene Gewicht** auf; es bleibt **für die laufende Runde sichtbar** und addiert **1 Schnaps (+1,00)** auf die Gesamtwertung (`avg + schnaepse`).
- **Bestätigte Entscheidung 3 (Versteckte Bereichsregeln):** Zielgewichte werden im Hintergrund exakt nach den Standardspiel-Bereichsregeln (`getTargetRange`) geprüft. Liegt eine Eingabe außerhalb, wird sie **neutral abgelehnt** („Ungültiges Zielgewicht – bitte neu eingeben“), **ohne** den erlaubten Bereich anzuzeigen.
- **Bestätigte Entscheidung 4 (Wertung & Rangliste):** Der Modus erhält einen **eigenen Bereich „1v1“** in der Championswiegtabelle (getrennt nach `500ml` und `0,33L`). Die **XP entsprechen exakt dem Standardspiel**; auf dem Ergebnisbildschirm werden am Spielende alle bis dahin versteckten eigenen Gewichte für beide Spieler aufgedeckt.
- **Typo-Annahme:** „Wert eines Krams“ wird wie im Standardspiel als **1 Gramm / +1,00 auf den Durchschnitt** umgesetzt (`Total = Ø Abstand + Schnäpse`).

---

## 1. Overview & Core Concept

- **Was es bietet:** Ein taktisches Blind-Duell („1 gegen 1“) für zwei eingeloggte Bundeswiega-Spieler. Beide verbinden sich über Supabase Live-Sync (analog zum Livestream). Jeder wiegt und verwaltet auf seinem eigenen Gerät die **Werte des Gegners** – die eigenen erreichten Gewichte bleiben in der Spieltabelle durchgängig als `???` verborgen.
- **Zielgruppe:** Zwei eingeloggte Freunde oder Kontrahenten, die mit je einem eigenen Smartphone/Gerät (optional mit gekoppelter Bluetooth-Waage) gegeneinander spielen möchten.
- **Mehrwert:** Maximale Spannung durch Informationsasymmetrie (man kennt nur die Ergebnisse des Gegners und muss strategisch entscheiden, ob man 1 Schnaps investiert, um das eigene aktuelle Gewicht zu sehen).

---

## 2. User Experience & Visual Design

### Hauptmenü & Einstieg
- Im oberen Hauptmenü-Raster bleibt links die große vertikale Kachel **Standardspiel starten**.
- In der rechten Spalte stehen drei gleichmäßig aufgeteilte Kacheln in dieser exakten Reihenfolge:
  1. **1 gegen 1** *(oberste Stelle, einheitliches Symbol **⚔️**)*
  2. **Speedwiegen** *(Mitte, Symbol **⚡**)*
  3. **Teamwiegen** *(unten, Symbol **👥**)*
- **Account-Schutz:** Nur eingeloggte Spieler können den 1v1-Modus starten oder betreten. Gäste erhalten einen freundlichen Hinweis mit direkter Anmelde-Option.

### Lobby-Untermenü (Erstellen & Beitreten)
- **Flaschengröße:** Umschalter für **500ml** (Standard) vs. **0,33L** vor dem Erstellen einer neuen Lobby.
- **Spiel erstellen:** Legt sofort eine offene Live-Lobby an, zeigt den **4-stelligen Einladungscode** (mit Kopier-Button) und wartet in Echtzeit auf den zweiten Spieler. Das Spiel startet **erst**, sobald der zweite Spieler beigetreten ist. Host kann die Lobby jederzeit abbrechen.
- **Offene Spiele (Freunde):** Echtzeit-Liste aller aktuell wartenden 1v1-Lobbys von akzeptierten Freunden (Host-Avatar, Name, Flaschengröße, Wartezeit, „Beitreten“-Button).
- **Per Code beitreten:** Kompaktes 4-stelliges Code-Eingabefeld mit sofortiger Beitrittsbestätigung und verständlicher Fehlermeldung bei ungültigem, vollem oder abgelaufenem Code.

### Spielablauf (Runde für Runde)
1. **Startgewichte erfassen:** Sobald beide Spieler verbunden sind, trägt **jeder Spieler das Startgewicht des Gegners** auf seinem Gerät ein (per Tastatur oder Bluetooth-Waage, inkl. 500ml/0,33L-Mindestgewicht-Prüfung). Das eigene Startgewicht bleibt dabei als `???` verborgen. Erst wenn beide Startgewichte bestätigt sind, startet Runde 1.
2. **Zufälliger Ansager:** Der Start-Ansager für das erste Zielgewicht wird zufällig (einmalig serverseitig/hostseitig fixiert) ausgelost und per kurzer Anzeige beiden Spielern synchron mitgeteilt; danach wechseln sich beide Spieler jede Runde ab.
3. **Zielgewicht eingeben (versteckte Bereichsregeln):** Der aktive Ansager gibt das Zielgewicht ein. Die Prüfung erfolgt ausschließlich im Hintergrund gegen die Standardspiel-Bereichsregeln (`[max - 100, min - 10]`). Bei Verstoß erscheint lediglich eine neutrale Ablehnung (*„Ungültiges Zielgewicht – bitte ein anderes Gewicht eingeben“*). Liegt die Spanne unter 10 g, greift wie im Standardspiel die automatische Zielgewichtssetzung.
4. **Erreichte Gewichte eintragen:** Beide Spieler tragen auf ihrem Gerät das **erreichte Gewicht des Gegners** ein (Tastatur oder gekoppelte Bluetooth-Waage mit aktivem Restwert-/Gewichtsabfall-Filter). Die eigenen Werte erscheinen in jeder abgeschlossenen und laufenden Runde als `???`, während die gegnerischen Werte sichtbar sind.
5. **Eigenes Gewicht aufdecken (−1 Schnaps):** Neben/in der eigenen Spalte befindet sich ein klarer Button (*„Akt. Gewicht zeigen · 1 Schnaps“*), der **nur für das eigene aktuellste Gewicht** gilt. Nach kurzer Bestätigung wird das Gewicht **für diese Runde dauerhaft sichtbar** und automatisch **+1 Schnaps** auf das Konto des Spielers verbucht. Ein bereits aufgedecktes Gewicht derselben Runde bleibt ohne Zusatzkosten sichtbar.
6. **Rundenauswertung & letzte Runde:** Die regulären Standardspiel-Schnapsregeln (weitester Abstand, Schnapszahlen, Wiegezwillinge, Punktlandung) und die identischen Auslöseschwellen für die **letzte Runde** (500ml: `minStart - 445g`, 0,33L: `minStart - 278g`) gelten unverändert. In der letzten Runde schätzt jeder sein eigenes Leergewicht; die Gewichte trägt wieder der jeweils andere Spieler ein.
7. **Spielende & vollständige Aufdeckung:** Auf dem Ergebnisbildschirm werden **alle bisher verdeckten `???`-Werte für beide Spieler vollständig aufgedeckt**, inkl. Rundenverlauf, Schnäpsen (aufgeteilt in Regel- und Aufdeck-Schnäpse), `Ø Abstand`, `Total` (`Ø + Schnäpse`), Gewinner-Banner und XP-Aufschlüsselung.

### Championswiegtabelle & Einheitliche Symbole
- Neuer Modus-Reiter **1v1** (`⚔️`) in den Ranglisten-Unterreitern, im eigenen Profil-Verlauf und im Spieler-Profil-Modal – mit dem identischen mobilen Verhalten (Symbol-only auf inaktiven Reitern, Symbol + Text auf aktivem Reiter) und eigenem `500ml / 0,33L`-Umschalter.

### Visuelle Konsistenz & Feedback
- Verwendet das bestehende Bundeswiega-Designsystem (Dark/Light-Theme, `#238183` Primärfarbe, `#374151` Moduskacheln, `PlayerAvatar`, `PlayerNameTag`, `PlayerLevelBadge`, `ScaleBar`).
- Deutliche Wartestatus-Anzeigen („Warte auf Gegner …“, „Gegner gibt Zielgewicht ein …“, „Gegner trägt dein Gewicht ein …“), Verbindungsstatus-Indikator bei temporärem Netzverlust und sanfte Bestätigungsdialoge für den Aufdeck-Schnaps sowie Spielabbruch.

---

## 3. Key Product Decisions & Trade-Offs

- **Entscheidung 1 (Serverseitig autoritative Spielaktionen über bestehende `/api/active-games`-Route):**
  - *Gewählter Ansatz:* Lobby-Erstellung, Code-Beitritt, Zug-Bestätigungen, Zielgewicht-Validierung (versteckt im Hintergrund!) und der Schnaps-Reveal laufen über abgesicherte Backend-Endpunkte mit bestehender Supabase-Verbindung, kombiniert mit Supabase Realtime (`postgres_changes` + Broadcast-Events) für verzögerungsfreie Live-Synchronisation.
  - *Warum:* Verhindert RLS-Schreibblockaden (da in `active_games` sonst nur der Host schreiben dürfte), garantiert echten Betrugsschutz (versteckte Zielgewichts-Regeln und eigene `???`-Werte werden niemals vorab im Klartext an das eigene Gerät gesendet!) und sorgt für saubere Konfliktfreiheit, wenn beide Spieler gleichzeitig Gewichte eintragen.
  - *Verworfene Alternative:* Rein clientseitiger Supabase-Broadcast ohne persistente Server-Prüfung (wäre anfällig für Race Conditions, Reconnect-Verluste und einfaches Auslesen der eigenen Werte im Client).

- **Entscheidung 2 (Projektion/Maskierung vor Auslieferung an den Client):**
  - *Gewählter Ansatz:* Der Server speichert den vollständigen Spielzustand in `active_games.game_data`, liefert jedem Spieler aber nur eine **gefilterte Sicht**: Gegnerwerte vollständig sichtbar, eigene Werte serverseitig maskiert (`null` / `???`), außer für Runden, in denen der Spieler bereits den Aufdeck-Schnaps bezahlt hat, sowie vollständig ab Spielende.
  - *Warum:* Setzt die Spielidee ehrlich und technisch sauber um, ohne dass ein Spieler seine geheimen Werte im Netzwerk-Traffic oder State sieht.

- **Entscheidung 3 (Wiederverwendung von Bluetooth-Waagen-Filter & Standardspiel-Regeln):**
  - *Gewählter Ansatz:* Die bestehende Waagen-Logik (`ScaleBar` inkl. Restwert-Filter `< 10 g` und Schutz gegen starke Gewichtsabfälle) sowie die existierenden Regelhelfer (`getTargetRange`, `calculateAverageDistance`, `getRoundSummary`, `calculateGameXp`) werden direkt wiederverwendet.
  - *Warum:* Kein doppelter Code, identisches Spielgefühl und sofortige Bluetooth-Unterstützung ohne Sonderfälle.

- **Entscheidung 4 (Idempotente Speicherung am Spielende):**
  - *Gewählter Ansatz:* Das Spielergebnis wird beim Abschluss genau **einmal pro Spieler** mit dem Modus `1v1 (500ml)` bzw. `1v1 (0,33L)` in `game_results` gespeichert und die XP exakt nach den Standardspiel-Regeln verbucht.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

```text
┌──────────────────────────────┐        ┌──────────────────────────────┐
│     Gerät A (Host-User)      │        │    Gerät B (Gegner-User)     │
│  • 1v1 Lobby / Code-Anzeige  │        │  • Freunde-Liste / Code-Feld │
│  • Maskierte Spieltabelle    │        │  • Maskierte Spieltabelle    │
│  • Bluetooth-Waage (Gegner)  │        │  • Bluetooth-Waage (Gegner)  │
└──────────────┬───────────────┘        └──────────────┬───────────────┘
               │  REST Actions (JWT / User-ID)         │
               ▼                                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│           Backend API (/api/active-games/duel/*)                     │
│  • Lobby erstellen (4-stelliger Code, 500ml / 0,33L)                 │
│  • Beitritt prüfen (Freundschaft ODER gültiger Code, max. 2 Spieler) │
│  • Atomare Updates: Startgewicht, Zielgewicht (versteckt prüfen),    │
│    Ergebnis eintragen, Eigengewicht aufdecken (+1 Schnaps), Finale   │
│  • Maskierte Sicht pro Spieler + einmalige Endauswertung/XP-Save     │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Supabase (Postgres + Realtime)                     │
│  • active_games: Persistenter Live-Raum (status, game_mode,          │
│    game_data mit vollständigen Runden, invite_code, reveal-Flags)    │
│  • Realtime Channel: Sofort-Benachrichtigung bei jeder Aktion        │
│    + Reconnect-Abruf des aktuellen maskierten Zustands               │
│  • game_results / profiles: Einmaliges Speichern als                 │
│    "1v1 (500ml)" / "1v1 (0,33L)" inkl. Standardspiel-XP              │
└──────────────────────────────────────────────────────────────────────┘
```

### Datenmodell (`active_games.game_data` für `1v1`)
- **Raum & Teilnehmer:** `inviteCode` (4 Ziffern, eindeutig unter offenen Spielen), `isShortMode` (`500ml` / `0,33L`), `phase` (`waiting` | `start_weights` | `round_target` | `round_results` | `final_targets` | `final_results` | `finished` | `aborted`), `hostId`, `guestId` (erst nach Beitritt gefüllt), Spieler-Metadaten (Name, Avatar, Rahmen, Titel, Level, Name-BG).
- **Spielzustand:** `startWeights` (von jeweils anderem Spieler gesetzt), `announcerPlayerId` / `announcerIndex` (zufällig ausgelost bei Start), `rounds` (Zielgewicht, individuelle Finale-Ziele, Ergebnisse, Runden-Schnäpse, `revealedByPlayer`), `peekSchnaepseByPlayer`, `ruleSchnaepseByPlayer`, `finalTriggered`, `triggeringPlayers`, `autoTargetNotice`, `savedToResults`.

### Interaktive Abläufe & Zustandsübergänge
- **Erstellung & Beitritt:** Lobby-Modal aktualisiert sich live über Supabase Realtime; Freunde-Spiele werden über bestehende Freundschaften gefiltert; Code-Beitritt funktioniert für jeden eingeloggten User. Bei Spielabbruch im Wartezustand wird die Lobby sofort geschlossen.
- **Simultane Eingaben (Start- & Rundengewichte):** Da Spieler A ausschließlich den Datensatz von Spieler B schreibt (und umgekehrt), sind Schreibzugriffe konfliktfrei; serverseitig werden sie atomar in den Zustand übernommen und sofort per Realtime-Event an beide Geräte signalisiert.
- **Verbindungsabbruch / Reconnect:** Bei erneutem Fokus oder Realtime-Reconnect lädt jedes Gerät sofort seine aktuelle maskierte Spielansicht vom Server nach. Bereits abgeschlossene Eingaben gehen nicht verloren.
- **Validierung & Fehlerbehandlung:**
  - Start-/Rundengewichte: Mindestgewicht (≥ 10 g über Waagen-Filter bzw. `500ml`/`0,33L`-Startgrenze), Plausibilitätsprüfung vor Bestätigung.
  - Zielgewicht: Serverseitige Prüfung mit `getTargetRange`, bei Verstoß ausschließlich neutrale Ablehnung ohne Bereichsnennung.
  - Aufdecken: Zweistufige Bestätigung („Aktuelles Gewicht für 1 Schnaps zeigen?“), danach idempotent pro Runde gespeichert (doppelter Klick verursacht keinen zweiten Schnaps).
- **Ranglisten & Modi:** Erweiterung der Spielmodus-Normalisierung (`1v1 (500ml)`, `1v1 (0,33L)`), einheitliches Modus-Symbol **⚔️**, eigener Reiter in der Championswiegtabelle sowie Anzeige im eigenen Profil und im fremden Spieler-Profil-Modal.
