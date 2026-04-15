---
name: webapp-frontend
description: Frontend architecture and patterns for AI Lab web apps. Diplomat/hexagonal layers, @/* path alias, React Router with lazy loading, i18n, Ant Design via Nu theme, SystemProvider DI, wire/adapter/model flow. Use when writing or modifying frontend code.
---

# Frontend Patterns

Reference skill for writing frontend code in AI Lab apps. Invoke this skill when creating or modifying React components, pages, routing, API calls, or anything under `src/`.

For UI component patterns and theming, invoke **ant-design** when `planning.uiApproach` is `"ant-design"` or absent; when it is `"creative"`, invoke **high-end-visual-design**, **design-taste-frontend**, **stitch-design-taste**, and **full-output-enforcement**. **Always invoke typescript-pro** for typing patterns.

## When to use

- Creating new pages or components
- Setting up or modifying routing
- Making API calls from the frontend
- Adding or modifying i18n strings
- Understanding where to put new code
- User asks about the frontend architecture

## Core rules

1. **BASE_PATH-aware** — All links, API calls, and router config must respect the base path. Never hardcode `/` as the root.
2. **TypeScript strict** — No `any`. Typed props interfaces. Typed API response shapes.
3. **Diplomat/hexagonal layers** — Respect the layer boundaries (see Architecture below).
4. **i18n everything** — All user-facing strings go through `t()` or `<Trans>`. Update all 3 locales.
5. **UI components** — When `planning.uiApproach` is `"ant-design"` (or absent): use antd components, not raw HTML elements, and theme via `ConfigProvider` tokens. When `planning.uiApproach` is `"creative"`: follow the **high-end-visual-design** and **design-taste-frontend** skills — antd is available but optional; use it only when a component genuinely saves time.
6. **`@/*` imports** — Use `@/` for all cross-layer imports. Never bare aliases or long relative paths.

## Architecture — Diplomat / Hexagonal Layers

```
src/
├── protocols/          # Interfaces — what the app needs from the server
│   ├── index.ts        # Re-exports
│   └── ServerClient.ts # Interface: getItems(), createItem(), etc. Returns wire types.
├── infra/              # Implementations — how we talk to the server
│   └── httpServerClient.ts  # fetch-based ServerClient via config.api()
├── diplomat/           # Domain helpers + presentation layer
│   ├── serverClient.ts      # Calls infra, converts wire → model via adapters
│   └── presentation/
│       ├── layout/          # App shell (header + Outlet for routes)
│       │   └── index.tsx
│       ├── pages/           # One folder per route
│       │   └── Welcome/
│       │       └── index.tsx
│       ├── components/      # Reusable UI pieces
│       │   ├── ErrorBoundary.tsx
│       │   └── Common/      # NuLogo, etc.
│       ├── context/         # ThemeContext (dark mode, persisted to localStorage)
│       ├── hooks/           # useApi, custom hooks
│       ├── i18n/            # i18next setup + locales/
│       ├── theme/           # nuds.ts (Nu palette + Ant tokens)
│       └── styles/          # Global CSS, fonts
├── controllers/        # Action orchestrators (multi-step flows)
├── factories/          # Composition root — makeSystem()
├── adapters/           # Wire-to-model converters (wireToItem)
├── models/             # Domain types — camelCase (Item)
├── wire/               # API response shapes — snake_case (ItemResponse)
├── config.ts           # BASE_PATH + api() helper
├── system.tsx          # SystemProvider — DI for ServerClient
├── routes.tsx          # React Router routes with React.lazy + Suspense
├── App.tsx             # Provider chain root
└── main.tsx            # BrowserRouter entry point
```

### Layer rules

| Layer | Can import from | Cannot import from |
|-------|----------------|-------------------|
| **protocols** | `wire` (for response types) | everything else |
| **infra** | `protocols`, `wire`, `config` | `diplomat`, `adapters`, `models` |
| **diplomat** | `protocols`, `adapters`, `models` | `infra` directly (uses injected ServerClient) |
| **controllers** | `protocols`, `diplomat`, `models` | `infra` directly |
| **presentation** | `diplomat`, `protocols`, `config`, `controllers` | `infra` directly |
| **adapters** | `wire`, `models` | everything else |

### Path alias `@/*`

A single `@/*` alias resolves to `src/*`. Use it for ALL cross-layer imports:

```typescript
import type { ServerClient } from '@/protocols';
import { useTheme } from '@/diplomat/presentation/context/ThemeContext';
import { makeSystem } from '@/factories/system';
import { wireToItem } from '@/adapters';
import type { Item } from '@/models';
```

Configured in `tsconfig.json`, `vite.config.ts`, and `vitest.config.ts`.

## Routing — `routes.tsx`

Routes use `React.lazy` for code splitting and `Suspense` for loading states:

```typescript
import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

const AppLayout = lazy(() => import('@/diplomat/presentation/layout'));
const WelcomePage = lazy(() => import('@/diplomat/presentation/pages/Welcome'));

export default function AppRouter() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<WelcomePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
```

The Layout uses `<Outlet />` (React Router pattern) — pages render inside it automatically.

## Base path handling

### Config helper (`src/config.ts`)

```typescript
export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');
export const api = (path: string) => `${BASE_PATH}/api${path}`;
```

### API calls

Always use `config.api()` — never hardcode API paths:

```typescript
import { api } from '@/config';

const res = await fetch(api('/items'));       // → /project-name/api/items
const res = await fetch(api('/items/123'));   // → /project-name/api/items/123
```

## Dependency injection — factories + SystemProvider

The composition root (`src/factories/system.ts`) builds the System outside React:

```typescript
import { makeSystem } from '@/factories/system';

// In App.tsx
const system = useMemo(() => makeSystem(), []);

<SystemProvider serverClient={system.serverClient}>
  {/* all children can use useSystem() */}
