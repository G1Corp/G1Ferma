#!/bin/sh
# Opens Ferma on this computer. Needs Python 3 (already on most Linux and Mac computers).
cd "$(dirname "$0")" || exit 1
echo "Ferma is running. Open this address in the browser:  http://localhost:8080"
echo "Press Ctrl+C here to stop."
python3 -m http.server 8080 --bind 127.0.0.1
