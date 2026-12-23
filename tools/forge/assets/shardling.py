"""Shardling: a handful of amber that got up and walked. Signature shape: a crown of crystals on stubby stone legs."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, between, ease, keys
from forge.shapes import Model, both, turn

from .beasts import crystal, enlarge, step

PALETTE = {
    "stone": ("#c9b189", 0.0),
    "stone_dark": ("#7f6a58", 0.0),
    "amber": ("#d9822b", 0.4),
    "bone": ("#f3e2ba", 0.3),
    "core": ("#c9621a", 1.0),
    "eye": ("#e8741a", 1.0),
    "dark": ("#3d2a2c", 0.0),
}
# foot, tip, radius, colour
SHARDS = [
    ((-0.08, 0.0, 0.5), (-0.16, 0.03, 1.5), 0.225, "amber"),
    ((-0.04, 0.2, 0.5), (-0.02, 0.56, 1.2), 0.165, "bone"),
    ((-0.02, -0.21, 0.5), (0.04, -0.6, 1.1), 0.17, "amber"),
    ((-0.26, 0.12, 0.48), (-0.66, 0.34, 1.05), 0.16, "amber"),
    ((-0.26, -0.14, 0.48), (-0.62, -0.3, 1.16), 0.155, "bone"),
    ((0.16, 0.05, 0.56), (0.34, 0.12, 1.08), 0.125, "amber"),
]
LEGS = {"FL": (0.27, 0.26, 0.0), "FR": (0.27, -0.26, 0.5), "BL": (-0.27, 0.27, 0.5), "BR": (-0.27, -0.27, 0.0)}


def build():
    m = Model("shardling", PALETTE, texture=256)
    s = m.skeleton = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("body", "root", (0, 0, 0.42))
    for i, (foot, *_) in enumerate(SHARDS):
        s.bone(f"shard{i}", "body", foot)
    s.bone("eyes", "body", (0.4, 0, 0.47))
    for name, (x, y, _) in LEGS.items():
        s.bone("leg" + name, "root", (x, y, 0.3)).bone("foot" + name, "leg" + name, (x * 1.2, y * 1.2, 0.08))
    m.extent = 1.0
    m.ao_reach = 0.35
    m.sockets = {"muzzle": ("body", (0.45, 0, 0.6)), "chest": ("body", (0, 0, 0.6)), "head": ("body", (0.2, 0, 0.8))}

    stone = m.layer("stone", 420, voxel=0.0145, hidden=False)
    stone.ball((0, 0, 0.44), (0.42, 0.41, 0.24), "stone", "body")
    for a, up, d in ((20, 0.35, 0.36), (75, 0.1, 0.36), (130, 0.3, 0.37), (180, 0.05, 0.38), (232, 0.3, 0.36), (290, 0.12, 0.36), (335, 0.4, 0.35), (45, -0.7, 0.27), (160, -0.7, 0.27), (270, -0.7, 0.27)):
        n = np.array([math.cos(math.radians(a)) * math.sqrt(1 - up * up), math.sin(math.radians(a)) * math.sqrt(1 - up * up), up])
        stone.half(n * d + (0, 0, 0.46), -n, op="cut", color="stone", k=0.012)
    # A dark hollow with two lights in it.
    stone.ball((0.42, 0, 0.47), (0.14, 0.25, 0.1), "dark", op="cut", k=0.02)
    stone.rough(0.008, 12)

    for i, (foot, tip, radius, color) in enumerate(SHARDS):
        layer = m.layer(f"shard{i}", 90 if i == 0 else 70, voxel=0.028, density=1.1 if i == 0 else 0.9, hidden=False)
        crystal(layer, foot, tip, radius, color, f"shard{i}", sides=6 if i % 2 == 0 else 5, sharp=0.42, twist=i * 0.31)

    legs = m.layer("legs", 420, voxel=0.0135, density=0.7)
    for name, (x, y, _) in LEGS.items():
        legs.limb((x, y, 0.36), (x * 1.2, y * 1.2, 0.12), 0.13, 0.1, "stone_dark", "leg" + name)
        legs.box((x * 1.25 + 0.02, y * 1.22, 0.075), (0.27, 0.22, 0.15), "stone", "foot" + name, r=0.035, k=0.02, rot=turn(z=20 * math.copysign(1, x * y)))
    legs.rough(0.008, 11)
    eyes = m.layer("eyes", 90, voxel=0.01)
    both(lambda y: eyes.ball((0.33, 0.1 * y, 0.475), (0.05, 0.058, 0.066), "eye", "eyes"))

    def decorate(c):
        for i, (foot, tip, radius, color) in enumerate(SHARDS):
            foot, tip = np.array(foot), np.array(tip)
            axis = (tip - foot) / np.linalg.norm(tip - foot)
            k = ((c.p - foot) @ axis) / np.linalg.norm(tip - foot)
            on = c.on(f"shard{i}")
            # Warm light rises from the root, the tips are nearly white.
            c.brush(on * ramp(0.72, 0.2, k), "#ff9b2e" if color == "amber" else "#ffc76a", 0.85, 0.86)
            c.brush(on * ramp(0.62, 1.0, k), "#ffe6a8" if color == "amber" else "#fffaf0", 0.75)
            veins = np.abs(noise(c.p, 5, 5, 5, 3.0 + i) - 0.5)
            c.brush(on * ramp(0.03, 0.01, veins) * ramp(0.9, 0.5, k), "#fff0c0", 0.7)
        rock = c.on("stone", "stone") | c.on("legs")
        layers = noise(c.p, 3, 3, 16, 5.0)
        c.brush(rock * ramp(0.53, 0.64, layers), "#efdcb4", 0.5)
        c.brush(rock * ramp(0.46, 0.35, layers), "#8d7560", 0.5)

    m.decorate = decorate
    m.clips = [
        Clip("idle", 1.8, idle, loop=True, rate=12),
        Clip("run", 0.36, run, loop=True, marks={"stride": 1.05}, rate=24),
        Clip("attack", 0.75, attack, marks={"hit": 0.36}, rate=24),
        Clip("death", 0.9, death, rate=24),
    ]
    return enlarge(m, 0.667)


# Movement

def _tremble(p, t, amount, speed=2):
    for i in range(len(SHARDS)):
        p.rot(f"shard{i}", x=amount * wave(t, speed, i * 0.37), y=amount * wave(t, speed, i * 0.23 + 0.2))


def _feet(p, t, stride):
    """Stubby legs swing from the hip, the hip gives way a little so that the foot stays where it is."""
    for name, (hx, hy, phase) in LEGS.items():
        x, z, pitch = step(t + phase, stride, 0.45, 0.13, 26)
        i = p.skeleton.index("leg" + name)
        down = p.skeleton.heads[i + 1] - p.skeleton.heads[i]
        swing = turn(y=-math.degrees(math.atan2(x, 0.3)))
        p.orient("leg" + name, swing)
        p.moves[i] = down + (x, 0, z) - swing @ down
        p.orient("foot" + name, turn(y=pitch))


def idle(p, t):
    """Never quite still: looks around, the crystals hum."""
    b = wave(t, 2)
    p.move("body", z=0.02 * b).rot("body", z=9 * wave(t, 1, 0.1), y=2 * b, x=3 * wave(t))
    _tremble(p, t, 2.2)


def run(p, t):
    p.move("body", z=0.03 + 0.05 * wave(t, 2, 0.05)).rot("body", y=7 + 4 * wave(t, 2, 0.3), x=6 * wave(t, 1, 0.25), z=6 * wave(t))
    _tremble(p, t, 4)
    _feet(p, t, 1.05)


def attack(p, t):
    """Tucks in and rams with its crown."""
    back = float(keys(t, (0, 0), (0.3, 1), (0.46, 0), (1, 0)))
    push = float(keys(t, (0.3, 0), (0.46, 1), (0.6, 0.7), (1, 0)))
    p.move("body", x=-0.14 * back + 0.34 * push, z=-0.08 * back + 0.05 * push).rot("body", y=-20 * back + 52 * push)
    for i in range(len(SHARDS)):
        p.rot(f"shard{i}", y=-8 * back + (6 if i in (0, 5) else 16) * push)
    for name, (x, _, _) in LEGS.items():
        p.move("leg" + name, x=(0.16 if x > 0 else 0.06) * push - 0.04 * back)


def death(p, t):
    """The light goes, the crystals fall apart and lie around the empty stone."""
    burst = ease(t / 0.18)
    fall = min(1.0, max(0.0, (t - 0.1) / 0.5))
    drop = fall * fall
    p.move("body", z=0.05 * math.sin(math.pi * min(1, t / 0.25)) - 0.2 * drop).rot("body", x=9 * drop, y=-7 * drop)
    body, _ = p.world("body")
    for i, (foot, tip, _, _) in enumerate(SHARDS):
        out = np.array([tip[0] - foot[0], tip[1] - foot[1], 0]) + (0.04, -0.02 if i % 2 else 0.05, 0)
        out /= np.linalg.norm(out)
        way = np.array([out[0], out[1], -0.16])
        lean = np.array(tip) - np.array(foot)
        k = ease(fall * 1.05)
        p.orient(f"shard{i}", between(lean, lean / np.linalg.norm(lean) * (1 - k) + way * k))
        up = 0.24 * math.sin(math.pi * min(1, fall * 1.1)) * (1 if fall < 0.9 else 0)
        far = 0.34 if i else 0.12
        p.moves[p.skeleton.index(f"shard{i}")] = body.T @ (out * far * k + np.array([0, 0, up * burst - (foot[2] - 0.4) * k]))
    p.move("eyes", x=-0.16 * ease((t - 0.2) / 0.2))
    for name, (x, y, _) in LEGS.items():
        p.move("leg" + name, x=0.12 * np.sign(x) * drop, y=0.12 * np.sign(y) * drop, z=-0.06 * drop).rot("leg" + name, x=16 * np.sign(y) * drop, y=-16 * np.sign(x) * drop)
