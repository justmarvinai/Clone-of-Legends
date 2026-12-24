"""From distance fields to a textured low-detail mesh."""

import fast_simplification
import numpy as np
import xatlas
from numba import njit
from skimage.measure import marching_cubes

from . import field


def _bounds(arrays, layer, size=2.2, coarse=0.09, below=0.6):
    """Finds where a layer is by looking at a coarse grid first."""
    axis = np.arange(-size, size + coarse, coarse)
    up = np.arange(-below, size * 3, coarse)
    grid = np.stack(np.meshgrid(axis, axis, up, indexing="ij"), -1).reshape(-1, 3).astype(np.float32)
    near = grid[field.distance(grid, *arrays, layer) < coarse * 1.2]
    if len(near) == 0:
        raise ValueError("empty layer")
    return near.min(0) - coarse, near.max(0) + coarse


def extract(arrays, index, layer, extent=2.2):
    """Fine mesh of one layer, reduced to its triangle budget and snapped back onto the exact surface."""
    low, high = _bounds(arrays, index, extent, max(0.05, extent * 0.04), layer.below)
    step = layer.voxel
    axes = [np.arange(low[i], high[i] + step, step, dtype=np.float32) for i in range(3)]
    if layer.window:
        # An open cut: the shape goes on in the next piece, so nothing marks the seam.
        axes[1] = np.linspace(-layer.window, layer.window, round(2 * layer.window / step) + 1, dtype=np.float32)
        step_y = float(axes[1][1] - axes[1][0])
    shape = tuple(len(a) for a in axes)
    points = np.stack(np.meshgrid(*axes, indexing="ij"), -1).reshape(-1, 3)
    volume = field.distance(points, *arrays, index).reshape(shape)
    vertices, faces, _, _ = marching_cubes(volume, 0.0, spacing=(step, step_y if layer.window else step, step))
    vertices = vertices.astype(np.float32) + np.array([a[0] for a in axes], dtype=np.float32)
    faces = faces[:, ::-1]
    # Careful first. Thin sheets with many sharp edges need more force to get down to their budget.
    for force in (4, 6, 8, 10):
        if len(faces) <= layer.tris * 1.04:
            break
        share = 1 - layer.tris / len(faces)
        vertices, faces = fast_simplification.simplify(vertices, faces.astype(np.int32), share, agg=force)
    vertices = np.asarray(vertices, np.float32)
    normals = gradient(arrays, index, vertices)
    for _ in range(3):
        off = field.distance(vertices, *arrays, index)
        vertices = vertices - normals * np.clip(off, -step, step)[:, None]
        normals = gradient(arrays, index, vertices)
    if layer.window:
        ends = np.abs(np.abs(vertices[:, 1]) - layer.window) < step * 0.75
        vertices[ends, 1] = np.sign(vertices[ends, 1]) * layer.window
    faces = np.asarray(faces, np.int64)
    # Outward winding, checked against the exact normals.
    a, b, c = (vertices[faces[:, i]] for i in range(3))
    cross = np.cross(b - a, c - a)
    if (np.einsum("ij,ij->i", cross, normals[faces[:, 0]]) < 0).mean() > 0.5:
        faces = faces[:, ::-1]
        cross = -cross
    return vertices, normals, faces[np.linalg.norm(cross, axis=1) > 1e-9]


def gradient(arrays, index, points, h=0.004):
    out = np.empty_like(points)
    for i in range(3):
        step = np.zeros(3, np.float32)
        step[i] = h
        out[:, i] = field.distance(points + step, *arrays, index) - field.distance(points - step, *arrays, index)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


def drop_hidden(arrays, layers, parts, margin=0.03):
    """Removes triangles that lie deep inside another layer. Nobody can ever see them."""
    kept = []
    for i, (v, n, f) in enumerate(parts):
        if layers[i].hidden:
            buried = np.zeros(len(v), bool)
            for j in range(len(parts)):
                if j != i:
                    buried |= field.distance(v, *arrays, j) < -margin
            f = f[~buried[f].all(1)]
        used = np.unique(f)
        remap = np.zeros(len(v), np.int64)
        remap[used] = np.arange(len(used))
        kept.append((v[used], n[used], remap[f]))
    return kept


