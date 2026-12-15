#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
mkdir -p assets
for name in gsap ScrollTrigger; do
  path="assets/$name.min.js"
  if [ ! -s "$path" ]; then
    curl --connect-timeout 6 --max-time 25 -fsSL "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/$name.min.js" -o "$path.part" &&
    grep -q '3.13.0' "$path.part" && mv "$path.part" "$path" || echo "Could not fetch $name. The preview will use the static layout."
  fi
done
echo 'Open http://127.0.0.1:8731/ once ready. Press Ctrl+C to stop.'
python3 -m http.server 8731 --bind 127.0.0.1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
until [ -f index.html ] && [ -f tools/check.cjs ] && [ -f app.js ]; do sleep 2; done
sleep 1
kill -0 "$server"
node tools/check.cjs || echo 'Capture could not finish. The preview is still available.'
wait "$server"
