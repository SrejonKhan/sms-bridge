import {
  resolveDbPath,
  resolveRoutingStrategy,
} from "../provider-config.loader.js";
import { db, initializeDatabase } from "./connection.js";
import { profiles } from "./schema.js";

function generateApiKey(): string {
  return `sb_${crypto.randomUUID().replace(/-/g, "")}`;
}

async function seed() {
  await initializeDatabase(resolveDbPath());
  console.log("Seeding database...");

  const profile = db
    .insert(profiles)
    .values({
      name: "Default Profile",
      apiKey: generateApiKey(),
      routingStrategy: resolveRoutingStrategy(),
    })
    .returning()
    .get();

  console.log(`Created profile: ${profile.name} (API Key: ${profile.apiKey})`);
  console.log("Seed complete!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
