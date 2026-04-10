# DECISIONS (LLM-FIRST)

## PURPOSE
Hard rules that keep generated Ant Design UIs consistent across pages in an **AI Lab Webapp** (AI Lab, Vite + Express).

## PLATFORM CONTEXT
This project runs on AI Lab. The client is a React SPA built with Vite. The server is Express (Node.js). Data fetching uses `config.api()` over HTTP. Client-side routing uses React Router.

## GLOBAL RULES (MUST)
1) React + TypeScript only.
2) Ant Design v6.
3) Prefer `antd` primitives over custom UI.
4) All data calls use `config.api()` via the diplomat layer. No `fetch()` directly from components.
5) No silent failures. Every failure triggers a UI error surface.
6) No uncontrolled forms.

## STATE + DATA RULES
- Use React Query, SWR, or custom hooks for data management — HTTP endpoints are available.
- Server-side pagination for large datasets; client-side for small ones.
- For mutations: show loading state. Use optimistic UI where appropriate.

## CRUD CANONICAL PATTERN
- List page = Filters + Table + Actions.
- Create/Edit = Drawer with Form.
- Delete = Popconfirm.

## UX RULES
- Loading:
  - list: show table loading state + disable actions
  - form submit: show button loading + prevent double submit
  - show loading feedback on all async operations
- Empty state:
  - show `Empty` component, keep filters visible
- Errors:
  - list load error => `Alert` with retry
  - mutation error => `notification.error`
- Success:
  - mutation success => `message.success`

## NAVIGATION + LAYOUT RULES
- **Use React Router** for all navigation. Menu `onClick` calls `navigate(key)`.
- Layout: `Layout` with `Sider` + `Header` + `Content` + `<Outlet />` for routes.
- Page padding: 24.
- Page header: title + primary action on the right.

## THEMING RULES
- Use `ConfigProvider` with `buildTheme(isDark)` from `nuds.ts`.
- Support light/dark toggle via `ThemeProvider` / `useTheme()`.
- Use tokens (no hard-coded colors unless in tokens).
- `localStorage` is available for preference persistence.

## SECURITY / RBAC RULES
- If RBAC is enabled:
  - Menu items are derived from permissions.
  - Use route guards (`<Navigate>` or loader-level checks) to protect pages.

## DO NOT DO (MUST NOT)
- Do not use `fetch()` directly from components — use the diplomat/infra layer.
- Do not hardcode `BASE_PATH` — always use `process.env.BASE_PATH` on the server; use `config.api()` on the client.
- Do not commit `node_modules/`.
- Do not commit build output (`dist/`).
- Do not mention "LLM" in user-facing UI copy.
