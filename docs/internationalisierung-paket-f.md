# Paket F · Europäische Internationalisierung

Paket A bis E sind abgeschlossen. F0 und der Sprachumfang sind freigegeben. Paket F ist das letzte geplante Modernisierungspaket. Ziel sind 34 Sprachen mit 35 gleichwertigen auswählbaren Fassungen. Bokmål und Nynorsk zählen als zwei Schriftstandards des Norwegischen.

| Phase | Umfang | Stand |
| --- | --- | --- |
| F1 | DE, EN, FR, NL, IT, ES, PL, CS. Gemeinsame öffentliche Seiten mit bisherigen URLs und SEO-Verweisen, Sprachregister mit Varianten, bedarfsgeladene Kataloge, Übersetzungslücken und automatisierte Prüfungen | Lokal freigegeben, noch nicht veröffentlicht |
| F2 | DA, NB, HU, SV, IS, PT | Technisch freigegeben, sprachliche Prüfung offen |
| F3 | EL, FI, SL, SK, ET, LT, LV, SR, RO, BG, HR | Technisch freigegeben, sprachliche Prüfung offen |
| F4 | CA, LB, GA, MT, TR, RM, CNR, NN, UK, RU | Technisch freigegeben, sprachliche Prüfung offen |
| F5 | Vollständige Abnahme aller öffentlichen und persönlichen Hiker- und Kundenfunktionen, Systemmeldungen, Benachrichtigungen, E-Mails einschließlich Supabase Auth, Regeln und Teilnahmebedingungen. Lokale Zahlen-, Dezimal- und Datumsformate, SEO-Metadaten, Sitemap, Canonical und hreflang, durchsuchbare Auswahl in Eigenbezeichnungen, Browsererkennung, dauerhafte manuelle Wahl, englischer Rückfall, Funktions- und Layoutprüfungen | Lokale Vorschau, Fachprüfung und Auth-Abnahme offen |

Jede Fassung erhält eine sprachliche und fachliche Prüfung mit einheitlicher Sportterminologie. Schlüssel, Platzhalter, Pluralformen und Formatierungen automatisiert vergleichen. Offene sprachliche und rechtliche Prüfungen dokumentieren. Keine ungeprüfte Übernahme fehlerhafter maschineller Texte. Eigennamen, Veranstaltungen, Marken und „Show us who you are.“ bleiben unverändert. Die Administration bleibt deutsch.

Die vorhandene Infrastruktur weiterverwenden. Keine kostenpflichtigen Dienste oder Übersetzungs-APIs, keine Änderungen an Regeln, Berechnungen oder Bewertungen. Datenbankänderungen nur bei nachgewiesenem Bedarf. Keine duplizierten Sprachseiten. Ladezeiten, Buildzeiten und Vercel-Ressourcen vor einem angestrebten gemeinsamen Release prüfen. Eine Veröffentlichung bedarf eigener Freigabe.

## F1 · Technischer Stand

Abgleich vor Arbeitsbeginn mit GitHub main bei `20e667f`. Die vorhandenen Änderungen an den drei Dokumenten zu Admin-Events, Event Explorer und HOTY bleiben separat erhalten.

