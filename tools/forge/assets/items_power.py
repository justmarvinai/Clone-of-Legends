"""Finished items for mages, and the vial that stops wounds from closing."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from forge.shapes import turn
from .items_kit import part


def crown_of_noon(m):
    crown = part(m, "crown", 3000)
    crown.at((0, 0, -0.2), turn(y=-8))
    crown.lathe((0, 0, 0), [(0.36, -0.2), (0.44, -0.2), (0.46, 0.02), (0.4, 0.02), (0.38, -0.1)], "brass", r=0.012)
    crown.ring((0, 0, -0.18), 0.42, 0.045, "brass")
    # Rays instead of points, the tallest in front: the clock stands at twelve.
    for i in range(12):
        a = math.tau * i / 12
        d = np.array([math.cos(a), math.sin(a), 0])
        tall = (0.86, 0.42, 0.56, 0.36)[min(i, 12 - i) if min(i, 12 - i) < 4 else 2 + i % 2]
        crown.limb(d * 0.43 + (0, 0, 0.0), d * 0.52 + (0, 0, tall), 0.066, 0.01, "brass", k=0.02)
    for i in range(12):
        a = math.tau * (i + 0.5) / 12
        crown.ball((0.46 * math.cos(a), 0.46 * math.sin(a), -0.08), 0.04, "coral" if i % 2 else "cream")
    sun = part(m, "sun", 900)
    sun.at((0, 0, -0.2), turn(y=-8))
    sun.ball((0.0, 0, 0.3), 0.2, "sun")


def slowburn_censer(m):
    pot = part(m, "pot", 2800)
    pot.at((0, 0, -0.16), turn(z=18))
    pot.lathe((0, 0, 0), [(0, -0.46), (0.12, -0.44), (0.2, -0.38), (0.12, -0.32), (0.34, -0.18), (0.42, 0.0), (0.36, 0.14), (0, 0.14)], "violet_dark", r=0.015)
    pot.lathe((0, 0, 0), [(0, 0.16), (0.39, 0.15), (0.33, 0.28), (0.18, 0.38), (0.1, 0.4), (0.06, 0.52), (0, 0.54)], "brass", r=0.015)
    pot.ring((0, 0, 0.145), 0.385, 0.03, "brass_dark")
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        d = np.array([math.cos(a), math.sin(a), 0])
        pot.ball(d * 0.4 + (0, 0, -0.02), (0.085, 0.085, 0.105), "ember", op="cut")
        pot.ball(d * 0.27 + (0, 0, 0.3), 0.05, "ember", op="cut")
    pot.ball((0, 0, -0.02), 0.3, "ember")
    chain = part(m, "chain", 1500)
    chain.at((0, 0, -0.16), turn(z=18))
    for i in range(3):
        a = math.tau * i / 3 + 0.5
        d = np.array([math.cos(a), math.sin(a), 0])
        for j in range(4):
            t = (j + 0.5) / 4
            chain.ring(d * 0.39 * (1 - t) + (0, 0, 0.18 + 0.68 * t), 0.062, 0.02, "brass", rot=turn(z=math.degrees(a)) @ turn(y=-30) @ turn(z=90 * (j % 2)) @ turn(x=90), tall=1.0)
    chain.ring((0, 0, 0.95), 0.09, 0.028, "brass", rot=turn(y=90))


def struck_tuning_fork(m):
    fork = part(m, "fork", 2200)
    fork.at((0, 0, 0), turn(x=-26))
    path = [(0, -0.21, 0.8), (0, -0.21, 0.12), (0, -0.15, -0.06), (0, 0, -0.14), (0, 0.15, -0.06), (0, 0.21, 0.12), (0, 0.21, 0.8)]
    fork.tube(path, 0.075, "silver", k=0.03)
    fork.limb((0, 0, -0.14), (0, 0, -0.62), 0.065, 0.055, "silver", k=0.03)
    fork.ball((0, 0, -0.7), 0.115, "violet")
    fork.ring((0, 0, -0.3), 0.07, 0.032, "brass")
    fork.ring((0, 0, -0.42), 0.066, 0.032, "brass")
    for y in (-0.21, 0.21):
        fork.disc((0, y, 0.78), 0.082, 0.07, "glow_violet", r=0.012)


def rimeglass(m):
    # A goblet that was filled once and froze.
    glass = part(m, "goblet", 2600)
    glass.at((0, 0, -0.06), turn(x=8) @ turn(y=-10))
    glass.lathe((0, 0, 0), [(0, -0.62), (0.36, -0.62), (0.34, -0.55), (0.1, -0.48), (0.075, -0.3), (0.26, -0.2), (0.42, 0.0), (0.46, 0.24), (0.4, 0.24), (0.34, 0.1), (0, 0.05)], "ice", r=0.012)
    glass.ball((0, 0, -0.4), 0.12, "ice", k=0.03)
    ice = part(m, "frost", 2200)
    ice.at((0, 0, -0.06), turn(x=8) @ turn(y=-10))
    # Five big crystals stand in it like flowers.
    for y, x, tall, wide, color in ((0.0, 0.0, 0.92, 0.15, "ice"), (-0.18, 0.12, 0.62, 0.12, "ice"), (0.2, 0.08, 0.72, 0.12, "glow_ice"), (-0.3, -0.05, 0.42, 0.1, "glow_ice"), (0.33, -0.05, 0.4, 0.09, "ice")):
        ice.lathe((x, y * 0.8, 0.0), [(0, 0), (wide * 0.8, 0.02), (wide, tall * 0.66), (0, tall)], color, r=0.004, rot=turn(x=-38 * y))
    ice.disc((0, 0, 0.16), 0.4, 0.1, "ice", r=0.02)
    for y, s in ((-0.36, 0.3), (0.1, 0.24), (0.33, 0.36)):
        x = math.sqrt(max(0.01, 0.2 - y * y))
        ice.limb((x, y, 0.2), (x + 0.02, y * 1.03, 0.2 - s), 0.065, 0.008, "ice")

    def touch(c):
        g = np.maximum(c.on("goblet"), c.on("frost", "ice"))
        c.brush(g * ramp(0.52, 0.4, noise(c.p, 6, 6, 6, 3.0)), "#5b9fd8", 0.7)
        c.brush(c.on("goblet"), "#4f86cc", 0.55, shine=0.4)
        c.brush(g * ramp(0.1, 0.8, c.n[:, 2]), "#ffffff", 0.45)

    m.touches.append(touch)


def cleanlight_lens(m):
    ring = part(m, "ring", 2200)
    ring.at((0, -0.03, 0.05), turn(z=-14) @ turn(x=-34))
    ring.ring((0, 0, 0.12), 0.44, 0.065, "brass", rot=turn(y=90))
    ring.ring((0.03, 0, 0.12), 0.36, 0.022, "brass_dark", rot=turn(y=90))
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        ring.ball((0.05, 0.44 * math.cos(a), 0.12 + 0.44 * math.sin(a)), 0.045, "cream")
    ring.lathe((0, 0, 0), [(0, -0.36), (0.085, -0.38), (0.06, -0.5), (0.09, -0.72), (0.1, -0.86), (0, -0.9)], "violet_dark", r=0.012)
    ring.ring((0, 0, -0.42), 0.075, 0.032, "brass")
    glass = part(m, "glass", 1100)
    glass.at((0, -0.03, 0.05), turn(z=-14) @ turn(x=-34))
    glass.ball((0, 0, 0.12), (0.11, 0.38, 0.38), "glassware")

    def touch(c):
        g = c.on("glass")
        c.brush(g, "#b9a2f2", 0.75, shine=0.5)
        r = np.hypot(c.p[:, 1] - 0.18, c.p[:, 2] - 0.28)
        c.brush(g * ramp(0.42, 0.1, r), "#fff6dc", 0.95)

    m.touches.append(touch)


def folding_screen(m):
    paper = part(m, "paper", 900, density=1.5)
    frame = part(m, "frame", 1900)
    lean, wide = 24, 0.44
    step = wide * math.cos(math.radians(lean))
    for i in range(3):
        at = (0, (i - 1) * step, 0)
        for layer in (paper, frame):
            layer.at(at, turn(z=lean * (1 if i % 2 == 0 else -1)))
        paper.box((0, 0, 0), (0.03, wide - 0.06, 1.1), "paper", r=0.004)
        for s in (-1, 1):
            frame.box((0, s * (wide / 2 - 0.022), 0), (0.07, 0.05, 1.28), "wine", r=0.014)
            frame.box((0, 0, s * 0.575), (0.065, wide - 0.04, 0.08), "wine", r=0.014)

    def touch(c):
        d = Drawing(c, c.on("paper"), c.p[:, 1], c.p[:, 2], 0.012)
        c.brush(d.where * ramp(-0.1, 0.5, d.v), "#7a5ec8", 0.8)
        d.fill(d.circle(0.0, 0.16, 0.24), "#ffd98a", 1.0)
        d.fill(d.v + 0.2 - 0.09 * np.sin(d.u * 7), "#4c5aa0", 1.0)
        d.fill(d.v + 0.36 - 0.06 * np.sin(d.u * 9 + 2), "#2f3a70", 1.0)

    m.touches.append(touch)


def tidal_ledger(m):
    book = part(m, "book", 2200)
    frame = turn(y=34)
    book.at((0, 0, -0.32), frame)
    for q in (-1, 1):
        book.box((0, 0.33 * q, -0.02), (0.72, 0.68, 0.05), "navy", r=0.02, rot=turn(x=-12 * q))
        book.box((0, 0.31 * q, 0.05), (0.64, 0.6, 0.1), "paper", r=0.03, rot=turn(x=-12 * q))
    water = part(m, "wave", 2600)
    water.at((0.0, 0, -0.18))
    # The sea stands up from the page and bows.
    rows = [(-0.42, 0.1, 0.15), (-0.2, 0.34, 0.19), (0.02, 0.56, 0.18), (0.26, 0.68, 0.14), (0.45, 0.58, 0.1), (0.5, 0.42, 0.06), (0.4, 0.34, 0.03)]
    water.tube([(0, y, z) for y, z, _ in rows], [r for _, _, r in rows], "blue", k=0.12)
    water.limb((0, -0.4, 0.0), (0, 0.3, 0.08), 0.17, 0.2, "blue", k=0.14)
    water.ball((0, 0.28, 0.32), 0.19, "blue", op="cut", k=0.06)
    foam = part(m, "foam", 1300)
    foam.at((0.0, 0, -0.18))
    for y, z, r in ((0.52, 0.46, 0.07), (0.44, 0.33, 0.06), (0.58, 0.32, 0.045), (0.48, 0.2, 0.034), (0.3, 0.78, 0.05), (0.1, 0.74, 0.055), (0.5, 0.68, 0.06)):
        foam.ball((0.08, y, z), r, "cream")
    foam.ball((0.02, -0.52, 0.02), 0.06, "cream")

    def touch(c):
        w = c.on("wave")
        c.brush(w, "#3f8fe0", 0.7, shine=0.45)
        line = np.abs((np.hypot(c.p[:, 1] - 0.28, c.p[:, 2] - 0.14) * 9) % 1 - 0.5)
        c.brush(w * ramp(0.2, 0.08, line), "#a8e2ff", 0.8)
        lines = c.on("book", "paper") * (np.abs((c.p[:, 0] * 11) % 1 - 0.5) < 0.12)
        c.brush(lines, "#4a5c8c", 0.7)

    m.touches.append(touch)


def wormwood_vial(m):
    glass = part(m, "vial", 1900)
    glass.at((0, 0, -0.04), turn(x=-16))
    glass.lathe((0, 0, 0), [(0, -0.56), (0.34, -0.56), (0.39, -0.46), (0.3, -0.26), (0.12, 0.04), (0.1, 0.34), (0.15, 0.38), (0.14, 0.43), (0, 0.43)], "green_dark", r=0.015)
    cork = part(m, "cork", 1500)
    cork.at((0, 0, -0.04), turn(x=-16))
    cork.cone((0, 0, 0.5), 0.2, 0.09, 0.12, "wood_pale", r=0.02)
    cork.ring((0, 0, 0.1), 0.125, 0.03, "leather_dark")
    # A sprig of the bitter herb is tied to the neck.
    for i in range(5):
        side = 1 if i % 2 else -1
        z = 0.04 - i * 0.085
        cork.tube([(0.16 + i * 0.035, 0.08 + i * 0.02, z), (0.2 + i * 0.035, 0.1 + 0.13 * side + i * 0.02, z + 0.07)], [0.034, 0.014], "bone")
    cork.tube([(0.12, 0.06, 0.12), (0.2, 0.1, -0.1), (0.33, 0.18, -0.36)], 0.02, "green")

    def touch(c):
        g = c.on("vial")
        z = c.p[:, 2]
        c.brush(g * ramp(-0.02, 0.04, z), "#a9cdb8", 0.8, shine=0.5)
        c.brush(g * ramp(-0.12, -0.16, z), "#4f9a34", 0.9, shine=0.5)
        spots = noise(c.p, 11, 11, 11, 4.0)
        c.brush(g * ramp(0.62, 0.68, spots) * (z < -0.16), "#d6f58a", 0.9)
        c.brush(g * ramp(0.03, 0.01, np.abs(z + 0.15)), "#c8f07a", 0.8)

    m.touches.append(touch)


ITEMS = {
    f.__name__: f
    for f in (
        crown_of_noon, slowburn_censer, struck_tuning_fork, rimeglass, cleanlight_lens, folding_screen, tidal_ledger, wormwood_vial,
    )
}
