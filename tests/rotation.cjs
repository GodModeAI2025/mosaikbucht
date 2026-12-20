'use strict';
const {assert,ready,report}=require('./base.cjs');

// Used only in explicit scenarios with a specific opening. The next deal
// uses the normal random source again, including on rematches.
async function prepare(pg,seed){
  await pg.evaluate(seed=>{
    const real=Bay.deal;
    Bay.deal=(_,start,game)=>{
      Bay.deal=real;
      return real(n=>((seed=(1664525*seed+1013904223)>>>0)/4294967296*n)|0,start,game);
    };
  },seed);
  report('Feste Austeilung für Prüffall',{seed});
}
async function rotation(pg,steps=4,game=1){
  // A computer can legitimately clear its rack before the next human turn.
  // Three workers may also fall back after 7.2 s each, plus display time.
  const snapshot=()=>pg.evaluate(()=>{
    const v=view.state;
    return {game:v.game,start:v.start,steps:v.steps,turn:v.turn,win:v.win,sizes:v.sizes,scores:v.scores,
      phase:scene,valid:Bay.valid(room.table.state),started:!!botTask,pending:!!botTimer,
      curtain:room.privacy,paused:room.paused,log:v.log.map(m=>[m.step,m.seat,m.type])};
  });
  const start=Date.now();
  try{
    await pg.waitForFunction(([g,n])=>view?.state?.game===g&&(view.state.steps>=n||view.state.win),[game,steps],{timeout:30000});
  }catch(err){
    report('Zeitüberschreitung',{elapsed:Date.now()-start,expected:steps,...await snapshot()});throw err;
  }
  const s=await snapshot();
  report('Umlauf',{elapsed:Date.now()-start,expected:steps,...s});
  assert.equal(s.game,game);assert.ok(s.valid);
  assert.equal(s.log.length,s.steps);assert.ok(s.steps>0&&s.steps<=steps);
  for(const [i,[step,seat]] of s.log.entries()){
    assert.equal(step,i+1);assert.equal(seat,(s.start+i)%4);
  }
  if(s.win){
    assert.equal(s.phase,'finished');
    const winner=s.log.at(-1)[1];
    assert.deepEqual(s.win.seats,[winner]);
    assert.equal(s.log.at(-1)[2],'place');
    if(s.sizes[winner]===0)assert.equal(s.win.why,'Hand geleert');
    else{assert.ok(s.scores[winner]>=15);assert.equal(s.win.why,'Muschelziel erreicht')}
    await ready(pg,'.results',s.win.why);
    assert.ok(await pg.evaluate(i=>document.querySelector('.results li strong').textContent===view.players[i].name+' · Sieg',winner));
  }else{
    assert.equal(s.steps,steps);assert.equal(s.turn,0);assert.ok(!s.paused);
    assert.ok(await pg.evaluate(()=>room.couch?room.privacy&&scene==='handover':isTurn()));
  }
  return s;
}
module.exports={prepare,rotation};
