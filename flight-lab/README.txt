Owl Flight Lab
Classroom edition with Pilot and Python modes

Quick start for teachers
Choose Pilot to fly manually or Program to run Python on the same field. Switching modes restarts the activity. Progress and best scores stay separate. No install, physical drone, account or USB connection is needed for programming. Use a current Chromebook with Chrome, JavaScript, WebAssembly and site workers enabled.

Python flight links
First flight (lesson 03)    https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#program-lesson-3
Flight Hangar               https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#program-1
Sunset Ridge                https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#program-2
Freight Yard                https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#program-3
Pilot School                https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#program-4
Autonomous skills, 3:00     https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#skills-auto
Autonomous, untimed         https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#skills-auto-practice
Swarm Lab, 2 to 10 drones   https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#swarm
Teamwork, four seats        https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/teamwork/
Piloting skills, 1:00       https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#skills-run

For any numbered worksheet, append #program-lesson-N to the site address. Replace N with 1 through 26 in worksheet order. Guide offers a link to share, coordinates and command examples. Links open a student's own draft or the starter, without sharing anyone else's code. The manual lesson links below retain their original IDs.

Run and save
1. Open Program. New files include only the imports, Drone() and drone.pair(). Type your own code or use Examples > Add to code for a small task. Ground readings go before takeoff. Flight tasks share one takeoff and landing. Edit the order and distances to suit your route. Use alone replaces the draft with one task. File > New program returns to the five setup lines.
2. Select Run or press Ctrl + Enter. The Python runtime downloads from the same site on first use. Run starts a new virtual flight. In Fast Track, launches share one autonomous clock and score. Stop opens the reset map. The console reports print output and the line of most Python errors.
3. Select Sensors while the program runs. The chart plots the last 10 simulated seconds of bottom range and position Z. The bottom strip always shows height, front range, X, Y, Z, yaw and the RGB LED.
4. Use File > Save .py for your own copy. File > Open .py loads a local script into this level. File > Restore previous recovers your previous draft after adding an example, starting fresh or importing a file in the same session. Code autosaves in this browser per level where storage is available. Save a separate copy before switching Chromebooks or signing out of a temporary session.
5. Choose the Pilot tab for manual flying. The Pilot camera in the view menu is a separate choice.

Swarm Lab
1. Choose Swarm or open the link above. Pick 2 to 10 drones. IDs start at 0. Select Place drones, then choose Line, Grid, V or Circle. Drag a numbered drone, tap a location, or enter its coordinates. Arrow keys on the grid move the selected drone by 5 cm. Each square is 1 m.
2. Select Open Python. Drone() talks to drone 0. To work with the group, choose Examples > Blank swarm or one of the complete Swarm examples. First formation lifts the group, turns alternate LEDs blue, moves forward 60 cm and lands. Run dims the room. Stop resets the drones.
3. Try Examples > Parallel wave and compare it with Sequential LEDs. Use Sequence for each drone, Sync to combine the sequences and swarm.run() to play them. Try swarm.run_drone(0, "turn_left", 90) or swarm[::2].turn_left(90) in the air. Look under Guide for more examples.
4. Click a number to inspect one drone. Switch between Stage, Top and Front. Hide IDs or expand the stage for a class demonstration. Open Formation to move pads or change the count. Your browser remembers your chosen formation and the Swarm Lab Python draft separately from other fields.
5. Try Examples > Place with Python. Before takeoff, swarm.sim_formation([(0, 100), (0, -100)]) sets up two drones. Give one (X, Y) pair per drone. Use swarm.sim_place(0, 50, 100) to move a single pad. X points forward and Y points left, in centimeters from the center of the room. Keep |X| at most 300 cm, |Y| at most 500 cm and pads at least 61 cm apart. swarm.sim_positions() returns stage coordinates in cm. These sim_ helpers exist only in Owl Flight Lab. The standard position methods measure from each drone's own launch pad.
6. The virtual Swarm starts white and skips the hardware confirmation unless enable_color or enable_pause is True. Drones have separate sensors and share a simulation clock. The simulator flags overlapping drones. Other drones do not exert forces or block range sensors. It does not pair with physical drones.
Robolink reference https://docs.robolink.com/docs/CoDroneEDU/Python/Swarm-Function-Documentation/

