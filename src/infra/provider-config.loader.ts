import { existsSync, readFileSync } from "node:fs";
import yaml from "js-yaml";
import { z } from "zod";

const ProviderCredentialsSchema = z.record(
  z.string(),
  z.object({
    api_key: z.string(),
    sender_ids: z.array(z.string()),
    base_url: z.string(),
    type: z.string().optional(),
  }),
);

const RoutingRuleSchema = z.object({
  prefix: z.string().optional(),
  provider: z.string().optional(),
  default: z.string().optional(),
});

const RoutingConfigSchema = z.object({
  priority_failover: z.record(z.any()).optional(),
  weighted_distribution: z
    .object({
      weights: z.record(z.number()).optional(),
    })
    .optional(),
  health_aware: z
    .object({
      window_size: z.number().default(50),
      fail_threshold: z.number().default(0.85),
    })
    .optional(),
  rule_based: z
    .object({
      rules: z.array(RoutingRuleSchema).optional(),
    })
    .optional(),
});

const YamlSchema = z.object({
  port: z.number().int().positive().optional(),
  redis_url: z.string().min(1).optional(),
  db_path: z.string().min(1).optional(),
  providers: ProviderCredentialsSchema,
  routing: RoutingConfigSchema.optional(),
});

export type ProviderCredentials = z.infer<typeof ProviderCredentialsSchema>;
export type RoutingConfig = z.infer<typeof YamlSchema>["routing"];
export type FullConfig = z.infer<typeof YamlSchema>;

function parseConfig(data: unknown, source: string): FullConfig {
  try {
    return YamlSchema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(
        `Invalid provider configuration in ${source}: ${error.message}`,
      );
    }
    throw new Error(
      `Failed to parse provider configuration from ${source}: ${error}`,
    );
  }
}

export function loadProviderCredentials(
  path: string = "/app/config/configs.yaml",
): FullConfig {
  const inline = process.env.SMS_CONFIG?.trim();
  if (inline) {
    let data: unknown;
    try {
      data = yaml.load(inline);
    } catch (error) {
      throw new Error(`Failed to parse SMS_CONFIG: ${error}`);
    }
    return parseConfig(data, "SMS_CONFIG");
  }

  const localPath = "./configs.yaml";
  const resolvedPath = existsSync(path)
    ? path
    : existsSync(localPath)
      ? localPath
      : null;

  if (!resolvedPath) {
    throw new Error(
      "Provider configuration was not found. Mount a file at /app/config/configs.yaml.",
    );
  }

  try {
    const fileContent = readFileSync(resolvedPath, "utf8");
    return parseConfig(yaml.load(fileContent), resolvedPath);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("Invalid provider configuration")
    ) {
      throw error;
    }
    throw new Error(
      `Failed to parse provider configuration at ${resolvedPath}: ${error}`,
    );
  }
}

/** Database path from the config file, then `DB_PATH`, then the local default. */
export function resolveDbPath(
  fallback = process.env.DB_PATH || "./data/sms-bridge.db",
): string {
  try {
    return loadProviderCredentials().db_path || fallback;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Provider configuration was not found")
    ) {
      return fallback;
    }
    throw error;
  }
}
