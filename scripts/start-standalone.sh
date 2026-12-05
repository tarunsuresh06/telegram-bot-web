#!/bin/sh
# Runs the standalone build the way the Docker image does: the standalone server
# only serves static files that sit next to it.
set -eu
cd "$(dirname "$0")/.."
rm -rf .next/standalone/.next/static .next/standalone/public
cp -r .next/static .next/standalone/.next/static
if [ -d public ]; then cp -r public .next/standalone/public; fi
exec node .next/standalone/server.js
