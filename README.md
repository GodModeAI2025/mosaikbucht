# Mosaikbucht

[Spielen](https://godmodeai2025.github.io/mosaikbucht/) · [Regeln](#spielregeln) · [Verbindung und Speicherung](docs/ARCHITEKTUR.md) · [Quellen und Lizenzen](docs/QUELLEN.md) · [Prüfung](docs/TESTS.md)

[**Spielszene als GIF** · 6,6 s](bilder/spiel.gif) · [Vorher und nachher](PROMPT.md#bildvergleich) · [Steuerung](PROMPT.md#bedienung) · [Architektur](docs/ARCHITEKTUR.md)

Ein Zahlensteinspiel für einen Tisch mit vier Plätzen. Sammle 15 Muscheln oder leere deine Hand. Der offene Markt bietet drei Alternativen zum verdeckten Ziehen. Der Wind wechselt in jeder Runde und belohnt ein bestimmtes Symbol.

## Anfangen

- **Alleine gegen drei Computer** startet sofort. Du spielst als „Du“ und machst den ersten Zug. Die drei Computer spielen automatisch.
- **An einem Gerät spielen** öffnet die Namenswahl für eine bis vier Personen. Wähle **1 Person**, um mit deinem eigenen Namen gegen drei Computer zu spielen. Ab zwei Personen gebt ihr das Gerät nach jedem Zug weiter. Die nächste Hand bleibt bis zur Übergabe verdeckt.
- **Einladen** erstellt einen Tisch im Netz. Schicke deinen Gästen den Link oder den Raumcode oder zeige den QR-Code. Sobald mindestens ein Gast da ist, kannst du starten. Bis zu drei Gäste sind möglich. Jeder Platz, der beim Start frei ist, geht an den Computer.
- **Beitreten** akzeptiert den Raumcode oder den vollständigen Link. Der Host muss die Seite offen lassen. Die Direktverbindung braucht WebRTC. Für eingeschränkte Netze lässt sich vor der Einladung ein Relay-Raum auswählen. Bleiben Gäste im Warteraum hängen, wählt der Host **Auf Relay wechseln** und teilt den neuen Link. Während einer unterbrochenen Partie ist das auch unter **Plätze und Verbindung** möglich. Wer bereits mitgespielt hat, öffnet den neuen Link im selben Profil und wählt den eigenen gespeicherten Platz. Die Partie bleibt erhalten.

**Offline speichern** lädt die vollständige Spielseite herunter. Öffne die HTML-Datei dann lokal. Eine Solo- oder gemeinsame Runde am Gerät braucht kein Netz. Spielstände, Namen und Codes gehören zum jeweiligen Browserprofil und werden nicht in den Download aufgenommen.

**Wenn ihr beide WebKit verwendet** und die Einladung im Warteraum stehen bleibt, öffnet **Einladen → Relay**. Als Host kannst du dafür auch **Auf Relay wechseln** wählen und den neuen Link teilen. Im [Browserlauf](docs/TESTS.md) kam die direkte Verbindung zwischen zwei automatisierten WebKit-Fenstern auf demselben Mac nicht zustande. Über Relay konnten dort vier Personen bis zur Revanche spielen.

## Spielregeln

1. **Start** · Je zweimal die Zahlen 1–10 mit Sonne, Welle, Blatt und Blüte sowie vier Sterne ergeben 84 Steine. Jeder Platz erhält zehn. Drei liegen offen im Markt, 41 liegen verdeckt im Beutel. Platz 1 beginnt. Die Plätze folgen in Nummernfolge. Jede Revanche beginnt einen Platz weiter.
2. **Reihe** · Mindestens drei aufeinanderfolgende Zahlen mit demselben Symbol. 9, 10, 1 ist keine Reihe.
3. **Gruppe** · Drei oder vier gleiche Zahlen mit verschiedenen Symbolen.
4. **Stern** · Pro Kombination ist ein Stern erlaubt. Er schließt eine Lücke, ergänzt bevorzugt das obere Ende einer Reihe oder steht für ein fehlendes Gruppensymbol. Seine Rolle darf bei einem Umbau wechseln.
5. **Auslegen** · Markiere Steine und wähle **Neu auslegen** oder **+** an einer vorhandenen Kombination. Du kannst dieselbe Auswahl auch ziehen. Beim Beenden eines Zugs müssen alle Kombinationen gültig sein. Alle bisherigen Tischsteine müssen noch auf dem Tisch liegen, zusammen mit mindestens einem eigenen neuen Stein. Bis dahin kannst du beliebig umbauen. **Zur Hand** holt neu ausgelegte eigene Steine zurück.
6. **Muscheln** · Jeder neu ausgelegte Stein zählt eine Muschel. Wenn mindestens ein eigener neuer Zahlenstein zum Windsymbol passt, erhältst du einmal pro Zug eine weitere Muschel. Sterne ersetzen das Bonussymbol nicht. Der Wind dreht nach vier Zügen von Sonne zu Welle, Blatt und Blüte und wieder zurück.
7. **Ziehen** · Wer keinen Stein auslegt, nimmt einen sichtbaren Marktstein oder zieht verdeckt aus dem Beutel. Das beendet den Zug sofort. Der Markt wird aufgefüllt, solange der Beutel reicht. Ist der gesamte Vorrat leer, kann man passen.
8. **Ende** · Eine leere Hand oder mindestens 15 Muscheln bringt sofort den Sieg. Nach vier aufeinanderfolgenden Pässen gewinnen die meisten Muscheln, bei Gleichstand die kleinere Hand. Bleibt es gleich, wird der Sieg geteilt.

**Tipp** bereitet einen Zug vor. Du kannst ihn verändern. Ein Marktvorschlag zieht den Stein erst, wenn du ihn auswählst. Die Computer durchsuchen eine begrenzte Menge möglicher Züge. Du kannst bessere Kombinationen finden.

## Bedienung

Mit den Pfeiltasten wechselst du innerhalb deiner Hand oder auf dem Tisch den Stein. Pos1 und Ende springen zum ersten oder letzten Stein. Nutze Tab und Umschalt-Tab für die Navigation sowie Leertaste oder Eingabe für die Auswahl. Umschalt + Eingabe legt die Auswahl als neue Kombination aus. Beim Ziehen bedeutet ein Haken, dass die Kombination am Ziel passt. Escape schließt Dialoge oder hebt die Auswahl auf. ⌘Z bzw. Strg+Z nimmt einen Entwurfsschritt zurück, mit Umschalt dazu wird er wiederholt. Jeder Farbton hat sein eigenes Symbol. Das Menü enthält Partien, Speicherhinweise und die Geschwindigkeit der Computerzüge. Der Browsertest prüft Funktionen lokal. Unter **WebMCP** findest du die Beschreibung der freiwilligen Spielstandsabfrage.

## Entwicklung

```sh
node tools/build.mjs
node tools/build.mjs --check
```

Die Dateien in `src/`, `vendor/` und `assets/` sind die Quelle. Der Build bündelt diese Dateien und die Lizenztexte in `index.html`. Für den Build genügt Node.js. Die Tests haben eigene Werkzeuge, die nicht zur Laufzeit geladen werden.
