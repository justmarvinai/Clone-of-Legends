"""Siegeback: an old war took its tower for a walk and never came back for either. Signature shape: a broken tower on a mountain of patience."""

import math

import numpy as np

from forge.body import wave
from forge.paint import noise, ramp
from forge.rig import Clip, ease, keys
from forge.rig import Skeleton
from forge.shapes import Model, both, turn

from .beasts import WALK, Feet, drag, enlarge

PALETTE = {
    "hide": ("#8fa79b", 0.0),
    "hide_dark": ("#566a68", 0.0),
    "belly": ("#dccfb0", 0.0),
    "nail": ("#e2d2b2", 0.0),
    "wood": ("#a5703f", 0.0),
    "wood_dark": ("#6d4527", 0.0),
    "iron": ("#626a7c", 0.5),
    "brass": ("#c9953c", 0.55),
    "cloth": ("#c9573f", 0.0),
    "cloth_trim": ("#efd9a8", 0.0),
    "rope": ("#d6bd88", 0.0),
    "eye": ("#e39a2e", 1.0),
    "moss": ("#8c9a4a", 0.0),
}
FEET = Feet(0.15, FL=(0.52, 0.42, 1), FR=(0.52, -0.42, 1), BL=(-0.72, 0.42, 1), BR=(-0.72, -0.42, 1))


def skeleton():
    s = Skeleton()
    s.bone("root", None, (0, 0, 0)).bone("hips", "root", (-0.5, 0, 0.95)).bone("chest", "hips", (0.15, 0, 1.0))
    s.bone("neck", "chest", (0.66, 0, 1.02)).bone("head", "neck", (0.92, 0, 1.0)).bone("jaw", "head", (1.06, 0, 0.66)).bone("eyes", "head", (1.16, 0, 0.9))
    s.bone("tower", "chest", (-0.15, 0, 1.4)).bone("mast", "tower", (-0.52, 0.34, 1.62)).bone("flag", "mast", (-0.52, 0.34, 2.12)).bone("wheel", "tower", (-0.3, -0.62, 1.2))
    s.bone("tail1", "hips", (-1.08, 0, 1.0)).bone("tail2", "tail1", (-1.2, 0, 0.76))
    for side, y in (("L", 1), ("R", -1)):
        s.bone("ear" + side, "head", (0.92, 0.3 * y, 1.14)).bone("skirt" + side, "chest", (-0.15, 0.5 * y, 1.28))
        s.bone("legF" + side, "chest", (0.42, 0.36 * y, 0.92)).bone("shinF" + side, "legF" + side, (0.5, 0.42 * y, 0.52)).bone("footF" + side, "shinF" + side, (0.52, 0.42 * y, 0.15))
        s.bone("legB" + side, "hips", (-0.66, 0.36 * y, 0.9)).bone("shinB" + side, "legB" + side, (-0.6, 0.42 * y, 0.5)).bone("footB" + side, "shinB" + side, (-0.72, 0.42 * y, 0.15))
    return s


