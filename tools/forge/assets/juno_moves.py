"""How Juno moves: upright and economical. The rifle leads, the body follows."""

import math

import numpy as np

from forge.body import basis as frame
from forge.body import carry, gait, grab, legs
from forge.body import wave as SIN
from forge.rig import Clip, ease, keys

TRIGGER = np.array([-0.07, 0, -0.045])
SUPPORT = np.array([0.24, 0, -0.035])


def rifle(p, origin, direction, roll=0.0, right=TRIGGER, left=SUPPORT):
    """Places the rifle and lets both hands reach for it. `origin` is given relative to the resting chest."""
    r, c = p.world("chest")
    place = c + r @ (np.asarray(origin, float) - p.skeleton.heads[p.skeleton.index("chest")])
    basis = frame(r @ np.asarray(direction, float), roll)
    level(p, place, basis, right, left)


def level(p, place, basis, right=TRIGGER, left=SUPPORT):
    """Like `rifle`, but in model space."""
    carry(p, "rifle", place, basis)
    for side, grip in (("R", right), ("L", left)):
        if grip is not None:
            grab(p, side, place + basis @ np.asarray(grip), basis[:, 0])


def stance(p, left=(0.12, 0.17), right=(-0.16, -0.17)):
    legs(p, (left[0], left[1], 0.12), (right[0], right[1], 0.12))


def cloth(p, back=0.0, front=0.0, side=0.0):
    p.rot("skirtB", x=side, y=back).rot("skirtB2", x=side, y=back * 0.8).rot("skirtF", y=-front)
    p.rot("veil1", y=back * 0.35, x=side * 0.5).rot("veil2", y=back * 0.7, x=side).rot("veil3", y=back * 0.6, x=side)


def idle(p, t):
    """Rifle upright beside her like a church staff, one hand on the powder horn."""
    b = SIN(t)
    p.move("hips", z=-0.012 + 0.008 * b, y=0.03).rot("hips", x=2)
    p.rot("spine", y=-1.5 + 0.8 * b, x=-3, z=4).rot("chest", y=-2 + 1.2 * b, z=3)
    p.rot("head", y=3 - 1.6 * b, z=-8 + 7 * ease((SIN(t, 1, 0.1) + 1) / 2), x=1)
    cloth(p, back=1.5 * SIN(t, 1, 0.2) + 2, front=1, side=1.5 * SIN(t, 1, 0.4))
    stance(p, (0.1, 0.18), (-0.06, -0.16))
    basis = frame((0.05, -0.02, 1.0))
    basis = np.stack([np.array([0.06, -0.05 - 0.008 * b, 0.99]), np.array([0.0, 1.0, 0.05]), np.array([-1.0, 0, 0.06])], axis=1)
    basis[:, 0] /= np.linalg.norm(basis[:, 0])
    basis[:, 2] = np.cross(basis[:, 0], basis[:, 1])
    basis[:, 2] /= np.linalg.norm(basis[:, 2])
    basis[:, 1] = np.cross(basis[:, 2], basis[:, 0])
    level(p, np.array([0.3, -0.42, 0.53]), basis, right=(0.72, 0, 0.0), left=None)
    grab(p, "L", p.place("hips", (0.13, 0.4, 0.98)), np.array([0.5, -0.2, 0.75]), out=0.9, drop=0.4)


def ready(p, t):
    b = SIN(t)
    p.move("hips", z=-0.05 + 0.005 * b, x=-0.02).rot("hips", z=-12)
    p.rot("spine", y=3, z=-10).rot("chest", y=2 + 0.6 * b, z=-20)
    p.rot("head", z=36, y=2, x=6)
    cloth(p, back=3 + SIN(t, 1, 0.2), front=2)
    stance(p, (0.24, 0.16), (-0.24, -0.2))
    aim(p, 0.0)


def aim(p, kick, rise=0.0, low=0.0):
    """Rifle level at the shoulder, whatever the chest does."""
    _, c = p.world("chest")
    place = c + np.array([0.40 - kick, -0.15, 0.13 - low])
    level(p, place, frame((1, 0, rise)))


