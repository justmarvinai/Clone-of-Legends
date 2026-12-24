"""Vespera Quill, the Living Manuscript: a woman folded from parchment. Signature shape: a quill as long as a spear, hair like spilled ink."""

import math

import numpy as np

from forge.paint import noise, ramp
from forge.people import Person, face, paint_face
from forge.shapes import Model, both, facing, turn

from .vespera_moves import PANELS, clips

PALETTE = {
    "page": ("#f0e2c0", 0.0),
    "page_dark": ("#cdb488", 0.0),
    "skin": ("#f6ead0", 0.0),
    "ink": ("#231d5c", 0.4),
    "ink_dark": ("#17133a", 0.3),
    "ink_light": ("#5b4fd6", 0.42),
    "gold": ("#e2a63e", 0.6),
    "feather": ("#2c2570", 0.12),
    "shaft": ("#f3e7c8", 0.1),
    "glass": ("#7c6cf0", 0.9),
}

BODY = Person(
    hips=(0, 0, 1.08), spine=(0, 0, 1.21), chest=(0, 0, 1.46), head=(0.0, 0, 1.82), shoulder=(0, 0.195, 1.63),
    elbow=(-0.04, 0.41, 1.35), wrist=(0.1, 0.56, 1.1), hip=(0, 0.1, 1.06), knee=(0.02, 0.11, 0.58), ankle=(-0.02, 0.11, 0.12),
)
SKULL = np.array([0.015, 0, 2.05])
# The quill rests beside the body, nib forward.
PEN = np.array([0.0, -1.3, 1.2])
NIB, CROWN = 1.3, -1.42


def skeleton():
    s = BODY.skeleton()
    s.bone("hair1", "head", (-0.12, 0, 2.12)).bone("hair2", "hair1", (-0.42, 0, 2.14)).bone("hair3", "hair2", (-0.72, 0, 2.05)).bone("hair4", "hair3", (-0.98, 0, 1.92))
    for y, side in ((1, "L"), (-1, "R")):
        s.bone("lock" + side, "head", (-0.02, 0.16 * y, 2.0)).bone("lock2" + side, "lock" + side, (-0.12, 0.25 * y, 1.72))
    for i in range(PANELS):
        a = math.tau * i / PANELS
        s.bone(f"skirt{i}", "hips", (0.15 * math.cos(a), 0.15 * math.sin(a), 1.12))
    s.bone("ribbon1", "hips", (-0.17, 0.08, 1.14)).bone("ribbon2", "ribbon1", (-0.32, 0.12, 0.84))
    s.bone("pen", "root", PEN)
    return s


def build():
    m = Model("vespera", PALETTE)
    m.skeleton = skeleton()
    m.clips = clips()
    m.sockets = {"muzzle": ("pen", PEN + (NIB, 0, 0)), "chest": ("chest", (0.2, 0, 1.5)), "bottle": ("hips", (0.08, -0.27, 0.98))}
    _legs(m)
    _skirt(m)
    _torso(m)
    _arms(m)
    _head(m)
    _hair(m)
    _pen(m)
    m.decorate = decorate
    return m


def _legs(m):
    legs = m.layer("legs", 460, voxel=0.0125, density=0.6)

    def one(y):
        s = "L" if y > 0 else "R"
        hip, knee, ankle = (BODY.at(j, y) for j in ("hip", "knee", "ankle"))
        legs.limb(hip + (0, 0, -0.08), knee, 0.092, 0.066, "ink_dark", "leg" + s)
        legs.limb(knee, ankle + (0, 0, 0.02), 0.066, 0.045, "ink", "shin" + s, k=0.02)
        # Slippers, folded from one sheet, with a small heel.
        legs.limb(ankle + (-0.03, 0, -0.05), ankle + (0.17, 0, -0.08), 0.06, 0.036, "page", "foot" + s, k=0.03)
        legs.limb(ankle + (0.15, 0, -0.08), ankle + (0.235, 0, -0.06), 0.034, 0.012, "page", "foot" + s, k=0.02)
        legs.cone(ankle + (-0.01, 0, 0.0), 0.05, 0.062, 0.075, "gold", "foot" + s, r=0.01)

    both(one)


