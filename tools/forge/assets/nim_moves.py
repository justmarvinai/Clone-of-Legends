"""How Nim moves: on the toes, always about to bow. The coin is never where one looked last."""

import math

import numpy as np

from forge.body import carry, gait, legs, open_hand, wave
from forge.rig import Clip, ease, keys
from forge.shapes import facing, turn

RADIUS = 0.27
# The coin is out of sight while it is somewhere else.
AWAY = np.array([0.0, 0.0, -1.5])


def coin(p, place, normal, flip=0.0, spin=0.0):
    """`normal` is where heads looks, `flip` turns it over sideways, `spin` around its own middle (degrees)."""
    carry(p, "coin", place, facing(normal) @ turn(x=flip) @ turn(z=spin))


def hand(p, side, wrist, fingers, palm, close=0.15, out=0.7, drop=0.45):
    open_hand(p, side, wrist, fingers, palm, out, drop)
    p.rot("fingers" + side, x=95 * (close if side == "R" else -close))


def stance(p, left=(0.12, 0.17), right=(-0.1, -0.18), pitch=(0, 0)):
    legs(p, (left[0], left[1], 0.11 + 0.0022 * abs(pitch[0])), (right[0], right[1], 0.11 + 0.0022 * abs(pitch[1])), pitch, wide=0.35)


def cloth(p, back=0.0, side=0.0, hat=0.0):
    for s, y in (("L", 1), ("R", -1)):
        p.rot("tail" + s, y=back, x=side - 3 * y).rot("tail2" + s, y=back * 0.8, x=side * 0.8)
    p.rot("hat2", y=-hat, x=side * 0.4)


def idle(p, t):
    """One hand on the hip, and on one finger of the other the coin turns and turns."""
    b = wave(t)
    p.move("hips", z=-0.025 + 0.01 * b, y=-0.045).rot("hips", x=5, z=10)
    p.rot("spine", x=-3, y=-1 + b).rot("chest", x=-4, y=-1 + 1.4 * b, z=-6).rot("head", x=5 + 3 * wave(t, 1, 0.2), y=2 - b, z=4 + 8 * wave(t, 1, 0.1))
    cloth(p, back=3 + 1.5 * wave(t, 1, -0.1), side=1.5 * b, hat=2 * wave(t, 2))
    stance(p, (0.15, 0.2), (-0.05, -0.15), (0, 0))
    tip = np.array([0.42, 0.42 + 0.01 * b, 1.4 + 0.02 * wave(t, 2)])
    hand(p, "L", tip + (-0.1, 0.02, -0.21), (0.45, -0.1, 1), (-0.5, -0.4, 0.6), close=0.1)
    a = t * math.tau * 3
    coin(p, tip + (0, 0, RADIUS + 0.03), (math.cos(a), math.sin(a), 0.06 * b))
    hand(p, "R", (0.03, -0.3, 1.1), (0.75, 0.55, -0.45), (0, 1, 0.1), close=0.3, out=1.2, drop=0.1)


def ready(p, t):
    """The coin floats between two hands that pretend to have nothing to do with it."""
    b = wave(t)
    p.move("hips", z=-0.09 + 0.014 * b).rot("hips", z=-12, y=3)
    p.rot("spine", y=4).rot("chest", y=4 + b, z=-6).rot("head", y=-4, z=16, x=-4 + 2 * b)
    cloth(p, back=6 + 2 * b, hat=2 * b)
    stance(p, (0.24, 0.19), (-0.24, -0.21), (0, 14))
    at = np.array([0.46, 0.06, 1.34 + 0.03 * wave(t, 2)])
    coin(p, at, (math.cos(t * math.tau) * 0.9, math.sin(t * math.tau) * 0.9, 0.55), spin=360 * t)
    hand(p, "L", (0.3, 0.38, 1.24 + 0.02 * b), (0.75, 0.1, 0.35), (0.25, -1, 0.35), close=0.12 + 0.05 * wave(t, 2, 0.1))
    hand(p, "R", (0.22, -0.32, 1.42 + 0.02 * wave(t, 1, 0.3)), (0.85, 0.1, 0.05), (0.2, 1, -0.45), close=0.12 + 0.05 * wave(t, 2, 0.4))


