# Contributing

Repository: [github.com/SrejonKhan/sms-bridge](https://github.com/SrejonKhan/sms-bridge). Published docs: [srejonkhan.github.io/sms-bridge](https://srejonkhan.github.io/sms-bridge/).

1. Fork and branch from `main`.
2. `bun install` at the repository root. For UI work, `bun install` inside `dashboard/` as well.
3. Keep the change on one path: library, API, worker, dashboard, or docs.
4. Run `bun run check` before a pull request. Biome is the formatter and linter: 2-space indent, double quotes.
5. Open the pull request against `main`. Say what changed and how you ran it.

Leave these out of commits: real `configs.yaml` keys, `data/*.db`, and local tool state under `.puku/`.

Preview the docs with `bun run docs`. The site is built from `docs/` and published by `.github/workflows/docs.yml` on push to `main`. `.github/workflows/image.yml` publishes `ghcr.io/srejonkhan/sms-bridge` on the same branch.

Enable Pages once in the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The workflow has nothing to deploy to until that source is selected.

## Layout

```text
src/
  core/            domain types, ports, routing, retry, provider registry
  adapters/
    providers/     BulkSMSBd, GreenWeb, sandbox
    infra/         SQLite, BullMQ, Redis, Prometheus
  api/             Hono routes, controllers, profile auth
  worker/          BullMQ consumer
  jobs/            balance sync (pulse)
  dashboard/       mounts the prebuilt React UI
  client.ts        SMSBridge
  container.ts     composition root
docs/              this site
```

Domain code talks to ports. SQLite, Redis, HTTP, and each SMS vendor are adapters. `createContainer()` wires them.

## Add a built-in provider

Do this when the vendor should work on the stock server from `SMS_CONFIG` or `configs.yaml`, with no application code. A provider that only your app should know about stays in that app. See [Custom providers](./providers.md).

1. Implement `IProviderGateway` (`send(ctx)`, `checkBalance`) in `src/adapters/providers/`.
2. Add a `case` for the type string in `ProviderGatewayFactory`.
3. Extend the provider column enum in `src/infra/db/schema.ts` when the standalone server stores that type.
4. Document the base URL and credential fields in `configs.example.yaml`.

Routing, retries, and the dashboard stay as they are. They only see the port.

## Dashboard

The UI is a Vite and React app in `dashboard/`. `bun run dev` at the root serves `dashboard/dist` at `/portal`. While changing the UI, run the Vite dev server in `dashboard/` so it proxies API calls. Ship UI changes with `bun run build:dashboard` so `dashboard/dist` matches the source.
