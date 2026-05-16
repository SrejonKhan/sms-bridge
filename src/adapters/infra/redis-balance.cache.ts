import type Redis from "ioredis";
import type { IBalanceCache } from "../../core/ports/services.js";

export class RedisBalanceCache implements IBalanceCache {
  private readonly redis: Redis;
  private readonly keyPrefix = "smsbridge:balance:";
  private readonly activePrefix = "smsbridge:active:";

  constructor(redis: Redis) {
    this.redis = redis;
  }

  async getOptimisticBalance(providerId: string): Promise<number> {
    const val = await this.redis.get(`${this.keyPrefix}${providerId}`);
    return val ? parseFloat(val) : 0;
  }

  async deductBalance(providerId: string, amount: number): Promise<boolean> {
    const key = `${this.keyPrefix}${providerId}`;
    const current = await this.redis.get(key);
    const balance = current ? parseFloat(current) : 0;

    if (balance < amount) {
      await this.markInactive(providerId);
      return false;
    }

    await this.redis.incrbyfloat(key, `-${amount}`);
    return true;
  }

  async syncBalance(providerId: string, balance: number): Promise<void> {
    await this.redis.set(`${this.keyPrefix}${providerId}`, balance.toString());
    await this.redis.set(`${this.activePrefix}${providerId}`, "1");
  }

  async markInactive(providerId: string): Promise<void> {
    await this.redis.set(`${this.activePrefix}${providerId}`, "0");
  }

  async isActive(providerId: string): Promise<boolean> {
    const val = await this.redis.get(`${this.activePrefix}${providerId}`);
    return val === "1";
  }
}
