# Self-host

Self-hosting runs the HTTP API. Callers in any language send with `POST /v1/sms/send`. A JavaScript or TypeScript application on Bun can embed the [library](./library.md) instead, and then it does not run this server.

Pull `ghcr.io/srejonkhan/sms-bridge`. Redis is the queue. One container serves the HTTP API, the dashboard, and a worker. The image sends through BulkSMSBd, GreenWeb, and sandbox.

## Config file

Create `sms-bridge.yaml` in the project that owns the Compose file. Keys stay in that file.

```yaml
port: 8080
redis_url: redis://redis:6379
db_path: /app/data/sms-bridge.db

providers:
  bulksmsbd:
    api_key: "replace-me"
    sender_ids:
      - "SENDER"
    base_url: "https://api.bulksmsbd.com/v1"
  greenweb:
    api_key: "replace-me"
    sender_ids:
      - "SENDER"
    base_url: "https://api.greenweb.com.bd/api.php"

routing:
  priority_failover: {}
```

Each provider needs `api_key`, `sender_ids`, and `base_url`. Add `type: sandbox` for a provider that accepts the send and does not call a vendor. `routing` is optional. `priority_failover` is the profile default.

`port` is the port inside the container. Publish that same port in Compose. `redis_url` uses the Compose service name `redis`. `db_path` is the SQLite file on the mounted volume.

## Compose

```yaml
services:
  redis:
    image: redis:7-alpine
    restart: unless-stopped
    volumes:
      - redis-data:/data

  sms-bridge:
    image: ghcr.io/srejonkhan/sms-bridge:latest
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - ./sms-bridge.yaml:/app/config/configs.yaml:ro
      - sms-data:/app/data
    depends_on:
      - redis

volumes:
  redis-data:
  sms-data:
```

```bash
docker compose up -d
docker compose logs sms-bridge | grep "API Key"
```

The first start creates the database and a profile. That API key is the bearer token. The request shape is the [HTTP API](./http-api.md).

- API: `http://localhost:8080`
- Health: `GET /health`
- Metrics: `GET /metrics`
- Dashboard: `http://localhost:8080/portal`

`docker compose down` stops the stack. SQLite stays in `sms-data`.

## More consumers

The `sms-bridge` service already runs one worker. Add another service from the same image when you want more queue consumers, or the balance pulse. Mount the same `sms-bridge.yaml` and the same `sms-data` volume.

| Command | Role |
| --- | --- |
| `bun run src/worker/index.ts` | Another queue consumer |
| `bun run src/jobs/index.ts` | Balance sync every 5 minutes (`PULSE_INTERVAL_MINUTES`) |
