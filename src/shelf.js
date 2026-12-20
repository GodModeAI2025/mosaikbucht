// Only records in the Mosaikbucht namespace. A small synchronous journal bridges a
// renderer crash before IndexedDB commit. No automatic third-party or cloud storage.
const Shelf=(()=>{
  'use strict';
  const base='gm25.mosaikbucht.1.';
  const handles=new Map(), latest=new Map();
  let db, opening;
  function setting(k) {try{return localStorage.getItem(base+'option.'+k)}catch{return null}}
  function set(k,v) {try{localStorage.setItem(base+'option.'+k,v)}catch{}}
  function valid(r) {
    return r&&r.format===1&&typeof r.id==='string'&&/^[a-f0-9]{32}$/.test(r.id)&&
      ['solo','couch','host','guest'].includes(r.mode)&&Number.isSafeInteger(r.time)&&
      (!['host','guest'].includes(r.mode)||parseCode(r.code)?.key===r.key)&&
      (r.mode==='guest'?(/^[a-f0-9]{32}$/.test(r.ticket)&&!!Table.name(r.name)):Table.safe(r.table,r.mode));
  }
  function parse(s) {
    try {const r=JSON.parse(s);return valid(r)?r:null}catch{return null}
  }
  function database(){
    if (db) return Promise.resolve(db);
    if (!opening) opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open('GodMode.Mosaikbucht.v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('parties',{keyPath:'id'});
      req.onsuccess=()=>{
        db=req.result;
        db.onversionchange=db.onclose=()=>{db?.close();db=null;opening=null};
        resolve(db);
      };
      req.onerror=req.onblocked=()=>reject(Error('Datenbank nicht verfügbar'));
    }).catch(e=>{opening=null;throw e});
    return opening;
  }
  async function transaction(mode,action) {
    const d=await database();
    return new Promise((resolve,reject)=>{
      let tx;
      try{tx=d.transaction('parties',mode,{durability:'strict'})}catch{tx=d.transaction('parties',mode)}
      const req=action(tx.objectStore('parties'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=tx.onerror=()=>reject(tx.error||Error('Speicher nicht verfügbar'));
    });
  }
  function journal() {
    const found=[];
    try {
      for (let i=0;i<localStorage.length;i++) {
        const k=localStorage.key(i);
        if(k?.startsWith(base+'state.')) {
          const r=parse(localStorage.getItem(k));
          if(r&&k===base+'state.'+r.id) found.push(r);
        }
      }
    } catch {}
    return found;
  }
  async function list() {
    const map=new Map();
    function collect(rows){
      for(const r of rows) {
        try{if(valid(r)&&(!map.has(r.id)||map.get(r.id).time<r.time)) map.set(r.id,r)}catch{}
      }
    }
    collect(journal());
    const read=transaction('readonly',s=>s.getAll()).catch(()=>[]);
    // Even in private mode a blocked database must not disable play.
    collect(await Promise.race([read,new Promise(resolve=>setTimeout(()=>resolve([]),1200))]));
    collect(journal());collect(latest.values());
    return [...map.values()].sort((a,b)=>b.time-a.time);
  }
  function save(raw,report) {
    const r=structuredClone(raw);
    r.time=Math.max(Date.now(),(latest.get(r.id)?.time||r.time||0)+1);
    raw.time=r.time;
    latest.set(r.id,r);
    let fast=false;
    try{localStorage.setItem(base+'state.'+r.id,JSON.stringify(r));fast=true}catch{}
    report(fast?'local':'pending');
    const onFinish=state=>{ if(latest.get(r.id)===r) report(state) };
    const t=setTimeout(()=>onFinish(fast?'local':'memory'),2000);
    function finish(dbOK){
      clearTimeout(t);
      // Once on disk, do not shadow updates or deletions originating in other tabs.
      if(latest.get(r.id)===r){
        if(fast||dbOK)latest.delete(r.id);
        report(dbOK?(fast?'both':'db'):(fast?'local':'memory'));
      }
      return dbOK;
    }
    const confirmed=transaction('readwrite',s=>s.put(r)).then(()=>finish(true),()=>finish(false));
    return {fast,confirmed};
  }
  async function remove(id) {
    latest.delete(id);
    const result=await transaction('readwrite',s=>s.delete(id)).then(()=>true).catch(()=>false);
    try{localStorage.removeItem(base+'state.'+id)}catch{return false}
    return result;
  }
  async function hold(id){
    if(handles.has(id))return false;
    const key=base+'lock.'+id;
    if (navigator.locks?.request) {
      return new Promise(resolve=>{
        navigator.locks.request(key,{ifAvailable:true},lock=>{
          if (!lock){resolve(false);return}
          return new Promise(release=>{handles.set(id,release);resolve(true)});
        }).catch(()=>resolve(false));
      });
    }
    // Older browsers without Web Locks use a short renewable lease.
    const token=nonce();
    try{
      const get=()=>JSON.parse(localStorage.getItem(key)||'null');
      if(get()?.until>Date.now())return false;
      const renew=()=>localStorage.setItem(key,JSON.stringify({token,until:Date.now()+9500}));
      renew();
      const timer=setInterval(()=>{try{if(get()?.token===token)renew()}catch{}},3000);
      handles.set(id,()=>{clearInterval(timer);try{if(get()?.token===token)localStorage.removeItem(key)}catch{}});
    }catch{handles.set(id,()=>{})}
    return true;
  }
  function free(id){ handles.get(id)?.();handles.delete(id) }
  async function probe(){
    const n=nonce();let ls=false, db=false;
    try{localStorage.setItem(base+'check.'+n,n);ls=localStorage.getItem(base+'check.'+n)===n;localStorage.removeItem(base+'check.'+n)}catch{}
    try{
      await transaction('readwrite',s=>s.put({id:n,probe:true}));
      db=(await transaction('readonly',s=>s.get(n)))?.probe===true;
      await transaction('readwrite',s=>s.delete(n));
    }catch{}
    return {ls,db};
  }
  return {list,save,remove,setting,set,hold,free,probe};
})();
