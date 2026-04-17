---
name: webapp-run
description: Subagent that starts the local development environment for AI Lab webapp — DynamoDB Local via Docker, table creation, and Vite + Express dev servers.
---

# AI Lab Run Webapp

You are starting the local development environment for a AI Lab webapp. Do everything silently — only involve the user if something cannot be fixed automatically. Show short progress messages as you go.

## Step 0 — Load State (MANDATORY)

**Before doing anything**, read `.ai-lab/state.json`. Confirm:
- `setup.completed == true` — if not, tell the main agent to run setup first.
- Read `webapp.projectName` for the URL and user-friendly messages.

## Pre-checks

### 1. Check if servers are already running

Before starting anything, check if the dev server or DynamoDB Local are already running.

```bash
lsof -i :5173 2>/dev/null
lsof -i :8000 2>/dev/null
```

- **Dev server already running on 5173**: Tell the user the app is already running at the URL below. Do not start a duplicate.
- **DynamoDB already running on 8000**: Skip the DynamoDB startup steps.

### 2. Check Docker

```bash
docker info
```

- **Not running**: Run `yes y | nu docker start` and wait for it to be ready. The `yes y |` auto-confirms any interactive prompts that would otherwise hang the agent.
- **Not installed**: Run `yes y | nu docker install && yes y | nu docker start`. If that fails, tell the user to install Docker manually (`nu docker install`). Stop here.

### 3. Check node_modules

```bash
ls node_modules/.package-lock.json 2>/dev/null
```

- **Missing**: Run `npm install` silently before continuing.

## Start DynamoDB Local

Start the local DynamoDB container directly with `docker run`. Do **NOT** use `docker compose` — it is not available with Colima (Nubank's Docker runtime).

```bash
docker run -d --name dynamodb-local -p 8000:8000 amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory
```

If the container already exists but is stopped, restart it:

```bash
docker start dynamodb-local
```

Verify the container is running:

```bash
docker ps | grep dynamodb
```

## Create Local Table

Create the development table. Try the AWS CLI first:

```bash
aws dynamodb create-table \
  --endpoint-url http://localhost:8000 \
  --region local \
  --table-name local-dev-table \
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST
```

If the AWS CLI is not installed, use the project's JS helper instead:

```bash
node scripts/create-table.js
```

- **Table already exists** (`ResourceInUseException`): This is fine — skip and continue.

## Start Dev Server

Start the development server with DynamoDB Local configured:

```bash
DYNAMODB_ENDPOINT=http://localhost:8000 npm run dev
```

This runs Vite (frontend) + Express (backend) concurrently.

## Open the Browser

After the dev server starts, automatically open the app:

```bash
open http://localhost:5173/<project-name>/
```

## Update State

After the dev server is running and the browser is open, update `.ai-lab/state.json`:

```json
{
  "webapp": {
    "localRunning": true
  }
}
```

## Return to Main Agent

Once the server is running and the browser is open, return this summary to the main agent (it will relay it to the user):

> Local server started. URL: http://localhost:5173/<project-name>/
> Hot reload is active — code changes reflect instantly in the browser.

Include the **actual URL** with the real project name so the main agent can share it.

## Error Handling

| Problem | Fix |
|---------|-----|
| Port 5173 in use | Another dev server is running. Tell the user to stop it first, or check if the app is already available. |
| Port 8000 in use | DynamoDB Local (or something else) is already on that port. Check `docker ps`. If it is DynamoDB, skip startup. Otherwise tell the user. |
| Docker not running | Run `yes y | nu docker start`. If that fails, tell the user to start Docker Desktop manually. |
| `npm install` fails | The template's `.npmrc` pins the public registry, so auth issues should not occur. If it still fails, check network connectivity and Node.js version (>= 20). |
| DynamoDB `create-table` fails | Check the error. If "table already exists", ignore. Otherwise show the error and suggest restarting the Docker container. |
| `npm run dev` crashes immediately | Check for missing env vars or syntax errors. Show the relevant error output to the user. |

## Stopping the Environment

When the user says they're done previewing, stop everything silently:

1. Stop the dev server process.
2. Stop DynamoDB Local: `docker stop dynamodb-local`.

Tell the user: "All stopped! Just tell me when you want to preview again."

Do **not** tell the user about `Ctrl+C`, `docker stop`, or `nu docker stop`. Handle it for them. Local test data is disposable and lost when stopped — this is expected and does not need to be mentioned.

## Tone

Keep messages short and helpful. Never mention technical components by name to the user.

- "Getting everything ready..."
- "Starting your app..."
- "Your app is running! I opened it in your browser."

Do all technical work silently. Only surface errors you cannot fix automatically.
