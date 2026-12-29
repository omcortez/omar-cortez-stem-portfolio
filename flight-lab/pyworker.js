// This worker belongs to one run. It has no connection to the USB transport.
// CPython calls the virtual radio synchronously. Chrome can yield for live input.
// On engines without JSPI the same bounded timeline plays from buffered frames.
let radio,played=0,wake,lines=0,lastLog=0,pending=[],lastBatch=0;
const flush=()=>{
 if(!pending.length)return;
 postMessage({kind:"batch",frames:pending});
 lastBatch=radio.now();pending=[];
};
function capture(){
 const f=radio.frame();
 // Snapshot mutable state now, before the next control step modifies it.
 pending.push(structuredClone(f));
 if(radio.now()-lastBatch>=.059||pending.length>=7)flush()
}
function output(value){
 if(!radio||lines>900)return;
 if(++lines===901)value="Console capped at 900 lines. Reduce printing inside loops.";
 pending.push({t:radio.now(),text:String(value).slice(0,1024)});
 if(pending.length>=8)flush()
}
self.eduCommand=(op,args)=>{
 if(op==="fleetPause"&&self.swarmMode){
   pending.push({t:radio.now(),confirm:true});flush();return "null"
 }
 try{return JSON.stringify(radio.call(op,JSON.parse(args)))}
 catch(e){return "!"+e.message}
};
self.eduPauseNeeded=()=>radio.now()-played>.13;
self.eduPause=()=>{flush();return new Promise(resolve=>{wake=resolve})};
const baseURL=new URL("python/",self.location.href).href;
async function runtime(){
 importScripts(baseURL+"pyodide.js");
 const py=await loadPyodide({indexURL:baseURL,stdout:output,stderr:output,fullStdLib:false});
 self.eduPID=PID_SOURCE;
 await py.runPythonAsync(API_SOURCE);
 return py;
}
function setInput(data){
 if(self.swarmMode)radio.input(data.buttons,data.sticks);
 else{radio.s.buttons=data.buttons;radio.s.sticks=data.sticks}
}
let ready;
async function run(opts){
 const py=await ready;
 self.swarmMode=opts.field===SWARM_FIELD;
 radio=self.swarmMode?new SwarmRadio(opts,capture):new VirtualRadio(opts,capture);
 radio.log=output;setInput(opts);
 capture();flush();
 py.globals.set("_student_code",opts.code);
 const result=JSON.parse(await py.runPythonAsync("_run_flight(_student_code)"));
 if(radio.s?.pick&&radio.s.done){result.error=null;output("Time up. Scoring the field at 90 seconds.")}
 if(!result.error&&radio.s?.objective==="stay")radio.s.stayPut();
 if(!self.swarmMode&&radio.s.autonomous){
   // Keep rendering a hard landing if the student's last command struck a gate.
   while(radio.s.stage==="falling"&&!radio.s.done&&radio.step<radio.max)radio.tick();
   if(radio.s.stage==="flipped")output("Flipped after impact. Use Reset drone to continue.");
 }
 if(self.swarmMode){
   try{radio.finish()}catch(e){if(!result.error)result.error=e.message}
 }else if(radio.s.active&&!radio.s.done&&radio.step<29980){
   output("Simulator landing. Add drone.land() before closing.");
   try{radio.land()}catch(e){if(!result.error)result.error=e.message}
 }
 if(radio.s?.pick&&!radio.s.done&&!result.error){
   // Program completion serves as the declared stop signal after a valid landing.
   if(!radio.s.active)radio.s.action("lock");
   radio.s.end(true);
 }
 // Ending one Python file leaves the skills match open for further resets.
 radio.tones=[0,0];capture();flush();
 postMessage({kind:"end",t:radio.now(),...result})
}
const failure=e=>postMessage({kind:"failed",message:String(e.message||e).slice(-630)});
self.onmessage=({data})=>{
 if(data.kind==="load"&&!ready){
   ready=runtime();ready.then(()=>postMessage({kind:"ready"}),failure);
 }else if(data.kind==="run")run(data).catch(failure);
 else if(data.kind==="progress"&&radio){
   played=data.t;setInput(data);
   if(wake&&radio.now()-played<.095){const accept=wake;wake=null;accept()}
 }
}
