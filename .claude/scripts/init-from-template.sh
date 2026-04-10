#!/usr/bin/env bash
# Clone an AI Lab template and run npm install. Non-interactive.
# Configure via env AI_LAB_TEMPLATE_REPO, or --template-repo.
# Webapp Kit (.ai-lab/state.json, Node >= 20)
# Clone strategy: nu proj clone → git clone
# Exit codes: 0 = success, 1 = setup needed, 2 = error
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TEMPLATE_REPO="${AI_LAB_TEMPLATE_REPO}"
PROJECT_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project-dir)   PROJECT_DIR="$2"; shift 2 ;;
    --template-repo) TEMPLATE_REPO="$2"; shift 2 ;;
    *)               echo "[ai-lab-init] Unknown option: $1" >&2; exit 2 ;;
  esac
done

log() { echo "[ai-lab-init] $1"; }
err() { echo "[ai-lab-init] ERROR: $1" >&2; }

if [[ -z "$PROJECT_DIR" ]]; then
  err "Missing --project-dir <path>"
  exit 2
fi

# --- Template detection: skip clone if a clean template is already present ---
STATE_FILE="$PROJECT_DIR/.ai-lab/state.json"
if [[ -f "$STATE_FILE" ]]; then
  IS_TEMPLATE=$(jq -r '.template // false' "$STATE_FILE" 2>/dev/null || echo "false")
  if [[ "$IS_TEMPLATE" == "true" ]]; then
    log "Clean template detected at $PROJECT_DIR — skipping clone."
    if ! bash "$SCRIPT_DIR/tools/node.sh"; then
      err "SETUP_NEEDED: Node.js >= 20 required. Run scripts/tools/node.sh for details."
      exit 1
    fi
    cd "$PROJECT_DIR" || exit 2
    log "Running npm install..."
    if ! npm install 2>&1; then
      err "npm install failed."
      exit 2
    fi
    TMP=$(mktemp)
    jq '.template = false | .setup.templateCloned = true' "$STATE_FILE" > "$TMP" && mv "$TMP" "$STATE_FILE"
    RESOLVED_DIR="$(pwd)"
    log "Done. Template ready."
    echo "[ai-lab-init] PROJECT_PATH=${RESOLVED_DIR}"
    exit 0
  fi
fi

# Allow directories that only contain .ai-lab/ (created by the planner)
if [[ -d "$PROJECT_DIR" ]]; then
  NON_AILAB_FILES=$(find "$PROJECT_DIR" -maxdepth 1 -not -name '.ai-lab' -not -name '.' | head -1)
  if [[ -n "$NON_AILAB_FILES" ]]; then
    err "Directory exists and is non-empty: $PROJECT_DIR"
    exit 2
  fi
fi

if ! bash "$SCRIPT_DIR/tools/node.sh"; then
  err "SETUP_NEEDED: Node.js >= 20 required. Run scripts/tools/node.sh for details."
  exit 1
fi

# --- Preserve .ai-lab/ across clone (planner may have created state.json + design.md) ---
AI_LAB_BACKUP=""
if [[ -d "$PROJECT_DIR/.ai-lab" ]]; then
  AI_LAB_BACKUP=$(mktemp -d)
  cp -a "$PROJECT_DIR/.ai-lab/." "$AI_LAB_BACKUP/"
  log "Backed up existing .ai-lab/ before cloning."
fi

# --- Clone template ---
CLONED=false

# Method 1: nucli (nu proj clone)
if command -v nu &>/dev/null; then
  NU_HOME="${NU_HOME:-$HOME/dev/nu}"
  CLONED_PATH="$NU_HOME/$TEMPLATE_REPO"

  if [[ -d "$CLONED_PATH/.git" ]]; then
    log "Template already cloned — pulling latest from main..."
    if git -C "$CLONED_PATH" pull origin main 2>/dev/null; then
      log "Template updated successfully."
    else
      log "git pull failed, using existing clone as-is..."
    fi
    mkdir -p "$PROJECT_DIR"
    cp -a "$CLONED_PATH"/. "$PROJECT_DIR"/
    CLONED=true
  else
    log "Cloning template via nucli: nu proj clone $TEMPLATE_REPO..."
    if nu proj clone "$TEMPLATE_REPO"; then
      [[ ! -d "$CLONED_PATH" ]] && CLONED_PATH="$TEMPLATE_REPO"
      if [[ -d "$CLONED_PATH" ]]; then
        mkdir -p "$PROJECT_DIR"
        cp -a "$CLONED_PATH"/. "$PROJECT_DIR"/
        CLONED=true
      fi
    else
      log "nu proj clone failed, trying next method..."
    fi
  fi
fi

# Method 2: git clone
if [[ "$CLONED" == false ]]; then
  if command -v git &>/dev/null; then
    log "Trying git clone..."
    mkdir -p "$PROJECT_DIR"
    if git clone "https://github.com/nubank/${TEMPLATE_REPO}.git" "$PROJECT_DIR" 2>/dev/null; then
      CLONED=true
    else
      log "git clone failed."
      rm -rf "$PROJECT_DIR"
    fi
  else
    log "git not available."
  fi
fi

if [[ "$CLONED" == false ]]; then
  err "Could not clone template via nucli or git."
  err "Please download the template manually from the AI Lab repository,"
  err "open it in Cursor, and re-run setup from there."
  exit 2
fi

cd "$PROJECT_DIR" || exit 2

rm -rf .git

# --- Restore .ai-lab/ backup (merge over any template defaults) ---
if [[ -n "$AI_LAB_BACKUP" ]] && [[ -d "$AI_LAB_BACKUP" ]]; then
  mkdir -p .ai-lab
  cp -a "$AI_LAB_BACKUP/." .ai-lab/
  rm -rf "$AI_LAB_BACKUP"
  log "Restored .ai-lab/ (state.json, design.md, etc.)."
fi

# --- npm install ---
# The template's .npmrc pins registry=https://registry.npmjs.org/ so npm
# always uses the public registry regardless of the user's global config.
# All template dependencies are public npm packages — no private auth needed.
log "Running npm install..."
if ! npm install 2>&1; then
  err "npm install failed."
  exit 2
fi

# Create unified .ai-lab/state.json
mkdir -p .ai-lab
if [[ ! -f ".ai-lab/state.json" ]]; then
  cat > .ai-lab/state.json << 'STATE'
{
  "$schema": "ai-lab-state-v1",
  "version": 1,
  "project": {
    "name": null,
    "description": null,
    "userIntent": null,
    "preferredLanguage": null
  },
  "platform": "webapp",
  "planning": {
    "completed": true,
    "audience": null,
    "needsRealtime": false,
    "needsAuth": false,
    "additionalNotes": null
  },
  "techDefinition": {
    "completed": true,
    "platform": "webapp",
    "rationale": "Direct template clone"
  },
  "setup": {
    "completed": false,
    "initialized": false,
    "environmentReady": false,
    "templateCloned": true
  },
  "webapp": {
    "projectName": null,
    "needsRealtime": false,
    "needsAuth": false,
    "deployed": false,
    "deployUrl": null
  },
  "flow": {
    "currentPhase": "setup",
    "completedPhases": ["planning", "techDefinition"],
    "lastSubagent": null
  }
}
STATE
  log "Created .ai-lab/state.json (platform: webapp)"
fi

RESOLVED_DIR="$(cd "$PROJECT_DIR" && pwd)"
log "Done. Template cloned and dependencies installed."
echo "[ai-lab-init] PROJECT_PATH=${RESOLVED_DIR}"
