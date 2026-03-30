# TuringLab Webapp Template

Full-stack web app template for **TuringHosting** with React 18, Ant Design, Express, DynamoDB, and a diplomat/hexagonal client architecture.

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Ant Design 6, i18next, Vite 5 |
| Backend | Express 4, Node 20 |
| Database | DynamoDB (single-table, AWS SDK v3) |
| Infra | Docker (multi-stage), ECS Fargate via TuringHosting |

## Quick Start

### Prerequisites

- Node.js >= 20
- Docker (for DynamoDB Local)

### Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start DynamoDB Local (pick one)
docker compose up -d                     # if Docker Compose v2 is available
# OR
docker run -d --name dynamodb-local -p 8000:8000 \
  amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory

# 3. Create the local dev table
aws dynamodb create-table \
  --endpoint-url http://localhost:8000 \
  --table-name local-dev-table \
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --region local

# 4. Start dev servers
DYNAMODB_ENDPOINT=http://localhost:8000 npm run dev
```

- Vite dev server: http://localhost:5173/template-app/
- Express API: http://localhost:3001/template-app/api/items

### Deploy

Build the Docker image and deploy via TuringHosting deploy script:

```bash
bash <plugin-path>/scripts/deploy.sh <project-name> $(pwd)
```

## Project Structure

```
├── server/
│   ├── index.js              Express server (health, API, static, SPA)
│   └── db.js                 DynamoDB SDK v3 client (single-table PK/SK)
├── src/
│   ├── main.tsx              Entry: BrowserRouter + basename
│   ├── App.tsx               Root: providers chain (Theme > System > Ant > Layout)
│   ├── config.ts             BASE_PATH + api() helper
│   ├── system.tsx            SystemContext (dependency injection for ServerClient)
│   ├── protocols/            Interfaces (ServerClient, Item)
│   ├── infra/                Implementations (httpServerClient via fetch)
│   ├── diplomat/
│   │   ├── serverClient.ts   Domain-named helpers over ServerClient
│   │   └── presentation/     UI shell
│   │       ├── components/   Layout, WelcomePage, ErrorBoundary, NuLogo
│   │       ├── context/      ThemeContext (dark mode)
│   │       ├── hooks/        useApi
│   │       ├── i18n/         i18next setup + locales (en, es, pt-BR)
│   │       ├── theme/        nuds.ts (Nubank Ant Design tokens)
│   │       └── styles/       Global CSS + fonts
│   ├── adapters/             Wire-to-model converters (stub)
│   ├── models/               Domain models (stub)
│   └── wire/                 API response types (stub)
├── index.html                Vite HTML entry
├── vite.config.ts            Vite 5 + React plugin + BASE_PATH proxy
├── tsconfig.json             Strict TS with path aliases
├── Dockerfile                3-stage multi-stage build for TuringHosting
├── docker-compose.yml        DynamoDB Local for dev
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

## TuringHosting Guardrails

- Health checks at `GET /` and `GET /health` (outside BASE_PATH)
- All app routes under `BASE_PATH`
- DynamoDB only — no filesystem persistence
- Single-table design with PK/SK string keys
- Docker image built for `linux/amd64`
- `PORT=80` in production
