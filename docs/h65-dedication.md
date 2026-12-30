# H6.5 · Dedication Collection

30.12.2026 · Lokal zur funktionalen Abnahme. Keine Veröffentlichung. 14 einzeln freigegebene Embleme v001 und 42 v002-Ausgaben in der zentralen Library. Für die Anwendung ausschließlich WebP (je 512 und 1440 Pixel sowie drei Formatvorlagen). Alle 35 Katalogsprachen sind technisch geprüft. Eine muttersprachliche Einzelprüfung ist nicht erfolgt.

## Vergabe

- A zählt eigenständige vollständig verifizierte Wanderungen einmalig ab 50, 100, 250, 500, 1.000 und 2.500 Aktivitäten.
- B zählt unterschiedliche eindeutig zugeordnete Veranstaltungsausgaben ab 25, 50, 100, 250 und 500. Mehrere Distanzen derselben Ausgabe ändern die Zahl nicht.
- C1 zählt pro Kalenderjahr zwölf getrennte Monate mit jeweils mindestens 50 km. C2 und C3 verlangen fünf bzw. zehn unmittelbar aufeinanderfolgende Kalenderjahre mit je mindestens 500 km. Der erste qualifizierende Tag ist das Erwerbsdatum. Nur C1 wird pro Kalenderjahr wiederholt. In der Detailansicht und im Studio bezeichnet die Leistungsangabe die erfüllte Bedingung.
- Die Zählung nutzt die Nachweisidentität der Personal Bests, die bestehende Ligagrenze von 10 km oder 600 hm und belegte Aktivitätsdaten. Historische Sammeldistanzen von 2656 zählen für C, aber nicht als einzelne Aktivitäten oder Marschteilnahmen. Keine Ersatzwerte für Lücken. Eine verifizierte Änderung kann die Vergabe korrigieren. Erreichte niedrigere Stufen bleiben neben höheren bestehen.
- Keine zusätzlichen Sterne, Ranglisten, exklusiven Profilprioritäten oder Profilbereiche.

## Lokale Prüfung und spätere Freigabe

Die [vorbereitete Migration](../supabase/migrations/20270113_uhl_dedication.sql) lässt die Katalogeinträge deaktiviert. Erst bei gesonderter Freigabe die 14 Codes nach Sicherung kontrolliert aktivieren und im selben Release uhl_awards.backfill_dedication() ausführen. Die Aktivierung in der isolierten Testdatenbank ist kein produktiver Backfill.

[Gezielte Tests](../tests/dedication.mjs) mit PGlite bestanden. Geprüft wurden Grenzwerte, fehlende Monate und Jahre, wiederholte Jahre, Korrekturen, Verifizierung, Editionsidentität, Nachweise, Sonderfall 2656, Fortschritt, rückwirkende Vergaben und idempotente Wiederholung. Lokale Browserprüfung mit synthetischen Konten, Katalog, öffentlichem Profil, Sammlung, Detailansicht, Jahreswahl und Studio. Keine echte Social-Media-Veröffentlichung.
