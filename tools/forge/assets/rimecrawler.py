"""Rimecrawler: winter that learned to creep. Signature shape: overlapping sails of ice on a low, six-legged body."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, ease, keys
from forge.shapes import Model, both, turn

from .beasts import Feet, enlarge, plate, step

PALETTE = {
    "body": ("#5a6fa8", 0.05),
    "body_dark": ("#3a4880", 0.05),
    "ice": ("#9fcbe4", 0.3),
    "ice_deep": ("#74b2d8", 0.3),
    "glow": ("#1d7ea6", 1.0),
    "eye": ("#4fb4d0", 1.0),
    "tooth": ("#cfe6ee", 0.2),
}
# Hip, ankle and the turn of each pair of legs. Short and stout, the knees stay low.
PAIRS = {"F": (0.4, 0.62, 0.78), "M": (0.0, 0.0, 0.9), "B": (-0.4, -0.6, 0.8)}
KNEE = (0.62, 0.52)
SPOTS = {f"{name}{s}": (ankle, wide * y, (0.0, 0.8 * y, 0.8)) for name, (_, ankle, wide) in PAIRS.items() for s, y in (("L", 1), ("R", -1))}
FEET = Feet(0.1, **SPOTS)
TRIPOD = {"FL": 0.0, "MR": 0.02, "BL": 0.04, "FR": 0.5, "ML": 0.52, "BR": 0.54}
# base, up, outline (along up, sideways), thickness, bone
PLATES = [
    ((0.42, 0, 0.55), (-0.5, 0, 1), [(0, -0.3), (0.26, -0.36), (0.5, -0.17), (0.6, 0.02), (0.46, 0.2), (0.24, 0.35), (0, 0.3)], 0.15, "chest"),
    ((0.08, 0, 0.6), (-0.56, 0, 1), [(0, -0.36), (0.3, -0.44), (0.66, -0.24), (0.86, 0.03), (0.68, 0.2), (0.34, 0.43), (0, 0.36)], 0.17, "chest"),
    ((-0.3, 0, 0.6), (-0.8, 0, 1), [(0, -0.36), (0.28, -0.42), (0.62, -0.22), (0.8, -0.03), (0.6, 0.22), (0.3, 0.42), (0, 0.36)], 0.17, "hips"),
    ((-0.62, 0, 0.5), (-1.25, 0, 0.8), [(0, -0.28), (0.24, -0.32), (0.5, -0.16), (0.62, 0.02), (0.48, 0.16), (0.24, 0.32), (0, 0.28)], 0.15, "tail"),
]


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.2, 0, 0.5)).bone("chest", "hips", (0.1, 0, 0.52))
    s.bone("head", "chest", (0.58, 0, 0.45)).bone("jawL", "head", (0.86, 0.12, 0.38)).bone("jawR", "head", (0.86, -0.12, 0.38)).bone("eyes", "head", (0.86, 0, 0.52))
    s.bone("tail", "hips", (-0.6, 0, 0.5))
    for i, (base, _, _, _, bone) in enumerate(PLATES):
        s.bone(f"plate{i}", bone, base)
    for name, (hip, ankle, wide) in PAIRS.items():
        for side, y in (("L", 1), ("R", -1)):
            n = name + side
            s.bone("leg" + n, "chest" if name != "B" else "hips", (hip, 0.3 * y, 0.44)).bone("shin" + n, "leg" + n, ((hip + ankle) / 2, KNEE[0] * y, KNEE[1])).bone("foot" + n, "shin" + n, (ankle, wide * y, 0.1))
    return s


def _body(m):
    body = m.layer("body", 900, voxel=0.0155, density=0.9)
    body.ball((0.32, 0, 0.44), (0.4, 0.42, 0.24), "body", "chest")
    body.ball((-0.02, 0, 0.46), (0.36, 0.48, 0.27), "body", "chest", k=0.03)
    body.ball((-0.38, 0, 0.44), (0.36, 0.44, 0.26), "body", "hips", k=0.03)
    body.limb((-0.6, 0, 0.42), (-0.98, 0, 0.28), 0.27, 0.1, "body", "tail", k=0.04)
    for name, (hip, ankle, wide) in PAIRS.items():

        def leg(y, name=name, hip=hip, ankle=ankle, wide=wide):
            n = name + ("L" if y > 0 else "R")
            knee = ((hip + ankle) / 2, KNEE[0] * y, KNEE[1])
            body.limb((hip, 0.28 * y, 0.42), knee, 0.19, 0.165, "body", "leg" + n, k=0.06)
            body.limb(knee, (ankle, wide * y, 0.14), 0.165, 0.12, "body_dark", "shin" + n, k=0.02)

        both(leg)
    body.rough(0.01, 9)

    claws = m.layer("claws", 460, voxel=0.0145, density=0.6)
    for name, (hip, ankle, wide) in PAIRS.items():

        def claw(y, name=name, hip=hip, ankle=ankle, wide=wide):
            n = name + ("L" if y > 0 else "R")
            # Every foot is a block of ice with two picks.
            claws.ball((ankle, wide * y, 0.13), (0.15, 0.15, 0.12), "ice", "foot" + n)
            for q in (-0.075, 0.075):
                claws.limb((ankle + q, wide * y, 0.12), (ankle + q * 1.7, (wide + 0.17) * y, 0.03), 0.075, 0.022, "ice", "foot" + n, k=0.02)

        both(claw)

    glow = m.layer("glow", 200, voxel=0.0165, density=0.5)
    # Cold light shines through the gaps below the plates.
    for x, z, r, bone in ((0.36, 0.64, 0.27, "chest"), (0.02, 0.69, 0.32, "chest"), (-0.34, 0.67, 0.31, "hips"), (-0.62, 0.57, 0.22, "tail")):
        glow.ball((x, 0, z), (0.12, r, 0.09), "glow", bone)


def _head(m):
    head = m.layer("head", 420, voxel=0.0125, density=1.6)
    head.ball((0.72, 0, 0.47), (0.24, 0.27, 0.17), "body", "head")
    head.limb((0.8, 0, 0.44), (0.98, 0, 0.38), 0.17, 0.12, "body", "head", k=0.05, flat=0.8)
    both(lambda y: head.ball((0.93, 0.125 * y, 0.5), 0.07, "body_dark", op="cut", k=0.02))
    # A brow of ice.
    brow = m.layer("brow", 190, voxel=0.018, density=1.2)
    brow.at((0.76, 0, 0.6), turn(y=20))
    brow.prism((0, 0, 0), [(0.3, -0.09), (0.36, 0.0), (0.3, 0.09), (0.14, 0.3), (-0.1, 0.46), (-0.24, 0.4), (-0.2, 0.16), (-0.44, 0.0), (-0.2, -0.16), (-0.24, -0.4), (-0.1, -0.46), (0.14, -0.3)], 0.1, "ice", "head", r=0.03)
    # A ridge along the middle breaks the light.
    brow.limb((0.26, 0, 0.02), (-0.38, 0, 0.08), 0.05, 0.06, "ice", "head", k=0.06)
    brow.at()
    jaws = m.layer("jaws", 200, voxel=0.0125, density=0.7)
    both(lambda y: jaws.tube([(0.86, 0.14 * y, 0.36), (1.06, 0.2 * y, 0.32), (1.2, 0.09 * y, 0.31)], [0.075, 0.068, 0.02], "tooth", "jawL" if y > 0 else "jawR", k=0.03))
    eyes = m.layer("eyes", 120, voxel=0.01, density=1.0)
    both(lambda y: eyes.ball((0.915, 0.12 * y, 0.5), (0.05, 0.052, 0.045), "eye", "eyes"))
    both(lambda y: eyes.ball((0.855, 0.2 * y, 0.475), 0.032, "eye", "eyes"))


def _plates(m):
    for i, (base, up, outline, thick, _) in enumerate(PLATES):
        layer = m.layer(f"plate{i}", 100, voxel=0.028, density=1.1, hidden=False)
        up = np.array(up, float) / np.linalg.norm(up)
        plate(layer, base, up, np.array([up[2], 0, -up[0]]), outline, thick, "ice", f"plate{i}", edge=0.05)
    sides = m.layer("sides", 330, voxel=0.0145, density=0.7)
    for x, long, bone in ((0.36, 0.34, "chest"), (0.12, 0.4, "chest"), (-0.14, 0.42, "chest"), (-0.4, 0.38, "hips"), (-0.62, 0.3, "hips")):
        # Shingles reach over the hips.
        both(lambda y: sides.limb((x, 0.3 * y, 0.56), (x - long * 0.45, (0.36 + long * 0.85) * y, 0.6 + long * 0.42), 0.15, 0.028, "ice_deep", bone, flat=1.5, up=(1, 0, 0)))


def decorate(c):
    x, y, z = c.p.T
    frost = noise(c.p, 7, 7, 7, 3.0)
    fine = noise(c.p, 22, 22, 22, 8.0)
    for i, (base, up, outline, _, _) in enumerate(PLATES):
        on = c.on(f"plate{i}")
        up = np.array(up, float) / np.linalg.norm(up)
        k = ((c.p - np.array(base)) @ up) / max(u for u, _ in outline)
        # Deep blue at the root, white and rough toward the rim, a few cracks.
        c.brush(on * ramp(0.75, 0.05, k), "#3f93c4", 0.8)
        c.brush(on * ramp(0.62, 0.98, k + 0.25 * (frost - 0.5)), "#eef9fc", 0.8)
        cracks = np.abs(noise(c.p, 4.5, 4.5, 4.5, 11.0 + i) - 0.5)
        c.brush(on * ramp(0.014, 0.005, cracks), "#e8fbff", 0.8)
    for name in ("claws", "sides", "brow"):
        on = c.on(name)
        c.brush(on * ramp(0.5, 0.7, fine), "#e2f4fa", 0.6)
        c.brush(on * ramp(0.45, 0.3, frost), "#5aa3cf", 0.5)
    skin = c.on(color="body")
    c.brush(skin * ramp(0.52, 0.66, frost) * ramp(-0.1, 0.6, c.n[:, 2]), "#a9cbe6", 0.65)
    c.brush(skin * ramp(0.48, 0.34, fine), "#36467a", 0.5)
    c.brush(c.on(color="body_dark") * ramp(0.4, 0.12, z), "#9fc6e2", 0.6)


# Movement

def _bristle(p, amount, t=0.0, shake=0.0):
    """Raises the plates one after the other."""
    for i in range(4):
        p.rot(f"plate{i}", y=(9 + 3 * i) * amount + shake * wave(t, 1, i * 0.15))


def _bite(p, open_):
    p.rot("jawL", z=26 * open_).rot("jawR", z=-26 * open_)


def idle(p, t):
    b = wave(t)
    p.move("hips", z=0.012 * b).rot("chest", y=1.5 * b).rot("head", z=12 * wave(t, 1, 0.2), y=2 * wave(t, 2))
    p.rot("tail", z=10 * wave(t, 1, 0.45), y=3 * b)
    _bristle(p, 0, t, 3)
    _bite(p, 0.35 + 0.35 * max(0, wave(t, 3)))
    FEET.stand(p, ML=(0, 0, 0.12 * max(0, wave(t, 1, 0.62)) ** 4), FR=(0, 0, 0.12 * max(0, wave(t, 1, 0.1)) ** 4))


def run(p, t):
    p.move("hips", z=-0.02 + 0.03 * wave(t, 2, 0.1)).rot("hips", z=6 * wave(t), x=3 * wave(t, 1, 0.25)).rot("chest", z=-9 * wave(t)).rot("head", z=9 * wave(t, 1, 0.06), y=4)
    p.rot("tail", z=16 * wave(t, 1, 0.2))
    _bristle(p, -0.4, t, 4)
    _bite(p, 0.5)
    for name, phase in TRIPOD.items():
        x, z, _ = step(t + phase, 1.0, 0.5, 0.17)
        FEET.put(p, name, x, 0, z)


def attack(p, t):
    """Rises on four legs and drives both front picks and the jaws down."""
    up = float(keys(t, (0, 0), (0.32, 1), (0.44, 0), (1, 0)))
    down = float(keys(t, (0.34, 0), (0.45, 1), (0.62, 0.7), (1, 0)))
    p.move("hips", x=-0.12 * up + 0.24 * down, z=0.1 * up - 0.08 * down).rot("hips", y=-16 * up + 7 * down)
    p.rot("chest", y=-12 * up + 8 * down).rot("head", y=-8 * up + 10 * down).rot("tail", y=14 * up)
    _bristle(p, 1.1 * up - 0.4 * down)
    _bite(p, 1.2 * up + 0.2)
    reach = keys(t, (0, (0, 0, 0)), (0.3, (0.12, -0.02, 0.6)), (0.38, (0.34, -0.1, 0.56)), (0.45, (0.4, -0.2, 0.0)), (0.64, (0.38, -0.18, 0.0)), (1, (0, 0, 0)))
    FEET.stand(p, FL=tuple(reach), FR=(reach[0] - 0.05, -reach[1], reach[2]), ML=(0.1 * up,), MR=(0.1 * up,))


def death(p, t):
    """Tips onto its back, the legs curl in, the plates fall open."""
    over = ease((t - 0.08) / 0.42) ** 1.2
    curl = ease((t - 0.35) / 0.4)
    hop = 0.3 * math.sin(math.pi * min(1, t / 0.5))
    p.move("hips", z=hop + 0.08 * over, y=-0.1 * over).rot("hips", x=158 * over).rot("chest", y=-4 * over).rot("head", y=-14 * curl, z=12 * curl).rot("tail", y=-20 * curl)
    _bristle(p, -1.5 * over)
    _bite(p, 0.6 * curl)
    p.move("eyes", x=-0.12 * ease((t - 0.6) / 0.15))
    kick = wave(t, 5) * 14 * over * (1 - curl)
    for i, name in enumerate(SPOTS):
        y = 1 if name[1] == "L" else -1
        p.rot("leg" + name, x=(26 + 6 * (i % 3)) * y * curl + kick * (1 if i % 2 else -1)).rot("shin" + name, x=-(40 + 9 * (i % 2)) * y * curl)


def rest(p, t):
    """Drops flat, the plates close to one drift of ice."""
    b = wave(t)
    p.move("hips", z=-0.2 + 0.008 * b).rot("head", y=8, z=6).rot("tail", z=22).move("eyes", x=-0.12)
    _bristle(p, -2.1, t, 1.5)
    FEET.stand(p, **{name: (-0.06 * np.sign(PAIRS[name[0]][1] - 0.01), 0.14 if name[1] == "L" else -0.14) for name in SPOTS})


def build():
    m = Model("rimecrawler", PALETTE, texture=512)
    m.skeleton = skeleton()
    m.extent = 1.4
    m.ao_reach = 0.35
    m.sockets = {"muzzle": ("head", (1.1, 0, 0.4))}
    _body(m)
    _head(m)
    _plates(m)
    m.decorate = decorate
    m.clips = [
        Clip("idle", 2.4, idle, loop=True, rate=12),
        Clip("run", 0.46, run, loop=True, marks={"stride": 1.0}, rate=24),
        Clip("attack", 0.85, attack, marks={"hit": 0.38}, rate=24),
        Clip("death", 1.0, death, rate=24),
        Clip("rest", 3.6, rest, loop=True, rate=10),
    ]
    return enlarge(m, 0.95)
