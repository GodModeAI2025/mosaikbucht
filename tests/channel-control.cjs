'use strict';
// Entirely separate, empty test document, no game code. Never logs SDP or addresses.
const {chromium,webkit}=require('playwright');
const {fs,path,proof}=require("./base.cjs");
const http=require('node:http');
const server=http.createServer((_,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><title>Channel control</title>')});
async function control(a,b,base){
  const pair=[a,b];
  const contexts=await Promise.all(pair.map(x=>x.newContext()));
  try{
    const pg=await Promise.all(contexts.map(c=>c.newPage()));
    await Promise.all(pg.map(p=>p.goto(base)));
    const start=Date.now();
    await Promise.all(pg.map((p,i)=>p.evaluate(i=>{
      window.conn=new RTCPeerConnection({iceServers:[]});
      window.count=0;window.states=[];
      window.listen=port=>{
        window.line=port;
        port.onmessage=e=>{if(e.data==='control-'+(1-i))count++};
        const send=()=>port.send('control-'+i);
        if(port.readyState==='open')send(); else port.onopen=send;
      };
      for(const type of ['iceconnectionstatechange','connectionstatechange','icegatheringstatechange'])conn.addEventListener(type,()=>states.push([Math.round(performance.now()),type,conn.connectionState,conn.iceConnectionState,conn.iceGatheringState]));
      if(i===0)listen(conn.createDataChannel('probe'));else conn.ondatachannel=e=>listen(e.channel);
      window.describe=async remote=>{
        if(remote)await conn.setRemoteDescription(remote);
        await conn.setLocalDescription(await (i===0?conn.createOffer():conn.createAnswer()));
        if(conn.iceGatheringState!=='complete'){
          await new Promise(resolve=>{const tm=setTimeout(resolve,6000);conn.onicegatheringstatechange=()=>{if(conn.iceGatheringState==='complete'){clearTimeout(tm);resolve()}}});
        }
        return conn.localDescription.toJSON();
      };
    },i)));
    const offer=await pg[0].evaluate(()=>describe());
    const answer=await pg[1].evaluate(d=>describe(d),offer);
    await pg[0].evaluate(d=>conn.setRemoteDescription(d),answer);
    await Promise.all(pg.map(p=>p.waitForFunction(()=>count>0,null,{timeout:35000}).catch(()=>{})));
    const ms=Date.now()-start;
    const points=await Promise.all(pg.map(p=>p.evaluate(()=>({count,state:conn.connectionState,ice:conn.iceConnectionState,signaling:conn.signalingState,gathering:conn.iceGatheringState,channel:window.line?.readyState??null,states}))));
    const row={browsers:pair.map(x=>[x.browserType().name(),x.version()]),ms,points};
    console.log(row.browsers,ms,points.map(p=>p.count));
    return row;
  }finally{await Promise.all(contexts.map(c=>c.close()))}
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port+'/';
  let c,w;
  try{
    c=await chromium.launch();w=await webkit.launch();
    const rows=await Promise.all([[c,c],[c,w],[w,c],[w,w]].map(pair=>control(...pair,base)));
    fs.writeFileSync(path.join(proof,'kontrolle.json'),JSON.stringify(rows,null,2)+'\n');
  }finally{await Promise.all([c?.close(),w?.close()])}
})().catch(err=>{process.exitCode=1;console.error(err.message.split('\n')[0])}).finally(()=>server.close());
