import { type Job, Worker } from "bullmq";
import type Redis from "ioredis";
import type { Message } from "../core/domain/models.js";
import type { IMessageRepository } from "../core/ports/repositories.js";
import type { IMetricsService, IQueueService } from "../core/ports/services.js";
import type { ProviderRegistry } from "../core/provider-registry.js";

export interface WorkerDependencies {
  messageRepo: IMessageRepository;
  providerRegistry: ProviderRegistry;
  queueService: IQueueService;
  metrics: IMetricsService;
  redis: Redis;
}

export interface SmsJobData {
  messageId: string;
  metadata?: Record<string, unknown>;
}

export function createSmsWorker(deps: WorkerDependencies) {
  const worker = new Worker(
    "sms-bridge",
    async (job: Job<SmsJobData>) => {
      const { messageId, metadata } = job.data;
      const message = await deps.messageRepo.findById(messageId);
      if (!message) {
        throw new Error(`Message ${messageId} not found`);
      }

      await processMessage(message, deps, metadata);
    },
    {
      connection: deps.redis,
      concurrency: 5,
    },
  );

  let logged = false;
  worker.on("error", (_err: Error) => {
    if (!logged) {
      console.error(
        "[BullMQ Worker] Redis connection error. Is Redis running?",
      );
      logged = true;
    }
  });

  return worker;
}

async function processMessage(
  message: Message,
  deps: WorkerDependencies,
  metadata?: Record<string, unknown>,
) {
  const dequeuedAt = new Date();
  await deps.messageRepo.updateStatus(message.id, "queued", { dequeuedAt });

  try {
    const result = await deps.providerRegistry.sendSms(
      message.recipient,
      message.body,
      message.profileId,
      metadata,
    );
    const processedAt = new Date();
    const latency = processedAt.getTime() - message.createdAt.getTime();

    if (result.success) {
      await deps.messageRepo.updateStatus(message.id, "sent", {
        status: "sent",
        providerId: result.providerId,
        providerName: result.providerName,
        routingStrategy: result.routingStrategy,
        processedAt,
        latency,
        cost: 1,
        updatedAt: processedAt,
      });
      deps.metrics.recordSend(result.providerName || "unknown", true);
      deps.metrics.recordLatency(result.providerName || "unknown", latency);
    } else {
      await deps.messageRepo.updateStatus(message.id, "failed", {
        routingStrategy: result.routingStrategy,
        processedAt,
        latency,
      });
      throw new Error(
        result.error || "Failed to send SMS through any provider",
      );
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    await deps.messageRepo.updateStatus(message.id, "failed", {
      responseBody: errorMsg,
      updatedAt: new Date(),
    });
    await deps.messageRepo.addLog(message.id, "failed", errorMsg);
    deps.metrics.recordSend("provider_registry", false);
    deps.metrics.recordFailure("provider_registry", errorMsg);

    throw err;
  }
}
