// Take this before inserting names, URL fragments, tickets, drafts or browser results.
const cleanDocument='<!doctype html>\n'+document.documentElement.outerHTML;
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const stage=$('#stage'), head=$('#head'), foot=$('#foot'), sheet=$('#sheet');
const esc=x=>String(x??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const glyphs=['sun','wave','leaf','flower','star'];
const icon=(name,size=21)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
const glyph=c=>icon(glyphs[c],20);
const project=`<a class="circle github" href="https://github.com/GodModeAI2025/mosaikbucht" aria-label="Mosaikbucht auf GitHub (neuer Tab)" title="Projekt auf GitHub" target="_blank" rel="noopener noreferrer">%%github%%</a>`;
const button=(act,content,cls='',attrs='')=>`<button type="button" class="${cls}" data-do="${act}" ${attrs}>${content}</button>`;
const round=(act,img,title,attrs='',cls='')=>button(act,icon(img),'circle '+cls,`title="${esc(title)}" aria-label="${esc(title)}" ${attrs}`);
const disable=(reason)=>reason?'disabled title="'+esc(reason)+'"':'';
const field=(label,id,text='',extra='')=>`<label class="field"><span>${esc(label)}</span><input id="${id}" name="${id}" value="${esc(text)}" maxlength="20" required autocomplete="off" ${extra}></label>`;
const titleList=(t,c)=>t+' '+(t===1?c:c+'n');
const shells=t=>titleList(t,'Muschel');
const stones=n=>n+' '+(n===1?'Stein':'Steine');
const storedText={both:'Lokal gesichert',local:'Im Browserspeicher',db:'In IndexedDB gesichert',pending:'Sichere …',memory:'Nur im Arbeitsspeicher'};
let room=null,view=null,scene='',modal='',restoreButton=null,restoreKey='',activeGame='',saves=[],toastId,saveEpoch=0;
let edit=null,drag=null,confirmAction=null,starting=false,tip=null;
let botTimer=0,botTask=null,suggestTask=null,busy=false,moveEpoch=0;
let sorting=Shelf.setting('sort')==='number'?'number':'suit';
const actions=Object.create(null), forms=Object.create(null);
const invited=location.hash.includes('raum=')?location.hash:'';
function announce(text,alert=false){
  const node=alert?$('#alerts'):$('#voice');
  if(node.textContent!==text)node.textContent=text;
}
function notify(text,alert=false){
  clearTimeout(toastId);
  const el=sheet.open?$('#inside'):$('#toast');
  if(!el)return;
  el.textContent=text;
  el.hidden=false;
  if(!sheet.open)announce(text,alert);
  toastId=setTimeout(()=>{el.hidden=true},4100);
}
function download(name,data,type='text/plain;charset=utf-8'){
  const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),20000);
}
async function copyText(str,node){
  let ok=false;
  try {await navigator.clipboard.writeText(str);ok=true}catch{}
  if(!ok&&node){node.focus();node.select();try{ok=document.execCommand('copy')}catch{}}
  notify(ok?'Kopiert.':node?'Der Text ist markiert. Wähle „Kopieren“.':'Bitte markiere und kopiere den Text manuell.');
}
function focusPart(node,scroll=false){
  if(node?.isConnected&&!node.disabled){
    node.focus({preventScroll:!scroll});
    if(scroll)node.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}
function targetKey(el=document.activeElement){
  if(!el?.dataset?.do)return '';
  const d=el.dataset;
  return [d.do,d.id||'',d.index||'',d.kind||''].join('|');
}
function findTarget(key,root=document){
  return key&&$$('[data-do]',root).find(e=>targetKey(e)===key&&!e.disabled);
}
function showModal(id,title,content,{wide=false,first=''}={}) {
  if(!sheet.open){
    restoreButton=document.activeElement;
    restoreKey=targetKey();
  }
  $('#toast').hidden=true;
  modal=id;
  sheet.className=wide?'wide':'';
  sheet.innerHTML=`<div class="sheet-top"><h2 id="sheetTitle" tabindex="-1">${esc(title)}</h2>${round('close','close','Schließen')}</div>
    <div class="sheet-body">${content}</div><div id="inside" role="status" hidden></div>`;
  if(!sheet.open)sheet.showModal();
  $('.sheet-body',sheet).scrollTop=0;
  focusPart(first?$(first,sheet):$('#sheetTitle'));
}
function closeModal(restore=true){
  if(!sheet.open)return;
  sheet.close();sheet.replaceChildren();modal='';
  confirmAction=null;
  if(restore)focusPart(restoreButton?.isConnected&&!restoreButton.disabled?restoreButton:findTarget(restoreKey)||stage);
  restoreKey='';restoreButton=null;
}
function confirmBox(title,body,label,action,danger=false) {
  confirmAction=action;
  showModal('confirm',title,`<p>${esc(body)}</p><div class="end"><button type="button" data-do="close" class="secondary">Abbrechen</button>
    ${button('confirm',esc(label),danger?'danger':'primary')}</div>`,{first:'button.secondary'});
}
function updateBar(){
  const snd=round('sound',Effects.sound?'audio':'muted',Effects.sound?'Ton ausschalten':'Ton einschalten',
    Effects.audioOK?`aria-pressed="${Effects.sound}"`:'disabled aria-description="Web Audio fehlt"');
  const help=button('rules',icon('book')+'<span>Spielregeln</span>','nav-link','aria-label="Spielregeln"');
  const extra=round('more','more','Weitere Optionen');
  const motion=Effects.auto?'':round('motion',Effects.on()?'pause':'play',Effects.on()?'Animation anhalten':'Animation starten');
  const home=button('leave',icon('back')+'<span>Menü</span>','nav-link','aria-label="Zurück zum Menü"');
  head.innerHTML=scene==='welcome'
    ?`<div class="nav-group">${help}${saves.length?button('shelf',icon('history')+'<span>Partien</span>','nav-link','aria-label="Gespeicherte Partien"'):''}</div>
      <div class="nav-group">${motion}${snd}${project}${extra}</div>`
    :`<div class="nav-group">${home}<span class="brand">Mosaikbucht</span></div>
      <div class="nav-group">${room?.network&&view?.state?round('room','people','Plätze und Verbindung'):''}${view?.state?round('history','history','Zugverlauf'):''}${help}${snd}${extra}</div>`;
  foot.innerHTML=scene==='welcome'?
    [button('check',icon('screen',18)+'Browser testen'),button('webmcp','WebMCP'),button('offline',icon('download',17)+'Offline speichern'),button('sources','Quellen & Lizenzen')].join('')
    :`<button id="safety" data-do="storage" type="button">${icon('save',16)}<span>${storedText[room?.saveStatus]||''}</span></button>${button('check','Browsertest')}${button('sources','Lizenzen')}${project}`;
}
function safety(status){
  const s=$('#safety');
  if(s){s.classList.toggle('warn',status==='memory');$('span',s).textContent=storedText[status]}
  if(status==='memory')notify('Speichern nicht möglich. Lass den Tab geöffnet.',true);
  if(modal==='storage')storageText();
}
function swap(next,html,{focus=false}={}){
  const previous=document.activeElement, key=targetKey(previous);
  const changed=scene!==next;
  scene=next;document.body.dataset.screen=scene;
  if(!sheet.open&&previous&&previous.matches('button:focus-visible'))focus=true;
  endDrag();
  stage.innerHTML=html;
  updateBar();
  Effects.sync();
  safety(room?.saveStatus);
  if(changed)window.scrollTo(0,0);
  if(!sheet.open){
    const same=!changed&&findTarget(key);
    if(same)focusPart(same,focus);
    else if(focus||changed&&next!=='welcome')focusPart($('[data-topic]',stage)||stage);
  }
}
function cleanup(){
  saveEpoch++;
  closeModal(false);
  stopAdvice();endDrag();
  clearTimeout(toastId);$('#toast').hidden=true;
  room?.close();room=null;view=null;edit=null;tip=null;activeGame='';
  $('#alerts').textContent='';$('#voice').textContent='';
}
async function enter(r,turn=[],resume=false) {
  if(starting||room)return;
  starting=true;
  const active=new Room(r,{
    change:()=>{if(room===active)renderRoom()},
    notice:msg=>notify(msg,true),
    connection:msg=>{
      for(const node of $$('[data-status]'))node.textContent=msg;
      if(!sheet.open&&scene==='lobby')announce(msg);
    },
    saved:safety
  });
  room=active;
  try {
    const error=await active.open(turn,resume);
    if(error){room=null;notify(error,true);return}
    closeModal(false);saveEpoch++;
    if(location.hash.includes('raum='))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    focusPart($('[data-topic]',stage)||stage);
  }catch{
    cleanup();await welcome();notify('Dieser Tisch konnte nicht geöffnet werden. Prüfe deinen Browserspeicher.',true);
  }finally{starting=false}
}
function leave(){
  if(!room)return;
  if(!view?.state&&!room.ready&&!view)return actions.exit();
  const body=room.saveStatus==='memory'?'Diese Partie ist nur im Arbeitsspeicher. Wenn du gehst, geht sie verloren.':
    room.host?'Alle Mitspielenden pausieren. Öffne später die gespeicherte Partie. Im Relay-Modus musst du den neuen Link teilen.':
    room.guest?'Dein Platz bleibt beim Host reserviert. Du kannst im selben Browser wieder beitreten, solange der Host ihn freihält.':
    'Du kannst die Partie später im selben Browser unter „Partien“ fortsetzen.';
  confirmBox('Zurück zum Menü?',body,'Zum Menü',actions.exit,room.saveStatus==='memory');
}
actions.exit=async()=>{cleanup();await welcome();focusPart($('#welcome-title'))};
actions.leave=leave;
actions.close=()=>closeModal();
actions.confirm=()=>{const fn=confirmAction;closeModal();return fn?.()};
actions.sound=()=>{Effects.toggleSound();updateBar();focusPart($('[data-do="sound"]',head));notify(Effects.sound?'Ton eingeschaltet':'Ton ausgeschaltet')};
actions.motion=()=>{Effects.toggleMotion();updateBar();focusPart($('[data-do="motion"]',head))};
actions.offline=()=>{download('Mosaikbucht.html',cleanDocument,'text/html;charset=utf-8');notify('Die Spieldatei enthält keine gespeicherten Partien.')};
actions.full=async()=>{
  // The new fullscreen layer can cover an existing modal in WebKit. Close it
  // synchronously, while the originating button still supplies user activation.
  closeModal();
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{notify('Vollbild ist in diesem Fenster nicht verfügbar.')}
};
document.addEventListener('fullscreenchange',()=>{
  // A delayed event may arrive between keydown and keyup on the next press.
  // Keep the focused button mounted and leave the user's scroll position alone.
  const label=modal==='more'&&$('[data-do="full"] > span',sheet);
  if(label)label.textContent=document.fullscreenElement?'Vollbild beenden':'Vollbild';
});
