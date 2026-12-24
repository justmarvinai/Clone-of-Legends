"""Thornmane: a hedge that learned to bite. Signature shape: a wreath of thorns around a low, broad head."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, ease, keys
from forge.shapes import Model, both, turn

from .beasts import BOUND, Feet, enlarge

PALETTE = {
    "fur": ("#bd5a2c", 0.0),
    "fur_dark": ("#74302a", 0.0),
    "mask": ("#edbd78", 0.0),
    "thorn": ("#4a2a3f", 0.0),
    "thorn_red": ("#8e3431", 0.0),
    "ember": ("#e8541c", 1.0),
    "claw": ("#3a2838", 0.15),
    "tooth": ("#f6e7c6", 0.0),
    "mouth": ("#7e2430", 0.0),
    "eye": ("#ee7a1c", 1.0),
}

NECK = np.array([0.56, 0, 1.0])
FEET = Feet(0.15, FL=(0.55, 0.45, -1), FR=(0.55, -0.45, -1), BL=(-0.72, 0.34, 1), BR=(-0.72, -0.34, 1))


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.55, 0, 0.88)).bone("chest", "hips", (0.05, 0, 0.98))
    s.bone("neck", "chest", (0.5, 0, 1.05)).bone("head", "neck", (0.78, 0, 0.94)).bone("jaw", "head", (0.9, 0, 0.76)).bone("eyes", "head", (1.0, 0, 1.0))
    s.bone("maneT", "neck", NECK + (0, 0, 0.3)).bone("maneL", "neck", NECK + (0, 0.3, 0)).bone("maneR", "neck", NECK + (0, -0.3, 0))
    s.bone("tail1", "hips", (-0.88, 0, 0.98)).bone("tail2", "tail1", (-1.12, 0, 0.94))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("legF" + side, "chest", (0.38, 0.36 * y, 0.98)).bone("shinF" + side, "legF" + side, (0.3, 0.46 * y, 0.55)).bone("footF" + side, "shinF" + side, (0.5, 0.45 * y, 0.15))
        s.bone("legB" + side, "hips", (-0.6, 0.27 * y, 0.84)).bone("shinB" + side, "legB" + side, (-0.42, 0.35 * y, 0.48)).bone("footB" + side, "shinB" + side, (-0.68, 0.34 * y, 0.15))
    return s


def _body(m):
    body = m.layer("body", 2020, voxel=0.017, density=0.8)
    body.ball((0.22, 0, 1.0), (0.52, 0.45, 0.46), "fur", "chest")
    body.ball((0.12, 0, 1.3), (0.4, 0.33, 0.24), "fur", "chest", k=0.16)
    body.limb((0.1, 0, 0.94), (-0.55, 0, 0.9), 0.4, 0.31, "fur", "chest", k=0.1, bend=("hips", 0.15, 0.55))
    body.ball((-0.62, 0, 0.92), (0.33, 0.32, 0.31), "fur", "hips", k=0.1)
    body.limb((0.3, 0, 1.08), (0.72, 0, 0.98), 0.36, 0.27, "fur", "neck", k=0.12)
    body.tube([(-0.85, 0, 0.98), (-1.1, 0, 0.96), (-1.26, 0, 1.04)], [0.12, 0.1, 0.09], "fur", ["tail1", "tail2"], k=0.08)

    def front(y):
        s = "L" if y > 0 else "R"
        body.limb((0.36, 0.34 * y, 1.0), (0.3, 0.46 * y, 0.55), 0.27, 0.17, "fur", "legF" + s, k=0.12)
        body.limb((0.3, 0.46 * y, 0.55), (0.48, 0.45 * y, 0.2), 0.17, 0.145, "fur_dark", "shinF" + s, k=0.05)
        # Shaggy elbows.
        for dz, long in ((0.12, 0.2), (0.0, 0.17)):
            body.limb((0.22, 0.47 * y, 0.6 + dz), (0.22 - long, 0.5 * y, 0.5 + dz), 0.09, 0.02, "fur", "legF" + s, k=0.05)
        body.ball((0.58, 0.45 * y, 0.115), (0.2, 0.165, 0.115), "fur_dark", "footF" + s, k=0.06)
        for q in (-0.09, 0, 0.09):
            body.ball((0.71, 0.45 * y + q, 0.08), (0.085, 0.055, 0.075), "fur_dark", "footF" + s, k=0.02)

    def back(y):
        s = "L" if y > 0 else "R"
        body.limb((-0.58, 0.24 * y, 0.86), (-0.42, 0.35 * y, 0.5), 0.27, 0.155, "fur", "legB" + s, k=0.1)
        body.limb((-0.42, 0.35 * y, 0.5), (-0.68, 0.34 * y, 0.2), 0.145, 0.1, "fur_dark", "shinB" + s, k=0.05)
        body.ball((-0.6, 0.34 * y, 0.1), (0.18, 0.13, 0.1), "fur_dark", "footB" + s, k=0.05)
        for q in (-0.07, 0, 0.07):
            body.ball((-0.48, 0.34 * y + q, 0.065), (0.075, 0.045, 0.06), "fur_dark", "footB" + s, k=0.02)

    both(front)
    both(back)
    # Shaggy fringe along the flanks and on the haunches.
    for x, z, long, bone in ((0.12, 0.74, 0.24, "chest"), (-0.1, 0.72, 0.24, "chest"), (-0.32, 0.72, 0.22, "hips"), (-0.72, 0.8, 0.22, "hips"), (-0.8, 0.95, 0.2, "hips")):
        both(lambda y: body.limb((x, 0.3 * y, z), (x - long * 0.75, 0.37 * y, z - long * 0.62), 0.11, 0.022, "fur", bone, k=0.06))
    body.rough(0.02, 6)
    claws = m.layer("claws", 300, voxel=0.011, density=0.5)
    for y in (1, -1):
        s = "L" if y > 0 else "R"
        for q in (-0.09, 0, 0.09):
            claws.limb((0.75, 0.45 * y + q, 0.085), (0.88, 0.45 * y + q * 1.15, 0.025), 0.038, 0.014, "claw", "footF" + s)
        for q in (-0.07, 0, 0.07):
            claws.limb((-0.44, 0.34 * y + q, 0.065), (-0.35, 0.34 * y + q * 1.1, 0.022), 0.03, 0.012, "claw", "footB" + s)


def _head(m):
    """Described around the neck joint and a good quarter larger than the body would ask for."""
    pivot, k = np.array([0.74, 0, 0.94]), 1.28

    def at(x, y, z):
        return pivot + (np.array([x, y, z]) - pivot) * k

    head = m.layer("head", 950, voxel=0.014, density=1.4)
    head.ball(at(0.86, 0, 0.98), (0.31, 0.4, 0.29), "fur", "head")
    head.limb(at(0.96, 0, 0.92), at(1.2, 0, 0.83), 0.27, 0.19, "mask", "head", k=0.1, flat=0.8)
    # A broad brow like a hedge, the eyes sit deep below it.
    both(lambda y: head.limb(at(1.06, 0.04 * y, 1.09), at(0.93, 0.3 * y, 1.12), 0.1, 0.075, "fur_dark", "head", k=0.05))
    both(lambda y: head.ball(at(1.05, 0.16 * y, 0.995), 0.08, "fur_dark", op="cut", k=0.03))
    both(lambda y: head.ball(at(0.9, 0.24 * y, 0.86), (0.22, 0.13, 0.16), "mask", "head", k=0.06))
    # Shaggy cheeks point backward.
    for z, long in ((0.95, 0.3), (0.84, 0.34), (0.74, 0.26)):
        both(lambda y: head.limb(at(0.9, 0.27 * y, z), at(0.9 - long, 0.45 * y, z - 0.09), 0.115, 0.024, "mask", "head", k=0.04))
    head.ball(at(1.33, 0, 0.885), (0.1, 0.14, 0.085), "claw", "head", k=0.02)
    both(lambda y: head.ball(at(0.74, 0.27 * y, 1.17), (0.06, 0.12, 0.13), "fur_dark", "head", k=0.03, rot=turn(x=-25 * y)))
    head.rough(0.009, 8)
    jaw = m.layer("jaw", 280, voxel=0.0135, density=1.2)
    jaw.limb(at(0.92, 0, 0.77), at(1.15, 0, 0.68), 0.2, 0.14, "mask", "jaw", flat=0.7)
    jaw.box(at(1.06, 0, 0.82), (0.58, 0.26, 0.11), "mouth", "jaw", r=0.03, k=0.02, rot=turn(y=14))
    teeth = m.layer("teeth", 180, voxel=0.0115, density=0.6)
    # Two broad tusks grow from the lower jaw.
    both(lambda y: teeth.tube([at(1.1, 0.14 * y, 0.72), at(1.15, 0.21 * y, 0.84), at(1.12, 0.23 * y, 0.99)], [0.07, 0.062, 0.018], "tooth", "jaw"))
    both(lambda y: teeth.limb(at(1.2, 0.055 * y, 0.73), at(1.21, 0.058 * y, 0.83), 0.036, 0.012, "tooth", "jaw"))
    eyes = m.layer("eyes", 80, voxel=0.01, density=1.2)
    both(lambda y: eyes.ball(at(1.055, 0.152 * y, 1.0), (0.055, 0.07, 0.044), "eye", "eyes", rot=turn(x=22 * y)))


def _thorn(layer, foot, way, long, thick, bone, lean):
    """Grows out of the fur, swings backward and ends in an ember."""
    way = way / np.linalg.norm(way)
    a = foot + way * long * 0.5
    b = foot + way * long * 0.8 + lean * long * 0.1
    c = foot + way * long + lean * long * 0.26
    layer.limb(foot, a, thick, thick * 0.74, "thorn", bone)
    layer.limb(a, b, thick * 0.74, thick * 0.46, "thorn", bone)
    layer.limb(b, c, thick * 0.46, thick * 0.13, "ember", bone)


def _mane(m):
    mane = m.layer("mane", 1500, voxel=0.0135, density=0.85)
    ahead = np.array([0.9, 0, -0.22])
    ahead /= np.linalg.norm(ahead)
    up = np.array([-ahead[2], 0, ahead[0]])
    left = np.array([0, 1.0, 0])
    rng = np.random.default_rng(4)
    for row, (count, shift, radius, sweep, long, thick, span) in enumerate(((8, 0.12, 0.34, 0.45, 0.52, 0.098, 122), (7, -0.08, 0.34, 0.8, 0.66, 0.112, 100), (5, -0.3, 0.3, 1.2, 0.6, 0.105, 70))):
        for i in range(count):
            a = math.radians(-span + 2 * span * i / (count - 1) + rng.uniform(-5, 5))
            out = up * math.cos(a) + left * math.sin(a)
            foot = NECK + ahead * shift + out * radius * (1 + 0.12 * abs(math.sin(a)))
            way = out - ahead * sweep
            bone = "maneT" if abs(a) < 0.75 else "maneL" if a > 0 else "maneR"
            _thorn(mane, foot, way, long * (1 + 0.18 * math.cos(a)) * rng.uniform(0.9, 1.1), thick, bone, -ahead + up * 0.3)
    # The row runs on along the spine and ends in the tail.
    for x, z, long, bone in ((-0.2, 1.36, 0.36, "chest"), (-0.45, 1.2, 0.3, "hips"), (-0.68, 1.15, 0.24, "hips")):
        _thorn(mane, np.array([x, 0, z - 0.06]), np.array([-0.75, 0, 0.8]), long, 0.095, bone, np.array([-0.6, 0, 0.2]))
    for a in (-50, 0, 50):
        d = np.array([-0.85, math.sin(math.radians(a)) * 0.9, 0.45 * math.cos(math.radians(a)) + 0.1])
        _thorn(mane, np.array([-1.24, 0, 1.02]), d, 0.36, 0.085, "tail2", np.array([-0.3, 0, 0.4]))


def decorate(c):
    fur = c.on("body", "fur") | c.on("head", "fur")
    hair = noise(c.p, 9, 22, 20, 3.0)
    c.brush(fur * ramp(0.52, 0.66, hair), "#e08a45", 0.5)
    c.brush(fur * ramp(0.46, 0.34, hair), "#8a3a27", 0.55)
    # Dark saddle on the back, light belly.
    c.brush(c.on("body", "fur") * ramp(1.12, 1.4, c.p[:, 2] + 0.1 * hair), "#6b2b2c", 0.75)
    c.brush(c.on("body", "fur") * ramp(-0.15, -0.8, c.n[:, 2]), "#e3a563", 0.6)
    low = c.on("body", "fur_dark")
    c.brush(low * ramp(0.52, 0.68, hair), "#a04a34", 0.5)
    mask = c.on("head", "mask") | c.on("jaw", "mask")
    c.brush(mask * ramp(0.45, 0.32, hair), "#c98346", 0.5)
    c.brush(mask * ramp(0.55, 0.7, hair), "#ffdfa6", 0.5)
    thorn = c.on("mane", "thorn")
    lines = noise(c.p, 26, 26, 26, 8.0)
    c.brush(thorn * ramp(0.5, 0.68, lines), "#7d4560", 0.45)


# Movement

def _tail(p, up=0.0, side=0.0):
    p.rot("tail1", y=up, z=side).rot("tail2", y=up * 0.7, z=side * 1.2)


def _flare(p, amount):
    """Opens the wreath: 1 is wide, negative lies down."""
    p.rot("maneT", y=24 * amount).rot("maneL", z=-26 * amount, x=6 * amount).rot("maneR", z=26 * amount, x=-6 * amount)


def idle(p, t):
    b = wave(t)
    p.move("hips", z=-0.02 + 0.008 * b).rot("chest", y=2 + 1.2 * b).rot("neck", y=8 - 2 * b, z=5 * wave(t, 1, 0.1))
    p.rot("head", y=2 + 2 * b, z=9 * wave(t, 1, 0.2)).rot("jaw", y=5 + 4 * wave(t, 2))
    _flare(p, 0.18 * wave(t, 1, 0.15))
    _tail(p, 6 * b, 16 * wave(t, 1, 0.3))
    FEET.stand(p, FL=(0.04,), FR=(-0.08,), BL=(-0.05,), BR=(0.08,))


def run(p, t):
    """Rocks like a barrel on a slope: shoulders fall, hips follow."""
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=0.02 + 0.07 * c, x=0.03 * s).rot("hips", y=9 * s)
    p.rot("chest", y=-13 * wave(t, 1, 0.06)).rot("neck", y=2 + 10 * wave(t, 1, 0.12)).rot("head", y=-4 - 7 * wave(t, 1, 0.05), z=3 * c)
    p.rot("jaw", y=9 + 5 * c)
    _flare(p, -0.35 + 0.3 * wave(t, 1, 0.65))
    _tail(p, 10 + 14 * wave(t, 1, 0.55))
    FEET.walk(p, t, 2.6, BOUND, duty=0.4, lift=0.26, tilt=34, toe=0.24)


def attack(p, t):
    """Turns the shoulder in and rakes with the right paw."""
    back = float(keys(t, (0, 0), (0.28, 1), (0.42, -1), (0.62, -0.6), (1, 0)))
    up = float(keys(t, (0, 0), (0.26, 1), (0.38, 0.55), (0.46, 0), (1, 0)))
    hit = max(0.0, -back)
    p.move("hips", x=-0.1 * max(0, back) + 0.18 * hit, z=-0.04 - 0.05 * hit).rot("hips", y=-7 * up + 3 * hit, z=6 * back)
    p.rot("chest", y=-13 * up + 8 * hit, z=9 * back, x=8 * back).rot("neck", y=4 + 6 * up - 4 * hit, z=8 * back).rot("head", y=2 - 6 * hit, z=-12 * back)
    p.rot("jaw", y=6 + 20 * max(up, hit))
    _flare(p, 0.7 * up + 0.4 * hit)
    _tail(p, 14 * up, -20 * back)
    paw = keys(t, (0, (-0.08, 0, 0)), (0.28, (0.12, -0.18, 0.62)), (0.36, (0.56, -0.02, 0.66)), (0.43, (0.62, 0.34, 0.12)), (0.62, (0.5, 0.36, 0.0)), (1, (-0.08, 0, 0)))
    FEET.stand(p, FL=(0.06,), BL=(-0.05,), BR=(0.08,), FR=(*paw, float(keys(t, (0, 0), (0.28, -50), (0.42, 26), (0.6, 0)))))


def pounce(p, t):
    """castQ: crouches, opens the wreath, then throws itself forward with a roar."""
    low = float(keys(t, (0, 0), (0.32, 1), (0.44, 0), (0.62, 0.55), (1, 0)))
    air = float(keys(t, (0.34, 0), (0.48, 1), (0.58, 0), (1, 0)))
    roar = float(keys(t, (0.4, 0), (0.56, 1), (0.82, 1), (1, 0)))
    p.move("hips", z=-0.22 * low + 0.34 * air, x=-0.16 * low * (t < 0.5) + 0.12 * air + 0.1 * roar).rot("hips", y=8 * low * (t < 0.5) - 16 * air)
    p.rot("chest", y=6 * low - 12 * air - 9 * roar).rot("neck", y=8 * low - 20 * roar).rot("head", y=-6 * low + 4 * roar, z=7 * wave(t, 7) * roar)
    p.rot("jaw", y=4 + 40 * roar)
    _flare(p, -0.5 * low * (t < 0.5) + 1.7 * roar + 0.12 * wave(t, 9) * roar)
    _tail(p, 24 * air + 12 * low)
    FEET.stand(p, FL=(0.04 + 0.34 * air + 0.16 * roar, 0.04 * low + 0.1 * roar, 0.5 * air, -30 * air), FR=(-0.04 + 0.36 * air + 0.16 * roar, -0.04 * low - 0.1 * roar, 0.44 * air, -30 * air), BL=(-0.05 - 0.22 * air, 0, 0.16 * air, 50 * air), BR=(0.06 - 0.24 * air, 0, 0.2 * air, 50 * air))


def death(p, t):
    """The front legs give way, it rolls onto its side, the embers sink."""
    drop = ease(t / 0.3)
    roll = ease((t - 0.24) / 0.4) ** 1.3
    p.move("hips", z=-0.1 * drop - 0.42 * roll, y=0.16 * roll).rot("hips", x=-82 * roll, y=8 * drop * (1 - roll))
    p.rot("chest", y=10 * drop * (1 - roll), x=-4 * roll).rot("neck", y=14 * drop - 8 * roll, x=-6 * roll).rot("head", y=6 * drop + 8 * roll, x=8 * roll)
    p.rot("jaw", y=6 + 16 * roll).move("eyes", x=-0.13 * ease((t - 0.6) / 0.2))
    _flare(p, 0.4 * drop - 1.1 * roll)
    p.rot("maneR", z=26 * roll)
    _tail(p, -14 * roll, 10 * roll)
    if roll < 0.02:
        FEET.stand(p, FL=(0.1 * drop,), FR=(-0.1 * drop,))
        return
    for name, y, bend in (("FL", -26, 50), ("FR", 10, 22), ("BL", 24, -46), ("BR", -8, -20)):
        lift = 6 if name[1] == "L" else 0
        p.rot("leg" + name, y=y * roll, x=lift * roll).rot("shin" + name, y=bend * roll).rot("foot" + name, y=20 * roll)


def rest(p, t):
    """Sleeps with the head between its paws. The wreath breathes."""
    b = wave(t)
    p.move("hips", z=-0.44 + 0.012 * b).rot("hips", y=2).rot("chest", y=6 + 1.2 * b).rot("neck", y=20 - b).rot("head", y=-12, z=7).move("eyes", x=-0.13)
    _flare(p, -0.45 + 0.16 * b)
    _tail(p, -14, 48)
    FEET.stand(p, FL=(0.3, 0.06), FR=(0.24, -0.06), BL=(0.3, 0.12), BR=(0.3, -0.12))


def build():
    m = Model("thornmane", PALETTE, texture=512)
    m.skeleton = skeleton()
    m.extent = 1.7
    m.sockets = {"muzzle": ("head", (1.5, 0, 0.8))}
    _body(m)
    _head(m)
    _mane(m)
    m.decorate = decorate
    m.clips = [
        Clip("idle", 2.6, idle, loop=True, rate=12),
        Clip("run", 0.62, run, loop=True, marks={"stride": 2.6}, rate=24),
        Clip("attack", 0.9, attack, marks={"hit": 0.38}, rate=24),
        Clip("castQ", 1.1, pounce, marks={"hit": 0.6}, rate=24),
        Clip("death", 1.1, death, rate=20),
        Clip("rest", 3.6, rest, loop=True, rate=10),
    ]
    return enlarge(m, 1.25)
