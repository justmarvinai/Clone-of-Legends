"""Things that champions put on the ground: lanterns, a kettle, an umbrella, a folding screen and a door."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from forge.shapes import turn
from .stone import light, piece


def _around(count, shift=0.0):
    for i in range(count):
        a = math.tau * (i + shift) / count
        yield i, math.degrees(a), np.array([math.cos(a), math.sin(a), 0])


def lantern(dusk):
    """The ward. A stick somebody pushed into the ground in a hurry, and a light that is looked after."""
    m = piece("lantern_dusk" if dusk else "lantern_dawn", 1.0, 256)
    m.gradient = (0.9, 1.1)
    metal, metal_dark, glow, cloth = ("silver", "silver_dark", "teal", "violet") if dusk else ("brass", "brass_dark", "sun", "coral")
    m.sockets = {"light": ("", (0, 0, 1.18))}
    stick = m.layer("stick", 230, voxel=0.0185)
    stick.tube([(0.0, 0, -0.05), (0.05, 0.02, 0.4), (-0.02, 0, 0.75), (0, 0, 0.98)], [0.04, 0.05, 0.045, 0.055], "wood_dusk_dark" if dusk else "wood_dark", k=0.02)
    for _, _, d in _around(3, 0.2):
        stick.limb((0.01, 0, 0.12), d * 0.17 + (0, 0, -0.02), 0.035, 0.024, "wood_dusk" if dusk else "wood", k=0.02)
    head = m.layer("head", 440, voxel=0.018)
    head.lathe((0, 0, 0), [(0, 0.95), (0.08, 0.95), (0.17, 1.01), (0.17, 1.05), (0, 1.05)], metal, r=0.008)
    if dusk:
        head.lathe((0, 0, 0), [(0, 1.36), (0.175, 1.35), (0.155, 1.39), (0.06, 1.43), (0.03, 1.5), (0, 1.52)], metal, r=0.008)
    else:
        head.lathe((0, 0, 0), [(0, 1.36), (0.18, 1.34), (0.17, 1.38), (0.1, 1.43), (0.06, 1.47), (0, 1.48)], metal, r=0.008)
        head.ball((0, 0, 1.49), 0.035, metal_dark)
    for _, _, d in _around(4, 0.5):
        head.tube([d * 0.14 + (0, 0, 1.03), d * 0.2 + (0, 0, 1.19), d * 0.14 + (0, 0, 1.36)], 0.019, metal_dark)
    bulb = m.layer("bulb", 110, voxel=0.024, hidden=False)
    bulb.ball((0, 0, 1.19), (0.175, 0.175, 0.17), glow)
    flag = m.layer("ribbon", 80, voxel=0.018)
    flag.prism((0.17, 0, 0.83), [(-0.15, -0.055), (0.12, -0.075), (0.06, 0), (0.12, 0.075), (-0.15, 0.055)], 0.032, cloth, r=0.008, rot=turn(x=90, y=14))
    return m


def snuffer():
    """A bell without a voice. Every lantern near it goes out."""
    m = piece("snuffer", 1.0, 256)
    m.gradient = (0.9, 1.1)
    m.sockets = {"bell": ("", (0, 0, 0.4))}
    legs = m.layer("legs", 330, voxel=0.0185)
    for _, _, d in _around(3, 0.5):
        legs.tube([d * 0.4 + (0, 0, 0), d * 0.33 + (0, 0, 0.45), d * 0.03 + (0, 0, 0.93)], [0.03, 0.036, 0.03], "wood_dusk_dark", k=0.012)
        legs.ball(d * 0.4 + (0, 0, 0.02), 0.04, "iron")
    legs.ring((0, 0, 0.93), 0.05, 0.026, "brass", tall=1.6)
    bell = m.layer("bell", 540, voxel=0.0175)
    bell.lathe((0, 0, 0), [(0, 0.3), (0.2, 0.3), (0.27, 0.22), (0.285, 0.24), (0.21, 0.38), (0.17, 0.55), (0.115, 0.68), (0.03, 0.74), (0, 0.74)], "iron", r=0.01)
    bell.ring((0, 0, 0.245), 0.272, 0.022, "brass")
    bell.ring((0, 0, 0.79), 0.045, 0.016, "brass", rot=turn(x=90))

    def decorate(c):
        # Three closed eyes around the bell.
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        d = Drawing(c, c.on("bell", "iron"), ((ang / math.tau * 3 + 0.5) % 1 - 0.5) * math.tau / 3 * 0.2, c.p[:, 2] - 0.45)
        lid = d.v + 0.02 - d.u**2 * 5
        d.fill(np.maximum(np.abs(lid) - 0.011, np.abs(d.u) - 0.09), "#d8d2f0", 0.95)
        for x in (-0.06, -0.022, 0.022, 0.06):
            d.fill(d.segment(x, x * x * 5 - 0.02, x * 1.35, x * x * 5 - 0.065, 0.007), "#d8d2f0", 0.95)

    m.decorate = decorate
    return m


def kettle():
    """The Pilgrim's Kettle: always hot, always enough for four."""
    m = piece("kettle", 1.0, 256)
    m.gradient = (0.88, 1.1)
    m.sockets = {"steam": ("", (0.46, 0, 0.74)), "light": ("", (0, 0, 0.12))}
    pot = m.layer("pot", 760, voxel=0.0185)
    pot.lathe((0, 0, 0), [(0, 0.2), (0.24, 0.21), (0.36, 0.34), (0.35, 0.5), (0.24, 0.64), (0.17, 0.67), (0, 0.67)], "copper", r=0.012)
    pot.tube([(0.28, 0, 0.36), (0.42, 0, 0.44), (0.42, 0, 0.6), (0.5, 0, 0.72)], [0.075, 0.056, 0.042, 0.036], "copper", k=0.03)
    pot.ring((0, 0, 0.415), 0.362, 0.016, "brass")
    pot.lathe((0, 0, 0), [(0, 0.66), (0.19, 0.66), (0.18, 0.7), (0.07, 0.75), (0, 0.76)], "brass", r=0.01)
    pot.ball((0, 0, 0.79), 0.045, "wood_dark")
    bow = m.layer("bow", 230, voxel=0.0185)
    bow.tube([(-0.02, -0.25, 0.6), (-0.02, -0.28, 0.78), (-0.02, -0.17, 0.94), (-0.02, 0, 0.98), (-0.02, 0.17, 0.94), (-0.02, 0.28, 0.78), (-0.02, 0.25, 0.6)], [0.022, 0.022, 0.024, 0.036, 0.024, 0.022, 0.022], "wood_dark", k=0.012)
    fire = m.layer("fire", 460, voxel=0.0185)
    for i, deg, d in _around(5, 0.3):
        fire.limb(d * 0.36 + (0, 0, 0.05), d * 0.06 + (0, 0, 0.1), 0.05, 0.042, "wood_dark")
    for _, deg, d in _around(5, 0.8):
        fire.limb(d * 0.2 + (0, 0, 0.05), d * 0.37 + (0, 0, 0.3), 0.06, 0.01, "ember")
    for i, deg, d in _around(7, 0.1):
        fire.ball(d * 0.4 + (0, 0, 0.03), (0.075, 0.065, 0.055), "stone_dark", rot=turn(z=deg))
    fire.disc((0, 0, 0.03), 0.2, 0.05, "ember", r=0.02)

    def decorate(c):
        copper = c.on("pot", "copper")
        c.brush(copper * ramp(0.36, 0.2, c.p[:, 2]), "#3d2c2a", 0.8, shine=0.15)
        c.brush(copper * ramp(0.53, 0.64, noise(c.p, 6, 6, 6, 4.0)), "#e39a62", 0.6)
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        wave = np.abs(c.p[:, 2] - 0.52 - 0.022 * np.sin(ang * 10))
        c.brush(copper * ramp(0.014, 0.007, wave), "#f2d9a6", 0.9)

    m.decorate = decorate
    return m


