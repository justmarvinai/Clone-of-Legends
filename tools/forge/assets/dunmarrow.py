"""Dunmarrow, the Buried King. Signature shape: a whole burial mound on his shoulders, grass, standing stones and a door with a light in it."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person
from forge.shapes import Model, both, facing, turn

from .dunmarrow_moves import clips

PALETTE = {
    "bone": ("#eadcb8", 0.05),
    "bone_dark": ("#a98d63", 0.0),
    "tooth": ("#f7f0da", 0.1),
    "earth": ("#74503a", 0.0),
    "earth_dark": ("#3c2a28", 0.0),
    "grass": ("#86a845", 0.0),
    "stone": ("#a29eab", 0.05),
    "stone_dark": ("#6b6878", 0.0),
    "root": ("#5d4433", 0.0),
    "rust": ("#b4552c", 0.35),
    "bronze": ("#c48a38", 0.5),
    "gold": ("#e4b34a", 0.62),
    "cloth": ("#7c2f4e", 0.0),
    "cloth_dark": ("#451d36", 0.0),
    "glow": ("#4dffb4", 1.0),
    "petal": ("#fbf4e6", 0.0),
}

BODY = Person(
    hips=(0, 0, 1.12), spine=(0.02, 0, 1.28), chest=(0.1, 0, 1.62), head=(0.46, 0, 1.92), shoulder=(0.1, 0.56, 1.92),
    elbow=(0.0, 0.92, 1.42), wrist=(0.12, 1.02, 0.88), hip=(0, 0.21, 1.08), knee=(0.05, 0.25, 0.6), ankle=(-0.02, 0.25, 0.14),
)
SKULL = np.array([0.66, 0, 2.08])
MOUND = np.array([-0.24, 0, 2.08])
CROWN = SKULL + (-0.06, 0, 0.2)


def skeleton():
    s = BODY.skeleton()
    s.bone("jaw", "head", SKULL + (-0.02, 0, -0.09)).bone("crown", "head", CROWN)
    s.bone("mound", "chest", (-0.1, 0, 1.8)).bone("stones", "mound", MOUND + (-0.05, 0, 0.45)).bone("light", "mound", MOUND + (-0.56, 0, 0.0))
    s.bone("skirtF", "hips", (0.2, 0, 1.1)).bone("skirtF2", "skirtF", (0.26, 0, 0.75))
    s.bone("skirtB", "hips", (-0.22, 0, 1.1)).bone("skirtB2", "skirtB", (-0.3, 0, 0.7))
    s.bone("heart", "chest", (0.14, 0, 1.62))
    for side, y in (("L", 1), ("R", -1)):
        wrist = BODY.at("wrist", y)
        s.bone("claw" + side, "hand" + side, wrist + (0.03, 0, -0.19)).bone("tip" + side, "claw" + side, wrist + (0.05, 0, -0.42))
        s.bone("thumb" + side, "hand" + side, wrist + (0.12, -0.03 * y, -0.08))
    return s


def build():
    m = Model("dunmarrow", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.extent = 2.4
    m.sockets = {"muzzle": ("tipR", BODY.at("wrist", -1) + (0.05, 0, -0.55)), "chest": ("chest", (0.4, 0, 1.6)), "door": ("light", MOUND + (-0.62, 0, 0.0)), "mound": ("mound", MOUND + (0, 0, 0.4))}
    _legs(m)
    _skirt(m)
    _ribs(m)
    _arms(m)
    _hands(m)
    _head(m)
    _mound(m)
    _stones(m)
    m.decorate = decorate
    return m


def _bone(layer, a, b, thick, name, k=0.03, knob=1.55, color="bone"):
    """A long bone: thin in the middle, knobs at both ends."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    layer.limb(a, b, thick, thick * 0.92, color, name, k=k)
    side = np.cross(b - a, [1.0, 0.2, 0])
    side = side / max(np.linalg.norm(side), 1e-6) * thick * 0.7
    for end in (a, b):
        for q in (1, -1):
            layer.ball(end + side * q, thick * knob * 0.82, color, name, k=thick * 0.8)


