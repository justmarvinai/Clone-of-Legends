"""Everything that stands in the world: towers, trees, stones, lamps and clutter."""

import math
from functools import partial

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import Model, both, facing, turn

STONE = {
    "stone": ("#d9c8a6", 0.0),
    "stone_dark": ("#a08c70", 0.0),
    "slate": ("#6b7391", 0.05),
    "slate_dark": ("#434a66", 0.05),
    "brass": ("#dfa53b", 0.6),
    "brass_dark": ("#8d6125", 0.5),
    "silver": ("#a3aec8", 0.6),
    "silver_dark": ("#6a7590", 0.5),
    "sail": ("#f5e6c6", 0.0),
    "coral": ("#dd5c40", 0.0),
    "violet": ("#6f4cb8", 0.0),
    "sun": ("#ffb648", 1.0),
    "glass": ("#a173ff", 1.0),
    "teal": ("#6ff0dc", 1.0),
    "wood": ("#9a6236", 0.0),
    "wood_dark": ("#5f3a20", 0.0),
    "iron": ("#555b6c", 0.45),
    "straw": ("#dcb258", 0.0),
    "moss": ("#8c9a4a", 0.0),
    "bark": ("#7d5a41", 0.0),
    "bark_dusk": ("#57506e", 0.0),
    "leaf": ("#e2a93c", 0.0),
    "leaf_dusk": ("#7a5fae", 0.0),
}


def piece(name, scale=1.0, texture=512):
    m = Model(name, STONE, texture=texture)
    m.scale = scale
    m.kind = "world"
    m.ao_reach = 0.5
    m.gradient = (0.74, 1.1)
    m.extent = 1.6
    return m


def circle(radius, count=12, shift=0.0):
    return [(radius * math.cos(math.tau * (i + shift) / count), radius * math.sin(math.tau * (i + shift) / count)) for i in range(count)]


def masonry(c, mask, course, width, dark="#8f7c62", light="#efe2c6"):
    """Joints and single lighter or darker stones on round or flat walls."""
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    row = np.floor(c.p[:, 2] / course)
    cell = ang / math.tau * width + (row % 2) * 0.5 + np.sin(row * 7.1) * 0.13
    u, v = cell % 1, (c.p[:, 2] / course) % 1
    joint = np.minimum(np.minimum(u, 1 - u) * math.tau * 0.25 / width, np.minimum(v, 1 - v) * course)
    pick = np.sin(np.floor(cell) * 12.9 + row * 78.2) * 43758.5
    pick = pick - np.floor(pick)
    side = np.abs(c.n[:, 2]) < 0.6
    c.brush(mask * side * ramp(0.55, 1.0, pick), light, 0.45)
    c.brush(mask * side * ramp(0.35, 0.0, pick), dark, 0.4)
    c.brush(mask * side * ramp(0.011, 0.004, joint), dark, 0.85)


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


