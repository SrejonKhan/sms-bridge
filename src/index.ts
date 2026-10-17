export { SMSBridge } from "./client.js";
export type { SMSBridgeConfig } from "./client.js";

// Management dashboard (also available via the "sms-bridge/dashboard" subpath)
export { createDashboard } from "./dashboard/index.js";
export type {
  DashboardDependencies,
  DashboardSource,
} from "./dashboard/index.js";

// Export Core Ports
export type {
  IMessageRepository,
  IProviderRepository,
  IProviderConfigRepository,
  IProfileRepository,
} from "./core/ports/repositories.js";

export type {
  IBalanceCache,
  IProviderGateway,
  IProviderGatewayFactory,
  IQueueService,
  IMetricsService,
  IRoutingEngine,
  IHealthTracker,
  IRetryEngine,
  QueueJob,
  QueueStatus,
} from "./core/ports/services.js";

// Export Core Domain Models & Types
export type {
  ProviderType,
  MessageStatus,
  Priority,
  RoutingStrategy,
  RoutingRule,
  GlobalRoutingConfig,
  MessageRequest,
  Provider,
  SenderId,
  ProfileProvider,
  Message,
  ProviderCandidate,
  SendResult,
  ProviderConfig,
} from "./core/domain/models.js";

export { GatewayError } from "./core/errors.js";

// Export Infrastructure Adapters for advanced custom assembly
export { SQLiteMessageRepository } from "./adapters/infra/sqlite-message.repository.js";
export { SQLiteProfileRepository } from "./adapters/infra/sqlite-profile.repository.js";
export { SQLiteProviderRepository } from "./adapters/infra/sqlite-provider.repository.js";
export { SQLiteProviderConfigRepository } from "./adapters/infra/sqlite-provider-config.repository.js";
export { BullMqQueueService } from "./adapters/infra/bullmq-queue.service.js";
export { RedisBalanceCache } from "./adapters/infra/redis-balance.cache.js";
export { RedisHealthTracker } from "./adapters/infra/redis-health.tracker.js";
export { InMemoryBalanceCache, InMemoryHealthTracker, InMemoryQueueService } from "./adapters/infra/in-memory-cache.js";
export { BulkSMSBdGateway } from "./adapters/providers/bulk-sms-bd.gateway.js";
export { GreenWebGateway } from "./adapters/providers/greenweb.gateway.js";
export { ProviderGatewayFactory } from "./adapters/providers/gateway.factory.js";
