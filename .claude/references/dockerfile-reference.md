# Dockerfile Reference — AI Lab

Every AI Lab app uses a multi-stage Dockerfile with three stages. This pattern produces lean images (~180MB). All npm dependencies are public — no private registry auth is needed.

## Standard Dockerfile

```dockerfile
# Stage 1: Production dependencies only
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev

# Stage 2: Full install + build frontend
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npx vite build

# Stage 3: Lean runtime
FROM node:20-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules/
COPY --from=build /app/dist ./dist/
COPY server/ ./server/
COPY package.json ./

ENV PORT=80
EXPOSE 80
CMD ["node", "server/index.js"]
```

## Key rules

1. **Always three stages** — `deps` gets production `node_modules`, `build` compiles the frontend, runtime copies only what's needed.
2. **`.npmrc` is copied into the build** — It pins the public npm registry. No build secrets or private auth needed.
3. **`node:20-alpine`** — Keep all stages on the same base for layer compatibility.
4. **Copy `server/` directory** — The Express backend runs from `server/index.js` at runtime.
5. **Copy `dist/` from build** — The Vite build output (static frontend assets) is served by Express.
6. **`ENV PORT=80`** — AI Lab defaults to port 80. The container must listen on this port.
7. **No `.env` files** — Environment variables are injected by ECS task definition (`DYNAMODB_TABLE`, `BASE_PATH`).

## Build command (handled by deploy.sh)

```bash
docker build \
  --platform linux/amd64 \
  -t "${ECR_URI}:latest" \
  "${PROJECT_PATH}"
```

## .dockerignore (recommended)

```
node_modules
dist
.ai-lab
.git
*.md
docker-compose.yml
```
