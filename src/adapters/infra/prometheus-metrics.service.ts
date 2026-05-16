import { Counter, Histogram, Registry } from "prom-client";
import type { IMetricsService } from "../../core/ports/services.js";

export class PrometheusMetricsService implements IMetricsService {
  readonly registry: Registry;
  private readonly sends: Counter;
  private readonly latency: Histogram;
  private readonly failures: Counter;
  private readonly queueDepth: Counter;

  constructor() {
    this.registry = new Registry();

    this.sends = new Counter({
      name: "smsbridge_sends_total",
      help: "Total SMS send attempts",
      labelNames: ["provider", "status"],
      registers: [this.registry],
    });

    this.latency = new Histogram({
      name: "smsbridge_send_latency_seconds",
      help: "SMS send latency in seconds",
      labelNames: ["provider"],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.registry],
    });

    this.failures = new Counter({
      name: "smsbridge_failures_total",
      help: "Total SMS failures by reason",
      labelNames: ["provider", "reason"],
      registers: [this.registry],
    });

    this.queueDepth = new Counter({
      name: "smsbridge_queue_depth",
      help: "Current queue depth",
      labelNames: ["queue"],
      registers: [this.registry],
    });
  }

  recordSend(providerType: string, success: boolean): void {
    this.sends.inc({
      provider: providerType,
      status: success ? "success" : "failure",
    });
  }

  recordLatency(providerType: string, durationMs: number): void {
    this.latency.observe({ provider: providerType }, durationMs / 1000);
  }

  recordFailure(providerType: string, reason: string): void {
    this.failures.inc({ provider: providerType, reason });
  }

  recordQueueDepth(depth: number): void {
    this.queueDepth.inc({ queue: "sms" }, depth);
  }
}
