#!/bin/zsh
# Private Mac demo only. Reuse healthy local processes and leave the pilot alone.
set -eu
umask 077
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
export OLLAMA_HOST=127.0.0.1:11434
mkdir -p private
typeset -a children
children=()
cleanup() {
  for child in "${children[@]}"; do
    kill "$child" 2>/dev/null || true
  done
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
fail() { print -u2 "CognitiveLearn — $1"; exit 1; }
for bin in node docker ollama; do
  command -v "$bin" >/dev/null || fail "Missing $bin. See docs/MAC-DEMO.md."
done
[[ -f api/.env && -x api/.venv/bin/python && -x web/node_modules/.bin/vite ]] || fail "Finish the local installation in docs/MAC-DEMO.md."
api/local.sh python -c 'import store,sys; sys.exit(0 if not store.PILOT and store.MODE=="docker" and store.db.url.host=="127.0.0.1" and store.db.url.database=="cognitive" else 1)' 2>/dev/null || fail "Use the local Docker practice configuration in api/.env."
local_service() {
  local port="$1" dir="$2" p
  for p in $(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null); do
    lsof -a -p "$p" -d cwd -Fn | grep -Fxq "n$PWD/$dir" || fail "Port $port is in use by another project."
    lsof -nP -a -p "$p" -iTCP:"$port" -sTCP:LISTEN -Fn | grep -Fxq "n127.0.0.1:$port" || fail "Expected a private listener on port $port."
    return 0
  done
  return 1
}
worker_running() {
  local proc
  for proc in $(pgrep -f "^python $1\.py$" 2>/dev/null); do
    if lsof -a -p "$proc" -d cwd -Fn | grep -Fxq "n$PWD/api"; then return 0; fi
  done
  return 1
}
print "Checking Docker, local models and the practice bank…"
if ! docker info >/dev/null 2>&1; then
  open -a Docker
  for n in {1..60}; do docker info >/dev/null 2>&1 && break; sleep 2; done
fi
docker info >/dev/null 2>&1 || fail "Docker Desktop is unavailable."
api/local.sh python -c 'import sandbox; sandbox.require_local_engine(); sandbox.images()' >private/demo-engine.log 2>&1 || fail "Check the local runner images in docs/DSA-DEMO.md."
docker compose --env-file api/.env up -d --no-recreate db >private/demo-db.log 2>&1 || fail "Could not start local practice database."
for n in {1..30}; do
  docker compose --env-file api/.env exec -T db pg_isready -U cl -d cognitive >/dev/null 2>&1 && break
  sleep 1
done
if ! ollama list >/dev/null 2>&1; then
  ollama serve >private/demo-ollama.log 2>&1 &
  children+=($!)
  for n in {1..20}; do ollama list >/dev/null 2>&1 && break; sleep 1; done
fi
ollama list | grep -q 'qwen3:4b-instruct-2507-q4_K_M' || print 'Qwen3 is unavailable. Guided questions will still work.'
[[ -x private/voice-venv/bin/python && -f private/voice/model.onnx ]] || print 'Speech models unavailable. You can type answers.'
api/.venv/bin/python web/open/build.py >private/demo-build.log 2>&1 || fail "Build failed. See private/demo-build.log."
for job in worker learning; do
  if ! worker_running "$job"; then
    api/local.sh python "$job.py" >"private/demo-$job.log" 2>&1 &
    children+=($!)
  fi
done
if ! local_service 8126 api; then
  api/local.sh uvicorn main:app --host 127.0.0.1 --port 8126 --no-access-log >private/demo-api.log 2>&1 &
  children+=($!)
fi
if ! local_service 5186 web; then
  (cd web && exec node node_modules/vite/bin/vite.js) >private/demo-web.log 2>&1 &
  children+=($!)
fi
print "Waiting for the C++ isolation checks…"
url=http://127.0.0.1:5186/lab/
ready() {
  curl --max-time 3 -fsS http://127.0.0.1:8126/api/ready 2>/dev/null | grep -q '"mode":"docker"' &&
  curl --max-time 3 -fsS -H 'Origin: http://127.0.0.1:5186' -H 'X-CL-Demo: 1' -H 'Content-Type: application/json' -d '{"id":"A04","op":"context"}' "${url}interview" 2>/dev/null | grep -q 'Two Sum'
}
for n in {1..130}; do ready && break; sleep 1; done
ready || fail "Check private/demo-*.log. Grading cannot start without verified isolation."
curl -fsS --max-time 4 "$url" | grep -F 'CognitiveLearn' >/dev/null || fail "The roadmap could not load."
for file in ui.woff2 display-normal.woff2 display-italic.woff2 northern-lake.png pcm.js; do
  curl -fsS --max-time 4 -o /dev/null "$url$file" || fail "Rebuild the local lab. Missing $file."
done
curl --max-time 5 -fsS -H 'Origin: http://127.0.0.1:5186' -H 'X-CL-Demo: 1' -H 'Content-Type: application/json' -d '{}' "${url}status" | api/.venv/bin/python -c 'import sys,json
data=json.load(sys.stdin)
for k,label in [("runner","Docker runner"),("interviewer","Qwen3"),("hints","Qwen2.5"),("speech","Speech files")]:
 print(label, "available" if data.get(k) else "unavailable")' || fail "Could not verify the local tools."
print "Private lab ready at $url"
if [[ "${1:-}" != '--no-open' ]]; then open -a 'Google Chrome' "$url" || open "$url"; fi
if (( ${#children} )); then
  print 'Keep this terminal open during the presentation. Press Ctrl+C here to stop the services started by this launcher.'
  wait
fi