def _legs(m):
    legs = m.layer("legs", 900, voxel=0.0165, density=0.75)

    def one(y):
        s = "L" if y > 0 else "R"
        hip, knee, ankle = (BODY.at(j, y) for j in ("hip", "knee", "ankle"))
        _bone(legs, hip + (0, 0, 0.0), knee + (0, 0, 0.05), 0.105, "leg" + s)
        _bone(legs, knee + (0.0, 0, -0.03), ankle + (0, 0, 0.04), 0.088, "shin" + s)
        legs.ball(knee + (0.07, 0, 0.01), (0.075, 0.09, 0.1), "bone", "shin" + s, k=0.03)
        # Wound in roots up to the knees: the ground did not want to let go.
        for i in range(3):
            a0 = i * 2.1 + (0.6 if y > 0 else 0)
            pts = [ankle + np.array([math.cos(a0 + t * 3.4) * (0.13 + 0.015 * i), math.sin(a0 + t * 3.4) * 0.13, 0.02 + t * (0.3 + 0.06 * i)]) for t in np.linspace(0, 1, 6)]
            legs.tube(pts, [0.036, 0.034, 0.03, 0.027, 0.022, 0.012], "root", "shin" + s, k=0.012)
        legs.ball(ankle + (0.03, 0, -0.02), (0.13, 0.11, 0.09), "bone", "foot" + s, k=0.03)
        for i, q in enumerate((-0.105, -0.035, 0.035, 0.105)):
            tip = ankle + np.array([0.36 - 0.07 * abs(q) * 9 * 0.3, q * 1.25, -0.105])
            legs.tube([ankle + (0.06, q * 0.7, -0.02), ankle + np.array([0.2, q * 1.1, -0.03]), tip], [0.045, 0.046, 0.03], "bone", "foot" + s, k=0.012)
        legs.limb(ankle + (-0.04, 0, -0.03), ankle + (-0.14, 0, -0.085), 0.06, 0.05, "bone", "foot" + s, k=0.03)

    both(one)
    pelvis = m.layer("pelvis", 460, voxel=0.0165)
    pelvis.ball((0, 0, 1.13), (0.17, 0.29, 0.13), "bone", "hips")
    both(lambda y: pelvis.ball((-0.03, 0.2 * y, 1.2), (0.14, 0.13, 0.15), "bone", "hips", k=0.06))
    pelvis.limb((-0.02, 0, 1.15), (0.02, 0, 1.45), 0.1, 0.105, "bone_dark", "spine", k=0.03)
    for z in (1.27, 1.36, 1.45):
        pelvis.ball((-0.01, 0, z), (0.13, 0.14, 0.05), "bone", "spine", k=0.02)


