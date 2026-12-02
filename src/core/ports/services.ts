import type {
  GlobalRoutingConfig,
  MessageRequest,
  ProviderCandidate,
  RoutingStrategy,
  SendResult,
} from "../domain/models.js";

export interface IBalanceCache {
  getOptimisticBalance(providerId: string): Promise<number>;
  deductBalance(providerId: string, amount: number): Promise<boolean>;
  syncBalance(providerId: string, balance: number): Promise<void>;
  markInactive(providerId: string): Promise<void>;
  isActive(providerId: string): Promise<boolean>;
}

/** Fields every gateway receives. Vendor-specific request data rides in `metadata`. */
export interface GatewaySendContext {
  recipient: string;
  body: string;
  senderId: string;
  metadata?: Record<string, unknown>;
}

/**
 * One provider entry on `SMSBridgeConfig`. Built-in vendors use `apiKey` and
 * `baseUrl`. Any other vendor uses `gateway` or `config`.
 */
export interface ProviderEntry {
  type?: string;
  senderIds?: string[];
  apiKey?: string;
  apiSecret?: string;
  baseUrl?: string;
  /** Opaque vendor settings. Passed through to the gateway factory unchanged. */
  config?: unknown;
  /** Already constructed gateway. Skips the factory. */
  gateway?: IProviderGateway;
}

/** Argument passed to a gateway factory. `config` is the raw provider entry value. */
export interface GatewayFactoryEntry {
  id: string;
  type: string;
  senderIds: string[];
  config: unknown;
}

export type GatewayFactoryFn = (entry: GatewayFactoryEntry) => IProviderGateway;

export interface IProviderGateway {
  readonly type: string;
  send(ctx: GatewaySendContext): Promise<SendResult>;
  checkBalance(): Promise<number>;
}

export interface IProviderGatewayFactory {
  create(
    type: string,
    baseUrl: string,
    apiKey: string,
    apiSecret?: string,
  ): IProviderGateway;
}

export interface QueueJob {
  id?: string;
  name: string;
  data: unknown;
  status: string;
  failedReason?: string;
  stacktrace?: string[];
  processedOn?: number;
  finishedOn?: number;
  timestamp: number;
}

export interface QueueStatus {
  counts: {
    active: number;
    waiting: number;
    failed: number;
    completed: number;
    delayed: number;
  };
  activeJobs: QueueJob[];
  waitingJobs: QueueJob[];
  failedJobs: QueueJob[];
}

export interface IQueueService {
  enqueue(
    jobName: string,
    data: unknown,
    opts?: { delay?: number },
  ): Promise<void>;
  getQueueStatus(): Promise<QueueStatus>;
  getJobs(types: string[], start?: number, end?: number): Promise<QueueJob[]>;
}

export interface IMetricsService {
  recordSend(providerType: string, success: boolean): void;
  recordLatency(providerType: string, durationMs: number): void;
  recordFailure(providerType: string, reason: string): void;
  recordQueueDepth(depth: number): void;
}

export interface IRoutingEngine {
  selectProvider(
    profileId: string,
    request: MessageRequest,
    candidates: ProviderCandidate[],
    strategy: RoutingStrategy,
    globalConfig?: GlobalRoutingConfig,
  ): Promise<ProviderCandidate>;
}

export interface IHealthTracker {
  getHealthScore(providerId: string): Promise<number>;
  recordSuccess(providerId: string): Promise<void>;
  recordFailure(providerId: string): Promise<void>;
}

export interface IRetryEngine {
  shouldRetry(error: unknown, retryCount: number): boolean;
  getDelay(retryCount: number, error: unknown): number;
  canPivot(retryCount: number): boolean;
}
