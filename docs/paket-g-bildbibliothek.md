# Paket G · Eigene geografische Bilder

Lokale Abnahme. Ohne gesonderte Freigabe keine Übernahme nach Produktion.

Unter /admin/bildbibliothek die Datei wählen, Land und Ort ergänzen, Fotograf und Bildnachweis eintragen und die Bildrechte bestätigen. Bei eingeräumten Rechten den internen Nachweis hinterlegen. Die Aufnahme wird beim Hochladen freigegeben. Unter „Bilder und Freigaben“ lassen sich Zuordnung, Vorrang, Nachweis und Status bearbeiten.

Die bisherigen privaten und öffentlichen Storage-Buckets bleiben getrennt. WebP bis 240 KiB, maximal 960 Pixel. Der Hash schützt vor identischen optimierten Neuuploads. Altbilder ohne Hash werden nicht rückwirkend geprüft. Freigaben und Storage verwenden die bisherigen Adminrechte.

Die vorbereitete Migration 20270101_uhl_library.sql erweitert die bestehenden Lizenzwerte und ergänzt Vorrang und Dateihash. Die dynamische Auswahl schützt manuell gesetzte Bilder und bevorzugt danach passende UHL-Ortsmotive. Mehrere gleichwertige Bilder werden stabil anhand der Veranstaltungskennung verteilt. Ohne Vorrang gilt die bisherige Auswahl. Keine Massenänderung bestehender Events oder Lizenzen.

Der lokale SQL-Test tests/calendar-own-images.test.mjs benötigt PGLITE_MODULE. Die Vorschau verwendet flüchtige Beispieldaten und simulierten Storage. Vor Freigabe die produktiven Constraints und Storage-Richtlinien abgleichen.
