// The wall clock belongs to the match. Python workers are disposable per launch.
// A reset transfers only the points already shown, never buffered future motion.
let autoStart=null,needsPlacement=false,placeDraft;
const resetCount=n=>n+" reset"+(n===1?"":"s");
const autoTime=()=>formatTime(sim.limit?Math.max(0,sim.limit-sim.time):sim.time);
function syncAutoClock(){
 if(!sim.autonomous||sim.done)return false;
 if(autoStart!==null&&sim.limit){
   sim.time=clamp((performance.now()-autoStart)/1000,0,sim.limit);
   if(sim.time>=sim.limit){completeAuto(false);return false}
 }
 return true
}
function completeAuto(early){
 stopRun();autoStart=null;sim.finish(early);
 if(!early&&sim.limit)sim.time=sim.limit;
 saveSkillsReplay();skillCues();remember();statusLab(early?"Match finished":"Time expired");
 logText("Final score · "+sim.score+" pts · "+resetCount(sim.resets));
 refresh();updateSensors();scoreAuto()
}
function autoHud(){
 $("phaseAlert").hidden=true;
 html("progress",Array.from({length:sim.total},(_,i)=>'<b class="'+(i<sim.count?"ok":"")+'"></b>').join(""));
 $("endAuto").disabled=!sim.started&&!sim.done;
 $("placeDrone").disabled=sim.done;
 setText("endAuto",sim.done?"New match":"Finish");
 $("placeDrone").title=programWorker?"Stop Python and reposition. Keep time and earned tasks.":"Choose position and heading";
 if(!programWorker){
   const label=sim.done?"New match":needsPlacement?"Reset + Run":"Run";
   if($("runCode").textContent.trim()!=="▶ "+label)$("runCode").innerHTML="<span>▶</span> "+label;
 }
}
function autoTable(s){
 const row=(name,rule,unit,n,pts)=>'<tr><td>'+name+'<small>'+rule+'</small></td><td>'+unit+'</td>'+
   (s?'<td>'+n+'</td><td>'+pts+'</td>':'<td>'+n+'</td>')+'</tr>';
 return '<table class="matchTable"><thead><tr><th>Task</th><th>Points</th>'+(s?'<th>Earned</th><th>Total</th>':'<th>Limit</th>')+'</tr></thead><tbody>'+
   row("Takeoff","Once per match",5,s?Number(s.lifted)+" / 1":1,s?.lifted?5:0)+
   autoKeys.map(k=>{
     const [name,pts,rule]=autoTasks[k],n=s?.counts[k]||0;
     return row(name,rule,pts,s?n+" / 2":2,n*pts)
   }).join("")+row("Final landing","Pad / cube / bullseye","5 / 10 / 15",s?Number(s.landing>0)+" / 1":1,s?.landing)+
   '</tbody></table>'
}
function matchReadout(){
 return '<div class="matchReadout"><span><b id="rtClock">'+autoTime()+'</b> '+(sim.limit?"left":"elapsed")+'</span><span id="rtPoints">'+sim.score+' pts</span><span id="rtResets">'+resetCount(sim.resets)+'</span></div>'
}
function refreshMatchDialog(){
 if(!$("rtClock"))return;
 setText("rtClock",autoTime());setText("rtPoints",sim.score+" pts");
 if($("rtTable")&&$("rtTable").dataset.score!==String(sim.score)){
   $("rtTable").innerHTML=autoTable(sim);$("rtTable").dataset.score=String(sim.score)
 }
}
function scoreAuto(){
 if(!sim.autonomous)return;
 page="scoreAuto";
 const timed=sim.limit>0,top=best("autonomous4");
 const kind=sim.eligible?"Autonomous skills":timed?"Open practice":"Untimed practice";
 frame(sim.done?"Final score · "+sim.score+" pts":"Autonomous scorecard",
   matchReadout()+box(kind)+(sim.done?
     '<p>'+(sim.eligible?"Device best · "+(top||0)+" pts":"Practice scores stay separate from match bests.")+'</p>'+
     replayLink()+actions(button("close","Review code"),button("restart","New match","primary")):
     '<p>'+(timed?sim.started?"The clock keeps running during edits and resets. ":"Press Run to start the 3-minute clock. ":"")+
     'Tasks count in any order. A reset or another task breaks the spiral sequence. Only the last landing counts.</p>'+
     actions(button("close","Back to code","primary"),button("placeDrone","Reset drone"),sim.started?button("endAuto","Finish"):""))+
   '<div id="rtTable" data-score="'+sim.score+'">'+autoTable(sim)+'</div>'+
   '<p class="soft">Maximum '+autoMax+' points. A reset keeps earned tasks and clears landing points. Contacts carry no point penalty.</p>',true)
}
function newAutoPrompt(){
 if(sim.done||!sim.started)return goField(4,sim.mode,-1,sim.from);
 page="newAuto";
 frame("Start a new match?",matchReadout()+'<p>New match clears your time and points. Use Reset drone to reposition and keep this score.</p>'+
   actions(button("close","Cancel"),button("placeDrone","Reset drone"),button("restart","New match","primary")),true)
}
function resetAuto(placement){
 const s=sim,record=s.record(),prefs=flightOptions();
 if(needsPlacement)record.resets++;
 const params={...prefs,record,...placement};
 stopRun();needsPlacement=false;
 sim=prepEducation(new AutonomousFlight(s.mode,s.from,params),params);
 if(record.started)soloTape?.capture(sim,true,true);
 last=performance.now();dirty=true;
 if(placement&&followsHeading(sourceText(),s)&&sourceText()!==activityStarter(sim)){
   writeSource(activityStarter(sim));storeDraft()
 }
 renderGuide();refresh();updateSensors();statusLab("Ready");
 if(placement||record.started)logText("Launch · "+deg3(sim.p.yaw)+" · "+resetCount(record.resets)+" · "+sim.score+" pts")
}
function matchAction(a){
 if(a==="showPilot"||a==="showAuto"){skillsMenu(a==="showAuto");return true}
 if(["startPilot","practicePilot","startAuto","practiceAuto"].includes(a)){
   const on=a.endsWith("Auto"),mode=a.startsWith("start")?"timed":"practice";
   if(on===programMode)goField(4,mode);else setProgramMode(on,4,mode,-1);
   return true
 }
 if(!sim.autonomous)return false;
 if(a==="placeDrone"||a==="start"){placeDrone();return true}
 if(a==="scoreAuto"){scoreAuto();return true}
 if(a==="endAuto"){
   if(sim.done){newAutoPrompt();return true}
   if(!sim.started)return true;
   page="endAuto";frame("Finish this match?",matchReadout()+
     '<p>Finish locks your current points and stops Python. Only a completed landing earns landing points.</p>'+
     actions(button("close","Keep going"),button("acceptAuto","Finish match","primary")),true);
   return true
 }
 if(a==="acceptAuto"&&page==="endAuto"){if(syncAutoClock())completeAuto(true);return true}
 if(page==="place"&&a!=="close"){placementAction(a);return true}
 return false
}

