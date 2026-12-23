"""Trees, rocks and cliffs."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn
from .stone import circle, piece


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
