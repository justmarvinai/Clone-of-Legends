"""Round platforms on which champions begin and come home. Flat enough to walk over, the ornament is inlaid."""

import math

import numpy as np

from forge.drawing import Drawing
from forge.paint import noise, ramp
from .stone import piece

EDGE = 1.5
TOP = 0.055
SOFT = 0.004


def _floor(c):
    return Drawing(c, c.on("slab") & (c.n[:, 2] > 0.6), c.p[:, 0], c.p[:, 1], SOFT)


def _slab(name, stone):
    m = piece(name, 4.0, 1024)
    m.gradient = (0.86, 0.9)
    m.quality = 74
    m.ao_reach = 0.2
    slab = m.layer("slab", 1600, voxel=0.0175)
    slab.lathe((0, 0, 0), [(0, -0.05), (EDGE, -0.05), (EDGE, 0.03), (EDGE - 0.02, 0.0625), (1.385, 0.0625), (1.37, TOP), (0, TOP)], stone, r=0.004)
    m.sockets = {"middle": ("", (0, 0, TOP))}
    return m


def _pave(d, dark, bright):
    """Stones of the rim and quiet slabs below the ornament."""
    c = d.c
    across, _ = d.fan(40)
    c.brush(c.on("slab") * (d.r > 1.37) * ramp(0.055, 0.0, np.abs(np.abs(across) - math.pi / 40 * d.r) * 6), dark, 0.8)
    c.brush(d.where * ramp(0.5, 0.66, noise(c.p, 3.2, 3.2, 3, 4.0)), bright, 0.4)
    c.brush(d.where * ramp(0.46, 0.34, noise(c.p, 4, 4, 3, 14.0)), dark, 0.25)
    for r in (1.36, 1.087):
        d.fill(d.ring(r, 0.008), dark, 1.0)


def hearth_dawn():
    m = _slab("hearth_dawn", "stone")

    def decorate(c):
        d = _floor(c)
        c.brush(d.where, "#d9c59c", 0.7)
        _pave(d, "#9c8462", "#ead9b4")
        # Twelve hours, light and dark, and the joints between their slabs.
        across, hour = d.fan(12, 0.5)
        inner = d.r - 1.06
        d.fill(np.maximum(inner, np.where(hour % 2 == 0, -1, 1)), "#c3a573", 0.75)
        for r in (0.52, 0.8):
            d.fill(d.ring(r, 0.004), "#9c8462", 0.7)
        d.fill(np.maximum(inner, math.pi / 12 * d.r - np.abs(across) - 0.005), "#9c8462", 0.7)
        # A wreath of wheat runs around the dial.
        d.fill(np.abs(d.r - 1.22) - 0.115, "#b04a38", 0.85)
        for shift, lean in ((0.0, 1), (0.5, -1)):
            for row in (-1, 1):
                a, _ = d.fan(48, shift * 0.5 + (0.25 if row > 0 else 0))
                u, v = a, d.r - 1.22 - 0.04 * row
                u, v = u * 0.72 + v * 0.69 * row, -u * 0.69 * row + v * 0.72
                d.fill((np.hypot(u / 0.018, v / 0.047) - 1) * 0.018, "#f0c05a", 0.95, 0.45)
        d.fill(d.ring(1.22, 0.007), "#8d6125", 0.9, 0.4)
        for r in (1.335, 1.105):
            d.fill(d.ring(r, 0.011), "#dfa53b", 1.0, 0.6)
        # The sun: long rays of brass over short rays of coral.
        d.fill(d.rays(12, 0.24, 0.98, 0.115, 0.5), "#b04a38", 0.9)
        d.fill(d.rays(12, 0.24, 1.03, 0.125), "#7c5222", 0.9)
        d.fill(d.rays(12, 0.24, 1.0, 0.1), "#d39a38", 1.0, 0.5)
        half = d.rays(12, 0.24, 1.0, 0.1)
        side, _ = d.fan(12)
        d.fill(np.maximum(half, -side), "#a87428", 0.75)
        d.fill(d.r - 0.3, "#dfa53b", 1.0, 0.6)
        d.fill(d.r - 0.255, "#d8c092", 1.0, 0.0)
        # The way of the light, wound inwards to the middle.
        spiral = np.abs(((d.r / 0.062 - d.ang / math.tau) % 1) - 0.5) * 0.062 - 0.011
        d.light(np.maximum(spiral, np.maximum(d.r - 0.235, 0.02 - d.r)), "sun", "sun_deep", 0.007)
        d.light(d.ring(1.06, 0.007), "sun", "sun_deep")
        ticks, number = d.fan(12, 0.5)
        d.light(np.maximum(np.abs(ticks) - 0.007, np.abs(d.r - 0.93) - 0.085), "sun", "sun_deep")

    m.decorate = decorate
    return m


