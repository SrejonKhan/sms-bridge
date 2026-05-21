import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { db, sqlite, initializeDatabase } from "./connection.js";

async function runMigrations() {
  await initializeDatabase();
  console.log("Running migrations...");
  migrate(db, { migrationsFolder: "./src/infra/db/migrations" });
  console.log("Migrations complete.");
  sqlite.close();
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
