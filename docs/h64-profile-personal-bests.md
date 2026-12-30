# H6.4 · Hikerprofile und Personal Bests

## H6.4 B/C · Verbindliche Personal Bests

Maximal 14 Kacheln und sechs europäische Rekordranglisten. Nur belegte positive Werte anzeigen. Das Raster passt sich an, leere Gruppen entfallen vollständig. Je Hiker zählt die beste vollständig verifizierte gültige Leistung. Identische maßgebliche Leistungen teilen sich den Rang. „#X in Europa“ bzw. „#X in Europe“ verlinkt direkt zur markierten Zeile. Zweiter Einstieg über den bestehenden Ranglistenbereich. Startseite unverändert.

| Gruppe | Kennzahlen | Europarang |
|---|---|---|
| Einzelrekorde | Längste Wanderung, größter positiver Aufstieg, höchste Durchschnittsgeschwindigkeit inklusive Pausen ab 25 km, höchste Aufstiegsintensität ab 10 km | 4 |
| Saisonrekorde | Höchste Saisondistanz und höchster positiver Saisonaufstieg, nur tatsächlich in der Saison erbrachte Leistungen | 2 |
| Weitere Saisonrekorde | Meiste gültige Aktivitäten und meiste unterschiedliche eindeutig zugeordnete Event-Ausgaben | Keine |
| Abgeschlossene Bestplätze | Silver, Gold, Platinum, Skyscraper, National mit damaligem Land, HOTY ab Saison 2027 | Keine |

Getrennte Bestplätze je Division, ausschließlich endgültige archivierte Plätze mit Saisonjahr. National ist derzeit nur ein nicht widerrufener National-Champion-Sieg mit belegtem Land als Platz 1 nachweisbar. Keine Rekonstruktion anderer Plätze. Ohne Beleg entfällt die Kachel. Keine HOTY-Einzelpunkte unter Personal Bests, keine HOTY-Rekordliste und keine zeitgesteuerte Freischaltung. Die aktuelle HOTY-Platzierung, beste abgeschlossene HOTY-Platzierung, Championship, Punkte und Jahresauszeichnung bleiben erhalten.

Aktuelle Platzierungen einschließlich All Time, aktuelle Saison, All-Time-Statistik und Auszeichnungen bleiben sichtbar. Nur vergangene Saisonstatistiken und Saisonplatzierungen sind ausklappbar. Kein historischer All-Time-Platz. Gesamtwanderzeit bleibt in der Statistik, längste Einzelzeit entfällt. Keine weiteren Tempo-Ranglisten. „Höchste Geschwindigkeit“ und „Aufstiegsintensität“ tragen dezente Distanzhinweise. „Marschteilnahmen“ und „Meiste Marschteilnahmen“ zählen unverändert eindeutig zugeordnete unterschiedliche Veranstaltungsausgaben. Stabile Listenkennungen 1–4 und 7–8. Kennungen 5, 6, 9 und 10 sind deaktiviert.

Struktur freigegeben, abschließende lokale Kontrolle ausstehend. Keine Produktionsfreigabe.

## Bestandsaufnahme beider Profile

