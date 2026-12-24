"""The grounds of the world and the face of its cliffs. One tile covers 12 x 12 units."""

import numpy as np

from forge.ground import Ground, waves

SIZE = 1024
TILE = 12


def u(units: float) -> float:
    """Length in world units as a share of the tile."""
    return units / TILE


def meadow() -> Ground:
    g = Ground(SIZE, 11)
    g.fill("#6d6a35")
    broad = waves(SIZE, 1, 5, 1, 1.2)
    detail = waves(SIZE, 4, 22, 2, 0.8)
    g.mix(np.clip(broad * 1.6 - 0.7, 0, 1), "#7d7339", 0.8)
    g.mix(np.clip(0.6 - broad * 1.5, 0, 1), "#5e6235", 0.8)
    flow = waves(SIZE, 1, 4, 3, 1.5) * 2.4 - 0.4
    # Broad strokes first, short ones on top.
    for count, length, width, strength in (
        (2600, (0.3, 0.7), (0.07, 0.16), 0.5),
        (9000, (0.18, 0.42), (0.03, 0.07), 0.6),
        (24000, (0.1, 0.26), (0.014, 0.03), 0.7),
    ):
        points = g.spread(count)
        dry = g.at(broad, points) + g.rng.normal(0, 0.16, count)
        angle = -np.pi / 2 + (g.at(flow, points) - 0.8) * 0.8 + g.rng.normal(0, 0.28, count)
        for mask, colors in (
            (dry < 0.42, ["#676a3a", "#5f6537", "#70703c", "#6b703e"]),
            ((dry >= 0.42) & (dry < 0.68), ["#77743b", "#6f713b", "#80793e", "#7a7239"]),
            (dry >= 0.68, ["#8d8042", "#857a3e", "#998a48", "#81773c"]),
        ):
            g.dabs(
                points[mask],
                (u(length[0]), u(length[1])),
                (u(width[0]), u(width[1])),
                angle[mask],
                colors,
                strength,
                lift=0.35,
                vary=0.09,
            )
    g.light(0.32)
    # Dropped petals and seeds, only a few: they give the eye something to hold on to.
    some = g.spread(1200, np.clip(detail * 3 - 2.35, 0, 1))
    g.dabs(some, (u(0.03), u(0.05)), (u(0.025), u(0.035)), 0.4, ["#d8c98a", "#c9a24a", "#cf8a5a"], 0.8, 0.3)
    g.height += broad * 0.5
    return g


def earth() -> Ground:
    g = Ground(SIZE, 23)
    g.fill("#9a7d55")
    broad = waves(SIZE, 1, 6, 5, 1.2)
    detail = waves(SIZE, 5, 40, 6, 0.9)
    g.mix(np.clip(broad * 1.7 - 0.8, 0, 1), "#b1946a", 0.85)
    g.mix(np.clip(0.55 - broad * 1.4, 0, 1), "#7f6547", 0.85)
    for count, length, width, strength in (
        (1700, (0.4, 1.0), (0.1, 0.24), 0.45),
        (6000, (0.16, 0.5), (0.04, 0.1), 0.45),
    ):
        points = g.spread(count)
        dry = g.at(broad, points) + g.rng.normal(0, 0.15, count)
        angle = (g.at(detail, points) - 0.5) * 1.6 + g.rng.normal(0, 0.3, count)
        for mask, colors in (
            (dry < 0.4, ["#836a4a", "#7a6145", "#8d7350"]),
            ((dry >= 0.4) & (dry < 0.7), ["#9d8058", "#a4875d", "#94784f"]),
            (dry >= 0.7, ["#b89c72", "#ae9066", "#c0a57b"]),
        ):
            g.dabs(points[mask], (u(length[0]), u(length[1])), (u(width[0]), u(width[1])), angle[mask], colors, strength, 0.2, 0.05)
    g.height += detail * 0.5
    # Pebbles pressed into the ground, in loose groups.
    group = np.clip(waves(SIZE, 2, 9, 9, 1) * 2.2 - 1.05, 0, 1)
    for count, size in ((900, (0.05, 0.1)), (3800, (0.02, 0.05))):
        points = g.spread(count, group)
        shadow = (points + [u(0.028), u(-0.012)]) % 1
        g.dabs(shadow, (u(size[0] * 1.15), u(size[1] * 1.15)), (u(size[0]), u(size[1])), 0.3, ["#5e4a37"], 0.6, 0, 0.05, 0)
        g.dabs(
            points,
            (u(size[0]), u(size[1])),
            (u(size[0] * 0.75), u(size[1] * 0.8)),
            g.rng.uniform(0, 3, len(points)),
            ["#b3a284", "#c4b496", "#a08d73", "#bfa888"],
            0.95,
            0.9,
            0.08,
            0.15,
        )
    g.light(0.3)
    return g


