import { asc, eq } from "drizzle-orm";
import type { ProviderConfig } from "../../core/domain/models.js";
import type { IProviderConfigRepository } from "../../core/ports/repositories.js";
import { db } from "../../infra/db/connection.js";
import { providerConfigs } from "../../infra/db/schema.js";

export class SQLiteProviderConfigRepository
  implements IProviderConfigRepository
{
  async findAll(): Promise<ProviderConfig[]> {
    return db.select().from(providerConfigs).all() as ProviderConfig[];
  }

  async findById(id: string): Promise<ProviderConfig | undefined> {
    const result = db
      .select()
      .from(providerConfigs)
      .where(eq(providerConfigs.id, id))
      .get();
    return result as ProviderConfig | undefined;
  }

  async update(
    id: string,
    data: Partial<Pick<ProviderConfig, "enabled" | "priority">>,
  ): Promise<ProviderConfig> {
    const now = new Date();
    await db
      .update(providerConfigs)
      .set({
        ...data,
        updatedAt: now,
      })
      .where(eq(providerConfigs.id, id))
      .run();

    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Provider config with id ${id} not found after update`);
    }
    return updated;
  }

  async upsert(
    data: Omit<ProviderConfig, "createdAt" | "updatedAt">,
  ): Promise<void> {
    // Upsert logic: Only insert if not exists. Do NOT overwrite existing rows.
    const existing = await this.findById(data.id);
    if (!existing) {
      await db
        .insert(providerConfigs)
        .values({
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .run();
    }
  }

  async findEnabledOrderedByPriority(): Promise<ProviderConfig[]> {
    return db
      .select()
      .from(providerConfigs)
      .where(eq(providerConfigs.enabled, true))
      .orderBy(asc(providerConfigs.priority))
      .all() as ProviderConfig[];
  }
}
