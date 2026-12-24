"""How Dunmarrow moves: like a hillside that has changed its mind. The mound comes last, the claws hang low."""

import math

import numpy as np

from forge.body import gait, legs, open_hand, wave
from forge.rig import Clip, ease, keys

def hand(p, side, wrist, fingers, palm, close=0.0, out=0.7, drop=0.2):
    """Brings a claw somewhere. `close` goes from -0.4 (spread) to 1 (a fist)."""
    open_hand(p, side, wrist, fingers, palm, out, drop)
    bend = close if side == "R" else -close
    p.rot("claw" + side, x=62 * bend).rot("tip" + side, x=78 * bend).rot("thumb" + side, x=30 * bend)


def stance(p, left=(0.2, 0.32), right=(-0.2, -0.33)):
    legs(p, (left[0], left[1], 0.14), (right[0], right[1], 0.14), wide=0.35)


def cloth(p, front=0.0, back=0.0, side=0.0):
    p.rot("skirtF", x=side, y=-front).rot("skirtF2", x=side, y=-front * 0.8)
    p.rot("skirtB", x=side, y=back).rot("skirtB2", x=side, y=back * 0.8)


def hill(p, nod=0.0, roll=0.0, stones=0.0):
    p.rot("mound", x=roll, y=nod).rot("stones", x=roll * 0.6 + stones, y=nod * 0.7)


def idle(p, t):
    """Breathes, though there is nothing left to breathe with. A little earth would fall off if he moved."""
    b = wave(t)
    p.move("hips", z=-0.05 + 0.012 * b).rot("hips", x=1.5, z=5)
    p.rot("spine", y=5 + 1.4 * b).rot("chest", y=5 + 1.8 * b, z=-4)
    p.rot("head", y=5 - 2.4 * b, z=-6 + 13 * wave(t, 1, 0.12), x=2 * wave(t, 1, 0.3)).rot("jaw", y=5 + 3 * b)
    hill(p, nod=1.6 * wave(t, 1, -0.1))
    cloth(p, front=1 + b, back=2 + b)
    stance(p, (0.14, 0.34), (-0.1, -0.35))
    for side, y in (("L", 1), ("R", -1)):
        hand(p, side, (0.3 + 0.02 * b, (0.84 + 0.01 * b) * y, 0.86 + 0.016 * wave(t, 1, 0.05)), (0.22, 0.02 * y, -1), (0.15, -y, -0.1), close=0.16 + 0.05 * wave(t, 1, 0.2 * y))


def ready(p, t):
    b = wave(t)
    p.move("hips", z=-0.17 + 0.014 * b).rot("hips", z=-8, y=5)
    p.rot("spine", y=8).rot("chest", y=6 + 1.6 * b, z=-6).rot("head", y=-8, z=12).rot("jaw", y=12 + 3 * b)
    hill(p, nod=1.6 * wave(t, 1, -0.12))
    cloth(p, front=4, back=4 + b)
    stance(p, (0.34, 0.36), (-0.32, -0.38))
    hand(p, "R", (0.62, -0.86 + 0.02 * b, 1.12 + 0.03 * b), (0.75, 0.2, -0.5), (0.1, 0.8, -0.6), close=-0.05 + 0.08 * b)
    hand(p, "L", (0.72, 0.72, 1.22 + 0.03 * wave(t, 1, 0.3)), (0.8, -0.25, -0.35), (0.1, -0.8, -0.6), close=0.02 + 0.08 * wave(t, 1, 0.4))


