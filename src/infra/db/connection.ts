import * as schema from "./schema.js";

export let sqlite: any = undefined;
export let db: any = undefined;

export async function initializeDatabase(dbPathOrInstance: string | any = "./data/sms-bridge.db") {
  if (db) return;

  const { Database } = await import("bun:sqlite");
  const { drizzle } = await import("drizzle-orm/bun-sqlite");

  if (typeof dbPathOrInstance === "string") {
    sqlite = new Database(dbPathOrInstance);
  } else {
    sqlite = dbPathOrInstance;
  }
  sqlite.exec("PRAGMA journal_mode = WAL;");
  db = drizzle(sqlite, { schema });
}