def _sheet(layer, foot, out, lean, long, top, wide, color, bone, fold=20, thick=0.032):
    """One page with a fold down the middle: two halves that meet in a sharp edge and end in a point."""
    out = np.asarray(out, float)
    lean = math.radians(lean)
    down = out * math.sin(lean) - np.array([0, 0, math.cos(lean)])
    normal = out * math.cos(lean) + np.array([0, 0, math.sin(lean)])
    across = np.cross(normal, down)
    for q in (1, -1):
        a = math.radians(fold) * q
        side = across * math.cos(a) * q - normal * math.sin(a) * q
        frame = np.stack([-down, side * q, np.cross(-down, side * q)], axis=1)
        points = [(0, 0), (0, q * top), (-long * 0.8, q * wide), (-long, 0)]
        layer.at(foot, frame)
        layer.prism((0, 0, 0), points[:: -q], thick, color, bone, r=0.004)
    layer.at()


def _skirt(m):
    under = m.layer("under", 300, voxel=0.0165, density=0.5)
    under.lathe((0, 0, 0), [(0, 1.2), (0.15, 1.16), (0.2, 1.0), (0.27, 0.66), (0.3, 0.48), (0.25, 0.48), (0.14, 1.0), (0, 1.05)], "ink_dark", "hips", r=0.008)

    def weigh(p):
        t = ramp(1.05, 0.6, p[:, 2]) * 0.8
        left = ramp(-0.12, 0.12, p[:, 1])
        return {"hips": 1 - t, "legL": t * left, "legR": t * (1 - left)}

    under.weigh = weigh
    low = m.layer("pages", 1750, voxel=0.0135, density=0.8)
    high = m.layer("pages2", 1050, voxel=0.0125, density=0.8)
    for i in range(PANELS):
        a = math.tau * i / PANELS
        out = np.array([math.cos(a), math.sin(a), 0])
        front = max(0.0, math.cos(a))
        long = 0.98 - 0.26 * front + 0.06 * max(0.0, -math.cos(a))
        _sheet(low, out * 0.15 + (0, 0, 1.12), out, 22, long, 0.075, 0.222, "page", f"skirt{i}")
        # Between two long pages hangs a short one that belongs to both.
        b = a + math.pi / PANELS
        out = np.array([math.cos(b), math.sin(b), 0])
        short = 0.56 - 0.1 * max(0.0, math.cos(b))
        _sheet(high, out * 0.172 + (0, 0, 1.15), out, 34, short, 0.07, 0.165, "page_dark" if i % 2 else "page", f"skirt{i}", fold=24)
    belt = m.layer("belt", 370, voxel=0.011)
    belt.ring((0, 0, 1.17), 0.168, 0.036, "ink", "hips", tall=1.6)
    belt.prism((0.2, 0, 1.17), [(-0.07, 0), (0, -0.075), (0.07, 0), (0, 0.075)], 0.045, "gold", "hips", r=0.012, rot=facing((1, 0, 0)))
    # A bottle of ink that never runs dry.
    c = np.array([0.08, -0.275, 0.98])
    belt.ball(c, (0.082, 0.082, 0.078), "glass", "hips")
    belt.cone(c + (0, 0, 0.085), 0.05, 0.04, 0.032, "gold", "hips", r=0.01)
    belt.disc(c + (0, 0, 0.118), 0.034, 0.035, "page_dark", "hips", r=0.01)
    belt.tube([c + (0, 0.02, 0.1), c + (-0.02, 0.09, 0.17)], 0.011, "gold", "hips")
    ribbon = m.layer("ribbon", 300, voxel=0.0115, density=0.7)
    a, b, d = np.array([-0.18, 0.08, 1.16]), np.array([-0.33, 0.12, 0.84]), np.array([-0.42, 0.14, 0.42])
    for p, q, bone in ((a, b, "ribbon1"), (b, d, "ribbon2")):
        ribbon.box((p + q) / 2, (0.022, 0.085, float(np.linalg.norm(q - p)) + 0.03), "gold", bone, r=0.008, rot=facing(q - p, (1, 0, 0)))
    ribbon.prism(d + (0.0, 0, -0.02), [(-0.06, 0), (0.05, -0.05), (0.05, 0.05)], 0.1, "gold", op="cut", rot=facing((1, 0, 0)))


