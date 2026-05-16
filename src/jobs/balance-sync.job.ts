import { createContainer } from "../container.js";

export async function runBalanceSync() {
  const container = await createContainer();
  const providers = await container.providerRepo.findActive();

  for (const provider of providers) {
    const gateway = container.gateways.get(provider.type);
    if (!gateway) continue;

    try {
      const balance = await gateway.checkBalance();
      await container.providerRepo.updateBalance(provider.id, balance);
      await container.balanceCache.syncBalance(provider.id, balance);
      console.log(`Synced balance for ${provider.name}: ${balance}`);
    } catch (err) {
      console.error(`Failed to sync balance for ${provider.name}:`, err);
      container.metrics.recordFailure(provider.type, "balance_sync_failed");
    }
  }
}