| Kennzahl | Eigenes Konto | Öffentliches Profil | Berechnung und zeitliche Zuordnung |
|---|---|---|---|
| Saisonkilometer | Ja, Jahresauswahl bei mehreren Jahren | Ja, laufendes Jahr | hiker_season_stats ab 2026. Vor Abschluss fristgerechte verifizierte Distanzsumme auf zwei Stellen, danach Archiv. |
| Saisonaufstieg | Eigene Kachel ab 2027, ausgewähltes Jahr | Keine eigene Saisonkachel | Saisonquelle vorhanden. Auf ganze hm gerundet. Fehlende Höhen werden in der bisherigen Summe wie 0 behandelt. |
| All-Time-km | Ja | Ja | hikers.total_km, über Jahre. Laut Aggregationsreferenz Summe der gespeicherten Distanzen ohne separaten Statusfilter. |
| All-Time-Aufstieg | hikers.total_elevation_gain | Summe geladener Datensätze | Referenz für das Profilfeld summiert verifizierte Höhen. Öffentliche Berechnung ohne denselben ausdrücklichen Filter. |
| Ø Speed | Ja | Ja | hikers.avg_speed. Referenz summiert km mit Einzeltempo und teilt durch die Summe aus km / Einzeltempo, gerundet auf zwei Stellen. Keine Saisonbegrenzung. |
| Ø Event Speed | Ja | Ja | Geladene Zeilen mit event_master_id. Summe km / Summe time_hours. Fehlende Zeit kann im Nenner fehlen, während km einfließen. |
| Ø hm/km | Ja | Ja | Gesamtaufstieg / Gesamtstrecke aus geladenen Zeilen. Kein Mittel von Einzelquotienten. Fehlende Höhen können als 0 eingehen. |
| Division | Ja | Ja | Aktuelle Profildivision. Im Account bei fehlendem Wert bisher Silver als Rückfall. |
| Divisionsrang | Ja | Ja | Aktuelles Feld aktiver Hiker. 2026 Gesamtdistanz, ab 2027 Saisonkilometer. Kein historischer Wechsel durch Auswahl eines früheren Jahres. |
| Overall-Rang | Ja | Ja | Bis 2026 All Time, ab 2027 aktueller Saisonrang. All-Time-Rang muss ab dann separat erhalten werden. |
| Skyscraper | Rang und Status | Rang und Status | Saisonaufstieg des laufenden Jahres, ab 1.500 hm. |
| HOTY | Keine eigene HOTY-Statistikkachel | Eigener Abschnitt für aktive beanspruchte Profile ab 2027 | Rang, Punkte, Anzahl bis zwölf und Eventaufschlüsselung mit Datum, Distanz-, Tempo- und Höhenpunkten. Eigene Jahreswahl per Profilparameter. |
| Nationaler Rang | Keine Kachel | Keine Kachel | Bestehende Landesrangliste nach positivem total_km je Profil-Land. Keine National-Champion-Saisonwertung. |
| Leistungsliste | Ab 2027 nach gewähltem Jahr, davor gesamte Liste | Alle sichtbaren Jahre | Distanz, Zeit, Geschwindigkeit, Aufstieg, Datum, Veranstaltung bzw. private Leistung und weitere Detailangaben. Im Konto Status, öffentlich Tagesform. Öffentliche Eintragszahl beruht auf geladenen Zeilen vor Sichtbarkeitsfilter. |
| Sammlung | Eigene Bibliothek | Exklusive Titel zuerst, sonst vier gewöhnliche | Die Gesamtzahl ist keine Aktivitätszahl. Bestehende Priorisierung, Sterne, Emblemgröße und vollständige Sammlung bleiben erhalten. |

Keine eigenständigen Kacheln für eindeutige Event-Ausgaben, verifizierte Aktivitätszahl, private Durchschnittsgeschwindigkeit oder Gesamtwanderzeit. Kein gemeinsamer PB-Bereich. Die persönlichen und öffentlichen Leistungsabfragen laden Datensatzlisten ohne erkennbare vollständige Seitennavigation. Mögliche Zeilenlimits und Sichtbarkeitsunterschiede verbieten eine Gleichsetzung der Browserliste mit der vollständigen Historie.

### A und B · Je neun Kennzahlen

