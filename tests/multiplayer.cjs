'use strict';
const {prepare,rotation}=require('./rotation.cjs');
// Four real browser sessions, not four tabs sharing storage. Only the local
// signalling directory is simulated in local mode, all data uses real WebRTC.
const {assert,url,launch,params,open,click,a,ready,viewport,report,controls,issues,clean,out}=require('./base.cjs');
const {PNG}=require('pngjs'), jsQR=require('jsqr');
const broker=new Map();
const mode=process.env.NET||'local';
const count=Number(process.env.PEOPLE||4);
const engines=(process.env.ENGINES||'chromium').split(',');
let relay=mode==='relay';
const extended=!!process.env.EXTENDED;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const people=['Ada','Theo','Kim','Karl','Nora'];
const clients=[],players=[],browsers={};
let phase='Öffnen';
const step=(name,data)=>{phase=name;report(name,data);console.log(name)};
const until=(pg,f,arg,timeout=32000)=>pg.waitForFunction(f,arg,{timeout});
const all=(f,arg,timeout)=>Promise.all(players.map(pg=>until(pg,f,arg,timeout)));
async function setup(i){
  const engine=engines[i%engines.length];
  const browser=browsers[engine] ||= await launch(engine);
  const w=Number(process.env.WIDTH)||(i%2===1?390:1340),mobile=w<600;
  const ctx=await browser.newContext(params(w,mobile?w===320?640:844:920,mobile?'dark':'light',mobile,i%3===0));
  if(mode==='local'){
    await ctx.routeWebSocket(/^wss:\/\/0\.peerjs\.com\//,ws=>{
      const id=new URL(ws.url()).searchParams.get('id');broker.set(id,ws);
      ws.onClose(()=>{if(broker.get(id)===ws)broker.delete(id)});
      ws.onMessage(data=>{
        const packet=JSON.parse(data);
        if(['OFFER','ANSWER','CANDIDATE'].includes(packet.type))broker.get(packet.dst)?.send(JSON.stringify({...packet,src:id}));
      });
      ws.send(JSON.stringify({type:'OPEN'}));
    });
    await ctx.addInitScript(()=>{
      const Engine=window.RTCPeerConnection;
      window.RTCPeerConnection=class extends Engine{constructor(){super({iceServers:[]})}};
    });
  }
  clients.push(ctx);return ctx;
}
async function tab(ctx,link=''){
  const pg=await open(ctx,url+link,{online:mode!=='local'});
  // Observe the *received* payload before the application's read-side validation.
  await pg.evaluate(()=>{
    // Keep synthetic invites out of the system clipboard, compare each write in memory.
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async str=>{window.qaClipboard=str}},configurable:true});
    const fromHost=Room.prototype.fromHost;
    window.envelopes={n:0,private:false};
    Room.prototype.fromHost=function(packet){
      if(packet.op==='view'){
        window.envelopes.n++;
        const raw=JSON.stringify(packet);
        if(/"(hands|pool|ticket|draft|key|code|turnpass)"\s*:/.test(raw))window.envelopes.private=true;
      }
      return fromHost.call(this,packet);
    };
  });
  return pg;
}
async function submit(pg){
  const button=pg.locator('#network button[type="submit"]');
  assert.ok(await button.isEnabled());
  if(await pg.evaluate(()=>navigator.maxTouchPoints>0))await button.tap();else await button.click();
  report('Raumformular abgesendet');
}
async function join(pg,i,code,name=people[i]){
  if(code){
    await click(pg,'guest');await ready(pg,'#network');await pg.fill('#code',code);
  }else await ready(pg,'#network');
  await pg.fill('#nickname',name);await submit(pg);
}
async function linkCheck(host){
  await until(host,()=>!!document.getElementById('room-code'),null,45000);
  const code=await host.locator('#room-code').inputValue(),url=await host.locator('#room-link').inputValue();
  assert.ok(url==='https://godmodeai2025.github.io/mosaikbucht/#raum='+code);
  assert.ok(/^MB-[A-Z2-9]{4}(-[A-Z2-9]{4}){2}(-[0-9a-f]{64})?$/.test(code));
  assert.equal(code.length>24,relay);
  const qr=await host.locator('.qr svg').screenshot();
  report('QR-Größe',{width:PNG.sync.read(qr).width});
  const img=PNG.sync.read(qr);
  const result=jsQR(new Uint8ClampedArray(img.data),img.width,img.height);
  assert.ok(result?.data===url,'QR-Code nicht lesbar');
  await click(host,'copyCode');
  await until(host,()=>window.qaClipboard===document.querySelector('#room-code').value);
  const copied=await host.locator('#toast').innerText();
  assert.match(copied,/Kopiert|markiert/);
  await click(host,'copyInvite');
  await until(host,()=>window.qaClipboard===document.querySelector('#room-link').value);
  assert.match(await host.locator('#toast').innerText(),/Kopiert|markiert/);
  report('Einladung',{qr:true,code:true,link:true});
  return {code,url};
}
async function verify(game,steps){
  await all(([n,g,s])=>view?.state?.game===g&&view?.state?.steps===s&&view.players.filter(p=>!p.bot).length===n&&view.players.every(p=>p.online)&&!room.paused&&!room.sending,[players.length,game,steps]);
  const host=players[0];
  const expected=await host.evaluate(n=>Array.from({length:n},(_,i)=>room.localView(i)),players.length);
  assert.ok(await host.evaluate(()=>Bay.valid(room.table.state)));
  for(let i=0;i<players.length;i++){
    const pg=players[i];
    const current=await pg.evaluate(()=>({v:view,from:window.envelopes,hostCopy:!!room.table,seat:view.seat,hands:[...document.querySelectorAll('[data-zone=rack]')].map(e=>Number(e.dataset.id))}));
    assert.equal(current.seat,i);assert.equal(current.hostCopy,i===0);
    assert.ok(!current.from.private&&(!i||current.from.n>0));
    assert.deepEqual(current.v,expected[i]);
    if(!current.v.state.win)assert.deepEqual(current.hands.sort((a,b)=>a-b),[...expected[i].state.hand].sort((a,b)=>a-b));
    if(i>0)assert.ok(await pg.evaluate(async()=>{
      const record=(await Shelf.list()).find(r=>r.id===room.r.id);
      return record&&!record.table&&!record.hands&&!record.state&&!!record.ticket;
    }));
  }
  report('Identischer öffentlicher Stand und je eine private Hand',{players:players.length,game,steps,seat:expected[0].state.turn});
}
async function checkView(pg,part){
  const size=await viewport(pg);
  if(size.overflow.length||size.short.length||size.overlay.length||size.total>size.width+1||size.names.length){
    report('Abweichung',{part,overflow:size.overflow.map(x=>x.label),short:size.short.map(x=>x.label),overlay:size.overlay.map(x=>x.label),width:size.width,total:size.total});
    throw Error('Ansicht '+part);
  }
  report('Ansicht',{part,width:size.width});
}
async function main(){
  step('Mehrspieler',{mode,engines,people:count,extended});
  const host=await tab(await setup(0));players.push(host);
  await click(host,'more');await click(host,'tempo','','#sheet');await click(host,'close','','#sheet');
  await click(host,'host');await ready(host,'#network');
  await host.fill('#nickname',people[0]);
  if(relay)await host.locator('#network .seg label').nth(1).click();
  await submit(host);
  step('Raum und Einladung');
  let invitation=await linkCheck(host);
  if(process.env.SWITCH)invitation=await switchLobby(host,invitation);
  assert.ok(await host.locator(a('start')).isDisabled());
  await checkView(host,'Gastgeber ohne Gäste');
  for(let i=1;i<count;i++){
    step('Platz '+(i+1),{method:i===1?'Link':i===2?'Code':'Link im Codefeld'});
    const ctx=await setup(i);
    const pg=await tab(ctx,i===1?'#raum='+invitation.code:'');
    if(i===1){
      assert.ok(await pg.locator('#code').inputValue()===invitation.code);
      await join(pg,i,null);
    }else await join(pg,i,i===2?invitation.code.toLowerCase().replaceAll('-',' '):invitation.url);
    players.push(pg);
    await all(n=>view?.players?.length===n&&view.players.every(p=>p.online),i+1);
    assert.ok(await pg.evaluate(()=>!location.hash));
    assert.ok(await host.locator(a('start')).isEnabled());
    await checkView(pg,'Gast '+i);
  }
  if(extended&&count===4)await fifth(invitation);
  if(await host.locator('.see-seats').isVisible()){
    assert.ok((await host.locator('.see-seats').innerText()).includes(count+' von 4 da'));
    await click(host,'jump','[data-index="seats"]');
    assert.ok(await host.evaluate(()=>{
      const el=document.querySelector('#seats-title'),r=el.getBoundingClientRect();
      return el===document.activeElement&&r.top>=0&&r.bottom<innerHeight;
    }));
    report('Platzliste fokussiert',{count});
  }
  await checkView(host,'Gastgeber mit Gästen');
  step('Partie starten');
  // Recovery and migration need an ongoing match after the opening round.
  if((extended||process.env.MIGRATE)&&count<4)await prepare(host,137);
  await click(host,'start');await verify(1,0);
  assert.equal(await host.evaluate(()=>view.players.filter(p=>p.bot).length),4-count);
  for(const [i,p] of players.entries()){
    await checkView(p,'Platz '+(i+1));
    if(i>0)assert.ok(await p.locator(a('drawBag')).isDisabled());
    await click(p,'room','','#head');await ready(p,'#sheet','Plätze und Verbindung');
    assert.equal(await p.locator('#sheet .seating li').count(),4);
    if(i)assert.equal(await p.locator('#sheet #room-code').count(),0);
    await click(p,'close','','#sheet');
  }
  if(extended)await rejected();
  for(let i=0;i<count;i++){
    step('Zug an Platz '+(i+1));
    const pg=players[i],market=i%2===0;
    const picked=await host.evaluate(m=>m?room.table.state.market[1]:room.table.state.pool.at(-1),market);
    if(market)await click(pg,'drawMarket','[data-id="'+picked+'"]');else await click(pg,'drawBag');
    const end=i===count-1?await rotation(host):null;
    if(end&&(extended||process.env.MIGRATE))assert.ok(!end.win);
    await verify(1,end?end.steps:i+1);
    assert.ok(await pg.evaluate(n=>view.state.hand.includes(n),picked));
  }
  if(process.env.MIGRATE)await migrate(invitation);
  if(extended)await recover(invitation);
  if(!extended||process.env.FINISH)await finishGame();
  assert.deepEqual(issues,[]);
  step('Abgeschlossen',{mode,people:count});
}
async function finishGame(){
  step('Vollständige Partie');
  for(let i=0;i<70;i++){
    await until(players[0],()=>view.state.win||!view.players[view.state.turn].bot);
    const next=await players[0].evaluate(()=>({win:view.state.win,seat:view.state.turn,step:view.state.steps}));
    await verify(1,next.step);
    if(next.win){
      for(const [i,p] of players.entries()){
        await ready(p,'.results');assert.equal(await p.locator(a('rematch')).count(),i?0:1);
        await click(p,'finalTable');await ready(p,a('score'));await click(p,'score');await ready(p,'.results');
      }
      report('Endstand',{step:next.step,winners:next.win.seats,reason:next.win.why});
      await click(players[0],'rematch');
      await verify(2,0);
      assert.equal(await players[1].evaluate(()=>view.state.turn),1);
      return;
    }
    const pg=players[next.seat];
    await click(pg,'hint','','.decision');
    await until(pg,()=>tip&&!busy);
    const move=await pg.evaluate(()=>({type:tip.type,id:tip.tile}));
    const k={place:'commit',bag:'drawBag',pass:'pass',market:'drawMarket'}[move.type];
    await click(pg,k,move.type==='market'?'[data-id="'+move.id+'"]':'');
    await all(step=>view?.state?.steps>step,next.step);
  }
  throw Error('Keine Entscheidung');
}
async function finish(){
  try{await main()}
  catch(e){
    for(const [i,p] of players.entries()){
      if(p.isClosed())continue;
      try{report('Diagnose',{seat:i,...await p.evaluate(()=>({phase:scene,connecting:room?.connecting,error:!!room?.linkError,ready:room?.ready,players:view?.players?.length,turn:view?.state?.turn,step:view?.state?.steps,storage:room?.saveStatus,info:room?.info?.slice(0,100)}))})}catch{}
    }
    console.error(phase,clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4));process.exitCode=1;
  }finally{
    await Promise.all(Object.values(browsers).map(b=>b.close()));
    out('multiplayer');
  }
}
finish();
async function fifth(invitation){
  const spare=await tab(await setup(4));
  await join(spare,4,invitation.code);
  await ready(spare,'[data-status]','vier Personen');
  assert.equal(await spare.locator('[data-zone]').count(),0);
  await click(spare,'retry');await ready(spare,'[data-status]','vier Personen');
  await click(spare,'newCode');await ready(spare,'#network');
  await spare.fill('#code','MB-');assert.ok(await spare.locator('#network button[type=submit]').isDisabled());
  await spare.fill('#code',invitation.code);await submit(spare);
  await ready(spare,'[data-status]','vier Personen');await click(spare,'exit');await ready(spare,a('solo'));
  assert.equal(await spare.evaluate(async()=>(await Shelf.list()).length),0);
  await spare.close();step('Fünfter Platz abgewiesen, erneuter Versuch und Codewechsel');
}
async function rejected(){
  const guest=players.at(-1),host=players[0],before=await host.evaluate(()=>room.table.revision);
  await guest.evaluate(()=>room.ref.send({op:'move',revision:view.revision,move:{type:'bag'}}));
  await ready(guest,'#toast','am Zug');
  assert.equal(await host.evaluate(()=>room.table.revision),before);
  await guest.evaluate(()=>room.ref.send({op:'move',revision:view.revision-1,move:{type:'bag'}}));
  await ready(guest,'#toast','geändert');
  await verify(1,0);step('Zugfolge und überholte Revision abgewiesen');
}
async function recover(invitation){
  let h=players[0];
  const seat=count-1;
  let g=players[seat];
  const snapshot=async host=>host.evaluate(()=>room.table.state);
  const old=await snapshot(h);
  await click(h,'tile');await click(h,'newRow','[data-drop="new"]');
  const draft=await h.evaluate(()=>edit.rows);
  await until(h,()=>room.saveStatus==='both');
  step('Gast trennt, laufender Entwurf');
  await g.close();
  await until(h,()=>room.paused&&document.querySelector('.turnline').innerText.includes('pausiert'));
  await allExcept(seat,()=>room.paused);
  assert.ok(await h.locator(a('drawBag')).isDisabled());
  await click(h,'room','','.turnline');await click(h,'replace','','#sheet');
  await click(h,'close','.secondary','#sheet');
  assert.ok(await h.evaluate(i=>!view.players[i].bot,seat));
  g=players[seat]=await tab(clients[seat],'#raum='+invitation.code);
  await ready(g,a('ticket'));await click(g,'ticket');await ready(g,'#nickname[readonly]');
  assert.equal(await g.locator('#nickname').inputValue(),people[seat]);await submit(g);
  await all(()=>!room.paused&&view?.state?.steps===4);
  assert.deepEqual(await snapshot(h),old);assert.deepEqual(await h.evaluate(()=>edit.rows),draft);
  step('Nach erneutem Beitritt derselbe Platz und Entwurf');
  if(!relay){
    const crashed=engines[0]==='chromium';
    if(crashed){
      const session=await clients[0].newCDPSession(h);
      const event=h.waitForEvent('crash');
      session.send('Page.crash').catch(()=>{});await event;
    }
    await h.close().catch(()=>{});
    step(crashed?'Host-Tab nach Page.crash geschlossen':'Host-Tab geschlossen');
    h=players[0]=await tab(clients[0]);await ready(h,a('resume'));await click(h,'resume');
    await ready(h,'#sheet','Raum weiterführen');await click(h,'confirm');
    await until(h,()=>room.ready);
    assert.ok(await h.evaluate(v=>room.r.code===v,invitation.code));
    await all(()=>view?.state?.steps===4&&!room.paused&&view.players.every(p=>p.online),null,105000);
    assert.deepEqual(await snapshot(h),old);
    assert.deepEqual(await h.evaluate(()=>edit.rows),draft);
    step('Alle Gäste erneut verbunden, Spielstand und Entwurf identisch');
  }else{
    await h.close();
    for(let i=1;i<count;i++)await players[i].close();
    h=players[0]=await tab(clients[0]);await ready(h,a('resume'));await click(h,'resume');await click(h,'confirm');
    await until(h,()=>room.ready);await click(h,'room','','#head');
    const next=await h.locator('#room-code').inputValue();assert.ok(next!==invitation.code);
    await click(h,'close');
    for(let i=1;i<count;i++){
      const guest=players[i]=await tab(clients[i]);await ready(guest,a('resume'));await click(guest,'resume');
      await ready(guest,'#code');await guest.fill('#code',next);await submit(guest);
    }
    await all(()=>view?.state?.steps===4&&!room.paused&&view.players.every(p=>p.online),null,45000);
    assert.deepEqual(await snapshot(h),old);assert.deepEqual(await h.evaluate(()=>edit.rows),draft);
    step('Relay mit neuem Link und altem Platz, Entwurf wiederhergestellt');
  }
  await click(h,'reset');await verify(1,4);
  await players[seat].close();players.pop();await until(h,()=>room.paused);
  await click(h,'room','','#head');await click(h,'replace','','#sheet');await click(h,'confirm');
  await all(i=>view.players[i].bot&&!room.paused,seat);assert.deepEqual(await snapshot(h),old);
  await verify(1,4);step('Computer übernimmt exakt die alte Hand');
  for(let i=0;i<players.length;i++){
    await click(players[i],'drawBag');
    const end=i===players.length-1?await rotation(h,8):null;
    await verify(1,end?end.steps:5+i);
  }
  step('Nach Ersatz bis zum nächsten Zug der Leitung oder zum Spielende');
}
async function allExcept(i,f){await Promise.all(players.map((pg,k)=>k===i?null:until(pg,f)))}
async function switchLobby(h,prev){
  step('Abbruch beim Wechsel der Verbindungsart');
  await click(h,'switchMode');await ready(h,'#sheet','Relay');await click(h,'close','.secondary','#sheet');
  assert.ok(await h.evaluate(v=>room.r.code===v,prev.code));
  await click(h,'switchMode');await click(h,'confirm');
  relay=!relay;
  await until(h,r=>room.ready&&room.r.relay===r,relay,45000);
  const next=await linkCheck(h);
  assert.ok(next.code!==prev.code&&next.code.slice(0,17)===prev.code.slice(0,17));
  step('Neuer Link nach Wechsel der Verbindungsart',{relay});
  return next;
}
async function migrate(prev){
  step('Wechsel während der Pause');
  const h=players[0],g=players[1],i=players.length-1;
  const before=await h.evaluate(()=>room.table.state);
  await players[i].close();
  await until(h,()=>room.paused);
  await click(h,'room','','.turnline');await click(h,'switchMode','','#sheet');await click(h,'confirm');
  relay=!relay;await until(h,r=>room.ready&&room.r.relay===r,relay,45000);
  await ready(h,'#sheet #room-link');
  const next=await h.locator('#room-link').inputValue();assert.ok(next!==prev.url);
  await click(h,'close');
  for(let n=1;n<players.length;n++){
    if(n===i){
      players[n]=await tab(clients[n]);
      await ready(players[n],a('resume'));await click(players[n],'resume');
    }else{
      const pg=players[n];
      await until(pg,()=>room.connecting,null,90000);
      await click(pg,'room','','#head');await click(pg,'newCode','','#sheet');
    }
    const p=players[n];await ready(p,'#nickname[readonly]');
    assert.equal(await p.locator('#nickname').inputValue(),people[n]);
    await p.fill('#code',next);await submit(p);
  }
  await verify(1,4);
  assert.deepEqual(await h.evaluate(()=>room.table.state),before);
  step('Alle Plätze am neuen Transport erhalten',{relay});
}
