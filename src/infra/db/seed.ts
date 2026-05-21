import { db, initializeDatabase } from "./connection.js";
import { profileProviders, profiles, providers, senderIds } from "./schema.js";

function generateApiKey(): string {
  return `sb_${crypto.randomUUID().replace(/-/g, "")}`;
}

async function seed() {
  await initializeDatabase();
  console.log("Seeding database...");

  const profile = db
    .insert(profiles)
    .values({
      name: "Default Profile",
      apiKey: generateApiKey(),
    })
    .returning()
    .get();

  console.log(`Created profile: ${profile.name} (API Key: ${profile.apiKey})`);

  const bulksmsbd = db
    .insert(providers)
    .values({
      name: "BulkSMSBd",
      type: "bulksmsbd",
      baseUrl: "https://bulksmsbd.com",
      apiKey: "placeholder",
      apiSecret: "placeholder",
      isActive: false,
      realBalance: 0,
    })
    .returning()
    .get();

  const greenweb = db
    .insert(providers)
    .values({
      name: "GreenWeb",
      type: "greenweb",
      baseUrl: "https://api.greenweb.com.bd",
      apiKey: "placeholder",
      isActive: false,
      realBalance: 0,
    })
    .returning()
    .get();

  console.log(`Created providers: ${bulksmsbd.name}, ${greenweb.name}`);

  const sender1 = db
    .insert(senderIds)
    .values({
      providerId: bulksmsbd.id,
      senderId: "SMSBRIDGE",
      isMasked: false,
      isActive: true,
    })
    .returning()
    .get();

  const sender2 = db
    .insert(senderIds)
    .values({
      providerId: greenweb.id,
      senderId: "SMSBRIDGE",
      isMasked: false,
      isActive: true,
    })
    .returning()
    .get();

  console.log(`Created sender IDs`);

  db.insert(profileProviders)
    .values([
      { profileId: profile.id, providerId: bulksmsbd.id, senderId: sender1.id },
      { profileId: profile.id, providerId: greenweb.id, senderId: sender2.id },
    ])
    .run();

  console.log(`Linked profile to providers`);
  console.log("Seed complete!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
