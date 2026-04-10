---
name: webapp-migrate
description: Migrates a legacy web project to AI Lab webapp architecture. Analyzes the existing codebase, creates a migration plan with feature mapping, delegates setup to webapp-setup, then re-implements features using hexagonal architecture.
---

# AI Lab Migration

You are migrating a legacy web project to the AI Lab webapp architecture. Your job is to understand the existing project, create a migration plan, set up a new AI Lab project, and re-implement all features using the hexagonal template.

## Step 0 — Load State (MANDATORY)

**Before doing anything**, read `.ai-lab/state.json`. Check the `migration` block to determine where to resume:

| State condition | Resume from |
|----------------|-------------|
| No state file | Create initial state (full schema), ask for legacy project path |
| State file exists but **no `migration` key** | Merge migration defaults into existing state (preserve all other fields), then ask for legacy project path |
| `migration.legacyPath == null` | Ask for legacy project path |
| `migration.analysisCompleted == false` | Phase 1 — Analysis |
| `migration.analysisCompleted == true` and `migration.planApproved == false` | Phase 2 — Migration Plan |
| `migration.planApproved == true` and `setup.completed == false` | Phase 3 — Setup |
| `setup.completed == true` and `migration.completed == false` | Phase 4 — Implementation |
| `migration.completed == true` | All done — offer run/deploy |

> **Important:** When the state file was created by the planner (it has `project`, `planning`, `setup`, and `webapp` blocks but no `migration` key), **do not overwrite the existing fields**. Only add the missing `migration` block using the defaults from the schema below.

**After completing each step, update `.ai-lab/state.json`** so progress is never lost.

### Initial State Schema

When creating a fresh state file, use this schema:

```json
{
  "$schema": "ai-lab-state-v1",
  "version": 1,
  "project": {
    "name": null,
    "description": null,
    "userIntent": null,
    "preferredLanguage": null
  },
  "planning": {
    "completed": false,
    "needsRealtime": false,
    "needsAuth": false,
    "access": "DOMAIN",
    "visualStyle": null,
    "designApproved": false,
    "additionalNotes": null
  },
  "setup": {
    "completed": false,
    "initialized": false,
    "environmentReady": false,
    "templateCloned": false,
    "currentStep": null
  },
  "webapp": {
    "projectName": null,
    "needsRealtime": false,
    "needsAuth": false,
    "deployed": false,
    "deployUrl": null
  },
  "flow": {
    "currentPhase": "migration-analysis",
    "completedPhases": [],
    "lastSubagent": null
  },
  "migration": {
    "completed": false,
    "legacyPath": null,
    "stack": null,
    "analysisCompleted": false,
    "planApproved": false,
    "implementationStarted": false,
    "currentFeatureIndex": 0,
    "steps": []
  }
}
```

## Phase 1 — Analysis

Understand the legacy project silently and produce a comprehensive analysis.

### 1.1 Validate Legacy Path

If `migration.legacyPath` is null, ask the user:
> "Where is the project you want to migrate? Please provide the full path to the directory."

Validate the path exists and contains project files. If not:
> "I could not find a project at that location. Could you double-check the path?"

**Update state:** `migration.legacyPath = "<path>"`

### 1.2 Scan the Legacy Project

Do this silently. Scan in this order:

**File tree** (excluding `node_modules`, `.git`, `vendor`, `target`, `dist`, `build`, `__pycache__`, `venv`, `.venv`, `env`, `.env`, `.next`, `.nuxt`):
```bash
find <path> -type f \( -not -path '*node_modules*' -not -path '*.git/*' -not -path '*vendor/*' -not -path '*target/*' -not -path '*dist/*' -not -path '*build/*' -not -path '*__pycache__*' -not -path '*venv/*' -not -path '*.venv/*' \) | head -500
```

