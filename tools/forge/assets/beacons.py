"""The light behind each gate tower: a great lens that throws daylight or lamplight down its lane. It looks along +x."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import both, turn
from .stone import circle, light, masonry, piece

LENS = np.array([0.03, 0, 1.38])
TILT = turn(y=62)


def _lens(m, name, color, tris, radius):
    """A stepped lens: rings of glass, each cut a little steeper than the next."""
    glass = m.layer(name, tris, voxel=0.0155, hidden=False, density=2.0)
    glass.at(LENS, TILT)
    steps = [(0, -0.05)]
    for i in range(5):
        r = radius * (1 - i * 0.17)
        steps += [(r, -0.05 if i == 0 else 0.02 + i * 0.016), (r - 0.012, 0.045 + i * 0.018)]
    steps += [(0, 0.15)]
    glass.lathe((0, 0, 0), steps, color, r=0.004)
    glass.ball((0, 0, 0.11), (radius * 0.2, radius * 0.2, 0.07), color, k=0.02)
    glass.at()


def _rings(c, layer, radius, dark):
    """Thin dark lines between the steps of the lens give the light a drawing."""
    local = (c.p - LENS) @ TILT
    r = np.hypot(local[:, 0], local[:, 1]) / radius
    ring = np.abs(((1 - r) / 0.17 + 0.5) % 1 - 0.5) * 0.17 + (r < 0.25)
    spoke = np.abs((np.arctan2(local[:, 1], local[:, 0]) / math.tau * 8) % 1 - 0.5) / 8 * math.tau * r + (r < 0.3)
    line = np.maximum(ramp(0.03, 0.012, np.minimum(ring, spoke)), local[:, 2] < -0.01)
    c.brush(c.on(layer) * line, dark, 1.0, shine=0.4)


def beacon_dawn():
    m = piece("beacon_dawn", 2.5, 512)
    m.footprint = circle(0.54)
    m.sockets = {"light": ("", tuple(LENS)), "muzzle": ("", tuple(LENS + TILT @ (0, 0, 0.2)))}
    base = m.layer("plinth", 1100, voxel=0.02)
    for z, r, h in ((0.05, 0.56, 0.12), (0.15, 0.47, 0.12)):
        base.prism((0, 0, z), circle(r, 8, 0.5), h, "stone", r=0.02)
    base.lathe((0, 0, 0), [(0, 0.1), (0.4, 0.1), (0.35, 0.28), (0.3, 0.62), (0.31, 0.7), (0.4, 0.78), (0.4, 0.87), (0, 0.87)], "stone", r=0.01, k=0.02)
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        d = np.array([math.cos(a), math.sin(a), 0])
        base.box(d * 0.36 + (0, 0, 0.36), (0.13, 0.13, 0.5), "stone", r=0.02, k=0.015, rot=turn(z=math.degrees(a)) @ turn(y=-8))
        # Slots in the plinth let some of the light out.
        e = np.array([math.cos(a + math.pi / 4), math.sin(a + math.pi / 4), 0])
        base.prism(e * 0.33 + (0, 0, 0.48), [(-0.13, -0.05), (0.09, -0.05), (0.14, 0), (0.09, 0.05), (-0.13, 0.05)], 0.12, "sun", r=0.008, op="cut", rot=turn(z=math.degrees(a) + 45) @ turn(y=-84))
    base.rough(0.006, 9)
    brass = m.layer("frame", 2350, voxel=0.0165)
    brass.ring((0, 0, 0.83), 0.4, 0.028, "brass", tall=1.3)
    brass.lathe((0, 0, 0), [(0, 0.85), (0.28, 0.85), (0.2, 0.93), (0.12, 0.98), (0, 0.99)], "brass_dark", r=0.01)
    def arm(q):
        brass.tube([(0.02, 0.06 * q, 0.95), (0.03, 0.34 * q, 1.0), (0.03, 0.52 * q, 1.16), (0.03, 0.54 * q, 1.38)], [0.075, 0.066, 0.052, 0.05], "brass", k=0.03)
        brass.disc((0.03, 0.54 * q, 1.38), 0.085, 0.09, "brass_dark", r=0.015, rot=turn(x=90))
        brass.ball((0.03, 0.6 * q, 1.38), 0.05, "coral")
    both(arm)
    brass.at(LENS, TILT)
    brass.ring((0, 0, 0), 0.445, 0.04, "brass", tall=1.9)
    # Behind the glass sits the lamp house with its chimney.
    brass.lathe((0, 0, 0), [(0, -0.3), (0.17, -0.3), (0.24, -0.24), (0.42, -0.06), (0.42, -0.02), (0, -0.02)], "brass_dark", r=0.012)
    for i in range(16):
        a = math.tau * i / 16
        d = np.array([math.cos(a), math.sin(a), 0])
        brass.limb(d * 0.45, d * (0.6 if i % 2 == 0 else 0.53), 0.034, 0.008, "brass", k=0.015)
    brass.at()
    chimney = LENS + TILT @ (0, 0, -0.26)
    brass.tube([chimney, chimney + (-0.06, 0, 0.12), chimney + (-0.06, 0, 0.36)], 0.06, "brass_dark", k=0.02)
    brass.cone(chimney + (-0.06, 0, 0.42), 0.11, 0.11, 0.03, "brass", r=0.012)
    _lens(m, "lens", "sun", 620, 0.4)
    cloth = m.layer("pennants", 460, voxel=0.0155)
    for i in range(4):
        cloth.at((0, 0, 0), turn(z=90 * i + 45))
        cloth.prism((0.445, 0, 0.66), [(-0.17, -0.1), (0.12, -0.1), (0.05, 0), (0.12, 0.1), (-0.17, 0.1)], 0.02, "sail", r=0.006, rot=turn(y=82))
        cloth.limb((0.425, -0.12, 0.83), (0.425, 0.12, 0.83), 0.018, 0.018, "wood")
    cloth.at()

    def decorate(c):
        masonry(c, c.on("plinth", "stone"), 0.1, 11)
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        local = ((ang / math.tau * 4) % 1 - 0.5) * math.tau / 4 * np.hypot(c.p[:, 0], c.p[:, 1])
        c.brush(c.on("pennants", "sail") & ((local * 15 + 0.25) % 1 < 0.5), "#dd5c40", 0.95)
        c.brush(c.on("plinth", "stone") * ramp(0.3, 0.02, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 7, 7, 7, 3.0)), "#8c9a4a", 0.6)
        _rings(c, "lens", 0.4, "#b8702a")

    m.decorate = decorate
    return m


def beacon_dusk():
    m = piece("beacon_dusk", 2.5, 512)
    m.footprint = circle(0.54)
    m.sockets = {"light": ("", tuple(LENS)), "muzzle": ("", tuple(LENS + TILT @ (0, 0, 0.2)))}
    base = m.layer("plinth", 1200, voxel=0.019)
    for z, r, h in ((0.05, 0.56, 0.12), (0.15, 0.46, 0.12)):
        base.prism((0, 0, z), circle(r, 6), h, "slate", r=0.02)
    for i in range(4):
        base.prism((0, 0, 0.28 + i * 0.145), circle(0.36 - i * 0.022, 6, i * 0.1), 0.132, "slate", r=0.018)
    base.limb((0, 0, 0.2), (0, 0, 0.8), 0.27, 0.22, "slate_dark")
    base.lathe((0, 0, 0), [(0, 0.76), (0.24, 0.76), (0.36, 0.84), (0.34, 0.9), (0.18, 0.93), (0, 0.93)], "slate", r=0.012)
    base.rough(0.007, 8)
    metal = m.layer("moon", 1900, voxel=0.0165)
    metal.ring((0, 0, 0.845), 0.355, 0.026, "silver", tall=1.2)
    metal.lathe((0, 0, 0), [(0, 0.88), (0.16, 0.9), (0.09, 0.99), (0, 0.99)], "silver_dark", r=0.01)
    # A crescent of silver carries the glass, thick below and pointed at its horns.
    metal.at(LENS, TILT)
    points, radii = [], []
    for i in range(15):
        a = math.radians(62 + i * (236 / 14))
        thick = math.sin(math.pi * i / 14)
        reach = 0.47 + 0.03 * thick
        points.append((-reach * math.cos(a - math.pi) * -1, reach * math.sin(a), 0))
        radii.append(0.014 + 0.085 * thick**0.8)
    metal.tube(points, radii, "silver", k=0.07)
    metal.lathe((0, 0, 0), [(0, -0.22), (0.1, -0.22), (0.3, -0.12), (0.42, -0.05), (0.4, -0.02), (0, -0.02)], "silver_dark", r=0.012)
    metal.at()
    metal.limb((0.06, 0, 0.94), LENS + TILT @ (0.3, 0, -0.1), 0.085, 0.08, "silver_dark", k=0.02)
    for q in (-1, 1):
        tip = LENS + TILT @ (-0.24, 0.42 * q, 0)
        hang = tip + (0.0, 0.1 * q, -0.1)
        metal.tube([tip, tip + (0, 0.09 * q, 0.02), hang], 0.013, "silver_dark")
        metal.cone(hang + (0, 0, -0.03), 0.055, 0.075, 0.018, "silver", r=0.008)
        metal.disc(hang + (0, 0, -0.21), 0.048, 0.03, "silver", r=0.01)
        metal.ball(hang + (0, 0, -0.12), (0.064, 0.064, 0.082), "teal")
    _lens(m, "lens", "glass", 640, 0.4)
    small = m.layer("runes", 260, voxel=0.0155, hidden=False)
    for i in range(3):
        a = 120 * i
        small.at((0, 0, 0), turn(z=a))
        small.box((0.3, 0, 0.5), (0.06, 0.05, 0.42), "glass", r=0.018, rot=turn(y=-9))
    small.at()
    cloth = m.layer("banners", 330, voxel=0.0155)
    for i in range(3):
        cloth.at((0, 0, 0), turn(z=120 * i + 60))
        cloth.prism((0.385, 0, 0.62), [(-0.2, -0.09), (0.2, -0.09), (0.26, 0), (0.2, 0.09), (-0.2, 0.09)], 0.02, "violet", r=0.006, rot=turn(y=84))
        cloth.limb((0.37, -0.11, 0.83), (0.37, 0.11, 0.83), 0.016, 0.016, "silver")
    cloth.at()

    def decorate(c):
        slabs = c.on("plinth")
        c.brush(slabs, "#7f88a6", 0.25)
        c.brush(slabs * ramp(0.5, 0.66, noise(c.p, 5, 5, 16, 3.0)), "#9aa5c6", 0.45)
        c.brush(slabs * ramp(0.46, 0.3, noise(c.p, 6, 6, 20, 13.0)), "#3f4664", 0.5)
        cloth = c.on("banners", "violet")
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        local = ((ang / math.tau * 3) % 1 - 0.5) * math.tau / 3 * np.hypot(c.p[:, 0], c.p[:, 1])
        disc = np.hypot(local, c.p[:, 2] - 0.6) < 0.048
        c.brush(cloth & disc, "#d9dcf0", 1.0)
        c.brush(cloth & (np.abs(np.abs(local) - 0.072) < 0.008), "#b7a4e6", 0.9)
        _rings(c, "lens", 0.4, "#4a3580")

    m.decorate = decorate
    return m
