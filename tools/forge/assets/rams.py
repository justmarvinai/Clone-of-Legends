"""The siege carts of both armies. A puppet pushes a ram with a throwing ladle on top. Dawn builds with barrels and brass, dusk with slate and violet lamps."""

import math

import numpy as np

from forge.body import carry, grab, wave
from forge.paint import noise, ramp
from forge.rig import Clip, ease, keys
from forge.shapes import Model, both, turn

from .beasts import drag, step
from .minions import DAWN, DUSK, _faces, _figure, _skeleton

# The cart is described in front of the puppet and moved to its place by every pose.
REST = np.array([1.2, 0.0, 0.0])
AXLE, PIVOT, BOWL, HANDLE = REST + (0.05, 0, 0.4), REST + (0.08, 0, 0.98), REST + (0.08, 0, 1.78), REST + (-0.54, 0, 0.74)
PUPPET, CART = -0.62, 0.26
WHEEL = 0.4
# Half a turn of the wheels per cycle, then every spoke stands where another one stood.
STRIDE = round(math.pi * WHEEL, 3)


def ram(dawn):
    m = Model("ram_dawn" if dawn else "ram_dusk", DAWN if dawn else DUSK, texture=512)
    s = m.skeleton = _skeleton((-0.4, 0, 0.7))
    s.bone("cart", "root", AXLE).bone("wheels", "cart", AXLE).bone("ladle", "cart", PIVOT).bone("stone", "ladle", BOWL)
    m.kind = "minion"
    m.ao_reach = 0.3
    m.extent = 2.2
    _figure(m, dawn, False)
    for layer in m.layers:
        layer.tris = round(layer.tris * 0.66)
    (_dawn_cart if dawn else _dusk_cart)(m)
    m.sockets = {"muzzle": ("ladle", BOWL)}
    _faces(m, dawn)
    face = m.decorate

    def decorate(c):
        face(c)
        p = c.p - REST
        wood = c.on("cart", "body") | c.on("wheels", "body") | c.on("cart", "limb")
        grain = noise(c.p, 4, 20, 20, 16.0)
        c.brush(wood * ramp(0.54, 0.68, grain), "#dba05c" if dawn else "#8792b4", 0.4)
        c.brush(wood * ramp(0.46, 0.3, grain), "#6b3f1d" if dawn else "#2b3050", 0.45)
        if dawn:
            around = np.abs((np.arctan2(p[:, 1], p[:, 2] - 0.56) / math.tau * 12) % 1 - 0.5)
            c.brush(c.on("cart", "body") * ramp(0.43, 0.49, around), "#4e2e17", 0.8)
        else:
            # Two crescents on every wheel.
            q = np.stack([p[:, 0] - 0.05, p[:, 2] - 0.4], 1)
            for k in (1, -1):
                moon = (np.hypot(q[:, 0], q[:, 1] - 0.19 * k) < 0.11) & (np.hypot(q[:, 0] - 0.05 * k, q[:, 1] - 0.21 * k) > 0.095)
                c.brush(c.on("wheels", "body") & moon, "#c9a9ff", 0.9)

    m.decorate = decorate
    m.clips = [Clip("idle", 2.4, idle, loop=True, rate=12), Clip("run", 0.56, run, loop=True, marks={"stride": STRIDE}, rate=24), Clip("attack", 1.2, attack, marks={"hit": 0.54}, rate=24), Clip("death", 1.2, death, rate=20)]
    return m


