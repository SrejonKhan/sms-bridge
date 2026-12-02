# Self-host

The standalone server is the HTTP API, a BullMQ worker, the dashboard, and a balance pulse. It constructs three gateway types: `bulksmsbd`, `greenweb`, and `sandbox`. Credentials and routing weights come from `configs.yaml`.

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

## Docker

Production Compose runs Redis, one API, two workers, and the pulse job.

```bash
docker compose up --build
```

The API listens on port 3000. SQLite is the `sqlite-data` volume. Mount or bake `configs.yaml` at `/app/config/configs.yaml` so the API, workers, and pulse load the same credentials.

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
