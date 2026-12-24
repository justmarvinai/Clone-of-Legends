"""How Okko moves: a boiler has right of way. He rocks from foot to foot, and the gun shoves him around, not the other way."""

import math

import numpy as np

from forge.body import carry, gait, grab, legs, wave
from forge.rig import Clip, ease, keys
from forge.shapes import turn

SIZE = 1.34
# Middle of the two grips in the frame of the gun.
REAR = (-0.3, 0.0, -0.2)
FRONT = (0.27, 0.0, -0.25)


def gun(p, place, rotation, left=True, right=True, back=0.0):
    """Holds the gun. `back` pushes the snout into the cylinder."""
    place = np.asarray(place, float)
    carry(p, "gun", place, rotation)
    p.move("slide", x=-0.16 * back)
    if right:
        grab(p, "R", place + rotation @ np.array(REAR), rotation @ np.array([0.28, 0, 1.0]), out=0.75, drop=0.35, size=SIZE)
    if left:
        grab(p, "L", place + rotation @ np.array(FRONT), rotation[:, 2], out=0.7, drop=0.55, size=SIZE)
    _, tank = p.world("tank")
    end = place + rotation @ np.array([-0.5, 0, 0.03])
    middle = (tank + np.array([-0.15, -0.3, -0.25]) + end) / 2 + np.array([-0.12, -0.12, -0.2])
    carry(p, "hose", middle, np.eye(3))


def stance(p, left=(0.2, 0.27), right=(-0.2, -0.28)):
    legs(p, (left[0], left[1], 0.13), (right[0], right[1], 0.13), wide=0.3)


def boiler(p, shake=0.0, lid=0.0, needle=0.0):
    p.move("lid", z=0.1 * lid).rot("lid", y=-14 * lid)
    p.rot("tank", x=shake).rot("needle", y=-needle * 150)


def visor(p, down):
    """The mask of a welder: 0 pushed up on the forehead, 1 in front of the face."""
    p.rot("mask", y=78 * down)


def aim(p, chest, kick=0.0, down=6, yaw=0.0, low=0.0):
    """The gun at the hip, pointing ahead. Returns nothing, the arms follow."""
    place = np.array([chest[0] + 0.46 - 0.17 * kick, chest[1] * 0.4 - 0.2, chest[2] - 0.24 - low])
    gun(p, place, turn(z=yaw) @ turn(y=down - 9 * kick), back=kick)


def idle(p, t):
    """Leans the gun on his shoulder and lets the boiler simmer."""
    b = wave(t)
    p.move("hips", z=-0.02 + 0.012 * b, y=-0.03).rot("hips", x=2, z=8)
    p.rot("spine", y=1 + 1.2 * b).rot("chest", y=1.5 * b, z=-5).rot("head", y=3 - 1.5 * b, z=-8 + 12 * wave(t, 1, 0.15))
    p.rot("apron2", y=-2 - b)
    puff = max(0.0, wave(t, 2, 0.1)) ** 3
    boiler(p, lid=0.5 * puff, needle=0.1 + 0.05 * wave(t, 3))
    stance(p, (0.1, 0.29), (-0.06, -0.3))
    _, chest = p.world("chest")
    gun(p, chest + np.array([0.12, -0.42, 0.18 + 0.008 * b]), turn(z=10) @ turn(y=-66), left=False)
    # The free hand rests on the belt.
    grab(p, "L", np.array([0.36, 0.43, 1.03 + 0.01 * b]), (0.2, 0.5, 0.8), out=1.0, drop=0.4, size=SIZE)


def ready(p, t):
    b = wave(t)
    p.move("hips", z=-0.09 + 0.012 * b).rot("hips", z=-16, y=3)
    p.rot("spine", y=4).rot("chest", y=2 + b, z=-6).rot("head", y=-3, z=20)
    visor(p, 1)
    p.rot("apron", y=-3).rot("apron2", y=-2 * b)
    boiler(p, shake=0.6 * wave(t, 5), lid=0.35 * max(0, wave(t, 3)), needle=0.35 + 0.06 * wave(t, 4))
    stance(p, (0.28, 0.27), (-0.28, -0.3))
    _, chest = p.world("chest")
    aim(p, chest, down=7 + b)


