import type {
  Message,
  MessageStatus,
  ProfileProvider,
  Provider,
  ProviderConfig,
} from "../domain/models.js";

export interface IMessageRepository {
  create(
    data: Omit<Message, "id" | "createdAt" | "updatedAt">,
  ): Promise<Message>;
  updateStatus(
    id: string,
    status: MessageStatus,
    updates?: Partial<Message>,
  ): Promise<void>;
  findById(id: string): Promise<Message | undefined>;
  findPending(limit?: number): Promise<Message[]>;
  addLog(messageId: string, event: string, detail?: string): Promise<void>;
}

export interface IProviderRepository {
  findByProfile(profileId: string): Promise<Provider[]>;
  findActive(): Promise<Provider[]>;
  updateBalance(id: string, balance: number): Promise<void>;
  updateActive(id: string, isActive: boolean): Promise<void>;
  findProfileProviders(profileId: string): Promise<ProfileProvider[]>;
  getSenderIdString(id: string): Promise<string | undefined>;
}
export interface IProviderConfigRepository {
  findAll(): Promise<ProviderConfig[]>;
  findById(id: string): Promise<ProviderConfig | undefined>;
  update(
    id: string,
    data: Partial<Pick<ProviderConfig, "enabled" | "priority">>,
  ): Promise<ProviderConfig>;
  upsert(data: Omit<ProviderConfig, "createdAt" | "updatedAt">): Promise<void>;
  findEnabledOrderedByPriority(): Promise<ProviderConfig[]>;
}

export interface IProfileRepository {
  findById(id: string): Promise<unknown>;
  findByApiKey(apiKey: string): Promise<unknown>;
}
