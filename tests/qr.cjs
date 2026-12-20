'use strict';
// Repeated rendering checks with unregistered, synthetic links. The real room
// handshake and the invitation delivered to each guest are covered separately.
const {assert,proof,path,launch,params,open,viewport,report,issues,clean,out}=require('./base.cjs');
const {PNG}=require('pngjs');
const jsQR=require('jsqr');
const {createHash}=require('node:crypto');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const widths=(process.env.WIDTHS||'320,390,820,1440').split(',').map(Number);
const count=Number(process.env.SAMPLES||6);
function codeFor(i,relay){
  const digest=createHash('sha256').update('qr-layout-only/'+i).digest();
  const letters=[...digest.slice(0,12)].map(b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b&31]).join('');
  return 'MB-'+letters.match(/..../g).join('-')+(relay?'-'+digest.toString('hex'):'');
}
const failures=[];
async function run(b,engine,w){
  const ctx=await b.newContext(params(w,w===320?640:w===390?844:900,w===390||w===820?'dark':'light',w<600,true));
  try{
    const pg=await open(ctx);
    await pg.evaluate(()=>{
      room=new Room(Room.record('host',['Mara']),{});
      room.ready=true;
      room.info='Einladung bereit';
      view=room.display;
    });
    let checked=0;
    for(const font of [100,135])for(const relay of [false,true])for(let i=0;i<count;i++){
      const code=codeFor(i,relay);
      await pg.evaluate(({font,code,relay})=>{
        document.documentElement.style.fontSize=font+'%';
        room.r.code=code;room.r.relay=relay;lobby();
      },{font,code,relay});
      const box=pg.locator('.qr svg');
      const qr=PNG.sync.read(await box.screenshot());
      const read=jsQR(new Uint8ClampedArray(qr.data),qr.width,qr.height);
      const ok=read?.data==='https://godmodeai2025.github.io/mosaikbucht/#raum='+code;
      const item={engine,w,font,relay,pattern:i,px:qr.width,read:ok};
      if(i===0){
        item.dimensions=await viewport(pg);
        const d=item.dimensions;
        if(d.width!==d.total||d.overflow.length||d.short.length||d.names.length||d.overlay.length)failures.push(item);
        if(font===100&&relay)await pg.screenshot({path:path.join(proof,engine+'-'+w+'-lobby.png'),fullPage:true,mask:[pg.locator('.qr,#room-code,#room-link')],maskColor:'#becfd3'});
      }
      if(!ok)failures.push(item);
      report('Einladungslink aus Bildschirmfoto',item);
      checked++;
    }
    console.log(engine,w,checked,'Aufnahmen',failures.length,'Abweichungen gesamt');
  }finally{await ctx.close()}
}
(async()=>{
  for(const name of engines){
    const b=await launch(name);
    try{for(const width of widths)await run(b,name,width)}
    finally{await b.close()}
  }
  assert.deepEqual(issues,[]);
  assert.equal(failures.length,0);
})().catch(err=>{process.exitCode=1;console.error(clean(err.stack))}).finally(()=>out('qr',{failures}));

