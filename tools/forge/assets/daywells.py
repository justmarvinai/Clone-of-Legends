"""
The two Daywells. Daylight is drawn from the ground like water and wound up like yarn: at dawn on a great windlass
of brass, at dusk on a silver spindle that hangs in a crescent. Whoever loses the well loses the match.
"""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import both, turn
from .stone import circle, light, masonry, piece

WATER = 0.4


def _around(count, shift=0.0):
    for i in range(count):
        a = math.tau * (i + shift) / count
        yield i, math.degrees(a), np.array([math.cos(a), math.sin(a), 0])


def _basin(m, stone, dark, sides, glow, channels):
    """Broad steps with channels in which the light overflows, and the ring of the well."""
    steps = m.layer("steps", 1350, voxel=0.024, density=1.1)
    for i, r in enumerate((0.79, 0.7, 0.61)):
        steps.prism((0, 0, 0.035 + i * 0.07), circle(r, sides, 0.5 + i * 0.12 * (sides < 12)), 0.075 + 0.002 * i, stone, r=0.014)
    for _, deg, d in _around(channels, 0.5):
        for i in range(3):
            steps.box(d * (0.75 - i * 0.09) + (0, 0, 0.08 + i * 0.07), (0.15, 0.05, 0.022), dark, op="cut", r=0.008, rot=turn(z=deg))
    steps.rough(0.005, 9)
    ring = m.layer("ring", 900, voxel=0.02)
    count = 12
    for i, deg, d in _around(count):
        ring.box(d * 0.445 + (0, 0, 0.32), (0.15, 0.225, 0.25), stone, r=0.02, rot=turn(z=deg) @ turn(y=-5))
        ring.box(d * 0.445 + (0, 0, 0.475), (0.2, 0.236, 0.075), dark if i % 2 else stone, r=0.018, rot=turn(z=deg))
    ring.disc((0, 0, 0.45), 0.345, 0.32, glow, op="cut")
    ring.rough(0.005, 9)
    water = m.layer("water", 260, voxel=0.02, hidden=False, density=0.8)
    water.lathe((0, 0, 0), [(0, 0.3), (0.365, 0.3), (0.365, WATER), (0.2, WATER + 0.012), (0, WATER + 0.05)], glow, r=0.004)


def _overflow(c, channels, color, deep):
    """What the ring cannot hold runs down the steps."""
    r = np.hypot(c.p[:, 0], c.p[:, 1])
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    side = np.abs((ang / math.tau * channels) % 1 - 0.5) / channels * math.tau * r
    wave = 0.004 * np.sin(r * 60)
    steps = c.on("steps") * ramp(0.815, 0.78, r)
    light(c, steps * ramp(0.026, 0.018, side + wave), deep)
    light(c, steps * ramp(0.015, 0.008, side + wave), color)


def _threads(m, color, spots, radius, turns, top):
    """Light rises from the water in strands and winds itself together."""
    yarn = m.layer("threads", 500, voxel=0.0165, hidden=False, density=0.6)
    for i, _, d in _around(5):
        a0 = math.atan2(d[1], d[0])
        points, radii = [], []
        for j in range(spots):
            t = j / (spots - 1)
            r = radius * (1 - t) ** 1.4 + 0.03
            a = a0 + turns * t * math.tau
            points.append((r * math.cos(a), r * math.sin(a), WATER - 0.02 + (top - WATER) * t))
            radii.append(0.036 - 0.018 * t)
        yarn.tube(points, radii, color, k=0.02)
    return yarn


def _swirl(c, deep, dark, arms, pull):
    """Slow whirl on the surface of the light."""
    r = np.hypot(c.p[:, 0], c.p[:, 1])
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    wave = np.sin(ang * arms + r * pull + np.sin(r * 21) * 0.4)
    water = c.on("water")
    light(c, water * np.maximum(ramp(0.1, 0.4, wave), ramp(0.29, 0.34, r)), deep)
    c.brush(water * ramp(0.8, 0.95, wave) * ramp(0.08, 0.14, r), dark, 1.0, shine=0.45)


