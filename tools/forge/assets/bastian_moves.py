"""How Bastian moves: he has all day, and he has walked all his life. The crook does the talking."""

import math

import numpy as np

from forge.body import carry, gait, grab, legs, wave
from forge.rig import Clip, ease, keys

SIZE = 1.16
# The iron tip is this far below the middle of the crook.
REACH = 1.42


def crook(p, place, up, ahead=(1, 0, 0), right=0.1, left=None, out=0.65, drop=0.6):
    """`up` is the direction of the shaft, `ahead` where the hook looks. The hands sit at heights along the shaft, None lets go."""
    place = np.asarray(place, float)
    z = np.asarray(up, float) / np.linalg.norm(up)
    x = np.asarray(ahead, float)
    x = x - z * (x @ z)
    x /= max(np.linalg.norm(x), 1e-6)
    rotation = np.stack([x, np.cross(z, x), z], axis=1)
    carry(p, "crook", place, rotation)
    for side, at in (("R", right), ("L", left)):
        if at is not None:
            grab(p, side, place + z * at, z, out=out, drop=drop, size=SIZE)


def planted(p, x, y, lean=(0.0, 0.0), ahead=(1, 0, 0), right=0.1, left=None, **more):
    """The crook stands on the ground at (x, y) and leans by the given amounts."""
    up = np.array([lean[0], lean[1], 1.0])
    up /= np.linalg.norm(up)
    crook(p, np.array([x, y, 0.02]) + up * REACH, up, ahead, right, left, **more)


def stance(p, left=(0.16, 0.21), right=(-0.14, -0.22), pitch=(0, 0)):
    legs(p, (left[0], left[1], 0.13), (right[0], right[1], 0.13), pitch, wide=0.3)


def fleece(p, back=0.0, sides=0.0, sway=0.0):
    p.rot("cloakB", y=back, x=sway).rot("cloakB2", y=back * 0.8, x=sway * 0.8)
    p.rot("cloakL", x=-sides + sway * 0.6, y=back * 0.3).rot("cloakR", x=sides + sway * 0.6, y=back * 0.3)
    p.rot("scarf", y=back * 0.35, x=sway * 0.8).rot("hood", y=-back * 0.25)


def free(p, point, axis, out=0.6, drop=0.6):
    grab(p, "L", np.asarray(point, float), axis, out=out, drop=drop, size=SIZE)


def idle(p, t):
    """Leans on the crook and looks over the flock. All there."""
    b = wave(t)
    p.move("hips", z=-0.03 + 0.012 * b, y=-0.06).rot("hips", x=4, z=6)
    p.rot("spine", y=3 + b, x=-2).rot("chest", y=4 + 1.4 * b, z=-6, x=-3).rot("head", y=2 - 1.6 * b, z=-6 + 20 * wave(t, 1, 0.1), x=2)
    fleece(p, back=1.5 * b, sides=1 + b, sway=wave(t, 1, 0.3))
    stance(p, (0.12, 0.24), (-0.02, -0.18))
    planted(p, 0.36, -0.5, (-0.06, 0.06), right=0.16)
    free(p, (0.24, 0.36, 1.27 + 0.01 * b), (0.4, 0.3, 0.9), out=1.1)


def ready(p, t):
    b = wave(t)
    p.move("hips", z=-0.12 + 0.014 * b).rot("hips", z=-24, y=4)
    p.rot("spine", y=5).rot("chest", y=4 + 1.2 * b, z=-8).rot("head", y=-4, z=28)
    fleece(p, back=4 + b, sides=3)
    stance(p, (0.3, 0.2), (-0.32, -0.26), (0, 8))
    crook(p, (0.42, -0.02 + 0.01 * b, 1.44 + 0.02 * b), (0.62, 0.36, 0.72), (1, 0, -0.6), right=-0.38, left=0.26)


