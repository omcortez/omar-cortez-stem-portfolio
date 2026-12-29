// Classroom solo course. RECF Fast Track v1.2, setup 1.1–1.7 and manual 3.
// Coordinates below are in feet from the SW corner of the L. Room margins are for practice.
const IN=1/12, SX=-5.75,SY=6, at=(x,y,z=0)=>({x:SX+x,y:SY+y,z});
const soloArch=(x,y,a,color)=>({...at(x,y,2.6),a,color,arch:true,r:2.5});
const soloRing=(x,y,z,a,color,mini=0)=>({...at(x,y,z*IN),a,color,mini,r:(mini?9:12)*IN,outer:(mini?11:15)*IN});
const soloBox=(x,y,size,h,color)=>({...at(x,y,h/24),b:size/24,h:h*IN,color});
// Dimension arrows to box edges. Approximate 1 ft offsets for the mini ring centers.
// The mini opening is modeled at 18 in. Bracket heights approximate center heights.
// The pilot walks parallel to the 16 ft mat inside the west station.
const walkPosition=p=>clamp(p.y-SY,0,16);
const stationEye=lane=>at(-1.75,lane,5);
const course={
 start:at(1.75,.5),pad:at(1.75,3.25),red:soloArch(1.75,2,0,"#f14a5d"),
 green:soloRing(2,6,57,0,"#35d996"),
 cube:soloBox(1.75,8+8.5*IN,17,20,"#ed4954"),
 m1:soloRing(3,14,24,0,"#ffc36b",1),
 m2:soloRing(2,15,34,-PI/2,"#ffab4e",2),
 m3:soloRing(1,14,44,PI,"#fa9134",3),
 blue:soloArch(4.5,14.25,PI/2,"#3586f8"),
 yellow:soloRing(7,14.5,34,0,"#ffda38"),
 tube:{...at(10,14.5,38.5*IN),r:11.75*IN,low:29*IN,high:48*IN},
 small:soloBox(10,14.5,12,13,"#398fff")
};
const soloGates=[course.red,course.green,course.m1,course.m2,course.m3,course.blue,course.yellow],
 soloCubes=[course.cube,course.small],
 poles=[at(2,6,3.5),at(2,14,44*IN),at(8.5,14.5,course.tube.z)];