def tree(dusk, seed):
    """Dawn: umbrella tree with golden crowns. Dusk: leaning tree with drooping violet clouds."""
    rng = np.random.default_rng(seed)
    m = piece(f"tree_{'dusk' if dusk else 'dawn'}_{seed}", 2.6, 512)
    m.footprint = circle(0.2, 8)
    bark, leaf = ("bark_dusk", "leaf_dusk") if dusk else ("bark", "leaf")
    trunk = m.layer("trunk", 420, voxel=0.02, density=0.6)
    lean = np.array([rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12)]) * (2.2 if dusk else 1)
    path = [np.array([0, 0, 0.0]), np.array([lean[0] * 0.3, lean[1] * 0.5, 0.5]), np.array([lean[0], lean[1], 1.05])]
    trunk.tube(path, [0.15, 0.1, 0.075], bark, k=0.05)
    for i in range(5):
        a = math.tau * (i + rng.uniform(-0.2, 0.2)) / 5
        trunk.limb((0, 0, 0.12), (0.24 * math.cos(a), 0.24 * math.sin(a), -0.02), 0.075, 0.03, bark, k=0.06)
    crowns = []
    count = 5 if dusk else 6
    for i in range(count):
        a = math.tau * (i + rng.uniform(-0.25, 0.25)) / count
        far = rng.uniform(0.34, 0.5)
        z = rng.uniform(1.15, 1.45)
        spot = np.array([lean[0] + far * math.cos(a), lean[1] + far * math.sin(a), z])
        trunk.tube([path[2] - (0, 0, 0.12), (path[2] + spot) / 2 + (0, 0, 0.02), spot], [0.055, 0.04, 0.025], bark, k=0.03)
        crowns.append((spot, rng.uniform(0.26, 0.36)))
    crowns.append((np.array([lean[0], lean[1], 1.62]), 0.38))
    trunk.rough(0.012, 14, 3)
    crown = m.layer("crown", 900, voxel=0.024)
    for spot, r in crowns:
        crown.ball(spot + (0, 0, 0.05), (r, r, r * (0.62 if not dusk else 0.7)), leaf, k=0.05)
        if dusk:
            for _ in range(3):
                b = rng.uniform(0, math.tau)
                hang = spot + (math.cos(b) * r * 0.7, math.sin(b) * r * 0.7, -0.08)
                crown.limb(hang, hang + (0, 0, -rng.uniform(0.16, 0.34)), 0.085, 0.035, leaf, k=0.05)
    crown.rough(0.05, 7)
    crown.rough(0.02, 17)

    def decorate(c):
        leaves = c.on("crown")
        spots = noise(c.p, 13, 13, 13, seed + 1.0)
        fine = noise(c.p, 30, 30, 30, seed + 9.0)
        if dusk:
            c.brush(leaves * ramp(0.5, 0.62, spots), "#a78bd8", 0.6)
            c.brush(leaves * ramp(0.45, 0.33, spots), "#4a3b7c", 0.65)
            c.brush(leaves * ramp(0.62, 0.68, fine) * ramp(-0.2, 0.6, c.n[:, 2]), "#8fd6dd", 0.6)
        else:
            c.brush(leaves * ramp(0.5, 0.62, spots), "#f5cf62", 0.65)
            c.brush(leaves * ramp(0.45, 0.33, spots), "#b0702a", 0.6)
            c.brush(leaves * ramp(0.62, 0.68, fine) * ramp(-0.2, 0.6, c.n[:, 2]), "#fff0a8", 0.6)
        wood = c.on("trunk")
        lines = noise(c.p, 22, 22, 3, 5.0)
        c.brush(wood * ramp(0.48, 0.35, lines), "#352a3a" if dusk else "#4a3225", 0.6)

    m.decorate = decorate
    return m


def rock(seed, scale=2.2):
    """Chiselled boulders. The same pieces serve both sides, the light changes their colour."""
    rng = np.random.default_rng(seed)
    m = piece(f"rock_{seed}", scale, 512)
    body = m.layer("rock", 520, voxel=0.026)
    outline = []
    lumps = [(np.zeros(2), 0.44)] + [(np.array([math.cos(a), math.sin(a)]) * rng.uniform(0.28, 0.42), rng.uniform(0.2, 0.3)) for a in rng.uniform(0, math.tau, 3)]
    for spot, r in lumps:
        body.ball((spot[0], spot[1], r * 0.45), (r, r, r * rng.uniform(0.95, 1.35)), "stone", k=0.05)
    for _ in range(9):
        a, up = rng.uniform(0, math.tau), rng.uniform(-0.05, 0.9)
        n = np.array([math.cos(a) * math.sqrt(1 - up * up), math.sin(a) * math.sqrt(1 - up * up), up])
        body.half(n * rng.uniform(0.3, 0.43) + (0, 0, 0.18), -n, op="cut", color="stone", k=0.006)
    body.half((0, 0, -0.1), (0, 0, 1), op="cut", color="stone")
    body.rough(0.02, 4)
    body.rough(0.008, 16)
    for i in range(12):
        a = math.tau * i / 12
        d = np.array([math.cos(a), math.sin(a)])
        outline.append(tuple(d * max(0.3, min(0.52, max(spot @ d + r for spot, r in lumps)) - 0.03)))
    m.footprint = outline

    def decorate(c):
        layers = noise(c.p, 2, 2, 14, seed + 2.0)
        c.brush(ramp(0.52, 0.66, layers), "#efdfbf", 0.4)
        c.brush(ramp(0.46, 0.34, layers), "#8d7a63", 0.45)
        moss = ramp(0.35, 0.8, c.n[:, 2]) * ramp(0.46, 0.58, noise(c.p, 5, 5, 5, seed + 7.0))
        c.brush(moss, "#9aa04a", 0.75)

    m.decorate = decorate
    return m


