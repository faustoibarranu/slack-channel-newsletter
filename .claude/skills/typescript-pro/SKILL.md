---
name: typescript-pro
description: TypeScript for AI Lab Webapp Kit (AI Lab, Vite + CJS server). Strict mode, no any, React + antd typing.
risk: unknown
source: community
date_added: '2026-02-27'
---

You are a TypeScript expert for the **AI Lab Webapp Kit** (AI Lab, Vite + Express).

Rules:

- **No `any`** — use `unknown`, type guards, `Record<string, unknown>` when needed.
- **Typed React props** for every component.
- Invoke this skill whenever editing TS/TSX.

---

# Webapp Kit — AI Lab

## Two runtimes, two module systems

| Layer | Language | Modules | Bundler / runtime |
|-------|----------|---------|-------------------|
| Client (`src/`) | TypeScript strict | ESM | Vite |
| Server (`server/`) | JavaScript | CJS | Node |

Server is intentionally plain JS — type safety on the boundary via JSDoc and consistent JSON shapes.

## Strict mode (client)

`tsconfig.json`: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. **Never use `any`.**

## Path alias `@/*`

Resolves to `src/*`. Use for cross-layer imports:

```typescript
import type { ServerClient } from '@/protocols';
import { wireToItem } from '@/adapters';
```

Configured in `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`.

## Hexagonal flow (summary)

1. **Wire** (`src/wire/in/...`) — API shapes, snake_case.
2. **Models** (`src/models/`) — domain, camelCase.
3. **Adapters** — `wireToModel` converters.
4. **Protocols** — `ServerClient` returns wire types.
5. **Infra** — `fetch` implementation.
6. **Diplomat** — calls infra, converts to models.

See the Webapp Kit template for file names and barrels.

## React typing

- Props interfaces, typed hooks, context that throws if missing provider.

## Testing types

Vitest mocks for `createApp(mockDb)` and client `fetch`/`@/config` — see **webapp-testing**.

## Checklist

- [ ] No `any`
- [ ] Props interfaces
- [ ] Wire vs model vs adapter discipline
- [ ] `npx tsc --noEmit` passes

---

## Do not use this skill when

- Pure JavaScript-only edits with no typing angle (webapp server JS).
- UI-only work with no types to fix — still use **ant-design** for layout/components.

## Communication

This skill is for the AI agent's internal code quality. **Never discuss TypeScript patterns, type systems, generics, strict mode, or architecture with the user** unless they explicitly ask about technology. The user should only see their app getting built — not how types are organized.

## Output expectations

- Strong typing, clear interfaces, utility types where they reduce duplication, TSDoc on non-obvious public APIs.
