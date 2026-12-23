"""The walls of the two bases. A rampart is 6 units long and runs along y, its outer side faces +x. Bastions close the ends."""

import math

import numpy as np

from forge.paint import noise, ramp, tiled
from forge.shapes import both, turn
from .stone import bricks, circle, masonry, piece

LONG = 3.0
# Stands a cross-section (x, z) up and draws it out along y.
ALONG = turn(x=90)


def _wall(name):
    m = piece(name, 2.0, 512)
    m.period = LONG
    m.footprint = [(-0.42, -LONG / 2), (0.42, -LONG / 2), (0.42, LONG / 2), (-0.42, LONG / 2)]
    # Closes the open ends a little inside, in case somebody looks in.
    core = m.layer("core", 60, voxel=0.08, hidden=False, density=0.1)
    return m, core


def rampart_dawn():
    m, core = _wall("rampart_dawn")
    core.box((0, 0, 0.64), (0.64, LONG - 0.02, 1.28), "stone_dark", r=0.01)
    body = m.layer("wall", 1250, voxel=0.024)
    body.window = LONG / 2
    body.prism((0, 0, 0), [(-0.42, -0.05), (0.42, -0.05), (0.42, 0.16), (0.35, 0.24), (0.31, 1.06), (0.42, 1.2), (0.42, 1.32), (-0.38, 1.32), (-0.38, 1.22), (-0.31, 1.12), (-0.35, 0.24), (-0.42, 0.16)], LONG + 1, "stone", r=0.016, rot=ALONG)
    for y in np.arange(-1.8, 1.81, 0.6):
        body.box((0.31, y, 1.44), (0.2, 0.36, 0.3), "stone", r=0.022)
        body.box((-0.33, y, 1.36), (0.09, 0.56, 0.13), "stone", r=0.018)
    # Half a pillar at each end becomes a whole one with the next piece.
    for y in (-1.5, 0, 1.5):
        body.box((0, y, 0.6), (0.84, 0.3, 1.24), "stone", r=0.022, k=0.015)
        body.box((0.0, y, 0.12), (0.9, 0.36, 0.26), "stone", r=0.022)
    body.rough(0.005, 9)
    brass = m.layer("brass", 720, voxel=0.0185)
    for x in (-1, 1):
        # A small rising sun on both faces of the middle pillar.
        brass.at((0.42 * x, 0, 0.86), turn(y=90 * x))
        brass.disc((0, 0, 0), 0.085, 0.07, "brass", r=0.02)
        for i in range(9):
            a = math.radians(-90 + i * 22.5) + math.pi
            d = np.array([math.cos(a) * 1.0, math.sin(a), 0])
            brass.limb(d * 0.1, d * (0.19 if i % 2 == 0 else 0.15), 0.022, 0.008, "brass")
        brass.at()
    for y in (-0.6, 0, 0.6):
        brass.box((0.31, y, 1.6), (0.23, 0.38, 0.05), "brass", r=0.014)
    for y in (-1.2, 1.2):
        brass.box((0.31, y, 1.6), (0.23, 0.38, 0.05), "brass", r=0.014)
    cloth = m.layer("cloth", 420, voxel=0.0185)
    for y in (-0.75, 0.75):
        both(lambda q: cloth.prism((0.4 * q, y, 0.84), [(-0.3, -0.15), (0.3, -0.15), (0.2, 0), (0.3, 0.15), (-0.3, 0.15)], 0.032, "sail", r=0.008, rot=turn(z=0 if q > 0 else 180) @ turn(y=86)))
        both(lambda q: cloth.limb((0.39 * q, y - 0.18, 1.14), (0.39 * q, y + 0.18, 1.14), 0.022, 0.022, "wood"))

    def decorate(c):
        wall = c.on("wall")
        c.brush(wall, "#ecdcba", 0.45)
        bricks(c, wall, c.p[:, 1] + 1.5, 0.12, 0.25)
        flat = c.n[:, 2] > 0.7
        slab = np.abs((c.p[:, 1] / 0.3) % 1 - 0.5) * 0.3
        c.brush(wall * flat * ramp(0.011, 0.005, slab), "#8f7c62", 0.8)
        c.brush(wall * ramp(0.3, 0.03, c.p[:, 2]) * ramp(0.42, 0.6, tiled(c.p, 6, 6, 6, 3.0, LONG)), "#8c9a4a", 0.7)
        side = np.abs(c.p[:, 1]) - 0.75
        c.brush(c.on("cloth", "sail") & (np.abs(np.abs(side) - 0.075) < 0.036), "#dd5c40", 0.95)

    m.decorate = decorate
    return m


