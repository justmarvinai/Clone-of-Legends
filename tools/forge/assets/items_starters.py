"""Starters, consumables and boots."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn
from .items_kit import LEAN, blade, flat, part, wrap


def apprentice_blade(m):
    steel = part(m, "blade")
    steel.at((0, 0, 0), LEAN)
    blade(steel, (0, -0.12), (0, 0.72), 0.24, 0.1, "steel", tip=0.3)
    # Notches of the first lessons.
    for y, z in ((0.12, 0.2), (-0.12, 0.38), (0.12, 0.44)):
        steel.box((0, y, z), (0.3, 0.06, 0.06), "steel_dark", op="cut", r=0.004, rot=turn(x=45))
    grip = part(m, "grip")
    grip.at((0, 0, 0), LEAN)
    grip.box((0, 0, -0.14), (0.13, 0.5, 0.1), "wood", r=0.035)
    grip.limb((0, 0, -0.16), (0, 0, -0.52), 0.06, 0.055, "wood_dark")
    wrap(grip, (0, 0, -0.2), (0, 0, -0.48), 0.056, "red", 5, 0.03)
    grip.ball((0, 0, -0.58), 0.085, "brass")


def cracked_prism(m):
    glass = part(m, "prism", 900)
    outline = [(-0.5, -0.36), (0.5, -0.36), (0.0, 0.5)]
    glass.at((0, 0, 0), turn(z=-24))
    flat(glass, outline, 0.5, "violet", r=0.03)
    crack = [(-0.02, 0.6), (0.05, 0.3), (-0.06, 0.12), (0.06, -0.08), (-0.04, -0.26), (0.02, -0.45)]
    for a, b in zip(crack, crack[1:]):
        glass.limb((0.25, *a), (0.25, *b), 0.03, 0.03, "glow_violet", op="cut")

    def touch(c):
        depth = noise(c.p, 5, 5, 5, 3.0)
        body = c.on("prism", "violet")
        c.brush(body, "#b79cf0", 0.35, shine=0.5)
        c.brush(body * ramp(0.52, 0.62, depth), "#e6dcff", 0.6)
        c.brush(body * ramp(0.46, 0.36, depth), "#4b2f94", 0.6)

    m.touches.append(touch)


def dented_shield(m):
    wood = part(m, "boards", 1200)
    face = turn(z=-18) @ turn(y=90)
    wood.at((0, 0, 0), face)
    wood.disc((0, 0, 0), 0.5, 0.09, "wood", r=0.02)
    for y in (-0.3, -0.1, 0.1, 0.3):
        wood.box((0, y, 0.05), (1.1, 0.014, 0.04), "wood_dark", op="cut")
    metal = part(m, "rim", 1500)
    metal.at((0, 0, 0), face)
    metal.ring((0, 0, 0.0), 0.5, 0.055, "steel_dark", tall=1.4)
    metal.ball((0, 0, 0.05), (0.19, 0.19, 0.13), "steel")
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        metal.ball((0.5 * math.cos(a), 0.5 * math.sin(a), 0.06), 0.032, "brass")
    # The dent, and the bites on the edge.
    for layer in (wood, metal):
        layer.ball((-0.3, 0.28, 0.2), 0.2, "steel_dark" if layer is metal else "wood_dark", op="cut")
        layer.box((-0.1, 0.56, 0), (0.12, 0.16, 0.4), "steel_dark", op="cut", rot=turn(z=20))
        layer.box((0.36, 0.42, 0), (0.09, 0.14, 0.4), "steel_dark", op="cut", rot=turn(z=-40))


def trackers_knife(m):
    steel = part(m, "blade")
    steel.at((0, 0, 0), LEAN)
    edge = [(-0.09, -0.02), (0.09, -0.02), (0.15, 0.2), (0.16, 0.42), (0.08, 0.62), (-0.1, 0.74), (-0.02, 0.56), (-0.07, 0.4), (-0.04, 0.34), (-0.09, 0.26), (-0.05, 0.2), (-0.1, 0.12)]
    flat(steel, edge, 0.06, "steel", r=0.01)
    grip = part(m, "horn")
    grip.at((0, 0, 0), LEAN)
    grip.tube([(0, 0, 0.0), (0, 0.03, -0.2), (0, -0.03, -0.4), (0, -0.16, -0.56)], [0.08, 0.085, 0.08, 0.045], "bone", k=0.04)
    grip.limb((0, 0.02, -0.22), (0, 0.17, -0.34), 0.05, 0.02, "bone", k=0.03)
    grip.ring((0, 0, -0.01), 0.075, 0.03, "leather_dark")
    grip.rough(0.012, 12)
    feather = part(m, "feather", 700)
    feather.tube([(0.02, -0.13, -0.36), (0.05, 0.04, -0.42), (0.05, 0.16, -0.4)], 0.014, "leather")
    feather.limb((0.05, 0.14, -0.4), (0.05, 0.4, -0.52), 0.07, 0.012, "green", flat=1.0, k=0.01)
    feather.limb((0.09, 0.12, -0.39), (0.09, 0.42, -0.53), 0.012, 0.006, "cream")


def wayfarers_satchel(m):
    bag = part(m, "bag", 1600)
    bag.at((0, 0, 0), turn(z=-24))
    bag.box((0, 0, -0.14), (0.34, 0.78, 0.54), "leather", r=0.12)
    bag.box((0.06, 0, 0.0), (0.34, 0.82, 0.34), "leather_red", r=0.1, k=0.0)
    bag.box((0.08, 0, -0.2), (0.3, 0.13, 0.22), "leather_dark", r=0.03)
    bag.tube([(0, -0.38, 0.1), (0, -0.36, 0.42), (0, 0, 0.62), (0, 0.36, 0.42), (0, 0.38, 0.1)], 0.035, "leather_dark", k=0.02)
    roll = part(m, "roll", 900)
    roll.at((0, 0, 0), turn(z=-24))
    roll.limb((0.02, -0.42, 0.24), (0.02, 0.42, 0.24), 0.13, 0.13, "teal_cloth")
    for y in (-0.24, 0.24):
        roll.ring((0.02, y, 0.24), 0.13, 0.024, "leather_dark", rot=turn(x=90))
    metal = part(m, "buckle", 500)
    metal.at((0, 0, 0), turn(z=-24))
    metal.ring((0.235, 0, -0.17), 0.075, 0.022, "brass", rot=turn(y=90))
    metal.limb((0.24, 0, -0.17), (0.25, 0, -0.1), 0.014, 0.014, "brass")


def glowroot(m):
    # A fat root like a turnip, with bands that shine through the skin.
    root = part(m, "root", 1900)
    root.at((0, -0.04, 0), turn(x=-24))
    root.lathe((0, 0, 0), [(0, 0.24), (0.12, 0.25), (0.27, 0.14), (0.31, -0.02), (0.24, -0.2), (0.1, -0.38), (0.035, -0.6), (0, -0.72)], "coral", r=0.01)
    for z, r in ((0.1, 0.285), (-0.04, 0.305), (-0.18, 0.25), (-0.3, 0.165)):
        root.ring((0, 0, z), r, 0.026, "sun")
    root.tube([(0, 0.18, -0.2), (0.02, 0.36, -0.32), (0.02, 0.36, -0.48)], [0.05, 0.035, 0.012], "coral", k=0.04)
    root.tube([(0.02, -0.12, -0.32), (0.05, -0.26, -0.42), (0.05, -0.28, -0.54)], [0.045, 0.03, 0.01], "coral", k=0.04)
    leaves = part(m, "leaves", 1300)
    leaves.at((0, -0.04, 0), turn(x=-24))
    for bend, up in ((-0.36, 0.6), (-0.1, 0.76), (0.18, 0.74), (0.42, 0.5)):
        leaves.tube([(0, 0.0, 0.2), (0.04, bend * 0.5, up * 0.62), (0.06, bend, up)], [0.035, 0.105, 0.012], "green", k=0.05)


def lantern_charge(m):
    metal = part(m, "cage", 1900)
    metal.lathe((0, 0, 0), [(0, -0.5), (0.26, -0.5), (0.31, -0.42), (0.27, -0.34), (0, -0.34)], "brass", r=0.015)
    metal.lathe((0, 0, 0), [(0, 0.2), (0.36, 0.18), (0.3, 0.28), (0.12, 0.38), (0, 0.4)], "brass", r=0.015)
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        d = np.array([math.cos(a), math.sin(a), 0])
        metal.tube([d * 0.25 + (0, 0, -0.38), d * 0.34 + (0, 0, -0.08), d * 0.26 + (0, 0, 0.2)], 0.026, "brass_dark")
    metal.ring((0, 0, 0.5), 0.12, 0.03, "brass", rot=turn(x=90, z=60))
    glow = part(m, "light", 600)
    glow.ball((0, 0, -0.08), (0.27, 0.27, 0.27), "sun")


def snuffer(m):
    # The tool of a verger: a small bell on a long curved handle.
    metal = part(m, "tool", 2000)
    metal.at((0, 0.14, 0), turn(x=16))
    metal.lathe((0, 0.12, -0.56), [(0, 0.14), (0.36, 0.0), (0.42, -0.02), (0.4, 0.06), (0.24, 0.28), (0.13, 0.5), (0, 0.56)], "iron", r=0.012)
    metal.ring((0, 0.12, -0.54), 0.4, 0.038, "brass")
    metal.ball((0, 0.12, 0.0), 0.06, "brass")
    metal.tube([(0, 0.12, 0.0), (0, 0.1, 0.22), (0, -0.06, 0.4), (0, -0.28, 0.42), (0, -0.44, 0.26)], [0.045, 0.042, 0.042, 0.046, 0.055], "brass", k=0.02)
    metal.ball((0, -0.47, 0.22), 0.09, "leather_red")


def _boot(m, color, sole="leather_dark", tall=0.62, slim=1.0, cuff=None, tilt=-14):
    """A boot from the side, toe to the right. Returns its layer for more."""
    body = part(m, "boot", 1900)
    body.at((0, 0, 0), turn(z=-28) @ turn(x=tilt * 0.4))
    top = -0.3 + tall
    body.limb((0, -0.2, -0.22), (0, -0.18, top), 0.165 * slim, 0.185 * slim, color)
    body.tube([(0, -0.2, -0.3), (0, 0.08, -0.32), (0, 0.38, -0.38)], [0.16 * slim, 0.15 * slim, 0.125 * slim], color, k=0.12)
    body.half((0, 0, -0.5), (0, 0, 1), op="cut", color=sole)
    body.box((0, 0.09, -0.5), (0.29 * slim, 0.8, 0.075), sole, r=0.03)
    body.box((0, -0.24, -0.56), (0.26 * slim, 0.2, 0.13), sole, r=0.03)
    body.half((0, -0.18, top), (0, 0.12, -1), op="cut", color=sole)
    body.ball((0, -0.18, top + 0.03), (0.13 * slim, 0.13 * slim, 0.07), sole, op="cut")
    if cuff:
        body.ring((0, -0.18, top - 0.06), 0.175 * slim, 0.05, cuff, tall=1.7)
    return body


def worn_boots(m):
    body = _boot(m, "leather", tall=0.72)
    body.box((0.17, 0.2, -0.27), (0.12, 0.17, 0.15), "wood_pale", r=0.02, rot=turn(x=12))
    body.limb((0.16, -0.12, -0.08), (0.1, 0.02, -0.12), 0.022, 0.022, "cream")
    body.limb((0.17, -0.14, 0.02), (0.1, 0.0, 0.0), 0.022, 0.022, "cream")
    body.limb((0.18, -0.16, 0.12), (0.1, -0.02, 0.11), 0.022, 0.022, "cream")
    body.ball((0.12, 0.47, -0.4), 0.09, "leather_dark", op="cut")


def drillmaster_boots(m):
    _boot(m, "leather_dark", "iron_dark", 0.78)
    steel = part(m, "plates", 1600)
    steel.at((0, 0, 0), turn(z=-28) @ turn(x=-6))
    steel.ball((0, 0.39, -0.37), (0.16, 0.17, 0.14), "steel_dark")
    steel.half((0, 0.3, -0.4), (0, -1, 0.2), op="keep")
    steel.half((0, 0, -0.47), (0, 0, 1), op="cut")
    # Shin guard of overlapping plates, held by two straps.
    shin = part(m, "shin", 1500)
    shin.at((0, 0, 0), turn(z=-28) @ turn(x=-6))
    for i in range(3):
        shin.cone((0, -0.17, -0.02 + i * 0.17), 0.2, 0.2, 0.225, "steel_dark" if i % 2 else "steel", r=0.012)
    shin.disc((0, -0.17, 0.1), 0.165, 1.2, "iron_dark", op="cut")
    shin.box((-0.2, -0.3, 0.1), (0.42, 0.42, 1.2), "iron_dark", op="cut", rot=turn(z=20))
    for z in (0.06, 0.32):
        shin.ring((0, -0.18, z), 0.19, 0.022, "leather_red", tall=1.5)


def pilgrim_boots(m):
    _boot(m, "linen", "wood", 0.6)
    band = part(m, "bands", 1500)
    band.at((0, 0, 0), turn(z=-28) @ turn(x=-6))
    for i in range(5):
        band.ring((0, -0.19, -0.18 + i * 0.105), 0.168, 0.03, "blue" if i % 2 else "cream", rot=turn(x=14 if i % 2 else -10))
    band.ring((0, 0.16, -0.36), 0.15, 0.03, "blue", rot=turn(x=80))
    # A scallop shell for the way.
    for i in range(7):
        a = math.radians(-60 + i * 20)
        band.limb((0.2, -0.13, 0.06), (0.2, -0.13 + 0.2 * math.sin(a), 0.06 + 0.22 * math.cos(a)), 0.025, 0.042, "coral", k=0.012)
    band.ball((0.21, -0.13, 0.05), 0.045, "coral")


def scribes_slippers(m):
    body = part(m, "slipper", 1800)
    body.at((0, 0, 0.02), turn(z=-26))
    body.tube([(0, -0.38, -0.16), (0, -0.1, -0.24), (0, 0.24, -0.22), (0, 0.48, -0.08), (0, 0.54, 0.12), (0, 0.42, 0.2), (0, 0.36, 0.1)], [0.17, 0.17, 0.15, 0.09, 0.06, 0.05, 0.03], "violet", k=0.1)
    body.ball((0, -0.3, 0.04), (0.14, 0.24, 0.16), "violet_dark", op="cut", k=0.02)
    body.half((0, 0, -0.35), (0, 0, 1), op="cut")
    body.box((0, -0.06, -0.36), (0.26, 0.76, 0.05), "leather_dark", r=0.02)
    body.ball((0, 0.35, 0.08), 0.06, "brass")
    body.tube([(0.1, -0.5, 0.02), (0.15, -0.3, -0.06), (0.16, -0.08, -0.06), (0.1, 0.1, 0.0)], 0.025, "gold_cloth", k=0.01)
    quill = part(m, "quill", 800)
    quill.at((0, 0, 0.02), turn(z=-26))
    quill.limb((0, -0.24, -0.1), (0, -0.02, 0.62), 0.016, 0.01, "cream")
    quill.tube([(0, -0.17, 0.12), (0, -0.09, 0.4), (0, 0.06, 0.68)], [0.03, 0.09, 0.012], "cream", k=0.03)


def fletchers_boots(m):
    _boot(m, "green_dark", "leather", 0.84, 0.86, "leather")
    more = part(m, "feathers", 1500)
    more.at((0, 0, 0), turn(z=-28) @ turn(x=-6))
    # Three arrow feathers at the heel.
    for i, (y, z, a) in enumerate(((-0.4, 0.02, 0.5), (-0.42, -0.14, 0.34), (-0.4, -0.3, 0.18))):
        more.limb((0.02, y + 0.06, z), (0.02, y - 0.3, z + a * 0.6), 0.075, 0.015, ("red", "cream", "red")[i], flat=1.0, k=0.01)
    more.box((0.16, -0.18, 0.14), (0.08, 0.16, 0.26), "leather", r=0.03)
    for y in (-0.23, -0.14):
        more.limb((0.17, y, 0.2), (0.17, y - 0.02, 0.56), 0.014, 0.014, "wood_pale")
        more.limb((0.17, y - 0.015, 0.42), (0.17, y - 0.02, 0.58), 0.045, 0.02, "cream")


def ghostmarch_boots(m):
    body = _boot(m, "mist", "glow_blue", 0.74)
    body.tube([(0.02, -0.36, 0.1), (0.02, -0.56, 0.16), (0.02, -0.76, 0.08)], [0.12, 0.07, 0.01], "mist", k=0.08)
    body.tube([(0.02, -0.34, -0.12), (0.02, -0.52, -0.1), (0.02, -0.7, -0.18)], [0.1, 0.055, 0.01], "mist", k=0.08)

    def touch(c):
        b = c.on("boot", "mist")
        c.brush(b * ramp(0.5, 0.62, noise(c.p, 5, 5, 5, 3.0)), "#e8f4ff", 0.7)
        c.brush(b * ramp(0.46, 0.36, noise(c.p, 5, 5, 5, 9.0)), "#5f7fc0", 0.6)

    m.touches.append(touch)


ITEMS = {
    f.__name__: f
    for f in (
        apprentice_blade, cracked_prism, dented_shield, trackers_knife, wayfarers_satchel, glowroot, lantern_charge, snuffer,
        worn_boots, drillmaster_boots, pilgrim_boots, scribes_slippers, fletchers_boots, ghostmarch_boots,
    )
}
