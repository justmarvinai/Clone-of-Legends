"""Colossus: the dry river stood up. Signature shape: a walking stone gate, a slab across the shoulders and a small head below it."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.rig import Skeleton
from forge.shapes import Model, both, turn

from .beasts import enlarge
from .colossus_moves import clips

PALETTE = {
    "stone": ("#eadfc6", 0.0),
    "stone_grey": ("#c6bcab", 0.0),
    "stone_warm": ("#dcbd94", 0.0),
    "dark": ("#5b4a44", 0.0),
    "amber": ("#c4551a", 1.0),
    "amber_hot": ("#dd7a22", 1.0),
    "moss": ("#8f9a55", 0.0),
}
# The boulder rests beside the figure, so that nothing shades it.
BOULDER = np.array([0.0, -1.5, 0.6])
SLOT = np.array([0.45, 0.225, 1.5])
JOINTS = {"leg": (0, 0.245, 0.86), "shin": (0.05, 0.28, 0.5), "foot": (-0.01, 0.29, 0.2), "arm": (0, 0.57, 1.8), "fore": (-0.03, 0.7, 1.36), "hand": (0.08, 0.72, 0.84)}


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (0, 0, 0.9)).bone("waist", "hips", (0, 0, 1.08)).bone("chest", "waist", (0, 0, 1.28))
    s.bone("lintel", "chest", (-0.06, 0, 1.92)).bone("head", "chest", (0.3, 0, 1.78)).bone("eyes", "head", (0.5, 0, 1.8)).bone("core", "chest", (0.2, 0, 1.8))
    s.bone("pillars", "lintel", (-0.12, 0, 2.08)).bone("boulder", "root", BOULDER)
    for side, y in (("L", 1), ("R", -1)):
        s.bone("arm" + side, "chest", (0, 0.6 * y, 1.8)).bone("fore" + side, "arm" + side, (-0.04, 0.7 * y, 1.36)).bone("hand" + side, "fore" + side, (0.08, 0.72 * y, 0.84))
        s.bone("leg" + side, "hips", (0, 0.24 * y, 0.86)).bone("shin" + side, "leg" + side, (0.05, 0.28 * y, 0.5)).bone("foot" + side, "shin" + side, (-0.02, 0.29 * y, 0.17))
        for name, (jx, jy, jz) in JOINTS.items():
            s.bone("light" + name + side, name + side, (jx, jy * y, jz))
    return s


def _lower(m):
    legs = m.layer("legs", 1500, voxel=0.0165, density=0.7)

    def leg(y):
        s = "L" if y > 0 else "R"
        # Two blocks for the thigh, a broad boot of river stone below.
        legs.box((0.01, 0.26 * y, 0.755), (0.33, 0.33, 0.17), "stone", "leg" + s, r=0.055, rot=turn(y=7, z=10 * y))
        legs.box((0.04, 0.275 * y, 0.605), (0.29, 0.3, 0.13), "stone_grey", "leg" + s, r=0.045, k=0.006, rot=turn(y=-5, z=-14 * y))
        legs.box((0.02, 0.29 * y, 0.33), (0.37, 0.36, 0.27), "stone_warm", "shin" + s, r=0.08, rot=turn(y=5, z=8 * y))
        legs.box((0.09, 0.285 * y, 0.45), (0.25, 0.28, 0.12), "stone", "shin" + s, r=0.045, k=0.008, rot=turn(y=16, z=-6 * y))
        legs.box((0.06, 0.3 * y, 0.1), (0.5, 0.38, 0.2), "stone", "foot" + s, r=0.06, rot=turn(z=6 * y))
        for q in (-0.12, 0.0, 0.12):
            legs.box((0.31, 0.31 * y + q, 0.07), (0.15, 0.115, 0.14), "stone_grey", "foot" + s, r=0.04, k=0.006)

    both(leg)
    legs.box((0, 0, 0.94), (0.44, 0.56, 0.2), "stone_grey", "hips", r=0.06, rot=turn(y=4))
    legs.box((0.02, 0, 1.1), (0.42, 0.5, 0.13), "stone", "waist", r=0.045, k=0.006, rot=turn(y=-5, x=4, z=9))
    legs.rough(0.008, 6)
    legs.rough(0.004, 17)

    glow = m.layer("joints", 620, voxel=0.0165, density=0.4)

    def joint(y):
        for name, (jx, jy, jz) in JOINTS.items():
            glow.ball((jx, jy * y, jz), 0.125, "amber_hot" if name in ("arm", "fore", "shin") else "amber", "light" + name + ("L" if y > 0 else "R"))

    both(joint)
    glow.ball((0, 0, 1.03), (0.17, 0.21, 0.06), "amber_hot", "waist")
    glow.ball((0.01, 0, 1.19), (0.2, 0.25, 0.075), "amber", "chest")
    glow.ball((0.2, 0, 1.8), (0.17, 0.2, 0.12), "amber", "core")


def _torso(m):
    torso = m.layer("torso", 1350, voxel=0.0165, density=1.0)
    torso.box((-0.02, 0, 1.52), (0.62, 0.92, 0.5), "stone", "chest", r=0.13)
    torso.box((-0.27, 0, 1.46), (0.24, 0.7, 0.5), "stone_grey", "chest", r=0.07, k=0.008, rot=turn(y=-6, z=4))
    # The breast slab with two round slots: whoever wins the river puts a sigil into them.
    torso.prism((0.31, 0, 1.49), [(-0.27, -0.22), (0.27, -0.22), (0.38, 0.0), (0.43, 0.2), (0.3, 0.24), (-0.3, 0.24), (-0.43, 0.2), (-0.38, 0.0)], 0.28, "stone_warm", "chest", r=0.05, k=0.008, rot=np.array([[0, 0, 1.0], [1.0, 0, 0], [0, 1.0, 0]]))
    both(lambda y: torso.disc(SLOT * (1, y, 1) + (0.03, 0, 0), 0.135, 0.1, "stone_grey", op="cut", rot=turn(y=90), r=0.014))
    both(lambda y: torso.box((0.2, 0.36 * y, 1.3), (0.26, 0.24, 0.14), "stone_grey", "chest", r=0.05, k=0.006, rot=turn(x=-14 * y, z=9 * y)))
    torso.rough(0.01, 5)
    torso.rough(0.004, 16)
    # A small ember waits at the bottom of each slot.
    slots = m.layer("slots", 100, voxel=0.0165, density=0.6)
    both(lambda y: slots.ball(SLOT * (1, y, 1) + (-0.022, 0, 0), (0.02, 0.045, 0.045), "amber", "chest"))

    lintel = m.layer("lintel", 900, voxel=0.0185, density=1.2)
    lintel.at((-0.06, 0, 2.0), turn(x=2.5, y=7))
    lintel.box((0, 0, 0), (0.62, 1.46, 0.2), "stone", "lintel", r=0.055)
    lintel.box((0.03, 0.02, -0.1), (0.46, 1.1, 0.12), "stone_grey", "lintel", r=0.04, k=0.01)
    for x, y, z, r in ((0.36, 0.5, 0.06, 0.13), (-0.34, -0.42, 0.1, 0.15), (0.34, -0.74, 0.02, 0.14), (-0.3, 0.76, 0.08, 0.16), (0.34, -0.06, 0.12, 0.09)):
        lintel.ball((x, y, z), r, "stone_warm", op="cut", k=0.02)
    lintel.rough(0.012, 5)
    lintel.rough(0.005, 15)
    lintel.at()

    pillars = m.layer("pillars", 460, voxel=0.0165, density=0.9)
    # Three standing stones and a few reeds the river left behind.
    for x, y, h, w, lean, color in ((-0.14, 0.04, 0.42, 0.21, -9, "stone_grey"), (-0.2, 0.34, 0.3, 0.17, -14, "stone"), (-0.16, -0.3, 0.24, 0.18, -6, "stone_warm")):
        pillars.at((x, y, 2.05), turn(y=lean, x=-lean * np.sign(y) * 0.8))
        pillars.box((0, 0, h / 2), (w * 0.72, w, h), color, "pillars", r=0.05)
    pillars.at()
    pillars.rough(0.009, 9)

    head = m.layer("head", 480, voxel=0.0135, density=1.7)
    head.ball((0.42, 0, 1.76), (0.19, 0.185, 0.17), "stone", "head")
    head.box((0.45, 0, 1.865), (0.29, 0.34, 0.1), "stone_grey", "head", r=0.04, k=0.012, rot=turn(y=10))
    head.box((0.47, 0, 1.66), (0.2, 0.2, 0.13), "stone_warm", "head", r=0.05, k=0.012, rot=turn(y=-8))
    head.box((0.6, 0, 1.79), (0.12, 0.27, 0.052), "dark", op="cut", r=0.018)
    head.rough(0.005, 13)
    eyes = m.layer("eyes", 80, voxel=0.0115)
    both(lambda y: eyes.ball((0.56, 0.072 * y, 1.79), (0.035, 0.044, 0.024), "amber_hot", "eyes"))


def _arms(m):
    arms = m.layer("arms", 1800, voxel=0.0165, density=0.8)

    def arm(y):
        s = "L" if y > 0 else "R"
        arms.box((-0.01, 0.64 * y, 1.665), (0.28, 0.25, 0.17), "stone_grey", "arm" + s, r=0.055, rot=turn(x=12 * y, z=12 * y))
        arms.box((-0.03, 0.68 * y, 1.51), (0.25, 0.24, 0.13), "stone", "arm" + s, r=0.045, k=0.006, rot=turn(x=6 * y, z=-10 * y))
        # Forearms like boulders the water has been carrying for ages.
        arms.box((-0.01, 0.705 * y, 1.24), (0.3, 0.29, 0.16), "stone_warm", "fore" + s, r=0.05, rot=turn(z=-9 * y, y=5))
        arms.box((0.04, 0.72 * y, 1.03), (0.42, 0.38, 0.3), "stone", "fore" + s, r=0.1, k=0.006, rot=turn(z=7 * y, y=-8))
        arms.box((0.1, 0.72 * y, 0.67), (0.36, 0.34, 0.28), "stone_grey", "hand" + s, r=0.085, rot=turn(z=6 * y))
        for i, q in enumerate((-0.115, 0.0, 0.115)):
            arms.box((0.21 + (0.03 if i == 1 else 0), 0.72 * y + q, 0.55), (0.18, 0.112, 0.19), "stone", "hand" + s, r=0.045, k=0.006, rot=turn(y=12))
        arms.box((0.16, (0.72 - 0.2) * y, 0.68), (0.18, 0.13, 0.13), "stone_warm", "hand" + s, r=0.045, k=0.006, rot=turn(z=24 * y))

    both(arm)
    arms.rough(0.009, 5)
    arms.rough(0.004, 16)
    # Hidden inside the chest until it is torn out of the ground and thrown.
    rock = m.layer("boulder", 160, voxel=0.026, density=0.5, hidden=False)
    rock.ball(BOULDER, (0.27, 0.25, 0.23), "stone_warm", "boulder")
    for n in ((1, 0.3, 0.4), (-0.6, 1, 0.2), (-0.5, -0.8, 0.5), (0.2, -0.4, -1), (0.1, 0.5, 1)):
        d = np.array(n) / np.linalg.norm(n)
        rock.half(BOULDER + d * 0.2, -d, op="cut", color="stone_warm")


def decorate(c):
    x, y, z = c.p.T
    up = c.n[:, 2]
    rock = (c.shine < 0.5) & ~c.on(color="dark")
    # Water marks run level through every stone, as if they still lay in their bed.
    wander = noise(c.p, 2, 2, 2, 3.0)
    band = noise(c.p + np.stack([wander, wander, wander], 1) * 0.12, 1.4, 1.4, 15, 5.0)
    c.brush(rock * ramp(0.54, 0.62, band), "#f6ecd4", 0.55)
    c.brush(rock * ramp(0.46, 0.36, band), "#a8947a", 0.5)
    # Dried clay in a net of cracks on everything that faces the sky.
    net = np.minimum(np.abs(noise(c.p, 5, 5, 5, 21.0) - 0.5), np.abs(noise(c.p, 5.5, 5.5, 5.5, 47.0) - 0.5))
    c.brush(rock * ramp(0.25, 0.6, up) * ramp(0.014, 0.004, net), "#6d5a4e", 0.85)
    c.brush(rock * ramp(0.5, 0.85, up) * ramp(0.5, 0.62, noise(c.p, 4, 4, 4, 33.0)), "#a3a866", 0.55)
    # Amber seeps through cracks near the core.
    near = np.exp(-(((x - 0.1) / 0.42) ** 2 + (y / 0.46) ** 2 + ((z - 1.42) / 0.3) ** 2))
    seep = np.abs(noise(c.p, 3.6, 3.6, 3.6, 64.0) - 0.5)
    c.brush(c.on("torso") * rock * ramp(0.35, 0.6, near) * ramp(0.02, 0.008, seep), "#f08a2a", 1.0, 0.9)
    # Old spirals of the river people on the slab.
    top = c.on("lintel") & (up > 0.5)
    for cx, cy, turns in ((0.02, 0.36, 1), (0.02, -0.36, -1)):
        u, v = x - cx, y - cy
        r, a = np.hypot(u, v), np.arctan2(v, u) * turns
        arm = np.abs(((r / 0.075 - a / math.tau) % 1) - 0.5)
        c.brush(top & (r < 0.24) & (r > 0.02) & (arm < 0.16), "#7d6552", 0.9)


def build():
    m = Model("colossus", PALETTE, texture=1024)
    m.skeleton = skeleton()
    m.extent = 1.9
    m.ao_reach = 0.3
    m.gradient = (0.96, 1.08)
    m.sockets = {"muzzle": ("handR", (0.2, -0.72, 0.5)), "sigilL": ("chest", SLOT + (0.035, 0, 0)), "sigilR": ("chest", SLOT * (1, -1, 1) + (0.035, 0, 0))}
    _lower(m)
    _torso(m)
    _arms(m)
    m.decorate = decorate
    m.clips = clips()
    return enlarge(m, 3.05)
