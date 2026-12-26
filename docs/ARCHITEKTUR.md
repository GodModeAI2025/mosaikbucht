# Privatsphäre, Technik und Grenzen

## Platzvergabe

Der Host führt den vollständigen Spielstand. Gäste erhalten nur ihre eigenen Steine, die öffentlichen Auslagen, den Markt, die Anzahl verdeckter Steine, die Punkte, die Sitzordnung und den öffentlichen Verlauf. Beim Ziehen aus dem Beutel bleibt der Stein im Verlauf verdeckt. Für Befehle zählt der Platz der Verbindung, keine selbst angegebene Platznummer. Der Host prüft die Revision, die Zugberechtigung, alle Stein-IDs und die vollständigen Kombinationen.

Einladungen sind privat zu behandeln. Die Spielseite legt den Code im URL-Fragment ab. Die Kennung für die Rückkehr auf einen reservierten Platz ist separat. Wer das Browserprofil des Hosts kontrolliert, kann alle Steine und Platzkennungen einsehen. Die Anwendung ist für vertrauenswürdige private Runden ausgelegt. Der Host ist kein neutraler Turnierserver.

## Verbindungen

- **Direkt** nutzt die PeerJS-Vermittlung, WebRTC und Google STUN, optional TURN nach eigener Eingabe. Eingetragene TURN-Zugangsdaten bleiben im laufenden Tab. Ein offener Vermittlungskanal beweist noch keine direkte Verbindung.
- **Relay** nutzt die lokal mitgelieferte WebAssembly-Anbindung und n0. Bei einem Neustart des Hosts entsteht eine neue Adresse. Öffne den gespeicherten Platz, trage den neuen Link ein und verbinde dich wieder. Alternativ führt der neue Link zur Auswahl der früheren Gastkennung. Vor einer neuen Partie alle Gäste erneut einladen.
- Schließt sich ein Tab, hängt die Erkennungszeit vom Datenkanal und den Browser-Timern ab. Bei Verbindungsverlust pausiert die Partie nach dessen Erkennung. Die Leitung kann den Platz freigeben oder ihn während einer laufenden Partie nach Bestätigung einem Computer überlassen. Das beendet die Rückkehrmöglichkeit für diesen Platz.
- Ohne Internet funktionieren das Solospiel und der gemeinsame Tisch an einem Gerät. Eine Datei mit lokalem Speicher kann je nach Browser anders behandelt werden als eine HTTPS-Seite. Öffne für eine Wiederaufnahme die ursprüngliche Datei oder Adresse im selben Browserprofil.

## Lokale Daten

Ein kurzer synchroner Schreibvorgang in localStorage überbrückt das Zeitfenster bis zum Abschluss der IndexedDB-Transaktion. Beim nächsten Start zählt die jüngste lesbare Fassung je Partie. Das Menü **Partien** ermöglicht die gezielte Löschung. Die gespeicherten Daten liegen unverschlüsselt im jeweiligen Browserprofil. Der Download erzeugt eine neutrale Kopie der Spielseite ohne den aktuellen DOM-Zustand.

Ein Browser mit Web Locks verhindert, dass derselbe gespeicherte Platz in zwei Tabs gleichzeitig weiterspielt. Ältere Browser nutzen eine zeitlich befristete Reservierung, soweit localStorage verfügbar ist. Ein Gast braucht für eine erneute Verbindung den bisherigen Host. Es gibt keinen externen Sicherungsdienst. Speicherbereinigung, privates Surfen, Stromausfall oder ein Absturz vor der Speicherung können Daten kosten.

## Computer und Hilfen

Der Worker erhält die eigene Hand und die öffentliche Spielansicht. Er prüft Zahlenfolgen, Gruppen, vorhandene Auslagen und begrenzte Umstellungen. Mehrere Möglichkeiten werden nach Anzahl ausgelegter Steine und Windbonus bewertet. Die Suche ist begrenzt. Sie garantiert keinen optimalen Zug. Der Tipp erfordert weiterhin die Bestätigung durch den Menschen.

## WebMCP

Die optionale Abfrage `get_game_status` ist nur lesend. Bei verfügbarer und akzeptierter Registrierung enthält das Ergebnis Spielname, Phase, Anzahl belegter Personen- und Computerplätze, Zugplatz und das aktuelle Windsymbol. Der Wert 0 beim Zugplatz steht für keinen aktiven Zug. Die Antwort enthält weder Namen, Codes, Netzwerkdaten noch Stein-IDs. Öffne **WebMCP** auf der Startseite für eine Beispielfrage. Für Assistenten und ihre Datenverarbeitung gelten die Einstellungen des jeweiligen Anbieters.

## Umsetzung

Die Funktionen in `src/rules.js` und `src/table.js` sind unabhängig von der Oberfläche. `src/wire.js` übernimmt die verschlüsselte Direkt- bzw. Relay-Verbindung. `src/session.js` verwaltet die Rollen und veröffentlicht getrennte Ansichten. `src/shelf.js` koordiniert die lokalen Sicherungen. Canvas und WebGL 2 sind optional für die Lichtspiegelung. Alle Spielaktionen erfolgen mit nativen HTML-Schaltflächen. Web Audio erzeugt die Klänge beim Spielen.

## Grafik und Steuerung · 26. Dezember 2026

Spielstand, Optionen und die Taste zum Verwerfen eines Entwurfs bleiben auf beiden Seiten sichtbar. Safari grenzt die Breite direkt auf den sicheren Bereich ein. Bei der Prüfung im iPhone-Simulator blieben dadurch 734 von 852 CSS-Pixeln für die Seite. Die Größenregeln gehen von dieser nutzbaren Breite aus.

Der bearbeitbare Entwurf und der bestätigte Spielstand bleiben getrennt. Die Vorschau benutzt die vorhandene Regelprüfung für Gruppen und Reihen. Die deckende Grundfarbe der Steine bleibt auch bei transparenten Lichtreflexen erhalten.

Der Haken beim Ziehen bewertet das aktuelle Ziel. Der Entwurf darf vorübergehend unvollständig sein. Erst die Zugprüfung bewertet den gesamten Tisch.

Die Umsetzung liegt in [`src/controls.js`](../src/controls.js), [`src/board.js`](../src/board.js), [`src/style.css`](../src/style.css).

Die [Vergleichsbilder und die Prüfschritte](../PROMPT.md#bildvergleich) gehören zur Dokumentation. Das Spiel lädt das GIF nie. Die Tests öffneten die HTML-Datei lokal und über HTTP in Chromium, Firefox und WebKit. Die schmale Ansicht ist eine Simulation.

Die Hinweise aus [Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) und [GameDev Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) wurden für die Reihenfolge der Prüfung genutzt. Erst eine Spielaktion ausführen, dann Eingabe und Rückmeldung getrennt beurteilen. Die vorhandenen Browserprüfungen übernehmen die Wiederholung. Dafür braucht die Spielseite keinen zusätzlichen Dienst.