| Anzeige | Saison | All Time |
|---|---|---|
| Kilometer | Bestehende Saisonsumme, Archiv ab Abschluss | Bisherigen Ligawert erhalten, Abweichungen zur verifizierten Teilmenge kenntlich machen |
| Positive hm | Saisonwert mit Qualitätsprüfung | Verifizierte positive Aufstiege über die anrechenbare Historie |
| Gültige Aktivitäten | season_records als Rohzählung prüfen, H6.3 activities für berechtigte Hiker nach Abschluss | Eindeutige gültige Aktivitäten über alle Jahre neu zählen |
| Event-Ausgaben | Eindeutige absolvierte event_master_id, H6.3 editions nach Abschluss | Ausgaben über die gesamte Historie einmalig zählen |
| Ø Speed Overall | Gültige Event- und Privatleistungen gemeinsam | Neu aus Gesamtdistanzen und Gesamtzeiten, nicht aus Jahresmitteln |
| Ø Speed Event | Eindeutig als Event klassifizierte Leistungen | Wie Saison über alle anrechenbaren Jahre |
| Ø Speed Private | Private Aktivitätsart, unabhängig von öffentlicher Sichtbarkeit | Wie Saison über alle anrechenbaren Jahre |
| Ø positive hm/km | Summe hm / Summe km derselben auswertbaren Aktivitäten | Neu aus denselben Wertepaaren über alle Jahre |
| Gesamtwanderzeit | Summe gültiger Gesamtzeiten inklusive Pausen | Summe ohne Begrenzung auf 24 Stunden, Ausgabe Stunden und Minuten |

**Zeit und Datenqualität.** Für Profilgeschwindigkeiten je Teilmenge Summe tatsächlicher km / Summe vollständiger Zeiten einschließlich Pausen. Fehlende bzw. nichtpositive Zeit schließt die betreffende Zeile aus beiden Summen aus. Vorschlag ohne 100-km-Mindestmenge, da diese die H6.3-Titel regelt. Erst am Ende runden. Aus gerundeten Jahresgeschwindigkeiten lassen sich keine exakten All-Time-Werte berechnen. Für Aufstieg nur nachweisbare Werte verwenden. Bei Teilabdeckung „unvollständig“ anzeigen, kumulierte Teilwerte als solche kennzeichnen. Null nur bei nachweislich vollständiger Grundlage. Fehlende Daten „—“, Abruffehler „nicht verfügbar“, Wettbewerb ohne Teilnahme „nicht gewertet“. Keine Platznummer für fehlende Ergebnisse.

**Historische Grenze.** Saisonstatistik seit 2026. Frühere Aktivitäten können in All Time und Einzelrekorde eingehen, sofern gültig. Nachgereichte Leistungen können gemäß Ligaregeln All Time erhöhen, geschlossene Saisonwerte bleiben geschützt. Während der Prüfphase das Vorjahr weiterhin als vorläufig anbieten. Noch unvollständige laufende Saisons mit bestätigter Aktivität von fehlenden Daten unterscheiden.

### D · Aktuelle Ranglistenplatzierungen

| Kachel | Grundlage |
|---|---|
| Aktuelle Division | Bestehende Profildivision. Fehlende Zuordnung ausdrücklich anzeigen. |
| Divisionsrang | Aktuelle Division und geltende Ranglistenlogik, 2026 Sonderregel. |
| All Time Rang | Immer die bestehende Gesamtdistanzrangliste. Die aktuelle Saisonplatzierung ab 2027 getrennt in A erhalten. |
| Skyscraper-Rang | Laufendes Jahr ab 1.500 hm. |
| Nationaler Rang | Länderansicht der bestehenden All-Time-Rangliste, identische Teilnehmer- und Sortierregeln. H6.3 National Champion ist eine eigene Jahresauszeichnung. |
| HOTY-Rang | Offizielles aktuelles HOTY ab Saison 2027. Vorher kein Rang. |

## Prüfgrundlage im Projekt

app/account/AccountPage.tsx, app/[hiker]/page.tsx, app/components/ProfilePresentation.tsx, app/lib/season.ts, app/lib/rankings.ts, app/leaderboard/country/page.tsx, app/leaderboard/hoty/Profile.tsx, app/leaderboard/page.tsx, app/localized/[locale]/leaderboard/page.tsx, app/components/FullSportRanking.tsx, app/achievements/profilePreview.ts, tests/fixtures/record_aggregations.production.sql sowie Saison-, HOTY-, Titel- und Annual-Awards-Migrationen bis 20270109.
