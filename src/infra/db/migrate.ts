import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { resolveDbPath } from "../provider-config.loader.js";
import { db, initializeDatabase, sqlite } from "./connection.js";

async function runMigrations() {
  await initializeDatabase(resolveDbPath());
  console.log("Running migrations...");
  migrate(db, { migrationsFolder: "./src/infra/db/migrations" });
  console.log("Migrations complete.");
  sqlite.close();
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
