"""Fetches Mumbai's coastline and places to go from OpenStreetMap for the Viaggio demo.

    python scripts/places.py         # writes public/data/places.json
"""
import json, math, urllib.parse, urllib.request
from pathlib import Path

SOUTH, WEST, NORTH, EAST = 18.89, 72.775, 19.125, 72.965
BOX = f"({SOUTH},{WEST},{NORTH},{EAST})"
KINDS = {  # what people see: OpenStreetMap tags
    "Restaurant": {"amenity": ["restaurant", "fast_food", "food_court"]},
    "Café": {"amenity": ["cafe", "ice_cream"]},
    "Bar": {"amenity": ["bar", "pub"]},
    "Cinema or theatre": {"amenity": ["cinema", "theatre", "arts_centre"]},
    "Sight": {
        "tourism": ["attraction", "museum", "gallery", "viewpoint", "zoo", "theme_park"],
        "historic": ["monument", "memorial", "fort", "castle", "building", "ruins", "archaeological_site"],
    },
    "Park": {"leisure": ["park", "garden"]},
    "Shopping": {"shop": ["mall", "books", "gift", "craft"], "amenity": ["marketplace"]},
}


def overpass(query):
    data = urllib.parse.urlencode({"data": f"[out:json][timeout:90];{query}"}).encode()
    request = urllib.request.Request("https://overpass-api.de/api/interpreter", data, {"User-Agent": "portfolio-build/1.0"})
    return json.load(urllib.request.urlopen(request, timeout=100))["elements"]


def metres(lat, lon):
    return round((lon - WEST) * 111_320 * math.cos(math.radians(19))), round((NORTH - lat) * 111_320)


def simplify(points, tolerance=35):
    """Ramer-Douglas-Peucker, in metres."""
    if len(points) < 3:
        return points
    (ax, ay), (bx, by) = points[0], points[-1]
    length = math.hypot(bx - ax, by - ay) or 1
    far = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length if length > 1 else math.hypot(x - ax, y - ay) for x, y in points]
    i = max(range(len(points)), key=far.__getitem__)
    if far[i] <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[: i + 1], tolerance)[:-1] + simplify(points[i:], tolerance)


def main():
    wanted = {}
    for kind, tags in KINDS.items():
        for key, values in tags.items():
            wanted.setdefault(key, {}).update({v: kind for v in values})
    query = "".join(f'nwr["{k}"~"^({"|".join(v)})$"]["name"]{BOX};' for k, v in wanted.items())
    names = list(KINDS)
    places = set()
    for e in overpass(f"({query});out center tags qt;"):
        tags, at = e["tags"], e.get("center", e)
        kind = next(values[tags[key]] for key, values in wanted.items() if tags.get(key) in values)
        name = " ".join((tags.get("name:en") or tags["name"]).split())
        if name.isascii() or any(c.isascii() and c.isalpha() for c in name):
            places.add((*metres(at["lat"], at["lon"]), names.index(kind), name[:48]))
    coast = [simplify([metres(p["lat"], p["lon"]) for p in w["geometry"]]) for w in overpass(f'way["natural"="coastline"]{BOX};out geom;')]
    width, height = metres(SOUTH, EAST)
    result = {"width": width, "height": height, "kinds": names, "places": sorted(places), "coast": [c for c in coast if len(c) > 2]}
    path = Path(__file__).parent.parent / "public" / "data" / "places.json"
    path.write_text(json.dumps(result, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf8")
    print(f"{len(places)} places, {sum(map(len, coast))} coast points, {width} x {height} m, {path.stat().st_size / 1000:.0f} kB")


if __name__ == "__main__":
    main()
