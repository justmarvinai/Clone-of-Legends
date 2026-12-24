"""How Ysolde moves: a fencer who never hurries. The point of the blade is always on somebody."""

import math

import numpy as np

from forge.body import basis as frame
from forge.body import carry, gait, grab, legs
from forge.body import wave as SIN
from forge.rig import Clip, ease, keys

ANKLE = 0.12
# Where the fist closes around the hilt.
HOLD = np.array([-0.08, 0, 0])
# Standing at ease: hand at the hip, point on the ground in front of her like the tip of a cane.
EASE = np.array([0.3, -0.45, 1.16])
CANE = np.array([0.55, -0.32, -0.77])


def blade(p, hand, direction, roll=0.0):
    """Hilt at `hand`, point along `direction`, both in model space. The right hand follows."""
    rot = frame(np.asarray(direction, float), roll)
    carry(p, "blade", np.asarray(hand, float) - rot @ HOLD, rot)
    grab(p, "R", hand, rot[:, 0], out=0.75, drop=0.7)


def reach_out(p, offset, direction, roll=0.0):
    """Like `blade`, relative to the chest wherever it is, but not turned with it."""
    _, c = p.world("chest")
    blade(p, c + np.asarray(offset, float), direction, roll)


def left_hand(p, offset, axis=(0.2, 0.1, 1.0), out=0.8, drop=0.6):
    _, c = p.world("chest")
    grab(p, "L", c + np.asarray(offset, float), np.asarray(axis, float), out=out, drop=drop)


def stance(p, left=(0.1, 0.15), right=(-0.14, -0.15), pitch=(0, 0), lift=(0, 0)):
    legs(p, (left[0], left[1], ANKLE + lift[0]), (right[0], right[1], ANKLE + lift[1]), pitch)


def cloth(p, back=0.0, front=0.0, side=0.0, spread=0.0, braid=None):
    """Coat tails, braid, book and bills. They follow a moment later than the body."""
    p.rot("coatL", x=side + spread, y=back).rot("coatL2", x=side + spread, y=back * 0.9)
    p.rot("coatR", x=side - spread, y=back).rot("coatR2", x=side - spread, y=back * 0.9)
    p.rot("coatF", y=-front, x=side * 0.5)
    tail = back * 0.7 if braid is None else braid
    p.rot("braid1", y=tail * 0.6, x=side * 0.6).rot("braid2", y=tail, x=side).rot("braid3", y=tail, x=side)
    p.rot("book", y=back * 0.55, x=side * 0.8 - 3).rot("bill1", y=back * 1.1, x=side).rot("bill2", y=back * 1.2, x=side)


def idle(p, t):
    """Weight on one leg, the point of the blade on the ground, the other hand on the ledger."""
    b = SIN(t)
    p.move("hips", z=-0.012 + 0.007 * b, y=-0.035).rot("hips", x=-3, z=-8)
    p.rot("spine", x=4, y=-2 + 0.7 * b, z=4).rot("chest", y=-3 + 1.2 * b, x=2, z=2)
    look = ease((SIN(t, 1, 0.05) + 1) / 2)
    p.rot("head", y=4 - 1.4 * b, z=-6 + 16 * look, x=-3)
    cloth(p, back=1.5 + 1.5 * SIN(t, 1, 0.2), side=1.2 * SIN(t, 1, 0.45), spread=1)
    stance(p, (0.13, 0.16), (-0.06, -0.12))
    blade(p, EASE, CANE)
    top = p.place("book", (0.06, 0.45, 1.24))
    grab(p, "L", top + np.array([0, 0, 0.005 * b]), np.array([1.0, 0.1, -0.1]), out=1.0, drop=0.4)


def guard(p, t, low=0.0):
    """Side on, knees bent, blade level."""
    b = SIN(t)
    p.move("hips", z=-0.1 - low + 0.008 * b, x=-0.02).rot("hips", z=28)
    p.rot("spine", y=3, z=10).rot("chest", y=2 + 0.8 * b, z=14)
    p.rot("head", z=-46, y=2, x=-2)


def ready(p, t):
    b = SIN(t)
    guard(p, t)
    cloth(p, back=4 + 1.5 * SIN(t, 1, 0.2), side=1.5 * SIN(t, 1, 0.4), spread=3)
    legs(p, (-0.3, 0.2, ANKLE), (0.26, -0.13, ANKLE))
    reach_out(p, (0.46, -0.2, -0.08 + 0.012 * b), (1, 0.12, 0.12 + 0.03 * SIN(t, 1, 0.3)))
    left_hand(p, (-0.32, 0.34, 0.12), (0.3, 0.5, 0.8))


