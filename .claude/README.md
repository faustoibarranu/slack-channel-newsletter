# AI Lab

A conversational AI plugin that guides users from idea to deployed web app. One plugin, one platform — the AI handles everything.

## What It Does

AI Lab takes a plain-language description of what you want to build and turns it into a working React + TypeScript application on **AI Lab**. It handles environment setup, project scaffolding, development guidance, and deployment — all through natural conversation.

## Platform

| Platform | Best For | Stack | Deploy Target |
|----------|----------|-------|---------------|
| **Webapp** | Full applications with backend logic, APIs, databases | Node.js 20, Express, React 18, TypeScript, Vite, DynamoDB | AI Lab (ECS Fargate) |

## How It Works

The plugin follows a phased flow. Each phase builds on the previous one, with state persisted in `.ai-lab/state.json` so conversations can resume at any point.

```
User: "I want to build X"
        |
        v
  +-------------+     +------------------+
  |   Planner   | --> |      Setup       |
  | (discover   |     | (install deps,   |
  |  what user  |     |  clone template, |
  |  wants)     |     |  configure)      |
  +-------------+     +------------------+
                              |
                              v
                      +------------------+
                      |   Development    |
                      | (user iterates   |
                      |  with AI, skills |
                      |  guide quality)  |
                      +------------------+
                              |
                              v
                      +------------------+
                      |   Run / Deploy   |
                      | (local preview   |
                      |  or live deploy) |
                      +------------------+
```

### Phase 1: Planning

**Skill:** `planner` (regular skill)

The AI asks simple, non-technical questions to understand what the user wants to build:
- What is the app for?
- Who will use it?
- Any real-time or auth requirements?

One question at a time. No jargon. Creates `.ai-lab/state.json` with the user's intent and `.ai-lab/design.md` with the approved product design.

### Phase 2: Setup

**Skill:** `webapp-setup` (subagent)

A subagent handles everything silently:

| Webapp Setup |
|--------------|
| Check nucli, Node >= 20 |
| Check Docker, jq |
| Clone webapp template |
| Customize BASE_PATH |
| npm install |

The user sees progress updates ("Setting up your project...") but no technical details.

### Phase 3: Development

**Skills:** Regular skills loaded on demand — no subagents.

While the user iterates on their app, these skills activate automatically when relevant:

| Skill | When It Activates |
|-------|-------------------|
| `product-iteration` | User describes a feature, asks for changes, or gives feedback |
| `typescript-pro` | Any TypeScript/TSX editing |
| `ant-design` | Building UI with Ant Design |
| `webapp-frontend` | Hexagonal architecture, React Router, DI |
| `webapp-dynamodb` | Database schema/queries |
| `webapp-testing` | Writing/running tests (Vitest) |
| `nucli` | Docker management, deploy auth, nucli diagnostics |

### Phase 4: Run and Deploy

**Skills:** 2 specialized subagents

| Action | Webapp |
|--------|--------|
| **Run locally** | `webapp-run` — Docker + DynamoDB Local + Vite |
| **Deploy** | `webapp-deploy` — Docker build, ECR push, ECS deploy |

The AI proactively suggests run/deploy when it detects the user might be ready ("I think it's done", "let's test it", "can my team use this?").

## Usage

```
/ai-lab                          # Start a new project (conversational)
/ai-lab I want a dashboard...    # Start with a description
/ai-lab deploy                   # Deploy the current project
/ai-lab run                      # Start local preview
/ai-lab test                     # Run tests
/ai-lab start over               # Start fresh with a new project
```

If `.ai-lab/state.json` already exists, the command resumes where you left off.

## State Management

All project state lives in `.ai-lab/state.json` at the project root. **Every skill and agent reads state as its first action (Step 0) and writes state after each meaningful step.** This ensures sessions can be interrupted and resumed at any point without re-asking questions or re-doing work.

| Field | Purpose |
|-------|---------|
| `planning.*` | User's intent, audience, requirements. Fields are written incrementally as each question is answered. |
| `setup.completed` | Whether setup finished successfully |
| `setup.currentStep` | Last completed setup step (e.g. `"prerequisites"`, `"template-cloned"`, `"configured"`). Used to resume interrupted setups. |
| `webapp.*` | Project name, deploy URL, feature flags |
| `flow.currentPhase` | Current phase (`"planning"`, `"setup"`, `"development"`) |
| `flow.completedPhases` | Array of completed phases |

## Skills (9) — Run in main conversation

Skills are invoked with the Skill tool. They share the main conversation context and allow back-and-forth with the user.

