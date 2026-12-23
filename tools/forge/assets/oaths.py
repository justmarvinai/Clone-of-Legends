"""Oaths: one sign on a coin. Majors are struck in brass with a ring of beads, minors in silver."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import ramp
from forge.shapes import turn
from .items_kit import around, blade, flame, flat, part

UP = 0.1


def _coin(m, major):
    coin = part(m, "coin", 2600 if major else 1900, voxel=0.017)
    face = turn(y=90)
    bright, dark = ("brass", "brass_dark") if major else ("silver", "steel_dark")
    coin.disc((0, 0, 0), 0.96, 0.16, dark, r=0.03, rot=face)
    coin.ring((0.05, 0, 0), 0.92, 0.075, bright, rot=face)
    if major:
        for _, _, d in around(24):
            coin.ball(d * 0.79 + (0.075, 0, 0), 0.04, bright)
    else:
        coin.ring((0.075, 0, 0), 0.8, 0.018, bright, rot=face)
    m.touches.append(lambda c: c.brush(c.on("coin", dark) & (c.n[:, 0] > 0.6), "#5a3a22" if major else "#3c4660", 0.8, shine=0.35))
    return part(m, "sign", 3000, voxel=0.0125)


def long_blade(m, s):
    s.at((UP, 0, 0))
    blade(s, (-0.2, -0.2), (0.48, 0.48), 0.2, 0.2, "steel", tip=0.3)
    s.at((UP, -0.2, -0.2), turn(x=-45))
    s.box((0, 0, 0), (0.12, 0.42, 0.09), "brass", r=0.03)
    s.limb((0, 0, 0), (0, 0, -0.34), 0.05, 0.05, "leather_red")
    s.ball((0, 0, -0.38), 0.08, "brass")
    # Three hits in a row.
    s.at()
    for i in range(3):
        y, z = -0.42 + i * 0.17, 0.12 + i * 0.17
        s.limb((UP, y - 0.05, z + 0.05), (UP, y - 0.13, z + 0.13), 0.04, 0.03, "sun")


def struck_match(m, s):
    s.limb((UP, 0.42, -0.5), (UP, -0.1, 0.08), 0.06, 0.06, "wood_pale")
    s.ball((UP, -0.12, 0.1), 0.1, "red")
    flame(s, (UP, -0.13, 0.16), 0.46, "ember", "sun", 0.06)
    for y, z in ((-0.5, 0.0), (-0.42, -0.2), (0.22, 0.42)):
        s.limb((UP, y * 0.8 - 0.02, z * 0.8 + 0.04), (UP, y * 1.1, z * 1.1), 0.02, 0.034, "sun")


def last_wall(m, s):
    s.box((UP, 0, -0.14), (0.14, 1.02, 0.56), "stone", r=0.015)
    for y in (-0.41, 0, 0.41):
        s.box((UP, y, 0.22), (0.16, 0.24, 0.24), "stone", r=0.02)
    s.box((UP, 0, -0.44), (0.2, 1.12, 0.1), "stone", r=0.02)

    def touch(c):
        wall = c.on("sign", "stone") & (c.p[:, 2] < 0.12) & (c.p[:, 2] > -0.38)
        row = np.floor((c.p[:, 2] + 0.38) / 0.167)
        cell = c.p[:, 1] / 0.3 + (row % 2) * 0.5
        gap = np.minimum(np.minimum(cell % 1, 1 - cell % 1) * 0.3, np.minimum((c.p[:, 2] + 0.38) / 0.167 % 1, 1 - (c.p[:, 2] + 0.38) / 0.167 % 1) * 0.167)
        c.brush(wall * ramp(0.022, 0.01, gap), "#3a2c26", 0.95)
        d = Drawing(c, c.on("sign", "stone"), c.p[:, 1], c.p[:, 2], 0.012)
        d.light(d.path([(0.06, 0.36), (-0.03, 0.18), (0.07, 0.02), (-0.04, -0.16), (0.03, -0.4)], 0.022), "ember", halo=0.03)

    m.touches.append(touch)


def open_hand(m, s):
    s.box((UP, 0.02, -0.16), (0.14, 0.42, 0.42), "cream", r=0.07, k=0.04)
    for y, z, a in ((-0.16, 0.38, 10), (-0.04, 0.5, 3), (0.09, 0.47, -5), (0.21, 0.34, -14)):
        s.limb((UP, y * 0.95 + 0.02, -0.02), (UP, y * 1.25, z), 0.068, 0.055, "cream", k=0.01)
    s.limb((UP, -0.12, -0.24), (UP, -0.42, 0.06), 0.08, 0.056, "cream", k=0.04)
    s.box((UP, 0.02, -0.47), (0.17, 0.5, 0.14), "teal_cloth", r=0.04)
    s.ball((UP + 0.09, 0.03, -0.12), (0.05, 0.11, 0.11), "glow_teal")


def red_harvest(m, s):
    sweep = np.linspace(math.radians(214), math.radians(-48), 22)
    outer = [(0.5 * math.cos(a) + 0.02, 0.5 * math.sin(a) + 0.08) for a in sweep]
    # Broad in the middle, a point at the end.
    inner = [(r * math.cos(a) + 0.02, r * math.sin(a) + 0.08) for a, r in zip(sweep, 0.49 - 0.2 * np.sin(np.linspace(0.45, math.pi, 22)) ** 0.8)]
    flat(s, outer + inner[::-1], 0.13, "red", x=UP, r=0.01)
    s.limb((UP, -0.36, -0.2), (UP, -0.18, -0.58), 0.07, 0.08, "wood")
    s.ring((UP, -0.35, -0.23), 0.07, 0.035, "brass", rot=turn(x=-25))
    # One ear is left standing.
    s.limb((UP, 0.12, -0.5), (UP, 0.04, 0.08), 0.022, 0.022, "gold_cloth")
    for i in range(4):
        for q in (-1, 1):
            s.limb((UP, 0.06 - i * 0.006, -0.12 + i * 0.09), (UP, 0.06 + 0.09 * q, -0.02 + i * 0.09), 0.036, 0.012, "gold_cloth")


def patient_eye(m, s):
    lids = [(0.62 * t, 0.36 * (1 - t * t) ** 0.8) for t in np.linspace(-1, 1, 15)]
    flat(s, lids + [(y, -z) for y, z in lids[-2:0:-1]], 0.12, "cream", x=UP, r=0.012)
    s.tube([(UP + 0.05, y, z) for y, z in lids], 0.045, "brass", k=0.01)
    s.tube([(UP + 0.05, y, -z) for y, z in lids], 0.045, "brass", k=0.01)
    s.disc((UP + 0.05, 0, 0), 0.24, 0.1, "glow_teal", r=0.02, rot=turn(y=90))
    s.disc((UP + 0.09, 0, 0), 0.1, 0.08, "night", r=0.02, rot=turn(y=90))
    for y in (-0.36, 0, 0.36):
        s.limb((UP, y, 0.5 - abs(y) * 0.45), (UP, y * 1.35, 0.64 - abs(y) * 0.4), 0.034, 0.024, "brass")


def hearthbread(m, s):
    s.ball((UP, 0, -0.16), (0.17, 0.54, 0.32), "wood")
    s.box((UP, 0, -0.42), (0.5, 1.3, 0.12), "wood", op="cut")
    for y in (-0.26, 0, 0.26):
        s.limb((UP + 0.14, y - 0.07, -0.2), (UP + 0.1, y + 0.07, 0.06), 0.05, 0.05, "cream", k=0.01)
    for y in (-0.24, 0.0, 0.24):
        s.tube([(UP, y, 0.24), (UP, y + 0.06, 0.34), (UP, y - 0.05, 0.44), (UP, y + 0.03, 0.56)], [0.028, 0.034, 0.03, 0.012], "sun", k=0.01)


def second_helping(m, s):
    s.lathe((0.06, 0, -0.1), [(0, -0.36), (0.22, -0.36), (0.24, -0.3), (0.46, -0.1), (0.54, 0.12), (0, 0.12)], "coral", r=0.015)
    s.box((-0.4, 0, 0), (0.8, 2, 2), "coral", op="cut")
    s.ball((0.12, -0.12, 0.08), (0.12, 0.24, 0.17), "cream")
    s.ball((0.12, 0.16, 0.06), (0.12, 0.22, 0.2), "gold_cloth")
    s.limb((0.16, 0.2, 0.08), (0.12, 0.42, 0.58), 0.034, 0.045, "wood_pale")
    s.ring((0.06, 0, -0.03), 0.53, 0.025, "cream")


def coin_purse(m, s):
    s.ball((UP, 0, -0.18), (0.17, 0.42, 0.36), "leather", k=0.05)
    s.limb((UP, 0, 0.0), (UP, 0, 0.22), 0.2, 0.12, "leather", k=0.12)
    for y, a in ((-0.2, 32), (0, 0), (0.2, -32)):
        s.limb((UP, y * 0.3, 0.24), (UP, y, 0.46), 0.07, 0.1, "leather", k=0.03)
    s.ring((UP, 0, 0.21), 0.13, 0.045, "sun")
    s.disc((UP + 0.15, 0, -0.18), 0.19, 0.07, "brass", r=0.02, rot=turn(y=90))
    s.box((UP + 0.19, 0, -0.18), (0.05, 0.06, 0.2), "brass_dark", r=0.02)


def stonebreaker(m, s):
    s.limb((UP + 0.05, -0.42, -0.46), (UP + 0.05, 0.2, 0.26), 0.05, 0.05, "wood")
    s.tube([(UP + 0.05, -0.16, 0.56), (UP + 0.05, 0.1, 0.44), (UP + 0.05, 0.3, 0.26), (UP + 0.05, 0.44, 0.0)], [0.012, 0.085, 0.085, 0.012], "steel", k=0.02)
    for y, z, w, a in ((0.36, -0.38, 0.3, 14), (0.02, -0.46, 0.22, -10), (0.56, -0.16, 0.14, 30)):
        s.box((UP - 0.02, y, z), (0.16, w, w * 0.8), "stone", r=0.02, rot=turn(x=a))


def night_watch(m, s):
    # An owl does not sleep.
    s.ball((UP, 0, -0.04), (0.14, 0.46, 0.46), "leather", k=0.04)
    for q in (-1, 1):
        s.limb((UP, 0.3 * q, 0.24), (UP, 0.44 * q, 0.56), 0.13, 0.015, "leather", k=0.06)
        s.disc((UP + 0.11, 0.2 * q, 0.08), 0.21, 0.08, "cream", r=0.02, rot=turn(y=90))
        s.disc((UP + 0.15, 0.19 * q, 0.08), 0.145, 0.08, "sun", r=0.02, rot=turn(y=90))
        s.disc((UP + 0.19, 0.17 * q, 0.08), 0.07, 0.07, "night", r=0.015, rot=turn(y=90))
    s.limb((UP + 0.18, 0, 0.0), (UP + 0.16, 0, -0.2), 0.075, 0.012, "brass")
    for y, z in ((-0.16, -0.3), (0, -0.34), (0.16, -0.3)):
        s.ball((UP + 0.09, y, z), (0.05, 0.07, 0.05), "cream")


def unbowed(m, s):
    # The wind bends the crown, not the trunk.
    s.tube([(UP, 0, -0.5), (UP, 0, -0.1), (UP, 0, 0.2)], [0.13, 0.08, 0.06], "wood", k=0.05)
    for q in (-1, 1):
        s.limb((UP, 0, -0.42), (UP, 0.34 * q, -0.54), 0.07, 0.025, "wood", k=0.05)
        s.limb((UP, 0, 0.0), (UP, 0.22 * q, 0.2), 0.045, 0.035, "wood", k=0.03)
    for y, z, r in ((-0.26, 0.2, 0.19), (0.0, 0.36, 0.25), (0.28, 0.24, 0.2), (0.44, 0.3, 0.09), (0.02, 0.18, 0.2)):
        s.ball((UP, y, z), (0.12, r, r * 0.9), "green", k=0.03)


def slow_bloom(m, s):
    s.tube([(UP, 0.02, -0.6), (UP, -0.03, -0.3), (UP, 0, 0.0)], 0.04, "green", k=0.02)
    for q in (-1, 1):
        s.tube([(UP, 0, -0.5), (UP, 0.22 * q, -0.34), (UP, 0.42 * q, -0.12)], [0.03, 0.1, 0.012], "green", k=0.03)
        s.tube([(UP, 0.0, 0.0), (UP, 0.24 * q, 0.16), (UP, 0.36 * q, 0.48)], [0.08, 0.13, 0.012], "coral", k=0.02)
    s.tube([(UP + 0.05, 0, -0.02), (UP + 0.08, 0, 0.22), (UP + 0.05, 0, 0.6)], [0.1, 0.17, 0.012], "coral", k=0.02)
    s.ball((UP + 0.04, 0, 0.0), 0.1, "green", k=0.04)
    m.touches.append(lambda c: c.brush(c.on("sign", "coral") * ramp(0.1, 0.5, c.p[:, 2]), "#ffd8c0", 0.7))


def deep_well(m, s):
    s.lathe((0.0, 0, -0.32), [(0, -0.22), (0.5, -0.22), (0.5, 0.08), (0.54, 0.1), (0.54, 0.2), (0, 0.2)], "stone", r=0.02)
    s.box((-0.4, 0, 0), (0.8, 2, 2), "stone", op="cut")
    s.at((0.14, 0, -0.08), turn(y=52))
    s.disc((0, 0, 0), 0.42, 0.1, "stone_dark", r=0.02)
    s.disc((0, 0, 0.03), 0.34, 0.08, "blue", r=0.02)
    s.ring((0, 0, 0.07), 0.19, 0.025, "glow_blue")
    s.at()
    s.ball((UP + 0.06, 0, 0.3), 0.15, "glow_blue")
    s.limb((UP + 0.06, 0, 0.34), (UP + 0.06, 0, 0.62), 0.13, 0.012, "glow_blue", k=0.04)


def fleet_foot(m, s):
    s.at((UP, 0.12, 0), turn(x=-24))
    s.ball((0, 0, -0.34), (0.1, 0.15, 0.17), "cream")
    s.limb((0, 0.02, -0.3), (0, 0, 0.12), 0.1, 0.15, "cream", k=0.05)
    s.ball((0, 0.0, 0.14), (0.1, 0.21, 0.17), "cream", k=0.04)
    for y, z, r in ((-0.16, 0.42, 0.085), (-0.03, 0.46, 0.066), (0.08, 0.43, 0.058), (0.17, 0.37, 0.05), (0.235, 0.29, 0.044)):
        s.ball((0, y, z), (0.09, r, r * 1.15), "cream")
    s.at()
    for y, z, long in ((-0.28, 0.22, 0.26), (-0.34, 0.0, 0.3), (-0.4, -0.22, 0.24)):
        s.limb((UP, y, z), (UP, y - long, z - long * 0.42), 0.042, 0.012, "glow_teal")


def thick_skin(m, s):
    # A tortoise carries its wall.
    s.ball((UP, 0, 0.42), (0.1, 0.13, 0.17), "green")
    for q in (-1, 1):
        s.ball((UP, 0.36 * q, 0.26), (0.09, 0.15, 0.12), "green", rot=turn(x=38 * q))
        s.ball((UP, 0.35 * q, -0.34), (0.09, 0.14, 0.12), "green", rot=turn(x=-38 * q))
    s.limb((UP, 0, -0.4), (UP, 0, -0.62), 0.07, 0.015, "green")
    s.ball((UP, 0, -0.04), (0.2, 0.4, 0.44), "wood")
    for i, a, d in around(6, 0.25):
        s.ball(d * 0.25 + (UP + 0.12, 0, -0.04), (0.07, 0.115, 0.115), "gold_cloth")
    s.ball((UP + 0.17, 0, -0.04), (0.07, 0.14, 0.14), "gold_cloth")


def last_word(m, s):
    # A letter that is already sealed.
    s.box((UP, 0, -0.02), (0.1, 0.98, 0.68), "paper", r=0.02)
    for q in (-1, 1):
        s.limb((UP + 0.05, 0.47 * q, 0.3), (UP + 0.07, 0.0, -0.06), 0.024, 0.024, "wood_dark")
        s.limb((UP + 0.05, 0.47 * q, -0.34), (UP + 0.05, 0.15 * q, -0.06), 0.014, 0.014, "wood_dark")
    s.disc((UP + 0.09, 0, -0.08), 0.21, 0.09, "red", r=0.035, rot=turn(y=90))
    s.ball((UP + 0.09, 0.14, -0.22), (0.045, 0.09, 0.09), "red", k=0.03)
    s.box((UP + 0.14, 0, -0.03), (0.05, 0.05, 0.17), "cream", r=0.015)
    s.ball((UP + 0.14, 0, -0.18), 0.036, "cream")


def tinker(m, s):
    s.disc((UP, -0.08, 0.06), 0.36, 0.13, "brass", r=0.015, rot=turn(y=90))
    for _, a, d in around(8, 0.5):
        s.box(d * 0.4 + (UP, -0.08, 0.06), (0.13, 0.17, 0.15), "brass", r=0.02, rot=turn(x=a))
    s.disc((UP, -0.08, 0.06), 0.15, 0.4, "night", op="cut", rot=turn(y=90))
    # The wrench has its own opinion.
    s.at((UP + 0.09, 0.2, -0.2), turn(x=45))
    s.limb((0, 0, -0.36), (0, 0, 0.3), 0.055, 0.055, "steel")
    s.ball((0, 0, 0.36), (0.075, 0.16, 0.15), "steel", k=0.02)
    s.box((0, 0, 0.47), (0.3, 0.12, 0.22), "steel_dark", op="cut")


MAJORS = (long_blade, struck_match, last_wall, open_hand, red_harvest, patient_eye)
MINORS = (
    hearthbread, second_helping, coin_purse, stonebreaker, night_watch, unbowed, slow_bloom, deep_well, fleet_foot, thick_skin, last_word,
    tinker,
)


def _oath(sign, major):
    return lambda m: sign(m, _coin(m, major))


ITEMS = {sign.__name__: _oath(sign, sign in MAJORS) for sign in MAJORS + MINORS}