const skillField={name:"Fast Track",indoor:true,type:"solo",event:"Solo piloting",w:13,d:28,h:11,gates:soloGates,blocks:[]};
const spiralTasks=[
 ["m1","Mini 1 · north","Fly north through the low hoop at 2 ft."],
 ["m2","Mini 2 · west","Fly west behind the pole at 2.8 ft."],
 ["m3","Mini 3 · south","Return south through the high hoop at 3.7 ft."]
];
const routeSteps=[
 ["red","Red arch","Fly north under red, then climb for green."],
 ["green","Green keyhole","Aim north at 4.75 ft. Brake after the ring."],
 ["cube","Large cube","Descend before the cube. Cross two different sides at 0.8 ft."],
 ...spiralTasks,
 ["blue","Blue arch · out","Pass east under blue. Stay south of yellow."],
 ["yellow","Yellow · through","Fly north through yellow at 2.8 ft. Brake beyond the hoop."],
 ["over","Yellow · over","Climb above 4.3 ft. Cross south over the top center."],
 ["yellow","Yellow · repeat","Descend on the south side. Fly north through yellow again."],
 ["tube","Vertical tunnel","Climb above 4.3 ft. Move east over the tunnel, then descend to 1.8 ft."],
 ["back","Blue arch · back","Move south of the small cube. Fly west along the near edge under blue."],
 ...spiralTasks,
 ["repeat","Return over red","Fly south over red at 6.8 ft, then north under it. Or land for points."]
];
const phaseEnd={3:5,6:10,12:15,15:10},phaseNames=["Opening run","Spiral","Yellow loop","Spiral again"];
const phaseBounds=[0,3,6,12,15];
const ftPhase=i=>i<3?1:i<6?2:i<12?3:4;
const soloPos=(g,p)=>{let x=p.x-g.x,y=p.y-g.y;return [x*sin(g.a)+y*cos(g.a),x*cos(g.a)-y*sin(g.a)]};
// CoDrone EDU technical specifications v1.1. All Fast Track geometry uses feet.
const eduSize={width:138.8/304.8,length:138.5/304.8,height:34.8/304.8};
const soloR=eduSize.width/2,halfHeight=eduSize.height/2;
// Rounded outline of the four guards. Their centers match the rendered model.
// A diagonal heading needs more room than a straight pass.
const guardR=soloR*.475,guardX=soloR-guardR,guardY=eduSize.length/2-guardR;
const eduExtent=a=>guardR+guardX*Math.abs(cos(a))+guardY*Math.abs(sin(a));
const eduReach=hypot(guardX,guardY)+guardR;
// Farthest guard tip from a target center in the horizontal plane.
function guardDistance(p,o){
 const x=p.x-o.x,y=p.y-o.y,c=cos(p.yaw),s=sin(p.yaw);
 return hypot(Math.abs(x*c-y*s)+guardX,Math.abs(x*s+y*c)+guardY)+guardR;
}
// Signed clearance in feet. Negative means a guard overlaps a solid surface.
// Keep the openings hollow so steering along an edge releases the blocked input.
const soloObstacles=[...poles,...soloGates,course.tube,...soloCubes];
function clearance(o,p){
 const x=p.x-o.x,y=p.y-o.y,z=p.z;
 if(o.a!==undefined){
   const [d,u]=soloPos(o,p),side=Math.abs(u),depth=eduExtent(p.yaw-o.a+PI/2);
   const face=Math.abs(d)-depth-.012;
   if(face>.002)return face;
   const edge=clamp(face+guardR,0,guardR);
   const span=eduExtent(p.yaw-o.a)-guardR+Math.sqrt(Math.max(0,guardR**2-edge**2));
   if(o.arch){
     const arc=v=>Math.sqrt(Math.max(0,1-v*v))*2.5;
     const outside=Math.max(side-span-4.25,z-halfHeight-(74*IN-2.5+arc(Math.max(0,side-span)/4.25)));
     const inside=Math.min(2.5-side-span,63*IN-2.5+arc((side+span)/2.5)-z-halfHeight);
     return Math.max(face,outside,inside);
   }
   const dz=Math.abs(z-o.z);
   return Math.max(face,hypot(Math.max(0,side-span),Math.max(0,dz-halfHeight))-o.outer,
     o.r-hypot(side+span,dz+halfHeight));
 }
 if(o===course.tube){
   return Math.max(o.low-halfHeight-z,z-halfHeight-o.high,hypot(x,y)-o.r-eduReach-.012,
     o.r-.012-guardDistance(p,o));
 }
 if(o.b!==undefined){
   const dx=Math.abs(x),dy=Math.abs(y),rx=eduExtent(p.yaw),ry=eduExtent(p.yaw+PI/2);
   const posts=Math.max(o.b-rx-.07-dx,o.b-ry-.07-dy);
   const opening=Math.min(posts,o.h-.105-halfHeight-z,z-halfHeight-.102);
   return Math.max(dx-o.b-rx,dy-o.b-ry,z-o.h-halfHeight+.0001,opening);
 }
 return Math.max(z-o.z-halfHeight,hypot(x,y)-.035-eduExtent(p.yaw-heading(x,y)+PI/2));
}
// Use the velocity into the surface, in ft/s. A fast sideways graze still bounces.
const hardImpact=(speed,nz)=>speed>=(Math.abs(nz)>.8?2.15:3.15),flipChance=.2;
class SkillsFlight extends Flight{
 constructor(mode="timed",phase=1,setup={}){
   super(0,mode);this.skills=true;this.index=4;this.field=skillField;this.home=course.start;
   if(mode==="timed")this.limit=60;
   this.from=mode==="timed"?1:phase;this.count=phaseBounds[this.from-1];
   this.returning=false;this.completed=[false,false,false,false];this.phaseNotice=null;
   this.legs=[0,0,0,0];this.laps=0;this.landing=0;this.lifted=false;
   this.hoverZ=2.25;
   this.slot=this.from===1&&[0,1,2].includes(setup.slot)?setup.slot:1;
   this.startDegrees=Number.isFinite(setup.startDegrees)?((Math.round(setup.startDegrees)%360)+360)%360:90;
   // Centers of three 14 in wide lanes, 6 in inside the 42 x 12 in start strip.
   let start=[null,at((this.slot+.5)*3.5/3,.5),at(3,12.45),at(3.1,12.92),at(3,12.45)][this.from];
   this.restHeight=halfHeight;this.wallRadius=eduReach;
   this.home=start;
   Object.assign(this.p,start,{z:this.restHeight,yaw:this.startDegrees*PI/180});
   this.launchHeading=this.p.yaw;this.setStation(0);
 }
 get down(){return this.stage==="falling"||this.stage==="flipped"}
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
 advanceFall(dt,south=0,north=this.field.d){
   this.clock+=dt;this.cool-=dt;this.impact=Math.max(0,this.impact-dt);
   if(this.stage==="flipped")return;
   const p=this.p;
   this.fallTime+=dt;
   const t=Math.min(1,this.fallTime/this.duration);
   p.roll=lerp(this.bank,this.invert?PI:0,t)+.5*sin(PI*t);
   p.pitch=this.tilt*(1-t)+.24*sin(PI*t);
   p.vz-=32.174*dt;
   p.x=clamp(p.x+dt*p.vx,-this.field.w+eduReach,this.field.w-eduReach);
   p.y=clamp(p.y+dt*p.vy,south+eduReach,north-eduReach);
   this.dropTo=Math.min(this.dropTo,this.surface(p)+halfHeight);
   p.z=Math.max(this.dropTo,p.z+p.vz*dt);
   const landed=t===1&&p.z<=this.dropTo;
   if(landed){
     p.vx=p.vy=p.vz=p.pitch=0;p.roll=this.invert?PI:0;
     this.stage=this.invert?"flipped":"ready";this.recoveredAt=this.clock;
     this.inwardTime=0;this.ignoreCorners=false;
   }
   return landed
 }
 setStation(mode){
   this.stationMode=mode; // 0 follows the drone, other presets are fixed distances along the mat.
   this.station=mode||walkPosition(this.p);
 }
 get total(){return 15}
 get lap(){return this.laps+1}
 get phaseNumber(){return ftPhase(this.count)}
 get phaseStep(){return this.count-phaseBounds[this.phaseNumber-1]}
 get phaseLength(){return phaseBounds[this.phaseNumber]-phaseBounds[this.phaseNumber-1]}
 get infoStep(){return routeSteps[this.returning?this.total:this.count]}
 get score(){return (this.lifted?5:0)+this.legs.reduce((a,b)=>a+b,0)+this.landing}
 get task(){return this.infoStep[0]}
 get target(){
   const goal=this.task;
   return goal==="over"?{...course.yellow,z:4.7}:goal==="back"?course.blue:goal==="repeat"?{...course.red,z:6.8}:course[goal];
 }
 get hint(){
   let [,name,details]=this.infoStep;
   if(this.stage==="ready"&&this.lifted)return [this.landing?"Landing +"+this.landing+" pts":"On the ground","Finish to keep your score or take off to continue."];
   if(this.task==="red"&&this.p.y<course.red.y){
     const d=Math.round(this.steeringHeading*4/PI);
     const toward=["Pitch forward (↑)","Fly forward and left (↑ ←)","Roll left (←)","Fly back and left (↓ ←)","Pitch back (↓)","Fly back and right (↓ →)","Roll right (→)","Fly forward and right (↑ →)"][(d+8)%8];
     return [name,toward+" to go north under red."];
   }
   if(this.task==="green"){
     if(this.pending==="green")return [name,"Keep flying north until the rear guards clear the ring."];
     if(this.p.y>course.green.y+eduReach)return [name,"Green missed. Return south, then fly north through it at 4.75 ft."];
   }
   return [name,details]
 }
 action(a){
   if(this.done)return;
   if((a==="take"||a==="quickLift"&&this.armed)&&this.stage==="ready"){
     this.landing=0;this.hoverZ=Math.max(this.p.z+.6,2.25);
     for(let b of soloCubes)if(this.p.z<b.h&&distance(this.p,b)<b.b)this.hoverZ=b.h*.48;
     if(distance(this.p,course.small)<.8)this.hoverZ=1.94;
   }
   if(["motor","magnet","hook","drop"].includes(a))return this.say("Payload practice is in Freight Yard.");
   super.action(a);
 }
 hit(){
   if(this.cool<=0){this.hits++;this.impact=.24;this.say("Contact · realign",.62)}
   this.cool=.58;
 }
 get landedName(){return ({0:"Floor or airborne",5:"Pad",10:"Cube",15:"Bullseye"})[this.landing]}
 surface(old,point=this.p){
   for(let b of soloCubes)if(old.z>=b.h+halfHeight-.001&&Math.max(Math.abs(point.x-b.x),Math.abs(point.y-b.y))<=b.b+.085)return b.h;
   return 0;
 }
 clear(){
   this.pending=null;this.inBox=false;this.tubeEntry=false;
   if(this.returning){
     this.returning=false;
     this.phaseNotice={title:"Return complete",next:"Lap "+this.lap+" · Fly north under red",until:this.clock+2.2};
     this.banner="";return;
   }
   const n=this.phaseNumber,award=phaseEnd[++this.count];
   if(!award){
     // The return prompt is obsolete once the pilot has flown back under red.
     if(this.count===1)this.phaseNotice=null;
     this.say(routeSteps[this.count-1][1]+" cleared",.85);return
   }
   this.legs[n-1]+=award;
   if(n===4){
     // Start the new checklist with the lap counter. The return over red
     // still gates the first pass under it. Points stay in the cumulative legs.
     this.laps++;this.count=0;this.completed.fill(false);this.returning=true;
   }else this.completed[n-1]=true;
   this.banner="";
   this.phaseNotice={title:"Phase "+n+" complete",award,until:this.clock+2.7,
     next:n===4?"Lap "+this.lap+" · Return over red":"Phase "+(n+1)+" · "+phaseNames[n]};
 }
 // First enter through a plane, then require the trailing edge to clear it.
 crossing(id,g,old,allowed,direction=1){
   let d=soloPos(g,this.p)[0]*direction,prev=soloPos(g,old)[0]*direction;
   if(!allowed||d<0){if(this.pending===id)this.pending=null;return}
   if(prev<0&&d>=0)this.pending=id;
   if(this.pending===id&&d>=eduExtent(this.p.yaw-g.a+PI/2))this.clear(id);
 }
 // Use the local outward normal, including on the inside of a hoop or tube.
 deflect(o,old){
   const p=this.p,blocked=q=>clearance(o,q)<0;
   const slope=k=>clearance(o,{...p,[k]:p[k]+.0001})-clearance(o,{...p,[k]:p[k]-.0001});
   let nx=slope("x"),ny=slope("y"),nz=slope("z");
   // At a thin gate, an approach from the front strikes the flat face first.
   // Keep the drone on the approach side instead of guiding it through the rim.
   if(o.a!==undefined){
     const d=soloPos(o,p)[0],prev=soloPos(o,old)[0],a=sin(o.a),b=cos(o.a);
     if(Math.abs(prev)>Math.abs(d)&&!blocked({...p,x:p.x+(prev-d)*a,y:p.y+(prev-d)*b})){
       nx=Math.sign(prev)*a;ny=Math.sign(prev)*b;nz=0;
     }
   }
   let mag=hypot(nx,ny,nz);
   if(mag<1e-9){
     nx=old.x-p.x;ny=old.y-p.y;nz=old.z-p.z;mag=hypot(nx,ny,nz);
     if(mag<1e-9){nx=1;mag=1}
   }
   nx/=mag;ny/=mag;nz/=mag;
   // Resolve the overlap along the normal, even when turning widens the footprint.
   const inside=d=>blocked({x:p.x+nx*d,y:p.y+ny*d,z:p.z+nz*d,yaw:p.yaw});
   let lo=0,hi=.005;
   while(hi<.08&&inside(hi))hi*=2;
   if(inside(hi)){
     // At the junction of two solids, retreat along the incoming path.
     nx=old.x-p.x;ny=old.y-p.y;nz=old.z-p.z;mag=hypot(nx,ny,nz);
     if(mag>1e-9){nx/=mag;ny/=mag;nz/=mag;hi=mag}
     else{nx=0;ny=0;nz=1;hi=.003}
   }
   for(let i=0;i<8;i++){
     const mid=(lo+hi)/2;
     if(inside(mid))lo=mid;else hi=mid;
   }
   this.rebound(nx,ny,nz,hi,blocked);
 }
 gates(old){
   const p=this.p;
   for(const obstacle of soloObstacles)if(clearance(obstacle,p)<0){
     this.deflect(obstacle,old);break;
   }
   // A rim graze can occur on the crossing frame or during the exit.
   // Judge the resolved position every tick. crossing() cancels a reversal
   // or an invalid line and still requires the trailing guard to clear.
   if(this.active)this.checkRoute(old);
 }
 checkRoute(old){this.checkTask(this.task,this.target,old)}
 checkTask(task,goal,old){
   const p=this.p,t=course.tube;
   if(task==="cube"){
     const rx=eduExtent(p.yaw),ry=eduExtent(p.yaw+PI/2);
     let b=course.cube;
     const side=o=>{let dx=o.x-b.x,dy=o.y-b.y;return Math.abs(dx)>Math.abs(dy)?Math.sign(dx):2*Math.sign(dy)};
     const far=(o,sign)=>Math.max(Math.abs(o.x-b.x)+sign*rx,Math.abs(o.y-b.y)+sign*ry);
     if(p.z>=b.h-halfHeight)this.inBox=false;
     else if(far(p,1)<b.b&&!this.inBox)this.inBox=side(old);
     else if(far(p,-1)>b.b&&this.inBox){if(side(p)!==this.inBox)this.clear("cube");this.inBox=false}
   }else if(task==="tube"){
     if(guardDistance(p,t)>t.r)this.tubeEntry=false;
     else if(old.z>=t.high&&p.z<t.high)this.tubeEntry=true;
     else if(this.tubeEntry&&p.z<=t.low-halfHeight)this.clear("tube");
   }else{
     let g=task==="over"?course.yellow:task==="repeat"?course.red:goal;
     let [d,u]=soloPos(g,p);
     const valid=task==="over"?p.z-halfHeight>=g.z+g.outer&&Math.abs(u)<=1.08:
       task==="repeat"?p.z-halfHeight>=74*IN&&Math.abs(u)<=4.25:
       g.arch?Math.abs(u)<g.r&&p.z<63*IN:hypot(u,p.z-g.z)<g.r;
     this.crossing(task,g,old,valid,["back","over","repeat"].includes(task)?-1:1);
   }
 }
 skillsTick(dt,landed){
   if(!this.stationMode){
     // Smooth at any frame rate. Stop at each end of the station, then pan.
     const delta=walkPosition(this.p)-this.station;
     this.station=clamp(this.station+clamp(delta*(1-Math.exp(-4*dt)),-5*dt,5*dt),0,16);
     if(Math.abs(delta)<.002)this.station=walkPosition(this.p);
   }
   if(!this.lifted&&this.p.z>halfHeight+.005){this.lifted=true;this.say("Takeoff   +5 pts",.82)}
   if(landed){
     const r=distance(this.p,course.pad);
     const outline=guardDistance(this.p,course.pad);
     this.landing=this.p.z>halfHeight+.1?10:outline<=5*IN?15:r<=1.25?5:0;
     this.say(this.landedName+"   +"+this.landing+" pts");
   }
 }
}

