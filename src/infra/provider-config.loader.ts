import { existsSync, readFileSync } from "node:fs";
import yaml from "js-yaml";
import { z } from "zod";

const ProviderCredentialsSchema = z.record(
  z.string(),
  z.object({
    api_key: z.string(),
    api_secret: z.string().optional(),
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

const ROUTING_STRATEGIES = [
  "priority_failover",
  "weighted_distribution",
  "health_aware",
  "rule_based",
  "fixed",
] as const;

export type RoutingStrategyName = (typeof ROUTING_STRATEGIES)[number];

interface BuiltinEnvSpec {
  id: "bulksmsbd" | "greenweb";
  apiKey: string;
  apiSecret?: string;
  senderIds: string;
  senderId: string;
  baseUrl: string;
  defaultBaseUrl: string;
}

const BUILTIN_ENV: BuiltinEnvSpec[] = [
  {
    id: "bulksmsbd",
    apiKey: "BULKSMSBD_API_KEY",
    apiSecret: "BULKSMSBD_API_SECRET",
    senderIds: "BULKSMSBD_SENDER_IDS",
    senderId: "BULKSMSBD_SENDER_ID",
    baseUrl: "BULKSMSBD_BASE_URL",
    defaultBaseUrl: "https://api.bulksmsbd.com/v1",
  },
  {
    id: "greenweb",
    apiKey: "GREENWEB_API_KEY",
    senderIds: "GREENWEB_SENDER_IDS",
    senderId: "GREENWEB_SENDER_ID",
    baseUrl: "GREENWEB_BASE_URL",
    defaultBaseUrl: "https://api.greenweb.com.bd/api.php",
  },
];

function senderList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function expandEnv(text: string, source: string): string {
  return text.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_match, name) => {
    const value = process.env[name];
    if (!value) {
      throw new Error(
        `Environment variable ${name} referenced from ${source} is not set`,
      );
    }
    return value;
  });
}

type ProviderEntry = FullConfig["providers"][string];

function providersFromEnv(
  env: NodeJS.ProcessEnv,
): Record<string, Partial<ProviderEntry>> {
  const providers: Record<string, Partial<ProviderEntry>> = {};

  for (const spec of BUILTIN_ENV) {
    const apiKey = env[spec.apiKey]?.trim();
    const apiSecret = spec.apiSecret ? env[spec.apiSecret]?.trim() : undefined;
    const senderIds = senderList(env[spec.senderIds] || env[spec.senderId]);
    const baseUrl = env[spec.baseUrl]?.trim();
    if (!apiKey && !apiSecret && senderIds.length === 0 && !baseUrl) continue;

    const entry: Partial<ProviderEntry> = { type: spec.id };
    if (apiKey) entry.api_key = apiKey;
    if (apiSecret) entry.api_secret = apiSecret;
    if (senderIds.length > 0) entry.sender_ids = senderIds;
    if (baseUrl) entry.base_url = baseUrl;
    providers[spec.id] = entry;
  }

  const sandbox = env.SANDBOX_ENABLED?.trim().toLowerCase();
  if (sandbox === "1" || sandbox === "true" || sandbox === "yes") {
    const senderIds = senderList(env.SANDBOX_SENDER_IDS);
    providers.sandbox = {
      type: "sandbox",
      api_key: env.SANDBOX_API_KEY?.trim() || "sandbox",
      sender_ids: senderIds.length > 0 ? senderIds : ["SANDBOX"],
      base_url: env.SANDBOX_BASE_URL?.trim() || "http://sandbox",
    };
  }

  return providers;
}

function routingFromEnv(
  env: NodeJS.ProcessEnv,
): FullConfig["routing"] | undefined {
  const weightsRaw = env.ROUTING_WEIGHTS?.trim();
  const rulesRaw = env.ROUTING_RULES?.trim();
  if (!weightsRaw && !rulesRaw) return undefined;

  const routing: NonNullable<FullConfig["routing"]> = {};
  if (weightsRaw) {
    const weights: Record<string, number> = {};
    for (const part of weightsRaw.split(",")) {
      const [id, raw] = part.split(":").map((item) => item.trim());
      const weight = Number(raw);
      if (!id || !Number.isFinite(weight)) {
        throw new Error(`Invalid ROUTING_WEIGHTS entry "${part.trim()}"`);
      }
      weights[id] = weight;
    }
    routing.weighted_distribution = { weights };
  }
  if (rulesRaw) {
    routing.rule_based = {
      rules: rulesRaw.split(",").map((part) => {
        const [left, provider] = part.split(":").map((item) => item.trim());
        if (!left || !provider) {
          throw new Error(`Invalid ROUTING_RULES entry "${part.trim()}"`);
        }
        if (left === "default") return { default: provider };
        return { prefix: left, provider };
      }),
    };
  }
  return routing;
}

function completeProvider(
  id: string,
  entry: Partial<ProviderEntry>,
): ProviderEntry {
  const spec = BUILTIN_ENV.find((item) => item.id === id);
  if (!entry.api_key || !entry.sender_ids?.length) {
    const keyName = spec?.apiKey ?? `${id.toUpperCase()}_API_KEY`;
    const senderName = spec?.senderIds ?? `${id.toUpperCase()}_SENDER_IDS`;
    throw new Error(`${senderName} is required when ${keyName} is set`);
  }
  return {
    api_key: entry.api_key,
    api_secret: entry.api_secret,
    sender_ids: entry.sender_ids,
    base_url: entry.base_url || spec?.defaultBaseUrl || "http://sandbox",
    type: entry.type || id,
  };
}

function applyEnv(base: FullConfig, env: NodeJS.ProcessEnv): FullConfig {
  const providers: FullConfig["providers"] = { ...base.providers };
  for (const [id, overlay] of Object.entries(providersFromEnv(env))) {
    const current = providers[id];
    providers[id] = completeProvider(id, {
      ...current,
      ...overlay,
      sender_ids: overlay.sender_ids ?? current?.sender_ids,
      api_key: overlay.api_key ?? current?.api_key,
      base_url: overlay.base_url ?? current?.base_url,
      api_secret: overlay.api_secret ?? current?.api_secret,
      type: overlay.type ?? current?.type,
    });
  }

  const envRouting = routingFromEnv(env);
  return parseConfig(
    {
      ...base,
      providers,
      routing: envRouting ? { ...base.routing, ...envRouting } : base.routing,
    },
    "environment",
  );
}

function configFromEnv(env: NodeJS.ProcessEnv): FullConfig {
  const providers: FullConfig["providers"] = {};
  for (const [id, overlay] of Object.entries(providersFromEnv(env))) {
    providers[id] = completeProvider(id, overlay);
  }
  if (Object.keys(providers).length === 0) {
    throw new Error(
      "Provider configuration was not found. Set BULKSMSBD_API_KEY and BULKSMSBD_SENDER_IDS, or GREENWEB_API_KEY and GREENWEB_SENDER_IDS.",
    );
  }

  const data: Record<string, unknown> = {
    providers,
    routing: routingFromEnv(env) ?? { priority_failover: {} },
  };
  if (env.PORT?.trim()) data.port = Number(env.PORT);
  if (env.REDIS_URL?.trim()) data.redis_url = env.REDIS_URL.trim();
  if (env.DB_PATH?.trim()) data.db_path = env.DB_PATH.trim();
  return parseConfig(data, "environment");
}

function readFileConfig(path: string): FullConfig | null {
  const candidates =
    path === "/app/config/configs.yaml" ? [path, "./configs.yaml"] : [path];
  const resolved = candidates.find((candidate) => existsSync(candidate));
  if (!resolved) return null;

  let data: unknown;
  try {
    data = yaml.load(expandEnv(readFileSync(resolved, "utf8"), resolved));
  } catch (error) {
    if (error instanceof Error && error.message.includes("referenced from")) {
      throw error;
    }
    throw new Error(
      `Failed to parse provider configuration at ${resolved}: ${error}`,
    );
  }
  return parseConfig(data, resolved);
}

export function loadProviderCredentials(
  path: string = "/app/config/configs.yaml",
): FullConfig {
  const inline = process.env.SMS_CONFIG?.trim();
  if (inline) {
    let data: unknown;
    try {
      data = yaml.load(expandEnv(inline, "SMS_CONFIG"));
    } catch (error) {
      if (error instanceof Error && error.message.includes("referenced from")) {
        throw error;
      }
      throw new Error(`Failed to parse SMS_CONFIG: ${error}`);
    }
    return applyEnv(parseConfig(data, "SMS_CONFIG"), process.env);
  }

  const fileConfig = readFileConfig(path);
  if (fileConfig) return applyEnv(fileConfig, process.env);
  return configFromEnv(process.env);
}

export function resolveRoutingStrategy(
  env: NodeJS.ProcessEnv = process.env,
): RoutingStrategyName {
  const explicit = env.ROUTING_STRATEGY?.trim();
  if (explicit) {
    if (!ROUTING_STRATEGIES.includes(explicit as RoutingStrategyName)) {
      throw new Error(
        `Invalid ROUTING_STRATEGY "${explicit}". Expected one of: ${ROUTING_STRATEGIES.join(", ")}.`,
      );
    }
    return explicit as RoutingStrategyName;
  }
  if (env.ROUTING_RULES?.trim()) return "rule_based";
  if (env.ROUTING_WEIGHTS?.trim()) return "weighted_distribution";

  try {
    const routing = loadProviderCredentials().routing;
    if (routing?.rule_based?.rules?.length) return "rule_based";
    const weights = routing?.weighted_distribution?.weights;
    if (weights && Object.keys(weights).length > 0) {
      return "weighted_distribution";
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Provider configuration was not found")
    ) {
      return "priority_failover";
    }
    throw error;
  }
  return "priority_failover";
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
