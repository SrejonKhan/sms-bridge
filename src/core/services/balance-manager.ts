import type { IBalanceCache } from "../ports/services.js";

export class BalanceManager {
  constructor(private readonly cache: IBalanceCache) {}

  async canSend(providerId: string): Promise<boolean> {
    return this.cache.isActive(providerId);
  }

  async deduct(providerId: string, estimatedCost: number): Promise<boolean> {
    return this.cache.deductBalance(providerId, estimatedCost);
  }

  async sync(providerId: string, realBalance: number): Promise<void> {
    await this.cache.syncBalance(providerId, realBalance);
  }

  async markExhausted(providerId: string): Promise<void> {
    await this.cache.markInactive(providerId);
  }
}
