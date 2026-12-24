"""Ysolde Karr, the Unpaid. Signature shape: a needle of a woman, all straight lines, with a ledger far too big for her on a chain."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person, face, paint_face, sleeve
from forge.shapes import Model, both, facing, turn

from .ysolde_moves import clips

PALETTE = {
    "coat": ("#77809a", 0.0),
    "coat_dark": ("#4a5168", 0.0),
    "lining": ("#a32a3c", 0.0),
    "vest": ("#2f3040", 0.0),
    "linen": ("#efe6d2", 0.0),
    "skin": ("#8c5a40", 0.0),
    "hair": ("#e9e7ee", 0.05),
    "boot": ("#33303a", 0.14),
    "hat": ("#353747", 0.04),
    "brass": ("#e0a843", 0.6),
    "brass_dark": ("#8d5f25", 0.5),
    "steel": ("#d5dbea", 0.62),
    "book": ("#8a2433", 0.08),
    "page": ("#f3e6c4", 0.0),
    "wax": ("#d63a3a", 0.25),
}

BODY = Person(
    hips=(0, 0, 1.08), spine=(0, 0, 1.21), chest=(0, 0, 1.47), head=(0.0, 0, 1.84), shoulder=(0, 0.215, 1.66),
    elbow=(-0.04, 0.42, 1.37), wrist=(0.1, 0.57, 1.12), hip=(0, 0.115, 1.06), knee=(0.02, 0.125, 0.58), ankle=(-0.02, 0.125, 0.12),
)
SKULL = np.array([0.015, 0, 2.075])
# The blade rests beside the body so that neither shades nor hides the other.
BLADE = np.array([0.0, -1.2, 1.2])
BOOK = np.array([0.02, 0.44, 0.92])


def skeleton():
    s = BODY.skeleton()
    s.bone("braid1", "head", (-0.16, 0.0, 2.02)).bone("braid2", "braid1", (-0.24, 0, 1.72)).bone("braid3", "braid2", (-0.26, 0, 1.42))
    s.bone("coatF", "hips", (0.1, 0, 1.1)).bone("coatL", "hips", (-0.1, 0.1, 1.1)).bone("coatL2", "coatL", (-0.3, 0.14, 0.64))
    s.bone("coatR", "hips", (-0.1, -0.1, 1.1)).bone("coatR2", "coatR", (-0.3, -0.14, 0.64))
    s.bone("book", "hips", (0.03, 0.3, 1.16)).bone("bill1", "book", BOOK + (-0.12, 0.02, -0.12)).bone("bill2", "bill1", BOOK + (-0.2, 0.03, -0.42))
    s.bone("blade", "root", BLADE)
    return s


def build():
    m = Model("ysolde", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.sockets = {"muzzle": ("blade", BLADE + (1.42, 0, 0)), "chest": ("chest", (0.2, 0, 1.55)), "book": ("book", BOOK)}
    _legs(m)
    _coat(m)
    _torso(m)
    _arms(m)
    _head(m)
    _book(m)
    _blade(m)
    m.decorate = decorate
    return m


def _legs(m):
    boots = m.layer("boots", 640, voxel=0.013, density=0.6)

    def one(y):
        s = "L" if y > 0 else "R"
        hip, knee, ankle = (BODY.at(j, y) for j in ("hip", "knee", "ankle"))
        boots.limb(hip + (0, 0, -0.1), knee, 0.105, 0.08, "vest", "leg" + s)
        boots.limb(knee, ankle + (0, 0, 0.05), 0.082, 0.068, "boot", "shin" + s, k=0.02)
        boots.cone(knee + (0.0, 0, 0.0), 0.12, 0.085, 0.112, "boot", "shin" + s, r=0.02, k=0.015)
        boots.limb(ankle + (-0.01, 0, -0.02), ankle + (0.2, 0.008 * y, -0.045), 0.078, 0.06, "boot", "foot" + s, k=0.05)
        boots.box(ankle + (0.09, 0.003 * y, -0.095), (0.38, 0.13, 0.05), "vest", "foot" + s, r=0.02)
        boots.box(ankle + (-0.055, 0, -0.07), (0.08, 0.11, 0.1), "vest", "foot" + s, r=0.015)
        boots.box(ankle + (0.095, 0.004 * y, 0.02), (0.045, 0.1, 0.07), "brass", "foot" + s, r=0.014, rot=turn(y=-20))
        boots.ring(knee + (-0.005, 0, -0.1), 0.082, 0.014, "brass_dark", "shin" + s)

    both(one)


def _coat(m):
    coat = m.layer("coat", 1500, voxel=0.0165, density=0.8)
    outer = [(0.17, 1.24), (0.185, 1.12), (0.27, 0.94), (0.34, 0.7), (0.43, 0.42), (0.5, 0.2)]
    inner = [(0.47, 0.2), (0.4, 0.42), (0.31, 0.7), (0.235, 0.94), (0.14, 1.12), (0.1, 1.24)]
    coat.lathe((0, 0, 0), outer + inner, "coat", "hips", r=0.011, scale=(1.0, 0.94, 1))
    coat.folds((0, 0, 0), 0.03, 7, 1.06, 0.3, phase=0.6)
    # Wide open in front, split behind: four sharp corners that fly when she turns.
    coat.prism((0.35, 0, 0.62), [(-0.62, -0.4), (0.0, -0.17), (0.5, -0.03), (0.5, 0.03), (0.0, 0.17), (-0.62, 0.4)], 0.6, "lining", r=0.01, k=0.015, op="cut", rot=facing((1, 0, 0)))
    coat.prism((-0.4, 0, 0.4), [(-0.4, -0.15), (0.34, -0.008), (0.34, 0.008), (-0.4, 0.15)], 0.6, "lining", r=0.004, k=0.015, op="cut", rot=facing((1, 0, 0)))
    # The hem rises toward the front.
    coat.half((0, 0, 0.3), (-0.42, 0, 1), op="cut", color="lining")
    coat.lathe((0, 0, 0), [(0, 0.05), (0.485, 0.17), (0.415, 0.42), (0.325, 0.7), (0.25, 0.94), (0.15, 1.12), (0, 1.2)], "lining", op="paint", scale=(1.0, 0.94, 1))

    def weigh(p):
        t = ramp(1.1, 0.35, p[:, 2])
        left, front = ramp(-0.1, 0.1, p[:, 1]), ramp(-0.12, 0.3, p[:, 0])
        leg = 0.5 * t * (0.25 + 0.75 * front)
        cloth = t - leg
        low = ramp(0.85, 0.4, p[:, 2]) * (1 - front)
        tail = cloth * (1 - front)
        return {
            "hips": 1 - t, "legL": leg * left, "legR": leg * (1 - left), "coatF": cloth * front,
            "coatL": tail * left * (1 - low), "coatL2": tail * left * low, "coatR": tail * (1 - left) * (1 - low), "coatR2": tail * (1 - left) * low,
        }

    coat.weigh = weigh

    belt = m.layer("belt", 420, voxel=0.011)
    belt.ring((0, 0, 1.2), 0.178, 0.034, "boot", "hips", tall=1.5)
    belt.box((0.205, 0, 1.2), (0.04, 0.12, 0.12), "brass", "hips", r=0.02)
    belt.box((0.222, 0, 1.2), (0.03, 0.06, 0.06), "lining", "hips", r=0.01)
    # A row of wax seals: one for everybody who paid in the end.
    for i in range(5):
        a = math.radians(-35 - i * 19)
        c = np.array([math.cos(a) * 0.215, math.sin(a) * 0.21, 1.115 - 0.012 * (i % 2)])
        belt.disc(c, 0.036, 0.03, "wax", "hips", rot=facing((math.cos(a), math.sin(a), 0)), r=0.012)
        belt.box(c + (0, 0, -0.055), (0.03, 0.03, 0.07), "page", "hips", r=0.006)


def _torso(m):
    torso = m.layer("torso", 760, voxel=0.0145)
    torso.limb((0, 0, 1.2), (0, 0, 1.47), 0.148, 0.17, "coat", "spine", bend=("chest", 0.08, 0.28), flat=0.94)
    torso.ball((0.0, 0, 1.57), (0.168, 0.235, 0.17), "coat", "chest", k=0.1)
    # The coat is open down to the belt, over a dark vest with a linen collar.
    torso.prism((0.132, 0, 1.44), [(-0.26, -0.015), (0.0, -0.05), (0.24, -0.13), (0.24, 0.13), (0.0, 0.05), (-0.26, 0.015)], 0.12, "vest", "chest", r=0.02, k=0.02, rot=facing((1, 0, 0)))
    both(lambda y: torso.prism((0.186, 0.115 * y, 1.6), [(-0.2, -0.035 * y), (0.02, -0.075 * y), (0.09, 0.03 * y), (0.02, 0.075 * y), (-0.05, 0.04 * y)][:: int(y)], 0.03, "lining", "chest", r=0.008, rot=facing((1, 0.45 * y, 0.12))))
    torso.rough(0.005, 6)

    collar = m.layer("collar", 560, voxel=0.012)
    collar.lathe((-0.015, 0, 0), [(0.13, 1.66), (0.17, 1.68), (0.215, 1.86), (0.238, 2.0), (0.212, 2.0), (0.18, 1.86), (0.115, 1.72)], "coat", "chest", r=0.01, scale=(1.0, 1.02, 1))
    collar.prism((0.24, 0, 1.86), [(-0.3, -0.07), (0.3, -0.27), (0.3, 0.27), (-0.3, 0.07)], 0.34, "lining", r=0.015, k=0.015, op="cut", rot=facing((1, 0, 0)))
    collar.lathe((-0.015, 0, 0), [(0, 1.7), (0.13, 1.72), (0.19, 1.86), (0.222, 2.05), (0, 2.05)], "lining", op="paint")
    neck = m.layer("neck", 300, voxel=0.0115)
    neck.limb((0, 0, 1.66), (0.0, 0, 1.92), 0.082, 0.075, "skin", "chest", bend=("head", 0.1, 0.2))
    neck.cone((0.005, 0, 1.755), 0.1, 0.105, 0.092, "linen", "chest", r=0.02)
    for z, w in ((1.715, 0.05), (1.665, 0.06), (1.605, 0.05)):
        neck.ball((0.13 + 0.42 * (1.715 - z), 0, z), (0.036, w, 0.04), "linen", "chest", k=0.012)
    neck.disc((0.176, 0, 1.7), 0.03, 0.035, "wax", "chest", rot=facing((1, 0, 0.35)), r=0.012)


def _arms(m):
    sleeves = m.layer("sleeves", 820, voxel=0.0135)
    hands = m.layer("hands", 640, voxel=0.0095, density=0.9)

    def one(y):
        s = "L" if y > 0 else "R"
        elbow, axis, length, frame = sleeve(sleeves, BODY, y, "coat", (0.088, 0.072, 0.066))
        # Hard, square shoulders: a coat that was cut to look bigger than its owner.
        top = BODY.at("shoulder", y) + (0, 0.035 * y, 0.045)
        sleeves.box(top, (0.2, 0.2, 0.075), "coat_dark", "arm" + s, r=0.03, k=0.02, rot=turn(x=-16 * y))
        sleeves.box(top + (0, 0.092 * y, -0.03), (0.21, 0.022, 0.05), "brass", "arm" + s, r=0.01, rot=turn(x=-16 * y))
        # Deep cuffs, turned back to show the lining.
        sleeves.cone(elbow + axis * length * 0.72, 0.17, 0.08, 0.112, "lining", "fore" + s, r=0.014, rot=frame)
        sleeves.cone(elbow + axis * length * 0.56, 0.03, 0.088, 0.09, "brass", "fore" + s, r=0.01, rot=frame)
        hands.cone(elbow + axis * length * 0.96, 0.08, 0.07, 0.088, "linen", "fore" + s, r=0.014, rot=frame)
        BODY.fist(hands, y, "boot", 0.96)

    both(one)


def _head(m):
    head = m.layer("face", 760, voxel=0.0095, density=2.6)
    face(head, SKULL, "skin", jaw=0.86, nose=1.25, cheeks=0.92)
    both(lambda y: head.ball(SKULL + (-0.01, 0.162 * y, -0.03), (0.03, 0.018, 0.045), "skin", "head", k=0.01))
    hair = m.layer("hair", 520, voxel=0.0115, density=1.2)
    hair.ball(SKULL + (-0.035, 0, 0.015), (0.192, 0.186, 0.205), "hair", "head")
    hair.ball(SKULL + (0.19, 0, -0.05), (0.19, 0.15, 0.22), "hair", op="cut", k=0.03)
    hair.half(SKULL + (0, 0, -0.09), (0.25, 0, 1), op="cut", k=0.02)
    both(lambda y: hair.tube([SKULL + (0.11, 0.135 * y, 0.05), SKULL + (0.1, 0.168 * y, -0.05), SKULL + (0.085, 0.16 * y, -0.17)], [0.022, 0.02, 0.008], "hair", "head", k=0.012))

    braid = m.layer("braid", 520, voxel=0.0125)
    path = [np.array(p) for p in ((-0.17, 0, 2.02), (-0.25, 0, 1.88), (-0.27, 0, 1.72), (-0.27, 0, 1.56), (-0.27, 0, 1.4), (-0.265, 0, 1.26))]
    for i in range(11):
        t = i / 10 * (len(path) - 1)
        j = min(int(t), len(path) - 2)
        c = path[j] * (1 - t + j) + path[j + 1] * (t - j)
        bone = "head" if i < 1 else "braid1" if i < 4 else "braid2" if i < 8 else "braid3"
        thick = 0.066 - 0.0022 * i
        both(lambda y: braid.ball(c + (0, 0.026 * y * (1 if i % 2 else -1) + 0.012 * y, 0), (thick * 0.85, thick * 0.62, thick), "hair", bone, k=0.008, rot=turn(x=28 * y)))
    braid.cone((-0.265, 0, 1.2), 0.07, 0.036, 0.042, "lining", "braid3", r=0.012)
    braid.limb((-0.265, 0, 1.16), (-0.27, 0, 1.06), 0.04, 0.012, "hair", "braid3")

    hat = m.layer("hat", 900, voxel=0.0125)
    c = SKULL + (-0.035, 0, 0.115)
    tilt = turn(y=-7, x=6)
    hat.at(c, tilt)
    hat.disc((0, 0, 0), 0.335, 0.03, "hat", "head", r=0.014)
    hat.cone((-0.005, 0, 0.2), 0.42, 0.2, 0.145, "hat", "head", r=0.03, k=0.02)
    hat.cone((0, 0, 0.055), 0.09, 0.207, 0.196, "lining", "head", r=0.012)
    hat.ring((0, 0, 0.002), 0.332, 0.017, "coat_dark", "head")
    # An unpaid bill stuck behind the band.
    hat.box((0.17, 0.11, 0.17), (0.014, 0.13, 0.27), "page", "head", r=0.005, rot=turn(y=-9, z=33, x=-14))
    hat.disc((0.178, 0.112, 0.07), 0.045, 0.04, "wax", "head", rot=facing((1, 0.65, 0.1)), r=0.014)
    hat.at()


def _book(m):
    book = m.layer("book", 760, voxel=0.0125)
    lean = turn(x=-6, y=8, z=4)
    book.at(BOOK, lean)
    book.box((0, 0, 0), (0.4, 0.17, 0.52), "book", "book", r=0.02)
    book.box((0.03, 0, 0), (0.4, 0.115, 0.47), "page", "book", r=0.01)
    book.box((0.235, 0, 0), (0.08, 0.2, 0.6), "none", op="cut", r=0.005)
    book.limb((-0.2, 0, -0.25), (-0.2, 0, 0.25), 0.085, 0.085, "book", "book", k=0.02)
    for z in (-0.17, 0.0, 0.17):
        book.ring((-0.2, 0, z), 0.082, 0.014, "brass_dark", "book")
    both(lambda y: [book.box((sx * 0.165 + 0.005, 0.083 * y, sz * 0.225), (0.09, 0.03, 0.09), "brass", "book", r=0.012) for sx in (-1, 1) for sz in (-1, 1)])
    both(lambda y: book.disc((0.0, 0.088 * y, 0.02), 0.085, 0.03, "brass", "book", rot=turn(x=90), r=0.012))
    both(lambda y: book.disc((0.0, 0.1 * y, 0.02), 0.05, 0.03, "wax", "book", rot=turn(x=90), r=0.012))
    book.box((0.17, 0, 0.0), (0.09, 0.2, 0.07), "brass", "book", r=0.015)
    book.at()

    chain = m.layer("chain", 420, voxel=0.0095, density=0.7)
    start, end = np.array([0.05, 0.19, 1.2]), BOOK + (0.0, 0.0, 0.29)
    for i in range(6):
        c = start + (end - start) * ((i + 0.5) / 6) + np.array([0, 0.05 * math.sin((i + 0.5) / 6 * math.pi), -0.02 * math.sin((i + 0.5) / 6 * math.pi)])
        chain.ring(c, 0.034, 0.0115, "brass", "hips" if i < 1 else "book", rot=facing(end - start) @ turn(x=90 if i % 2 else 0, y=90))
    chain.ring(BOOK + (0, 0, 0.27), 0.05, 0.015, "brass", "book", rot=turn(x=90))

    # Bills that do not fit into the book any more trail behind her.
    bills = m.layer("bills", 300, voxel=0.0105, density=0.9)
    a, b, c = BOOK + (-0.02, 0.03, -0.24), BOOK + (-0.16, 0.04, -0.46), BOOK + (-0.27, 0.05, -0.68)
    for p, q, bone in ((a, b, "bill1"), (b, c, "bill2")):
        bills.box((p + q) / 2, (0.028, 0.105, np.linalg.norm(q - p) + 0.02), "page", bone, r=0.008, k=0.012, rot=facing(q - p, (1, 0, 0)))
    a2, b2 = BOOK + (0.1, -0.02, -0.24), BOOK + (0.04, -0.03, -0.42)
    bills.box((a2 + b2) / 2, (0.026, 0.1, 0.2), "page", "bill1", r=0.008, rot=facing(b2 - a2, (1, 0, 0)))
    bills.disc(BOOK + (-0.225, 0.052, -0.6), 0.036, 0.05, "wax", "bill2", rot=facing((1, 0, 0.5)), r=0.012)


def _blade(m):
    along = turn(y=90)
    blade = m.layer("blade", 560, voxel=0.0095, density=0.8)
    blade.at(BLADE)
    blade.limb((0.1, 0, 0), (1.42, 0, 0), 0.028, 0.009, "steel", "blade", flat=1.7)
    blade.limb((0.14, 0, 0), (0.6, 0, 0), 0.034, 0.024, "steel", "blade", flat=1.4)
    hilt = m.layer("hilt", 620, voxel=0.009, density=0.8)
    hilt.at(BLADE)
    hilt.limb((-0.17, 0, 0), (0.05, 0, 0), 0.026, 0.026, "book", "blade")
    hilt.ball((-0.19, 0, 0), 0.042, "brass", "blade")
    # The guard is a pair of scales: a bowl for what is owed, one for what is paid.
    hilt.cone((0.075, 0, 0), 0.07, 0.105, 0.035, "brass", "blade", r=0.012, rot=along)
    hilt.cone((0.05, 0, 0), 0.07, 0.09, 0.02, "brass_dark", rot=along, op="cut")
    hilt.limb((0.1, -0.2, 0), (0.1, 0.2, 0), 0.016, 0.016, "brass", "blade")
    both(lambda y: hilt.cone((0.075, 0.2 * y, 0), 0.05, 0.062, 0.03, "brass", "blade", r=0.012, rot=along))
    both(lambda y: hilt.cone((0.055, 0.2 * y, 0), 0.05, 0.05, 0.02, "brass_dark", rot=along, op="cut"))
    hilt.tube([(0.07, 0, -0.085), (-0.02, 0, -0.115), (-0.12, 0, -0.1), (-0.18, 0, -0.03)], 0.0135, "brass", "blade")
    hilt.at()


def decorate(c):
    front, ay, y, z = paint_face(
        c, "face", SKULL, iris="#b98a2e", brow="#dcd7df", lips="#8e3a3c", blush="#7b3b30", anger=0.42, squint=0.8, lash="#1d1012"
    )
    # A line of ink under one eye, like a tear that was crossed out.
    c.brush(front * ramp(0.005, 0.002, np.abs(y - 0.064)) * (z < 1.915) * (z > 1.868), "#22202e", 0.9)
    coat = c.on("coat", "coat")
    h = c.p[:, 2]
    c.brush(coat * ramp(0.62, 0.25, h), "#5c6480", 0.55)
    # Fine chalk stripes: she dresses like an account book.
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    stripe = np.abs((ang / math.tau * 46) % 1 - 0.5)
    c.brush(coat * ramp(0.1, 0.05, stripe), "#a9b1c8", 0.4)
    chest = c.on("torso", "coat")
    c.brush(chest * ramp(0.0055, 0.003, np.abs((c.p[:, 1] / 0.048) % 1 - 0.5) * 0.048), "#a9b1c8", 0.35)
    # Lines of writing and numbers on everything made of paper.
    for name in ("bills", "book", "hat"):
        paper = c.on(name, "page")
        lines = np.abs((h / 0.026) % 1 - 0.5)
        words = noise(c.p, 60, 60, 8, 5.0) > 0.44
        c.brush(paper * ramp(0.2, 0.12, lines) * words, "#4d4350", 0.75)
    cover = c.on("book", "book")
    c.brush(cover * ramp(0.5, 0.68, noise(c.p, 14, 14, 14, 3.0)), "#5d1623", 0.5)
