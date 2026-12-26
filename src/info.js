let mcpStatus='Dieser Browser bietet die Schnittstelle hier nicht an.';
async function webMCP(){
  const manager=typeof window.toolManager?.registerTool==='function';
  const target=manager?window.toolManager:
    [document.modelContext,navigator.modelContext].find(api=>typeof api?.registerTool==='function');
  if(!target)return;
  const name='get_game_status',description='Spielphase, Anzahl belegter Plätze, Windbonus und Platz am Zug in Mosaikbucht lesen';
  const inputSchema={type:'object',properties:{},additionalProperties:false};
  const properties={spiel:{type:'string'},phase:{type:'string'},personen:{type:'integer'},computer:{type:'integer'},amZug:{type:'integer'},wind:{type:'string'}};
  const props={description,inputSchema,annotations:{readOnlyHint:true},outputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}};
  const execute=async()=>{
    const v=view?.state;
    return {
      spiel:APP.title,phase:!room?'Menü':!v?'Warteraum':v.win?'Beendet':room.paused?'Pausiert':'Partie',
      personen:view?.players.filter(p=>!p.bot).length||0,computer:view?.players.filter(p=>p.bot).length||0,
      amZug:!v||v.win?0:v.turn+1,wind:v&&!v.win?Bay.suits[v.breeze]:'–'
    };
  };
  mcpStatus='Werkzeug wird angemeldet …';
  try{
    await target.registerTool(manager?{name,naturalLanguageProperties:{...props,title:description},execute}:{name,...props,execute});
    mcpStatus='Im Browser angemeldet';
  }catch{mcpStatus='Der Browser hat die Anmeldung abgelehnt.'}
  if($('#mcpState'))$('#mcpState').textContent=mcpStatus;
}
function mcpInfo(){
  showModal('webmcp','WebMCP',`<div class="stack">
    <strong id="mcpState">${esc(mcpStatus)}</strong>
    <p>Über WebMCP kann ein kompatibler KI-Assistent im Browser den Stand der geöffneten Partie erfragen. Du kannst auch ohne Assistenten spielen.</p>
    <h3>So nutzt du die Abfrage</h3>
    <ol><li>Öffne diese Spielseite in einem Browser mit WebMCP und einem passenden Assistenten.</li>
    <li>Lass den Tab geöffnet. Frage den Assistenten nach dem Spiel.</li>
    <li>Gib die Abfrage <code>get_game_status</code> frei, falls dein Browser nachfragt.</li></ol>
    <label class="field"><span>Beispielfrage</span><textarea rows="3" id="question" readonly>Wer ist in Mosaikbucht am Zug und welches Symbol bringt gerade eine zusätzliche Muschel?</textarea></label>
    ${button('example',icon('copy',18)+'Frage kopieren','secondary')}
    <p>Das Werkzeug liest Spielphase, Zahl der Menschen und Computer, Platznummer am Zug und Windbonus. Es übermittelt keine Namen, privaten Steine oder Einladungscodes. Es kann keinen Zug ausführen.</p>
    <a target="_blank" rel="noopener noreferrer" href="https://developer.chrome.com/docs/ai/webmcp?hl=de">WebMCP in Chrome einrichten</a>
  </div>`);
}
actions.example=()=>copyText($('#question').value,$('#question'));
actions.webmcp=mcpInfo;
function storageText(){
  const s=$('#saveStatus');
  if(s)s.textContent=room?storedText[room.saveStatus]||'Speichere …':
    saves.length===0?'Noch keine gespeicherte Partie.':saves.length===1?'Eine gespeicherte Partie.':saves.length+' gespeicherte Partien.';
}
actions.storage=()=>{
  showModal('storage','Spielstände',`<div class="stack"><strong id="saveStatus"></strong>
    <p>Das Spiel hält pro Partie einen Stand im lokalen Browserspeicher und eine zweite Kopie in IndexedDB. Sind die Speicher gesperrt oder voll, kann der Stand nach dem Schließen fehlen.</p>
    <p>Der Host speichert alle Hände, den Beutel und die Plätze. Ein Gast speichert die eigene Platzkennung und den offenen Entwurf. Nach dem Wiederverbinden holt der Gast den aktuellen Stand vom Host.</p>
    <p>Wähle im Menü <strong>Partien</strong>, um einen Stand erneut zu öffnen oder zu löschen. Die andere Person braucht denselben Browser und dieselbe Spieladresse wie beim ersten Mal. Bei Relay-Räumen teilt der Host nach dem Neustart einen neuen Link.</p>
    <p>Im privaten Fenster, nach dem Löschen von Website-Daten und bei einem Geräteausfall kann der Stand verloren gehen. Dritte mit Zugang zu deinem Browserprofil können gespeicherte Stände sehen.</p></div>`);
  storageText();
};
async function checkBrowser(){
  const basic=!!(globalThis.crypto?.getRandomValues&&window.structuredClone&&window.HTMLDialogElement&&window.TextEncoder);
  const items=[
    ['Spiel an einem Gerät',basic,basic?'Grundfunktionen vorhanden.':'Nutze eine aktuelle Browserversion.'],
    ['Direktverbindung',available(false),'WebRTC und WebSocket brauchen eine sichere Seite.'],
    ['Relay',available(true),'Benötigt die passende Unterstützung für WebAssembly und Datenströme.'],
    ['Computerzüge im Hintergrund',typeof Worker==='function','Ohne Worker wird im Tab gerechnet.'],
    ['Ton',Effects.audioOK,'Für den Spielton wird Web Audio verwendet.'],
    ['Licht auf dem Wasser',Effects.gl,'Bei ausgeschalteter Bewegung oder ohne WebGL 2 bleibt die Bucht als Zeichnung sichtbar.']
  ];
  const render=([title,ok,more])=>`<li class="probe ${ok?'good':''}">${icon(ok?'tick':'info',19)}
    <div><strong>${title}</strong><small>${ok?'Verfügbar. ':''}${more}</small></div></li>`;
  showModal('check','Browser testen',`<div class="stack">
    <p>Die lokale Prüfung vergleicht Browserfunktionen und schreibt je einen kleinen Testeintrag. Danach werden die Testeinträge entfernt.</p>
    <ul class="checks">${items.map(render).join('')}<li id="storageProbe" role="status">Prüfe Speicher …</li></ul>
    <p>Die Verbindung zu einem anderen Gerät oder Server wird erst beim Öffnen eines Raums aufgebaut. Beide Geräte müssen den gewählten Weg unterstützen.</p>
    ${button('webmcp','WebMCP erklären','secondary')}</div>`);
  const marker=$('#storageProbe');
  const res=await Promise.race([Shelf.probe(),new Promise(resolve=>setTimeout(()=>resolve(null),2300))]);
  if(marker.isConnected){
    const explain=ok=>ok?'Testeintrag geschrieben, gelesen und entfernt.':'Prüfe den Speicherzugriff für diese Seite.';
    marker.outerHTML=render(['Schnellsicherung',res?.ls,explain(res?.ls)])+
      render(['Zweite Kopie in IndexedDB',res?.db,explain(res?.db)]);
  }
}
actions.check=checkBrowser;
actions.sources=()=>{
  showModal('sources','Quellen & Lizenzen',`<div class="stack">
    <p>Die Landschaft, Symbole, Regeln und Spielklänge wurden für Mosaikbucht entworfen. Die Klänge entstehen in deinem Browser. Das GitHub-Zeichen führt zum Projekt.</p>
    <p>Fraunces ist lokal eingebettet. Für die Einladungen und den optionalen Relay-Modus sind qrcode-generator und iroh-web enthalten. Der Verbindungscode stammt aus dem eigenen Projekt Orbitrennen.</p>
    <a href="https://github.com/GodModeAI2025/mosaikbucht/blob/main/docs/QUELLEN.md" target="_blank" rel="noopener noreferrer">Quellen und Gestaltung im Projekt</a>
    <details><summary>Lizenztexte und Herkunft</summary><pre role="region" aria-label="Lizenztexte und Herkunft" tabindex="0">${esc($('#third-party').textContent)}</pre></details>
    <details id="moreLicenses"><summary>Weitere Relay-Lizenzen</summary><pre role="region" tabindex="0" aria-label="Lizenzliste des Relay-Moduls">Wird entpackt …</pre></details>
  </div>`,{wide:true});
  const group=$('#moreLicenses'),el=$('pre',group);
  group.ontoggle=async()=>{
    if(!group.open||group.dataset.done)return;
    try{
      const data=Uint8Array.from(atob($('#relay-notices').textContent.trim()),c=>c.charCodeAt(0));
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
      el.textContent=await new Response(stream).text();
      group.dataset.done='1';
    }catch{el.innerHTML='<a href="https://github.com/GodModeAI2025/mosaikbucht/blob/main/docs/RELAY-NOTICES.txt" target="_blank" rel="noopener noreferrer">Vollständige Liste im Projekt öffnen</a>'}
  };
};
function options(){
  const item=(act,name,symbol,more='')=>button(act,icon(symbol)+`<span>${name}${more?'<small>'+more+'</small>':''}</span>`+icon('chevron',16),'item');
  const fast=Shelf.setting('tempo')==='fast';
  showModal('more','Weitere Optionen',`<div class="option-list">
    ${scene!=='welcome'?item('rules','Spielregeln','book'):''}
    ${room?.network&&view?.state?item('room','Plätze und Verbindung','people'):''}
    ${view?.state?item('history','Zugverlauf','history'):''}
    ${!room?item('shelf','Gespeicherte Partien','save',saves.length?'Im Browser öffnen oder löschen':'Noch keine gespeicherte Partie'):''}
    ${!room?.guest?item('tempo','Computerzüge '+(fast?'langsamer':'schneller')+' zeigen','go',fast?'Aktuell schnell':'Aktuell normal'):''}
    ${item('storage','Lokale Speicherung','save')}
    ${document.fullscreenEnabled?item('full',document.fullscreenElement?'Vollbild beenden':'Vollbild','full'):''}
    ${item('check','Browser testen','screen')}
    ${item('webmcp','WebMCP','spark','Spielstand mit einem Assistenten abfragen')}
    ${item('offline','Offline speichern','download','Spieldatei ohne persönliche Daten')}
    ${item('sources','Quellen und Lizenzen','info')}
    <a class="item" href="https://github.com/GodModeAI2025/mosaikbucht" target="_blank" rel="noopener noreferrer">${icon('link')}<span>Auf GitHub ansehen</span>${icon('chevron',16)}</a>
  </div>`);
}
actions.more=options;
actions.tempo=()=>{
  const fast=Shelf.setting('tempo')!=='fast';Shelf.set('tempo',fast?'fast':'normal');
  options();focusPart($('[data-do="tempo"]',sheet));notify(fast?'Schnelle Computerzüge':'Normale Computerzüge');
};
actions.rules=()=>{
  const example=ids=>`<div class="example" role="img" aria-label="${ids.map(Bay.label).join(', ')}">${ids.map(id=>face(id)).join('')}</div>`;
  showModal('rules','So spielt ihr',`<div class="stack rules">
    <p>Wer zuerst die Hand leert oder <strong>15 Muscheln</strong> sammelt, gewinnt. Vier Plätze spielen reihum. Alle freien Plätze übernimmt der Computer. Jede Person startet mit zehn Steinen.</p>
    <div class="duo"><div><h3>Reihe</h3>${example([13,14,15])}
      <p>Ab drei aufeinanderfolgenden Zahlen mit gleichem Symbol. Die 10 ist das Ende.</p></div>
      <div><h3>Gruppe</h3>${example([6,16,36])}
      <p>Drei oder vier gleiche Zahlen mit jeweils verschiedenen Symbolen.</p></div></div>
    <h3>Wenn du am Zug bist</h3>
    <ol><li>Tippe die passenden Steine an. Wähle <strong>Neu auslegen</strong> oder das <strong>+</strong> an einer Kombination. Du kannst die Auswahl auch dorthin ziehen. Ein Haken zeigt eine passende Reihe oder Gruppe am Ziel. Du kannst unvollständige Reihen im Entwurf ergänzen.</li>
      <li>Du darfst alle Kombinationen umbauen. Jeder bisherige Tischstein bleibt auf dem Tisch. Lege mindestens einen eigenen Stein dazu.</li>
      <li>Bestätige mit <strong>Zug beenden</strong>. Jede Kombination muss stimmen. Die gebogenen Pfeile nehmen Änderungen zurück oder wiederholen sie.</li></ol>
    <p><strong>Oder ziehen.</strong> Nimm einen offenen Stein vom Markt oder ziehe verdeckt aus dem Beutel. Damit ist dein Zug beendet. Solange noch Steine im Beutel sind, füllt sich der Markt wieder auf.</p>
    <h3>Muscheln und Wind</h3>
    <p>Für jeden neu ausgelegten eigenen Stein bekommst du eine Muschel. Passt mindestens einer davon zum angezeigten Wind, gibt es einmalig eine weitere. Nach jeder Runde wechselt das Symbol.</p>
    <h3>Sterne</h3>
    <p>Ein Stern ersetzt einen fehlenden Stein. Pro Kombination ist ein Stern erlaubt. Er zählt eine Muschel und bringt keinen Windbonus. Nach einem Umbau kann er eine andere Zahl oder ein anderes Symbol ersetzen.</p>
    <details><summary>Woraus besteht das Spiel?</summary><p>Es gibt die Zahlen 1 bis 10 in vier Symbolen, jeweils doppelt. Dazu kommen vier Sterne. Von den 84 Steinen gehen je zehn auf die Hände und drei in den Markt. Der Beutel enthält die übrigen 41.</p><p>Im ersten Spiel beginnt Platz 1. Bei jeder Revanche startet der nächste Platz. Wenn deine erste Ablage nicht passt, kannst du sie auch ohne Mindestpunktzahl umstellen.</p></details>
    <details><summary>Was passiert bei leerem Vorrat?</summary><p>Wenn Beutel und Markt leer sind, darfst du passen. Passen alle vier nacheinander, gewinnen die meisten Muscheln. Bei Gleichstand entscheidet die kleinere Hand. Bleibt es gleich, teilt ihr euch den Sieg.</p></details>
    <details><summary>Wie spiele ich mit der Tastatur?</summary><p>Wechsle mit Tab zwischen den Tasten. Die Pfeile bewegen den Fokus zwischen Steinen. Pos1 und Ende springen an den Rand. Leertaste oder Enter markieren einen Stein. Umschalt + Enter legt die Auswahl als neue Kombination aus. Esc bricht das Ziehen ab oder hebt die Auswahl auf. Mit Strg + Z oder ⌘ + Z machst du den letzten Schritt rückgängig.</p></details>
    <details><summary>Wie helfe ich mir beim Spielen?</summary><p>Die Taste „Tipp“ macht einen Vorschlag. Für größere Umbauten kannst du bessere Züge finden. Wähle „Zur Hand“, um markierte eigene Steine vom Tisch zurückzunehmen. Markiere für die Tastatur mit Tab und Leertaste. Escape hebt eine Auswahl auf. Mit ⌘Z oder Strg+Z machst du eine Änderung rückgängig, mit der Umschalttaste dazu wiederholst du sie.</p></details>
    ${button('close','Verstanden','primary')}</div>`,{wide:true});
};