- `i18n/language-register.ts` führt Kürzel, Eigenbezeichnung, BCP-47-Tag und Ausbauphase. Der Registereintrag allein veröffentlicht keine Seite. `i18n/locales.ts` und die vorhandenen Freigabeschalter begrenzen die verfügbaren Fassungen. Pilotdateien sind keine freigegebenen Vollkataloge.
- `next.config.ts` leitet intern zum App-Router-Baum `app/localized/[locale]`. Aus 256 Seitendateien wurden 32, aus acht Sprachlayouts eines. Die bisherige numerische Profilroute bleibt unabhängig. Der direkte interne Pfad sowie inaktive Präfixe liefern 404. `i18n/route.ts` validiert die Sprache unabhängig in Layout, Seite und Metadaten. Die bestehenden Canonical-URLs, Sprachalternativen, das englische x-default und die alte Ranking-Weiterleitung bleiben bestehen.
- `i18n/request.ts` priorisiert eine explizite URL, danach die persönliche Wahl, den Anmeldekontext, gewichtete Browserpräferenzen und Englisch. Die manuelle Wahl gilt über das bestehende Cookie ein Jahr. Bei automatischer Wahl werden die Präferenz-Cookies entfernt. Der Adminrahmen lädt Deutsch.
- `i18n/catalogs.ts` lädt jeweils den angeforderten Vollkatalog über einen eigenen dynamischen Import. `i18n/client-messages.ts` begrenzt die gemeinsam an Browser übergebenen Texte. Formulargruppen folgen über `clientScope`. Beim Ausbau im Register, in der typisierten Katalogzuordnung und in der Freigabeliste arbeiten. Die Schnittstelle zwischen Ausbaustufe und vollständigen Katalogen vor F2 auf die dann geprüften Fassungen erweitern. Keine neue Gruppe von Seitendateien anlegen.
- Vorbereitete redaktionelle Zuordnung für Serbisch in Kyrillisch, Montenegrinisch in Lateinschrift, Portugiesisch aus Portugal und Rätoromanisch aus der Schweiz. `no` führt zu Bokmål, `nn` und das historische `no-NO-NY` zu Nynorsk. `cnr` hat ein eigenes Kürzel, auch wenn Intl es als `sr-ME` normalisiert. Schriftwahl und regionale Terminologie vor F3/F4 muttersprachlich prüfen. Es gibt keine automatische Umschrift.

## Inhalt und Nachweise

Je 1.575 Einträge in 51 Gruppen. HOTY-Erklärungen, Rangnavigation, Wochenvergleich, Bewertungsfelder und Datenschutzhinweise, Teilnehmermeldungen sowie Produktbildtexte liegen in den Sprachkatalogen. Unter anderem wurden englische Resttexte, Such- und Warenkorbplurale, Anmelde- und Uploadfehler, Checkout, Bestellstatus und der herunterladbare Widerrufsbeleg berichtigt. Profil-, Kalender-, Such-, Ranking- und Importanzeigen verwenden sprachabhängige Formate. Eingabewerte und sportliche Berechnungen bleiben getrennt von der Darstellung.

Lokaler Prüfbefehl für Register, Pfade, ICU-Syntax, Parameter, Tags, Formattypen und Pluralzweige ist `node --import tsx --test tests/i18n.test.mts tests/language-catalogs.test.mts`. Alle 14 Tests und die isolierte TypeScript-Prüfung mit generierten Routentypen bestanden. Lokale HTTP-Prüfung der acht Regelwerksfassungen einschließlich Sprachalternativen. Chrome-Stichproben bei 390 und 1.320 Pixeln mit isolierten Testdaten. Die HOTY-Rechneransicht verwendete eine simulierte RPC-Antwort. Die manuelle Wahl Italienisch blieb beim Wechsel von der französischen FAQ zur Anmeldung und Bestellansicht erhalten. Ohne Konto erfolgte die Weiterleitung zur Anmeldung. Kein Test mit echten Bestellungen oder produktiven Nutzerdaten.

## Offene Abnahme bis F5

Technische Parität ersetzt keine sprachliche Freigabe. Die acht bestehenden Fassungen wurden nicht vollständig muttersprachlich oder rechtlich neu geprüft. Insbesondere Sportregeln, Bewertungseinwilligung, Datenschutz, Widerruf, Teilnahme- und Kaufbedingungen fachlich gegenlesen. Die 27 neuen Fassungen sind nicht aktiv. Für F5 bleiben unter anderem Willkommensmail, asynchrone Bestell- und Widerrufsmails samt Empfängersprache, Supabase-Auth-Vorlagen, vollständige SEO-Abdeckung und die durchsuchbare Auswahl offen. Geschützte Nutzerabläufe, echte mobile Geräte und Ressourcenmessungen gehören zur späteren Abnahme. Keine Produktivänderung und kein Build in F1.

Der gezielte ESLint-Lauf über die betroffenen Dateien meldet drei bereits bestehende Fehler (zweimal explizites `any` in `AccountPage.tsx`, einmal `@ts-ignore` in `legacy-layout.tsx`) und 17 Bildwarnungen. Es wurden keine Prüfvorgaben abgeschwächt.

## F2 bis F4 · Lokaler Prüfstand

