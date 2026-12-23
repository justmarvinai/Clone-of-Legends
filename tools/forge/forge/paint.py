"""Hand-painted look, computed: colour, shine and small shapes for every texel."""

import numpy as np
from numba import njit, prange

from . import field, mesh
from .shapes import hex_rgb

SHADE = np.array([0.40, 0.33, 0.50])
WARM = np.array([1.06, 1.01, 0.92])


@njit(cache=True, fastmath=True, parallel=True)
def noise(points, sx, sy, sz, seed):
    out = np.empty(len(points), np.float32)
    for i in prange(len(points)):
        out[i] = field.fbm3(points[i, 0] * sx + seed, points[i, 1] * sy + seed * 1.7, points[i, 2] * sz - seed)
    return out


def tiled(points, sx, sy, sz, seed, period=None):
    """Noise that meets itself again after `period` along y, for pieces that continue in the next one."""
    out = noise(points, sx, sy, sz, seed)
    if period:
        share = ramp(period * 0.3, period * 0.5, points[:, 1])
        out = out * (1 - share) + noise(points - np.array([0, period, 0], np.float32), sx, sy, sz, seed) * share
    return out


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Canvas:
    """What a model's own `decorate` function may read and change. All arrays have one row per texel."""

    def __init__(self, model, layer, p, n, tint, rgb, shine):
        self.model, self.layer, self.p, self.n = model, layer, p, n
        self.tint, self.rgb, self.shine = tint, rgb, shine

    def on(self, layer=None, color=None):
        mask = np.ones(len(self.p), bool)
        if layer:
            mask &= self.layer == [l.name for l in self.model.layers].index(layer)
        if color:
            mask &= self.tint == self.model.color(color)
        return mask

    def brush(self, mask, color, strength=1.0, shine=None):
        """Blends a colour in. `mask` is 0 to 1 per texel."""
        weight = (np.asarray(mask, np.float32) * strength)[:, None]
        self.rgb += (hex_rgb(color) - self.rgb) * weight
        if shine is not None:
            self.shine += (shine - self.shine) * weight[:, 0]


