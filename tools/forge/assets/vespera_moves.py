"""How Vespera moves: like handwriting. Every gesture begins with a loop and ends with a point."""

import math

import numpy as np

from forge.body import basis as frame
from forge.body import carry, gait, grab, legs
from forge.body import wave as SIN
from forge.rig import Clip, axis_angle, ease, keys

ANKLE = 0.12
PANELS = 8
# Where the right hand holds the shaft, measured from the middle of the quill.
HOLD = np.array([0.12, 0, 0])


def pen(p, hand, direction, roll=0.0, slide=0.0):
    """The quill with its nib toward `direction`, held at `hand` in model space. The feather's wide side is up when `roll` is 0."""
    rot = frame(np.asarray(direction, float), roll)
    carry(p, "pen", np.asarray(hand, float) - rot @ (HOLD + (slide, 0, 0)), rot)
    grab(p, "R", hand, rot[:, 0], out=0.75, drop=0.7, size=0.88)
    return rot


def off(p, offset):
    _, c = p.world("chest")
    return c + np.asarray(offset, float)


def left_hand(p, offset, axis=(0.2, 0.1, 1.0), out=0.8, drop=0.6):
    grab(p, "L", off(p, offset), np.asarray(axis, float), out=out, drop=drop, size=0.88)


def second_hand(p, rot, hand, along):
    """The left hand holds the shaft as well."""
    grab(p, "L", np.asarray(hand, float) + rot[:, 0] * along, rot[:, 0], out=0.7, drop=0.7, size=0.88)


def feet(p, left=(0.1, 0.13), right=(-0.12, -0.13), pitch=(0, 0), lift=(0, 0)):
    legs(p, (left[0], left[1], ANKLE + lift[0]), (right[0], right[1], ANKLE + lift[1]), pitch)


def skirt(p, open=0.0, back=0.0, side=0.0, flutter=0.0, t=0.0):
    """Eight pages. `open` spreads all of them, `back` and `side` is wind. Knees push the pages in front of them away. Goes after the legs."""
    s = p.skeleton
    hips, middle = p.world("hips")
    knees = [hips.T @ (p.world(name)[1] - middle) for name in ("shinL", "shinR")]
    for i in range(PANELS):
        a = math.tau * i / PANELS
        out = np.array([math.cos(a), math.sin(a), 0])
        push = 0.0
        for knee in knees:
            far = float(knee[:2] @ out[:2]) - 0.1
            push = max(push, math.degrees(math.atan2(far, 0.5)) * 0.95 if far > 0 else 0.0)
        wind = -back * out[0] + side * out[1]
        lift = max(push, open + wind + flutter * SIN(t, 2, i * 0.37))
        p.turns[s.index(f"skirt{i}")] = axis_angle((-out[1], out[0], 0), -math.radians(max(-9.0, lift)))


def flow(p, t, back=0.0, turns=1, size=1.0, side=0.0):
    """Hair and ribbon: a slow wave that runs from the head to the ends. `back` pulls them level and straight."""
    for i, bone in enumerate(("hair1", "hair2", "hair3", "hair4")):
        k = (i + 1) / 4
        p.rot(bone, y=size * (5 + 5 * k) * SIN(t, turns, -0.17 * i) + back * 0.3, z=size * (4 + 5 * k) * SIN(t, turns, 0.3 - 0.21 * i) + side)
    for y, s in ((1, "L"), (-1, "R")):
        p.rot("lock" + s, y=4 * size * SIN(t, turns, 0.1 * y) + back * 0.7, x=y * 2).rot("lock2" + s, y=7 * size * SIN(t, turns, 0.8 + 0.1 * y) + back * 0.6)
    p.rot("ribbon1", y=back + 4 * size * SIN(t, turns, 0.3), x=side).rot("ribbon2", y=back * 0.8 + 8 * size * SIN(t, turns, 0.1), x=side)


