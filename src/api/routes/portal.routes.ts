import { Hono } from "hono";
import type {
  IMessageRepository,
  IQueueService,
} from "../../core/ports/index.js";
import { PortalController } from "../controllers/portal.controller.js";

export function createPortalRoutes(
  messageRepo: IMessageRepository,
  queueService: IQueueService,
) {
  const controller = new PortalController(messageRepo, queueService);
  const app = new Hono();

  app.get("/stats", async (c) => {
    return c.json(await controller.getStats());
  });

  app.get("/queue-status", async (c) => {
    return c.json(await controller.getQueueStatus());
  });

  app.get("/queue-jobs", async (c) => {
    const types = c.req.query("types")?.split(",") || ["active"];
    const start = parseInt(c.req.query("start") || "0", 10);
    const end = parseInt(c.req.query("end") || "49", 10);
    return c.json(await controller.getJobs(types, start, end));
  });

  app.post("/test-send", async (c) => {
    const body = await c.req.json();
    return c.json(await controller.testSend(body));
  });

  app.get("/messages", async (c) => {
    const limit = parseInt(c.req.query("limit") || "50", 10);
    return c.json(await controller.getMessages(limit));
  });

  app.get("/messages/:id/logs", async (c) => {
    const id = c.req.param("id");
    return c.json(await controller.getMessageLogs(id));
  });

  app.get("/providers", async (c) => {
    return c.json(await controller.getProviders());
  });

  app.post("/providers", async (c) => {
    const body = await c.req.json();
    return c.json(await controller.createProvider(body), 201);
  });

  app.patch("/providers/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.json();
    return c.json(await controller.updateProvider(id, body));
  });

  app.delete("/providers/:id", async (c) => {
    const id = c.req.param("id");
    await controller.deleteProvider(id);
    return c.json({ success: true });
  });

  app.get("/profiles", async (c) => {
    return c.json(await controller.getProfiles());
  });

  app.post("/profiles", async (c) => {
    const body = await c.req.json();
    return c.json(await controller.createProfile(body), 201);
  });

  app.patch("/profiles/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.json();
    return c.json(await controller.updateProfile(id, body));
  });

  app.delete("/profiles/:id", async (c) => {
    const id = c.req.param("id");
    await controller.deleteProfile(id);
    return c.json({ success: true });
  });

  // Profile-Provider Links
  app.get("/profile-providers", async (c) => {
    const profileId = c.req.query("profileId");
    return c.json(await controller.getProfileProviders(profileId));
  });

  app.post("/profile-providers", async (c) => {
    const body = await c.req.json();
    return c.json(await controller.addProfileProvider(body), 201);
  });

  app.delete("/profile-providers/:id", async (c) => {
    const id = c.req.param("id");
    await controller.removeProfileProvider(id);
    return c.json({ success: true });
  });

  app.get("/sender-ids", async (c) => {
    return c.json(await controller.getSenderIds());
  });

  app.post("/sender-ids", async (c) => {
    const body = await c.req.json();
    return c.json(await controller.createSenderId(body), 201);
  });

  app.delete("/sender-ids/:id", async (c) => {
    const id = c.req.param("id");
    await controller.deleteSenderId(id);
    return c.json({ success: true });
  });

  return app;
}
