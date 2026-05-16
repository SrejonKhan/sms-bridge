import { Hono } from "hono";
import type { SandboxController } from "../controllers/sandbox.controller.js";

export function createSandboxRoutes(sandboxController: SandboxController) {
  const router = new Hono();

  // --- Mock Provider Endpoints ---
  // Mimic real gateway URLs

  // BulkSMSBD
  router.post("/bulksmsbd/smsapi", (c) => sandboxController.handleBulkSmsBd(c));
  router.post("/bulksmsbd/getBalanceApi", (c) =>
    c.json({ response_code: 202, balance: 10000 }),
  );

  // GreenWeb
  router.post("/greenweb/g_api.php", (c) =>
    sandboxController.handleGreenWeb(c),
  );
  router.get("/greenweb/g_api.php", (c) => {
    const json = c.req.query("json");
    if (json !== undefined) {
      return c.json({ balance: "10000.00" });
    }
    return c.text("10000.00");
  });

  // --- Sandbox Management (Dashboard) ---
  router.get("/messages", async (c) =>
    c.json(await sandboxController.getMessages()),
  );
  router.get("/settings", async (c) =>
    c.json(await sandboxController.getSettings()),
  );
  router.post("/settings/:providerType", async (c) => {
    const providerType = c.req.param("providerType");
    const data = await c.req.json();
    return c.json(await sandboxController.updateSettings(providerType, data));
  });
  router.delete("/messages", async (c) => {
    await sandboxController.clearMessages();
    return c.json({ success: true });
  });

  return router;
}
