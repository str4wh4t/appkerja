#!/usr/bin/env bash
set -euo pipefail

# Rename the internal Kotlin/Android package & directory layout under mobile/
# without changing dynamic Opsi-A app branding (APP_SLUG, APP_NAME, SENTRY_DSN).
#
# Usage:
#   ./mobile/scripts/rename-package.sh [new_package] [old_package]
#
# Examples:
#   ./mobile/scripts/rename-package.sh id.app.mobile
#   ./mobile/scripts/rename-package.sh id.bursakerja.mobile id.app.mobile

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

NEW_PKG="${1:-id.app.mobile}"
OLD_PKG="${2:-}"

if [[ -z "$OLD_PKG" ]]; then
  if [[ -f "$MOBILE_DIR/androidApp/build.gradle.kts" ]]; then
    OLD_PKG="$(sed -n 's/^[[:space:]]*namespace[[:space:]]*=[[:space:]]*"\([^"]*\)".*/\1/p' "$MOBILE_DIR/androidApp/build.gradle.kts" | head -n 1)"
  fi
  if [[ -z "$OLD_PKG" ]]; then
    OLD_PKG="id.blackpearl.mobile"
  fi
fi

PKG_REGEX='^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$'
if [[ ! "$NEW_PKG" =~ $PKG_REGEX ]]; then
  echo "Error: invalid new package name '$NEW_PKG' (expected e.g. id.app.mobile)" >&2
  exit 1
fi
if [[ ! "$OLD_PKG" =~ $PKG_REGEX ]]; then
  echo "Error: invalid old package name '$OLD_PKG'" >&2
  exit 1
fi

if [[ "$NEW_PKG" == "$OLD_PKG" ]]; then
  echo "Package is already '$NEW_PKG'. Nothing to do."
  exit 0
fi

OLD_PATH="$(printf '%s' "$OLD_PKG" | tr '.' '/')"
NEW_PATH="$(printf '%s' "$NEW_PKG" | tr '.' '/')"

echo "Renaming mobile package: $OLD_PKG -> $NEW_PKG"

# 1. Move Kotlin source directories across shared and androidApp source sets.
while IFS= read -r -d '' src_dir; do
  if [[ -d "$src_dir/$OLD_PATH" ]]; then
    target_parent="$(dirname "$src_dir/$NEW_PATH")"
    mkdir -p "$target_parent"
    if [[ -d "$src_dir/$NEW_PATH" ]]; then
      echo "Error: target directory already exists: $src_dir/$NEW_PATH" >&2
      exit 1
    fi
    mv "$src_dir/$OLD_PATH" "$src_dir/$NEW_PATH"
    # Clean up empty parent directories left behind inside kotlin/
    old_parent="$(dirname "$src_dir/$OLD_PATH")"
    while [[ "$old_parent" != "$src_dir" && "$old_parent" != "/" ]]; do
      rmdir "$old_parent" 2>/dev/null || break
      old_parent="$(dirname "$old_parent")"
    done
    echo "  Moved: ${src_dir#"$MOBILE_DIR/"} ($OLD_PATH -> $NEW_PATH)"
  fi
done < <(find "$MOBILE_DIR/shared/src" "$MOBILE_DIR/androidApp/src" -type d -name kotlin -print0 2>/dev/null)

# 2. Replace package/namespace/import references in source, Gradle, XML, Swift, and README files.
UPDATED_COUNT=0
while IFS= read -r -d '' file; do
  if grep -qF "$OLD_PKG" "$file"; then
    OLD_PKG_ENV="$OLD_PKG" NEW_PKG_ENV="$NEW_PKG" perl -0777 -i -pe 's/\Q$ENV{OLD_PKG_ENV}\E/$ENV{NEW_PKG_ENV}/g' "$file"
    UPDATED_COUNT=$((UPDATED_COUNT + 1))
  fi
done < <(find "$MOBILE_DIR" \
  \( -path "$MOBILE_DIR/build" -o -path "$MOBILE_DIR/.gradle" -o -path "$MOBILE_DIR/.kotlin" -o -path "$MOBILE_DIR/shared/build" -o -path "$MOBILE_DIR/androidApp/build" \) -prune \
  -o -type f \( -name "*.kt" -o -name "*.kts" -o -name "*.xml" -o -name "*.swift" -o -name "README.md" \) -print0)

echo "Updated $UPDATED_COUNT file(s)."
echo "Done. Next, clean and verify:"
echo "  cd \"$MOBILE_DIR\" && ./gradlew clean :shared:testDebugUnitTest :shared:iosSimulatorArm64Test"
