"""How the colossus moves: slowly, one stone after the other, and nothing stops it."""

import math

import numpy as np

from forge.body import wave
from forge.rig import Clip, ease, keys
from forge.shapes import turn

from .beasts import Feet, drag, step

FEET = Feet(0.17, L=(0.02, 0.29, 1), R=(-0.02, -0.29, 1))
CORE = np.array([-0.02, 0.0, 1.5])


def arm(p, side, place, out=0.5, back=-0.3, fist=None):
    """Brings a fist somewhere in model space. The elbow points outward and back."""
    y = 1 if side == "L" else -1
    _, shoulder = p.world("arm" + side)
    p.reach("arm" + side, "fore" + side, "hand" + side, np.asarray(place, float), shoulder + np.array([back, out * y, -0.35]))
    if fist is not None:
        p.orient("hand" + side, fist)


def boulder(p, place=None, rotation=None):
    """Hidden in the chest unless somebody asks for it."""
    if place is None:
        r, at = p.world("chest")
        drag(p, "boulder", at + r @ (CORE - p.skeleton.heads[p.skeleton.index("chest")]), r)
    else:
        drag(p, "boulder", place, np.eye(3) if rotation is None else rotation)


def grind(p, t, amount=1.0):
    """The loose stones shift against each other."""
    p.move("lintel", z=0.012 * amount * wave(t, 1, 0.1)).rot("lintel", x=0.8 * amount * wave(t, 1, 0.3), y=0.7 * amount * wave(t, 1, 0.55))
    p.rot("pillars", x=1.2 * amount * wave(t, 1, 0.7))


def idle(p, t):
    b = wave(t)
    p.move("hips", z=-0.02 + 0.007 * b).rot("waist", y=2 + 0.8 * b).rot("chest", y=3 + 1.2 * b, z=2 * wave(t, 1, 0.2))
    p.move("chest", z=0.012 * b).rot("head", z=14 * wave(t, 1, 0.35), y=3 * b)
    grind(p, t)
    FEET.stand(p, L=(0.06, 0.02), R=(-0.06, -0.02))
    arm(p, "L", (0.12 + 0.01 * b, 0.76, 0.8 + 0.014 * b))
    arm(p, "R", (0.1 - 0.01 * b, -0.76, 0.79 + 0.014 * b))
    boulder(p)


def run(p, t):
    """Every step lands like a door."""
    s, c = wave(t), wave(t, 1, 0.25)
    stomp = abs(wave(t, 1, 0.06)) ** 0.7
    p.move("hips", z=-0.075 + 0.05 * stomp, y=-0.05 * wave(t, 1, 0.21)).rot("hips", x=4 * wave(t, 1, 0.21), z=7 * c, y=3)
    p.rot("waist", y=3, z=-5 * c, x=-2 * wave(t, 1, 0.21)).rot("chest", y=5 - 2 * stomp, z=-8 * c, x=-3 * wave(t, 1, 0.21)).rot("head", z=9 * c, y=-4)
    p.move("lintel", z=0.02 * wave(t, 2, 0.3)).rot("lintel", x=1.5 * wave(t, 1, 0.3)).rot("pillars", y=2 * wave(t, 2, 0.4))
    for name, phase in (("L", 0.0), ("R", 0.5)):
        x, z, pitch = step(t + phase, 1.35, 0.56, 0.19, 20, 0.27)
        FEET.put(p, name, x, 0, z, pitch)
    arm(p, "L", (0.08 - 0.32 * c, 0.76, 0.84 + 0.04 * s))
    arm(p, "R", (0.08 + 0.32 * c, -0.76, 0.84 - 0.04 * s))
    boulder(p)


def attack(p, t):
    """Drags the right fist from behind and lets its own weight do the rest."""
    back = float(keys(t, (0, 0), (0.36, 1), (0.5, 0), (1, 0)))
    push = float(keys(t, (0.36, 0), (0.5, 1), (0.68, 0.8), (1, 0)))
    p.move("hips", z=-0.05 - 0.07 * push, x=-0.05 * back + 0.13 * push).rot("hips", z=-10 * back + 12 * push, y=-2 * back + 6 * push)
    p.rot("waist", z=-8 * back + 8 * push, y=-4 * back + 8 * push).rot("chest", z=-14 * back + 16 * push, y=-6 * back + 12 * push, x=6 * back - 6 * push).rot("head", z=26 * back - 26 * push, y=-8 * push)
    grind(p, t, 2)
    FEET.stand(p, L=(0.24,), R=(-0.16,))
    hand = keys(t, (0, (0.1, -0.76, 0.79)), (0.34, (-0.36, -0.84, 1.72)), (0.42, (0.4, -0.7, 1.74)), (0.5, (0.86, -0.22, 0.62)), (0.7, (0.82, -0.18, 0.5)), (1, (0.1, -0.76, 0.79)))
    arm(p, "R", hand, 0.6, -0.4)
    arm(p, "L", keys(t, (0, (0.12, 0.76, 0.8)), (0.36, (0.36, 0.72, 0.96)), (0.5, (-0.14, 0.8, 0.9)), (0.7, (-0.12, 0.8, 0.88)), (1, (0.12, 0.76, 0.8))))
    boulder(p)


