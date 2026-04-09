# CLAUDE.md

Full-stack web app template for AI Hosting (Nubank). Express + DynamoDB backend, React + Ant Design frontend with diplomat/hexagonal architecture. AI agents clone this and build on top of it.

For detailed architecture diagrams and explanations, see @docs/ARCHITECTURE.md

## Commands

```bash
npm run dev                # Express (3001) + Vite (5173) concurrently
npm run build              # Production build → dist/
npm test                   # Vitest (42 tests, 8 suites)
npm run lint               # ESLint
npx tsc --noEmit           # Type-check
```

Local dev requires DynamoDB Local. All npm dependencies are public packages — nucli auth is NOT required for npm install.

```bash
npm install                          # All deps are public; works without nucli auth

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

## Verify before finishing

After any change, run these in order. All must pass:

```bash
npx tsc --noEmit && npm run lint && npm test && npm run build
```

## Architecture

**Server** (`server/`, CJS): `createApp(db)` factory in `app.js`, DynamoDB CRUD in `db.js`, entry + shutdown in `index.js`.

**Client** (`src/`, TypeScript ESM): diplomat/hexagonal layers:

| Layer | Path | What goes here |
|-------|------|----------------|
| protocols | `src/protocols/` | `ServerClient` interface. Returns wire types. |
| wire | `src/wire/in/` | API response shapes (snake_case: `ItemResponse`) |
| models | `src/models/` | Domain types (camelCase: `Item`) |
| adapters | `src/adapters/` | Wire-to-model converters (`wireToItem`) |
| infra | `src/infra/` | `httpServerClient.ts` -- fetch-based `ServerClient` |
| diplomat | `src/diplomat/serverClient.ts` | Calls infra, converts wire -> model via adapters |
| controllers | `src/controllers/` | Multi-step action orchestrators |
| factories | `src/factories/system.ts` | Composition root: `makeSystem()` |
| presentation | `src/diplomat/presentation/` | layout, pages, components, hooks, i18n, theme, styles |

**Presentation** is split into:
- `layout/` -- app shell with `<Outlet />`
- `pages/` -- one folder per route (e.g. `pages/Welcome/index.tsx`)
- `components/` -- reusable pieces (`ErrorBoundary`, `Common/NuLogo`)

**Path alias**: `@/*` resolves to `src/*`. Use for all cross-layer imports.

## Key conventions

- All imports use `@/` alias: `import type { ServerClient } from '@/protocols'`
- Server is CJS (`require`), client is ESM (`import`)
- Wire types use snake_case, models use camelCase, adapters convert between them
- All user-facing strings use `t()` from i18next. Update all 3 locales (en, es, pt-BR)
- API URLs use `config.api('/path')`, never hardcoded strings
- Ant Design 6 -- theme via `ConfigProvider` tokens in `nuds.ts`, not raw CSS
- DynamoDB single-table -- all entities share one table with PK/SK prefixes

## Adding features

**New page**: Create `src/diplomat/presentation/pages/MyPage/index.tsx` + `__tests__/`. Add lazy `<Route>` in `src/routes.tsx`.

**New API endpoint**: `server/app.js` route + `server/db.js` function + `src/wire/in/` type + `src/models/` type + `src/adapters/` converter + update `ServerClient` in `src/protocols/` + implement in `src/infra/` + diplomat wrapper.

**New DynamoDB entity**: New PK prefix in `server/db.js` (e.g. `USER#`). Same table.

## Testing patterns

- Server tests: `createApp(mockDb)` + supertest. No real DynamoDB needed.
- Client tests: wrap with `ThemeProvider` + `MemoryRouter`, import `@/diplomat/presentation/i18n`.
- Mock fetch with `vi.stubGlobal('fetch', vi.fn())`.
- Mock config with `vi.mock('@/config', () => ({ ... }))`.
- Tests co-locate in `__tests__/` next to source.

## Nubank tooling (nucli)

- **`nu docker install`** installs Docker + Colima (one-time). Removes Docker Desktop if present.
- **`nu docker start`** starts Docker daemon via Colima. Use `--memory=8` for more RAM.
- **`nu docker stop`** stops Docker daemon.
- **`nu docker login`** refreshes Docker registry auth (~12h expiry). Run before `docker build`/`docker push`.
- **`nu docker test`** verifies Docker is working.
- **`nu codeartifact login npm`** refreshes npm registry token (~12h expiry). Not needed — all template deps are public and `.npmrc` pins the public registry.
- **`nu --version`** to check if nucli is installed. If missing, ask squad/IT.
- **`nu doctor`** for general diagnostics.

## Gotchas

- **Express route order matters**: health checks -> API -> static -> SPA fallback -> bare redirect. Wrong order = API returns HTML.
- **`npm install` fails**: check network connectivity and Node version (>= 20.20). The project `.npmrc` pins the public registry, so auth issues should not occur.
- **Docker not installed or not running**: run `nu docker install` (one-time) then `nu docker start`. Nubank uses Colima, not Docker Desktop.
- **`docker compose` is NOT available** with Colima. Always use `docker run` for DynamoDB Local.
- **`--region local` is required** for DynamoDB Local CLI commands.
- **ESLint is v8** (`.eslintrc.cjs` format). ESLint v9 uses `eslint.config.js` and is incompatible.
- **Server tests can't use `vi.mock` for CJS modules**: use `createApp(mockDb)` DI pattern instead.
- **ErrorBoundary test recovery**: use module-level mutable variable, not React prop (React caches element props in the tree).
- **ThemeContext persists to localStorage** (`app-theme` key). Tests should call `localStorage.clear()` in `beforeEach`.
- **Node >=20.20 is required**. Older 20.x (e.g. 20.11) breaks Vite and other deps. `.npmrc` has `engine-strict=true` so `npm install` will fail on wrong versions.

## AI Hosting constraints (non-negotiable)

1. Health at `GET /` and `GET /health` (outside BASE_PATH)
2. All routes under `process.env.BASE_PATH`
3. DynamoDB only -- no filesystem persistence
4. Multi-stage Dockerfile, `node:20-alpine`, `PORT=80`
5. Graceful shutdown on SIGTERM/SIGINT

## Environment variables

| Variable | Default | Notes |
|----------|---------|-------|
| `BASE_PATH` | `/template-app` | All routes live under this |
| `PORT` | `3001` / `80` | Dev / Docker |
| `DYNAMODB_TABLE` | `local-dev-table` | Platform injects in prod |
| `DYNAMODB_ENDPOINT` | _(unset)_ | Set to `http://localhost:8000` for local dev |
| `VITE_BASE_PATH` | `/template-app` | Must match `BASE_PATH` |
