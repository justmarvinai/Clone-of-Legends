"""How Kessrith moves: silent, long and low, and then all at once. The handle on its back rattles along."""

import math

import numpy as np

from forge.body import wave
from forge.rig import Clip, ease, keys
from forge.shapes import turn

from .beasts import step

# Where the paws touch the ground, from there to the joint above, and which way the knee points.
PAWS = {
    "FL": ((0.55, 0.24), (-0.08, 0, 0.28), -1),
    "FR": ((0.55, -0.24), (-0.08, 0, 0.28), -1),
    "BL": ((-0.72, 0.21), (-0.14, 0, 0.45), 1),
    "BR": ((-0.72, -0.21), (-0.14, 0, 0.45), 1),
}
GALLOP = {"FL": 0.0, "FR": 0.12, "BL": 0.47, "BR": 0.58}
CREEP = {"BL": 0.0, "FL": 0.75, "BR": 0.5, "FR": 0.25}


def paw(p, name, x=0.0, y=0.0, z=0.0, pitch=0.0, wrist=0.0):
    """Puts a paw on a place relative to the stance. `wrist` folds it back while it is in the air."""
    (hx, hy), up, knee = PAWS[name]
    rotation = turn(y=pitch)
    ankle = np.array([hx + x, hy + y, z]) + rotation @ np.array(up)
    _, hip = p.world("leg" + name)
    p.reach("leg" + name, "shin" + name, "foot" + name, ankle, (hip + ankle) / 2 + np.array([knee, 0.08 * np.sign(hy), 0]))
    p.orient("foot" + name, turn(y=pitch + wrist))


def stand(p, **moved):
    for name in PAWS:
        paw(p, name, *moved.get(name, ()))


def walk(p, t, stride, phases, duty, lift, wide=1.0, lean=26):
    for name, phase in phases.items():
        x, z, tilt = step(t + phase, stride, duty, lift, 20)
        front = name[0] == "F"
        in_air = (t + phase) % 1.0 > duty
        fold = 62 * math.sin(math.pi * (((t + phase) % 1.0) - duty) / (1 - duty)) if in_air else 0.0
        # A leg that is far behind leans forward over its toes.
        paw(p, name, x, PAWS[name][0][1] * (wide - 1), z, -x * lean + tilt * 0.5, fold if front else fold * 0.4)


def fire(p, t, turns=3, lean=0.0, high=0.0):
    """The flame is never still. `lean` in degrees, backward when positive."""
    p.rot("flame", y=-lean * 0.4, x=3 * wave(t, turns)).move("flame", z=0.4 * high * 0.1 + 0.008 * wave(t, turns, 0.3))
    p.rot("tongue", y=-lean + 7 * wave(t, turns, 0.2), x=8 * wave(t, turns + 1, 0.4), z=14 * wave(t, turns)).move("tongue", z=0.02 * wave(t, turns, 0.55) + 0.1 * high)


def tail(p, up=0.0, side=0.0, curl=0.0):
    p.rot("tail1", y=up, z=side * 0.6).rot("tail2", y=up * 0.6 + curl, z=side).rot("tail3", y=curl * 1.4, z=side * 1.2)


def ears(p, back=0.0, twitch=0.0):
    p.rot("earL", y=-back, z=back * 0.3 + twitch).rot("earR", y=-back, z=-back * 0.3)


def spine(p, z=0.0, x=0.0, hips=0.0, chest=0.0):
    """Height of the body, and how much front and rear bend against each other."""
    p.move("hips", z=z, x=x).rot("hips", y=hips).rot("chest", y=chest)


def head(p, neck=0.0, nod=0.0, side=0.0, tilt=0.0, jaw=0.0):
    p.rot("neck", y=neck, z=side * 0.5).rot("head", y=nod, z=side * 0.6, x=tilt).rot("jaw", y=jaw)


def idle(p, t):
    b = wave(t)
    look = ease((wave(t, 1, 0.1) + 1) / 2)
    spine(p, -0.015 + 0.008 * b, chest=1.0 * b)
    head(p, 9 - 2 * b, 2 + b, -16 + 34 * look, tilt=-4 + 9 * look, jaw=3 + 2 * wave(t, 2))
    ears(p, 4, 16 * max(0.0, wave(t, 5, 0.1)) ** 6)
    fire(p, t, 5)
    tail(p, 5 * b, 13 * wave(t, 1, 0.3), 4 * b)
    p.rot("bail", y=1.5 * b)
    stand(p, FL=(0.05,), FR=(-0.06,), BL=(-0.06,), BR=(0.08,))


