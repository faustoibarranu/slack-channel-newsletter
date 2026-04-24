#!/usr/bin/env bash
# Check git and install via Xcode Command Line Tools or Homebrew if missing.
# git is optional — setup falls back to the bundled template if unavailable.
# Exit 0 = ready, 1 = not found (non-blocking for setup).
set -uo pipefail

SETUP_JSON=".ai-lab/setup.json"
TOOL_KEY="git"

log()  { echo "[tools/git] $1"; }
warn() { echo "[tools/git] WARN: $1" >&2; }

write_status() {
  local val; [[ $? -eq 0 ]] && val="true" || val="false"
  mkdir -p .ai-lab
  [[ -f "$SETUP_JSON" ]] || echo '{}' > "$SETUP_JSON"
  if command -v jq &>/dev/null; then
    local tmp; tmp=$(mktemp)
    jq --arg k "$TOOL_KEY" --argjson v "$val" '.[$k] = $v' "$SETUP_JSON" > "$tmp" && mv "$tmp" "$SETUP_JSON"
  elif command -v python3 &>/dev/null; then
    python3 - "$SETUP_JSON" "$TOOL_KEY" "$val" <<'PYEOF'
import json, sys
path, key, val = sys.argv[1], sys.argv[2], sys.argv[3] == "true"
with open(path) as f: d = json.load(f)
d[key] = val
with open(path, "w") as f: json.dump(d, f, indent=2)
PYEOF
  fi
}
trap write_status EXIT

# --- Main ---

if command -v git &>/dev/null; then
  log "git $(git --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1) — OK"
  exit 0
fi

warn "git not found."

# Try Homebrew
if command -v brew &>/dev/null; then
  log "Installing git via Homebrew..."
  brew install git
  if command -v git &>/dev/null; then
    log "git $(git --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1) installed — OK"
    exit 0
  fi
fi

warn "Could not install git automatically."
warn ""
warn "git is OPTIONAL for AI Lab:"
warn "  - Setup falls back to the bundled template if git is unavailable."
warn "  - Local git history is initialized only if git is present."
warn ""
warn "To install:"
warn "  macOS (Xcode tools): xcode-select --install"
warn "  Homebrew:            brew install git"
exit 1
