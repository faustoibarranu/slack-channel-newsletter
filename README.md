# AI Lab Webapp Template

Full-stack web app template for **AI Hosting** (Nubank) with React 18, Ant Design, Express, DynamoDB, and a diplomat/hexagonal client architecture.

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Ant Design 6, i18next, Vite 8 |
| Backend | Express 4, Node 20 |
| Database | DynamoDB (single-table, AWS SDK v3) |
| Infra | Docker (multi-stage), ECS Fargate via AI Hosting |

## Quick Start

### Prerequisites

- **Node.js >= 20.20** (older 20.x like 20.11 breaks Vite 8 compatibility)
- **nucli** (`nu` CLI) — Nubank's internal CLI for auth and tooling
- **Docker** — for DynamoDB Local in dev (installed via nucli, see below)

### First-time setup (Docker + npm auth)

Nubank uses **Colima** instead of Docker Desktop. nucli manages everything:

```bash
# Install Docker + Colima (one-time, removes Docker Desktop if present)
nu docker install

# Start the Docker daemon
nu docker start

# Verify Docker is working
nu docker test

# Authenticate npm with Nubank's private registry
nu codeartifact login npm
```

> `nu docker start` accepts `--memory=8` to allocate more RAM if needed.
> npm/Docker tokens expire every ~12h. Re-run `nu codeartifact login npm` and `nu docker login` as needed.

### Local Development

```bash
# 1. Authenticate npm (if token expired)
nu codeartifact login npm

# 2. Install dependencies
npm install

# 3. Start DynamoDB Local
docker run -d --name dynamodb-local -p 8000:8000 \
  amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory

# 4. Create the local dev table
aws dynamodb create-table \
  --endpoint-url http://localhost:8000 \
  --table-name local-dev-table \
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region local

# 5. Start dev servers
DYNAMODB_ENDPOINT=http://localhost:8000 npm run dev
```

- Vite dev server: http://localhost:5173/template-app/
- Express API: http://localhost:3001/template-app/api/items

### Available Scripts

```bash
npm run dev            # Express (3001) + Vite (5173) concurrently
npm run build          # Production build → dist/
npm test               # Vitest (42 tests, 8 suites)
npm run lint           # ESLint (zero warnings policy)
npm run lint:fix       # ESLint with auto-fix
npx tsc --noEmit       # Type-check
```

### Deploy

Build the Docker image and deploy via AI Hosting deploy script:

```bash
# Ensure Docker daemon is running
nu docker start

# Authenticate Docker with Nubank's registry (tokens expire ~12h)
nu docker login

# Authenticate npm (needed for Docker build with private packages)
nu codeartifact login npm

# Deploy (handled by the AI Hosting plugin)
bash <plugin-path>/scripts/deploy.sh <project-name> $(pwd)
```

The deploy script provisions infrastructure (ECR, DynamoDB table, ECS service), builds the Docker image with `--platform linux/amd64`, pushes to ECR, and deploys to ECS Fargate.

Result: app is live at `https://vibe.nubankdev.com/<project-name>/`

## Project Structure

```
├── server/
│   ├── app.js                Express factory: createApp(db)
│   ├── db.js                 DynamoDB SDK v3 client (single-table PK/SK)
│   └── index.js              Entry: wires db → app → listen + graceful shutdown
├── src/
│   ├── main.tsx              Entry: BrowserRouter + basename
│   ├── App.tsx               Root: providers chain (Theme > System > Ant > Layout)
│   ├── config.ts             BASE_PATH + api() helper
│   ├── system.tsx            SystemContext (dependency injection for ServerClient)
│   ├── routes.tsx            React Router (lazy loading)
│   ├── protocols/            Interfaces (ServerClient)
│   ├── infra/                Implementations (httpServerClient via fetch)
│   ├── diplomat/
│   │   ├── serverClient.ts   Domain-named helpers over ServerClient
│   │   └── presentation/     UI shell
│   │       ├── layout/       App shell with <Outlet />
│   │       ├── pages/        One folder per route (e.g. pages/Welcome/)
│   │       ├── components/   Reusable UI (ErrorBoundary, NuLogo)
│   │       ├── context/      ThemeContext (dark mode)
│   │       ├── hooks/        useApi
│   │       ├── i18n/         i18next setup + locales (en, es, pt-BR)
│   │       ├── theme/        nuds.ts (Nu Design System tokens)
│   │       └── styles/       Global CSS + fonts
│   ├── controllers/          Action orchestrators
│   ├── factories/            Composition root (makeSystem)
│   ├── adapters/             Wire-to-model converters
│   ├── models/               Domain models (camelCase)
│   └── wire/                 API response types (snake_case)
├── Dockerfile                3-stage multi-stage build for AI Hosting
├── docker-compose.yml        DynamoDB Local for dev
├── vite.config.ts            Vite 8 + React plugin + BASE_PATH proxy
├── vitest.config.ts          Test config (jsdom for client, node for server)
├── tsconfig.json             Strict TS with @/* path alias
├── .eslintrc.cjs             ESLint 8 + TypeScript rules
├── .nvmrc                    Node version hint (nvm use)
├── .npmrc                    engine-strict=true
├── CLAUDE.md                 Agent context file
└── package.json
```

## Architecture

The client uses a **diplomat/hexagonal** pattern:

- **protocols/** — Interfaces that define what the app needs (e.g. `ServerClient`)
- **infra/** — Concrete implementations (HTTP fetch client)
- **diplomat/** — Domain helpers + presentation layer (UI components, theme, i18n)
- **adapters/** — Convert between wire types and domain models
- **models/** — UI-friendly domain types
- **wire/** — Raw API response/request shapes
- **system.tsx** — React context that injects the `ServerClient` into the component tree

## Environment Variables

| Variable | Description | Default |
|----------|------------|---------|
| `BASE_PATH` | URL prefix for all routes | `/template-app` |
| `PORT` | Server listen port | `3001` (dev) / `80` (Docker) |
| `DYNAMODB_TABLE` | DynamoDB table name | `local-dev-table` |
| `DYNAMODB_ENDPOINT` | DynamoDB endpoint (local dev) | _(unset = AWS default)_ |
| `VITE_BASE_PATH` | Vite base path (must match `BASE_PATH`) | `/template-app` |

## AI Hosting Guardrails

- Health checks at `GET /` and `GET /health` (outside BASE_PATH)
- All app routes under `BASE_PATH`
- DynamoDB only — no filesystem persistence
- Single-table design with PK/SK string keys
- Docker image built for `linux/amd64`
- `PORT=80` in production
- Graceful shutdown on SIGTERM/SIGINT

## Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| `npm install` fails with 401/403 | npm token expired | `nu codeartifact login npm` then retry |
| `nu: command not found` | nucli not installed | Ask your squad or IT team about installing nucli |
| `docker: command not found` | Docker not installed | `nu docker install` then `nu docker start` |
| `docker compose` not found | Compose not bundled with Colima | Use `docker run` directly (see Local Development above) |
| `docker` daemon not running | Colima stopped | `nu docker start` (add `--memory=8` if OOM) |
| `docker push` fails with auth error | Docker registry token expired | `nu docker login` then retry |
| Build fails on Node 20.11 | Node too old for Vite 8 | Upgrade to Node >= 20.20 (`nvm install 20` / `nvm use`) |
| Docker out-of-memory errors | Colima needs more RAM | `nu docker stop && nu docker start --memory=8` |
