// Offline regression tests for the simulator only. No hardware or browser libraries.
const fs=require("node:fs"),assert=require("node:assert/strict");
const {Flight,fields,SkillsFlight,SchoolFlight,course,at,syllabus,lessons,flightNumber,Camera,skillOpacity:visibility,poles}=eval(["flight","school","skills","camera","hall","drone","skills-view"].map(f=>fs.readFileSync(__dirname+"/"+f+".js","utf8")).join("\n")+"\n;({Flight,fields,SkillsFlight,SchoolFlight,course,at,syllabus,lessons,flightNumber,Camera,skillOpacity,poles})");
const tick=(s,t,input)=>{for(let i=0;i<Math.round(t*100);i++)s.tick(.01,input)};
const up=s=>{s.action("take");tick(s,2);assert.equal(s.stage,"flying")};
const land=s=>{s.action("land");tick(s,5);assert.equal(s.stage,"ready")};
const cap=v=>Math.max(-1,Math.min(1,v));
// Fly with virtual axes. The simulation calculates speeds, acceleration and contact.
function aim(s,o){
 let p=s.p;
 for(let j=0;j<600&&!s.done;j++){
   let x=o.x-p.x,y=o.y-p.y,z=o.z-p.z;
   if(Math.hypot(x,y,z)<.055&&Math.hypot(p.vx,p.vy,p.vz)<.32)break;
   const a=s.steeringHeading,east=1.65*x-.12*p.vx,north=1.65*y-.12*p.vy;
   s.tick(.01,[0,cap(2.4*z-.16*p.vz),cap(east*Math.cos(a)-north*Math.sin(a)),cap(east*Math.sin(a)+north*Math.cos(a))]);
 }
 let err=Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z);
 assert(err<.15,JSON.stringify({o,p,hits:s.hits,goal:s.hint,time:s.time}));
}
function lap(s){
 const prior=s.laps*40,lapNumber=s.lap;
 assert.equal(s.phaseNumber,1);assert(!s.returning&&!s.completed.some(Boolean));
 const phase=n=>{
   assert.equal(s.phaseNotice.title,"Phase "+n+" complete");
   assert.equal(s.phaseNotice.award,[0,5,10,15,10][n]);
   assert.equal(s.lap,n===4?lapNumber+1:lapNumber);
   assert.deepEqual(s.completed,[1,2,3,4].map(p=>n<4&&p<=n));
 };
 const fly=(...a)=>aim(s,at(...a));
 function spiral(){
   fly(3,12.75,2);fly(3,15,2);fly(3,15,34/12);fly(1,15,34/12);fly(1,15,44/12);fly(1,12.55,44/12)
 }
 fly(1.75,3.5,2.3);fly(2,4.5,4.75);fly(2,6.65,4.75);fly(1.75,7.12,.8);fly(1.75,10,.8);
 assert.equal(s.count,3);assert.equal(s.score,prior+10);phase(1);spiral();assert.equal(s.count,6);assert.equal(s.score,prior+20);phase(2);
 fly(2,12.6,2.8);fly(7,13.2,2.84);assert.equal(s.task,"yellow");
 fly(7,15.55,2.84);assert.equal(s.task,"over");fly(7,15.55,4.7);fly(7,13.36,4.7);assert.equal(s.task,"yellow");
 fly(7,13.36,2.84);fly(7,15.6,2.84);assert.equal(s.task,"tube");
 fly(7,15.6,4.8);fly(10,14.5,4.8);fly(10,14.5,1.8);
 fly(10,13,1.8);fly(3,12.85,2);assert.equal(s.count,12);assert.equal(s.score,prior+35);phase(3);
 spiral();phase(4);assert.equal(s.count,0);assert.equal(s.phaseNumber,1);assert.equal(s.task,"repeat");
 assert(s.returning);assert.equal(s.phaseStep,0);
 assert.equal(s.phaseNotice.next,"Lap "+(lapNumber+1)+" · Return over red");
 assert.equal(s.score,prior+45);assert.equal(s.hits,0);
}
// Check the eye point, visibility and independence from yaw across display sizes.
for(let [w,h] of [[1366,700],[700,660],[360,690],[800,370]]){
 const camera=Object.assign(Object.create(Camera.prototype),{w,h}),run=new SkillsFlight();
 for(let station of [3,7,13]){
   run.setStation(station);
   for(let point of [...Object.values(course),at(7,15.55,4.7),at(2,6,4.75)]){
     Object.assign(run.p,point,{yaw:Math.PI/2});camera.set(run,4);
     assert.deepEqual({x:camera.ex,y:camera.ey,z:camera.ez},at(-1.75,station,5));
     const [x,y]=camera.point(point.x,point.y,point.z);
     assert(x>.15*w&&x<.85*w&&y>.15*h&&y<.85*h,"Pilot lost view of the drone");
     run.p.yaw=0;camera.set(run,4);assert.deepEqual(camera.point(point.x,point.y,point.z),[x,y]);
   }
 }
 run.p.yaw=Math.PI/2;camera.set(run,5);assert.equal(camera.sn,0);assert.equal(camera.ex,run.p.x);
 camera.set(run,0);assert.equal(camera.sn,1);assert(camera.ex<run.p.x);
}
console.log("PASS fixed pilot stations, desktop and phone framing, independent north and chase cameras");
// In Pilot view a hoop can be edge-on, with the eye and drone in the same plane.
// Check the full passage and the physical line of sight from the sideline.
{
 const run=new SkillsFlight("practice");
 const cam=Object.assign(Object.create(Camera.prototype),{w:1366,h:768});
 const frame=(point,count,view=4,station=0)=>{
   Object.assign(run.p,{x:point.x,y:point.y,z:point.z});
   run.count=count;run.setStation(station);cam.set(run,view);
   const before=JSON.stringify(run),alpha=visibility(run,cam);
   assert.equal(JSON.stringify(run),before);
   return alpha;
 };
 for(const [key,i] of Object.entries({green:1,cube:2,m1:3,m2:4,m3:5,yellow:7,small:10})){
   const g=course[key],normal=g.a||0;
   const pass=d=>frame({x:g.x+Math.sin(normal)*d,y:g.y+Math.cos(normal)*d,z:g.z},i)(g);
   const close=pass((g.b||0)+.4);
   assert(pass(0)>.05&&pass(0)<.3&&close>pass(0)&&close<1,key);
   assert.equal(pass((g.b||0)+1),1,key+" clears");
   for(const v of [0,3,4,5])assert(frame(g,i,v)(g)<.3,key+" at crossing");
   for(const v of [1,2])assert.equal(frame(g,i,v)(g),1,key+" onboard view");
 }
 // The roof stays visible for a landing, but fades if it hides the drone behind it.
 assert.equal(frame(at(1.75,8.71,1.73),2)(course.cube),1);
 assert(frame(at(3.18,8.71,.6),2)(course.cube)<.3);
 assert(frame(at(4,6,4.75),1)(course.green)<.3);
 assert.equal(frame(at(4,6.75,4.75),1)(course.green),1);
 assert(frame(at(6,11,2.5),6)(course.blue)<.3);
 const t=course.tube;
 assert.equal(frame(at(10,14.5,4.8),10)(t),1);
 assert(frame(t,10)(t)<.3);
 assert(frame(t,10)(course.yellow)<.3);
 assert.equal(frame(at(10,14.5,1.8),11)(t),1);
 assert.equal(frame(at(7,15.6,2.84),10)(course.yellow),1);
 for(const i of [5,6,7,8,9,10,11,12,14,0]){
   const alpha=frame(at(3,12.45,2),i);
   for(const o of [course.m1,course.m2,course.m3,poles[1]]){
     if(i>=6&&i<12)assert(alpha(o)>0&&alpha(o)<.15);
     else assert.equal(alpha(o),1);
   }
 }
 for(const station of [0,3,7,13])for(const v of [0,1,2,3,4,5]){
   const phase3=new SkillsFlight("practice",3);
   phase3.setStation(station);cam.set(phase3,v);
   assert(visibility(phase3,cam)(course.m3)<.15);
 }
 // Check the real draw queue, including roofs, hoop numbers and the drone.
 const labels=[],roofs=[],drones=[];
 Object.assign(cam,{
   ctx:{globalAlpha:1},sky(){},floor(){},shell(){},disc(){},ring(){},line(){},poly(){},box(){},
   point(){return null},pilotLocator(){},
   label(){labels.push(this.ctx.globalAlpha)},
   rect(x,y,w,d,z){if(z===course.cube.h)roofs.push(this.ctx.globalAlpha)},
   drone(){drones.push(this.ctx.globalAlpha)}
 });
 for(const [p,i] of [[course.cube,2],[at(7,13,2.8),7],[at(3,12.45,2),12]]){
   frame(p,i);cam.skillScene(true);assert.equal(cam.ctx.globalAlpha,1);
 }
 assert(roofs[0]<.3&&roofs[1]===1&&roofs[2]===1);
 assert.equal(labels.length,9);
 assert(labels.slice(3,6).every(v=>v<.15)&&labels.slice(6).every(v=>v===1));
 assert.deepEqual(drones,[1,1,1]);
}
console.log("PASS Fast Track camera occlusion, crossings, landing surfaces, Phase 3 spiral and Phase 4 restoration");
// Fixed observers on every classroom map and lesson, independent of yaw, roll and height.
const classrooms=fields.flatMap((_,i)=>["practice","timed","free"].map(mode=>new Flight(i,mode)));
classrooms.push(...lessons.map((_,i)=>new SchoolFlight(i,0)));
for(const run of classrooms){
 const {w:edge,d,h:roof}=run.field;
 for(const [w,h] of [[1366,680],[390,760],[760,330]])for(const pilotSpot of [0,1,2]){
   const eye=Object.assign(Object.create(Camera.prototype),{w,h,pilotSpot});
   const initial={...run.p};
   const fieldPoints=[initial,...run.field.gates,...run.cargo,...(run.field.pads||[])];
   for(const x of [-edge+.34,0,edge-.34])for(const y of [.34,d/2,d-.34])for(const z of [.16,1.524,roof-.4])fieldPoints.push({x,y,z});
   for(const p of fieldPoints){
     Object.assign(run.p,{x:p.x,y:p.y,z:p.z??.16,yaw:0,roll:0,pitch:0});eye.set(run,4);
     assert.equal(eye.ez,1.524);
     assert.equal(eye.ex,[0,-edge-1,edge+1][pilotSpot]);
     assert.equal(eye.ey,pilotSpot?d*.2:-1);
     const [x,y]=eye.point(p.x,p.y,run.p.z);
     assert(x>.15*w&&x<.85*w&&y>.15*h&&y<.85*h,"Pilot lost sight of classroom aircraft");
     const facing=[eye.sn,eye.cs,eye.st,eye.ct,eye.lens];
     Object.assign(run.p,{yaw:2.8,roll:.2,pitch:-.3});eye.set(run,4);
     assert.deepEqual([eye.sn,eye.cs,eye.st,eye.ct,eye.lens],facing);
   }
   Object.assign(run.p,initial);
   for(const mode of [0,1,2,3]){eye.set(run,mode);assert.equal(eye.sn,Math.sin(run.p.yaw))}
 }
}
const observer=Object.assign(Object.create(Camera.prototype),{ex:0,ey:-1,ez:1.524});
assert(observer.blocksPilot([0,8,1,1,2],{x:0,y:15,z:1}));
assert(!observer.blocksPilot([0,8,1,1,2],{x:0,y:6,z:1}));
assert(!observer.blocksPilot([0,8,1,1,2],{x:0,y:15,z:6}));
assert(!observer.blocksPilot([3,8,1,1,2],{x:0,y:15,z:1}));
console.log("PASS three fixed positions, all education fields and modes, "+lessons.length+" lessons, three screen sizes, turn independence and obstructions");
// The physical guard envelope is independent of the camera. Measure vertices, not a UI label.
for(const view of [0,3,4,5])for(const yaw of [0,Math.PI/2]){
 const q=new SkillsFlight(),pts=[];
 q.p.yaw=yaw;
 const fake=Object.assign(Object.create(Camera.prototype),{view,sim:q,poly:ps=>pts.push(...ps),line:(a,b)=>pts.push(a,b),halo:()=>{},ctx:{save(){},restore(){}}});
 fake.drone();
 const span=k=>{let a=pts.map(v=>v[k]);return (Math.max(...a)-Math.min(...a))*304.8};
 for(const [i,mm] of (yaw?[138.5,138.8,34.8]:[138.8,138.5,34.8]).entries())assert(Math.abs(span(i)-mm)<.07,[view,yaw,i,span(i),mm]);
 assert(Math.abs(Math.min(...pts.map(v=>v[2])))<1e-6);
}
console.log("PASS rendered CoDrone EDU measured at 138.8 x 138.5 x 34.8 mm, skids on ground");
const walker=new SkillsFlight("practice");
assert.equal(walker.station,.5);
for(const [y,stop] of [[21,16],[-3,0],[8,8],[14,14],[2.5,2.5]]){
 walker.p.y=at(0,y).y;
 for(let j=0;j<640;j++){
   const before=walker.station;walker.tick(.01);
   assert(walker.station>=0&&walker.station<=16);
   assert(Math.abs(walker.station-before)<=.05001);
 }
 assert.equal(walker.station,stop);
}
walker.setStation(3);walker.p.y=at(0,15).y;tick(walker,2);assert.equal(walker.station,3);
walker.setStation(0);assert.equal(walker.station,15);
console.log("PASS station movement, both end stops, fixed override, resuming walk");
for(const headless of [false,true]){
 const q=new SkillsFlight("practice");q.headless=headless;up(q);
 tick(q,.82,[-1,0,0,0]);tick(q,.8);
 assert(Math.abs(q.p.yaw)<.025);
 tick(q,.6,[0,0,0,1]);tick(q,.44);
 if(headless)assert(q.p.x>course.start.x+1.6&&Math.abs(q.p.y-course.start.y)<.01);
 else assert(q.p.y>course.start.y+1.6&&Math.abs(q.p.x-course.start.x)<.03);
 q.headless=true;assert.equal(q.steeringHeading,Math.PI/2);land(q);up(q);
 assert(Math.abs(q.steeringHeading)<.025);
}
console.log("PASS heading captured at each takeoff, 90 degree yaw and headless toggle");
// At the edge of a 24-inch keyhole, the diagonal span of the guards matters.
for(const [yaw,offset,clear] of [[0,.75,true],[Math.PI/4,.75,false],[Math.PI/4,.70,true],[0,.79,false]]){
 const q=new SkillsFlight("practice");up(q);q.count=1;
 Object.assign(q.p,at(2+offset,5.3,4.75),{yaw});
 tick(q,.5,[0,0,-Math.sin(yaw),Math.cos(yaw)]);
 assert.equal(q.count,clear?2:1);assert.equal(q.hits,clear?0:1);
}
console.log("PASS straight and diagonal guard clearance near the 24-inch keyhole edge");
// Standard Mode 2 inputs for this east-facing start. Hold through the contact
// to verify a single rebound, then reverse without resetting the flight.
const north=[0,0,-1,0],east=[0,0,0,1],west=[0,0,0,-1],rise=[0,1,0,0],sink=[0,-1,0,0];
function airborne(x,y,z){
 const sim=new SkillsFlight("practice");up(sim);Object.assign(sim.p,at(x,y,z),{vz:0});return sim;
}
for(const [name,x,y,z,input,axis,sign] of [
 ["red arch",1.75,1,5.7,north,"y",-1],["blue arch",3.5,11,2.25,east,"x",-1],
 ["underside of arch",1.75,2,3.5,rise,"z",-1],["green rim",3.05,5,4.75,north,"y",-1],
 ["inner hoop",2,6,4.75,rise,"z",-1],["mini hoop",3,13,2.81,north,"y",-1],
 ["post",2,5,2.8,north,"y",-1],["cube corner",2.4,7,.85,north,"y",-1],
 ["inside cube",1.75,8.7,.85,rise,"z",-1],["tube rim",10.88,14.5,5.15,sink,"z",1],
 ["inside tube",10,14.5,3.15,east,"x",-1],["outside tube",12,14.5,3.15,west,"x",1]
]){
 const f=airborne(x,y,z),p=f.p;
 for(let i=0;i<150&&!f.hits;i++)f.tick(.01,input);
 assert.equal(f.hits,1,name);assert(p["v"+axis]*sign>.4,name+" must rebound outward");
 const touch=p[axis];
 tick(f,2,input);
 const inches=12*sign*(p[axis]-touch);
 assert(inches>1&&inches<3,name+" rebound in inches "+inches);
 assert.equal(f.hits,1,name+" repeated hit");assert.equal(f.count,0);
 const hold=p[axis];
 tick(f,.14,input.map(v=>-v));
 assert((p[axis]-hold)*sign>.025,name+" reverse blocked");
}
console.log("PASS small one-hit rebounds, sustained pressure and immediate reversal on 12 surfaces");
{
 const f=airborne(3.05,5,4.75);f.count=1;
 tick(f,1.6,north);assert.equal(f.count,1);
 tick(f,.29,[0,0,-1,-1]);tick(f,.48,north);
 assert.equal(f.count,2);assert.equal(f.hits,1);
 const diagonal=airborne(2.66,5.17,4.75);
 for(let i=0;i<75&&!diagonal.hits;i++)diagonal.tick(.01,[0,0,-1,.55]);
 assert(diagonal.p.vx>1&&diagonal.p.vy<0);
 const turn=airborne(2.74,6,4.75);
 tick(turn,.93,[1,0,0,0]);tick(turn,.5);
 assert(turn.hits===1&&turn.p.x<course.green.x+.7);
 const top=airborne(1.75,8.71,2.85);
 tick(top,1.5,sink);tick(top,.83,[0,-1,-1,0]);
 assert(top.p.z<course.cube.h&&top.p.vz<-1);
 const again=airborne(3.05,5,4.75);
 tick(again,1.2,north);tick(again,.6,[0,0,1,0]);tick(again,1.5,north);
 assert.equal(again.hits,2);
}
console.log("PASS sliding past a rim, glancing motion, yaw clearance, leaving a cube top, separate impacts");
assert.equal(course.yellow.a,0);
assert.equal(course.yellow.y,course.tube.y);
assert(course.yellow.x<course.tube.x);
for(let phase of [1,2,3,4])assert.equal(new SkillsFlight("practice",phase).p.yaw,Math.PI/2);
let s=new SkillsFlight("timed");
assert.equal(s.p.yaw,Math.PI/2);up(s);tick(s,.82,[0,0,-1,0]);tick(s,.38);
assert.equal(s.count,1);assert.equal(s.banner,"Red arch cleared");assert(Math.abs(s.p.x-course.start.x)<.01);assert.equal(s.hits,0);
s=new SkillsFlight();up(s);tick(s,.48,[0,0,0,1]);assert(s.p.x>course.start.x+.3&&Math.abs(s.p.y-course.start.y)<.01);
s=new SkillsFlight("practice",3);up(s);
aim(s,at(6,13,2.84));aim(s,at(9.55,13,2.84));assert.equal(s.count,7);
Object.assign(s.p,at(7,15.6,2.84));aim(s,at(7,13.35,2.84));assert.equal(s.count,7);
console.log("PASS east start, northward roll, forward pitch, yellow alignment, wrong-way and old route rejected");
s=new SkillsFlight("timed");up(s);lap(s);aim(s,at(1.75,12,6.8));aim(s,at(1.75,1,6.8));assert.equal(s.count,0);
console.log("PASS complete solo lap and reset over red in",s.time.toFixed(2),"virtual seconds");
assert(!s.returning&&s.lap===2&&s.task==="red"&&!s.completed.some(Boolean));
assert.equal(s.phaseNotice.title,"Return complete");assert.equal(s.score,45);
tick(s,65);assert(s.done&&s.time===60&&s.score===45);
s=new SkillsFlight("practice");up(s);lap(s);let elapsed=s.time;
aim(s,at(1.75,12,6.8));aim(s,at(1.75,1,6.8));aim(s,at(1.75,1,2.25));
assert(s.time>elapsed&&s.score===45&&s.task==="red");lap(s);assert.equal(s.score,85);assert.equal(s.laps,2);
s=new SkillsFlight("practice",4);up(s);assert(!s.completed.some(Boolean));
s.clear();s.clear();s.clear();assert.deepEqual(s.completed,[false,false,false,false]);
assert.equal(s.lap,2);assert.deepEqual(s.legs,[0,0,0,10]);
Object.assign(s.p,at(1.75,2.9,2.3));aim(s,at(1.75,1.2,2.3));aim(s,at(1.75,2.8,2.3));
assert(s.returning&&s.task==="repeat"&&s.score===15);
assert.equal(s.lap,2);assert(!s.completed.some(Boolean));
console.log("PASS Lap 2 and Lap 3 clear all four checks at Phase 4, preserve points and time, and require the red overflight");
// A pilot descending toward the cube may brush the lower rim just as the
// center crosses green, or just before the last guard leaves the opening.
for(const [mode,z] of [["timed",4.295],["practice",4.35]]){
 const f=new SkillsFlight(mode);up(f);lap(f);
 const fly=(...xyz)=>aim(f,at(...xyz));
 fly(1.75,12,6.8);fly(1.75,1,6.8);fly(1.75,1,2.25);fly(1.75,3.5,2.3);
 assert.equal(f.lap,2);assert.equal(f.task,"green");assert.equal(f.score,45);
 fly(2,5,z);tick(f,.42);
 for(let i=0;i<100&&f.p.y<course.green.y+.5;i++){
   f.tick(.01,f.p.y<course.green.y?[0,-1,-1,0]:north);
 }
 assert.equal(f.hits,1);assert(f.p.y>course.green.y+.45);
 assert.equal(f.task,"cube");assert.equal(f.score,45);
 fly(1.75,7.12,.8);fly(1.75,10,.8);
 assert.equal(f.lap,2);assert.equal(f.phaseNumber,2);assert.equal(f.task,"m1");
 assert.deepEqual(f.completed,[true,false,false,false]);assert.equal(f.score,50);
 assert.equal(f.phaseNotice.award,5);assert(f.time<60&&!f.done);
 fly(1.75,7.12,.8);fly(1.75,10,.8);assert.equal(f.score,50);
}
console.log("PASS Lap 2 green rim contacts during the crossing and exit, followed by exactly one Phase 1 award");
{
 const f=airborne(2,5.9,4.75);f.count=1;
 tick(f,.16,north);
 assert.equal(f.pending,"green");assert.match(f.hint[1],/rear guards/);
 tick(f,.56,[0,0,1,0]);
 assert.equal(f.task,"green");assert.equal(f.pending,null);
 aim(f,at(2,5,6.8));aim(f,at(2,7,6.8)); // Over the hoop
 assert.equal(f.task,"green");assert.match(f.hint[1],/Return south/);
 aim(f,at(2,7,4.75));aim(f,at(2,5,4.75)); // Wrong direction
 assert.equal(f.task,"green");
 aim(f,at(2,7,4.75));assert.equal(f.task,"cube");
}
console.log("PASS green rejects partial, over and backward passes, then accepts a clean retry");
s=new SkillsFlight("practice");up(s);aim(s,at(1.75,3.25,2.25));land(s);assert.equal(s.score,20);
up(s);assert.equal(s.score,5);aim(s,at(1.15,3.25,2.25));land(s);assert.equal(s.score,10);
up(s);tick(s,61);assert(!s.done);
for(let b of [course.cube,course.small]){
 s=new SkillsFlight("practice");Object.assign(s.p,{x:b.x,y:b.y,z:b.h+.8});s.stage="flying";s.lifted=true;
 land(s);assert.equal(s.score,15);up(s);assert.equal(s.score,5)
}
s=new SkillsFlight();up(s);Object.assign(s.p,at(2,5.4,4.75));aim(s,at(2,6.6,4.75));assert.equal(s.count,0);
Object.assign(s.p,at(1.75,2.7,3));aim(s,at(1.75,1.2,3));assert.equal(s.count,0);
s.count=2;Object.assign(s.p,at(1.75,7.35,.8));aim(s,at(1.75,8.7,.8));aim(s,at(1.75,7.35,.8));assert.equal(s.count,2);
s.count=10;Object.assign(s.p,at(10,14.5,1.95));aim(s,at(10,14.5,4.85));assert.equal(s.count,10);
s=new SkillsFlight();up(s);tick(s,57.97);s.action("land");tick(s,2);assert(s.done&&s.score===5&&s.time===60);
for(let n of [2,3,4]){s=new SkillsFlight("practice",n);up(s);assert.equal(s.count,[0,0,3,6,12][n]);assert.equal(s.hits,0)}
console.log("PASS landing scores, takeoff reset, timeout, skipped and reversed tasks, wrong cube exit, tunnel and split starts");
assert.deepEqual(syllabus.slice().sort((a,b)=>a-b),lessons.map((l,i)=>i+1));
for(let [i,l] of lessons.entries()){
 s=new SchoolFlight(i,0);assert.equal(s.guide.name,l.name);assert(flightNumber(i)>0);s.tick(.01);
 if(i===8){s.checkedMap=true;s.tick(.01);up(s);s.cameraMode=1;s.tick(.01);s.cameraMode=2;s.tick(.01);land(s);assert(s.success)}
 if(i===9){for(let k of ["lock","power","speed","speed"]){s.action(k);s.tick(.01)}up(s);land(s);assert(s.success)}
 if(l.limit){up(s);tick(s,l.limit);assert(s.done&&!s.success)}
 if(l.qty)assert.equal(s.cargo.length,l.qty);
}
console.log("PASS "+lessons.length+" lesson IDs, preflight missions, challenge limits and load counts");
// Check pitch, yaw, headless mode, speed modes, every multi-load mission and every route.
function flyTo(s,x,y,z=1.55,yaw=0){
 for(let i=0;i<1200&&!s.done;i++){
   let p=s.p,dx=x-p.x,dy=y-p.y,dz=z-p.z,h=s.steeringHeading;
   let e=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw));
   if(Math.hypot(dx,dy,dz)<.07&&Math.hypot(p.vx,p.vy,p.vz)<.14&&Math.abs(e)<.05)break;
   let r=dx*.85-p.vx*.18,f=dy*.85-p.vy*.18,m=Math.max(1,Math.hypot(r,f));
   s.tick(.01,[cap(e*2),cap(dz*1.35-.15*p.vz),(r*Math.cos(h)-f*Math.sin(h))/m,(r*Math.sin(h)+f*Math.cos(h))/m]);
 }
 tick(s,.42);
 assert(Math.hypot(x-s.p.x,y-s.p.y,z-s.p.z)<.19,JSON.stringify([s.guide.name,s.p,x,y,z,s.hint,s.time]))
}
for(let i=10;i<lessons.length;i++){
 s=new SchoolFlight(i,0);let g=s.guide;
 if(g.sensorLesson){
   s.action("take");assert(!s.active);
   s.scanTile(["red",s.backCard||"red"],1);
   if(s.backCard){assert.equal(s.step,0);s.scanTile(["red","blue"],2)}
   if(s.sensorLesson==="match"){
     s.light={rgb:[0,255,0],level:1};s.checkLED();s.action("take");assert(!s.active);
     s.light={rgb:[255,0,0],level:1};s.checkLED()
   }
 }
 up(s);
 if(g.sensorLesson){
   if(s.backCard){
     s.action("hook");flyTo(s,0,8,1.1);assert(!s.load);
     flyTo(s,-3.5,8,1.1);assert.equal(s.load.color,"red");
     flyTo(s,0,12,1.1);s.action("drop");tick(s,1.4);assert.equal(s.count,0);assert.equal(s.objective,"colorLoad");
     s.action("hook");flyTo(s,-3.5,8,1.1);assert(s.load);
     flyTo(s,3.5,12,1.1);s.action("drop");tick(s,1.4);assert.equal(s.count,1)
   }else if(s.sensorLesson==="route"){
     flyTo(s,0,8);land(s);assert(!s.done);up(s);flyTo(s,-3.5,8)
   }
 }else if(g.sequence){
   for(let [j,v] of g.sequence.entries()){flyTo(s,v.x,v.y,1.55,g.faceLeg?s.legAngle:0);assert.equal(s.step,j+2)}
   flyTo(s,0,4)
 }else if(g.rings){
   for(let [j,v] of g.rings.entries()){
     let x=Math.sin(v.a),y=Math.cos(v.a),r=g.name==="Tunnel run"?.65:1.42;
     flyTo(s,v.x-x*r,v.y-y*r,v.z);flyTo(s,v.x+x*r,v.y+y*r,v.z);assert.equal(s.count,j+1)
   }
   if(g.limit)flyTo(s,0,4);
 }else if(g.headless){
   flyTo(s,0,4,1.55,Math.PI/2);tick(s,.75);flyTo(s,0,11,1.55,Math.PI/2)
 }else if(g.qty){
   for(let o of s.cargo){
     if(s.module)s.action("hook");
     flyTo(s,o.ox,o.oy,3.3);flyTo(s,o.ox,o.oy,s.module?1.14:.85);assert(s.load);
     flyTo(s,o.ox,o.oy,3.3);flyTo(s,0,21,3.3);s.action("drop");tick(s,1.3)
   }
   flyTo(s,0,4,3.3)
 }else{
   s.action("speed");s.action("speed");flyTo(s,0,11);s.action("speed");flyTo(s,0,4);s.action("speed");flyTo(s,0,11)
 }
 land(s);assert(s.done&&s.success,s.guide.name+" stuck on "+s.objective);console.log("PASS",g.name)
}

