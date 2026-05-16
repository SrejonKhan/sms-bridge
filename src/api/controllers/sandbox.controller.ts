import { desc, eq } from "drizzle-orm";
import type { Context } from "hono";
import { db } from "../../infra/db/connection.js";
import { sandboxMessages, sandboxSettings } from "../../infra/db/schema.js";

export class SandboxController {
  async handleBulkSmsBd(c: Context) {
    const body = await c.req.parseBody();
    const { senderid, number, message } = body as Record<string, unknown>;

    // Check settings
    const settings = db
      .select()
      .from(sandboxSettings)
      .where(eq(sandboxSettings.providerType, "bulksmsbd"))
      .get();

    if (settings && Math.random() < (settings.failureRate || 0)) {
      if (settings.latency)
        await new Promise((r) => setTimeout(r, settings.latency));
      return c.text(settings.errorCode || "1005");
    }

    if (settings?.latency)
      await new Promise((r) => setTimeout(r, settings.latency));

    // Log message (only on success)
    await db.insert(sandboxMessages).values({
      providerType: "bulksmsbd",
      recipient: number as string,
      body: message as string,
      senderId: senderid as string,
      rawRequest: JSON.stringify(body),
    });

    return c.json({
      response_code: 202,
      message_id: Math.floor(Math.random() * 1000000),
      success: "SMS Submitted Successfully",
    });
  }

  async handleGreenWeb(c: Context) {
    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      body = (await c.req.parseBody()) as Record<string, unknown>;
    }

    const smsData = Array.isArray(body.smsdata)
      ? (body.smsdata[0] as Record<string, unknown>)
      : null;

    // Check settings
    const settings = db
      .select()
      .from(sandboxSettings)
      .where(eq(sandboxSettings.providerType, "greenweb"))
      .get();

    if (settings && Math.random() < (settings.failureRate || 0)) {
      if (settings.latency)
        await new Promise((r) => setTimeout(r, settings.latency));
      return c.json({ status: settings.errorCode || "FAILED" });
    }

    if (settings?.latency)
      await new Promise((r) => setTimeout(r, settings.latency));

    if (smsData) {
      await db.insert(sandboxMessages).values({
        providerType: "greenweb",
        recipient: String(smsData.to),
        body: String(smsData.message),
        senderId: smsData.from ? String(smsData.from) : null,
        rawRequest: JSON.stringify(body),
      });
    }

    return c.json([
      {
        to: smsData?.to || "unknown",
        message: smsData?.message || "",
        status: "SENT",
        message_id: Math.floor(Math.random() * 1000000),
      },
    ]);
  }

  async getMessages(limit = 100) {
    return db
      .select()
      .from(sandboxMessages)
      .orderBy(desc(sandboxMessages.createdAt))
      .limit(limit)
      .all();
  }

  async getSettings() {
    return db.select().from(sandboxSettings).all();
  }

  async updateSettings(
    providerType: string,
    data: {
      failureRate?: string | number;
      latency?: string | number;
      errorCode?: string;
    },
  ) {
    // Ensure numeric fields are correctly parsed
    const updateData = {
      ...data,
      failureRate:
        data.failureRate !== undefined
          ? parseFloat(String(data.failureRate))
          : undefined,
      latency:
        data.latency !== undefined
          ? parseInt(String(data.latency), 10)
          : undefined,
      updatedAt: new Date(),
    };

    return db
      .insert(sandboxSettings)
      .values({
        providerType,
        ...updateData,
      })
      .onConflictDoUpdate({
        target: sandboxSettings.providerType,
        set: updateData,
      })
      .returning()
      .get();
  }

  async clearMessages() {
    return db.delete(sandboxMessages).run();
  }
}
