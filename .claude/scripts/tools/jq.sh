#!/usr/bin/env bash
# Check jq and install via Homebrew if missing.
# Exit 0 = ready, 1 = could not install (manual action required).
set -uo pipefail

SETUP_JSON=".ai-lab/setup.json"
TOOL_KEY="jq"

log()  { echo "[tools/jq] $1"; }
err()  { echo "[tools/jq] ERROR: $1" >&2; }

# Note: jq may not be installed yet, so write_status uses python3 as primary fallback.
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

if command -v jq &>/dev/null; then
  log "jq $(jq --version) — OK"
  exit 0
fi

log "jq not found. Installing via Homebrew..."

if command -v brew &>/dev/null; then
  brew install jq
  if command -v jq &>/dev/null; then
    log "jq $(jq --version) installed — OK"
    exit 0
  fi
fi

err "Could not install jq automatically."
err "Options:"
err "  via Homebrew: brew install jq"
err "  directly:     https://jqlang.github.io/jq/download/"
exit 1
