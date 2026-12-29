let soloTape=null,review=null,filmCamera=null,changed=false,lastFrame=0,renderAt=0;
const lastSkills=[null,null],txt=setText,roleColor=()=>gold;
const shortTime=n=>Math.floor(n/60)+":"+numbered(Math.floor(n%60));
function saveSkillsReplay(){
 if(!soloTape||!sim.skills)return;
 soloTape.capture(sim,true);
 if(soloTape.duration)lastSkills[+!!sim.autonomous]=soloTape
}
function replayLink(lastMode=null){
 const tape=lastMode==null?soloTape:lastSkills[+lastMode];
 if(!tape?.duration||sim.autonomous&&sim.limit&&(programWorker||sim.started&&!sim.done))return "";
 const label=lastMode!=null?"Watch last replay":sim.done?"Watch replay":"Replay so far";
 return actions(button(lastMode==null?"reviewSkills":lastMode?"lastAuto":"lastPilot",I("play")+label,"secondary reviewLink"))
}
function openReview(tape){
 if(!tape?.duration||sim.autonomous&&sim.limit&&(programWorker||sim.started&&!sim.done))return;
 clearKeys();muteNotes();review=new SkillsPlayback(tape);
 $("skillsCinema").showModal();$("review").hidden=false;
 const choices=$("soloView");
 choices.replaceChildren(...[4,0,1,2,3,5].map(v=>new Option(views[v],v)));
 choices.value="4";
 txt("filmTitle",review.chartName+" · Replay");
 const labels=$("reviewScore").querySelectorAll("small");
 labels[0].textContent="Score";labels[1].textContent=tape.limit?"Time left":"Elapsed";
 $("eventPanel").querySelector("small").textContent="Flight events";
 $("eventPanel").setAttribute("aria-label","Flight events");
 filmCamera=new Camera($("film"));filmCamera.quality=camera.quality;filmCamera.resize();
 setupReview(tape)
}
function exitReview(){
 if(!review)return;
 review=filmCamera=null;
 $("review").hidden=true;$("skillsCinema").close();clearKeys();
 last=renderedAt=performance.now();dirty=true
}
$("soloView").onchange=e=>{review.map=false;changed=true;e.target.blur()};
$("skillsCinema").addEventListener("cancel",e=>{e.preventDefault();exitReview()});
function paintReview(){
 const r=review,s=r.sim,p=s.p;
 paintDeck(r);
 $("mapZoom").setAttribute("aria-pressed",String(r.map));
 txt("replayPts",s.score+" pts");
 txt("replayLeft",formatTime(s.limit?Math.max(0,s.limit-r.time):r.time));
 txt("focusPilot",s.down?s.stage==="falling"?"Falling":"Flipped":s.stage==="ready"?"Grounded":s.autonomous?"Run "+(s.resets+1):"Lap "+s.lap);
 txt("replayAlt",p.z.toFixed(1)+" ft");
 txt("replaySpeed",hypot(p.vx,p.vy,p.vz).toFixed(1)+" ft/s");
 txt("replayHits",s.hits+(s.hits===1?" hit":" hits"));
 if(!r.map)filmCamera.paint(s,+$("soloView").value,reticle);
 else paintAnalysis(r);
 const cv=$("reviewRadar");
 if(cv.offsetWidth){
   const size=r.map?960:400;
   if(cv.width!==size)cv.width=cv.height=size;
   skillsMap(cv,s,r.map,r)
 }
}
function skillsPath(c,X,Y,r,large){
 const list=r.tape.frames;
 c.save();c.lineJoin="round";c.lineCap="round";
 for(const recent of [false,true]){
   c.strokeStyle=recent?"#52ffda":"#94c9d999";c.lineWidth=(large?6:4)*(recent?1:.68);
   c.beginPath();
   let start=0;
   if(recent){start=r.index;while(start>0&&list[start].time>r.time-5)start--}
   for(let i=start;i<=r.index;i++){
     const f=list[i];
     if(i===start||list[i-1].segment!==f.segment)c.moveTo(X(f.p.x),Y(f.p.y));
     else c.lineTo(X(f.p.x),Y(f.p.y))
   }
   c.lineTo(X(r.sim.p.x),Y(r.sim.p.y));c.stroke()
 }
 c.restore()
}
