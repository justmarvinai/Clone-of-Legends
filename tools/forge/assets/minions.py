"""
The small folk of both armies: harvest puppets that somebody wound up and sent out.
Dawn puppets are made of barrel wood, sailcloth and brass. Dusk puppets of slate, reed and violet glass.
"""

import math

import numpy as np

from forge.body import gait, grab, legs, wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, ease, keys
from forge.shapes import Model, both, facing, turn

DAWN = {
    "body": ("#b9793f", 0.0),
    "body_dark": ("#74451f", 0.0),
    "cloth": ("#fbeccb", 0.0),
    "accent": ("#e2623f", 0.0),
    "metal": ("#e0a83c", 0.6),
    "metal_dark": ("#97682a", 0.5),
    "glow": ("#ffd36a", 1.0),
    "limb": ("#8d5a30", 0.0),
}
DUSK = {
    "body": ("#5d6684", 0.05),
    "body_dark": ("#343a55", 0.05),
    "cloth": ("#8f86b8", 0.0),
    "accent": ("#7b4fc4", 0.0),
    "metal": ("#9aa5c0", 0.6),
    "metal_dark": ("#717b95", 0.5),
    "glow": ("#b58cff", 1.0),
    "limb": ("#474d69", 0.0),
}


def _skeleton(tool):
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (0, 0, 0.42)).bone("chest", "hips", (0, 0, 0.62)).bone("head", "chest", (0, 0, 1.0))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("arm" + side, "chest", (0, 0.29 * y, 0.88)).bone("fore" + side, "arm" + side, (-0.02, 0.42 * y, 0.68)).bone("hand" + side, "fore" + side, (0.06, 0.5 * y, 0.5))
        s.bone("leg" + side, "hips", (0, 0.13 * y, 0.42)).bone("shin" + side, "leg" + side, (0.02, 0.14 * y, 0.25)).bone("foot" + side, "shin" + side, (0, 0.14 * y, 0.08))
    s.bone("tool", "root", tool)
    return s


