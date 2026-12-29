"use strict";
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

// Preserve the first eight classroom URLs and progress keys.
const lessonGroups=[
 ["01  ·  Preflight",[9,10]],["02  ·  Takeoff and height",[1,4]],
 ["03  ·  Pitch and yaw",[2,5,11,12]],["04  ·  Roll and steering",[3,13]],
 ["05  ·  Combined maneuvers",[6,14,15,16,17,18]],["06  ·  Flight speeds",[19]],
 ["07  ·  Ring challenge",[20]],["08  ·  Magnet cargo",[7,21]],
 ["09  ·  Motorized cargo",[8,22]],["10  ·  Capstone",[23]],
 ["11  ·  Color sensors",[24,25,26]]
];
const syllabus=lessonGroups.flatMap(([title,ids])=>ids);
const flightNumber=i=>syllabus.indexOf(i+1)+1;
const launch=["Take off","Lift from H. Wait for the drone to settle.","fly"];
const landHome=["Return to H","Switch to Down view to line up. Land on H.","home"];
const finishFloor=["Land on clear floor","Brake, then select Land to finish.","ground"];
function pathLesson(name,info,coords,settings={}){
 const sequence=coords.map(([x,y],i)=>pad(x,y,String(i+1)));
 return {name,info,field:3,sequence,...settings,steps:[launch,...sequence.map((p,i)=>[
   "Reach pad "+p.label,(settings.tip||"Hold over the lit pad for a moment."),"visit"]),landHome]}
}
function gateLesson(name,info,points,limit){
 const rings=points.map(([x,y,z,angle=0])=>gate(x,y,z,angle));
 return {name,info,field:0,rings,limit,steps:[launch,...rings.map((g,i)=>[
   "Through gate "+(i+1),"Aim for the center at "+feet(g.z-ground).toFixed(1)+" ft. Follow the compass.","ring"]),limit?landHome:finishFloor]}
}
function cargoLesson(name,info,module,qty,limit){
 return {name,info,field:2,module,qty,limit,steps:[launch,...Array.from({length:qty},(_,i)=>[
  "Deliver "+(i+1)+" of "+qty,"","haul"]),landHome]}
}
lessons.push(
 {name:"Meet your aircraft",info:"Read the instruments and try the onboard cameras.",field:3,steps:[
  ["Check the map","Select the map. Find H, then return to flight.","mapCheck"],
  launch,["Look through the nose","Choose Front in the camera menu.","front"],
  ["Locate home","Switch to Down view. Center the H.","down"],landHome]},
 {name:"Controller check",info:"Test the lock, power and precision controls.",field:3,steps:[
  ["Lock the propellers","Use Flight settings or press Space before takeoff.","lockCheck"],
  ["Power on","Press Power on or P. Keep the sticks centered.","onCheck"],
  ["Select Precision","Press M until the speed reads S1.","slowCheck"],launch,landHome]},
 pathLesson("Turn and return","Use yaw to fly a V between three pads.",[[-4,10],[0,6],[4,10]],{faceLeg:true,tip:"Face along this leg. Pitch to the pad, then brake."}),
 gateLesson("Four-corner flight","Clear a diamond of four angled gates.",[[-3,8,1.55,-37],[-3,16,1.55,37],[3,16,1.55,143],[3,8,1.55,-143]]),
 {name:"Headless piloting",field:3,info:"Keep the launch direction as forward after a turn.",headless:true,steps:[
   launch,["Face east","Turn to 090°. Headless keeps forward aligned with your launch heading.","east"],
   ["Fly north to A","Hold forward while facing east. Keep 090°.","fixedA"],
   ["Land on A","Use Down view to check your position.","pad"]]},
 gateLesson("Tunnel run","Hold the center line through five close rings.",[[0,8,1.55],[0,10,1.55],[0,12,1.55],[0,14,1.55],[0,16,1.55]]),
 gateLesson("Low to high","Climb and descend while moving through rings.",[[0,8,1.55],[0,14,3.3],[0,20,4.2],[0,26,2]]),
 pathLesson("Bowtie crossing","Cross the middle twice on two diagonal legs.",[[-5,6],[5,16],[-5,16],[5,6]],{tip:"Fly the numbered corners. Cross the center on diagonals."}),
 pathLesson("No-turn diamond","Trace four diagonal legs with the nose north.",[[-5,10],[0,16],[5,10]],{straight:true,tip:"Keep 000°. Mix forward or back with sideways roll."}),
 pathLesson("No-turn square","Change axes at each corner without yaw.",[[0,11],[7,11],[7,4]],{straight:true,tip:"Use one axis per side. Keep the nose north."}),
 {name:"Three speeds",field:3,info:"Compare Precision, Normal and Sport on the same lane.",steps:[
  launch,["Precision to A","Press M until S1. Fly over pad A.","precisionA"],
  ["Normal to H","Press M for S2. Back up to H without landing.","normalH"],
  ["Sport to A","Press M for S3. Brake early over pad A.","sportA"],
  ["Land on A","Check your alignment. Land at A.","pad"]]},
 gateLesson("Ring time trial","Clear six gates and land at H in 90 seconds.",fields[0].gates.map(g=>[g.x,g.y,g.z,g.a*180/PI]),90),
 cargoLesson("Five-load relay","Deliver five loads by magnet, then land at H.",0,5),
 cargoLesson("Triple hook run","Carry three suspended loads to the gold pad.",1,3),
 cargoLesson("Freight final","Plan a five-load route. Beat the four-minute clock.",0,5,240),
 {name:"Color match",info:"Sample the launch tile. Match the drone LED before lift.",field:3,sensorLesson:"match",steps:[
   ["Read the tile","Read the front color sensor before takeoff.","scan"],
   ["Match the LED","Set the drone LED to the color you read.","matchLED"],
   ["Take off","Use your saved reading. Lift from H.","fly"],
   ["Land on the tile","Land at the center of H.","tileHome"]]},
 {name:"Color routes",info:"Red lands on A. Green delivers cargo to C. Otherwise stay grounded.",field:3,module:0,sensorLesson:"route",steps:[
   ["Read the tile","Read the front sensor on H. Save the result before you lift.","scan"],
   ["Take off","Find the pad matching the launch color.","fly"],
   ["Land on the matching pad","Brake over the correct letter and land.","colorLand"]]},
 {name:"Hook dispatch",info:"Read both halves of a tile. Pick up one load and deliver it by hook.",field:2,module:1,sensorLesson:"dispatch",steps:[
   ["Read both sensors","Front selects a load. Back selects its delivery pad.","scan"],
   ["Take off","Use the front reading to find the load.","fly"],
   ["Hook the load","Lower the hook over the matching load.","colorLoad"],
   ["Drop the load","Follow the back reading to the destination.","colorDrop"],
   ["Land at delivery","Land on the delivery pad.","colorLand"]]}
);
const tileColors=["red","green","blue"];
const tilePairs=[["red","blue"],["green","red"],["blue","green"],["red","green"],["blue","red"],["green","blue"]];
const laneLabel=color=>"ABC"[tileColors.indexOf(color)];
class SchoolFlight extends Flight{
 constructor(id,mod){
   super(0,"lesson",id,mod);
   const g=this.guide;this.limit=g.limit;this.headless=!!g.headless;
   if(g.rings)this.field={...this.field,gates:g.rings};
   if(g.sequence)this.field={...this.field,pads:g.sequence};
   if(g.sensorLesson){
     this.sensorLesson=g.sensorLesson;
     this.startPad={...this.p};this.tileReads=0;
     this.setTile(...tilePairs[0]);
     const dispatch=this.sensorLesson==="dispatch";
     const pads=this.sensorLesson==="match"?[]:tileColors.map((color,i)=>({
       ...pad((i-1)*3.5,dispatch?12:8,laneLabel(color)),color
     }));
     this.field={...this.field,blocks:[],pads,target:null,loads:[]};
     if(this.sensorLesson==="route"){
       this.field.pads=[pads[0],{...pads[2],y:12}];
       this.cargo=[{x:0,y:8,z:.18,ox:0,oy:8,i:0,color:"green",vx:0,vy:0,vz:0,state:"waiting"}];
       this.magnetOn=false
     }
     if(dispatch)this.cargo=pads.map(({x,color},i)=>({x,y:8,z:.18,ox:x,oy:8,i,color,
       vx:0,vy:0,vz:0,state:"waiting"}));
   }
   if(g.qty===5){
     for(let [x,y] of [[-6.8,17.65],[7.1,17.75]])this.cargo.push({x,y,z:.18,ox:x,oy:y,i:this.cargo.length,vx:0,vy:0,vz:0,state:"waiting"})
   }
 }
 setTile(front,back){
   this.card=tileColors.includes(front)?front:"red";
   if(this.sensorLesson==="route"){
     const l=lessons[this.lesson],steps=[l.steps[0]];
     if(this.card==="red")steps.push(["Take off for A","Leave the cargo. Fly forward 4 m and left 3.5 m to A.","fly"],l.steps[2]);
     else if(this.card==="green")steps.push(["Green cargo","Lift, then turn on the magnet. Fly forward 4 m.","fly"],
       ["Collect cargo","Turn on the magnet over the green crate.","colorLoad"],["Deliver to C","Release on C.","colorDrop"],l.steps[2]);
     else steps.push(["Stay grounded","Use else and pass. Leave the motors off.","stay"]);
     this.guide={...l,steps}
   }
   this.backCard=this.sensorLesson==="dispatch"?
     (tileColors.includes(back)&&back!==this.card?back:(this.card==="blue"?"green":"blue")):"";
 }
 stayPut(){if(this.objective==="stay"&&!this.started&&!this.active&&!this.armed&&!this.magnetOn){this.step++;this.finish(true)}}
 get deliveryPad(){if(this.sensorLesson==="route")return this.field.pads[+(this.card==="green")];return this.sensorLesson?this.field.pads[tileColors.indexOf(this.backCard||this.card)]:null}
 scanTile(colors,mask=3){
   if(this.objective!=="scan"||this.active||distance(this.home,this.p)>.55)return;
   if(colors[0]===this.card)this.tileReads|=mask&1;
   if(this.backCard&&colors[1]===this.backCard)this.tileReads|=mask&2;
   if(this.tileReads===(this.backCard?3:1)){this.step++;this.banner=""}
 }
 checkLED(){
   if(this.objective!=="matchLED"||!this.light)return;
   const {rgb,level}=this.light,k=tileColors.indexOf(this.card);
   if(level>0&&rgb[k]>0&&rgb.every((v,i)=>i===k||v<rgb[k]*.8)){
     this.step++;this.say("LED matched. Lift and return to H.")
   }else this.say("Try again. Match the drone LED to the front reading.")
 }
 get target(){
   if(this.sensorLesson){
     if(!this.step||this.done)return null;
     if(this.sensorLesson==="match"||this.objective==="stay")return this.home;
     if(this.sensorLesson==="route"&&this.card==="green"&&!this.load&&!this.count&&this.objective!=="colorDrop")return this.cargo[0];
     if(this.backCard&&!this.load&&!this.count&&this.objective!=="colorDrop")return this.cargo[tileColors.indexOf(this.card)];
     return this.deliveryPad
   }
   if(this.objective==="visit")return this.guide.sequence[this.step-1];
   if(["precisionA","sportA","fixedA"].includes(this.objective))return this.field.pads[0];
   if(this.objective==="normalH")return this.home;
   if(this.objective==="haul"&&this.cargo.some(q=>q.state==="falling"))return this.field.target;
   return super.target
 }
 get hint(){
   if(this.sensorLesson&&!this.done){
     const o=this.objective,c=this.backCard||this.card,padName=c+" pad "+laneLabel(c);
     if(o==="scan")return [this.guide.steps[0][0],this.programMode?
       (this.backCard?"Save both readings with drone.get_colors() before takeoff.":"Read drone.get_front_color() before takeoff."):"Select Read tile on H before takeoff. The sensors face down."];
     if(this.sensorLesson==="route"){
       if(o==="colorLoad")return ["Collect the green crate",(this.magnetOn?"Magnet on.":"Activate the magnet.")+" Hover 1.2 to 3 ft above the crate."];
       if(o==="colorDrop")return ["Deliver to C","Brake over C. Switch the magnet off, then land."];
       if(o==="colorLand")return ["Land on "+this.deliveryPad.label,"Center over the letter in Down view and land."];
     }
     if(o==="colorLoad")return ["Collect "+this.card+" load "+(1+tileColors.indexOf(this.card)),(this.hook?"Hook down.":"Lower the hook.")+" Hover within 2 ft of the load at 2.5 to 4.5 ft high."];
     if(o==="colorDrop")return ["Deliver to "+padName,"Stop over the letter. Drop the load and wait for it to touch down."];
     if(o==="colorLand")return ["Land on "+padName,"Center over the letter in Down view. Land to verify the color."];
   }
   if(this.objective==="haul")return [this.guide.steps[this.step][0],this.load?"Fly above obstacles. Brake over gold and drop.":this.module?"Extend the hook. Hover 2.5 to 4.5 ft above a load.":"Hover 1.2 to 3 ft above a load to collect it."];
   if(this.objective==="visit"&&this.guide.faceLeg)return ["Face "+String((Math.round(this.legAngle*180/PI)+360)%360).padStart(3,"0")+"°","Fly to pad "+this.step+" with this heading. Brake over its center."];
   return super.hint
 }
 get legAngle(){
   let a=this.guide.sequence[this.step-2]||this.home,t=this.target;return heading(t.x-a.x,t.y-a.y)
 }
 get score(){
   if(this.guide.qty||this.guide.rings)return Math.max(0,this.count*100+(this.success?50:0)-10*this.hits);
   return Math.max(0,this.step*10-2*this.hits)
 }
 action(a){
   if(this.sensorLesson==="route"){
     if(a==="hook"&&(this.card!=="green"||!this.step))return this.say("Only green needs the magnet.");
     if(a==="hook")return this.payload(!this.magnetOn);
     if(a==="drop")this.magnetOn=false;
     if(this.objective==="stay"&&["arm","quickLift","take"].includes(a))return this.say("Blue means stay on H. Leave the motors off.");
   }
   if(this.sensorLesson&&["arm","quickLift","take"].includes(a)){
     if(!this.step)return this.say(this.backCard?"Read both colors before takeoff.":"Read the front color before takeoff.");
     if(this.objective==="matchLED")return this.say("Match the drone LED before takeoff.")
   }
   if(["arm","quickLift","take"].includes(a)&&["mapCheck","lockCheck","onCheck","slowCheck"].includes(this.objective))return this.say("Complete the preflight step first.");
   super.action(a)
 }
 lessonStep(dt,landed){
   const o=this.objective,g=this.guide,p=this.p;
   if(this.sensorLesson){
     if(o==="fly"&&this.stage==="flying")this.step++;
     if(o==="colorLoad"&&this.load)this.step++;
     if(o==="colorDrop"&&!this.load&&!this.cargo.some(c=>c.state==="falling"))this.step+=this.count?1:-1;
     if(landed&&(this.objective==="tileHome"||this.objective==="colorLand")){
       const target=this.target;
       if(distance(p,target)<(this.objective==="tileHome"?.51:target.r-.04)){
         this.step++;this.finish(true)
       }else this.say("Off target. Lift and retry "+target.label+" with the same reading.")
     }
     return
   }
   if(g.straight&&Math.abs(p.yaw)>.18){
     this.step=1;this.hold=0;this.say("Face north to restart the pattern.",.7);return;
   }
   let pass=false,dwell=0;
   switch(o){
    case "mapCheck":pass=this.checkedMap;break;
    case "front":pass=this.cameraMode===1;break;
    case "down":pass=this.cameraMode===2;break;
    case "lockCheck":pass=this.stage==="locked";break;
    case "onCheck":pass=this.stage==="ready";break;
    case "slowCheck":pass=this.slow;break;
    case "ring":case "haul":pass=this.count>=this.step;break;
    case "precisionA":case "normalH":case "sportA":case "fixedA":case "visit":
     pass=this.stage==="flying"&&distance(this.target,p)<1.23;dwell=.2;
     if(g.faceLeg)pass=pass&&Math.abs(normalize(p.yaw-this.legAngle))<.31;
     if(o==="fixedA")pass=pass&&Math.abs(normalize(p.yaw-PI/2))<.22;
     if(o==="precisionA")pass=pass&&this.slow;
     if(o==="normalH")pass=pass&&!this.slow&&!this.fast;
     if(o==="sportA")pass=pass&&this.fast;
     break;
    default:return super.lessonStep(dt,landed);
   }
   this.hold=pass?this.hold+dt:0;
   if(pass&&this.hold>=dwell){this.hold=0;this.step++;this.banner=""}
 }
}

