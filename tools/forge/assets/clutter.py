"""Lamps, fences, supplies and what else stands around."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from forge.shapes import both, turn
from .stone import circle, piece


def lamp(dusk):
    m = piece("lamp_dusk" if dusk else "lamp_dawn", 2.0, 256)
    m.footprint = circle(0.12, 8)
    m.sockets = {"light": ("", (0.3, 0, 1.22))}
    body = m.layer("post", 700, voxel=0.018)
    metal, dark, post = ("silver", "silver_dark", "slate_dark") if dusk else ("brass", "brass_dark", "wood")
    body.disc((0, 0, 0.04), 0.15, 0.1, "stone_dark", r=0.03)
    body.limb((0, 0, 0.05), (0, 0, 1.45), 0.05, 0.034, post)
    body.ring((0, 0, 0.3), 0.052, 0.018, metal, tall=1.5)
    body.tube([(0, 0, 1.38), (0.08, 0, 1.55), (0.24, 0, 1.56), (0.3, 0, 1.44)], [0.034, 0.03, 0.026, 0.022], post, k=0.02)
    body.cone((0.3, 0, 1.37), 0.09, 0.125, 0.03, metal, r=0.012)
    body.disc((0.3, 0, 1.09), 0.085, 0.035, metal, r=0.012)
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        body.limb((0.3 + 0.09 * math.cos(a), 0.09 * math.sin(a), 1.1), (0.3 + 0.105 * math.cos(a), 0.105 * math.sin(a), 1.34), 0.011, 0.011, dark)
    body.ball((0.3, 0, 1.22), (0.075, 0.075, 0.1), "teal" if dusk else "sun")
    return m


def fence():
    m = piece("fence", 2.0, 256)
    rng = np.random.default_rng(3)
    wood = m.layer("fence", 420, voxel=0.017)
    for x in (-0.62, 0.0, 0.62):
        wood.box((x, 0, 0.22), (0.09, 0.09, 0.62), "wood_dark", r=0.02, rot=turn(x=rng.uniform(-5, 5), y=rng.uniform(-5, 5)))
    for z in (0.2, 0.4):
        for x in (-0.31, 0.31):
            wood.box((x, 0.045 * (1 if x > 0 else -1), z), (0.72, 0.035, 0.09), "wood", r=0.012, rot=turn(y=rng.uniform(-5, 5)))
    wood.rough(0.006, 14)
    m.footprint = [(-0.68, -0.07), (0.68, -0.07), (0.68, 0.07), (-0.68, 0.07)]
    return m


def springboard():
    """Marks a ledge where one can jump down: worn boards over the edge, bright arrows, two pennants. Belongs to nobody."""
    m = piece("springboard", 2.0, 256)
    m.gradient = (0.9, 1.1)
    rng = np.random.default_rng(11)
    lean = turn(y=-7)
    boards = m.layer("boards", 420, voxel=0.018)
    for i in range(5):
        y = -0.44 + i * 0.22
        long = 1.36 + rng.uniform(-0.1, 0.1)
        boards.at((0.04 + rng.uniform(-0.03, 0.03), y, 0.16), lean)
        boards.box((0, 0, 0), (long, 0.205, 0.05), "wood", r=0.014)
        boards.at()
    frame = m.layer("frame", 420, voxel=0.018)
    for x in (-0.42, 0.34):
        frame.box((x, 0, 0.1 + x * 0.12), (0.1, 1.2, 0.09), "wood_dark", r=0.02)
    for y in (-0.62, 0.62):
        frame.limb((0.3, y, -0.3), (0.34, y * 1.05, 0.86), 0.05, 0.038, "wood_dark")
        frame.ball((0.342, y * 1.053, 0.88), 0.052, "brass")
        frame.ring((0.325, y * 1.03, 0.45), 0.05, 0.016, "brass", tall=1.4)
    cloth = m.layer("cloth", 160, voxel=0.018)
    for y, a in ((-0.65, -14), (0.65, 10)):
        cloth.prism((0.6, y, 0.68), [(-0.24, -0.1), (0.26, 0.0), (-0.24, 0.1)], 0.03, "sail", r=0.008, rot=turn(z=a) @ turn(x=90))
    m.footprint = [(-0.68, -0.62), (0.68, -0.66), (0.68, 0.66), (-0.68, 0.62)]

    def decorate(c):
        wood = c.on("boards", "wood")
        c.brush(wood * ramp(0.52, 0.64, noise(c.p, 5, 26, 20, 3.0)), "#c08a52", 0.5)
        c.brush(wood * ramp(0.46, 0.34, noise(c.p, 5, 26, 20, 9.0)), "#5f3a20", 0.5)
        # Three arrows in chalky paint, rubbed off a little.
        worn = ramp(0.3, 0.44, noise(c.p, 12, 12, 12, 5.0))
        d = Drawing(c, wood * (c.n[:, 2] > 0.6) * worn, c.p[:, 0], c.p[:, 1], soft=0.01)
        for x in (-0.44, -0.08, 0.28):
            d.fill(d.path([(x, -0.36), (x + 0.24, 0), (x, 0.36)], 0.062), "#fff0c4", 0.95)

    m.decorate = decorate
    return m


def supplies(dusk):
    """A small camp of each army behind its tower."""
    m = piece("supplies_dusk" if dusk else "supplies_dawn", 1.8, 512)
    cloth, metal = ("violet", "silver") if dusk else ("coral", "brass")
    wood = m.layer("crates", 900, voxel=0.017)
    for x, y, z, s, a in ((-0.3, 0.1, 0.17, 0.34, 8), (0.12, 0.26, 0.17, 0.34, -14), (-0.12, 0.16, 0.48, 0.28, 24)):
        r = turn(z=a)
        wood.at((x, y, z), r)
        wood.box((0, 0, 0), (s, s, s), "wood", r=0.012)
        for q in (-1, 1):
            wood.box((0, 0, q * s * 0.42), (s * 1.06, s * 1.06, s * 0.14), "wood_dark", r=0.01)
        wood.at()
    for x, y in ((0.36, -0.12), (-0.02, -0.26)):
        wood.lathe((x, y, 0), [(0, 0), (0.13, 0), (0.165, 0.2), (0.13, 0.4), (0, 0.4)], "wood", r=0.01)
        for z in (0.09, 0.31):
            wood.ring((x, y, z), 0.148, 0.014, metal, tall=1.4)
    soft = m.layer("sacks", 380, voxel=0.018)
    soft.ball((-0.42, -0.2, 0.11), (0.17, 0.14, 0.13), "sail")
    soft.ball((-0.3, -0.34, 0.1), (0.15, 0.13, 0.12), "sail")
    soft.box((0.13, 0.27, 0.355), (0.4, 0.4, 0.03), cloth, r=0.012)
    soft.box((0.13, 0.05, 0.25), (0.36, 0.03, 0.22), cloth, r=0.012, k=0.03)
    m.footprint = [(-0.55, -0.4), (0.1, -0.44), (0.52, -0.28), (0.52, 0.2), (0.32, 0.46), (-0.4, 0.34), (-0.58, 0.0)]

    def decorate(c):
        c.brush(c.on("crates", "wood") * ramp(0.52, 0.64, noise(c.p, 6, 6, 30, 3.0)), "#c08a52", 0.45)
        c.brush(c.on("crates", "wood") * ramp(0.46, 0.34, noise(c.p, 6, 6, 26, 9.0)), "#5f3a20", 0.5)

    m.decorate = decorate
    return m


def bale():
    m = piece("bale", 1.7, 256)
    straw = m.layer("straw", 380, voxel=0.02)
    straw.disc((0, 0, 0.3), 0.32, 0.5, "straw", r=0.05, rot=turn(x=90))
    straw.disc((0.62, 0.1, 0.24), 0.26, 0.44, "straw", r=0.05, rot=turn(x=90, z=28))
    straw.rough(0.012, 22)
    for y in (-0.12, 0.12):
        straw.ring((0, y, 0.3), 0.318, 0.012, "wood_dark", rot=turn(x=90))
    m.footprint = [(-0.32, -0.27), (0.5, -0.27), (0.92, -0.02), (0.8, 0.38), (-0.32, 0.27)]

    def decorate(c):
        s = c.on("straw", "straw")
        c.brush(s * ramp(0.52, 0.6, noise(c.p, 40, 8, 40, 3.0)), "#f3d583", 0.7)
        c.brush(s * ramp(0.46, 0.36, noise(c.p, 44, 9, 44, 9.0)), "#9a7230", 0.6)

    m.decorate = decorate
    return m


def straw_post():
    """Practice figure: a sack of straw on a pole that has seen many swords."""
    m = piece("straw_post", 1.9, 512)
    wood = m.layer("pole", 260, voxel=0.017)
    wood.limb((0, 0, 0), (0.01, 0, 1.2), 0.055, 0.045, "wood_dark")
    wood.limb((0, -0.42, 0.86), (0, 0.42, 0.82), 0.035, 0.035, "wood")
    both(lambda q: wood.box((0, 0.13 * q, 0.03), (0.09, 0.26, 0.06), "wood_dark", r=0.015))
    both(lambda q: wood.box((0.13 * q, 0, 0.03), (0.26, 0.09, 0.06), "wood_dark", r=0.015))
    straw = m.layer("straw", 760, voxel=0.018)
    straw.lathe((0, 0, 0), [(0, 0.3), (0.17, 0.32), (0.2, 0.5), (0.155, 0.62), (0.22, 0.82), (0.17, 0.94), (0, 0.98)], "straw", r=0.02)
    straw.ball((0.01, 0, 1.12), (0.145, 0.14, 0.15), "straw", k=0.03)
    both(lambda q: straw.limb((0, 0.2 * q, 0.86), (0, 0.38 * q, 0.83), 0.085, 0.07, "straw", k=0.03))
    both(lambda q: straw.cone((0, 0.45 * q, 0.82), 0.15, 0.04, 0.085, "straw", r=0.01, rot=turn(x=-90 * q)))
    straw.cone((0, 0, 0.24), 0.16, 0.2, 0.14, "straw", r=0.01)
    straw.rough(0.014, 24)
    cloth = m.layer("cloth", 420, voxel=0.017)
    cloth.ring((0, 0, 0.61), 0.165, 0.028, "coral", tall=1.8)
    cloth.lathe((0, 0, 0), [(0.18, 1.14), (0.31, 1.13), (0.3, 1.16), (0.17, 1.2), (0.13, 1.33), (0, 1.36), (0, 1.3), (0.1, 1.28), (0.14, 1.17)], "sail", r=0.008)
    cloth.ring((0, 0, 1.2), 0.165, 0.018, "coral", tall=1.5)
    cloth.disc((0.205, 0, 0.78), 0.1, 0.03, "coral", r=0.01, rot=turn(y=84))
    cloth.disc((0.215, 0, 0.78), 0.055, 0.03, "sail", r=0.01, rot=turn(y=84))
    cloth.disc((0.225, 0, 0.78), 0.022, 0.03, "coral", r=0.006, rot=turn(y=84))

    def decorate(c):
        s = c.on("straw", "straw")
        c.brush(s * ramp(0.52, 0.6, noise(c.p, 34, 34, 7, 3.0)), "#f3d583", 0.7)
        c.brush(s * ramp(0.46, 0.36, noise(c.p, 36, 36, 8, 9.0)), "#94692b", 0.65)
        # Two button eyes and a stitched smile.
        face = c.p - (0.15, 0, 1.12)
        for y in (-0.05, 0.05):
            c.brush(s * ramp(0.02, 0.013, np.hypot(face[:, 1] - y, face[:, 2] - 0.02)) * (face[:, 0] > -0.06), "#3a2a20", 1.0)
        bow = np.abs(face[:, 2] + 0.045 - face[:, 1] ** 2 * 5)
        c.brush(s * ramp(0.009, 0.005, bow) * (np.abs(face[:, 1]) < 0.055) * (face[:, 0] > -0.06), "#3a2a20", 1.0)

    m.decorate = decorate
    return m