def _torso(m):
    torso = m.layer("torso", 700, voxel=0.0135)
    torso.limb((0, 0, 1.18), (0, 0, 1.44), 0.128, 0.145, "ink", "spine", bend=("chest", 0.08, 0.26), flat=0.96)
    torso.ball((0.0, 0, 1.54), (0.145, 0.2, 0.15), "ink", "chest", k=0.09)
    both(lambda y: torso.ball((0.085, 0.075 * y, 1.51), (0.085, 0.085, 0.085), "ink", "chest", k=0.04))
    # The bodice is closed like an envelope: flap over flap.
    wrap = m.layer("wrap", 620, voxel=0.0115, density=0.9)
    for y, lift, x in ((-1, 0.0, 0.158), (1, 0.0, 0.172)):
        wrap.prism((x, 0.03 * y, 1.4), [(-0.19, -0.02 * y), (0.03, -0.12 * y), (0.27, 0.1 * y), (0.2, 0.19 * y), (-0.02, 0.15 * y)][:: -y], 0.028, "page", "chest", r=0.005, rot=facing((1, 0.36 * y, 0.05)))
    wrap.lathe((0, 0, 0), [(0.142, 1.24), (0.16, 1.25), (0.178, 1.4), (0.2, 1.47), (0.188, 1.48), (0.16, 1.42)], "page_dark", "chest", r=0.004, scale=(0.98, 1, 1))
    # Shoulders like the wings of a folded bird.
    for y in (1, -1):
        root = np.array([-0.01, 0.15 * y, 1.66])
        for tip, back, color in (((-0.1, 0.5 * y, 1.86), 0.14, "page"), ((-0.17, 0.42 * y, 1.72), 0.12, "page_dark")):
            way = np.array(tip) - root
            for q in (1, -1):
                n = np.cross(way, (q * 0.9, 0, 0.55))
                n = n / np.linalg.norm(n)
                frame = facing(n, way)
                long = float(np.linalg.norm(way))
                side = np.sign(frame[:, 1] @ np.array([q, 0, -0.3])) or 1.0
                points = [(-0.05, 0), (long, 0), (long * 0.35, side * back), (-0.05, side * back * 0.75)]
                wrap.at(root, frame)
                wrap.prism((0, 0, 0), points if side > 0 else points[::-1], 0.03, color, "chest", r=0.004)
        wrap.at()
    # A high collar of three pages, open in front.
    collar = m.layer("collar", 380, voxel=0.0115, density=0.8)
    for deg, long in ((180, 0.3), (125, 0.28), (-125, 0.28), (72, 0.2), (-72, 0.2)):
        a = math.radians(deg)
        out = np.array([math.cos(a), math.sin(a), 0])
        up = out * 0.55 + np.array([0, 0, 1.0])
        up /= np.linalg.norm(up)
        n = np.cross(np.cross(up, out), up)
        collar.at(out * 0.105 + (-0.01, 0, 1.68), facing(n, up))
        collar.prism((0, 0, 0), [(-0.05, -0.07), (long * 0.75, -0.1), (long, 0.0), (long * 0.75, 0.1), (-0.05, 0.07)], 0.03, "page", "chest", r=0.004)
    collar.at()
    neck = m.layer("neck", 200, voxel=0.0115)
    neck.limb((0, 0, 1.62), (0.0, 0, 1.9), 0.068, 0.062, "skin", "chest", bend=("head", 0.1, 0.2))
    neck.ring((0.0, 0, 1.75), 0.07, 0.014, "gold", "chest")


def _arms(m):
    sleeves = m.layer("sleeves", 600, voxel=0.0125)
    hands = m.layer("hands", 560, voxel=0.0092, density=0.9)

    def one(y):
        s = "L" if y > 0 else "R"
        shoulder, elbow = BODY.at("shoulder", y), BODY.at("elbow", y)
        elbow, axis, length = BODY.forearm(y)
        upper = (elbow - shoulder) / np.linalg.norm(elbow - shoulder)
        sleeves.limb(shoulder, elbow, 0.074, 0.058, "page", "arm" + s, bend=("fore" + s, 0.27, 0.36))
        # Rolled paper: a spiral edge around the arm, and a cuff like a paper cone at the elbow.
        for k in (0.12, 0.2):
            sleeves.ring(shoulder + upper * k, 0.066, 0.011, "page_dark", "arm" + s, rot=facing(upper + (0.3, 0, 0)))
        sleeves.cone(elbow + axis * 0.05, 0.16, 0.052, 0.125, "page", "fore" + s, r=0.006, rot=facing(axis), k=0.01)
        sleeves.cone(elbow + axis * 0.09, 0.14, 0.03, 0.11, "ink_dark", op="cut", rot=facing(axis))
        # From here on everything has been dipped in ink.
        hands.limb(elbow, elbow + axis * length * 0.98, 0.046, 0.042, "ink", "fore" + s)
        BODY.fist(hands, y, "ink", 0.88)

    both(one)


def _head(m):
    head = m.layer("face", 720, voxel=0.0095, density=2.6)
    face(head, SKULL, "skin", jaw=0.8, nose=0.9, cheeks=0.95)
    both(lambda y: head.ball(SKULL + (-0.01, 0.162 * y, -0.03), (0.03, 0.018, 0.045), "skin", "head", k=0.01))


