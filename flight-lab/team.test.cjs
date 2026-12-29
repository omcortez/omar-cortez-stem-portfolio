"use strict";
// Run with node team.test.cjs. No site, controller or network needed.
const fs=require("node:fs"),assert=require("node:assert/strict");
const api=eval(["flight","skills","team-core","team-ai","team-room","team-replay"].map(name=>fs.readFileSync(__dirname+"/"+name+".js","utf8")).join("\n")+"\n;({TeamTape,TeamPlayback,TeamMatch,TeamRoom,TeamPilot,packMatch,restoreMatch,cleanAxes,teamGates,teamCubes,tracks,halfHeight,ballAt})");
const {TeamTape,TeamPlayback,TeamMatch,TeamRoom,TeamPilot,packMatch,restoreMatch,cleanAxes,teamGates,teamCubes,tracks,halfHeight,ballAt}=api;
const step=(g,n,sticks=[])=>{for(let j=0;j<n;j++)g.tick(.01,sticks)};
{
 const g=new TeamMatch(true,()=>.82),[red,blue]=g.pilots;
 assert.equal(g.startTimer(),false);g.assign(1,3);g.begin();
 const initial=JSON.stringify([red.p,blue.p,g.balls,g.supply,g.fixtures,g.score]);
 assert.equal(g.command(0,"headless"),true);assert.equal(g.command(0,"speed"),true);
 assert.equal(g.command(0,"priority",4),true);
 for(const cmd of ["arm","headless","speed"])assert.equal(g.command(1,cmd),false);
 assert.equal(g.command(0,"take"),false);assert.equal(g.command(0,"quickLift"),false);
 step(g,20,[[.7,-.7,-.7,-.7]]);assert.equal(red.armed,true);
 assert.equal(g.command(0,"arm"),true);assert.equal(red.armed,false);
 assert.equal(g.command(0,"arm"),true);
 step(g,15000,[[.9,1,1,1]]);assert.equal(g.state,"preflight");assert.equal(g.elapsed,0);
 assert.equal(red.armed,true);assert.equal(red.headless,true);assert.equal(red.speedLevel,3);
 assert.ok(red.blades>0);assert.equal(g.job,"Launching");assert.equal(g.priority,4);
 assert.equal(g.startTimer(),true);step(g,299,[[0,1,0,0]]);
 assert.equal(g.startTimer(),false);assert.equal(g.state,"countdown");
 assert.equal(JSON.stringify([red.p,blue.p,g.balls,g.supply,g.fixtures,g.score]),initial);
 step(g,1);assert.equal(g.state,"live");assert.equal(g.elapsed,0);assert.ok(red.armed);
 step(g,30,[[0,1,0,0]]);assert.equal(red.stage,"flying");assert.ok(red.p.z>halfHeight);
 assert.ok(red.headless);assert.equal(red.speedLevel,3);assert.equal(g.startTimer(),false);
 red.p.yaw=Math.PI/2;step(g,28,[[0,0,0,1]]);
 assert.ok(red.p.vy>1&&Math.abs(red.p.vx)<.001);
 assert.ok(g.command(0,"headless"));step(g,50,[[0,0,0,1]]);
 assert.ok(red.p.vx>2);
 console.log("PASS unlimited preflight, frozen match and AI, arm without lift, settings and headless direction")
}
{
 const g=new TeamMatch();g.begin();step(g,6000);assert.equal(g.elapsed,0);
 assert.equal(g.command(2,"load",[0,2.8]),false);assert.equal(g.command(2,"speed"),false);
 assert.ok(g.command(0,"speed"));assert.ok(g.command(1,"arm"));assert.ok(g.command(1,"headless"));
 assert.equal(g.pilots[0].armed,false);assert.equal(g.pilots[0].headless,false);
 assert.equal(g.pilots[1].speedLevel,2);assert.ok(g.startTimer());assert.equal(g.state,"countdown");step(g,300);assert.equal(g.state,"live");
 step(g,100);assert.ok(Math.abs(g.elapsed-1)<.001);
 console.log("PASS practice waits for explicit start, with independent pilot setup")
}
{
 const g=new TeamMatch(true);
 assert.deepEqual(g.supply,[18,18]);assert.equal(g.score.total,4);assert.equal(g.balls.length,4);
 assert.equal(g.command(0,"take"),false);g.begin();g.startTimer();step(g,299);assert.equal(g.state,"countdown");
 assert.equal(g.command(2,"load",[1,1]),false);step(g,1);assert.equal(g.state,"live");
 assert.equal(g.command(0,"load",[1,1]),false);assert.equal(g.command(3,"take"),false);
 assert.equal(g.command(3,"load",[1,3.5]),false);assert.equal(g.command(3,"load",[1,2]),false);
 assert.equal(g.command(3,"load",[1,1.1]),true);assert.equal(g.command(2,"load",[1,1.1]),false);
 assert.equal(g.command(2,"load",[3,2.6]),true);assert.deepEqual(g.supply,[17,17]);
 assert.equal(g.command(0,"take"),true);step(g,255);assert.equal(g.pilots[0].stage,"flying");assert.equal(g.pilots[1].stage,"ready");
 step(g,300,[[0,0,-1,0]]);assert.equal(g.pilots[0].walk,0);
 step(g,650,[[0,0,1,0]]);assert.ok(g.pilots[0].walk>9.5&&g.pilots[0].walk<=10);
 step(g,4795);assert.equal(g.endgame,true);step(g,3000);
 assert.equal(g.elapsed,90);assert.equal(g.state,"end");assert.equal(g.command(0,"land"),false);
 const before=packMatch(g);step(g,50);assert.deepEqual(packMatch(g),before);
 console.log("PASS clock, permissions, start positions, pilot station and scoring freeze");
}
{
 const g=new TeamMatch(),a=g.pilots[0];
 g.begin();g.startTimer();step(g,300);g.command(2,"load",[0,2.8]);a.stage="flying";
 const b=g.balls.at(-1);
 // Fly behind the ball. A closed low switch stops it before the scoring zone.
 Object.assign(a.p,{x:-7.55,y:23.8,z:2});
 for(let j=0;j<110;j++)g.air(.01);assert.ok(b.d<3.5);assert.equal(g.score.total,4);
 for(let j=0;j<800&&!b.goal;j++){
   a.p.x=tracks[0].x;a.p.y=26-b.d+.66;
   const f=g.fixtures.find(f=>f.i===0&&f.d-b.d<.82&&f.d-b.d>0);
   if(f&&f.open<.95)a.p.x+=.79;
   g.air(.01)
 }
 assert.ok(b.goal);assert.equal(g.score.total,6);assert.equal(g.score.zone,4);
 for(const f of g.fixtures.filter(f=>f.kind==="bag")){
   Object.assign(a.p,{x:f.x,y:f.y,z:f.rise+.6});for(let j=0;j<65;j++)g.air(.01)
 }
 assert.equal(g.score.bags,20);
 for(let i=1;i<=3;i++)g.balls.push({...ballAt(i,tracks[i].length),goal:true});
 assert.equal(g.score.bonus,5);assert.equal(g.score.total,37);
 g.balls[0].lost=true;assert.equal(g.score.zone,3);assert.equal(g.score.lost,1);
 for(const t of g.pilots){
   t.stage="ready";const b=teamCubes[0];Object.assign(t.p,{x:b.x,y:b.y,z:b.h+halfHeight});
 }
 assert.equal(g.score.landing,20);
 const q=teamCubes[1];Object.assign(a.p,{x:q.x,y:q.y,z:q.h+halfHeight});assert.equal(g.score.landing,35);
 const guest=new TeamMatch(true);assert.ok(restoreMatch(guest,JSON.parse(JSON.stringify(packMatch(g)))));
 assert.deepEqual(guest.score,g.score);
 assert.equal(restoreMatch(guest,["live",0,0,[18,18],[],[],[]]),false);
 console.log("PASS ball motion, low and high switches, zones, goals, bonus, cube limits and network snapshots");
}
{
 const g=new TeamMatch(true);g.begin();g.startTimer();step(g,300);
 const a=g.pilots[0];a.stage="flying";
 function pass(id,sign,off=0){
   const t=teamGates[id],left={x:t.x+off,y:t.y-sign*.4,z:t.arch?2:t.z};
   Object.assign(a.p,left);const prev={...a.p};a.p.y=t.y+sign*.4;a.gates(prev)
 }
 pass(0,1);assert.equal(a.path,0);
 g.elapsed=60;step(g,1);
 pass(0,1);assert.equal(a.path,1);
 pass(2,-1);assert.equal(a.path,0);
 pass(0,1);pass(1,1);pass(2,-1);pass(3,1);assert.equal(a.path,0);
 pass(0,1);pass(1,1);pass(2,-1);pass(3,-1,5);pass(3,1);pass(2,1);
 assert.equal(a.path,5);assert.equal(g.score.path,10);
 pass(0,1);pass(1,1);assert.equal(g.score.path,10);
 console.log("PASS order, direction, around-red requirement, endgame and one path per drone");
}
{
 const r=new TeamRoom(true,"",()=>{},()=>{},()=>{});
 const conn=()=>({open:true,send(){},close(){}});
 const b=conn(),l=conn(),m=conn();r.accept(b);r.accept(l);r.accept(m);
 r.request("seat",2);assert.equal(r.seat,0);
 assert.equal(r.startable,false);[b,l,m].forEach(c=>r.handle(c,["ready"]));
 assert.equal(r.startable,true);r.start();assert.equal(r.game.state,"preflight");
 r.handle(b,["act","headless"]);r.handle(b,["act","speed"]);r.handle(l,["act","arm"]);
 r.handle(l,["act","load",[0,2.5]]);r.handle(b,["act","take"]);
 r.handle(b,["axes",[1,-1,-1,-1]]);step(r.game,20,r.inputs);
 r.handle(b,["act","start-timer"]);r.handle(l,["start-timer"]);step(r.game,500);
 const guest=new TeamRoom(false,"ABC123",()=>{},()=>{},()=>{});
 guest.receive(["state",packMatch(r.game)]);assert.equal(guest.game.state,"preflight");
 assert.ok(guest.game.pilots[1].headless&&guest.game.pilots[1].armed);
 assert.equal(guest.game.pilots[1].speedLevel,3);assert.equal(guest.game.pilots[0].armed,false);
 assert.equal(guest.game.balls.length,4);assert.equal(guest.startTimer(),false);
 assert.equal(r.startTimer(),true);assert.equal(r.startTimer(),false);step(r.game,300);
 assert.equal(r.game.state,"live");assert.equal(r.game.elapsed,0);
 r.handle(b,["act","load",[0,2.5]]);r.handle(l,["act","take"]);assert.equal(r.game.balls.length,4);
 r.handle(l,["act","load",[0,2.5]]);assert.equal(r.game.balls.length,5);
 r.handle(b,["axes",[0,0,0,2]]);assert.equal(r.inputs[1][3],1);
 assert.deepEqual(cleanAxes([1,NaN,1,0]),[0,0,0,0]);
 r.remove(b);assert.equal(r.roles[1],0);assert.deepEqual(r.inputs[1],[0,0,0,0]);
 r.back();assert.deepEqual(r.roles,[1,0,1,1]);console.log("PASS four seats, ready check, permissions, disconnect and rematch")
}
{
 const g=new TeamMatch();g.assign(-1,3);g.begin();g.startTimer();step(g,300);
 const [red,blue]=g.pilots;red.stage=blue.stage="flying";
 Object.assign(red.p,{x:tracks[0].x,y:24.5,z:2.4});
 Object.assign(blue.p,{x:tracks[3].x,y:24.5,z:2.4});
 step(g,1);assert.deepEqual(g.supply,[17,17]);step(g,199);assert.deepEqual(g.supply,[17,17]);
 step(g,1);assert.deepEqual(g.supply,[16,16]);
 red.p.y=20;blue.stage="landing";step(g,250);assert.deepEqual(g.supply,[16,16]);
 assert.equal(g.command(2,"load",[1,2.8]),false);
 g.supply[0]=0;red.p.y=24;step(g,240);assert.deepEqual(g.supply,[0,16]);
 console.log("PASS independent two-second feeds, no drops outside green or after supply runs out")
}
{
 const g=new TeamMatch(false,()=>.72);g.assign(1,3,4);g.begin();g.startTimer();step(g,300);
 const red=g.pilots[0];red.stage="flying";
 for(const f of g.fixtures.filter(f=>f.kind==="low")){
   Object.assign(red.p,{x:f.base,y:f.y+1.42,z:2.32});
   step(g,930);assert.equal(g.job,"Holding");assert.equal(g.track,f.i);assert.equal(f.open,1);
   const b=ballAt(f.i,f.d-1.2);g.balls=g.balls.filter(q=>q.i!==f.i);g.balls.push(b);
   Object.assign(red.p,{x:f.x,y:f.y,z:2.28});
   step(g,30);assert.equal(g.job,"Helping");assert.equal(g.track,f.i);
   step(g,400);assert.ok(b.d>f.d&&!b.lost,"Pass the ball through the held switch");
   red.p.y=8;step(g,35);assert.equal(g.track,3);
 }
 assert.equal(g.command(0,"priority",2),true);step(g,10);assert.equal(g.track,1);
 assert.equal(g.command(1,"priority",4),false);
 assert.equal(g.command(0,"priority",5),false);
 console.log("PASS both handoffs at all four switches, goal selection and interrupted goal recovery")
}
{
 for(const priority of [0,1,2,3,4]){
   const clean=priority%2===0;
   const rolls=[.1,clean?.49:.5];
   const g=new TeamMatch(true,()=>rolls.shift()??.81);g.assign(1,3,priority);g.begin();g.startTimer();
   step(g,6300);assert.equal(g.score.path,0);
   assert.ok(priority?g.score.goals[priority-1]>0:g.score.goals.every(n=>n>0));
   step(g,3000);assert.equal(g.score.path,clean?10:0);
   assert.equal(g.job,"Parked");assert.equal(g.score.landing,20);
   const guest=new TeamMatch(true);assert.ok(restoreMatch(guest,packMatch(g)));
   assert.equal(guest.robot,1);assert.equal(guest.job,"Parked");assert.deepEqual(guest.score,g.score)
 }
 const g=new TeamMatch(true,()=>.099);g.assign(1,3);g.begin();g.startTimer();step(g,2100);
 assert.equal(g.pilots[1].stage,"flipped");step(g,7200);assert.equal(g.pilots[1].crashes,1);
 assert.equal(g.score.landing,0);assert.equal(g.job,"Down");
 console.log("PASS four AI goals, Auto, route coin toss, cube, 10% cutoff, one fall per match")
}
{
 for(const roll of [0,.199999,.2,.5,.999]){
   let choices=0;
   const g=new TeamMatch(false,()=>{choices++;return roll}),a=g.pilots[0];g.begin();g.startTimer();step(g,300);a.stage="flying";
   const hit=(vx,vy)=>{Object.assign(a.p,{x:-.3,y:11.75,z:2.2,vx,vy});step(g,1,[[0,0,0,1]])};
   hit(3.7,1.6);assert.equal(a.stage,"flying");assert.equal(choices,0);
   a.contacts.length=0;hit(0,3.7);assert.equal(a.stage,"falling");
   assert.equal(g.command(0,"power"),false);assert.equal(g.command(0,"take"),false);
   step(g,85);const flip=roll<.2;
   assert.equal(a.stage,flip?"flipped":"ready");assert.equal(a.p.z,halfHeight);
   assert.equal(choices,1);
   const guest=new TeamMatch();assert.ok(restoreMatch(guest,packMatch(g)));
   assert.equal(guest.pilots[0].stage,a.stage);
   assert.equal(g.command(0,"take"),!flip);step(g,220);
   assert.equal(a.stage,flip?"flipped":"flying");
 }
 console.log("PASS glancing hit, gravity, 80% upright, 20% flip, power lockout and relaunch")
}
{
 const g=new TeamMatch(false,()=>.62),a=g.pilots[0],f=g.fixtures[0];
 g.begin();g.startTimer();step(g,300);a.stage="flying";Object.assign(a.p,{x:f.x,y:f.y-.58,z:.45,vy:3.6});
 step(g,2,[[0,0,0,1]]);assert.equal(a.stage,"falling");step(g,85);
 assert.equal(a.stage,"ready");assert.equal(a.crashes,1);
 console.log("PASS low-altitude switch strike")
}
{
 const r=new TeamRoom(true,"",()=>{},()=>{},()=>{}),c={open:true,send(){}};
 r.accept(c);r.handle(c,["seat",2]);r.handle(c,["ready"]);r.start();r.startTimer();step(r.game,301);
 assert.equal(r.game.robot,1);assert.equal(r.game.loaders,2);assert.ok(r.game.pilots[1].active);
 r.handle(c,["act","priority",1]);assert.equal(r.game.priority,0);
 r.request("act","priority",3);assert.equal(r.game.priority,3);
 r.back();r.fill=false;r.handle(c,["ready"]);r.start();step(r.game,350);
 assert.equal(r.game.state,"preflight");assert.equal(r.game.elapsed,0);r.startTimer();step(r.game,350);
 assert.equal(r.game.robot,-1);assert.equal(r.game.loaders,0);assert.ok(!r.game.pilots[1].active);
 console.log("PASS mixed room seats, permissions and rematch without AI")
}