def _body(m):
    body = m.layer("body", 1650, voxel=0.0185, density=0.75)
    body.ball((0.2, 0, 1.0), (0.6, 0.56, 0.5), "hide", "chest")
    body.ball((-0.55, 0, 0.98), (0.56, 0.54, 0.46), "hide", "hips", k=0.14)
    body.ball((0.22, 0, 1.28), (0.42, 0.4, 0.26), "hide", "chest", k=0.14)
    body.ball((-0.12, 0, 0.72), (0.62, 0.46, 0.26), "belly", "chest", k=0.12)
    body.limb((0.5, 0, 1.04), (0.95, 0, 1.0), 0.42, 0.33, "hide", "neck", k=0.12)
    body.limb((-1.06, 0, 1.02), (-1.2, 0, 0.76), 0.11, 0.075, "hide", "tail1", k=0.08)
    body.limb((-1.2, 0, 0.76), (-1.24, 0, 0.5), 0.07, 0.05, "hide", "tail2", k=0.03)
    body.ball((-1.25, 0, 0.42), (0.08, 0.08, 0.13), "hide_dark", "tail2", k=0.04)

    def leg(y):
        s = "L" if y > 0 else "R"
        for q, x, knee, foot in (("F", 0.42, 0.5, 0.52), ("B", -0.66, -0.6, -0.72)):
            body.limb((x, 0.34 * y, 0.92), (knee, 0.42 * y, 0.52), 0.31, 0.225, "hide", f"leg{q}{s}", k=0.1)
            body.limb((knee, 0.42 * y, 0.52), (foot, 0.42 * y, 0.16), 0.22, 0.215, "hide", f"shin{q}{s}", k=0.05)
            body.disc((foot + 0.02, 0.42 * y, 0.09), 0.255, 0.18, "hide_dark", f"foot{q}{s}", r=0.08, k=0.05)

    both(leg)
    body.rough(0.014, 6)
    nails = m.layer("nails", 300, voxel=0.0145, density=0.5)
    for y in (1, -1):
        for q, foot in (("F", 0.52), ("B", -0.72)):
            for a in (-42, 0, 42):
                d = turn(z=a) @ np.array([0.235, 0, 0])
                nails.ball(np.array([foot + 0.02, 0.42 * y, 0.075]) + d, (0.05, 0.075, 0.075), "nail", f"foot{q}{'L' if y > 0 else 'R'}", rot=turn(z=a))


def _head(m):
    head = m.layer("head", 850, voxel=0.0155, density=1.3)
    head.ball((1.04, 0, 1.0), (0.32, 0.33, 0.31), "hide", "head")
    # A long, mild face that ends in a broad soft muzzle.
    head.limb((1.16, 0, 0.88), (1.36, 0, 0.6), 0.25, 0.19, "hide", "head", k=0.08, flat=0.85)
    head.ball((1.39, 0, 0.57), (0.15, 0.235, 0.15), "belly", "head", k=0.05)
    both(lambda y: head.ball((1.53, 0.1 * y, 0.62), (0.03, 0.045, 0.035), "hide_dark", op="cut", k=0.02))
    both(lambda y: head.ball((1.2, 0.27 * y, 0.9), 0.07, "hide_dark", op="cut", k=0.03))
    both(lambda y: head.limb((1.28, 0.23 * y, 1.0), (1.1, 0.33 * y, 0.935), 0.055, 0.05, "hide", "head", k=0.03))
    both(lambda y: head.limb((1.26, 0.25 * y, 0.84), (1.12, 0.31 * y, 0.83), 0.04, 0.05, "hide", "head", k=0.03))

    def ear(y):
        s = "earL" if y > 0 else "earR"
        # Broad ears hang like blankets on a line.
        head.limb((0.94, 0.26 * y, 1.16), (0.86, 0.42 * y, 1.1), 0.08, 0.07, "hide", s, k=0.04)
        head.ball((0.82, 0.47 * y, 0.9), (0.2, 0.05, 0.27), "hide", s, k=0.05, rot=turn(x=10 * y, z=-12 * y))
        head.ball((0.84, 0.51 * y, 0.88), (0.13, 0.03, 0.19), "belly", s, k=0.01, rot=turn(x=10 * y, z=-12 * y))

    both(ear)
    head.rough(0.008, 9)
    jaw = m.layer("jaw", 220, voxel=0.0165, density=0.8)
    jaw.limb((1.08, 0, 0.66), (1.32, 0, 0.44), 0.17, 0.13, "belly", "jaw", flat=0.8)
    jaw.limb((1.3, 0, 0.36), (1.24, 0, 0.2), 0.075, 0.02, "cloth_trim", "jaw", k=0.04)
    eyes = m.layer("eyes", 90, voxel=0.011, density=1.0)
    both(lambda y: eyes.ball((1.2, 0.262 * y, 0.905), (0.055, 0.05, 0.052), "eye", "eyes"))

    armour = m.layer("armour", 620, voxel=0.0175, density=0.9)
    # Plates from three different wars.
    for x, y, z, rx, bone, tilt in ((0.44, 0.5, 1.06, 0.3, "chest", 18), (-0.72, 0.46, 1.06, 0.3, "hips", 16)):

        def pad(q, x=x, y=y, z=z, rx=rx, bone=bone, tilt=tilt):
            armour.at((x, y * q, z), turn(x=-(90 - tilt) * q))
            armour.ball((0, 0, 0), (rx, 0.33, 0.12), "iron", bone)
            armour.ring((0, 0, 0.015), 0.27, 0.03, "wood_dark", bone, k=0.01)
            for a in range(6):
                armour.ball((0.27 * math.cos(a * math.tau / 6), 0.27 * math.sin(a * math.tau / 6), 0.04), 0.034, "brass", bone)

        both(pad)
    armour.at()
    # A collar of its own horny skin.
    for x, z, r in ((0.6, 1.1, 0.4), (0.76, 1.08, 0.37)):
        armour.ring((x, 0, z), r, 0.055, "hide_dark", "neck", rot=turn(y=78), tall=1.6, half=0)

    # The ram: a cap of iron and oak over the brow, held by straps.
    ram = m.layer("ram", 640, voxel=0.0155, density=1.1)
    ram.at((1.2, 0, 1.16), turn(y=52))
    ram.disc((0, 0, 0.02), 0.31, 0.2, "wood", "head", r=0.05)
    ram.ring((0, 0, 0.03), 0.305, 0.05, "iron", "head", tall=1.8)
    ram.ball((0, 0, 0.12), (0.2, 0.2, 0.15), "iron", "head", k=0.02)
    ram.ball((0, 0, 0.25), 0.075, "brass", "head", k=0.02)
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        ram.ball((0.255 * math.cos(a), 0.255 * math.sin(a), 0.13), 0.04, "brass", "head")
    ram.at()
    ram.tube([(1.1, -0.29, 1.12), (0.98, -0.36, 0.94), (1.0, -0.26, 0.7), (1.02, 0, 0.62), (1.0, 0.26, 0.7), (0.98, 0.36, 0.94), (1.1, 0.29, 1.12)], 0.036, "wood_dark", "head")


