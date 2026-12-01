#!/usr/bin/env bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js is required. Install the LTS version from https://nodejs.org and run this again."; read -n1 -r -p "Press any key..."; exit 1; }
[ -d node_modules ] || npm install --omit=dev
( sleep 2; (command -v open >/dev/null && open http://localhost:3000) || (command -v xdg-open >/dev/null && xdg-open http://localhost:3000) ) >/dev/null 2>&1 &
node server.js
