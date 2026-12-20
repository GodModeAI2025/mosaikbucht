// Reine Spielregeln. Der Spielstand ist nur beim Gastgeber vollständig.
// Die Vorschau und der Computer arbeiten ausschließlich mit der eigenen Ansicht.
const Bay = (() => {
  'use strict';
  const suits = ['Sonne', 'Welle', 'Blatt', 'Blüte'];
  const names = ['Lina', 'Finn', 'Mika', 'Elif', 'Noah', 'Juna', 'Piet'];
  const isTile = n => Number.isInteger(n) && n >= 0 && n < 84;
  const suit = id => id >= 80 ? 4 : Math.floor(id % 40 / 10);
  const number = id => id >= 80 ? 0 : id % 10 + 1;
  const label = id => suit(id) === 4 ? 'Stern' : suits[suit(id)] + ' ' + number(id);
  const bySuit = (a,b) => suit(a) - suit(b) || number(a) - number(b) || a - b;
  const byValue = (a,b) => (number(a)||11) - (number(b)||11) || suit(a) - suit(b) || a - b;
  const distinct = xs => new Set(xs).size === xs.length;
  const fail = why => ({ok:false, why});
  const seats = [0,1,2,3], goal = 15;
  function deal(random, start=0, game=1) {
    const pool = Array.from({length:84}, (_,i) => i);
    for (let i=83; i>0; --i) {
      const j = random(i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const hands = seats.map(() => pool.splice(-10).sort(bySuit));
    return {
      game, start, hands, market:pool.splice(-3), pool,
      table:[], turn:start, steps:0, breeze:random(4),
      scores:[0,0,0,0], passes:0, log:[], win:null
    };
  }
  function view(s, seat) {
    const {hands,pool,...rest} = s;
    // Do not hand out object references to an in-process observer either.
    return structuredClone({...rest, seat, hand:hands[seat], left:pool.length, sizes:hands.map(h=>h.length)});
  }
  function row(ids) {
    if (!Array.isArray(ids) || ids.length<3) return fail('Ergänze auf mindestens drei Steine.');
    if (ids.length>10) return fail('Eine Reihe endet spätestens bei 10.');
    if (!ids.every(isTile) || !distinct(ids)) return fail('Ein Stein kommt doppelt vor oder fehlt.');
    const naturals = ids.filter(id=>id<80).sort(bySuit);
    const star = ids.find(id=>id>=80);
    if (ids.length - naturals.length > 1) return fail('Pro Kombination ist nur ein Stern erlaubt.');
    const first = naturals[0], n = number(first), c = suit(first);
    const out = naturals.slice();
    let wild = null;
    if (naturals.every(id=>number(id)===n)) {
      if (ids.length>4 || !distinct(naturals.map(suit))) return fail('Eine Gruppe braucht verschiedene Symbole.');
      if (star != null) {
        const missing = seats.find(k=>!naturals.some(id=>suit(id)===k));
        wild = {id:star, suit:missing, value:n};
        out.splice(naturals.filter(id=>suit(id)<missing).length,0,star);
      }
      return {ok:true, kind:'Gruppe', ids:out, wild};
    }
    if (!naturals.every(id=>suit(id)===c))
      return fail('Nimm gleiche Zahlen oder eine Folge mit demselben Symbol.');
    if (!distinct(naturals.map(number))) return fail('In der Reihe darf jede Zahl nur einmal vorkommen.');
    const high = number(naturals.at(-1)), span = high - n + 1;
    if (span>ids.length) return fail('In der Reihe fehlt eine Zwischenzahl.');
    if (star != null) {
      // Prefer filling a gap, then the high end. A star is never zero or eleven.
      let missing = span === ids.length ? n : (high<10 ? high+1 : n-1);
      while (naturals.some(id=>number(id)===missing)) missing++;
      wild = {id:star, suit:c, value:missing};
      out.splice(naturals.filter(id=>number(id)<missing).length,0,star);
    }
    return {ok:true, kind:'Reihe', ids:out, wild};
  }
  function inspect(v, table) {
    if (!Array.isArray(table) || table.length>28 || !table.every(a=>Array.isArray(a)&&a.length<=10))
      return fail('Prüfe die Anzahl der Reihen und Steine.');
    const old = v.table.flat(), all = table.flat(), seen = new Set(all);
    if (!distinct(all) || !all.every(isTile)) return fail('Ein Stein ist doppelt oder unbekannt.');
    const own = new Set(v.hand), allowed = new Set([...old,...own]);
    if (all.some(id=>!allowed.has(id))) return fail('Diese Steine gehören nicht zu deinem Zug.');
    if (old.some(id=>!seen.has(id))) return fail('Alle bisherigen Tischsteine müssen auf dem Tisch bleiben.');
    const placed = all.filter(id=>own.has(id));
    const canonical = [];
    for (const [i,ids] of table.entries()) {
      const result = row(ids);
      if (!result.ok) return fail('Nr. '+(i+1)+' · '+result.why);
      canonical.push(result.ids);
    }
    if (!placed.length) return fail('Lege mindestens einen eigenen Stein aus oder ziehe einen.');
    const bonus = +placed.some(id=>suit(id)===v.breeze);
    return {ok:true, placed, bonus, gain:placed.length+bonus, table:canonical};
  }
  // Reject the whole request before changing any part of the match.
  function play(s, seat, action) {
    if (s.win) return fail('Die Partie ist vorbei.');
    if (seat!==s.turn) return fail('Du bist noch nicht am Zug.');
    if (!action || typeof action!=='object') return fail('Unbekannter Zug.');
    const {type} = action;
    const hand=s.hands[seat], canDraw=s.market.length || s.pool.length;
    const log = {seat, type, step:s.steps+1, wind:s.breeze};
    if (type==='place') {
      const result=inspect(view(s,seat),action.table);
      if (!result.ok) return result;
      s.table=result.table;
      s.hands[seat]=hand.filter(id=>!result.placed.includes(id));
      s.scores[seat]+=result.gain;
      Object.assign(log,{tiles:result.placed,gain:result.gain,bonus:result.bonus});
    } else if (type==='market') {
      const i=s.market.indexOf(action.tile);
      if (i<0) return fail('Der Stein liegt nicht mehr im Markt.');
      hand.push(action.tile); log.tile=action.tile;
      if (s.pool.length) s.market[i]=s.pool.pop();
      else s.market.splice(i,1);
    } else if (type==='bag') {
      if (!s.pool.length) return fail('Der Beutel ist leer.');
      hand.push(s.pool.pop()); // No tile ID in the public history.
    } else if (type==='pass') {
      if (canDraw) return fail('Ziehen ist noch möglich.');
    } else return fail('Unbekannter Zug.');
    s.passes=type==='pass'?s.passes+1:0;
    s.log=[...s.log.slice(-159),log];
    ++s.steps;
    if (!s.hands[seat].length || s.scores[seat]>=goal) {
      s.win={seats:[seat], why:!s.hands[seat].length?'Hand geleert':'Muschelziel erreicht'};
    } else if (s.passes===4) {
      const high=Math.max(...s.scores);
      const best=seats.filter(i=>s.scores[i]===high);
      const fewest=Math.min(...best.map(i=>s.hands[i].length));
      s.win={seats:best.filter(i=>s.hands[i].length===fewest),why:'Alle vier haben gepasst'};
    } else {
      s.turn=(seat+1)%4;
      if (s.steps%4===0) s.breeze=(s.breeze+1)%4;
    }
    return {ok:true,log};
  }
  function valid(s) {
    if (!s || !Array.isArray(s.hands)||s.hands.length!==4||!s.hands.every(Array.isArray)||
      !Array.isArray(s.table)||!s.table.every(a=>row(a).ok)||!Array.isArray(s.market)||s.market.length>3||
      !Array.isArray(s.pool)||!Array.isArray(s.log)||!Array.isArray(s.scores)||s.scores.length!==4||
      !s.scores.every(n=>Number.isSafeInteger(n)&&n>=0)||!seats.includes(s.turn)||!seats.includes(s.start)||
      !seats.includes(s.breeze)||![s.steps,s.game,s.passes].every(n=>Number.isSafeInteger(n)&&n>=0)||
      (s.win&&(!Array.isArray(s.win.seats)||!s.win.seats.length||!s.win.seats.every(i=>seats.includes(i))))) return false;
    const ids=[...s.hands.flat(), ...s.table.flat(), ...s.market, ...s.pool];
    return ids.length===84&&distinct(ids)&&ids.every(isTile);
  }
  return {suits,names,seats,goal,isTile,label,byValue,bySuit,number,suit,deal,view,row,inspect,play,valid};
})();
