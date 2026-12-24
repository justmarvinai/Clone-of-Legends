"""How Eclipse moves: almost not at all, and then the whole sky."""

import math

import numpy as np

from forge.body import wave
from forge.rig import Clip, axis_angle, ease, keys
from forge.shapes import turn

from .beasts import Feet, drag

FEET = Feet(0.13, L=(0.04, 0.28, 1), R=(0.04, -0.28, 1))
LOOK = np.array([0.8, 0.0, 0.6])
FANS = 9


def wing(p, side, lift=0.0, sweep=0.0, spread=0.0, curl=0.0, ripple=0.0, t=0.0):
    """One wing. lift: up, sweep: forward, spread: feathers away from the body, curl: tips forward. Degrees."""
    y = 1 if side == "L" else -1
    p.rot("arm" + side, x=lift * 0.6 * y, z=-sweep * 0.55 * y).rot("fore" + side, x=lift * 0.4 * y, z=-sweep * 0.45 * y).rot("hand" + side, z=-sweep * 0.3 * y, x=lift * 0.15 * y)
    for i in range(FANS):
        k = i / (FANS - 1)
        flutter = ripple * wave(t, 1, 0.13 * i)
        p.rot(f"fan{i}{side}", x=(spread * (0.75 + 0.25 * k) + flutter) * y, y=-curl * (0.2 + 0.8 * k))


def wings(p, *args, **more):
    wing(p, "L", *args, **more)
    wing(p, "R", *args, **more)


def ring(p, angle, wobble=0.0):
    """The corona turns behind the face. It looks the same after every 120 degrees."""
    i = p.skeleton.index("corona")
    p.turns[i] = p.turns[i] @ turn(y=wobble) @ axis_angle(LOOK, math.radians(angle))


def idle(p, t):
    b = wave(t)
    p.move("hips", z=-0.015 + 0.012 * b).rot("chest", y=1.6 * b).rot("neck", y=-1.5 * b, z=5 * wave(t, 1, 0.2)).rot("head", z=7 * wave(t, 1, 0.15), x=5 * wave(t, 1, 0.4))
    wings(p, 3 * b, 2 * wave(t, 1, 0.8), 4 + 2.5 * wave(t, 1, 0.9), 0, 1.6, t)
    p.rot("tail", z=5 * wave(t, 1, 0.3))
    ring(p, 120 * t)
    FEET.stand(p, L=(0.05,), R=(-0.04,))


def run(p, t):
    """Glides just above the ground. The feet hang and never touch it."""
    beat = wave(t)
    after = wave(t, 1, -0.16)
    p.move("hips", z=0.26 - 0.07 * beat, x=0.02).rot("hips", y=20 + 2 * beat, x=2 * wave(t, 1, 0.3)).rot("chest", y=6 - 3 * beat).rot("neck", y=-12 + 2 * beat).rot("head", y=-10)
    wings(p, 4 + 24 * beat, -22 - 6 * after, 34 + 20 * after, -26, 2, t)
    p.rot("tail", y=-16 + 5 * after)
    for s, y in (("L", 1), ("R", -1)):
        p.rot("leg" + s, y=26 + 4 * after).rot("shin" + s, y=34 + 5 * after).rot("foot" + s, y=24)
    ring(p, 120 * t)


def attack(p, t):
    """Draws the head back into the ruff and throws the light of the ring forward."""
    back = float(keys(t, (0, 0), (0.36, 1), (0.47, 0), (1, 0)))
    push = float(keys(t, (0.36, 0), (0.47, 1), (0.66, 0.6), (1, 0)))
    p.move("hips", z=-0.015 - 0.05 * back, x=-0.07 * back + 0.1 * push).rot("hips", y=-7 * back + 9 * push).rot("chest", y=-9 * back + 11 * push)
    p.rot("neck", y=-20 * back + 22 * push).rot("head", y=14 * back - 16 * push)
    wings(p, 12 * back - 8 * push, -22 * back + 14 * push, 4 + 14 * back + 4 * push, -8 * back + 10 * push)
    p.rot("tail", y=8 * back - 12 * push)
    ring(p, 240 * ease(t / 0.6) + 120 * t, 0)
    FEET.stand(p, L=(0.05,), R=(-0.04,))


