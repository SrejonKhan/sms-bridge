# sms-bridge

SMS gateway for applications that send through more than one provider. It accepts a message, chooses BulkSMSBd, GreenWeb, or a sandbox provider, sends it, retries on failure, and keeps a record of what happened.

You can run it as a service (HTTP API, background worker, management dashboard) or embed it in your own process as the `sms-bridge` npm package. A Python package that speaks the same contract is planned; until then any language can call the HTTP API.

Runtime today is [Bun](https://bun.sh). SQLite goes through `bun:sqlite`, and the HTTP server uses `Bun.serve`.

## What it does

- Sends SMS through **BulkSMSBd** and **GreenWeb**, with a **sandbox** gateway for local testing.
- Routes each message with one of: priority failover, weighted distribution, health-aware selection, prefix rules, or a fixed provider.
- Fails over to the next candidate when a provider rejects the send. A failed job is thrown so BullMQ can retry it. `RetryEngine` defines the intended policy (3 attempts, exponential backoff, 60 seconds on HTTP 429) and is available on the container.
- Queues sends on Redis (BullMQ) when you want the API to return immediately, or sends inline when you do not.
- Stores profiles, providers, sender IDs, messages, and delivery logs in SQLite.
- Tracks optimistic balances and provider health in Redis, and refreshes real balances on a timer.
- Exposes Prometheus metrics and a React dashboard for messages, the queue, providers, and profiles.

## How a message moves

1. A caller hits `POST /v1/sms/send` with a profile API key, or calls `SMSBridge.send()` in process.
2. The message is written as `pending`, then marked `queued`.
3. In queued mode, BullMQ holds the job and a worker picks it up. In direct mode, the same process sends immediately.
4. `ProviderRegistry` loads the profile, its allowed providers, and the routing strategy.
5. `RoutingEngine` picks a candidate (balance × health, a weight, a number prefix, or a fixed provider).
6. The matching gateway (`BulkSMSBdGateway`, `GreenWebGateway`, or `SandboxGateway`) performs the HTTP call.
7. On success the message becomes `sent` and health goes up. On failure health goes down and the next candidate is tried. If every candidate fails, the message is stored as `failed` and the job throws so the queue can retry it.
8. A separate pulse job periodically asks each active provider for its balance and writes that back to SQLite and Redis.

## Low-level design

The code is hexagonal. Domain rules sit in `src/core` and talk only to interfaces. SQLite, Redis, HTTP, and each SMS vendor are adapters that implement those interfaces. `createContainer()` in `src/container.ts` wires them together.

```
src/
  core/            domain types, ports, routing, retry, provider registry
  adapters/
    providers/     BulkSMSBd, GreenWeb, sandbox
    infra/         SQLite repositories, BullMQ, Redis cache, Prometheus
  api/             Hono routes, controllers, profile auth
  worker/          BullMQ consumer
  jobs/            balance sync ("pulse")
  dashboard/       mounts the prebuilt React UI
  client.ts        SMSBridge library entry
  container.ts     composition root
```

```mermaid
flowchart LR
  Caller[App or HTTP client] --> API[Hono API]
  Lib[SMSBridge.send] --> Registry
  API --> Repo[(SQLite messages)]
  API --> Queue[BullMQ]
  Queue --> Worker[SMS worker]
  Worker --> Registry[ProviderRegistry]
  Lib --> Registry
  Registry --> Route[RoutingEngine]
  Registry --> GW[Provider gateway]
  GW --> Vendor[BulkSMSBd / GreenWeb / Sandbox]
  Pulse[Balance pulse] --> GW
  Pulse --> Redis[(Redis balance and health)]
  Registry --> Redis
```

### Ports

Repositories (`src/core/ports/repositories.ts`):

| Port | Responsibility |
| --- | --- |
| `IMessageRepository` | Create messages, update status, append logs |
| `IProviderRepository` | Active providers, balances, profile-to-provider links |
| `IProviderConfigRepository` | Enablement and priority, separate from credentials |
| `IProfileRepository` | Profiles looked up by id or API key |

Services (`src/core/ports/services.ts`):

| Port | Responsibility |
| --- | --- |
| `IProviderGateway` | `send()` and `checkBalance()` for one vendor |
| `IProviderGatewayFactory` | Build a gateway from a provider type string |
| `IRoutingEngine` | Choose one candidate from the viable set |
| `IBalanceCache` | Optimistic balance, deduct, mark inactive |
| `IHealthTracker` | Success and failure window per provider |
| `IQueueService` | Enqueue a job and read queue state |
| `IRetryEngine` | Whether to retry, delay, and when to pivot |
| `IMetricsService` | Send counts, latency, failures, queue depth |

### Routing

`RoutingEngine.selectProvider()` applies filters in this order:

1. Drop candidates that cannot satisfy a masked sender ID, when the request asks for one.
2. Honor `routingHint` when it names a provider the profile is allowed to use.
3. Apply the profile strategy:
   - `rule_based` — first matching recipient prefix, then the rule marked `default`.
   - `weighted_distribution` — random pick using configured weights.
   - `fixed` — first remaining candidate.
   - `priority_failover` and `health_aware` — highest `optimisticBalance * healthScore`. The tracker keeps a fixed window of recent successes and failures (50) and returns the success ratio. `health_aware` in `configs.yaml` records the intended window and failure threshold; the tracker does not read that block yet.

`ProviderRegistry` then calls that gateway. A failed send removes the candidate and asks the engine again.

### Persistence

SQLite tables (Drizzle, `src/infra/db/schema.ts`): `profiles`, `providers`, `sender_ids`, `profile_providers`, `provider_configs`, `messages`, `message_logs`.

A **profile** is a tenant. It has its own API key and routing strategy, and a list of providers it may use. Credentials for the standalone server live in `configs.yaml`, not in the database seed.

### Processes

| Process | Command | Role |
| --- | --- | --- |
| API | `bun run dev` or `bun run src/api/server.ts` | HTTP API, dashboard, and (in this entrypoint) a worker in the same process |
| Worker | `bun run worker` | Extra BullMQ consumers. Docker Compose runs two |
| Pulse | `bun run pulse` | Balance sync every `PULSE_INTERVAL_MINUTES` (default 5) |

## Packages

### npm (`sms-bridge`)

Published entry points:

| Import | Export |
| --- | --- |
| `sms-bridge` | `SMSBridge`, domain types, ports, and the built-in adapters |
| `sms-bridge/dashboard` | `createDashboard()` — a Hono app with the UI and its API |

`prepublishOnly` builds the dashboard into `dashboard/dist`. The UI uses hash routing and relative URLs, so you can mount it at `/portal`, `/admin/sms`, or `/`.

Two library modes:

- **Direct.** No Redis. Sends inside `send()` and returns `sent` or `failed`. Database can be `:memory:` or a SQLite file.
- **Queued.** `redis.url` plus `redis.useQueue: true`. `send()` returns `queued`. A worker process must be running to deliver the message.

You can pass `database.type: "custom"` and your own repository objects if you do not want SQLite.

### Python (planned)

There is no Python package in this repo yet. The stable surface for other languages is the HTTP API below: a Python app can send SMS today with any HTTP client.

The planned package will mirror `SMSBridge`: construct a client with providers and routing, call `send()`, and get back `queued`, `sent`, or `failed`. It will follow the same ports — a gateway per vendor, a routing engine, a message store, a queue — so the Python stack can use its own SQLite, Redis, and HTTP libraries while profiles, strategies, and provider types stay the same.

Calling the service from Python in the meantime:

```python
import httpx

response = httpx.post(
    "http://localhost:3000/v1/sms/send",
    headers={"Authorization": "Bearer sb_your_profile_key"},
    json={
        "recipient": "01700000000",
        "body": "Hello from Python",
        "priority": "normal",
    },
    timeout=10,
)
response.raise_for_status()
print(response.json())  # {"messageId": "...", "status": "queued"}
```

## Run the service

Requirements: [Bun](https://bun.sh) 1.x, and Redis when you use the queue (the standalone server expects Redis).

```bash
bun install
cp configs.example.yaml configs.yaml
```

Edit `configs.yaml` and put in real provider keys. The file is local configuration; do not commit live secrets.

Start Redis:

```bash
docker compose -f docker-compose.dev.yml up -d
```

Create the database and a profile. Schema SQL under `src/infra/db/migrations/` is gitignored, so local setup pushes the Drizzle schema straight into SQLite. The seed command prints the profile API key.

```bash
bunx drizzle-kit push
bun run seed
```

If you generate migration files (`bunx drizzle-kit generate`), apply them with `bun run db:migrate`.

Start the API (this entrypoint also starts a worker in the same process):

```bash
bun run dev
```

- API: `http://localhost:3000`
- Health: `GET /health`
- Metrics: `GET /metrics`
- Dashboard: `http://localhost:3000/portal`

Optional extra processes, matching production layout:

```bash
bun run worker
bun run pulse
```

Dashboard UI in Vite, with `/api` proxied to the API's `/portal` mount:

```bash
cd dashboard
bun install
bun run dev
```

### Scripts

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

### Docker

Production Compose runs Redis, one API, two workers, and the pulse job. Set `PROVIDER_CONFIGS` for the API process, and mount or bake `configs.yaml` the way your deploy does (`loadProviderCredentials()` reads `/app/config/configs.yaml`, then `./configs.yaml`).

```bash
docker compose up --build
```

The API container listens on port 3000. SQLite lives in the `sqlite-data` volume.

### Environment

| Variable | Default | Used by |
| --- | --- | --- |
| `DB_PATH` | `./data/sms-bridge.db` | SQLite file |
| `REDIS_URL` | `redis://localhost:6379` | Queue, balance, health |
| `PORT` | `3000` | API |
| `PROVIDER_CONFIGS` | `[]` | JSON array of `{ type, name, baseUrl, apiKey }` for the standalone process |
| `PULSE_INTERVAL_MINUTES` | `5` | Balance sync |
| `NODE_ENV` | `development` | `development`, `production`, or `test` |

`configs.yaml` is the source of provider credentials and routing weights for the standalone server. See `configs.example.yaml`.

## Use the npm package

```bash
bun add sms-bridge
```

Direct send, no Redis:

```ts
import { SMSBridge } from "sms-bridge";

const sms = new SMSBridge({
  providers: {
    sandbox: {
      apiKey: "sandbox-api-key",
      baseUrl: "https://api.sandbox.mock",
      type: "sandbox",
      senderIds: ["BRAND_NAME"],
    },
  },
  database: { type: "memory" },
  routing: { defaultStrategy: "priority_failover" },
});

await sms.init();

const result = await sms.send({
  recipient: "01700000000",
  body: "Hello",
  priority: "high",
});
```

Queued send (run a worker against the same Redis and database):

```ts
const sms = new SMSBridge({
  providers: {
    bulksmsbd: {
      apiKey: process.env.BULKSMSBD_KEY!,
      senderIds: ["BRAND_NAME"],
    },
  },
  database: { type: "sqlite", path: "./data/sms-bridge.db" },
  redis: { url: "redis://localhost:6379", useQueue: true },
});

await sms.init();
await sms.migrate();

const result = await sms.send({
  recipient: "01700000000",
  body: "Hello",
});
// { success: true, messageId, status: "queued" }
```

Mount the dashboard on your own Hono app:

```ts
import { Hono } from "hono";
import { SMSBridge, createDashboard } from "sms-bridge";

const sms = new SMSBridge({ /* same config */ });
await sms.init();

const app = new Hono();
app.route("/admin/sms", createDashboard(sms));

Bun.serve({ port: 4000, fetch: app.fetch });
```

Longer copies of both examples live in `examples/library-usage.ts` and `examples/dashboard-usage.ts`.

`getContainer()` returns the wired repositories and `providerRegistry` when you need to go past `send()`.

## HTTP API

Profile routes require `Authorization: Bearer <profile api key>`.

### `POST /v1/sms/send`

```json
{
  "recipient": "01700000000",
  "body": "Your code is 123456",
  "priority": "normal",
  "routingHint": "bulksmsbd",
  "isMasked": false
}
```

`recipient` is 10–20 characters. `body` is 1–1600 characters. `priority` is `low`, `normal`, `high`, or `critical`.

Response `202`:

```json
{ "messageId": "…", "status": "queued" }
```

### `GET /v1/sms/:id/status`

```json
{
  "id": "…",
  "status": "sent",
  "recipient": "01700000000",
  "providerId": "…",
  "retryCount": 0,
  "createdAt": "…",
  "updatedAt": "…"
}
```

Statuses: `pending`, `queued`, `sent`, `failed`, `delivered`, `dead`.

### Other routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness |
| `GET` | `/metrics` | Prometheus text |
| `GET`, `PATCH` | `/api/v1/providers` | Provider enablement and priority |
| `*` | `/portal` | Dashboard UI and dashboard API |
| `*` | `/sandbox` | Sandbox helper routes |

The dashboard API under `/portal/api/portal` covers stats, messages, queue jobs, profiles, providers, and sender IDs. That surface is for the UI.

## Collaborate

Repository: [github.com/SrejonKhan/sms-bridge](https://github.com/SrejonKhan/sms-bridge).

1. Fork and branch from `master`.
2. `bun install` at the repo root. For UI work, `bun install` inside `dashboard/` as well.
3. Keep changes small and covered by the path you touched: library, API, worker, or dashboard.
4. `bun run check` before opening a pull request. Biome is the formatter and linter (2-space indent, double quotes).
5. Open a PR against `master` with what changed and how you ran it.

Leave these out of commits: real `configs.yaml` keys, `data/*.db`, and local tool state under `.puku/`.

### Add a provider

1. Implement `IProviderGateway` (`send`, `checkBalance`) next to the existing gateways in `src/adapters/providers/`.
2. Register the type string in `ProviderGatewayFactory`.
3. Extend `ProviderType` in `src/core/domain/models.ts` and the provider column enum in `src/infra/db/schema.ts`.
4. Document the vendor's base URL and credential fields in `configs.example.yaml`.

Routing, retries, and the dashboard stay unchanged because they only see the port.

### Dashboard changes

The UI is a Vite + React app in `dashboard/`. `bun run dev` at the repo root serves the built assets from `dashboard/dist` at `/portal`. While you are changing the UI, run the Vite dev server so it proxies API calls to that mount. Ship UI changes by running `bun run build:dashboard` so `dashboard/dist` matches the source.
