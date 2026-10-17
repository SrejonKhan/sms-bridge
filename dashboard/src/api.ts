import ky from "ky";

// The dashboard can be mounted at any base path (/portal, /admin/sms, ...).
// Its API always lives under `<mount>/api/*`, so derive the mount directory
// from the current location instead of hardcoding a path.
const BASE_PATH = window.location.pathname.replace(/[^/]*$/, "");

const api = ky.create({
  prefix: `${BASE_PATH}api/portal`,
});

export interface Profile {
  id: string;
  name: string;
  apiKey: string;
  routingStrategy:
    | "priority_failover"
    | "weighted_distribution"
    | "health_aware"
    | "rule_based"
    | "fixed"
    | "priority";
  routingConfig: string;
  fixedProviderId?: string;
  createdAt: string;
}

export interface Provider {
  id: string;
  name: string;
  type: "bulksmsbd" | "greenweb";
  baseUrl: string;
  apiKey: string;
  apiSecret?: string;
  isActive: boolean;
  realBalance: number;
  createdAt: string;
}

export interface SenderId {
  id: string;
  providerId: string;
  senderId: string;
  isMasked: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface ProfileProvider {
  id: string;
  profileId: string;
  providerId: string;
  senderId?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  profileId: string;
  recipient: string;
  body: string;
  priority: "low" | "normal" | "high" | "critical";
  routingHint?: string;
  isMasked: boolean;
  providerId?: string;
  providerName?: string;
  senderId?: string;
  status: "pending" | "queued" | "sent" | "failed" | "delivered" | "dead";
  routingStrategy?: string;
  cost?: number;
  retryCount: number;
  pivotedFrom?: string;
  responseBody?: string;
  latency?: number;
  queuedAt?: string;
  dequeuedAt?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderConfig {
  id: string;
  displayName: string;
  enabled: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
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

export interface Stats {
  total: number;
  sent: number;
  failed: number;
  pending: number;
  queued: number;
  delivered: number;
  dead: number;
  todayCount?: number;
  sandboxCount?: number;
}

export const getStats = (): Promise<Stats> => api.get("stats").json();
export const getMessages = (limit = 50): Promise<Message[]> =>
  api.get(`messages?limit=${limit}`).json();
const providersApi = ky.create({
  prefix: `${BASE_PATH}api`,
});

export const getConfiguredProviders = (): Promise<ProviderConfig[]> =>
  providersApi.get("providers").json();
export const updateProviderConfig = (
  id: string,
  data: { enabled?: boolean; priority?: number },
): Promise<ProviderConfig> =>
  providersApi.patch(`providers/${id}`, { json: data }).json();

export const createProvider = (data: Partial<Provider>): Promise<Provider> =>
  api.post("providers", { json: data }).json();
export const deleteProvider = (id: string): Promise<{ success: boolean }> =>
  api.delete(`providers/${id}`).json();
export const getProfiles = (): Promise<Profile[]> => api.get("profiles").json();
export const createProfile = (data: Partial<Profile>): Promise<Profile> =>
  api.post("profiles", { json: data }).json();
export const updateProfile = (
  id: string,
  data: Partial<Profile>,
): Promise<Profile> => api.patch(`profiles/${id}`, { json: data }).json();
export const deleteProfile = (id: string): Promise<{ success: boolean }> =>
  api.delete(`profiles/${id}`).json();

export const getProfileProviders = (
  profileId?: string,
): Promise<ProfileProvider[]> =>
  api
    .get("profile-providers", { searchParams: profileId ? { profileId } : {} })
    .json();
export const addProfileProvider = (
  data: Partial<ProfileProvider>,
): Promise<ProfileProvider> =>
  api.post("profile-providers", { json: data }).json();
export const removeProfileProvider = (
  id: string,
): Promise<{ success: boolean }> =>
  api.delete(`profile-providers/${id}`).json();

export const getSenderIds = (): Promise<SenderId[]> =>
  api.get("sender-ids").json();

export const testSend = (data: {
  recipient: string;
  body: string;
  profileId: string;
  priority?: string;
}): Promise<{ success: boolean; messageId?: string }> =>
  api.post("test-send", { json: data }).json();

export const getQueueStatus = (): Promise<QueueStatus> =>
  api.get("queue-status").json();
export const getQueueJobs = (
  types: string[] = ["active"],
  start = 0,
  end = 49,
): Promise<QueueJob[]> =>
  api
    .get("queue-jobs", { searchParams: { types: types.join(","), start, end } })
    .json();

// Sandbox API
const sandbox = ky.create({
  prefix: `${BASE_PATH}api/sandbox`,
});

export interface SandboxMessage {
  id: string;
  providerType: string;
  recipient: string;
  body: string;
  senderId?: string;
  rawRequest?: string;
  createdAt: string;
}

export interface SandboxSettings {
  providerType: string;
  failureRate: number;
  errorCode?: string;
  latency: number;
  updatedAt: string;
}

export const getSandboxMessages = (): Promise<SandboxMessage[]> =>
  sandbox.get("messages").json();
export const getSandboxSettings = (): Promise<SandboxSettings[]> =>
  sandbox.get("settings").json();
export const updateSandboxSettings = (
  providerType: string,
  data: Partial<SandboxSettings>,
): Promise<SandboxSettings> =>
  sandbox.post(`settings/${providerType}`, { json: data }).json();
export const clearSandboxMessages = (): Promise<{ success: boolean }> =>
  sandbox.delete("messages").json();

export default api;
