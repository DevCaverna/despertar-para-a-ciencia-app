#!/bin/sh
set -eu

environment=$1
image=$2
port=$3
runtime_env=$4

case "$environment" in
  ''|*[!a-z0-9_-]*) echo 'invalid environment' >&2; exit 64 ;;
esac
case "$port" in
  ''|*[!0-9]*) echo 'invalid frontend port' >&2; exit 64 ;;
esac
[ "$port" -ge 1024 ] && [ "$port" -le 65535 ]

active="despertar-para-a-ciencia-web-$environment"
candidate="$active-candidate"
previous="$active-previous"
lock_dir="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
if [ "${DEPLOY_LOCK_HELD:-0}" != 1 ]; then
  exec flock --exclusive --wait 30 --close "$lock_dir/$active.lock" \
    env DEPLOY_LOCK_HELD=1 sh "$0" "$@"
fi

start() {
  name=$1
  shift
  timeout 45 podman run -d --name "$name" --read-only \
    --tmpfs /tmp:rw,noexec,nosuid,nodev --env-file "$runtime_env" "$@" "$image" >/dev/null
}

ready() {
  attempts=0
  while [ "$attempts" -lt 20 ]; do
    if timeout 3 podman exec "$1" wget -q -O /dev/null http://127.0.0.1:8080/healthz; then
      return 0
    fi
    if [ "$(podman inspect --format '{{.State.Running}}' "$1")" != true ]; then
      break
    fi
    attempts=$((attempts + 1))
    sleep 1
  done
  podman logs "$1" >&2 || true
  return 1
}

timeout 45 podman rm -f --ignore "$candidate" >/dev/null
trap 'timeout 45 podman rm -f --ignore "$candidate" >/dev/null || true' EXIT
start "$candidate"
ready "$candidate"
timeout 45 podman rm -f "$candidate" >/dev/null
trap - EXIT

if podman container exists "$active"; then
  timeout 45 podman rm -f --ignore "$previous" >/dev/null
  timeout 40 podman stop -t 20 "$active" >/dev/null
  if ! timeout 15 podman rename "$active" "$previous"; then
    timeout 30 podman start "$active" >/dev/null || true
    exit 1
  fi
fi

if ! start "$active" --restart unless-stopped -p "127.0.0.1:$port:8080" || ! ready "$active"; then
  timeout 45 podman rm -f --ignore "$active" >/dev/null
  if podman container exists "$previous"; then
    timeout 15 podman rename "$previous" "$active"
    timeout 30 podman start "$active" >/dev/null
    ready "$active"
  fi
  exit 1
fi
