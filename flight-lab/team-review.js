// Review uses a second simulation as a read-only model for the existing renderer.
// Results, room seats and paused live controls stay in place behind the overlay.
const reviewClock=t=>shortTime(Math.floor(t))+"."+Math.floor(t*10+1e-6)%10;
function openReview(){
 const tape=inField?game.tape:lastTape;
 if(!tape?.duration||inField&&page!=="pause"&&page!=="end")return;
 clearKeys();dialog.close();
 review=new TeamPlayback(tape,seat>=0?seat%2:0);
 review.map=seat>=2;
 $("landing").hidden=$("hud").hidden=true;
 $("backToRound").hidden=$("review").hidden=false;
 $("backToRound").querySelector("b").textContent=page==="end"?"Results":page==="pause"?"Back to pause":"Back";
 document.body.classList.add("reviewing");
 $("toast").classList.remove("active");
 $("rate").value="1";
 $("playhead").max=tape.duration;
 txt("playLength",reviewClock(tape.duration));
 const marks=$("cueMarks"),jump=$("jumpPlay");
 const list=$("eventList");
 marks.replaceChildren();list.replaceChildren();
 $("eventPanel").hidden=!tape.events.length;
 jump.replaceChildren(new Option("Jump to a play", "-1"));
 tape.events.forEach((e,i)=>{
   const marker=document.createElement("i");
   marker.dataset.kind=e.kind;marker.style.left=100*e.time/tape.duration+"%";
   marker.dataset.index=i;marker.title=reviewClock(e.time)+" · "+e.label;
   marks.append(marker);
   jump.add(new Option(reviewClock(e.time)+"  ·  "+e.label,i));
   const entry=document.createElement("button");
   entry.dataset.kind=e.kind;entry.dataset.do="moment-"+i;
   const time=document.createElement("time");time.textContent=reviewClock(e.time);
   entry.append(time,e.label);list.append(entry)
 });
 jump.disabled=!tape.events.length;
 lastFrame=performance.now();changed=true;
 paintReview();
 $("playToggle").focus({preventScroll:true})
}
function exitReview(restore=true){
 review=null;changed=true;lastFrame=performance.now();clearKeys();
 $("review").hidden=$("backToRound").hidden=true;
 document.body.classList.remove("reviewing");
 $("landing").hidden=inField;$("hud").hidden=!inField;
 if(restore&&inField){
   if(game.done)endScreen();
   else menu("pause")
 }
}
function reviewSeek(t){
 review.playing=false;review.seek(t);changed=true
}
function previousEvent(){
 const i=review.event;
 return i>=0&&review.time-review.tape.events[i].time<.05?i-1:i
}
function reviewCommand(a){
 const r=review;
 if(a==="return")return exitReview();
 if(a==="playback"){
   if(r.time>=r.tape.duration)r.seek(0);
   r.playing=!r.playing;lastFrame=performance.now()
 }else if(a==="forward"||a==="rewind")reviewSeek(r.time+(a==="forward"?5:-5));
 else if(a==="red"||a==="blue"){r.pilot=a==="red"?0:1;r.map=false}
 else if(a==="mapZoom")r.map=!r.map;
 else if(a==="overhead")r.map=true;
 else if(a.startsWith("moment-"))r.jump(+a.slice(7));
 else if(a==="previous")r.jump(previousEvent());
 else if(a==="next")r.jump(r.event+1);
 changed=true
}
function reviewKey(e){
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==="Escape"){e.preventDefault();exitReview();return}
 if(e.target.tagName==="SELECT"||e.code==="Space"&&e.target.closest("button"))return;
 const action=({Space:"playback",ArrowLeft:"rewind",ArrowRight:"forward",KeyN:"mapZoom"})[e.code];
 if(action){e.preventDefault();if(!e.repeat||action!=="playback")reviewCommand(action)}
}
$("playhead").oninput=e=>reviewSeek(+e.target.value);
$("cueMarks").onclick=e=>{
 if(e.target.dataset.index!=null){review.jump(+e.target.dataset.index);changed=true}
};
$("rate").onchange=e=>{review.rate=+e.target.value;e.target.blur()};
$("jumpPlay").onchange=e=>{
 if(+e.target.value===-1)reviewSeek(0);
 else review.jump(+e.target.value);
 changed=true;e.target.blur()
};
function paintAnalysis(r){
 const list=$("eventList"),active=list.children[r.event];
 if(list.offsetWidth&&r.highlight!==r.event){
   list.querySelector("[aria-current]")?.removeAttribute("aria-current");
   if(active){
     active.setAttribute("aria-current","true");
     if(active.offsetTop<list.scrollTop||active.offsetTop+active.offsetHeight>list.scrollTop+list.clientHeight)
       list.scrollTop=active.offsetTop-list.clientHeight*.4
   }else list.scrollTop=0;
   r.highlight=r.event
 }
 const chart=$("reviewChart");
 if(!chart.offsetWidth)return;
 chart.style.setProperty("--progress",100*r.time/r.tape.duration+"%");
 if(r.plotted===r.pilot)return;
 r.plotted=r.pilot;
 txt("chartTitle",(r.pilot?"Blue":"Red")+" flight");
 for(const speed of [false,true]){
   const cv=$(speed?"speedPlot":"heightPlot"),c=cv.getContext("2d"),color=speed?cyan:roleColor(r.pilot);
   const series=r.tape.frames.map(({data})=>{
     const p=data[4][r.pilot];return speed?hypot(p[6],p[7]):Math.max(0,p[2]-halfHeight)
   });
   const peak=Math.max(...series),h=cv.height,w=cv.width;
   txt(speed?"peakSpeed":"peakAlt","Peak "+peak.toFixed(1)+(speed?" ft/s":" ft"));
   c.clearRect(0,0,w,h);
   c.beginPath();
   series.forEach((v,i)=>c.lineTo(w*r.tape.frames[i].time/r.tape.duration,h-3-v*(h-9)/Math.max(peak,1)));
   c.lineWidth=3;c.strokeStyle=color;c.stroke();
   c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fillStyle=color+"29";c.fill()
 }
}
function paintReview(){
 const r=review,g=r.sim,pilot=g.pilots[r.pilot],p=pilot.p;
 const end=r.time>=r.tape.duration;
 const shape=r.playing?"pause":end?"reset":"play";
 const label=(r.playing?"Pause":end?"Restart":"Play")+" replay";
 html("playToggle",I(shape));
 $("playToggle").setAttribute("aria-label",label);$("playToggle").title=label+" (Space)";
 $("review").classList.toggle("overhead",r.map);
 $("routeMap").setAttribute("aria-label",r.map?"Return to pilot view":"Expand flight paths");
 $("routeMap").title=r.map?"Return to pilot view":"Show flight paths";
 for(const [i,b] of Array.from($("reviewViews").children).entries())
   b.setAttribute("aria-pressed",String(i===(r.map?2:r.pilot)));
 txt("replayPts",r.score.total+" pts");txt("replayLeft",shortTime(g.secondsLeft));
 const status=pilot.stage==="flipped"?"flipped":pilot.stage==="falling"?"falling":pilot.stage==="ready"&&pilot.crashes?"upright":"";
 txt("focusPilot",(r.pilot?"Blue":"Red")+(pilot.bot?" AI":"")+(status?" · "+status:""));
 $("focusPilot").style.color=roleColor(r.pilot);
 txt("replayAlt",Math.max(0,p.z-halfHeight).toFixed(1)+" ft");
 txt("replaySpeed",hypot(p.vx,p.vy).toFixed(1)+" ft/s");
 txt("replayHits",pilot.hits+(pilot.hits===1?" hit":" hits"));
 txt("playTime",reviewClock(r.time));
 const range=$("playhead"),jump=$("jumpPlay");
 range.value=r.time;range.setAttribute("aria-valuetext",reviewClock(r.time)+" elapsed");
 range.style.setProperty("--played",r.time/r.tape.duration*100+"%");
 if(jump!==document.activeElement&&jump.selectedIndex!==r.event+1)jump.selectedIndex=r.event+1;
 jump.dataset.kind=r.tape.events[r.event]?.kind||"";
 $("prevPlay").disabled=previousEvent()<0;
 $("nextPlay").disabled=r.event>=r.tape.events.length-1;
 if(!r.map)view.render(g,r.pilot);
 else paintAnalysis(r);
 const cv=$("reviewRadar");
 if(cv.offsetWidth){
   const size=r.map?960:400;
   if(cv.width!==size)cv.width=cv.height=size;
   drawRadar(cv,g,r.pilot,0,null,r)
 }
}
function playbackFrame(now,dt){
 const moving=review.playing;
 review.advance(dt);
 if(changed||moving&&(!review.playing||now-renderAt>=30)){
   paintReview();changed=false;renderAt=now
 }
}
