import { createContainer } from "./container.js";
import type { SMSBridgeConfig } from "./container.js";
import type { SendResult } from "./core/domain/models.js";

export class SMSBridge {
  private container: any = null;
  private isInitialized = false;

  constructor(private readonly config: SMSBridgeConfig) {}

  async init() {
    if (this.isInitialized) return;
    this.container = await createContainer(this.config);
    this.isInitialized = true;
  }

  async migrate() {
    this.ensureInitialized();
    const { migrate } = await import("drizzle-orm/bun-sqlite/migrator");
    const { db } = await import("./infra/db/connection.js");
    const { fileURLToPath } = await import("node:url");
    const { dirname, join } = await import("node:path");

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const migrationsFolder = join(__dirname, "./infra/db/migrations");

    migrate(db, { migrationsFolder });
    console.log("[SMSBridge] Database migrations executed successfully.");
  }

  private ensureInitialized() {
    if (!this.isInitialized || !this.container) {
      throw new Error("SMSBridge is not initialized. Please call await smsBridge.init() first.");
    }
  }

  async send(params: {
    recipient: string;
    body: string;
    priority?: "low" | "normal" | "high" | "critical";
    profileId?: string;
    routingHint?: string;
    isMasked?: boolean;
  }) {
    this.ensureInitialized();
    const { messageRepo, queueService, providerRegistry } = this.container;

    const profileId = params.profileId || "default";

    // 1. Create message log in DB (if database is used)
    let message: any = null;
    if (messageRepo) {
      try {
        message = await messageRepo.create({
          profileId,
          recipient: params.recipient,
          body: params.body,
          priority: params.priority || "normal",
          routingHint: params.routingHint,
          isMasked: params.isMasked ?? false,
          status: "pending",
          retryCount: 0,
        });
        await messageRepo.addLog(message.id, "created", "Message ingested via Library");
      } catch (e) {
        console.warn("[SMSBridge] Failed to create message record in DB:", e);
      }
    }

    const messageId = message?.id || crypto.randomUUID();

    // 2. Dispatch
    const useQueue = this.config.redis?.url && this.config.redis?.useQueue;

    if (useQueue) {
      if (messageRepo && message) {
        await messageRepo.updateStatus(message.id, "queued", { queuedAt: new Date() });
      }
      await queueService.enqueue("send-sms", { messageId });
      return {
        success: true,
        messageId,
        status: "queued" as const,
      };
    } else {
      // Synchronous sending directly
      const start = Date.now();
      const sendResult: SendResult = await providerRegistry.sendSms(
        params.recipient,
        params.body,
        profileId
      );
      const latency = Date.now() - start;

      if (messageRepo && message) {
        try {
          const status = sendResult.success ? "sent" : "failed";
          await messageRepo.updateStatus(message.id, status, {
            providerId: sendResult.providerId,
            providerName: sendResult.providerName,
            status,
            routingStrategy: sendResult.routingStrategy,
            latency,
            responseBody: sendResult.error ? JSON.stringify({ error: sendResult.error }) : undefined,
            processedAt: new Date(),
          });
          await messageRepo.addLog(
            message.id,
            status,
            sendResult.success 
              ? `Sent successfully via ${sendResult.providerName}` 
              : `Send failed: ${sendResult.error}`
          );
        } catch (e) {
          console.warn("[SMSBridge] Failed to update message status in DB:", e);
        }
      }

      return {
        success: sendResult.success,
        messageId,
        status: sendResult.success ? ("sent" as const) : ("failed" as const),
        providerName: sendResult.providerName,
        providerId: sendResult.providerId,
        error: sendResult.error,
      };
    }
  }

  // Get raw container for advanced usage
  getContainer() {
    this.ensureInitialized();
    return this.container;
  }
}
export type { SMSBridgeConfig };
