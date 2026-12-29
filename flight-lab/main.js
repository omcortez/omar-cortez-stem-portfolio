let last=performance.now(),accumulator=0,lastUI=0,batch=0,frames=0,fps=0;
const dt=1/100;
let renderedAt=last;
// Count stick motion between frames, including short taps on slower computers.
function advance(){
 if(review)return;
 const t=performance.now(),elapsed=clamp((t-last)/1000,0,sim.pick&&sim.started?245:1);last=t;
 if(skillStart){
   if(!dialog.open&&!document.hidden)runCount(elapsed);
   return
 }
 if(sim.autonomous&&sim.limit&&sim.started){
   if(!syncAutoClock()||document.hidden)return;
   playTimeline(elapsed);if(!sim.done)soloTape?.capture(sim);return
 }
 const obscured=dialog.open||document.hidden;
 if(obscured&&!(sim.pick&&sim.started))return;
 if(programMode){playTimeline(elapsed);if(sim.autonomous&&!sim.done)soloTape?.capture(sim);return}
 if(sim.done)return;
 const input=obscured||elapsed>.65?zeroAxes:axes();sim.cameraMode=view;accumulator+=elapsed;
 if((sim.skills||sim.pick)&&!sim.started&&sim.armed&&input[1]>.12){
   beginCount(()=>sim.action("quickLift"),true);return
 }
 while(accumulator>=dt&&!sim.done){
   const p=sim.p,{vx,vy,vz,pitch,roll}=p,stage=sim.stage;
   if(sim.active)sim.airtime=(sim.airtime||0)+dt;
   sim.tick(dt,input);accumulator-=dt;
   if(soloTape)soloTape.capture(sim);
   sim.ax=(p.vx-vx)/dt;sim.ay=(p.vy-vy)/dt;sim.az=(p.vz-vz)/dt;
   sim.pitchRate=(p.pitch-pitch)/dt;sim.rollRate=(p.roll-roll)/dt;
   if(stage==="landing"&&sim.stage==="ready")sim.landings=(sim.landings||0)+1;
   if((stage==="lifting"||stage==="ready")&&sim.stage==="flying")sim.launches=(sim.launches||0)+1
 }
 sim.sticks=input;sim.buttons=buttonBits();
}
function update(now,fallback=false){
 if(!fallback)requestAnimationFrame(update);
 if(review){
   const dt=Math.max(0,(now-lastFrame)/1000);lastFrame=now;
   playbackFrame(now,dt);return
 }
 if(now<renderedAt+5&&!dirty)return;
 const elapsed=Math.max(0,(now-renderedAt)/1000);renderedAt=now;
 if(device===1||page==="controls")pollGamepad();
 pollShoulder();
 if(dialog.open){
   if((sim.autonomous||sim.pick)&&sim.limit&&sim.started&&!sim.done){
     advance();
     if(sim.pick&&sim.done&&!programMode){remember();menu("result");return}
     if(sim.pick&&page==="pickScore")updatePickPanel()
   }
   if(now-lastUI>100){liveInput();if(sim.autonomous)refreshMatchDialog();lastUI=now}
 }else{
   const wasMoving=sim.swarm?!!programWorker:sim.active||sim.armed||sim.stage==="falling"||sim.engine>.002||sim.cargo.some(c=>c.state==="falling");
   advance();
   if(wasMoving){
     batch+=elapsed;frames++;
     if(batch>=1){
       fps=Math.round(frames/batch);batch=0;frames=0;
       if(fps<28&&camera.quality>.62){camera.quality=Math.max(.62,camera.quality*.8);camera.resize();dirty=true}
     }
   }else if(camera.quality<1){
     camera.quality=1;camera.resize();dirty=true;batch=0;frames=0;
   }
   if(dirty||wasMoving||sim.active||sim.done||sim.buddy?.active){camera.paint(sim,view,reticle);dirty=false}
   if(now-lastUI>52||(!programMode&&sim.done)){refresh();updateSensors();lastUI=now}
   if(!programMode&&sim.done){saveSkillsReplay();remember();menu("result")}
 }
 skillCues()
}
document.addEventListener("click",e=>{
 const b=e.target.closest("button[data-do]");
 if(b){b.blur();act(b.dataset.do)}
 else if(e.target===dialog){
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMenu()
 }
});
dialog.addEventListener("cancel",e=>{e.preventDefault();closeMenu()});
function fit(){
 if(review){filmCamera.resize();changed=true}
 camera.resize();camera.paint(sim,view,reticle);dirty=true
}
window.addEventListener("resize",fit);document.addEventListener("fullscreenchange",()=>{$("fullIcon").innerHTML=icon(document.fullscreenElement?"small":"full");fit()});
function deepLink(){
 if(review)exitReview();
 if(location.hash==="#fields")return menu("fields");
 if(["#pick-teamwork","#pick-skills","#pick-auto"].includes(location.hash))return openPick(location.hash.slice(6));
 if(location.hash==="#teamwork")return location.replace("teamwork/");
 if(location.hash==="#swarm"||location.hash==="#program-6")return beginSwarm();
 if(location.hash==="#skills-auto")return setProgramMode(true,4,"timed",-1);
 if(location.hash==="#skills-auto-practice")return setProgramMode(true,4,"practice",-1);
 const codeLink=location.hash.match(/^#program(?:-(lesson-)?(\d+))?$/);
 if(codeLink){
   const id=Number(codeLink[2]||1)-1;
   if(codeLink[1]&&lessons[syllabus[id]-1])return setProgramMode(true,lessons[syllabus[id]-1].field,"lesson",syllabus[id]-1);
   return setProgramMode(true,id>=0&&id<=4?id:0,id===4?"timed":"practice",-1)
 }
 if(programMode&&location.hash)setProgramMode(false,sim.swarm||sim.pick?0:sim.index);
 if(location.hash==="#lessons")return menu("lessons");
 if(location.hash==="#skills")return menu("skills");
 if(location.hash==="#skills-practice")return goField(4,"practice");
 if(location.hash==="#skills-run")return goField(4,"timed");
 let m=location.hash.match(/^#(lesson|field|timed|free|pilot)-([1-9]\d?)$/);
 if(!m)return;
 let n=Number(m[2])-1;
 if(m[1]==="pilot"&&fields[n]){
   educationPilot=true;camera.pilotSpot=0;return goField(n,"practice")
 }
 if(m[1]==="lesson"&&lessons[n])goField(lessons[n].field,"lesson",n);
 if(m[1]!=="lesson"&&fields[n])goField(n,m[1]==="field"?"practice":m[1]);
}
window.addEventListener("hashchange",deepLink);
// Some school browsers throttle animation callbacks during screen sharing.
setInterval(()=>{
 if(review)return;
 if(sim.autonomous&&sim.started&&sim.limit&&(dialog.open||document.hidden)){
   if(syncAutoClock()&&!document.hidden&&performance.now()-last>25)advance();
   return
 }
 if(sim.pick&&sim.started&&!sim.done&&(dialog.open||document.hidden)){
   if(performance.now()-last>25){advance();if(sim.done&&!programMode){remember();menu("result")}}return
 }
 if(dialog.open||document.hidden||!sim.started)return;
 const now=performance.now();
 if(now-renderedAt>28)update(now,true);
 else if(!sim.done)advance()
},30);
selectDevice(device);bindInputs();initStudio();initSwarm();deepLink();fit();refresh();requestAnimationFrame(update);