def _hair(m):
    """Ink in water: it flows backward from her brow, slowly, and never drips off."""
    cap = m.layer("cap", 540, voxel=0.012, density=1.1)
    cap.ball(SKULL + (-0.04, 0, 0.025), (0.2, 0.19, 0.205), "ink", "head")
    cap.ball(SKULL + (0.205, 0, -0.075), (0.2, 0.15, 0.225), "ink", op="cut", k=0.03)
    cap.half(SKULL + (0, 0, -0.1), (0.35, 0, 1), op="cut", k=0.02)
    # A curl over the brow, like the first stroke of a letter.
    cap.tube([SKULL + (0.1, -0.06, 0.2), SKULL + (0.2, 0.02, 0.215), SKULL + (0.235, 0.09, 0.15), SKULL + (0.2, 0.125, 0.09)], [0.05, 0.05, 0.034, 0.01], "ink_light", "head", k=0.03)

    def lock(y):
        s = "L" if y > 0 else "R"
        cap.tube([SKULL + (0.06, 0.15 * y, 0.06), SKULL + (0.0, 0.2 * y, -0.12), SKULL + (-0.1, 0.24 * y, -0.33), SKULL + (-0.1, 0.3 * y, -0.52), SKULL + (0.0, 0.33 * y, -0.6)], [0.045, 0.05, 0.045, 0.03, 0.008], "ink", ["lock" + s, "lock" + s, "lock2" + s, "lock2" + s], k=0.03)

    both(lock)
    flow = m.layer("hair", 1180, voxel=0.0145, density=0.85)
    bones = ["head", "hair1", "hair1", "hair2", "hair3", "hair4", "hair4"]
    flow.tube([(-0.05, 0, 2.12), (-0.2, 0, 2.17), (-0.42, 0, 2.17), (-0.72, 0, 2.06), (-0.98, 0, 1.94), (-1.2, 0, 1.96), (-1.36, 0, 2.1)], [0.16, 0.17, 0.165, 0.135, 0.095, 0.06, 0.01], "ink", bones, k=0.05)
    strands = (
        ([(-0.2, 0.1, 2.2), (-0.45, 0.17, 2.32), (-0.72, 0.18, 2.3), (-0.92, 0.2, 2.4)], [0.09, 0.085, 0.055, 0.01], ["hair1", "hair2", "hair2"], "ink"),
        ([(-0.2, -0.1, 2.16), (-0.48, -0.2, 2.2), (-0.8, -0.24, 2.1), (-1.02, -0.3, 2.18)], [0.09, 0.085, 0.06, 0.01], ["hair1", "hair2", "hair3"], "ink_light"),
        ([(-0.2, 0.12, 2.02), (-0.42, 0.2, 1.92), (-0.68, 0.22, 1.78), (-0.86, 0.3, 1.8)], [0.1, 0.09, 0.055, 0.01], ["hair1", "hair2", "hair3"], "ink_light"),
        ([(-0.2, -0.1, 1.98), (-0.4, -0.15, 1.82), (-0.6, -0.12, 1.6), (-0.82, -0.1, 1.55)], [0.1, 0.09, 0.06, 0.012], ["hair1", "hair2", "hair2"], "ink"),
        ([(-0.7, 0.03, 2.05), (-0.92, 0.1, 1.86), (-1.12, 0.12, 1.72), (-1.3, 0.1, 1.74)], [0.1, 0.075, 0.045, 0.01], ["hair3", "hair4", "hair4"], "ink"),
    )
    for points, radii, own, color in strands:
        flow.tube(points, radii, color, own, k=0.04)
    # Drops that have left the stream and follow it.
    for place, r, bone in (((-1.42, 0.05, 2.22), 0.034, "hair4"), ((-1.12, -0.34, 2.28), 0.028, "hair3"), ((-1.0, 0.26, 2.5), 0.03, "hair2"), ((-1.4, 0.14, 1.82), 0.022, "hair4")):
        flow.ball(place, r, "ink", bone)


