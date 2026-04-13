#!/usr/bin/env bash
set -euo pipefail

# ---------------------------------------------------------------------------
# deploy.sh — Provision, build, push, and deploy a project in one command.
#
# Runs CloudFormation stack creation and Docker image build in parallel to
# reduce first-deploy time by ~40%.
#
# Usage:
#   ./scripts/deploy.sh <project-name> <project-path> [project-description]
#
# Requires:
#   - PLATFORM_API  env var (API Gateway endpoint from platform-api-stack outputs)
#   - docker, curl, jq installed locally
#
# Optional:
#   - project-description  (short one-line description of the project)
#
# Examples:
#   ./scripts/deploy.sh nuengage ~/dev/nu/nuengage "Real-time NPS feedback for meetings"
# ---------------------------------------------------------------------------

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

PROJECT="${1:?Usage: deploy.sh <project-name> <project-path> [project-description]}"
PROJECT_PATH="${2:?Usage: deploy.sh <project-name> <project-path> [project-description]}"
PROJECT_DESCRIPTION="${3:-}"

if [ -z "${PLATFORM_API:-}" ]; then
  PLATFORM_API="https://ai-lab.nubankdev.com/api"
fi

if ! bash "$SCRIPT_DIR/tools/jq.sh"; then
  echo "Error: jq is required but could not be installed automatically."
  exit 1
fi

# --- Step 0: Name ownership check ---------------------------------------------

PUBLIC_URL_BASE="https://$(echo "$PLATFORM_API" | sed 's|/api$||' | sed 's|https://||')"
PUBLIC_APP_URL="${PUBLIC_URL_BASE}/${PROJECT}/"

# Skip check if we already own this project (token file or state token present)
EXISTING_TOKEN=""
TOKEN_FILE_CHECK="${PROJECT_PATH}/.ai-lab/.deploy-token"
if [ -f "$TOKEN_FILE_CHECK" ]; then
  EXISTING_TOKEN=$(cat "$TOKEN_FILE_CHECK")
fi
if [ -z "$EXISTING_TOKEN" ]; then
  STATE_FILE_CHECK="${PROJECT_PATH}/.ai-lab/state.json"
  if [ -f "$STATE_FILE_CHECK" ]; then
    EXISTING_TOKEN=$(jq -r '.token // empty' "$STATE_FILE_CHECK" 2>/dev/null || echo "")
  fi
fi

if [ -z "$EXISTING_TOKEN" ] && [ "${SKIP_NAME_CHECK:-0}" != "1" ]; then
  echo ""
  echo "==> [0/6] Checking name availability..."
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$PUBLIC_APP_URL" || echo "000")
  if [ "$HTTP_CODE" != "404" ] && [ "$HTTP_CODE" != "000" ]; then
    echo "[NAME_TAKEN] Project '${PROJECT}' already has a live app (HTTP ${HTTP_CODE}) at ${PUBLIC_APP_URL}"
    exit 6
  fi
  echo "    Name '${PROJECT}' is available."
fi

# --- Step 1: Provision infrastructure -----------------------------------------

TOKEN_FILE="${PROJECT_PATH}/.ai-lab/.deploy-token"

ENABLE_REDIS="${ENABLE_REDIS:-false}"
if [ -z "${USER_EMAIL:-}" ]; then
  USER_EMAIL="$(git config user.email 2>/dev/null || echo '')"
fi
if [ -z "$USER_EMAIL" ]; then
  USER_EMAIL="$(id -un)@nubank.com.br"
fi
PROVISION_BODY=$(jq -n \
  --arg action "provision" \
  --arg enableRedis "$ENABLE_REDIS" \
  --arg userEmail "$USER_EMAIL" \
  --arg projectDescription "$PROJECT_DESCRIPTION" \
  --arg token "${EXISTING_TOKEN:-}" \
  '{action: $action, enableRedis: $enableRedis, userEmail: $userEmail, projectDescription: $projectDescription, token: $token}')