def _figure(m, dawn, slim):
    """Legs, barrel, arms and head. Slingers are thinner than Shieldhands."""
    w = 0.8 if slim else 1.0
    low = m.layer("legs", 260, voxel=0.0125, density=0.6)

    def leg(y):
        s = "L" if y > 0 else "R"
        low.limb((0, 0.13 * y, 0.42), (0.02, 0.14 * y, 0.25), 0.05, 0.045, "limb", "leg" + s)
        low.limb((0.02, 0.14 * y, 0.25), (0, 0.14 * y, 0.08), 0.045, 0.05, "limb", "shin" + s)
        low.ball((0.045, 0.145 * y, 0.05), (0.13, 0.08, 0.06), "body_dark", "foot" + s, k=0.03)

    both(leg)

    body = m.layer("body", 460, voxel=0.013)
    if dawn:
        profile = [(0, 0.36), (0.17 * w, 0.36), (0.25 * w, 0.5), (0.275 * w, 0.66), (0.25 * w, 0.84), (0.19 * w, 0.97), (0, 0.98)]
    else:
        profile = [(0, 0.34), (0.21 * w, 0.35), (0.25 * w, 0.44), (0.23 * w, 0.62), (0.27 * w, 0.85), (0.21 * w, 0.98), (0, 0.99)]
    body.lathe((0, 0, 0), profile, "body", "hips", r=0.012, bend=("chest", 0.45, 0.75))
    for z, r in ((0.5, 0.25), (0.82, 0.255)):
        body.ring((0, 0, z), r * w, 0.022, "metal", "hips" if z < 0.6 else "chest", tall=1.2)
    # A sash in the colour of the army and a wind-up key in the back.
    body.box((0.02, 0, 0.68), (0.62, 0.62, 0.085), "accent", op="paint", rot=turn(x=24))
    body.limb((-0.26 * w, 0, 0.72), (-0.37 * w, 0, 0.72), 0.022, 0.022, "metal_dark", "chest")
    both(lambda y: body.ring((-0.42 * w, 0.065 * y, 0.72), 0.05, 0.018, "metal", "chest", rot=turn(y=90)))

    arms = m.layer("arms", 300, voxel=0.0125, density=0.6)

    def arm(y):
        s = "L" if y > 0 else "R"
        a, b, c = np.array([0, 0.27 * w * y + 0.02 * y, 0.88]), np.array([-0.02, 0.42 * y, 0.68]), np.array([0.06, 0.5 * y, 0.5])
        arms.ball(a, 0.085, "cloth", "arm" + s)
        arms.limb(a, b, 0.05, 0.045, "limb", "arm" + s, k=0.02)
        arms.limb(b, c, 0.045, 0.05, "limb", "fore" + s)
        arms.ball(c + (0.04, 0.0, -0.05), 0.075, "body_dark", "hand" + s, k=0.02)

    both(arm)

    head = m.layer("head", 520, voxel=0.0115, density=1.5)
    if dawn:
        # Turnip head under a harvest cap.
        head.ball((0.01, 0, 1.17), (0.185, 0.18, 0.17), "cloth", "head")
        head.limb((0, 0, 0.98), (0, 0, 1.08), 0.08, 0.09, "cloth", "head", k=0.05)
        if slim:
            head.cone((-0.04, 0, 1.37), 0.3, 0.19, 0.03, "accent", "head", r=0.02, rot=turn(y=-16))
            head.lathe((-0.0, 0, 1.26), [(0.12, 0.02), (0.29, -0.03), (0.3, -0.005), (0.14, 0.05)], "accent", "head", r=0.012, k=0.03)
        else:
            head.lathe((0, 0, 1.2), [(0, 0.2), (0.1, 0.185), (0.18, 0.1), (0.2, 0.0), (0.27, -0.02), (0.27, 0.01), (0.21, 0.04), (0, 0.23)], "metal", "head", r=0.012)
            head.limb((0, 0, 1.41), (0, 0, 1.5), 0.03, 0.018, "accent", "head")
            head.ball((0, 0, 1.52), 0.04, "accent", "head")
    else:
        # Lantern head: slate cap, glowing inside.
        head.limb((0, 0, 0.98), (0, 0, 1.06), 0.07, 0.08, "body_dark", "head", k=0.03)
        head.disc((0, 0, 1.06), 0.16, 0.05, "metal_dark", "head", r=0.015)
        head.lathe((0, 0, 1.07), [(0, 0), (0.12, 0), (0.15, 0.1), (0.125, 0.21), (0, 0.21)], "cloth", "head", r=0.01)
        if slim:
            head.cone((-0.02, 0, 1.4), 0.3, 0.22, 0.02, "body_dark", "head", r=0.02, rot=turn(y=-10))
            head.ball((-0.055, 0, 1.56), 0.036, "metal", "head")
        else:
            head.lathe((0, 0, 1.27), [(0, 0.17), (0.12, 0.13), (0.2, 0.05), (0.245, -0.03), (0.235, -0.06), (0, -0.02)], "metal", "head", r=0.012)
            for y in (-1, 1):
                head.limb((0, 0.17 * y, 1.34), (-0.05, 0.27 * y, 1.48), 0.035, 0.012, "metal", "head", k=0.02)
        for a in (0.9, 2.2, -0.9, -2.2, math.pi):
            head.limb((math.cos(a) * 0.15, math.sin(a) * 0.15, 1.06), (math.cos(a) * 0.15, math.sin(a) * 0.15, 1.28), 0.014, 0.014, "metal_dark", "head")


def _faces(m, dawn):
    def decorate(c):
        head = c.on("head", "cloth") & (c.n[:, 0] > 0.15)
        y, z = np.abs(c.p[:, 1]), c.p[:, 2]
        base = 1.185 if dawn else 1.19
        eyes = np.hypot((y - 0.062) / 0.03, (z - base) / 0.036)
        if dawn:
            c.brush(head * ramp(1.15, 0.95, eyes), "#33221a", 1)
            c.brush(head & (np.hypot(y - 0.055, z - base - 0.012) < 0.0085), "#ffffff")
            stitch = (np.abs(z - 1.11 - y * y * 3.5) < 0.0075) & (y < 0.085)
            ticks = (np.abs(z - 1.11 - y * y * 3.5) < 0.02) & (np.abs((c.p[:, 1] * 38) % 1 - 0.5) < 0.12) & (y < 0.085)
            c.brush(head & (stitch | ticks), "#5a3a26", 1)
            c.brush(head * ramp(0.04, 0.015, np.hypot(y - 0.115, z - 1.13)), "#e2623f", 0.5)
        else:
            glass = c.on("head", "cloth")
            c.brush(glass, "#8a63d8", 0.9, 1.0)
            c.brush(glass * ramp(0.75, 0.55, eyes) * (c.n[:, 0] > 0.15), "#fff3c8", 1.0, 1.0)
        wood = c.on("body", "body")
        ang = np.arctan2(c.p[:, 1], c.p[:, 0])
        staves = np.abs((ang / math.tau * (14 if dawn else 9)) % 1 - 0.5)
        c.brush(wood * ramp(0.44, 0.49, staves), "#4e2e17" if dawn else "#23283f", 0.75)
        grain = noise(c.p, 24, 24, 3.5, 6.0)
        c.brush(wood * ramp(0.52, 0.66, grain), "#dba05c" if dawn else "#8792b4", 0.3)

    m.decorate = decorate


