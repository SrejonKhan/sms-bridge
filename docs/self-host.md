# Self-host

Pull `ghcr.io/srejonkhan/sms-bridge` and put it in your own Compose file. Redis is the queue. The app container is the HTTP API, the dashboard, and a worker. Provider keys live in `SMS_CONFIG` on that service.

The image sends through BulkSMSBd, GreenWeb, and sandbox. A provider class from your application is not in this image. Use the [library](./library.md) for that.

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
      - "3000:3000"
    environment:
      REDIS_URL: redis://redis:6379
      SMS_CONFIG: |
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
    volumes:
      - sms-data:/app/data
    depends_on:
      - redis

volumes:
  redis-data:
  sms-data:
```

Each provider needs `api_key`, `sender_ids`, and `base_url`. Add `type: sandbox` for a provider that accepts the send and does not call a vendor. `routing` is optional. `priority_failover` is the profile default.

```bash
docker compose up -d
docker compose logs sms-bridge | grep "API Key"
```

The first start creates the database and a profile. That API key is the bearer token for the [HTTP API](./http-api.md).

- API: `http://localhost:3000`
- Health: `GET /health`
- Metrics: `GET /metrics`
- Dashboard: `http://localhost:3000/portal`

`docker compose down` stops the stack. SQLite stays in `sms-data`.

`DB_PATH` defaults to `/app/data/sms-bridge.db`. Point the volume at `/app/data` when you keep that path.

## More consumers

The `sms-bridge` service already runs one worker. Add another service from the same image when you want more queue consumers, or the balance pulse. Give it the same `REDIS_URL`, `SMS_CONFIG`, and `sms-data` volume.

| Command | Role |
| --- | --- |
| `bun run src/worker/index.ts` | Another queue consumer |
| `bun run src/jobs/index.ts` | Balance sync every 5 minutes (`PULSE_INTERVAL_MINUTES`) |