def _load(m):
    """Saddle blanket, platform and what is left of the walls."""
    cloth = m.layer("blanket", 420, voxel=0.0185, density=0.9)
    cloth.ball((-0.16, 0, 1.0), (0.5, 0.61, 0.53), "cloth", None)
    cloth.ball((-0.16, 0, 0.98), (0.75, 0.565, 0.485), "cloth", op="cut")
    cloth.half((0, 0, 0.8), (0, 0, 1), op="cut", color="cloth")
    for x in (-0.44, -0.16, 0.12):
        both(lambda y: cloth.ball((x, 0.6 * y, 0.79), (0.09, 0.2, 0.09), "cloth", op="cut", k=0.02))
    cloth.box((-0.16, 0, 0.9), (2, 2, 0.05), "cloth_trim", op="paint")
    cloth.weigh = lambda p: {"skirtL": ramp(1.3, 0.95, p[:, 2]) * (p[:, 1] > 0), "skirtR": ramp(1.3, 0.95, p[:, 2]) * (p[:, 1] <= 0), "chest": 1.001 - ramp(1.3, 0.95, p[:, 2])}

    deck = m.layer("deck", 760, voxel=0.028, density=0.8)
    for i, x in enumerate((-0.58, -0.37, -0.16, 0.05, 0.26)):
        long = (0.98, 0.94, 1.02, 0.92, 0.84)[i]
        deck.box((x, (0.03, -0.02, 0.0, 0.03, -0.05)[i], 1.53), (0.195, long, 0.07), "wood", "tower", r=0.016, rot=turn(z=(1, -1.5, 0.5, 2, -3)[i]))
    for y in (-0.36, 0.36):
        deck.limb((-0.72, y, 1.45), (0.42, y, 1.45), 0.06, 0.06, "wood_dark", "tower")
    for x in (-0.6, 0.24):
        both(lambda y: deck.tube([(x, 0.3 * y, 1.5), (x + 0.02, 0.56 * y, 1.3), (x + 0.04, 0.6 * y, 0.98)], 0.03, "rope", "tower"))

    wall = m.layer("wall", 1650, voxel=0.0155, density=0.9)
    # Planks of three walls, each broken at another height.
    planks = [((-0.66, y), h, 0) for y, h in ((0.2, 0.46), (0.02, 0.36), (-0.16, 0.54), (-0.34, 0.3))]
    planks += [((x, 0.43), h, 90) for x, h in ((-0.42, 0.52), (-0.23, 0.4), (-0.04, 0.26), (0.15, 0.17))]
    planks += [((x, -0.43), h, 90) for x, h in ((-0.46, 0.27), (-0.27, 0.16))]
    for i, ((x, y), h, a) in enumerate(planks):
        lean = 3 * math.sin(i * 2.3)
        wall.at((x, y, 1.55), turn(z=a) @ turn(x=lean, y=lean * 0.6))
        wall.box((0, 0, h / 2), (0.05, 0.17, h), "wood" if i % 3 else "wood_dark", "tower", r=0.012)
        # Splintered ends.
        for q, more in ((-0.05, 0.09), (0.015, 0.03), (0.06, 0.12)):
            wall.limb((0, q, h - 0.05), (0, q * 1.1, h + more * (1 + 0.5 * math.sin(i * 3.7 + q * 40))), 0.034, 0.008, "wood_dark", "tower", flat=1.3, up=(0, 1, 0))
    wall.at()
    for x, y, h, lean in ((-0.64, -0.42, 0.5, -4), (0.3, 0.42, 0.34, 7), (0.32, -0.4, 0.2, -5)):
        wall.at((x, y, 1.5), turn(y=lean))
        wall.box((0, 0, h / 2), (0.1, 0.1, h), "wood_dark", "tower", r=0.018)
        wall.box((0, 0, h * 0.55), (0.12, 0.12, 0.05), "iron", "tower", r=0.012)
    wall.at((-0.64, 0.38, 1.5), turn(x=-3, y=-4))
    wall.box((0, 0, 0.36), (0.11, 0.11, 0.74), "wood_dark", "mast", r=0.018)
    wall.box((0, 0, 0.28), (0.13, 0.13, 0.06), "iron", "mast", r=0.012)
    wall.box((0, 0, 0.62), (0.13, 0.13, 0.06), "iron", "mast", r=0.012)
    wall.ball((0, 0, 0.77), 0.055, "brass", "mast")
    wall.at()
    # Cross beam and brace.
    wall.limb((-0.68, -0.44, 1.78), (-0.68, 0.4, 1.84), 0.042, 0.042, "wood_dark", "tower")
    wall.limb((-0.56, 0.47, 1.84), (0.24, 0.47, 1.62), 0.042, 0.036, "wood_dark", "tower")
    # A round shield nobody claimed.
    wall.disc((-0.34, 0.51, 1.68), 0.15, 0.05, "cloth", "tower", r=0.015, rot=turn(x=-84))
    wall.ring((-0.34, 0.515, 1.68), 0.15, 0.022, "iron", "tower", rot=turn(x=-84))
    wall.ball((-0.34, 0.535, 1.68), 0.045, "brass", "tower")

    wheel = m.layer("wheel", 520, voxel=0.0145, density=0.8)
    wheel.at((-0.3, -0.66, 1.2), turn(x=90) @ turn(y=0, x=-7))
    wheel.ring((0, 0, 0), 0.26, 0.042, "wood", "wheel", tall=1.3)
    # One quarter of the rim is missing.
    wheel.box((0.26, -0.24, 0), (0.3, 0.3, 0.4), "wood_dark", op="cut", rot=turn(z=12))
    for i in range(8):
        a = math.tau * i / 8
        if i == 7:
            continue
        wheel.limb((0.03 * math.cos(a), 0.03 * math.sin(a), 0), (0.25 * math.cos(a), 0.25 * math.sin(a), 0), 0.025, 0.022, "wood_dark", "wheel")
    wheel.disc((0, 0, 0), 0.075, 0.15, "iron", "wheel", r=0.02)
    wheel.at()
    wheel.tube([(-0.34, -0.42, 1.5), (-0.33, -0.6, 1.47), (-0.32, -0.66, 1.3)], 0.024, "rope", "wheel")

    flag = m.layer("flag", 260, voxel=0.0145, density=0.9, hidden=False)
    flag.at((-0.67, 0.34, 2.06), turn(z=0))
    flag.prism((-0.24, 0, 0), [(0.22, -0.14), (0.22, 0.14), (-0.1, 0.12), (-0.02, 0.05), (-0.2, 0.02), (-0.08, -0.03), (-0.24, -0.11), (-0.02, -0.13)], 0.036, "cloth", "flag", r=0.012, rot=turn(x=90))
    flag.at()