// Classroom solo course. RECF Fast Track v1.2, setup 1.1–1.7 and manual 3.
// Coordinates below are in feet from the SW corner of the L. Room margins are for practice.
const IN=1/12, SX=-5.75,SY=6, at=(x,y,z=0)=>({x:SX+x,y:SY+y,z});
const soloArch=(x,y,a,color)=>({...at(x,y,2.6),a,color,arch:true,r:2.5});
const soloRing=(x,y,z,a,color,mini=0)=>({...at(x,y,z*IN),a,color,mini,r:(mini?9:12)*IN,outer:(mini?11:15)*IN});
const soloBox=(x,y,size,h,color)=>({...at(x,y,h/24),b:size/24,h:h*IN,color});
// Dimension arrows to box edges. Approximate 1 ft offsets for the mini ring centers.
// The mini opening is modeled at 18 in. Bracket heights approximate center heights.
// The pilot walks parallel to the 16 ft mat inside the west station.
const walkPosition=p=>clamp(p.y-SY,0,16);
const stationEye=lane=>at(-1.75,lane,5);
const course={
 start:at(1.75,.5),pad:at(1.75,3.25),red:soloArch(1.75,2,0,"#f14a5d"),
 green:soloRing(2,6,57,0,"#35d996"),
 cube:soloBox(1.75,8+8.5*IN,17,20,"#ed4954"),
 m1:soloRing(3,14,24,0,"#ffc36b",1),
 m2:soloRing(2,15,34,-PI/2,"#ffab4e",2),
 m3:soloRing(1,14,44,PI,"#fa9134",3),
 blue:soloArch(4.5,14.25,PI/2,"#3586f8"),
 yellow:soloRing(7,14.5,34,0,"#ffda38"),
 tube:{...at(10,14.5,38.5*IN),r:11.75*IN,low:29*IN,high:48*IN},
 small:soloBox(10,14.5,12,13,"#398fff")
};
const soloGates=[course.red,course.green,course.m1,course.m2,course.m3,course.blue,course.yellow],
 soloCubes=[course.cube,course.small],
 poles=[at(2,6,3.5),at(2,14,44*IN),at(8.5,14.5,course.tube.z)];
const skillField={name:"Fast Track",indoor:true,type:"solo",event:"Solo piloting",w:13,d:28,h:11,gates:soloGates,blocks:[]};
const spiralTasks=[
 ["m1","Mini 1 · north","Fly north through the low hoop at 2 ft."],
 ["m2","Mini 2 · west","Fly west behind the pole at 2.8 ft."],
 ["m3","Mini 3 · south","Return south through the high hoop at 3.7 ft."]
];
const routeSteps=[
 ["red","Red arch","Fly north under red, then climb for green."],
 ["green","Green keyhole","Aim north at 4.75 ft. Brake after the ring."],
 ["cube","Large cube","Descend before the cube. Cross two different sides at 0.8 ft."],
 ...spiralTasks,
 ["blue","Blue arch · out","Pass east under blue. Stay south of yellow."],
 ["yellow","Yellow · through","Fly north through yellow at 2.8 ft. Brake beyond the hoop."],
 ["over","Yellow · over","Climb above 4.3 ft. Cross south over the top center."],
 ["yellow","Yellow · repeat","Descend on the south side. Fly north through yellow again."],
 ["tube","Vertical tunnel","Climb above 4.3 ft. Move east over the tunnel, then descend to 1.8 ft."],
 ["back","Blue arch · back","Move south of the small cube. Fly west along the near edge under blue."],
 ...spiralTasks,
 ["repeat","Return over red","Fly south over red at 6.8 ft, then north under it. Or land for points."]
];
const phaseEnd={3:5,6:10,12:15,15:10},phaseNames=["Opening run","Spiral","Yellow loop","Spiral again"];
const phaseBounds=[0,3,6,12,15];
const ftPhase=i=>i<3?1:i<6?2:i<12?3:4;
const soloPos=(g,p)=>{let x=p.x-g.x,y=p.y-g.y;return [x*sin(g.a)+y*cos(g.a),x*cos(g.a)-y*sin(g.a)]};
// CoDrone EDU technical specifications v1.1. All Fast Track geometry uses feet.
const eduSize={width:138.8/304.8,length:138.5/304.8,height:34.8/304.8};
const soloR=eduSize.width/2,halfHeight=eduSize.height/2;
// Rounded outline of the four guards. Their centers match the rendered model.
// A diagonal heading needs more room than a straight pass.
const guardR=soloR*.475,guardX=soloR-guardR,guardY=eduSize.length/2-guardR;
const eduExtent=a=>guardR+guardX*Math.abs(cos(a))+guardY*Math.abs(sin(a));
const eduReach=hypot(guardX,guardY)+guardR;
// Farthest guard tip from a target center in the horizontal plane.
function guardDistance(p,o){
 const x=p.x-o.x,y=p.y-o.y,c=cos(p.yaw),s=sin(p.yaw);
 return hypot(Math.abs(x*c-y*s)+guardX,Math.abs(x*s+y*c)+guardY)+guardR;
}
// Signed clearance in feet. Negative means a guard overlaps a solid surface.
// Keep the openings hollow so steering along an edge releases the blocked input.
const soloObstacles=[...poles,...soloGates,course.tube,...soloCubes];
function clearance(o,p){
 const x=p.x-o.x,y=p.y-o.y,z=p.z;
 if(o.a!==undefined){
   const [d,u]=soloPos(o,p),side=Math.abs(u),depth=eduExtent(p.yaw-o.a+PI/2);
   const face=Math.abs(d)-depth-.012;
   if(face>.002)return face;
   const edge=clamp(face+guardR,0,guardR);
   const span=eduExtent(p.yaw-o.a)-guardR+Math.sqrt(Math.max(0,guardR**2-edge**2));
   if(o.arch){
     const arc=v=>Math.sqrt(Math.max(0,1-v*v))*2.5;
     const outside=Math.max(side-span-4.25,z-halfHeight-(74*IN-2.5+arc(Math.max(0,side-span)/4.25)));
     const inside=Math.min(2.5-side-span,63*IN-2.5+arc((side+span)/2.5)-z-halfHeight);
     return Math.max(face,outside,inside);
   }
   const dz=Math.abs(z-o.z);
   return Math.max(face,hypot(Math.max(0,side-span),Math.max(0,dz-halfHeight))-o.outer,
     o.r-hypot(side+span,dz+halfHeight));
 }
 if(o===course.tube){
   return Math.max(o.low-halfHeight-z,z-halfHeight-o.high,hypot(x,y)-o.r-eduReach-.012,
     o.r-.012-guardDistance(p,o));
 }
 if(o.b!==undefined){
   const dx=Math.abs(x),dy=Math.abs(y),rx=eduExtent(p.yaw),ry=eduExtent(p.yaw+PI/2);
   const posts=Math.max(o.b-rx-.07-dx,o.b-ry-.07-dy);
   const opening=Math.min(posts,o.h-.105-halfHeight-z,z-halfHeight-.102);
   return Math.max(dx-o.b-rx,dy-o.b-ry,z-o.h-halfHeight+.0001,opening);
 }
 return Math.max(z-o.z-halfHeight,hypot(x,y)-.035-eduExtent(p.yaw-heading(x,y)+PI/2));
}
// Use the velocity into the surface, in ft/s. A fast sideways graze still bounces.
const hardImpact=(speed,nz)=>speed>=(Math.abs(nz)>.8?2.15:3.15),flipChance=.2;
class SkillsFlight extends Flight{
 constructor(mode="timed",phase=1,setup={}){
   super(0,mode);this.skills=true;this.index=4;this.field=skillField;this.home=course.start;
   if(mode==="timed")this.limit=60;
   this.from=mode==="timed"?1:phase;this.count=phaseBounds[this.from-1];
   this.returning=false;this.completed=[false,false,false,false];this.phaseNotice=null;
   this.legs=[0,0,0,0];this.laps=0;this.landing=0;this.lifted=false;
   this.hoverZ=2.25;
   this.slot=this.from===1&&[0,1,2].includes(setup.slot)?setup.slot:1;
   this.startDegrees=Number.isFinite(setup.startDegrees)?((Math.round(setup.startDegrees)%360)+360)%360:90;
   // Centers of three 14 in wide lanes, 6 in inside the 42 x 12 in start strip.
   let start=[null,at((this.slot+.5)*3.5/3,.5),at(3,12.45),at(3.1,12.92),at(3,12.45)][this.from];
   this.restHeight=halfHeight;this.wallRadius=eduReach;
   this.home=start;
   Object.assign(this.p,start,{z:this.restHeight,yaw:this.startDegrees*PI/180});
   this.launchHeading=this.p.yaw;this.setStation(0);
 }
 get down(){return this.stage==="falling"||this.stage==="flipped"}
 fall(flip){
   if(!this.active)return;
   const p=this.p;
   this.stage="falling";this.crashes++;this.armed=false;this.engine=0;
   this.contacts.length=0;this.pending=null;this.impact=.38;
   this.fallTime=0;this.invert=flip;this.bank=p.roll;this.tilt=p.pitch;
   p.vx*=.28;p.vy*=.28;p.vz=Math.min(0,p.vz);p.turn=0;
   this.dropTo=this.surface(p)+halfHeight;
   this.duration=Math.max(.18,(p.vz+Math.sqrt(p.vz*p.vz+64.348*Math.max(0,p.z-this.dropTo)))/32.174)
 }
 advanceFall(dt,south=0,north=this.field.d){
   this.clock+=dt;this.cool-=dt;this.impact=Math.max(0,this.impact-dt);
   if(this.stage==="flipped")return;
   const p=this.p;
   this.fallTime+=dt;
   const t=Math.min(1,this.fallTime/this.duration);
   p.roll=lerp(this.bank,this.invert?PI:0,t)+.5*sin(PI*t);
   p.pitch=this.tilt*(1-t)+.24*sin(PI*t);
   p.vz-=32.174*dt;
   p.x=clamp(p.x+dt*p.vx,-this.field.w+eduReach,this.field.w-eduReach);
   p.y=clamp(p.y+dt*p.vy,south+eduReach,north-eduReach);
   this.dropTo=Math.min(this.dropTo,this.surface(p)+halfHeight);
   p.z=Math.max(this.dropTo,p.z+p.vz*dt);
   const landed=t===1&&p.z<=this.dropTo;
   if(landed){
     p.vx=p.vy=p.vz=p.pitch=0;p.roll=this.invert?PI:0;
     this.stage=this.invert?"flipped":"ready";this.recoveredAt=this.clock;
     this.inwardTime=0;this.ignoreCorners=false;
   }
   return landed
 }
 setStation(mode){
   this.stationMode=mode; // 0 follows the drone, other presets are fixed distances along the mat.
   this.station=mode||walkPosition(this.p);
 }
 get total(){return 15}
 get lap(){return this.laps+1}
 get phaseNumber(){return ftPhase(this.count)}
 get phaseStep(){return this.count-phaseBounds[this.phaseNumber-1]}
 get phaseLength(){return phaseBounds[this.phaseNumber]-phaseBounds[this.phaseNumber-1]}
 get infoStep(){return routeSteps[this.returning?this.total:this.count]}
 get score(){return (this.lifted?5:0)+this.legs.reduce((a,b)=>a+b,0)+this.landing}
 get task(){return this.infoStep[0]}
 get target(){
   const goal=this.task;
   return goal==="over"?{...course.yellow,z:4.7}:goal==="back"?course.blue:goal==="repeat"?{...course.red,z:6.8}:course[goal];
 }
 get hint(){
   let [,name,details]=this.infoStep;
   if(this.stage==="ready"&&this.lifted)return [this.landing?"Landing +"+this.landing+" pts":"On the ground","Finish to keep your score or take off to continue."];
   if(this.task==="red"&&this.p.y<course.red.y){
     const d=Math.round(this.steeringHeading*4/PI);
     const toward=["Pitch forward (↑)","Fly forward and left (↑ ←)","Roll left (←)","Fly back and left (↓ ←)","Pitch back (↓)","Fly back and right (↓ →)","Roll right (→)","Fly forward and right (↑ →)"][(d+8)%8];
     return [name,toward+" to go north under red."];
   }
   if(this.task==="green"){
     if(this.pending==="green")return [name,"Keep flying north until the rear guards clear the ring."];
     if(this.p.y>course.green.y+eduReach)return [name,"Green missed. Return south, then fly north through it at 4.75 ft."];
   }
   return [name,details]
 }
 action(a){
   if(this.done)return;
   if((a==="take"||a==="quickLift"&&this.armed)&&this.stage==="ready"){
     this.landing=0;this.hoverZ=Math.max(this.p.z+.6,2.25);
     for(let b of soloCubes)if(this.p.z<b.h&&distance(this.p,b)<b.b)this.hoverZ=b.h*.48;
     if(distance(this.p,course.small)<.8)this.hoverZ=1.94;
   }
   if(["motor","magnet","hook","drop"].includes(a))return this.say("Payload practice is in Freight Yard.");
   super.action(a);
 }
 hit(){
   if(this.cool<=0){this.hits++;this.impact=.24;this.say("Contact · realign",.62)}
   this.cool=.58;
 }
 get landedName(){return ({0:"Floor or airborne",5:"Pad",10:"Cube",15:"Bullseye"})[this.landing]}
 surface(old,point=this.p){
   for(let b of soloCubes)if(old.z>=b.h+halfHeight-.001&&Math.max(Math.abs(point.x-b.x),Math.abs(point.y-b.y))<=b.b+.085)return b.h;
   return 0;
 }
 clear(){
   this.pending=null;this.inBox=false;this.tubeEntry=false;
   if(this.returning){
     this.returning=false;
     this.phaseNotice={title:"Return complete",next:"Lap "+this.lap+" · Fly north under red",until:this.clock+2.2};
     this.banner="";return;
   }
   const n=this.phaseNumber,award=phaseEnd[++this.count];
   if(!award){
     // The return prompt is obsolete once the pilot has flown back under red.
     if(this.count===1)this.phaseNotice=null;
     this.say(routeSteps[this.count-1][1]+" cleared",.85);return
   }
   this.legs[n-1]+=award;
   if(n===4){
     // Start the new checklist with the lap counter. The return over red
     // still gates the first pass under it. Points stay in the cumulative legs.
     this.laps++;this.count=0;this.completed.fill(false);this.returning=true;
   }else this.completed[n-1]=true;
   this.banner="";
   this.phaseNotice={title:"Phase "+n+" complete",award,until:this.clock+2.7,
     next:n===4?"Lap "+this.lap+" · Return over red":"Phase "+(n+1)+" · "+phaseNames[n]};
 }
 // First enter through a plane, then require the trailing edge to clear it.
 crossing(id,g,old,allowed,direction=1){
   let d=soloPos(g,this.p)[0]*direction,prev=soloPos(g,old)[0]*direction;
   if(!allowed||d<0){if(this.pending===id)this.pending=null;return}
   if(prev<0&&d>=0)this.pending=id;
   if(this.pending===id&&d>=eduExtent(this.p.yaw-g.a+PI/2))this.clear(id);
 }
 // Use the local outward normal, including on the inside of a hoop or tube.
 deflect(o,old){
   const p=this.p,blocked=q=>clearance(o,q)<0;
   const slope=k=>clearance(o,{...p,[k]:p[k]+.0001})-clearance(o,{...p,[k]:p[k]-.0001});
   let nx=slope("x"),ny=slope("y"),nz=slope("z");
   // At a thin gate, an approach from the front strikes the flat face first.
   // Keep the drone on the approach side instead of guiding it through the rim.
   if(o.a!==undefined){
     const d=soloPos(o,p)[0],prev=soloPos(o,old)[0],a=sin(o.a),b=cos(o.a);
     if(Math.abs(prev)>Math.abs(d)&&!blocked({...p,x:p.x+(prev-d)*a,y:p.y+(prev-d)*b})){
       nx=Math.sign(prev)*a;ny=Math.sign(prev)*b;nz=0;
     }
   }
   let mag=hypot(nx,ny,nz);
   if(mag<1e-9){
     nx=old.x-p.x;ny=old.y-p.y;nz=old.z-p.z;mag=hypot(nx,ny,nz);
     if(mag<1e-9){nx=1;mag=1}
   }
   nx/=mag;ny/=mag;nz/=mag;
   // Resolve the overlap along the normal, even when turning widens the footprint.
   const inside=d=>blocked({x:p.x+nx*d,y:p.y+ny*d,z:p.z+nz*d,yaw:p.yaw});
   let lo=0,hi=.005;
   while(hi<.08&&inside(hi))hi*=2;
   if(inside(hi)){
     // At the junction of two solids, retreat along the incoming path.
     nx=old.x-p.x;ny=old.y-p.y;nz=old.z-p.z;mag=hypot(nx,ny,nz);
     if(mag>1e-9){nx/=mag;ny/=mag;nz/=mag;hi=mag}
     else{nx=0;ny=0;nz=1;hi=.003}
   }
   for(let i=0;i<8;i++){
     const mid=(lo+hi)/2;
     if(inside(mid))lo=mid;else hi=mid;
   }
   this.rebound(nx,ny,nz,hi,blocked);
 }
 gates(old){
   const p=this.p;
   for(const obstacle of soloObstacles)if(clearance(obstacle,p)<0){
     this.deflect(obstacle,old);break;
   }
   // A rim graze can occur on the crossing frame or during the exit.
   // Judge the resolved position every tick. crossing() cancels a reversal
   // or an invalid line and still requires the trailing guard to clear.
   if(this.active)this.checkRoute(old);
 }
 checkRoute(old){this.checkTask(this.task,this.target,old)}
 checkTask(task,goal,old){
   const p=this.p,t=course.tube;
   if(task==="cube"){
     const rx=eduExtent(p.yaw),ry=eduExtent(p.yaw+PI/2);
     let b=course.cube;
     const side=o=>{let dx=o.x-b.x,dy=o.y-b.y;return Math.abs(dx)>Math.abs(dy)?Math.sign(dx):2*Math.sign(dy)};
     const far=(o,sign)=>Math.max(Math.abs(o.x-b.x)+sign*rx,Math.abs(o.y-b.y)+sign*ry);
     if(p.z>=b.h-halfHeight)this.inBox=false;
     else if(far(p,1)<b.b&&!this.inBox)this.inBox=side(old);
     else if(far(p,-1)>b.b&&this.inBox){if(side(p)!==this.inBox)this.clear("cube");this.inBox=false}
   }else if(task==="tube"){
     if(guardDistance(p,t)>t.r)this.tubeEntry=false;
     else if(old.z>=t.high&&p.z<t.high)this.tubeEntry=true;
     else if(this.tubeEntry&&p.z<=t.low-halfHeight)this.clear("tube");
   }else{
     let g=task==="over"?course.yellow:task==="repeat"?course.red:goal;
     let [d,u]=soloPos(g,p);
     const valid=task==="over"?p.z-halfHeight>=g.z+g.outer&&Math.abs(u)<=1.08:
       task==="repeat"?p.z-halfHeight>=74*IN&&Math.abs(u)<=4.25:
       g.arch?Math.abs(u)<g.r&&p.z<63*IN:hypot(u,p.z-g.z)<g.r;
     this.crossing(task,g,old,valid,["back","over","repeat"].includes(task)?-1:1);
   }
 }
 skillsTick(dt,landed){
   if(!this.stationMode){
     // Smooth at any frame rate. Stop at each end of the station, then pan.
     const delta=walkPosition(this.p)-this.station;
     this.station=clamp(this.station+clamp(delta*(1-Math.exp(-4*dt)),-5*dt,5*dt),0,16);
     if(Math.abs(delta)<.002)this.station=walkPosition(this.p);
   }
   if(!this.lifted&&this.p.z>halfHeight+.005){this.lifted=true;this.say("Takeoff   +5 pts",.82)}
   if(landed){
     const r=distance(this.p,course.pad);
     const outline=guardDistance(this.p,course.pad);
     this.landing=this.p.z>halfHeight+.1?10:outline<=5*IN?15:r<=1.25?5:0;
     this.say(this.landedName+"   +"+this.landing+" pts");
   }
 }
}

