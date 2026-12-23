"""Brannoch, the Tollkeeper. Signature shape: a whole door as a shield, and a bell on a chain."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.rig import Skeleton
from forge.shapes import Model, both, facing, turn

from .brannoch_moves import clips

PALETTE = {
    "coat": ("#55744a", 0.0),
    "coat_in": ("#2b3a2d", 0.0),
    "ochre": ("#d9a440", 0.0),
    "beard": ("#f0eadd", 0.0),
    "skin": ("#d08f6c", 0.0),
    "leather": ("#6b432b", 0.08),
    "dark": ("#3a2a25", 0.05),
    "door": ("#9c3029", 0.0),
    "door_dark": ("#64201f", 0.0),
    "iron": ("#565d70", 0.48),
    "brass": ("#dfa53b", 0.6),
    "brass_dark": ("#8d5f25", 0.5),
    "glow": ("#ffb14a", 1.0),
    "hat": ("#37404d", 0.05),
}

DOOR = np.array([0.0, 1.55, 1.06])
GRIP = np.array([0.0, -1.3, 1.95])
LINKS = [1.88, 1.62, 1.36, 1.10]


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (0, 0, 1.0)).bone("spine", "hips", (0, 0, 1.14))
    s.bone("chest", "spine", (0, 0, 1.42)).bone("head", "chest", (0.08, 0, 1.86))
    s.bone("beard1", "head", (0.2, 0, 1.88)).bone("beard2", "beard1", (0.3, 0, 1.6))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("arm" + side, "chest", (0, 0.4 * y, 1.68)).bone("fore" + side, "arm" + side, (-0.05, 0.66 * y, 1.36))
        s.bone("hand" + side, "fore" + side, (0.1, 0.84 * y, 1.08))
        s.bone("leg" + side, "hips", (0, 0.19 * y, 0.98)).bone("shin" + side, "leg" + side, (0.03, 0.21 * y, 0.55))
        s.bone("foot" + side, "shin" + side, (-0.02, 0.21 * y, 0.13))
    s.bone("coatF", "hips", (0.12, 0, 1.0)).bone("coatB", "hips", (-0.14, 0, 1.0)).bone("coatB2", "coatB", (-0.4, 0, 0.58))
    s.bone("keys", "hips", (0.1, -0.38, 1.04))
    s.bone("door", "root", DOOR)
    s.bone("grip", "root", GRIP)
    for i, z in enumerate(LINKS[:3]):
        s.bone(f"chain{i + 1}", "grip" if i == 0 else f"chain{i}", (GRIP[0], GRIP[1], z))
    s.bone("bell", "chain3", (GRIP[0], GRIP[1], LINKS[3]))
    return s


def build():
    m = Model("brannoch", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.extent = 2.4
    m.sockets = {"muzzle": ("bell", (GRIP[0], GRIP[1], 0.72)), "chest": ("chest", (0.25, 0, 1.5)), "doorFoot": ("door", DOOR + (0.1, 0, -0.98)), "window": ("door", DOOR + (0.12, 0, 0.46))}
    _legs(m)
    _coat(m)
    _torso(m)
    _arms(m)
    _head(m)
    _door(m)
    _bell(m)
    m.decorate = decorate
    return m


def _legs(m):
    boots = m.layer("boots", 560, voxel=0.016, density=0.6)

    def one(y):
        s = "L" if y > 0 else "R"
        boots.limb((0, 0.19 * y, 0.85), (0.03, 0.21 * y, 0.55), 0.17, 0.14, "dark", "leg" + s)
        boots.limb((0.03, 0.21 * y, 0.55), (-0.01, 0.21 * y, 0.18), 0.145, 0.12, "leather", "shin" + s, k=0.03)
        boots.limb((-0.03, 0.21 * y, 0.12), (0.2, 0.22 * y, 0.1), 0.125, 0.115, "leather", "foot" + s, k=0.06)
        boots.box((0.08, 0.215 * y, 0.03), (0.5, 0.24, 0.07), "dark", "foot" + s, r=0.03)
        boots.cone((0.02, 0.21 * y, 0.5), 0.13, 0.15, 0.185, "leather", "shin" + s, r=0.03, k=0.02)
        boots.box((0.13, 0.215 * y, 0.21), (0.04, 0.14, 0.09), "brass", "foot" + s, r=0.015)
        boots.box((0.3, 0.22 * y, 0.1), (0.08, 0.2, 0.1), "iron", "foot" + s, r=0.03, k=0.01)

    both(one)


def _coat(m):
    coat = m.layer("coat", 1050, voxel=0.018, density=0.8)
    outer = [(0.3, 1.18), (0.335, 1.04), (0.42, 0.8), (0.5, 0.5), (0.54, 0.34)]
    inner = [(0.49, 0.34), (0.44, 0.52), (0.36, 0.8), (0.28, 1.04), (0.2, 1.18)]
    coat.lathe((0, 0, 0), outer + inner, "coat", "hips", r=0.014, scale=(0.9, 1.05, 1))
    coat.folds((0, 0, 0), 0.034, 9, 1.0, 0.4, phase=0.9)
    coat.prism((0.4, 0, 0.42), [(-0.4, -0.13), (0.4, -0.3), (0.4, 0.3), (-0.4, 0.13)], 1.24, "ochre", r=0.02, k=0.02, op="cut", rot=turn(y=-12))
    coat.prism((-0.4, 0, 0.3), [(-0.4, -0.12), (0.3, -0.01), (0.3, 0.01), (-0.4, 0.12)], 0.7, "coat_in", r=0.01, k=0.02, op="cut")
    coat.box((0, 0, 0.36), (2, 2, 0.13), "ochre", op="paint")
    coat.lathe((0, 0, 0), [(0.0, 0.1), (0.46, 0.33), (0.41, 0.52), (0.33, 0.8), (0.25, 1.04), (0, 1.1)], "coat_in", op="paint", scale=(0.9, 1.05, 1))

    def weigh(p):
        t = ramp(1.05, 0.4, p[:, 2])
        left, front = ramp(-0.2, 0.2, p[:, 1]), ramp(-0.22, 0.25, p[:, 0])
        leg = 0.66 * t * (0.3 + 0.7 * front)
        cloth = t - leg
        low = ramp(0.75, 0.4, p[:, 2]) * (1 - front)
        return {"hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "coatF": cloth * front, "coatB": cloth * (1 - front) * (1 - low), "coatB2": cloth * (1 - front) * low}

    coat.weigh = weigh

    belt = m.layer("belt", 620, voxel=0.013)
    belt.lathe((0, 0, 1.12), [(0.31, -0.07), (0.385, -0.065), (0.385, 0.065), (0.31, 0.07)], "leather", "hips", r=0.015, scale=(0.92, 1.05, 1))
    belt.box((0.37, 0, 1.12), (0.06, 0.2, 0.19), "brass", "hips", r=0.03)
    belt.box((0.395, 0, 1.12), (0.05, 0.1, 0.1), "dark", "hips", r=0.02)
    # A toll purse on the left, a ring with three huge keys on the right.
    belt.ball((0.2, 0.42, 0.98), (0.13, 0.1, 0.13), "leather", "hips", k=0.02)
    belt.limb((0.18, 0.43, 1.08), (0.2, 0.44, 1.11), 0.05, 0.08, "leather", "hips", k=0.02)
    belt.disc((0.24, 0.52, 0.98), 0.045, 0.03, "brass", "hips", rot=turn(x=90))
    belt.ring((0.1, -0.44, 0.98), 0.075, 0.014, "iron", "keys", rot=turn(x=90))
    for i, a in enumerate((-22, 4, 30)):
        d = np.array([math.sin(math.radians(a)), -0.12, -math.cos(math.radians(a))])
        c = np.array([0.1, -0.45, 0.98])
        key = "brass" if i == 1 else "iron"
        belt.limb(c + d * 0.07, c + d * 0.34, 0.018, 0.018, key, "keys")
        belt.box(c + d * 0.3 + (0.035, 0, 0), (0.08, 0.022, 0.055), key, "keys", r=0.006, rot=turn(y=-a))


def _torso(m):
    torso = m.layer("torso", 600, voxel=0.017)
    torso.limb((0, 0, 1.1), (0, 0, 1.36), 0.31, 0.34, "coat", "spine", bend=("chest", 0.1, 0.3), flat=1.0)
    torso.ball((0.0, 0, 1.52), (0.31, 0.43, 0.29), "coat", "chest", k=0.14)
    torso.ball((0.12, 0, 1.24), (0.27, 0.3, 0.24), "coat", "spine", k=0.1)
    torso.limb((0.02, 0, 1.68), (0.06, 0, 1.86), 0.17, 0.13, "ochre", "chest", k=0.05)
    # Wide lapels.
    torso.box((0.33, 0, 1.36), (0.05, 0.3, 0.5), "coat", "chest", r=0.02, k=0.06, rot=turn(y=-9))
    torso.rough(0.007, 5)

    cape = m.layer("cape", 900, voxel=0.015)
    outer = [(0.14, 1.88), (0.22, 1.83), (0.37, 1.72), (0.47, 1.58), (0.52, 1.44), (0.535, 1.36)]
    inner = [(0.49, 1.36), (0.44, 1.5), (0.33, 1.65), (0.16, 1.77)]
    cape.lathe((-0.01, 0, 0), outer + inner, "coat", "chest", r=0.015, scale=(0.86, 1.1, 1))
    cape.folds((0, 0, 0), 0.02, 10, 1.72, 1.4, phase=0.2)
    cape.prism((0.5, 0, 1.5), [(-0.42, -0.02), (0.2, -0.3), (0.2, 0.3), (-0.42, 0.02)], 0.7, "ochre", r=0.02, k=0.03, op="cut")
    cape.box((0, 0, 1.385), (2, 2, 0.07), "ochre", op="paint")
    # High collar.
    cape.lathe((-0.01, 0, 0), [(0.19, 1.78), (0.235, 1.8), (0.275, 1.98), (0.245, 2.0)], "ochre", "chest", r=0.014, k=0.03)
    cape.half((0.1, 0, 1.9), (-1, 0, 0.35), op="cut", k=0.02) if False else None
    for y in (-1, 1):
        cape.disc((0.35, 0.16 * y, 1.68), 0.055, 0.05, "brass", "chest", rot=facing((1, 0.25 * y, 0.35)), r=0.02)
    cape.tube([(0.36, -0.14, 1.66), (0.4, 0, 1.6), (0.36, 0.14, 1.66)], 0.02, "brass_dark", "chest")

    buttons = m.layer("buttons", 200, voxel=0.011, density=1.0)
    for z, x in ((1.5, 0.35), (1.36, 0.385), (1.22, 0.395)):
        both(lambda y: buttons.ball((x, 0.1 * y, z), 0.036, "brass", "chest" if z > 1.4 else "spine"))


def _arms(m):
    sleeves = m.layer("sleeves", 760, voxel=0.017)
    gloves = m.layer("gloves", 620, voxel=0.0115, density=0.9)

    def one(y):
        s = "L" if y > 0 else "R"
        a, b, c = np.array([0, 0.4 * y, 1.68]), np.array([-0.05, 0.66 * y, 1.36]), np.array([0.1, 0.84 * y, 1.08])
        axis = (c - b) / np.linalg.norm(c - b)
        long = np.linalg.norm(c - b)
        sleeves.limb(a, b, 0.19, 0.145, "coat", "arm" + s, bend=("fore" + s, 0.34, 0.46))
        sleeves.limb(b, b + axis * long * 0.7, 0.145, 0.14, "coat", "fore" + s, k=0.04)
        # Broad turned-back cuffs.
        sleeves.cone(b + axis * long * 0.62, 0.2, 0.15, 0.185, "ochre", "fore" + s, r=0.03, k=0.01, rot=facing(axis))
        both(lambda q: sleeves.ball(b + axis * long * 0.62 + facing(axis) @ np.array([0.17, 0.06 * q, 0.02]), 0.026, "brass", "fore" + s))
        k = 1.38
        w = c
        gloves.limb(w - axis * 0.16, w, 0.105, 0.085, "leather", "hand" + s)
        gloves.ball(w + np.array([0.055, 0.045 * y, -0.075]) * k, (0.085, 0.07, 0.1), "leather", "hand" + s, k=0.04)
        for i in range(4):
            z = -0.035 - i * 0.034
            gloves.tube([w + np.array(q) * k for q in ((0.095, 0.06 * y, z), (0.13, 0.03 * y, z - 0.008), (0.112, -0.012 * y, z - 0.012))], 0.031, "leather", "hand" + s, k=0.014)
        gloves.tube([w + np.array((0.04, 0.0, -0.04)) * k, w + np.array((0.085, -0.03 * y, -0.015)) * k], [0.042, 0.033], "leather", "hand" + s, k=0.02)

    both(one)


def _head(m):
    face = m.layer("face", 560, voxel=0.011, density=2.2)
    face.ball((0.09, 0, 2.06), (0.2, 0.19, 0.21), "skin", "head")
    face.ball((0.16, 0, 1.96), (0.14, 0.15, 0.12), "skin", "head", k=0.08)
    face.limb((0.25, -0.1, 2.115), (0.25, 0.1, 2.115), 0.04, 0.04, "skin", "head", k=0.05)
    face.tube([(0.27, 0, 2.09), (0.325, 0, 2.03), (0.34, 0, 2.0)], [0.028, 0.04, 0.054], "skin", "head", k=0.03)
    both(lambda y: face.ball((0.325, 0.038 * y, 1.995), 0.032, "skin", "head", k=0.02))
    both(lambda y: face.ball((0.215, 0.115 * y, 2.0), 0.062, "skin", "head", k=0.05))
    both(lambda y: face.ball((0.292, 0.075 * y, 2.063), 0.034, "none", op="cut", k=0.03))
    both(lambda y: face.ball((0.243, 0.075 * y, 2.06), 0.037, "skin", "head", k=0.008))
    both(lambda y: face.ball((0.06, 0.2 * y, 2.03), (0.045, 0.025, 0.065), "skin", "head", k=0.02))

    beard = m.layer("beard", 780, voxel=0.013, density=1.3)

    def lock(points, radii, k=0.045):
        beard.tube(points, radii, "beard", ["head", "beard1", "beard2", "beard2"][: len(points) - 1], k=k)

    beard.ball((0.17, 0, 1.9), (0.16, 0.19, 0.12), "beard", "head")
    for y in (-0.15, -0.075, 0.0, 0.075, 0.15):
        w = 1 - abs(y) * 2.6
        lock([(0.23, y, 1.9), (0.33 - abs(y) * 0.3, y * 1.15, 1.74), (0.385 - abs(y) * 0.4, y * 1.0, 1.56), (0.37, y * 0.6, 1.4 - 0.1 * w)], [0.085, 0.09, 0.075, 0.022])
    # Moustache and bushy brows.
    both(lambda y: beard.tube([(0.31, 0.015 * y, 1.965), (0.315, 0.1 * y, 1.95), (0.26, 0.19 * y, 1.89), (0.25, 0.235 * y, 1.92)], [0.036, 0.045, 0.03, 0.012], "beard", "head", k=0.02))
    both(lambda y: beard.tube([(0.292, 0.03 * y, 2.118), (0.292, 0.09 * y, 2.142), (0.24, 0.155 * y, 2.118)], [0.018, 0.028, 0.012], "beard", "head", k=0.012))
    both(lambda y: beard.tube([(0.12, 0.185 * y, 2.12), (0.13, 0.2 * y, 2.0), (0.17, 0.17 * y, 1.92)], [0.03, 0.045, 0.06], "beard", "head", k=0.03))
    beard.ball((-0.08, 0, 2.04), (0.17, 0.19, 0.17), "beard", "head", k=0.04)
    beard.rough(0.012, 13, 4)

    hat = m.layer("hat", 620, voxel=0.0135, density=1.2)
    tilt = turn(y=-4)
    hat.at((0.05, 0, 2.2), tilt)
    hat.lathe((0, 0, 0), [(0.0, 0.0), (0.26, -0.01), (0.4, -0.055), (0.43, -0.085), (0.445, -0.06), (0.41, -0.015), (0.25, 0.045), (0.225, 0.16), (0.17, 0.215), (0.0, 0.225)], "hat", "head", r=0.014, scale=(1.05, 1, 1))
    hat.lathe((0, 0, 0), [(0.2, 0.04), (0.256, 0.035), (0.246, 0.1), (0.2, 0.1)], "ochre", "head", r=0.006, scale=(1.05, 1, 1))
    hat.disc((0.265, 0, 0.085), 0.07, 0.045, "brass", "head", rot=turn(y=80), r=0.014)
    hat.ring((0, 0, -0.068), 0.435, 0.014, "ochre", "head")
    hat.at()


def _door(m):
    wood = m.layer("planks", 620, voxel=0.017, density=0.85)
    wood.at(DOOR)
    half = 0.62
    arch = [(half * math.cos(a), 0.55 + 0.42 * math.sin(a)) for a in np.linspace(0, math.pi, 11)]
    outline = [(-half, -0.95), (half, -0.95)] + arch
    # In this frame x is to the left and y is up; thickness points forward.
    upright = np.array([[0, 0, 1.0], [1.0, 0, 0], [0, 1.0, 0]])
    wood.prism((0, 0, 0), outline, 0.13, "door", "door", r=0.025, rot=upright)
    for y in (-0.37, -0.125, 0.125, 0.37):
        both(lambda q: wood.box((0.075 * q, y, 0), (0.03, 0.018, 2.4), "door_dark", op="cut", k=0.02))
    wood.box((0, 0, 0.46), (0.4, 0.3, 0.3), "door_dark", op="cut", r=0.03, k=0.01)
    wood.rough(0.006, 9, 2)

    iron = m.layer("ironwork", 1300, voxel=0.013, density=0.8)
    iron.at(DOOR)
    frame = [(0.665 * math.cos(a), 0.55 + 0.465 * math.sin(a)) for a in np.linspace(0, math.pi, 13)]
    ring = [(-0.665, -0.99), (0.665, -0.99)] + frame
    iron.prism((0, 0, 0), ring, 0.17, "iron", "door", r=0.02, rot=upright)
    hole = [(0.575 * math.cos(a), 0.55 + 0.38 * math.sin(a)) for a in np.linspace(0, math.pi, 13)]
    iron.prism((0, 0, 0), [(-0.575, -0.89), (0.575, -0.89)] + hole, 0.6, "iron", op="cut", r=0.01, k=0.01, rot=upright)
    for z in (-0.6, 0.12):
        iron.box((0.075, 0, z), (0.045, 1.2, 0.13), "iron", "door", r=0.015)
        iron.box((-0.075, 0, z), (0.045, 1.2, 0.1), "iron", "door", r=0.015)
        for y in (-0.5, -0.25, 0.25, 0.5):
            iron.ball((0.1, y, z), 0.045, "brass", "door", k=0.008)
    # Barred window with a light behind it.
    iron.box((0.03, 0, 0.46), (0.15, 0.4, 0.4), "iron", "door", r=0.03)
    iron.box((0.05, 0, 0.46), (0.4, 0.27, 0.27), "iron", op="cut", r=0.03, k=0.01)
    iron.box((-0.01, 0, 0.46), (0.05, 0.3, 0.3), "glow", "door", r=0.01)
    for y in (-0.07, 0.07):
        iron.limb((0.075, y, 0.3), (0.075, y, 0.62), 0.02, 0.02, "iron", "door")
    iron.limb((0.075, -0.15, 0.46), (0.075, 0.15, 0.46), 0.02, 0.02, "iron", "door")
    # Knocker in the middle: a brass boss with a ring.
    iron.ball((0.11, 0, -0.22), (0.09, 0.14, 0.14), "brass", "door", k=0.01)
    iron.ring((0.18, 0, -0.3), 0.105, 0.026, "brass", "door", rot=turn(y=78))
    iron.limb((-0.12, -0.02, -0.17), (-0.12, -0.02, 0.17), 0.032, 0.032, "leather", "door")
    both(lambda q: iron.limb((-0.12, -0.02, 0.17 * q), (-0.06, -0.02, 0.2 * q), 0.03, 0.03, "iron", "door"))
    iron.at()


def _bell(m):
    chain = m.layer("chain", 760, voxel=0.012, density=0.6)
    c = np.array([GRIP[0], GRIP[1], 0])
    chain.limb(c + (0, 0, 1.8), c + (0, 0, 2.1), 0.042, 0.042, "leather", "grip")
    chain.ball(c + (0, 0, 2.13), 0.06, "brass", "grip")
    chain.disc(c + (0, 0, 1.82), 0.065, 0.04, "brass", "grip")
    for i in range(9):
        z = 1.76 - i * 0.083
        bone = f"chain{min(3, i // 3 + 1)}"
        chain.ring(c + (0, 0, z), 0.034, 0.0165, "iron", bone, rot=turn(x=90, z=90 * (i % 2)) @ np.diag([1.0, 1.0, 1.0]))

    bell = m.layer("bell", 900, voxel=0.0125, density=1.1)
    bell.at(c + (0, 0, 1.0))
    profile = [(0.0, 0.0), (0.1, -0.012), (0.155, -0.06), (0.175, -0.16), (0.195, -0.28), (0.245, -0.38), (0.29, -0.42), (0.292, -0.455), (0.26, -0.46), (0.215, -0.42), (0.165, -0.3), (0.145, -0.16), (0.11, -0.075), (0.0, -0.05)]
    bell.lathe((0, 0, 0), profile, "brass", "bell", r=0.012)
    bell.ring((0, 0, -0.365), 0.245, 0.014, "brass_dark", "bell", k=0.01)
    bell.ring((0, 0, -0.12), 0.175, 0.013, "brass_dark", "bell", k=0.01)
    bell.ring((0, 0, 0.045), 0.05, 0.022, "brass", "bell", rot=turn(x=90), k=0.02)
    bell.limb((0, 0, -0.05), (0, 0, -0.42), 0.022, 0.03, "iron", "bell")
    bell.ball((0, 0, -0.47), 0.07, "iron", "bell", k=0.02)
    bell.at()


def decorate(c):
    face = c.on("face")
    y, z = c.p[:, 1], c.p[:, 2]
    ay = np.abs(y)
    front = face & (c.n[:, 0] > 0.1)
    ex, ez = (ay - 0.077) / 0.034, (z - 2.06) / 0.0135
    lid = ex**2 + (ez * (1 + 0.3 * ex)) ** 2
    c.brush(front & (lid < 1), "#f4ecdf")
    iris = np.hypot((ay - 0.075) / 0.0135, (z - 2.061) / 0.0145)
    c.brush(front & (lid < 1) & (iris < 1), "#4f7d8c")
    c.brush(front & (lid < 1) & (iris < 0.55), "#14181f")
    c.brush(front & (np.hypot(ay - 0.071, z - 2.066) < 0.0038), "#ffffff")
    c.brush(front * ramp(0.4, 0.0, np.abs(lid - 1.12)) * (ez > -0.3), "#432a22", 0.85)
    # Weather-beaten nose and cheeks.
    c.brush(face * ramp(0.07, 0.02, np.hypot(y, z - 2.0)) * (c.p[:, 0] > 0.29), "#c0533f", 0.5)
    c.brush(front * ramp(0.06, 0.015, np.hypot(ay - 0.125, z - 2.0)), "#cf6450", 0.45)

    beard = c.on("beard")
    strand = noise(c.p, 26, 26, 5, 3.0)
    c.brush(beard * ramp(0.5, 0.66, strand), "#ffffff", 0.35)
    c.brush(beard * ramp(0.46, 0.3, strand), "#b9ac9c", 0.6)

    # Wood grain and chipped paint near the edges of the planks.
    door = c.on("planks", "door")
    q = c.p - DOOR
    grain = noise(q, 6, 30, 2.4, 9.0)
    c.brush(door * ramp(0.52, 0.62, grain), "#c9503f", 0.35)
    c.brush(door * ramp(0.47, 0.38, grain), "#5e1c1c", 0.45)
    chips = noise(q, 9, 9, 4, 21.0) + 0.12 * ramp(-0.5, -0.95, q[:, 2])
    c.brush(door * ramp(0.655, 0.685, chips), "#c98d5a", 0.85)
    # Toll marks: rows of chalk tallies.
    row = (np.abs(q[:, 2] + 0.42) < 0.075) & (np.abs(q[:, 1] + 0.02) < 0.4) & (q[:, 0] > 0.04)
    tally = np.abs(((q[:, 1] * 15) % 1) - 0.5) < 0.13
    c.brush(door & row & tally & (noise(q, 20, 20, 20, 2.0) > 0.4), "#f1e4cf", 0.75)

    coat = c.on("coat", "coat") | c.on("cape", "coat") | c.on("torso", "coat") | c.on("sleeves", "coat")
    weave = noise(c.p, 40, 40, 10, 17.0)
    c.brush(coat * ramp(0.5, 0.64, weave), "#7f9a63", 0.3)
    hem = c.on("coat", "ochre") | c.on("cape", "ochre")
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    c.brush(hem & ((ang / math.tau * 34) % 1 < 0.16), "#8d5a26", 0.6)
