# H6.1 · Endurance Collection

Am 29.12.2026 hat der Projektinhaber A1–A9, B1–B8 und C1–C6 jeweils in Version v001 gestalterisch freigegeben. Originale, Ebenen, ORA-Master und Prüfsummen liegen in der UHL-Achievement-Library unter Freigaben/2026-12-29-Endurance-v001. Änderungen erfordern eine neue Version. Der zentrale Katalog ist Katalog.md.

Die 69 freigegebenen Overlays unter Endurance/_Overlays/v001/Abnahme.html verwenden die Silver-Vorlagen für Story v002, Feed und Quadrat v001. Mustername, Jahr und Schwellenwerte dienen der Ansicht. Die persönliche gestalterische, funktionale und produktive Freigabe für H6.1 liegt vor.

## Integration

Die vorbereitete Migration 20270107_uhl_endurance.sql lässt die Definitionen unveröffentlicht. Die produktive Freischaltung erfolgt separat per Sammelaktualisierung mit einmaliger rückwirkender Vergabe. Im Betrieb lösen relevante Leistungsänderungen eine Neuberechnung für die betroffenen Hiker und Zeiträume aus. Vollständig verifizierte positive Distanzen einschließlich privater Wanderungen zählen mit verified=true und dem Status verified, verified_admin_submission oder verified_elapsed. Maßgeblich ist das Leistungsdatum. Jede erreichte Stufe bleibt eigenständig erhalten. Entfällt durch Korrektur die Grundlage, wird die Vergabe neu bewertet.

Lifetime und Single berücksichtigen auch Nachmeldungen. Annual wird pro Leistungsjahr unmittelbar vergeben. Ab der Saison 2026 gilt der bestehende Annahmeschluss am 31.12. um 23 Uhr in Europe/Berlin. Frühere Jahre werden rückwirkend ohne diese Frist ausgewertet. Champion-Titel und Siegersterne bleiben getrennt.

Lokal geprüft wurden die Vergabelogik mit PGlite, 35 Katalogsprachen, Gastansicht, Profile, persönliche Sammlung, Desktop- und Mobilansicht sowie PNG-Export in drei Größen mit simulierten Leistungen. Keine muttersprachliche Einzelprüfung oder native App-Übergabe. Nur optimierte WebP-Grafiken sind für die Anwendung vorgesehen. Produktionsnachweis und Vergabezahlen werden nur intern geführt.

## Verbindlicher Overlay-Standard v002 und gemeinsame Darstellung · 29.12.2026

Für die 27 bestehenden und alle zukünftigen Achievements gilt der persönlich freigegebene gemeinsame Renderer in app/achievements/render.ts. Die 81 Web-Rahmen enthalten die unveränderten Verläufe, Verzierungen, Markenbestandteile und den versetzten Titel. Story, Feed und Quadrat verwenden bei 1080 Pixeln Breite Embleme mit 432, 389 und 324 Pixeln Kantenlänge. Der unveränderte Anzeigename wird an Wortgrenzen auf zwei Zeilen verteilt, einteilige Namen bleiben einzeilig. Saison und Leistungswert stammen weiterhin aus dem bestätigten eigenen Erfolg. Freigegebene ältere Master bleiben in der zentralen Achievement-Library archiviert.

Katalog und persönliche Sammlung verwenden die zentrale Familienstruktur. Die Reihenfolge folgt der Leistungsstufe innerhalb der Familie. Persönlicher Fortschritt zählt unterschiedliche erreichte Auszeichnungen, wiederholte Saisons bleiben einzeln verfügbar. Schwierigkeitswerte bleiben intern. Die gemeinsame Detailansicht lädt hochauflösende WebP-Dateien erst beim Öffnen. Keine Änderung der Datenbank oder der Vergaberegeln.
