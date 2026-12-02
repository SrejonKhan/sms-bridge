import { afterEach, expect, test } from "bun:test";
import { loadProviderCredentials } from "./provider-config.loader.js";

const original = process.env.SMS_CONFIG;

afterEach(() => {
  if (original === undefined) delete process.env.SMS_CONFIG;
  else process.env.SMS_CONFIG = original;
});

test("SMS_CONFIG supplies providers without a config file", () => {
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
  process.env.SMS_CONFIG = "providers: []";

  expect(() => loadProviderCredentials("/no/such/configs.yaml")).toThrow(
    /SMS_CONFIG/,
  );
});
