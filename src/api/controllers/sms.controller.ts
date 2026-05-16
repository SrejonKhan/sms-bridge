import { z } from "zod";
import { GatewayError } from "../../core/errors.js";
import type { IMessageRepository } from "../../core/ports/repositories.js";
import type { IQueueService } from "../../core/ports/services.js";

const sendSchema = z.object({
  recipient: z.string().min(10).max(20),
  body: z.string().min(1).max(1600),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
  routingHint: z.string().optional(),
  isMasked: z.boolean().optional(),
});

export class SmsController {
  constructor(
    private readonly messageRepo: IMessageRepository,
    private readonly queueService: IQueueService,
  ) {}

  async send(profileId: string, body: unknown) {
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      throw new GatewayError("Invalid request body", "VALIDATION_ERROR", 400);
    }

    const {
      recipient,
      body: messageBody,
      priority,
      routingHint,
      isMasked,
    } = parsed.data;

    const message = await this.messageRepo.create({
      profileId,
      recipient,
      body: messageBody,
      priority,
      routingHint,
      isMasked: isMasked ?? false,
      status: "pending",
      retryCount: 0,
    });

    await this.messageRepo.addLog(message.id, "created", "Message ingested");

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

  async getStatus(messageId: string) {
    const message = await this.messageRepo.findById(messageId);
    if (!message) {
      throw new GatewayError("Message not found", "NOT_FOUND", 404);
    }
    return {
      id: message.id,
      status: message.status,
      recipient: message.recipient,
      providerId: message.providerId,
      retryCount: message.retryCount,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
    };
  }
}
