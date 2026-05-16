import { ProviderError } from "../errors.js";
import type { IRetryEngine } from "../ports/services.js";

export class RetryEngine implements IRetryEngine {
  private readonly maxRetries = 3;
  private readonly baseDelayMs = 1000;

  shouldRetry(error: unknown, retryCount: number): boolean {
    if (retryCount >= this.maxRetries) return false;
    if (error instanceof ProviderError) {
      return error.isRetryable;
    }
    return true;
  }

  getDelay(retryCount: number, error: unknown): number {
    if (error instanceof ProviderError && error.message.includes("429")) {
      return 60_000;
    }
    return this.baseDelayMs * 2 ** retryCount;
  }

  canPivot(retryCount: number): boolean {
    return retryCount >= this.maxRetries;
  }
}
