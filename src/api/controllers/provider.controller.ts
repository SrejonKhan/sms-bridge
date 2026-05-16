import type { Context } from "hono";
import type { IProviderConfigRepository } from "../../core/ports/repositories.js";
import type { ProviderRegistry } from "../../core/provider-registry.js";

export class ProviderController {
  constructor(
    private providerConfigRepo: IProviderConfigRepository,
    private providerRegistry: ProviderRegistry,
  ) {}

  async getAll(c: Context) {
    const configs = await this.providerConfigRepo.findAll();
    const credentials = this.providerRegistry.getCredentialsMap();

    const result = await Promise.all(
      configs.map(async (config) => {
        const creds = credentials[config.id] as
          | { sender_ids?: string[] }
          | undefined;
        let balance = 0;

        if (creds) {
          try {
            const gateway = this.providerRegistry.getGateway(config.id);
            if (gateway) {
              balance = await gateway.checkBalance();
            }
          } catch (e) {
            console.error(
              `[ProviderController] Failed to fetch balance for ${config.id}:`,
              e,
            );
          }
        }

        return {
          ...config,
          configured: !!creds,
          senderIds: creds?.sender_ids || [],
          balance,
        };
      }),
    );

    console.log(`[ProviderController] Found ${result.length} provider configs`);
    return c.json(result);
  }

  async update(c: Context) {
    const id = c.req.param("id");
    if (!id) {
      return c.json({ error: "Provider ID is required" }, 400);
    }
    const body = await c.req.json();

    // Validate body
    const updates: { enabled?: boolean; priority?: number } = {};
    if (typeof body.enabled === "boolean") updates.enabled = body.enabled;
    if (typeof body.priority === "number") updates.priority = body.priority;

    if (Object.keys(updates).length === 0) {
      return c.json({ error: "No valid update fields provided" }, 400);
    }

    try {
      const updated = await this.providerConfigRepo.update(id, updates);
      return c.json(updated);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        404,
      );
    }
  }
}
