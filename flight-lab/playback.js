// Each buzzer uses its own oscillator. No USB or hardware flight path.
let soundOn=true,speaker=null,programWorker=null,runSession=null;
const voices=Array(20).fill(null);
function initSound(){
 if(!soundOn)return;
 try{
   if(!speaker)speaker=new (window.AudioContext||window.webkitAudioContext)();
   speaker.resume().catch(()=>{})
 }catch{setText("audioToggle","No audio")}
}
function playNote(channel,hz){
 const old=voices[channel];
 if(old?.hz===hz)return;
 if(old){
   const t=speaker.currentTime;old.g.gain.cancelScheduledValues(t);old.g.gain.setTargetAtTime(0,t,.004);
   old.o.stop(t+.025);voices[channel]=null
 }
 if(!hz||!speaker||!soundOn||dialog.open||document.hidden)return;
 const o=speaker.createOscillator(),g=speaker.createGain(),t=speaker.currentTime;
 o.type=channel%2?"triangle":"square";o.frequency.value=hz;
 g.gain.value=0;g.gain.linearRampToValueAtTime((channel%2?.072:.031)/(sim.swarm?Math.sqrt(sim.fleet.length):1),t+.007);
 o.connect(g).connect(speaker.destination);o.start();voices[channel]={hz,o,g}
}
function muteNotes(){voices.forEach((v,k)=>{if(v)playNote(k,0)})}
function flightOptions(){
 return {pads:sim.pads,side:sim.side,system:sim.system,field:sim.index,mode:sim.mode,spot:sim.autonomous?{x:sim.home.x,y:sim.home.y}:null,lesson:sim.lesson,module:sim.module,phase:sim.from||1,slot:sim.slot,startDegrees:sim.startDegrees,headless:sim.headless,
   slow:sim.slow,fast:sim.fast,station:sim.stationMode,card:sim.sensorLesson?sim.card:$("colorTile").value,backCard:sim.sensorLesson?sim.backCard:$("backTile").value,view,
   sticks:axes(),buttons:buttonBits()}
}
function stopRun(){
 if((sim.autonomous||sim.pick)&&skillStart)clearCount();
 if(programWorker)programWorker.terminate();
 programWorker=null;runSession=null;muteNotes();
 const btn=$("runCode");btn.innerHTML="<span>▶</span> Run";btn.classList.remove("running");
 $("samples").disabled=$("programFiles").disabled=$("colorTile").disabled=$("backTile").disabled=false;
 if(editor)editor.setOption("readOnly",false);else $("pythonSource").readOnly=false;
 dirty=true
}
function endRun(err,line){
 const t=runSession?.t||0;
 stopRun();
 if(err){
   if(sim.swarm&&document.body.classList.contains("showStage"))act("showStage");
   toggleConsole(true);statusLab(line?"Line "+line:"Check console",true);
   logText((line?"Line "+line+" · ":"")+err);
   if(line&&editor){showPane("code");editor.setCursor(line-1,0);editor.scrollIntoView({line:line-1,ch:0},40)}
 }else{
   const label=sim.guide&&sim.success?"Lesson complete":sim.done&&!sim.success?"Time expired":"Finished";
   statusLab(label+" · "+t.toFixed(1)+" s");
   if(sim.swarm)logText(label+" · "+sim.fleet.length+" drones · "+t.toFixed(1)+" s");
   else logText(label+" · "+(sim.guide?sim.step+"/"+sim.total+" steps":sim.score+" pts")+" · "+sim.hits+" hits")
   if(sim.sensorLesson&&!sim.success)logText("Next step · "+sim.hint[0]+". "+programTip(sim,sim.hint[1]))
 }
 if(sim.autonomous){
   if(sim.done)return completeAuto(!!sim.success);
   if(needsPlacement)logText("Reset drone to reposition. Run again from the same spot for a quick reset.");
 }else if(sim.done)remember();
 if(sim.pick&&!err)logText("System A · "+sim.score+" pts · "+sim.count+" goals · "+sim.passes+" passes. Open the mission panel for the breakdown.");
 refresh();updateSensors()
}
function runOrStop(){
 if(!programMode)return;
 if(sim.autonomous){
   if(!syncAutoClock()||sim.done)return newAutoPrompt();
   if(programWorker)return placeDrone();
 }
 if(programWorker){
   const cam=view;stopRun();goField(sim.index,sim.mode,sim.lesson,sim.from);view=cam;
   statusLab("Stopped");$("runLog").textContent="Flight stopped. Back at the launch pad.\n";return
 }
 if(!sourceText().trim()){statusLab("Enter Python first",true);return}
 if(wideEditor)changeWidth();
 $("runCode").focus();initSound();storeDraft();
 if(sim.autonomous&&needsPlacement)resetAuto();
 const opts={...flightOptions(),kind:"run",code:sourceText()};
 if(!sim.autonomous)goField(sim.index,sim.mode,sim.lesson,sim.from);
 view=opts.view;prepEducation(sim,opts);
 toggleConsole(true);$("runLog").textContent="";
 if(location.protocol==="file:")return endRun("Open the hosted site or serve this folder over localhost to run Python.");
 statusLab("Loading Python…");
 $("runCode").innerHTML="<span>■</span> Stop";$("runCode").classList.add("running");
 $("samples").disabled=$("programFiles").disabled=$("colorTile").disabled=$("backTile").disabled=true;
 if(editor)editor.setOption("readOnly",true);else $("pythonSource").readOnly=true;
 try{
   const w=programWorker=new Worker("lab-worker.js?v=pick1");
   const run=runSession={t:0,lightStart:performance.now(),acked:-1,queue:[],tones:[0,0],workerView:view,loading:true,idle:0};
   w.onerror=e=>{if(programWorker===w)endRun(e.message||"Python failed to start. Reload the site and try Run again.")};
   w.onmessage=({data})=>{
     if(w!==programWorker)return;
     if(data.kind==="failed")return endRun(data.message);
     if(data.kind==="ready"){
       const launch=()=>{
         if(w!==programWorker)return;
         if(sim.autonomous){
           if(!syncAutoClock())return;
           if(autoStart===null)autoStart=performance.now();
           sim.started=needsPlacement=true;
           if(!legalStrip(sim.p))sim.openRun=true;
           opts.record=sim.record();
           logText((sim.eligible?"Match":sim.limit?"Open practice":"Practice")+" · "+autoTime()+" · "+sim.score+" pts")
         }
         run.loading=false;run.idle=0;w.postMessage(opts);statusLab("Running")
       };
       if((sim.autonomous||sim.pick)&&!sim.started)beginCount(launch);
       else launch();
       return
     }
     if(data.kind==="batch")run.queue.push(...data.frames);
     if(data.kind==="end")run.queue.push(data);
   };
   w.postMessage({kind:"load"})
 }catch(e){endRun(e.message)}
}
function playTimeline(elapsed){
 const r=runSession;
 if(!r)return;
 if(!r.queue.length){
   r.idle+=elapsed;
   if(r.idle>(r.loading?75:12))return endRun(r.loading?"Python took too long to load. Reload and try again.":"No flight progress for 12 seconds. Check your loop and add time.sleep(0.05).");
 }else{
   r.idle=0;
   r.t=Math.min(r.queue.at(-1).t,r.t+Math.min(elapsed,.2));
   while(r.queue.length&&r.queue[0].t<=r.t+1e-6){
     const f=r.queue.shift();
     if(f.kind==="end")return endRun(f.error,f.line);
     if(f.confirm&&sim.swarm){
       page="swConfirm";frame("Swarm connected","<p>Check the formation, then start the program.</p>"+actions(button("close","Start swarm","primary")),true);
       content.querySelector("button").focus();return
     }
     if(f.fleet){
       sim.started=true;sim.time=f.t;sim.near=f.near;
       f.fleet.forEach((v,i)=>Object.assign(sim.fleet[i],v));
       r.tones=f.tones;dirty=true;continue
     }
     if(f.text!==undefined){logText(f.text);continue}
     const station=sim.stationMode,elapsedMatch=sim.time;
     Object.assign(sim,f.state);
     if(sim.autonomous&&sim.limit)sim.time=elapsedMatch;
     if(sim.autonomous)soloTape?.capture(sim);
     if(sim.autonomous&&sim.done)return completeAuto(!!sim.success);
     sim.load=sim.cargo[f.load]||null;
     if(sim.skills&&station!==sim.stationMode)sim.setStation(station);
     if(sim.cameraMode!==r.workerView){view=sim.cameraMode;r.workerView=view}
     r.tones=f.tones;dirty=true
   }
   statusLab("Running · "+r.t.toFixed(1)+" s")
 }
 r.tones.forEach((hz,i)=>playNote(i,hz));
 if(!r.loading&&(r.t-r.acked>.025||(!r.queue.length&&r.t!==r.acked))){
   r.acked=r.t;
   programWorker.postMessage({kind:"progress",t:r.t,sticks:axes(),buttons:buttonBits()})
 }
}
