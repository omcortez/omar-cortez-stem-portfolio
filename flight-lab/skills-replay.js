// Store the displayed flight only. No student code, audio or controller IDs.
class SkillsTape{
 constructor(s){
   this.solo=true;this.mode=s.mode;this.from=s.from;this.limit=s.limit||0;
   this.autonomous=!!s.autonomous;this.segment=0;this.frames=[];this.events=[];
   this.interval=.1;this.capture(s,true)
 }
 get duration(){return this.frames.at(-1)?.time||0}
 capture(s,force=false,placement=false){
   const prev=this.frames.at(-1),time=Math.max(s.time,this.duration);
   const mark=(kind,label)=>this.events.push({time,kind,label});
   const before=this.events.length;
   if(placement){
     this.segment++;
     if(s.resets!==prev.resets)mark("setup","Reset "+s.resets)
   }else if(prev){
     if(s.crashes>prev.crashes)mark("crash","Hard hit · Falling");
     else if(s.hits>prev.hits)mark("contact","Contact");
     if(s.stage!==prev.stage){
       if(s.stage==="flipped")mark("crash","Flipped");
       else if(s.stage==="ready"&&prev.stage==="falling")mark("setup","Landed upright");
       else if(s.stage==="ready"&&prev.stage==="landing")mark("score","Landed · +"+s.landing+" pts");
       else if(prev.stage==="ready"&&s.active&&prev.lifted)mark("setup","Relaunch")
     }
     if(s.lifted&&!prev.lifted)mark("score","Takeoff · +5 pts");
     if(s.autonomous){
       if(s.count!==prev.count)for(const k of autoKeys){
         if(s.counts[k]>prev.counts[k])mark("score",autoTasks[k][0]+" · +"+autoTasks[k][1]+" pts")
       }
     }else if(s.count!==prev.count||s.laps!==prev.laps){
       const n=ftPhase(prev.count),award=s.legs[n-1]-prev.legs[n-1];
       mark(award?"score":"gate",award?"Lap "+(1+prev.laps)+" · Phase "+n+" · +"+award+" pts":routeSteps[prev.count][1])
     }else if(prev.returning&&!s.returning)mark("gate","Lap "+s.lap+" · Back over red");
     if(s.limit&&prev.time<s.limit-10&&time>=s.limit-10)mark("clock","10 seconds left");
     if(s.done&&!prev.done)mark("clock","Finished · "+s.score+" pts")
   }
   const keyed=force||placement||before!==this.events.length||prev?.stage!==s.stage;
   if(!keyed&&time-this.duration<this.interval-1e-6)return;
   const {p,station,stationMode,blades,clock,engine,stage,lifted,landing,returning,count,laps,hits,
     crashes,armed,impact,slot,startDegrees,customStart,flipRoll,flipPitch,resets,done}=s;
   const frame={time,p:{...p},station,stationMode,blades,clock,engine,stage,lifted,landing,returning,count,
     laps,hits,crashes,armed,impact,slot,startDegrees,customStart,flipRoll,flipPitch,resets,done,
     legs:s.legs.slice(),counts:s.counts?{...s.counts}:null,light:s.light?{...s.light}:null,
     keyed,segment:this.segment,score:s.score};
   if(prev&&prev.time===time&&prev.segment===this.segment)this.frames.pop();
   this.frames.push(frame);
   // Long practice sessions retain event frames, with lower sampling between them.
   if(this.frames.length>4800&&this.frames.length%300===0){
     this.frames=this.frames.filter((f,i)=>f.keyed||i%2===0||i===this.frames.length-1);
     this.interval*=2
   }
 }
}
class SkillsPlayback{
 constructor(tape){
   this.tape=tape;this.rate=1;this.playing=true;this.pilot=0;this.map=false;
   this.sim=tape.autonomous?new AutonomousFlight(tape.mode):new SkillsRound(tape.mode,tape.from);
   this.chartName=tape.autonomous?"Autonomous":"Piloting";
   this.seek(0)
 }
 seek(seconds){
   const {frames,events,duration}=this.tape;
   this.time=clamp(seconds,0,duration);
   if(this.time>=duration)this.playing=false;
   let l=0,h=frames.length;
   while(l+1<h){const mid=(l+h)>>1;if(frames[mid].time<=this.time)l=mid;else h=mid}
   this.index=l;this.event=events.findLastIndex(e=>e.time<=this.time);
   const a=frames[l],b=frames[l+1],s=this.sim;
   const {score,segment,keyed,p,...state}=a;
   Object.assign(s,state);s.p={...p};s.time=this.time;
   if(!b||segment!==b.segment)return;
   const f=(this.time-a.time)/(b.time-a.time);
   for(const k of ["station","blades","clock","engine"])s[k]=lerp(a[k],b[k],f);
   for(const k of ["x","y","z","vx","vy","vz","pitch","roll","turn"])s.p[k]=lerp(p[k],b.p[k],f);
   const diff=b.p.yaw-p.yaw;
   s.p.yaw=p.yaw+Math.atan2(sin(diff),cos(diff))*f
 }
 advance(dt){if(this.playing)this.seek(this.time+dt*this.rate)}
 jump(i){
   const e=this.tape.events[i];if(!e)return;
   this.playing=false;this.seek(e.time);this.event=i
 }
}
