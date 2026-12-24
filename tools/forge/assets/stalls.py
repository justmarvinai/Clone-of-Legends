"""The shop of each base: a trader's cart under an awning, full of odd wares. The counter faces +x."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import both, turn
from .stone import piece


def stall(dusk):
    m = piece("stall_dusk" if dusk else "stall_dawn", 2.0, 512)
    m.footprint = [(-0.62, -0.95), (0.7, -1.02), (0.96, -0.7), (0.96, 0.7), (0.7, 1.02), (-0.62, 0.95)]
    m.gradient = (0.85, 1.1)
    m.quality = 80
    wood, dark, metal, metal_dark, cloth, glow = (
        ("wood_dusk", "wood_dusk_dark", "silver", "silver_dark", "violet", "teal")
        if dusk
        else ("wood", "wood_dark", "brass", "brass_dark", "sail", "sun")
    )
    m.sockets = {"light": ("", (0.6, 0.36, 1.11)), "counter": ("", (0.58, 0, 0.66))}

    cart = m.layer("cart", 1750, voxel=0.0195)
    cart.box((0.12, 0, 0.44), (1.1, 1.42, 0.09), dark, r=0.015)
    cart.box((0.55, 0, 0.55), (0.44, 1.5, 0.05), wood, r=0.014)
    cart.box((0.7, 0, 0.32), (0.05, 1.42, 0.42), wood, r=0.014)
    # A low step in front for the heavy goods.
    cart.box((0.86, 0.0, 0.1), (0.26, 1.2, 0.2), dark, r=0.015)
    # The cupboard behind the counter, with open shelves.
    cart.box((-0.32, 0, 0.94), (0.36, 1.36, 1.02), wood, r=0.02)
    for z in (0.76, 1.13):
        for y in (-0.42, 0, 0.42):
            cart.box((-0.12, y, z), (0.3, 0.37, 0.29), dark, op="cut", r=0.012)
    cart.box((-0.32, 0, 1.46), (0.46, 1.48, 0.06), dark, r=0.015)
    both(lambda q: cart.limb((0.52, 0.7 * q, 0), (0.52, 0.7 * q, 1.36), 0.034, 0.03, dark))
    cart.tube([(-0.5, 0.2, 0.42), (-0.78, 0.1, 0.36), (-0.95, 0.06, 0.05)], [0.036, 0.034, 0.03], dark)
    cart.tube([(-0.5, -0.2, 0.42), (-0.78, -0.1, 0.36), (-0.95, -0.06, 0.05)], [0.036, 0.034, 0.03], dark)
    # A crate and a barrel that did not fit on the cart.
    cart.box((0.42, -0.9, 0.14), (0.3, 0.26, 0.28), wood, r=0.014, rot=turn(z=14))
    cart.lathe((0.5, 0.88, 0), [(0, 0), (0.12, 0), (0.155, 0.18), (0.125, 0.36), (0.1, 0.36), (0.1, 0.3), (0, 0.3)], wood, r=0.008)
    cart.rough(0.004, 12)

    wheels = m.layer("wheels", 620, voxel=0.0185)
    def wheel(q):
        wheels.at((-0.14, 0.8 * q, 0.34), turn(x=90))
        wheels.ring((0, 0, 0), 0.3, 0.036, dark, tall=1.1)
        for i in range(8):
            a = math.tau * i / 8
            wheels.limb((0, 0, 0), (0.29 * math.cos(a), 0.29 * math.sin(a), 0), 0.024, 0.02, wood, k=0.012)
        wheels.disc((0, 0, 0), 0.08, 0.13, metal, r=0.015)
        wheels.at()
    both(wheel)

    awning = m.layer("awning", 640, voxel=0.0185)
    # Hangs a little between its poles, the front edge is cut in tongues.
    profile = [(-0.44, 1.56), (-0.1, 1.5), (0.24, 1.42), (0.56, 1.37), (0.62, 1.22), (0.6, 1.22), (0.545, 1.335), (0.24, 1.385), (-0.1, 1.46), (-0.44, 1.52)]
    awning.prism((0, 0, 0), [(x, z) for x, z in profile], 1.56, cloth, r=0.006, rot=turn(x=90))
    for i in range(8):
        y = -0.78 + i * 1.56 / 7
        if dusk:
            awning.box((0.62, y, 1.22), (0.2, 0.12, 0.12), cloth, op="cut", r=0.004, rot=turn(x=45))
        else:
            awning.disc((0.62, y, 1.2), 0.06, 0.2, cloth, op="cut", r=0.004, rot=turn(y=90))

    # The sign of the trader: a pair of scales on the roof.
    signs = m.layer("scales", 1050, voxel=0.0165)
    signs.limb((-0.34, 0.2, 1.46), (-0.34, 0.2, 1.78), 0.03, 0.022, metal)
    signs.disc((-0.34, 0.2, 1.5), 0.09, 0.04, metal, r=0.012)
    signs.limb((-0.34, -0.1, 1.74), (-0.34, 0.5, 1.7), 0.018, 0.018, metal)
    signs.ball((-0.34, 0.2, 1.79), 0.042, metal)
    for y, z in ((-0.1, 1.74), (0.5, 1.7)):
        for i in range(3):
            a = math.tau * i / 3
            signs.limb((-0.34, y, z), (-0.34 + 0.1 * math.cos(a), y + 0.1 * math.sin(a), z - 0.15), 0.009, 0.009, metal_dark)
        signs.lathe((-0.34, y, z - 0.17), [(0, -0.03), (0.07, -0.02), (0.125, 0.025), (0.11, 0.03), (0.05, 0.0), (0, 0.0)], metal, r=0.007)
    signs.ball((-0.34, 0.5, 1.56), 0.05, "red")
    # Lantern, bell and pan hang from the front of the awning.
    signs.limb((0.6, 0.36, 1.3), (0.6, 0.36, 1.22), 0.01, 0.01, metal_dark)
    signs.cone((0.6, 0.36, 1.21), 0.06, 0.085, 0.02, metal, r=0.008)
    signs.disc((0.6, 0.36, 1.02), 0.06, 0.03, metal, r=0.008)
    signs.ball((0.6, 0.36, 1.11), (0.066, 0.066, 0.085), glow)
    signs.lathe((0.6, -0.36, 1.07), [(0.045, 0.015), (0.085, 0.0), (0.06, 0.06), (0.045, 0.12), (0, 0.14), (0, 0.11), (0.03, 0.1)], metal_dark, r=0.008)
    signs.limb((0.6, -0.36, 1.2), (0.6, -0.36, 1.32), 0.01, 0.01, metal_dark)
    signs.disc((0.6, -0.02, 1.08), 0.09, 0.03, "iron", r=0.01, rot=turn(y=90))
    signs.limb((0.6, -0.02, 1.15), (0.6, -0.02, 1.32), 0.014, 0.012, "iron")

    wares = m.layer("wares", 1500, voxel=0.0165, density=1.2)
    # On the counter: a globe, books, a jar, apples and a folded cloth.
    wares.lathe((0.55, 0.54, 0.58), [(0, 0), (0.07, 0), (0.03, 0.03), (0.02, 0.06), (0, 0.06)], metal, r=0.006)
    wares.ball((0.55, 0.54, 0.7), 0.085, "blue")
    for i, (color, s, a) in enumerate((("red", 0.21, 8), ("green", 0.19, -14), ("sail", 0.17, 22))):
        wares.box((0.57, 0.24, 0.605 + i * 0.05), (s * 0.75, s, 0.045), color, r=0.008, rot=turn(z=a))
    for x, y, z in ((0.51, -0.06, 0.61), (0.60, -0.03, 0.61), (0.56, 0.03, 0.61), (0.56, -0.02, 0.67)):
        wares.ball((x, y, z), 0.045, "coral")
    wares.lathe((0.57, -0.28, 0.57), [(0, 0), (0.07, 0), (0.085, 0.08), (0.05, 0.14), (0.05, 0.17), (0, 0.17)], "green", r=0.008)
    wares.disc((0.57, -0.28, 0.755), 0.056, 0.035, "leather", r=0.01)
    wares.box((0.57, -0.55, 0.6), (0.2, 0.22, 0.06), "violet" if not dusk else "sail", r=0.025)
    wares.box((0.57, -0.55, 0.65), (0.18, 0.2, 0.05), "coral", r=0.022)
    # On the step: a small shield, a pair of boots, a cauldron.
    wares.disc((0.86, 0.44, 0.33), 0.14, 0.04, "blue" if dusk else "coral", r=0.014, rot=turn(z=-12) @ turn(y=66))
    wares.ball((0.885, 0.435, 0.34), 0.045, metal)
    for y in (-0.42, -0.3):
        wares.limb((0.84, y, 0.23), (0.84, y, 0.38), 0.042, 0.05, "leather", k=0.02)
        wares.limb((0.84, y, 0.235), (0.94, y, 0.23), 0.042, 0.036, "leather", k=0.02)
    wares.lathe((0.86, 0.04, 0.2), [(0, 0), (0.07, 0), (0.12, 0.06), (0.1, 0.14), (0.12, 0.16), (0.09, 0.16), (0.08, 0.1), (0, 0.08)], "iron", r=0.008)
    # In the cupboard: jars, books and one eye that looks back.
    shelf = [("green", 0.09), ("sun_dead", 0.075), ("blue", 0.085), ("red", 0.08), ("glass_dead", 0.09), ("copper", 0.085)]
    for i, y in enumerate((-0.5, -0.34, -0.07, 0.08, 0.35, 0.5)):
        for j, z in enumerate((0.615, 0.985)):
            color, r = shelf[(i * 2 + j * 3) % 6]
            if (i + j) % 3 == 0:
                for n in range(3):
                    wares.box((-0.19, y - 0.045 + n * 0.045, z + 0.1), (0.13, 0.038, 0.2 - 0.02 * n), shelf[(i + n) % 6][0], r=0.006)
            else:
                wares.lathe((-0.19, y, z), [(0, 0), (r * 0.8, 0), (r, r), (r * 0.4, r * 1.7), (r * 0.4, r * 2.3), (0, r * 2.3)], color, r=0.006)
    # On the roof: a rolled carpet and a trunk with straps.
    wares.limb((-0.4, -0.72, 1.56), (-0.26, -0.18, 1.56), 0.075, 0.075, "red")
    wares.box((-0.34, 0.56, 1.545), (0.26, 0.2, 0.12), "leather", r=0.02, rot=turn(z=12))
    # In the barrel and the crate: an umbrella, a sword, rolled maps.
    wares.limb((0.5, 0.86, 0.2), (0.56, 0.98, 0.74), 0.05, 0.022, "coral" if dusk else "blue")
    wares.tube([(0.56, 0.98, 0.74), (0.572, 1.005, 0.84), (0.62, 1.03, 0.87), (0.64, 1.02, 0.82)], 0.014, "wood_dark")
    wares.box((0.44, 0.84, 0.58), (0.02, 0.05, 0.56), "silver", r=0.006, rot=turn(x=6, y=-6))
    wares.box((0.468, 0.813, 0.84), (0.03, 0.17, 0.03), metal, r=0.008, rot=turn(x=6, y=-6))
    wares.limb((0.465, 0.81, 0.85), (0.475, 0.8, 0.96), 0.018, 0.022, "leather")
    for x, y, a in ((0.36, -0.92, 8), (0.46, -0.86, -10), (0.47, -0.96, 14)):
        wares.limb((x, y, 0.2), (x + 0.02, y + math.radians(a) * 0.3, 0.44 + a * 0.006), 0.042, 0.042, "sail")
    wares.ball((0.13, -0.88, 0.12), (0.15, 0.13, 0.14), "sail" if not dusk else "violet")
    wares.limb((0.13, -0.88, 0.2), (0.12, -0.88, 0.31), 0.03, 0.055, "sail" if not dusk else "violet", k=0.03)

    def decorate(c):
        planks = np.maximum(c.on("cart", wood), c.on("cart", dark))
        # Boards stand upright on the walls and lie along the cart on top.
        wall = np.abs(c.n[:, 2]) < 0.6
        bright, deep = ("#8f86ab", "#2f2b45") if dusk else ("#c08a52", "#5a3820")
        for mask, shape in ((wall, (24, 24, 4)), (~wall, (24, 4, 24))):
            c.brush(planks * mask * ramp(0.52, 0.64, noise(c.p, *shape, 3.0)), bright, 0.5)
            c.brush(planks * mask * ramp(0.46, 0.34, noise(c.p, *shape, 9.0)), deep, 0.5)
        along = np.where(np.abs(c.n[:, 0]) > 0.6, c.p[:, 1], c.p[:, 0])
        gap = np.abs((along / 0.115 + 0.5) % 1 - 0.5) * 0.115
        c.brush(planks * wall * (c.p[:, 2] < 1.42) * ramp(0.009, 0.004, gap), deep, 0.85)
        # The house sign on the back: a sun or a moon in a painted field.
        back = c.on("cart") * (c.n[:, 0] < -0.8) * (c.p[:, 0] < -0.45)
        y, z = c.p[:, 1], c.p[:, 2] - 0.95
        r, a = np.hypot(y, z), np.arctan2(z, y)
        c.brush(back * ramp(0.335, 0.325, r), "#3d2a70" if dusk else "#b04a38", 0.85)
        c.brush(back * ramp(0.012, 0.006, np.abs(r - 0.33)), "#a3aec8" if dusk else "#dfa53b", 1.0)
        if dusk:
            c.brush(back * ramp(0.21, 0.2, r) * ramp(0.165, 0.175, np.hypot(y - 0.09, z - 0.05)), "#d9dcf0", 1.0)
        else:
            ray = 0.15 + 0.12 * np.maximum(0, 1 - np.abs((a / math.tau * 12) % 1 - 0.5) * 3.2)
            c.brush(back * ramp(0.01, -0.01, r - ray) * (np.abs(r - 0.13) > 0.012), "#f0c05a", 1.0)
        band = (c.p[:, 1] / 0.26 + 0.5) % 1
        awn = c.on("awning")
        if dusk:
            c.brush(awn * (band < 0.5), "#a99adb", 0.8)
            edge = np.abs(c.p[:, 0] - 0.52) < 0.014
            c.brush(awn * edge, "#d9dcf0", 1.0)
        else:
            c.brush(awn * (band < 0.5), "#dd5c40", 0.95)
        # Land on the globe, bands on the carpet.
        globe = np.hypot(c.p[:, 0] - 0.55, c.p[:, 1] - 0.54) < 0.09
        c.brush(c.on("wares", "blue") * globe * ramp(0.5, 0.54, noise(c.p, 14, 14, 14, 3.0)), "#b9c06a", 0.95)
        roll = c.on("wares", "red") * (c.p[:, 2] > 1.45)
        c.brush(roll * ((c.p[:, 1] * 9) % 1 < 0.3), "#f0c05a", 0.9)

    m.decorate = decorate
    return m