def decorate(c):
    x, y, z = c.p.T
    wrinkle = noise(c.p, 7, 7, 17, 4.0)
    broad = noise(c.p, 3, 3, 3, 9.0)
    skin = c.on(color="hide")
    c.brush(skin * ramp(0.53, 0.66, wrinkle), "#b5c9b8", 0.5)
    c.brush(skin * ramp(0.46, 0.34, wrinkle), "#5f7674", 0.6)
    c.brush(skin * ramp(0.5, 0.62, broad) * ramp(0.2, 0.8, c.n[:, 2]), "#a9ad86", 0.5)
    c.brush(c.on("body", "hide") * ramp(0.7, 0.25, z), "#56696a", 0.5)
    c.brush(c.on(color="belly") * ramp(0.47, 0.34, wrinkle), "#a48c80", 0.6)
    wood = c.on(color="wood") | c.on(color="wood_dark")
    grain = noise(c.p, 26, 26, 5, 6.0)
    flat = c.on("deck")
    grain = np.where(flat, noise(c.p, 26, 5, 26, 6.0), grain)
    c.brush(wood * ramp(0.52, 0.64, grain), "#cf9a5c", 0.45)
    c.brush(wood * ramp(0.47, 0.36, grain), "#4d301d", 0.5)
    c.brush(wood * ramp(0.4, 0.9, c.n[:, 2]) * ramp(0.52, 0.6, broad), "#8c9a4a", 0.7)
    # Woven suns on the old blanket.
    cloth = c.on("blanket", "cloth")
    cell = (x + 0.16) / 0.3
    u, v = (cell - np.round(cell)) * 0.3, z - 1.06
    r = np.hypot(u, v)
    c.brush(cloth & (r < 0.05 + 0.02 * np.cos(np.arctan2(v, u) * 8)) & (r > 0.022), "#efd9a8", 0.9)
    c.brush(cloth * ramp(0.6, 0.7, noise(c.p, 9, 9, 9, 13.0)), "#8a3a34", 0.5)
    c.brush(c.on("flag") * ramp(0.03, 0.02, np.abs(z - 2.06)), "#efd9a8", 0.8)
    rust = c.on(color="iron") * ramp(0.52, 0.64, noise(c.p, 12, 12, 12, 17.0))
    c.brush(rust, "#9a5a3c", 0.6, 0.2)