def _run(p, t, tool):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.03 + 0.055 * abs(wave(t, 1, 0.08))).rot("hips", y=8, z=9 * s, x=6 * c)
    p.rot("chest", y=4, z=-15 * s, x=-4 * c).rot("head", y=-8, z=8 * s, x=-5 * c)
    left, right = gait(t, step=0.19, ground=0.075, lift=0.15)
    legs(p, (left[0], 0.14, left[1]), (right[0], -0.14, right[1]), (left[2], right[2]), wide=0.14)
    tool(p, s, c)


def _stand(p, t, x=0.08):
    legs(p, (x, 0.15, 0.08), (-x, -0.15, 0.08), wide=0.14)


def _death(p, t, tool):
    hop = math.sin(min(1, t * 2.4) * math.pi) * 0.1
    back = ease(t / 0.55) ** 1.4
    p.move("hips", z=hop - 0.24 * back, x=-0.3 * back).rot("hips", y=-86 * back, z=24 * back)
    p.rot("chest", y=8 * back).rot("head", y=-14 * back, x=20 * back)
    p.rot("legL", y=-40 * back, x=12 * back).rot("legR", y=-20 * back, x=-14 * back).rot("shinL", y=50 * back).rot("shinR", y=30 * back)
    p.rot("armL", x=50 * back, y=-30 * back).rot("armR", x=-60 * back, y=-20 * back)
    tool(p, t, back)


