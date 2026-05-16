import { z } from "zod";

const providerConfigSchema = z.array(
  z.object({
    type: z.enum(["bulksmsbd", "greenweb", "sandbox"]),
    name: z.string(),
    baseUrl: z.string().url(),
    apiKey: z.string(),
    apiSecret: z.string().optional(),
  }),
);

const envSchema = z.object({
  DB_PATH: z.string().default("./data/sms-bridge.db"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  PROVIDER_CONFIGS: z
    .string()
    .default("[]")
    .transform((val) => {
      try {
        return providerConfigSchema.parse(JSON.parse(val));
      } catch {
        return [];
      }
    }),
  PORT: z.string().default("3000").transform(Number),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

export const config = envSchema.parse(process.env);
