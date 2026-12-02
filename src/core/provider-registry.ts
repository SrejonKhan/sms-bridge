import type { FullConfig } from "../infra/provider-config.loader.js";
import type {
  GlobalRoutingConfig,
  MessageRequest,
  ProviderCandidate,
  ProviderType,
  RoutingStrategy,
  SendResult,
} from "./domain/models.js";
import type {
  IProfileRepository,
  IProviderConfigRepository,
  IProviderRepository,
} from "./ports/repositories.js";
import type {
  GatewayFactoryFn,
  IBalanceCache,
  IHealthTracker,
  IProviderGateway,
  IProviderGatewayFactory,
  IRoutingEngine,
} from "./ports/services.js";

/** Library and yaml provider records. Yaml always fills api_key and base_url. */
export interface BridgeProviderCredentials {
  api_key?: string;
  api_secret?: string;
  sender_ids?: string[];
  base_url?: string;
  type?: string;
  config?: unknown;
  gateway?: IProviderGateway;
}

export interface BridgeConfig {
  providers: Record<string, BridgeProviderCredentials>;
  routing?: FullConfig["routing"];
}

const BUILTIN_PROVIDER_TYPES = new Set(["bulksmsbd", "greenweb", "sandbox"]);

export class ProviderRegistry {
  private gateways = new Map<string, IProviderGateway>();

  constructor(
    private fullConfig: BridgeConfig,
    private configRepo: IProviderConfigRepository,
    private gatewayFactory: IProviderGatewayFactory,
    private profileRepo: IProfileRepository,
    private providerRepo: IProviderRepository,
    private routingEngine: IRoutingEngine,
    private balanceCache: IBalanceCache,
    private healthTracker: IHealthTracker,
    customGateways: Record<string, GatewayFactoryFn> = {},
  ) {
    for (const [id, creds] of Object.entries(this.fullConfig.providers)) {
      this.gateways.set(id, this.resolveGateway(id, creds, customGateways));
    }
  }

  private resolveGateway(
    id: string,
    creds: BridgeProviderCredentials,
    customGateways: Record<string, GatewayFactoryFn>,
  ): IProviderGateway {
    if (creds.gateway) {
      return creds.gateway;
    }

    const type = creds.type || id;
    const custom = customGateways[type];
    if (custom) {
      return custom({
        id,
        type,
        senderIds: creds.sender_ids ?? [],
        config: creds.config,
      });
    }

    if (type === "bulksmsbd" || type === "greenweb") {
      if (!creds.api_key || !creds.base_url) {
        throw new Error(
          `Provider "${id}" of type "${type}" requires apiKey and baseUrl`,
        );
      }
    }

    if (BUILTIN_PROVIDER_TYPES.has(type)) {
      return this.gatewayFactory.create(
        type,
        creds.base_url ?? "",
        creds.api_key ?? "",
        creds.api_secret,
      );
    }

    throw new Error(`Unknown provider type: ${type} (provider "${id}")`);
  }