def paving() -> Ground:
    """Flagstones of the plaza, worn in the middle, with earth and moss between them."""
    g = Ground(SIZE, 37)
    edge, cell, away = g.plates(74, 5, 0.32)
    wobble = (waves(SIZE, 5, 26, 12, 0.9) - 0.5) * 0.012
    gap = edge + wobble
    stone = np.clip((gap - 0.0085) / 0.0045, 0, 1)
    rng = np.random.default_rng(4)
    tone = rng.normal(0, 0.075, 74)[cell]
    warm = rng.random(74)[cell]
    g.fill("#b3a07e")
    g.mix(np.clip(warm * 2 - 1.1, 0, 1), "#c2a984", 0.8)
    g.mix(np.clip(0.9 - warm * 2, 0, 1), "#978b78", 0.8)
    g.image *= (1 + tone)[..., None]
    points = g.spread(7000)
    angle = rng.uniform(-0.6, 0.6, 74)[g.at(cell, points)]
    before = g.image.copy()
    g.dabs(points, (u(0.12), u(0.4)), (u(0.03), u(0.08)), angle, ["#bba888", "#a6967a", "#c9b592", "#9c8d74"], 0.4, 0, 0.06)
    # Strokes follow the tone of their stone.
    g.image *= 0.45 + 0.55 * (before / before.mean((0, 1)))
    worn = np.clip(gap * 26, 0, 1)
    g.height = stone * (0.55 + 0.45 * worn) + tone * 1.2 + (away[..., 0] * -0.65 + away[..., 1] * 0.3) * 1.5 * stone
    g.height += (waves(SIZE, 12, 80, 13, 0.8) - 0.5) * 0.12
    chips = np.clip(waves(SIZE, 10, 50, 14, 0.7) * 5 - 4.35, 0, 1) * np.clip(1.4 - gap * 30, 0, 1)
    g.height -= chips * 0.5
    g.image *= (1 - chips * 0.25)[..., None]
    g.light(1.15, 2)
    joint = 1 - stone
    g.mix(joint, "#54462f", 0.95)
    moss = np.clip(waves(SIZE, 2, 10, 15, 1) * 2.4 - 1.1, 0, 1)
    g.mix(joint * moss, "#5c6236", 0.9)
    crumbs = g.spread(5200, joint * 0.8)
    g.dabs(crumbs, (u(0.03), u(0.07)), (u(0.02), u(0.04)), g.rng.uniform(0, 3, len(crumbs)), ["#6b5a3e", "#5e6538", "#7c6a4a"], 0.6, 0.05)
    # A light rim where the sun catches the edge of the stones.
    rim = np.clip(1 - np.abs(gap - 0.016) / 0.006, 0, 1) * stone
    lit = np.clip((away[..., 1] * 0.6 - away[..., 0] * 1.2) * 9, 0, 1)
    g.mix(rim * lit, "#e2d0a8", 0.5)
    return g


