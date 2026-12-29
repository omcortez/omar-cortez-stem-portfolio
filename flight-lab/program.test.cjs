// End-to-end: run the packaged browser CPython and virtual radio without any network or USB.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const files=path.resolve(__dirname,fs.existsSync(path.join(__dirname,"dist"))?"dist":"../dist/flight-lab");
const load=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const {VirtualRadio,readInstruments,Flight,prepEducation}=Function(["flight","school","skills","edu","link"].map(s=>load(s+".js")).join("\n")+"\nreturn {VirtualRadio,readInstruments,Flight,prepEducation}")();
const preset={field:0,mode:"practice",lesson:-1,phase:1,module:0,view:0,card:"green",buttons:0,sticks:[0,0,0,0]};
const split=new VirtualRadio({...preset,backCard:"purple"});assert.deepEqual(readInstruments(split.s).colors,["green","purple"]);
const dispatch=new VirtualRadio({...preset,field:2,lesson:25,backCard:"red"});
assert.deepEqual(dispatch.call("read",[.01]).colors,["green","red"]);
assert.equal(dispatch.s.step,0); // Dashboard updates and position queries do not earn a sensor step.
dispatch.call("read",[.01,1]);
assert.throws(()=>dispatch.call("take"),/Read both/);
dispatch.call("read",[.01,2]);assert.equal(dispatch.s.objective,"fly");
dispatch.call("take");assert.deepEqual(dispatch.call("read",[.01,3]).colors,["Unknown","Unknown"]);
assert.equal(dispatch.s.target.color,"green");assert.equal(dispatch.s.deliveryPad.color,"red");
const match=new VirtualRadio({...preset,field:3,lesson:23});
match.call("read",[.01,1]);
match.call("led",[1,0,255,0,100,"solid",5]); // Controller LED is separate.
match.call("led",[0,0,255,0,0,"solid",5]);
assert.throws(()=>match.call("take"),/LED/);
match.call("led",[0,0,255,0,100,"solid",5]);assert.equal(match.s.objective,"fly");
const angled=new VirtualRadio({...preset,field:4,backCard:"yellow"});assert.deepEqual(readInstruments(angled.s).colors,["green","yellow"]);
const fixture=new VirtualRadio(preset);
const aircraft=fixture.s;
for(const [z,expected] of [[0,0],[.8,80],[1.6,160],[1.60001,999.99],[2,999.99]]){
 aircraft.p.z=z+aircraft.restHeight;
 assert.equal(readInstruments(aircraft).height,expected);
 assert.equal(readInstruments(aircraft).z,Number(z.toFixed(3)));
}
const testBox=new VirtualRadio({...preset,field:2}).s;
Object.assign(testBox.p,{x:-8,y:10,z:2.26});
assert(Math.abs(readInstruments(testBox).height-50)<1.6);
Object.assign(testBox.p,{x:-8,y:7.5,z:1});
assert(Math.abs(readInstruments(testBox).front-86)<1.6);
const coast=power=>{
 const r=new VirtualRadio({...preset,field:3});r.lift();r.move([0,power,0,0,1,false]);const y=r.s.p.y;
 r.call("hover",[1]);return r.s.p.y-y
};
assert(coast(80)>4*coast(20));
console.log("PASS height at 160 and above, independent Z, front and bottom against cargo containers, braking",coast(20).toFixed(3),coast(80).toFixed(3));
for (let i=0;i<5;i++){
 const r=new VirtualRadio({...preset,field:i});r.lift();r.distance([.5,0,0,.5,false]);
 const d=readInstruments(r.s);assert(Math.abs(d.x-.5)<.03);assert(Math.abs(d.y)<.02);assert(Math.abs(d.height-80)<4);r.land();assert(!r.s.active)
}
console.log("PASS distance flights and landing on all five fields");
if(!fs.existsSync(path.join(files,"python","pyodide.js"))||process.argv.includes("--model"))process.exit(0);
const {loadPyodide}=require(path.join(files,"python","pyodide.js"));
global.self=global;
global.location=new URL("file://"+files+"/lab-worker.js");
global.importScripts=()=>{};
let n=0,last,tones=new Set(),colors=new Set(),prints=[],timeout;
const code=process.env.LAB_CODE||`from codrone_edu.drone import *
import time, random
from simple_pid import PID
from math import sqrt
drone=Drone()
drone.pair()
drone.set_initial_pressure()
assert drone.get_colors()==['green','green']
assert len(drone.get_color_data())==18
drone.load_color_data()
assert drone.detect_colors(drone.get_color_data())==["green","green"]
assert len(drone.get_motion_data())==10
assert len(drone.get_raw_motion_data())==7
assert len(drone.get_altitude_data())==5
assert len(drone.get_flow_data())==3
assert len(drone.get_joystick_data())==9
assert len(drone.get_button_data())==3
assert len(drone.get_count_data())==5
assert drone.get_flight_state()==ModeFlight.Ready
assert len(drone.get_sensor_data())==31
drone.set_drone_LED(255,0,0,100)
drone.drone_buzzer(Note.A4,120)
drone.controller_buzzer(880,130)
assert random.randint(1,3) in (1,2,3)
drone.takeoff()
print("Height",drone.get_height())
assert 77 < drone.get_height() < 84
drone.set_drone_LED(15,190,240,100)
pid=PID(1.9,.01,.08,setpoint=120,output_limits=(-55,55))
start=time.monotonic()
while time.monotonic()-start<3:
    h=drone.get_bottom_range()
    drone.set_throttle(pid(h))
    drone.move(.05)
    time.sleep(.01)
drone.hover(.25)
print("PID",drone.get_height())
assert 116 < drone.get_height() < 124
drone.move_upward(60)
assert drone.get_height()==999.99
assert drone.get_pos_z()>170
drone.move_downward(80)
drone.turn_right(90)
print("Yaw",drone.get_angle_z())
assert -93<drone.get_angle_z()<-87
drone.move_forward(2,"ft",.5)
print("Position",drone.get_position_data())
assert -.65<drone.get_pos_y("m")<-.58
drone.land()
assert drone.get_height()==0
for speed in [1,2,3,1]:
    drone.speed_change(speed)
    assert drone.get_control_speed()==speed
print("OK")
drone.close()`;
const opts={...preset,...JSON.parse(process.env.LAB_OPTIONS||"{}"),kind:"run",code};
global.postMessage=data=>{
 if(data.kind==="ready"){self.onmessage({data:opts})}
 if(data.kind==="failed")throw Error(data.message);
 if(data.kind==="batch"){
   for(const f of data.frames){
     if(f.state){last=f;n++;for(const v of f.tones)tones.add(v);if(f.state.light)colors.add(String(f.state.light.rgb))}
     else prints.push(f.text);
   }
   setImmediate(()=>self.onmessage({data:{...preset,kind:"progress",t:last?.t||0}}));
 }
 if(data.kind==="end"){
   clearTimeout(timeout);console.log("Transcript",prints.slice(-10),data,"stage",last.state.stage,"steps",last.state.step,"count",last.state.count,"frames",n);
   assert(!data.error,data.error||"Python failed");
   if(!process.env.LAB_CODE){
     assert(tones.has(440)&&tones.has(880));assert(colors.has("255,0,0")&&colors.has("15,190,240"));
     assert(prints.includes("OK"));assert.equal(last.state.stage,"ready");
   }
   if(process.env.EXPECT_SUCCESS)assert(last.state.success,"Lesson incomplete");
   console.log("PASS CPython classroom flight");
 }
};
timeout=setTimeout(()=>{throw Error("Worker timeout")},24000);
Function("loadPyodide",fs.readFileSync(path.join(files,"lab-worker.js"),"utf8"))(options=>loadPyodide({...options,indexURL:path.join(files,"python")+"/"}));
self.onmessage({data:{kind:"load"}});

