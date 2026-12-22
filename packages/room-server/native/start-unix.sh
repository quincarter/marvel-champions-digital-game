#!/bin/sh
# Starts the room server with the Node runtime beside this file. What follows its name goes to the server: reset-admin.
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd) || exit 1
case "$(uname -m)" in
  arm64 | aarch64) node="$here/runtime/node-arm64" ;;
  x86_64 | amd64) node="$here/runtime/node-x64" ;;
  *)
    echo "This download has no runtime for $(uname -m). Use the Docker image, or Node 24.7 or later with room-server.mjs." >&2
    exit 1
    ;;
esac
# Set for another program, it could stop this one from starting.
unset NODE_OPTIONS
exec "$node" "$here/room-server.mjs" "$@"
