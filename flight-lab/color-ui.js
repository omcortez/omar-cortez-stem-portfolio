// Keep the tile fixed across Run, Stop and mode switches. Only New tile advances it.
const tileIndex={match:0,route:0,dispatch:0};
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
   tileIndex[lab]=(tileIndex[lab]+1)%(sim.backCard?tilePairs.length:tileColors.length);
   goField(sim.index,sim.mode,sim.lesson);return
 }
 if(programMode||sim.done||sim.active)return;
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
   const col=show?d.colors[i]:"Ready";
   const values=s.sensorLesson==="match"&&show&&col!=="Unknown"?'<div class="rgbLine">'+d.rgb[i].join(" ")+'</div>':"";
   reading+='<div><small>'+side+'</small><b>'+tileChip(col)+'</b>'+values+'</div>'
 }
 if(s.sensorLesson==="match"&&s.light){
   reading+='<div><small>LED</small><b><i style="--chip:'+ledHex(d.led)+'"></i>RGB</b></div>'
 }
 if(!programMode&&s.objective==="matchLED"){
   tools=tileColors.map(n=>button("tile-"+n,tileChip(n),"",'aria-label="Set LED to '+n+'"')).join("")
 }else if(!programMode&&!s.step){
   tools=button("tile-scan","Read tile","tileScan")
 }else if(!show){
   tools='<span>Run to read</span>'
 }else if(s.started||s.active){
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
   match:'Use <code>get_front_color("rgb")</code> to set the LED. Compare the name before takeoff, in flight and after landing. Which RGB value is largest?',
   route:'Read the front sensor on H and use <code>if</code> and <code>elif</code> to pick a pad. Red goes to A, green to B, blue to C. After landing, print whether the two readings agree.',
   dispatch:'Use <code>front, back = drone.get_colors()</code>. Front selects load 1, 2 or 3. Back chooses pad A, B or C. Lower the virtual hook with <code>sim_hook()</code>. Check <code>sim_loaded()</code> before flying to the pad. Hover, then call <code>sim_drop()</code>.'
 };
 return task[sim.sensorLesson]+'<br><br>Save the reading on the ground. Both downward sensors report <code>Unknown</code> above 4 cm in this simulator. Select <b>New tile</b> to test the same program with different colors.<br><br>Choose <b>Examples → Student challenge</b> to finish the missing code. Choose <b>Level starter</b> for the worked example.'
}