def clay() -> Ground:
    """Bed of the dried river: pale plates that curl up at their edges, deep cracks between them."""
    g = Ground(SIZE, 41)
    edge, cell, away = g.plates(150, 3, 0.5)
    fine, small, _ = g.plates(620, 2, 0.5)
    wobble = (waves(SIZE, 6, 34, 21, 0.9) - 0.5) * 0.012
    gap = edge + wobble
    crack = 1 - np.clip((gap - 0.0045) / 0.005, 0, 1)
    hair = (1 - np.clip((fine + wobble - 0.0012) / 0.002, 0, 1)) * np.clip(waves(SIZE, 2, 9, 22, 1) * 3 - 1.4, 0, 1)
    rng = np.random.default_rng(8)
    tone = rng.normal(0, 0.05, 150)[cell] + rng.normal(0, 0.025, 620)[small]
    broad = waves(SIZE, 1, 5, 23, 1.2)
    g.fill("#ab947a")
    g.mix(np.clip(broad * 1.7 - 0.8, 0, 1), "#c4ae90", 0.8)
    g.mix(np.clip(0.6 - broad * 1.5, 0, 1), "#8c775f", 0.8)
    points = g.spread(6000)
    g.dabs(points, (u(0.14), u(0.45)), (u(0.04), u(0.1)), g.rng.normal(0.3, 0.5, 6000), ["#b8a286", "#a08a70", "#c6b195", "#94806a"], 0.35, 0, 0.05)
    g.image *= (1 + tone)[..., None]
    curl = np.clip(1 - (gap - 0.008) / 0.03, 0, 1) ** 2
    g.height = (1 - crack) * (0.55 + 0.4 * curl) + tone * 1.5 - hair * 0.25
    g.light(0.8, 2)
    g.mix(np.maximum(crack, hair * 0.55), "#4a3a2e", 0.92)
    rim = np.clip(1 - np.abs(gap - 0.013) / 0.005, 0, 1)
    lit = np.clip((away[..., 1] * 0.6 - away[..., 0] * 1.2) * 14, 0, 1)
    g.mix(rim * lit, "#dfcdb0", 0.55)
    return g


def rock() -> Ground:
    """Face of the cliffs: tilted layers of warm stone, split by upright cracks. Up is the top of the picture."""
    g = Ground(SIZE, 71)
    rng = np.random.default_rng(15)
    # Blocks are wide and low, like a dry wall that nobody built.
    edge, cell, away = g.plates(96, 3, 0.4)
    axis = (np.arange(SIZE) + 0.5) / SIZE
    px, py = np.meshgrid(axis, axis)
    bend = (waves(SIZE, 1, 4, 72, 1.4) - 0.5) * 0.09
    layer = (py + bend) * 11
    level = np.floor(layer) % 11
    part = layer - np.floor(layer)
    seam = np.minimum(part, 1 - part)
    tone = rng.normal(0, 0.09, 11)[level.astype(int)]
    warm = rng.random(11)[level.astype(int)]
    g.fill("#a58d70")
    g.mix(np.clip(warm * 2 - 1.0, 0, 1), "#bb9c74", 0.85)
    g.mix(np.clip(0.9 - warm * 2, 0, 1), "#857668", 0.85)
    g.image *= (1 + tone + rng.normal(0, 0.055, 96)[cell])[..., None]
    for count, length, width, strength in (
        (2600, (0.25, 0.8), (0.06, 0.16), 0.4),
        (12000, (0.08, 0.34), (0.02, 0.06), 0.45),
    ):
        points = g.spread(count)
        before = g.image.copy()
        angle = g.rng.normal(0.06, 0.16, count)
        g.dabs(points, (u(length[0]), u(length[1])), (u(width[0]), u(width[1])), angle, ["#ad9577", "#97826a", "#bfa684", "#8b7862"], strength, 0.05, 0.07)
        g.image *= 0.4 + 0.6 * (before / before.mean((0, 1)))
    gap = edge + (waves(SIZE, 6, 40, 73, 0.9) - 0.5) * 0.02
    crack = 1 - np.clip((gap - 0.004) / 0.012, 0, 1)
    crack *= np.clip(waves(SIZE, 2, 8, 74, 1) * 3 - 0.9, 0, 1)
    bed = 1 - np.clip((seam - 0.03 + (waves(SIZE, 6, 50, 75, 0.9) - 0.5) * 0.1) / 0.1, 0, 1)
    # Every layer sticks out at its top and falls back below, so it catches light and throws a shadow.
    g.height = (1 - part) * 0.55 + (1 - np.maximum(crack, bed)) * 0.5 + tone * 1.4 + (waves(SIZE, 14, 90, 76, 0.8) - 0.5) * 0.16
    g.light(1.0, 2)
    g.image *= (0.72 + 0.42 * np.clip(1 - part, 0, 1))[..., None]
    g.mix(np.maximum(crack * 0.9, bed * 0.8), "#4d4038", 0.85)
    lip = np.clip(1 - np.abs(part - 0.16) / 0.07, 0, 1) * (1 - crack)
    g.mix(lip * np.clip(waves(SIZE, 3, 20, 77, 1) * 2 - 0.5, 0, 1), "#dcc49b", 0.55)
    moss = np.clip(waves(SIZE, 2, 9, 78, 1) * 3 - 1.9, 0, 1) * np.clip(1.4 - part * 2.2, 0, 1)
    g.mix(moss, "#77804a", 0.7)
    return g


