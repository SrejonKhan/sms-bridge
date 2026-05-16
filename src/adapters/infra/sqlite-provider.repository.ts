import { and, eq } from "drizzle-orm";
import type { ProfileProvider, Provider } from "../../core/domain/models.js";
import type { IProviderRepository } from "../../core/ports/repositories.js";
import { db } from "../../infra/db/connection.js";
import {
  profileProviders,
  providers,
  senderIds,
} from "../../infra/db/schema.js";

export class SQLiteProviderRepository implements IProviderRepository {
  async findByProfile(profileId: string): Promise<Provider[]> {
    const pp = db
      .select({ providerId: profileProviders.providerId })
      .from(profileProviders)
      .where(eq(profileProviders.profileId, profileId))
      .all();

    const providerIds = pp.map((p: { providerId: string }) => p.providerId);
    if (providerIds.length === 0) return [];

    const results = db
      .select()
      .from(providers)
      .where(eq(providers.id, providerIds[0]))
      .all();

    return results.map((r: typeof providers.$inferSelect) => this.toDomain(r));
  }

  async findActive(): Promise<Provider[]> {
    const results = db
      .select()
      .from(providers)
      .where(eq(providers.isActive, true))
      .all();
    return results.map((r: typeof providers.$inferSelect) => this.toDomain(r));
  }

  async updateBalance(id: string, balance: number): Promise<void> {
    db.update(providers)
      .set({ realBalance: balance })
      .where(eq(providers.id, id))
      .run();
  }

  async updateActive(id: string, isActive: boolean): Promise<void> {
    db.update(providers).set({ isActive }).where(eq(providers.id, id)).run();
  }

  async findProfileProviders(profileId: string): Promise<ProfileProvider[]> {
    const results = db
      .select()
      .from(profileProviders)
      .where(eq(profileProviders.profileId, profileId))
      .all();

    return results.map((r: typeof profileProviders.$inferSelect) => ({
      id: r.id,
      profileId: r.profileId,
      providerId: r.providerId,
      senderId: r.senderId || "",
    }));
  }

  async findSenderIdsForProvider(providerId: string) {
    return db
      .select()
      .from(senderIds)
      .where(
        and(eq(senderIds.providerId, providerId), eq(senderIds.isActive, true)),
      )
      .all();
  }

  async getSenderIdString(id: string): Promise<string | undefined> {
    const res = await db
      .select({ senderId: senderIds.senderId })
      .from(senderIds)
      .where(eq(senderIds.id, id))
      .get();
    return res?.senderId;
  }

  private toDomain(row: typeof providers.$inferSelect): Provider {
    return {
      id: row.id,
      name: row.name,
      type: row.type as Provider["type"],
      baseUrl: row.baseUrl,
      apiKey: row.apiKey,
      apiSecret: row.apiSecret ?? undefined,
      isActive: row.isActive,
      realBalance: row.realBalance,
    };
  }
}
