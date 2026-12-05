@echo off
rem Opens Ferma on this computer. Needs Python 3 from python.org.
cd /d "%~dp0"
echo Ferma is running. Open this address in the browser:  http://localhost:8080
echo Close this window to stop.
start "" http://localhost:8080
python -m http.server 8080 --bind 127.0.0.1