PLAZA = 11.0
"""Half the side of the plaza picture in units."""


# Radius of the emblem in the middle, in units.
EMBLEM = 2.0


def plaza():
    """The sundial in the middle of the lane: rings of stone, bronze lines, hours of day and of night."""
    size = 2048
    g = Ground(size, 53)
    rng = np.random.default_rng(12)
    axis = ((np.arange(size) + 0.5) / size * 2 - 1) * PLAZA
    px, py = np.meshgrid(axis, axis)
    r = np.hypot(px, py)
    angle = np.arctan2(-py, px)
    # Stones lie in rings, each ring shifted against the next one.
    rings = [(0.0, 1), (1.35, 7), (2.45, 13), (3.45, 18), (4.5, 24), (5.6, 28), (6.75, 34), (7.9, 38), (9.05, 44), (10.2, 48)]
    spots = []
    for radius, count in rings:
        turn = rng.uniform(0, 7)
        for i in range(count):
            a = turn + (i + rng.uniform(-0.13, 0.13)) / count * np.pi * 2
            q = radius + rng.uniform(-0.06, 0.06)
            spots.append((q * np.cos(a), q * np.sin(a)))
    spots = np.array(spots) / (2 * PLAZA) + 0.5
    edge, cell, away = g.cells(spots)
    unit = 2 * PLAZA
    wobble = (waves(size, 12, 60, 3, 0.9) - 0.5) * 0.1
    gap = edge * unit + wobble
    # One round slab carries the emblem.
    slab = r < EMBLEM + 0.13
    gap = np.where(slab, np.clip(EMBLEM + 0.13 - r, 0, 0.5), np.minimum(gap, r - EMBLEM - 0.13))
    stone = np.clip((gap - 0.07) / 0.05, 0, 1)
    count = len(spots)
    tone = rng.normal(0, 0.06, count)[cell]
    warm = rng.random(count)[cell]
    g.fill("#b9a685")
    g.mix(np.clip(warm * 2 - 1.0, 0, 1), "#c9b18c", 0.8)
    g.mix(np.clip(0.9 - warm * 2, 0, 1), "#9f937f", 0.8)
    # The dial itself is laid in darker slabs, so that the bronze stands out.
    dial = np.clip((7.35 - r) / 0.1, 0, 1) * np.clip((r - 5.05) / 0.1, 0, 1)
    g.mix(dial, "#8d8070", 0.75)
    g.mix(slab, "#6d6673", 0.85)
    tone = np.where(slab, 0.0, tone)
    away = np.where(slab[..., None], 0.0, away)
    g.image *= (1 + tone)[..., None]
    before = g.image.copy()
    points = g.spread(26000)
    lean = rng.uniform(-0.6, 0.6, count)[g.at(cell, points)]
    g.dabs(points, (0.1 / unit, 0.34 / unit), (0.025 / unit, 0.07 / unit), lean, ["#bfab8a", "#a99a7f", "#cdb995", "#a09176"], 0.35, 0, 0.05)
    g.image *= 0.35 + 0.65 * (before / before.mean((0, 1)))
    g.height = stone * (0.5 + 0.5 * np.clip(gap * 1.6, 0, 1)) + tone * 1.4
    g.height += (away[..., 0] * -0.65 + away[..., 1] * 0.3) * 3.4 * stone
    g.height += (waves(size, 24, 160, 13, 0.8) - 0.5) * 0.045
    # Long cracks from years of marching feet.
    cloud = waves(size, 3, 40, 17, 1.1)
    crack = np.clip(1 - np.abs(cloud - 0.5) / 0.0035, 0, 1) * np.clip(waves(size, 2, 7, 18, 1) * 4 - 2.6, 0, 1)
    g.height -= crack * 0.6
    g.light(1.5, 3)
    joint = 1 - stone
    g.mix(np.maximum(joint, crack * 0.8), "#51432e", 0.95)
    moss = np.clip(waves(size, 4, 18, 15, 1) * 2.4 - 1.2, 0, 1) * np.clip((r - 3) / 6, 0, 1)
    g.mix(joint * moss, "#5c6236", 0.9)
    _bronze(g, r, angle, px, py)
    # The edge breaks off stone by stone.
    middle = np.hypot(spots[:, 0] - 0.5, spots[:, 1] - 0.5) * unit
    lost = (middle > 9.8) & (rng.random(count) < 0.42)
    cover = np.where(lost[cell], 0.0, stone) * np.clip((10.85 - r + wobble * 3) / 0.12, 0, 1)
    inner = np.clip((9.4 - r) / 0.8, 0, 1)
    g.cover = np.maximum(cover, inner)
    return g


