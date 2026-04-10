# CRUD Users Example (for LLMs)

Goal: demonstrate the canonical AntD CRUD pattern for an **AI Lab Webapp** (AI Lab):
- Top bar: title + primary CTA
- Filters: inline form
- Results: Table with server-side pagination
- Create/Edit: Drawer with Form
- Delete: Popconfirm

## Files
- `types.ts` — entity + DTO types
- `mockServer.ts` — in-memory mock (replace with real API calls via `config.api()` through the infra layer)
- `UsersPage.tsx` — complete page component (rendered as a React Router route)

## LLM adaptation checklist
- Rename `User` -> your entity
- Update columns + form fields
- Replace `mockServer` with real API calls via the infra layer using `config.api()`
- Define corresponding server routes in `server/routes/`
- Keep `rowKey`, `loading`, `message` feedback
- Ensure navigation uses React Router
