import { eq } from "drizzle-orm";
import type { IProfileRepository } from "../../core/ports/repositories.js";
import { db } from "../../infra/db/connection.js";
import { profiles } from "../../infra/db/schema.js";

export class SQLiteProfileRepository implements IProfileRepository {
  async findById(id: string) {
    return db.select().from(profiles).where(eq(profiles.id, id)).get();
  }

  async findByApiKey(apiKey: string) {
    return db.select().from(profiles).where(eq(profiles.apiKey, apiKey)).get();
  }
}
