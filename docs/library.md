# Library

Use the library when the application is JavaScript or TypeScript on [Bun](https://bun.sh). Any other language [self-hosts](./self-host.md) the server and calls the [HTTP API](./http-api.md).

The process that imports this package has to be Bun: SQLite is `bun:sqlite`, and the dashboard reads files with `Bun.file`. npm, pnpm, and yarn only install it. They do not run it.

::: code-group

```sh [npm]
npm install sms-bridge
```

```sh [pnpm]
pnpm add sms-bridge
```

```sh [yarn]
yarn add sms-bridge
```

```sh [bun]
bun add sms-bridge
```

:::

| Import | Export |
| --- | --- |
| `sms-bridge` | `SMSBridge`, domain types, ports, and the built-in adapters |
| `sms-bridge/dashboard` | `createDashboard()` — a Hono app with the UI and its API |

There are two send modes.

**Direct.** No Redis. `send()` waits for the provider and returns `sent` or `failed`. The database can be `:memory:` or a SQLite file.

**Queued.** Set `redis.url` and `redis.useQueue: true`. `send()` returns `queued`. Call `startWorker()` on that same instance so the worker uses the gateways you registered. `bun run worker` inside this repository only loads built-in providers from `configs.yaml`.

`startWorker()` throws when `redis.url` is missing. It returns the BullMQ worker. Call `worker.close()` on shutdown.

`getContainer()` returns the wired repositories and `providerRegistry`.

Longer copies of the samples below are in `examples/library-usage.ts` and `examples/dashboard-usage.ts`.

## Direct send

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

`routing.defaultStrategy` is `priority_failover`, `weighted_distribution`, `health_aware`, `rule_based`, or `fixed`. `routing.weightedWeights` maps a provider id to a number. `routing.rules` is `{ prefix, provider }[]`.

`bulksmsbd` and `greenweb` take `apiKey`, optional `apiSecret`, and optional `baseUrl` (each has a default). `sandbox` accepts the same fields and does not call a vendor. Another vendor uses `gateway` or `config`. That registration is documented in [Custom providers](./providers.md).

## Queued send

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
const worker = sms.startWorker();

const result = await sms.send({
  recipient: "01700000000",
  body: "Hello",
  metadata: { campaign: "otp" },
});
// { success: true, messageId, status: "queued" }
```

`metadata` is stored on the job and passed to `gateway.send` when the job runs. It is not written to SQLite.

`sms.migrate()` applies the SQL files under the package's `src/infra/db/migrations` directory. In this repository those files are gitignored, so a checkout uses `bunx drizzle-kit push` instead. See [Self-host](./self-host.md).

## Dashboard

The UI uses hash routing and relative URLs, so you can mount it at any path.

```ts
import { Hono } from "hono";
import { createDashboard, SMSBridge } from "sms-bridge";

const sms = new SMSBridge({ /* same config */ });
await sms.init();

const app = new Hono();
app.route("/admin/sms", createDashboard(sms));

Bun.serve({ port: 4000, fetch: app.fetch });
```

`prepublishOnly` builds the dashboard into `dashboard/dist`. A git dependency on this repository needs that build before the UI is present.

## Your own database

`database.type: "custom"` skips SQLite. Pass repository objects that match the ports in `src/core/ports/repositories.ts`:

```ts
database: {
  type: "custom",
  repositories: {
    message,
    provider,
    providerConfig,
    profile,
  },
}
```

The registry still needs `providerConfig.findEnabledOrderedByPriority()` (and `upsert` during init) so it can list the providers you configured. `profile.findById` may return null. Routing then uses every enabled provider on the config.