// Solo piloting and the Python radio share the same crash and recovery model.
// The Teamwork subclass has its own AI fall decisions and field boundaries.
class SkillsRound extends SkillsFlight{
 constructor(mode,phase,setup={}){
   super(mode,phase,setup);
   this.random=setup.random||Math.random;this.crashes=setup.record?.crashes||0;
   this.recoveredAt=-Infinity
 }
 action(a){if(!this.down)super.action(a)}
 deflect(o,old){
   this.itemContact=true;
   super.deflect(o,old);
   this.itemContact=false
 }
 rebound(nx,ny,nz,depth,blocked){
   const p=this.p,speed=-(p.vx*nx+p.vy*ny+p.vz*nz);
   const deck=nz===1&&soloCubes.some(b=>Math.abs(p.z-halfHeight-b.h)<.08&&
     Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<=b.b+.09);
   super.rebound(nx,ny,nz,depth,blocked);
   if(this.active&&(this.itemContact||deck)&&hardImpact(speed,nz)){
     this.inBox=false;this.tubeEntry=false;this.spiralStep=0;this.phaseNotice=null;
     this.fall(this.random()<flipChance);
     this.say("Hard hit · Falling",1)
   }
 }
 tick(dt,axes=zeroAxes){
   if(this.done)return;
   if(!this.down)return super.tick(dt,axes);
   if(this.started)this.time+=dt;
   if(this.limit&&this.time>=this.limit-1e-8){this.time=this.limit;this.finish(false);return}
   const landed=this.advanceFall(dt);
   // A fall never scores a landing or a checkpoint.
   if(landed){
     this.say(this.down?(this.autonomous?"Flipped · Reset drone":"Flipped · Finish run"):
       this.autonomous?"Upright · Ready for takeoff":"Upright · Take off to continue",4)
   }
   if(landed!==undefined)this.skillsTick(dt,false)
 }
}

// RECF Fast Track v1.2, section 4.2. The two blue directions share a cap.
// These values drive the in-flight score, scorecard and final total.
const autoTasks={
 red:["Red arch",5,"North"],blue:["Blue arch",5,"East or west"],
 green:["Green keyhole",10,"North"],yellow:["Yellow keyhole",20,"North, single pass"],
 cube:["Large cube",25,"Exit a different side"],
 m1:["Mini 1",15,"North"],m2:["Mini 2",15,"West"],m3:["Mini 3",15,"South"],
 spiral:["Spiral bonus",10,"1, 2, 3 uninterrupted"],tube:["Tunnel",15,"Top to bottom"]
};
const autoKeys=Object.keys(autoTasks);
const autoMax=5+2*autoKeys.reduce((sum,key)=>sum+autoTasks[key][1],0)+15;
function legalStrip(p){
 const dx=eduExtent(p.yaw),dy=eduExtent(p.yaw+PI/2);
 return p.x-SX>=dx&&p.x-SX<=3.5-dx&&p.y-SY>=dy&&p.y-SY<=1-dy;
}
function clearPlacement(p){
 const f=skillField;
 return Number.isFinite(p.x+p.y+p.yaw)&&Math.abs(p.x)<=f.w-eduReach&&p.y>=eduReach&&p.y<=f.d-eduReach&&
   soloObstacles.every(o=>clearance(o,p)>=0);
}
class AutonomousFlight extends SkillsRound{
 constructor(mode="practice",phase=1,config={}){
   super(mode,phase,config);
   this.programMode=this.autonomous=true;
   if(mode==="timed")this.limit=180;
   if(config.spot){
     const atFloor={...this.p,x:config.spot.x,y:config.spot.y,z:halfHeight};
     if(!clearPlacement(atFloor))throw Error("Choose a clear spot on the field.");
     Object.assign(this.p,atFloor);this.home={x:this.p.x,y:this.p.y,z:0};
     this.customStart=true;this.setStation(0)
   }
   const record=config.record||{};
   this.counts=Object.fromEntries(autoKeys.map(k=>[k,record.counts?.[k]||0]));
   this.count=Object.values(this.counts).reduce((n,v)=>n+v,0);
   this.lifted=!!record.lifted;this.hits=record.hits||0;
   this.time=record.time||0;this.started=!!record.started;this.resets=record.resets||0;
   this.openRun=!!record.openRun;
   this.spiralStep=0;
 }
 // Carry only completed work. Position, motion, partial crossings, provisional
 // landing and the spiral sequence belong to the previous launch.
 record(){
   return {counts:{...this.counts},lifted:this.lifted,hits:this.hits,crashes:this.crashes,time:this.time,
     started:this.started,resets:this.resets,openRun:this.openRun}
 }
 get eligible(){return this.mode==="timed"&&!this.openRun}
 get total(){return 2*autoKeys.length}
 get score(){
   return (this.lifted?5:0)+autoKeys.reduce((total,key)=>total+this.counts[key]*autoTasks[key][1],0)+this.landing;
 }
 get task(){return null}
 get target(){return null}
 get hint(){
   const tip=this.done?"View final scorecard":this.spiralStep?"Spiral bonus · Next mini "+(this.spiralStep+1):
     this.landing?"Final landing pending · "+this.landing+" pts":"Any order · View scorecard";
   return [this.score+" pts",tip]
 }
 checkRoute(old){
   for(const key of autoKeys)if(key!=="spiral")this.checkTask(key,course[key],old);
   this.checkTask("back",course.blue,old)
 }
 clear(id){
   if(id==="back")id="blue";
   this.pending=null;this.tubeEntry=false;this.inBox=false;
   const bonus=id==="m3"&&this.spiralStep===2&&this.counts.spiral<2;
   this.spiralStep=id==="m1"?1:id==="m2"&&this.spiralStep===1?2:0;
   let award=0;
   if(this.counts[id]<2){
     this.counts[id]++;this.count++;
     award=autoTasks[id][1]
   }
   if(bonus){this.counts.spiral++;this.count++;award+=autoTasks.spiral[1]}
   const name=autoTasks[id][0]+(bonus?" + spiral":"");
   this.say(name+(award?"   +"+award+" pts":" · 2 of 2 already scored"),1.4)
 }
 skillsTick(dt,landed){
   super.skillsTick(dt,landed);
   if(landed)this.spiralStep=0;
 }
}

// Flight Lab sensor model. Distances at this boundary are metres. Classroom fields
// and the solo course use different world units and share the same virtual radio.
const palette={
 white:[239,245,249],red:[236,56,56],yellow:[255,210,47],green:[27,187,116],
 "light blue":[76,210,241],blue:[48,102,224],purple:[170,76,212],black:[19,26,33],Unknown:[0,0,0]
};
const ledHex=rgb=>"#"+rgb.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,"0")).join("");
function ledAt(light,t){
 if(!light)return [36,228,190];
 const {rgb,level,mode,speed,start}=light,u=(t-start)/( .2*(11-speed)),v=u%1;
 const amp=mode==="blink"?+(v<.5):mode==="double_blink"?+(v<.16||v>.28&&v<.44):
   mode==="dimming"?.5+.5*cos(TAU*v):mode==="fade_in"?v:mode==="fade_out"?1-v:1;
 return rgb.map((a,i)=>Math.round(level*(mode==="rainbow"?127.5*(1+cos(u*TAU-i*TAU/3)):a*amp)));
}
const unitsOf=s=>s.skills?.3048:1,rad2deg=180/PI;
function groundColor(s,x,y,z){
 if(s.pick)return pickPads.find(g=>pickInside({x,y},g))?.color||"black";
 if(s.card&&distance(s.startPad||s.home,{x,y})<(s.skills?.49:.55)){
   const o=s.startPad||s.home,forward=(x-o.x)*sin(o.yaw||0)+(y-o.y)*cos(o.yaw||0);
   return forward<0&&s.backCard?s.backCard:s.card
 }
 if(s.skills){
   for(const b of soloCubes)if(z>b.h&&Math.max(Math.abs(x-b.x),Math.abs(y-b.y))<=b.b)return b===course.cube?"red":"blue";
   const u=x-SX,v=y-SY;
   if(Math.abs(u-1.75)<1.75&&v>=0&&v<=1)return "green";
   if(distance(course.pad,{x,y})<1.25)return "red";
   return "black";
 }
 const f=s.field;
 for(const o of [s.home,...(f.pads||[]),...(f.target?[f.target]:[])]){
   if(distance(o,{x,y})<o.r)return o===f.target?"yellow":o===s.home?"white":o.color||"light blue";
 }
 for(const [cx,cy,w,d,h] of f.blocks)if(z>h&&Math.abs(x-cx)<=w&&Math.abs(y-cy)<=d)return "blue";
 return "black";
}
// Intersect a ToF beam with the actual frame, not a filled bounding box across the opening.
function beamHit(s,x,y,z){
 if(s.pick)return pickBeam(x,y,z);
 const f=s.field;
 if(Math.abs(x)>=f.w||y<=0||y>=f.d||z<0)return true;
 if(!s.skills){
   for(const [cx,cy,w,d,h] of f.blocks)if(z<=h&&Math.abs(x-cx)<w&&Math.abs(y-cy)<d)return true;
   for(const g of f.gates){
     const [a,b]=soloPos(g,{x,y});
     if(Math.abs(a)>.13)continue;
     if(Math.abs(hypot(b,z-g.z)-g.r)<=.13||z<g.z-g.r*.7&&Math.abs(Math.abs(b)-g.r*.68)<.045)return true;
   }
   for(const o of s.cargo)if(o!==s.load&&o.state!=="delivered"&&Math.abs(z-o.z)<.17&&Math.abs(x-o.x)<.215&&Math.abs(y-o.y)<.215)return true;
   return false
 }
 for(const o of soloCubes){
   const a=Math.abs(x-o.x),b=Math.abs(y-o.y);
   if(a<o.b&&b<o.b&&z<=o.h&&(z>=o.h-.105||z<=.102||a>o.b-.07&&b>o.b-.07))return true;
 }
 const t=course.tube;
 if(z>=t.low&&z<=t.high&&Math.abs(distance(t,{x,y})-t.r)<.018)return true;
 for(const g of poles)if(z<=g.z&&distance(g,{x,y})<.037)return true;
 for(const g of soloGates){
   const [a,b]=soloPos(g,{x,y});
   if(Math.abs(a)>.02)continue;
   if(g.arch){
     const arc=r=>2.5*Math.sqrt(Math.max(0,1-(b/r)**2));
     if(Math.abs(b)<=4.25&&z<=74/12-2.5+arc(4.25)&&(Math.abs(b)>2.5||z>=63/12-2.5+arc(2.5)))return true;
   }else{const r=hypot(b,z-g.z);if(r>=g.r&&r<=g.outer)return true}
 }
 return false;
}
function ranges(s){
 const p=s.p,m=unitsOf(s),dx=sin(p.yaw)/m,dy=cos(p.yaw)/m;
 let front=999,bottom=(p.z-s.restHeight)*m,step=s.skills?.008:.015;
 // The range finder sits at the nose. Distance to the floor comes from the underside.
 const offset=s.pick?.092:s.skills||s.member!=null?.069:.34;
 for(let a=0;a<=1.500001;a+=step){
   if(beamHit(s,p.x+dx*(offset+a),p.y+dy*(offset+a),p.z)){front=Math.round(a*1000)/10;break}
 }
 if(s.skills||s.field.blocks.length||s.field.gates.length||s.cargo.length){
   for(let a=0;a<Math.min(bottom,1.605);a+=step){
     if(beamHit(s,p.x,p.y,p.z-s.restHeight-a/m)){bottom=a;break}
   }
 }
 return [front,bottom>1.6+1e-9?999.99:Math.max(0,Math.round(bottom*1000)/10)]
}
function frameAxes(x,y,yaw){
 return [x*sin(yaw)+y*cos(yaw),y*sin(yaw)-x*cos(yaw)];
}
function readInstruments(s){
 const p=s.p,m=unitsOf(s),origin=s.origin||{...s.home,yaw:s.launchHeading??0},z=(p.z-s.restHeight)*m;
 const [x,y]=frameAxes((p.x-origin.x)*m,(p.y-origin.y)*m,origin.yaw);
 const [vx,vy]=frameAxes(p.vx*m,p.vy*m,p.yaw),[front,height]=ranges(s);
 const yaw=normalize((s.zeroYaw??origin.yaw)-p.yaw)*rad2deg;
 const [ax,ay]=frameAxes((s.ax||0)*m,(s.ay||0)*m,p.yaw);
 const round=(v,n=2)=>Number(v.toFixed(n)),cs=[];
 for(const k of [1,-1]){
   const u=k*.032/m;
   cs.push(!s.active&&height<=4?groundColor(s,p.x+u*sin(p.yaw),p.y+u*cos(p.yaw),p.z):"Unknown")
 }
 // Track barometric elevation separately from optical height over an object.
 const alt=z+.005*sin(.54*s.clock),press=101325-100*alt/9.34;
 const flying=s.airtime??s.time;
 return {t:round(s.clock,3),x:round(x,3),y:round(y,3),z:round(z,3),front,height,
   flow:[round(vx,3),round(vy,3)],vz:round(p.vz*m,3),
   accel:[ax*10,ay*10,(9.81+(s.az||0)*m)*10].map(v=>Math.round(clamp(v,-1568,1568))),
   gyro:[(s.rollRate||0)*rad2deg,(s.pitchRate||0)*rad2deg,-p.turn*rad2deg].map(v=>Math.round(v)),
   angles:[normalize(p.roll+(s.flipRoll||0))*rad2deg,normalize(p.pitch+(s.flipPitch||0))*rad2deg,yaw].map(v=>round(v,1)),
   pressure:round(press),elevation:round(alt,3),temp:round(24+6*(1-Math.exp(-flying/95)),1),
   battery:Math.max(0,100-Math.floor(flying/4.8)),colors:cs,rgb:cs.map(n=>palette[n]),
   stage:s.armed?"armed":s.stage,headless:s.headless,speed:s.speedLevel,trim:s.trim||[0,0],
   time:Math.round(flying*1000),launches:s.launches||0,landings:s.landings||0,hits:s.hits,
   led:ledAt(s.light,s.clock),controller:ledAt(s.ctrlLight,s.clock),load:!!s.load,hook:s.hook,
   sticks:s.sticks||[0,0,0,0],buttons:s.buttons||0};
}
function prepEducation(s,config){
 const m=unitsOf(s);
 s.programMode=true;
 if(s.sensorLesson)s.setTile(config.card,config.backCard);
 else{s.card=config.card||"";s.backCard=config.backCard||""}
 s.origin={...s.p};s.startPad={...s.p};s.zeroYaw=s.p.yaw;
 s.trim=[0,0];s.airtime=0;s.launches=0;s.landings=0;s.cameraMode=config.view;
 if(!s.guide)s.headless=!!config.headless;
 s.setSpeed(config.slow?1:config.fast?3:2);
 if(s.skills)s.setStation(config.station||0);
 s.hoverZ=.80/m+s.restHeight;
 return s;
}