def _bronze(g, r, angle, px, py):
    """Inlays: two rings, twelve hour lines, a sun toward dawn and a moon toward dusk."""

    def line(distance, half):
        return np.clip((half - np.abs(distance)) / 0.02, 0, 1)

    metal = np.maximum(line(r - 7.4, 0.085), line(r - 5.0, 0.06))
    hour = angle / (np.pi / 6)
    off = (hour - np.round(hour)) * (np.pi / 6) * r
    long = np.round(hour) % 3 == 0
    metal = np.maximum(metal, line(off, np.where(long, 0.09, 0.05)) * (r > 5.0) * (r < 7.4))
    minute = angle / (np.pi / 72)
    tick = (minute - np.round(minute)) * (np.pi / 72) * r
    metal = np.maximum(metal, line(tick, 0.028) * (r > 7.0) * (r < 7.4))
    # Diamonds between the hours.
    half = hour - np.floor(hour) - 0.5
    diamond = np.abs(half * (np.pi / 6) * 6.2) / 0.17 + np.abs(r - 6.2) / 0.34
    metal = np.maximum(metal, np.clip((1 - diamond) / 0.1, 0, 1))
    # The centre: half sun, half moon, on one round slab.
    metal = np.maximum(metal, line(r - EMBLEM, 0.075))
    left = np.clip((-px - 0.05) / 0.02, 0, 1)
    right = np.clip((px - 0.05) / 0.02, 0, 1)
    sun = np.clip((0.8 - r) / 0.02, 0, 1)
    rays = np.abs((((angle + np.pi / 16) / (np.pi / 8)) % 1) - 0.5) * 2
    ray = np.clip((0.8 - rays - np.clip((r - 0.95) / 0.75, 0, 1)) / 0.1, 0, 1) * (r > 0.95) * (r < 1.75)
    metal = np.maximum(metal, np.maximum(sun, ray) * left)
    crescent = np.clip((1.5 - r) / 0.02, 0, 1) * np.clip((np.hypot(px + 0.42, py) - 1.22) / 0.02, 0, 1)
    metal = np.maximum(metal, crescent * right)
    metal = np.maximum(metal, np.clip((0.2 - np.abs(px - 0.45) - np.abs(py)) / 0.03, 0, 1))
    worn = waves(g.size, 6, 60, 31, 0.9)
    metal *= np.clip(worn * 6 - 0.6, 0.82, 1)
    # A dark seam around the inlay keeps the shapes clear from far away.
    seam = metal.copy()
    for dy, dx in ((0, 4), (4, 0), (0, -4), (-4, 0), (3, 3), (3, -3), (-3, 3), (-3, -3)):
        seam = np.maximum(seam, np.roll(metal, (dy, dx), (0, 1)))
    g.mix(np.clip(seam - metal, 0, 1), "#3f2f22", 0.8)
    g.mix(np.clip(metal, 0, 1), "#b27d30", 0.96)
    g.mix(metal * np.clip(worn * 3 - 1.1, 0, 1), "#e2b663", 0.7)
    g.mix(metal * np.clip(0.36 - worn, 0, 1) * 2.0, "#6b7560", 0.6)
    # Sunk into the stone: dark toward the light, bright on the other side.
    step = metal - np.roll(metal, (-2, 6), (0, 1))
    g.image *= np.clip(1 - step[..., None] * 0.28, 0.6, 1.4)


GROUNDS = {
    "ground_meadow": meadow,
    "ground_earth": earth,
    "ground_paving": paving,
    "ground_clay": clay,
    "ground_plaza": plaza,
    "ground_rock": rock,
}
