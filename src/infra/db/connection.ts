import * as schema from "./schema.js";
import { openSqlite, type SqliteClient } from "./sqlite.js";

export let sqlite: SqliteClient | undefined = undefined;
export let db: any = undefined;

export async function initializeDatabase(
  dbPathOrInstance: string | SqliteClient = "./data/sms-bridge.db",
) {
  if (db) return;

  const { drizzle } = await import("drizzle-orm/bun-sqlite");

  if (typeof dbPathOrInstance === "string") {
    sqlite = await openSqlite(dbPathOrInstance);
  } else {
    sqlite = dbPathOrInstance;
  }
  sqlite.exec("PRAGMA journal_mode = WAL;");
  db = drizzle(sqlite, { schema });
}
