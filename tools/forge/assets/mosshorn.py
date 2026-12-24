"""Mosshorn: a hill that changed its mind and went for a walk. Signature shape: one broad, blunt horn plate."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, ease, keys
from forge.shapes import Model, both, turn

from .beasts import TROT, Feet, enlarge

PALETTE = {
    "stone": ("#a59c8c", 0.0),
    "moss": ("#8ea83c", 0.0),
    "moss_dark": ("#6b8a34", 0.0),
    "hide": ("#83704a", 0.0),
    "hide_dark": ("#544836", 0.0),
    "horn": ("#ead7a8", 0.0),
    "nail": ("#c9b48c", 0.0),
    "cap": ("#df5236", 0.0),
    "stem": ("#f3e6cb", 0.0),
    "eye": ("#e8871e", 1.0),
}
FEET = Feet(0.13, FL=(0.5, 0.5, -1), FR=(0.5, -0.5, -1), BL=(-0.66, 0.5, 1), BR=(-0.66, -0.5, 1))
UPRIGHT = np.array([[0, 0, 1.0], [1.0, 0, 0], [0, 1.0, 0]])


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.45, 0, 0.72)).bone("chest", "hips", (0.15, 0, 0.74))
    s.bone("neck", "chest", (0.55, 0, 0.74)).bone("head", "neck", (0.8, 0, 0.7)).bone("jaw", "head", (0.92, 0, 0.5)).bone("eyes", "head", (0.96, 0, 0.7))
    s.bone("grass", "chest", (-0.1, 0, 1.4)).bone("tail", "hips", (-0.95, 0, 0.7))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("legF" + side, "chest", (0.42, 0.42 * y, 0.7)).bone("shinF" + side, "legF" + side, (0.38, 0.5 * y, 0.4)).bone("footF" + side, "shinF" + side, (0.5, 0.5 * y, 0.13))
        s.bone("legB" + side, "hips", (-0.58, 0.42 * y, 0.7)).bone("shinB" + side, "legB" + side, (-0.5, 0.5 * y, 0.4)).bone("footB" + side, "shinB" + side, (-0.64, 0.5 * y, 0.13))
    return s


def _body(m):
    body = m.layer("body", 1150, voxel=0.018, density=0.7)
    body.ball((0.12, 0, 0.72), (0.56, 0.52, 0.34), "hide", "chest")
    body.ball((-0.5, 0, 0.72), (0.5, 0.52, 0.34), "hide", "hips", k=0.1)
    body.limb((0.45, 0, 0.8), (0.82, 0, 0.72), 0.36, 0.3, "hide", "neck", k=0.12)
    body.limb((-0.9, 0, 0.68), (-1.16, 0, 0.5), 0.15, 0.05, "hide", "tail", k=0.08)

    def leg(y):
        s = "L" if y > 0 else "R"
        for q, x, knee, foot in (("F", 0.42, 0.38, 0.5), ("B", -0.58, -0.5, -0.64)):
            body.limb((x, 0.4 * y, 0.68), (knee, 0.5 * y, 0.4), 0.26, 0.215, "hide", f"leg{q}{s}", k=0.08)
            body.limb((knee, 0.5 * y, 0.4), (foot, 0.5 * y, 0.14), 0.2, 0.2, "hide_dark", f"shin{q}{s}", k=0.05)
            body.ball((foot + 0.04, 0.5 * y, 0.09), (0.235, 0.22, 0.1), "hide_dark", f"foot{q}{s}", k=0.05)

    both(leg)
    body.rough(0.016, 8)
    nails = m.layer("nails", 260, voxel=0.0135, density=0.5)
    for y in (1, -1):
        for q, foot in (("F", 0.5), ("B", -0.64)):
            for a in (-38, 0, 38):
                d = turn(z=a) @ np.array([0.22, 0, 0])
                nails.ball(np.array([foot + 0.04, 0.5 * y, 0.055]) + d, (0.065, 0.062, 0.06), "nail", f"foot{q}{'L' if y > 0 else 'R'}", rot=turn(z=a))


def _shell(m):
    """A boulder with a meadow on it."""
    shell = m.layer("shell", 900, voxel=0.021, density=0.9)
    shell.ball((-0.18, 0, 0.9), (0.84, 0.72, 0.62), "stone", "chest", bend=None)
    shell.ball((-0.62, 0.1, 0.92), (0.42, 0.5, 0.42), "stone", "hips", k=0.1)
    shell.ball((0.24, -0.08, 1.06), (0.4, 0.46, 0.4), "stone", "chest", k=0.1)
    rng = np.random.default_rng(12)
    for i in range(13):
        a = math.tau * (i + rng.uniform(-0.3, 0.3)) / 13
        up = (0.12, 0.5, 0.78)[i % 3]
        n = np.array([math.cos(a) * math.sqrt(1 - up * up), math.sin(a) * math.sqrt(1 - up * up), up])
        reach = 1 / math.sqrt((n[0] / 0.86) ** 2 + (n[1] / 0.74) ** 2 + (n[2] / 0.62) ** 2)
        shell.half(np.array([-0.18, 0, 0.9]) + n * reach * rng.uniform(0.87, 0.94), -n, op="cut", color="stone", k=0.02)
    shell.half((0, 0, 0.72), (0.12, 0, 1), op="cut", color="stone", k=0.04)
    shell.rough(0.014, 5)
    shell.rough(0.006, 16)
    shell.weigh = lambda p: {"hips": ramp(-0.1, -0.5, p[:, 0]), "chest": ramp(-0.5, -0.1, p[:, 0])}

    moss = m.layer("moss", 780, voxel=0.017, density=0.8)
    for x, y, z, r in ((0.12, 0.05, 1.42, 0.34), (-0.3, -0.16, 1.46, 0.36), (-0.62, 0.12, 1.3, 0.34), (-0.14, 0.4, 1.28, 0.28), (0.3, -0.34, 1.22, 0.22), (-0.6, -0.36, 1.14, 0.24)):
        moss.ball((x, y, z - 0.04), (r, r, 0.12), "moss", "chest" if x > -0.35 else "hips", k=0.08)
    # Moss runs over the edge in long tongues.
    for x, y, z, long, bone in ((-0.05, 0.62, 1.12, 0.32, "chest"), (0.12, 0.6, 1.08, 0.22, "chest"), (-0.5, 0.54, 1.1, 0.34, "hips"), (-0.34, -0.62, 1.12, 0.36, "chest"), (-0.12, -0.64, 1.14, 0.26, "chest"), (-0.98, 0.1, 1.02, 0.3, "hips"), (0.34, 0.5, 1.12, 0.22, "chest"), (0.42, -0.46, 1.06, 0.26, "chest")):
        top = np.array([x, y, z])
        moss.limb(top + (-np.sign(x + 0.3) * 0.04, -0.1 * np.sign(y), 0.1), top, 0.12, 0.1, "moss", bone, k=0.06)
        moss.limb(top, top + (0, 0.04 * np.sign(y), -long), 0.1, 0.03, "moss_dark", bone, k=0.05)
    moss.rough(0.02, 11)

    grass = m.layer("grass", 420, voxel=0.0125, density=0.5)
    for x, y, z, size in ((0.02, 0.22, 1.44, 1.0), (-0.42, 0.02, 1.48, 1.15), (0.26, -0.12, 1.4, 0.8), (-0.76, -0.1, 1.28, 0.8)):
        for i in range(5):
            a = math.tau * (i + 0.3) / 5
            d = np.array([math.cos(a), math.sin(a), 0])
            foot = np.array([x, y, z - 0.05])
            grass.tube([foot, foot + d * 0.05 * size + (0, 0, 0.17 * size), foot + d * 0.17 * size + (0, 0, (0.3 if i % 2 else 0.22) * size)], [0.042 * size, 0.036 * size, 0.01], "moss" if i % 2 else "moss_dark", "grass", k=0.01)

    fungi = m.layer("mushrooms", 520, voxel=0.0125, density=0.8)
    for x, y, z, r, lean, color in ((-0.2, -0.42, 1.36, 0.15, -16, "cap"), (-0.38, -0.5, 1.24, 0.095, -26, "cap"), (-0.06, -0.5, 1.26, 0.08, -30, "cap"), (-0.62, 0.34, 1.3, 0.125, 20, "cap"), (-0.78, 0.24, 1.2, 0.08, 24, "cap"), (0.34, 0.24, 1.32, 0.09, 14, "cap")):
        fungi.at((x, y, z), turn(x=-lean))
        fungi.limb((0, 0, -0.08), (0, 0, r * 0.9), r * 0.36, r * 0.28, "stem", "chest" if x > -0.35 else "hips")
        fungi.lathe((0, 0, r * 0.8), [(0, 0), (r * 0.9, -r * 0.16), (r, r * 0.02), (r * 0.78, r * 0.5), (0, r * 0.78)], color, "chest" if x > -0.35 else "hips", r=0.008)
    fungi.at()


def _head(m):
    head = m.layer("head", 520, voxel=0.0145, density=1.4)
    head.ball((0.86, 0, 0.7), (0.26, 0.31, 0.25), "hide", "head")
    head.limb((0.96, 0, 0.62), (1.18, 0, 0.5), 0.22, 0.16, "hide", "head", k=0.06, flat=0.8)
    both(lambda y: head.ball((1.3, 0.09 * y, 0.52), 0.045, "hide_dark", op="cut", k=0.02))
    both(lambda y: head.ball((1.04, 0.255 * y, 0.68), 0.075, "hide_dark", op="cut", k=0.03))
    both(lambda y: head.limb((1.14, 0.2 * y, 0.78), (0.94, 0.34 * y, 0.78), 0.065, 0.055, "hide_dark", "head", k=0.03))
    both(lambda y: head.ball((0.72, 0.32 * y, 0.76), (0.13, 0.05, 0.075), "hide_dark", "head", k=0.03, rot=turn(z=-40 * y)))
    head.rough(0.01, 10)
    jaw = m.layer("jaw", 170, voxel=0.0145, density=0.8)
    jaw.limb((0.9, 0, 0.5), (1.16, 0, 0.38), 0.17, 0.12, "hide_dark", "jaw", flat=0.75)
    eyes = m.layer("eyes", 70, voxel=0.01, density=1.0)
    both(lambda y: eyes.ball((1.035, 0.245 * y, 0.685), (0.05, 0.045, 0.045), "eye", "eyes"))

    # The plate grows out of the brow and leans into the wind.
    horn = m.layer("horn", 480, voxel=0.0165, density=1.3)
    horn.at((1.04, 0, 0.74), turn(y=9))
    rim = [(-0.24, -0.06), (0.24, -0.06), (0.36, 0.16), (0.52, 0.42), (0.6, 0.62), (0.54, 0.76), (0.36, 0.8), (0.18, 0.74), (0.0, 0.72), (-0.18, 0.74), (-0.36, 0.8), (-0.54, 0.76), (-0.6, 0.62), (-0.52, 0.42), (-0.36, 0.16)]
    horn.prism((0, 0, 0), rim, 0.24, "horn", "head", r=0.07, rot=UPRIGHT)
    # Hollow in front like a shovel, a keel in the middle.
    horn.ball((0.98, 0, 0.44), (0.92, 1.1, 0.75), "horn", op="cut", k=0.05)
    horn.limb((0.06, 0, -0.04), (0.08, 0, 0.6), 0.12, 0.055, "horn", "head", k=0.08)
    horn.limb((-0.06, 0, 0.1), (-0.12, 0, 0.6), 0.14, 0.08, "horn", "head", k=0.08)
    horn.rough(0.007, 7)
    horn.at()


def decorate(c):
    x, y, z = c.p.T
    up = c.n[:, 2]
    patch = noise(c.p, 4, 4, 4, 7.0)
    fine = noise(c.p, 20, 20, 20, 2.0)
    stone = c.on("shell", "stone")
    bands = noise(c.p, 2.5, 2.5, 15, 5.0)
    c.brush(stone * ramp(0.53, 0.64, bands), "#d0c5ac", 0.5)
    c.brush(stone * ramp(0.46, 0.34, bands), "#6e6759", 0.55)
    c.brush(stone * ramp(0.35, 0.75, up + 0.6 * (patch - 0.5)), "#7f9a3a", 0.85)
    green = c.on(color="moss")
    c.brush(green * ramp(0.54, 0.68, fine), "#c6d65c", 0.55)
    c.brush(green * ramp(0.46, 0.34, fine), "#5b7a2f", 0.6)
    for color, light, dark in (("hide", "#a89162", "#5f5037"), ("hide_dark", "#75654a", "#3b3228")):
        skin = c.on(color=color)
        wrinkle = noise(c.p, 8, 8, 20, 9.0)
        c.brush(skin * ramp(0.54, 0.66, wrinkle), light, 0.5)
        c.brush(skin * ramp(0.45, 0.34, wrinkle), dark, 0.5)
    horn = c.on("horn")
    rings = np.sin((z + 0.35 * np.abs(y) ** 1.6) * 44 + 5 * patch)
    c.brush(horn * ramp(0.35, 0.9, rings), "#b8955c", 0.45)
    c.brush(horn * ramp(1.05, 0.78, z + 0.1 * patch), "#7d6238", 0.6)
    c.brush(horn * ramp(1.34, 1.5, z), "#fff3d0", 0.55)
    cap = c.on("mushrooms", "cap")
    c.brush(cap & (up < -0.35), "#f0d2a2", 0.9)
    dots = noise(c.p, 17, 17, 17, 21.0)
    c.brush(cap * ramp(0.64, 0.67, dots) * (up > 0.1), "#fff2dc", 1.0)


# Movement

def idle(p, t):
    """Chews. The meadow on its back nods along."""
    b = wave(t)
    p.move("hips", z=-0.012 + 0.008 * b).rot("chest", y=0.8 * b).rot("neck", y=3 + 2 * wave(t, 1, 0.2)).rot("head", y=2 - 2 * b, z=8 * wave(t, 1, 0.35))
    p.rot("jaw", y=5 + 5 * wave(t, 4), z=4 * wave(t, 4, 0.25))
    p.rot("grass", x=5 * wave(t, 1, 0.1), y=4 * wave(t, 2, 0.3)).rot("tail", z=14 * wave(t, 2))
    FEET.stand(p, FL=(0.03,), FR=(-0.04,), BL=(-0.04,), BR=(0.04,))


def run(p, t):
    bounce = wave(t, 2, 0.1)
    p.move("hips", z=-0.02 + 0.03 * bounce).rot("hips", x=5 * wave(t, 1, 0.05), y=1.5 * wave(t, 2, 0.3), z=3 * wave(t, 1, 0.25))
    p.rot("chest", x=-2 * wave(t, 1, 0.05), z=-5 * wave(t, 1, 0.25)).rot("neck", y=6 - 3 * bounce, z=-3 * wave(t, 1, 0.25)).rot("head", y=3 + 3 * bounce)
    p.rot("grass", y=-10 + 8 * wave(t, 2, 0.3), x=-6 * wave(t)).rot("tail", z=18 * wave(t, 1, 0.1))
    FEET.walk(p, t, 1.45, TROT, duty=0.52, lift=0.18, tilt=26, toe=0.15)


def attack(p, t):
    """One short push with everything it weighs."""
    back = float(keys(t, (0, 0), (0.32, 1), (0.46, 0), (1, 0)))
    push = float(keys(t, (0.32, 0), (0.46, 1), (0.62, 0.75), (1, 0)))
    p.move("hips", x=-0.2 * back + 0.26 * push, z=-0.05 * back - 0.03 * push).rot("hips", y=-3 * back + 3 * push)
    p.rot("chest", y=-3 * back + 4 * push).rot("neck", y=-8 * back + 12 * push).rot("head", y=-6 * back + 20 * push)
    p.rot("grass", y=14 * back - 22 * push).rot("tail", y=20 * push)
    FEET.stand(p, FL=(0.18 * push,), FR=(0.1 * push - 0.04,), BL=(-0.08,), BR=(0.02,))


def toss(p, t):
    """castQ: digs the plate under its enemies and throws them into the air."""
    dig = float(keys(t, (0, 0), (0.34, 1), (0.44, 0.9), (0.54, 0), (1, 0)))
    fling = float(keys(t, (0.42, 0), (0.56, 1), (0.7, 0.8), (0.86, 0), (1, 0)))
    p.move("hips", x=-0.1 * dig + 0.2 * fling, z=-0.1 * dig - 0.06 * fling).rot("hips", y=7 * dig - 22 * fling)
    p.rot("chest", y=6 * dig - 8 * fling).rot("neck", y=20 * dig - 14 * fling).rot("head", y=20 * dig - 14 * fling).rot("jaw", y=14 * fling)
    p.rot("grass", y=-10 * dig + 30 * fling).rot("tail", y=-24 * fling)
    air = float(keys(t, (0.44, 0), (0.56, 1), (0.7, 0.7), (0.8, 0), (1, 0)))
    FEET.stand(p, FL=(0.14 * dig + 0.2 * air, 0, 0.26 * air, 26 * air), FR=(-0.04 + 0.2 * air, 0, 0.3 * air, 30 * air), BL=(-0.1,), BR=(0.0,))


def death(p, t):
    """The legs fold, the hill settles, tilts and stays."""
    fold = ease(t / 0.4)
    tilt = ease((t - 0.3) / 0.35) ** 1.3
    bump = 0.03 * math.sin(math.pi * min(1, max(0, (t - 0.65) / 0.15)))
    p.move("hips", z=-0.3 * fold - 0.06 * tilt + bump, y=0.06 * tilt).rot("hips", x=-24 * tilt, y=3 * fold)
    p.rot("neck", y=14 * fold + 4 * tilt, x=-6 * tilt).rot("head", y=8 * fold + 6 * tilt, x=6 * tilt, z=-10 * tilt).rot("jaw", y=10 * tilt)
    p.move("eyes", x=-0.13 * ease((t - 0.5) / 0.15)).rot("grass", x=24 * tilt).rot("tail", y=20 * fold, z=16 * tilt)
    k = fold
    FEET.stand(p, FL=(0.16 * k, 0.16 * k - 0.1 * tilt, 0.02 * tilt), FR=(0.1 * k, -0.14 * k + 0.03 * tilt, 0.12 * tilt, 30 * tilt), BL=(-0.08 * k, 0.16 * k - 0.1 * tilt), BR=(-0.12 * k, -0.14 * k + 0.03 * tilt, 0.12 * tilt, 24 * tilt))


def rest(p, t):
    """Pulls in its legs and is a hill again."""
    b = wave(t)
    p.move("hips", z=-0.36 + 0.01 * b).rot("chest", y=0.6 * b).rot("neck", y=9 + b).rot("head", y=4 - b, z=5).move("eyes", x=-0.13)
    p.rot("grass", x=4 * wave(t, 1, 0.2), y=3 * b).rot("tail", y=16, z=30)
    FEET.stand(p, FL=(0.14, 0.12), FR=(0.1, -0.12), BL=(0.02, 0.14), BR=(0.06, -0.14))


def build():
    m = Model("mosshorn", PALETTE, texture=512)
    m.skeleton = skeleton()
    m.extent = 1.5
    m.sockets = {"muzzle": ("head", (1.25, 0, 1.0))}
    _body(m)
    _shell(m)
    _head(m)
    m.decorate = decorate
    m.clips = [
        Clip("idle", 3.2, idle, loop=True, rate=12),
        Clip("run", 0.8, run, loop=True, marks={"stride": 1.45}, rate=24),
        Clip("attack", 1.0, attack, marks={"hit": 0.45}, rate=24),
        Clip("castQ", 1.2, toss, marks={"hit": 0.64}, rate=24),
        Clip("death", 1.2, death, rate=20),
        Clip("rest", 4.0, rest, loop=True, rate=10),
    ]
    return enlarge(m, 1.32)