Python classroom labs
- First hover. In lesson 03, choose Examples > Hover. Change the hover duration and compare the completed steps.
- Braking. On Pilot School run Examples > Stopping distance with power 20, then 80. Compare the additional centimeters after the pitch command ends. Look for a small sideways drift.
- Height limit. Compare get_height() with get_pos_z(). The bottom sensor measures distance to the surface directly below. At 160 cm it still reports 160. Above 160 it reports 999.99 even as Z increases. Treat 999.99 as out of range. Front range uses 999 above 150 cm. The altitude is not capped. A box below the drone changes the range.
- PID. The example targets 120 cm. Compare overshoot and settling time at different proportional gains. Check for invalid sensor values and include a timeout.
- Colors. Choose Two color sensors. Under Sensors, choose a launch tile, then a different back half. Run the program to read each color at ground level. Try adding a command to match the LED to the front reading. Above 4 cm, the model reports Unknown. The two buzzer channels play through the computer's audio output. Use Sound on to mute them.
- Payloads. In Freight Yard or Pick & Drop Skills, fit the magnet or hook. Select its pickup in Examples. Look for True in the console. Add your own delivery and release before landing. The sim_ methods handle the simulator's payloads and preflight tasks. They do not exist on a real CoDrone EDU.
- Coordinates. Positive X is forward from launch, Y is left, Z is up. get_pos_x/y/z default to cm. get_position_data() returns seconds and three positions in meters. move_distance(x, y, z, speed) uses relative meters and m/s. After yaw, movements follow the nose unless Headless is set. On Fast Track the default heading is east, so positive Y goes north. Choose north to put positive X along the long lane instead.
- Limits. Programs run up to 5 simulated minutes in a fresh browser worker. The competition timer remains independent. Stop if a loop stalls. Live controller polling during Python requires browser support for WebAssembly JSPI. No USB flight commands are sent to a drone.

This lab models classroom commands from codrone-edu 2.11 with a virtual Python module. It includes CPython, time, random, math and simple_pid. See python/NOTICE.txt for distribution details. The simulator estimates inertia, drift, sensor readings and buzzer timing. It does not reproduce physical firmware, radio faults, motor outputs, controller drawing, custom color training or laboratory calibration. External packages such as pygame are not bundled. The 160 cm rule is a classroom setting. Confirm units, sensor limits, timing and controller gains separately on real equipment.
https://pypi.org/project/codrone-edu/2.11/
https://docs.robolink.com/

Open https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#lessons
Open https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#skills
Choose Pilot or Program in Skills, then Start challenge. For untimed practice, use #skills-practice in Pilot or #skills-auto-practice in Program.

Skills timing and hard hits
Take off, raise the throttle after Quick Start, or run Python. Hold Quick Start throttle through GO. The first launch counts down 3, 2, 1. GO starts the full 60 seconds for Pilot or 180 seconds for Program. Restarts after an upright landing and autonomous resets skip the countdown. Timed runs beep once per second for the last 10 seconds and play a longer finish tone. Toggle Timer sounds in Settings. Select the field with a click or tap to enable browser audio.
Light contact bounces the drone away. A hard collision with a field element drops it. In the simulator, 80% of falls end upright. Take off again to continue. A flip ends piloting until you choose Finish run and start over. Use Reset drone in Program. Falls earn no landing points.

Skills replay
Choose Watch replay in the results or Replay so far from Pause during piloting. Use the camera list or Map. Select a hit or a checkpoint, rewind five seconds and choose 0.25× or 0.5× to study the approach. A bright line shows the latest five seconds of the path. A placement reset starts a separate path. The last completed flight in each Skills mode stays in this tab until another finish or a reload. No student code, video or microphone data is recorded.

Autonomous skills
Press Run for the countdown after Python loads. Each task counts up to twice in any order. The two arches earn 5 each. Blue counts east or west, with a shared two-pass limit. Green earns 10, one pass through yellow earns 20, and the large cube earns 25. Each mini keyhole earns 15. Complete 1, 2 and 3 in order without another task or reset between them for 10 extra. The downward tunnel earns 15. Add 5 for takeoff once and 5, 10 or 15 for the final stationary landing on the pad, either cube or the bullseye. The maximum is 290. Open Scorecard to check each task.
Select Reset drone during or after a flight. The drone returns to the floor. Tap or drag the marker, choose a heading and select Place drone. Use Full room to see beyond the mats. Arrow keys move the marker one inch. The map uses feet from the southwest mat corner. Guide shows centimeter targets from your new heading and position. Edit the program and press Run. Reset + Run repeats from your last launch spot. Each reset keeps the clock and completed tasks, clears provisional landing points and interrupts a partial spiral. There is no limit on resets. Finish locks the current score. New match clears it.
Choose Left, Center or Right for a competition start. The simulator checks the whole guard outline against the 42 by 12 inch starting strip. Running from another clear spot switches the match to open practice. The same timer and points continue. Only timed runs from the strip update the device best.