def idle(p, t):
    """The nib stands on the ground, she leans on the shaft and reads what she has written."""
    b = SIN(t)
    p.move("hips", z=-0.012 + 0.008 * b, y=0.03).rot("hips", x=3, z=6)
    p.rot("spine", x=-4, y=-2 + 0.8 * b).rot("chest", y=-2 + 1.2 * b, x=-2, z=-4)
    look = ease((SIN(t, 1, 0.1) + 1) / 2)
    p.rot("head", y=5 - 1.5 * b, z=-14 + 22 * look, x=4)
    feet(p, (-0.05, 0.12), (0.12, -0.14))
    skirt(p, 1.5 + 1.5 * b, t=t, flutter=1.2)
    flow(p, t)
    pen(p, (0.36, -0.44, 1.36 + 0.006 * b), (0.0, 0.06, -1.0), roll=30)
    left_hand(p, (0.2, 0.3, -0.18 + 0.02 * b), (0.4, 0.6, 0.7), out=1.0)


def _guard(p, t, low=0.0):
    b = SIN(t)
    p.move("hips", z=-0.07 - low + 0.01 * b).rot("hips", z=-16)
    p.rot("spine", y=4, z=-4).rot("chest", y=3 + b, z=-10).rot("head", y=2, z=26)


def ready(p, t):
    """Feather high behind the shoulder, nib low in front: a letter about to begin."""
    b = SIN(t)
    _guard(p, t)
    feet(p, (0.22, 0.12), (-0.24, -0.16))
    skirt(p, 4 + 2 * b, t=t, flutter=2)
    flow(p, t, 4)
    rot = pen(p, off(p, (0.2, -0.34, -0.16 + 0.015 * b)), (0.86, 0.3, -0.34), roll=-20)
    second_hand(p, rot, off(p, (0.2, -0.34, -0.16 + 0.015 * b)), 0.42)


def run(p, t):
    s, c = SIN(t), SIN(t, 1, 0.25)
    bounce = abs(SIN(t, 1, 0.08))
    p.move("hips", z=-0.07 + 0.06 * bounce).rot("hips", y=11, z=8 * s, x=2 * c)
    p.rot("spine", y=5, z=-7 * s).rot("chest", y=3, z=-9 * s).rot("head", y=-13, z=8 * s)
    left, right = gait(t, step=0.4, lift=0.32)
    legs(p, (left[0], 0.09, left[1]), (right[0], -0.09, right[1]), (left[2], right[2]), knee=1.5)
    skirt(p, 6, back=26 + 4 * SIN(t, 2), t=t, flutter=5)
    flow(p, t, 22, 1, 0.9)
    pen(p, off(p, (-0.02 + 0.05 * s, -0.42, -0.3 + 0.025 * c)), (0.88, 0.1, -0.24 + 0.04 * c), roll=-35)
    left_hand(p, (0.16 - 0.24 * s, 0.36, -0.2 + 0.05 * c), (0.5, -0.3, 0.8))


def flick(first):
    """Attacks: a loop with the nib, and the ink that hung on it flies away."""

    def pose(p, t):
        back = float(keys(t, (0, 0), (0.22, 1), (0.34, 0)))
        out = float(keys(t, (0.2, 0), (0.33, 1), (0.48, 0.9), (0.95, 0)))
        way = 1 if first else -1
        _guard(p, 0.0, 0.03 * out)
        p.rot("spine", z=way * (14 * back - 18 * out), y=5 * out).rot("chest", z=way * (18 * back - 26 * out), y=-5 * back + 5 * out)
        p.rot("head", z=-way * (26 * back - 34 * out))
        feet(p, (0.22 + 0.12 * out, 0.12), (-0.24, -0.16), (0, 14 * out))
        skirt(p, 4 + 6 * out, back=8 * out, side=way * (10 * out - 6 * back), t=t, flutter=2)
        flow(p, t, 4 + 10 * out, 2, 1.0, way * (8 * back - 12 * out))
        a = math.radians(17 + way * (74 * back - 34 * out))
        up = -0.34 + (0.75 if first else 0.35) * back + (0.42 if first else 0.55) * out
        hand = off(p, (0.2 - 0.12 * back + 0.24 * out, -0.34 + 0.14 * back * way + 0.1 * out, -0.16 + 0.2 * back + 0.14 * out))
        rot = pen(p, hand, (math.cos(a), math.sin(a), up), roll=-20 + way * 40 * back)
        second_hand(p, rot, hand, 0.42 - 0.12 * back)

    return pose


