'use strict';
const {assert,launch,params,open,click,ready,snap,viewport,report,issues,out}=require('./base.cjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const layout=[[1440,900],[390,844],[320,640],[1024,768],[820,900],[1360,768],[844,390],[568,320],[412,892],[768,1024],[1180,820],[1920,1080],[1200,630],[1280,1024],[1221,1050],[960,1024]];
const widths=process.env.WIDTHS?.split(',').map(Number);
const failures=[];
async function run(){
  for(const engine of engines){
    const browser=await launch(engine);
    try{
      for(const [w,h] of layout)if(!widths||widths.includes(w))for(const scheme of (process.env.SCHEMES||'light,dark').split(',')){
        const ctx=await browser.newContext(params(w,h,scheme,w<700,w===320));
        try{
          const pg=await open(ctx);
          const base=[engine,w,scheme].join('-');
          const picture=async(part,delay=280)=>{
            await pg.waitForTimeout(delay);
            const view=await viewport(pg);
            report('Ansicht',{base,part,...view});
            if(view.total>view.width+1||view.overflow.length||view.overlay.length||view.short.length||view.names.length)failures.push({base,part});
            if(!process.env.NO_IMAGES)await snap(pg,base+'-'+part);
          };
          await picture('start',930);
          await click(pg,'solo');await ready(pg,'.rack');
          await picture('spiel');
          await click(pg,'rules','','#head');await ready(pg,'#sheet[open]');
          await picture('regeln');
        }finally{await ctx.close()}
      }
    }finally{await browser.close()}
  }
  console.log('Auffällige Ansichten',failures.length,'Browserfehler',issues.length);
  assert.deepEqual(issues,[]);assert.equal(failures.length,0);
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>out('layout',{failures}));
