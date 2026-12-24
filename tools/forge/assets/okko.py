"""Okko Brandt, the Riveter. Signature shape: a copper boiler with a chimney on a back as wide as a door, and a gun like a machine."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person, face, paint_face
from forge.shapes import Model, both, facing, turn

from .okko_moves import FRONT, REAR, clips

PALETTE = {
    "shirt": ("#2f8d92", 0.0),
    "shirt_dark": ("#1d5560", 0.0),
    "trousers": ("#39425e", 0.0),
    "leather": ("#a8622f", 0.06),
    "leather_dark": ("#5c3524", 0.08),
    "skin": ("#8f5b3d", 0.0),
    "cap": ("#e3aa3c", 0.0),
    "red": ("#e2452f", 0.0),
    "copper": ("#d9753c", 0.6),
    "copper_dark": ("#8a4527", 0.5),
    "iron": ("#59606f", 0.45),
    "steel": ("#b9c2d2", 0.6),
    "brass": ("#e0ac48", 0.6),
    "glow": ("#ff9a35", 1.0),
    "glass": ("#ffd98a", 0.75),
    "white": ("#f4ead6", 0.1),
}

BODY = Person(
    hips=(0, 0, 0.9), spine=(0, 0, 1.04), chest=(0, 0, 1.36), head=(0.1, 0, 1.76), shoulder=(0, 0.37, 1.58),
    elbow=(-0.05, 0.64, 1.25), wrist=(0.1, 0.79, 0.97), hip=(0, 0.18, 0.88), knee=(0.03, 0.2, 0.5), ankle=(-0.02, 0.2, 0.13),
)
SKULL = np.array([0.14, 0, 1.97])
# The mask turns around this axis. It rests pushed up on the forehead.
HINGE = SKULL + (0.0, 0, 0.06)
GUN = np.array([0.0, -1.35, 1.15])
TANK = np.array([-0.47, 0, 1.5])
# Where the hose leaves the boiler and where it reaches the gun.
HOSE = (np.array([-0.4, -0.34, 1.2]), np.array([-0.3, -0.85, 0.7]), GUN + (-0.5, 0, 0.03))


def skeleton():
    s = BODY.skeleton()
    s.bone("apron", "hips", (0.24, 0, 0.9)).bone("apron2", "apron", (0.32, 0, 0.62))
    s.bone("mask", "head", HINGE)
    s.bone("tank", "chest", (-0.24, 0, 1.4)).bone("lid", "tank", TANK + (0.0, 0.17, 1.0)).bone("needle", "tank", TANK + (0.1, 0.33, 0.12))
    s.bone("hose", "root", HOSE[1])
    s.bone("gun", "root", GUN).bone("slide", "gun", GUN + (0.5, 0, 0)).bone("drum", "gun", GUN + (0.05, 0, 0.13))
    return s


def build():
    m = Model("okko", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.extent = 2.4
    m.sockets = {"muzzle": ("slide", GUN + (0.98, 0, 0)), "chest": ("chest", (0.3, 0, 1.45)), "stack": ("tank", TANK + (0.0, 0.17, 1.1)), "gauge": ("tank", TANK + (0.1, 0.4, 0.12)), "magazine": ("drum", GUN + (0.05, 0, 0.2))}
    _legs(m)
    _apron(m)
    _torso(m)
    _arms(m)
    _head(m)
    _boiler(m)
    _hose(m)
    _gun(m)
    m.decorate = decorate
    return m


def _legs(m):
    boots = m.layer("boots", 700, voxel=0.016, density=0.6)

    def one(y):
        s = "L" if y > 0 else "R"
        hip, knee, ankle = (BODY.at(j, y) for j in ("hip", "knee", "ankle"))
        boots.limb(hip + (0, 0, -0.08), knee, 0.175, 0.15, "trousers", "leg" + s)
        boots.limb(knee, ankle + (0, 0, 0.14), 0.155, 0.135, "trousers", "shin" + s, k=0.03)
        boots.cone(ankle + (0.01, 0, 0.15), 0.12, 0.135, 0.155, "leather_dark", "shin" + s, r=0.035, k=0.012)
        boots.limb(ankle + (0, 0, 0.1), ankle + (0, 0, -0.02), 0.115, 0.115, "leather_dark", "shin" + s, k=0.02)
        boots.limb(ankle + (-0.02, 0, -0.03), ankle + (0.2, 0.015 * y, -0.03), 0.118, 0.115, "leather_dark", "foot" + s, k=0.06)
        boots.box(ankle + (0.1, 0.01 * y, -0.105), (0.5, 0.26, 0.06), "iron", "foot" + s, r=0.025)
        # Steel over the toes: things fall down in a shipyard.
        boots.ball(ankle + (0.23, 0.015 * y, -0.03), (0.13, 0.128, 0.105), "iron", "foot" + s, k=0.006)
        boots.box(ankle + (0.12, 0.0, 0.07), (0.05, 0.16, 0.05), "brass", "foot" + s, r=0.015, rot=turn(y=-25))

    both(one)


def _apron(m):
    apron = m.layer("apron", 720, voxel=0.0165, density=0.85)
    outer = [(0.36, 1.32), (0.4, 1.12), (0.42, 0.92), (0.45, 0.66), (0.47, 0.42)]
    inner = [(0.43, 0.42), (0.41, 0.66), (0.38, 0.92), (0.36, 1.12), (0.32, 1.32)]
    apron.lathe((0, 0, 0), outer + inner, "leather", "hips", r=0.012, scale=(1.0, 0.97, 1))
    # Only the front and the sides are covered, the seat of the trousers stays free.
    apron.half((-0.02, 0, 0), (1, 0, 0), k=0.02)
    apron.box((0, 0, 0.445), (2, 2, 0.06), "leather_dark", op="paint")
    apron.box((0.42, 0.0, 0.82), (0.14, 0.34, 0.2), "leather", "apron", r=0.02, k=0.02, rot=turn(y=4))
    for i, y in enumerate((-0.09, 0.02, 0.11)):
        apron.limb((0.5, y, 0.86), (0.49, y - 0.01, 1.0 + 0.03 * (i % 2)), 0.021, 0.021, "steel" if i != 1 else "brass", "apron")
        apron.ball((0.49, y - 0.01, 1.01 + 0.03 * (i % 2)), 0.034, "steel" if i != 1 else "brass", "apron")

    def weigh(p):
        t = ramp(0.95, 0.5, p[:, 2])
        left = ramp(-0.22, 0.22, p[:, 1])
        middle = ramp(0.36, 0.05, np.abs(p[:, 1]))
        leg = t * (1 - 0.6 * middle)
        cloth = t - leg
        low = ramp(0.7, 0.45, p[:, 2])
        return {"hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "apron": cloth * (1 - low), "apron2": cloth * low}

    apron.weigh = weigh
    belt = m.layer("belt", 420, voxel=0.0135)
    belt.lathe((0, 0, 1.04), [(0.33, -0.06), (0.435, -0.055), (0.435, 0.055), (0.33, 0.06)], "leather_dark", "hips", r=0.015, scale=(0.98, 0.96, 1))
    belt.box((0.42, 0, 1.04), (0.06, 0.2, 0.16), "brass", "hips", r=0.03)
    belt.box((0.445, 0, 1.04), (0.05, 0.11, 0.08), "leather_dark", "hips", r=0.015)
    # A pouch full of rivets and a hammer that nobody has asked for in years.
    belt.ball((0.06, 0.42, 0.94), (0.14, 0.1, 0.13), "leather", "hips", k=0.02)
    for x, z in ((0.0, 1.05), (0.07, 1.07), (0.13, 1.045)):
        belt.ball((x, 0.44, z), 0.034, "steel", "hips")
    belt.limb((-0.05, -0.42, 1.06), (-0.12, -0.46, 0.66), 0.022, 0.026, "leather", "hips")
    belt.box((-0.04, -0.43, 1.09), (0.22, 0.09, 0.09), "iron", "hips", r=0.02, rot=turn(y=-10))


def _torso(m):
    torso = m.layer("torso", 860, voxel=0.0175)
    torso.ball((0.06, 0, 1.13), (0.35, 0.36, 0.27), "shirt", "spine")
    torso.limb((0, 0, 1.0), (0, 0, 1.36), 0.3, 0.34, "shirt", "spine", bend=("chest", 0.08, 0.3), k=0.08)
    torso.ball((0.04, 0, 1.46), (0.335, 0.42, 0.29), "shirt", "chest", k=0.12)
    both(lambda y: torso.ball((0.2, 0.17 * y, 1.5), (0.17, 0.2, 0.17), "shirt", "chest", k=0.09))
    torso.limb((0.04, 0, 1.64), (0.1, 0, 1.8), 0.17, 0.13, "skin", "chest", k=0.04)
    torso.rough(0.006, 5)
    # The bib of the apron with a big patch.
    bib = m.layer("bib", 520, voxel=0.0145)
    bib.ball((0.06, 0, 1.13), (0.385, 0.38, 0.3), "leather", "spine")
    bib.ball((0.045, 0, 1.43), (0.37, 0.44, 0.31), "leather", "chest", k=0.1)
    both(lambda y: bib.ball((0.2, 0.17 * y, 1.5), (0.195, 0.2, 0.17), "leather", "chest", k=0.09))
    bib.prism((0.4, 0, 1.33), [(-0.4, -0.36), (0.06, -0.31), (0.26, -0.2), (0.29, 0), (0.26, 0.2), (0.06, 0.31), (-0.4, 0.36)], 0.62, "leather", op="keep", r=0.02, k=0.01, rot=facing((1, 0, 0)))
    bib.box((0.43, -0.09, 1.5), (0.09, 0.16, 0.14), "leather_dark", "chest", r=0.02, k=0.006, rot=turn(y=-14, x=8))
    straps = m.layer("straps", 620, voxel=0.013)

    def strap(y):
        straps.tube([(0.36, 0.2 * y, 1.56), (0.27, 0.25 * y, 1.72), (0.02, 0.27 * y, 1.84), (-0.26, 0.24 * y, 1.72)], 0.038, "leather_dark", "chest", k=0.02)
        straps.box((0.385, 0.2 * y, 1.55), (0.06, 0.12, 0.12), "brass", "chest", r=0.02, rot=turn(y=-24))
        straps.ball((0.405, 0.2 * y, 1.55), 0.032, "leather_dark", "chest")

    both(strap)
    # A red kerchief would be somebody else's: his is a towel, white once.
    straps.ring((0.07, 0, 1.75), 0.165, 0.05, "white", "chest", k=0.02, rot=turn(y=14), tall=0.8)
    straps.box((0.29, 0.13, 1.63), (0.045, 0.1, 0.24), "white", "chest", r=0.018, k=0.02, rot=turn(y=-16, x=8))


def _arms(m):
    arms = m.layer("arms", 900, voxel=0.0155)
    gloves = m.layer("gloves", 760, voxel=0.0115, density=0.85)

    def one(y):
        s = "L" if y > 0 else "R"
        shoulder, elbow = BODY.at("shoulder", y), BODY.at("elbow", y)
        elbow, axis, length = BODY.forearm(y)
        frame = facing(axis)
        arms.ball(shoulder + (0, 0.02 * y, 0.0), (0.185, 0.17, 0.18), "shirt", "arm" + s)
        arms.limb(shoulder, elbow, 0.17, 0.125, "shirt", "arm" + s, k=0.04, bend=("fore" + s, 0.36, 0.46))
        # Sleeves rolled up over arms that have lifted ships.
        upper = (elbow - shoulder) / np.linalg.norm(elbow - shoulder)
        arms.cone(elbow - upper * 0.06, 0.12, 0.155, 0.15, "shirt_dark", "arm" + s, r=0.035, k=0.012, rot=facing(upper))
        arms.limb(elbow + axis * 0.02, elbow + axis * length * 0.5, 0.115, 0.135, "skin", "fore" + s, k=0.02)
        arms.limb(elbow + axis * length * 0.5, elbow + axis * length * 0.95, 0.135, 0.09, "skin", "fore" + s, k=0.02)
        arms.rough(0.004, 7)
        gloves.cone(elbow + axis * length * 0.86, 0.15, 0.1, 0.14, "leather", "hand" + s, r=0.03, rot=facing(-axis))
        gloves.cone(elbow + axis * length * 0.71, 0.035, 0.145, 0.15, "leather_dark", "hand" + s, r=0.014, rot=frame)
        BODY.fist(gloves, y, "leather", 1.34, finger=0.025)

    both(one)


def _head(m):
    head = m.layer("face", 760, voxel=0.0105, density=2.3)
    face(head, SKULL, "skin", size=1.12, jaw=1.4, nose=1.6, cheeks=1.35)
    both(lambda y: head.ball(SKULL + (-0.02, 0.19 * y, -0.03), (0.04, 0.026, 0.06), "skin", "head", k=0.012))
    head.ball(SKULL + (-0.06, 0, 0.0), (0.18, 0.18, 0.2), "skin", "head", k=0.04)

    # A chin that has been hit by swinging hooks before.
    head.ball(SKULL + (0.13, 0, -0.18), (0.075, 0.1, 0.06), "skin", "head", k=0.05)

    cap = m.layer("cap", 520, voxel=0.0135, density=1.1)
    cap.ball(SKULL + (-0.045, 0, 0.06), (0.225, 0.215, 0.215), "cap", "head")
    cap.half(SKULL + (0, 0, 0.055), (0.24, 0, 1), op="cut", k=0.02)
    cap.ring(SKULL + (-0.03, 0, 0.085), 0.212, 0.036, "cap", "head", rot=turn(y=-13), k=0.012, tall=1.3)
    cap.ball(SKULL + (-0.1, 0, 0.27), 0.055, "cap", "head", k=0.02)

    # The mask of a welder. Down for work, up for a chat.
    mask = m.layer("mask", 820, voxel=0.012, density=1.15)
    mask.at(HINGE, turn(y=-78))
    c = np.array([0.15, 0, -0.105])
    mask.ball(c, (0.125, 0.225, 0.235), "leather_dark", "mask")
    mask.ball(c + (-0.075, 0, 0), (0.15, 0.205, 0.215), "leather", op="cut", k=0.012)
    mask.half(c + (-0.02, 0, 0), (1, 0, 0), op="cut", k=0.01)
    mask.box(c + (0.1, 0, 0.05), (0.09, 0.31, 0.135), "iron", "mask", r=0.025, k=0.008)
    mask.box(c + (0.14, 0, 0.05), (0.04, 0.23, 0.07), "glass", "mask", r=0.014)
    for i in (-1, 0, 1):
        mask.limb(c + (0.121, 0.055 * i, -0.07), c + (0.099, 0.045 * i, -0.15), 0.013, 0.013, "copper", "mask")
    both(lambda y: [mask.ball(c + (0.12, 0.135 * y, z), 0.019, "brass", "mask") for z in (0.0, 0.1)])
    both(lambda y: mask.limb((0.0, 0.225 * y, 0.0), c + (-0.0, 0.215 * y, 0.03), 0.028, 0.03, "leather_dark", "mask", k=0.01))
    both(lambda y: mask.disc((0, 0.24 * y, 0), 0.055, 0.045, "brass", "mask", rot=turn(x=90), r=0.016))
    mask.at()


def _boiler(m):
    tank = m.layer("tank", 1050, voxel=0.0165, density=0.85)
    tank.at(TANK)
    tank.lathe((0, 0, 0), [(0, -0.44), (0.2, -0.43), (0.29, -0.36), (0.31, -0.26), (0.31, 0.3), (0.28, 0.42), (0.18, 0.5), (0, 0.53)], "copper", "tank", r=0.01)
    for z in (-0.28, 0.02, 0.32):
        tank.ring((0, 0, z), 0.31, 0.026, "copper_dark", "tank", tall=1.4)
    # The firebox at his back: a grate with embers behind it.
    tank.box((-0.27, 0, -0.13), (0.14, 0.3, 0.26), "iron", "tank", r=0.03)
    tank.box((-0.35, 0, -0.13), (0.06, 0.21, 0.17), "glow", op="cut", r=0.02)
    tank.box((-0.315, 0, -0.13), (0.03, 0.22, 0.18), "glow", "tank", r=0.01)
    fittings = m.layer("fittings", 1150, voxel=0.0125, density=0.75)
    fittings.at(TANK)
    for y in (-0.07, 0.0, 0.07):
        fittings.limb((-0.345, y, -0.21), (-0.345, y, -0.05), 0.013, 0.013, "iron", "tank")
    for z in (-0.28, 0.32):
        for a in range(60, 301, 40):
            c = math.radians(a)
            fittings.ball((0.337 * math.cos(c), 0.337 * math.sin(c), z), 0.026, "brass", "tank")
    # Chimney over the left shoulder, with a lid that jumps when he is under pressure.
    fittings.tube([(0.0, 0.1, 0.42), (0.0, 0.17, 0.56), (0.0, 0.17, 0.92)], 0.075, "iron", "tank", k=0.03)
    fittings.cone((0, 0.17, 0.9), 0.14, 0.078, 0.115, "iron", "tank", r=0.014)
    fittings.ring((0, 0.17, 0.72), 0.082, 0.018, "copper", "tank")
    fittings.cone((0, 0.17, 1.035), 0.075, 0.13, 0.03, "copper", "lid", r=0.014)
    fittings.ball((0, 0.17, 1.085), 0.026, "brass", "lid")
    # Whistle and valve on the other side.
    fittings.limb((0, -0.13, 0.42), (0, -0.13, 0.66), 0.03, 0.03, "brass", "tank")
    fittings.limb((0, -0.13, 0.6), (0, -0.13, 0.74), 0.048, 0.044, "brass", "tank")
    fittings.ring((-0.02, -0.33, 0.12), 0.085, 0.018, "leather_dark", "tank", rot=turn(x=90))
    fittings.limb((-0.02, -0.28, 0.12), (-0.02, -0.35, 0.12), 0.026, 0.026, "brass", "tank")
    fittings.limb((-0.1, -0.33, 0.12), (0.06, -0.33, 0.12), 0.012, 0.012, "leather_dark", "tank")
    # The gauge that everybody can read.
    fittings.disc((0.1, 0.33, 0.12), 0.115, 0.07, "brass", "tank", rot=turn(x=90), r=0.02)
    fittings.disc((0.1, 0.365, 0.12), 0.092, 0.03, "white", "tank", rot=turn(x=90), r=0.008)
    fittings.limb((0.1, 0.385, 0.12), (0.04, 0.385, 0.07), 0.011, 0.007, "red", "needle")
    fittings.at()


def _hose(m):
    hose = m.layer("hose", 520, voxel=0.0135, density=0.8)
    a, b, c = HOSE
    points = [(1 - t) ** 2 * a + 2 * t * (1 - t) * (b * 1.25 - (a + c) * 0.125) + t**2 * c for t in np.linspace(0, 1, 11)]
    hose.tube(points, 0.047, "leather_dark", "hose", k=0.03)
    for i in range(1, 10):
        hose.ball(points[i], 0.058, "copper_dark" if i % 2 else "leather_dark", "hose", k=0.012)
    span = c - a

    def weigh(p):
        t = np.clip((p - a) @ span / (span @ span), 0, 1)
        return {"tank": (1 - t) ** 2, "hose": 2 * t * (1 - t), "gun": t**2}

    hose.weigh = weigh


def _gun(m):
    along = turn(y=90)
    gun = m.layer("gun", 1150, voxel=0.0145, density=0.8)
    gun.at(GUN)
    # A cylinder like the piston of a ship, a short fat snout, grips where grips are needed.
    gun.lathe((0, 0, 0), [(0, -0.46), (0.09, -0.45), (0.125, -0.38), (0.13, 0.22), (0.105, 0.3), (0, 0.32)], "iron", "gun", r=0.01, rot=along)
    gun.ring((-0.36, 0, 0), 0.128, 0.022, "copper", "gun", rot=along)
    gun.ring((0.2, 0, 0), 0.132, 0.026, "copper", "gun", rot=along)
    gun.box((0.05, 0, 0.1), (0.24, 0.12, 0.08), "copper_dark", "gun", r=0.02)
    gun.limb(np.array(REAR) + (0.05, 0, 0.12), np.array(REAR) + (-0.03, 0, -0.13), 0.036, 0.04, "leather", "gun")
    gun.tube([(-0.28, 0, -0.1), (-0.24, 0, -0.29), (-0.4, 0, -0.32)], 0.014, "brass", "gun", k=0.01)
    gun.box((0.27, 0, -0.1), (0.14, 0.08, 0.06), "iron", "gun", r=0.015)
    gun.limb(np.array(FRONT) + (0, 0, 0.13), np.array(FRONT) + (0, 0, -0.12), 0.034, 0.038, "leather", "gun")
    gun.ball(np.array(FRONT) + (0, 0, -0.14), 0.048, "brass", "gun")
    gun.tube([(-0.45, 0, 0.03), (-0.53, 0, 0.03)], 0.055, "brass", "gun")
    drum = m.layer("drum", 520, voxel=0.0125, density=0.8)
    drum.at(GUN)
    # Rivets come out of a drum on top, their heads look out all around.
    drum.disc((0.05, 0, 0.22), 0.165, 0.13, "copper", "drum", r=0.03)
    drum.disc((0.05, 0, 0.29), 0.07, 0.04, "brass", "drum", r=0.014)
    for i in range(10):
        a = i / 10 * math.tau
        drum.ball((0.05 + 0.165 * math.cos(a), 0.165 * math.sin(a), 0.22), 0.036, "steel", "drum")
    snout = m.layer("snout", 560, voxel=0.0125, density=0.9)
    snout.at(GUN)
    snout.lathe((0, 0, 0), [(0, 0.28), (0.075, 0.28), (0.08, 0.6), (0.1, 0.62), (0.115, 0.7), (0.115, 0.86), (0.085, 0.97), (0.05, 0.97), (0.046, 0.8), (0, 0.8)], "steel", "slide", r=0.008, rot=along)
    for x in (0.38, 0.46, 0.54):
        snout.ring((x, 0, 0), 0.084, 0.018, "copper", "slide", rot=along)
    snout.ring((0.78, 0, 0), 0.116, 0.016, "copper_dark", "slide", rot=along)
    snout.disc((0.9, 0, 0), 0.05, 0.05, "glow", "slide", rot=along)
    snout.at()


def decorate(c):
    front, ay, y, z = paint_face(
        c, "face", SKULL, iris="#5b8f78", brow="#2c211f", lips="#7a4238", blush="#a8583c", size=1.12, anger=0.1, squint=0.86, lash="#241512", brow_wide=0.014
    )
    # Stubble, and soot on the cheeks.
    c.brush(c.on("face") * ramp(1.87, 1.835, z) * (c.p[:, 0] > SKULL[0]) * ramp(0.03, 0.05, np.hypot(y, (z - 1.829) * 1.6)), "#4a3026", 0.55)
    c.brush(front * ramp(0.57, 0.7, noise(c.p, 11, 11, 11, 8.0)), "#3d2620", 0.45)
    knit = c.on("cap")
    around = np.arctan2(c.p[:, 1], c.p[:, 0] - SKULL[0] + 0.045)
    c.brush(knit * ramp(0.2, 0.08, np.abs((around / math.tau * 30) % 1 - 0.5)), "#a8701f", 0.55)
    # Stripes of a sailor on the shirt.
    for name in ("torso", "arms"):
        shirt = c.on(name, "shirt")
        level = c.p[:, 2] if name == "torso" else c.p[:, 2] + 0.55 * np.abs(c.p[:, 1])
        c.brush(shirt * ramp(0.16, 0.1, np.abs((level / 0.115) % 1 - 0.5)), "#e9e2cc", 0.75)
    # Scratches and burn marks on everything made of leather.
    for name in ("apron", "bib"):
        hide = c.on(name, "leather")
        c.brush(hide * ramp(0.6, 0.7, noise(c.p, 9, 9, 9, 4.0)), "#6e3c22", 0.6)
        c.brush(hide * ramp(0.62, 0.7, noise(c.p, 16, 16, 7, 14.0)), "#d08a4c", 0.5)
    # Copper that has seen salt water: green in the corners, bright where he touches it.
    copper = c.on("tank", "copper")
    q = c.p - TANK
    c.brush(copper * ramp(0.56, 0.7, noise(q, 7, 7, 5, 3.0) + 0.15 * ramp(-0.15, -0.42, q[:, 2])), "#5fae98", 0.55, shine=0.2)
    c.brush(copper * ramp(0.58, 0.68, noise(q, 5, 5, 12, 23.0)), "#f3a468", 0.4)
    # Marks on the gauge: green is for beginners.
    dial = c.on("fittings", "white")
    a = np.degrees(np.arctan2(q[:, 2] - 0.12, q[:, 0] - 0.1)) % 360
    r = np.hypot(q[:, 2] - 0.12, q[:, 0] - 0.1)
    c.brush(dial & (r > 0.062) & (r < 0.084) & (a > 20) & (a < 110), "#e2452f", 0.95)
    c.brush(dial & (r > 0.05) & ((a / 24) % 1 < 0.2), "#4a4048", 0.8)
    spots = c.on("straps", "white")
    c.brush(spots * ramp(0.58, 0.68, noise(c.p, 13, 13, 13, 31.0)), "#8c7a68", 0.6)
