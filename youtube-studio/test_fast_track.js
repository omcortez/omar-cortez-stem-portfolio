// Test the actual bundled worker's flight physics and score carryover.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const e = JSON.parse(fs.readFileSync(path.join(__dirname, "episodes.json"), "utf8"))
  .find(e => e.id === "04-fast-track-25");
const source = fs.readFileSync(path.join(root, "dist/flight-lab/lab-worker.js"), "utf8");
const context = vm.createContext({console, structuredClone, commands: e.commands});
vm.runInContext(source.split("const API_SOURCE=")[0] + String.raw`
function testApproved(record = {}) {
  const rad = new VirtualRadio({field:4,mode:"timed",lesson:-1,phase:1,slot:2,
    startDegrees:0,spot:{x:SX+2.5,y:SY+0.4},record,view:3,headless:false});
  if (!legalStrip(rad.s.p) || !clearPlacement(rad.s.p)) throw Error("Illegal starting position");
  const sticks=[0,0,0,0];
  for (const cmd of commands) {
    const m = cmd.match(/^drone\.(takeoff|land|set_pitch|set_roll|move)\((\d*)\)$/);
    if (!m) throw Error("Unexpected command: "+cmd);
    const n=Number(m[2]);
    if(m[1]==="takeoff")rad.call("take",[]);
    if(m[1]==="land")rad.call("land",[]);
    if(m[1]==="set_pitch")sticks[1]=n;
    if(m[1]==="set_roll")sticks[0]=n;
    if(m[1]==="move")rad.call("move",[...sticks,n,false]);
  }
  return {score:rad.s.score, hits:rad.s.hits, stage:rad.s.stage, counts:rad.s.counts,
    lifted:rad.s.lifted, record:rad.s.record()};
}
`,context);
const one=vm.runInContext("testApproved()",context);
context.record=one.record;
const two=vm.runInContext("testApproved(record)",context);
for(const [i,test] of [one,two].entries()){
  assert.equal(test.score,i===0?15:25);
  assert.equal(test.hits,0);assert.equal(test.stage,"ready");assert.equal(test.lifted,true);
  for(const [name,n] of Object.entries(test.counts))assert.equal(n,["red","blue"].includes(name)?i+1:0);
}
console.log("Fast Track physics test passed: 15 then 25 points; no collisions; both runs landed.");
