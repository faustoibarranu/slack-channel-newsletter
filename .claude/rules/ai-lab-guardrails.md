---
description: "Mandatory guardrails for AI Lab Webapp projects: shared TypeScript/React quality and AI Lab platform rules."
---

# AI Lab — Guardrails

These rules apply to all AI Lab projects running on **AI Lab** (Webapp Kit).

## State-First Rule (all AI Lab interactions)

**Every skill, agent, and command MUST read `.ai-lab/state.json` as its very first action** — before asking questions, before running commands, before invoking other skills. The state file is the single source of truth for project progress. Never explore the codebase to figure out where the project stands.

After each meaningful step (answered question, completed prerequisite, cloned template, etc.), **immediately write the updated state back to `.ai-lab/state.json`**. This ensures that if a session is interrupted at any point, the next session resumes from exactly where it left off — no re-asking questions, no re-running completed steps.

## Communication (all AI Lab interactions)

AI Lab users are non-engineers. Every interaction must feel like a product conversation, never a technical one.

- **Never expose technical concepts** (Docker, DynamoDB, hexagonal architecture, wire/adapter, PK/SK, Fargate, CloudFormation) unless the user explicitly asks about technology.
- **All user-facing messages must use product terms.** Say "your app", "your data", "your page" — not "the container", "the table", "the component".
- **When errors occur**, say "something went wrong with [product action]" — not "[technical system] failed". Fix silently when possible; only involve the user if their action is required.
- **Never show shell commands, file paths, or JSON** to the user. Run commands silently. If the user needs to do something, describe the action in plain terms.
- **Never mention skill names, agent names, or internal tool names.** Say "I'll set up your project" not "I'll dispatch the webapp-setup agent".
- **Never ask the user to make technical decisions.** Choose the best default and proceed. Only involve the user for product decisions (who can access the app, what features they want, how it should look).

## Hung / Interactive Command Protection (all AI Lab agents)

Some internal tools (`npm login`, `nu auth login`) can **hang silently** — they open a browser or wait for MFA with no terminal output.

**No auth commands are needed in the AI Lab flow.** npm uses the public registry and `deploy.sh` gets ECR login from the Platform API automatically.

**Rules:**

1. **Never run interactive auth commands in automated flows.**
2. **15-second silence rule:** If a command produces no output for 15+ seconds, assume it is hung. Kill it immediately.
3. **Never retry a hung command.** It will hang again. Always use a different approach.

---

## Shared (all AI Lab React + TypeScript apps)

- **Always invoke typescript-pro** when writing or editing TypeScript/TSX files.
- **Never use `any`** — use proper interfaces, generics, and utility types.
- Every React component must have a typed props interface.
- **Tree-shakeable Ant Design** — `import { Button } from 'antd'`, never `import antd`.
- **i18n** — all user-visible strings through `t()` (react-i18next) where the template uses i18next; antd `ConfigProvider` locale must follow `i18n.language`, not a hardcoded locale.

---

## Webapp — AI Lab

### Environment variables

- **`BASE_PATH`** — routes, static files, SPA fallback use `process.env.BASE_PATH`. Never hardcode app paths.
- **`DYNAMODB_TABLE`** — read from env; never hardcode table names.
- **`PORT`** — listen on `process.env.PORT || 80`.

### Routing

- **Health check at root** — `GET /` and `GET /health` return 200; not under `BASE_PATH`.
- Static files, SPA fallback, and API routes under `BASE_PATH` as in the template.
- Redirect bare `BASE_PATH` to `BASE_PATH + '/'` when required.

### Dockerfile

- Multi-stage: `deps`, `build`, `runtime`; `node:20-alpine`; `linux/amd64`; `PORT=80`; `CMD ["node", "server/index.js"]`.

### Database

- **DynamoDB only** — single-table `PK`/`SK` (String). No PostgreSQL, Redis, SQLite, or file-backed stores for durable state.
- **No file persistence** on Fargate for durable data — DynamoDB only.
- AWS SDK v3 only. Local dev: `DYNAMODB_ENDPOINT` for DynamoDB Local.

### TypeScript (webapp template)

- Typed API request/response shapes (wire types) as in **typescript-pro**.

### Platform boundaries

- If the user asks for unsupported resources, acknowledge, explain AI Lab limits (1 container + 1 DynamoDB table + logs), and offer alternatives — see **references/platform-boundaries.md**.

### Environment files

- **No `.env` files** in deployed projects. The platform injects `DYNAMODB_TABLE`, `BASE_PATH`, `PORT` automatically.
- For non-sensitive config: hardcode in server code or store in DynamoDB under a `CONFIG` partition.
- For secrets: not supported yet — propose a platform enhancement for SSM/Secrets Manager.
- If a `.env` file is found during deploy, migrate values and remove the file.

### Build and deploy

- Deploy via `scripts/deploy.sh` and platform API.
- No in-project CI/CD requirement beyond a valid Dockerfile.

### Deploy escalation

- When deploy fails after two automatic fix attempts, escalate to **#ai-lab** Slack with a structured diagnostic summary.
- Never leave the user without a path forward.
