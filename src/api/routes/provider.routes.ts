import { Hono } from "hono";
import type { IProviderConfigRepository } from "../../core/ports/repositories.js";
import type { ProviderRegistry } from "../../core/provider-registry.js";
import { ProviderController } from "../controllers/provider.controller.js";

export function createProviderRoutes(
  providerConfigRepo: IProviderConfigRepository,
  providerRegistry: ProviderRegistry,
) {
  const router = new Hono();
  const controller = new ProviderController(
    providerConfigRepo,
    providerRegistry,
  );

  router.get("/", (c) => controller.getAll(c));
  router.patch("/:id", (c) => controller.update(c));

  return router;
}