def slam(p, t):
    """castQ: both fists rise above the gate and come down together."""
    up = float(keys(t, (0, 0), (0.4, 1), (0.5, 0.9), (0.57, 0), (1, 0)))
    down = float(keys(t, (0.49, 0), (0.58, 1), (0.8, 0.9), (1, 0)))
    p.move("hips", z=-0.02 + 0.03 * up - 0.24 * down, x=-0.08 * up + 0.1 * down).rot("hips", y=-6 * up + 14 * down)
    p.rot("waist", y=-8 * up + 13 * down).rot("chest", y=-12 * up + 20 * down).rot("head", y=-4 * up - 22 * down)
    p.move("lintel", z=0.05 * float(keys(t, (0.56, 0), (0.62, 1), (0.74, 0)))).rot("lintel", y=-4 * up)
    FEET.stand(p, L=(0.2, 0.08), R=(-0.1, -0.08))
    for s, y in (("L", 1), ("R", -1)):
        hand = keys(t, (0, (0.1, 0.76 * y, 0.79)), (0.2, (0.36, 0.72 * y, 1.3)), (0.4, (0.1, 0.36 * y, 2.5)), (0.49, (0.16, 0.34 * y, 2.5)), (0.535, (0.75, 0.32 * y, 1.6)), (0.58, (0.86, 0.32 * y, 0.32)), (0.8, (0.84, 0.32 * y, 0.31)), (1, (0.1, 0.76 * y, 0.79)))
        arm(p, s, hand, 0.8, -0.2 - 0.3 * down, turn(y=-30 * up + 6 * down))
    boulder(p)


def throw(p, t):
    """castW: tears a boulder out of the ground, weighs it, throws it over the shoulder."""
    stoop = float(keys(t, (0, 0), (0.2, 1), (0.28, 1), (0.44, 0), (1, 0)))
    back = float(keys(t, (0.24, 0), (0.5, 1), (0.58, 0.9), (0.66, 0), (1, 0)))
    push = float(keys(t, (0.58, 0), (0.67, 1), (0.82, 0.7), (1, 0)))
    p.move("hips", z=-0.02 - 0.24 * stoop - 0.06 * push, x=-0.06 * back + 0.12 * push).rot("hips", y=16 * stoop - 4 * back + 7 * push, z=-10 * back + 8 * push)
    p.rot("waist", y=12 * stoop - 6 * back + 8 * push, z=-6 * back + 8 * push).rot("chest", y=16 * stoop - 12 * back + 13 * push, z=-12 * back + 14 * push, x=-4 * stoop).rot("head", y=-22 * stoop + 4 * back - 10 * push, z=18 * back - 16 * push)
    grind(p, t, 2)
    FEET.stand(p, L=(0.24, 0.04), R=(-0.16, -0.04))
    hold = keys(t, (0, (0.1, -0.76, 0.79)), (0.2, (0.62, -0.34, 0.5)), (0.28, (0.62, -0.34, 0.5)), (0.5, (-0.12, -0.58, 2.36)), (0.58, (-0.14, -0.56, 2.38)), (0.67, (0.84, -0.24, 1.6)), (0.8, (0.76, -0.2, 0.9)), (1, (0.1, -0.76, 0.79)))
    spin = turn(y=-150 * ease((t - 0.28) / 0.24) + 90 * push)
    arm(p, "R", hold, 0.7, -0.35)
    arm(p, "L", keys(t, (0, (0.12, 0.76, 0.8)), (0.2, (0.66, 0.24, 0.46)), (0.3, (0.64, 0.24, 0.52)), (0.5, (0.42, 0.4, 1.78)), (0.58, (0.5, 0.46, 1.7)), (0.7, (0.0, 0.84, 0.94)), (1, (0.12, 0.76, 0.8))), 0.6, -0.3)
    if 0.18 < t < 0.665:
        _, wrist = p.world("handR")
        rise = ease((t - 0.18) / 0.1)
        inside = np.array([0.24, 0.24 * (1 - ease((t - 0.3) / 0.2)), 0.02 + 0.24 * ease((t - 0.3) / 0.2)])
        boulder(p, wrist + inside - (0, 0, 0.42 * (1 - rise)), spin)
    else:
        boulder(p)