  async sendSms(
    recipient: string,
    body: string,
    profileId?: string,
    metadata?: Record<string, unknown>,
    routingHint?: string,
    isMasked?: boolean,
  ): Promise<SendResult> {
    const request: MessageRequest = {
      recipient,
      body,
      priority: "normal",
      routingHint,
      isMasked: isMasked ?? false,
    };

    // 1. Fetch profile and determine strategy
    const profile = (
      profileId ? await this.profileRepo.findById(profileId) : null
    ) as {
      routingStrategy?: string;
      routingConfig?: string;
      fixedProviderId?: string;
    } | null;
    const strategy = (profile?.routingStrategy ||
      "priority_failover") as RoutingStrategy;

    // 2. Merge routing configuration overrides
    let routingConfig = this.fullConfig.routing || {};
    if (profile?.routingConfig) {
      try {
        const overrides = JSON.parse(profile.routingConfig);
        routingConfig = {
          ...routingConfig,
          ...overrides,
        };
      } catch (e) {
        // Fallback to global config on parse error
        console.warn(
          `[ProviderRegistry] Invalid routingConfig for profile ${profileId}:`,
          e,
        );
      }
    }

    // 3. Get potential candidates
    let candidates = await this.getCandidates(profileId);

    if (candidates.length === 0) {
      return { success: false, error: "No viable providers available" };
    }

    let lastError: string | undefined;

    // 3. Selection and Failover loop
    while (candidates.length > 0) {
      try {
        const best = await this.routingEngine.selectProvider(
          profileId || "default",
          request,
          candidates,
          strategy,
          routingConfig as unknown as GlobalRoutingConfig,
        );

        const gateway = this.gateways.get(best.provider.id);
        if (!gateway) {
          candidates = candidates.filter(
            (c) => c.provider.id !== best.provider.id,
          );
          continue;
        }

        const result = await gateway.send({
          recipient,
          body,
          senderId: best.senderId.senderId,
          metadata,
        });

        if (result.success) {
          await this.healthTracker.recordSuccess(best.provider.id);
          return {
            ...result,
            providerId: best.provider.id,
            providerName: best.provider.name,
            routingStrategy: strategy,
          };
        }

        // Failure: update health and try next best candidate
        await this.healthTracker.recordFailure(best.provider.id);
        lastError = result.error;
        candidates = candidates.filter(
          (c) => c.provider.id !== best.provider.id,
        );
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        // If selection failed (e.g. prefix not matched), we stop
        break;
      }
    }

    return {
      success: false,
      error: lastError || "Failed to send SMS through any provider.",
      routingStrategy: strategy,
    };
  }

  private async getCandidates(
    profileId?: string,
  ): Promise<ProviderCandidate[]> {
    let providerIds: { id: string; senderId?: string }[] = [];

    // 1. Check Profile-specific providers
    if (profileId) {
      const pps = await this.providerRepo.findProfileProviders(profileId);
      if (pps && pps.length > 0) {
        const linked = await Promise.all(
          pps.map(async (pp) => {
            const senderIdStr = await this.providerRepo.getSenderIdString(
              pp.senderId || "",
            );
            return { id: pp.providerId, senderId: senderIdStr };
          }),
        );
        // Profile rows can point at database ids that are not the providers
        // configured for this process. Those links do not select a gateway.
        const known = linked.filter((p) => this.fullConfig.providers[p.id]);
        if (known.length > 0) providerIds = known;
      } else {
        const profile = (await this.profileRepo.findById(profileId)) as {
          routingStrategy?: string;
          fixedProviderId?: string;
        } | null;
        if (profile?.routingStrategy === "fixed" && profile.fixedProviderId) {
          providerIds = [{ id: profile.fixedProviderId }];
        }
      }
    }

    // 2. Fallback to all enabled providers
    if (providerIds.length === 0) {
      const configs = await this.configRepo.findEnabledOrderedByPriority();
      providerIds = configs.map((c) => ({ id: c.id }));
    }

    const candidates: ProviderCandidate[] = [];
    for (const p of providerIds) {
      const creds = this.fullConfig.providers[p.id];
      if (!creds) continue;

      const senderId = p.senderId || creds.sender_ids?.[0] || "";

      candidates.push({
        provider: {
          id: p.id,
          name: p.id,
          type: (creds.type || p.id) as ProviderType,
          baseUrl: creds.base_url ?? "",
          apiKey: creds.api_key ?? "",
          apiSecret: creds.api_secret,
          isActive: true,
          realBalance: 0,
        },
        senderId: {
          id: "dynamic",
          providerId: p.id,
          senderId,
          isMasked: false,
          isActive: true,
        },
        optimisticBalance: await this.balanceCache.getOptimisticBalance(p.id),
        healthScore: await this.healthTracker.getHealthScore(p.id),
      });
    }

    return candidates;
  }

  getCredentialsMap() {
    return this.fullConfig.providers;
  }

  getGateway(id: string): IProviderGateway | undefined {
    return this.gateways.get(id);
  }
}
