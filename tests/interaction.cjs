'use strict';
const {prepare,rotation}=require('./rotation.cjs');
// Known draws are used for placement and resume exercises. The UI, storage and
// turn pipeline are the release build. Whole games use unmodified randomness.
const {assert,fs,path,url,proof,launch,params,open,click,a,ready,snap,viewport,report,controls,issues,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const widths=(process.env.WIDTHS||'1440,320,390').split(',').map(Number);
const heights={1440:900,320:640,390:844,820:900};
const act=(pg,k,x='')=>click(pg,k,x,'#sheet');
const start=async pg=>{await click(pg,'solo');await ready(pg,'.rack')};
const id=n=>'[data-id="'+n+'"]';
const tile=(pg,n)=>click(pg,'tile',id(n));
const status=pg=>pg.evaluate(()=>({selected:edit?.selected,rows:edit?.rows,dirty:edit?.dirty,step:view.state.steps,seat:view.seat,turn:view.state.turn,sizes:view.state.sizes,game:view.state.game}));
const check=async(pg,expected)=>{
  const s=await status(pg);
  for(const [k,v] of Object.entries(expected))assert.deepEqual(s[k],v,k+' erwartet '+JSON.stringify(v)+' tatsächlich '+JSON.stringify(s[k]));
  report('Spielstand',expected);
};
const escape=async (pg,key)=>{
  await pg.keyboard.press('Escape');
  await pg.waitForFunction(()=>!document.querySelector('#sheet').open);
  if(key)assert.equal(await pg.evaluate(()=>document.activeElement?.dataset.do),key);
  report('Escape',{returnedTo:key});
};
const ending=async pg=>{await click(pg,'leave');await act(pg,'confirm');await ready(pg,a('solo'))};
const sel=async (pg,n)=>{for(const t of n)await tile(pg,t)};
const waitSave=async pg=>pg.waitForFunction(()=>room?.saveStatus==='both');
const actual=async(loc,touch)=>touch?loc.tap():loc.click();
async function disabled(pg,key,prefix=''){
  const loc=pg.locator(prefix+' '+a(key)).first();
  assert.ok(await loc.isVisible(),key+' fehlt');
  assert.ok(await loc.isDisabled(),key+' unerwartet aktiv');
  const before=await status(pg);
  await loc.scrollIntoViewIfNeeded();
  const b=await loc.boundingBox();
  if(await pg.evaluate(()=>navigator.maxTouchPoints>0))await pg.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
  else await pg.mouse.click(b.x+b.width/2,b.y+b.height/2);
  assert.deepEqual(await status(pg),before);
  report('Gesperrt',{action:key});
}
async function knownHand(pg){
  await pg.evaluate(()=>{
    const next=Bay.deal; Bay.deal=(...args)=>{
      Bay.deal=next;
      const game=next(...args);
      const hand=[0,1,2,3,4,14,24,7,9,80];
      const pool=Array.from({length:84},(_,i)=>i).filter(i=>!hand.includes(i));
      let cur=111;
      for(let i=pool.length-1;i>0;i--){const j=(cur=cur*16807%2147483647)%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]]}
      game.hands=[hand,...[1,2,3].map(()=>pool.splice(0,10))];
      game.market=pool.splice(0,3);game.pool=pool;game.breeze=0;
      if(!Bay.valid(game))throw Error('Stapel fehlerhaft');
      return game;
    };
  });
}
async function editing(ctx,pg,label,engine,w){
  const touch=w<600;
  await knownHand(pg);await start(pg);
  await check(pg,{seat:0,turn:0,step:0,sizes:[10,10,10,10],rows:[]});
  assert.equal(await pg.locator('.scoreline li').count(),4);
  assert.deepEqual(await pg.evaluate(()=>view.players.map(p=>p.bot)),[false,true,true,true]);
  await waitSave(pg);await click(pg,'storage');await ready(pg,'#saveStatus','gesichert');await escape(pg,'storage');
  await click(pg,'history');await ready(pg,'#sheet','Sobald');await act(pg,'close');
  await click(pg,'wind');await ready(pg,'#sheet','Windbonus');await escape(pg,'wind');
  for(const k of ['newRow','sendBack','undo','redo','reset','commit'])await disabled(pg,k);
  const names=await pg.locator('.hand button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
  assert.equal(new Set(names).size,10);assert.ok(names.every(n=>n.startsWith('Hand · ')));
  assert.equal(await pg.getByRole('button',{name:/Hand · Sonne 1 · Stein 1$/}).count(),1);
  const order=()=>pg.locator('.hand button').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.id)));
  const before=await order();await click(pg,'sort');assert.notDeepEqual(await order(),before);await click(pg,'sort');assert.deepEqual(await order(),before);
  await tile(pg,1);await check(pg,{selected:[1]});
  await click(pg,'unselect');await check(pg,{selected:[]});
  await tile(pg,1);await pg.keyboard.press('Escape');await check(pg,{selected:[]});
  await tile(pg,1);await tile(pg,1);await check(pg,{selected:[]});
  await sel(pg,[0,1]);await click(pg,'newRow','[data-index="empty"]');
  await check(pg,{rows:[[0,1]],dirty:true});await ready(pg,'#direction.invalid');
  for(const k of ['drawBag','drawMarket','commit','extend'])await disabled(pg,k);
  await tile(pg,2);await click(pg,'extend','[data-index="0"]');await check(pg,{rows:[[0,1,2]],dirty:true});
  await ready(pg,'#direction','+4');await disabled(pg,'sendBack');
  await tile(pg,2);await click(pg,'sendBack');await check(pg,{rows:[[0,1]]});
  await click(pg,'undo');await check(pg,{rows:[[0,1,2]]});await click(pg,'redo');await check(pg,{rows:[[0,1]]});
  await pg.keyboard.press('Control+z');await check(pg,{rows:[[0,1,2]]});
  await pg.keyboard.press('Control+Shift+z');await check(pg,{rows:[[0,1]]});
  await click(pg,'reset');await check(pg,{dirty:false,rows:[]});
  await sel(pg,[4,14,24]);await click(pg,'newRow','[data-drop="new"]');
  await check(pg,{rows:[[4,14,24]]});await sel(pg,[7,80,9]);await click(pg,'newRow');
  await check(pg,{rows:[[4,14,24],[7,80,9]]});
  assert.match(await pg.locator(a('tile',id(80))).getAttribute('aria-label'),/Stern für Sonne 9/);
  await ready(pg,'#direction','+7');
  await sel(pg,[0,1,2]);await click(pg,'newRow','[data-drop="new"]');
  await check(pg,{rows:[[4,14,24],[7,80,9],[0,1,2]]});
  for(const [name,target] of [['market','.market'],['rack','.rack'],['table','.playmat'],['rack','.rack']]){
    await click(pg,'jump','[data-index="'+name+'"]');
    assert.ok(await pg.evaluate(target=>{const el=document.querySelector(target),r=el.getBoundingClientRect();
      return document.activeElement===el&&r.top>=-1&&r.top<innerHeight-100},target));
  }
  await tile(pg,3);await click(pg,'newRow','[data-index="near"]');
  await check(pg,{rows:[[4,14,24],[7,80,9],[0,1,2],[3]]});
  await click(pg,'undo');await click(pg,'undo');
  await check(pg,{rows:[[4,14,24],[7,80,9]]});
  await click(pg,'hint','','.decision');await act(pg,'close','.secondary');
  await check(pg,{rows:[[4,14,24],[7,80,9]]});
  await click(pg,'hint','','.decision');await act(pg,'confirm');
  await pg.waitForFunction(()=>!busy&&tip?.type==='place');await click(pg,'undo');
  await check(pg,{rows:[[4,14,24],[7,80,9]]});
  await click(pg,'reset');await click(pg,'hint','','.empty-table');
  await pg.waitForFunction(()=>!busy&&tip?.type==='place');await click(pg,'reset');
  await pg.locator(a('tile',id(0))).focus();
  await pg.keyboard.press('Enter');await check(pg,{selected:[0]});
  assert.equal(await pg.evaluate(()=>document.activeElement?.dataset.id),'0');
  await pg.keyboard.press('Space');await check(pg,{selected:[]});
  await sel(pg,[2,0,1]);await click(pg,'newRow','[data-drop="new"]');
  await check(pg,{rows:[[0,1,2]]});
  await pg.waitForTimeout(330);
  await snap(pg,label+'-entwurf');report('Entwurf sichtbar',{label,...await viewport(pg)});
  await tile(pg,3);await waitSave(pg);
  // A second tab may inspect the shelf, but cannot take over or delete this game.
  const second=await open(ctx);await ready(second,a('resume'));
  await click(second,'resume');await ready(second,'#toast','Tab');
  assert.equal(await second.locator('.rack').count(),0);
  await click(second,'shelf');await act(second,'erase');await act(second,'confirm');await ready(second,'#toast','Tab');
  assert.equal(await second.evaluate(async()=> (await Shelf.list()).length),1);
  await second.close();await pg.bringToFront();
  let reopened=pg;
  if(engine==='chromium'&&w===1440){
    const cdp=await ctx.newCDPSession(pg);
    const crashed=pg.waitForEvent('crash');
    cdp.send('Page.crash').catch(()=>{});await crashed;await pg.close().catch(()=>{});
    reopened=await open(ctx);report('Renderer gezielt beendet',{label});
  }else await pg.reload();
  pg=reopened;
  await ready(pg,a('resume'));await click(pg,'resume');await ready(pg,'.rack');
  await check(pg,{rows:[[0,1,2]],selected:[3],dirty:true});
  await click(pg,'extend','[data-index="0"]');await check(pg,{rows:[[0,1,2,3]]});
  await click(pg,'commit');await pg.waitForFunction(()=>view?.state?.steps===4&&isTurn(),null,{timeout:20000});
  assert.equal(await pg.evaluate(()=>view.state.scores[0]),5);
  assert.ok(await pg.evaluate(()=>[0,1,2,3].every(t=>view.state.table.flat().includes(t))&&Bay.valid(room.table.state)));
  await check(pg,{turn:0,step:4});await click(pg,'history');assert.equal(await pg.locator('.journal li').count(),4);
  assert.match(await pg.locator('.journal li').last().innerText(),/Windbonus/);await act(pg,'close');
  await tile(pg,0);await disabled(pg,'sendBack');await click(pg,'unselect');
  const bag=await pg.evaluate(()=>room.table.state.pool.at(-1));
  await click(pg,'drawBag');await pg.waitForFunction(()=>view?.state?.steps===8&&isTurn(),null,{timeout:20000});
  assert.ok(await pg.evaluate(n=>view.state.hand.includes(n),bag));
  const top=await pg.evaluate(()=>view.state.market[1]);
  await click(pg,'drawMarket',id(top));await pg.waitForFunction(()=>view?.state?.steps===12&&isTurn(),null,{timeout:20000});
  assert.ok(await pg.evaluate(n=>view.state.hand.includes(n)&&!view.state.market.includes(n)&&Bay.valid(room.table.state),top));
  await click(pg,'leave');await act(pg,'close','.secondary');await check(pg,{step:12});
  await ending(pg);await ready(pg,a('resume'));
  await click(pg,'shelf');await act(pg,'resume');await ready(pg,'.rack');await check(pg,{step:12});
  await ending(pg);await click(pg,'shelf');await act(pg,'erase');await act(pg,'close','.secondary');
  await ready(pg,a('resume'));await click(pg,'shelf');await act(pg,'erase');await act(pg,'confirm');
  await ready(pg,'#sheet','Hier erscheinen');await escape(pg);
  assert.deepEqual(await pg.evaluate(()=>Shelf.list()),[]);
  assert.equal(await pg.locator(a('resume')).count(),0);
  return pg;
}
async function run(){
  for(const engine of engines){
    const browser=await launch(engine);
    try{
      for(const w of widths){
        const label=engine+'-'+w,touch=w<600;
        const ctx=await browser.newContext(params(w,heights[w]||850,w===320?'dark':'light',touch,w===320));
        try{
          const pg=await open(ctx);report('Profil',{label});
          await click(pg,'more');await act(pg,'tempo');await ready(pg,'#sheet','Aktuell schnell');await act(pg,'close');
          let returned=pg;
          if(!process.env.SKIP_EDIT)returned=await editing(ctx,pg,label,engine,w);
          if(typeof couch==='function')await couch(returned,label,touch);
          console.log(label,'OK',logCount());
        }catch(e){
          const pg=ctx.pages().at(-1);await snap(pg,label+'-abbruch').catch(()=>{});
          console.error(label,clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4),issues);
          throw Error('Prüfung abgebrochen');
        }finally{await ctx.close()}
      }
    }finally{await browser.close()}
  }
  assert.deepEqual(issues,[]);
}
const logCount=()=>require('./base.cjs').log.length;
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>out('interaction'));
async function couch(pg,label,touch){
  await click(pg,'couch');await ready(pg,'#couch-form');
  const option=n=>pg.getByRole('radio',{name:n===1?'1 Person':n+' Personen',exact:true});
  assert.ok(await option(2).isChecked());
  const original=await pg.locator('#player0').inputValue();
  await pg.fill('#player1','Lina');
  if(touch)await option(1).tap();
  else await option(2).press('ArrowLeft');
  assert.ok(await option(1).isChecked());
  assert.equal(await pg.locator('.name-grid input:enabled').count(),1);
  assert.equal(await pg.locator('.name-grid input:visible').count(),1);
  assert.ok(await pg.locator('#passDevice').isHidden());
  await ready(pg,'#botCount','alleine gegen drei Computer');
  const name=pg.getByLabel('Dein Name',{exact:true});
  const submit=()=>actual(pg.locator('#couch-form button[type=submit]'),touch);
  await name.fill('   ');await submit();await ready(pg,'#inside','Gib deinen Namen ein');
  await name.fill('Lina');
  await actual(option(2),touch);
  assert.equal(await pg.locator('#player0').inputValue(),original);
  assert.equal(await pg.locator('#player1').inputValue(),'Lina');
  assert.ok(await pg.locator('#passDevice').isVisible());
  await actual(option(1),touch);
  assert.equal(await name.inputValue(),'Lina');
  // The hidden second seat may share the name. The first bot must find another.
  await prepare(pg,137);await submit();await ready(pg,'.rack');
  await check(pg,{seat:0,turn:0,step:0,sizes:[10,10,10,10]});
  await click(pg,'drawBag');const first=await rotation(pg);
  assert.equal(first.steps,4);assert.ok(!first.win&&!first.curtain);
  await waitSave(pg);
  const saved=()=>pg.evaluate(()=>({mode:room.r.mode,players:view.players,state:view.state}));
  const before=await saved();
  assert.equal(before.mode,'solo');assert.equal(before.players[0].name,'Lina');
  await pg.reload();await ready(pg,a('resume'));await click(pg,'resume');await ready(pg,'.rack');
  assert.deepEqual(await saved(),before);
  assert.ok(await pg.evaluate(()=>isTurn()&&!room.network&&!room.privacy));
  report('Solo mit Namen fortgesetzt',{label,turns:first.steps,computers:3});
  await ending(pg);
  for(const n of [2,3,4]){
    await click(pg,'couch');await ready(pg,'#couch-form');
    if(n===2){
      assert.equal(await pg.locator('#player0').inputValue(),original);
      await actual(option(1),touch);
      assert.equal(await name.inputValue(),'Lina');
    }
    await actual(option(n),touch);
    assert.equal(await pg.locator('.name-grid input:visible').count(),n);
    assert.equal(await pg.locator('#botCount').innerText(),['Zwei Computer spielen mit.','Ein Computer spielt mit.','Alle vier Plätze sind besetzt.'][n-2]);
    if(n===2){
      await pg.fill('#player0','Anne');await pg.fill('#player1','ANNE');
      await submit();await ready(pg,'#inside','eigenen Namen');
    }
    const names=['Jona','Lina','Jüri','Mila'];
    for(let i=0;i<n;++i)await pg.fill('#player'+i,names[i]);
    await submit();await ready(pg,'.handover');
    const people=await pg.evaluate(()=>view.players);
    assert.equal(people.filter(p=>p.bot).length,4-n);
    assert.deepEqual(people.filter(p=>!p.bot).map(p=>p.name),names.slice(0,n));
    assert.equal(new Set(people.map(p=>p.name)).size,4);
    for(let i=0;i<n;i++){
      await ready(pg,'.handover',names[i]);assert.equal(await pg.locator('[data-zone=rack]').count(),0);
      await click(pg,'reveal');await ready(pg,'.rack',names[i]);
      assert.ok(await pg.evaluate(i=>view.seat===i&&view.state.turn===i&&JSON.stringify(view.state.hand)===JSON.stringify(room.table.state.hands[i]),i));
      if(i===1&&n===2){
        await waitSave(pg);await pg.reload();await ready(pg,a('shelf'));await click(pg,'shelf');
        await ready(pg,'.save-row','Nach einem Zug');await act(pg,'resume');await ready(pg,'.handover',names[i]);
        await click(pg,'reveal');await ready(pg,'.rack',names[i]);
      }
      await click(pg,'drawBag');await ready(pg,'.handover');
    }
    const end=await rotation(pg);
    assert.ok(end.log.slice(0,n).every(m=>m[2]==='bag')&&end.steps>=n);
    report('Abgedeckte Übergaben',{label,people:n,computers:4-n,hands:n,turns:end.steps});
    await ending(pg);
  }
  await click(pg,'shelf');
  assert.equal(await pg.locator('.save-row').count(),4);
  assert.equal(new Set(await pg.locator(a('erase')).evaluateAll(nodes=>nodes.map(e=>e.getAttribute('aria-label')))).size,4);
  await escape(pg,'shelf');
}
