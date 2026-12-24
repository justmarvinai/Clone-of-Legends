"""What is left when a tower falls. Same stones as the towers, so everybody sees what stood here."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn
from .stone import circle, masonry, piece


def _rubble(layer, rng, count, near, far, size, color, tall=0.8):
    """Fallen stones around the stump, the big ones first."""
    for i in range(count):
        a = math.tau * (i + rng.uniform(-0.3, 0.3)) / count
        r = rng.uniform(near, far)
        s = size * rng.uniform(0.6, 1.15)
        layer.box((r * math.cos(a), r * math.sin(a), s * 0.28), (s * 1.3, s, s * tall), color, r=0.018, rot=turn(*rng.uniform(-32, 32, 2), rng.uniform(0, 360)))


def ruin_dawn():
    m = piece("ruin_dawn", 3.0, 512)
    m.footprint = circle(0.52)
    rng = np.random.default_rng(21)
    base = m.layer("base", 1450, voxel=0.018)
    for z, r, h in ((0.05, 0.56, 0.12), (0.15, 0.48, 0.12)):
        base.prism((0, 0, z), circle(r, 8, 0.5), h, "stone", r=0.02)
    base.lathe((0, 0, 0), [(0, 0.1), (0.385, 0.1), (0.31, 0.4), (0.29, 0.7), (0, 0.7)], "stone", r=0.01, k=0.03)
    for i in (0, 1, 3):
        a = math.tau * (i + 0.5) / 4
        d = np.array([math.cos(a), math.sin(a), 0])
        tall = (0.4, 0.22, 0.34)[i % 3]
        base.box(d * 0.37 + (0, 0, 0.16 + tall / 2), (0.2, 0.13, tall), "stone", r=0.02, k=0.02, rot=turn(z=math.degrees(a)) @ turn(y=-7))
    # The broken crown: a hollow shell, high at the back, torn open at the front.
    base.disc((0, 0, 0.62), 0.215, 0.9, "stone_dark", op="cut")
    base.half((0.2, -0.05, 0.27), (-0.75, 0.25, -1), op="cut", color="stone_dark", k=0.01)
    for a, z in ((25, 0.3), (70, 0.42), (115, 0.5), (165, 0.44), (205, 0.53), (250, 0.38), (300, 0.27)):
        d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0]) * 0.29
        base.box(d + (0, 0, z + 0.16), (0.24, 0.13, 0.26), "stone_dark", op="cut", r=0.01, rot=turn(x=rng.uniform(-14, 14), z=a))
    base.half((0, 0, 0.545), (0, 0, -1), op="cut", color="stone_dark")
    base.rough(0.008, 9)
    rubble = m.layer("rubble", 1000, voxel=0.019)
    _rubble(rubble, rng, 9, 0.47, 0.55, 0.13, "stone")
    _rubble(rubble, rng, 5, 0.02, 0.17, 0.14, "stone_dark")
    for x, y, z, a in ((0.36, -0.12, 0.2, 20), (0.3, 0.16, 0.19, 70), (0.42, 0.2, 0.09, 40)):
        rubble.box((x, y, z), (0.18, 0.13, 0.12), "stone", r=0.018, rot=turn(14, -22, a))
    rubble.rough(0.007, 10)
    # A piece of the great dial leans against the stump, and the bowl of the sun lies empty.
    brass = m.layer("dial", 800, voxel=0.0155)
    brass.at((0.33, -0.27, 0.13), turn(z=-38) @ turn(y=-58))
    brass.ring((0, 0, 0), 0.31, 0.028, "brass", half=108, tall=1.5)
    for i in range(-3, 4):
        a = math.radians(i * 30)
        d = np.array([math.cos(a), math.sin(a), 0])
        brass.limb(d * 0.31, d * (0.43 if i % 3 == 0 else 0.38), 0.026, 0.008, "brass", k=0.012)
    brass.at((0.12, 0.45, 0.16), turn(z=60) @ turn(y=112))
    brass.lathe((0, 0, 0), [(0, -0.05), (0.07, -0.05), (0.17, 0.05), (0.15, 0.065), (0.06, -0.015), (0, -0.015)], "brass_dark", r=0.01)
    brass.at()
    cloth = m.layer("cloth", 240, voxel=0.0155)
    cloth.prism((-0.02, -0.33, 0.335), [(-0.13, -0.17), (0.13, -0.2), (0.15, 0.16), (0.03, 0.1), (-0.05, 0.19), (-0.14, 0.08)], 0.022, "sail", r=0.006, rot=turn(z=4) @ turn(x=54))
    m.layers[-1].rough(0.012, 6)

    def decorate(c):
        stone = c.on("base", "stone")
        c.brush(c.on("base") * ramp(0.3, 0.55, c.p[:, 2]) * ramp(0.46, 0.62, noise(c.p, 5, 5, 5, 3.0)), "#5d4c40", 0.6)
        masonry(c, stone, 0.1, 11, "#6f5e4a", "#f3e7cc")
        c.brush(c.on("base", "stone") * ramp(0.3, 0.02, c.p[:, 2]) * ramp(0.42, 0.58, noise(c.p, 7, 7, 7, 3.0)), "#8c9a4a", 0.7)
        c.brush(c.on("rubble") * ramp(0.5, 0.62, noise(c.p, 4, 4, 4, 23.0)), "#efe0c2", 0.5)
        c.brush(c.on("dial") * ramp(0.5, 0.64, noise(c.p, 8, 8, 8, 6.0)), "#5f7a5a", 0.55, shine=0.2)
        c.brush(c.on("cloth") & ((c.p[:, 0] * 13) % 1 < 0.48), "#dd5c40", 0.95)

    m.decorate = decorate
    return m


def ruin_dusk():
    m = piece("ruin_dusk", 3.0, 512)
    m.footprint = circle(0.52)
    rng = np.random.default_rng(8)
    base = m.layer("base", 1350, voxel=0.018)
    for z, r, h in ((0.05, 0.56, 0.12), (0.15, 0.47, 0.12)):
        base.prism((0, 0, z), circle(r, 6, 0.0), h, "slate", r=0.02)
    base.limb((0, 0, 0.1), (0, 0, 0.3), 0.26, 0.2, "slate_dark")
    # The lowest slabs still lie on each other, the last ones have slipped.
    base.prism((0, 0, 0.28), circle(0.335, 6), 0.115, "slate", r=0.016)
    base.prism((0.01, 0.015, 0.4), circle(0.32, 6, 0.11), 0.115, "slate", r=0.016, rot=turn(y=2))
    base.prism((0.08, 0.02, 0.51), circle(0.3, 6, 0.3), 0.11, "slate", r=0.016, rot=turn(x=4, y=9))
    # A wedge is broken out of them, the glass inside has gone dark.
    for a, x, y, z, s in ((-62, 0.17, -0.3, 0.46, 0.36), (-100, -0.04, -0.33, 0.42, 0.26), (150, -0.27, 0.14, 0.55, 0.26)):
        base.box((x, y, z), (s, s, s * 0.9), "slate_dark", op="cut", r=0.01, rot=turn(x=12, y=-10, z=a))
    base.half((0, 0, 0.555), (0, 0, -1), op="cut", color="slate_dark")
    base.rough(0.009, 8)
    rubble = m.layer("slabs", 850, voxel=0.018)
    rubble.prism((-0.42, 0.24, 0.16), circle(0.25, 6, 0.2), 0.1, "slate", r=0.016, rot=turn(z=-30) @ turn(y=-62))
    rubble.half((-0.6, 0.36, 0.1), (0.8, -0.5, 0.5), op="cut", color="slate_dark")
    _rubble(rubble, rng, 9, 0.46, 0.55, 0.125, "slate", 0.6)
    rubble.rough(0.007, 9)
    metal = m.layer("horns", 620, voxel=0.0155)
    # One horn fell across the steps, one lies broken behind.
    metal.tube([(0.22, -0.42, 0.17), (0.38, -0.27, 0.19), (0.5, -0.02, 0.17), (0.52, 0.2, 0.12), (0.44, 0.36, 0.1)], [0.062, 0.06, 0.05, 0.034, 0.01], "silver", k=0.03)
    metal.ball((0.2, -0.44, 0.17), 0.072, "silver_dark", k=0.01)
    metal.tube([(-0.1, 0.02, 0.5), (-0.17, 0.05, 0.36), (-0.36, 0.12, 0.2)], [0.022, 0.046, 0.056], "silver", k=0.02)
    metal.ring((-0.13, -0.5, 0.08), 0.07, 0.014, "silver_dark", rot=turn(x=62, z=20))
    glass = m.layer("glass", 330, voxel=0.0155)
    for a, r, s in ((-100, 0.14, 0.13), (-66, 0.15, 0.17), (25, 0.2, 0.1)):
        d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
        glass.box(d * r * 1.55 + (0, 0, 0.32), (0.05, 0.05, s * 1.5), "glass_dead", r=0.008, rot=turn(x=12, y=8, z=a))
    for x, y, s in ((-0.2, -0.36, 0.09), (-0.32, -0.3, 0.12), (-0.08, -0.4, 0.07), (0.1, 0.47, 0.08)):
        glass.box((x, y, 0.23), (s, s * 0.6, s * 1.1), "glass_dead", r=0.004, rot=turn(*rng.uniform(-60, 60, 3)))
    cloth = m.layer("banner", 220, voxel=0.0155)
    cloth.prism((-0.08, -0.29, 0.31), [(-0.12, -0.17), (-0.03, -0.12), (0.03, -0.19), (0.13, -0.14), (0.12, 0.16), (-0.12, 0.17)], 0.022, "violet", r=0.006, rot=turn(z=-26) @ turn(x=62))
    cloth.rough(0.012, 6)

    def decorate(c):
        slabs = np.maximum(c.on("base"), c.on("slabs"))
        c.brush(slabs, "#8089a8", 0.35)
        c.brush(slabs * ramp(0.5, 0.66, noise(c.p, 5, 5, 12, 3.0)), "#a3adcb", 0.5)
        c.brush(slabs * ramp(0.46, 0.3, noise(c.p, 6, 6, 14, 13.0)), "#3a4060", 0.55)
        c.brush(slabs * ramp(0.35, 0.8, c.n[:, 2]) * ramp(0.5, 0.6, noise(c.p, 6, 6, 6, 7.0)), "#4f7d80", 0.5)
        c.brush(c.on("glass") * ramp(0.55, 0.62, noise(c.p, 12, 12, 12, 4.0)), "#9b86d8", 0.7)
        c.brush(c.on("horns") * ramp(0.5, 0.62, noise(c.p, 8, 8, 8, 6.0)), "#4b5470", 0.5, shine=0.25)

    m.decorate = decorate
    return m


def ruin_wall():
    """A piece of a wall that is older than both armies."""
    rng = np.random.default_rng(31)
    m = piece("ruin_wall", 2.0, 512)
    stones = m.layer("stones", 1900, voxel=0.021)
    # How many courses still stand along the wall.
    heights = [2, 4, 5, 5, 4, 3, 3, 1, 1]
    count = len(heights)
    wide = 0.215
    for row in range(5):
        for i in range(count):
            if heights[i] <= row:
                continue
            y = (i + 0.5 * (row % 2) - count / 2 + 0.25) * wide
            stones.box((rng.uniform(-0.012, 0.012), y, 0.085 + row * 0.19), (0.34 * rng.uniform(0.92, 1.05), wide * 0.985, 0.195), "stone", r=0.03, rot=turn(x=rng.uniform(-1.5, 1.5), z=rng.uniform(-2.5, 2.5)))
    for y, h in ((-0.58, 0.95), (-0.32, 1.0)):
        stones.box((0, y, h), (0.4, 0.27, 0.085), "stone_dark", r=0.025, rot=turn(x=rng.uniform(-3, 3), z=rng.uniform(-4, 4)))
    # A pillar in the middle that was once an arch.
    stones.box((0.02, 0.2, 0.33), (0.44, 0.24, 0.68), "stone_dark", r=0.03)
    for x, y, s in ((0.3, 0.62, 0.2), (0.2, 0.86, 0.17), (-0.28, 0.5, 0.18), (0.34, -0.2, 0.14), (-0.27, 0.8, 0.13)):
        stones.box((x, y, s * 0.3), (s * 1.3, s, s * 0.9), "stone", r=0.025, rot=turn(*rng.uniform(-30, 30, 3)))
    stones.rough(0.013, 8)
    metal = m.layer("sign", 260, voxel=0.0165)
    metal.ring((0.175, -0.42, 0.55), 0.105, 0.018, "brass_dark", rot=turn(y=90))
    metal.limb((0.18, -0.42, 0.55), (0.19, -0.35, 0.63), 0.016, 0.008, "brass_dark")
    metal.ball((0.18, -0.42, 0.55), 0.03, "brass_dark")
    m.footprint = [(-0.2, -1.02), (0.2, -1.02), (0.26, 0.2), (0.2, 0.98), (-0.2, 0.98), (-0.2, 0.0)]

    def decorate(c):
        s = c.on("stones")
        c.brush(s * ramp(0.52, 0.64, noise(c.p, 3, 3, 9, 2.0)), "#f1e4c6", 0.45)
        c.brush(s * ramp(0.47, 0.35, noise(c.p, 4, 4, 8, 12.0)), "#8f7b66", 0.5)
        ivy = ramp(0.5, 0.57, noise(c.p, 2.4, 2.4, 1.6, 18.0)) * ramp(0.44, 0.54, noise(c.p, 17, 17, 17, 4.0))
        c.brush(ivy * s, "#7f9340", 0.9)

    m.decorate = decorate
    return m


def ruin_arch():
    """Two feet and half a bow. The other half lies next to it."""
    rng = np.random.default_rng(12)
    m = piece("ruin_arch", 2.8, 512)
    m.extent = 1.8
    stones = m.layer("stones", 2300, voxel=0.021)
    for y, top in ((-0.78, 5), (0.78, 3)):
        stones.box((0, y, 0.05), (0.52, 0.5, 0.16), "stone_dark", r=0.03)
        for row in range(top):
            stones.box((0, y, 0.21 + row * 0.185), (0.36 * rng.uniform(0.97, 1.04), 0.34 * rng.uniform(0.97, 1.04), 0.182), "stone", r=0.026, rot=turn(z=rng.uniform(-3, 3)))
    stones.box((0, -0.78, 1.12), (0.46, 0.44, 0.09), "stone_dark", r=0.025)
    stones.box((0.03, 0.8, 0.76), (0.3, 0.24, 0.14), "stone", r=0.025, rot=turn(x=14, z=12))
    # Wedge stones of the bow, up to where it broke.
    for i in range(6):
        a = math.radians(180 - 9 - i * 18)
        spot = (0, 0.78 * math.cos(a), 1.17 + 0.62 * math.sin(a))
        turned = turn(x=math.degrees(math.atan2(0.62 * math.sin(a), 0.78 * math.cos(a))) - 90)
        stones.box(spot, (0.34, 0.235, 0.25), "stone", r=0.024, rot=turned @ turn(z=rng.uniform(-2, 2)))
    for x, y, z, s in ((0.16, 0.24, 0.09, 0.26), (-0.2, 0.42, 0.08, 0.22), (0.3, 0.5, 0.06, 0.17), (0.26, -0.44, 0.05, 0.15), (-0.12, 0.06, 0.05, 0.16)):
        stones.box((x, y, z), (s * 1.2, s, s * 0.9), "stone", r=0.024, rot=turn(*rng.uniform(-30, 30, 3)))
    stones.rough(0.013, 8)
    m.sockets = {"foot": ("", (0, 0.78, 0))}
    # Only the taller foot blocks, the gate itself stays open.
    m.footprint = [(-0.26, -1.03), (0.26, -1.03), (0.26, -0.53), (-0.26, -0.53)]

    def decorate(c):
        s = c.on("stones")
        c.brush(s * ramp(0.52, 0.64, noise(c.p, 3, 3, 9, 7.0)), "#f1e4c6", 0.45)
        c.brush(s * ramp(0.47, 0.35, noise(c.p, 4, 4, 8, 15.0)), "#8f7b66", 0.5)
        ivy = ramp(0.52, 0.59, noise(c.p, 2.2, 2.2, 1.6, 9.0)) * ramp(0.44, 0.54, noise(c.p, 17, 17, 17, 4.0))
        c.brush(ivy * s, "#7f9340", 0.9)

    m.decorate = decorate
    return m