Choose a starting position
In Pilot, open Start setup before takeoff. In Program, use Reset drone. The 42 by 12 inch strip has three 14 inch lanes. Left means west when looking north toward red. Choose Left, Center or Right. Set the nose with a compass button, the 15 degree controls or the one degree slider in Pilot. Choose Apply start. The initial position and angle stay in this tab across retries where browser storage is enabled. Practice phases 2 through 4 keep their own checkpoints and headings. Restart a manual flight to choose again.
For a front sensor test choose Left and 315 degrees. The simulated front sensor should report about 58 cm to the arch support. Switch to North. The beam now looks through the opening and reads 999, which means out of range. Open Sensors to check the reading. This differs from the bottom sensor's out-of-range value of 999.99 above 160 cm.
The Python guide updates the target table for your current position and heading. Select Green keyhole or Under the red arch from Examples on the green start strip. Select the example again after repositioning to calculate new coordinates. Your existing code stays unchanged until you choose an action.

Quick Start and speed controls
In Pilot, pull both sticks down toward each other. Hold until the motors spin. Let the right stick center and raise the left stick to climb. Release to hover. The same gesture works with the virtual touch sticks and the Xbox sticks. Press Q or select Quick Start to spin the motors from the ground, then hold W to climb. Press Q on the ground again to cancel. Motor spin alone earns no takeoff points and leaves the timed challenge at 60 seconds.
Tap CoDrone L1, click the Xbox left stick, press M, or select the speed readout to cycle through S1 Precision (30%), S2 Normal (70%) and S3 Sport (100%). Start at S2. Standard CoDrone takeoff or landing uses a three-second L1 hold. A hold does not change speed. In Program use drone.speed_change(1), (2) or (3) and drone.get_control_speed(). The simulator models controller ratios. Speeds, acceleration and braking are estimates.
Controller reference, CoDrone EDU User Manual v3.2, pages 15 and 16
https://docs.robolink.com/files/co-drone-edu-manual-v-3-2.pdf

Student setup
Open the site in Chrome. Keyboard controls work without a controller. Use T to take off, L to land, W and S for height, A and D for yaw, and the arrows for forward, backward and sideways motion. N opens the field map. Press M to cycle through the three speeds. Press C to rotate through camera views. Select the keyboard menu for Xbox, CoDrone EDU and touch controls. Only the USB controller is used for CoDrone input. Keep physical drones off. USB access depends on browser permissions and school policies.

Pilot view on education maps
Open the camera menu in the lower right. Choose Pilot for an eye-level view from behind the H pad. Select Behind H, Left side or Right side to switch positions at any time. The pilot stays in place while the view turns to keep the drone visible. The gold P on the route map shows your position. Press C to cycle through Chase, Front, Down, Wide and Pilot. The selected Pilot position carries over to lessons, field changes and restarts in the same session. Chase remains the default on a fresh visit.

Start directly in Pilot view
Flight Hangar    https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#pilot-1
Sunset Ridge     https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#pilot-2
Freight Yard     https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#pilot-3
Pilot School     https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/#pilot-4

Recovering from contact
A light hit gives the drone a small bounce. Release the stick or steer along the edge to line up with the opening. The drone responds to reverse immediately. In Fast Track, a sustained push against one surface counts as one hit. Contact does not deduct Fast Track points.

Lessons
Select a row to fly or the PDF beside it to open a fillable worksheet. The combined 30-page packet includes a clickable index, a field guide and two skills scorecards. Use a new copy of the PDF for each student. Save or print the completed file. The site stores progress and best scores locally in the browser. It has no student login or gradebook. Lesson URLs retain the original activity IDs. Use a worksheet's QR code or its flight link to select an individual assignment.