def run(p, t):
    """Trots along beside the coin, which rolls like a hoop. One hand on the hat."""
    s, c = wave(t), wave(t, 1, 0.25)
    bounce = abs(wave(t, 1, 0.08))
    p.move("hips", z=-0.07 + 0.11 * bounce, y=0.02 * c).rot("hips", y=13, z=9 * s, x=3 * c)
    p.rot("spine", y=6, z=-6 * s).rot("chest", y=4, z=-10 * s + 4, x=4).rot("head", y=-16, z=8 * s + 4, x=-4)
    cloth(p, back=36 + 10 * wave(t, 2, 0.1), side=5 * s, hat=-9 + 5 * wave(t, 2, 0.2))
    p.rot("ruff", y=4 * wave(t, 2, 0.1))
    left, right = gait(t, step=0.43, ground=0.11, lift=0.32)
    legs(p, (left[0], 0.12, left[1]), (right[0], -0.12, right[1]), (left[2], right[2]), wide=0.2)
    at = np.array([0.5, 0.52, RADIUS + 0.02 + 0.035 * abs(wave(t, 2, 0.3))])
    coin(p, at, (0.0, 1, 0.12), spin=-720 * t)
    hand(p, "L", at + (-0.16 + 0.07 * s, 0.0, 0.5 + 0.05 * c), (0.55, -0.05, -0.8), (-0.4, 0, -1), close=0.2 + 0.15 * s, drop=0.0)
    _, hat = p.world("hat")
    hand(p, "R", hat + (0.06, -0.33, -0.03), (0.05, 0.95, 0.35), (0.05, 0.1, -1), close=0.35, out=1.2, drop=-0.4)


def _held(p, t, lift=0.0):
    """The big coin hovers over the left hand while the right one is busy."""
    at = np.array([0.34, 0.5, 1.42 + lift + 0.02 * wave(t, 2)])
    coin(p, at, (0.35, 0.1, 1), spin=300 * t)
    hand(p, "L", (0.2, 0.46, 1.17 + lift), (0.9, 0.25, 0.15), (-0.1, 0, 1), close=0.05)


def flick(p, t):
    """A small coin from behind somebody's ear, over the shoulder."""
    back = float(keys(t, (0, 0), (0.24, 1), (0.36, 0), (1, 0)))
    out = float(keys(t, (0.24, 0), (0.36, 1), (0.55, 0.8), (1, 0)))
    p.move("hips", z=-0.09, x=-0.04 * back + 0.05 * out).rot("hips", z=-12 - 10 * back + 16 * out, y=3 - 3 * back + 4 * out)
    p.rot("spine", y=4, z=-5 * back + 8 * out).rot("chest", y=4 - 6 * back + 6 * out, z=-6 - 20 * back + 26 * out).rot("head", y=-4, z=16 + 18 * back - 24 * out, x=-4)
    cloth(p, back=6 + 14 * out, side=8 * back - 9 * out, hat=6 * back - 6 * out)
    stance(p, (0.26, 0.19), (-0.24, -0.21), (0, 14 + 20 * out))
    place = keys(t, (0, (0.22, -0.32, 1.42)), (0.24, (-0.08, -0.36, 1.86)), (0.31, (0.3, -0.3, 1.78)), (0.37, (0.64, -0.08, 1.45)), (0.55, (0.62, 0.0, 1.36)), (1, (0.22, -0.32, 1.42)))
    point = keys(t, (0, (0.85, 0.1, 0.05)), (0.24, (-0.6, 0.1, 0.7)), (0.31, (0.5, 0.05, 0.9)), (0.37, (1, 0.05, -0.1)), (0.55, (0.95, 0.05, -0.3)), (1, (0.85, 0.1, 0.05)))
    hand(p, "R", place, point, (0.2, 0.8, -0.6), close=float(keys(t, (0, 0.12), (0.2, 0.9), (0.33, 0.85), (0.37, 0.0), (1, 0.12))), out=0.9, drop=0.1)
    _held(p, t)


