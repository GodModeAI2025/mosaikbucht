'use strict';
const {assert,launch,params,open,click,a,ready,report,issues,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const exit=async pg=>{await click(pg,'leave');await click(pg,'confirm');await ready(pg,a('solo'))};
const list=async pg=>pg.evaluate(async()=> (await Shelf.list()).map(s=>s.id));
const saved=async(pg,name='both')=>pg.waitForFunction(name=>room?.saveStatus===name,name);
const turn=pg=>pg.evaluate(()=>({hand:view.state.hand,rows:edit.rows,selected:edit.selected,dirty:edit.dirty,steps:view.state.steps}));
async function setup(b,storage){
  const ctx=await b.newContext(params(1360,800,'light',false,true));
  await ctx.addInitScript(kind=>{
    if(kind==='localOnly'||kind==='memory')Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Kein Zugriff','SecurityError')}});
    if(kind==='dbOnly'||kind==='memory')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Kein Zugriff','SecurityError')}});
  },storage);
  return ctx;
}
async function exercise(b,engine,mode){
  const ctx=await setup(b,mode);
  try{
    const pg=await open(ctx);
    await click(pg,'solo');await ready(pg,'.rack');
    const status={dbOnly:'db',localOnly:'local',both:'both',memory:'memory'}[mode]||'both';
    await saved(pg,status);
    if(mode==='blocked'){
      await pg.evaluate(async()=>{
        const db=await new Promise(r=>{const x=indexedDB.open('GodMode.Mosaikbucht.v1');x.onsuccess=()=>r(x.result)});
        await new Promise(resolve=>{
          const store=db.transaction('parties','readwrite').objectStore('parties');
          const spin=()=>{const req=store.get('test');req.onsuccess=()=>{resolve();spin()}};
          spin();
        });
      });
    }
    await click(pg,'tile');await click(pg,'newRow','[data-drop="new"]');await click(pg,'tile','','.hand');
    const previous=await turn(pg);assert.ok(previous.dirty&&previous.selected.length===1);
    if(mode==='blocked'){
      assert.equal(await pg.evaluate(()=>room.saveStatus),'local');
      const session=await ctx.newCDPSession(pg);
      const event=pg.waitForEvent('crash');
      session.send('Page.crash').catch(()=>{});await event;await pg.close().catch(()=>{});
      const p=await open(ctx);await ready(p,a('resume'));await click(p,'resume');await ready(p,'.rack');
      assert.deepEqual(await turn(p),previous);await saved(p);
      report('Blockierte IndexedDB und echter Renderer-Absturz',{engine,mode,restored:true});return;
    }
    await saved(pg,status);await click(pg,'storage');await ready(pg,'#saveStatus');
    const text=await pg.locator('#saveStatus').innerText();await click(pg,'close');
    if(mode==='corrupt'){
      await pg.evaluate(()=>localStorage.setItem('gm25.mosaikbucht.1.state.'+room.r.id,'{"format":1'));
    }
    if(mode==='memory'){
      await click(pg,'leave');await ready(pg,'#sheet','Arbeitsspeicher');await click(pg,'close','.secondary');
      assert.deepEqual(await turn(pg),previous);
    }
    await pg.reload();await ready(pg,a('solo'));
    if(mode==='memory'){
      assert.deepEqual(await list(pg),[]);assert.equal(await pg.locator(a('resume')).count(),0);
    }else{
      await ready(pg,a('resume'));await click(pg,'resume');await ready(pg,'.rack');assert.deepEqual(await turn(pg),previous);
      await saved(pg,status);
    }
    report('Speicherpfad',{engine,mode,text,restored:mode!=='memory'});
  }finally{await ctx.close()}
}
async function removeInOtherTab(b,engine){
  const ctx=await setup(b,'both');
  try{
    const pg=await open(ctx);await click(pg,'solo');await ready(pg,'.rack');await saved(pg);
    await click(pg,'tile');await saved(pg);await exit(pg);
    assert.equal((await list(pg)).length,1);
    const next=await open(ctx);await ready(next,a('shelf'));await click(next,'shelf');
    await click(next,'erase');await click(next,'confirm');await ready(next,'#sheet','Hier erscheinen');
    assert.deepEqual(await list(pg),[]);
    await pg.reload();await ready(pg,a('solo'));assert.deepEqual(await list(pg),[]);
    report('Löschen in anderem Fenster',{engine,removed:true});
  }finally{await ctx.close()}
}
async function run(){
  for(const name of engines){
    const b=await launch(name);
    try{
      for(const mode of ['localOnly','dbOnly','memory','corrupt',...(name==='chromium'?['blocked']:[])]){
        console.log(name,mode);
        await exercise(b,name,mode);
      }
      await removeInOtherTab(b,name);
    }finally{await b.close()}
  }
  assert.deepEqual(issues,[]);
}
run().catch(e=>{console.error(clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4),issues);process.exitCode=1}).finally(()=>out('storage'));
