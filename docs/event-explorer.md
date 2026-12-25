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

## Verbindlicher Ortsabgleich bei Kalenderimporten

Das vollständige [GeoNames-Verzeichnis](https://download.geonames.org/export/dump/) (CC BY 4.0) bleibt ausschließlich lokal außerhalb der Arbeitskopie. Die Länderarchive wie DE.zip enthalten DE.txt. Die alte Verzeichnisinstallation darf nicht erneut ausgeführt werden. Die Migration 20261227_uhl_hybrid_places.sql entfernt die private Verzeichnistabelle. Der bestehende Trigger verwendet ausschließlich event_places. Ein eindeutiger normalisierter Ortsname im selben Land kann als weitere Schreibweise übernommen werden.

1. Unmittelbar vor jedem Import die vier Spalten country_code, city, latitude, longitude aus public.event_places als UTF-8-CSV vollständig lokal exportieren. Die freigegebenen Kandidaten als anfrage.json mit candidates oder als UTF-8-CSV mit title, event_date, city und country_code (alternativ country als ISO-Zweibuchstabencode) verwenden.
2. Im Projekt die lokale Vorbereitung starten. Alle Pfade verweisen auf lokale Daten außerhalb des Projekts.

```sh
python3 scripts/prepare-event-places.py "$BATCH/anfrage.json" "$BATCH/places.csv" "$GEONAMES" "$BATCH/geo"
```

3. Vor der Übernahme review.json und places.sql mitprüfen. Bei mehrdeutigen Treffern, fehlenden Archiven oder nicht auflösbaren Bezeichnungen keine Koordinaten schätzen. Abweichende Eingaben prüfen. Das Skript nutzt eindeutige Ortsnamen und ASCII-Schreibweisen des jeweiligen Landes. Der vollständige Bestand wird nie als SQL ausgegeben.
4. Nach erfolgreichem regulärem Kalenderimport im Rahmen derselben Freigabe den geprüften geografischen Nachtrag geo/places.sql transaktional im Supabase SQL Editor ausführen. Er berücksichtigt nur noch kommende Veranstaltungen mit übereinstimmendem Titel, Datum, Land und Ort und überschreibt keine Bestandsdaten. Der initiale historische Seed ist kein laufender Import.
5. Als autorisierte Administration die Liste mit `select * from uhl_geo.unresolved order by event_date, id` prüfen. Offene Fälle bleiben in der Liste der Veranstaltungen, bis ein passender Ort ergänzt ist. Ortsänderungen und Terminablauf löschen keine historischen Koordinaten. Die Zuordnung von Karte und Silhouette erfolgt über denselben RPC. Neue Daten werden nach Ablauf des Explorer-Caches sichtbar.

Bei direkten SQL-Eingaben und bei Änderungen bleibt ein völlig neuer Ort offen. Die administrative Klärung und Übernahme neuer Orte gehören zu Paket D. Die Prüfliste und Hilfsfunktionen dürfen nicht für Gast- oder Hiker-Rollen freigegeben werden.