def snap(p, t):
    """And one from under the other sleeve, backhanded."""
    back = float(keys(t, (0, 0), (0.24, 1), (0.36, 0), (1, 0)))
    out = float(keys(t, (0.24, 0), (0.36, 1), (0.55, 0.85), (1, 0)))
    p.move("hips", z=-0.09 - 0.03 * back).rot("hips", z=-12 + 18 * back - 12 * out, y=3)
    p.rot("spine", y=4 + 3 * back, z=7 * back - 6 * out).rot("chest", y=4 + 3 * back, z=-6 + 26 * back - 16 * out).rot("head", y=-4, z=16 - 26 * back + 14 * out, x=-4)
    cloth(p, back=6 + 12 * out, side=-9 * back + 9 * out)
    stance(p, (0.26, 0.19), (-0.24, -0.21), (0, 14))
    place = keys(t, (0, (0.22, -0.32, 1.42)), (0.24, (0.26, 0.28, 1.3)), (0.31, (0.56, 0.04, 1.34)), (0.37, (0.66, -0.3, 1.42)), (0.55, (0.52, -0.5, 1.46)), (1, (0.22, -0.32, 1.42)))
    point = keys(t, (0, (0.85, 0.1, 0.05)), (0.24, (-0.1, 1, 0.0)), (0.31, (0.9, 0.5, 0.1)), (0.37, (1, -0.25, 0.1)), (0.55, (0.7, -0.75, 0.15)), (1, (0.85, 0.1, 0.05)))
    hand(p, "R", place, point, keys(t, (0, (0.2, 0.8, -0.6)), (0.24, (-1, 0, -0.1)), (0.37, (0.1, 0.7, -0.7)), (1, (0.2, 0.8, -0.6))), close=float(keys(t, (0, 0.12), (0.2, 0.9), (0.33, 0.8), (0.37, 0.0), (1, 0.12))), out=0.9, drop=0.1)
    _held(p, t, 0.06 * back)


def toss(p, t):
    """Q: the whole plate, thrown flat from the hip."""
    back = float(keys(t, (0, 0), (0.26, 1), (0.42, 0), (1, 0)))
    out = float(keys(t, (0.26, 0), (0.42, 1), (0.62, 0.85), (1, 0)))
    p.move("hips", z=-0.1 - 0.07 * back, x=-0.06 * back + 0.08 * out).rot("hips", z=-12 + 34 * back - 18 * out, y=3 + 5 * back)
    p.rot("spine", y=4 + 4 * back, z=12 * back - 8 * out).rot("chest", y=4 + 4 * back, z=-6 + 36 * back - 26 * out).rot("head", y=-4, z=16 - 44 * back + 22 * out)
    cloth(p, back=6 + 24 * out, side=-14 * back + 16 * out, hat=8 * back - 8 * out)
    stance(p, (0.32, 0.18), (-0.28, -0.22), (0, 14 + 26 * out))
    place = keys(t, (0, (0.22, -0.32, 1.42)), (0.26, (0.02, 0.4, 1.16)), (0.35, (0.5, 0.14, 1.18)), (0.42, (0.68, -0.24, 1.3)), (0.62, (0.42, -0.62, 1.42)), (1, (0.22, -0.32, 1.42)))
    point = keys(t, (0, (0.85, 0.1, 0.05)), (0.26, (-0.35, 1, -0.05)), (0.35, (0.8, 0.7, 0)), (0.42, (1, -0.2, 0.05)), (0.62, (0.4, -0.95, 0.2)), (1, (0.85, 0.1, 0.05)))
    hand(p, "R", place, point, keys(t, (0, (0.2, 0.8, -0.6)), (0.26, (-0.2, 0, -1)), (0.42, (0, 0, -1)), (1, (0.2, 0.8, -0.6))), close=float(keys(t, (0, 0.12), (0.22, 0.55), (0.36, 0.5), (0.42, 0.0), (1, 0.12))), out=0.9)
    f = point / np.linalg.norm(point)
    float_ = np.array([0.46, 0.06, 1.34])
    if t < 0.38:
        k = ease(t / 0.2)
        coin(p, float_ + (place + f * 0.42 - float_) * k, np.array([0.5 * (1 - k), 0, 1]), spin=200 * back)
    elif t < 0.8:
        coin(p, AWAY, (0, 0, 1))
    else:
        # There is always another one in the sleeve.
        k = ease((t - 0.8) / 0.2)
        coin(p, np.array([0.3, 0.32, 1.22]) + np.array([0.16, -0.26, 0.12]) * k, (0.9 * k, 0.2, 0.55), spin=360 * k)
    hand(p, "L", keys(t, (0, (0.3, 0.38, 1.24)), (0.26, (-0.12, 0.5, 1.2)), (0.5, (-0.18, 0.56, 1.34)), (0.8, (0.24, 0.42, 1.18)), (1, (0.3, 0.38, 1.24))), (0.75, 0.3, 0.25), (0.25, -1, 0.35), close=0.15)


