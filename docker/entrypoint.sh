#!/bin/sh
set -eu
cd /app
mkdir -p "$(dirname "${DB_PATH:-/app/data/sms-bridge.db}")"

# Schema and the first profile are shared by the API, workers, and pulse.
flock /app/data/.init.lock /app/docker/init-db.sh
exec "$@"
