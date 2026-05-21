import type { IBalanceCache, IHealthTracker, IQueueService, QueueJob, QueueStatus } from "../../core/ports/services.js";

export class InMemoryBalanceCache implements IBalanceCache {
  private balances = new Map<string, number>();
  private activeStates = new Map<string, boolean>();

  async getOptimisticBalance(providerId: string): Promise<number> {
    return this.balances.get(providerId) ?? 0;
  }

  async deductBalance(providerId: string, amount: number): Promise<boolean> {
    const current = this.balances.get(providerId) ?? 0;
    if (current < amount) {
      await this.markInactive(providerId);
      return false;
    }
    this.balances.set(providerId, current - amount);
    return true;
  }

  async syncBalance(providerId: string, balance: number): Promise<void> {
    this.balances.set(providerId, balance);
    this.activeStates.set(providerId, true);
  }

  async markInactive(providerId: string): Promise<void> {
    this.activeStates.set(providerId, false);
  }

  async isActive(providerId: string): Promise<boolean> {
    return this.activeStates.get(providerId) ?? true;
  }
}

export class InMemoryHealthTracker implements IHealthTracker {
  private attempts = new Map<string, number[]>();
  private readonly WINDOW_SIZE = 50;

  async getHealthScore(providerId: string): Promise<number> {
    const list = this.attempts.get(providerId) ?? [];
    if (list.length === 0) return 1.0; // Perfect score for new/unknown
    const successes = list.filter((a) => a === 1).length;
    return successes / list.length;
  }

  async recordSuccess(providerId: string): Promise<void> {
    const list = this.attempts.get(providerId) ?? [];
    list.unshift(1);
    if (list.length > this.WINDOW_SIZE) {
      list.pop();
    }
    this.attempts.set(providerId, list);
  }

  async recordFailure(providerId: string): Promise<void> {
    const list = this.attempts.get(providerId) ?? [];
    list.unshift(0);
    if (list.length > this.WINDOW_SIZE) {
      list.pop();
    }
    this.attempts.set(providerId, list);
  }
}

export class InMemoryQueueService implements IQueueService {
  async enqueue(jobName: string, data: unknown, opts?: { delay?: number }): Promise<void> {
    console.log(`[InMemoryQueueService] Mock enqueue: ${jobName}`, data);
  }

  async getQueueStatus(): Promise<QueueStatus> {
    return {
      counts: {
        active: 0,
        waiting: 0,
        failed: 0,
        completed: 0,
        delayed: 0,
      },
      activeJobs: [],
      waitingJobs: [],
      failedJobs: [],
    };
  }

  async getJobs(types: string[], start?: number, end?: number): Promise<QueueJob[]> {
    return [];
  }
}
