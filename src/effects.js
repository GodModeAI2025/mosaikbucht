// A quiet coastal glint. Loss of the optional WebGL context never affects a move.
const Effects=(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.querySelector('#shimmer');
  let active=Shelf.setting('motion')!=='off', sound=Shelf.setting('sound')!=='off';
  let gl,stamp,glFailed=false,frame=0,last=-100,ctx,gain;
  const on=()=>active&&!media.matches;
  function prepare(){
    try{
      gl=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power',depth:false});
      if(!gl)throw Error();
      const p=gl.createProgram();
      const compile=(type,source)=>{
        const sh=gl.createShader(type);
        gl.shaderSource(sh,source);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error();
        gl.attachShader(p,sh);gl.deleteShader(sh);
      };
      compile(gl.VERTEX_SHADER,`#version 300 es
        out vec2 uv;
        void main(){
          vec2 pos=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
          uv=pos;gl_Position=vec4(pos*2.-1.,0.,1.);
        }`);
      compile(gl.FRAGMENT_SHADER,`#version 300 es
        precision highp float;
        in vec2 uv;out vec4 col;
        uniform float t;
        float noise(vec2 p){return fract(sin(dot(p,vec2(23.45,87.12)))*4103.97);}
        void main(){
          vec2 p=uv*vec2(26.,34.);
          float h=noise(floor(p));
          float beat=sin(t*(.95+1.6*h)+h*170.);
          float r=length((fract(p)-.5+vec2(.17*beat,.11*sin(t+h)))*vec2(1.,2.8));
          float a=(1.-smoothstep(.0,.32,r))*smoothstep(.56,1.,beat);
          a*=smoothstep(.13,.41,uv.y)*(1.-smoothstep(.87,.99,uv.y));
          a*=.52*(1.-smoothstep(.05,.4,abs(uv.x-.52)));
          col=vec4(1.,.98,.73,1.)*a;
        }`);
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error();
      gl.useProgram(p);stamp=gl.getUniformLocation(p,'t');
      canvas.width=900;canvas.height=233;
      gl.viewport(0,0,canvas.width,canvas.height);
    }catch{glFailed=true;gl=null;canvas.hidden=true}
  }
  function draw(ms){
    if(ms-last>48){
      last=ms;
      gl.uniform1f(stamp,ms/1000);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    frame=requestAnimationFrame(draw);
  }
  function sync(){
    cancelAnimationFrame(frame);
    const live=on()&&!document.hidden&&document.body.dataset.screen==='welcome';
    document.documentElement.classList.toggle('still',!live);
    document.documentElement.classList.toggle('quiet',!on());
    if(!live||glFailed)return;
    if(!gl)prepare();
    if(gl)frame=requestAnimationFrame(draw);
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);gl=null});
  canvas.addEventListener('webglcontextrestored',sync);
  document.addEventListener('visibilitychange',sync);
  media.addEventListener('change',()=>{sync();document.dispatchEvent(new Event('motion-setting'))});
  function arm(){
    if(!sound)return;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        gain=ctx.createGain();gain.gain.value=.18;gain.connect(ctx.destination);
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{ctx=null}
  }
  function tone(hz,when,length,vol,ratio=1){
    const t=ctx.currentTime+when;
    for(const [multiple,strength,decay] of [[1,1,1],[2.67,.17,.48],[4.12,.052,.23]]){
      const o=ctx.createOscillator(),e=ctx.createGain(),f=hz*multiple;
      o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*ratio,t+length*.65);
      e.gain.setValueAtTime(.0001,t);
      e.gain.exponentialRampToValueAtTime(strength*vol,t+.004);
      e.gain.exponentialRampToValueAtTime(.0001,t+length*decay);
      o.connect(e);e.connect(gain);o.start(t);o.stop(t+length+.04);
    }
  }
  function play(kind){
    if(!sound||!ctx||ctx.state!=='running'||document.hidden)return;
    if(kind==='pick'){tone(842,0,.117,.52,.86);tone(407,.01,.09,.3,.81)}
    if(kind==='drop'){tone(455,0,.12,.74,.92);tone(741,.047,.155,.39)}
    if(kind==='bag'){for(let i=0;i<4;i++)tone(381+i*42,i*.036,.083,.32,.78)}
    if(kind==='move'){tone(418,0,.108,.41);tone(627,.052,.192,.38)}
    if(kind==='turn'){tone(523,0,.28,.35);tone(784,.12,.34,.38)}
    if(kind==='win')[392,523.25,659.25,784,1046.5].forEach((f,i)=>tone(f,.11*i,.68,.48));
  }
  function toggleSound(){
    sound=!sound;Shelf.set('sound',sound?'on':'off');
    if(sound){arm();setTimeout(()=>play('turn'),40)}
    else ctx?.suspend().catch(()=>{});
  }
  function toggleMotion(){active=!active;Shelf.set('motion',active?'on':'off');sync()}
  return {sync,on,play,arm,toggleMotion,toggleSound,get sound(){return sound},get auto(){return media.matches},
    get gl(){return !!gl},get audioOK(){return !!(window.AudioContext||window.webkitAudioContext)}};
})();

// Map the current visual frame (including an in-progress movement) to the next
// layout. Only the porcelain moves. The button and focus ring already belong
// to their new slot. Never animate through a handover or show an opponent's hand.
const Motion=(()=>{
  let frame=null;
  function remember(){
    if(!Effects.on()||!room||room.privacy||scene!=='playing'||sheet.open)return null;
    const rects=new Map();
    for(const n of $$('.stone:not([data-zone="market"])')){
      const r=$('.ceramic',n).getBoundingClientRect();
      if(r.bottom>0&&r.top<innerHeight)rects.set(n.dataset.id,r);
    }
    return {rects,id:room.r.id,seat:view?.seat};
  }
  function settle(start){
    if(!start||start.id!==room?.r.id||start.seat!==view?.seat||room.privacy||!Effects.on()||scene!=='playing')return;
    if(frame)cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      if(scene!=='playing'||room?.privacy||start.id!==room?.r.id||start.seat!==view?.seat)return;
      const animations=[];
      for(const n of $$('.stone:not([data-zone="market"])')){
        const from=start.rects.get(n.dataset.id),item=$('.ceramic',n);
        if(!from||!item?.animate)continue;
        const to=item.getBoundingClientRect(),dx=from.x-to.x,dy=from.y-to.y;
        if(Math.hypot(dx,dy)<1||to.bottom<0||to.top>innerHeight)continue;
        animations.push([item,dx,dy]);
      }
      for(const [item,x,y] of animations){
        item.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],
          {duration:Math.abs(x)+Math.abs(y)<18?140:275,easing:'cubic-bezier(.15,.83,.25,1.04)'});
      }
    });
  }
  return {remember,settle};
})();