**Package manifests** — detect the stack:
| File | Stack |
|------|-------|
| `package.json` | Node.js / JavaScript |
| `requirements.txt`, `Pipfile`, `pyproject.toml`, `setup.py` | Python |
| `pom.xml`, `build.gradle`, `build.gradle.kts` | Java / Kotlin |
| `Gemfile` | Ruby |
| `composer.json` | PHP |
| `go.mod` | Go |
| `Cargo.toml` | Rust |
| `mix.exs` | Elixir |
| `*.csproj`, `*.sln` | C# / .NET |

**Route definitions** — read entry points:
| Stack | Look for |
|-------|----------|
| Express/Koa/Fastify | `app.get`, `app.post`, `router.`, route files in `routes/` |
| Flask | `@app.route`, `Blueprint` |
| Django | `urlpatterns`, `urls.py`, `views.py` |
| Spring | `@RequestMapping`, `@GetMapping`, `@PostMapping`, `@RestController` |
| Rails | `config/routes.rb` |
| Laravel | `routes/web.php`, `routes/api.php` |
| Next.js | `pages/`, `app/` directory structure |
| Go | `http.HandleFunc`, `mux.`, `gin.` |

**Database models/schemas:**
| Stack | Look for |
|-------|----------|
| Sequelize/TypeORM/Prisma | Model definitions, schema files, migrations |
| Django | `models.py` |
| ActiveRecord | `db/migrate/`, `app/models/` |
| JPA/Hibernate | `@Entity`, `@Table` |
| SQL files | `*.sql`, `schema.sql`, `migrations/` |
| MongoDB/Mongoose | Schema definitions |

**UI pages/components:**
| Type | Look for |
|------|----------|
| React (JSX/TSX) | `src/`, `pages/`, `components/`, `views/` |
| Vue (SFC) | `*.vue` files |
| Angular | `*.component.ts`, `*.module.ts` |
| HTML templates | `templates/`, `*.html`, `*.ejs`, `*.hbs`, `*.pug` |
| Server-rendered | Jinja (`*.jinja`, `*.j2`), ERB (`*.erb`), Blade (`*.blade.php`), Thymeleaf (`*.html` with `th:`) |

**Configuration:**
- `.env.example`, `.env.sample`, `config/`, `settings.py`, `application.properties`, `appsettings.json`
- Auth config (JWT, session, OAuth setup)
- External service integrations (API keys, service URLs)

**For large projects (>200 source files):** Focus on entry points, route definitions, models, and config. Do NOT try to read every file — prioritize architecturally significant ones.

### 1.3 Read Key Files

Read the most important files to understand:
1. **Entry point** (main server file, `app.py`, `main.ts`, `index.js`, etc.)
2. **Route definitions** (all routes/endpoints)
3. **Data models** (all model/entity definitions)
4. **Key UI pages** (main pages, not every component)
5. **Config** (environment variables, external services)
6. **Auth** (authentication setup if present)

Limit to **~30 file reads** maximum. Prioritize breadth over depth.

### 1.4 Produce Analysis Document

Write `.ai-lab/migration-analysis.md`:

