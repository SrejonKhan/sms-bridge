import { type Job, type JobType, Queue } from "bullmq";
import type Redis from "ioredis";
import type {
  IQueueService,
  QueueJob,
  QueueStatus,
} from "../../core/ports/services.js";

export class BullMqQueueService implements IQueueService {
  private readonly queue: Queue;

  constructor(redis: Redis, queueName = "sms-bridge") {
    this.queue = new Queue(queueName, {
      connection: redis,
    });
    let logged = false;
    this.queue.on("error", (_err: Error) => {
      if (!logged) {
        console.error(
          "[BullMQ Queue] Redis connection error. Is Redis running?",
        );
        logged = true;
      }
    });
  }

  async enqueue(
    jobName: string,
    data: unknown,
    opts?: { delay?: number },
  ): Promise<void> {
    await this.queue.add(jobName, data, {
      delay: opts?.delay ?? 0,
      attempts: 1,
    });
  }

  async getQueueStatus(): Promise<QueueStatus> {
    const counts = await this.queue.getJobCounts(
      "wait",
      "active",
      "completed",
      "failed",
      "delayed",
      "paused",
    );

    // Get a summary of jobs for the dashboard
    const activeJobs = await this.queue.getJobs(["active"], 0, 50, true);
    const waitingJobs = await this.queue.getJobs(["wait"], 0, 50, true);
    const failedJobs = await this.queue.getJobs(["failed"], 0, 50, true);

    const mapJob = async (job: Job): Promise<QueueJob> => ({
      id: job.id,
      name: job.name,
      data: job.data,
      status: await job.getState(),
      failedReason: job.failedReason,
      stacktrace: job.stacktrace === null ? undefined : job.stacktrace,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
      timestamp: job.timestamp,
    });

    return {
      counts: {
        active: counts.active,
        waiting: counts.wait,
        failed: counts.failed,
        completed: counts.completed,
        delayed: counts.delayed,
      },
      activeJobs: await Promise.all(activeJobs.map(mapJob)),
      waitingJobs: await Promise.all(waitingJobs.map(mapJob)),
      failedJobs: await Promise.all(failedJobs.map(mapJob)),
    };
  }

  async getJobs(types: string[], start = 0, end = 49): Promise<QueueJob[]> {
    const jobs = await this.queue.getJobs(types as JobType[], start, end, true);
    return Promise.all(
      jobs.map(async (job) => ({
        id: job.id,
        name: job.name,
        data: job.data,
        status: await job.getState(),
        failedReason: job.failedReason,
        processedOn: job.processedOn,
        finishedOn: job.finishedOn,
        timestamp: job.timestamp,
      })),
    );
  }
}
