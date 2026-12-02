export { BullMqQueueService } from "./adapters/infra/bullmq-queue.service.js";
export {
  InMemoryBalanceCache,
  InMemoryHealthTracker,
  InMemoryQueueService,
} from "./adapters/infra/in-memory-cache.js";
export { RedisBalanceCache } from "./adapters/infra/redis-balance.cache.js";
export { RedisHealthTracker } from "./adapters/infra/redis-health.tracker.js";
// Export Infrastructure Adapters for advanced custom assembly
export { SQLiteMessageRepository } from "./adapters/infra/sqlite-message.repository.js";
export { SQLiteProfileRepository } from "./adapters/infra/sqlite-profile.repository.js";
export { SQLiteProviderRepository } from "./adapters/infra/sqlite-provider.repository.js";
export { SQLiteProviderConfigRepository } from "./adapters/infra/sqlite-provider-config.repository.js";
export { BulkSMSBdGateway } from "./adapters/providers/bulk-sms-bd.gateway.js";
export { ProviderGatewayFactory } from "./adapters/providers/gateway.factory.js";
export { GreenWebGateway } from "./adapters/providers/greenweb.gateway.js";
export type { SMSBridgeConfig } from "./client.js";
export { SMSBridge } from "./client.js";
// Export Core Domain Models & Types
export type {
  GlobalRoutingConfig,
  Message,
  MessageRequest,
  MessageStatus,
  Priority,
  ProfileProvider,
  Provider,
  ProviderCandidate,
  ProviderConfig,
  ProviderType,
  RoutingRule,
  RoutingStrategy,
  SenderId,
  SendResult,
} from "./core/domain/models.js";
export { GatewayError } from "./core/errors.js";
// Export Core Ports
export type {
  IMessageRepository,
  IProfileRepository,
  IProviderConfigRepository,
  IProviderRepository,
} from "./core/ports/repositories.js";
export type {
  GatewayFactoryEntry,
  GatewayFactoryFn,
  GatewaySendContext,
  IBalanceCache,
  IHealthTracker,
  IMetricsService,
  IProviderGateway,
  IProviderGatewayFactory,
  IQueueService,
  IRetryEngine,
  IRoutingEngine,
  ProviderEntry,
  QueueJob,
  QueueStatus,
} from "./core/ports/services.js";
export type {
  DashboardDependencies,
  DashboardSource,
} from "./dashboard/index.js";
// Management dashboard (also available via the "sms-bridge/dashboard" subpath)
export { createDashboard } from "./dashboard/index.js";
export { listen } from "./http/listen.js";
