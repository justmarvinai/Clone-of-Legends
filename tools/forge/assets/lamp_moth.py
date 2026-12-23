"""Lamp Moth: swallowed a lantern and never regretted it. Signature shape: broad patterned wings over a hanging, glowing belly."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, Skeleton, ease, keys
from forge.shapes import Model, both, turn

from .beasts import enlarge

PALETTE = {
    "fluff": ("#f4e3c4", 0.0),
    "fluff_dark": ("#b98d6e", 0.0),
    "wing": ("#d98a72", 0.0),
    "wing_back": ("#a65a68", 0.0),
    "rib": ("#5d3a4a", 0.1),
    "lamp": ("#d9731a", 1.0),
    "lamp_hot": ("#f2b04a", 1.0),
    "eye": ("#2d2038", 0.45),
    "leg": ("#6b4454", 0.0),
}
WAIST = np.array([-0.1, 0, 1.62])
LEAN = turn(y=24)


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("body", "root", (0.1, 0, 1.72)).bone("head", "body", (0.36, 0, 1.78))
    s.bone("lamp1", "body", WAIST).bone("lamp2", "lamp1", WAIST + LEAN @ np.array([0, 0, -0.34]))
    s.bone("legs", "body", (0.2, 0, 1.52))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("wing" + side, "body", (0.08, 0.16 * y, 1.86)).bone("tip" + side, "wing" + side, (0.08, 0.72 * y, 1.92))
        s.bone("hind" + side, "body", (-0.12, 0.15 * y, 1.8)).bone("feeler" + side, "head", (0.46, 0.08 * y, 1.92))
    return s


def _body(m):
    body = m.layer("body", 430, voxel=0.0135, density=1.1)
    body.ball((0.1, 0, 1.72), (0.3, 0.27, 0.26), "fluff", "body")
    # A thick collar of fluff.
    for i in range(9):
        a = math.tau * i / 9
        d = np.array([0.1, math.cos(a), math.sin(a)])
        body.limb(np.array([0.24, 0, 1.76]) + d * 0.12, np.array([0.18, 0, 1.76]) + d * 0.36, 0.11, 0.035, "fluff", "body", k=0.05)
    body.ball((-0.1, 0, 1.64), (0.2, 0.2, 0.18), "fluff_dark", "body", k=0.04)
    body.rough(0.012, 13)
    head = m.layer("head", 250, voxel=0.012, density=1.5)
    head.ball((0.44, 0, 1.8), (0.16, 0.18, 0.155), "fluff", "head")
    both(lambda y: head.ball((0.5, 0.115 * y, 1.82), (0.085, 0.085, 0.1), "eye", "head"))
    head.ball((0.58, 0, 1.72), (0.05, 0.06, 0.04), "fluff_dark", "head", k=0.02)

    feelers = m.layer("feelers", 170, voxel=0.0125, density=0.7)

    def feeler(y):
        bone = "feelerL" if y > 0 else "feelerR"
        feelers.tube([(0.46, 0.08 * y, 1.92), (0.6, 0.16 * y, 2.1), (0.68, 0.28 * y, 2.2)], [0.03, 0.03, 0.026], "leg", bone, k=0.012)
        # Broad plumes like small ferns.
        feelers.limb((0.6, 0.16 * y, 2.1), (0.78, 0.36 * y, 2.24), 0.035, 0.075, "fluff", bone, k=0.02, flat=1.8)
        feelers.limb((0.78, 0.36 * y, 2.24), (0.8, 0.56 * y, 2.2), 0.075, 0.02, "fluff", bone, k=0.02, flat=1.8)

    both(feeler)
    legs = m.layer("legs", 110, voxel=0.0125, density=0.4)
    for x in (0.28, 0.14):
        both(lambda y: legs.tube([(x, 0.12 * y, 1.54), (x + 0.1, 0.2 * y, 1.42), (x + 0.03, 0.15 * y, 1.28)], [0.034, 0.03, 0.02], "leg", "legs"))


def _lamp(m):
    """The belly is a lantern: warm glass between dark ribs."""
    lamp = m.layer("lamp", 440, voxel=0.0135, density=0.9)
    lamp.at(WAIST, LEAN)
    lamp.lathe((0, 0, 0), [(0, 0.06), (0.1, 0.05), (0.19, -0.06), (0.17, -0.09), (0, -0.05)], "rib", "lamp1", r=0.012)
    lamp.lathe((0, 0, 0), [(0, -0.05), (0.15, -0.08), (0.265, -0.24), (0.285, -0.38), (0.23, -0.55), (0.12, -0.66), (0, -0.68)], "lamp", "lamp1", r=0.012, bend=("lamp2", -0.2, -0.5))
    lamp.ball((0, 0, -0.38), (0.4, 0.4, 0.1), "lamp_hot", op="paint")
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        d = np.array([math.cos(a), math.sin(a), 0])
        spots = [d * r + np.array([0, 0, z]) for r, z in ((0.17, -0.09), (0.27, -0.24), (0.29, -0.38), (0.235, -0.55), (0.12, -0.665))]
        lamp.tube(spots, [0.022, 0.028, 0.03, 0.026, 0.02], "rib", ["lamp1", "lamp1", "lamp2", "lamp2"], k=0.01)
    lamp.lathe((0, 0, 0), [(0, -0.62), (0.13, -0.64), (0.15, -0.69), (0.07, -0.74), (0.03, -0.86), (0, -0.88)], "rib", "lamp2", r=0.01)
    lamp.at()


# Outlines seen from above, x forward and y outward from the body.
WING = [(0.2, 0.05), (0.42, 0.3), (0.58, 0.68), (0.6, 1.02), (0.5, 1.28), (0.36, 1.33), (0.26, 1.22), (0.1, 1.2), (0.02, 1.06), (-0.12, 1.02), (-0.18, 0.85), (-0.24, 0.55), (-0.16, 0.2), (0.0, 0.05)]
HIND = [(0.02, 0.05), (0.0, 0.4), (-0.12, 0.78), (-0.3, 0.86), (-0.42, 0.78), (-0.5, 0.86), (-0.68, 0.74), (-0.62, 0.56), (-0.66, 0.38), (-0.5, 0.2), (-0.26, 0.05)]


def _wings(m):
    for name, outline, foot, color, tris, tilt in (("fore", WING, (0.0, 0.1, 1.86), "wing", 230, 6), ("rear", HIND, (-0.04, 0.1, 1.79), "wing_back", 150, 1)):
        layer = m.layer(name, tris, voxel=0.0165, density=0.8, hidden=False)

        def side(y):
            layer.at(np.array(foot) * (1, y, 1), turn(x=tilt * y))
            layer.prism((0, 0, 0), [(px, py * y) for px, py in outline], 0.045, color, None, r=0.018)

        both(side)
        layer.at()
        bone = "wing" if name == "fore" else "hind"

        def weigh(p, bone=bone):
            left = p[:, 1] > 0
            far = ramp(0.45, 1.0, np.abs(p[:, 1])) if bone == "wing" else np.zeros(len(p))
            out = {}
            for s, mask in (("L", left), ("R", ~left)):
                out[bone + s] = mask * (1 - far)
                out["tip" + s] = mask * far
            return out

        layer.weigh = weigh


def decorate(c):
    x, y = c.p[:, 0], np.abs(c.p[:, 1])
    dust = noise(c.p, 9, 9, 9, 4.0)
    fore = c.on("fore")
    # Veins fan out from the root, a moon sits in the middle, the border is dark with pale dots.
    ang = np.arctan2(y - 0.05, x + 0.25)
    veins = np.abs(np.sin(ang * 11))
    c.brush(fore * ramp(0.25, 0.08, veins) * ramp(0.2, 0.5, y), "#a9546a", 0.6)
    c.brush(fore * ramp(0.35, 0.1, y), "#f4e3c4", 0.9)
    border = np.hypot((x - 0.18) / 0.44, (y - 0.68) / 0.62)
    c.brush(fore * ramp(0.86, 0.94, border + 0.08 * dust), "#5d3a4a", 0.95)
    moon = np.hypot(x - 0.27, y - 0.84)
    c.brush(fore * ramp(0.175, 0.165, moon), "#5d3a4a", 0.9)
    c.brush(fore * ramp(0.145, 0.135, moon), "#ffd98a", 1.0)
    c.brush(fore * ramp(0.085, 0.075, np.hypot(x - 0.31, y - 0.86)), "#8d3f4e", 1.0)
    c.brush(fore * ramp(0.03, 0.02, np.abs(y - 0.45 - 0.1 * np.sin(x * 9))), "#f4e3c4", 0.75)
    rear = c.on("rear")
    c.brush(rear * ramp(0.03, 0.02, np.abs(np.hypot(x + 0.05, y) - 0.52)), "#f0b98a", 0.8)
    c.brush(rear * ramp(0.06, 0.05, np.hypot(x + 0.4, y - 0.6)), "#ffd98a", 0.9)
    c.brush(rear * ramp(0.3, 0.12, y), "#e8c3a0", 0.7)
    fluff = c.on(color="fluff")
    hair = noise(c.p, 24, 24, 14, 2.0)
    c.brush(fluff * ramp(0.48, 0.34, hair), "#c9a27c", 0.55)
    shine = c.on("head", "eye")
    c.brush(shine * ramp(0.03, 0.02, np.hypot(c.p[:, 1] - np.sign(c.p[:, 1]) * 0.15, c.p[:, 2] - 1.87)), "#ffffff", 1.0)


# Movement. The clips move everything up and down together: wings push, the heavy lamp follows late.

def _beat(p, t, beats, wide=36.0, middle=4.0, back=0.0):
    a = middle + wide * wave(t, beats)
    b = 22 * wave(t, beats, -0.18)
    for s, y in (("L", 1), ("R", -1)):
        p.rot("wing" + s, x=a * y, z=back * y).rot("tip" + s, x=b * y).rot("hind" + s, x=(middle + wide * 0.7 * wave(t, beats, -0.1)) * y, z=back * 0.6 * y)
    return wave(t, beats, 0.25)


def _hang(p, swing=0.0, side=0.0):
    p.rot("lamp1", y=swing, x=side).rot("lamp2", y=swing * 0.7, x=side * 0.7).rot("legs", y=swing * 0.8, x=side)


def _feel(p, y=0.0, z=0.0):
    p.rot("feelerL", y=y, z=z).rot("feelerR", y=y, z=-z)


def idle(p, t):
    push = _beat(p, t, 5)
    p.move("root", z=0.07 * wave(t) - 0.03 * push, y=0.05 * wave(t, 1, 0.25)).rot("body", x=-3 * wave(t, 1, 0.25), y=-2)
    p.rot("head", z=10 * wave(t, 1, 0.1), y=3 * wave(t))
    _hang(p, 5 * wave(t, 1, 0.3), 6 * wave(t, 1, 0.1))
    _feel(p, 6 * wave(t, 2, 0.2), 5 * wave(t, 1, 0.6))


def run(p, t):
    push = _beat(p, t, 3, 42, 6, 8)
    p.move("root", z=0.05 * wave(t) - 0.04 * push).rot("body", y=20 + 3 * push, x=4 * wave(t, 1, 0.2)).rot("head", y=-12)
    _hang(p, 14 + 5 * wave(t, 1, 0.3), 4 * wave(t))
    _feel(p, -16 + 5 * wave(t, 3), 6)


def attack(p, t):
    """Swings the lamp forward under itself and lets a gulp of light go."""
    back = float(keys(t, (0, 0), (0.32, 1), (0.46, -1), (0.66, -0.7), (1, 0)))
    throw = max(0.0, -back)
    push = _beat(p, t, 3, 26, 10 + 26 * max(0, back) - 14 * throw, -10 * throw)
    p.move("root", z=0.08 * max(0, back) - 0.03 * push, x=-0.1 * back).rot("body", y=16 * back)
    p.rot("head", y=-12 * back)
    _hang(p, 40 * back)
    _feel(p, 24 * back, -8 * throw)


def death(p, t):
    """The wings fold up, it tumbles down and lies beside its lamp."""
    fall = min(1.0, t / 0.55)
    drop = fall * fall
    bump = 0.07 * math.sin(math.pi * min(1, max(0, (t - 0.55) / 0.2)))
    fold = ease(t / 0.5)
    settle = ease((t - 0.55) / 0.25)
    p.move("root", z=-1.4 * drop + bump, x=0.1 * drop).rot("body", x=76 * ease(t / 0.6), y=20 * drop * (1 - settle), z=18 * drop)
    flutter = wave(t, 9) * 12 * (1 - fall)
    p.rot("wingL", x=52 * fold + flutter - 26 * settle, z=20 * fold).rot("tipL", x=14 * fold - 20 * settle)
    p.rot("wingR", x=-56 * fold - flutter - 14 * settle, z=-20 * fold).rot("tipR", x=-20 * fold)
    p.rot("hindL", x=44 * fold - 30 * settle).rot("hindR", x=-50 * fold - 20 * settle)
    p.rot("head", y=14 * fold, x=-10 * settle)
    _hang(p, -18 * fold + 8 * settle, -8 * settle)
    _feel(p, 30 * fold, 10 * fold)


def build():
    m = Model("lamp_moth", PALETTE, texture=256)
    m.skeleton = skeleton()
    m.extent = 1.5
    m.ao_reach = 0.3
    m.gradient = (0.9, 1.06)
    m.sockets = {"muzzle": ("lamp2", WAIST + LEAN @ np.array([0, 0, -0.8])), "chest": ("body", (0.1, 0, 1.7)), "lamp": ("lamp2", WAIST + LEAN @ np.array([0, 0, -0.4]))}
    _body(m)
    _lamp(m)
    _wings(m)
    m.decorate = decorate
    m.clips = [
        Clip("idle", 1.6, idle, loop=True, rate=30),
        Clip("run", 0.8, run, loop=True, rate=30),
        Clip("attack", 0.9, attack, marks={"hit": 0.42}, rate=30),
        Clip("death", 1.0, death, rate=24),
    ]
    return enlarge(m, 0.85)