def run(p, t):
    """Long strides like a pair of compasses, the blade trails low beside her."""
    s, c = SIN(t), SIN(t, 1, 0.25)
    bounce = abs(SIN(t, 1, 0.08))
    p.move("hips", z=-0.09 + 0.065 * bounce).rot("hips", y=13, z=9 * s, x=2.5 * c)
    p.rot("spine", y=5, z=-8 * s).rot("chest", y=4, z=-11 * s)
    p.rot("head", y=-16, z=10 * s)
    left, right = gait(t, step=0.44, lift=0.36)
    legs(p, (left[0], 0.1, left[1]), (right[0], -0.1, right[1]), (left[2], right[2]), knee=1.5)
    p.rot("coatL", y=30 + 6 * SIN(t, 2, 0.1), x=5 * s + 4).rot("coatL2", y=16 + 11 * SIN(t, 2, 0.0), x=6 * s + 4)
    p.rot("coatR", y=30 + 6 * SIN(t, 2, 0.1), x=5 * s - 4).rot("coatR2", y=16 + 11 * SIN(t, 2, 0.0), x=6 * s - 4)
    p.rot("coatF", y=6 + 4 * SIN(t, 2))
    p.rot("braid1", y=26 + 5 * SIN(t, 2)).rot("braid2", y=24 + 9 * SIN(t, 2, 0.85), x=6 * s).rot("braid3", y=10 + 14 * SIN(t, 2, 0.7), x=9 * s)
    p.rot("book", y=14 + 9 * SIN(t, 2, 0.1), x=-8 - 4 * s).rot("bill1", y=34 + 12 * SIN(t, 2, 0.95)).rot("bill2", y=16 + 18 * SIN(t, 2, 0.8))
    _, chest = p.world("chest")
    blade(p, chest + np.array([-0.16 + 0.05 * s, -0.42, -0.4 + 0.02 * c]), (-0.86, -0.36, -0.3 + 0.05 * c))
    left_hand(p, (0.18 - 0.26 * s, 0.36, -0.22 + 0.06 * c), (0.5, -0.3, 0.8))


def thrust(p, out, deep, high=0.0, turn=0.0):
    """A lunge: the back leg stretches, the arm shoots forward, the other hand flies up behind."""
    p.move("hips", z=-0.1 - 0.17 * deep, x=-0.02 + 0.3 * deep).rot("hips", z=28 - 6 * deep + turn, y=6 * deep)
    p.rot("spine", y=3 + 7 * deep, z=10 - 8 * deep).rot("chest", y=2 + 3 * deep, z=14 - 26 * deep)
    p.rot("head", z=-46 + 36 * deep - turn, y=2 - 9 * deep, x=-2)
    legs(p, (-0.3 - 0.04 * deep, 0.2, ANKLE + 0.03 * deep), (0.26 + 0.5 * deep, -0.13, ANKLE + 0.18 * math.sin(math.pi * min(1, deep))), (30 * deep, 0))
    pull = 1 - out
    reach_out(p, (0.44 + 0.38 * out - 0.3 * max(0, -out), -0.2 + 0.04 * out, 0.0 + high * out), (1, 0.12 * pull, 0.1 * pull + high * 0.4))
    left_hand(p, (-0.32 - 0.24 * deep, 0.3 + 0.16 * deep, 0.12 + 0.3 * deep), (0.4, 0.5, 0.8))


def attack(first):
    def pose(p, t):
        back = float(keys(t, (0, 0), (0.2, 1), (0.3, 0)))
        out = float(keys(t, (0.2, 0), (0.3, 1), (0.42, 0.95), (0.85, 0)))
        if first:
            thrust(p, out - 0.7 * back * (out < 0.02), 0.62 * out)
            cloth(p, back=4 + 26 * out - 6 * back, spread=3 + 5 * out, side=0)
            return
        # The second one is a cut from the left shoulder down across.
        guard(p, 0.0, 0.05 * out)
        p.rot("spine", z=18 * back - 26 * out).rot("chest", z=16 * back - 34 * out, y=8 * out)
        p.rot("head", z=-30 * back + 44 * out)
        legs(p, (-0.3, 0.2, ANKLE), (0.26 + 0.16 * out, -0.13, ANKLE))
        a = math.radians(80 * back - 62 * out)
        lift = 0.55 * back - 0.4 * out
        reach_out(p, (0.36 + 0.14 * out, 0.02 + 0.3 * back - 0.36 * out, 0.05 + 0.24 * back - 0.16 * out), (math.cos(a), math.sin(a), lift + 0.05), roll=60 * back)
        left_hand(p, (-0.24, 0.36 - 0.05 * out, 0.05), (0.3, 0.5, 0.8))
        cloth(p, back=4 + 10 * out, spread=3, side=14 * back - 20 * out)

    return pose


