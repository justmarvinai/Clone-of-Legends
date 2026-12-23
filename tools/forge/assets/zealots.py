"""The big ones that march when a Beacon is dark: the same puppets, built for war. Dawn carries the rising sun on its back, dusk the crescent."""

import math

import numpy as np

from forge.body import chain, grab, wave
from forge.paint import noise, ramp
from forge.rig import Clip, ease, keys
from forge.shapes import Model, both, turn

from .beasts import enlarge, step
from .minions import DAWN, DUSK, _faces, _figure, _skeleton

SIZE = 1.5
TOOL = np.array([0.1, -0.95, 0.85])
STRIDE = 1.16


def zealot(dawn):
    m = Model("zealot_dawn" if dawn else "zealot_dusk", DAWN if dawn else DUSK, texture=512)
    s = m.skeleton = _skeleton(TOOL)
    for side, y in (("L", 1), ("R", -1)):
        s.bone("cape" + side, "chest", (-0.3, 0.17 * y, 0.98)).bone("tail" + side, "cape" + side, (-0.36, 0.19 * y, 0.62))
    m.kind = "minion"
    m.ao_reach = 0.3
    m.extent = 1.5
    _figure(m, dawn, False)
    for layer in m.layers:
        layer.tris = round(layer.tris * 0.66)
    _armour(m)
    _banners(m)
    (_sun if dawn else _crescent)(m)
    m.sockets = {"muzzle": ("tool", TOOL + (0.1, 0, 0.6))}
    _faces(m, dawn)
    face = m.decorate

    def decorate(c):
        face(c)
        x, y, z = c.p.T
        cloth = c.on("banners")
        c.brush(cloth * ramp(0.36, 0.28, z), "#fbeccb" if dawn else "#c9a9ff", 0.9)
        c.brush(cloth * ramp(0.62, 1.0, z), "#8e2f22" if dawn else "#3c2470", 0.45)
        # The sign of the army on both banners.
        r = np.hypot(np.abs(y) - 0.21, z - 0.6)
        if dawn:
            a = np.arctan2(z - 0.6, np.abs(y) - 0.21)
            c.brush(cloth & (r < 0.05 + 0.028 * (np.cos(a * 8) > 0.2)), "#ffdf9a", 1.0)
        else:
            c.brush(cloth & (r < 0.075) & (np.hypot(np.abs(y) - 0.235, z - 0.62) > 0.06), "#e6d8ff", 1.0)
        plate = c.on("armour", "metal") | c.on("weapon", "metal") | c.on("halo", "metal")
        c.brush(plate * ramp(0.5, 0.7, noise(c.p, 9, 9, 9, 14.0)), "#fff0b8" if dawn else "#e2e8ff", 0.35)
        c.brush(plate * ramp(0.45, 0.28, noise(c.p, 9, 9, 9, 14.0)), "#a8691f" if dawn else "#5d6890", 0.45)

    m.decorate = decorate
    m.clips = [Clip("idle", 2.6, idle, loop=True, rate=12), Clip("run", 0.6, run, loop=True, marks={"stride": STRIDE}, rate=24), Clip("attack", 1.15, attack, marks={"hit": 0.52}, rate=24), Clip("death", 1.3, death, rate=20)]
    return enlarge(m, SIZE)


def _armour(m):
    plates = m.layer("armour", 640, voxel=0.0165, density=0.9)

    def side(y):
        s = "L" if y > 0 else "R"
        # Two shells on each shoulder, gauntlets and greaves.
        plates.ball((-0.01, 0.35 * y, 0.95), (0.19, 0.17, 0.14), "metal", "arm" + s, rot=turn(x=-24 * y))
        plates.ball((-0.01, 0.43 * y, 0.85), (0.15, 0.12, 0.1), "metal_dark", "arm" + s, k=0.01, rot=turn(x=-34 * y))
        plates.at((-0.01, 0.35 * y, 0.95), turn(x=-52 * y))
        plates.ring((0, 0, -0.01), 0.178, 0.026, "metal_dark", "arm" + s, k=0.008, tall=1.3)
        plates.limb((0, 0, 0.1), (0, 0, 0.23), 0.05, 0.014, "metal", "arm" + s, k=0.02)
        plates.at()
        plates.limb((-0.01, 0.43 * y, 0.65), (0.05, 0.49 * y, 0.52), 0.07, 0.095, "metal", "fore" + s)
        plates.limb((0.03, 0.14 * y, 0.26), (0.01, 0.14 * y, 0.12), 0.075, 0.095, "metal", "shin" + s)

    both(side)
    plates.ring((0, 0, 0.98), 0.2, 0.045, "metal_dark", "chest", tall=1.2)
    plates.box((0.255, 0, 0.72), (0.07, 0.24, 0.24), "metal", "chest", r=0.03, k=0.01, rot=turn(y=-4))
    plates.ball((0.3, 0, 0.74), (0.035, 0.06, 0.06), "glow", "chest")


