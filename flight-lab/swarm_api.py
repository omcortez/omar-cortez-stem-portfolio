"""Virtual classroom swarm for Owl Flight Lab. Uses the existing Drone implementation."""

class Sequence:
    def __init__(self, index):
        self.index = index
        self._commands = []
    def add(self, method_name, *args, **kwargs):
        self._commands.append([method_name, args, kwargs])
    def get_sequence(self):
        return {self.index: self._commands}
    def print(self, format="raw"):
        _print_flight_plan(self.get_sequence(), format)

def _print_flight_plan(plan, format):
    if format == "raw":
        print(plan)
    else:
        for i, steps in plan.items():
            print(f"Drone {i}", *[name + str(a) + (str(k) if k else "") for name,a,k in steps])

class Sync:
    def __init__(self, *sequences):
        self._plan = {}
        for item in sequences:
            self.add(item)
    def add(self, sequence_obj):
        if not isinstance(sequence_obj, Sequence):
            raise TypeError("Pass a Sequence to Sync.add().")
        for i, commands in sequence_obj.get_sequence().items():
            self._plan.setdefault(i, []).extend(commands)
    def get_sync(self):
        return self._plan
    def get_size(self):
        return len(self._plan)
    def get_max_num_steps(self):
        return max(map(len, self._plan.values()), default=0)
    def print(self, format="raw"):
        _print_flight_plan(self._plan, format)

class _Member:
    def __init__(self, index):
        self.index = index
        self._drone = Drone()
        self._drone.pair()
    def __getattr__(self, name):
        if name.startswith("_") or not callable(getattr(Drone, name, None)):
            raise AttributeError(f"Unknown Drone function {name!r}. Check the Guide.")
        def invoke(*args, **kwargs):
            global _lane
            before, _lane = _lane, self.index
            try:
                return getattr(self._drone, name)(*args, **kwargs)
            finally:
                _lane = before
        return invoke

def _together(members, action):
    _send("beginFleet")
    try:
        return [action(member) for member in members]
    finally:
        _send("endFleet")

class SwarmFragment:
    def __init__(self, members):
        self._members = members
    def _check(self):
        if not self._members:
            raise RuntimeError("Call swarm.connect() first or check your drone selection.")
    def __len__(self):
        return len(self._members)
    def _member(self, index):
        self._check()
        if not isinstance(index, int) or not 0 <= index < len(self):
            raise IndexError(f"Drone {index} is outside the selected group. Use 0 to {len(self)-1}.")
        return self._members[index]
    def __getitem__(self, key):
        group = self._members[key] if isinstance(key, slice) else [self._member(key)]
        return SwarmFragment(group)
    def __getattr__(self, name):
        if name.startswith("_") or not callable(getattr(Drone, name, None)):
            raise AttributeError(f"Unknown Swarm function {name!r}. Check the Guide.")
        return lambda *a, **kw: self.all_drones(name, *a, **kw)
    def get_drones(self):
        return self._members.copy()
    def all_drones(self, method_name, *args, **kwargs):
        self._check()
        return _together(self._members, lambda d: getattr(d, method_name)(*args, **kwargs))
    def run_drone(self, index, method_name, *args, **kwargs):
        return getattr(self._member(index), method_name)(*args, **kwargs)
    one_drone = run_drone

class Swarm(SwarmFragment):
    # A classroom Run starts immediately, with white LEDs unless explicitly requested.
    def __init__(self, enable_color=False, enable_print=True, enable_pause=False):
        super().__init__([])
        self._color, self._print, self._pause = enable_color, enable_print, enable_pause
    def connect(self):
        if not js.swarmMode:
            raise RuntimeError("Open Swarm Lab and choose 2 to 10 drones before connecting.")
        self._members = [_Member(i) for i in range(_send("fleetSize"))]
        if self._color:
            colors = [(255,46,46),(40,120,255),(255,140,0),(255,240,0),(0,255,90),
                      (50,226,255),(171,70,255),(255,75,171),(255,255,255),(50,255,189)]
            def assign(d):
                d.set_drone_LED(*colors[d.index], 100)
                d.set_controller_LED(*colors[d.index], 100)
            _together(self._members, assign)
        if self._print:
            self.print()
        if self._pause:
            _send("fleetPause")
    def print(self, format="raw"):
        print(f"{len(self)} drones", [d.index for d in self._members])
    def disconnect(self):
        for d in self._members:
            d.close()
        self._members = []
    close = disconnect
    def run(self, sync_obj, type="parallel", delay=None, order=None):
        self._check()
        if not isinstance(sync_obj, Sync):
            raise TypeError("swarm.run() needs a Sync object.")
        plan = sync_obj.get_sync()
        count = sync_obj.get_max_num_steps()
        members = [self._member(i) for i in sorted(plan)]
        if type == "parallel":
            def fly(d):
                results = []
                for name, args, kw in plan[d.index]:
                    results.append(getattr(d, name)(*args, **kw))
                d.reset_move_values()
                return results + [None] * (count-len(results))
            columns = _together(members, fly)
            return [list(row) for row in zip(*columns)]
        if type != "sequential":
            raise ValueError('Choose type="parallel" or type="sequential".')
        wait = 0 if delay is None else _duration(delay)
        rows = []
        if order is not None and len(order) > count:
            raise ValueError("Use one order list per step.")
        for step in range(count):
            indices = sorted(plan) if order is None or step >= len(order) else order[step]
            if sorted(indices) != sorted(plan):
                raise ValueError("Include every scheduled drone once in each order list.")
            row = []
            for i in indices:
                if step < len(plan[i]):
                    name, args, kw = plan[i][step]
                    row.append(self.run_drone(i, name, *args, **kw))
                else:
                    self.run_drone(i, "reset_move_values")
                    row.append(None)
                if wait:
                    sleep(wait)
            rows.append(row)
        return rows
    # Simulator-only launch placement and stage coordinates, in centimeters.
    def sim_positions(self):
        self._check()
        return _send("fleetPosition")
    def sim_formation(self, pads):
        self._check()
        _send("placeFleet", list(pads))
    def sim_place(self, index, x, y):
        self._member(index)
        pads = [p[:2] for p in self.sim_positions()]
        pads[index] = [_finite(x), _finite(y)]
        self.sim_formation(pads)

_swarm = types.ModuleType("codrone_edu.swarm")
_swarm.__dict__.update({k:v for k,v in vars(_api).items() if not k.startswith("_")})
_swarm.Swarm, _swarm.Sequence, _swarm.Sync, _swarm.SwarmFragment = Swarm, Sequence, Sync, SwarmFragment
sys.modules["codrone_edu.swarm"] = _edu.swarm = _swarm