Alle 35 Fassungen teilen dieselben Routen. Nur im Entwicklungsmodus mit NEXT_PUBLIC_UHL_F_LOCAL=1 und NEXT_PUBLIC_UHL_WAVE1=1 ist der gesamte Bestand aktiv. Die zusätzliche Option ist auf Vercel gesperrt. Die bestehenden acht Kataloge sind gegenüber F1 unverändert. Der separate Text zur Mindestdistanz wurde ergänzt. Regeln und Berechnungen blieben unverändert.

- 51 Gruppen und 1.575 Schlüssel je Fassung. 42 Tests bestanden, einschließlich ICU-Signaturen, Tags, zulässigen Pluralkategorien und gerenderten Anzahlen. Typprüfung und gezieltes ESLint bestanden.
- Lokale Testdaten, 35 Regelwerksseiten mit HTTP 200, passendem HTML-Sprachcode und Canonical-Pfad. Chrome mit 390 px für EL und UK sowie 1.280 px für CNR und RM ohne horizontales Überlaufen. Keine vollständige Layoutabnahme.
- Die Entwürfe basieren auf lokal ausgeführten OPUS-MT-, M2M100- und MADLAD-Modellen sowie redaktionell ergänzten Begriffen, Fristen, Pluralen und Korrekturen. Keine Übersetzungsdienste zur Laufzeit. CNR verwendet einen bosnischen Ausgangsentwurf mit Anpassungen in lateinischer Schrift. Die montenegrinische Sprachfassung muss gesondert geprüft werden, ebenso Rumantsch Grischun und die Unterscheidung zwischen Bokmål und Nynorsk.
- Mit `node --import tsx scripts/audit-languages.mts` die Prüfliste je Sprache und Schlüssel erzeugen. Zuletzt 477 Übereinstimmungen mit Englisch und 285 mit Deutsch nach Ausschlüssen, darunter Marken, Einheiten, Formeln und gleich geschriebene Wörter. Keine weiteren Treffer der begrenzten Wortsuche. Diese Heuristik erkennt weder alle Fremdtexte noch Bedeutungsfehler.
- Vor Veröffentlichung alle 27 Entwürfe sprachlich prüfen. Besonders wichtig sind längere zusammengesetzte Sätze, HOTY, Garmin-Nachweise, Teilnahmebedingungen, Datenschutz, Widerruf und Shop. Bei IS, LB, GA, MT, RM und CNR besteht erhöhte Unsicherheit. Weder rechtliche noch muttersprachliche Abnahme erfolgt. Die technische Vollständigkeit allein reicht für die Freigabe nicht aus.
- F5 bleibt separat. Keine produktiven Änderungen.

## F5 · Lokale Abnahme

Die Vorschau verwendet die F2–F4-Schalter mit einem isolierten Supabase-Testdienst. 35 Kataloge mit je 52 Gruppen und 1.579 Einträgen. Der Sprachwechsel behält bei präfixierten Seiten Pfad, Suchparameter und Fragment. Die manuelle Wahl gilt über das vorhandene Cookie ein Jahr. Konten werden beim Sprachwechsel nicht umgeschrieben. Die Administration bleibt deutsch.

### Prüfnachweis und Grenzen

