import {
  type GatewaySendContext,
  type IProviderGateway,
  SMSBridge,
} from "../src/index.js";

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

/**
 * Example 3: A provider whose credentials and HTTP body are not apiKey/baseUrl.
 * The gateway instance closes over Twilio-shaped account fields. The factory
 * receives an unrelated username/password config and builds that vendor's client.
 */
class TwilioGateway implements IProviderGateway {
  readonly type = "twilio";

  constructor(
    private readonly account: {
      accountSid: string;
      authToken: string;
      from: string;
    },
  ) {}

  async send(ctx: GatewaySendContext) {
    console.log(
      "[Twilio] account",
      this.account.accountSid,
      "metadata",
      ctx.metadata,
    );
    return { success: true, messageId: "SM123" };
  }

  async checkBalance() {
    return 0;
  }
}

class OnnoRokomGateway implements IProviderGateway {
  readonly type = "onnorokom";

  constructor(
    private readonly account: { userName: string; userPassword: string },
  ) {}

  async send(ctx: GatewaySendContext) {
    console.log(
      "[OnnoRokom] user",
      this.account.userName,
      "metadata",
      ctx.metadata,
    );
    return { success: true, messageId: "ok-1" };
  }

  async checkBalance() {
    return 0;
  }
}

async function runCustomProviderExample() {
  console.log("\n--- Running Custom Provider Example ---");

  const sms = new SMSBridge({
    providers: {
      twilio: {
        type: "twilio",
        senderIds: ["+15551212"],
        gateway: new TwilioGateway({
          accountSid: "AC123",
          authToken: "secret",
          from: "+15551212",
        }),
      },
      onnorokom: {
        type: "onnorokom",
        senderIds: ["BRAND"],
        config: {
          userName: "demo-user",
          userPassword: "demo-password",
        },
      },
    },
    gateways: {
      onnorokom: (entry) =>
        new OnnoRokomGateway(
          entry.config as { userName: string; userPassword: string },
        ),
    },
    database: {
      type: "memory",
    },
    routing: {
      defaultStrategy: "priority_failover",
    },
  });

  await sms.init();

  const result = await sms.send({
    recipient: "01700000000",
    body: "Hello from a vendor-shaped gateway.",
    routingHint: "twilio",
    metadata: { campaign: "otp" },
  });

  console.log("Custom Provider Result:", result);
}

// Run the examples
async function runAll() {
  await runCustomProviderExample();
  await runZeroInfraExample();
  await runProductionExample();
}

runAll().catch(console.error);
