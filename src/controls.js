// All play paths, including drag, hints and keyboard choice, edit the same draft.
function saveEdit(){
  if(!edit||!room||!isTurn())return;
  edit.dirty=JSON.stringify(edit.rows)!==JSON.stringify(view.state.table);
  room.r.draft=edit.dirty||edit.selected.length||edit.ahead.length||edit.back.length?edit:null;
  room.persist();
}
function changed(text=''){
  tip=null;busy=false;
  suggestTask?.cancel();suggestTask=null;
  saveEdit();redrawBoard();
  announce(text||$('#direction')?.textContent||'');
}
function historyStep(rows,msg=''){
  if(JSON.stringify(rows)===JSON.stringify(edit.rows)){
    edit.selected=[];changed('Auswahl aufgehoben.');return;
  }
  edit.back=[...edit.back.slice(-27),edit.rows];
  edit.ahead=[];edit.rows=rows;edit.selected=[];
  Effects.play('drop');
  changed(msg);
}
function pick(id){
  if(!isTurn()||!Bay.isTile(id))return;
  const index=edit.selected.indexOf(id);
  if(index===-1)edit.selected.push(id);
  else edit.selected.splice(index,1);
  Effects.play('pick');
  changed(Bay.label(id)+(index===-1?' gewählt. ':' abgewählt. ')+stones(edit.selected.length)+' markiert.');
}
function place(target,ids=edit?.selected||[]){
  if(!isTurn()||!ids.length)return;
  const rack=target==='hand',fresh=target==='new',n=Number(target);
  if(rack&&!ids.every(id=>view.state.hand.includes(id)&&edit.rows.some(r=>r.includes(id)))){
    notify('Du kannst nur eigene, gerade ausgelegte Steine zurücknehmen.');return;
  }
  if(!fresh&&!rack&&(!edit.rows[n]||ids.every(id=>edit.rows[n].includes(id)))){
    notify('Wähle zusätzlich Steine außerhalb dieser Kombination.');return;
  }
  const next=edit.rows.map(r=>r.filter(id=>!ids.includes(id)));
  if(fresh)next.push([...ids]);
  else if(!rack)next[n].push(...ids);
  if(next.some(a=>a.length>10))return notify('Mehr als zehn Steine passen nicht in eine Reihe.');
  const rows=next.filter(a=>a.length).map(a=>Bay.row(a).ids||a);
  historyStep(rows);
}
actions.tile=el=>pick(+el.dataset.id);
actions.newRow=()=>place('new');
actions.extend=el=>place(el.dataset.index);
actions.sendBack=()=>place('hand');
actions.unselect=()=>{if(isTurn()){edit.selected=[];changed('Auswahl aufgehoben.')}};
actions.undo=()=>{
  if(!isTurn()||!edit.back.length)return;
  edit.ahead.push(edit.rows);edit.rows=edit.back.pop();edit.selected=[];changed('Letzte Änderung zurückgenommen.');
};
actions.redo=()=>{
  if(!isTurn()||!edit.ahead.length)return;
  edit.back.push(edit.rows);edit.rows=edit.ahead.pop();edit.selected=[];changed('Änderung wiederholt.');
};
actions.reset=()=>{if(isTurn())historyStep(structuredClone(view.state.table),'Entwurf zurückgesetzt. Du kannst erneut auslegen oder ziehen.')};
actions.commit=()=>{
  if(!isTurn()||!edit.dirty)return;
  const result=Bay.inspect(view.state,edit.rows);
  if(!result.ok)return notify(result.why,true);
  room.move({type:'place',table:result.table},view.revision);
};
function draw(type,tile){
  if(!isTurn()||edit?.dirty)return;
  Effects.play('bag');
  room.move({type,tile},view.revision);
}
actions.drawBag=()=>draw('bag');
actions.drawMarket=el=>draw('market',+el.dataset.id);
actions.pass=()=>draw('pass');
function solve(snapshot,done){
  let worker=null,timer,stopped=false;
  const cancel=()=>{
    stopped=true;clearTimeout(timer);
    worker?.terminate();worker=null;
  };
  const finish=result=>{
    if(stopped)return;
    cancel();done(result);
  };
  const fallback=()=>{if(!stopped)finish(Advisor.supply(snapshot))};
  try{
    const code=$('#rules').textContent+'\n'+$('#advisor').textContent+
      '\nself.onmessage=e=>self.postMessage(Advisor.suggest(e.data));';
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    try{ worker=new Worker(url) }finally{URL.revokeObjectURL(url)}
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault();fallback()};
    timer=setTimeout(fallback,7200);
    worker.postMessage(snapshot);
  }catch{
    timer=setTimeout(()=>{if(!stopped)try{finish(Advisor.suggest(snapshot))}catch{fallback()}},24);
  }
  return {cancel};
}
function stopAdvice(){
  clearTimeout(botTimer);botTimer=0;moveEpoch++;
  botTask?.cancel();botTask=null;suggestTask?.cancel();suggestTask=null;busy=false;
}
function scheduleBot(seat){
  if(botTask||botTimer||room.guest)return;
  const rev=view.revision,epoch=moveEpoch;
  botTimer=setTimeout(()=>{
    botTimer=0;
    if(epoch!==moveEpoch||room?.paused||room?.guest||room?.table?.state?.turn!==seat)return;
    // The bot sees the same limited information as a human in this seat.
    const v=Bay.view(room.table.state,seat);
    botTask=solve(v,move=>{
      botTask=null;
      if(epoch===moveEpoch&&room&&!room.paused&&view.revision===rev)room.move(move,rev,true);
      else if(room&&room.table?.state&&!room.paused)renderRoom();
    });
  },Shelf.setting('tempo')==='fast'?300:1130);
}
function suggest(){
  if(!isTurn()||busy)return;
  busy=true;
  const active=activeGame;
  redrawBoard();
  suggestTask=solve(view.state,move=>{
    busy=false;suggestTask=null;
    if(!isTurn()||activeGame!==active)return;
    if(move.type==='place'){
      edit.back=[...edit.back.slice(-27),edit.rows];
      edit.ahead=[];edit.rows=move.table;
    }else if(edit.dirty){
      edit.back.push(edit.rows);
      edit.ahead=[];edit.rows=structuredClone(view.state.table);
    }
    edit.selected=[];tip=move;
    saveEdit();redrawBoard();
    const text=$('#direction')?.textContent||'Vorschlag bereit.';
    announce(text);
    // Keep the suggestion beside its target and out of the way of the hand.
    const placing=move.type==='place';
    const target=placing?$('.decision'):$('.market');
    const r=target?.getBoundingClientRect();
    if(r&&!sheet.open&&(r.top<0||r.bottom>innerHeight))jumpTo(placing?'rack':'market');
  });
}
actions.hint=()=>{
  if(edit?.dirty)return confirmBox('Neuen Vorschlag anzeigen?','Der Tipp startet beim letzten bestätigten Stand. Mit „Rückgängig“ erhältst du deinen Entwurf zurück.','Tipp zeigen',suggest);
  suggest();
};

