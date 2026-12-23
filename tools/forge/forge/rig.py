"""Skeletons, poses and clips. Bones rest without rotation, so turning a bone means turning around model axes."""

import math

import numpy as np

from . import field
from .shapes import turn


class Skeleton:
    def __init__(self):
        self.names, self.parents, self.heads = [], [], []

    def bone(self, name, parent, head):
        self.names.append(name)
        self.parents.append(-1 if parent is None else self.names.index(parent))
        self.heads.append(np.asarray(head, float))
        return self

    def index(self, name):
        return self.names.index(name)

    def offset(self, i):
        p = self.parents[i]
        return self.heads[i] - (self.heads[p] if p >= 0 else 0)


def skin(model, arrays, vertices, owner):
    """Four strongest bones per vertex. A vertex follows the shapes that formed the surface around it."""
    bones = model.skeleton
    kinds, ops, mats, args, _, _, pts, starts = arrays
    weights = np.zeros((len(vertices), len(bones.names)), np.float32)
    for i, layer in enumerate(model.layers):
        mask = owner == i
        if not mask.any():
            continue
        p = vertices[mask].astype(np.float32)
        if layer.weigh:
            for name, value in layer.weigh(p).items():
                weights[np.nonzero(mask)[0], bones.index(name)] += np.broadcast_to(value, len(p)).astype(np.float32)
            continue
        d, along = field.influences(p, kinds, ops, mats, args, pts, starts[i], starts[i + 1])
        rel = np.exp(-(d - d.min(1, keepdims=True)) / layer.spread)
        part = np.zeros((len(p), len(bones.names)), np.float32)
        for j, (name, bend) in enumerate(layer.bones):
            if name is None:
                continue
            if bend:
                other, a, b = bend
                t = np.clip((along[:, j] - a) / (b - a), 0, 1)
                t = t * t * (3 - 2 * t)
                part[:, bones.index(other)] += rel[:, j] * t
                part[:, bones.index(name)] += rel[:, j] * (1 - t)
            else:
                part[:, bones.index(name)] += rel[:, j]
        weights[mask] = part
    order = np.argsort(-weights, axis=1)[:, :4]
    best = np.take_along_axis(weights, order, 1)
    best[best < 0.02 * best[:, :1]] = 0
    total = best.sum(1, keepdims=True)
    if (total <= 0).any():
        raise ValueError("vertices without a bone in " + model.name)
    return order.astype(np.uint8), (best / total).astype(np.float32)


def axis_angle(axis, angle):
    axis = np.asarray(axis, float)
    axis = axis / max(np.linalg.norm(axis), 1e-9)
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + math.sin(angle) * k + (1 - math.cos(angle)) * (k @ k)


def between(a, b):
    """Shortest rotation that brings direction a onto direction b."""
    a = np.asarray(a, float) / np.linalg.norm(a)
    b = np.asarray(b, float) / np.linalg.norm(b)
    axis = np.cross(a, b)
    s, c = np.linalg.norm(axis), float(a @ b)
    if s < 1e-8:
        return np.eye(3) if c > 0 else axis_angle(np.cross(a, [0.3, 0.7, 0.2]), math.pi)
    return axis_angle(axis, math.atan2(s, c))


