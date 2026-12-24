"""What abilities put into the world in numbers: barrows and their dead, stone sheep, a wall of ship steel, a big coin."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import Model, both, facing, turn

from . import nim

GRAVE = {
    "bone": ("#e8dab6", 0.05),
    "bone_dark": ("#a98d63", 0.0),
    "earth": ("#74503a", 0.0),
    "earth_dark": ("#3c2a28", 0.0),
    "grass": ("#86a845", 0.0),
    "stone": ("#a29eab", 0.05),
    "bronze": ("#c48a38", 0.5),
    "rust": ("#a5522f", 0.35),
    "cloth": ("#7c2f4e", 0.0),
    "glow": ("#4dffb4", 1.0),
}
SHEEP = {
    "stone": ("#a9adbd", 0.05),
    "stone_dark": ("#6d7186", 0.05),
    "moss": ("#7f9d4c", 0.0),
    "quartz": ("#ff6fb0", 1.0),
    "brass": ("#d9a441", 0.6),
}
YARD = {
    "steel": ("#5d6b7d", 0.45),
    "steel_dark": ("#343e4e", 0.35),
    "teal": ("#2c8a84", 0.12),
    "red": ("#b8452f", 0.1),
    "copper": ("#d2703a", 0.55),
    "brass": ("#e0a83e", 0.6),
    "cream": ("#efe3c8", 0.0),
    "glow": ("#ffb04a", 1.0),
}


def _thing(name, palette, texture=256):
    m = Model(name, palette, texture=texture)
    m.scale, m.kind, m.ao_reach, m.gradient, m.extent = 1.0, "world", 0.5, (0.74, 1.1), 1.6
    return m


def _grassy(c, mask, base):
    top = c.n[:, 2] + 0.35 * (noise(c.p, 7, 7, 7, 2.0) - 0.5) + 0.3 * (c.p[:, 2] - base)
    c.brush(mask * ramp(0.1, 0.3, top), "#7d9f3f", 1.0)
    c.brush(mask * ramp(0.3, 0.55, top) * ramp(0.45, 0.62, noise(c.p, 9, 9, 9, 9.0)), "#a7bd55", 0.7)
    c.brush(mask * ramp(0.1, -0.05, top) * ramp(0.58, 0.66, noise(c.p, 12, 12, 9, 19.0)), "#a99a8c", 0.7)


def _spiral(c, mask, y, z, size, color="#4dffb4"):
    r, a = np.hypot(y, z), np.arctan2(z, y) / math.tau
    line = np.abs(((r / (size * 0.36) - a) % 1) - 0.5)
    c.brush(mask * (r < size) * ramp(0.34, 0.42, line), color, 0.95, shine=0.95)


def barrow():
    """A small mound with a stone door. Somebody waits behind it. The door looks along x."""
    m = _thing("dunmarrow_barrow", GRAVE, 512)
    m.sockets = {"door": ("", (0.72, 0, 0.42))}
    mound = m.layer("mound", 620, voxel=0.024)
    mound.ball((-0.1, 0, 0.12), (0.86, 0.9, 0.86), "earth")
    mound.ball((0.32, 0, 0.1), (0.5, 0.62, 0.56), "earth", k=0.15)
    mound.rough(0.035, 4.5)
    mound.box((0.78, 0, 0.32), (0.42, 0.36, 0.66), "earth_dark", op="cut", r=0.03)
    mound.half((0, 0, -0.03), (0, 0, 1), op="cut")
    door = m.layer("door", 420, voxel=0.0195)
    both(lambda y: door.box((0.72, 0.27 * y, 0.34), (0.26, 0.17, 0.74), "stone", r=0.045, rot=turn(x=4 * y, y=3)))
    door.box((0.7, 0, 0.76), (0.32, 0.82, 0.17), "stone", r=0.05, rot=turn(x=-3))
    door.box((0.58, 0, 0.32), (0.05, 0.42, 0.68), "glow", r=0.01)
    for y, z, s in ((0.42, 0.06, 0.1), (-0.44, 0.05, 0.12), (0.02, 0.02, 0.07)):
        door.ball((0.86, y, z), (s, s * 1.2, s * 0.7), "stone")
    stone = m.layer("stone", 220, voxel=0.0215)
    stone.at((-0.22, 0.05, 0.86), turn(y=-7, x=5, z=8))
    stone.box((0, 0, 0.24), (0.17, 0.34, 0.82), "stone", r=0.05)
    stone.half((0, 0, 0.55), (-0.1, -0.4, -1), op="cut", k=0.02)
    stone.at()
    grass = m.layer("grass", 420, voxel=0.0185, density=0.7, hidden=False)
    rng = np.random.default_rng(4)
    for i in range(12):
        a = i * 2.39996 + 0.7
        u = 0.35 + 0.5 * ((i * 0.618) % 1)
        at = np.array([-0.1 + math.cos(a) * u * 0.86, math.sin(a) * u * 0.9, 0.1 + 0.84 * math.sqrt(1 - u * u)])
        if at[0] > 0.3 and abs(at[1]) < 0.45:
            continue
        for _ in range(3):
            tip = at + np.array([math.cos(a) * u, math.sin(a) * u, 1.0]) * (0.2 + 0.08 * rng.random()) + rng.normal(0, 0.07, 3)
            grass.tube([at, (at + tip) / 2 + (0, 0, 0.03), tip], [0.035, 0.03, 0.006], "grass", k=0.008)

    def decorate(c):
        _grassy(c, c.on("mound", "earth"), 0.5)
        rock = c.on("door", "stone") | c.on("stone", "stone")
        c.brush(rock * ramp(0.55, 0.68, noise(c.p, 7, 7, 7, 33.0)), "#7f9a5a", 0.6)
        front = c.on("stone", "stone") * (np.abs(c.n[:, 0]) > 0.6)
        _spiral(c, front, c.p[:, 1] - 0.05, c.p[:, 2] - 1.2, 0.13)

    m.decorate = decorate
    return m


def tomb():
    """One stone of the ring of tombs, as wide as a door. The carved side looks along x."""
    m = _thing("tomb", GRAVE)
    slab = m.layer("slab", 360, voxel=0.0215)
    slab.box((0, 0, 0.85), (0.34, 1.12, 1.9), "stone", r=0.07)
    slab.at((0, 0, 1.75), facing((1, 0, 0)))
    slab.disc((0, 0, 0), 0.56, 0.34, "stone", r=0.06, k=0.03)
    slab.at()
    slab.prism((0, 0.62, 1.95), [(-0.35, -0.1), (0.3, -0.5), (0.4, 0.3)], 0.8, "stone", op="cut", rot=facing((1, 0, 0)), r=0.01)
    slab.rough(0.014, 7)
    slab.ring((0.16, 0, 1.55), 0.31, 0.045, "stone", rot=facing((1, 0, 0)), k=0.02)
    slab.box((0.0, 0, 0.1), (0.62, 1.34, 0.26), "stone", r=0.06)
    grass = m.layer("grass", 150, voxel=0.0215, density=0.7, hidden=False)
    for i, y in enumerate((-0.62, -0.36, 0.1, 0.44, 0.64)):
        for q in (-1, 1):
            grass.tube([(0.33, y, 0.0), (0.4, y + 0.05 * q, 0.2), (0.46, y + 0.13 * q, 0.36 + 0.05 * (i % 2))], [0.05, 0.04, 0.008], "grass", k=0.01)

    def decorate(c):
        rock = c.on("slab", "stone")
        c.brush(rock * ramp(0.52, 0.66, noise(c.p, 5, 5, 5, 33.0)) * ramp(1.3, 0.4, c.p[:, 2]), "#7f9a5a", 0.8)
        c.brush(rock * ramp(0.014, 0.005, np.abs(noise(c.p, 4, 4, 3, 12.0) - 0.5)), "#4b4758", 0.8)
        face = rock * (np.abs(c.n[:, 0]) > 0.7)
        _spiral(c, face, c.p[:, 1], c.p[:, 2] - 1.55, 0.25)
        for z, w in ((1.05, 0.33), (0.86, 0.36), (0.67, 0.28)):
            words = (np.abs(c.p[:, 1]) < w) & (noise(c.p, 3, 13, 3, 6.0) > 0.4)
            c.brush(face * words * ramp(0.045, 0.028, np.abs(c.p[:, 2] - z)), "#5a5569", 0.85)

    m.decorate = decorate
    return m


def footman():
    """One of the king's old guard in the middle of a step, shield up, spear forward. He has not heard that it is over."""
    m = _thing("footman", GRAVE)
    body = m.layer("bones", 540, voxel=0.0175, density=0.8)
    hip, chest = np.array([0, 0, 0.78]), np.array([0.12, 0, 1.18])
    body.limb(hip, chest, 0.06, 0.07, "bone_dark")
    body.ball(hip, (0.1, 0.15, 0.08), "bone", k=0.02)
    for i in range(3):
        z = 1.0 + 0.1 * i
        body.ring((0.06 + 0.03 * i, 0, z), 0.15 + 0.015 * i, 0.03, "bone", tall=1.0, rot=turn(y=14))
    for y, foot, knee in ((0.1, (0.34, 0.12, 0.05), (0.27, 0.12, 0.46)), (-0.1, (-0.36, -0.12, 0.12), (0.0, -0.12, 0.42))):
        body.limb(hip + (0, y, 0), knee, 0.055, 0.045, "bone", k=0.01)
        body.limb(knee, foot, 0.048, 0.04, "bone", k=0.01)
        body.limb(foot, np.array(foot) + (0.16, 0, -0.02), 0.05, 0.03, "bone", k=0.01)
    body.tube([chest + (0, -0.19, 0.08), (0.02, -0.34, 0.98), (0.34, -0.28, 1.02)], [0.05, 0.045, 0.045], "bone", k=0.01)
    body.tube([chest + (0, 0.19, 0.08), (0.12, 0.36, 1.0), (0.38, 0.24, 1.08)], [0.05, 0.045, 0.045], "bone", k=0.01)
    skull = np.array([0.26, 0, 1.46])
    head = m.layer("skull", 250, voxel=0.0165, density=1.2)
    head.ball(skull, (0.16, 0.14, 0.15), "bone")
    head.ball(skull + (0.08, 0, -0.1), (0.09, 0.09, 0.09), "bone", k=0.04)
    both(lambda y: head.ball(skull + (0.145, 0.055 * y, 0.0), (0.05, 0.036, 0.036), "glow", op="paint"))
    head.lathe(skull + (-0.02, 0, 0.03), [(0.12, 0.0), (0.185, -0.01), (0.18, 0.09), (0.1, 0.18), (0.0, 0.21), (0, 0.12)], "rust", r=0.01)
    head.limb(skull + (-0.02, 0, 0.2), skull + (-0.02, 0, 0.34), 0.035, 0.008, "bronze")
    gear = m.layer("gear", 380, voxel=0.0175, density=0.9)
    n = np.array([1.0, 0.25, 0.1]) / np.linalg.norm([1.0, 0.25, 0.1])
    gear.disc((0.47, 0.2, 1.02), 0.33, 0.06, "cloth", r=0.02, rot=facing(n))
    gear.ring((0.48, 0.2, 1.02), 0.32, 0.034, "bronze", rot=facing(n))
    gear.ball((0.5, 0.21, 1.02), 0.085, "bronze")
    gear.limb((-0.55, -0.3, 0.86), (1.0, -0.26, 1.2), 0.026, 0.026, "bone_dark")
    gear.prism((1.1, -0.258, 1.222), [(-0.16, -0.05), (-0.08, -0.075), (0.2, 0), (-0.08, 0.075), (-0.16, 0.05)], 0.04, "rust", r=0.008, rot=facing((-0.2, 0, 1), (1, 0, 0.2)))
    gear.prism((-0.1, 0, 0.62), [(0.16, -0.14), (0.16, 0.14), (-0.22, 0.17), (-0.1, 0.05), (-0.26, -0.03), (-0.12, -0.1), (-0.2, -0.17)], 0.035, "cloth", r=0.006, rot=facing((-1, 0, 0.3)))

    def decorate(c):
        bone = c.on("bones", "bone") | c.on("skull", "bone")
        c.brush(bone * ramp(0.55, 0.7, noise(c.p, 8, 8, 8, 5.0)), "#b89a68", 0.5)
        shield = c.on("gear", "cloth")
        c.brush(shield * (np.abs(((np.arctan2(c.p[:, 2] - 1.02, c.p[:, 1] - 0.2) / math.tau * 6) % 1) - 0.5) < 0.12) * (c.p[:, 0] > 0.3), "#e4b34a", 0.7)

    m.decorate = decorate
    return m


