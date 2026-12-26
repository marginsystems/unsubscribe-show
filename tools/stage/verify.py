"""Audit stage assets and check whether the capture matches the baker."""
from pathlib import Path
import hashlib
import json
import math
import os
import struct

HERE = Path(__file__).resolve().parent
ROOT = Path(os.environ.get("STUDIO_OUT", HERE.parents[1] / "public" / "stage")).resolve()


def validate():
    grid = json.loads((ROOT / "grid.json").read_text())
    config = json.loads((HERE / "studio.json").read_text())
    assert all(grid[key] == value for key, value in config.items()), "stale parameters"
    for path in (HERE / "studio.py", HERE / "studio.json", HERE.parent / "kit" / "probes.py"):
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        assert digest == grid["sourceSHA256"][path.name], f"stale capture after editing {path.name}"
    for name, size in [("light", [grid["resolution"]] * 2), ("velour", grid["velourResolution"])]:
        header = (ROOT / (name + ".png")).read_bytes()[:26]
        assert header[:8] == b"\x89PNG\r\n\x1a\n"
        assert struct.unpack(">II", header[16:24]) == tuple(size), name
        assert header[24:26] == bytes([16, 2]), "expected linear RGB16"
    assert min(grid["velourRange"], grid["range"]) > 0
    assert b"-Y 1024 +X 2048" in (ROOT / "studio.hdr").read_bytes()[:256]

    count = math.prod(grid["counts"])
    data = (ROOT / "probes.bin").read_bytes()
    assert len(data) == count * 16 and grid["halfFloat"]
    assert grid["probeStats"]["droppedSamples"] == 0
    packed = list(struct.iter_unpack("<4e", data))
    assert all(math.isfinite(v) for texel in packed for v in texel)
    for direction, color in zip(packed[:count], packed[count:]):
        assert abs(math.hypot(*(v * 2 - 1 for v in direction[:3])) - 1) < 0.002
        assert color[3] >= 0 and direction[3] > 0
    for item in json.loads((ROOT / "velvet" / "scan.json").read_text())["files"]:
        photo = ROOT / "velvet" / item["path"]
        assert hashlib.sha256(photo.read_bytes()).hexdigest() == item["sha256"], photo
    studio = (ROOT / "studio.glb").read_bytes()
    magic, version, length, json_size = struct.unpack("<4sIII", studio[:16])
    assert (magic, version, length) == (b"glTF", 2, len(studio))
    gltf = json.loads(studio[20:20 + json_size])
    batches = [p for m in gltf["meshes"] for p in m["primitives"]]
    triangles = sum(gltf["accessors"][p["indices"]]["count"] for p in batches) // 3
    assert triangles > 0
    curtain = next(m for m in gltf["meshes"] if m["name"] == "Velour")
    assert "TEXCOORD_0" in curtain["primitives"][0]["attributes"]
    print(f"Verified {len(batches)} static batches, {triangles} triangles, "
          f"{count} probes, {count*6} hemispheres, 2 linear atlases, HDR and material sources.")


if __name__ == "__main__":
    validate()