def _skirt(m):
    skirt = m.layer("skirt", 980, voxel=0.0175, density=0.8)
    outer = [(0.3, 1.26), (0.34, 1.14), (0.42, 0.9), (0.5, 0.62), (0.54, 0.44)]
    inner = [(0.5, 0.44), (0.46, 0.62), (0.38, 0.9), (0.3, 1.14), (0.22, 1.26)]
    skirt.lathe((0, 0, 0), outer + inner, "cloth", "hips", r=0.012, scale=(0.92, 1.08, 1))
    skirt.folds((0, 0, 0), 0.032, 8, 1.1, 0.5, phase=1.3)
    # Centuries have eaten at the hem. Each cut runs to a point.
    for a, top, wide in ((0, 0.72, 0.1), (38, 0.6, 0.13), (76, 0.8, 0.16), (118, 0.62, 0.12), (150, 0.74, 0.13), (184, 0.6, 0.1), (216, 0.78, 0.15), (258, 0.66, 0.13), (292, 0.78, 0.16), (326, 0.62, 0.12)):
        d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
        skirt.prism(d * 0.48 + (0, 0, top - 0.2), [(-0.22, -wide), (0.2, -0.012), (0.2, 0.012), (-0.22, wide)], 0.5, "cloth_dark", r=0.004, k=0.012, op="cut", rot=facing(d))
    skirt.lathe((0, 0, 0), [(0, 0.3), (0.525, 0.43), (0.475, 0.62), (0.395, 0.9), (0.315, 1.14), (0, 1.2)], "cloth_dark", op="paint", scale=(0.92, 1.08, 1))

    def weigh(p):
        t = ramp(1.12, 0.65, p[:, 2])
        left, front = ramp(-0.25, 0.25, p[:, 1]), ramp(-0.2, 0.2, p[:, 0])
        leg = 0.62 * t * ramp(0.1, 0.32, np.abs(p[:, 1]))
        cloth = t - leg
        low = ramp(0.85, 0.55, p[:, 2])
        return {
            "hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "skirtF": cloth * front * (1 - low), "skirtF2": cloth * front * low,
            "skirtB": cloth * (1 - front) * (1 - low), "skirtB2": cloth * (1 - front) * low,
        }

    skirt.weigh = weigh
    belt = m.layer("belt", 420, voxel=0.0135)
    belt.lathe((0, 0, 1.22), [(0.25, -0.065), (0.355, -0.06), (0.355, 0.06), (0.25, 0.065)], "gold", "hips", r=0.02, scale=(0.92, 1.08, 1))
    belt.disc((0.335, 0, 1.21), 0.13, 0.07, "gold", "hips", rot=facing((1, 0, 0)), r=0.025)
    belt.ring((0.37, 0, 1.21), 0.085, 0.018, "rust", "hips", rot=facing((1, 0, 0)))
    belt.ball((0.37, 0, 1.21), 0.042, "glow", "hips")
    for a in range(30, 331, 30):
        c = math.radians(a)
        belt.ball((0.355 * 0.92 * math.cos(c), 0.355 * 1.08 * math.sin(c), 1.22), 0.03, "rust", "hips")


def _ribs(m):
    core = m.layer("core", 420, voxel=0.0185)
    core.ball((0.08, 0, 1.68), (0.27, 0.36, 0.27), "earth_dark", "chest")
    core.ball((0.05, 0, 1.5), (0.17, 0.22, 0.2), "earth_dark", "spine", k=0.1)
    core.rough(0.02, 7)
    # A small light burns where other people have a heart.
    core.ball((0.34, 0, 1.63), (0.05, 0.075, 0.085), "glow", "heart", k=0.004)
    ribs = m.layer("ribs", 1100, voxel=0.0155, density=0.75)
    for z, wide, deep, tilt in ((1.85, 0.36, 0.3, 16), (1.75, 0.42, 0.35, 15), (1.64, 0.43, 0.36, 14), (1.535, 0.39, 0.33, 13), (1.44, 0.32, 0.27, 12)):
        # Open in front, so the light shows between them.
        for y in (1, -1):
            pts = []
            for a in np.linspace(158, 20, 8):
                c = math.radians(a)
                pts.append((0.06 + math.cos(c) * deep, math.sin(c) * wide * y, z - math.cos(c) * math.tan(math.radians(tilt)) * deep))
            ribs.tube(pts, [0.044, 0.047, 0.047, 0.046, 0.044, 0.042, 0.04, 0.036], "bone", "chest" if z > 1.5 else "spine", k=0.012)
    ribs.limb((0.36, 0, 1.84), (0.375, 0, 1.74), 0.05, 0.045, "bone", "chest", k=0.03)
    both(lambda y: ribs.tube([(0.33, 0.05 * y, 1.92), (0.25, 0.3 * y, 1.99), (0.12, 0.52 * y, 1.98)], [0.045, 0.05, 0.06], "bone", "chest", k=0.02))
    ribs.limb((0.2, 0, 1.86), (0.52, 0, 1.96), 0.1, 0.085, "bone_dark", "chest", k=0.03, bend=("head", 0.12, 0.3))
    # A torc of twisted gold, the last thing nobody dared to steal.
    torc = m.layer("torc", 460, voxel=0.0125)
    pts = []
    for a in np.linspace(35, 325, 15):
        c = math.radians(a)
        pts.append(np.array([0.33 + math.cos(c) * 0.24, math.sin(c) * 0.27, 1.9 - math.cos(c) * 0.1]))
    torc.tube(pts, 0.044, "gold", "chest", k=0.02)
    for p in (pts[0], pts[-1]):
        torc.ball(p, 0.07, "gold", "chest", k=0.01)
        torc.ball(p + (0.045, 0, 0), 0.034, "glow", "chest", k=0.004)


