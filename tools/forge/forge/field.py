"""Compiled distance fields: a list of simple shapes, folded together one after the other."""

import math

import numpy as np
from numba import njit, prange

SPHERE, ELLIPSOID, LIMB, BOX, DISC, RING, CONE, PRISM, LATHE, HALF = range(10)
JOIN, CUT, KEEP, RAISE, PAINT, NOISE, FOLD = range(7)


@njit(cache=True, fastmath=True)
def _hash(ix, iy, iz):
    n = (ix * 374761393 + iy * 668265263 + iz * 1274126177) & 0x7FFFFFFF
    n = ((n ^ (n >> 13)) * 1103515245) & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


@njit(cache=True, fastmath=True)
def noise3(x, y, z):
    """Smooth value noise, 0 to 1."""
    fx, fy, fz = math.floor(x), math.floor(y), math.floor(z)
    ix, iy, iz = int(fx), int(fy), int(fz)
    tx, ty, tz = x - fx, y - fy, z - fz
    tx, ty, tz = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty), tz * tz * (3 - 2 * tz)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (tx if dx else 1 - tx) * (ty if dy else 1 - ty) * (tz if dz else 1 - tz)
                out += w * _hash(ix + dx, iy + dy, iz + dz)
    return out


@njit(cache=True, fastmath=True)
def fbm3(x, y, z):
    return (
        noise3(x, y, z) * 0.533
        + noise3(x * 2.03 + 7.1, y * 2.03, z * 2.03) * 0.267
        + noise3(x * 4.1, y * 4.1 + 3.7, z * 4.1) * 0.133
        + noise3(x * 8.3, y * 8.3, z * 8.3 + 5.3) * 0.067
    )


@njit(cache=True, fastmath=True)
def _polygon(px, py, pts, start, count):
    """Signed distance to a closed outline."""
    best = 1e18
    inside = False
    j = start + count - 1
    for i in range(start, start + count):
        ax, ay, bx, by = pts[i, 0], pts[i, 1], pts[j, 0], pts[j, 1]
        ex, ey, wx, wy = bx - ax, by - ay, px - ax, py - ay
        t = (wx * ex + wy * ey) / max(ex * ex + ey * ey, 1e-12)
        t = min(1.0, max(0.0, t))
        dx, dy = wx - ex * t, wy - ey * t
        best = min(best, dx * dx + dy * dy)
        if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax:
            inside = not inside
        j = i
    d = math.sqrt(best)
    return -d if inside else d


@njit(cache=True, fastmath=True)
def _cone(q, z, h, r1, r2):
    """Capped cone along z from -h to h."""
    k2x, k2y = r2 - r1, 2 * h
    cax = q - min(q, r1 if z < 0 else r2)
    cay = abs(z) - h
    t = ((r2 - q) * k2x + (h - z) * k2y) / (k2x * k2x + k2y * k2y)
    t = min(1.0, max(0.0, t))
    cbx, cby = q - r2 + k2x * t, z - h + k2y * t
    s = -1.0 if cbx < 0 and cay < 0 else 1.0
    return s * math.sqrt(min(cax * cax + cay * cay, cbx * cbx + cby * cby))