def run(p, t):
    """Quick steps under a wide robe. Upper body stays calm, rifle across the front."""
    s, c = SIN(t), SIN(t, 1, 0.25)
    bounce = abs(SIN(t, 1, 0.08))
    p.move("hips", z=-0.075 + 0.055 * bounce).rot("hips", y=11, z=8 * s, x=2.5 * c)
    p.rot("spine", y=4, z=-7 * s).rot("chest", y=3, z=-9 * s - 6)
    p.rot("head", y=-13, z=8 * s + 6)
    left, right = gait(t)
    legs(p, (left[0], 0.12, left[1]), (right[0], -0.12, right[1]), (left[2], right[2]), knee=1.4)
    p.rot("skirtB", y=24 + 7 * SIN(t, 2, 0.1), x=6 * s).rot("skirtB2", y=16 + 10 * SIN(t, 2, 0.0), x=7 * s).rot("skirtF", y=5 + 4 * SIN(t, 2))
    p.rot("veil1", y=16 + 4 * SIN(t, 2)).rot("veil2", y=24 + 8 * SIN(t, 2, 0.85), x=4 * s).rot("veil3", y=12 + 12 * SIN(t, 2, 0.7), x=6 * s)
    rifle(p, (0.27, -0.12 + 0.02 * s, 1.24 + 0.015 * c), (0.70, 0.62, 0.36 + 0.04 * c), roll=-12)


def attack(first):
    def pose(p, t):
        raise_ = ease(t / 0.26)
        kick = float(keys(t, (0.3, 0), (0.345, 1), (0.52, 0.35), (0.8, 0)))
        turn = -12 if first else -18
        p.move("hips", z=-0.05 - 0.03 * kick, x=-0.02 - 0.09 * kick).rot("hips", z=turn, y=-4 * kick)
        p.rot("spine", y=3 - 9 * kick, z=-10).rot("chest", y=2 - 11 * kick, z=-20 + 6 * kick)
        p.rot("head", z=36, y=3 + 9 * kick, x=9 * raise_)
        cloth(p, back=3 - 9 * kick + 8 * float(keys(t, (0.4, 0), (0.55, 1), (0.9, 0))), front=6 * kick, side=(2 if first else -2) * kick)
        stance(p, (0.24, 0.16), (-0.24 - 0.02 * kick, -0.2))
        aim(p, 0.15 * kick, rise=0.24 * kick + (0.10 if first else -0.06) * (1 - raise_), low=(0.08 if first else 0.13) * (1 - raise_))

    return pose


def ricochet(p, t):
    """Q: shot from a low twist, the barrel tipped sideways."""
    set_ = ease(t / 0.3)
    kick = float(keys(t, (0.38, 0), (0.42, 1), (0.62, 0.3), (0.95, 0)))
    p.move("hips", z=-0.05 - 0.13 * set_ + 0.06 * kick, x=-0.02 + 0.05 * set_ - 0.13 * kick).rot("hips", z=-16)
    p.rot("spine", y=8 * set_ - 14 * kick, z=-10).rot("chest", y=4 - 12 * kick, z=-22 + 10 * kick, x=5 * set_)
    p.rot("head", z=38, y=2 + 8 * kick, x=14 * set_)
    cloth(p, back=8 - 16 * kick, front=8 * kick, side=5 * kick)
    stance(p, (0.36, 0.17), (-0.32, -0.22))
    _, c = p.world("chest")
    level(p, c + np.array([0.42 - 0.22 * kick, -0.14, 0.1]), frame((1, 0.0, 0.3 * kick), roll=24 * set_ * (1 - kick * 0.4)))


