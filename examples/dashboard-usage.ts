import { Hono } from "hono";
import { createDashboard } from "../src/dashboard/index.js";
import { listen, SMSBridge } from "../src/index.js";

// When installed from npm:
//   import { SMSBridge } from "sms-bridge";
//   import { createDashboard } from "sms-bridge/dashboard";

/**
 * Embedding the management dashboard in your own application.
 *
 * createDashboard() returns a self-contained Hono app (UI + its API) that can
 * be mounted at any base path, similar to how bull-board or agendash work.
 */
async function main() {
  // 1. Configure and initialize the bridge
  const sms = new SMSBridge({
    providers: {
      sandbox: {
        apiKey: "sandbox-api-key",
        baseUrl: "https://api.sandbox.mock",
        type: "sandbox",
        senderIds: ["BRAND_NAME"],
      },
    },
    database: {
      type: "sqlite",
      path: "./data/sms-bridge.db",
    },
  });
  await sms.init();
  await sms.migrate();

  // 2. Mount the dashboard wherever you want inside your own Hono app
  const app = new Hono();
  app.get("/", (c) => c.text("My application"));
  app.route("/admin/sms", createDashboard(sms));

  // 3. Serve
  listen({ port: 4000, fetch: app.fetch });
  console.log("Dashboard available at http://localhost:4000/admin/sms");

  // The dashboard works at any mount path ("/portal", "/admin/sms", even "/")
  // because the UI uses hash routing and relative asset/API URLs.
}

main().catch(console.error);
