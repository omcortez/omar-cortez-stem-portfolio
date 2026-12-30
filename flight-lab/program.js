
const sensorRows=[
 ["Distance & position",["range","Height · cm"],["front","Front range · cm"],["xyz","X / Y / Z · cm"],["opt","Optical flow X / Y · cm/s"],["vz","Vertical speed · cm/s"]],
 ["Orientation & motion",["rpy","Roll / pitch / yaw · °"],["gyro","Gyro X / Y / Z · °/s"],["accel","Accel · 10 × m/s²"],["trim","Trim · roll / pitch"]],
 ["Environment",["pressure","Pressure · Pa"],["elev","Barometric Z · m"],["temp","Temperature · °C"],["colorA","Front color"],["colorB","Back color"]],
 ["Aircraft & controller",["battery","Battery"],["flight","Flight state"],["duration","Air time · s"],["counts","Takeoffs / landings / hits"],["module","Payload"],["pitchHz","Buzzers · Hz"],["stickL","Left stick · X / Y"],["stickR","Right stick · X / Y"],["buttons","Button mask"]]
];
let traceSim=null,traceData=[],traceTime=-1;
function paintTrace(d){
 if(traceSim!==sim){traceSim=sim;traceData=[];traceTime=-1}
 if(d.t-traceTime<.05&&traceTime>=0)return;
 traceTime=d.t;
 traceData.push([d.t,d.height,d.z*100]);
 while(traceData.length&&d.t-traceData[0][0]>10)traceData.shift();
 const c=$("sensorPlot").getContext("2d"),w=c.canvas.width,h=c.canvas.height;
 c.clearRect(0,0,w,h);
 const max=Math.max(200,Math.ceil(Math.max(...traceData.map(r=>r[2]))/100)*100);
 const y=n=>h-20-n*(h-39)/max;
 c.font="19px system-ui";c.textAlign="right";
 for(const val of [0,80,160]){
   c.beginPath();c.strokeStyle="#244059";c.moveTo(49,y(val));c.lineTo(w-6,y(val));c.stroke();
   c.fillStyle="#c6dcea";c.fillText(val,42,y(val)+6)
 }
 for(const n of [2,1]){
   let drawing=false;c.beginPath();c.strokeStyle=n===1?"#42f3d9":"#ffb665";c.lineWidth=n===1?3.5:6;
   for(const p of traceData){
     if(n===1&&p[1]===999.99){drawing=false;continue}
     const x=w-7-(d.t-p[0])*(w-55)/10;
     if(drawing)c.lineTo(x,y(p[n]));else c.moveTo(x,y(p[n]));
     drawing=true
   }
   c.stroke()
 }
}
function updateSensors(){
 if($("studio").hidden)return;
 const selected=sim.swarm?sim.fleet[swTarget]:sim;
 const d=readInstruments(selected);
 const cm=v=>(v*100).toFixed(1),vec=a=>a.join(" / ");
 const light=(id,col)=>{$(id).style.setProperty("--led",ledHex(col))};
 if(programMode){
   light("stripLight",d.led);setText("stripH",d.height);setText("stripF",d.front);
   $("stripH").classList.toggle("overRange",d.height===999.99);
   setText("stripX",cm(d.x));setText("stripY",cm(d.y));setText("stripZ",cm(d.z));setText("stripYaw",Math.round(d.angles[2])+"°");
 }
 if(!$("sensorPlot")){
   $("sensorTable").innerHTML='<div class="plotKey">10 s · cm <b>Height</b><b>Position Z</b></div><canvas id="sensorPlot" width="610" height="134" aria-label="Last ten seconds of bottom range and vertical position"></canvas>'+
    sensorRows.map(([group,...rows])=>'<h3>'+group+'</h3>'+rows.map(([k,name])=>'<div class="reading"><span>'+name+'</span><b id="reading-'+k+'"></b></div>').join("")).join("");
 }
 paintTrace(d);
 if(activePane!=="data")return;
 light("droneLight",d.led);light("remoteLight",d.controller);
 setText("droneRGB",d.led.join(", "));setText("remoteRGB",d.controller.join(", "));
 const sticks=d.sticks.map(v=>Math.round(100*v));
 const vals={range:d.height===999.99?"999.99 · out of range":d.height,front:d.front===999?"999 · out of range":d.front,
   xyz:vec([d.x,d.y,d.z].map(cm)),opt:vec(d.flow.map(cm)),vz:cm(d.vz),rpy:vec(d.angles),gyro:vec(d.gyro),
   accel:vec(d.accel),trim:vec(d.trim),pressure:d.pressure,elev:d.elevation,temp:d.temp,
   colorA:d.colors[0]+" · "+d.rgb[0].join(", "),colorB:d.colors[1]+" · "+d.rgb[1].join(", "),
   battery:d.battery+"%",flight:d.stage+" · S"+d.speed+" "+["","Precision","Normal","Sport"][d.speed],duration:(d.time/1000).toFixed(2),
   counts:vec([d.launches,d.landings,d.hits]),module:(sim.module?"Hook":"Magnet")+(d.load?" · loaded":" · empty"),
   pitchHz:vec(selected.tones||runSession?.tones||[0,0]),stickL:vec(sticks.slice(0,2)),stickR:vec(sticks.slice(2)),buttons:d.buttons};
 for(const [key,value] of Object.entries(vals))setText("reading-"+key,value)
}
function coordinateList(){
 const s=sim,f=s.field,u=unitsOf(s),o=s.startPad||s.home;
 const points=s.pick?[...pickPads.map(g=>[g.label,g]),...pickGoals.map(g=>[g.label,g]),...pickRings.map((g,i)=>["Ring "+(i+1),g]),...s.cargo.map(c=>[(c.ball?"Ball ":"Cargo ")+(c.i+1)+" · "+c.color,{x:c.ox,y:c.oy,z:pickTarget({module:c.ball},c)}])]:s.skills?[["Red arch",course.red],["Green keyhole",course.green],["Red cube",course.cube],
   ...[1,2,3].map(i=>["Mini "+i,course["m"+i]]),["Blue arch",course.blue],["Yellow keyhole",course.yellow],["Tunnel",course.tube],["Blue cube",course.small],["Landing pad",course.pad]]:
   [...f.gates.map((g,i)=>["Gate "+(i+1),g]),...(s.sensorLesson?[["Tile H",s.home]]:[]),...(f.pads||[]).map(p=>["Pad "+p.label+(p.color?" · "+p.color:""),p]),...s.cargo.map((c,i)=>["Load "+(i+1)+(c.color?" · "+c.color:""),{x:c.ox,y:c.oy}]),...(f.target?[["Drop zone",f.target]]:[])];
 return '<table class="targets"><thead><tr><th>Target</th><th>X</th><th>Y</th><th>Z</th></tr></thead><tbody>'+points.map(([name,g])=>{
   const [x,y]=frameAxes((g.x-o.x)*u,(g.y-o.y)*u,o.yaw||0);
   const z=s.pick?g.z:g.h?g.h*u:g.z?(g.z-s.restHeight)*u:0;
   return '<tr><td>'+name+'</td><td>'+Math.round(x*100)+'</td><td>'+Math.round(y*100)+'</td><td>'+Math.round(z*100)+'</td></tr>'
 }).join("")+"</tbody></table>"
}
function renderGuide(){
 if(sim.swarm)return swarmGuide();
 if(!programMode)return;
 const guides=[
  ["Start and land","drone = Drone()\ndrone.pair()\ndrone.takeoff()\ndrone.hover(2)\ndrone.land()\ndrone.close()",sim.autonomous?"Use Reset drone to reposition between programs. Your score carries over. Only the last landing counts.":"Run resets the field. Stop ends the simulation. Save your .py file before changing devices."],
  ["Move and turn",'drone.move_forward(75, "cm", 0.5)\ndrone.turn_right(90)\ndrone.move_left(2, "ft", 0.4)\ndrone.move_upward(20)\ndrone.move_distance(1, -0.5, 0, 0.6)',"Distances default to cm. Speed is in m/s. move_distance takes meters forward, left, up, then speed. A right turn produces negative yaw."],
  ["Magnet and hook","drone.module.hold_payload()\nprint(drone.module.is_holding())\nprint(drone.sim_loaded())\ndrone.module.drop_payload()\n\n# Shortcuts for the fitted module\ndrone.set_magnet(boost)\ndrone.set_magnet(off)\n# Or use the hook\ndrone.set_hook(hold)\ndrone.set_hook(drop)","Fit one module before Run. is_holding() checks its hold setting. sim_loaded() checks for an attached load. These are Flight Lab simulations."],
  ["Power and braking","drone.set_pitch(25)\ndrone.set_roll(0)\ndrone.set_yaw(0)\ndrone.set_throttle(0)\ndrone.move(1)\ndrone.hover(0.6)","Use −100 to 100. Positive pitch moves forward. Positive roll moves right. Release early to allow for momentum. Compare the stopping distance at two powers."],
  ["Range and position",'h = drone.get_height()\nif h != 999.99:\n    print(h)\nprint(drone.get_front_range())\nprint(drone.get_pos_x("m"))\nprint(drone.get_position_data())',"Height and bottom range return 999.99 beyond 160 cm. Front returns 999 beyond 150 cm. Position data gives seconds, then X, Y, Z in meters. The get_pos methods default to cm."],
  ["Motion and environment","print(drone.get_angle_z())\nprint(drone.get_accel_z())\nprint(drone.get_angular_speed_x())\nprint(drone.get_flow_velocity_x())\nprint(drone.get_pressure())\nprint(drone.get_elevation())\nprint(drone.get_temperature())\nprint(drone.get_battery())","Use get_motion_data() for time, three accelerations, three angular speeds, then roll, pitch and yaw."],
  ["Colors, lights and sounds",'print(drone.get_colors())\nprint(drone.get_back_color("rgb"))\ndrone.set_drone_LED(255, 0, 0, 80)\ndrone.drone_buzzer(Note.A4, 300)\ndrone.controller_buzzer(660, 250)',"Choose a launch tile in Sensors. Set a different back half to compare sensors. Read the colors while grounded. Brightness is 0 to 100. Notes take milliseconds."],
  ["Loops and feedback","from simple_pid import PID\nimport time, random\nend = time.monotonic() + 3\nwhile time.monotonic() < end:\n    print(drone.get_height())\n    time.sleep(0.1)","Try the PID height hold example. Sample the sensor each cycle, reject invalid heights and use a timeout. The clock follows simulated time."],
  ["Flight speed","drone.speed_change(1)\nprint(drone.get_control_speed())","Try 1 for Precision, 2 for Normal or 3 for Sport. Choose a starting speed before Run, or set it in your program."],
  ["Controller input","print(drone.get_joystick_data())\nprint(drone.get_button_data())\nif drone.l1_pressed():\n    print('L1')","While running in Chrome, click the field first. W/S and A/D drive the left stick. The arrow keys drive the right. Q, E, U, I represent L1, L2, R1, R2. Xbox uses A, B, RB, LB. Use the input menu for a physical controller. On browsers without live worker input, readings stay at launch values."],
  ["Simulator only",'drone.sim_check_map()\ndrone.sim_lock()\ndrone.sim_power()\ndrone.sim_module("hook")\ndrone.sim_camera("down")\ndrone.sim_hook()\nprint(drone.sim_loaded())\ndrone.sim_drop()', "Use sim_ methods for lesson checks, cameras and payloads. Remove them before transferring code. Call sim_hook() during flight to toggle the hook."]
 ];
 const g=$("guidePane");
 g.innerHTML='<h3>'+ (sim.guide?.name||sim.field.name)+'</h3><p>Open <b>Examples</b> to add one task at a time. Combine your commands before <code>drone.land()</code>.</p><details open><summary>Field coordinates · cm</summary><p>'+(sim.skills?'Start · '+(sim.customStart?((sim.home.x-SX).toFixed(2)+' ft east, '+(sim.home.y-SY).toFixed(2)+' ft north'):(sim.from===1?laneNames[sim.slot]:'Phase '+sim.from))+' · '+deg3(sim.startPad.yaw)+'. ':'')+'Measured from launch. +X is forward, +Y left, +Z up. '+(sim.pick?'Z is above the floor for goals, launch pads, tunnel centers and pickup heights.':'Z marks a ring center, a box top, a suggested arch crossing or the floor.')+'</p>'+coordinateList()+'</details>'+
 guides.map(([name,code,desc])=>'<details><summary>'+name+'</summary><pre></pre><p>'+desc+'</p></details>').join("")+
 '<p>Simulated CoDrone EDU classroom commands. No physical aircraft connection. Range, optical flow, motion, color, pressure and battery values are models. Expect variation on hardware. '+(sim.autonomous&&sim.limit?'The 3-minute match clock includes edits and resets.':'Five minutes per program.')+'</p>';
 g.querySelectorAll("pre").forEach((e,i)=>e.textContent=guides[i][1]);
 if(sim.pick)g.querySelector("p").innerHTML=pickGuide();
 if(sim.sensorLesson)g.querySelector("p").innerHTML=tileGuide();
 if(location.protocol!=="file:"){
   const link=document.createElement("a");
   link.className="shareProgram";link.target="_blank";link.rel="noopener";
   link.href=location.href.split("#")[0]+(sim.pick?"#pick-auto":sim.autonomous?(sim.limit?"#skills-auto":"#skills-auto-practice"):"#program-"+(sim.guide?"lesson-"+flightNumber(sim.lesson):sim.index+1));
   link.textContent=sim.autonomous&&sim.limit?"Open match link":sim.guide?"Open lesson link":"Open practice link";
   g.querySelector("h3").append(link)
 }
}