def rampart_dusk():
    m, core = _wall("rampart_dusk")
    core.box((0, 0, 0.62), (0.6, LONG - 0.02, 1.24), "slate_dark", r=0.01)
    body = m.layer("wall", 1450, voxel=0.024)
    body.window = LONG / 2
    # Long slabs lie on each other, every second one stands back.
    for i in range(6):
        deep = (0.8 - i * 0.022) if i % 2 == 0 else (0.71 - i * 0.022)
        body.box((0, 0, 0.1 + i * 0.2), (deep, LONG + 1, 0.192), "slate", r=0.022)
        for y in np.arange(-2.25 + (i % 2) * 0.5, 2.3, 1.0):
            body.box((0, y, 0.1 + i * 0.2), (0.95, 0.018, 0.2), "slate_dark", op="cut", k=0.012)
    body.box((0, 0, 1.27), (0.84, LONG + 1, 0.1), "slate", r=0.02)
    # Pointed stones like the teeth of a comb.
    for y in np.arange(-1.8, 1.81, 0.6):
        body.prism((0.31, y, 1.3), [(-0.17, 0), (0.17, 0), (0.17, 0.16), (0, 0.34), (-0.17, 0.16)], 0.17, "slate", r=0.018, rot=turn(z=90) @ turn(x=90))
        body.box((-0.35, y, 1.35), (0.09, 0.5, 0.11), "slate", r=0.018)
    for y in (-1.5, 0, 1.5):
        body.box((0, y, 0.62), (0.86, 0.26, 1.28), "slate_dark", r=0.03, k=0.01)
    body.rough(0.006, 8)
    glass = m.layer("glass", 200, voxel=0.0185, density=0.8)
    metal = m.layer("silver", 420, voxel=0.0185)
    for q in (-1, 1):
        glass.box((0.42 * q, 0, 0.66), (0.05, 0.07, 0.62), "glass", r=0.018)
        metal.box((0.425 * q, 0, 1.02), (0.06, 0.17, 0.06), "silver", r=0.014)
        metal.box((0.425 * q, 0, 0.3), (0.06, 0.17, 0.06), "silver", r=0.014)
    for y in np.arange(-1.2, 1.21, 0.6):
        metal.limb((0.31, y, 1.58), (0.31, y, 1.72), 0.036, 0.008, "silver")
    cloth = m.layer("cloth", 360, voxel=0.0185)
    for y in (-0.75, 0.75):
        both(lambda q: cloth.prism((0.42 * q, y, 0.8), [(-0.34, -0.14), (0.24, -0.14), (0.38, 0), (0.24, 0.14), (-0.34, 0.14)], 0.032, "violet", r=0.008, rot=turn(z=0 if q > 0 else 180) @ turn(y=88)))
        both(lambda q: cloth.limb((0.42 * q, y - 0.17, 1.14), (0.42 * q, y + 0.17, 1.14), 0.02, 0.02, "silver"))

    def decorate(c):
        wall = c.on("wall")
        c.brush(wall, "#8b95b6", 0.45)
        c.brush(wall * ramp(0.5, 0.66, tiled(c.p, 4, 4, 14, 3.0, LONG)), "#a5b0ce", 0.45)
        c.brush(wall * ramp(0.46, 0.3, tiled(c.p, 5, 5, 16, 13.0, LONG)), "#434a69", 0.5)
        c.brush(wall * ramp(0.3, 0.03, c.p[:, 2]) * ramp(0.42, 0.6, tiled(c.p, 6, 6, 6, 3.0, LONG)), "#4f7d80", 0.6)
        side = np.abs(c.p[:, 1]) - 0.75
        z = c.p[:, 2]
        cloth = c.on("cloth", "violet")
        c.brush(cloth & (np.hypot(side, z - 0.84) < 0.075) & (np.hypot(side - 0.03, z - 0.862) > 0.062), "#d9dcf0", 1.0)
        c.brush(cloth & (np.abs(np.abs(side) - 0.115) < 0.011), "#b7a4e6", 0.9)

    m.decorate = decorate
    return m


def bastion_dawn():
    m = piece("bastion_dawn", 2.0, 512)
    m.footprint = circle(0.72, 12)
    drum = m.layer("drum", 1050, voxel=0.024)
    drum.lathe((0, 0, 0), [(0, 0), (0.74, 0), (0.74, 0.16), (0.66, 0.26), (0.57, 1.1), (0.68, 1.26), (0.68, 1.4), (0, 1.4)], "stone", r=0.012)
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        drum.box((0.6 * math.cos(a), 0.6 * math.sin(a), 1.47), (0.16, 0.3, 0.26), "stone", r=0.022, rot=turn(z=math.degrees(a)))
    for i in range(6):
        a = math.tau * i / 6
        drum.prism((0.6 * math.cos(a), 0.6 * math.sin(a), 0.72), [(-0.15, -0.045), (0.1, -0.045), (0.15, 0), (0.1, 0.045), (-0.15, 0.045)], 0.16, "sun", r=0.008, op="cut", rot=turn(z=math.degrees(a)) @ turn(y=-84))
    drum.rough(0.005, 9)
    roof = m.layer("roof", 620, voxel=0.021)
    # A striped sail keeps the sun off the guards.
    roof.lathe((0, 0, 0), [(0, 1.98), (0.1, 1.94), (0.36, 1.8), (0.68, 1.7), (0.7, 1.62), (0.66, 1.62), (0.64, 1.67), (0.34, 1.76), (0, 1.88)], "sail", r=0.01)
    roof.limb((0, 0, 1.3), (0, 0, 1.95), 0.045, 0.04, "wood")
    brass = m.layer("brass", 640, voxel=0.0185)
    brass.ring((0, 0, 1.33), 0.68, 0.026, "brass", tall=1.4)
    brass.ball((0, 0, 2.0), 0.07, "brass")
    brass.limb((0, 0, 2.0), (0, 0, 2.12), 0.035, 0.008, "brass")
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        brass.limb((0.6 * math.cos(a), 0.6 * math.sin(a), 1.5), (0.6 * math.cos(a), 0.6 * math.sin(a), 1.72), 0.026, 0.026, "brass_dark")

    def decorate(c):
        c.brush(c.on("drum", "stone"), "#ecdcba", 0.45)
        masonry(c, c.on("drum", "stone"), 0.12, 15)
        c.brush(c.on("drum", "stone") * ramp(0.3, 0.03, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 6, 6, 6, 3.0)), "#8c9a4a", 0.7)
        ang = np.arctan2(c.p[:, 1], c.p[:, 0]) / math.tau * 8
        c.brush(c.on("roof", "sail") & (ang % 1 < 0.5), "#dd5c40", 0.95)

    m.decorate = decorate
    return m


