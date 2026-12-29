// Run all field presets, lesson prompts and standalone programs with CPython.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const files=path.resolve(__dirname,fs.existsSync(path.join(__dirname,"dist"))?"dist":"../dist/flight-lab");
const load=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const {VirtualRadio,lessons,sampleFor,labSamples,followsHeading}=Function(["flight","school","skills","edu","pick-core","link","examples"].map(s=>load(s+".js")).join("\n")+"\nreturn {VirtualRadio,lessons,sampleFor,labSamples,followsHeading}")();
const preset={field:0,mode:"practice",lesson:-1,phase:1,module:0,view:0,card:"",buttons:0,sticks:[0,0,0,0]};
const {loadPyodide}=require(path.join(files,"python","pyodide.js"));
global.self=global;
global.location=new URL("file://"+files+"/lab-worker.js");
global.importScripts=()=>{};
const jobs=[];
function add(opts,i){
 const test={...preset,...opts};
 const s=new VirtualRadio(test).s;
 jobs.push({...test,kind:"run",name:(s.guide?.name||s.field.name)+" "+labSamples[i][0],code:sampleFor(i,s)})
}
for(let field=0;field<=4;field++)add({field},0);
for(const side of [0,1])for(const module of [0,1])add({field:6,mode:"pickSkills",side,module},0);
lessons.forEach((g,lesson)=>{
 const opts={mode:"lesson",field:g.field,lesson};
 if(!g.sensorLesson)return add(opts,0);
 const colors=["red","green","blue"];
 for(const card of colors)for(const backCard of (g.sensorLesson==="dispatch"?colors.filter(c=>c!==card):[""])){
   add({...opts,card,backCard,requireWin:true},0);
   jobs.at(-1).name+=" "+card+" "+backCard
 }
});
for(let i=1;i<labSamples.length;i++)add({field:3,card:"red"},i);
for(const lesson of [6,7]){
 add({field:2,mode:"lesson",lesson},0);
 const job=jobs.at(-1);job.requireWin=true;
 job.name+=" full payload";
 job.code=job.code.replace('drone.land()',`assert drone.sim_loaded()
drone.move_forward(12, "m", 1.2)
drone.sim_drop()
drone.hover(0.8)
drone.land()`)
}
for(const slot of [0,1,2])for(const startDegrees of [0,35,90,180,270,345]){
 add({field:4,slot,startDegrees,checkStart:true},0);
 jobs.at(-1).name+=" "+slot+" "+startDegrees;
 const before=jobs.at(-1).code,other=new VirtualRadio({...preset,field:4,slot,startDegrees:(startDegrees+17)%360}).s;
 assert(followsHeading(before,other));assert(!followsHeading(before+"# student edit",other));
}
let last,job,count=0,prints=[],fails=0;
const timer=setTimeout(()=>{throw Error("Timeout in "+job?.name)},70000);
function next(){
 if(!jobs.length){
   clearTimeout(timer);assert.equal(fails,0);
   console.log("PASS",count,"CPython starter programs");return
 }
 count++;prints=[];last=null;job=jobs.shift();self.onmessage({data:job})
}
global.postMessage=data=>{
 if(data.kind==="ready")next();
 if(data.kind==="failed")throw Error(data.message);
 if(data.kind==="batch"){
   for(const f of data.frames)if(f.state)last=f;else prints.push(f.text);
   const at=last?.t||0;
   setImmediate(()=>self.onmessage({data:{...preset,kind:"progress",t:at}}));
 }
 if(data.kind==="end"){
   const s=last.state;
   if(s.sensorLesson==="route"){
     assert.equal(s.launches,job.card==="blue"?0:1);
     assert.equal(s.count,job.card==="green"?1:0);
     assert(Math.abs(s.p.x-({green:3.5,red:-3.5,blue:0})[job.card])<.1)
   }else if(s.sensorLesson)assert(prints.join("").includes("Touchdown ['"+(job.backCard||job.card)+"', '"+(job.backCard||job.card)+"']"),job.name+" "+prints.join("")+" "+data.error);
   console.log(job.name, data.error||"",s.stage,s.step,s.count,s.success||"-",prints.slice(-1).join("").slice(0,64));
   if(job.checkStart)assert(s.slot===job.slot&&s.startDegrees===job.startDegrees&&s.count===1&&s.hits===0,job.name+" "+JSON.stringify([s.count,s.hits,data.error]));
   if(s.pick)assert(s.count===1&&s.landed&&s.hits===0&&s.done,JSON.stringify([job.side,job.module,s.hits,s.count,s.p,data.error,prints]));
   if(data.error||s.stage!==(s.pick?"locked":"ready")||((job.requireWin||[0,1,8,9,12].includes(job.lesson))&&!s.success))fails++;
   setImmediate(next)
 }
};
Function("loadPyodide",fs.readFileSync(path.join(files,"lab-worker.js"),"utf8"))(options=>loadPyodide({...options,indexURL:path.join(files,"python")+"/"}));
self.onmessage({data:{kind:"load"}});
