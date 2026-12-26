'use strict';
const {assert,launch,params,open,click,a,ready,viewport,snap,report,issues,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const tile=n=>a('tile','[data-id="'+n+'"]');
const middle=async (pg,s)=>{
  const r=await pg.locator(s).first().boundingBox();assert.ok(r,s);
  const x=r.x+r.width/2,y=r.y+r.height/2;
  assert.ok(await pg.evaluate(({x,y,s})=>!!document.elementFromPoint(x,y)?.closest(s),{x,y,s}),s+' Mittelpunkt nicht sichtbar');
  return {x,y};
};
async function drag(pg,from,to,ctx,touch){
  await pg.waitForTimeout(330);
  await pg.locator(from).first().evaluate(n=>n.scrollIntoView({block:'center'}));
  const A=await middle(pg,from),B=await middle(pg,to);
  const pointer=touch?await ctx.newCDPSession(pg):null;
  const touchAt=(type,p)=>pointer.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y,id:1}]:[]});
  if(touch){
    await touchAt('touchStart',A);
    for(let i=1;i<=12;i++)await touchAt('touchMove',{x:A.x+(B.x-A.x)*i/12,y:A.y+(B.y-A.y)*i/12});
  }else{
    await pg.mouse.move(A.x,A.y);await pg.mouse.down();await pg.mouse.move(B.x,B.y,{steps:10});
  }
  await pg.waitForFunction(()=>drag?.live&&!document.querySelector('#ghost').hidden);
  assert.ok(await pg.evaluate(()=>!document.querySelector('#ghost').hidden));
  assert.ok(await pg.evaluate(()=>document.querySelector('#ghost .ceramic').outerHTML===drag.node.querySelector('.ceramic').outerHTML));
  assert.ok(await pg.locator('#ghost').getAttribute('data-hint'));
  if(touch){await touchAt('touchEnd');await pointer.detach()}
  else await pg.mouse.up();
  await pg.waitForFunction(()=>document.querySelector('#ghost').hidden&&!drag);
  report('Ziehweg',{touch,from,to});
}
async function runDrag(b,engine,touch){
  const ctx=await b.newContext(params(touch?390:1440,touch?844:900,touch?'dark':'light',touch));
  const label=engine+'-'+(touch?'finger':'maus');
  try{
    const pg=await open(ctx);await click(pg,'solo');await ready(pg,'.rack');
    const [x,y,z]=await pg.evaluate(()=>view.state.hand);
    const hand=pg.locator('.hand [data-do="tile"]');
    await hand.first().focus();
    await pg.keyboard.press('ArrowRight');
    assert.equal(await pg.evaluate(()=>document.activeElement?.dataset.id),await hand.nth(1).getAttribute('data-id'));
    await pg.keyboard.press('End');
    assert.equal(await pg.evaluate(()=>document.activeElement?.dataset.id),await hand.last().getAttribute('data-id'));
    await pg.keyboard.press('Home');await pg.keyboard.press('Space');await pg.keyboard.press('Shift+Enter');
    assert.equal(await pg.evaluate(()=>edit.rows.flat().length),1);
    await pg.keyboard.press('Control+z');
    assert.ok(await pg.evaluate(()=>!edit.dirty&&!edit.rows.length));
    await pg.evaluate(()=>scrollTo(0,0));
    await drag(pg,tile(x),'.board-rows',ctx,touch);
    assert.deepEqual(await pg.evaluate(()=>edit.rows),[[x]]);
    await click(pg,'tile','[data-id="'+y+'"]'); // next press must not be swallowed
    assert.deepEqual(await pg.evaluate(()=>edit.selected),[y]);
    await click(pg,'tile','[data-id="'+z+'"]');
    await drag(pg,tile(z),tile(x),ctx,touch);
    assert.deepEqual(await pg.evaluate(()=>edit.rows[0].slice().sort()),[x,y,z].sort());
    await drag(pg,tile(x),'.hand',ctx,touch);
    assert.ok(await pg.evaluate(x=>!edit.rows.flat().includes(x),x));
    await drag(pg,tile(x),'.turnline h1',ctx,touch);await ready(pg,'#toast','Ziehe');
    assert.ok(await pg.evaluate(x=>!edit.rows.flat().includes(x),x));
    await click(pg,'reset');
    if(!touch){
      await pg.waitForTimeout(310);
      const from=await middle(pg,tile(x)),center=await middle(pg,'.board-rows');
      await pg.mouse.move(from.x,from.y);await pg.mouse.down();await pg.mouse.move(center.x,center.y,{steps:9});
      await pg.keyboard.press('Escape');await pg.mouse.up();
      assert.ok(await pg.evaluate(()=>document.querySelector('#ghost').hidden&&!drag&&!edit.dirty));
      await click(pg,'more');
      if(await pg.locator('#sheet '+a('full')).count()){
        await pg.locator('#sheet '+a('full')).focus();await pg.keyboard.press('Enter');
        await pg.waitForFunction(()=>document.fullscreenElement||document.querySelector('#toast').innerText.includes('Vollbild'));
        if(await pg.evaluate(()=>!!document.fullscreenElement)){
          await pg.locator('#head '+a('more')).focus();await pg.keyboard.press('Space');await ready(pg,'#sheet','Vollbild beenden');
          await pg.locator('#sheet '+a('full')).focus();await pg.keyboard.press('Space');
          await pg.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('dialog').open);
          report('Vollbild per Eingabe und Leertaste',{label});
        }
      }
    }
    console.log(label,'OK');
  }catch(e){
    await snap(ctx.pages()[0],label+'-abbruch').catch(()=>{});throw e;
  }finally{await ctx.close()}
}
async function empty(b,engine,w){
  const ctx=await b.newContext(params(w,w<600?844:920,'light',w<600,true));
  const pg=await open(ctx);
  try{
    await click(pg,'couch');await pg.locator('.seg label').last().click();
    await pg.locator('#couch-form [type=submit]').click();await ready(pg,'.handover');
    for(let i=0;i<48;i++){
      await click(pg,'reveal');await ready(pg,'.rack');
      assert.ok(await pg.evaluate(i=>isTurn()&&view.state.steps===i&&view.state.turn===i%4&&Bay.valid(room.table.state),i));
      if(i<44){
        assert.equal(await pg.locator(a('pass')).count(),0);
        if(i>=41)assert.ok(await pg.locator(a('drawBag')).isDisabled());
        await click(pg,i<41?'drawBag':'drawMarket');
      }else{
        assert.ok(await pg.locator(a('drawBag')).isDisabled());
        assert.equal(await pg.locator(a('drawMarket')).count(),0);
        if(i===44){
          const v=await viewport(pg);
          assert.equal(v.total,v.width);
          assert.deepEqual(v.short,[]);
          await snap(pg,engine+'-'+w+'-leer');
        }
        await click(pg,'pass');
      }
    }
    await ready(pg,'.results','Gemeinsamer Sieg');
    assert.deepEqual(await pg.evaluate(()=>view.state.sizes),[21,21,21,21]);
    assert.deepEqual(await pg.evaluate(()=>view.state.win.seats),[0,1,2,3]);
    await click(pg,'finalTable');await click(pg,'score');
    await click(pg,'rematch');await ready(pg,'.handover','Luca');
    assert.ok(await pg.evaluate(()=>view.state.turn===1&&view.state.game===2&&Bay.valid(room.table.state)));
    report('Markt, 41 Beutelzüge, 3 Marktsteine, 4 Pässe, geteilter Sieg und Revanche',{engine,w});
    console.log(engine,w,'48 Züge OK');
  }finally{await ctx.close()}
}
async function run(){
  for(const name of engines){
    const b=await launch(name);
    try{
      if(!process.env.NO_DRAG)await runDrag(b,name,false);
      if(name==='chromium'&&!process.env.NO_DRAG)await runDrag(b,name,true);
      if(!process.env.NO_EMPTY)await empty(b,name,390);
    }finally{await b.close()}
  }
  assert.deepEqual(issues,[]);
}
run().catch(e=>{console.error(clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4));process.exitCode=1}).finally(()=>out('gestures'));
