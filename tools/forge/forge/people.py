"""Parts that every person has: joints, hands, a face. Clothes and character come from the assets."""

import numpy as np

from .paint import ramp
from .rig import Skeleton
from .shapes import both, facing

ADULT = {
    "hips": (0, 0, 1.0),
    "spine": (0, 0, 1.12),
    "chest": (0, 0, 1.36),
    "head": (0.0, 0, 1.72),
    "shoulder": (0, 0.23, 1.54),
    "elbow": (-0.04, 0.45, 1.27),
    "wrist": (0.1, 0.6, 1.04),
    "hip": (0, 0.13, 0.98),
    "knee": (0.02, 0.14, 0.54),
    "ankle": (-0.02, 0.14, 0.12),
}


class Person:
    """Joints of a figure, given for the left side."""

    def __init__(self, **joints):
        self.joints = {**ADULT, **joints}

    def at(self, name, y=1):
        x, side, z = self.joints[name]
        return np.array([x, side * y, z], float)

    def skeleton(self):
        s = Skeleton()
        s.bone("root", None, (0, 0, 0))
        for name, parent in (("hips", "root"), ("spine", "hips"), ("chest", "spine"), ("head", "chest")):
            s.bone(name, parent, self.at(name))
        for side, y in (("L", 1), ("R", -1)):
            s.bone("arm" + side, "chest", self.at("shoulder", y)).bone("fore" + side, "arm" + side, self.at("elbow", y))
            s.bone("hand" + side, "fore" + side, self.at("wrist", y))
            s.bone("leg" + side, "hips", self.at("hip", y)).bone("shin" + side, "leg" + side, self.at("knee", y))
            s.bone("foot" + side, "shin" + side, self.at("ankle", y))
        return s

    def fist(self, layer, y, color, size=1.0, finger=0.0225):
        """A loose fist. A stick that `body.grab` puts into it runs through the middle of the fingers."""
        bone = "hand" + ("L" if y > 0 else "R")
        w = self.at("wrist", y)

        def p(a, b, c):
            return w + np.array([a, b * y, c]) * size

        layer.limb(p(-0.05, -0.05, 0.08), p(0.02, 0.02, -0.03), 0.06 * size, 0.055 * size, color, bone)
        layer.ball(p(0.055, 0.045, -0.075), (0.062 * size, 0.05 * size, 0.075 * size), color, bone, k=0.03)
        for i in range(4):
            z = -0.035 - i * 0.034
            layer.tube([p(0.095, 0.06, z), p(0.13, 0.03, z - 0.008), p(0.112, -0.012, z - 0.012)], finger * size, color, bone, k=0.012)
        layer.tube([p(0.04, 0.0, -0.04), p(0.085, -0.03, -0.015)], [0.03 * size, 0.024 * size], color, bone, k=0.02)

    def knuckles(self, y, size=1.0):
        """Where the bone `fingers` of an open hand sits."""
        return self.at("wrist", y) + np.array([0.0, 0.0, -0.115]) * size

    def palm(self, layer, y, color, size=1.0):
        """An open hand: fingers hang down, the palm faces the body. Bones: `hand` and `fingers`."""
        side = "L" if y > 0 else "R"
        w = self.at("wrist", y)

        def p(a, b, c):
            return w + np.array([a, b * y, c]) * size

        layer.ball(p(0.005, 0.0, -0.065), (0.058 * size, 0.032 * size, 0.072 * size), color, "hand" + side, k=0.02)
        for i, x in enumerate((-0.05, -0.017, 0.017, 0.05)):
            long = 0.125 - 0.022 * abs(i - 1.6)
            layer.tube([p(x, 0.0, -0.1), p(x * 1.25, 0.004, -0.115 - long * 0.5), p(x * 1.5, -0.012, -0.115 - long)], [0.021 * size, 0.02 * size, 0.015 * size], color, "fingers" + side, k=0.008)
        layer.tube([p(0.045, -0.005, -0.045), p(0.092, -0.022, -0.085), p(0.1, -0.035, -0.13)], [0.024 * size, 0.022 * size, 0.016 * size], color, "hand" + side, k=0.012)

    def forearm(self, y):
        """Elbow, direction and length of the lower arm."""
        elbow, wrist = self.at("elbow", y), self.at("wrist", y)
        length = float(np.linalg.norm(wrist - elbow))
        return elbow, (wrist - elbow) / length, length


