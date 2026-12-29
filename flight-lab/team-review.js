// Review uses a second simulation as a read-only model for the existing renderer.
// Results, room seats and paused live controls stay in place behind the overlay.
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
 setupReview(tape)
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
function paintReview(){
 const r=review,g=r.sim,pilot=g.pilots[r.pilot],p=pilot.p;
 paintDeck(r);
 for(const [i,b] of Array.from($("reviewViews").children).entries())
   b.setAttribute("aria-pressed",String(i===(r.map?2:r.pilot)));
 txt("replayPts",r.score.total+" pts");txt("replayLeft",shortTime(g.secondsLeft));
 const status=pilot.stage==="flipped"?"flipped":pilot.stage==="falling"?"falling":pilot.stage==="ready"&&pilot.crashes?"upright":"";
 txt("focusPilot",(r.pilot?"Blue":"Red")+(pilot.bot?" AI":"")+(status?" · "+status:""));
 $("focusPilot").style.color=roleColor(r.pilot);
 txt("replayAlt",Math.max(0,p.z-halfHeight).toFixed(1)+" ft");
 txt("replaySpeed",hypot(p.vx,p.vy).toFixed(1)+" ft/s");
 txt("replayHits",pilot.hits+(pilot.hits===1?" hit":" hits"));
 if(!r.map)view.render(g,r.pilot);
 else paintAnalysis(r);
 const cv=$("reviewRadar");
 if(cv.offsetWidth){
   const size=r.map?960:400;
   if(cv.width!==size)cv.width=cv.height=size;
   drawRadar(cv,g,r.pilot,0,null,r)
 }
}
