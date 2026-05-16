import { config } from "../config/index.js";
import { createContainer, createRedisClient } from "../container.js";
import { createSmsWorker } from "./sms.worker.js";

async function main() {
  const container = await createContainer();
  const workerRedis = createRedisClient(config.REDIS_URL);
  const worker = createSmsWorker({
    messageRepo: container.messageRepo,
    providerRegistry: container.providerRegistry,
    queueService: container.queueService,
    metrics: container.metrics,
    redis: workerRedis,
  });

  console.log("SMS Worker started");

  process.on("SIGTERM", async () => {
    console.log("Shutting down worker...");
    await worker.close();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("Worker crashed:", err);
  process.exit(1);
});
