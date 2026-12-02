export type ProviderType = "bulksmsbd" | "greenweb" | "sandbox" | (string & {});

export type MessageStatus =
  | "pending"
  | "queued"
  | "sent"
  | "failed"
  | "delivered"
  | "dead";

export type Priority = "low" | "normal" | "high" | "critical";

export type RoutingStrategy =
  | "priority_failover"
  | "weighted_distribution"
  | "health_aware"
  | "rule_based"
  | "fixed"
  | "priority";

export interface RoutingRule {
  prefix?: string;
  provider?: string;
  default?: string;
}

export interface GlobalRoutingConfig {
  priority_failover?: Record<string, unknown>;
  weighted_distribution?: {
    weights?: Record<string, number>;
  };
  health_aware?: {
    window_size: number;
    fail_threshold: number;
  };
  rule_based?: {
    rules: RoutingRule[];
  };
}

export interface MessageRequest {
  recipient: string;
  body: string;
  priority: Priority;
  routingHint?: string;
  isMasked?: boolean;
}

export interface Provider {
  id: string;
  name: string;
  type: ProviderType;
  baseUrl: string;
  apiKey: string;
  apiSecret?: string;
  isActive: boolean;
  realBalance: number;
}

export interface SenderId {
  id: string;
  providerId: string;
  senderId: string;
  isMasked: boolean;
  isActive: boolean;
}

export interface ProfileProvider {
  id: string;
  profileId: string;
  providerId: string;
  senderId: string;
}

export interface Message {
  id: string;
  profileId: string;
  recipient: string;
  body: string;
  priority: Priority;
  routingHint?: string;
  isMasked: boolean;
  providerId?: string;
  providerName?: string;
  senderId?: string;
  status: MessageStatus;
  routingStrategy?: RoutingStrategy;
  cost?: number;
  retryCount: number;
  pivotedFrom?: string;
  responseBody?: string;

  // Internal Timing & Metrics
  latency?: number; // Total processing time (processedAt - createdAt)
  queuedAt?: Date;
  dequeuedAt?: Date;
  processedAt?: Date; // Time when gateway accepted the message

  createdAt: Date;
  updatedAt: Date;
}

export interface ProviderCandidate {
  provider: Provider;
  senderId: SenderId;
  optimisticBalance: number;
  healthScore: number;
}

export interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  balance?: number;
  providerId?: string;
  providerName?: string;
  routingStrategy?: RoutingStrategy;
}
export interface ProviderConfig {
  id: string;
  displayName: string;
  enabled: boolean;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
}
