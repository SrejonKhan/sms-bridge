import { SMSBridge } from "../src/index.js";

/**
 * Example 1: Zero-Infrastructure / Synchronous Direct Mode
 * Useful for microservices, Serverless/Edge functions, or applications
 * that want to send SMS instantly without managing an external Redis instance.
 */
async function runZeroInfraExample() {
  console.log("\n--- Running Zero-Infrastructure Example ---");

  // 1. Configure the SMSBridge client
  const sms = new SMSBridge({
    providers: {
      sandbox: {
        apiKey: "sandbox-api-key",
        baseUrl: "https://api.sandbox.mock",
        type: "sandbox",
        senderIds: ["BRAND_NAME"],
      },
    },
    // We set database to 'memory' so no SQLite files are created on disk.
    // In-memory balance caching and health metrics tracking are automatically used.
    database: {
      type: "memory", 
    },
    routing: {
      defaultStrategy: "priority_failover",
    },
  });

  // 2. Initialize the client (compiles dependency graphs, boots gateways)
  await sms.init();

  // 3. Send SMS synchronously
  const result = await sms.send({
    recipient: "01700000000",
    body: "Hello! This is a synchronous direct SMS sent with zero infrastructure.",
    priority: "high",
  });

  console.log("Send Result:", result);
  // Result shape:
  // {
  //   success: true,
  //   messageId: "sbx-xxxxxxxxx",
  //   status: "sent",
  //   providerName: "sandbox",
  //   providerId: "sandbox"
  // }
}

/**
 * Example 2: Distributed Production Mode (Asynchronous Redis Queues & SQLite Persistence)
 * Recommended for production systems handling high SMS volumes.
 * Under the hood, SMSBridge enqueues messages to Redis using BullMQ,
 * processes them via a resilient background worker, and persists records in SQLite.
 */
async function runProductionExample() {
  console.log("\n--- Running Distributed Production Example ---");

  // 1. Configure the client with SQLite storage and Redis queues
  const sms = new SMSBridge({
    providers: {
      sandbox: {
        apiKey: "sandbox-api-key",
        baseUrl: "https://api.sandbox.mock",
        type: "sandbox",
        senderIds: ["BRAND_NAME"],
      },
    },
    // SQLite file database for message logs, retry states, and profiles
    database: {
      type: "sqlite",
      path: "./data/production-sms-bridge.db",
    },
    // Redis configuration for BullMQ queues and persistent balance caches/health states
    redis: {
      url: "redis://localhost:6379",
      useQueue: true, // Tells send() to push to queue and return instantly
    },
    routing: {
      defaultStrategy: "priority_failover",
    },
  });

  // 2. Initialize the client
  await sms.init();

  // 3. Optional: Trigger migrations programmatically to make sure SQLite tables exist
  await sms.migrate();

  // 4. Send SMS asynchronously (returns instantly with a queued job)
  const result = await sms.send({
    recipient: "01700000000",
    body: "Hi! This SMS is enqueued to BullMQ and will be sent in the background.",
    priority: "normal",
  });

  console.log("Queue Result:", result);
  // Result shape:
  // {
  //   success: true,
  //   messageId: "5c3396b4-82c8-464f-8e1a-edbe2031f9da",
  //   status: "queued"
  // }

  // Clean up Redis client connection to allow process to exit in this demo
  const container = sms.getContainer();
  if (container.redisClient) {
    await container.redisClient.quit();
  }
}

// Run the examples
async function runAll() {
  await runZeroInfraExample();
  await runProductionExample();
}

runAll().catch(console.error);