| # | Skill | Phase | Purpose |
|---|-------|-------|---------|
| 1 | `superpowers` | Entry | Skill/agent discipline + preferred language detection |
| 2 | `planner` | Planning | Tech-agnostic project discovery conversation |
| 3 | `product-iteration` | Development | Build-preview-feedback loop, translates product intent to features |
| 4 | `typescript-pro` | Development | TypeScript strict patterns |
| 5 | `ant-design` | Development | Ant Design UI patterns, theming, components |
| 6 | `webapp-frontend` | Development | Webapp hexagonal frontend (React Router, DI) |
| 7 | `webapp-dynamodb` | Development | DynamoDB single-table patterns |
| 8 | `webapp-testing` | Development | Vitest + Testing Library |
| 9 | `nucli` | Any | Docker management, deploy auth, nucli diagnostics |

## Agents (4) — Run as subagents

Agents are dispatched with the Agent tool. Each runs in its own context window with pre-loaded skills (via the `skills:` frontmatter field), executes autonomously, and returns results.

| # | Agent | Phase | Pre-loaded Skills | Purpose |
|---|-------|-------|-------------------|---------|
| 1 | `@webapp-setup` | Setup | webapp-setup, nucli | Full webapp environment setup |
| 2 | `@webapp-run` | Run | webapp-run, nucli | Docker + DynamoDB Local + Vite dev |
| 3 | `@webapp-deploy` | Deploy | webapp-deploy, nucli | Docker build → ECR → ECS deploy |
| 4 | `@webapp-migrate` | Migration | webapp-migrate, nucli | Migrate a legacy web project to AI Lab |

### Why two types?

**Agents** are for self-contained operations (setup, run, deploy) that run to completion without mid-task user interaction. They keep the main conversation context clean and each agent gets the exact skills it needs pre-loaded via the `skills:` frontmatter.

**Skills** are for interactive work (planning, development guidance) that needs back-and-forth with the user and must coexist in the main conversation context.

## Directory Structure

```
ai-lab/
├── .claude-plugin/plugin.json       # Claude Code metadata
├── .cursor-plugin/plugin.json       # Cursor metadata
├── .eca-plugin/plugin.json          # ECA metadata
├── README.md
├── agents/                          # Subagents (dispatched via Agent tool)
│   ├── webapp-setup.md              # Webapp setup agent
│   ├── webapp-run.md                # Webapp local dev agent
│   ├── webapp-deploy.md             # AI Lab deploy agent
│   └── webapp-migrate.md            # Legacy project migration agent
├── commands/
│   └── ai-lab.md                    # Unified command entry point
├── rules/
│   ├── ai-lab-guardrails.md         # Mandatory rules (TypeScript, security, limits)
│   └── ai-lab-guardrails.mdc        # Same rules for Cursor rule engine
├── references/
│   ├── constitution-template.md     # Project guidelines template
│   ├── platform-boundaries.md       # AI Lab: what's supported vs alternatives
│   ├── dockerfile-reference.md      # Multi-stage Docker build pattern
│   └── dynamodb-patterns.md         # Single-table design patterns
├── scripts/
│   ├── init-from-template.sh        # Main: clone template + npm install
│   ├── init-webapp.sh               # Webapp template init
│   ├── deploy.sh                    # Docker build + ECR push + ECS deploy
│   ├── status.sh                    # Check AI Lab project status
│   └── teardown.sh                  # Delete AI Lab infrastructure
└── skills/
    ├── superpowers/          # Meta: skill discipline + language
    ├── planner/              # Discovery conversation
    ├── product-iteration/    # Build-preview-feedback loop
    ├── webapp-setup/         # Webapp setup (subagent)
    ├── nucli/                # Nubank CLI reference
    ├── typescript-pro/       # TypeScript strict patterns
    ├── ant-design/           # Ant Design patterns + examples
    │   ├── patterns/                # 10 pattern guides
    │   ├── protocols/               # LLM-first UI spec contracts
    │   ├── examples/                # CRUD users reference impl
    │   └── references/              # Component recipes + tokens
    ├── webapp-frontend/             # React for Webapp (hexagonal/diplomat)
    ├── webapp-dynamodb/             # DynamoDB single-table patterns
    ├── webapp-testing/              # Vitest + Testing Library
    ├── webapp-run/           # Local dev (subagent)
    ├── webapp-deploy/        # AI Lab deploy (subagent)
    └── webapp-migrate/       # Legacy project migration (subagent)
```

## Prerequisites

| Requirement | Webapp |
|-------------|:------:|
| Node.js | >= 20 |
| nucli (nu CLI) | Required |
| Docker | Required |
| jq | Required for deploy |

The setup subagent checks and installs these automatically.

## Key Guardrails

These rules are enforced across all AI Lab projects:

- **TypeScript strict** — no `any`, typed props, typed API shapes
- **Tree-shakeable imports** — `import { Button } from 'antd'`, never `import antd`
- **i18n** — all user-visible strings via `t()` (react-i18next)
- **Webapp**: `BASE_PATH`/`DYNAMODB_TABLE`/`PORT` from env, DynamoDB only, no file persistence

## Ownership

`@nubank/enterprise-technology-services`
