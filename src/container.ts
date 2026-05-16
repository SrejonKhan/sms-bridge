import { eq } from "drizzle-orm";
import type { RedisOptions } from "ioredis";
import Redis from "ioredis";
import { config } from "./config/index.js";
import { db } from "./infra/db/connection.js";
import { providers } from "./infra/db/schema.js";

function parseRedisUrl(url: string): RedisOptions {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parseInt(parsed.port || "6379", 10),
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    db: parsed.pathname ? parseInt(parsed.pathname.slice(1), 10) || 0 : 0,
    lazyConnect: true,
    connectTimeout: 5000,
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
    retryStrategy: (times: number) => {
      if (times > 3) return null;
      return Math.min(times * 500, 2000);
    },
  };
}

let redisLoggedError = false;

export function createRedisClient(url: string): Redis {
  const options = parseRedisUrl(url);
  const client = new Redis(options);
  client.on("error", (_err: Error) => {
    if (!redisLoggedError) {
      console.error("[Redis] Connection failed. Is Redis running?");
      redisLoggedError = true;
    }
  });
  return client;
}

import { BullMqQueueService } from "./adapters/infra/bullmq-queue.service.js";
import { PrometheusMetricsService } from "./adapters/infra/prometheus-metrics.service.js";
import { RedisBalanceCache } from "./adapters/infra/redis-balance.cache.js";
import { RedisHealthTracker } from "./adapters/infra/redis-health.tracker.js";
import { SQLiteMessageRepository } from "./adapters/infra/sqlite-message.repository.js";
import { SQLiteProfileRepository } from "./adapters/infra/sqlite-profile.repository.js";
import { SQLiteProviderRepository } from "./adapters/infra/sqlite-provider.repository.js";
import { SQLiteProviderConfigRepository } from "./adapters/infra/sqlite-provider-config.repository.js";
import { BulkSMSBdGateway } from "./adapters/providers/bulk-sms-bd.gateway.js";
import { ProviderGatewayFactory } from "./adapters/providers/gateway.factory.js";
import { GreenWebGateway } from "./adapters/providers/greenweb.gateway.js";
import { SandboxController } from "./api/controllers/sandbox.controller.js";
import type { IProviderGateway } from "./core/ports/services.js";
import { ProviderRegistry } from "./core/provider-registry.js";
import { RetryEngine } from "./core/services/retry-engine.js";
import { RoutingEngine } from "./core/services/routing-engine.js";
import { loadProviderCredentials } from "./infra/provider-config.loader.js";

export async function createContainer() {
  const messageRepo = new SQLiteMessageRepository();
  const providerRepo = new SQLiteProviderRepository();
  const redisClient = createRedisClient(config.REDIS_URL);
  const balanceCache = new RedisBalanceCache(redisClient);
  const healthTracker = new RedisHealthTracker(redisClient);
  const queueService = new BullMqQueueService(redisClient);
  const metrics = new PrometheusMetricsService();
  const routingEngine = new RoutingEngine();
  const retryEngine = new RetryEngine();

  const providerConfigRepo = new SQLiteProviderConfigRepository();
  const profileRepo = new SQLiteProfileRepository();
  const gatewayFactory = new ProviderGatewayFactory();
  const sandboxController = new SandboxController();

  // 1. Load YAML Credentials
  const fullConfig = loadProviderCredentials();

  // 2. Initialize ProviderRegistry
  const providerRegistry = new ProviderRegistry(
    fullConfig,
    providerConfigRepo,
    gatewayFactory,
    profileRepo,
    providerRepo,
    routingEngine,
    balanceCache,
    healthTracker,
  );

  // 3. Seed provider_configs from YAML keys
  const credEntries = Object.entries(fullConfig.providers);
  for (let i = 0; i < credEntries.length; i++) {
    const [id, _] = credEntries[i];
    await providerConfigRepo.upsert({
      id,
      displayName: id.charAt(0).toUpperCase() + id.slice(1),
      enabled: true,
      priority: i + 1,
    });
  }

  const gateways = new Map<string, IProviderGateway>();

  // Initialize gateways from Database (LEGACY - keep for now if needed, but registry is new way)
  const dbProviders = db
    .select()
    .from(providers)
    .where(eq(providers.isActive, true))
    .all();
  for (const p of dbProviders) {
    if (p.type === "bulksmsbd") {
      gateways.set(
        p.id,
        new BulkSMSBdGateway(p.baseUrl, p.apiKey, p.apiSecret || ""),
      );
    } else if (p.type === "greenweb") {
      gateways.set(p.id, new GreenWebGateway(p.baseUrl, p.apiKey));
    }
  }

  return {
    messageRepo,
    providerRepo,
    providerConfigRepo,
    balanceCache,
    healthTracker,
    queueService,
    metrics,
    routingEngine,
    retryEngine,
    gateways,
    redisClient,
    providerRegistry,
    sandboxController,
  };
}
