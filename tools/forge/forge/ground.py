"""Ground that repeats without a seam, painted with thousands of brush dabs.

Colour goes into the red, green and blue channel, height into the alpha channel. The game mixes grounds
by height, so grass grows out of the cracks of a pavement and not through its stones.
"""

import math
from dataclasses import dataclass

import numba as nb
import numpy as np
from PIL import Image


@nb.njit(cache=True, fastmath=True)
def _dabs(image, height, spots, sizes, angles, colors, strength, lift, seeds, bristle):
    n = image.shape[0]
    for i in range(spots.shape[0]):
        cx = spots[i, 0] * n
        cy = spots[i, 1] * n
        long = sizes[i, 0] * n
        wide = sizes[i, 1] * n
        c = math.cos(angles[i])
        s = math.sin(angles[i])
        reach = int(max(long, wide)) + 1
        for dy in range(-reach, reach + 1):
            for dx in range(-reach, reach + 1):
                u = (dx * c + dy * s) / long
                v = (-dx * s + dy * c) / wide
                r = u * u * u * u + v * v
                if r >= 1.0:
                    continue
                # Bristles leave streaks along the stroke.
                hair = math.sin(v * 19.0 + seeds[i] * 40.0) * math.sin(v * 7.0 + seeds[i] * 17.0 + u * 1.3)
                a = (1.0 - r) ** 0.7 * (1.0 - bristle * (0.5 + 0.5 * hair)) * strength
                if a <= 0.0:
                    continue
                if a > 1.0:
                    a = 1.0
                x = int(math.floor(cx + dx)) % n
                y = int(math.floor(cy + dy)) % n
                shade = 1.0 + 0.16 * hair * bristle - 0.12 * v
                for k in range(3):
                    image[y, x, k] += (colors[i, k] * shade - image[y, x, k]) * a
                height[y, x] += lift[i] * a * (1.0 - v * v)


@nb.njit(cache=True, parallel=True, fastmath=True)
def _plates(size, spots, stretch):
    """Distance to the edge between cells, number of the cell, and the offset from its middle."""
    edge = np.empty((size, size), np.float32)
    cell = np.empty((size, size), np.int32)
    away = np.empty((size, size, 2), np.float32)
    for y in nb.prange(size):
        for x in range(size):
            px = (x + 0.5) / size
            py = (y + 0.5) / size
            best = 9.0
            second = 9.0
            who = 0
            bx = 0.0
            by = 0.0
            for i in range(spots.shape[0]):
                dx = px - spots[i, 0]
                dy = py - spots[i, 1]
                dx -= round(dx)
                dy -= round(dy)
                d = dx * dx * stretch[i, 0] + dy * dy * stretch[i, 1] + abs(dx * dy) * stretch[i, 2]
                if d < best:
                    second = best
                    best = d
                    who = i
                    bx = dx
                    by = dy
                elif d < second:
                    second = d
            edge[y, x] = math.sqrt(second) - math.sqrt(best)
            cell[y, x] = who
            away[y, x, 0] = bx
            away[y, x, 1] = by
    return edge, cell, away


def waves(size: int, low: int, high: int, seed: int, power: float = 1.0) -> np.ndarray:
    """Cloudy noise that repeats, from 0 to 1. Contains only waves between `low` and `high` per tile."""
    rng = np.random.default_rng(seed)
    axis = np.fft.fftfreq(size) * size
    fx, fy = np.meshgrid(axis, axis)
    f = np.hypot(fx, fy)
    band = np.where((f >= low) & (f <= high), 1.0 / np.maximum(f, 1) ** power, 0)
    field = np.fft.ifft2(np.exp(2j * np.pi * rng.random((size, size))) * band).real
    order = np.argsort(np.argsort(field, axis=None)).reshape(size, size)
    return (order / (size * size - 1)).astype(np.float32)