def run(p, t):
    """Long low strides. The arms swing like bells and the knuckles nearly touch the ground."""
    s, c = wave(t), wave(t, 1, 0.25)
    bounce = abs(wave(t, 1, 0.08))
    p.move("hips", z=-0.16 + 0.1 * bounce, y=0.05 * c).rot("hips", y=16, z=10 * s, x=5 * c)
    p.rot("spine", y=10, z=-8 * s, x=-3 * c).rot("chest", y=6, z=-11 * s, x=-3 * c).rot("head", y=-24, z=10 * s).rot("jaw", y=10 + 5 * bounce)
    hill(p, nod=5 * wave(t, 2, 0.8), roll=4 * wave(t, 1, 0.1), stones=3 * wave(t, 1, 0.0))
    cloth(p, front=-6 + 8 * wave(t, 2, 0.2), back=20 + 8 * wave(t, 2, 0.1), side=5 * s)
    left, right = gait(t, step=0.46, ground=0.14, lift=0.32)
    legs(p, (left[0], 0.26, left[1]), (right[0], -0.26, right[1]), (left[2], right[2]), knee=1.3, wide=0.3)
    _, chest = p.world("chest")
    for side, y, k in (("L", 1, wave(t, 1, 0.5)), ("R", -1, wave(t))):
        reach = 0.12 + 0.52 * k
        hand(p, side, (chest[0] + reach, 0.78 * y, 0.68 + 0.36 * abs(k) ** 1.5 + 0.1 * (k > 0) * k), (0.5 * k + 0.1, 0.05 * y, -1), (-0.5, -0.8 * y, 0), close=0.5 - 0.25 * k, out=0.6)


def _swipe(p, t, side):
    """One claw, from far behind to far in front."""
    y = 1 if side == "L" else -1
    other = "R" if side == "L" else "L"
    sw = float(keys(t, (0, 0), (0.24, -1), (0.4, 1), (0.62, 0.8), (1, 0)))
    dip = float(keys(t, (0.12, 0), (0.36, 1), (0.62, 0.6), (1, 0)))
    p.move("hips", z=-0.17 - 0.1 * dip, x=0.12 * dip - 0.05 * max(0, -sw)).rot("hips", z=-8 - 12 * sw * y * 1.0, y=5 + 6 * dip)
    p.rot("spine", y=8 + 4 * dip, z=-9 * sw * y).rot("chest", y=6 + 6 * dip, z=-6 - 20 * sw * y, x=5 * dip * y).rot("head", y=-8, z=12 + 24 * sw * y).rot("jaw", y=12 + 16 * dip)
    hill(p, nod=6 * wave(t, 1, 0.9) * dip, roll=6 * sw * y)
    cloth(p, front=4, back=6, side=8 * sw * y)
    stance(p, (0.36, 0.36), (-0.34, -0.38))
    place = keys(t, (0, (0.65, 0.8 * y, 1.15)), (0.24, (0.02, 1.2 * y, 1.8)), (0.33, (0.86, 0.72 * y, 1.5)), (0.42, (1.12, -0.12 * y, 1.02)), (0.6, (0.82, -0.42 * y, 0.86)), (1, (0.65, 0.8 * y, 1.15)))
    point = keys(t, (0, (0.75, -0.2 * y, -0.5)), (0.24, (0.1, 0.7 * y, 0.8)), (0.33, (1, 0.3 * y, 0.05)), (0.42, (0.75, -0.75 * y, -0.35)), (0.6, (0.4, -0.9 * y, -0.4)), (1, (0.75, -0.2 * y, -0.5)))
    palm = keys(t, (0, (0.1, -0.8 * y, -0.6)), (0.24, (0.9, -0.4 * y, 0.1)), (0.33, (0.1, -1 * y, -0.3)), (0.42, (-0.6, -0.7 * y, -0.2)), (0.6, (-0.9, -0.3 * y, 0)), (1, (0.1, -0.8 * y, -0.6)))
    hand(p, side, place, point, palm, close=float(keys(t, (0, 0), (0.22, -0.3), (0.4, 0.35), (0.62, 0.45), (1, 0))), out=0.9)
    hand(p, other, (0.5 - 0.35 * dip, -0.92 * y, 1.02), (0.4, 0.1 * y, -0.8), (0, 0.9 * y, -0.3), close=0.25)


def swipe(p, t):
    _swipe(p, t, "R")


def swipe_back(p, t):
    _swipe(p, t, "L")


