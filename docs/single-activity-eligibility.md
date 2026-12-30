# Einzelwertungen und kumulierte Nachträge

Am 30.12.2026 wurde die Migration [20270112](../supabase/migrations/20270112_uhl_single_record_eligibility.sql) in Supabase produktiv übernommen. Sie ist bereits ausgeführt und darf beim nächsten Frontend-Release nicht erneut angewendet werden.

Die interne Funktion `uhl_awards.is_single_activity` schließt ausschließlich den historischen Sammelnachtrag 2656 von Einzelwertungen aus. Der Originaleintrag bleibt unverändert. Die Ausnahme gilt für persönliche und europäische Einzelrekorde, Einzelstrecke, Einzelaufstieg, Aufstiegsintensität, Performance und die Einzelmaxima bei der Jahresauswertung. Sie ändert weder die Zulässigkeit anderer Aktivitäten noch die Summen, Zeitstatistiken, Aktivitätszählung, Divisionen, Skyscraper- und Saisonwertungen. Neue Sammelnachträge sind nicht vorgesehen.

Die bestehenden Synchronisationsfunktionen haben sieben Einzelstrecken- und sechs Einzelaufstiegsvergaben mit Begründung widerrufen. Long Distance, Ascender und High Climber bleiben mit Nachweis 2741 vom 05.04.2026 erhalten. Alle übrigen Vergaben blieben unverändert.

Vor der Übernahme wurden Funktionen und betroffene Daten intern gesichert. Die Transaktion prüfte Originaldaten, Profil, Saisonwerte, Vergaben und Rekorde. Die anschließende Lesekontrolle bestätigte alle vier europäischen Einzelranglisten. Der Saisonabschluss wurde nicht ausgelöst. Es gab keine Änderung am Frontend.
