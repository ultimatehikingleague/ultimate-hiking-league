# Paket H – Achievements & Titles

H1 ist seit 28.12.2026 produktiv. Die Champion Collection ist ein eigenständiger lokaler Releasekandidat. Gemeinsame Veröffentlichung der vier Titel und zwölf Overlays erst nach persönlicher Gesamtabnahme. Die übrigen Achievements folgen separat.

## Abnahme weiterer Achievement-Pakete

- Social-Media-Overlays vollständig nach dem freigegebenen Standard v002 erstellen. Emblemgröße und Positionierung, zweizeilige Namensdarstellung mit dynamischer Schriftanpassung, Transparenz und Fotofläche, Logo, Slogan, Website, Sicherheitsabstände und Ausgabeformate (Story, Feed und Quadrat) gemäß dem Master beibehalten. Je Achievement ausschließlich Emblem, Farbgebung, Titel und leistungsbezogene Angaben anpassen.
- Alle drei Ausgabeformate automatisiert auf Darstellungsfehler, Textüberlagerungen und abgeschnittene Inhalte prüfen. Bei vollständiger Übereinstimmung mit v002 genügt die bestandene technische Prüfung. Eine notwendige Abweichung vom Standard erfordert eine erneute persönliche Overlay-Abnahme.
- Jedes neu gestaltete Emblem einzeln persönlich abnehmen lassen. Bereits erfolgreich geprüfte allgemeine Achievement-Funktionen bei unverändertem Verhalten als geprüft übernehmen. Die Paketprüfungen auf neue Vergabebedingungen und tatsächlich geänderte Funktionen beschränken.
- Vor der produktiven Veröffentlichung ausdrücklich die Produktionsfreigabe einholen. Die verbindlichen Nachweise des etablierten Release-Verfahrens gelten weiterhin.

## Zeitkritische Saison 2026

Die separat freigegebene Migration 20270102_uhl_year_titles.sql wurde vor dem Annahmeschluss am 31.12.2026 um 23 Uhr Europe/Berlin eingespielt. Der Dateiname legt keinen Ausführungszeitpunkt fest. Bei versäumter Grenze, bereits archivierter Saison oder vorhandenen Leistungen ab 2027 bricht die Vorprüfung ab. Dann zuerst den historischen Stand anhand belegter Daten prüfen. Keine Ableitung aus dem aktuellen Profil.

Die zum Stichtag gültige Division wird bei Änderungen separat gesichert. Rechtzeitig eingegangene Ergebnisse können im Prüfzeitraum noch einfließen. Die Divisionen werten 2026 die bis dahin anrechenbaren Gesamtkilometer, ab 2027 die Saisonkilometer. Skyscraper zählt den Saisonaufstieg ab 1.500 m. Der bestehende Abschlusslauf archiviert nach Ablauf der Prüfphase ab 08.01.2027, 00 Uhr Berliner Zeit. Die Sicht uhl_hoty.year_titles liest die archivierten Erstplätze samt Leistung, Jahr und Erfassungszeit. Autorisierte Archivkorrekturen wirken dadurch auch auf Titel. Kein zweites Titelregister.

Nur exakt gleiche positive Spitzenleistungen teilen Rang 1. Danach folgt bei zwei Siegern Rang 3. Weitere Gleichstände behalten die ID-Reihenfolge. All Time und HOTY behalten ihre Regeln. 20270103_uhl_weekly_leaders.sql zieht die Wochenreferenz nach. Die Frontendänderungen zur Platzierung beim Release abstimmen.

## Katalog, persönliche Bibliothek und Profil

20270104_uhl_achievements.sql baut auf H1 auf. Keine veröffentlichten Regeln oder Grafiken enthalten. Private Definitionen mit neun Kategorien, Schwierigkeit 1–5, optionaler Serie und Stufe. Titel lesen das Archiv, Jahresregeln abgeschlossene Jahreswerte, dauerhafte Regeln verifizierte Leistungen bis zum Berliner Tagesdatum. Mehrere Mindestwerte müssen gemeinsam erfüllt sein. Fortschritt ist der Mittelwert der je Kriterium auf 100 Prozent begrenzten Anteile.

