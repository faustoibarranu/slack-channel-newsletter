#!/usr/bin/env bash
# Customize an AI Lab webapp template for a specific project.
# Replaces all occurrences of the template name with the project name across
# source files, and updates BASE_PATH / VITE_BASE_PATH to match.
#
# Usage:
#   customize.sh --project-dir <path> --project-name <name> [--description <desc>]
#
# Exit codes: 0 = success, 1 = error
set -uo pipefail

PROJECT_DIR=""
PROJECT_NAME=""
PROJECT_DESCRIPTION=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project-dir)   PROJECT_DIR="$2";   shift 2 ;;
    --project-name)  PROJECT_NAME="$2";  shift 2 ;;
    --description)   PROJECT_DESCRIPTION="$2"; shift 2 ;;
    *) echo "[ai-lab-customize] ERROR: Unknown option: $1" >&2; exit 1 ;;
  esac
done

log() { echo "[ai-lab-customize] $1"; }
err() { echo "[ai-lab-customize] ERROR: $1" >&2; }

[[ -z "$PROJECT_DIR" ]]  && err "Missing --project-dir"  && exit 1
[[ -z "$PROJECT_NAME" ]] && err "Missing --project-name" && exit 1
[[ ! -d "$PROJECT_DIR" ]] && err "Directory not found: $PROJECT_DIR" && exit 1

cd "$PROJECT_DIR" || exit 1

DESCRIPTION="${PROJECT_DESCRIPTION:-${PROJECT_NAME} webapp}"

# Read the original template name from package.json (used for global rename)
TEMPLATE_NAME=""
if [[ -f "package.json" ]] && command -v jq &>/dev/null; then
  TEMPLATE_NAME=$(jq -r '.name // empty' package.json 2>/dev/null || echo "")
fi

log "Customizing '$PROJECT_NAME' (template name: '${TEMPLATE_NAME:-unknown}')..."

# --- package.json ---
if [[ -f "package.json" ]]; then
  log "  package.json"
  TMP=$(mktemp)
  jq --arg n "$PROJECT_NAME" --arg d "$DESCRIPTION" \
    '.name = $n | .description = $d' package.json > "$TMP" && mv "$TMP" package.json
fi

# --- server/app.js: BASE_PATH ---
# Uses '#' as sed delimiter to avoid conflicts with '||' and '/' in the pattern.
# Matches only the path literal inside the fallback string, nothing else.
if [[ -f "server/app.js" ]]; then
  log "  server/app.js"
  sed -i.bak "s#process\.env\.BASE_PATH || '/[^']*'#process.env.BASE_PATH || '/${PROJECT_NAME}'#g" server/app.js
  rm -f server/app.js.bak
fi

# --- vite.config.ts: VITE_BASE_PATH ---
# Matches the string value assigned to VITE_BASE_PATH, single or double quotes.
if [[ -f "vite.config.ts" ]]; then
  log "  vite.config.ts"
  sed -i.bak "s#VITE_BASE_PATH: '[^']*'#VITE_BASE_PATH: '/${PROJECT_NAME}'#g" vite.config.ts
  rm -f vite.config.ts.bak
fi

# --- Global rename: replace TEMPLATE_NAME → PROJECT_NAME across all source files ---
# Uses '#' as sed delimiter. PROJECT_NAME is expected to be kebab-case (no '#' or regex chars).
if [[ -n "$TEMPLATE_NAME" ]] && [[ "$TEMPLATE_NAME" != "$PROJECT_NAME" ]]; then
  log "Renaming '$TEMPLATE_NAME' → '$PROJECT_NAME' across source files..."
  while IFS= read -r file; do
    log "  $file"
    sed -i.bak "s#${TEMPLATE_NAME}#${PROJECT_NAME}#g" "$file"
    rm -f "${file}.bak"
  done < <(
    find . -type f \
      \( -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.json" \
         -o -name "*.md" -o -name "*.html" -o -name "*.css" -o -name "*.env*" \) \
      ! -path "./node_modules/*" \
      ! -path "./.git/*" \
      ! -path "./.ai-lab/*" \
      -exec grep -l "${TEMPLATE_NAME}" {} \;
  )
fi

log "Done. All files customized for '$PROJECT_NAME'."