Under Lessons, use Motorized hook for lesson 21 (#lesson-8) or Triple hook run (#lesson-22). G extends the hook. Hover within 2 ft at 2.5 to 4.5 ft high. F drops the load and retracts the hook.

Color sensors
24 Color match. Read the front sensor on the launch tile and set the drone LED. Save the RGB values before lift. Land in the center of H.
25 Color routes. Save the randomized ground reading. Red flies to A. Green picks up the cargo plate, delivers to C, then lands there. The else branch stays on H.
26 Hook dispatch. Front selects load 1, 2 or 3 by color. Back sets the delivery pad. Hook, deliver and land. Six color pairs are available.
In Pilot, press Read tile. In Program, choose a ground reading in Examples. Write your own decisions, movements and landing. Try New tile to change the input without changing code. To repeat an input, restart or run again. The Guide lists pad coordinates and the PDF includes a trial log.

Fast Track piloting
The upper-right scoreboard shows your live score beside the timer and hits. On narrow screens, the score sits above them.
Score 5 for takeoff and 5, 10, 15 and 10 for completed phases in order. Add 5 for a final pad landing, 10 for either cube or 15 for the bullseye. Repeat complete phases while time remains.
Practice any phase or take a timed run from the first foot of the mat. Pilot view starts on the blue sideline, 5 ft above the floor. Walk with drone follows the aircraft along the 16 ft strip and stops at either end. Select Pilot and choose Near start, Middle or Near spiral for a fixed viewpoint. The default heading is east (090 degrees). Roll left to go north under red, or pick north and pitch forward. In Settings, choose Headless to keep forward aligned with your takeoff heading even after a turn. Nose relative follows your current heading. A new takeoff sets the Headless reference again. Lesson 10 teaches Headless piloting. Press C once from Pilot for Chase view. Pick North in the camera menu for the original view along the mat regardless of nose direction. After blue, fly north through yellow, south over it, then north through again. Move east above the tunnel, drop through and move south of the small cube before returning west under blue. The 60-second timer starts at takeoff and pauses in menus. The upper-left card tracks the current lap, phase and next objective. Each completed phase earns a checkmark and a points banner. Finishing Phase 4 immediately advances the lap number, clears all four checkmarks and highlights Phase 1. Fly south over red at 6.8 ft, then north under red. Your time and points carry over. N opens the map. Height refers to drone center on this field. In the corner spiral, fly north, west, then south. North is up on the map. Use Down view over the vertical tunnel. Landing points remain provisional until time expires or you select Finish run after landing. Take off again to forfeit that landing and continue. Device best scores count timed attempts only.

In external views, cubes, hoops and the vertical tunnel fade as you fly through them or when they block your view of the drone. They turn solid again when the view clears. During Phase 3, the three spiral hoops, labels and post fade to keep the yellow keyhole and tunnel visible. They return for Phase 4. Contact and scoring still apply while obstacles are faded.

This independent simulator models the real-world Aerial Drone Competition solo field. RECF Mission 2027 Fast Track v1.2, setup steps 1.1 to 1.7 and rules sections 3 and 4, informed the dimensions and scoring. The 11 ft 6 in by 16 ft dimensions describe the bounding rectangle of the three mats. The arches extend beyond it. The surrounding virtual room supplies maneuvering space. Fast Track renders the guarded CoDrone EDU at 138.8 x 138.5 x 34.8 mm. Contact checks approximate the rounded guard outline as the drone turns. The course uses an estimated 18 in clear mini hoop diameter, approximate bracket offsets and cube gaps measured to near edges.
https://docs.robolink.com/assets/files/cde_technical_specifications_v_1_1-f30e6119adce4bd8ca75457bc7515ce9.pdf#page=2
 Referees and official updates govern competitions.
https://games.recf.org/adc/documents
The classroom course covers public virtual-flight topics using original activities, scenes and logs.
https://education.vex.com/stemlabs/air/virtual-flight

Hosting and offline use
Keep index.html, lab-worker.js, editor, python, tiles, lessons and .nojekyll together. Keep them in one directory on your HTTPS host. GitHub Pages serves the simulator from dist/flight-lab in the portfolio repository. No build step or external CDN is required. Preserve the exact file names. Serve .wasm as application/wasm and the .zip standard library as binary data.
For a local desktop test, extract the archive first. In a terminal inside the extracted folder run python -m http.server 8000 --bind 127.0.0.1 and open http://127.0.0.1:8000/ in Chrome. Directly opening index.html from disk supports manual flight only. Python needs HTTP on localhost or an HTTPS site. PDF links point to the public Owl Flight Lab site.

Source and testing
In this repository, open the flight-lab directory. In the standalone ZIP, open source, create source/dist and copy editor, python, tiles and lessons into source/dist first. Run python3 build.py to rebuild the flight page and its Python worker. Run node flight.test.cjs, node input.test.cjs, node skills.test.cjs, node skills-round.test.cjs, node program.test.cjs, node examples.test.cjs and node swarm.test.cjs with a modern Node.js installation. No USB hardware is required. For new PDFs, install ReportLab, have Node.js available, and run python3 make_lessons.py in the same directory. Set FLIGHT_URL to your base URL to retarget lesson links and INTER_DIR to the Inter regular and bold TTF folder for matching fonts.


Fast Track Teamwork, classroom edition
Choose Skills, then Teamwork. A separate browser page loads the field without the code editor or Python runtime. It uses the Skills drone model, a 2D canvas projection and a 100 Hz flight simulation with a render target of 30 fps. The pilot camera walks along the 10 ft strip behind the goals. Observers look toward the goals from the loading side. AI teammates run locally with the same flight controls, switches, airflow and scoring as students. No account, AI service or microphone is needed.

Preflight and timer
Practice and 90 s matches open in preflight. Both clocks wait for Start timer. Pilots choose their own controls. In a room, guests mark ready and the host opens preflight. The host starts the clock once everyone has set up. Both clocks hold at 1:30 during 3, 2, 1. GO starts the 90 seconds. At 0:30 an amber banner and two beeps signal the final stretch. At 0:00 the score freezes and the results open. Mute timer sounds in Flight controls. No one flies or loads balls before the clock runs.
Speed cycles through S1 (30%), S2 (70%) and S3 (100%). Select Headless to keep the direction of forward travel aligned with the takeoff heading through turns. Select Quick Start to spin the motors on the mat. Raise the left stick or hold W when the clock starts. With Quick Start off, use Take off for an automatic climb.
Keyboard shortcuts are M for speed, H for Headless, Q for Quick Start and Enter for Start timer. Xbox uses the left stick click for speed, LB for Headless and RB for Start timer. CoDrone EDU uses a tap on L1 for speed, P for Headless and R1 for Start timer. Both controllers also support the Quick Start stick gesture.

Teamwork replay
Choose Watch replay in the results. The recording starts at GO. Pick Red or Blue for a pilot view. Select Map to compare both routes. Bright lines show the most recent five seconds. Larger displays also show a key plays list and altitude and speed graphs for the selected pilot. Use Jump to a play for scoring changes, gates, contact, crash outcomes and the 30-second warning. Scoring and contact events use the nearest recorded sample after the event.

Drag the timeline or skip five seconds with the arrow keys. Use Space to pause or play and Esc to return. Speeds include 0.25×, 0.5×, 1× and 2×. For a crash review, pick the hit, go back five seconds and play at half speed. In single-device play, choose Pause, then Review so far. Return to the pause menu and select Resume to continue from your original position.

Each browser keeps its latest finished Teamwork round in memory. Watch last replay appears in the lobby and on the Teamwork start page. The next finished round replaces it. Reloading or closing the tab erases it. No video or audio is recorded. The host samples at 10 Hz. Guests use available room updates, so a slow connection reduces detail. Playback moves between samples without affecting the score or controlling either drone.

Single Chromebook
Practice and Match both last 90 seconds. Practice opens the flight path immediately. Match opens it at 0:30. Choose AI crew to fly red with a blue teammate and two loaders. Choose AI loaders or Manual to switch between the two drones with X. Fly with T to take off, L to land, W and S for altitude, A and D for yaw and arrow keys for travel. Q followed by W starts manually. M cycles speed, H toggles headless steering, N enlarges the map. Open Keyboard for Xbox and CoDrone EDU input. Physical controller use depends on Chrome device permissions. Keep the physical drone off.
In Manual or a loader seat, use keys 1 to 4 or the numbered buttons to place balls. Move the slider to select another spot. A teal indicator means open and orange means occupied. Supply and open spots are shared. Balls start at rest. Four preloaded balls explain the initial four points.

Touch controls
Phones and tablets with a primary touch screen start in Touch mode. On a touchscreen Chromebook, open the input menu in the top bar and select Touch. Tap Take off. Drag the left stick vertically to change height or horizontally to turn. Drag the right stick to fly forward, backward or sideways. Use both sticks at once and lift either thumb to center its stick. For Quick Start, pull both sticks down and toward each other, then push the left stick up. Tap Land to finish. In a room, only pilot seats show the sticks.

Flying with AI
Use the goal buttons or keys 1–4 to choose a track for your teammate. Choose Auto or press 0 to let it balance the goals. Fly under 3.5 ft over a green loading strip on the far side. One loader serves tracks 1 and 2, the other serves 3 and 4. Each places at most one ball every two seconds while a drone is in its zone, subject to supply and space.
Approach a ground switch on track 1 or 3. Wait for the paddle to turn teal, then push the ball. To swap roles, hover directly over the paddle at 1–2 ft. Your teammate pushes. Leave the switch and your teammate resumes its prior goal.
In either mode, the AI switches to the flight path at 0:30, followed by a cube landing. Each round has a 50% chance of a clean route attempt. On the other route the pilot misses green. Only actual crossings and landings score. A separate 10% draw per round sends the AI drone into a fall and flip during ball play.
The following crash settings are simulator choices. A human pilot striking a solid obstacle or another drone hard enough to fall lands upright 80% of the time and flips 20% of the time. Contact speed into the surface triggers a fall at 3.15 ft/s, or 2.15 ft/s for vertical impacts. Gentle contacts still bounce. An upright drone may take off again with T. A flipped drone stays out until restart. This applies only to Teamwork.

Classroom rooms
One student chooses Create room. Other students on their own devices use the six-character code or the copied link and select Join room. Treat the code as private to your class. A visitor with the code could take an open seat. Choose a free seat before the round. Guests select Mark ready. The host chooses whether to fill open seats with AI, selects Open preflight, then uses Start timer when everyone is ready. Keep the host tab open. Two pilots and two loaders share the field. Include a human pilot. If AI fill is off, include a loader to add balls. Only pilots fly and only loaders place balls in a room. Once started, the timer continues while controls or instructions are open. If the host exits, the room ends. Return to the room between matches to switch roles.
PeerJS 1.5.5 is served from teamwork/peerjs.min.js with its MIT license. Online rooms use the public PeerJS service for signaling and WebRTC data channels for the game. No names, audio or camera streams are requested. Public signaling and peer connectivity depend on school network settings. Single-device play uses neither. The host simulates both drones and sends positions, controls status, ball counts, clock and score to guests. Inactive inputs return to neutral. Use an open room only with your own classmates.
The model approximates track bends, gate offsets, airflow, switches, contact and ball motion. It does not simulate referee decisions or fouls. Practice scoring follows section 5 of https://games.recf.org/adc/2.0. Check the event manual for competition decisions.

To rebuild, retain the PeerJS bundle and license under dist/flight-lab/teamwork/ and run python3 flight-lab/build.py. Run node flight-lab/team.test.cjs for scoring, crew, switch, crash, timing, replay and room tests.

Pick & Drop and activity tiles
The six activity previews use 720 x 300 in-game captures in dist/flight-lab/tiles. Each WebP filename matches its activity key in pick-ui.js.
Open #fields for Fast Track Teamwork and Skills, Swarm Lab, Pick & Drop Teamwork and Skills, Color routes, and the four training fields.
#pick-teamwork starts a 3-minute shared match with an AI teammate on the opposite platform. Choose A through F to practice or draw a random system before the countdown.
#pick-skills opens solo piloting and #pick-auto opens Python. Both use 90 seconds and System A. Choose a module and platform before entering. The mission panel shows the live points and the rules table from the supplied v1.2 manual. Lock after a valid landing and select Finish to record a whole-second stop time. In Python the equivalent signal is program completion after landing.
The new field uses a 14 ft square, 36 interior tiles, 20 orbit balls, 18 cargo pieces, 7 goals, 2 launch platforms and 4 tunnel rings. Positions were measured from the supplied 737-9525 STEP assembly. The virtual airframe is 220 mm wide by 190 mm long. The projected view, gravity, pickup assist, stacking, obstacle contact and computer teammate approximate the game. This is an independent practice environment. The simulation represents one load per active module. SG3 does not impose a competition limit.
For piloting, power on, then take off. G toggles the fitted module and F releases. Xbox uses LB/RB, the CoDrone uses up or R2 to engage and R1 to release. C cycles views. In Down view, center on a plate or ball, engage, descend slowly until attached and lift. White payloads match both colors. Land and lock for recovery. The first joint lock pauses Teamwork for up to a minute. Skills recovery uses match time.
Use drone.module.hold_payload() and drone.module.drop_payload() with either fitted module. drone.module.get_type() and drone.module.is_holding() report the module and hold setting. Flight Lab also accepts drone.set_magnet(boost), drone.set_magnet(off), drone.set_hook(hold) and drone.set_hook(drop). Use drone.sim_loaded() to test attachment. These controls run in the browser only. Compare https://api.vex.com/air/home/python/Module.html for the VEX AIR interface.
Test with node pick.test.cjs and node examples.test.cjs after python3 build.py.
