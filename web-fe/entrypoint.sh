#!/bin/sh
set -e

echo "Installing dependencies (bun install)..."
bun install

mkdir -p .nuxt

echo "Starting Nuxt dev server..."
exec "$@"
