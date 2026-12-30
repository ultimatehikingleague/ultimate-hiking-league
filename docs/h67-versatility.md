# H6.7 · Versatility

Persönliche Funktionsabnahme abgeschlossen. Keine separate Veröffentlichung. Gemeinsamer Release mit H6.8 erst nach ausdrücklicher Produktionsfreigabe. Die zwölf Embleme v001 sind persönlich freigegeben. Alle 36 Overlays v002 bestanden die technische Ebenenprüfung. 35 Sprachfassungen, keine zusätzliche Exklusivität oder Sterne.

Alle Grenzen inklusive. Gültige, vollständig verifizierte private und offizielle Leistungen, tatsächliche Kilometer und positive Höhenmeter, kurze Wanderungen ab 600 hm. Bestehende administrative Entscheidungen bleiben erhalten. Identische Nachweise werden nach dem bestehenden Identitätsschlüssel zusammengefasst. 2656 trägt nur kumulierte Distanz und Aufstieg bei.

- A · Einmalig über alle Jahre. 500/10.000/20, 2.500/50.000/100 und 10.000/250.000/500 in km, hm und Aktivitäten.
- B · Einmalig. 100 km mit 2.000 hm oder 75 km mit 3.000 hm jeweils in derselben Wanderung.
- C · Einmalig. 2, 3 und 10 einzelne Wanderungen ab 100 km, 10 ab 2.000 hm und 10 ab 150 km. Keine Folgepflicht.
- D · Jährlich ab Erfüllung. 1.000/25.000/50 und 3.000/100.000/100 im selben Kalenderjahr.

Bei einer Kombination bestimmt der kleinste Erfüllungsanteil den Fortschritt. Bei B zählt die beste Einzelkombination. Nachweisdatum ist der erste erfüllende Leistungstag. Niedrigere Stufen bleiben separat erhalten.

Die lokale Migration 20270118 legt zunächst unveröffentlichte Regeln an. Bei gesonderter Produktionsfreigabe die zwölf IDs zusammen mit backfill_versatility in einer Transaktion aktivieren. Vorherigen Moderationshotfix 20270117 aus dem SQL-Tag unverändert in main aufnehmen, nicht erneut ausführen.

Isolierte PGlite-Prüfung mit tests/versatility.mjs und lokalen Testprofilen. 12 Typen, 16 Vergaben bei drei Saisonjahren für beide Jahresauszeichnungen. Zweiter Rücklauf identisch. Grenzfälle für Nachweisduplikate, 2656, unbestätigte Leistungen, 599/600 hm, getrennte Kombinationsleistungen und kumulative Stufen geprüft. Abnahmedaten außerhalb des Repositorys.
