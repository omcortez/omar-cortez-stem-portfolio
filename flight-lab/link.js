// A synchronous virtual radio shared by Python and the flight model.
// Each iteration advances the same 10 ms physics step as a manual flight.
class VirtualRadio{
 constructor(config,emit=()=>{}){
   const {field,mode,lesson,module,phase}=config;
   const s=field===6?new PickFlight(mode,module,config):field===4?new AutonomousFlight(mode,phase,config):lesson>=0?new SchoolFlight(lesson,module):new Flight(field,mode,-1,module);
   this.s=prepEducation(s,config);if(s.pick)s.start();this.m=unitsOf(s);this.emit=emit;this.step=0;this.axes=zeroAxes;
   this.holdUntil=0;this.tones=[0,0];this.max=30000;this.timeBase=0;
 }
 now(){return this.step/100}
 tick(input){
   const s=this.s,p=s.p,m=this.m;
   if(s.pick&&s.done)throw Error("Pick & Drop ended at 90 seconds.");
   if(this.step>=this.max)throw Error("Five-minute simulator limit. Shorten the loop or use a timeout.");
   if(s.done&&!s.success&&s.mode!=="free")throw Error("Flight time expired.");
   this.step++;
   let a=input||(this.step<=this.holdUntil?this.axes:zeroAxes);
   if(s.active)s.airtime+=.01;
   const old=[p.vx,p.vy,p.vz,p.roll,p.pitch],land=s.stage==="landing";
   if(s.trim[0]||s.trim[1])a=[a[0],a[1],a[2]+s.trim[0]*.001,a[3]+s.trim[1]*.001];
   if(!s.done)s.tick(.01,a);else s.clock+=.01;
   s.ax=(p.vx-old[0])*100;s.ay=(p.vy-old[1])*100;s.az=(p.vz-old[2])*100;
   s.rollRate=(p.roll-old[3])*100;s.pitchRate=(p.pitch-old[4])*100;
   if(this.flip){
     const u=(this.step-this.flip.start)/64;
     const k=this.flip.sign*(u-sin(TAU*u)/TAU);
     s.flipRoll=this.flip.roll?k*TAU:0;s.flipPitch=this.flip.roll?0:k*TAU;
     s[this.flip.roll?"rollRate":"pitchRate"]+=this.flip.sign*TAU*(1-cos(TAU*u))/.64
   }
   if(s.down)this.neutral();
   if(land&&s.stage==="ready")s.landings++;
   if(this.step%3===0)this.emit();
 }
 wait(sec,input){for(let i=0,n=Math.max(0,Math.round(sec*100));i<n;i++)this.tick(input)}
 neutral(){this.holdUntil=0;this.axes=zeroAxes}
 lift(){
   const s=this.s;
   this.neutral();
   if(s.active)return;
   s.action("take");
   if(!s.active)throw Error(s.banner||"Complete the preflight steps before takeoff.");
   s.launches++;
   if(!s.skills||s.hoverZ===2.25)s.hoverZ=s.p.z+.80/this.m;
   for(let i=0;i<420&&s.stage==="lifting";i++)this.tick();
   this.wait(.3);
 }
 land(){
   const s=this.s;
   this.neutral();
   if(!s.active||s.done)return;
   s.action("land");
   for(let i=0;i<1900&&s.stage==="landing"&&!s.done;i++)this.tick();
   if(s.active&&!s.done)throw Error("Landing obstructed. Move clear of the obstacle and land again.");
   this.wait(.18);
 }
 move([r,p,y,t,seconds,pulse]){
   this.airborne();
   const s=this.s,rate=s.percent/70;
   this.axes=[-y,t,r,p].map(v=>clamp(v/100*rate,-1,1));
   this.holdUntil=this.step+Math.round(seconds*100)+Math.round((pulse?.16:.035)*100);
   this.wait(seconds,this.axes);
 }
 airborne(){
   if(this.s.down)throw Error("Hard impact. Wait for an upright landing or use Reset drone.");
   if(this.s.stage!=="flying")throw Error("Call drone.takeoff() before moving.")
 }
 // Movement in the horizontal plane uses +X forward and +Y left, +Z is up.
 distance([x,y,z,v,absolute]){
   this.airborne();this.neutral();
   const s=this.s,p=s.p,m=this.m,o=absolute?s.origin:p,a=absolute?o.yaw:s.steeringHeading;
   const gx=o.x+(x*sin(a)-y*cos(a))/m,gy=o.y+(x*cos(a)+y*sin(a))/m,gz=absolute?o.z+z/m:p.z+z/m;
   const length=()=>hypot(gx-p.x,gy-p.y,gz-p.z)*m,initial=length();
   const top=clamp(v*s.percent/70,.01,2);
   const end=this.now()+initial/Math.min(.95,top)+3.5;
   let best=initial,updated=this.now();
   while(this.now()<end&&!s.done){
     const d=length();
     if(d<.012&&hypot(p.vx,p.vy,p.vz)*m<.052)break;
     if(d<best-.004){best=d;updated=this.now()}
     if(this.now()-updated>1.4)break;
     const [f,l]=frameAxes((gx-p.x)*m,(gy-p.y)*m,s.steeringHeading);
     const k=Math.min(top/Math.max(d,.0001),3.2,Math.sqrt(4/Math.max(d,.0001)));
     this.tick([0,clamp((gz-p.z)*m*k,-1,1),-l*k/2,f*k/2]);
   }
   this.wait(.28);
   if(length()>.085&&!s.done)this.log?.("Movement stopped short. Check the route or sensor readings.\n");
 }
 rotate([deg,relative,timeout,gain]){
   this.airborne();this.neutral();
   const s=this.s,p=s.p,end=this.now()+timeout;
   let left=relative?deg/rad2deg:normalize(deg/rad2deg-(s.zeroYaw-p.yaw));
   while(this.now()<end&&!s.done){
     if(Math.abs(left)<.006&&Math.abs(p.turn)<.05)break;
     const before=p.yaw;
     this.tick([-clamp(left*clamp(gain*.46,1,5)/PI,-.93,.93),0,0,0]);
     left+=normalize(p.yaw-before);
   }
   this.wait(.21);
 }
 call(cmd,a=[]){
   const s=this.s,p=s.p;
   switch(cmd){
    case "read":{
      this.wait(a[0]);const data=readInstruments(s);
      if(s.sensorLesson&&a[1])s.scanTile(data.colors,a[1]);
      return data
    }
    case "clock":if(this.lastClock===this.step)this.tick();this.lastClock=this.step;return this.now();
    case "wait":this.wait(a[0]);break;
    case "take":this.lift();break;
    case "land":this.land();break;
    case "stop":this.neutral();if(s.active){s.stage="landing";p.vz=-2.2/this.m;this.land()}break;
    case "flip":{
      this.airborne();this.neutral();
      const dir=a[0];this.flip={start:this.step,roll:dir==="left"||dir==="right",sign:dir==="front"||dir==="right"?1:-1};
      try{
        for(let i=0;i<64;i++)this.tick([0,.35*cos(PI*i/64),0,0])
      }finally{this.flip=null;s.flipRoll=0;s.flipPitch=0}
      this.wait(.4);break
    }
    case "hover":this.neutral();this.wait(a[0]);break;
    case "move":this.move(a);break;
    case "distance":this.distance(a);break;
    case "angle":this.rotate(a);break;
    case "speed":s.setSpeed(Math.trunc(a[0]));this.tick();break;
    case "headless":s.headless=!!a[0];break;
    case "trim":s.trim=a;break;
    case "gyro":s.zeroYaw=p.yaw;break;
    case "zero":s.origin={...p};s.zeroYaw=p.yaw;break;
    case "led":{
      const [idx,r,g,b,brightness,mode,speed]=a;
      s[idx?"ctrlLight":"light"]={rgb:[r,g,b],level:brightness/100,mode,speed,start:s.clock};
      if(!idx&&s.sensorLesson)s.checkLED();
      this.tick();this.emit();break
    }
    case "tone":this.tones[a[0]]=a[1];this.emit();break;
    case "payload":s.payload(a[0],a[1]);this.tick();this.emit();break;
    case "moduleState":return [s.module,s.module?s.hook:s.magnetOn];
    case "action":s.action(a[0]);this.tick();break;
    case "map":s.checkedMap=true;this.tick();break;
    case "camera":s.cameraMode=a[0];this.tick();this.emit();break;
    case "finish":if(s.skills&&!s.active&&s.lifted)s.finish(true);break;
    default:throw Error("Unsupported virtual command.");
   }
   return null
 }
 frame(){
   const s=this.s,state={};
   for(const [k,v] of Object.entries(s))if(v===null||["string","number","boolean"].includes(typeof v))state[k]=v;
   for(const k of ["p","cargo","light","ctrlLight","trim","origin","completed","legs","phaseNotice","sticks","counts"])if(s[k])state[k]=s[k];
   return {t:this.now(),state,load:s.load?.i??-1,tones:[...this.tones]};
 }
}
