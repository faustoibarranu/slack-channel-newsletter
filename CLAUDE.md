# CLAUDE.md — Agent Context for TuringLab Webapp Template

## What is this project?

A full-stack web app template for **TuringHosting** (Nubank's internal app platform). It combines an Express + DynamoDB backend with a React + Ant Design frontend using a diplomat/hexagonal architecture. This template is the starting point for new projects — an AI agent (Cursor, Claude Code, etc.) clones it and modifies it to build the user's desired application.

## Commands

```bash
npm run dev            # Start Express (3001) + Vite (5173) concurrently
npm run build          # Vite production build → dist/
npm run start          # Start Express only (serves dist/ + API)
npm test               # Run all tests (Vitest)
npm run test:watch     # Run tests in watch mode
npm run lint           # ESLint (TypeScript + React rules)
npx tsc --noEmit       # Type-check without emitting
```

DynamoDB Local is required for API endpoints during `npm run dev`:

```bash
docker run -d --name dynamodb-local -p 8000:8000 \
  amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory

aws dynamodb create-table \
  --endpoint-url http://localhost:8000 --region local \
  --table-name local-dev-table \
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST

DYNAMODB_ENDPOINT=http://localhost:8000 npm run dev
```

## Architecture

### Server (CJS — `server/`)

- `server/app.js` — Express app factory (`createApp(db)`). Registers health checks at `/` and `/health`, REST API at `${BASE_PATH}/api/*`, static serving + SPA fallback from `dist/`.
- `server/db.js` — DynamoDB CRUD. Single-table design: `PK = 'ITEM'`, `SK = 'ITEM#<uuid>'`. Exports `getAllItems`, `getItem`, `createItem`, `deleteItem`, `close`.
- `server/index.js` — Entry point. Wires `db` into `createApp`, starts listening, handles graceful shutdown (SIGTERM/SIGINT).

### Client (TypeScript — `src/`)

Follows a **diplomat/hexagonal** pattern with strict layer separation:

| Layer | Path | Purpose |
|-------|------|---------|
| **protocols** | `src/protocols/` | Interfaces — `ServerClient`. No implementations. |
| **infra** | `src/infra/` | `httpServerClient.ts` — `fetch()`-based `ServerClient` implementation. Returns wire types. |
| **diplomat** | `src/diplomat/` | Domain helpers (`serverClient.ts`) — calls infra, converts wire → model via adapters. |
| **presentation** | `src/diplomat/presentation/` | All UI: layout, pages, components, theme, i18n, hooks, styles. |
| **controllers** | `src/controllers/` | Action orchestrators — coordinate multi-step flows (API + UI feedback + navigation). |
| **factories** | `src/factories/` | Composition root — `makeSystem()` builds the System (DI wiring). |
| **adapters** | `src/adapters/` | Wire-to-model converters (`wireToItem`). |
| **models** | `src/models/` | Domain types — camelCase, UI-friendly (`Item`). |
| **wire** | `src/wire/` | API response shapes — snake_case, server-aligned (`ItemResponse`). |

Key files:
- `src/config.ts` — `BASE_PATH` from `import.meta.env.BASE_URL` + `api()` helper.
- `src/system.tsx` — `SystemProvider` / `useSystem()` — React context for dependency injection.
- `src/factories/system.ts` — `makeSystem()` — composition root that builds infra and returns the System.
- `src/routes.tsx` — React Router routes with `React.lazy` + `Suspense`. Layout uses `<Outlet />`.
- `src/App.tsx` — Provider chain: ThemeProvider → SystemProvider → ConfigProvider → ErrorBoundary → Router.
- `src/main.tsx` — `BrowserRouter` with `basename={BASE_PATH}`.

### Presentation structure

```
src/diplomat/presentation/
├── layout/          # App shell (header, content area, Outlet)
├── pages/           # One folder per route (e.g. pages/Welcome/index.tsx)
├── components/      # Reusable UI pieces (ErrorBoundary, Common/NuLogo)
├── context/         # ThemeContext (dark mode, persisted to localStorage)
├── hooks/           # useApi and custom hooks
├── i18n/            # i18next setup + locales (en, es, pt-BR)
├── theme/           # nuds.ts (Nu palette + Ant Design tokens)
└── styles/          # Global CSS, fonts
```

### Data flow (hexagonal)

```
Server API → infra/httpServerClient (fetch, returns wire types)
  → diplomat/serverClient (calls infra, converts via adapters)
    → wire/ItemResponse → adapters/wireToItem → models/Item
      → presentation (consumes domain models)
```

### Path alias

`@/*` resolves to `src/*`. Use it for ALL cross-layer imports:

```typescript
import type { ServerClient } from '@/protocols';
import { useTheme } from '@/diplomat/presentation/context/ThemeContext';
import { makeSystem } from '@/factories/system';
```

Configured in `tsconfig.json`, `vite.config.ts`, and `vitest.config.ts`.

## Coding conventions

- **TypeScript strict mode** — `noUnusedLocals`, `noUnusedParameters`, `strict: true`.
- **Server is CJS** (`require`/`module.exports`), **client is ESM** (`import`/`export`).
- **Ant Design 6** — Use `ConfigProvider` tokens, not raw CSS for theming. The Nu palette is in `src/diplomat/presentation/theme/nuds.ts`.
- **i18n** — All user-facing strings go through `useTranslation()` / `t()`. Locales live in `src/diplomat/presentation/i18n/locales/{en,es,pt-BR}.ts`. Always update all three.
- **No hardcoded paths** — Use `config.api('/path')` for API URLs. Use `BASE_PATH` from config, never a string literal.
- **DynamoDB single-table** — All entities use the same table. Prefix PK/SK with entity name (e.g. `USER#`, `ITEM#`).
- **Express route order matters** — Health checks first, then API, then static, then SPA fallback, then bare-path redirect.
- **Wire types use snake_case** (matching API), **models use camelCase** (matching UI). Adapters convert between them.

## Testing

Tests use **Vitest** with `@testing-library/react`. Config is in `vitest.config.ts`.

- `src/**/__tests__/*.test.{ts,tsx}` — Client tests (jsdom environment).
- `server/__tests__/*.test.ts` — Server tests (node environment, uses `supertest`).
- Server tests use DI: `createApp(mockDb)` — no real DynamoDB needed.
- Run `npm test` before committing. All tests must pass.

## TuringHosting constraints

These are non-negotiable platform requirements:

1. **Health endpoints** — `GET /` and `GET /health` must return 200, outside `BASE_PATH`.
2. **BASE_PATH** — All app routes (UI + API) live under `process.env.BASE_PATH`. Never hardcode it.
3. **DynamoDB only** — No filesystem persistence, no SQLite, no Postgres. Use single-table design.
4. **Docker** — Multi-stage Dockerfile, `node:20-alpine`, `PORT=80`, `CMD ["node", "server/index.js"]`.
5. **No secrets in code** — Use environment variables. `.env` is gitignored.
6. **Graceful shutdown** — Handle SIGTERM/SIGINT, close server and DB connections.

## Environment variables

| Variable | Description | Default |
|----------|------------|---------|
| `BASE_PATH` | URL prefix for all routes | `/template-app` |
| `PORT` | Server listen port | `3001` (dev) / `80` (Docker) |
| `DYNAMODB_TABLE` | DynamoDB table name | `local-dev-table` |
| `DYNAMODB_ENDPOINT` | DynamoDB endpoint (set for local dev) | _(unset = AWS default)_ |
| `VITE_BASE_PATH` | Vite base path (must match `BASE_PATH`) | `/template-app` |

## When extending this template

1. **New page** — Create `src/diplomat/presentation/pages/MyPage/index.tsx`. Add a `<Route>` in `src/routes.tsx`. Lazy-load with `React.lazy`.
2. **New API endpoint** — Add the route in `server/app.js`. Add db function in `server/db.js`. Add wire type in `src/wire/in/`. Add model in `src/models/`. Add adapter in `src/adapters/`. Update `ServerClient` in `src/protocols/` and implement in `src/infra/`.
3. **New DynamoDB entity** — Add new PK prefix (e.g. `USER#`) in `server/db.js`. Keep the same table.
4. **New i18n strings** — Add keys to all three locale files (`en.ts`, `es.ts`, `pt-BR.ts`).
5. **New test** — Co-locate in `__tests__/` next to the source file. Server tests inject mock db via `createApp()`.
6. **New controller** — Create in `src/controllers/` for multi-step actions (API call + notification + navigation).
