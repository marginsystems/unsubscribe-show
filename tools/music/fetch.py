"""Collect and verify the pinned CC0 recordings for this score."""

import json
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
manifest = json.loads((HERE / "sources.json").read_text())
folder = HERE / "samples"


def fetch(name):
    lib, rel, expected = manifest["samples"][name]
    repo, commit = manifest["sources"][lib]
    url = f"https://raw.githubusercontent.com/{repo}/{commit}/{quote(rel)}"
    target = folder / name
    if target.is_file():
        data = target.read_bytes()
    else:
        with urlopen(url, timeout=60) as response:
            data = response.read()
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"Unexpected sample bytes for {name}")
    if not target.is_file():
        target.write_bytes(data)
    print(name, "verified", flush=True)


if __name__ == "__main__":
    folder.mkdir(exist_ok=True)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(fetch, manifest["samples"]))