def run(p, t):
    """Every step is a decision of the whole boiler."""
    s, c = wave(t), wave(t, 1, 0.25)
    bounce = abs(wave(t, 1, 0.08))
    p.move("hips", z=-0.08 + 0.08 * bounce, y=0.045 * c).rot("hips", y=11, z=9 * s, x=6 * c)
    p.rot("spine", y=5, z=-6 * s, x=-4 * c).rot("chest", y=3, z=-9 * s, x=-2 * c).rot("head", y=-14, z=6 * s, x=-2 * c)
    visor(p, 1)
    p.rot("apron", y=-9 + 6 * wave(t, 2, 0.2)).rot("apron2", y=8 * wave(t, 2, 0.05))
    boiler(p, shake=3.5 * wave(t, 1, 0.12), lid=max(0, wave(t, 2, 0.3)), needle=0.3 + 0.1 * wave(t, 2))
    left, right = gait(t, step=0.35, ground=0.13, lift=0.26)
    legs(p, (left[0], 0.22, left[1]), (right[0], -0.22, right[1]), (left[2], right[2]), knee=1.2, wide=0.3)
    _, chest = p.world("chest")
    gun(p, chest + np.array([0.34 + 0.03 * s, -0.08 + 0.03 * c, -0.3 + 0.03 * bounce]), turn(z=30 - 4 * s) @ turn(y=16 + 3 * c, x=-6 * c))


def _fire(p, t, twist):
    """One rivet: the snout slams back, then the gun, then the man."""
    kick = float(keys(t, (0, 0), (0.24, -0.25), (0.3, 1), (0.55, 0.3), (1, 0)))
    body = float(keys(t, (0.0, 0), (0.24, -0.3), (0.4, 1), (0.7, 0.3), (1, 0)))
    p.move("hips", z=-0.09 - 0.03 * body, x=-0.07 * body).rot("hips", z=-16 + twist * body, y=3 - 4 * body)
    p.rot("spine", y=4 - 4 * body).rot("chest", y=2 - 5 * body, z=-6 + twist * body).rot("head", y=-3 + 6 * body, z=20 - 2 * twist * body)
    visor(p, 1)
    p.rot("apron", y=-3 - 6 * body).rot("apron2", y=6 * body)
    p.rot("drum", z=-36 * ease((t - 0.4) / 0.3))
    boiler(p, shake=2.5 * kick, lid=max(0, kick), needle=0.45 + 0.25 * body)
    stance(p, (0.28, 0.27), (-0.28, -0.3))
    _, chest = p.world("chest")
    aim(p, chest, kick=max(kick, -0.25), down=6, yaw=twist * 0.25 * body)


def fire(p, t):
    _fire(p, t, -7)


def fire_again(p, t):
    _fire(p, t, 5)


def load(p, t):
    """Q: slaps a drum of glowing rivets onto the gun."""
    swing = keys(t, (0, (0.05, 0.42, 0.95)), (0.22, (0.1, 0.62, 1.2)), (0.4, (0.36, 0.0, 1.55)), (0.55, (0.36, -0.04, 1.5)), (0.75, (0.5, 0.2, 1.4)), (1, (0.6, 0.0, 1.05)))
    slap = float(keys(t, (0.34, 0), (0.42, 1), (0.6, 0.2), (1, 0)))
    p.move("hips", z=-0.09 - 0.05 * slap).rot("hips", z=-10, y=3)
    p.rot("spine", y=5 + 3 * slap).rot("chest", y=4 + 3 * slap, z=-10).rot("head", y=9 * (1 - ease((t - 0.6) / 0.4)), z=8)
    visor(p, 1)
    p.rot("drum", z=-220 * ease((t - 0.42) / 0.4))
    boiler(p, lid=slap, needle=0.4 + 0.2 * slap)
    stance(p, (0.26, 0.28), (-0.24, -0.3))
    _, chest = p.world("chest")
    place = np.array([chest[0] + 0.42, -0.2, chest[2] - 0.22 - 0.05 * slap])
    hold = t > 0.86
    gun(p, place, turn(z=14 * (1 - ease((t - 0.6) / 0.4))) @ turn(y=-6 + 10 * slap), left=hold)
    if not hold:
        grab(p, "L", swing, (0.3, 0.2, 1), out=0.9, drop=0.3, size=SIZE)


