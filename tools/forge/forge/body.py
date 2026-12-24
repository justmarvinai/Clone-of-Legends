"""Pose helpers for figures with two arms and two legs."""

import math

import numpy as np

from .rig import _frame


def wave(t, turns=1.0, shift=0.0):
    return math.sin((t * turns + shift) * math.tau)


def basis(direction, roll=0.0):
    """Orientation with x along `direction` and z as upright as possible, then rolled around x."""
    x = np.asarray(direction, float)
    x = x / np.linalg.norm(x)
    y = np.cross([0, 0, 1.0], x)
    if np.linalg.norm(y) < 1e-3:
        y = np.array([0, 1.0, 0])
    y /= np.linalg.norm(y)
    z = np.cross(x, y)
    c, s = math.cos(math.radians(roll)), math.sin(math.radians(roll))
    return np.stack([x, y * c + z * s, z * c - y * s], axis=1)


def carry(p, bone, place, rotation):
    """Puts a free object (a bone below the root) somewhere in model space."""
    i = p.skeleton.index(bone)
    p.orient(bone, rotation)
    p.moves[i] = np.asarray(place, float) - p.skeleton.heads[i]


def grab(p, side, point, axis, out=0.55, drop=0.75, size=1.0):
    """Closes the fist of one hand around a stick that runs along `axis` through `point`."""
    y = 1 if side == "L" else -1
    chest, _ = p.world("chest")
    _, shoulder = p.world("arm" + side)
    pole = shoulder + chest @ np.array([-0.25, out * y, -drop])
    z = np.asarray(axis, float) / np.linalg.norm(axis)
    elbow = shoulder * 0.45 + np.asarray(point) * 0.55 + (pole - shoulder) * 0.35
    x = point - elbow
    x = x - z * (x @ z)
    x /= max(np.linalg.norm(x), 1e-6)
    hand = np.stack([x, np.cross(z, x), z], axis=1)
    wrist = point - hand @ (np.array([0.1, 0.015 * y, -0.085]) * size)
    p.reach("arm" + side, "fore" + side, "hand" + side, wrist, pole)
    p.orient("hand" + side, hand)


def open_hand(p, side, wrist, fingers, palm, out=0.7, drop=0.2):
    """Brings an open hand somewhere: `fingers` is where they point, `palm` where the palm looks.

    In the rest pose the fingers hang down and the palm faces the body."""
    y = 1 if side == "L" else -1
    chest, _ = p.world("chest")
    _, shoulder = p.world("arm" + side)
    p.reach("arm" + side, "fore" + side, "hand" + side, np.asarray(wrist, float), shoulder + chest @ np.array([-0.45, out * y, -drop]))
    f = np.asarray(fingers, float) / np.linalg.norm(fingers)
    n = np.asarray(palm, float)
    n = n - f * (n @ f)
    n /= max(np.linalg.norm(n), 1e-6)
    down, inward = np.array([0, 0, -1.0]), np.array([0, -y, 0.0])
    rest = np.stack([down, inward, np.cross(down, inward)], axis=1)
    p.orient("hand" + side, np.stack([f, n, np.cross(f, n)], axis=1) @ rest.T)


def legs(p, left, right, pitch=(0, 0), knee=1.0, wide=0.12):
    """Puts the ankles on given spots in model space."""
    for side, y, foot, tilt in (("L", 1, left, pitch[0]), ("R", -1, right, pitch[1])):
        _, hip = p.world("leg" + side)
        p.reach("leg" + side, "shin" + side, "foot" + side, foot, hip + np.array([knee, wide * y, -0.4]))
        a = math.radians(tilt)
        c, s = math.cos(a), math.sin(a)
        p.orient("foot" + side, np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]))


def gait(t, step=0.37, ground=0.12, lift=0.33, push=26):
    """Ankle path of both feet while running. Returns ((x, z, pitch) left, right). One cycle covers 4 × step."""
    from .rig import ease

    feet = []
    for phase in (0.0, 0.5):
        u = (t + phase) % 1.0
        if u < 0.45:
            k = u / 0.45
            feet.append((step - 2 * step * k, ground, -14 + (push + 14) * ease((k - 0.35) / 0.65) + 14 * ease(k * 4)))
        else:
            k = (u - 0.45) / 0.55
            up = ground + lift * math.sin(k * math.pi) ** 1.1 * (1 - 0.25 * k)
            feet.append((-step + 2 * step * ease(k), up, push + 34 * math.sin(k * math.pi) - (push + 14) * ease(k)))
    return feet


def chain(p, bones, start, end):
    """Points linked bones along directions that turn evenly from `start` to `end`. They rest hanging down."""
    a = np.asarray(start, float) / np.linalg.norm(start)
    b = np.asarray(end, float) / np.linalg.norm(end)
    for i, bone in enumerate(bones):
        k = i / max(1, len(bones) - 1)
        d = a * (1 - k) + b * k
        d = d / max(np.linalg.norm(d), 1e-6)
        side = np.array([0, 1.0, 0]) if abs(d[1]) < 0.9 else np.array([1.0, 0, 0])
        rest = _frame(np.array([0, 0, -1.0]), np.array([0, 1.0, 0]))
        p.orient(bone, _frame(d, side) @ rest.T)
