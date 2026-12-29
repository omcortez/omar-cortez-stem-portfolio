// Examples use the public classroom API. Helpers beginning with sim_ refer to the lab.
const pyStart=`from codrone_edu.drone import *
import time
import random

drone = Drone()
drone.pair()
`;
const launchCheck=s=>s.lesson===8?'drone.sim_check_map()  # Simulator map check\n':s.lesson===9?'drone.sim_lock()\ntime.sleep(0.3)\ndrone.sim_power()\ndrone.speed_change(1)\n':'';
function skillsStarter(s){
 const d=s.startDegrees??90;
 if(s.from!==1)return (d===90?"# Start facing east.":"# Launch heading "+d+" degrees.")+"\ndrone.hover(1)\n# See Guide for checkpoint positions.";
 if(d===90)return '# Facing east. Left goes north.\ndrone.move_left(70, "cm", 0.45)\n# Climb for the green keyhole.';
 const dir=["forward","left","backward","right"][d/90],r=d*PI/180;
 const call=dir?'drone.move_'+dir+'(70, "cm", 0.45)':'drone.move_distance('+(cos(r)*.7).toFixed(4)+', '+(sin(r)*.7).toFixed(4)+', 0, 0.45)';
 return '# Launch heading '+d+' degrees. Fly north under red.\n'+call+'\nprint("Front (cm)", drone.get_front_range())\n# Climb for the green keyhole.'
}
// Only rotate a completely unedited level starter. User code keeps its own coordinates.
function followsHeading(code,s){
 const prior=Number(code.match(/^# Launch heading (\d+) degrees\./m)?.[1]??90);
 return code===activityStarter({...s,startDegrees:prior})
}
function colorStarter(s,challenge=false){
 const led=challenge?'# TODO: Replace the three zeroes with RGB readings.\ndrone.set_drone_LED(0, 0, 0, 100)':'drone.set_drone_LED(r, g, b, 100)';
 const route=challenge?`if color == "red":
    drone.takeoff()
    drone.move_distance(4, 3.5, 0, 0.9)
    drone.land()
# TODO Add elif for green. Collect the crate 4 m ahead.
# From there C is 4 m forward and 3.5 m right.
else:
    pass`:`if color == "red":
    drone.takeoff()
    drone.move_distance(4, 3.5, 0, 0.9)
    drone.land()
elif color == "green":
    drone.takeoff()
    drone.set_magnet(boost)
    drone.move_forward(4, "m", 0.9)
    drone.hover(0.5)
    if drone.sim_loaded():
        drone.move_distance(4, -3.5, 0, 0.9)
        drone.hover(0.5)
        drone.set_magnet(off)
        drone.hover(0.7)
    drone.land()
else:
    pass  # No flight for blue or an unrecognized tile.`;
 const shift=challenge?'# TODO: Compute the shift from pickup to delivery.\n    shift = 0':'shift = lane[back] - lane[front]';
 const code={
 match:`# Read the sensor while grounded.
name = drone.get_front_color()
r, g, b = drone.get_front_color("rgb")
print("On H", name, r, g, b)
${led}
time.sleep(1)
drone.takeoff()
print("Saved color", name)
drone.hover(1)`,
 route:`# Try New tile. One reading decides the entire mission.
color = drone.get_front_color()
print("Launch", color)

# X is forward. Positive Y is left, in meters.
${route}`,
 dispatch:`# Front picks the crate. Back selects the delivery pad.
front, back = drone.get_colors()
print("Pick up", front, "Deliver to", back)
lane = {"red": 3.5, "green": 0, "blue": -3.5}
drone.takeoff()
drone.move_upward(20, "cm")

drone.set_hook(hold)
drone.move_distance(4, lane[front], 0, 1)
drone.hover(0.4)
if drone.sim_loaded():
    ${shift}
    drone.move_distance(4, shift, 0, 1)
    drone.hover(0.5)
    drone.set_hook(drop)
    drone.hover(0.7)`
 };
 if(s.sensorLesson==="route")return pyStart+"\n"+code.route+'\nprint("Decision complete", color)\ndrone.close()\n';
 return pyStart+"\n"+code[s.sensorLesson]+'\ndrone.land()\nprint("Touchdown", drone.get_colors())\ndrone.close()\n'
}
function activityStarter(s){
 if(s.pick)return pickStarter(s);
 if(s.sensorLesson)return colorStarter(s);
 const moves=[
   "drone.hover(3.2)",
   '# H to A is 7 meters.\ndrone.move_forward(7, "m", 0.9)',
   'drone.move_right(10, "ft", 0.7)\ndrone.hover(0.5)\n# Return to the home pad here.',
   'drone.move_upward(280, "cm", 0.8)\ndrone.hover(1)\nprint("Range", drone.get_height())\nprint("Z", drone.get_pos_z())\n# Descend to 5 feet and hold.',
   'drone.turn_right(90)\ndrone.hover(0.7)\nprint("Yaw", drone.get_angle_z())\n# Turn north again and hold.',
   'drone.move_upward(55)\ndrone.move_forward(550, "cm", 0.9)\n# Add a second leg to gate 2.',
   'drone.move_forward(5, "m", 0.8)\ndrone.hover(0.5)\nprint("Loaded", drone.sim_loaded())\n# Fly to gold, then drone.sim_drop()',
   'drone.sim_hook()\ndrone.move_upward(20)\ndrone.move_forward(5, "m", 0.8)\ndrone.hover(0.6)\nprint("Loaded", drone.sim_loaded())\n# Carry and release the load.',
   'drone.sim_camera("front")\ntime.sleep(1)\ndrone.sim_camera("down")\ntime.sleep(1)',
   'drone.hover(1)\nprint("Speed", drone.get_control_speed())',
   'drone.turn_left(34)\ndrone.move_forward(7.2, "m", 0.9)\ndrone.hover(0.5)\n# Face the next pad before flying.',
   'drone.move_distance(4.5, 3.375, 0.6, 0.9)\n# Try the next gate.',
   'drone.headless_change(Headless.Headless)\ndrone.turn_right(90)\ndrone.hover(0.7)\ndrone.move_forward(7, "m", 0.9)',
   'drone.move_upward(60)\ndrone.move_forward(5, "m", 0.9)\n# Continue through all five.',
   'drone.move_distance(4.5, 0, 0.6, 0.9)\n# Rise to meet the next gate.',
   'drone.move_distance(2, 5, 0, 0.9)\ndrone.hover(0.4)\n# Cross to the opposite corner.',
   'drone.move_distance(6, 5, 0, 0.9)\ndrone.hover(0.4)\n# Keep yaw at zero.',
   'drone.move_forward(7, "m", 0.9)\ndrone.hover(0.4)\n# Roll right for the next leg.',
   'drone.speed_change(1)\ndrone.move_forward(7, "m", 1)\ndrone.hover(0.4)\n# Use speed levels 2 and 3 next.'
 ];
 let m=moves[s.lesson];
 if(s.skills)m=skillsStarter(s);
 else if(!m&&s.index===2)m=moves[s.module?7:6];
 else if(!m&&s.index===1)m='drone.move_distance(6.6, 0, 0.6, 1.0)\n# Aim for gate 2.';
 else if(!m&&s.index===3)m='drone.move_forward(100, "cm", 0.6)\n# How much farther to A?';
 else if(!m)m='drone.move_upward(55)\ndrone.move_forward(540, "cm", 1.0)\n# Continue through gate 2.';
 return pyStart+launchCheck(s)+`drone.set_drone_LED(0, 225, 180, 100)
drone.drone_buzzer(Note.C5, 180)
drone.takeoff()
print("Height", drone.get_height(), "cm")

`+m+`

print("XYZ (m)", drone.get_position_data()[1:])
drone.land()
drone.close()
`
}
const labSamples=[
 ["Level starter",null],
 ["First hover",`drone.takeoff()
drone.hover(3.2)
print("Height (cm)", drone.get_height())
drone.land()`],
 ["RGB & buzzer",`# Random light and sound pairs
for i in range(5):
    r = random.randint(0, 255)
    b = 255 - r
    drone.set_drone_LED(r, 50, b, 100)
    note = random.choice([Note.C4, Note.E4, Note.G4])
    print(i + 1, "RGB", r, 50, b)
    drone.drone_buzzer(note, 350)
    time.sleep(0.3)

drone.controller_buzzer(880, 400)
drone.drone_LED_off()`],
 ["Two color sensors",`# Set a launch tile in Sensors first.
front, back = drone.get_colors()
print("Front", front, "Back", back)
print("Hue", drone.get_color_data()[1])
r, g, b = drone.get_front_color("rgb")
drone.set_drone_LED(r, g, b, 100)
if front == "green":
    drone.drone_buzzer(Note.G5, 300)
else:
    drone.drone_buzzer(Note.C4, 300)
time.sleep(1)`],
 ["Height limit",`drone.takeoff()
for i in range(5):
    h = drone.get_height()
    print("Height", h, "Z", drone.get_pos_z())
    if h == 999.99:
        print("Out of range. Stop climbing.")
        break
    drone.move_upward(24)
drone.hover(0.7)
drone.land()`],
 ["Stopping distance",`# Try 20, then 80, in Pilot School.
power = 20
drone.takeoff()
drone.set_pitch(power)
drone.move(1)
x1 = drone.get_pos_x()
drone.hover(0.9)
x2 = drone.get_pos_x()
print("Power", power)
print("Coast (cm)", round(x2 - x1, 1))
drone.land()`],
 ["Coordinates in meters",`drone.takeoff()
# Forward, left, up, speed in m/s
drone.move_distance(1.5, 0, 0.3, 0.5)
drone.move_distance(0, -1, 0, 0.5)
drone.hover(0.5)
print("XYZ (m)", drone.get_position_data()[1:])
drone.land()`],
 ["Front range stop",`# Pilot School starts 4 m from the back wall.
drone.takeoff()
drone.turn_right(180)
end = time.monotonic() + 8
while time.monotonic() < end:
    front = drone.get_front_range()
    if front != 999 and front < 80:
        break
    drone.set_pitch(30)
    drone.move(0.08)
drone.hover(0.5)
print("Stopped at", drone.get_front_range(), "cm")
drone.land()`],
 ["PID height hold",`from simple_pid import PID

drone.takeoff()
pid = PID(1.9, 0.01, 0.08, setpoint=120,
          output_limits=(-55, 55))
start = time.monotonic()
while time.monotonic() - start < 3:
    h = drone.get_height()
    if h == 999.99:
        print("Height out of range")
        break
    power = pid(h)
    print(h, "cm", round(power, 1), "power")
    drone.set_throttle(power)
    drone.move(0.05)
    time.sleep(0.01)
drone.hover(0.25)
print("Final height", drone.get_height())
drone.land()`],
 ["Sensor survey",`drone.takeoff()
for i in range(6):
    print("ToF (cm)", drone.get_height(),
          drone.get_front_range())
    print("Angles", drone.get_motion_data()[7:10])
    print("Gyro", drone.get_motion_data()[4:7])
    print("Flow", drone.get_flow_data())
    print("Barometer", drone.get_pressure())
    print("Temp", drone.get_drone_temperature())
    print("Battery", drone.get_battery())
    time.sleep(0.5)
drone.land()`],
 ["Blank flight",`# Add your commands here.
`]
];
function sampleFor(i,s){
 return i===0?activityStarter(s):pyStart+launchCheck(s)+labSamples[i][1]+"\ndrone.close()\n"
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

// The only relative horizontal origin is the selected launch platform.
function pickStarter(s){
 const h=s.home,m=s.module;
 const item=s.cargo.find(o=>o.color===h.color&&o.ball===!!m&&o.x*h.x>0);
 const dest=pickGoals.find(g=>g.kind===(m?"pole":"platform")&&g.color===h.color);
 const way=(o,z)=>[(o.y-h.y),(h.x-o.x),z-h.z-airSize.feet].map(v=>v.toFixed(3)).join(", ");
 const high=h.z+.84;
 return pyStart+`
# ${h.label} · ${m?"Hook an orbit ball":"Lift a cargo plate"}
# Waypoints in meters from launch. X forward, Y left.
# Negative Z goes below the raised launch platform.
above_load = [${way(item,high)}]
pickup = [${way(item,pickTarget(s,item)+.012)}]
above_goal = [${way(dest,high)}]
release = [${way(dest,dest.z+(m?.405:.265))}]

drone.takeoff()
drone.goto_waypoint(above_load, 0.8)
drone.${m?"set_hook(hold)":"set_magnet(boost)"}
drone.goto_waypoint(pickup, 0.5)
drone.hover(0.25)
print("Loaded", drone.sim_loaded())
drone.goto_waypoint(above_load, 0.7)

if drone.sim_loaded():
    drone.goto_waypoint(above_goal, 0.8)
    drone.goto_waypoint(release, 0.6)
    drone.hover(0.3)
    drone.${m?"set_hook(drop)":"set_magnet(off)"}
    drone.hover(0.6)
    drone.goto_waypoint(above_goal, 0.7)

drone.goto_waypoint([0, 0, 0.8], 0.9)
drone.land()
drone.close()
`
}