def linear(color: str) -> np.ndarray:
    value = np.array([int(color[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(value <= 0.04045, value / 12.92, ((value + 0.055) / 1.055) ** 2.4)


@dataclass
class Ground:
    """A square canvas that repeats. Coordinates run from 0 to 1."""

    size: int
    seed: int

    def __post_init__(self):
        self.rng = np.random.default_rng(self.seed)
        self.image = np.zeros((self.size, self.size, 3), np.float32)
        self.height = np.zeros((self.size, self.size), np.float32)
        self.cover = None

    def fill(self, color: str) -> None:
        self.image[:] = linear(color)

    def mix(self, mask: np.ndarray, color: str, strength: float = 1.0) -> None:
        amount = np.clip(mask * strength, 0, 1)[..., None]
        self.image += (linear(color) - self.image) * amount

    def spread(self, count: int, keep: np.ndarray | None = None) -> np.ndarray:
        """Random points, more of them where `keep` is high."""
        points = self.rng.random((count, 2))
        if keep is None:
            return points
        chance = keep[(points[:, 1] * self.size).astype(int), (points[:, 0] * self.size).astype(int)]
        return points[self.rng.random(count) < chance]

    def at(self, field: np.ndarray, points: np.ndarray) -> np.ndarray:
        return field[(points[:, 1] * self.size).astype(int) % self.size, (points[:, 0] * self.size).astype(int) % self.size]

    def dabs(self, points, length, width, angle, colors, strength=0.8, lift=0.0, vary=0.12, bristle=0.5) -> None:
        """`length`, `width` as (from, to), `colors` as a list to pick from. `angle` is a number or one per point."""
        n = len(points)
        rng = self.rng
        sizes = np.stack([rng.uniform(*length, n), rng.uniform(*width, n)], 1)
        table = np.stack([linear(color) for color in colors])
        tones = table[rng.integers(0, len(table), n)] * (1 + rng.normal(0, vary, (n, 1)))
        angles = np.broadcast_to(np.asarray(angle, float), n).copy()
        lifts = np.broadcast_to(np.asarray(lift, float), n).copy()
        _dabs(self.image, self.height, points, sizes, angles, tones, strength, lifts, rng.random(n), bristle)

    def plates(self, count: int, relax: int, uneven: float):
        spots = self.rng.random((count, 2))
        stretch = np.stack(
            [
                1 + self.rng.uniform(-uneven, uneven, count),
                1 + self.rng.uniform(-uneven, uneven, count),
                self.rng.uniform(-uneven, uneven, count),
            ],
            1,
        )
        for _ in range(relax):
            _, cell, away = _plates(256, spots, stretch)
            for k in range(2):
                total = np.bincount(cell.ravel(), away[..., k].ravel(), count)
                spots[:, k] = (spots[:, k] + total / np.maximum(1, np.bincount(cell.ravel(), minlength=count))) % 1
        return _plates(self.size, spots, stretch)

    def cells(self, spots: np.ndarray):
        """Like `plates`, with given middles."""
        return _plates(self.size, spots, np.array([[1.0, 1.0, 0.0]] * len(spots)))

    def light(self, strength: float, soft: int = 1) -> None:
        """Paints the relief: bright toward the sun in the lower left, dark on the far side."""
        h = self.height
        for _ in range(soft):
            h = (h * 2 + np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1)) / 6
        slope = (h - np.roll(h, (-2, 5), (0, 1))) * self.size / 1024
        self.image *= np.clip(1 + slope[..., None] * strength, 0.45, 1.6)

    def save(self, path, quality: int = 82) -> None:
        color = np.clip(self.image, 0, 1)
        color = np.where(color <= 0.0031308, color * 12.92, 1.055 * color ** (1 / 2.4) - 0.055)
        low, high = np.percentile(self.height, (1, 99))
        height = np.clip((self.height - low) / max(1e-6, high - low), 0, 1)
        # Never fully clear: some encoders drop the colour of transparent pixels.
        alpha = 0.1 + 0.9 * height if self.cover is None else np.clip(self.cover, 0.004, 1)
        pixels = (np.concatenate([color, alpha[..., None]], 2) * 255 + 0.5).astype(np.uint8)
        Image.fromarray(pixels, "RGBA").save(path, quality=quality, method=6, alpha_quality=70, exact=True)
