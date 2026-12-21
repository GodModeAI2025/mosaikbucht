'use strict';
const {assert,launch,params,open,click,a,ready,viewport,snap,report,controls,issues,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const widths=(process.env.WIDTHS||'390,1440,320').split(',').map(Number);
const heights={1440:900,320:640,390:844,820:900};
const problems=[];
async function inspect(pg,label,phase){
  await pg.waitForTimeout(330);
  const dimensions=await viewport(pg);
  const disabled=await pg.evaluate(()=>[...document.querySelectorAll((document.querySelector('dialog[open]')?'dialog ':'')+'button:disabled')].map(e=>e.getAttribute('aria-label')||e.dataset.do));
  const check=process.env.NO_AXE?{passes:0,violations:[]}:await pg.evaluate(async()=>{
    const result=await axe.run(document.querySelector('dialog[open]')||document,{
      runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},
      resultTypes:['violations']
    });
    return {passes:result.passes.length,violations:result.violations.map(r=>({id:r.id,count:r.nodes.length,nodes:r.nodes.slice(0,4).map(n=>({target:n.target,why:n.failureSummary}))})),incomplete:result.incomplete.map(r=>r.id)};
  });
  const result={label,phase,dimensions,disabled,...check};
  report('Prüfung',result);
  if(dimensions.total>dimensions.width+1||['overflow','short','names','overlay'].some(k=>dimensions[k].length)||check.violations.length){
    problems.push([label,phase]); await snap(pg,label+'-'+phase);
  }
}
async function run(){
  for(const name of engines){
    const browser=await launch(name);
    try{
      for(const w of widths)for(const scheme of (process.env.SCHEMES||'light,dark').split(',')){
        const ctx=await browser.newContext(params(w,heights[w]||820,scheme,w<600,true));
        const label=[name,w,scheme,process.env.FONT||100].join('-');
        try{
          const pg=await open(ctx);
          if(process.env.FONT)await pg.evaluate(p=>document.documentElement.style.fontSize=p+'%',process.env.FONT);
          if(!process.env.NO_AXE)await pg.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
          const close=()=>pg.keyboard.press('Escape');
          const look=k=>inspect(pg,label,k);
          await look('start');
          for(const k of ['couch','guest','host','more','sources','webmcp','check','rules']){
            await click(pg,k);
            await ready(pg,'#sheet[open]');
            if(k==='check')await pg.waitForFunction(()=>!document.getElementById('storageProbe'));
            await look(k);
            if(k==='couch'){
              await pg.getByRole('radio',{name:'1 Person',exact:true}).click();
              await look('solo-name');
            }
            if(k==='sources'){
              await pg.locator('#sheet details summary').first().click();await look('quellen');
              await pg.locator('#sheet details summary').first().click();
              await pg.locator('#moreLicenses summary').click();await pg.waitForFunction(()=>document.querySelector('#moreLicenses')?.dataset.done);await look('lizenzen');
            }
            if(k==='host'){
              await pg.locator('#turnFields summary').click();await look('turn');
            }
            await close();
          }
          await click(pg,'solo');await ready(pg,'.rack');await look('spiel');
          await click(pg,'tile');await look('auswahl');
          await click(pg,'newRow');await look('ungueltig');
          await click(pg,'hint','','.decision');await look('bestaetigen');await close();
          for(let i=0;i<2;i++){await click(pg,'tile','','.hand');await click(pg,'newRow','[data-drop="new"]')}
          await look('wege');await click(pg,'tile','','.hand');await look('kurzablage');await click(pg,'jump','[data-index="rack"]');
          await click(pg,'more');await look('mehr');await close();
          await click(pg,'leave');await click(pg,'confirm');await ready(pg,a('resume'));await look('wiederaufnahme');
          await click(pg,'shelf');await look('staende');await close();
          console.log(label,problems.length,issues.length);
        }catch(e){console.error(label,clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4));throw Error('Prüfung abgebrochen')}
        finally{await ctx.close()}
      }
    }finally{await browser.close()}
  }
  assert.deepEqual(issues,[]);assert.equal(problems.length,0);
}
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>out('quality',{problems}));