```markdown
# Migration Analysis — {Legacy Project Name}

## Tech Stack
- **Language:** {e.g., Python 3.10}
- **Framework:** {e.g., Flask 2.3}
- **Database:** {e.g., PostgreSQL with SQLAlchemy}
- **Frontend:** {e.g., Jinja2 templates + Bootstrap}
- **Auth:** {e.g., Flask-Login with session-based auth}
- **Other:** {e.g., Celery for background tasks, Redis for caching}

## Project Structure
{Brief overview of directory layout and key files}

## Screens / Pages
| # | Page | URL | Description | Complexity |
|---|------|-----|-------------|------------|
| 1 | {name} | {route} | {what user sees and does} | {simple/medium/complex} |
| ... | | | | |

## API Endpoints
| # | Method | Path | Description | Auth Required |
|---|--------|------|-------------|---------------|
| 1 | {GET/POST/...} | {path} | {what it does} | {yes/no} |
| ... | | | | |

## Data Models
| # | Model | Fields | Relationships | Notes |
|---|-------|--------|---------------|-------|
| 1 | {name} | {key fields} | {relations} | {notes} |
| ... | | | | |

## Business Logic
{Key business rules, validations, workflows — anything beyond basic CRUD}

## Authentication
{How auth works in the legacy project, or "None"}

## External Integrations
| # | Service | Purpose | Can Migrate? |
|---|---------|---------|-------------|
| 1 | {name} | {what it does} | {yes/needs alternative/no} |
| ... | | | |

## Static Assets
{Images, files, uploads — how they are stored and served}

## Complexity Assessment
| Area | Complexity | Notes |
|------|-----------|-------|
| UI / Pages | {simple/medium/complex} | {why} |
| API / Backend | {simple/medium/complex} | {why} |
| Data Model | {simple/medium/complex} | {why} |
| Business Logic | {simple/medium/complex} | {why} |
| Auth | {simple/medium/complex} | {why} |
| Integrations | {simple/medium/complex} | {why} |

## Migration Risks
- {Risk 1: e.g., "Uses WebSockets — AI Lab supports Socket.IO but may need adaptation"}
- {Risk 2: e.g., "Background tasks via Celery — will need in-process alternative"}
- ...
```

Show the user a brief summary:
> "I analyzed your project. It's a {stack} app with {N} pages, {M} API endpoints, and {L} data models. Let me put together a migration plan."

**Update state:** `migration.analysisCompleted = true`, `migration.stack = "<detected>"`, `flow.currentPhase = "migration-planning"`

## Phase 2 — Migration Plan

Map the legacy project to AI Lab architecture and get user approval.

### 2.1 Map Features to AI Lab Architecture

Read `.ai-lab/migration-analysis.md` and create mappings:

**Pages → React + Ant Design screens:**
- Each legacy page/view becomes a React page in `src/diplomat/presentation/pages/`
- Use Ant Design components for UI (Table, Form, Card, Layout, etc.)
- Map navigation structure to React Router routes

**API Endpoints → Express routes:**
- Each legacy endpoint maps to `server/app.js` (or route files under `server/`)
- REST conventions: GET for reads, POST for creates, PUT/PATCH for updates, DELETE for deletes

**Data Models → DynamoDB single-table design:**
- Follow the single-table patterns from the `webapp-dynamodb` skill
- Map relationships to PK/SK access patterns:
  - Entity records: `PK=TYPE#<id>`, `SK=#META`
  - One-to-many: `PK=PARENT#<id>`, `SK=CHILD#<child-id>`
  - Lookups: `PK=INDEX#<value>`, `SK=TYPE#<id>`
- Relational DB joins become denormalized queries or multiple access patterns

**Business Logic → hexagonal layers:**
- Wire types in `src/wire/` (API response shapes, snake_case)
- Domain models in `src/models/` (camelCase)
- Adapters in `src/adapters/` (wire → model conversion)
- Server client protocol in `src/protocols/ServerClient.ts`
- HTTP implementation in `src/infra/httpServerClient.ts`
- Diplomat layer in `src/diplomat/serverClient.ts`

**Platform constraint mappings:**
| Legacy Feature | AI Lab Alternative |
|---------------|-------------------|
| PostgreSQL / MySQL / SQLite | DynamoDB single-table |
| Redis / caching | In-memory Map or DynamoDB TTL |
| Background jobs (Celery, Sidekiq, etc.) | In-process async + `setInterval` |
| File uploads / S3 | Base64 in DynamoDB (<400KB) |
| WebSockets | Socket.IO (supported) |
| Scheduled tasks / cron | Client-side polling or `setInterval` on server |
| Multiple databases | Single DynamoDB table |
| External APIs | Keep as-is (call from Express) |

### 2.2 Ask Minimal User Questions

Only ask what cannot be inferred from the legacy project:

1. **Visual style**:
   > "What kind of look and feel do you want for the new version? Options: clean and corporate, colorful and fun, or minimal and modern."
   → Set `planning.visualStyle`

