// Keep the tile fixed across Run, Stop and mode switches. Only New tile advances it.
const tileIndex={match:Math.floor(Math.random()*3),route:Math.floor(Math.random()*3),dispatch:Math.floor(Math.random()*6)};
function configureTile(){
 const lab=sim.sensorLesson;
 $("tileDock").hidden=!lab;
 $("tileRow").hidden=!!lab;
 const menu=$("samples");
 menu.querySelector('[value="challenge"]')?.remove();
 if(lab)menu.add(new Option("Student challenge","challenge"),2);
 document.body.classList.toggle("tileLab",!!lab);
 if(!lab)return;
 $("backRow").hidden=true;
 sim.setTile(...tilePairs[tileIndex[lab]]);
}
function tileAction(action){
 const lab=sim.sensorLesson;
 if(!lab||programWorker)return;
 if(action==="next"){
   if(!programMode&&sim.active)return;
   const n=sim.backCard?tilePairs.length:tileColors.length;
   tileIndex[lab]=(tileIndex[lab]+1+Math.floor(Math.random()*(n-1)))%n;
   goField(sim.index,sim.mode,sim.lesson);return
 }
 if(programMode||sim.done||sim.active)return;
 if(action==="stay")sim.stayPut();
 if(action==="scan")sim.scanTile(readInstruments(sim).colors);
 if(sim.objective==="matchLED"&&tileColors.includes(action)){
   sim.light={rgb:palette[action],level:1,mode:"solid",speed:1,start:sim.clock};
   sim.checkLED()
 }
 dirty=true;refresh()
}
function tileChip(name){
 const col=palette[name]?ledHex(palette[name]):"#758ba0";
 return '<i style="--chip:'+col+'"></i>'+name
}
function refreshTile(){
 const s=sim,d=readInstruments(s),show=!!s.step||!!s.tileReads;
 let tools="",reading="";
 for(const [i,side] of ["Front","Back"].entries()){
   const col=show?(s.active?(i&&s.backCard||s.card):d.colors[i]):"Ready";
   const values=s.sensorLesson==="match"&&!s.active&&show&&col!=="Unknown"?'<div class="rgbLine">'+d.rgb[i].join(" ")+'</div>':"";
   reading+='<div><small>'+(s.active?'Saved ':'')+side+'</small><b>'+tileChip(col)+'</b>'+values+'</div>'
 }
 if(s.sensorLesson==="match"&&s.light){
   reading+='<div><small>LED</small><b><i style="--chip:'+ledHex(d.led)+'"></i>RGB</b></div>'
 }
 if(!programMode&&s.objective==="matchLED"){
   tools=tileColors.map(n=>button("tile-"+n,tileChip(n),"",'aria-label="Set LED to '+n+'"')).join("")
 }else if(!programMode&&s.objective==="stay"){tools=button("tile-stay","Stay grounded","tileScan")
 }else if(!programMode&&!s.step){
   tools=button("tile-scan","Read tile","tileScan")
 }else if(!show){
   tools='<span>Run to read</span>'
 }else if(s.started||s.active||s.tileReads){
   tools='<span>Launch</span><b>'+tileChip(s.card)+'</b>'+(s.backCard?'<span>→</span><b>'+tileChip(s.backCard)+'</b>':"")
 }
 if(!programWorker&&(programMode||(!s.active&&!s.done&&s.objective!=="matchLED")))tools+=button("tile-next","New tile","");
 html("tileReadout",reading);html("tileTools",tools);
}
function tileResult(){
 const s=sim;
 return '<p class="scanReport">Launch '+tileChip(s.card)+(s.backCard?' / '+tileChip(s.backCard):"")+' &nbsp; Landing '+tileChip(readInstruments(s).colors[0])+'</p>'
}
function tileGuide(){
 const task={
   match:'Use <code>get_front_color("rgb")</code> to set the LED. Keep the RGB values from H. Which RGB value is largest?',
   route:'Save <code>color = drone.get_front_color()</code> on H. <b>if red</b> fly to A and land. <b>elif green</b> switch on with <code>drone.set_magnet(boost)</code>, collect the crate, fly to C, release with <code>drone.set_magnet(off)</code> and land. <b>else</b> use <code>pass</code> to stay on H.',
   dispatch:'Use <code>front, back = drone.get_colors()</code>. Front selects load 1, 2 or 3. Back chooses pad A, B or C. Lower the virtual hook with <code>drone.set_hook(hold)</code>. Check <code>sim_loaded()</code> before flying to the pad. Hover, then call <code>drone.set_hook(drop)</code>.'
 };
 return task[sim.sensorLesson]+'<br><br>Save the reading on the ground. Both downward sensors report <code>Unknown</code> during flight. Select <b>New tile</b> to test the same program with different colors.<br><br>Choose <b>Examples → Student challenge</b> to finish the missing code. Choose <b>Level starter</b> for the worked example.'
}
