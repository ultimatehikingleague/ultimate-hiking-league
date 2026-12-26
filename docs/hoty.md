# Hiker of the Year (HOTY)

Freigegebener Releasekandidat. Produktivstatus gemäß Releaseprotokoll.

## Saison und Datenquelle

Die erste Saison beginnt am 1. Januar 2027 in der Zeitzone Europe/Berlin. Die Rangliste unter /leaderboard/hoty?year=2027 und das Profil unter /{id}?hoty=2027 nutzen dieselbe serverseitige Funktion public.uhl_hoty. Vor 2027 oder für zukünftige Jahre gibt die Funktion keine Ergebnisse zurück. 2026 bleibt ausschließlich interne Referenz.

Entscheidend ist records.activity_date. Die laufende Saison berücksichtigt rechtzeitig eingereichte und verifizierte Ergebnisse ab Jahresbeginn. Änderungen sind bis zum Abschluss beim nächsten Abruf sichtbar. Es gibt keinen Übertrag aus anderen Jahren und keine Abhängigkeit vom Veröffentlichungsdatum.

Nur aktive, beanspruchte Profile mit nicht gelöschtem und nicht gesperrtem Auth-Konto sind zugelassen. Die Prüfung umfasst auch user_bans. Vor der Rangbildung werden inaktive Profile entfernt, nach der Rangbildung wird ein einzelnes Profil ausgewählt. Die öffentliche Antwort enthält weder Auth-IDs noch Nachweise.

Die Verknüpfung über event_master_id und event_distance_id muss auf dieselbe Ausgabe zeigen. Erforderlich sind verified und der Status verified_admin_submission oder verified_elapsed. Private, ausdrücklich nicht öffentliche und unzureichend belegte Einträge fallen aus. Der genehmigte Zeittext H:MM bzw. H:MM:SS einschließlich Pausen ist maßgeblich. Eine gültige Zeit muss positiv sein. Keine Schätzung aus einer gerundeten Geschwindigkeit. Null Höhenmeter sind gültig, ein fehlender Aufstieg ist es nicht.

## Auswertung und Historie

Die offizielle Streckenlänge stammt aus event_distances.distance_km, die tatsächliche Strecke und der positive Aufstieg aus records.distance_km und records.elevation_gain. Die drei linear interpolierten Teilwerte werden erst nach Addition als Eventsumme kaufmännisch auf zwei Nachkommastellen gerundet. Angezeigte Einzelkomponenten können dadurch um 0,01 Punkte von der angezeigten Summe abweichen.

Pro Profil und Ausgabe zählt das höchste gerundete Ergebnis. Anschließend zählen die zwölf besten Ausgaben. Identische Eventwerte werden für eine reproduzierbare Auswahl nach Datum und Datensatz-ID sortiert. Der sportliche Rang hängt ausschließlich von der Jahressumme ab. Alphabet und Profil-ID ordnen nur die Darstellung.

## Annahmeschluss und Archiv

Für Jahresrankings zählt der Eingang der Einreichung auf dem Datenbankserver. Am 31. Dezember endet die Annahme mit Beginn der Stunde 23 Uhr in Europe/Berlin. Die unveränderliche Empfangszeit stammt aus dem Datenbankstatement. Manuelle Freigaben und Garmin-Veranstaltungen reichen die Einreichungs-ID an den Trigger durch. Der Trigger entfernt die ID aus dem öffentlichen Datensatz. Bei direkten Imports ohne separate Einreichung zählt der serverseitige Importzeitpunkt. Für die Saisonzugehörigkeit bleibt das Leistungsdatum maßgeblich. Persönliche Leistungen und All Time werden nicht nach dem Annahmeschluss gefiltert.

Die lokale Schemareferenz tests/fixtures/record_aggregations.production.sql berechnet hiker_season_stats dynamisch. Der bestehende Wochenvergleich wird regelmäßig überschrieben. HOTY verwendet deshalb den vorhandenen pg_cron-Mechanismus mit einem jährlichen Lauf am 7. Januar um 23 Uhr UTC, also am 8. Januar um 00:00 Uhr in Berlin. Bei verspätetem Lauf greift dieselbe Abschlussfunktion vor der nächsten relevanten Änderung oder beim nächsten HOTY-Abruf. Transaktionssperre, eindeutige Saison und Konfliktschutz verhindern doppelte Stände. Bei einem Fehler darf keine Teilwertung gespeichert werden.