def rake(p, t):
    """Q: reaches far out, digs in, and pulls the ground toward him."""
    far = float(keys(t, (0, 0), (0.18, -0.4), (0.36, 1), (0.66, -0.15), (1, 0)))
    low = float(keys(t, (0.05, 0), (0.34, 1), (0.6, 0.8), (1, 0)))
    p.move("hips", z=-0.17 - 0.24 * low, x=0.24 * far).rot("hips", z=-8 + 14 * far, y=5 + 16 * low)
    p.rot("spine", y=8 + 6 * low, z=9 * far).rot("chest", y=6 + 10 * max(0, far), z=-6 + 16 * far, x=4 * low).rot("head", y=-8 - 26 * low, z=8 - 18 * far).rot("jaw", y=10 + 14 * low)
    hill(p, nod=9 * far)
    cloth(p, front=-8 * low, back=10 * low)
    stance(p, (0.44, 0.4), (-0.46, -0.4))
    place = keys(t, (0, (0.65, -0.8, 1.15)), (0.18, (0.25, -1.0, 1.6)), (0.3, (1.15, -0.62, 1.05)), (0.37, (1.42, -0.42, 0.52)), (0.66, (0.5, -0.5, 0.5)), (0.78, (0.46, -0.62, 0.7)), (1, (0.65, -0.8, 1.15)))
    point = keys(t, (0, (0.75, 0.2, -0.5)), (0.18, (0.3, -0.3, 0.9)), (0.3, (1, 0.1, -0.1)), (0.37, (0.45, 0.1, -1)), (0.66, (0.1, 0.1, -1)), (1, (0.75, 0.2, -0.5)))
    hand(p, "R", place, point, keys(t, (0, (0.1, 0.8, -0.6)), (0.2, (0.9, 0.2, -0.3)), (0.37, (-1, 0.1, -0.3)), (0.7, (-1, 0.2, 0)), (1, (0.1, 0.8, -0.6))), close=float(keys(t, (0, 0), (0.25, -0.35), (0.38, 0.1), (0.6, 0.4), (1, 0))), out=0.8, drop=-0.1)
    hand(p, "L", (0.55 - 0.1 * low, 0.86, 1.05 - 0.28 * low), (0.3, 0.1, -1), (0, -1, 0), close=0.3)


def muster(p, t):
    """W: both fists into the earth. Somebody below gets the message."""
    up = float(keys(t, (0, 0), (0.2, 1), (0.34, 0), (1, 0)))
    hit = float(keys(t, (0.22, 0), (0.34, 1), (0.6, 0.85), (1, 0)))
    p.move("hips", z=-0.17 + 0.12 * up - 0.3 * hit, x=0.1 * hit).rot("hips", y=5 - 10 * up + 14 * hit, z=-3)
    p.rot("spine", y=8 - 12 * up + 14 * hit).rot("chest", y=6 - 14 * up + 14 * hit, z=-2).rot("head", y=-8 - 4 * up - 26 * hit, z=4).rot("jaw", y=12 + 20 * hit)
    hill(p, nod=-6 * up + 10 * float(keys(t, (0.3, 0), (0.42, 1), (0.6, 0))))
    cloth(p, front=8 * up - 10 * hit, back=16 * hit)
    stance(p, (0.36, 0.42), (-0.36, -0.44))
    for side, y in (("L", 1), ("R", -1)):
        place = keys(t, (0, (0.65, 0.8 * y, 1.15)), (0.2, (0.42, 0.66 * y, 2.3)), (0.28, (0.92, 0.5 * y, 1.8)), (0.35, (0.94, 0.38 * y, 0.36)), (0.6, (0.92, 0.4 * y, 0.38)), (1, (0.65, 0.8 * y, 1.15)))
        point = keys(t, (0, (0.75, -0.2 * y, -0.5)), (0.2, (0.2, -0.1 * y, 1)), (0.28, (1, 0, 0.1)), (0.35, (0.25, 0, -1)), (0.6, (0.25, 0, -1)), (1, (0.75, -0.2 * y, -0.5)))
        hand(p, side, place, point, (0.2, -y, -0.4), close=float(keys(t, (0, 0), (0.18, 0.9), (0.62, 0.95), (1, 0))), out=0.9)


