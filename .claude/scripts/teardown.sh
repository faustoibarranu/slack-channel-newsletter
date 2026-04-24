#!/usr/bin/env bash
set -euo pipefail

# ---------------------------------------------------------------------------
# teardown.sh — Delete a project's infrastructure.
#
# Usage:
#   ./scripts/teardown.sh <project-name>
#
# Requires:
#   - PLATFORM_API env var
# ---------------------------------------------------------------------------

PROJECT="${1:?Usage: teardown.sh <project-name>}"

if [ -z "${PLATFORM_API:-}" ]; then
  PLATFORM_API="https://vibe.nubankdev.com/api"
fi

echo ""
echo "==> Tearing down '${PROJECT}'..."
RESULT=$(curl -sf -X POST "${PLATFORM_API}/projects/${PROJECT}" \
  -H "Content-Type: application/json" \
  -d '{"action":"teardown"}')

STATUS=$(echo "$RESULT" | jq -r '.status')
echo "    Status: ${STATUS}"
echo ""
echo "Stack deletion in progress. It takes ~2 minutes to fully remove."
echo "Check: curl -s ${PLATFORM_API}/projects/${PROJECT} | jq .status"
echo ""