# Movement

def _load_sway(p, side=0.0, nod=0.0, t=0.0):
    """Everything on its back creaks a little later than the back itself."""
    p.rot("tower", x=side, y=nod).rot("mast", x=side * 1.4, y=nod * 1.2).rot("wheel", y=nod * 2, x=side * 1.5)
    p.rot("skirtL", x=-abs(side) * 0.6).rot("skirtR", x=abs(side) * 0.6)
    p.rot("flag", z=16 * wave(t, 2), x=7 * wave(t, 2, 0.3))


def _ears(p, flap=0.0, back=0.0):
    p.rot("earL", x=flap, z=-back).rot("earR", x=-flap, z=back)


def idle(p, t):
    b = wave(t)
    p.move("hips", z=-0.012 + 0.01 * b).rot("chest", y=0.7 * b).rot("neck", y=3 + 2 * wave(t, 1, 0.15), z=4 * wave(t, 1, 0.4)).rot("head", y=1 - 2 * b, z=7 * wave(t, 1, 0.45))
    p.rot("jaw", y=2 + 3 * wave(t, 3), z=3 * wave(t, 3, 0.25))
    _ears(p, 9 * max(0, wave(t, 2, 0.1)) ** 2, 6 * b)
    p.rot("tail1", x=12 * wave(t, 2)).rot("tail2", x=16 * wave(t, 2, -0.12))
    _load_sway(p, 1.2 * wave(t, 1, 0.8), 0, t)
    FEET.stand(p, FL=(0.05,), FR=(-0.05,), BL=(-0.05,), BR=(0.05,))


