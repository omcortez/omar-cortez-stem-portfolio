// Browser inputs are read locally. There is no radio flight-command path.
const names=["Keyboard","Xbox","CoDrone EDU","Touch"];
const commands=[
 ["Altitude","W / S","Left stick ↕","Left stick ↕"],
 ["Yaw","A / D","Left stick ↔","Left stick ↔"],
 ["Pitch","↑ / ↓","Right stick ↕","Right stick ↕"],
 ["Roll","← / →","Right stick ↔","Right stick ↔"],
 ["Take off","T","A","Hold L1 for 3 s"],
 ["Quick Start","Q, then W","↘ + ↙, then left ↑","↘ + ↙, then left ↑"],
 ["Land","L","B","Hold L1 for 3 s or L2"],
 ["Power on","P","Y","H when locked"],
 ["Propeller lock","Space","X","S"],
 ["Cycle S1, S2, S3","M","Left stick click","Tap L1"],
 ["Change view","C","View","P"],
 ["Aim reticle","R","D-pad left","← in flight"],
 ["More telemetry","V","D-pad right","→ in flight"],
 ["Magnet / Hook","1 / 2","D-pad up / down","← / → on ground"],
 ["Hook / magnet toggle","G","LB","↑ or R2"],
 ["Drop payload","F","RB","R1"],
 ["Preflight","O","Right stick click","On screen"],
 ["Pause / resume","Esc","Menu","On screen"],
 ["Hide instruments","H","On screen","On screen"],
 ["Expand map","N","On screen","On screen"]
];
const keymap={KeyT:"take",KeyL:"land",KeyP:"power",Space:"lock",KeyM:"speed",KeyQ:"arm",KeyC:"cam",KeyR:"reticle",KeyV:"telemetry",Digit1:"magnet",Digit2:"motor",KeyG:"hook",KeyF:"drop",KeyO:"preflight",KeyH:"hide",KeyN:"map",Slash:"controls"};
const eduKeys=["KeyQ","KeyE","KeyU","KeyI","KeyM","KeyP","KeyT","KeyF","KeyG","KeyL","Space","KeyC"];
function buttonBits(){
 if(device===2)return edu.buttons;
 if(device===1&&gamepad){
   // Map the main 12 virtual inputs onto standard gamepad buttons.
   return [0,1,5,4,10,3,12,14,15,13,2,8].reduce((mask,n,i)=>gamepad.buttons[n]?.pressed?mask|1<<i:mask,0)
 }
 return eduKeys.reduce((mask,k,i)=>keys.has(k)?mask|1<<i:mask,0)
}
const stickKeys=["KeyW","KeyS","KeyA","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"];
const xboxActions=["take","land","lock","power","hook","drop",null,null,"cam","pause","speed","preflight","magnet","motor","reticle","telemetry"];
const eduActions=[[514,"land"],[1024,"lock"],[2048,"cam"],[72,"hook"],[4,"drop"],[16,"powerSlow"],[128,"left"],[256,"right"]];
const deviceIcons=["keyboard","controls","usb","hand"];
const keys=new Set(),fingers=[0,0,0,0],edu={port:null,reader:null,writer:null,stickAt:0,values:[0,0,0,0],buttons:0,bytes:[],timer:null,busy:false,opening:false};
let gamepad=null,previous=[],usbText="Connect only the controller. Keep your physical drone off.",device=matchMedia("(pointer:coarse)").matches?3:0;
const smooth=v=>Math.abs(v)<.11?0:Math.sign(v)*Math.pow(clamp((Math.abs(v)-.11)/.89,0,1),1.25);
// L1 is one gesture. Repeated Press packets do not re-trigger it.
let shoulderAt=null;
function pilotInput(){
 return device===2&&!dialog.open&&!document.hidden&&(typeof programMode==="undefined"||!programMode)
}
function pollShoulder(released=false){
 if(shoulderAt===null)return;
 const elapsed=performance.now()-shoulderAt;
 if(!pilotInput()){shoulderAt=null;return}
 if(elapsed>=3000){
   shoulderAt=null;
   act(sim.active?"land":"take");
 }else if(released){
   shoulderAt=null;act("speed")
 }
}
const centerSticks=[];
function clearKeys(){shoulderAt=null;keys.clear();fingers.fill(0);for(const center of centerSticks)center()}
function axes(){
 if(device===1&&gamepad&&!keys.size){
   let a=gamepad.axes;return [a[0],-a[1],a[2],-a[3]].map(v=>smooth(v||0))
 }
 if(device===2&&!keys.size)return edu.stickAt&&performance.now()-edu.stickAt<450?edu.values.map(smooth):zeroAxes;
 if(device===3&&!keys.size)return fingers;
 const k=code=>+keys.has(code);
 return [k("KeyD")-k("KeyA"),k("KeyW")-k("KeyS"),k("ArrowRight")-k("ArrowLeft"),k("ArrowUp")-k("ArrowDown")];
}
function pollGamepad(){
 let g=null;
 try{g=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected&&p.axes.length>=4)||null}catch{}
 let last=gamepad;gamepad=g;
 if(!g){
   previous=[];
   if(last&&device===1){selectDevice(0);if(sim.active&&!dialog.open)menu("pause");sim.say("Gamepad disconnected. Keyboard selected.")}
   return;
 }
 const pressed=g.buttons.map(b=>b.pressed);
 if(device===1&&last&&last.index===g.index)for(let i=0;i<xboxActions.length;i++){
   if(pressed[i]&&!previous[i]&&xboxActions[i]){
     if(dialog.open){if(xboxActions[i]==="pause"&&page==="pause")closeMenu()}
     else if(typeof programWorker==="undefined"||!programWorker||xboxActions[i]==="pause")act(xboxActions[i]);
   }
 }
 previous=pressed;
}
function crc16(arr){
 let crc=0;
 for(const b of arr){
   crc^=b<<8;
   for(let j=0;j<8;j++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&65535;
 }
 return crc;
}
function controllerPacket(t,data){
 const body=[t,data.length,0x70,0x20,...data],crc=crc16(body);
 return Uint8Array.from([10,85,...body,crc&255,crc>>8]);
}
function serialBytes(chunk){
 const b=edu.bytes;
 for(const v of chunk)b.push(v);
 while(b.length>=8){
   if(b[0]!==10||b[1]!==85||b[3]>128){b.shift();continue}
   let n=b[3]+8;if(b.length<n)break;
   if(crc16(b.slice(2,n-2))!==(b[n-2]|(b[n-1]<<8))){b.shift();continue}
   const frame=b.splice(0,n),t=frame[2],data=frame.slice(6,n-2);
   if(t===0x71&&data.length===8){
     edu.stickAt=performance.now();edu.values=[0,1,4,5].map(i=>clamp(((data[i]<<24)>>24)/100,-1,1));
   }else if(t===0x70&&data.length===3){
     const old=edu.buttons,m=data[0]|(data[1]<<8),e=data[2];
     if(!m)edu.buttons=0;
     else if(e===1||e===2)edu.buttons|=m;
     else if(e===3||e===4)edu.buttons&=~m;
     if((edu.buttons&1)&&!(old&1)&&pilotInput())shoulderAt=performance.now();
     if(!(edu.buttons&1)&&(old&1))pollShoulder(true);
     if(device===2&&!dialog.open&&!document.hidden)for(let [mask,key] of eduActions){
       if((edu.buttons&mask)&&!(old&mask)&&(typeof programWorker==="undefined"||!programWorker))act(key);
     }
   }
 }
}
async function disconnectEdu(reason="Controller disconnected."){
 const {port,reader,writer}=edu;
 shoulderAt=null;clearInterval(edu.timer);Object.assign(edu,{port:null,reader:null,writer:null,stickAt:0,buttons:0,bytes:[],busy:false});
 usbText=reason;
 if(device===2){selectDevice(0);if(!dialog.open&&sim.active)menu("pause");sim.say(reason)}
 try{await reader?.cancel()}catch{}
 try{reader?.releaseLock()}catch{}
 try{await writer?.close()}catch{}
 try{writer?.releaseLock()}catch{}
 try{await port?.close()}catch{}
 if(page==="controls")controlsPage();
}
async function connectEdu(){
 if(edu.opening)return;
 if(edu.port)return disconnectEdu();
 if(!navigator.serial||!isSecureContext){
   usbText="USB serial is unavailable here. Use Chrome on an HTTPS page or choose Keyboard.";liveInput();return;
 }
 edu.opening=true;
 try{
   let port=await navigator.serial.requestPort({filters:[{usbVendorId:0x0483}]});
   edu.port=port;await port.open({baudRate:57600});let reader=edu.reader=port.readable.getReader(),writer=edu.writer=port.writable.getWriter();
   usbText="USB connected. Waiting for stick data…";
   selectDevice(2);if(page==="controls")controlsPage();
   (async()=>{
     try{while(edu.port===port){let {done,value}=await reader.read();if(done)break;if(value)serialBytes(value)}}catch{}
     if(edu.port===port)await disconnectEdu("CoDrone disconnected. Keyboard selected.");
   })();
   await writer.write(controllerPacket(0x11,[0x0a,0x80]));
   await new Promise(r=>setTimeout(r,100));
   if(edu.port!==port)return;
   await writer.write(controllerPacket(1,Array(8).fill(0)));
   edu.timer=setInterval(async()=>{
     if(edu.busy||edu.port!==port)return;edu.busy=true;
     try{await writer.write(controllerPacket(4,[0x71]))}
     catch{if(edu.port===port)await disconnectEdu("USB request failed. Reconnect the controller.")}
     finally{edu.busy=false}
   },50);
 }catch(e){
   await disconnectEdu(e.name==="NotFoundError"?"No controller selected.":"USB unavailable. Check the cable, Chrome permissions and other open drone apps.");
 }finally{edu.opening=false}
}
function bindInputs(){
 window.addEventListener("keydown",e=>{
   if(review){reviewKey(e);return}
   if(e.metaKey||e.ctrlKey||e.altKey||e.target?.closest?.('input,select,textarea,.CodeMirror,[contenteditable]'))return;
   if(e.code==="Escape"){
     e.preventDefault();if(!e.repeat){if(dialog.open)closeMenu();else if(clean)act("hide");else menu("pause")}return;
   }
   if(dialog.open)return;
   if(typeof programWorker!=="undefined"&&programWorker&&eduKeys.includes(e.code)){
     e.preventDefault();keys.add(e.code);return
   }
   if(stickKeys.includes(e.code)){
     e.preventDefault();if(!e.repeat){advance();keys.add(e.code)}return
   }
   if(e.code==="Space"&&document.activeElement?.tagName==="BUTTON")return;
   let a=keymap[e.code];if(a){e.preventDefault();if(!e.repeat)act(a)}
 });
 window.addEventListener("keyup",e=>{if(keys.has(e.code)){advance();keys.delete(e.code)}});
 function blur(){
   clearKeys();
   if(review){review.playing=false;changed=true;return}
   if(sim.armed)sim.action("land");
   if((sim.active||sim.stage==="falling"||skillStart)&&!dialog.open&&!sim.done&&!(sim.autonomous&&sim.limit&&sim.started))menu("pause")
 }
 window.addEventListener("blur",blur);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)blur()});
 bindTouchSticks()
}
// Each thumb owns one pad until it lifts. Losing capture, changing pilots or
// opening a panel clears ownership as well as the displayed position.
function bindTouchSticks(allowed=()=>true){
 for(let stick of document.querySelectorAll(".stick")){
   let id=null,i=+stick.dataset.stick;
   function center(e){
     if(id===null||e&&e.pointerId!==id)return;
     const old=id;id=null;
     fingers[i]=fingers[i+1]=0;stick.lastElementChild.style.transform="";
     if(stick.hasPointerCapture(old))stick.releasePointerCapture(old)
   }
   centerSticks.push(center);
   function change(e){
     if(e.pointerId!==id)return;
     if(!allowed()){center();return}
     let b=stick.getBoundingClientRect(),r=b.width*.34,dx=(e.clientX-b.left-b.width/2)/r,dy=(e.clientY-b.top-b.height/2)/r;
     let d=Math.max(1,hypot(dx,dy));
     fingers[i]=dx/d;fingers[i+1]=-dy/d;
     stick.lastElementChild.style.transform="translate("+dx*r/d+"px,"+dy*r/d+"px)";
   }
   stick.onpointerdown=e=>{
     if(id!==null||e.button!==0||!allowed())return;
     e.preventDefault();stick.setPointerCapture(e.pointerId);id=e.pointerId;change(e)
   };
   stick.onpointermove=change;
   stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=center;
   stick.oncontextmenu=e=>e.preventDefault()
 }
}