def _arms(m):
    arms = m.layer("arms", 1050, voxel=0.0165, density=0.75)

    def one(y):
        s = "L" if y > 0 else "R"
        shoulder, elbow, wrist = (BODY.at(j, y) for j in ("shoulder", "elbow", "wrist"))
        arms.ball(shoulder, 0.15, "bone", "arm" + s)
        _bone(arms, shoulder, elbow, 0.1, "arm" + s)
        elbow_axis = (wrist - elbow) / np.linalg.norm(wrist - elbow)
        side = np.cross(elbow_axis, [1.0, 0, 0])
        side /= np.linalg.norm(side)
        for q in (0.062, -0.062):
            arms.limb(elbow + side * q * 0.8 + elbow_axis * 0.03, wrist + side * q - elbow_axis * 0.03, 0.062, 0.054, "bone", "fore" + s, k=0.02)
        arms.ball(elbow + (-0.05, 0, 0.0), (0.1, 0.1, 0.11), "bone", "fore" + s, k=0.03)
        arms.ball(wrist + (0, 0, 0.03), (0.1, 0.11, 0.075), "bone", "fore" + s, k=0.03)
        # Roots climb from the elbows into the mound.
        for i in range(3):
            a0 = i * 2.1 + 0.4
            axis = (elbow - shoulder) / np.linalg.norm(elbow - shoulder)
            u = np.cross(axis, [1.0, 0, 0])
            u /= np.linalg.norm(u)
            v = np.cross(axis, u)
            pts = [shoulder + axis * (t * (0.52 + 0.05 * i) - 0.05) + (u * math.cos(a0 + t * 4) + v * math.sin(a0 + t * 4)) * (0.15 - 0.035 * t) for t in np.linspace(0, 1, 6)]
            arms.tube(pts, [0.05, 0.045, 0.04, 0.034, 0.026, 0.012], "root", "arm" + s, k=0.014)

    both(one)
    # One bronze shoulder plate and one bracelet are left of his armour.
    armour = m.layer("armour", 620, voxel=0.0145)
    top = BODY.at("shoulder", 1) + (0.02, 0.09, 0.06)
    armour.ball(top, (0.25, 0.22, 0.19), "rust", "armL")
    armour.ball(top + (0, -0.03, -0.05), (0.23, 0.2, 0.18), "earth_dark", op="cut")
    armour.half(top + (0, 0, -0.07), (0, -0.35, 1), op="cut", k=0.01)
    armour.ring(top + (0, 0.02, -0.055), 0.215, 0.026, "gold", "armL", rot=facing((0, 0.35, -1)), k=0.01)
    armour.disc(top + (0.06, 0.13, 0.11), 0.07, 0.07, "gold", "armL", rot=facing((0.25, 0.7, 0.7)), r=0.02)
    elbow, axis, length = BODY.forearm(-1)
    armour.cone(elbow + axis * length * 0.6, 0.16, 0.135, 0.125, "gold", "foreR", r=0.02, rot=facing(axis))
    armour.cone(elbow + axis * length * 0.6, 0.05, 0.142, 0.14, "rust", "foreR", r=0.014, rot=facing(axis))


def _hands(m):
    """Fingers hang straight down in the rest pose, palms face the body."""
    hands = m.layer("hands", 1260, voxel=0.0135, density=0.8)

    def one(y):
        s = "L" if y > 0 else "R"
        w = BODY.at("wrist", y)
        big = 1.18 if y < 0 else 1.0
        hands.ball(w + (0.02, 0, -0.09), (0.14 * big, 0.075, 0.12), "bone", "hand" + s, k=0.02)
        for i, x in enumerate((-0.105, -0.035, 0.04, 0.115)):
            x *= big
            root = w + (0.02 + x, 0.01 * y, -0.18)
            long = (0.2 - 0.025 * abs(i - 1.5)) * big
            mid = root + np.array([x * 0.35, 0.035 * y, -long])
            end = mid + np.array([x * 0.25, -0.06 * y, -long * 1.1])
            hands.limb(root + (0, 0, 0.05), root, 0.045, 0.045, "bone", "hand" + s, k=0.02)
            hands.limb(root, mid, 0.043 * big, 0.038 * big, "bone", "claw" + s, k=0.014)
            hands.ball(mid, 0.049 * big, "bone", "claw" + s, k=0.014)
            hands.limb(mid, end, 0.04 * big, 0.009, "bone_dark", "tip" + s, k=0.012)
        a = w + (0.13 * big, -0.02 * y, -0.07)
        b = a + (0.1, -0.06 * y, -0.13)
        hands.tube([a, b, b + (0.03, -0.04 * y, -0.15)], [0.045, 0.04, 0.01], "bone", "thumb" + s, k=0.014)

    both(one)


