# OUTPUT_CONTRACT (LLM-FIRST)

## PURPOSE
When an LLM generates a UI using this repo as a framework, the output must be machine-executable and self-checking.

## PLATFORM CONTEXT
This is an **AI Lab Webapp** (AI Lab). Client code lives in `src/` (TypeScript, Vite), server code in `server/` (JavaScript, Express). The build produces a React SPA served by Express with DynamoDB as the database.

## REQUIRED OUTPUT SHAPE (MUST)
The LLM output MUST include:
1) `FILE_TREE` section (deterministic order)
2) `FILES` section with full file contents
3) `RUN` section with commands
4) `ASSUMPTIONS` section listing ONLY what was assumed

## FILE_TREE
- Show paths relative to project root.
- Must include all files mentioned later.
- Client files go in `src/` (components, pages, hooks, adapters, wire).
- Server routes go in `server/routes/`.

## FILES
- For each file, print full content.
- No placeholders like "...".
- No omitted blocks.

## RUN
- Local dev: `npm run dev` (starts DynamoDB Local + Vite + Express dev server).
- Deploy: `npm run deploy` (Docker build + ECR push + ECS deploy via platform API).
- If env vars are needed: list them with safe placeholders.

## ASSUMPTIONS
- If assumptions exist, the LLM MUST stop and ask for confirmation.

## MINIMUM QUALITY GATES (MUST)
- TypeScript compiles (`npx tsc --noEmit` passes).
- `npm run dev` serves the app locally without errors.
- No unused imports.
- No dead code paths.
- No direct `fetch()` from components — use `config.api()` via the infra layer.
- `BASE_PATH`, `DYNAMODB_TABLE`, and `PORT` come from environment variables.
