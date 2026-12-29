# H6.2 · Mountaineering Collection

Die 30 Embleme v001 sind am 29.12.2026 einzeln freigegeben und mit Ebenen, ORA und Prüfsummen in der zentralen Achievement-Library archiviert. Die 90 freigegebenen Overlays nach Standard v002 liegen unter Mountaineering/_Overlays/v002/Abnahme.html. Die Beispielwerte in der Galerie dienen der Gestaltung. In der Anwendung kommen Leistungswerte aus der bestätigten Vergabe.

## Lokaler Stand

Die Migration 20270108_uhl_mountaineering.sql ist vorbereitet. Sie legt 30 unveröffentlichte Definitionen an. Aktivierung und rückwirkende Vergabe wurden ausschließlich in der isolierten Simulation durchgeführt. Bei einer späteren Freigabe müssen die Definitionen in einer gemeinsamen Aktualisierung veröffentlicht werden, die den Abgleich einmal auslöst. Keine produktive Ausführung ohne gesonderte Freigabe.

Alle Familien verwenden den bestehenden Katalog, die Vergabehistorie, die Zuordnung zum eigenen Konto und den Share-Studio-Renderer. Der Leistungsnachweis referenziert die erste qualifizierende Aktivität nach Leistungsdatum und ID. Die Stufen sind unabhängig. Der Ablauf bewertet bei Korrekturen die betroffenen Hiker und Jahre neu und protokolliert ungültig gewordene Vergaben. Es entstehen keine Siegersterne.

- Es zählen positive, endliche Aufstiege auf gültigen Wanderungen mit positiver Strecke bis zum heutigen Berliner Datum. Erforderlich sind verified=true und die Verifizierungsstatus verified, verified_elapsed oder verified_admin_submission.
- Gesamt-, Einzel- und Saisonaufstieg berücksichtigen Wanderungen ab 10 km oder ab 600 positiven Höhenmetern. Beim Einzelaufstieg zählt der Aufstieg innerhalb einer einzigen Aktivität. Everesting ist keine externe Zertifizierung.
- Der Saisonaufstieg verwendet das Leistungsjahr, den bestehenden Annahmeschluss ab Saison 2026 und den aktuellen Saisonfortschritt. Ein Erfolg ist je Jahr einmal möglich. Frühere Leistungsjahre bleiben auswählbar.
- Aufstiegsintensität verwendet nur einzelne Aktivitäten ab 10 km. Die Schwellenprüfung vergleicht den positiven Aufstieg ohne Rundung mit der Strecke multipliziert mit dem Grenzwert. Fortschritt basiert auf der besten gültigen Einzelaktivität.
- Die Detailansicht zeigt die lokalisierte Kategorie und Familie. Die Sprachprüfung umfasst 35 Katalogfassungen, keine vollständige muttersprachliche Abnahme.

Gezielte Prüfungen in tests/mountaineering.test.mjs. Visuelle Prüfung im lokalen Browser auf Desktop und bei Smartphone-Abmessungen. Für die v002-Overlays ist die automatisierte technische Kontrolle maßgeblich. Eine notwendige Standardabweichung erfordert eine persönliche Overlay-Abnahme. Die persönliche Abnahme und ausdrückliche Produktionsfreigabe für H6.2 liegen vor. [Abnahmeregeln für Achievement-Pakete](paket-h-achievements.md#abnahme-weiterer-achievement-pakete)
