#!/bin/sh
set -e

echo "Installing dependencies (bun install)..."
bun install

echo "Starting Astro dev server..."
exec "$@"
