# ULTIMATE repository instructions

The Milestone Shop and the ULTIMATE OUTDOOR STORE are separate business systems. Keep catalogs, rules, redemption or order flows, payments, and fulfillment separate. Supabase, authentication, and neutral reusable components may be shared. Gelato and payment configuration belong to the Outdoor Store.

Both systems use one production Vercel project. Work from the current production deployment, preserve files and settings outside the approved change, and coordinate a single production promotion at a time. Follow [the shared release process](docs/production-release.md) for any production promotion. If the live deployment changes during a build, compare it and rebuild from the new baseline before promoting. Never assume that a release for one shop can replace the other shop's code or configuration.

A valid production release requires the full integrated application. Generate a test proof with the production build, PostgreSQL regressions and browser smoke checks, then verify the actual uploaded Vercel source manifest against it and the approved scope. Keep the verified source in the primary branch and stop if any mandatory check is unavailable.

## UHL development standard (effective 10 December 2026)

- Reuse the existing Supabase infrastructure and the regular local VS Code project folder. Before development, compare that folder with GitHub `main` and preserve existing local work. Use it for application development, design, and local functional and visual acceptance.
- Prefer the existing Supabase SQL Editor for database queries, corrections, cleanup, functions, schema, import and processing logic, and targeted backups. Before a production data change, secure the affected data appropriately and use a SQL transaction where technically appropriate. Database-only work should not trigger a Vercel release unless it requires an application change.
- Use the established release process for necessary application releases. Bundle related changes, avoid unnecessary preview deployments and build cycles, and stay within the existing resource and plan limits. Do not create paid test environments or activate paid add-ons without explicit approval.
- Keep testing proportional to the change. Reuse verified results unless the current change, a concrete risk, or the established release process calls for another check. Apply safeguards that address a concrete technical risk.
- Before a release, secure the active production state. Obtain explicit approval before pushing or deploying. After a successful release, synchronize the regular local VS Code project folder with GitHub `main`.

## Mandatory Vercel upload safeguards

- Upload through `node scripts/upload-production-candidate.mjs <approved-commit>` only. It creates a fresh Git export and checks the complete Vercel dry-run manifest against that export before transmitting source files. A manifest mismatch, private path, or detected secret blocks the upload.
- Keep local secret files outside the regular project folder. Maintain the versioned `.vercelignore` as a second safeguard.
- Compare the uploaded manifest against the tested source and the approved scope using the production-release verifier before switching the production domain. Keep the regular VS Code folder as the development checkout and synchronize it with GitHub `main` after the release.

## Mandatory calendar geography workflow

- Keep the full GeoNames gazetteer, country archives, local indexes and backup files exclusively on the local workstation outside the repository. Never upload them to GitHub, Supabase, Vercel or another production system.
- For each calendar import follow docs/event-explorer.md. Reconcile the reviewed batch locally with scripts/prepare-event-places.py and a current event_places export. Apply only the reviewed location delta for actual imported events. Preserve all historical mappings and verify uhl_geo.unresolved privately after import.
- Direct SQL writes may reuse known places only. Paket D must support reviewing unresolved locations and explicitly assigning new places through authorized administrative operations.

## Abnahme weiterer Achievement-Pakete

- Social-Media-Overlays vollständig nach dem freigegebenen Standard v002 erstellen. Emblemgröße und Positionierung, zweizeilige Namensdarstellung mit dynamischer Schriftanpassung, Transparenz und Fotofläche, Logo, Slogan, Website, Sicherheitsabstände und Ausgabeformate (Story, Feed und Quadrat) gemäß dem Master beibehalten. Je Achievement ausschließlich Emblem, Farbgebung, Titel und leistungsbezogene Angaben anpassen.
- Alle drei Ausgabeformate automatisiert auf Darstellungsfehler, Textüberlagerungen und abgeschnittene Inhalte prüfen. Bei vollständiger Übereinstimmung mit v002 genügt die bestandene technische Prüfung. Eine notwendige Abweichung vom Standard erfordert eine erneute persönliche Overlay-Abnahme.
- Jedes neu gestaltete Emblem einzeln persönlich abnehmen lassen. Bereits erfolgreich geprüfte allgemeine Achievement-Funktionen bei unverändertem Verhalten als geprüft übernehmen. Die Paketprüfungen auf neue Vergabebedingungen und tatsächlich geänderte Funktionen beschränken.
- Vor der produktiven Veröffentlichung ausdrücklich die Produktionsfreigabe einholen. Die verbindlichen Nachweise des etablierten Release-Verfahrens gelten weiterhin.

## Administrative Kulanzentscheidungen

Individuell administrativ genehmigte Wanderungen sind verbindliche Einzelfallentscheidungen. Bei Datenprüfungen, Migrationen und Modernisierungen begründet eine Abweichung von einer automatisierten Regel allein keinen Datenfehler. Keine rückwirkende Aberkennung, Änderung des Verifizierungsstatus oder eigenmächtige Korrektur genehmigter Leistungsdaten. Unklare Sachverhalte neutral dokumentieren und vor Änderungen gezielt zur administrativen Entscheidung vorlegen.

Kulanz ändert weder das allgemeine UHL-Regelwerk noch die bestehenden Wertungsmechanismen oder ausdrücklichen Achievement-Voraussetzungen. Aus einer Genehmigung folgt keine automatische Zulassung zu allen Wertungen. Keine Ausnahmen auf andere Aktivitäten oder Personen übertragen.