def _banners(m):
    cloth = m.layer("banners", 200, voxel=0.0165, density=1.1)
    for y, s in ((1, "L"), (-1, "R")):
        cloth.box((-0.33, 0.18 * y, 0.8), (0.036, 0.22, 0.42), "accent", "cape" + s, r=0.015, rot=turn(y=9, x=3 * y))
        cloth.box((-0.385, 0.21 * y, 0.45), (0.036, 0.25, 0.42), "accent", "tail" + s, r=0.015, k=0.03, rot=turn(y=9, x=3 * y))
        cloth.prism((-0.41, 0.215 * y, 0.22), [(-0.06, -0.09), (0.12, 0.0), (-0.06, 0.09)], 0.2, "accent", op="cut", rot=turn(y=90))


def _sun(m):
    halo = m.layer("halo", 330, voxel=0.0165, density=0.8)
    halo.at((-0.3, 0, 1.24), turn(y=82))
    halo.ring((0, 0, 0), 0.31, 0.034, "metal", "chest", tall=1.2)
    halo.ring((0, 0, 0.0), 0.25, 0.016, "glow", "chest")
    for i in range(11):
        # A gap at the bottom, where the shaft comes up.
        a = math.radians(-150 + 30 * i) + math.pi
        c, d = math.cos(a), math.sin(a)
        halo.limb((0.31 * c, 0.31 * d, 0), ((0.5 if i % 2 else 0.42) * c, (0.5 if i % 2 else 0.42) * d, 0), 0.045, 0.014, "metal", "chest", k=0.01)
    halo.at()
    halo.limb((-0.24, 0, 0.8), (-0.29, 0, 0.98), 0.045, 0.04, "metal_dark", "chest", k=0.01)
    maul = m.layer("weapon", 330, voxel=0.0165, density=0.9)
    maul.at(TOOL)
    maul.limb((0, 0, -0.42), (0, 0, 0.5), 0.032, 0.032, "limb", "tool")
    maul.disc((0, 0, 0.6), 0.15, 0.34, "body_dark", "tool", r=0.03, rot=turn(y=90))
    both(lambda q: maul.disc((0.17 * q, 0, 0.6), 0.165, 0.08, "metal", "tool", r=0.02, rot=turn(y=90)))
    for i in range(6):
        a = math.tau * i / 6
        maul.ball((0.2, 0.09 * math.cos(a), 0.6 + 0.09 * math.sin(a)), 0.035, "metal", "tool", k=0.01)
    maul.ball((0.2, 0, 0.6), (0.04, 0.05, 0.05), "glow", "tool")
    maul.ball((0, 0, -0.44), 0.05, "metal", "tool")
    maul.at()


