// The editor starts connected. Examples are short, optional tasks.
const pyStart=`from codrone_edu.drone import *
import time
import random

drone = Drone()
drone.pair()
`;

// Insert at top level. A ground reading belongs before lift. Flight tasks share
// one takeoff and go before landing. Preserve the student's original lines.
function addTask(source,task){
 const clean=!source.trim()||source.trim()===pyStart.trim();
 const lines=clean?pyStart.trimEnd().split("\n"):source.split("\n");
 const atEnd=()=>lines.findLastIndex(x=>x.trim()!=="")+1;
 const close=lines.findLastIndex(x=>/^drone\.close\(\)\s*(#.*)?$/.test(x));
 const end=close<0?atEnd():close;
 const take=lines.findIndex(x=>/^drone\.takeoff\(\)\s*(#.*)?$/.test(x));
 const land=lines.findLastIndex(x=>/^drone\.land\(\)\s*(#.*)?$/.test(x));
 const air=task.air;
 const at=air&&land>=0?land:!air&&take>=0?take:end;
 const block=[];
 if(clean)block.push("");
 if(air&&take<0)block.push("drone.takeoff()");
 block.push(...task.code.split("\n"));
 if(air&&land<0)block.push("drone.land()");
 if(clean)block.push("drone.close()","");
 lines.splice(at,0,...block);
 return lines.join("\n")
}

// Express each practice waypoint in the student's launch frame.
function skillsExamples(s,add){
 const o=s.home,yaw=s.startDegrees*PI/180;
 if(s.from!==1||o.y>SY+1.01||o.y<SY||o.x<SX||o.x>SX+3.5)return;
 const waypoint=(x,y,z)=>{
   const [f,l]=frameAxes((x-o.x)*.3048,(y-o.y)*.3048,yaw);
   return 'drone.goto_waypoint(['+[f,l,(z-s.restHeight)*.3048].map(n=>+n.toFixed(3)).join(", ")+"], 0.5)"
 };
 const g=course.green;
 add("Green keyhole",waypoint(g.x,g.y-1.55,g.z)+"\n"+waypoint(g.x,g.y+.92,g.z),
   "Line up at ring height, then fly through. Both points use meters from your launch spot. Stop before the cube.");
 add("Under the red arch",waypoint(o.x,course.red.y+.82,2.7),
   "Pass under the arch. Change the final number to adjust speed in m/s.")
}
function pickupExample(s,add){
 const hook=!!s.module,cmd=hook?"drone.set_hook(hold)":"drone.set_magnet(boost)";
 const name=hook?"Hook pickup":"Magnet pickup";
 if(s.pick){
   const h=s.home;
   const item=pickPieces().find(c=>c.color===h.color&&c.ball===hook&&c.x*h.x>0);
   const xy=[item.y-h.y,h.x-item.x].map(v=>+v.toFixed(3)).join(", ");
   const z=+(pickTarget(s,item)+.012-h.z-airSize.feet).toFixed(3);
   add(name,`drone.goto_waypoint([${xy}, 0.3], 0.7)
${cmd}
drone.goto_waypoint([${xy}, ${z}], 0.4)
drone.move_upward(35, "cm")
print(drone.sim_loaded())
drone.hover(1)`,h.label+" · Lower over one "+(hook?"orbit ball":"cargo plate")+", then lift. Negative Z means below the launch pad. Look for True in the console.");
 }else{
   add(name,cmd+'\ndrone.move_forward(5, "m", 0.8)\nprint(drone.sim_loaded())\ndrone.hover(1)',
     "Start on H. Fly to the first load. True means it attached. Add your own delivery commands before landing.")
 }
 add(hook?"Release the hook":"Turn off the magnet",hook?"drone.set_hook(drop)":"drone.set_magnet(off)","Add this after moving the load over your target.")
}
function taskExamples(s){
 const list=[];
 let group="On this field";
 const add=(name,code,tip,air=true)=>list.push({group,name,code,tip,air});
 const ground=(name,code,tip)=>add(name,code,tip,false);
 if(s.skills)skillsExamples(s,add);
 if(s.pick||s.index===2&&!s.sensorLesson)pickupExample(s,add);
 if(s.sensorLesson){
   if(s.sensorLesson==="route")ground("Check for red",'color = drone.get_front_color()\nif color == "red":\n    print("Red launch")',
     "Read on the ground. Replace the print with your own action. Add elif for green and else for other colors.");
   if(s.sensorLesson==="match")ground("Read RGB",'r, g, b = drone.get_front_color("rgb")\nprint(r, g, b)',"Use the three readings to choose LED values.");
   if(s.sensorLesson==="dispatch")ground("Read both tiles",'front, back = drone.get_colors()\nprint(front, back)',"The front color selects a load. The back color selects a pad.");
 }
 if(s.lesson===8)ground("Check the map","drone.sim_check_map()","Complete the map check before takeoff.");
 if(s.lesson===9)ground("Power check","drone.sim_lock()\ndrone.sim_power()\ndrone.speed_change(1)","Lock, power on and select precision speed before takeoff.");
 if(!s.skills&&!s.pick&&s.field.gates.length){
   const g=s.field.gates[0];
   const xyz=[g.y-s.home.y+.55,s.home.x-g.x,g.z-s.restHeight].map(n=>+n.toFixed(2));
   add("First gate",'drone.goto_waypoint(['+xyz.join(", ") +'], 0.7)',"Use meters from H. Stop beyond the first gate and plan the next one.")
 }
 if(!s.sensorLesson){
   group="Movement";
   add("Move forward",'drone.move_forward(50, "cm")',"Change 50 to set the distance in centimeters.");
   add("Move right",'drone.move_right(30, "cm")',"Strafe right while keeping the same heading.");
   add("Climb",'drone.move_upward(20, "cm")',"Add 20 cm to the current height.");
   add("Turn right","drone.turn_right(90)","Change 90 to set the turn in degrees.");
   add("Hover","drone.hover(1)","Change 1 to set the hover time in seconds.");
   add("Move by coordinates","drone.move_distance(0.3, 0, 0.2, 0.5)","Move forward, left and up in meters. The last number sets speed in m/s.");
   group="Sensors";
   add("Read height","print(drone.get_height())","Height is in centimeters. A reading of 999.99 means out of range.");
   add("Read front range","print(drone.get_front_range())","Measure the distance ahead in centimeters.");
   add("Read position","print(drone.get_position_data()[1:])","Print X, Y and Z from launch in meters.");
 }
 group="On the ground";
 ground("Read launch color","color = drone.get_front_color()\nprint(color)","Save the color before takeoff. Both sensors read Unknown in flight.");
 if(s.sensorLesson!=="dispatch")ground("Two color sensors","front, back = drone.get_colors()\nprint(front, back)","Compare the front and back readings on the ground.");
 ground("Set the LED","drone.set_drone_LED(0, 255, 0, 100)","Try different red, green and blue values. Brightness is last.");
 ground("Play one tone","drone.drone_buzzer(Note.C5, 300)","The second value sets the duration in milliseconds.");
 if(!s.skills&&!s.pick&&!s.sensorLesson){
   group="Experiments";
   add("Stopping distance",`drone.set_pitch(20)
drone.move(1)
start = drone.get_pos_x()
drone.hover(1)
print(drone.get_pos_x() - start)`,"Compare coasting distance in cm at two pitch settings.");
   add("PID height hold",`from simple_pid import PID
pid = PID(1.9, 0.01, 0.08, setpoint=120, output_limits=(-55, 55))
for i in range(40):
    height = drone.get_height()
    if height == 999.99:
        break
    drone.set_throttle(pid(height))
    drone.move(0.05)
drone.hover(0.3)`,"Adjust throttle toward 120 cm. Stop the loop if the height sensor loses range.");
 }
 return list
}
function programTip(s,desc){
 if(s.autonomous)return desc;
 if(s.done)return s.success?"Complete. Check your readings.":"Time expired.";
 if(s.sensorLesson==="route")return desc;
 if(s.sensorLesson)return ({matchLED:"Use set_drone_LED(r, g, b, 100) with the front RGB values.",colorLoad:"Extend with sim_hook(). Check sim_loaded() before moving.",colorDrop:"Brake and use sim_drop() at the back color.",colorLand:"Land and check drone.get_colors() on the pad.",tileHome:"Compare the reading in flight with the one after landing."})[s.objective]||desc;
 const notes={mapCheck:"drone.sim_check_map()",lockCheck:"drone.sim_lock()",onCheck:"drone.sim_power()",slowCheck:"drone.speed_change(1)",fly:"drone.takeoff()",home:"Land inside H with drone.land().",pad:"Use drone.land() over the target.",ground:"Use drone.land() on clear floor.",front:'drone.sim_camera("front")',down:'drone.sim_camera("down")',hover:"Hold with drone.hover(3).",hook:"drone.sim_hook()",drop:"Use drone.sim_drop() over gold.",east:"Turn right 90°. Check get_angle_z().",north:"Return to 0° and hold.",return:"Move left and land on H."};
 if(notes[s.objective])return notes[s.objective];
 if(s.skills&&s.task==="red")return ({0:"Pitch forward",90:"Move left",180:"Move backward",270:"Move right"}[s.startDegrees]||"Combine forward and left axes")+" to fly north. Check Guide for X and Y.";
 if(s.skills&&s.lifted&&s.stage==="ready")return "Run again to try another path.";
 return desc.replace(/press Drop/i,"use drone.sim_drop()").replace("with W ","").replace("with Hook","with sim_hook()")
}