// Local coordinates start at the southwest corner of the first mat, in feet.
function placeDrone(){
 if(!syncAutoClock())return;
 if(needsPlacement||programWorker)resetAuto();
 clearKeys();page="place";
 const x=sim.home.x-SX,y=sim.home.y-SY;
 placeDraft={x,y,deg:sim.startDegrees,wide:x< -2||x>13||y< -1||y>17};
 frame("Reset drone",matchReadout()+
   '<p class="resetIntro">Tap or drag to a clear spot. '+(sim.limit?(sim.started?"The timer stays on.":"The timer starts on Run."):"Practice has no time limit.")+'</p>'+
   '<div class="placeLayout"><div><canvas id="placeMap" width="660" height="700" tabindex="0" aria-label="Field map. Arrow keys move the drone one inch. North is up."></canvas>'+
   '<div class="mapCaption"><b>↑ North</b>'+button("zoomRoom","Full room","",'id="zoomRoom"')+'</div></div>'+
   '<div class="positionForm">'+box("Starting strip")+
   options(laneNames.map((n,i)=>["placeLane-"+i,n,false]))+
   '<div class="coordPair">'+["East","North"].map((d,i)=>'<label>'+d+' (ft)<input type="number" step="0.01" id="place'+(i?"Y":"X")+'"></label>').join("")+'</div>'+
   '<small>Measured from the mat’s southwest corner.</small>'+
   '<div class="bearingLine"><label for="placeHead">Heading</label><output id="placeDegree"></output></div>'+
   '<input type="range" min="0" max="359" id="placeHead" step="1">'+
   options(["N","E","S","W"].map((n,i)=>["face-"+(i*90),n,false]))+
   '<div id="eligibility" role="status"></div></div></div>'+
   actions(button("close",sim.started?"Keep last spot":"Cancel"),button("confirmSpot","Place drone","primary",'id="confirmSpot"')));
 const map=$("placeMap");
 function pick(e){
   const b=map.getBoundingClientRect(),{cx,cy,zoom}=map.project;
   placeDraft.x=clamp(cx+((e.clientX-b.left)*map.width/b.width-330)/zoom,-skillField.w-SX+eduReach,skillField.w-SX-eduReach);
   placeDraft.y=clamp(cy-((e.clientY-b.top)*map.height/b.height-350)/zoom,eduReach-SY,skillField.d-SY-eduReach);
   drawPlacement()
 }
 map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);pick(e)};
 map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))pick(e)};
 map.onkeydown=e=>{
   const a={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
   if(!a)return;
   e.preventDefault();e.stopPropagation();
   placeDraft.x+=a[0]/12;placeDraft.y+=a[1]/12;drawPlacement()
 };
 $("placeHead").oninput=e=>{placeDraft.deg=Number(e.target.value);drawPlacement()};
 for(const axis of ["X","Y"])$("place"+axis).oninput=e=>{
   placeDraft[axis.toLowerCase()]=e.target.valueAsNumber;
   drawPlacement(true)
 };
 drawPlacement()
}
function placementPoint(){
 const {x,y,deg}=placeDraft;
 return {...at(x,y,halfHeight),yaw:deg*PI/180}
}
function placementAction(a){
 const [kind,num]=a.split("-"),d=placeDraft;
 if(kind==="placeLane"){d.x=(Number(num)+.5)*3.5/3;d.y=.5;d.wide=false}
 else if(kind==="face")d.deg=Number(num);
 else if(a==="zoomRoom")d.wide=!d.wide;
 else if(a==="confirmSpot"){
   const p=placementPoint();
   if(!clearPlacement(p)||!syncAutoClock())return;
   const slot=clamp(Math.floor(d.x*3/3.5),0,2);
   resetAuto({spot:{x:p.x,y:p.y},slot,startDegrees:d.deg});
   closeMenu();statusLab("Placed · "+deg3(p.yaw));return
 }else return;
 drawPlacement()
}
function drawPlacement(typing=false){
 const d=placeDraft,p=placementPoint(),valid=clearPlacement(p),legal=legalStrip(p);
 if(!typing){$("placeX").value=Number.isFinite(d.x)?d.x.toFixed(2):"";$("placeY").value=Number.isFinite(d.y)?d.y.toFixed(2):""}
 $("placeHead").value=d.deg;setText("placeDegree",deg3(p.yaw)+" · "+windNames[Math.round(d.deg/45)%8]);
 for(const b of document.querySelectorAll(".positionForm button")){
   const [k,n]=b.dataset.do.split("-");
   const on=k==="face"?Number(n)===d.deg:Math.abs(d.x-(Number(n)+.5)*3.5/3)<.01&&Math.abs(d.y-.5)<.01;
   b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))
 }
 $("confirmSpot").disabled=!valid;
 const good=legal&&sim.eligible;
 $("eligibility").className=valid?good?"legal":"open":"invalid";
 setText("eligibility",!valid?"Pick clear floor away from posts, cubes and walls.":good?"Match start · Inside the 42 × 12 in strip.":sim.limit&&!sim.openRun?"Free placement · Running here keeps time and points as practice.":"Practice · Choose any clear floor position.");
 const map=$("placeMap"),c=map.getContext("2d");
 const zoom=d.wide?23:36,cx=d.wide?-SX:5.5,cy=8;
 map.project={cx,cy,zoom};setText("zoomRoom",d.wide?"Zoom to mats":"Full room");
 const X=x=>330+(x-cx)*zoom,Y=y=>350-(y-cy)*zoom;
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(X(x),Y(y+h),w*zoom,h*zoom)};
 const line=(x1,y1,x2,y2,col,w=2)=>{
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(X(x1),Y(y1));c.lineTo(X(x2),Y(y2));c.stroke()
 };
 const text=(x,y,str,col="#e0edf8")=>{
   c.fillStyle=col;c.font="600 23px system-ui";c.textAlign="center";c.fillText(str,X(x),Y(y)+8)
 };
 c.fillStyle="#081623";c.fillRect(0,0,660,700);
 rect(-13-SX,-SY,26,28,"#112539");
 rect(-2,0,2,16,"#15456c");rect(0,0,3.5,16,"#204462");rect(3.5,12.5,8,3.5,"#204462");
 for(let i=-8;i<=23;i++){line(i,-6,i,22,"#88b5db26");line(-8,i,19,i,"#88b5db26")}
 rect(0,0,3.5,1,"#129178");text(4.95,.5,"Start","#73ffe1");
 for(const g of soloGates){
   const x=g.x-SX,y=g.y-SY,dx=cos(g.a)*g.r,dy=-sin(g.a)*g.r;
   line(x-dx,y-dy,x+dx,y+dy,g.color,7)
 }
 for(const [o,label] of [[course.pad,"#ef6969"],[course.tube,"#ffa94e"]]){
   c.beginPath();c.arc(X(o.x-SX),Y(o.y-SY),zoom*(o.r||1.25),0,TAU);c.strokeStyle=label;c.lineWidth=6;c.stroke()
 }
 for(const o of soloCubes)rect(o.x-SX-o.b,o.y-SY-o.b,2*o.b,2*o.b,o.color);
 for(const o of poles)rect(o.x-SX-.11,o.y-SY-.11,.22,.22,"#e1eef9");
 if(!d.wide){
   text(6.3,2,"Red arch");text(5.8,6,"Green");text(5.6,8.7,"Cube");text(2,16.8,"Spiral");
   text(7,16.8,"Yellow");text(10.3,16.8,"Tunnel");text(4.5,11,"Blue arch")
 }
 if(!Number.isFinite(d.x+d.y)||Math.abs(d.x)>28||Math.abs(d.y)>28)return;
 c.save();c.translate(X(d.x),Y(d.y));c.rotate(p.yaw);
 const tint=valid?"#5effde":"#ff887a";
 c.fillStyle="#061421ed";c.strokeStyle=tint;c.lineWidth=4;c.beginPath();c.arc(0,0,22,0,TAU);c.fill();c.stroke();
 c.beginPath();c.moveTo(0,-16);c.lineTo(12,12);c.lineTo(0,7);c.lineTo(-12,12);c.closePath();c.fillStyle=tint;c.fill();
 c.setLineDash([7,6]);c.beginPath();c.moveTo(0,-28);c.lineTo(0,-102);c.stroke();c.restore()
}
