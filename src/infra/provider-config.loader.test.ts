import { afterEach, expect, test } from "bun:test";
import { loadProviderCredentials } from "./provider-config.loader.js";

const KEYS = [
  "SMS_CONFIG",
  "BULKSMSBD_API_KEY",
  "BULKSMSBD_API_SECRET",
  "BULKSMSBD_SENDER_IDS",
  "BULKSMSBD_SENDER_ID",
  "BULKSMSBD_BASE_URL",
  "GREENWEB_API_KEY",
  "GREENWEB_SENDER_IDS",
  "GREENWEB_SENDER_ID",
  "GREENWEB_BASE_URL",
  "SANDBOX_ENABLED",
  "SANDBOX_API_KEY",
  "SANDBOX_SENDER_IDS",
  "SANDBOX_BASE_URL",
  "ROUTING_STRATEGY",
  "ROUTING_WEIGHTS",
  "ROUTING_RULES",
] as const;

const original = new Map<string, string | undefined>(
  KEYS.map((key) => [key, process.env[key]]),
);

afterEach(() => {
  for (const key of KEYS) {
    const value = original.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function clearProviderEnv() {
  for (const key of KEYS) delete process.env[key];
}

test("SMS_CONFIG supplies providers without a config file", () => {
  clearProviderEnv();
  process.env.SMS_CONFIG = `
port: 8080
redis_url: redis://redis:6379
db_path: /app/data/sms-bridge.db
providers:
  bulksmsbd:
    api_key: key-1
    sender_ids:
      - SENDER
    base_url: https://api.bulksmsbd.com/v1
`;

  const config = loadProviderCredentials("/no/such/configs.yaml");

  expect(config.port).toBe(8080);
  expect(config.redis_url).toBe("redis://redis:6379");
  expect(config.db_path).toBe("/app/data/sms-bridge.db");
  expect(config.providers.bulksmsbd.api_key).toBe("key-1");
  expect(config.providers.bulksmsbd.sender_ids).toEqual(["SENDER"]);
});

test("a bad SMS_CONFIG names that variable", () => {
  clearProviderEnv();
  process.env.SMS_CONFIG = "providers: []";

  expect(() => loadProviderCredentials("/no/such/configs.yaml")).toThrow(
    /SMS_CONFIG/,
  );
});

test("provider environment variables are enough to start", () => {
  clearProviderEnv();
  process.env.BULKSMSBD_API_KEY = "key-from-env";
  process.env.BULKSMSBD_SENDER_IDS = "SENDER, ALT";
  process.env.ROUTING_RULES = "017:bulksmsbd,default:bulksmsbd";

  const config = loadProviderCredentials("/no/such/configs.yaml");

  expect(config.providers.bulksmsbd.api_key).toBe("key-from-env");
  expect(config.providers.bulksmsbd.sender_ids).toEqual(["SENDER", "ALT"]);
  expect(config.providers.bulksmsbd.base_url).toBe(
    "https://api.bulksmsbd.com/v1",
  );
  expect(config.routing?.rule_based?.rules).toEqual([
    { prefix: "017", provider: "bulksmsbd" },
    { default: "bulksmsbd" },
  ]);
});

test("an API key in the environment replaces the same value in a config", () => {
  clearProviderEnv();
  process.env.BULKSMSBD_API_KEY = "from-env";
  process.env.SMS_CONFIG = `
providers:
  bulksmsbd:
    api_key: \${BULKSMSBD_API_KEY}
    sender_ids:
      - FROM_FILE
    base_url: https://api.bulksmsbd.com/v1
`;

  const config = loadProviderCredentials("/no/such/configs.yaml");

  expect(config.providers.bulksmsbd.api_key).toBe("from-env");
  expect(config.providers.bulksmsbd.sender_ids).toEqual(["FROM_FILE"]);
});

test("a missing referenced environment variable is reported", () => {
  clearProviderEnv();
  process.env.SMS_CONFIG = `
providers:
  bulksmsbd:
    api_key: \${BULKSMSBD_API_KEY}
    sender_ids:
      - SENDER
    base_url: https://api.bulksmsbd.com/v1
`;

  expect(() => loadProviderCredentials("/no/such/configs.yaml")).toThrow(
    /BULKSMSBD_API_KEY/,
  );
});

test("a provider API key without sender IDs fails", () => {
  clearProviderEnv();
  process.env.GREENWEB_API_KEY = "key";

  expect(() => loadProviderCredentials("/no/such/configs.yaml")).toThrow(
    /GREENWEB_SENDER_IDS/,
  );
});