def call_it(p, t):
    """W: thumb under the coin, and up it goes."""
    dip = float(keys(t, (0, 0), (0.24, 1), (0.36, 0), (1, 0)))
    up = float(keys(t, (0.24, 0), (0.38, 1), (0.66, 0.9), (1, 0)))
    p.move("hips", z=-0.09 - 0.12 * dip + 0.1 * up).rot("hips", z=-8, y=3 + 7 * dip - 3 * up)
    p.rot("spine", y=4 + 5 * dip - 5 * up).rot("chest", y=4 + 5 * dip - 9 * up, z=-4).rot("head", y=-4 + 6 * dip - 26 * up, z=10)
    cloth(p, back=6 + 8 * dip + 10 * up, hat=-8 * dip + 12 * up)
    stance(p, (0.24, 0.19), (-0.22, -0.21), (18 * up, 14 + 16 * up))
    place = keys(t, (0, (0.3, 0.3, 1.24)), (0.24, (0.38, 0.12, 0.98)), (0.36, (0.44, 0.1, 1.62)), (0.66, (0.42, 0.14, 1.64)), (1, (0.3, 0.38, 1.24)))
    hand(p, "L", place, keys(t, (0, (0.75, 0.1, 0.35)), (0.24, (1, -0.2, 0.05)), (0.38, (0.6, -0.1, 0.9)), (1, (0.75, 0.1, 0.35))), keys(t, (0, (0.25, -1, 0.35)), (0.24, (0, 0, 1)), (0.66, (-0.6, -0.1, 0.8)), (1, (0.25, -1, 0.35))), close=float(keys(t, (0, 0.12), (0.24, 0.4), (0.36, 0.05), (1, 0.12))))
    if t < 0.3:
        k = ease(t / 0.2)
        coin(p, np.array([0.46, 0.06, 1.34]) * (1 - k) + (place + np.array([0.2, 0, 0.06])) * k, (0.4 * (1 - k), 0, 1))
    elif t < 0.56:
        k = (t - 0.3) / 0.26
        coin(p, place + np.array([0.12, 0, 0.1 + 5.5 * k]), (0, 0, 1), flip=900 * k)
    elif t < 0.82:
        coin(p, AWAY, (0, 0, 1))
    else:
        k = ease((t - 0.82) / 0.18)
        coin(p, np.array([0.3, 0.32, 1.22]) + np.array([0.16, -0.26, 0.12]) * k, (0.9 * k, 0.2, 0.55), spin=360 * k)
    hand(p, "R", keys(t, (0, (0.22, -0.32, 1.42)), (0.24, (0.1, -0.44, 1.12)), (0.4, (0.24, -0.66, 1.66)), (0.66, (0.22, -0.68, 1.64)), (1, (0.22, -0.32, 1.42))), (0.6, -0.5 * up, 0.3 + 0.6 * up), (0.2, 0.8, 0.4 * up - 0.4), close=0.1, out=1.0)