def daywell_dawn():
    m = piece("daywell_dawn", 4.0, 1024)
    m.footprint = circle(0.78, 16)
    m.gradient = (0.92, 1.1)
    m.quality = 54
    m.sockets = {"light": ("", (0, 0, WATER + 0.05)), "top": ("", (0, 0, 1.4))}
    _basin(m, "stone", "stone_dark", 16, "sun", 8)
    axle = 1.4
    pillars = m.layer("pillars", 1250, voxel=0.0215)
    def pillar(q):
        pillars.box((0.57 * q, 0, 0.3), (0.26, 0.4, 0.24), "stone", r=0.025)
        pillars.box((0.57 * q, 0, 0.44), (0.29, 0.44, 0.06), "stone_dark", r=0.018)
        # Broad at the foot, it narrows and leans a little outwards.
        pillars.prism((0.585 * q, 0, 0), [(-0.17, 0.45), (0.17, 0.45), (0.11, 0.85), (0.1, 1.2), (0.15, 1.34), (-0.15, 1.34), (-0.1, 1.2), (-0.11, 0.85)], 0.17, "stone", r=0.02, rot=np.array([[0, 0, 1.0], [1.0, 0, 0], [0, 1.0, 0]]))
        pillars.prism((0.67 * q, 0, 0), [(0.04, 0.2), (0.16, 0.2), (0.04, 0.95), (-0.05, 1.0), (-0.05, 0.2)], 0.12, "stone", r=0.018, k=0.02, rot=turn(z=0 if q > 0 else 180) @ turn(x=90))
        pillars.box((0.585 * q, 0, axle), (0.2, 0.34, 0.16), "stone", r=0.025)
    both(pillar)
    pillars.rough(0.005, 9)

    brass = m.layer("brass", 2300, voxel=0.0185)
    brass.ring((0, 0, 0.375), 0.525, 0.02, "brass", tall=1.6)
    brass.limb((-0.72, 0, axle), (0.72, 0, axle), 0.055, 0.055, "brass_dark")
    def wheel(q):
        brass.at((0.42 * q, 0, axle), turn(y=90 * q))
        brass.ring((0, 0, 0), 0.34, 0.034, "brass", tall=1.5)
        brass.disc((0, 0, 0.0), 0.12, 0.09, "brass", r=0.015)
        for i, _, d in _around(8, 0.5):
            brass.limb(d * 0.08, d * 0.34, 0.028, 0.022, "brass", k=0.012)
        for i, _, d in _around(16):
            brass.limb(d * 0.35, d * (0.49 if i % 2 == 0 else 0.42), 0.036, 0.01, "brass", k=0.014)
        brass.at((0.7 * q, 0, axle), turn(y=90 * q))
        # Bearing and crank outside.
        brass.lathe((0, 0, 0), [(0, 0), (0.12, 0), (0.12, 0.04), (0.07, 0.09), (0, 0.1)], "brass", r=0.01)
        # A pointer on each pillar, cut like the hand of a sundial.
        brass.at()
        brass.prism((0.585 * q, 0, axle + 0.07), [(-0.1, 0), (0.12, 0), (0.2, 0.52), (0.13, 0.42), (0.03, 0.16)], 0.05, "brass", r=0.012, rot=turn(z=0 if q > 0 else 180) @ turn(x=90))
        brass.box((0.585 * q, 0, axle + 0.085), (0.24, 0.38, 0.035), "brass", r=0.012)
    both(wheel)
    for _, deg, d in _around(4, 0.5):
        brass.lathe(d * 0.655 + (0, 0, 0), [(0, 0.44), (0.05, 0.44), (0.09, 0.52), (0.075, 0.53), (0.0, 0.48)], "brass", r=0.008)
        pillars.box(d * 0.655 + (0, 0, 0.29), (0.11, 0.11, 0.32), "stone", r=0.02, rot=turn(z=deg))

    spool = m.layer("spool", 560, voxel=0.019, hidden=False, density=0.8)
    profile = [(0, -0.38)]
    for i in range(9):
        z = -0.36 + i * 0.09
        fat = 0.2 + 0.045 * math.cos((z / 0.4) * 1.3)
        profile += [(fat - 0.018, z - 0.04), (fat, z - 0.012), (fat, z + 0.012), (fat - 0.018, z + 0.04)]
    spool.lathe((0, 0, axle), profile + [(0, 0.4)], "sun", r=0.004, rot=turn(y=90))
    for _, _, d in _around(4, 0.5):
        spool.ball(d * 0.655 + (0, 0, 0.53), (0.055, 0.055, 0.075), "sun")
    _threads(m, "sun", 7, 0.23, 0.42, axle - 0.18)

    cloth = m.layer("banners", 420, voxel=0.0165)
    for x in (-0.585, 0.585):
        for q in (-1, 1):
            cloth.at((x, 0, 0), turn(z=90 * q))
            cloth.prism((0.185, 0, 0.98), [(-0.26, -0.085), (0.32, -0.085), (0.24, 0), (0.32, 0.085), (-0.26, 0.085)], 0.034, "sail", r=0.01, rot=turn(y=80))
            cloth.limb((0.14, -0.11, 1.24), (0.14, 0.11, 1.24), 0.02, 0.02, "wood")
    cloth.at()

    def decorate(c):
        stone = c.on("steps", "stone")
        c.brush(np.maximum(stone, np.maximum(c.on("pillars", "stone"), c.on("ring", "stone"))), "#f0e2c4", 0.6)
        r = np.hypot(c.p[:, 0], c.p[:, 1])
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        # Slabs on the steps, a ring of brass rays set into the lowest one.
        cut = np.abs((ang / math.tau * 32) % 1 - 0.5) / 32 * math.tau * r
        flat = c.n[:, 2] > 0.7
        c.brush(stone * flat * ramp(0.009, 0.004, cut), "#8f7c62", 0.8)
        c.brush(stone * flat * ramp(0.5, 0.64, noise(c.p, 4, 4, 4, 2.0)), "#f3e8cd", 0.5)
        masonry(c, c.on("pillars", "stone"), 0.1, 26)
        c.brush(c.on("pillars", "stone") * ramp(0.3, 0.02, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 7, 7, 7, 3.0)), "#8c9a4a", 0.6)
        c.brush(stone * ramp(0.12, 0.02, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 6, 6, 6, 9.0)), "#8c9a4a", 0.7)
        local = np.abs(c.p[:, 0]) - 0.585
        c.brush(c.on("banners", "sail") & ((np.abs(local) > 0.026) & (np.abs(local) < 0.058)), "#dd5c40", 0.95)
        _swirl(c, "sun_deep", "#a85a1c", 5, 26)
        _overflow(c, 8, "sun", "sun_deep")
        along = ((c.p[:, 0] + 0.36 + 0.045) / 0.09) % 1
        wound = c.on("spool") * (r < 0.5)
        light(c, wound * ramp(0.34, 0.2, np.minimum(along, 1 - along)), "sun_deep")
        c.brush(wound * ramp(0.1, 0.05, np.minimum(along, 1 - along)), "#a85a1c", 1.0, shine=0.4)

    m.decorate = decorate
    return m


