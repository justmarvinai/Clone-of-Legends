"""python -m forge.paint_ground [names]: paints the grounds into assets/ as WebP."""

import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from assets.ground import GROUNDS

TARGET = Path(__file__).resolve().parents[3] / "assets"


def paint(name: str) -> str:
    started = time.time()
    path = TARGET / f"{name}.webp"
    GROUNDS[name]().save(path)
    return f"{name}: {path.stat().st_size / 1024:.0f} KB, {time.time() - started:.1f} s"


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(paint, sys.argv[1:] or list(GROUNDS)):
            print(line)
