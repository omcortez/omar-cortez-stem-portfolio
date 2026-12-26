// Programs scale with the number of simulated drones. Only the placement example uses simulator extensions.
const swarmSnippets=[
 ["First formation",`swarm.takeoff()
swarm.hover(1)

# Give every other drone a blue light.
for i in range(0, n, 2):
    swarm.run_drone(i, "set_drone_LED",
                    20, 150, 255, 100)

swarm.move_forward(60, "cm", 0.5)
swarm.hover(1)
swarm.land()`],
 ["White lights",`swarm.takeoff()
swarm.hover(3)
print("Height (cm)", swarm.get_height())
swarm.land()`],
 ["Color ripple",`swarm.takeoff()
for rgb in [(255, 36, 88), (20, 245, 195),
            (120, 75, 255), (255, 255, 255)]:
    for i in range(n):
        swarm.run_drone(i, "set_drone_LED",
                        *rgb, 100)
        time.sleep(0.25)
    swarm.hover(0.5)
swarm.land()`],
 ["Parallel wave",`show = Sync()
for i in range(n):
    part = Sequence(i)
    part.add("hover", 0.35 * i)
    part.add("set_drone_LED", 255, 95, 20, 100)
    part.add("move_upward", 50)
    part.add("set_drone_LED", 0, 225, 240, 100)
    part.add("move_downward", 50)
    show.add(part)

swarm.takeoff()
swarm.run(show)
swarm.land()`],
 ["Sequential LEDs",`show = Sync()
for i in range(n):
    part = Sequence(i)
    part.add("set_drone_LED", 255, 0, 110, 100)
    part.add("set_drone_LED", 20, 190, 255, 100)
    show.add(part)

first = list(range(n))
swarm.takeoff()
swarm.run(show, type="sequential", delay=0.4,
          order=[first, first[::-1]])
swarm.hover(1)
swarm.land()`],
 ["Staircase",`# Z in meters from each drone's own pad.
show = Sync()
for i in range(n):
    part = Sequence(i)
    part.add("send_absolute_position",
             0, 0, 0.65 + i * 0.18, 0.6, 0, 0)
    part.add("get_pos_z", "cm")
    show.add(part)
swarm.takeoff()
print("Z (cm)", swarm.run(show)[1])
swarm.hover(2)
swarm.land()`],
 ["Place with Python",`# Owl simulator only. X forward, Y left, cm.
pads = []
for i in range(n):
    x = 70 if i % 2 == 0 else -70
    y = (n - 1) * 50 - i * 100
    pads.append((x, y))
swarm.sim_formation(pads)
print("Pads", swarm.sim_positions())
time.sleep(1)
swarm.takeoff()
swarm.hover(2)
swarm.land()`],
 ["Two teams",`swarm.takeoff()
swarm[::2].set_drone_LED(255, 55, 0, 100)
swarm[1::2].set_drone_LED(0, 210, 190, 100)
swarm[::2].move_upward(50)
swarm[1::2].turn_right(90)
print(swarm.get_angle_z())
swarm.hover(2)
swarm.land()`],
 ["Blank swarm",`# Add your flight commands here.
`]
];
function swarmSample(i){
 return `from codrone_edu.swarm import *
import time

swarm = Swarm(enable_color=False,
              enable_pause=False)
swarm.connect()
n = len(swarm.get_drones())

`+swarmSnippets[i][1]+"\n\nswarm.disconnect()\n"
}
