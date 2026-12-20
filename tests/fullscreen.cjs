'use strict';
const {assert,launch,params,open,click,a,ready,report,issues,controls,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
async function run(b,engine){
  const ctx=await b.newContext(params(1440,900));
  try{
    const pg=await open(ctx);await click(pg,'solo');await ready(pg,'.rack');
    const more=pg.locator('#head '+a('more')),full=pg.locator('#sheet '+a('full'));
    assert.equal(await pg.evaluate(()=>document.fullscreenEnabled),true);
    await pg.evaluate(()=>{
      window.testTrace=[];
      for(const type of ['fullscreenchange','keydown','keyup','click']){
        document.addEventListener(type,e=>window.testTrace.push({
          type,key:e.key,control:e.target?.dataset?.do,focus:document.activeElement?.dataset?.do,
          sameButton:window.pressed===document.activeElement,fullscreen:!!document.fullscreenElement,
          native:e.isTrusted,ms:Math.round(performance.now())
        }),true);
      }
    });
    try{
      for(let i=0;i<8;i++){
        const duringPress=i%2===1;
        await pg.evaluate(()=>{window.testTrace=[]});
        await more.focus();await pg.keyboard.press('Space');await ready(pg,'#sheet','Vollbild');
        await full.focus();await pg.keyboard.press('Enter');
        await pg.waitForFunction(()=>!!document.fullscreenElement&&!document.querySelector('dialog').open);
        await more.focus();await pg.keyboard.press('Space');await ready(pg,'#sheet','Vollbild beenden');
        await full.focus();
        await pg.evaluate(()=>window.pressed=document.activeElement);
        await pg.keyboard.down('Space');
        // Explicit ordering check in addition to the unmodified browser event.
        if(duringPress)await pg.evaluate(()=>document.dispatchEvent(new Event('fullscreenchange')));
        await pg.keyboard.up('Space');
        await pg.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('dialog').open);
        const trace=await pg.evaluate(()=>window.testTrace);
        const hits=trace.filter(r=>r.type==='click'&&r.control==='full'&&r.native);
        assert.equal(hits.length,2);
        assert.ok(hits[1].sameButton);
        controls.add('full');controls.add('more');
        report('Vollbild an und aus',{engine,i,duringPress,trace});
      }
    }catch(e){report('Abbruch',{engine,trace:await pg.evaluate(()=>window.testTrace)});throw e}
    console.log(engine,'8 Wechsel mit je zwei Tastaturauslösungen');
  }finally{await ctx.close()}
}
(async()=>{
  for(const name of engines){
    const b=await launch(name);
    try{await run(b,name)}finally{await b.close()}
  }
  assert.deepEqual(issues,[]);
})().catch(err=>{process.exitCode=1;console.error(clean(err.stack))}).finally(()=>out('fullscreen'));

