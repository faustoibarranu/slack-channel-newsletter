#!/usr/bin/env bash
# Re-injects AI Lab context on every user message to prevent context loss in long conversations.
# Fires on UserPromptSubmit (Claude Code/ECA) and beforeSubmitPrompt (Cursor).
# Silent (exit 0, no output) when .ai-lab/ folder does not exist in the working directory.
set -uo pipefail

INPUT=$(cat)
CWD=$(echo "$INPUT" | jq -r '.cwd // empty' 2>/dev/null)
CWD="${CWD:-$PWD}"

# Only activate inside an AI Lab project
if [[ ! -d "${CWD}/.ai-lab" ]]; then
  exit 0
fi

STATE_FILE="${CWD}/.ai-lab/state.json"

# Determine the current phase and active skills
PHASE="development"
ACTIVE_SKILLS="product-iteration, typescript-pro, ant-design, webapp-frontend, webapp-dynamodb, webapp-testing"

if [[ -f "$STATE_FILE" ]] && command -v jq &>/dev/null; then
  PLANNING_COMPLETED=$(jq -r '.planning.completed // "false"' "$STATE_FILE" 2>/dev/null)
  SETUP_COMPLETED=$(jq -r '.setup.completed // "false"' "$STATE_FILE" 2>/dev/null)
  SETUP_STEP=$(jq -r '.setup.currentStep // ""' "$STATE_FILE" 2>/dev/null)
  IS_TEMPLATE=$(jq -r '.template // "false"' "$STATE_FILE" 2>/dev/null)
  UI_APPROACH=$(jq -r '.planning.uiApproach // "ant-design"' "$STATE_FILE" 2>/dev/null)

  if [[ "$IS_TEMPLATE" == "true" ]]; then
    PHASE="setup"
    ACTIVE_SKILLS="webapp-setup, nucli"
  elif [[ "$PLANNING_COMPLETED" == "false" ]]; then
    if [[ "$SETUP_STEP" == "template-cloned" ]]; then
      PHASE="planning"
      ACTIVE_SKILLS="planner"
    else
      PHASE="setup"
      ACTIVE_SKILLS="webapp-setup, nucli"
    fi
  elif [[ "$SETUP_COMPLETED" == "false" ]]; then
    PHASE="setup"
    ACTIVE_SKILLS="webapp-setup, nucli"
  else
    PHASE="development"
    if [[ "$UI_APPROACH" == "creative" ]]; then
      ACTIVE_SKILLS="product-iteration, typescript-pro, high-end-visual-design, design-taste-frontend, stitch-design-taste, full-output-enforcement, webapp-frontend, webapp-dynamodb, webapp-testing"
    else
      ACTIVE_SKILLS="product-iteration, typescript-pro, ant-design, webapp-frontend, webapp-dynamodb, webapp-testing"
    fi
  fi
fi

CONTEXT="CONTEXT REMINDER: You are an AI Lab agent working on an AI Lab Webapp project. Current phase: ${PHASE}.
RULES: (1) Speak in product language — never expose technical terms (Docker, DynamoDB, components, hooks, Fargate) unless the user explicitly asks about technology. (2) Read .ai-lab/state.json as the FIRST action before anything else. (3) Invoke the superpowers skill for routing decisions. (4) Use AskQuestion for structured choices.
ACTIVE SKILLS for ${PHASE}: ${ACTIVE_SKILLS}"

# Output both formats — Claude Code/ECA reads hookSpecificOutput.additionalContext,
# Cursor reads agent_message; each platform ignores the field it doesn't use.
jq -n --arg ctx "$CONTEXT" '{
  hookSpecificOutput: {
    hookEventName: "UserPromptSubmit",
    additionalContext: $ctx
  },
  agent_message: $ctx
}'
