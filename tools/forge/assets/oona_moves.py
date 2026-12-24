"""How Oona moves: short, quick steps, and a pole that does most of the talking. The lamp always hangs straight down."""

import math

import numpy as np

from forge.body import basis as frame
from forge.body import carry, gait, grab, legs
from forge.body import wave as SIN
from forge.rig import Clip, ease, keys
from forge.shapes import turn

ANKLE = 0.11
# Where the right hand holds the pole, measured from its middle.
HOLD = np.array([0.0, 0, 0])


def pole(p, hand, up, roll=0.0, slide=0.0, swing=0.0, sway=0.0):
    """The pole with its lamp end toward `up`, held at `hand` in model space. With `roll` 180 the lamp hangs forward."""
    rot = frame(np.asarray(up, float), roll)
    carry(p, "pole", np.asarray(hand, float) - rot @ (HOLD + (slide, 0, 0)), rot)
    p.orient("lantern", turn(y=swing, x=sway))
    grab(p, "R", hand, rot[:, 0], out=0.6, drop=0.5, size=0.84)
    return rot


def off(p, offset):
    _, c = p.world("chest")
    return c + np.asarray(offset, float)


def left_hand(p, offset, axis=(0.2, 0.1, 1.0), out=0.6, drop=0.5):
    grab(p, "L", off(p, offset), np.asarray(axis, float), out=out, drop=drop, size=0.84)


def second_hand(p, rot, hand, along):
    grab(p, "L", np.asarray(hand, float) + rot[:, 0] * along, rot[:, 0], out=0.6, drop=0.5, size=0.84)


def feet(p, left=(0.06, 0.13), right=(-0.08, -0.13), pitch=(0, 0), lift=(0, 0)):
    legs(p, (left[0], left[1], ANKLE + lift[0]), (right[0], right[1], ANKLE + lift[1]), pitch, knee=0.6)


def lights(p, t, turns=4, lean=0.0, high=0.0):
    """Candle flames flicker out of step, and lie down in the wind."""
    p.rot("flamesA", y=-lean * 0.12, x=0.8 * SIN(t, turns)).move("flamesA", z=0.008 * SIN(t, turns, 0.3) + 0.05 * high, x=-0.0016 * lean)
    p.rot("flamesB", y=-lean * 0.12, x=0.8 * SIN(t, turns, 0.4)).move("flamesB", z=0.008 * SIN(t, turns + 1) + 0.05 * high, x=-0.0016 * lean)
    p.rot("wick", y=-lean, x=6 * SIN(t, turns, 0.6)).move("wick", z=0.04 * high)


def cloth(p, back=0.0, side=0.0, pack=0.0, tilt=0.0):
    p.rot("skirtB", y=back, x=side).rot("skirtF", y=back * 0.4, x=side).rot("pack", y=pack, x=tilt)


def idle(p, t):
    """Leans on the pole with both hands and looks who is coming."""
    b = SIN(t)
    p.move("hips", z=-0.01 + 0.006 * b, x=0.02).rot("hips", y=4)
    p.rot("spine", y=5 + b).rot("chest", y=4 + 1.4 * b)
    look = SIN(t, 1, 0.15)
    p.rot("head", y=-13 - 1.5 * b, z=20 * look, x=5 * look)
    feet(p)
    cloth(p, 1.5 * SIN(t, 1, 0.2), 1.0 * b, 1.2 * SIN(t, 1, 0.3))
    lights(p, t, 7)
    hand = np.array([0.4, -0.12, 1.0 + 0.004 * b])
    rot = pole(p, hand, (0.05, -0.02, 1.0), roll=180, slide=-0.14, swing=5 * SIN(t, 1, 0.1), sway=4 * SIN(t, 1, 0.4))
    second_hand(p, rot, hand, -0.17)


def _guard(p, t, low=0.0):
    b = SIN(t)
    p.move("hips", z=-0.03 - low + 0.008 * b).rot("hips", y=4, z=-14)
    p.rot("spine", y=6, z=-4).rot("chest", y=4 + b, z=-8).rot("head", y=-13, z=24)


REST = np.array([0.3, -0.2, -0.04])
TIP = np.array([0.62, 0.12, 0.78])


def ready(p, t):
    """The pole like a fishing rod, the lamp dances in front."""
    b = SIN(t)
    _guard(p, t)
    feet(p, (0.14, 0.13), (-0.16, -0.14))
    cloth(p, 2 + b, 0, 1.5 * b)
    lights(p, t, 5)
    hand = off(p, REST + (0, 0, 0.012 * b))
    rot = pole(p, hand, TIP + (0, 0, 0.03 * b), roll=180, slide=-0.42, swing=8 * SIN(t, 1, 0.2), sway=5 * SIN(t, 1, 0.5))
    second_hand(p, rot, hand, -0.34)