// Shared launch coordinates, in cm from the stage center, positive X forward and Y left.
// Flight uses metres with +x east and +y north. Each drone keeps a separate odometry origin.
const SWARM_FIELD=5;
const swarmField={name:"Swarm Lab",type:"swarm",indoor:true,w:6,d:8,h:5,gates:[],blocks:[]};
function swarmLayout(n,shape="line"){
 return Array.from({length:n},(_,i)=>{
   const t=i-(n-1)/2;
   if(shape==="ring"){
     const angle=TAU*i/n,r=Math.min(240,Math.max(110,n*21));
     return [Math.round(r*cos(angle)),Math.round(-r*sin(angle))];
   }
   if(shape==="vee")return [Math.round((n-1)*33-Math.abs(t)*130),Math.round(-t*100)];
   if(shape==="grid"){
     const cols=Math.ceil(n/2),row=i>=cols?1:0,count=row?n-cols:cols;
     return [row?-90:90,Math.round(((count-1)/2-i%cols)*150)]
   }
   return [0,Math.round(-t*Math.min(160,900/(n-1)))];
 });
}
function swarmProblem(pads){
 if(!Array.isArray(pads)||pads.length<2||pads.length>10)return "Choose 2 to 10 drones.";
 for(const [i,p] of pads.entries()){
   if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>300||Math.abs(p[1])>500)
     return "Drone "+i+" needs X from −300 to 300 and Y from −500 to 500 cm.";
   for(let j=0;j<i;j++)if(hypot(p[0]-pads[j][0],p[1]-pads[j][1])<61)
     return "Move drones "+j+" and "+i+" at least 61 cm apart.";
 }
 return "";
}
function setSwarmPad(s,[x,y]){
 const east=-y/100,north=4+x/100;
 Object.assign(s.p,{x:east,y:north,z:s.restHeight,yaw:0});
 s.home={x:east,y:north,r:.245};s.startPad={...s.p};s.origin={...s.p};s.zeroYaw=0;
}
function swarmMember(pad,i){
 const s=new Flight(0,"free");
 s.field=swarmField;s.index=SWARM_FIELD;s.member=i;s.wallRadius=.12;s.restHeight=.04;
 setSwarmPad(s,pad);
 s.light={rgb:[255,255,255],level:1,mode:"solid",speed:5,start:0};
 return s;
}
function swarmStage(pads){
 const root=new Flight(0,"free");
 root.index=SWARM_FIELD;root.field=swarmField;root.swarm=true;
 root.pads=pads.map(p=>[...p]);
 root.fleet=pads.map((p,i)=>prepEducation(swarmMember(p,i),{}));
 return root;
}

// Pick & Drop, manual v1.2 SC1–13, GG11–12, DSC1–8.
// The measured assembly is in inches here. Flight physics always uses metres.
const inch=.0254,airSize={w:.22,d:.19,feet:.04},pickSystems="ABCDEF";
const pickPoints=[
 ["Ball · drop zone",1,1,5,1,1,1],
 ["Ball · same tower",4,3,5,7,4,4],["Ball · other tower",2,1,3,2,2,4],
 ["Ball · same pole",5,8,5,5,5,5],["Ball · other pole",3,4,3,3,3,5],
 ["Cargo · same platform",6,6,5,6,6,6],["Cargo · other platform",4,4,3,4,4,6],
 ["Occupied goal",10,10,10,10,7,10],["Tunnel pass",5,5,5,5,10,5],
 ["Landing",5,5,5,5,8,5],["Obstacle bonus",5,5,5,5,12,5]
];
const pickAt=(x,y,z)=>({x:x*inch,y:y*inch,z:z*inch});
const pickPads=[],pickGoals=[{...pickAt(0,32.9,8.5),kind:"zone",label:"Drop zone",color:"white",r:.356,d:.191}];
const pickRings=[-17.7,-5.7,5.7,17.7].map(x=>pickAt(x,140.45,7.1));
for(const sign of [-1,1]){
 const color=sign<0?"red":"blue",name=sign<0?"Red ":"Blue ";
 pickPads.push({...pickAt(sign*71.66,12.34,31.59),color,label:name+"launch",r:10.1*inch});
 for(const [kind,y,z,r] of [["pole",36.91,21.07,.42],["platform",83.88,11.07,5.3],["tower",131.09,16.94,5.3]])
   pickGoals.push({...pickAt(sign*47.09,y,z),kind,label:name+kind,color,r:r*inch})
}
const pickInside=(p,g,t=0)=>Math.abs(p.x-g.x)+Math.abs(p.y-g.y)<=g.r+t;
function pickPieces(){
 const out=[];
 function add(x,y,h,color,ball=false){
   const r=(ball?2:1.1)*inch;
   const pos=pickAt(x,y,h);
   out.push({...pos,z:pos.z+r,i:out.length,ox:pos.x,oy:pos.y,base:pos.z,r,ball,color,state:"waiting",goal:-1,vx:0,vy:0,vz:0})
 }
 for(const sign of [-1,1]){
   const side=sign<0?"red":"blue";
   for(const y of [57.95,78.49,89.51,110.05])add(sign*65.13,y,0,side);
   add(sign*26.05,18.87,0,"white");
   [33.03,30.5,28.08,25.55,23.13,20.6].forEach((u,j)=>add(sign*u,84-sign*u,2,j<4?side:sign>0?"red":"blue",true))
 }
 const centers=[18.07,15.77,13.47,11.18,8.88,6.58,4.28,1.98,-1.99,-4.29,-6.59,-8.89,-11.19,-13.48,-15.78,-18.08];
 "BbWrWbRw wBrWbWrR".replace(" ","").split("").forEach((k,j)=>{
   const x=centers[j];add(x,84+x,4,({b:"blue",r:"red",w:"white"})[k.toLowerCase()],k===k.toLowerCase())
 });
 return out
}
function pickFits(o,g){
 if(o.ball){
   if(g.kind==="pole")return distance(o,g)<=.046;
   if(g.kind==="tower")return distance(o,g)<=g.r-.024;
   return g.kind==="zone"&&Math.abs(o.x-g.x)<g.r-.025&&Math.abs(o.y-g.y)<g.d-.025
 }
 return g.kind==="platform"&&pickInside(o,g,-o.r*1.44)
}
function pickLanded(d,other){
 if(!d?.landed||d.load||d.active)return false;
 const p=d.p;
 return pickPads.some(g=>{
   if(Math.abs(p.z-g.z-airSize.feet)>.005)return false;
   if(other&&Math.abs(other.p.z-p.z)<.08&&pickInside(other.p,g,.11))return false;
   for(let x of [-.059,.059])for(let y of [-.046,.046]){
     if(!pickInside({x:p.x+x*cos(p.yaw)+y*sin(p.yaw),y:p.y+y*cos(p.yaw)-x*sin(p.yaw)},g))return false
   }
   return true
 })
}
function pickTally(s){
 const n=Array(11).fill(0),goals=new Set();
 for(const c of s.cargo){
   if(c.state!=="scored"||c.goal<0)continue;
   const g=pickGoals[c.goal],miss=c.color!=="white"&&c.color!==g.color;
   n[g.kind==="zone"?0:({tower:1,pole:3,platform:5})[g.kind]+Number(miss)]++;
   goals.add(c.goal)
 }
 n[7]=goals.size;n[8]=Math.min(2,s.passes);
 n[9]=Number(pickLanded(s,s.buddy))+Number(pickLanded(s.buddy,s));
 n[10]=Math.min(n[8],n[9]);
 const rate=pickSystems.indexOf(s.system)+1;
 const pts=n.map((k,i)=>k*pickPoints[i][rate]);
 return {n,pts,total:pts.reduce((a,b)=>a+b,0)}
}
function pickPose(pad){
 return {x:pad.x,y:pad.y,z:pad.z+airSize.feet,vx:0,vy:0,vz:0,yaw:0,turn:0,roll:0,pitch:0}
}
function pickTarget(d,c){return c.z+c.r+(d.module?.164:.065)}
function pickSurface(p,margin=0){
 let h=0;
 for(const g of pickPads)if(pickInside(p,g,margin))h=g.z;
 for(const g of pickGoals){
   if(g.kind==="zone"?Math.abs(p.x-g.x)<g.r+margin&&Math.abs(p.y-g.y)<g.d+margin:
     g.kind==="platform"?pickInside(p,g,margin):distance(g,p)<g.r+margin)h=g.z
 }
 if(Math.abs(p.x)<.5+margin&&Math.abs(p.y-p.x-84*inch)<.08+margin)h=Math.max(h,4*inch);
 if(Math.abs(p.x)>.47-margin&&Math.abs(p.x)<.91+margin&&Math.abs(p.y+p.x-84*inch)<.09+margin)h=Math.max(h,2*inch);
 return h
}
function pickBeam(x,y,z){
 if(Math.abs(x)>84*inch||y<0||y>168*inch||z<=pickSurface({x,y}))return true;
 return pickRings.some(r=>Math.abs(x-r.x)<.012&&Math.abs(hypot((y-r.y)*.88,z-r.z)-.163)<.014)
}
class PickFlight extends Flight{
 constructor(mode="pickSkills",mod=0,options={}){
   super(3,mode,-1,mod);
   this.index=6;this.pick=true;this.pickTeam=mode==="pickTeam";
   this.field={name:"Pick & Drop",type:"pick",w:84*inch,d:168*inch,h:2.5,gates:[],blocks:[],pads:pickPads,indoor:true};
   this.side=Number(!!options.side);this.home=pickPads[this.side];this.p=pickPose(this.home);
   this.restHeight=airSize.feet;this.wallRadius=airSize.w/2;
   this.limit=this.pickTeam?180:90;this.magnetOn=false;
   this.shuffle=this.pickTeam&&!/^[A-F]$/.test(options.system||"");
   this.system=this.pickTeam?(this.shuffle?pickSystems[Math.floor(Math.random()*6)]:options.system):"A";
   this.stage="locked";this.landed=false;this.passes=0;this.chain=0;this.stopTime=0;
   this.cargo=pickPieces();this.recoveries=0;this.timeout=0;this.usedTimeout=false;
   this.buddy=this.pickTeam?this.newBuddy():null;
 }
 newBuddy(){
   const home=pickPads[1-this.side];
   return {p:pickPose(home),pick:true,home,module:1-this.module,active:false,stage:"locked",landed:false,load:null,hook:false,clock:0,engine:0,blades:0,job:"lift",deliveries:0}
 }
 get total(){return 7}
 get score(){return pickTally(this).total}
 get engaged(){return this.module?this.hook:this.magnetOn}
 get target(){
   if(this.done||this.stage==="landing"||this.limit-this.time<9&&!this.load)return this.home;
   const p=this.p;
   if(this.load){
     const allowed=pickGoals.filter(g=>this.load.ball?g.kind!=="platform":g.kind==="platform");
     const cost=g=>distance(p,g)+((g.color===this.load.color||this.load.color==="white")?0:.46);
     return allowed.sort((a,b)=>cost(a)-cost(b))[0]
   }
   return this.nearest(this)||this.home
 }
 nearest(d){
   let found=null,best=Infinity;
   for(const o of this.cargo)if(o.state==="waiting"&&o.ball===!!d.module){
     const a=distance(d.p,o);
     if(a<best){found=o;best=a}
   }
   return found
 }
 get hint(){
   if(this.done)return ["Match complete",this.score+" points · "+this.count+" of 7 goals"];
   if(this.timeout)return ["Team timeout · "+Math.ceil(this.timeout)+" s","Choose your module, then power on to resume."];
   if(this.stage==="locked")return ["Propellers locked",this.started?"Power on, recover on a platform or finish.":"Power on to begin. Use the mission panel for match setup."];
   if(!this.active)return [this.landed?"Landed":"Ready for launch",this.landed?"Lock to finish or lift again.":"Lift from "+this.home.label+". Try Down view for pickup."];
   if(this.stage==="landing")return ["Landing","All four feet must rest on a launch platform."];
   const t=this.target;
   if(t===this.home)return ["Return to launch","Land on a clear launch platform with no load."];
   if(this.load){
     const g=pickGoals.find(o=>pickFits(this.load,o));
     return [this.load.color+" "+(this.load.ball?"ball":"cargo"),g?"Over "+g.label+". Brake and release.":"Aim for "+t.label+". Use Down view to center."]
   }
   const dz=this.p.z-pickTarget(this,t),r=distance(t,this.p);
   return [(this.module?"Hook":"Magnet")+(this.engaged?" on":" off"),!this.engaged?(this.module?"Lower the hook over an orbit ball.":"Turn the magnet on above a cargo plate."):r>.085?"Center over the "+t.color+(t.ball?" ball":" plate")+" · "+Math.round(r*100)+" cm":dz>.062?"Lower "+Math.ceil(dz*100)+" cm to collect.":"Hold steady over the load."]
 }
 start(){
   if(this.started)return;
   
   this.started=true;this.stage="ready";
   if(this.buddy){this.buddy.active=true;this.buddy.stage="flying"}
   this.say("System "+this.system+" · "+this.limit+" seconds",1.4)
 }
 selectModule(n){
   if(this.started&&(this.stage!=="locked"||this.buddy?.active)||this.load)return this.say("Lock and recover before fitting a module.");
   this.module=n;this.hook=this.magnetOn=false;
   if(this.buddy&&!this.started)this.buddy.module=1-n;
   this.say(n?"Hook fitted":"Magnet fitted")
 }
 action(a){
   if(this.done)return;
   if(a==="hook"&&this.stage==="locked")return;
   if(a==="hook")return this.payload(!this.engaged);
   if(a==="drop"){
     this.hook=this.magnetOn=false;
     if(this.load)this.release(this);
     return
   }
   if(a==="lock"&&this.active)return this.say("Land before locking.");
   if((a==="lock"&&this.stage==="locked")||a==="power"){
     if(this.stage==="locked"&&this.started){
       if(!pickPads.some(g=>pickInside(this.p,g)&&Math.abs(this.p.z-g.z-this.restHeight)<.01))return this.say("Select Score & reset to recover on a platform.");
       this.resume()
     }
     return super.action("power")
   }
   if(this.timeout&&a!=="lock"&&a!=="speed")return;
   if(a==="take"||a==="quickLift"){
     if(this.stage==="locked"&&(!this.programMode||this.started))return this.say("Power on before takeoff.");
     if(this.stage==="locked")this.stage="ready";
     if(this.stage!=="ready")return;
     this.start();this.hoverZ=Math.min(this.p.z+.8,2.35);this.landed=false
   }
   super.action(a);
   if(this.started&&this.stage==="locked"&&this.buddy?.active&&this.buddy.job!=="land")this.buddy.job="return"
 }
 resume(){
   this.timeout=0;
   if(this.buddy&&!this.buddy.active&&this.limit-this.time>12){
     const b=this.buddy;b.active=true;b.landed=false;b.stage="flying";b.job="lift";b.goal=null;b.item=null
   }
 }
 recover(side=this.side,mod=this.module){
   if(!this.started||this.done||this.stage!=="locked"||this.buddy?.active||this.buddy&&side!==this.side)return false;
   if(this.load){this.load.state="removed";this.load=null}
   this.side=side;this.home=pickPads[side];this.p=pickPose(this.home);this.landed=false;
   this.origin={...this.p};this.launchHeading=0;
   this.hook=this.magnetOn=this.armed=false;this.chain=0;this.module=mod;this.recoveries++;
   this.say("Recovered · Power on");return true
 }
 attach(d,c){
   d.load=c;c.state="held";c.goal=-1;
   if(d===this)this.say("Secured · "+c.color+" "+(c.ball?"ball":"cargo"),1)
 }
 release(d){
   const o=d.load;if(!o)return;
   o.state="falling";o.vz=0;o.vx=d.p.vx;o.vy=d.p.vy;d.load=null;
   d.hook=d.magnetOn=false;
   if(d===this)this.say("Released",.5)
 }
 carry(d){
   if(!d.load)return;
   const o=d.load;
   o.x=d.p.x;o.y=d.p.y;o.z=Math.max(o.r,d.p.z-(o.ball?.164:.065)-o.r);
 }
 settle(o,dt){
   o.vz-=9.81*dt;o.z+=o.vz*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;
   if(Math.abs(o.x)>this.field.w||o.y<0||o.y>this.field.d){o.state="removed";return}
   const id=pickGoals.findIndex(g=>pickFits(o,g)),g=pickGoals[id];
   const r=o.r,base=o.z-r;
   if(g){
     const stack=this.cargo.filter(c=>c.state==="scored"&&c.goal===id);
     let level;
     if(g.kind==="platform"){
       level=g.z;
       for(const c of stack)if(distance(c,o)<2*r)level=Math.max(level,c.z+c.r)
     }else if(g.kind==="pole")level=.074+stack.length*.079;
     else{
       // Settle from the bottom up. A ball wholly above a full funnel earns nothing.
       const slots=g.kind==="zone"?15:2;
       level=.025+Math.floor(stack.length/slots)*2*r
     }
     if(base>level)return;
     if(level<g.z||g.kind==="platform"){
       if(g.kind==="zone"){o.x=g.x+(stack.length%5-2)*.112;o.y=g.y+(Math.floor(stack.length/5)%3-1)*.103}
       else if(g.kind==="pole"){o.x=g.x;o.y=g.y}
       else if(g.kind==="tower"){o.x=g.x+(stack.length%2?1:-1)*.051;o.y=g.y}
       o.z=level+r;o.state="scored";o.goal=id;
       this.count=pickTally(this).n[7];this.say(g.label+" · "+this.score+" pts",1.1);return
     }
     o.x=g.x+g.r+.12
   }
   if(base<=0){o.z=r;o.base=0;o.state="waiting";o.vx=o.vy=o.vz=0}
 }
 tunnel(old,p){
   if(this.passes>=2)return;
   if(p.z<=this.restHeight+.001||Math.abs(p.y-pickRings[0].y)>.16||p.z>.33){this.chain=0;return}
   const step=Math.sign(p.x-old.x);if(!step)return;
   for(let j=0;j<4;j++){
     const r=pickRings[j];
     if(!(step*(old.x-r.x)<0&&step*(p.x-r.x)>=0))continue;
     const first=step>0?0:3;
     if(j===first)this.chain=step;
     else if(Math.sign(this.chain)===step&&j===first+this.chain)this.chain+=step;
     else this.chain=0;
     if(Math.abs(this.chain)===4){this.passes++;this.chain=0;this.say("Tunnel pass "+this.passes+" / 2")}
   }
 }
 // The second pilot travels to real pieces. Nothing is awarded until a drop settles.
 partner(dt){
   const d=this.buddy;if(!d?.active)return;
   d.clock+=dt;d.engine=1;d.blades+=dt*66;
   const p=d.p,m=d.module,home=d.home;
   if(d.job!=="land"&&(this.limit-this.time<12||this.stage==="locked"))d.job="return";
   let x=p.x,y=p.y,z=1.15,next=d.job;
   const seek=(v,h,to)=>{x=v.x;y=v.y;z=h;next=to};
   if(d.job==="lift"){
     const available=this.cargo.filter(o=>o.state==="waiting"&&o.ball===!!m&&o.x*home.x>0);
     d.item=available.sort((a,b)=>distance(p,a)-distance(p,b))[0];
     if(!d.item)d.job="return";else if(p.z>1.08)d.job="out"
   }
   if(d.job==="out"||d.job==="collect"){
     if(d.item.state!=="waiting"){d.job="lift";return}
     if(d.job==="out")seek(d.item,1.15,"collect");
     else{
       d.hook=!!m;d.magnetOn=!m;
       seek(d.item,pickTarget(d,d.item),"ascend");
       if(distance(p,d.item)<.025&&Math.abs(z-p.z)<.028){
         this.attach(d,d.item);
         const kind=m?(d.deliveries%3===0?"pole":d.deliveries%3===1?"tower":"zone"):"platform";
         d.goal=pickGoals.find(g=>g.kind===kind&&(g.color===home.color||kind==="zone"));
         d.job="ascend";next="ascend"
       }
     }
   }else if(d.job==="ascend")seek(d.item,1.18,"haul");
   else if(d.job==="haul")seek(d.goal,1.18,"aim");
   else if(d.job==="aim")seek(d.goal,d.goal.z+(m?.40:.27),"drop");
   else if(d.job==="drop"){
     this.release(d);d.deliveries++;d.job="lift";return
   }else if(d.job==="return"){
     if(d.load)this.release(d);
     if(p.z<1.06&&distance(p,home)>.035)seek(p,1.18,"return");
     else seek(home,1.18,"land")
   }else if(d.job==="land")seek(home,home.z+this.restHeight,"locked");
   const h=hypot(x-p.x,y-p.y,z-p.z),rate=Math.min(2.4,.65/Math.max(.001,h));
   p.vx=(x-p.x)*rate;p.vy=(y-p.y)*rate;p.vz=(z-p.z)*rate;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;this.carry(d);
   if(h<.019){
     d.job=next;
     if(next==="locked"){d.p=pickPose(home);d.stage="locked";d.active=false;d.engine=0;d.landed=true}
   }
 }
 end(signal=false){
   if(this.done)return;
   if(this.stage==="landing")this.touchdown(pickSurface(this.p));
   if(this.buddy?.job==="land"){const d=this.buddy;d.p=pickPose(d.home);d.active=false;d.stage="locked";d.landed=true}
   for(let i=0;i<120;i++)for(const o of this.cargo)if(o.state==="falling")this.settle(o,.01);
   if(signal&&!this.pickTeam&&this.stage==="locked"&&pickLanded(this))this.stopTime=Math.floor(this.limit-this.time);
   this.finish(true)
 }
 touchdown(h){
   const p=this.p;this.stage="ready";p.z=h+this.restHeight;
   p.vx=p.vy=p.vz=p.pitch=p.roll=p.turn=0;this.landed=true;this.chain=0;
   this.say(pickLanded(this,this.buddy)?"All four feet on the launch pad":"Grounded · no platform points")
 }
 bump(){if(this.cool<=0){this.hits++;this.cool=.38;this.impact=.18;this.say("Contact",.45)}}
 tick(dt,axes=zeroAxes){
   if(this.done)return;
   this.clock+=dt;this.cool-=dt;this.impact=Math.max(0,this.impact-dt);
   if(this.timeout>0){this.timeout=Math.max(0,this.timeout-dt);return}
   if(!this.programMode)axes=this.manualStart(dt,axes);
   if(this.started){
     this.time=Math.min(this.limit,this.time+dt);
     if(this.time>=this.limit-1e-8){this.time=this.limit;this.end();return}
     this.partner(dt);
     if(this.buddy&&!this.buddy.active&&this.stage==="locked"&&!this.usedTimeout){this.timeout=60;this.usedTimeout=true}
   }
   const p=this.p,prog=this.programMode;
   this.engine=lerp(this.engine,this.armed?.38:+this.active,dt*7);this.blades+=dt*this.engine*68;
   if(this.active){
     const old={...p},[yaw,lift,roll,pitch]=this.stage==="flying"?axes:zeroAxes;
     const rate=this.percent/70,sp=(prog?2:1.17*rate)/Math.max(1,hypot(roll,pitch));
     p.turn=lerp(p.turn,yaw*(prog?PI:1.9*rate),dt*10);p.yaw=normalize(p.yaw+p.turn*dt);
     const a=this.steeringHeading;
     p.vx=lerp(p.vx,sp*(pitch*sin(a)+roll*cos(a)),dt*9);
     p.vy=lerp(p.vy,sp*(pitch*cos(a)-roll*sin(a)),dt*9);
     const vz=this.stage==="lifting"?clamp((this.hoverZ-p.z)*3,.08,.84):this.stage==="landing"?-clamp((p.z-.04)*2,.19,.81):lift*(prog?1:.85*rate);
     p.vz=lerp(p.vz,vz,dt*9);
     p.roll=lerp(p.roll,roll*.2,dt*7);p.pitch=lerp(p.pitch,-pitch*.2,dt*7);
     p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
     if(this.stage==="lifting"&&p.z>=this.hoverZ-.012){p.vz=0;this.stage="flying"}
     for(const [k,low,high] of [["x",-this.field.w+.11,this.field.w-.11],["y",.095,this.field.d-.095],["z",0,2.5]]){
       if(p[k]<low||p[k]>high){p[k]=clamp(p[k],low,high);p["v"+k]*=-.22;this.bump()}
     }
     const oldFloor=pickSurface(old,.065),newFloor=pickSurface(p,.065);
     if(p.z<newFloor+.039&&oldFloor<newFloor&&old.z<newFloor+.038){
       p.x=old.x;p.y=old.y;p.vx*=-.28;p.vy*=-.28;this.bump()
     }
     for(const r of pickRings){
       if(Math.abs(p.x-r.x)>.115)continue;
       const q=hypot((p.y-r.y)*.88,p.z-r.z);
       if(q<.242&&q>.088){
         p.x=old.x;p.y=old.y;p.z=old.z;p.vx*=-.3;p.vy*=-.3;p.vz*=-.3;this.bump();break
       }
     }
     const h=pickSurface(p,.065);
     if(p.z<=h+.04){
       if(this.stage==="landing")this.touchdown(h);
       else{p.z=h+.04;p.vz=0}
     }
     this.tunnel(old,p);
     if(this.load&&this.stage==="flying"){
       const minZ=h+2*this.load.r+(this.module?.164:.065);
       if(p.z<minZ){p.z=minZ;p.vz=Math.max(0,p.vz)}
     }
     if(this.engaged&&!this.load&&this.stage==="flying"){
       const o=this.nearest(this);
       if(o&&distance(o,p)<(o.ball?.071:.078)&&p.z<=pickTarget(this,o)+.063&&hypot(p.vx,p.vy)<.48)this.attach(this,o)
     }
     this.carry(this)
   }
   for(const c of this.cargo)if(c.state==="falling")this.settle(c,dt)
 }
}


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

