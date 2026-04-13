#!/usr/bin/env bash
# Validate and prepare an AI Lab template that is already open in the workspace.
# The user MUST have the template open — this script does NOT clone anything.
# Exit codes: 0 = success, 1 = setup needed (prerequisite missing), 2 = error (not a valid template)
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

PROJECT_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project-dir)   PROJECT_DIR="$2"; shift 2 ;;
    *)               echo "[ai-lab-init] Unknown option: $1" >&2; exit 2 ;;
  esac
done

log() { echo "[ai-lab-init] $1"; }
err() { echo "[ai-lab-init] ERROR: $1" >&2; }

if [[ -z "$PROJECT_DIR" ]]; then
  err "Missing --project-dir <path>"
  exit 2
fi

# --- Validate template ---
STATE_FILE="$PROJECT_DIR/.ai-lab/state.json"

if [[ ! -f "$STATE_FILE" ]]; then
  err "NOT_A_TEMPLATE: .ai-lab/state.json not found at $PROJECT_DIR"
  err "This is not a valid AI Lab project."
  err "Please visit https://backoffice.ist.nubank.world/ai-lab-platform/ for help or to download a compatible project."
  exit 2
fi

IS_TEMPLATE=$(jq -r '.template // false' "$STATE_FILE" 2>/dev/null || echo "false")

if [[ "$IS_TEMPLATE" != "true" ]]; then
  err "NOT_A_FRESH_TEMPLATE: .ai-lab/state.json exists but template flag is not set."
  err "This project may already be initialized."
  exit 2
fi

log "Clean template detected at $PROJECT_DIR"

# --- Check Node.js ---
if ! bash "$SCRIPT_DIR/tools/node.sh"; then
  err "SETUP_NEEDED: Node.js >= 20 required. Run scripts/tools/node.sh for details."
  exit 1
fi

# --- Install dependencies ---
cd "$PROJECT_DIR" || exit 2
log "Running npm install..."
if ! npm install 2>&1; then
  err "npm install failed."
  exit 2
fi

# --- Update state: mark template as initialized ---
TMP=$(mktemp)
jq '.template = false | .setup.templateCloned = true' "$STATE_FILE" > "$TMP" && mv "$TMP" "$STATE_FILE"

RESOLVED_DIR="$(pwd)"
log "Done. Template ready."
echo "[ai-lab-init] PROJECT_PATH=${RESOLVED_DIR}"