def _pen(m):
    along = turn(y=90)
    pen = m.layer("shaft", 460, voxel=0.0105, density=0.8)
    pen.at(PEN)
    pen.limb((0.95, 0, 0), (-0.4, 0, 0), 0.036, 0.03, "shaft", "pen")
    pen.limb((-0.4, 0, 0), (CROWN + 0.1, 0, 0.12), 0.03, 0.01, "shaft", "pen", k=0.02)
    pen.cone((0.9, 0, 0), 0.16, 0.05, 0.058, "gold", "pen", r=0.012, rot=along)
    pen.ring((0.66, 0, 0), 0.036, 0.012, "gold", "pen", rot=along)
    pen.at()
    nib = m.layer("nib", 320, voxel=0.0095, density=0.9)
    nib.at(PEN)
    # A nib with a breathing hole and a slit, bent like a claw.
    nib.prism((0.96, 0, 0.0), [(0.0, -0.05), (0.13, -0.078), (NIB - 0.96, 0.0), (0.13, 0.078), (0.0, 0.05)], 0.05, "gold", "pen", r=0.01)
    nib.disc((1.08, 0, 0), 0.02, 0.2, "ink_dark", op="cut")
    nib.box((1.2, 0, 0), (0.2, 0.008, 0.2), "ink_dark", op="cut", r=0.001)
    nib.limb((0.98, 0, -0.02), (NIB - 0.05, 0, -0.018), 0.04, 0.008, "ink", "pen")
    nib.at()
    vane = m.layer("vane", 700, voxel=0.0125, density=0.75)
    vane.at(PEN)
    # The feather: wide barbs on one side, narrow on the other, with gaps where the wind got in.
    upper = [(-0.3, 0.0), (-0.42, 0.1), (-0.62, 0.21), (-0.8, 0.27), (-0.84, 0.21), (-0.98, 0.31), (-1.16, 0.34), (-1.2, 0.27), (-1.34, 0.32), (-1.5, 0.3), (-1.56, 0.2), (-1.6, 0.13)]
    lower = [(-1.48, 0.04), (-1.34, -0.05), (-1.3, -0.01), (-1.12, -0.12), (-0.96, -0.13), (-0.92, -0.075), (-0.74, -0.14), (-0.54, -0.1), (-0.4, -0.04)]
    vane.prism((0, 0, 0.01), upper + lower, 0.034, "feather", "pen", r=0.01, rot=turn(x=90))
    vane.at()


def _writing(c, mask, strength=0.6, color="#4a4486", scale=1.0):
    """Lines of small, hurried writing. The words follow the height, so they run around the figure."""
    lines = np.abs((c.p[:, 2] / (0.034 * scale)) % 1 - 0.5)
    words = noise(c.p, 42 / scale, 42 / scale, 5, 6.0) > 0.47
    c.brush(mask * ramp(0.2, 0.1, lines) * words, color, strength)


def decorate(c):
    front, ay, y, z = paint_face(c, "face", SKULL, iris="#5a48d8", brow="#231d5c", lips="#4a3f9c", blush="#d9b98a", anger=0.2, lash="#17133a", white="#fffaf0")
    # One half of her face is a page that somebody has already written on.
    half = front * ramp(0.03, 0.045, y) * (z < 1.92) * (z > 1.8)
    c.brush(half * ramp(0.24, 0.12, np.abs((z / 0.0165) % 1 - 0.5)) * (noise(c.p, 70, 70, 9, 2.0) > 0.44), "#5b5490", 0.7)
    for name in ("pages", "pages2", "wrap", "collar", "sleeves"):
        paper = c.on(name, "page") | c.on(name, "page_dark")
        c.brush(paper * ramp(0.5, 0.75, noise(c.p, 5, 5, 5, 9.0)), "#dcc79a", 0.5)
        _writing(c, paper, 0.34 if name in ("wrap", "collar", "sleeves") else 0.6)
    # The hem has stood in ink, and it climbs.
    hem = c.p[:, 2] + 0.14 * noise(c.p, 9, 9, 3, 4.0)
    for name, at in (("pages", 0.47), ("pages2", 0.75)):
        c.brush(c.on(name) * ramp(at + 0.035, at - 0.02, hem), "#2a2370", 0.94, shine=0.3)
        c.brush(c.on(name) * ramp(at + 0.12, at + 0.02, hem), "#7a70b8", 0.4)
    ink = c.on("hair") | c.on("cap") | c.on("hands")
    swirl = noise(c.p, 7, 11, 11, 8.0)
    c.brush(ink * ramp(0.52, 0.66, swirl), "#4a3fc0", 0.55)
    c.brush(ink * ramp(0.42, 0.3, swirl), "#120e30", 0.5)
    vane = c.on("vane")
    barbs = np.abs(((c.p[:, 0] + 0.8 * np.abs(c.p[:, 2] - PEN[2])) / 0.045) % 1 - 0.5)
    c.brush(vane * ramp(0.16, 0.06, barbs), "#17133a", 0.6)
    c.brush(vane * ramp(-1.15, -1.5, c.p[:, 0]), "#8d80f2", 0.75)
