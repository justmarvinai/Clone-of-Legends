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
    "copper": ("#c26a3c", 0.55),
    "bone": ("#e4d9c0", 0.0),
    "soot": ("#4a3f3c", 0.0),
    "glass_dead": ("#4d3f7a", 0.35),
    "sun_dead": ("#8a6a3c", 0.35),
    "ember": ("#ff7a35", 1.0),
    "sun_deep": ("#ea8a2c", 1.0),
    "sun_low": ("#9c420e", 1.0),
    "glass_deep": ("#6236d0", 1.0),
    "wood_dusk": ("#6d6487", 0.0),
    "green_light": ("#a4e05c", 1.0),
    "blue_light": ("#58b4ff", 1.0),
    "blue_deep": ("#2a68d8", 1.0),
    "white_light": ("#e6f2ff", 1.0),
    "wood_dusk_dark": ("#3f3a58", 0.0),
    "leather": ("#8a4f2e", 0.12),
    "green": ("#4f8a6a", 0.2),
    "blue": ("#3f6ea8", 0.2),
    "red": ("#b23a34", 0.15),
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


def light(c, mask, color):
    """Paints with light, 0 to 1 per texel. Glow takes its colour from the palette, so the texel changes its material."""
    mask = np.asarray(mask, np.float32)
    c.brush(mask, c.model.palette[color][0], 1.0, shine=1.0)
    c.tint[mask > 0.8] = c.model.color(color)


def bricks(c, mask, along, course, width, dark="#8f7c62", light="#efe2c6", joint=0.011):
    """Masonry on a straight wall. `along` runs along the wall, `width` is the length of one stone."""
    row = np.floor(c.p[:, 2] / course)
    cell = along / width + (row % 2) * 0.5
    u, v = cell % 1, (c.p[:, 2] / course) % 1
    gap = np.minimum(np.minimum(u, 1 - u) * width, np.minimum(v, 1 - v) * course)
    pick = np.sin(np.floor(cell) * 12.9 + row * 78.2) * 43758.5
    pick = pick - np.floor(pick)
    side = mask * (np.abs(c.n[:, 2]) < 0.6)
    c.brush(side * ramp(0.55, 1.0, pick), light, 0.45)
    c.brush(side * ramp(0.35, 0.0, pick), dark, 0.4)
    c.brush(side * ramp(joint, joint * 0.36, gap), dark, 0.85)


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
