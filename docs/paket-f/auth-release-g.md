# Supabase Auth · für Paket G vorbereitet

Nur lokale Vorbereitung. Keine produktive Änderung. Keine Nutzermetadaten aktualisieren.

## Export und Abnahme

In einem neuen leeren Ordner mit Node und Go ausführen.

```sh
out=$(mktemp -d)
node --import tsx scripts/auth-mail-templates.mts "$out"
go run scripts/check-auth-mail.go "$out"
```

Jeweils .subject.txt und .html gemeinsam übernehmen. Sechs Paare für confirmation, invite, magic_link, email_change, recovery und reauthentication. Nicht nur die Betreffzeilen ändern. Beide Felder verwenden denselben Sprachzweig. Vorrang haben uhl_language, preferred_language, language, locale in dieser Reihenfolge. Ohne Wert oder bei unbekanntem Code greift Englisch. Ausschließlich feste Textbausteine gelangen in den Betreff. Kein Benutzerwert wird direkt eingesetzt.

Lokal 906 erfolgreiche Paarprüfungen in Go html/template. Davon 210 reguläre Fälle, 630 ältere Sprachfelder und 66 weitere Fälle. Keine muttersprachliche Einzelabnahme. Die Betreffvorlagen belegen 1764 bis 2786 UTF-8-Bytes vor dem Rendern. Die veröffentlichte API nennt für das Betrefffeld keine konkrete Maximallänge. Annahme durch das gehostete Projekt und echter Versand stehen noch aus.

## Versand mit bestehendem Resend-Konto

Vorgesehener Absender Ultimate Hiking League <auth@mail.ultimatehikingleague.com>. Bestehende Shop-Absender unverändert lassen. smtp.resend.com, Port 587 mit STARTTLS, Benutzer resend. Für Supabase ausschließlich einen eigenen sendebeschränkten API-Key für diese Domain als SMTP-Passwort verwenden. Keine Zugangsdaten im Repository. Keine Weitergabe des bestehenden Verwaltungsschlüssels.

Domain, DKIM und SPF verifiziert. Klick- und Öffnungstracking aus. Sieben sichtbare Resend-Nachrichten zugestellt, Tagesmaximum im sichtbaren Verlauf drei. Kein vollständiger Beleg des gesamten künftigen Volumens. Auth-Audit-Abfrage ohne verwertbare Versandanzahl. Free-Kontingent laut Resend 100 Nachrichten täglich (UTC) und 3000 monatlich, gemeinsames Kontingent einschließlich weiterer Empfänger und eingehender Nachrichten. Vor Umschaltung Tarif und Restkontingent im Dashboard prüfen. Keine kostenpflichtige Erweiterung. Bisheriges Supabase-Limit von zwei Auth-Mails pro Stunde beim Wechsel zunächst beibehalten, effektives Limit nach Umschaltung kontrollieren. Auch bei 48 Auth-Mails pro Tag bleiben rechnerisch 52 weitere Empfänger pro Tag, sofern jede Anfrage genau einen Empfänger hat. Adresswechsel können mehrere Mails auslösen. Keine absolute Reservierung für Bestellungen. Bei fehlender Reserve SMTP nicht umstellen.

## Erst mit freigegebenem G-Release

1. Bisherige sechs Vorlagen inklusive Betreff, SMTP-Einstellungen und Versandlimits gesichert festhalten. Keine Änderungen an Auth-Abläufen, Links, Tokens oder Konten.
2. Alle Paare gemeinsam über die Management-API übernehmen und unveränderte Rückgabe prüfen. Bei Zurückweisung oder Kürzung stoppen. Keine Vorlagensyntax als Klartext versenden.
3. SMTP nur bei bestätigtem kostenneutralem Betrieb umstellen. Sonst bisherigen Transport und Absender beibehalten. Auth-Limits, Absenderdomain und deaktiviertes Linktracking prüfen.
4. Zugelassene Testkonten mit vorhandener Sprache und ohne Präferenz verwenden. Keine Kontodaten verändern. Zustellung, Absender, Sprache, Betreff, Linkziel ohne Einlösung und Resend-Status prüfen. Bei Fehlern vorherige Konfiguration wiederherstellen. Keine Shop-Nachrichten zu Testzwecken auslösen.

[Supabase Auth](https://github.com/supabase/auth/blob/master/internal/mailer/templatemailer/template.go) · [SMTP](https://resend.com/docs/send-with-supabase-smtp) · [Kontingente](https://resend.com/docs/knowledge-base/account-quotas-and-limits) · [Auth-Limits](https://supabase.com/docs/guides/auth/rate-limits)
