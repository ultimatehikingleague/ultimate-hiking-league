# UHL Event Explorer

Die Übersicht unter `/events` behält die Monatsnavigation und das bisherige Nachladen der Karten bei. Ein einzelnes Datum filtert den Veranstaltungstag. Im Zeitraum gelten beide Grenzen einschließlich. Eine angebotene Strecke muss beide Kilometergrenzen erfüllen. Favoriten umfassen direkt gespeicherte Events und alle kommenden Termine gespeicherter Veranstalter. Der persönliche Kalender bleibt unabhängig.

## Daten und Inbetriebnahme

Die Migration `supabase/migrations/20261225_uhl_event_explorer.sql` setzt die Veranstaltertabellen aus Paket B voraus. Vor der Freigabe den aktuellen Datenbankstand und die Zugriffsrechte prüfen. Nach der Migration die Ausgabe von `node scripts/event-places-seed.mjs` im Supabase SQL Editor ausführen. Bestehende Ortsdaten bleiben erhalten. Anschließend mit zwei Testkonten beide Favoritentypen speichern, neu laden und entfernen. Die Konten dürfen keine Favoriten des jeweils anderen sehen.

Die öffentliche Abfrage liefert Ort und kanonischen Veranstalter pro Veranstaltung. Ohne erreichbare Abfrage dient die lokale Ortsdatei der Vorschau. Sobald die Datenbank für eine Veranstaltung antwortet, hat diese Antwort auch bei fehlenden Koordinaten Vorrang. Ortsdaten lassen sich über Länderkennung und exakten Ortsnamen in `event_places` mit Quellenangabe ergänzen. Gleichnamige, nicht unterscheidbare Orte frei lassen. Bei einer Veranstaltung ohne eindeutige Veranstalterverknüpfung bleibt der Veranstaltungsfavorit verfügbar.

## Kartengrundlage

- [Natural Earth 1:50m Admin 0 Countries](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) · Public Domain. Außenkonturen mit vereinfachten Punkten, Projektion wie in ExplorerMap, Ausgabe in `app/events/europe.json`.
- [GeoNames cities500](https://download.geonames.org/export/dump/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Auszug vom 25.12.2026 in `app/events/centres.json`. Exakte Kombination aus Land und Ortsname einschließlich alternativer Namen mit genau einer GeoNames-ID im Datensatz. Kleinere Orte können im Datensatz fehlen. Die Koordinaten bezeichnen Ortsmittelpunkte und sind keine Startpunkte.
- Keine externen Kartenaufrufe im Betrieb. Nicht zugeordnete Veranstaltungen bleiben in der Liste und erhalten weder Marker noch Stern.

## Orientierung und Vorschau

Die Beschriftung der Karte nutzt zusätzlich 256 größere Städte aus demselben GeoNames-Auszug (CC BY 4.0, siehe oben). Die Daten in `app/events/city-labels.json` enthalten Name und Ortsmittelpunkt, sortiert nach Einwohnerzahl. Ab zweifacher Vergrößerung erscheinen Städtenamen, ab vierfacher Vergrößerung auch gefilterte Veranstaltungsorte. Die Beschriftung lässt bei Platzmangel Namen aus. Die Länderbeschriftungen und die ungefähre Begrenzung am Ural dienen nur der Orientierung.

Die Vorschau lädt Fotos in Gruppen von zwölf aus der Kalenderbibliothek. Die Veranstaltersuche zeigt maximal sechs Profile mit kommenden Veranstaltungen. Im Entwicklungsmodus vor Einspielen der Migration kommen Namen und Slugs aus den öffentlichen Bewertungsdaten. Speichern von Veranstalterfavoriten setzt die kanonische Datenbank-ID voraus.

## Datum und Rückkehr

Der Kalendertag der Liga richtet sich nach Europe/Berlin. Die Auswahl beginnt heute. Im Zeitraum bildet der Start die Untergrenze des Endes. Verschiebt sich diese Grenze über ein gesetztes Ende hinaus, wird das Ende auf die neue Grenze angehoben. Dies gilt auch beim Wiederherstellen eines alten Tab-Zustands.

Die Ansicht bleibt im Browser-Tab über sessionStorage erhalten. Gespeichert werden die Auswahl, die Kartensicht, die geöffnete Vorschau, die geladenen Abschnitte und die Scrollposition relativ zur Veranstaltung. Bei gesperrtem Browserspeicher bleibt der Zustand während der clientseitigen Navigation im Arbeitsspeicher. Ein vollständiger Reload braucht verfügbaren Sitzungsspeicher. Persönliche Kalendereinträge, Kontodaten und Favoritenlisten liegen nicht im Ansichtsspeicher. Öffentliche Kartendetails werden für bis zu zwei Minuten im Arbeitsspeicher wiederverwendet.
