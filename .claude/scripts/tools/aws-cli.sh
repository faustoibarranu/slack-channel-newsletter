#!/usr/bin/env bash
# Check AWS CLI and install via Homebrew if missing.
# AWS CLI is mandatory — required for DynamoDB Local table creation and AWS operations.
# Exit 0 = ready, 1 = could not install (manual action required).
set -uo pipefail

SETUP_JSON=".ai-lab/setup.json"
TOOL_KEY="aws-cli"

log()  { echo "[tools/aws-cli] $1"; }
warn() { echo "[tools/aws-cli] WARN: $1" >&2; }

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

if command -v aws &>/dev/null; then
  log "AWS CLI $(aws --version 2>&1 | grep -oE 'aws-cli/[0-9.]+' | head -1) — OK"
  exit 0
fi

warn "AWS CLI not found."

# Try Homebrew
if command -v brew &>/dev/null; then
  log "Installing AWS CLI via Homebrew..."
  brew install awscli
  if command -v aws &>/dev/null; then
    log "AWS CLI $(aws --version 2>&1 | grep -oE 'aws-cli/[0-9.]+' | head -1) installed — OK"
    exit 0
  fi
fi

warn "Could not install AWS CLI automatically."
warn ""
warn "AWS CLI is required for AI Lab."
warn ""
warn "To install:"
warn "  Homebrew: brew install awscli"
warn "  Official: https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html"
exit 1