def sweep(p, t):
    """castQ: opens both wings as wide as they go and beats them together in front."""
    wide = float(keys(t, (0, 0), (0.4, 1), (0.5, 0.95), (0.6, 0), (1, 0)))
    clap = float(keys(t, (0.49, 0), (0.6, 1), (0.76, 0.85), (1, 0)))
    p.move("hips", z=-0.015 + 0.07 * wide - 0.09 * clap, x=-0.1 * wide + 0.12 * clap).rot("hips", y=-14 * wide + 12 * clap).rot("chest", y=-14 * wide + 14 * clap)
    p.rot("neck", y=8 * wide - 10 * clap).rot("head", y=10 * wide - 12 * clap)
    wings(p, 34 * wide - 20 * clap, -46 * wide + 74 * clap, 4 + 44 * wide + 14 * clap, -24 * wide + 34 * clap)
    p.rot("tail", y=16 * wide - 14 * clap)
    ring(p, 120 * t)
    FEET.stand(p, L=(0.12, 0.03), R=(-0.06, -0.03))


def gaze(p, t):
    """castW: rises, spreads the night behind itself and stares. The beam leaves the ring until the head sinks again."""
    up = float(keys(t, (0, 0), (0.34, 1), (0.8, 1), (1, 0)))
    stare = float(keys(t, (0.3, 0), (0.4, 1), (0.8, 1), (0.9, 0)))
    shake = stare * wave(t, 22)
    p.move("hips", z=-0.015 + 0.09 * up, x=-0.05 * up - 0.03 * stare).rot("hips", y=-10 * up).rot("chest", y=-8 * up + 7 * stare, z=0.5 * shake)
    p.rot("neck", y=-6 * up + 12 * stare).rot("head", y=-12 * up + 32 * stare, z=0.6 * shake)
    wings(p, 30 * up, -34 * up - 4 * stare, 4 + 40 * up, -22 * up, 1.8 * stare, t * 6)
    p.rot("tail", y=10 * up)
    ring(p, 720 * ease((t - 0.1) / 0.8), 0)
    FEET.stand(p, L=(0.1, 0.03), R=(-0.08, -0.03))


def death(p, t):
    """The wings lose the wind, the night runs out over the ground, and the ring rolls off its face."""
    rear = float(keys(t, (0, 0), (0.2, 1), (0.34, 0), (1, 0)))
    fall = min(1.0, max(0.0, (t - 0.2) / 0.36))
    fall = fall * fall
    p.move("hips", z=0.05 * rear - 0.3 * fall, x=-0.06 * rear + 0.06 * fall).rot("hips", y=-14 * rear + 20 * fall, x=5 * fall).rot("chest", y=-8 * rear + 26 * fall)
    p.rot("neck", y=-14 * rear + 34 * fall, z=10 * fall).rot("head", y=-10 * rear + 6 * fall, x=14 * fall)
    p.move("eyes", x=-0.1 * ease((t - 0.45) / 0.2), z=-0.07 * ease((t - 0.45) / 0.2))
    wings(p, 26 * rear - 58 * fall, -20 * rear - 4 * fall, 4 + 34 * rear + 88 * fall, -12 * rear)
    p.rot("tail", y=-26 * fall)
    FEET.stand(p, L=(0.1, 0.05 * fall), R=(-0.08, -0.05 * fall))
    loose = min(1.0, max(0.0, (t - 0.46) / 0.3))
    if loose > 0:
        r, at = p.world("corona")
        ground = np.array([1.12, 0.12, 0.045])
        k = loose * loose
        lie = turn(y=math.degrees(math.acos(LOOK[2])) * -1, x=0)
        mixed = r * (1 - ease(loose)) + lie * ease(loose)
        u, _, v = np.linalg.svd(mixed)
        rattle = max(0.0, (t - 0.76) / 0.24)
        drag(p, "corona", at * (1 - ease(loose)) + ground * ease(loose) + (0, 0, 0.25 * math.sin(math.pi * loose) * (1 - k)), turn(x=5 * math.sin(rattle * 14) * (1 - rattle) ** 2 * (rattle > 0)) @ u @ v)


def clips():
    return [
        Clip("idle", 5.0, idle, loop=True, rate=12),
        Clip("run", 1.5, run, loop=True, rate=20),
        Clip("attack", 1.3, attack, marks={"hit": 0.62}, rate=20),
        Clip("castQ", 1.6, sweep, marks={"hit": 0.96}, rate=20),
        Clip("castW", 2.8, gaze, marks={"hit": 1.12}, rate=20),
        Clip("death", 2.4, death, rate=20),
    ]
