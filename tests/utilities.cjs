'use strict';
const {prepare,rotation}=require('./rotation.cjs');
const {pathToFileURL}=require('node:url');
const {fs,path,assert,proof,launch,params,open,click,a,ready,snap,report,controls,issues,clean,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const widths=(process.env.WIDTHS||'1440,390,320').split(',').map(Number);
const heights={1440:900,320:640,390:844,820:900};
const sel=(pg,k,x='')=>click(pg,k,x,'#sheet');
const close=pg=>sel(pg,'close');
async function after(pg,k){
  await pg.waitForFunction(()=>!document.querySelector('dialog').open);
  assert.equal(await pg.evaluate(()=>document.activeElement?.dataset.do),k);
}
async function landing(pg,label){
  const solo=pg.getByRole('button',{name:'Alleine gegen drei Computer',exact:true});
  assert.equal(await solo.getAttribute('data-do'),'solo');
  assert.equal((await solo.innerText()).trim(),'Alleine gegen drei Computer');
  const reduce=await pg.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  if(!reduce){
    await pg.waitForTimeout(730);
    const pose=()=>pg.evaluate(()=>getComputedStyle(document.querySelector('.birds')).transform);
    const moving=await pose();await pg.waitForTimeout(190);
    assert.notEqual(await pose(),moving);
    await click(pg,'motion');await pg.waitForTimeout(90);const stopped=await pose();
    assert.ok(await pg.evaluate(()=>document.documentElement.classList.contains('quiet')));
    await pg.waitForTimeout(160);assert.equal(await pose(),stopped);
    await click(pg,'motion');await pg.waitForTimeout(190);
    assert.ok(await pg.evaluate(()=>Effects.on()));
    await pg.emulateMedia({reducedMotion:'reduce'});await pg.waitForFunction(()=>!document.querySelector('[data-do=motion]'));
    await pg.emulateMedia({reducedMotion:'no-preference'});await ready(pg,a('motion'));
  }else{
    assert.equal(await pg.locator(a('motion')).count(),0);
    assert.ok(await pg.evaluate(()=>document.documentElement.classList.contains('quiet')));
  }
  report('Bewegung',{label,reduce,webgl2:await pg.evaluate(()=>Effects.gl)});
  await click(pg,'sound');assert.ok(!await pg.evaluate(()=>Effects.sound));await pg.reload();await ready(pg,a('sound'));
  assert.equal(await pg.locator(a('sound')).getAttribute('aria-pressed'),'false');
  await click(pg,'sound');await pg.waitForFunction(()=>window.audioQA.peak>0.0001);
  const audio=await pg.evaluate(()=>audioQA);
  report('Web-Audio-Signal',{label,...audio});assert.ok(audio.peak<1);
  await click(pg,'sound');await pg.waitForTimeout(80);
  const taps=await pg.evaluate(()=>audioQA.starts);
  await click(pg,'rules');await ready(pg,'#sheet','So spielt ihr');
  assert.equal(await pg.evaluate(()=>document.activeElement.id),'sheetTitle');
  for(const item of await pg.locator('#sheet details').all()){
    await item.locator('summary').click();assert.ok(await item.evaluate(d=>d.open));
    assert.ok((await item.innerText()).length>40);
    await item.locator('summary').click();assert.ok(await item.evaluate(d=>!d.open));
  }
  await sel(pg,'close','.primary');await after(pg,'rules');
  assert.equal(await pg.evaluate(()=>audioQA.starts),taps);
  await click(pg,'more');await sel(pg,'storage');await ready(pg,'#sheet','Dritte');
  assert.notEqual(await pg.locator('#saveStatus').innerText(),'');
  await pg.keyboard.press('Escape');await after(pg,'more');
  await click(pg,'check');await pg.waitForFunction(()=>!document.getElementById('storageProbe'));
  assert.equal(await pg.locator('#sheet .checks li').count(),8);
  assert.equal(await pg.locator('#sheet .checks li.good').filter({hasText:/Schnellsicherung|IndexedDB/}).count(),2);
  assert.ok(await pg.evaluate(()=>Object.keys(localStorage).every(k=>!k.includes('check.'))));
  assert.equal(await pg.evaluate(async()=>(await Shelf.list()).length),0);
  await sel(pg,'webmcp');await ready(pg,'#sheet','get_game_status');
  await sel(pg,'example');
  await pg.waitForFunction(()=>window.qaClipboard===document.querySelector('#question').value);
  await close(pg);await after(pg,'check');
  await click(pg,'sources');await ready(pg,'#sheet','Fraunces');
  const firstLicense=pg.locator('#sheet details').first();
  await firstLicense.locator('summary').click();
  assert.equal(await firstLicense.locator('pre').textContent(),fs.readFileSync(path.resolve(__dirname,'../THIRD_PARTY.txt'),'utf8').trim());
  async function scrollBox(loc){
    const node=loc.locator('pre');await node.focus();await pg.keyboard.press('End');
    await pg.waitForFunction(()=>document.activeElement?.scrollTop>0);
    await pg.keyboard.press('Home');await pg.waitForFunction(()=>document.activeElement?.scrollTop===0);
  }
  await scrollBox(firstLicense);
  await firstLicense.locator('summary').click();
  await pg.locator('#moreLicenses summary').click();await pg.waitForFunction(()=>document.querySelector('#moreLicenses')?.dataset.done);
  const text=await pg.locator('#moreLicenses pre').textContent();
  assert.equal(text,fs.readFileSync(path.resolve(__dirname,'../docs/RELAY-NOTICES.txt'),'utf8'));
  await scrollBox(pg.locator('#moreLicenses'));
  report('Lizenztexte identisch und per Tastatur scrollbar',{label,relayCharacters:text.length});
  await close(pg);await after(pg,'sources');
  await click(pg,'more');await sel(pg,'shelf');await ready(pg,'#sheet','Hier erscheinen');await close(pg);
  await click(pg,'more');await sel(pg,'tempo');await ready(pg,'#sheet','Aktuell schnell');
  await sel(pg,'tempo');await ready(pg,'#sheet','Aktuell normal');
  if(await pg.locator('#sheet '+a('full')).count()){
    await sel(pg,'full');await pg.waitForFunction(()=>document.fullscreenElement||document.querySelector('#toast')?.textContent.includes('Vollbild'));
    await after(pg,'more');
    if(await pg.evaluate(()=>!!document.fullscreenElement)){
      await click(pg,'more');await ready(pg,'#sheet','Vollbild beenden');await sel(pg,'full');
      await pg.waitForFunction(()=>!document.fullscreenElement);
      report('Vollbild ein und aus',{label});
    }else report('Vollbild verweigert und erklärt',{label});
  }else report('Keine Vollbild-API',{label});
  if(await pg.locator('#sheet[open]').count())await close(pg);
  await click(pg,'guest');await ready(pg,'#network');
  await pg.fill('#code','Unsinn');assert.ok(await pg.locator('#network [type=submit]').isDisabled());
  await ready(pg,'#networkHint','vollständig');await close(pg);
  await click(pg,'host');await ready(pg,'#network');await pg.fill('#nickname','PrivatProbe137');
  const relay=pg.locator('input[value=relay]');
  if(await relay.isEnabled()){
    await pg.locator('#network .seg label').last().click();await ready(pg,'#networkHint','Relay');
    assert.ok(!await pg.locator('#turnFields').isVisible());
    await pg.locator('#network .seg label').first().click();await ready(pg,'#networkHint','Direkte');
  }
  await pg.locator('#network #turnFields summary').click();
  await pg.fill('input[name=turn]','unvollständig');await pg.locator('#network [type=submit]').click();
  await ready(pg,'#inside','TURN-Adresse');await close(pg);
  report('Verbindungswahl und unvollständige Eingaben',{label});
}
async function project(pg,loc,expected){
  const popup=pg.waitForEvent('popup');await loc.click();
  const next=await popup;await next.waitForURL(expected);
  assert.equal(next.url(),expected);assert.ok(await next.evaluate(()=>window.opener===null));
  await next.close();await pg.bringToFront();report('Ziel geöffnet',{expected});
}
async function fileCopy(b,pg,label){
  await click(pg,'couch');await pg.getByRole('radio',{name:'1 Person',exact:true}).click();
  await pg.fill('#soloName','SoloProbe137');await pg.locator('#couch-form [type=submit]').click();
  await ready(pg,'.rack');await click(pg,'leave');await sel(pg,'confirm');await ready(pg,a('solo'));
  await click(pg,'couch');await pg.fill('#player0','PrivatProbe137');await pg.locator('#couch-form [type=submit]').click();
  await ready(pg,'.handover');await click(pg,'reveal');await click(pg,'tile');await click(pg,'newRow','[data-drop="new"]');
  assert.ok(await pg.evaluate(()=>edit.dirty));
  await click(pg,'more');
  const done=pg.waitForEvent('download');await sel(pg,'offline');
  const download=await done;
  assert.equal(download.suggestedFilename(),'Mosaikbucht.html');
  const dest=path.join(proof,label+'-offline.html');await download.saveAs(dest);
  const body=fs.readFileSync(dest,'utf8');
  assert.ok(!body.includes('SoloProbe137'));assert.ok(!body.includes('PrivatProbe137'));
  assert.ok(!body.includes(await pg.evaluate(()=>room.r.id)));
  const ctx=await b.newContext(params(390,844,'dark',true,true));
  try{
    await ctx.setOffline(true);
    const copy=await open(ctx,pathToFileURL(dest).href);
    assert.equal(await copy.locator(a('resume')).count(),0);
    await click(copy,'solo');await ready(copy,'.rack');
    assert.ok(await copy.evaluate(()=>view.state.hand.length===10&&view.players.filter(p=>p.bot).length===3));
    const first=await copy.evaluate(()=>view.state.market[0]);
    await click(copy,'drawMarket');
    const end=await rotation(copy);
    assert.equal(end.log[0][2],'market');
    assert.ok(await copy.evaluate(id=>view.state.hand.includes(id)&&view.state.log[0].tile===id,first));
    report('Offline-Download ohne persönliche Daten',{label,bytes:fs.statSync(dest).size,steps:end.steps,early:!!end.win});
    // Exercise the alternate outcome explicitly in the actual offline download.
    await copy.reload();await ready(copy,a('solo'));await prepare(copy,170);
    await click(copy,'solo');await ready(copy,'.rack');await click(copy,'drawMarket');
    const win=await rotation(copy);
    assert.equal(win.steps,3);assert.equal(win.win.why,'Hand geleert');
    assert.deepEqual(win.win.seats,[2]);assert.equal(win.sizes[2],0);
    report('Reguläres Ende vor dem zweiten eigenen Zug',{label,steps:win.steps,winner:win.win.seats[0]+1});
  }finally{await ctx.close();fs.rmSync(dest,{force:true})}
}
async function run(){
  for(const engine of engines){
    const b=await launch(engine);
    try{
      for(const w of widths){
        const label=engine+'-'+w;
        const ctx=await b.newContext(params(w,heights[w]||910,w===390?'dark':'light',w<600,w===320));
        try{
          await ctx.addInitScript(()=>{
            Object.defineProperty(navigator,'clipboard',{value:{writeText:async str=>{window.qaClipboard=str}},configurable:true});
            const audioQA=window.audioQA={peak:0,starts:0};
            const connect=AudioNode.prototype.connect;
            const start=OscillatorNode.prototype.start;
            OscillatorNode.prototype.start=function(...args){audioQA.starts++;return start.apply(this,args)};
            AudioNode.prototype.connect=function(node,...args){
              if(node===this.context.destination){
                const analyser=this.context.createAnalyser();
                connect.call(this,analyser);
                const data=new Float32Array(analyser.fftSize);
                const id=setInterval(()=>{
                  analyser.getFloatTimeDomainData(data);
                  for(const value of data)audioQA.peak=Math.max(audioQA.peak,Math.abs(value));
                  if(audioQA.peak>0.001)clearInterval(id);
                },10);
              }
              return connect.call(this,node,...args);
            };
          });
          const pg=await open(ctx);report('Profil',{label});
          await landing(pg,label);
          const repo='https://github.com/GodModeAI2025/mosaikbucht';
          if(!process.env.LIVE_LINK)await ctx.route(repo,route=>route.fulfill({contentType:'text/html',body:'<title>Testziel</title>'}));
          await project(pg,pg.locator('#head .github'),repo);
          await click(pg,'more');await project(pg,pg.locator('#sheet a.item'),repo);await close(pg);
          await fileCopy(b,pg,label);
          console.log(label,'OK');
        }catch(e){
          console.error(label,clean(e),e.stack?.split('\n').filter(l=>l.includes('.cjs:')).slice(-4),issues);
          const pg=ctx.pages().at(-1);await snap(pg,label+'-abbruch').catch(()=>{});
          throw Error('Prüfung abgebrochen');
        }finally{await ctx.close()}
      }
    }finally{await b.close()}
  }
  assert.deepEqual(issues,[]);
}
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>out('utilities'));
