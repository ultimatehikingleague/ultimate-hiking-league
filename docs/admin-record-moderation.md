# Moderation von Eintragsänderungen · Releaseumfang 30.12.2026

Die offene Bearbeitung im Adminbereich lädt den bestehenden Record, den Antrag, die zugehörigen Profildaten und die Originalnachweise. Verknüpfungen stammen aus der Einreichungsreferenz, dem Saisonbeleg oder der bestehenden Teilnahmeverknüpfung. Bei einem direkten Garmin-Import sind Gerätezuordnung und Record der Nachweis. Es erfolgt keine automatische Zuordnung nach Namen, Datum oder Messwerten.

Fehlende Vorschläge bedeuten Beibehalten. Alte Anträge codieren keine explizite Löschabsicht. Eine Löschung optionaler Werte muss in der Moderation bewusst gewählt werden. Kalenderdistanz und tatsächliche Distanz bleiben getrennt. Nur ausgewählte Felder gehen in die Entscheidung ein. Status und Record ändern sich innerhalb einer Transaktion mit Adminprüfung, Zeilensperren und Versionsvergleich. Bei geschützten Importen bleiben Messwerte und Quelle gesperrt. Die ursprüngliche Einreichung bleibt unverändert. Spätere Korrekturen bereits archivierter Wertungen laufen weiterhin über den gesonderten Archivprozess.

Lokaler Migrationsentwurf 20270116_uhl_record_moderation.sql. Die bestehende Garmin-Sperre erlaubt eine Kalenderänderung nur innerhalb der autorisierten Entscheidung. Die Korrektur nutzt den bestehenden Record. Ein ursprünglicher privater Einreichungstyp überstimmt bei einer korrigierten expliziten Eventzuordnung die Serienwertung nicht mehr. Bestehende Regeln, Cutoff und Archivjobs bleiben erhalten. Keine Nachberechnung des Altbestands. Änderungen am Record durchlaufen die vorhandenen Auslöser.

Neue Nachweise sind optional und verwenden den privaten Bucket correction-proofs. Die Moderation öffnet lokale Blob-URLs nach Abruf. Keine öffentlichen Links generieren. Für bestehende Änderungsnachweise gilt der unten beschriebene getrennte Transfer.

Gezielt lokal geprüft mit tests/moderation.mjs und PGlite. Vier interaktive Beispiele mit simuliertem Storage und isoliertem SQL. Privater Upload und Berechtigungen im echten Supabase-Storage sowie ein vollständiger Jahresabschluss wurden nicht produktiv getestet. Keine personenbezogenen Falldaten im Repository.

## Freigegebener Änderungsumfang

Offene und bearbeitete Anträge zeigen den verknüpften Profilnamen, ersatzweise den hinterlegten Namen, das verfügbare Profilbild, Profil-Link, beide IDs und den Zeitpunkt in Berlin. Der geschützte Abruf ist auf Administratoren beschränkt. Die Historie kann Nachweise erneut öffnen.

Nur den isolierten Präfix record-corrections/ nach vollständiger Sicherung, Prüfung auf Fremdverweise und bytegleichem Nachweis im privaten Bucket übertragen. Die alten Antragsreferenzen bleiben unverändert und werden intern auf den privaten Objektschlüssel aufgelöst. Nicht verknüpfte Objekte erhalten keine erfundene Zuordnung. Reguläre Nachweise im gemeinsamen Bestand und seine allgemeinen Zugriffsrechte bleiben unverändert.

## Abschluss nach persönlicher Live-Abnahme

Moderation und SQL-Hotfix sind abgeschlossen. Der Administrator hat Antrag 71 selbst genehmigt und die Veranstaltungszuordnung und Leistungsanzeige für Record 4524 bestätigt. Die Migration 20270117_uhl_moderation_trigger_path.sql ist produktiv ausgeführt und unter sql/moderation-trigger-path-20270117 versioniert. Beim nächsten regulären Release unverändert in main aufnehmen und als bereits angewendet behandeln. Keine erneute Ausführung.