def stroke(p, t):
    """Q: draws the quill back like a harpoon and pushes one long line out of it."""
    back = float(keys(t, (0, 0), (0.24, 1), (0.36, 0)))
    out = float(keys(t, (0.24, 0), (0.36, 1), (0.6, 0.95), (1, 0)))
    _guard(p, 0.0, 0.05 * back + 0.12 * out)
    p.move("hips", x=-0.1 * back + 0.24 * out).rot("hips", y=7 * out, z=-12 * back + 10 * out)
    p.rot("spine", y=-4 * back + 8 * out, z=-10 * back + 12 * out).rot("chest", z=-14 * back + 16 * out).rot("head", z=26 * back - 24 * out, y=-6 * out)
    legs(p, (0.22 + 0.4 * out, 0.12, ANKLE), (-0.24 - 0.06 * out, -0.16, ANKLE + 0.03 * out), (0, 26 * out))
    skirt(p, 5, back=30 * out - 8 * back, t=t, flutter=3)
    flow(p, t, 6 + 26 * out - 10 * back, 2)
    hand = off(p, (0.16 - 0.34 * back + 0.42 * out, -0.32, -0.12 + 0.06 * back + 0.06 * out))
    rot = pen(p, hand, (1.0, 0.3 * (1 - out) * (1 - back) + 0.1, -0.34 * (1 - out) + 0.2 * back), roll=-20 + 160 * out * (1 - 0.0), slide=-0.16 * out)
    second_hand(p, rot, hand, 0.46 - 0.2 * out)


def stop(p, t):
    """W: lifts the quill with both hands and sets the point."""
    up = float(keys(t, (0, 0), (0.26, 1), (0.38, 0), (1, 0)))
    down = float(keys(t, (0.27, 0), (0.38, 1), (0.62, 1), (1, 0)))
    p.move("hips", z=-0.05 + 0.06 * up - 0.2 * down, x=0.12 * down).rot("hips", y=-5 * up + 10 * down, z=-6)
    p.rot("spine", y=4 - 9 * up + 12 * down).rot("chest", y=3 - 10 * up + 14 * down).rot("head", y=2 + 10 * up - 14 * down, z=8)
    feet(p, (0.24 + 0.12 * down, 0.14), (-0.22, -0.16), (0, 22 * down), (0, 0.02 * down))
    skirt(p, 4 + 14 * down, back=6 * down, t=t, flutter=3)
    flow(p, t, 6 - 16 * up + 24 * down, 2)
    rest = np.array([0.2, -0.34, -0.16])
    high, low = np.array([0.24, -0.12, 0.52]), np.array([0.52, -0.1, -0.04])
    hand = off(p, rest * max(0, 1 - up - down) + high * up + low * down)
    way = np.array([0.86, 0.3, -0.34]) * max(0, 1 - up - down) + np.array([0.75, 0.1, 0.5]) * up + np.array([0.62, 0.06, -0.9]) * down
    rot = pen(p, hand, way, roll=-20)
    second_hand(p, rot, hand, 0.42 - 0.7 * max(up, down))


