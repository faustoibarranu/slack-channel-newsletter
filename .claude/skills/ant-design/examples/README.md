# Examples (for LLMs)

This directory contains **copy-pasteable** reference implementations using Ant Design (antd) + React, adapted for an **AI Lab Webapp** (AI Lab, Vite + Express).

## How to use (LLM protocol)
1) Pick the closest example to the requested UI.
2) Copy the relevant files into the target codebase.
3) Replace:
   - entity names (User -> <Entity>)
   - columns/fields
   - Data calls (replace mock service with real API calls via `config.api()` through the infra layer)
4) Ensure:
   - `rowKey` is set
   - empty/loading/error states exist
   - forms have validation rules
   - Navigation uses React Router (`useNavigate`, `<Link>`)

## Available
- `crud-users/` — CRUD List page with: Filters + Table + Drawer form + server-side pagination.
