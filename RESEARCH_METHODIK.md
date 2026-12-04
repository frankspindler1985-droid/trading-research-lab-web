# Trading Dashboard – Researchmethodik (Stand: Dezember 2026)

## Datenversorgung und Aktualität

- Öffentliche **BingX USDT-Perpetual-Futures**: Live-Ticker, abgeschlossene H1/H4-OHLCV-Kerzen, Funding sowie ein aktueller Orderbuch-Snapshot. Die Kurse stammen ausschließlich vom zur Karte gehörenden Futures-Kontrakt. Microsoft und ES/MES werden ohne eigenständige verifizierte Kursversorgung **nicht** im Scanner gelistet.
- **FRED**: aktuelle offizielle bzw. aggregierte US-Datenreihen DGS2, DGS10, DFEDTARU und DTWEXBGS. Das Dashboard zeigt Werte, Datenstand und die Differenz gegenüber fünf vorhergehenden gültigen Beobachtungen. Die Quelldatei wird je nach Frequenz als CSV oder ZIP geliefert.
- **Federal Reserve**: offizielle geldpolitische RSS-Mitteilungen mit Originalquellen. Eine automatische Klassifikation als hawkish/dovish **findet derzeit nicht statt**, weil ohne geprüften Originaltext und Erwartungsvergleich keine belastbare Einstufung möglich ist.
- **US-Termine**: öffentlicher Veranstaltungskalender, teilweise mit amtlichen BLS-Veröffentlichungen validiert. Ein fehlender Kalender bedeutet unbekanntes Ereignisrisiko, nicht „keine Ereignisse“.
- GitHub Actions bereitet öffentliche Marktdaten und Makrodaten regelmäßig vor (Cron etwa alle 15 Minuten, sofern GitHub Actions tatsächlich ausgeführt wird). Die App zeigt nur bis zu 35 Minuten alte Momentaufnahmen. Die Schaltfläche „Live prüfen“ ruft den BingX-Dienst in Supabase separat ab und kennzeichnet bestätigte Live-Daten mit Zeitstempel.

## Wie die Reihenfolge entsteht

Die angezeigte „Prüfpriorität“ ist eine **regelbasierte Heuristik**, ausdrücklich **keine statistische Trefferwahrscheinlichkeit** und keine validierte Handelsstrategie. Sie ergibt sich aus:

| Kriterium | Punkte |
| --- | ---: |
| H1/H4-Trend mit Kurs- und Momentum-Bestätigung | 50 |
| H4-RVOL mindestens 1,3× / mindestens 1,0× | 20 / 10 |
| 24h-Kursveränderung stimmt mit Trendrichtung überein | 10 |
| Aktuelles überprüftes Funding vorhanden (nur Datenqualität) | 5 |

Die Bewertung wird bei fehlenden H1/H4-Bestätigungen oder unklarem US-Terminrisiko heruntergestuft. Es gibt keine automatische Orderausführung. **Makrodaten dienen der Einordnung, nicht als statistisch unbewiesener Punktebonus.**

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
