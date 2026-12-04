# Technische Prüfung vom 4. Dezember 2026

Ausgangspunkt war der vollständige Web-Stand `5a65ee4`. Der Browser startete mit einer Ausnahme an `showEvents`. Eine CSV mit zwei gleichen Ordernummern ergab zwei Buchungen. Der Ausgangsstand enthielt keine automatisierten Regressionstests.

| Bereich | Befund und Korrektur |
| --- | --- |
| Dashboard | Das fehlende optionale Bedienelement unterbrach die Registrierung von Journal und Backup. Die Initialisierung toleriert es. Das Kursband wartet auf die Navigation. Nur ein Scanner erzeugt die H1-/H4-Ansicht und aktualisiert sie im sichtbaren Reiter. |
| BingX | Der Ticker behält aktuelle WebSocket-Preise bei einem verspäteten Snapshot bei. Er prüft Börsenzeit, Reihenfolge und Symbol, zeigt fehlende Prozentwerte mit einem Strich und verbindet auch nach einem stummen Verbindungsaufbau neu. Der Snapshot prüft den Börsenzeitstempel. Ticker, H1 und H4 können unabhängig ausfallen. |
| Indikatoren | Jede Kerzenöffnung zählt einmal. Der Generator verwendet zusammenhängende, abgeschlossene, intervallgenaue Kerzen. Gegensätzliche Schlusswerte für dieselbe Kerze verwerfen die betreffende Analyse. Eine konstante Kursfolge erhält den neutralen RSI 50. Der Scanner prüft Schlusszeiten und Kalenderabdeckung, bevor er eine Richtung anzeigt. |
| Kalender | Ist-Werte erscheinen frühestens zur Veröffentlichung. Numerische Nullwerte bleiben erhalten. Die BLS-Quelle verweist auf das datierte Archiv. Die Terminliste sortiert nach absoluten Zeitpunkten, aktualisiert sich im Vordergrund und verwendet beim Ausklappen den jüngsten Abruf. Ein ausgefallener Wochenfeed wird als Abdeckungslücke angezeigt. |
| Importe und Performance | Wiederholte Ordernummern zählen einmal. Die Buchungshistorie erhält die Anzahl identischer Einträge aus überlappenden Exporten. Ein Speicherfehler lässt den bisherigen Datenbestand für einen erneuten Import verfügbar. Gewinnquoten der Schließungen berücksichtigen deren Gebühren. Tageskurve, Wochentag, Steuerjahr und EZB-Referenztag verwenden das Berliner Datum der BingX-Zeit. |
| Steuerschätzung | Jahreswerte werden getrennt gespeichert. Der Jahreswechsel übernimmt bestehende Einstellungen aus dem alten Format. Ungültige Wechselkurse sperren die Übernahme. Ein manuell eingegebener Betrag bleibt bis zur ausdrücklichen Übernahme erhalten. Die Schätzung ist auf importierte Buchungen und indikative Referenzkurse begrenzt. |
| Backup und Datenschutz | JSON-Backups enthalten Watchlist, Ereignisse, Journal, Orders, Ledger und Volumen. Alte Journal-Backups bleiben importierbar. Der Import prüft alle Dokumente vor dem Schreiben und stellt bei einem Schreibfehler zuvor geänderte Schlüssel wieder her. Exportierte Textspalten behandeln Tabellenformeln als Text. TradingView läuft in einem getrennten Frame. |
| Cloud | Das Schema enthält Workspace-Suche, Volumendokumente einschließlich Bestandsbereiche und einen transaktionalen Upload. Alle drei Versionsprüfungen müssen gelingen. Ein Einladungscode wird atomar verbraucht. Automatische Downloads respektieren lokale Trading-Dokumente. Projektspezifische Sitzungen und Versionsstände werden beim Projektwechsel getrennt. |
| Veröffentlichung | Pages veröffentlicht ausschließlich die sechs Dashboard-Dateien, den Offline-Worker, das Hashmanifest und die drei öffentlichen Feeds. Die Android-Updateversion steigt bei Dashboardänderungen in der Git-Historie. Der Zeitplan allein löst keinen neuen Dashboarddownload aus. PR-Checks laufen getrennt vom Deployment. |

## Nachweise

- 14 Chromium-Tests auf 390 × 844 Pixeln prüfen unter anderem Navigation, Journalstart, Sicherung und Wiederherstellung, Legacy-Backup, Quota-Fehler, CSV-Dubletten, Zeitraumgrenzen, Kursband, Kalender und Cloud-Bedienabläufe. Der Zwei-Geräte-Test verwendet isolierte Sitzungen und simulierte HTTP-Antworten.
- Vier Python-Tests prüfen abgeschlossene H1/H4-Kerzen, Lücken, EMA/RSI, Veröffentlichungszeit und Sortierung über Zeitzonen.
- In einer wegwerfbaren lokalen PostgreSQL-Datenbank wurde das Schema zweimal installiert. SQL-Assertions prüfen Mitgliedschaft, Lesesicht eines Außenstehenden, RPC-Rechte, Einladung, Volumen und Rollback bei Versionskonflikt. Die Testdatenbank bildet die Supabase-Benutzeridentität über eine lokale Auth-Fixture ab.
- Ein separater öffentlicher Abruf lieferte sieben BingX-Ticker und sieben vollständige H1-/H4-Analysen, drei US-Termine im Wochenfeed, sieben zukünftige Termine und 750 USD/EUR-Referenztage. Der BingX-Swap-WebSocket bestätigte das Abonnement und lieferte eine komprimierte BTC-Tickernachricht. Diese Zahlen beschreiben den Testzeitpunkt.

## Betrieb und offene Verifikation

Der neue Sammelupload benötigt `lab_save_snapshot`. Vor dem Web-Rollout muss der Betreiber das mitgelieferte Schema mit dem tatsächlich eingesetzten Schema abgleichen und die produktive Migration gesondert freigeben. Getestet wurden lokale Datenbank und Browsertransport. Produktive Benutzerkonten, Daten und Auth-Einstellungen wurden nicht verwendet. Ein Pages-Deployment und der anschließende Download der neuen Version auf ein bestehendes Gerät sind erst nach Freigabe prüfbar.

Historische CSVs ohne Transaktions-ID erlauben keine eindeutige Unterscheidung disjunkter Exporte mit inhaltlich identischen Buchungen. Bereits gespeicherte Dubletten werden nicht nachträglich gelöscht. Browser-Speicher bietet für mehrere Schlüssel keine absturzfeste Transaktion bei einem Prozessabbruch. Die Wiederherstellung bei gemeldeten Schreibfehlern ist abgedeckt. Bei Ausfall externer Datenquellen bleiben einzelne Werte unbekannt.
