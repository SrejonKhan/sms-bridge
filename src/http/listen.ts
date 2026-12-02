import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";

export interface ListenOptions {
  fetch: (request: Request) => Response | Promise<Response>;
  port: number;
  hostname?: string;
}

function isPortInUse(err: unknown): boolean {
  if (typeof err === "object" && err !== null && "code" in err) {
    return err.code === "EADDRINUSE";
  }
  if (err instanceof Error) {
    const message = err.message || "";
    return message.includes("EADDRINUSE") || message.includes("in use");
  }
  return false;
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * Serves a Fetch handler on Node.js and on Bun.
 * Both runtimes implement `node:http`.
 */
export function listen(options: ListenOptions): Promise<{ port: number }> {
  const { fetch, port, hostname } = options;

  const server = createServer(async (req, res) => {
    try {
      await handle(fetch, req, res, port);
    } catch (error) {
      console.error("HTTP server error:", error);
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", (err: unknown) => {
      if (isPortInUse(err)) {
        console.error(
          `[SMSBridge] Port ${port} is already in use. Is another instance running?`,
        );
        process.exit(1);
      }
      reject(err);
    });
    server.listen(port, hostname, () => {
      const address = server.address();
      const bound =
        typeof address === "object" && address ? address.port : port;
      resolve({ port: bound });
    });
  });
}

async function handle(
  fetch: ListenOptions["fetch"],
  req: IncomingMessage,
  res: ServerResponse,
  port: number,
) {
  const host = req.headers.host ?? `127.0.0.1:${port}`;
  const url = new URL(req.url ?? "/", `http://${host}`);
  const method = req.method ?? "GET";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }

  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await readBody(req) : undefined;
  const request = new Request(url, {
    method,
    headers,
    body: body && body.length > 0 ? new Uint8Array(body) : undefined,
  });
  const response = await fetch(request);

  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === "transfer-encoding") return;
    res.setHeader(key, value);
  });
  const payload = Buffer.from(await response.arrayBuffer());
  res.end(payload);
}