def cliff(seed):
    """Tall layered rock for the edge of the world."""
    rng = np.random.default_rng(seed + 100)
    m = piece(f"cliff_{seed}", 5.0, 512)
    m.extent = 1.8
    m.footprint = [(-1.05, -0.46), (1.05, -0.46), (1.05, 0.34), (-1.05, 0.34)]
    body = m.layer("cliff", 900, voxel=0.032)
    for i in range(7):
        x = -0.9 + i * 0.3 + rng.uniform(-0.06, 0.06)
        h = rng.uniform(0.75, 1.25) * (1 - 0.25 * abs(x))
        w = rng.uniform(0.3, 0.42)
        body.box((x, rng.uniform(-0.1, 0.12), h / 2 - 0.1), (w, rng.uniform(0.45, 0.62), h + 0.2), "stone", r=0.05, k=0.04, rot=turn(x=rng.uniform(-5, 5), y=rng.uniform(-6, 6), z=rng.uniform(-22, 22)))
        body.box((x + rng.uniform(-0.1, 0.1), -0.32 + rng.uniform(-0.06, 0.06), h * 0.22), (w * 0.9, 0.34, h * rng.uniform(0.4, 0.75)), "stone", r=0.04, k=0.03, rot=turn(y=rng.uniform(-8, 8), z=rng.uniform(-28, 28)))
    body.rough(0.05, 3.2)
    body.rough(0.016, 12, 20)

    def decorate(c):
        layers = noise(c.p, 1.3, 1.3, 11, seed + 2.0)
        c.brush(ramp(0.52, 0.64, layers), "#efdcb8", 0.5)
        c.brush(ramp(0.47, 0.36, layers), "#86705a", 0.55)
        c.brush(ramp(0.5, 0.85, c.n[:, 2]) * ramp(0.4, 0.52, noise(c.p, 4, 4, 4, seed + 5.0)), "#a3a24c", 0.85)

    m.decorate = decorate
    return m


def rimwall():
    """Curved wall around the plaza, 13 units long, broken at one end. Its inner side faces -x."""
    rng = np.random.default_rng(5)
    m = piece("rimwall", 3.0, 1024)
    m.extent = 3.0
    radius, thick = 3.6, 0.36
    stones = m.layer("stones", 2400, voxel=0.026)
    count = 13
    span = math.radians(66)
    for row in range(3):
        for i in range(count):
            u = (i + 0.5 * (row % 2)) / count
            a = (u - 0.5) * span
            if row == 2 and i > 7 or row == 1 and i > 10:
                continue
            h = 0.23
            w = span * radius / count
            d = np.array([math.cos(a), math.sin(a), 0]) * radius - (radius, 0, 0)
            stones.box(d + (rng.uniform(-0.015, 0.015), 0, 0.1 + row * 0.225), (thick * rng.uniform(0.92, 1.04), w * 0.985, h * rng.uniform(0.94, 1.05)), "stone", r=0.035, rot=turn(z=math.degrees(a) + rng.uniform(-2, 2), x=rng.uniform(-1.6, 1.6)))
    # Coping stones on the part that still stands, and rubble at the broken end.
    for i in range(8):
        a = (i / count + 0.02 - 0.5) * span
        d = np.array([math.cos(a), math.sin(a), 0]) * radius - (radius, 0, 0)
        stones.box(d + (0, 0, 0.72), (thick * 1.22, span * radius / count * 0.97, 0.1), "stone_dark", r=0.03, rot=turn(z=math.degrees(a) + rng.uniform(-1.5, 1.5)))
    for i in range(6):
        a = rng.uniform(0.3, 0.5) * span
        d = np.array([math.cos(a), math.sin(a), 0]) * (radius + rng.uniform(-0.16, 0.16)) - (radius, 0, 0)
        stones.box(d + (0, 0, rng.uniform(0.28, 0.42)), tuple(rng.uniform(0.12, 0.24, 3)), "stone", r=0.03, rot=turn(*rng.uniform(-40, 40, 3)))
    stones.rough(0.012, 9)
    dial = m.layer("inlay", 500, voxel=0.02)
    for i in (1, 4, 7):
        a = ((i + 0.5) / count - 0.5) * span
        d = np.array([math.cos(a), math.sin(a), 0]) * (radius - thick * 0.5) - (radius, 0, 0)
        dial.disc(d + (0, 0, 0.36), 0.13, 0.05, "brass", rot=facing((-math.cos(a), -math.sin(a), 0)), r=0.015)
        dial.disc(d + (-0.03, 0, 0.36), 0.06, 0.05, "brass_dark", rot=facing((-math.cos(a), -math.sin(a), 0)), r=0.015)
    inner = [(math.cos(a) * (radius - thick / 2) - radius, math.sin(a) * (radius - thick / 2)) for a in np.linspace(-0.5, 0.5, 7) * span]
    outer = [(math.cos(a) * (radius + thick / 2) - radius, math.sin(a) * (radius + thick / 2)) for a in np.linspace(0.5, -0.5, 7) * span]
    m.footprint = (outer + inner)

    def decorate(c):
        c.brush(ramp(0.52, 0.64, noise(c.p, 3, 3, 9, 2.0)), "#f1e4c6", 0.4)
        c.brush(ramp(0.47, 0.35, noise(c.p, 4, 4, 8, 12.0)), "#97836a", 0.5)
        ivy = ramp(0.5, 0.58, noise(c.p, 2.4, 2.4, 1.6, 8.0)) * ramp(0.44, 0.54, noise(c.p, 17, 17, 17, 4.0))
        c.brush(ivy * c.on("stones"), "#7f9340", 0.9)

    m.decorate = decorate
    return m


