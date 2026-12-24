"""Components: raw parts from which the finished items are made."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from forge.shapes import turn
from .items_kit import LEAN, flame, flat, part, wrap


def whetted_shard(m):
    steel = part(m, "shard", 1500)
    steel.at((0, 0, 0), LEAN)
    flat(steel, [(-0.14, -0.4), (0.12, -0.44), (0.22, -0.05), (0.13, 0.34), (-0.05, 0.74), (-0.17, 0.3), (-0.2, 0.05)], 0.11, "steel", r=0.008)
    # The ground edge.
    steel.half((0.05, 0.1, 0), (-0.8, -0.5, -0.06), op="cut", color="silver")
    grip = part(m, "wrap", 1200)
    grip.at((0, 0, 0), LEAN)
    for i in range(5):
        grip.box((0, -0.02, -0.5 + i * 0.075), (0.17, 0.34, 0.085), "leather_red" if i % 2 else "leather", r=0.035, rot=turn(x=9 if i % 2 else -7))
    grip.tube([(0.05, 0.13, -0.5), (0.06, 0.28, -0.56), (0.05, 0.36, -0.7)], [0.04, 0.035, 0.012], "leather_red", k=0.02)


def heavy_maul_head(m):
    iron = part(m, "head", 1700)
    iron.at((0, 0, 0.12), turn(x=12) @ turn(z=-32))
    iron.box((0, 0, 0), (0.42, 0.62, 0.42), "iron", r=0.05)
    for q in (-1, 1):
        iron.box((0, 0.4 * q, 0), (0.54, 0.24, 0.54), "iron_dark", r=0.05, k=0.02)
        iron.box((0, 0.53 * q, 0), (0.46, 0.06, 0.46), "steel", r=0.03)
    iron.box((0, 0, 0), (0.48, 0.17, 0.48), "brass_dark", r=0.03)
    iron.rough(0.007, 12)
    wood = part(m, "stub", 900)
    wood.at((0, 0, 0.12), turn(x=12) @ turn(z=-32))
    wood.limb((0, 0, 0.27), (0, 0, -0.6), 0.09, 0.1, "wood")
    for y, z, a in ((0.05, -0.62, 24), (-0.06, -0.56, -30)):
        wood.box((0, y, z), (0.4, 0.1, 0.24), "wood_pale", op="cut", rot=turn(x=a))


def splitwood_limb(m):
    wood = part(m, "limb", 2000)
    wood.tube([(0, -0.52, -0.5), (0, -0.2, -0.32), (0, 0.06, -0.04), (0, 0.22, 0.26), (0, 0.26, 0.6)], [0.1, 0.125, 0.115, 0.085, 0.035], "wood", k=0.05)
    wood.tube([(0, 0.02, -0.08), (0, 0.32, 0.06), (0, 0.5, 0.28), (0, 0.54, 0.46)], [0.09, 0.07, 0.05, 0.02], "wood_pale", k=0.03)
    # Splinters where it was torn.
    for y, z, a in ((0.2, 0.12, 0.2), (0.27, 0.18, 0.13), (0.14, 0.14, 0.1)):
        wood.limb((0.03, y - 0.04, z - 0.1), (0.03, y + a * 0.4, z + a), 0.03, 0.006, "wood_pale")
    wood.box((0, 0.27, 0.6), (0.2, 0.07, 0.03), "wood_dark", op="cut", rot=turn(x=-20))
    wrap(wood, (0, -0.4, -0.44), (0, -0.14, -0.26), 0.128, "teal_cloth", 5, 0.034)


def keen_eyeglass(m):
    tube = part(m, "tubes", 2400)
    tube.at((0, 0.04, 0), turn(x=-52) @ turn(y=16))
    for z, r, h, color in ((-0.42, 0.13, 0.34, "brass"), (-0.1, 0.165, 0.36, "leather"), (0.32, 0.215, 0.5, "brass")):
        tube.disc((0, 0, z), r, h, color, r=0.015)
    for z, r in ((-0.58, 0.155), (-0.26, 0.185), (0.08, 0.235), (0.57, 0.25)):
        tube.ring((0, 0, z), r - 0.02, 0.03, "brass_dark" if z > 0.5 else "brass")
    tube.disc((0, 0, 0.6), 0.2, 0.09, "glassware", r=0.03, op="cut")
    glass = part(m, "glass", 500)
    glass.at((0, 0.04, 0), turn(x=-52) @ turn(y=16))
    glass.ball((0, 0, 0.55), (0.205, 0.205, 0.07), "glassware")


def barbed_tooth(m):
    tooth = part(m, "tooth", 1900)
    tooth.tube([(0, -0.26, 0.4), (0, -0.2, 0.12), (0, -0.04, -0.18), (0, 0.22, -0.44), (0, 0.56, -0.58)], [0.23, 0.21, 0.165, 0.095, 0.006], "bone", k=0.16)
    # Barbs on the inner side, all pointing back.
    for y, z, s in ((0.0, 0.14, 0.23), (0.13, -0.08, 0.2), (0.3, -0.28, 0.16)):
        flat(tooth, [(y - 0.1, z - 0.1), (y + s * 0.95, z + s * 0.9), (y + 0.02, z - 0.16)], 0.1, "bone", r=0.02, k=0.03)
    root = part(m, "root", 1000)
    root.lathe((0, -0.28, 0.44), [(0, -0.13), (0.24, -0.13), (0.255, -0.02), (0.18, 0.06), (0, 0.08)], "brass", r=0.012, rot=turn(x=14))
    root.ring((0, -0.31, 0.58), 0.08, 0.03, "brass", rot=turn(y=90))
    root.tube([(0, -0.31, 0.66), (0, -0.56, 0.56), (0, -0.6, 0.2)], 0.03, "leather_red", k=0.01)

    def touch(c):
        t = c.on("tooth")
        c.brush(t * ramp(0.02, 0.36, c.p[:, 2]), "#c26a4a", 0.6)
        c.brush(t * ramp(0.52, 0.64, noise(c.p, 12, 12, 4, 4.0)), "#fffaf0", 0.4)

    m.touches.append(touch)


def piercers_awl(m):
    grip = part(m, "grip", 1300)
    grip.at((0, 0, 0), turn(x=-138))
    grip.lathe((0, 0, -0.42), [(0, -0.22), (0.13, -0.2), (0.21, -0.08), (0.19, 0.06), (0.1, 0.2), (0.12, 0.28), (0, 0.28)], "wood", r=0.02)
    grip.ring((0, 0, -0.44), 0.2, 0.018, "brass")
    steel = part(m, "spike", 1200)
    steel.at((0, 0, 0), turn(x=-138))
    steel.lathe((0, 0, 0), [(0, -0.16), (0.15, -0.16), (0.15, -0.08), (0.07, -0.04), (0.058, 0.3), (0.0, 0.8)], "steel", r=0.006)
    steel.ring((0, 0, -0.12), 0.14, 0.028, "brass")


def tallow_wand(m):
    stick = part(m, "stick", 1300)
    stick.tube([(0, -0.46, -0.66), (0, -0.28, -0.36), (0, -0.16, -0.18), (0, 0.06, 0.02)], [0.05, 0.06, 0.055, 0.07], "wood_dark", k=0.04)
    stick.tube([(0, -0.18, -0.2), (0, -0.02, -0.26), (0, 0.04, -0.36)], [0.045, 0.03, 0.012], "wood_dark", k=0.04)
    wax = part(m, "wax", 1700)
    wax.limb((0, 0.0, -0.05), (0, 0.24, 0.24), 0.14, 0.12, "cream", k=0.02)
    for x, y, z, down in ((0.1, 0.02, 0.02, 0.24), (0.11, 0.14, 0.1, 0.32), (0.06, 0.26, 0.2, 0.2), (0.08, -0.06, 0.0, 0.14)):
        wax.limb((x, y, z), (x, y, z - down), 0.045, 0.035, "cream", k=0.03)
        wax.ball((x, y, z - down), 0.048, "cream", k=0.02)
    wax.limb((0, 0.24, 0.3), (0, 0.27, 0.4), 0.018, 0.014, "night")
    fire = part(m, "fire", 700)
    flame(fire, (0, 0.29, 0.47), 0.4, "ember", "sun", 0.05)


def prism_core(m):
    core = part(m, "core", 1500)
    core.at((0, 0, 0), turn(z=30) @ turn(x=18))
    core.ball((0, 0, 0), 0.4, "violet")
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(22):
        up = 1 - (i + 0.5) / 11
        side = math.sqrt(max(0, 1 - up * up))
        n = np.array([math.cos(i * golden) * side, math.sin(i * golden) * side, up])
        core.half(n * 0.32, -n, op="cut", color="violet")
    ring = part(m, "ring", 1700)
    # It hangs in a triangle of silver, the frame of an old prism.
    tips = [np.array([0.0, 0.78 * math.cos(a), 0.78 * math.sin(a)]) for a in (math.pi / 2, math.pi * 7 / 6, -math.pi / 6)]
    for a, b in zip(tips, tips[1:] + tips[:1]):
        ring.limb(a, b, 0.055, 0.055, "silver")
        ring.limb((a + b) / 2, (a + b) / 2 * 0.72, 0.07, 0.02, "silver", k=0.02)
    for a in tips:
        ring.ball(a, 0.105, "brass")

    def touch(c):
        g = c.on("core")
        facet = np.sin(np.round(c.n[:, 1] * 5) * 12.9 + np.round(c.n[:, 2] * 5) * 78.2) * 43758.5
        facet -= np.floor(facet)
        c.brush(g, "#8f63e8", 0.7, shine=0.5)
        c.brush(g * ramp(0.5, 0.9, facet), "#e0ccff", 0.8)
        c.brush(g * ramp(0.35, 0.05, facet), "#4a2a9c", 0.8)
        d = Drawing(c, g & (c.n[:, 0] > 0.05), c.p[:, 1], c.p[:, 2], 0.02)
        d.light(d.r - 0.11, "glow_violet", halo=0.1)

    m.touches.append(touch)


def ink_phial(m):
    glass = part(m, "bottle", 1700)
    glass.at((0, 0, -0.06), turn(z=-24))
    glass.box((0, 0, -0.18), (0.56, 0.66, 0.5), "navy", r=0.1)
    glass.lathe((0, 0, 0), [(0, 0), (0.17, 0.0), (0.14, 0.12), (0.15, 0.2), (0.21, 0.24), (0.2, 0.3), (0, 0.3)], "navy", r=0.01, k=0.05)
    cork = part(m, "cork", 700)
    cork.at((0, 0, -0.06), turn(z=-24))
    cork.cone((0, 0, 0.36), 0.2, 0.13, 0.16, "wood_pale", r=0.02)
    label = part(m, "label", 900)
    label.at((0, 0, -0.06), turn(z=-24))
    label.box((0.27, 0, -0.18), (0.05, 0.4, 0.28), "paper", r=0.012)
    # One drop has run over the shoulder.
    label.tube([(0.2, 0.15, 0.2), (0.24, 0.24, 0.06), (0.3, 0.26, -0.12), (0.31, 0.26, -0.32)], [0.03, 0.035, 0.035, 0.06], "blue", k=0.02)

    def touch(c):
        c.brush(c.on("bottle"), "#3f59a8", 0.3, shine=0.55)
        d = Drawing(c, c.on("label", "paper"), c.p[:, 1] * 1.1, c.p[:, 2] + 0.24, 0.01)
        d.fill(np.maximum(np.hypot(d.u, d.v + 0.02) - 0.075, -9), "#2b3a68", 1.0)
        d.fill(d.polygon([(-0.06, 0.01), (0.06, 0.01), (0.0, 0.12)]), "#2b3a68", 1.0)

    m.touches.append(touch)


def metronome(m):
    case = part(m, "case", 1500)
    case.at((0, 0, 0), turn(z=-22))
    outline = [(-0.42, -0.55), (0.42, -0.55), (0.17, 0.5), (-0.17, 0.5)]
    flat(case, outline, 0.46, "wood", r=0.03)
    flat(case, [(-0.3, -0.36), (0.3, -0.36), (0.13, 0.42), (-0.13, 0.42)], 0.2, "wood_dark", x=0.23, op="cut", r=0.01)
    case.box((0, 0, -0.57), (0.58, 0.94, 0.1), "wood_dark", r=0.025)
    arm = part(m, "arm", 1200)
    arm.at((0.2, 0, -0.34), turn(z=-22) @ turn(x=-19))
    arm.limb((0.02, 0, 0), (0.02, 0, 0.95), 0.026, 0.022, "silver")
    arm.box((0.03, 0, 0.6), (0.1, 0.2, 0.14), "brass", r=0.03)
    arm.ball((0.03, 0, 0.0), 0.06, "brass")

    def touch(c):
        face = c.on("case", "wood_dark") * (c.p[:, 2] > -0.45)
        c.brush(face, "#e8d3a4", 0.85)
        c.brush(face * ramp(0.012, 0.006, np.abs((c.p[:, 2] / 0.12) % 1 - 0.5) * 0.12) * (np.abs(c.p[:, 1]) < 0.09), "#4a2d19", 0.9)

    m.touches.append(touch)


def hide_wrap(m):
    roll = part(m, "hide", 2200)
    roll.at((0, 0, -0.02), turn(x=-14) @ turn(z=-30))
    for i, (r, z) in enumerate(((0.3, 0.02), (0.2, 0.05), (0.1, 0.07))):
        roll.ring((0.0, 0.0, 0.0), r, 0.05, "leather" if i % 2 == 0 else "linen", rot=turn(x=90), tall=1.0)
    roll.disc((0, 0, 0), 0.35, 0.96, "linen", r=0.09, rot=turn(x=90))
    for y in (-0.5, 0.5):
        for i, r in enumerate((0.25, 0.15)):
            roll.ring((0, y, 0), r, 0.024, "leather_dark", op="cut", rot=turn(x=90))
        roll.ball((0, y, 0), 0.05, "leather_dark", op="cut")
    roll.box((0.16, 0.0, -0.36), (0.3, 0.9, 0.1), "leather", r=0.04, rot=turn(y=-24))
    roll.rough(0.03, 15)
    cord = part(m, "cord", 1200)
    cord.at((0, 0, -0.02), turn(x=-14) @ turn(z=-30))
    for y in (-0.24, 0.24):
        cord.ring((0, y, 0), 0.365, 0.04, "leather_red", rot=turn(x=90))
        cord.ball((0.34, y, 0.14), 0.07, "leather_red")


def plated_vest(m):
    vest = part(m, "vest", 2200)
    vest.ball((0, 0, 0.12), (0.26, 0.42, 0.4), "leather_dark", k=0.05)
    vest.limb((0, 0, 0.05), (0, 0, -0.42), 0.34, 0.3, "leather_dark", k=0.1, flat=1.0)
    vest.half((0, 0, -0.52), (0, 0, 1), op="cut")
    for q in (-1, 1):
        vest.ball((0, 0.44 * q, 0.2), 0.19, "night", op="cut", k=0.03)
        vest.limb((0, 0.24 * q, 0.42), (0, 0.27 * q, 0.6), 0.09, 0.07, "leather", k=0.03)
    vest.ball((0, 0, 0.6), (0.4, 0.17, 0.2), "night", op="cut", k=0.02)
    plates = part(m, "plates", 3000)
    plates.ball((0, 0, 0.1), (0.31, 0.44, 0.4), "steel_dark", k=0.05)
    plates.limb((0, 0, 0.05), (0, 0, -0.42), 0.375, 0.335, "steel_dark", k=0.1)
    for z, normal in ((0.36, -1), (-0.5, 1)):
        plates.half((0, 0, z), (0, 0, normal), op="cut", color="steel_dark")
    plates.half((0.05, 0, 0), (1, 0, 0), op="cut", color="steel_dark")
    for q in (-1, 1):
        plates.ball((0, 0.47 * q, 0.24), 0.2, "steel_dark", op="cut")
        plates.box((0.2, 0.135 * q, 0), (0.7, 0.026, 1.4), "iron_dark", op="cut")
    for z in (0.15, -0.06, -0.27):
        plates.box((0.2, 0, z), (0.7, 1.4, 0.026), "iron_dark", op="cut")
        for q in (-1, 1):
            plates.ball((0.375 if z < 0 else 0.35, 0.07 * q, z + 0.06), 0.026, "brass")


def woven_charm(m):
    yarn = part(m, "yarn", 2600)
    colors = ["cream", "coral", "teal_cloth", "gold_cloth", "coral", "cream"]
    # Threads laid around a cross, one square after the other.
    for i, color in enumerate(colors):
        s = 0.09 + i * 0.075
        for q in range(4):
            a, b = math.tau * q / 4, math.tau * (q + 1) / 4
            lift = 0.05 - i * 0.008
            yarn.limb((lift, s * math.cos(a), s * math.sin(a) + 0.12), (lift, s * math.cos(b), s * math.sin(b) + 0.12), 0.042, 0.042, color)
    sticks = part(m, "sticks", 1500)
    sticks.limb((0, -0.6, 0.12), (0, 0.6, 0.12), 0.034, 0.034, "wood_dark")
    sticks.limb((0, 0, -0.5), (0, 0, 0.72), 0.034, 0.034, "wood_dark")
    for y, z in ((-0.6, 0.12), (0.6, 0.12), (0, -0.48)):
        sticks.ball((0, y, z), 0.06, "blue")
        for k in (-1, 0, 1):
            sticks.limb((0, y + 0.02 * k, z - 0.05), (0, y + 0.06 * k, z - 0.28), 0.028, 0.034, "coral" if z > 0 else "gold_cloth")


def veil_cloth(m):
    veil = part(m, "veil", 2600)
    # Hangs in deep folds from a brooch.
    for i in range(7):
        t = (i - 3) / 3
        low = -0.62 + 0.12 * abs(t) + 0.05 * (i % 2)
        veil.tube([(0.03, 0.07 * t, 0.42), (0.06 * math.cos(i * 2), 0.26 * t, 0.1), (0.05 * math.cos(i * 3), 0.5 * t, low)], [0.07, 0.115, 0.13], "mist", k=0.05)
    veil.half((0, 0, -0.6), (0, 0, 1), op="cut")
    pin = part(m, "brooch", 1000)
    pin.disc((0.1, 0, 0.46), 0.17, 0.08, "silver", r=0.03, rot=turn(y=90))
    pin.disc((0.14, 0, 0.46), 0.09, 0.07, "glow_blue", r=0.03, rot=turn(y=90))
    pin.limb((0.06, -0.36, 0.54), (0.06, 0.34, 0.4), 0.022, 0.014, "silver")

    def touch(c):
        v = c.on("veil")
        z, y = c.p[:, 2], c.p[:, 1]
        c.brush(v * ramp(-0.1, 0.4, z), "#e6eefc", 0.5)
        hem = np.abs(z + 0.45 - 0.13 * (y / 0.5) ** 2)
        c.brush(v * ramp(0.035, 0.028, hem), "#5f6fb8", 0.9)
        star = np.hypot((y * 5) % 1 - 0.5, (z * 5 + np.floor(y * 5) * 0.5) % 1 - 0.5)
        c.brush(v * ramp(0.16, 0.1, star) * (z > -0.4), "#7f90d0", 0.8)

    m.touches.append(touch)


def ox_heart(m):
    heart = part(m, "heart", 1900)
    for q in (-1, 1):
        heart.ball((0, 0.2 * q, 0.1), (0.24, 0.27, 0.27), "wine", k=0.08)
        heart.limb((0, 0.2 * q, 0.02), (0, 0.0, -0.52), 0.24, 0.06, "wine", k=0.08)
    horns = part(m, "horns", 1500)
    for q in (-1, 1):
        horns.tube([(0, 0.2 * q, 0.3), (0.02, 0.42 * q, 0.4), (0.04, 0.6 * q, 0.56), (0.04, 0.56 * q, 0.76)], [0.1, 0.085, 0.055, 0.01], "bone", k=0.04)
        horns.ring((0, 0.29 * q, 0.34), 0.1, 0.032, "brass", rot=turn(x=62 * q))
    horns.ring((0.24, 0, -0.16), 0.13, 0.03, "brass", rot=turn(y=78))

    def touch(c):
        c.brush(c.on("heart"), "#c43a3c", 0.55, shine=0.35)
        c.brush(c.on("heart") * ramp(0.52, 0.62, noise(c.p, 5, 5, 5, 3.0)), "#ef7a62", 0.4)

    m.touches.append(touch)


def giants_rib(m):
    bone = part(m, "rib", 2200)
    path = [(0, 0.62 * math.cos(a) - 0.08, 0.66 * math.sin(a) - 0.12) for a in np.linspace(math.radians(-38), math.radians(172), 9)]
    bone.tube(path, [0.07, 0.1, 0.115, 0.12, 0.12, 0.115, 0.11, 0.115, 0.13], "bone", k=0.08)
    end = path[-1]
    bone.ball((0, end[1] - 0.07, end[2] - 0.05), 0.12, "bone", k=0.05)
    bone.ball((0, end[1] + 0.07, end[2] - 0.09), 0.115, "bone", k=0.05)
    bone.rough(0.01, 8)
    band = part(m, "bands", 1300)
    for i in (3, 4):
        a, b = np.array(path[i]), np.array(path[i + 1])
        wrap(band, a, b, 0.125, "teal_cloth", 3, 0.032)

    def touch(c):
        b = c.on("rib")
        c.brush(b * ramp(0.5, 0.38, noise(c.p, 14, 14, 14, 3.0)), "#a08a66", 0.6)
        c.brush(b * ramp(0.02, 0.008, np.abs(noise(c.p, 4, 4, 4, 8.0) - 0.5)), "#7a6448", 0.7)

    m.touches.append(touch)


def healers_thread(m):
    spool = part(m, "spool", 1400)
    spool.at((0, -0.08, -0.04), turn(x=-14) @ turn(y=12))
    for z in (-0.42, 0.42):
        spool.disc((0, 0, z), 0.34, 0.12, "wood", r=0.03)
        spool.disc((0, 0, z * 1.15), 0.12, 0.05, "wood_dark", r=0.015)
    yarn = part(m, "yarn", 1900)
    yarn.at((0, -0.08, -0.04), turn(x=-14) @ turn(y=12))
    yarn.disc((0, 0, 0), 0.24, 0.72, "teal_cloth", r=0.02)
    for i in range(8):
        yarn.ring((0, 0, -0.31 + i * 0.088), 0.245, 0.045, "glow_teal" if i % 3 == 1 else "teal_cloth", rot=turn(x=5))
    needle = part(m, "needle", 1300)
    needle.limb((0.32, 0.56, 0.62), (0.36, 0.2, -0.62), 0.035, 0.008, "silver")
    needle.ring((0.32, 0.575, 0.67), 0.05, 0.022, "silver", rot=turn(y=90), tall=1.0)
    needle.tube([(0.24, 0.12, 0.2), (0.3, 0.34, 0.3), (0.32, 0.46, 0.5), (0.33, 0.57, 0.67), (0.33, 0.68, 0.5), (0.33, 0.66, 0.22)], 0.018, "glow_teal", k=0.01)


def quick_buckle(m):
    metal = part(m, "buckle", 2200)
    metal.at((0, -0.02, 0), turn(z=-16) @ turn(x=12))
    corners = [(0, -0.34, -0.42), (0, 0.34, -0.42), (0, 0.34, 0.42), (0, -0.34, 0.42)]
    for a, b in zip(corners, corners[1:] + corners[:1]):
        metal.limb(a, b, 0.085, 0.085, "brass", k=0.03)
    metal.limb((0.1, -0.34, 0), (0.17, 0.42, 0.0), 0.06, 0.045, "silver")
    metal.ring((0.03, -0.34, 0), 0.085, 0.045, "silver", rot=turn(x=90))
    strap = part(m, "strap", 1600)
    strap.at((0, -0.02, 0), turn(z=-16) @ turn(x=12))
    strap.box((-0.02, -0.56, 0), (0.09, 0.46, 0.5), "leather_red", r=0.03)
    # The free end tapers to a point, with three holes.
    flat(strap, [(-0.3, -0.24), (0.62, -0.24), (0.84, 0), (0.62, 0.24), (-0.3, 0.24)], 0.08, "leather_red", x=0.05, r=0.025)
    for y in (0.5, 0.63):
        strap.ball((0.09, y, 0), 0.045, "leather_dark", op="cut")
    for z in (-0.19, 0.19):
        strap.limb((0.09, -0.24, z), (0.09, 0.6, z), 0.014, 0.014, "cream")


def rusted_pin(m):
    # A safety pin as long as an arm, half open.
    pin = part(m, "pin", 2400)
    pin.at((0, 0.02, -0.02), turn(x=-46))
    pin.tube([(0, -0.14, 0.42), (0, -0.13, -0.42)], 0.042, "rust", k=0.02)
    pin.ring((0, 0.0, -0.5), 0.12, 0.042, "rust")
    pin.ring((0, 0.0, -0.5), 0.12, 0.042, "rust", rot=turn(y=90))
    pin.tube([(0, 0.11, -0.46), (0, 0.2, 0.0), (0, 0.32, 0.44), (0, 0.36, 0.6)], [0.042, 0.04, 0.032, 0.006], "steel_dark", k=0.02)
    cap = part(m, "cap", 1000)
    cap.at((0, 0.02, -0.02), turn(x=-46))
    cap.box((0, -0.04, 0.5), (0.17, 0.32, 0.24), "rust_dark", r=0.06)
    cap.ball((0, -0.03, 0.62), (0.085, 0.15, 0.09), "rust_dark", k=0.03)
    cap.box((0, 0.1, 0.4), (0.08, 0.14, 0.2), "rust_dark", op="cut", r=0.02)

    def touch(c):
        spots = noise(c.p, 10, 10, 10, 3.0)
        rust = c.on("pin", "rust") | c.on("cap")
        c.brush(rust, "#a9adb8", 0.55, shine=0.4)
        c.brush(rust * ramp(0.46, 0.53, spots), "#d9702c", 0.95, shine=0.0)
        c.brush(rust * ramp(0.58, 0.66, spots), "#7a3420", 0.8)

    m.touches.append(touch)


ITEMS = {
    f.__name__: f
    for f in (
        whetted_shard, heavy_maul_head, splitwood_limb, keen_eyeglass, barbed_tooth, piercers_awl, tallow_wand, prism_core, ink_phial,
        metronome, hide_wrap, plated_vest, woven_charm, veil_cloth, ox_heart, giants_rib, healers_thread, quick_buckle, rusted_pin,
    )
}
