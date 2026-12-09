#!/bin/sh
# Demo with the OpenStreetMap base: a local web server, as on a real site
cd "$(dirname "$0")"
(sleep 1; xdg-open http://localhost:8000/ 2>/dev/null || open http://localhost:8000/) &
python3 -m http.server 8000
