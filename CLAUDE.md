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
| **protocols** | `src/protocols/` | Interfaces — `ServerClient`, `Item`. No implementations. |
| **infra** | `src/infra/` | `httpServerClient.ts` — `fetch()`-based `ServerClient` implementation. Uses `config.api()` for URL building. |
| **diplomat** | `src/diplomat/` | Domain helpers (`serverClient.ts`) + entire presentation layer. |
| **presentation** | `src/diplomat/presentation/` | React components, theme, i18n, hooks, styles. |
| **adapters** | `src/adapters/` | Wire-to-model converters (stub — extend when adding features). |
| **models** | `src/models/` | Domain types (stub). |
| **wire** | `src/wire/` | API response/request shapes (stub). |

Key files:
- `src/config.ts` — `BASE_PATH` from `import.meta.env.BASE_URL` + `api()` helper.
- `src/system.tsx` — `SystemProvider` / `useSystem()` — React context for dependency injection of `ServerClient`.
- `src/App.tsx` — Provider chain: ThemeProvider → SystemProvider → Ant ConfigProvider → Layout → Page.
- `src/main.tsx` — `BrowserRouter` with `basename={BASE_PATH}`.

### Path aliases

Both `tsconfig.json` and `vite.config.ts` define aliases: `diplomat/*`, `protocols/*`, `infra/*`, `adapters/*`, `models/*`, `wire/*` — all resolve to `src/<name>/*`. Use bare aliases in imports (e.g. `import { useTheme } from 'diplomat/presentation/context/ThemeContext'`).

## Coding conventions

- **TypeScript strict mode** — `noUnusedLocals`, `noUnusedParameters`, `strict: true`.
- **Server is CJS** (`require`/`module.exports`), **client is ESM** (`import`/`export`).
- **Ant Design 6** — Use `ConfigProvider` tokens, not raw CSS for theming. The Nu palette is in `src/diplomat/presentation/theme/nuds.ts`.
- **i18n** — All user-facing strings go through `useTranslation()` / `t()`. Locales live in `src/diplomat/presentation/i18n/locales/{en,es,pt-BR}.ts`. Always update all three.
- **No hardcoded paths** — Use `config.api('/path')` for API URLs. Use `BASE_PATH` from config, never a string literal.
- **DynamoDB single-table** — All entities use the same table. Prefix PK/SK with entity name (e.g. `USER#`, `ITEM#`).
- **Express route order matters** — Health checks first, then API, then static, then SPA fallback, then bare-path redirect.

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

1. **New page** — Add a route in `App.tsx` using `react-router-dom`. Put the component in `src/diplomat/presentation/components/`.
2. **New API endpoint** — Add the route in `server/app.js` under `${BASE_PATH}/api/`. Add corresponding db function in `server/db.js`. Update `ServerClient` interface in `src/protocols/ServerClient.ts` and implement in `src/infra/httpServerClient.ts`.
3. **New DynamoDB entity** — Add new PK prefix (e.g. `USER#`) in `server/db.js`. Keep the same table.
4. **New i18n strings** — Add keys to all three locale files (`en.ts`, `es.ts`, `pt-BR.ts`).
5. **New test** — Co-locate in `__tests__/` next to the source file. Server tests inject mock db via `createApp()`.
