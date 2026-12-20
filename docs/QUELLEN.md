# Mosaikbucht · Quellen und Lizenzen

Die folgende Zuordnung gilt für die in diesem Projekt verwendeten Bestandteile. Alle eingebetteten Lizenztexte stehen in der Spielseite unter **Quellen & Lizenzen**. Das Öffnen dieser Texte erfordert keine Verbindung zu einem anderen Dienst.

## Bestandteile

| Bestandteil | Urheber und Herkunft | Lizenz bzw. Zweck |
| --- | --- | --- |
| Schrift Fraunces Latin | [The Fraunces Project Authors](https://github.com/google/fonts/blob/main/ofl/fraunces/OFL.txt), eingebettet aus [Fontsource Variable 5.3.2](https://www.npmjs.com/package/@fontsource-variable/fraunces/v/5.3.2) | SIL Open Font License 1.1. Unveränderte lateinische WOFF2-Datei |
| qrcode-generator 2.0.4 | [Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator) | MIT. Erzeugt den Einladungscode lokal |
| @daviroo/iroh-web 0.1.2 | [David Borthwick](https://github.com/daviroo/iroh-web/tree/718afeaff2f108cd4cd65779bbb99257afb572ad) | MIT oder Apache-2.0. JavaScript und WebAssembly für freiwillige Relay-Partien |
| Transport und gebündelte Fremdkomponenten | [Orbitrennen, Stand 498676e5](https://github.com/GodModeAI2025/orbitrennen/tree/498676e5e1a13c548a56cfce5c71c4b6977c497b) | Verbindungslogik desselben Herausgebers, eigener Protokollname für diese App. Die einzelnen Bibliotheken behalten ihre Lizenzen |
| Zeichen des GitHub-Projekts | [GitHub, Inc.](https://github.com/logos) | Markenhinweis. Verweis zum zugehörigen Repository |

Die [vollständigen Hinweise](../THIRD_PARTY.txt) und [weiteren Relay-Hinweise](RELAY-NOTICES.txt) sind Teil der Auslieferung. Die zweite Liste erfasst vorsorglich 254 mögliche Rust-Abhängigkeiten im untersuchten Zielbaum. Sie belegt nicht, dass alle Bibliotheken tatsächlich im ausgelieferten Modul ausgeführt werden.

Spielregeln, Computerlogik, Spielsteine, Hafenlandschaft, Klänge und WebGL-Licht sind eigenständige Arbeiten. Es gibt keine fremden Spielgrafiken, Musikstücke oder Regeltexte. Für die eigenen Beiträge erteilt diese Liste keine zusätzliche Lizenz.

## Gestaltung und Referenzen

- [Peilin Wu · Apple Design Skill](https://github.com/dickwu/apple-design-skill/tree/eb3fb3a0dccdd957c53a48a28c258cd9163d942b) und [Emil Kowalski · Apple Design](https://github.com/emilkowalski/skills/blob/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills/apple-design/SKILL.md) · beide MIT. Die Originalhinweise sind der Lizenzliste beigelegt.
- [Designing for games › Welcome everyone](https://developer.apple.com/design/human-interface-guidelines/designing-for-games) und [color.md › Inclusive color](https://github.com/dickwu/apple-design-skill/blob/eb3fb3a0dccdd957c53a48a28c258cd9163d942b/references/hig/color.md#inclusive-color) geben die Richtung für unterscheidbare Merkmale vor. Eigene Entscheidung für vier Symbolformen mit eigenen Zahlenfarben und zusätzlicher Markierung der Auswahl.
- [drag-and-drop.md › Best practices](https://github.com/dickwu/apple-design-skill/blob/eb3fb3a0dccdd957c53a48a28c258cd9163d942b/references/hig/drag-and-drop.md#best-practices) und [motion.md › Best practices](https://github.com/dickwu/apple-design-skill/blob/eb3fb3a0dccdd957c53a48a28c258cd9163d942b/references/hig/motion.md#best-practices) dienen als Orientierung für Bewegungen. Die Steine folgen dem Zeiger. Antippen und Tastatur erreichen dieselben Ziele. Bei reduzierter Bewegung steht das Bild still.
- Die eigene Projektfamilie [Echo](https://github.com/GodModeAI2025/Echo/blob/main/LICENSE) (MIT), [CollaborationDraw](https://github.com/GodModeAI2025/CollaborationDraw/blob/main/LICENSE) (Apache-2.0) und [EchoLab](https://github.com/GodModeAI2025/EchoLab) dient als technische Orientierung. Aus EchoLab ist kein Code eingebettet. Eine eigene offene Lizenz für EchoLab wird hier nicht unterstellt.

## Dienste und Standards

[PeerJS](https://peerjs.com/) vermittelt im Direktmodus Verbindungsdaten. Der Client verwendet das Nachrichtenprotokoll selbst. Für die Adresssuche werden Google STUN und optional ein eigener TURN-Zugang genutzt. Der Relay-Modus nutzt einen [n0-Relay-Dienst](https://docs.iroh.computer/concepts/security-privacy). Für die Dienste gelten die Bedingungen der jeweiligen Betreiber.

Technische Referenzen sind [WebRTC](https://www.w3.org/TR/webrtc/), [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API), [WebGL 2](https://registry.khronos.org/webgl/specs/latest/2.0/), [Web Audio](https://www.w3.org/TR/webaudio/), [WebMCP](https://webmachinelearning.github.io/webmcp/) und [die Hinweise von Chrome zu WebMCP](https://developer.chrome.com/docs/ai/webmcp). Diese Dokumente sind verlinkt. Die Seite verteilt keine Kopie.

## Werkzeuge für die Nachprüfung

Die folgenden Werkzeuge werden nur in der Entwicklungsumgebung verwendet. [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) (MIT und weitere Komponenten), [Playwright](https://github.com/microsoft/playwright/blob/main/LICENSE) (Apache-2.0), [axe-core](https://github.com/dequelabs/axe-core/blob/develop/LICENSE) (MPL-2.0), [pngjs](https://github.com/pngjs/pngjs/blob/main/LICENSE) (MIT) und [jsQR](https://github.com/cozmo/jsQR/blob/master/LICENSE) (Apache-2.0) sind nicht in die Spielseite eingebunden.
