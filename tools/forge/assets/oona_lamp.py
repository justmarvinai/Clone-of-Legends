"""The lamp that Oona leaves behind: a crooked street lamp of her size, tied up with wool, a light that is glad to see you."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.shapes import turn

from .stone import piece


def _around(count, shift=0.0):
    for i in range(count):
        a = math.tau * (i + shift) / count
        yield math.degrees(a), np.array([math.cos(a), math.sin(a), 0])


def build():
    m = piece("oona_lamp", 1.0, 256)
    m.gradient = (0.88, 1.1)
    m.sockets = {"light": ("", (0, 0, 1.86)), "top": ("", (0, 0, 2.2))}
    foot = m.layer("foot", 260, voxel=0.0195)
    foot.lathe((0, 0, 0), [(0, 0), (0.27, 0), (0.28, 0.07), (0.17, 0.12), (0.12, 0.22), (0.075, 0.3), (0, 0.3)], "iron", r=0.01)
    for deg, d in _around(4, 0.5):
        foot.limb(d * 0.12 + (0, 0, 0.16), d * 0.33 + (0, 0, 0.02), 0.045, 0.036, "iron", k=0.02)
    post = m.layer("post", 330, voxel=0.0185)
    post.tube([(0, 0, 0.24), (0.035, 0.012, 0.7), (-0.02, -0.01, 1.15), (0, 0, 1.58)], [0.055, 0.05, 0.046, 0.05], "iron", k=0.02)
    for z, r in ((0.42, 0.072), (1.5, 0.068)):
        post.ring((0.012, 0, z), r, 0.02, "brass")
    # A hook to each side for the garlands.
    for y in (-1, 1):
        post.tube([(0, 0, 1.36), (0, 0.17 * y, 1.4), (0, 0.27 * y, 1.5), (0, 0.23 * y, 1.6)], [0.026, 0.025, 0.022, 0.018], "iron", k=0.012)
    scarf = m.layer("scarf", 230, voxel=0.0185)
    for i, z in enumerate((0.86, 0.95, 1.04)):
        scarf.ring((0.008 - 0.012 * i, 0, z), 0.066, 0.038, "red" if i % 2 else "violet", rot=turn(x=7 - 7 * i))
    scarf.prism((0.085, 0.02, 0.74), [(-0.17, -0.05), (0.13, -0.036), (0.13, 0.036), (-0.17, 0.05)], 0.034, "red", r=0.008, rot=turn(x=90, y=80))
    head = m.layer("head", 560, voxel=0.0175)
    head.lathe((0, 0, 0), [(0, 1.56), (0.09, 1.56), (0.17, 1.63), (0.17, 1.67), (0, 1.67)], "brass", r=0.008)
    head.lathe((0, 0, 0), [(0, 2.05), (0.25, 2.02), (0.245, 2.06), (0.13, 2.14), (0.075, 2.22), (0.03, 2.24), (0, 2.24)], "brass", r=0.008)
    head.ball((0, 0, 2.27), 0.042, "brass_dark")
    for deg, d in _around(5, 0.5):
        head.limb(d * 0.15 + (0, 0, 1.65), d * 0.215 + (0, 0, 2.04), 0.018, 0.018, "brass_dark")
    glass = m.layer("glass", 150, voxel=0.022, hidden=False)
    glass.lathe((0, 0, 0), [(0, 1.66), (0.12, 1.66), (0.18, 2.03), (0, 2.03)], "ember", r=0.02)

    def decorate(c):
        c.brush(c.on("glass") * ramp(0.12, 0.02, np.abs(c.p[:, 2] - 1.82)), "#ffd27a", 0.8, shine=1.0)
        wool = c.on("scarf")
        c.brush(wool * ramp(0.2, 0.05, np.abs((np.arctan2(c.p[:, 1], c.p[:, 0]) / math.tau * 14 + c.p[:, 2] * 9) % 1 - 0.5)), "#5e2447", 0.45)
        c.brush(c.on("post", "iron") * ramp(0.55, 0.7, noise(c.p, 14, 14, 5, 2.0)), "#8a5a3c", 0.35)

    m.decorate = decorate
    return m