def run(p, t):
    """Long steps, the crook swings along like a third leg."""
    s, c = wave(t), wave(t, 1, 0.25)
    bounce = abs(wave(t, 1, 0.08))
    p.move("hips", z=-0.09 + 0.1 * bounce, y=0.03 * c).rot("hips", y=12, z=9 * s, x=4 * c)
    p.rot("spine", y=6, z=-7 * s).rot("chest", y=5, z=-10 * s).rot("head", y=-16, z=8 * s)
    fleece(p, back=22 + 7 * wave(t, 2, 0.1), sides=7 + 3 * bounce, sway=4 * s)
    p.rot("skirtB", y=22 + 8 * wave(t, 2, 0.1)).rot("skirtF", y=-6)
    left, right = gait(t, step=0.5, ground=0.13, lift=0.33)
    legs(p, (left[0], 0.17, left[1]), (right[0], -0.17, right[1]), (left[2], right[2]), wide=0.2)
    _, chest = p.world("chest")
    # The right hand carries the crook at its middle, the hook leads.
    k = wave(t, 1, 0.0)
    crook(p, chest + np.array([0.2 + 0.2 * k, -0.56, -0.32 + 0.05 * abs(k)]), (0.88, 0.06, 0.42 + 0.12 * k), (0.2, 0, -1), right=0.0, drop=0.9)
    j = wave(t, 1, 0.5)
    free(p, chest + np.array([0.06 + 0.4 * j, 0.42, -0.4 + 0.14 * max(0, j) + 0.03]), (-0.25 - 0.6 * max(0, j), -0.25, 1), out=0.7, drop=0.5)


def sweep(p, t):
    """The hook comes around from the right, low and wide."""
    back = float(keys(t, (0, 0), (0.24, 1), (0.38, 0), (1, 0)))
    out = float(keys(t, (0.24, 0), (0.4, 1), (0.6, 0.85), (1, 0)))
    p.move("hips", z=-0.12 - 0.04 * back - 0.05 * out, x=-0.05 * back + 0.09 * out).rot("hips", z=-24 - 14 * back + 32 * out, y=4 + 5 * out)
    p.rot("spine", y=5 + 3 * out, z=-8 * back + 9 * out).rot("chest", y=4 + 4 * out, z=-8 - 18 * back + 24 * out).rot("head", y=-4, z=28 + 30 * back - 42 * out)
    fleece(p, back=4 + 10 * out, sides=3 + 8 * back, sway=9 * back - 9 * out)
    stance(p, (0.36, 0.22), (-0.34, -0.26), (0, 8 + 14 * out))
    place = keys(t, (0, (0.42, -0.02, 1.44)), (0.24, (0.06, -0.46, 1.62)), (0.32, (0.5, -0.4, 1.36)), (0.4, (0.72, 0.08, 1.2)), (0.6, (0.6, 0.3, 1.2)), (1, (0.42, -0.02, 1.44)))
    up = keys(t, (0, (0.62, 0.36, 0.72)), (0.24, (-0.3, -0.75, 0.7)), (0.32, (0.7, -0.75, 0.2)), (0.4, (1, 0.12, -0.06)), (0.6, (0.62, 0.8, 0.0)), (1, (0.62, 0.36, 0.72)))
    crook(p, place, up, keys(t, (0, (1, 0, -0.6)), (0.24, (0.6, 0.6, 0)), (0.4, (0, 1, 0)), (0.6, (-0.6, 0.9, 0)), (1, (1, 0, -0.6))), right=-0.38, left=0.12, out=0.8)