echo ""
echo "==> [1/6] Provisioning infrastructure for '${PROJECT}'..."
PROVISION=$(curl -sf -X POST "${PLATFORM_API}/projects/${PROJECT}" \
  -H "Content-Type: application/json" \
  -d "${PROVISION_BODY}")

STATUS=$(echo "$PROVISION" | jq -r '.status')
ECR_URI=$(echo "$PROVISION" | jq -r '.ecrUri')
LOGIN_CMD=$(echo "$PROVISION" | jq -r '.loginCommand')

PROV_TOKEN=$(echo "$PROVISION" | jq -r '.token // empty')
if [ -n "$PROV_TOKEN" ]; then
  mkdir -p "$(dirname "$TOKEN_FILE")"
  echo "$PROV_TOKEN" > "$TOKEN_FILE"
  STATE_FILE="${PROJECT_PATH}/.ai-lab/state.json"
  if [ -f "$STATE_FILE" ]; then
    TMP_STATE=$(mktemp)
    jq --arg t "$PROV_TOKEN" '.token = $t' "$STATE_FILE" > "$TMP_STATE" && mv "$TMP_STATE" "$STATE_FILE"
  fi
  echo "    Ownership token saved."
fi

echo "    Status: ${STATUS}"
echo "    ECR:    ${ECR_URI}"

# --- Step 2: Build image (background) + wait for stack (parallel) -------------

echo ""
echo "==> [2/6] Building image and waiting for infrastructure (parallel)..."

docker build --platform linux/amd64 -t "${ECR_URI}:latest" "${PROJECT_PATH}" &
BUILD_PID=$!

if [ "$STATUS" = "CREATING" ]; then
  echo "    Waiting for stack to finish creating..."
  while true; do
    sleep 10
    CHECK=$(curl -sf "${PLATFORM_API}/projects/${PROJECT}")
    STACK_STATUS=$(echo "$CHECK" | jq -r '.status')
    echo "    Stack status: ${STACK_STATUS}"
    case "$STACK_STATUS" in
      CREATE_COMPLETE) break ;;
      *FAILED*|*ROLLBACK*)
        echo "Error: Stack creation failed (${STACK_STATUS})."
        kill "$BUILD_PID" 2>/dev/null || true
        exit 1 ;;
    esac
  done
  echo "    Infrastructure ready."
else
  echo "    Stack already exists, no wait needed."
fi

if ! wait "$BUILD_PID"; then
  echo "Error: Docker build failed."
  exit 1
fi
echo "    Image built."

# --- Step 3: Push image -------------------------------------------------------

echo ""
echo "==> [3/6] Pushing Docker image..."
eval "$LOGIN_CMD" 2>/dev/null
docker push "${ECR_URI}:latest"
echo "    Image pushed."

# --- Step 4: Deploy (scale to 1) ----------------------------------------------

echo ""
echo "==> [4/6] Deploying service..."

DEPLOY_TOKEN=""
if [ -f "$TOKEN_FILE" ]; then
  DEPLOY_TOKEN=$(cat "$TOKEN_FILE")
fi
if [ -z "$DEPLOY_TOKEN" ]; then
  STATE_FILE="${PROJECT_PATH}/.ai-lab/state.json"
  if [ -f "$STATE_FILE" ]; then
    DEPLOY_TOKEN=$(jq -r '.token // empty' "$STATE_FILE")
  fi
fi
DEPLOY_BODY=$(jq -n \
  --arg action "deploy" \
  --arg token "$DEPLOY_TOKEN" \
  --arg userEmail "$USER_EMAIL" \
  --arg projectDescription "$PROJECT_DESCRIPTION" \
  '{action: $action, token: $token, userEmail: $userEmail, projectDescription: $projectDescription}')

DEPLOY=$(curl -sf -X POST "${PLATFORM_API}/projects/${PROJECT}" \
  -H "Content-Type: application/json" \
  -d "${DEPLOY_BODY}")

INTERNAL_URL=$(echo "$DEPLOY" | jq -r '.url')
API_HOST=$(echo "$PLATFORM_API" | sed 's|/api$||' | sed 's|https://||')
PUBLIC_URL="https://${API_HOST}/${PROJECT}/"
echo "    Deploy triggered. URL: ${PUBLIC_URL}"

