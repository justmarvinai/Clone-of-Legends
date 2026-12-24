"""Flat pictures on a surface: floors, medals, painted screens. Every shape is a distance, below zero is inside."""

import math

import numpy as np

from .paint import ramp


class Drawing:
    """Draws on the texels in `where`. `u` runs to the right and `v` up, both in units of the model."""

    def __init__(self, canvas, where, u, v, soft=0.004):
        self.c, self.where, self.u, self.v, self.soft = canvas, np.asarray(where, bool), u, v, soft
        self.r = np.hypot(u, v)
        self.ang = np.arctan2(v, u)

    def fill(self, d, color, strength=1.0, shine=None):
        self.c.brush(self.where * ramp(self.soft, -self.soft, d), color, strength, shine)

    def line(self, d, half, color, strength=1.0, shine=None):
        self.fill(np.abs(d) - half, color, strength, shine)

    def light(self, d, color, deep=None, halo=None):
        """Glow in a colour of the palette, with a darker glow around it."""
        halo = halo or self.soft * 3
        if deep:
            self._glow(ramp(halo, halo * 0.4, d), deep)
        self._glow(ramp(self.soft, -self.soft, d), color)

    def _glow(self, amount, name):
        amount = self.where * amount
        self.c.brush(amount, self.c.model.palette[name][0], 1.0, shine=1.0)
        self.c.tint[amount > 0.8] = self.c.model.color(name)

    # Shapes

    def circle(self, x, y, radius):
        return np.hypot(self.u - x, self.v - y) - radius

    def ring(self, radius, half):
        return np.abs(self.r - radius) - half

    def segment(self, ax, ay, bx, by, half):
        ex, ey = bx - ax, by - ay
        t = np.clip(((self.u - ax) * ex + (self.v - ay) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
        return np.hypot(self.u - ax - ex * t, self.v - ay - ey * t) - half

    def path(self, points, half):
        """Line through several points. `half` may be one number per point, then it swells and thins."""
        out = np.full(len(self.u), 9.0)
        sizes = [half] * len(points) if np.isscalar(half) else half
        for (ax, ay), (bx, by), wa, wb in zip(points, points[1:], sizes, sizes[1:]):
            ex, ey = bx - ax, by - ay
            t = np.clip(((self.u - ax) * ex + (self.v - ay) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
            out = np.minimum(out, np.hypot(self.u - ax - ex * t, self.v - ay - ey * t) - (wa + (wb - wa) * t))
        return out

    def box(self, x, y, wide, high, turned=0.0):
        a = math.radians(turned)
        du, dv = self.u - x, self.v - y
        du, dv = du * math.cos(a) + dv * math.sin(a), -du * math.sin(a) + dv * math.cos(a)
        dx, dy = np.abs(du) - wide, np.abs(dv) - high
        return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0)

    def leaf(self, x, y, long, wide, turned):
        """Pointed oval, `turned` in degrees."""
        a = math.radians(turned)
        du, dv = self.u - x, self.v - y
        du, dv = du * math.cos(a) + dv * math.sin(a), -du * math.sin(a) + dv * math.cos(a)
        return np.abs(dv) - wide * np.maximum(1 - (du / long) ** 2, 0) + np.maximum(np.abs(du) - long, 0)

    def polygon(self, points):
        best = np.full(len(self.u), 1e9)
        inside = np.zeros(len(self.u), bool)
        for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
            best = np.minimum(best, self.segment(ax, ay, bx, by, 0.0))
            if ay != by:
                crossed = (ay > self.v) != (by > self.v)
                inside ^= crossed & (self.u < (bx - ax) * (self.v - ay) / (by - ay) + ax)
        return np.where(inside, -best, best)

    def fan(self, count, shift=0.0):
        """Coordinates inside one of `count` equal pieces: across (as a length) and the number of the piece."""
        turned = self.ang / math.tau * count + shift
        return ((turned + 0.5) % 1 - 0.5) / count * math.tau * self.r, np.floor(turned + 0.5) % count

    def rays(self, count, near, far, half, shift=0.0):
        """Pointed rays, widest at a third of their length."""
        across, _ = self.fan(count, shift)
        t = (self.r - near) / (far - near)
        width = half * np.minimum(np.clip(t / 0.3, 0, 1) * 0.6 + 0.4, np.clip((1 - t) / 0.7, 0, 1))
        return np.where((t > 0) & (t < 1), np.abs(across) - width, 0.1)


def spiral(turns, near, far, start=0.0, steps=40):
    """Points of a spiral for `path`, from the middle outwards."""
    out = []
    for i in range(steps + 1):
        t = i / steps
        a = start + turns * math.tau * t
        r = near + (far - near) * t
        out.append((r * math.cos(a), r * math.sin(a)))
    return out
