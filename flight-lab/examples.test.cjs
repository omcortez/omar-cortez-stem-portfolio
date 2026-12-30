// Run the blank starter and single-task snippets in the same Python worker as students.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const files=path.resolve(__dirname,fs.existsSync(path.join(__dirname,"dist"))?"dist":"../dist/flight-lab");
const load=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const {VirtualRadio,lessons,pyStart,taskExamples,addTask}=Function(["flight","school","skills","edu","pick-core","link","examples"].map(s=>load(s+".js")).join("\n")+"\nreturn {VirtualRadio,lessons,pyStart,taskExamples,addTask}")();
const preset={field:0,mode:"practice",lesson:-1,phase:1,module:0,view:0,card:"",buttons:0,sticks:[0,0,0,0]};
const {loadPyodide}=require(path.join(files,"python","pyodide.js"));
global.self=global;
global.location=new URL("file://"+files+"/lab-worker.js");
global.importScripts=()=>{};
const jobs=[];
assert.equal(pyStart,"from codrone_edu.drone import *\nimport time\nimport random\n\ndrone = Drone()\ndrone.pair()\n");
const tasks=opts=>taskExamples(new VirtualRadio({...preset,...opts}).s);
function add(opts,...names){
 const test={...preset,...opts},s=new VirtualRadio(test).s,choices=taskExamples(s);
 let code=pyStart;
 for(const name of names){
   const task=choices.find(t=>t.name===name);
   assert(task,"Missing "+name);
   assert(!/drone\.(pair|takeoff|land|close)\(/.test(task.code));
   code=addTask(code,task)
 }
 jobs.push({...test,kind:"run",name:(s.guide?.name||s.field.name)+" · "+(names.join(" + ")||"setup"),code,names});
 return code
}
for(let field=0;field<=4;field++)add({field});
for(let field=0;field<=1;field++)add({field,gate:true},"First gate");
for(const side of [0,1])for(const module of [0,1]){
 const pick={field:6,mode:"pickSkills",side,module};
 add(pick);
 const name=module?"Hook pickup":"Magnet pickup";
 const code=add({...pick,pickup:true},name);
 assert(!/above_goal|set_hook\(drop\)|set_magnet\(off\)/.test(code));
 add({field:2,module,pickup:true},name)
}
lessons.forEach((g,lesson)=>{
 const opts={mode:"lesson",field:g.field,lesson};
 add(opts);
 if(g.sensorLesson){
   for(const card of ["red","green","blue"])for(const backCard of g.sensorLesson==="dispatch"?["red","green","blue"].filter(c=>c!==card):[""]){
     add({...opts,card,backCard,ground:true},tasks(opts)[0].name)
   }
 }else if(g.module!=null){
   add({...opts,pickup:true},g.module?"Hook pickup":"Magnet pickup")
 }else if(lesson===8||lesson===9){
   add(opts,tasks(opts)[0].name,"Hover")
 }else if(tasks(opts)[0].name==="First gate")add({...opts,gate:true},"First gate");
});
for(const task of tasks({field:3}))add({field:3,card:"red"},task.name);
const stack=add({field:3,card:"green",stack:true},"Move forward","Turn right","Read launch color","Climb","Hover");
for(const op of ["pair","takeoff","land","close"])assert.equal(stack.split("drone."+op+"()").length,2);
assert(stack.indexOf("get_front_color")<stack.indexOf("takeoff"));
assert(stack.indexOf("takeoff")<stack.indexOf("move_forward")&&stack.indexOf("move_upward")<stack.indexOf("land()"));
const custom=pyStart+'# My work\ndrone.takeoff()\nfor n in range(2):\n    drone.hover(1)\ndrone.land()\ndrone.close()\n';
assert.equal(addTask(custom,tasks({field:3}).find(t=>t.name==="Climb")),custom.replace("drone.land()", 'drone.move_upward(20, "cm")\ndrone.land()'));
for(const slot of [0,1,2])for(const startDegrees of [0,35,90,180,270,345]){
 const opts={field:4,slot,startDegrees};
 add({...opts,goal:"green"},"Green keyhole");
 add({...opts,goal:"red"},"Under the red arch")
}
let last,job,count=0,prints=[],loaded;
const timer=setTimeout(()=>{throw Error("Timeout in "+job?.name)},90000);
function next(){
 if(!jobs.length){
   clearTimeout(timer);console.log("PASS",count,"CPython setups, single tasks and combinations");return
 }
 count++;prints=[];last=null;loaded=false;job=jobs.shift();self.onmessage({data:job})
}
global.postMessage=data=>{
 if(data.kind==="ready")next();
 if(data.kind==="failed")throw Error(data.message);
 if(data.kind==="batch"){
   for(const f of data.frames)if(f.state){last=f;loaded||=f.load>=0}else prints.push(f.text);
   const at=last?.t||0;
   setImmediate(()=>self.onmessage({data:{...preset,kind:"progress",t:at}}));
 }
 if(data.kind==="end"){
   const s=last.state;
   const detail=job.name+" "+JSON.stringify([job.slot,job.startDegrees,s.p.x,s.p.y,s.count,s.hits,prints,data.error]);
   assert(!data.error,detail);
   assert.equal(s.stage,s.pick?"locked":"ready",detail);
   if(!job.names.length||job.ground)assert(!s.launches&&!loaded&&!s.count,detail);
   if(job.pickup)assert(loaded&&!s.count&&!s.hits&&prints.includes("True"),detail);
   if(job.goal)assert(s.counts[job.goal]===1&&s.hits===0&&s.counts.cube===0,detail);
   if(job.gate)assert(s.count===1&&s.hits===0,detail);
   if(job.stack)assert(s.launches===1&&s.landings===1&&prints.includes("green"),detail);
   setImmediate(next)
 }
};
Function("loadPyodide",fs.readFileSync(path.join(files,"lab-worker.js"),"utf8"))(options=>loadPyodide({...options,indexURL:path.join(files,"python")+"/"}));
self.onmessage({data:{kind:"load"}});
