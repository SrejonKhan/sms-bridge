# Stage 1: Dependencies
FROM oven/bun:1-slim AS deps
WORKDIR /app
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile || bun install

# Stage 2: Build
FROM oven/bun:1-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build the dashboard
WORKDIR /app/dashboard
RUN bun install && bun run build
WORKDIR /app
RUN bun run build

# Stage 3: Runtime
FROM oven/bun:1-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends wget && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY dashboard/dist ./dashboard/dist
COPY drizzle.config.ts ./
ENV NODE_ENV=production
ENV DB_PATH=/app/data/sms-bridge.db
EXPOSE 3000
CMD ["bun", "run", "src/api/server.ts"]
