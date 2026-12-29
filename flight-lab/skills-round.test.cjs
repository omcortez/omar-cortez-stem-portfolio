// Run with node skills-round.test.cjs. These flights never access hardware.
const fs=require("node:fs"),assert=require("node:assert/strict");
const {SkillsRound,SkillsTape,SkillsPlayback,VirtualRadio,AutonomousFlight,at,halfHeight}=
 eval(["flight","school","skills","edu","link","skills-replay"].map(f=>fs.readFileSync(__dirname+"/"+f+".js","utf8")).join("\n")+
 "\n;({SkillsRound,SkillsTape,SkillsPlayback,VirtualRadio,AutonomousFlight,at,halfHeight})");
const north=[0,0,-1,0];
function approach(random,speed=2){
 const s=new SkillsRound("timed",1,{random:()=>random});
 s.setSpeed(speed);s.action("take");
 for(let i=0;i<240;i++)s.tick(.01);
 Object.assign(s.p,at(1.75,.5,5.7),{vz:0});
 const tape=new SkillsTape(s);
 for(let i=0;i<210&&!s.hits;i++){s.tick(.01,north);tape.capture(s)}
 assert.equal(s.hits,1);
 return [s,tape]
}
const [soft]=approach(.01,1);
assert.equal(soft.stage,"flying");assert.equal(soft.crashes,0);assert(soft.p.vy<0);
let flips=0;
for(let i=0;i<100;i++){
 const [s,tape]=approach(i/100);
 assert.equal(s.stage,"falling");assert.equal(s.count,0);
 s.action("take");s.action("land");assert.equal(s.stage,"falling");
 const t=s.time;
 for(let k=0;k<100;k++){s.tick(.01,north);tape.capture(s)}
 assert(Math.abs(s.time-t-1)<1e-5);
 assert.equal(s.landing,0);assert.equal(s.score,5);assert.equal(s.crashes,1);
 assert.equal(s.p.z,halfHeight);
 const r=new SkillsPlayback(tape);
 r.jump(tape.events.findIndex(e=>e.label.includes("Hard hit")));
 assert.equal(r.sim.stage,"falling");assert.equal(r.playing,false);
 r.seek(999);assert.equal(r.sim.stage,s.stage);assert.equal(r.sim.score,s.score);
 assert.equal(r.sim.p.roll,s.p.roll);
 const end=s.p.x;r.sim.p.x+=3;assert.equal(s.p.x,end);
 s.action("take");
 if(i<20){assert.equal(s.stage,"flipped");assert.equal(s.p.roll,Math.PI);flips++}
 else assert.equal(s.stage,"lifting");
 s.time=59.99;s.tick(.01);assert.equal(s.time,60);assert(s.done)
}
assert.equal(flips,20);
const [drop]=approach(.5);
drop.time=59.99;drop.tick(.01);assert(drop.done);assert.equal(drop.time,60);assert.equal(drop.landing,0);
console.log("PASS hard impacts, 80 upright and 20 flips, soft rebound, clock and replay events");
const radio=new VirtualRadio({field:4,mode:"timed",phase:1,random:()=>.01,startDegrees:0,slot:1});
const s=radio.s,autoTape=new SkillsTape(s);
radio.emit=()=>autoTape.capture(s);
radio.lift();radio.wait(1.8,[0,0,0,.94]);
assert.equal(s.stage,"flipped");assert.equal(s.counts.red,1);assert.equal(s.crashes,1);
const record=s.record();record.resets++;
const next=new AutonomousFlight("timed",1,{record,slot:0});
next.time+=.3;autoTape.capture(next,true,true);
assert.equal(next.score,s.score);assert.equal(next.hits,s.hits);assert.equal(next.crashes,1);
assert.equal(next.stage,"ready");assert.equal(next.resets,1);
next.action("take");next.tick(.01);autoTape.capture(next,true);
next.time=179.99;next.tick(.01);autoTape.capture(next,true);
assert.equal(next.time,180);assert.equal(next.done,true);
const r=new SkillsPlayback(autoTape),reset=autoTape.events.find(e=>e.label==="Reset 1");
r.seek(reset.time-.01);assert.equal(r.sim.stage,"flipped");assert.equal(r.sim.p.x,s.p.x);
r.seek(reset.time);assert.equal(r.sim.stage,"ready");assert.equal(r.sim.p.x,next.home.x);
r.seek(180);assert.equal(r.sim.score,next.score);assert.equal(r.sim.time,180);assert(!r.playing);
assert(autoTape.events.some(e=>e.label.includes("Red arch")));
console.log("PASS Python radio fall, reset preserving points, replay position jump, 180 s finish");
const pilot=new SkillsRound("practice"),tape=new SkillsTape(pilot);
pilot.started=pilot.lifted=true;
for(let i=0;i<15;i++){pilot.time++;pilot.clear();tape.capture(pilot)}
pilot.time++;pilot.clear();tape.capture(pilot);
assert.equal(pilot.lap,2);
assert.equal(tape.events.filter(e=>e.label.includes("Phase")).length,4);
assert.equal(tape.events.at(-1).label,"Lap 2 · Back over red");
const movie=new SkillsPlayback(tape);
movie.seek(6);assert.equal(movie.sim.score,20);
movie.seek(15);assert.equal(movie.sim.score,45);assert.equal(movie.sim.returning,true);
movie.seek(16);assert.equal(movie.sim.lap,2);assert.equal(movie.sim.returning,false);
console.log("PASS pilot checkpoints, lap transition, points while rewinding");
