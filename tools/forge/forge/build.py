"""Builds assets: python -m forge.build juno [--quick], or all props for pictures: python -m forge.build items [parts of names]"""

import fcntl
import importlib
import json
import sys
import time
from pathlib import Path

from . import glb, mesh, paint, rig

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parents[1] / "assets"
DRAFTS = ROOT / "out"
FOOTPRINTS = ROOT.parents[1] / "src/content/map/footprints.json"


def find(name):
    """An asset is a module with `build`, or an entry in the list of world pieces or of props."""
    from assets import items, world

    if name in world.PIECES:
        return world.PIECES[name]()
    if name in items.PROPS:
        return items.make(name)
    return importlib.import_module(f"assets.{name}").build()


def build(name, quick=False):
    started = time.time()
    model = find(name)
    if quick:
        model.texture //= 2
    arrays = model.compiled()
    parts = [mesh.extract(arrays, i, layer, model.extent) for i, layer in enumerate(model.layers)]
    parts = mesh.drop_hidden(arrays, model.layers, parts)
    t_mesh = time.time()
    for layer, (v, _, f) in zip(model.layers, parts):
        print(f"  {layer.name:12} {len(f):5} triangles")
    vertices, normals, faces, uv, owner = mesh.unwrap(parts, model.layers, model.texture)
    t_unwrap = time.time()
    albedo, bumps = paint.bake(model, arrays, vertices, normals, faces, uv, owner)
    t_paint = time.time()
    vertices = vertices * model.scale
    joints = weights = None
    if model.skeleton:
        joints, weights = rig.skin(model, arrays, vertices, owner)
    # Props are only photographed, they do not ship.
    target = (DRAFTS if quick or model.kind == "item" else OUT) / f"{name}.glb"
    target.parent.mkdir(parents=True, exist_ok=True)
    glb.save(target, model, vertices, normals, faces, uv, albedo, bumps if model.bumps else None, joints, weights)
    if model.footprint is not None and not quick:
        _remember(name, model)
    print(
        f"{name}: {len(faces)} triangles, {len(vertices)} vertices. shape {t_mesh - started:.1f} s,"
        f" {target.stat().st_size // 1024} KB, unwrap {t_unwrap - t_mesh:.1f} s, paint {t_paint - t_unwrap:.1f} s, total {time.time() - started:.1f} s"
    )


def _remember(name, model):
    """The game blocks movement with the same outline that the model was made from."""
    # Several builds may run side by side.
    with FOOTPRINTS.open("r+") as file:
        fcntl.flock(file, fcntl.LOCK_EX)
        known = json.load(file)
        known[name] = [round(float(c) * model.scale, 2) for point in model.footprint for c in point]
        lines = ",\n".join(f"  {json.dumps(key)}: {json.dumps(known[key])}" for key in sorted(known))
        file.seek(0)
        file.write("{\n" + lines + "\n}\n")
        file.truncate()


if __name__ == "__main__":
    sys.path.insert(0, str(ROOT))
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    if names[0] == "items":
        from assets.items import PROPS

        names = [name for name in PROPS if len(names) == 1 or any(wanted in name for wanted in names[1:])]
    for asset in names:
        build(asset, "--quick" in sys.argv)