// Solo piloting and the Python radio share the same crash and recovery model.
// The Teamwork subclass has its own AI fall decisions and field boundaries.
class SkillsRound extends SkillsFlight{
 constructor(mode,phase,setup={}){
   super(mode,phase,setup);
   this.random=setup.random||Math.random;this.crashes=setup.record?.crashes||0;
   this.recoveredAt=-Infinity
 }
 action(a){if(!this.down)super.action(a)}
 deflect(o,old){
   this.itemContact=true;
   super.deflect(o,old);
   this.itemContact=false
 }
 rebound(nx,ny,nz,depth,blocked){
   const p=this.p,speed=-(p.vx*nx+p.vy*ny+p.vz*nz);
   const deck=nz===1&&soloCubes.some(b=>Math.abs(p.z-halfHeight-b.h)<.08&&
     Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<=b.b+.09);
   super.rebound(nx,ny,nz,depth,blocked);
   if(this.active&&(this.itemContact||deck)&&hardImpact(speed,nz)){
     this.inBox=false;this.tubeEntry=false;this.spiralStep=0;this.phaseNotice=null;
     this.fall(this.random()<flipChance);
     this.say("Hard hit · Falling",1)
   }
 }
 tick(dt,axes=zeroAxes){
   if(this.done)return;
   if(!this.down)return super.tick(dt,axes);
   if(this.started)this.time+=dt;
   if(this.limit&&this.time>=this.limit-1e-8){this.time=this.limit;this.finish(false);return}
   const landed=this.advanceFall(dt);
   // A fall never scores a landing or a checkpoint.
   if(landed){
     this.say(this.down?(this.autonomous?"Flipped · Reset drone":"Flipped · Finish run"):
       this.autonomous?"Upright · Ready for takeoff":"Upright · Take off to continue",4)
   }
   if(landed!==undefined)this.skillsTick(dt,false)
 }
}