Freigabe erfordert einen Nachweis, 35 vollständige Textsätze und Pfade für Emblem und Overlay. Vor Veröffentlichung Dateien, Rechte, Transparenz, Übersetzungen, Kriterien und persönliche Einzelabnahme prüfen. Entwurfsdateien außerhalb öffentlich erreichbarer Verzeichnisse halten. Technisch freigeschaltete Regeln lösen die rückwirkende Berechnung aus. Leistungsänderungen, Länderkorrekturen und Archivänderungen aktualisieren betroffene Wertungen. Aktive Vergaben sind eindeutig, Rücknahmen bleiben protokolliert. Neue Erfolge werden in der Bibliothek angezeigt. Keine externe Benachrichtigung.

Die Statistik zählt verschiedene Titel- bzw. Auszeichnungsträger innerhalb aktiver, beanspruchter Profile mit gültigem, nicht gesperrtem Auth-Konto. Mehrere gewonnene Jahre zählen für dieselbe Auszeichnung einmal. Die lesende Stichprobe umfasste 66 Hiker. Unverbindliche Vergleichswerte ohne Vergabe oder Festlegung von Schwellen:

| Vergleich | Hiker | Anteil |
| --- | ---: | ---: |
| 1.000 km insgesamt | 13 | 19,70 % |
| 10.000 m Aufstieg insgesamt | 24 | 36,36 % |
| 100 km in einer Leistung | 18 | 27,27 % |
| 10 verschiedene Veranstaltungs-IDs | 11 | 16,67 % |

## Share Studio

Nur die eigene Bibliothek bietet Teilen an. Die Datenbank prüft das angemeldete Konto und den aktuellen Erwerb beim Öffnen sowie zur PNG-Erstellung. Ein lokal exportiertes Bild ist kein manipulationssicherer Nachweis. Persönliche Dateien bleiben im Browser. Profilbilder benötigen lesbaren CORS-Zugriff. Das Studio kombiniert Foto, individuelle transparente Grafik, Emblem und UHL-Texte. PNG in 1080 × 1920, 1350 oder 1080 px Höhe. Native Dateifreigabe bei Unterstützung, sonst Download. Transparente Grafiken einzeln abnehmen und bei höheren Stufen entsprechend hochwertiger gestalten.

Lokale Abnahme am 29.12.2026 innerhalb der regulären Anwendung. Testkonten, Hilfsserver und spätere Jahresgrafiken bleiben außerhalb des Releases. Für Folgejahre sind eigene freigegebene Jahresdateien erforderlich.

## Profilintegration und Schutz der Teilnehmerzahlen

Unter der Leistungsstatistik stehen zunächst höchstens vier erworbene Embleme. Titel haben Vorrang. Aufklappen zeigt im öffentlichen Profil nur die erworbene Sammlung, im eigenen die vollständige Bibliothek mit Fortschritt. Die private Tabelle favorites ist für eine spätere persönliche Reihenfolge innerhalb der Titel und der übrigen Auszeichnungen vorbereitet. Eine Bedienoberfläche ist noch nicht freigeschaltet.

Die Stichprobe oben bleibt intern. Die öffentliche RPC liefert weder Teilnehmer- noch Trägerzahlen oder Erwerbsquoten. Relative Seltenheit im Katalog ergibt sich aus der Reihenfolge nach absteigender Zahl unterschiedlicher aktiver Träger unter den bereits erworbenen, veröffentlichten Auszeichnungen. Gleiche Häufigkeiten ergeben gleiche Stufen. Stufe 5 bezeichnet die seltensten, Stufe 1 die häufigsten. Ohne Träger entfällt die Stufe. Prozentwerte an den Fortschrittsbalken beziehen sich allein auf die eigene Leistung.

20270105_uhl_champion_collection.sql ergänzt lokal vier Titel in 35 Sprachen. Keine Titel aus Testdaten übernehmen. Schwierigkeit bleibt bis zur Festlegung ausgeblendet. Alle 16 Master freigegeben und in der zentralen Achievement-Library gesichert. Archivschluss mit Januarwechsel, geteiltem Silver-Sieg und wiederholtem Abschluss am 08.01.2027 lokal simuliert. Zwölf PNG-Formate geprüft. Desktop-Chrome hat die native Freigabe aufgerufen. Download ohne native Unterstützung geprüft. Physische Geräte, installierte Web-App und Übernahme in Instagram oder Facebook noch offen.

## Produktionsnachweis H1 vom 28.12.2026

Ausschließlich supabase/migrations/20270102_uhl_year_titles.sql, SHA-256 863ee4fdc087e276ba8f82d21d60f43699b1209ea2e908c8abc1d4309faadccc. Lokale isolierte Tests mit der bestehenden HOTY- und Saisonabschlussbasis bestanden. Keine Abhängigkeit von 20270103, 20270104, Frontend oder Grafikdateien.

