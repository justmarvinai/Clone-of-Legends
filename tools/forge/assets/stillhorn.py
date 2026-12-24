"""Stillhorn: carries a pond through the woods without spilling a drop. Signature shape: wide antlers with water slung between them."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, ease, keys
from forge.shapes import Model, both, turn

from .beasts import TROT, Feet, enlarge

PALETTE = {
    "coat": ("#7199c2", 0.0),
    "coat_dark": ("#41568a", 0.0),
    "pale": ("#dbe8ea", 0.0),
    "horn": ("#e3d3b4", 0.0),
    "hoof": ("#2c3354", 0.15),
    "nose": ("#3a4468", 0.1),
    "water": ("#075f63", 1.0),
    "water_light": ("#2a8076", 1.0),
    "eye": ("#2f9a8e", 1.0),
}
FEET = Feet(0.14, FL=(0.42, 0.24, 1), FR=(0.42, -0.24, 1), BL=(-0.62, 0.24, -1), BR=(-0.62, -0.24, -1))
POOL = np.array([0.74, 0, 2.12])


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.5, 0, 1.12)).bone("chest", "hips", (0.1, 0, 1.16))
    s.bone("neck", "chest", (0.46, 0, 1.36)).bone("head", "neck", (0.76, 0, 1.74)).bone("eyes", "head", (0.9, 0, 1.8))
    s.bone("beard", "neck", (0.66, 0, 1.4)).bone("water", "head", POOL).bone("drops", "water", POOL - (0, 0, 0.12))
    s.bone("tail", "hips", (-0.82, 0, 1.22))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("ear" + side, "head", (0.7, 0.14 * y, 1.86)).bone("fringe" + side, "chest", (-0.1, 0.3 * y, 1.05))
        s.bone("legF" + side, "chest", (0.36, 0.2 * y, 1.02)).bone("shinF" + side, "legF" + side, (0.44, 0.24 * y, 0.56)).bone("footF" + side, "shinF" + side, (0.42, 0.24 * y, 0.14))
        s.bone("legB" + side, "hips", (-0.52, 0.2 * y, 1.02)).bone("shinB" + side, "legB" + side, (-0.68, 0.24 * y, 0.58)).bone("footB" + side, "shinB" + side, (-0.62, 0.24 * y, 0.14))
    return s


def _body(m):
    body = m.layer("body", 1500, voxel=0.017, density=0.8)
    body.ball((0.26, 0, 1.14), (0.42, 0.35, 0.4), "coat", "chest")
    body.ball((0.14, 0, 1.38), (0.36, 0.26, 0.2), "coat", "chest", k=0.14)
    body.limb((0.1, 0, 1.12), (-0.5, 0, 1.13), 0.36, 0.31, "coat", "chest", k=0.1, bend=("hips", 0.2, 0.5))
    body.ball((-0.56, 0, 1.14), (0.32, 0.31, 0.32), "coat", "hips", k=0.08)
    body.limb((0.36, 0, 1.28), (0.76, 0, 1.76), 0.31, 0.17, "coat", "neck", k=0.12)
    body.tube([(-0.82, 0, 1.26), (-0.98, 0, 1.1), (-1.0, 0, 0.82)], [0.075, 0.11, 0.03], "pale", "tail", k=0.05)

    def leg(y):
        s = "L" if y > 0 else "R"
        body.limb((0.34, 0.2 * y, 1.02), (0.44, 0.24 * y, 0.56), 0.2, 0.115, "coat", "legF" + s, k=0.1)
        body.limb((0.44, 0.24 * y, 0.56), (0.42, 0.24 * y, 0.2), 0.115, 0.09, "coat_dark", "shinF" + s, k=0.03)
        body.limb((-0.52, 0.19 * y, 1.02), (-0.68, 0.24 * y, 0.58), 0.25, 0.115, "coat", "legB" + s, k=0.1)
        body.limb((-0.68, 0.24 * y, 0.58), (-0.62, 0.24 * y, 0.2), 0.115, 0.09, "coat_dark", "shinB" + s, k=0.03)

    both(leg)
    body.rough(0.014, 7)

    hooves = m.layer("hooves", 560, voxel=0.0125, density=0.6)
    for y in (1, -1):
        for name, x in (("F", 0.42), ("B", -0.62)):
            bone = "foot" + name + ("L" if y > 0 else "R")
            # Long feathers fall over broad hooves.
            hooves.cone((x + 0.02, 0.24 * y, 0.17), 0.2, 0.17, 0.09, "pale", bone, r=0.03)
            for a in range(0, 360, 72):
                d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
                hooves.limb(np.array([x, 0.24 * y, 0.24]) + d * 0.08, np.array([x, 0.24 * y, 0.06]) + d * 0.18, 0.05, 0.018, "pale", bone, k=0.02)
            hooves.cone((x + 0.06, 0.24 * y, 0.06), 0.12, 0.15, 0.12, "hoof", bone, r=0.02)

    # The coat hangs like a curtain, longest in front.
    fringe = m.layer("fringe", 900, voxel=0.0145, density=0.8)
    for y in (1, -1):
        bone = "fringeL" if y > 0 else "fringeR"
        fringe.ball((-0.08, 0.27 * y, 1.02), (0.6, 0.1, 0.32), "coat", bone, rot=turn(x=-15 * y, y=-3))
        for i in range(10):
            # Locks grow out of the curtain and end at different heights.
            x, long = 0.42 - 0.108 * i, (0.3, 0.36, 0.27, 0.34, 0.25, 0.32, 0.24, 0.29, 0.22, 0.24)[i]
            out = 0.36 + 0.03 * (i % 2) - 0.004 * (i - 4) ** 2
            top, middle, tip = np.array([x + 0.03, (out - 0.03) * y, 1.02]), np.array([x, out * y, 0.86 - long * 0.2]), np.array([x - 0.07, (out - 0.02) * y, 0.86 - long])
            fringe.limb(top, middle, 0.03, 0.068, "coat", bone, k=0.045)
            fringe.limb(middle, tip, 0.068, 0.012, "pale", bone, k=0.03)
    fringe.rough(0.014, 13, 4)


def _head(m):
    head = m.layer("head", 620, voxel=0.012, density=1.6)
    head.ball((0.8, 0, 1.82), (0.18, 0.16, 0.155), "coat", "head")
    head.limb((0.88, 0, 1.79), (1.12, 0, 1.63), 0.13, 0.1, "coat", "head", k=0.05)
    head.ball((1.14, 0, 1.615), (0.1, 0.115, 0.09), "pale", "head", k=0.04)
    head.ball((1.2, 0, 1.655), (0.05, 0.08, 0.045), "nose", "head", k=0.02)
    # Heavy, peaceful lids.
    both(lambda y: head.ball((0.9, 0.125 * y, 1.8), 0.05, "coat_dark", op="cut", k=0.02))
    both(lambda y: head.limb((0.98, 0.115 * y, 1.825), (0.82, 0.17 * y, 1.84), 0.045, 0.04, "pale", "head", k=0.02))
    both(lambda y: head.limb((0.7, 0.13 * y, 1.86), (0.62, 0.42 * y, 1.76), 0.055, 0.02, "coat", "ear" + ("L" if y > 0 else "R"), k=0.03, flat=1.0))
    both(lambda y: head.ball((0.65, 0.29 * y, 1.8), (0.055, 0.13, 0.05), "coat", "ear" + ("L" if y > 0 else "R"), k=0.03, rot=turn(x=-18 * y)))
    # Shaggy beard under throat and chin.
    beard = m.layer("beard", 520, voxel=0.0135, density=1.0)
    for y, x, z, long in ((0, 0.72, 1.6, 0.62), (0.1, 0.66, 1.56, 0.55), (-0.1, 0.66, 1.56, 0.55), (0.18, 0.54, 1.46, 0.5), (-0.18, 0.54, 1.46, 0.5)):
        beard.tube([(x, y, z), (x + 0.04, y * 1.25, z - long * 0.5), (x, y * 1.1, z - long)], [0.11, 0.1, 0.022], "pale", ["neck", "beard"], k=0.05)
    beard.limb((1.04, 0, 1.58), (1.02, 0, 1.4), 0.06, 0.018, "pale", "head")
    beard.rough(0.012, 16, 5)
    eyes = m.layer("eyes", 60, voxel=0.009, density=1.0)
    both(lambda y: eyes.ball((0.91, 0.128 * y, 1.785), (0.04, 0.03, 0.026), "eye", "eyes", rot=turn(z=20 * y)))

    horns = m.layer("horns", 860, voxel=0.0125, density=0.9)

    def antler(y):
        # A beam like a carrying yoke, broad fingers rise from it.
        path = [(0.74, 0.07 * y, 1.94), (0.68, 0.26 * y, 2.0), (0.68, 0.5 * y, 1.99), (0.72, 0.74 * y, 2.08), (0.78, 0.9 * y, 2.26), (0.8, 0.93 * y, 2.42)]
        horns.tube(path, [0.075, 0.07, 0.074, 0.08, 0.062, 0.02], "horn", "head", k=0.03)
        for foot, tip, r in (((0.66, 0.42 * y, 2.0), (0.5, 0.52 * y, 2.33), 0.06), ((0.68, 0.62 * y, 2.03), (0.5, 0.76 * y, 2.4), 0.062), ((0.74, 0.8 * y, 2.14), (0.62, 1.0 * y, 2.44), 0.055), ((0.74, 0.74 * y, 2.08), (0.98, 0.86 * y, 2.2), 0.055), ((0.7, 0.34 * y, 1.98), (0.92, 0.4 * y, 2.04), 0.045)):
            foot, tip = np.array(foot), np.array(tip)
            middle = foot * 0.45 + tip * 0.55 - np.array([0, 0, 0.03])
            horns.tube([foot, middle, tip], [r, r * 0.85, r * 0.3], "horn", "head", k=0.035)

    both(antler)


def _water(m):
    pool = m.layer("water", 420, voxel=0.013, density=1.0)
    pool.at(POOL)
    # It sags like a hammock, is flat on top and clings to the horns with thin arms.
    pool.ball((0, 0, 0.04), (0.23, 0.47, 0.16), "water", "water")
    pool.ball((0.05, 0.12, 0.03), (0.22, 0.24, 0.14), "water", "water", k=0.05)
    pool.ball((-0.05, -0.16, 0.03), (0.21, 0.25, 0.14), "water", "water", k=0.05)
    pool.ball((0.02, 0, -0.08), (0.14, 0.24, 0.13), "water", "water", k=0.07)
    both(lambda y: pool.limb((-0.03, 0.4 * y, 0.03), (0.0, 0.66 * y, 0.05), 0.07, 0.02, "water", "water", k=0.05))
    pool.half((0, 0, 0.06), (0, 0, -1), op="cut", color="water_light", k=0.02)
    for x, y, z, r in ((0.04, 0.24, -0.26, 0.036), (0.06, -0.3, -0.22, 0.03), (0.06, -0.02, -0.38, 0.042)):
        pool.ball((x, y, z), (r, r, r * 1.6), "water_light", "drops")
        pool.limb((x, y, z), (x, y, z + r * 2.6), r * 0.7, r * 0.1, "water_light", "drops", k=0.01)
    pool.at()


def decorate(c):
    hair = noise(c.p, 12, 20, 7, 3.0)
    coat = c.on(color="coat")
    c.brush(coat * ramp(0.52, 0.68, hair), "#a3c4dc", 0.5)
    c.brush(coat * ramp(0.46, 0.32, hair), "#4d6a9c", 0.5)
    # A star map of pale spots on back and hips, dark toward the belly.
    back = c.on("body", "coat")
    c.brush(back * ramp(0.95, 0.7, c.p[:, 2]), "#3d5286", 0.6)
    spots = noise(c.p, 7, 7, 7, 14.0)
    c.brush(back * ramp(0.64, 0.68, spots) * ramp(1.15, 1.3, c.p[:, 2]), "#d3e6ea", 0.75)
    pale = c.on(color="pale")
    c.brush(pale * ramp(0.47, 0.33, hair), "#93aebf", 0.6)
    horn = c.on("horns", "horn")
    c.brush(horn * ramp(0.5, 0.62, noise(c.p, 11, 11, 11, 6.0)) * ramp(2.32, 2.02, c.p[:, 2]), "#6d9a8c", 0.55)
    c.brush(horn * ramp(2.2, 2.44, c.p[:, 2]), "#fff4da", 0.6)
    _paint_water(c)


def _paint_water(c):
    """Deep and dark in the middle, light along the shore. The moon and a few stars lie in it."""
    p = c.p - POOL
    top = c.on("water") & (c.n[:, 2] > 0.6)
    x, y = p[:, 0], p[:, 1]
    wander = 0.12 * (noise(c.p, 5, 5, 5, 40.0) - 0.5)
    shore = np.hypot(x / 0.235, y / 0.48) + wander * 2
    c.brush(top * ramp(0.97, 0.86, shore), "#1c8f94", 1.0, 0.35)
    c.brush(top * ramp(0.9, 0.35, shore), "#0b3b56", 0.95)
    ripple = np.abs(((np.hypot(x - 0.05, (y - 0.14) * 0.72) + wander * 0.3) / 0.075) % 1 - 0.5)
    c.brush(top * ramp(0.36, 0.46, ripple) * ramp(0.98, 0.8, shore), "#53c9c2", 0.45)
    moon = ramp(0.092, 0.08, np.hypot(x + 0.02, y + 0.16)) * ramp(0.07, 0.082, np.hypot(x + 0.055, y + 0.135))
    c.brush(top * moon, "#f4fbf0", 1.0)
    for sx, sy, r in ((0.06, 0.02, 0.012), (-0.09, 0.05, 0.009), (0.1, -0.2, 0.01), (-0.02, 0.26, 0.012), (0.09, 0.2, 0.008), (-0.1, -0.02, 0.007)):
        c.brush(top * ramp(r, r * 0.5, np.hypot(x - sx, y - sy)), "#f4fbf0", 1.0)
    # Below, only the upper edge glows.
    under = c.on("water", "water") & (c.n[:, 2] < 0.5)
    c.brush(under & (p[:, 2] < 0.0 + wander * 0.8), "#17777f", 1.0, 0.35)
    c.brush(under * ramp(-0.04, -0.2, p[:, 2]), "#0b3b56", 0.8)


# Movement

def _sway(p, side=0.0, lean=0.0):
    """The pond stays level whatever the head does, only a little late."""
    p.orient("water", turn(x=side, y=lean))
    p.move("drops", z=-0.012 * abs(side) * 0.2)
    p.rot("fringeL", x=side * 0.7).rot("fringeR", x=side * 0.7).rot("beard", y=lean, x=side * 0.8).rot("tail", x=side)


def idle(p, t):
    b, slow = wave(t), wave(t, 1, 0.2)
    p.move("hips", z=-0.02 + 0.008 * b).rot("chest", y=0.8 * b).rot("neck", y=3 + 2 * slow, z=4 * wave(t, 1, 0.4))
    p.rot("head", y=2 - 2 * slow, z=7 * wave(t, 1, 0.45), x=2 * b)
    p.rot("earL", z=12 * max(0, wave(t, 2, 0.1)) ** 3).rot("earR", z=-12 * max(0, wave(t, 2, 0.6)) ** 3)
    _sway(p, 2.5 * b, 1.5 * slow)
    FEET.stand(p, FL=(0.05,), FR=(-0.06,), BL=(-0.07,), BR=(0.06,))


def run(p, t):
    """A stately trot, the head hardly moves."""
    bounce = wave(t, 2, 0.1)
    p.move("hips", z=-0.03 + 0.035 * bounce).rot("hips", y=1.5 * wave(t, 2, 0.3), x=2 * wave(t), z=2 * wave(t, 1, 0.25))
    p.rot("chest", y=-1.5 * wave(t, 2, 0.3), z=-3 * wave(t, 1, 0.25)).rot("neck", y=9 - 3 * bounce).rot("head", y=-4 + 3 * bounce)
    _sway(p, 5 * wave(t, 1, 0.1), -5 + 4 * wave(t, 2, 0.35))
    p.rot("tail", y=18 + 8 * bounce)
    FEET.walk(p, t, 2.1, TROT, duty=0.5, lift=0.26, tilt=30, toe=0.06)


def _pour(p, t, dip, toss, hit):
    p.move("hips", z=-0.02 - 0.05 * dip, x=-0.06 * dip + 0.08 * toss).rot("hips", y=2 * dip - 3 * toss)
    p.rot("chest", y=5 * dip - 8 * toss).rot("neck", y=30 * dip - 16 * toss).rot("head", y=8 * dip - 14 * toss)
    p.rot("earL", z=-18 * toss).rot("earR", z=18 * toss)


def attack(p, t):
    """Nods once, and a handful of water leaves the pond."""
    dip = float(keys(t, (0, 0), (0.32, 1), (0.46, 0), (1, 0)))
    toss = float(keys(t, (0.3, 0), (0.46, 1), (0.62, 0.55), (1, 0)))
    _pour(p, t, dip * 0.7, toss * 0.8, 0.44)
    _sway(p, 0, 14 * dip - 20 * toss)
    p.move("water", x=0.09 * toss, z=0.05 * toss).move("drops", x=0.5 * float(keys(t, (0.38, 0), (0.5, 1), (0.7, 0.4), (1, 0))), z=0.2 * toss)
    FEET.stand(p, FL=(0.12,), FR=(-0.04,), BL=(-0.07,), BR=(0.06,))


def flood(p, t):
    """castQ: bows deep, rears up on the hind legs and throws the whole pond."""
    dip = float(keys(t, (0, 0), (0.28, 1), (0.42, 0), (1, 0)))
    rear = float(keys(t, (0.26, 0), (0.46, 1), (0.6, 0.15), (0.72, 0), (1, 0)))
    toss = float(keys(t, (0.4, 0), (0.56, 1), (0.74, 0.7), (1, 0)))
    p.move("hips", z=-0.02 - 0.08 * dip - 0.1 * rear, x=-0.1 * dip - 0.05 * rear + 0.12 * toss).rot("hips", y=4 * dip - 30 * rear + 4 * toss)
    p.rot("chest", y=6 * dip - 8 * rear + 6 * toss).rot("neck", y=36 * dip - 10 * rear + 18 * toss).rot("head", y=10 * dip + 6 * rear + 10 * toss)
    p.rot("earL", z=-24 * rear).rot("earR", z=24 * rear)
    _sway(p, 0, 16 * dip - 28 * rear + 34 * toss)
    p.move("water", x=-0.05 * rear + 0.22 * toss, z=0.1 * rear + 0.04 * toss).move("drops", x=0.8 * float(keys(t, (0.46, 0), (0.6, 1), (0.8, 0.4), (1, 0))), z=0.3 * toss)
    FEET.stand(p, FL=(0.08 + 0.16 * rear, 0, 0.62 * rear, 50 * rear), FR=(-0.02 + 0.2 * rear, 0, 0.5 * rear, 60 * rear), BL=(-0.02,), BR=(0.08,))


def death(p, t):
    """Kneels like someone very tired, lies down, and lays the pond on the ground."""
    knees = ease(t / 0.35)
    lie = ease((t - 0.28) / 0.34) ** 1.2
    p.move("hips", z=-0.24 * knees - 0.58 * lie, y=0.12 * lie).rot("hips", y=9 * knees * (1 - lie), x=-74 * lie)
    p.rot("chest", y=6 * knees * (1 - lie)).rot("neck", y=26 * knees + 4 * lie, x=-8 * lie).rot("head", y=10 * knees + 14 * lie, x=6 * lie)
    p.move("eyes", x=-0.1 * ease((t - 0.55) / 0.15))
    p.rot("beard", x=-10 * lie).rot("fringeL", x=-14 * lie).rot("fringeR", x=16 * lie)
    p.orient("water", turn(x=-20 * lie)).move("water", z=-0.05 * lie)
    if lie < 0.02:
        FEET.stand(p, FL=(-0.1 * knees,), FR=(-0.16 * knees,))
        return
    for name, y, bend in (("FL", -20, 60), ("FR", 14, 30), ("BL", 24, -52), ("BR", -6, -26)):
        p.rot("leg" + name, y=y * lie, x=(5 if name[1] == "L" else 0) * lie).rot("shin" + name, y=bend * lie).rot("foot" + name, y=26 * lie)


def rest(p, t):
    """Lies with folded legs. Not a ripple."""
    b = wave(t)
    p.move("hips", z=-0.76 + 0.008 * b).rot("hips", y=1).rot("chest", y=1 + 0.8 * b).rot("neck", y=14 + 1.5 * b, z=5).rot("head", y=4 - b, z=4)
    p.move("eyes", x=-0.1)
    _sway(p, 1.5 * b, 0)
    p.rot("fringeL", x=22).rot("fringeR", x=-22)
    FEET.stand(p, FL=(0.2, 0.08, -0.06), FR=(0.1, -0.06, -0.06), BL=(0.2, 0.1, -0.06), BR=(0.28, -0.12, -0.06))


def build():
    m = Model("stillhorn", PALETTE, texture=512)
    m.skeleton = skeleton()
    m.extent = 1.4
    m.sockets = {"muzzle": ("water", POOL + (0.2, 0, 0.05))}
    _body(m)
    _head(m)
    _water(m)
    m.decorate = decorate
    m.clips = [
        Clip("idle", 3.6, idle, loop=True, rate=12),
        Clip("run", 0.95, run, loop=True, marks={"stride": 2.1}, rate=20),
        Clip("attack", 1.0, attack, marks={"hit": 0.44}, rate=24),
        Clip("castQ", 1.4, flood, marks={"hit": 0.76}, rate=24),
        Clip("death", 1.4, death, rate=20),
        Clip("rest", 4.0, rest, loop=True, rate=10),
    ]
    return enlarge(m, 1.4)
