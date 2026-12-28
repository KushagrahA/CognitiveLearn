#!/bin/sh
set -eu
cd "$(dirname "$0")"
set -a
. ./.env
set +a
. .venv/bin/activate
exec "$@"