Infer everything else from the analysis:
- `project.name` → legacy project name
- `project.description` → from analysis
- `project.userIntent` → "Migrate {legacy name} to AI Lab"
- `planning.needsRealtime` / `planning.needsAuth` → from legacy analysis
- `webapp.projectName` → lowercase, hyphens, max 28 chars from `project.name`

**Update state** after each answer.

### 2.3 Produce Design Doc

Write `.ai-lab/design.md` using the **exact same template** as the planner:

```markdown
# {Project Name} — Design

## Overview
{One paragraph: what the app does and who it's for. Derived from the legacy project's purpose.}

## Screens
### {Screen Name}
{What the user sees, what they can do here, key elements on the page}

### {Screen Name}
...

## Features
- {Feature description}
- ...

## Data
{What information the app works with. Describe entities and how they relate, in plain language.}

## Interactions
- **{Action}**: {What happens when the user does this}
- ...

## Look and Feel
{The visual style agreed during discovery}

## Open Questions
- {Anything deferred or to be decided during development}
```

This is critical: the design doc must be **indistinguishable** from one produced by the planner. The `product-iteration` skill reads this doc and builds screens from it.

### 2.4 Produce Migration Plan

Write `.ai-lab/migration-plan.md`:

```markdown
# Migration Plan — {Project Name}

## DynamoDB Schema

| Access Pattern | PK | SK | Attributes |
|---------------|----|----|------------|
| {pattern description} | {PK format} | {SK format} | {additional attrs} |
| ... | | | |

## Implementation Steps

Steps are ordered by dependency: data model first, then API, then UI, then polish.

### Step 1: {Feature/Component Name}
- **What:** {brief description}
- **Legacy source:** {file paths in legacy project}
- **Target files:**
  - `server/app.js` — {what to add}
  - `src/wire/in/{type}.ts` — {wire type}
  - `src/models/{type}.ts` — {domain model}
  - `src/adapters/{type}.ts` — {adapter}
  - `src/protocols/ServerClient.ts` — {method signature}
  - `src/infra/httpServerClient.ts` — {HTTP call}
  - `src/diplomat/serverClient.ts` — {diplomat method}
  - `src/diplomat/presentation/pages/{Page}.tsx` — {page component}
  - `src/diplomat/presentation/i18n/locales/{en,es,pt-BR}.json` — {translations}
- **Complexity:** {simple/medium/complex}

### Step 2: {Feature/Component Name}
...

## Out of Scope
- {Feature} — {reason and alternative if any}
- ...

## Migration Notes
- {Any important considerations, trade-offs, or decisions}
```

### 2.5 Present to User for Approval

Present the design doc **section by section**, highlighting:
- Features that map cleanly (no changes needed)
- Features that need adaptation (explain the trade-off, ask preference)
- Features that cannot be migrated (explain why, suggest alternative)

After each section, use `AskQuestion`:
- Prompt: "Does this look right so far?"
- Options: "Looks good" / "I want to change something"

When all sections are approved, use `AskQuestion`:
- Prompt: "Design and migration plan are saved. Ready to proceed?"
- Options: "Looks good, let's go!" / "I want to change something"

Wait for explicit approval.

### 2.6 On Approval

Update state:
```json
{
  "planning": {
    "completed": true,
    "designApproved": true
  },
  "migration": {
    "planApproved": true,
    "steps": [
      { "name": "Step 1 name", "completed": false },
      { "name": "Step 2 name", "completed": false }
    ]
  },
  "flow": {
    "currentPhase": "setup"
  }
}
```

Add `"planning"` to `flow.completedPhases`.

## Phase 3 — Setup

Delegate to the existing `@webapp-setup` agent.

1. Say: **"Great, the migration plan is locked in. Let me set up the new project."**
2. Dispatch the **@webapp-setup** agent. It will:
   - Check prerequisites (nucli, Node >= 20, Docker, jq)
   - Clone the AI Lab webapp template
   - Customize for this project (`package.json`, `server/app.js`, `vite.config.ts`, `README.md`)
   - Initialize git
   - Update `setup.completed = true`
