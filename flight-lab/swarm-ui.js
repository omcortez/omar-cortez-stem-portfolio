// The setup dialog edits a copy. Closing it never replaces the current program or formation.
let swarmPads=swarmLayout(4),swDraft=[],swIndex=0,swShape="",swCamera=0,swTarget=0,swIDs=true;
const swarmDocs="https://docs.robolink.com/docs/CoDroneEDU/Python/Swarm-Function-Documentation/";
try{
 const stored=JSON.parse(localStorage.getItem("owl.swarm.pads.1"));
 if(!swarmProblem(stored))swarmPads=stored;
}catch{}
function beginSwarm(edit=false){
 clearKeys();swDraft=swarmPads.map(p=>[...p]);swIndex=edit?swTarget:0;
 if(edit)return arrangeSwarm();
 chooseCount()
}
function chooseCount(){
 page="swCount";
 frame("Swarm Lab",'<div class="swHero"><canvas id="fleetPreview" aria-label="Drone formation preview"></canvas><div class="swBadge">'+I("fleet")+' PYTHON</div></div>'+
 '<div class="swQuestion">How many drones?</div><p>Choose 2 to 10 virtual drones. Each starts with a white LED.</p>'+
 '<div class="swNumbers" role="group" aria-label="Number of drones">'+Array.from({length:9},(_,i)=>button("count-"+(i+2),String(i+2),"")).join("")+'</div>'+
 actions(button("arrange","Place drones "+I("next"),"primary")));
 updateCount()
}
function updateCount(){
 content.querySelectorAll(".swNumbers button").forEach((b,i)=>b.setAttribute("aria-pressed",String(swDraft.length===i+2)));
 const preview=new Camera($("fleetPreview"));
 const s=swarmStage(swarmLayout(swDraft.length,"line"));
 s.fleet.forEach((f,i)=>{f.p.z=1.05+.32*cos((i-(s.fleet.length-1)/2)*1.1);f.engine=.8});
 paintSwarm(preview,s,true);
}
function arrangeSwarm(){
 page="swArrange";swIndex=Math.min(swDraft.length-1,swIndex);
 const shapes=[["line","Line"],["grid","Grid"],["vee","V"],["ring","Circle"]];
 swShape=shapes.find(([s])=>JSON.stringify(swarmLayout(swDraft.length,s))===JSON.stringify(swDraft))?.[0]||"";
 const field=(id,title,min,max)=>'<label>'+title+'<input id="'+id+'" type="number" step="1" min="'+min+'" max="'+max+'" inputmode="numeric"></label>';
 frame("Place "+swDraft.length+" drones",'<div class="swPresets">'+options(shapes.map(([key,name])=>["shape-"+key,name,key===swShape]))+'</div>'+
  '<p class="swHelp">Drag a number or select a drone and tap the grid. Each square is 1 m.</p>'+
  '<div class="swMap"><canvas id="padMap" width="1100" height="700" tabindex="0" aria-label="Launch pads. Arrow keys move the selected drone by 5 cm. Press Tab to enter coordinates."></canvas></div>'+
  '<div class="swCoords"><label>Drone<select id="swPick">'+swDraft.map((_,i)=>'<option>'+i+'</option>').join("")+'</select></label>'+
  field("swX","X forward · cm",-300,300)+field("swY","Y left · cm",-500,500)+'</div>'+
  '<div id="padInfo" role="status"></div>'+
  actions(button("swBack","Change count"),button("swLaunch","Open Python "+I("next"),"primary")));
 const map=$("padMap");
 let drag=null;
 const point=e=>{
   const r=map.getBoundingClientRect(),bx=(e.clientX-r.left)/r.width,by=(e.clientY-r.top)/r.height;
   return [clamp(Math.round((350-by*700)/5)*5,-300,300),clamp(Math.round((550-bx*1100)/5)*5,-500,500)]
 };
 const move=p=>{swDraft[swIndex]=p;swShape="";drawPads()};
 map.onpointerdown=e=>{
   if(drag!==null||e.button!==0)return;
   const [x,y]=point(e),d=swDraft.map(([a,b])=>Number.isFinite(a+b)?hypot(a-x,b-y):Infinity),nearest=Math.min(...d);
   drag=e.pointerId;map.setPointerCapture(drag);
   if(nearest<=Math.max(34,14800/map.clientWidth)){swIndex=d.indexOf(nearest);drawPads()}
   else move([x,y])
 };
 map.onpointermove=e=>{if(drag===e.pointerId)move(point(e))};
 map.onlostpointercapture=()=>{drag=null};
 map.onkeydown=e=>{
   const dir={ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,1],ArrowRight:[0,-1]}[e.key];if(!dir)return;
   e.stopPropagation();e.preventDefault();
   const [a,b]=swDraft[swIndex];
   move([clamp(a+dir[0]*5,-300,300),clamp(b+dir[1]*5,-500,500)])
 };
 $("swPick").onchange=e=>{swIndex=+e.target.value;drawPads()};
 $("swX").oninput=$("swY").oninput=()=>{
   const coords=[$("swX").valueAsNumber,$("swY").valueAsNumber];
   swShape="";swDraft[swIndex]=coords;drawPads(false);
 };
 drawPads()
}
function drawPads(sync=true){
 if(sync){
   $("swPick").value=swIndex;
   for(const [i,id] of ["swX","swY"].entries())$(id).value=Number.isFinite(swDraft[swIndex][i])?swDraft[swIndex][i]:""
 }
 const error=swarmProblem(swDraft);
 const info=$("padInfo");info.textContent=error||"The center is (0, 0). Keep launch pads at least 61 cm apart.";
 info.classList.toggle("invalid",!!error);
 content.querySelector('[data-do="swLaunch"]').disabled=!!error;
 content.querySelectorAll(".swPresets button").forEach(b=>{
   const on=b.dataset.do==="shape-"+swShape;
   b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on))
 });
 const c=$("padMap").getContext("2d");
 c.fillStyle="#091521";c.fillRect(0,0,1100,700);c.fillStyle="#112737";c.fillRect(50,50,1000,600);
 for(let k=0;k<=10;k++){
   c.fillStyle=k===5?"#56a6aa":"#284358";c.fillRect(50+k*100,50,2,600);
   if(k<7){c.fillStyle=k===3?"#56a6aa":"#284358";c.fillRect(50,50+k*100,1000,2)}
 }
 c.strokeStyle="#608298";c.lineWidth=2;c.strokeRect(50,50,1000,600);
 c.font="bold 23px system-ui";c.textAlign="center";c.textBaseline="middle";
 c.fillStyle=cyan;c.fillText("↑   +X",550,24);c.fillText("←   +Y",108,24);
 c.fillStyle="#a2b8c9";c.fillText("−X",550,676);c.fillText("−Y   →",990,24);
 for(const [i,[x,y]] of swDraft.entries()){
   if(![x,y].every(Number.isFinite))continue;
   const sel=i===swIndex,invalid=(Math.abs(x)>300||Math.abs(y)>500||swDraft.some(([a,b],j)=>i!==j&&hypot(x-a,y-b)<61));
   const xx=550-clamp(y,-500,500),yy=350-clamp(x,-300,300);
   if(sel){
     c.beginPath();c.arc(xx,yy,61,0,TAU);c.fillStyle="#42f3d915";c.fill();
     c.strokeStyle="#42f3d987";c.setLineDash([8,7]);c.stroke();c.setLineDash([])
   }
   c.fillStyle=invalid?"#ff956c":sel?cyan:"#eaf5ff";
   c.beginPath();c.moveTo(xx-11,yy-33);c.lineTo(xx,yy-44);c.lineTo(xx+11,yy-33);c.fill();
   c.beginPath();c.arc(xx,yy,27,0,TAU);c.fill();c.strokeStyle="#0d2033";c.lineWidth=3;c.stroke();
   c.fillStyle="#081927";c.font="bold 32px system-ui";c.fillText(String(i),xx,yy)
 }
}
function configureSwarm(){
 const on=!!sim.swarm;
 $("pilotMode").title=on?"Leave Swarm Lab for Flight Hangar":"Fly manually";
 document.body.classList.toggle("fleetMode",on);
 if(!on)document.body.classList.remove("showStage");
 $("swarmHUD").hidden=!on;
 $("world").setAttribute("aria-label",on?"Swarm flight stage":"Practice field and drone");
 const menu=$("samples");
 if(menu.dataset.swarm!==String(on)){
   menu.dataset.swarm=String(on);menu.length=1;
   (on?swarmSnippets:labSamples).forEach(([name],i)=>menu.add(new Option(name,i)));
 }
 if(!on){setText("stripID","RGB");return}
 swTarget=Math.min(swTarget,sim.fleet.length-1);
 $("swSelect").innerHTML=sim.fleet.map((_,i)=>button("track-"+i,'<i></i>'+i,"",'aria-label="Drone '+i+'"')).join("");
 setText("fieldTitle",sim.field.name);
 syncStageButton();
}
function syncStageButton(){
 const large=document.body.classList.contains("showStage");
 const b=$("showStage");b.title=large?"Show editor":"Expand stage";
 b.setAttribute("aria-label",b.title);b.innerHTML=I(large?"small":"expand")
}
function refreshSwarm(){
 const n=sim.fleet.length,live=!!programWorker;
 setText("swCount",n+" drones");
 $("swEdit").disabled=live;
 setText("swAir",sim.fleet.filter(s=>s.active).length+" / "+n+" flying");
 setText("swTime",formatTime(sim.time));
 $("swLive").classList.toggle("live",live);
 setText("stageRun",live?"Stop":"Run");$("stageRun").classList.toggle("live",live);
 setText("stripID","ID "+swTarget);
 const warn=sim.near?.length;
 $("swWarn").hidden=!warn;
 if(warn)setText("swWarn","Overlap · drones "+sim.near.join(", "));
 for(const [i,s] of sim.fleet.entries()){
   const btn=$("swSelect").children[i];
   btn.setAttribute("aria-pressed",String(i===swTarget));btn.style.setProperty("--lamp",ledHex(ledAt(s.light,s.clock)));
 }
 $("swLabels").setAttribute("aria-pressed",String(swIDs));
 document.querySelectorAll(".swCams button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===swCamera)));
}
function swarmAction(a){
 if(a==="swarm"){beginSwarm();return true}
 const [key,v]=a.split("-");
 if(page==="swCount"){
   if(key==="count"){if(+v!==swDraft.length)swDraft=swarmLayout(+v);updateCount();return true}
   if(a==="arrange"){arrangeSwarm();return true}
 }
 if(page==="swArrange"){
   if(a==="swBack"){chooseCount();return true}
   if(key==="shape"){swShape=v;swDraft=swarmLayout(swDraft.length,v);drawPads();return true}
   if(a==="swLaunch"){
     if(swarmProblem(swDraft))return true;
     swarmPads=swDraft.map(p=>[...p]);swTarget=swIndex;
     try{localStorage.setItem("owl.swarm.pads.1",JSON.stringify(swarmPads))}catch{}
     swCamera=0;swIDs=true;document.body.classList.remove("showStage");
     setProgramMode(true,SWARM_FIELD,"free",-1);
     return true
   }
 }
 if(!sim.swarm)return false;
 if(a==="editPads"||a==="map"){if(!programWorker)beginSwarm(true);return true}
 if(key==="track"){swTarget=+v;traceSim=null;updateSensors()}
 else if(key==="swCam")swCamera=+v;
 else if(a==="cam")swCamera=(swCamera+1)%3;
 else if(a==="swLabels"||a==="reticle")swIDs=!swIDs;
 else if(a==="showStage"||a==="hide"){
   if(wideEditor)changeWidth();
   document.body.classList.toggle("showStage");syncStageButton();fit();editor?.refresh()
 }else if(a==="stageRun"){runOrStop();return true}
 else if(a==="reset"&&programWorker){runOrStop();return true}
 else if(["speed","magnet","motor","gear","preflight","views","start"].includes(a))return true;
 else return false;
 dirty=true;refreshSwarm();return true
}
function initSwarm(){
 window.addEventListener("resize",()=>{if(dialog.open&&page==="swCount")updateCount()});
 $("world").addEventListener("click",e=>{
   if(!sim.swarm)return;
   const r=$("world").getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
   const hit=camera.swarmPoints?.map(([a,b,i])=>[a,b,i,hypot(x-a,y-b)]).filter(p=>p[3]<24).sort((a,b)=>a[3]-b[3])[0];
   if(hit)act("track-"+hit[2])
 });
}
function swarmGuide(){
 const g=$("guidePane"),n=sim.fleet.length;
 const rows=sim.pads.map(([x,y],i)=>'<tr><td>'+i+'</td><td>'+x+'</td><td>'+y+'</td></tr>').join("");
 const refs=[
  ["First flight","Choose Run. The room dims and each drone starts white. Change the second hover to 3 seconds. Run again.","from codrone_edu.swarm import *\nswarm = Swarm(enable_color=False, enable_pause=False)\nswarm.connect()\nswarm.takeoff()\nswarm.hover(2)\nswarm.land()\nswarm.disconnect()"],
  ["One drone or a group","Use IDs 0 through "+(n-1)+". Try a group of alternating drones. Use these commands after takeoff and before landing.",'swarm.run_drone(0, "move_upward", 30)\nswarm[1::2].turn_left(90)\nprint(swarm.get_height())'],
  ["Flight coordinates","Every drone starts with its own zero. X goes forward, Y left, Z up. move_distance uses relative meters and m/s. send_absolute_position uses meters from each launch pad.","swarm.move_distance(0.5, 0, 0, 0.4)\nswarm.run_drone(0, 'send_absolute_position', 0, 0, 1.2, 0.5, 0, 0)"],
  ["Synchronized moves","Each drone follows its own sequence. A shorter part finishes early and waits. Choose Parallel wave in Examples.",'a = Sequence(0)\na.add("move_upward", 30)\nb = Sequence(1)\nb.add("turn_right", 90)\nshow = Sync(a, b)\nswarm.run(show)'],
  ["One at a time","Use order to choose which drone goes first for each step. Delay is in seconds.",'a, b = Sequence(0), Sequence(1)\nfor part in (a, b):\n    part.add("set_drone_LED", 40, 90, 255, 100)\nswarm.run(Sync(a, b), type="sequential", delay=0.5, order=[[1, 0]])'],
  ["Light and sound","RGB values use 0 to 255. Brightness uses 0 to 100. A buzzer duration uses milliseconds.",'swarm.set_drone_LED(255, 0, 120, 100)\nswarm.run_drone(0, "drone_buzzer", Note.C4, 300)\nswarm.hover(1)\nswarm.drone_LED_off()'],
  ["Launch placement in Python","Simulator only. Use these helpers after connect() and before takeoff. Place all pads at once to avoid overlaps. X and Y are centimeters from stage center. Run restores the layout you chose in Formation.",'pads = '+JSON.stringify(sim.pads)+'\nswarm.sim_formation(pads)\nprint(swarm.sim_positions())']
 ];
 g.innerHTML='<h3>Swarm Lab</h3><p>Choose a drone number to track its sensors. Open Formation to rearrange pads. Try the Examples menu for complete programs.</p><details open><summary>Launch pads · cm from center</summary><table class="targets"><thead><tr><th>Drone</th><th>X forward</th><th>Y left</th></tr></thead><tbody>'+rows+'</tbody></table></details>'+
   refs.map(([title,desc])=>'<details><summary>'+title+'</summary><p>'+desc+'</p><pre></pre></details>').join("")+
   '<p>The virtual swarm starts white and skips the hardware prompt. Set enable_color=True for ID colors or enable_pause=True to wait for a click. Overlaps trigger a warning. Other drones do not block the range sensors or push one another.</p><a class="swDoc" target="_blank" rel="noopener" href="'+swarmDocs+'">Robolink swarm documentation ↗</a>';
 g.querySelectorAll("pre").forEach((el,i)=>el.textContent=refs[i][2])
}
