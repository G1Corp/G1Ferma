@echo off
rem Ferma Market (customer template): serves this folder on http://localhost:8090
cd /d "%~dp0"
echo Open http://localhost:8090
python -m http.server 8090