def jab(p, t):
    """The iron foot of the crook, straight into the shin of somebody who thought it was over."""
    back = float(keys(t, (0, 0), (0.22, 1), (0.36, 0), (1, 0)))
    out = float(keys(t, (0.22, 0), (0.36, 1), (0.55, 0.8), (1, 0)))
    p.move("hips", z=-0.12 - 0.05 * out, x=-0.07 * back + 0.13 * out).rot("hips", z=-24 + 10 * back + 14 * out, y=4 + 5 * out)
    p.rot("spine", y=5 + 3 * out, z=8 * back + 4 * out).rot("chest", y=4 + 5 * out, z=-8 + 14 * back + 10 * out).rot("head", y=-4, z=28 - 20 * back - 24 * out)
    fleece(p, back=4 + 12 * out, sides=3, sway=-6 * back)
    stance(p, (0.4, 0.22), (-0.34, -0.26), (0, 8 + 18 * out))
    place = keys(t, (0, (0.42, -0.02, 1.44)), (0.22, (0.1, -0.12, 1.48)), (0.36, (0.86, -0.02, 1.26)), (0.55, (0.76, -0.02, 1.28)), (1, (0.42, -0.02, 1.44)))
    up = keys(t, (0, (0.62, 0.36, 0.72)), (0.14, (0.0, 0.3, 1)), (0.22, (-0.86, 0.12, 0.48)), (0.36, (-0.98, 0.02, 0.2)), (0.55, (-0.95, 0.02, 0.28)), (0.78, (0, 0.3, 1)), (1, (0.62, 0.36, 0.72)))
    crook(p, place, up, keys(t, (0, (1, 0, -0.6)), (0.22, (0.4, 0, 1)), (0.55, (0.4, 0, 1)), (1, (1, 0, -0.6))), right=0.2, left=-0.36, out=0.8)


def send(p, t):
    """Q: go, says the whole arm."""
    back = float(keys(t, (0, 0), (0.26, 1), (0.4, 0), (1, 0)))
    out = float(keys(t, (0.26, 0), (0.42, 1), (0.7, 0.9), (1, 0)))
    p.move("hips", z=-0.12 + 0.02 * back - 0.06 * out, x=-0.06 * back + 0.12 * out).rot("hips", z=-24 - 8 * back + 22 * out, y=4 - 5 * back + 7 * out)
    p.rot("spine", y=5 - 8 * back + 5 * out, z=-6 * back + 8 * out).rot("chest", y=4 - 9 * back + 8 * out, z=-8 - 14 * back + 18 * out).rot("head", y=-4 + 4 * back - 8 * out, z=28 + 18 * back - 26 * out)
    fleece(p, back=4 + 16 * out - 5 * back, sides=3 + 8 * back, sway=6 * back - 6 * out)
    stance(p, (0.42, 0.22), (-0.34, -0.26), (0, 8 + 20 * out))
    place = keys(t, (0, (0.42, -0.02, 1.44)), (0.26, (0.02, -0.52, 2.0)), (0.35, (0.5, -0.4, 1.96)), (0.42, (0.86, -0.22, 1.5)), (0.7, (0.84, -0.22, 1.52)), (1, (0.42, -0.02, 1.44)))
    up = keys(t, (0, (0.62, 0.36, 0.72)), (0.26, (-0.7, -0.15, 0.72)), (0.35, (0.35, -0.05, 1)), (0.42, (1, 0.03, 0.12)), (0.7, (1, 0.03, 0.16)), (1, (0.62, 0.36, 0.72)))
    crook(p, place, up, keys(t, (0, (1, 0, -0.6)), (0.26, (0.7, 0, 0.7)), (0.42, (0.1, 0, -1)), (0.7, (0.1, 0, -1)), (1, (1, 0, -0.6))), right=-0.3, left=0.26 if t < 0.1 or t > 0.9 else None, out=0.8)
    if 0.1 <= t <= 0.9:
        # Two fingers at the mouth: the whistle.
        _, head = p.world("head")
        lips = p.place("head", np.array([0.33, 0.1, 2.02]))
        away = np.array([0.1, 0.62, 1.4])
        k = float(keys(t, (0.1, 0), (0.24, 1), (0.44, 1), (0.62, 0), (0.9, 0)))
        free(p, away + (lips - away) * k, (0.1 * (1 - k), -0.4 * k, 1), out=0.9, drop=0.5)


