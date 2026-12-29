// Run with node pick.test.cjs. No browser or radio required.
const assert=require("node:assert/strict"),fs=require("node:fs");
const {PickFlight,pickPads,pickGoals,pickRings,pickTally,pickFits,pickLanded,pickPose,VirtualRadio,SchoolFlight,readInstruments}=Function(
 ["flight","school","skills","edu","pick-core","link"].map(f=>fs.readFileSync(__dirname+"/"+f+".js","utf8")).join("\n")+
 "\nreturn {PickFlight,pickPads,pickGoals,pickRings,pickTally,pickFits,pickLanded,pickPose,VirtualRadio,SchoolFlight,readInstruments}")();
const ticks=(s,n,a)=>{for(let i=0;i<n;i++)s.tick(.01,a)};
const game=(team,mod=0,system="A",side=0)=>new PickFlight(team?"pickTeam":"pickSkills",mod,{system,side});
const tally=(s,i)=>pickTally(s).n[i];
const values=[[1,4,2,5,3,6,4,10,5,5,5],[1,3,1,8,4,6,4,10,5,5,5],[5,5,3,5,3,5,3,10,5,5,5],[1,7,2,5,3,6,4,10,5,5,5],[1,4,2,5,3,6,4,7,10,8,12],[1,4,4,5,5,6,6,10,5,5,5]];
let s=game(false,0,"F");
assert.equal(s.system,"A");assert.equal(s.limit,90);assert.equal(s.score,0);assert.equal(s.cargo.length,38);
assert.equal(s.field.w*2,4.2672);assert.equal(s.field.d,4.2672);
for(const color of ["red","blue","white"]){
 const all=s.cargo.filter(c=>c.color===color);
 assert.equal(all.filter(c=>!c.ball).length,6);
 assert.equal(all.filter(c=>c.ball).length,color==="white"?2:9)
}
for(const [i,system] of [..."ABCDEF"].entries()){
 s=game(true,0,system);assert.equal(s.limit,180);
 const scores=values[i];
 for(const [j,id] of [0,3,3,1,1,2,2].entries()){
   const c=s.cargo.find(c=>c.ball===(j<5));c.state="scored";c.goal=id;c.color=(j&&!(j%2))?"blue":"red";
   assert.equal(s.score,scores[j]+scores[7],system+j);
   c.color="white";assert.equal(s.score,scores[j&&!(j%2)?j-1:j]+scores[7]);
   c.state="waiting"
 }
 s.landed=true;s.buddy.landed=true;s.passes=3;
 assert.equal(s.score,2*(scores[8]+scores[9]+scores[10]));
 s.buddy.p=pickPose(s.home);assert.equal(tally(s,9),0);
 s.buddy.p=pickPose(pickPads[1]);s.p.x+=.175;assert(!pickLanded(s));
 s.p=pickPose(s.home);s.load=s.cargo[0];assert(!pickLanded(s));
}
s=game(false);s.start();ticks(s,8999);assert(!s.done);ticks(s,1);assert(s.done);assert.equal(s.time,90);
s=game(false);s.action("power");s.action("take");ticks(s,260);s.time=89.99;s.action("land");s.tick(.01);assert(s.done);assert.equal(s.score,5);
s=game(false);s.start();s.stage="flying";s.time=89.99;s.tick(.01);assert.equal(s.score,0);
s=game(false);s.start();s.landed=true;s.action("lock");s.time=11.22;s.end(true);assert.equal(s.stopTime,78);assert.equal(s.score,5);
s=game(false);s.start();s.stage="locked";s.attach(s,s.cargo[0]);assert(s.recover(1,1));ticks(s,400);assert.equal(s.cargo[0].state,"removed");assert(s.time>3.98);assert.equal(tally(s,9),0);
for(const mod of [0,1]){
 s=game(true,mod);s.action("power");s.action("take");ticks(s,500);s.action("land");ticks(s,300);s.action("lock");
 for(let i=0;i<1800&&!s.timeout;i++)s.tick(.01);
 assert(s.timeout>59,"Partner did not return. "+s.buddy.job);let t=s.time;ticks(s,80);assert.equal(s.time,t);
 s.action("power");assert.equal(s.timeout,0);s.action("lock");ticks(s,1400);assert.equal(s.timeout,0);assert(s.time>t+13)
}
for(const mod of [0,1]){
 s=game(true,mod);s.start();ticks(s,18000);assert(s.done&&s.time===180);
 assert(s.buddy.deliveries>=3);assert(s.buddy.landed,"Partner landing");assert(s.count>0);
 console.log("Partner",mod?"magnet":"hook",s.buddy.deliveries,"drops",s.score,"pts")
}
s=game(false);s.start();s.stage="flying";
const r=pickRings[0];
Object.assign(s.p,{x:-.75,y:r.y,z:r.z});
for(let i=0;i<4;i++){
 const direction=i%2?-1:1;
 for(let j=0;j<220&&s.p.x*direction<.7;j++)s.tick(.01,[0,0,direction,0]);
 assert.equal(s.passes,Math.min(i+1,2));assert.equal(s.hits,0)
}
s.chain=2;s.passes=0;s.tunnel({x:-.1},{x:.3,y:r.y,z:.04});assert.equal(s.chain,0);
for(const [mod,id] of [[0,2],[1,1],[1,3],[1,0]]){
 s=game(false,mod);s.start();s.stage="flying";
 const c=s.cargo.find(c=>c.ball===!!mod),g=pickGoals[id];
 Object.assign(s.p,{x:c.x,y:c.y,z:mod?.326:.14});s.tick(.01);assert(!s.load);
 s.action("hook");ticks(s,30);assert.equal(s.load,c);assert.equal(s.score,0);
 Object.assign(s.p,{x:g.x,y:g.y,z:1.09});s.tick(.01);assert(pickFits(c,g));
 s.action("drop");assert.equal(c.state,"falling");assert.equal(s.score,0);
 s.end();assert.equal(c.state,"scored");assert.equal(s.score,10+values[0][({1:3,2:5,3:1,0:0})[id]])
}
s=game(false);s.start();let o=s.cargo[0];
s.attach(s,o);s.release(s);o.x=2.17;ticks(s,4);assert.equal(o.state,"removed");
o=s.cargo[1];s.attach(s,o);s.release(s);o.z=1;o.x=0;o.y=2;ticks(s,80);assert.equal(o.state,"waiting");assert.equal(s.score,0);
const radio=new VirtualRadio({field:6,mode:"pickSkills",module:1,side:1});
assert.throws(()=>radio.call("payload",[true,0]),/magnet/);radio.call("payload",[true,-1]);
assert.deepEqual(radio.call("moduleState"),[1,true]);radio.call("payload",[false,-1]);assert.deepEqual(radio.call("moduleState"),[1,false]);
for(const color of ["red","blue","green"]){
 const lab=new SchoolFlight(24,1);lab.setTile(color);lab.scanTile([color]);assert.equal(lab.card,color);
 if(color==="blue"){lab.action("take");assert(!lab.active);lab.stayPut();assert(lab.done&&lab.success)}
 else{lab.action("take");assert.equal(readInstruments(lab).colors[0],"Unknown")}
}
console.log("PASS field, six score sheets, bonuses, tunnel, timeout, recovery, clocks, payloads, tile decisions");