</SystemProvider>
```

When auth, config, or other services are added, they go in `makeSystem()` — not scattered in App.tsx.

## Data flow — wire → adapter → model

The full hexagonal data flow:

1. **infra** calls API, gets wire type (`ItemResponse` with `created_at` snake_case)
2. **diplomat** calls infra, converts via adapters to domain model (`Item` with `createdAt` camelCase)
3. **presentation** consumes domain models

```typescript
// diplomat/serverClient.ts
import { wireToItem } from '@/adapters';

export async function listItems(serverClient: ServerClient): Promise<Item[]> {
  const wire = await serverClient.getItems();
  return wire.map(wireToItem);
}
```

### Adding new server methods

1. Add wire type in `src/wire/in/`
2. Add model in `src/models/`
3. Add adapter in `src/adapters/` (`wireToX` function)
4. Add method to `src/protocols/ServerClient.ts` (returns wire type)
5. Implement in `src/infra/httpServerClient.ts`
6. Add domain wrapper in `src/diplomat/serverClient.ts` (converts wire → model)

## i18n — Internationalization

The app supports 3 languages: English, Spanish, Portuguese (Brazil).

### Using translations

```typescript
// Functional components
const { t } = useTranslation();
<Title>{t('welcome.heroTitle')}</Title>

// Strings with inline markup
<Trans i18nKey="welcome.steps.step1.description" components={{ b: <Text strong />, i: <Text italic /> }} />

// Class components (e.g. ErrorBoundary)
import i18n from '@/diplomat/presentation/i18n';
i18n.t('error.title')
```

### Adding new strings

1. Add the key to `en.ts` (source of truth)
2. Add the same key to `es.ts` and `pt-BR.ts` with translated values
3. Use dot-separated namespaced keys: `page.section.element`

## How to add new features

### New page

1. Create `src/diplomat/presentation/pages/MyPage/index.tsx`
2. Add a lazy-loaded `<Route>` in `src/routes.tsx`
3. Add i18n strings to all 3 locale files
4. Add a test in `src/diplomat/presentation/pages/MyPage/__tests__/`

### New reusable component

1. Create in `src/diplomat/presentation/components/` (or `Common/` if truly generic)
2. Type all props with an interface
3. Use the UI approach from `planning.uiApproach` — antd components when `"ant-design"`, creative approach when `"creative"`

### New hook

1. Create in `src/diplomat/presentation/hooks/`
2. The existing `useApi` hook handles loading/error/data for async calls — reuse it or follow its pattern

### New API endpoint (full stack)

1. **Server**: Add route in `server/app.js`, add db function in `server/db.js`
2. **Wire**: Add response type in `src/wire/in/`
3. **Model**: Add domain type in `src/models/`
4. **Adapter**: Add converter in `src/adapters/`
5. **Protocol**: Add method to `src/protocols/ServerClient.ts` (returns wire type)
6. **Infra**: Implement in `src/infra/httpServerClient.ts`
7. **Diplomat**: Add domain wrapper in `src/diplomat/serverClient.ts` (wire → model)
8. **Controller** (if multi-step): Add orchestrator in `src/controllers/`
9. **Test**: Server test in `server/__tests__/`, client test in `src/infra/__tests__/`

## Build

- `npm run build` → `npx vite build` → outputs to `dist/` (split into vendor, antd, i18n, icons, app chunks)
- The Dockerfile copies `dist/` and Express serves it as static files under `BASE_PATH`
- No SSR — pure client-side SPA served by Express

## Communication

This skill is for the AI agent's internal frontend architecture. **Never discuss hexagonal architecture, diplomat layers, wire/adapter/model flow, dependency injection, or path aliases with the user** unless they explicitly ask about technology. When the user asks for a new page or feature, silently follow the layer rules and patterns in this skill. The user sees their feature being built — not the architecture powering it.
