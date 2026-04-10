#!/usr/bin/env bash
# Check nucli (nu) — Nubank internal CLI.
# nucli cannot be installed automatically; it requires internal Nubank onboarding.
# This script is informational only: it reports status and updates if already installed.
# Exit 0 = present (and updated), 1 = not found (non-blocking for setup).
set -uo pipefail

SETUP_JSON=".ai-lab/setup.json"
TOOL_KEY="nucli"

log()  { echo "[tools/nucli] $1"; }
warn() { echo "[tools/nucli] WARN: $1" >&2; }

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

if ! command -v nu &>/dev/null; then
  warn "nucli (nu) not found."
  warn ""
  warn "nucli is an OPTIONAL Nubank internal tool."
  warn "  - Setup:  falls back to git clone, then to the bundled template."
  warn "  - Deploy: nucli is needed to start Docker (nu docker start/install)."
  warn ""
  warn "To install: follow Nubank's internal onboarding or ask your team."
  exit 1
fi

VERSION="$(nu --version 2>/dev/null | head -1 || echo 'unknown')"
log "nucli ${VERSION} found."

log "Checking for updates..."
if nu update &>/dev/null; then
  log "nucli is up to date — OK"
else
  warn "nu update failed (non-fatal). Continuing with current version."
fi

exit 0
