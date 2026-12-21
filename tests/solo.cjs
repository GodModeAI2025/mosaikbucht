'use strict';
const {rotation}=require('./rotation.cjs');
// A whole game with the published deck in addition to the deterministic draw.
const {assert,launch,params,open,click,a,ready,viewport,snap,report,issues,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const widths=(process.env.WIDTHS||'320,1440,390').split(',').map(Number);
async function run(){
  for(const name of engines){
    const b=await launch(name);
    try{
      for(const named of [false,true])for(const width of widths){
        const label=name+'-'+width+(named?'-name':'-direkt');
        const ctx=await b.newContext(params(width,width<380?640:900,width===390?'dark':'light',width<=610,width!==390));
        const pg=await open(ctx);
        try{
          if(process.env.WITHOUT_WORKERS)await pg.evaluate(()=>{window.Worker=undefined});
          await click(pg,'more');await click(pg,'tempo','','#sheet');await click(pg,'close','','#sheet');
          if(named){
            await click(pg,'couch');
            const one=pg.getByRole('radio',{name:'1 Person',exact:true});
            if(width<=610)await one.tap();
            else await one.click();
            await pg.getByLabel('Dein Name',{exact:true}).fill('Lina');
            const start=pg.getByRole('button',{name:'Partie starten',exact:true});
            if(width<=610)await start.tap();
            else await start.click();
          }else await click(pg,'solo');
          await ready(pg,'.rack');
          const players=await pg.evaluate(()=>view.players);
          assert.ok(await pg.evaluate(()=>isTurn()&&room.r.mode==='solo'&&!room.network&&!room.privacy));
          assert.equal(players[0].name,named?'Lina':'Du');
          assert.deepEqual(players.map(p=>p.bot),[false,true,true,true]);
          assert.equal(new Set(players.map(p=>p.name)).size,4);
          assert.equal(await pg.locator('.scoreline .identity').filter({hasText:'Computer'}).count(),3);
          report('Solostart',{label,players:players.map(p=>p.name)});
          let moves=0,biggest=0;
          while(moves++<56){
            await pg.waitForFunction(()=>view?.state?.win||isTurn(),null,{timeout:26000});
            const data=await pg.evaluate(()=>({game:view.state.game,win:view.state.win,step:view.state.steps,rows:view.state.table.length,available:Bay.valid(room.table.state)}));
            assert.ok(data.available);assert.equal(data.game,1);
            if(data.win){
              await ready(pg,'.results');await snap(pg,label+'-ende');
              assert.equal(await pg.locator('.results li').count(),4);
              await click(pg,'finalTable');await ready(pg,a('score'));
              await click(pg,'history');assert.equal(await pg.locator('.journal li').count(),Math.min(160,data.step));
              await click(pg,'close');await click(pg,'score');
              await click(pg,'rematch');
              await rotation(pg,3,2);
              assert.ok(await pg.evaluate(()=>view.state.start===1&&Bay.valid(room.table.state)));
              assert.deepEqual(await pg.evaluate(()=>view.players),players);
              report('Ganze Partie',{label,moves,steps:data.step,reason:data.win.why,rank:data.win.seats,biggest,noWorkers:!!process.env.WITHOUT_WORKERS});
              console.log(label,data.step,data.win.why,'revanche OK');
              break;
            }
            await click(pg,'hint','','.decision');
            await pg.waitForFunction(()=>tip&&!busy);
            await pg.waitForTimeout(330);
            const viewPort=await viewport(pg),ignored=viewPort.overflow.filter(o=>!o.label.includes('Hand ·'));
            assert.equal(viewPort.total,viewPort.width);
            assert.deepEqual(ignored,[]);assert.deepEqual(viewPort.overlay,[]);assert.deepEqual(viewPort.short,[]);
            assert.ok(await pg.evaluate(()=>Array.from(document.querySelectorAll('.stone')).every(t=>{
              const r=t.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.x>=-.5&&r.right<=innerWidth+.5;
            })));
            const hint=await pg.evaluate(()=>({type:tip.type,id:tip.tile,n:edit.rows.length}));
            if(hint.n>biggest){biggest=hint.n;await snap(pg,label+'-tisch')}
            const which={bag:'drawBag',market:'drawMarket',pass:'pass',place:'commit'}[hint.type];
            await click(pg,which,hint.type==='market'?'[data-id="'+hint.id+'"]':'');
            await pg.waitForFunction(s=>view.state.steps>s,data.step);
            assert.equal(await pg.evaluate(s=>view.state.log.find(l=>l.step===s+1)?.type,data.step),hint.type);
          }
          assert.ok(moves<=56);
        }catch(e){await snap(pg,label+'-abbruch');throw e}
        finally{await ctx.close()}
      }
    }finally{await b.close()}
  }
  assert.deepEqual(issues,[]);
}
run().catch(e=>{console.error(clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4));process.exitCode=1}).finally(()=>out('solo'));