def daywell_dusk():
    m = piece("daywell_dusk", 4.0, 1024)
    m.footprint = circle(0.78, 16)
    m.gradient = (0.92, 1.1)
    m.quality = 54
    m.sockets = {"light": ("", (0, 0, WATER + 0.05)), "top": ("", (0, 0, 1.3))}
    _basin(m, "slate", "slate_dark", 9, "glass", 9)
    stone = m.layer("feet", 900, voxel=0.0215)
    def foot(q):
        # Slabs, each turned further, hold the crescent.
        for i in range(4):
            stone.prism((0.625 * q, 0, 0.25 + i * 0.1), circle(0.18 - i * 0.012, 6, 0.1 * i * q), 0.094, "slate", r=0.016)
        for i in range(3):
            stone.prism((0, 0.6 * q, 0.24 + i * 0.09), circle(0.115 - i * 0.012, 6, 0.12 * i), 0.084, "slate", r=0.014)
    both(foot)
    stone.rough(0.006, 8)

    silver = m.layer("silver", 2750, voxel=0.0185)
    silver.ring((0, 0, 0.375), 0.525, 0.02, "silver", tall=1.6)
    def horn(q):
        path = []
        for i in range(13):
            t = i / 12
            a = math.radians(-32 + 113 * t)
            path.append(((0.71 * math.cos(a) + 0.02) * q, 0, 1.0 + (0.72 + 0.26 * t) * math.sin(a)))
        silver.tube(path, [0.022 + 0.105 * math.sin(math.pi * min(1, 0.12 + (i / 12) * 0.88)) ** 0.8 for i in range(13)], "silver", k=0.06)
        silver.ball((0.625 * q, 0, 0.64), 0.115, "silver_dark", k=0.012)
        # Smaller horns in front and behind carry the lamps.
        path = [(0, 0.6 * q, 0.46), (0, 0.67 * q, 0.66), (0, 0.65 * q, 0.86), (0, 0.55 * q, 1.0), (0, 0.45 * q, 1.02)]
        silver.tube(path, [0.055, 0.052, 0.042, 0.028, 0.012], "silver", k=0.04)
        lamps = [np.array([0, 0.47 * q, 0.93])]
        for s in (-1, 1):
            silver.tube([(0.74 * q, 0, 0.96), (0.8 * q, 0.1 * s, 1.0), (0.79 * q, 0.17 * s, 0.95)], 0.018, "silver_dark")
            lamps.append(np.array([0.79 * q, 0.17 * s, 0.86]))
        for spot in lamps:
            silver.cone(spot + (0, 0, 0.055), 0.055, 0.08, 0.02, "silver", r=0.01)
            silver.disc(spot + (0, 0, -0.09), 0.052, 0.03, "silver", r=0.01)
            silver.limb(spot + (0, 0, 0.05), spot + (0, 0, 0.12), 0.012, 0.012, "silver_dark")
    both(horn)
    # The spindle on its chain.
    silver.limb((-0.17, 0, 1.955), (0.17, 0, 1.955), 0.022, 0.022, "silver_dark")
    silver.ring((0, 0, 1.9), 0.04, 0.014, "silver_dark", rot=turn(x=90))
    silver.ring((0, 0, 1.83), 0.04, 0.014, "silver_dark", rot=turn(x=90, z=90))
    silver.ring((0, 0, 1.76), 0.04, 0.014, "silver_dark", rot=turn(x=90))
    silver.lathe((0, 0, 0), [(0, 0.84), (0.02, 0.86), (0.035, 0.98), (0.21, 1.0), (0.23, 1.03), (0.2, 1.06), (0.04, 1.08), (0.03, 1.66), (0.06, 1.7), (0.03, 1.75), (0, 1.75)], "silver", r=0.008)

    spool = m.layer("spool", 700, voxel=0.018, hidden=False, density=0.8)
    profile = [(0, 1.06)]
    for i in range(8):
        z = 1.1 + i * 0.068
        fat = 0.185 * math.sin(math.pi * (0.2 + 0.72 * i / 7)) ** 0.8 + 0.01
        profile += [(max(0.02, fat - 0.018), z - 0.03), (fat, z - 0.01), (fat, z + 0.01), (max(0.02, fat - 0.018), z + 0.03)]
    spool.lathe((0, 0, 0), profile + [(0, 1.62)], "glass", r=0.004)
    def lamp(q):
        for spot in ((0, 0.47 * q, 0.93), (0.79 * q, 0.17, 0.86), (0.79 * q, -0.17, 0.86)):
            spool.ball(spot, (0.062, 0.062, 0.08), "teal")
    both(lamp)
    _threads(m, "glass", 7, 0.23, -0.5, 0.97)

    cloth = m.layer("banners", 420, voxel=0.018)
    for q in (-1, 1):
        for s in (-1, 1):
            cloth.at((0.72 * q, 0, 0), turn(z=90 * s))
            cloth.prism((0.13, 0, 0.98), [(-0.16, -0.08), (0.34, -0.08), (0.42, 0), (0.34, 0.08), (-0.16, 0.08)], 0.034, "violet", r=0.006, rot=turn(y=87))
            cloth.limb((0.12, -0.105, 1.14), (0.12, 0.105, 1.14), 0.018, 0.018, "silver")
    cloth.at()

    def decorate(c):
        slabs = np.maximum(c.on("steps", "slate"), np.maximum(c.on("feet"), c.on("ring", "slate")))
        c.brush(slabs, "#8b95b6", 0.5)
        c.brush(slabs * ramp(0.5, 0.66, noise(c.p, 5, 5, 14, 3.0)), "#9aa5c6", 0.45)
        c.brush(slabs * ramp(0.46, 0.3, noise(c.p, 6, 6, 18, 13.0)), "#3f4664", 0.5)
        r = np.hypot(c.p[:, 0], c.p[:, 1])
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        cut = np.abs((ang / math.tau * 18) % 1 - 0.5) / 18 * math.tau * r
        c.brush(c.on("steps", "slate") * (c.n[:, 2] > 0.7) * ramp(0.009, 0.004, cut), "#353c58", 0.8)
        local = np.abs(c.p[:, 0]) - 0.72
        z = c.p[:, 2]
        moon = (np.hypot(local, z - 0.92) < 0.045) & (np.hypot(local - 0.02, z - 0.935) > 0.036)
        c.brush(c.on("banners", "violet") & moon, "#d9dcf0", 1.0)
        c.brush(c.on("banners", "violet") & (np.abs(np.abs(local) - 0.065) < 0.007), "#b7a4e6", 0.9)
        _swirl(c, "glass_deep", "#33226e", 4, -24)
        _overflow(c, 9, "glass", "glass_deep")
        along = ((z - 1.1 + 0.034) / 0.068) % 1
        light(c, c.on("spool", "glass") * ramp(0.34, 0.2, np.minimum(along, 1 - along)), "glass_deep")
        c.brush(c.on("spool", "glass") * ramp(0.1, 0.05, np.minimum(along, 1 - along)), "#33226e", 1.0, shine=0.4)

    m.decorate = decorate
    return m