def censer(p, t):
    """W: swings the smoking rifle in an arc over her head and lets the incense out."""
    lift = float(keys(t, (0, 0), (0.26, 1), (0.42, 1.0), (1, 0)))
    swing = float(keys(t, (0, 0), (0.22, -0.55), (0.45, 1.0), (0.75, 0.6), (1, 0)))
    p.move("hips", z=-0.05 + 0.03 * lift).rot("hips", z=-6 + 16 * swing)
    p.rot("spine", y=2 - 6 * lift, z=8 * swing).rot("chest", y=2 - 6 * lift, z=-8 + 20 * swing)
    p.rot("head", z=6 - 22 * swing, y=-7 * lift)
    cloth(p, back=5 + 6 * swing, front=4 * lift, side=-9 * swing)
    stance(p, (0.2, 0.18), (-0.2, -0.2))
    _, c = p.world("chest")
    a = math.radians(-70 * swing)
    place = c + np.array([0.24 + 0.1 * lift, -0.12, 0.02 + 0.2 * lift])
    level(p, place, frame((math.cos(a), math.sin(a), 0.25 + 0.7 * lift)))


def recoil(p, t):
    """E: fires point-blank and flies backward, robe first."""
    kick = float(keys(t, (0.08, 0), (0.16, 1), (0.6, 0.8), (1, 0)))
    land = float(keys(t, (0.5, 0), (0.72, 1), (1, 0)))
    p.move("hips", z=-0.06 + 0.12 * kick - 0.26 * land, x=-0.05 * kick).rot("hips", z=-10, y=-34 * kick + 26 * land)
    p.rot("spine", y=16 * kick + 6 * land, z=-10).rot("chest", y=12 * kick, z=-20)
    p.rot("head", z=32, y=10 * kick - 4 * land)
    cloth(p, back=-34 * kick + 12 * land, front=30 * kick, side=2)
    air = kick * (1 - land)
    legs(p, (0.34 + 0.24 * air, 0.16, 0.12 + 0.36 * air), (-0.3 + 0.42 * air, -0.2, 0.12 + 0.2 * air), (-34 * air, -22 * air))
    _, c = p.world("chest")
    level(p, c + np.array([0.42 - 0.16 * kick, -0.16, 0.0]), frame((1, 0, -0.06 + 0.2 * kick)))


def canonize(p, t):
    """R: kneels, takes a long breath, fires. The recoil throws her upright."""
    kneel = float(keys(t, (0, 0), (0.2, 1), (0.66, 1), (0.74, 0.35), (1, 0)))
    kick = float(keys(t, (0.655, 0), (0.69, 1), (0.82, 0.5), (1, 0)))
    breath = SIN(t, 2.2) * 0.4 * kneel
    p.move("hips", z=-0.05 - 0.43 * kneel, x=-0.06 * kneel - 0.24 * kick).rot("hips", z=-14, y=-10 * kick)
    p.rot("spine", y=4 + 7 * kneel - 20 * kick + breath, z=-10).rot("chest", y=3 - 16 * kick, z=-22)
    p.rot("head", z=39, y=2 + 12 * kick, x=13 * kneel)
    cloth(p, back=6 - 24 * kick + 14 * kneel, front=12 * kick - 12 * kneel)
    legs(p, (0.38, 0.17, 0.12), (-0.34 - 0.12 * kneel, -0.19, 0.12 + 0.03 * kneel), (0, 38 * kneel))
    _, c = p.world("chest")
    level(p, c + np.array([0.42 - 0.3 * kick, -0.14, 0.12]), frame((1, 0, 0.46 * kick)))


def stun(p, t):
    s, c = SIN(t), SIN(t, 1, 0.25)
    p.move("hips", z=-0.1, x=0.02 * s, y=0.03 * c).rot("hips", y=6 + 3 * s, x=5 * c)
    p.rot("spine", y=12 + 3 * s, x=4 * c).rot("chest", y=9).rot("head", y=20 + 6 * s, x=11 * c, z=9 * s)
    cloth(p, back=3 * s, front=-4, side=4 * c)
    stance(p, (0.16, 0.2), (-0.14, -0.2))
    rifle(p, (0.26, -0.18, 1.1), (0.72, 0.42, -0.5))


