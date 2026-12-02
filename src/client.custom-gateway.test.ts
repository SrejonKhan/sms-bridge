import { describe, expect, test } from "bun:test";
import { SMSBridge } from "./client.js";
import type { SMSBridgeConfig } from "./container.js";
import type { ProviderConfig } from "./core/domain/models.js";
import type {
  GatewaySendContext,
  IProviderGateway,
} from "./core/ports/services.js";

function testDatabase(): NonNullable<SMSBridgeConfig["database"]> {
  const rows = new Map<string, ProviderConfig>();
  return {
    type: "custom",
    repositories: {
      message: {
        async create(data: { profileId: string }) {
          return {
            ...data,
            id: crypto.randomUUID(),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        },
        async updateStatus() {},
        async findById() {
          return undefined;
        },
        async findPending() {
          return [];
        },
        async addLog() {},
      },
      provider: {
        async findByProfile() {
          return [];
        },
        async findActive() {
          return [];
        },
        async updateBalance() {},
        async updateActive() {},
        async findProfileProviders() {
          return [];
        },
        async getSenderIdString() {
          return undefined;
        },
      },
      providerConfig: {
        async findAll() {
          return [...rows.values()];
        },
        async findById(id: string) {
          return rows.get(id);
        },
        async update() {
          throw new Error("not used");
        },
        async upsert(data: Omit<ProviderConfig, "createdAt" | "updatedAt">) {
          if (!rows.has(data.id)) {
            const now = new Date();
            rows.set(data.id, { ...data, createdAt: now, updatedAt: now });
          }
        },
        async findEnabledOrderedByPriority() {
          return [...rows.values()]
            .filter((row) => row.enabled)
            .sort((a, b) => a.priority - b.priority);
        },
      },
      profile: {
        async findById() {
          return null;
        },
        async findByApiKey() {
          return null;
        },
      },
    },
  };
}

class RecordingGateway implements IProviderGateway {
  readonly type: string;
  request: Record<string, unknown> | undefined;

  constructor(
    readonly account: Record<string, string>,
    type: string,
  ) {
    this.type = type;
  }

  async send(ctx: GatewaySendContext) {
    this.request = {
      ...this.account,
      to: ctx.recipient,
      text: ctx.body,
      from: ctx.senderId,
      ...(ctx.metadata ?? {}),
    };
    return { success: true, messageId: `${this.type}-1` };
  }

  async checkBalance() {
    return 1;
  }
}

describe("custom provider gateways", () => {
  test("prebuilt and factory gateways keep their own request fields", async () => {
    const twilio = new RecordingGateway(
      { accountSid: "AC123", authToken: "twilio-secret" },
      "twilio",
    );
    let onno: RecordingGateway | undefined;

    const twilioSms = new SMSBridge({
      providers: {
        twilio: {
          type: "twilio",
          senderIds: ["+15551212"],
          gateway: twilio,
        },
      },
      database: testDatabase(),
    });
    await twilioSms.init();
    const twilioResult = await twilioSms.send({
      recipient: "01700000000",
      body: "Hello",
      metadata: { campaign: "otp" },
    });

    const onnoSms = new SMSBridge({
      providers: {
        onnorokom: {
          type: "onnorokom",
          senderIds: ["BRAND"],
          config: { userName: "demo-user", userPassword: "demo-password" },
        },
      },
      gateways: {
        onnorokom: (entry) => {
          const config = entry.config as {
            userName: string;
            userPassword: string;
          };
          onno = new RecordingGateway(config, "onnorokom");
          return onno;
        },
      },
      database: testDatabase(),
    });
    await onnoSms.init();
    const onnoResult = await onnoSms.send({
      recipient: "01800000000",
      body: "Hi",
      metadata: { smsType: "text" },
    });

    expect(twilioResult.success).toBe(true);
    expect(twilioResult.providerId).toBe("twilio");
    expect(twilio.request).toEqual({
      accountSid: "AC123",
      authToken: "twilio-secret",
      to: "01700000000",
      text: "Hello",
      from: "+15551212",
      campaign: "otp",
    });

    expect(onnoResult.success).toBe(true);
    expect(onnoResult.providerId).toBe("onnorokom");
    expect(onno?.request).toEqual({
      userName: "demo-user",
      userPassword: "demo-password",
      to: "01800000000",
      text: "Hi",
      from: "BRAND",
      smsType: "text",
    });
  });

  test("an unregistered provider type fails during init", async () => {
    const sms = new SMSBridge({
      providers: {
        "acme-primary": { type: "acme", config: { token: "x" } },
      },
      database: { type: "custom", repositories: {} },
    });

    await expect(sms.init()).rejects.toThrow(
      'Unknown provider type: acme (provider "acme-primary")',
    );
  });

  test("a built-in sandbox entry still sends with apiKey and baseUrl", async () => {
    const sms = new SMSBridge({
      providers: {
        sandbox: {
          type: "sandbox",
          apiKey: "sandbox-api-key",
          baseUrl: "https://api.sandbox.mock",
          senderIds: ["BRAND_NAME"],
        },
      },
      database: testDatabase(),
    });

    await sms.init();
    const result = await sms.send({
      recipient: "01700000000",
      body: "Hello",
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe("sent");
    expect(result.providerId).toBe("sandbox");
    expect(() => sms.startWorker()).toThrow(/redis\.url/);
  });

  test("a built-in provider without apiKey or baseUrl fails during init", async () => {
    const sms = new SMSBridge({
      providers: {
        primary: { type: "greenweb", senderIds: ["BRAND"] },
      },
      database: { type: "custom", repositories: {} },
    });

    await expect(sms.init()).rejects.toThrow(
      'Provider "primary" of type "greenweb" requires apiKey and baseUrl',
    );
  });
});
