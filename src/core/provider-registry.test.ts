import { expect, test } from "bun:test";
import {
  InMemoryBalanceCache,
  InMemoryHealthTracker,
} from "../adapters/infra/in-memory-cache.js";
import { ProviderGatewayFactory } from "../adapters/providers/gateway.factory.js";
import type { ProviderConfig } from "./domain/models.js";
import type {
  IProfileRepository,
  IProviderConfigRepository,
  IProviderRepository,
} from "./ports/repositories.js";
import { ProviderRegistry } from "./provider-registry.js";
import { RoutingEngine } from "./services/routing-engine.js";

const now = new Date();

function configRepo(): IProviderConfigRepository {
  const row: ProviderConfig = {
    id: "sandbox",
    displayName: "Sandbox",
    enabled: true,
    priority: 1,
    createdAt: now,
    updatedAt: now,
  };
  return {
    async findAll() {
      return [row];
    },
    async findById() {
      return row;
    },
    async update() {
      return row;
    },
    async upsert() {},
    async findEnabledOrderedByPriority() {
      return [row];
    },
  };
}

test("a profile linked to unknown provider ids still sends through configured providers", async () => {
  const profiles: IProfileRepository = {
    async findById() {
      return { routingStrategy: "priority_failover" };
    },
    async findByApiKey() {
      return null;
    },
  };
  const providers: IProviderRepository = {
    async findByProfile() {
      return [];
    },
    async findActive() {
      return [];
    },
    async updateBalance() {},
    async updateActive() {},
    async findProfileProviders() {
      return [
        {
          id: "link-1",
          profileId: "profile-1",
          providerId: "database-uuid",
          senderId: "sender-row",
        },
      ];
    },
    async getSenderIdString() {
      return "FROM-DB";
    },
  };

  const registry = new ProviderRegistry(
    {
      providers: {
        sandbox: {
          api_key: "sandbox",
          sender_ids: ["SANDBOX"],
          base_url: "http://sandbox",
          type: "sandbox",
        },
      },
    },
    configRepo(),
    new ProviderGatewayFactory(),
    profiles,
    providers,
    new RoutingEngine(),
    new InMemoryBalanceCache(),
    new InMemoryHealthTracker(),
  );

  const result = await registry.sendSms("01700000000", "hello", "profile-1");

  expect(result.success).toBe(true);
  expect(result.providerId).toBe("sandbox");
});
