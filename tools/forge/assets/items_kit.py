"""
Small props for the pictures of the shop. They are made for one photo only, looking along -x: y is to the right, z is up.
Every prop fills about one unit around the origin. Nothing here ships, `pnpm forge items` writes to tools/forge/out.
"""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import Model, turn

COLORS = {
    "steel": ("#c3ccd9", 0.6),
    "steel_dark": ("#7d8798", 0.55),
    "iron": ("#626b7d", 0.5),
    "iron_dark": ("#3d4452", 0.45),
    "silver": ("#d3dbec", 0.62),
    "brass": ("#e6ae42", 0.62),
    "brass_dark": ("#9a6a28", 0.5),
    "copper": ("#cf7142", 0.58),
    "rust": ("#a4502a", 0.12),
    "rust_dark": ("#6a3322", 0.1),
    "wood": ("#a86a3a", 0.0),
    "wood_dark": ("#6a4024", 0.0),
    "wood_pale": ("#d8b07a", 0.0),
    "leather": ("#96562f", 0.1),
    "leather_dark": ("#5d3320", 0.1),
    "leather_red": ("#a63a30", 0.12),
    "bone": ("#efe2c4", 0.05),
    "horn": ("#7a6656", 0.15),
    "cream": ("#f6e8c8", 0.0),
    "linen": ("#d9c8a6", 0.0),
    "red": ("#cf3f35", 0.08),
    "wine": ("#8e2036", 0.2),
    "coral": ("#ea6a48", 0.0),
    "gold_cloth": ("#e9b54a", 0.05),
    "blue": ("#3f7fc4", 0.1),
    "navy": ("#2b3a68", 0.1),
    "teal_cloth": ("#3fa79c", 0.0),
    "green": ("#5f9a4c", 0.0),
    "green_dark": ("#38612f", 0.0),
    "violet": ("#7b55c4", 0.05),
    "violet_dark": ("#47317e", 0.05),
    "mist": ("#a9c4e4", 0.1),
    "night": ("#3a3650", 0.15),
    "stone": ("#b4a894", 0.0),
    "stone_dark": ("#7c7163", 0.0),
    "clay": ("#c26a44", 0.05),
    "paper": ("#f2e4c2", 0.0),
    "glassware": ("#b7e0dc", 0.55),
    "ice": ("#c9ecfa", 0.5),
    "sun": ("#ffb648", 1.0),
    "ember": ("#ff6a2a", 1.0),
    "glow_red": ("#e8283c", 1.0),
    "glow_teal": ("#4fe0cc", 1.0),
    "glow_green": ("#5cc42e", 1.0),
    "glow_blue": ("#4aa4ff", 1.0),
    "glow_violet": ("#9560ff", 1.0),
    "glow_ice": ("#a8e4ff", 1.0),
}

# Leans a tall thing from the lower left to the upper right.
LEAN = turn(x=-42)
FACE = turn(y=90)


def prop(name, texture=256):
    m = Model(name, COLORS, texture=texture)
    m.kind = "item"
    m.gradient = (0.86, 1.1)
    m.ao_reach = 0.3
    m.extent = 1.15
    m.quality = 90
    m.touches = []
    m.decorate = lambda c: _wear(c, m.touches)
    return m


def part(m, name, tris=1300, voxel=0.0145, **options):
    layer = m.layer(name, tris, voxel=voxel, hidden=False, **options)
    layer.below = 1.15
    return layer


