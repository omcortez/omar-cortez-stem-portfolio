// All input tests are disconnected from real devices.
const fs=require("node:fs"),assert=require("node:assert/strict");
const matchMedia=()=>({matches:false}),dialog={open:false},calls=[],act=a=>calls.push(a);
const document={hidden:false},pad={connected:true,index:0,axes:[.25,-.5,.75,-1],buttons:Array.from({length:16},()=>({pressed:false}))};
let now=1000;const sim={active:false};
const {axes,pollGamepad,edu,controllerPacket,serialBytes,keys,setDevice,pollShoulder}=Function("sim","performance","matchMedia","dialog","act","document","navigator","clamp","zeroAxes",
 fs.readFileSync(__dirname+"/input.js","utf8")+"\nreturn {axes,pollGamepad,edu,controllerPacket,serialBytes,keys,pollShoulder,setDevice:i=>device=i}")(sim,{now:()=>now},matchMedia,dialog,act,document,{getGamepads:()=>[pad]},(x,a,b)=>Math.max(a,Math.min(b,x)),[0,0,0,0]);
keys.add("ArrowUp");assert.deepEqual(axes(),[0,0,0,1]);keys.clear();
setDevice(1);pollGamepad();assert(axes().every(a=>a>0));
const names=["take","land","lock","power","hook","drop",null,null,"cam","pause","speed","preflight","magnet","motor","reticle","telemetry"];
for(let i=0;i<16;i++){
  pad.buttons[i].pressed=true;pollGamepad();pollGamepad();
  pad.buttons[i].pressed=false;pollGamepad();
}
assert.deepEqual(calls,names.filter(Boolean));calls.length=0;
function packet(type,data){
 const a=[type,data.length,0x20,0x70,...data];let c=0;
 for(let byte of a)for(let i=7;i>=0;i--){
  const high=((c>>15)^(byte>>i))&1;
  c=((c*2)^(high?0x1021:0))&65535;
 }
 return [10,85,...a,c%256,c>>8]
}
for(let f of [controllerPacket(0x11,[10,128]),controllerPacket(1,Array(8).fill(0)),controllerPacket(4,[0x71])]){
 assert.deepEqual([...f.slice(4,6)],[0x70,0x20])
}
setDevice(2);
let s=packet(0x71,[25,156,0,0,50,75,0,0]);
serialBytes([0,0,12,...s.slice(0,5)]);assert.equal(edu.stickAt,0);
serialBytes(s.slice(5));assert.deepEqual(edu.values,[.25,-1,.5,.75]);
let bad=packet(0x70,[1,0,1]);bad[bad.length-1]^=4;serialBytes(bad);assert.equal(calls.length,0);
for(let [button,k] of [[1,"speed"],[2,"land"],[4,"drop"],[8,"hook"],[16,"powerSlow"],[64,"hook"],[128,"left"],[256,"right"],[512,"land"],[1024,"lock"],[2048,"cam"]]){
 const f=e=>packet(0x70,[button%256,button>>8,e]);
 serialBytes([...f(1),...f(2),...f(3)]);assert.deepEqual(calls,[k]);calls.length=0;
}
const l1=e=>serialBytes(packet(0x70,[1,0,e]));
serialBytes(packet(0x71,[70,186,0,0,186,186,0,0]));
const [yaw,lift,roll,pitch]=axes();assert(yaw>.42&&lift<-.42&&roll<-.42&&pitch<-.42);
for(const active of [false,true]){
 sim.active=active;l1(1);now+=2000;l1(2);pollShoulder();assert.deepEqual(calls,[]);
 now+=1000;pollShoulder();l1(2);pollShoulder();l1(3);l1(4);
 assert.deepEqual(calls,[active?"land":"take"]);calls.length=0;
}
l1(1);dialog.open=true;pollShoulder();dialog.open=false;l1(3);assert.deepEqual(calls,[]);
l1(1);now+=55;l1(3);l1(4);assert.deepEqual(calls,["speed"]);
edu.stickAt=now-500;assert.deepEqual(axes(),[0,0,0,0]);
console.log("PASS keyboard, simulated Xbox buttons and axes, CoDrone USB frames, CRC rejection, button edges and stale input");