def _crescent(m):
    halo = m.layer("halo", 300, voxel=0.0165, density=0.8)
    halo.at((-0.3, 0, 1.24), turn(y=82))
    # A moon that lies on its back, points up. A violet spark hangs between the points.
    halo.disc((0, 0, 0), 0.42, 0.06, "metal", "chest", r=0.02)
    halo.disc((-0.16, 0, 0), 0.35, 0.3, "metal_dark", op="cut", k=0.01)
    halo.at()
    halo.limb((-0.22, 0, 0.74), (-0.27, 0, 0.9), 0.05, 0.045, "metal_dark", "chest", k=0.01)
    for y, h in ((0, 1.6), (0.17, 1.5), (-0.17, 1.5)):
        halo.ball((-0.24, y, h), (0.036, 0.036, 0.06), "glow", "chest")
    glaive = m.layer("weapon", 330, voxel=0.0165, density=0.9)
    glaive.at(TOOL)
    glaive.limb((0, 0, -0.5), (0, 0, 0.42), 0.032, 0.032, "limb", "tool")
    glaive.disc((0.09, 0, 0.6), 0.3, 0.055, "metal", "tool", r=0.012, rot=turn(x=90))
    glaive.disc((-0.05, 0, 0.66), 0.25, 0.3, "metal_dark", op="cut", rot=turn(x=90), k=0.006)
    glaive.limb((0, 0, 0.36), (0.04, 0, 0.44), 0.055, 0.05, "metal_dark", "tool", k=0.02)
    glaive.ball((0, 0, 0.3), (0.05, 0.05, 0.06), "glow", "tool")
    glaive.limb((0, 0, -0.48), (0, 0, -0.62), 0.04, 0.012, "metal", "tool", k=0.01)
    glaive.at()


def hold(p, hand, up, lead=(1.0, 0, 0), apart=0.34):
    """Both hands on the shaft. `lead`: where the striking side looks."""
    up = np.asarray(up, float) / np.linalg.norm(up)
    x = np.asarray(lead, float)
    x = x - up * (x @ up)
    x /= np.linalg.norm(x)
    hand = np.asarray(hand, float)
    p.orient("tool", np.stack([x, np.cross(up, x), up], axis=1))
    p.moves[p.skeleton.index("tool")] = hand - TOOL
    grab(p, "R", hand + up * 0.1, up, size=0.6)
    if apart:
        grab(p, "L", hand + up * (0.1 - apart), up, size=0.6)


def banners(p, t, back=0.12, swing=0.05):
    for s, shift in (("L", 0.0), ("R", 0.12)):
        a = back + swing * wave(t, 1, shift)
        chain(p, ["cape" + s, "tail" + s], (-a, 0.02, -1), (-a * 1.8 - swing * wave(t, 1, shift - 0.2), 0.02, -1))


def feet(p, left, right, pitch=(0, 0), turned=0):
    for s, y, (x, z), tilt in (("L", 1, left, pitch[0]), ("R", -1, right, pitch[1])):
        _, hip = p.world("leg" + s)
        p.reach("leg" + s, "shin" + s, "foot" + s, (x, 0.17 * y, 0.08 + z), hip + np.array([1, 0.3 * y, -0.4]))
        p.orient("foot" + s, turn(y=tilt, z=(8 + turned) * y))


def idle(p, t):
    b = wave(t)
    p.move("hips", z=-0.03 + 0.009 * b).rot("hips", z=-8).rot("chest", y=3 + 1.4 * b, z=-4).rot("head", z=12 + 8 * wave(t, 1, 0.25), y=1)
    feet(p, (0.12, 0), (-0.12, 0), turned=8)
    hold(p, (0.26, -0.24, 0.66 + 0.01 * b), (0.12, -0.42, 1))
    banners(p, t)


def run(p, t):
    """A heavy trot. The banners stream behind."""
    s = wave(t)
    p.move("hips", z=-0.05 + 0.06 * abs(wave(t, 1, 0.1))).rot("hips", y=12, z=8 * s, x=5 * wave(t, 1, 0.25)).rot("chest", y=8, z=-13 * s, x=-4 * wave(t, 1, 0.25)).rot("head", y=-15, z=6 * s)
    out = [step(t + phase, STRIDE, 0.36, 0.17, 32, 0.07) for phase in (0.0, 0.5)]
    feet(p, out[0][:2], out[1][:2], (out[0][2], out[1][2]))
    hold(p, (0.3, -0.14 - 0.03 * s, 0.68 + 0.03 * wave(t, 2, 0.1)), (0.1, -0.8, 0.75))
    banners(p, t, 0.75, 0.16)


