import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import type { RedisOptions } from "ioredis";
import Redis from "ioredis";
import { config as dotenvConfig } from "./config/index.js";
import { db, initializeDatabase } from "./infra/db/connection.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
import {
  InMemoryBalanceCache,
  InMemoryHealthTracker,
  InMemoryQueueService,
} from "./adapters/infra/in-memory-cache.js";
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
import type {
  GatewayFactoryFn,
  IBalanceCache,
  IHealthTracker,
  IProviderGateway,
  IQueueService,
  ProviderEntry,
} from "./core/ports/services.js";
import {
  type BridgeConfig,
  ProviderRegistry,
} from "./core/provider-registry.js";
import { RetryEngine } from "./core/services/retry-engine.js";
import { RoutingEngine } from "./core/services/routing-engine.js";
import { providers as schemaProviders } from "./infra/db/schema.js";
import { loadProviderCredentials } from "./infra/provider-config.loader.js";

function defaultBaseUrl(type: string): string | undefined {
  if (type === "bulksmsbd") return "https://api.bulksmsbd.com/v1";
  if (type === "greenweb") return "https://api.greenweb.com.bd/api.php";
  return undefined;
}

export interface SMSBridgeConfig {
  providers: {
    [key: string]: ProviderEntry;
  };
  /** Factories keyed by provider type. Invoked once per provider id. */
  gateways?: {
    [type: string]: GatewayFactoryFn;
  };
  database?: {
    type: "sqlite" | "memory" | "custom";
    path?: string;
    repositories?: {
      message?: any;
      provider?: any;
      providerConfig?: any;
      profile?: any;
    };
  };
  redis?: {
    url: string;
    useQueue?: boolean;
  };
  routing?: {
    defaultStrategy?: string;
    weightedWeights?: {
      [providerId: string]: number;
    };
    rules?: Array<{
      prefix: string;
      provider: string;
    }>;
  };
}

export async function createContainer(libConfig?: SMSBridgeConfig) {
  let messageRepo: any;
  let providerRepo: any;
  let providerConfigRepo: any;
  let profileRepo: any;

  let balanceCache: IBalanceCache;
  let healthTracker: IHealthTracker;
  let queueService: IQueueService;
  let redisClient: Redis | undefined;
  let redisUrl = dotenvConfig.REDIS_URL;
  let listenPort = dotenvConfig.PORT;

  let fullConfig: BridgeConfig;

  // 1. Initialize configuration & database
  if (libConfig) {
    // A. Map user config to internal FullConfig
    fullConfig = {
      providers: {},
      routing: {},
    };

    for (const [id, value] of Object.entries(libConfig.providers)) {
      const type = value.type || id;
      fullConfig.providers[id] = {
        api_key: value.apiKey,
        api_secret: value.apiSecret,
        sender_ids: value.senderIds || [],
        base_url: value.baseUrl || defaultBaseUrl(type),
        type,
        config: value.config,
        gateway: value.gateway,
      };
    }

    if (libConfig.routing) {
      fullConfig.routing = {
        priority_failover:
          libConfig.routing.defaultStrategy === "priority_failover"
            ? {}
            : undefined,
        weighted_distribution: libConfig.routing.weightedWeights
          ? { weights: libConfig.routing.weightedWeights }
          : undefined,
        health_aware:
          libConfig.routing.defaultStrategy === "health_aware"
            ? { window_size: 50, fail_threshold: 0.85 }
            : undefined,
        rule_based: libConfig.routing.rules
          ? {
              rules: libConfig.routing.rules.map((rule) => ({
                prefix: rule.prefix,
                provider: rule.provider,
              })),
            }
          : undefined,
      };
    }

    // B. Setup repositories
    const dbType = libConfig.database?.type || "memory";

    if (dbType === "custom") {
      const repos = libConfig.database?.repositories || {};
      messageRepo = repos.message;
      providerRepo = repos.provider;
      providerConfigRepo = repos.providerConfig;
      profileRepo = repos.profile;
    } else {
      const dbPath =
        dbType === "memory"
          ? ":memory:"
          : libConfig.database?.path || "./data/sms-bridge.db";
      await initializeDatabase(dbPath);

      if (dbType === "memory") {
        try {
          const { migrate } = await import("drizzle-orm/bun-sqlite/migrator");
          const migrationsFolder = join(__dirname, "./infra/db/migrations");
          migrate(db, { migrationsFolder });
        } catch (e) {
          console.error("[SMSBridge] Migration error detail:", e);
          console.warn(
            "[SMSBridge] In-memory DB migration skipped or failed. Ensure migrations folder exists.",
          );
        }
      }

      messageRepo = new SQLiteMessageRepository();
      providerRepo = new SQLiteProviderRepository();
      providerConfigRepo = new SQLiteProviderConfigRepository();
      profileRepo = new SQLiteProfileRepository();
    }

    // C. Setup Cache & Queue
    if (libConfig.redis?.url) {
      redisUrl = libConfig.redis.url;
      redisClient = createRedisClient(redisUrl);
      balanceCache = new RedisBalanceCache(redisClient);
      healthTracker = new RedisHealthTracker(redisClient);
      queueService = new BullMqQueueService(redisClient);
    } else {
      balanceCache = new InMemoryBalanceCache();
      healthTracker = new InMemoryHealthTracker();
      queueService = new InMemoryQueueService();
    }
  } else {
    // Standalone server. The config file supplies providers and runtime settings.
    const loaded = loadProviderCredentials();
    fullConfig = loaded;
    const dbPath =
      loaded.db_path || dotenvConfig.DB_PATH || "./data/sms-bridge.db";
    redisUrl = loaded.redis_url || dotenvConfig.REDIS_URL;
    listenPort = loaded.port || dotenvConfig.PORT;

    await initializeDatabase(dbPath);

    messageRepo = new SQLiteMessageRepository();
    providerRepo = new SQLiteProviderRepository();
    providerConfigRepo = new SQLiteProviderConfigRepository();
    profileRepo = new SQLiteProfileRepository();

    redisClient = createRedisClient(redisUrl);
    balanceCache = new RedisBalanceCache(redisClient);
    healthTracker = new RedisHealthTracker(redisClient);
    queueService = new BullMqQueueService(redisClient);
  }

  const metrics = new PrometheusMetricsService();
  const routingEngine = new RoutingEngine();
  const retryEngine = new RetryEngine();
  const gatewayFactory = new ProviderGatewayFactory();
  const sandboxController = new SandboxController();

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
    libConfig?.gateways,
  );

  // 3. Seed provider_configs from credentials keys (only if repository exists)
  if (providerConfigRepo) {
    try {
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
    } catch (e) {
      console.warn(
        "[SMSBridge] Automatic provider seeding skipped (custom repository or DB not ready).",
      );
    }
  }

  const gateways = new Map<string, IProviderGateway>();

  // Legacy fallback database provider loading (only if db exists and is active)
  if (db) {
    try {
      const dbProviders = db
        .select()
        .from(schemaProviders)
        .where(eq(schemaProviders.isActive, true))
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
    } catch (e) {
      // Ignored for environments without tables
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
    redisUrl,
    port: listenPort,
    providerRegistry,
    sandboxController,
  };
}