def unwrap(parts, layers, size, padding=4):
    """One texture layout for all parts. Layers with higher density get more texture space."""
    atlas = xatlas.Atlas()
    for (v, n, f), layer in zip(parts, layers):
        scale = np.sqrt(layer.density)
        atlas.add_mesh(v * scale, f.astype(np.uint32), n)
    chart = xatlas.ChartOptions()
    chart.max_iterations = 2
    chart.normal_deviation_weight = 1.6
    pack = xatlas.PackOptions()
    pack.resolution = size
    pack.padding = padding
    pack.bilinear = True
    pack.rotate_charts = True
    pack.bruteForce = False
    atlas.generate(chart, pack)
    if atlas.atlas_count > 1:
        # Too full: pack again with an automatically found texel density.
        atlas = xatlas.Atlas()
        area = 0.0
        for (v, n, f), layer in zip(parts, layers):
            scale = np.sqrt(layer.density)
            atlas.add_mesh(v * scale, f.astype(np.uint32), n)
            a, b, c = (v[f[:, i]] * scale for i in range(3))
            area += np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2
        pack.texels_per_unit = float(np.sqrt(size * size * 0.52 / area))
        atlas.generate(chart, pack)
    vertices, normals, faces, uvs, owner = [], [], [], [], []
    base = 0
    for i, (v, n, _) in enumerate(parts):
        source, index, uv = atlas[i]
        vertices.append(v[source])
        normals.append(n[source])
        faces.append(index.astype(np.int64) + base)
        uvs.append(uv)
        owner.append(np.full(len(source), i, np.int32))
        base += len(source)
    print(f"  texture use {atlas.utilization * 100:.0f}%, atlas {atlas.width}x{atlas.height}, charts {atlas.chart_count}")
    return tuple(np.concatenate(x) for x in (vertices, normals, faces, uvs, owner))


@njit(cache=True)
def rasterize(uv, faces, size):
    """Which triangle covers each texel, with its barycentric coordinates."""
    owner = np.full((size, size), -1, np.int64)
    bary = np.zeros((size, size, 3), np.float32)
    for t in range(len(faces)):
        i0, i1, i2 = faces[t]
        ax, ay = uv[i0, 0] * size - 0.5, uv[i0, 1] * size - 0.5
        bx, by = uv[i1, 0] * size - 0.5, uv[i1, 1] * size - 0.5
        cx, cy = uv[i2, 0] * size - 0.5, uv[i2, 1] * size - 0.5
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(area) < 1e-9:
            continue
        x0, x1 = max(0, int(min(ax, bx, cx)) - 1), min(size - 1, int(max(ax, bx, cx)) + 2)
        y0, y1 = max(0, int(min(ay, by, cy)) - 1), min(size - 1, int(max(ay, by, cy)) + 2)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                w1 = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area
                w2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area
                w0 = 1 - w1 - w2
                slack = -0.02
                if w0 >= slack and w1 >= slack and w2 >= slack:
                    owner[y, x] = t
                    bary[y, x, 0], bary[y, x, 1], bary[y, x, 2] = w0, w1, w2
    return owner, bary


@njit(cache=True)
def spread(image, filled, rounds):
    """Bleeds colours over the borders of the charts so that smaller mip levels show no seams."""
    h, w, c = image.shape
    for _ in range(rounds):
        before = filled.copy()
        for y in range(h):
            for x in range(w):
                if before[y, x]:
                    continue
                n = 0
                for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and before[yy, xx]:
                        for k in range(c):
                            image[y, x, k] = image[y, x, k] * (n / (n + 1)) + image[yy, xx, k] / (n + 1)
                        n += 1
                if n:
                    filled[y, x] = True
    return image
