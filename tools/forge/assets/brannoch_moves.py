"""How Brannoch moves: heavy, unhurried, everything starts in the hips. The bell always arrives late."""

import math

import numpy as np

from forge.body import basis, carry, chain, gait, grab, legs, wave
from forge.rig import Clip, ease, keys
from forge.shapes import turn

SIZE = 1.38
CHAIN = ["chain1", "chain2", "chain3", "bell"]
HOLD = np.array([-0.12, -0.02, 0.0])


def door(p, place, rotation, left=True):
    carry(p, "door", place, rotation)
    if left:
        grab(p, "L", np.asarray(place) + rotation @ HOLD, rotation[:, 2], out=0.8, drop=0.5, size=SIZE)


def bell(p, place, up, start, end, right=True):
    """`place` is where the fist holds the handle, `up` the handle axis, the chain leaves toward `start`."""
    u = np.asarray(up, float) / np.linalg.norm(up)
    x = np.array([1.0, 0, 0]) - u * u[0]
    if np.linalg.norm(x) < 0.05:
        x = np.array([0, 1.0, 0]) - u * u[1]
    x /= np.linalg.norm(x)
    carry(p, "grip", place, np.stack([x, np.cross(u, x), u], axis=1))
    if right:
        grab(p, "R", np.asarray(place, float), u, out=0.7, drop=0.6, size=SIZE)
    chain(p, CHAIN, start, end)


def cloth(p, back=0.0, front=0.0, side=0.0):
    p.rot("coatB", x=side, y=back).rot("coatB2", x=side, y=back * 0.8).rot("coatF", y=-front)
    p.rot("keys", x=side * 1.5, y=back * 0.8 - front)


def stance(p, left=(0.18, 0.26), right=(-0.2, -0.27)):
    legs(p, (left[0], left[1], 0.13), (right[0], right[1], 0.13), wide=0.25)


def idle(p, t):
    """Leans on his door like a man who has all day."""
    b = wave(t)
    p.move("hips", z=-0.03 + 0.012 * b, y=0.05).rot("hips", x=-2, z=-6)
    p.rot("spine", y=2 + 1.2 * b).rot("chest", y=2 + 1.6 * b, z=4)
    p.rot("head", y=2 - 2 * b, z=-6 + 9 * wave(t, 1, 0.1))
    p.rot("beard1", y=-1.5 * wave(t, 1, 0.1)).rot("beard2", y=-3 * wave(t, 1, 0.0))
    cloth(p, back=2 + 1.2 * wave(t, 1, 0.2), front=1)
    stance(p, (0.14, 0.27), (-0.12, -0.28))
    door(p, (0.42, 0.56, 1.02), turn(z=16) @ turn(y=-3))
    s = 0.06 * wave(t, 1, 0.3)
    bell(p, (0.3, -0.62, 1.3 + 0.01 * b), (0.5, 0.2, 0.85), (0.0, 0.0, -1), (0.12 * s, s, -1))


def ready(p, t):
    b = wave(t)
    p.move("hips", z=-0.1 + 0.008 * b).rot("hips", z=-10, y=4)
    p.rot("spine", y=5).rot("chest", y=4 + b, z=-6).rot("head", y=-4, z=14)
    p.rot("beard2", y=-2 * b)
    cloth(p, back=4, front=2)
    stance(p, (0.3, 0.27), (-0.28, -0.3))
    door(p, (0.52, 0.42, 1.08 + 0.01 * b), turn(z=8) @ turn(y=-4))
    a = t * math.tau
    bell(p, (0.02, -0.72, 1.52), (0.3, -0.2, 0.9), (0.1, -0.1, -1), (0.22 * math.cos(a), 0.22 * math.sin(a) - 0.1, -1))


