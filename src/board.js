// Public board + a rack. During a pass on one device the rack isn't part of the DOM.
function face(id,wild=null){
  const n=Bay.number(id),c=Bay.suit(id);
  const mark=wild?`<span class="substitution">${wild.value}${glyph(wild.suit)}</span>`:'';
  return `<span class="ceramic s${c} ${wild?'assigned':''}" aria-hidden="true">
     <b>${n||icon('star',28)}</b>${n?glyph(c):mark||'<span class="star-dot">✦</span>'}</span>`;
}
const substitute=(id,wild)=>Bay.label(id)+(wild?' für '+Bay.suits[wild.suit]+' '+wild.value:'');
function stone(id,i,place,enabled,wild=null) {
  const market=place==='market', hand=place==='rack';
  const chosen=!market&&edit?.selected.includes(id);
  const mine=place==='board'&&view.state.hand.includes(id);
  const description=market?'Markt · '+substitute(id,wild)+' ziehen und Zug beenden':
    (hand?'Hand':('Kombination '+(i+1)))+' · '+substitute(id,wild)+(mine?' · neu ausgelegt':'');
  const label=description+' · Stein '+(id+1);
  const classes='stone '+(chosen?'chosen ':'')+(mine?'mine ':'')+(tip?.tile===id?'proposed ':'');
  const aria=`data-id="${id}" data-zone="${place}" aria-label="${label}" title="${description}"`;
  if(!enabled&&!market)return `<span class="${classes}" role="img" ${aria}>${face(id,wild)}</span>`;
  return button(market?'drawMarket':'tile',face(id,wild),classes,
    aria+(market?(!enabled?' disabled':''):` aria-pressed="${!!chosen}"`));
}
function scoreLine(){
  const v=view.state;
  return `<ol class="scoreline" aria-label="Spielstände">${view.players.map((p,i)=>{
    const turn=!v.win&&i===v.turn;
    const type=p.bot?'Computer':!p.online?'Offline':!room.couch&&i===view.seat?'Du':'Person';
    return `<li class="player ${turn?'active':''} ${p.online?'':'absent'}" ${turn?'aria-current="true"':''}>
      <span class="avatar a${i}">${i+1}</span><div class="identity">
      <strong title="${esc(p.name)}">${esc(p.name)}</strong>
      <span>${type==='Du'&&p.name==='Du'?'':esc(type)+' · '}${stones(v.sizes[i])}</span></div>
      <span class="points">${icon('shell',17)}<span>${v.scores[i]}<span class="sr"> ${v.scores[i]===1?'Muschel':'Muscheln'}</span></span></span>
    </li>`;
  }).join('')}</ol>`;
}
function statusText(){
  const v=view.state, p=view.players[v.turn];
  if(v.win)return v.win.seats.length>1?'Unentschieden':view.players[v.win.seats[0]].name+' gewinnt!';
  if(room.paused)return 'Partie pausiert';
  if(room.sending)return 'Warte auf Bestätigung …';
  if(p.bot)return p.name+' überlegt …';
  if(room.couch)return p.name+' ist am Zug';
  return v.turn===view.seat?'Du bist am Zug':p.name+' ist am Zug';
}
function describe(log,verbose=false){
  if(!log)return 'Sammle 15 Muscheln oder leere deine Hand.';
  const who=view.players[log.seat].name;
  if(log.type==='market')return who+' · '+Bay.label(log.tile)+' vom Markt';
  if(log.type==='bag')return who+' · Ein Stein aus dem Beutel';
  if(log.type==='pass')return who+' · Gepasst';
  const list=verbose?' ('+log.tiles.map(Bay.label).join(', ')+')':'';
  return who+' · '+stones(log.tiles.length)+' gelegt'+list+' · +'+shells(log.gain)+(log.bonus?' mit Windbonus':'');
}
function isTurn(){
  return !!(view?.state&&!view.state.win&&view.seat===view.state.turn&&!room.paused&&
    !room.privacy&&!room.sending&&!room.obscured&&!view.players[view.seat].bot);
}
function largeTable(){return (edit?.rows||view.state.table).length>=3&&!view.state.win}
function jumpTo(key){
  const node=$({rack:'.rack',market:'.market',table:'.playmat',seats:'#seats-title'}[key]);
  if(!node||sheet.open)return;
  focusPart(node);
  const target=key==='market'?$('.turnline'):node;
  target.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
}
actions.jump=el=>jumpTo(el.dataset.index);
function market(canDraw){
  const v=view.state;
  const label=v.left?'Einen verdeckten Stein ziehen und den Zug beenden':'Der Beutel ist leer';
  return `<aside class="market" tabindex="-1" aria-label="Markt"><div class="market-head"><h2>Markt</h2><small>${canDraw?'Einen ziehen':'Vorrat'}</small></div>
    <div class="supply">
      ${v.market.map(id=>stone(id,0,'market',canDraw)).join('')}
      ${button('drawBag',icon('bag',26)+`<span>${v.left}</span>`,'bag'+(tip?.type==='bag'?' proposed':''),
      `aria-label="Beutel · ${stones(v.left)}. ${label}" title="${label}" ${!canDraw||!v.left?'disabled':''}`)}
    </div>
    ${canDraw&&tip&&tip.type!=='place'?'<p class="offer-help">'+esc(tip.type==='market'?'Tipp · '+Bay.label(tip.tile)+' ziehen':tip.type==='pass'?'Tipp · Passen':'Tipp · Aus dem Beutel ziehen')+'</p>':''}
    <p class="supply-hint">${!v.left&&!v.market.length?'Der Vorrat ist leer.':canDraw?'Ziehen beendet deinen Zug.':edit?.dirty?'Lege die Steine zurück, um zu ziehen.':'Du kannst in deinem Zug ziehen.'}</p>
    ${!v.left&&!v.market.length&&!v.win?button('pass','Passen','secondary',disable(canDraw?'':'Passen ist erst ohne Entwurf im eigenen Zug möglich.')):''}
    ${largeTable()?button('jump',icon('hand',17)+'Hand ansehen','text-action return-hand','data-index="rack"'):''}
  </aside>`;
}
function wind() {
  const v=view.state, upcoming=Bay.suits[(v.breeze+1)%4];
  return button('wind',`<span class="wind-mark s${v.breeze}">${glyph(v.breeze)}</span><span class="wind-label">${Bay.suits[v.breeze]} <b>+1</b></span>`,'wind',`aria-label="${Bay.suits[v.breeze]} +1 Muschel Windbonus. Danach ${upcoming}. Regel anzeigen"`);
}
function tableControls(on){
  if(!on)return '';
  const count=edit.selected.length;
  const onlyMine=count&&edit.selected.every(id=>view.state.hand.includes(id)&&edit.rows.some(r=>r.includes(id)));
  const parts=`<div class="table-tools">
    ${button('newRow',icon('plus',18)+'Neu auslegen','compact pale','data-drop="new" aria-keyshortcuts="Shift+Enter" '+disable(count?'':'Wähle zuerst Steine.'))}
    ${button('sendBack',icon('hand',18)+'Zur Hand','compact pale','data-drop="hand" '+disable(onlyMine?'':'Wähle nur neu ausgelegte eigene Steine.'))}
  </div>`;
  return parts;
}
function boardRows(on) {
  const rows=edit?.rows||view.state.table;
  return `<div class="board-rows ${rows.length?'':'blank'}" role="group" aria-label="Tisch" data-drop="new">
    ${rows.map((r,i)=>{
      const result=Bay.row(r), ids=result.ids||r;
      const zone=on?`data-drop="${i}"`:'';
      const taking=on&&edit.selected.some(id=>!r.includes(id));
      return `<section class="meld ${result.ok?'':'incomplete'}" ${zone} aria-label="Kombination ${i+1} · ${result.kind||'Unvollständig'}">
        <div class="strip">${ids.map(id=>stone(id,i,'board',on,result.wild?.id===id?result.wild:null)).join('')}
        ${on?round('extend','plus','An Kombination '+(i+1)+' anlegen',`data-index="${i}" ${taking?'':'disabled'}`,'add-row'):''}</div>
        ${result.ok?'':`<p>Nr. ${i+1} · ${result.why}</p>`}
      </section>`;
    }).join('') || `<div class="empty-table">${icon('boat',41)}
      <p>${on?'Wähle mindestens drei passende Steine.':'Hier entstehen Reihen und Gruppen.'}</p>
      ${on&&edit.selected.length?button('newRow','Hier auslegen','compact pale','data-index="empty"'):on?button('hint','Ersten Zug zeigen','felt-link'):''}
    </div>`}
  </div>`;
}
function rackControls(on) {
  const v=view.state;
  const arranged=edit?new Set(edit.rows.flat()):new Set();
  const ids=v.hand.filter(id=>!arranged.has(id)).sort(sorting==='number'?Bay.byValue:Bay.bySuit);
  const c=edit?.selected.length||0;
  const status=edit?.dirty&&Bay.inspect(v,edit.rows);
  const canFinish=on&&status?.ok;
  const hint=room.paused?'Die Verbindung muss zuerst wieder stehen.':
    room.sending?'Dein Zug wird übermittelt.':!on?'Warte, bis du wieder am Zug bist.':
    busy?'Suche einen passenden Zug …':
    c?stones(c)+' markiert. '+(matchMedia('(pointer:coarse)').matches?'Ziehe zum Ziel oder tippe auf „Neu auslegen“ oder +.':'Umschalt + Enter legt neu aus. Mit + anlegen.'):
    tip?.type==='bag'?'Tipp · Zieh verdeckt aus dem Beutel.':
    tip?.type==='market'?'Tipp · Nimm '+Bay.label(tip.tile)+' vom Markt.':
    tip?.type==='pass'?'Kein Vorschlag gefunden. Du kannst passen.':
    status?.ok?(tip?'Vorschlag · ':'')+'+'+shells(status.gain)+(status.bonus?' inkl. Windbonus':'')+' · Bestätige deinen Zug.':
    status?.why||(!v.left&&!v.market.length?'Vorrat leer. Lege aus oder passe.':'Wähle Steine aus oder ziehe einen. Ziehen beendet deinen Zug.');
  const next=sorting==='number'?'Symbol':'Zahl';
  return `<section class="rack" tabindex="-1" aria-label="Eigene Hand" data-drop="hand">
    <div class="rack-top">
       <h2>${room.couch?esc(view.players[view.seat].name):'Deine Hand'} <span>${ids.length}</span></h2>
       <div class="tools">
       ${button('sort',icon('sort',18)+'<span>Nach '+next+'</span>','compact sort','aria-label="Hand nach '+next+' sortieren"')}
       ${on?round('undo','undo','Letzte Änderung zurücknehmen',disable(edit.back.length?'':'Noch keine Änderung'))+
         round('redo','redo','Änderung wiederholen',disable(edit.ahead.length?'':'Keine zurückgenommene Änderung'))+
         round('reset','reset','Entwurf verwerfen',disable(edit.dirty||c?'':'Noch kein Entwurf')):''}
       </div>
    </div>
    <div class="hand">${ids.map(id=>stone(id,0,'rack',on)).join('')||'<span>Alle eigenen Steine liegen auf dem Tisch.</span>'}</div>
    ${largeTable()?`<nav class="shortcuts" aria-label="Am Spieltisch">
      ${button('jump',icon('go',16)+'Markt','text-action','data-index="market" aria-label="Zum Markt"')}
      ${button('jump',icon('go',16)+'Tisch','text-action','data-index="table" aria-label="Zum Tisch"')}
      ${on&&c?button('newRow','Neu auslegen','secondary','data-index="near"'):`<span>${(edit?.rows||v.table).length} Kombinationen</span>`}
    </nav>`:''}
    <div class="decision">
      <p id="direction" class="${status&&!status.ok?'invalid':''}">${esc(hint)}</p>
      ${on?`<div class="commit-actions">
        ${c?button('unselect','Abwählen','secondary'):button('hint',icon('spark',18)+'Tipp','secondary',disable(busy?'Der Tipp wird vorbereitet.':''))}
        ${button('commit','Zug beenden '+(canFinish?'+'+status.gain+' '+icon('shell',18):icon('tick',18)),'primary',
          'aria-describedby="direction" '+disable(canFinish?'':status?.why||'Lege zunächst gültige Steine aus.'))}
      </div>`:''}
    </div>
  </section>`;
}
function resultPanel(){
  const win=view.state.win;
  const heading=win.seats.length>1?'Gemeinsamer Sieg':win.seats.includes(view.seat)&&!room.couch?'Du gewinnst!':statusText();
  const standings=Bay.seats.slice().sort((i,j)=>+win.seats.includes(j)-+win.seats.includes(i)||view.state.scores[j]-view.state.scores[i]||view.state.sizes[i]-view.state.sizes[j]);
  return `<section class="lobby join-lobby results"><span class="trophy">${icon('shell',45)}</span>
    <h1 tabindex="-1" data-topic>${esc(heading)}</h1><p>${esc(win.why)} · ${view.state.steps===1?'Ein Zug':view.state.steps+' Züge'}</p>
    <ol class="seating">${standings.map(i=>`<li><span class="avatar a${i}">${i+1}</span>
      <div><strong>${esc(view.players[i].name)}${win.seats.includes(i)?' · Sieg':''}</strong>
      <small>${stones(view.state.sizes[i])} übrig</small></div><b>${shells(view.state.scores[i])}</b></li>`).join('')}</ol>
    ${room.guest?'<p>Der Host kann die nächste Partie starten.</p>':button('rematch','Revanche '+icon('reset'),'primary',disable(room.paused?'Noch nicht alle Gäste sind zurück.':''))}
    ${room.host&&room.paused?button('room','Plätze verwalten','secondary'):''}
    ${button('finalTable','Tisch ansehen','secondary')+button('exit','Zum Menü','text-action')}</section>`;
}
function curtain(){
  const v=view.state,p=view.players[v.turn];
  return `<section class="lobby join-lobby handover">
    <span class="avatar a${v.turn}">${v.turn+1}</span>
    <h1 tabindex="-1" data-topic>${p.bot?esc(p.name)+' überlegt …':'Weiter an '+esc(p.name)}</h1>
    <p>${p.bot?'Die Computer spielen ihren Zug.':'Gib das Gerät jetzt weiter. Nur '+esc(p.name)+' sollte die nächste Hand sehen.'}</p>
    ${p.bot?'':button('reveal','Meine Hand zeigen '+icon('hand'),'primary')}
    ${scoreLine()}
    ${v.log.length?`<p>${esc(describe(v.log.at(-1)))}</p>`:''}
  </section>`;
}
let showingTable=false;
function defaultDraft(v){
  return {tag:room.tag(view),rows:structuredClone(v.table),selected:[],back:[],ahead:[],dirty:false};
}
function restoredDraft(v){
  const d=room.r.draft, base=defaultDraft(v);
  if(!d||d.tag!==base.tag||!Array.isArray(d.rows)||!Array.isArray(d.selected))return base;
  const allowed=new Set([...v.table.flat(),...v.hand]);
  const reasonable=rs=>Array.isArray(rs)&&rs.every(r=>Array.isArray(r)&&r.length&&r.every(id=>allowed.has(id)))&&
    new Set(rs.flat()).size===rs.flat().length&&v.table.flat().every(id=>rs.flat().includes(id));
  if(!reasonable(d.rows)||!Array.isArray(d.ahead)||!Array.isArray(d.back)||![...d.back,...d.ahead].every(reasonable))return base;
  return {...structuredClone(d),selected:d.selected.filter(id=>allowed.has(id)),dirty:JSON.stringify(d.rows)!==JSON.stringify(v.table)};
}
function redrawBoard(){
  const movement=Motion.remember();
  const v=view.state,on=isTurn();
  const canDraw=on&&!edit?.dirty;
  const last=v.log.at(-1);
  const blocked=room.paused&&!v.win;
  const reason=blocked?room.connecting?'Die Verbindung wird wiederhergestellt.':view.players.filter(p=>!p.online).map(p=>p.name).join(', ')+' offline. Dein Entwurf bleibt erhalten.':'';
  const position=`<div class="turnline">
    <div><h1 data-topic tabindex="-1">${esc(statusText())}</h1>
      <p>${blocked?esc(reason):last?esc(describe(last)):'Leere deine Hand oder sammle 15 Muscheln.'}</p>
    </div>
    ${blocked?button('room',room.host?'Plätze verwalten':'Verbindung','secondary'):v.win?button('score','Zum Ergebnis','primary'):wind()}
  </div>`;
  const row=`<div class="center ${largeTable()?'dense':''}">
      <section class="playmat" tabindex="-1" aria-label="Ausgelegte Kombinationen">
        <div class="table-header"><h2>Tisch <span>· Runde ${Math.floor(v.steps/4)+1}</span></h2>${tableControls(on)}</div>
        ${boardRows(on)}
      </section>${market(canDraw)}
    </div>`;
  const top=`<div class="board">${scoreLine()}${position}${row}${v.win?'':rackControls(on)}</div>`;
  swap('playing',top);
  Motion.settle(movement);
}
function renderRoom() {
  if(!room)return;
  const last=view, before=activeGame;
  view=room.display;
  const v=view?.state;
  const previous=last?.state;
  activeGame=v?room.r.id+'.'+room.tag(view):'';
  const transition=activeGame!==before;
  if(transition){
    if(!sheet.open&&!$('#toast').hidden&&room.saveStatus!=='memory'){
      clearTimeout(toastId);$('#toast').hidden=true;
    }
    edit=null;tip=null;showingTable=false;
    stopAdvice();
    if (modal==='room'||modal==='confirm'&&previous?.win)closeModal(false);
    if(v?.win)Effects.play('win');
    else if(v&&!room.privacy)Effects.play(v.turn===view.seat?'turn':'move');
  }
  if(!v){lobby();return}
  if(!edit&&v.turn===view.seat&&!v.win&&!view.players[view.seat].bot)edit=restoredDraft(v);
  if(room.paused||room.privacy)stopAdvice();
  if(v.win&&!showingTable)swap('finished',resultPanel());
  else if(room.couch&&room.privacy&&!v.win)swap('handover',curtain());
  else redrawBoard();
  if(transition||room.paused)announce((v.log.length?describe(v.log.at(-1))+'. ':'')+statusText());
  if(modal==='room')connectionSheet();
  if(!room.guest&&!room.paused&&!room.obscured&&!v.win&&view.players[v.turn].bot)scheduleBot(v.turn);
}
function historySheet(){
  const logs=view.state.log.slice().reverse();
  showModal('history','Zugverlauf',logs.length?`<ol class="journal">${logs.map(l=>
    `<li><span>${l.step}</span><div>${esc(describe(l,true))}</div></li>`).join('')}</ol>`:
    '<p>Sobald der erste Zug beendet ist, erscheint er hier.</p>');
}
actions.wind=()=>showModal('wind','Windbonus',`<div class="stack">
  <div class="example">${Bay.suits.map((name,i)=>`<span class="wind-mark s${i} ${i===view.state.breeze?'current':''}" title="${name}">${glyph(i)}</span>`).join(icon('go',16))}</div>
  <p>Das aktuelle Symbol ist <strong>${Bay.suits[view.state.breeze]}</strong>. Legst du mindestens einen eigenen Stein mit diesem Symbol, bekommst du eine zusätzliche Muschel.</p>
  <p>Pro Zug gibt es den Bonus einmal. Sterne und neu angeordnete Tischsteine zählen dafür nicht. Nach vier Zügen wechselt der Wind. Bis zum Wechsel sind es noch ${4-view.state.steps%4===1?'ein Zug':(4-view.state.steps%4)+' Züge'}.</p></div>`);
actions.history=historySheet;
actions.rematch=()=>{if(!room.guest&&view.state.win)room.start()};
actions.finalTable=()=>{showingTable=true;redrawBoard()};
actions.score=()=>{showingTable=false;renderRoom()};
actions.reveal=()=>{if(!room.couch||view.players[view.state.turn].bot)return;room.privacy=false;Effects.play('turn');renderRoom()};
actions.sort=()=>{sorting=sorting==='number'?'suit':'number';Shelf.set('sort',sorting);redrawBoard();announce(sorting==='number'?'Nach Zahlen sortiert.':'Nach Symbolen sortiert.')};
