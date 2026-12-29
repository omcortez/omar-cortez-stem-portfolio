// Each phase keeps its own heading. Only the full course starts on the green mat.
const laneNames=["Left","Center","Right"],windNames=["North","NE","East","SE","South","SW","West","NW"];
const startChoices={};
let launchDraft=null;
try{
 const prefs=JSON.parse(sessionStorage.getItem("owlflight.setup.v1")||"{}");
 for(let i=1;i<=4;i++){
   const opt=prefs?.[i];
   if(opt&&[0,1,2].includes(opt.slot)&&Number.isInteger(opt.startDegrees)&&opt.startDegrees>=0&&opt.startDegrees<360)
     startChoices[i]={slot:opt.slot,startDegrees:opt.startDegrees}
 }
}catch{}
function allowSetup(){
 return sim.skills&&!skillStart&&!programWorker&&(programMode||(!sim.started&&!sim.active&&!sim.armed))
}
function showSetup(){
 if(!allowSetup())return;
 clearKeys();page="start";
 launchDraft={slot:sim.slot,startDegrees:sim.startDegrees};
 const mat=sim.from===1;
 const lanes=mat?'<div class="launchSlots" role="group" aria-label="Starting position">'+
   laneNames.map((name,i)=>button("lane-"+i,name,"",'id="startLane'+i+'"')).join("")+'</div>':
   '<p class="drillStart">Phase '+sim.from+' uses its practice checkpoint. For all three positions, choose Practice field in Skills.</p>';
 frame("Start setup",'<div id="launchForm">'+
   '<div class="launchTop"><span>'+(mat?'Launch strip · 42 × 12 in':'Phase '+sim.from+' · Practice')+'</span><b>↑ North</b></div>'+
   '<div id="launchPreview" role="img"></div>'+lanes+
   '<div class="bearingLine"><label for="bearing">Heading</label><output id="headingReadout" for="bearing"></output></div>'+
   '<div class="bearingAdjust">'+button("minus15","−15°","secondary",'aria-label="Rotate left 15 degrees"')+
   '<input id="bearing" type="range" min="0" max="359" step="1" aria-label="Heading in degrees">'+
   button("plus15","+15°","secondary",'aria-label="Rotate right 15 degrees"')+'</div>'+
   options([0,90,180,270].map(d=>["bearing-"+d,windNames[d/45],false]))+
   '<div class="rangeLine">'+I("target")+'<span>Front sensor</span><b id="launchRange"></b></div>'+
   '<p class="launchNote" id="startNote"></p>'+
   actions(button("defaultStart","Reset setup"),button("applyStart",programMode&&sim.started?"Reset & apply":"Apply start","primary"))+'</div>',true);
 if(mat)$("launchPreview").onclick=e=>{
   const b=$("launchPreview").getBoundingClientRect();
   const x=(e.clientX-b.left)*360/b.width,y=(e.clientY-b.top)*166/b.height;
   if(x>=15&&x<345&&y>=56&&y<=150)startAction("lane-"+Math.floor((x-15)/110))
 };
 $("bearing").oninput=e=>{launchDraft.startDegrees=Number(e.target.value);drawLaunch()};
 drawLaunch()
}
function drawLaunch(){
 const probe=new SkillsFlight(sim.mode,sim.from,launchDraft);
 const {slot,startDegrees:deg,p}=probe,onMat=probe.from===1;
 const x=onMat?15+110*(slot+.5):180, y=onMat?103:78;
 const r=ranges(probe)[0],face=windNames[Math.round(deg/45)%8];
 const beamLength=onMat&&cos(p.yaw)>0?Math.min(470,63/cos(p.yaw)):470;
 const filled=(s,color)=>'<rect x="'+s+'" y="56" width="110" height="94" fill="'+color+'"/>';
 let floor=onMat?'<path stroke="#ec5668" stroke-width="2" d="M15 22H119M241 22H345"/><text x="180" y="26" text-anchor="middle" fill="#ffacb5">TO RED ARCH</text>'+
    filled(15,"#116053")+filled(125,"#116053")+filled(235,"#116053")+filled(15+110*slot,"#148a73")+
    '<path stroke="#91ffe5" stroke-opacity=".6" fill="none" stroke-dasharray="5 4" d="M125 56V150M235 56V150"/><path stroke="#6cd5c6" fill="none" d="M15 56H345V150H15Z"/>':
    '<circle cx="180" cy="78" r="58" stroke="#7aeed3" stroke-opacity=".45" stroke-dasharray="3 4" fill="#133246"/>';
 const rotors=[-1,1].map(i=>[-1,1].map(j=>'<circle cx="'+i*11.3+'" cy="'+j*11.3+'" r="9.8" fill="#0e2636" stroke="'+(j<0?"#ffc166":"#dbfffa")+'" stroke-width="2.4"/><circle cx="'+i*11.3+'" cy="'+j*11.3+'" r="3" fill="#9aafbb"/>').join("")).join("");
 $("launchPreview").innerHTML='<svg viewBox="0 0 360 166" aria-hidden="true">'+floor+'<g transform="translate('+x+' '+y+') rotate('+deg+')">'+
   '<path d="M0 -22V-'+beamLength+'" stroke="#a4ffe8" stroke-width="2" stroke-dasharray="5 4"/><path d="M-7 -30L0 -41L7 -30Z" fill="#a4ffe8"/>'+rotors+
   '<path d="M-8 -9L0 -20L8 -9V17H-8Z" fill="white" stroke="#0a2031" stroke-width="2"/><circle cy="-7" r="3.6" fill="#097f78"/></g></svg>';
 $("launchPreview").setAttribute("aria-label",(onMat?laneNames[slot]:"Practice checkpoint")+", facing "+deg+" degrees");
 for(const b of document.querySelectorAll("#launchForm button[data-do]")){
   const [what,n]=b.dataset.do.split("-");
   if(what!=="lane"&&what!=="bearing")continue;
   const chosen=Number(n)===(what==="lane"?slot:deg);
   b.classList.toggle("on",chosen);b.setAttribute("aria-pressed",String(chosen))
 }
 $("bearing").value=String(deg);
 setText("headingReadout",deg3(p.yaw)+" · "+face);
 setText("launchRange",r===999?"999 · out of range":r+" cm");
 const note=onMat&&deg===0?"Forward goes straight under the red arch.":onMat&&deg===90?"Roll left to pass under the red arch.":"The arrow shows where the front sensor points.";
 setText("startNote",note+(programMode?" Python X starts forward and Y left.":""))
}
function startAction(a){
 if(page!=="start"||!launchDraft||!allowSetup())return;
 const [kind,n]=a.split("-");
 if(kind==="lane")launchDraft.slot=Number(n);
 else if(kind==="bearing")launchDraft.startDegrees=Number(n);
 else if(a==="minus15"||a==="plus15")launchDraft.startDegrees=(launchDraft.startDegrees+(a==="minus15"?345:15))%360;
 else if(a==="defaultStart")launchDraft={slot:1,startDegrees:90};
 else if(a==="applyStart"){
   const cam=view,locked=sim.stage==="locked",level=sim.speedLevel;
   startChoices[sim.from]={...launchDraft};
   try{sessionStorage.setItem("owlflight.setup.v1",JSON.stringify(startChoices))}catch{}
   goField(4,sim.mode,-1,sim.from);
   if(locked&&!programMode)sim.stage="locked";
   sim.setSpeed(level);view=cam;dirty=true;refresh();updateSensors();return
 }
 drawLaunch()
}
