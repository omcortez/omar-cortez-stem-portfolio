// Field launcher and competition preflight.
let pickConfig={module:0,side:0,system:"?"};
function cardArt(key){
 const unit=(x,y,r,color)=>'<g transform="translate('+x+' '+y+') scale('+r+')"><path stroke="#9ab7cb" stroke-width="6" d="M-17 -13L17 13M-17 13L17 -13"/>'+[-17,17].flatMap(u=>[-13,13].map(v=>'<circle cx="'+u+'" cy="'+v+'" r="10" fill="#0c1c32" stroke="'+color+'" stroke-width="2.5"/><circle cx="'+u+'" cy="'+v+'" r="4" fill="'+color+'"/>')).join("")+'<path fill="#f6fbff" d="M0 -22L9 -10V13L0 18L-9 13V-10Z"/><path fill="'+color+'" d="M0 -15L6 -6H-6Z"/></g>';
 const cool="#59f5d8",blue="#58aaff",red="#ff6270",amber="#ffc161";
 const hoop=(x,y,r,col)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="5"/>';
 let art="";
 if(key==="swarm")art=[[34,54],[64,35],[95,16],[126,35],[156,54]].map(([x,y],i)=>unit(x,y,.49,[cool,blue,"#b49dff",blue,cool][i])).join("");
 if(key==="skills")art=hoop(58,40,27,red)+hoop(118,39,17,amber)+hoop(151,39,11,cool)+unit(72,43,.77,cool);
 if(key==="teamwork")art=unit(48,24,.73,red)+unit(142,24,.73,blue)+'<path d="M22 57H168" stroke="#648298" stroke-width="3"/>'+[57,82,108,133].map((x,i)=>'<circle cx="'+x+'" cy="53" r="8" fill="'+(i<2?red:blue)+'"/>').join("");
 if(key==="pick-teamwork")art=unit(48,24,.76,red)+unit(142,24,.76,blue)+'<path d="M48 41V50M142 41V51" stroke="#ebf5f9" stroke-width="2"/><rect x="38" y="49" width="20" height="16" rx="3" fill="'+red+'"/>'+hoop(142,57,8,blue);
 if(key==="pick-skills")art='<path d="M56 66V13M36 66H76" stroke="#6799ce" stroke-width="5"/>'+hoop(55,43,15,blue)+unit(117,21,.72,cool)+'<path d="M117 37V53q0 6 7 1" stroke="#ffffff" stroke-width="2" fill="none"/>'+hoop(115,56,11,red);
 if(key==="pick-color")art=[red,cool,blue].map((color,i)=>'<path fill="'+color+'" d="M'+(19+i*53)+' 49l24 -12 24 12-24 12Z"/>').join("")+unit(96,20,.66,cool);
 return '<svg viewBox="0 0 190 76" aria-hidden="true">'+art+'</svg>'
}
function pickCards(){
 const items=[
   ["teamwork","Fast Track","Teamwork","Two pilots · 1:30"],["skills","Fast Track","Skills","Pilot or Python"],["swarm","Python","Swarm Lab","2 to 10 drones"],
   ["pick-teamwork","Pick & Drop","Teamwork","AI partner · 3:00"],["pick-skills","Pick & Drop","Skills","Pilot or Python · 1:30"],["pick-color","Color sensors","Color routes","If / elif / else"]
 ];
 return '<div class="fieldTiles">'+items.map(([key,series,name,detail])=>button(key,cardArt(key)+'<span>'+series+'</span><b>'+name+'</b><small>'+detail+'</small>',"activityTile")).join("")+'</div>'
}
function openPick(key){
 const team=key==="teamwork";
 pickConfig={module:0,side:0,system:team?"?":"A"};
 setProgramMode(key==="auto",6,team?"pickTeam":"pickSkills",-1);
 menu("pickSetup")
}
function pickGuide(){
 return 'Start on '+sim.home.label+'. Choose the module in the mission panel before pressing Run. '+(sim.module?'Lower with <code>drone.set_hook(hold)</code> and release with <code>drone.set_hook(drop)</code>.':'Use <code>drone.set_magnet(boost)</code> and <code>drone.set_magnet(off)</code>.')+' Use <code>drone.sim_loaded()</code> to check the load. The match lasts 90 seconds. Land and let the program finish for an early stop. X and Y are from launch. For a launch-relative waypoint, subtract 84.2 cm from the listed Z, then divide all coordinates by 100.'
}
function pickRules(s){
 const column=pickSystems.indexOf(s.system)+1;
 const row=(u,j)=>'<tr>'+u.map((k,i)=>'<td class="'+(i===column?"selectedRate":"")+'">'+k+'</td>').join("")+'</tr>';
 return '<details class="pickBook"><summary>Scoring table and rules · v1.2</summary>'+
 '<table><thead>'+row(["Action",...pickSystems])+'</thead><tbody>'+pickPoints.map(row).join("")+'</tbody></table>'+
 '<p><b>Teamwork</b> · Two drones share a score for 3 minutes. Random draws a system before launch. Choose a letter to practice a specific system. <b>Skills</b> · One pilot or a Python program, 90 seconds, System A.</p>'+
 '<p><b>Delivery</b> · White matches both colors. Thread a ball over the pole or drop it partly below a funnel rim. Rest cargo on a cargo platform or scored cargo. At the buzzer, loose objects settle before scoring. Each occupied goal earns one bonus. There are seven goals.</p>'+
 '<p><b>Flight</b> · Pass through all four rings in order, either direction, without touching the floor. Two passes count per match. Land with four feet on a clear launch platform and no load. Start landing before time runs out. Each landing paired with a tunnel pass earns an obstacle bonus.</p>'+
 '<p><b>Recovery</b> · Land and lock before handling. Reposition on a launch platform. A carried object leaves play on recovery. The first joint lock pauses Teamwork for up to 60 seconds. Skills has no timeout. The Finish button serves as your declared stop signal after locking on a platform. Remaining whole seconds break ties only.</p>'+
 '<p>Classroom simulation · Manual v1.2, SC1–13, GG11–12 and DSC5–8. One load at a time. Pickups, stacking, contact and the partner route are approximations.</p></details>'
}
function pickSetup(){
 const s=sim;
 const title=s.pickTeam?"Teamwork":"Skills",team=s.pickTeam;
 const side=pickConfig.side,mod=pickConfig.module;
 const desc=team?"Your AI partner launches from the opposite platform with the other module. You share one score.":"Fly one drone. Choose Pilot for controls or Python to run your code. Both use System A.";
 frame("Pick & Drop · "+title,
   '<div class="pickIntro"><div><canvas id="pickPlan" width="560" height="560" aria-label="Pick and Drop field plan"></canvas></div><div>'+
   '<div class="eyebrow">'+(team?"2 DRONES · 3:00":"1 DRONE · 1:30")+'</div><p>'+desc+'</p>'+
   (team?"":options([["pdPilot","Pilot",!programMode],["pdAuto","Python",programMode]]))+
   box("Start platform")+options([["pdRed","Red · left",!side],["pdBlue","Blue · right",side]])+
   box("Payload module")+options([["pdMagnet",I("magnet")+" Magnet",!mod],["pdHook",I("motor")+" Hook",mod]])+
   '<p class="pdBrief">'+(mod?"Lower the hook over an orbit ball. Deliver to a pole, tower or the shared drop zone.":"Activate the magnet above a flat plate. Deliver cargo to a platform on the middle row.")+'</p></div></div>'+
   (team?box("Scoring system · "+s.system)+options(["?",...pickSystems].map(k=>["pdRate"+k,k==="?"?"Random":k,pickConfig.system===k])):"")+
   actions(button("pdReady",programMode?"Open Python":"Enter field","primary"),button("fields","All fields"))+
   '<p class="soft">'+(programMode?"Run starts the countdown. Choose Examples → Level starter to reload the route.":"Power on, then Take off starts the countdown. G toggles your module. F releases. Use C for Down view.")+'</p>'+pickRules(s));
 pickMap($("pickPlan"),s,true)
}
function savePickScore(){
 const key=(programMode?"py.":"")+sim.mode+"."+sim.system;
 saved[key]=Math.max(saved[key]||0,sim.score);
 try{localStorage.setItem("owlflight.scores.v1",JSON.stringify(saved))}catch{}
}
function pickBreakdown(s){
 const r=pickTally(s);
 return '<div class="result"><div>System '+s.system+'<strong>'+r.total+' pts</strong></div><div>Goals<strong>'+r.n[7]+' / 7</strong></div><div>Passes<strong>'+r.n[8]+' / 2</strong></div><div>Landed<strong>'+r.n[9]+'</strong></div></div>'+
 '<table class="pdCounts">'+r.n.map((n,i)=>n?'<tr><td>'+pickPoints[i][0]+'</td><td>× '+n+'</td><td>'+r.pts[i]+' pts</td></tr>':"").join("")+'</table>'+
 (s.done&&!s.pickTeam?'<p>Skills stop time · '+s.stopTime+' s</p>':"")
}
let panelSignature="";
function updatePickPanel(){
 const s=sim;
 const sig=[s.score,s.count,s.passes,s.stage,s.done,s.buddy?.active,Math.ceil(s.timeout||s.limit-s.time)].join();
 if(sig===panelSignature)return;
 panelSignature=sig;
 const el=$("pdLive");
 if(!el)return;
 if(el.dataset.state!==s.stage+!!s.buddy?.active+s.done){
   const wasOpen=content.querySelector(".pickBook")?.open;
   pickMenu(s.done&&!programMode?"result":"pickScore");
   if(wasOpen)content.querySelector(".pickBook").open=true
 }else el.innerHTML=livePickScore(s)
}
function livePickScore(s){
 return (!s.done?'<div class="eyebrow">'+(s.timeout?"Team timeout · ":"Time left · ")+formatTime(s.timeout||s.limit-s.time)+'</div>':"")+pickBreakdown(s)
}
function pickMenu(name){
 const s=sim;
 if(name==="pickSetup"){pickSetup();return true}
 if(name==="map"){
   frame("Field plan",'<canvas id="bigMap" width="600" height="600"></canvas><p>You are teal. The gold arrow marks your teammate. The four gold bars form the ring tunnel.</p>'+actions(button("close","Return to field","primary")),true);
   pickMap($("bigMap"),s,true);return true
 }
 if(name==="result"||name==="pickScore"){
   const locked=s.stage==="locked"&&!s.buddy?.active,canFinish=!s.active&&locked&&s.started&&(s.pickTeam||pickLanded(s));
   const mode=s.pickTeam?"Teamwork":programMode?"Autonomous Skills":"Piloting Skills";
   frame(mode+(s.done?" · Final":" · Live"),
     '<div id="pdLive" data-state="'+s.stage+!!s.buddy?.active+s.done+'">'+livePickScore(s)+'</div>'+
     (s.done?actions(button("pdReplay","Fly again","primary"),button("fields","All fields")):
     actions(button("close","Return to field","primary"),button("map","Field plan")))+
     (!s.done&&!programMode&&s.started?(
       s.active?"<p>Land, then lock to recover or finish.</p>":
       s.stage!=="locked"?actions(button("lock","Lock propellers")):
       !locked?"<p>Waiting for your partner to return and lock.</p>":
       (canFinish?actions(button("pdFinish","Finish now","primary")):"")+
       actions(button("pdRecover","Recover on "+s.home.color),...(!s.pickTeam?[button("pdOther","Other platform")]:[]),button("pdSwap","Recover with "+(s.module?"magnet":"hook")))):"")+
     (s.pickTeam?'<p class="soft">Partner · '+s.buddy.deliveries+' drops · '+(s.buddy.active?"flying":s.buddy.stage)+'</p>':"")+
     pickRules(s));
   return true
 }
 if(name==="gear"){
   const m=s.module,edit=!s.started&&!programWorker;
   frame("Flight settings",box("Payload module")+(edit?options([["pdMagnet","Magnet",!m],["pdHook","Hook",m]]):'<p>'+(m?"Hook":"Magnet")+' fitted. Recover under propeller lock to change.</p>')+
   box("Flight speed")+options([["precise","S1 Precision",s.slow],["normal","S2 Normal",!s.slow&&!s.fast],["sport","S3 Sport",s.fast]])+
   box("Steering")+options([["relative","Nose relative",!s.headless],["headless","Headless",s.headless]])+
   actions(button("close","Return","primary"),button("pdScore","Score & rules"))+
   (edit?actions(button("pickSetupMenu","Match setup")):""),true);
   return true
 }
 if(name==="pause"&&s.started&&!s.done){page="pickScore";return pickMenu("pickScore")}
 return false
}
function refreshPick(){
 const s=sim,team=s.pickTeam;
 setText("eventMode",(team?"Teamwork":programMode?"Autonomous":"Skills")+" · "+("System "+s.system));
 setText("progressText",s.count+"/7");setText("modLabel",s.module?"Hook":"Magnet");
 $("mission").classList.add("lesson");
 $("mission").title=s.started?"View score, recovery and rules":"Match setup and rules";
 $("quickStart").hidden=s.started||s.active||s.stage==="locked"||!!skillStart;
 $("hook").hidden=!s.active||!!s.load;
 $("drop").hidden=!s.load||!s.active;
 html("hook",(s.module?(s.hook?"Raise hook":"Lower hook"):(s.magnetOn?"Magnet off":"Magnet on"))+(device<3?" <kbd>"+["G","LB","↑"][device]+"</kbd>":""));
 $("finish").hidden=!s.started||s.active||!!skillStart;
 html("finish",s.stage==="locked"?"Score & reset":"Lock");
 const t=s.target;
 const msg=[s.load?(s.load.color+" "+(s.load.ball?"ball":"cargo")+" attached"):s.active?(s.module?"Hook":"Magnet")+(s.engaged?" on":" off"):"",
  s.active&&t&&t.i!=null?Math.round(distance(s.p,t)*100)+" cm away":"",s.headless?"Headless":"",team&&s.started?"P2 · "+s.buddy.deliveries+" drops":"",s.started?s.passes+"/2 passes":""].filter(Boolean).join(" · ");
 $("cargoState").hidden=!msg;setText("cargoState",msg);
 if(programMode){setText("progressText",s.score+" pts");if(!s.started){setText("eventTitle",s.module?"Hook mission":"Magnet mission");setText("detail","Run starts the countdown. Select here for setup.")}}
 if(s.timeout){setText("timerLabel","TIMEOUT");setText("timer",formatTime(s.timeout))}
 if(s.stage==="locked"&&s.started&&!pickPads.some(g=>pickInside(s.p,g)&&Math.abs(s.p.z-g.z-s.restHeight)<.01)){
   $("finish").hidden=true;html("go","Recover drone")
 }
 if(s.stage==="ready"&&!s.started&&!skillStart)html("go",I("take")+"Start & lift"+(device===0?" <kbd>T</kbd>":""))
}
function pickAction(a){
 if(a==="pick-teamwork"||a==="pick-skills"){openPick(a.slice(5));return true}
 if(a==="pick-color"){setProgramMode(true,3,"lesson",24);return true}
 if(!sim.pick)return false;
 if(!programMode&&sim.started&&sim.stage==="locked"&&["go","power","powerSlow"].includes(a)&&!pickPads.some(g=>pickInside(sim.p,g)&&Math.abs(sim.p.z-g.z-sim.restHeight)<.01)){menu("pickScore");return true}
 if(a==="pdReplay"){setProgramMode(programMode,6,sim.mode,-1);menu("pickSetup");return true}
 if(a==="mission"||a==="pdScore"||a==="pickSetupMenu"){menu(sim.started||programWorker?"pickScore":"pickSetup");return true}
 if(a==="pdReady"){closeMenu();return true}
 if(a==="pdAuto"||a==="pdPilot"||a==="pdRed"||a==="pdBlue"||a==="pdMagnet"||a==="pdHook"||a.startsWith("pdRate")){
   if(programWorker||sim.started)return true;
   const gear=page==="gear";
   if(a.startsWith("pdRate"))pickConfig.system=a.at(-1);
   if(a==="pdRed"||a==="pdBlue")pickConfig.side=Number(a==="pdBlue");
   if(a==="pdMagnet"||a==="pdHook")pickConfig.module=Number(a==="pdHook");
   const current=sim.system,shuffle=sim.shuffle;
   setProgramMode(a==="pdAuto"||a!=="pdPilot"&&programMode,6,sim.mode,-1);
   if(shuffle&&sim.pickTeam&&!a.startsWith("pdRate"))sim.system=current;
   menu(gear?"gear":"pickSetup");return true
 }
 if(a==="pdFinish"){if(sim.stage==="locked"&&!sim.buddy?.active&&(sim.pickTeam||pickLanded(sim))){sim.end(true);remember();menu("result")}return true}
 if(["pdRecover","pdOther","pdSwap"].includes(a)){
   sim.recover(a==="pdOther"?1-sim.side:sim.side,a==="pdSwap"?1-sim.module:sim.module);
   closeMenu();return true
 }
 if(a==="finish"&&!programMode){
   if(sim.stage==="locked")menu("pickScore");else sim.action("lock");
   dirty=true;refresh();return true
 }
 if(skillStart&&["arm","power","land","go","take","lock"].includes(a))return true;
 if(!programMode&&!sim.started&&sim.stage==="ready"&&(a==="take"||a==="go")){
   beginCount(()=>sim.action("take"));return true
 }
 if(programMode&&["magnet","motor"].includes(a))return true;
 if(!programMode&&!sim.started&&["magnet","motor","left","right"].includes(a)){
   pickConfig.module=Number(a==="motor"||a==="right");
   sim.selectModule(pickConfig.module);dirty=true;refresh();return true
 }
 return false
}
