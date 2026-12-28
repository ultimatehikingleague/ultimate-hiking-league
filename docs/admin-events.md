# Paket D – Veranstaltungsverwaltung

Paket D · D0 bis D6. Der kompakte Auth-Zähler bleibt oben. Unter „Moderation“ führt „Veranstaltungen verwalten“ zur Übersicht. Im CSV-Import steht „CSV-Vorlage herunterladen“ bereit. Das deutschsprachige Dashboard unter `/admin` öffnet `/admin/events`. Die vorhandene Bildpflege unter `/admin/bildbibliothek` bleibt für Upload, Rechteprüfung und Veröffentlichung zuständig. Nach der Freigabe die Auswahl erneut öffnen. Die Galerie lädt zwölf Treffer je Seite.

## Datenbank

Die Migration `20261231_uhl_admin_events.sql` wurde nach Sicherung und erfolgreichem Probelauf mit Rollback produktiv übernommen. Sie setzt die bestehenden Kalender-, Bild-, Bewertungs- und Ortsfunktionen voraus. Die bisherigen Definitionen von `event_explorer_info` und `uhl_geo.unresolved` wurden gesichert. Beide berücksichtigen künftig zusätzlich die Ortskorrektur einer einzelnen Ausgabe. Es gibt keinen Massenimport und keine Änderung bestehender Veranstaltungszeilen beim Einspielen.

Die drei RPCs `uhl_admin_auth_count`, `uhl_admin_events` und `uhl_admin_save_event` prüfen serverseitig die Adminrolle. Der Zähler liest ausschließlich die Anzahl der Zeilen in `auth.users`. Aktualisierung beim Öffnen, bei Rückkehr zum Tab, manuell und alle 60 Sekunden im sichtbaren Dashboard. Kein Service-Schlüssel im Browser.

Jeder Speichervorgang ist eine Transaktion. Das private Schema `uhl_event_admin` enthält den Änderungsverlauf mit Akteur, Zeitpunkt, Vorlage, Vorher- und Nachherzustand sowie ausgabenspezifische Ortskorrekturen. Bei Versionskonflikt neu laden. Verknüpfte Strecken bleiben bestehen. Gleiche Distanzen behalten ihre IDs. Serien und Veranstalter werden zugeordnet, gemeinsame Namen werden nicht umbenannt. Ohne Serie wird der Veranstalter als Brand geführt. Statusänderungen ändern nicht die bisherigen öffentlichen Anzeige- und Rankingregeln.

## Import und Nachpflege

Die bisherige CSV-Vorlage bleibt gültig. Zusätzliche optionale Spalten sind `organizer`, `series`, `region`, `category`, `latitude` und `longitude`. ISO-Datum verwenden, Strecken mit Semikolon trennen und Dezimalpunkt verwenden. Nur geprüfte Koordinatenpaare eintragen.

Vor jedem echten Import gemäß [Event Explorer](event-explorer.md) den geprüften Stapel lokal mit `scripts/prepare-event-places.py` und aktuellem Ortsbestand abgleichen. Nur geprüfte neue Orte tatsächlich übernommener Veranstaltungen speichern. GeoNames und lokale Indizes bleiben außerhalb des Projekts. Anschließend die private Liste offener Orte prüfen. Der Filter „Nur offene Ortszuordnungen“ zeigt die kommenden ungeklärten Veranstaltungen. Die Vorschau zeigt bei Mehrdeutigkeit keinen geschätzten Punkt.

Vor dem Import Fehler korrigieren und Ähnlichkeitstreffer prüfen. Der Import legt ausschließlich neue Ausgaben an. Jede Zeile wird separat gespeichert. Bei Teilfehlern bereits erfolgreiche Zeilen in der offenen Vorschau belassen und nur Fehler korrigieren. Nach einem Neuladen die Duplikatprüfung erneut durchführen.

## Lokale Prüfung

Für den isolierten PostgreSQL-Test die Umgebungsvariable `PGLITE_MODULE` auf das lokal installierte ESM-Modul von @electric-sql/pglite setzen und `node --test tests/admin-events.test.mjs` ausführen. Die Fixture nutzt ein reduziertes Schema. Die produktive Schemaprüfung umfasste auch die Storage-Richtlinien und die Veröffentlichungsberechtigung. Es wurden keine Testbilder produktiv veröffentlicht. Nach der Migration waren weiterhin 4.672 Ausgaben, 2.940 Bilddatensätze und 17 offene Orte vorhanden.
