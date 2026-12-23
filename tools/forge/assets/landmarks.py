"""Places to find the way by: the mill on the High Road, the signal posts and dead trees of the Seam."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from forge.shapes import both, turn
from .stone import circle, masonry, piece

HUB = (0.6, 0, 1.63)


def windmill():
    """A tower mill as in a picture book. Its sails are a piece of their own and turn around x at the socket `hub`."""
    m = piece("windmill", 3.5, 1024)
    m.footprint = circle(0.5, 12)
    m.quality = 70
    m.gradient = (0.82, 1.1)
    m.sockets = {"hub": ("", HUB)}
    tower = m.layer("tower", 1150, voxel=0.0215)
    tower.lathe((0, 0, 0), [(0, -0.02), (0.52, -0.02), (0.52, 0.08), (0.47, 0.14), (0.41, 0.6), (0.31, 1.46), (0.35, 1.52), (0, 1.52)], "stone", r=0.012)
    tower.prism((0.0, -0.46, 0.27), [(-0.24, -0.1), (0.1, -0.1), (0.17, 0), (0.1, 0.1), (-0.24, 0.1)], 0.18, "wood_dark", op="cut", r=0.01, rot=turn(z=-90) @ turn(y=-90))
    for a, z in ((20, 1.12), (150, 1.0), (-110, 1.16), (-75, 0.9), (215, 0.48), (60, 0.42)):
        r = 0.44 - z * 0.09
        d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
        tower.box(d * r + (0, 0, z), (0.14, 0.085, 0.13), "sun_dead", op="cut", r=0.012, rot=turn(z=a))
        tower.box(d * (r + 0.005) + (0, 0, z - 0.085), (0.1, 0.13, 0.03), "stone_dark", r=0.01, rot=turn(z=a))
    tower.rough(0.007, 8)
    wood = m.layer("wood", 1650, voxel=0.0185)
    # Gallery around the tower, from which the miller reaches the sails.
    wood.disc((0, 0, 0.68), 0.515, 0.035, "wood", r=0.01)
    for i in range(12):
        a = math.tau * (i + 0.5) / 12
        d = np.array([math.cos(a), math.sin(a), 0])
        wood.limb(d * 0.495 + (0, 0, 0.68), d * 0.505 + (0, 0, 0.82), 0.017, 0.017, "wood_dark")
        if i % 2 == 0:
            wood.limb(d * 0.4 + (0, 0, 0.5), d * 0.49 + (0, 0, 0.67), 0.022, 0.022, "wood_dark")
    wood.ring((0, 0, 0.82), 0.505, 0.017, "wood_dark")
    wood.box((0.0, -0.468, 0.2), (0.15, 0.03, 0.31), "wood", r=0.01)
    wood.box((0.0, -0.53, 0.03), (0.24, 0.1, 0.07), "stone_dark", r=0.015)
    # Tail beam that turns the cap into the wind.
    wood.limb((-0.3, 0, 1.6), (-0.66, 0, 0.78), 0.034, 0.028, "wood_dark")
    both(lambda q: wood.limb((-0.12, 0.3 * q, 1.56), (-0.56, 0.02 * q, 1.0), 0.02, 0.02, "wood_dark"))
    wood.limb((0.2, 0, HUB[2]), (HUB[0] - 0.02, 0, HUB[2]), 0.06, 0.045, "wood_dark")
    wood.disc((0.44, 0, HUB[2]), 0.085, 0.05, "iron", r=0.012, rot=turn(y=90))
    # A ladder and two sacks of flour.
    both(lambda q: wood.limb((0.26, -0.44 + 0.05 * q - 0.1, 0.0), (0.2, -0.37 + 0.05 * q, 0.7), 0.012, 0.012, "wood"))
    wood.ball((-0.18, -0.52, 0.06), (0.075, 0.07, 0.09), "sail")
    wood.ball((-0.28, -0.46, 0.05), (0.07, 0.07, 0.075), "sail")
    cap = m.layer("cap", 900, voxel=0.0215)
    # The cap: a boat turned upside down.
    cap.ball((-0.02, 0, 1.55), (0.43, 0.36, 0.44), "slate", k=0.0)
    cap.limb((-0.4, 0, 1.68), (0.38, 0, 1.78), 0.11, 0.09, "slate", k=0.12)
    cap.half((0, 0, 1.51), (0, 0, 1), op="cut", color="wood_dark")
    cap.limb((-0.44, 0, 1.76), (-0.44, 0, 2.06), 0.018, 0.012, "iron")
    cap.ball((-0.44, 0, 2.05), 0.034, "brass")
    cap.prism((-0.44, 0, 1.96), [(-0.16, -0.05), (-0.05, -0.02), (0.1, -0.05), (0.16, 0), (0.1, 0.05), (-0.05, 0.02), (-0.16, 0.05)], 0.032, "brass", r=0.008, rot=turn(x=90))
    cap.rough(0.004, 10)

    def decorate(c):
        wall = c.on("tower", "stone")
        c.brush(wall, "#efe6d2", 0.55)
        # Lime plaster has come off near the ground and in patches.
        bare = np.clip(ramp(0.52, 0.18, c.p[:, 2]) + ramp(0.58, 0.63, noise(c.p, 3.2, 3.2, 3.2, 3.0)), 0, 1)
        c.brush(wall * ramp(0.4, 0.6, bare), "#c5b18d", 0.8)
        masonry(c, wall * ramp(0.4, 0.6, bare), 0.085, 17)
        c.brush(wall * ramp(0.09, 0.03, np.abs(bare - 0.5)), "#a4906f", 0.6)
        c.brush(wall * ramp(0.2, 0.0, c.p[:, 2]) * ramp(0.42, 0.6, noise(c.p, 7, 7, 7, 3.0)), "#8c9a4a", 0.7)
        boards = np.maximum(c.on("wood", "wood"), c.on("wood", "wood_dark"))
        c.brush(boards * ramp(0.52, 0.64, noise(c.p, 14, 14, 14, 3.0)), "#bd8a55", 0.45)
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        deck = c.on("wood", "wood") * (np.abs(c.n[:, 2]) > 0.7) * (c.p[:, 2] > 0.6)
        r = np.hypot(c.p[:, 0], c.p[:, 1])
        c.brush(deck * ramp(0.008, 0.003, np.abs((ang / math.tau * 30) % 1 - 0.5) / 30 * math.tau * r), "#4a2d19", 0.8)
        # Shingles.
        roof = c.on("cap", "slate")
        row = np.floor(c.p[:, 2] / 0.055)
        cell = c.p[:, 0] / 0.075 + (row % 2) * 0.5
        gap = np.minimum(np.abs((cell + 0.5) % 1 - 0.5) * 0.075, np.minimum(c.p[:, 2] / 0.055 % 1, 1 - c.p[:, 2] / 0.055 % 1) * 0.055)
        pick = np.sin(np.floor(cell) * 12.9 + row * 78.2) * 43758.5
        pick -= np.floor(pick)
        c.brush(roof, "#7a6f7c", 0.6)
        c.brush(roof * ramp(0.5, 1.0, pick), "#a89a9a", 0.5)
        c.brush(roof * ramp(0.4, 0.0, pick), "#5b5266", 0.5)
        c.brush(roof * ramp(0.008, 0.003, gap), "#3f394a", 0.8)

    m.decorate = decorate
    return m


def windmill_sails():
    """Four lattice wings with cloth. The origin is the hub, they turn around x."""
    m = piece("windmill_sails", 3.5, 512)
    m.extent = 1.3
    m.gradient = (1.0, 1.0)
    m.quality = 76
    wood = m.layer("lattice", 980, voxel=0.0175)
    cloth = m.layer("cloth", 420, voxel=0.0175)
    for layer in (wood, cloth):
        layer.below = 1.3
    wood.disc((0.02, 0, 0), 0.09, 0.12, "iron", r=0.02, rot=turn(y=90))
    wood.ball((0.09, 0, 0), 0.05, "brass")
    for i in range(4):
        around = turn(x=90 * i + 8)
        wood.at((0, 0, 0), around)
        wood.limb((0.02, 0, 0), (0.02, 0, 1.13), 0.034, 0.02, "wood_dark")
        blade = around @ turn(z=14)
        for layer in (wood, cloth):
            layer.at(around @ (0.02, 0, 0), blade)
        wood.limb((0, 0.23, 0.3), (0, 0.23, 1.11), 0.015, 0.015, "wood")
        for z in (0.3, 0.57, 0.84, 1.11):
            wood.limb((0, -0.03, z), (0, 0.24, z), 0.016, 0.014, "wood")
        # The cloth is set more on some wings than on others.
        low = (0.31, 0.5, 0.31, 0.42)[i]
        cloth.box((-0.022, 0.115, (low + 1.1) / 2), (0.026, 0.215, 1.1 - low), "sail", r=0.006)
    wood.at()
    cloth.at()

    def decorate(c):
        r = np.hypot(c.p[:, 1], c.p[:, 2])
        sail = c.on("cloth")
        c.brush(sail * ramp(0.02, 0.01, np.abs(r - 1.0) - 0.035), "#8a94a8", 0.8)
        c.brush(sail * ramp(0.02, 0.01, np.abs(r - 0.9) - 0.02), "#d49a4a", 0.8)
        # Two honest patches.
        for a, far, color in ((82, 0.7, "#c98a4c"), (195, 0.76, "#7f8cab")):
            y, z = math.cos(math.radians(a)) * far, math.sin(math.radians(a)) * far
            spot = np.maximum(np.abs(c.p[:, 1] - y), np.abs(c.p[:, 2] - z))
            c.brush(sail * ramp(0.075, 0.07, spot), color, 0.85)
        wood_ = np.maximum(c.on("lattice", "wood"), c.on("lattice", "wood_dark"))
        c.brush(wood_ * ramp(0.5, 0.64, noise(c.p, 12, 12, 12, 3.0)), "#c39461", 0.4)

    m.decorate = decorate
    return m


def watchpost():
    """An old signal post. Whoever stands on the disc works the mirror at its northern edge."""
    m = piece("watchpost", 2.6, 512)
    m.gradient = (0.94, 1.08)
    m.quality = 80
    m.sockets = {"mirror": ("", (0, 0.84, 1.62)), "middle": ("", (0, 0, 0.046))}
    disc = m.layer("disc", 900, voxel=0.0185, density=1.3)
    disc.lathe((0, 0, 0), [(0, -0.04), (1.0, -0.04), (1.0, 0.026), (0.975, 0.046), (0, 0.046)], "stone", r=0.004)
    for a, s in ((0.4, 0.09), (2.4, 0.13), (3.5, 0.08), (5.2, 0.11)):
        disc.box((1.03 * math.cos(a), 1.03 * math.sin(a), 0.05), (s * 1.6, s * 1.6, 0.2), "stone_dark", op="cut", r=0.01, rot=turn(z=math.degrees(a) + 30))
    post = m.layer("post", 760, voxel=0.0165)
    post.prism((0, 0.86, 0.08), circle(0.13, 6), 0.12, "stone_dark", r=0.018)
    post.tube([(0, 0.86, 0.1), (0.012, 0.86, 0.8), (0, 0.86, 1.5), (0, 0.86, 1.86)], [0.045, 0.036, 0.03, 0.024], "wood", k=0.02)
    for z in (0.22, 0.6, 1.24):
        post.ring((0.004, 0.86, z), 0.036, 0.016, "iron", tall=1.6)
    # Steps for the climber, and two arms that once spelled words.
    for i in range(4):
        post.limb((-0.07, 0.86, 0.36 + i * 0.17), (0.07, 0.86, 0.36 + i * 0.17), 0.012, 0.012, "wood_dark")
    post.box((0.17, 0.86, 1.34), (0.3, 0.032, 0.085), "coral", r=0.01, rot=turn(y=32))
    post.box((-0.17, 0.86, 1.34), (0.3, 0.032, 0.085), "slate", r=0.01, rot=turn(y=18))
    mirror = m.layer("mirror", 620, voxel=0.0165)
    mirror.at((0, 0.8, 1.66), turn(x=52))
    mirror.ring((0, 0, 0), 0.2, 0.026, "brass", tall=1.3)
    mirror.lathe((0, 0, 0), [(0, -0.02), (0.19, -0.03), (0.19, 0.0), (0, 0.012)], "silver", r=0.004)
    for i in range(8):
        a = math.tau * i / 8
        mirror.limb((0.2 * math.cos(a), 0.2 * math.sin(a), 0), (0.25 * math.cos(a), 0.25 * math.sin(a), 0), 0.02, 0.008, "brass")
    mirror.at()
    both(lambda q: mirror.tube([(0, 0.86, 1.44), (0.15 * q, 0.84, 1.5), (0.24 * q, 0.8, 1.66)], 0.017, "brass_dark"))
    ribbon = m.layer("ribbon", 160, voxel=0.0165)
    ribbon.prism((0.13, 0.86, 1.83), [(-0.13, -0.035), (0.05, -0.05), (0.15, -0.02), (0.09, 0.0), (0.15, 0.05), (0.0, 0.03), (-0.13, 0.035)], 0.03, "leaf", r=0.007, rot=turn(x=90))

    def decorate(c):
        d = Drawing(c, c.on("disc") & (c.n[:, 2] > 0.6), c.p[:, 0], c.p[:, 1], 0.006)
        c.brush(c.on("disc"), "#d6c8ab", 0.55)
        c.brush(d.where * ramp(0.5, 0.64, noise(c.p, 4, 4, 4, 2.0)), "#e9dec3", 0.5)
        c.brush(d.where * ramp(0.46, 0.34, noise(c.p, 5, 5, 5, 12.0)), "#9a8a72", 0.5)
        across, _ = d.fan(12)
        d.fill(np.maximum(np.abs(across) - 0.006, np.abs(d.r - 0.78) - 0.16), "#76664f", 0.7)
        for r in (0.94, 0.62):
            d.fill(d.ring(r, 0.011), "#76664f", 0.85)
        # A worn eye of amber stones in the middle, it looks along the river bed.
        lid = np.abs(d.u) - 0.25 * np.maximum(1 - (d.v / 0.5) ** 2, 0) + np.maximum(np.abs(d.v) - 0.5, 0)
        worn = ramp(0.34, 0.42, noise(c.p, 6, 6, 6, 21.0))
        d.fill(np.abs(lid) - 0.02, "#a8702e", 0.9 * worn)
        d.fill(d.ring(0.135, 0.028), "#c98f3f", 0.95 * worn, 0.3)
        d.fill(d.r - 0.06, "#5c4a3a", 0.9)
        cracks = np.abs(noise(c.p, 3.4, 3.4, 3.4, 33.0) - 0.5)
        c.brush(d.where * ramp(0.012, 0.004, cracks) * ramp(0.45, 0.6, noise(c.p, 2, 2, 2, 41.0)), "#5f5140", 0.85)
        c.brush(c.on("post", "wood") * ramp(0.5, 0.64, noise(c.p, 24, 24, 4, 3.0)), "#c7a57c", 0.6)
        c.brush(c.on("post", "wood") * ramp(0.46, 0.34, noise(c.p, 24, 24, 4, 9.0)), "#5f4634", 0.5)

    m.decorate = decorate
    return m


def dead_tree():
    """Bleached wood in the Seam. No leaf has grown here since the sun stopped."""
    m = piece("dead_tree", 2.6, 512)
    m.footprint = circle(0.19, 8)
    m.extent = 1.7
    m.quality = 80
    tree = m.layer("tree", 1350, voxel=0.0195)
    trunk = [(0, 0, -0.03), (0.05, 0.03, 0.3), (-0.03, 0.05, 0.62), (0.07, 0.0, 0.92)]
    tree.tube(trunk, [0.17, 0.115, 0.1, 0.085], "bone", k=0.05)
    for a, far in ((10, 0.32), (85, 0.26), (150, 0.33), (225, 0.28), (300, 0.31)):
        d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0])
        tree.tube([(0, 0, 0.14), d * far * 0.6 + (0, 0, 0.05), d * far + (0, 0, -0.03)], [0.085, 0.055, 0.024], "bone", k=0.05)
    # Three big arms, each forks once or twice.
    arms = [
        [(0.07, 0, 0.9), (0.28, 0.08, 1.12), (0.33, 0.12, 1.42), (0.5, 0.05, 1.6)],
        [(0.05, 0.01, 0.88), (-0.17, -0.14, 1.12), (-0.42, -0.18, 1.22), (-0.62, -0.1, 1.42)],
        [(-0.02, 0.04, 0.6), (-0.1, 0.27, 0.78), (-0.05, 0.47, 0.98), (-0.13, 0.62, 1.22)],
    ]
    for arm in arms:
        tree.tube(arm, [0.078, 0.055, 0.036, 0.012], "bone", k=0.03)
    for a, b, c_ in (
        ((0.28, 0.08, 1.12), (0.5, -0.02, 1.2), (0.7, -0.06, 1.38)),
        ((0.33, 0.12, 1.42), (0.24, 0.2, 1.62), (0.28, 0.24, 1.76)),
        ((-0.17, -0.14, 1.12), (-0.16, -0.3, 1.36), (-0.08, -0.38, 1.58)),
        ((-0.42, -0.18, 1.22), (-0.52, -0.34, 1.28), (-0.6, -0.46, 1.42)),
        ((-0.05, 0.47, 0.98), (0.1, 0.6, 1.06), (0.16, 0.74, 1.2)),
        ((0.05, 0.02, 0.4), (0.2, -0.12, 0.52), (0.26, -0.24, 0.5)),
    ):
        tree.tube([a, b, c_], [0.036, 0.026, 0.009], "bone", k=0.025)
    tree.ball((0.1, 0.02, 0.56), (0.06, 0.05, 0.085), "bark", op="cut", k=0.03)
    tree.rough(0.012, 13, 4)
    tree.rough(0.006, 26, 8)

    def decorate(c):
        lines = noise(c.p, 24, 24, 4, 5.0)
        c.brush(ramp(0.5, 0.36, lines), "#8d7c69", 0.6)
        c.brush(ramp(0.55, 0.66, lines), "#fbf5e6", 0.5)
        c.brush(ramp(0.3, 0.0, c.p[:, 2]), "#a48d72", 0.6)

    m.decorate = decorate
    return m
