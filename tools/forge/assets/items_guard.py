"""Finished items for tanks and supporters, and what keeps an enemy from healing."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn
from .items_kit import LEAN, curve, flame, flat, part, wrap


def _torso(layer, color, grow=0.0):
    layer.ball((0, 0, 0.14), (0.27 + grow, 0.42 + grow, 0.36 + grow), color, k=0.06)
    layer.limb((0, 0, 0.05), (0, 0, -0.4), 0.33 + grow, 0.3 + grow, color, k=0.1)
    for q in (-1, 1):
        layer.ball((0, 0.4 * q, 0.3), 0.17 + grow, color, k=0.06)
    layer.ball((0, 0, 0.6), (0.4, 0.17, 0.22), color, op="cut", k=0.02)
    layer.half((0, 0, -0.55), (0, 0, 1), op="cut")


def bramblecoat(m):
    # A long coat grown from a hedge.
    coat = part(m, "coat", 2400)
    coat.lathe((0, 0, 0), [(0, 0.44), (0.16, 0.42), (0.32, 0.3), (0.3, 0.02), (0.36, -0.3), (0.46, -0.64), (0, -0.64)], "green_dark", r=0.03)
    for q in (-1, 1):
        coat.limb((0, 0.26 * q, 0.28), (0.04, 0.6 * q, -0.16), 0.15, 0.145, "green_dark", k=0.05)
        coat.ball((0.05, 0.62 * q, -0.24), 0.11, "night", op="cut")
    coat.box((0.4, 0, -0.42), (0.5, 0.1, 0.62), "night", op="cut", r=0.03, rot=turn(y=10))
    coat.ball((0.06, 0, 0.5), (0.2, 0.14, 0.18), "night", op="cut", k=0.02)
    coat.rough(0.03, 9)
    vines = part(m, "vines", 4200)
    lines = [[(0.1, -0.22, 0.42), (0.27, -0.12, 0.26), (0.34, 0.1, 0.02), (0.3, 0.24, -0.1)], [(0.1, 0.22, 0.42), (0.27, 0.12, 0.26), (0.34, -0.1, 0.02), (0.3, -0.24, -0.1)]]
    for line in lines:
        vines.tube(line, 0.045, "leather_red", k=0.02)
    vines.ring((0.0, 0, -0.06), 0.315, 0.05, "leather_red")
    for q in (-1, 1):
        for y, z, dy, dz in ((0.2, 0.4, 0.25, 1), (0.36, 0.36, 0.6, 0.9), (0.52, 0.12, 1, 0.55), (0.66, -0.08, 1, 0.3), (0.39, -0.42, 1, 0.1), (0.45, -0.58, 1, -0.2)):
            d = np.array([0.1, dy * q, dz]) / math.hypot(dy, dz, 0.1)
            vines.limb((0.02, y * q, z), np.array([0.02, y * q, z]) + d * 0.23, 0.062, 0.006, "bone")
        for y, z in ((0.05, 0.2), (0.16, -0.04), (0.2, -0.32)):
            vines.limb((0.3, y * q, z), (0.5, y * q * 1.5, z + 0.08), 0.045, 0.006, "bone")

    def touch(c):
        leaves = noise(c.p, 9, 9, 9, 5.0)
        g = c.on("coat", "green_dark")
        c.brush(g * ramp(0.48, 0.58, leaves), "#7db655", 0.85)
        c.brush(g * ramp(0.45, 0.35, leaves), "#234a22", 0.7)

    m.touches.append(touch)


def kilnwork_plate(m):
    plate = part(m, "plate", 2600)
    _torso(plate, "clay")
    # The oven door in the chest.
    plate.prism((0.3, 0, -0.1), [(-0.19, -0.2), (0.06, -0.2), (0.17, -0.11), (0.2, 0), (0.17, 0.11), (0.06, 0.2), (-0.19, 0.2)], 0.3, "ember", op="cut", r=0.01, rot=turn(y=-90))
    for y in (-0.1, 0, 0.1):
        plate.limb((0.35, y, -0.32), (0.35, y, 0.1), 0.02, 0.02, "iron_dark")
    metal = part(m, "metal", 1900)
    frame = [(0.36, -0.21, -0.29), (0.36, 0.21, -0.29), (0.37, 0.21, -0.03), (0.36, 0.12, 0.08), (0.35, 0, 0.12), (0.36, -0.12, 0.08), (0.37, -0.21, -0.03), (0.36, -0.21, -0.29)]
    metal.tube(frame, 0.036, "iron_dark", k=0.01)
    for q in (-1, 1):
        metal.lathe((0, 0.44 * q, 0.4), [(0, 0), (0.11, 0), (0.09, 0.2), (0.12, 0.22), (0.1, 0.27), (0, 0.27)], "iron_dark", r=0.01, rot=turn(x=-16 * q))

    def touch(c):
        body = c.on("plate", "clay")
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        row = np.floor(c.p[:, 2] / 0.13)
        cell = ang * 2.1 + (row % 2) * 0.5
        gap = np.minimum(np.minimum(cell % 1, 1 - cell % 1) * 0.4, np.minimum(c.p[:, 2] / 0.13 % 1, 1 - c.p[:, 2] / 0.13 % 1) * 0.13)
        pick = np.sin(np.floor(cell) * 12.9 + row * 78.2) * 43758.5
        pick -= np.floor(pick)
        c.brush(body * ramp(0.5, 1, pick), "#e0906a", 0.6)
        c.brush(body * ramp(0.4, 0, pick), "#8a3f2c", 0.6)
        c.brush(body * ramp(0.018, 0.009, gap), "#ffb25a", 0.9)

    m.touches.append(touch)


def quietus_mantle(m):
    cloak = part(m, "cloak", 3000)
    cloak.folds((0, 0, 0), 0.045, 9, 0.2, -0.6)
    cloak.lathe((0, 0, 0), [(0, 0.36), (0.2, 0.3), (0.36, 0.1), (0.42, -0.2), (0.56, -0.62), (0, -0.62)], "violet_dark", r=0.03)
    cloak.ball((0, 0, 0.42), (0.29, 0.27, 0.32), "violet_dark", k=0.08)
    cloak.limb((-0.06, 0, 0.62), (-0.18, 0, 0.78), 0.14, 0.03, "violet_dark", k=0.1)
    # Nobody is inside.
    cloak.ball((0.2, 0, 0.42), (0.22, 0.175, 0.225), "night", op="cut", k=0.02)
    cloak.box((0.42, 0, -0.35), (0.5, 0.13, 0.9), "night", op="cut", r=0.05, rot=turn(y=8))
    pin = part(m, "clasp", 1400)
    pin.disc((0.4, 0, 0.11), 0.115, 0.08, "silver", r=0.025, rot=turn(y=74))
    pin.disc((0.43, 0, 0.12), 0.055, 0.07, "glow_blue", r=0.02, rot=turn(y=74))
    for q in (-1, 1):
        pin.tube([(0.39, 0.09 * q, 0.13), (0.33, 0.24 * q, 0.16), (0.2, 0.34 * q, 0.2)], 0.028, "silver", k=0.01)

    def touch(c):
        c.brush(c.on("cloak", "violet_dark"), "#5a5f8c", 0.6)
        hem = np.abs(c.p[:, 2] + 0.5)
        c.brush(c.on("cloak", "violet_dark") * ramp(0.04, 0.03, hem), "#c9d2ee", 0.9)

    m.touches.append(touch)


def iron_choir(m):
    pipes = part(m, "pipes", 3400)
    pipes.at((0, 0, -0.04), turn(z=-16))
    for i, (tall, r) in enumerate(((0.62, 0.1), (0.94, 0.12), (1.22, 0.14), (0.94, 0.12), (0.62, 0.1))):
        y = (i - 2) * 0.235
        x = 0.05 - 0.03 * abs(i - 2)
        pipes.disc((x, y, -0.42 + tall / 2), r, tall, "iron", r=0.012)
        pipes.ring((x, y, -0.42 + tall), r - 0.005, 0.026, "steel")
        pipes.disc((x, y, -0.42 + tall + 0.02), r * 0.72, 0.1, "night", op="cut")
        # Each has a mouth and sings its own tone.
        pipes.box((x + r, y, -0.18), (0.1, r * 1.1, 0.075), "night", op="cut", r=0.02)
        pipes.box((x + r * 0.96, y, -0.115), (0.05, r * 1.25, 0.05), "steel", r=0.012, rot=turn(y=20))
    band = part(m, "band", 1200)
    band.at((0, 0, -0.04), turn(z=-16))
    band.box((0.03, 0, -0.5), (0.42, 1.3, 0.18), "brass", r=0.04)
    band.box((0.14, 0, 0.06), (0.09, 1.16, 0.08), "brass", r=0.025)
    for y in (-0.5, -0.25, 0, 0.25, 0.5):
        band.ball((0.24, y, -0.5), 0.045, "iron_dark")


def millstone(m):
    stone = part(m, "stone", 2600)
    face = turn(z=-24) @ turn(y=80)
    stone.at((0, 0, 0), face)
    stone.disc((0, 0, 0), 0.62, 0.26, "stone", r=0.035)
    stone.disc((0, 0, 0), 0.13, 0.6, "stone_dark", op="cut")
    # Furrows that carry the flour outwards.
    for i in range(8):
        a = math.tau * i / 8
        stone.limb((0.16 * math.cos(a), 0.16 * math.sin(a), 0.15), (0.6 * math.cos(a + 0.5), 0.6 * math.sin(a + 0.5), 0.15), 0.028, 0.036, "stone_dark", op="cut")
        stone.limb((0.38 * math.cos(a + 0.24), 0.38 * math.sin(a + 0.24), 0.15), (0.6 * math.cos(a + 0.1), 0.6 * math.sin(a + 0.1), 0.15), 0.02, 0.028, "stone_dark", op="cut")
    stone.rough(0.008, 9)
    iron = part(m, "iron", 1300)
    iron.at((0, 0, 0), face)
    iron.ring((0, 0, 0.0), 0.62, 0.05, "iron_dark", tall=1.9)
    iron.box((0, 0, 0.13), (0.4, 0.09, 0.06), "iron_dark", r=0.02)
    iron.disc((0, 0, 0.12), 0.09, 0.12, "brass", r=0.02)


def oxblood_heart(m):
    # A heart of dark glass in a cage of iron.
    heart = part(m, "heart", 2000)
    for q in (-1, 1):
        heart.ball((0, 0.2 * q, 0.14), (0.26, 0.28, 0.28), "wine", k=0.09)
        heart.limb((0, 0.2 * q, 0.04), (0, 0.0, -0.54), 0.25, 0.05, "wine", k=0.09)
    heart.tube([(0, 0.02, 0.24), (0, 0.06, 0.5), (0, 0.2, 0.62)], [0.1, 0.08, 0.07], "wine", k=0.05)
    heart.tube([(0, -0.08, 0.26), (0, -0.14, 0.52)], [0.08, 0.065], "wine", k=0.05)
    cage = part(m, "cage", 2600)
    for q in (-1, 1):
        cage.tube([(0.08, 0.12 * q, 0.44), (0.27, 0.23 * q, 0.2), (0.27, 0.17 * q, -0.1), (0.13, 0.06 * q, -0.42), (0.02, 0, -0.62)], 0.032, "brass", k=0.012)
        cage.tube([(0.0, 0.34 * q, 0.42), (0.03, 0.51 * q, 0.16), (0.03, 0.4 * q, -0.12), (0.02, 0.16 * q, -0.44), (0.02, 0, -0.62)], 0.032, "brass", k=0.012)
    cage.tube([(0.03, -0.5, 0.06), (0.2, -0.36, 0.05), (0.3, 0, 0.02), (0.2, 0.36, 0.05), (0.03, 0.5, 0.06)], 0.04, "brass", k=0.012)
    cage.ball((0.02, 0, -0.64), 0.06, "brass")
    cage.ring((0.03, 0.2, 0.62), 0.08, 0.026, "brass", rot=turn(x=-50))

    def touch(c):
        h = c.on("heart")
        r = np.hypot(c.p[:, 1] - 0.02, c.p[:, 2] - 0.02)
        c.brush(h, "#8e1a30", 0.6, shine=0.5)
        c.brush(h * ramp(0.4, 0.06, r), "#ff5a4a", 0.95)
        c.brush(h * ramp(0.54, 0.64, noise(c.p, 5, 5, 5, 3.0)), "#d8384a", 0.5)

    m.touches.append(touch)


def thistle_collar(m):
    collar = part(m, "collar", 2600)
    tilt = turn(x=-8) @ turn(y=-44)
    collar.at((0, 0, -0.08), tilt)
    collar.lathe((0, 0, 0), [(0.42, -0.15), (0.5, -0.15), (0.54, 0.15), (0.46, 0.15)], "leather_dark", r=0.015)
    collar.ring((0, 0, 0.14), 0.5, 0.032, "brass")
    collar.ring((0, 0, -0.14), 0.46, 0.032, "brass")
    for i in range(11):
        a = math.tau * (i + 0.5) / 11
        d = np.array([math.cos(a), math.sin(a), 0.12])
        collar.limb(d * 0.5, d * 0.84, 0.075, 0.006, "steel")
        collar.ball(d * 0.52, 0.085, "iron_dark")
    flower = part(m, "thistle", 2600)
    flower.at((0, 0, -0.08), tilt)
    flower.ball((0.6, 0, 0.04), (0.17, 0.17, 0.15), "green")
    for i in range(14):
        a = i * 2.4
        r = 0.022 * i ** 0.75 + 0.02
        flower.limb((0.62, r * math.cos(a), 0.12 + r * 0.3 * math.sin(a)), (0.7, r * 2.5 * math.cos(a), 0.42 + r * 0.6 * math.sin(a)), 0.036, 0.016, "violet" if i % 2 else "glow_violet")


def shared_umbrella(m):
    canopy = part(m, "canopy", 2600)
    tilt = turn(x=-24)
    canopy.at((0, 0, 0.06), tilt)
    canopy.lathe((0, 0, 0), [(0, 0.52), (0.26, 0.47), (0.5, 0.3), (0.66, 0.02), (0.62, 0.02), (0.46, 0.26), (0.24, 0.42), (0, 0.47)], "cream", r=0.008)
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        canopy.ball((0.7 * math.cos(a), 0.7 * math.sin(a), -0.06), 0.2, "cream", op="cut", k=0.01)
    pole = part(m, "pole", 1500)
    pole.at((0, 0, 0.06), tilt)
    pole.limb((0, 0, 0.45), (0, 0, -0.62), 0.036, 0.036, "wood_dark")
    pole.tube([(0, 0, -0.6), (0, 0.04, -0.76), (0, 0.17, -0.8), (0, 0.24, -0.68)], 0.05, "wood", k=0.02)
    pole.lathe((0, 0, 0), [(0, 0.5), (0.06, 0.5), (0.03, 0.6), (0, 0.72)], "brass", r=0.008)

    def touch(c):
        p = (c.p - np.array([0, 0, 0.06])) @ tilt
        ang = np.arctan2(p[:, 1], p[:, 0]) / math.tau * 8
        c.brush(c.on("canopy") & ((ang % 2) < 1), "#2f9a90", 0.95)
        c.brush(c.on("canopy") * ramp(0.1, 0.05, ang % 1), "#1d5f5c", 0.6)

    m.touches.append(touch)


def lullaby_chain(m):
    moon = part(m, "moon", 2200)
    moon.at((0, 0, -0.22), turn(x=-20))
    outline = [(0.36 * math.cos(a), 0.36 * math.sin(a)) for a in np.linspace(math.radians(-130), math.radians(130), 20)]
    outline = [(-y, z) for y, z in outline]
    inner = [(-(0.27 * math.cos(a) - 0.135), 0.27 * math.sin(a)) for a in np.linspace(math.radians(118), math.radians(-118), 18)]
    flat(moon, outline + inner, 0.15, "silver", r=0.03)
    bells = part(m, "bells", 1500)
    for y, z in ((0.16, -0.14), (0.3, -0.42)):
        bells.lathe((0, y, z), [(0, 0.13), (0.045, 0.12), (0.075, 0.02), (0.115, -0.07), (0, -0.05)], "brass", r=0.01)
        bells.ball((0, y, z - 0.09), 0.036, "glow_teal")
        bells.limb((0, y, z + 0.1), (0, y - 0.02, z + 0.26), 0.014, 0.014, "brass")
    chain = part(m, "chain", 3000)
    points = [np.array([0, 0.58 * math.sin(a), 0.42 - 0.34 * math.cos(a)]) for a in np.linspace(math.radians(18), math.radians(342), 17)]
    for i, p in enumerate(points):
        t = points[min(i + 1, 16)] - points[max(i - 1, 0)]
        a = math.degrees(math.atan2(t[2], t[1]))
        chain.ring(p, 0.066, 0.024, "silver", rot=turn(x=a) @ (turn(y=90) if i % 2 else turn(y=20)), tall=1.0)
    chain.ring((0, 0, 0.1), 0.07, 0.028, "silver", rot=turn(y=90))


def pilgrims_kettle(m):
    pot = part(m, "pot", 2400)
    pot.at((0, -0.04, -0.12), turn(z=-16))
    pot.lathe((0, 0, 0), [(0, -0.44), (0.3, -0.43), (0.47, -0.22), (0.44, 0.0), (0.28, 0.18), (0.2, 0.21), (0, 0.21)], "copper", r=0.02)
    pot.tube([(0, 0.36, -0.2), (0, 0.56, -0.08), (0, 0.55, 0.12), (0, 0.68, 0.26)], [0.12, 0.085, 0.062, 0.055], "copper", k=0.05)
    pot.ring((0, 0, -0.12), 0.465, 0.026, "brass")
    pot.lathe((0, 0, 0), [(0, 0.2), (0.23, 0.2), (0.21, 0.25), (0.08, 0.31), (0, 0.32)], "brass", r=0.012)
    pot.ball((0, 0, 0.37), 0.065, "wood_dark")
    bow = part(m, "bow", 1100)
    bow.at((0, -0.04, -0.12), turn(z=-16))
    bow.tube([(0, -0.31, 0.12), (0, -0.36, 0.42), (0, -0.2, 0.64), (0, 0, 0.7), (0, 0.2, 0.64), (0, 0.36, 0.42), (0, 0.31, 0.12)], [0.03, 0.03, 0.034, 0.056, 0.034, 0.03, 0.03], "wood_dark", k=0.012)
    fire = part(m, "fire", 1000)
    for y in (-0.3, -0.12, 0.08, 0.26):
        flame(fire, (0.12, y, -0.66), 0.2 + 0.05 * math.cos(y * 20), "ember")

    def touch(c):
        copper = c.on("pot", "copper")
        ang = np.arctan2(c.p[:, 1] + 0.04, c.p[:, 0])
        wave = np.abs(c.p[:, 2] + 0.09 - 0.03 * np.sin(ang * 9))
        c.brush(copper * ramp(0.024, 0.014, wave), "#ffe6b8", 0.95)
        c.brush(copper * ramp(-0.4, -0.55, c.p[:, 2]), "#3a2826", 0.7)

    m.touches.append(touch)


def tether_knot(m):
    # A reef knot: each rope holds the loop of the other.
    for name, q, color in (("left", -1, "gold_cloth"), ("right", 1, "blue")):
        rope = part(m, name, 3000)
        points = []
        for side in (1, -1):
            # Above one rope crosses in front, below the other.
            front = 0.12 * side * q
            strand = [(-0.02, 0.82, 0.2), (-0.1, 0.52, 0.13), (-0.12, 0.32, 0.12), (front, 0.0, 0.25), (0.13, -0.24, 0.33), (0.13, -0.36, 0.2)]
            strand = [(x, y * q, z * side) for x, y, z in strand]
            points += strand if side == 1 else [(0.13, -0.4 * q, 0.0)] + strand[::-1]
        rope.tube(curve(points), 0.115, color, k=0.012)
        for side in (1, -1):
            rope.ring((-0.02, 0.76 * q, 0.19 * side), 0.115, 0.04, "leather_dark", rot=turn(x=90))

    def touch(c):
        for name, bright, dark in (("left", "#ffe6a6", "#a06c1e"), ("right", "#8cc4ff", "#1f4a8c")):
            twist = np.sin((c.p[:, 1] * 0.9 + c.p[:, 2] + c.p[:, 0]) * 40)
            c.brush(c.on(name) * ramp(0.2, 0.8, twist), bright, 0.6)
            c.brush(c.on(name) * ramp(-0.4, -0.9, twist), dark, 0.7)

    m.touches.append(touch)


def marchers_drum(m):
    drum = part(m, "drum", 2300)
    tilt = turn(x=12) @ turn(y=-30)
    drum.at((0, 0, -0.12), tilt)
    drum.disc((0, 0, 0), 0.46, 0.56, "red", r=0.02)
    drum.disc((0, 0, 0.3), 0.42, 0.06, "paper", r=0.02)
    for z in (-0.26, 0.26):
        drum.ring((0, 0, z), 0.47, 0.055, "wood_pale", tall=1.4)
    for i in range(10):
        a, b = math.tau * i / 10, math.tau * (i + 0.5) / 10
        for s, t in ((a, b), (b + math.tau / 20, b)):
            drum.limb((0.485 * math.cos(s), 0.485 * math.sin(s), 0.24), (0.485 * math.cos(t), 0.485 * math.sin(t), -0.24), 0.018, 0.018, "cream")
    sticks = part(m, "sticks", 1300)
    for q in (-1, 1):
        sticks.limb((0.22, 0.6 * q, 0.7), (0.2, -0.08 * q, 0.24 + 0.03 * q), 0.04, 0.03, "wood")
        sticks.ball((0.2, -0.1 * q, 0.22 + 0.03 * q), 0.065, "wood_pale")


def rust_nail_arrow(m):
    nail = part(m, "nail", 1900)
    nail.at((0, 0.06, 0.02), LEAN)
    # A bent nail does the work of an arrow head, its flat head is still on.
    nail.tube([(0, 0, -0.02), (0, 0.02, 0.26), (0, -0.05, 0.48), (0, 0.06, 0.84)], [0.092, 0.088, 0.07, 0.004], "rust", k=0.03)
    nail.disc((0, 0, -0.02), 0.24, 0.085, "rust", r=0.025)
    shaft = part(m, "shaft", 2200)
    shaft.at((0, 0.06, 0.02), LEAN)
    shaft.limb((0, 0, 0.0), (0, 0, -0.84), 0.056, 0.056, "wood_pale")
    wrap(shaft, (0, 0, -0.08), (0, 0, -0.26), 0.066, "cream", 4, 0.034)
    for a in (0, 120, 240):
        shaft.at((0, 0.06, 0.02), LEAN @ turn(z=a + 70))
        flat(shaft, [(0.03, -0.38), (0.26, -0.54), (0.26, -0.86), (0.03, -0.74)], 0.035, "green" if a else "cream", r=0.008)

    def touch(c):
        spots = noise(c.p, 9, 9, 9, 3.0)
        c.brush(c.on("nail") * ramp(0.5, 0.6, spots), "#e8853c", 0.8)
        c.brush(c.on("nail") * ramp(0.42, 0.34, spots), "#8a93a0", 0.9, shine=0.45)

    m.touches.append(touch)


def gravediggers_spade(m):
    spade = part(m, "blade", 1900)
    spade.at((0, -0.04, 0), turn(x=-146) @ turn(z=12))
    flat(spade, [(-0.26, 0.1), (0.26, 0.1), (0.27, 0.42), (0.2, 0.64), (0.0, 0.82), (-0.2, 0.64), (-0.27, 0.42)], 0.07, "steel_dark", r=0.02)
    spade.limb((0.03, 0, 0.06), (0.04, 0, 0.5), 0.07, 0.03, "steel_dark", k=0.05)
    spade.box((0, 0, 0.1), (0.1, 0.54, 0.07), "iron_dark", r=0.02)
    haft = part(m, "haft", 1700)
    haft.at((0, -0.04, 0), turn(x=-146) @ turn(z=12))
    haft.limb((0, 0, 0.14), (0, 0, -0.6), 0.052, 0.052, "wood_dark")
    haft.tube([(0, 0, -0.52), (0, -0.16, -0.66), (0, -0.16, -0.8)], 0.042, "wood", k=0.02)
    haft.tube([(0, 0, -0.52), (0, 0.16, -0.66), (0, 0.16, -0.8)], 0.042, "wood", k=0.02)
    haft.limb((0, -0.22, -0.82), (0, 0.22, -0.82), 0.055, 0.055, "wood_dark")
    wrap(haft, (0, 0, -0.1), (0, 0, -0.34), 0.056, "green", 4, 0.028)

    def touch(c):
        steel = c.on("blade", "steel_dark")
        far = (c.p @ (turn(x=-146) @ turn(z=12)))[:, 2]
        c.brush(steel * ramp(0.38, 0.6, far + (noise(c.p, 7, 7, 7, 3.0) - 0.5) * 0.4), "#5a3c28", 0.9, shine=0.0)
        c.brush(steel * ramp(0.6, 0.68, noise(c.p, 8, 8, 8, 9.0)), "#a0522c", 0.6, shine=0.1)

    m.touches.append(touch)


ITEMS = {
    f.__name__: f
    for f in (
        bramblecoat, kilnwork_plate, quietus_mantle, iron_choir, millstone, oxblood_heart, thistle_collar, shared_umbrella,
        lullaby_chain, pilgrims_kettle, tether_knot, marchers_drum, rust_nail_arrow, gravediggers_spade,
    )
}