@njit(cache=True, fastmath=True)
def _shape(kind, x, y, z, a, pts):
    if kind == SPHERE:
        return math.sqrt(x * x + y * y + z * z) - a[0]
    if kind == ELLIPSOID:
        k0 = math.sqrt((x / a[0]) ** 2 + (y / a[1]) ** 2 + (z / a[2]) ** 2)
        k1 = math.sqrt((x / a[0] ** 2) ** 2 + (y / a[1] ** 2) ** 2 + (z / a[2] ** 2) ** 2)
        if k1 < 1e-9:
            return -min(a[0], a[1], a[2])
        return k0 * (k0 - 1.0) / k1
    if kind == LIMB:
        # Rounded cone from the origin to (0, 0, h).
        h, r1, r2 = a[0], a[1], a[2]
        flat = a[3]
        q = math.sqrt(x * x + (y * flat) ** 2)
        b = (r1 - r2) / max(h, 1e-6)
        if abs(b) >= 1.0:
            return math.sqrt(q * q + z * z) - r1
        s = math.sqrt(1 - b * b)
        k = -q * b + z * s
        if k < 0:
            d = math.sqrt(q * q + z * z) - r1
        elif k > s * h:
            d = math.sqrt(q * q + (z - h) ** 2) - r2
        else:
            d = q * s + z * b - r1
        return d / max(1.0, flat)
    if kind == BOX:
        r = a[3]
        dx, dy, dz = abs(x) - a[0] + r, abs(y) - a[1] + r, abs(z) - a[2] + r
        out = math.sqrt(max(dx, 0) ** 2 + max(dy, 0) ** 2 + max(dz, 0) ** 2)
        return out + min(max(dx, dy, dz), 0.0) - r
    if kind == DISC:
        r = a[2]
        dx = math.sqrt(x * x + y * y) - a[0] + r
        dz = abs(z) - a[1] + r
        return math.sqrt(max(dx, 0) ** 2 + max(dz, 0) ** 2) + min(max(dx, dz), 0.0) - r
    if kind == RING:
        # Radius, tube radius, tube height factor, half opening angle around +x (0: closed).
        q = math.sqrt(x * x + y * y)
        if a[3] > 0:
            ang = abs(math.atan2(y, x))
            if ang > a[3]:
                ex, ey = math.cos(a[3]) * a[0], math.sin(a[3]) * a[0]
                return math.sqrt((x - ex) ** 2 + (abs(y) - ey) ** 2 + z * z) - a[1]
        dz = z / a[2]
        return (math.sqrt((q - a[0]) ** 2 + dz * dz) - a[1]) * min(1.0, a[2])
    if kind == CONE:
        r = a[3]
        return _cone(math.sqrt(x * x + y * y), z, a[0] - r, max(1e-4, a[1] - r), max(1e-4, a[2] - r)) - r
    if kind == PRISM:
        # Outline in the xy plane, thickness along z.
        r = a[3]
        d = _polygon(x, y, pts, int(a[0]), int(a[1])) + r
        w = abs(z) - a[2] + r
        return min(max(d, w), 0.0) + math.sqrt(max(d, 0) ** 2 + max(w, 0) ** 2) - r
    if kind == LATHE:
        # Closed outline of (radius, height) turned around z.
        return _polygon(math.sqrt(x * x + y * y), z, pts, int(a[0]), int(a[1])) - a[3]
    return z  # HALF: everything below the local plane


@njit(cache=True, fastmath=True)
def _fold(px, py, pz, kinds, ops, mats, args, ks, tints, pts, start, end):
    """Distance and colour index of one layer at one point."""
    d = 1e9
    tint = 0
    for i in range(start, end):
        m = mats[i]
        x = m[0, 0] * px + m[0, 1] * py + m[0, 2] * pz + m[0, 3]
        y = m[1, 0] * px + m[1, 1] * py + m[1, 2] * pz + m[1, 3]
        z = m[2, 0] * px + m[2, 1] * py + m[2, 2] * pz + m[2, 3]
        op, a, k = ops[i], args[i], ks[i]
        if op == NOISE:
            d += a[0] * (fbm3(x * a[1], y * a[1], z * a[2]) * 2 - 1)
            continue
        if op == FOLD:
            # Cloth folds: bends space around the local z axis for everything that follows, so walls keep their thickness.
            grow = min(1.0, max(0.0, (z - a[3]) / (a[4] - a[3])))
            r = math.sqrt(x * x + y * y)
            if grow > 0 and r > 1e-5:
                ang = math.atan2(y, x)
                shift = -a[0] * grow * math.cos(ang * a[1] + a[2] + math.sin(z * 2.1 + ang * 2) * a[5]) * min(1.0, r * 6) / r
                px += (m[0, 0] * x + m[1, 0] * y) * shift
                py += (m[0, 1] * x + m[1, 1] * y) * shift
                pz += (m[0, 2] * x + m[1, 2] * y) * shift
            continue
        e = _shape(kinds[i], x, y, z, a, pts)
        if a[6] > 0:
            e *= a[6]
        if op == JOIN:
            if e < d:
                tint = tints[i]
            if k > 0:
                h = max(k - abs(d - e), 0.0) / k
                d = min(d, e) - h * h * k * 0.25
            else:
                d = min(d, e)
        elif op == CUT:
            if -e > d:
                if tints[i] > 0:
                    tint = tints[i]
            h = max(k - abs(d + e), 0.0) / k if k > 0 else 0.0
            d = max(d, -e) + h * h * k * 0.25
        elif op == KEEP:
            h = max(k - abs(d - e), 0.0) / k if k > 0 else 0.0
            d = max(d, e) + h * h * k * 0.25
        elif op == RAISE:
            t = min(1.0, max(0.0, 0.5 - e / k))
            t = t * t * (3 - 2 * t)
            if t > 0.5 and tints[i] > 0:
                tint = tints[i]
            d -= a[7] * t
        elif op == PAINT:
            if e < 0:
                tint = tints[i]
    return d, tint