def plate(p, t):
    """W: heaves something heavy up from the ground with one arm."""
    low = float(keys(t, (0, 0), (0.3, 1), (0.52, -0.35), (0.75, -0.2), (1, 0)))
    p.move("hips", z=-0.1 - 0.2 * max(0, low) + 0.05 * max(0, -low), x=0.08 * low).rot("hips", y=5 + 16 * max(0, low), z=4)
    p.rot("spine", y=5 + 10 * max(0, low) - 10 * max(0, -low)).rot("chest", y=4 + 8 * low, z=-8).rot("head", y=-8 * low, z=4)
    visor(p, 1)
    p.rot("apron", y=-14 * max(0, low))
    boiler(p, lid=max(0, -low) * 2, needle=0.4)
    stance(p, (0.36, 0.3), (-0.3, -0.32))
    _, chest = p.world("chest")
    gun(p, chest + np.array([0.08, -0.56, -0.2]), turn(z=-8) @ turn(y=20), left=False)
    hand = keys(t, (0, (0.5, 0.3, 1.1)), (0.3, (0.8, 0.12, 0.34)), (0.52, (0.82, 0.12, 1.75)), (0.75, (0.8, 0.12, 1.66)), (1, (0.55, 0.25, 1.1)))
    grab(p, "L", hand, (0, 1, 0.15), out=0.8, drop=0.3, size=SIZE)


def vent(p, t):
    """E: opens the valve and holds on."""
    blow = float(keys(t, (0, 0), (0.18, -0.5), (0.28, 1), (0.62, 0.8), (1, 0)))
    shake = 0.02 * wave(t, 14) * max(0, blow)
    p.move("hips", z=-0.12 - 0.08 * max(0, blow), x=-0.12 * blow + shake).rot("hips", y=2 - 6 * blow, z=-6)
    p.rot("spine", y=4 - 6 * blow).rot("chest", y=2 - 8 * blow + 60 * shake, z=-4).rot("head", y=-2 + 10 * blow, z=8)
    visor(p, 1)
    p.rot("apron", y=16 * max(0, blow)).rot("apron2", y=20 * max(0, blow))
    boiler(p, shake=5 * wave(t, 11) * max(0, blow), lid=1.6 * max(0, blow) + 0.4 * wave(t, 9) * max(0, blow), needle=0.9 - 0.8 * ease((t - 0.3) / 0.5))
    stance(p, (0.34, 0.3), (-0.42, -0.32))
    _, chest = p.world("chest")
    aim(p, chest, kick=0.7 * blow, down=10, low=0.04)


def whistle(p, t):
    """R: reaches for the chain above his shoulder. The whole harbour hears it."""
    up = float(keys(t, (0, 0), (0.24, 1), (0.42, 1), (0.52, 0.55), (0.72, 0.9), (1, 0)))
    pull = float(keys(t, (0.3, 0), (0.45, 1), (0.7, 0.8), (1, 0)))
    p.move("hips", z=-0.06 + 0.05 * up - 0.1 * pull).rot("hips", y=2 - 6 * up, z=-6)
    p.rot("spine", y=2 - 6 * up).rot("chest", y=-8 * up + 4 * pull, z=-8 + 5 * up).rot("head", y=-10 * up, z=10)
    visor(p, 1)
    boiler(p, shake=5 * wave(t, 10) * pull, lid=2 * pull + 0.5 * wave(t, 8) * pull, needle=0.4 + 0.6 * pull)
    stance(p, (0.3, 0.3), (-0.3, -0.32))
    _, chest = p.world("chest")
    gun(p, chest + np.array([0.3, -0.42, 0.16 * up - 0.1]), turn(z=8) @ turn(y=-38 * up + 6), left=False)
    grab(p, "L", chest + np.array([0.1 + 0.16 * (1 - up), 0.46, 0.05 + 0.86 * up - 0.26 * pull]), (0.1, 0.1, 1), out=1.0, drop=-0.1, size=SIZE)


def _barrage(p, t, walking):
    """R, as long as it lasts: he does not aim any more, he sprays."""
    s = wave(t)
    shake = wave(t, 6)
    p.rot("spine", y=1).rot("chest", y=-3 + 0.8 * shake, z=-8 + (3 * s if walking else 5 * s)).rot("head", y=-2, z=12)
    visor(p, 1)
    boiler(p, shake=3 * shake, lid=1.2 + 0.7 * wave(t, 5), needle=0.94 + 0.05 * shake)
    _, chest = p.world("chest")
    aim(p, chest, kick=0.18 + 0.1 * shake, down=5, yaw=2 * s)


def launch(p, t):
    b = wave(t, 2)
    p.move("hips", z=-0.15 + 0.012 * b).rot("hips", z=-10, y=-1)
    p.rot("apron", y=-4).rot("apron2", y=5 * b)
    stance(p, (0.3, 0.32), (-0.3, -0.34))
    _barrage(p, t, False)


