// Base courses use metres. The compact skills field uses feet. North is +y, east is +x, up is +z.
const PI=Math.PI, TAU=2*PI, sin=Math.sin, cos=Math.cos, hypot=Math.hypot;
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)), lerp=(a,b,t)=>a+(b-a)*t;
const feet=v=>v/0.3048, distance=(a,b)=>hypot(a.x-b.x,a.y-b.y);
const heading=(x,y)=>Math.atan2(x,y), normalize=a=>Math.atan2(sin(a),cos(a));
const pad=(x,y,label)=>({x,y,label,r:1.36});
const gate=(x,y,z,a=0,r=1.29)=>({x,y,z,a:a*PI/180,r});
const fields=[
  {name:"Flight Hangar",event:"Gate circuit",desc:"Thread six gates, turn back and land at home.",type:"race",indoor:true,w:11,d:33,h:9,
    gates:[gate(0,8.8,1.52,0,1.39),gate(0,16.2,1.55),gate(4.5,23,2.8,28),gate(-1.7,28,2.7,-65),gate(-5.2,20,2,-163),gate(-5.2,10,1.5,-180)],blocks:[]},
  {name:"Sunset Ridge",event:"Ridge slalom",desc:"Climb, bank around the towers and dive through eight gates.",type:"race",w:15,d:42,h:12,
    gates:[gate(0,10,1.55),gate(-3.4,17,3,-22),gate(-7,26,5),gate(-2,35,6,40),gate(6,34,4,115),gate(8,26,2,175),gate(5,18,4,205),gate(5,9,1.65,180)],
    blocks:[[-10,13,1.2,1.2,3],[-2,25,1.5,1.5,4.5],[3,30,1.3,1.3,5.5],[11,14,1.5,1.5,2.6],[0,19,1.5,1.5,2.2]]},
  {name:"Freight Yard",event:"Cargo delivery",desc:"Collect three loads and release each over the gold target.",type:"cargo",w:12,d:28,h:8,
    gates:[],blocks:[[-8,10,2.8,1.3,1.6],[8,8,2.4,1.3,1.8],[-3.4,15,2.3,1.2,1.5],[4.5,15,1.6,1.5,2.4],[-8.5,23,2,2,2.8],[9,21,1.5,2,1.8]],
    loads:[[0,9],[-5.6,6],[6,11]],target:pad(0,21,"DROP")},
  {name:"Pilot School",event:"Precision landing",desc:"Touch down on pads A, B and C, then return home.",type:"pads",indoor:true,w:10,d:26,h:8,gates:[],blocks:[],
    pads:[pad(0,11,"A"),pad(5,18,"B"),pad(-5,18,"C")]}
];
const lessons=[
 {name:"First flight",field:3,info:"Take off, hold a steady hover and land.",steps:[
   ["Take off from home","Press Take off. The drone climbs automatically.","fly"],
   ["Hold position for 3 seconds","Release the sticks and stay over the home pad.","hover"],
   ["Land at home","Keep the home pad below you. Select Land.","home"]]},
 {name:"Pitch and braking",field:3,info:"Fly straight ahead and stop over a pad.",steps:[
   ["Take off","Leave the drone facing north.","fly"],
   ["Fly forward to pad A","Use forward pitch. Release a little early to brake.","arrive"],
   ["Land on A","Check the down camera, then land inside the circle.","pad"]]},
 {name:"Roll and strafe",field:3,info:"Move sideways without turning the nose.",steps:[
   ["Take off","Keep the nose pointed north.","fly"],
   ["Strafe 10 ft right","Use right roll. Stay level with the home pad.","strafe"],
   ["Strafe back to home","Use left roll to move back over the pad.","return"],
   ["Land at home","Set down on the center of the H.","home"]]},
 {name:"Altitude control",field:3,info:"Use throttle to change height in place.",steps:[
   ["Take off","Watch the altitude display on the right.","fly"],
   ["Climb to 12 ft","Use up throttle, then release between 11 and 14 ft.","climb"],
   ["Descend to 5 ft","Ease down. Hold between 4 and 6 ft.","descend"],
   ["Land at home","Check the map for home, then land.","home"]]},
 {name:"Heading control",field:3,info:"Use yaw and follow the compass.",steps:[
   ["Take off","Watch the heading at the top.","fly"],
   ["Turn to face east","Yaw right to 090°. Stop within 10°.","east"],
   ["Face north again","Yaw left to 000°. Stop within 10°.","north"],
   ["Land at home","Use Land to finish.","home"]]},
 {name:"Gate approach",field:0,info:"Center the drone and clear consecutive gates.",steps:[
   ["Take off","The lit ring is your next checkpoint.","fly"],
   ["Pass through gate 01","Pitch forward. Aim for the open center of the cyan ring.","one"],
   ["Pass through gate 02","Continue straight through the next lit ring.","two"],
   ["Land after the second gate","Release the sticks and land on the clear floor.","ground"]]},
 {name:"Magnet delivery",field:2,module:0,info:"Fly low, pick up a load and drop it on target.",steps:[
   ["Take off with the magnet","Use the first load directly ahead.","fly"],
   ["Collect one load","Hover within 2 ft of its center. Lower to 1.2 to 3 ft for automatic pickup.","grab"],
   ["Fly to the gold target","Climb above obstacles. Use the down view for alignment.","over"],
   ["Release the load","Brake over the bullseye. Press Drop and wait for touchdown.","drop"],
   ["Land to finish","Land on a clear patch of ground.","ground"]]},
 {name:"Motorized hook",field:2,module:1,info:"Extend the hook to collect, then release a load.",steps:[
   ["Take off with the hook","Approach the center load ahead.","fly"],
   ["Lower the hook","Press Hook to extend the cable.","hook"],
   ["Catch a load","Fly within 2 ft of a load at 2.5 to 4.5 ft high.","grab"],
   ["Carry it to the target","Stay above obstacles. Stop over the gold target.","over"],
   ["Release the load","Press Drop to open and retract the hook.","drop"],
   ["Land to finish","Choose a clear landing spot.","ground"]]}
];
const ground=.16, bodyR=.34, zeroAxes=[0,0,0,0];
class Flight {
 constructor(field=0,mode="practice",lesson=-1,module=0){
  this.lesson=lesson; this.guide=lessons[lesson]; this.index=this.guide?.field??field; this.field=fields[this.index];
  this.mode=this.guide?"lesson":mode; this.module=this.guide?.module??module; this.hook=false; this.slow=false;this.fast=false;
  this.armed=false;this.inwardTime=0;this.ignoreCorners=false;
  this.home=pad(0,4,"H"); this.p={x:0,y:4,z:ground,vx:0,vy:0,vz:0,yaw:0,turn:0,roll:0,pitch:0};
  this.headless=false;this.launchHeading=this.p.yaw;
  this.restHeight=ground;this.wallRadius=bodyR;
  this.stage="ready"; this.time=0; this.clock=0; this.phase=0; this.started=false; this.done=false;
  this.count=0; this.hits=0; this.cool=0; this.hold=0; this.step=0; this.banner=""; this.until=0;
  this.cargo=(this.field.loads||[]).map(([x,y],i)=>({x,y,z:.18,ox:x,oy:y,i,vx:0,vy:0,vz:0,state:"waiting"}));
  this.magnetOn=true; this.load=null; this.grace=0; this.blades=0; this.engine=0;this.contacts=[]; this.impact=0;
 }
 // Headless axes follow the nose direction at lift-off through subsequent yaw changes.
 get steeringHeading(){return this.headless?this.launchHeading:this.p.yaw}
 get speedLevel(){return this.slow?1:this.fast?3:2}
 get percent(){return [0,30,70,100][this.speedLevel]}
 setSpeed(level){this.slow=level===1;this.fast=level===3}
 get active(){return ["lifting","flying","landing"].includes(this.stage)}
 get total(){return this.guide?this.guide.steps.length:this.field.gates.length||this.cargo.length||this.field.pads?.length||0}
 get score(){return Math.max(0,this.count*100+((this.done&&this.success)?50:0)-this.hits*10)}
 get objective(){return this.guide?.steps[this.step]?.[2]}
 get target(){
   const f=this.field,p=this.p;
   if(this.guide){
     if(this.objective==="strafe")return {x:3.05,y:4,label:"RIGHT"};
     if(["return","home","hover"].includes(this.objective))return this.home;
     if(["fly","ground","climb","descend","east","north"].includes(this.objective))return null;
   }
   if(this.count>=this.total&&!this.guide)return this.home;
   if(f.type==="race")return f.gates[this.count];
   if(f.type==="pads")return f.pads[this.count];
   if(this.load||this.objective==="drop")return f.target;
   return this.cargo.filter(c=>c.state==="waiting").sort((a,b)=>distance(a,p)-distance(b,p))[0];
 }
 get hint(){
   if(this.guide)return this.guide.steps[this.step]?.slice(0,2)||["Lesson complete",""];
   const goal=this.target;
   if(this.mode==="free")return ["Free flight",this.field.type==="cargo"?"Try a pickup or switch modules on the ground.":"Explore the field at your own pace."];
   if(goal===this.home)return ["Return home","Land inside the H to finish."];
   if(this.field.type==="cargo"){
     if(this.load)return ["Deliver the load","Fly above the containers. Stop over the gold pad, then press Drop."];
     return ["Cargo delivery",this.module?(this.hook?"Center over a load at 2.5 to 4.5 ft.":"Lower the hook near a load with Hook."):"Hover over a load at 1.2 to 3 ft."];
   }
   if(this.field.type==="pads")return ["Precision landing","Land inside pad "+goal.label+"."];
   return [this.field.event,"Fly through all "+this.total+" gates in order."];
 }
 say(s,t=2){this.banner=s;this.until=this.clock+t}
 selectModule(n){
   if(this.guide?.module!=null&&n!==this.guide.module)return this.say("This lesson uses the "+(this.module?"hook":"magnet")+".");
   if(this.active||this.load)return this.say("Land before changing modules.");
   this.module=n;this.hook=false;this.say(n?"Motorized hook fitted":"Magnet fitted");
 }
 // Quick takeoff has two distinct steps. Motors idle on the mat until positive throttle.
 manualStart(dt,axes){
   const [yaw,lift,roll,pitch]=axes;
   const inward=yaw>.42&&lift<-.42&&roll<-.42&&pitch<-.42;
   if(!inward)this.inwardTime=0;
   if(this.stage==="ready"&&!this.armed&&inward){
     const prev=this.inwardTime;this.inwardTime+=dt;
     if(prev<.16&&this.inwardTime>=.16)this.action("arm")
   }
   if(this.armed&&lift>.12)this.action("quickLift");
   if(this.ignoreCorners){
     // Keep a late return of the right stick from sending the drone backwards.
     if(roll<-.25&&pitch<-.25)return [0,lift,0,0];
     this.ignoreCorners=false
   }
   return axes
 }
 payload(hold,which=-1){
   if(which>=0&&this.module!==which)throw Error("Select the "+(which?"hook":"magnet")+" module on the ground first.");
   if(this.done)return;
   if(this.module)this.hook=hold;else this.magnetOn=hold;
   if(!hold&&this.load)this.action("drop");
   else this.say(this.module?(hold?"Hook lowered":"Hook raised"):(hold?"Magnet on":"Magnet off"),.8)
 }
 action(act){
   if(this.done)return;
   if(act==="arm"){
     if(this.stage==="locked")return this.say("Power on to release the propeller lock.");
     if(this.stage!=="ready")return;
     this.armed=!this.armed;this.say(this.armed?"Motors spinning":"Motors off",.8);
   }else if(act==="take"||act==="quickLift"){
     if(this.stage==="locked")return this.say("Power on to release the propeller lock.");
     if(this.stage!=="ready")return;
     this.launchHeading=this.p.yaw;
     const quick=act==="quickLift";
     if(quick&&!this.armed)return;
     this.ignoreCorners=quick;this.armed=false;
     this.contacts.length=0;this.started=true;this.stage=quick?"flying":"lifting";this.banner="";
   }else if(act==="land"){
     if(this.armed){this.armed=false;this.say("Motors off")}
     if(this.active){this.contacts.length=0;this.stage="landing"}
   }else if(act==="lock"||act==="power"){
     if(this.active)return this.say("Land before locking the propellers.");
     this.armed=false;this.stage=act==="power"||this.stage==="locked"?"ready":"locked";this.say(this.stage==="locked"?"Propellers locked":"Ready for takeoff");
   }else if(act==="speed"){
     this.setSpeed(this.speedLevel%3+1);
     this.say("S"+this.speedLevel+" · "+["","Precision","Normal","Sport"][this.speedLevel]+" · "+this.percent+"%",1);
   }else if(act==="hook"){
     if(!this.module)return this.say("Magnet picks up automatically.");
     this.hook=!this.hook;this.say(this.hook?"Hook extended":"Hook raised");
   }else if(act==="drop"){
     if(this.module)this.hook=false;
     if(!this.load)return this.say("No load attached.");
     const c=this.load,p=this.p;
     c.state="falling";c.vx=p.vx;c.vy=p.vy;c.vz=Math.min(0,p.vz);
     this.load=null;this.grace=1.1;this.say("Load released",.8);
   }else if(act==="magnet"||act==="motor")this.selectModule(+(act==="motor"));
 }
 finish(ok){this.done=true;this.success=ok}
 lessonStep(dt,landed){
   const p=this.p,o=this.objective,home=distance(p,this.home)<1.18,still=hypot(p.vx,p.vy,p.vz)<.32,ft=feet(p.z-ground);
   let test=false,duration=0;
   switch(o){
    case "fly":test=this.stage==="flying";break;
    case "hover":test=home&&still&&this.stage==="flying"&&ft>(this.programMode?2.3:3.5);duration=3;break;
    case "home":test=landed&&home;break;
    case "ground":test=landed;break;
    case "arrive":test=distance(p,this.field.pads[0])<1.2;break;
    case "pad":test=landed&&distance(p,this.field.pads[0])<1.2;break;
    case "strafe":test=p.x>=2.95&&Math.abs(p.y-4)<1&&this.active;break;
    case "return":test=home;break;
    case "climb":test=ft>=11&&ft<=14&&still;duration=.6;break;
    case "descend":test=ft>=4&&ft<=6&&still;duration=.6;break;
    case "east":case "north":test=Math.abs(normalize(p.yaw-(o==="east"?PI/2:0)))<.18&&Math.abs(p.turn)<.4;duration=.4;break;
    case "one":test=this.count>=1;break;
    case "two":test=this.count>=2;break;
    case "hook":test=this.hook;break;
    case "grab":test=!!this.load;break;
    case "over":test=this.load&&distance(p,this.field.target)<1.34;break;
    case "drop":test=this.count>0;break;
   }
   if(landed&&!test)this.say("Take off to try this step again.");
   if((o==="over"||o==="drop")&&!this.load&&!this.cargo.some(c=>c.state==="falling")&&!this.count){
     this.step=this.guide.steps.findIndex(s=>s[2]===(this.module?"hook":"grab"));this.say("Try picking up the load again.");return;
   }
   this.hold=test?this.hold+dt:0;
   if(test&&this.hold>=duration){
     this.step++;this.hold=0;this.banner="";
     if(this.step>=this.guide.steps.length)this.finish(true);
   }
 }
 hit(){
   if(this.cool<=0){this.hits++;this.impact=.35;this.say("Contact  ·  −10 pts",.9)}
   this.cool=.88;
 }
 // Reflect only the speed into the surface. A glancing hit keeps its sideways motion.
 rebound(nx,ny,nz,depth,blocked){
   const p=this.p,normal=p.vx*nx+p.vy*ny+p.vz*nz;
   const push=Math.max(0,depth)+.0006;
   p.x+=nx*push;p.y+=ny*push;p.z+=nz*push;
   // Fast Track uses ft/s and the larger training fields use m/s.
   const speed=this.skills?clamp(-normal*.38,.72,1.45):clamp(-normal*.25,.25,.82);
   const kick=this.cool<=0||normal<-.2?speed:0;
   const impulse=Math.max(0,kick-normal);
   p.vx+=nx*impulse;p.vy+=ny*impulse;p.vz+=nz*impulse;
   if(this.stage==="lifting"||this.stage==="landing")this.stage="flying";
   this.hit();
   // A continuous push is a single contact. Allow immediate reverse and sliding.
   if(!this.contacts.some(c=>nx*c.nx+ny*c.ny+nz*c.nz>.985))
     this.contacts.push({nx,ny,nz,x:p.x,y:p.y,z:p.z,blocked});
 }
 slide(tx,ty,tz){
   const p=this.p;
   for(let i=this.contacts.length-1;i>=0;i--){
     const c=this.contacts[i],{nx,ny,nz}=c;
     const into=tx*nx+ty*ny+tz*nz,away=(p.x-c.x)*nx+(p.y-c.y)*ny+(p.z-c.z)*nz;
     // Probe just past the original contact plane. When the pilot aligns with
     // the opening, restore forward input even if the stick is still held.
     const d=away+.006;
     if(into>=-.0001||away>.45||!c.blocked({x:p.x-nx*d,y:p.y-ny*d,z:p.z-nz*d,yaw:p.yaw})){
       this.contacts.splice(i,1);continue;
     }
     tx-=into*nx;ty-=into*ny;tz-=into*nz;
   }
   return [tx,ty,tz];
 }
 gates(old){
   const p=this.p;
   for(const [i,g] of this.field.gates.entries()){
     let u=sin(g.a),v=cos(g.a),dx=p.x-g.x,dy=p.y-g.y,dz=p.z-g.z;
     let d=dx*u+dy*v,side=dx*v-dy*u,rad=hypot(side,dz),od=(old.x-g.x)*u+(old.y-g.y)*v;
     if(Math.abs(d)>.6)continue;
     const sz=.085+bodyR,off=rad-g.r,dist=hypot(d,off);
     if(dist<sz){
       let norm=Math.max(.00001,dist),rr=Math.max(.0001,rad);
       let nx=(u*d+v*side/rr*off)/norm,ny=(v*d-u*side/rr*off)/norm,nz=dz/rr*off/norm;
       if(dist<.00001){nx=u;ny=v;nz=0}
       this.rebound(nx,ny,nz,sz-dist,q=>{
         const x=q.x-g.x,y=q.y-g.y;
         return hypot(x*u+y*v,hypot(x*v-y*u,q.z-g.z)-g.r)<sz;
       });
     }else if(i===this.count&&((od<0&&d>=0)||(od>0&&d<=0))&&rad<g.r-sz){
       this.count++;this.say("Gate "+this.count+" cleared",1);
     }
   }
 }
 moveCargo(dt){
   const p=this.p,goal=this.deliveryPad||this.field.target;
   this.grace=Math.max(this.grace-dt,0);
   for(let c of this.cargo){
     if(c.state==="waiting"&&!this.load&&this.stage==="flying"&&this.grace===0&&distance(c,p)<.61&&
        (this.module?(this.hook&&feet(p.z-ground)>=2.45&&feet(p.z-ground)<=4.55):(this.magnetOn&&feet(p.z-ground)>=1.15&&feet(p.z-ground)<=3.05))){
       if(c.color&&c.color!==this.card){this.say("Wrong load. Follow the front reading.",.8);continue}
       this.load=c;c.state="held";this.say("Load secured",1.4);
     }
     if(c===this.load){
       c.x=p.x;c.y=p.y;c.z=Math.max(.18,p.z-(this.module&&this.hook?.78:.34));
     }else if(c.state==="falling"){
       c.vz-=9.81*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;
       if(c.z<=.18){
         if(distance(c,goal)<=goal.r){this.count++;c.state="delivered";this.say(c.color?"Delivered. Land on this pad.":"Delivered  +100 pts")}
         else{c.state="waiting";c.x=c.ox;c.y=c.oy;c.z=.18;this.say("Missed. Load returned to pickup.")}
       }
     }
   }
 }
 tick(dt,axes=zeroAxes){
   if(this.done)return;
   if(!this.programMode)axes=this.manualStart(dt,axes);
   this.clock+=dt;this.cool-=dt;this.impact=Math.max(0,this.impact-dt);
   if(this.started)this.time+=dt;
   const limit=this.limit||60;
   if((this.mode==="timed"||this.limit)&&this.time>=limit-1e-8){this.time=limit;this.finish(false);return}
   let p=this.p,f=this.field,old={x:p.x,y:p.y,z:p.z},landed=false;
   this.engine=lerp(this.engine,this.armed?.38:+this.active,1-Math.exp(-dt*6));this.blades+=dt*this.engine*68;
   if(this.active){
     const [yaw,lift,roll,pitch]=this.stage==="flying"?axes:zeroAxes;
     const prog=!!this.programMode,m=this.skills?.3048:1;
     // S2 retains the classroom cruising speed. Ratios follow the EDU controller.
     const rate=this.percent/70,load=this.load?.82:1;
     const spd=prog?2/m:3.7*rate*load;
     p.turn=lerp(p.turn,yaw*(prog?PI:1.92*rate),1-Math.exp(-dt*(prog?10:8)));p.yaw=normalize(p.yaw+p.turn*dt);
     let c=cos(p.yaw),s=sin(p.yaw),speed=spd/Math.max(1,hypot(roll,pitch));
     const forward=cos(this.steeringHeading),right=sin(this.steeringHeading),response=prog?6.8:this.skills?6.5:3.05;
     let tx=speed*(pitch*right+roll*forward),ty=speed*(pitch*forward-roll*right),vz=lift*2.25*rate*load;
     if(prog){
       vz=lift/m;
       // Light, bounded cross-drift, repeatable between runs. Braking still costs distance.
       if(this.stage==="flying"){
         tx+=(.0038*sin(this.clock*.91)+.004*hypot(pitch,roll))/m;
         ty+=.0025*cos(this.clock*.77)/m;
       }
     }
     if(this.contacts.length)[tx,ty,vz]=this.slide(tx,ty,vz);
     let ax=(tx-p.vx)*response*load,ay=(ty-p.vy)*response*load;
     let ratio=Math.max(1,hypot(ax,ay)/((prog?3.8/m:this.skills?10:5.4)*load));ax/=ratio;ay/=ratio;
     // Match the displayed bank angle to acceleration in this field's units.
     const gravity=this.skills?32.174:9.81;
     p.roll=lerp(p.roll,Math.atan2(ax*c-ay*s,gravity),1-Math.exp(-dt*9));
     p.pitch=lerp(p.pitch,Math.atan2(ay*c+ax*s,gravity),1-Math.exp(-dt*9));
     if(this.stage==="lifting"){
       let hover=this.hoverZ||1.53;
       vz=prog?clamp((hover-p.z)*3,.09/m,.85/m):clamp((hover-p.z)*2.8,.24,1.55);
       if(p.z>=hover-(prog?.014/m:.055)){this.stage="flying";vz=0}
     }else if(this.stage==="landing")vz=prog?-clamp((p.z-this.restHeight)*2.4,.16/m,.8/m):-clamp((p.z-this.restHeight)*2,.32,1.28);
     p.vx+=ax*dt;p.vy+=ay*dt;p.vz+=prog?clamp((vz-p.vz)*8,-3/m,3/m)*dt:clamp((vz-p.vz)*6,-4.5,4.5)*dt;
     p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz;
     const support=prog&&!this.skills?Math.max(0,...f.blocks.filter(([x,y,w,d,h])=>old.z>=h+ground-.0001&&Math.abs(p.x-x)<w&&Math.abs(p.y-y)<d).map(b=>b[4])):0;
     const floor=(this.skills?this.surface(old):support)+this.restHeight,r=this.wallRadius;
     for(const [k,lo,hi] of [["x",-f.w+r,f.w-r],["y",r,f.d-r],["z",floor,f.h-(this.skills?this.restHeight:.25)]]){
       if(p[k]<lo||p[k]>hi){
         if(k==="z"&&p[k]<lo&&this.stage==="landing"){
           this.stage="ready";p.vx=p.vy=p.vz=p.roll=p.pitch=p.turn=0;landed=true;
         }else if(k!=="z"||p[k]>hi||p.vz<-.85){
           const n=p[k]<lo?1:-1;
           this.rebound(k==="x"?n:0,k==="y"?n:0,k==="z"?n:0,n===1?lo-p[k]:p[k]-hi,
             q=>n===1?q[k]<(k==="z"&&this.skills?this.surface(p,q)+this.restHeight:lo):q[k]>hi);
         }else p.vz=0;
         p[k]=clamp(p[k],lo,hi);
       }
     }
     for(const [x,y,w,d,h] of f.blocks){
       if(prog&&p.z>=h+ground-.0001)continue;
       let a=w+bodyR-Math.abs(p.x-x),b=d+bodyR-Math.abs(p.y-y),t=h+.16-p.z;
       if(a>0&&b>0&&t>0){
         const blocked=q=>Math.abs(q.x-x)<w+bodyR&&Math.abs(q.y-y)<d+bodyR&&q.z<h+.16;
         if(t<Math.min(a,b))this.rebound(0,0,1,t,blocked);
         else if(a<b)this.rebound(Math.sign(p.x-x)||1,0,0,a,blocked);
         else this.rebound(0,Math.sign(p.y-y)||1,0,b,blocked);
       }
     }
     if(f.gates.length)this.gates(old);
     if(landed&&this.load)this.action("drop");
     if(landed&&f.pads&&!this.guide&&this.count<f.pads.length&&distance(p,f.pads[this.count])<1.18){this.count++;this.say("Precision landing!")}
   }
   if(this.cargo.length)this.moveCargo(dt);
   if(this.skills)this.skillsTick(dt,landed);
   else if(this.guide)this.lessonStep(dt,landed);
   else if(landed&&this.mode!=="free"&&this.count>=this.total&&distance(p,this.home)<1.18)this.finish(true);
 }
}