def strike(p, t):
    """E: becomes a line herself. Long and level, the quill drawn through behind her."""
    k = float(keys(t, (0, 0.55), (0.14, 1), (0.42, 1), (0.7, 0), (1, 0)))
    turn = float(keys(t, (0.4, 0), (0.6, 1), (1, 0)))
    p.move("hips", z=-0.08 - 0.2 * k + 0.02, x=0.1 * k).rot("hips", y=40 * k, z=-16 + 14 * k)
    p.rot("spine", y=10 * k + 4, z=-4).rot("chest", y=3 + 5 * k, z=-10 - 18 * k + 16 * turn).rot("head", y=2 - 38 * k, z=26 - 6 * k)
    legs(p, (0.22 + 0.32 * k, 0.1, ANKLE + 0.14 * k), (-0.24 - 0.56 * k, -0.13, ANKLE + 0.22 * k), (-10 * k, 56 * k), knee=1.3)
    skirt(p, 4 + 4 * k, back=52 * k, t=t, flutter=6 * k + 2)
    flow(p, t, 40 * k, 2, 0.7)
    hand = off(p, (0.2 - 0.3 * k + 0.16 * turn, -0.34 - 0.16 * k + 0.1 * turn, -0.16 - 0.1 * k))
    a = -math.radians(118 * k) + 0.33
    pen(p, hand, (math.cos(a), math.sin(a), -0.34 + 0.2 * k), roll=-20 - 50 * k)
    left_hand(p, (0.34 + 0.24 * k, 0.24, -0.06), (0.3, 0.5, 0.8))


def final_draft(p, t):
    """R: rises off the ground, all pages open, and everything she has written happens again."""
    rise = float(keys(t, (0, 0), (0.34, 1), (0.62, 1), (0.86, 0), (1, 0)))
    gather = float(keys(t, (0, 0), (0.22, 1), (0.34, 1), (0.41, 0)))
    burst = float(keys(t, (0.34, 0), (0.42, 1), (0.66, 0.85), (0.95, 0)))
    p.move("hips", z=-0.05 + 0.42 * rise - 0.08 * gather).rot("hips", y=-4 * burst, z=-10 * (1 - burst))
    p.rot("spine", y=4 + 8 * gather - 12 * burst).rot("chest", y=3 + 10 * gather - 16 * burst).rot("head", y=2 + 14 * gather - 14 * burst)
    legs(p, (0.1 + 0.04 * rise, 0.09, ANKLE + 0.42 * rise), (-0.14 - 0.12 * rise, -0.09, ANKLE + 0.5 * rise), (34 * rise, 48 * rise))
    skirt(p, 4 - 10 * gather + 58 * burst, t=t, flutter=3 + 9 * burst)
    flow(p, t, 6 - 26 * burst, 3, 1 + burst)
    rest, mid, wide = np.array([0.2, -0.34, -0.16]), np.array([0.36, -0.06, 0.0]), np.array([0.06, -0.56, 0.36])
    hand = off(p, rest * max(0, 1 - gather - burst) + mid * gather + wide * burst)
    way = np.array([0.86, 0.3, -0.34]) * max(0, 1 - gather - burst) + np.array([0.1, 0.1, -1]) * gather + np.array([0.5, -0.45, 0.75]) * burst
    pen(p, hand, way, roll=-20)
    left_hand(p, (0.34 * (1 - burst) + 0.06, 0.12 + 0.46 * burst, -0.02 + 0.38 * burst), (0.4, 0.3 + 0.4 * burst, 0.8))


def stun(p, t):
    s, c = SIN(t), SIN(t, 1, 0.25)
    p.move("hips", z=-0.1, x=0.02 * s, y=0.03 * c).rot("hips", y=5 + 3 * s, x=5 * c)
    p.rot("spine", y=11 + 3 * s, x=5 * c).rot("chest", y=9).rot("head", y=18 + 6 * s, x=12 * c, z=10 * s)
    feet(p, (0.16, 0.17), (-0.13, -0.18))
    skirt(p, 6, side=8 * c, t=t, flutter=2)
    flow(p, t, -8, 1, 1.4)
    pen(p, off(p, (0.26 + 0.02 * s, -0.36, -0.12)), (0.12, 0.1, -1.0), roll=-60)
    left_hand(p, (0.26, 0.18, 0.36 + 0.03 * c), (0, 0.9, 0.5))