def ready(p, t):
    """Low in front, eyes on the target, teeth out."""
    b = wave(t)
    spine(p, -0.12 + 0.01 * b, hips=5, chest=3 + b)
    head(p, 27 - 2 * b, -17 + b, 3 * wave(t, 1, 0.2), jaw=10 + 4 * wave(t, 3))
    ears(p, 38)
    fire(p, t, 4, 4)
    tail(p, 8 + 3 * b, 9 * wave(t, 1, 0.3), -5)
    p.rot("bail", y=2 * wave(t, 2))
    stand(p, FL=(0.12, 0.05), FR=(-0.05, -0.04), BL=(-0.08, 0.04), BR=(0.1, -0.05))


def run(p, t):
    """A sighthound at full stretch: the spine folds and opens like a bow."""
    c, s = wave(t, 1, 0.3), wave(t, 1, 0.05)
    spine(p, -0.02 + 0.07 * wave(t, 1, 0.02), 0.04 * c, hips=11 * c, chest=-17 * c)
    head(p, 24 + 9 * c, -18 - 3 * c, 2 * s, jaw=12 + 5 * s)
    ears(p, 34 + 10 * s)
    fire(p, t, 2, 34 + 8 * s)
    tail(p, 16 + 12 * wave(t, 1, 0.6), 4 * s, -8 + 10 * wave(t, 1, 0.45))
    p.rot("bail", y=-6 + 9 * wave(t, 1, 0.65))
    walk(p, t, 4.2, GALLOP, 0.27, 0.34)


def snuffed(p, t):
    """The lamp is out: belly close to the ground, not a hair moves."""
    b = wave(t)
    spine(p, -0.36 + 0.008 * b, hips=1, chest=4)
    head(p, 34 - b, -24 + b, 5 * wave(t, 1, 0.2))
    ears(p, 46)
    tail(p, 14, 5 * wave(t, 1, 0.3), 2)
    p.rot("bail", y=-18)
    stand(p, FL=(0.22, 0.04), FR=(-0.05, -0.05), BL=(0.0, 0.07), BR=(0.2, -0.08))


def snuffed_run(p, t):
    """Fast and flat, like a shadow that slides over the ground."""
    c = wave(t, 1, 0.3)
    spine(p, -0.34 + 0.02 * wave(t, 2), hips=3 + 3 * c, chest=2 - 5 * c, x=0.02 * c)
    p.rot("chest", z=4 * wave(t, 1, 0.5))
    head(p, 36 + 2 * c, -26 - c, 3 * c)
    ears(p, 48)
    tail(p, 16, 9 * wave(t, 1, 0.4), 3)
    p.rot("bail", y=-19 + 2 * c)
    walk(p, t, 2.7, {"FL": 0.0, "BR": 0.06, "FR": 0.5, "BL": 0.56}, 0.42, 0.17, wide=1.15)


def bite(p, t):
    """Draws the neck in like a spring and snaps."""
    back = float(keys(t, (0, 0), (0.22, 1), (0.31, 0), (1, 0)))
    out = float(keys(t, (0.2, 0), (0.31, 1), (0.5, 0.75), (1, 0)))
    jaw = float(keys(t, (0, 8), (0.22, 44), (0.29, 40), (0.33, 2), (0.6, 2), (1, 8)))
    shake = out * wave((t - 0.31) * 3) * (t > 0.31)
    spine(p, -0.12 - 0.05 * back - 0.03 * out, -0.12 * back + 0.3 * out, hips=5 + 3 * back - 3 * out, chest=3 - 7 * back + 6 * out)
    head(p, 27 - 34 * back + 16 * out, -17 + 14 * back - 14 * out, 14 * shake, tilt=22 * shake, jaw=jaw)
    ears(p, 38 + 12 * out)
    fire(p, t, 3, -14 * back + 30 * out)
    tail(p, 8 + 14 * out, -10 * back, -10 * out)
    p.rot("bail", y=9 * back - 14 * out)
    stand(p, FL=(0.12 + 0.24 * out, 0.05), FR=(-0.05 + 0.1 * out, -0.04), BL=(-0.08, 0.04, 0, 14 * out), BR=(0.1, -0.05, 0, 10 * out))