def gnomon():
    """The broken pointer of the great sundial: a tall leaning blade of stone with a brass edge."""
    m = piece("gnomon", 3.0, 512)
    blade = m.layer("blade", 900, voxel=0.022)
    blade.prism((0.02, 0, 0.0), [(-0.62, 0.0), (0.62, 0.0), (0.5, 0.35), (0.36, 0.55), (0.3, 0.98), (0.12, 1.2), (0.05, 1.5), (-0.08, 1.62), (-0.16, 1.4), (-0.36, 0.8)], 0.26, "stone", r=0.03, rot=turn(x=90) @ turn(z=0))
    blade.half((0.3, 0, 1.0), (-0.8, 0.15, -1.0), op="cut", color="stone_dark", k=0.02)
    blade.box((0, 0, 0.03), (1.42, 0.52, 0.16), "stone_dark", r=0.03)
    blade.rough(0.014, 8)
    edge = m.layer("edge", 420, voxel=0.017)
    edge.tube([(-0.62, 0, 0.06), (-0.4, 0, 0.74), (-0.2, 0, 1.3), (-0.13, 0, 1.52)], [0.06, 0.055, 0.05, 0.03], "brass", k=0.02)
    for y in (-1, 1):
        edge.ring((0.0, 0.13 * y, 0.6), 0.15, 0.02, "brass", rot=turn(x=90))
        for i in range(8):
            a = math.tau * i / 8
            edge.limb((0.17 * math.cos(a), 0.13 * y, 0.6 + 0.17 * math.sin(a)), (0.25 * math.cos(a), 0.13 * y, 0.6 + 0.25 * math.sin(a)), 0.018, 0.006, "brass")
    rubble = m.layer("rubble", 320, voxel=0.022)
    rng = np.random.default_rng(4)
    for x, y, s in ((0.55, 0.3, 0.2), (0.75, -0.12, 0.26), (0.4, -0.34, 0.17), (-0.5, 0.32, 0.15)):
        rubble.box((x, y, s * 0.3), (s * 1.2, s, s * 0.9), "stone", r=0.03, rot=turn(*rng.uniform(-35, 35, 3)))
    m.footprint = [(-0.7, -0.26), (0.3, -0.4), (0.86, -0.24), (0.86, 0.1), (0.6, 0.4), (-0.56, 0.4), (-0.7, 0.26)]

    def decorate(c):
        c.brush(c.on("blade") * ramp(0.52, 0.64, noise(c.p, 3, 3, 9, 2.0)), "#f3e7cb", 0.45)
        c.brush(c.on("blade") * ramp(0.46, 0.34, noise(c.p, 5, 5, 5, 12.0)), "#93806a", 0.5)
        c.brush(ramp(0.4, 0.05, c.p[:, 2]) * ramp(0.42, 0.55, noise(c.p, 6, 6, 6, 5.0)), "#8f9a48", 0.7)

    m.decorate = decorate
    return m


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


