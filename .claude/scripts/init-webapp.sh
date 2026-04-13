#!/usr/bin/env bash
# Wrapper: validate and prepare the AI Lab webapp template (Webapp Kit).
set -euo pipefail
COMMON="$(dirname "$0")/init-from-template.sh"
if [[ ! -x "$COMMON" ]] && [[ -f "$COMMON" ]]; then
  chmod +x "$COMMON" || true
fi
if [[ ! -f "$COMMON" ]]; then
  echo "[ai-lab-init] ERROR: init-from-template.sh not found at $COMMON" >&2
  exit 2
fi
exec bash "$COMMON" "$@"
