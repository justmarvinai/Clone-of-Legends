"""The two towers. Dawn holds the light with brass and sailcloth, dusk with slate and violet glass."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn
from .stone import circle, masonry, piece


def tower_dawn():
    m = piece("tower_dawn", 3.0, 1024)
    m.footprint = circle(0.5)
    m.sockets = {"muzzle": ("", (0, 0, 2.33))}
    base = m.layer("base", 900, voxel=0.022, density=0.8)
    for z, r, h in ((0.05, 0.56, 0.12), (0.17, 0.48, 0.14)):
        base.prism((0, 0, z), circle(r, 8, 0.5), h, "stone", r=0.02)
    base.lathe((0, 0, 0), [(0, 0.2), (0.38, 0.22), (0.3, 0.42), (0.245, 1.0), (0.225, 1.5), (0, 1.5)], "stone", r=0.01, k=0.03)
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        d = np.array([math.cos(a), math.sin(a), 0])
        base.box(d * 0.36 + (0, 0, 0.42), (0.2, 0.12, 0.62), "stone", r=0.02, k=0.02, rot=turn(z=math.degrees(a)) @ turn(y=-7))
        base.box(d * 0.375 + (0, 0, 0.76), (0.17, 0.15, 0.06), "brass", r=0.014, rot=turn(z=math.degrees(a)) @ turn(y=20))
    base.rough(0.006, 9)
    # Door and small lit windows.
    base.prism((0.3, 0, 0.42), [(-0.13, -0.085), (0.1, -0.085), (0.16, 0), (0.1, 0.085), (-0.13, 0.085)], 0.3, "wood_dark", r=0.01, k=0.01, op="cut", rot=turn(y=-90))
    for i, z in enumerate((0.86, 1.06, 1.26)):
        a = i * 2.2 + 0.7
        base.box((0.24 * math.cos(a), 0.24 * math.sin(a), z), (0.1, 0.055, 0.12), "sun", op="cut", r=0.02, rot=turn(z=math.degrees(a)))

    top = m.layer("top", 1500, voxel=0.017)
    top.lathe((0, 0, 0), [(0, 1.42), (0.23, 1.42), (0.27, 1.5), (0.38, 1.6), (0.4, 1.66), (0.4, 1.72), (0, 1.72)], "stone", r=0.01)
    top.ring((0, 0, 1.63), 0.385, 0.026, "brass")
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        top.box((0.355 * math.cos(a), 0.355 * math.sin(a), 1.79), (0.075, 0.13, 0.13), "stone", r=0.018, rot=turn(z=math.degrees(a)))
    top.lathe((0, 0, 0), [(0, 1.7), (0.2, 1.7), (0.14, 1.8), (0.11, 1.95), (0.2, 2.05), (0.3, 2.17), (0.28, 2.2), (0.17, 2.1), (0, 2.08)], "brass", r=0.012)
    top.ball((0, 0, 2.27), 0.17, "sun")
    # The great dial: a tilted ring with rays, the pointer catches the light.
    dial = m.layer("dial", 1200, voxel=0.0165)
    dial.at((0, 0, 2.3), turn(y=-38))
    dial.ring((0, 0, 0), 0.42, 0.03, "brass", tall=1.6)
    dial.ring((0, 0, 0), 0.34, 0.012, "brass_dark")
    for i in range(12):
        a = math.tau * i / 12
        d = np.array([math.cos(a), math.sin(a), 0])
        dial.limb(d * 0.42, d * (0.6 if i % 3 == 0 else 0.51), 0.028, 0.008, "brass", k=0.015)
        if i % 3 == 0:
            dial.limb(d * 0.34, d * 0.42, 0.014, 0.014, "brass_dark")
    dial.at()
    for y in (-1, 1):
        dial.tube([(0, 0.24 * y, 2.12), (0, 0.38 * y, 2.2), (0, 0.42 * y, 2.3)], 0.022, "brass_dark")

    # Sailcloth awnings, striped.
    sail = m.layer("sails", 900, voxel=0.015)
    for i in range(4):
        a = math.degrees(math.tau * (i + 0.5) / 4)
        f = turn(z=a)
        sail.at((0, 0, 0), f)
        sail.prism((0.36, 0, 1.36), [(-0.21, -0.085), (0.19, -0.15), (0.19, 0.15), (-0.21, 0.085), (-0.26, 0.04), (-0.2, 0.0), (-0.26, -0.04)], 0.022, "sail", r=0.006, rot=turn(y=-68) @ np.diag([1.0, 1.0, 1.0]))
        sail.limb((0.43, -0.17, 1.55), (0.43, 0.17, 1.55), 0.018, 0.018, "wood")
    sail.at()

    def decorate(c):
        masonry(c, c.on("base", "stone") | c.on("top", "stone"), 0.1, 11)
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        local = (ang / math.tau * 4) % 1 - 0.5
        r = np.hypot(c.p[:, 0], c.p[:, 1])
        c.brush(c.on("sails", "sail") & (np.abs((local * r * 26) % 1 - 0.5) < 0.24), "#dd5c40", 0.95)
        c.brush(c.on("base", "stone") * ramp(0.35, 0.02, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 7, 7, 7, 3.0)), "#8c9a4a", 0.6)

    m.decorate = decorate
    return m


def tower_dusk():
    m = piece("tower_dusk", 3.0, 1024)
    m.footprint = circle(0.5)
    m.sockets = {"muzzle": ("", (0, 0, 2.33))}
    base = m.layer("base", 1100, voxel=0.021, density=0.8)
    for z, r, h in ((0.05, 0.56, 0.12), (0.17, 0.47, 0.14)):
        base.prism((0, 0, z), circle(r, 6, 0.0), h, "slate", r=0.02)
    # Stacked slabs, each turned a little further than the one below.
    for i in range(9):
        z = 0.3 + i * 0.145
        base.prism((0, 0, z), circle(0.34 - i * 0.013 + 0.012 * (i % 2), 6, i * 0.085), 0.135, "slate", r=0.018)
    base.limb((0, 0, 0.2), (0, 0, 1.6), 0.27, 0.19, "slate_dark")
    for i in range(3):
        a = math.tau * i / 3
        base.box((0.27 * math.cos(a), 0.27 * math.sin(a), 0.9), (0.14, 0.07, 1.0), "glass", op="cut", r=0.02, rot=turn(z=math.degrees(a)) @ turn(y=-3))
    base.rough(0.007, 8)

    glass = m.layer("glass", 220, voxel=0.018, density=0.5)
    for i in range(3):
        a = math.tau * i / 3
        glass.box((0.235 * math.cos(a), 0.235 * math.sin(a), 0.9), (0.06, 0.055, 0.98), "glass", r=0.02, rot=turn(z=math.degrees(a)) @ turn(y=-3))

    top = m.layer("top", 1700, voxel=0.017)
    top.lathe((0, 0, 0), [(0, 1.5), (0.22, 1.5), (0.33, 1.62), (0.36, 1.7), (0.32, 1.76), (0.16, 1.78), (0.1, 1.86), (0, 1.86)], "slate", r=0.012)
    top.ring((0, 0, 1.69), 0.355, 0.028, "silver")
    # Three silver horns hold the glass without touching it.
    for i in range(3):
        a = math.tau * (i + 0.5) / 3
        d = np.array([math.cos(a), math.sin(a), 0])
        up = np.array([0, 0, 1.0])
        top.tube([d * 0.3 + up * 1.7, d * 0.43 + up * 1.92, d * 0.45 + up * 2.2, d * 0.33 + up * 2.5, d * 0.16 + up * 2.68], [0.07, 0.066, 0.055, 0.04, 0.012], "silver", k=0.03)
        top.ball(d * 0.42 + up * 1.9, 0.075, "silver_dark", k=0.01)
        # A lamp hangs below every horn.
        e = np.array([math.cos(a + math.pi / 3), math.sin(a + math.pi / 3), 0])
        top.tube([e * 0.32 + up * 1.7, e * 0.47 + up * 1.71, e * 0.48 + up * 1.58], 0.018, "silver_dark")
        top.ball(e * 0.48 + up * 1.49, (0.065, 0.065, 0.085), "teal")
        top.cone(e * 0.48 + up * 1.575, 0.05, 0.07, 0.02, "silver")
        top.disc(e * 0.48 + up * 1.4, 0.045, 0.03, "silver")
    top.lathe((0, 0, 0), [(0, 1.8), (0.09, 1.84), (0.06, 1.95), (0.14, 2.06), (0.12, 2.09), (0, 2.02)], "silver", r=0.01)
    top.ball((0, 0, 2.3), (0.17, 0.17, 0.21), "glass")

    banner = m.layer("banners", 420, voxel=0.015)
    for i in range(3):
        a = math.degrees(math.tau * (i + 0.5) / 3)
        banner.at((0, 0, 0), turn(z=a))
        banner.prism((0.385, 0, 1.3), [(-0.24, 0.0), (-0.15, -0.1), (0.34, -0.1), (0.34, 0.1), (-0.15, 0.1)], 0.022, "violet", r=0.006, rot=turn(y=-84))
        banner.limb((0.4, -0.12, 1.63), (0.4, 0.12, 1.63), 0.016, 0.016, "silver")
    banner.at()

    def decorate(c):
        slabs = c.on("base", "slate")
        c.brush(slabs * ramp(0.5, 0.66, noise(c.p, 5, 5, 16, 3.0)), "#8b95b5", 0.4)
        c.brush(slabs * ramp(0.46, 0.3, noise(c.p, 6, 6, 20, 13.0)), "#3f4664", 0.5)
        cloth = c.on("banners", "violet")
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        local = ((ang / math.tau * 3) % 1 - 0.5) * math.tau / 3 * np.hypot(c.p[:, 0], c.p[:, 1])
        moon = (np.hypot(local, c.p[:, 2] - 1.36) < 0.055) & (np.hypot(local - 0.025, c.p[:, 2] - 1.375) > 0.045)
        c.brush(cloth & moon, "#d9dcf0", 1.0)
        c.brush(cloth & (np.abs(np.abs(local) - 0.082) < 0.008), "#b7a4e6", 0.9)

    m.decorate = decorate
    return m
