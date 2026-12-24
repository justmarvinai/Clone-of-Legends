"""Finished items for marksmen, fighters and assassins."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn
from .items_kit import LEAN, blade, curve, flame, flat, part, wrap


def sunsplitter(m):
    # The sun itself is the axe head, and it is split.
    head = part(m, "head", 2400)
    head.at((0, 0.1, 0.18), turn(x=-24) @ turn(z=-14))
    for q in (-1, 1):
        moon = [(0.09 * q + 0.5 * q * math.sin(a), 0.5 * math.cos(a)) for a in np.linspace(0.02, math.pi - 0.02, 14)]
        flat(head, moon, 0.13, "brass", r=0.02)
        for i in range(5):
            a = math.pi * (i + 0.5) / 5
            head.limb((0, 0.09 * q + 0.46 * q * math.sin(a), 0.46 * math.cos(a)), (0, 0.09 * q + 0.7 * q * math.sin(a), 0.7 * math.cos(a)), 0.07, 0.008, "brass", k=0.02)
        head.ring((0.05, 0.02 * q, 0), 0.3, 0.02, "brass_dark")
    glow = part(m, "crack", 900)
    glow.at((0, 0.1, 0.18), turn(x=-24) @ turn(z=-14))
    flat(glow, [(-0.05, 0.62), (0.05, 0.3), (-0.02, 0.1), (0.06, -0.1), (-0.03, -0.3), (0.03, -0.55), (-0.06, -0.3), (0.01, -0.1), (-0.07, 0.1), (0.0, 0.3)], 0.1, "ember", r=0.004)
    haft = part(m, "haft", 1100)
    haft.at((0, 0.1, 0.18), turn(x=-24) @ turn(z=-14))
    haft.limb((-0.02, 0, 0.1), (0, 0, -1.0), 0.055, 0.06, "wood_dark")
    wrap(haft, (0, 0, -0.66), (0, 0, -0.92), 0.062, "red", 4, 0.026)


def weathervane(m):
    metal = part(m, "vane", 2600)
    metal.at((0, 0, 0.08), turn(x=9) @ turn(z=-14))
    metal.limb((0, -0.62, 0), (0, 0.5, 0), 0.036, 0.036, "brass", k=0.0)
    flat(metal, [(0.42, -0.17), (0.78, 0), (0.42, 0.17)], 0.07, "brass", r=0.015)
    flat(metal, [(-0.82, 0.2), (-0.56, 0.12), (-0.5, 0), (-0.56, -0.12), (-0.82, -0.2), (-0.72, 0)], 0.06, "brass", r=0.012)
    # A hare runs on the arrow, always into the wind.
    metal.ball((0, -0.06, 0.24), (0.055, 0.25, 0.125), "copper", k=0.04)
    metal.ball((0, 0.24, 0.34), (0.05, 0.11, 0.085), "copper", k=0.05)
    for lift, far in ((0.15, 0.32), (0.09, 0.4)):
        metal.limb((0, 0.2, 0.39), (0, 0.24 - far * 0.75, 0.42 + lift), 0.034, 0.022, "copper", k=0.02)
    metal.limb((0, 0.12, 0.2), (0, 0.38, 0.1), 0.04, 0.022, "copper", k=0.03)
    metal.limb((0, -0.24, 0.2), (0, -0.46, 0.08), 0.06, 0.022, "copper", k=0.03)
    metal.ball((0, -0.31, 0.32), 0.05, "cream", k=0.02)
    metal.at()
    metal.limb((0, 0, 0.1), (0, 0, -0.66), 0.038, 0.044, "iron")
    metal.ball((0, 0, -0.1), 0.075, "iron")
    for q in (-1, 1):
        metal.limb((0, 0, -0.34), (0, 0.32 * q, -0.34), 0.026, 0.026, "iron")
        metal.ball((0, 0.34 * q, -0.34), 0.06, "iron")
    metal.disc((0, 0, -0.66), 0.2, 0.08, "iron", r=0.02)


def _bow(layer, color, reach=0.72, deep=0.34, thick=0.07):
    """A bow whose string runs from the upper left to the lower right."""
    path = []
    for i in range(11):
        t = -1 + i / 5
        path.append((0, deep * (1 - t * t) - 0.12 + 0.1 * max(0, abs(t) - 0.78) / 0.22, reach * t))
    layer.tube(path, [thick * (0.42 + 0.6 * (1 - abs(-1 + i / 5)) ** 0.5) for i in range(11)], color, k=0.03)
    return path


def splinterstring(m):
    wood = part(m, "bow", 1900)
    wood.at((0, -0.12, -0.12), turn(x=-45))
    path = _bow(wood, "wood_pale")
    wrap(wood, (0, 0.2, -0.13), (0, 0.2, 0.13), 0.075, "leather_red", 4, 0.03)
    wood.tube([path[0], (0, -0.3, 0), path[-1]], 0.016, "cream", k=0.001)
    arrows = part(m, "splinters", 2400)
    # One arrow leaves, three splinters arrive.
    for a in (-17, 0, 17):
        arrows.at((0.05, -0.12, -0.12), turn(x=-45) @ turn(x=a))
        far = 0.98 if a == 0 else 0.86
        arrows.limb((0, -0.28 if a == 0 else 0.3, 0), (0, far - 0.16, 0), 0.026, 0.026, "wood_pale")
        flat(arrows, [(far - 0.22, -0.085), (far, 0), (far - 0.22, 0.085), (far - 0.16, 0)], 0.05, "steel", r=0.008)


def tallymark_bow(m):
    wood = part(m, "bow", 2400)
    wood.at((0, -0.02, 0), turn(x=-14) @ turn(z=-10))
    # Broad flat limbs, there is much to write down.
    outer = [(0.36 * (1 - t * t) + 0.02, 0.8 * t) for t in np.linspace(-1, 1, 15)]
    inner = [(0.36 * (1 - t * t) - 0.2 + 0.13 * abs(t) ** 3, 0.8 * t) for t in np.linspace(1, -1, 15)]
    flat(wood, outer + inner, 0.12, "wood", r=0.03)
    for q in (-1, 1):
        wood.box((0, 0.0, 0.78 * q), (0.15, 0.2, 0.1), "bone", r=0.03)
    wood.limb((0, -0.08, 0.76), (0, -0.08, -0.76), 0.016, 0.016, "cream")
    wrap(wood, (0, 0.25, -0.12), (0, 0.25, 0.12), 0.12, "leather_dark", 4, 0.045)
    marks = part(m, "marks", 1500)
    marks.at((0.075, -0.02, 0), turn(x=-14) @ turn(z=-10))
    for z0, q in ((0.42, 1), (-0.42, -1)):
        for i in range(4):
            y = 0.075 + i * 0.052 - 0.03 * abs(i - 1.5)
            marks.limb((0, y - 0.03, z0 - 0.12 + 0.02 * i * -q), (0, y - 0.03, z0 + 0.12 - 0.03 * i * q), 0.018, 0.018, "sun")
        marks.limb((0.01, -0.01, z0 - 0.1), (0.01, 0.25, z0 + 0.08), 0.02, 0.02, "sun")


def red_thread(m):
    steel = part(m, "dagger", 1500)
    steel.at((0, 0, 0), LEAN)
    blade(steel, (0, -0.02), (0, 0.8), 0.23, 0.1, "steel_dark", tip=0.4)
    steel.box((0, 0, -0.06), (0.11, 0.42, 0.085), "brass", r=0.03)
    steel.limb((0, 0, -0.06), (0, 0, -0.46), 0.055, 0.05, "night")
    steel.ball((0, 0, -0.52), 0.085, "brass")
    yarn = part(m, "thread", 2600)
    yarn.at((0, 0, 0), LEAN)
    for i in range(7):
        t = i / 6
        yarn.ring((0, 0, 0.08 + t * 0.42), 0.1, 0.034, "glow_red" if i % 2 else "red", rot=turn(x=24 if i % 2 else 16))
    yarn.at()
    # The loose end makes a slow loop.
    yarn.tube(curve([(0.1, 0.02, 0.02), (0.1, 0.34, -0.12), (0.1, 0.56, -0.34), (0.1, 0.42, -0.56), (0.1, 0.2, -0.44), (0.1, 0.3, -0.24), (0.1, 0.62, -0.18)]), 0.03, "glow_red", k=0.005)


def wallbreaker_bolt(m):
    steel = part(m, "head", 1900)
    steel.at((0, 0.06, 0.02), LEAN)
    # A square drill with four edges.
    steel.lathe((0, 0, 0), [(0, 0.18), (0.24, 0.18), (0.26, 0.28), (0.0, 0.86)], "steel", r=0.01)
    for i in range(4):
        a = 45 + 90 * i
        d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
        steel.half(d * 0.17 + (0, 0, 0.2), -(d + np.array([0, 0, 0.36])), op="cut", color="steel")
    steel.disc((0, 0, 0.14), 0.2, 0.12, "brass", r=0.02)
    shaft = part(m, "shaft", 1700)
    shaft.at((0, 0.06, 0.02), LEAN)
    shaft.limb((0, 0, 0.12), (0, 0, -0.76), 0.085, 0.085, "wood_dark")
    for z in (-0.05, -0.36):
        shaft.ring((0, 0, z), 0.09, 0.034, "iron", tall=1.5)
    for a in (0, 90, 180, 270):
        shaft.at((0, 0.06, 0.02), LEAN @ turn(z=a + 45))
        flat(shaft, [(0.05, -0.44), (0.27, -0.58), (0.27, -0.82), (0.05, -0.74)], 0.03, "red", r=0.008)
    stones = part(m, "stones", 900)
    for y, z, s in ((0.62, 0.2, 0.15), (0.3, 0.66, 0.13), (0.72, 0.02, 0.08), (0.1, 0.62, 0.07)):
        stones.box((0, y, z), (s, s * 1.1, s * 0.9), "stone", r=0.02, rot=turn(20 + y * 90, z * 60, 30))


def last_lamp(m):
    metal = part(m, "lamp", 2600)
    metal.at((0, 0, -0.08), turn(z=-20) @ turn(x=8))
    metal.lathe((0, 0, 0), [(0, -0.52), (0.34, -0.52), (0.36, -0.44), (0.26, -0.36), (0, -0.36)], "iron", r=0.015)
    metal.lathe((0, 0, 0), [(0, 0.2), (0.3, 0.2), (0.28, 0.3), (0.16, 0.34), (0.16, 0.42), (0.21, 0.44), (0.18, 0.5), (0, 0.5)], "iron", r=0.015)
    for q in (-1, 1):
        metal.tube([(0, 0.3 * q, -0.44), (0, 0.37 * q, -0.1), (0, 0.3 * q, 0.24)], 0.035, "iron_dark", k=0.02)
    metal.tube([(0, -0.3, 0.26), (0, -0.34, 0.6), (0, 0, 0.8), (0, 0.34, 0.6), (0, 0.3, 0.26)], 0.03, "iron_dark", k=0.02)
    glass = part(m, "glass", 1400)
    glass.at((0, 0, -0.08), turn(z=-20) @ turn(x=8))
    glass.lathe((0, 0, 0), [(0, -0.36), (0.16, -0.36), (0.25, -0.2), (0.25, 0.04), (0.18, 0.2), (0, 0.2)], "leather_red", r=0.01)
    fire = part(m, "fire", 700)
    fire.at((0, 0, -0.08), turn(z=-20) @ turn(x=8))
    flame(fire, (0.22, 0, -0.18), 0.3, "sun")

    def touch(c):
        g = c.on("glass")
        r = np.hypot(c.p[:, 1] * 1.0, (c.p[:, 2] + 0.2) * 0.8)
        c.brush(g, "#7a1f1a", 0.8, shine=0.5)
        c.brush(g * ramp(0.26, 0.06, r), "#ff9a3c", 0.95)
        crack = np.abs(noise(c.p, 5, 5, 5, 6.0) - 0.5)
        c.brush(g * ramp(0.02, 0.008, crack), "#f6d8b0", 0.8)

    m.touches.append(touch)


def quarrels_end(m):
    head = part(m, "head", 2400)
    head.at((0, 0.06, 0.12), turn(x=-20) @ turn(z=-10))
    # Axe on one side, hammer on the other: both have the last word.
    axe = [(0.08, 0.16), (0.28, 0.2), (0.5, 0.46), (0.62, 0.18), (0.64, -0.08), (0.54, -0.36), (0.3, -0.12), (0.08, -0.1)]
    flat(head, axe, 0.1, "steel", r=0.01)
    head.box((0, -0.2, 0.04), (0.17, 0.3, 0.2), "iron", r=0.02)
    head.box((0, -0.4, 0.04), (0.28, 0.16, 0.32), "iron_dark", r=0.03)
    head.box((0, 0, 0.04), (0.2, 0.2, 0.36), "brass", r=0.03)
    head.lathe((0, 0, 0), [(0, 0.2), (0.075, 0.2), (0.06, 0.32), (0, 0.62)], "steel", r=0.006)
    haft = part(m, "haft", 1300)
    haft.at((0, 0.06, 0.12), turn(x=-20) @ turn(z=-10))
    haft.limb((0, 0, 0.0), (0, 0, -0.95), 0.055, 0.055, "wood_dark")
    wrap(haft, (0, 0, -0.5), (0, 0, -0.8), 0.062, "blue", 5, 0.028)
    haft.tube([(0.08, 0.02, -0.18), (0.1, 0.16, -0.34), (0.08, 0.14, -0.56)], [0.03, 0.05, 0.012], "red", k=0.02)
    haft.tube([(0.08, -0.02, -0.18), (0.1, -0.16, -0.32), (0.08, -0.2, -0.5)], [0.03, 0.05, 0.012], "red", k=0.02)


def twin_verdict(m):
    for i, (q, metal, cloth) in enumerate(((1, "brass", "red"), (-1, "silver", "blue"))):
        g = part(m, f"gavel{i}", 2000)
        g.at((0.12 * (1 - i), 0, -0.04), turn(x=-40 * q))
        g.limb((0, 0, 0.36), (0, 0, -0.72), 0.052, 0.046, "wood_dark")
        g.ball((0, 0, -0.74), 0.075, metal)
        g.disc((0, 0, 0.44), 0.17, 0.3, "wood", r=0.02, rot=turn(x=90))
        # One face is a hammer, the other an edge.
        for s in (-1, 1):
            g.disc((0, 0.2 * s, 0.44), 0.195, 0.1, metal, r=0.02, rot=turn(x=90))
        flat(g, [(0.24 * q, 0.6), (0.46 * q, 0.7), (0.5 * q, 0.44), (0.46 * q, 0.18), (0.24 * q, 0.28)], 0.07, "steel", r=0.01)
        wrap(g, (0, 0, -0.34), (0, 0, -0.64), 0.052, cloth, 5, 0.026)


def butchers_almanac(m):
    book = part(m, "book", 2200)
    frame = turn(z=-26) @ turn(x=10) @ turn(y=-16)
    book.at((0, -0.04, -0.12), frame)
    book.box((0, 0, 0), (0.3, 0.72, 0.86), "paper", r=0.01)
    for x in (-0.16, 0.16):
        book.box((x, 0, 0), (0.05, 0.8, 0.94), "wine", r=0.02)
    book.box((0, -0.39, 0), (0.34, 0.07, 0.94), "wine", r=0.03)
    for z in (-0.28, 0.0, 0.28):
        book.box((0.0, -0.39, z), (0.37, 0.1, 0.06), "brass", r=0.02)
    for y, z in ((0.34, 0.4), (0.34, -0.4)):
        book.box((0.17, y, z), (0.05, 0.13, 0.13), "brass", r=0.015)
    steel = part(m, "cleaver", 1900)
    steel.at((0.16, 0.08, 0.2), frame @ turn(x=-62))
    flat(steel, [(-0.24, -0.16), (0.36, -0.18), (0.36, 0.2), (-0.24, 0.2)], 0.05, "steel", r=0.01)
    steel.ball((0, 0.27, 0.12), 0.05, "steel_dark", op="cut")
    steel.limb((0, -0.24, 0.12), (0, -0.62, 0.16), 0.055, 0.065, "wood_dark")
    for y in (-0.34, -0.5):
        steel.ball((0.05, y, 0.135), 0.024, "brass")


def second_wind_harness(m):
    # Bellows on a chest strap: a second pair of lungs.
    outline = [(0.42 * math.cos(a), 0.42 * math.sin(a) - 0.02) for a in np.linspace(math.radians(-60), math.radians(240), 18)]
    outline += [(-0.1, -0.62), (0.1, -0.62)]
    body = part(m, "bellows", 2600)
    body.at((0, 0.02, 0.06), turn(x=38) @ turn(y=-10))
    for x, grow, color in ((-0.16, 1.0, "wood_dark"), (-0.08, 0.93, "leather_red"), (0.0, 0.86, "leather_dark"), (0.08, 0.93, "leather_red"), (0.17, 1.0, "wood")):
        flat(body, [(y * grow, z * grow) for y, z in outline], 0.07, color, x=x, r=0.03)
    body.disc((0.21, 0, 0.06), 0.15, 0.06, "brass", r=0.02, rot=turn(y=90))
    body.disc((0.24, 0, 0.06), 0.07, 0.05, "night", r=0.01, rot=turn(y=90))
    body.lathe((0.02, 0, -0.62), [(0, 0.06), (0.14, 0.05), (0.09, -0.08), (0.06, -0.24), (0.09, -0.27), (0, -0.27)], "brass", r=0.01)
    for x in (-0.15, 0.16):
        body.limb((x, 0, 0.36), (x, 0, 0.64), 0.055, 0.07, "wood_dark", k=0.02)
    for a in np.linspace(math.radians(-40), math.radians(220), 8):
        body.ball((0.21, 0.36 * math.cos(a), 0.36 * math.sin(a) - 0.02), 0.026, "brass")
    straps = part(m, "straps", 1400)
    straps.at((0, 0.02, 0.06), turn(x=38) @ turn(y=-10))
    straps.box((0.215, 0, -0.27), (0.045, 0.72, 0.1), "teal_cloth", r=0.02)
    for q in (-1, 1):
        straps.tube([(0.2, 0.34 * q, -0.27), (0.0, 0.54 * q, -0.2), (-0.1, 0.62 * q, 0.1), (-0.1, 0.5 * q, 0.42)], 0.05, "teal_cloth", k=0.02)


def hollow_needle(m):
    steel = part(m, "needle", 1900)
    steel.at((0, 0, 0), turn(x=-128))
    steel.lathe((0, 0, 0), [(0, -0.4), (0.075, -0.38), (0.065, 0.2), (0.0, 0.92)], "silver", r=0.004)
    steel.box((0.05, 0, 0.62), (0.08, 0.034, 0.36), "night", op="cut", r=0.01)
    steel.ring((0, 0, -0.44), 0.09, 0.032, "silver", rot=turn(y=90), tall=1.0)
    bulb = part(m, "bulb", 1300)
    bulb.at((0, 0, 0), turn(x=-128))
    bulb.ball((0, 0, -0.1), (0.19, 0.19, 0.24), "glow_green")
    bulb.ring((0, 0, 0.12), 0.1, 0.035, "brass")
    bulb.ring((0, 0, -0.31), 0.1, 0.035, "brass")
    for i in range(3):
        a = math.tau * i / 3
        bulb.tube([(0.1 * math.cos(a), 0.1 * math.sin(a), 0.12), (0.205 * math.cos(a), 0.205 * math.sin(a), -0.1), (0.1 * math.cos(a), 0.1 * math.sin(a), -0.31)], 0.022, "brass", k=0.01)
    drop = part(m, "drop", 500)
    drop.ball((0, 0.7, -0.68), 0.065, "glow_green")
    drop.limb((0, 0.7, -0.66), (0, 0.7, -0.52), 0.05, 0.006, "glow_green", k=0.03)


def cutpurse_gloves(m):
    glove = part(m, "glove", 2400)
    glove.at((0, 0.02, -0.06), turn(z=-14) @ turn(x=10))
    glove.box((0, 0, 0.0), (0.2, 0.46, 0.46), "leather_dark", r=0.09, k=0.05)
    for i, (y, far) in enumerate(((-0.175, 0.5), (-0.06, 0.6), (0.06, 0.58), (0.175, 0.48))):
        curl = 0.12 if i in (1, 2) else 0.02
        glove.tube([(0.0, y, 0.16), (0.03, y * 1.12, 0.36), (0.05 + curl, y * 1.2, far)], [0.075, 0.07, 0.055], "leather_dark", k=0.03)
        glove.ring((0.012, y * 1.06, 0.27), 0.066, 0.026, "brass")
    glove.tube([(0.02, -0.2, -0.08), (0.08, -0.4, 0.06), (0.12, -0.42, 0.24)], [0.09, 0.075, 0.055], "leather_dark", k=0.05)
    glove.cone((0, 0, -0.4), 0.38, 0.29, 0.2, "wine", r=0.03, k=0.01)
    glove.ring((0, 0, -0.24), 0.2, 0.04, "brass", tall=1.2)
    coin = part(m, "coin", 1100)
    coin.at((0.24, -0.02, 0.1), turn(z=-14) @ turn(y=78))
    coin.disc((0, 0, 0), 0.19, 0.06, "brass", r=0.015)
    coin.ring((0, 0, 0.03), 0.145, 0.016, "brass_dark")
    # The cut in the purse is made by a tiny blade between the fingers.
    coin.at((0.12, 0.12, 0.46), turn(x=-34))
    flat(coin, [(-0.05, 0), (0.05, 0), (0.05, 0.22), (-0.05, 0.36)], 0.03, "silver", r=0.004)


def quiet_knife(m):
    steel = part(m, "blade", 1500)
    steel.at((0, 0, 0), turn(x=-140))
    flat(steel, [(-0.09, 0.0), (0.08, 0.0), (0.12, 0.3), (0.06, 0.6), (-0.06, 0.86), (-0.1, 0.5), (-0.07, 0.2)], 0.06, "night", r=0.006)
    steel.limb((0.02, -0.085, 0.05), (0.02, -0.06, 0.8), 0.018, 0.006, "glow_violet")
    grip = part(m, "grip", 1700)
    grip.at((0, 0, 0), turn(x=-140))
    grip.ring((0, 0, -0.02), 0.09, 0.045, "silver")
    grip.limb((0, 0, -0.02), (0, 0, -0.46), 0.07, 0.085, "violet_dark")
    # Wrapped in felt, so that nothing ever clinks.
    wrap(grip, (0, 0, -0.08), (0, 0, -0.42), 0.075, "violet", 5, 0.036)
    grip.tube([(0, 0.0, -0.5), (0, 0.2, -0.6), (0, 0.3, -0.42), (0, 0.42, -0.36)], [0.05, 0.06, 0.055, 0.012], "violet", k=0.03)
    grip.ball((0, 0, -0.5), 0.09, "silver")


ITEMS = {
    f.__name__: f
    for f in (
        sunsplitter, weathervane, splinterstring, tallymark_bow, red_thread, wallbreaker_bolt, last_lamp, quarrels_end, twin_verdict,
        butchers_almanac, second_wind_harness, hollow_needle, cutpurse_gloves, quiet_knife,
    )
}