def gather(p, t):
    """W: the iron foot knocks on the ground. Come here."""
    up = float(keys(t, (0, 0), (0.18, 1), (0.32, 0), (1, 0)))
    hit = float(keys(t, (0.2, 0), (0.32, 1), (0.6, 0.8), (1, 0)))
    p.move("hips", z=-0.12 + 0.09 * up - 0.06 * hit).rot("hips", z=-24 + 18 * hit, y=4 - 3 * up + 4 * hit)
    p.rot("spine", y=5 - 6 * up + 4 * hit).rot("chest", y=4 - 8 * up + 5 * hit, z=-8 + 6 * hit).rot("head", y=-4 - 6 * up + 2 * hit, z=28 - 22 * hit)
    fleece(p, back=4 + 8 * hit - 4 * up, sides=3 + 12 * hit)
    stance(p, (0.28, 0.22), (-0.3, -0.26), (0, 8))
    place = keys(t, (0, (0.42, -0.02, 1.44)), (0.18, (0.46, -0.28, 1.86)), (0.32, (0.48, -0.32, 1.44)), (0.6, (0.48, -0.32, 1.44)), (1, (0.42, -0.02, 1.44)))
    crook(p, place, keys(t, (0, (0.62, 0.36, 0.72)), (0.18, (0.02, 0.03, 1)), (0.6, (0.0, 0.03, 1)), (1, (0.62, 0.36, 0.72))), keys(t, (0, (1, 0, -0.6)), (0.18, (1, 0, 0)), (0.6, (1, 0, 0)), (1, (1, 0, -0.6))), right=-0.1 + 0.05 * up, left=float(keys(t, (0, 0.26), (0.18, 0.2), (0.6, 0.2), (1, 0.26))), out=0.8)


def hook(p, t):
    """E: out with the hook, and then the whole man turns and somebody comes along."""
    out = float(keys(t, (0, 0), (0.12, -0.5), (0.27, 1), (0.36, 0.8), (0.62, 0), (1, 0)))
    swing = float(keys(t, (0.3, 0), (0.62, 1), (0.78, 1), (1, 0)))
    p.move("hips", z=-0.12 - 0.1 * max(0, out) - 0.08 * math.sin(swing * math.pi), x=0.12 * out).rot("hips", z=-24 + 22 * max(0, out) - 78 * swing, y=4 + 7 * max(0, out) - 5 * swing)
    p.rot("spine", y=5 + 6 * max(0, out) - 6 * swing, z=-16 * swing).rot("chest", y=4 + 7 * max(0, out) - 8 * swing, z=-8 + 12 * max(0, out) - 26 * swing).rot("head", y=-4, z=28 - 20 * max(0, out) + 40 * swing)
    fleece(p, back=4 + 14 * max(0, out) + 12 * math.sin(swing * math.pi), sides=3 + 12 * swing, sway=-16 * math.sin(swing * math.pi))
    stance(p, (0.4, 0.24), (-0.36, -0.28), (-6 * swing, 8 + 12 * max(0, out)))
    place = keys(t, (0, (0.42, -0.02, 1.44)), (0.12, (0.2, -0.1, 1.5)), (0.27, (1.05, -0.06, 1.2)), (0.36, (0.9, -0.1, 1.2)), (0.5, (0.36, -0.82, 1.5)), (0.62, (-0.36, -0.72, 1.6)), (0.78, (-0.38, -0.7, 1.5)), (1, (0.42, -0.02, 1.44)))
    up = keys(t, (0, (0.62, 0.36, 0.72)), (0.12, (0.9, 0.1, 0.4)), (0.27, (1, 0.0, -0.1)), (0.36, (1, 0, 0.0)), (0.5, (0.35, -1, 0.3)), (0.62, (-0.85, -0.5, 0.2)), (0.78, (-0.9, -0.45, -0.05)), (0.9, (0.1, -0.2, 1)), (1, (0.62, 0.36, 0.72)))
    crook(p, place, up, keys(t, (0, (1, 0, -0.6)), (0.12, (0, 0.3, -1)), (0.36, (0, 0.3, -1)), (0.5, (-0.5, 0, -1)), (0.62, (0, 0.3, -1)), (0.78, (0, 0.3, -1)), (1, (1, 0, -0.6))), right=-0.42, left=float(keys(t, (0, 0.26), (0.27, -0.02), (0.78, 0.0), (1, 0.26))), out=0.8)