// A parallel block gives each radio the same start tick. Buffer its independent
// 10 ms physics, then merge snapshots by tick. Waiting members hold position.
// No USB, timers or native threads. Only the shared clock is visible to playback.
class SwarmRadio{
 constructor(config,emit){
   const error=swarmProblem(config.pads);if(error)throw Error(error);
   this.pads=config.pads.map(p=>[...p]);
   this.emit=emit;this.step=0;this.events=new Map();this.inGroup=false;
   this.members=this.pads.map((pad,i)=>{
     const r=new VirtualRadio({...config,field:0,mode:"free",lesson:-1},()=>this.snapshot(i));
     r.s=prepEducation(swarmMember(pad,i),config);
     r.log=value=>this.log?.("Drone "+i+" · "+value);
     return r
   });
   this.s=this.members[0].s;
   this.states=this.members.map(r=>this.state(r));this.contacts=new Set();
 }
 now(){return this.step/100}
 get active(){return this.members.some(r=>r.s.active)}
 input(buttons,sticks){for(const r of this.members){r.s.buttons=buttons;r.s.sticks=sticks}}
 state(r){
   const s=r.s;
   return {p:{...s.p},stage:s.stage,clock:s.clock,light:s.light,ctrlLight:s.ctrlLight,engine:s.engine,blades:s.blades,
     origin:s.origin,startPad:s.startPad,home:s.home,zeroYaw:s.zeroYaw,launches:s.launches,landings:s.landings,
     airtime:s.airtime,trim:s.trim,slow:s.slow,fast:s.fast,headless:s.headless,hits:s.hits,
     rollRate:s.rollRate,pitchRate:s.pitchRate,ax:s.ax,ay:s.ay,az:s.az,flipRoll:s.flipRoll,flipPitch:s.flipPitch,
     tones:[...r.tones]};
 }
 snapshot(i){
   const r=this.members[i];
   let changes=this.events.get(r.step);
   if(!changes)this.events.set(r.step,changes=[]);
   changes[i]=this.state(r);
 }
 frame(){return {t:this.now(),fleet:this.states,near:this.near||[],tones:this.states.flatMap(s=>s.tones)}}
 commit(){
   const end=Math.max(...this.members.map(r=>r.step));
   for(const [i,r] of this.members.entries()){
     while(r.step<end)r.tick();
     this.snapshot(i)
   }
   const ticks=Array.from(this.events.keys()).sort((a,b)=>a-b);
   for(const k of ticks){
     this.step=k;const changed=this.events.get(k);this.events.delete(k);
     changed.forEach((v,i)=>this.states[i]=v);
     // Warn on intersecting propeller envelopes without changing a student's choreography.
     const near=new Set(),touching=new Set();
     for(let i=0;i<this.states.length;i++)for(let j=0;j<i;j++){
       const a=this.states[i].p,b=this.states[j].p;
       if(Math.abs(a.z-b.z)>.095||distance(a,b)>.235)continue;
       near.add(i);near.add(j);const pair=j+" and "+i;touching.add(pair);
       if(!this.contacts.has(pair))this.log?.("Spacing · drones "+pair+" overlap at "+this.now().toFixed(2)+" s.");
     }
     this.contacts=touching;this.near=Array.from(near);this.emit();
   }
 }
 runGroup(fn){
   if(this.inGroup)return fn();
   this.inGroup=true;
   try{return fn()}finally{this.inGroup=false;this.commit()}
 }
 place(pads){
   if(this.members.some(r=>r.s.launches))throw Error("Place the drones before the first takeoff.");
   const error=swarmProblem(pads);if(error)throw Error(error);
   if(pads.length!==this.members.length)throw Error("Supply one [X, Y] pad for each drone.");
   this.pads=pads;
   this.runGroup(()=>this.members.forEach((r,i)=>setSwarmPad(r.s,pads[i])));
 }
 call(op,a){
   switch(op){
     case "fleetSize":return this.members.length;
     case "placeFleet":this.place(a[0]);return null;
     case "fleetPosition":return this.members.map(({s})=>[(s.p.y-4)*100,-s.p.x*100,(s.p.z-s.restHeight)*100].map(x=>+x.toFixed(1)));
     case "beginFleet":this.inGroup=true;return null;
     case "endFleet":this.inGroup=false;this.commit();return null;
     case "member":{
       const [i,cmd,args]=a,r=this.members[i];if(!r)throw Error("Unknown drone "+i);
       return this.runGroup(()=>r.call(cmd,args))
     }
     case "clock":
       if(this.lastClock===this.step)this.runGroup(()=>this.members[0].tick());
       this.lastClock=this.step;return this.now();
     default:return this.runGroup(()=>this.members[0].call(op,a));
   }
 }
 finish(){
   if(this.active&&this.step<29980){
     this.log("Simulator landing. Add swarm.land() before disconnecting.");
     this.runGroup(()=>{for(const r of this.members)r.land()})
   }
   this.runGroup(()=>{for(const r of this.members)r.tones=[0,0]});
 }
}

