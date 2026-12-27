"use strict";
// Run with node team.test.cjs. No site, controller or network needed.
const fs=require("node:fs"),assert=require("node:assert/strict");
const api=eval(["flight","skills","team-core","team-room"].map(name=>fs.readFileSync(__dirname+"/"+name+".js","utf8")).join("\n")+"\n;({TeamMatch,TeamRoom,TeamPilot,packMatch,restoreMatch,cleanAxes,teamGates,teamCubes,tracks,halfHeight,ballAt})");
const {TeamMatch,TeamRoom,TeamPilot,packMatch,restoreMatch,cleanAxes,teamGates,teamCubes,tracks,halfHeight,ballAt}=api;
const step=(g,n,sticks=[])=>{for(let j=0;j<n;j++)g.tick(.01,sticks)};
{
 const g=new TeamMatch(true);
 assert.deepEqual(g.supply,[18,18]);assert.equal(g.score.total,4);assert.equal(g.balls.length,4);
 assert.equal(g.command(0,"take"),false);g.begin();step(g,299);assert.equal(g.state,"countdown");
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
 g.begin();g.command(2,"load",[0,2.8]);a.stage="flying";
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
 const g=new TeamMatch(true);g.begin();step(g,300);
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
 assert.equal(r.startable,true);r.start();step(r.game,300);
 r.handle(b,["act","load",[0,2.5]]);r.handle(l,["act","take"]);assert.equal(r.game.balls.length,4);
 r.handle(l,["act","load",[0,2.5]]);assert.equal(r.game.balls.length,5);
 r.handle(b,["axes",[0,0,0,2]]);assert.equal(r.inputs[1][3],1);
 assert.deepEqual(cleanAxes([1,NaN,1,0]),[0,0,0,0]);
 r.remove(b);assert.equal(r.roles[1],0);assert.deepEqual(r.inputs[1],[0,0,0,0]);
 r.back();assert.deepEqual(r.roles,[1,0,1,1]);console.log("PASS four seats, ready check, permissions, disconnect and rematch")
}
