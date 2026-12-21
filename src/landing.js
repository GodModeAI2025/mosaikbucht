// Start, private invitations, re-entry and the table before the first move.
const modes={solo:'Allein',couch:'An einem Gerät',host:'Gastgeber',guest:'Gast'};
const inviteLink=code=>APP.url+'#raum='+code;
const privacyNote='Beim Verbinden werden Netzadressen sichtbar. Teile die Einladung nur privat. Der Host verwaltet den vollständigen Spielstand.';
const warningNet=`<details><summary>Wie wird verbunden?</summary>
  <p>Direkt nutzt WebRTC. PeerJS vermittelt die Verbindung, der STUN-Dienst von Google hilft bei der Adresssuche. Ein eigener TURN-Server ist optional. Im Relay-Modus vermittelt n0 in Europa die verschlüsselte Verbindung über WebAssembly.</p>
  <p>${privacyNote} Beide Wege brauchen Internet und erreichbare Dienste. Fürs Spielen an einem Gerät genügt die gespeicherte HTML-Datei.</p></details>`;
function sceneTitle(){
  return `<h1 id="welcome-title" tabindex="-1">Mosaikbucht</h1>`;
}
function drawWelcome(){
  const last=saves.find(r=>r.mode==='guest'?!r.summary?.done:!!r.table.state&&!r.table.state.win);
  swap('welcome',`<section class="welcome-inner">
      <div class="crest" aria-hidden="true"><span></span>${icon('shell',31)}<span></span></div>
      ${sceneTitle()}
      <p class="hook">Bilde Reihen und Gruppen. Wer zuerst 15&nbsp;Muscheln sammelt oder alle Steine ablegt, gewinnt.</p>
      <div class="launch">
        ${last?button('resume',icon('history')+'Partie fortsetzen'+icon('chevron'),'resume-go',`data-id="${last.id}"`):''}
        ${button('solo','<span>Alleine gegen drei Computer</span>'+icon('go',24),'primary start')}
        <div class="pair">
          ${button('host',icon('invite')+'Einladen','secondary')}
          ${button('guest',icon('join')+'Beitreten','secondary')}
        </div>
        ${button('couch',icon('people')+'An einem Gerät spielen','together')}
      </div>
      <div class="welcome-note">1–4 Personen <span>·</span> Computer füllen freie Plätze</div>
    </section>`);
}
async function welcome(){
  const epoch=++saveEpoch;
  saves=await Shelf.list();
  if(!room&&saveEpoch===epoch)drawWelcome();
}
const startLocal=names=>enter(Room.record(names.length===1?'solo':'couch',names));
actions.solo=()=>startLocal(['Du']);
actions.couch=()=>{
  const entry=i=>field('Platz '+(i+1),'player'+i,Shelf.setting('person'+i)||['Jona','Luca','Alex','Kai'][i]);
  showModal('couch','An einem Gerät',`<form id="couch-form" class="stack">
    <p>Wie viele Personen spielen mit?</p>
    <fieldset class="seg"><legend class="sr">Anzahl Personen</legend>
     ${[1,2,3,4].map(n=>`<label><input type="radio" name="count" value="${n}" ${n===2?'checked':''}><span>${n} ${n===1?'Person':'Personen'}</span></label>`).join('')}</fieldset>
    <p class="hint" id="botCount" role="status"></p>
    <div class="name-grid">
      ${field('Dein Name','soloName',Shelf.setting('soloName')||'Du')}
      ${Bay.seats.map(i=>entry(i)).join('')}
    </div>
    <p class="hint" id="passDevice">Gebt das Gerät nach jedem Zug weiter. Die nächste Hand bleibt bis zur Übergabe verdeckt.</p>
    <button class="primary" type="submit">Partie starten ${icon('go')}</button>
    <small>Die Namen und die Partie bleiben auf diesem Gerät.</small></form>`);
  $('#couch-form').oninput=()=>$('#inside').hidden=true;
  $('#couch-form .seg').onchange=updateCount;updateCount();
};
function updateCount(){
  const fields=$('#couch-form').elements,count=Number(fields.count.value);
  const showName=(input,show)=>{
    input.disabled=!show;input.closest('label').hidden=!show;
  };
  showName(fields.soloName,count===1);
  for(const i of Bay.seats)showName(fields['player'+i],count>1&&i<count);
  $('#passDevice').hidden=count===1;
  $('#botCount').textContent=['Du spielst alleine gegen drei Computer.','Zwei Computer spielen mit.','Ein Computer spielt mit.','Alle vier Plätze sind besetzt.'][count-1];
}
forms['couch-form']=f=>{
  const ns=$$('.name-grid input:enabled',f).map(input=>Table.name(input.value));
  if(ns.length===1&&!ns[0])return notify('Gib deinen Namen ein.',true);
  if(ns.some(n=>!n)||ns.some((n,i)=>ns.slice(0,i).some(m=>Table.eq(n,m))))return notify('Jeder Platz braucht einen eigenen Namen.',true);
  ns.forEach((n,i)=>Shelf.set(ns.length===1?'soloName':'person'+i,n));
  return startLocal(ns);
};
function available(relay){
  return !!(isSecureContext&&globalThis.crypto?.subtle&&(relay?relayOK():directOK()));
}
function readTurn(f){
  return extraServer(f.elements.turn.value.trim(),f.elements.turnuser.value.trim(),f.elements.turnpass.value);
}
function connectSheet(host,code='',id=null){
  const stored=saves.find(r=>r.id===id);
  const title=host?'Freunde einladen':stored?'Platz wieder öffnen':'Mitspielen';
  const direct=available(false),relay=available(true);
  const which=stored?stored.relay:(parseCode(code)?.relayId||!direct&&relay);
  showModal('connect',title,`<form id="network" class="stack">
    <p>${host?'Eröffne einen privaten Tisch für bis zu drei Gäste. Du entscheidest, wann ihr startet. Freie Plätze spielen als Computer mit.':'Nutze den Link oder den Raumcode aus deiner Einladung. Der Host muss die Partie geöffnet haben.'}</p>
    ${field('Dein Name','nickname',stored?.name||Shelf.setting('nickname')||'',stored?'readonly':'placeholder="Wie heißt du?"')}
    ${host?`<fieldset class="seg"><legend class="sr">Verbindung</legend>
      <label><input type="radio" name="transport" value="direct" ${which?'':'checked'} ${direct?'':'disabled'}><span>Direkt</span></label>
      <label><input type="radio" name="transport" value="relay" ${which?'checked':''} ${relay?'':'disabled'}><span>Relay</span></label>
    </fieldset>`:`<label class="field"><span>Einladungslink oder Raumcode</span><input type="text" name="code" maxlength="512" id="code" spellcheck="false" autocorrect="off" autocomplete="off" placeholder="MB-…" required value="${esc(code)}"></label>`}
    <p class="hint" id="networkHint" role="status"></p>
    <details id="turnFields"><summary>Eigener TURN-Server (optional)</summary><div class="stack">
      <p>Für eingeschränkte Netze. Den Zugang musst du bei jedem Start neu eingeben. Er bleibt nur für diese Verbindung im Arbeitsspeicher.</p>
      <label class="field">TURN-Adresse<input name="turn" type="text" placeholder="turns:server.example:5349" autocomplete="off" spellcheck="false"></label>
      <label class="field">Benutzername<input name="turnuser" type="text" autocomplete="off"></label>
      <label class="field">Passwort<input name="turnpass" type="password" autocomplete="new-password"></label>
    </div></details>
    <div id="prior"></div>
    <button class="primary" type="submit">${host?'Einladung erstellen':'Beitreten'} ${icon('go')}</button>
    <small>Mit dem Verbinden nutzt du ${host?'den gewählten Dienst':'die Verbindungsart des Hosts'}. ${privacyNote}</small>
    ${warningNet}</form>`,{first:stored?'#code':'#nickname'});
  const form=$('#network');
  const route=()=>{
    const parsed=host?null:parseCode(form.elements.code.value);
    const relayMode=host?form.elements.transport.value==='relay':!!parsed?.relayId;
    const valid=host||parsed;
    const ok=valid&&available(relayMode);
    $('#networkHint').textContent=!valid?(form.elements.code.value?'Der Code muss mit MB beginnen. Prüfe, ob er vollständig ist.':'Dein Code beginnt mit MB.'):
      !ok?'Diese Verbindung ist hier nicht verfügbar. Öffne den Browsertest oder nutze einen anderen Browser.':
      relayMode?'Relay über n0. Praktisch, wenn eine direkte Verbindung scheitert. Nach einem Host-Neustart brauchst du einen neuen Link.':
      'Direkte Verbindung mit WebRTC über PeerJS und Google STUN.';
    $('#turnFields').hidden=relayMode;
    $('button[type=submit]',form).disabled=!ok;
    const prior=!stored&&parsed?saves.filter(s=>s.mode==='guest'&&s.key===parsed.key):[];
    $('#prior').hidden=!prior.length;
    $('#prior').innerHTML=prior.length?`<p>Schon mitgespielt?</p>${prior.map(p=>button('ticket','Als '+esc(p.name)+' zurückkehren','secondary',`data-id="${p.id}"`)).join('')}`:'';
  };
  form.dataset.mode=host?'host':'guest';form.dataset.id=stored?.id||'';
  form.oninput=route;form.onchange=route;route();
}
actions.host=()=>connectSheet(true);
actions.guest=()=>connectSheet(false);
actions.ticket=el=>connectSheet(false,$('#code').value,el.dataset.id);
forms.network=form=>{
  const name=Table.name(form.elements.nickname.value);
  if(!name)return notify('Gib deinen Namen ein.',true);
  const mode=form.dataset.mode, host=mode==='host';
  const code=host?null:parseCode(form.elements.code.value);
  if(!host&&!code)return notify('Prüfe deinen Einladungscode.',true);
  const relay=host?form.elements.transport.value==='relay':!!code.relayId;
  if(!available(relay))return notify('Diese Verbindung ist hier nicht verfügbar.',true);
  let turn;
  try{turn=relay?[]:readTurn(form)}catch(e){return notify(e.message,true)}
  Shelf.set('nickname',name);
  const prev=saves.find(s=>s.id===form.dataset.id);
  if(prev&&prev.key!==code.key)return notify('Dieser Link gehört zu einem anderen Raum.',true);
  const r=prev?{...prev,code:code.code,relay}:Room.record(mode,[name],code||{relay});
  return enter(r,turn,!!prev);
};
function savedRows(){
  return saves.map((r,index)=>{
    const v=r.table?.state, who=r.table?.players.filter(p=>!p.bot).map(p=>p.name).join(' · ')||r.name;
    const stamp=new Date(r.time).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'});
    const steps=v?.steps??r.summary?.turn;
    const summary=(v?.win||r.summary?.done)?'Beendet':v||r.summary?.game?(steps===1?'Nach einem Zug':steps?'Nach '+steps+' Zügen':'Noch kein Zug'):'Warteraum';
    const title=(saves.length>1?(index+1)+'. ':'')+modes[r.mode]+' · '+who;
    return `<div class="save-row">${button('resume',`<strong>${esc(title)}</strong><small>${stamp} · ${summary}${r.draft?' · Entwurf':''}</small>`,'save-name',`data-id="${r.id}"`)}
      ${round('erase','trash','Partie löschen · '+title+' · '+stamp,`data-id="${r.id}"`)}</div>`;
  }).join('')||'<p>Hier erscheinen deine lokal gespeicherten Partien.</p>';
}
actions.shelf=()=>showModal('shelf','Deine Partien',`<div class="stack">${savedRows()}<small>Gespeichert in diesem Browser auf diesem Gerät. Ein Gästeplatz braucht den zugehörigen Host.</small></div>`);
actions.resume=async el=>{
  const r=(await Shelf.list()).find(r=>r.id===el.dataset.id);
  if(!r)return notify('Diese Partie ist nicht mehr verfügbar.',true);
  if(r.mode==='guest')return connectSheet(false,r.code,r.id);
  if(r.mode==='host')return confirmBox('Raum weiterführen?',r.relay?'Der Relay-Dienst erstellt eine neue Adresse. Teile den neuen Einladungslink mit deinen Gästen. Sie können damit ihren gespeicherten Platz wieder öffnen.':'Du verbindest dich erneut über PeerJS und Google STUN. Deine Gäste können ihren bisherigen Raumcode nutzen.','Raum öffnen',()=>enter(r,[],true));
  return enter(r,[],true);
};
actions.erase=el=>{
  const r=saves.find(r=>r.id===el.dataset.id);
  if(!r)return;
  confirmBox('Gespeicherte Partie löschen?',(r.mode==='guest'?'Deine Rückkehr auf diesen Platz ist danach nicht mehr möglich.':'Die lokale Partie und ihr Entwurf werden entfernt.')+' Das kannst du nicht rückgängig machen.','Löschen',async()=>{
    if(!await Shelf.hold(r.id))return notify('Die Partie ist noch in einem anderen Tab geöffnet.',true);
    let ok=false;
    try{ok=await Shelf.remove(r.id)}finally{Shelf.free(r.id)}
    await welcome();
    actions.shelf();
    if(!ok)notify('Prüfe den Browserspeicher. Die vollständige Löschung konnte nicht bestätigt werden.',true);
  },true);
};
function roster(){
  const players=view?.players||[];
  return `<ol class="seating">${Bay.seats.map(i=>{
    const p=players[i];
    return `<li><span class="avatar a${i}">${i+1}</span><div><strong>${esc(p?.name||'Freier Platz')}</strong>
      <small>${!p?'Computer beim Start':p.bot?'Computer':(i===0?'Host':'Gast')+(view.seat===i?' · du':'')+(p.online?'':' · offline')}</small></div>
      ${room.host&&p&&!p.online?button('replace',view.state?'Ersetzen':'Freigeben','secondary',`data-index="${i}" aria-label="Platz von ${esc(p.name)} ${view.state?'durch Computer ersetzen':'freigeben'}"`):p?.online?icon('tick'):''}</li>`;
  }).join('')}</ol>`;
}
function alternateRoute(){
  const relay=!room.r.relay;
  if(!available(relay))return '';
  const text=relay?'Kommt ein Gast nicht an? Ein Relay verbindet euch auch in vielen eingeschränkten Netzen.':'Wenn der Relay-Dienst nicht erreichbar ist, könnt ihr eine direkte Verbindung versuchen.';
  return `<div class="fallback"><p class="hint">${text}</p>${button('switchMode',relay?'Auf Relay wechseln':'Auf Direktverbindung wechseln','text-action')}</div>`;
}
function sharing(){
  if(!room.invite)return `<div class="waiting"><strong data-status role="status">${esc(room.info||'Raum wird geöffnet …')}</strong>
    ${button('retry','Erneut versuchen','secondary')}</div>`;
  const code=room.invite,url=inviteLink(code);
  const qr=MatrixLib.qrcode(0,'M');
  qr.addData(url);qr.make();
  return `<div class="share">
    <div class="qr" style="--qr:${(qr.getModuleCount()+8)*4}px" aria-hidden="true">${qr.createSvgTag({cellSize:6,margin:24,scalable:true})}</div>
    <div class="share-details">
      <label class="field"><span>${room.r.relay?'Relay-Code':'Raumcode'}</span><input id="room-code" class="code" readonly value="${code}" spellcheck="false"></label>
      ${button('copyCode',icon('copy',18)+'Code kopieren','text-action')}
    </div>
    <label class="field linkbox"><span class="sr">Einladungslink</span><input id="room-link" type="url" readonly value="${url}"></label>
    ${button('copyInvite',icon('link')+'Einladungslink kopieren','secondary share-link')}
    <small data-status>${esc(room.info)}</small>
  </div>`;
}
function lobby(){
  if(room.guest&&(!view||room.connecting)){
    swap('lobby',`<section class="lobby join-lobby">
      <span class="crest">${icon('boat',42)}</span>
      <h1 tabindex="-1" data-topic>${room.ready?'Willkommen':room.linkError?'Platz nicht verfügbar':'Zum Tisch'}</h1>
      <p data-status role="status">${esc(room.info||'Verbindung wird aufgebaut …')}</p>
      ${room.r.relay?'<p class="hint">Nach einem Neustart braucht ihr den neuen Link vom Host.</p>':'<p class="hint">Bleibt der Tisch unerreichbar? Bitte den Host, auf Relay zu wechseln. Öffne anschließend den neuen Link.</p>'}
      <div class="join-buttons">${button('retry','Erneut versuchen','primary')}${button('newCode','Anderen Code eingeben','secondary')}${button('exit','Zum Menü','text-action')}</div></section>`);
    return;
  }
  const host=room.host, gaps=room.gaps(),n=view.players.length;
  const ready=room.ready&&!gaps.length&&n>=2;
  const line=host?(gaps.length?'Ein Platz ist offline. Warte oder gib ihn frei.':!room.ready?'Warte auf die Verbindung.':n===1?'Warte auf mindestens einen Gast.':n===4?'Alle sind da. Ihr könnt starten.':n===3?'Ein Computer spielt mit.':'Zwei Computer spielen mit.'):
    'Du sitzt an Platz '+(view.seat+1)+'. Der Host startet die Partie.';
  swap('lobby',`<section class="lobby ${host?'':'join-lobby'}">
      <p class="eyebrow">${room.r.relay?'Relay':'Direktverbindung'}</p>
      <h1 tabindex="-1" data-topic>${host?'Dein Spieltisch':'Du bist dabei'}</h1>
      ${host?button('jump',icon('people',19)+'Zu den Plätzen · '+(n-gaps.length)+' von 4 da'+icon('chevron',16),'text-action see-seats','data-index="seats"'):''}
      <div class="lobby-grid">
        ${host?`<section class="glass-box"><h2>Einladung</h2>${sharing()}<p class="hint">Teile den Code oder zeige den QR-Code. Lass diesen Tab während der Partie geöffnet.</p></section>`:''}
        <section class="glass-box">
          <h2 tabindex="-1" id="seats-title">Plätze <span class="hint">${n} von 4</span></h2>
          ${roster()}<p class="hint" role="status">${esc(line)}</p>
          ${host?button('start','Partie starten '+icon('go'),'primary',disable(ready?'':line)):button('leave','Tisch verlassen','secondary')}
          ${host?alternateRoute():''}
        </section>
      </div>
    </section>`);
}
function connectionSheet(){
  if(!room?.network||!view)return;
  showModal('room','Plätze und Verbindung',`<div class="stack">
    <p>${room.r.relay?'Relay über n0':'WebRTC-Direktverbindung'} · ${room.host?'Du bist Host.':'Du sitzt an Platz '+(view.seat+1)+'.'}</p>
    ${roster()}
    ${room.host?`<p>Wenn jemand die Verbindung verliert, bleibt die Partie stehen. Zum Zurückkehren wird der gespeicherte Platz im selben Browser benötigt.</p>${sharing()}${room.paused?alternateRoute():''}`:
        `<p data-status>${esc(room.info)}</p>${room.connecting?button('retry','Erneut versuchen','secondary')+button('newCode','Neuen Link verwenden','text-action'):''}`}
    ${warningNet}</div>`);
}
actions.room=connectionSheet;
actions.newCode=async()=>{
  const {code,id}=room.r;
  const resume=!!view;
  cleanup();await welcome();
  connectSheet(false,resume?'':code,resume?id:null);
};
actions.switchMode=()=>{
  if(!room?.host||room.table.state&&!room.paused)return;
  const target=!room.r.relay;
  const transport=target?'das europäische Relay von n0':'PeerJS und den STUN-Dienst von Google';
  const keep=room.table.players.length>1?' Bereits verbundene Gäste werden getrennt und können ihren gespeicherten Platz mit dem neuen Link wieder öffnen.':'';
  confirmBox(target?'Über Relay verbinden?':'Direkt verbinden?',
    'Der Tisch verwendet dann '+transport+'. Teile den neuen Einladungslink mit allen Gästen.'+keep,
    target?'Auf Relay wechseln':'Direkt verbinden',()=>{
      if(!room?.host||room.table.state&&!room.paused)return notify('Alle sind inzwischen wieder da.');
      room.r.relay=target;room.r.code=room.key;
      room.persist();room.connect([]);
      if(room.table.state)connectionSheet();
    });
};
actions.copyInvite=()=>copyText($('#room-link').value,$('#room-link'));
actions.copyCode=()=>copyText($('#room-code').value,$('#room-code'));
actions.start=()=>{
  if(room?.host&&room.ready&&!room.paused&&view.players.length>=2)room.start();
};
actions.retry=()=>{if(room){closeModal();room.again()}};
actions.replace=el=>{
  const i=+el.dataset.index, p=view.players[i];
  if(!p||p.online||!room.host)return;
  const ticket=room.table.players[i].ticket;
  confirmBox(p.name+(view.state?' ersetzen?':' freigeben?'),view.state?
    'Der Computer übernimmt die Steine und Muscheln dieses Platzes. Die Person kann in dieser Partie nicht mehr zurückkehren.':
    'Der Platz wird für andere Personen frei. Die bisherige Einladung bleibt gültig.',
    view.state?'Durch Computer ersetzen':'Platz freigeben',()=>{
      if(room?.table.players[i]?.ticket!==ticket||!room.gaps().includes(i))return notify('Dieser Platz hat sich inzwischen geändert.');
      room.remove(i);
    },true);
};