@njit(cache=True, fastmath=True, parallel=True)
def distance(points, kinds, ops, mats, args, ks, tints, pts, starts, layer):
    """Distance at every point: of one layer, or of the closest one when `layer` is -1."""
    out = np.empty(len(points), dtype=np.float32)
    for n in prange(len(points)):
        x, y, z = points[n, 0], points[n, 1], points[n, 2]
        if layer >= 0:
            out[n] = _fold(x, y, z, kinds, ops, mats, args, ks, tints, pts, starts[layer], starts[layer + 1])[0]
        else:
            best = 1e9
            for i in range(len(starts) - 1):
                best = min(best, _fold(x, y, z, kinds, ops, mats, args, ks, tints, pts, starts[i], starts[i + 1])[0])
            out[n] = best
    return out


@njit(cache=True, fastmath=True, parallel=True)
def influences(points, kinds, ops, mats, args, pts, start, end):
    """Distance from every point to every single joined shape, for skin weights."""
    out = np.full((len(points), end - start), 1e9, dtype=np.float32)
    along = np.zeros((len(points), end - start), dtype=np.float32)
    for n in prange(len(points)):
        px, py, pz = points[n, 0], points[n, 1], points[n, 2]
        for i in range(start, end):
            if ops[i] != JOIN:
                continue
            m = mats[i]
            x = m[0, 0] * px + m[0, 1] * py + m[0, 2] * pz + m[0, 3]
            y = m[1, 0] * px + m[1, 1] * py + m[1, 2] * pz + m[1, 3]
            z = m[2, 0] * px + m[2, 1] * py + m[2, 2] * pz + m[2, 3]
            e = _shape(kinds[i], x, y, z, args[i], pts)
            out[n, i - start] = e * args[i][6] if args[i][6] > 0 else e
            along[n, i - start] = z
    return out, along


@njit(cache=True, fastmath=True, parallel=True)
def volume(low, step, shape, boxes, kinds, ops, mats, args, ks, tints, pts, starts):
    """Distance to the closest layer on a grid. Layers whose box is farther than the best hit are skipped."""
    out = np.empty(shape, dtype=np.float32)
    for ix in prange(shape[0]):
        x = low[0] + ix * step
        for iy in range(shape[1]):
            y = low[1] + iy * step
            for iz in range(shape[2]):
                z = low[2] + iz * step
                best = 0.6
                for i in range(len(starts) - 1):
                    b = boxes[i]
                    ex = max(b[0] - x, 0.0, x - b[3])
                    ey = max(b[1] - y, 0.0, y - b[4])
                    ez = max(b[2] - z, 0.0, z - b[5])
                    if ex * ex + ey * ey + ez * ez > best * best and best > 0:
                        continue
                    best = min(best, _fold(x, y, z, kinds, ops, mats, args, ks, tints, pts, starts[i], starts[i + 1])[0])
                out[ix, iy, iz] = best
    return out


@njit(cache=True, fastmath=True)
def _sample(grid, low, step, x, y, z):
    fx, fy, fz = (x - low[0]) / step, (y - low[1]) / step, (z - low[2]) / step
    ix, iy, iz = int(math.floor(fx)), int(math.floor(fy)), int(math.floor(fz))
    if ix < 0 or iy < 0 or iz < 0 or ix >= grid.shape[0] - 1 or iy >= grid.shape[1] - 1 or iz >= grid.shape[2] - 1:
        return 0.6
    tx, ty, tz = fx - ix, fy - iy, fz - iz
    a = grid[ix, iy, iz] * (1 - tz) + grid[ix, iy, iz + 1] * tz
    b = grid[ix, iy + 1, iz] * (1 - tz) + grid[ix, iy + 1, iz + 1] * tz
    c = grid[ix + 1, iy, iz] * (1 - tz) + grid[ix + 1, iy, iz + 1] * tz
    d = grid[ix + 1, iy + 1, iz] * (1 - tz) + grid[ix + 1, iy + 1, iz + 1] * tz
    return (a * (1 - ty) + b * ty) * (1 - tx) + (c * (1 - ty) + d * ty) * tx


@njit(cache=True, fastmath=True)
def _d(x, y, z, s, e, kinds, ops, mats, args, ks, tints, pts):
    return _fold(x, y, z, kinds, ops, mats, args, ks, tints, pts, s, e)[0]


