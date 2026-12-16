"""All tunable parameters in one place.

Every default below is an ASSUMPTION chosen to make the scaffold run. None is measured in Hyderabad
or anywhere else. Change them, do not cite them. See sim/README.md section "Parameters".
"""
from dataclasses import dataclass, field, asdict

BANNER = "SIMULATED, UNVALIDATED, ASSUMED PARAMETERS"


@dataclass
class Mix:
    """Vehicle-type shares (must sum to 1). ASSUMED illustrative placeholders, NOT Hyderabad data."""
    two_wheeler: float = 0.55
    auto: float = 0.10
    car: float = 0.28
    bus: float = 0.07

    def normalised(self):
        s = self.two_wheeler + self.auto + self.car + self.bus
        return {k: v / s for k, v in asdict(self).items()}


@dataclass
class Alert:
    """Alert model (RQ3). ASSUMED."""
    response_rate: float = 0.0        # r: P(driver is alerted AND moves left/slows). 0 = no alert scenario
    tta_min: float = 30.0             # s, alert window start (alert_message_spec.md case 3: TTA 30-60 s)
    tta_max: float = 60.0             # s, alert window end
    v_pred_floor: float = 8.33        # m/s (30 km/h), ASSUMED ambulance speed used to turn gap into TTA
    reaction_delay: float = 2.0       # s, ASSUMED default (no Indian measurement)
    slow_factor: float = 0.5          # fraction of current speed kept while yielding, ASSUMED
    slow_floor: float = 2.0           # m/s minimum capped speed while yielding, ASSUMED
    hold_max: float = 30.0            # s, max time a yielding vehicle holds, ASSUMED
    gridlock_speed: float = 1.39      # m/s (5 km/h) -> spec case 4 'speed under 5 km/h for 10 s'
    gridlock_window: float = 10.0     # s
    stay_if_gridlock: bool = True     # spec case 4: stay put in gridlock, response has no effect
    lateral_margin: float = 0.1       # m kept from the left edge of the road


@dataclass
class Preempt:
    """Signal preemption (RQ3). ASSUMED."""
    enabled: bool = False
    horizon: float = 15.0             # s: act when ambulance is this many seconds from the stop line
    v_floor: float = 5.0              # m/s floor for the time-to-stop-line estimate
    early_green: bool = False         # False = green EXTENSION only (task spec); True = also call green
    hold_step: float = 5.0            # s, green re-armed every step while ambulance is inside horizon


@dataclass
class Traffic:
    """Demand. ASSUMED levels, labelled low/medium/high; the real corridor flow is UNKNOWN."""
    level: str = "medium"
    main_veh_per_h: dict = field(default_factory=lambda: {"low": 1500, "medium": 3000, "high": 4500})
    cross_ratio: float = 0.25         # cross-street flow per junction approach as fraction of main flow, ASSUMED
    turnoff_share: float = 0.10       # share of main-flow vehicles leaving at each junction (synthetic net)
    mix: Mix = field(default_factory=Mix)


@dataclass
class Run:
    seed: int = 1
    step: float = 0.5                 # s
    lateral_resolution: float = 0.8   # m, SUMO sublane model
    warmup: float = 400.0             # s before the ambulance is dispatched
    window: float = 1200.0            # s of ambulance run allowed (cut-off => censored)
    amb_speed_factor: float = 1.3     # ambulance may exceed the limit, ASSUMED
    amb_decel_cap: bool = True