def _dawn_cart(m):
    cart = m.layer("cart", 480, voxel=0.0155, density=0.8)
    cart.at(REST)
    lying = turn(y=90)
    cart.lathe((-0.36, 0, 0.56), [(0, 0), (0.165, 0), (0.205, 0.2), (0.215, 0.42), (0.19, 0.78), (0, 0.8)], "body", "cart", r=0.012, rot=lying)
    for x, r in ((-0.24, 0.19), (0.08, 0.22), (0.3, 0.205)):
        cart.ring((x, 0, 0.56), r, 0.022, "metal", "cart", rot=lying, tall=1.5)
    both(lambda y: cart.limb((-0.3, 0.16 * y, 0.52), (-0.54, 0.24 * y, 0.74), 0.034, 0.03, "limb", "cart"))
    cart.limb((-0.54, -0.34, 0.74), (-0.54, 0.34, 0.74), 0.032, 0.032, "limb", "cart")
    both(lambda y: cart.limb((0.08, 0.15 * y, 0.66), (0.08, 0.13 * y, 1.02), 0.045, 0.036, "limb", "cart", k=0.01))
    cart.limb((0.05, -0.34, 0.4), (0.05, 0.34, 0.4), 0.05, 0.05, "body_dark", "cart", k=0.01)
    # The brow is a rising sun.
    sun = m.layer("sun", 270, voxel=0.0155, density=1.0)
    sun.at(REST + (0.45, 0, 0.56), lying)
    sun.ball((0, 0, 0.02), (0.18, 0.18, 0.15), "metal", "cart")
    sun.disc((0, 0, -0.01), 0.2, 0.06, "accent", "cart", r=0.02)
    for i in range(8):
        a = math.tau * (i + 0.5) / 8
        c, d = math.cos(a), math.sin(a)
        sun.limb((0.19 * c, 0.19 * d, 0), (0.29 * c, 0.29 * d, 0.05), 0.05, 0.018, "metal", "cart", k=0.01)
    sun.at()
    wheels = m.layer("wheels", 450, voxel=0.0165, density=0.6)
    wheels.at(REST)
    flat = turn(x=90)

    def wheel(y):
        wheels.ring((0.05, 0.36 * y, 0.4), WHEEL - 0.045, 0.042, "body", "wheels", rot=flat, tall=1.2)
        for i in range(3):
            a = math.pi * i / 3
            c, d = 0.36 * math.cos(a), 0.36 * math.sin(a)
            wheels.limb((0.05 - c, 0.36 * y, 0.4 - d), (0.05 + c, 0.36 * y, 0.4 + d), 0.026, 0.026, "limb", "wheels")
        wheels.ball((0.05, 0.37 * y, 0.4), (0.075, 0.075, 0.075), "metal", "wheels")

    both(wheel)
    wheels.at()
    ladle = m.layer("ladle", 250, voxel=0.0145, density=0.8)
    ladle.at(REST)
    ladle.limb((0.08, -0.17, 0.98), (0.08, 0.17, 0.98), 0.036, 0.036, "metal_dark", "ladle")
    ladle.limb((0.08, 0, 0.92), (0.08, 0, 1.68), 0.05, 0.034, "body", "ladle", k=0.01)
    ladle.ball((0.08, 0, 1.78), (0.17, 0.17, 0.14), "metal", "ladle", k=0.02)
    ladle.ball((0.15, 0, 1.82), (0.15, 0.14, 0.13), "metal_dark", op="cut", k=0.01)
    ladle.ring((0.08, 0, 1.36), 0.045, 0.024, "accent", "ladle", tall=2)
    ladle.at()
    _stone(m, 1.8)


def _stone(m, height):
    stone = m.layer("stone", 60, voxel=0.0165, density=0.6)
    stone.ball(REST + (0.12, 0, height), (0.115, 0.11, 0.1), "glow", "stone")