def run(p, t):
    """The walk of something that has never been late."""
    roll = wave(t, 1, 0.2)
    bounce = wave(t, 2, 0.1)
    p.move("hips", z=-0.035 + 0.022 * bounce, y=0.03 * roll).rot("hips", x=-3.5 * roll, y=1.2 * wave(t, 2, 0.3), z=3 * wave(t, 1, 0.4))
    p.rot("chest", x=1.5 * roll, z=-5 * wave(t, 1, 0.4)).rot("neck", y=7 - 4 * bounce, z=3 * wave(t, 1, 0.4)).rot("head", y=2 + 3 * wave(t, 2, 0.0))
    _ears(p, 8 + 9 * wave(t, 2, -0.1), 4)
    p.rot("tail1", x=14 * roll).rot("tail2", x=18 * wave(t, 1, 0.08))
    _load_sway(p, 3.6 * wave(t, 1, 0.08), 1.5 * wave(t, 2, 0.15), t)
    FEET.walk(p, t, 1.35, WALK, duty=0.62, lift=0.17, tilt=20, toe=0.16)


def attack(p, t):
    """Swings the iron brow from low right to high left."""
    back = float(keys(t, (0, 0), (0.34, 1), (0.47, 0), (1, 0)))
    push = float(keys(t, (0.34, 0), (0.47, 1), (0.64, 0.7), (1, 0)))
    p.move("hips", x=-0.12 * back + 0.16 * push, z=-0.04 * back).rot("hips", y=2 * back - 3 * push, z=-4 * back + 4 * push)
    p.rot("chest", y=4 * back - 4 * push, z=-6 * back + 6 * push).rot("neck", y=16 * back - 10 * push, z=-14 * back + 14 * push).rot("head", y=16 * back - 4 * push, x=10 * back - 14 * push, z=-8 * back + 10 * push)
    _ears(p, 30 * push + 6 * back, -20 * back)
    p.rot("tail1", y=24 * push)
    _load_sway(p, 5 * push - 4 * back, 4 * back - 5 * push, t)
    FEET.stand(p, FL=(0.12,), FR=(-0.02,), BL=(-0.06,), BR=(0.05,))


def ram(p, t):
    """castQ: steps back, lowers the brow to the ground and goes through whatever stands there."""
    back = float(keys(t, (0, 0), (0.38, 1), (0.5, 0), (1, 0)))
    push = float(keys(t, (0.4, 0), (0.53, 1), (0.72, 0.85), (1, 0)))
    shock = float(keys(t, (0.52, 0), (0.56, 1), (0.8, 0), (1, 0)))
    p.move("hips", x=-0.36 * back + 0.46 * push, z=-0.08 * back - 0.05 * push).rot("hips", y=-7 * back + 9 * push)
    p.rot("chest", y=-3 * back + 5 * push).rot("neck", y=-6 * back + 14 * push).rot("head", y=14 * back + 12 * push - 6 * shock)
    _ears(p, 12 * back + 10 * push + 24 * shock, -34 * push)
    p.rot("tail1", y=-16 * back + 40 * push).rot("tail2", y=30 * push).rot("jaw", y=10 * shock)
    _load_sway(p, 2 * wave(t, 6) * shock, 5 * back - 7 * push + 13 * shock, t)
    lift = 0.3 * max(0.0, math.sin(math.pi * min(1, max(0, (t - 0.38) / 0.15))))
    FEET.stand(p, FL=(-0.1 * back + 0.44 * push, 0, lift, -20 * lift), FR=(-0.1 * back + 0.3 * push, 0, lift * 0.4), BL=(-0.16 * back - 0.04,), BR=(-0.08 * back + 0.04 + 0.08 * push,))


