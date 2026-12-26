// Exercise the real offline Python worker. No network or hardware.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const load=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const web=path.resolve(__dirname,fs.existsSync(path.join(__dirname,"dist"))?"dist":"../dist/flight-lab");
const {swarmLayout,swarmProblem,swarmSample,swarmSnippets}=Function(["flight","swarm-core","swarm-samples"].map(s=>load(s+".js")).join("\n")+"\nreturn {swarmLayout,swarmProblem,swarmSample,swarmSnippets}")();
const {loadPyodide}=require(path.join(web,"python","pyodide.js"));
const jobs=[];
for(let n=2;n<=10;n++){
 for(const shape of ["line","vee","ring","grid"])assert.equal(swarmProblem(swarmLayout(n,shape)),"");
 for(const [i,[label]] of swarmSnippets.entries())if(n===2||n===10||i===0)jobs.push({name:n+" "+label,n,code:swarmSample(i),sample:i});
}
assert(swarmProblem([[0,0],[0,60]]));assert(swarmProblem([[0,0],[301,0]]));
const head="from codrone_edu.swarm import *\nimport time, random\nswarm = Swarm()\nswarm.connect()\n";
function check(name,code,error){jobs.push({n:3,name,code:head+code,error})}
check("simultaneous schedules",`
swarm.sim_formation([(0,100),(0,0),(0,-100)])
swarm.sim_place(2, 50, -120)
assert swarm.sim_positions()[2] == [50,-120,0]
assert swarm.get_battery()==[100]*3
swarm.takeoff()
a, b = Sequence(0), Sequence(1)
a.add('hover', 1)
a.add('get_height')
b.add('hover', 0.3)
b.add('set_drone_LED', 255,0,0,brightness=255)
b.add('get_pos_z', unit="m")
s = Sync(a)
s.add(b)
now = time.monotonic()
r = swarm.run(s)
assert s.get_size()==2 and len(r)==3 and 75<r[1][0]<85 and 0.75<r[2][1]<0.85 and r[2][0] is None
assert 1 <= time.monotonic()-now < 1.08
assert swarm.run_drone(0, "get_height")>75
swarm[::2].move_forward(40)
x=swarm.get_pos_x()
assert x[0]>36 and x[2]>36 and abs(x[1])<5, x
swarm.get_drones()[0].turn_left(degree=45)
assert 43<swarm.get_angle_z()[0]<47
swarm.land()
swarm.disconnect()`)
check("sequential order",`
a, b = Sequence(0), Sequence(2)
a.add("get_position_data")
b.add("get_position_data")
r = swarm.run(Sync(a,b), type="sequential", delay=0.5, order=[[2,0]])
assert r[0][1][0]-r[0][0][0]>=0.5
assert time.monotonic()>=1
`)
check("index error",'swarm.run_drone(3, "takeoff")',"outside the selected group");
check("overlap",'swarm.sim_formation([(0,0),(0,4),(0,76)])',"apart");
check("airborne placement",'swarm.takeoff()\nswarm.sim_place(1,100,100)',"before the first takeoff");
check("auto land",'swarm.takeoff()\nswarm[2].drone_buzzer(Note.C4, 100)');
check("pause and color",'swarm = Swarm(enable_color=True, enable_pause=True)\nswarm.connect()\nswarm.hover(.15)');
check("collision",'swarm.takeoff()\nswarm.run_drone(2,"move_left",160)\nswarm.land()');
global.self=global;global.location=new URL("file://"+web+"/lab-worker.js");global.importScripts=()=>{};
let job,first,last,clock,pause,near,buzz,count=0;
const timeout=setTimeout(()=>{throw Error(job?.name+" timed out")},60000);
function next(){
 if(!jobs.length){clearTimeout(timeout);console.log("PASS",count,"swarm programs");return}
 job=jobs.shift();clock=-1;first=last=null;pause=near=buzz=false;
 self.onmessage({data:{field:5,view:0,pads:swarmLayout(job.n),kind:"run",code:job.code,buttons:0,sticks:[0,0,0,0]}})
}
global.postMessage=data=>{
 if(data.kind==="ready")return next();
 if(data.kind==="failed")throw Error(data.message);
 if(data.kind==="batch"){
   for(const f of data.frames){
     if(f.confirm)pause=true;
     if(!f.fleet)continue;
     if(f.near.length)near=true;
     if(f.tones.some(Boolean))buzz=true;
     assert(f.t>=clock,"time reversed");clock=f.t;
     assert.equal(f.fleet.length,job.n);
     if(!first)first=f;
     last=f;
   }
   const t=clock;
   setImmediate(()=>self.onmessage({data:{kind:"progress",t,buttons:0,sticks:[0,0,0,0]}}));
 }
 if(data.kind==="end"){
   if(job.error)assert(data.error?.includes(job.error),job.name+" "+data.error);
   else assert(!data.error,job.name+" "+data.error+" line "+data.line);
   assert(first.fleet.every(s=>s.light.rgb.join()==="255,255,255"));
   assert(last.fleet.every(s=>s.stage==="ready"));
   if(job.sample===0){
     assert(last.fleet.every(s=>s.p.y>4.55&&s.p.y<4.65&&s.launches===1&&s.landings===1));
     assert(last.fleet.every((s,i)=>s.light.rgb.join()===(i%2?"255,255,255":"20,150,255")));
     assert(clock<9)
   }
   if(job.name==="collision")assert(near);
   if(job.name==="auto land")assert(buzz);
   if(job.name==="pause and color")assert(pause&&last.fleet[0].light.rgb[1]!==255);
   console.log(++count,job.name,clock);
   setImmediate(next)
 }
};
Function("loadPyodide",fs.readFileSync(path.join(web,"lab-worker.js"),"utf8"))(opts=>loadPyodide({...opts,indexURL:path.join(web,"python")+"/"}));
self.onmessage({data:{kind:"load"}});
