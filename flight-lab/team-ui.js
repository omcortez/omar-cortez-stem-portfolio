const view=new TeamCamera($("arena")),dialog=$("sheet"),slider=$("distance").querySelector("input");
let game=new TeamMatch(),seat=0,sim=game.pilots[0],room=null,page="",inField=false;
let lastFrame=performance.now(),remainder=0,renderAt=-1,hudAt=-1,toastTimer=0;
let lastCue="",timerAudio=null,timerSounds=true;
let localPause=false,changed=true,lineup=2;
let review=null,lastTape=null;
const txt=(id,v)=>{const el=$(id);if(el.textContent!==String(v))el.textContent=v};
const html=(id,v)=>{const el=$(id);if(el.dataset.mark!==v){el.innerHTML=v;el.dataset.mark=v}};
const btn=(action,label,cls="")=>'<button class="'+cls+'" data-do="'+action+'">'+label+'</button>';
const row=(a,b)=>'<div class="split"><span>'+a+'</span><b>'+b+'</b></div>';
const shortTime=n=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
const roleColor=i=>i%2?"#83c2ff":"#ff8a98";
// Teamwork has no payload. Bind these physical buttons only on this page.
xboxActions[4]="headless";xboxActions[5]="start-timer";
for(const mapping of eduActions){
 if(mapping[1]==="cam")mapping[1]="headless";
 if(mapping[1]==="drop")mapping[1]="start-timer"
}
function toast(msg){
 clearTimeout(toastTimer);txt("toast",msg);$("toast").classList.add("active");
 toastTimer=setTimeout(()=>$("toast").classList.remove("active"),2350)
}
// Audio is optional. The host clock drives all cues, including guest displays.
function enableTimerAudio(){
 if(!timerSounds||!window.AudioContext)return;
 try{
   timerAudio??=new AudioContext();
   if(timerAudio.state==="suspended")timerAudio.resume().catch(()=>{})
 }catch{}
}
function timerBeep(hz,seconds,delay=0){
 const ctx=timerAudio;
 if(!timerSounds||ctx?.state!=="running")return;
 const tone=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+delay;
 tone.frequency.value=hz;
 gain.gain.setValueAtTime(0,at);
 gain.gain.linearRampToValueAtTime(.10,at+.008);
 gain.gain.setValueAtTime(.10,at+seconds-.03);
 gain.gain.linearRampToValueAtTime(0,at+seconds);
 tone.connect(gain).connect(ctx.destination);tone.start(at);tone.stop(at+seconds)
}
function timerHud(){
 const live=game.state==="live",go=live&&game.elapsed<.7;
 const cue=game.countIn|| (go?"GO":game.warning?"warn":game.done?"end":"");
 txt("timeLabel",game.state==="preflight"?"Preflight":game.done?"Final":game.endgame?"Final 30":"Time left");
 txt("clock",shortTime(game.secondsLeft));
 $("board").classList.toggle("finalSeconds",live&&game.endgame);
 if(cue===lastCue)return;
 lastCue=cue;
 $("count").hidden=!game.countIn&&!go;
 $("count").classList.toggle("go",go);
 txt("count",go?"GO":game.countIn||"");
 $("clockWarning").hidden=!game.warning;
 if(game.countIn)timerBeep(540,.11);
 else if(go)timerBeep(900,.28);
 else if(game.warning){timerBeep(800,.14);timerBeep(800,.14,.23)}
 else if(game.done)timerBeep(370,.48)
}
function selectDevice(i){
 device=i;clearKeys();$("controls").innerHTML=I(deviceIcons[i])+"<span>"+names[i]+"</span>";
 $("controls").setAttribute("aria-label","Flight controls · "+names[i]);
 updateSticks()
}
function updateSticks(){
 const show=inField&&seat<2&&device===3;
 $("sticks").hidden=!show;
 document.body.classList.toggle("touchPilot",show);changed=true
}
function showSheet(name,title,body,actions=""){
 clearKeys();page=name;localPause=!room;
 dialog.innerHTML='<h2 id="heading">'+title+'</h2>'+body+'<div class="pair">'+(actions||btn("close","Got it","primary"))+'</div>';
 if(!dialog.open)dialog.showModal()
}
function closeMenu(){
 if(page==="end")return;
 dialog.close();page="";localPause=false;clearKeys();lastFrame=performance.now()
}
function controlsPage(){
 const i=device+1;
 const touch=device===3;
 const rows=touch?
   row("Climb / descend","Left stick ↕")+row("Turn","Left stick ↔")+
   row("Forward / backward","Right stick ↕")+row("Fly sideways","Right stick ↔")+
   row("Take off / land","Center button")+row("Speed","Tap the speed button")+
   '<p>Drag both sticks at once. Release to center. Tap Quick Start in preflight or pull both sticks down and inward. Raise the left stick once the timer starts.</p>':
   commands.slice(0,10).map(c=>row(c[0],c[i])).join("");
 showSheet("controls","Flight controls",'<select aria-label="Input device" id="device">'+names.map((n,j)=>'<option value="'+j+'" '+(j===device?"selected":"")+'>'+n+'</option>').join("")+'</select>'+
 (device===2?btn("edu",edu.port?"Disconnect controller":"Connect CoDrone EDU")+ '<p id="usbStatus"></p>':device===1?'<p>Press A to wake your gamepad. Left stick controls yaw and altitude. Right stick controls roll and pitch.</p>':"")+
 '<label class="split">Timer sounds<input type="checkbox" id="timerSounds" '+(timerSounds?"checked":"")+'></label>'+
 row("Start timer",room&&!room.host?"Host only":["Enter","RB","R1","Tap Start timer"][device])+
 row("Headless steering",["H","LB","P","Tap Headless"][device])+rows+
 row("Expand map",touch?"Tap the map":"N")+row("Pick AI goal · Auto",touch?"Tap 1–4 or Auto":"1–4 · 0")+row("Manual loader · choose track",touch?"Tap 1–4":"1–4")+(!room?row("Switch human pilots",touch?"To red / To blue":"X")+row("Pause",touch?"Pause button":"Esc"):'<p>Online rounds continue while this panel is open.</p>'));
 $("timerSounds").onchange=e=>{timerSounds=e.target.checked;enableTimerAudio()};
 $("device").onchange=e=>{selectDevice(+e.target.value);controlsPage()};liveInput()
}
function liveInput(){if($("usbStatus"))txt("usbStatus",usbText)}
function rules(){
 showSheet("rules","How to play",
 '<p>Practice and Match each last 90 seconds. Practice opens the flight path from the start. In Match, it opens with 30 seconds left.</p>'+
 '<h3>Preflight</h3><p>Take as long as you need. Set speed with M and toggle Headless with H to keep forward aligned with the takeoff direction. Quick Start (Q) spins the motors on the ground. Select Start timer or press Enter when ready. In rooms, only the host starts the timer.</p>'+
 '<p>Look for 3, 2, 1, then GO. Two beeps and an amber banner mark 30 seconds left. Switch sounds off in Flight controls. With Quick Start on, raise the left stick or hold W to launch once the clock runs.</p>'+
 '<h3>Watch replay</h3><p>After a round, select Watch replay. Pick Red, Blue or Map. Jump to a play, go back five seconds and choose 0.5× to study the approach. Space pauses or plays. The arrow keys skip five seconds. Press Esc to go back. In single-device play, Pause also lets you review the round so far.</p>'+
 '<h3>Pilots</h3><p>Tap Take off. On Touch, the left stick controls height and turning. The right stick moves you forward, backward and sideways. Tap the speed button to cycle speeds and the map to enlarge it.</p>'+
 '<p>On a keyboard, press T to lift off. Use the arrows to fly, W and S to climb or descend, and A and D to turn. Press M to change speed and N for the map.</p>'+
 '<p>Fly behind a gold ball at 1–2 ft to blow it down its track. Use a slow pass. Sideways downwash risks losing the ball. Hover over a low paddle to tip it up on tracks 1 and 3. Sweep away blue pillars on 2. Hover just above the two bags by the keyholes to release the blocks on 4.</p>'+
 '<h3>Loaders</h3><p>Move the slider along the first green segment, then press 1–4. Teal marks an open spot. Orange means blocked. Each supply has 18 balls. Tracks 1 and 2 share one supply, tracks 3 and 4 share the other. Both loaders have access to all four tracks. Four balls start in scoring zones.</p>'+
 '<h3>AI crew</h3><p>You fly red. Blue picks a goal in Auto. Use 1–4 to assign a goal or 0 for Auto. Fly near a ground switch on track 1 or 3 and blue holds it while you push. Hover over the paddle yourself and blue rolls the ball. Leave the switch to send blue back.</p>'+
 '<p>Fly low over a green loading strip at the far end. Each AI loader places one ball every two seconds while a pilot is there and space and supply remain. Tracks 1–2 and 3–4 each share a loader.</p>'+
 '<p>With 30 seconds left, the AI attempts the flight path and a cube landing. Half its routes aim through all five gates. There is a 10% chance of a teammate flip each round.</p>'+
 '<h3>Hard hits</h3><p>Light hits bounce. A hard hit drops your drone. If you land upright, tap Take off to relaunch. A flip ends your flight for the round. Each hard fall has an 80% chance of landing upright and a 20% chance of flipping.</p>'+
 '<h3>One device</h3><p>Choose AI loaders to control both drones with automatic feeds. Tap To blue or To red, or press X, to switch pilots. In Manual, you also load balls.</p>'+
 '<h3>Online room</h3><p>Share the code with classmates. Pick seats, then guests mark ready. The host chooses whether AI fills empty seats and keeps the tab open during play.</p>'+
 '<h3>Scoring</h3>'+row("On or past yellow, outside a goal","1 per ball")+row("In a goal","2 per ball")+row("Bonus","5 × lowest goal count")+row("Bags cleared","10 each")+row("Flight path","10 per drone")+row("Land on a cube","15 large · 20 small")+
 '<p>In the final 30 seconds, fly north through green and yellow, south under blue, around red, then north under red and blue. Land before time runs out. Each cube counts once.</p>'+
 '<p>Downwash, switches and obstacle placement are practice models. See the <a href="https://games.recf.org/adc/2.0" target="_blank" rel="noopener">Fast Track manual, section 5</a>.</p>');
 dialog.scrollTop=0
}
function menu(a){
 if(a==="pause"&&!room&&inField&&!game.done&&!review)showSheet("pause","Paused",'<p>Your drones and the clock are on hold.</p>'+
   (game.tape?.duration>0?btn("replay",I("reset")+"Review so far","reviewLink"):""),btn("reset","Restart")+btn("close","Resume","primary"))
}
function endScreen(){
 const b=game.score;
 if(game.tape?.duration>0){
   lastTape=game.tape;
   for(const el of document.querySelectorAll(".lastReplay"))el.hidden=false
 }
 showSheet("end","Time’s up",'<div class="split"><b>Alliance score</b><strong>'+b.total+' pts</strong></div>'+
 (game.tape?.duration>0?btn("replay",I("play")+"Watch replay","reviewLink"):"")+
 row("Balls in goals · "+b.goals.join(" / "),b.balls)+row("Scoring zones",b.zone)+row("Goal bonus",b.bonus)+row("Bean bags",b.bags)+row("Flight paths",b.path)+row("Cube landings",b.landing)+
 '<p>'+b.lost+' lost ball'+(b.lost===1?'':'s')+' · '+game.pilots.map(t=>t.hits).join(' / ')+' contacts by pilot</p>'+
 game.pilots.map((t,i)=>row(roleNames[i]+(t.bot?" · AI":""),t.path+"/5 gates · "+(t.down?"Down":t.active?"In air":t.p.z>1?"On cube":"On floor"))).join("")+
 (room&&!room.host?"<p>Waiting for the host to return to the lobby.</p>":""),
 btn("leave","Leave")+(!room?btn("retry","Play again","primary"):room.host?btn("again","Back to room","primary"):""))
}
function setField(value){
 if(review)exitReview(false);
 if(value)game.tape=new TeamTape(game.matchRules);
 inField=value;changed=true;
 $("landing").hidden=value;$("hud").hidden=!value;
 $("exit").hidden=!value;$("pause").hidden=$("reset").hidden=!value||!!room;
 $("loader").hidden=room?seat<2:!!game.loaders;$("swap").hidden=!!room||game.robot>=0;
 $("partner").hidden=seat>=2||game.robot<0&&!game.loaders;
 $("bottom").hidden=$("flightInfo").hidden=seat>=2;
 updateSticks();
 $("brief").hidden=false;
 $("mapButton").classList.remove("big");
 clearKeys();$("toast").classList.remove("active");remainder=0;lastFrame=performance.now();lastCue=null;
 page="";closeMenu();if(value)hud()
}
function pickCrew(mode){
 lineup=mode;
 Array.from($("lineup").children).forEach(el=>el.setAttribute("aria-pressed",el.dataset.do==="crew-"+mode));
 txt("lineupHint",["Switch pilots with X and load balls with 1–4.","Switch pilots with X. AI loads both sides.","You fly red. AI flies blue and loads both sides."][mode])
}
function localStart(matchRules,priority=0){
 game=new TeamMatch(matchRules);game.assign(lineup===2?1:-1,lineup?3:0,priority);
 game.begin();seat=0;sim=game.pilots[0];setField(true);
}
function offline(note=""){
 if(room)room.shutdown();room=null;seat=0;game=new TeamMatch();sim=game.pilots[0];
 $("intro").hidden=false;$("roomPanel").hidden=true;networkStatus(false,note);setField(false)
}
function networkStatus(wait,note=""){
 for(const e of $("intro").querySelectorAll("button:not(#cancel),input"))e.disabled=wait;
 $("cancel").hidden=!wait;$("connection").classList.toggle("error",!!note&&!wait);
 txt("connection",note||"Rooms use PeerJS to connect browsers. No sign-in.")
}
function connect(host){
 if(room)return;
 const v=$("code").value.toUpperCase().trim();
 if(!host&&!roomCodeOK(v)){networkStatus(false,"Enter the six characters shown in the host’s room.");return}
 networkStatus(true,host?"Creating a room…":"Finding your room…");
 room=new TeamRoom(host,v,roomChanged,offline,toast);room.open()
}
function roomChanged(){
 if(!room)return;
 game=room.game;seat=room.seat;sim=game.pilots[seat%2];
 if(game.state!=="lobby"){
   if(!inField)setField(true);
   if(game.done&&page!=="end"&&!review){changed=true;endScreen()}
   return
 }
 if(inField)setField(false);
 $("intro").hidden=true;$("roomPanel").hidden=false;
 txt("digits",room.code);txt("roomTitle",room.host?"Host · Share your room code":"Connected · Room code");
 txt("lobbyHint",room.host?"Open preflight once everyone is ready. Start the timer after pilots set their controls.":"Choose a seat and mark ready. Set up your controls in preflight before the host starts the timer.");
 $("fill").checked=room.fill;$("fill").disabled=!room.host;
 $("seats").innerHTML=roleNames.map((n,i)=>'<button class="'+(seat===i?"on":"")+'" data-do="seat-'+i+'" '+(room.roles[i]?"disabled":"")+'><span style="color:'+roleColor(i)+'">'+n+'</span><em>'+(seat===i?"You":room.roles[i]===2?"Ready":room.roles[i]?"Taken":room.fill?"Open · AI backup":"Open")+'</em></button>').join("");
 $("ready").disabled=room.host&&!room.startable;
 txt("ready",room.host?room.startable?"Open preflight":!room.clients.size?"Waiting for a classmate":!room.roles.slice(0,2).some(Boolean)?"Choose a pilot seat":"Waiting for ready":room.roles[seat]===2?"Ready ✓   ·   Undo":"Mark ready");
}
function dispatch(cmd,val){
 if(room){room.request("act",cmd,val);return}
 game.command(seat,cmd,val)
}
function loadBall(i){
 if(!inField||game.state!=="live"||localPause||(room?seat<2:game.loaders))return;
 const d=+slider.value/100;
 if(!game.supply[i>>1])return toast("This station is out of balls.");
 if(!game.freeSpot(i,d))return toast("Spot occupied. Move the placement slider.");
 if(room)room.request("act","load",[i,d]);
 else if(!game.command(2,"load",[i,d]))return toast("Spot occupied. Move the placement slider.");
 // Find a free spot for the next ball. Each placement starts from rest.
 let next=d;
 for(let j=0;j<14;j++){
   next=next<.35?2.9:Math.round((next-.25)*100)/100;
   if(game.freeSpot(i,next))break
 }
 slider.value=Math.round(next*100);slider.oninput();changed=true
}
function act(a){
 if(review&&a!=="full")return reviewCommand(a);
 if(a==="replay")return openReview();
 if(a==="controls")return controlsPage();
 if(a==="rules")return rules();
 if(a==="edu")return connectEdu();
 if(a==="full"){
   if(document.fullscreenElement)document.exitFullscreen();
   else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast("Full screen unavailable."));
   return
 }
 if(a==="close")return closeMenu();
 if(a.startsWith("crew-")&&!inField&&!room)return pickCrew(+a.slice(-1));
 if(a==="practice"||a==="timed"){if(!room){enableTimerAudio();localStart(a==="timed")}return}
 if(a==="host")return connect(true);
 if(a==="leave"||a==="cancel")return offline();
 if(a==="copy"&&room){
   const url=location.href.split("#")[0]+"#"+room.code;
   if(!navigator.clipboard)return toast("Share code "+room.code);
   return navigator.clipboard.writeText(url).then(()=>toast("Room link copied")).catch(()=>toast("Share code "+room.code))
 }
 if(a==="ready"&&room){enableTimerAudio();return room.host?room.start():room.request("ready")}
 if(a.startsWith("seat-")&&room)return room.request("seat",+a.slice(5));
 if(a==="again"&&room?.host)return room.back();
 if(a==="retry"&&!room)return localStart(game.matchRules,game.priority);
 if(a==="exit"){
   if(!inField&&!room?.host)return offline();
   return showSheet("confirm","Leave this "+(room?"room":"round")+"?",'<p>'+(room?.host?"Leaving closes the room for everyone.":room?"Your seat will be empty until the next round.":"Your current practice score will reset.")+'</p>',btn("close","Stay")+btn("leave","Leave","primary"))
 }
 if(!inField||game.done)return;
 if(a==="pause")return room?toast("Online matches run for 90 seconds without pausing."):menu("pause");
 if(a==="reset"&&!room)return showSheet("reset","Restart round?","<p>Reset the score, balls, switches and both drones.</p>",btn("close","Cancel")+btn("retry","Restart","primary"));
 if(dialog.open)return;
 if(a==="start-timer"){
   if(room?room.startTimer():game.startTimer()){
     enableTimerAudio();lastFrame=performance.now();remainder=0;changed=true;
     $("mapButton").classList.remove("big");hud()
   }
   return
 }
 if(a==="map"){ $("mapButton").classList.toggle("big");return }
 if(a.startsWith("goal-")&&seat<2&&game.robot>=0){
   if(game.endgame||game.pilots[game.robot].down)return;
   dispatch("priority",+a.slice(-1));changed=true;return
 }
 if(a.startsWith("load-"))return loadBall(+a.slice(-1));
 if(a==="swap"&&!room&&game.robot<0){
   clearKeys();seat=1-seat;sim=game.pilots[seat];changed=true;hud();
   if(game.state!=="preflight")toast(roleNames[seat]+" · Pilot station");
   return
 }
 if(seat>=2)return;
 if(a==="lift")a=sim.stage==="locked"?"power":sim.active?"land":"take";
 if(a==="powerSlow")a=sim.stage==="locked"?"power":"speed";
 if(game.preparing&&!setupActs.includes(a))return;
 if(pilotActs.includes(a)){dispatch(a);changed=true}
}
function crewHud(){
 const id=game.robot,bot=game.pilots[id],k=game.track+1;
 const closing=game.endgame;
 const jobs={Launching:game.preparing?"Ready for takeoff":"Taking off",Loading:"Loading track "+k,Rolling:"Rolling on track "+k,
   Clearing:"Clearing track "+k,Covering:"Moving to switch "+k,Holding:"Holding switch "+k+" · Push",Helping:"Pushing "+k+" · Hold switch",
   Racing:"Flight path · "+(bot?.path||0)+"/5",Parking:"Landing on a cube",Parked:bot?.p.z>1?"Landed on cube":"Landed",Down:"Flipped · Out of play",Waiting:"Waiting for a switch"};
 txt("crewName",bot?(id?"Blue":"Red")+" AI"+(closing||bot.down?"":" · Goal priority"):"AI loaders");
 $("crewName").style.color=bot?roleColor(id):"";
 txt("job",bot?jobs[game.job]||"Ready":"Fly over a green strip");
 $("orders").hidden=!bot||bot.down||closing;
 for(const [i,el] of Array.from($("orders").children).entries())el.setAttribute("aria-pressed",game.priority===i);
 for(let j=0;j<2;j++){
   const el=j?"east":"west",active=game.loading[j]>=0;
   txt(el,(active?"Feeding "+(1+game.loading[j]):"Balls "+(j?"3–4":"1–2"))+" · "+game.supply[j]);
   $(el).classList.toggle("live",active)
 }
}
function modeButton(id,on){
 const button=$(id);
 button.setAttribute("aria-pressed",String(on));
 const label=on?"On":"Off";
 if(button.lastElementChild.textContent!==label)button.lastElementChild.textContent=label
}
function flightControls(load,live,prep){
 const host=!room||room.host,swap=!room&&game.robot<0;
 const bottom=$("bottom");
 bottom.classList.toggle("preflight",prep);
 bottom.classList.toggle("twoPilots",swap);
 bottom.hidden=load&&!prep;
 $("prepTitle").hidden=!prep;
 $("startTimer").hidden=!prep||!host;
 $("waitForHost").hidden=!prep||host;
 $("lift").hidden=load||prep;
 $("quick").hidden=load||!prep;
 $("change").hidden=$("compass").hidden=load;
 if(prep){
   txt("prepHint",!load&&sim.armed?(device===0?"Hold W at launch":"Left stick up at launch"):"3 s countdown · 90 s")
 }
 if(load)return;
 $("lift").disabled=!live||sim.down;
 $("change").disabled=$("compass").disabled=sim.down||game.done;
 html("swap","To "+(seat?"red":"blue")+" <kbd>X</kbd>");
 const fly=sim.active,lock=sim.stage==="locked";
 html("lift",sim.down?(sim.stage==="falling"?"Falling":"Flipped"):I(lock?"power":fly?"land":"take")+(lock?"Power":fly?"Land":"Take off")+" <kbd>"+(lock?"P":fly?"L":"T")+"</kbd>");
 html("change",prep?"Speed "+sim.speedLevel+'<span class="modeFlag">'+sim.percent+'%</span>':I("speed")+"S"+sim.speedLevel+" <kbd>M</kbd>");
 $("change").setAttribute("aria-label","Speed "+sim.speedLevel+", "+sim.percent+" percent. Cycle speed");
 modeButton("compass",sim.headless);
 modeButton("quick",sim.armed)
}
function hud(){
 const b=game.score,p=sim.p,load=seat>=2;
 const prep=game.state==="preflight",live=game.state==="live";
 txt("role",roleNames[seat]);$("role").style.color=roleColor(seat);
 txt("viewName",(load?"Observer":"Pilot")+" station"+(room?" · "+room.code:""));
 txt("alt",Math.max(0,p.z-halfHeight).toFixed(1)+" ft");txt("speed",hypot(p.vx,p.vy).toFixed(1)+" ft/s");txt("hits",sim.hits+" hits");
 txt("total",b.total+" pts");timerHud();
 html("goals",b.goals.map(n=>'<b class="'+(n?"filled":"")+'">'+n+'</b>').join(""));
 const ready=!sim.active&&!sim.armed;
 let name="Ball control",task="Fly behind the ball",detail="Aim down the track at 1–2 ft. Hover over switches to open them.";
 if(prep){
   name=load?"Loader station":"Pilot station";
   task=load?"Choose a spot":sim.armed?"Motors ready":"Set your controls";
   detail=load?"Use the slider to line up your first ball. Load when the clock starts.":sim.armed?"Raise throttle once the clock starts.":"Headless keeps forward aligned with your takeoff direction."
 }else if(load){
   name="Ball placement";task="Load tracks 1–4";detail="Move the slider to an open spot. Each pair shares one supply."
 }else if(sim.down){
   name="Hard impact";task=sim.stage==="falling"?"Falling":"Drone flipped";detail="Your flight ends on a flip. The round continues."
 }else if(sim.armed){
   name="Quick Start";task=live?(device===0?"Hold W to lift":"Left stick ↑"):"Motors ready";detail=live?"Raise throttle to climb off the mat.":"Wait for the countdown to finish."
 }else if(ready&&(!sim.started&&!game.endgame||sim.crashes&&sim.clock-sim.recoveredAt<6)){
   name="Pilot station";task=device===3?"Tap Take off":sim.crashes?"Relaunch with T":"Take off with T";
   detail=device===3?"Left stick for height and turns. Right stick to move.":game.robot>=0?"Use arrows to fly and W/S for height. 1–4 assigns your teammate a goal.":"Use arrows to fly. W and S change altitude."+(room?"":" X switches pilots.")
 }else if(game.endgame){
   name="Final 30 seconds";task=pathHints[sim.path];detail=sim.path<2?"Aim for "+teamGates[sim.path].z.toFixed(2)+" ft. Fly north.":"Land on a cube before time expires."
 }else if(game.job==="Covering"){
   name="Track "+(game.track+1)+" · Teamwork";task="Help on the way";detail="Line up behind the ball. Push when the paddle turns teal."
 }else if(["Holding","Helping"].includes(game.job)){
   name="Track "+(game.track+1)+" · Teamwork";task=game.job==="Holding"?"You push the ball":"Hold the switch";detail=game.job==="Holding"?"The switch is open. Fly slowly behind the ball.":"Your teammate will roll the ball. Stay over the paddle."
 }else if(sim.path>0){
   name="Flight path";task=pathHints[sim.path];detail="Finish under blue. Land on a cube."
 }
 else if(game.matchRules&&!game.endgame){name="Alliance · +"+b.bonus+" bonus";detail="Use downwash to push balls. Flight path opens at 0:30."}
 txt("briefName",name);txt("task",task);txt("detail",detail);
 $("brief").classList.toggle("armedHint",!load&&live&&sim.armed);
 if(!$("partner").hidden)crewHud();
 $("crash").hidden=load||!sim.down&&!(ready&&sim.clock-sim.recoveredAt<5);
 if(!$("crash").hidden)txt("crash",sim.stage==="falling"?"Hard hit · Falling":sim.down?"Flipped · Out for this round":device===3?"Upright · Tap Take off":"Upright · Press T to fly again");
 txt("supply","Load 1–2 · "+game.supply[0]+"    |    3–4 · "+game.supply[1]);
 if(game.done||sim.down)for(const center of centerSticks)center();
 for(const el of $("loads").children)el.disabled=!live||!game.supply[Number(el.dataset.do.slice(-1))>>1];
 flightControls(load,live,prep);
 view.placement=+slider.value/100;
 view.free=tracks.map((_,i)=>game.freeSpot(i,view.placement));
 for(const [i,el] of Array.from($("loads").children).entries()){
   el.classList.toggle("taken",!view.free[i]);
   el.title="Track "+(i+1)+(view.free[i]?" · Place ball":" · Spot blocked")
 }
 drawRadar($("map"),game,seat,view.placement,load||!room?view.free:null);
}
function frame(now){
 const elapsed=Math.max(0,(now-lastFrame)*.001);lastFrame=now;
 if(review){
   playbackFrame(now,elapsed);requestAnimationFrame(frame);return
 }
 if(inField){
   pollGamepad();pollShoulder();
   const sticks=dialog.open||document.hidden?zeroAxes:axes();
   if(room)room.update(now,Math.min(elapsed,.1),sticks);
   if(!localPause&&(!room||room.host)&&!game.done){
     const before=game.state,input=room?room.inputs:seat===0?[sticks,zeroAxes]:[zeroAxes,sticks];
     remainder+=Math.min(elapsed,game.state==="preflight"?.15:roundSeconds+countInSeconds+1);
     while(remainder>=.01&&!game.done){game.tick(.01,input);remainder-=.01}
     if(before!==game.state){changed=true;room?.publish();if(game.done)endScreen()}
   }
   if(changed||now-hudAt>=80){hud();hudAt=now}
 }
 if(changed||(inField&&!localPause&&!game.done&&now-renderAt>=30)){
   view.render(game,seat,!inField);renderAt=now;changed=false
 }
 requestAnimationFrame(frame)
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-do]");if(!b||b.disabled)return;
 b.blur();act(b.dataset.do)
});
document.addEventListener("keydown",e=>{
 if(review)return reviewKey(e);
 if(e.ctrlKey||e.altKey||e.metaKey||!inField||dialog.open)return;
 const k=e.code;
 if((k==="Enter"||k==="NumpadEnter")&&game.state==="preflight"&&!e.target.closest("button,input,select,a")){
   e.preventDefault();if(!e.repeat)act("start-timer");return
 }
 if(e.target===slider&&k.startsWith("Arrow"))return;
 if(stickKeys.includes(k)){e.preventDefault();keys.add(k);return}
 if(seat<2&&game.robot>=0&&/^Digit[0-4]$/.test(k)){
   e.preventDefault();if(!e.repeat)act("goal-"+k.slice(-1));return
 }
 const a=({KeyX:"swap",KeyN:"map",KeyH:"headless",Escape:"pause",Slash:"controls",Digit1:"load-0",Digit2:"load-1",Digit3:"load-2",Digit4:"load-3"})[k]||keymap[k];
 if(!a)return;
 e.preventDefault();if(!e.repeat)act(a)
});
document.addEventListener("keyup",e=>keys.delete(e.code));
function unfocus(){
 clearKeys();
 if(review){review.playing=false;changed=true;return}
 if(room&&!room.host&&seat<2)room.request("axes",zeroAxes);
 if(!room&&!dialog.open&&inField&&!game.done)menu("pause")
}
window.addEventListener("blur",unfocus);document.addEventListener("visibilitychange",()=>{if(document.hidden)unfocus()});
window.addEventListener("pagehide",()=>room?.shutdown());
window.addEventListener("resize",()=>{if(device===3)clearKeys();view.resize();changed=true;view.staticKey=null});
dialog.oncancel=e=>{e.preventDefault();closeMenu()};
document.addEventListener("fullscreenchange",()=>{$("fit").innerHTML=icon(document.fullscreenElement?"small":"full")});
$("join").onsubmit=e=>{e.preventDefault();connect(false)};
$("fill").onchange=()=>{if(room?.host){room.fill=$("fill").checked;room.sync()}};
$("orders").innerHTML=["Auto",1,2,3,4].map((n,i)=>btn("goal-"+i,n)).join("");
Array.from($("orders").children).forEach((b,i)=>b.title=i?"Prioritize goal "+i:"Balance goals (0)");
$("loads").innerHTML=tracks.map((_,i)=>btn("load-"+i,String(i+1))).join("");
Array.from($("loads").children).forEach((b,i)=>b.title="Place a ball on track "+(i+1));
slider.oninput=()=>$("distance").querySelector("output").value=(slider.value/100).toFixed(2)+" ft";
slider.addEventListener("pointerup",()=>slider.blur());
bindTouchSticks(()=>!review&&device===3&&inField&&seat<2&&(game.state==="live"||game.preparing)&&!sim.down&&!dialog.open&&!document.hidden);
selectDevice(device);
if(roomCodeOK(location.hash.slice(1))){$("code").value=location.hash.slice(1);$("code").focus()}
requestAnimationFrame(frame);