let suppressClick=0;
function endDrag(){
  if(!drag)return;
  clearInterval(drag.scroller);
  if(drag.node.hasPointerCapture?.(drag.pointer))drag.node.releasePointerCapture(drag.pointer);
  drag.hot?.classList.remove('hot','fits');
  for(const n of $$('.lift'))n.classList.remove('lift');
  $('#ghost').hidden=true;$('#ghost').replaceChildren();delete $('#ghost').dataset.hint;
  document.body.classList.remove('dragging');
  drag=null;
}
function dropHint(node){
  const dest=node?.dataset.drop, ids=drag.ids;
  if(dest==null)return 'Abbrechen';
  if(dest==='hand'){
    return ids.every(id=>view.state.hand.includes(id)&&edit.rows.some(r=>r.includes(id)))?'Zur Hand':'Nicht möglich';
  }
  const row=dest==='new'?[]:edit.rows[dest];
  if(ids.every(id=>row.includes(id)))return 'Hier abgelegt';
  const next=[...row,...ids.filter(id=>!row.includes(id))];
  const result=Bay.row(next);
  if(result.ok)node.classList.add('fits');
  return result.ok?result.kind+' ✓':next.length<3?'Noch '+(3-next.length):'Prüfen';
}
function targetAt(x,y){
  if(!drag?.live)return;
  const ghost=$('#ghost');
  const left=Math.max(24,Math.min(innerWidth-drag.width-24,x-drag.dx));
  ghost.style.transform='translate3d('+left+'px,'+(y-drag.dy)+'px,0)';
  ghost.classList.toggle('low',y-drag.dy<55);
  const node=document.elementFromPoint(x,y)?.closest('[data-drop]')||null;
  if(node!==drag.hot||!ghost.dataset.hint){
    drag.hot?.classList.remove('hot','fits');node?.classList.add('hot');drag.hot=node;
    ghost.dataset.hint=dropHint(node);
    ghost.classList.toggle('fit',!!node?.classList.contains('fits'));
  }
  drag.x=x;drag.y=y;
}
function follow(){
  if(!drag?.live)return;
  const b=innerHeight;
  const speed=drag.y<60?-12:drag.y>b-60?12:0;
  if(speed){window.scrollBy(0,speed);targetAt(drag.x,drag.y)}
}
function tileKey(e){
  const node=e.target.closest('button[data-do="tile"]');
  if(!node||e.ctrlKey||e.altKey||e.metaKey||!isTurn())return;
  if(e.shiftKey&&e.key==='Enter'&&edit.selected.length){
    e.preventDefault();
    if(!e.repeat)place('new');
    return;
  }
  if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const tiles=$$('button[data-do="tile"]',node.closest('.hand,.board-rows'));
  let next;
  if(e.key==='Home'||e.key==='End')next=tiles.at(e.key==='Home'?0:-1);
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')next=tiles[tiles.indexOf(node)+(e.key==='ArrowRight'?1:-1)];
  else{
    const anchor=node.getBoundingClientRect(),sign=e.key==='ArrowUp'?-1:1;
    let best=Infinity;
    for(const tile of tiles){
      const r=tile.getBoundingClientRect(),dy=(r.top-anchor.top)*sign;
      if(dy<anchor.height*.5)continue;
      const distance=dy+Math.abs(r.left-anchor.left)*.35;
      if(distance<best){best=distance;next=tile}
    }
  }
  next?.focus();
}
stage.addEventListener('pointerdown',e=>{
  if(drag||!isTurn()||e.button!==0||!e.isPrimary||sheet.open)return;
  const node=e.target.closest('button[data-do="tile"]');
  if(!node)return;
  const bounds=node.getBoundingClientRect();
  const id=Number(node.dataset.id);
  drag={id,node,pointer:e.pointerId,x:e.clientX,y:e.clientY,
    dx:e.clientX-bounds.left,dy:e.clientY-bounds.top,
    ids:edit.selected.includes(id)?[...edit.selected]:[id],live:false,hot:null};
  // Keep the initiating element in place until pointerup. A tap remains a click.
  node.setPointerCapture?.(e.pointerId);
});
stage.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  if(!drag.live&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<(e.pointerType==='touch'?10:5))return;
  if(!drag.live){
    drag.live=true;
    Effects.play('pick');
    const ghost=$('#ghost');
    ghost.innerHTML=face(drag.id)+(drag.ids.length>1?'<b>'+drag.ids.length+'</b>':'');
    ghost.hidden=false;drag.width=ghost.offsetWidth;document.body.classList.add('dragging');
    for(const id of drag.ids)$('[data-do="tile"][data-id="'+id+'"]')?.classList.add('lift');
    drag.scroller=setInterval(follow,22);
  }
  targetAt(e.clientX,e.clientY);
});
stage.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const live=drag.live, ids=drag.ids;
  if(live)targetAt(e.clientX,e.clientY);
  const target=drag.hot?.dataset.drop;
  endDrag();
  if(live){
    e.preventDefault();suppressClick=performance.now()+240;
    if(target!=null)place(target,ids);
    else notify('Ziehe auf den Tisch oder tippe erst den Stein und dann das Ziel an.');
  }
});
stage.addEventListener('pointercancel',e=>{if(drag?.pointer===e.pointerId)endDrag()});
stage.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)endDrag()});
window.addEventListener('blur',endDrag);
