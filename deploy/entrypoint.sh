#!/bin/sh
set -eu

: "${APP_CONFIG_B64:?missing runtime configuration}"
printf '%s' "$APP_CONFIG_B64" | base64 -d > /tmp/config.js
test -s /tmp/config.js

exec "$@"
