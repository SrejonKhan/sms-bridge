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
  providers: ProviderCredentialsSchema,
  routing: RoutingConfigSchema.optional(),
});

export type ProviderCredentials = z.infer<typeof ProviderCredentialsSchema>;
export type RoutingConfig = z.infer<typeof YamlSchema>["routing"];
export type FullConfig = z.infer<typeof YamlSchema>;

export function loadProviderCredentials(
  path: string = "/app/config/configs.yaml",
): FullConfig {
  const localPath = "./configs.yaml";
  const resolvedPath = existsSync(path)
    ? path
    : existsSync(localPath)
      ? localPath
      : null;

  if (!resolvedPath) {
    throw new Error(
      `Provider configuration file not found at ${path} or ${localPath}. Refusing to start.`,
    );
  }

  path = resolvedPath;

  try {
    const fileContent = readFileSync(path, "utf8");
    const data = yaml.load(fileContent);
    return YamlSchema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(
        `Invalid provider configuration in ${path}: ${error.message}`,
      );
    }
    throw new Error(
      `Failed to parse provider configuration at ${path}: ${error}`,
    );
  }
}
