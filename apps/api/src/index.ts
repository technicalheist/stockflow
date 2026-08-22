import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";
import { prisma } from "./lib/prisma.js";
import { authRouter } from "./domains/auth/routes.js";
import { businessRouter } from "./domains/business/routes.js";
import { usersRouter } from "./domains/users/routes.js";
import { catalogRouter } from "./domains/catalog/routes.js";
import { contactsRouter } from "./domains/contacts/routes.js";
import { inventoryRouter } from "./domains/inventory/routes.js";
import { salesRouter } from "./domains/sales/routes.js";
import { purchasesRouter } from "./domains/purchases/routes.js";
import { returnsRouter } from "./domains/returns/routes.js";
import { reportsRouter } from "./domains/reports/routes.js";
import { dashboardRouter } from "./domains/dashboard/routes.js";
import { auditRouter } from "./domains/audit/routes.js";
import { notificationsRouter } from "./domains/notifications/routes.js";
import { notesRouter } from "./domains/notes/routes.js";

export function createApp(): express.Express {
  const app = express();

  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true
    })
  );
  app.use(express.json({ limit: "10mb" }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
      },
      autoLogging: env.NODE_ENV !== "test",
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? "error" : "info")
    })
  );

  // Health checks
  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: "up", uptime: process.uptime() });
    } catch {
      res.status(503).json({ status: "degraded", db: "down" });
    }
  });
  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: "up" });
    } catch {
      res.status(503).json({ status: "degraded", db: "down" });
    }
  });

  // API routes
  app.use("/api/auth", authRouter);
  app.use("/api/business", businessRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/catalog", catalogRouter);
  app.use("/api/contacts", contactsRouter);
  app.use("/api/inventory", inventoryRouter);
  app.use("/api/sales", salesRouter);
  app.use("/api/purchases", purchasesRouter);
  app.use("/api/returns", returnsRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/audit", auditRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/notes", notesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info(`StockFlow API listening on http://localhost:${env.PORT}`);
  });
}