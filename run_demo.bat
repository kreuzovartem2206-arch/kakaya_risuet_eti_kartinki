@echo off
rem Demo with the OpenStreetMap base: a local web server, as on a real site
cd /d "%~dp0"
start "" http://localhost:8000/
python -m http.server 8000
