"""
Writes compact glTF binary files: small integers instead of floats, WebP pictures.
Converts to the axes of glTF: x stays, up becomes y, left becomes minus z.
"""

import io
import json
import struct

import numpy as np
from PIL import Image

VERTEX, INDEX = 34962, 34963


def _axes(v):
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], axis=-1)


def _axes_quaternion(q):
    return np.stack([q[..., 0], q[..., 2], -q[..., 1], q[..., 3]], axis=-1)


class Writer:
    def __init__(self):
        self.data = bytearray()
        self.json = {
            "asset": {"version": "2.0", "generator": "sunderlight-forge"},
            "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
            "accessors": [], "bufferViews": [], "buffers": [],
            "extensionsUsed": ["KHR_mesh_quantization", "EXT_texture_webp"],
            "extensionsRequired": ["KHR_mesh_quantization", "EXT_texture_webp"],
        }

    def view(self, raw, target=None):
        while len(self.data) % 4:
            self.data.append(0)
        view = {"buffer": 0, "byteOffset": len(self.data), "byteLength": len(raw)}
        if target:
            view["target"] = target
        self.data += raw
        self.json["bufferViews"].append(view)
        return len(self.json["bufferViews"]) - 1

    def accessor(self, array, kind, target=None, bounds=False, normalized=False):
        array = np.ascontiguousarray(array)
        code = {"float32": 5126, "int8": 5120, "uint8": 5121, "int16": 5122, "uint16": 5123, "uint32": 5125}[array.dtype.name]
        entry = {"componentType": code, "count": len(array), "type": kind}
        raw = array
        if target == VERTEX and array.nbytes // len(array) % 4:
            # Vertex data has to start at multiples of four bytes.
            width = array.nbytes // len(array)
            stride = -(-width // 4) * 4
            raw = np.zeros((len(array), stride), np.uint8)
            raw[:, :width] = np.frombuffer(array.tobytes(), np.uint8).reshape(len(array), width)
            entry["bufferView"] = self.view(raw.tobytes(), target)
            self.json["bufferViews"][-1]["byteStride"] = stride
        else:
            entry["bufferView"] = self.view(raw.tobytes(), target)
        if normalized:
            entry["normalized"] = True
        if bounds:
            flat = array.reshape(len(array), -1)
            entry["min"], entry["max"] = flat.min(0).tolist(), flat.max(0).tolist()
        self.json["accessors"].append(entry)
        return len(self.json["accessors"]) - 1

    def image(self, pixels, name, quality):
        buffer = io.BytesIO()
        picture = Image.fromarray((np.clip(pixels, 0, 1) * 255 + 0.5).astype(np.uint8))
        picture.save(buffer, "WEBP", quality=quality, method=6, exact=True, alpha_quality=80)
        self.json.setdefault("images", []).append({"bufferView": self.view(buffer.getvalue()), "mimeType": "image/webp", "name": name})
        self.json.setdefault("samplers", [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}])
        source = len(self.json["images"]) - 1
        self.json.setdefault("textures", []).append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": source}}})
        return len(self.json["textures"]) - 1

    def save(self, path):
        while len(self.data) % 4:
            self.data.append(0)
        self.json["buffers"] = [{"byteLength": len(self.data)}]
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(self.data)))
            f.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
            f.write(struct.pack("<II", len(self.data), 0x004E4942) + bytes(self.data))


def _small(values, limit, kind):
    return np.round(np.clip(values, -1, 1) * limit).astype(kind)