def rip(p, t):
    """Turns the head on its side and tears across."""
    back = float(keys(t, (0, 0), (0.22, 1), (0.32, 0), (1, 0)))
    side = float(keys(t, (0, 0), (0.22, 1), (0.36, -1), (0.55, -0.8), (1, 0)))
    out = float(keys(t, (0.18, 0), (0.3, 1), (0.5, 0.6), (1, 0)))
    jaw = float(keys(t, (0, 8), (0.22, 42), (0.28, 38), (0.33, 4), (1, 8)))
    spine(p, -0.12 - 0.04 * out, -0.1 * back + 0.24 * out, hips=5, chest=3 + 3 * out)
    p.rot("chest", z=8 * side, x=5 * side)
    head(p, 27 - 16 * back + 10 * out, -17 + 4 * back - 8 * out, 30 * side, tilt=-34 * side, jaw=jaw)
    ears(p, 42)
    fire(p, t, 3, 20 * out - 8 * back)
    tail(p, 10 * out, -26 * side)
    p.rot("bail", y=-10 * out, x=6 * side)
    stand(p, FL=(0.12 + 0.06 * out, 0.06), FR=(-0.05 + 0.26 * out, -0.05), BL=(-0.08, 0.04), BR=(0.1, -0.05, 0, 10 * out))


def lunge(p, t):
    """castQ: the simulation carries it through the air, the body only stretches. Lands with the jaws first."""
    low = float(keys(t, (0, 0.4), (0.12, 1), (0.22, 0), (0.55, 0), (0.7, 0.7), (1, 0)))
    air = float(keys(t, (0.1, 0), (0.26, 1), (0.46, 0.85), (0.6, 0), (1, 0)))
    snap = float(keys(t, (0.4, 0), (0.52, 1), (0.75, 0.7), (1, 0)))
    jaw = float(keys(t, (0, 10), (0.2, 46), (0.46, 50), (0.54, 2), (0.8, 3), (1, 8)))
    spine(p, -0.08 - 0.2 * low + 0.08 * air, 0.1 * snap, hips=5 * low - 10 * air + 8 * snap, chest=3 + 6 * low - 4 * air + 6 * snap)
    head(p, 26 - 10 * air + 14 * snap, -17 + 4 * air - 10 * snap, 12 * snap * wave((t - 0.52) * 4), jaw=jaw)
    ears(p, 40 + 14 * air)
    fire(p, t, 3, 46 * air)
    tail(p, 8 + 24 * air, 0, -14 * air)
    p.rot("bail", y=-14 * air + 8 * snap)
    stand(
        p,
        FL=(0.12 + 0.44 * air, 0.02, 0.5 * air, -34 * air),
        FR=(-0.05 + 0.5 * air, -0.02, 0.4 * air, -34 * air),
        BL=(-0.08 - 0.5 * air, 0.02, 0.3 * air, 62 * air),
        BR=(0.1 - 0.62 * air, -0.02, 0.24 * air, 62 * air),
    )


def seize(p, t):
    """castE: throws the head far forward and low, and closes."""
    back = float(keys(t, (0, 0), (0.2, 1), (0.34, 0), (1, 0)))
    out = float(keys(t, (0.16, 0), (0.34, 1), (0.6, 0.9), (1, 0)))
    jaw = float(keys(t, (0, 8), (0.2, 52), (0.31, 50), (0.36, 6), (1, 8)))
    spine(p, -0.12 - 0.12 * back - 0.14 * out, -0.2 * back + 0.44 * out, hips=5 + 4 * back - 4 * out, chest=3 - 5 * back + 10 * out)
    head(p, 27 - 20 * back + 20 * out, -17 + 6 * back - 26 * out, jaw=jaw)
    ears(p, 48)
    fire(p, t, 3, 30 * out - 10 * back)
    tail(p, 18 * out, 0, -10 * out)
    p.rot("bail", y=12 * back - 18 * out)
    stand(p, FL=(0.12 + 0.36 * out, 0.1), FR=(-0.05 + 0.4 * out, -0.1), BL=(-0.08, 0.06, 0, 26 * out), BR=(0.1, -0.06, 0, 20 * out))


