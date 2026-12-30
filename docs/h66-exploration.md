# H6.6 · Exploration · 30.12.2026

13 persönliche Emblemfreigaben v001, geschützte Master und Ebenen mit SHA-256 in der Achievement-Library unter Exploration. 39 automatisiert geprüfte Ausgaben v002, 35 Sprachfassungen. Funktionale Abnahme lokal ausstehend. Kein Produktionsrelease.

- Country Exploration zählt 5, 10, 15, 20, 30 oder 40 verschiedene Länder aus 47 Kennungen. Russland und Türkei jeweils vollständig.
- Event Exploration zählt 25, 50, 100, 250 oder 500 Serien unabhängig von Ausgaben und Distanzen. Historische Zuordnung nur bei eindeutiger Verbindung zu vorhandenen Serien. Lesender Abgleich mit 879 von 2.439 zuordenbaren Teilnahmen. 1.560 bleiben zurückgestellt.
- International Endurance verlangt je mindestens 100 tatsächliche Kilometer in 10 oder 25 Ländern.
- Einmalig je Stufe, rückwirkend für vollständig verifizierte Leistungen. 2656 überall ausgeschlossen. Keine Änderung der Ligawertungen und Dedication-Zählung.
- Nur ein belegtes Hauptwanderland, bei virtuellen Veranstaltungen nur das tatsächliche Wanderland. Keine Nationalität, GPS-Aufteilung oder Ergänzung unbekannter Altwerte. Fehlende oder widersprüchliche Länder schließen ausschließlich geografische Wertungen aus. Durchsuchbare Pflichtauswahl bei neuen privaten Einreichungen.

Lokale Prüfung mit tests/exploration.mjs und isolierten Beispieldaten einschließlich Länderabgleich, Serien, Distanzschwellen und Wiederholung. Vorschau unter http://127.0.0.1:3862/simulation/6 mit allen Stufen, /simulation/2 mit Teilfortschritt und /simulation/0 für den öffentlichen Katalog. Testzugänge ausschließlich im lokalen Proxy.

Die Migration 20270114_uhl_exploration.sql ist lokal vorbereitet. Erst nach Produktionsfreigabe die 13 Definitionen freischalten und die rückwirkende Vergabe kontrolliert ausführen. Keine Simulationsdaten übernehmen.