def run(p, t):
    """Many small steps. The rack rocks from side to side and the lamp swings far ahead of her."""
    s, c = SIN(t), SIN(t, 1, 0.25)
    bounce = abs(SIN(t, 1, 0.08))
    p.move("hips", z=-0.05 + 0.055 * bounce, y=0.02 * s).rot("hips", y=13, z=11 * s, x=6 * c)
    p.rot("spine", y=7, z=-8 * s, x=-3 * c).rot("chest", y=5, z=-8 * s, x=-4 * c).rot("head", y=-24, z=8 * s, x=2 * c)
    left, right = gait(t, step=0.26, ground=ANKLE, lift=0.2, push=30)
    legs(p, (left[0], 0.11, left[1]), (right[0], -0.11, right[1]), (left[2], right[2]), knee=0.7)
    cloth(p, 16 + 5 * SIN(t, 2), 5 * s, 4 * SIN(t, 2, 0.2), 7 * SIN(t, 1, 0.15))
    lights(p, t, 3, 34)
    hand = off(p, (0.24 + 0.03 * s, -0.26, -0.02 + 0.03 * SIN(t, 2)))
    rot = pole(p, hand, (0.72, 0.05 + 0.05 * s, 0.6 + 0.04 * SIN(t, 2)), roll=180, slide=-0.42, swing=16 * SIN(t, 2, 0.1) - 10, sway=16 * s)
    second_hand(p, rot, hand, -0.34)


def flick(over):
    """Attacks: casts the light out like a line. Once over the head, once from the side."""

    def pose(p, t):
        back = float(keys(t, (0, 0), (0.22, 1), (0.33, 0)))
        out = float(keys(t, (0.2, 0), (0.32, 1), (0.46, 0.9), (0.95, 0)))
        _guard(p, 0.0, 0.02 * back + 0.05 * out)
        p.rot("hips", y=-6 * back + 9 * out).rot("spine", y=-7 * back + 10 * out)
        way = 0.0 if over else 1.0
        p.rot("chest", y=-7 * back + 10 * out, z=way * (-26 * back + 30 * out)).rot("head", y=9 * back - 14 * out, z=way * (22 * back - 26 * out))
        feet(p, (0.14 + 0.1 * out, 0.13), (-0.16, -0.14), (0, 24 * out))
        cloth(p, 2 - 6 * back + 14 * out, 0, 7 * back - 12 * out, way * (6 * back - 8 * out))
        lights(p, t, 3, 22 * out - 14 * back)
        if over:
            tip = np.array([0.62 - 1.0 * back + 0.44 * out, 0.12 * (1 - out), 0.78 + 0.2 * back - 0.55 * out])
        else:
            tip = np.array([0.62 - 0.45 * back + 0.4 * out, 0.12 - 0.85 * back + 0.2 * out, 0.78 - 0.1 * back - 0.45 * out])
        hand = off(p, REST + np.array([-0.08 * back + 0.16 * out, 0.02, 0.14 * back + 0.03 * out]))
        rot = pole(p, hand, tip, roll=180, slide=-0.42, swing=46 * back - 64 * out, sway=way * (30 * back - 20 * out))
        second_hand(p, rot, hand, -0.34)

    return pose


def flicker(p, t):
    """Q: swings the lamp once around and lets the spark go."""
    k = float(keys(t, (0, 0), (0.34, 1), (0.44, 1), (0.95, 0)))
    out = float(keys(t, (0.28, 0), (0.38, 1), (0.6, 0.92), (1, 0)))
    a = math.tau * ease(t / 0.36)
    _guard(p, 0.0, 0.07 * out)
    p.move("hips", x=0.1 * out).rot("hips", y=8 * out, z=12 * k).rot("spine", y=9 * out).rot("chest", y=8 * out - 6 * k * (1 - out), z=10 * out).rot("head", y=-14 * out, z=-18 * k)
    feet(p, (0.14 + 0.18 * out, 0.13), (-0.16 - 0.04 * out, -0.14), (0, 32 * out))
    cloth(p, 2 + 20 * out, 6 * math.sin(a), -14 * out)
    lights(p, t, 3, 34 * out)
    turning = 1 - out
    tip = np.array([0.62 + 0.42 * out - 0.35 * math.sin(a) * turning, 0.12 * turning + 0.6 * math.sin(a) * turning, 0.78 - 0.56 * out + 0.2 * (1 - math.cos(a)) * turning])
    hand = off(p, REST + np.array([0.2 * out, 0.04 * out, 0.12 * k]))
    rot = pole(p, hand, tip, roll=180, slide=-0.42, swing=-70 * out, sway=60 * math.sin(a) * turning)
    second_hand(p, rot, hand, -0.34)