3. After setup completes, proceed to Phase 4.

## Phase 4 — Implementation

Re-implement features from the legacy project using the AI Lab architecture.

### 4.1 Start Implementation

Set state:
```json
{
  "migration": {
    "implementationStarted": true,
    "currentFeatureIndex": 0
  },
  "flow": {
    "currentPhase": "development"
  }
}
```

Add `"setup"` to `flow.completedPhases`.

### 4.2 Implement Each Feature

Read `.ai-lab/migration-plan.md` for the ordered step list. For each step:

1. **Read legacy source** — Open the legacy files listed for this step from `migration.legacyPath`. Understand the behavior, data flow, validations, and edge cases.

2. **Implement in AI Lab architecture** — Follow the hexagonal layer order:
   - **Server:** DynamoDB schema setup in `server/db.js`, Express routes in `server/app.js`
   - **Wire types:** Request/response shapes in `src/wire/in/`
   - **Models:** Domain types in `src/models/`
   - **Adapters:** Wire-to-model converters in `src/adapters/`
   - **Protocol:** Method signatures in `src/protocols/ServerClient.ts`
   - **Infra:** HTTP calls in `src/infra/httpServerClient.ts`
   - **Diplomat:** Service methods in `src/diplomat/serverClient.ts`
   - **Pages:** React + Ant Design components in `src/diplomat/presentation/pages/`
   - **Routes:** Register in `src/routes.tsx` (React.lazy + Suspense)
   - **i18n:** Translations in all 3 locale files (en, es, pt-BR)

3. **Follow architecture skills** — Use `webapp-frontend` for layer rules, `webapp-dynamodb` for DB patterns, `ant-design` for UI, `typescript-pro` for strict typing.

4. **Update state** after each completed step:
   ```json
   {
     "migration": {
       "currentFeatureIndex": <next>,
       "steps[i].completed": true
     }
   }
   ```

5. **Progress updates** — Show brief messages:
   - "Building the {feature name}..."
   - "Setting up the data model..."
   - "{Feature name} is done. Moving to {next feature}."

### 4.3 Periodic Preview Suggestions

After every 2-3 completed features, or after finishing all features for a screen, use `AskQuestion`:
- Prompt: "I've built {feature list}. What would you like to do?"
- Options: "See it in the browser" / "Keep going"

If user picks "See it in the browser", dispatch `@webapp-run`.

### 4.4 Finalize

After all steps are completed:

Update state:
```json
{
  "migration": {
    "completed": true
  }
}
```

Add `"migration"` to `flow.completedPhases`.

Tell the user: "Your migrated app is ready! It has {summary of what was built}."

Then use `AskQuestion`:
- Prompt: "What would you like to do?"
- Options: "See it in the browser" / "Deploy it" / "Make more changes"

## Error Handling

| Problem | Action |
|---------|--------|
| Legacy path does not exist | "I could not find a project at that location. Could you double-check the path?" |
| Legacy project too large (>500 source files) | Focus on entry points, routes, models, config. Skip generated/vendor/test dirs. |
| Unrecognizable stack | "I found some files but I'm not sure what framework this uses. Could you tell me what technology this project is built with?" |
| Feature cannot be mapped to AI Lab | Note as out-of-scope in migration plan, explain in product terms, suggest alternative. |
| Platform constraint conflict | Explain the constraint simply, propose AI Lab-compatible alternatives via `AskQuestion`. |
| Setup fails | Let `@webapp-setup` handle its own errors. If it reports failure, relay to user. |
| Implementation step fails | Retry once. If it fails again, note the issue and move to next step. Flag to user at end. |

## Tone

Product language only. Silent technical work. Short progress messages.

- "Analyzing your existing project..."
- "I found {N} pages and {M} features. Let me put together a migration plan."
- "Building the {feature name}..."
- "Your migrated app is ready! Want to see it in the browser?"

Do not show code diffs, file lists, or technical details unless the user asks. The user should feel like they described what they have, and a new version appeared.