def death(p, t):
    """Folds up along all her creases: knees, waist, neck. The quill tips over last."""
    knees = ease(t / 0.36)
    fall = ease((t - 0.4) / 0.4)
    p.move("hips", z=-0.62 * knees - 0.16 * fall, x=0.02).rot("hips", y=6 * knees + 30 * fall, z=10 * fall)
    p.rot("spine", y=18 * knees + 26 * fall).rot("chest", y=16 * knees + 24 * fall).rot("head", y=20 * knees + 18 * fall, z=12 * fall)
    p.rot("legL", y=-18 * knees - 34 * fall).rot("legR", y=6 * knees - 42 * fall)
    p.rot("shinL", y=92 * knees + 8 * fall).rot("shinR", y=88 * knees + 8 * fall).rot("footL", y=36 * knees).rot("footR", y=36 * knees)
    skirt(p, 34 * knees + 10 * fall)
    flow(p, t, -18 * knees - 16 * fall, 1, 1 - fall)
    drop = ease((t - 0.42) / 0.36) ** 1.6
    if drop < 0.02:
        pen(p, off(p, (0.36, -0.3, -0.18)), (0.05, 0.05, -1.0), roll=-60)
    else:
        a = math.radians(90 * drop)
        carry(p, "pen", np.array([0.42 + 0.05 * drop, -0.36 - 0.9 * math.sin(a), 0.08 + 1.1 * math.cos(a)]), frame((0.1, 0.99 * math.sin(a), -math.cos(a) - 0.02), roll=90 * drop - 60 * (1 - drop)))
        p.rot("armR", x=-10, y=-40).rot("foreR", y=-40)
    p.rot("armL", y=-46 * knees, x=6 * knees).rot("foreL", y=-50 * knees)


def victory(p, t):
    """Signs the air with a flourish and bows to her own work."""
    write = float(keys(t, (0.02, 0), (0.12, 1), (0.52, 1), (0.62, 0)))
    bow = float(keys(t, (0.62, 0), (0.74, 1), (0.88, 1), (1, 0)))
    p.move("hips", z=-0.012 - 0.12 * bow, y=0.03).rot("hips", z=6 - 6 * write, y=10 * bow)
    a = math.tau * 2.5 * ease((t - 0.1) / 0.44)
    p.rot("spine", y=-2 + 12 * bow).rot("chest", y=-2 + 14 * bow, z=8 * math.sin(a) * write).rot("head", y=5 + 6 * bow, z=8 * math.sin(a) * write)
    feet(p, (-0.05 - 0.2 * bow, 0.12), (0.12, -0.14), (20 * bow, 0))
    skirt(p, 2 + 20 * bow, t=t, flutter=2)
    flow(p, t, -10 * bow, 3)
    free = 1 - write - bow
    along = ease((t - 0.1) / 0.44)
    loop = np.array([0.42, -0.34 + 0.5 * along - 0.1 + 0.1 * math.sin(a), 0.06 + 0.12 * math.cos(a)])
    _, c = p.world("chest")
    stay = np.array([0.36, -0.44, 1.36])
    away = c + np.array([0.0, -0.6, 0.06])
    hand = stay * free + (c + loop) * write + away * bow
    way = np.array([0, 0.06, -1.0]) * free + np.array([0.9, 0.25 * math.sin(a), 0.3 + 0.2 * math.cos(a)]) * write + np.array([0.25, -0.7, -0.5]) * bow
    pen(p, hand, way, roll=-60 + 40 * write)
    left_hand(p, (0.2 + 0.1 * bow, 0.3 - 0.28 * bow, -0.18 + 0.08 * bow), (0.4, 0.6, 0.7), out=1.0)


