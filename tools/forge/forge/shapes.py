"""The vocabulary for describing models. Axes: x forward, y left, z up. One unit is about a metre."""

import math

import numpy as np

from . import field

OPS = {"join": field.JOIN, "cut": field.CUT, "keep": field.KEEP, "raise": field.RAISE, "paint": field.PAINT}


def turn(x=0.0, y=0.0, z=0.0):
    """Rotation matrix from degrees, applied in the order x, y, z."""
    cx, sx = math.cos(math.radians(x)), math.sin(math.radians(x))
    cy, sy = math.cos(math.radians(y)), math.sin(math.radians(y))
    cz, sz = math.cos(math.radians(z)), math.sin(math.radians(z))
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return rz @ ry @ rx


def facing(direction, up=(0, 0, 1)):
    """Rotation whose z axis points along `direction` and whose x axis stays close to `up`."""
    z = np.asarray(direction, float)
    z = z / np.linalg.norm(z)
    u = np.asarray(up, float)
    x = u - z * (u @ z)
    if np.linalg.norm(x) < 1e-6:
        x = np.array([1.0, 0, 0]) - z * z[0]
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z], axis=1)


class Layer:
    """One closed body made of blended shapes. Layers never blend with each other, so colours stay crisp."""

    def __init__(self, model, name, tris, voxel=0.016, density=1.0, spread=0.03, hidden=True):
        self.model, self.name, self.tris, self.voxel = model, name, tris, voxel
        self.density, self.spread, self.hidden = density, spread, hidden
        self.rows, self.bones = [], []
        self.weigh = None
        # Half length along y at which the mesh is cut open, for pieces that continue in the next one.
        self.window = None
        # How far below the ground there is something to find.
        self.below = 0.6
        self.frame = (np.zeros(3), np.eye(3))

    def at(self, position=(0, 0, 0), rotation=None):
        """Following shapes are placed relative to this frame."""
        self.frame = (np.asarray(position, float), np.eye(3) if rotation is None else rotation)
        return self

    def _add(self, op, kind, position, rotation, args, k, color, bone, bend=None, scale=None):
        origin, basis = self.frame
        rotation = np.eye(3) if rotation is None else rotation
        world = basis @ rotation
        place = origin + basis @ np.asarray(position, float)
        matrix = np.zeros((3, 4))
        matrix[:, :3] = world.T
        matrix[:, 3] = -world.T @ place
        full = np.zeros(8)
        full[: len(args)] = args
        if scale is not None:
            # Stretched shape: the distance is only a lower bound, which is safe.
            matrix = np.asarray(scale, float)[:, None] ** -1 * matrix
            full[6] = min(scale)
        code = OPS.get(op, op)
        self.rows.append((kind, code, matrix, full, k, self.model.color(color) if color else 0))
        self.bones.append((bone, bend))
        return self

    def ball(self, p, r, color, bone=None, k=0.0, rot=None, op="join", bend=None):
        if np.isscalar(r):
            return self._add(op, field.SPHERE, p, rot, [r], k, color, bone, bend)
        return self._add(op, field.ELLIPSOID, p, rot, list(r), k, color, bone, bend)

    def limb(self, a, b, r1, r2, color, bone=None, k=0.0, flat=1.0, op="join", bend=None, up=(0, 0, 1)):
        """Rounded cone between two points. `flat` above 1 thins it sideways. `bend` = (second bone, from, to)."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        length = float(np.linalg.norm(b - a))
        return self._add(op, field.LIMB, a, facing(b - a, up), [length, r1, r2, flat], k, color, bone, bend)

    def tube(self, points, radii, color, bone=None, k=None, op="join"):
        """Chain of limbs through several points."""
        if np.isscalar(radii):
            radii = [radii] * len(points)
        for i in range(len(points) - 1):
            b = bone[i] if isinstance(bone, (list, tuple)) else bone
            self.limb(points[i], points[i + 1], radii[i], radii[i + 1], color, b, k or min(radii) * 0.5, op=op)
        return self

    def box(self, p, size, color, bone=None, r=0.02, k=0.0, rot=None, op="join", lift=0.0):
        half = [s / 2 for s in size]
        return self._add(op, field.BOX, p, rot, half + [min(r, min(half) * 0.98), 0, 0, 0, lift], k, color, bone)

    def disc(self, p, radius, height, color, bone=None, r=0.01, k=0.0, rot=None, op="join", lift=0.0):
        r = min(r, height * 0.49, radius * 0.9)
        return self._add(op, field.DISC, p, rot, [radius, height / 2, r, 0, 0, 0, 0, lift], k, color, bone)

    def ring(self, p, radius, tube, color, bone=None, k=0.0, rot=None, tall=1.0, half=0.0, op="join", lift=0.0):
        args = [radius, tube, tall, math.radians(half), 0, 0, 0, lift]
        return self._add(op, field.RING, p, rot, args, k, color, bone)

    def cone(self, p, height, r1, r2, color, bone=None, r=0.01, k=0.0, rot=None, op="join", lift=0.0, bend=None):
        args = [height / 2, r1, r2, r, 0, 0, 0, lift]
        return self._add(op, field.CONE, p, rot, args, k, color, bone, bend)

    def prism(self, p, outline, height, color, bone=None, r=0.01, k=0.0, rot=None, op="join", lift=0.0):
        start, count = self.model.outline(outline)
        return self._add(op, field.PRISM, p, rot, [start, count, height / 2, r, 0, 0, 0, lift], k, color, bone)

    def lathe(self, p, profile, color, bone=None, r=0.0, k=0.0, rot=None, op="join", bend=None, scale=None):
        start, count = self.model.outline(profile)
        return self._add(op, field.LATHE, p, rot, [start, count, 0, r], k, color, bone, bend, scale)

    def half(self, p, normal, k=0.0, op="cut", color=None, bone=None):
        """Half space below a plane; `normal` points out of it."""
        return self._add(op, field.HALF, p, facing(normal), [0], k, color, bone)

    def rough(self, amount, scale, scale_z=None):
        return self._add(field.NOISE, 0, (0, 0, 0), None, [amount, scale, scale_z or scale], 0, None, None)

    def folds(self, p, amount, count, top, bottom, phase=0.0, drift=0.6, rot=None):
        """Cloth folds around a vertical axis, fading in from `top` down to `bottom` (heights around p)."""
        self._add(field.FOLD, 0, p, rot, [amount, count, phase, top, bottom, drift], 0, None, None)
        # Folds bend the space for the shapes after them, so they go first.
        self.rows.insert(0, self.rows.pop())
        self.bones.insert(0, self.bones.pop())
        return self


class Model:
    """Everything needed to build one asset."""

    def __init__(self, name, palette, texture=1024):
        self.name, self.texture = name, texture
        self.palette = {"none": ("#ff00ff", 0.0), **palette}
        self.names = list(self.palette)
        self.layers, self.points = [], []
        self.skeleton = None
        self.clips = []
        self.sockets = {}
        self.decorate = None
        self.ao_reach = 0.45
        self.ground = True
        self.gradient = (0.8, 1.1)
        self.extent = 2.2
        self.kind = "unit"
        self.bumps = True
        # Length along y after which the piece repeats, so that the brush strokes meet at the seam.
        self.period = None
        # WebP quality of the colours.
        self.quality = 86
        # Large things are described small, so that details keep their proportion, and enlarged on export.
        self.scale = 1.0
        # Outline on the ground that blocks movement, as (x, y) pairs before scaling.
        self.footprint = None

    def color(self, name):
        return self.names.index(name)

    def layer(self, name, tris, **options):
        layer = Layer(self, name, tris, **options)
        self.layers.append(layer)
        return layer

    def outline(self, points):
        start = len(self.points)
        self.points.extend(points)
        return start, len(points)

    def compiled(self):
        """Arrays for the distance functions."""
        rows = [row for layer in self.layers for row in layer.rows]
        starts = np.cumsum([0] + [len(layer.rows) for layer in self.layers]).astype(np.int64)
        return (
            np.array([r[0] for r in rows], dtype=np.int64),
            np.array([r[1] for r in rows], dtype=np.int64),
            np.array([r[2] for r in rows]),
            np.array([r[3] for r in rows]),
            np.array([r[4] for r in rows], dtype=float),
            np.array([r[5] for r in rows], dtype=np.int64),
            np.array(self.points if self.points else [[0.0, 0.0]], dtype=float),
            starts,
        )


def both(build):
    """Runs a description once per side: +1 is left, -1 is right."""
    build(1)
    build(-1)


def hex_rgb(value):
    value = value.lstrip("#")
    return np.array([int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)])
