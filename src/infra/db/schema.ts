import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable("profiles", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  apiKey: text("api_key").notNull().unique(),
  routingStrategy: text("routing_strategy", {
    enum: [
      "priority_failover",
      "weighted_distribution",
      "health_aware",
      "rule_based",
      "fixed",
      "priority", // Legacy
    ],
  })
    .notNull()
    .default("priority_failover"),
  routingConfig: text("routing_config").notNull().default("{}"),
  fixedProviderId: text("fixed_provider_id"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const providers = sqliteTable("providers", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  type: text("type", { enum: ["bulksmsbd", "greenweb"] }).notNull(),
  baseUrl: text("base_url").notNull(),
  apiKey: text("api_key").notNull(),
  apiSecret: text("api_secret"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  realBalance: real("real_balance").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const senderIds = sqliteTable("sender_ids", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  providerId: text("provider_id")
    .notNull()
    .references(() => providers.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull(),
  isMasked: integer("is_masked", { mode: "boolean" }).notNull().default(false),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const profileProviders = sqliteTable("profile_providers", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  profileId: text("profile_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  providerId: text("provider_id")
    .notNull()
    .references(() => providers.id, { onDelete: "cascade" }),
  senderId: text("sender_id").references(() => senderIds.id, {
    onDelete: "cascade",
  }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const messages = sqliteTable("messages", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  profileId: text("profile_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  recipient: text("recipient").notNull(),
  body: text("body").notNull(),
  priority: text("priority", { enum: ["low", "normal", "high", "critical"] })
    .notNull()
    .default("normal"),
  routingHint: text("routing_hint"),
  isMasked: integer("is_masked", { mode: "boolean" }).notNull().default(false),
  providerId: text("provider_id").references(() => providers.id),
  providerName: text("provider_name"),
  senderId: text("sender_id").references(() => senderIds.id),
  status: text("status", {
    enum: ["pending", "queued", "sent", "failed", "delivered", "dead"],
  })
    .notNull()
    .default("pending"),
  routingStrategy: text("routing_strategy"),
  cost: real("cost").default(0),
  retryCount: integer("retry_count").notNull().default(0),
  pivotedFrom: text("pivoted_from"),
  responseBody: text("response_body"),

  // Timing
  latency: integer("latency"),
  queuedAt: integer("queued_at", { mode: "timestamp" }),
  dequeuedAt: integer("dequeued_at", { mode: "timestamp" }),
  processedAt: integer("processed_at", { mode: "timestamp" }),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const messageLogs = sqliteTable("message_logs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  messageId: text("message_id")
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  detail: text("detail"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});
export const providerConfigs = sqliteTable("provider_configs", {
  id: text("id").primaryKey(), // matches yaml key, e.g. "bulksmsbd"
  displayName: text("display_name").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  priority: integer("priority").notNull(), // lower = higher priority, 1 is first tried
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const sandboxMessages = sqliteTable("sandbox_messages", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  providerType: text("provider_type").notNull(),
  recipient: text("recipient").notNull(),
  body: text("body").notNull(),
  senderId: text("sender_id"),
  rawRequest: text("raw_request"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const sandboxSettings = sqliteTable("sandbox_settings", {
  providerType: text("provider_type").primaryKey(), // "bulksmsbd", "greenweb"
  failureRate: real("failure_rate").notNull().default(0),
  errorCode: text("error_code"),
  latency: integer("latency").notNull().default(0), // ms
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});