def death(p, t):
    """Sinks to her knees behind the rifle, then tips over sideways."""
    knees = ease(t / 0.38)
    fall = ease((t - 0.42) / 0.4) ** 1.4
    p.move("hips", z=-0.56 * knees - 0.24 * fall, x=0.05 * knees, y=0.3 * fall).rot("hips", y=10 * knees * (1 - fall), x=-82 * fall)
    p.rot("spine", y=14 * knees - 6 * fall, x=-6 * fall).rot("chest", y=12 * knees)
    p.rot("head", y=24 * knees - 8 * fall, x=-6 * fall)
    cloth(p, back=12 * knees, front=-14 * knees, side=6 * fall)
    p.rot("legL", y=-26 * knees + 6 * fall).rot("legR", y=8 * knees + 14 * fall)
    p.rot("shinL", y=92 * knees - 30 * fall).rot("shinR", y=84 * knees - 40 * fall)
    p.rot("footL", y=38 * knees).rot("footR", y=38 * knees)
    side = ease((t - 0.45) / 0.36)
    d = np.array([0.18 + 0.8 * side, -0.05 - 0.55 * side, 1.0 - 0.99 * side])
    place = np.array([0.32, -0.3 - 0.1 * side, 0.55 - 0.47 * side])
    basis = frame(d, roll=70 * side)
    hold = 1 - side
    level(p, place, basis, right=(0.3, 0, 0) if hold > 0.4 else None, left=(0.5, 0, 0) if hold > 0.4 else None)
    if hold <= 0.4:
        p.rot("armR", x=-20, y=-60).rot("foreR", y=-20).rot("armL", y=-45, x=14).rot("foreL", y=-35)


def victory(p, t):
    """Plants the rifle, crosses herself with two fingers, looks up."""
    idle(p, 0.0)
    up = float(keys(t, (0, 0), (0.2, 1), (0.8, 1), (1, 0)))
    p.rot("head", y=-16 * up).rot("chest", y=-5 * up)
    spot = keys(t, (0.0, (0.2, 0.36, 1.0)), (0.2, (0.36, 0.12, 1.95)), (0.36, (0.36, 0.1, 1.42)), (0.5, (0.33, 0.3, 1.55)), (0.64, (0.36, -0.08, 1.55)), (0.8, (0.34, 0.14, 1.5)), (1.0, (0.2, 0.36, 1.0)))
    grab(p, "L", spot, np.array([0.2, -0.1, 0.9]), out=0.8, drop=0.5)


def _upright(p, place, lean=(0.06, -0.05), right=(0.72, 0, 0), left=None):
    """Rifle standing on its butt with the lock turned away from her."""
    x = np.array([lean[0], lean[1], 1.0])
    x /= np.linalg.norm(x)
    z = np.cross(x, [0.0, 1.0, 0.0])
    z /= np.linalg.norm(z)
    level(p, np.asarray(place, float), np.stack([x, np.cross(z, x), z], axis=1), right=right, left=left)


def recall(p, t):
    """Kneels behind the planted rifle and prays until the bells carry her home."""
    b = SIN(t)
    p.move("hips", z=-0.47 + 0.008 * b, x=-0.08).rot("hips", y=3)
    p.rot("spine", y=8 + 0.8 * b).rot("chest", y=7 + 1.4 * b).rot("head", y=19 + 2.5 * b, z=2 * SIN(t, 1, 0.2))
    cloth(p, back=16 + 1.5 * SIN(t, 1, 0.2), front=-10, side=1.5 * SIN(t, 1, 0.45))
    # The veil hangs down although the head is bowed.
    p.rot("veil1", y=-34).rot("veil2", y=-16).rot("veil3", y=-6)
    legs(p, (0.32, 0.17, 0.12), (-0.42, -0.17, 0.15), (0, 38))
    _upright(p, (0.42, 0.0, 0.53), lean=(-0.02, 0.012 * b), right=(0.4, 0, 0), left=(0.54, 0, 0))