def launch_run(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.12 + 0.05 * abs(wave(t, 1, 0.08)), y=0.05 * c).rot("hips", y=2, z=-8 + 5 * s, x=5 * c)
    p.rot("apron", y=-9 + 4 * wave(t, 2, 0.2)).rot("apron2", y=6 * wave(t, 2, 0.05))
    left, right = gait(t, step=0.27, ground=0.13, lift=0.18)
    legs(p, (left[0], 0.24, left[1]), (right[0], -0.24, right[1]), (left[2], right[2]), knee=1.1, wide=0.34)
    _barrage(p, t, True)


def stun(p, t):
    s, c = wave(t), wave(t, 1, 0.25)
    p.move("hips", z=-0.12, y=0.05 * c, x=0.03 * s).rot("hips", y=6 + 3 * s, x=6 * c)
    p.rot("spine", y=9 + 3 * s, x=4 * c).rot("chest", y=7).rot("head", y=12 + 6 * s, x=12 * c, z=8 * s)
    visor(p, 0.55 + 0.12 * c)
    boiler(p, shake=3 * c, lid=0.6 * max(0, s), needle=0.12)
    stance(p, (0.16, 0.31), (-0.18, -0.32))
    gun(p, (0.36, -0.36, 0.78), turn(z=14, x=6 * c) @ turn(y=48), left=False)
    p.rot("armL", x=-6, y=14 + 8 * s).rot("foreL", y=-16)


def death(p, t):
    """The fire goes out. He sits down, thinks about it, and tips over backwards onto the boiler."""
    sit = ease(t / 0.34)
    fall = ease((t - 0.46) / 0.3) ** 1.5
    p.move("hips", z=-0.56 * sit - 0.02 * fall, x=-0.16 * sit - 0.1 * fall).rot("hips", y=-6 * sit - 34 * fall, x=8 * fall)
    p.rot("spine", y=12 * sit - 16 * fall).rot("chest", y=12 * sit - 14 * fall).rot("head", y=22 * sit - 34 * fall, z=20 * fall)
    visor(p, 1 - 0.9 * ease((t - 0.7) / 0.14))
    p.rot("apron", y=-46 * sit)
    p.rot("apron2", y=-20 * sit)
    boiler(p, shake=4 * wave(t, 6) * (1 - fall) * sit, lid=1.4 * max(0, wave(t, 4)) * (1 - ease((t - 0.7) / 0.2)), needle=0.3 * (1 - sit))
    legs(p, (0.52 * sit + 0.1 + 0.12 * fall, 0.3, 0.13), (0.5 * sit - 0.06 + 0.16 * fall, -0.34, 0.13 + 0.05 * fall), (-24 * sit - 20 * fall, -18 * sit - 30 * fall), wide=0.34)
    drop = ease((t - 0.1) / 0.3) ** 1.4
    place = np.array([0.5, -0.3, 1.1]) * (1 - drop) + np.array([0.62, -0.86, 0.17]) * drop
    gun(p, place, turn(z=-34 * drop) @ turn(y=20 - 18 * drop, x=30 * drop), left=False, right=t < 0.14)
    p.rot("armL", y=30 * sit, x=-22 * sit - 26 * fall).rot("foreL", y=-30 * sit * (1 - fall))
    if t >= 0.14:
        p.rot("armR", y=26 * sit, x=22 * sit + 30 * fall).rot("foreR", y=-26 * sit * (1 - fall))


def victory(p, t):
    """Fires three into the air and laughs with the whole belly."""
    up = float(keys(t, (0, 0), (0.18, 1), (0.82, 1), (1, 0)))
    shots = max(0.0, math.sin(t * math.tau * 5)) ** 6 * up
    laugh = wave(t, 9) * up
    p.move("hips", z=-0.03 - 0.03 * shots + 0.008 * laugh).rot("hips", z=8 - 8 * up, y=-4 * up)
    p.rot("spine", y=-5 * up + 1.5 * laugh).rot("chest", y=-6 * up + 1.5 * laugh).rot("head", y=-14 * up + 3 * laugh, z=6)
    visor(p, 1 - up)
    boiler(p, shake=2 * laugh, lid=up * (0.8 + 0.8 * shots), needle=0.2 + 0.6 * up)
    stance(p, (0.16, 0.3), (-0.14, -0.32))
    _, chest = p.world("chest")
    gun(p, chest + np.array([0.2, -0.44, 0.2 + 0.22 * up - 0.08 * shots]), turn(z=6) @ turn(y=-66 - 14 * up), left=False, back=shots)
    grab(p, "L", np.array([0.36, 0.44, 1.02 + 0.01 * laugh]), (0.2, 0.5, 0.8), out=1.0, drop=0.4, size=SIZE)


