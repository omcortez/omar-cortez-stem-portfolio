const num2=n=>numbered(Math.floor(n));
const formatTime=n=>num2(Math.floor(n/60))+":"+num2(n%60)+"."+Math.floor(n*10+1e-6)%10;
const views=["Chase","Front","Down","Wide","Pilot","North"];
const availableViews=()=>sim.skills?[4,0,1,2,3,5]:[0,1,2,3,4];
const pilotSpots=["Behind H","Left side","Right side"];
let educationPilot=false;
function chooseView(i){
 view=i;
 if(!sim.skills)educationPilot=i===4;
 dirty=true;
}
const modes={practice:"Practice",timed:"60-second challenge",free:"Free flight"};
const actionsBtn=$("go"),camera=new Camera($("world")),dialog=$("dialog"),content=$("content");
let sim=new Flight(),view=0,reticle=true,clean=false,extra=false,page="",fieldMode="practice",dirty=true,saved={};
try{saved=JSON.parse(localStorage.getItem("owlflight.scores.v1")||"{}")||{}}catch{}
function setText(id,s){let e=$(id);s=String(s);if(e.textContent!==s)e.textContent=s}
function html(id,s){let e=$(id);if(e._markup!==s){e._markup=s;e.innerHTML=s}}
function degree(a){return (Math.round(a*180/PI)+360)%360}
function deg3(a){return String(degree(a)).padStart(3,"0")+"°"}
function drawMap(canvas,large=false){
 if(sim.pick)return pickMap(canvas,sim,large);
 if(sim.skills)return skillsMap(canvas,sim,large);
 const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,f=sim.field,p=sim.p;
 let zoom=Math.min(w/(f.w*2.4),h/(f.d+4)),X=x=>w*.5+x*zoom,Y=y=>h*.5+(f.d*.5-y)*zoom;
 c.clearRect(0,0,w,h);c.fillStyle="#102739";c.fillRect(0,0,w,h);
 for(let i=-f.w;i<=f.w;i+=2){
   c.fillStyle="#89b8d31c";c.fillRect(X(i),0,1,h);
 }
 for(let i=-5;i<=f.d+5;i+=2)c.fillRect(0,Y(i),w,1);
 c.fillStyle="#ffffff08";c.fillRect(X(-f.w),Y(f.d),f.w*2*zoom,f.d*zoom);
 c.strokeStyle="#94b8ca77";c.lineWidth=2;c.strokeRect(X(-f.w),Y(f.d),f.w*2*zoom,f.d*zoom);
 for(let [x,y,a,b] of f.blocks){c.fillStyle="#75899caa";c.fillRect(X(x-a),Y(y+b),2*a*zoom,2*b*zoom)}
 let route=[sim.home,...f.gates,...(f.pads||[]),sim.home],goal=sim.target;
 if(sim.sensorLesson)route=goal?[sim.p,goal]:[];
 c.beginPath();
 for(let o of route)c.lineTo(X(o.x),Y(o.y));
 c.lineWidth=large?3:2.5;c.strokeStyle="#c2effc75";c.setLineDash([7,6]);c.stroke();c.setLineDash([]);
 function dot(o,r,col,label=""){
   c.beginPath();c.arc(X(o.x),Y(o.y),r,0,TAU);c.fillStyle=col;c.fill();
   if(o.color&&o===goal){c.strokeStyle=cyan;c.lineWidth=3;c.stroke()}
   if(label){c.fillStyle=o.color?"#fff":"#0d2130";c.font="bold "+(large?17:13)+"px Arial";c.textAlign="center";c.textBaseline="middle";c.fillText(label,X(o.x),Y(o.y)+1)}
 }
 for(let o of [sim.home,...(f.pads||[]),...(f.target?[f.target]:[])])dot(o,Math.max(11,o.r*zoom),o.color?ledHex(palette[o.color]):o===goal?cyan:o===f.target?gold:"#adc9db",o===f.target?"D":o.label);
 for(let [i,o] of f.gates.entries()){
   const active=o===goal,color=active?cyan:i<sim.count?"#536d7e":"#ff9c5a",r=o.r*zoom;
   c.save();c.translate(X(o.x),Y(o.y));c.rotate(o.a);c.strokeStyle=color;c.lineWidth=active?7:5;c.lineCap="round";
   c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.stroke();c.restore();
   if(large||active)dot(o,large?14:11,color,String(i+1));
 }
 for(let o of sim.cargo)if(o.state==="waiting")dot(o,11,o.color?ledHex(palette[o.color]):o===goal?cyan:gold,String(o.i+1));
 if(sim.objective==="strafe")dot(goal,12,cyan);
 if(view===4){
   const eye=pilotEye(f,camera.pilotSpot),r=large?12:7;
   const x=clamp(X(eye.x),r+2,w-r-2),y=clamp(Y(eye.y),r+2,h-r-2);
   c.save();c.translate(x,y);c.rotate(heading(p.x-eye.x,p.y-eye.y));
   c.beginPath();c.moveTo(0,0);c.arc(0,0,3.9*r,-PI*.63,-PI*.37);c.closePath();
   c.fillStyle="#ffb3484a";c.fill();c.restore();
   c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=gold;c.fill();c.strokeStyle="#0a1b28";c.lineWidth=2;c.stroke();
   if(large){c.fillStyle="#0a1b28";c.font="bold 15px Arial";c.textAlign="center";c.textBaseline="middle";c.fillText("P",x,y+1)}
 }
 const px=X(p.x),py=Y(p.y);
 c.save();c.translate(px,py);c.rotate(p.yaw);
 c.beginPath();c.moveTo(0,0);c.arc(0,0,large?95:57,-PI*.68,-PI*.32);c.closePath();c.fillStyle="#64f9ed37";c.fill();
 c.beginPath();c.moveTo(0,-18);c.lineTo(12,12);c.lineTo(0,7);c.lineTo(-12,12);c.closePath();c.fillStyle="#f9ffff";c.strokeStyle="#052634";c.lineWidth=3;c.stroke();c.fill();c.restore();
}
function tape(){
 const c=$("tape").getContext("2d"),p=sim.p;
 c.clearRect(0,0,510,112);c.save();c.scale(2,2);let cx=127.5;
 const g=c.createLinearGradient(0,0,255,0);g.addColorStop(0,"#08162300");g.addColorStop(.23,"#081623ae");g.addColorStop(.77,"#081623ae");g.addColorStop(1,"#08162300");
 c.fillStyle=g;c.fillRect(0,1,255,30);c.font="bold 12px Arial";c.textAlign="center";
 let deg=p.yaw*180/PI;
 for(let i=Math.floor(deg/5)*5-50;i<=deg+50;i+=5){
   let x=cx+(i-deg)*2.52;c.fillStyle=i%45?"#e7f5ffbd":"white";c.fillRect(x-.5,23,1,i%15?4:7);
   if(i%45===0)c.fillText(["N","NE","E","SE","S","SW","W","NW"][(i/45+8)%8],x,17);
 }
 c.fillStyle=cyan;c.beginPath();c.moveTo(cx,22);c.lineTo(cx-4,31);c.lineTo(cx+4,31);c.fill();
 c.beginPath();c.roundRect(cx-23,32,46,21,6);c.fillStyle="#081929db";c.fill();c.fillStyle="#edfaff";c.fillText(deg3(p.yaw),cx,47);
 const t=sim.target;
 if(t&&distance(t,p)>1.25){
   let a=normalize(heading(t.x-p.x,t.y-p.y)-p.yaw)*180/PI;
   let tx=cx+clamp(a*2.52,-118,118);
   if(Math.abs(a)>4){
     c.fillStyle=cyan;c.shadowColor="#041629";c.shadowBlur=3;c.font="bold 16px Arial";c.fillText(Math.abs(a)>46?(a>0?"▶":"◀"):"◆",tx,20)
   }
 }
 c.restore()
}
function selectDevice(i){
 clearKeys();device=i;$("sticks").hidden=i!==3;document.body.classList.toggle("touch",i===3);
 $("deviceIcon").innerHTML=icon(deviceIcons[i]);setText("deviceTitle",names[i]);dirty=true;
}
function phaseDisplay(s){
 const digest=s.completed.map((done,i)=>{
   const n=i+1,current=s.phaseNumber===n;
   const state=done?"earned":current?"current":n<s.phaseNumber?"skipped":"waiting";
   const label=done?"complete":current?"in progress":state==="skipped"?"skipped":"up next";
   const steps=phaseBounds[n]-phaseBounds[i];
   const segments=Array.from({length:steps},(_,j)=>'<span class="'+(done||current&&j<s.phaseStep?"filled":"")+'"></span>').join("");
   return '<span class="phase '+state+'" role="img" aria-label="Phase '+n+' '+label+'"><span>P'+n+'</span>'+(done?I("check"):state==="skipped"?" ·":"")+'<span class="segments">'+segments+'</span></span>';
 }).join("");
 html("progress",digest);
 const a=s.phaseNotice,show=!!a&&s.clock<a.until;
 $("phaseAlert").hidden=!show;
 if(show){
   html("phaseAlert",I("check")+'<div><strong>'+a.title+'</strong><small>'+a.next+'</small></div>'+(a.award?'<b>+'+a.award+' pts</b>':''));
 }else html("phaseAlert","");
}
// Keep the pilot total with the clock, independent of flight messages.
function pilotScoreDisplay(show){
 const cell=$("pilotScore");
 if(cell.hidden===show){
   cell.hidden=!show;
   $("stats").classList.toggle("scored",show)
 }
 if(show)setText("pilotPoints",sim.score)
}
function refresh(){
 if(sim.swarm)return refreshSwarm();
 if(sim.sensorLesson)refreshTile();
 const p=sim.p,flight=sim.active,g=sim.guide;
 const [title,desc]=sim.hint,n=g?sim.step:sim.count,free=sim.mode==="free";
 setText("fieldTitle",sim.field.name);
 const left=sim.mode==="timed"||sim.limit,units=sim.skills?v=>v:feet;
 setText("eventMode",sim.autonomous?(sim.eligible?"AUTONOMOUS":sim.limit?"OPEN PRACTICE":"UNTIMED") :g?"LESSON "+numbered(flightNumber(sim.lesson)):sim.skills?(sim.returning?"PHASE 1 OPEN":(left?"SOLO":"PRACTICE")+" · PHASE "+sim.phaseNumber):left?"CHALLENGE":modes[sim.mode].toUpperCase());
 setText("eventTitle",title);
 setText("progressText",sim.autonomous?resetCount(sim.resets):sim.skills?"LAP "+sim.lap:free?"":g?Math.min(n+1,sim.total)+" / "+sim.total:n+" / "+sim.total);
 $("mission").classList.toggle("lesson",!!g||!!sim.skills);
 $("mission").classList.toggle("solo",!!sim.skills);
 if(sim.autonomous)autoHud();
 else if(sim.skills)phaseDisplay(sim);
 else{
   $("phaseAlert").hidden=true;
   html("progress",free?"":Array.from({length:sim.total},(_,i)=>'<b class="'+(i<n?"ok":"")+'"></b>').join(""));
 }
 const prompts={fly:"T",home:"L",ground:"L",pad:"L",arrive:"↑",strafe:"→",return:"←",climb:"W",descend:"S",east:"D",north:"A",one:"↑",two:"↑",hook:"G",grab:"S",drop:"F",over:"C"};
 const keytip=!programMode&&g&&device===0?prompts[sim.objective]:null;
 html("detail",(programMode?programTip(sim,desc):desc)+(keytip?" <kbd>"+keytip+"</kbd>":""));setText("timerLabel",left?"LEFT":"TIME");
 setText("timer",formatTime(left?(sim.limit||60)-sim.time:sim.time));
 setText("hits",sim.hits);
 pilotScoreDisplay(!programMode&&!!(sim.skills||left));
 setText("alt",(sim.skills?p.z:feet(Math.max(0,p.z-sim.restHeight))).toFixed(1));setText("spd",units(hypot(p.vx,p.vy,p.vz)).toFixed(1));
 setText("viewLabel",views[view]);setText("modLabel",sim.skills?"Settings":sim.module?"Hook":"Magnet");
 $("extra").hidden=!extra;
 if(extra)html("extra",(sim.skills?"North ":"Forward ")+units(p.y-sim.home.y).toFixed(1)+" ft &nbsp; "+(sim.skills?"East ":"Right ")+units(p.x-sim.home.x).toFixed(1)+" ft<br>Climb "+units(p.vz).toFixed(1)+" ft/s &nbsp; Heading "+deg3(p.yaw)+"<br>"+sim.score+" pts · "+(sim.slow?"Precision":sim.fast?"Sport":"Normal")+" · "+fps+" FPS");
 $("startSetup").hidden=!allowSetup()||!!sim.autonomous;
 $("quickStart").hidden=programMode||flight||sim.stage==="locked"||!!skillStart||!!sim.down;
 $("quickStart").classList.toggle("spinning",sim.armed);
 $("quickStart").title=sim.armed?"Stop the motors":device===0?"Start motors, then hold W to climb":"Start motors, then raise the left stick";
 html("quickStart",(sim.armed?"Motors off":"Quick Start")+(device===0?" <kbd>Q</kbd>":""));
 setText("speedLevel","S"+sim.speedLevel+" · "+sim.percent+"%");
 $("speedStep").disabled=!!programWorker;
 $("speedStep").title=programWorker?"Use drone.speed_change(1), (2) or (3) in Python":"Cycle flight speed · "+["M","Left stick click","Tap L1","Tap"][device];
 const locked=sim.stage==="locked",landing=sim.stage==="landing",command=flight?"land":locked?"power":"take";
 const text=flight?(landing?"Landing…":"Land"):locked?"Power on":"Take off";
 const key=device===3?"":flight?["L","B","Hold L1"][device]:locked?["P","Y","H"][device]:["T","A","Hold L1"][device];
 actionsBtn.hidden=sim.stage==="flipped";
 $("finish").classList.toggle("recover",actionsBtn.hidden);
 actionsBtn.classList.toggle("airborne",flight);actionsBtn.disabled=landing||!!skillStart||!!sim.down;
 html("go",skillStart?"Starting…":sim.down?(sim.stage==="falling"?"Falling…":"Flipped"):I(command)+text+(key?"<kbd>"+key+"</kbd>":""));
 $("hook").hidden=!sim.module&&!(sim.sensorLesson==="route"&&sim.card==="green"&&sim.step&&!sim.load);$("drop").hidden=!sim.load;
 html("hook",(!sim.module?(sim.magnetOn?"Magnet off":"Magnet on"):sim.hook?"Raise hook":"Lower hook")+(device<3?" <kbd>"+["G","LB","↑"][device]+"</kbd>":""));
 html("drop","Drop"+(device<3?" <kbd>"+["F","RB","R1"][device]+"</kbd>":""));
 $("finish").hidden=!(sim.skills&&sim.lifted&&!flight&&sim.stage!=="falling");
 let status=[sim.load?"Load attached":sim.hook?"Hook extended":"",sim.headless?"Headless "+deg3(sim.active?sim.launchHeading:p.yaw):"",sim.armed?(device===0?"Hold W to lift":"Left stick ↑ to lift"):"",g&&sim.objective==="hover"&&sim.hold>0?(3-sim.hold).toFixed(1)+" s":"",programMode&&left&&!sim.autonomous?sim.score+" pts":""].filter(Boolean).join("  ·  ");
 $("cargoState").hidden=!status||!!sim.autonomous;setText("cargoState",status);
 let msg=sim.armed?"Motors spinning · "+(device===0?"Hold W to climb":"Raise the left stick to climb"):sim.clock<sim.until?sim.banner:"";
 if(shoulderAt!==null)msg="Hold L1 to "+(flight?"land":"take off")+" · "+Math.max(0,3-(performance.now()-shoulderAt)/1000).toFixed(1)+" s";
 let goal=sim.target;
 if(!msg&&flight&&sim.skills&&goal){
   const a=(goal.x-p.x),b=(goal.y-p.y),dz=goal.z-p.z;
   msg=(Math.abs(b)>.12?Math.abs(b).toFixed(1)+" ft "+(b>0?"N":"S")+"   ":"")+(Math.abs(a)>.12?Math.abs(a).toFixed(1)+" ft "+(a>0?"E":"W")+"   ":"")+(sim.task==="tube"?"↓ through tunnel":goal.z.toFixed(1)+" ft high");
 }
 if(!msg&&!sim.pick&&flight&&goal&&distance(goal,p)>1.3&&view!==2){
   const delta=normalize(heading(goal.x-p.x,goal.y-p.y)-p.yaw);
   let diff=feet((goal.z||0)-p.z);
   if(Math.abs(delta)>.87)msg=(delta<0?"↶ Turn left":"Turn right ↷")+"  ·  "+Math.round(Math.abs(delta)*180/PI)+"°";
   else if(sim.field.type==="race"&&goal.z&&Math.abs(diff)>2)msg=(diff>0?"Climb ":"Descend ")+Math.abs(diff).toFixed(1)+" ft";
 }
 if(skillStart?.quick)msg=device===0?"Hold W through GO":"Hold throttle up through GO";
 if(sim.down||sim.stage==="ready"&&sim.clock-sim.recoveredAt<4&&!sim.armed)msg="";
 setText("notice",msg);$("notice").hidden=!$("phaseAlert").hidden;
 if(sim.pick)refreshPick();
 if(!clean){tape();if(device!==3)drawMap($("mini"))}
}