class Pose:
    """One moment of a clip."""

    def __init__(self, skeleton):
        self.skeleton = skeleton
        n = len(skeleton.names)
        self.turns = [np.eye(3) for _ in range(n)]
        self.moves = [np.zeros(3) for _ in range(n)]

    def rot(self, name, x=0.0, y=0.0, z=0.0):
        """Adds a rotation in degrees. x: tilt to the right, y: nod forward, z: turn left."""
        i = self.skeleton.index(name)
        self.turns[i] = self.turns[i] @ turn(x, y, z)
        return self

    def move(self, name, x=0.0, y=0.0, z=0.0):
        self.moves[self.skeleton.index(name)] += np.array([x, y, z])
        return self

    def world(self, name_or_index):
        """Rotation and head position in model space."""
        s = self.skeleton
        i = name_or_index if isinstance(name_or_index, int) else s.index(name_or_index)
        chain = []
        while i >= 0:
            chain.append(i)
            i = s.parents[i]
        r, p = np.eye(3), np.zeros(3)
        for i in reversed(chain):
            p = p + r @ (s.offset(i) + self.moves[i])
            r = r @ self.turns[i]
        return r, p

    def place(self, name, point):
        """Where a point that is fixed to a bone (given in rest coordinates) ends up."""
        r, p = self.world(name)
        return p + r @ (np.asarray(point, float) - self.skeleton.heads[self.skeleton.index(name)])

    def orient(self, name, rotation):
        """Sets the rotation in model space, whatever the parents do."""
        i = self.skeleton.index(name)
        parent = self.skeleton.parents[i]
        above = self.world(parent)[0] if parent >= 0 else np.eye(3)
        self.turns[i] = above.T @ rotation
        return self

    def reach(self, upper, lower, end, target, pole):
        """Two-bone reach: brings the head of `end` to `target`, with the joint pointing toward `pole`."""
        s = self.skeleton
        iu, il, ie = s.index(upper), s.index(lower), s.index(end)
        _, root = self.world(iu)
        a = np.linalg.norm(s.heads[il] - s.heads[iu])
        b = np.linalg.norm(s.heads[ie] - s.heads[il])
        line = np.asarray(target, float) - root
        dist = min(max(np.linalg.norm(line), abs(a - b) + 1e-3), (a + b) * 0.998)
        line = line / max(np.linalg.norm(line), 1e-9)
        side = np.asarray(pole, float) - root
        side = side - line * (side @ line)
        side = side / max(np.linalg.norm(side), 1e-9)
        cos = (a * a + dist * dist - b * b) / (2 * a * dist)
        sin = math.sqrt(max(0.0, 1 - cos * cos))
        joint = root + (line * cos + side * sin) * a
        tip = root + line * dist
        rest_u, rest_l = s.heads[il] - s.heads[iu], s.heads[ie] - s.heads[il]
        # Twist is taken from the bending plane, so elbows and knees never spin.
        plane = np.cross(side, line)
        self.orient(upper, _frame(joint - root, plane) @ _frame(rest_u, _rest_plane(rest_u, rest_l)).T)
        self.orient(lower, _frame(tip - joint, plane) @ _frame(rest_l, _rest_plane(rest_u, rest_l)).T)
        return self


def _rest_plane(upper, lower):
    n = np.cross(upper, lower)
    if np.linalg.norm(n) < 1e-4 * np.linalg.norm(upper) * np.linalg.norm(lower):
        n = np.cross(upper, [1.0, 0, 0])
        if np.linalg.norm(n) < 1e-6:
            n = np.cross(upper, [0, 1.0, 0])
    return n


def _frame(direction, plane):
    x = direction / np.linalg.norm(direction)
    z = plane - x * (plane @ x)
    z = z / np.linalg.norm(z)
    return np.stack([x, np.cross(z, x), z], axis=1)


class Clip:
    """`pose(p, t)` fills a pose for time t (0 to 1). Marks name moments, for example when a shot leaves."""

    def __init__(self, name, seconds, pose, loop=False, marks=None, rate=30):
        self.name, self.seconds, self.pose = name, seconds, pose
        self.loop, self.marks, self.rate = loop, marks or {}, rate

    def sample(self, skeleton):
        count = max(2, round(self.seconds * self.rate) + 1)
        times = np.linspace(0, self.seconds, count)
        turns, moves = [], []
        for t in times:
            p = Pose(skeleton)
            self.pose(p, 0.0 if self.loop and t == times[-1] else t / self.seconds)
            turns.append([quaternion(m) for m in p.turns])
            moves.append([skeleton.offset(i) + p.moves[i] for i in range(len(skeleton.names))])
        q = np.array(turns)
        for i in range(1, count):
            flip = np.einsum("ij,ij->i", q[i], q[i - 1]) < 0
            q[i, flip] *= -1
        return times.astype(np.float32), q.astype(np.float32), np.array(moves, np.float32)


def quaternion(m):
    """x, y, z, w from a rotation matrix."""
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = math.sqrt(t + 1) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = math.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2
        q = [0.0] * 4
        q[i] = s / 4
        q[j] = (m[j, i] + m[i, j]) / s
        q[k] = (m[k, i] + m[i, k]) / s
        q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q)
    return q / np.linalg.norm(q)


def ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def keys(t, *points):
    """Smooth curve through (time, value) pairs. Values may be numbers or tuples."""
    if t <= points[0][0]:
        return np.asarray(points[0][1], float)
    for (t0, a), (t1, b) in zip(points, points[1:]):
        if t <= t1:
            return np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float)) * ease((t - t0) / (t1 - t0))
    return np.asarray(points[-1][1], float)