def goods(p, t):
    """E: pulls the old gold up out of the ground and wraps it around himself."""
    up = float(keys(t, (0, 0), (0.2, -0.6), (0.48, 1), (0.72, 0.8), (1, 0)))
    p.move("hips", z=-0.17 + 0.14 * up).rot("hips", y=5 - 8 * up, z=-4)
    p.rot("spine", y=8 - 10 * up).rot("chest", y=6 - 14 * up).rot("head", y=-8 - 12 * up, z=6).rot("jaw", y=10 + 14 * max(0, up))
    hill(p, nod=-5 * up)
    cloth(p, front=10 * up, back=10 * up)
    stance(p, (0.3, 0.38), (-0.28, -0.4))
    for side, y in (("L", 1), ("R", -1)):
        k = max(0, up)
        place = np.array([0.6 + 0.12 * k, (0.62 - 0.12 * k) * y, 0.95 + 0.62 * up])
        hand(p, side, place, (0.5, -0.35 * y, 0.9 * up + 0.05), (-0.4, -0.5 * y, 0.9), close=0.35 - 0.3 * k, out=1.0)


def funeral(p, t):
    """R: calls the tombs up, slowly, with both arms, like somebody who lifts a lid."""
    down = float(keys(t, (0, 0), (0.24, 1), (0.4, 0.7), (0.52, 0)))
    up = float(keys(t, (0.3, 0), (0.52, 1), (0.8, 0.9), (1, 0)))
    p.move("hips", z=-0.17 - 0.26 * down + 0.14 * up, x=0.06 * down).rot("hips", y=5 + 12 * down - 8 * up, z=-2)
    p.rot("spine", y=8 + 8 * down - 12 * up).rot("chest", y=6 + 10 * down - 18 * up).rot("head", y=-8 - 10 * down - 14 * up, z=4).rot("jaw", y=8 + 26 * up)
    hill(p, nod=8 * down - 8 * up, stones=3 * wave(t, 6) * up)
    cloth(p, front=-6 * down + 12 * up, back=12 * down + 8 * up)
    stance(p, (0.36, 0.42), (-0.34, -0.44))
    for side, y in (("L", 1), ("R", -1)):
        place = keys(t, (0, (0.65, 0.8 * y, 1.15)), (0.24, (0.86, 0.56 * y, 0.52)), (0.52, (0.62, 0.98 * y, 2.42)), (0.8, (0.6, 1.0 * y, 2.38)), (1, (0.65, 0.8 * y, 1.15)))
        point = keys(t, (0, (0.75, -0.2 * y, -0.5)), (0.24, (0.6, 0.1 * y, -0.7)), (0.4, (0.9, 0.2 * y, 0.1)), (0.52, (0.35, 0.35 * y, 1)), (0.8, (0.3, 0.3 * y, 1)), (1, (0.75, -0.2 * y, -0.5)))
        hand(p, side, place, point, keys(t, (0, (0.1, -0.8 * y, -0.6)), (0.24, (0.4, 0, 1)), (0.52, (-0.6, -0.8 * y, 0.3)), (0.8, (-0.6, -0.8 * y, 0.3)), (1, (0.1, -0.8 * y, -0.6))), close=float(keys(t, (0, 0), (0.24, 0.1), (0.52, 0.4), (0.8, 0.45), (1, 0))), out=1.0)


def stun(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.22, y=0.06 * c, x=0.03 * s).rot("hips", y=8 + 3 * s, x=6 * c)
    p.rot("spine", y=11 + 3 * s, x=4 * c).rot("chest", y=8).rot("head", y=16 + 6 * s, x=14 * c, z=9 * s).rot("jaw", y=24 + 4 * s)
    p.rot("crown", x=-8 * c, y=6)
    hill(p, roll=-4 * c, stones=5 * s)
    cloth(p, back=3 * s, side=4 * c)
    stance(p, (0.2, 0.38), (-0.22, -0.4))
    for side, y in (("L", 1), ("R", -1)):
        hand(p, side, (0.42 + 0.06 * s, (0.82 + 0.04 * c * y) * y, 0.72 + 0.04 * s), (0.1, 0.1 * y, -1), (0, -y, 0), close=0.2)