const API_SOURCE="\"\"\"Educational virtual CoDrone EDU interface for Owl Flight Lab.\nStudents' own source runs in a fresh browser worker. No hardware is opened.\n\"\"\"\nimport sys, json, types, math, colorsys, random, builtins, traceback, enum\nimport time as _hosttime\nimport js\nfrom pyodide.ffi import can_run_sync, run_sync\n\ndef _finite(v):\n    v = float(v)\n    if not math.isfinite(v):\n        raise ValueError(\"Use a finite number.\")\n    return v\n\ndef _clip(v, low, high):\n    return max(low, min(high, int(_finite(v))))\n\ndef _duration(v):\n    if _finite(v) < 0:\n        raise ValueError(\"Duration must be zero or greater.\")\n    return float(v)\n\n_lane = None\ndef _send(op, *args):\n    if _lane is not None:\n        op, args = \"member\", (_lane, op, args)\n    result = js.eduCommand(op, json.dumps(args, allow_nan=False))\n    if js.eduPauseNeeded() and can_run_sync():\n        run_sync(js.eduPause())\n    if result.startswith(\"!\"):\n        raise RuntimeError(result[1:])\n    return json.loads(result)\n\ndef _read(delay=.01):\n    return _send(\"read\", _duration(delay))\n\ndef _sleep(seconds):\n    _send(\"wait\", _duration(seconds))\n\n# The virtual clock pauses in menus and is independent of graphics frame rate.\n# Calls to time() alone must still progress in a busy-wait loop.\ndef _monotonic():\n    return _send(\"clock\")\n\ntime = types.ModuleType(\"time\")\ntime.__dict__.update(vars(_hosttime))\n_epoch = _hosttime.time()\ntime.sleep = sleep = _sleep\ntime.perf_counter = time.monotonic = _monotonic\ntime.perf_counter_ns = time.monotonic_ns = lambda: round(_monotonic()*1e9)\ntime.time = lambda: _epoch + _monotonic()\ntime.time_ns = lambda: round(time.time()*1e9)\n\nclass ModeFlight(enum.Enum):\n    Ready=16\n    Start=17\n    TakeOff=18\n    Flight=19\n    Landing=20\n    Flip=21\n    Stop=32\n    Accident=48\n    Error=49\nclass ModeSystem(enum.Enum):\n    Running=18\n    Error=160\nclass ModeMovement(enum.Enum):\n    Ready=1\n    Hovering=2\n    Moving=3\n    ReturnHome=4\nclass ModeControlFlight(enum.Enum):\n    Attitude=16\n    Position=17\n    Manual=18\n    Rate=19\nclass Headless(enum.Enum):\n    Headless=1\n    Normal=2\nclass SensorOrientation(enum.Enum):\n    Normal=1\n    Reverse=2\nclass ColorCard(str, enum.Enum):\n    Unknown=\"Unknown\"\n    White=\"white\"\n    Red=\"red\"\n    Yellow=\"yellow\"\n    Green=\"green\"\n    LightBlue=\"light blue\"\n    Blue=\"blue\"\n    Purple=\"purple\"\n    Black=\"black\"\nCard=enum.Enum(\"Card\",{\"None_\":0,**{f.name+b.name:16*i+j for i,f in enumerate(ColorCard) for j,b in enumerate(ColorCard) if i*j}})\nNote=enum.Enum(\"Note\",{**{name+str(o):(o-1)*12+i for o in range(1,9)\n    for i,name in enumerate(\"C CS D DS E F FS G GS A AS B\".split())},\"Mute\":238,\"Fin\":255})\nBuzzerScale=Note\nDroneLEDMode=enum.Enum(\"DroneLEDMode\",{v.title():v for v in (\"blink\",\"double_blink\",\"dimming\",\"fade_in\",\"fade_out\",\"rainbow\")})\nControllerLEDMode=DroneLEDMode\n\ndef _value(v):\n    return v.value if isinstance(v,enum.Enum) else v\n\ndef _length(n,unit):\n    return round(n * {\"mm\":1000,\"cm\":100,\"m\":1,\"ft\":1/.3048,\"in\":1/.0254,\"km\":.001,\"mi\":1/1609.344}.get(str(unit).lower(),100),3)\n\ndef _meters(n,unit):\n    if unit not in (\"cm\",\"m\",\"ft\",\"in\",\"mm\"):\n        raise ValueError(\"Use cm, m, ft, in or mm for distance.\")\n    return _finite(n)/{\"cm\":100,\"m\":1,\"ft\":1/.3048,\"in\":1/.0254,\"mm\":1000}[unit]\n\ndef _tone(note):\n    if isinstance(note, Note):\n        return 0 if note.value>=96 else 440 * 2**((note.value-45)/12)\n    return _clip(note,0,20000)\n\ndef _hsvl(rgb):\n    r,g,b=[i/255 for i in rgb]\n    h,s,v=colorsys.rgb_to_hsv(r,g,b)\n    return [int(h*360),round(100*s),round(100*v),round(100*(max(r,g,b)+min(r,g,b))/2)]\n\n# Flight Lab payload controls for the installed virtual module.\nboost = BOOST = \"boost\"\noff = OFF = \"off\"\nhold = HOLD = \"hold\"\ndrop = DROP = \"drop\"\n\nclass DroneModuleType(enum.Enum):\n    MAGNET = 0\n    HOOK = 1\n\nclass _Module:\n    def __init__(self, drone): self._drone = drone\n    def hold_payload(self): self._drone._command(\"payload\", True, -1)\n    def drop_payload(self): self._drone._command(\"payload\", False, -1)\n    def is_holding(self): return self._drone._command(\"moduleState\")[1]\n    def get_type(self): return DroneModuleType(self._drone._command(\"moduleState\")[0])\n    type = get_type\n\nclass Drone:\n    def __init__(self, *args, **kwargs):\n        self.connected=False\n        self.module = _Module(self)\n        self.waypoint_data=[]\n        self.init_press=101325\n        self._palette_loaded=False\n        self._mode=ModeControlFlight.Position\n        self.reset_move()\n    def open(self, portName=None):\n        self.connected=True\n        return True\n    def pair(self, portname=None):\n        return self.open(portname)\n    connect=pair\n    def close(self):\n        self.connected=False\n    disconnect=close\n    def isOpen(self):\n        return self.connected\n    isConnected=isOpen\n    def _command(self,cmd,*args):\n        if not self.connected:\n            raise RuntimeError(\"Call drone.pair() or drone.open() first.\")\n        return _send(cmd,*args)\n    def takeoff(self):\n        self._command(\"take\")\n    def land(self):\n        self._command(\"land\")\n    def emergency_stop(self):\n        self._command(\"stop\")\n    stop_motors=emergency_stop\n    def hover(self,duration=.01):\n        self._command(\"hover\",_duration(duration))\n    def reset_move(self,attempts=3):\n        self._sticks=[0,0,0,0]\n        if self.connected:\n            self.hover(.01)\n    reset_move_values=reset_move\n    def set_roll(self,power): self._sticks[0]=_clip(power,-100,100)\n    def set_pitch(self,power): self._sticks[1]=_clip(power,-100,100)\n    def set_yaw(self,power): self._sticks[2]=_clip(power,-100,100)\n    def set_throttle(self,power): self._sticks[3]=_clip(power,-100,100)\n    def get_move_values(self): return self._sticks.copy()\n    def print_move_values(self): print(\"Roll, pitch, yaw, throttle\",*self._sticks)\n    def move(self,duration=None):\n        self._command(\"move\",*self._sticks,.01 if duration is None else _duration(duration),duration is None)\n    def sendControl(self,roll,pitch,yaw,throttle):\n        self._command(\"move\",*[_clip(v,-100,100) for v in (roll,pitch,yaw,throttle)],.01,True)\n    def sendControlWhile(self,roll,pitch,yaw,throttle,timeMs):\n        self._command(\"move\",*[_clip(v,-100,100) for v in (roll,pitch,yaw,throttle)],_duration(timeMs)/1000,False)\n    def go(self,direction,power=50,duration=1):\n        d=direction.lower()\n        axis,sign={\"forward\":(1,1),\"backward\":(1,-1),\"left\":(0,-1),\"right\":(0,1),\"up\":(3,1),\"down\":(3,-1)}[d]\n        self._sticks=[0]*4\n        self._sticks[axis]=sign*_clip(power,0,100)\n        self.move(duration)\n        self.hover(.8)\n    def turn(self,power=50,seconds=None):\n        self._command(\"move\",0,0,_clip(power,-100,100),0,.01 if seconds is None else _duration(seconds),seconds is None)\n        if seconds is not None: self.hover(.5)\n    def turn_degree(self,degree=90,timeout=3,p_value=10):\n        self._command(\"angle\",_finite(degree),False,_duration(timeout),_finite(p_value))\n    def turn_direction(self,degree=90,timeout=3,p_value=10):\n        self._command(\"angle\",_finite(degree),True,_duration(timeout),_finite(p_value))\n    def turn_left(self,degree=90): self.turn_direction(min(abs(degree),360),4)\n    def turn_right(self,degree=90): self.turn_direction(-min(abs(degree),360),4)\n    def _distance(self,x,y,z,v,absolute=False):\n        if _finite(v)<=0: raise ValueError(\"Speed must be positive in meters per second.\")\n        self._command(\"distance\",_finite(x),_finite(y),_finite(z),min(2,v),absolute)\n    def move_distance(self,positionX,positionY,positionZ,velocity):\n        self._distance(positionX,positionY,positionZ,velocity)\n    def move_forward(self,distance,units=\"cm\",speed=.5): self._distance(_meters(distance,units),0,0,speed)\n    def move_backward(self,distance,units=\"cm\",speed=.5): self._distance(-_meters(distance,units),0,0,speed)\n    def move_left(self,distance,units=\"cm\",speed=.5): self._distance(0,_meters(distance,units),0,speed)\n    def move_right(self,distance,units=\"cm\",speed=.5): self._distance(0,-_meters(distance,units),0,speed)\n    def move_upward(self,distance,units=\"cm\",speed=.5): self._distance(0,0,_meters(distance,units),speed)\n    def move_downward(self,distance,units=\"cm\",speed=.5): self._distance(0,0,-_meters(distance,units),speed)\n    def send_absolute_position(self,positionX,positionY,positionZ,velocity,heading,rotationalVelocity):\n        self._distance(positionX,positionY,positionZ,velocity,True)\n        if rotationalVelocity: self.turn_degree(heading)\n    def sendControlPosition(self,positionX,positionY,positionZ,velocity,heading,rotationalVelocity):\n        self.move_distance(positionX,positionY,positionZ,velocity)\n        if rotationalVelocity: self.turn_direction(heading)\n    def set_waypoint(self):\n        self.waypoint_data.append(self.get_position_data()[1:])\n    def goto_waypoint(self,waypoint,velocity):\n        self._distance(*(self.waypoint_data[waypoint] if isinstance(waypoint,int) else waypoint),velocity,True)\n    def reset_previous_land(self): self.previous_land=[0,0,0]\n    def speed_change(self,speed_level=1): self._command(\"speed\",_clip(speed_level,1,3))\n    def headless_change(self,mode=Headless.Normal): self._command(\"headless\",mode==Headless.Headless or mode is True)\n    def control_change(self,mode=ModeControlFlight.Position):\n        if mode!=ModeControlFlight.Position:\n            raise NotImplementedError(\"Only position-stabilized flight is modeled.\")\n    def set_trim(self,roll,pitch): self._command(\"trim\",_clip(roll,-100,100),_clip(pitch,-100,100))\n    def reset_trim(self): self.set_trim(0,0)\n    def get_trim(self): return self.get_trim_data()[1:3]\n    def get_trim_data(self,delay=.08):\n        d=_read(delay)\n        return [d[\"t\"],*d[\"trim\"],0,0]\n    def reset_sensor(self): self._command(\"zero\")\n    def reset_gyro(self): self._command(\"gyro\")\n    def detect_wall(self,distance=50): return self.get_front_range()<=distance\n    def _wall(self,timeout,distance,avoid):\n        end=time.monotonic()+timeout\n        while time.monotonic()<end:\n            front=self.get_front_range()\n            if front>200 or (avoid and front>=distance): self.hover(.05)\n            else:\n                self.set_pitch(_clip((front-distance)*.9,-35,35))\n                self.move(.06)\n        self.hover(.2)\n    def avoid_wall(self,timeout=2,distance=70): self._wall(timeout,distance,True)\n    def keep_distance(self,timeout=2,distance=50): self._wall(timeout,distance,False)\n    def percent_error(self, desired, current):\n        return max(-100,min(100,current-desired))\n    def flip(self,direction=\"back\"):\n        if direction not in (\"front\",\"back\",\"left\",\"right\"):\n            raise ValueError(\"Choose front, back, left or right.\")\n        if self.get_battery()<50:\n            print(\"Flip unavailable below 50% battery.\")\n            self.controller_buzzer_sequence(\"warning\")\n            return\n        self._command(\"flip\",direction)\n    def triangle(self,speed=60,seconds=1,direction=1):\n        for lateral,forward in ((.5,.866),(.5,-.866),(-1,0)):\n            self._command(\"move\",lateral*direction*speed,forward*speed,0,0,_duration(seconds),False)\n        self.hover(.2)\n    def spiral(self,speed=50,seconds=5,direction=1):\n        self._command(\"move\",0,speed,-100*direction,-speed,_duration(seconds),False)\n    def circle(self,speed=75,direction=1):\n        self._command(\"move\",0,speed,-speed*direction,0,5,False)\n    def circle_turn(self,speed=30,seconds=1,direction=1):\n        for k in range(20):\n            a=math.tau*k/20\n            self._command(\"move\",direction*speed*math.sin(a),speed*math.cos(a),0,0,.2*_duration(seconds),False)\n        self.hover(.2)\n    def square(self,speed=60,seconds=1,direction=1):\n        for d in (\"forward\",\"right\" if direction==1 else \"left\",\"backward\",\"left\" if direction==1 else \"right\"):\n            self.go(d,speed,seconds)\n    def triangle_turn(self,speed=60,seconds=2,direction=1):\n        for _ in range(3):\n            self.go(\"forward\",speed,seconds)\n            self.turn_direction(-120*direction)\n    def sway(self,speed=30,seconds=2,direction=1):\n        for side in (1,-1,1): self.go(\"right\" if direction*side>0 else \"left\",speed,seconds/2 if side==1 else seconds)\n\n    def get_range_data(self,delay=.01):\n        d=_read(delay)\n        return [d[\"t\"],round(10*d[\"front\"],1),round(10*d[\"height\"],1)]\n    def get_front_range(self,unit=\"cm\"):\n        v=_read()[\"front\"]\n        return v if v==999 else _length(v/100,unit)\n    def get_bottom_range(self,unit=\"cm\"):\n        v=_read()[\"height\"]\n        return v if v==999.99 else _length(v/100,unit)\n    get_height=get_bottom_range\n    def convert_meter(self,meter,conversion=\"cm\"): return _length(meter,conversion)\n    def convert_millimeter(self,millimeter,conversion=\"cm\"): return _length(millimeter/1000,conversion)\n    def get_position_data(self,delay=.01):\n        d=_read(delay)\n        return [d[\"t\"],d[\"x\"],d[\"y\"],d[\"z\"]]\n    def get_pos_x(self,unit=\"cm\"): return _length(_read()[\"x\"],unit)\n    def get_pos_y(self,unit=\"cm\"): return _length(_read()[\"y\"],unit)\n    def get_pos_z(self,unit=\"cm\"): return _length(_read()[\"z\"],unit)\n    def get_flow_data(self,delay=.01):\n        d=_read(delay)\n        return [d[\"t\"],*d[\"flow\"]]\n    def get_flow_velocity_x(self,unit=\"cm\"): return _length(_read()[\"flow\"][0],unit)\n    def get_flow_velocity_y(self,unit=\"cm\"): return _length(_read()[\"flow\"][1],unit)\n    get_flow_x=get_flow_velocity_x\n    get_flow_y=get_flow_velocity_y\n    def get_altitude_data(self,delay=.01):\n        d=_read(delay)\n        return [d[\"t\"],d[\"temp\"],d[\"pressure\"],d[\"elevation\"],d[\"height\"]/100]\n    def get_pressure(self,unit=\"Pa\"):\n        return round(_read()[\"pressure\"]/{\"pa\":1,\"kpa\":1000,\"mb\":100,\"inhg\":3386.39,\"torr\":133.322,\"atm\":101325}.get(unit.lower(),1),2)\n    def get_elevation(self,unit=\"m\"): return _length(_read()[\"elevation\"],unit)\n    def get_drone_temperature(self,unit=\"C\"):\n        c=_read()[\"temp\"]\n        return round(c*1.8+32 if unit.lower().startswith(\"f\") else c+273.15 if unit.lower().startswith(\"k\") else c,2)\n    get_temperature=get_drone_temperature\n    def set_initial_pressure(self): self.init_press=self.get_pressure()\n    def height_from_pressure(self,b=0,m=9.34): return round((self.init_press-self.get_pressure()+b)*m,2)\n    def get_motion_data(self,delay=.01):\n        d=_read(delay)\n        return [d[\"t\"],*d[\"accel\"],*d[\"gyro\"],*d[\"angles\"]]\n    def get_raw_motion_data(self,delay=.01):\n        d=_read(delay)\n        return [d[\"t\"],*[round(v*2048/98.1) for v in d[\"accel\"]],*[round(v*16.4) for v in d[\"gyro\"]]]\n    def get_accel_x(self): return _read()[\"accel\"][0]\n    def get_accel_y(self): return _read()[\"accel\"][1]\n    def get_accel_z(self): return _read()[\"accel\"][2]\n    get_x_accel=get_accel_x\n    get_y_accel=get_accel_y\n    get_z_accel=get_accel_z\n    def get_angular_speed_x(self): return _read()[\"gyro\"][0]\n    def get_angular_speed_y(self): return _read()[\"gyro\"][1]\n    def get_angular_speed_z(self): return _read()[\"gyro\"][2]\n    get_x_gyro=get_angular_speed_x\n    get_y_gyro=get_angular_speed_y\n    get_z_gyro=get_angular_speed_z\n    def get_angle_x(self): return _read()[\"angles\"][0]\n    def get_angle_y(self): return _read()[\"angles\"][1]\n    def get_angle_z(self): return _read()[\"angles\"][2]\n    get_x_angle=get_angle_x\n    get_y_angle=get_angle_y\n    get_z_angle=get_angle_z\n    def get_state_data(self,delay=.01):\n        d=_read(delay)\n        f={\"ready\":ModeFlight.Ready,\"locked\":ModeFlight.Stop,\"lifting\":ModeFlight.TakeOff,\"flying\":ModeFlight.Flight,\"landing\":ModeFlight.Landing}[d[\"stage\"]]\n        moving=math.hypot(*d[\"flow\"],d[\"vz\"])>.04 or abs(d[\"gyro\"][2])>2\n        m=ModeMovement.Ready if d[\"stage\"] in (\"ready\",\"locked\") else ModeMovement.Moving if moving else ModeMovement.Hovering\n        return [d[\"t\"],ModeSystem.Running,f,self._mode,Headless.Headless if d[\"headless\"] else Headless.Normal,SensorOrientation.Normal,d[\"battery\"],m,d[\"speed\"]]\n    def get_system_state(self): return self.get_state_data()[1]\n    def get_flight_state(self): return self.get_state_data()[2]\n    def get_movement_state(self): return self.get_state_data()[7]\n    def get_control_speed(self): return self.get_state_data()[8]\n    def get_battery(self): return _read()[\"battery\"]\n    def get_count_data(self,delay=.05):\n        d=_read(delay)\n        return [d[\"t\"],d[\"time\"],d[\"launches\"],d[\"landings\"],d[\"hits\"]]\n    def get_flight_time(self): return self.get_count_data()[1]\n    def get_takeoff_count(self): return self.get_count_data()[2]\n    def get_landing_count(self): return self.get_count_data()[3]\n    def get_accident_count(self): return self.get_count_data()[4]\n    def get_error_data(self,delay=.2,print_error=True): return [_read(delay)[\"t\"],0,0]\n    def get_sensor_data(self,delay=.01):\n        return self.get_altitude_data(delay)+self.get_motion_data(delay)+self.get_position_data(delay)+self.get_range_data(delay)+self.get_state_data(delay)\n    def get_color_data(self,delay=.01):\n        return self._color_data(delay,3)\n    def _color_data(self,delay,mask):\n        d=_send(\"read\",_duration(delay),mask)\n        a,b=[ColorCard(n) for n in d[\"colors\"]]\n        return [d[\"t\"],*_hsvl(d[\"rgb\"][0]),*_hsvl(d[\"rgb\"][1]),a,b,\n            Card.__members__.get(a.name+b.name,Card.None_),*d[\"rgb\"][0],*d[\"rgb\"][1]]\n    def get_colors(self,kind=\"name\"):\n        return self._colors(kind,3)\n    def _colors(self,kind,mask):\n        raw=self._color_data(.01,mask)\n        kind=kind.lower()\n        if kind==\"name\": return [raw[9].value,raw[10].value]\n        if kind==\"rgb\": return [raw[12:15],raw[15:18]]\n        if kind==\"hsv\": return [raw[1:4],raw[5:8]]\n        if kind==\"hsl\": return [raw[1:3]+[raw[4]],raw[5:7]+[raw[8]]]\n        raise ValueError(\"Use name, rgb, hsv or hsl.\")\n    def load_color_data(self,dataset=None,show_graph=False):\n        if dataset is not None or show_graph:\n            raise NotImplementedError(\"This simulator uses the built-in launch tiles only.\")\n        self._palette_loaded=True\n    load_color_data_without_print=load_color_data\n    load_classifier=load_color_data\n    def detect_colors(self,color_data):\n        if not self._palette_loaded:\n            raise RuntimeError(\"Call drone.load_color_data() before detecting colors.\")\n        return [_value(color_data[i]) for i in (9,10)]\n    predict_colors=detect_colors\n    def reset_classifier(self): self._palette_loaded=False\n    def get_front_color(self,kind=\"name\"): return self._colors(kind,1)[0]\n    def get_back_color(self,kind=\"name\"): return self._colors(kind,2)[1]\n    def get_joystick_data(self,delay=.01):\n        d=_read(delay)\n        a,b,c,e=[round(v*100) for v in d[\"sticks\"]]\n        def stick(x,y):\n            direction=(\"Up\" if y>0 else \"Down\") if abs(y)>abs(x) else (\"Right\" if x>0 else \"Left\") if x else \"Center\"\n            return [x,y,direction,\"In\" if x or y else \"Stay\"]\n        return [d[\"t\"],*stick(a,b),*stick(c,e)]\n    def get_left_joystick_x(self): return self.get_joystick_data()[1]\n    def get_left_joystick_y(self): return self.get_joystick_data()[2]\n    def get_right_joystick_x(self): return self.get_joystick_data()[5]\n    def get_right_joystick_y(self): return self.get_joystick_data()[6]\n    def get_button_data(self):\n        d=_read()\n        return [d[\"t\"],d[\"buttons\"],\"Down\" if d[\"buttons\"] else \"None_\"]\n    def _light(self,idx,r,g,b,level=100,mode=\"solid\",speed=5):\n        self._command(\"led\",idx,*[_clip(v,0,255) for v in (r,g,b)],_clip(level,0,100),str(_value(mode)).lower(),_clip(speed,1,10))\n    def set_drone_LED(self,r,g,b,brightness): self._light(0,r,g,b,brightness)\n    def set_controller_LED(self,r,g,b,brightness): self._light(1,r,g,b,brightness)\n    def set_drone_LED_mode(self,r,g,b,mode,speed): self._light(0,r,g,b,100,mode,speed)\n    def set_controller_LED_mode(self,r,g,b,mode,speed): self._light(1,r,g,b,100,mode,speed)\n    def drone_LED_off(self): self._light(0,0,0,0,0)\n    def controller_LED_off(self): self._light(1,0,0,0,0)\n    def start_drone_buzzer(self,note): self._command(\"tone\",0,_tone(note))\n    def start_controller_buzzer(self,note): self._command(\"tone\",1,_tone(note))\n    def stop_drone_buzzer(self): self._command(\"tone\",0,0)\n    def stop_controller_buzzer(self): self._command(\"tone\",1,0)\n    def _buzz(self,idx,note,duration):\n        self._command(\"tone\",idx,_tone(note))\n        _sleep(_duration(duration)/1000)\n        self._command(\"tone\",idx,0)\n    def drone_buzzer(self,note,duration): self._buzz(0,note,duration)\n    def controller_buzzer(self,note,duration): self._buzz(1,note,duration)\n    def _sequence(self,idx,kind):\n        tones={\"success\":[(1600,120),(2200,120)],\"warning\":[(800,120),(800,120),(800,220)],\"error\":[(150,180)]*3}\n        for hz,ms in tones[kind]:\n            self._buzz(idx,hz,ms)\n            _sleep(.055)\n    def drone_buzzer_sequence(self,kind): self._sequence(0,kind)\n    def controller_buzzer_sequence(self,kind): self._sequence(1,kind)\n    def ping(self,r=None,g=None,b=None):\n        self.set_drone_LED(255 if r is None else r,255 if g is None else g,255 if b is None else b,100)\n        self.drone_buzzer(880,120)\n    # Owl-only helpers for the classroom's payload, camera and preflight lessons.\n    def sim_camera(self,name): self._command(\"camera\",[\"chase\",\"front\",\"down\",\"wide\",\"pilot\"].index(name.lower()))\n    def sim_check_map(self): self._command(\"map\")\n    def sim_lock(self): self._command(\"action\",\"lock\")\n    def sim_power(self): self._command(\"action\",\"power\")\n    def sim_module(self,name): self._command(\"action\",{\"magnet\":\"magnet\",\"hook\":\"motor\"}[name])\n    def _set_payload(self, value, module):\n        key = str(_value(value)).strip().lower()\n        if key in (\"on\", \"boost\", \"hold\", \"down\", \"lower\", \"true\", \"1\"):\n            return self._command(\"payload\", True, module)\n        if key in (\"off\", \"drop\", \"up\", \"raise\", \"release\", \"false\", \"0\"):\n            return self._command(\"payload\", False, module)\n        raise ValueError(\"Use boost or off for the magnet, hold or drop for the hook.\")\n    def set_magnet(self, state): self._set_payload(state, 0)\n    def set_hook(self, state): self._set_payload(state, 1)\n    def sim_hook(self): self._command(\"action\",\"hook\")\n    def sim_drop(self): self._command(\"action\",\"drop\")\n    def sim_loaded(self): return _read()[\"load\"]\n    def sim_finish(self): self._command(\"finish\")\n\nfor i,name in enumerate(\"l1 l2 r1 r2 h power up_arrow left_arrow right_arrow down_arrow s p\".split()):\n    setattr(Drone,name+\"_pressed\",lambda self,bit=1<<i: bool(self.get_button_data()[1]&bit))\n_api=types.ModuleType(\"codrone_edu.drone\")\n_api.__dict__.update({k:globals()[k] for k in \"Drone Note BuzzerScale ColorCard Card DroneLEDMode ControllerLEDMode ModeFlight ModeSystem ModeMovement ModeControlFlight Headless SensorOrientation sleep time random DroneModuleType boost off hold drop BOOST OFF HOLD DROP\".split()})\n_edu=types.ModuleType(\"codrone_edu\")\n_edu.__path__=[]\n_edu.drone=_edu.protocol=_edu.system=_api\n_edu.Drone=Drone\nsys.modules[\"codrone_edu\"]=_edu\nfor name in (\"drone\",\"protocol\",\"system\"):\n    sys.modules[\"codrone_edu.\"+name]=_api\n\ndef _flight_import(name,*args,**kwargs):\n    if name==\"time\": return time\n    return builtins.__import__(name,*args,**kwargs)\n\n# Isolate the simulator clock from CPython and the worker's own event loop.\n_student_builtins={**vars(builtins),\"__import__\":_flight_import}\n_pid=types.ModuleType(\"simple_pid\")\n_pid.__dict__[\"__builtins__\"]=_student_builtins\nexec(compile(str(js.eduPID),\"simple_pid/pid.py\",\"exec\"),_pid.__dict__)\nsys.modules[\"simple_pid\"]=sys.modules[\"simple_pid.pid\"]=_pid\n_pid.pid=_pid\ndef _run_flight(source):\n    scope={\"__builtins__\":_student_builtins,\"__name__\":\"__main__\",\"__file__\":\"main.py\"}\n    try:\n        exec(compile(source,\"main.py\",\"exec\"),scope)\n    except BaseException as exc:\n        tb=traceback.extract_tb(exc.__traceback__)\n        where=next((e.lineno for e in reversed(tb) if e.filename==\"main.py\"),getattr(exc,\"lineno\",None))\n        msg=type(exc).__name__+\" \"+str(exc)\n        if isinstance(exc,AttributeError) and \"Drone\" in str(exc):\n            msg+=\". Check the spelling or open the command guide for supported methods.\"\n        return json.dumps({\"error\":msg[:800],\"line\":where})\n    return \"{}\"\n\n\"\"\"Virtual classroom swarm for Owl Flight Lab. Uses the existing Drone implementation.\"\"\"\n\nclass Sequence:\n    def __init__(self, index):\n        self.index = index\n        self._commands = []\n    def add(self, method_name, *args, **kwargs):\n        self._commands.append([method_name, args, kwargs])\n    def get_sequence(self):\n        return {self.index: self._commands}\n    def print(self, format=\"raw\"):\n        _print_flight_plan(self.get_sequence(), format)\n\ndef _print_flight_plan(plan, format):\n    if format == \"raw\":\n        print(plan)\n    else:\n        for i, steps in plan.items():\n            print(f\"Drone {i}\", *[name + str(a) + (str(k) if k else \"\") for name,a,k in steps])\n\nclass Sync:\n    def __init__(self, *sequences):\n        self._plan = {}\n        for item in sequences:\n            self.add(item)\n    def add(self, sequence_obj):\n        if not isinstance(sequence_obj, Sequence):\n            raise TypeError(\"Pass a Sequence to Sync.add().\")\n        for i, commands in sequence_obj.get_sequence().items():\n            self._plan.setdefault(i, []).extend(commands)\n    def get_sync(self):\n        return self._plan\n    def get_size(self):\n        return len(self._plan)\n    def get_max_num_steps(self):\n        return max(map(len, self._plan.values()), default=0)\n    def print(self, format=\"raw\"):\n        _print_flight_plan(self._plan, format)\n\nclass _Member:\n    def __init__(self, index):\n        self.index = index\n        self._drone = Drone()\n        self._drone.pair()\n    def __getattr__(self, name):\n        if name.startswith(\"_\") or not callable(getattr(Drone, name, None)):\n            raise AttributeError(f\"Unknown Drone function {name!r}. Check the Guide.\")\n        def invoke(*args, **kwargs):\n            global _lane\n            before, _lane = _lane, self.index\n            try:\n                return getattr(self._drone, name)(*args, **kwargs)\n            finally:\n                _lane = before\n        return invoke\n\ndef _together(members, action):\n    _send(\"beginFleet\")\n    try:\n        return [action(member) for member in members]\n    finally:\n        _send(\"endFleet\")\n\nclass SwarmFragment:\n    def __init__(self, members):\n        self._members = members\n    def _check(self):\n        if not self._members:\n            raise RuntimeError(\"Call swarm.connect() first or check your drone selection.\")\n    def __len__(self):\n        return len(self._members)\n    def _member(self, index):\n        self._check()\n        if not isinstance(index, int) or not 0 <= index < len(self):\n            raise IndexError(f\"Drone {index} is outside the selected group. Use 0 to {len(self)-1}.\")\n        return self._members[index]\n    def __getitem__(self, key):\n        group = self._members[key] if isinstance(key, slice) else [self._member(key)]\n        return SwarmFragment(group)\n    def __getattr__(self, name):\n        if name.startswith(\"_\") or not callable(getattr(Drone, name, None)):\n            raise AttributeError(f\"Unknown Swarm function {name!r}. Check the Guide.\")\n        return lambda *a, **kw: self.all_drones(name, *a, **kw)\n    def get_drones(self):\n        return self._members.copy()\n    def all_drones(self, method_name, *args, **kwargs):\n        self._check()\n        return _together(self._members, lambda d: getattr(d, method_name)(*args, **kwargs))\n    def run_drone(self, index, method_name, *args, **kwargs):\n        return getattr(self._member(index), method_name)(*args, **kwargs)\n    one_drone = run_drone\n\nclass Swarm(SwarmFragment):\n    # A classroom Run starts immediately, with white LEDs unless explicitly requested.\n    def __init__(self, enable_color=False, enable_print=True, enable_pause=False):\n        super().__init__([])\n        self._color, self._print, self._pause = enable_color, enable_print, enable_pause\n    def connect(self):\n        if not js.swarmMode:\n            raise RuntimeError(\"Open Swarm Lab and choose 2 to 10 drones before connecting.\")\n        self._members = [_Member(i) for i in range(_send(\"fleetSize\"))]\n        if self._color:\n            colors = [(255,46,46),(40,120,255),(255,140,0),(255,240,0),(0,255,90),\n                      (50,226,255),(171,70,255),(255,75,171),(255,255,255),(50,255,189)]\n            def assign(d):\n                d.set_drone_LED(*colors[d.index], 100)\n                d.set_controller_LED(*colors[d.index], 100)\n            _together(self._members, assign)\n        if self._print:\n            self.print()\n        if self._pause:\n            _send(\"fleetPause\")\n    def print(self, format=\"raw\"):\n        print(f\"{len(self)} drones\", [d.index for d in self._members])\n    def disconnect(self):\n        for d in self._members:\n            d.close()\n        self._members = []\n    close = disconnect\n    def run(self, sync_obj, type=\"parallel\", delay=None, order=None):\n        self._check()\n        if not isinstance(sync_obj, Sync):\n            raise TypeError(\"swarm.run() needs a Sync object.\")\n        plan = sync_obj.get_sync()\n        count = sync_obj.get_max_num_steps()\n        members = [self._member(i) for i in sorted(plan)]\n        if type == \"parallel\":\n            def fly(d):\n                results = []\n                for name, args, kw in plan[d.index]:\n                    results.append(getattr(d, name)(*args, **kw))\n                d.reset_move_values()\n                return results + [None] * (count-len(results))\n            columns = _together(members, fly)\n            return [list(row) for row in zip(*columns)]\n        if type != \"sequential\":\n            raise ValueError('Choose type=\"parallel\" or type=\"sequential\".')\n        wait = 0 if delay is None else _duration(delay)\n        rows = []\n        if order is not None and len(order) > count:\n            raise ValueError(\"Use one order list per step.\")\n        for step in range(count):\n            indices = sorted(plan) if order is None or step >= len(order) else order[step]\n            if sorted(indices) != sorted(plan):\n                raise ValueError(\"Include every scheduled drone once in each order list.\")\n            row = []\n            for i in indices:\n                if step < len(plan[i]):\n                    name, args, kw = plan[i][step]\n                    row.append(self.run_drone(i, name, *args, **kw))\n                else:\n                    self.run_drone(i, \"reset_move_values\")\n                    row.append(None)\n                if wait:\n                    sleep(wait)\n            rows.append(row)\n        return rows\n    # Simulator-only launch placement and stage coordinates, in centimeters.\n    def sim_positions(self):\n        self._check()\n        return _send(\"fleetPosition\")\n    def sim_formation(self, pads):\n        self._check()\n        _send(\"placeFleet\", list(pads))\n    def sim_place(self, index, x, y):\n        self._member(index)\n        pads = [p[:2] for p in self.sim_positions()]\n        pads[index] = [_finite(x), _finite(y)]\n        self.sim_formation(pads)\n\n_swarm = types.ModuleType(\"codrone_edu.swarm\")\n_swarm.__dict__.update({k:v for k,v in vars(_api).items() if not k.startswith(\"_\")})\n_swarm.Swarm, _swarm.Sequence, _swarm.Sync, _swarm.SwarmFragment = Swarm, Sequence, Sync, SwarmFragment\nsys.modules[\"codrone_edu.swarm\"] = _edu.swarm = _swarm\n";
const PID_SOURCE="def _clamp(value, limits):\n    lower, upper = limits\n    if value is None:\n        return None\n    elif (upper is not None) and (value > upper):\n        return upper\n    elif (lower is not None) and (value < lower):\n        return lower\n    return value\n\n\nclass PID(object):\n    \"\"\"A simple PID controller.\"\"\"\n\n    def __init__(\n        self,\n        Kp=1.0,\n        Ki=0.0,\n        Kd=0.0,\n        setpoint=0,\n        sample_time=0.01,\n        output_limits=(None, None),\n        auto_mode=True,\n        proportional_on_measurement=False,\n        differential_on_measurement=True,\n        error_map=None,\n        time_fn=None,\n        starting_output=0.0,\n    ):\n        \"\"\"\n        Initialize a new PID controller.\n\n        :param Kp: The value for the proportional gain Kp\n        :param Ki: The value for the integral gain Ki\n        :param Kd: The value for the derivative gain Kd\n        :param setpoint: The initial setpoint that the PID will try to achieve\n        :param sample_time: The time in seconds which the controller should wait before generating\n            a new output value. The PID works best when it is constantly called (eg. during a\n            loop), but with a sample time set so that the time difference between each update is\n            (close to) constant. If set to None, the PID will compute a new output value every time\n            it is called.\n        :param output_limits: The initial output limits to use, given as an iterable with 2\n            elements, for example: (lower, upper). The output will never go below the lower limit\n            or above the upper limit. Either of the limits can also be set to None to have no limit\n            in that direction. Setting output limits also avoids integral windup, since the\n            integral term will never be allowed to grow outside of the limits.\n        :param auto_mode: Whether the controller should be enabled (auto mode) or not (manual mode)\n        :param proportional_on_measurement: Whether the proportional term should be calculated on\n            the input directly rather than on the error (which is the traditional way). Using\n            proportional-on-measurement avoids overshoot for some types of systems.\n        :param differential_on_measurement: Whether the differential term should be calculated on\n            the input directly rather than on the error (which is the traditional way).\n        :param error_map: Function to transform the error value in another constrained value.\n        :param time_fn: The function to use for getting the current time, or None to use the\n            default. This should be a function taking no arguments and returning a number\n            representing the current time. The default is to use time.monotonic() if available,\n            otherwise time.time().\n        :param starting_output: The starting point for the PID's output. If you start controlling\n            a system that is already at the setpoint, you can set this to your best guess at what\n            output the PID should give when first calling it to avoid the PID outputting zero and\n            moving the system away from the setpoint.\n        \"\"\"\n        self.Kp, self.Ki, self.Kd = Kp, Ki, Kd\n        self.setpoint = setpoint\n        self.sample_time = sample_time\n\n        self._min_output, self._max_output = None, None\n        self._auto_mode = auto_mode\n        self.proportional_on_measurement = proportional_on_measurement\n        self.differential_on_measurement = differential_on_measurement\n        self.error_map = error_map\n\n        self._proportional = 0\n        self._integral = 0\n        self._derivative = 0\n\n        self._last_time = None\n        self._last_output = None\n        self._last_error = None\n        self._last_input = None\n\n        if time_fn is not None:\n            # Use the user supplied time function\n            self.time_fn = time_fn\n        else:\n            import time\n\n            try:\n                # Get monotonic time to ensure that time deltas are always positive\n                self.time_fn = time.monotonic\n            except AttributeError:\n                # time.monotonic() not available (using python < 3.3), fallback to time.time()\n                self.time_fn = time.time\n\n        self.output_limits = output_limits\n        self.reset()\n\n        # Set initial state of the controller\n        self._integral = _clamp(starting_output, output_limits)\n\n    def __call__(self, input_, dt=None):\n        \"\"\"\n        Update the PID controller.\n\n        Call the PID controller with *input_* and calculate and return a control output if\n        sample_time seconds has passed since the last update. If no new output is calculated,\n        return the previous output instead (or None if no value has been calculated yet).\n\n        :param dt: If set, uses this value for timestep instead of real time. This can be used in\n            simulations when simulation time is different from real time.\n        \"\"\"\n        if not self.auto_mode:\n            return self._last_output\n\n        now = self.time_fn()\n        if dt is None:\n            dt = now - self._last_time if (now - self._last_time) else 1e-16\n        elif dt <= 0:\n            raise ValueError('dt has negative value {}, must be positive'.format(dt))\n\n        if self.sample_time is not None and dt < self.sample_time and self._last_output is not None:\n            # Only update every sample_time seconds\n            return self._last_output\n\n        # Compute error terms\n        error = self.setpoint - input_\n        d_input = input_ - (self._last_input if (self._last_input is not None) else input_)\n        d_error = error - (self._last_error if (self._last_error is not None) else error)\n\n        # Check if must map the error\n        if self.error_map is not None:\n            error = self.error_map(error)\n\n        # Compute the proportional term\n        if not self.proportional_on_measurement:\n            # Regular proportional-on-error, simply set the proportional term\n            self._proportional = self.Kp * error\n        else:\n            # Add the proportional error on measurement to error_sum\n            self._proportional -= self.Kp * d_input\n\n        # Compute integral and derivative terms\n        self._integral += self.Ki * error * dt\n        self._integral = _clamp(self._integral, self.output_limits)  # Avoid integral windup\n\n        if self.differential_on_measurement:\n            self._derivative = -self.Kd * d_input / dt\n        else:\n            self._derivative = self.Kd * d_error / dt\n\n        # Compute final output\n        output = self._proportional + self._integral + self._derivative\n        output = _clamp(output, self.output_limits)\n\n        # Keep track of state\n        self._last_output = output\n        self._last_input = input_\n        self._last_error = error\n        self._last_time = now\n\n        return output\n\n    def __repr__(self):\n        return (\n            '{self.__class__.__name__}('\n            'Kp={self.Kp!r}, Ki={self.Ki!r}, Kd={self.Kd!r}, '\n            'setpoint={self.setpoint!r}, sample_time={self.sample_time!r}, '\n            'output_limits={self.output_limits!r}, auto_mode={self.auto_mode!r}, '\n            'proportional_on_measurement={self.proportional_on_measurement!r}, '\n            'differential_on_measurement={self.differential_on_measurement!r}, '\n            'error_map={self.error_map!r}'\n            ')'\n        ).format(self=self)\n\n    @property\n    def components(self):\n        \"\"\"\n        The P-, I- and D-terms from the last computation as separate components as a tuple. Useful\n        for visualizing what the controller is doing or when tuning hard-to-tune systems.\n        \"\"\"\n        return self._proportional, self._integral, self._derivative\n\n    @property\n    def tunings(self):\n        \"\"\"The tunings used by the controller as a tuple: (Kp, Ki, Kd).\"\"\"\n        return self.Kp, self.Ki, self.Kd\n\n    @tunings.setter\n    def tunings(self, tunings):\n        \"\"\"Set the PID tunings.\"\"\"\n        self.Kp, self.Ki, self.Kd = tunings\n\n    @property\n    def auto_mode(self):\n        \"\"\"Whether the controller is currently enabled (in auto mode) or not.\"\"\"\n        return self._auto_mode\n\n    @auto_mode.setter\n    def auto_mode(self, enabled):\n        \"\"\"Enable or disable the PID controller.\"\"\"\n        self.set_auto_mode(enabled)\n\n    def set_auto_mode(self, enabled, last_output=None):\n        \"\"\"\n        Enable or disable the PID controller, optionally setting the last output value.\n\n        This is useful if some system has been manually controlled and if the PID should take over.\n        In that case, disable the PID by setting auto mode to False and later when the PID should\n        be turned back on, pass the last output variable (the control variable) and it will be set\n        as the starting I-term when the PID is set to auto mode.\n\n        :param enabled: Whether auto mode should be enabled, True or False\n        :param last_output: The last output, or the control variable, that the PID should start\n            from when going from manual mode to auto mode. Has no effect if the PID is already in\n            auto mode.\n        \"\"\"\n        if enabled and not self._auto_mode:\n            # Switching from manual mode to auto, reset\n            self.reset()\n\n            self._integral = last_output if (last_output is not None) else 0\n            self._integral = _clamp(self._integral, self.output_limits)\n\n        self._auto_mode = enabled\n\n    @property\n    def output_limits(self):\n        \"\"\"\n        The current output limits as a 2-tuple: (lower, upper).\n\n        See also the *output_limits* parameter in :meth:`PID.__init__`.\n        \"\"\"\n        return self._min_output, self._max_output\n\n    @output_limits.setter\n    def output_limits(self, limits):\n        \"\"\"Set the output limits.\"\"\"\n        if limits is None:\n            self._min_output, self._max_output = None, None\n            return\n\n        min_output, max_output = limits\n\n        if (None not in limits) and (max_output < min_output):\n            raise ValueError('lower limit must be less than upper limit')\n\n        self._min_output = min_output\n        self._max_output = max_output\n\n        self._integral = _clamp(self._integral, self.output_limits)\n        self._last_output = _clamp(self._last_output, self.output_limits)\n\n    def reset(self):\n        \"\"\"\n        Reset the PID controller internals.\n\n        This sets each term to 0 as well as clearing the integral, the last output and the last\n        input (derivative calculation).\n        \"\"\"\n        self._proportional = 0\n        self._integral = 0\n        self._derivative = 0\n\n        self._integral = _clamp(self._integral, self.output_limits)\n\n        self._last_time = self.time_fn()\n        self._last_output = None\n        self._last_input = None\n        self._last_error = None\n";
// This worker belongs to one run. It has no connection to the USB transport.
// CPython calls the virtual radio synchronously. Chrome can yield for live input.
// On engines without JSPI the same bounded timeline plays from buffered frames.
let radio,played=0,wake,lines=0,lastLog=0,pending=[],lastBatch=0;
const flush=()=>{
 if(!pending.length)return;
 postMessage({kind:"batch",frames:pending});
 lastBatch=radio.now();pending=[];
};
function capture(){
 const f=radio.frame();
 // Snapshot mutable state now, before the next control step modifies it.
 pending.push(structuredClone(f));
 if(radio.now()-lastBatch>=.059||pending.length>=7)flush()
}
function output(value){
 if(!radio||lines>900)return;
 if(++lines===901)value="Console capped at 900 lines. Reduce printing inside loops.";
 pending.push({t:radio.now(),text:String(value).slice(0,1024)});
 if(pending.length>=8)flush()
}
self.eduCommand=(op,args)=>{
 if(op==="fleetPause"&&self.swarmMode){
   pending.push({t:radio.now(),confirm:true});flush();return "null"
 }
 try{return JSON.stringify(radio.call(op,JSON.parse(args)))}
 catch(e){return "!"+e.message}
};
self.eduPauseNeeded=()=>radio.now()-played>.13;
self.eduPause=()=>{flush();return new Promise(resolve=>{wake=resolve})};
const baseURL=new URL("python/",self.location.href).href;
async function runtime(){
 importScripts(baseURL+"pyodide.js");
 const py=await loadPyodide({indexURL:baseURL,stdout:output,stderr:output,fullStdLib:false});
 self.eduPID=PID_SOURCE;
 await py.runPythonAsync(API_SOURCE);
 return py;
}
function setInput(data){
 if(self.swarmMode)radio.input(data.buttons,data.sticks);
 else{radio.s.buttons=data.buttons;radio.s.sticks=data.sticks}
}
let ready;
async function run(opts){
 const py=await ready;
 self.swarmMode=opts.field===SWARM_FIELD;
 radio=self.swarmMode?new SwarmRadio(opts,capture):new VirtualRadio(opts,capture);
 radio.log=output;setInput(opts);
 capture();flush();
 py.globals.set("_student_code",opts.code);
 const result=JSON.parse(await py.runPythonAsync("_run_flight(_student_code)"));
 if(radio.s?.pick&&radio.s.done){result.error=null;output("Time up. Scoring the field at 90 seconds.")}
 if(!result.error&&radio.s?.objective==="stay")radio.s.stayPut();
 if(!self.swarmMode&&radio.s.autonomous){
   // Keep rendering a hard landing if the student's last command struck a gate.
   while(radio.s.stage==="falling"&&!radio.s.done&&radio.step<radio.max)radio.tick();
   if(radio.s.stage==="flipped")output("Flipped after impact. Use Reset drone to continue.");
 }
 if(self.swarmMode){
   try{radio.finish()}catch(e){if(!result.error)result.error=e.message}
 }else if(radio.s.active&&!radio.s.done&&radio.step<29980){
   output("Simulator landing. Add drone.land() before closing.");
   try{radio.land()}catch(e){if(!result.error)result.error=e.message}
 }
 if(radio.s?.pick&&!radio.s.done&&!result.error){
   // Program completion serves as the declared stop signal after a valid landing.
   if(!radio.s.active)radio.s.action("lock");
   radio.s.end(true);
 }
 // Ending one Python file leaves the skills match open for further resets.
 radio.tones=[0,0];capture();flush();
 postMessage({kind:"end",t:radio.now(),...result})
}
const failure=e=>postMessage({kind:"failed",message:String(e.message||e).slice(-630)});
self.onmessage=({data})=>{
 if(data.kind==="load"&&!ready){
   ready=runtime();ready.then(()=>postMessage({kind:"ready"}),failure);
 }else if(data.kind==="run")run(data).catch(failure);
 else if(data.kind==="progress"&&radio){
   played=data.t;setInput(data);
   if(wake&&radio.now()-played<.095){const accept=wake;wake=null;accept()}
 }
}
