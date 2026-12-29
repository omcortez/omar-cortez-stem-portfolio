// Teamwork • feet, north = +y. The six foot margin accommodates the pilot station.
// RECF Mission 2027 setup 5.1, 5.8 and 5.10–13. Curves, downwash and switch
// response are approximations for practice, not measurements of a specific kit.
const southLine=6,northLine=26;
const roundSeconds=90,warningSeconds=30,countInSeconds=3;
const teamColors=["#ff5369","#3698ff"],roleNames=["Red pilot","Blue pilot","Red loader","Blue loader"];
const teamGates=[
 {...soloRing(0,0,57,0,"#20d992"),x:7.85,y:17.35},
 {...soloRing(0,0,71,0,"#ffda32"),x:7.85,y:21.45},
 {...soloArch(0,0,0,"#2585fb"),x:.05,y:25},
 {...soloArch(0,0,0,"#f94459"),x:-3.3,y:12}
];
const teamCubes=[{...soloBox(0,0,12,13,"#2585fb"),x:-9.25,y:25.25,points:20},
 {...soloBox(0,0,17,20,"#ff4258"),x:9.04,y:25.04,points:15}];
const teamPosts=teamGates.slice(0,2).map(g=>({x:g.x,y:g.y,z:g.z-g.outer}));
const teamPads=teamPosts.map(q=>({...q,z:q.z-1.19,a:0,r:-1,outer:1.08}));
const teamObstacles=[...teamGates,...teamPosts,...teamCubes,...teamPads];
const teamField={w:10,d:northLine,h:10,indoor:true,blocks:[],gates:teamGates};
const pathHints=["Green keyhole ↑","Yellow keyhole ↑","Blue arch ↓","Around red, then under ↑","Blue arch ↑","Path complete +10"];
const teamRoute=[0,1,2,3,2],pathSigns=[1,1,-1,1,1];
const pilotActs=["take","land","speed","arm","power","lock","headless"];
const setupActs=["speed","arm","headless"];
const trackXs=[-7.55,-4.05,.95,4.45];
function makeTrack(i){
 const x=trackXs[i],pts=[[x,26],[x,23],[x,22],[x,21]];
 if(i===0)pts.push([x,16],[x,15],[x,11]);
 if(i===1){
   pts.push([x,17.2]);
   for(let j=1;j<=10;j++)pts.push([x+.25-.25*cos(PI*j/10),17.2-.25*sin(PI*j/10)]);
   pts.push([x+.5,18.15],[x+.5,19.15],[x+.5,20]);
   for(let j=1;j<=10;j++)pts.push([x+.75-.25*cos(PI*j/10),20+.25*sin(PI*j/10)]);
   pts.push([x+1,15],[x+1,14],[x+1,11]);
 }
 if(i===2)pts.push([x+1.5,19.5],[x+1.5,16.3],[x+1.5,15.3],[x+1.5,11.2]);
 if(i===3)pts.push([x+.83,20.17],[x+.83,18.95],[x+1.66,18.12],[x+1.66,13],[x+2.49,12.17],[x+2.49,10.95]);
 let length=0,parts=[];
 for(let j=1;j<pts.length;j++){
   const [a,b]=pts[j-1],[u,v]=pts[j],l=hypot(u-a,v-b);
   const blue=j===2||i===0&&j===5||i===1&&(j===16||j===29)||i===2&&j===6||i===3&&j===5;
   parts.push({a,b,u,v,l,start:length,dx:(u-a)/l,dy:(v-b)/l,color:j===3?"#ffd139":blue?"#3988ff":"#32cf8f"});
   length+=l;
 }
 const point=d=>{
   const s=clamp(d,0,length),t=parts.find(t=>s<t.start+t.l)||parts.at(-1);
   return {x:t.a+t.dx*(s-t.start),y:t.b+t.dy*(s-t.start),dx:t.dx,dy:t.dy}
 };
 return {x,parts,point,length,goal:point(length),zone:4};
}
const tracks=trackXs.map((_,i)=>makeTrack(i));
const lowLayout=[[0,3.5],[0,10.5],[2,3.5],[2,5+Math.SQRT2*1.5+3.7]];
const highLayout=[[3,3.5,38/12,43/12],[3,5+.83*Math.SQRT2+.61,28/12,29/12]];
const pillarLayout=[[2,1],[3.5,0],[8.8+PI/4+1.45,0],[tracks[1].length-5,1],[tracks[1].length-3.5,0]];
function teamFixtures(){
 return [...lowLayout.map(([i,d])=>({kind:"low",i,d,rise:.68,offset:.93})),
 ...highLayout.map(([i,d,offset,rise])=>({kind:"bag",i,d,rise,offset})),
 ...pillarLayout.map(([d,v])=>({kind:"post",i:1,d,rise:v?.95:.17,offset:0}))]
 .map(o=>{const p=tracks[o.i].point(o.d);return {...o,x:p.x+o.offset,y:p.y,base:p.x,open:0,cleared:false}});
}
class TeamPilot extends SkillsFlight{
 constructor(id,random=Math.random){
   super("practice",1,{startDegrees:0});this.field=teamField;this.id=id;
   this.home={x:id?7.5:2.5,y:6.5,z:halfHeight};Object.assign(this.p,this.home);
   this.light={rgb:id?[32,139,255]:[255,40,67],level:1,mode:"solid",speed:1,start:0};
   this.walk=this.home.x;this.path=0;this.around=false;this.pending=null;this.window=false;
   this.random=random;this.bot=false;this.crashes=0;this.fallTime=0;this.recoveredAt=-Infinity;
 }
 get down(){return this.stage==="falling"||this.stage==="flipped"}
 prepare(dt,stick){
   // Reuse the two-stick arming gesture without passing positive throttle to quickLift.
   if(stick&&stick[1]<0)this.manualStart(dt,stick);
   else this.inwardTime=0;
   if(this.armed)this.blades+=dt*26
 }
 // Only speed into an obstacle counts. Sliding along it at full speed is fine.
 rebound(nx,ny,nz,depth,blocked){
   const p=this.p,speed=-(nx*p.vx+ny*p.vy+nz*p.vz);
   const onCube=nz===1&&p.z>1&&p.z<2&&teamCubes.some(b=>Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<b.b+.1);
   super.rebound(nx,ny,nz,depth,blocked);
   if(!this.bot&&this.active&&(this.itemContact||onCube)&&speed>=(Math.abs(nz)>.8?2.15:3.15))this.fall(this.random()<.2)
 }
 fall(flip){
   if(!this.active)return;
   const p=this.p;
   this.stage="falling";this.crashes++;this.armed=false;this.engine=0;
   this.contacts.length=0;this.pending=null;this.impact=.38;
   this.fallTime=0;this.invert=flip;this.bank=p.roll;this.tilt=p.pitch;
   p.vx*=.28;p.vy*=.28;p.vz=Math.min(0,p.vz);p.turn=0;
   this.dropTo=this.surface(p)+halfHeight;
   this.duration=Math.max(.18,(p.vz+Math.sqrt(p.vz*p.vz+64.348*Math.max(0,p.z-this.dropTo)))/32.174)
 }
 tick(dt,axes){
   if(!this.down)return super.tick(dt,axes);
   this.clock+=dt;this.cool-=dt;this.impact=Math.max(0,this.impact-dt);
   if(this.stage==="flipped")return;
   const p=this.p;
   this.fallTime+=dt;
   const t=Math.min(1,this.fallTime/this.duration);
   p.roll=lerp(this.bank,this.invert?PI:0,t)+.5*sin(PI*t);
   p.pitch=this.tilt*(1-t)+.24*sin(PI*t);
   p.vz-=32.174*dt;
   p.x=clamp(p.x+dt*p.vx,-10+eduReach,10-eduReach);
   p.y=clamp(p.y+dt*p.vy,southLine+eduReach,northLine-eduReach);
   this.dropTo=Math.min(this.dropTo,this.surface(p)+halfHeight);
   p.z=Math.max(this.dropTo,p.z+p.vz*dt);
   const landed=t===1&&p.z<=this.dropTo;
   if(landed){
     p.vx=p.vy=p.vz=p.pitch=0;p.roll=this.invert?PI:0;
     this.stage=this.invert?"flipped":"ready";this.recoveredAt=this.clock;
     this.inwardTime=0;this.ignoreCorners=false;
   }
   this.skillsTick(dt,landed)
 }
 get target(){return this.window?teamGates[teamRoute[this.path]]:null}
 action(a){
   if(this.down||!pilotActs.includes(a)&&a!=="quickLift")return;
   if(a==="headless"){this.headless=!this.headless;return}
   if(a==="take"||a==="quickLift")this.hoverZ=this.p.z+2.2;
   Flight.prototype.action.call(this,a)
 }
 surface(old,p=this.p){
   for(const b of teamCubes)if(old.z>=b.h+halfHeight-.001&&Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<=b.b+.09)return b.h;
   return 0
 }
 // Low paddles, upright pillars and the two bag stands are small compared
 // with the arch. Resolve a contact against their nearest exposed face.
 fixtureHit(){
   const p=this.p;
   if(!this.fixtures||p.z>4)return;
   const box=(x,y,w,d,bottom,top)=>{
     const sx=w+eduExtent(p.yaw),sy=d+eduExtent(p.yaw+PI/2);
     const dx=sx-Math.abs(p.x-x),dy=sy-Math.abs(p.y-y);
     const hi=top+halfHeight-p.z,lo=p.z+halfHeight-bottom;
     const depth=Math.min(dx,dy,hi,lo);
     if(depth<=0)return false;
     const nx=depth===dx?Math.sign(p.x-x)||1:0;
     const ny=!nx&&depth===dy?Math.sign(p.y-y)||1:0;
     const nz=nx||ny?0:depth===hi?1:-1;
     this.rebound(nx,ny,nz,depth,q=>Math.abs(q.x-x)<sx&&Math.abs(q.y-y)<sy&&q.z<top+halfHeight&&q.z>bottom-halfHeight);
     return true
   };
   for(const f of this.fixtures){
     if(Math.abs(p.y-f.y)>.82)continue;
     if(f.kind==="low"){
       if(box(f.base+.61,f.y,.63,.34,-1,.68-.15*f.open))break
     }else if(f.kind==="post"){
       if(!f.cleared&&box(f.x,f.y,.095,f.rise>.7?.095:.4,-1,f.rise))break
     }else{
       const z=f.rise-.16*f.open;
       if(box(f.x,f.y,.47,.4,z-.08,z+(f.cleared?0:.1))||box(f.x,f.y,.04,.04,-1,z-.08))break
     }
   }
 }
 gates(old){
   const p=this.p;
   if(p.y<southLine+eduReach)this.rebound(0,1,0,southLine+eduReach-p.y,q=>q.y<southLine+eduReach);
   this.itemContact=true;
   for(const o of teamObstacles)if(clearance(o,p)<0){this.deflect(o,old);break}
   if(this.active)this.fixtureHit();
   this.itemContact=false;
   if(this.active&&this.window&&this.path<5)this.checkTeamPath(old);
 }
 checkTeamPath(old){
   const p=this.p;
   for(const [id,g] of teamGates.entries()){
     const d=p.y-g.y,prev=old.y-g.y,dx=Math.abs(p.x-g.x);
     if(this.path===3&&id===3&&prev>=0&&d<0&&dx>4.25+eduExtent(p.yaw))this.around=true;
     const inside=g.arch?dx<2.5&&p.z<5.25:hypot(dx,p.z-g.z)<g.r;
     if(this.pending===id&&(!inside||d*pathSigns[this.path]<0))this.pending=null;
     if(!inside)continue;
     if(prev<0&&d>=0||prev>0&&d<=0){
       const sign=prev<0?1:-1;
       if(teamRoute[this.path]!==id||sign!==pathSigns[this.path]||(this.path===3&&!this.around)){
         if(this.path)this.say("Path restarted · begin at green");
         this.path=0;this.pending=null;this.around=false;
       }
       if(teamRoute[this.path]===id&&sign===pathSigns[this.path])this.pending=id;
     }
     if(this.pending===id&&d*pathSigns[this.path]>eduExtent(p.yaw+PI/2)){
       this.path++;this.pending=null;this.say(pathHints[this.path],1.5);break
     }
   }
 }
 skillsTick(dt,landed){
   this.walk+=clamp(clamp(this.p.x,0,10)-this.walk,-4.6*dt,4.6*dt);
   if(landed){this.armed=false;if(this.path<5){this.path=0;this.around=false;this.pending=null}}
 }
}
function teamScore(s){
 const goals=[0,0,0,0];let zone=0,lost=0;
 for(const b of s.balls){
   if(b.lost)lost++;
   else if(b.goal)goals[b.i]++;
   else if(b.d>=tracks[b.i].zone)zone++;
 }
 const balls=2*goals.reduce((x,y)=>x+y,0),bonus=5*Math.min(...goals);
 const bags=10*s.fixtures.filter(f=>f.kind==="bag"&&f.cleared).length;
 const path=10*s.pilots.filter(t=>t.path===5).length;
 let landing=0;
 for(const b of teamCubes)if(s.pilots.some(t=>!t.active&&!t.armed&&!t.down&&Math.abs(t.p.z-halfHeight-b.h)<.01&&Math.max(Math.abs(t.p.x-b.x),Math.abs(t.p.y-b.y))<=b.b+.09))landing+=b.points;
 return {goals,balls,bonus,zone,bags,path,landing,lost,total:balls+zone+bonus+bags+path+landing}
}
const ballAt=(i,d)=>({i,d,v:0,side:0,goal:false,lost:false});
class TeamMatch{
 constructor(matchRules=false,random=Math.random){
   this.random=random;this.matchRules=matchRules;this.elapsed=0;this.done=false;this.pilots=[new TeamPilot(0,random),new TeamPilot(1,random)];
   this.supply=[18,18];this.fixtures=teamFixtures();
   for(const t of this.pilots)t.fixtures=this.fixtures;
   this.balls=[ballAt(1,6),ballAt(1,tracks[1].length-6),ballAt(2,6.06),ballAt(2,8.12)];
   this.state="lobby";this.countdown=0;
   this.robot=-1;this.loaders=0;this.priority=0;this.job="";this.track=-1;this.loading=[-1,-1];
 }
 assign(robot,loaders,priority=0){
   if(this.state!=="lobby")return;
   this.robot=robot;this.loaders=loaders;this.priority=priority;
   this.pilots.forEach((p,i)=>p.bot=i===robot);
   this.crew=robot>=0||loaders?new TeamCrew(this):null
 }
 get score(){return teamScore(this)}
 // Practice opens the flight path early. Every round shares the same clock.
 get secondsLeft(){return Math.max(0,Math.ceil(roundSeconds-this.elapsed-1e-8))}
 get endgame(){return this.secondsLeft<=warningSeconds}
 get pathOpen(){return !this.matchRules||this.endgame}
 get countIn(){return this.state==="countdown"?Math.max(1,Math.ceil(this.countdown-1e-8)):0}
 get warning(){return this.state==="live"&&this.endgame&&this.secondsLeft>warningSeconds-3}
 begin(){
   if(this.state==="lobby")this.state="preflight"
 }
 startTimer(){
   if(this.state!=="preflight")return false;
   this.state="countdown";this.countdown=countInSeconds;
   return true
 }
 get preparing(){return this.state==="preflight"||this.state==="countdown"}
 freeSpot(i,d){
   return Number.isInteger(i)&&i>=0&&i<4&&Number.isFinite(d)&&d>=.09&&d<=2.91&&this.supply[i>>1]>0&&
     !this.balls.some(b=>b.i===i&&!b.lost&&!b.goal&&Math.abs(b.d-d)<.2)&&
     !this.fixtures.some(f=>f.i===i&&!f.cleared&&Math.abs(f.d-d)<.21)
 }
 command(seat,cmd,val){
   if(cmd==="priority"&&this.robot>=0&&seat===1-this.robot&&!this.done&&Number.isInteger(val)&&val>=0&&val<=4){
     this.priority=val;return true
   }
   if(this.state!=="live"&&!(this.preparing&&setupActs.includes(cmd)))return false;
   if(seat===0||seat===1){
     if(seat===this.robot||this.pilots[seat].down||!pilotActs.includes(cmd))return false;
     this.pilots[seat].action(cmd);return true
   }
   if(seat!==2&&seat!==3||this.loaders&(1<<(seat-2))||cmd!=="load"||!Array.isArray(val))return false;
   const [i,d]=val;
   return this.place(i,d)
 }
 place(i,d){
   if(!this.freeSpot(i,d))return false;
   this.balls.push(ballAt(i,d));this.supply[i>>1]--;return true
 }
 tick(dt,sticks){
   if(this.done||this.state==="lobby"||this.state==="paused")return;
   if(this.preparing){
     for(let i=0;i<2;i++)if(i!==this.robot)this.pilots[i].prepare(dt,sticks[i]);
     if(this.state==="preflight")return;
     this.countdown-=dt;if(this.countdown>1e-8)return;
     this.countdown=0;this.state="live";this.tape?.capture(this);return
   }
   dt=Math.min(dt,roundSeconds-this.elapsed);
   this.crew?.update();
   this.pilots.forEach((t,i)=>{t.window=this.pathOpen;t.tick(dt,i===this.robot?this.crew.input:sticks[i]||zeroAxes)});
   this.separate();
   this.air(dt);
   this.elapsed+=dt;
   if(this.elapsed>=roundSeconds-1e-8){
     this.elapsed=roundSeconds;this.done=true;this.state="end";
     for(const t of this.pilots){t.engine=0;t.done=true}
   }
   this.tape?.capture(this)
 }
 separate(){
   let [a,b]=this.pilots,p=a.p,q=b.p,dx=p.x-q.x,dy=p.y-q.y,r=hypot(dx,dy),gap=2*soloR-r;
   if(gap<=0||Math.abs(p.z-q.z)>halfHeight*2)return;
   if(!r){dx=1;r=1}
   for(const t of [a,b])if(t.active){
     const sign=t===a?1:-1,nx=sign*dx/r,ny=sign*dy/r;
     t.itemContact=true;
     t.rebound(nx,ny,0,gap/(a.active&&b.active?2:1),pt=>distance(pt,t===a?q:p)<2*soloR);
     t.itemContact=false
   }
 }
 air(dt){
   const flying=this.pilots.filter(t=>t.active).map(t=>t.p);
   for(const f of this.fixtures){
     if(f.cleared)continue;
     const low=f.kind==="low",high=f.kind==="bag";
     const hit=flying.some(p=>distance(p,f)<(low?.86:high?.65:.54)&&p.z>f.rise-.08&&p.z<f.rise+(low?2.3:high?1.4:1.85));
     f.open=clamp(f.open+dt*(hit?(low?5:high?2.2:3.8):low?-1.5:-1.8),0,1);
     if(!low&&f.open>=1)f.cleared=true
   }
   for(const b of this.balls){
     if(b.goal||b.lost)continue;
     const t=tracks[b.i],q=t.point(b.d);let along=0,side=0,lowest=4;
     for(const p of flying){
       const x=q.x-p.x,y=q.y-p.y,r=hypot(x,y);
       if(r>1.88||p.z>3.5)continue;
       if(r<1.5)lowest=Math.min(lowest,p.z);
       const wind=clamp(1-r/1.88,0,1)*clamp((3.5-p.z)/2.5,0,1)/Math.max(r,.42);
       along+=(x*q.dx+y*q.dy)*wind;side+=(y*q.dx-x*q.dy)*wind;
     }
     b.side=clamp(b.side+dt*(Math.abs(side)*clamp(2.5-lowest,0,2)-.28),0,1);
     if(b.side>.29){b.lost=true;continue}
     b.v=clamp(b.v+dt*(along*11-.62*b.v),-4.8,4.8);
     b.v-=Math.sign(b.v)*Math.min(Math.abs(b.v),.14*dt);
     let next=b.d+dt*b.v;
     for(const f of this.fixtures)if(f.i===b.i&&!f.cleared&&(f.kind!=="low"||f.open<.7)){
       const s=Math.sign(f.d-b.d)||1;
       if(Math.abs(f.d-next)<.15&&s*b.v>0){next=f.d-.15*s;b.v=0}
     }
     for(const other of this.balls)if(other!==b&&b.i===other.i&&!other.goal&&!other.lost){
       let s=Math.sign(other.d-b.d)||1;
       if((other.d-next)*s<.185&&s*b.v>0){
         next=other.d-.185*s;
         if((b.v-other.v)*s>0){let dv=(b.v-other.v)*.68;other.v+=dv;b.v-=dv}
       }
     }
     b.d=next;
     if(b.d>=t.length-.41){b.goal=true;b.v=0}
     if(b.d<0){b.lost=true;b.v=0}
   }
 }
}