def shieldhand(dawn):
    """Melee: a sundial (or a moon dial) as a shield and a short mallet."""
    name = "shieldhand_dawn" if dawn else "shieldhand_dusk"
    m = Model(name, DAWN if dawn else DUSK, texture=512)
    rest = np.array([0.0, -0.8, 0.7])
    m.skeleton = _skeleton(rest)
    m.skeleton.bone("shield", "root", (0, 0.85, 0.7))
    m.ao_reach = 0.3
    m.kind = "minion"
    _figure(m, dawn, False)
    shield = m.layer("shield", 420, voxel=0.0125, density=1.1)
    shield.at((0, 0.85, 0.7), facing((1, 0, 0)))
    if dawn:
        shield.disc((0, 0, 0), 0.35, 0.06, "body", "shield", r=0.02)
        shield.ring((0, 0, 0.01), 0.345, 0.036, "metal", "shield")
        shield.ring((0, 0, 0.035), 0.19, 0.016, "metal_dark", "shield")
        shield.prism((0.05, 0, 0.09), [(-0.13, 0), (0.14, 0), (-0.13, 0.13)], 0.035, "metal", "shield", r=0.006, rot=turn(x=90))
    else:
        shield.disc((0, 0, 0), 0.36, 0.06, "body", "shield", r=0.02)
        shield.disc((0.24, 0.0, 0), 0.2, 0.3, "body", op="cut", k=0.02)
        shield.ring((0, 0, 0.01), 0.33, 0.034, "metal", "shield", half=0)
        shield.disc((0.27, 0.0, 0), 0.19, 0.3, "metal", op="cut", k=0.01)
        shield.ball((-0.08, 0, 0.04), (0.1, 0.1, 0.05), "glow", "shield")
        shield.ring((-0.08, 0, 0.035), 0.105, 0.018, "metal", "shield")
    shield.at()
    tool = m.layer("mallet", 240, voxel=0.0125)
    tool.at(rest)
    tool.limb((0, 0, -0.16), (0, 0, 0.32), 0.026, 0.026, "limb", "tool")
    if dawn:
        tool.disc((0, 0, 0.36), 0.095, 0.24, "body_dark", "tool", r=0.02, rot=turn(y=90))
        both(lambda q: tool.disc((0.1 * q, 0, 0.36), 0.1, 0.045, "metal", "tool", r=0.012, rot=turn(y=90)))
    else:
        tool.tube([(0, 0, 0.3), (0.1, 0, 0.42), (0.24, 0, 0.42), (0.33, 0, 0.32)], [0.03, 0.036, 0.03, 0.01], "metal", "tool", k=0.02)
    tool.at()

    def hold(p, hand, up, face, turn_z=0.0):
        up = np.asarray(up, float) / np.linalg.norm(up)
        x = np.array([1.0, 0, 0]) - up * up[0]
        x /= np.linalg.norm(x)
        p.orient("tool", np.stack([x, np.cross(up, x), up], axis=1))
        p.moves[p.skeleton.index("tool")] = np.asarray(hand, float) - rest
        grab(p, "R", np.asarray(hand, float), up, size=0.6)
        p.orient("shield", turn(z=turn_z))
        p.moves[p.skeleton.index("shield")] = np.asarray(face, float) - np.array([0, 0.85, 0.7])
        p.reach("armL", "foreL", "handL", np.asarray(face, float) + turn(z=turn_z) @ np.array([-0.07, 0, 0.03]), np.array([-0.4, 0.8, 0.3]))

    def run(p, t):
        _run(p, t, lambda p, s, c: hold(p, (0.12 - 0.16 * s, -0.42, 0.66 + 0.05 * c), (0.35, -0.15, 1), (0.3 + 0.04 * s, 0.24, 0.68 + 0.03 * c), 14))

    def idle(p, t):
        b = wave(t)
        p.move("hips", z=-0.02 + 0.01 * b).rot("chest", y=2 + b).rot("head", z=10 * wave(t, 1, 0.2), x=4 * b)
        _stand(p, t)
        hold(p, (0.1, -0.44, 0.62 + 0.01 * b), (0.25, -0.2, 1), (0.31, 0.2, 0.66 + 0.012 * b), 10)

    def attack(p, t):
        back = float(keys(t, (0, 0), (0.3, 1), (0.44, -1), (0.65, -0.7), (1, 0)))
        p.move("hips", z=-0.03 - 0.03 * max(0, -back), x=0.08 * max(0, -back)).rot("hips", z=-10 * back, y=5 - 6 * back)
        p.rot("chest", y=4 - 10 * back, z=-22 * back).rot("head", y=-3 + 6 * back, z=26 * back)
        _stand(p, t, 0.13)
        hand = keys(t, (0, (0.1, -0.44, 0.62)), (0.3, (-0.12, -0.4, 1.02)), (0.44, (0.45, -0.2, 0.66)), (0.65, (0.42, -0.2, 0.58)), (1, (0.1, -0.44, 0.62)))
        up = keys(t, (0, (0.25, -0.2, 1)), (0.3, (-0.6, 0, 0.8)), (0.44, (1, 0.2, 0.1)), (0.65, (1, 0.2, -0.15)), (1, (0.25, -0.2, 1)))
        hold(p, hand, up, (0.3 - 0.06 * back, 0.26 + 0.03 * back, 0.66), 12 + 16 * -back)

    def death(p, t):
        def fly(p, t, back):
            hold(p, keys(t, (0, (0.1, -0.44, 0.62)), (0.5, (-0.1, -0.7, 0.4)), (1, (-0.1, -0.75, 0.06))), keys(t, (0, (0.25, -0.2, 1)), (1, (0.4, -1, 0.03))), (0.31, 0.2, 0.66), 10)
            p.orient("shield", turn(y=-88 * back, z=10))
            p.moves[p.skeleton.index("shield")] = keys(t, (0, (0.31, 0.2, 0.66)), (0.4, (0.4, 0.35, 0.7)), (0.8, (0.45, 0.4, 0.05)), (1, (0.45, 0.4, 0.05))) - np.array([0, 0.85, 0.7])
            p.orient("armR", turn(x=-60 * back))
            p.orient("armL", turn(x=60 * back))

        _death(p, t, fly)

    m.clips = [Clip("idle", 2.0, idle, loop=True, rate=12), Clip("run", 0.5, run, loop=True, marks={"stride": 1.68}, rate=24), Clip("attack", 0.8, attack, marks={"hit": 0.42}, rate=24), Clip("death", 0.8, death, rate=20)]
    _faces(m, dawn)
    return m


