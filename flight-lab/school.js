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