def _head(m):
    skull = m.layer("skull", 1020, voxel=0.0125, density=1.6)
    c = SKULL

    skull.ball(c + (-0.06, 0, 0.05), (0.23, 0.2, 0.205), "bone", "head")
    skull.ball(c + (0.1, 0, -0.06), (0.13, 0.135, 0.11), "bone", "head", k=0.06)
    skull.limb(c + (0.15, -0.1, 0.075), c + (0.15, 0.1, 0.075), 0.045, 0.045, "bone", "head", k=0.04)
    both(lambda y: skull.tube([c + (0.16, 0.115 * y, -0.045), c + (0.08, 0.175 * y, -0.03), c + (-0.06, 0.185 * y, 0.0)], [0.038, 0.034, 0.03], "bone", "head", k=0.03))
    both(lambda y: skull.ball(c + (0.2, 0.077 * y, 0.02), (0.085, 0.055, 0.052), "earth_dark", op="cut", k=0.012))
    both(lambda y: skull.ball(c + (0.135, 0.077 * y, 0.018), 0.031, "glow", "head"))
    skull.prism(c + (0.24, 0, -0.045), [(-0.04, -0.028), (0.04, -0.006), (0.04, 0.006), (-0.04, 0.028)], 0.12, "earth_dark", op="cut", r=0.006, k=0.008, rot=facing((1, 0, 0)))
    for i in range(6):
        a = math.radians(-62 + i * 24.8)
        skull.box(c + (0.09 + 0.125 * math.cos(a), 0.108 * math.sin(a), -0.152), (0.036, 0.036, 0.07), "tooth", "head", r=0.012, rot=turn(z=math.degrees(a)))
    jaw = m.layer("jaw", 430, voxel=0.0125, density=1.4)
    both(lambda y: jaw.tube([c + (-0.03, 0.16 * y, -0.08), c + (-0.01, 0.15 * y, -0.2), c + (0.12, 0.105 * y, -0.265), c + (0.205, 0.0, -0.275)], [0.036, 0.042, 0.045, 0.052], "bone", "jaw", k=0.025))
    for i in range(6):
        a = math.radians(-58 + i * 23.2)
        jaw.box(c + (0.085 + 0.12 * math.cos(a), 0.1 * math.sin(a), -0.222), (0.034, 0.034, 0.065), "tooth", "jaw", r=0.012, rot=turn(z=math.degrees(a)))
    # A beard of roots, combed by worms.
    for i, y in enumerate((-0.09, -0.03, 0.03, 0.09)):
        jaw.tube([c + (0.17 - 0.8 * abs(y), y, -0.29), c + (0.2 - abs(y), y * 1.3, -0.42), c + (0.17, y * 1.2 + 0.015 * (-1) ** i, -0.56 + 0.05 * (i % 2))], [0.032, 0.026, 0.008], "root", "jaw", k=0.012)

    crown = m.layer("crown", 700, voxel=0.0125, density=1.1)
    crown.at(CROWN, turn(y=-9, x=7))
    crown.cone((0, 0, 0), 0.1, 0.228, 0.238, "bronze", "crown", r=0.014)
    crown.cone((0, 0, 0.03), 0.3, 0.2, 0.212, "bronze", op="cut")
    crown.ring((0, 0, -0.045), 0.232, 0.02, "gold", "crown")
    for i in range(7):
        # Seven points. The third one has been missing since the battle that made him a ghost.
        a = math.radians(i * 360 / 7)
        d = np.array([math.cos(a), math.sin(a), 0])
        tall = 0.075 if i == 2 else 0.24 + 0.05 * (i == 0)
        crown.cone(d * 0.236 + (0, 0, 0.03 + tall / 2) + d * 0.02, tall, 0.052, 0.012 if i != 2 else 0.036, "bronze", "crown", r=0.008, k=0.012, rot=facing(d * 0.18 + np.array([0, 0, 1.0])))
        if i != 2:
            crown.ball(d * 0.25 + (0, 0, 0.012), 0.032, "gold" if i else "glow", "crown", k=0.004)
    crown.at()


