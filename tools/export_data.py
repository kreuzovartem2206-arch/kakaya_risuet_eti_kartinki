"""Export ready ground-motion results into the demo's data folder.

Reads the point data embedded in the dashboard map.html files of the
alrosa-winter-insar project and the Sentinel-2 crops made for them.
No processing is redone: values are copied as they are.

    python tools/export_data.py --insar-repo ../alrosa-winter-insar
"""
import argparse, json, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OBJECTS = [
    ("yubileyny", "Юбилейный", "examples/yubileyny-dashboard/map.html", "yub"),
    ("udachny", "Удачный", "examples/udachny-2017-2026/dashboard/map.html", "uda"),
]
CLASSES = {1: "стабильно", 2: "сезонные колебания", 3: "устойчивое смещение", 4: "ускоряется"}


def embedded(path):
    s = Path(path).read_text(encoding="utf-8")
    i = s.index("=", s.index("const D")) + 1
    return json.JSONDecoder().raw_decode(s[i:].lstrip())[0]


def r(x, n):
    return None if x is None else round(x, n)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--insar-repo", required=True)
    a = ap.parse_args()
    repo = Path(a.insar_repo)
    index = []
    for key, name, dash, s2 in OBJECTS:
        d = embedded(repo / dash)
        out = ROOT / "data" / key
        out.mkdir(parents=True, exist_ok=True)
        s2meta = json.loads((repo / "tools/osm_map" / f"{s2}_s2.json").read_text())
        shutil.copy(repo / "tools/osm_map" / f"{s2}_s2.webp", out / "sentinel2.webp")
        at, sd = d["attrs"], d["std"]
        # one row per point: lat, lon, velocity, velocity std, class, temporal coherence, series (mm)
        cols = ["lat", "lon", "v", "v_std", "cls", "coh", "series"]
        rows = [[r(d["lat"][i], 5), r(d["lon"][i], 5), r(at["mean_velocity"][i], 1), r(sd["mean_velocity"][i], 1),
                 d["cls"][i], r(at["temporal_coherence"][i], 2), [r(v, 1) for v in (d["series"][i] or [])]]
                for i in range(len(d["lat"]))]
        meta = {"key": key, "name": name, "title": d["header"]["title"], "dates": d["dates"],
                "units": {"v": "мм/год", "series": "мм"}, "sign": "положительно — к спутнику, отрицательно — от спутника",
                "classes": CLASSES, "columns": cols, "count": len(rows),
                "sentinel2": {"file": "sentinel2.webp", "date": s2meta["date"], "scene": s2meta["scene"],
                              "bounds": s2meta["bounds"]}}
        (out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        (out / "points.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        index.append({"key": key, "name": name, "path": f"{key}/"})
        print(key, len(rows), "points")
    (ROOT / "data" / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