def sleight(p, t):
    """E: one turn, and somebody else is standing there. Or nobody."""
    k = ease(t / 0.8)
    mid = math.sin(min(1.0, t / 0.8) * math.pi)
    p.move("hips", z=-0.09 - 0.1 * mid).rot("hips", z=-12 - 360 * k, x=8 * mid, y=3)
    p.rot("spine", y=4, z=-10 * mid).rot("chest", y=4, z=-6 - 14 * mid, x=5 * mid).rot("head", y=-4, z=16 + 26 * mid)
    cloth(p, back=6 + 44 * mid, side=-22 * mid, hat=-10 * mid)
    frame, hips = p.world("hips")
    left, right = frame @ np.array([0.12, 0.15, 0]), frame @ np.array([-0.12, -0.15, 0])
    legs(p, (left[0], left[1], 0.13 + 0.1 * mid), (right[0], right[1], 0.12 + 0.02 * mid), (20 * mid, 28 * mid), wide=0.3)
    chest, at = p.world("chest")
    for side, y in (("L", 1), ("R", -1)):
        reach = at + chest @ np.array([0.24 - 0.1 * mid, (0.36 + 0.26 * mid) * y, -0.06 + 0.18 * mid])
        hand(p, side, reach, chest @ np.array([0.7 - 0.6 * mid, 0.1 * y + 0.9 * mid * y, 0.2]), chest @ np.array([0.2 + 0.4 * mid, -y * (1 - mid), -0.6 * mid]), close=0.12, out=1.0)
    # The coin disappears in the turn and is back at the end of it.
    coin(p, AWAY if 0.16 < t < 0.7 else at + chest @ np.array([0.44, 0.04, -0.02]), chest @ np.array([0.6, 0.6, 0.55]), spin=360 * t)


def double(p, t):
    """R: both hands wide, chin up. Ladies and gentlemen."""
    dip = float(keys(t, (0, 0), (0.18, 1), (0.34, 0), (1, 0)))
    up = float(keys(t, (0.16, 0), (0.36, 1), (0.78, 1), (1, 0)))
    p.move("hips", z=-0.09 - 0.12 * dip + 0.09 * up).rot("hips", z=-8 * (1 - up), y=3 + 5 * dip - 4 * up)
    p.rot("spine", y=4 + 5 * dip - 8 * up).rot("chest", y=4 + 6 * dip - 12 * up, z=-4 * (1 - up)).rot("head", y=-4 + 8 * dip - 12 * up, z=10 * (1 - up))
    p.move("hat", z=0.09 * up * abs(wave(t, 2))).rot("hat", z=0)
    cloth(p, back=6 + 26 * up + 6 * wave(t, 4) * up, hat=10 * up)
    stance(p, (0.2, 0.22), (-0.16, -0.24), (22 * up, 22 * up))
    for side, y in (("L", 1), ("R", -1)):
        place = keys(t, (0, (0.26, 0.35 * y, 1.33)), (0.18, (0.36, 0.14 * y, 1.1)), (0.36, (0.2, 0.68 * y, 1.74)), (0.78, (0.18, 0.7 * y, 1.76)), (1, (0.26, 0.35 * y, 1.33)))
        hand(p, side, place, keys(t, (0, (0.8, 0.1 * y, 0.2)), (0.18, (0.8, -0.4 * y, -0.2)), (0.36, (0.25, 0.65 * y, 0.8)), (0.78, (0.25, 0.65 * y, 0.8)), (1, (0.8, 0.1 * y, 0.2))), keys(t, (0, (0.2, -y, 0)), (0.36, (0.9, -0.2 * y, 0.1)), (0.78, (0.9, -0.2 * y, 0.1)), (1, (0.2, -y, 0))), close=0.12 - 0.1 * up, out=1.0)
    at = keys(t, (0, (0.46, 0.06, 1.34)), (0.18, (0.5, 0, 1.12)), (0.36, (0.3, 0, 2.78)), (0.78, (0.3, 0, 2.8)), (1, (0.46, 0.06, 1.34)))
    coin(p, at, (1, 0, 0.1), spin=0, flip=0) if t < 0.18 else coin(p, at, (math.cos(t * 50), math.sin(t * 50), 0.1))


def stun(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.12, y=0.05 * c, x=0.03 * s).rot("hips", x=7 * c, y=4 * s, z=8 * s)
    p.rot("spine", y=7 + 3 * s, x=4 * c).rot("chest", y=6, x=4 * c).rot("head", y=14 + 7 * s, x=16 * c, z=12 * s)
    p.rot("hat", x=-9 * c, y=6 * s)
    cloth(p, back=8 + 4 * s, side=5 * c, hat=9 * s)
    stance(p, (0.12, 0.23), (-0.14, -0.24))
    for side, y in (("L", 1), ("R", -1)):
        hand(p, side, (0.24 + 0.05 * s, (0.46 + 0.05 * c * y) * y, 0.98 + 0.04 * s * y), (0.35, 0.2 * y, -0.9), (0.1, -y, 0), close=0.3)
    # It has fallen down and cannot decide either.
    a = t * math.tau * 2
    coin(p, (0.62, 0.42, 0.09), (0.32 * math.cos(a), 0.32 * math.sin(a), 1), spin=0)


