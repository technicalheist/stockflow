import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json"
};

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length"
]);

const MAX_BODY_BYTES = 25 * 1024 * 1024;

interface LocalServerOptions {
  staticDir: string;
  getApiBaseUrl: () => string;
}

export function createLocalServer(opts: LocalServerOptions): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");

      if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
        try {
          await proxyApi(req, res, url, opts.getApiBaseUrl());
        } catch (err) {
          const msg = err instanceof Error ? err.message : "unknown error";
          if (!res.headersSent) {
            res.statusCode = 502;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end(`API unreachable (${opts.getApiBaseUrl()}): ${msg}\n\nCheck File → Connection settings, or start the local API.`);
          } else {
            res.end();
          }
        }
        return;
      }

      serveStatic(res, url.pathname, opts.staticDir);
    } catch {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("content-type", "text/plain");
        res.end("Internal error");
      } else {
        res.end();
      }
    }
  });
}

function readBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function proxyApi(req: http.IncomingMessage, res: http.ServerResponse, url: URL, apiBaseUrl: string): Promise<void> {
  const target = new URL(apiBaseUrl + url.pathname.slice("/api".length) + url.search);

  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (HOP_BY_HOP.has(key.toLowerCase())) continue;
    headers[key] = Array.isArray(value) ? value.join(", ") : (value ?? "");
  }

  const body = await readBody(req);
  const remote = await fetch(target, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : body
  });

  const remoteBody = Buffer.from(await remote.arrayBuffer());

  res.statusCode = remote.status;
  for (const [key, value] of remote.headers) {
    if (HOP_BY_HOP.has(key.toLowerCase()) || key.toLowerCase() === "set-cookie") continue;
    res.setHeader(key, value);
  }
  for (const cookie of remote.headers.getSetCookie()) {
    res.appendHeader("set-cookie", cookie);
  }
  res.setHeader("content-length", remoteBody.length);
  res.end(remoteBody);
}

function serveStatic(res: http.ServerResponse, pathname: string, staticDir: string): void {
  let rel: string;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    res.statusCode = 400;
    res.end("Bad request");
    return;
  }

  if (rel === "/") rel = "/index.html";

  const root = path.resolve(staticDir);
  let file = path.join(root, rel);
  if (!file.startsWith(root + path.sep) && file !== root) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  if (!path.extname(file)) file = path.join(file, "index.html");

  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    file = path.join(root, "index.html");
  }

  const ext = path.extname(file).toLowerCase();
  res.setHeader("content-type", MIME[ext] ?? "application/octet-stream");
  res.end(fs.readFileSync(file));
}