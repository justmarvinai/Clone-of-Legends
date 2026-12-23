"""Juno Marrable, the Powder Saint. Signature shape: the brass halo and a rifle taller than she is."""

import math

import numpy as np

from forge.paint import ramp
from forge.rig import Skeleton
from forge.shapes import Model, both, turn

from .juno_moves import clips

PALETTE = {
    "habit": ("#34406f", 0.0),
    "habit_in": ("#1f2543", 0.0),
    "linen": ("#f1e5c9", 0.0),
    "coral": ("#dc5a3e", 0.0),
    "brass": ("#dba33c", 0.6),
    "brass_dark": ("#8d5f25", 0.5),
    "ember": ("#ff8a2a", 1.0),
    "wood": ("#83492a", 0.12),
    "wood_dark": ("#58301d", 0.1),
    "steel": ("#737a8e", 0.5),
    "skin": ("#cf9069", 0.0),
    "leather": ("#5d3c29", 0.1),
    "lead": ("#8a8fa0", 0.45),
}

# The rifle rests beside the body so that neither shades nor hides the other.
RIFLE = np.array([0.0, -1.25, 1.2])


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (0, 0, 1.0)).bone("spine", "hips", (0, 0, 1.12))
    s.bone("chest", "spine", (0, 0, 1.36)).bone("head", "chest", (0.0, 0, 1.72))
    s.bone("halo", "head", (-0.14, 0, 1.95)).bone("veil1", "head", (-0.16, 0, 1.98)).bone("veil2", "veil1", (-0.24, 0, 1.62))
    s.bone("veil3", "veil2", (-0.27, 0, 1.36))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("arm" + side, "chest", (0, 0.23 * y, 1.54)).bone("fore" + side, "arm" + side, (-0.04, 0.45 * y, 1.27))
        s.bone("hand" + side, "fore" + side, (0.1, 0.6 * y, 1.04))
        s.bone("leg" + side, "hips", (0, 0.13 * y, 0.98)).bone("shin" + side, "leg" + side, (0.02, 0.14 * y, 0.54))
        s.bone("foot" + side, "shin" + side, (-0.02, 0.14 * y, 0.12))
    s.bone("skirtF", "hips", (0.1, 0, 1.0)).bone("skirtB", "hips", (-0.1, 0, 1.0)).bone("skirtB2", "skirtB", (-0.34, 0, 0.55))
    s.bone("rifle", "root", RIFLE)
    return s