def slinger(dawn):
    """Ranged: throws glowing seeds with a long ladle."""
    name = "slinger_dawn" if dawn else "slinger_dusk"
    m = Model(name, DAWN if dawn else DUSK, texture=512)
    rest = np.array([0.0, -0.8, 0.9])
    m.skeleton = _skeleton(rest)
    m.ao_reach = 0.3
    m.kind = "minion"
    m.sockets = {"muzzle": ("tool", rest + (0.12, 0, 0.62))}
    _figure(m, dawn, True)
    tool = m.layer("ladle", 420, voxel=0.0125)
    tool.at(rest)
    tool.limb((0, 0, -0.42), (0, 0, 0.5), 0.024, 0.024, "limb", "tool")
    tool.ball((0.08, 0, 0.6), 0.125, "metal", "tool", k=0.02)
    tool.ball((0.13, 0, 0.66), 0.115, "metal_dark", op="cut")
    tool.ball((0.11, 0, 0.64), 0.075, "glow", "tool")
    tool.ring((0, 0, 0.32), 0.035, 0.018, "accent", "tool", tall=2)
    tool.tube([(0.03, 0.02, 0.3), (0.04, 0.07, 0.2), (0.0, 0.09, 0.09)], [0.012, 0.022, 0.01], "accent", "tool")
    tool.at()
    pouch = m.layer("pouch", 180, voxel=0.0125)
    pouch.ball((-0.14, 0.2, 0.55), (0.11, 0.1, 0.13), "cloth", "hips")
    pouch.ball((-0.12, 0.2, 0.67), 0.05, "glow", "hips")
    pouch.tube([(-0.14, 0.18, 0.66), (-0.05, 0.12, 0.84), (0.12, -0.05, 0.95)], 0.02, "accent", ["hips", "chest"])

    def hold(p, hand, up, both_hands=True):
        up = np.asarray(up, float) / np.linalg.norm(up)
        x = np.array([1.0, 0, 0]) - up * up[0]
        x /= np.linalg.norm(x)
        p.orient("tool", np.stack([x, np.cross(up, x), up], axis=1))
        p.moves[p.skeleton.index("tool")] = np.asarray(hand, float) - rest
        grab(p, "R", np.asarray(hand, float) + up * 0.08, up, size=0.6)
        if both_hands:
            grab(p, "L", np.asarray(hand, float) - up * 0.26, up, size=0.6)

    def run(p, t):
        _run(p, t, lambda p, s, c: hold(p, (0.26, -0.1 - 0.04 * s, 0.68 + 0.03 * c), (0.12, -0.62, 0.8)))

    def idle(p, t):
        b = wave(t)
        p.move("hips", z=-0.015 + 0.01 * b).rot("chest", y=2 + b).rot("head", z=12 * wave(t, 1, 0.3), x=5 * b)
        _stand(p, t)
        hold(p, (0.24, -0.2, 0.68 + 0.01 * b), (0.1, -0.3, 1))

    def attack(p, t):
        back = float(keys(t, (0, 0), (0.32, 1), (0.45, -1), (0.65, -0.7), (1, 0)))
        p.move("hips", z=-0.02 - 0.03 * max(0, -back), x=-0.04 * back).rot("hips", y=2 - 7 * back, z=-8 * back)
        p.rot("chest", y=3 - 12 * back, z=-14 * back).rot("head", y=-3 + 8 * back, z=18 * back)
        _stand(p, t, 0.13)
        hand = keys(t, (0, (0.24, -0.2, 0.68)), (0.32, (0.08, -0.22, 0.92)), (0.45, (0.36, -0.12, 0.84)), (0.65, (0.36, -0.12, 0.72)), (1, (0.24, -0.2, 0.68)))
        up = keys(t, (0, (0.1, -0.3, 1)), (0.32, (-0.85, -0.1, 0.55)), (0.45, (0.8, 0.05, 0.7)), (0.65, (1, 0.1, 0.05)), (1, (0.1, -0.3, 1)))
        hold(p, hand, up)

    def death(p, t):
        def fly(p, t, back):
            hold(p, keys(t, (0, (0.24, -0.2, 0.68)), (0.4, (0.2, -0.45, 0.9)), (1, (0.1, -0.6, 0.05))), keys(t, (0, (0.1, -0.3, 1)), (0.4, (0.6, -0.8, 0.6)), (1, (1, -0.5, 0.02))), both_hands=False)
            p.orient("armR", turn(x=-60 * back))
            p.orient("armL", turn(x=50 * back))

        _death(p, t, fly)

    m.clips = [Clip("idle", 2.0, idle, loop=True, rate=12), Clip("run", 0.5, run, loop=True, marks={"stride": 1.68}, rate=24), Clip("attack", 0.8, attack, marks={"hit": 0.43}, rate=24), Clip("death", 0.8, death, rate=20)]
    _faces(m, dawn)
    return m
