'use strict';
// A direct call using Chromium's experimental surface, never a stand-in.
const {assert,launch,params,open,click,a,ready,report,issues,out}=require('./base.cjs');
async function ask(pg,phase,number,active){
  const read=await pg.evaluate(async()=>{
    const api=document.modelContext;
    const tools=await api.getTools();
    const tool=tools.find(t=>t.name==='get_game_status');
    const before=JSON.stringify(view);
    const result=await api.executeTool(tool,{});
    const unchanged=before===JSON.stringify(view);
    return {name:tool.name,count:tools.length,unchanged,readOnly:tool.annotations?.readOnlyHint,
      value:typeof result==='string'?JSON.parse(result):result};
  });
  assert.equal(read.name,'get_game_status');assert.equal(read.count,1);
  assert.ok(read.unchanged);assert.equal(read.readOnly,true);
  const v=read.value;
  assert.deepEqual(Object.keys(v).sort(),['amZug','computer','personen','phase','spiel','wind']);
  assert.equal(v.phase,phase);assert.equal(v.personen,number);assert.equal(v.computer,number?4-number:0);
  assert.equal(v.amZug,active);assert.equal(v.spiel,'Mosaikbucht');
  assert.equal(v.wind,await pg.evaluate(()=>view?.state?Bay.suits[view.state.breeze]:'–'));
  report('WebMCP',read);
}
async function run(){
  const b=await launch('chromium',{args:['--enable-experimental-web-platform-features']});
  try{
    const pg=await open(await b.newContext(params(1360,820)));
    await click(pg,'webmcp');await ready(pg,'#mcpState','angemeldet');
    await click(pg,'close');await ask(pg,'Menü',0,0);
    await click(pg,'solo');await ready(pg,'.rack');await ask(pg,'Partie',1,1);
    await click(pg,'tile');await click(pg,'newRow');await ask(pg,'Partie',1,1);
    await click(pg,'leave');await click(pg,'confirm');await ready(pg,a('solo'));
    await click(pg,'couch');await pg.getByRole('radio',{name:'1 Person',exact:true}).click();
    await pg.fill('#soloName','Prüfperson');await pg.locator('#couch-form [type=submit]').click();
    await ready(pg,'.rack');await ask(pg,'Partie',1,1);
    await click(pg,'leave');await click(pg,'confirm');await ready(pg,a('solo'));
    await click(pg,'couch');await pg.fill('#player0','Prüfperson');await pg.locator('#couch-form [type=submit]').click();
    await ready(pg,'.handover');await ask(pg,'Partie',2,1);
    await click(pg,'reveal');await click(pg,'drawBag');await ready(pg,'.handover');await ask(pg,'Partie',2,2);
    assert.deepEqual(issues,[]);console.log(b.version(),'6 Ausführungen über document.modelContext, keine privaten Angaben');
  }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>out('webmcp'));