def death(p, t):
    """Front legs first, then the whole mountain leans over. The tower slides off its back."""
    knees = ease(t / 0.32)
    fall = ease((t - 0.28) / 0.36) ** 1.5
    bump = 0.035 * math.sin(math.pi * min(1, max(0, (t - 0.64) / 0.12)))
    p.move("hips", z=-0.14 * knees - 0.32 * fall + bump, y=0.2 * fall).rot("hips", y=9 * knees * (1 - fall), x=-72 * fall)
    p.rot("chest", y=6 * knees * (1 - fall)).rot("neck", y=16 * knees - 8 * fall, x=-6 * fall).rot("head", y=8 * knees + 6 * fall, x=-6 * fall)
    p.rot("jaw", y=8 * fall).move("eyes", x=-0.15 * ease((t - 0.62) / 0.12))
    _ears(p, 12 * knees, 0)
    p.rot("earR", x=60 * fall).rot("tail1", x=-20 * fall)
    slide = ease((t - 0.4) / 0.4) ** 1.4
    if slide > 0:
        turned, at = p.world("tower")
        ground = np.array([-0.2, 1.42, 0.52])
        drag(p, "tower", at * (1 - slide) + ground * slide + (0, 0, 0.12 * math.sin(math.pi * slide)), turn(x=-72 * fall - 26 * slide, z=6 * slide))
    p.rot("mast", x=-14 * slide, y=-8 * slide).rot("wheel", x=16 * slide)
    p.rot("flag", z=20 * wave(t, 2) * (1 - slide), x=-20 * slide)
    p.rot("skirtR", x=18 * fall).rot("skirtL", x=6 * fall)
    if fall < 0.02:
        FEET.stand(p, FL=(-0.1 * knees,), FR=(-0.16 * knees,))
        return
    for name, y, bend in (("FL", -22, 40), ("FR", 12, 24), ("BL", 22, -26), ("BR", -10, -14)):
        p.rot("leg" + name, y=y * fall, x=(8 if name[1] == "L" else -4) * fall).rot("shin" + name, y=bend * fall).rot("foot" + name, y=12 * fall)


def rest(p, t):
    """Lies like an old dog in front of a house."""
    b = wave(t)
    p.move("hips", z=-0.5 + 0.012 * b).rot("chest", y=1 + 0.8 * b).rot("neck", y=15 + b, z=6).rot("head", y=-4 - b, z=10, x=4).move("eyes", x=-0.15)
    _ears(p, 14 + 2 * b, 0)
    p.rot("tail1", x=26, y=10).rot("tail2", x=20 + 4 * wave(t, 1, 0.3), y=-30)
    _load_sway(p, 0.6 * b, 0.8 * b, t)
    FEET.stand(p, FL=(0.34, 0.1), FR=(0.26, -0.1), BL=(0.3, 0.16), BR=(0.36, -0.14))


def build():
    m = Model("siegeback", PALETTE, texture=512)
    m.skeleton = skeleton()
    m.extent = 1.6
    m.sockets = {"muzzle": ("head", (1.42, 0, 1.3)), "deck": ("tower", (-0.1, 0, 1.6))}
    _body(m)
    _head(m)
    _load(m)
    m.decorate = decorate
    m.clips = [
        Clip("idle", 3.6, idle, loop=True, rate=12),
        Clip("run", 1.15, run, loop=True, marks={"stride": 1.35}, rate=20),
        Clip("attack", 1.3, attack, marks={"hit": 0.6}, rate=20),
        Clip("castQ", 1.6, ram, marks={"hit": 0.84}, rate=20),
        Clip("death", 1.8, death, rate=20),
        Clip("rest", 4.4, rest, loop=True, rate=10),
    ]
    return enlarge(m, 1.88)