def build():
    m = Model("juno", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.sockets = {"muzzle": ("rifle", RIFLE + (1.8, 0, 0.0)), "censer": ("rifle", RIFLE + (1.42, 0, 0.12)), "chest": ("chest", (0.2, 0, 1.45))}
    _legs(m)
    _skirt(m)
    _torso(m)
    _arms(m)
    _head(m)
    _halo(m)
    _rifle(m)
    m.decorate = decorate
    return m


def _legs(m):
    boots = m.layer("boots", 520, voxel=0.014, density=0.6)

    def one(y):
        s = "L" if y > 0 else "R"
        boots.limb((0.0, 0.13 * y, 0.8), (0.02, 0.14 * y, 0.54), 0.12, 0.1, "habit_in", "leg" + s)
        boots.limb((0.02, 0.14 * y, 0.54), (-0.02, 0.14 * y, 0.16), 0.1, 0.085, "leather", "shin" + s, k=0.03)
        boots.limb((-0.03, 0.14 * y, 0.1), (0.17, 0.15 * y, 0.085), 0.095, 0.085, "leather", "foot" + s, k=0.05)
        boots.box((0.07, 0.145 * y, 0.03), (0.4, 0.17, 0.06), "wood_dark", "foot" + s, r=0.025)
        boots.box((-0.075, 0.14 * y, 0.045), (0.1, 0.15, 0.1), "wood_dark", "foot" + s, r=0.02)
        boots.ring((0.005, 0.14 * y, 0.43), 0.1, 0.022, "leather", "shin" + s, k=0.02)
        boots.box((0.1, 0.145 * y, 0.17), (0.05, 0.1, 0.07), "brass", "foot" + s, r=0.015)

    both(one)


def _skirt(m):
    skirt = m.layer("skirt", 1250, voxel=0.017, density=0.8)
    outer = [(0.185, 1.13), (0.22, 1.02), (0.31, 0.82), (0.42, 0.5), (0.52, 0.2), (0.545, 0.13)]
    inner = [(0.5, 0.13), (0.38, 0.5), (0.27, 0.82), (0.16, 1.02), (0.1, 1.13)]
    skirt.lathe((0, 0, 0), outer + inner, "habit", "hips", r=0.012, scale=(0.96, 1.0, 1.0))
    skirt.folds((0, 0, 0), 0.036, 11, 1.0, 0.25, phase=0.4)
    # Open in front, so that the stride shows.
    skirt.prism((0.45, 0.0, 0.08), [(-0.28, -0.15), (0.3, -0.24), (0.3, 0.24), (-0.28, 0.15)], 0.9, "coral", r=0.03, k=0.03, op="cut", rot=turn(y=-14))
    # Coral hem and a thin linen line above it.
    skirt.box((0, 0, 0.12), (2, 2, 0.17), "coral", op="paint")
    skirt.box((0, 0, 0.235), (2, 2, 0.022), "linen", op="paint")
    skirt.lathe((0, 0, 0), [(0.47, -1), (0.355, 0.5), (0.245, 0.82), (0.1, 1.05), (0, 1.05), (0, -1)], "habit_in", op="paint", scale=(0.96, 1, 1))

    def weigh(p):
        t = ramp(1.06, 0.2, p[:, 2])
        left = ramp(-0.16, 0.16, p[:, 1])
        front = ramp(-0.22, 0.22, p[:, 0])
        leg = 0.62 * t * (0.35 + 0.65 * front)
        cloth = t - leg
        low = ramp(0.75, 0.25, p[:, 2]) * (1 - front)
        return {
            "hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "skirtF": cloth * front,
            "skirtB": cloth * (1 - front) * (1 - low), "skirtB2": cloth * (1 - front) * low,
        }

    skirt.weigh = weigh

    belt = m.layer("belt", 460, voxel=0.011)
    belt.ring((0, 0, 1.09), 0.205, 0.042, "leather", "hips", tall=1.35)
    belt.ring((0, 0, 1.09), 0.232, 0.012, "brass", "hips", k=0.0, tall=1.0)
    belt.disc((0.235, 0, 1.09), 0.075, 0.05, "brass", "hips", rot=turn(y=90), r=0.02)
    belt.disc((0.255, 0, 1.09), 0.04, 0.05, "coral", "hips", rot=turn(y=90), r=0.02)
    # Powder horn on the left, a rosary of bullets on the right.
    belt.tube([(-0.02, 0.27, 1.02), (0.06, 0.36, 0.93), (0.17, 0.38, 0.91), (0.27, 0.35, 0.97)], [0.03, 0.065, 0.05, 0.022], "linen", "hips")
    belt.ball((-0.03, 0.265, 1.03), 0.042, "brass", "hips")
    belt.ball((0.285, 0.345, 0.985), 0.028, "brass", "hips")
    for i in range(8):
        a = i / 7
        belt.ball((0.12 + 0.12 * math.sin(a * 3.1), -0.24 - 0.09 * math.sin(a * math.pi), 1.05 - 0.34 * math.sin(a * math.pi * 0.62)), 0.027 if i % 3 else 0.034, "lead" if i % 3 else "brass", "skirtF")

    stole = m.layer("stole", 300, voxel=0.011, density=1.1)

    def end(y):
        for i in range(5):
            z = 1.0 - i * 0.13
            x = 0.235 + 0.062 * i + 0.012
            stole.box((x, 0.115 * y, z - 0.06), (0.035, 0.12, 0.17), "coral", ("skirtF"), r=0.014, k=0.03, rot=turn(y=-24))
        stole.box((0.545, 0.115 * y, 0.36), (0.045, 0.13, 0.05), "brass", "skirtF", r=0.012, rot=turn(y=-24))

    both(end)
    stole.weigh = lambda p: {"hips": 1 - ramp(1.06, 0.2, p[:, 2]), "skirtF": 0.4 * ramp(1.06, 0.2, p[:, 2]), "legL": 0.6 * ramp(1.06, 0.2, p[:, 2]) * (p[:, 1] > 0), "legR": 0.6 * ramp(1.06, 0.2, p[:, 2]) * (p[:, 1] <= 0)}


def _torso(m):
    torso = m.layer("torso", 380, voxel=0.015)
    torso.limb((0, 0, 1.08), (0.0, 0, 1.36), 0.175, 0.2, "habit", "spine", bend=("chest", 0.08, 0.28), flat=0.92)
    torso.ball((0.0, 0, 1.45), (0.2, 0.27, 0.19), "habit", "chest", k=0.12)
    torso.limb((0, 0, 1.55), (0.0, 0, 1.74), 0.1, 0.085, "linen", "chest", k=0.05)
    torso.rough(0.006, 7)

    cape = m.layer("capelet", 620, voxel=0.013)
    outer = [(0.1, 1.735), (0.15, 1.7), (0.235, 1.6), (0.3, 1.47), (0.325, 1.37)]
    inner = [(0.29, 1.37), (0.26, 1.47), (0.19, 1.59), (0.08, 1.66)]
    cape.lathe((0, 0, 0), outer + inner, "linen", "chest", r=0.012, scale=(0.86, 1.08, 1))
    cape.folds((0, 0, 0), 0.016, 9, 1.62, 1.36, phase=1.0)
    for i in range(14):
        a = (i + 0.5) / 14 * math.tau
        cape.ball((math.cos(a) * 0.275, math.sin(a) * 0.35, 1.355), 0.05, "linen", "chest", k=0.04)
    cape.box((0, 0, 1.385), (2, 2, 0.02), "coral", op="paint")
    cape.ball((0.225, 0, 1.6), 0.036, "brass", "chest")
    cape.ball((0.268, 0, 1.49), 0.032, "brass", "chest")

    # Bandolier with wooden powder charges, from the right shoulder to the left hip.
    band = m.layer("bandolier", 700, voxel=0.011, density=1.1)
    path = [(-0.1, -0.3, 1.57), (0.13, -0.27, 1.55), (0.29, -0.13, 1.4), (0.3, 0.02, 1.28), (0.24, 0.17, 1.18), (0.05, 0.255, 1.1)]
    band.tube(path, 0.028, "leather", ["chest", "chest", "chest", "spine", "spine"], k=0.02)
    back = [(-0.1, -0.3, 1.57), (-0.27, -0.12, 1.42), (-0.26, 0.08, 1.24), (-0.1, 0.24, 1.12), (0.05, 0.255, 1.1)]
    band.tube(back, 0.026, "leather", ["chest", "chest", "spine", "spine"], k=0.02)
    for i in range(5):
        a = np.array(path[1]) * (1 - i / 4) + np.array(path[4]) * (i / 4)
        a[0] = 0.315 - 0.06 * abs(i - 2) * 0.8 - (0.035 if i == 0 else 0)
        bone = "chest" if i < 3 else "spine"
        band.limb(a + (0, 0, -0.03), a + (0.015, 0, -0.13), 0.04, 0.045, "wood", bone)
        band.disc(a + (0, 0, 0.005), 0.032, 0.05, "brass", bone, r=0.012)


def _arms(m):
    sleeves = m.layer("sleeves", 800, voxel=0.014)

    def one(y):
        s = "L" if y > 0 else "R"
        shoulder, elbow, wrist = np.array([0, 0.23 * y, 1.54]), np.array([-0.04, 0.45 * y, 1.27]), np.array([0.1, 0.6 * y, 1.04])
        sleeves.limb(shoulder, elbow, 0.115, 0.095, "habit", "arm" + s, bend=("fore" + s, 0.27, 0.36))
        axis = (wrist - elbow) / np.linalg.norm(wrist - elbow)
        from forge.shapes import facing

        length = np.linalg.norm(wrist - elbow)
        sleeves.cone(elbow + axis * length * 0.48, length * 0.96, 0.09, 0.165, "habit", "fore" + s, r=0.02, k=0.05, rot=facing(axis), bend=("fore" + s, 0, 1))
        sleeves.cone(elbow + axis * length * 0.95, 0.06, 0.168, 0.176, "linen", "fore" + s, r=0.02, rot=facing(axis))
        sleeves.cone(elbow + axis * length * 0.98, 0.2, 0.1, 0.15, "habit_in", "fore" + s, r=0.01, k=0.015, rot=facing(axis), op="cut")

    both(one)

    hands = m.layer("hands", 520, voxel=0.0095, density=0.9)

    def hand(y):
        s = "L" if y > 0 else "R"
        w = np.array([0.1, 0.6 * y, 1.04])
        hands.limb(w + (-0.05, -0.05 * y, 0.08), w + (0.02, 0.02 * y, -0.03), 0.06, 0.055, "leather", "hand" + s)
        hands.ball(w + (0.055, 0.045 * y, -0.075), (0.062, 0.05, 0.075), "leather", "hand" + s, k=0.03)
        # A loose fist: four fingers wrapped forward, thumb on top.
        for i in range(4):
            z = -0.035 - i * 0.034
            hands.tube([w + (0.095, 0.06 * y, z), w + (0.13, 0.03 * y, z - 0.008), w + (0.112, -0.012 * y, z - 0.012)], 0.0225, "leather", "hand" + s, k=0.012)
        hands.tube([w + (0.04, 0.0, -0.04), w + (0.085, -0.03 * y, -0.015)], [0.03, 0.024], "leather", "hand" + s, k=0.02)

    both(hand)


def _head(m):
    face = m.layer("face", 700, voxel=0.0095, density=2.6)
    face.ball((0.015, 0, 1.955), (0.175, 0.165, 0.2), "skin", "head")
    face.ball((0.075, 0, 1.86), (0.105, 0.105, 0.105), "skin", "head", k=0.09)
    face.ball((0.135, 0, 1.79), (0.045, 0.05, 0.035), "skin", "head", k=0.05)
    # Brow, nose, cheekbones, lips.
    face.limb((0.165, -0.075, 1.985), (0.165, 0.075, 1.985), 0.026, 0.026, "skin", "head", k=0.05)
    face.tube([(0.18, 0, 1.97), (0.202, 0, 1.915), (0.206, 0, 1.893)], [0.014, 0.018, 0.022], "skin", "head", k=0.022)
    both(lambda y: face.ball((0.135, 0.085 * y, 1.895), 0.042, "skin", "head", k=0.05))
    both(lambda y: face.ball((0.196, 0.062 * y, 1.94), 0.036, "none", op="cut", k=0.03))
    both(lambda y: face.ball((0.155, 0.062 * y, 1.94), 0.032, "skin", "head", k=0.008))
    face.ball((0.173, 0, 1.838), (0.022, 0.044, 0.012), "skin", "head", k=0.018)
    face.ball((0.17, 0, 1.819), (0.022, 0.035, 0.012), "skin", "head", k=0.012)

    wimple = m.layer("wimple", 560, voxel=0.012, density=1.4)
    wimple.ball((-0.02, 0, 1.975), (0.21, 0.205, 0.225), "linen", "head")
    wimple.limb((0.03, 0, 1.86), (0.03, 0, 1.7), 0.165, 0.15, "linen", "head", k=0.08, bend=("chest", 0.06, 0.18))
    wimple.ball((0.2, 0, 1.915), (0.16, 0.122, 0.142), "linen", op="cut", k=0.02)
    wimple.ring((0.125, 0, 1.915), 0.132, 0.02, "linen", "head", k=0.03, rot=turn(y=90), tall=1.0)
    wimple.rough(0.004, 9)

    veil = m.layer("veil", 420, voxel=0.014)
    veil.ball((-0.055, 0, 2.005), (0.235, 0.235, 0.24), "habit", "head")
    veil.ball((0.19, 0, 1.93), (0.19, 0.24, 0.26), "habit_in", op="cut", k=0.02)
    veil.ball((-0.03, 0, 1.96), (0.205, 0.205, 0.215), "habit_in", op="cut", k=0.01)
    outer = [(0.05, 2.17), (0.2, 2.08), (0.245, 1.95), (0.27, 1.75), (0.33, 1.52), (0.385, 1.3), (0.43, 1.06)]
    inner = [(0.4, 1.06), (0.35, 1.3), (0.295, 1.52), (0.235, 1.75), (0.2, 1.95), (0.05, 2.12)]
    drape = m.layer("drape", 900, voxel=0.015)
    drape.lathe((-0.02, 0, 0), outer + inner, "habit", "veil1", r=0.008, scale=(1.0, 1.04, 1.0))
    drape.half((-0.09, 0, 1.6), (-1, 0, 0.12), op="cut", k=0.02)
    drape.folds((-0.02, 0, 0), 0.03, 12, 1.9, 1.15, phase=0.3)
    drape.box((-0.3, 0, 1.1), (2, 2, 0.085), "coral", op="paint")
    drape.box((-0.3, 0, 1.165), (2, 2, 0.016), "linen", op="paint")
    drape.lathe((-0.02, 0, 0), [(0.0, 2.1), (0.215, 1.95), (0.25, 1.75), (0.31, 1.52), (0.365, 1.3), (0.414, 1.0), (0, 1.0)], "habit_in", op="paint", scale=(1.0, 1.04, 1.0))

    def weigh(p):
        z = p[:, 2]
        head, one, two = ramp(1.84, 1.98, z), ramp(1.55, 1.75, z), ramp(1.25, 1.48, z)
        return {"head": head, "veil1": (1 - head) * one, "veil2": (1 - one) * two, "veil3": (1 - one) * (1 - two)}

    drape.weigh = weigh


def _halo(m):
    halo = m.layer("halo", 900, voxel=0.0105, density=0.9)
    c = np.array([-0.21, 0, 2.06])
    lean = turn(y=52)
    halo.at(c, lean)
    halo.ring((0, 0, 0), 0.37, 0.036, "brass", "halo", tall=0.75)
    halo.ring((0, 0, 0), 0.285, 0.014, "brass_dark", "halo")
    # Rays, longest on top. In this frame -x points up along the disc.
    for i in range(11):
        a = math.radians(180 + (i - 5) * 24)
        long = 0.26 if i % 2 == 1 else 0.15
        d = np.array([math.cos(a), math.sin(a), 0])
        halo.limb(d * 0.37, d * (0.42 + long), 0.034, 0.009, "brass", "halo", k=0.02)
        if i % 2 == 0:
            halo.ball(d * (0.45 + long), 0.026, "coral", "halo")
    for i in range(16):
        a = math.tau * i / 16
        halo.limb((math.cos(a) * 0.285, math.sin(a) * 0.285, 0), (math.cos(a) * 0.36, math.sin(a) * 0.36, 0), 0.012, 0.012, "brass_dark", "halo")
    halo.at((0, 0, 0))
    halo.tube([(-0.12, 0, 1.9), (-0.19, 0, 1.84), (-0.13, 0, 1.75)], 0.02, "brass_dark", "halo")
    halo.limb((-0.19, 0, 1.84), (-0.02, 0, 1.76), 0.018, 0.018, "brass_dark", "halo")


def _rifle(m):
    along = turn(y=90)
    side = turn(x=90)
    wood = m.layer("stock", 420, voxel=0.011)
    wood.at(RIFLE)
    outline = [(-0.52, -0.19), (-0.5, 0.02), (-0.34, 0.045), (-0.18, 0.055), (-0.06, 0.06), (0.25, 0.045), (0.95, 0.03), (1.02, -0.02), (0.92, -0.055), (0.3, -0.075), (0.05, -0.07), (-0.06, -0.09), (-0.16, -0.085), (-0.34, -0.125)]
    wood.prism((0, 0, 0), outline, 0.105, "wood", "rifle", r=0.028, rot=side)
    wood.ball((-0.34, 0.045, -0.03), (0.13, 0.035, 0.065), "wood", "rifle", k=0.03)
    wood.box((-0.515, 0, -0.085), (0.05, 0.12, 0.25), "brass", "rifle", r=0.018, rot=turn(y=-5))
    wood.limb((0.35, 0, -0.065), (0.88, 0, -0.045), 0.012, 0.012, "wood_dark", "rifle", op="raise", k=0.03)
    both(lambda y: wood.limb((0.1, 0.055 * y, 0.0), (0.86, 0.05 * y, -0.01), 0.01, 0.01, "wood_dark", None, op="cut", k=0.008))

    metal = m.layer("barrel", 1000, voxel=0.0105)
    metal.at(RIFLE)
    metal.cone((0.8, 0, 0.055), 1.72, 0.05, 0.036, "steel", "rifle", rot=along)
    metal.cone((0.06, 0, 0.055), 0.24, 0.06, 0.056, "steel", "rifle", rot=along, r=0.012)
    for x, r in ((0.3, 0.075), (0.62, 0.07), (0.95, 0.066)):
        metal.box((x, 0, 0.0), (0.055, r * 2.05, 0.15), "brass", "rifle", r=0.022)
    metal.box((1.05, 0, 0.11), (0.05, 0.02, 0.05), "brass", "rifle", r=0.008)
    # Lock: plate, pan, cock with a coral flint.
    metal.box((0.0, -0.06, 0.02), (0.26, 0.025, 0.085), "brass", "rifle", r=0.012)
    metal.disc((0.05, -0.08, 0.06), 0.035, 0.05, "brass_dark", "rifle", rot=side)
    metal.tube([(-0.05, -0.08, 0.03), (-0.09, -0.08, 0.1), (-0.05, -0.08, 0.155)], 0.016, "steel", "rifle")
    metal.box((-0.025, -0.08, 0.15), (0.045, 0.03, 0.03), "coral", "rifle", r=0.008)
    metal.ring((-0.02, 0, -0.095), 0.055, 0.011, "brass", "rifle", rot=side)
    # The censer: a pierced brass bulb with embers inside.
    metal.at(RIFLE + (1.42, 0, 0.055))
    metal.ball((0, 0, 0), (0.135, 0.12, 0.12), "brass", "rifle")
    for row, (x, r) in enumerate(((-0.055, 0.105), (0.045, 0.112))):
        for i in range(6):
            a = math.tau * (i + row * 0.5) / 6
            metal.ball((x, math.cos(a) * r, math.sin(a) * r), 0.034, "ember", op="cut", k=0.006)
    metal.ring((-0.005, 0, 0), 0.121, 0.012, "brass_dark", "rifle", rot=along)
    metal.ball((0, 0, 0.14), 0.026, "brass", "rifle")
    metal.cone((0.29, 0, 0), 0.19, 0.045, 0.085, "brass", "rifle", rot=along, r=0.012)
    metal.cone((0.33, 0, 0), 0.2, 0.025, 0.06, "brass_dark", rot=along, op="cut")
    metal.ring((0.38, 0, 0), 0.077, 0.015, "brass", "rifle", rot=along)
    metal.at((0, 0, 0))

    ribbon = m.layer("ribbon", 180, voxel=0.01)
    ribbon.at(RIFLE)
    ribbon.ring((1.13, 0, 0.055), 0.05, 0.02, "coral", "rifle", rot=along, tall=1.6)
    ribbon.tube([(1.13, 0.03, 0.02), (1.1, 0.075, -0.07), (1.05, 0.09, -0.17)], [0.018, 0.026, 0.014], "coral", "rifle")
    ribbon.tube([(1.13, -0.02, 0.02), (1.15, -0.05, -0.08), (1.12, -0.07, -0.2)], [0.018, 0.026, 0.014], "coral", "rifle")
    ribbon.at((0, 0, 0))


def decorate(c):
    """Face paint, trims and embroidery."""
    face = c.on("face")
    y, z = c.p[:, 1], c.p[:, 2]
    ay = np.abs(y)
    front = face & (c.n[:, 0] > 0.1)
    ex, ez = (ay - 0.063) / 0.034, (z - 1.94) / 0.017
    lid = ex**2 + (ez * (1 + 0.35 * ex)) ** 2
    c.brush(front & (lid < 1.0), "#f6efe2")
    iris = ((ay - 0.061) / 0.0135) ** 2 + ((z - 1.941) / 0.0155) ** 2
    c.brush(front & (lid < 1.0) & (iris < 1), "#2f4a7a")
    c.brush(front & (lid < 1.0) & (iris < 0.3), "#0f1426")
    c.brush(front & (np.hypot(ay - 0.057, z - 1.947) < 0.0035), "#ffffff")
    c.brush(front * ramp(0.35, 0.0, np.abs(lid - 1.1)) * (ez > -0.2), "#2b1a1c", 0.9)
    # Straight, slightly angry brows.
    bz = 1.978 + (ay - 0.06) * 0.32
    c.brush(front * ramp(0.0105, 0.006, np.abs(z - bz)) * ramp(0.018, 0.028, ay) * ramp(0.112, 0.095, ay), "#4a2c22", 0.95)
    c.brush(front * ramp(0.05, 0.015, np.hypot(ay - 0.088, z - 1.888)), "#d9674c", 0.35)
    c.brush(front * ramp(1.0, 0.5, (y / 0.043) ** 2 + ((z - 1.829) / 0.02) ** 2), "#a9483c", 0.75)
    c.brush(front * ramp(0.0045, 0.002, np.abs(z - 1.8285)) * (ay < 0.04), "#5e2422", 0.8)
    # Powder smudge under the left eye.
    c.brush(front * ramp(1.0, 0.2, ((y - 0.1) / 0.035) ** 2 + ((z - 1.89 + (y - 0.1) * 0.6) / 0.016) ** 2), "#3a3436", 0.55)

    # Brass suns embroidered above the hem.
    skirt = c.on("skirt", "habit")
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    cell = (ang / math.tau * 14) % 1 - 0.5
    u, v = cell * math.tau / 14 * 0.5, z - 0.34
    r = np.hypot(u, v)
    rays = 0.032 + 0.018 * np.cos(np.arctan2(v, u) * 8)
    c.brush(skirt & (r < rays) & (r > 0.016), "#e0b04e", 0.9, 0.3)

    stole = c.on("stole", "coral")
    zz = (z / 0.13) % 1
    cross = (np.abs(ay - 0.115) < 0.011) & (np.abs(zz - 0.5) < 0.32) | (np.abs(zz - 0.58) < 0.08) & (np.abs(ay - 0.115) < 0.032)
    c.brush(stole & cross, "#f3d58a", 0.9, 0.3)
    c.brush(stole & (np.abs(np.abs(ay - 0.115) - 0.052) < 0.006), "#f3d58a", 0.8)