// Check every bearing, phase and launch lane through the same interface as Python.
for(const slot of [0,1,2])for(let startDegrees=0;startDegrees<360;startDegrees++){
 const a=new VirtualRadio({...preset,field:4,slot,startDegrees}),s=a.s,p=s.p;
 assert.equal(s.slot,slot);assert.equal(s.startDegrees,startDegrees);
 assert(Math.abs(p.x+5.75-(slot+.5)*14/12)<1e-6&&p.y===6.5);
 assert(Math.abs(p.yaw-startDegrees*Math.PI/180)<1e-6);
 assert.deepEqual(s.origin,p);assert.equal(s.launchHeading,p.yaw);
 const sensors=readInstruments(s);assert(sensors.x===0&&sensors.y===0&&sensors.z===0&&sensors.angles[2]===0)
}
for(const phase of [2,3,4]){
 const a=new VirtualRadio({...preset,field:4,phase,slot:0,startDegrees:0});
 const b=new VirtualRadio({...preset,field:4,phase,slot:2,startDegrees:315});
 assert(a.s.p.y===b.s.p.y&&b.s.p.y>18&&a.s.p.x===b.s.p.x&&a.s.p.yaw!==b.s.p.yaw)
}
const beam=(startDegrees)=>readInstruments(new VirtualRadio({...preset,field:4,startDegrees,slot:0}).s).front;
assert(beam(310)<150&&beam(0)===999);
console.log("PASS all 1,080 launch poses, alternate phase spawns, local origins and front sensor direction");

// The Python bridge starts a fresh flight while keeping the match score.
{
 let record={started:true,time:3.3};
 for(let j=0;j<12;j++){
   const a=new VirtualRadio({...preset,field:4,mode:"timed",slot:1,startDegrees:0,record});
   assert.equal(a.s.landing,0);assert.equal(a.s.time,record.time);
   a.lift();assert.equal(a.s.score,5+Math.min(2,j)*5);
   a.distance([.70,0,0,.45,false]);a.land();
   assert.equal(a.s.counts.red,Math.min(2,j+1));
   assert.equal(a.s.score-a.s.landing,5+Math.min(2,j+1)*5);
   assert(a.s.landing>0);assert(!a.s.done);
   record={...a.s.record(),resets:j+1};
 }
 const free=new VirtualRadio({...preset,field:4,mode:"timed",record:{...record,openRun:true},spot:{x:1,y:8},startDegrees:135});
 assert.equal(free.s.score,15);assert(!free.s.eligible);assert.equal(free.s.resets,12);
 assert.equal(free.s.origin.x,1);assert.equal(free.s.origin.y,8);
 console.log("PASS repeated Python launches, retained points and new takeoff origin")
}
