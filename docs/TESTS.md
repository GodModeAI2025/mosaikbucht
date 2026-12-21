# Welche Spielfälle sind geprüft?

## Alleine gegen drei Computer

Stand vom 21. Dezember 2026. Die neue `index.html` hat 1.921.845 Bytes und die SHA-256-Prüfsumme `cb99afa6752d74b08d849ff82521f6b7c6b3c6c4b97eab75a46c7c507e076014`.

- **Beide Einstiege.** `node tests/solo.cjs` spielte in Chromium 161 und WebKit 27.2 bei 320, 390 und 1.440 Pixeln je eine Partie über den Direktstart und eine über **An einem Gerät spielen → 1 Person**. In allen zwölf Partien spielten drei Computer mit. In der Revanche blieb die Besetzung gleich und der Startplatz wechselte. Zwei weitere Partien liefen in Chromium ohne Web Worker.
- **Eigener Name.** `node tests/interaction.cjs` prüfte die Auswahl per Tastatur oder Touch und das Fortsetzen nach einem vollständigen Umlauf. Bei „Lina“ wechselte der gleichnamige Computer auf einen freien Namen. Die Namensfelder für gemeinsame Partien blieben erhalten. Bei zwei bis vier Menschen funktionierte die verdeckte Übergabe in allen 18 Fällen.
- **Offline.** Sechs über die Oberfläche geladene HTML-Dateien enthielten weder den eingegebenen Solo-Namen noch den Namen der gemeinsamen Runde. `node tests/utilities.cjs` öffnete sie ohne Netz in frischen Profilen. Die Austeilung 170 prüft dabei den regulären Sieg im dritten Zug. Für die Wiederaufnahme nutzt der Test die noch laufende Partie mit Austeilung 137.
- **Darstellung und Bedienung.** `node tests/quality.cjs` prüfte 264 Ansichten einschließlich der Namenswahl. Die ausgewählten axe-Regeln meldeten keine Verstöße. Für die automatische Prüfung offene Fragen zu Beschriftungen und Kontrast wurden zusätzlich mit `tests/names.cjs` und `tests/contrast.cjs` untersucht. Die Fenstergrößen und Touch-Eingaben wurden im Browser simuliert.
- **WebMCP.** Chrome 159 und Chromium 161 lieferten über die experimentelle Browser-API bei beiden Solo-Einstiegen eine Person und drei Computer. Die sechs Abfragen je Browser ließen den Spielstand unverändert und enthielten keine Namen.

Die folgenden Ergebnisse zu Netzwerkpartien und weiteren Funktionen beziehen sich auf die frühere Fassung. Der Solo-Nachtest erforderte keine Verbindung zu anderen Spielgeräten.

## Frühere Fassung

