"""Walls, sundials and gates."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import both, facing, turn
from .stone import piece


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