def death(p, t):
    """The light goes out of the joints and the gate becomes a heap of stones again."""
    sag = ease(t / 0.3)
    fall = min(1.0, max(0.0, (t - 0.22) / 0.4))
    drop = fall * fall
    p.move("hips", z=-0.26 * sag - 0.4 * drop, x=-0.04 * sag).rot("hips", y=6 * sag - 10 * drop, x=4 * drop)
    p.rot("waist", y=8 * sag * (1 - drop)).rot("chest", y=14 * sag, z=4 * sag).rot("head", y=16 * sag)
    out = ease((t - 0.12) / 0.2)
    p.move("eyes", x=-0.1 * out).move("core", x=-0.2 * out, z=-0.26 * out)
    for side in "LR":
        # The lights sink into the stones.
        for name, x, z in (("leg", 0, -0.12), ("shin", -0.03, -0.17), ("foot", 0.06, -0.09), ("arm", 0, -0.13), ("fore", 0.05, -0.3), ("hand", 0.02, -0.17)):
            p.move("light" + name + side, x=x * out, z=z * out)
    FEET.stand(p, L=(0.1 * sag + 0.1 * drop, 0.1 * drop), R=(-0.08 * sag - 0.06 * drop, -0.12 * drop))
    arm(p, "L", (0.16, 0.82, 0.8 - 0.3 * sag))
    arm(p, "R", (0.12, -0.82, 0.79 - 0.3 * sag))
    if fall > 0:
        _settle(p, t)
    boulder(p)


# Where the stones end up: bone, place, turn (degrees), start and end of the fall.
HEAP = [
    ("waist", (-0.12, 0.02, 0.42), (6, 14, 0), 0.22, 0.52),
    ("chest", (0.0, 0.04, 0.16), (8, 22, 12), 0.24, 0.6),
    ("lintel", (-0.44, 0.1, 0.5), (10, -36, 20), 0.3, 0.74),
    ("head", (0.86, -0.12, 0.16), (18, 74, -20), 0.3, 0.7),
    ("pillars", (-0.5, -0.3, 0.62), (20, -58, 24), 0.36, 0.78),
    ("armL", (0.34, 0.66, 0.24), (76, 8, 20), 0.26, 0.6),
    ("foreL", (0.62, 0.86, 0.24), (24, 80, 34), 0.28, 0.66),
    ("handL", (0.78, 0.64, 0.34), (10, -30, 30), 0.3, 0.7),
    ("armR", (0.16, -0.7, 0.24), (-82, 10, -16), 0.28, 0.62),
    ("foreR", (0.4, -0.96, 0.24), (-16, 84, -28), 0.3, 0.68),
    ("handR", (0.94, -0.7, 0.33), (8, -16, -40), 0.32, 0.72),
]


def _settle(p, t):
    start = {bone: p.world(bone) for bone, *_ in HEAP}
    for bone, place, (rx, ry, rz), a, b in HEAP:
        k = min(1.0, max(0.0, (t - a) / (b - a)))
        k = k * k
        r0, at = start[bone]
        bounce = 0.05 * math.sin(math.pi * min(1, max(0, (t - b) / 0.1)))
        # Mixing two rotations and making them straight again is good enough for falling stones.
        mixed = r0 * (1 - k) + turn(rx, ry, rz) * k
        u, _, v = np.linalg.svd(mixed)
        drag(p, bone, at * (1 - k) + np.array(place) * k + (0, 0, bounce), u @ v)


def clips():
    return [
        Clip("idle", 4.4, idle, loop=True, rate=12),
        Clip("run", 1.7, run, loop=True, marks={"stride": 1.35}, rate=20),
        Clip("attack", 1.5, attack, marks={"hit": 0.74}, rate=20),
        Clip("castQ", 1.9, slam, marks={"hit": 1.1}, rate=20),
        Clip("castW", 2.2, throw, marks={"hit": 1.46}, rate=24),
        Clip("death", 2.4, death, rate=20),
    ]