def _wear(c, touches):
    """What every used thing has: grain in wood, scratches on metal, stains on leather. Then the own touches of the prop."""
    names = c.model.names
    is_one_of = lambda *some: np.isin(c.tint, [names.index(n) for n in some])
    grain = noise(c.p, 26, 9, 9, 3.0)
    wood = is_one_of("wood", "wood_dark", "wood_pale")
    c.brush(wood * ramp(0.54, 0.66, grain), "#e2b27a", 0.35)
    c.brush(wood * ramp(0.46, 0.34, grain), "#3d2314", 0.4)
    metal = is_one_of("steel", "steel_dark", "iron", "silver", "brass", "copper")
    c.brush(metal * ramp(0.58, 0.68, noise(c.p, 9, 30, 30, 7.0)), "#ffffff", 0.22)
    leather = is_one_of("leather", "leather_dark", "leather_red")
    c.brush(leather * ramp(0.55, 0.66, noise(c.p, 7, 7, 7, 13.0)), "#e0a070", 0.3)
    c.brush(leather * ramp(0.44, 0.34, noise(c.p, 9, 9, 9, 17.0)), "#2a1510", 0.35)
    rust = is_one_of("rust", "rust_dark")
    c.brush(rust * ramp(0.52, 0.6, noise(c.p, 14, 14, 14, 21.0)), "#d9803e", 0.7)
    c.brush(rust * ramp(0.46, 0.38, noise(c.p, 11, 11, 11, 25.0)), "#5a2c22", 0.6)
    stone = is_one_of("stone", "stone_dark", "clay")
    c.brush(stone * ramp(0.53, 0.63, noise(c.p, 8, 8, 8, 29.0)), "#f0e4cc", 0.35)
    c.brush(stone * ramp(0.46, 0.36, noise(c.p, 9, 9, 9, 33.0)), "#54483f", 0.35)
    for touch in touches:
        touch(c)


def around(count, shift=0.0):
    """Directions in the plane of the picture: number, angle in degrees, direction."""
    for i in range(count):
        a = math.tau * (i + shift) / count
        yield i, math.degrees(a), np.array([0, math.cos(a), math.sin(a)])


def flat(layer, outline, thick, color, x=0.0, r=0.012, k=0.0, op="join", bevel=0.0):
    """Outline (y, z) as seen in the picture, `thick` deep. A bevel makes a second, thinner and wider body: an edge."""
    face = np.array([[0, 0, 1.0], [1.0, 0, 0], [0, 1.0, 0]])
    layer.prism((x, 0, 0), outline, thick, color, r=r, k=k, rot=face, op=op)
    return layer


def blade(layer, start, end, wide, thick, color, tip=0.25, bend=0.0):
    """Double-edged blade in the picture plane with a ridge: two wedges put together by their distance."""
    a, b = np.asarray(start, float), np.asarray(end, float)
    long = float(np.linalg.norm(b - a))
    d = (b - a) / long
    n = np.array([-d[1], d[0]])
    points = []
    for side in (1, -1):
        row = []
        for t in np.linspace(0, 1, 9):
            w = wide * (1 if t < 1 - tip else max(0.02, (1 - t) / tip) ** 0.7)
            row.append(a + d * long * t + n * (side * w / 2 + bend * math.sin(t * math.pi) * 1.0))
        points += row if side == 1 else row[::-1]
    flat(layer, [tuple(p) for p in points], thick * 0.45, color, r=0.004)
    middle = [tuple(a * (1 - t) + b * t + n * bend * math.sin(t * math.pi)) for t in np.linspace(0, 1 - tip * 0.6, 6)]
    layer.tube([(0, y, z) for y, z in middle], [thick * 0.55] * 5 + [thick * 0.2], color, k=wide * 0.3)
    return layer


def curve(points, steps=5):
    """A soft line through the points."""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.arange(steps) / steps:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return out + [p[-2]]


def wrap(layer, a, b, radius, color, turns=6, tube=0.02):
    """Cord wound around a handle from a to b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    from forge.shapes import facing

    for i in range(turns):
        t = (i + 0.5) / turns
        layer.ring(a + (b - a) * t, radius, tube, color, rot=facing(b - a) @ turn(x=9))
    return layer


def flame(layer, spot, size, color="sun", heart=None, lean=0.0):
    """Drop-shaped flame."""
    y, z = spot[1], spot[2]
    layer.ball((spot[0], y, z), size * 0.42, color)
    layer.limb((spot[0], y, z + size * 0.1), (spot[0], y + lean, z + size), size * 0.36, size * 0.04, color, k=size * 0.2)
    if heart:
        layer.ball((spot[0] + size * 0.22, y, z - size * 0.02), size * 0.27, heart)
    return layer