def bake(model, arrays, vertices, normals, faces, uv, owner):
    """Returns albedo with shine in the alpha channel, and the tangent-space normal map, both as floats."""
    size = model.texture
    covered, bary = mesh.rasterize(uv, faces, size)
    ys, xs = np.nonzero(covered >= 0)
    tri = covered[ys, xs]
    w = bary[ys, xs]
    corner = faces[tri]
    p = np.einsum("ij,ijk->ik", w, vertices[corner]).astype(np.float32)
    n = np.einsum("ij,ijk->ik", w, normals[corner])
    n = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).astype(np.float32)
    layer = owner[faces[tri, 0]].astype(np.int64)
    # The whole model as a grid of distances, for the soft shadows between its parts.
    boxes = np.array([np.concatenate([vertices[owner == i].min(0), vertices[owner == i].max(0)]) if (owner == i).any() else np.zeros(6) for i in range(len(model.layers))]).astype(float)
    step = max(0.02, float(np.ptp(vertices, axis=0).max()) / 220)
    low = vertices.min(0).astype(float) - 0.3
    shape = tuple(int(c) for c in np.ceil((vertices.max(0) + 0.3 - low) / step))
    room = field.volume(low, step, shape, boxes, *arrays)
    hit, exact, tint, openness, fine, coarse = field.surface(p, n, layer, 0.045, *arrays, model.ao_reach, room, low, step)

    colors = np.array([hex_rgb(value) for value, _ in model.palette.values()])
    shines = np.array([shine for _, shine in model.palette.values()])
    rgb = colors[tint].astype(np.float32)
    shine = shines[tint].astype(np.float32)
    canvas = Canvas(model, layer, hit, exact, tint, rgb, shine)
    if model.decorate:
        model.decorate(canvas)
    rgb = canvas.rgb

    glow = canvas.shine > 0.9
    metal = ramp(0.3, 0.6, canvas.shine) * ~glow
    # Long brush strokes that wander, plus broad stains.
    wander = tiled(hit, 3.0, 3.0, 3.0, 5.0, model.period)[:, None] * 0.5
    strokes = tiled(hit + wander, 15, 15, 5, 11.0, model.period)
    stains = tiled(hit, 2.2, 2.2, 2.2, 31.0, model.period)
    rgb = rgb * (1 + (strokes - 0.5)[:, None] * 0.34 + (stains - 0.5)[:, None] * 0.26)
    shift = ((stains - 0.5) * 0.10)[:, None]
    rgb = rgb * (1 + shift * np.array([1.0, 0.1, -1.0]))

    # Painted light: brighter where the form faces the sky, darker toward the feet.
    height = hit[:, 2]
    top = max(float(np.percentile(height, 99)), 0.1)
    low, high = model.gradient
    rgb = rgb * (low + (high - low) * ramp(0, 1, height / top))[:, None]
    rgb = rgb * (0.90 + 0.16 * exact[:, 2])[:, None]
    sky = np.clip(exact[:, 2], 0, 1)[:, None]
    rgb = rgb * (1 + (WARM - 1) * sky)

    # Creases collect dark colour, edges are worn and bright.
    open_ = np.clip(openness * 1.12, 0, 1) ** 1.25
    rgb = rgb * (SHADE + (1 - SHADE) * open_[:, None])
    groove = ramp(0.04, 0.45, -fine)
    rgb = rgb * (1 - groove * 0.42)[:, None]
    edge = np.clip(ramp(0.10, 0.65, fine) * 0.75 + ramp(0.12, 0.7, coarse) * 0.35, 0, 1) * open_
    bright = rgb * (1.32 + metal[:, None] * 0.35) + 0.05 + metal[:, None] * np.array([0.12, 0.10, 0.06])
    rgb = rgb + (bright - rgb) * (edge * (0.62 + 0.38 * strokes))[:, None]
    rgb = np.where(glow[:, None], colors[tint] * (0.85 + 0.3 * strokes[:, None]), rgb)

    albedo = np.zeros((size, size, 4), np.float32)
    albedo[ys, xs, :3] = np.clip(rgb, 0.012, 1)
    albedo[ys, xs, 3] = np.clip(canvas.shine, 0, 1)

    tangent = _tangent_space(vertices, faces, uv, tri, n, exact)
    bumps = np.zeros((size, size, 3), np.float32)
    bumps[ys, xs] = tangent
    filled = covered >= 0
    albedo = mesh.spread(albedo, filled.copy(), 8)
    bumps = mesh.spread(bumps, filled.copy(), 8)
    empty = np.abs(bumps).sum(-1) < 1e-6
    bumps[empty] = (0, 0, 1)
    albedo[empty, :3] = rgb.mean(0)
    # Shapes are soft, half the detail is enough for the normals.
    bumps = bumps.reshape(size // 2, 2, size // 2, 2, 3).mean((1, 3))
    bumps /= np.maximum(np.linalg.norm(bumps, axis=2, keepdims=True), 1e-6)
    return albedo, bumps * 0.5 + 0.5


def _tangent_space(vertices, faces, uv, tri, n, exact):
    """Same frame as three.js derives in the fragment shader: the directions in which u and v grow."""
    f = faces[tri]
    e1, e2 = vertices[f[:, 1]] - vertices[f[:, 0]], vertices[f[:, 2]] - vertices[f[:, 0]]
    d1, d2 = uv[f[:, 1]] - uv[f[:, 0]], uv[f[:, 2]] - uv[f[:, 0]]
    a, b = np.cross(e2, n), np.cross(n, e1)
    sign = np.sign(np.einsum("ij,ij->i", e1, a))[:, None]
    t = (a * d1[:, :1] + b * d2[:, :1]) * sign
    s = (a * d1[:, 1:] + b * d2[:, 1:]) * sign
    scale = np.sqrt(np.maximum(np.maximum((t * t).sum(1), (s * s).sum(1)), 1e-18))[:, None]
    frame = np.stack([t / scale, s / scale, n], axis=2)
    det = np.linalg.det(frame)
    safe = np.abs(det) > 1e-3
    out = np.tile(np.array([0, 0, 1.0]), (len(n), 1))
    out[safe] = np.linalg.solve(frame[safe], exact[safe][:, :, None])[:, :, 0]
    out[:, 2] = np.maximum(out[:, 2], 0.15)
    return out / np.linalg.norm(out, axis=1, keepdims=True)
