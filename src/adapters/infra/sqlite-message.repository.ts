import { eq } from "drizzle-orm";
import type { Message, MessageStatus } from "../../core/domain/models.js";
import type { IMessageRepository } from "../../core/ports/repositories.js";
import { db } from "../../infra/db/connection.js";
import { messageLogs, messages } from "../../infra/db/schema.js";

export class SQLiteMessageRepository implements IMessageRepository {
  async create(
    data: Omit<Message, "id" | "createdAt" | "updatedAt">,
  ): Promise<Message> {
    const now = new Date();
    const result = db
      .insert(messages)
      .values({
        ...data,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    return this.toDomain(result);
  }

  async updateStatus(
    id: string,
    status: MessageStatus,
    updates?: Partial<Message>,
  ): Promise<void> {
    db.update(messages)
      .set({
        status,
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(messages.id, id))
      .run();
  }

  async findById(id: string): Promise<Message | undefined> {
    const result = db.select().from(messages).where(eq(messages.id, id)).get();
    return result ? this.toDomain(result) : undefined;
  }

  async findPending(limit = 100): Promise<Message[]> {
    const results = db
      .select()
      .from(messages)
      .where(eq(messages.status, "pending"))
      .limit(limit)
      .all();
    return results.map((r: typeof messages.$inferSelect) => this.toDomain(r));
  }

  async addLog(
    messageId: string,
    event: string,
    detail?: string,
  ): Promise<void> {
    db.insert(messageLogs).values({ messageId, event, detail }).run();
  }

  private toDomain(row: typeof messages.$inferSelect): Message {
    return {
      id: row.id,
      profileId: row.profileId,
      recipient: row.recipient,
      body: row.body,
      priority: row.priority as Message["priority"],
      routingHint: row.routingHint ?? undefined,
      isMasked: row.isMasked,
      providerId: row.providerId ?? undefined,
      providerName: row.providerName ?? undefined,
      senderId: row.senderId ?? undefined,
      status: row.status as MessageStatus,
      routingStrategy:
        (row.routingStrategy as Message["routingStrategy"]) ?? undefined,
      cost: row.cost ?? undefined,
      retryCount: row.retryCount,
      pivotedFrom: row.pivotedFrom ?? undefined,
      responseBody: row.responseBody ?? undefined,

      // Timing
      latency: row.latency ?? undefined,
      queuedAt: row.queuedAt ?? undefined,
      dequeuedAt: row.dequeuedAt ?? undefined,
      processedAt: row.processedAt ?? undefined,

      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
