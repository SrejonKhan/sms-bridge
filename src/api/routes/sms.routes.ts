import { Hono } from "hono";
import type {
  IMessageRepository,
  IQueueService,
} from "../../core/ports/index.js";
import { SmsController } from "../controllers/sms.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

export function createSmsRoutes(
  messageRepo: IMessageRepository,
  queueService: IQueueService,
) {
  const controller = new SmsController(messageRepo, queueService);
  const app = new Hono<{ Variables: { profileId: string } }>();

  app.use("/*", authMiddleware);

  app.post("/send", async (c) => {
    const profileId = c.var.profileId;
    const body = await c.req.json();
    const result = await controller.send(profileId, body);
    return c.json(result, 202);
  });

  app.get("/:id/status", async (c) => {
    const id = c.req.param("id");
    const result = await controller.getStatus(id);
    return c.json(result);
  });

  return app;
}
