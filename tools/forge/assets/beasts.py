"""What the creatures share: real size, four-legged steps, resting and falling."""

import copy
import math

import numpy as np

from forge import field
from forge.rig import Pose, Skeleton, ease
from forge.shapes import facing, turn


def enlarge(m, size):
    """Creatures are described about two units tall, so brush strokes and edges keep their proportion. This gives them their real size."""
    small = m.skeleton
    m.skeleton = Skeleton()
    for name, parent, head in zip(small.names, small.parents, small.heads):
        m.skeleton.bone(name, None if parent < 0 else small.names[parent], head * size)
    m.scale = size
    for i, layer in enumerate(m.layers):
        layer.weigh = _weigher(m, i, layer, layer.weigh, size)
    m.sockets = {name: (bone, np.asarray(place, float) * size) for name, (bone, place) in m.sockets.items()}
    m.clips = [_grown(clip, small, size) for clip in m.clips]
    return m


def _weigher(m, index, layer, own, size):
    def weigh(p):
        p = p / size
        if own:
            return own(p)
        kinds, ops, mats, args, _, _, pts, starts = m.compiled()
        d, along = field.influences(p.astype(np.float32), kinds, ops, mats, args, pts, starts[index], starts[index + 1])
        near = np.exp(-(d - d.min(1, keepdims=True)) / layer.spread)
        out = {}
        for j, (name, bend) in enumerate(layer.bones):
            if name is None:
                continue
            share = near[:, j]
            if bend:
                other, a, b = bend
                t = np.clip((along[:, j] - a) / (b - a), 0, 1)
                t = t * t * (3 - 2 * t)
                out[other] = out.get(other, 0) + share * t
                share = share * (1 - t)
            out[name] = out.get(name, 0) + share
        return out

    return weigh


def _grown(clip, small, size):
    def pose(p, t):
        q = Pose(small)
        clip.pose(q, t)
        p.turns, p.moves = q.turns, [move * size for move in q.moves]

    big = copy.copy(clip)
    big.pose = pose
    if "stride" in clip.marks:
        big.marks = {**clip.marks, "stride": round(clip.marks["stride"] * size, 3)}
    return big


class Feet:
    """Where the ankles of a creature stand. `spots`: leg name -> (x, y, knee). The knee points along x, or along a given vector."""

    def __init__(self, ground, **spots):
        self.ground, self.spots = ground, spots

    def put(self, p, name, x=0.0, y=0.0, z=0.0, pitch=0.0):
        """Ankle relative to its place in the stance."""
        hx, hy, knee = self.spots[name]
        _, hip = p.world("leg" + name)
        target = np.array([hx + x, hy + y, self.ground + z])
        way = np.array([knee, 0.12 * np.sign(hy), 0]) if np.isscalar(knee) else np.array(knee)
        p.reach("leg" + name, "shin" + name, "foot" + name, target, (hip + target) / 2 + way)
        p.orient("foot" + name, turn(y=pitch))

    def stand(self, p, **moved):
        for name in self.spots:
            self.put(p, name, *moved.get(name, ()))

    def walk(self, p, t, stride, phases, duty=0.6, lift=0.2, tilt=22, wide=1.0, toe=0.0):
        """Feet on the ground move back exactly as fast as the creature moves on."""
        for name, phase in phases.items():
            x, z, pitch = step(t + phase, stride, duty, lift, tilt, toe)
            self.put(p, name, x, self.spots[name][1] * (wide - 1), z, pitch)


def step(t, stride, duty, lift, tilt=22, toe=0.0):
    """Path of one ankle: (x, z, pitch). `toe`: how far the toes reach out, so that they stay above the ground while the heel rises."""
    u = t % 1.0
    reach = stride * duty
    if u < duty:
        k = u / duty
        x, z, pitch = reach * (0.5 - k), 0.05 * lift * ease((k - 0.72) / 0.28), tilt * ease((k - 0.72) / 0.28)
    else:
        k = (u - duty) / (1 - duty)
        x, z = reach * (ease(k) - 0.5), lift * (0.05 * (1 - k) + math.sin(math.pi * k) ** 1.2)
        pitch = tilt * (1 - ease(k * 1.4)) - tilt * 0.6 * math.sin(math.pi * k) ** 2
    return x, z + toe * math.sin(math.radians(max(0.0, pitch))), pitch


WALK = {"BL": 0.0, "FL": 0.75, "BR": 0.5, "FR": 0.25}
TROT = {"FL": 0.0, "BR": 0.04, "FR": 0.5, "BL": 0.54}
BOUND = {"FL": 0.0, "FR": 0.1, "BL": 0.46, "BR": 0.56}


def drag(p, bone, place, rotation):
    """Puts a bone somewhere in model space, whatever hangs above it."""
    i = p.skeleton.index(bone)
    r, at = p.world(p.skeleton.parents[i])
    p.orient(bone, rotation)
    p.moves[i] = r.T @ (np.asarray(place, float) - at) - p.skeleton.offset(i)


def slab(m, name, tris, planes, base, color, bone, voxel=0.013, **options):
    """A faceted stone or crystal: a ball cut by planes given as (normal, distance)."""
    layer = m.layer(name, tris, voxel=voxel, **options)
    layer.at(base)
    layer.ball((0, 0, 0), max(d for _, d in planes) * 1.6, color, bone)
    for normal, d in planes:
        n = np.asarray(normal, float)
        n = n / np.linalg.norm(n)
        layer.half(n * d, -n, op="cut", color=color)
    return layer.at()


def crystal(layer, foot, tip, radius, color, bone, sides=6, sharp=0.35, twist=0.0):
    """Adds nothing but one crystal: a prism whose end runs to a point. Needs a layer of its own."""
    foot, tip = np.asarray(foot, float), np.asarray(tip, float)
    long = float(np.linalg.norm(tip - foot))
    frame = facing(tip - foot)
    layer.at(foot, frame)
    outline = [(radius * math.cos(math.tau * (i + twist) / sides), radius * math.sin(math.tau * (i + twist) / sides)) for i in range(sides)]
    layer.prism((0, 0, long / 2), outline, long, color, bone, r=0.004)
    flat = radius * math.cos(math.pi / sides)
    slope = math.atan2(flat, long * sharp)
    for i in range(sides):
        a = math.tau * (i + twist + 0.5) / sides
        out = np.array([math.cos(a) * math.cos(slope), math.sin(a) * math.cos(slope), math.sin(slope)])
        # Uneven faces look grown, not made.
        shift = 0.012 * math.sin(i * 2.4 + twist * 9)
        layer.half(np.array([0, 0, long - shift]), -out, op="cut", color=color)
    return layer.at()


def plate(layer, base, up, face, outline, thick, color, bone, edge=0.02):
    """A slab of ice, stone or horn that thins toward its rim. `outline`: (along up, sideways). Needs a layer of its own."""
    frame = facing(face, up)
    layer.at(base, frame)
    layer.prism((0, 0, 0), outline, thick, color, bone, r=0.006)
    top = max(u for u, _ in outline)
    slope = math.atan2(thick / 2 - edge / 2, top * 0.75)
    for q in (1, -1):
        layer.half((top, 0, q * edge / 2), (-math.sin(slope), 0, -q * math.cos(slope)), op="cut", color=color)
    return layer.at()