def death(p, t):
    """Turns once more, loses the hat, lies down. The coin runs a last circle and falls: nobody looks which side."""
    turn_ = ease(t / 0.36)
    fall = ease((t - 0.2) / 0.3)
    down = ease((t - 0.42) / 0.16)
    p.move("hips", z=-0.09 - 0.42 * fall - 0.34 * down, x=-0.1 * fall - 0.26 * down).rot("hips", z=-12 - 200 * turn_ * 0 + 24 * turn_, y=-18 * fall - 62 * down, x=6 * fall)
    p.rot("spine", y=6 * fall - 8 * down, z=10 * fall).rot("chest", y=8 * fall - 8 * down).rot("head", y=14 * fall - 6 * down, x=12 * down, z=14 * down)
    cloth(p, back=-6 + 6 * (1 - fall))
    p.move("hat", x=0.02, z=0.1 * math.sin(ease((t - 0.3) / 0.34) * math.pi) + 0.14 * down, y=0.05 * down).rot("hat", y=-34 * down, x=-14 * down)
    lie = np.array([0.55, 0.0, 0.11])
    legs(p, tuple(np.array([0.24, 0.19, 0.11]) * (1 - down) + (lie + (0.12, 0.24, 0.0)) * down), tuple(np.array([-0.24, -0.21, 0.11]) * (1 - fall) + (lie + (-0.12, -0.24, 0.02)) * fall), (-60 * down, -50 * down), wide=0.5 + 0.5 * down)
    frame, chest = p.world("chest")
    for side, y in (("L", 1), ("R", -1)):
        reach = keys(t, (0, (0.26, 0.35 * y, 1.33)), (0.3, (0.3, 0.6 * y, 1.6)), (0.6, (-0.55, 0.78 * y, 0.14)), (1, (-0.5, 0.8 * y, 0.08)))
        hand(p, side, reach, keys(t, (0, (0.8, 0, 0.2)), (0.3, (0.3, 0.3 * y, 0.9)), (0.6, (-0.4, 0.9 * y, 0.1)), (1, (-0.4, 0.9 * y, -0.05))), keys(t, (0, (0, -y, 0)), (0.6, (0, 0, 1)), (1, (0, 0, 1))), close=0.25, out=1.0, drop=0.0)
    a = 5.4 * ease((t - 0.1) / 0.62)
    flat = ease((t - 0.62) / 0.24)
    ring = np.array([0.52 + 0.36 * math.cos(a), 0.52 + 0.36 * math.sin(a), 0.0])
    drop = keys(t, (0, 1.34), (0.14, RADIUS), (1, RADIUS))
    side = np.array([math.cos(a), math.sin(a), 0])
    wobble = np.array([math.cos(t * 55), math.sin(t * 55), 0]) * 0.18 * math.sin(flat * math.pi)
    height = float(drop) * (1 - flat) + 0.045 * flat
    coin(p, ring + (0, 0, height), side * (1 - flat) + wobble + np.array([0, 0, 0.15 + flat]), spin=-700 * ease(t / 0.7))