def sheep():
    """A boulder that has decided to be a sheep. Rose quartz grows in its cracks."""
    m = _thing("sheep", SHEEP, 512)
    m.sockets = {"back": ("", (0, 0, 0.95))}
    body = m.layer("body", 620, voxel=0.0205, density=0.95)
    body.ball((0, 0, 0.62), (0.5, 0.36, 0.34), "stone")
    rng = np.random.default_rng(8)
    for i in range(30):
        # Stones like wool: lumps all around the back.
        a, u = i * 2.39996, 1 - (i + 0.5) / 30 * 1.45
        flat = math.sqrt(max(0.0, 1 - u * u))
        r = 0.135 + 0.03 * rng.random()
        body.ball((math.cos(a) * flat * 0.47, math.sin(a) * flat * 0.34, 0.63 + u * 0.33), (r, r, r * 0.9), "stone", k=0.012)
    body.rough(0.012, 11)
    parts = m.layer("legs", 130, voxel=0.0195, density=0.8)
    for x, y in ((0.27, 0.17), (0.27, -0.17), (-0.28, 0.17), (-0.28, -0.17)):
        parts.box((x, y, 0.18), (0.15, 0.14, 0.4), "stone_dark", r=0.035, rot=turn(y=4 if x > 0 else -4))
    head = m.layer("head", 330, voxel=0.0175, density=1.1)
    c0 = np.array([0.58, 0, 0.82])
    head.ball(c0, (0.17, 0.125, 0.14), "stone_dark")
    head.ball(c0 + (0.14, 0, -0.07), (0.11, 0.095, 0.095), "stone_dark", k=0.05)
    head.ball(c0 + (-0.04, 0, 0.12), (0.13, 0.13, 0.09), "stone", k=0.01)
    both(lambda y: head.limb(c0 + (-0.02, 0.1 * y, 0.05), c0 + (-0.06, 0.27 * y, -0.02), 0.05, 0.028, "stone_dark", k=0.012, flat=0.6))
    both(lambda y: head.ball(c0 + (0.11, 0.095 * y, 0.035), 0.026, "quartz"))
    head.ring((0.46, 0, 0.7), 0.17, 0.024, "brass", rot=turn(y=62))
    head.ball((0.6, 0, 0.55), 0.052, "brass")
    quartz = m.layer("quartz", 110, voxel=0.0175, density=0.9, hidden=False)
    for at, way, long in (((-0.18, 0.13, 0.98), (-0.2, 0.5, 1), 0.22), ((-0.26, 0.04, 0.96), (-0.5, 0.0, 1), 0.27), ((-0.12, 0.05, 1.0), (0.2, 0.1, 1), 0.17), ((0.1, -0.33, 0.7), (0.1, -1, 0.4), 0.15)):
        d = np.array(way) / np.linalg.norm(way)
        quartz.limb(np.array(at) - d * 0.06, np.array(at) + d * long, 0.052, 0.012, "quartz")

    def decorate(c):
        rock = c.on("body", "stone") | c.on("head", "stone")
        c.brush(rock * ramp(0.52, 0.7, noise(c.p, 9, 9, 9, 5.0)), "#d3d6e2", 0.55)
        c.brush(rock * ramp(0.3, 0.6, c.n[:, 2]) * ramp(0.52, 0.6, noise(c.p, 5, 5, 5, 14.0)), "#7f9d4c", 0.9)
        crack = np.abs(noise(c.p, 4.2, 4.2, 4.2, 22.0) - 0.5)
        c.brush(c.on("body", "stone") * ramp(0.011, 0.005, crack), "#ff6fb0", 1.0, shine=1.0)

    m.decorate = decorate
    return m


