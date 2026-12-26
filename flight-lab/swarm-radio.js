// A parallel block gives each radio the same start tick. Buffer its independent
// 10 ms physics, then merge snapshots by tick. Waiting members hold position.
// No USB, timers or native threads. Only the shared clock is visible to playback.
class SwarmRadio{
 constructor(config,emit){
   const error=swarmProblem(config.pads);if(error)throw Error(error);
   this.pads=config.pads.map(p=>[...p]);
   this.emit=emit;this.step=0;this.events=new Map();this.inGroup=false;
   this.members=this.pads.map((pad,i)=>{
     const r=new VirtualRadio({...config,field:0,mode:"free",lesson:-1},()=>this.snapshot(i));
     r.s=prepEducation(swarmMember(pad,i),config);
     r.log=value=>this.log?.("Drone "+i+" · "+value);
     return r
   });
   this.s=this.members[0].s;
   this.states=this.members.map(r=>this.state(r));this.contacts=new Set();
 }
 now(){return this.step/100}
 get active(){return this.members.some(r=>r.s.active)}
 input(buttons,sticks){for(const r of this.members){r.s.buttons=buttons;r.s.sticks=sticks}}
 state(r){
   const s=r.s;
   return {p:{...s.p},stage:s.stage,clock:s.clock,light:s.light,ctrlLight:s.ctrlLight,engine:s.engine,blades:s.blades,
     origin:s.origin,startPad:s.startPad,home:s.home,zeroYaw:s.zeroYaw,launches:s.launches,landings:s.landings,
     airtime:s.airtime,trim:s.trim,slow:s.slow,fast:s.fast,headless:s.headless,hits:s.hits,
     rollRate:s.rollRate,pitchRate:s.pitchRate,ax:s.ax,ay:s.ay,az:s.az,flipRoll:s.flipRoll,flipPitch:s.flipPitch,
     tones:[...r.tones]};
 }
 snapshot(i){
   const r=this.members[i];
   let changes=this.events.get(r.step);
   if(!changes)this.events.set(r.step,changes=[]);
   changes[i]=this.state(r);
 }
 frame(){return {t:this.now(),fleet:this.states,near:this.near||[],tones:this.states.flatMap(s=>s.tones)}}
 commit(){
   const end=Math.max(...this.members.map(r=>r.step));
   for(const [i,r] of this.members.entries()){
     while(r.step<end)r.tick();
     this.snapshot(i)
   }
   const ticks=Array.from(this.events.keys()).sort((a,b)=>a-b);
   for(const k of ticks){
     this.step=k;const changed=this.events.get(k);this.events.delete(k);
     changed.forEach((v,i)=>this.states[i]=v);
     // Warn on intersecting propeller envelopes without changing a student's choreography.
     const near=new Set(),touching=new Set();
     for(let i=0;i<this.states.length;i++)for(let j=0;j<i;j++){
       const a=this.states[i].p,b=this.states[j].p;
       if(Math.abs(a.z-b.z)>.095||distance(a,b)>.235)continue;
       near.add(i);near.add(j);const pair=j+" and "+i;touching.add(pair);
       if(!this.contacts.has(pair))this.log?.("Spacing · drones "+pair+" overlap at "+this.now().toFixed(2)+" s.");
     }
     this.contacts=touching;this.near=Array.from(near);this.emit();
   }
 }
 runGroup(fn){
   if(this.inGroup)return fn();
   this.inGroup=true;
   try{return fn()}finally{this.inGroup=false;this.commit()}
 }
 place(pads){
   if(this.members.some(r=>r.s.launches))throw Error("Place the drones before the first takeoff.");
   const error=swarmProblem(pads);if(error)throw Error(error);
   if(pads.length!==this.members.length)throw Error("Supply one [X, Y] pad for each drone.");
   this.pads=pads;
   this.runGroup(()=>this.members.forEach((r,i)=>setSwarmPad(r.s,pads[i])));
 }
 call(op,a){
   switch(op){
     case "fleetSize":return this.members.length;
     case "placeFleet":this.place(a[0]);return null;
     case "fleetPosition":return this.members.map(({s})=>[(s.p.y-4)*100,-s.p.x*100,(s.p.z-s.restHeight)*100].map(x=>+x.toFixed(1)));
     case "beginFleet":this.inGroup=true;return null;
     case "endFleet":this.inGroup=false;this.commit();return null;
     case "member":{
       const [i,cmd,args]=a,r=this.members[i];if(!r)throw Error("Unknown drone "+i);
       return this.runGroup(()=>r.call(cmd,args))
     }
     case "clock":
       if(this.lastClock===this.step)this.runGroup(()=>this.members[0].tick());
       this.lastClock=this.step;return this.now();
     default:return this.runGroup(()=>this.members[0].call(op,a));
   }
 }
 finish(){
   if(this.active&&this.step<29980){
     this.log("Simulator landing. Add swarm.land() before disconnecting.");
     this.runGroup(()=>{for(const r of this.members)r.land()})
   }
   this.runGroup(()=>{for(const r of this.members)r.tones=[0,0]});
 }
}
