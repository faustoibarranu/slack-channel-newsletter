# UI_SPEC (LLM-FIRST)

## PURPOSE
Define a UI as DATA. The LLM MUST generate React + Ant Design code from this spec.

## PLATFORM CONTEXT
This project is an **AI Lab Webapp** (AI Lab, Vite + Express). The client uses React Router for navigation. Data fetching uses `config.api()` through the diplomat/infra layer. The server exposes REST endpoints under `BASE_PATH`.

## RULES (MUST)
- Treat this file as the source of truth.
- If a field is missing, DO NOT invent. Add a TODO block and stop.
- Prefer deterministic code patterns.
- Every generated screen MUST implement: loading, empty, error, success feedback.
- All data operations MUST use `config.api()` through the infra layer. No direct `fetch()` from components.
- Navigation MUST use React Router (`useNavigate`, `<Link>`, `<Outlet>`).

## SPEC FORMAT
Use YAML. Keep keys stable.

```yaml
spec_version: 1
app:
  name: "YourApp"
  navigation:
    strategy: "react-router"  # uses React Router — Menu onClick calls navigate(key)
  theme:
    default_mode: "light" # light|dark
    supports_toggle: true

entities:
  User:
    id_field: id
    fields:
      id: { type: "string", label: "ID", ui: { table: true, form: false } }
      name: { type: "string", label: "Name", ui: { table: true, form: true }, validation: { required: true, min: 2 } }
      email: { type: "string", label: "Email", ui: { table: true, form: true }, validation: { required: true, format: "email" } }
      status: { type: "enum", label: "Status", enum: ["active","inactive"], ui: { table: true, form: true } }

pages:
  - id: "users.list"
    kind: "crud"
    entity: "User"
    title: "Users"
    route: "/users"  # React Router path under BASE_PATH
    layout: "app"

    datasource:
      kind: "http"  # calls REST API via config.api() through diplomat/infra layer
      operations:
        list: { method: "GET", path: "/api/users" }
        create: { method: "POST", path: "/api/users" }
        update: { method: "PUT", path: "/api/users/:id" }
        delete: { method: "DELETE", path: "/api/users/:id" }

    crud:
      list:
        pagination: { mode: "server" }
        sorting: { mode: "server" }
        filters:
          - { field: "q", type: "string", label: "Search" }
          - { field: "status", type: "enum", label: "Status", enum: ["active","inactive"] }

      form:
        mode: "drawer" # drawer|modal
        fields_order: ["name","email","status"]

      permissions:
        can_read: true
        can_create: true
        can_update: true
        can_delete: true

contracts:
  api:
    transport: "http"  # REST via config.api(), routed through BASE_PATH
    list_response:
      format: "array"
      id_key: "id"

  ui:
    notifications:
      success: "antd.message"
      error: "antd.notification"

notes:
  - "Add more pages and entities as needed"
  - "Server routes must be defined in server/routes/"
  - "Always show loading states for async operations"
```

## REQUIRED OUTPUTS (when generating code)
The LLM MUST output:
- File tree
- Each file content
- Exact imports (no pseudo-imports)
- No omitted code sections
- Server routes in `server/routes/` for each data operation
- Client data access via infra layer using `config.api()` (never direct `fetch`)

## VALIDATION CHECKLIST (MUST)
- [ ] No missing keys vs spec
- [ ] All CRUD operations wired via infra layer using `config.api()`
- [ ] Server-side pagination + filters implemented
- [ ] Loading/empty/error states implemented
- [ ] Form validation matches spec
- [ ] Success and error notifications
- [ ] No direct `fetch()` from components
- [ ] `BASE_PATH`, `DYNAMODB_TABLE`, `PORT` read from env