def umbrella():
    """The Shared Umbrella, opened over a whole group. Gaps between the panels let the players see who stands below."""
    m = piece("umbrella", 3.2, 512)
    m.quality = 78
    m.gradient = (0.9, 1.05)
    m.sockets = {"top": ("", (0, 0, 1.0))}
    canopy = m.layer("canopy", 690, voxel=0.0165)
    canopy.lathe((0, 0, 0), [(0.3, 0.955), (0.62, 0.905), (0.99, 0.79), (0.985, 0.765), (0.6, 0.882), (0.3, 0.932)], "sail", r=0.004)
    for i, deg, d in _around(8, 0.5):
        canopy.prism((0, 0, 0.85), [(0.2, -0.03), (0.4, -0.055), (0.86, -0.13), (0.86, 0.13), (0.4, 0.055), (0.2, 0.03)], 0.5, "sail", op="cut", r=0.002, rot=turn(z=deg))
    frame = m.layer("frame", 560, voxel=0.0165)
    for i, deg, d in _around(8):
        frame.limb(d * 0.05 + (0, 0, 0.965), d * 1.0 + (0, 0, 0.768), 0.016, 0.013, "brass_dark")
        frame.ball(d * 1.0 + (0, 0, 0.768), 0.022, "brass")
        frame.limb((0, 0, 0.72), d * 0.5 + (0, 0, 0.88), 0.011, 0.011, "wood_dark")
    frame.disc((0, 0, 0.72), 0.045, 0.05, "brass", r=0.01)
    frame.ball((0, 0, 0.985), 0.05, "brass")
    frame.limb((0, 0, 0.98), (0, 0, 1.06), 0.02, 0.006, "brass")
    pole = m.layer("pole", 100, voxel=0.0165)
    pole.limb((0, 0, 0), (0, 0, 0.96), 0.022, 0.02, "wood")
    pole.limb((0, 0, -0.02), (0, 0, 0.1), 0.012, 0.03, "brass")

    def decorate(c):
        r = np.hypot(c.p[:, 0], c.p[:, 1])
        cloth = c.on("canopy")
        c.brush(cloth * ramp(0.012, 0.004, np.abs(r - 0.9) - 0.035), "#3f9a92", 0.95)
        c.brush(cloth * ramp(0.006, 0.002, np.abs(r - 0.84) - 0.006), "#3f9a92", 0.9)
        c.brush(cloth * ramp(0.01, 0.004, r - 0.4), "#3f9a92", 0.95)
        # A drop on every panel.
        a = (np.arctan2(c.p[:, 1], c.p[:, 0]) / math.tau * 8 + 0.5) % 1 - 0.5
        side = a / 8 * math.tau * r
        drop = np.hypot(side, np.minimum(r - 0.6, 0) * 0.5 + np.maximum(r - 0.6, 0)) - 0.055
        c.brush(cloth * ramp(0.006, -0.002, drop), "#3f9a92", 0.9)

    m.decorate = decorate
    return m