def _dusk_cart(m):
    cart = m.layer("cart", 500, voxel=0.0155, density=0.8)
    cart.at(REST)
    # A narrow hull of slate, bent like the moon.
    cart.tube([(-0.36, 0, 0.72), (-0.12, 0, 0.55), (0.18, 0, 0.51), (0.42, 0, 0.6)], [0.1, 0.17, 0.18, 0.11], "body", "cart", k=0.08)
    cart.box((0.04, 0, 0.78), (0.44, 0.24, 0.1), "body_dark", "cart", r=0.03, k=0.03)
    both(lambda y: cart.tube([(-0.34, 0.1 * y, 0.6), (0.0, 0.2 * y, 0.5), (0.36, 0.12 * y, 0.56)], 0.026, "metal", "cart"))
    both(lambda y: cart.limb((-0.3, 0.08 * y, 0.68), (-0.54, 0.22 * y, 0.74), 0.034, 0.03, "limb", "cart"))
    cart.limb((-0.54, -0.34, 0.74), (-0.54, 0.34, 0.74), 0.032, 0.032, "limb", "cart")
    both(lambda y: cart.limb((0.08, 0.14 * y, 0.72), (0.08, 0.12 * y, 1.03), 0.042, 0.03, "metal_dark", "cart", k=0.01))
    cart.limb((0.05, -0.34, 0.4), (0.05, 0.34, 0.4), 0.05, 0.05, "body_dark", "cart", k=0.01)
    # Horns of a lying crescent push the gate open.
    horn = m.layer("horn", 250, voxel=0.0155, density=1.0)
    horn.at(REST)
    both(lambda y: horn.tube([(0.4, 0, 0.58), (0.46, 0.17 * y, 0.6), (0.57, 0.27 * y, 0.65), (0.74, 0.29 * y, 0.72)], [0.1, 0.085, 0.06, 0.014], "metal", "cart", k=0.03))
    horn.ball((0.47, 0, 0.6), (0.09, 0.09, 0.09), "glow", "cart")
    horn.at()
    wheels = m.layer("wheels", 430, voxel=0.0165, density=0.8)
    wheels.at(REST)

    def wheel(y):
        wheels.disc((0.05, 0.36 * y, 0.4), WHEEL - 0.03, 0.08, "body", "wheels", r=0.03, rot=turn(x=90))
        wheels.ring((0.05, 0.36 * y, 0.4), WHEEL - 0.035, 0.035, "metal_dark", "wheels", rot=turn(x=90), tall=1.5)
        wheels.ball((0.05, 0.385 * y, 0.4), (0.085, 0.055, 0.085), "metal", "wheels")

    both(wheel)
    wheels.at()
    ladle = m.layer("ladle", 270, voxel=0.0145, density=0.8)
    ladle.at(REST)
    ladle.limb((0.08, -0.16, 0.98), (0.08, 0.16, 0.98), 0.036, 0.036, "metal_dark", "ladle")
    ladle.tube([(0.08, 0, 0.92), (0.0, 0, 1.2), (-0.02, 0, 1.48), (0.06, 0, 1.66)], [0.05, 0.042, 0.036, 0.04], "limb", "ladle")
    ladle.disc((0.08, 0, 1.68), 0.13, 0.05, "metal", "ladle", r=0.015)
    for a in (0.6, 2.54, 3.74, 5.68):
        ladle.limb((0.08 + 0.11 * math.cos(a), 0.11 * math.sin(a), 1.68), (0.08 + 0.15 * math.cos(a), 0.15 * math.sin(a), 1.92), 0.026, 0.012, "metal", "ladle", k=0.01)
    ladle.at()
    _stone(m, 1.81)


def cart(p, t, x=CART, z=0.0, tilt=0.0, roll=0.0, ladle=-36.0, loaded=True, push=True):
    """Puts the cart on the ground, turns the ladle and closes both hands around the bar."""
    carry(p, "cart", (x + 0.05, 0, 0.4 + z), turn(y=tilt, x=roll))
    p.rot("ladle", y=ladle)
    if not loaded:
        # The next stone comes out of the hull.
        drag(p, "stone", p.place("cart", REST + (0.0, 0, 0.56)), np.eye(3))
    if push:
        for side, y in (("L", 1), ("R", -1)):
            grab(p, side, p.place("cart", HANDLE + (0, 0.22 * y, 0)), p.world("cart")[0] @ np.array([0, 1.0, 0]), size=0.6)


def feet(p, left, right, pitch=(0, 0)):
    for s, y, (x, z), tilt in (("L", 1, left, pitch[0]), ("R", -1, right, pitch[1])):
        _, hip = p.world("leg" + s)
        p.reach("leg" + s, "shin" + s, "foot" + s, (PUPPET + x, 0.14 * y, 0.08 + z), hip + np.array([1, 0.14 * y, -0.4]))
        p.orient("foot" + s, turn(y=tilt))


def idle(p, t):
    b = wave(t)
    p.move("hips", x=PUPPET - 0.02, z=-0.03 + 0.01 * b).rot("hips", y=5).rot("chest", y=6 + b).rot("head", z=14 * wave(t, 1, 0.2), y=-6, x=5 * b)
    feet(p, (0.06, 0), (-0.12, 0))
    cart(p, t, tilt=0.8 * b, ladle=-36 + 1.5 * wave(t, 1, 0.3))


