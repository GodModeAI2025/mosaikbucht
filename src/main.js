// Event handlers are registered exactly once, including for dynamically created controls.
function safeRun(op) {
  try {
    const p=op();
    if(p&&typeof p.catch==='function')p.catch(()=>notify('Das hat nicht geklappt. Prüfe deinen Spielstand und versuche es erneut.',true));
  }catch{notify('Der Vorgang konnte nicht abgeschlossen werden.',true)}
}
// A real new press must never be swallowed by the previous drag’s synthetic click.
document.addEventListener('pointerdown',()=>{suppressClick=0;Effects.arm()},{passive:true,capture:true});
document.addEventListener('click',e=>{
  if(e.detail&&performance.now()<suppressClick){e.preventDefault();suppressClick=0;return}
  const el=e.target.closest('button[data-do]');
  if(!el||el.disabled||!el.isConnected||sheet.open&&!sheet.contains(el))return;
  const fn=actions[el.dataset.do];
  if(fn){
    if(!sheet.open&&document.activeElement!==el)el.focus({preventScroll:true});
    safeRun(()=>fn(el));
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const fn=forms[e.target.id];
  if(fn)safeRun(()=>fn(e.target));
});
document.addEventListener('keydown',e=>{
  if(!e.repeat&&['Enter',' '].includes(e.key))Effects.arm();
  if(sheet.open||!room||e.isComposing)return;
  if(drag&&e.key!=='Escape')return;
  if(e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();return}
  if(e.key==='Escape'){
    if(drag){endDrag();e.preventDefault()}
    else if(edit?.selected.length){actions.unselect();e.preventDefault()}
    else if(document.fullscreenElement)return;
  }else if(isTurn()&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();
    e.shiftKey?actions.redo():actions.undo();
  }else tileKey(e);
});
sheet.addEventListener('cancel',e=>{e.preventDefault();closeModal()});
let hitOutside=false;
function outside(e){
  const b=sheet.getBoundingClientRect();
  return e.target===sheet&&(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom);
}
sheet.addEventListener('pointerdown',e=>{hitOutside=outside(e)});
sheet.addEventListener('click',e=>{if(hitOutside&&outside(e)&&!$('form',sheet))closeModal()});
document.addEventListener('motion-setting',()=>{if(scene)updateBar()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&room?.couch&&!room.privacy){closeModal(false);room.protect()}
});
window.addEventListener('storage',e=>{
  if(!room&&!sheet.open&&e.key?.startsWith('gm25.mosaikbucht.1.state.'))welcome();
});
window.addEventListener('pagehide',event=>{
  if(!room)return;
  if(event.persisted){stopAdvice();room.close()}
  else room.close();
});
window.addEventListener('pageshow',event=>{
  if(event.persisted){cleanup();welcome()}
});
function showInvite(){
  const raw=location.hash;
  const parsed=parseCode(raw);
  if(!raw.includes('raum='))return;
  if(!parsed)return notify('Die Einladung ist unvollständig. Bitte den Host um den vollständigen Link.',true);
  const connect=async()=>{if(room){cleanup();await welcome()}connectSheet(false,parsed.code)};
  if(room)confirmBox('Den Tisch wechseln?','Die aktuelle Partie bleibt gespeichert. Danach kannst du die neue Einladung öffnen.','Einladung öffnen',connect);
  else connect();
}
window.addEventListener('hashchange',showInvite);
async function boot(){
  if(!window.structuredClone||!window.TextEncoder||!globalThis.crypto?.getRandomValues||!sheet.showModal||!Array.prototype.at) {
    document.body.dataset.screen='welcome';
    stage.innerHTML='<section class="welcome-inner">'+sceneTitle()+'<p>Dein Browser unterstützt noch nicht alle Spielfunktionen. Öffne das Spiel in einem aktuellen Browser.</p>'+project+'</section>';
    return;
  }
  $('#ceramics').innerHTML=[14,15,16].map((id,i)=>'<div class="showpiece tile-'+i+'">'+face(id)+'</div>').join('');
  drawWelcome();
  webMCP();
  const epoch=++saveEpoch;
  saves=await Shelf.list();
  if(epoch!==saveEpoch||room)return;
  if(!sheet.open&&saves.length)drawWelcome();
  if(invited&&!sheet.open)showInvite();
}
boot();
