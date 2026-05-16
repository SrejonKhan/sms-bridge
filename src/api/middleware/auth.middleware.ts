import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { AuthError } from "../../core/errors.js";
import { db } from "../../infra/db/connection.js";
import { profiles } from "../../infra/db/schema.js";

export const authMiddleware = createMiddleware<{
  Variables: {
    profileId: string;
  };
}>(async (c, next) => {
  const auth = c.req.header("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    throw new AuthError("Missing or invalid Authorization header");
  }

  const apiKey = auth.slice(7);
  const profile = db
    .select()
    .from(profiles)
    .where(eq(profiles.apiKey, apiKey))
    .get();

  if (!profile) {
    throw new AuthError("Invalid API key");
  }

  c.set("profileId", profile.id);
  await next();
});
