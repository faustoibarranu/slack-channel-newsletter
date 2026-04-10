---
name: ant-design
description: React + Ant Design for AI Lab Webapp Kit (AI Lab, Vite, Nu DS). Shared patterns in references/ and patterns/.
---

# Ant Design (React) — Practical Front-end Design Skill

Use this skill when you are building a React UI with **Ant Design (antd)** and want **consistent, non-ugly** screens fast.

## When to use
- The project uses **React** + **Ant Design**
- You need to design/implement pages with: **Layout**, **Menu**, **Form**, **Table**, **Modal**, **Drawer**, **Steps**, **Tabs**, **Pagination**
- You need to implement **theme tokens** (colors, radius, typography, spacing)
- You want predictable UI patterns (CRUD screens, dashboards, settings pages)

## Template setup (usually already present)

- `ConfigProvider` with `buildTheme(isDark)` in `App.tsx`.
- `<App style={{ height: '100%' }}>` for `message` / `notification` / `modal`.
- antd locale map (en_US, es_ES, pt_BR) from i18n.
- `ThemeProvider` / `useTheme()` for dark mode.
- Layout with header (NuLogo, language, dark toggle) + `Content` + `<Outlet />` for routes.

## Nu Design System

Palette and tokens live in `src/diplomat/presentation/theme/nuds.ts`. Use `buildTheme(isDark)` for `ConfigProvider`. Prefer `theme.useToken()` — do not hardcode hex colors in components.

## Default workflow (do this order)
1) Confirm stack: React + antd version (v6+ assumed).
2) Choose page pattern:
   - CRUD list (Table) + filters (Form) + actions (Modal/Drawer)
   - Wizard (Steps)
   - Settings (Form + Cards)
   - Dashboard (Grid + Cards + Charts)
3) Build layout skeleton first:
   - `Layout` + `Sider` + `Header` + `Content`
   - Navigation with `Menu`
4) Build the main interaction component:
   - Forms: `Form`, `Form.Item`, `Input`, `Select`, `DatePicker`, `Switch`
   - Tables: `Table` + column definitions + row actions
5) Add feedback loop:
   - `message`, `notification`, `Modal.confirm`
6) Apply theming/tokens via `ConfigProvider` (global) and component-level overrides.
7) Verify:
   - Empty states
   - Loading states
   - Error states
   - Mobile responsiveness (at least: 360px layout sanity)

## Component patterns (copy/paste mental models)
### Layout / navigation

Use `Layout` with `Sider` (collapsible), `Header` for top actions, `Content` scroll. Put page title + primary CTA in a `Flex` (or `Space`) row. Template layout may use React Router `Outlet`. Add `Sider` + `Menu` with `navigate(key)` as needed.

### Forms

`Form.useForm()`, `layout="vertical"`, `rules`, submit with loading; strings via `t()`. Keep forms vertical; align labels consistently. Use `Form.useForm()` and `form.setFieldsValue()` for edit flows.

### Tables (CRUD)

`ColumnsType`, `rowKey`, `loading`, action column for edit/delete.
- left: identifier/name
- middle: important attributes
- right: actions (Edit/Delete)

### Modals / Drawers

**Modal** for short forms/flows. **Drawer** for longer forms or context-preserving flows.

### Feedback

```typescript
import { App } from 'antd';

function MyComponent() {
  const { message, notification, modal } = App.useApp();
  // ...
}
```

Do not add a second root `<App>` wrapper.

## Theming / Tokens
Ant Design uses **Design Tokens** and CSS-in-JS.

### Global theme
Wrap your app in `ConfigProvider` using `buildTheme(isDark)`:

```tsx
import { ConfigProvider } from 'antd';
import { buildTheme } from '@/diplomat/presentation/theme/nuds';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const { isDark } = useTheme();
  return (
    <ConfigProvider theme={buildTheme(isDark)}>
      {children}
    </ConfigProvider>
  );
}
```

### Dark mode
Use `ThemeProvider` / `useTheme()` from the template. Pass `isDark` to `buildTheme(isDark)` on `ConfigProvider`.

### Component-level overrides
Use `components.<ComponentName>` for specific tweaks (Button, Input, Table, etc.).

## i18n

Map `i18n.language` to antd locale objects on `ConfigProvider`. Extend the map when adding languages. The fallback is always `en_US`.

```tsx
import en_US from 'antd/locale/en_US';
import es_ES from 'antd/locale/es_ES';
import pt_BR from 'antd/locale/pt_BR';

const antdLocales: Record<string, Locale> = { en: en_US, es: es_ES, 'pt-BR': pt_BR };

// In the component:
<ConfigProvider locale={antdLocales[i18n.language] ?? en_US} ...>
```

Do not hardcode a single locale on `ConfigProvider` — always use the dynamic map.

## References
- Use `protocols/` when you want LLM-first contracts (describe UIs as data, then generate code deterministically).
- Read `references/tokens.md` for a tokens cookbook.
- Read `references/components.md` for practical page recipes (CRUD, Settings, Wizard).
- Use `examples/` when you want ready-to-copy AntD screens. **All examples use mock data** — replace mock functions with real API calls via `config.api()` and `webapp-frontend` patterns.

## Guardrails
- **Always use typescript-pro** alongside this skill. Every component must be fully typed (props interfaces, event handlers, API response types). No `any`.
- Assume Ant Design v6+ (tokens). If project is v4 (Less variables), stop and ask.
- Prefer built-in components and patterns over custom CSS.
- Avoid over-theming: use `nuds.ts` as the base, only override components when needed.
- **Data fetching**: use **`config.api()`** via the infra layer and **webapp-frontend** patterns.
- User-facing strings: `t()` per **webapp-frontend**.

## Communication

This skill is for the AI agent's internal UI implementation. **Never discuss component names, design tokens, ConfigProvider, or CSS-in-JS with the user** unless they explicitly ask about technology. When the user describes what they want ("make it look cleaner", "add a sidebar"), translate silently into antd components and patterns. The user sees their app improving — not the technical decisions behind it.