def worry(p, t):
    """Holds on, braces all four legs and shakes until something gives."""
    s = wave(t, 2)
    spine(p, -0.26 + 0.02 * wave(t, 4), -0.16 + 0.05 * wave(t, 1), hips=-7, chest=15)
    p.rot("chest", z=8 * s, x=7 * s)
    head(p, 24, -34, 34 * s, tilt=-26 * wave(t, 2, 0.08), jaw=13)
    ears(p, 40 + 14 * wave(t, 4))
    fire(p, t, 4, 22 * wave(t, 2, 0.2))
    tail(p, -14, -30 * s)
    p.rot("bail", y=10 * wave(t, 4), x=10 * wave(t, 2, 0.15))
    stand(p, FL=(0.24, 0.12, 0, -10), FR=(0.2, -0.12, 0, -10), BL=(0.12, 0.1), BR=(0.2, -0.1))


def _howl(p, t, up, call):
    """Sits back, points the nose at the sky."""
    spine(p, -0.02 - 0.05 * up, -0.08 * up, hips=-9 * up, chest=-10 * up)
    head(p, 9 - 40 * up, 2 - 34 * up + 2 * wave(t, 9) * call, jaw=5 + 32 * call)
    ears(p, 30 * up)
    fire(p, t, 6, -10 * up, high=1.2 * call)
    tail(p, -10 * up, 6 * wave(t, 1), -8 * up)
    p.rot("bail", y=-10 * up + 3 * wave(t, 8) * call)
    stand(p, FL=(0.05 + 0.03 * up, 0.03 * up), FR=(-0.06 + 0.08 * up, -0.03 * up), BL=(0.08 * up,), BR=(0.08 + 0.04 * up,))


def lights_out(p, t):
    """castR: breathes in, lifts the head and swallows the light with one howl."""
    low = float(keys(t, (0, 0), (0.16, 1), (0.32, 0), (1, 0)))
    up = float(keys(t, (0.1, 0), (0.36, 1), (0.75, 1), (1, 0)))
    call = float(keys(t, (0.28, 0), (0.4, 1), (0.72, 0.9), (0.85, 0), (1, 0)))
    _howl(p, t, up, call)
    p.move("hips", z=-0.16 * low).rot("neck", y=20 * low)


def stun(p, t):
    s = wave(t)
    spine(p, -0.16 + 0.02 * wave(t, 2), hips=4, chest=6)
    p.rot("hips", x=5 * s).rot("chest", x=4 * wave(t, 1, 0.1))
    head(p, 40 + 5 * wave(t, 2), 8, 22 * s, tilt=16 * wave(t, 1, 0.2), jaw=14)
    ears(p, -10, 8 * s)
    fire(p, t, 2, 14 * s)
    tail(p, 22, 8 * s, 8)
    p.rot("bail", y=8 * wave(t, 2), x=8 * s)
    stand(p, FL=(0.16, 0.12), FR=(0.02, -0.14), BL=(0.04, 0.12), BR=(0.14, -0.12))


def death(p, t):
    """The forelegs go first, then it lies down on its side. The flame sinks into its bowl."""
    drop = ease(t / 0.32)
    roll = ease((t - 0.26) / 0.38) ** 1.2
    spine(p, -0.3 * drop - 0.78 * roll, 0.06 * drop, hips=10 * drop * (1 - roll), chest=12 * drop * (1 - roll))
    p.move("hips", y=0.3 * roll).rot("hips", x=-86 * roll)
    head(p, 9 + 34 * drop - 32 * roll, 2 + 10 * drop, 10 * roll, tilt=-6 * roll, jaw=5 + 16 * roll)
    ears(p, 20 * drop)
    low = ease((t - 0.5) / 0.4)
    p.move("flame", z=-0.16 * low).move("tongue", z=-0.18 * low)
    p.rot("bail", y=-20 * drop - 24 * roll)
    tail(p, 20 * drop - 26 * roll, 0, 8 * roll)
    if roll < 0.02:
        stand(p, FL=(0.24 * drop, 0.05 * drop), FR=(-0.24 * drop, -0.05 * drop, 0, 20 * drop))
        return
    for name, y, bend in (("FL", -34, 46), ("FR", 4, 26), ("BL", 34, -62), ("BR", 4, -34)):
        p.rot("leg" + name, y=y * roll, x=(7 if name[1] == "L" else 0) * roll).rot("shin" + name, y=bend * roll).rot("foot" + name, y=26 * roll)


