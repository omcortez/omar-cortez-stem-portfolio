"""Educational virtual CoDrone EDU interface for Owl Flight Lab.
Students' own source runs in a fresh browser worker. No hardware is opened.
"""
import sys, json, types, math, colorsys, random, builtins, traceback, enum
import time as _hosttime
import js
from pyodide.ffi import can_run_sync, run_sync

def _finite(v):
    v = float(v)
    if not math.isfinite(v):
        raise ValueError("Use a finite number.")
    return v

def _clip(v, low, high):
    return max(low, min(high, int(_finite(v))))

def _duration(v):
    if _finite(v) < 0:
        raise ValueError("Duration must be zero or greater.")
    return float(v)

_lane = None
def _send(op, *args):
    if _lane is not None:
        op, args = "member", (_lane, op, args)
    result = js.eduCommand(op, json.dumps(args, allow_nan=False))
    if js.eduPauseNeeded() and can_run_sync():
        run_sync(js.eduPause())
    if result.startswith("!"):
        raise RuntimeError(result[1:])
    return json.loads(result)

def _read(delay=.01):
    return _send("read", _duration(delay))

def _sleep(seconds):
    _send("wait", _duration(seconds))

# The virtual clock pauses in menus and is independent of graphics frame rate.
# Calls to time() alone must still progress in a busy-wait loop.
def _monotonic():
    return _send("clock")

time = types.ModuleType("time")
time.__dict__.update(vars(_hosttime))
_epoch = _hosttime.time()
time.sleep = sleep = _sleep
time.perf_counter = time.monotonic = _monotonic
time.perf_counter_ns = time.monotonic_ns = lambda: round(_monotonic()*1e9)
time.time = lambda: _epoch + _monotonic()
time.time_ns = lambda: round(time.time()*1e9)

class ModeFlight(enum.Enum):
    Ready=16
    Start=17
    TakeOff=18
    Flight=19
    Landing=20
    Flip=21
    Stop=32
    Accident=48
    Error=49
class ModeSystem(enum.Enum):
    Running=18
    Error=160
class ModeMovement(enum.Enum):
    Ready=1
    Hovering=2
    Moving=3
    ReturnHome=4
class ModeControlFlight(enum.Enum):
    Attitude=16
    Position=17
    Manual=18
    Rate=19
class Headless(enum.Enum):
    Headless=1
    Normal=2
class SensorOrientation(enum.Enum):
    Normal=1
    Reverse=2
class ColorCard(str, enum.Enum):
    Unknown="Unknown"
    White="white"
    Red="red"
    Yellow="yellow"
    Green="green"
    LightBlue="light blue"
    Blue="blue"
    Purple="purple"
    Black="black"
Card=enum.Enum("Card",{"None_":0,**{f.name+b.name:16*i+j for i,f in enumerate(ColorCard) for j,b in enumerate(ColorCard) if i*j}})
Note=enum.Enum("Note",{**{name+str(o):(o-1)*12+i for o in range(1,9)
    for i,name in enumerate("C CS D DS E F FS G GS A AS B".split())},"Mute":238,"Fin":255})
BuzzerScale=Note
DroneLEDMode=enum.Enum("DroneLEDMode",{v.title():v for v in ("blink","double_blink","dimming","fade_in","fade_out","rainbow")})
ControllerLEDMode=DroneLEDMode

def _value(v):
    return v.value if isinstance(v,enum.Enum) else v

def _length(n,unit):
    return round(n * {"mm":1000,"cm":100,"m":1,"ft":1/.3048,"in":1/.0254,"km":.001,"mi":1/1609.344}.get(str(unit).lower(),100),3)

def _meters(n,unit):
    if unit not in ("cm","m","ft","in","mm"):
        raise ValueError("Use cm, m, ft, in or mm for distance.")
    return _finite(n)/{"cm":100,"m":1,"ft":1/.3048,"in":1/.0254,"mm":1000}[unit]

def _tone(note):
    if isinstance(note, Note):
        return 0 if note.value>=96 else 440 * 2**((note.value-45)/12)
    return _clip(note,0,20000)

def _hsvl(rgb):
    r,g,b=[i/255 for i in rgb]
    h,s,v=colorsys.rgb_to_hsv(r,g,b)
    return [int(h*360),round(100*s),round(100*v),round(100*(max(r,g,b)+min(r,g,b))/2)]