def bastion_dusk():
    m = piece("bastion_dusk", 2.0, 512)
    m.footprint = circle(0.72, 12)
    drum = m.layer("drum", 1050, voxel=0.024)
    for i in range(7):
        drum.prism((0, 0, 0.1 + i * 0.2), circle(0.74 - i * 0.018 - 0.04 * (i % 2), 8, i * 0.13), 0.192, "slate", r=0.022)
    drum.rough(0.006, 8)
    glass = m.layer("glass", 240, voxel=0.021, density=0.8)
    for i in range(4):
        a = math.tau * i / 4 + 0.4
        glass.box((0.665 * math.cos(a), 0.665 * math.sin(a), 0.78), (0.06, 0.085, 0.66), "glass", r=0.02, rot=turn(z=math.degrees(a)) @ turn(y=-6))
    roof = m.layer("roof", 560, voxel=0.03)
    # A steep hat in three tiers.
    for i, (z, r, top) in enumerate(((1.44, 0.74, 0.5), (1.6, 0.55, 0.33), (1.76, 0.38, 0.1))):
        roof.cone((0, 0, z), 0.2, r, top, "violet", r=0.014)
    roof.lathe((0, 0, 0), [(0, 1.8), (0.12, 1.84), (0.04, 2.0), (0, 2.0)], "violet", r=0.01, k=0.02)
    metal = m.layer("silver", 700, voxel=0.0185)
    metal.ring((0, 0, 1.37), 0.73, 0.026, "silver")
    # A crescent lies on the tip.
    metal.at((0, 0, 2.02), turn(z=90) @ turn(x=90) @ turn(z=-90))
    metal.ring((0.0, 0, 0), 0.075, 0.022, "silver", half=118)
    metal.at()
    for i in range(4):
        a = math.tau * i / 4 + 0.4 + math.pi / 4
        d = np.array([math.cos(a), math.sin(a), 0])
        metal.tube([d * 0.68 + (0, 0, 1.36), d * 0.82 + (0, 0, 1.36), d * 0.82 + (0, 0, 1.27)], 0.018, "silver_dark")
        e = np.array([math.cos(a + math.pi / 4), math.sin(a + math.pi / 4), 0])
        for r, z in ((0.632, 1.12), (0.7, 0.44)):
            metal.box(e * r + (0, 0, z), (0.07, 0.18, 0.06), "silver", r=0.014, rot=turn(z=math.degrees(a) + 45))
        metal.cone(d * 0.82 + (0, 0, 1.24), 0.05, 0.07, 0.02, "silver", r=0.008)
        metal.ball(d * 0.82 + (0, 0, 1.15), (0.056, 0.056, 0.075), "teal")

    def decorate(c):
        slabs = c.on("drum", "slate")
        c.brush(slabs, "#8b95b6", 0.45)
        c.brush(slabs * ramp(0.5, 0.66, noise(c.p, 4, 4, 14, 3.0)), "#a5b0ce", 0.45)
        c.brush(slabs * ramp(0.46, 0.3, noise(c.p, 5, 5, 16, 13.0)), "#434a69", 0.5)
        c.brush(slabs * ramp(0.3, 0.03, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 6, 6, 6, 3.0)), "#4f7d80", 0.6)
        roof = c.on("roof")
        ang = np.arctan2(c.p[:, 1], c.p[:, 0]) / math.tau * 18
        row = np.floor((c.p[:, 2] - 1.34) / 0.053)
        gap = np.abs((ang + (row % 2) * 0.5) % 1 - 0.5)
        c.brush(roof * ramp(0.42, 0.48, gap), "#3d2a70", 0.7)
        c.brush(roof * (np.sin(np.floor(ang + (row % 2) * 0.5) * 7.7 + row * 3.1) > 0.4), "#8f78cc", 0.5)

    m.decorate = decorate
    return m