def _mound(m):
    mound = m.layer("mound", 850, voxel=0.0225, density=0.9)
    mound.ball(MOUND, (0.62, 0.74, 0.5), "earth", "mound")
    mound.ball(MOUND + (0.18, 0, -0.2), (0.4, 0.66, 0.28), "earth", "mound", k=0.12)
    both(lambda y: mound.ball(MOUND + (0.2, 0.5 * y, -0.06), (0.32, 0.3, 0.24), "earth", "mound", k=0.12))
    mound.rough(0.03, 4.5)
    # The door: two uprights, a lintel, and somebody is at home.
    mound.box(MOUND + (-0.6, 0, -0.05), (0.42, 0.27, 0.42), "earth_dark", op="cut", r=0.03)
    door = m.layer("door", 460, voxel=0.0165)
    door.at(MOUND + (-0.52, 0, -0.05))
    both(lambda y: door.box((0, 0.185 * y, 0.0), (0.18, 0.115, 0.46), "stone", "mound", r=0.035, rot=turn(x=5 * y, z=4)))
    door.box((-0.02, 0, 0.29), (0.23, 0.56, 0.13), "stone", "mound", r=0.04, rot=turn(x=-4))
    door.box((0.06, 0, -0.01), (0.05, 0.29, 0.44), "glow", "light", r=0.01)
    door.at()
    # Tufts of long grass, combed back by the wind.
    grass = m.layer("grass", 1000, voxel=0.0155, density=0.7, hidden=False)
    rng = np.random.default_rng(6)
    for i in range(19):
        a, u = i * 2.39996 + 0.5, math.sqrt((i + 0.6) / 19)
        d = np.array([math.cos(a) * u, math.sin(a) * u, 0])
        z = math.sqrt(max(0.0, 1 - (u * 0.9) ** 2))
        at = MOUND + np.array([d[0] * 0.54, d[1] * 0.67, z * 0.47 - 0.01])
        if at[0] < MOUND[0] - 0.36 and abs(at[1]) < 0.33:
            continue
        out = np.array([d[0] * 0.7, d[1] * 0.7, 0.8])
        for q in range(3):
            spread = rng.normal(0, 0.28, 3) * (1, 1, 0.3)
            long = 0.2 + 0.1 * rng.random()
            tip = at + out * long + spread * long + (-0.13, 0, -0.03)
            grass.tube([at, at + (out + spread * 0.6) * long * 0.62, tip], [0.034, 0.03, 0.005], "grass", "stones" if u < 0.55 else "mound", k=0.008)
    for x, y in ((0.2, 0.32), (0.32, -0.3), (-0.12, 0.5), (-0.02, -0.52)):
        z = 0.47 * math.sqrt(max(0.0, 1 - (x / 0.62) ** 2 - (y / 0.74) ** 2)) + 0.085
        grass.ball(MOUND + (x, y, z), 0.036, "petal", "mound")
        grass.limb(MOUND + (x, y, z - 0.1), MOUND + (x, y, z), 0.01, 0.01, "grass", "mound")


