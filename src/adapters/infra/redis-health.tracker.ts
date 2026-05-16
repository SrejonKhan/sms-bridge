import type Redis from "ioredis";
import type { IHealthTracker } from "../../core/ports/services.js";

export class RedisHealthTracker implements IHealthTracker {
  private readonly WINDOW_SIZE = 50;

  constructor(private redis: Redis) {}

  async getHealthScore(providerId: string): Promise<number> {
    const key = `health:${providerId}`;
    const attempts = await this.redis.lrange(key, 0, this.WINDOW_SIZE - 1);

    if (attempts.length === 0) return 1.0; // Perfect score for new/unknown

    const successes = attempts.filter((a) => a === "1").length;
    const score = successes / attempts.length;

    return score;
  }

  async recordSuccess(providerId: string): Promise<void> {
    const key = `health:${providerId}`;
    await this.redis.lpush(key, "1");
    await this.redis.ltrim(key, 0, this.WINDOW_SIZE - 1);
    await this.redis.expire(key, 3600 * 24); // 24 hours
  }

  async recordFailure(providerId: string): Promise<void> {
    const key = `health:${providerId}`;
    await this.redis.lpush(key, "0");
    await this.redis.ltrim(key, 0, this.WINDOW_SIZE - 1);
    await this.redis.expire(key, 3600 * 24);
  }
}