def stampede(p, t):
    """R: far back, a call that echoes from the hills, and then everything comes."""
    up = float(keys(t, (0, 0), (0.24, 1), (0.42, 1), (0.52, 0), (1, 0)))
    out = float(keys(t, (0.42, 0), (0.54, 1), (0.8, 0.95), (1, 0)))
    shake = wave(t, 9) * up
    p.move("hips", z=-0.12 + 0.13 * up - 0.1 * out, x=-0.05 * up + 0.14 * out).rot("hips", z=-24 + 14 * up + 20 * out, y=4 - 9 * up + 8 * out)
    p.rot("spine", y=5 - 12 * up + 6 * out).rot("chest", y=4 - 15 * up + 10 * out + shake, z=-8 + 8 * up + 6 * out).rot("head", y=-4 - 20 * up - 6 * out, z=28 - 22 * up - 26 * out)
    fleece(p, back=4 - 8 * up + 24 * out, sides=3 + 14 * up + 4 * out, sway=2 * shake)
    stance(p, (0.44, 0.24), (-0.36, -0.28), (0, 8 + 20 * out))
    place = keys(t, (0, (0.42, -0.02, 1.44)), (0.24, (0.12, -0.3, 2.42)), (0.42, (0.1, -0.3, 2.44)), (0.49, (0.6, -0.24, 2.0)), (0.54, (0.94, -0.16, 1.42)), (0.8, (0.92, -0.16, 1.44)), (1, (0.42, -0.02, 1.44)))
    direction = keys(t, (0, (0.62, 0.36, 0.72)), (0.24, (-0.24, 0.3, 1)), (0.42, (-0.3, 0.3, 1)), (0.49, (0.6, 0.15, 0.8)), (0.54, (1, 0.02, 0.04)), (0.8, (1, 0.02, 0.08)), (1, (0.62, 0.36, 0.72)))
    crook(p, place, direction, keys(t, (0, (1, 0, -0.6)), (0.24, (1, 0, 0.2)), (0.42, (1, 0, 0.2)), (0.54, (0.1, 0, -1)), (0.8, (0.1, 0, -1)), (1, (1, 0, -0.6))), right=-0.42, left=0.16, out=0.9, drop=0.3)


def stun(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.17, y=0.05 * c, x=0.03 * s).rot("hips", x=6 * c, y=4 * s, z=6 * s)
    p.rot("spine", y=9 + 3 * s, x=4 * c).rot("chest", y=8).rot("head", y=14 + 6 * s, x=14 * c, z=10 * s)
    fleece(p, back=4 * s, sides=4, sway=5 * c)
    stance(p, (0.14, 0.26), (-0.16, -0.27))
    planted(p, 0.44, -0.3, (-0.12 + 0.06 * s, 0.1 + 0.08 * c), right=0.0, left=0.34)