def _stones(m):
    stones = m.layer("stones", 700, voxel=0.0175, density=0.9)
    # Three standing stones, the tallest in the middle, all leaning a little toward each other.
    for x, y, tall, wide, rot in ((-0.04, 0.0, 0.78, 0.25, turn(y=-6, x=3, z=12)), (0.04, 0.4, 0.55, 0.2, turn(x=-13, y=4, z=-20)), (0.0, -0.4, 0.6, 0.21, turn(x=12, y=-8, z=25))):
        foot = MOUND + (x, y, 0.36 - 0.16 * abs(y))
        stones.at(foot, rot)
        stones.box((0, 0, tall * 0.36), (0.15, wide, tall), "stone", "stones", r=0.05)
        stones.half((0.0, 0.0, tall * 0.78), (-0.1, -0.5 if y >= 0 else 0.5, -1), op="cut", k=0.02)
    stones.at()
    stones.rough(0.012, 9)


def decorate(c):
    # Bone: darker toward the joints, fine cracks, moss where it stayed wet.
    for name in ("legs", "pelvis", "ribs", "arms", "hands", "skull", "jaw"):
        bone = c.on(name, "bone")
        c.brush(bone * ramp(0.56, 0.7, noise(c.p, 8, 8, 8, 5.0)), "#bfa172", 0.5)
        crack = np.abs(noise(c.p, 13, 13, 4, 12.0) - 0.5)
        c.brush(bone * ramp(0.014, 0.004, crack), "#6f5538", 0.6)
        c.brush(bone * ramp(0.62, 0.72, noise(c.p, 6, 6, 6, 41.0)) * (c.n[:, 2] > 0.1), "#8f9a56", 0.55)
    # Grass on everything that looks up, bare earth where it falls off.
    mound = c.on("mound", "earth")
    top = c.n[:, 2] + 0.35 * (noise(c.p, 7, 7, 7, 2.0) - 0.5) + 0.25 * (c.p[:, 2] - MOUND[2])
    c.brush(mound * ramp(0.12, 0.3, top), "#7d9f3f", 1.0)
    c.brush(mound * ramp(0.3, 0.55, top) * ramp(0.45, 0.62, noise(c.p, 12, 12, 12, 9.0)), "#a7bd55", 0.7)
    c.brush(mound * ramp(0.1, -0.05, top) * ramp(0.58, 0.66, noise(c.p, 15, 15, 9, 19.0)), "#a99a8c", 0.7)
    tuft = c.on("grass", "grass")
    c.brush(tuft * ramp(0.4, 0.7, noise(c.p, 9, 9, 9, 8.0)), "#c3cf62", 0.6)
    # Rings and spirals cut into the stones by people who counted days. They glow a little.
    stone = c.on("stones", "stone")
    q = c.p - MOUND - np.array([0, 0, 0.62])
    r = np.hypot(q[:, 1], q[:, 2])
    a = np.arctan2(q[:, 2], q[:, 1]) / math.tau
    spiral = np.abs(((r / 0.045 - a) % 1) - 0.5)
    face = (np.abs(c.n[:, 0]) > 0.6) & (r < 0.115)
    c.brush(stone * face * ramp(0.34, 0.42, spiral), "#4dffb4", 0.9, shine=0.9)
    for name in ("stones", "door"):
        rock = c.on(name, "stone")
        c.brush(rock * ramp(0.55, 0.68, noise(c.p, 7, 7, 7, 33.0)), "#7f9a5a", 0.6)
        c.brush(rock * ramp(0.6, 0.7, noise(c.p, 11, 11, 11, 3.0)), "#c9c4cc", 0.5)
    crown = c.on("crown", "bronze")
    c.brush(crown * ramp(0.55, 0.66, noise(c.p, 14, 14, 14, 6.0)), "#e9b85a", 0.6)
    c.brush(crown * ramp(0.58, 0.66, noise(c.p, 9, 9, 9, 26.0)), "#5f9c86", 0.6, shine=0.15)
    plate = c.on("armour", "rust")
    c.brush(plate * ramp(0.52, 0.66, noise(c.p, 9, 9, 9, 16.0)), "#5f9c86", 0.65, shine=0.15)
    cloth = c.on("skirt", "cloth")
    h = c.p[:, 2]
    c.brush(cloth * ramp(0.95, 0.5, h), "#54264a", 0.6)
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    c.brush(cloth * ramp(0.03, 0.02, np.abs(h - 1.05 - 0.02 * np.sin(ang * 14))), "#d9a545", 0.8)
