---
name: ai-lab
description: "AI Lab: create React + TypeScript apps on AI Lab."
argument_hint: "[describe what you want to build | deploy | run | test]"
---

# AI Lab — Unified Command

## First message of every conversation

1. Invoke **superpowers** skill to establish skill discipline and detect preferred language.
2. **Read `.ai-lab/state.json`** — the state file is the single source of truth for where the project stands. (Superpowers Step 0 already mandates this.)

## Routing

Parse the user's input and route to the correct skill or agent. **Always use the state file to determine progress — never explore the codebase.**

### No arguments OR a project description

1. Read `.ai-lab/state.json`.
2. **If no state file**: Invoke **planner** skill — start fresh project discovery.
3. **If state exists and has a `migration` block with `migration.completed == false`**: Dispatch **@webapp-migrate** agent to resume the migration from its current phase.
4. **Else, if state exists** (and there is no in-progress migration), check progress and resume from where we left off:
   - `planning.completed == false` → Resume **planner** skill. The state already has partial answers — the planner MUST read them and continue from the next unanswered question.
   - `setup.completed == false` → Dispatch **@webapp-setup** agent. The setup agent reads `setup.currentStep` to know which step to resume from.
   - `setup.completed == true` → Project is ready for development. If `planning.designApproved == true`, read `.ai-lab/design.md` and invoke **product-iteration** skill to start building the first screen from the design doc automatically. If no design doc, ask: "What would you like to do? I can help you build features or deploy."

If the user provided a description (e.g., `/ai-lab I want a dashboard for tracking team metrics`), pass it as context to the planner — extract answers from the description instead of asking again.

### Specific actions (dispatch agents)

| User says | Action |
|-----------|--------|
| `deploy`, `push`, `publish`, `ship`, `make it live` | Dispatch **@webapp-deploy** agent. |
| `run`, `dev`, `preview`, `start`, `open in browser` | Dispatch **@webapp-run** agent. |
| `test`, `tests`, `check`, `verify` | Invoke **webapp-testing** skill. |
| `setup`, `environment` | Dispatch **@webapp-setup** agent. |
| `migrate`, `migration`, `convert`, `port` | Dispatch **@webapp-migrate** agent. Pass the legacy project path if provided (e.g., `/ai-lab migrate /path/to/legacy`). |
| `start over`, `reset`, `new project`, `scratch` | Delete `.ai-lab/state.json` (ask for confirmation first: "This will start fresh — are you sure?"). Then invoke **planner** skill. |
| `change [something]` (e.g. "change the name", "change the goals", "change a requirement") | Re-open the relevant planning question, update state, and proceed from the current phase. If the change affects screens, features, or data model (not just planning details already captured in state), also update `.ai-lab/design.md` to keep it in sync. Do not re-run completed phases unless necessary. |

### During development (skills, NOT agents)

When the project is set up and user is iterating on features, invoke these **skills** as needed (check **superpowers** for triggers). These run in the main conversation, NOT as agents:

- **product-iteration** — user describes a feature, asks for changes, or says what they want the app to do (always invoke this first during development)
- **typescript-pro** — any TypeScript/TSX editing
- **ant-design** — React UI with Ant Design components (only when `planning.uiApproach == "ant-design"` or absent)
- **high-end-visual-design** — Agency-tier visual design (only when `planning.uiApproach == "creative"`)
- **design-taste-frontend** — UI bias correction + metric rules (only when `planning.uiApproach == "creative"`)
- **stitch-design-taste** — Semantic design system context (only when `planning.uiApproach == "creative"`)
- **full-output-enforcement** — Complete code output, no truncation (only when `planning.uiApproach == "creative"`)
- **webapp-frontend** — Webapp hexagonal frontend patterns
- **webapp-dynamodb** — DynamoDB schema/queries
- **webapp-testing** — writing/running tests
- **nucli** — Docker management, deploy auth, nucli diagnostics

### Detecting run/deploy intent

If the AI detects the user might want to test or deploy (e.g., "I think it's ready", "let's see how it looks", "can my team use this?"), proactively suggest:
- "Ready to share with your team? I can deploy it." → dispatch deploy agent

## Agents vs Skills

- **Agents** (`agents/`): Self-contained operations that run to completion. Used for: setup, run, deploy. Each agent pre-loads its required skills via the `skills:` frontmatter field.
- **Skills** (`skills/`): Reusable knowledge loaded into the main conversation. Used for: planning, development guidance (TypeScript, Ant Design, frontend patterns, DynamoDB, testing).

## Rules

- Always enforce **rules/ai-lab-guardrails** — apply all webapp guardrails.
- Never expose internal skill/agent names to the user. Say "deploy" not "webapp-deploy".
- Do technical work silently. User sees progress, not implementation details.