def plant(p, t):
    """W: knocks on the ground with the foot of the pole. Somewhere else a lamp answers."""
    up = float(keys(t, (0, 0), (0.2, 1), (0.32, 0), (1, 0)))
    down = float(keys(t, (0.22, 0), (0.32, 1), (0.52, 0.8), (1, 0)))
    p.move("hips", z=-0.01 + 0.04 * up - 0.08 * down, x=0.02).rot("hips", y=4 - 4 * up + 6 * down)
    p.rot("spine", y=5 - 4 * up + 6 * down).rot("chest", y=4 - 6 * up + 8 * down).rot("head", y=-13 + 4 * up - 6 * down, z=10 * down)
    feet(p, (0.1, 0.14), (-0.1, -0.14))
    cloth(p, 2 - 4 * up + 6 * down, 0, 8 * up - 12 * down)
    lights(p, t, 3, 0, 0.8 * down - 0.4 * up)
    hand = np.array([0.42, -0.12, 1.0 + 0.24 * up - 0.03 * down])
    rot = pole(p, hand, (0.05 + 0.1 * down, -0.02, 1.0), roll=180, slide=-0.14, swing=14 * SIN(t, 2) * (1 - up), sway=6 * SIN(t, 3))
    second_hand(p, rot, hand, -0.17)


def cup(p, t):
    """E: takes the light out of the lamp with a hollow hand and blows it over to somebody."""
    take = float(keys(t, (0, 0), (0.16, 1), (0.34, 0.4), (0.45, 0)))
    give = float(keys(t, (0.12, 0.2), (0.34, 1), (0.6, 0.9), (1, 0)))
    _guard(p, 0.0)
    p.rot("chest", y=6 * give, z=-14 * give).rot("head", y=9 * give, z=6 * give)
    p.rot("spine", y=5 * give)
    feet(p, (0.14 + 0.05 * give, 0.13), (-0.16, -0.14), (0, 10 * give))
    cloth(p, 3 + 6 * give, 0, -5 * give)
    lights(p, t, 3, -8 * give, 0.5 * take)
    pole(p, off(p, REST + np.array([-0.1 * give, -0.08 * give, 0.03])), TIP + np.array([-0.4 * give, -0.3 * give, 0.1]), roll=180, slide=-0.42, swing=10 * SIN(t, 2), sway=8 * SIN(t, 2, 0.3))
    left_hand(p, (0.2 + 0.24 * give, 0.12 + 0.03 * give, 0.1 + 0.16 * take + 0.02 * give), (0.3, 0.95, 0.1), out=0.9)


def festival(p, t):
    """R: hops, both arms up, and every flame in the neighbourhood stands up with her."""
    low = float(keys(t, (0, 0), (0.2, 1), (0.34, 0), (0.6, 0.5), (0.72, 0), (1, 0)))
    up = float(keys(t, (0.2, 0), (0.4, 1), (0.74, 1), (1, 0)))
    air = float(keys(t, (0.3, 0), (0.42, 1), (0.56, 0), (1, 0)))
    p.move("hips", z=-0.02 - 0.16 * low + 0.3 * air).rot("hips", y=4 + 8 * low - 9 * up)
    p.rot("spine", y=5 + 10 * low - 12 * up).rot("chest", y=4 + 10 * low - 14 * up).rot("head", y=-13 - 6 * low - 6 * up)
    feet(p, (0.08 + 0.05 * air, 0.14), (-0.1 - 0.08 * air, -0.14), (30 * air, 44 * air), (0.3 * air, 0.34 * air))
    cloth(p, 4 - 14 * air, 0, 6 * low - 7 * up)
    lights(p, t, 6, 0, 1.6 * up - 0.5 * low)
    free = 1 - up
    hand = off(p, REST * free + np.array([0.12, -0.34, 0.5]) * up + np.array([0, 0, -0.12 * low]))
    pole(p, hand, TIP * free + np.array([0.05, -0.22, 1.0]) * up, roll=180, slide=-0.42 * free - 0.3 * up, swing=20 * SIN(t, 4) * up, sway=26 * SIN(t, 3) * up)
    left_hand(p, (0.2 * free + 0.1, 0.2 + 0.2 * up, -0.1 + 0.6 * up), (0.3, 0.3, 0.9))


