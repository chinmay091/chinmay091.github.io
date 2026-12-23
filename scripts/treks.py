"""Computes the outline of each trek in the hobbies section from Copernicus GLO-30 elevation data.

Each fort is seen from the side where it stands out most: for every point along a
3.6 km line, the outline is the highest ground within 600 m in front or behind.

    pip install numpy
    python scripts/treks.py        # writes src/treks.json
"""
import json, math, struct, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

# Positions from OpenStreetMap.
TREKS = {
    "Ratangad": (19.50019, 73.70219),
    "Kothaligad": (18.99220, 73.51265),
    "Prabalgad": (18.98159, 73.22161),
    "Karnala": (18.88105, 73.11849),
    "Irshalgad": (18.93483, 73.23259),
    "Visapur": (18.72085, 73.48898),
    "Lohagad": (18.70980, 73.47600),
    "Sondai": (18.94589, 73.29590),
    "Tikona": (18.63186, 73.51262),
}
HALF, DEPTH, POINTS = 1800, 600, 73  # metres each way, metres in front and behind, samples
METRES = 111_320 / 3600  # one row; a column is narrower by cos(latitude)


class Tile:
    """One degree of elevation. Reads only the blocks it needs (deflate, floating-point predictor)."""

    def __init__(self, lat, lon):
        name = f"Copernicus_DSM_COG_10_N{lat:02}_00_E{lon:03}_00_DEM"
        self.url = f"https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif"
        self.north, self.west = lat + 1, lon
        head = self.fetch(0, 65536)
        size, code = {3: 2, 4: 4}, {3: "H", 4: "I"}
        offset, = struct.unpack("<I", head[4:8])
        count, = struct.unpack("<H", head[offset : offset + 2])
        tags = {}
        for i in range(count):
            tag, kind, n, value = struct.unpack("<HHI4s", head[offset + 2 + i * 12 : offset + 14 + i * 12])
            if kind in code:
                length = size[kind] * n
                at, = struct.unpack("<I", value)
                raw = value[:length] if length <= 4 else head[at : at + length]
                tags[tag] = struct.unpack("<" + code[kind] * n, raw)
        self.width, self.block, self.at, self.length = tags[256][0], tags[322][0], tags[324], tags[325]
        self.grid = np.zeros((tags[257][0], self.width), np.float32)

    def fetch(self, start, length):
        request = urllib.request.Request(self.url, headers={"Range": f"bytes={start}-{start + length - 1}"})
        return urllib.request.urlopen(request, timeout=60).read()

    def cell(self, lat, lon):
        return (lon - self.west) * 3600, (self.north - lat) * 3600

    def load(self, places, reach=110):
        cells = set()
        for lat, lon in places:
            x, y = self.cell(lat, lon)
            for i in (x - reach, x, x + reach):
                for j in (y - reach, y, y + reach):
                    if 0 <= i < self.width and 0 <= j < self.grid.shape[0]:
                        cells.add((int(i) // self.block, int(j) // self.block))
        with ThreadPoolExecutor(6) as pool:
            list(pool.map(self.read, cells))

    def read(self, cell):
        col, row = cell
        b = self.block
        k = row * math.ceil(self.width / b) + col
        data = np.frombuffer(zlib.decompress(self.fetch(self.at[k], self.length[k])), np.uint8)
        data = np.cumsum(data.reshape(b, b * 4), axis=1, dtype=np.uint8).reshape(b, 4, b)
        data = np.ascontiguousarray(data[:, ::-1].transpose(0, 2, 1)).reshape(b, b * 4).view("<f4")
        part = self.grid[row * b : (row + 1) * b, col * b : (col + 1) * b]
        part[:] = data[: part.shape[0], : part.shape[1]]

    def sample(self, x, y):
        i, j = x.astype(int), y.astype(int)
        u, v, g = x - i, y - j, self.grid
        return (g[j, i] * (1 - u) + g[j, i + 1] * u) * (1 - v) + (g[j + 1, i] * (1 - u) + g[j + 1, i + 1] * u) * v


def outline(tile, lat, lon):
    shrink = math.cos(math.radians(lat))
    cx, cy = tile.cell(lat, lon)
    along = np.linspace(-HALF, HALF, POINTS)[:, None]
    across = np.arange(-DEPTH, DEPTH + 1, 25)[None, :]
    best = None
    for angle in range(0, 180, 15):
        a = math.radians(angle)
        east, north = along * math.cos(a) - across * math.sin(a), along * math.sin(a) + across * math.cos(a)
        line = tile.sample(cx + east / (METRES * shrink), cy - north / METRES).max(1)
        middle = line[abs(along[:, 0]) < 500].max()
        stands_out = middle - (line[:12].mean() + line[-12:].mean()) / 2
        if best is None or stands_out > best[0]:
            best = stands_out, angle, line
    return best


def main():
    tiles, out = {}, []
    for lat, lon in TREKS.values():
        tiles.setdefault((int(lat), int(lon)), []).append((lat, lon))
    loaded = {}
    for key, places in tiles.items():
        loaded[key] = Tile(*key)
        loaded[key].load(places)
    for name, (lat, lon) in TREKS.items():
        stands_out, angle, line = outline(loaded[int(lat), int(lon)], lat, lon)
        print(f"{name:11} top {line.max():5.0f} m, lowest {line.min():5.0f} m, stands out {stands_out:4.0f} m, angle {angle}")
        out.append({"name": name, "outline": [round(float(v)) for v in line]})
    path = Path(__file__).parent.parent / "src" / "treks.json"
    path.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf8")
    print(path, path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