// Manual start. Simulated sticks are yaw, throttle, roll and pitch.
const inside=[.61,-.61,-.61,-.61],climb=[0,.9,0,0];
for(const aircraft of [new SkillsFlight("timed"),...fields.map((f,i)=>new Flight(i,"practice")),new SchoolFlight(0)]){
 const d=aircraft,start={...d.p};
 tick(d,.25,[.7,-.7,0,0]);tick(d,.15,inside);tick(d,.2);
 assert(!d.armed&&!d.started);
 d.action("lock");tick(d,.4,inside);assert(!d.armed);d.action("power");tick(d,.1);
 tick(d,.28,inside);tick(d,1.2);
 assert(d.armed&&d.engine>0&&!d.active);assert.equal(d.time,0);assert.deepEqual(d.p,start);
 if(d.skills)assert.equal(d.score,0);
 d.action("arm");assert(!d.armed);d.action("arm");assert(d.armed);
 tick(d,.25,[0,.85,-.6,-.6]);tick(d,.4,climb);tick(d,.45);
 assert(d.stage==="flying"&&d.started&&!d.armed&&d.p.z>start.z+.5);
 assert.equal(d.p.x,start.x);assert.equal(d.p.y,start.y);assert.equal(d.p.yaw,start.yaw);
 if(d.skills)assert.equal(d.score,5);
 d.action("land");tick(d,4);assert(d.stage==="ready"&&!d.armed);
}
const preflight=new SchoolFlight(9);
tick(preflight,.4,inside);preflight.action("arm");tick(preflight,.4,climb);
assert(!preflight.armed&&!preflight.active&&!preflight.started);
console.log("PASS inward sticks, tap arm, lock, manual throttle lift, no score or timer while armed, preflight and landing");
const rates=new Flight(3,"free");up(rates);
for(const [level,percent] of [[3,100],[1,30],[2,70],[3,100],[1,30]]){
 rates.action("speed");tick(rates,2.25,[0,0,0,.16]);
 assert.equal(rates.speedLevel,level);assert.equal(rates.percent,percent);
 assert(Math.abs(rates.p.vy-3.7*.16*percent/70)<.012)
}
console.log("PASS three speed ratios during flight at equal stick deflection");

