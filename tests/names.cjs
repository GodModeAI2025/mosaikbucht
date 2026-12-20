'use strict';
const {assert,launch,params,open,click,a,ready,report,issues,out}=require('./base.cjs');
const simplify=s=>s.toLocaleLowerCase('de').replace(/[^\p{N}\p{L}]+/gu,' ').trim();
const observations={};
async function scan(pg,label,phase){
  await pg.waitForFunction(()=>!room||room.saveStatus==="both");
  const wanted=await pg.evaluate(async()=>{
    const r=await axe.run(document,{runOnly:{type:'rule',values:['label-content-name-mismatch']}});
    const variables=[...document.querySelectorAll('button,a[href]')].filter(e=>e.getBoundingClientRect().width>0);
    return {todo:r.incomplete.flatMap(r=>r.nodes.map(n=>n.target[0])),total:variables.length,buttons:variables.map(e=>({label:e.getAttribute('aria-label')||'',do:e.dataset.do||'link',visible:e.innerText,zone:e.dataset.zone,idx:e.dataset.index}))};
  });
  const targets=pg.locator('button:visible,a[href]:visible');
  assert.equal(await targets.count(),wanted.total);
  const samples=[];
  for(const [i,t] of wanted.buttons.entries()){
    const actual=(await targets.nth(i).ariaSnapshot()).split('\n')[0];
    const raw=actual.replace(/^.*?(?:button|link) "/,'').replace(/"( \[.*)?$/,'');
    const seen=simplify(t.visible),spoken=simplify(raw);
    const matches=(!seen||spoken.includes(seen))&&(!t.label||spoken.includes(simplify(t.label)))&&!!spoken;
    samples.push({...t,actual,matches});
    if(!matches)observations[t.do+' '+t.visible]=actual;
  }
  report('Beschriftung',{label,phase,axewarnings:wanted.todo,samples});
}
(async()=>{
  for(const e of ['chromium','webkit']){
    const b=await launch(e);
    try{
      for(const w of [320,390,1440]){
        const pg=await open(await b.newContext(params(w,w<400?810:900,w===390?'dark':'light',w<600,true)));
        await pg.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
        const check=phase=>scan(pg,e+'-'+w,phase);
        await check('start');
        await click(pg,'solo');await ready(pg,'.rack');await check('spiel');
        await click(pg,'tile');await check('auswahl');
        await click(pg,'newRow','[data-drop="new"]');await check('ungueltig');
        for(let i=0;i<2;i++){await click(pg,'tile','','.hand');await click(pg,'newRow','[data-drop="new"]')}
        await check('wege');await click(pg,'tile','','.hand');await check('kurzablage');
        await pg.context().close();
      }
    }finally{await b.close()}
  }
  assert.deepEqual(issues,[]);assert.deepEqual(observations,{});console.log('Beschriftungen und Namen stimmen überein.');
})().catch(err=>{process.exitCode=1;console.error(String(err).slice(0,180))}).finally(()=>out('namen',{observations}));
