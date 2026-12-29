// The launch sequence runs before either official clock. Drone resets do not
// reset this state, so a Python match has one countdown and one final cue.
let skillStart=null,goUntil=0,finishTick=Infinity,skillSounds=true;
try{skillSounds=localStorage.getItem("owlflight.skillSounds")!=="off"}catch{}
function skillBeep(hz,duration){
 if(!skillSounds||!soundOn||!speaker||document.hidden)return;
 const t=speaker.currentTime,osc=speaker.createOscillator(),gain=speaker.createGain();
 osc.frequency.value=hz;gain.gain.value=0;
 gain.gain.linearRampToValueAtTime(.095,t+.009);
 gain.gain.setValueAtTime(.095,t+duration*.6);
 gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
 osc.connect(gain).connect(speaker.destination);osc.start();osc.stop(t+duration+.01)
}
function clearCount(){
 skillStart=null;goUntil=0;$("skillCount").hidden=true
}
function resetSkillsSession(){
 clearCount();finishTick=Infinity;soloTape=null;
 $("skillImpact").hidden=true;$("timer").classList.remove("lastTen")
}
function countDigit(n){
 setText("skillCount",n||"GO");$("skillCount").hidden=false;
 $("skillCount").classList.toggle("goNow",!n);
 if(sim.autonomous)statusLab(n?"Starting in "+n:"GO");
 skillBeep(n?540:1020,n?.115:.28)
}
function beginCount(start,quick=false){
 if(skillStart)return;
 if(skillSounds)initSound();
 skillStart={start,seconds:0,digit:3,quick};
 last=performance.now();accumulator=0;
 countDigit(3);dirty=true;refresh()
}
function runCount(elapsed){
 const c=skillStart;
 if(c.quick&&sim.armed)sim.blades+=elapsed*26;
 c.seconds+=elapsed;
 const n=Math.max(0,3-Math.floor(c.seconds));
 if(n===c.digit)return;
 c.digit=n;
 if(n===0){
   skillStart=null;last=performance.now();accumulator=0;
   if(c.quick&&(!sim.armed||axes()[1]<=.12)){
     clearCount();dirty=true;refresh();return
   }
   countDigit(0);goUntil=last+680;
   if(!sim.pick)soloTape=new SkillsTape(sim);c.start();
   dirty=true;refresh()
 }else countDigit(n)
}
function skillsAction(a){
 if(a==="reviewSkills"){openReview(soloTape);return true}
 if(a==="lastPilot"||a==="lastAuto"){openReview(lastSkills[+(a==="lastAuto")]);return true}
 if(!sim.skills)return false;
 if(a==="timerSound"){
   skillSounds=!skillSounds;
   try{localStorage.setItem("owlflight.skillSounds",skillSounds?"on":"off")}catch{}
   if(skillSounds)initSound();
   menu("gear");return true
 }
 if(programMode)return false;
 if(skillStart&&["take","go","arm","power","powerSlow","land","lock","finish"].includes(a)){
   if(["land","lock","arm"].includes(a)){clearCount();sim.action("land");dirty=true;refresh()}
   return true
 }
 if(!sim.started&&!sim.done&&sim.stage==="ready"&&!dialog.open&&(a==="go"||a==="take")){
   beginCount(()=>sim.action("take"));return true
 }
 if(a==="arm"&&skillSounds)initSound();
 return false
}
function skillCues(){
 if(!sim.skills&&!sim.pick)return;
 if(goUntil&&performance.now()>=goUntil)clearCount();
 const remaining=sim.limit&&sim.started?Math.ceil(sim.limit-sim.time-1e-8):Infinity;
 $("timer").classList.toggle("lastTen",remaining<=10&&!sim.done);
 if(remaining<finishTick&&remaining<=10&&(!sim.done||remaining===0)){
   finishTick=remaining;
   skillBeep(remaining===0?415:remaining<=3?930:715,remaining===0?.65:remaining<=3?.15:.085)
 }
 const msg=sim.done?"":sim.stage==="falling"?"Hard hit · Falling":
   sim.stage==="flipped"?(sim.autonomous?"Flipped · Reset drone":"Flipped · Finish run"):
   sim.stage==="ready"&&!sim.armed&&sim.clock-sim.recoveredAt<4?(sim.autonomous?"Upright · Ready to launch":"Upright · Take off to continue"):"";
 $("skillImpact").hidden=!msg;
 if(msg){setText("skillImpact",msg);$("skillImpact").classList.toggle("upright",sim.stage==="ready")}
}
// An Xbox or USB controller alone does not grant the browser audio permission.
function primeSkillsSound(){
 if(sim.skills&&skillSounds&&(!speaker||speaker.state==="suspended"))initSound()
}
window.addEventListener("pointerdown",primeSkillsSound);
window.addEventListener("keydown",primeSkillsSound)