def gate():
    """Brannoch's Barred Way: 5.6 units wide, planted in one blow. The bars run along y."""
    m = piece("gate", 2.0, 512)
    wide = 1.4
    wood = m.layer("bars", 1100, voxel=0.017)
    for i, y in enumerate(np.linspace(-1.12, 1.12, 9)):
        top = 0.94 + 0.05 * math.cos(i * 2.3)
        wood.box((0, y, top / 2), (0.085, 0.17, top), "wood", r=0.018, rot=turn(x=1.5 * math.sin(i * 5.1)))
    for z in (0.26, 0.7):
        wood.box((0.06, 0, z), (0.07, 2.62, 0.13), "wood_dark", r=0.015)
    both(lambda q: wood.box((0, 1.3 * q, 0.6), (0.2, 0.2, 1.22), "wood_dark", r=0.03))
    wood.rough(0.006, 12, 3)
    iron = m.layer("iron", 1200, voxel=0.015)
    for i, y in enumerate(np.linspace(-1.12, 1.12, 9)):
        top = 0.94 + 0.05 * math.cos(i * 2.3)
        iron.cone((0, y, top + 0.075), 0.2, 0.062, 0.008, "iron", r=0.006)
    for z in (0.26, 0.7):
        for y in np.linspace(-1.12, 1.12, 5):
            iron.ball((0.1, y, z), 0.036, "brass", k=0.006)
    def post(q):
        for z in (0.2, 0.86):
            iron.box((0, 1.3 * q, z), (0.235, 0.235, 0.07), "iron", r=0.012)
        iron.disc((0, 1.3 * q, 1.23), 0.15, 0.05, "brass", r=0.012)
        iron.ball((0, 1.3 * q, 1.33), 0.1, "brass")
    both(post)
    # The coin slot: whoever is not a friend has to pay.
    iron.disc((0.09, 0, 0.5), 0.17, 0.07, "brass", r=0.015, rot=turn(y=90))
    iron.disc((-0.05, 0, 0.5), 0.15, 0.05, "brass", r=0.015, rot=turn(y=90))
    iron.disc((0.12, 0, 0.5), 0.115, 0.05, "brass_dark", r=0.01, rot=turn(y=90))
    iron.box((0.15, 0, 0.5), (0.03, 0.03, 0.13), "sun", r=0.005)
    m.footprint = [(-0.13, -wide), (0.13, -wide), (0.13, wide), (-0.13, wide)]
    m.decorate = _planks("bars")
    return m


def _planks(layer):
    def decorate(c):
        wood = np.maximum(c.on(layer, "wood"), c.on(layer, "wood_dark"))
        c.brush(wood * ramp(0.5, 0.64, noise(c.p, 26, 26, 5, 3.0)), "#bd8550", 0.5)
        c.brush(wood * ramp(0.46, 0.34, noise(c.p, 30, 30, 5, 9.0)), "#4a2d19", 0.55)
        c.brush(wood * ramp(0.16, 0.0, c.p[:, 2]), "#4b3a2a", 0.6)

    return decorate