// Section 4 uses individual passes in any order. Travel in 0.025 ft steps
// to exercise guard clearance and scoring at each gate in both directions.
{
 const {AutonomousFlight:Auto,legalStrip,clearPlacement,autoMax,halfHeight}=Function(
    ["flight","skills"].map(f=>fs.readFileSync(__dirname+"/"+f+".js","utf8")).join("\n")+
    "\nreturn {AutonomousFlight,legalStrip,clearPlacement,autoMax,halfHeight}")();
 const a=new Auto("timed");assert.equal(a.limit,180);
 assert(legalStrip(a.p)&&clearPlacement(a.p));
 assert(!clearPlacement({...a.p,x:500}));assert(!clearPlacement({...a.p,y:NaN}));
 assert(!clearPlacement({...a.p,...at(2,6,halfHeight)}));
 assert(!legalStrip({...a.p,...at(1.75,.05)}));
 const pass=(from,to)=>{
    const start=at(...from),end=at(...to);
    const steps=Math.ceil(Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z)/.025);
    a.stage="flying";a.started=true;
    Object.assign(a.p,start);
    for(let i=1;i<=steps;i++){
       let old={...a.p};
       for(let k of ["x","y","z"])a.p[k]=start[k]+(end[k]-start[k])*i/steps;
       a.gates(old)
    }
 };
 pass([7,13.4,2.84],[7,15.55,2.84]);assert.equal(a.score,20);
 pass([7,15.55,2.84],[7,13.4,2.84]);assert.equal(a.score,20);
 pass([3.8,13,2],[5.2,13,2]);pass([5.2,13,2],[3.8,13,2]);assert.equal(a.score,30);
 pass([3.8,13,2],[5.2,13,2]);assert.equal(a.score,30);
 pass([10,14.5,4.8],[10,14.5,1.8]);assert.equal(a.score,45);
 pass([1.75,7.3,.8],[1.75,10,.8]);assert.equal(a.score,70);
 pass([2,5,4.75],[2,6.7,4.75]);assert.equal(a.score,80);
 pass([3,13,2],[3,15,2]);pass([3,15,34/12],[1,15,34/12]);pass([1,15,44/12],[1,13,44/12]);
 assert.equal(a.score,135);assert.equal(a.counts.spiral,1);
 pass([1.75,.5,2],[1.75,3,2]);assert.equal(a.score,140);
 assert.equal(a.hits,0);
 const ghost=new Auto("timed");ghost.clear("m1");ghost.clear("red");ghost.clear("m2");ghost.clear("m3");
 assert.equal(ghost.counts.spiral,0);
 ghost.clear("m1");ghost.clear("m2");ghost.landing=15;ghost.lifted=true;ghost.time=60.34;
 ghost.started=true;ghost.resets=137;
 const fresh=new Auto("timed",1,{spot:at(7,11),startDegrees:314,record:ghost.record()});
 assert.equal(fresh.score,ghost.score-15);assert.equal(fresh.landing,0);
 assert.equal(fresh.spiralStep,0);assert.equal(fresh.resets,137);assert.equal(fresh.time,60.34);
 assert.equal(fresh.p.x,at(7,11).x);assert.equal(fresh.p.z,halfHeight);assert.equal(fresh.startDegrees,314);
 fresh.clear("m3");assert.equal(fresh.counts.spiral,0);assert(!legalStrip(fresh.p));
 const perfect=new Auto("timed");perfect.lifted=true;
 for(let j=0;j<4;j++)for(const task of ["red","blue","green","yellow","cube","m1","m2","m3","tube"])perfect.clear(task);
 assert.equal(perfect.count,20);assert.equal(perfect.score,275);
 perfect.landing=15;assert.equal(perfect.score,290);assert.equal(autoMax,290);
 for(const [s,limit] of [[new SkillsFlight("timed"),60],[new Auto("timed"),180]]){
   assert.equal(s.limit,limit);s.started=true;s.time=limit-.02;
   tick(s,.01);assert(!s.done);tick(s,.01);assert(s.done);assert.equal(s.time,limit);
   tick(s,.2);assert.equal(s.time,limit)
 }
 console.log("PASS 60 / 180 second clocks, every autonomous obstacle, shared caps, interrupted spirals, placement, 290 maximum")
}
