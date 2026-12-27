// Local crew. Only the host runs the controller. It supplies the same four
// stick axes, takeoff and landing commands used by a student pilot.
const crewJobs=["","Launching","Loading","Rolling","Clearing","Holding","Helping","Racing","Parking","Parked","Down","Waiting","Covering"];
const liveBall=b=>!b.lost&&!b.goal;
function nearDrop(p,i){
 return p.y>=23&&p.y<=26&&Math.abs(p.x-trackXs[i])<=1.05&&p.z<3.55
}
class TeamCrew{
 constructor(game){
   this.g=game;this.input=zeroAxes;this.next=0;this.due=[0,0];this.lastLane=[-1,-1];
   this.own=-1;this.help=null;this.hold=0;this.push=false;this.ball=null;
   this.pilot=game.pilots[game.robot];this.partner=game.pilots[1-game.robot];
   if(!this.pilot)return;
   this.pilot.setSpeed(3);game.job="Launching";
   // Draw once per round, never per frame. A missed run takes the outside
   // of the first keyhole and still attempts the remaining gates and cube.
   this.fallAt=game.random()<.1?8+game.random()*46:Infinity;
   this.clean=game.random()<.5
 }
 update(){
   const g=this.g;
   if(g.elapsed+1e-8<this.next)return;
   this.next=g.elapsed+.05;
   for(let side=0;side<2;side++)if(g.loaders&(1<<side))this.feed(side);
   if(!this.pilot)return;
   const t=this.pilot;
   this.input=zeroAxes;
   if(t.active&&g.elapsed>=this.fallAt){this.fallAt=Infinity;t.fall(true)}
   if(t.down){g.job="Down";return}
   if(this.parking&&t.stage==="ready"){g.job="Parked";return}
   if(t.stage==="ready")t.action("take");
   if(t.stage!=="flying")return;
   if(g.timed&&g.endgame){this.finish();return}
   this.work()
 }
 feed(side){
   const g=this.g;
   g.loading[side]=-1;
   if(!g.supply[side])return;
   const waiting=[];
   for(const a of g.pilots){
     if(a.stage!=="flying")continue;
     for(let i=side*2;i<side*2+2;i++)if(nearDrop(a.p,i))waiting.push({i,p:a.p})
   }
   // Alternate when both tracks request the same loader. Place on the
   // goal side of the drone if possible, never stack balls in one spot.
   waiting.sort((a,b)=>(a.i===this.lastLane[side])-(b.i===this.lastLane[side]));
   for(const {i,p} of waiting){
     g.loading[side]=i;
     if(g.elapsed+1e-8<this.due[side])return;
     const ideal=clamp(26-p.y+.65,1.05,2.85);
     for(let j=0;j<29;j++){
       const d=ideal-.1*j;
       if(g.place(i,d)){
         this.lastLane[side]=i;this.due[side]=g.elapsed+2;return
       }
     }
   }
 }
 steer(x,y,z,speed=4.4){
   const p=this.pilot.p,dx=x-p.x,dy=y-p.y,d=hypot(dx,dy);
   const gain=Math.min(4.2,speed/Math.max(.001,d),Math.sqrt(13/Math.max(.001,d)));
   const vx=dx*gain-.22*p.vx,vy=dy*gain-.22*p.vy;
   const vz=clamp(3.8*(z-p.z)-.34*p.vz,-2.55,2.55);
   const r=Math.max(3.7*100/70,hypot(vx,vy));
   this.input=[0,vz/(2.25*100/70),vx/r,vy/r]
 }
 travel(x,y,z,speed=4.35){
   const p=this.pilot.p;
   // Use the open lane past red, and skirt the two keyhole posts.
   if(y>13&&x<1.55&&p.y<12.48)return this.steer(2.05,13.25,3.68);
   for(const gate of teamGates.slice(0,2)){
     const s=p.y<gate.y?-1:1;
     if(Math.max(x,p.x)>6.28&&(y-gate.y)*s<-.36&&Math.abs(p.y-gate.y)<5.4){
       if(p.x>6.25)return this.steer(5.82,gate.y+s*.85,3.68);
       if(Math.abs(p.y-gate.y)<1.85||x>6.3)return this.steer(5.85,gate.y-s*.8,3.68)
     }
   }
   // Transit high enough to avoid pushing approaching balls backwards.
   if(hypot(x-p.x,y-p.y)>1.25&&z<3.5)z=3.65;
   this.steer(x,y,z,speed)
 }
 choose(){
   const g=this.g;
   if(g.priority)return g.priority-1;
   const goals=g.score.goals,h=this.partner;
   let choice=-1,best=Infinity;
   for(let i=0;i<4;i++){
     const ready=g.balls.some(b=>liveBall(b)&&b.i===i);
     if(!ready&&!g.supply[i>>1])continue;
     const overlap=h.active&&Math.abs(h.p.x-trackXs[i])<1.6&&h.p.y>13;
     const cost=goals[i]*8+Math.abs(trackXs[i]-this.pilot.p.x)*.24+(overlap?5:0)-(ready?1.2:0);
     if(cost<best){best=cost;choice=i}
   }
   return choice
 }
 assist(){
   const g=this.g,h=this.partner,p=h.p;
   // Enter and leave at distinct distances to avoid flickering at the edge.
   const next=h.active&&p.z<3.7&&g.fixtures.find(f=>f.kind==="low"&&distance(f,p)<(this.help===f?3.45:2.65))||null;
   if(this.help!==next){
     this.help=next;this.hold=0;this.push=false;this.ball=null;this.engaged=false
   }
   if(!next)return false;
   const at=distance(p,next)<(this.push?.95:.86)&&p.z>next.rise-.08&&p.z<next.rise+2.3;
   this.hold=clamp(this.hold+(at?.05:-.08),0,.4);
   if(this.hold>=.2)this.push=true;
   if(!this.hold)this.push=false;
   g.track=next.i;
   if(!this.push){
     g.job=next.open>=.7&&distance(this.pilot.p,next)<.86?"Holding":"Covering";this.engaged=false;this.ball=null;
     this.travel(next.x+.28,next.y,2.67);return true
   }
   this.roll(next.i,next);return true
 }
 work(){
   const g=this.g;
   if(this.own===-1||this.choice!==g.priority){
     this.choice=g.priority;this.own=this.choose();this.ball=null;this.engaged=false
   }
   if(this.assist())return;
   if(this.ball&&!liveBall(this.ball)){
     this.ball=null;this.engaged=false;this.own=this.choose()
   }
   g.track=this.own;
   if(this.own<0){g.job="Waiting";return}
   const block=g.fixtures.find(f=>f.i===this.own&&!f.cleared&&f.kind!=="low");
   if(block){
     g.job="Clearing";
     this.travel(block.x,block.y,block.rise+(block.kind==="bag"?.63:1.12));return
   }
   this.roll(this.own,null)
 }
 roll(i,help){
   const g=this.g,t=tracks[i],p=this.pilot.p;
   if(!this.ball||!liveBall(this.ball)||this.ball.i!==i){
     const active=g.balls.filter(b=>liveBall(b)&&b.i===i).sort((a,b)=>b.d-a.d);
     this.ball=help?active.find(b=>b.d<help.d+.4)||active[0]:active[0];
     this.engaged=false
   }
   const b=this.ball;
   if(!b){
     g.job="Loading";this.travel(t.x,24.38,2.15);
     if(!g.supply[i>>1]&&!help){this.own=this.choose();g.job="Waiting"}
     return
   }
   g.job=help?"Helping":"Rolling";
   // Approach from behind, then follow the actual ball around the bends.
   // On a solo paddle pass, overlap its inner edge briefly while pushing.
   const f=g.fixtures.find(f=>f.i===i&&f.kind==="low"&&f.d>b.d&&f.d-b.d<.78);
   const q=t.point(Math.max(1.52,b.d-.61+clamp(.17*b.v,0,.47)));
   let x=q.x,y=clamp(q.y,i===0?12.78:11,24.48),z=1.74;
   if(f&&f!==help){
     x=f.base+.21;y=f.y+.355;z=1.65
   }
   const d=hypot(x-p.x,y-p.y);
   if(d>2.5)this.engaged=false;
   if(!this.engaged&&d<.48)this.engaged=true;
   if(this.engaged)this.steer(x,y,z,4.65);else this.travel(x,y,d<.85?z:3.72)
 }
 finish(){
   const g=this.g,t=this.pilot,p=t.p;
   // Waypoints only. TeamPilot.checkTeamPath awards each crossing and
   // teamScore checks the landing exactly as for a human flight.
   if(!this.route){
     g.track=-1;this.help=null;g.job="Racing";
     const x=this.clean?7.85:5.95;
     this.route=[];
     if(p.y<12.5)this.route.push([2,10.45,3.5],[2,13.25,4.1]);
     if(p.x>6.4&&p.y>16.55)this.route.push([5.92,p.y,4.1]);
     this.route.push([5.92,15.8,4.75],[x,16,4.75],[x,18.1,4.75],
       [7.85,20.32,5.92],[7.85,22.4,5.92],[7.1,25.57,3.1],
       [.05,25.57,2.6],[.05,23.5,2.6],[1.98,13.5,2.55],[1.98,10.5,2.55],
       [-3.3,10.5,2.55],[-3.3,13,2.55],[.05,23.8,2.6],[.05,25.58,2.6]);
   }
   if(this.route.length){
     const [x,y,z]=this.route[0],d=hypot(p.x-x,p.y-y);
     this.steer(x,y,z,5.15);
     if(d<(y>25?.155:.38)&&Math.abs(p.z-z)<.33)this.route.shift();
     return
   }
   g.job="Parking";
   if(!this.cube)this.cube=teamCubes[distance(this.partner.p,teamCubes[0])<1.35?1:0];
   const b=this.cube;
   if(Math.abs(p.x-b.x)>1.08)return this.steer(b.x,25.54,2.25,5);
   this.steer(b.x,b.y,b.h+.47,2.2);
   if(distance(p,b)<.27&&hypot(p.vx,p.vy)<.7){
     t.action("land");this.parking=true
   }
 }
}
