import type {
  GlobalRoutingConfig,
  MessageRequest,
  ProviderCandidate,
  RoutingStrategy,
} from "../domain/models.js";
import { RoutingError } from "../errors.js";
import type { IRoutingEngine } from "../ports/services.js";

export class RoutingEngine implements IRoutingEngine {
  async selectProvider(
    _profileId: string,
    request: MessageRequest,
    candidates: ProviderCandidate[],
    strategy: RoutingStrategy,
    globalConfig?: GlobalRoutingConfig,
  ): Promise<ProviderCandidate> {
    if (candidates.length === 0) {
      throw new RoutingError("No viable providers available", "NO_PROVIDERS");
    }

    let viable = candidates;

    // Filter by masked requirement
    if (request.isMasked) {
      viable = candidates.filter((c) => c.senderId.isMasked);
      if (viable.length === 0) {
        throw new RoutingError(
          "No masked sender ID available for this profile",
          "NO_MASKED_SENDER",
        );
      }
    }

    // Respect routing hints
    if (request.routingHint) {
      const hinted = viable.find(
        (c) =>
          c.provider.name === request.routingHint ||
          c.provider.id === request.routingHint ||
          c.provider.type === request.routingHint,
      );
      if (!hinted) {
        throw new RoutingError(
          `Not authorized for provider: ${request.routingHint}`,
          "PROVIDER_NOT_AUTHORIZED",
        );
      }
      return hinted;
    }

    // 1. Rule-based routing
    if (strategy === "rule_based" && globalConfig?.rule_based?.rules) {
      const config = globalConfig.rule_based;
      for (const rule of config.rules) {
        if (rule.prefix && request.recipient.startsWith(rule.prefix)) {
          const providerId = rule.provider;
          const match = viable.find((c) => c.provider.id === providerId);
          if (match) return match;
        }
      }

      // Fallback to default in rules if no prefix matched
      const defaultRule = config.rules.find((r) => r.default);
      if (defaultRule) {
        const match = viable.find((c) => c.provider.id === defaultRule.default);
        if (match) return match;
      }
    }

    // 2. Weighted distribution
    if (strategy === "weighted_distribution") {
      const weights = globalConfig?.weighted_distribution?.weights || {};
      const totalWeight = viable.reduce(
        (sum, c) => sum + (weights[c.provider.id] || 0),
        0,
      );
      if (totalWeight > 0) {
        let random = Math.random() * totalWeight;
        for (const c of viable) {
          const weight = weights[c.provider.id] || 0;
          if (weight > 0) {
            random -= weight;
            if (random <= 0) return c;
          }
        }
      }
    }

    // 4. Fixed: Just use the first available candidate (respects override order)
    if (strategy === "fixed") {
      return viable[0];
    }

    // 5. Default: Priority failover
    // Sort by optimistic balance and health score for a smart default
    return [...viable].sort((a, b) => {
      const scoreA = a.optimisticBalance * a.healthScore;
      const scoreB = b.optimisticBalance * b.healthScore;
      return scoreB - scoreA;
    })[0];
  }
}