@njit(cache=True, fastmath=True, parallel=True)
def surface(points, normals, layers, reach, kinds, ops, mats, args, ks, tints, pts, starts, ao_reach, room, room_low, room_step):
    """Finds the exact surface near each texel and measures what the painter needs to know.

    Returns hit point, normal, colour index, openness (0 buried, 1 open), fine and coarse curvature.
    """
    n = len(points)
    hit = np.empty((n, 3), dtype=np.float32)
    nrm = np.empty((n, 3), dtype=np.float32)
    tint = np.empty(n, dtype=np.int32)
    openness = np.empty(n, dtype=np.float32)
    fine = np.empty(n, dtype=np.float32)
    coarse = np.empty(n, dtype=np.float32)
    golden = math.pi * (3 - math.sqrt(5))

    for i in prange(n):
        s, e = starts[layers[i]], starts[layers[i] + 1]
        x, y, z = points[i, 0], points[i, 1], points[i, 2]
        nx, ny, nz = normals[i, 0], normals[i, 1], normals[i, 2]
        moved = 0.0
        for _ in range(6):
            d = _d(x, y, z, s, e, kinds, ops, mats, args, ks, tints, pts)
            step = min(reach - moved, max(-reach - moved, -d))
            x, y, z, moved = x + nx * step, y + ny * step, z + nz * step, moved + step
            if abs(d) < 1e-4:
                break
        h = 0.0025
        gx = _d(x + h, y, z, s, e, kinds, ops, mats, args, ks, tints, pts) - _d(x - h, y, z, s, e, kinds, ops, mats, args, ks, tints, pts)
        gy = _d(x, y + h, z, s, e, kinds, ops, mats, args, ks, tints, pts) - _d(x, y - h, z, s, e, kinds, ops, mats, args, ks, tints, pts)
        gz = _d(x, y, z + h, s, e, kinds, ops, mats, args, ks, tints, pts) - _d(x, y, z - h, s, e, kinds, ops, mats, args, ks, tints, pts)
        length = math.sqrt(gx * gx + gy * gy + gz * gz)
        if length < 1e-7 or (gx * nx + gy * ny + gz * nz) < 0:
            gx, gy, gz = nx, ny, nz
        else:
            gx, gy, gz = gx / length, gy / length, gz / length
        hit[i, 0], hit[i, 1], hit[i, 2] = x, y, z
        nrm[i, 0], nrm[i, 1], nrm[i, 2] = gx, gy, gz
        # The colour is read slightly inside, where neighbouring shapes no longer compete.
        tint[i] = _fold(x - gx * 0.001, y - gy * 0.001, z - gz * 0.001, kinds, ops, mats, args, ks, tints, pts, s, e)[1]

        # Two directions along the surface.
        if abs(gz) < 0.9:
            tx, ty, tz = -gy, gx, 0.0
        else:
            tx, ty, tz = 0.0, -gz, gy
        length = math.sqrt(tx * tx + ty * ty + tz * tz)
        tx, ty, tz = tx / length, ty / length, tz / length
        bx, by, bz = gy * tz - gz * ty, gz * tx - gx * tz, gx * ty - gy * tx
        for scale in (0, 1):
            r = 0.012 if scale == 0 else 0.05
            total = (
                _d(x + tx * r, y + ty * r, z + tz * r, s, e, kinds, ops, mats, args, ks, tints, pts)
                + _d(x - tx * r, y - ty * r, z - tz * r, s, e, kinds, ops, mats, args, ks, tints, pts)
                + _d(x + bx * r, y + by * r, z + bz * r, s, e, kinds, ops, mats, args, ks, tints, pts)
                + _d(x - bx * r, y - by * r, z - bz * r, s, e, kinds, ops, mats, args, ks, tints, pts)
            ) / (4 * r)
            if scale == 0:
                fine[i] = total
            else:
                coarse[i] = total

        # Openness: walks a few steps in many directions and asks how much room is left.
        blocked = 0.0
        weight = 0.0
        for j in range(18):
            up = 1 - (j + 0.5) / 18 * 0.94
            side = math.sqrt(1 - up * up)
            ang = j * golden
            cx, cy = math.cos(ang) * side, math.sin(ang) * side
            dx = tx * cx + bx * cy + gx * up
            dy = ty * cx + by * cy + gy * up
            dz = tz * cx + bz * cy + gz * up
            t = ao_reach * 0.08
            worst = 1.0
            for _ in range(6):
                q = _sample(room, room_low, room_step, x + dx * t, y + dy * t, z + dz * t)
                worst = min(worst, max(0.0, q / t * 1.6) + (t / ao_reach) ** 2 * 0.5)
                t += max(q, ao_reach * 0.1)
                if t > ao_reach or worst < 0.02:
                    break
            blocked += min(1.0, worst) * up
            weight += up
        openness[i] = blocked / weight
    return hit, nrm, tint, openness, fine, coarse