def face(layer, center, color, size=1.0, jaw=1.0, nose=1.0, cheeks=1.0, bone="head"):
    """A face that looks along x. `center` is the middle of the skull."""
    c = np.asarray(center, float)

    def p(x, y, z):
        return c + np.array([x - 0.015, y, z - 1.955]) * size

    s = size
    layer.ball(p(0.015, 0, 1.955), (0.175 * s, 0.165 * s, 0.2 * s), color, bone)
    layer.ball(p(0.075, 0, 1.86), (0.105 * s, 0.105 * s * jaw, 0.105 * s), color, bone, k=0.09 * s)
    layer.ball(p(0.135, 0, 1.79), (0.045 * s, 0.05 * s * jaw, 0.035 * s), color, bone, k=0.05 * s)
    layer.limb(p(0.165, -0.075, 1.985), p(0.165, 0.075, 1.985), 0.026 * s, 0.026 * s, color, bone, k=0.05 * s)
    tip = 0.03 * nose
    layer.tube(
        [p(0.18, 0, 1.97), p(0.176 + tip * 0.9, 0, 1.915), p(0.176 + tip, 0, 1.893 - 0.012 * (nose - 1))],
        [0.014 * s, 0.018 * s, 0.022 * s * (0.7 + 0.3 * nose)],
        color,
        bone,
        k=0.022 * s,
    )
    both(lambda y: layer.ball(p(0.135, 0.085 * y, 1.895), 0.042 * s * cheeks, color, bone, k=0.05 * s))
    both(lambda y: layer.ball(p(0.196, 0.062 * y, 1.94), 0.036 * s, "none", op="cut", k=0.03 * s))
    both(lambda y: layer.ball(p(0.155, 0.062 * y, 1.94), 0.032 * s, color, bone, k=0.008 * s))
    layer.ball(p(0.173, 0, 1.838), (0.022 * s, 0.044 * s, 0.012 * s), color, bone, k=0.018 * s)
    layer.ball(p(0.17, 0, 1.819), (0.022 * s, 0.035 * s, 0.012 * s), color, bone, k=0.012 * s)


def paint_face(c, layer, center, iris, brow, lips, blush=None, size=1.0, anger=0.32, brow_wide=0.0105, white="#f6efe2", lash="#2b1a1c", squint=1.0):
    """Eyes, brows and mouth on a face made by `face`. Returns (mask of the front, |y|, height) in its own measure."""
    at = np.asarray(center, float)
    y = (c.p[:, 1] - at[1]) / size
    z = (c.p[:, 2] - at[2]) / size + 1.955
    ay = np.abs(y)
    front = c.on(layer) & (c.n[:, 0] > 0.1)
    ex, ez = (ay - 0.063) / 0.034, (z - 1.94) / (0.017 * squint)
    lid = ex**2 + (ez * (1 + 0.35 * ex)) ** 2
    c.brush(front & (lid < 1.0), white)
    eye = ((ay - 0.061) / 0.0135) ** 2 + ((z - 1.941) / 0.0155) ** 2
    c.brush(front & (lid < 1.0) & (eye < 1), iris)
    c.brush(front & (lid < 1.0) & (eye < 0.3), "#0f1426")
    c.brush(front & (np.hypot(ay - 0.057, z - 1.947) < 0.0035), "#ffffff")
    c.brush(front * ramp(0.35, 0.0, np.abs(lid - 1.1)) * (ez > -0.2), lash, 0.9)
    line = 1.978 + (ay - 0.06) * anger
    c.brush(front * ramp(brow_wide, brow_wide * 0.57, np.abs(z - line)) * ramp(0.018, 0.028, ay) * ramp(0.112, 0.095, ay), brow, 0.95)
    if blush:
        c.brush(front * ramp(0.05, 0.015, np.hypot(ay - 0.088, z - 1.888)), blush, 0.35)
    c.brush(front * ramp(1.0, 0.5, (y / 0.043) ** 2 + ((z - 1.829) / 0.02) ** 2), lips, 0.75)
    c.brush(front * ramp(0.0045, 0.002, np.abs(z - 1.8285)) * (ay < 0.04), "#5e2422", 0.8)
    return front, ay, y, z


def sleeve(layer, person, y, color, thick=(0.1, 0.085, 0.075), bone_bend=(0.27, 0.36)):
    """Upper and lower arm as one piece of cloth."""
    s = "L" if y > 0 else "R"
    shoulder, elbow = person.at("shoulder", y), person.at("elbow", y)
    layer.limb(shoulder, elbow, thick[0], thick[1], color, "arm" + s, bend=("fore" + s, *bone_bend))
    _, axis, length = person.forearm(y)
    layer.limb(elbow, elbow + axis * length * 0.92, thick[1], thick[2], color, "fore" + s, k=0.03)
    return elbow, axis, length, facing(axis)