def screen():
    """The Folding Screen. Four panels, one picture: the day on one side, the night on the other."""
    m = piece("screen", 1.9, 512)
    m.quality = 72
    m.gradient = (0.92, 1.06)
    m.footprint = None
    wide, lean = 0.325, 20
    paper = m.layer("paper", 200, voxel=0.0165, density=1.6)
    frame = m.layer("frame", 760, voxel=0.0165, density=0.7)
    step = wide * math.cos(math.radians(lean))
    for i in range(4):
        q = 1 if i % 2 == 0 else -1
        spot = (0, (i - 1.5) * step, 0.51)
        for layer in (paper, frame):
            layer.at(spot, turn(z=lean * q))
        paper.box((0, 0, 0), (0.024, wide - 0.05, 0.86), "sail", r=0.004)
        for s in (-1, 1):
            frame.box((0, s * (wide / 2 - 0.018), 0), (0.045, 0.036, 0.98), "wood_dark", r=0.01)
            frame.box((0, 0, s * 0.44), (0.042, wide - 0.03, 0.05), "wood_dark", r=0.01)
            frame.box((0, s * (wide / 2 - 0.018), 0.475), (0.056, 0.05, 0.05), "brass", r=0.01)
            frame.box((0, s * (wide / 2 - 0.018), -0.475), (0.056, 0.05, 0.05), "brass", r=0.01)
    paper.at()
    frame.at()

    def decorate(c):
        d = Drawing(c, c.on("paper"), c.p[:, 1], c.p[:, 2])
        d.fill(d.v - 0.0, "#f0dcae", 1.0)
        c.brush(d.where * ramp(0.35, 0.95, d.v), "#e98a5a", 0.75)
        c.brush(d.where * ramp(0.1, 0.62, d.u), "#4b4a8c", 0.85)
        d.fill(d.circle(-0.27, 0.68, 0.135), "#fff0c4", 1.0)
        for r in (0.17, 0.205):
            d.line(d.circle(-0.27, 0.68, r), 0.006, "#fff0c4", 0.8)
        moon = np.maximum(d.circle(0.33, 0.74, 0.1), -d.circle(0.37, 0.765, 0.085))
        d.fill(moon, "#e9ecfa", 1.0)
        for x, y in ((0.2, 0.86), (0.48, 0.62), (0.52, 0.84), (0.18, 0.68)):
            d.fill(d.circle(x, y, 0.009), "#e9ecfa", 1.0)
        for i, (height, wave, color) in enumerate(((0.44, 6, "#8c7a9a"), (0.34, 9, "#5f7f86"), (0.22, 7, "#35586a"))):
            d.fill(d.v - height - 0.045 * np.sin(d.u * wave + i * 2.1) - 0.02 * np.sin(d.u * 23 + i), color, 1.0)
        # Reeds in front, bent by the same wind.
        for i in range(17):
            x = -0.6 + i * 0.075 + 0.02 * math.sin(i * 5)
            tall = 0.2 + 0.09 * math.sin(i * 2.7)
            d.fill(d.path([(x, 0.07), (x + 0.015, tall), (x + 0.05, tall + 0.1)], [0.007, 0.006, 0.002]), "#1e2f42", 1.0)

    m.decorate = decorate
    return m


