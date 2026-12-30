# H6.8 · Legends · lokale Abnahme

Alle zehn Embleme v001 persönlich freigegeben, unverändert archiviert. 30 Ausgaben v002 technisch geprüft. 145 lokale Typen in neun Kategorien mit 435 Web-Overlays. 123 Typen und 369 Ausgaben bleiben bis zur Freigabe produktiv. Die gesamte Kategorie Legends hat Stufe V und Profilvorrang mit Championship und Annual Awards. Keine Sterne, keine neuen Rankings.

## Vergabe

Einmal pro Hiker und Typ mit Saisonwert 0. Erstes belegtes Erfüllungsdatum, auch rückwirkend. Erneute Erfüllung setzt es nicht zurück. Autorisierte Evidenzkorrekturen folgen dem bestehenden Historienverfahren. Nur vollständig verifizierte, gültige Wanderungen. Positive Höhenmeter, tatsächliche Kilometer, UHL-Kalender Berlin. 2656 nur in aggregierten Kilometer- und Höhenmetersummen ohne geografische Zuweisung und nie als Aktivität. Für Länder und Serien gelten die Belegregeln von Exploration.

- A1 jeden Monat mindestens 200 km und 5.000 hm über 36 ununterbrochene Kalendermonate.
- A2 je eine Einzelwanderung ab 100 km und 2.000 hm in jedem der vier Quartale desselben Kalenderjahrs.
- A3 52 aufeinanderfolgende ISO-Wochen Montag bis Sonntag mit je einer Einzelwanderung ab 50 km, auch über Silvester.
- B1 mindestens 150 km und 5.000 hm gemeinsam in einer Wanderung.
- B2 mindestens 100 km, 3.000 hm und 5 km/h in einer Wanderung. Gesamtzeit inklusive Pausen, keine gerundete Geschwindigkeit als Vergleichswert.
- B3 zehn getrennte Wanderungen im selben Kalenderjahr, jede ab 50 km und 3.000 hm.
- C1 in jedem von zehn verschiedenen europäischen UHL-Ländern eine Wanderung ab 100 km.
- C2 in jedem von 15 europäischen UHL-Ländern kumuliert ab 10.000 hm.
- C3 in jeder von 25 unterschiedlichen Serien eine Einzelwanderung ab 100 km.
- D1 fünf aufeinanderfolgende Kalenderjahre mit je mindestens 3.000 km, 100.000 hm und 100 eigenständigen Aktivitäten.

## Nachweise und Freigabegrenze

Isolierte PGlite-Daten und lokale Next-Entwicklungsansicht. Die geprüften Fälle umfassen Grenzwerte, historische Vergabe und Wiederholung ohne Duplikate, Lücken und Nachträge, Zeitvergleich, Quartalsgrenzen, Länder und Serien, Profilpriorisierung, Katalog, Sammlung, Detail und Share Studio. 350 Legends-Texte auf Felder, Zahlen und Einheiten geprüft. Keine vollständige muttersprachliche Prüfung. Keine produktiven Testdaten.

Erst nach ausdrücklicher gemeinsamer Freigabe den Stand von main und Produktion sichern. Den Hotfix 20270117 aus sql/moderation-trigger-path-20270117 nur versionieren, bereits produktiv ausgeführt. Nur Migrationen 20270118 und 20270119 in dieser Reihenfolge neu übernehmen. Beide Kategorien zunächst unveröffentlicht. Anschließend beide zusammen in einer kontrollierten Transaktion aktivieren, backfill_versatility und backfill_legends ausführen und Bestandsschutz sowie Vergaben kontrollieren. Nur WebP-Assets aus beiden neuen Kategorien bereitstellen. Keine lokalen Vorschau- oder Archivdateien veröffentlichen. Ein regulärer Pflichtcheck, ein Produktionsbuild, unveränderter Branch-Schutz. Kein separater Release.
