// Record field state at 10 Hz in the tab. A guest samples the host packets it
// already receives. The recorder never sends video or any additional packets.
class TeamTape{
 constructor(matchRules){
   this.matchRules=matchRules;
   this.frames=[];this.events=[];this.bucket=-1
 }
 get duration(){return this.frames.at(-1)?.time??0}
 capture(g,packet){
   if(g.state!=="live"&&g.state!=="end")return;
   const bucket=Math.floor(g.elapsed*10+1e-6);
   if(bucket<=this.bucket||bucket>roundSeconds*10||g.elapsed<0)return;
   this.bucket=bucket;
   const snap=packet||packMatch(g);
   // packMatch returns a reference to the live supply. Own a copy on the tape.
   const data=snap.slice();data[3]=snap[3].slice();
   const frame={time:data[1],data,score:g.score};
   const prev=this.frames.at(-1);
   this.frames.push(frame);
   if(prev)this.mark(prev,frame)
 }
 mark(prev,now){
   const a=prev.data,b=now.data,s=now.score,last=prev.score;
   const add=(kind,label,pilot=-1,time=now.time)=>this.events.push({time,kind,label,pilot});
   const threshold=roundSeconds-warningSeconds;
   if(prev.time<threshold&&now.time>=threshold)add("clock","Final 30 seconds",-1,threshold);
   for(let id=0;id<2;id++){
     const p=a[4][id],q=b[4][id],name=id?"Blue":"Red";
     if(q[18]>p[18])add("crash",name+" hard hit",id);
     else if(q[15]>p[15])add("contact",name+" contact",id);
     if(p[9]==="falling"&&q[9]!=="falling")add("crash",name+(q[9]==="flipped"?" flipped":" landed upright"),id);
     if(q[12]>p[12])add("gate",name+" gate "+q[12]+" of 5",id)
   }
   if(s.lost>last.lost)add("contact","Ball lost");
   const delta=s.total-last.total;
   if(delta||s.balls!==last.balls){
     const goals=s.goals.flatMap((n,i)=>n>last.goals[i]?[i+1]:[]);
     const reason=goals.length?"Goal "+goals.join(" + "):s.bags!==last.bags?"Bean bag":
       s.path!==last.path?"Flight path":s.landing!==last.landing?"Cube landing":"Scoring zone";
     const pilot=s.path!==last.path?b[4].findIndex((p,i)=>p[12]===5&&a[4][i][12]!==5):
       s.landing!==last.landing?b[4].findIndex((p,i)=>p[9]!==a[4][i][9]&&p[2]>1):-1;
     add("score",reason+" · "+(delta>0?"+":"")+delta+(Math.abs(delta)===1?" pt":" pts"),pilot)
   }
 }
}
// Read-only playback. Rebuild discrete state from the earlier sample and
// interpolate movement only. A seek never reruns AI, physics or scoring.
class TeamPlayback{
 constructor(tape,pilot){
   this.tape=tape;this.sim=new TeamMatch(tape.matchRules);
   this.pilot=pilot;this.map=false;this.index=-1;this.time=0;
   this.rate=1;this.playing=true;this.event=-1;
   this.seek(0)
 }
 seek(seconds){
   const {frames,events,duration}=this.tape;
   this.time=clamp(seconds,0,duration);
   if(this.time===duration)this.playing=false;
   let lo=0,hi=frames.length;
   while(lo+1<hi){
     const mid=(lo+hi)>>1;
     if(frames[mid].time<=this.time)lo=mid;
     else hi=mid
   }
   const first=frames[lo],next=frames[lo+1]||first,g=this.sim;
   const mix=next===first?0:clamp((this.time-first.time)/(next.time-first.time),0,1);
   if(this.index!==lo){
     this.index=lo;
     restoreMatch(g,first.data)
   }
   this.event=events.findLastIndex(e=>e.time<=this.time);
   this.score=first.score;g.elapsed=this.time;
   for(const [i,t] of g.pilots.entries()){
     const a=first.data[4][i],b=next.data[4][i];
     for(let k=0;k<packedPose.length;k++){
       const field=packedPose[k],delta=b[k]-a[k];
       t.p[field]=a[k]+mix*(field==="yaw"?normalize(delta):delta)
     }
     t.walk=lerp(a[14],b[14],mix);t.clock=this.time;
     t.engine=g.done?0:t.active?1:t.armed?.4:0;
     t.blades=t.engine?this.time*(t.armed?26:68):0;
     t.impact=Math.max(0,a[16]-Math.max(0,this.time-first.time))
   }
   g.fixtures.forEach((f,i)=>f.open=lerp(first.data[5][i][0],next.data[5][i][0],mix));
   g.balls.forEach((b,i)=>b.d=lerp(first.data[6][i][1],next.data[6][i]?.[1]??first.data[6][i][1],mix))
 }
 jump(index){
   const event=this.tape.events[index];if(!event)return;
   this.playing=false;
   if(event.pilot>=0)this.pilot=event.pilot;
   this.seek(event.time);this.event=index
 }
 advance(dt){if(this.playing)this.seek(this.time+dt*this.rate)}
}
