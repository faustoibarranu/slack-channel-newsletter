# Slack Channel Newsletter

Turn Slack channels into polished, Substack-style editorial newsletters powered by Claude.

## What it does

- **Admin panel** to configure Slack and LLM API keys, add Slack channels, and trigger newsletter generation
- **AI-powered generation** reads messages from a Slack channel and produces a self-contained HTML newsletter with editorial commentary, categorized sections, navigation pills, and Nubank-branded styling
- **Public landing page** lists all configured channels with their latest edition summary
- **Newsletter reader** renders each edition in an iframe with an edition history sidebar
- Incremental generation: each run picks up messages since the last edition (14-day lookback for new channels, 3 days for high-volume channels)

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Ant Design 6, i18next, Vite 6 |
| Backend | Express 4, Node 20 |
| Database | DynamoDB (single-table, AWS SDK v3) |
| AI | Claude via LiteLLM (OpenAI-compatible API) |
| Slack | `@slack/web-api` — user token with `channels:read` + `channels:history` scopes |
| Hosting | Nubank AI Lab (ECS Fargate + DynamoDB + ALB) |

## Local development

```bash
# Start DynamoDB Local
docker run -d --name dynamodb-local -p 8000:8000 \
  amazon/dynamodb-local -jar DynamoDBLocal.jar -sharedDb -inMemory

# Create the table
aws dynamodb create-table \
  --endpoint-url http://localhost:8000 --region local \
  --table-name local-dev-table \
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST

# Install and run
npm install
DYNAMODB_ENDPOINT=http://localhost:8000 npm run dev
```

The app runs on http://localhost:5173/slack-channel-newsletter/. Log into the admin panel at `/admin/login` to configure API keys and add channels.

## Routes

| Path | Description |
|------|-------------|
| `/` | Landing page — lists channels with latest edition previews |
| `/channel/:channelId` | Newsletter reader for a specific channel |
| `/admin/login` | Admin login |
| `/admin` | Admin dashboard — manage channels, keys, and trigger generation |

## Slack app setup

Create a Slack app at https://api.slack.com/apps and add these **User Token OAuth Scopes**:

- `channels:read` — list and look up public channels
- `channels:history` — read messages from public channels

Install the app to your workspace and use the **User OAuth Token** (`xoxp-...`) in the admin config.