def stun(p, t):
    s, c = SIN(t), SIN(t, 1, 0.25)
    p.move("hips", z=-0.05, x=0.02 * s, y=0.03 * c).rot("hips", y=6 + 3 * s, x=7 * c)
    p.rot("spine", y=9 + 3 * s, x=5 * c).rot("chest", y=6).rot("head", y=6 + 7 * s, x=14 * c, z=12 * s)
    feet(p, (0.12, 0.16), (-0.1, -0.17))
    cloth(p, 3 * s, 6 * c, 4 * s, 9 * c)
    lights(p, t, 3, 10 * s, -0.6)
    hand = off(p, (0.34, -0.16, 0.06 + 0.02 * s))
    rot = pole(p, hand, (0.12 + 0.05 * s, 0.1 * c, 1.0), roll=180, slide=-0.14, swing=18 * s, sway=18 * c)
    second_hand(p, rot, hand, -0.17)


def death(p, t):
    """Sits down as if she were tired, then the rack is heavier than she is and pulls her over."""
    sit = ease(t / 0.36)
    fall = ease((t - 0.42) / 0.36) ** 1.4
    p.move("hips", z=-0.36 * sit - 0.05 * fall, x=-0.12 * sit - 0.1 * fall).rot("hips", y=-6 * sit - 52 * fall, x=10 * fall)
    p.rot("spine", y=8 * sit - 14 * fall).rot("chest", y=8 * sit - 12 * fall).rot("head", y=8 * sit + 34 * fall, z=14 * fall)
    p.rot("legL", y=-78 * sit + 30 * fall, x=8).rot("legR", y=-72 * sit + 22 * fall, x=-9).rot("shinL", y=26 * sit).rot("shinR", y=18 * sit)
    cloth(p, -14 * sit, 0, -8 * sit + 10 * fall, 8 * fall)
    p.rot("skirtF", y=-34 * sit)
    lights(p, t, 3, 0, -1.6 * ease((t - 0.5) / 0.3))
    drop = ease((t - 0.36) / 0.34) ** 1.6
    if drop < 0.02:
        pole(p, off(p, (0.4, -0.14, 0.12)), (0.06, -0.04, 1.0), roll=180, slide=-0.1 - 0.3 * sit, swing=10 * SIN(t, 3))
    else:
        a = math.radians(88 * drop)
        way = np.array([0.45 * math.sin(a), -0.9 * math.sin(a), math.cos(a)])
        carry(p, "pole", np.array([0.42, -0.14, 0.06]) + way * 1.06, frame(way, roll=180 - 60 * drop))
        p.orient("lantern", turn(x=-80 * drop, y=20 * drop))
        p.rot("armR", y=-30, x=-20).rot("foreR", y=-30)
    p.rot("armL", y=-30 * sit, x=30 * fall).rot("foreL", y=-40 * sit)


def victory(p, t):
    """A little dance around the pole, then a curtsey."""
    on = float(keys(t, (0, 0), (0.1, 1), (0.66, 1), (0.76, 0)))
    bow = float(keys(t, (0.72, 0), (0.82, 1), (0.92, 1), (1, 0)))
    s = SIN(t, 6)
    hop = abs(SIN(t, 6)) * on
    p.move("hips", z=-0.01 + 0.09 * hop - 0.12 * bow, x=0.02, y=0.05 * s * on).rot("hips", y=4 + 8 * bow, z=26 * SIN(t, 3) * on, x=8 * s * on)
    p.rot("spine", y=5 + 8 * bow, x=-5 * s * on).rot("chest", y=4 + 10 * bow, x=-5 * s * on).rot("head", y=-13 + 8 * bow, x=10 * s * on)
    feet(p, (0.06 + 0.1 * max(0, s) * on, 0.13), (-0.08 + 0.12 * max(0, -s) * on, -0.13), (0, 0), (0.18 * max(0, s) * on, 0.18 * max(0, -s) * on))
    cloth(p, -8 * hop, 12 * s * on, 6 * hop, 10 * s * on)
    lights(p, t, 12, 0, 0.8 * hop)
    hand = np.array([0.4, -0.14 - 0.1 * bow, 1.0 + 0.1 * on])
    rot = pole(p, hand, (0.05 + 0.08 * bow, -0.02 - 0.1 * bow, 1.0), roll=180, slide=-0.14 + 0.1 * on, swing=22 * SIN(t, 6, 0.2) * on, sway=26 * s * on)
    if on > 0.02 or bow > 0.02:
        left_hand(p, (0.12, 0.34 + 0.08 * bow, 0.24 * on - 0.24 * bow - 0.1 * (1 - on)), (0.4, 0.4, 0.8), out=0.9)
    else:
        second_hand(p, rot, hand, -0.17)