def itemize(p, t):
    """Q: a full lunge. The coat arrives later than she does."""
    out = float(keys(t, (0.0, -0.4), (0.2, 1), (0.5, 0.96), (0.92, 0)))
    deep = float(keys(t, (0, 0), (0.24, 1), (0.52, 0.95), (0.95, 0)))
    thrust(p, out, 1.05 * deep, high=0.05)
    late = float(keys(t, (0.05, 0), (0.24, 1), (0.6, -0.12), (0.95, 0)))
    cloth(p, back=4 + 56 * late, spread=3 + 8 * late, side=4 * late, braid=10 + 50 * late)


def escrow(p, t):
    """W, while it lasts: the open ledger is her shield, everything is written down."""
    b = SIN(t)
    p.move("hips", z=-0.13 + 0.01 * b).rot("hips", z=-22)
    p.rot("spine", y=5, z=-8).rot("chest", y=4 + b, z=-12)
    p.rot("head", z=38, y=8 + 2 * SIN(t, 2), x=3)
    cloth(p, back=5 + 5 * SIN(t, 2, 0.2), spread=6 + 3 * SIN(t, 2), side=3 * SIN(t, 1, 0.4))
    legs(p, (0.27, 0.14, ANKLE), (-0.28, -0.2, ANKLE))
    _, c = p.world("chest")
    # Book held up in front with the left hand, the blade writes.
    hand = c + np.array([0.42, 0.16, 0.02 + 0.02 * b])
    _book_at(p, hand + np.array([0.06, 0, 0.27]), 16, -88)
    grab(p, "L", hand, np.array([0.1, 1.0, 0.15]), out=0.9, drop=0.7)
    dash = 0.12 * SIN(t, 4)
    blade(p, c + np.array([0.24, -0.38 + 0.03 * SIN(t, 4), 0.12]), (0.52, 0.6 + dash, 0.42 + 0.2 * SIN(t, 2)))


def _book_at(p, place, lean, spin):
    """Holds the ledger in front of her, cover outward."""
    from forge.shapes import turn

    i = p.skeleton.index("book")
    rot = turn(y=lean, z=spin)
    above, at = p.world(p.skeleton.parents[i])
    p.turns[i] = above.T @ rot
    middle = np.array([0.02, 0.44, 0.92])
    head = np.asarray(place, float) - rot @ (middle - p.skeleton.heads[i])
    p.moves[i] = above.T @ (head - at) - p.skeleton.offset(i)


def interest(p, t):
    """E: a flick of the wrist, the blade draws two quick circles."""
    k = float(keys(t, (0, 0), (0.25, 1), (0.7, 1), (1, 0)))
    guard(p, 0.0, 0.03 * k)
    cloth(p, back=4 + 6 * k, spread=3)
    legs(p, (-0.3, 0.2, ANKLE), (0.26, -0.13, ANKLE))
    a = math.tau * 2 * ease(t)
    wide = 0.75 * k
    reach_out(p, (0.44, -0.2, 0.06 * k), (1, 0.12 + wide * math.sin(a), 0.12 + wide * math.cos(a) * k))
    left_hand(p, (-0.32, 0.34, 0.12 + 0.12 * k), (0.3, 0.5, 0.8))


def foreclosure(p, t):
    """R: opens the ledger, tears out the page, nails it to the air with the point of the blade."""
    show = float(keys(t, (0, 0), (0.22, 1), (0.36, 1), (0.5, 0)))
    out = float(keys(t, (0.3, 0), (0.4, 1), (0.62, 1), (1, 0)))
    wind = float(keys(t, (0, 0), (0.24, 1), (0.33, 1), (0.4, 0)))
    p.move("hips", z=-0.1 - 0.16 * out + 0.04 * show, x=0.24 * out - 0.06 * wind).rot("hips", z=28 - 10 * out + 14 * wind, y=8 * out - 3 * wind)
    p.rot("spine", y=3 + 7 * out - 7 * wind, z=10).rot("chest", y=2 + 4 * out - 6 * wind, z=14 - 26 * out + 10 * wind)
    p.rot("head", z=-46 + 28 * out - 14 * wind, y=2 - 6 * out + 5 * show)
    legs(p, (-0.32, 0.2, ANKLE), (0.26 + 0.42 * out, -0.13, ANKLE), (26 * out, 0))
    cloth(p, back=6 + 40 * out - 12 * wind, spread=6, side=-6 * wind)
    reach_out(p, (0.44 + 0.38 * out - 0.5 * wind, -0.22 - 0.1 * wind, 0.06 + 0.32 * wind + 0.04 * out), (1, 0.1 - 0.1 * wind, 0.06 + 0.22 * wind))
    left_hand(p, (0.42 * show - 0.5 * out - 0.1, 0.3 + 0.12 * out, 0.16 + 0.16 * show + 0.2 * out), (0.2, 0.4, 0.9))
    p.rot("book", y=-26 * show, x=18 * show).rot("bill1", y=-20 * show + 50 * out).rot("bill2", y=60 * out)


