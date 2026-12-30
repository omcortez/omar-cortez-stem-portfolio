// Store one draft per lesson or field. Switching modes resets flight state only.
let programMode=false,editor=null,draftKey="",loadingDraft=false;
let activePane="code",wideEditor=false,autoSave=true;
const localDrafts=new Map(),backupDrafts=new Map();
const sourceText=()=>editor?editor.getValue():$("pythonSource").value;
function storeDraft(){
 if(!draftKey||loadingDraft)return;
 const code=sourceText();localDrafts.set(draftKey,code);
 try{localStorage.setItem(draftKey,code)}catch{autoSave=false}
}
function writeSource(code){
 loadingDraft=true;
 if(editor){editor.setValue(code);editor.clearHistory();editor.scrollTo(0,0)}
 else $("pythonSource").value=code;
 if(code===pyStart){
   if(editor)editor.setCursor(editor.lastLine(),0);
   else $("pythonSource").setSelectionRange(code.length,code.length)
 }
 loadingDraft=false
}
function replaceSource(code){
 if(code===undefined){logText("No earlier program for this level.");return}
 backupDrafts.set(draftKey,sourceText());writeSource(code);storeDraft();showPane("code");
 statusLab("Ready");logText("Loaded. File > Restore previous brings back your last program.")
}

