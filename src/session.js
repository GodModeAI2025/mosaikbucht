// Four fixed seats. A game in this browser may be a host, one guest or a local table.
class Room {
  static record(mode,names,invite) {
    const guest=mode==='guest', key=mode==='host'?newCode():invite?.key;
    const table=guest?null:Table.fresh(names);
    if (mode==='solo'||mode==='couch') Table.start(table);
    return {format:1, id:nonce(), time:Date.now(), mode, name:Table.name(names[0]),
      table, seat:0, code:invite?.code||key, key, relay:!!(invite?.relayId||invite?.relay),
      ticket:guest?nonce():null, draft:null};
  }
  constructor(record,events) {
    this.r=structuredClone(record);
    this.events=events;
    this.peers=new Map();
    this.info='';this.saveStatus='pending';
    this.network=['host','guest'].includes(record.mode);
    this.guest=record.mode==='guest';
    this.host=record.mode==='host';
    this.couch=record.mode==='couch';
    this.ref=null;
    this.ready=!this.network;
    this.connecting=this.guest;
    this.privacy=this.couch;
    this.obscured=false;
  }
  get table(){return this.r.table}
  get display(){return this.guest?this.published:this.localView()}
  get key(){return this.r.key}
  get invite(){return this.ready && this.host?this.r.code:null}
  get paused(){
    if(this.guest)return this.connecting||!this.ref||!!this.published?.players.some(p=>!p.online);
    return this.gaps().length>0;
  }
  gaps(){
    return this.host ? this.table.players.flatMap((p,i)=>i&&!p.bot&&!this.peers.has(p.ticket)?[i]:[]) : [];
  }
  localView(i=this.r.seat) {
    return Table.perspective(this.table,i,j=>!j||!this.host||this.peers.has(this.table.players[j].ticket));
  }
  tell(txt){if(!this.closed) this.events.notice(txt)}
  stage(txt){
    if (this.closed) return;
    this.info=txt;
    this.events.connection(txt);
  }
  persist(){
    return Shelf.save(this.r,state=>{
      if (this.closed) return;
      this.saveStatus=state;
      this.events.saved(state);
    });
  }
  protect(){
    if(this.couch && !this.privacy && !this.table.state.win){
      this.privacy=true;
      this.events.change();
    }
  }
  async open(turn=[],resume=false) {
    if(!await Shelf.hold(this.r.id))return 'Diese Partie ist in einem anderen Tab geöffnet.';
    if(this.closed){Shelf.free(this.r.id);return ''}
    // A previous owner may have saved or deleted this record while the confirmation was open.
    if(resume){
      const current=(await Shelf.list()).find(r=>r.id===this.r.id);
      if(this.closed||!current||current.mode!==this.r.mode||current.key!==this.r.key){
        Shelf.free(this.r.id);
        return 'Dieser Spielstand ist nicht mehr verfügbar. Öffne die Partien erneut.';
      }
      this.r=this.guest?{...current,code:this.r.code,relay:this.r.relay}:current;
    }
    if(!this.guest) {
      this.selectSeat();
      this.persist();
    }
    this.events.change();
    if (this.network) this.connect(turn);
    return '';
  }
  connect(turn=this.turn||[]){
    this.turn=turn;
    this.retry=false;
    this.linkError=false;
    this.deadlineCancel();
    if(this.guest){this.connecting=true;this.ref=null}
    this.ready=false;
    const old=this.wire;
    old?.end();
    this.peers.clear();
    this.stage(this.host?'Einladung wird vorbereitet …':'Der Tisch wird gesucht …');
    const wire=new Wire({host:this.host,key:this.key,relay:this.r.relay,relayId:parseCode(this.r.code)?.relayId,turn},{
      status:text=>{if(this.wire===wire)this.stage(text)},
      ready:code=>{
        if(this.wire!==wire||!this.host)return;
        this.ready=true;
        this.r.code=code;
        this.persist();
        this.stage('Einladung bereit');
        this.events.change();
      },
      retry:()=>{
        if(this.wire!==wire)return;
        this.retry=true;
        this.events.change();
      },
      up:link=>{
        if(this.wire!==wire)return link.close();
        if(this.guest){
          this.retry=false;
          this.ref=link;
          this.stage('Verbindung steht. Platz wird geprüft …');
          link.send({op:'join',ticket:this.r.ticket,name:this.r.name});
          this.deadlineCancel();
          this.deadline=setTimeout(()=>{if(this.connecting&&this.ref===link)link.close()},10000);
        } else {
          link.expire=setTimeout(()=>{if(!link.ticket)link.close()},10000);
        }
      },
      down:link=>{
        if(this.wire!==wire)return;
        clearTimeout(link.expire);
        if(this.guest&&this.ref===link){
          this.ref=null;this.connecting=true;this.ready=false;
          this.deadlineCancel();
          this.stage('Verbindung verloren. Dein Platz bleibt reserviert. Neuer Versuch läuft …');
          this.events.change();
        } else if(this.host&&link.ticket&&this.peers.get(link.ticket)===link) {
          this.peers.delete(link.ticket);
          this.share();
        }
      },
      message:(link,msg)=>{
        if(this.wire!==wire)return;
        if(this.host)this.fromGuest(link,msg);
        else if(this.ref===link)this.fromHost(msg);
      }
    });
    this.wire=wire;
    wire.run().catch(()=>{
      if(this.closed||wire!==this.wire)return;
      this.retry=true;this.linkError=true;
      this.stage(this.r.relay?'Relay nicht erreichbar. Prüfe das Netz und versuche es erneut.':
        'Direktverbindung nicht möglich. Prüfe HTTPS und WebRTC im Browsertest.');
      this.events.change();
    });
    this.events.change();
  }
  again(){
    if(!this.wire||this.host||this.linkError){this.connect();return}
    this.retry=false;this.stage('Neuer Versuch …');
    this.wire.retryNow();
    this.events.change();
  }
  fromGuest(link,m) {
    if(!link.ticket) {
      if(m.op!=='join')return link.close();
      clearTimeout(link.expire);
      const {seat,error}=Table.join(this.table,m.name,m.ticket);
      if (error) {
        link.send({op:'reject',reason:error});
        link.expire=setTimeout(link.close,1400);
        return;
      }
      const ticket=this.table.players[seat].ticket, old=this.peers.get(ticket);
      link.ticket=ticket;
      this.peers.set(ticket,link);
      old?.close();
      this.commit();
      return;
    }
    const i=this.table.players.findIndex(p=>p.ticket===link.ticket);
    if (i<1||this.peers.get(link.ticket)!==link)return link.close();
    if(m.op==='sync')return link.send({op:'view',data:this.localView(i)});
    if(m.op!=='move')return;
    const error=this.paused?'Ein Platz ist noch offline.':Table.execute(this.table,i,m.revision,m.move);
    if(error) {link.send({op:'view',data:this.localView(i),error});return}
    this.commit();
  }
  fromHost(msg){
    if(msg.op==='reject') {
      this.ref=null;this.wire.end();this.wire=null;this.ready=false;
      this.linkError=true;this.retry=true;this.deadlineCancel();
      this.stage(String(msg.reason).slice(0,180));
      this.events.change();
      return;
    }
    if(msg.op!=='view'||this.linkError)return;
    const v=Table.receive(msg.data);
    if(!v || (this.published && v.revision<this.published.revision)) {
      this.stage('Dieser Spielstand ist ungültig oder älter als dein letzter Zug. Verbindung prüfen.');
      this.ref?.close();
      return;
    }
    this.deadlineCancel();
    this.published=v;
    this.connecting=false;this.ready=true;this.retry=false;
    this.r.seat=v.seat;
    this.r.summary={players:v.players.map(p=>p.name),game:v.state?.game,turn:v.state?.steps,done:!!v.state?.win};
    if(this.r.draft&&this.r.draft.tag!==this.tag(v))this.r.draft=null;
    this.persist();
    this.stage('Am Tisch');
    this.events.change();
    if(msg.error)this.tell(String(msg.error).slice(0,130));
  }
  deadlineCancel(){clearTimeout(this.deadline);this.sending=false}
  tag(v){return v?.state?[v.state.game,v.state.steps,v.seat].join('.'):'lobby'}
  move(move,rev,computer=false){
    if(this.closed||this.paused||this.sending||this.obscured)return;
    if(this.guest){
      if(!this.ref||!this.published||this.published.state?.turn!==this.published.seat)return;
      this.sending=true;
      if(!this.ref.send({op:'move',revision:rev,move}))return this.deadlineCancel();
      this.deadline=setTimeout(()=>{this.ref?.send({op:'sync'});this.deadline=setTimeout(()=>this.ref?.close(),7000)},5500);
      this.events.change();
      return;
    }
    const i=this.table.state?.turn;
    if(i==null||this.table.players[i].bot!==computer||(!computer&&(this.privacy||this.r.seat!==i)))return;
    const error=Table.execute(this.table,i,rev,move);
    if(error)return this.tell(error);
    this.commit();
  }
  // On one device pass a covered rack. A bot plays even while the curtain is closed.
  selectSeat() {
    const turn=this.table?.state?.turn;
    if(!this.couch||turn==null)return;
    if(!this.table.players[turn].bot&&turn!==this.r.seat){
      this.privacy=true;
      this.r.seat=turn;
    }else if(this.table.players[turn].bot)this.privacy=true;
  }
  start(){
    if(this.guest||this.paused||this.closed)return;
    const error=Table.start(this.table);
    if(error)return this.tell(error);
    if(this.couch)this.privacy=true;
    this.commit();
  }
  remove(i) {
    if(!this.host||!this.gaps().includes(i)||this.closed)return;
    if(this.table.state)Table.asBot(this.table,i);
    else this.table.players.splice(i,1);
    this.table.revision++;
    this.commit();
  }
  commit(){
    this.selectSeat();
    if(this.r.draft&&this.r.draft.tag!==this.tag(this.localView()))this.r.draft=null;
    const {fast,confirmed}=this.persist();
    // In browsers blocking the fast journal give IndexedDB an opportunity to
    // finish before publishing. Delivery of snapshots is monotone and idempotent.
    if(this.host&&!fast) {
      this.obscured=true;
      const serial=this.table.revision;
      Promise.race([confirmed,new Promise(r=>setTimeout(r,1400))]).then(()=>{
        if(this.closed||serial!==this.table.revision)return;
        this.obscured=false;this.share();
      });
    }else this.share();
  }
  share(){
    if(this.closed||this.obscured)return;
    if(this.host)for(const [ticket,link] of [...this.peers]){
      const i=this.table.players.findIndex(p=>p.ticket===ticket);
      if(i>0)link.send({op:'view',data:this.localView(i)});
    }
    this.events.change();
  }
  close(){
    this.closed=true;
    this.deadlineCancel();
    this.wire?.end();
    this.peers.clear();
    Shelf.free(this.r.id);
  }
}
