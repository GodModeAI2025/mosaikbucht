'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const bundle=['rules','advisor','table'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n');
const {Bay,Advisor,Table}=new Function(bundle+'\nreturn {Bay,Advisor,Table}')();
const tests=[];
function test(name,fn){fn();tests.push(name)}
const {row,inspect,deal,view,play,valid}=Bay;
const fixed=n=>n-1;
function seed(a){return n=>((a=(1664525*a+1013904223)>>>0)/4294967296*n)|0}
test('Alle 84 Steine verteilt, keine zweite Identität',()=>{
  const s=deal(fixed);
  assert(valid(s));assert.equal(s.pool.length,41);assert.equal(s.market.length,3);
  assert(s.hands.every(h=>h.length===10));assert.deepEqual(s.scores,[0,0,0,0]);
  assert.equal(new Set([...s.pool,...s.hands.flat(),...s.market]).size,84);
});
test('Reihe, obere und untere Grenze sowie doppelte Werte',()=>{
  assert.deepEqual(row([9,7,8]).ids,[7,8,9]);
  assert.deepEqual(row([40,1,2]).ids,[40,1,2]);
  assert(row([21,22,23,24,25,26,27]).ok);assert(row([0,1,2,3,4,5,6,7,8,9]).ok);
  for(const a of [[0,1],[9,0,1],[4,44,5],[2,4,5],[9,19,18],[0,0,0],[1,2,4,5,6],[1,3,5,81],['6',7,8],[8,9,10],[-1,0,1],[82,81,3]])assert(!row(a).ok);
});
test('Gruppen, Sterne und symbolübergreifende Eindeutigkeit',()=>{
  assert(row([0,10,20,30]).ok);assert(row([9,19,29]).ok);
  assert(!row([10,50,20]).ok);assert(!row([0,40,10,20,30]).ok);
  assert.deepEqual(row([23,80,25]).wild,{id:80,suit:2,value:5});
  assert.deepEqual(row([82,9,8]).wild,{id:82,suit:0,value:8});
  assert.deepEqual(row([11,12,83]).wild,{id:83,suit:1,value:4});
  assert.deepEqual(row([6,36,81]).wild,{id:81,suit:1,value:7});
  assert(!row([6,16,26,36,80]).ok);
});
test('Jede mögliche Kombination aus drei Steinen mit unabhängiger Referenz',()=>{
  const shapes=new Set();
  for(let n=0;n<10;n++)for(const omitted of Bay.seats)
    shapes.add(Bay.seats.filter(c=>c!==omitted).map(c=>10*c+n).join('.'));
  for(let c=0;c<4;c++)for(let n=0;n<=7;n++)shapes.add([0,1,2].map(d=>10*c+n+d).join('.'));
  for(let i=0;i<82;i++)for(let j=i+1;j<83;j++)for(let k=j+1;k<84;k++){
    const a=[i,j,k];
    const expected=j>=80?false:k<80?shapes.has(a.map(n=>n%40).sort((a,b)=>a-b).join('.')):
      Array.from({length:40},(_,t)=>t).some(t=>shapes.has([i%40,j%40,t].sort((a,b)=>a-b).join('.')));
    const result=row(a);
    assert.equal(result.ok,expected,a.join(','));
    if(result.ok)assert.deepEqual(row(result.ids).ids,result.ids);
  }
});
test('Umstellen ohne Diebstahl, Nebeneffekt oder doppelten Bonus',()=>{
  const v={hand:[4,5,6,7,8,35,45,82],table:[[0,1,2,3],[15,25,75]],breeze:0};
  // A group of sixes, no duplicated symbol.
  assert(row(v.table[1]).ok);
  const x=inspect(v,[[0,1,2],[3,4,5],[15,25,75]]);
  assert(x.ok);assert.equal(x.gain,3);assert.equal(x.bonus,1);
  assert(!inspect(v,[[0,1,2],[4,5,6],[15,25,75]]).ok);
  assert(!inspect(v,v.table).ok);
  assert(!inspect(v,[[0,1,2,3,4],[15,25,75],[4,5,6]]).ok);
  assert(!inspect(v,[[0,1,2,3],[15,25,75],[6,7,8,9]]).ok);
  assert.equal(inspect(v,[[0,1,2,3,82],[15,25,75]]).gain,1);
});
test('Markt wechseln, Beutel verdeckt und Wind nach vier Plätzen',()=>{
  const s=deal(fixed),w=s.breeze;
  for(let i=0;i<4;i++){
    const tile=s.market[1], h=s.hands[i].length;
    assert(play(s,i,i===1?{type:'bag'}:{type:'market',tile}).ok);
    assert(valid(s));assert.equal(s.hands[i].length,h+1);
    if(i===1)assert(!('tile' in s.log.at(-1)));
    else assert(s.hands[i].includes(tile)&&!s.market.includes(tile));
    assert.equal(s.breeze,i===3?(w+1)%4:w);
  }
});
test('Keine Rückschlüsse im Gastpaket auf Kennungen oder verdeckte Hände',()=>{
  const t=Table.fresh(['A']);const ticket='2'.repeat(32);
  assert(Table.join(t,'A',ticket).error);
  assert.equal(Table.join(t,'B',ticket).seat,1);
  assert.equal(Table.join(t,'C',ticket).seat,1);
  assert(Table.join(t,'C','').error);
  assert.equal(Table.join(t,'C','3'.repeat(32)).seat,2);
  assert.equal(Table.join(t,'D','4'.repeat(32)).seat,3);
  assert(Table.join(t,'E','5'.repeat(32)).error);
  assert(!Table.start(t));assert(Table.safe(t,'host'));
  assert.equal(Table.join(t,'B',ticket).seat,1);
  const packet=Table.perspective(t,1,()=>true),copy=Table.receive(packet);
  assert.deepEqual(copy.state.hand,t.state.hands[1]);
  assert(!('pool' in copy.state)&&!('hands' in copy.state));
  assert(!JSON.stringify(packet).includes(ticket));
  packet.state.hand[0]=packet.state.hand[1];assert(!Table.receive(packet));
});
test('Zugfolge, falscher Platz, fremde ID und alte Revision ändern nichts',()=>{
  const t=Table.fresh(['A']);assert(!Table.start(t));assert.equal(t.players.filter(p=>p.bot).length,3);
  for(const [i,r,move] of [[1,1,{type:'bag'}],[0,2,{type:'bag'}],[0,1,{type:'pass'}],[0,1,{type:'market',tile:t.state.pool[0]}],[0,1,{type:'place',table:[t.state.hands[3]]}],[0,1,null],[0,1,{type:'other'}]]){
    const before=structuredClone(t);assert(Table.execute(t,i,r,move));assert.deepEqual(t,before);
  }
  assert(!Table.execute(t,0,1,{type:'bag'}));assert(Table.execute(t,0,1,{type:'bag'}));
  const n=t.players[2].name;Table.asBot(t,1);assert.notEqual(t.players[1].name,n);
});
test('Sieg durch leere Hand oder Muschelziel und wechselnder Start',()=>{
  for(const empty of [true,false]){
    const s=deal(fixed);
    s.hands[0]=empty?[2,3,4]:[2,3,4,9];s.scores[0]=empty?0:14;
    assert(play(s,0,{type:'place',table:[[2,3,4]]}).ok);
    assert.deepEqual(s.win.seats,[0]);assert.equal(s.win.why,empty?'Hand geleert':'Muschelziel erreicht');
    assert(!play(s,0,{type:'bag'}).ok);
    const t={players:Table.fresh(['A','B','C','D']).players,revision:12,state:s};
    assert(!Table.start(t));assert.equal(t.state.turn,1);assert.equal(t.state.game,2);assert(valid(t.state));
  }
});
test('Leerer Vorrat, letzter Marktstein, vier Pässe und geteilter Sieg',()=>{
  for(const tied of [true,false]){
    const s=deal(fixed);
    s.pool=[];s.market=[6];s.scores=[0,5,5,1];
    if(!tied)s.hands[2].push(7);
    assert(!play(s,0,{type:'bag'}).ok);assert(play(s,0,{type:'market',tile:6}).ok);
    for(const seat of [1,2,3,0])assert(play(s,seat,{type:'pass'}).ok);
    assert.deepEqual(s.win.seats,tied?[1,2]:[1]);assert.equal(s.passes,4);
  }
});
test('Tipp nutzt fremde Tischsteine, ohne verdeckte Information zu benötigen',()=>{
  const v={hand:[13,23,30],table:[[0,1,2,3]],market:[],left:0,breeze:1};
  const move=Advisor.suggest(v);
  assert.equal(move.type,'place');assert.equal(inspect(v,move.table).gain,3);
  assert.equal(Advisor.supply({...v,hand:[7,8],market:[9,17,26]}).tile,9);
});
const games=[],times=[];
test('Vollständige Viererpartien ohne Regelverletzung',()=>{
  const runs=Number(process.env.RUNS||60);
  for(let k=1;k<=runs;k++){
    const s=deal(seed(k),k%4);
    while(!s.win&&s.steps<180){
      const v=view(s,s.turn), before=JSON.stringify(v);
      const start=performance.now(),move=Advisor.suggest(v);times.push(performance.now()-start);
      assert.equal(JSON.stringify(v),before);
      assert(play(s,s.turn,move).ok);assert(valid(s));assert(s.table.every(a=>row(a).ok));
    }
    assert(s.win);games.push({seed:k,steps:s.steps,reason:s.win.why,places:s.win.seats});
  }
});
times.sort((a,b)=>a-b);
process.stdout.write(JSON.stringify({tests,triples:84*83*82/6,games,turns:times.length,p95:times[Math.floor(times.length*.95)],max:times.at(-1)},null,2)+'\n');