def victory(p, t):
    """Toss, catch, a look under the hand, and a bow for everybody who lost money."""
    throw = float(keys(t, (0, 0), (0.08, 1), (0.14, 0), (1, 0)))
    look = float(keys(t, (0.32, 0), (0.42, 1), (0.54, 1), (0.6, 0)))
    bow = float(keys(t, (0.56, 0), (0.7, 1), (0.88, 1), (1, 0)))
    p.move("hips", z=-0.025 - 0.08 * throw - 0.08 * bow, y=-0.045 * (1 - bow)).rot("hips", x=5 * (1 - bow), z=10 * (1 - bow), y=16 * bow)
    p.rot("spine", y=-1 + 12 * bow, x=-3 * (1 - bow)).rot("chest", y=-1 + 16 * bow + 6 * look, x=-4 * (1 - bow), z=-6 * (1 - bow)).rot("head", y=2 + 16 * look + 4 * bow - 24 * float(keys(t, (0.1, 0), (0.18, 1), (0.28, 0))), x=5 * (1 - bow), z=4 * (1 - bow))
    cloth(p, back=3 - 14 * bow)
    stance(p, (0.15 + 0.14 * bow, 0.2), (-0.05 - 0.12 * bow, -0.15), (-14 * bow, 0))
    tip = np.array([0.42, 0.42, 1.4])
    rest = tip + (-0.1, 0.02, -0.21)
    _, chest = p.world("chest")
    wrist = keys(t, (0, rest), (0.08, rest + (0.03, -0.02, -0.18)), (0.14, rest + (0.02, 0, 0.14)), (0.32, (0.36, 0.2, 1.24)), (0.54, (0.36, 0.2, 1.26)), (0.72, chest + (0.1, 0.72, 0.12)), (0.88, chest + (0.1, 0.72, 0.12)), (1, rest))
    hand(p, "L", wrist, keys(t, (0, (0.45, -0.1, 1)), (0.14, (0.5, -0.1, 0.9)), (0.32, (0.3, -1, 0.05)), (0.54, (0.3, -1, 0.05)), (0.72, (-0.1, 1, 0.35)), (0.88, (-0.1, 1, 0.35)), (1, (0.45, -0.1, 1))), keys(t, (0, (-0.5, -0.4, 0.6)), (0.32, (0, 0, -1)), (0.54, (0, 0, -1)), (0.72, (0.6, 0, 0.8)), (0.88, (0.6, 0, 0.8)), (1, (-0.5, -0.4, 0.6))), close=0.1)
    hip = np.array([0.03, -0.3, 1.1])
    _, hat = p.world("hat")
    cover = np.array([0.4, -0.02, 1.4 - 0.0 * look])
    front = np.array([chest[0] + 0.34, 0.02, chest[2] - 0.16])
    place = keys(t, (0, hip), (0.22, hip), (0.32, cover), (0.4, cover), (0.46, cover + (0.0, -0.16, 0.22)), (0.54, cover + (0.0, -0.16, 0.2)), (0.7, front), (0.88, front), (1, hip))
    hand(p, "R", place, keys(t, (0, (0.75, 0.55, -0.45)), (0.32, (0.35, 0.9, 0)), (0.54, (0.35, 0.8, 0.5)), (0.7, (0.1, 0.95, 0.1)), (0.88, (0.1, 0.95, 0.1)), (1, (0.75, 0.55, -0.45))), keys(t, (0, (0, 1, 0.1)), (0.32, (0, 0, -1)), (0.54, (0.2, 0.2, -1)), (0.7, (-1, 0, 0)), (0.88, (-1, 0, 0)), (1, (0, 1, 0.1))), close=0.2, out=1.1, drop=0.1)
    if t < 0.1:
        a = t / 0.1 * math.tau
        coin(p, wrist + (0.1, -0.02, 0.21 + RADIUS + 0.03), (math.cos(a), math.sin(a), 0))
    elif t < 0.32:
        k = (t - 0.1) / 0.22
        coin(p, np.array([0.42, 0.3 - 0.2 * k, 1.75 - 0.44 * k + 4 * 0.95 * k * (1 - k)]), (0, 0, 1), flip=1080 * k)
    elif t < 0.6:
        coin(p, wrist + (0.06, -0.18, 0.055), (0, 0, 1))
    elif t < 0.86:
        coin(p, wrist + (0.02, 0.14, 0.3 + 0.0 * bow), (1, 0.1, 0.35), spin=300 * t)
    else:
        a = ease((t - 0.86) / 0.14) * math.tau
        coin(p, wrist + (0.1 * ease((t - 0.86) / 0.14), 0.14 - 0.16 * ease((t - 0.86) / 0.14), 0.3 + 0.21 * ease((t - 0.86) / 0.14)), (math.cos(a), math.sin(a), 0.35 * (1 - ease((t - 0.86) / 0.14))))


