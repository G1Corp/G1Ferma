#!/bin/sh
# Ferma Market demo: serves this folder on http://localhost:8090 (location works on localhost).
cd "$(dirname "$0")" && echo "Open http://localhost:8090" && python3 -m http.server 8090
