"""Eclipse: the hour when night sits down in the middle of the day. Signature shape: a black moon for a face, a burning ring behind it, wings like a curtain."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.rig import Skeleton
from forge.shapes import Model, both, facing, turn

from .beasts import enlarge
from .eclipse_moves import FANS, clips

PALETTE = {
    "night": ("#262b62", 0.0),
    "plume": ("#363c80", 0.0),
    "plume_light": ("#5356a2", 0.0),
    "void": ("#10101f", 0.35),
    "horn": ("#c9a566", 0.3),
    "claw": ("#1f2146", 0.3),
    "fire": ("#e08a2c", 1.0),
    "ember": ("#b43712", 1.0),
    "cold": ("#4a86b8", 1.0),
}
MOON = np.array([0.5, 0.0, 1.4])
LOOK = np.array([0.8, 0.0, 0.6])
SPINE = [np.array(v) for v in ((-0.1, 0.32, 1.12), (-0.3, 0.72, 1.4), (0.0, 1.1, 1.52), (0.34, 1.32, 1.26))]


def _unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


class Quill:
    """One feather: where it grows, where it points, a direction inside the blade and which bone moves it."""

    def __init__(self, root, way, side, long, wide, color, bone, curl=0.06, thin=3.2):
        self.root, self.way, self.long, self.wide = np.asarray(root, float), _unit(way), long, wide
        self.side = _unit(np.asarray(side, float) - self.way * (np.asarray(side, float) @ self.way))
        self.color, self.bone, self.curl, self.thin = color, bone, curl, thin
        self.out = np.cross(self.way, self.side)

    def build(self, layer, y=1):
        q = np.array([1, y, 1])
        bone = self.bone if self.bone[-1] != "?" else self.bone[:-1] + ("L" if y > 0 else "R")
        mid = self.root + self.way * self.long * 0.52 + self.out * self.curl
        layer.limb(self.root * q, mid * q, self.wide * 0.62, self.wide, self.color, bone, flat=self.thin, up=self.side * q)
        layer.limb(mid * q, (self.root + self.way * self.long) * q, self.wide, 0.018, self.color, bone, flat=self.thin, up=self.side * q, k=0.04)


def _wing_feathers():
    """Flight feathers and two rows of covers, from the body to the wing tip."""
    blades, covers = [], []
    for i in range(FANS):
        k = i / (FANS - 1)
        along = 0.3 + 2.7 * k
        j = min(2, int(along))
        root = SPINE[j] + (SPINE[j + 1] - SPINE[j]) * (along - j)
        side = SPINE[min(3, j + 1)] - SPINE[j] + (0.1, 0.1, 0)
        way = np.array([-0.46 + 0.84 * k, 0.34 + 0.18 * math.sin(math.pi * k), -0.9])
        long = 1.0 + 0.28 * math.sin(math.pi * min(1, k * 0.86 + 0.14))
        out = _unit(np.cross(way, side))
        out = out if out[1] > 0 else -out
        # The blade direction is turned so that `out` really points away from the body.
        side = side if np.cross(_unit(way), side) @ out > 0 else -side
        blades.append(Quill(root + out * (0.012 if i % 2 else -0.022), way, side, long, 0.15, "night", f"fan{i}?"))
        covers.append(Quill(root + out * (0.066 if i % 2 else 0.044) + (0, 0, 0.02), way + out * 0.12, side, 0.62 + 0.08 * (i % 2), 0.13, "plume", f"fan{i}?", 0.05, 2.8))
        # The upper row lies across the arm like shingles.
        top = (0.17, 0.12, 0.1)[j] * (1 - 0.3 * (along - j))
        covers.append(Quill(root - out * 0.05 + (0, 0, top), way * 0.75 + out * 0.8, side, 0.4, 0.13, "plume_light", ("arm?", "fore?", "hand?")[j], 0.06, 2.2))
    return blades, covers


def _ruff_feathers():
    """Five rings of plumage around the body and a cape down the back. The lowest ring hides the legs."""
    out = []
    for x, z, half, count, long, bone in ((0.28, 1.51, 0.17, 4, 0.34, "neck"), (0.1, 1.45, 0.26, 5, 0.42, "neck"), (-0.12, 1.31, 0.32, 7, 0.46, "chest"), (-0.32, 1.12, 0.32, 7, 0.44, "chest")):
        for i in range(count):
            k = i / (count - 1) * 2 - 1
            out.append(Quill((x - 0.06 * k * k, half * k, z - half * 0.53 * k * k), (-0.85, 0.42 * k, -0.42), (0.1 * k, 1, -0.5 * k), long, 0.13, "plume_light" if bone == "neck" else "plume", bone, 0.05, 2.4))
    for row, (z, x, spread, long, wide, color, bone, count) in enumerate(((0.66, -0.12, 0.4, 0.52, 0.15, "night", "hips", 11), (0.84, -0.12, 0.4, 0.46, 0.15, "night", "hips", 11), (0.94, -0.1, 0.38, 0.46, 0.14, "plume", "chest", 11), (1.14, -0.02, 0.33, 0.4, 0.125, "plume", "chest", 11), (1.27, 0.1, 0.24, 0.32, 0.1, "plume_light", "neck", 9))):
        for i in range(count):
            a = math.tau * (i + 0.5 * (row % 2)) / count
            c, d = math.cos(a), math.sin(a)
            out.append(Quill((x + spread * c, spread * d, z), (0.42 * c - 0.12, 0.42 * d, -0.85), (-d, c, 0), long, wide, color, bone, 0.05, 2.4))
            if out[-1].out @ np.array([c, d, 0]) < 0:
                out[-1] = Quill((x + spread * c, spread * d, z), (0.42 * c - 0.12, 0.42 * d, -0.85), (d, -c, 0), long, wide, color, bone, 0.05, 2.4)
    return out


BLADES, COVERS = _wing_feathers()
RUFF = _ruff_feathers()
TAIL = [Quill((-0.5, 0.1 * y, 0.5 + 0.03 * (y == 0)), (-0.75, 0.24 * y, -0.42), (0, 1, 0), 1.0 + 0.14 * (y == 0), 0.16, "night", "tail", -0.06, 3) for y in (-1, 0, 1)]


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.14, 0, 0.5)).bone("chest", "hips", (-0.1, 0, 0.9)).bone("neck", "chest", (0.06, 0, 1.18))
    s.bone("head", "neck", (0.34, 0, 1.32)).bone("eyes", "head", MOON).bone("corona", "head", MOON - LOOK * 0.09)
    s.bone("tail", "hips", (-0.46, 0, 0.5))
    for side, y in (("L", 1), ("R", -1)):
        q = np.array([1, y, 1])
        s.bone("arm" + side, "chest", SPINE[0] * q).bone("fore" + side, "arm" + side, SPINE[1] * q).bone("hand" + side, "fore" + side, SPINE[2] * q)
        for i, quill in enumerate(BLADES):
            along = 0.3 + 2.7 * i / (FANS - 1)
            s.bone(f"fan{i}{side}", ("arm", "fore", "hand")[min(2, int(along))] + side, quill.root * q)
        s.bone("leg" + side, "hips", (0, 0.24 * y, 0.46)).bone("shin" + side, "leg" + side, (0.12, 0.27 * y, 0.31)).bone("foot" + side, "shin" + side, (0.04, 0.28 * y, 0.13))
    return s


def _wings(m):
    for y, s in ((1, "L"), (-1, "R")):
        q = np.array([1, y, 1])
        arm = m.layer("arm" + s, 230, voxel=0.0185, density=0.8)
        for a, b, r1, r2, bone in ((0, 1, 0.17, 0.12, "arm"), (1, 2, 0.12, 0.1, "fore"), (2, 3, 0.1, 0.05, "hand")):
            arm.limb(SPINE[a] * q, SPINE[b] * q, r1, r2, "plume", bone + s, k=0.03)
        # One golden thumb claw on each wing.
        w = SPINE[2]
        arm.limb((w + (0.03, 0.0, 0.05)) * q, (w + (0.13, 0.03, 0.2)) * q, 0.055, 0.04, "horn", "hand" + s, k=0.01)
        arm.limb((w + (0.13, 0.03, 0.2)) * q, (w + (0.3, 0.02, 0.18)) * q, 0.04, 0.008, "horn", "hand" + s, k=0.02)
        blades = m.layer("blades" + s, 1000, voxel=0.0195, density=0.9, spread=0.012)
        covers = m.layer("covers" + s, 800, voxel=0.0195, density=0.8, spread=0.015)
        for quill in BLADES:
            quill.build(blades, y)
        for quill in COVERS:
            quill.build(covers, y)


def _body(m):
    body = m.layer("body", 330, voxel=0.0225, density=0.6, hidden=False)
    body.ball((-0.14, 0, 0.62), (0.46, 0.43, 0.42), "night", "hips", rot=turn(y=14))
    body.ball((-0.08, 0, 0.98), (0.4, 0.42, 0.32), "plume", "chest", k=0.12)
    body.limb((0.02, 0, 1.14), (0.36, 0, 1.33), 0.27, 0.17, "plume", "neck", k=0.08)

    legs = m.layer("legs", 620, voxel=0.0155, density=0.7)

    def leg(y):
        s = "L" if y > 0 else "R"
        legs.limb((0.0, 0.25 * y, 0.44), (0.11, 0.27 * y, 0.31), 0.17, 0.12, "night", "leg" + s)
        legs.limb((0.11, 0.27 * y, 0.31), (0.04, 0.28 * y, 0.13), 0.1, 0.085, "horn", "shin" + s, k=0.02)
        for a in (-24, 6, 36):
            c, d = math.cos(math.radians(a)), math.sin(math.radians(a)) * y
            legs.limb((0.06, 0.28 * y, 0.1), (0.06 + 0.22 * c, 0.28 * y + 0.22 * d, 0.065), 0.085, 0.062, "horn", "foot" + s, k=0.02)
            legs.limb((0.06 + 0.2 * c, 0.28 * y + 0.2 * d, 0.085), (0.06 + 0.37 * c, 0.28 * y + 0.37 * d, 0.018), 0.05, 0.01, "claw", "foot" + s, k=0.01)

    both(leg)
    ruff = m.layer("ruff", 2350, voxel=0.0195, density=0.9, spread=0.02, hidden=False)
    for quill in RUFF:
        quill.build(ruff)
    tail = m.layer("tail", 380, voxel=0.0195, density=0.8)
    for quill in TAIL:
        quill.build(tail)


def _head(m):
    moon = m.layer("moon", 420, voxel=0.0145, density=1.4)
    frame = facing(LOOK)
    moon.at(MOON, frame)
    moon.ball((0, 0, 0), (0.345, 0.345, 0.115), "void", "head")
    moon.ball((0, 0, -0.08), (0.25, 0.25, 0.11), "night", "head", k=0.02)
    moon.at()
    eyes = m.layer("eyes", 130, voxel=0.0115)
    eyes.at(MOON, frame)
    # Long slits, heavy lidded.
    both(lambda y: eyes.ball((0.02, 0.135 * y, 0.1), (0.024, 0.1, 0.024), "cold", "eyes", rot=turn(x=-14 * y, z=-15 * y)))
    eyes.at()
    corona = m.layer("corona", 900, voxel=0.0125, density=0.5, hidden=False)
    corona.at(MOON - LOOK * 0.09, frame)
    corona.ring((0, 0, 0), 0.392, 0.026, "fire", "corona", tall=1.3)
    # The same tongues of fire three times, so the ring can turn for ever.
    for third in range(3):
        for at, long, lean in ((4, 0.36, 60), (27, 0.09, 60), (44, 0.17, 60), (64, 0.27, 56), (86, 0.07, 60), (100, 0.13, 60)):
            points = []
            for k in (0.0, 0.4, 0.75, 1.0):
                a = math.radians(at + 120 * third + lean * k * (0.5 + long))
                points.append(np.array([math.cos(a), math.sin(a), 0]) * (0.392 + long * (1 - (1 - k) ** 1.6)))
            corona.tube(points, [0.03 + 0.03 * long, 0.017 + 0.045 * long, 0.012 + 0.02 * long, 0.007], "ember", "corona", k=0.015)
    corona.at()


def _along(p, quills, mirrored=True):
    """For every point: how far down its feather it lies (0 to 1), how far from the quill (-1 to 1) and which feather it is."""
    p = np.stack([p[:, 0], np.abs(p[:, 1]), p[:, 2]], 1) if mirrored else p
    best, down, across, which = np.full(len(p), 1e9), np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p), int)
    for i, f in enumerate(quills):
        rel = p - f.root
        u, v = rel @ f.way / f.long, rel @ f.side / f.wide
        w = (rel @ f.out - f.curl * np.clip(1 - np.abs(u / 0.52 - 1), 0, 1)) / 0.05
        score = np.maximum(np.abs(v) - 0.5, 0) ** 2 + w * w * 0.6 + 40 * np.maximum(np.abs(u - 0.5) - 0.5, 0) ** 2
        near = score < best
        best, down, across, which = np.where(near, score, best), np.where(near, u, down), np.where(near, v, across), np.where(near, i, which)
    return np.clip(down, 0, 1), across, which


def decorate(c):
    x, y, z = c.p.T
    rng = np.random.default_rng(4)
    grain = noise(c.p, 5, 5, 5, 8.0)
    sky = c.on(color="night") | c.on(color="plume")
    c.brush(sky * ramp(0.46, 0.3, grain), "#1b1e44", 0.6)
    outside = np.stack([x + 0.1, y, 0 * x], 1)
    inner = (c.on("bladesL") | c.on("bladesR")) & ((c.n * outside).sum(1) < 0)
    for names, quills, mirrored in ((("bladesL", "bladesR"), BLADES, True), (("coversL", "coversR"), COVERS, True), (("ruff",), RUFF, False), (("tail",), TAIL, False)):
        on = np.logical_or.reduce([c.on(name) for name in names])
        down, across, which = _along(c.p, quills, mirrored)
        wide = np.abs(across)
        tint = rng.uniform(0, 1, len(quills))[which]
        c.brush(on * (tint > 0.5), "#6a63b6", 0.22)
        c.brush(on * (tint < 0.3), "#1d2150", 0.35)
        c.brush(on * ramp(0.4, 0.05, down), "#171a3c", 0.5)
        barbs = np.abs(((down * 16 - wide * 1.6) % 1) - 0.5)
        c.brush(on * ramp(0.16, 0.05, barbs) * ramp(0.15, 0.4, wide), "#161938", 0.35)
        long = names[0] in ("bladesL", "tail")
        # Feathers end in the last red of the evening.
        c.brush(on * ramp(0.5, 0.84, down), "#7a4b9c" if long else "#8a83d4", 0.8 if long else 0.5)
        if long:
            c.brush(on * ramp(0.68, 0.92, down + 0.05 * grain), "#d0647a", 0.85)
            c.brush(on * ramp(0.86, 0.99, down), "#ffb066", 0.9)
        c.brush(on * ramp(0.62, 0.85, wide) * ramp(0.12, 0.4, down), "#a8a2ea", 0.5)
        c.brush(on * ramp(0.075, 0.03, wide) * ramp(0.95, 0.85, down), "#c3b8f2", 0.55)
    # The night sky hangs inside the wings.
    c.brush(inner * ramp(1.0, 0.5, np.hypot(x, y) * 0.55), "#10133a", 0.7)
    near = np.nonzero(inner | sky & ~c.on("legs"))[0]
    if len(near):
        for i in rng.choice(near, 150):
            size = rng.choice([0.009, 0.012, 0.02], p=[0.5, 0.35, 0.15])
            c.brush(ramp(size, size * 0.5, np.linalg.norm(c.p - c.p[i], axis=1)), "#eef0ff", 1.0)
    # The ring lights the edge of everything near it.
    near = np.exp(-((np.linalg.norm(c.p - MOON, axis=1) / 0.52) ** 2))
    c.brush((c.shine < 0.9) * ~c.on("moon") * ramp(0.3, 0.8, near) * ramp(-0.3, 0.6, c.n @ LOOK), "#ee8f4c", 0.6)
    c.brush(c.on("moon", "void") * ramp(0.3, 0.35, np.linalg.norm(c.p - MOON, axis=1)), "#4c4a8c", 0.7)
    c.brush(c.on("legs", "horn") * ramp(0.35, 0.65, np.abs(((z * 26 + x * 14) % 1) - 0.5) * 2), "#e6cb92", 0.5)


def build():
    m = Model("eclipse", PALETTE, texture=1024)
    m.skeleton = skeleton()
    m.extent = 2.0
    m.ao_reach = 0.3
    m.sockets = {"muzzle": ("head", MOON + LOOK * 0.14)}
    _body(m)
    _wings(m)
    _head(m)
    m.decorate = decorate
    m.clips = clips()
    return enlarge(m, 3.15)
