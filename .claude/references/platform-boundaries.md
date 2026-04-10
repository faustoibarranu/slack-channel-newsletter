# AI Lab — Platform Boundaries

AI Lab provides exactly **1 container + 1 DynamoDB table + CloudWatch logs** per project. This document maps unsupported requests to their supported alternatives.

## How to use this reference

When the user asks for something not in the "What you get" list, use the mapping below to redirect constructively. **Never just say "no."** Always acknowledge what they want, explain the boundary, and offer the supported alternative.

## What you get (per project)

- **ECS Fargate container** — Single task running your Docker image (512 CPU / 1024 MB default)
- **DynamoDB table** — Single-table design with `PK`/`SK`, PAY_PER_REQUEST billing
- **ECR repository** — Private Docker image registry (keeps last 5 images)
- **CloudWatch log group** — Container logs with 7-day retention
- **HTTPS via shared ALB** — TLS 1.3, path-based routing at `/<project-name>/`
- **Traefik ingress** — Auto-discovery via Docker labels, no manual ALB rule config
- **Environment variables** — `DYNAMODB_TABLE`, `BASE_PATH`, `PORT` injected automatically

## Unsupported → Supported alternatives

### Databases

| User asks for | Why it's not available | What to do instead |
|---------------|----------------------|-------------------|
| PostgreSQL / MySQL / RDS | AI Lab only provisions DynamoDB | Use DynamoDB with single-table design. Most CRUD apps work perfectly with PK/SK patterns. See `references/dynamodb-patterns.md`. |
| SQLite | Fargate filesystem is ephemeral — data is lost on every deploy or task restart | Use DynamoDB. All persistent state must live in the table. |
| Redis / ElastiCache | Not provisioned by the platform | For caching: use DynamoDB with TTL attributes. For ephemeral session data: use an in-memory `Map` (acceptable if you're running a single task and can tolerate loss on restart). |
| MongoDB | Not provisioned | DynamoDB's document-like items with flexible attributes cover most MongoDB use cases. |

### Storage

| User asks for | Why it's not available | What to do instead |
|---------------|----------------------|-------------------|
| S3 / file uploads | No S3 bucket is provisioned per project | For small files (<400KB): store as base64 in DynamoDB. For larger files: this is a platform limitation — suggest proposing an enhancement to add S3 to the project stack. |
| Persistent filesystem / EFS | Fargate tasks use ephemeral storage that's wiped on restart | Store all state in DynamoDB. If the app generates files (e.g. exports), generate them on-the-fly per request. |

### Compute

| User asks for | Why it's not available | What to do instead |
|---------------|----------------------|-------------------|
| Multiple containers / sidecars | Project stack creates exactly one ECS service with one container | Run all processes in the single container. Express can serve both the API and static frontend. Use Node.js child processes if needed. |
| Background workers / SQS / SNS | No queue or messaging services are provisioned | Use in-process async: `setTimeout`, `setInterval`, event emitters, or an in-memory job queue. For reliability, store pending work in DynamoDB and poll from the same process. |
| Lambda functions | Not part of the project stack | Keep logic in the Express server. If you need webhook endpoints or scheduled-style processing, add them as API routes. |
| Scheduled tasks / cron | No scheduler is provisioned | Use client-side polling (e.g. `setInterval` in the frontend), a manual trigger endpoint, or an in-process `setInterval` on the server (with the caveat that it resets on deploys). |

### Networking

| User asks for | Why it's not available | What to do instead |
|---------------|----------------------|-------------------|
| Custom domains | Apps are served via the shared ALB at `https://<ALB>/<project-name>/` | Use the platform-provided URL. Custom domains would require per-project ALB rules and certificates — suggest proposing a platform enhancement if critical. |
| Outbound API calls to external services | AWS Network Firewall blocks all outbound traffic except allowlisted domains | Check if the domain is already allowlisted. If not, the user must request it be added to the `AllowedOutboundDomains` parameter in the base stack. |
| WebSockets | Actually **supported** — ALB handles WebSocket upgrades | Use Socket.IO or native WebSockets. Mount the socket path under `BASE_PATH` (e.g. `path: BASE_PATH + '/socket.io'`). Note: with a single Fargate task (DesiredCount=1), all connections go to one instance — scaling to multiple tasks requires sticky sessions or a shared state layer. |
| HTTPS certificates | Handled by the base stack's shared ACM certificate | No action needed — HTTPS is automatic via the shared ALB. |

### Configuration

| User asks for | Why it's not available | What to do instead |
|---------------|----------------------|-------------------|
| `.env` files | `.env` files are not read by the container at runtime — ECS injects env vars from the task definition | Remove `.env` files before deploy. See migration guide below. |
| Environment secrets (API keys, tokens) | `project-stack.yaml` only injects `DYNAMODB_TABLE`, `BASE_PATH`, `PORT` | For non-sensitive config: hardcode in your server code or store in DynamoDB under a `CONFIG` partition. For true secrets: propose a platform enhancement to add SSM Parameter Store or Secrets Manager integration. |
| Custom environment variables | The platform only injects three variables; there is no mechanism to add custom ones | Hardcode the value in server code, or store it in DynamoDB and read at startup. See migration guide below. |
| Custom CPU/memory | Defaults are 512 CPU / 1024 MB | The parameters exist in the stack but aren't exposed via the Platform API yet. For now, manually update the CloudFormation stack parameters if needed. |

#### .env migration guide

When a `.env` file is found in the project, migrate each variable based on its type:

| Variable type | Example | Where to put it |
|---------------|---------|-----------------|
| Platform-injected | `DYNAMODB_TABLE`, `BASE_PATH`, `PORT` | Delete — the platform provides these automatically. |
| Non-sensitive config | `APP_TITLE=My App`, `MAX_ITEMS=50` | Hardcode as a constant in `server/app.js` or a shared `config.js` module. |
| Feature flags | `ENABLE_BETA=true` | Store in DynamoDB under `PK=CONFIG, SK=FEATURE_FLAGS`. Read at server startup and cache in memory. |
| Third-party API URLs | `PAYMENT_API=https://...` | Hardcode in server code. If the URL varies by environment, store in DynamoDB `CONFIG` partition. |
| Secrets (API keys, tokens, passwords) | `STRIPE_KEY=sk_live_...` | **Not supported yet.** Store temporarily in DynamoDB under `PK=ADMIN, SK=SECRETS` (encrypted at rest by default). For production use, propose a platform enhancement for SSM Parameter Store or Secrets Manager. |

After migration, delete the `.env` file and add `.env*` to `.gitignore` and `.dockerignore`.

## Response template

When redirecting the user, follow this pattern:

> "That's a great idea — [acknowledge the intent]. AI Lab doesn't include [specific resource] right now, but here's how to get the same result: [specific alternative with brief how-to]. Want me to set that up?"