def hearth_dusk():
    m = _slab("hearth_dusk", "slate")

    def decorate(c):
        d = _floor(c)
        c.brush(d.where, "#7d87a8", 0.5)
        _pave(d, "#3c4362", "#a3adcc")
        d.fill(d.r - 1.06, "#3d3a68", 0.8)
        # Water rings on the night sky.
        wave = np.abs(((d.r + 0.012 * np.sin(d.ang * 9)) / 0.075) % 1 - 0.5) * 0.075
        d.fill(np.maximum(wave - 0.006, np.maximum(d.r - 1.03, 0.36 - d.r)), "#5e5c98", 0.7)
        # The moon in all its shapes, once around.
        d.fill(np.abs(d.r - 1.22) - 0.115, "#2f2d55", 0.95)
        across, phase = d.fan(16)
        up = d.r - 1.22
        disc = np.hypot(across, up) - 0.082
        d.fill(np.abs(disc) - 0.005, "#a3aec8", 0.9, 0.5)
        share = phase / 16
        # The shadow slides across: a growing moon, full, then shrinking.
        edge = np.cos(share * math.tau) * np.sqrt(np.maximum(0.082**2 - up**2, 0))
        lit = np.where(share < 0.5, edge - across, across + edge)
        d.fill(np.maximum(disc, lit), "#b9c3de", 1.0, 0.45)
        for r in (1.335, 1.105):
            d.fill(d.ring(r, 0.011), "#a3aec8", 1.0, 0.6)
        # A star of nine points drawn with one line.
        lines = np.full(len(d.r), 1.0)
        for i in range(9):
            a = math.tau * i / 9 + math.pi / 2
            lines = np.minimum(lines, np.abs(d.u * math.cos(a) + d.v * math.sin(a) - 1.02 * math.cos(math.pi * 3 / 9)))
        star = np.maximum(lines, d.r - 1.03)
        d.fill(star - 0.019, "#23214a", 0.9)
        d.fill(star - 0.011, "#97a2c2", 1.0, 0.5)
        # The crescent in the middle, and small lights between the lines.
        d.fill(d.r - 0.4, "#23214a", 0.9)
        d.fill(d.ring(0.39, 0.012), "#a3aec8", 1.0, 0.6)
        moon = np.maximum(np.hypot(d.u, d.v) - 0.31, 0.25 - np.hypot(d.u - 0.13, d.v - 0.07))
        d.fill(moon - 0.012, "#8590b0", 0.9, 0.5)
        d.fill(moon, "#c3cce4", 1.0, 0.45)
        across, _ = d.fan(9, 0.75)
        for r, size in ((0.62, 0.02), (0.93, 0.026)):
            spot = np.hypot(across, d.r - r)
            d.light(spot - size, "teal", "teal", 0.01)
        d.light(np.hypot(d.u - 0.14, d.v - 0.08) - 0.045, "teal", "teal", 0.012)
        d.light(d.ring(1.06, 0.007), "glass", "glass_deep")

    m.decorate = decorate
    return m
