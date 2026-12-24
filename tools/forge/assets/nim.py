"""Nim Farthing, the Even Odds: a mountebank cut in two. Signature shape: a coin as big as a plate, a crooked hat with a slot for more of them."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person, face, paint_face
from forge.shapes import Model, both, facing, turn

from .nim_moves import RADIUS, clips

PALETTE = {
    "sun": ("#f4b02c", 0.0),
    "sun_dark": ("#c9771f", 0.0),
    "teal": ("#1f9ea6", 0.0),
    "teal_dark": ("#136573", 0.0),
    "night": ("#2a2d52", 0.05),
    "cream": ("#f8eed8", 0.0),
    "skin": ("#d69a6e", 0.0),
    "hair": ("#4a2740", 0.0),
    "red": ("#d9443f", 0.0),
    "gold": ("#f0b63a", 0.68),
    "silver": ("#cfdcea", 0.68),
}

BODY = Person(
    hips=(0, 0, 1.02), spine=(0, 0, 1.14), chest=(0, 0, 1.36), head=(0.01, 0, 1.68), shoulder=(0, 0.185, 1.52),
    elbow=(-0.05, 0.42, 1.28), wrist=(0.09, 0.59, 1.05), hip=(0, 0.105, 1.0), knee=(0.03, 0.14, 0.56), ankle=(-0.02, 0.14, 0.11),
)
SKULL = np.array([0.03, 0, 1.9])
HAT = SKULL + (-0.035, 0, 0.135)
HAND = 1.12
COIN = np.array([0.0, 1.15, 1.2])


def skeleton():
    s = BODY.skeleton()
    s.bone("hat", "head", HAT).bone("hat2", "hat", HAT + (-0.03, 0.0, 0.24))
    s.bone("ruff", "chest", (0.0, 0, 1.63))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("fingers" + side, "hand" + side, BODY.knuckles(y, HAND))
        s.bone("tail" + side, "hips", (-0.13, 0.08 * y, 1.1)).bone("tail2" + side, "tail" + side, (-0.24, 0.11 * y, 0.74))
    s.bone("coin", "root", COIN)
    return s


def build():
    m = Model("nim", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.sockets = {"muzzle": ("fingersR", BODY.knuckles(-1, HAND) + (0, 0, -0.1)), "chest": ("chest", (0.2, 0, 1.4)), "coin": ("coin", COIN)}
    _legs(m)
    _torso(m)
    _tails(m)
    _arms(m)
    _ruff(m)
    _head(m)
    _hat(m)
    coin(m, COIN, "coin")
    m.decorate = decorate
    return m


def _split(y, one="sun", other="teal"):
    return one if y > 0 else other


def _legs(m):
    breeches = m.layer("breeches", 760, voxel=0.0155, density=0.8)
    stockings = m.layer("stockings", 420, voxel=0.0125, density=0.8)
    shoes = m.layer("shoes", 560, voxel=0.0125, density=0.8)

    def one(y):
        s = "L" if y > 0 else "R"
        hip, knee, ankle = (BODY.at(j, y) for j in ("hip", "knee", "ankle"))
        color = _split(y, "teal", "sun")
        breeches.limb(hip + (0, 0, 0.0), hip + (0.0, 0.035 * y, -0.17), 0.115, 0.155, color, "leg" + s, k=0.03)
        breeches.ball(knee + (-0.0, 0.0, 0.15), (0.155, 0.15, 0.15), color, "leg" + s, k=0.05)
        breeches.cone(knee + (0, 0, 0.0), 0.06, 0.085, 0.09, "gold", "leg" + s, r=0.02, bend=("shin" + s, -0.04, 0.02))
        breeches.ball(knee + (0.03, 0.09 * y, -0.02), 0.035, "red", "leg" + s)
        stockings.limb(knee + (0, 0, 0.03), knee + (-0.03, 0, -0.16), 0.067, 0.07, "cream", "shin" + s)
        stockings.limb(knee + (-0.03, 0, -0.16), ankle + (0, 0, 0.02), 0.07, 0.042, "cream", "shin" + s, k=0.03)
        # Shoes with a will of their own.
        shoes.limb(ankle + (-0.035, 0, -0.045), ankle + (0.13, 0, -0.07), 0.066, 0.05, "night", "foot" + s, k=0.03)
        shoes.tube([ankle + (0.12, 0, -0.07), ankle + (0.24, 0, -0.065), ankle + (0.315, 0, 0.0), ankle + (0.285, 0, 0.055)], [0.048, 0.034, 0.024, 0.012], "night", "foot" + s, k=0.02)
        shoes.box(ankle + (-0.05, 0, -0.09), (0.09, 0.095, 0.045), "red", "foot" + s, r=0.015)
        shoes.disc(ankle + (0.1, 0, 0.0), 0.05, 0.028, "gold", "foot" + s, r=0.01, rot=facing((0.45, 0, 1)))
        shoes.half(ankle + (0, 0, -0.112), (0, 0, 1), op="cut")

    both(one)


def _torso(m):
    coat = m.layer("coat", 900, voxel=0.0135)
    coat.limb((0, 0, 1.08), (0, 0, 1.34), 0.135, 0.15, "sun", "spine", bend=("chest", 0.1, 0.25))
    coat.ball((0.0, 0, 1.45), (0.155, 0.195, 0.15), "sun", "chest", k=0.09)
    coat.cone((0, 0, 1.06), 0.1, 0.19, 0.14, "sun", "hips", r=0.012, k=0.03)
    # One coat for two people who do not agree.
    coat.box((0, -0.5, 1.3), (1.2, 1.0, 1.4), "teal", op="paint")
    vest = m.layer("vest", 420, voxel=0.0115, density=0.9)
    vest.prism((0.125, 0, 1.3), [(-0.27, 0), (-0.17, -0.09), (0.16, -0.105), (0.24, -0.05), (0.24, 0.05), (0.16, 0.105), (-0.17, 0.09)], 0.09, "night", "chest", r=0.018, rot=facing((1, 0, 0.06)), k=0.0)
    for i, z in enumerate((1.12, 1.21, 1.3, 1.39)):
        vest.disc((0.182 + 0.004 * i, 0, z), 0.026, 0.024, "gold", "chest" if i > 1 else "spine", r=0.008, rot=facing((1, 0, 0)))
    lapels = m.layer("lapels", 340, voxel=0.0115, density=0.8)
    for y in (1, -1):
        lapels.prism((0.16, 0.115 * y, 1.4), [(-0.22, -0.035 * y), (0.0, 0.075 * y), (0.09, 0.115 * y), (0.17, 0.05 * y), (0.17, -0.05 * y)][:: y], 0.034, _split(y, "sun_dark", "teal_dark"), "chest", r=0.006, rot=facing((1, 0.42 * y, 0.05)))
    # A sash, and the purse nobody has ever seen open.
    lapels.ring((0, 0, 1.085), 0.155, 0.032, "red", "hips", tall=1.5)
    lapels.ball((0.06, -0.2, 1.0), (0.062, 0.05, 0.075), "red", "hips")
    lapels.ring((0.06, -0.195, 1.06), 0.026, 0.011, "gold", "hips")


def _tails(m):
    tails = m.layer("tails", 620, voxel=0.0125, density=0.8)
    for y in (1, -1):
        out = np.array([-1.0, 0.42 * y, 0.36])
        tails.at((-0.13, 0.085 * y, 1.1), facing(out))
        tails.prism((0, 0, 0), [(0.03, -0.095), (-0.35, -0.125), (-0.74, -0.03 * y), (-0.7, 0.03 * y), (-0.4, 0.125), (0.03, 0.095)], 0.034, _split(y), r=0.006, bone="hips")
        tails.prism((0, 0, -0.016), [(0.0, -0.08), (-0.35, -0.108), (-0.7, -0.02 * y), (-0.68, 0.025 * y), (-0.4, 0.108), (0.0, 0.08)], 0.03, "red", r=0.004, bone="hips")
    tails.at()

    def weigh(p):
        t = ramp(1.08, 0.95, p[:, 2])
        low = ramp(0.86, 0.62, p[:, 2])
        left = (p[:, 1] > 0) * 1.0
        return {"hips": 1 - t, "tailL": t * left * (1 - low), "tail2L": t * left * low, "tailR": t * (1 - left) * (1 - low), "tail2R": t * (1 - left) * low}

    tails.weigh = weigh


def _arms(m):
    sleeves = m.layer("sleeves", 780, voxel=0.0125, density=0.8)
    gloves = m.layer("gloves", 760, voxel=0.0088, density=0.9)

    def one(y):
        s = "L" if y > 0 else "R"
        shoulder, elbow = BODY.at("shoulder", y), BODY.at("elbow", y)
        elbow, axis, length = BODY.forearm(y)
        color = _split(y)
        sleeves.ball(shoulder + (0, 0.02 * y, 0.01), (0.1, 0.1, 0.1), color, "arm" + s)
        sleeves.limb(shoulder, elbow, 0.082, 0.062, color, "arm" + s, k=0.02, bend=("fore" + s, 0.25, 0.34))
        # Wide sleeves. Of course there is something in them.
        sleeves.cone(elbow + axis * length * 0.47, length * 0.9, 0.06, 0.142, color, "fore" + s, r=0.01, k=0.015, rot=facing(axis))
        sleeves.cone(elbow + axis * length * 0.62, length * 0.8, 0.045, 0.13, "red", op="cut", rot=facing(axis))
        sleeves.ring(elbow + axis * length * 0.9, 0.135, 0.016, "gold", "fore" + s, rot=facing(axis))
        gloves.limb(elbow + axis * length * 0.45, elbow + axis * length, 0.042, 0.044, "cream", "fore" + s)
        BODY.palm(gloves, y, "cream", HAND)

    both(one)


def _ruff(m):
    """A ruff, starched so often that it could be thrown."""
    ruff = m.layer("ruff", 860, voxel=0.0115, density=0.8)
    c = np.array([0.0, 0, 1.63])
    n = 13
    for i in range(n):
        for q, dz in ((0.0, 0.026), (0.5, -0.026)):
            a = math.tau * (i + q) / n
            d = np.array([math.cos(a), math.sin(a), 0])
            ruff.limb(c + d * 0.08 + (0, 0, dz), c + d * 0.25 + (0, 0, dz * 1.9 - 0.015), 0.022, 0.04, "cream", "ruff", k=0.012)
    ruff.disc(c + (0, 0, -0.008), 0.2, 0.035, "cream", "ruff", r=0.012, k=0.02)


def _head(m):
    neck = m.layer("neck", 130, voxel=0.0125)
    neck.limb((0, 0, 1.55), (0.02, 0, 1.8), 0.066, 0.062, "skin", "head")
    head = m.layer("face", 860, voxel=0.0092, density=2.6)
    face(head, SKULL, "skin", jaw=0.78, nose=1.5, cheeks=1.25)
    # A chin that arrives first, and ears that have heard everything.
    head.ball(SKULL + (0.135, 0, -0.18), (0.036, 0.034, 0.032), "skin", "head", k=0.03)
    both(lambda y: head.ball(SKULL + (-0.01, 0.17 * y, -0.02), (0.034, 0.022, 0.052), "skin", "head", k=0.01, rot=turn(x=-14 * y)))
    hair = m.layer("hair", 520, voxel=0.0115, density=1.0)
    hair.ball(SKULL + (-0.045, 0, 0.015), (0.185, 0.18, 0.19), "hair", "head")
    hair.ball(SKULL + (0.21, 0, -0.07), (0.2, 0.15, 0.22), "hair", op="cut", k=0.03)
    hair.half(SKULL + (0, 0, -0.09), (0.25, 0, 1), op="cut", k=0.02)
    # Hair stands out on both sides like two opinions.
    for y in (1, -1):
        for (x, z), long, up in (((0.0, -0.01), 0.2, 0.12), ((-0.07, -0.04), 0.23, 0.0), ((-0.04, 0.04), 0.15, 0.17)):
            root = SKULL + (x, 0.14 * y, z)
            hair.tube([root, root + (-0.035, long * 0.55 * y, up * 0.35), root + (-0.05, long * y, up + 0.03)], [0.062, 0.05, 0.008], "hair", "head", k=0.025)


def _hat(m):
    hat = m.layer("hat", 900, voxel=0.0125, density=1.0)
    lean = turn(y=-9, x=6)
    hat.at(HAT, lean)
    hat.lathe((0, 0, 0), [(0, -0.02), (0.2, -0.02), (0.31, 0.012), (0.325, 0.03), (0.31, 0.036), (0.2, 0.01), (0, 0.01)], "night", "hat", r=0.008, scale=(1.08, 0.98, 1))
    hat.at()
    # The crown leans, as if somebody had knocked on it from the side.
    foot = HAT + lean @ np.array([0, 0, 0.0])
    path = [foot, foot + (-0.035, 0.005, 0.15), foot + (-0.075, 0.035, 0.29), foot + (-0.1, 0.09, 0.41)]
    hat.tube(path, [0.172, 0.158, 0.165, 0.18], "teal", ["hat", "hat", "hat2"], k=0.03)
    top = path[-1]
    axis = np.array([-0.2, 0.42, 1.0]) / np.linalg.norm([-0.2, 0.42, 1.0])
    hat.half(top + axis * 0.05, -axis, op="cut", k=0.012)
    hat.box((0, -0.5, 2.3), (2.0, 1.0, 3), "sun", op="paint")
    hat.at(HAT, lean)
    hat.half((0, 0, 0.02), (0, 0, 1), op="paint", color="night")
    hat.cone((0, 0, 0.055), 0.075, 0.183, 0.176, "red", "hat", r=0.014)
    hat.at()
    band = m.layer("slot", 330, voxel=0.0115, density=1.0)
    # The slot on top: the show is free, the seat is not. Somebody has just paid.
    frame = facing(axis, (1, 0, 0))
    band.at(top + axis * 0.045, frame)
    band.ring((0, 0, 0), 0.168, 0.018, "gold", "hat2")
    band.box((0, 0, 0.004), (0.2, 0.075, 0.024), "gold", "hat2", r=0.01)
    band.box((0, 0, 0.02), (0.15, 0.024, 0.06), "night", op="paint")
    band.disc((0.0, 0, 0.05), 0.075, 0.022, "gold", "hat2", r=0.006, rot=turn(x=90))
    band.at(HAT + lean @ np.array([0.18, 0, 0.055]), lean @ facing((1, 0, 0.1)))
    band.disc((0, 0, 0.012), 0.055, 0.03, "gold", "hat", r=0.01)
    band.at()


def coin(m, at, bone, tris=900):
    """Heads is a sun in gold and looks along z, tails a comet in silver. Everybody must be able to tell them apart from far away."""
    disc = m.layer("coin", tris, voxel=0.0115, density=1.5)
    disc.at(at)
    r = RADIUS
    disc.disc((0, 0, 0), r, 0.05, "gold", bone, r=0.012)
    for z in (0.026, -0.026):
        disc.ring((0, 0, z), r - 0.024, 0.021, "gold", bone)
    disc.ball((0, 0, 0.026), (0.092, 0.092, 0.03), "gold", bone, k=0.004)
    for i in range(8):
        a = math.tau * i / 8
        d = np.array([math.cos(a), math.sin(a), 0])
        side = np.array([-d[1], d[0], 0])
        disc.limb(d * 0.125 + (0, 0, 0.026), d * (0.215 if i % 2 == 0 else 0.185) + side * 0.02 + (0, 0, 0.026), 0.024, 0.009, "gold", bone)
    disc.ball((0.1, 0.0, -0.026), (0.075, 0.075, 0.028), "silver", bone, k=0.004)
    for q, bend in ((-1, 0.09), (0, 0.0), (1, 0.09)):
        disc.tube([(0.07, 0.045 * q, -0.028), (-0.04, 0.045 * q + bend * q * 0.5, -0.028), (-0.18 + 0.05 * abs(q), (0.045 + bend) * q, -0.028)], [0.026, 0.02, 0.007], "silver", bone, k=0.006)
    disc.half((0, 0, -0.004), (0, 0, 1), op="paint", color="silver")
    disc.at()


def paint_coin(c, at):
    disc = c.on("coin")
    q = c.p - np.asarray(at)
    r = np.hypot(q[:, 0], q[:, 1])
    flat = (np.abs(q[:, 2]) < 0.034) & (r < RADIUS - 0.045)
    c.brush(disc * flat * (q[:, 2] > 0) * (np.abs(c.n[:, 2]) > 0.7), "#c97a1c", 0.75)
    c.brush(disc * flat * (q[:, 2] < 0) * (np.abs(c.n[:, 2]) > 0.7), "#4f7f9e", 0.8)
    # The edge is milled.
    a = np.arctan2(q[:, 1], q[:, 0]) / math.tau * 60
    c.brush(disc * (r > RADIUS - 0.006) * ramp(0.2, 0.1, np.abs(a % 1 - 0.5)), "#a5641c", 0.7)
    c.brush(disc * ramp(0.6, 0.75, noise(c.p, 14, 14, 14, 3.0)), "#fff0c0", 0.25)


def _diamonds(c, mask, size, color, strength):
    """Harlequin pattern that follows angle and height."""
    a = np.arctan2(c.p[:, 1], c.p[:, 0]) / math.tau * 12
    h = c.p[:, 2] / size
    u, v = (a + h) % 1, (a - h) % 1
    c.brush(mask * ((u < 0.5) & (v < 0.5)), color, strength)


def decorate(c):
    front, ay, y, z = paint_face(c, "face", SKULL, iris="#2fb6a8", brow="#4a2740", lips="#b34a45", blush="#e06a50", anger=-0.35, squint=1.0)
    # A grin that goes from one side to the other and could go further.
    curve = 1.826 + 5.2 * ay**2
    grin = front * (ay < 0.088)
    c.brush(grin * ramp(0.019, 0.015, np.abs(z - curve)), "#6b2028", 1.0)
    c.brush(grin * (ay < 0.08) * ramp(0.0125, 0.0095, np.abs(z - curve)), "#fffaf0", 1.0)
    c.brush(grin * (ay < 0.08) * ramp(0.0125, 0.0095, np.abs(z - curve)) * (np.abs((y / 0.0185) % 1 - 0.5) > 0.43), "#c9b9a6", 0.8)
    # One gold tooth, and half of the face is painted for the show.
    c.brush(grin * (np.abs(y - 0.03) < 0.009) * (np.abs(z - curve) < 0.01), "#f0b63a", 1.0, shine=0.6)
    star = front * (np.abs(y - 0.063) < 0.05) * (np.abs(np.abs(y - 0.063) / 0.02 + np.abs(z - 1.905) / 0.05) < 1) * (np.abs(z - 1.94) > 0.022)
    c.brush(star, "#1f9ea6", 0.9)
    for layer in ("coat", "sleeves", "tails"):
        for color, dark, light in (("sun", "#d98a1c", "#ffd05e"), ("teal", "#147585", "#48c3c2")):
            cloth = c.on(layer, color)
            c.brush(cloth * ramp(0.52, 0.72, noise(c.p, 6, 6, 4, 9.0)), light, 0.4)
            if layer == "coat":
                _diamonds(c, cloth, 0.145, dark, 0.55)
    for color, dark in (("sun", "#cf7f1d"), ("teal", "#126a78")):
        cloth = c.on("breeches", color)
        c.brush(cloth * (np.abs((np.arctan2(c.p[:, 1] - np.sign(c.p[:, 1]) * 0.14, c.p[:, 0]) / math.tau * 7) % 1 - 0.5) < 0.2), dark, 0.55)
        crown = c.on("hat", color)
        c.brush(crown * ramp(0.5, 0.7, noise(c.p, 7, 7, 7, 4.0)), dark, 0.45)
    h = c.p[:, 2]
    stripes = c.on("stockings", "cream")
    c.brush(stripes * (np.abs((h / 0.085) % 1 - 0.5) < 0.24) * (c.p[:, 1] > 0), "#d9443f", 0.9)
    c.brush(stripes * (np.abs((h / 0.085) % 1 - 0.5) < 0.24) * (c.p[:, 1] < 0), "#2a2d52", 0.9)
    ruff = c.on("ruff")
    c.brush(ruff * ramp(0.24, 0.27, np.hypot(c.p[:, 0], c.p[:, 1])), "#f0b63a", 0.75)
    hair = c.on("hair")
    c.brush(hair * ramp(0.5, 0.7, noise(c.p, 9, 22, 9, 5.0)), "#7d3f62", 0.6)
    paint_coin(c, COIN)
