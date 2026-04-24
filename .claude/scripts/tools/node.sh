#!/usr/bin/env bash
# Check Node.js >= 20.11 and install via nvm if missing or too old.
# Exit 0 = ready, 1 = could not install (manual action required).
set -uo pipefail

REQUIRED_MAJOR=20
REQUIRED_MINOR=11
REQUIRED_VERSION="${REQUIRED_MAJOR}.${REQUIRED_MINOR}"

SETUP_JSON=".ai-lab/setup.json"
TOOL_KEY="node"

log()  { echo "[tools/node] $1"; }
err()  { echo "[tools/node] ERROR: $1" >&2; }
warn() { echo "[tools/node] WARN: $1" >&2; }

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

load_nvm() {
  if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
    # shellcheck source=/dev/null
    source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
    return 0
  fi
  return 1
}

check_node() {
  if ! command -v node &>/dev/null; then
    return 1
  fi
  local major minor
  major=$(node --version | sed 's/v//' | cut -d. -f1)
  minor=$(node --version | sed 's/v//' | cut -d. -f2)
  if [[ "$major" -lt "$REQUIRED_MAJOR" ]] || \
     [[ "$major" -eq "$REQUIRED_MAJOR" && "$minor" -lt "$REQUIRED_MINOR" ]]; then
    warn "Node.js $(node --version) found but >= v${REQUIRED_VERSION} is required."
    return 2
  fi
  log "Node.js $(node --version) — OK"
  return 0
}

install_via_nvm() {
  load_nvm || return 1
  if ! command -v nvm &>/dev/null; then
    return 1
  fi
  log "Installing Node.js ${REQUIRED_VERSION} via nvm..."
  nvm install "${REQUIRED_VERSION}" && nvm use "${REQUIRED_VERSION}"
}

# --- Main ---

check_node && exit 0

# Node missing or too old — try nvm install
if load_nvm && command -v nvm &>/dev/null; then
  install_via_nvm
  check_node && exit 0
fi

err "Could not install Node.js automatically."
err "Options:"
err "  via nvm:  https://github.com/nvm-sh/nvm  then: nvm install ${REQUIRED_VERSION}"
err "  directly: https://nodejs.org (download v${REQUIRED_VERSION} or later)"
exit 1