def stun(p, t):
    s, c = SIN(t), SIN(t, 1, 0.25)
    p.move("hips", z=-0.1, x=0.02 * s, y=0.03 * c).rot("hips", y=5 + 3 * s, x=5 * c)
    p.rot("spine", y=12 + 3 * s, x=5 * c).rot("chest", y=10).rot("head", y=20 + 6 * s, x=12 * c, z=10 * s)
    cloth(p, back=-4 + 4 * s, side=5 * c, spread=4)
    stance(p, (0.17, 0.19), (-0.14, -0.2))
    reach_out(p, (0.1 + 0.03 * s, -0.42, -0.5), (0.5, -0.3, -0.85))
    left_hand(p, (0.26, 0.2, 0.34 + 0.03 * c), (0, 0.9, 0.5))


def death(p, t):
    """Reaches for the ledger, sinks to her knees over it, tips to the side."""
    knees = ease(t / 0.36)
    fall = ease((t - 0.44) / 0.36) ** 1.5
    p.move("hips", z=-0.6 * knees - 0.28 * fall, x=0.04 * knees, y=0.32 * fall).rot("hips", y=8 * knees * (1 - fall), x=-84 * fall)
    p.rot("spine", y=22 * knees - 12 * fall).rot("chest", y=20 * knees - 6 * fall, z=10 * fall)
    p.rot("head", y=24 * knees - 10 * fall, x=-8 * fall)
    cloth(p, back=10 * knees, side=-4 * fall, spread=6 * knees, braid=-14 * knees + 20 * fall)
    p.rot("legL", y=-22 * knees + 4 * fall).rot("legR", y=10 * knees + 12 * fall)
    p.rot("shinL", y=92 * knees - 34 * fall).rot("shinR", y=86 * knees - 44 * fall)
    p.rot("footL", y=38 * knees).rot("footR", y=38 * knees)
    drop = ease((t - 0.3) / 0.3)
    _, c = p.world("chest")
    if drop < 0.35:
        reach_out(p, (0.36, -0.34, -0.24 - 0.5 * drop), (0.6, -0.2, -0.6))
    else:
        at = np.array([0.5, -0.5 - 0.15 * drop, 0.62 * (1 - drop) + 0.06])
        carry(p, "blade", at, frame((0.9, -0.42, -0.1 * (1 - drop)), roll=88 * drop))
        p.rot("armR", x=-18, y=-50).rot("foreR", y=-26)
    p.rot("armL", y=-52 * knees, x=-10 * knees).rot("foreL", y=-46 * knees)


def victory(p, t):
    """Strikes through one line in the ledger, shuts it, tips her hat."""
    b = SIN(t, 2)
    p.move("hips", z=-0.012, y=-0.035).rot("hips", x=-3, z=-8)
    write = float(keys(t, (0, 0), (0.12, 1), (0.46, 1), (0.56, 0)))
    tip = float(keys(t, (0.55, 0), (0.68, 1), (0.86, 1), (1, 0)))
    p.rot("spine", x=4, y=-2 + 3 * write + 5 * tip, z=4).rot("chest", y=-3 + 5 * write + 6 * tip, x=2)
    p.rot("head", y=4 + 16 * write + 12 * tip, z=4 + 12 * write - 6 * tip, x=-3)
    cloth(p, back=2 + b, side=b, spread=1)
    stance(p, (0.13, 0.16), (-0.06, -0.12))
    _, c = p.world("chest")
    rest = EASE
    pen = c + np.array([0.3 + 0.06 * SIN(t, 5) * write, -0.26, -0.02])
    way = CANE * (1 - write) + np.array([0.5, 0.75, -0.18]) * write
    blade(p, rest * (1 - write) + pen * write, way)
    top = p.place("book", (0.06, 0.45, 1.24))
    hold = c + np.array([0.36, 0.2, -0.2])
    brim = p.place("head", (0.3, 0.12, 2.2))
    hand = top * (1 - write) * (1 - tip) + hold * write + brim * tip
    if write > 0.02:
        middle = p.place("book", (0.02, 0.44, 0.92))
        target = hold + np.array([0.0, 0.0, 0.1])
        _book_at(p, middle * (1 - write) + target * write, 60 * write, -80 * write)
    grab(p, "L", hand, np.array([0.8, 0.4 + 0.4 * tip, 0.1]), out=1.0, drop=0.4)


