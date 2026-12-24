"""Oona Candlewick, the Lamplighter: tiny, bent, and brighter than anybody. Signature shape: a rack of burning candles and a pole twice her size."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person, face, paint_face, sleeve
from forge.shapes import Model, both, facing, turn

from .oona_moves import clips

PALETTE = {
    "shawl": ("#8f3a66", 0.0),
    "shawl_dark": ("#5e2447", 0.0),
    "skirt": ("#4f9491", 0.0),
    "skirt_dark": ("#2f6468", 0.0),
    "fringe": ("#e3ac4a", 0.0),
    "linen": ("#efe3cb", 0.0),
    "skin": ("#d99a78", 0.0),
    "hair": ("#e8e4e2", 0.04),
    "wax": ("#fbeac6", 0.0),
    "flame": ("#ff8a1c", 1.0),
    "glass": ("#ffb648", 1.0),
    "brass": ("#dfa440", 0.6),
    "iron": ("#4b4658", 0.35),
    "wood": ("#7a4a30", 0.0),
    "boot": ("#4a3034", 0.1),
}

BODY = Person(
    hips=(-0.06, 0, 0.55), spine=(-0.05, 0, 0.64), chest=(-0.01, 0, 0.84), head=(0.1, 0, 1.06), shoulder=(0.02, 0.2, 0.98),
    elbow=(-0.02, 0.36, 0.77), wrist=(0.12, 0.46, 0.61), hip=(-0.05, 0.1, 0.52), knee=(0.0, 0.11, 0.32), ankle=(-0.03, 0.11, 0.11),
)
SKULL = np.array([0.14, 0, 1.25])
FACE = 0.98
# The pole rests beside her, lamp end forward.
POLE = np.array([0.0, -1.1, 1.2])
HOOK = np.array([1.5, 0, -0.36])
# x, y, height of the foot, length, thickness of the candles in the rack.
CANDLES = (
    (-0.42, 0.0, 0.86, 0.86, 0.082), (-0.36, 0.2, 0.86, 0.62, 0.07), (-0.36, -0.21, 0.86, 0.7, 0.066), (-0.52, 0.16, 0.86, 0.94, 0.062),
    (-0.54, -0.13, 0.86, 0.52, 0.074), (-0.4, 0.36, 0.86, 0.4, 0.058), (-0.42, -0.36, 0.86, 0.46, 0.062), (-0.58, 0.32, 0.86, 0.3, 0.055), (-0.58, -0.3, 0.86, 0.78, 0.054),
)


def skeleton():
    s = BODY.skeleton()
    s.bone("skirtF", "hips", (0.08, 0, 0.58)).bone("skirtB", "hips", (-0.18, 0, 0.58))
    s.bone("pack", "chest", (-0.2, 0, 0.86)).bone("flamesA", "pack", (-0.45, 0, 1.4)).bone("flamesB", "pack", (-0.45, 0, 1.4))
    s.bone("wick", "head", SKULL + (-0.1, 0, 0.42))
    s.bone("pole", "root", POLE).bone("lantern", "pole", POLE + HOOK)
    return s


def build():
    m = Model("oona", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.sockets = {"muzzle": ("lantern", POLE + HOOK + (0, 0, -0.24)), "chest": ("chest", (0.12, 0, 0.9)), "pack": ("pack", (-0.45, 0, 1.6))}
    _skirt(m)
    _torso(m)
    _arms(m)
    _head(m)
    _pack(m)
    _pole(m)
    m.decorate = decorate
    return m


def _skirt(m):
    boots = m.layer("boots", 260, voxel=0.0125, density=0.6)

    def one(y):
        s = "L" if y > 0 else "R"
        knee, ankle = BODY.at("knee", y), BODY.at("ankle", y)
        boots.limb(BODY.at("hip", y), knee, 0.08, 0.07, "linen", "leg" + s)
        boots.limb(knee, ankle, 0.07, 0.062, "boot", "shin" + s, k=0.02)
        boots.limb(ankle + (-0.02, 0, -0.03), ankle + (0.17, 0.01 * y, -0.04), 0.078, 0.066, "boot", "foot" + s, k=0.04)

    both(one)
    skirt = m.layer("skirt", 1150, voxel=0.0155, density=0.85)
    outer = [(0.14, 0.72), (0.18, 0.64), (0.28, 0.48), (0.35, 0.28), (0.39, 0.1)]
    inner = [(0.36, 0.1), (0.32, 0.28), (0.24, 0.48), (0.1, 0.66)]
    skirt.lathe((-0.05, 0, 0), outer + inner, "skirt", "hips", r=0.012, scale=(0.94, 1.02, 1))
    skirt.folds((-0.05, 0, 0), 0.026, 9, 0.56, 0.16, phase=0.3)
    skirt.lathe((-0.05, 0, 0), [(0, 0.05), (0.37, 0.09), (0.33, 0.28), (0.25, 0.48), (0, 0.6)], "skirt_dark", op="paint", scale=(0.94, 1.02, 1))

    def weigh(p):
        t = ramp(0.6, 0.16, p[:, 2])
        left, front = ramp(-0.08, 0.08, p[:, 1]), ramp(-0.2, 0.14, p[:, 0])
        leg = 0.4 * t
        return {"hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "skirtF": (t - leg) * front, "skirtB": (t - leg) * (1 - front)}

    skirt.weigh = weigh
    apron = m.layer("apron", 260, voxel=0.0125, density=0.8)
    apron.prism((0.215, 0, 0.42), [(-0.22, -0.17), (-0.18, -0.2), (0.22, -0.1), (0.22, 0.1), (-0.18, 0.2), (-0.22, 0.17)], 0.03, "linen", "skirtF", r=0.01, rot=facing((1, 0, 0.42)))
    apron.box((0.262, 0.0, 0.41), (0.03, 0.17, 0.12), "fringe", "skirtF", r=0.012, rot=turn(y=-23))


def _torso(m):
    torso = m.layer("torso", 360, voxel=0.0145)
    torso.limb((-0.05, 0, 0.62), (0.0, 0, 0.86), 0.165, 0.175, "linen", "spine", bend=("chest", 0.05, 0.2))
    torso.ball((-0.03, 0, 0.93), (0.165, 0.2, 0.13), "linen", "chest", k=0.08)
    torso.ring((-0.05, 0, 0.665), 0.172, 0.03, "boot", "hips", tall=1.3)
    shawl = m.layer("shawl", 1100, voxel=0.0135, density=0.9)
    outer = [(0.09, 1.08), (0.15, 1.05), (0.235, 0.96), (0.3, 0.84), (0.325, 0.76)]
    inner = [(0.295, 0.76), (0.26, 0.84), (0.2, 0.95), (0.08, 1.02)]
    shawl.lathe((-0.02, 0, 0), outer + inner, "shawl", "chest", r=0.012, scale=(0.86, 1.04, 1))
    shawl.folds((-0.02, 0, 0), 0.016, 11, 0.94, 0.78, phase=1.1)
    # Crossed in front and tied, with two loose ends.
    both(lambda y: shawl.limb((0.13, 0.15 * y, 0.98), (0.235, -0.02 * y, 0.8), 0.05, 0.042, "shawl", "chest", k=0.03))
    shawl.ball((0.255, 0, 0.8), (0.045, 0.06, 0.05), "shawl_dark", "chest", k=0.015)
    both(lambda y: shawl.limb((0.26, 0.02 * y, 0.785), (0.275, 0.085 * y, 0.66), 0.03, 0.044, "shawl", "chest", k=0.01, flat=1.0))
    # Wool fringe all around.
    fringe = m.layer("fringe", 620, voxel=0.0125, density=0.7)
    for i in range(20):
        a = math.tau * (i + 0.5) / 20
        if abs(math.cos(a)) > 0.93 and math.cos(a) > 0:
            continue
        x, y = math.cos(a) * 0.312 * 0.86 - 0.02, math.sin(a) * 0.312 * 1.04
        fringe.limb((x, y, 0.775), (x * 1.06, y * 1.06, 0.695), 0.024, 0.015, "fringe", "chest")
    neck = m.layer("neck", 120, voxel=0.012)
    neck.limb((0.02, 0, 0.98), (0.1, 0, 1.14), 0.072, 0.066, "skin", "chest", bend=("head", 0.05, 0.13))

    def follow(p):
        """The shawl lies over the shoulders and goes a little way with the arms."""
        side = np.abs(p[:, 1])
        arm = ramp(0.16, 0.3, side) * 0.55
        left = p[:, 1] > 0
        return {"chest": 1 - arm, "armL": arm * left, "armR": arm * (1 - left)}

    shawl.weigh = follow
    fringe.weigh = follow


def _arms(m):
    sleeves = m.layer("sleeves", 460, voxel=0.0125)
    hands = m.layer("hands", 560, voxel=0.0088, density=0.9)

    def one(y):
        s = "L" if y > 0 else "R"
        elbow, axis, length, frame = sleeve(sleeves, BODY, y, "linen", (0.078, 0.07, 0.062), (0.17, 0.25))
        sleeves.cone(elbow + axis * length * 0.78, 0.07, 0.068, 0.076, "shawl_dark", "fore" + s, r=0.014, rot=frame)
        BODY.fist(hands, y, "skin", 0.84)

    both(one)


def _head(m):
    head = m.layer("face", 820, voxel=0.0092, density=2.6)
    face(head, SKULL, "skin", size=FACE, jaw=1.06, nose=2.0, cheeks=1.12)
    both(lambda y: head.ball(SKULL + (-0.01, 0.165 * y, -0.03), (0.034, 0.024, 0.055), "skin", "head", k=0.01))
    hair = m.layer("hair", 640, voxel=0.0115, density=1.0)
    hair.ball(SKULL + (-0.04, 0, 0.03), (0.195, 0.192, 0.2), "hair", "head")
    hair.ball(SKULL + (0.2, 0, -0.06), (0.2, 0.158, 0.215), "hair", op="cut", k=0.03)
    hair.half(SKULL + (0, 0, -0.08), (0.3, 0, 1), op="cut", k=0.02)
    # A bun on top, and in the bun a candle, held by its own wax.
    top = SKULL + (-0.1, 0, 0.225)
    hair.ball(top, (0.115, 0.12, 0.095), "hair", "head", k=0.02)
    hair.ring(top + (0, 0, -0.065), 0.09, 0.026, "shawl", "head")
    both(lambda y: hair.tube([SKULL + (0.13, 0.12 * y, 0.08), SKULL + (0.1, 0.175 * y, -0.02), SKULL + (0.09, 0.17 * y, -0.11)], [0.028, 0.026, 0.01], "hair", "head", k=0.012))
    glasses = m.layer("glasses", 260, voxel=0.0072, density=0.8)
    both(lambda y: glasses.ring(SKULL + np.array([0.205, 0.068 * y, -0.028]) * FACE, 0.047, 0.0085, "brass", "head", rot=facing((1, 0.24 * y, 0))))
    glasses.tube([SKULL + np.array([0.214, -0.022, -0.02]) * FACE, SKULL + np.array([0.224, 0, -0.012]) * FACE, SKULL + np.array([0.214, 0.022, -0.02]) * FACE], 0.0075, "brass", "head")
    crown = m.layer("crown", 220, voxel=0.0105, density=0.7)
    foot = top + (0, 0, 0.07)
    crown.cone(foot + (0, 0, 0.055), 0.13, 0.044, 0.038, "wax", "head", r=0.012)
    crown.cone(foot + (0, 0, 0.0), 0.04, 0.09, 0.05, "wax", "head", r=0.014)
    crown.limb(foot + (0.036, 0.015, 0.09), foot + (0.05, 0.02, 0.02), 0.014, 0.018, "wax", "head", k=0.012)
    light = m.layer("light", 90, voxel=0.0095, density=0.6)
    _flame(light, foot + (0, 0, 0.13), 0.034, 0.13, "wick")


def _flame(layer, foot, thick, long, bone):
    foot = np.asarray(foot, float)
    layer.ball(foot + (0, 0, long * 0.3), (thick, thick, long * 0.34), "flame", bone)
    layer.limb(foot + (0, 0, long * 0.35), foot + (-0.008, 0, long), thick * 0.8, 0.005, "flame", bone, k=0.015)


def _pack(m):
    frame = m.layer("frame", 640, voxel=0.0125, density=0.7)
    both(lambda y: frame.limb((-0.27, 0.2 * y, 0.6), (-0.31, 0.24 * y, 1.3), 0.03, 0.026, "wood", "pack"))
    for z, wide in ((0.7, 0.24), (1.02, 0.27), (1.26, 0.28)):
        frame.limb((-0.29 - (z - 0.7) * 0.04, -wide, z), (-0.29 - (z - 0.7) * 0.04, wide, z), 0.024, 0.024, "wood", "pack")
    # A shelf for the candles, and a bundle of new ones below it.
    frame.box((-0.47, 0, 0.84), (0.42, 0.94, 0.045), "wood", "pack", r=0.015)
    both(lambda y: frame.limb((-0.3, 0.3 * y, 0.62), (-0.62, 0.36 * y, 0.82), 0.022, 0.022, "wood", "pack"))
    both(lambda y: frame.tube([(-0.29, 0.13 * y, 1.02), (-0.12, 0.15 * y, 1.13), (0.1, 0.15 * y, 1.05), (0.13, 0.17 * y, 0.9)], 0.026, "boot", "chest", k=0.01))
    for y, z in ((-0.09, 0.73), (0.09, 0.73), (0.0, 0.67)):
        frame.limb((-0.42, y - 0.3, z), (-0.42, y + 0.3, z + 0.02), 0.046, 0.046, "wax", "pack")
    both(lambda y: frame.ring((-0.42, 0.13 * y, 0.71), 0.115, 0.014, "shawl_dark", "pack", rot=turn(x=90)))
    wax = m.layer("candles", 1500, voxel=0.0125, density=0.8)
    fire = m.layer("flames", 560, voxel=0.0115, density=0.55)
    rng = np.random.default_rng(7)
    for i, (x, y, z, long, thick) in enumerate(CANDLES):
        foot = np.array([x, y, z])
        lean = np.array([rng.uniform(-0.03, 0.03), rng.uniform(-0.04, 0.04), 1.0])
        top = foot + lean * long
        wax.limb(foot, top - (0, 0, thick * 0.6), thick * 1.08, thick, "wax", "pack")
        wax.cone(foot + (0, 0, 0.015), 0.05, thick * 1.75, thick * 1.2, "wax", "pack", r=0.015, k=0.02)
        # Wax runs down the side and stops where it got cold.
        for k in range(3):
            a = rng.uniform(0, math.tau)
            out = np.array([math.cos(a), math.sin(a), 0]) * thick
            start = rng.uniform(0.0, 0.05)
            end = start + rng.uniform(0.25, 0.65) * long
            wax.limb(top - (0, 0, thick * 0.6 + start) + out * 0.9, top - (0, 0, end) + out, thick * 0.26, thick * 0.38, "wax", "pack", k=0.015)
        _flame(fire, top + (0, 0, thick * 0.25), thick * 0.72, 0.15 + thick * 0.9, "flamesA" if i % 2 else "flamesB")


def _pole(m):
    along = turn(y=90)
    pole = m.layer("pole", 620, voxel=0.0115, density=0.75)
    pole.at(POLE)
    pole.tube([(-1.12, 0, 0), (-0.3, 0, 0.018), (0.5, 0, -0.012), (1.2, 0, 0)], [0.036, 0.034, 0.032, 0.028], "wood", "pole", k=0.01)
    pole.cone((-1.13, 0, 0), 0.12, 0.045, 0.04, "iron", "pole", r=0.012, rot=along)
    pole.cone((1.17, 0, 0), 0.14, 0.042, 0.036, "brass", "pole", r=0.012, rot=along)
    pole.tube([(1.2, 0, 0), (1.48, 0, 0.04), (1.68, 0, -0.03), (1.74, 0, -0.18), (1.66, 0, -0.31), (1.52, 0, -0.33)], [0.026, 0.026, 0.025, 0.024, 0.022, 0.018], "iron", "pole", k=0.01)
    pole.tube([(1.3, 0, 0.015), (1.42, 0, -0.1), (1.56, 0, -0.1), (1.6, 0, -0.02)], 0.014, "iron", "pole", k=0.008)
    for x in (0.02, 0.1, 0.18):
        pole.ring((x, 0, 0), 0.036, 0.013, "shawl", "pole", rot=along)
    pole.at()
    top = POLE + HOOK
    lamp = m.layer("lamp", 760, voxel=0.0112, density=0.8)
    lamp.ring(top + (0, 0, -0.01), 0.034, 0.011, "brass", "lantern", rot=turn(x=90))
    lamp.cone(top + (0, 0, -0.095), 0.1, 0.165, 0.045, "brass", "lantern", r=0.014)
    lamp.disc(top + (0, 0, -0.15), 0.172, 0.03, "brass", "lantern", r=0.012)
    lamp.cone(top + (0, 0, -0.45), 0.075, 0.09, 0.145, "brass", "lantern", r=0.014)
    lamp.ball(top + (0, 0, -0.51), 0.034, "brass", "lantern")
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        out = np.array([math.cos(a), math.sin(a), 0])
        lamp.limb(top + out * 0.146 + (0, 0, -0.16), top + out * 0.13 + (0, 0, -0.42), 0.0135, 0.0135, "brass", "lantern")
    glass = m.layer("glass", 200, voxel=0.0125, density=0.6)
    glass.cone(top + (0, 0, -0.29), 0.28, 0.112, 0.128, "glass", "lantern", r=0.03)


def decorate(c):
    front, ay, y, z = paint_face(c, "face", SKULL, iris="#5b7f3a", brow="#d8d2cf", lips="#a5563f", blush="#d8604a", size=FACE, anger=-0.18, brow_wide=0.013, squint=0.86, lash="#5a3a34")
    # A long life of squinting into the light.
    for off, slope in ((0.0, 0.5), (0.011, 0.1), (-0.011, 0.9)):
        c.brush(front * ramp(0.0036, 0.0014, np.abs(z - 1.932 + off - (ay - 0.11) * slope)) * ramp(0.1, 0.108, ay) * ramp(0.142, 0.128, ay), "#9c5c48", 0.75)
    c.brush(front * ramp(0.0045, 0.0016, np.abs(ay - 0.062 - (1.865 - z) * 0.35)) * (z < 1.872) * (z > 1.818), "#a4604a", 0.7)
    for line in (2.012, 2.032):
        c.brush(front * ramp(0.0036, 0.0014, np.abs(z - line + 0.35 * y * y)) * (ay < 0.07), "#a9654f", 0.6)
    shawl = c.on("shawl", "shawl")
    knit = np.abs(((c.p[:, 2] + 0.35 * np.abs(((np.arctan2(c.p[:, 1], c.p[:, 0] + 0.02) / math.tau * 34) % 1) - 0.5) * 0.06) / 0.034) % 1 - 0.5)
    c.brush(shawl * ramp(0.14, 0.05, knit), "#5e2447", 0.55)
    c.brush(shawl * ramp(0.012, 0.007, np.abs(c.p[:, 2] - 0.815)), "#e3ac4a", 0.9)
    skirt = c.on("skirt", "skirt")
    c.brush(skirt * ramp(0.55, 0.12, c.p[:, 2]), "#3a7476", 0.5)
    c.brush(skirt * ramp(0.016, 0.01, np.abs(c.p[:, 2] - 0.185)), "#efe3cb", 0.85)
    c.brush(skirt * ramp(0.008, 0.004, np.abs(c.p[:, 2] - 0.235)), "#e3ac4a", 0.85)
    # Patches, sewn on over the years.
    a = np.arctan2(c.p[:, 1], c.p[:, 0] + 0.05)
    for at, h, color in ((1.35, 0.36, "#c76a4a"), (-1.7, 0.4, "#8f3a66"), (2.6, 0.33, "#e3ac4a")):
        inside = (np.abs(a - at) < 0.26) & (np.abs(c.p[:, 2] - h) < 0.075)
        edge = (np.abs(a - at) < 0.3) & (np.abs(c.p[:, 2] - h) < 0.088) & ~inside
        c.brush(skirt & inside, color, 0.85)
        c.brush(skirt & edge, "#efe3cb", 0.8)
    # Wax glows where the flame shines through it.
    tops = np.full(len(c.p), 1e9)
    for x, yy, zz, long, thick in CANDLES:
        near = np.hypot(c.p[:, 0] - x, c.p[:, 1] - yy) < thick * 1.9
        tops = np.where(near, np.minimum(tops, zz + long - c.p[:, 2]), tops)
    wax = c.on("candles")
    c.brush(wax * ramp(0.3, 0.02, tops), "#ffc65e", 0.75)
    c.brush(wax * ramp(0.09, 0.0, tops), "#fff0b0", 0.6)
    c.brush(wax * ramp(0.5, 0.7, noise(c.p, 9, 9, 6, 3.0)) * ramp(0.1, 0.4, tops), "#dcc08e", 0.4)
    c.brush(c.on("crown") * ramp(SKULL[2] + 0.3, SKULL[2] + 0.42, c.p[:, 2]), "#ffd98a", 0.8)
    for name in ("flames", "light"):
        c.brush(c.on(name) * ramp(0.2, 0.75, c.n[:, 2]), "#ff5a14", 0.35)
    wood = c.on("frame", "wood") | c.on("pole", "wood")
    c.brush(wood * ramp(0.5, 0.7, noise(c.p, 7, 40, 40, 5.0)), "#57321f", 0.6)
