"""Colours and helpers shared by all pieces of the world."""

import math

import numpy as np

from forge.paint import ramp
from forge.shapes import Model

STONE = {
    "stone": ("#d9c8a6", 0.0),
    "stone_dark": ("#a08c70", 0.0),
    "slate": ("#6b7391", 0.05),
    "slate_dark": ("#434a66", 0.05),
    "brass": ("#dfa53b", 0.6),
    "brass_dark": ("#8d6125", 0.5),
    "silver": ("#a3aec8", 0.6),
    "silver_dark": ("#6a7590", 0.5),
    "sail": ("#f5e6c6", 0.0),
    "coral": ("#dd5c40", 0.0),
    "violet": ("#6f4cb8", 0.0),
    "sun": ("#ffb648", 1.0),
    "glass": ("#a173ff", 1.0),
    "teal": ("#6ff0dc", 1.0),
    "wood": ("#9a6236", 0.0),
    "wood_dark": ("#5f3a20", 0.0),
    "iron": ("#555b6c", 0.45),
    "straw": ("#dcb258", 0.0),
    "moss": ("#8c9a4a", 0.0),
    "bark": ("#7d5a41", 0.0),
    "bark_dusk": ("#57506e", 0.0),
    "leaf": ("#e2a93c", 0.0),
    "leaf_dusk": ("#7a5fae", 0.0),
}


def piece(name, scale=1.0, texture=512):
    m = Model(name, STONE, texture=texture)
    m.scale = scale
    m.kind = "world"
    m.ao_reach = 0.5
    m.gradient = (0.74, 1.1)
    m.extent = 1.6
    return m


def circle(radius, count=12, shift=0.0):
    return [(radius * math.cos(math.tau * (i + shift) / count), radius * math.sin(math.tau * (i + shift) / count)) for i in range(count)]


def masonry(c, mask, course, width, dark="#8f7c62", light="#efe2c6"):
    """Joints and single lighter or darker stones on round or flat walls."""
    ang = np.arctan2(c.p[:, 1], c.p[:, 0])
    row = np.floor(c.p[:, 2] / course)
    cell = ang / math.tau * width + (row % 2) * 0.5 + np.sin(row * 7.1) * 0.13
    u, v = cell % 1, (c.p[:, 2] / course) % 1
    joint = np.minimum(np.minimum(u, 1 - u) * math.tau * 0.25 / width, np.minimum(v, 1 - v) * course)
    pick = np.sin(np.floor(cell) * 12.9 + row * 78.2) * 43758.5
    pick = pick - np.floor(pick)
    side = np.abs(c.n[:, 2]) < 0.6
    c.brush(mask * side * ramp(0.55, 1.0, pick), light, 0.45)
    c.brush(mask * side * ramp(0.35, 0.0, pick), dark, 0.4)
    c.brush(mask * side * ramp(0.011, 0.004, joint), dark, 0.85)