def recall(p, t):
    """Sits down on the ground, the pole across her knees, and warms her hands on the lamp."""
    b = SIN(t)
    p.move("hips", z=-0.36 + 0.004 * b, x=-0.1).rot("hips", y=2)
    p.rot("spine", y=10 + b).rot("chest", y=8 + b).rot("head", y=-4 + 2 * SIN(t, 1, 0.3), z=7 * SIN(t, 1, 0.1), x=4 * b)
    p.rot("legL", y=-74, x=16).rot("legR", y=-74, x=-16).rot("shinL", y=44).rot("shinR", y=44)
    cloth(p, -10, 0, 1.5 * b)
    p.rot("skirtF", y=-38)
    lights(p, t, 6, 0, 0.4 + 0.4 * SIN(t, 2))
    way = np.array([0.18, 0.0, 0.98])
    carry(p, "pole", np.array([0.54, -0.42, 0.06]) + way * 1.13, frame(way, roll=140))
    p.orient("lantern", turn(y=3 * b, x=3 * SIN(t, 1, 0.4)))
    rub = 0.03 * SIN(t, 3)
    left_hand(p, (0.3 + 0.03 * b, 0.1, 0.0 + rub), (0.5, 0.8, 0.3))
    grab(p, "R", off(p, (0.3 + 0.03 * b, -0.1, 0.0 - rub)), np.array([0.5, -0.8, 0.3]), out=0.6, drop=0.5, size=0.84)


def taunt(p, t):
    """Wags her finger, then blows somebody's light out."""
    wag = float(keys(t, (0.02, 0), (0.12, 1), (0.46, 1), (0.54, 0)))
    blow = float(keys(t, (0.5, 0), (0.62, 1), (0.8, 1), (0.92, 0)))
    p.move("hips", z=-0.01, x=0.02 + 0.08 * blow).rot("hips", y=4 + 6 * blow)
    p.rot("spine", y=5 - 3 * wag + 10 * blow).rot("chest", y=4 + 8 * blow, z=6 * wag).rot("head", y=-13 + 4 * blow, z=9 * SIN(t, 5) * wag, x=6 * wag)
    feet(p, (0.06 + 0.12 * blow, 0.13), (-0.08, -0.13), (0, 16 * blow))
    cloth(p, 2 + 8 * blow, 0, -6 * blow, 4 * SIN(t, 5) * wag)
    lights(p, t, 5, -20 * blow, 0.3 * wag)
    hand = np.array([0.4, -0.16, 1.0])
    pole(p, hand, (0.05, -0.05, 1.0), roll=180, slide=-0.14, swing=6 * SIN(t, 2), sway=6 * SIN(t, 2, 0.3))
    left_hand(p, (0.3 + 0.04 * blow, 0.18 + 0.07 * SIN(t, 5) * wag - 0.1 * blow, 0.18 * wag + 0.16 * blow - 0.08), (0.25, 0.25 * SIN(t, 5) * wag + 0.7 * blow, 0.95 - 0.7 * blow), out=0.8)


def clips():
    return [
        Clip("idle", 3.6, idle, loop=True, rate=12),
        Clip("ready", 2.0, ready, loop=True, rate=12),
        Clip("run", 0.46, run, loop=True, marks={"stride": 2.3}),
        Clip("attack1", 0.75, flick(True), marks={"hit": 0.235}),
        Clip("attack2", 0.75, flick(False), marks={"hit": 0.235}),
        Clip("castQ", 0.8, flicker, marks={"hit": 0.29}),
        Clip("castW", 0.75, plant, marks={"hit": 0.24}),
        Clip("castE", 0.75, cup, marks={"hit": 0.15}),
        Clip("castR", 1.3, festival, marks={"hit": 0.52}),
        Clip("stun", 1.2, stun, loop=True, rate=20),
        Clip("death", 1.4, death),
        Clip("victory", 3.4, victory, rate=24),
        Clip("recall", 3.2, recall, loop=True, rate=12),
        Clip("taunt", 2.8, taunt, rate=24),
    ]
