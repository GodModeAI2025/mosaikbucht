// Public table + one private rack. The worker never receives the pool or the other hands.
const Advisor = (() => {
  'use strict';
  const {suit,number,row,bySuit} = Bay;
  function choices(cards,required) {
    // Enumerate templates by symbol/number, suppress equivalent physical twins.
    const slots = new Map(), stars = [];
    for (const id of [...cards].sort((a,b)=>+required.has(b)-+required.has(a))) {
      if (suit(id)===4) stars.push(id);
      else if (!slots.has(id%40)) slots.set(id%40,id);
    }
    const matches=[], hasStar=stars.length>0;
    function fit(keys) {
      let missing=0;
      const ids=[];
      for (let i=0;i<keys.length;i++) {
        const tile=slots.get(keys[i]);
        if (tile!==undefined) ids.push(tile);
        else if (!hasStar||++missing>1) return;
      }
      if (missing) ids.push(stars[0]);
      const use=ids.reduce((t,id)=>t+Number(required.has(id)),0);
      if (required.size && !use) return;
      matches.push({ids,use});
    }
    for (let n=0;n<10;n++) {
      const group = [n,n+10,n+20,n+30];
      fit(group);
      for (let i=0;i<4;i++) fit(group.filter((_,k)=>k!==i));
    }
    for (let c=0;c<4;c++)
      for (let i=0;i<8;i++) {
        const run=[];
        for (let j=i;j<10;j++) {
          run.push(c*10+j);
          if(run.length>=3) fit(run);
        }
      }
    return matches;
  }
  function usefulness(id,hand,table,breeze) {
    if (suit(id)===4) return 50;
    let score=suit(id)===breeze ? .35 : 0;
    for (const k of hand) {
      if (suit(k)===4) score+=.7;
      else if (number(k)===number(id)) score+=suit(k)!==suit(id) ? 1 : -.6;
      else if (suit(k)===suit(id)) {
        const gap=Math.abs(number(k)-number(id));
        if (gap<=2) score+=gap===1 ? 1.15 : .55;
      }
    }
    if (table.some(a=>row([...a,id]).ok)) score+=9;
    if (choices([id,...hand],new Set([id])).length) score+=5;
    return score;
  }
  function supply(v) {
    let pick=null, quality=-Infinity;
    for (const id of v.market) {
      const q=usefulness(id,v.hand,v.table,v.breeze);
      if(q>quality) {quality=q;pick=id}
    }
    if (pick!=null && (!v.left||quality>=1)) return {type:'market',tile:pick};
    return v.left?{type:'bag'}:{type:'pass'};
  }
  function suggest(v) {
    // Beam search over the rack, additions to existing rows, freed stars and splits.
    // Every complete proposal goes through exactly the same rules as a human move.
    let top=null, iterations=0;
    const initial=new Set(v.hand), seen=new Set(), candidates=[];
    function propose(table,hand,changes) {
      const played=v.hand.length-hand.length;
      if (!played) return;
      const bonus=v.hand.some(id=>suit(id)===v.breeze&&!hand.includes(id));
      const score=played*100+Number(bonus)*25-changes*.1-hand.filter(id=>id>=80).length*-2;
      if (top&&top.score>=score) return;
      const p=Bay.inspect(v,table);
      if (p.ok) top={score,table:p.table};
    }
    function expand(t,h,changes) {
      if (++iterations>250 || !h.length || top?.table.flat().length===v.table.flat().length+v.hand.length) return;
      const key=t.map(a=>[...a].sort((a,b)=>a-b).join('.')).sort().join('/');
      if (seen.has(key)) return;
      seen.add(key);
      const next=[];
      function push(tab,add,mods) {
        const hand=h.filter(id=>!add.includes(id));
        const score=add.length*12+Number(add.some(id=>suit(id)===v.breeze))*4-mods;
        propose(tab,hand,changes+mods);
        if (hand.length && iterations<250) next.push({tab,hand,changes:changes+mods,score});
      }
      for (const {ids} of choices(h,new Set())) push([...t,ids],ids,0);
      for (let i=0;i<t.length;i++) {
        const a=t[i];
        for (const id of h) {
          const result=row([...a,id]);
          if (result.ok) push(t.map((r,j)=>i===j?result.ids:r),[id],1);
        }
      }
      next.sort((a,b)=>b.score-a.score);
      // Explore a broad set of first moves before growing longer sequences.
      for (const n of next.slice(0,22)) candidates.push(n);
    }
    expand(v.table,v.hand,0);
    // Take an end from a long run, split a run of six or more, or cover a star.
    // Also allow two stones from a run to start a new combination.
    for (let i=0;i<v.table.length;i++) {
      const a=v.table[i], rest=v.table.filter((_,j)=>i!==j);
      const free=(base,loose,used=[])=>{
        const remaining=v.hand.filter(id=>!used.includes(id));
        if (loose.length===1) {
          for(const [j,b] of rest.entries()) {
            const r=row([...b,...loose]);
            if (r.ok && used.length) {
              const t=[...base,...rest.map((q,k)=>k===j?r.ids:q)];
              propose(t,remaining,2);
              candidates.push({tab:t,hand:remaining,changes:2});
            }
          }
        }
        const needed=new Set(loose);
        for (const {ids,use} of choices([...loose,...remaining],needed)) {
          if (use!==loose.length || !ids.some(id=>initial.has(id))) continue;
          const tab=[...rest,...base,ids], hand=remaining.filter(id=>!ids.includes(id));
          propose(tab,hand,2);
          candidates.push({tab,hand,changes:2});
        }
      };
      for(let j=0;j<a.length;j++) {
        const keep=a.filter((_,k)=>k!==j);
        if (row(keep).ok) free([keep],[a[j]]);
        if (a[j]>=80) for (const id of v.hand) {
          const swap=row([...keep,id]);
          if (id<80 && swap.ok) free([swap.ids],[a[j]],[id]);
        }
        if (a.length>=7 && j>=3 && j<=a.length-4) {
          const l=a.slice(0,j),r=a.slice(j+1);
          if(row(l).ok&&row(r).ok) free([l,r],[a[j]]);
        }
        if (a.length>=5 && j<a.length-1) {
          const keep=a.filter((_,k)=>k!==j&&k!==j+1);
          if(row(keep).ok) free([keep],a.slice(j,j+2));
        }
      }
    }
    let from=0;
    while(from<candidates.length && iterations<250) {
      const n=candidates[from++];
      if (n.hand.length) expand(n.tab,n.hand,n.changes);
    }
    return top?{type:'place',table:top.table}:supply(v);
  }
  return {suggest,supply};
})();
