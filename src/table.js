// Authoritative model. One accepted command per revision, and no card identity
// crosses the network unless it is public or belongs to the recipient.
const Table = (() => {
  'use strict';
  function name(s) {
    return typeof s==='string' ? [...s.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/\s+/g,' ').trim()].slice(0,20).join(''):'';
  }
  function random(n) {
    const sample=new Uint32Array(1), upper=Math.floor(4294967296/n)*n;
    do crypto.getRandomValues(sample); while (sample[0]>=upper);
    return sample[0]%n;
  }
  const eq=(x,y)=>x.localeCompare(y,'de',{sensitivity:'base'})===0;
  function fresh(names) {
    const players=names.map(n=>({name:name(n), bot:false, ticket:null}));
    return {players, revision:0, state:null};
  }
  function asBot(t,i) {
    const n=Bay.names.find(n=>!t.players.some(p=>eq(p.name,n)));
    t.players[i]={name:n,bot:true,ticket:null};
  }
  function start(t) {
    if(t.state&&!t.state.win) return 'Diese Partie läuft schon.';
    while(t.players.length<4) asBot(t,t.players.length);
    t.state=Bay.deal(random,t.state?(t.state.start+1)%4:0,(t.state?.game||0)+1);
    t.revision++;
    return '';
  }
  function join(t,n,ticket) {
    if(typeof ticket!=='string'||!/^[a-f0-9]{32}$/.test(ticket))return {error:'Die Kennung für diesen Platz fehlt.'};
    const seat=t.players.findIndex(p=>p.ticket===ticket);
    if(seat>=1)return {seat};
    if(t.state)return {error:'Die Partie läuft. Öffne deinen gespeicherten Platz, um weiterzuspielen.'};
    if(t.players.length>=4)return {error:'Der Tisch ist schon mit vier Personen besetzt.'};
    const who=name(n);
    if(!who)return {error:'Wähle bitte einen Namen.'};
    if(t.players.some(p=>eq(p.name,who)))return {error:'Diesen Namen hat schon jemand. Wähle einen anderen.'};
    t.players.push({name:who,bot:false,ticket});
    t.revision++;
    return {seat:t.players.length-1};
  }
  function execute(t,seat,revision,move) {
    if(!t.state||!Number.isSafeInteger(seat)||seat<0||seat>3) return 'Der Tisch ist noch nicht bereit.';
    if(t.revision!==revision) return 'Der Spielstand hat sich geändert. Prüfe deinen Zug.';
    const result=Bay.play(t.state,seat,move);
    if(!result.ok) return result.why;
    t.revision++;
    return '';
  }
  function perspective(t,i,isOnline) {
    return {seat:i,revision:t.revision, players:t.players.map(({name,bot},k)=>({name,bot,online:bot||isOnline(k)})),
      state:t.state?Bay.view(t.state,i):null};
  }
  function safe(t, mode) {
    if (!t || !Number.isSafeInteger(t.revision) || t.revision<0 || !Array.isArray(t.players) ||
      t.players.length<1 || t.players.length>4 || t.players.some((p,i)=>!p||!name(p.name)||p.name!==name(p.name)||
      typeof p.bot!=='boolean'||(mode==='host'&&i&&!p.bot&&!/^[a-f0-9]{32}$/.test(p.ticket)))) return false;
    return !t.players[0].bot && (t.state ? t.players.length===4 && Bay.valid(t.state) : mode==='host');
  }
  // Reject malformed snapshots before they reach the UI. Rebuild public fields
  // explicitly. Guest saves contain no snapshot of the host's shoe or rack.
  function receive(m) {
    if(!Number.isSafeInteger(m.revision)||m.revision<0||!Number.isInteger(m.seat)||m.seat<1||m.seat>3||
      !Array.isArray(m.players)||m.players.length>4||!m.players[m.seat]||
      !m.players.every(p=>p&&name(p.name)===p.name&&p.name&&typeof p.bot==='boolean'&&typeof p.online==='boolean'))return;
    const packet=perspective({players:m.players,revision:m.revision},m.seat,i=>m.players[i].online);
    const v=m.state;
    if(v===null)return packet;
    if(!v||v.seat!==m.seat || m.players.length!==4 || !Array.isArray(v.hand)||!Array.isArray(v.table)||
       !Array.isArray(v.market)||v.market.length>3||!Array.isArray(v.log)||v.log.length>160||
       !Array.isArray(v.scores)||v.scores.length!==4||!Array.isArray(v.sizes)||v.sizes.length!==4||
       v.sizes[m.seat]!==v.hand.length || ![v.left,v.steps,v.game,...v.scores,...v.sizes].every(a=>Number.isSafeInteger(a)&&a>=0)||
       ![v.turn,v.breeze].every(x=>Bay.seats.includes(x))||!v.table.every(a=>Bay.row(a).ok)||
       !v.log.every(a=>a&&Bay.seats.includes(a.seat)&&['market','place','bag','pass'].includes(a.type)&&Number.isSafeInteger(a.step)&&
         (a.type!=='market'||Bay.isTile(a.tile))&&(a.type!=='place'||(Array.isArray(a.tiles)&&a.tiles.length<=84&&a.tiles.every(Bay.isTile)&&Number.isSafeInteger(a.gain))))||
       (v.win&&(!Array.isArray(v.win.seats)||!v.win.seats.length||v.win.seats.length>4||!v.win.seats.every(i=>Bay.seats.includes(i))||typeof v.win.why!=='string')))return;
    const ids=[...v.hand,...v.table.flat(),...v.market];
    if(!ids.every(Bay.isTile)||new Set(ids).size!==ids.length||
      v.sizes.reduce((a,b)=>a+b,v.left+v.market.length+v.table.flat().length)!==84)return;
    packet.state=v;
    return packet;
  }
  return {fresh,asBot,execute,start,join,name,eq,random,perspective,receive,safe};
})();