Gezielte Sicherung außerhalb des Repositories im lokalen Arbeitsbereich Ultimate unter output/H1-20261228. Übernahme als einzelne SQL-Transaktion über die Supabase CLI mit explizitem Produktionsziel. Nicht erneut anwenden. Keine weiteren Migrationen, kein Push oder Frontend-Release.

Nachkontrolle um 21:14 Uhr MEZ. Alle sechs Funktionskörper entsprechen der Datei. Von den gesicherten Funktionen wurde ausschließlich uhl_hoty.close_due() ersetzt. Alle bisherigen Trigger blieben erhalten, vier neue sind aktiv. Leistungsdaten, Divisionsstände, Saisonstatistiken und bisherige Archive stimmen mit der Sicherung überein. Gäste können die Titelsicht nicht lesen, angemeldete Hiker den Abschluss nicht auslösen.

Der unveränderte Job uhl-annual-close ist aktiv, hat Ausführungsrecht und läuft am 07.01.2027 um 23 Uhr GMT (08.01.2027, 00 Uhr MEZ). Die Titel entstehen aus den archivierten Erstplätzen einschließlich exakt gleicher Spitzenleistungen. Kein vorgezogener Abschluss. Der tatsächliche Lauf und die vergebenen Titel können erst danach bestätigt werden. Die bisherige Live-Anzeige kann bis zu einer späteren separaten Freigabe von der gemeinsamen Spitzenplatzierung im Archiv abweichen.

## Persönliche gestalterische Gesamtabnahme am 29.12.2026

Siegersterne, Embleme, Ranglisten und Profile sind persönlich freigegeben. Keine weiteren gestalterischen Änderungen. Offen bleibt die Smartphone-Funktionsprüfung des Share Studios auf iOS und Android im Browser und in der lokal installierten Web-App. Fotoauswahl, Ausschnitt, Format, PNG, Übergabe an Instagram und Facebook sowie alternativen Download prüfen. Keine Veröffentlichung von Testbeiträgen.

Beim ersten WLAN-Test wählte die Anwendung bei abweichendem Host das produktive Supabase-Projekt für einzelne Browserabfragen. Der private Testzugang begrenzt Verbindungen nun auf die lokale HTTPS-Origin und leitet die Abfragen an die Simulation. Keine produktive Datenänderung festgestellt. Den Testzugang und die Zertifikate nicht in den Release übernehmen.

Erst nach erfolgreicher Smartphone-Abnahme H5 gebündelt vorbereiten. Produktionsfreigabe gesondert erforderlich.

## H5 – Produktionsfreigabe 29.12.2026

Persönliche Gesamtabnahme einschließlich Smartphone-Prüfung abgeschlossen. Die Bildquellen stehen unmittelbar über der Vorschau. Profilbild, Fotoauswahl, erneuter Wechsel, Ausschnitt und PNG lokal geprüft. Die temporäre WLAN-Freigabe wurde beendet.

Der Release enthält vier Titel mit je drei Formaten und 35 Sprachfassungen. H1 ist bereits produktiv und wird nicht erneut ausgeführt. Die ergänzende wöchentliche Platzierung bildet die gemeinsame Tabellenführung ab. Die Titelanzeige liest das H1-Archiv. Am 08.01.2027 die tatsächliche automatische Vergabe einschließlich geteilter Siege, Archivwert und Sichtbarkeit kontrollieren. Weitere Achievements bleiben zurückgestellt.

## H6.3 · Annual Awards

[24 Jahresauszeichnungen und Vergaberegeln](h63-annual-awards.md). Vergaberegeln aller sechs Familien am 29.12.2026 abschließend freigegeben. 23 Awards ab Saison 2026, HOTY ab 2027. Alle 24 Embleme v001 am 29.12.2026 persönlich endgültig freigegeben. Alle 72 Overlays v002 technisch geprüft. Lokale Integration mit isolierten Daten. Keine Produktionsfreigabe.

## H6.4 · Lokale Abnahme

[Performance Collection](h64-performance.md) abgenommen. [Bis zu 14 Personal Bests und sechs europäische Rekordranglisten](h64-profile-personal-bests.md) lokal zur abschließenden [Funktionsabnahme](h64-lokale-abnahme.md). Keine Produktionsfreigabe.