def recall(p, t):
    """Sits on her closed ledger as on a stool and goes through the bills until the bells carry her home."""
    b = SIN(t)
    p.move("hips", z=-0.5 + 0.006 * b, x=-0.04).rot("hips", y=-4, z=-6)
    p.rot("spine", y=9 + 0.8 * b).rot("chest", y=8 + 1.2 * b, z=4).rot("head", y=20 + 2.5 * SIN(t, 2), z=6 + 5 * SIN(t, 1, 0.3), x=3)
    cloth(p, back=-8 + 1.5 * SIN(t, 1, 0.2), side=1.2 * SIN(t, 1, 0.4), spread=10, braid=-12)
    legs(p, (0.42, 0.22, ANKLE), (0.34, -0.2, ANKLE))
    _book_at(p, np.array([-0.14, 0.02, 0.27]), 0, 90)
    p.rot("bill1", y=-20).rot("bill2", y=-30)
    blade(p, (0.3, -0.46, 1.02), (0.7, -0.22, -0.68))
    _, c = p.world("chest")
    count = 0.05 * abs(SIN(t, 2))
    grab(p, "L", c + np.array([0.32, 0.12, -0.24 + count]), np.array([0.2, 1.0, 0.3]), out=0.9, drop=0.6)


def taunt(p, t):
    """Bows a little, points the blade at the debtor and counts the coins that are missing with the other hand."""
    bow = float(keys(t, (0, 0), (0.12, 1), (0.24, 0)))
    point = float(keys(t, (0.2, 0), (0.32, 1), (0.84, 1), (0.98, 0)))
    p.move("hips", z=-0.012 - 0.05 * bow, y=-0.035 * (1 - point)).rot("hips", x=-3 * (1 - point), z=-8 + 22 * point, y=14 * bow)
    p.rot("spine", x=4 * (1 - point), y=-2 + 16 * bow, z=4).rot("chest", y=-3 + 12 * bow, z=2 + 6 * point)
    p.rot("head", y=4 + 6 * bow, z=2 - 26 * point, x=-3 + 9 * point)
    cloth(p, back=2 + 10 * bow, side=-3 * point, spread=2)
    stance(p, (0.13 - 0.2 * point, 0.17), (-0.06 + 0.26 * point, -0.13))
    _, c = p.world("chest")
    rest = EASE
    level = c + np.array([0.6, -0.2, 0.08])
    way = CANE * (1 - point) + np.array([1.0, 0.05, 0.02]) * point
    away = np.array([0, -0.12, 0.1]) * math.sin(math.pi * point)
    blade(p, rest * (1 - point) + level * point + away, way + np.array([0, -0.5, 0]) * math.sin(math.pi * point))
    beat = abs(SIN(t, 3.5)) * point * float(keys(t, (0.36, 0), (0.42, 1), (0.8, 1), (0.86, 0)))
    top = p.place("book", (0.06, 0.45, 1.24))
    palm = c + np.array([0.34 + 0.05 * beat, 0.34, -0.12 + 0.13 * beat])
    grab(p, "L", top * (1 - point) + palm * point, np.array([0.9, 0.4 * point, 0.15]), out=1.0, drop=0.5)


def clips():
    return [
        Clip("idle", 3.8, idle, loop=True, rate=15),
        Clip("ready", 2.2, ready, loop=True, rate=15),
        Clip("run", 0.66, run, loop=True, marks={"stride": 3.52}),
        Clip("attack1", 0.75, attack(True), marks={"hit": 0.29}),
        Clip("attack2", 0.75, attack(False), marks={"hit": 0.29}),
        Clip("castQ", 0.6, itemize, marks={"hit": 0.18}),
        Clip("castW", 1.4, escrow, loop=True, rate=20),
        Clip("castE", 0.5, interest, marks={"hit": 0.1}),
        Clip("castR", 1.0, foreclosure, marks={"hit": 0.39}),
        Clip("stun", 1.1, stun, loop=True, rate=20),
        Clip("death", 1.35, death),
        Clip("victory", 3.4, victory, rate=20),
        Clip("recall", 3.2, recall, loop=True, rate=15),
        Clip("taunt", 2.8, taunt),
    ]
