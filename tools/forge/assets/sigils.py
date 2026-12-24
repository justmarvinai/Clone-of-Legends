"""The six signs of the Colossus: flat stones with a carved sign that shines. They lie on the ground, up is +y."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from .stone import circle, piece

# Colour of the light and of its edge.
SIGILS = {
    "flint": ("ember", "ember_deep"),
    "bark": ("green_light", "green_deep"),
    "gale": ("white_light", "sky_deep"),
    "brook": ("blue_light", "blue_deep"),
    "bell": ("sun", "sun_deep"),
    "lens": ("glass", "glass_deep"),
}


def _sign(d, name):
    """Distance to the carved sign, about one unit wide."""
    if name == "flint":
        # Two stones strike, a spark jumps up between them.
        left = d.polygon([(-0.58, -0.42), (-0.12, -0.5), (-0.04, -0.2), (-0.34, 0.02), (-0.62, -0.1)])
        right = d.polygon([(0.58, -0.42), (0.12, -0.5), (0.04, -0.2), (0.34, 0.02), (0.62, -0.1)])
        spark = np.full(len(d.u), 9.0)
        for angle, far in ((90, 0.62), (38, 0.42), (142, 0.42), (64, 0.34), (116, 0.34)):
            a = math.radians(angle)
            spark = np.minimum(spark, d.path([(0.1 * math.cos(a), 0.05 + 0.1 * math.sin(a)), (far * math.cos(a), 0.05 + far * math.sin(a))], [0.05, 0.008]))
        return np.minimum(np.minimum(np.abs(left + 0.03) - 0.03, np.abs(right + 0.03) - 0.03), spark)
    if name == "bark":
        # Rings of a trunk, open to one side like a cut log.
        wobble = 0.03 * np.sin(d.ang * 3 + 0.7) + 0.012 * np.sin(d.ang * 5)
        out = np.abs(np.abs(d.r + wobble - 0.35) - 0.12) - 0.032
        out = np.minimum(out, np.abs(d.r + wobble * 1.4 - 0.64) - 0.045)
        out = np.minimum(out, d.r - 0.075)
        return np.maximum(out, -d.path([(0.1, 0.02), (0.42, 0.1), (0.8, 0.16)], [0.012, 0.03, 0.05]))
    if name == "gale":
        out = np.full(len(d.u), 9.0)
        # Three gusts that curl up at their ends.
        for y, x, r, q in ((0.22, 0.24, 0.2, 1), (-0.05, 0.42, 0.15, 1), (-0.27, 0.08, 0.17, -1)):
            curl = [(-0.66 + 0.1 * abs(y), y), (x, y)]
            for i in range(1, 13):
                a = math.radians(-90 + i * 23)
                rr = r * (1 - i * 0.035)
                curl.append((x + rr * math.cos(a), y + q * (r + rr * math.sin(a))))
            out = np.minimum(out, d.path(curl, [0.012] + [0.05] * 8 + [0.045 - 0.006 * i for i in range(5)]))
        return out
    if name == "brook":
        out = np.full(len(d.u), 9.0)
        for i, y in enumerate((0.3, 0.02, -0.26)):
            wide = 0.62 - 0.1 * abs(i - 1)
            wave = [(-wide + wide * 2 * t / 20, y + 0.085 * math.sin(t / 20 * math.tau * 1.5 + i * 0.9)) for t in range(21)]
            out = np.minimum(out, d.path(wave, [0.052 * math.sin(math.pi * (0.12 + 0.76 * t / 20)) for t in range(21)]))
        return np.minimum(out, np.hypot(d.u - 0.12, np.where(d.v > 0.58, (d.v - 0.58) * 0.55, d.v - 0.58)) - 0.08)
    if name == "bell":
        half = np.interp(d.v, [-0.36, -0.3, -0.12, 0.2, 0.36, 0.46], [0.5, 0.44, 0.33, 0.27, 0.18, 0.0])
        body = np.maximum((np.abs(d.u) - half) * 0.85, np.maximum(-0.36 - d.v, d.v - 0.46))
        out = np.abs(body + 0.03) - 0.034
        out = np.minimum(out, d.circle(0, -0.46, 0.075))
        out = np.minimum(out, np.abs(d.circle(0, 0.55, 0.075)) - 0.025)
        for q in (-1, 1):
            arc = np.abs(np.hypot(d.u, d.v + 0.1) - 0.68) - 0.026
            out = np.minimum(out, np.maximum(arc, np.abs(np.arctan2(d.v + 0.1, d.u * q)) - 0.42))
        return out
    # The lens: an eye that is a glass, with its lashes as rays.
    lid = np.abs(d.v) - 0.36 * np.maximum(1 - (d.u / 0.66) ** 2, 0)
    lid = np.where(np.abs(d.u) < 0.66, lid, 0.3)
    out = np.abs(lid + 0.02) - 0.034
    out = np.minimum(out, np.abs(d.r - 0.2) - 0.032)
    out = np.minimum(out, d.r - 0.07)
    for angle in (40, 65, 90, 115, 140):
        a = math.radians(angle)
        out = np.minimum(out, d.segment(0.52 * math.cos(a), 0.12 + 0.4 * math.sin(a), 0.66 * math.cos(a), 0.12 + 0.56 * math.sin(a), 0.026))
    return out


def disc(name):
    m = piece(f"disc_{name}", 0.6, 256)
    m.gradient = (0.9, 1.05)
    m.quality = 80
    m.palette.update({"ember_deep": ("#d8401c", 1.0), "green_deep": ("#4a9a2c", 1.0), "sky_deep": ("#58a8d8", 1.0)})
    m.names = list(m.palette)
    glow, deep = SIGILS[name]
    body = m.layer("stone", 420, voxel=0.024)
    body.lathe((0, 0, 0), [(0, 0), (0.86, 0), (0.99, 0.09), (0.99, 0.17), (0.92, 0.23), (0.84, 0.23), (0.8, 0.19), (0, 0.19)], "stone_dark", r=0.012)
    for i, (x, y) in enumerate(circle(1.02, 5, 0.3)):
        body.ball((x, y, 0.2), 0.05 + 0.03 * (i % 2), "stone_dark", op="cut")
    body.rough(0.012, 6)

    def decorate(c):
        d = Drawing(c, c.on("stone") & (c.n[:, 2] > 0.5), c.p[:, 0], c.p[:, 1], 0.012)
        c.brush(c.on("stone"), "#cdbd9f", 0.45)
        c.brush(c.on("stone") * ramp(0.5, 0.64, noise(c.p, 4, 4, 4, 2.0)), "#e8dabb", 0.5)
        c.brush(c.on("stone") * ramp(0.46, 0.34, noise(c.p, 5, 5, 5, 12.0)), "#7d6d5a", 0.55)
        sign = _sign(d, name)
        # Dark hollow, then the light in its ground.
        d.fill(sign - 0.045, "#4a3d38", 0.9)
        d.light(sign, glow, deep, 0.03)
        d.line(d.r - 0.81, 0.016, "#4a3d38", 0.8)

    m.decorate = decorate
    m.sockets = {"light": ("", (0, 0, 0.25))}
    return m