def victory(p, t):
    """One long howl, then it looks around whether anybody is left."""
    up = float(keys(t, (0, 0), (0.16, 1), (0.62, 1), (0.78, 0), (1, 0)))
    call = float(keys(t, (0.12, 0), (0.24, 1), (0.52, 1), (0.64, 0), (1, 0)))
    look = float(keys(t, (0.74, 0), (0.84, 1), (0.92, -0.6), (1, 0)))
    _howl(p, t * 2, up, call)
    p.rot("neck", z=18 * look).rot("head", z=16 * look)


def recall(p, t):
    """Lies down around its lamp, like a dog in front of a door that will open in a moment."""
    b = wave(t)
    spine(p, -0.86 + 0.012 * b, hips=-2, chest=5 + b)
    head(p, -6 - 2 * b, 4 + b, 22, tilt=5)
    ears(p, 6, 14 * max(0.0, wave(t, 2, 0.3)) ** 4)
    fire(p, t, 4, 0, high=0.5 + 0.5 * wave(t, 1, 0.2))
    tail(p, -28, 44 + 6 * b, 6)
    p.rot("bail", y=2 * b)
    stand(p, FL=(0.5, 0.05, 0, -46), FR=(0.42, -0.02, 0, -46), BL=(0.42, 0.14, 0, -40), BR=(0.36, -0.16, 0, -40))


def taunt(p, t):
    """Shakes itself like a wet dog until the handle rattles, then clacks its teeth."""
    on = float(keys(t, (0.06, 0), (0.16, 1), (0.5, 1), (0.6, 0), (1, 0)))
    clack = float(keys(t, (0.62, 0), (0.7, 1), (0.74, 0), (0.8, 1), (0.84, 0), (1, 0)))
    s = wave(t, 13) * on
    spine(p, -0.08 * on, chest=4 * on)
    p.rot("chest", x=13 * wave(t, 13, 0.1) * on).rot("hips", x=9 * wave(t, 13, 0.3) * on)
    head(p, 16 + 12 * on, 2, 12 * s, tilt=36 * s, jaw=4 + 6 * on + 34 * clack)
    ears(p, 10 + 34 * wave(t, 13, 0.2) * on)
    fire(p, t, 8, 26 * s)
    tail(p, -8 * on, 34 * wave(t, 13, 0.45) * on)
    p.rot("bail", x=16 * s, y=14 * wave(t, 13, 0.2) * on)
    stand(p, FL=(0.08, 0.08 * on), FR=(0.0, -0.08 * on), BL=(-0.04, 0.06 * on), BR=(0.08, -0.06 * on))


def clips():
    return [
        Clip("idle", 3.4, idle, loop=True, rate=15),
        Clip("ready", 1.8, ready, loop=True, rate=15),
        Clip("run", 0.58, run, loop=True, marks={"stride": 4.2}),
        Clip("snuffed", 2.0, snuffed, loop=True, rate=12),
        Clip("snuffedRun", 0.5, snuffed_run, loop=True, marks={"stride": 2.7}),
        Clip("attack1", 0.72, bite, marks={"hit": 0.21}),
        Clip("attack2", 0.72, rip, marks={"hit": 0.22}),
        Clip("castQ", 0.8, lunge, marks={"hit": 0.1}),
        Clip("castE", 0.62, seize, marks={"hit": 0.21}),
        Clip("worry", 0.5, worry, loop=True),
        Clip("castR", 1.2, lights_out, marks={"hit": 0.45}),
        Clip("stun", 1.2, stun, loop=True, rate=20),
        Clip("death", 1.2, death),
        Clip("victory", 3.6, victory, rate=20),
        Clip("recall", 3.2, recall, loop=True, rate=15),
        Clip("taunt", 2.4, taunt),
    ]