def run(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    bounce = abs(wave(t, 1, 0.08))
    p.move("hips", z=-0.1 + 0.075 * bounce, y=0.03 * c).rot("hips", y=12, z=9 * s, x=4 * c)
    p.rot("spine", y=5, z=-8 * s, x=-3 * c).rot("chest", y=4, z=-10 * s)
    p.rot("head", y=-15, z=9 * s)
    p.rot("beard1", y=10 + 6 * wave(t, 2, 0.9)).rot("beard2", y=16 + 9 * wave(t, 2, 0.75), x=5 * s)
    left, right = gait(t, step=0.42, ground=0.13, lift=0.3)
    legs(p, (left[0], 0.2, left[1]), (right[0], -0.2, right[1]), (left[2], right[2]), knee=1.3, wide=0.2)
    p.rot("coatB", y=20 + 7 * wave(t, 2, 0.1), x=6 * s).rot("coatB2", y=14 + 9 * wave(t, 2), x=6 * s).rot("coatF", y=4 * wave(t, 2))
    p.rot("keys", y=14 * wave(t, 2, 0.2), x=10 * s)
    _, chest = p.world("chest")
    door(p, chest + np.array([0.46 + 0.03 * s, 0.5, -0.24 + 0.02 * c]), turn(z=30 - 3 * s) @ turn(y=9, x=-4 * c))
    bell(p, chest + np.array([-0.02 - 0.08 * s, -0.62, 0.02]), (0.5, 0.1, 0.8), (-0.45, -0.1, -0.8), (-0.95 + 0.2 * wave(t, 2, 0.1), -0.2 + 0.25 * s, -0.35 + 0.25 * wave(t, 2, 0.3)))


def _bell_arc(p, t, hand, up, start, end):
    place = keys(t, *hand)
    bell(p, place, keys(t, *up), keys(t, *start), keys(t, *end))


def slam(p, t):
    """Attack 1: the bell comes over the shoulder and down."""
    back = float(keys(t, (0, 0), (0.22, 1), (0.36, -1), (0.6, -0.8), (1, 0)))
    dip = float(keys(t, (0.22, 0), (0.38, 1), (0.62, 0.7), (1, 0)))
    p.move("hips", z=-0.1 - 0.13 * dip, x=0.1 * dip - 0.05 * max(0, back)).rot("hips", z=-10 - 14 * back, y=4 + 8 * dip)
    p.rot("spine", y=5 - 9 * back, z=-8 * back).rot("chest", y=4 - 11 * back, z=-6 - 16 * back)
    p.rot("head", y=-4 + 6 * back - 8 * dip, z=14 + 26 * back)
    p.rot("beard1", y=10 * back).rot("beard2", y=18 * back)
    cloth(p, back=4 + 10 * dip, front=2 + 5 * back)
    stance(p, (0.3 + 0.1 * dip, 0.27), (-0.28, -0.3))
    _, chest = p.world("chest")
    door(p, chest + np.array([0.44, 0.58 + 0.08 * dip, -0.28]), turn(z=22 + 12 * dip) @ turn(y=-6))
    c = chest
    _bell_arc(p, t,
        [(0, c + (0.05, -0.68, 0.1)), (0.2, c + (-0.16, -0.62, 0.52)), (0.33, c + (0.5, -0.42, 0.42)), (0.42, c + (0.62, -0.32, -0.2)), (0.62, c + (0.55, -0.36, -0.2)), (1, c + (0.05, -0.68, 0.1))],
        [(0, (0.3, -0.2, 0.9)), (0.2, (0.6, 0, 0.8)), (0.33, (-0.5, 0, 0.85)), (0.42, (-0.8, 0, 0.6)), (0.62, (-0.6, 0, 0.8)), (1, (0.3, -0.2, 0.9))],
        [(0, (0.1, -0.1, -1)), (0.2, (-0.8, -0.1, -0.4)), (0.3, (-0.2, 0, 1)), (0.36, (0.9, 0.05, 0.4)), (0.42, (0.9, 0.05, -0.5)), (0.65, (0.7, 0, -0.8)), (1, (0.1, -0.1, -1))],
        [(0, (0.2, -0.1, -1)), (0.2, (-0.5, -0.1, -0.9)), (0.3, (-0.9, 0, 0.5)), (0.36, (0.5, 0.05, 0.85)), (0.42, (0.75, 0.05, -0.65)), (0.65, (0.5, 0, -0.85)), (1, (0.2, -0.1, -1))])


def sweep(p, t):
    """Attack 2: a wide swing from right to left, just above the ground."""
    turn_ = float(keys(t, (0, 0), (0.22, -1), (0.42, 1), (0.62, 0.85), (1, 0)))
    dip = float(keys(t, (0.1, 0), (0.34, 1), (0.6, 0.6), (1, 0)))
    p.move("hips", z=-0.1 - 0.08 * dip, x=0.06 * dip).rot("hips", z=-10 + 20 * turn_, y=4 + 3 * dip)
    p.rot("spine", y=5, z=10 * turn_).rot("chest", y=4 + 4 * dip, z=-6 + 20 * turn_)
    p.rot("head", y=-4, z=14 - 34 * turn_)
    p.rot("beard2", x=-12 * turn_)
    cloth(p, back=5, front=3, side=-9 * turn_)
    stance(p, (0.3, 0.27), (-0.28, -0.3))
    _, chest = p.world("chest")
    door(p, chest + np.array([0.3 - 0.12 * turn_, 0.62, -0.26]), turn(z=34 + 22 * turn_) @ turn(y=-6))
    c = chest
    _bell_arc(p, t,
        [(0, c + (0.05, -0.68, 0.1)), (0.22, c + (-0.3, -0.66, 0.1)), (0.34, c + (0.46, -0.5, 0.0)), (0.46, c + (0.6, 0.02, 0.02)), (0.64, c + (0.5, -0.02, 0.05)), (1, c + (0.05, -0.68, 0.1))],
        [(0, (0.3, -0.2, 0.9)), (0.3, (0.2, 0.5, 0.8)), (0.5, (0.2, -0.6, 0.8)), (1, (0.3, -0.2, 0.9))],
        [(0, (0.1, -0.1, -1)), (0.22, (-0.8, -0.5, -0.4)), (0.3, (0.0, -1, -0.15)), (0.36, (0.95, -0.35, -0.1)), (0.46, (0.6, 0.85, 0)), (0.66, (0.1, 0.8, -0.7)), (1, (0.1, -0.1, -1))],
        [(0, (0.2, -0.1, -1)), (0.22, (-0.7, 0.1, -0.7)), (0.3, (-0.8, -0.7, -0.1)), (0.36, (0.9, -0.6, -0.15)), (0.46, (0.8, 0.7, 0.05)), (0.66, (0.0, 0.5, -0.9)), (1, (0.2, -0.1, -1))])


def barred(p, t):
    """Q: lifts the door and rams its foot into the ground."""
    up = float(keys(t, (0, 0), (0.28, 1), (0.4, -0.25), (0.6, -0.2), (1, 0)))
    p.move("hips", z=-0.1 + 0.05 * up - 0.12 * max(0, -up) * 4).rot("hips", z=-4, y=4 - 6 * up)
    p.rot("spine", y=5 - 8 * up).rot("chest", y=4 - 10 * up, z=6 * up).rot("head", y=-4 + 8 * up, z=6)
    p.rot("beard1", y=14 * up).rot("beard2", y=20 * up)
    cloth(p, back=4 - 12 * up, front=2 + 6 * up)
    stance(p, (0.34, 0.27), (-0.28, -0.3))
    z = 1.02 + 0.55 * max(0, up)
    door(p, (0.62 + 0.06 * up, 0.26, z), turn(y=-10 * up, z=2))
    bell(p, (0.1, -0.72, 1.45 + 0.25 * max(0, up)), (0.3, -0.2, 0.9), (0.1, -0.1, -1), (0.3 * up, -0.2, -1))


def brace(p, t):
    """W while held: low behind the door, both hands on it."""
    s = wave(t)
    p.move("hips", z=-0.27 + 0.01 * s, x=-0.02).rot("hips", y=10, z=-22)
    p.rot("spine", y=10).rot("chest", y=8 + s, z=-8).rot("head", y=-16, z=26)
    cloth(p, back=8 + 2 * s, front=-2)
    stance(p, (0.36, 0.3), (-0.46, -0.32))
    place, rotation = np.array([0.76 + 0.008 * s, 0.06, 1.0]), turn(z=0) @ turn(y=-7)
    door(p, place, rotation)
    bell(p, place + rotation @ np.array([-0.2, -0.34, 0.1]), (0.1, 0.1, 1), (-0.2, -0.3, -1), (-0.1, -0.2 + 0.06 * s, -1))


def release(p, t):
    """W released: everything stored goes forward."""
    push = float(keys(t, (0, 0), (0.12, -0.3), (0.3, 1), (0.5, 0.85), (1, 0)))
    low = float(keys(t, (0, 1), (0.3, 0.5), (1, 0)))
    p.move("hips", z=-0.1 - 0.17 * low, x=0.16 * push).rot("hips", y=8 + 8 * push, z=-16)
    p.rot("spine", y=8 + 6 * push).rot("chest", y=6 + 4 * push, z=-6).rot("head", y=-14 - 6 * push, z=20)
    p.rot("beard2", y=-20 * push)
    cloth(p, back=8 + 16 * push, front=-2)
    stance(p, (0.36 + 0.14 * max(0, push), 0.3), (-0.4, -0.32))
    place, rotation = np.array([0.74 + 0.34 * push, 0.08, 1.04 + 0.06 * push]), turn(y=-7 + 10 * push)
    door(p, place, rotation)
    bell(p, place + rotation @ np.array([-0.2, -0.34, 0.1]), (0.1, 0.1, 1), (-0.3, -0.3, -1), (-0.5 * push, -0.2, -1))


def charge(p, t):
    """E: runs behind the door, shoulder first."""
    s, c = wave(t), wave(t, 1, 0.25)
    bounce = abs(wave(t, 1, 0.08))
    p.move("hips", z=-0.2 + 0.06 * bounce).rot("hips", y=20, z=-20 + 6 * s, x=3 * c)
    p.rot("spine", y=10, z=-6).rot("chest", y=6, z=-12).rot("head", y=-26, z=32)
    p.rot("beard1", y=16).rot("beard2", y=26 + 6 * wave(t, 2))
    left, right = gait(t, step=0.5, ground=0.13, lift=0.3)
    legs(p, (left[0], 0.2, left[1]), (right[0], -0.22, right[1]), (left[2], right[2]), knee=1.4, wide=0.2)
    p.rot("coatB", y=36 + 6 * wave(t, 2, 0.1)).rot("coatB2", y=24 + 10 * wave(t, 2))
    p.rot("keys", y=30, x=10 * s)
    _, chest = p.world("chest")
    door(p, np.array([chest[0] + 0.62, 0.1, 1.1 + 0.03 * c]), turn(y=8, z=-4, x=2 * s))
    bell(p, chest + np.array([-0.2, -0.62, -0.12]), (0.6, 0.1, 0.7), (-0.9, -0.15, -0.3), (-1, 0.15 * s, 0.1 + 0.15 * wave(t, 2)))


def closing(p, t):
    """R: swings the bell high above his head, then calls the gates with one stroke."""
    up = float(keys(t, (0, 0), (0.2, 1), (0.5, 1), (0.6, 0), (1, 0)))
    down = float(keys(t, (0.5, 0), (0.6, 1), (0.78, 0.8), (1, 0)))
    p.move("hips", z=-0.1 + 0.07 * up - 0.2 * down).rot("hips", z=-10 + 4 * up, y=4 - 6 * up + 8 * down)
    p.rot("spine", y=5 - 10 * up + 8 * down).rot("chest", y=4 - 12 * up + 8 * down, z=-6)
    p.rot("head", y=-4 - 12 * up + 4 * down, z=14 - 8 * up)
    p.rot("beard1", y=16 * up).rot("beard2", y=20 * up - 16 * down)
    cloth(p, back=5 + 14 * down, front=4 * up)
    stance(p, (0.34, 0.3), (-0.32, -0.32))
    door(p, (0.5, 0.62, 1.03), turn(z=26 + 8 * down) @ turn(y=-4))
    _, chest = p.world("chest")
    a = t * 2.6 * math.tau
    ring = np.array([math.cos(a) * 0.9, math.sin(a) * 0.9, 0.12])
    hand = keys(t, (0, chest + (0.05, -0.68, 0.1)), (0.18, chest + (0.1, -0.42, 0.74)), (0.5, chest + (0.1, -0.42, 0.74)), (0.6, chest + (0.6, -0.3, -0.12)), (0.8, chest + (0.55, -0.32, -0.1)), (1, chest + (0.05, -0.68, 0.1)))
    still = 1 - up
    rest = np.array([0.1 + 0.75 * down, -0.1, -1 + 0.45 * down])
    bell(p, hand, (0.3 - 0.9 * down, -0.1, 0.9), ring * up + rest * still, ring * up + rest * still + np.array([0, 0, -0.15]))


def stun(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.14, y=0.05 * c, x=0.03 * s).rot("hips", y=8 + 3 * s, x=6 * c)
    p.rot("spine", y=10 + 3 * s, x=4 * c).rot("chest", y=8).rot("head", y=14 + 6 * s, x=12 * c, z=8 * s)
    p.rot("beard2", x=-10 * c, y=-8)
    cloth(p, back=3 * s, side=4 * c)
    stance(p, (0.2, 0.3), (-0.2, -0.3))
    door(p, (0.46, 0.68, 0.99), turn(z=38, x=4 * c) @ turn(y=-8))
    bell(p, (0.2, -0.66, 1.18), (0.4, -0.1, 0.9), (0, 0, -1), (0.2 * s, 0.2 * c, -1))


def death(p, t):
    """The door gives way first. He follows it, face down on the planks."""
    knees = ease(t / 0.36)
    fall = ease((t - 0.44) / 0.34) ** 1.5
    p.move("hips", z=-0.52 * knees - 0.3 * fall, x=0.1 * knees + 0.34 * fall).rot("hips", y=8 * knees + 74 * fall)
    p.rot("spine", y=10 * knees - 4 * fall).rot("chest", y=8 * knees - 4 * fall).rot("head", y=14 * knees - 24 * fall, z=34 * fall)
    p.rot("beard1", y=-10 * fall)
    cloth(p, back=10 * knees - 6 * fall, front=-12 * knees)
    p.rot("legL", y=-14 * knees + 12 * fall).rot("legR", y=-4 * knees + 6 * fall)
    p.rot("shinL", y=88 * knees - 62 * fall).rot("shinR", y=82 * knees - 66 * fall)
    p.rot("footL", y=36 * knees).rot("footR", y=36 * knees)
    tip = ease((t - 0.3) / 0.36) ** 1.6
    a = math.radians(88 * tip)
    foot = np.array([0.62, 0.12, 0.02])
    rotation = turn(y=88 * tip)
    place = foot + rotation @ np.array([0, 0, 1.0]) + np.array([0, 0, 0.09 * math.sin(a)])
    door(p, place, rotation, left=False)
    hold = 1 - ease((t - 0.3) / 0.25)
    if hold > 0.5:
        grab(p, "L", place + rotation @ HOLD, rotation[:, 2], out=0.8, drop=0.5, size=SIZE)
    else:
        p.rot("armL", y=-70 * (1 - hold), x=10).rot("foreL", y=-30)
    drop = ease((t - 0.1) / 0.4)
    bell(p, keys(t, (0, (0.2, -0.66, 1.2)), (0.45, (0.25, -0.8, 0.14)), (1, (0.25, -0.8, 0.1))), (0.3 + drop, -0.2, 0.9 - 0.9 * drop), (0.2 * drop, -0.8 * drop, -1 + 0.97 * drop), (0.5 * drop, -0.8 * drop, -1 + 0.95 * drop), right=hold > 0.5)
    if hold <= 0.5:
        p.rot("armR", y=-40 * (1 - hold), x=-16).rot("foreR", y=-20)


def victory(p, t):
    """Plants the door, lifts the hat of an imaginary traveller, rings once."""
    up = float(keys(t, (0, 0), (0.25, 1), (0.75, 1), (1, 0)))
    ring = math.sin(t * math.tau * 4) * up
    p.move("hips", z=-0.03 + 0.03 * up, y=0.05).rot("hips", x=-2, z=-6)
    p.rot("spine", y=2 - 6 * up).rot("chest", y=2 - 8 * up, z=4).rot("head", y=2 - 14 * up, z=-6)
    p.rot("beard2", y=12 * up)
    cloth(p, back=2, front=1 + 4 * up)
    stance(p, (0.14, 0.27), (-0.12, -0.28))
    door(p, (0.42, 0.56, 1.02), turn(z=16) @ turn(y=-3))
    bell(p, keys(t, (0, (0.3, -0.62, 1.3)), (0.25, (0.3, -0.6, 2.35)), (0.75, (0.3, -0.6, 2.35)), (1, (0.3, -0.62, 1.3))), (0.3, 0, 0.9), (0.15 * ring, 0.4 * ring, -1), (0.2 * ring, 0.8 * ring, -1))


def recall(p, t):
    """Kneels beside his door and lets the bell swing slowly, like the last one in a village."""
    b, late = wave(t), wave(t, 1, -0.08)
    p.move("hips", z=-0.5 + 0.01 * wave(t, 2), x=-0.06).rot("hips", y=4, z=-4, x=2 * b)
    p.rot("spine", y=7, x=1.5 * b).rot("chest", y=7 + wave(t, 2), z=2 * b).rot("head", y=13 + 1.5 * wave(t, 2), z=-6 + 5 * b, x=3 * b)
    p.rot("beard1", y=-6).rot("beard2", y=-8, x=-4 * late)
    cloth(p, back=12 + 1.5 * wave(t, 1, 0.2), front=-10)
    legs(p, (0.4, 0.27, 0.13), (-0.4, -0.29, 0.17), (0, 40), wide=0.25)
    door(p, (0.36, 0.66, 1.02), turn(z=24) @ turn(y=-3))
    bell(p, (0.54, -0.36 + 0.03 * b, 1.24), (0.35, 0.25, 0.9), (0.05, 0.34 * late, -1), (0.05, 0.62 * wave(t, 1, -0.12), -1))


def taunt(p, t):
    """Knocks on his own door three times, listens, then swings it open and asks the enemy in."""
    front = float(keys(t, (0, 0), (0.13, 1), (0.6, 1), (0.72, 0), (1, 0)))
    ear = float(keys(t, (0.38, 0), (0.46, 1), (0.58, 1), (0.65, 0)))
    wide = float(keys(t, (0.6, 0), (0.72, 1), (0.86, 1), (0.98, 0)))
    away = float(keys(t, (0.1, 1), (0.16, 1), (0.19, 0), (0.23, 0.8), (0.26, 0), (0.3, 0.8), (0.33, 0), (0.4, 1)))
    p.move("hips", z=-0.03 - 0.07 * front - 0.05 * wide, y=0.05 * (1 - front), x=0.04 * front + 0.06 * wide).rot("hips", x=-2, z=-6 - 8 * wide, y=3 * front + 7 * wide)
    p.rot("spine", y=2 + 5 * front + 7 * wide).rot("chest", y=2 + 4 * front + 9 * ear + 8 * wide, z=4 + 8 * front - 14 * wide, x=-4 * ear)
    p.rot("head", y=2 + 4 * front - 6 * wide, z=-6 - 34 * ear + 14 * wide, x=-14 * ear + 5 * wide)
    p.rot("beard1", y=-6 * wide).rot("beard2", y=-10 * wide, x=6 * ear)
    cloth(p, back=2 + 3 * front + 6 * wide, front=1)
    stance(p, (0.14 + 0.18 * wide, 0.27), (-0.12 - 0.08 * front, -0.28))
    place = np.array([0.42, 0.56, 1.02]) * (1 - front - wide) + np.array([0.66, 0.2, 1.02]) * front + np.array([0.22, 0.86, 1.03]) * wide
    rotation = turn(z=16 - 10 * front + 62 * wide) @ turn(y=-3)
    door(p, place, rotation)
    knock = place + rotation @ np.array([-0.17 - 0.24 * away, -0.24, 0.42])
    rest, call = np.array([0.3, -0.62, 1.3]), keys(t, (0.6, (0.4, -0.5, 1.5)), (0.72, (0.72, -0.62, 1.3)), (0.86, (0.74, -0.6, 1.26)), (1, (0.3, -0.62, 1.3)))
    hand = rest * (1 - front) * (1 - wide) + knock * front + call * wide * (1 - front)
    ring = float(keys(t, (0.62, 0), (0.7, -0.5), (0.77, 0.8), (0.83, -0.4), (0.89, 0.2), (0.95, 0))) + 0.35 * front * (away - 0.5)
    bell(p, hand, (0.5 - 0.2 * front, 0.2, 0.85), (0.5 * ring, 0.1 * ring, -1), (0.12 * 0.06 + ring, 0.06 + 0.1 * ring, -1))


def clips():
    return [
        Clip("idle", 4.0, idle, loop=True, rate=15),
        Clip("ready", 2.4, ready, loop=True, rate=15),
        Clip("run", 0.72, run, loop=True, marks={"stride": 3.4}),
        Clip("attack1", 0.9, slam, marks={"hit": 0.4}),
        Clip("attack2", 0.9, sweep, marks={"hit": 0.38}),
        Clip("castQ", 0.8, barred, marks={"hit": 0.38}),
        Clip("castW", 1.2, brace, loop=True, rate=20),
        Clip("release", 0.6, release, marks={"hit": 0.25}),
        Clip("castE", 0.56, charge, loop=True, marks={"stride": 4.4}),
        Clip("castR", 1.1, closing, marks={"hit": 0.58}),
        Clip("stun", 1.2, stun, loop=True, rate=20),
        Clip("death", 1.4, death),
        Clip("victory", 3.0, victory, rate=20),
        Clip("recall", 3.0, recall, loop=True, rate=15),
        Clip("taunt", 2.8, taunt),
    ]
