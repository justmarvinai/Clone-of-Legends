"""Kessrith, the Lantern Hound: a gaunt black dog that somebody once built around a lamp. Ribs of iron, a handle on its back."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.rig import Skeleton
from forge.shapes import Model, both, facing, turn

from .kessrith_moves import clips

PALETTE = {
    "fur": ("#332e47", 0.0),
    "fur_dark": ("#1d1a2b", 0.0),
    "iron": ("#6f6a80", 0.5),
    "brass": ("#d39a3c", 0.55),
    "flame": ("#ff6a10", 1.0),
    "eye": ("#ff8a1c", 1.0),
    "tooth": ("#f2e6cc", 0.0),
    "mouth": ("#5e1e2c", 0.0),
    "inner": ("#5a3850", 0.0),
    "nose": ("#121019", 0.2),
}

LAMP = np.array([-0.02, 0, 1.16])
BAIL = np.array([-0.04, 0, 1.36])


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.6, 0, 1.34)).bone("chest", "hips", (-0.1, 0, 1.36))
    s.bone("neck", "chest", (0.56, 0, 1.42)).bone("head", "neck", (0.92, 0, 1.78)).bone("jaw", "head", (1.02, 0, 1.68))
    s.bone("earL", "head", (0.9, 0.1, 1.94)).bone("earR", "head", (0.9, -0.1, 1.94))
    s.bone("flame", "chest", LAMP - (0, 0, 0.2)).bone("tongue", "flame", LAMP + (0, 0, 0.08))
    s.bone("bail", "chest", BAIL)
    s.bone("tail1", "hips", (-0.86, 0, 1.36)).bone("tail2", "tail1", (-1.14, 0, 1.2)).bone("tail3", "tail2", (-1.42, 0, 1.16))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("legF" + side, "chest", (0.46, 0.2 * y, 1.26)).bone("shinF" + side, "legF" + side, (0.36, 0.25 * y, 0.84)).bone("footF" + side, "shinF" + side, (0.47, 0.24 * y, 0.28))
        s.bone("legB" + side, "hips", (-0.62, 0.17 * y, 1.28)).bone("shinB" + side, "legB" + side, (-0.44, 0.23 * y, 0.83)).bone("footB" + side, "shinB" + side, (-0.86, 0.21 * y, 0.45))
    return s


def _tuft(layer, foot, tip, thick, bone, k=0.05, color="fur"):
    """A lock of fur that ends like smoke."""
    layer.limb(foot, tip, thick, 0.012, color, bone, k=k)


def _body(m):
    body = m.layer("body", 2500, voxel=0.0165, density=0.85)
    # Shoulders in front, haunches behind, and between them nothing but a spine and a breastbone.
    body.ball((0.47, 0, 1.2), (0.21, 0.225, 0.33), "fur", "chest")
    body.ball((0.6, 0, 1.12), (0.12, 0.14, 0.24), "fur", "chest", k=0.08)
    body.tube([(0.5, 0, 1.5), (0.12, 0, 1.535), (-0.24, 0, 1.5), (-0.6, 0, 1.41)], [0.12, 0.066, 0.066, 0.13], "fur", ["chest", "chest", "hips"], k=0.06)
    body.tube([(0.5, 0, 0.92), (0.14, 0, 0.825), (-0.2, 0, 0.93), (-0.48, 0, 1.2)], [0.1, 0.06, 0.055, 0.1], "fur", ["chest", "chest", "hips"], k=0.06)
    body.ball((-0.42, 0, 1.3), (0.13, 0.135, 0.2), "fur", "hips", k=0.08)
    body.ball((-0.68, 0, 1.3), (0.24, 0.2, 0.2), "fur", "hips", k=0.1)
    body.limb((0.5, 0, 1.36), (0.93, 0, 1.77), 0.2, 0.118, "fur", "neck", k=0.1, bend=("chest", 0.35, 0.0))

    def front(y):
        s = "L" if y > 0 else "R"
        body.limb((0.47, 0.17 * y, 1.3), (0.36, 0.25 * y, 0.84), 0.145, 0.078, "fur", "legF" + s, k=0.09)
        body.limb((0.36, 0.25 * y, 0.84), (0.47, 0.24 * y, 0.28), 0.078, 0.05, "fur_dark", "shinF" + s, k=0.03)
        _tuft(body, (0.33, 0.25 * y, 0.86), (0.16, 0.28 * y, 0.74), 0.06, "legF" + s)
        body.limb((0.47, 0.24 * y, 0.28), (0.53, 0.24 * y, 0.1), 0.052, 0.062, "fur_dark", "footF" + s, k=0.03)
        for q in (-0.055, 0, 0.055):
            body.limb((0.52, 0.24 * y + q * 0.6, 0.085), (0.66, 0.24 * y + q * 1.45, 0.054), 0.056, 0.046, "fur_dark", "footF" + s, k=0.012)

    def back(y):
        s = "L" if y > 0 else "R"
        body.limb((-0.66, 0.15 * y, 1.28), (-0.44, 0.23 * y, 0.83), 0.195, 0.09, "fur", "legB" + s, k=0.09)
        body.limb((-0.44, 0.23 * y, 0.83), (-0.86, 0.21 * y, 0.45), 0.09, 0.045, "fur", "shinB" + s, k=0.04)
        _tuft(body, (-0.84, 0.21 * y, 0.47), (-0.98, 0.22 * y, 0.52), 0.045, "shinB" + s, color="fur_dark")
        body.limb((-0.86, 0.21 * y, 0.45), (-0.78, 0.21 * y, 0.1), 0.047, 0.055, "fur_dark", "footB" + s, k=0.03)
        for q in (-0.05, 0, 0.05):
            body.limb((-0.78, 0.21 * y + q * 0.6, 0.08), (-0.64, 0.21 * y + q * 1.45, 0.05), 0.054, 0.043, "fur_dark", "footB" + s, k=0.012)

    both(front)
    both(back)
    # Hackles along the spine and a ragged ruff: soot that has not settled.
    for x, z, long in ((0.44, 1.56, 0.26), (0.24, 1.56, 0.2), (0.04, 1.56, 0.17), (-0.18, 1.54, 0.17), (-0.4, 1.47, 0.2), (-0.62, 1.47, 0.22)):
        _tuft(body, (x, 0, z), (x - long, 0, z + long * 0.55), 0.052, "chest" if x > -0.3 else "hips")
    for a, long in ((0, 0.36), (42, 0.36), (84, 0.34), (126, 0.3)):
        for y in (1, -1) if a else (1,):
            out = np.array([-math.cos(math.radians(a)) * 0.6, y * math.sin(math.radians(a)), math.cos(math.radians(a)) * 0.75])
            foot = np.array([0.7, 0, 1.56]) + out * 0.1
            _tuft(body, foot, foot + out * long * 0.62 + np.array([-long * 0.8, 0, -0.03]), 0.09, "neck", k=0.06)
    for x, z in ((-0.78, 1.1), (-0.72, 0.98)):
        both(lambda y: _tuft(body, (x, 0.24 * y, z), (x - 0.18, 0.29 * y, z - 0.1), 0.065, "legB" + ("L" if y > 0 else "R")))
    body.rough(0.012, 9)
    tail = m.layer("tail", 520, voxel=0.0135, density=0.8)
    tail.tube([(-0.8, 0, 1.38), (-1.14, 0, 1.2), (-1.42, 0, 1.16), (-1.66, 0, 1.3), (-1.72, 0, 1.5), (-1.6, 0, 1.6)], [0.075, 0.085, 0.085, 0.06, 0.036, 0.012], "fur", ["tail1", "tail2", "tail3", "tail3", "tail3"], k=0.03)
    for foot, tip, bone in (((-1.1, 0, 1.18), (-1.3, 0, 0.99), "tail2"), ((-1.34, 0, 1.13), (-1.62, 0, 1.02), "tail3"), ((-1.55, 0, 1.22), (-1.84, 0, 1.24), "tail3"), ((-1.0, 0, 1.3), (-1.24, 0, 1.38), "tail1")):
        _tuft(tail, foot, tip, 0.06, bone, k=0.04)


def _cage(m):
    ribs = m.layer("ribs", 1500, voxel=0.0115, density=0.75)
    for i, x in enumerate((0.27, 0.13, -0.01, -0.15, -0.28)):
        wide = (0.94, 1.0, 1.0, 0.9, 0.74)[i]
        low = (0.86, 0.835, 0.86, 0.92, 1.0)[i]
        bone = "chest"
        both(lambda y: ribs.tube([(x + 0.02, 0.03 * y, 1.53), (x - 0.02, 0.2 * wide * y, 1.475), (x - 0.045, 0.3 * wide * y, 1.3), (x - 0.04, 0.29 * wide * y, 1.12), (x - 0.005, 0.18 * wide * y, low + 0.06), (x + 0.03, 0.03 * y, low)], [0.032, 0.032, 0.03, 0.03, 0.03, 0.03], "iron", bone, k=0.012))
    # Two hoops hold the cage together.
    for z, wide, y0 in ((1.3, 0.285, 1), (1.06, 0.262, 1)):
        both(lambda y: ribs.tube([(0.3, (wide - 0.04) * y, z), (0.0, (wide + 0.022) * y, z), (-0.32, (wide - 0.075) * y, z)], 0.02, "iron", "chest", k=0.008))
    lamp = m.layer("lamp", 420, voxel=0.0115, density=0.8)
    lamp.cone((-0.02, 0, 0.93), 0.09, 0.07, 0.15, "brass", "chest", r=0.015)
    lamp.disc((-0.02, 0, 0.985), 0.165, 0.035, "brass", "chest", r=0.012)
    lamp.limb((-0.02, 0, 0.85), (-0.02, 0, 0.92), 0.05, 0.05, "brass", "chest")
    fire = m.layer("flame", 560, voxel=0.012, density=0.8)
    fire.ball(LAMP + (0, 0, -0.02), (0.15, 0.135, 0.15), "flame", "flame")
    fire.limb(LAMP + (0, 0, 0.02), LAMP + (-0.03, 0, 0.27), 0.125, 0.02, "flame", "tongue", k=0.06)
    for a, long in ((40, 0.17), (150, 0.2), (265, 0.18)):
        out = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
        fire.limb(LAMP + out * 0.07 + (0, 0, 0.0), LAMP + out * 0.15 + (0, 0, long), 0.075, 0.012, "flame", "tongue", k=0.03)


def _handle(m):
    """The bail of the lantern, lying back over the spine. Whoever carried it has let go."""
    bail = m.layer("bail", 700, voxel=0.0115, density=0.75)
    lean = math.radians(38)
    up = np.array([-math.sin(lean), 0, math.cos(lean)])
    points = []
    for a in np.linspace(-90, 90, 9):
        r = math.radians(a)
        points.append(BAIL + np.array([0, 1, 0]) * math.sin(r) * 0.33 + up * math.cos(r) * 0.5)
    bail.tube(points, 0.022, "iron", "bail", k=0.008)
    top = BAIL + up * 0.5
    bail.limb(top - (0, 0.115, 0), top + (0, 0.115, 0), 0.042, 0.042, "brass", "bail")
    for q in (-0.13, 0.13):
        bail.ball(top + (0, q, 0), 0.05, "brass", "bail")
    both(lambda y: bail.disc(BAIL + (0, 0.33 * y, 0), 0.06, 0.05, "brass", "bail", rot=turn(x=90), r=0.014))
    collar = m.layer("collar", 460, voxel=0.012, density=0.75)
    axis = np.array([0.43, 0, 0.41])
    frame = facing(axis)
    middle = np.array([0.745, 0, 1.6])
    collar.ring(middle, 0.17, 0.03, "iron", "neck", rot=frame, tall=1.6)
    # Three links of a broken chain.
    link = middle + np.array([0.115, 0, -0.14])
    for i in range(3):
        collar.ring(link + (0.012 * i, 0, -0.055 * i), 0.034, 0.013, "iron", "neck", rot=turn(x=90) if i % 2 else turn(y=90))


def _head(m):
    pivot, k = np.array([0.95, 0, 1.8]), 1.22

    def at(x, y, z):
        return pivot + (np.array([x, y, z]) - pivot) * k

    head = m.layer("head", 1050, voxel=0.012, density=1.25)
    head.ball(at(0.98, 0, 1.82), (0.185, 0.155, 0.145), "fur", "head")
    head.limb(at(1.05, 0, 1.795), at(1.42, 0, 1.69), 0.118, 0.068, "fur", "head", k=0.06, flat=1.1)
    # Straight, hard brows above deep eyes, thin cheeks.
    both(lambda y: head.limb(at(1.17, 0.03 * y, 1.868), at(1.0, 0.115 * y, 1.925), 0.04, 0.024, "fur", "head", k=0.035))
    both(lambda y: head.ball(at(1.12, 0.098 * y, 1.845), 0.042, "fur_dark", op="cut", k=0.02))
    both(lambda y: _tuft(head, at(0.96, 0.11 * y, 1.74), at(0.74, 0.2 * y, 1.66), 0.075, "head", k=0.05))
    both(lambda y: _tuft(head, at(0.92, 0.11 * y, 1.82), at(0.7, 0.2 * y, 1.8), 0.07, "head", k=0.05))
    head.ball(at(1.455, 0, 1.7), (0.045, 0.05, 0.042), "nose", "head", k=0.012)
    for side, y in (("L", 1), ("R", -1)):
        ear = "ear" + side
        # Large ears like leaves, hollow in front, with a notch from some old fight.
        root, tip = at(0.94, 0.085 * y, 1.89), at(0.72, 0.21 * y, 2.2)
        frame = facing(tip - root, (0.75, 0.55 * y, 0.35))
        head.at(root, frame)
        long = float(np.linalg.norm(tip - root))
        head.lathe((0, 0, 0), [(0.0, -0.03), (0.07, 0.0), (0.098, long * 0.3), (0.084, long * 0.58), (0.045, long * 0.84), (0.0, long)], "fur", ear, r=0.006, k=0.02, scale=(0.36, 1, 1))
        head.lathe((0.036, 0, 0.02), [(0.0, 0.0), (0.05, 0.02), (0.07, long * 0.32), (0.055, long * 0.56), (0.0, long * 0.84)], "inner", ear, k=0.012, scale=(0.4, 1, 1), op="cut")
        if y > 0:
            head.ball((0, 0.09, long * 0.62), (0.09, 0.034, 0.03), "fur_dark", ear, op="cut", k=0.006)
        head.at()
    head.rough(0.006, 12)
    jaw = m.layer("jaw", 260, voxel=0.0115, density=1.1)
    jaw.limb(at(1.0, 0, 1.7), at(1.36, 0, 1.6), 0.075, 0.045, "fur_dark", "jaw", flat=0.8)
    jaw.box(at(1.2, 0, 1.68), (0.36, 0.09, 0.05), "mouth", "jaw", r=0.02, k=0.01, rot=turn(y=15))
    teeth = m.layer("teeth", 260, voxel=0.0085, density=0.6)
    for x, long in ((1.38, 0.085), (1.31, 0.045), (1.25, 0.05), (1.19, 0.04)):
        both(lambda y: teeth.limb(at(x, 0.046 * y + 0.03 * (1.38 - x) * y, 1.675 + 0.27 * (1.38 - x)), at(x + 0.005, 0.05 * y + 0.03 * (1.38 - x) * y, 1.655 + 0.27 * (1.38 - x) - long), 0.02, 0.005, "tooth", "head"))
    both(lambda y: teeth.limb(at(1.34, 0.036 * y, 1.62), at(1.35, 0.045 * y, 1.695), 0.018, 0.005, "tooth", "jaw"))
    eyes = m.layer("eyes", 110, voxel=0.0085, density=1.3)
    both(lambda y: eyes.ball(at(1.118, 0.092 * y, 1.845), (0.045, 0.028, 0.026), "eye", "head", rot=turn(z=24 * y, y=-14)))


def decorate(c):
    hair = noise(c.p, 8, 20, 22, 4.0)
    for name in ("body", "tail", "head"):
        fur = c.on(name, "fur")
        c.brush(fur * ramp(0.52, 0.68, hair), "#55507a", 0.45)
        c.brush(fur * ramp(0.46, 0.32, hair), "#1f1b30", 0.5)
    # Light from above on the back and brow, so that the black dog does not drown in the night.
    c.brush((c.on("body", "fur") | c.on("head", "fur")) * ramp(0.35, 0.95, c.n[:, 2]), "#625c8c", 0.45)
    # Whatever looks at the flame glows.
    way = LAMP + (0, 0, 0.05) - c.p
    gap = np.linalg.norm(way, axis=1)
    facing_in = np.einsum("ij,ij->i", way, c.n) / np.maximum(gap, 1e-6)
    lit = ramp(0.62, 0.24, gap) * ramp(-0.1, 0.65, facing_in)
    warm = c.on("body") | c.on("ribs") | c.on("lamp")
    c.brush(warm * lit, "#ff8a26", 0.85, shine=0.9)
    # The flame is lighter inside, where it is close to the wick.
    fire = c.on("flame")
    h = c.p[:, 2]
    c.brush(fire * ramp(1.28, 1.08, h + 0.06 * noise(c.p, 14, 14, 9, 2.0)), "#ffb03a", 0.9)
    c.brush(fire * ramp(1.3, 1.42, h), "#e8380c", 0.75)
    iron = c.on("ribs", "iron") | c.on("bail", "iron") | c.on("collar", "iron")
    c.brush(iron * ramp(0.56, 0.72, noise(c.p, 24, 24, 24, 7.0)), "#8c4a34", 0.55, shine=0.2)


def build():
    m = Model("kessrith", PALETTE)
    m.skeleton = skeleton()
    m.extent = 2.0
    m.sockets = {"lamp": ("chest", LAMP), "muzzle": ("head", (1.55, 0, 1.68)), "tip": ("bail", BAIL + (-0.3, 0, 0.4))}
    _body(m)
    _cage(m)
    _handle(m)
    _head(m)
    m.decorate = decorate
    m.clips = clips()
    return m
