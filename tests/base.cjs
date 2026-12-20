'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const proof=process.env.PROOF||path.join(__dirname,'..','test-results');
fs.mkdirSync(proof,{recursive:true});
const file=path.resolve(__dirname,'../index.html'),bytes=fs.readFileSync(file);
const source=createHash('sha256').update(bytes).digest('hex');
const url=process.env.PAGE||pathToFileURL(file).href;
const controls=new Set(),log=[],issues=[];
const clean=s=>String(s).replace(/MB-[\w-]+/ig,'<Einladung>').replace(/[0-9a-f]{32,64}/ig,'<ID>').slice(0,320);
const report=(type,data={})=>{log.push({type,...data});if(process.env.VERBOSE)console.log(type)};
function out(name,extra={}){
  fs.writeFileSync(path.join(proof,name+'.json'),JSON.stringify({
    source,location:process.env.PAGE||'file',controls:[...controls].sort(),log,issues,...extra
  },null,2)+'\n');
}
async function launch(browser='chromium',extra={}){
  const options=browser==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
  const b=await (browser==='webkit'?webkit:chromium).launch({...options,...extra});
  report('Engine',{browser,version:b.version()});return b;
}
const params=(width,height,scheme='light',touch=width<600,reduce=false)=>({
  viewport:{width,height},colorScheme:scheme,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,
  reducedMotion:reduce?'reduce':'no-preference',locale:'de-DE'
});
async function open(ctx,origin=url,{online=false,first=false}={}){
  const pg=await ctx.newPage();
  pg.setDefaultTimeout(7500);
  pg.on('pageerror',err=>issues.push({type:'page',message:clean(err.message)}));
  pg.on('console',m=>{if(m.type()==='error')issues.push({type:'console',message:clean(m.text())})});
  pg.on('request',req=>{
    if(!online && /^https?:/.test(req.url())&&req.url().split('#')[0]!==origin.split('#')[0])issues.push({type:'request',domain:new URL(req.url()).host});
  });
  const resp=await pg.goto(origin);
  if(/^https?:/.test(origin)&&!first){
    assert.equal(resp.status(),200);
    assert.ok((await resp.body()).equals(bytes),'Das geladene HTML weicht ab.');
  }
  await pg.waitForSelector('[data-do="solo"]');
  await pg.evaluate(()=>document.fonts.ready);
  return pg;
}
const a=(k,qual='')=>'[data-do="'+k+'"]'+qual;
async function click(pg,k,qual='',prefix=''){
  const loc=pg.locator(prefix+' '+a(k,qual)).filter({visible:true}).first();
  const attr=await loc.getAttribute('aria-label')||await loc.innerText();
  if(await pg.evaluate(()=>navigator.maxTouchPoints>0))await loc.tap();
  else await loc.click();
  controls.add(k);report('Bedient',{action:k,label:clean(attr)});
}
async function ready(pg,el,txt=''){
  await pg.waitForFunction(([s,t])=>{const e=document.querySelector(s);return e?.getBoundingClientRect().width>0&&e.textContent.includes(t)},[el,txt]);
}
const snap=(pg,k,fullPage=true)=>pg.screenshot({path:path.join(proof,k+'.png'),fullPage});
const viewport=async pg=>pg.evaluate(()=>{
  const rect=n=>{const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height].map(v=>Math.round(v))};
  const items=[...document.querySelectorAll('button,a,input:not([type=hidden]),summary,[role="button"],.stone,.ceramic,h1,h2,.identity,p,textarea,.hook,#coast')];
  let overflow=[],short=[],overlay=[],names=[];
  const dialog=document.querySelector('dialog[open]');
  for(const n of items) {
    const b=n.getBoundingClientRect(),r=rect(n);
    if(!b.width||!b.height||n.closest('[aria-hidden=true]')||dialog&&!dialog.contains(n))continue;
    const label=(n.getAttribute('aria-label')||n.dataset.do||n.innerText||n.className||n.tagName).slice(0,44);
    if(b.x<-.8||b.right>innerWidth+.8||((n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+3)&&!n.matches('input,textarea,.identity,.stone,.ceramic')))overflow.push({label,r,scroll:[n.scrollWidth,n.scrollHeight]});
    if(!n.matches('button,a,input,summary'))continue;
    if((b.width<43.9||b.height<43.9)&&!n.matches('a:not(.item,.circle)'))short.push({label,r});
    if(n.matches('button,a')&&!n.disabled&&!n.innerText.trim()&&!n.getAttribute('aria-label'))names.push(label);
    const x=b.x+b.width/2,y=b.y+b.height/2;
    if(x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&!n.disabled){
      const hit=document.elementFromPoint(Math.floor(x),Math.floor(y));
      if(!n.contains(hit)&&!n.closest('.seg')&&!n.closest('dialog'))overlay.push({label,r,hit:hit?.tagName});
    }
  }
  return {width:innerWidth,height:innerHeight,total:document.documentElement.scrollWidth,full:document.documentElement.scrollHeight,overflow,short,overlay,names};
});
module.exports={fs,path,assert,url,file,source,proof,launch,params,open,click,a,ready,snap,viewport,report,log,issues,controls,clean,out};
