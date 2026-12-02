# Stage 1: Dependencies
FROM oven/bun:1-slim AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Stage 2: Build the dashboard and the SQLite migration
FROM oven/bun:1-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
WORKDIR /app/dashboard
RUN bun install --frozen-lockfile && bun run build
WORKDIR /app
RUN bunx drizzle-kit generate

# Stage 3: Runtime
FROM oven/bun:1-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends wget util-linux && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY package.json drizzle.config.ts ./
COPY src ./src
COPY docker ./docker
COPY --from=build /app/src/infra/db/migrations ./src/infra/db/migrations
COPY --from=build /app/dashboard/dist ./dashboard/dist
RUN chmod +x /app/docker/entrypoint.sh /app/docker/init-db.sh
ENV NODE_ENV=production
ENV DB_PATH=/app/data/sms-bridge.db
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["/app/docker/entrypoint.sh"]
CMD ["bun", "run", "src/api/server.ts"]