def recall(p, t):
    """Sits down on the ground and spins the coin like a top. The house always waits."""
    b = wave(t)
    p.move("hips", z=-0.8, x=-0.12).rot("hips", y=-4, x=2 * b)
    p.rot("spine", y=12).rot("chest", y=10 + 1.5 * b).rot("head", y=8 + 3 * wave(t, 2), z=9 * wave(t, 1, 0.1), x=6 * b)
    cloth(p, back=48)
    legs(p, (0.36, 0.08, 0.15), (0.2, -0.12, 0.13), (-10, -10), wide=2.6, knee=0.35)
    a = t * math.tau * 5
    coin(p, (0.92 + 0.05 * b, 0.07 * wave(t, 1, 0.25), RADIUS + 0.02), (math.cos(a), math.sin(a), 0.1 * b))
    hand(p, "L", (0.42, 0.42, 0.52), (0.7, -0.5, -0.35), (0, -0.2, -1), close=0.35, out=1.0)
    hand(p, "R", (0.62, -0.32, 0.82 + 0.03 * wave(t, 2)), (0.8, 0.35, -0.3), (0.0, 0.5, -0.8), close=0.25 + 0.2 * max(0, wave(t, 2)), out=1.0)


def taunt(p, t):
    """Heads: I win. Turn. Tails: you lose."""
    out = float(keys(t, (0, 0), (0.12, 1), (0.78, 1), (0.92, 0)))
    flip = float(keys(t, (0.3, 0), (0.42, 180), (1, 180)))
    point = float(keys(t, (0.1, 0), (0.18, 1), (0.28, 1), (0.36, 0), (0.46, 1), (0.6, 1), (0.74, 0)))
    b = wave(t, 4) * out
    p.move("hips", z=-0.025 + 0.012 * b, y=-0.045).rot("hips", x=5, z=10 - 6 * out)
    p.rot("spine", x=-3, y=-1 + 4 * out).rot("chest", x=-4, y=-1 + 5 * out, z=-6 + 8 * out).rot("head", x=5 + 10 * out * (1 if t < 0.36 else -1), y=2 + 2 * b, z=4 + 6 * out)
    cloth(p, back=3 + 2 * b, hat=4 * b)
    stance(p, (0.15 + 0.1 * out, 0.2), (-0.05, -0.15))
    tip = np.array([0.42, 0.42, 1.4])
    show = np.array([0.6, 0.34, 1.32])
    at = tip + (show - tip) * out
    hand(p, "L", at + (-0.1 - 0.08 * out, 0.02, -0.21 + 0.06 * out), (0.45 + 0.4 * out, -0.1, 1 - 0.4 * out), (-0.5, -0.4 * (1 - out), 0.6), close=0.1)
    a = ease(t / 0.12) * math.tau if t < 0.5 else (ease((t - 0.8) / 0.18) + 1) * math.tau
    way = np.array([math.cos(a), math.sin(a), 0.25 * out])
    # At the end it has turned back by itself.
    coin(p, at + (0.06 * out, 0, RADIUS + 0.03), way, flip=flip if t < 0.86 else 180 + 180 * ease((t - 0.86) / 0.12))
    hip = np.array([0.03, -0.3, 1.1])
    tap = np.array([0.52, 0.02, 1.62 + 0.02 * wave(t, 8)])
    hand(p, "R", hip + (tap - hip) * point, np.array([0.75, 0.55, -0.45]) * (1 - point) + np.array([0.6, 0.85, 0]) * point, np.array([0, 1, 0.1]) * (1 - point) + np.array([-0.2, 0.2, -1]) * point, close=0.3, out=1.1, drop=0.1)


def clips():
    return [
        Clip("idle", 3.4, idle, loop=True, rate=20),
        Clip("ready", 2.0, ready, loop=True, rate=20),
        Clip("run", 0.62, run, loop=True, marks={"stride": 3.39}),
        Clip("attack1", 0.75, flick, marks={"hit": 0.26}),
        Clip("attack2", 0.75, snap, marks={"hit": 0.26}),
        Clip("castQ", 0.62, toss, marks={"hit": 0.24}),
        Clip("castW", 0.75, call_it, marks={"hit": 0.23}),
        Clip("castE", 0.5, sleight, marks={"hit": 0.08}),
        Clip("castR", 1.0, double, marks={"hit": 0.33}),
        Clip("stun", 1.1, stun, loop=True, rate=24),
        Clip("death", 1.5, death, rate=36),
        Clip("victory", 3.8, victory, rate=30),
        Clip("recall", 2.4, recall, loop=True, rate=24),
        Clip("taunt", 2.8, taunt),
    ]