def death(p, t):
    """Kneels, bows, and becomes a hill again."""
    kneel = ease(t / 0.34)
    fold = ease((t - 0.3) / 0.42) ** 1.4
    settle = ease((t - 0.74) / 0.2)
    p.move("hips", z=-0.17 * (1 - kneel) - 0.62 * kneel - 0.18 * fold, x=-0.06 * kneel + 0.06 * fold).rot("hips", y=5 + 8 * kneel + 34 * fold)
    p.rot("spine", y=8 + 6 * kneel + 16 * fold).rot("chest", y=6 + 4 * kneel + 14 * fold).rot("head", y=8 * kneel + 12 * fold, z=10 * fold).rot("jaw", y=14 * kneel - 8 * settle)
    p.rot("crown", y=26 * ease((t - 0.52) / 0.2), x=10 * ease((t - 0.52) / 0.2)).move("crown", x=0.05 * settle, z=-0.02 * settle)
    hill(p, nod=-26 * fold, stones=6 * (1 - settle) * fold)
    cloth(p, front=-40 * kneel, back=22 * kneel)
    legs(p, (0.34 - 0.5 * kneel, 0.36, 0.14 + 0.02 * kneel), (-0.32 - 0.22 * kneel, -0.38, 0.14 + 0.02 * kneel), (64 * kneel, 64 * kneel), wide=0.4, knee=1.4)
    for side, y in (("L", 1), ("R", -1)):
        place = keys(t, (0, (0.65, 0.8 * y, 1.15)), (0.34, (0.6, 0.74 * y, 0.7)), (0.6, (0.86, 0.66 * y, 0.2)), (1, (0.92, 0.72 * y, 0.1)))
        hand(p, side, place, keys(t, (0, (0.75, -0.2 * y, -0.5)), (0.6, (0.8, 0.1 * y, -0.4)), (1, (1, 0.15 * y, -0.05))), (0, -0.2 * y, -1), close=0.1 + 0.15 * settle, out=1.0, drop=-0.3)


def victory(p, t):
    """Takes the crown of a long dead king, looks at it, and puts it back on."""
    up = float(keys(t, (0, 0), (0.22, 1), (0.8, 1), (1, 0)))
    off = float(keys(t, (0.2, 0), (0.36, 1), (0.6, 1), (0.76, 0)))
    b = wave(t, 2)
    p.move("hips", z=-0.05 + 0.03 * up).rot("hips", x=1.5, z=5)
    p.rot("spine", y=5 - 5 * up).rot("chest", y=5 - 8 * up + b, z=-4).rot("head", y=5 - 10 * up + 18 * off, z=-6 * (1 - up) - 6 * off).rot("jaw", y=6 + 10 * (up - off))
    hill(p, nod=-3 * up)
    cloth(p, front=3 * up, back=3 * up)
    stance(p, (0.16, 0.35), (-0.12, -0.36))
    p.move("crown", x=0.42 * off, y=-0.06 * off, z=-0.06 * off + 0.1 * math.sin(off * math.pi)).rot("crown", y=22 * off, z=70 * off)
    _, crown = p.world("crown")
    grip = crown + np.array([0.02, -0.36, 0.08])
    rest = np.array([0.3, -0.84, 0.86])
    hand(p, "R", rest + (grip - rest) * up, (0.2 + 0.1 * up, 0.75 * up, -1 + 1.25 * up), (0.1 + 0.3 * up, 0.8, -0.4 * up), close=0.2, out=0.9)
    hand(p, "L", (0.36, 0.84, 0.9 + 0.1 * up), (0.3, 0.0, -1), (0.1, -1, 0), close=0.2 + 0.5 * up)


