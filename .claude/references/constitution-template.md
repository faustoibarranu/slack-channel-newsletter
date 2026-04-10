# Constitution — Technical Guidelines

> Project: **{{PROJECT_NAME}}**  
> One-line: **{{PROJECT_DESCRIPTION}}**

---

## Webapp Kit (AI Lab)

### Stack

- **Runtime**: Node.js 20 (Alpine), Express 4
- **Frontend**: React 18, TypeScript, Vite 5
- **Database**: Amazon DynamoDB (single-table design, PK/SK)
- **Container**: Multi-stage Dockerfile, ECS Fargate
- **Routing**: Traefik path-based routing via `BASE_PATH` env var
- **Deploy**: `deploy.sh` → Platform API → CloudFormation → ECR + ECS

### Guidelines

- **`BASE_PATH` from env** — routes, static files, SPA fallback, and frontend routing use `process.env.BASE_PATH`.
- **`DYNAMODB_TABLE` from env** — never hardcode table names.
- **`PORT` from env** — `process.env.PORT || 80`.
- **Single-table DynamoDB** — `PK`/`SK` key prefixes for all entities.
- **No file persistence** — durable state in DynamoDB only.
- **Health check** — `GET /` returns 200 (outside `BASE_PATH`).
- **TypeScript strict** — no `any`; typed components and API contracts.
- **Multi-stage Dockerfile** — deps, build, runtime; `node:20-alpine`; `linux/amd64`.

### Limits

- Single container per project.
- DynamoDB only (no PostgreSQL, Redis, SQLite, S3 for primary storage).
- Outbound calls only to allowlisted domains.
- Shared ALB URL pattern; no custom domains in-platform.
- No environment secrets injection beyond platform-provided vars (see Webapp Kit docs).

### Optional: Real-time

- WebSockets: mount under `BASE_PATH`; note single-task scaling limits.

### Optional: Authentication

- Okta or simple shared-secret headers; avoid OAuth flows that need per-project callback URLs on the shared ALB.
