"""One-file demo (dist/ground_motion_demo.html): data, image, styles and script inlined.
Opens straight from disk; the base map then comes from Esri,
because OpenStreetMap's (and CARTO's) tile servers refuse pages opened from a file.
For the OpenStreetMap base, run run_demo.bat / run_demo.sh instead."""
import base64, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
objs = []
for o in json.loads((ROOT / "data/index.json").read_text(encoding="utf-8")):
    d = ROOT / "data" / o["path"]
    meta = json.loads((d / "meta.json").read_text(encoding="utf-8"))
    img = "data:image/webp;base64," + base64.b64encode((d / meta["sentinel2"]["file"]).read_bytes()).decode()
    objs.append({"meta": meta, "points": json.loads((d / "points.json").read_text()), "imageUrl": img})
css = (ROOT / "src/ground-motion-map.css").read_text(encoding="utf-8")
js = (ROOT / "src/ground-motion-map.js").read_text(encoding="utf-8")
data = json.dumps(objs, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = f"""<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Смещения грунта — демо</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body{{margin:0;height:100%}}#map{{position:absolute;inset:0}}
{css}</style></head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>{js}</script>
<script>GroundMotionMap.mount(document.getElementById('map'), {{ objects: {data} }});</script>
</body></html>"""
out = ROOT / "dist/ground_motion_demo.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(out, round(out.stat().st_size / 1e6, 1), "MB")