def taunt(p, t):
    """Throws the rifle up, lets it turn once like a baton, catches it on target and waves the enemy closer."""
    out = float(keys(t, (0, 0), (0.12, 1), (0.86, 1), (1, 0)))
    dip = float(keys(t, (0.04, 0), (0.13, 1), (0.22, 0), (0.47, 0), (0.54, 0.8), (0.64, 0), (1, 0)))
    point = float(keys(t, (0.48, 0), (0.58, 1), (0.84, 1), (0.96, 0)))
    p.move("hips", z=-0.012 - 0.09 * dip, y=0.03).rot("hips", x=2 * (1 - point), z=-16 * point, y=3 * dip)
    p.rot("spine", y=-1.5 + 6 * dip, x=-3 * (1 - point), z=4 - 10 * point).rot("chest", y=-2 - 3 * out + 5 * dip, z=3 - 14 * point)
    fly = min(1.0, max(0.0, (t - 0.17) / 0.33))
    p.rot("head", y=3 - 16 * math.sin(math.pi * fly) * out, z=-8 + 40 * point, x=9 * point)
    cloth(p, back=2 + 7 * dip, front=1, side=-4 * point)
    stance(p, (0.1 + 0.1 * point, 0.18), (-0.06 - 0.12 * point, -0.16))
    # Upright, one turn backward in the air, then level.
    angle = float(keys(t, (0, 87), (0.15, 96), (0.17, 96), (0.5, -264), (0.58, -358), (0.84, -358), (1, -273)))
    grip = keys(t, (0, (0.34, -0.45, 1.25)), (0.13, (0.42, -0.36, 1.08)), (0.2, (0.44, -0.34, 1.3)), (0.5, (0.44, -0.34, 1.26)), (0.58, (0.46, -0.3, 1.4)), (0.84, (0.46, -0.3, 1.4)), (1, (0.34, -0.45, 1.25)))
    along = float(keys(t, (0, 0.72), (0.13, 0.4), (0.17, 0.25), (0.5, 0.1), (0.58, -0.07), (0.84, -0.07), (1, 0.72)))
    a = math.radians(angle)
    x = np.array([math.cos(a), -0.05 * out, math.sin(a)])
    x /= np.linalg.norm(x)
    z = np.cross(x, [0.0, 1.0, 0.0])
    z /= np.linalg.norm(z)
    basis = np.stack([x, np.cross(z, x), z], axis=1)
    place = grip - basis @ np.array([along, 0, 0]) + np.array([0, 0, 0.62 * math.sin(math.pi * fly)])
    held = fly <= 0.02 or fly >= 0.98
    level(p, place, basis, right=(along, 0, -0.045 * point) if held else None, left=None)
    if not held:
        grab(p, "R", grip, np.array([0.25, 0, 1.0]))
    # Two fingers call the enemy, twice.
    come = 0.5 - 0.5 * math.cos(math.tau * 2 * min(1, max(0, (t - 0.62) / 0.22)))
    rest = p.place("hips", (0.13, 0.4, 0.98))
    call = np.array([0.58 - 0.16 * come, 0.36, 1.36 + 0.12 * come])
    grab(p, "L", rest * (1 - point) + call * point, np.array([0.5 - 0.7 * point * come, -0.2, 0.75]), out=0.9, drop=0.4)


def clips():
    return [
        Clip("idle", 3.6, idle, loop=True, rate=15),
        Clip("ready", 2.4, ready, loop=True, rate=15),
        Clip("run", 0.62, run, loop=True, marks={"stride": 2.96}),
        Clip("attack1", 0.8, attack(True), marks={"hit": 0.31}),
        Clip("attack2", 0.8, attack(False), marks={"hit": 0.31}),
        Clip("castQ", 0.75, ricochet, marks={"hit": 0.39}),
        Clip("castW", 0.8, censer, marks={"hit": 0.4}),
        Clip("castE", 0.62, recoil, marks={"hit": 0.09}),
        Clip("castR", 1.5, canonize, marks={"hit": 0.66}),
        Clip("stun", 1.1, stun, loop=True, rate=20),
        Clip("death", 1.3, death),
        Clip("victory", 3.2, victory, rate=20),
        Clip("recall", 2.8, recall, loop=True, rate=15),
        Clip("taunt", 2.6, taunt),
    ]
