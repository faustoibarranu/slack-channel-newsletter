# AI Lab Webapp Template -- Technical Architecture

## Overview

This is a full-stack web app template for **AI Hosting**, Nubank's internal application platform. A single Docker container runs an Express server that serves both the REST API and the React SPA. Data lives in DynamoDB. The platform handles infrastructure (ECS Fargate, ALB, ECR, CloudWatch).

```
                    Internet
                       |
                  [ ALB / HTTPS ]
                       |
              /<project-name>/*
                       |
            +-----------------------+
            |   Docker Container    |
            |   (ECS Fargate)       |
            |                       |
            |   node server/index.js|
            |         |             |
            |    Express (port 80)  |
            |     /    |    \       |
            |   API  Static  SPA    |
            |    |   (dist/) fallback|
            |    |                  |
            |  DynamoDB             |
            +-----------------------+
```

---

## How the server works

### Single process, multiple roles

The Express server (`server/index.js`) does everything in one process:

1. **Health checks** -- `GET /` and `GET /health` return 200. These are outside `BASE_PATH` because the ALB health checker hits them directly.

2. **REST API** -- All endpoints live under `${BASE_PATH}/api/*`. Currently: CRUD for items (`GET`, `POST`, `GET /:id`, `DELETE /:id`). The API talks to DynamoDB via `server/db.js`.

3. **Static files** -- `express.static` serves the Vite build output (`dist/`) under `BASE_PATH`.

4. **SPA fallback** -- Any `GET ${BASE_PATH}/*` that doesn't match a static file returns `dist/index.html`. This enables React Router client-side routing.

5. **Bare path redirect** -- `GET ${BASE_PATH}` (without trailing slash) redirects to `${BASE_PATH}/`.

### The order of Express middleware matters

```
Health checks (outside BASE_PATH)
    ↓
API routes (under BASE_PATH/api/*)
    ↓
Static files (under BASE_PATH, from dist/)
    ↓
SPA fallback (under BASE_PATH/*, returns index.html)
    ↓
Bare path redirect (BASE_PATH → BASE_PATH/)
```

If you put the SPA fallback before the API routes, API calls would get `index.html` instead of JSON.

### Factory pattern for testability

`server/app.js` exports a `createApp(db)` factory. The real entry point (`server/index.js`) passes the real DynamoDB client. Tests pass a mock object instead:

```
Production:  server/index.js  → createApp(realDb)  → listens on PORT
Tests:       routes.test.ts   → createApp(mockDb)  → supertest (no PORT needed)
```

### Graceful shutdown

When Fargate sends SIGTERM (during deploys or scale-down), the server:
1. Stops accepting new connections
2. Closes the DynamoDB client
3. Exits cleanly

---

## How DynamoDB works

### Single-table design

AI Hosting provisions **one table** per project. All entities share it, differentiated by key prefixes:

```
Table: <project-name>-table
┌──────────────┬──────────────────┬────────────────────────────┐
│ PK (String)  │ SK (String)      │ Attributes                 │
├──────────────┼──────────────────┼────────────────────────────┤
│ ITEM         │ ITEM#abc-123     │ name, createdAt, updatedAt │
│ ITEM         │ ITEM#def-456     │ name, createdAt, updatedAt │
│ USER         │ USER#ghi-789     │ email, role                │
│ CONFIG       │ SETTING#theme    │ value                      │
└──────────────┴──────────────────┴────────────────────────────┘
```

- **PK** (partition key) groups related items. Querying `PK = 'ITEM'` returns all items.
- **SK** (sort key) uniquely identifies each item. `ITEM#<uuid>` enables get-by-id.
- New entity types add a new PK prefix (e.g. `USER`), not a new table.

### AWS SDK v3

The template uses `@aws-sdk/lib-dynamodb` (DocumentClient), which handles marshalling automatically. In local dev, `DYNAMODB_ENDPOINT=http://localhost:8000` points to DynamoDB Local (a Docker container).

---

## How the frontend works

### Diplomat / Hexagonal Architecture

The frontend is not a flat `src/components` structure. It uses **layered architecture** inspired by hexagonal (ports and adapters) design:

