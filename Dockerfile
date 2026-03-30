# syntax=docker/dockerfile:1

# Stage 1: Production dependencies only
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci --omit=dev

# Stage 2: Full install + build frontend
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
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