// RECF Fast Track v1.2, section 4.2. The two blue directions share a cap.
// These values drive the in-flight score, scorecard and final total.
const autoTasks={
 red:["Red arch",5,"North"],blue:["Blue arch",5,"East or west"],
 green:["Green keyhole",10,"North"],yellow:["Yellow keyhole",20,"North, single pass"],
 cube:["Large cube",25,"Exit a different side"],
 m1:["Mini 1",15,"North"],m2:["Mini 2",15,"West"],m3:["Mini 3",15,"South"],
 spiral:["Spiral bonus",10,"1, 2, 3 uninterrupted"],tube:["Tunnel",15,"Top to bottom"]
};
const autoKeys=Object.keys(autoTasks);
const autoMax=5+2*autoKeys.reduce((sum,key)=>sum+autoTasks[key][1],0)+15;
function legalStrip(p){
 const dx=eduExtent(p.yaw),dy=eduExtent(p.yaw+PI/2);
 return p.x-SX>=dx&&p.x-SX<=3.5-dx&&p.y-SY>=dy&&p.y-SY<=1-dy;
}
function clearPlacement(p){
 const f=skillField;
 return Number.isFinite(p.x+p.y+p.yaw)&&Math.abs(p.x)<=f.w-eduReach&&p.y>=eduReach&&p.y<=f.d-eduReach&&
   soloObstacles.every(o=>clearance(o,p)>=0);
}
class AutonomousFlight extends SkillsRound{
 constructor(mode="practice",phase=1,config={}){
   super(mode,phase,config);
   this.programMode=this.autonomous=true;
   if(mode==="timed")this.limit=180;
   if(config.spot){
     const atFloor={...this.p,x:config.spot.x,y:config.spot.y,z:halfHeight};
     if(!clearPlacement(atFloor))throw Error("Choose a clear spot on the field.");
     Object.assign(this.p,atFloor);this.home={x:this.p.x,y:this.p.y,z:0};
     this.customStart=true;this.setStation(0)
   }
   const record=config.record||{};
   this.counts=Object.fromEntries(autoKeys.map(k=>[k,record.counts?.[k]||0]));
   this.count=Object.values(this.counts).reduce((n,v)=>n+v,0);
   this.lifted=!!record.lifted;this.hits=record.hits||0;
   this.time=record.time||0;this.started=!!record.started;this.resets=record.resets||0;
   this.openRun=!!record.openRun;
   this.spiralStep=0;
 }
 // Carry only completed work. Position, motion, partial crossings, provisional
 // landing and the spiral sequence belong to the previous launch.
 record(){
   return {counts:{...this.counts},lifted:this.lifted,hits:this.hits,crashes:this.crashes,time:this.time,
     started:this.started,resets:this.resets,openRun:this.openRun}
 }
 get eligible(){return this.mode==="timed"&&!this.openRun}
 get total(){return 2*autoKeys.length}
 get score(){
   return (this.lifted?5:0)+autoKeys.reduce((total,key)=>total+this.counts[key]*autoTasks[key][1],0)+this.landing;
 }
 get task(){return null}
 get target(){return null}
 get hint(){
   const tip=this.done?"View final scorecard":this.spiralStep?"Spiral bonus · Next mini "+(this.spiralStep+1):
     this.landing?"Final landing pending · "+this.landing+" pts":"Any order · View scorecard";
   return [this.score+" pts",tip]
 }
 checkRoute(old){
   for(const key of autoKeys)if(key!=="spiral")this.checkTask(key,course[key],old);
   this.checkTask("back",course.blue,old)
 }
 clear(id){
   if(id==="back")id="blue";
   this.pending=null;this.tubeEntry=false;this.inBox=false;
   const bonus=id==="m3"&&this.spiralStep===2&&this.counts.spiral<2;
   this.spiralStep=id==="m1"?1:id==="m2"&&this.spiralStep===1?2:0;
   let award=0;
   if(this.counts[id]<2){
     this.counts[id]++;this.count++;
     award=autoTasks[id][1]
   }
   if(bonus){this.counts.spiral++;this.count++;award+=autoTasks.spiral[1]}
   const name=autoTasks[id][0]+(bonus?" + spiral":"");
   this.say(name+(award?"   +"+award+" pts":" · 2 of 2 already scored"),1.4)
 }
 skillsTick(dt,landed){
   super.skillsTick(dt,landed);
   if(landed)this.spiralStep=0;
 }
}