```
┌─────────────────────────────────────────────────────┐
│                    Presentation                      │
│  (React components, pages, layout, hooks, i18n)     │
│                        │                             │
│                    Diplomat                           │
│  (domain helpers: listItems, addItem, fetchItem)     │
│           │                    │                     │
│       Adapters            Controllers                │
│  (wireToItem)        (orchestrate actions)           │
│       │    │                                         │
│    Wire   Models                                     │
│  (snake)  (camelCase)                                │
│                        │                             │
│                    Protocols                          │
│  (ServerClient interface)                            │
│                        │                             │
│                      Infra                           │
│  (httpServerClient -- fetch implementation)          │
└─────────────────────────────────────────────────────┘
                         │
                    Express API
```

**Why?** This lets you:
- Swap the HTTP client without touching UI code (protocols/infra separation)
- Test diplomat functions with mock ServerClient (no real API needed)
- Keep API response shapes (snake_case) separate from UI types (camelCase)
- Add new data sources without changing existing components

### Data flow: API call to screen

```
1. Component calls:        listItems(serverClient)           [diplomat]
2. Diplomat calls:         serverClient.getItems()            [protocol method]
3. Infra executes:         fetch('/project/api/items')        [HTTP]
4. Express responds:       [{ id, created_at, updated_at }]  [wire format]
5. Diplomat converts:      wireToItem(response)               [adapter]
6. Component receives:     [{ id, createdAt, updatedAt }]     [model format]
```

### Dependency Injection

Components never import `infra/` directly. Instead:

1. `factories/system.ts` builds the `ServerClient` (composition root)
2. `App.tsx` calls `makeSystem()` and passes it to `SystemProvider`
3. Any component calls `useSystem()` to get the `ServerClient`
4. Diplomat functions receive `ServerClient` as a parameter (pure, testable)

### Routing

`routes.tsx` uses React Router with lazy loading:

- Routes are nested inside `<AppLayout />`, which renders `<Outlet />`
- Pages are lazy-loaded with `React.lazy(() => import(...))`
- `<Suspense>` shows a spinner while chunks load
- New pages: create folder in `pages/`, add `<Route>` in `routes.tsx`

### i18n (Internationalization)

All user-facing text goes through `i18next`. Three locales ship by default:
- `en.ts` (English, source of truth)
- `es.ts` (Spanish)
- `pt-BR.ts` (Portuguese)

The language selector in the header switches locale. Ant Design's built-in texts (pagination, empty states, etc.) also switch via `ConfigProvider locale`.

### Theming

The Nu Design System palette (`nuds.ts`) defines colors for light and dark modes. `buildTheme(isDark)` returns an Ant Design `ThemeConfig` that sets primary, success, warning, error, and component-specific tokens. Dark mode preference is persisted to `localStorage`.

---

## How dev mode works

Two processes run concurrently:

```
┌─────────────────────┐     ┌─────────────────────┐
│  Vite (port 5173)   │     │  Express (port 3001) │
│  - Serves React app │     │  - Serves API        │
│  - Hot module reload │     │  - Talks to DynamoDB │
│  - Proxies /api to  │────>│    Local             │
│    Express           │     │                      │
└─────────────────────┘     └─────────────────────┘
                                     │
                            ┌────────────────┐
                            │ DynamoDB Local  │
                            │ (Docker :8000)  │
                            └────────────────┘
```

- **Vite** on port 5173: serves the React app with HMR (hot module replacement). When you edit a `.tsx` file, the browser updates instantly without a full reload.
- **Express** on port 3001: serves the REST API. Nodemon watches `server/` and restarts on changes.
- **Vite proxy**: `vite.config.ts` proxies `${basePath}/api/*` requests from port 5173 to port 3001, so the browser makes same-origin requests.
- **DynamoDB Local**: a Docker container running Amazon's local DynamoDB on port 8000. Data is in-memory (lost when container stops).

Start everything: `DYNAMODB_ENDPOINT=http://localhost:8000 npm run dev`

---

## How deploy works

### Dockerfile (3-stage multi-stage build)

```
Stage 1 "deps":   npm ci --omit=dev        → production node_modules only
Stage 2 "build":  npm ci + vite build      → dist/ (compiled frontend)
Stage 3 "runtime": copy node_modules from deps
                   copy dist/ from build
                   copy server/
                   CMD node server/index.js
```

The final image is ~180MB (Alpine + production deps + compiled frontend). No dev dependencies, no source code, no TypeScript.

### Deploy script