def recall(p, t):
    """Sits down, folds his arms and lets the grass grow."""
    b = wave(t)
    p.move("hips", z=-0.62 + 0.01 * wave(t, 2), x=-0.1).rot("hips", y=2, x=1.2 * b)
    p.rot("spine", y=12).rot("chest", y=10 + 1.6 * wave(t, 2)).rot("head", y=14 + 2 * wave(t, 2, 0.1), x=3 * b).rot("jaw", y=3 + 2 * wave(t, 2))
    hill(p, nod=1.5 * wave(t, 2, -0.1), stones=1.5 * b)
    cloth(p, front=-58, back=26)
    legs(p, (0.62, 0.36, 0.16), (0.58, -0.38, 0.16), (-16, -16), wide=0.9, knee=0.9)
    for side, y in (("L", 1), ("R", -1)):
        hand(p, side, (0.72, 0.4 * y, 0.92 + 0.015 * b), (0.55, -0.75 * y, -0.25), (0, -0.2 * y, -1), close=0.25 + 0.04 * wave(t, 2, 0.2), out=1.1)


def taunt(p, t):
    """Knocks on the door in his back. Somebody knocks back. He bows to the enemy: there is room for one more."""
    turn_ = float(keys(t, (0, 0), (0.12, 1), (0.5, 1), (0.62, 0), (1, 0)))
    knock = max(0.0, wave(t, 11)) * float(keys(t, (0.1, 0), (0.15, 1), (0.32, 1), (0.36, 0)))
    answer = max(0.0, wave(t, 11, 0.4)) * float(keys(t, (0.36, 0), (0.39, 1), (0.5, 1), (0.53, 0)))
    bow = float(keys(t, (0.56, 0), (0.72, 1), (0.86, 1), (1, 0)))
    p.move("hips", z=-0.05 - 0.08 * bow).rot("hips", x=1.5, z=5 + 16 * turn_, y=8 * bow)
    p.rot("spine", y=5 + 8 * bow, z=8 * turn_).rot("chest", y=5 + 12 * bow, z=-4 + 16 * turn_).rot("head", y=5 - 6 * bow - 8 * turn_, z=-6 + 40 * turn_, x=-8 * turn_).rot("jaw", y=6 + 14 * (answer + bow))
    p.move("mound", x=-0.03 * answer).rot("light", y=0)
    hill(p, nod=5 * answer, stones=9 * answer * wave(t, 17))
    cloth(p, front=-5 * bow, back=8 * bow)
    stance(p, (0.2 + 0.14 * bow, 0.36), (-0.16, -0.37))
    frame, chest = p.world("chest")
    back = chest + frame @ np.array([-0.42 - 0.05 * knock, 0.74, 0.5])
    rest = np.array([0.3, 0.84, 0.86])
    hand(p, "L", rest + (back - rest) * turn_, np.array([0.2, 0.0, -1]) * (1 - turn_) + np.array([-0.75, -0.6, 0.2]) * turn_, np.array([0.1, -1, 0]) * (1 - turn_) + np.array([0.3, -0.5, -0.7]) * turn_, close=0.2 + 0.65 * turn_, out=1.0, drop=-0.2)
    open_ = np.array([0.95, -0.95, 1.12])
    calm = np.array([0.3, -0.84, 0.86])
    hand(p, "R", calm + (open_ - calm) * bow, np.array([0.2, 0, -1]) * (1 - bow) + np.array([0.8, -0.35, 0.05]) * bow, np.array([0.1, 1, 0]) * (1 - bow) + np.array([0, 0.25, 1]) * bow, close=0.2 - 0.15 * bow)


def clips():
    return [
        Clip("idle", 4.4, idle, loop=True, rate=15),
        Clip("ready", 2.4, ready, loop=True, rate=15),
        Clip("run", 0.84, run, loop=True, marks={"stride": 4.1}),
        Clip("attack1", 0.95, swipe, marks={"hit": 0.36}),
        Clip("attack2", 0.95, swipe_back, marks={"hit": 0.36}),
        Clip("castQ", 0.9, rake, marks={"hit": 0.33}),
        Clip("castW", 0.95, muster, marks={"hit": 0.32}),
        Clip("castE", 0.8, goods, marks={"hit": 0.3}),
        Clip("castR", 1.25, funeral, marks={"hit": 0.6}),
        Clip("stun", 1.3, stun, loop=True, rate=20),
        Clip("death", 1.7, death),
        Clip("victory", 3.4, victory, rate=20),
        Clip("recall", 3.0, recall, loop=True, rate=15),
        Clip("taunt", 3.0, taunt),
    ]
