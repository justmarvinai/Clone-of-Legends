"""Bastian Crook, Shepherd of Stones. Signature shape: an iron crook taller than he is, and a whole flock's worth of wool on his shoulders."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person, face, paint_face
from forge.shapes import Model, both, facing, turn

from .bastian_moves import SIZE, clips

PALETTE = {
    "wool": ("#f3ead6", 0.0),
    "wool_dark": ("#c9b797", 0.0),
    "coat": ("#46608a", 0.0),
    "coat_dark": ("#2b3a5e", 0.0),
    "heather": ("#c2528f", 0.0),
    "skin": ("#b9785a", 0.0),
    "beard": ("#a9adb8", 0.0),
    "leather": ("#7a4b2f", 0.08),
    "dark": ("#3b2a2c", 0.05),
    "iron": ("#5d6478", 0.55),
    "brass": ("#d9a441", 0.6),
    "quartz": ("#ff6fb0", 1.0),
    "stone": ("#9a9cab", 0.05),
}

BODY = Person(
    hips=(0, 0, 1.18), spine=(0, 0, 1.32), chest=(0.0, 0, 1.58), head=(0.05, 0, 1.97), shoulder=(0.02, 0.26, 1.8),
    elbow=(-0.04, 0.51, 1.48), wrist=(0.1, 0.65, 1.19), hip=(0, 0.13, 1.16), knee=(0.03, 0.155, 0.65), ankle=(-0.02, 0.155, 0.13),
)
SKULL = np.array([0.085, 0, 2.2])
# The crook stands beside him, the hook looks ahead.
STAFF = np.array([0.0, -1.25, 1.45])
FOOT, NECK = -1.42, 1.02


def skeleton():
    s = BODY.skeleton()
    s.bone("cloakB", "chest", (-0.24, 0, 1.68)).bone("cloakB2", "cloakB", (-0.4, 0, 1.26))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("cloak" + side, "chest", (-0.05, 0.36 * y, 1.62))
    s.bone("skirtF", "hips", (0.12, 0, 1.12)).bone("skirtB", "hips", (-0.14, 0, 1.12))
    s.bone("scarf", "chest", (0.16, 0.1, 1.78)).bone("hood", "head", (-0.14, 0, 2.3))
    s.bone("crook", "root", STAFF).bone("shard", "crook", STAFF + (0.16, 0, 1.3))
    return s


def build():
    m = Model("bastian", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.extent = 2.0
    m.sockets = {"muzzle": ("crook", STAFF + (0.2, 0, 1.35)), "chest": ("chest", (0.25, 0, 1.6)), "shard": ("shard", STAFF + (0.16, 0, 1.14)), "foot": ("crook", STAFF + (0, 0, FOOT))}
    _legs(m)
    _coat(m)
    _belt(m)
    _mantle(m)
    _arms(m)
    _head(m)
    _hood(m)
    _crook(m)
    m.decorate = decorate
    return m


def _legs(m):
    legs = m.layer("legs", 760, voxel=0.0145, density=0.75)

    def one(y):
        s = "L" if y > 0 else "R"
        hip, knee, ankle = (BODY.at(j, y) for j in ("hip", "knee", "ankle"))
        legs.limb(hip + (0, 0, -0.05), knee, 0.125, 0.095, "dark", "leg" + s)
        legs.limb(knee, ankle + (0, 0, 0.06), 0.092, 0.07, "wool_dark", "shin" + s, k=0.02)
        legs.ball(knee + (0.05, 0, 0.01), (0.07, 0.085, 0.095), "leather", "shin" + s, k=0.012)
        # Gaiters bound with straps: he has walked through more snow than others have seen.
        for i, z in enumerate((0.44, 0.34, 0.24)):
            c = knee + (ankle - knee) * ((knee[2] - z) / (knee[2] - ankle[2]))
            legs.ring(c, 0.088 - 0.006 * i, 0.017, "leather", "shin" + s, rot=turn(x=(9 if i % 2 else -9) * y, y=6))
        legs.limb(ankle + (-0.05, 0, -0.05), ankle + (0.16, 0, -0.065), 0.088, 0.078, "leather", "foot" + s, k=0.03)
        legs.cone(ankle + (-0.02, 0, 0.05), 0.13, 0.092, 0.1, "leather", "foot" + s, r=0.02, k=0.03)
        legs.box(ankle + (0.055, 0, -0.112), (0.34, 0.185, 0.045), "iron", "foot" + s, r=0.018)
        legs.half(ankle + (0, 0, -0.13), (0, 0, 1), op="cut")

    both(one)


def _coat(m):
    torso = m.layer("torso", 460, voxel=0.0165)
    torso.limb((0, 0, 1.26), (0, 0, 1.55), 0.19, 0.205, "coat", "spine", bend=("chest", 0.12, 0.3))
    torso.ball((0.0, 0, 1.68), (0.2, 0.28, 0.2), "coat", "chest", k=0.1)
    skirt = m.layer("skirt", 900, voxel=0.0165, density=0.8)
    outer = [(0.21, 1.32), (0.225, 1.2), (0.3, 0.96), (0.365, 0.72), (0.385, 0.58)]
    inner = [(0.345, 0.58), (0.33, 0.72), (0.265, 0.96), (0.19, 1.2), (0.17, 1.32)]
    skirt.lathe((0, 0, 0), outer + inner, "coat", "hips", r=0.01, scale=(0.95, 1.05, 1))
    skirt.folds((0, 0, 0), 0.022, 9, 1.15, 0.6, phase=0.4)
    # Open in front, so that he can take long steps.
    skirt.prism((0.3, 0, 0.98), [(-0.6, -0.17), (0.26, -0.015), (0.26, 0.015), (-0.6, 0.17)], 0.6, "coat_dark", r=0.01, k=0.012, op="cut", rot=facing((1, 0, 0)))
    skirt.lathe((0, 0, 0), [(0, 0.5), (0.362, 0.57), (0.345, 0.72), (0.28, 0.96), (0.206, 1.2), (0, 1.26)], "coat_dark", op="paint", scale=(0.95, 1.05, 1))

    def weigh(p):
        t = ramp(1.16, 0.68, p[:, 2])
        left, front = ramp(-0.15, 0.15, p[:, 1]), ramp(-0.12, 0.16, p[:, 0])
        leg = 0.72 * t * ramp(0.03, 0.2, np.abs(p[:, 1]))
        cloth = t - leg
        return {"hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "skirtF": cloth * front, "skirtB": cloth * (1 - front)}

    skirt.weigh = weigh


def _belt(m):
    belt = m.layer("belt", 620, voxel=0.0125, density=0.9)
    belt.lathe((0, 0, 1.24), [(0.16, -0.05), (0.236, -0.045), (0.236, 0.045), (0.16, 0.05)], "leather", "hips", r=0.012, scale=(0.95, 1.05, 1))
    belt.box((0.225, 0, 1.24), (0.05, 0.12, 0.11), "brass", "hips", r=0.018)
    belt.box((0.245, 0, 1.24), (0.03, 0.062, 0.052), "dark", "hips", r=0.01)
    # Shears for a flock that never needs them. He is attached to them.
    c = np.array([0.1, 0.27, 1.06])
    for q in (1, -1):
        belt.prism(c + (0.028 * q, 0.012, -0.11), [(0.12, -0.024), (0.12, 0.024), (-0.13, 0.02 * q)], 0.018, "iron", "hips", r=0.004, rot=facing((0, 1, 0)))
        belt.tube([c + (0.026 * q, 0.01, 0.0), c + (0.052 * q, 0.01, 0.07), c + (0.0, 0.01, 0.135)], 0.015, "iron", "hips")
    # A bag with salt for the sheep. Stones like salt.
    b = np.array([0.02, -0.3, 1.08])
    belt.ball(b, (0.11, 0.075, 0.12), "leather", "hips")
    belt.prism(b + (0.01, -0.05, 0.05), [(-0.09, 0.0), (0.05, -0.105), (0.05, 0.105)], 0.045, "dark", "hips", r=0.012, rot=facing((0.1, -1, 0.15)))
    belt.ball(b + (0.012, -0.085, -0.005), 0.02, "brass", "hips")


def _mantle(m):
    """A whole fleece, worn as it came."""
    wool = m.layer("wool", 2300, voxel=0.0185, density=0.95)
    wool.lathe((-0.02, 0, 0), [(0.1, 1.95), (0.24, 1.9), (0.37, 1.76), (0.42, 1.56), (0.46, 1.3), (0.485, 1.06), (0.43, 1.05), (0.4, 1.3), (0.36, 1.55), (0.3, 1.72), (0.16, 1.84)], "wool", "chest", r=0.01, scale=(0.86, 1.04, 1))
    rng = np.random.default_rng(3)
    for z, rx, ry, n, size, shift in ((1.92, 0.21, 0.23, 9, 0.095, 0.0), (1.8, 0.32, 0.36, 13, 0.11, 0.5), (1.64, 0.375, 0.43, 14, 0.115, 0.0), (1.47, 0.4, 0.46, 15, 0.115, 0.5), (1.29, 0.425, 0.485, 15, 0.115, 0.0), (1.12, 0.44, 0.505, 16, 0.105, 0.5)):
        for i in range(n):
            a = math.tau * (i + shift) / n + rng.normal(0, 0.05)
            r = size * (1 + rng.normal(0, 0.1))
            wool.ball((-0.02 + math.cos(a) * rx, math.sin(a) * ry, z + rng.normal(0, 0.018)), (r, r, r * 0.95), "wool", "chest", k=0.04)
    wool.rough(0.02, 15)
    # Open in front, wider toward the ground, and cut away over the arms.
    wool.prism((0.45, 0, 1.45), [(-0.6, -0.52), (0.1, -0.2), (0.38, -0.075), (0.38, 0.075), (0.1, 0.2), (-0.6, 0.52)], 0.75, "wool_dark", r=0.02, k=0.03, op="cut", rot=facing((1, 0, 0)))

    def weigh(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        low = ramp(1.72, 1.42, z)
        back = ramp(0.02, -0.22, x)
        arm = 0.62 * ramp(0.24, 0.42, np.abs(y)) * ramp(1.42, 1.66, z) * ramp(1.98, 1.84, z)
        left = (y > 0) * 1.0
        tail = low * back
        deep = tail * ramp(1.4, 1.14, z)
        side = low * (1 - back)
        rest = np.clip(1 - arm - tail - side, 0, 1)
        return {"chest": rest, "armL": arm * left, "armR": arm * (1 - left), "cloakB": tail - deep, "cloakB2": deep, "cloakL": side * left, "cloakR": side * (1 - left)}

    wool.weigh = weigh
    # The fleece is closed with a stone that glows from inside.
    clasp = m.layer("clasp", 420, voxel=0.0135, density=0.9)
    clasp.ball((0.27, 0, 1.77), (0.05, 0.085, 0.08), "stone", "chest")
    clasp.rough(0.006, 20)
    clasp.ball((0.31, 0.005, 1.77), (0.026, 0.03, 0.042), "quartz", "chest")
    # Scarf the colour of the hills in August.
    clasp.tube([(0.2, -0.13, 1.9), (0.24, 0.02, 1.86), (0.16, 0.17, 1.92)], 0.055, "heather", "chest", k=0.03)
    clasp.tube([(0.22, 0.1, 1.86), (0.29, 0.14, 1.72), (0.3, 0.16, 1.5)], [0.05, 0.062, 0.07], "heather", "scarf", k=0.03)


def _arms(m):
    sleeves = m.layer("sleeves", 640, voxel=0.0135, density=0.8)
    hands = m.layer("hands", 700, voxel=0.0105, density=0.9)

    def one(y):
        s = "L" if y > 0 else "R"
        shoulder, elbow = BODY.at("shoulder", y), BODY.at("elbow", y)
        elbow, axis, length = BODY.forearm(y)
        sleeves.limb(shoulder, elbow, 0.115, 0.095, "coat", "arm" + s, bend=("fore" + s, 0.3, 0.4))
        sleeves.limb(elbow, elbow + axis * length * 0.45, 0.095, 0.098, "coat", "fore" + s, k=0.02)
        sleeves.cone(elbow + axis * length * 0.68, length * 0.52, 0.08, 0.094, "leather", "fore" + s, r=0.016, rot=facing(axis))
        sleeves.ring(elbow + axis * length * 0.44, 0.09, 0.03, "wool", "fore" + s, rot=facing(axis))
        for k in (0.6, 0.8):
            sleeves.ring(elbow + axis * length * k, 0.088, 0.012, "dark", "fore" + s, rot=facing(axis))
        BODY.fist(hands, y, "skin", SIZE)

    both(one)


def _head(m):
    head = m.layer("face", 760, voxel=0.0102, density=2.2)
    size = 1.12
    face(head, SKULL, "skin", size=size, jaw=1.0, nose=1.35, cheeks=0.95)
    head.limb((0.0, 0, 1.8), (0.06, 0, 2.06), 0.09, 0.085, "skin", "head", k=0.02)
    beard = m.layer("beard", 460, voxel=0.0118, density=1.1)
    # Trimmed with the shears, without a mirror.
    beard.tube([SKULL + (0.05, -0.165, -0.06), SKULL + (0.115, -0.115, -0.175), SKULL + (0.15, 0, -0.225), SKULL + (0.115, 0.115, -0.175), SKULL + (0.05, 0.165, -0.06)], [0.045, 0.062, 0.075, 0.062, 0.045], "beard", "head", k=0.03)
    beard.limb(SKULL + (0.16, 0, -0.22), SKULL + (0.17, 0, -0.33), 0.07, 0.022, "beard", "head", k=0.04)
    both(lambda y: beard.tube([SKULL + (0.21, 0.015 * y, -0.095), SKULL + (0.195, 0.07 * y, -0.115), SKULL + (0.15, 0.115 * y, -0.155)], [0.026, 0.03, 0.012], "beard", "head", k=0.012))
    both(lambda y: beard.tube([SKULL + (0.19, 0.03 * y, 0.052), SKULL + (0.185, 0.085 * y, 0.075), SKULL + (0.14, 0.14 * y, 0.06)], [0.02, 0.026, 0.008], "beard", "head", k=0.01))


def _hood(m):
    hood = m.layer("hood", 820, voxel=0.0145, density=0.95)
    c = SKULL + (-0.045, 0, 0.02)
    hood.ball(c, (0.255, 0.24, 0.265), "coat_dark", "head")
    hood.tube([c + (-0.05, 0, 0.12), c + (-0.2, 0.0, 0.17), c + (-0.33, 0, 0.1), c + (-0.4, 0, -0.03)], [0.19, 0.145, 0.085, 0.03], "coat_dark", ["head", "hood", "hood"], k=0.07)
    hood.cone((-0.0, 0, 1.96), 0.2, 0.25, 0.2, "coat_dark", "head", r=0.03, k=0.08, bend=("chest", -0.1, 0.02))
    # The opening is cut as a tunnel, so the face stays free seen from above.
    hood.ball(c + (0.19, 0, -0.045), (0.24, 0.182, 0.225), "coat_dark", op="cut", k=0.02)
    hood.half(c + (0.13, 0, 0), (-1, 0, 0.35), op="cut", k=0.012)
    hood.half((0, 0, 1.9), (0, 0, 1), op="cut")
    # Three sprigs of heather behind the seam. One for each of the first sheep.
    sprig = m.layer("sprig", 300, voxel=0.0115, density=0.8, hidden=False)
    for i, (dy, lean) in enumerate(((0.0, 0.05), (0.03, 0.12), (-0.045, -0.06))):
        a = SKULL + (0.0, 0.2, 0.09)
        b = a + (-0.05 - 0.05 * i, 0.045 + dy, 0.12 - 0.015 * i)
        sprig.limb(a, b, 0.011, 0.009, "leather", "head")
        for k in range(4):
            q = a + (b - a) * (0.5 + 0.19 * k)
            sprig.ball(q + (0, lean * 0.1 * (-1) ** k, 0), 0.027 - 0.003 * k, "heather", "head")


def _crook(m):
    iron = m.layer("crook", 1050, voxel=0.0125, density=0.8)
    iron.at(STAFF)
    iron.limb((0, 0, FOOT + 0.05), (0, 0, NECK), 0.036, 0.042, "iron", "crook")
    iron.cone((0, 0, FOOT + 0.07), 0.16, 0.016, 0.052, "iron", "crook", r=0.008)
    # The hook: one and a quarter turns, forged in one heat, flat like a horn.
    pts, radii = [], []
    for i in range(16):
        k = i / 15
        a = math.radians(180 - 430 * k)
        r = 0.33 - 0.17 * k
        pts.append((0.31 + r * math.cos(a) - 0.0, 0, NECK + 0.12 + r * math.sin(a) * 1.05))
        radii.append(0.048 - 0.024 * k)
    iron.tube([(0, 0, NECK - 0.05), *pts], [0.044, *radii], "iron", "crook", k=0.02)
    iron.ball(pts[-1], 0.045, "iron", "crook", k=0.01)
    iron.ring((0, 0, NECK - 0.08), 0.046, 0.022, "brass", "crook", tall=1.8)
    iron.ring((0, 0, -0.32), 0.04, 0.018, "brass", "crook", tall=1.6)
    for i in range(6):
        iron.ring((0, 0, -0.22 + i * 0.075), 0.036, 0.021, "leather", "crook", rot=turn(x=14 * (-1) ** i))
    iron.at()
    shard = m.layer("shard", 260, voxel=0.0115, density=1.2)
    shard.at(STAFF + (0.31, 0, NECK + 0.12))
    shard.limb((0, 0, 0.0), (0, 0, 0.115), 0.055, 0.008, "quartz", "crook")
    shard.limb((0, 0, 0.0), (0, 0, -0.115), 0.055, 0.008, "quartz", "crook")
    shard.at()


def decorate(c):
    front, ay, y, z = paint_face(c, "face", SKULL, iris="#5a7f9c", brow="#8d919d", lips="#8f5645", blush="#c2553f", size=1.12, anger=0.18, squint=0.72, brow_wide=0.004)
    # Weather has written on him: fine lines beside the eyes, a red nose.
    c.brush(front * (np.abs(((ay - 0.095) + (z - 1.94) * 0.0) / 0.03) < 1) * ramp(0.2, 0.08, np.abs((((z - 1.94) / (0.4 + 8 * np.abs(ay - 0.09))) / 0.02) % 1 - 0.5)), "#8a5140", 0.4)
    wool = c.on("wool")
    curl = noise(c.p, 17, 17, 17, 3.0)
    c.brush(wool * ramp(0.5, 0.36, curl), "#d8c5a0", 0.75)
    c.brush(wool * ramp(0.6, 0.74, curl), "#fffdf4", 0.8)
    c.brush(wool * ramp(1.3, 1.02, c.p[:, 2] + 0.1 * noise(c.p, 8, 8, 8, 9.0)), "#b79f7c", 0.5)
    for name in ("torso", "skirt", "sleeves", "hood"):
        for color, light in (("coat", "#6d89b4"), ("coat_dark", "#3f527d")):
            cloth = c.on(name, color)
            weave = noise(c.p, 40, 40, 8, 5.0)
            c.brush(cloth * ramp(0.5, 0.66, weave), light, 0.35)
    skirt = c.on("skirt", "coat")
    h = c.p[:, 2]
    c.brush(skirt * ramp(0.022, 0.015, np.abs(h - 0.66)), "#c2528f", 0.85)
    c.brush(skirt * ramp(0.008, 0.005, np.abs(h - 0.71)), "#f3ead6", 0.8)
    c.brush(skirt * ramp(0.66, 0.6, h + 0.03 * noise(c.p, 12, 12, 3, 8.0)), "#5b5146", 0.45)
    hood = c.on("hood", "coat_dark")
    rim = np.abs(((c.p - SKULL) @ np.array([-1, 0, 0.35])) + 0.085)
    c.brush(hood * ramp(0.035, 0.02, rim), "#c2528f", 0.75)
    gaiter = c.on("legs", "wool_dark")
    c.brush(gaiter * ramp(0.24, 0.12, np.abs(((h + 0.1 * c.p[:, 0]) / 0.05) % 1 - 0.5)), "#8d7a5c", 0.5)
    iron = c.on("crook", "iron")
    c.brush(iron * ramp(0.52, 0.68, noise(c.p, 14, 14, 14, 7.0)), "#8b94a8", 0.6, shine=0.65)
    c.brush(iron * ramp(0.6, 0.72, noise(c.p, 9, 9, 9, 27.0)), "#8a5a44", 0.45, shine=0.3)
    beard = c.on("beard", "beard")
    c.brush(beard * ramp(0.5, 0.65, noise(c.p, 45, 45, 8, 6.0)), "#d9dce4", 0.65)
    rock = c.on("clasp", "stone")
    c.brush(rock * ramp(0.52, 0.64, noise(c.p, 20, 20, 20, 2.0)), "#6f9a58", 0.6)
