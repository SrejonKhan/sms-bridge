import { Hono } from "hono";
import { logger } from "hono/logger";
import { config } from "../config/index.js";
import { createContainer, createRedisClient } from "../container.js";
import { GatewayError } from "../core/errors.js";
import { createDashboard } from "../dashboard/index.js";
import { createSmsWorker } from "../worker/sms.worker.js";
import { createPortalRoutes } from "./routes/portal.routes.js";
import { createProviderRoutes } from "./routes/provider.routes.js";
import { createSandboxRoutes } from "./routes/sandbox.routes.js";
import { createSmsRoutes } from "./routes/sms.routes.js";

const container = await createContainer();

// Start Worker in the same process for development convenience
const workerRedis = createRedisClient(config.REDIS_URL);
createSmsWorker({
  messageRepo: container.messageRepo,
  providerRegistry: container.providerRegistry,
  queueService: container.queueService,
  metrics: container.metrics,
  redis: workerRedis,
});

console.log("SMS Worker started in API process");

const app = new Hono();

app.use("*", logger());

app.get("/health", (c) => c.json({ status: "ok" }));

app.get("/metrics", async (c) => {
  const metrics = await container.metrics.registry.metrics();
  return c.text(metrics, 200, {
    "Content-Type": container.metrics.registry.contentType,
  });
});

app.route(
  "/v1/sms",
  createSmsRoutes(container.messageRepo, container.queueService),
);
app.route(
  "/api/v1/providers",
  createProviderRoutes(
    container.providerConfigRepo,
    container.providerRegistry,
  ),
);
app.route(
  "/api/portal",
  createPortalRoutes(container.messageRepo, container.queueService),
);
app.route("/sandbox", createSandboxRoutes(container.sandboxController));

// Management dashboard (UI + its API), self-contained and mountable anywhere
app.route("/portal", createDashboard(container));

app.onError((err, c) => {
  console.error("API Error:", err);
  if (err instanceof GatewayError) {
    return c.json(
      { error: err.message, code: err.code },
      err.statusCode as 400 | 401 | 404 | 500,
    );
  }
  return c.json({ error: "Gateway Error", code: "INTERNAL_ERROR" }, 500);
});

const port = parseInt(process.env.PORT || "3000", 10);

function isPortInUse(err: unknown): boolean {
  if (err instanceof Error) {
    const msg = err.message || "";
    return (
      msg.includes("EADDRINUSE") ||
      msg.includes("port") ||
      msg.includes("in use")
    );
  }
  return false;
}

try {
  const server = Bun.serve({
    port,
    fetch: app.fetch,
  });
  console.log(`SMSBridge API listening on ${server.hostname}:${server.port}`);
} catch (err: unknown) {
  if (isPortInUse(err)) {
    console.error(
      `[SMSBridge] Port ${port} is already in use. Is another instance running?`,
    );
    process.exit(1);
  }
  throw err;
}
