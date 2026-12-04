# Trading Dashboard – Researchmethodik (Stand: Dezember 2026)

## Datenversorgung und Aktualität

- Öffentliche **BingX USDT-Perpetual-Futures**: Live-Ticker, abgeschlossene H1/H4-OHLCV-Kerzen, Funding sowie ein aktueller Orderbuch-Snapshot. Die Kurse stammen ausschließlich vom zur Karte gehörenden Futures-Kontrakt. Microsoft und ES/MES werden ohne eigenständige verifizierte Kursversorgung **nicht** im Scanner gelistet.
- **FRED**: aktuelle offizielle bzw. aggregierte US-Datenreihen DGS2, DGS10, DFEDTARU und DTWEXBGS. Das Dashboard zeigt Werte, Datenstand und die Differenz gegenüber fünf vorhergehenden gültigen Beobachtungen. Die Quelldatei wird je nach Frequenz als CSV oder ZIP geliefert.
- **Federal Reserve**: offizielle geldpolitische RSS-Mitteilungen mit Originalquellen. Eine automatische Klassifikation als hawkish/dovish **findet derzeit nicht statt**, weil ohne geprüften Originaltext und Erwartungsvergleich keine belastbare Einstufung möglich ist.
- **US-Termine**: öffentlicher Veranstaltungskalender, teilweise mit amtlichen BLS-Veröffentlichungen validiert. Ein fehlender Kalender bedeutet unbekanntes Ereignisrisiko, nicht „keine Ereignisse“.
- GitHub Actions bereitet öffentliche Marktdaten und Makrodaten regelmäßig vor (Cron etwa alle 15 Minuten, sofern GitHub Actions tatsächlich ausgeführt wird). Die App zeigt nur bis zu 35 Minuten alte Momentaufnahmen. Die Schaltfläche „Live prüfen“ ruft den BingX-Dienst in Supabase separat ab und kennzeichnet bestätigte Live-Daten mit Zeitstempel.

## Was die Scanner-Ansicht zeigt

- Feste Watchlist-Reihenfolge statt Rangliste. Kein Punktewert und keine statistische Trefferwahrscheinlichkeit.
- Der H1/H4-Hinweis nutzt Preis, EMA und RSI als gemeinsame Trend-Heuristik, nicht als drei unabhängige Bestätigungen. Unklare Ausrichtung ist kein Nachweis einer Balance.
- 24-Stunden-Änderung und RVOL sind Kontext, keine Einstiegsregeln. Fehlende Werte werden nicht zu null. Die Heatmap und Primärquellen sind aufklappbar.
- Der US-Kalender ist ausdrücklich nicht als vollständig validiert. Ein gemeldetes Ereignis ist ein separater Hinweis und ändert nicht nachträglich die Trenddaten. Der Scanner berechnet keine Intraday-Zonen aus dem Marktfeed; die frühere manuelle ICT-/AMT-Ansicht im Scanner ist ausgeblendet. Gespeicherte Daten werden dabei nicht gelöscht.

## Volumen und Bookmap

- H4-RVOL = Quote-Volumen der letzten **abgeschlossenen** H4-Kerze / durchschnittliches Quote-Volumen der 20 abgeschlossenen H4-Kerzen davor. Entsprechendes gilt für H1.
- Die farbige Markt-Heatmap zeigt die **24h-Kursänderung**; sie ist keine historische Liquiditäts-Heatmap.
- Der Live-Dienst liefert weiterhin einen Orderbuch-Snapshot für technische Prüfungen. Die Scanner-Ansicht zeigt daraus keine Kauf-/Verkaufszonen an und vergibt dafür keine Punkte: Sichtbare Limit-Orders sind kein ausgeführtes preisbezogenes Volumen. Solange keine geeignete Datenbasis vorhanden ist, meldet die Marktkarte, dass keine belastbare Intraday-Zone vorliegt.
- **Bookmap selbst ist nicht angebunden.** Für zeitliche Liquiditätshistorie, Orderrücknahmen, ausgeführte Trades und Absorption sind ein fortlaufender Datenstrom, Speicher und gegebenenfalls Bookmap-Lizenz/Datengenehmigung erforderlich. Sichtbare Orders können zurückgezogen werden; eine behauptete „hohe Reaktionswahrscheinlichkeit“ wäre ohne Backtesting unzulässig.

## Prüfschritte

- GitHub Actions überprüft JavaScript-Syntax, generiert die Makrodaten aus den Quellantworten und veröffentlicht das Dashboard nur nach erfolgreichem Build.
- Das gesonderte Smoke-Test-Workflow prüft im **deployed** BingX-Edge-Dienst CORS, Zeitstempel, 7 Kontrakte, abgeschlossene H1/H4-Kerzen, RVOL sowie Konsistenz und Aktualität der Orderbuchzonen.
- Chromium-Regressionstests prüfen Import-/Backup-Sicherheit, Cloud-RPC-Abläufe, Futures-Steueransicht, Navigation, Ranking und Darstellung von Volumen/Zonen.
- Veraltete oder widersprüchliche Daten sind keine Handelssignale; die App muss ihren unbestätigten Status anzeigen.

## Bewusst offen

- Keine statistisch belegten Eintrittswahrscheinlichkeiten, keine Level-2-Zeithistorie und keine Bookmap-Integration.
- Keine vollständige automatische Auswertung coin-spezifischer Fundamentalmeldungen oder validierte hawkish/dovish-NLP-Klassifikation.
- Steuerberechnungen sind unverbindliche Näherungen und ersetzen keine individuelle steuerrechtliche Prüfung.

## Technische Produktionsüberwachung

Der Read-only-Check `python3 tools/check_dashboard_health.py` prüft das öffentliche
Update-Paket per Prüfsumme, BingX-Liveantwort und Watchlist-Abdeckung sowie das Alter
der öffentlichen Ersatz-, Makro- und Kalenderexporte. Kritische Fehler ergeben
Exit-Code 1; Teilabdeckung und alte Ersatzdaten werden getrennt als Warnung
ausgegeben. Beispielsweise bedeutet fehlendes Funding keinen Ausfall aller Kurse.
Die Prüfung fragt keine Konten, Nutzer- oder Telefondaten ab.

GitHub führt die Prüfung nach einem erfolgreichen Pages-Deployment und bei
manuellem Start aus. Der unabhängige Dot-Check ist separat und hängt nicht von
GitHub-Cron ab. Die Prüfung deckt öffentliche Infrastruktur ab; sie beweist
weder eine Geräteinstallation noch jede Bedienfunktion oder Vollständigkeit des
Kalenders. Die Tests simulieren Fehler lokal ohne Ausfallmeldungen an Nutzer.