function configureExamples(){
 const menu=$("samples");
 menu.length=1;
 if(sim.swarm){
   swarmSnippets.forEach(([name],i)=>menu.add(new Option(name,i)));
   return
 }
 if(!programMode)return;
 let group;
 for(const [i,t] of taskExamples(sim).entries()){
   if(group?.label!==t.group){
     group=document.createElement("optgroup");group.label=t.group;menu.append(group)
   }
   group.append(new Option(t.name,String(i)))
 }
}
function previewTask(task){
 if(!task||programWorker)return;
 const old=sourceText(),fresh=!old.trim()||old.trim()===pyStart.trim();
 page="example";
 const note=task.air?"Flight examples share one takeoff and landing.":"Ground commands go before takeoff.";
 frame(task.name,'<p id="taskTip"></p><pre class="taskCode"></pre><p class="soft">'+note+'</p>'+
   '<div class="actions">'+(fresh?'':'<button class="secondary" id="tryAlone">Use alone</button>')+
   '<button class="primary" id="addTask">Add to code</button></div>',true);
 $("taskTip").textContent=task.tip;
 content.querySelector(".taskCode").textContent=task.code;
 function insert(alone){
   const code=addTask(alone?pyStart:old,task);
   closeMenu();replaceSource(code);
   const pos=code.lastIndexOf(task.code)+task.code.length;
   if(editor){editor.setCursor(editor.posFromIndex(pos));editor.focus()}
   else{$("pythonSource").focus();$("pythonSource").setSelectionRange(pos,pos)}
 }
 $("addTask").onclick=()=>insert(false);
 if(!fresh)$("tryAlone").onclick=()=>insert(true)
}
function readDraft(key){
 if(localDrafts.has(key))return localDrafts.get(key);
 try{
   const current=localStorage.getItem(key);
   if(current!=null)return current;
   const old=localStorage.getItem(key.replace("owlflight.py.v2.","owlflight.py.v1."));
   if(old!=null&&!wasDemo(old))return old
 }catch{autoSave=false}
 return pyStart
}
// v1 autosaved even an untouched demo on leaving a level. Recognize those
// exact templates by length and checksum. Keep the original v1 storage intact.
// Fingerprints refer to the defaults at 4cc8263, including both launch pads.
function wasDemo(code){
 if(!code||!code.startsWith("from codrone_edu."))return false;
 const found=code.match(/^# Launch heading (\d+) degrees\./m);
 if(found){
   const d=+found[1],r=d*PI/180;
   const cmd="drone.move_distance("+(cos(r)*.7).toFixed(4)+", "+(sin(r)*.7).toFixed(4)+", 0, 0.45)";
   code=code.replace(cmd,"<launch vector>").replace(found[0],"# Launch heading N degrees.")
 }
 let hash=0;
 for(let i=0;i<code.length;i++)hash=(Math.imul(hash,31)+code.charCodeAt(i))>>>0;
 const key=code.length+"-"+hash.toString(36);
 return demoIDs.has(key)
}
const demoIDs=new Set([
 "311-1vxd2ol","348-4wiqi2","374-12iy8nn","438-eleefz","395-cobxa1","381-v82c2x",
 "416-7x7tg","448-1mqbt80","418-i01dez","424-1pc040p","400-19kx3og","357-okfra4",
 "405-har88f","377-t5mrjk","362-1x1wnhm","377-13r56mp","365-1ma08ec","374-1dgmtrg",
 "396-1khhboy","378-1i8h2ot","394-m8rh8","751-1bkiu57","626-1opux6i","350-qkmceo",
 "354-1y3s0cj","389-yt485z","848-1ke745k","843-2foi2e","845-4pdld3","840-1jbtemx",
 "416-notosa","454-i7kdns","375-1h6wvz3","435-9k1j7u","368-egd6wi","455-i4txu6",
 "452-1bcn67l"
]);
function logText(value){
 const out=$("runLog"),nearEnd=out.scrollHeight-out.clientHeight-out.scrollTop<22;
 out.append(document.createTextNode(String(value)+"\n"));
 while(out.childNodes.length>380)out.firstChild.remove();
 if(nearEnd)out.scrollTop=out.scrollHeight
}
function statusLab(value,error=false){
 setText("runStatus",value);$("runStatus").classList.toggle("problem",error)
}
function toggleConsole(open){
 $("showLog").setAttribute("aria-expanded",String(open));
 $("runLog").hidden=!open;editor?.refresh()
}
function configureLab(){
 document.body.classList.toggle("pickLab",!!sim.pick);
 configureSwarm();
 configureTile();
 configureExamples();
 $("matchTools").hidden=!sim.autonomous;
 const timedAuto=sim.autonomous&&sim.limit,clockBtn=document.querySelector('#bar [data-do="pause"]');
 clockBtn.title=timedAuto?"Match clock and score (Esc)":"Pause (Esc)";
 clockBtn.setAttribute("aria-label",timedAuto?"Match clock and score":"Pause flight");
 clockBtn.innerHTML=I(timedAuto?"clock":"pause");
 const restartBtn=document.querySelector('#bar [data-do="reset"]');
 restartBtn.title=sim.autonomous?"New match":"Restart flight";
 restartBtn.setAttribute("aria-label",restartBtn.title);
 if(programWorker)stopRun();
 if(!programMode){
   sim.origin={...sim.p};sim.airtime=0;sim.launches=0;sim.landings=0;return
 }
 const key="owlflight.py.v2."+(sim.pick?"pick."+sim.module+"."+sim.side:sim.sensorLesson?"grounded."+sim.sensorLesson:sim.guide?"lesson."+sim.lesson:sim.index+"."+(sim.from||1));
 if(key!==draftKey){
   storeDraft();draftKey=key;
   $("colorTile").value=$("backTile").value="";$("backRow").hidden=true;
   writeSource(readDraft(key));showPane("code")
 }
 prepEducation(sim,flightOptions());
 $("runLog").textContent="";
 logText((sim.guide?.name||sim.field.name)+" · "+(autoSave?"Draft saved on this browser.":"Use File > Save .py to keep your work."));
 if(sim.swarm)logText("Drone() controls drone 0. Choose Examples > Blank swarm for the group, or try First formation.");
 else if(sim.sensorLesson)logText("Start with a ground reading in Examples. New tile keeps your code.");
 else logText(sim.skills?"Start · "+(sim.from===1?laneNames[sim.slot]:"Phase "+sim.from)+" · "+deg3(sim.startPad.yaw)+". Open Guide for coordinates.":"Run starts at the launch pad. Open Guide for coordinates.");
 if(!sim.swarm&&!sim.sensorLesson)logText("Add one task at a time from Examples. File > New program starts fresh.");
 if(sim.autonomous)logText(sim.limit?"Press Run to start 3:00. Reset drone keeps the clock running and saves completed tasks.":"Untimed autonomous practice. Reset drone to choose any clear spot.");
 statusLab("Ready");renderGuide();updateSensors();dirty=true
}
function setProgramMode(on,f=sim.index,m=sim.mode,l=sim.lesson,phase=1){
 if(f===6&&on)m="pickSkills";
 const same=f===sim.index&&l===sim.lesson,cam=view;
 storeDraft();stopRun();programMode=on;
 document.body.classList.toggle("program",on);
 document.body.classList.remove("dash","wideCode");
 wideEditor=false;$("wideEditor").setAttribute("aria-label","Expand workspace");
 $("studio").hidden=!on;$("sensorStrip").hidden=!on;
 $("pilotMode").setAttribute("aria-pressed",String(!on));$("programMode").setAttribute("aria-pressed",String(on));
 $("instruments").setAttribute("aria-pressed","false");
 goField(f,m,l,phase);
 if(same&&availableViews().includes(cam))view=cam;
 showPane(on?"code":"data");fit();refresh();editor?.refresh()
}
function showPane(pane){
 activePane=pane;
 for(const id of ["code","data","guide"]){
   $(id+"Pane").hidden=id!==pane;$(id+"Tab").setAttribute("aria-pressed",String(id===pane));
 }
 if(pane==="code")editor?.refresh();
 if(pane==="data")updateSensors();
 if(pane==="guide")renderGuide()
}
function toggleDash(){
 if(programMode){showPane(activePane==="data"?"code":"data");return}
 const open=$("studio").hidden;
 $("studio").hidden=!open;document.body.classList.toggle("dash",open);
 $("instruments").setAttribute("aria-pressed",String(open));if(open)showPane("data");fit()
}
function changeWidth(){
 wideEditor=!wideEditor;document.body.classList.toggle("wideCode",wideEditor);
 $("wideEditor").setAttribute("aria-label",wideEditor?"Shrink workspace":"Expand workspace");
 $("wideEditor").title=wideEditor?"Shrink workspace":"Expand workspace";
 $("wideEditor").innerHTML=I(wideEditor?"small":"expand");fit();editor?.refresh()
}
function initStudio(){
 if(window.CodeMirror){
   editor=CodeMirror.fromTextArea($("pythonSource"),{
     mode:{name:"python",version:3},theme:"owl",tabSize:4,indentUnit:4,lineNumbers:true,
     indentWithTabs:false,matchBrackets:true,autoCloseBrackets:true,lineWrapping:true,
     screenReaderLabel:"Python program",extraKeys:{Tab(cm){if(cm.somethingSelected())cm.indentSelection("add");else cm.replaceSelection("    ","end")},"Shift-Tab":"indentLess","Ctrl-Enter":runOrStop,"Cmd-Enter":runOrStop}
   });
   editor.on("change",storeDraft);
   new ResizeObserver(()=>editor.refresh()).observe($("editorMount"))
 }else{
   $("pythonSource").oninput=storeDraft;
   $("pythonSource").onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();runOrStop()}}
 }
 for(const x of Object.keys(palette))if(x!=="Unknown")for(const k of ["colorTile","backTile"])$(k).add(new Option(x,x));

 $("samples").onchange=e=>{
   const n=e.target.value;e.target.value="";
   if(n===""||programWorker)return;
   if(sim.swarm)replaceSource(swarmSample(+n));
   else previewTask(taskExamples(sim)[+n])
 };
 $("programFiles").onchange=e=>{
   const cmd=e.target.value;e.target.value="";
   if(cmd==="new"&&sourceText()!==pyStart)return replaceSource(pyStart);
   if(cmd==="save"){
     const a=document.createElement("a");
     a.href=URL.createObjectURL(new Blob([sourceText()],{type:"text/plain;charset=utf-8"}));
     a.download="owl-"+(sim.guide?"lesson-"+flightNumber(sim.lesson):sim.field.name.toLowerCase().replaceAll(" ","-"))+".py";
     a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
   }
   if(cmd==="open")$("importPy").click();
   if(cmd==="undo")replaceSource(backupDrafts.get(draftKey))
 };
 $("importPy").onchange=async e=>{
   const f=e.target.files[0];e.target.value="";
   if(!f)return;
   if(f.size>200000||!f.name.toLowerCase().endsWith(".py"))return logText("Open a .py file smaller than 200 KB.");
   try{replaceSource(await f.text())}catch{logText("Unable to read this file.")}
 };
 $("colorTile").onchange=$("backTile").onchange=()=>{
   sim.card=$("colorTile").value;sim.backCard=$("backTile").value;$("backRow").hidden=!sim.card;dirty=true;updateSensors()
 };
 $("pilotMode").onclick=()=>{if(sim.swarm)return setProgramMode(false,0,"practice",-1);if(programMode)setProgramMode(false,sim.index,sim.mode,sim.lesson,sim.from)};
 $("programMode").onclick=()=>{if(!programMode)setProgramMode(true,sim.index,sim.skills?"timed":sim.mode,sim.lesson,sim.skills?1:sim.from)};
 $("instruments").onclick=$("exitData").onclick=toggleDash;
 $("wideEditor").onclick=changeWidth;
 for(const name of ["code","data","guide"])$(name+"Tab").onclick=()=>showPane(name);
 $("runCode").onclick=runOrStop;
 $("clearLog").onclick=()=>{$("runLog").textContent=""};
 $("showLog").onclick=()=>toggleConsole($("runLog").hidden);
 $("sensorStrip").onclick=toggleDash;
 $("audioToggle").onclick=()=>{
   soundOn=!soundOn;$("audioToggle").setAttribute("aria-pressed",String(soundOn));
   setText("audioToggle",soundOn?"Sound on":"Muted");$("audioToggle").title=soundOn?"Mute buzzer":"Turn sound on";
   if(soundOn)initSound();else muteNotes()
 };
 document.addEventListener("visibilitychange",()=>{if(document.hidden)muteNotes()});
 configureLab()
}