def run(p, t):
    """Pushes with the whole body while the cart rattles over the stones."""
    s = wave(t)
    p.move("hips", x=PUPPET - 0.1, z=-0.05 + 0.03 * abs(wave(t, 1, 0.1))).rot("hips", y=20, z=7 * s, x=4 * wave(t, 1, 0.25)).rot("chest", y=10, z=-8 * s).rot("head", y=-24, x=6 * s)
    out = []
    for phase in (0.0, 0.5):
        out.append(step(t + phase, STRIDE, 0.34, 0.16, 30, 0.07))
    feet(p, (out[0][0] - 0.12, out[0][1]), (out[1][0] - 0.12, out[1][1]), (out[0][2], out[1][2]))
    p.rot("wheels", y=180 * t)
    cart(p, t, z=0.014 * abs(wave(t, 1, 0.2)), tilt=1.6 * wave(t, 2), roll=1.8 * wave(t, 1, 0.1), ladle=-36 + 4 * wave(t, 2, -0.2))


def attack(p, t):
    """Pulls the ladle down, lets go, and the cart jumps."""
    pull = float(keys(t, (0, 0), (0.36, 1), (0.41, 1), (0.47, 0), (1, 0)))
    kick = float(keys(t, (0.4, 0), (0.48, 1), (0.6, 0.35), (0.8, 0), (1, 0)))
    ladle = float(keys(t, (0, -36), (0.36, -68), (0.41, -68), (0.47, 34), (0.56, 26), (0.66, 30), (0.9, -36), (1, -36)))
    p.move("hips", x=PUPPET - 0.02 - 0.07 * pull - 0.05 * kick, z=-0.03 - 0.07 * pull + 0.05 * kick).rot("hips", y=5 - 8 * pull + 10 * kick).rot("chest", y=6 - 10 * pull + 10 * kick).rot("head", y=-6 + 16 * pull - 16 * kick)
    feet(p, (0.1, 0), (-0.18, 0))
    cart(p, t, x=CART - 0.05 * pull + 0.07 * kick, z=0.05 * kick, tilt=-7 * pull + 10 * kick, ladle=ladle, loaded=t < 0.449 or t > 0.9)


def death(p, t):
    """The axle breaks. The cart goes down on its nose and the puppet sits down behind it."""
    snap = ease(t / 0.24)
    back = ease((t - 0.1) / 0.4) ** 1.3
    hop = math.sin(min(1, max(0, (t - 0.1) * 2.6)) * math.pi) * 0.1
    p.move("hips", x=PUPPET - 0.02 - 0.3 * back, z=-0.03 + hop - 0.24 * back).rot("hips", y=5 - 90 * back, z=-20 * back).rot("chest", y=6 * (1 - back)).rot("head", y=-12 * back, x=-20 * back)
    feet(p, (0.06, 0), (-0.12, 0))
    if back > 0:
        for s, y in (("L", 1), ("R", -1)):
            p.turns[p.skeleton.index("leg" + s)] = turn(y=(-34 if y > 0 else -14) * back, x=13 * y * back)
            p.turns[p.skeleton.index("shin" + s)] = turn(y=(48 if y > 0 else 26) * back)
            p.turns[p.skeleton.index("foot" + s)] = np.eye(3)
    cart(p, t, z=-0.16 * snap, tilt=17 * snap - 3 * math.sin(math.pi * min(1, max(0, (t - 0.24) * 4))), roll=13 * snap, ladle=-36 + 98 * ease((t - 0.12) / 0.4) ** 2, push=back < 0.05)
    # The wheels lean outward but stay on the ground.
    r, at = p.world("wheels")
    drag(p, "wheels", (CART + 0.05, 0, 0.4 - 0.05 * snap), turn(x=9 * snap))
    out = ease((t - 0.3) / 0.4)
    if back >= 0.05:
        p.orient("armR", turn(x=-60 * back))
        p.orient("armL", turn(x=60 * back))
    drag(p, "stone", p.place("ladle", BOWL) * (1 - out) + np.array([0.98, -0.42, 0.1]) * out + (0, 0, 0.3 * math.sin(math.pi * out)), np.eye(3))
