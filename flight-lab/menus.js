function button(key,label,cls="secondary",attrs=""){return '<button class="'+cls+'" data-do="'+key+'" '+attrs+'>'+label+'</button>'}
function choice(key,ico,name,body,on=false,n=""){
 const mark=ico?I(ico):'<span class="num">'+n+'</span>';
 return button(key,mark+'<span class="copy"><b>'+name+'</b><small>'+body+'</small></span>'+I(on?"check":"next"),"choice"+(on?" on":""));
}
function list(els){return '<div class="stack">'+els.join("")+'</div>'}
function box(s){return '<div class="eyebrow">'+s+'</div>'}
function options(arr){return '<div class="options">'+arr.map(([a,b,c])=>button(a,b,c?"on":"",'aria-pressed="'+!!c+'"')).join("")+'</div>'}
function actions(...btns){return '<div class="actions">'+btns.join("")+'</div>'}
function frame(name,markup,narrow=false){
 if(programMode)muteNotes();
 setText("dialogName",name);dialog.classList.toggle("narrow",narrow);content.innerHTML=markup;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;dialog.querySelector(".head button").hidden=page==="result";
 if(page==="result")content.querySelector("button")?.focus();
}
function closeMenu(){
 if(!programMode&&(page==="result"||sim.done)){menu("result");return}
 dialog.close();page="";clearKeys();dirty=true;last=performance.now();accumulator=0;
}
function goField(f,m="practice",l=-1,phase=1){
 const keepSpeed=!sim.guide&&l<0&&programMode===!!sim.programMode,level=sim.speedLevel;
 const station=sim.stationMode,headless=sim.headless&&!sim.guide;
 autoStart=null;needsPlacement=false;
 resetSkillsSession();
 const mod=sim.module,Course=programMode?AutonomousFlight:SkillsRound;
 sim=f===6?new PickFlight(m,pickConfig.module,pickConfig):f===SWARM_FIELD?swarmStage(swarmPads):f===4?new Course(m,phase,startChoices[m==="timed"?1:phase]):l>=0?new SchoolFlight(l,mod):new Flight(f,m,l,mod);fps=0;batch=0;frames=0;
 if(sim.skills&&station)sim.setStation(station);
 if(!sim.guide)sim.headless=headless;
 if(keepSpeed)sim.setSpeed(level);
 view=sim.pick?3:sim.skills||educationPilot?4:sim.sensorLesson?3:0;page="";clean=false;document.body.classList.remove("clean");$("showHUD").hidden=true;
 configureLab();
 closeMenu();fieldMode=sim.guide?"practice":sim.mode;camera.resize();dirty=true;refresh()
}
function progressKey(){return sim.autonomous?"autonomous4":sim.guide?"lesson"+sim.lesson:sim.mode+sim.index}
function best(key){if(programMode)key="py."+key;return Number.isFinite(saved[key])?saved[key]:null}
function remember(){
 if(sim.pick){savePickScore();return}
 if(sim.skills&&sim.mode==="practice"||sim.autonomous&&!sim.eligible)return;
 let id=progressKey(),old=best(id);if(programMode)id="py."+id;
 if(sim.mode==="timed")saved[id]=Math.max(old||0,sim.score);
 else if(sim.success)saved[id]=Math.min(old??Infinity,sim.time);
 try{localStorage.setItem("owlflight.scores.v1",JSON.stringify(saved))}catch{}
}
function liveInput(){
 if(page!=="controls"||!$("live"))return;
 const coords=axes().map(v=>v.toFixed(1)).join("   /   ");
 let m="";
 if(device===1)m=gamepad?"Gamepad detected. Sticks  "+coords:"Press a button on a connected Xbox controller.";
 else if(device===2)m=edu.stickAt&&performance.now()-edu.stickAt<450?"CoDrone connected. Sticks  "+coords:edu.stickAt?"Stick data stopped. Check the USB cable.":usbText;
 else if(device===3)m="Use both circles to steer. Drag up on the right to fly forward.";
 else m="Hold an arrow key to move. Release it to brake and hover.";
 setText("live",m);
}
function controlsPage(){
 const head=["Action",...names.slice(0,3)];
 const table='<table><thead><tr>'+head.map((s,i)=>'<th class="'+(i===device+1?"on":"")+'">'+s+'</th>').join("")+'</tr></thead><tbody>'+commands.map(row=>"<tr>"+row.map((s,i)=>'<td class="'+(i===device+1?"on":"")+'">'+s+'</td>').join("")+"</tr>").join("")+"</tbody></table>";
 frame("Controls",options(names.map((n,i)=>["input-"+i,I(deviceIcons[i])+n,i===device]))+
 (device===2?'<p>Leave the physical drone off. Connect its controller by USB and choose the controller in Chrome. School device policies might restrict this connection.</p>'+button("usb",edu.port?"Disconnect USB":"Connect CoDrone EDU","secondary"):"")+
 '<div id="live" role="status"></div>'+actions(button("applyInput","Use "+names[device],"primary"),button("gear","Flight settings"))+
 box("Quick Start · Pilot mode")+'<p class="quickGuide">Move both sticks down and inward <b>↘ &nbsp; ↙</b> until the propellers spin. Center the right stick and raise the left stick to climb. On a keyboard, press Q then hold W. Press Q again on the ground to stop the motors.</p>'+
 '<p class="quickGuide">Tap L1 or press M for S1 (30%), S2 (70%) or S3 (100%). Hold L1 for 3 seconds for regular takeoff or landing.</p>'+box("Button map")+table+'<p class="soft">Left stick controls yaw and altitude. Right stick controls roll and pitch. The physical controller’s power switch stays reserved for the device. Keyboard shortcuts are available with any input.</p>');
 liveInput();
}
function fieldsPage(){
 let pref=fieldMode==="timed"?"Score 100 per objective and 50 for returning home. Each contact costs 10 points. Finish before time runs out.":fieldMode==="free"?"Practice without a finish line. Explore each field at your own pace.":"Complete each objective in order and land on H to finish. The clock starts at takeoff.";
 frame("Choose a field",pickCards()+box("Training fields")+options(Object.entries(modes).map(([k,v])=>["mode-"+k,v,k===fieldMode]))+"<p>"+pref+'</p><div class="grid">'+fields.map((f,i)=>{
   let b=best(fieldMode+i);
   return button("field-"+i,'<canvas aria-hidden="true" id="thumb'+i+'"></canvas><span class="copy"><b>'+f.name+'</b><small>'+f.desc+'</small>'+(b!=null?'<small>Best here · '+(fieldMode==="timed"?b+" pts":formatTime(b))+'</small>':"")+'</span>',"choice field"+(sim.index===i&&fieldMode===sim.mode?" on":""))
 }).join("")+'</div>'+""+'<p class="soft">Choosing a field starts a new flight. Your best results stay in this browser.</p>');
 fields.forEach((_,i)=>{
   const v=new Camera($("thumb"+i)),s=new Flight(i);
   s.p.z=1.4;v.paint(s,0,false);
 });
}
function cameraMenu(){
 const pilotText=sim.skills?(sim.stationMode?"Watch from a fixed spot on the blue strip.":"Walk with the drone until the end of the blue strip."):"Stay in one spot and turn to watch the drone.";
 const descriptions=["Follow the drone from behind.","Look through the forward camera.","Look straight down for pickup and landing.","Follow from farther back.",pilotText,"Follow the drone looking north along the mat, even when it turns."];
 const row=i=>choice("view-"+i,"camera",views[i],descriptions[i],view===i);
 const stations=sim.skills?
   box("Pilot position on the blue strip")+'<div class="positions">'+options([[0,"Walk with drone"],[3,"Near start"],[7,"Middle"],[13,"Near spiral"]].map(([i,name])=>["station-"+i,name,view===4&&(sim.stationMode||0)===i]))+'</div>':
   '<div class="pilotChoices">'+row(4)+options(pilotSpots.map((name,i)=>["spot-"+i,name,view===4&&camera.pilotSpot===i]))+'</div>';
 frame("Camera",stations+list(availableViews().filter(i=>sim.skills||i!==4).map(row))+
   actions(button("aim","Reticle "+(reticle?"on":"off")),button("hide","Hide instruments")),true)
}
function menu(name){
 clearKeys();page=name;
 if(sim.pick&&pickMenu(name))return;
 switch(name){
 case "controls":controlsPage();break;
 case "fields":fieldMode=sim.guide||sim.swarm||sim.pick?"practice":sim.mode;fieldsPage();break;
 case "lessons":lessonMenu();break;
 case "skills":skillsMenu();break;
 case "views":cameraMenu();break;
 case "gear":
  frame("Flight settings",(sim.skills?'<p>Use S1 near hoops and cubes. A hard hit drops the drone. After an upright landing, take off again. A flip requires '+(sim.autonomous?'Reset drone':'a new flight')+'. Timed runs beep during the final 10 seconds.</p>':box("Payload module")+'<p>Change modules on the ground. Use Freight Yard for cargo practice.</p>'+
  list([choice("magnet","magnet","Magnet","Automatic pickup while hovering low.",!sim.module),choice("motor","motor","Motorized hook","Extend to collect, raise to carry, drop to release.",!!sim.module)])+
  "")+box("Flight speed · "+sim.percent+"%")+options([["precise","S1 Precision",sim.slow],["normal","S2 Normal",!sim.slow&&!sim.fast],["sport","S3 Sport",sim.fast]])+
  (!sim.guide?box("Steering")+options([["relative","Nose relative",!sim.headless],["headless","Headless",sim.headless]])+
  '<p class="steeringHelp">'+(sim.headless?'Forward stays at your takeoff heading ('+deg3(sim.active?sim.launchHeading:sim.p.yaw)+') even after you turn. Each takeoff sets a new heading.':'Forward follows the nose. Choose Headless to keep forward aligned with the takeoff direction.')+'</p>':"")+
  (allowSetup()&&!sim.done?actions(button("start",(sim.autonomous?"Reset drone · ":"Start setup · ")+deg3(sim.startDegrees*PI/180))):"")+
  (sim.skills?actions(button("timerSound","Timer sounds · "+(skillSounds?"On":"Off"),"secondary",'aria-pressed="'+skillSounds+'"')):"")+
  actions(button("lock",sim.stage==="locked"?"Power on":"Lock propellers"),button("preflight","Preflight check"))+
  actions(button("telemetry",extra?"Fewer readings":"More readings"),button("close","Done","primary"))+
  (sim.index!==2?actions(button("yard","Start cargo practice in Freight Yard")):""),true);break;
 case "preflight":
  frame("Preflight check",list([
    choice("controls",deviceIcons[device],names[device],device===1?(gamepad?"Gamepad detected":"Waiting for gamepad"):device===2?(edu.stickAt&&performance.now()-edu.stickAt<450?"Receiving stick data":"Waiting for USB data"):"Review your controls and center the sticks."),
    choice("gear","settings",sim.module?"Motorized hook":"Magnet","Confirm the module and speed."),
    choice("map","map",sim.field.name,"Check the target and locate home on the map.")
  ])+actions(button("close","Back to flight","primary")),true);break;
 case "map":
  sim.checkedMap=true;
  frame("Route map",'<canvas id="bigMap" width="640" height="600" aria-label="Overhead field map with north at the top"></canvas><p>North is up. The white arrow shows your position and heading. '+(sim.autonomous?"Score tasks in any order. ":"Cyan marks your next target. ")+(sim.skills?"The dot on the blue strip marks your pilot position. Red marks the landing pad.":view===4?"H marks home. The gold P marks your pilot position.":"H marks home.")+'</p>'+actions(button("close","Back to flight","primary")),true);
  drawMap($("bigMap"),true);break;
 case "pause":
  if(sim.swarm){frame("Swarm paused",actions(button("close","Resume","primary"),button("restart","Reset drones")),true);break}
  if(sim.autonomous&&sim.limit){scoreAuto();break}
  frame("Flight paused",'<p>'+sim.field.name+" · "+(sim.autonomous?"Autonomous practice":sim.guide?.name||modes[sim.mode])+'</p>'+list([choice("close","play","Resume","Continue from the same position."),choice("controls","controls","Controls","Choose your input and see the button map."),choice("gear","settings","Flight settings","Change speed, instruments or module."),choice("restart","reset","Restart","Return to the launch pad.")])+replayLink(),true);break;
 case "reset":
  if(sim.swarm){goField(SWARM_FIELD,"free");return}
  if(sim.autonomous){newAutoPrompt();break}
  if(!sim.started){goField(sim.index,sim.mode,sim.lesson,sim.from);return}
  frame("Restart this flight?","<p>Return to the launch pad and clear this run’s time and points.</p>"+actions(button("close","Keep flying"),button("restart","Restart","primary")),true);break;
 case "result":{
  if(sim.skills){skillsResult();break}
  const id=progressKey();
  frame(sim.guide&&sim.success?"Lesson complete":sim.success?"Home safe!":"Time’s up",
    '<p>'+sim.field.name+" · "+(sim.guide?.name||sim.field.event)+'</p><div class="result">'+[[formatTime(sim.time),"Time"],[sim.guide?sim.step:sim.count,sim.guide?"Steps":"Goals"],[sim.hits,"Hits"],[sim.score,"Points"]].map(([v,k])=>'<div><strong>'+v+'</strong>'+k+'</div>').join("")+'</div>'+
    (best(id)!=null?"<p>Device best · "+(sim.mode==="timed"?best(id)+" pts":formatTime(best(id)))+"</p>":"")+
    (sim.sensorLesson?tileResult():"")+
    actions(sim.sensorLesson?button("tile-next","New tile","primary"):button("restart","Fly again","primary"),sim.guide&&flightNumber(sim.lesson)<lessons.length?button("lesson-"+(syllabus[flightNumber(sim.lesson)]-1),"Next lesson"):button("fields","Choose field"))+actions(button("lessons","All lessons"),sim.guide?lessonPDF(sim.lesson):""),true);break}
 }
}
function act(a){
 if(review)return reviewCommand(a);
 if(pickAction(a))return;
 if(skillsAction(a))return;
 if(a==="teamwork"){location.assign("teamwork/");return}
 if(swarmAction(a))return;
 if(matchAction(a))return;
 if(a==="start"){showSetup();return}
 if(page==="start"&&a!=="close"){startAction(a);return}
 if(programMode&&a==="telemetry"){if(dialog.open)closeMenu();toggleDash();return}
 if(programMode&&["go","power","powerSlow","take","lock","land","drop","hook","finish","arm","left","right"].includes(a))return;
 if(programMode&&programWorker&&["speed","magnet","motor","relative","headless","sport","normal","precise"].includes(a)){
   closeMenu();setText("runStatus","Stop before changing settings");return
 }
 let [kind,idx]=a.split("-"),i=Number(idx);
 if(kind==="unit"){
   const heading=$("unit"+i);
   heading?.scrollIntoView({block:"start"});
   heading?.nextElementSibling?.querySelector("button")?.focus({preventScroll:true});return
 }
 if(kind==="tile")return tileAction(idx);
 if(kind==="skills"){menu("skills");return}
 if(kind==="drill"){if(programMode)setProgramMode(false,4,"practice",-1,i);else goField(4,"practice",-1,i);return}
 if(a==="runSkills"){goField(4,"timed");return}
 if(a==="finish"&&sim.skills&&!sim.active&&sim.stage!=="falling"&&sim.lifted){sim.finish(true);return}
 if(kind==="input"){selectDevice(i);controlsPage();return}
 if(kind==="field"){goField(i,fieldMode);return}
 if(kind==="lesson"){goField(lessons[i].field,"lesson",i);return}
 if(kind==="mode"){fieldMode=idx;fieldsPage();return}
 if(kind==="station"&&sim.skills){sim.setStation(i);view=4;closeMenu();return}
 if(kind==="spot"&&!sim.skills&&pilotSpots[i]){camera.pilotSpot=i;chooseView(4);closeMenu();return}
 if(kind==="view"){chooseView(i);closeMenu();return}
 if(["controls","fields","lessons","gear","views","map","preflight","pause","reset"].includes(a)){menu(a);return}
 switch(a){
 case "applyInput":
  if(device===1&&!gamepad){setText("live","Press A on your gamepad first, or choose Keyboard.");return}
  if(device===2&&!edu.port){connectEdu();return}
  if(device===2&&(!edu.stickAt||performance.now()-edu.stickAt>450)){setText("live","Waiting for controller data. Move a stick or choose Keyboard.");return}
  closeMenu();return;
 case "close":closeMenu();return;
 case "restart":goField(sim.index,sim.mode,sim.lesson,sim.from);return;
 case "yard":goField(2);return;
 case "mission":if(sim.autonomous)return scoreAuto();menu(sim.skills?"skills":sim.guide?"lessons":"fields");return;
 case "full":
   (async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
     catch{sim.say("Use your browser’s full-screen key.")}})();return;
 case "usb":connectEdu();return;
 case "hide":clean=!clean;document.body.classList.toggle("clean",clean);$("showHUD").hidden=!clean;if(dialog.open)closeMenu();camera.resize();break;
 case "cam":{const modes=availableViews();chooseView(modes[(modes.indexOf(view)+1)%modes.length]);sim.say(views[view]+" view",.9);break}
 case "aim":case "reticle":reticle=!reticle;if(page==="views"){menu("views");return}
   sim.say((reticle?"Reticle on":"Reticle off")+" · Front and Down views");break;
 case "telemetry":extra=!extra;if(dialog.open)closeMenu();break;
 case "relative":case "headless":sim.headless=a==="headless";menu("gear");return;
 case "sport":case "normal":case "precise":sim.setSpeed(["","precise","normal","sport"].indexOf(a));menu("gear");return;
 default:
   if(a==="go")a=sim.active?"land":sim.stage==="locked"?"power":"take";
   if(a==="powerSlow")a=sim.stage==="locked"?"power":"speed";
   if(a==="left"||a==="right"){
     act(sim.active?(a==="left"?"reticle":"telemetry"):(a==="left"?"magnet":"motor"));return
   }
   if(dialog.open)closeMenu();
   sim.action(a);
   if(programMode&&(a==="magnet"||a==="motor"))configureExamples();
 }
 dirty=true;refresh();
}
