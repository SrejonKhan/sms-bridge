# Self-host

The standalone server is the HTTP API, a BullMQ worker, the dashboard, and a balance pulse. It constructs three gateway types: `bulksmsbd`, `greenweb`, and `sandbox`. Credentials and routing weights come from `configs.yaml`.

Pull the image if you only want to run it. The checkout steps below are for running from source.

A provider class that lives in another application is not loaded by `bun run dev` or the Docker image. Register that class through the [library](./library.md) and [custom providers](./providers.md), or add the vendor to this repository as a built-in. See [Contributing](./contributing.md).

## Requirements

[Bun](https://bun.sh) 1.x. Redis is required. The API entrypoint starts a worker in the same process and expects `REDIS_URL`.

```bash
bun install
cp configs.example.yaml configs.yaml
```

Put real provider keys in `configs.yaml`. The file is local configuration. Do not commit live secrets.

`configs.example.yaml` shows the shape: each provider has `api_key`, `sender_ids`, and `base_url`. `routing` holds `priority_failover`, `weighted_distribution`, `health_aware`, and `rule_based`. The loader reads `/app/config/configs.yaml`, then `./configs.yaml`.

## Redis, database, profile

```bash
docker compose -f docker-compose.dev.yml up -d
bunx drizzle-kit push
bun run seed
```

Schema SQL under `src/infra/db/migrations/` is gitignored, so a fresh checkout pushes the Drizzle schema into SQLite. `bun run seed` prints the profile API key. That key is the bearer token for [send and status](./http-api.md).

If you generate migration files (`bunx drizzle-kit generate`), apply them with `bun run db:migrate`.

## Run

```bash
bun run dev
```

- API: `http://localhost:3000`
- Health: `GET /health`
- Metrics: `GET /metrics`
- Dashboard: `http://localhost:3000/portal`

Extra processes, matching the production layout:

```bash
bun run worker
bun run pulse
```

| Process | Command | Role |
| --- | --- | --- |
| API | `bun run dev` | HTTP API, dashboard, and a worker in the same process |
| Worker | `bun run worker` | Additional BullMQ consumers. Compose runs two |
| Pulse | `bun run pulse` | Balance sync every `PULSE_INTERVAL_MINUTES` (default 5) |

Dashboard UI while you are changing it:

```bash
cd dashboard
bun install
bun run dev
```

The Vite server proxies API calls to the `/portal` mount. The root `bun run dev` serves the built assets from `dashboard/dist`.

## Docker image

`ghcr.io/srejonkhan/sms-bridge` is published on every push to `main`. One API container also starts a worker, so Redis plus that image is enough to send.

The repository is private, so the container package is private. Create a GitHub token with `read:packages`, then log in:

```bash
echo YOUR_GITHUB_TOKEN | docker login ghcr.io -u YOUR_GITHUB_USER --password-stdin
```

Put provider keys in `configs.yaml` (start from `configs.example.yaml`) and run:

```bash
docker network create sms-bridge
docker volume create sms-bridge-data

docker run -d --name sms-redis --network sms-bridge redis:7-alpine

docker run -d --name sms-api --network sms-bridge \
  -p 3000:3000 \
  -e REDIS_URL=redis://sms-redis:6379 \
  -e DB_PATH=/app/data/sms-bridge.db \
  -v sms-bridge-data:/app/data \
  -v "$PWD/configs.yaml:/app/config/configs.yaml:ro" \
  ghcr.io/srejonkhan/sms-bridge:latest
```

The first start creates the SQLite schema and a profile. The API key is in the logs:

```bash
docker logs sms-api | grep "API Key"
```

- API: `http://localhost:3000`
- Dashboard: `http://localhost:3000/portal`

Optional extra worker and the balance pulse use the same image and volume:

```bash
docker run -d --name sms-worker --network sms-bridge \
  -e REDIS_URL=redis://sms-redis:6379 \
  -e DB_PATH=/app/data/sms-bridge.db \
  -v sms-bridge-data:/app/data \
  -v "$PWD/configs.yaml:/app/config/configs.yaml:ro" \
  ghcr.io/srejonkhan/sms-bridge:latest \
  bun run src/worker/index.ts

docker run -d --name sms-pulse --network sms-bridge \
  -e REDIS_URL=redis://sms-redis:6379 \
  -e DB_PATH=/app/data/sms-bridge.db \
  -v sms-bridge-data:/app/data \
  -v "$PWD/configs.yaml:/app/config/configs.yaml:ro" \
  ghcr.io/srejonkhan/sms-bridge:latest \
  bun run src/jobs/index.ts
```

From a checkout, Compose starts Redis, one API, two workers, and the pulse job. `docker compose pull && docker compose up -d` uses the published image. `docker compose up --build -d` builds it locally instead.

The image runs the three built-in providers only. A gateway class from your application is not inside it.

## Environment

| Variable | Default | Used by |
| --- | --- | --- |
| `DB_PATH` | `./data/sms-bridge.db` | SQLite file |
| `REDIS_URL` | `redis://localhost:6379` | Queue, balance, health |
| `PORT` | `3000` | API |
| `PULSE_INTERVAL_MINUTES` | `5` | Balance sync |
| `NODE_ENV` | `development` | `development`, `production`, or `test` |

## Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | API with watch mode |
| `bun run worker` | BullMQ worker |
| `bun run pulse` | Balance sync loop |
| `bun run seed` | Insert a default profile and placeholder providers |
| `bun run db:migrate` | Apply generated SQL in `src/infra/db/migrations/` |
| `bun run build` | Bundle API, worker, and pulse into `dist/` |
| `bun run build:dashboard` | Build the React UI |
| `bun run check` | Biome lint and format |
| `bun run docs` | Docs site, local preview |
