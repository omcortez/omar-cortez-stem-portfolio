// Rooms use only WebRTC data channels. One browser owns all inputs, scoring and time.
// Load PeerJS only on an explicit request to host or join. No audio/video streams.
const roomAlphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>roomAlphabet[x%32]).join("");
const roomCodeOK=s=>typeof s==="string"&&s.length===6&&[...s].every(k=>roomAlphabet.includes(k));
const cleanAxes=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)?a.map(x=>clamp(x,-1,1)):zeroAxes;
const packedPose=["x","y","z","yaw","pitch","roll","vx","vy","vz"];
const round3=x=>Math.round(x*1000)/1000;
// Keep a ball just short of a zone outside it, even after repeated replays.
// Repacking a four-decimal sample such as 4.3885 must preserve that sample.
function trackPosition(d){
 const scaled=d*10000;
 return Math.round(scaled)/10000===d?d:Math.floor(scaled)/10000
}
function packMatch(g){
 return [g.state,round3(g.elapsed),round3(g.countdown),g.supply,
 g.pilots.map(t=>[...packedPose.map(k=>round3(t.p[k])),t.stage,t.speedLevel,+t.headless,t.path,+t.armed,round3(t.walk),t.hits,round3(t.impact),+t.around,t.crashes]),
 g.fixtures.map(f=>[round3(f.open),+f.cleared]),
 g.balls.map(b=>[b.i,trackPosition(b.d),+b.goal,+b.lost]),
 [g.robot,g.loaders,g.priority,crewJobs.indexOf(g.job),g.track,...g.loading]]
}
function restoreMatch(g,data){
 if(!Array.isArray(data)||data.length!==8)return false;
 const [state,time,countdown,supply,pilots,objects,balls,crew]=data;
 const matrix=(a,n,m)=>Array.isArray(a)&&a.length===n&&a.every(v=>Array.isArray(v)&&v.length===m&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6));
 if(!["lobby","preflight","countdown","live","end"].includes(state)||!matrix([[time,countdown]],1,2)||!matrix([supply],1,2)||
    !matrix([crew],1,7)||!crew.every(Number.isInteger)||![-1,0,1].includes(crew[0])||crew[1]<0||crew[1]>3||crew[2]<0||crew[2]>4||crewJobs[crew[3]]===undefined||crew.slice(4).some(i=>i< -1||i>3)||
    !Array.isArray(pilots)||pilots.length!==2||!pilots.every(a=>Array.isArray(a)&&["lifting","landing","flying","locked","ready","falling","flipped"].includes(a[9])&&matrix([a.filter((_,k)=>k!==9)],1,18))||
    !matrix(objects,g.fixtures.length,2)||!Array.isArray(balls)||balls.length>40||!matrix(balls,balls.length,4)||!balls.every(b=>[0,1,2,3].includes(b[0])))return false;
 const jump=state!==g.state||Math.abs(time-g.elapsed)>.35;
 g.robot=crew[0];g.loaders=crew[1];g.priority=crew[2];g.job=crewJobs[crew[3]];g.track=crew[4];g.loading=crew.slice(5);
 g.state=state;g.elapsed=time;g.countdown=countdown;g.supply=supply;g.done=state==="end";
 pilots.forEach((a,i)=>{
   const t=g.pilots[i];t.nextPose=Object.fromEntries(packedPose.map((k,j)=>[k,a[j]]));
   if(jump||state!=="live"||a[9]==="flipped")Object.assign(t.p,t.nextPose);
   if(a[18]&&a[9]==="ready"&&(t.stage!=="ready"||a[18]!==t.crashes))t.recoveredAt=time;
   t.bot=i===g.robot;t.crashes=a[18];
   t.stage=a[9];t.setSpeed(a[10]);t.headless=!!a[11];t.path=a[12];t.armed=!!a[13];t.walk=a[14];t.hits=a[15];t.impact=a[16];t.around=!!a[17];t.window=g.pathOpen;t.clock=time;
 });
 objects.forEach(([open,cleared],i)=>Object.assign(g.fixtures[i],{open,cleared:!!cleared}));
 g.balls=balls.map(([i,d,goal,lost])=>({...ballAt(i,d),goal:!!goal,lost:!!lost}));
 return true
}
function smoothMatch(g,dt){
 for(const t of g.pilots)if(t.nextPose){
   for(const k of packedPose){
     let diff=t.nextPose[k]-t.p[k];if(k==="yaw")diff=normalize(diff);
     t.p[k]+=diff*(1-Math.exp(-32*dt))
   }
   if(t.active||t.armed)t.blades+=dt*(t.armed?26:68)
 }
}
function peerLibrary(){
 if(window.Peer)return Promise.resolve();
 return new Promise((resolve,reject)=>{
   const lib=document.createElement("script");lib.src="peerjs.min.js";
   lib.onload=resolve;lib.onerror=reject;document.head.append(lib)
 })
}
class TeamRoom{
 constructor(host,code,onChange,onError,onMessage){
   this.host=host;this.code=host?newCode(6):code;
   this.change=onChange;this.error=onError;this.message=onMessage;
   this.game=new TeamMatch(true);this.seat=host?0:-1;this.clients=new Map();
   this.roles=[1,0,0,0];this.fill=true;this.inputs=[zeroAxes,zeroAxes];this.timestamps=[0,0];
   this.last=0;this.updated=performance.now();this.closed=false;this.online=false;
 }
 async open(){
   this.wait=setTimeout(()=>this.fail("Room connection timed out. Try another code or use one Chromebook."),16000);
   try{
     await peerLibrary();if(this.closed)return;
     const id="owl-ft2-"+this.code;
     const peer=this.peer=new Peer(this.host?id:"owl-ft2-player-"+newCode(14),{secure:true,debug:0});
     peer.on("error",e=>{
       if(this.closed||this.host&&this.online&&e.type==="peer-unavailable")return;
       if(this.online&&this.game.state!=="lobby"&&e.type==="network")return;
       this.fail(e.type==="peer-unavailable"?"Room not found. Check the code and ask the host to stay in the lobby.":e.type==="unavailable-id"?"Room code taken. Create another room.":"Online connection failed. Check your network or use one Chromebook.")
     });
     peer.on("open",()=>{
       if(this.closed)return;
       if(this.host){this.connected();return}
       const c=this.server=peer.connect(id,{reliable:true,serialization:"json"});
       c.on("data",d=>this.receive(d));c.on("close",()=>this.fail("Host disconnected. Return to the lobby to try again."));
       c.on("error",()=>this.fail("Lost the host connection."))
     });
     peer.on("connection",c=>{
       if(!this.host||this.closed){c.close();return}
       c.on("open",()=>this.accept(c));
       c.on("data",d=>this.handle(c,d));
       c.on("close",()=>this.remove(c));c.on("error",()=>this.remove(c))
     });
     peer.on("disconnected",()=>{
       if(!this.closed&&this.game.state==="lobby")this.fail("Room service disconnected. Start a new room or use one Chromebook.")
     })
   }catch{this.fail("Room service unavailable. Try one Chromebook instead.")}
 }
 connected(){
   if(this.closed)return;
   clearTimeout(this.wait);this.online=true;this.updated=performance.now();this.change()
 }
 fail(note){if(this.closed)return;this.shutdown();this.error(note)}
 shutdown(){
   this.closed=true;clearTimeout(this.wait);this.peer?.destroy();this.clients.clear()
 }
 send(c,data){if(c?.open&&!this.closed)try{c.send(data)}catch{c.close()}}
 accept(c){
   const slot=this.roles.indexOf(0);
   if(this.game.state!=="lobby"||slot<0){
     this.send(c,[slot<0?"full":"started"]);setTimeout(()=>c.close(),550);return
   }
   this.roles[slot]=1;this.clients.set(c,slot);this.sync()
 }
 remove(c){
   const k=this.clients.get(c);if(k===undefined||this.closed)return;
   this.clients.delete(c);this.roles[k]=0;
   if(k<2)this.inputs[k]=zeroAxes;
   this.message(roleNames[k]+" left the room.");this.sync()
 }
 sync(){
   for(const [c,i] of this.clients)this.send(c,["seats",i,this.roles,this.fill]);
   this.change()
 }
 handle(c,d){
   if(!Array.isArray(d)||this.closed)return;
   let k=c===null?this.seat:this.clients.get(c);if(k===undefined)return;
   const [kind,arg,val]=d;
   if(this.game.state==="lobby"){
     if(kind==="seat"&&Number.isInteger(arg)&&this.roles[arg]===0&&arg>=0&&arg<4){
       this.roles[arg]=1;this.roles[k]=0;
       if(c)this.clients.set(c,arg);else this.seat=arg;
       this.sync()
     }else if(kind==="ready"&&c){
       this.roles[k]=this.roles[k]===2?1:2;this.sync()
     }
   }else if(this.game.state==="live"||this.game.preparing){
     if(kind==="axes"&&k<2){
       this.inputs[k]=cleanAxes(arg);this.timestamps[k]=performance.now()
     }else if(kind==="act"){
       const ok=this.game.command(k,arg,val);
       if(!ok&&arg==="load"){if(c)this.send(c,["blocked"]);else this.message("Placement blocked. Try another spot.")}
     }
   }
 }
 request(...data){if(this.host)this.handle(null,data);else this.send(this.server,data)}
 get startable(){
   return this.host&&this.game.state==="lobby"&&this.roles.slice(0,2).some(Boolean)&&this.clients.size>0&&[...this.clients.values()].every(k=>this.roles[k]===2)
 }
 start(){
   if(!this.startable)return;
   if(this.fill){
     const robot=this.roles.slice(0,2).indexOf(0);
     this.game.assign(robot,(this.roles[2]?0:1)|(this.roles[3]?0:2))
   }
   this.game.begin();this.publish();this.change()
 }
 startTimer(){
   // Starting the clock is local to the host, never a pilot network command.
   if(!this.host||this.closed||!this.game.startTimer())return false;
   this.publish();this.change();return true
 }
 back(){
   if(!this.host)return;
   this.game=new TeamMatch(true);this.roles=this.roles.map(x=>x?1:0);
   this.inputs=[zeroAxes,zeroAxes];this.publish();this.sync()
 }
 publish(){
   const snap=["state",packMatch(this.game)];
   for(const c of this.clients.keys())if(!c.bufferSize||this.game.done)this.send(c,snap)
 }
 receive(d){
   if(!Array.isArray(d)||this.closed)return;
   const [kind,v,roles]=d;
   if(kind==="full"||kind==="started")return this.fail(kind==="full"?"All four seats are taken.":"A round is underway. Join between matches.");
   if(kind==="blocked")return this.message("Placement blocked. Try another spot.");
   if(kind==="seats"&&Number.isInteger(v)&&v>=0&&v<4&&Array.isArray(roles)&&roles.length===4&&roles.every(x=>[0,1,2].includes(x))){
     this.seat=v;this.roles=roles;this.fill=d[3]===true;this.connected()
   }
   if(kind==="state"){
     const prev=this.game.state;
     if(!restoreMatch(this.game,v))return;
     this.game.tape?.capture(this.game,v);
     this.updated=performance.now();
     if(this.game.state!==prev)this.change()
   }
 }
 update(now,dt,stick){
   if(!this.online||this.closed)return;
   const running=this.game.state==="live"||this.game.preparing;
   if(!this.host){
     smoothMatch(this.game,dt);
     if(running&&this.seat<2&&now-this.last>38){this.request("axes",stick);this.last=now}
     if(running&&now-this.updated>12000)this.fail("Lost contact with the host. Rejoin between matches.");
     return
   }
   if(this.seat<2){this.inputs[this.seat]=stick;this.timestamps[this.seat]=now}
   for(let i=0;i<2;i++)if(now-this.timestamps[i]>300)this.inputs[i]=zeroAxes;
   if(now-this.last>55&&running){this.publish();this.last=now}
 }
}