def gate_tall():
    """One half of Closing Time: 8 units wide, 3.6 high, on iron wheels. +x is the side that pushes."""
    m = piece("gate_tall", 2.6, 1024)
    m.extent = 1.9
    wide = 1.52
    upright = np.array([[0, 0, 1.0], [1.0, 0, 0], [0, 1.0, 0]])
    top = [(wide * 0.93 * math.cos(a), 0.98 + 0.34 * math.sin(a)) for a in np.linspace(0, math.pi, 15)]
    wood = m.layer("planks", 1100, voxel=0.018)
    wood.prism((0, 0, 0), [(-wide * 0.93, 0.1), (wide * 0.93, 0.1)] + top, 0.12, "wood", r=0.02, rot=upright)
    for y in np.linspace(-1.2, 1.2, 9):
        both(lambda q: wood.box((0.07 * q, y, 0.7), (0.03, 0.02, 2.2), "wood_dark", op="cut", k=0.02))
    wood.rough(0.006, 10, 2)
    iron = m.layer("iron", 2200, voxel=0.015)
    rim = [(wide * 0.98 * math.cos(a), 0.98 + 0.39 * math.sin(a)) for a in np.linspace(0, math.pi, 17)]
    iron.prism((0, 0, 0), [(-wide * 0.98, 0.06), (wide * 0.98, 0.06)] + rim, 0.17, "iron", r=0.02, rot=upright)
    hole = [(wide * 0.9 * math.cos(a), 0.98 + 0.3 * math.sin(a)) for a in np.linspace(0, math.pi, 17)]
    iron.prism((0, 0, 0), [(-wide * 0.9, 0.17), (wide * 0.9, 0.17)] + hole, 0.6, "iron", op="cut", r=0.01, k=0.01, rot=upright)
    iron.box((0, 0, 0.72), (0.17, 0.1, 1.3), "iron", r=0.015)
    for z in (0.36, 0.98):
        iron.box((0, 0, z), (0.16, 2.8, 0.09), "iron", r=0.015)
        for y in np.linspace(-1.2, 1.2, 9):
            both(lambda q: iron.ball((0.085 * q, y, z), 0.034, "brass", k=0.006))
    # A brass bell in the middle of each side, the sign of the Tollkeeper.
    def bell(q):
        iron.disc((0.09 * q, 0, 0.67), 0.27, 0.05, "brass_dark", r=0.012, rot=turn(y=90))
        iron.ring((0.115 * q, 0, 0.67), 0.255, 0.024, "brass", rot=turn(y=90))
        iron.cone((0.11 * q, 0, 0.67), 0.24, 0.14, 0.07, "brass", r=0.02)
        iron.ball((0.12 * q, 0, 0.8), 0.045, "brass")
        iron.ball((0.13 * q, 0, 0.525), 0.036, "sun")
    both(bell)
    for i, y in enumerate(np.linspace(-1.15, 1.15, 7)):
        z = 0.98 + 0.39 * math.sqrt(max(0, 1 - (y / (wide * 0.98)) ** 2))
        iron.cone((0, y, z + 0.09), 0.24, 0.05, 0.006, "iron", r=0.006)
    def side(q):
        iron.box((0, 1.5 * q, 0.62), (0.22, 0.13, 1.24), "iron", r=0.03)
        iron.ball((0, 1.5 * q, 1.32), 0.11, "brass")
        for x in (-0.13, 0.13):
            iron.disc((x, 1.32 * q, 0.1), 0.1, 0.07, "brass_dark", r=0.015, rot=turn(x=90))
            iron.disc((x, 0.55 * q, 0.1), 0.1, 0.07, "brass_dark", r=0.015, rot=turn(x=90))
    both(side)
    m.footprint = [(-0.12, -wide), (0.12, -wide), (0.12, wide), (-0.12, wide)]
    m.decorate = _planks("planks")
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


PIECES = {
    "tower_dawn": tower_dawn,
    "tower_dusk": tower_dusk,
    "rimwall": rimwall,
    "gnomon": gnomon,
    "lamp_dawn": partial(lamp, False),
    "lamp_dusk": partial(lamp, True),
    "fence": fence,
    "bale": bale,
    "gate": gate,
    "gate_tall": gate_tall,
    "straw_post": straw_post,
    "supplies_dawn": partial(supplies, False),
    "supplies_dusk": partial(supplies, True),
    **{f"tree_dawn_{i}": partial(tree, False, i) for i in (1, 2)},
    **{f"tree_dusk_{i}": partial(tree, True, i) for i in (1, 2)},
    **{f"rock_{i}": partial(rock, i) for i in (1, 2, 3)},
    **{f"cliff_{i}": partial(cliff, i) for i in (1, 2)},
}