def recall(p, t):
    """Sits on his heels, sets the gun down like a stool, and polishes it."""
    b, rub = wave(t), wave(t, 4)
    p.move("hips", z=-0.36 + 0.008 * wave(t, 2), x=-0.1).rot("hips", y=6, z=-4)
    p.rot("spine", y=10).rot("chest", y=9 + wave(t, 2), z=-4 + 2 * b).rot("head", y=14 + 2 * wave(t, 2), z=-6 + 5 * b)
    p.rot("apron", y=-34).rot("apron2", y=-12)
    boiler(p, lid=0.6 * max(0, wave(t, 3)), needle=0.15 + 0.05 * b)
    legs(p, (0.3, 0.34, 0.13), (-0.12, -0.36, 0.15), (0, 22), wide=0.5)
    place, rotation = np.array([0.52, 0.02, 0.82]), turn(z=58) @ turn(y=8)
    gun(p, place, rotation, left=False)
    grab(p, "L", place + rotation @ np.array([0.3 + 0.16 * rub, 0.0, 0.16]), rotation @ np.array([1.0, 0, 0.1]), out=0.8, drop=0.3, size=SIZE)


def taunt(p, t):
    """Taps the gauge, holds a hand behind the ear, shrugs: too much pressure? Never heard of it."""
    tap = float(keys(t, (0, 0), (0.12, 1), (0.42, 1), (0.52, 0)))
    knock = max(0.0, wave(t, 9)) * tap
    ear = float(keys(t, (0.44, 0), (0.54, 1), (0.72, 1), (0.8, 0)))
    whoop = float(keys(t, (0.74, 0), (0.82, 1), (0.9, 0.8), (1, 0)))
    p.move("hips", z=-0.03 - 0.05 * whoop, y=-0.03).rot("hips", x=2, z=8 - 12 * tap)
    p.rot("spine", y=1 - 5 * whoop).rot("chest", y=4 * ear - 8 * whoop, z=-5 - 16 * tap + 12 * ear, x=5 * ear).rot("head", y=3 - 10 * whoop, z=-8 + 40 * tap - 22 * ear, x=10 * ear)
    visor(p, whoop)
    boiler(p, shake=5 * wave(t, 12) * whoop, lid=0.4 * knock + 2.2 * whoop, needle=0.2 + 0.25 * tap + 0.5 * whoop + 0.1 * knock)
    stance(p, (0.12, 0.3), (-0.08, -0.31))
    chest_frame, chest = p.world("chest")
    gun(p, chest + np.array([0.12, -0.44, 0.18]), turn(z=10) @ turn(y=-66), left=False)
    rest, gauge = np.array([0.36, 0.44, 1.03]), chest + chest_frame @ np.array([-0.16, 0.52 - 0.05 * knock, 0.28])
    lobe = chest + chest_frame @ np.array([0.26, 0.38, 0.6])
    high = chest + np.array([0.3, 0.66, 0.62])
    hand = rest + (gauge - rest) * tap + (lobe - rest) * ear + (high - rest) * whoop
    grab(p, "L", hand, (0.2, 0.3 - 0.3 * tap, 0.9), out=1.1, drop=0.2, size=SIZE)


def clips():
    return [
        Clip("idle", 4.0, idle, loop=True, rate=15),
        Clip("ready", 2.0, ready, loop=True, rate=20),
        Clip("run", 0.68, run, loop=True, marks={"stride": 2.8}),
        Clip("attack1", 0.62, fire, marks={"hit": 0.165}),
        Clip("attack2", 0.62, fire_again, marks={"hit": 0.165}),
        Clip("castQ", 0.7, load, marks={"hit": 0.29}),
        Clip("castW", 0.75, plate, marks={"hit": 0.38}),
        Clip("castE", 0.85, vent, marks={"hit": 0.22}),
        Clip("castR", 0.9, whistle, marks={"hit": 0.39}),
        Clip("launch", 1.0, launch, loop=True, rate=30),
        Clip("launchRun", 0.62, launch_run, loop=True, marks={"stride": 2.16}),
        Clip("stun", 1.2, stun, loop=True, rate=20),
        Clip("death", 1.5, death),
        Clip("victory", 3.0, victory, rate=24),
        Clip("recall", 3.0, recall, loop=True, rate=20),
        Clip("taunt", 2.8, taunt),
    ]