for(const matchRules of [false,true]){
 const g=new TeamMatch(matchRules);g.begin();assert.ok(g.startTimer());
 for(const n of [3,2,1]){
   assert.equal(g.countIn,n);assert.equal(g.secondsLeft,90);assert.equal(g.elapsed,0);
   assert.ok(!g.command(0,"take"));step(g,100)
 }
 assert.equal(g.countIn,0);assert.equal(g.state,"live");assert.equal(g.pathOpen,!matchRules);
 step(g,5999);assert.equal(g.secondsLeft,31);assert.ok(!g.warning);
 step(g,1);assert.equal(g.secondsLeft,30);assert.ok(g.warning&&g.pathOpen);
 step(g,300);assert.equal(g.secondsLeft,27);assert.ok(!g.warning);
 step(g,2699);assert.equal(g.secondsLeft,1);assert.ok(!g.done);
 step(g,1);assert.equal(g.elapsed,90);assert.equal(g.secondsLeft,0);assert.equal(g.state,"end");
 const final=JSON.stringify(packMatch(g));step(g,1000);assert.equal(JSON.stringify(packMatch(g)),final);
 console.log("PASS countdown, warning and exact 90 second finish",matchRules?"Match":"Practice")
}

{
 // A full match with AI, a manual loader, a hard collision and a relaunch.
 const g=new TeamMatch(true,()=>.45);
 const tape=g.tape=new TeamTape(true);
 g.assign(1,2,4);g.begin();step(g,100);g.startTimer();step(g,299);
 assert.equal(tape.frames.length,0);step(g,1);
 assert.equal(tape.frames.length,1);assert.equal(tape.duration,0);
 g.command(2,"load",[0,2.8]);g.command(0,"take");step(g,220);
 const red=g.pilots[0];
 red.itemContact=true;red.p.vy=4.1;red.rebound(0,-1,0,.03,()=>false);red.itemContact=false;
 step(g,80);assert.equal(red.stage,"ready");g.command(0,"take");
 step(g,8800);assert.ok(g.done);
 assert.equal(tape.frames.length,901);assert.equal(tape.duration,90);
 assert.deepEqual(tape.frames[0].data[3],[18,18]);assert.equal(tape.frames.at(-1).data[3][0],17);
 assert.ok(tape.events.some(e=>e.time===60&&e.kind==="clock"));
 assert.ok(tape.events.some(e=>e.kind==="score"));assert.ok(tape.events.some(e=>e.kind==="gate"));
 const freeze=JSON.stringify([packMatch(g),tape]);
 const playback=new TeamPlayback(tape,1);
 assert.equal(playback.sim.pilots[0].stage,"ready");
 playback.jump(tape.events.findIndex(e=>e.label==="Red hard hit"));
 assert.ok(!playback.playing);assert.equal(playback.pilot,0);
 assert.equal(playback.sim.pilots[0].stage,"falling");
 playback.jump(tape.events.findIndex(e=>e.label==="Red landed upright"));
 assert.equal(playback.sim.pilots[0].stage,"ready");
 playback.seek(-2);assert.equal(playback.time,0);playback.rate=.5;playback.playing=true;
 playback.advance(1);assert.equal(playback.time,.5);assert.equal(playback.index,5);
 playback.seek(90.5);assert.equal(playback.time,90);assert.equal(playback.playing,false);
 assert.equal(playback.sim.secondsLeft,0);assert.deepEqual(playback.score,g.score);
 assert.deepEqual(packMatch(playback.sim)[4],packMatch(g)[4]);
 playback.seek(60);assert.equal(playback.sim.secondsLeft,30);
 playback.seek(0);assert.equal(playback.score.total,4);assert.deepEqual(playback.sim.supply,[18,18]);
 assert.equal(JSON.stringify([packMatch(g),tape]),freeze);
 console.log("PASS independent replay, 901 samples, events, seeks, slow motion, final score and rewind")
}
{
 const g=new TeamMatch(),tape=g.tape=new TeamTape(false);
 g.balls[0].d=4.3885;g.balls[1].d=3.999999999999999;
 g.begin();g.startTimer();step(g,300);
 const p=g.pilots[0].p;
 p.yaw=3.12;step(g,10);p.yaw=-3.12;step(g,10);
 const r=new TeamPlayback(tape,0);r.seek(.15);
 assert.ok(Math.abs(r.sim.pilots[0].p.yaw)>3);
 const guest=new TeamRoom(false,"",()=>{},()=>{},()=>{});
 guest.game.tape=new TeamTape(false);
 for(const frame of tape.frames){
   guest.receive(["state",frame.data]);guest.receive(["state",frame.data])
 }
 assert.equal(guest.game.tape.frames.length,3);
 const replay=new TeamPlayback(guest.game.tape,0);replay.seek(.15);
 assert.deepEqual(packMatch(replay.sim)[6],packMatch(r.sim)[6]);
 assert.equal(packMatch(replay.sim)[6][0][1],4.3885);assert.equal(packMatch(replay.sim)[6][1][1],3.9999);
 assert.deepEqual(packMatch(r.sim)[4],packMatch(replay.sim)[4]);
 console.log("PASS guest recording, duplicate suppression and short turn across yaw wrap")
}