def save(path, model, vertices, normals, faces, uv, albedo, bumps, joints=None, weights=None):
    w = Writer()
    g = w.json
    # Positions become 16-bit steps inside the bounding cube; the mesh or its skeleton scales them back.
    spots = _axes(vertices)
    center = (spots.max(0) + spots.min(0)) / 2
    reach = float((spots.max(0) - spots.min(0)).max()) / 2
    attributes = {
        "POSITION": w.accessor(_small((spots - center) / reach, 32767, np.int16), "VEC3", VERTEX, True, True),
        "NORMAL": w.accessor(_small(_axes(normals), 127, np.int8), "VEC3", VERTEX, normalized=True),
        "TEXCOORD_0": w.accessor(_small(uv, 65535, np.uint16), "VEC2", VERTEX, normalized=True),
    }
    if joints is not None:
        shares = np.round(weights * 255).astype(np.int64)
        shares[:, 0] += 255 - shares.sum(1)
        attributes["JOINTS_0"] = w.accessor(joints.astype(np.uint8), "VEC4", VERTEX)
        attributes["WEIGHTS_0"] = w.accessor(shares.astype(np.uint8), "VEC4", VERTEX, normalized=True)
    index = faces.reshape(-1).astype(np.uint16 if len(vertices) < 65535 else np.uint32)
    material = {
        "name": model.name,
        "pbrMetallicRoughness": {"baseColorTexture": {"index": w.image(albedo, "albedo", model.quality)}, "metallicFactor": 0},
    }
    if bumps is not None:
        material["normalTexture"] = {"index": w.image(bumps, "normal", min(88, model.quality + 8))}
    g["materials"] = [material]
    g["meshes"] = [{"name": model.name, "primitives": [{"attributes": attributes, "indices": w.accessor(index, "SCALAR", INDEX), "material": 0}]}]
    g["nodes"] = [{"name": model.name, "mesh": 0, "translation": center.tolist(), "scale": [reach] * 3}]
    roots = [0]
    skeleton = model.skeleton
    if skeleton:
        first = len(g["nodes"])
        for i, name in enumerate(skeleton.names):
            g["nodes"].append({"name": name, "translation": _axes(skeleton.offset(i)).tolist()})
        for i, p in enumerate(skeleton.parents):
            if p >= 0:
                g["nodes"][first + p].setdefault("children", []).append(first + i)
            else:
                roots.append(first + i)
        inverse = np.tile(np.eye(4), (len(skeleton.names), 1, 1))
        for i, head in enumerate(skeleton.heads):
            inverse[i, :3, :3] *= reach
            inverse[i, 3, :3] = center - _axes(head)
        g["skins"] = [{
            "joints": [first + i for i in range(len(skeleton.names))],
            "inverseBindMatrices": w.accessor(inverse.reshape(-1, 16).astype(np.float32), "MAT4"),
        }]
        g["nodes"][0] = {"name": model.name, "mesh": 0, "skin": 0}
        g["animations"] = []
        for clip in model.clips:
            times, turns, moves = clip.sample(skeleton)
            entry = {"name": clip.name, "samplers": [], "channels": [], "extras": {"loop": clip.loop, **clip.marks}}
            time = w.accessor(times, "SCALAR", None, True)
            for i in range(len(skeleton.names)):
                rest = skeleton.offset(i)
                tracks = []
                if np.abs(turns[:, i] - (0, 0, 0, 1)).max() > 1e-4:
                    tracks.append(("rotation", _small(_axes_quaternion(turns[:, i]), 32767, np.int16), "VEC4"))
                if np.abs(moves[:, i] - rest).max() > 1e-4:
                    tracks.append(("translation", _axes(moves[:, i]).astype(np.float32), "VEC3"))
                for track, values, kind in tracks:
                    entry["samplers"].append({"input": time, "output": w.accessor(values, kind, normalized=values.dtype == np.int16)})
                    entry["channels"].append({"sampler": len(entry["samplers"]) - 1, "target": {"node": first + i, "path": track}})
            g["animations"].append(entry)
    for name, (bone, position) in model.sockets.items():
        node = {"name": name}
        if skeleton:
            i = skeleton.index(bone)
            node["translation"] = _axes(np.asarray(position, float) - skeleton.heads[i]).tolist()
            g["nodes"][first + i].setdefault("children", []).append(len(g["nodes"]))
        else:
            node["translation"] = _axes(np.asarray(position, float) * model.scale).tolist()
            roots.append(len(g["nodes"]))
        g["nodes"].append(node)
    g["scenes"][0]["nodes"] = roots
    w.save(path)
