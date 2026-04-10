#!/usr/bin/env bash
set -euo pipefail

# ---------------------------------------------------------------------------
# status.sh — Check a project's current status with diagnostic details.
#
# Usage:
#   ./scripts/status.sh <project-name>
#
# On success: prints the full project JSON.
# On failure status (*FAILED* / *ROLLBACK*): adds a diagnostic summary
# section after the JSON output to help the deploy agent diagnose issues.
#
# Requires:
#   - PLATFORM_API env var (defaults to https://vibe.nubankdev.com/api)
#   - jq
# ---------------------------------------------------------------------------

PROJECT="${1:?Usage: status.sh <project-name>}"

if [ -z "${PLATFORM_API:-}" ]; then
  PLATFORM_API="https://vibe.nubankdev.com/api"
fi

RESPONSE=$(curl -s -w "\n%{http_code}" "${PLATFORM_API}/projects/${PROJECT}")
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" -lt 200 ] || [ "$HTTP_CODE" -ge 300 ]; then
  echo "Error: API returned HTTP ${HTTP_CODE}" >&2
  echo "$BODY" >&2
  exit 1
fi

echo "$BODY" | jq .

STATUS=$(echo "$BODY" | jq -r '.status // "UNKNOWN"')
case "$STATUS" in
  *FAILED*|*ROLLBACK*)
    echo ""
    echo "--- DIAGNOSTIC SUMMARY ---"
    echo "Status:  ${STATUS}"
    echo "Project: ${PROJECT}"
    echo "API:     ${PLATFORM_API}/projects/${PROJECT}"
    REASON=$(echo "$BODY" | jq -r '.statusReason // .error // .message // "No reason provided by API"')
    echo "Reason:  ${REASON}"
    echo ""
    echo "The stack is in a failed state. Common causes:"
    echo "  - Docker image crashes on startup (check container logs)"
    echo "  - Health check failing (GET / must return 200)"
    echo "  - Port mismatch (container must listen on PORT env var, default 80)"
    echo "  - Memory exceeded (default 1024 MB)"
    echo ""
    echo "Note: Container logs are not yet available via the Platform API."
    echo "When log support is added, use it to inspect startup errors."
    echo "--------------------------"
    ;;
esac