# Flight Lab payload controls for the installed virtual module.
boost = BOOST = "boost"
off = OFF = "off"
hold = HOLD = "hold"
drop = DROP = "drop"

class DroneModuleType(enum.Enum):
    MAGNET = 0
    HOOK = 1

class _Module:
    def __init__(self, drone): self._drone = drone
    def hold_payload(self): self._drone._command("payload", True, -1)
    def drop_payload(self): self._drone._command("payload", False, -1)
    def is_holding(self): return self._drone._command("moduleState")[1]
    def get_type(self): return DroneModuleType(self._drone._command("moduleState")[0])
    type = get_type

class Drone:
    def __init__(self, *args, **kwargs):
        self.connected=False
        self.module = _Module(self)
        self.waypoint_data=[]
        self.init_press=101325
        self._palette_loaded=False
        self._mode=ModeControlFlight.Position
        self.reset_move()
    def open(self, portName=None):
        self.connected=True
        return True
    def pair(self, portname=None):
        return self.open(portname)
    connect=pair
    def close(self):
        self.connected=False
    disconnect=close
    def isOpen(self):
        return self.connected
    isConnected=isOpen
    def _command(self,cmd,*args):
        if not self.connected:
            raise RuntimeError("Call drone.pair() or drone.open() first.")
        return _send(cmd,*args)
    def takeoff(self):
        self._command("take")
    def land(self):
        self._command("land")
    def emergency_stop(self):
        self._command("stop")
    stop_motors=emergency_stop
    def hover(self,duration=.01):
        self._command("hover",_duration(duration))
    def reset_move(self,attempts=3):
        self._sticks=[0,0,0,0]
        if self.connected:
            self.hover(.01)
    reset_move_values=reset_move
    def set_roll(self,power): self._sticks[0]=_clip(power,-100,100)
    def set_pitch(self,power): self._sticks[1]=_clip(power,-100,100)
    def set_yaw(self,power): self._sticks[2]=_clip(power,-100,100)
    def set_throttle(self,power): self._sticks[3]=_clip(power,-100,100)
    def get_move_values(self): return self._sticks.copy()
    def print_move_values(self): print("Roll, pitch, yaw, throttle",*self._sticks)
    def move(self,duration=None):
        self._command("move",*self._sticks,.01 if duration is None else _duration(duration),duration is None)
    def sendControl(self,roll,pitch,yaw,throttle):
        self._command("move",*[_clip(v,-100,100) for v in (roll,pitch,yaw,throttle)],.01,True)
    def sendControlWhile(self,roll,pitch,yaw,throttle,timeMs):
        self._command("move",*[_clip(v,-100,100) for v in (roll,pitch,yaw,throttle)],_duration(timeMs)/1000,False)
    def go(self,direction,power=50,duration=1):
        d=direction.lower()
        axis,sign={"forward":(1,1),"backward":(1,-1),"left":(0,-1),"right":(0,1),"up":(3,1),"down":(3,-1)}[d]
        self._sticks=[0]*4
        self._sticks[axis]=sign*_clip(power,0,100)
        self.move(duration)
        self.hover(.8)
    def turn(self,power=50,seconds=None):
        self._command("move",0,0,_clip(power,-100,100),0,.01 if seconds is None else _duration(seconds),seconds is None)
        if seconds is not None: self.hover(.5)
    def turn_degree(self,degree=90,timeout=3,p_value=10):
        self._command("angle",_finite(degree),False,_duration(timeout),_finite(p_value))
    def turn_direction(self,degree=90,timeout=3,p_value=10):
        self._command("angle",_finite(degree),True,_duration(timeout),_finite(p_value))
    def turn_left(self,degree=90): self.turn_direction(min(abs(degree),360),4)
    def turn_right(self,degree=90): self.turn_direction(-min(abs(degree),360),4)
    def _distance(self,x,y,z,v,absolute=False):
        if _finite(v)<=0: raise ValueError("Speed must be positive in meters per second.")
        self._command("distance",_finite(x),_finite(y),_finite(z),min(2,v),absolute)
    def move_distance(self,positionX,positionY,positionZ,velocity):
        self._distance(positionX,positionY,positionZ,velocity)
    def move_forward(self,distance,units="cm",speed=.5): self._distance(_meters(distance,units),0,0,speed)
    def move_backward(self,distance,units="cm",speed=.5): self._distance(-_meters(distance,units),0,0,speed)
    def move_left(self,distance,units="cm",speed=.5): self._distance(0,_meters(distance,units),0,speed)
    def move_right(self,distance,units="cm",speed=.5): self._distance(0,-_meters(distance,units),0,speed)
    def move_upward(self,distance,units="cm",speed=.5): self._distance(0,0,_meters(distance,units),speed)
    def move_downward(self,distance,units="cm",speed=.5): self._distance(0,0,-_meters(distance,units),speed)
    def send_absolute_position(self,positionX,positionY,positionZ,velocity,heading,rotationalVelocity):
        self._distance(positionX,positionY,positionZ,velocity,True)
        if rotationalVelocity: self.turn_degree(heading)
    def sendControlPosition(self,positionX,positionY,positionZ,velocity,heading,rotationalVelocity):
        self.move_distance(positionX,positionY,positionZ,velocity)
        if rotationalVelocity: self.turn_direction(heading)
    def set_waypoint(self):
        self.waypoint_data.append(self.get_position_data()[1:])
    def goto_waypoint(self,waypoint,velocity):
        self._distance(*(self.waypoint_data[waypoint] if isinstance(waypoint,int) else waypoint),velocity,True)
    def reset_previous_land(self): self.previous_land=[0,0,0]
    def speed_change(self,speed_level=1): self._command("speed",_clip(speed_level,1,3))
    def headless_change(self,mode=Headless.Normal): self._command("headless",mode==Headless.Headless or mode is True)
    def control_change(self,mode=ModeControlFlight.Position):
        if mode!=ModeControlFlight.Position:
            raise NotImplementedError("Only position-stabilized flight is modeled.")
    def set_trim(self,roll,pitch): self._command("trim",_clip(roll,-100,100),_clip(pitch,-100,100))
    def reset_trim(self): self.set_trim(0,0)
    def get_trim(self): return self.get_trim_data()[1:3]
    def get_trim_data(self,delay=.08):
        d=_read(delay)
        return [d["t"],*d["trim"],0,0]
    def reset_sensor(self): self._command("zero")
    def reset_gyro(self): self._command("gyro")
    def detect_wall(self,distance=50): return self.get_front_range()<=distance
    def _wall(self,timeout,distance,avoid):
        end=time.monotonic()+timeout
        while time.monotonic()<end:
            front=self.get_front_range()
            if front>200 or (avoid and front>=distance): self.hover(.05)
            else:
                self.set_pitch(_clip((front-distance)*.9,-35,35))
                self.move(.06)
        self.hover(.2)
    def avoid_wall(self,timeout=2,distance=70): self._wall(timeout,distance,True)
    def keep_distance(self,timeout=2,distance=50): self._wall(timeout,distance,False)
    def percent_error(self, desired, current):
        return max(-100,min(100,current-desired))
    def flip(self,direction="back"):
        if direction not in ("front","back","left","right"):
            raise ValueError("Choose front, back, left or right.")
        if self.get_battery()<50:
            print("Flip unavailable below 50% battery.")
            self.controller_buzzer_sequence("warning")
            return
        self._command("flip",direction)
    def triangle(self,speed=60,seconds=1,direction=1):
        for lateral,forward in ((.5,.866),(.5,-.866),(-1,0)):
            self._command("move",lateral*direction*speed,forward*speed,0,0,_duration(seconds),False)
        self.hover(.2)
    def spiral(self,speed=50,seconds=5,direction=1):
        self._command("move",0,speed,-100*direction,-speed,_duration(seconds),False)
    def circle(self,speed=75,direction=1):
        self._command("move",0,speed,-speed*direction,0,5,False)
    def circle_turn(self,speed=30,seconds=1,direction=1):
        for k in range(20):
            a=math.tau*k/20
            self._command("move",direction*speed*math.sin(a),speed*math.cos(a),0,0,.2*_duration(seconds),False)
        self.hover(.2)
    def square(self,speed=60,seconds=1,direction=1):
        for d in ("forward","right" if direction==1 else "left","backward","left" if direction==1 else "right"):
            self.go(d,speed,seconds)
    def triangle_turn(self,speed=60,seconds=2,direction=1):
        for _ in range(3):
            self.go("forward",speed,seconds)
            self.turn_direction(-120*direction)
    def sway(self,speed=30,seconds=2,direction=1):
        for side in (1,-1,1): self.go("right" if direction*side>0 else "left",speed,seconds/2 if side==1 else seconds)

    def get_range_data(self,delay=.01):
        d=_read(delay)
        return [d["t"],round(10*d["front"],1),round(10*d["height"],1)]
    def get_front_range(self,unit="cm"):
        v=_read()["front"]
        return v if v==999 else _length(v/100,unit)
    def get_bottom_range(self,unit="cm"):
        v=_read()["height"]
        return v if v==999.99 else _length(v/100,unit)
    get_height=get_bottom_range
    def convert_meter(self,meter,conversion="cm"): return _length(meter,conversion)
    def convert_millimeter(self,millimeter,conversion="cm"): return _length(millimeter/1000,conversion)
    def get_position_data(self,delay=.01):
        d=_read(delay)
        return [d["t"],d["x"],d["y"],d["z"]]
    def get_pos_x(self,unit="cm"): return _length(_read()["x"],unit)
    def get_pos_y(self,unit="cm"): return _length(_read()["y"],unit)
    def get_pos_z(self,unit="cm"): return _length(_read()["z"],unit)
    def get_flow_data(self,delay=.01):
        d=_read(delay)
        return [d["t"],*d["flow"]]
    def get_flow_velocity_x(self,unit="cm"): return _length(_read()["flow"][0],unit)
    def get_flow_velocity_y(self,unit="cm"): return _length(_read()["flow"][1],unit)
    get_flow_x=get_flow_velocity_x
    get_flow_y=get_flow_velocity_y
    def get_altitude_data(self,delay=.01):
        d=_read(delay)
        return [d["t"],d["temp"],d["pressure"],d["elevation"],d["height"]/100]
    def get_pressure(self,unit="Pa"):
        return round(_read()["pressure"]/{"pa":1,"kpa":1000,"mb":100,"inhg":3386.39,"torr":133.322,"atm":101325}.get(unit.lower(),1),2)
    def get_elevation(self,unit="m"): return _length(_read()["elevation"],unit)
    def get_drone_temperature(self,unit="C"):
        c=_read()["temp"]
        return round(c*1.8+32 if unit.lower().startswith("f") else c+273.15 if unit.lower().startswith("k") else c,2)
    get_temperature=get_drone_temperature
    def set_initial_pressure(self): self.init_press=self.get_pressure()
    def height_from_pressure(self,b=0,m=9.34): return round((self.init_press-self.get_pressure()+b)*m,2)
    def get_motion_data(self,delay=.01):
        d=_read(delay)
        return [d["t"],*d["accel"],*d["gyro"],*d["angles"]]
    def get_raw_motion_data(self,delay=.01):
        d=_read(delay)
        return [d["t"],*[round(v*2048/98.1) for v in d["accel"]],*[round(v*16.4) for v in d["gyro"]]]
    def get_accel_x(self): return _read()["accel"][0]
    def get_accel_y(self): return _read()["accel"][1]
    def get_accel_z(self): return _read()["accel"][2]
    get_x_accel=get_accel_x
    get_y_accel=get_accel_y
    get_z_accel=get_accel_z
    def get_angular_speed_x(self): return _read()["gyro"][0]
    def get_angular_speed_y(self): return _read()["gyro"][1]
    def get_angular_speed_z(self): return _read()["gyro"][2]
    get_x_gyro=get_angular_speed_x
    get_y_gyro=get_angular_speed_y
    get_z_gyro=get_angular_speed_z
    def get_angle_x(self): return _read()["angles"][0]
    def get_angle_y(self): return _read()["angles"][1]
    def get_angle_z(self): return _read()["angles"][2]
    get_x_angle=get_angle_x
    get_y_angle=get_angle_y
    get_z_angle=get_angle_z
    def get_state_data(self,delay=.01):
        d=_read(delay)
        f={"ready":ModeFlight.Ready,"locked":ModeFlight.Stop,"lifting":ModeFlight.TakeOff,"flying":ModeFlight.Flight,"landing":ModeFlight.Landing}[d["stage"]]
        moving=math.hypot(*d["flow"],d["vz"])>.04 or abs(d["gyro"][2])>2
        m=ModeMovement.Ready if d["stage"] in ("ready","locked") else ModeMovement.Moving if moving else ModeMovement.Hovering
        return [d["t"],ModeSystem.Running,f,self._mode,Headless.Headless if d["headless"] else Headless.Normal,SensorOrientation.Normal,d["battery"],m,d["speed"]]
    def get_system_state(self): return self.get_state_data()[1]
    def get_flight_state(self): return self.get_state_data()[2]
    def get_movement_state(self): return self.get_state_data()[7]
    def get_control_speed(self): return self.get_state_data()[8]
    def get_battery(self): return _read()["battery"]
    def get_count_data(self,delay=.05):
        d=_read(delay)
        return [d["t"],d["time"],d["launches"],d["landings"],d["hits"]]
    def get_flight_time(self): return self.get_count_data()[1]
    def get_takeoff_count(self): return self.get_count_data()[2]
    def get_landing_count(self): return self.get_count_data()[3]
    def get_accident_count(self): return self.get_count_data()[4]
    def get_error_data(self,delay=.2,print_error=True): return [_read(delay)["t"],0,0]
    def get_sensor_data(self,delay=.01):
        return self.get_altitude_data(delay)+self.get_motion_data(delay)+self.get_position_data(delay)+self.get_range_data(delay)+self.get_state_data(delay)
    def get_color_data(self,delay=.01):
        return self._color_data(delay,3)
    def _color_data(self,delay,mask):
        d=_send("read",_duration(delay),mask)
        a,b=[ColorCard(n) for n in d["colors"]]
        return [d["t"],*_hsvl(d["rgb"][0]),*_hsvl(d["rgb"][1]),a,b,
            Card.__members__.get(a.name+b.name,Card.None_),*d["rgb"][0],*d["rgb"][1]]
    def get_colors(self,kind="name"):
        return self._colors(kind,3)
    def _colors(self,kind,mask):
        raw=self._color_data(.01,mask)
        kind=kind.lower()
        if kind=="name": return [raw[9].value,raw[10].value]
        if kind=="rgb": return [raw[12:15],raw[15:18]]
        if kind=="hsv": return [raw[1:4],raw[5:8]]
        if kind=="hsl": return [raw[1:3]+[raw[4]],raw[5:7]+[raw[8]]]
        raise ValueError("Use name, rgb, hsv or hsl.")
    def load_color_data(self,dataset=None,show_graph=False):
        if dataset is not None or show_graph:
            raise NotImplementedError("This simulator uses the built-in launch tiles only.")
        self._palette_loaded=True
    load_color_data_without_print=load_color_data
    load_classifier=load_color_data
    def detect_colors(self,color_data):
        if not self._palette_loaded:
            raise RuntimeError("Call drone.load_color_data() before detecting colors.")
        return [_value(color_data[i]) for i in (9,10)]
    predict_colors=detect_colors
    def reset_classifier(self): self._palette_loaded=False
    def get_front_color(self,kind="name"): return self._colors(kind,1)[0]
    def get_back_color(self,kind="name"): return self._colors(kind,2)[1]
    def get_joystick_data(self,delay=.01):
        d=_read(delay)
        a,b,c,e=[round(v*100) for v in d["sticks"]]
        def stick(x,y):
            direction=("Up" if y>0 else "Down") if abs(y)>abs(x) else ("Right" if x>0 else "Left") if x else "Center"
            return [x,y,direction,"In" if x or y else "Stay"]
        return [d["t"],*stick(a,b),*stick(c,e)]
    def get_left_joystick_x(self): return self.get_joystick_data()[1]
    def get_left_joystick_y(self): return self.get_joystick_data()[2]
    def get_right_joystick_x(self): return self.get_joystick_data()[5]
    def get_right_joystick_y(self): return self.get_joystick_data()[6]
    def get_button_data(self):
        d=_read()
        return [d["t"],d["buttons"],"Down" if d["buttons"] else "None_"]
    def _light(self,idx,r,g,b,level=100,mode="solid",speed=5):
        self._command("led",idx,*[_clip(v,0,255) for v in (r,g,b)],_clip(level,0,100),str(_value(mode)).lower(),_clip(speed,1,10))
    def set_drone_LED(self,r,g,b,brightness): self._light(0,r,g,b,brightness)
    def set_controller_LED(self,r,g,b,brightness): self._light(1,r,g,b,brightness)
    def set_drone_LED_mode(self,r,g,b,mode,speed): self._light(0,r,g,b,100,mode,speed)
    def set_controller_LED_mode(self,r,g,b,mode,speed): self._light(1,r,g,b,100,mode,speed)
    def drone_LED_off(self): self._light(0,0,0,0,0)
    def controller_LED_off(self): self._light(1,0,0,0,0)
    def start_drone_buzzer(self,note): self._command("tone",0,_tone(note))
    def start_controller_buzzer(self,note): self._command("tone",1,_tone(note))
    def stop_drone_buzzer(self): self._command("tone",0,0)
    def stop_controller_buzzer(self): self._command("tone",1,0)
    def _buzz(self,idx,note,duration):
        self._command("tone",idx,_tone(note))
        _sleep(_duration(duration)/1000)
        self._command("tone",idx,0)
    def drone_buzzer(self,note,duration): self._buzz(0,note,duration)
    def controller_buzzer(self,note,duration): self._buzz(1,note,duration)
    def _sequence(self,idx,kind):
        tones={"success":[(1600,120),(2200,120)],"warning":[(800,120),(800,120),(800,220)],"error":[(150,180)]*3}
        for hz,ms in tones[kind]:
            self._buzz(idx,hz,ms)
            _sleep(.055)
    def drone_buzzer_sequence(self,kind): self._sequence(0,kind)
    def controller_buzzer_sequence(self,kind): self._sequence(1,kind)
    def ping(self,r=None,g=None,b=None):
        self.set_drone_LED(255 if r is None else r,255 if g is None else g,255 if b is None else b,100)
        self.drone_buzzer(880,120)
    # Owl-only helpers for the classroom's payload, camera and preflight lessons.
    def sim_camera(self,name): self._command("camera",["chase","front","down","wide","pilot"].index(name.lower()))
    def sim_check_map(self): self._command("map")
    def sim_lock(self): self._command("action","lock")
    def sim_power(self): self._command("action","power")
    def sim_module(self,name): self._command("action",{"magnet":"magnet","hook":"motor"}[name])
    def _set_payload(self, value, module):
        key = str(_value(value)).strip().lower()
        if key in ("on", "boost", "hold", "down", "lower", "true", "1"):
            return self._command("payload", True, module)
        if key in ("off", "drop", "up", "raise", "release", "false", "0"):
            return self._command("payload", False, module)
        raise ValueError("Use boost or off for the magnet, hold or drop for the hook.")
    def set_magnet(self, state): self._set_payload(state, 0)
    def set_hook(self, state): self._set_payload(state, 1)
    def sim_hook(self): self._command("action","hook")
    def sim_drop(self): self._command("action","drop")
    def sim_loaded(self): return _read()["load"]
    def sim_finish(self): self._command("finish")