Stand vom 21. Dezember 2026 für [die getesteten Quellen](https://github.com/GodModeAI2025/mosaikbucht/tree/066b98bdf8d0b56a53834b02fdf3f0b145b00322). Der Prüfstand entstand mit `git archive` und einer frischen Installation der im Lockfile festgelegten Testwerkzeuge. Die Spielseite braucht zur Laufzeit keine npm-Installation.

**Spielseite** · `index.html` hat 1.921.011 Bytes und die SHA-256-Prüfsumme `3ddfbefe23e16cb9cedef1ba981ec375babe91f09c3440f887c6530d6363c05d`.

## So spielen wir zusammen

| Besetzung | Geprüfter Ablauf |
| --- | --- |
| Ein Mensch | In Chromium und WebKit bis zum Ergebnis und zur Revanche gegen drei Computer gespielt. Zusätzlich lief eine Chromium-Partie ohne Web Worker. |
| Zwei bis vier Menschen am selben Gerät | Je sechs Profile für jede Besetzung. Nach der Übergabe blieb die Hand bis zur Bestätigung verborgen. Alle freien Plätze spielten als Computer mit. |
| Zwei, drei und vier Plätze in getrennten Browserprofilen | Aufruf per Link, Code oder Link im Codefeld. Der Host durfte erst ab einem Gast beginnen. Die Prüfungen verglichen nach den Zügen die öffentliche Auslage, die Punkte, den Zugzähler und die je Platz sichtbare Hand mit dem Host. Ein fünfter Beitritt wurde abgewiesen. |
| Verbindungsverlust | Nach dem Wiederbeitritt stimmten Platz und Entwurf. Nach dem Wechsel in beide Richtungen zwischen Direktverbindung und Relay blieben die Plätze erhalten. Beim bestätigten Ersatz übernahm der Computer die richtige Hand. |
| Revanche | Die Schlussansicht ließ sich an allen besetzten Plätzen mit dem letzten Tisch vergleichen. Nur der Host konnte die Revanche eröffnen. Danach begann Platz 2. |

**Grenze bei einer Direktverbindung.** Zwischen zwei automatisierten WebKit-27.2-Profilen auf demselben Mac gelang der Beitritt über direkte WebRTC-Verbindung innerhalb von 32 Sekunden nicht. Eine leere lokale Kontrollseite mit zwei Datenkanal-Endpunkten übertrug zwischen diesen Profilen auch in 35 Sekunden keine Nachricht. Chromium zu Chromium und beide gemischten Paarungen übertrugen je eine Kontrollnachricht in beide Richtungen. Über **Relay** gelangen mit drei sowie vier WebKit-Profilen vollständige Partien. Diese Ergebnisse lassen keinen allgemeinen Schluss auf unterschiedliche echte Safari-Geräte oder Netze zu.

## Was die Prüfungen abdecken

- **Regeln und Computer.** Zwölf Regelprüfungen umfassen alle 95.284 Kombinationen aus drei der 84 Steine mit einer getrennten Vergleichsfunktion und 1.000 vollständige Viererpartien mit 23.605 Zügen. Die Steine blieben eindeutig verteilt. Auch die Grenzen einer Reihe, Sternersatz, Umbau, Windbonus, verdecktes Ziehen, vier Pässe, geteilter Sieg und Ablehnung veralteter Spielstände wurden geprüft.
- **Bedienung.** Die Browserläufe erreichen alle 53 in `src/` definierten Schaltflächenaktionen. Die Zahl bezeichnet unterschiedliche Aktionen, keine Anzahl möglicher Spielsituationen. Der gezielte Durchlauf prüft unter anderem 168 Zwischenstände und 72 gesperrte Aktionen mit Zeigerversuch. Er verwendet für bestimmte Umbauten eine feste Starthand. Die vollständigen Browserpartien nutzen die normale Ausgabe. Zum Ziehen kommen Mausbewegungen und in Chromium zusätzlich simulierte Fingerbewegungen zum Einsatz.
- **Speicherung.** Der Test beendet einen Chromium-Renderer bei blockierter IndexedDB. Nach dem Öffnen stimmen Entwurf, Auswahl und Hand mit der Kopie in localStorage überein. Ein eigener Vierertest beendet den Host-Renderer, startet dessen gespeicherten Tisch erneut und verbindet die Gäste wieder. Die Probe deckt auch die Wiederaufnahme bei beschädigter lokaler Kopie, einzeln verfügbaren Speichern, doppelt geöffnetem Spiel und das Löschen in einem zweiten Fenster ab. Sind beide Speicher gesperrt, warnt die Seite und verliert den Stand beim Neuladen.
- **Einladungen.** 384 Bildschirmfotos von direkten und längeren Relay-Codes mit synthetischen Testmustern ließen sich fehlerfrei in den erwarteten Link zurücklesen. Getestet wurden 320, 390, 820 und 1.440 Pixel Breite, 100 und 135 Prozent Schriftgröße und beide Browser. Bei echten Testpartien wurden zusätzlich die QR-Codes der geöffneten Räume und beide Kopiertasten überprüft. Ein Testempfänger fing Schreibzugriffe auf die Zwischenablage ab. Die Kamera eines Telefons wurde nicht verwendet.
- **Darstellung.** 192 Aufnahmen von Start, Tisch und Regeln über 16 Fenstergrößen, zwei Farbschemata und beide Engines. In 7.968 gemessenen Textfragmenten lag der schwächste Kontrast aktiver Texte bei 5,285 zu 1 (Welle, `#00658B` auf `#EFE7D8`). Bei gesperrten Tasten betrug er 4,589 zu 1 (Neu auslegen, `#C6DAD7` auf `#13666B`). Die Stichprobe schließt sichtbare Verläufe und Hintergründe ein.
- **Zugänglichkeit.** In 252 Ansichten ermittelte axe-core 4.14.1 mit den ausgewählten WCAG-Tags keine Verletzung. Offene automatische Bewertungen betrafen Farbkontrast und Namensabgleich. Zusätzlich wurden 1.128 sichtbare Schaltflächen und Links mit ihren Namen aus dem Browser abgeglichen, jeweils nach der Änderung der Speicheranzeige. Weitere 336 Ansichten durchliefen die Geometrieprüfung mit 135 Prozent Schriftgröße. Eine manuelle VoiceOver-Prüfung oder WCAG-Zertifizierung ist damit nicht verbunden.
- **Bewegung, Ton und Vollbild.** Animation, Anhalten, reduzierte Bewegung und das Web-Audio-Signal wurden im Browser gemessen. 16 schnelle Vollbildwechsel mit Enter und Leertaste gelangen am Desktop, bei der Hälfte mit einem zusätzlichen Ereignis zwischen Tastendruck und Loslassen. Fehlte im mobilen WebKit die Vollbild-API, bot die Seite den Befehl nicht an.
- **Offline-Datei.** Sechs echte Downloads aus Partien mit einem privaten Testnamen wurden in frischen, netzlosen Profilen geöffnet. Weder der Name noch die gespeicherte Kennung waren eingebettet. Nach einem eigenen Zug spielten die drei Computer weiter.
- **WebMCP.** Chromium 161 und Chrome 159 lieferten über ihre experimentell aktivierte Browser-API je fünf Aufrufe von `get_game_status`. Die Antworten enthielten nur die sechs vorgesehenen öffentlichen Angaben. Kein Test ersetzte die Schnittstelle durch ein simuliertes Objekt. Ein externer KI-Dienst war nicht beteiligt.

## Nachtrag zur veröffentlichten Seite

Im ersten öffentlichen Probelauf lief eine Wartezeit von 16 Sekunden bei einer Offline-Kopie in einem WebKit-Profil mit 390 Pixeln Breite ab. Die Prüfung erwartete zwingend einen zweiten eigenen Zug. Der damalige Lauf erfasste den Endstand der Kopie nicht. Die konkrete Ursache des Zeitüberschritts bleibt offen. Der unveränderte Folgelauf und zwölf zusätzlich protokollierte Offline-Starts in diesem Profil bestätigten jeweils die Bedienung und vier gültige Züge. Die zwölf Durchläufe brauchten vom Beginn der Bedienung bis zur Rückkehr des eigenen Zuges zwischen 3,57 und 3,62 Sekunden.

Fünf der 1.000 simulierten Partien endeten regulär innerhalb der ersten vier Züge. In einer zufällig ausgeteilten Partie von der veröffentlichten Seite gewann Platz 4 ebenfalls im vierten Zug. Der [ergänzte Test](https://github.com/GodModeAI2025/mosaikbucht/tree/c4d84fc498759d47c84b1129b5d001a6176e6c88/tests) kontrolliert den nächsten eigenen Zug oder den vorzeitigen Sieg samt Gewinner, Hand, Zugfolge und Anzeige. Ein zusätzlicher, fester Anfangsbestand in der heruntergeladenen Datei führt gezielt zum Sieg von Platz 3 im dritten Zug. Für die Verbindungsproben mit Platzwechsel und Computerbesetzung wird eine fortsetzbare Partie vorbereitet. Die normale Austeilung in der Spielseite bleibt unverändert.

Der neue Test protokolliert auch bei einem erneuten Ablauf der Wartezeit den erreichten Spielzustand. Seine Zeitgrenze berücksichtigt drei mögliche Rückfälle auf die Ersatzberechnung, wenn ein Worker nicht rechtzeitig antwortet.

## Nachvollziehen

Node.js, npm und Playwright werden nur für die Nachprüfung gebraucht. Die Testdateien liegen unter [tests](../tests/). Die Browserläufe schreiben standardmäßig in `test-results/`. Über `PROOF` lässt sich für jeden Lauf ein eigenes Verzeichnis angeben.

~~~sh
npm ci --ignore-scripts
npx playwright install chromium webkit
RUNS=1000 npm test
npm run test:browser
npm run test:layout
npm run test:webmcp
node tests/names.cjs
node tests/channel-control.cjs
SAMPLES=12 node tests/qr.cjs
NO_AXE=1 FONT=135 WIDTHS=320,390,820,1440 node tests/quality.cjs
ENGINES=chromium WIDTHS=390 WITHOUT_WORKERS=1 node tests/solo.cjs
PEOPLE=4 EXTENDED=1 FINISH=1 node tests/multiplayer.cjs
ENGINES=chromium,webkit PEOPLE=2 node tests/multiplayer.cjs
ENGINES=webkit,chromium,chromium PEOPLE=3 node tests/multiplayer.cjs
~~~

Die getrennte Kontrollseite in `tests/channel-control.cjs` schreibt für jede Browserpaarung Nachrichtenanzahl, Zustand und Messdauer. Sie protokolliert auch nicht aufgebaute Verbindungen. `tests/names.cjs` vergleicht sichtbare Beschriftungen mit den normalisierten Namen des Browsers, sobald die Speicheranzeige stabil ist.

Bei den lokalen Mehrspielerproben vermittelt ein lokales Testverzeichnis. Die Züge selbst gehen über echte WebRTC-Datenkanäle. Die folgenden Proben verwenden externe Verbindungsdienste mit Testnamen. Einzelheiten stehen unter [Verbindung und Speicherung](ARCHITEKTUR.md).

~~~sh
NET=direct PEOPLE=2 node tests/multiplayer.cjs
NET=relay ENGINES=webkit PEOPLE=3 EXTENDED=1 FINISH=1 node tests/multiplayer.cjs
WIDTH=320 NET=relay ENGINES=webkit PEOPLE=4 node tests/multiplayer.cjs
NET=direct PEOPLE=3 MIGRATE=1 node tests/multiplayer.cjs
NET=relay PEOPLE=3 MIGRATE=1 node tests/multiplayer.cjs
NET=direct PEOPLE=2 SWITCH=1 ENGINES=webkit node tests/multiplayer.cjs
~~~

Zum Nachstellen der offenen WebKit-Kombination dient `NET=direct ENGINES=webkit PEOPLE=2 node tests/multiplayer.cjs`. Browserprofile liefen auf einem Mac. Eine verlässliche Verbindung zwischen beliebigen Netzen, die Qualität an physischen Lautsprechern oder die Wiederherstellung nach Stromausfall sind nicht nachgewiesen.