def death(p, t):
    """Holds on to the crook as long as he can, slides down along it and lies there like something the snow has covered."""
    sink = ease(t / 0.4)
    fall = ease((t - 0.44) / 0.26)
    p.move("hips", z=-0.12 * (1 - sink) - 0.62 * sink - 0.36 * fall, x=0.02 * sink - 0.05 * fall, y=0.32 * fall).rot("hips", y=10 * sink * (1 - fall), x=-76 * fall, z=-24 + 30 * sink)
    p.rot("spine", y=12 * sink - 4 * fall, x=-6 * fall).rot("chest", y=12 * sink - 4 * fall, x=-8 * fall).rot("head", y=20 * sink - 8 * fall, x=-14 * fall, z=8 * fall)
    fleece(p, back=8 * sink * (1 - fall), sides=10 * fall)
    legs(p, tuple(np.array([0.3, 0.2, 0.13]) * (1 - sink) + np.array([0.1, 0.22, 0.13]) * sink * (1 - fall) + np.array([0.42, -0.32, 0.14]) * fall), tuple(np.array([-0.32, -0.26, 0.13]) * (1 - sink) + np.array([-0.52, -0.2, 0.14]) * sink * (1 - fall) + np.array([0.18, -0.62, 0.13]) * fall), (0, 62 * sink * (1 - fall)), wide=0.3 * (1 - fall) + 0.0, knee=1.4)
    tilt = ease((t - 0.56) / 0.3)
    up = np.array([0.42 * math.sin(tilt * 1.5), -math.sin(tilt * 1.5), math.cos(tilt * 1.5)]) + np.array([-0.08 * sink * (1 - tilt), 0.12 * sink * (1 - tilt), 0])
    up /= np.linalg.norm(up)
    foot = np.array([0.46, -0.26 + 0.1 * tilt, 0.05])
    hold = -0.0 - 0.62 * sink
    crook(p, foot + up * REACH, up, (1, 0, -0.4 * tilt), right=hold if t < 0.62 else None, left=hold + 0.26 if t < 0.5 else None, out=0.8)
    if t >= 0.5:
        free(p, keys(t, (0.5, (0.45, 0.2, 0.9)), (0.7, (0.55, 0.62, 0.16)), (1, (0.56, 0.66, 0.1))), (0.3, 1, 0.1), out=0.6, drop=0.0)
    if t >= 0.62:
        grab(p, "R", keys(t, (0.62, (0.5, -0.2, 0.7)), (0.8, (0.62, 0.1, 0.13)), (1, (0.62, 0.1, 0.1))), (0.2, 1, 0.1), out=0.4, drop=-0.4, size=SIZE)


def victory(p, t):
    """Lifts the crook, nods to the hills, wipes his forehead. That is that."""
    up = float(keys(t, (0, 0), (0.16, 1), (0.42, 1), (0.54, 0)))
    wipe = float(keys(t, (0.56, 0), (0.68, 1), (0.82, 1), (0.94, 0)))
    b = wave(t, 3)
    p.move("hips", z=-0.03 + 0.03 * up, y=-0.06 * (1 - up)).rot("hips", x=4 * (1 - up), z=6 - 4 * up)
    p.rot("spine", y=3 - 7 * up, x=-2).rot("chest", y=4 - 11 * up, z=-6 + 8 * up, x=-3).rot("head", y=2 - 14 * up + 8 * wipe, z=-6 + 6 * up + 8 * wipe, x=2 + 8 * wipe)
    fleece(p, back=6 * up + b, sides=1 + 10 * up)
    stance(p, (0.12, 0.24), (-0.02 - 0.1 * up, -0.18 - 0.05 * up))
    rest = np.array([0.36, -0.5, 0.02]) + np.array([-0.06, 0.06, 1]) / np.linalg.norm([-0.06, 0.06, 1]) * REACH
    top = np.array([0.3, -0.52, 2.22 + 0.05 * wave(t, 6)])
    crook(p, rest + (top - rest) * up, np.array([-0.06, 0.06, 1]) + np.array([0.12, 0.16, 0]) * up, right=0.16 - 0.3 * up, drop=0.5)
    brow = p.place("head", np.array([0.36, 0.12, 2.36])) + np.array([0, 0.06 * wave(t, 12) * wipe, 0])
    hip = np.array([0.24, 0.36, 1.27])
    free(p, hip + (brow - hip) * wipe, np.array([0.4, 0.3, 0.9]) * (1 - wipe) + np.array([0.1, -1, 0.25]) * wipe, out=1.1, drop=0.5 - 0.3 * wipe)


