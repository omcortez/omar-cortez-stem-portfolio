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
 loadingDraft=false
}
function replaceSource(code){
 if(code===undefined){logText("No earlier program for this level.");return}
 backupDrafts.set(draftKey,sourceText());writeSource(code);storeDraft();showPane("code");
 statusLab("Ready");logText("Loaded. File > Restore previous brings back your last program.")
}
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
 const key="owlflight.py.v1."+(sim.pick?"pick."+sim.module+"."+sim.side:sim.sensorLesson?"grounded."+sim.sensorLesson:sim.guide?"lesson."+sim.lesson:sim.index+"."+(sim.from||1));
 if(key!==draftKey){
   storeDraft();draftKey=key;
   let code=localDrafts.get(key);
   if(code==null)try{code=localStorage.getItem(key)}catch{autoSave=false}
   $("colorTile").value=$("backTile").value="";$("backRow").hidden=true;
   writeSource(code??(sim.swarm?swarmSample(0):activityStarter(sim)));showPane("code")
 }
 if(sim.skills&&followsHeading(sourceText(),sim)&&sourceText()!==activityStarter(sim)){
   writeSource(activityStarter(sim));storeDraft()
 }
 prepEducation(sim,flightOptions());
 $("runLog").textContent="";
 logText((sim.guide?.name||sim.field.name)+" · "+(autoSave?"Draft saved on this browser.":"Use File > Save .py to keep your work."));
 if(sim.swarm)logText("Run dims the stage. Select a drone number to see its sensors.");
 else if(sim.sensorLesson)logText("Run the example, or try Examples > Student challenge. New tile keeps your code.");
 else logText(sim.skills?"Start · "+(sim.from===1?laneNames[sim.slot]:"Phase "+sim.from)+" · "+deg3(sim.startPad.yaw)+". Open Guide for coordinates.":"Run starts at the launch pad. Open Guide for coordinates.");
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
   if(n==="challenge"&&sim.sensorLesson)return replaceSource(colorStarter(sim,true));
   if(n!=="")replaceSource(sim.swarm?swarmSample(+n):sampleFor(Number(n),sim))
 };
 $("programFiles").onchange=e=>{
   const cmd=e.target.value;e.target.value="";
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
