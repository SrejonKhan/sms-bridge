import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { db, sqlite } from "./connection.js";

async function runMigrations() {
  console.log("Running migrations...");
  migrate(db, { migrationsFolder: "./src/infra/db/migrations" });
  console.log("Migrations complete.");
  sqlite.close();
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