def bulkhead():
    """Okko's wall: hull plates, riveted together in less than a second. 4.4 wide along y, like in the rules."""
    m = _thing("bulkhead", YARD, 512)
    m.sockets = {"light": ("", (0.25, 0, 1.45))}
    plates = m.layer("plates", 420, voxel=0.0215, density=0.9)
    for y, w, h, lean in ((-1.48, 1.44, 2.05, 1.5), (0.0, 1.6, 2.45, 0.0), (1.48, 1.44, 2.1, -2.0)):
        plates.box((0, y, h / 2 - 0.05), (0.17, w, h), "teal" if y == 0 else "steel", r=0.035, rot=turn(x=lean))
    frame = m.layer("frame", 700, voxel=0.0215, density=0.85)
    for x in (0.1, -0.1):
        for y in (-2.12, -0.77, 0.77, 2.12):
            frame.box((x, y, 1.04 if abs(y) < 1 else 0.96), (0.09, 0.17, 2.3 if abs(y) < 1 else 2.0), "steel_dark", r=0.02)
        frame.box((x, 0, 0.32), (0.09, 4.4, 0.15), "steel_dark", r=0.02)
        frame.ring((x * 1.05, 0, 1.45), 0.36, 0.062, "brass", rot=facing((1, 0, 0)))
        for y in (-1.45, 1.45):
            # Braces against the push.
            frame.limb((x * 1.1, y - 0.5, 0.4), (x * 1.1, y + 0.5, 1.75), 0.045, 0.045, "copper")
    frame.disc((0, 0, 1.45), 0.31, 0.23, "glow", rot=facing((1, 0, 0)))
    for y in (-1.45, 1.45):
        frame.limb((-0.12, y, 1.4), (-0.75, y, 0.02), 0.055, 0.06, "steel_dark")
        frame.box((-0.76, y, 0.04), (0.26, 0.24, 0.09), "steel_dark", r=0.02)
    rivets = m.layer("rivets", 420, voxel=0.0195, density=0.7, hidden=False)
    for y in (-2.12, -0.77, 0.77, 2.12):
        for i in range(4):
            rivets.ball((0.155, y, 0.55 + 0.45 * i), (0.032, 0.05, 0.05), "brass")
    for i in range(9):
        if abs(i - 4) != 0:
            rivets.ball((0.155, -2.0 + i * 0.5, 0.32), (0.032, 0.045, 0.045), "brass")

    def decorate(c):
        y, z = c.p[:, 1], c.p[:, 2]
        for color, light, dark in (("steel", "#8290a4", "#3f4b5c"), ("teal", "#4cb3a6", "#1b625f")):
            plate = c.on("plates", color)
            c.brush(plate * ramp(0.5, 0.7, noise(c.p, 5, 5, 5, 3.0)), light, 0.45)
            c.brush(plate * ramp(0.6, 0.72, noise(c.p, 4, 12, 3, 23.0)), dark, 0.5)
            c.brush(plate * ramp(0.62, 0.74, noise(c.p, 9, 9, 3, 43.0)) * ramp(1.4, 0.2, z), "#a5522f", 0.7, shine=0.1)
        # Yard paint: a stripe of warning and a number.
        plate = c.on("plates") & (np.abs(c.n[:, 0]) > 0.6)
        band = plate * (np.abs(z - 0.78) < 0.13) * (np.abs(y) > 0.86) * (c.n[:, 0] > 0)
        c.brush(band, "#efe3c8", 0.85)
        c.brush(band * ((((y + z) / 0.3) % 1) < 0.5), "#b8452f", 0.9)
        hot = c.on("frame", "copper")
        c.brush(hot * ramp(0.5, 0.65, noise(c.p, 8, 8, 8, 6.0)), "#f0a066", 0.5)

    m.decorate = decorate
    return m


def coin():
    """The coin on its own. Heads looks up."""
    m = _thing("coin", nim.PALETTE)
    m.gradient, m.extent = (0.95, 1.05), 1.0
    nim.coin(m, (0, 0, 0), None, tris=760)
    m.decorate = lambda c: nim.paint_coin(c, (0, 0, 0))
    return m


COMPANIONS = {
    "dunmarrow_barrow": barrow,
    "tomb": tomb,
    "footman": footman,
    "sheep": sheep,
    "bulkhead": bulkhead,
    "coin": coin,
}