def attack(p, t):
    """Swings from far behind the shoulder and strikes the ground in front."""
    back = float(keys(t, (0, 0), (0.34, 1), (0.45, 0), (1, 0)))
    hit = float(keys(t, (0.34, 0), (0.45, 1), (0.66, 0.85), (1, 0)))
    p.move("hips", z=-0.03 + 0.03 * back - 0.1 * hit, x=-0.05 * back + 0.13 * hit).rot("hips", z=-8 - 16 * back + 18 * hit, y=-5 * back + 12 * hit)
    p.rot("chest", y=3 - 12 * back + 20 * hit, z=-4 - 22 * back + 22 * hit).rot("head", y=1 + 8 * back - 20 * hit, z=12 + 26 * back - 28 * hit)
    feet(p, (0.12 + 0.12 * ease((t - 0.3) / 0.12) * (1 - ease((t - 0.8) / 0.18)), 0.1 * math.sin(math.pi * min(1, max(0, (t - 0.28) / 0.15)))), (-0.14, 0), turned=8)
    hand = keys(t, (0, (0.26, -0.24, 0.66)), (0.34, (0.0, -0.3, 1.12)), (0.39, (0.3, -0.22, 1.14)), (0.45, (0.52, -0.06, 0.58)), (0.66, (0.5, -0.06, 0.55)), (1, (0.26, -0.24, 0.66)))
    up = keys(t, (0, (0.12, -0.42, 1)), (0.34, (-0.85, -0.45, 0.5)), (0.39, (0.3, -0.3, 1)), (0.45, (1, 0.12, -0.28)), (0.66, (1, 0.12, -0.32)), (1, (0.12, -0.42, 1)))
    lead = keys(t, (0, (1, 0, 0)), (0.3, (0.5, 0, 1)), (0.39, (1, 0, 0.1)), (0.45, (0, 0, -1)), (0.66, (0, 0, -1)), (1, (1, 0, 0)))
    hold(p, hand, up, lead)
    banners(p, t, 0.15 + 0.6 * hit * (1 - ease((t - 0.45) / 0.2)) + 0.1 * back, 0.05)


def death(p, t):
    """Drops to its knees, stays up for a breath, then falls on its face."""
    knee = ease(t / 0.24)
    fall = min(1.0, max(0.0, (t - 0.42) / 0.26)) ** 2
    bounce = 0.04 * math.sin(math.pi * min(1, max(0, (t - 0.68) / 0.12)))
    p.move("hips", z=-0.03 - 0.17 * knee - 0.0 * fall + bounce, x=0.02 + 0.12 * fall).rot("hips", y=8 * knee + 78 * fall, z=-8).rot("chest", y=8 * knee * (1 - fall), z=-4).rot("head", y=20 * knee - 34 * fall, z=12 + 26 * fall)
    for s, y in (("L", 1), ("R", -1)):
        p.orient("leg" + s, turn(y=-32 * knee * (1 - fall) + 78 * fall, x=8 * y * knee))
        p.orient("shin" + s, turn(y=78 * knee + 8 * fall, x=8 * y * knee))
        p.orient("foot" + s, turn(y=78 * knee))
    hold(p, keys(t, (0, (0.26, -0.24, 0.66)), (0.24, (0.36, -0.2, 0.6)), (0.42, (0.36, -0.2, 0.6)), (0.68, (0.55, -0.62, 0.17)), (1, (0.55, -0.62, 0.17))), keys(t, (0, (0.12, -0.42, 1)), (0.24, (0.1, -0.1, 1)), (0.42, (0.1, -0.1, 1)), (0.68, (1, -0.3, 0.02)), (1, (1, -0.3, 0.02))), keys(t, (0, (1, 0, 0)), (0.42, (1, 0, 0)), (0.68, (0, 1, 0.02)), (1, (0, 1, 0.02))), apart=0.34 if fall == 0 else 0)
    if fall > 0:
        for s, y in (("L", 1), ("R", -1)):
            p.orient("arm" + s, turn(x=(52 + 30 * fall) * y, y=20) @ turn(z=-30 * y * fall))
            p.orient("fore" + s, turn(x=80 * y, z=-60 * y * fall))
    chest, _ = p.world("chest")
    down = chest @ np.array([-0.2, 0, -1.0]) * fall + np.array([-0.12, 0, -1.0]) * (1 - fall)
    chain(p, ["capeL", "tailL"], down + (0, 0.1 * fall, 0), down + (0, 0.25 * fall, -0.06 * fall))
    chain(p, ["capeR", "tailR"], down + (0, -0.1 * fall, 0), down + (0, -0.25 * fall, -0.06 * fall))