Before deploying, ensure your Nubank tokens are fresh:
- `nu codeartifact login npm` -- refreshes npm registry token (needed for Docker build)
- `nu docker login` -- refreshes Docker registry auth (needed for push)

`deploy.sh` handles the full pipeline:

1. **Provision** -- POST to Platform API creates CloudFormation stack (ECR repo, DynamoDB table, ECS service at scale 0)
2. **Build** -- `docker build --platform linux/amd64` with `.npmrc` secret for private npm registry
3. **Push** -- ECR login + `docker push`
4. **Deploy** -- POST to Platform API updates stack (scale 1 + force new ECS deployment)
5. **Wait** -- Polls until the stack stabilizes

Result: app is live at `https://vibe.nubankdev.com/<project-name>/`

### What the platform injects

The ECS task definition sets these environment variables automatically:
- `BASE_PATH=/<project-name>` -- all routes live under this prefix
- `DYNAMODB_TABLE=<project-name>-table` -- the provisioned table name
- `PORT=80` -- the container port

The app code reads these from `process.env` and never hardcodes them.

---

## How testing works

### Test stack

- **Vitest** -- test runner (compatible with Jest API, but faster with Vite)
- **Testing Library** -- render React components in jsdom, query by text/role
- **supertest** -- HTTP assertions against Express without starting a real server

### Two environments

| Test type | Environment | What's mocked |
|-----------|-------------|---------------|
| Client (components, hooks) | `jsdom` (simulated browser) | `fetch`, `localStorage`, `matchMedia` |
| Server (routes) | `node` (real Node.js) | `db` object via `createApp(mockDb)` |

### Key pattern: server tests use DI, not module mocks

```typescript
// The factory accepts a mock db -- no vi.mock needed for CJS modules
const db = { getAllItems: vi.fn(), getItem: vi.fn(), ... };
const app = createApp(db);

// Test with supertest
await request(app).get('/template-app/api/items').expect(200);
```

### 42 tests across 8 suites

- Server routes: health checks, CRUD success/error paths
- httpServerClient: fetch mocking, URL building, error handling
- diplomat/serverClient: wire-to-model conversion
- useApi hook: loading/error/success states
- ThemeContext: toggle, localStorage persistence
- WelcomePage: renders content from i18n
- ErrorBoundary: catches errors, recovery button

---

## Project structure summary

```
template-ai-lab-webapp/
├── server/                      # Backend (CJS, plain JavaScript)
│   ├── app.js                   # Express factory: createApp(db)
│   ├── db.js                    # DynamoDB client + CRUD
│   └── index.js                 # Entry: wires db → app → listen
├── src/                         # Frontend (TypeScript, ESM)
│   ├── protocols/               # Interfaces (ServerClient)
│   ├── infra/                   # HTTP implementation (fetch)
│   ├── diplomat/                # Domain helpers + presentation
│   │   ├── serverClient.ts      # wire → adapter → model
│   │   └── presentation/
│   │       ├── layout/          # App shell (header + Outlet)
│   │       ├── pages/           # One folder per route
│   │       ├── components/      # Reusable UI (ErrorBoundary, NuLogo)
│   │       ├── context/         # ThemeContext
│   │       ├── hooks/           # useApi
│   │       ├── i18n/            # 3 locales
│   │       ├── theme/           # Nu Design System tokens
│   │       └── styles/          # CSS + fonts
│   ├── controllers/             # Action orchestrators
│   ├── factories/               # Composition root (makeSystem)
│   ├── adapters/                # Wire-to-model converters
│   ├── models/                  # Domain types (camelCase)
│   ├── wire/                    # API shapes (snake_case)
│   ├── config.ts                # BASE_PATH + api() helper
│   ├── system.tsx               # DI context (SystemProvider)
│   ├── routes.tsx               # React Router (lazy loading)
│   ├── App.tsx                  # Provider chain
│   └── main.tsx                 # BrowserRouter entry
├── Dockerfile                   # 3-stage build for production
├── docker-compose.yml           # DynamoDB Local for dev
├── vite.config.ts               # Vite + proxy + chunk splitting
├── vitest.config.ts             # Test config (jsdom/node)
├── tsconfig.json                # TypeScript strict + @/* alias
├── .eslintrc.cjs                # ESLint + TypeScript rules
└── CLAUDE.md                    # Agent context file
```