Die geschlossene Saison enthält die HOTY-Ränge, Summen, Ausgaben, Titel der Events, Termine und Punkte der maximal zwölf gewerteten Leistungen. Rang eins kennzeichnet die Titelträger der Saison, auch bei Gleichstand. Die Archivabfrage verwendet aktuelle öffentliche Namen und blendet gesperrte, pausierte oder gelöschte Profile aus, ohne nachzurücken. Keine Kopie von Vollaktivitäten, Nachweisen oder Kontaktdaten. Auch die Saisonaggregate und Rangnummern für die bisherigen Jahreswertungen werden getrennt gesichert. HOTY wird erst ab 2027 freigeschaltet.

Am 31. Dezember endet um 24 Uhr die sportliche Saison. Am 1. Januar beginnt unabhängig davon die neue Saison. Vom 1. bis einschließlich 7. Januar sind alle Vorjahreswertungen vorläufig. Nur rechtzeitige Eingänge, die bis zum Abschluss verifiziert sind, fließen ein. Am 8. Januar um 00:00 Uhr Europe/Berlin werden Punkte, Ränge und Titel verbindlich.

## Ausnahmen nach Abschluss

Nur bei nachgewiesenem Betrug oder Manipulation (fraud), Verwaltungsfehler (administrative) oder technischem Berechnungs- oder Zuordnungsfehler (technical). Die Datenbankverantwortlichen prüfen den Nachweis, die betroffene Leistung und das vollständige Delta einschließlich aller Ränge und Titel. Im privaten Schema uhl_hoty eine einmalige Freigabe in authorizations für genau eine Saison, Hiker-ID, Record-ID und Admin-UID hinterlegen. Kategorie, Begründung und Nachweisreferenz sind Pflicht. expected ist snapshot(Jahr), replacement ist der separat geprüfte korrigierte Stand in derselben Struktur. Keine Neuberechnung aus dem aktuellen Bestand. Rang 1 bestimmt die Titel. Nur dieser angemeldete Administrator kann public.uhl_apply_season_correction mit der Freigabe-ID ausführen. Veraltete oder verbrauchte Freigaben scheitern. corrections protokolliert Vorher, Nachher, Anlass, Nachweis, IDs, Zeitpunkt und Verantwortlichen transaktional. Keine öffentliche Schreibberechtigung auf Archiv oder Freigaben.

## Gebündelte Übernahme erst nach Freigabe

1. Vor dem Release den aktuellen Katalog, Datentypen und Rechte der Saisonansicht, die Garmin-Funktion, die Eingangsstempel, das Triggerrecht für auth.users und die UTC-Einstellung von pg_cron prüfen. Die lokale Referenz ersetzt keine Produktionsprüfung. Bei einem Start nach einem bereits verstrichenen Stichtag ist dessen Altbestand separat zu prüfen. Aus später geänderten Daten lässt sich der damalige Stand nicht zuverlässig rekonstruieren. Bestehende Datensätze verwenden eine belegte Einreichungsverknüpfung oder ersatzweise records.created_at. Nicht eindeutig belegte Eingangszeiten am Stichtag vor Übernahme klären.
2. Gezielte Sicherung und koordinierter Datenbankwechsel mit 20261228_uhl_hoty.sql, 20261229_uhl_season_close.sql und 20261230_uhl_season_schedule.sql in dieser Reihenfolge. Die zweite Migration setzt die bestehende Veranstaltungsbewertung und den Garmin-Freigabeweg voraus. PostgreSQL-Integration und echten Zeitplan auf einem isolierten Supabase-Stand vor Freigabe prüfen. Den Übergang für laufende Freigaben berücksichtigen, da ältere Admin-Oberflächen die Referenz noch nicht mitsenden.
3. Frontend und Admin-Freigabe zusammen veröffentlichen. Die Änderungen an docs/event-explorer.md gehören nicht zu HOTY. Für 2027 ist der freigegebene Championship-Banner als WebP im Originalformat 3:1 eingebunden. Weitere Saisonmotive erst nach Freigabe zuordnen.

## Rechner und Vorschau

/leaderboard/hoty/info ist öffentlich konzipiert. Der Rechner ruft mit einer kurzen Eingabeverzögerung die unveränderliche SQL-Funktion uhl_hoty_calculate auf. Diese nutzt genau wie die Rangliste uhl_hoty.points und die Tabellen aus uhl_hoty_rules. Der Rechner speichert keine Eingaben. Die Startseite und die Jahresansicht sind auch vor Saisonbeginn verfügbar.

## Lokale Prüfung

tests/hoty.test.mjs nutzt die isolierte PostgreSQL-Testumgebung des Projekts über PGLITE_MODULE. Für die zusätzliche Referenzprüfung wurde nur in einer flüchtigen lokalen Datenbank die Jahresschranke für die Simulation geöffnet. Die unveränderte öffentliche Funktion sperrt 2026. Reale Simulationsdaten gehören weder in das Repository noch in die Vorschau.