def recall(p, t):
    """Sits down on the grass, both hands on the crook, and hums."""
    b = wave(t)
    p.move("hips", z=-0.9 + 0.006 * b, x=-0.16).rot("hips", y=-2, x=2.4 * b)
    p.rot("spine", y=9, x=1.5 * b).rot("chest", y=8 + 1.4 * wave(t, 2), x=1.5 * b).rot("head", y=9 + 3 * wave(t, 2, 0.1), x=5 * b)
    fleece(p, back=30, sides=12)
    p.rot("skirtF", y=-52).rot("skirtB", y=30)
    legs(p, (0.52, 0.22, 0.14), (0.44, -0.24, 0.14), (-8, -8), wide=0.7, knee=0.8)
    planted(p, 0.6, -0.02, (-0.16, 0.02 * b), right=-0.42, left=-0.18, out=0.8)


def taunt(p, t):
    """Counts the sheep: one, two, three. Counts the enemies. Falls asleep while counting, and wakes up."""
    count = float(keys(t, (0, 0), (0.08, 1), (0.42, 1), (0.52, 0)))
    nod = float(keys(t, (0.46, 0), (0.7, 1), (0.8, 1), (0.84, 0)))
    start = float(keys(t, (0.8, 0), (0.85, 1), (1, 0)))
    tick = max(0.0, wave(t, 9)) * count
    where = float(keys(t, (0.08, 0.5), (0.2, 0.15), (0.31, -0.15), (0.42, -0.5)))
    p.move("hips", z=-0.03 - 0.09 * nod + 0.03 * start, y=-0.06).rot("hips", x=4, z=6)
    p.rot("spine", y=3 + 7 * nod - 4 * start, x=-2).rot("chest", y=4 + 9 * nod - 8 * start, z=-6, x=-3 - 4 * nod).rot("head", y=2 + 5 * tick + 26 * nod - 12 * start, z=-6 * (1 - count) + 60 * where * count, x=2 + 8 * nod)
    fleece(p, back=3 * nod, sides=1 + 3 * start)
    stance(p, (0.12, 0.24), (-0.02, -0.18))
    planted(p, 0.36, -0.5, (-0.06 - 0.05 * nod, 0.06 + 0.05 * nod), right=0.16)
    _, chest = p.world("chest")
    hip = np.array([0.24, 0.36, 1.27])
    a = where * 1.4
    point = chest + np.array([0.62 * math.cos(a), 0.2 + 0.62 * math.sin(a), 0.06 + 0.07 * tick])
    # Later he props the chin on it.
    chin = p.place("head", np.array([0.3, 0.1, 1.86]))
    spot = hip + (point - hip) * count + (chin - hip) * nod * (1 - count)
    free(p, spot, np.array([0.4, 0.3, 0.9]) * (1 - count) + np.array([-0.25, 0.1, 1.0]) * count, out=1.0)


def clips():
    return [
        Clip("idle", 4.0, idle, loop=True, rate=15),
        Clip("ready", 2.3, ready, loop=True, rate=15),
        Clip("run", 0.74, run, loop=True, marks={"stride": 4.0}),
        Clip("attack1", 0.9, sweep, marks={"hit": 0.33}),
        Clip("attack2", 0.9, jab, marks={"hit": 0.32}),
        Clip("castQ", 0.85, send, marks={"hit": 0.34}),
        Clip("castW", 0.8, gather, marks={"hit": 0.25}),
        Clip("castE", 0.85, hook, marks={"hit": 0.23}),
        Clip("castR", 1.35, stampede, marks={"hit": 0.72}),
        Clip("stun", 1.2, stun, loop=True, rate=20),
        Clip("death", 1.6, death),
        Clip("victory", 3.6, victory, rate=20),
        Clip("recall", 3.0, recall, loop=True, rate=15),
        Clip("taunt", 3.8, taunt),
    ]
