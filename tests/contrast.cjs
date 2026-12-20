'use strict';
// Capture the actual background behind every text fragment. This includes the
// title over the SVG coastline, glass, all gradients and real light/dark mode.
const {assert,launch,params,open,click,a,ready,report,issues,clean,out}=require('./base.cjs');
const {PNG}=require('pngjs');
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
const layout=[[1440,900],[390,844],[320,640],[1024,768],[820,900],[1360,768],[844,390],[568,320],[412,892],[768,1024],[1180,820],[1920,1080],[1200,630],[1280,1024],[1221,1050],[960,1024]];
const widths=process.env.WIDTHS?.split(',').map(Number);
const failures=[];
const luminance=color=>{
  const [r,g,b]=color.map(x=>x/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
};
const contrast=(a,b)=>{const u=luminance(a),v=luminance(b);return (Math.max(u,v)+.05)/(Math.min(u,v)+.05)};
async function measure(pg,label,part){
  await pg.waitForTimeout(100);
  await pg.evaluate(()=>window.scrollTo(0,0));
  const rects=await pg.evaluate(()=>{
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    const fragments=[];
    while(walker.nextNode()){
      const n=walker.currentNode,e=n.parentElement,t=n.data.trim();
      if(!t||!e||e.closest('script,style,svg,.sr,#ghost,[hidden]')||getComputedStyle(e).visibility!=='visible')continue;
      const style=getComputedStyle(e);
      const color=style.color.match(/[\d.]+/g).map(Number);
      let opacity=color[3]??1;
      for(let node=e;node;node=node.parentElement)opacity*=+getComputedStyle(node).opacity;
      if(opacity===0)continue;
      const range=new Range(),start=n.data.indexOf(t);
      range.setStart(n,start);range.setEnd(n,start+t.length);
      for(const r of range.getClientRects()){
        if(r.width<2||r.height<2)continue;
        const key=e.closest('button')?.dataset.do||e.id||e.className||e.localName;
        fragments.push({key,t:t.slice(0,23),x:r.x,y:r.y,w:r.width,h:r.height,color:color.slice(0,3),opacity,disabled:!!e.closest('button:disabled')});
      }
    }
    return fragments;
  });
  const mask=await pg.addStyleTag({content:'body *{-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}'});
  const image=PNG.sync.read(await pg.screenshot({fullPage:true}));
  await mask.evaluate(n=>n.remove());
  const min={};
  for(const r of rects){
    let low=99,sample;
    for(let y=Math.max(0,Math.floor(r.y+r.h*.18));y<Math.min(image.height,Math.ceil(r.y+r.h*.82));y+=2){
      for(let x=Math.max(0,Math.floor(r.x+1));x<Math.min(image.width,Math.ceil(r.x+r.w-1));x+=2){
        const index=(y*image.width+x)*4;
        const bg=[...image.data.subarray(index,index+3)];
        const fg=r.color.map((v,i)=>Math.round(v*r.opacity+bg[i]*(1-r.opacity)));
        const ratio=contrast(fg,bg);
        if(ratio<low){low=ratio;sample={x,y,fg,bg}}
      }
    }
    if(!sample)continue;
    const tag=r.key+(r.disabled?' (inaktiv)':'');
    const info={tag,text:r.t,ratio:+low.toFixed(3),...sample};
    if(!min[tag]||min[tag].ratio>info.ratio)min[tag]=info;
    if(low<4.5&&!r.disabled)failures.push({label,part,...info});
  }
  report('Textkontrast',{label,part,fragments:rects.length,min});
}
async function run(){
  for(const engine of engines){
    const b=await launch(engine);
    try{
      for(const [w,h] of layout)if(!widths||widths.includes(w))for(const scheme of (process.env.SCHEMES||'light,dark').split(',')){
        const ctx=await b.newContext(params(w,h,scheme,w<600,true));
        try{
          const pg=await open(ctx);const label=[engine,w,scheme].join('-');
          await measure(pg,label,'start');await click(pg,'solo');await ready(pg,'.rack');await measure(pg,label,'spiel');
          await click(pg,'tile');await measure(pg,label,'auswahl');
        }finally{await ctx.close()}
      }
    }finally{await b.close()}
  }
  console.log('Unterschreitungen',failures.length);assert.deepEqual(issues,[]);assert.equal(failures.length,0);
}
run().catch(e=>{console.error(clean(e));process.exitCode=1}).finally(()=>out('contrast',{failures}));