- Die lokale F5-Pruefliste.tsv ordnet die 477 englischen und 285 deutschen Übereinstimmungen ein. 16 Einträge überarbeitet, 353 Namen und Marken, 93 Einheiten und Muster, 300 gleichlautende Ausdrücke, davon 91 zur priorisierten Nachprüfung. Die Kategorien sind eine Arbeitsbewertung.
- Die lokale F5-Fachtexte.tsv stellt lange Texte und auffällige Zahlen, Kontaktangaben oder Längen der deutschen Vorlage gegenüber. Wörter und Ziffern sowie Tausendertrennzeichen können abweichen. Die fünf Fristangaben im Widerruf werden nach Korrekturen in LB und SK für alle Fassungen ausdrücklich getestet. Inhaltliche Gleichwertigkeit aller Vertrags-, Datenschutz- und sportlichen Bestimmungen bleibt offen. IS, LB, GA, MT, RM und CNR vorrangig prüfen. Keine muttersprachliche oder juristische Abnahme.
- Lokale Tests für ICU, Sprachpräferenzen, Saisonwechsel, Ranglisten, Mailtexte und simulierte Zahlungsabläufe bestanden. TypeScript ohne Fehler. Zwei vorhandene Bildwarnungen im Login. Chrome mit 390 und 1.280 px behielt Query und Fragment nach Sprachwechsel, danach auch die Sprache auf /rules. Automatische Sprache bei 360 px für pt-PT, nn-NO, sr-ME, uk-UA und englischer Rückfall für ja-JP. Keine Prüfung auf physischen Geräten oder vollständige Sichtprüfung aller Seiten.
- 35 lokale Regelwerksseiten mit passender Sprache, Beschreibung, Canonical und 36 Alternativen einschließlich x-default. Sitemap mit 846 eindeutigen URLs, einschließlich sechs bisheriger Einstiege. Such-, Cookie- und Widerrufsformularseiten sowie Rankingweiterleitung ausgeschlossen. Dynamische Detailseiten ohne flächendeckende Vervielfachung in der Sitemap. Vorschau bleibt noindex.
- Regelwerksabrufe lokal im Entwicklungsmodus im Median 62 ms bis zu den Antwortheadern, 256–299 kB dekodiertes HTML. Katalogverzeichnis rund 4,5 MB. Weiterhin eine gemeinsame Seitenstruktur und dynamische Katalogimporte. Keine Produktionsmessung, keine Aussage über reale Buildzeit oder Vercel-Last.

### Kommunikation vor einer späteren Freigabe

- Willkommen und Bestellungen nutzen die gewählte Sprache oder Browserpräferenz. Bestellungen behalten mailLocale im vorhandenen Adress-JSON für den späteren Versand. Bestehende Datensätze ohne Kennung verwenden Englisch. Die bisherigen PDF-Anhänge bleiben deutsch. Standardentscheidungen sind lokalisiert, individuelle Texte bleiben im Original.
- Beim Widerruf gilt beim ersten Versand die Anfragesprache. Nur für erneute Zustellversuche fehlt ein persistentes Sprachfeld. docs/paket-f/withdrawal-language.sql liegt als separater Entwurf vor. Erst nach geprüfter Schemaübernahme UHL_WITHDRAWAL_LANGUAGE=1 setzen. Ohne gespeicherte Sprache nutzt die Warteschlange Englisch.
- Lokaler Export mit `node --import tsx scripts/auth-mail-templates.mts <neuer-Ordner>`. Sechs Entwürfe für Supabase Auth. Die Sprachauswahl nutzt ausschließlich feste Zweige mit .Data.uhl_language und englischem Standard. Neue E-Mail-Registrierungen setzen dieses Metadatum. Bestehende Konten und spätere manuelle Wechsel sind damit nicht automatisch synchronisiert. Keine Änderung von Token, Weiterleitungszielen oder Berechtigungen. Vor Freigabe mit den tatsächlich hinterlegten Auth-Vorlagen, Betreffzeilen, Links und OTP-Varianten abgleichen. Keine echten E-Mails versendet oder Auth-Einstellungen geändert.
- Die lokalen Schalter für die Erweiterung erlauben keine produktive Freischaltung. Keine Migration ausgeführt, kein Push, Produktionsbuild oder Deployment.

## Nachprüfung F5 · Flaggen, Kommunikation und HOTY

Die bisherige LanguageIcon-Komponente deckt alle 35 Fassungen ab. Neue lokale SVGs aus flag-icons 7.3.2 mit Lizenz in public/languages. Bokmål und Nynorsk teilen die norwegische Flagge. Katalanisch verwendet die katalanische, Rätoromanisch die Schweizer Flagge.

Lokaler Chrome-Durchlauf über Regeln, Events und HOTY-Informationen in 35 Sprachen bei 360 und 1.280 Pixeln. Sichtkontrolle ausgewählter Ansichten. Niederländischen Regeltitel und finnische Höchstwertbeschriftungen gekürzt. Die versteckte HOTY-Überschrift ist absichtlich nur für Screenreader verfügbar. Serverseitige Formatierung der Saisonobergrenze vermeidet widersprüchliche Tausendertrennzeichen bei GA, MT, NN und RM. Keine Änderung der Punktelogik.

