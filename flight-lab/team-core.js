// Teamwork • feet, north = +y. The six foot margin accommodates the pilot station.
// RECF Mission 2027 setup 5.1, 5.8 and 5.10–13. Curves, downwash and switch
// response are approximations for practice, not measurements of a specific kit.
const southLine=6,northLine=26;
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
 constructor(id){
   super("practice",1,{startDegrees:0});this.field=teamField;this.id=id;
   this.home={x:id?7.5:2.5,y:6.5,z:halfHeight};Object.assign(this.p,this.home);
   this.light={rgb:id?[32,139,255]:[255,40,67],level:1,mode:"solid",speed:1,start:0};
   this.walk=this.home.x;this.path=0;this.around=false;this.pending=null;this.window=false;
 }
 get target(){return this.window?teamGates[teamRoute[this.path]]:null}
 action(a){
   if(!pilotActs.includes(a)&&a!=="quickLift")return;
   if(a==="headless"){this.headless=!this.headless;return}
   if(a==="take"||a==="quickLift")this.hoverZ=this.p.z+2.2;
   Flight.prototype.action.call(this,a)
 }
 surface(old,p=this.p){
   for(const b of teamCubes)if(old.z>=b.h+halfHeight-.001&&Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<=b.b+.09)return b.h;
   return 0
 }
 gates(old){
   const p=this.p;
   if(p.y<southLine+eduReach)this.rebound(0,1,0,southLine+eduReach-p.y,q=>q.y<southLine+eduReach);
   for(const o of teamObstacles)if(clearance(o,p)<0){this.deflect(o,old);break}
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
 for(const b of teamCubes)if(s.pilots.some(t=>!t.active&&!t.armed&&Math.abs(t.p.z-halfHeight-b.h)<.01&&Math.max(Math.abs(t.p.x-b.x),Math.abs(t.p.y-b.y))<=b.b+.09))landing+=b.points;
 return {goals,balls,bonus,zone,bags,path,landing,lost,total:balls+zone+bonus+bags+path+landing}
}
const ballAt=(i,d)=>({i,d,v:0,side:0,goal:false,lost:false});
class TeamMatch{
 constructor(timed=false){
   this.timed=timed;this.elapsed=0;this.done=false;this.pilots=[new TeamPilot(0),new TeamPilot(1)];
   this.supply=[18,18];this.fixtures=teamFixtures();
   this.balls=[ballAt(1,6),ballAt(1,tracks[1].length-6),ballAt(2,6.06),ballAt(2,8.12)];
   this.state="lobby";this.countdown=0;
 }
 get score(){return teamScore(this)}
 get endgame(){return !this.timed||this.elapsed>=60-1e-8}
 begin(){this.state=this.timed?"countdown":"live";this.countdown=this.timed?3:0}
 freeSpot(i,d){
   return Number.isInteger(i)&&i>=0&&i<4&&Number.isFinite(d)&&d>=.09&&d<=2.91&&this.supply[i>>1]>0&&
     !this.balls.some(b=>b.i===i&&!b.lost&&!b.goal&&Math.abs(b.d-d)<.2)&&
     !this.fixtures.some(f=>f.i===i&&!f.cleared&&Math.abs(f.d-d)<.21)
 }
 command(seat,cmd,val){
   if(this.state!=="live")return false;
   if(seat===0||seat===1){
     if(!pilotActs.includes(cmd))return false;
     this.pilots[seat].action(cmd);return true
   }
   if(seat!==2&&seat!==3||cmd!=="load"||!Array.isArray(val))return false;
   const [i,d]=val;
   if(!this.freeSpot(i,d))return false;
   this.balls.push(ballAt(i,d));this.supply[i>>1]--;return true
 }
 tick(dt,sticks){
   if(this.done||this.state==="lobby"||this.state==="paused")return;
   if(this.state==="countdown"){
     this.countdown-=dt;if(this.countdown>1e-8)return;
     this.countdown=0;this.state="live";return
   }
   if(this.timed)dt=Math.min(dt,90-this.elapsed);
   this.pilots.forEach((t,i)=>{t.window=this.endgame;t.tick(dt,sticks[i]||zeroAxes)});
   this.separate();
   this.air(dt);
   this.elapsed+=dt;
   if(this.timed&&this.elapsed>=90-1e-8){
     this.elapsed=90;this.done=true;this.state="end";
     for(const t of this.pilots){t.engine=0;t.done=true}
   }
 }
 separate(){
   let [a,b]=this.pilots,p=a.p,q=b.p,dx=p.x-q.x,dy=p.y-q.y,r=hypot(dx,dy),gap=2*soloR-r;
   if(gap<=0||Math.abs(p.z-q.z)>halfHeight*2)return;
   if(!r){dx=1;r=1}
   for(const t of [a,b])if(t.active){
     const sign=t===a?1:-1,nx=sign*dx/r,ny=sign*dy/r;
     t.rebound(nx,ny,0,gap/(a.active&&b.active?2:1),pt=>distance(pt,t===a?q:p)<2*soloR)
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