def recall(p, t):
    """Kneels in the open blossom of her skirt and writes herself home."""
    b = SIN(t)
    p.move("hips", z=-0.66 + 0.006 * b).rot("hips", y=2)
    p.rot("spine", y=8 + b).rot("chest", y=8 + b).rot("head", y=18 + 2 * SIN(t, 2), z=8 * SIN(t, 1, 0.2))
    p.rot("legL", y=-24, x=6).rot("legR", y=-24, x=-6).rot("shinL", y=112).rot("shinR", y=112).rot("footL", y=30).rot("footR", y=30)
    skirt(p, 48 + 2 * b, t=t, flutter=2)
    flow(p, t, -14, 1, 1.2)
    a = math.tau * 3 * t
    pen(p, off(p, (0.4 + 0.03 * math.sin(a), -0.2 + 0.12 * SIN(t), 0.0 + 0.02 * math.cos(a))), (0.5, 0.16 + 0.1 * math.sin(a), -0.8 + 0.06 * math.cos(a)), roll=-40)
    left_hand(p, (0.28, 0.24, -0.26), (0.3, 0.9, 0.2), out=1.0)


def taunt(p, t):
    """Looks somebody up and down, strikes them out with one stroke, and shrugs."""
    up = float(keys(t, (0.06, 0), (0.2, 1), (0.3, 0)))
    cross = float(keys(t, (0.2, 0), (0.33, 1), (0.52, 1), (0.66, 0)))
    shrug = float(keys(t, (0.62, 0), (0.74, 1), (0.86, 1), (0.98, 0)))
    p.move("hips", z=-0.012, y=0.03 * (1 - cross)).rot("hips", x=3, z=6 - 10 * cross)
    p.rot("spine", x=-4 + 6 * shrug, y=-2 - 5 * shrug, z=14 * up - 16 * cross).rot("chest", y=-2 - 5 * shrug, z=16 * up - 22 * cross)
    p.rot("head", y=5 - 6 * shrug, z=-26 * up + 32 * cross - 16 * shrug, x=4 + 16 * shrug)
    feet(p, (-0.05 + 0.2 * cross, 0.12), (0.12 - 0.2 * cross, -0.14))
    skirt(p, 2, side=8 * cross - 5 * up, t=t, flutter=2)
    flow(p, t, 0, 2, 1.0, 6 * up - 10 * cross)
    free = max(0.0, 1 - up - cross)
    _, c = p.world("chest")
    hand = np.array([0.36, -0.44, 1.36]) * free + (c + np.array([0.3, 0.08, 0.2])) * up + (c + np.array([0.44, -0.44, 0.0])) * cross
    way = np.array([0, 0.06, -1.0]) * free + np.array([0.7, 0.75, 0.3]) * up + np.array([0.85, -0.6, 0.02]) * cross
    pen(p, hand, way + np.array([0.3, 0, 0]) * math.sin(math.pi * free), roll=-60 * free - 10)
    left_hand(p, (0.2, 0.3 + 0.18 * shrug, -0.18 + 0.2 * shrug), (0.4 + 0.5 * shrug, 0.6, 0.7 - 0.5 * shrug), out=1.0)


def clips():
    return [
        Clip("idle", 4.2, idle, loop=True, rate=12),
        Clip("ready", 2.6, ready, loop=True, rate=12),
        Clip("run", 0.68, run, loop=True, marks={"stride": 3.3}),
        Clip("attack1", 0.8, flick(True), marks={"hit": 0.26}),
        Clip("attack2", 0.8, flick(False), marks={"hit": 0.26}),
        Clip("castQ", 0.8, stroke, marks={"hit": 0.28}),
        Clip("castW", 0.8, stop, marks={"hit": 0.3}),
        Clip("castE", 0.7, strike, marks={"hit": 0.05}),
        Clip("castR", 1.4, final_draft, marks={"hit": 0.58}),
        Clip("stun", 1.2, stun, loop=True, rate=20),
        Clip("death", 1.4, death),
        Clip("victory", 3.8, victory, rate=20),
        Clip("recall", 3.4, recall, loop=True, rate=12),
        Clip("taunt", 2.6, taunt),
    ]
