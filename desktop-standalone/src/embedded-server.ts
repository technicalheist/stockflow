import type http from "node:http";

export interface EmbeddedServerOptions {
  dbPath: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
}

export interface EmbeddedServerRuntime {
  port: number;
  close: () => void;
}

interface ApiModule {
  createApp: () => { listen: (port: number, host: string, callback: () => void) => http.Server };
}

export async function startEmbeddedServer(opts: EmbeddedServerOptions): Promise<EmbeddedServerRuntime> {
  process.env.NODE_ENV = process.env.NODE_ENV ?? "production";
  process.env.DATABASE_URL = `file:${opts.dbPath}`;
  process.env.JWT_ACCESS_SECRET = opts.jwtAccessSecret;
  process.env.JWT_REFRESH_SECRET = opts.jwtRefreshSecret;
  process.env.ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_TTL ?? "15m";
  process.env.REFRESH_TOKEN_TTL_DAYS = process.env.REFRESH_TOKEN_TTL_DAYS ?? "30";
  process.env.CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://127.0.0.1";
  process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? "info";
  process.env.SMTP_HOST = process.env.SMTP_HOST ?? "";

  const vendorApi = "../dist/vendor-api/index.js";
  const mod = (await import(vendorApi)) as ApiModule;
  const app = mod.createApp();

  const server = await new Promise<http.Server>((resolve, reject) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
    s.once("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Failed to bind embedded API server");
  }

  return {
    port: address.port,
    close: () => server.close()
  };
}