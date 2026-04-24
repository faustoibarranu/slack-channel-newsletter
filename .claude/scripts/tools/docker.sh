#!/usr/bin/env bash
# Check Docker and install/start it via nucli (Colima) if needed.
# Exit 0 = Docker installed and running, 1 = could not fix automatically.
#
# Environment variables:
#   SKIP_NUCLI=1  Bypass nucli and go straight to the Homebrew fallback.
#                 Set this when nucli requires interactive input (password/MFA).
set -uo pipefail

SKIP_NUCLI="${SKIP_NUCLI:-0}"

SETUP_JSON=".ai-lab/setup.json"
TOOL_KEY="docker"

log()  { echo "[tools/docker] $1"; }
err()  { echo "[tools/docker] ERROR: $1" >&2; }
warn() { echo "[tools/docker] WARN: $1" >&2; }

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

docker_running() {
  docker info &>/dev/null
}

wait_for_docker() {
  local retries=12
  local interval=5
  log "Waiting for Docker to be ready..."
  for ((i = 1; i <= retries; i++)); do
    if docker_running; then
      return 0
    fi
    sleep "$interval"
  done
  return 1
}

# Mirrors what `nu docker start` does: colima start with sane defaults.
# Args: [arch] [memory_gib] [disk_gib]
colima_start() {
  local arch="${1:-}"
  local memory="${2:-2}"
  local disk="${3:-60}"
  local nu_home="${NU_HOME:-$HOME/dev/nu}"

  if ! command -v colima &>/dev/null; then
    return 1
  fi

  if [[ -z "$arch" ]]; then
    local machine
    machine="$(uname -m)"
    arch="$([[ "$machine" == "arm64" ]] && echo "aarch64" || echo "x86_64")"
  fi

  if [[ "$arch" == "aarch64" ]] && [[ -f /opt/homebrew/bin/brew ]]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
  fi

  log "Starting Colima (arch=${arch}, memory=${memory}GiB, disk=${disk}GiB)..."
  log "This may take 30-60 seconds."
  colima start --mount "${nu_home}:w" --arch "$arch" --memory "$memory" --disk "$disk"
}

use_nucli() {
  [[ "$SKIP_NUCLI" != "1" ]] && command -v nu &>/dev/null
}

# --- Main ---

if ! command -v docker &>/dev/null; then
  log "Docker not found."

  # Method 1: nucli (skipped if SKIP_NUCLI=1)
  if use_nucli; then
    log "Installing Docker via nucli (Colima)..."
    if yes y | nu docker install; then
      log "Starting Docker..."
      if yes y | nu docker start; then
        if wait_for_docker; then
          log "Docker installed and running — OK"
          exit 0
        fi
      fi
    fi
    warn "nucli install/start failed. Trying Homebrew fallback..."
  elif [[ "$SKIP_NUCLI" == "1" ]]; then
    warn "Skipping nucli (SKIP_NUCLI=1). Going straight to Homebrew fallback..."
  fi

  # Method 2: Homebrew (Colima + docker CLI + buildx)
  if command -v brew &>/dev/null; then
    log "Installing Colima + Docker via Homebrew..."
    brew install colima docker docker-buildx
    if colima_start; then
      if wait_for_docker; then
        log "Docker installed and running via Colima — OK"
        exit 0
      fi
    fi
  fi

  err "Could not install Docker automatically."
  err "Options:"
  err "  nucli:          nu docker install && nu docker start"
  err "  Homebrew:       brew install colima docker docker-buildx && colima start"
  err "  Docker Desktop: https://www.docker.com/products/docker-desktop"
  exit 1
fi

log "Docker $(docker --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1) found."

if docker_running; then
  log "Docker is running — OK"
  exit 0
fi

warn "Docker is installed but not running. Starting..."

# Method 1: nucli (skipped if SKIP_NUCLI=1)
if use_nucli; then
  if yes y | nu docker start; then
    if wait_for_docker; then
      log "Docker started — OK"
      exit 0
    fi
  fi
  warn "nu docker start failed. Trying Colima directly..."
elif [[ "$SKIP_NUCLI" == "1" ]]; then
  warn "Skipping nucli (SKIP_NUCLI=1). Trying Colima directly..."
fi

# Method 2: colima directly (mirrors what nucli does internally)
if colima_start; then
  if wait_for_docker; then
    log "Docker started via Colima — OK"
    exit 0
  fi
fi

err "Docker is not running and could not be started automatically."
err "Start it manually: nu docker start  or  colima start"
exit 1