def door():
    """The Waygate: the frame stands alone in the field, and behind the open leaf it is bright."""
    m = piece("door", 2.3, 512)
    m.quality = 78
    m.gradient = (0.9, 1.1)
    m.sockets = {"light": ("", (0, 0, 0.6)), "sill": ("", (0.3, 0, 0.09))}
    stone = m.layer("sill", 200, voxel=0.0185)
    stone.box((0.02, 0, 0.03), (0.5, 0.98, 0.09), "stone", r=0.02)
    stone.box((0.02, 0, 0.095), (0.34, 0.86, 0.06), "stone", r=0.018)
    wood = m.layer("frame", 520, voxel=0.0165)
    for q in (-1, 1):
        wood.box((0, 0.36 * q, 0.58), (0.15, 0.12, 1.0), "wood_dark", r=0.018, rot=turn(x=1.5 * q))
    wood.box((0, 0, 1.1), (0.18, 0.94, 0.11), "wood_dark", r=0.02)
    # A narrow roof keeps the rain from a threshold that is nowhere.
    for q in (-1, 1):
        wood.box((0.075 * q, 0, 1.2), (0.2, 1.06, 0.035), "red", r=0.01, rot=turn(y=34 * q))
    wood.limb((0, -0.54, 1.265), (0, 0.54, 1.265), 0.026, 0.026, "wood")
    leaf = m.layer("leaf", 300, voxel=0.0165)
    leaf.at((0.06, 0.31, 0), turn(z=22))
    leaf.box((0.28, 0, 0.585), (0.56, 0.045, 0.9), "wood", r=0.01)
    for z in (0.3, 0.87):
        leaf.box((0.24, 0, z), (0.46, 0.065, 0.05), "iron", r=0.01)
    leaf.ball((0.5, -0.045, 0.56), 0.03, "brass")
    leaf.ball((0.5, 0.045, 0.56), 0.03, "brass")
    leaf.at()
    glow = m.layer("beyond", 90, voxel=0.0185, hidden=False, density=1.4)
    glow.box((0, 0, 0.58), (0.03, 0.64, 0.98), "sun", r=0.004)
    lamp = m.layer("lamp", 260, voxel=0.0165)
    lamp.tube([(0.08, -0.36, 1.02), (0.2, -0.36, 1.06), (0.23, -0.36, 1.0)], 0.013, "iron")
    lamp.cone((0.23, -0.36, 0.975), 0.04, 0.06, 0.02, "brass", r=0.006)
    lamp.ball((0.23, -0.36, 0.92), (0.05, 0.05, 0.058), "ember")
    lamp.disc((0.23, -0.36, 0.872), 0.04, 0.03, "brass", r=0.008)

    def decorate(c):
        planks = np.maximum(c.on("frame", "wood_dark"), c.on("leaf", "wood"))
        c.brush(planks * ramp(0.52, 0.64, noise(c.p, 24, 24, 4, 3.0)), "#b9824c", 0.45)
        c.brush(planks * ramp(0.46, 0.34, noise(c.p, 24, 24, 4, 9.0)), "#4a2d19", 0.5)
        out = np.hypot(c.p[:, 0] - 0.06, c.p[:, 1] - 0.31)
        c.brush(c.on("leaf", "wood") * ramp(0.008, 0.003, np.abs((out / 0.112) % 1 - 0.5) * 0.112), "#3f2616", 0.8)
        roof = c.on("frame", "red")
        c.brush(roof * ramp(0.01, 0.004, np.abs((c.p[:, 1] / 0.09) % 1 - 0.5) * 0.09), "#6d1f22", 0.8)
        # The light behind the door turns slowly.
        y, z = c.p[:, 1], (c.p[:, 2] - 0.58) * 0.7
        r, a = np.hypot(y, z), np.arctan2(z, y)
        beyond = c.on("beyond")
        turned = np.sin(a * 3 + r * 24)
        light(c, beyond * ramp(-0.3, 0.2, turned) * ramp(0.03, 0.08, r), "sun_deep")
        light(c, beyond * ramp(0.3, 0.7, turned) * ramp(0.05, 0.12, r), "sun_low")

    m.decorate = decorate
    return m
