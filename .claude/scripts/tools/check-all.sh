#!/usr/bin/env bash
# Check (and auto-install) all tools required for AI Lab Webapp Kit.
# Mandatory tools must be present to proceed; optional tools degrade gracefully.
# Exit 0 = all mandatory tools ready, 1 = one or more mandatory tools missing.
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

PASS=0
FAIL=0
OPTIONAL_MISSING=0

run() {
  local label="$1"
  local script="$2"
  local required="${3:-true}"

  echo ""
  echo "--- ${label} ---"
  if bash "${SCRIPT_DIR}/${script}"; then
    PASS=$((PASS + 1))
  else
    if [[ "$required" == "true" ]]; then
      FAIL=$((FAIL + 1))
    else
      OPTIONAL_MISSING=$((OPTIONAL_MISSING + 1))
    fi
  fi
}

echo ""
echo "============================================"
echo "  AI Lab — Tool Check"
echo "============================================"

# Mandatory
run "Node.js (>= 20)"  "node.sh"
run "Docker"           "docker.sh"
run "jq"               "jq.sh"
run "AWS CLI"          "aws-cli.sh"

# Optional
echo ""
echo "============================================"
echo "  Optional tools"
echo "============================================"
run "nucli (nu)"  "nucli.sh"   false
run "git"         "git.sh"     false

# Summary
echo ""
echo "============================================"
echo "  Summary"
echo "============================================"
echo "  Required:  ${PASS} ready / ${FAIL} missing"
echo "  Optional:  ${OPTIONAL_MISSING} missing (non-blocking)"
echo ""

if [[ "$FAIL" -gt 0 ]]; then
  echo "Fix the errors above before continuing with AI Lab setup."
  exit 1
fi

echo "All required tools are ready. You can proceed with AI Lab setup."
exit 0
