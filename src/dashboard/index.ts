import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { createPortalRoutes } from "../api/routes/portal.routes.js";
import { createProviderRoutes } from "../api/routes/provider.routes.js";
import { createSandboxRoutes } from "../api/routes/sandbox.routes.js";
import { SMSBridge } from "../client.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
// Pre-built UI assets shipped inside the npm package (see "files" in package.json).
const DIST_DIR = resolve(__dirname, "../../dashboard/dist");

/**
 * The subset of the container the dashboard needs. Obtained automatically
 * when an SMSBridge instance is passed to createDashboard().
 */
export interface DashboardDependencies {
  messageRepo: unknown;
  queueService: unknown;
  providerConfigRepo: unknown;
  providerRegistry: unknown;
  sandboxController: unknown;
  [key: string]: unknown;
}

export type DashboardSource = SMSBridge | DashboardDependencies;

function resolveDeps(source: DashboardSource): DashboardDependencies {
  if (source instanceof SMSBridge) {
    return source.getContainer() as DashboardDependencies;
  }
  return source;
}

/**
 * Creates a self-contained, mountable Hono app that serves the SMSBridge
 * management dashboard (UI + its API) at whatever path it is mounted on.
 *
 * ```ts
 * const sms = new SMSBridge({ ... });
 * await sms.init();
 *
 * const app = new Hono();
 * app.route("/portal", createDashboard(sms));
 * listen({ port: 8080, fetch: app.fetch });
 * // Dashboard now available at http://localhost:8080/portal
 * ```
 *
 * The UI uses hash-based routing and relative asset/API URLs, so any mount
 * path works without additional configuration.
 */
export function createDashboard(source: DashboardSource): Hono {
  const deps = resolveDeps(source);
  const app = new Hono();

  // Dashboard API, mounted under the same base path so the UI can use
  // relative URLs regardless of where the dashboard itself is mounted.
  app.route(
    "/api/portal",
    createPortalRoutes(deps.messageRepo as never, deps.queueService as never),
  );
  app.route(
    "/api/providers",
    createProviderRoutes(
      deps.providerConfigRepo as never,
      deps.providerRegistry as never,
    ),
  );
  app.route(
    "/api/sandbox",
    createSandboxRoutes(deps.sandboxController as never),
  );

  // Derives the mount prefix ("/portal/") from the matched route pattern
  // ("/portal/*"), so asset paths resolve for any mount point.
  const relativePath = (routePath: string, path: string): string => {
    const prefix = routePath.endsWith("*") ? routePath.slice(0, -1) : routePath;
    return decodeURIComponent(path.slice(prefix.length));
  };

  const CONTENT_TYPES: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".map": "application/json",
    ".txt": "text/plain; charset=utf-8",
  };

  const serveFile = async (relPath: string): Promise<Response | null> => {
    const absPath = resolve(join(DIST_DIR, relPath));
    if (absPath !== DIST_DIR && !absPath.startsWith(DIST_DIR + sep))
      return null;
    if (!existsSync(absPath)) return null;
    const data = await readFile(absPath);
    const immutable = relPath.startsWith("assets/");
    const type =
      CONTENT_TYPES[extname(absPath).toLowerCase()] ??
      "application/octet-stream";
    return new Response(data, {
      headers: {
        "Content-Type": type,
        "Cache-Control": immutable
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      },
    });
  };

  // Requests to the bare mount path (e.g. "/portal") are redirected to the
  // trailing-slash form so the UI's relative URLs resolve correctly.
  app.get("/", (c) => {
    const url = new URL(c.req.url);
    if (!url.pathname.endsWith("/")) {
      return c.redirect(`${url.pathname}/${url.search}`);
    }
    return serveFile("index.html").then(
      (res) =>
        res ??
        c.text("Dashboard assets not found. Run the dashboard build.", 404),
    );
  });

  app.get("/*", async (c) => {
    const relPath = relativePath(c.req.routePath, c.req.path);
    if (relPath.startsWith("api/")) {
      return c.json({ error: "Not Found" }, 404);
    }
    const res = await serveFile(relPath);
    if (res) return res;
    // SPA fallback: non-file paths get the shell (hash router handles the rest).
    if (!relPath.includes(".")) {
      const index = await serveFile("index.html");
      if (index) return index;
    }
    return c.notFound();
  });

  return app;
}