for i,name in enumerate("l1 l2 r1 r2 h power up_arrow left_arrow right_arrow down_arrow s p".split()):
    setattr(Drone,name+"_pressed",lambda self,bit=1<<i: bool(self.get_button_data()[1]&bit))
_api=types.ModuleType("codrone_edu.drone")
_api.__dict__.update({k:globals()[k] for k in "Drone Note BuzzerScale ColorCard Card DroneLEDMode ControllerLEDMode ModeFlight ModeSystem ModeMovement ModeControlFlight Headless SensorOrientation sleep time random DroneModuleType boost off hold drop BOOST OFF HOLD DROP".split()})
_edu=types.ModuleType("codrone_edu")
_edu.__path__=[]
_edu.drone=_edu.protocol=_edu.system=_api
_edu.Drone=Drone
sys.modules["codrone_edu"]=_edu
for name in ("drone","protocol","system"):
    sys.modules["codrone_edu."+name]=_api

def _flight_import(name,*args,**kwargs):
    if name=="time": return time
    return builtins.__import__(name,*args,**kwargs)

# Isolate the simulator clock from CPython and the worker's own event loop.
_student_builtins={**vars(builtins),"__import__":_flight_import}
_pid=types.ModuleType("simple_pid")
_pid.__dict__["__builtins__"]=_student_builtins
exec(compile(str(js.eduPID),"simple_pid/pid.py","exec"),_pid.__dict__)
sys.modules["simple_pid"]=sys.modules["simple_pid.pid"]=_pid
_pid.pid=_pid
def _run_flight(source):
    scope={"__builtins__":_student_builtins,"__name__":"__main__","__file__":"main.py"}
    try:
        exec(compile(source,"main.py","exec"),scope)
    except BaseException as exc:
        tb=traceback.extract_tb(exc.__traceback__)
        where=next((e.lineno for e in reversed(tb) if e.filename=="main.py"),getattr(exc,"lineno",None))
        msg=type(exc).__name__+" "+str(exc)
        if isinstance(exc,AttributeError) and "Drone" in str(exc):
            msg+=". Check the spelling or open the command guide for supported methods."
        return json.dumps({"error":msg[:800],"line":where})
    return "{}"
