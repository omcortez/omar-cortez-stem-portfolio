// Run with node flight.test.cjs. Only standard Node modules are needed.
const fs=require("node:fs"),assert=require("node:assert/strict");
const {Flight,fields,lessons}=eval(fs.readFileSync(__dirname+"/flight.js","utf8")+"\n;({Flight,fields,lessons})");
const dt=.01;
function run(s,seconds,axes){for(let i=0;i<Math.round(100*seconds);i++)s.tick(dt,axes)}
function lift(s){
 s.action("take");run(s,2);
 assert.equal(s.stage,"flying");assert.ok(s.p.z>1.4&&s.p.z<1.7);
}
function land(s){
 s.action("land");run(s,5);assert.equal(s.stage,"ready","Landing failed on "+s.field.name)
}
const clamp=x=>Math.min(1,Math.max(-1,x));
// A test pilot using only the virtual sticks. Course data stays unchanged.
function fly(s,x,y,z=1.55){
 const p=s.p;
 for(let k=0;k<1200;k++){
  let dx=x-p.x,dy=y-p.y,dz=z-p.z;
  if(Math.hypot(dx,dy,dz)<.065&&Math.hypot(p.vx,p.vy,p.vz)<.14)break;
  let lift=clamp(dz*1.35-.15*p.vz);
  let roll=dx*.85-p.vx*.18,pitch=dy*.85-p.vy*.18;
  let m=Math.max(1,Math.hypot(roll,pitch));
  s.tick(dt,[0,lift,roll/m,pitch/m]);
 }
 run(s,.35);
 assert.ok(Math.hypot(x-p.x,y-p.y,z-p.z)<.18,JSON.stringify({where:p,want:[x,y,z],status:s.hint,hit:s.hits}));
}
function delivery(s,x,y){
 if(s.module&&!s.hook)s.action("hook");
 fly(s,x,y,3.3);fly(s,x,y,s.module?1.14:.85);assert(s.load);
 if(s.module)s.action("hook");
 fly(s,x,y,3.3);fly(s,0,21,3.3);
 s.action("drop");run(s,1.3);assert(!s.load);assert(s.count>0)
}
for(let i=0;i<lessons.length;i++){
 let s=new Flight(0,"lesson",i);lift(s);
 switch(i){
  case 0:run(s,3.2);break;
  case 1:fly(s,0,11);break;
  case 2:fly(s,3.3,4);fly(s,0,4);break;
  case 3:fly(s,0,4,3.9);run(s,1);fly(s,0,4,1.68);run(s,1);break;
  case 4:run(s,.82,[1,0,0,0]);run(s,1.25);run(s,.82,[-1,0,0,0]);run(s,1.25);break;
  case 5:fly(s,0,18);break;
  case 6:case 7:delivery(s,0,9);break;
 }
 land(s);
 assert(s.success,s.guide.name+" stuck at "+s.objective);
 assert.equal(s.hits,0);
 console.log("PASS",i+1,s.guide.name)
}
for(let [i,f] of fields.entries()){
 let s=new Flight(i);lift(s);
 if(f.type==="pads"){
   for(let t of f.pads){fly(s,t.x,t.y);land(s);lift(s)}
 }else if(f.type==="cargo"){
   for(let t of f.loads)delivery(s,...t);
   fly(s,0,4,3.3)
 }else{
   for(let [j,g] of f.gates.entries()){
     const a=Math.sin(g.a),b=Math.cos(g.a);
     fly(s,g.x-a*1.5,g.y-b*1.5,g.z);fly(s,g.x+a*1.5,g.y+b*1.5,g.z);
     assert.equal(s.count,j+1)
   }
 }
 fly(s,0,4);land(s);assert(s.success);assert.equal(s.count,s.total);assert.equal(s.hits,0);
 console.log("PASS",f.name,s.score,"points")
}
let s=new Flight();s.action("lock");s.action("take");assert.equal(s.stage,"locked");s.action("power");lift(s);
run(s,1,[0,0,0,1]);run(s,3);assert(s.p.y>7&&s.p.y<8.7);assert(Math.abs(s.p.vy)<.005);
run(s,6,[0,0,1,0]);assert(s.hits>0);assert(s.p.x<=10.67);
s=new Flight(0,"timed");run(s,10);assert.equal(s.time,0);lift(s);run(s,58.5);assert(s.done&&!s.success);assert.equal(s.time,60);
s=new Flight(0,"free");lift(s);run(s,70);assert(!s.done);
s=new Flight(0);lift(s);fly(s,0,10);fly(s,0,6);assert.equal(s.count,1);
s=new Flight(0);lift(s);fly(s,1.36,6);run(s,1.75,[0,0,0,1]);assert(s.hits>0);assert.equal(s.count,0);
s=new Flight(2);lift(s);fly(s,0,9,.78);assert(s.load);s.action("drop");run(s,.57);assert(!s.load);assert.equal(s.cargo[0].state,"waiting");assert.equal(s.count,0);
console.log("PASS lock, braking, boundary, timer, free flight, double crossing, rim, missed drop");
for(const [field,x,y,z] of [[0,1.39,7.5,1.52],[2,-8,7.4,1],[3,0,24.4,1.5]]){
 const q=new Flight(field);lift(q);
 Object.assign(q.p,{x,y,z,vz:0});
 for(let i=0;i<100&&!q.hits;i++)q.tick(dt,[0,0,0,1]);
 assert(q.p.vy<-.2&&q.hits===1);
 const touch=q.p.y;run(q,2,[0,0,0,1]);
 assert(q.p.y<touch-.04&&q.hits===1&&q.count===0);
 run(q,.36,[0,0,0,-1]);assert(q.p.vy<-1);
}
console.log("PASS rings, cargo obstacles and boundary rebounds on the training fields");