### Lokale Rechenprüfung

Der bisherige Testdienst lieferte für die Rechenfunktion ein leeres Array und erlaubte die benötigten Header beim Browser-Preflight nicht. Für die isolierte Vorschau tests/browser/local-hoty.mjs mit PGLITE_MODULE als lokalem PGlite-Paketpfad auf dem Port der Testdaten starten. Nur die reinen HOTY-SQL-Funktionen aus 20261228_uhl_hoty.sql werden in einer flüchtigen lokalen Datenbank geladen. Keine echte Supabase-Verbindung. Für realistische Tests in Chrome den Testdatenport neben dem Vorschauport erlauben.

- 35 Sprachen, direkte Geschwindigkeit und tatsächliche Distanz mit Gesamtzeit. 50 km offiziell, 500 m, 5 km/h oder 50 km in 600 Minuten ergaben 35 + 17 + 9 = 61 und 732 hochgerechnet.
- 5,5 km/h oder 55 km in 600 Minuten bei weiterhin 50 km offiziell ergaben 35 + 20 + 9 = 64 und 768. Zusätzlich Kommaeingabe in deutschem Chrome geprüft. Keine Hochrechnung als echte Ranglistenwertung gespeichert.

### Kommunikation und offene Abnahme

Beim Anmelden fehlende Kontosprache aus vorhandenen Sprachfeldern oder der Anwendungssprache ergänzen. Eine vorhandene UHL-Kennung bleibt bei Anmeldung erhalten. Nur die bewusste Auswahl einer anderen Sprache ändert sie. Keine Massenaktualisierung. Bereits hinterlegte Browserwahl bleibt vorrangig. Auth-Vorlagen berücksichtigen ältere Sprachfelder auch vor Anmeldung. 246 lokale Go-Renderfälle mit Testlinks und Testcodes. Weder produktive Mailzustellung noch echte Auth-Konten geprüft. Die zuvor beschriebene optionale Spalte für erneute Zustellungen von Widerrufen bleibt unausgeführt.

scripts/consumer-review.py erstellt mit ReportLab und pypdf lokal Prüfdokumente aus den Sprachkatalogen. Separates Ausgabeverzeichnis angeben. 35 Entwürfe mit Zeichensatzprüfung und stichprobenartiger Sichtkontrolle. Rechnungen, archivierte Vertragsfassungen und bisherige produktive Anhänge bleiben unverändert. Vertrags- und Rechnungsdokumente nicht durch ungeprüfte Entwürfe ersetzen.

Die sechs priorisierten Sprachen erhielten überarbeitete Texte zum Saisonabschluss. Die Einkaufsinformationen auf Isländisch und Luxemburgisch wurden anhand der deutschen Vorlage berichtigt. Prüfung von Fristen, Kontaktangaben und zentralen Zahlen über die Kataloge. Weiterhin keine vollständige muttersprachliche oder juristische Gleichwertigkeitsprüfung, insbesondere für Datenschutz, Teilnahmebedingungen, Verbrauchertexte und regionale Fachbegriffe. Kein produktiver Eingriff.

## Produktionsfreigabe Paket F

Die persönliche visuelle Freigabe umfasst die Sprachauswahl und den HOTY-Rechner. Für die 27 neuen Sprachfassungen gelten bis zur inhaltlichen Freigabe die deutschen Originale bei den rechtlich relevanten Shop-, Datenschutz-, Widerrufs- und Formulartexten mit Sprachhinweis. Die acht bestehenden Fassungen bleiben erhalten. Die PDF-Entwürfe sind keine Vertragsdokumente und werden nicht ausgeliefert. Keine Änderung der Rechnungen. Übersetzungen sind weiterhin nicht vollständig muttersprachlich oder juristisch geprüft. Die sechs Auth-Vorlagen und die tatsächliche Zustellung sind getrennt zu kontrollieren. Die frühere Beschränkung auf lokale Sprachen entfällt für den freigegebenen Produktionsstand mit aktiviertem Sprachregister. Die Spalte shop_withdrawals.mail_locale wurde vor dem Frontend-Release transaktional ergänzt und die Rechte wurden kontrolliert.
