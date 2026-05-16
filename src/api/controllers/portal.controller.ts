import { count, desc, eq, sql } from "drizzle-orm";
import type { Priority } from "../../core/domain/models.js";
import type {
  IMessageRepository,
  IQueueService,
} from "../../core/ports/index.js";
import { db } from "../../infra/db/connection.js";
import {
  messageLogs,
  messages,
  profileProviders,
  profiles,
  providers,
  sandboxMessages,
  senderIds,
} from "../../infra/db/schema.js";

export class PortalController {
  constructor(
    private readonly messageRepo: IMessageRepository,
    private readonly queueService: IQueueService,
  ) {}

  async getStats() {
    const totalMessages = db.select({ count: count() }).from(messages).get();
    const sentMessages = db
      .select({ count: count() })
      .from(messages)
      .where(eq(messages.status, "sent"))
      .get();
    const failedMessages = db
      .select({ count: count() })
      .from(messages)
      .where(eq(messages.status, "failed"))
      .get();
    const pendingMessages = db
      .select({ count: count() })
      .from(messages)
      .where(eq(messages.status, "pending"))
      .get();

    const activeProviders = db
      .select({ count: count() })
      .from(providers)
      .where(eq(providers.isActive, true))
      .get();
    const sandboxCaptures = db
      .select({ count: count() })
      .from(sandboxMessages)
      .get();

    // Get today's stats
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayCount = db
      .select({ count: count() })
      .from(messages)
      .where(sql`${messages.createdAt} >= ${todayStart.getTime() / 1000}`)
      .get();

    return {
      total: totalMessages?.count || 0,
      sent: sentMessages?.count || 0,
      failed: failedMessages?.count || 0,
      pending: pendingMessages?.count || 0,
      activeProviders: activeProviders?.count || 0,
      todayCount: todayCount?.count || 0,
      sandboxCount: sandboxCaptures?.count || 0,
    };
  }

  async getMessages(limit = 50) {
    return db
      .select()
      .from(messages)
      .orderBy(desc(messages.createdAt))
      .limit(limit)
      .all();
  }

  async getProviders() {
    return db.select().from(providers).all();
  }

  async getProfiles() {
    return db.select().from(profiles).all();
  }

  async getSenderIds() {
    return db.select().from(senderIds).all();
  }

  async getMessageLogs(messageId: string) {
    return db
      .select()
      .from(messageLogs)
      .where(eq(messageLogs.messageId, messageId))
      .orderBy(desc(messageLogs.createdAt))
      .all();
  }

  async getQueueStatus() {
    return this.queueService.getQueueStatus();
  }

  async getJobs(types: string[], start: number, end: number) {
    return this.queueService.getJobs(types, start, end);
  }

  async testSend(data: {
    recipient: string;
    body: string;
    profileId: string;
    priority?: Priority;
  }) {
    const message = await this.messageRepo.create({
      profileId: data.profileId,
      recipient: data.recipient,
      body: data.body,
      priority: data.priority || "normal",
      isMasked: false,
      status: "pending",
      retryCount: 0,
    });

    await this.messageRepo.addLog(
      message.id,
      "created",
      "Test message from dashboard",
    );

    const queuedAt = new Date();
    try {
      await this.messageRepo.updateStatus(message.id, "queued", { queuedAt });
      await this.queueService.enqueue("send-sms", { messageId: message.id });
    } catch {
      await this.messageRepo.updateStatus(message.id, "pending");
    }

    return {
      messageId: message.id,
      status: "queued",
    };
  }

  // Configuration updates
  async createProvider(data: Record<string, unknown>) {
    return db
      .insert(providers)
      .values(data as typeof providers.$inferInsert)
      .returning()
      .get();
  }

  async updateProvider(id: string, data: Record<string, unknown>) {
    return db
      .update(providers)
      .set(data)
      .where(eq(providers.id, id))
      .returning()
      .get();
  }

  async deleteProvider(id: string) {
    return db.delete(providers).where(eq(providers.id, id)).run();
  }

  async createProfile(data: Record<string, unknown>) {
    const profileData = { ...data };
    if (!profileData.apiKey) {
      profileData.apiKey = `sb_${crypto.randomUUID().replace(/-/g, "")}`;
    }
    return db
      .insert(profiles)
      .values(profileData as typeof profiles.$inferInsert)
      .returning()
      .get();
  }

  async updateProfile(id: string, data: Record<string, unknown>) {
    return db
      .update(profiles)
      .set(data)
      .where(eq(profiles.id, id))
      .returning()
      .get();
  }

  async deleteProfile(id: string) {
    return db.delete(profiles).where(eq(profiles.id, id)).run();
  }

  async createSenderId(data: Record<string, unknown>) {
    return db
      .insert(senderIds)
      .values(data as typeof senderIds.$inferInsert)
      .returning()
      .get();
  }

  async deleteSenderId(id: string) {
    return db.delete(senderIds).where(eq(senderIds.id, id)).run();
  }

  // Profile-Provider Links
  async getProfileProviders(profileId?: string) {
    if (profileId) {
      return db
        .select()
        .from(profileProviders)
        .where(eq(profileProviders.profileId, profileId))
        .all();
    }
    return db.select().from(profileProviders).all();
  }

  async addProfileProvider(data: Record<string, unknown>) {
    return db
      .insert(profileProviders)
      .values(data as typeof profileProviders.$inferInsert)
      .returning()
      .get();
  }

  async removeProfileProvider(id: string) {
    return db.delete(profileProviders).where(eq(profileProviders.id, id)).run();
  }
}