# --- Step 5: Wait for infrastructure update -----------------------------------

echo ""
echo "==> [5/6] Waiting for infrastructure update..."

DEPLOY_TIMEOUT=300
DEPLOY_ELAPSED=0
DEPLOY_INTERVAL=10

while true; do
  sleep "$DEPLOY_INTERVAL"
  DEPLOY_ELAPSED=$((DEPLOY_ELAPSED + DEPLOY_INTERVAL))

  CHECK=$(curl -sf "${PLATFORM_API}/projects/${PROJECT}")
  STACK_STATUS=$(echo "$CHECK" | jq -r '.status')
  echo "    Stack status: ${STACK_STATUS}  (${DEPLOY_ELAPSED}s elapsed)"

  case "$STACK_STATUS" in
    UPDATE_COMPLETE|CREATE_COMPLETE)
      break ;;
    *FAILED*|*ROLLBACK*)
      echo "Error: Deployment failed (${STACK_STATUS})."
      exit 1 ;;
  esac

  if [ "$DEPLOY_ELAPSED" -ge "$DEPLOY_TIMEOUT" ]; then
    echo "Warning: Timed out after ${DEPLOY_TIMEOUT}s. Service may still be starting."
    echo "  Check status: curl -s ${PLATFORM_API}/projects/${PROJECT} | jq ."
    exit 4
  fi
done

# --- Step 6: Wait for application to be live ----------------------------------

echo ""
echo "==> [6/6] Waiting for application to be live..."

APP_TIMEOUT=300
APP_ELAPSED=0
APP_INTERVAL=10

while true; do
  HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$PUBLIC_URL" || echo "000")
  
  if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "301" ] || [ "$HTTP_CODE" = "302" ] || [ "$HTTP_CODE" = "304" ]; then
    echo "    Application is live! (HTTP ${HTTP_CODE})"
    break
  fi

  if [ "$APP_ELAPSED" -ge "$APP_TIMEOUT" ]; then
    echo "Warning: Timed out waiting for application to be live after ${APP_TIMEOUT}s."
    echo "  The container might still be starting up, or it might be crashing."
    echo "  Check status: ./scripts/status.sh ${PROJECT}"
    exit 7
  fi

  echo "    App not ready yet (HTTP ${HTTP_CODE}). Waiting... (${APP_ELAPSED}s elapsed)"
  sleep "$APP_INTERVAL"
  APP_ELAPSED=$((APP_ELAPSED + APP_INTERVAL))
done

# --- Record first deploy date and calculate expiration ---
STATE_FILE="${PROJECT_PATH}/.ai-lab/state.json"
if [ -f "$STATE_FILE" ]; then
  EXISTING_DATE=$(jq -r '.webapp.firstDeployDate // empty' "$STATE_FILE" 2>/dev/null || echo "")
  if [ -z "$EXISTING_DATE" ]; then
    TODAY=$(date +%Y-%m-%d)
    TMP_STATE=$(mktemp)
    jq --arg d "$TODAY" '.webapp.firstDeployDate = $d' "$STATE_FILE" > "$TMP_STATE" && mv "$TMP_STATE" "$STATE_FILE"
    FIRST_DEPLOY_DATE="$TODAY"
  else
    FIRST_DEPLOY_DATE="$EXISTING_DATE"
  fi
  EXPIRY_DATE=$(date -j -v+15d -f "%Y-%m-%d" "$FIRST_DEPLOY_DATE" +%Y-%m-%d 2>/dev/null \
    || date -d "${FIRST_DEPLOY_DATE} + 15 days" +%Y-%m-%d 2>/dev/null \
    || echo "unknown")
else
  FIRST_DEPLOY_DATE="unknown"
  EXPIRY_DATE="unknown"
fi

echo ""
echo "---------------------------------------------"
echo "  Deploy complete!"
echo "  URL: ${PUBLIC_URL}"
echo "  First deploy: ${FIRST_DEPLOY_DATE}"
echo "  Expires: ${EXPIRY_DATE}"
echo "---------------------------------------------"
echo ""
